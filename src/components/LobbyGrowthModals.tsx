import { useEffect, useState } from 'react';
import {
  Backpack,
  Coins,
  Crown,
  Dna,
  Droplet,
  FlaskConical,
  Gem,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  CELL_TOWERS,
  MAX_SQUAD_SLOTS,
  MAX_TOWER_LEVEL,
  RARITY_DEPLOY_LIMIT,
  RARITY_STYLE,
  STAT_GRADE_BANDS,
  TRAIT_INFO,
  TRAIT_POOL,
  computeEffectiveStats,
  getStatGrade,
  xpRequiredForNextLevel,
} from '../data/chapters';
import { MAX_TOWER_SLOTS } from '../services/saveService';
import type { InventoryMap, PlayerProgress, StatKey, TowerInstance, TraitId } from '../types/game';
import { audioEngine } from '../utils/audio';

interface LobbyGrowthModalsProps {
  activeModal: 'team' | 'upgrade' | 'reforge' | 'bag' | null;
  progress: PlayerProgress;
  t: (key: string) => string;
  onClose: () => void;
  onUpdateSquad: (nextSquad: string[]) => Promise<void>;
  onReforgeTower: (instanceId: string) => Promise<TraitId | null>;
  onWashAllStats: (instanceId: string) => Promise<boolean>;
  onWashSingleStat: (instanceId: string, statKey: StatKey) => Promise<boolean>;
}

const STAT_KEYS: StatKey[] = ['atk', 'hp', 'range', 'spa'];

function formatModPercent(val: number): string {
  return `${val > 0 ? '+' : ''}${val.toFixed(1)}%`;
}

function computeUnitStat(inst: TowerInstance, statKey: StatKey): string {
  const stats = computeEffectiveStats(inst);
  if (statKey === 'atk') return String(stats.atk);
  if (statKey === 'hp') return String(stats.hp);
  if (statKey === 'range') return String(stats.range);
  return `${stats.spa.toFixed(2)}s`;
}

