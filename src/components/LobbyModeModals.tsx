import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Flame,
  Lock,
  RefreshCw,
  Shield,
  Skull,
  Swords,
  Trophy,
  UserPlus,
  X,
} from 'lucide-react';
import { CHALLENGES, CHAPTERS, DUNGEONS } from '../data/chapters';
import { fetchTopLeaderboard } from '../services/saveService';
import type {
  BattleConfig,
  LeaderboardEntry,
  PlayerProgress,
  StageDefinition,
} from '../types/game';
import { audioEngine } from '../utils/audio';
import { ChainLockOverlay } from './ChainLockOverlay';
import { FEATURE_LOCKS } from '../config/featureLocks';

const LEADERBOARD_LOCKED = FEATURE_LOCKS.leaderboard;

interface LobbyModeModalsProps {
  activeModal: 'story' | 'endless' | 'dungeon' | 'challenge' | null;
  progress: PlayerProgress;
  t: (key: string) => string;
  onClose: () => void;
  onStartBattle: (config: BattleConfig) => void;
  onRequestRegisterAccount: () => void;
}

export function LobbyModeModals({
  activeModal,
  progress,
  t,
  onClose,
  onStartBattle,
  onRequestRegisterAccount,
}: LobbyModeModalsProps) {
  const isZh = progress.settings.language === 'zh-TW';
  const [selectedChapterId, setSelectedChapterId] = useState(progress.unlockedChapter || 1);
  const [selectedStage, setSelectedStage] = useState<StageDefinition | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [lbLoading, setLbLoading] = useState(false);

  const loadLeaderboard = async () => {
    if (LEADERBOARD_LOCKED) return;
    setLbLoading(true);
    try {
      const list = await fetchTopLeaderboard();
      setLeaderboard(list);
    } catch {
      // Errors logged by handleFirestoreError
    } finally {
      setLbLoading(false);
    }
  };

  useEffect(() => {
    setSelectedStage(null);
    if (activeModal === 'endless' && !LEADERBOARD_LOCKED) {
      void loadLeaderboard();
    }
  }, [activeModal]);

  if (!activeModal) return null;

  const activeChapter = CHAPTERS.find((c) => c.id === selectedChapterId) ?? CHAPTERS[0];

  const isStageUnlocked = (ch: number, st: number) => {
    if (ch < progress.unlockedChapter) return true;
    if (ch === progress.unlockedChapter && st <= progress.unlockedStage) return true;
    return false;
  };

  const modalTitle =
    activeModal === 'story'
      ? t('chaptersTitle')
      : activeModal === 'endless'
        ? t('leaderboardTitle')
        : activeModal === 'dungeon'
          ? t('dungeonTitle')
          : t('challengeTitle');

  const modalSub =
    activeModal === 'story'
      ? t('chaptersSubtitle')
      : activeModal === 'endless'
        ? t('leaderboardSubtitle')
        : activeModal === 'dungeon'
          ? t('dungeonDesc')
          : t('challengeDesc');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-4xl bg-[var(--surface-card)] border-2 border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-6 py-4 bg-[var(--surface-soft)] border-b border-rose-100 dark:border-rose-900/50 shrink-0">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#3D2428] dark:text-rose-50">
              {modalTitle}
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">{modalSub}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onClose();
            }}
            aria-label={t('btnClose')}
            className="p-2 rounded-xl text-stone-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">

          {/* 1. STORY MODE (1-1 ~ 5-5) */}
          {activeModal === 'story' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2 p-1.5 bg-[var(--surface-soft)] rounded-2xl border border-rose-200 dark:border-rose-900/50">
                {CHAPTERS.map((ch) => {
                  const active = ch.id === selectedChapterId;
                  const locked = ch.id > progress.unlockedChapter;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setSelectedChapterId(ch.id);
                        setSelectedStage(null);
                      }}
                      className={`flex-1 min-w-[100px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                        active
                          ? 'bg-[var(--surface-card)] text-rose-600 dark:text-rose-300 shadow-xs border border-rose-200 dark:border-rose-700'
                          : 'text-stone-600 dark:text-stone-300 hover:text-[#3D2428] dark:hover:text-white'
                      }`}
                    >
                      {locked && <Lock className="w-3 h-3 text-stone-400" />}
                      <span>{isZh ? `第 ${ch.id} 章` : `Ch.${ch.id}`}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-rose-100 dark:border-rose-900/50">
                <div>
                  <h3 className="font-display text-lg font-bold text-[#3D2428] dark:text-rose-50">
                    {isZh ? activeChapter.titleZh : activeChapter.titleEn}
                  </h3>
                  <p className="text-xs text-stone-600 dark:text-stone-300">
                    {isZh ? activeChapter.descZh : activeChapter.descEn}
                  </p>
                </div>
                <div className="text-xs text-stone-500 dark:text-stone-400 shrink-0">
                  {t('chapterEnemyLabel')}:{' '}
                  <strong className="text-[#3D2428] dark:text-rose-50">
                    {isZh ? activeChapter.newEnemyZh : activeChapter.newEnemyEn}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                {activeChapter.stages.map((st) => {
                  const unlocked = isStageUnlocked(st.chapter, st.stage);
                  const cleared = progress.clearedStages.includes(st.code);
                  const isSelected = selectedStage?.code === st.code;
                  return (
                    <button
                      key={st.code}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        audioEngine.playClick();
                        setSelectedStage(st);
                      }}
                      className={`p-3.5 rounded-2xl border-2 text-left flex flex-col justify-between min-h-[140px] transition-all ${
                        !unlocked
                          ? 'bg-stone-50 dark:bg-white/5 border-stone-200 dark:border-stone-800 text-stone-400 cursor-not-allowed'
                          : isSelected
                            ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-[#3D2428] dark:text-rose-50'
                            : cleared
                              ? 'bg-emerald-50/50 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/60 hover:border-emerald-400 text-[#3D2428] dark:text-rose-50'
                              : 'bg-[var(--surface-soft)] border-rose-200 dark:border-rose-900/50 hover:border-rose-400 text-[#3D2428] dark:text-rose-50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono-num font-bold text-base">{st.code}</span>
                          {!unlocked ? (
                            <Lock className="w-3.5 h-3.5" />
                          ) : cleared ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Swords className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                          )}
                        </div>
                        <div className="text-xs font-bold mt-1.5">
                          {isZh
                            ? st.titleZh.replace(`${st.code} `, '')
                            : st.titleEn.replace(`${st.code} `, '')}
                        </div>
                      </div>
                      <div className="text-[11px] text-stone-500 dark:text-stone-400 pt-2 border-t border-current/10 space-y-0.5">
                        <div className="flex items-center gap-1 truncate">
                          <Skull className="w-3 h-3 shrink-0" />
                          <span className="truncate">{isZh ? st.bossZh : st.bossEn}</span>
                        </div>
                        <div className="font-mono-num">
                          {st.waves} {t('stageWaveCount')} ·{' '}
                          {!unlocked
                            ? t('stageLocked')
                            : cleared
                              ? t('stageCleared')
                              : t('stageReady')}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedStage && (
                <div className="p-4 rounded-2xl bg-[var(--surface-soft)] border border-rose-200 dark:border-rose-900/50 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#3D2428] dark:text-rose-50">
                    <Shield className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                    <span>
                      {isZh ? selectedStage.titleZh : selectedStage.titleEn} ·{' '}
                      {t('stagePlacementRuleTitle')}
                    </span>
                  </div>
                  <ul className="text-xs text-stone-600 dark:text-stone-300 space-y-1 list-disc pl-4">
                    <li>{t('stagePlacementRule1')}</li>
                    <li>{t('stagePlacementRule2')}</li>
                  </ul>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onStartBattle({
                        mode: 'story',
                        titleZh: selectedStage.titleZh,
                        titleEn: selectedStage.titleEn,
                        subtitleZh: `鎮守 Boss：${selectedStage.bossZh}`,
                        subtitleEn: `Boss: ${selectedStage.bossEn}`,
                        chapterId: selectedStage.chapter,
                        totalWaves: selectedStage.waves,
                        startingAtp: 160 + selectedStage.chapter * 15,
                        coreHp: 20,
                        stage: selectedStage,
                      });
                    }}
                    className="q-btn px-5 py-2.5 rounded-xl bg-emerald-500 text-white text-xs font-bold shadow-[0_3px_0_#047857] hover:bg-emerald-600 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>{t('stageSimulateClearBtn')}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 2. ENDLESS MODE + GLOBAL LEADERBOARD */}
          {activeModal === 'endless' && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-amber-800 dark:text-amber-300">{progress.nickname}</div>
                  <div className="text-sm text-[#3D2428] dark:text-rose-50">
                    {t('endlessBestWave')}:{' '}
                    <strong className="font-mono-num text-rose-600 dark:text-rose-400">
                      {progress.bestEndlessWave}
                    </strong>{' '}
                    · {t('endlessBestScore')}:{' '}
                    <strong className="font-mono-num">
                      {progress.bestEndlessScore.toLocaleString()}
                    </strong>
                  </div>
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onStartBattle({
                        mode: 'endless',
                        titleZh: '無盡防線挑戰',
                        titleEn: 'Endless Defense',
                        subtitleZh: '每 5 波出現冠狀 Boss · 突破個人波數極限',
                        subtitleEn: 'Mutant Crown Boss every 5 waves',
                        chapterId: Math.min(5, progress.unlockedChapter || 1),
                        totalWaves: 999,
                        startingAtp: 200,
                        coreHp: 20,
                      });
                    }}
                    className="q-btn px-4 py-2.5 rounded-xl bg-rose-500 text-white text-xs font-bold shadow-[0_3px_0_#BE123C] hover:bg-rose-600 flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>{t('stageSimulateEndlessBtn')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={LEADERBOARD_LOCKED}
                    aria-disabled={LEADERBOARD_LOCKED}
                    tabIndex={LEADERBOARD_LOCKED ? -1 : undefined}
                    onClick={() => void loadLeaderboard()}
                    className="p-2.5 rounded-xl bg-[var(--surface-card)] border border-rose-200 dark:border-rose-800 text-stone-600 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 disabled:opacity-45 disabled:cursor-not-allowed"
                    title={t('leaderboardRefresh')}
                  >
                    <RefreshCw className={`w-4 h-4 ${lbLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              <div className="relative rounded-2xl overflow-hidden space-y-3">
                {progress.accountMode === 'guest' && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-between gap-3 opacity-60 pointer-events-none select-none">
                    <span className="text-xs text-rose-900 dark:text-rose-200 font-medium">
                      {t('leaderboardGuestBanner')}
                    </span>
                    <button
                      type="button"
                      disabled={LEADERBOARD_LOCKED || FEATURE_LOCKS.register}
                      aria-disabled={LEADERBOARD_LOCKED || FEATURE_LOCKS.register}
                      tabIndex={LEADERBOARD_LOCKED || FEATURE_LOCKS.register ? -1 : undefined}
                      onClick={() => {
                        if (LEADERBOARD_LOCKED || FEATURE_LOCKS.register) return;
                        audioEngine.playClick();
                        onRequestRegisterAccount();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-rose-500 text-white text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>{t('leaderboardUpgradeBtn')}</span>
                    </button>
                  </div>
                )}

                <div className="border border-rose-200 dark:border-rose-900/50 rounded-2xl overflow-hidden opacity-55 pointer-events-none select-none min-h-[168px] flex items-center justify-center">
                  {lbLoading ? (
                    <div className="p-8 text-center text-xs text-stone-500 dark:text-stone-400">Loading...</div>
                  ) : leaderboard.length === 0 ? (
                    <div className="p-8 text-center space-y-2">
                      <Trophy className="w-8 h-8 text-rose-300 mx-auto" />
                      <p className="text-xs text-stone-600 dark:text-stone-300">{t('leaderboardEmpty')}</p>
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse text-xs sm:text-sm">
                      <thead className="bg-[var(--surface-soft)] border-b border-rose-100 dark:border-rose-900/50 text-stone-600 dark:text-stone-300">
                        <tr>
                          <th className="py-2.5 px-4">{t('leaderboardRank')}</th>
                          <th className="py-2.5 px-4">{t('leaderboardPlayer')}</th>
                          <th className="py-2.5 px-4 text-right">{t('leaderboardWave')}</th>
                          <th className="py-2.5 px-4 text-right">{t('leaderboardScore')}</th>
                          <th className="py-2.5 px-4 text-center">{t('leaderboardProgress')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-rose-100 dark:divide-rose-900/40 text-[#3D2428] dark:text-rose-50">
                        {leaderboard.map((entry, idx) => (
                          <tr
                            key={entry.uid}
                            className={entry.uid === progress.uid ? 'bg-rose-50/70 dark:bg-rose-950/40 font-bold' : ''}
                          >
                            <td className="py-2.5 px-4 font-mono-num">
                              <span className="inline-flex items-center gap-1">
                                {idx < 3 && (
                                  <Crown
                                    className={`w-3.5 h-3.5 ${
                                      idx === 0
                                        ? 'text-amber-500'
                                        : idx === 1
                                          ? 'text-stone-400'
                                          : 'text-amber-700 dark:text-amber-500'
                                    }`}
                                  />
                                )}
                                <span>#{idx + 1}</span>
                              </span>
                            </td>
                            <td className="py-2.5 px-4">{entry.nickname}</td>
                            <td className="py-2.5 px-4 text-right font-mono-num text-rose-600 dark:text-rose-400 font-bold">
                              {entry.bestWave}
                            </td>
                            <td className="py-2.5 px-4 text-right font-mono-num">
                              {entry.bestScore.toLocaleString()}
                            </td>
                            <td className="py-2.5 px-4 text-center font-mono-num text-stone-500 dark:text-stone-400">
                              {entry.highestChapter}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {LEADERBOARD_LOCKED && <ChainLockOverlay label={t('leaderboardTitle')} />}
              </div>
            </div>
          )}

          {/* 3. RESOURCE DUNGEONS */}
          {activeModal === 'dungeon' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {DUNGEONS.map((dg) => (
                <div
                  key={dg.id}
                  className="p-5 rounded-2xl border-2 border-sky-200 dark:border-sky-800/70 bg-sky-50/30 dark:bg-sky-950/25 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-bold text-[#3D2428] dark:text-rose-50">
                      {isZh ? dg.titleZh : dg.titleEn}
                    </h3>
                    <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                      {isZh ? dg.descZh : dg.descEn}
                    </p>
                  </div>
                  <div className="space-y-3 pt-2 border-t border-sky-100 dark:border-sky-900/50">
                    <div className="text-xs font-mono-num font-bold text-sky-700 dark:text-sky-300">
                      + {dg.atpBonus} ATP · +{dg.rewardAmount}{' '}
                      {dg.rewardKey === 'nucleusShard'
                        ? t('itemShardName')
                        : dg.rewardKey === 'antibodyEssence'
                          ? t('itemEssenceName')
                          : dg.rewardKey === 'telomerase'
                            ? t('itemTelomeraseName')
                            : t('itemSerumName')}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        onStartBattle({
                          mode: 'dungeon',
                          titleZh: dg.titleZh,
                          titleEn: dg.titleEn,
                          subtitleZh: dg.descZh,
                          subtitleEn: dg.descEn,
                          chapterId:
                            dg.id === 'atp_supply' ? 1 : dg.id === 'telomere_lab' ? 2 : 3,
                          totalWaves: 5,
                          startingAtp: 180,
                          coreHp: 20,
                          dungeon: dg,
                        });
                      }}
                      className="q-btn w-full py-2.5 px-3 rounded-xl bg-sky-500 text-white text-xs font-bold shadow-[0_3px_0_#0369A1] hover:bg-sky-600 whitespace-nowrap"
                    >
                      {t('dungeonSweepBtn')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 4. SPECIAL CHALLENGES */}
          {activeModal === 'challenge' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {CHALLENGES.map((ch) => (
                <div
                  key={ch.id}
                  className="p-5 rounded-2xl border-2 border-violet-200 dark:border-violet-800/70 bg-violet-50/30 dark:bg-violet-950/25 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-bold text-[#3D2428] dark:text-rose-50">
                      {isZh ? ch.titleZh : ch.titleEn}
                    </h3>
                    <p className="text-xs text-stone-600 dark:text-stone-300 leading-relaxed">
                      {isZh ? ch.ruleZh : ch.ruleEn}
                    </p>
                  </div>
                  <div className="space-y-3 pt-2 border-t border-violet-100 dark:border-violet-900/50">
                    <div className="text-xs font-mono-num font-bold text-violet-700 dark:text-violet-300">
                      +{ch.rewardShard} {t('itemShardName')} · +{ch.rewardSerum} {t('itemSerumName')}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        onStartBattle({
                          mode: 'challenge',
                          titleZh: ch.titleZh,
                          titleEn: ch.titleEn,
                          subtitleZh: ch.ruleZh,
                          subtitleEn: ch.ruleEn,
                          chapterId:
                            ch.id === 'toxin_storm' ? 2 : ch.id === 'no_heal_siege' ? 4 : 5,
                          totalWaves: ch.id === 'crown_boss_rush' ? 5 : 6,
                          startingAtp: 220,
                          coreHp: 20,
                          challenge: ch,
                        });
                      }}
                      className="q-btn w-full py-2.5 px-3 rounded-xl bg-violet-500 text-white text-xs font-bold shadow-[0_3px_0_#5B21B6] hover:bg-violet-600 whitespace-nowrap"
                    >
                      {t('challengeStartBtn')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
