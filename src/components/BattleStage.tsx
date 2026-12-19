import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpCircle,
  FastForward,
  Heart,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  CELL_TOWERS,
  MAX_SQUAD_SLOTS,
  RARITY_DEPLOY_LIMIT,
  RARITY_STYLE,
  computeEffectiveStats,
  formatRangeUnits,
} from '../data/chapters';
import { TowerStatBar } from './TowerStatBar';
import {
  ARENA_HEIGHT,
  ARENA_WIDTH,
  CHAPTER_MAPS,
  ENEMY_ARCHETYPES,
  TOWER_DEPLOY_META,
  buildWaveEntries,
  isPointInVessel,
  type EnemyKind,
  type Point2D,
} from '../data/stages';
import type {
  BattleConfig,
  BattleOutcome,
  PlayerProgress,
  TowerId,
  TowerInstance,
  TowerRarity,
} from '../types/game';
import { audioEngine } from '../utils/audio';

interface BattleStageProps {
  config: BattleConfig;
  progress: PlayerProgress;
  t: (key: string) => string;
  onExitLobby: () => void;
  onCommitOutcome: (outcome: BattleOutcome) => Promise<void>;
  onRestartBattle: () => void;
}

interface ComputedTowerStats {
  instance: TowerInstance;
  towerId: TowerId;
  rarity: TowerRarity;
  deployCap: number;
  zone: 'vessel' | 'tissue';
  cost: number;
  blockCap: number;
  maxHp: number;
  atk: number;
  range: number;
  spa: number;
  critChance: number;
  selfRegenPct: number;
}

interface PlacedTowerEntity {
  fieldId: string;
  sourceInstanceId: string;
  towerId: TowerId;
  rarity: TowerRarity;
  battleTier: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  baseMaxHp: number;
  atk: number;
  baseAtk: number;
  range: number;
  baseRange: number;
  spa: number;
  baseSpa: number;
  zone: 'vessel' | 'tissue';
  cost: number;
  investedAtp: number;
  blockCap: number;
  critChance: number;
  selfRegenPct: number;
  attackTimer: number;
  flashTimer: number;
  kills: number;
}

interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  laneIdx: number;
  waypointIdx: number;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  atk: number;
  attackRange: number;
  ranged: boolean;
  coreDamage: number;
  atpReward: number;
  xpReward: number;
  scoreReward: number;
  radius: number;
  color: string;
  accentColor: string;
  attackTimer: number;
  slowTimer: number;
  blockedByFieldId: string | null;
}

