import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Timestamp,
} from 'firebase/firestore';
import {
  ALL_TOWER_IDS,
  MAX_SQUAD_SLOTS,
  MAX_TOWER_LEVEL,
  xpRequiredForNextLevel,
} from '../data/chapters';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  GameSettings,
  InventoryMap,
  LeaderboardEntry,
  PlayerProgress,
  TowerId,
  TowerInstance,
  TowerStatMods,
  TraitId,
} from '../types/game';

const GUEST_STORAGE_KEY = 'cell_defense_guest_save_v4';
const SETTINGS_STORAGE_KEY = 'cell_defense_settings_v1';
const LEADERBOARD_COLLECTION = 'leaderboard_v2';
export const MAX_TOWER_SLOTS = 100;

export const DEFAULT_SETTINGS: GameSettings = {
  language: 'zh-TW',
  fontSize: 'md',
  theme: 'dark',
  masterVolume: 80,
  musicVolume: 65,
  sfxVolume: 85,
};

export function createTowerInstance(
  towerId: TowerId,
  overrides?: Partial<TowerInstance>,
): TowerInstance {
  const rand = Math.random().toString(36).slice(2, 8);
  return {
    instanceId: overrides?.instanceId ?? `unit_${towerId}_${Date.now().toString(36)}_${rand}`,
    towerId,
    level: clampInt(overrides?.level, 1, MAX_TOWER_LEVEL, 1),
    xp: clampInt(overrides?.xp, 0, 999999, 0),
    evolveTier: overrides?.evolveTier ?? 1,
    trait: overrides?.trait ?? 'none',
    statMods: overrides?.statMods ?? { atk: 0, hp: 0, range: 0, spa: 0 },
    obtainedAt: overrides?.obtainedAt ?? Date.now(),
  };
}

export function applyTowerCombatXp(
  instances: TowerInstance[],
  xpEarnedByUnit: Record<string, number>,
): TowerInstance[] {
  return instances.map((unit) => {
    const gained = Math.max(0, Math.round(xpEarnedByUnit[unit.instanceId] ?? 0));
    if (gained <= 0 || unit.level >= MAX_TOWER_LEVEL) {
      return unit.level >= MAX_TOWER_LEVEL && unit.xp !== 0 ? { ...unit, xp: 0 } : unit;
    }
    let lv = unit.level;
    let xp = unit.xp + gained;
    while (lv < MAX_TOWER_LEVEL) {
      const need = xpRequiredForNextLevel(lv);
      if (need <= 0 || xp < need) break;
      xp -= need;
      lv += 1;
    }
    if (lv >= MAX_TOWER_LEVEL) {
      lv = MAX_TOWER_LEVEL;
      xp = 0;
    }
    return { ...unit, level: lv, xp };
  });
}

export const DEFAULT_INVENTORY: InventoryMap = {
  atpCoins: 1200,
  nucleusShard: 5,
  antibodyEssence: 3,
  geneSerum: 4,
  telomerase: 3,
  advTelomerase: 2,
};

const VALID_TRAITS: TraitId[] = ['none', 'atk_15', 'hp_20', 'spd_12', 'regen_5', 'crit_18'];

function makeStarterInstance(): TowerInstance {
  return createTowerInstance('macrophage', {
    instanceId: 'unit_macrophage_starter',
    level: 1,
    xp: 0,
    trait: 'none',
    statMods: { atk: 0, hp: 0, range: 0, spa: 0 },
  });
}

export function createDefaultGuestSave(customSettings?: GameSettings): PlayerProgress {
  const starter = makeStarterInstance();
  return {
    nickname: '小細胞見習生',
    accountMode: 'guest',
    uid: null,
    unlockedChapter: 1,
    unlockedStage: 1,
    clearedStages: [],
    bestEndlessWave: 0,
    bestEndlessScore: 0,
    totalClears: 0,
    towerInstances: [starter],
    teamSquad: [starter.instanceId],
    inventory: { ...DEFAULT_INVENTORY },
    settings: customSettings ? { ...customSettings } : loadLocalSettings(),
  };
}