export function LobbyGrowthModals({
  activeModal,
  progress,
  t,
  onClose,
  onUpdateSquad,
  onReforgeTower,
  onWashAllStats,
  onWashSingleStat,
}: LobbyGrowthModalsProps) {
  const isZh = progress.settings.language === 'zh-TW';
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [selectedInstanceId, setSelectedInstanceId] = useState<string>(
    progress.teamSquad[0] ?? progress.towerInstances[0]?.instanceId ?? '',
  );
  const [reforgeTab, setReforgeTab] = useState<'trait' | 'stats'>('trait');
  const [bagTab, setBagTab] = useState<'towers' | 'items'>('towers');
  const [bagInspectedTowerId, setBagInspectedTowerId] = useState<string | null>(null);
  const [bagInspectedItemKey, setBagInspectedItemKey] = useState<keyof InventoryMap | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFeedback(null);
    setErrorMsg(null);
    setBagInspectedTowerId(null);
    setBagInspectedItemKey(null);
    const exists = progress.towerInstances.some((u) => u.instanceId === selectedInstanceId);
    if (!exists) {
      setSelectedInstanceId(progress.teamSquad[0] ?? progress.towerInstances[0]?.instanceId ?? '');
    }
  }, [activeModal, progress.towerInstances, progress.teamSquad, selectedInstanceId]);

  if (!activeModal) return null;

  const findUnit = (instanceId: string | undefined): TowerInstance | undefined =>
    instanceId ? progress.towerInstances.find((u) => u.instanceId === instanceId) : undefined;

  const handleAssignToSlot = async (instanceId: string) => {
    if (!findUnit(instanceId)) return;
    audioEngine.playClick();
    const next = [...progress.teamSquad];
    const existingIdx = next.indexOf(instanceId);

    if (selectedSlot < next.length) {
      if (existingIdx !== -1) {
        const displaced = next[selectedSlot];
        next[selectedSlot] = instanceId;
        next[existingIdx] = displaced;
      } else {
        next[selectedSlot] = instanceId;
      }
    } else if (existingIdx === -1 && next.length < MAX_SQUAD_SLOTS) {
      next.push(instanceId);
    }

    setBusy(true);
    await onUpdateSquad(next);
    setBusy(false);
  };

  const handlePromoteLeader = async (instanceId: string) => {
    if (!findUnit(instanceId)) return;
    audioEngine.playClick();
    const next = [...progress.teamSquad];
    const existingIdx = next.indexOf(instanceId);
    if (existingIdx !== -1) {
      const oldLeader = next[0];
      next[0] = instanceId;
      if (oldLeader) next[existingIdx] = oldLeader;
    } else {
      next.unshift(instanceId);
    }
    setBusy(true);
    await onUpdateSquad(next.slice(0, MAX_SQUAD_SLOTS));
    audioEngine.playSuccess();
    setBusy(false);
  };

  const headerIcon =
    activeModal === 'team' ? (
      <Users className="w-5 h-5 text-rose-500 dark:text-rose-400" />
    ) : activeModal === 'upgrade' ? (
      <Sparkles className="w-5 h-5 text-amber-500 dark:text-amber-400" />
    ) : activeModal === 'reforge' ? (
      <Dna className="w-5 h-5 text-emerald-500 dark:text-emerald-400" />
    ) : (
      <Backpack className="w-5 h-5 text-sky-500 dark:text-sky-400" />
    );

  const modalTitle =
    activeModal === 'team'
      ? t('teamModalTitle')
      : activeModal === 'upgrade'
        ? t('upgradeModalTitle')
        : activeModal === 'reforge'
          ? t('reforgeModalTitle')
          : t('bagModalTitle');

  const modalDesc =
    activeModal === 'team'
      ? t('teamModalDesc')
      : activeModal === 'upgrade'
        ? t('upgradeModalDesc')
        : activeModal === 'reforge'
          ? t('reforgeModalDesc')
          : t('bagModalDesc');

  const activeUnit = findUnit(selectedInstanceId) ?? progress.towerInstances[0];
  const activeUnitIndex = activeUnit
    ? progress.towerInstances.findIndex((u) => u.instanceId === activeUnit.instanceId)
    : 0;
  const activeTowerInfo = CELL_TOWERS[activeUnit?.towerId ?? 'macrophage'];
  const activeRarityStyle = RARITY_STYLE[activeTowerInfo.rarity];
  const activeLevel = Math.min(MAX_TOWER_LEVEL, activeUnit?.level ?? 1);
  const activeXp = activeUnit?.xp ?? 0;
  const activeNextXp = xpRequiredForNextLevel(activeLevel);
  const activeXpPercent =
    activeLevel >= MAX_TOWER_LEVEL || activeNextXp <= 0
      ? 100
      : Math.min(100, Math.round((activeXp / activeNextXp) * 100));
  const activeDeployCap = RARITY_DEPLOY_LIMIT[activeTowerInfo.rarity];
  const activeTrait = TRAIT_INFO[activeUnit?.trait ?? 'none'];
  const activeMods = activeUnit?.statMods ?? { atk: 0, hp: 0, range: 0, spa: 0 };

  const statLabel = (statKey: StatKey): string => {
    if (statKey === 'atk') return t('lobbyAtk');
    if (statKey === 'hp') return t('lobbyHp');
    if (statKey === 'range') return t('lobbyRange');
    return t('lobbySpa');
  };

  // Compute grid slots for Bag Tab 1 (minimum 15 slots, grows in rows of 5 up to MAX_TOWER_SLOTS)
  const totalDisplaySlots = Math.min(
    MAX_TOWER_SLOTS,
    Math.max(15, Math.ceil((progress.towerInstances.length + 1) / 5) * 5),
  );
  const emptySlotCount = Math.max(0, totalDisplaySlots - progress.towerInstances.length);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${
          activeModal === 'bag' ? 'max-w-5xl' : 'max-w-4xl'
        } bg-[var(--surface-card)] border-2 border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-xl overflow-hidden flex flex-col max-h-[88vh] transition-all duration-200`}
      >
        <div className="flex items-center justify-between px-6 py-4 bg-[var(--surface-soft)] border-b border-rose-100 dark:border-rose-900/50 shrink-0">
          <div className="flex items-center gap-3">
            {headerIcon}
            <div>
              <h2 className="font-display text-2xl font-bold text-[#3D2428] dark:text-rose-50">
                {modalTitle}
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">{modalDesc}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setFeedback(null);
              setErrorMsg(null);
              onClose();
            }}
            aria-label={t('btnClose')}
            className="p-2 rounded-xl text-stone-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {feedback && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-200">
              {feedback}
            </div>
          )}
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-bold text-rose-800 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {/* 1. TEAM SQUAD MODAL (5 SLOTS) */}
          {activeModal === 'team' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {[0, 1, 2, 3, 4].map((slotIdx) => {
                  const instId = progress.teamSquad[slotIdx];
                  const unit = findUnit(instId);
                  const info = unit ? CELL_TOWERS[unit.towerId] : null;
                  const rStyle = info ? RARITY_STYLE[info.rarity] : null;
                  const unitPos = unit
                    ? progress.towerInstances.findIndex((u) => u.instanceId === unit.instanceId) + 1
                    : 0;
                  const isSelected = selectedSlot === slotIdx;
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setSelectedSlot(slotIdx);
                      }}
                      className={`p-3 rounded-2xl border-2 text-center transition-all flex flex-col items-center gap-1.5 min-h-[148px] justify-center ${
                        rStyle ? rStyle.cardClass : 'bg-[var(--surface-soft)]'
                      } ${
                        isSelected
                          ? 'border-rose-500 ring-2 ring-rose-400/40'
                          : slotIdx === 0
                            ? 'border-amber-400 dark:border-amber-500'
                            : rStyle
                              ? rStyle.borderClass
                              : 'border-rose-200 dark:border-rose-900/50'
                      }`}
                    >
                      <div className="text-[11px] font-bold flex items-center gap-1 text-stone-600 dark:text-stone-300">
                        {slotIdx === 0 && <Crown className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400" />}
                        <span>
                          {slotIdx === 0
                            ? t('teamSlotLeader')
                            : `${t('teamSlotMember')} ${slotIdx + 1}`}
                        </span>
                      </div>
                      {unit && info && rStyle ? (
                        <>
                          <div className={`w-14 h-14 rounded-2xl overflow-hidden border-2 bg-[#FFF8EE] dark:bg-[#19121C] ${rStyle.portraitFrameClass}`}>
                            <img
                              src={info.imageSrc}
                              alt={isZh ? info.nameZh : info.nameEn}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="font-bold text-xs text-[#3D2428] dark:text-rose-50 leading-tight truncate w-full">
                            #{unitPos} {isZh ? info.nameZh : info.nameEn}
                          </div>
                          <div className="text-[10px] font-mono-num text-stone-500 dark:text-stone-300">
                            {info.rarity} · Lv.{unit.level}/{MAX_TOWER_LEVEL}
                          </div>
                        </>
                      ) : (
                        <div className="w-14 h-14 rounded-2xl border-2 border-dashed border-stone-300 dark:border-stone-600 flex items-center justify-center text-[11px] text-stone-400 font-semibold">
                          {isZh ? '空位' : 'Empty'}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="text-xs text-stone-600 dark:text-stone-300 font-medium">{t('teamSelectHint')}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {progress.towerInstances.map((unit, idx) => {
                  const info = CELL_TOWERS[unit.towerId];
                  const rStyle = RARITY_STYLE[info.rarity];
                  const inSquad = progress.teamSquad.includes(unit.instanceId);
                  const isLeader = progress.teamSquad[0] === unit.instanceId;
                  const tr = TRAIT_INFO[unit.trait];

                  return (
                    <div
                      key={unit.instanceId}
                      className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-3 ${rStyle.cardClass} ${
                        inSquad ? 'ring-2 ring-rose-400/40' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={info.imageSrc}
                          alt={isZh ? info.nameZh : info.nameEn}
                          referrerPolicy="no-referrer"
                          className={`w-12 h-12 rounded-xl object-cover border-2 shrink-0 ${rStyle.portraitFrameClass}`}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold ${rStyle.badgeClass}`}>
                              {info.rarity}
                            </span>
                            <span className="font-bold text-sm text-[#3D2428] dark:text-rose-50 truncate">
                              #{idx + 1} {isZh ? info.nameZh : info.nameEn}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-num text-stone-600 dark:text-stone-300 truncate mt-0.5">
                            Lv.{unit.level}/{MAX_TOWER_LEVEL} · {isZh ? tr.labelZh : tr.labelEn}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isLeader && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handlePromoteLeader(unit.instanceId)}
                            className="px-2.5 py-1.5 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 text-xs font-bold hover:bg-amber-200 dark:hover:bg-amber-800/70 whitespace-nowrap"
                          >
                            {t('teamSetLeaderBtn')}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAssignToSlot(unit.instanceId)}
                          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap ${
                            inSquad
                              ? 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-200 hover:bg-rose-200 dark:hover:bg-rose-800/60'
                              : 'bg-rose-500 text-white hover:bg-rose-600'
                          }`}
                        >
                          {inSquad ? t('teamInSquad') : t('teamSwapIn')}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. EVOLUTION & REFORGE SHARED TOWER INSTANCE PICKER */}
          {(activeModal === 'upgrade' || activeModal === 'reforge') && activeUnit && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pr-1">
                {progress.towerInstances.map((unit, idx) => {
                  const info = CELL_TOWERS[unit.towerId];
                  const rStyle = RARITY_STYLE[info.rarity];
                  const active = activeUnit.instanceId === unit.instanceId;
                  return (
                    <button
                      key={unit.instanceId}
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setSelectedInstanceId(unit.instanceId);
                        setFeedback(null);
                        setErrorMsg(null);
                      }}
                      className={`px-3 py-2 rounded-2xl border-2 flex items-center gap-2 text-xs font-bold transition-all ${rStyle.cardClass} ${
                        active
                          ? 'border-rose-500 ring-2 ring-rose-400/40'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={info.imageSrc}
                        alt={isZh ? info.nameZh : info.nameEn}
                        referrerPolicy="no-referrer"
                        className={`w-7 h-7 rounded-lg object-cover border ${rStyle.portraitFrameClass}`}
                      />
                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono-num ${rStyle.badgeClass}`}>
                        {info.rarity}
                      </span>
                      <span className="text-[#3D2428] dark:text-rose-50">
                        #{idx + 1} {isZh ? info.nameZh : info.nameEn}
                      </span>
                      <span className="font-mono-num text-[11px] text-stone-600 dark:text-stone-300">
                        Lv.{unit.level}/{MAX_TOWER_LEVEL}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* EVOLUTION VIEW (EMPTY WIP FOR EVOLUTION + COMBAT-ONLY LV.40 DISPLAY) */}
              {activeModal === 'upgrade' && (
                <div className="space-y-4">
                  <div className={`p-5 rounded-3xl border-2 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center ${activeRarityStyle.cardClass}`}>
                    <div className="sm:col-span-4 flex justify-center">
                      <img
                        src={activeTowerInfo.imageSrc}
                        alt={isZh ? activeTowerInfo.nameZh : activeTowerInfo.nameEn}
                        referrerPolicy="no-referrer"
                        className={`w-36 h-36 rounded-3xl object-cover border-2 bg-[#FFF8EE] dark:bg-[#19121C] ${activeRarityStyle.portraitFrameClass}`}
                      />
                    </div>

                    <div className="sm:col-span-8 space-y-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono-num font-bold ${activeRarityStyle.badgeClass}`}>
                            {activeTowerInfo.rarity}
                          </span>
                          <h3 className="font-display text-2xl font-bold text-[#3D2428] dark:text-rose-50">
                            #{activeUnitIndex + 1} {isZh ? activeTowerInfo.nameZh : activeTowerInfo.nameEn}
                          </h3>
                        </div>
                        <div className="text-xs font-semibold text-stone-600 dark:text-stone-300 mt-1 font-mono-num flex flex-wrap items-center gap-x-3 gap-y-1">
                          <span>
                            {t('lobbyLevelLabel')} {activeLevel}/{MAX_TOWER_LEVEL}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {t('deployCapLabel')}: {activeDeployCap}
                          </span>
                        </div>
                      </div>

                      {/* Combat XP Progress Bar */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono-num text-stone-600 dark:text-stone-300">
                          <span>{t('combatXpProgressLabel')}</span>
                          <span>
                            {activeLevel >= MAX_TOWER_LEVEL
                              ? t('upgradeMaxLevel')
                              : `${activeXp} / ${activeNextXp} XP (${activeXpPercent}%)`}
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500 transition-all duration-300"
                            style={{ width: `${activeXpPercent}%` }}
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                        {STAT_KEYS.map((sk) => (
                          <div
                            key={sk}
                            className="p-2 rounded-xl bg-[var(--surface-card)]/90 border border-rose-200/70 dark:border-rose-900/50"
                          >
                            <div className="text-[11px] text-stone-500 dark:text-stone-400">
                              {statLabel(sk)}
                            </div>
                            <div className="font-mono-num font-bold text-[#3D2428] dark:text-rose-50">
                              {computeUnitStat(activeUnit, sk)}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Evolution Feature Placeholder (intentionally blank until new evolution design) */}
                  <div className="rounded-3xl border-2 border-dashed border-amber-300 dark:border-amber-700/70 bg-amber-50/40 dark:bg-amber-950/20 p-7 text-center space-y-2.5">
                    <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-300 flex items-center justify-center mx-auto">
                      <Sparkles className="w-6 h-6" />
                    </div>
                    <h4 className="font-display text-xl font-bold text-[#3D2428] dark:text-rose-50">
                      {t('evolutionComingSoonTitle')}
                    </h4>
                    <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 max-w-lg mx-auto leading-relaxed">
                      {t('evolutionComingSoonBody')}
                    </p>
                  </div>
                </div>
              )}

              {/* 3. REFORGE VIEW (2 TABS: TRAIT + STAT WASH) */}
              {activeModal === 'reforge' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 p-1.5 bg-[var(--surface-soft)] rounded-2xl border border-emerald-200 dark:border-emerald-900/50">
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setReforgeTab('trait');
                        setFeedback(null);
                        setErrorMsg(null);
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                        reforgeTab === 'trait'
                          ? 'bg-[var(--surface-card)] text-emerald-700 dark:text-emerald-300 shadow-xs border border-emerald-200 dark:border-emerald-700'
                          : 'text-stone-600 dark:text-stone-300 hover:text-[#3D2428] dark:hover:text-white'
                      }`}
                    >
                      {t('reforgeTabTrait')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setReforgeTab('stats');
                        setFeedback(null);
                        setErrorMsg(null);
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                        reforgeTab === 'stats'
                          ? 'bg-[var(--surface-card)] text-teal-700 dark:text-teal-300 shadow-xs border border-teal-200 dark:border-teal-700'
                          : 'text-stone-600 dark:text-stone-300 hover:text-[#3D2428] dark:hover:text-white'
                      }`}
                    >
                      {t('reforgeTabStats')}
                    </button>
                  </div>

                  {reforgeTab === 'trait' ? (
                    <div className="space-y-4">
                      <div className="p-5 rounded-3xl border-2 border-emerald-200 dark:border-emerald-900/60 bg-[var(--surface-soft)] grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                        <div className="sm:col-span-4 flex justify-center">
                          <img
                            src={activeTowerInfo.imageSrc}
                            alt={isZh ? activeTowerInfo.nameZh : activeTowerInfo.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-32 h-32 rounded-3xl object-cover border-2 border-emerald-200 dark:border-emerald-800 bg-[#FFF8EE] dark:bg-[#19121C]"
                          />
                        </div>
                        <div className="sm:col-span-8 space-y-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className={`px-2 py-0.5 rounded-md text-[11px] font-mono-num font-bold ${activeRarityStyle.badgeClass}`}>
                                {activeTowerInfo.rarity}
                              </span>
                              <h3 className="font-display text-2xl font-bold text-[#3D2428] dark:text-rose-50">
                                #{activeUnitIndex + 1} {isZh ? activeTowerInfo.nameZh : activeTowerInfo.nameEn}
                              </h3>
                            </div>
                            <div className="text-xs font-semibold text-stone-600 dark:text-stone-300 mt-1">
                              {t('lobbyTraitLabel')}:{' '}
                              <strong className="text-emerald-700 dark:text-emerald-400">
                                {isZh ? activeTrait.labelZh : activeTrait.labelEn}
                              </strong>
                            </div>
                          </div>
                          <div className="text-xs font-mono-num text-stone-600 dark:text-stone-300">
                            {t('itemSerumName')}: {progress.inventory.geneSerum} · {t('reforgeTraitCostLabel')}
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              audioEngine.playClick();
                              setBusy(true);
                              setFeedback(null);
                              setErrorMsg(null);
                              const newTrait = await onReforgeTower(activeUnit.instanceId);
                              setBusy(false);
                              if (newTrait) {
                                audioEngine.playSuccess();
                                const tr = TRAIT_INFO[newTrait];
                                setFeedback(
                                  `${t('reforgeSuccess')}${isZh ? tr.labelZh : tr.labelEn}`,
                                );
                              } else {
                                setErrorMsg(t('reforgeNotEnough'));
                              }
                            }}
                            className="q-btn px-5 py-3 rounded-2xl bg-emerald-500 text-white font-bold text-sm shadow-[0_4px_0_#047857] hover:bg-emerald-600 disabled:opacity-50"
                          >
                            {t('reforgeBtn')}
                          </button>
                        </div>
                      </div>

                      {/* Trait Pool & Probability Table */}
                      <div className="border border-emerald-200 dark:border-emerald-900/50 rounded-2xl overflow-hidden">
                        <div className="px-4 py-2.5 bg-[var(--surface-soft)] border-b border-emerald-100 dark:border-emerald-900/50 text-xs font-bold text-[#3D2428] dark:text-rose-50">
                          {t('reforgeProbTitle')}
                        </div>
                        <div className="divide-y divide-emerald-100 dark:divide-emerald-900/40">
                          {TRAIT_POOL.map((tr) => (
                            <div
                              key={tr.id}
                              className="px-4 py-2.5 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 font-bold">
                                  {isZh ? tr.tierZh : tr.tierEn}
                                </span>
                                <span className="font-bold text-[#3D2428] dark:text-rose-50">
                                  {isZh ? tr.labelZh : tr.labelEn}
                                </span>
                              </div>
                              <span className="font-mono-num font-bold text-emerald-700 dark:text-emerald-400">
                                {tr.chancePercent}%
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Top Reagent Bar & Wash All Button */}
                      <div className="p-4 rounded-2xl bg-teal-50/60 dark:bg-teal-950/35 border-2 border-teal-200 dark:border-teal-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="text-xs font-mono-num text-stone-700 dark:text-stone-200 space-y-1">
                          <div>
                            {t('itemTelomeraseName')}:{' '}
                            <strong className="text-teal-700 dark:text-teal-300">
                              {progress.inventory.telomerase}
                            </strong>{' '}
                            · {t('itemAdvTelomeraseName')}:{' '}
                            <strong className="text-violet-700 dark:text-violet-300">
                              {progress.inventory.advTelomerase}
                            </strong>
                          </div>
                          <div className="text-[11px] text-stone-500 dark:text-stone-400">
                            {t('reforgeStatsSingleLabel')}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            audioEngine.playClick();
                            setBusy(true);
                            setFeedback(null);
                            setErrorMsg(null);
                            const ok = await onWashAllStats(activeUnit.instanceId);
                            setBusy(false);
                            if (ok) {
                              audioEngine.playSuccess();
                              setFeedback(t('reforgeStatsAllSuccess'));
                            } else {
                              setErrorMsg(t('reforgeStatsNotEnoughAll'));
                            }
                          }}
                          className="q-btn px-4 py-2.5 rounded-xl bg-teal-600 text-white text-xs font-bold shadow-[0_3px_0_#115E59] hover:bg-teal-500 disabled:opacity-50 shrink-0"
                        >
                          {t('reforgeStatsAllBtn')}
                        </button>
                      </div>

                      {/* 4 Stat Cards with Single-Wash Buttons (ATK / HP / RANGE / SPA) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {STAT_KEYS.map((sk) => {
                          const modVal = activeMods[sk];
                          const band = getStatGrade(modVal);
                          return (
                            <div
                              key={sk}
                              className="p-4 rounded-2xl border-2 border-rose-200 dark:border-rose-900/50 bg-[var(--surface-soft)] flex items-center justify-between gap-3"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-sm text-[#3D2428] dark:text-rose-50">
                                    {statLabel(sk)}
                                  </span>
                                  <span className={`font-mono-num text-sm font-bold ${band.colorClass}`}>
                                    [{band.grade}]
                                  </span>
                                </div>
                                <div className="font-mono-num text-xs text-stone-600 dark:text-stone-300">
                                  {computeUnitStat(activeUnit, sk)} ({formatModPercent(modVal)})
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  audioEngine.playClick();
                                  setBusy(true);
                                  setFeedback(null);
                                  setErrorMsg(null);
                                  const ok = await onWashSingleStat(activeUnit.instanceId, sk);
                                  setBusy(false);
                                  if (ok) {
                                    audioEngine.playSuccess();
                                    setFeedback(`${statLabel(sk)} · ${t('reforgeStatsSingleSuccess')}`);
                                  } else {
                                    setErrorMsg(t('reforgeStatsNotEnoughSingle'));
                                  }
                                }}
                                className="q-btn px-3 py-2 rounded-xl bg-violet-500 text-white text-xs font-bold shadow-[0_3px_0_#5B21B6] hover:bg-violet-400 disabled:opacity-50 shrink-0"
                              >
                                {t('reforgeStatsSingleBtn')}
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {/* E ~ SS Grade Intervals Table (-20% ~ +20%) */}
                      <div className="border border-teal-200 dark:border-teal-900/50 rounded-2xl overflow-hidden">
                        <div className="px-4 py-2.5 bg-[var(--surface-soft)] border-b border-teal-100 dark:border-teal-900/50 text-xs font-bold text-[#3D2428] dark:text-rose-50">
                          {t('reforgeGradeTableTitle')}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-teal-100 dark:divide-teal-900/40 text-center text-xs">
                          {STAT_GRADE_BANDS.map((band) => (
                            <div key={band.grade} className="p-2.5 space-y-1">
                              <div className={`font-mono-num font-bold text-sm ${band.colorClass}`}>
                                {band.grade}
                              </div>
                              <div className="font-mono-num text-[11px] text-stone-700 dark:text-stone-200">
                                {band.rangeLabel}
                              </div>
                              <div className="font-mono-num text-[11px] text-stone-500 dark:text-stone-400">
                                {band.chancePercent}%
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 4. INVENTORY / BAG MODAL — FULL GRID INITIALLY; SHIFTS LEFT + REVEALS RIGHT DETAIL PANEL ON CLICK */}
          {activeModal === 'bag' && (() => {
            const heldItems = [
              {
                key: 'atpCoins' as const,
                name: t('itemAtpName'),
                category: t('itemAtpCat'),
                source: t('itemAtpSource'),
                desc: t('itemAtpDesc'),
                qty: progress.inventory.atpCoins,
                Icon: Coins,
                slotStyle: 'border-amber-300 dark:border-amber-700/80 bg-amber-50/60 dark:bg-amber-950/35 text-amber-700 dark:text-amber-300',
                iconBg: 'bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-300',
              },
              {
                key: 'nucleusShard' as const,
                name: t('itemShardName'),
                category: t('itemShardCat'),
                source: t('itemShardSource'),
                desc: t('itemShardDesc'),
                qty: progress.inventory.nucleusShard,
                Icon: Gem,
                slotStyle: 'border-rose-300 dark:border-rose-800/80 bg-rose-50/60 dark:bg-rose-950/35 text-rose-700 dark:text-rose-300',
                iconBg: 'bg-rose-100 dark:bg-rose-900/60 text-rose-600 dark:text-rose-300',
              },
              {
                key: 'antibodyEssence' as const,
                name: t('itemEssenceName'),
                category: t('itemEssenceCat'),
                source: t('itemEssenceSource'),
                desc: t('itemEssenceDesc'),
                qty: progress.inventory.antibodyEssence,
                Icon: Droplet,
                slotStyle: 'border-sky-300 dark:border-sky-800/80 bg-sky-50/60 dark:bg-sky-950/35 text-sky-700 dark:text-sky-300',
                iconBg: 'bg-sky-100 dark:bg-sky-900/60 text-sky-600 dark:text-sky-300',
              },
              {
                key: 'geneSerum' as const,
                name: t('itemSerumName'),
                category: t('itemSerumCat'),
                source: t('itemSerumSource'),
                desc: t('itemSerumDesc'),
                qty: progress.inventory.geneSerum,
                Icon: Dna,
                slotStyle: 'border-emerald-300 dark:border-emerald-800/80 bg-emerald-50/60 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300',
                iconBg: 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300',
              },
              {
                key: 'telomerase' as const,
                name: t('itemTelomeraseName'),
                category: t('itemTelomeraseCat'),
                source: t('itemTelomeraseSource'),
                desc: t('itemTelomeraseDesc'),
                qty: progress.inventory.telomerase,
                Icon: FlaskConical,
                slotStyle: 'border-teal-300 dark:border-teal-800/80 bg-teal-50/60 dark:bg-teal-950/35 text-teal-700 dark:text-teal-300',
                iconBg: 'bg-teal-100 dark:bg-teal-900/60 text-teal-600 dark:text-teal-300',
              },
              {
                key: 'advTelomerase' as const,
                name: t('itemAdvTelomeraseName'),
                category: t('itemAdvTelomeraseCat'),
                source: t('itemAdvTelomeraseSource'),
                desc: t('itemAdvTelomeraseDesc'),
                qty: progress.inventory.advTelomerase,
                Icon: Sparkles,
                slotStyle: 'border-violet-300 dark:border-violet-800/80 bg-violet-50/60 dark:bg-violet-950/35 text-violet-700 dark:text-violet-300',
                iconBg: 'bg-violet-100 dark:bg-violet-900/60 text-violet-600 dark:text-violet-300',
              },
            ];

            const inspectedTower = bagInspectedTowerId
              ? progress.towerInstances.find((u) => u.instanceId === bagInspectedTowerId) ?? null
              : null;
            const inspectedTowerIndex = inspectedTower
              ? progress.towerInstances.findIndex((u) => u.instanceId === inspectedTower.instanceId)
              : -1;
            const inspectedItem = bagInspectedItemKey
              ? heldItems.find((it) => it.key === bagInspectedItemKey) ?? null
              : null;

            const hasInspector =
              (bagTab === 'towers' && inspectedTower !== null) ||
              (bagTab === 'items' && inspectedItem !== null);

            const itemEmptySlots = Math.max(0, 15 - heldItems.length);

            return (
              <div className="space-y-4">
                {/* Tab Switcher + subtle instruction */}
                <div className="grid grid-cols-2 gap-2 p-1.5 bg-[var(--surface-soft)] rounded-2xl border border-sky-200 dark:border-sky-900/50">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setBagTab('towers');
                      setBagInspectedTowerId(null);
                      setBagInspectedItemKey(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                      bagTab === 'towers'
                        ? 'bg-[var(--surface-card)] text-rose-600 dark:text-rose-300 shadow-xs border border-rose-200 dark:border-rose-700'
                        : 'text-stone-600 dark:text-stone-300 hover:text-[#3D2428] dark:hover:text-white'
                    }`}
                  >
                    {t('bagTabTowers')} ({progress.towerInstances.length}/{MAX_TOWER_SLOTS})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setBagTab('items');
                      setBagInspectedTowerId(null);
                      setBagInspectedItemKey(null);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                      bagTab === 'items'
                        ? 'bg-[var(--surface-card)] text-sky-700 dark:text-sky-300 shadow-xs border border-sky-200 dark:border-sky-700'
                        : 'text-stone-600 dark:text-stone-300 hover:text-[#3D2428] dark:hover:text-white'
                    }`}
                  >
                    {t('bagTabItems')}
                  </button>
                </div>

                {/* Split Container: Left = Slot Grid (expands full width when no slot clicked, shifts left on selection); Right = Detail Sidebar */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  <div className={hasInspector ? 'md:col-span-7 space-y-3' : 'md:col-span-12 space-y-3'}>
                    {bagTab === 'towers' ? (
                      <div
                        className={`grid gap-2.5 ${
                          hasInspector
                            ? 'grid-cols-3 sm:grid-cols-4'
                            : 'grid-cols-3 sm:grid-cols-5'
                        }`}
                      >
                        {progress.towerInstances.map((unit, idx) => {
                          const info = CELL_TOWERS[unit.towerId];
                          const rStyle = RARITY_STYLE[info.rarity];
                          const isSelected = inspectedTower?.instanceId === unit.instanceId;
                          const inSquad = progress.teamSquad.includes(unit.instanceId);
                          const isLeader = progress.teamSquad[0] === unit.instanceId;
                          return (
                            <button
                              key={unit.instanceId}
                              type="button"
                              onClick={() => {
                                audioEngine.playClick();
                                setBagInspectedTowerId((prev) =>
                                  prev === unit.instanceId ? null : unit.instanceId,
                                );
                              }}
                              className={`p-2.5 rounded-2xl border-2 flex flex-col items-center text-center gap-1.5 transition-all relative ${rStyle.cardClass} ${
                                isSelected
                                  ? 'border-rose-500 ring-2 ring-rose-400/40'
                                  : 'hover:scale-[1.02]'
                              }`}
                            >
                              <div className="w-full flex items-center justify-between gap-1 text-[10px] font-mono-num">
                                <span className="text-stone-500 dark:text-stone-400 font-bold">
                                  #{idx + 1}
                                </span>
                                <span className={`font-bold ${rStyle.textClass}`}>
                                  {info.rarity}
                                </span>
                              </div>
                              <div className={`relative w-14 h-14 rounded-xl overflow-hidden border-2 bg-[#FFF8EE] dark:bg-[#19121C] ${rStyle.portraitFrameClass}`}>
                                <img
                                  src={info.imageSrc}
                                  alt={isZh ? info.nameZh : info.nameEn}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover"
                                />
                                {isLeader ? (
                                  <div className="absolute top-0.5 left-0.5 p-0.5 rounded bg-amber-400 text-[#3D2428]">
                                    <Crown className="w-3 h-3" />
                                  </div>
                                ) : inSquad ? (
                                  <div className="absolute bottom-0 inset-x-0 bg-rose-600/85 text-white text-[9px] font-bold py-0.5">
                                    {t('bagInSquadTag')}
                                  </div>
                                ) : null}
                              </div>
                              <div className="text-xs font-bold text-[#3D2428] dark:text-rose-50 truncate w-full">
                                {isZh ? info.nameZh : info.nameEn}
                              </div>
                              <div className="text-[10px] font-mono-num text-stone-600 dark:text-stone-300">
                                Lv.{unit.level}/{MAX_TOWER_LEVEL}
                              </div>
                            </button>
                          );
                        })}

                        {Array.from({ length: emptySlotCount }).map((_, eIdx) => (
                          <div
                            key={`empty-tower-${eIdx}`}
                            className="p-2.5 rounded-2xl border-2 border-dashed border-stone-200 dark:border-stone-800 bg-stone-50/40 dark:bg-white/[0.02] flex flex-col items-center justify-center min-h-[126px] text-[10px] font-mono-num text-stone-400 dark:text-stone-600"
                          >
                            <span>#{progress.towerInstances.length + eIdx + 1}</span>
                            <span>{t('bagEmptySlot')}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div
                        className={`grid gap-2.5 ${
                          hasInspector
                            ? 'grid-cols-3 sm:grid-cols-4'
                            : 'grid-cols-3 sm:grid-cols-5'
                        }`}
                      >
                        {heldItems.map((item, idx) => {
                          const isSelected = inspectedItem?.key === item.key;
                          const IconComp = item.Icon;
                          return (
                            <button
                              key={item.key}
                              type="button"
                              onClick={() => {
                                audioEngine.playClick();
                                setBagInspectedItemKey((prev) =>
                                  prev === item.key ? null : item.key,
                                );
                              }}
                              className={`p-2.5 rounded-2xl border-2 flex flex-col items-center text-center gap-1.5 transition-all min-h-[126px] justify-between ${
                                isSelected
                                  ? 'border-sky-500 ring-2 ring-sky-400/40 bg-sky-50/70 dark:bg-sky-950/50'
                                  : `${item.slotStyle} hover:scale-[1.02]`
                              }`}
                            >
                              <div className="w-full flex items-center justify-between gap-1 text-[10px] font-mono-num">
                                <span className="text-stone-500 dark:text-stone-400 font-bold">
                                  #{idx + 1}
                                </span>
                                <span className="font-bold">x{item.qty.toLocaleString()}</span>
                              </div>
                              <div
                                className={`w-12 h-12 rounded-xl flex items-center justify-center ${item.iconBg}`}
                              >
                                <IconComp className="w-6 h-6" />
                              </div>
                              <div className="text-xs font-bold text-[#3D2428] dark:text-rose-50 truncate w-full">
                                {item.name}
                              </div>
                            </button>
                          );
                        })}

                        {Array.from({ length: itemEmptySlots }).map((_, eIdx) => (
                          <div
                            key={`empty-item-${eIdx}`}
                            className="p-2.5 rounded-2xl border-2 border-dashed border-stone-200 dark:border-stone-800 bg-stone-50/40 dark:bg-white/[0.02] flex flex-col items-center justify-center min-h-[126px] text-[10px] font-mono-num text-stone-400 dark:text-stone-600"
                          >
                            <span>#{heldItems.length + eIdx + 1}</span>
                            <span>{t('bagEmptySlot')}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {!hasInspector && (
                      <p className="text-xs text-center text-stone-500 dark:text-stone-400 pt-1">
                        {t('bagInspectHint')}
                      </p>
                    )}
                  </div>

                  {/* Right Inspector Sidebar — appears only when a slot is clicked */}
                  {hasInspector && (
                    <aside
                      className={`md:col-span-5 rounded-3xl border-2 p-5 space-y-4 ${
                        bagTab === 'towers' && inspectedTower
                          ? RARITY_STYLE[CELL_TOWERS[inspectedTower.towerId].rarity].cardClass
                          : 'border-rose-200 dark:border-rose-900/60 bg-[var(--surface-soft)]'
                      }`}
                    >
                      {bagTab === 'towers' && inspectedTower && (() => {
                        const info = CELL_TOWERS[inspectedTower.towerId];
                        const rStyle = RARITY_STYLE[info.rarity];
                        const tr = TRAIT_INFO[inspectedTower.trait];
                        const isLeader = progress.teamSquad[0] === inspectedTower.instanceId;
                        const inSquad = progress.teamSquad.includes(inspectedTower.instanceId);
                        const squadLabel = isLeader
                          ? t('bagLeaderTag')
                          : inSquad
                            ? t('bagInSquadTag')
                            : t('bagStandbyTag');
                        const unitLv = Math.min(MAX_TOWER_LEVEL, inspectedTower.level);
                        const unitXp = inspectedTower.xp ?? 0;
                        const nextXp = xpRequiredForNextLevel(unitLv);
                        const xpPct =
                          unitLv >= MAX_TOWER_LEVEL || nextXp <= 0
                            ? 100
                            : Math.min(100, Math.round((unitXp / nextXp) * 100));
                        const deployCap = RARITY_DEPLOY_LIMIT[info.rarity];

                        return (
                          <>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={info.imageSrc}
                                  alt={isZh ? info.nameZh : info.nameEn}
                                  referrerPolicy="no-referrer"
                                  className={`w-16 h-16 rounded-2xl object-cover border-2 bg-[#FFF8EE] dark:bg-[#19121C] shrink-0 ${rStyle.portraitFrameClass}`}
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 text-[11px] font-mono-num">
                                    <span className={`font-bold ${rStyle.textClass}`}>
                                      {info.rarity}
                                    </span>
                                    <span className="text-stone-400" aria-hidden="true">·</span>
                                    <span className="text-stone-600 dark:text-stone-300">
                                      {t('bagSlotLabel')} #{inspectedTowerIndex + 1}
                                    </span>
                                    <span className="text-stone-400" aria-hidden="true">·</span>
                                    <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                      {squadLabel}
                                    </span>
                                  </div>
                                  <h3 className="font-display text-xl font-bold text-[#3D2428] dark:text-rose-50 truncate mt-0.5">
                                    {isZh ? info.nameZh : info.nameEn}
                                  </h3>
                                  <div className="text-[11px] text-stone-500 dark:text-stone-400 truncate">
                                    {isZh ? info.zoneZh : info.zoneEn}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  audioEngine.playClick();
                                  setBagInspectedTowerId(null);
                                }}
                                aria-label={t('bagCloseInspector')}
                                title={t('bagCloseInspector')}
                                className="p-1.5 rounded-lg text-stone-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-white/10 shrink-0"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="pt-3 border-t border-rose-200/70 dark:border-rose-900/50 space-y-2 text-xs">
                              <div className="flex items-center justify-between font-mono-num">
                                <span className="text-stone-500 dark:text-stone-400">
                                  {t('lobbyLevelLabel')} / {t('deployCapLabel')}
                                </span>
                                <strong className="text-[#3D2428] dark:text-rose-50">
                                  Lv.{unitLv}/{MAX_TOWER_LEVEL} · {deployCap} {isZh ? '隻' : 'max'}
                                </strong>
                              </div>
                              <div className="space-y-1">
                                <div className="flex items-center justify-between text-[11px] font-mono-num text-stone-500 dark:text-stone-400">
                                  <span>{t('combatXpProgressLabel')}</span>
                                  <span>
                                    {unitLv >= MAX_TOWER_LEVEL
                                      ? t('upgradeMaxLevel')
                                      : `${unitXp} / ${nextXp} XP`}
                                  </span>
                                </div>
                                <div className="h-2 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                                    style={{ width: `${xpPct}%` }}
                                  />
                                </div>
                              </div>
                              <div className="flex items-center justify-between">
                                <span className="text-stone-500 dark:text-stone-400">
                                  {t('lobbyTraitLabel')}
                                </span>
                                <strong className="text-emerald-700 dark:text-emerald-400">
                                  {isZh ? tr.labelZh : tr.labelEn}
                                </strong>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                              {STAT_KEYS.map((sk) => {
                                const band = getStatGrade(inspectedTower.statMods[sk]);
                                return (
                                  <div
                                    key={sk}
                                    className="p-2.5 rounded-xl bg-[var(--surface-card)] border border-rose-100 dark:border-rose-900/50"
                                  >
                                    <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                                      <span>{statLabel(sk)}</span>
                                      <strong className={`font-mono-num ${band.colorClass}`}>
                                        {band.grade}
                                      </strong>
                                    </div>
                                    <div className="font-mono-num font-bold text-[#3D2428] dark:text-rose-50 mt-0.5">
                                      {computeUnitStat(inspectedTower, sk)}
                                      <span className="text-[10px] text-stone-500 dark:text-stone-400 ml-1">
                                        ({formatModPercent(inspectedTower.statMods[sk])})
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed pt-2 border-t border-rose-200/70 dark:border-rose-900/50">
                              {isZh ? info.roleZh : info.roleEn}
                            </p>
                          </>
                        );
                      })()}

                      {bagTab === 'items' && inspectedItem && (() => {
                        const IconComp = inspectedItem.Icon;
                        return (
                          <>
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 ${inspectedItem.iconBg}`}
                                >
                                  <IconComp className="w-7 h-7" />
                                </div>
                                <div className="min-w-0">
                                  <div className="text-[11px] text-stone-500 dark:text-stone-400 font-semibold">
                                    {t('bagItemCategoryLabel')} · {inspectedItem.category}
                                  </div>
                                  <h3 className="font-display text-xl font-bold text-[#3D2428] dark:text-rose-50 truncate mt-0.5">
                                    {inspectedItem.name}
                                  </h3>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  audioEngine.playClick();
                                  setBagInspectedItemKey(null);
                                }}
                                aria-label={t('bagCloseInspector')}
                                title={t('bagCloseInspector')}
                                className="p-1.5 rounded-lg text-stone-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-white/10 shrink-0"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="pt-3 border-t border-rose-200/70 dark:border-rose-900/50 flex items-center justify-between text-xs">
                              <span className="text-stone-500 dark:text-stone-400">
                                {t('bagItemQtyLabel')}
                              </span>
                              <strong className="font-mono-num text-lg text-[#3D2428] dark:text-rose-50">
                                x{inspectedItem.qty.toLocaleString()}
                              </strong>
                            </div>

                            <p className="text-xs sm:text-sm text-stone-700 dark:text-stone-200 leading-relaxed pt-2 border-t border-rose-200/70 dark:border-rose-900/50">
                              {inspectedItem.desc}
                            </p>

                            <div className="pt-2 border-t border-rose-200/70 dark:border-rose-900/50 text-xs space-y-1">
                              <div className="text-stone-500 dark:text-stone-400 font-semibold">
                                {t('bagItemSourceLabel')}
                              </div>
                              <div className="text-[#3D2428] dark:text-rose-100 font-medium">
                                {inspectedItem.source}
                              </div>
                            </div>
                          </>
                        );
                      })()}
                    </aside>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