interface ProjectileEntity {
  x: number;
  y: number;
  targetKind: 'enemy' | 'tower';
  targetId: number | string;
  sourceFieldId?: string;
  sourceInstanceId?: string;
  speed: number;
  damage: number;
  isCrit: boolean;
  color: string;
  isAntibody: boolean;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface SlashEffect {
  x: number;
  y: number;
  color: string;
  radius: number;
  life: number;
  maxLife: number;
}

interface SpawnTicket {
  kind: EnemyKind;
  delayLeft: number;
  hpScale: number;
  atkScale: number;
  laneIdx: number;
}

interface FieldTowerHudSnapshot {
  fieldId: string;
  sourceInstanceId: string;
  towerId: TowerId;
  rarity: TowerRarity;
  battleTier: number;
  hp: number;
  maxHp: number;
  atk: number;
  range: number;
  spa: number;
  kills: number;
  investedAtp: number;
  upgradeCost: number | null;
}

interface SimState {
  phase: 'prep' | 'fighting' | 'ended';
  wave: number;
  prepTimer: number;
  atp: number;
  coreHp: number;
  maxCoreHp: number;
  kills: number;
  score: number;
  towers: PlacedTowerEntity[];
  enemies: EnemyEntity[];
  projectiles: ProjectileEntity[];
  floats: FloatingText[];
  slashes: SlashEffect[];
  spawnQueue: SpawnTicket[];
  nextEnemyId: number;
  nextFieldId: number;
  xpEarnedByUnit: Record<string, number>;
  bloodDots: { laneIdx: number; progress: number; speed: number; r: number }[];
  outcome: BattleOutcome | null;
}

const MAX_BATTLE_TIER = 5;

function getBattleUpgradeCost(baseCost: number, currentTier: number): number {
  return Math.round(baseCost * (0.7 + currentTier * 0.45));
}

function getTierScaledStats(
  baseHp: number,
  baseAtk: number,
  baseRange: number,
  baseSpa: number,
  tier: number,
) {
  const tierMult = 1 + (tier - 1) * 0.22;
  const spaMult = 1 + (tier - 1) * 0.04;
  const rangeMult = tier >= 5 ? 1.12 : tier >= 3 ? 1.06 : 1.0;
  return {
    maxHp: Math.round(baseHp * tierMult),
    atk: Math.round(baseAtk * tierMult),
    range: Math.round(baseRange * rangeMult),
    spa: Math.max(0.32, baseSpa / spaMult),
  };
}

function buildTowerStats(inst: TowerInstance): ComputedTowerStats {
  const info = CELL_TOWERS[inst.towerId];
  const meta = TOWER_DEPLOY_META[inst.towerId];
  const eff = computeEffectiveStats(inst);

  return {
    instance: inst,
    towerId: inst.towerId,
    rarity: info.rarity,
    deployCap: RARITY_DEPLOY_LIMIT[info.rarity],
    zone: meta.zone,
    cost: meta.cost,
    blockCap: meta.blockCap,
    maxHp: eff.hp,
    atk: eff.atk,
    range: eff.range,
    spa: eff.spa,
    critChance: inst.trait === 'crit_18' ? 0.18 : 0,
    selfRegenPct: inst.trait === 'regen_5' ? 0.05 : 0,
  };
}

const RARITY_RING_COLOR: Record<TowerRarity, string> = {
  Rare: '#38BDF8',
  Epic: '#A855F7',
  Legendary: '#FBBF24',
  Mythic: '#F43F5E',
};

function getRoadStartX(
  lane: Point2D[],
  viewport: { scale: number; offsetX: number },
): number {
  const safeScale = Math.max(0.35, viewport.scale);
  return Math.min(lane[0].x, (-viewport.offsetX + 24) / safeScale);
}

export function BattleStage({
  config,
  progress,
  t,
  onExitLobby,
  onCommitOutcome,
  onRestartBattle,
}: BattleStageProps) {
  const isZh = progress.settings.language === 'zh-TW';
  const isDarkTheme = progress.settings.theme !== 'light';
  const layout = CHAPTER_MAPS[config.chapterId] ?? CHAPTER_MAPS[1];

  const squadSlots: (ComputedTowerStats | null)[] = useMemo(() => {
    return Array.from({ length: MAX_SQUAD_SLOTS }, (_, idx) => {
      const id = progress.teamSquad[idx];
      if (!id) return null;
      const found = progress.towerInstances.find((u) => u.instanceId === id);
      return found ? buildTowerStats(found) : null;
    });
  }, [progress.teamSquad, progress.towerInstances]);

  const squadUnits = useMemo(
    () => squadSlots.filter((s): s is ComputedTowerStats => s !== null),
    [squadSlots],
  );

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const portraitsRef = useRef<Partial<Record<TowerId, HTMLImageElement>>>({});
  const hoverPointRef = useRef<Point2D | null>(null);
  const viewportRef = useRef({
    vw: ARENA_WIDTH,
    vh: ARENA_HEIGHT,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });

  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [selectedDeployId, setSelectedDeployId] = useState<string | null>(
    squadUnits[0]?.instance.instanceId ?? null,
  );
  const [inspectedFieldId, setInspectedFieldId] = useState<string | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [hud, setHud] = useState({
    wave: 1,
    atp: config.startingAtp,
    coreHp: config.coreHp,
    maxCoreHp: config.coreHp,
    kills: 0,
    score: 0,
    phase: 'prep' as 'prep' | 'fighting' | 'ended',
    prepTimer: 2.5,
    deployedBySource: {} as Record<string, number>,
    fieldTowers: [] as FieldTowerHudSnapshot[],
  });
  const [outcome, setOutcome] = useState<BattleOutcome | null>(null);
  const [savingResult, setSavingResult] = useState(false);
  const committedRef = useRef(false);

  const pausedRef = useRef(paused);
  const speedRef = useRef(speed);
  const selectedDeployIdRef = useRef(selectedDeployId);
  const inspectedFieldIdRef = useRef(inspectedFieldId);

  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    selectedDeployIdRef.current = selectedDeployId;
  }, [selectedDeployId]);

  useEffect(() => {
    inspectedFieldIdRef.current = inspectedFieldId;
  }, [inspectedFieldId]);

  const simRef = useRef<SimState>({
    phase: 'prep',
    wave: 1,
    prepTimer: 2.5,
    atp: config.startingAtp,
    coreHp: config.coreHp,
    maxCoreHp: config.coreHp,
    kills: 0,
    score: 0,
    towers: [],
    enemies: [],
    projectiles: [],
    floats: [],
    slashes: [],
    spawnQueue: [],
    nextEnemyId: 1,
    nextFieldId: 1,
    xpEarnedByUnit: {},
    bloodDots: Array.from({ length: 22 }, (_, i) => ({
      laneIdx: i % layout.lanes.length,
      progress: (i * 0.068) % 1,
      speed: 0.048 + (i % 4) * 0.011,
      r: 3.5 + (i % 3),
    })),
    outcome: null,
  });

  useEffect(() => {
    (Object.keys(CELL_TOWERS) as TowerId[]).forEach((tid) => {
      if (!portraitsRef.current[tid]) {
        const img = new Image();
        img.src = CELL_TOWERS[tid].imageSrc;
        portraitsRef.current[tid] = img;
      }
    });
  }, []);

  const syncHudSnapshot = useCallback(() => {
    const sim = simRef.current;
    const counts: Record<string, number> = {};
    const fieldTowers: FieldTowerHudSnapshot[] = sim.towers.map((tw) => {
      counts[tw.sourceInstanceId] = (counts[tw.sourceInstanceId] ?? 0) + 1;
      return {
        fieldId: tw.fieldId,
        sourceInstanceId: tw.sourceInstanceId,
        towerId: tw.towerId,
        rarity: tw.rarity,
        battleTier: tw.battleTier,
        hp: tw.hp,
        maxHp: tw.maxHp,
        atk: tw.atk,
        range: tw.range,
        spa: tw.spa,
        kills: tw.kills,
        investedAtp: tw.investedAtp,
        upgradeCost:
          tw.battleTier < MAX_BATTLE_TIER ? getBattleUpgradeCost(tw.cost, tw.battleTier) : null,
      };
    });

    setHud({
      wave: sim.wave,
      atp: Math.floor(sim.atp),
      coreHp: sim.coreHp,
      maxCoreHp: sim.maxCoreHp,
      kills: sim.kills,
      score: Math.round(sim.score),
      phase: sim.phase,
      prepTimer: sim.prepTimer,
      deployedBySource: counts,
      fieldTowers,
    });
  }, []);

  const enqueueWave = useCallback(
    (waveNum: number) => {
      const sim = simRef.current;
      const entries = buildWaveEntries(config, waveNum);
      let cursor = 0.4;
      let idx = 0;
      for (const entry of entries) {
        for (let c = 0; c < entry.count; c += 1) {
          sim.spawnQueue.push({
            kind: entry.kind,
            delayLeft: cursor,
            hpScale: entry.hpScale,
            atkScale: entry.atkScale,
            laneIdx: idx % layout.lanes.length,
          });
          cursor += entry.intervalSec;
          idx += 1;
        }
      }
      sim.phase = 'fighting';
    },
    [config, layout.lanes.length],
  );

  const finishBattle = useCallback(
    async (finalOutcome: BattleOutcome) => {
      if (committedRef.current) return;
      committedRef.current = true;
      setOutcome(finalOutcome);
      if (finalOutcome.victory || config.mode === 'endless') {
        audioEngine.playSuccess();
      } else {
        audioEngine.playDefeat();
      }
      setSavingResult(true);
      await onCommitOutcome(finalOutcome);
      setSavingResult(false);
    },
    [config.mode, onCommitOutcome],
  );

  const canPlaceAt = useCallback(
    (point: Point2D, stats: ComputedTowerStats): { ok: boolean; reasonKey?: string } => {
      const { vw, vh, scale, offsetX, offsetY } = viewportRef.current;
      const screenX = point.x * scale + offsetX;
      const screenY = point.y * scale + offsetY;
      if (screenX < 28 || screenX > vw - 28 || screenY < 62 || screenY > vh - 86) {
        return { ok: false, reasonKey: 'battleOutOfBounds' };
      }
      const roadStartX = getRoadStartX(layout.lanes[0], viewportRef.current);
      const inVessel = isPointInVessel(point, layout, roadStartX);
      if (stats.zone === 'vessel' && !inVessel) {
        return { ok: false, reasonKey: 'battleNeedVessel' };
      }
      if (stats.zone === 'tissue' && inVessel) {
        return { ok: false, reasonKey: 'battleNeedTissue' };
      }
      for (const tw of simRef.current.towers) {
        if (Math.hypot(tw.x - point.x, tw.y - point.y) < 46) {
          return { ok: false, reasonKey: 'battleTooClose' };
        }
      }
      return { ok: true };
    },
    [layout],
  );

  const toArenaPoint = (clientX: number, clientY: number): Point2D | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const { scale, offsetX, offsetY } = viewportRef.current;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  };

  const awardKillXp = (
    sim: SimState,
    killerSourceId: string | undefined,
    xpReward: number,
  ) => {
    if (killerSourceId) {
      sim.xpEarnedByUnit[killerSourceId] = (sim.xpEarnedByUnit[killerSourceId] ?? 0) + xpReward;
    }
    const assistXp = Math.max(1, Math.ceil(xpReward * 0.35));
    const uniqueFieldSources = new Set(sim.towers.map((tw) => tw.sourceInstanceId));
    uniqueFieldSources.forEach((srcId) => {
      if (srcId !== killerSourceId) {
        sim.xpEarnedByUnit[srcId] = (sim.xpEarnedByUnit[srcId] ?? 0) + assistXp;
      }
    });
  };

  const handleCanvasClick = (clientX: number, clientY: number) => {
    const pt = toArenaPoint(clientX, clientY);
    if (!pt) return;
    const sim = simRef.current;
    if (sim.phase === 'ended') return;

    // 1. Inspect existing field tower if clicked
    const clickedTower = sim.towers.find((tw) => Math.hypot(tw.x - pt.x, tw.y - pt.y) <= 24);
    if (clickedTower) {
      audioEngine.playClick();
      setInspectedFieldId((prev) =>
        prev === clickedTower.fieldId ? null : clickedTower.fieldId,
      );
      return;
    }

    // 2. Otherwise deploy selected squad tower (subject to rarity cap, NO cooldown)
    const deployId = selectedDeployIdRef.current;
    if (!deployId) {
      setInspectedFieldId(null);
      return;
    }
    const stats = squadUnits.find((u) => u.instance.instanceId === deployId);
    if (!stats) return;

    const deployedCount = sim.towers.filter((tw) => tw.sourceInstanceId === deployId).length;
    if (deployedCount >= stats.deployCap || sim.atp < stats.cost) return;

    const check = canPlaceAt(pt, stats);
    if (!check.ok) return;

    audioEngine.playPlace();
    sim.atp -= stats.cost;
    const newFieldId = `fld_${sim.nextFieldId++}`;
    sim.towers.push({
      fieldId: newFieldId,
      sourceInstanceId: stats.instance.instanceId,
      towerId: stats.towerId,
      rarity: stats.rarity,
      battleTier: 1,
      x: pt.x,
      y: pt.y,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      baseMaxHp: stats.maxHp,
      atk: stats.atk,
      baseAtk: stats.atk,
      range: stats.range,
      baseRange: stats.range,
      spa: stats.spa,
      baseSpa: stats.spa,
      zone: stats.zone,
      cost: stats.cost,
      investedAtp: stats.cost,
      blockCap: stats.blockCap,
      critChance: stats.critChance,
      selfRegenPct: stats.selfRegenPct,
      attackTimer: 0.2,
      flashTimer: 0.18,
      kills: 0,
    });
    sim.slashes.push({
      x: pt.x,
      y: pt.y,
      color: RARITY_RING_COLOR[stats.rarity],
      radius: 30,
      life: 0.26,
      maxLife: 0.26,
    });
    setInspectedFieldId(newFieldId);
    syncHudSnapshot();
  };

  const handleUpgradeFieldTower = (fieldId: string) => {
    const sim = simRef.current;
    const tw = sim.towers.find((item) => item.fieldId === fieldId);
    if (!tw || tw.battleTier >= MAX_BATTLE_TIER) return;
    const cost = getBattleUpgradeCost(tw.cost, tw.battleTier);
    if (sim.atp < cost) return;

    sim.atp -= cost;
    tw.investedAtp += cost;
    tw.battleTier += 1;

    const scaled = getTierScaledStats(
      tw.baseMaxHp,
      tw.baseAtk,
      tw.baseRange,
      tw.baseSpa,
      tw.battleTier,
    );
    const hpGain = Math.max(0, scaled.maxHp - tw.maxHp) + Math.round(scaled.maxHp * 0.25);
    tw.maxHp = scaled.maxHp;
    tw.hp = Math.min(tw.maxHp, tw.hp + hpGain);
    tw.atk = scaled.atk;
    tw.range = scaled.range;
    tw.spa = scaled.spa;
    tw.flashTimer = 0.2;

    sim.slashes.push({
      x: tw.x,
      y: tw.y,
      color: '#FBBF24',
      radius: 34,
      life: 0.3,
      maxLife: 0.3,
    });
    sim.floats.push({
      x: tw.x,
      y: tw.y - 24,
      text: `UP Lv.${tw.battleTier}`,
      color: '#FDE047',
      life: 0.95,
      maxLife: 0.95,
    });
    audioEngine.playSuccess();
    syncHudSnapshot();
  };

  const handleRetreatTower = (fieldId: string) => {
    const sim = simRef.current;
    const idx = sim.towers.findIndex((tw) => tw.fieldId === fieldId);
    if (idx === -1) return;
    const tw = sim.towers[idx];
    const refund = Math.round(tw.investedAtp * 0.7);
    sim.atp += refund;
    sim.towers.splice(idx, 1);
    sim.floats.push({
      x: tw.x,
      y: tw.y - 18,
      text: `+${refund} ATP`,
      color: '#F59E0B',
      life: 0.9,
      maxLife: 0.9,
    });
    audioEngine.playClick();
    if (inspectedFieldIdRef.current === fieldId) {
      setInspectedFieldId(null);
    }
    syncHudSnapshot();
  };

  const handleCallNextWaveNow = () => {
    const sim = simRef.current;
    if (sim.phase !== 'prep') return;
    audioEngine.playClick();
    sim.atp += 25;
    sim.prepTimer = 0;
    enqueueWave(sim.wave);
    syncHudSnapshot();
  };

  // Main Simulation & Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let hudSyncAccum = 0;

    const noHealMode = config.challenge?.id === 'no_heal_siege';
    const toxinStormMode = config.challenge?.id === 'toxin_storm';

    const stepSimulation = (dt: number) => {
      const sim = simRef.current;
      if (sim.phase === 'ended') return;

      for (const dot of sim.bloodDots) {
        dot.progress = (dot.progress + dot.speed * dt) % 1;
      }

      sim.atp += 5.5 * dt;

      if (sim.phase === 'prep') {
        sim.prepTimer -= dt;
        if (sim.prepTimer <= 0) {
          enqueueWave(sim.wave);
        }
      }

      if (sim.phase === 'fighting' && sim.spawnQueue.length > 0) {
        const remaining: SpawnTicket[] = [];
        for (const ticket of sim.spawnQueue) {
          const nextDelay = ticket.delayLeft - dt;
          if (nextDelay <= 0) {
            const arch = ENEMY_ARCHETYPES[ticket.kind];
            const lane = layout.lanes[ticket.laneIdx] ?? layout.lanes[0];
            const roadStartX = getRoadStartX(lane, viewportRef.current);
            const maxHp = Math.round(arch.baseHp * ticket.hpScale);
            sim.enemies.push({
              id: sim.nextEnemyId++,
              kind: ticket.kind,
              laneIdx: ticket.laneIdx,
              waypointIdx: roadStartX < lane[0].x - 1 ? 0 : 1,
              x: roadStartX,
              y: lane[0].y + (Math.random() - 0.5) * 14,
              hp: maxHp,
              maxHp,
              speed: arch.speed,
              atk: Math.round(arch.atk * ticket.atkScale),
              attackRange: toxinStormMode ? Math.max(arch.attackRange, 175) : arch.attackRange,
              ranged: arch.ranged || toxinStormMode,
              coreDamage: arch.coreDamage,
              atpReward: arch.atpReward,
              xpReward: arch.xpReward,
              scoreReward: arch.scoreReward,
              radius: arch.radius,
              color: arch.color,
              accentColor: arch.accentColor,
              attackTimer: 0.4,
              slowTimer: 0,
              blockedByFieldId: null,
            });
          } else {
            remaining.push({ ...ticket, delayLeft: nextDelay });
          }
        }
        sim.spawnQueue = remaining;
      }

      const blockCounts: Record<string, number> = {};
      for (const tw of sim.towers) blockCounts[tw.fieldId] = 0;

      const survivingEnemies: EnemyEntity[] = [];
      for (const en of sim.enemies) {
        if (en.hp <= 0) continue;

        if (en.slowTimer > 0) en.slowTimer = Math.max(0, en.slowTimer - dt);
        if (en.attackTimer > 0) en.attackTimer = Math.max(0, en.attackTimer - dt);

        let blocker = en.blockedByFieldId
          ? sim.towers.find(
              (tw) =>
                tw.fieldId === en.blockedByFieldId &&
                tw.hp > 0 &&
                Math.hypot(tw.x - en.x, tw.y - en.y) <= 38,
            )
          : undefined;

        if (!blocker) {
          en.blockedByFieldId = null;
          for (const tw of sim.towers) {
            if (
              tw.zone === 'vessel' &&
              tw.hp > 0 &&
              (blockCounts[tw.fieldId] ?? 0) < tw.blockCap &&
              Math.hypot(tw.x - en.x, tw.y - en.y) <= 34
            ) {
              blocker = tw;
              en.blockedByFieldId = tw.fieldId;
              break;
            }
          }
        }

        if (blocker) {
          blockCounts[blocker.fieldId] = (blockCounts[blocker.fieldId] ?? 0) + 1;
          if (en.attackTimer <= 0) {
            blocker.hp -= en.atk;
            blocker.flashTimer = 0.14;
            en.attackTimer = 1.1;
          }
        } else {
          const lane = layout.lanes[en.laneIdx] ?? layout.lanes[0];
          const targetWp = lane[en.waypointIdx];
          if (targetWp) {
            const dx = targetWp.x - en.x;
            const dy = targetWp.y - en.y;
            const dist = Math.hypot(dx, dy);
            const effSpeed = en.slowTimer > 0 ? en.speed * 0.62 : en.speed;
            if (dist <= effSpeed * dt + 2) {
              en.x = targetWp.x;
              en.y = targetWp.y;
              en.waypointIdx += 1;
            } else if (dist > 0) {
              en.x += (dx / dist) * effSpeed * dt;
              en.y += (dy / dist) * effSpeed * dt;
            }
          }

          if (en.ranged && en.attackTimer <= 0 && sim.towers.length > 0) {
            let rangedTarget: PlacedTowerEntity | null = null;
            let bestDist = Infinity;
            for (const tw of sim.towers) {
              if (tw.hp <= 0) continue;
              const d = Math.hypot(tw.x - en.x, tw.y - en.y);
              if (d <= en.attackRange && d < bestDist) {
                bestDist = d;
                rangedTarget = tw;
              }
            }
            if (rangedTarget) {
              const dmg =
                toxinStormMode && rangedTarget.zone === 'tissue' ? en.atk * 2 : en.atk;
              sim.projectiles.push({
                x: en.x,
                y: en.y,
                targetKind: 'tower',
                targetId: rangedTarget.fieldId,
                speed: 250,
                damage: dmg,
                isCrit: false,
                color: '#A855F7',
                isAntibody: false,
              });
              en.attackTimer = 1.65;
            }
          }
        }

        const lane = layout.lanes[en.laneIdx] ?? layout.lanes[0];
        if (en.waypointIdx >= lane.length) {
          sim.coreHp = Math.max(0, sim.coreHp - en.coreDamage);
          audioEngine.playHit();
          sim.floats.push({
            x: lane[lane.length - 1].x - 20,
            y: lane[lane.length - 1].y - 20,
            text: `-${en.coreDamage} HP`,
            color: '#EF4444',
            life: 1.0,
            maxLife: 1.0,
          });
          if (sim.coreHp <= 0) {
            sim.phase = 'ended';
            const out: BattleOutcome = {
              victory: false,
              wavesCleared: Math.max(0, sim.wave - 1),
              kills: sim.kills,
              score: Math.round(sim.score),
              coreHpLeft: 0,
              unitXpEarned: { ...sim.xpEarnedByUnit },
            };
            sim.outcome = out;
            void finishBattle(out);
            return;
          }
          continue;
        }

        survivingEnemies.push(en);
      }
      sim.enemies = survivingEnemies;

      // Update Towers
      const aliveTowers: PlacedTowerEntity[] = [];
      for (const tw of sim.towers) {
        if (tw.hp <= 0) {
          sim.floats.push({
            x: tw.x,
            y: tw.y - 14,
            text: isZh ? '陣亡' : 'KO',
            color: '#FB7185',
            life: 0.9,
            maxLife: 0.9,
          });
          if (inspectedFieldIdRef.current === tw.fieldId) {
            setInspectedFieldId(null);
          }
          continue;
        }

        if (tw.flashTimer > 0) tw.flashTimer = Math.max(0, tw.flashTimer - dt);
        if (tw.attackTimer > 0) tw.attackTimer = Math.max(0, tw.attackTimer - dt);

        if (!noHealMode && tw.selfRegenPct > 0 && tw.hp < tw.maxHp) {
          tw.hp = Math.min(tw.maxHp, tw.hp + tw.maxHp * tw.selfRegenPct * dt);
        }

        if (tw.attackTimer <= 0) {
          if (tw.towerId === 'platelet') {
            const atpGain = 9 + tw.battleTier * 2;
            sim.atp += atpGain;
            sim.xpEarnedByUnit[tw.sourceInstanceId] =
              (sim.xpEarnedByUnit[tw.sourceInstanceId] ?? 0) + 3;
            sim.floats.push({
              x: tw.x,
              y: tw.y - 22,
              text: `+${atpGain} ATP`,
              color: '#FBBF24',
              life: 0.85,
              maxLife: 0.85,
            });
            if (!noHealMode) {
              let wounded: PlacedTowerEntity | null = null;
              let lowestRatio = 0.99;
              for (const ally of sim.towers) {
                if (ally.hp <= 0) continue;
                if (Math.hypot(ally.x - tw.x, ally.y - tw.y) <= tw.range) {
                  const ratio = ally.hp / ally.maxHp;
                  if (ratio < lowestRatio) {
                    lowestRatio = ratio;
                    wounded = ally;
                  }
                }
              }
              if (wounded) {
                const healAmt = Math.max(1, Math.round(tw.atk));
                wounded.hp = Math.min(wounded.maxHp, wounded.hp + healAmt);
                sim.floats.push({
                  x: wounded.x,
                  y: wounded.y - 24,
                  text: `+${healAmt}`,
                  color: '#34D399',
                  life: 0.8,
                  maxLife: 0.8,
                });
              }
            }
            tw.attackTimer = tw.spa;
          } else {
            const inRange = sim.enemies
              .filter((e) => e.hp > 0 && Math.hypot(e.x - tw.x, e.y - tw.y) <= tw.range)
              .sort((a, b) => {
                const aBlk = a.blockedByFieldId === tw.fieldId ? 1 : 0;
                const bBlk = b.blockedByFieldId === tw.fieldId ? 1 : 0;
                if (aBlk !== bBlk) return bBlk - aBlk;
                return b.waypointIdx - a.waypointIdx;
              });

            if (inRange.length > 0) {
              const isCrit = tw.critChance > 0 && Math.random() < tw.critChance;
              const dmg = isCrit ? Math.round(tw.atk * 2) : tw.atk;

              if (tw.towerId === 'bcell') {
                const target = inRange[0];
                sim.projectiles.push({
                  x: tw.x,
                  y: tw.y,
                  targetKind: 'enemy',
                  targetId: target.id,
                  sourceFieldId: tw.fieldId,
                  sourceInstanceId: tw.sourceInstanceId,
                  speed: 380,
                  damage: dmg,
                  isCrit,
                  color: '#38BDF8',
                  isAntibody: true,
                });
              } else {
                const hitList = tw.towerId === 'macrophage' ? inRange.slice(0, 2) : [inRange[0]];
                for (const target of hitList) {
                  target.hp -= dmg;
                  if (tw.towerId === 'neutrophil') {
                    target.slowTimer = 2.4;
                  }
                  sim.floats.push({
                    x: target.x + (Math.random() - 0.5) * 10,
                    y: target.y - 16,
                    text: isCrit ? `${dmg}!` : `${dmg}`,
                    color: isCrit ? '#FDE047' : '#FFFFFF',
                    life: 0.65,
                    maxLife: 0.65,
                  });
                  if (target.hp <= 0) {
                    tw.kills += 1;
                    sim.kills += 1;
                    sim.atp += target.atpReward;
                    sim.score += target.scoreReward;
                    awardKillXp(sim, tw.sourceInstanceId, target.xpReward);
                  }
                }
                sim.slashes.push({
                  x: inRange[0].x,
                  y: inRange[0].y,
                  color:
                    tw.towerId === 'tcell'
                      ? '#F43F5E'
                      : tw.towerId === 'neutrophil'
                        ? '#A855F7'
                        : '#FB923C',
                  radius: tw.towerId === 'neutrophil' ? 32 : 24,
                  life: 0.22,
                  maxLife: 0.22,
                });
              }
              tw.attackTimer = tw.spa;
            }
          }
        }

        aliveTowers.push(tw);
      }
      sim.towers = aliveTowers;

      // Update Projectiles
      const activeProjectiles: ProjectileEntity[] = [];
      for (const proj of sim.projectiles) {
        let tx = proj.x;
        let ty = proj.y;
        let hitEnemy: EnemyEntity | undefined;
        let hitTower: PlacedTowerEntity | undefined;

        if (proj.targetKind === 'enemy') {
          hitEnemy = sim.enemies.find((e) => e.id === proj.targetId && e.hp > 0);
          if (!hitEnemy) continue;
          tx = hitEnemy.x;
          ty = hitEnemy.y;
        } else {
          hitTower = sim.towers.find((tw) => tw.fieldId === proj.targetId && tw.hp > 0);
          if (!hitTower) continue;
          tx = hitTower.x;
          ty = hitTower.y;
        }

        const dx = tx - proj.x;
        const dy = ty - proj.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= proj.speed * dt + 8) {
          if (hitEnemy) {
            hitEnemy.hp -= proj.damage;
            sim.floats.push({
              x: hitEnemy.x,
              y: hitEnemy.y - 16,
              text: proj.isCrit ? `${proj.damage}!` : `${proj.damage}`,
              color: proj.isCrit ? '#FDE047' : '#BAE6FD',
              life: 0.65,
              maxLife: 0.65,
            });
            if (hitEnemy.hp <= 0) {
              const killerTower = sim.towers.find((tw) => tw.fieldId === proj.sourceFieldId);
              if (killerTower) killerTower.kills += 1;
              sim.kills += 1;
              sim.atp += hitEnemy.atpReward;
              sim.score += hitEnemy.scoreReward;
              awardKillXp(sim, proj.sourceInstanceId, hitEnemy.xpReward);
            }
          } else if (hitTower) {
            hitTower.hp -= proj.damage;
            hitTower.flashTimer = 0.14;
            sim.floats.push({
              x: hitTower.x,
              y: hitTower.y - 18,
              text: `-${proj.damage}`,
              color: '#C084FC',
              life: 0.65,
              maxLife: 0.65,
            });
          }
          continue;
        }

        proj.x += (dx / dist) * proj.speed * dt;
        proj.y += (dy / dist) * proj.speed * dt;
        activeProjectiles.push(proj);
      }
      sim.projectiles = activeProjectiles;
      sim.enemies = sim.enemies.filter((e) => e.hp > 0);

      sim.floats = sim.floats
        .map((f) => ({ ...f, y: f.y - 26 * dt, life: f.life - dt }))
        .filter((f) => f.life > 0);
      sim.slashes = sim.slashes
        .map((s) => ({ ...s, life: s.life - dt }))
        .filter((s) => s.life > 0);

      if (
        sim.phase === 'fighting' &&
        sim.spawnQueue.length === 0 &&
        sim.enemies.length === 0
      ) {
        if (config.mode !== 'endless' && sim.wave >= config.totalWaves) {
          sim.phase = 'ended';
          const out: BattleOutcome = {
            victory: true,
            wavesCleared: sim.wave,
            kills: sim.kills,
            score: Math.round(sim.score + sim.coreHp * 120),
            coreHpLeft: sim.coreHp,
            unitXpEarned: { ...sim.xpEarnedByUnit },
          };
          sim.outcome = out;
          void finishBattle(out);
        } else {
          sim.wave += 1;
          sim.atp += 45;
          sim.score += 200;
          sim.phase = 'prep';
          sim.prepTimer = 2.6;
        }
      }
    };

    const drawArena = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const vw = Math.max(320, rect.width || window.innerWidth);
      const vh = Math.max(320, rect.height || window.innerHeight);
      const targetW = Math.round(vw * dpr);
      const targetH = Math.round(vh * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      // Compute centered uniform scale between slim floating top & bottom bars
      const topSafe = 54;
      const bottomSafe = 78;
      const usableW = Math.max(280, vw - 24);
      const usableH = Math.max(220, vh - topSafe - bottomSafe);
      const scale = Math.min(usableW / ARENA_WIDTH, usableH / ARENA_HEIGHT);
      const offsetX = (vw - ARENA_WIDTH * scale) * 0.5;
      const offsetY = topSafe + (usableH - ARENA_HEIGHT * scale) * 0.5;
      viewportRef.current = { vw, vh, scale, offsetX, offsetY };

      const sim = simRef.current;

      // 1. Full-Viewport Organ Tissue Background (spreads edge-to-edge across the entire screen)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = isDarkTheme ? layout.organTintDark : layout.organTintLight;
      ctx.fillRect(0, 0, vw, vh);

      const accent = isDarkTheme ? layout.organAccentDark : layout.organAccentLight;
      const cellStep = Math.max(52, 68 * scale);
      for (let gx = 20; gx < vw + cellStep; gx += cellStep) {
        for (let gy = 20; gy < vh + cellStep; gy += cellStep) {
          const rowIdx = Math.floor(gy / cellStep);
          const ox = gx + (rowIdx % 2 === 1 ? cellStep * 0.42 : 0);
          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.arc(ox, gy, 22 * Math.max(0.85, scale), 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(ox, gy, 7 * Math.max(0.85, scale), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Edge-to-edge subtle anatomical vignette
      const vignette = ctx.createRadialGradient(
        vw * 0.5,
        vh * 0.5,
        Math.min(vw, vh) * 0.25,
        vw * 0.5,
        vh * 0.5,
        Math.max(vw, vh) * 0.72,
      );
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, isDarkTheme ? 'rgba(0,0,0,0.42)' : 'rgba(136,19,55,0.1)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, vw, vh);

      // Apply logical arena transform for vessels, towers, enemies & projectiles
      ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
      const leftEdgeArenaX = -offsetX / scale - 24;

      // 2. Multi-layered Dimensional Blood Vessels (with feeder entry extending to left edge of screen)
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const lane of layout.lanes) {
        const tracePath = (yOffset = 0) => {
          ctx.beginPath();
          ctx.moveTo(leftEdgeArenaX, lane[0].y + yOffset);
          ctx.lineTo(lane[0].x, lane[0].y + yOffset);
          for (let i = 1; i < lane.length; i += 1) {
            ctx.lineTo(lane[i].x, lane[i].y + yOffset);
          }
        };

        // Outer depth shadow
        tracePath(5);
        ctx.strokeStyle = isDarkTheme ? 'rgba(0, 0, 0, 0.42)' : 'rgba(136, 19, 55, 0.16)';
        ctx.lineWidth = layout.vesselWidth + 14;
        ctx.stroke();

        // Outer Endothelial Wall
        tracePath(0);
        ctx.strokeStyle = layout.vesselWallColor;
        ctx.lineWidth = layout.vesselWidth + 10;
        ctx.stroke();

        // Inner Crimson Stream
        tracePath(0);
        ctx.strokeStyle = layout.vesselColor;
        ctx.lineWidth = layout.vesselWidth - 2;
        ctx.stroke();

        // Center Lumen Highlight
        tracePath(0);
        ctx.strokeStyle = layout.vesselInnerGlow;
        ctx.lineWidth = layout.vesselWidth * 0.42;
        ctx.globalAlpha = 0.35;
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Flow Guide Dash
        ctx.save();
        ctx.setLineDash([12, 18]);
        tracePath(0);
        ctx.strokeStyle = 'rgba(255, 228, 230, 0.28)';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // Flowing red blood cell accents inside lanes (starting from road entrance)
      for (const dot of sim.bloodDots) {
        const rawLane = layout.lanes[dot.laneIdx] ?? layout.lanes[0];
        const roadStartX = getRoadStartX(rawLane, viewportRef.current);
        const lane =
          roadStartX < rawLane[0].x - 1
            ? [{ x: roadStartX, y: rawLane[0].y }, ...rawLane]
            : rawLane;
        const segFloat = dot.progress * (lane.length - 1);
        const idx = Math.min(lane.length - 2, Math.floor(segFloat));
        const frac = segFloat - idx;
        const px = lane[idx].x + (lane[idx + 1].x - lane[idx].x) * frac;
        const py = lane[idx].y + (lane[idx + 1].y - lane[idx].y) * frac;
        ctx.fillStyle = 'rgba(255, 200, 210, 0.24)';
        ctx.beginPath();
        ctx.arc(px, py, dot.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Spawn Gate(s) at the very beginning of each road & Heart Core Gate
      for (const lane of layout.lanes) {
        const spawnX = getRoadStartX(lane, viewportRef.current);
        const spawnY = lane[0].y;
        ctx.fillStyle = '#4C0519';
        ctx.beginPath();
        ctx.arc(spawnX, spawnY, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FDA4AF';
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      const corePt = layout.lanes[0][layout.lanes[0].length - 1];
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(corePt.x, corePt.y, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFE4E6';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${sim.coreHp}`, corePt.x, corePt.y);

      // 3. Hover Placement Preview
      const hoverPt = hoverPointRef.current;
      const deployId = selectedDeployIdRef.current;
      if (hoverPt && deployId && sim.phase !== 'ended') {
        const stats = squadUnits.find((u) => u.instance.instanceId === deployId);
        const placedCount = sim.towers.filter((tw) => tw.sourceInstanceId === deployId).length;
        if (stats && placedCount < stats.deployCap) {
          const check = canPlaceAt(hoverPt, stats);
          const valid = check.ok && sim.atp >= stats.cost;
          ctx.save();
          ctx.beginPath();
          ctx.arc(hoverPt.x, hoverPt.y, stats.range, 0, Math.PI * 2);
          ctx.fillStyle = valid ? 'rgba(16, 185, 129, 0.14)' : 'rgba(244, 63, 94, 0.14)';
          ctx.fill();
          ctx.strokeStyle = valid ? 'rgba(16, 185, 129, 0.8)' : 'rgba(244, 63, 94, 0.85)';
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 5]);
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(hoverPt.x, hoverPt.y, 22, 0, Math.PI * 2);
          ctx.fillStyle = valid ? 'rgba(16, 185, 129, 0.35)' : 'rgba(244, 63, 94, 0.35)';
          ctx.fill();
          ctx.restore();
        }
      }

      // 4. Placed Cell Towers
      for (const tw of sim.towers) {
        const isInspected = inspectedFieldIdRef.current === tw.fieldId;
        if (isInspected) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(tw.x, tw.y, tw.range, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.78)';
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.stroke();
          ctx.restore();
        }

        const radius = 21;
        ctx.save();
        ctx.beginPath();
        ctx.arc(tw.x, tw.y, radius, 0, Math.PI * 2);
        ctx.closePath();
        ctx.clip();
        const img = portraitsRef.current[tw.towerId];
        if (img && img.complete && img.naturalWidth > 0) {
          ctx.drawImage(img, tw.x - radius, tw.y - radius, radius * 2, radius * 2);
        } else {
          ctx.fillStyle = '#FFE4E6';
          ctx.fillRect(tw.x - radius, tw.y - radius, radius * 2, radius * 2);
        }
        ctx.restore();

        ctx.beginPath();
        ctx.arc(tw.x, tw.y, radius, 0, Math.PI * 2);
        ctx.strokeStyle =
          tw.flashTimer > 0
            ? '#FFFFFF'
            : isInspected
              ? '#FDE047'
              : RARITY_RING_COLOR[tw.rarity];
        ctx.lineWidth = isInspected ? 3.5 : 2.8;
        ctx.stroke();

        // Battle Upgrade Tier Badge
        if (tw.battleTier > 1) {
          ctx.fillStyle = '#F59E0B';
          ctx.beginPath();
          ctx.arc(tw.x + 15, tw.y - 15, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#291519';
          ctx.font = 'bold 10px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(`${tw.battleTier}`, tw.x + 15, tw.y - 15);
        }

        const hpRatio = Math.max(0, Math.min(1, tw.hp / tw.maxHp));
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(tw.x - 18, tw.y + 24, 36, 5);
        ctx.fillStyle = hpRatio > 0.45 ? '#34D399' : '#FB7185';
        ctx.fillRect(tw.x - 18, tw.y + 24, 36 * hpRatio, 5);
      }

      // 5. Enemies
      for (const en of sim.enemies) {
        ctx.save();
        if (en.slowTimer > 0) {
          ctx.beginPath();
          ctx.arc(en.x, en.y, en.radius + 5, 0, Math.PI * 2);
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        ctx.fillStyle = en.color;
        ctx.beginPath();
        ctx.arc(en.x, en.y, en.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = en.accentColor;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#1E1B18';
        ctx.beginPath();
        ctx.arc(en.x - en.radius * 0.32, en.y - 2, 2.3, 0, Math.PI * 2);
        ctx.arc(en.x + en.radius * 0.32, en.y - 2, 2.3, 0, Math.PI * 2);
        ctx.fill();

        if (en.kind === 'boss') {
          ctx.fillStyle = '#FBBF24';
          ctx.beginPath();
          ctx.moveTo(en.x - 11, en.y - en.radius + 2);
          ctx.lineTo(en.x - 6, en.y - en.radius - 10);
          ctx.lineTo(en.x, en.y - en.radius - 2);
          ctx.lineTo(en.x + 6, en.y - en.radius - 10);
          ctx.lineTo(en.x + 11, en.y - en.radius + 2);
          ctx.closePath();
          ctx.fill();
        }

        const hpRatio = Math.max(0, Math.min(1, en.hp / en.maxHp));
        const barW = en.kind === 'boss' ? 48 : 30;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        ctx.fillRect(en.x - barW / 2, en.y - en.radius - 10, barW, 5);
        ctx.fillStyle = en.kind === 'boss' ? '#F43F5E' : '#FACC15';
        ctx.fillRect(en.x - barW / 2, en.y - en.radius - 10, barW * hpRatio, 5);
        ctx.font = 'bold 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.strokeStyle = 'rgba(5, 8, 20, 0.9)';
        ctx.lineWidth = 2.6;
        const hpNumText = `${Math.max(1, Math.ceil(en.hp))}`;
        ctx.strokeText(hpNumText, en.x, en.y - en.radius - 14);
        ctx.fillStyle = en.kind === 'boss' ? '#FDA4AF' : '#FEF08A';
        ctx.fillText(hpNumText, en.x, en.y - en.radius - 14);
        ctx.restore();
      }

      // 6. Slash effects
      for (const s of sim.slashes) {
        const alpha = Math.max(0, s.life / s.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius * (1.25 - alpha * 0.4), 0, Math.PI * 2);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.restore();
      }

      // 7. Projectiles
      for (const p of sim.projectiles) {
        ctx.save();
        ctx.fillStyle = p.color;
        if (p.isAntibody) {
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 8. Floating texts
      ctx.font = 'bold 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      for (const f of sim.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
        ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.lineWidth = 3;
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    };

    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      if (!pausedRef.current) {
        stepSimulation(rawDt * speedRef.current);
      }
      drawArena();

      hudSyncAccum += rawDt;
      if (hudSyncAccum >= 0.12) {
        hudSyncAccum = 0;
        syncHudSnapshot();
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [canPlaceAt, config, enqueueWave, finishBattle, isDarkTheme, isZh, layout, squadUnits, syncHudSnapshot]);

  const inspectedFieldTower = inspectedFieldId
    ? hud.fieldTowers.find((tw) => tw.fieldId === inspectedFieldId) ?? null
    : null;

  const hoverCheckMessage = (() => {
    if (!hoverPointRef.current || !selectedDeployId) return null;
    const stats = squadUnits.find((u) => u.instance.instanceId === selectedDeployId);
    if (!stats) return null;
    const placedCount = hud.deployedBySource[stats.instance.instanceId] ?? 0;
    if (placedCount >= stats.deployCap) return t('battleDeployCapReached');
    if (hud.atp < stats.cost) return t('battleNeedMoreAtp');
    const check = canPlaceAt(hoverPointRef.current, stats);
    if (!check.ok && check.reasonKey) return t(check.reasonKey);
    return null;
  })();

  const totalXpEarned = useMemo(
    () =>
      outcome
        ? Object.values(outcome.unitXpEarned).reduce((sum, v) => sum + v, 0)
        : 0,
    [outcome],
  );

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none">
      {/* FULL-SCREEN EDGE-TO-EDGE INTERACTIVE MAP CANVAS */}
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => {
          hoverPointRef.current = toArenaPoint(e.clientX, e.clientY);
        }}
        onPointerLeave={() => {
          hoverPointRef.current = null;
        }}
        onClick={(e) => handleCanvasClick(e.clientX, e.clientY)}
        className="fixed inset-0 w-full h-full block cursor-crosshair touch-none z-0"
      />

      {/* FLOATING TOP HUD (pointer-events-none wrapper so empty space clicks reach the map) */}
      <header className="fixed top-2 inset-x-3 z-20 pointer-events-none flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onExitLobby();
            }}
            className="q-btn px-2.5 py-1.5 rounded-xl bg-[var(--surface-card)]/85 backdrop-blur-md border border-rose-200/80 dark:border-rose-900/60 shadow-md text-xs font-bold text-[#3D2428] dark:text-rose-50 flex items-center gap-1 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('battleExitBtn')}</span>
          </button>

          <div className="hidden md:flex items-center gap-2 px-3 py-1 rounded-xl bg-[var(--surface-card)]/80 backdrop-blur-md border border-rose-200/70 dark:border-rose-900/60 shadow-md">
            <span className="font-display text-xs font-bold text-[#3D2428] dark:text-rose-50">
              {isZh ? config.titleZh : config.titleEn}
            </span>
            <span className="text-stone-400" aria-hidden="true">·</span>
            <span className="text-[11px] text-stone-600 dark:text-stone-300 max-w-[200px] truncate">
              {isZh ? config.subtitleZh : config.subtitleEn}
            </span>
          </div>
        </div>

        {/* Floating Core HP, Battle ATP, Wave Counter */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 bg-[var(--surface-card)]/85 backdrop-blur-md border border-rose-200/80 dark:border-rose-900/60 shadow-md rounded-2xl px-3 py-1.5 text-xs font-mono-num">
          <span className="flex items-center gap-1 text-rose-600 dark:text-rose-400 font-bold">
            <Heart className="w-3.5 h-3.5" />
            <span>
              {hud.coreHp}/{hud.maxCoreHp}
            </span>
          </span>
          <span className="text-stone-300 dark:text-stone-700" aria-hidden="true">·</span>
          <span className="flex items-center gap-1 text-amber-600 dark:text-amber-300 font-bold">
            <Zap className="w-3.5 h-3.5" />
            <span>ATP {hud.atp}</span>
          </span>
          <span className="text-stone-300 dark:text-stone-700" aria-hidden="true">·</span>
          <span className="text-[#3D2428] dark:text-rose-50 font-bold">
            {t('battleWaveLabel')} {hud.wave}
            {config.mode !== 'endless' ? `/${config.totalWaves}` : ''}
          </span>
          <span className="hidden sm:inline text-stone-300 dark:text-stone-700" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-stone-600 dark:text-stone-300">
            {t('battleKillsLabel')} {hud.kills}
          </span>
        </div>

        {/* Floating Speed & Pause Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          {hud.phase === 'prep' && (
            <button
              type="button"
              onClick={handleCallNextWaveNow}
              className="q-btn px-2.5 py-1.5 rounded-xl bg-emerald-500/95 backdrop-blur-md text-white text-xs font-bold shadow-[0_3px_0_#047857] hover:bg-emerald-400 whitespace-nowrap"
            >
              {t('battleCallWaveBtn')} (+25)
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setSpeed((s) => (s === 1 ? 2 : 1));
            }}
            className={`q-btn px-2.5 py-1.5 rounded-xl border text-xs font-mono-num font-bold shadow-md backdrop-blur-md flex items-center gap-1 whitespace-nowrap ${
              speed === 2
                ? 'bg-amber-400/95 border-amber-500 text-[#3D2428]'
                : 'bg-[var(--surface-card)]/85 border-rose-200/80 dark:border-rose-900/60 text-[#3D2428] dark:text-rose-50'
            }`}
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>{speed}x</span>
          </button>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setPaused((p) => !p);
            }}
            className="q-btn px-2.5 py-1.5 rounded-xl bg-[var(--surface-card)]/85 backdrop-blur-md border border-rose-200/80 dark:border-rose-900/60 shadow-md text-xs font-bold text-[#3D2428] dark:text-rose-50 flex items-center gap-1 whitespace-nowrap"
          >
            {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{paused ? t('battleResumeBtn') : t('battlePauseBtn')}</span>
          </button>
        </div>
      </header>

      {/* Subtle Unboxed Zone Legend */}
      <div className="pointer-events-none fixed top-12 left-4 z-10 text-[11px] font-semibold text-white/85 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] flex items-center gap-2">
        <span>{t('battleLegendVessel')}</span>
        <span aria-hidden="true">·</span>
        <span>{t('battleLegendTissue')}</span>
      </div>

      {/* Placement validation toast just above bottom dock */}
      {hoverCheckMessage && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-lg bg-black/75 text-rose-200 text-xs font-bold whitespace-nowrap shadow-md">
          {hoverCheckMessage}
        </div>
      )}

      {/* Pause Center Floating Action */}
      {paused && !outcome && (
        <div className="fixed inset-0 z-30 bg-black/35 backdrop-blur-xs flex items-center justify-center">
          <button
            type="button"
            onClick={() => setPaused(false)}
            className="q-btn px-6 py-3 rounded-2xl bg-rose-500 text-white font-display text-lg font-bold shadow-[0_4px_0_#BE123C] flex items-center gap-2"
          >
            <Play className="w-5 h-5" />
            <span>{t('battleResumeBtn')}</span>
          </button>
        </div>
      )}

      {/* FLOATING TOWER MANAGE DRAWER (opens only when toggled) */}
      {manageOpen && (
        <aside className="fixed top-14 right-3 bottom-20 z-40 w-72 sm:w-80 bg-[var(--surface-card)]/92 backdrop-blur-md border-2 border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-2.5 bg-[var(--surface-soft)]/90 border-b border-rose-100 dark:border-rose-900/50 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              <span className="font-display text-sm font-bold text-[#3D2428] dark:text-rose-50">
                {t('battleTowerManageTitle')} ({hud.fieldTowers.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setManageOpen(false)}
              aria-label={t('btnClose')}
              className="p-1 rounded-lg text-stone-500 hover:text-rose-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {hud.fieldTowers.length === 0 ? (
              <div className="py-10 text-center text-xs text-stone-500 dark:text-stone-400 px-3">
                {t('battleTowerManageEmpty')}
              </div>
            ) : (
              hud.fieldTowers.map((tw) => {
                const info = CELL_TOWERS[tw.towerId];
                const rStyle = RARITY_STYLE[tw.rarity];
                const isFocused = inspectedFieldId === tw.fieldId;
                const canUpgrade =
                  tw.upgradeCost !== null && hud.atp >= tw.upgradeCost;
                const refund = Math.round(tw.investedAtp * 0.7);
                return (
                  <div
                    key={tw.fieldId}
                    onClick={() => {
                      audioEngine.playClick();
                      setInspectedFieldId(tw.fieldId);
                    }}
                    className={`p-2.5 rounded-2xl border-2 cursor-pointer transition-all space-y-2 ${
                      isFocused
                        ? 'border-amber-400 ring-2 ring-amber-400/35 ' + rStyle.bgClass
                        : rStyle.cardClass
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={info.imageSrc}
                          alt={isZh ? info.nameZh : info.nameEn}
                          referrerPolicy="no-referrer"
                          className={`w-9 h-9 rounded-xl object-cover border-2 ${rStyle.portraitFrameClass}`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#3D2428] dark:text-rose-50 truncate">
                            {isZh ? info.nameZh : info.nameEn}
                          </div>
                          <div className="text-[10px] font-mono-num text-stone-600 dark:text-stone-300">
                            {t('battleInStageTier')} {tw.battleTier}/{MAX_BATTLE_TIER} ·{' '}
                            {t('battleKillsLabel')} {tw.kills}
                          </div>
                        </div>
                      </div>
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold shrink-0 ${rStyle.badgeClass}`}>
                        {tw.rarity}
                      </span>
                    </div>

                    <TowerStatBar
                      atk={tw.atk}
                      hp={Math.max(0, Math.round(tw.hp))}
                      spa={tw.spa}
                      rangeDisplay={formatRangeUnits(tw.range)}
                      labels={{
                        atk: t('lobbyAtk'),
                        hp: t('lobbyHp'),
                        spa: t('lobbySpa'),
                        range: t('lobbyRange'),
                      }}
                      compact
                    />

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!canUpgrade}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleUpgradeFieldTower(tw.fieldId);
                        }}
                        className="flex-1 py-1.5 px-2 rounded-xl bg-amber-400 text-[#3D2428] text-[11px] font-bold hover:bg-amber-300 disabled:opacity-45 flex items-center justify-center gap-1 whitespace-nowrap"
                      >
                        <ArrowUpCircle className="w-3.5 h-3.5" />
                        <span>
                          {tw.upgradeCost !== null
                            ? `${t('battleUpgradeBtn')} (${tw.upgradeCost})`
                            : t('battleMaxTierBtn')}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRetreatTower(tw.fieldId);
                        }}
                        title={`${t('battleRetreatBtn')} (+${refund})`}
                        className="py-1.5 px-2.5 rounded-xl bg-rose-500 text-white text-[11px] font-bold hover:bg-rose-600 flex items-center gap-1 whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>+{refund}</span>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </aside>
      )}

      {/* FLOATING QUICK TOWER BAR (appears cleanly above dock when a map tower is tapped) */}
      {inspectedFieldTower && !manageOpen && (
        <div className="fixed bottom-[74px] left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[var(--surface-card)]/90 backdrop-blur-md border border-rose-200 dark:border-rose-800/70 shadow-lg">
          <span className="text-xs font-mono-num font-bold text-[#3D2428] dark:text-rose-50 whitespace-nowrap">
            {isZh
              ? CELL_TOWERS[inspectedFieldTower.towerId].nameZh
              : CELL_TOWERS[inspectedFieldTower.towerId].nameEn}{' '}
            Lv.{inspectedFieldTower.battleTier}
          </span>
          <button
            type="button"
            disabled={
              inspectedFieldTower.upgradeCost === null ||
              hud.atp < inspectedFieldTower.upgradeCost
            }
            onClick={() => handleUpgradeFieldTower(inspectedFieldTower.fieldId)}
            className="px-2.5 py-1 rounded-xl bg-amber-400 text-[#3D2428] text-xs font-bold hover:bg-amber-300 disabled:opacity-45 flex items-center gap-1 whitespace-nowrap"
          >
            <ArrowUpCircle className="w-3.5 h-3.5" />
            <span>
              {inspectedFieldTower.upgradeCost !== null
                ? `${t('battleUpgradeBtn')} (${inspectedFieldTower.upgradeCost})`
                : t('battleMaxTierBtn')}
            </span>
          </button>
          <button
            type="button"
            onClick={() => handleRetreatTower(inspectedFieldTower.fieldId)}
            className="px-2.5 py-1 rounded-xl bg-rose-500 text-white text-xs font-bold hover:bg-rose-600 flex items-center gap-1 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>+{Math.round(inspectedFieldTower.investedAtp * 0.7)}</span>
          </button>
          <button
            type="button"
            onClick={() => setInspectedFieldId(null)}
            aria-label={t('btnClose')}
            className="p-1 rounded-lg text-stone-400 hover:text-rose-500"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* FLOATING BOTTOM 5-SLOT SQUAD DOCK + TOWER MANAGE TOGGLE */}
      <footer className="fixed bottom-2 inset-x-3 z-20 pointer-events-none flex justify-center">
        <div className="pointer-events-auto w-full max-w-4xl bg-[var(--surface-card)]/86 backdrop-blur-md border-2 border-rose-200/85 dark:border-rose-900/65 rounded-2xl p-1.5 shadow-xl flex items-center justify-between gap-2">
          {/* Fixed 5 Squad Slots */}
          <div className="grid grid-cols-5 gap-1.5 flex-1 min-w-0">
            {squadSlots.map((unit, slotIdx) => {
              if (!unit) {
                return (
                  <div
                    key={`empty-slot-${slotIdx}`}
                    className="p-1.5 rounded-xl border-2 border-dashed border-stone-300/70 dark:border-stone-700/70 bg-stone-50/35 dark:bg-white/[0.02] flex flex-col items-center justify-center text-[10px] font-mono-num text-stone-400 dark:text-stone-500 min-h-[46px]"
                  >
                    <span>#{slotIdx + 1}</span>
                    <span className="text-[9px] hidden sm:inline">{t('battleEmptySlot')}</span>
                  </div>
                );
              }

              const info = CELL_TOWERS[unit.towerId];
              const rStyle = RARITY_STYLE[unit.rarity];
              const id = unit.instance.instanceId;
              const deployedCount = hud.deployedBySource[id] ?? 0;
              const atCap = deployedCount >= unit.deployCap;
              const canAfford = hud.atp >= unit.cost;
              const isSelected = selectedDeployId === id && !atCap;

              return (
                <button
                  key={id}
                  type="button"
                  disabled={atCap}
                  onClick={() => {
                    audioEngine.playClick();
                    setSelectedDeployId((prev) => (prev === id ? null : id));
                  }}
                  className={`p-1 sm:p-1.5 rounded-xl border-2 flex items-center gap-1.5 text-left transition-all min-w-0 ${
                    isSelected
                      ? `ring-2 ring-rose-400/70 ${rStyle.cardClass}`
                      : atCap
                        ? 'border-stone-200 dark:border-stone-800 bg-stone-100/60 dark:bg-white/5 opacity-60 cursor-not-allowed'
                        : canAfford
                          ? `${rStyle.cardClass} hover:scale-[1.01]`
                          : `${rStyle.cardClass} opacity-75`
                  }`}
                >
                  <div className="flex flex-col items-center shrink-0">
                    <img
                      src={info.imageSrc}
                      alt={isZh ? info.nameZh : info.nameEn}
                      referrerPolicy="no-referrer"
                      className={`w-8 h-8 rounded-lg object-cover border-2 ${rStyle.portraitFrameClass}`}
                    />
                    <span
                      className={`sm:hidden font-mono-num text-[9px] font-bold leading-tight mt-0.5 ${
                        canAfford ? 'text-amber-600 dark:text-amber-300' : 'text-rose-500'
                      }`}
                    >
                      {unit.cost}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1 hidden sm:block">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-[#3D2428] dark:text-rose-50 truncate">
                        {isZh ? info.nameZh : info.nameEn}
                      </span>
                      <span
                        className={`font-mono-num text-[10px] font-bold shrink-0 ${
                          canAfford ? 'text-amber-600 dark:text-amber-300' : 'text-rose-500'
                        }`}
                      >
                        {unit.cost}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num text-stone-600 dark:text-stone-300">
                      <span className="truncate">Lv.{unit.instance.level}</span>
                      <span className={`font-bold shrink-0 ${atCap ? 'text-rose-500' : rStyle.textClass}`}>
                        {deployedCount}/{unit.deployCap}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Tower Manage Floating Toggle */}
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setManageOpen((v) => !v);
            }}
            className={`q-btn px-3 py-2 rounded-xl border-2 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
              manageOpen
                ? 'bg-amber-400 border-amber-500 text-[#3D2428]'
                : 'bg-[var(--surface-soft)] border-rose-200 dark:border-rose-800 text-[#3D2428] dark:text-rose-50 hover:border-rose-400'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span className="hidden md:inline">{t('battleTowerManageBtn')}</span>
            <span className="font-mono-num">({hud.fieldTowers.length})</span>
          </button>
        </div>
      </footer>

      {/* VICTORY / DEFEAT / ENDLESS RESULT OVERLAY */}
      {outcome && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-[var(--surface-card)] border-2 border-rose-200 dark:border-rose-900/60 rounded-3xl p-6 shadow-2xl space-y-5 text-center">
            <div
              className={`w-16 h-16 rounded-2xl mx-auto flex items-center justify-center ${
                outcome.victory || config.mode === 'endless'
                  ? 'bg-amber-100 dark:bg-amber-900/50 text-amber-600 dark:text-amber-300'
                  : 'bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-300'
              }`}
            >
              {outcome.victory || config.mode === 'endless' ? (
                <Trophy className="w-8 h-8" />
              ) : (
                <ShieldAlert className="w-8 h-8" />
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-[#3D2428] dark:text-rose-50">
                {config.mode === 'endless'
                  ? t('battleEndlessDoneTitle')
                  : outcome.victory
                    ? t('battleVictoryTitle')
                    : t('battleDefeatTitle')}
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-300">
                {isZh ? config.titleZh : config.titleEn}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs font-mono-num">
              <div className="p-3 rounded-2xl bg-[var(--surface-soft)] border border-rose-100 dark:border-rose-900/50">
                <div className="text-stone-500 dark:text-stone-400">{t('battleWaveLabel')}</div>
                <div className="text-lg font-bold text-[#3D2428] dark:text-rose-50">
                  {outcome.wavesCleared}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--surface-soft)] border border-rose-100 dark:border-rose-900/50">
                <div className="text-stone-500 dark:text-stone-400">{t('battleKillsLabel')}</div>
                <div className="text-lg font-bold text-[#3D2428] dark:text-rose-50">
                  {outcome.kills}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--surface-soft)] border border-rose-100 dark:border-rose-900/50">
                <div className="text-stone-500 dark:text-stone-400">{t('battleScoreLabel')}</div>
                <div className="text-lg font-bold text-amber-600 dark:text-amber-300">
                  {outcome.score.toLocaleString()}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--surface-soft)] border border-rose-100 dark:border-rose-900/50">
                <div className="text-stone-500 dark:text-stone-400">{t('battleCoreHpLabel')}</div>
                <div className="text-lg font-bold text-rose-600 dark:text-rose-400">
                  {outcome.coreHpLeft}
                </div>
              </div>
            </div>

            {(outcome.victory || config.mode === 'endless' || totalXpEarned > 0) && (
              <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center justify-center gap-1.5">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  {savingResult
                    ? t('battleSavingReward')
                    : `${t('battleRewardSynced')} (+${totalXpEarned} XP)`}
                </span>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={savingResult}
                onClick={() => {
                  audioEngine.playClick();
                  onRestartBattle();
                }}
                className="q-btn py-2.5 px-4 rounded-xl bg-[var(--surface-soft)] border-2 border-rose-200 dark:border-rose-800 text-xs font-bold text-[#3D2428] dark:text-rose-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                <span>{t('battlePlayAgainBtn')}</span>
              </button>
              <button
                type="button"
                disabled={savingResult}
                onClick={() => {
                  audioEngine.playClick();
                  onExitLobby();
                }}
                className="q-btn py-2.5 px-4 rounded-xl bg-rose-500 text-white text-xs font-bold shadow-[0_3px_0_#BE123C] hover:bg-rose-400 flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Swords className="w-4 h-4" />
                <span>{t('btnBackLobby')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