export function loadLocalSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      language: parsed.language === 'en' ? 'en' : 'zh-TW',
      fontSize: parsed.fontSize === 'sm' || parsed.fontSize === 'lg' ? parsed.fontSize : 'md',
      theme:
        parsed.theme === 'light' || parsed.theme === 'midnight' || parsed.theme === 'dark'
          ? parsed.theme
          : 'dark',
      masterVolume: clampInt(parsed.masterVolume, 0, 100, DEFAULT_SETTINGS.masterVolume),
      musicVolume: clampInt(parsed.musicVolume, 0, 100, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: clampInt(parsed.sfxVolume, 0, 100, DEFAULT_SETTINGS.sfxVolume),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveLocalSettings(settings: GameSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeStatEntry(raw: unknown): TowerStatMods {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const spaRaw = rec.spa !== undefined ? rec.spa : rec.cooldown;
  return {
    atk: clampFloat(rec.atk, -20, 20, 0),
    hp: clampFloat(rec.hp, -20, 20, 0),
    range: clampFloat(rec.range, -20, 20, 0),
    spa: clampFloat(spaRaw, -20, 20, 0),
  };
}

function normalizeTowerInstance(raw: unknown, idx: number): TowerInstance | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const tid =
    typeof rec.towerId === 'string' && ALL_TOWER_IDS.includes(rec.towerId as TowerId)
      ? (rec.towerId as TowerId)
      : 'macrophage';
  const rawId =
    typeof rec.instanceId === 'string' && /^[a-zA-Z0-9_-]{3,48}$/.test(rec.instanceId)
      ? rec.instanceId
      : `unit_${tid}_m${idx}`;
  const trait =
    typeof rec.trait === 'string' && VALID_TRAITS.includes(rec.trait as TraitId)
      ? (rec.trait as TraitId)
      : 'none';

  return {
    instanceId: rawId,
    towerId: tid,
    level: clampInt(rec.level, 1, MAX_TOWER_LEVEL, 1),
    xp: clampInt(rec.xp, 0, 999999, 0),
    evolveTier: clampInt(rec.evolveTier, 1, 5, 1),
    trait,
    statMods: normalizeStatEntry(rec.statMods),
    obtainedAt: clampInt(rec.obtainedAt, 0, 9999999999999, Date.now()),
  };
}

function migrateLegacyInstances(raw: Record<string, unknown>): {
  instances: TowerInstance[];
  squad: string[];
} {
  const ownedRaw = Array.isArray(raw.ownedTowers) ? raw.ownedTowers : ['macrophage'];
  const ownedIds = Array.from(
    new Set(
      ownedRaw.filter(
        (id): id is TowerId => typeof id === 'string' && ALL_TOWER_IDS.includes(id as TowerId),
      ),
    ),
  );
  if (ownedIds.length === 0) ownedIds.push('macrophage');

  const levels = (raw.towerLevels || {}) as Record<string, unknown>;
  const evolves = (raw.towerEvolve || {}) as Record<string, unknown>;
  const traits = (raw.towerTraits || {}) as Record<string, unknown>;
  const mods = (raw.towerStatMods || {}) as Record<string, unknown>;

  const instances: TowerInstance[] = ownedIds.map((tid, idx) =>
    createTowerInstance(tid, {
      instanceId: idx === 0 && tid === 'macrophage' ? 'unit_macrophage_starter' : `unit_${tid}_m${idx}`,
      level: clampInt(levels[tid], 1, MAX_TOWER_LEVEL, 1),
      xp: 0,
      evolveTier: clampInt(evolves[tid], 1, 5, 1),
      trait:
        typeof traits[tid] === 'string' && VALID_TRAITS.includes(traits[tid] as TraitId)
          ? (traits[tid] as TraitId)
          : 'none',
      statMods: normalizeStatEntry(mods[tid]),
    }),
  );

  const legacySquad = Array.isArray(raw.teamSquad) ? raw.teamSquad : [];
  const mappedSquad = legacySquad
    .map((tid) => instances.find((u) => u.towerId === tid)?.instanceId)
    .filter((id): id is string => Boolean(id));

  return {
    instances,
    squad:
      mappedSquad.length > 0
        ? Array.from(new Set(mappedSquad)).slice(0, MAX_SQUAD_SLOTS)
        : [instances[0].instanceId],
  };
}

function normalizeTowerInstances(raw: unknown, legacySource?: Record<string, unknown>): TowerInstance[] {
  if (Array.isArray(raw) && raw.length > 0) {
    const parsed = raw
      .map((item, idx) => normalizeTowerInstance(item, idx))
      .filter((item): item is TowerInstance => item !== null)
      .slice(0, MAX_TOWER_SLOTS);
    if (parsed.length > 0) {
      // Ensure unique instanceIds
      const seen = new Set<string>();
      return parsed.map((u, idx) => {
        if (!seen.has(u.instanceId)) {
          seen.add(u.instanceId);
          return u;
        }
        const uniqueId = `${u.instanceId}_${idx}`;
        seen.add(uniqueId);
        return { ...u, instanceId: uniqueId };
      });
    }
  }
  if (legacySource) {
    return migrateLegacyInstances(legacySource).instances;
  }
  return [makeStarterInstance()];
}

function normalizeTeamSquad(raw: unknown, instances: TowerInstance[]): string[] {
  const validIds = new Set(instances.map((u) => u.instanceId));
  if (Array.isArray(raw)) {
    const filtered = raw.filter((id): id is string => typeof id === 'string' && validIds.has(id));
    const unique = Array.from(new Set(filtered)).slice(0, MAX_SQUAD_SLOTS);
    if (unique.length > 0) return unique;

    // Fallback: match legacy towerId strings if migrating
    const mapped = raw
      .map((tid) => instances.find((u) => u.towerId === tid)?.instanceId)
      .filter((id): id is string => Boolean(id));
    if (mapped.length > 0) return Array.from(new Set(mapped)).slice(0, MAX_SQUAD_SLOTS);
  }
  return [instances[0]?.instanceId ?? 'unit_macrophage_starter'];
}

function normalizeInventory(raw: unknown): InventoryMap {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return {
    atpCoins: clampInt(rec.atpCoins, 0, 999999, DEFAULT_INVENTORY.atpCoins),
    nucleusShard: clampInt(rec.nucleusShard, 0, 999999, DEFAULT_INVENTORY.nucleusShard),
    antibodyEssence: clampInt(rec.antibodyEssence, 0, 999999, DEFAULT_INVENTORY.antibodyEssence),
    geneSerum: clampInt(rec.geneSerum, 0, 999999, DEFAULT_INVENTORY.geneSerum),
    telomerase: clampInt(rec.telomerase, 0, 999999, DEFAULT_INVENTORY.telomerase),
    advTelomerase: clampInt(rec.advTelomerase, 0, 999999, DEFAULT_INVENTORY.advTelomerase),
  };
}

export function loadGuestSave(): PlayerProgress | null {
  try {
    const raw =
      localStorage.getItem(GUEST_STORAGE_KEY) ||
      localStorage.getItem('cell_defense_guest_save_v3') ||
      localStorage.getItem('cell_defense_guest_save_v2') ||
      localStorage.getItem('cell_defense_guest_save_v1');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const towerInstances = normalizeTowerInstances(parsed.towerInstances, parsed);
    return {
      nickname: sanitizeNickname(String(parsed.nickname || '小細胞見習生')),
      accountMode: 'guest',
      uid: null,
      unlockedChapter: clampInt(parsed.unlockedChapter, 1, 5, 1),
      unlockedStage: clampInt(parsed.unlockedStage, 1, 5, 1),
      clearedStages: Array.isArray(parsed.clearedStages) ? parsed.clearedStages.slice(0, 25) : [],
      bestEndlessWave: clampInt(parsed.bestEndlessWave, 0, 99999, 0),
      bestEndlessScore: clampInt(parsed.bestEndlessScore, 0, 99999999, 0),
      totalClears: clampInt(parsed.totalClears, 0, 99999, 0),
      towerInstances,
      teamSquad: normalizeTeamSquad(parsed.teamSquad, towerInstances),
      inventory: normalizeInventory(parsed.inventory),
      settings:
        parsed.settings && typeof parsed.settings === 'object'
          ? { ...DEFAULT_SETTINGS, ...(parsed.settings as Partial<GameSettings>) }
          : loadLocalSettings(),
    };
  } catch {
    return null;
  }
}

export function saveGuestSave(progress: PlayerProgress): void {
  try {
    const towerInstances = normalizeTowerInstances(progress.towerInstances);
    const payload: PlayerProgress = {
      ...progress,
      accountMode: 'guest',
      uid: null,
      clearedStages: progress.clearedStages.slice(0, 25),
      towerInstances,
      teamSquad: normalizeTeamSquad(progress.teamSquad, towerInstances),
      inventory: normalizeInventory(progress.inventory),
    };
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(payload));
    saveLocalSettings(progress.settings);
  } catch {
    // Ignore storage quota errors
  }
}

