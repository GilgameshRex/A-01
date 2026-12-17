import {
  ArrowUpCircle,
  Backpack,
  Compass,
  Crown,
  Dna,
  Gift,
  Infinity as InfinityIcon,
  LogOut,
  Settings,
  Shield,
  Store,
  Swords,
  Users,
} from 'lucide-react';
import {
  CELL_TOWERS,
  MAX_TOWER_LEVEL,
  RARITY_DEPLOY_LIMIT,
  RARITY_STYLE,
  TRAIT_INFO,
  computeEffectiveStats,
  getStatGrade,
} from '../data/chapters';
import type { PlayerProgress } from '../types/game';
import { audioEngine } from '../utils/audio';

export type LobbyModalKind =
  | null
  | 'story'
  | 'endless'
  | 'dungeon'
  | 'challenge'
  | 'team'
  | 'upgrade'
  | 'reforge'
  | 'bag'
  | 'gacha'
  | 'shop';

interface GameLobbyProps {
  progress: PlayerProgress;
  t: (key: string) => string;
  onOpenModal: (kind: LobbyModalKind) => void;
  onOpenSettings: () => void;
  onReturnTitle: () => void;
  onSignOut: () => void;
}

export function GameLobby({
  progress,
  t,
  onOpenModal,
  onOpenSettings,
  onReturnTitle,
  onSignOut,
}: GameLobbyProps) {
  const isZh = progress.settings.language === 'zh-TW';
  const leaderInst =
    progress.towerInstances.find((u) => u.instanceId === progress.teamSquad[0]) ??
    progress.towerInstances[0];
  const leader = CELL_TOWERS[leaderInst?.towerId ?? 'macrophage'];
  const rarityStyle = RARITY_STYLE[leader.rarity];
  const leaderLevel = leaderInst?.level ?? 1;
  const leaderDeployCap = RARITY_DEPLOY_LIMIT[leader.rarity];
  const leaderTrait = TRAIT_INFO[leaderInst?.trait ?? 'none'];
  const leaderMods = leaderInst?.statMods ?? {
    atk: 0,
    hp: 0,
    range: 0,
    spa: 0,
  };

  const effStats = leaderInst
    ? computeEffectiveStats(leaderInst)
    : { hp: leader.baseHp, atk: leader.baseAtk, range: leader.baseRange, spa: leader.baseSpa };

  const effHp = effStats.hp;
  const effAtk = effStats.atk;
  const effRange = effStats.range;
  const effSpa = effStats.spa;

  const atkGrade = getStatGrade(leaderMods.atk);
  const hpGrade = getStatGrade(leaderMods.hp);
  const rangeGrade = getStatGrade(leaderMods.range);
  const spaGrade = getStatGrade(leaderMods.spa);

  return (
    <div className="h-dvh w-screen overflow-hidden bg-gradient-to-br from-[var(--lobby-from)] via-[var(--lobby-via)] to-[var(--lobby-to)] flex flex-col justify-between transition-colors duration-200">
      {/* Top Bar: Commander Summary (left) + Gear Settings Button (top-right) */}
      <header className="px-4 sm:px-8 pt-3 sm:pt-4 pb-1 flex items-center justify-between gap-4 shrink-0">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4 bg-[var(--surface-card)]/90 border border-rose-200 dark:border-rose-900/60 rounded-2xl px-4 py-2 shadow-xs">
          <span className="font-display font-bold text-base text-[#3D2428] dark:text-rose-50">
            {progress.nickname}
          </span>
          <span className="text-stone-300 dark:text-stone-600" aria-hidden="true">·</span>
          <span className="text-xs font-semibold text-rose-600 dark:text-rose-400">
            {progress.accountMode === 'cloud' ? t('statusCloud') : t('statusGuest')}
          </span>
          <span className="text-stone-300 dark:text-stone-600 hidden sm:inline" aria-hidden="true">·</span>
          <span className="hidden sm:inline text-xs font-mono-num font-bold text-amber-700 dark:text-amber-300">
            ATP {progress.inventory.atpCoins.toLocaleString()}
          </span>
          <span className="text-stone-300 dark:text-stone-600 hidden md:inline" aria-hidden="true">·</span>
          <span className="hidden md:inline text-xs font-mono-num text-stone-600 dark:text-stone-300">
            {progress.unlockedChapter}-{progress.unlockedStage}
          </span>
        </div>

        {/* Top-Right Controls + Settings Gear Icon */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              if (progress.accountMode === 'cloud') {
                onSignOut();
              } else {
                onReturnTitle();
              }
            }}
            className="q-btn px-3.5 py-2.5 rounded-2xl bg-[var(--surface-card)]/90 border border-rose-200 dark:border-rose-900/60 text-xs font-bold text-stone-600 dark:text-stone-200 hover:text-rose-600 dark:hover:text-rose-300 flex items-center gap-1.5 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">
              {progress.accountMode === 'cloud' ? t('btnLogout') : t('btnReturnTitle')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenSettings();
            }}
            aria-label={t('btnSettings')}
            title={t('btnSettings')}
            className="q-btn w-11 h-11 rounded-2xl bg-[var(--surface-card)] border-2 border-rose-200 dark:border-rose-800/70 text-rose-600 dark:text-rose-400 shadow-[0_3px_0_#FECDD3] dark:shadow-[0_3px_0_#4C1D35] hover:bg-rose-50 dark:hover:bg-[var(--surface-soft)] flex items-center justify-center shrink-0"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Center Workspace: Left (Leader Portrait) + Right (4 Play Modes) */}
      <main className="flex-1 min-h-0 px-4 sm:px-8 py-2 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center max-w-7xl w-full mx-auto">
        {/* LEFT: Team Leader (Slot 1) Chibi Portrait Showcase */}
        <section className={`lg:col-span-6 h-full max-h-[540px] flex flex-col justify-between border-2 rounded-3xl p-4 sm:p-6 shadow-sm ${rarityStyle.cardClass}`}>
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-rose-200/60 dark:border-rose-900/50">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-600 dark:text-rose-400">
              <Crown className="w-4 h-4 text-amber-500 dark:text-amber-400" />
              <span>{t('lobbyLeaderBadge')}</span>
              <span className={`px-2 py-0.5 rounded-md font-mono-num text-[10px] font-bold ${rarityStyle.badgeClass}`}>
                {leader.rarity}
              </span>
            </div>
            <div className="text-xs font-mono-num font-bold text-stone-700 dark:text-stone-200">
              {t('lobbyLevelLabel')} {leaderLevel}/{MAX_TOWER_LEVEL} · {isZh ? `上限 ${leaderDeployCap} 隻` : `Max ${leaderDeployCap}`}
            </div>
          </div>

          <div className="flex-1 min-h-0 grid grid-cols-1 sm:grid-cols-12 gap-4 items-center py-2">
            {/* Leader Chibi Illustration */}
            <div className="sm:col-span-5 flex items-center justify-center">
              <div className={`w-36 h-36 sm:w-48 sm:h-48 rounded-3xl overflow-hidden border-2 bg-[#FFF8EE] dark:bg-[#19121C] animate-bob ${rarityStyle.portraitFrameClass}`}>
                <img
                  src={leader.imageSrc}
                  alt={isZh ? leader.nameZh : leader.nameEn}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            {/* Leader Info & 4 Modifiable Stats */}
            <div className="sm:col-span-7 space-y-2.5 text-center sm:text-left">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#3D2428] dark:text-rose-50">
                  {isZh ? leader.nameZh : leader.nameEn}
                </h2>
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 mt-0.5">
                  {isZh ? leader.zoneZh : leader.zoneEn}
                </p>
              </div>

              <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed bg-[var(--surface-soft)] rounded-2xl p-2.5 border border-rose-100 dark:border-rose-900/50">
                {isZh ? leader.quoteZh : leader.quoteEn}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2 rounded-xl bg-[var(--surface-soft)] border border-rose-100 dark:border-rose-900/50">
                  <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                    <span>{t('lobbyAtk')}</span>
                    <strong className={`font-mono-num ${atkGrade.colorClass}`}>{atkGrade.grade}</strong>
                  </div>
                  <div className="font-mono-num font-bold text-sm text-rose-600 dark:text-rose-400">{effAtk}</div>
                </div>
                <div className="p-2 rounded-xl bg-[var(--surface-soft)] border border-rose-100 dark:border-rose-900/50">
                  <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                    <span>{t('lobbyHp')}</span>
                    <strong className={`font-mono-num ${hpGrade.colorClass}`}>{hpGrade.grade}</strong>
                  </div>
                  <div className="font-mono-num font-bold text-sm text-[#3D2428] dark:text-rose-50">{effHp}</div>
                </div>
                <div className="p-2 rounded-xl bg-[var(--surface-soft)] border border-rose-100 dark:border-rose-900/50">
                  <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                    <span>{t('lobbyRange')}</span>
                    <strong className={`font-mono-num ${rangeGrade.colorClass}`}>{rangeGrade.grade}</strong>
                  </div>
                  <div className="font-mono-num font-bold text-sm text-sky-700 dark:text-sky-400">{effRange}</div>
                </div>
                <div className="p-2 rounded-xl bg-[var(--surface-soft)] border border-rose-100 dark:border-rose-900/50">
                  <div className="flex items-center justify-between text-[11px] text-stone-500 dark:text-stone-400">
                    <span>{t('lobbySpa')}</span>
                    <strong className={`font-mono-num ${spaGrade.colorClass}`}>{spaGrade.grade}</strong>
                  </div>
                  <div className="font-mono-num font-bold text-sm text-violet-700 dark:text-violet-400">
                    {effSpa.toFixed(2)}s
                  </div>
                </div>
              </div>

              <div className="text-xs text-stone-600 dark:text-stone-300">
                {t('lobbyTraitLabel')}:{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {isZh ? leaderTrait.labelZh : leaderTrait.labelEn}
                </strong>
              </div>
            </div>
          </div>

          {/* Mini Squad Strip (click to jump to Squad Config) */}
          <div className="pt-2.5 border-t border-rose-100 dark:border-rose-900/50 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 sm:gap-2">
              {[0, 1, 2, 3, 4].map((idx) => {
                const instId = progress.teamSquad[idx];
                const unit = instId
                  ? progress.towerInstances.find((u) => u.instanceId === instId)
                  : undefined;
                const info = unit ? CELL_TOWERS[unit.towerId] : null;
                const slotStyle = info ? RARITY_STYLE[info.rarity] : null;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onOpenModal('team');
                    }}
                    title={info ? (isZh ? info.nameZh : info.nameEn) : t('dockTeam')}
                    className={`relative w-10 h-10 rounded-xl overflow-hidden border-2 transition-transform hover:scale-105 flex items-center justify-center ${
                      idx === 0
                        ? 'border-amber-400 bg-[#FFF8EE] dark:bg-[#221926]'
                        : slotStyle
                          ? `${slotStyle.portraitFrameClass} bg-[#FFF8EE] dark:bg-[#221926]`
                          : 'border-dashed border-stone-300 dark:border-stone-600 bg-stone-50 dark:bg-white/5'
                    }`}
                  >
                    {info ? (
                      <img
                        src={info.imageSrc}
                        alt={isZh ? info.nameZh : info.nameEn}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span className="text-[10px] font-mono-num text-stone-400">+</span>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                onOpenModal('team');
              }}
              className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline whitespace-nowrap"
            >
              {t('dockTeam')} →
            </button>
          </div>
        </section>

        {/* RIGHT: 4 Play Modes (Story, Endless, Dungeon, Challenge) */}
        <section className="lg:col-span-6 h-full max-h-[540px] flex flex-col justify-center gap-3.5">
          {/* 1. Story Mode */}
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenModal('story');
            }}
            className="q-btn w-full p-4 sm:p-5 rounded-3xl bg-rose-500 text-white shadow-[0_5px_0_#BE123C] hover:bg-rose-400 flex items-center justify-between gap-4 text-left"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <Compass className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xl sm:text-2xl font-bold truncate">
                  {t('modeStoryTitle')}
                </div>
                <div className="text-xs text-rose-100 truncate">{t('modeStorySub')}</div>
              </div>
            </div>
            <div className="font-mono-num text-sm font-bold bg-white/20 px-3 py-1.5 rounded-xl shrink-0">
              {progress.unlockedChapter}-{progress.unlockedStage}
            </div>
          </button>

          {/* 2. Endless Mode */}
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenModal('endless');
            }}
            className="q-btn w-full p-4 sm:p-5 rounded-3xl bg-amber-400 text-[#3D2428] shadow-[0_5px_0_#D97706] hover:bg-amber-300 flex items-center justify-between gap-4 text-left"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-white/45 flex items-center justify-center shrink-0">
                <InfinityIcon className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-xl sm:text-2xl font-bold truncate">
                  {t('modeEndlessTitle')}
                </div>
                <div className="text-xs text-amber-950/80 truncate">{t('modeEndlessSub')}</div>
              </div>
            </div>
            <div className="font-mono-num text-sm font-bold bg-white/45 px-3 py-1.5 rounded-xl shrink-0">
              W.{progress.bestEndlessWave}
            </div>
          </button>

          {/* 3. Dungeon & 4. Challenge Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                onOpenModal('dungeon');
              }}
              className="q-btn p-4 sm:p-5 rounded-3xl bg-[var(--surface-card)] border-2 border-sky-200 dark:border-sky-800/70 text-[#3D2428] dark:text-sky-50 shadow-[0_5px_0_#BAE6FD] dark:shadow-[0_5px_0_#0C4A6E] hover:bg-sky-50/70 dark:hover:bg-[var(--surface-soft)] flex items-center gap-3.5 text-left"
            >
              <div className="w-11 h-11 rounded-2xl bg-sky-100 dark:bg-sky-900/60 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-bold truncate">
                  {t('modeDungeonTitle')}
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400 truncate">{t('modeDungeonSub')}</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                onOpenModal('challenge');
              }}
              className="q-btn p-4 sm:p-5 rounded-3xl bg-[var(--surface-card)] border-2 border-violet-200 dark:border-violet-800/70 text-[#3D2428] dark:text-violet-50 shadow-[0_5px_0_#DDD6FE] dark:shadow-[0_5px_0_#4C1D95] hover:bg-violet-50/70 dark:hover:bg-[var(--surface-soft)] flex items-center gap-3.5 text-left"
            >
              <div className="w-11 h-11 rounded-2xl bg-violet-100 dark:bg-violet-900/60 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                <Swords className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-lg font-bold truncate">
                  {t('modeChallengeTitle')}
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400 truncate">{t('modeChallengeSub')}</div>
              </div>
            </button>
          </div>
        </section>
      </main>

      {/* BOTTOM DOCK: Team, Upgrade/Evolve, Reforge, Bag, Gacha, Shop */}
      <footer className="px-4 sm:px-8 pb-3 sm:pb-4 pt-1 shrink-0">
        <div className="max-w-5xl mx-auto grid grid-cols-3 sm:grid-cols-6 gap-2 bg-[var(--surface-card)]/95 border-2 border-rose-200 dark:border-rose-900/60 rounded-3xl p-2 shadow-sm">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenModal('team');
            }}
            className="q-btn py-2 px-2 rounded-2xl hover:bg-rose-50 dark:hover:bg-white/10 text-[#3D2428] dark:text-rose-50 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 font-bold text-xs sm:text-sm whitespace-nowrap"
          >
            <Users className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500 dark:text-rose-400 shrink-0" />
            <span>{t('dockTeam')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenModal('upgrade');
            }}
            className="q-btn py-2 px-2 rounded-2xl hover:bg-amber-50 dark:hover:bg-white/10 text-[#3D2428] dark:text-rose-50 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 font-bold text-xs sm:text-sm whitespace-nowrap"
          >
            <ArrowUpCircle className="w-4 h-4 sm:w-5 sm:h-5 text-amber-500 dark:text-amber-400 shrink-0" />
            <span>{t('dockUpgrade')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenModal('reforge');
            }}
            className="q-btn py-2 px-2 rounded-2xl hover:bg-emerald-50 dark:hover:bg-white/10 text-[#3D2428] dark:text-rose-50 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 font-bold text-xs sm:text-sm whitespace-nowrap"
          >
            <Dna className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500 dark:text-emerald-400 shrink-0" />
            <span>{t('dockReforge')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenModal('bag');
            }}
            className="q-btn py-2 px-2 rounded-2xl hover:bg-sky-50 dark:hover:bg-white/10 text-[#3D2428] dark:text-rose-50 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 font-bold text-xs sm:text-sm whitespace-nowrap"
          >
            <Backpack className="w-4 h-4 sm:w-5 sm:h-5 text-sky-500 dark:text-sky-400 shrink-0" />
            <span>{t('dockBag')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenModal('gacha');
            }}
            className="q-btn py-2 px-2 rounded-2xl hover:bg-pink-50 dark:hover:bg-white/10 text-[#3D2428] dark:text-rose-50 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 font-bold text-xs sm:text-sm whitespace-nowrap"
          >
            <Gift className="w-4 h-4 sm:w-5 sm:h-5 text-pink-500 dark:text-pink-400 shrink-0" />
            <span>{t('dockGacha')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenModal('shop');
            }}
            className="q-btn py-2 px-2 rounded-2xl hover:bg-orange-50 dark:hover:bg-white/10 text-[#3D2428] dark:text-rose-50 flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 font-bold text-xs sm:text-sm whitespace-nowrap"
          >
            <Store className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500 dark:text-orange-400 shrink-0" />
            <span>{t('dockShop')}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