export function clearGuestSave(): void {
  try {
    localStorage.removeItem(GUEST_STORAGE_KEY);
    localStorage.removeItem('cell_defense_guest_save_v3');
    localStorage.removeItem('cell_defense_guest_save_v2');
    localStorage.removeItem('cell_defense_guest_save_v1');
  } catch {
    // Ignore storage errors
  }
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, Math.round(val)));
}

function clampFloat(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  const clamped = Math.min(max, Math.max(min, val));
  return Math.round(clamped * 10) / 10;
}

export function sanitizeNickname(raw: string): string {
  const trimmed = raw.trim().slice(0, 24);
  return trimmed.length > 0 ? trimmed : '免疫指揮官';
}

export async function loadOrCreateCloudSave(
  uid: string,
  preferredNickname: string,
  seedProgress?: PlayerProgress | null,
): Promise<PlayerProgress> {
  const docPath = `players/${uid}`;
  const playerRef = doc(db, 'players', uid);

  let snap;
  try {
    snap = await getDoc(playerRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  if (snap && snap.exists()) {
    const data = snap.data() as Record<string, unknown>;
    const settings: GameSettings = {
      language: data.settingsLanguage === 'en' ? 'en' : 'zh-TW',
      fontSize:
        data.settingsFontSize === 'sm' || data.settingsFontSize === 'lg' ? data.settingsFontSize : 'md',
      theme:
        data.settingsTheme === 'light' ||
        data.settingsTheme === 'midnight' ||
        data.settingsTheme === 'dark'
          ? data.settingsTheme
          : 'dark',
      masterVolume: clampInt(data.settingsMasterVolume, 0, 100, 80),
      musicVolume: clampInt(data.settingsMusicVolume, 0, 100, 65),
      sfxVolume: clampInt(data.settingsSfxVolume, 0, 100, 85),
    };
    saveLocalSettings(settings);

    const towerInstances = normalizeTowerInstances(data.towerInstances, data);
    const loaded: PlayerProgress = {
      nickname: sanitizeNickname(String(data.nickname ?? preferredNickname)),
      accountMode: 'cloud',
      uid,
      unlockedChapter: clampInt(data.unlockedChapter, 1, 5, 1),
      unlockedStage: clampInt(data.unlockedStage, 1, 5, 1),
      clearedStages: Array.isArray(data.clearedStages)
        ? data.clearedStages.filter((s): s is string => typeof s === 'string').slice(0, 25)
        : [],
      bestEndlessWave: clampInt(data.bestEndlessWave, 0, 99999, 0),
      bestEndlessScore: clampInt(data.bestEndlessScore, 0, 99999999, 0),
      totalClears: clampInt(data.totalClears, 0, 99999, 0),
      towerInstances,
      teamSquad: normalizeTeamSquad(data.teamSquad, towerInstances),
      inventory: normalizeInventory(data.inventory),
      settings,
    };

    const rawInstances = Array.isArray(data.towerInstances) ? data.towerInstances : [];
    const needsSpaOrRangeMigration = rawInstances.some((inst) => {
      if (!inst || typeof inst !== 'object') return true;
      const rec = inst as Record<string, unknown>;
      if (rec.xp === undefined || (typeof rec.level === 'number' && rec.level > MAX_TOWER_LEVEL)) {
        return true;
      }
      const sm = rec.statMods as Record<string, unknown> | undefined;
      if (!sm || sm.spa === undefined || sm.cooldown !== undefined) return true;
      return ['atk', 'hp', 'range', 'spa'].some(
        (k) => typeof sm[k] === 'number' && Number(sm[k]) > 20,
      );
    });

    if (
      !data.towerInstances ||
      !data.settingsTheme ||
      data.ownedTowers !== undefined ||
      data.towerLevels !== undefined ||
      data.towerEvolve !== undefined ||
      data.towerTraits !== undefined ||
      data.towerStatMods !== undefined ||
      needsSpaOrRangeMigration
    ) {
      try {
        await updateDoc(playerRef, {
          towerInstances: loaded.towerInstances,
          teamSquad: loaded.teamSquad,
          inventory: loaded.inventory,
          settingsTheme: loaded.settings.theme,
          ownedTowers: deleteField(),
          towerLevels: deleteField(),
          towerEvolve: deleteField(),
          towerTraits: deleteField(),
          towerStatMods: deleteField(),
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    }

    return loaded;
  }

  const baseSettings = seedProgress?.settings ?? loadLocalSettings();
  const safeNickname = sanitizeNickname(preferredNickname);
  const towerInstances = normalizeTowerInstances(seedProgress?.towerInstances);
  const newProgress: PlayerProgress = {
    nickname: safeNickname,
    accountMode: 'cloud',
    uid,
    unlockedChapter: clampInt(seedProgress?.unlockedChapter, 1, 5, 1),
    unlockedStage: clampInt(seedProgress?.unlockedStage, 1, 5, 1),
    clearedStages: (seedProgress?.clearedStages ?? []).slice(0, 25),
    bestEndlessWave: clampInt(seedProgress?.bestEndlessWave, 0, 99999, 0),
    bestEndlessScore: clampInt(seedProgress?.bestEndlessScore, 0, 99999999, 0),
    totalClears: clampInt(seedProgress?.totalClears, 0, 99999, 0),
    towerInstances,
    teamSquad: normalizeTeamSquad(seedProgress?.teamSquad, towerInstances),
    inventory: normalizeInventory(seedProgress?.inventory),
    settings: baseSettings,
  };

  try {
    await setDoc(playerRef, {
      uid,
      nickname: newProgress.nickname,
      unlockedChapter: newProgress.unlockedChapter,
      unlockedStage: newProgress.unlockedStage,
      clearedStages: newProgress.clearedStages,
      bestEndlessWave: newProgress.bestEndlessWave,
      bestEndlessScore: newProgress.bestEndlessScore,
      totalClears: newProgress.totalClears,
      towerInstances: newProgress.towerInstances,
      teamSquad: newProgress.teamSquad,
      inventory: newProgress.inventory,
      settingsLanguage: newProgress.settings.language,
      settingsFontSize: newProgress.settings.fontSize,
      settingsTheme: newProgress.settings.theme,
      settingsMasterVolume: newProgress.settings.masterVolume,
      settingsMusicVolume: newProgress.settings.musicVolume,
      settingsSfxVolume: newProgress.settings.sfxVolume,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return newProgress;
}

export async function syncCloudSettings(uid: string, nickname: string, settings: GameSettings): Promise<void> {
  const docPath = `players/${uid}`;
  try {
    await updateDoc(doc(db, 'players', uid), {
      nickname: sanitizeNickname(nickname),
      settingsLanguage: settings.language,
      settingsFontSize: settings.fontSize,
      settingsTheme: settings.theme,
      settingsMasterVolume: clampInt(settings.masterVolume, 0, 100, 80),
      settingsMusicVolume: clampInt(settings.musicVolume, 0, 100, 65),
      settingsSfxVolume: clampInt(settings.sfxVolume, 0, 100, 85),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function syncCloudProgress(progress: PlayerProgress): Promise<void> {
  if (!progress.uid) return;
  const docPath = `players/${progress.uid}`;
  try {
    await updateDoc(doc(db, 'players', progress.uid), {
      unlockedChapter: clampInt(progress.unlockedChapter, 1, 5, 1),
      unlockedStage: clampInt(progress.unlockedStage, 1, 5, 1),
      clearedStages: progress.clearedStages.slice(0, 25),
      bestEndlessWave: clampInt(progress.bestEndlessWave, 0, 99999, 0),
      bestEndlessScore: clampInt(progress.bestEndlessScore, 0, 99999999, 0),
      totalClears: clampInt(progress.totalClears, 0, 99999, 0),
      towerInstances: normalizeTowerInstances(progress.towerInstances),
      inventory: normalizeInventory(progress.inventory),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function syncCloudSquadAndUpgrades(progress: PlayerProgress): Promise<void> {
  if (!progress.uid) return;
  const docPath = `players/${progress.uid}`;
  const towerInstances = normalizeTowerInstances(progress.towerInstances);
  try {
    await updateDoc(doc(db, 'players', progress.uid), {
      towerInstances,
      teamSquad: normalizeTeamSquad(progress.teamSquad, towerInstances),
      inventory: normalizeInventory(progress.inventory),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function submitEndlessLeaderboard(progress: PlayerProgress): Promise<void> {
  if (!progress.uid) return;
  const uid = progress.uid;
  const docPath = `${LEADERBOARD_COLLECTION}/${uid}`;
  const entryRef = doc(db, LEADERBOARD_COLLECTION, uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(entryRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  const highestChapter = `${clampInt(progress.unlockedChapter, 1, 5, 1)}-${clampInt(progress.unlockedStage, 1, 5, 1)}`;
  const safeNickname = sanitizeNickname(progress.nickname);
  const safeWave = clampInt(progress.bestEndlessWave, 0, 99999, 0);
  const safeScore = clampInt(progress.bestEndlessScore, 0, 99999999, 0);

  if (existingSnap && existingSnap.exists()) {
    try {
      await updateDoc(entryRef, {
        nickname: safeNickname,
        bestWave: safeWave,
        bestScore: safeScore,
        highestChapter,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }
  } else {
    try {
      await setDoc(entryRef, {
        uid,
        nickname: safeNickname,
        bestWave: safeWave,
        bestScore: safeScore,
        highestChapter,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, docPath);
    }
  }
}

export async function syncLeaderboardNickname(uid: string, nickname: string): Promise<void> {
  const docPath = `${LEADERBOARD_COLLECTION}/${uid}`;
  const entryRef = doc(db, LEADERBOARD_COLLECTION, uid);
  try {
    const snap = await getDoc(entryRef);
    if (snap.exists()) {
      await updateDoc(entryRef, {
        nickname: sanitizeNickname(nickname),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCloudPlayerData(uid: string): Promise<void> {
  const playerPath = `players/${uid}`;
  try {
    await deleteDoc(doc(db, 'players', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, playerPath);
  }

  const lbPath = `${LEADERBOARD_COLLECTION}/${uid}`;
  try {
    await deleteDoc(doc(db, LEADERBOARD_COLLECTION, uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, lbPath);
  }

  try {
    await deleteDoc(doc(db, 'leaderboard', uid));
  } catch {
    // Ignore if legacy entry does not exist
  }
}

export async function fetchTopLeaderboard(): Promise<LeaderboardEntry[]> {
  const colPath = LEADERBOARD_COLLECTION;
  try {
    const q = query(collection(db, colPath), orderBy('bestScore', 'desc'), limit(50));
    const snapshot = await getDocs(q);
    return snapshot.docs.map((d) => {
      const data = d.data();
      const ts = data.updatedAt as Timestamp | undefined;
      const updatedAtLabel =
        ts && typeof ts.toDate === 'function' ? ts.toDate().toLocaleDateString() : '-';
      return {
        uid: String(data.uid ?? d.id),
        nickname: String(data.nickname ?? 'Commander'),
        bestWave: clampInt(data.bestWave, 0, 99999, 0),
        bestScore: clampInt(data.bestScore, 0, 99999999, 0),
        highestChapter: String(data.highestChapter ?? '1-1'),
        updatedAtLabel,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}
