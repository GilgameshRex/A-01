import { useEffect, useState } from 'react';
import { Gift, Sparkles, Store, X } from 'lucide-react';
import { CELL_TOWERS, GACHA_TOWER_POOL, RARITY_STYLE } from '../data/chapters';
import { MAX_TOWER_SLOTS } from '../services/saveService';
import type { GachaPullResult, PlayerProgress } from '../types/game';
import { audioEngine } from '../utils/audio';

interface LobbyExtraModalsProps {
  activeModal: 'gacha' | 'shop' | null;
  progress: PlayerProgress;
  t: (key: string) => string;
  onClose: () => void;
  onPullGacha: (count: 1 | 10) => Promise<{ ok: true; results: GachaPullResult[] } | { ok: false; reason: 'atp' | 'full' }>;
}

export function LobbyExtraModals({
  activeModal,
  progress,
  t,
  onClose,
  onPullGacha,
}: LobbyExtraModalsProps) {
  const isZh = progress.settings.language === 'zh-TW';
  const [results, setResults] = useState<GachaPullResult[] | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setResults(null);
    setErrorMsg(null);
  }, [activeModal]);

  if (!activeModal) return null;

  const runPull = async (count: 1 | 10) => {
    audioEngine.playClick();
    setErrorMsg(null);
    setBusy(true);
    const outcome = await onPullGacha(count);
    setBusy(false);
    if (!outcome.ok) {
      setErrorMsg(outcome.reason === 'full' ? t('gachaBagFull') : t('gachaNotEnoughAtp'));
      return;
    }
    audioEngine.playSuccess();
    setResults(outcome.results);
  };

  const currentSlots = progress.towerInstances.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-3xl bg-[var(--surface-card)] border-2 border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-6 py-4 bg-[var(--surface-soft)] border-b border-rose-100 dark:border-rose-900/50 shrink-0">
          <div className="flex items-center gap-3">
            {activeModal === 'gacha' ? (
              <Gift className="w-5 h-5 text-pink-500 dark:text-pink-400" />
            ) : (
              <Store className="w-5 h-5 text-orange-500 dark:text-orange-400" />
            )}
            <div>
              <h2 className="font-display text-2xl font-bold text-[#3D2428] dark:text-rose-50">
                {activeModal === 'gacha' ? t('gachaModalTitle') : t('shopModalTitle')}
              </h2>
              <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">
                {activeModal === 'gacha' ? t('gachaModalDesc') : t('shopModalDesc')}
              </p>
            </div>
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
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs font-bold text-rose-800 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {activeModal === 'gacha' && (
            <div className="space-y-5">
              {/* Top ATP & Tower Bag Capacity Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-pink-50 via-rose-50 to-amber-50 dark:from-pink-950/40 dark:via-rose-950/40 dark:to-amber-950/30 border-2 border-pink-200 dark:border-pink-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-stone-600 dark:text-stone-300">
                    ATP:{' '}
                    <strong className="font-mono-num text-amber-700 dark:text-amber-300 text-base">
                      {progress.inventory.atpCoins.toLocaleString()}
                    </strong>{' '}
                    · {t('bagOwnedCountLabel')}:{' '}
                    <strong className="font-mono-num text-rose-600 dark:text-rose-400">
                      {currentSlots}/{MAX_TOWER_SLOTS}
                    </strong>
                  </div>
                  <div className="text-[11px] text-stone-500 dark:text-stone-400">
                    {t('gachaSlotNote')}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    disabled={busy || currentSlots + 1 > MAX_TOWER_SLOTS}
                    onClick={() => void runPull(1)}
                    className="q-btn px-4 py-2.5 rounded-xl bg-[var(--surface-card)] border-2 border-pink-300 dark:border-pink-700 text-[#3D2428] dark:text-rose-50 text-xs font-bold shadow-[0_3px_0_#F9A8D4] dark:shadow-[0_3px_0_#831843] hover:bg-pink-50 dark:hover:bg-white/10 disabled:opacity-50"
                  >
                    {t('gachaPullOne')}
                  </button>
                  <button
                    type="button"
                    disabled={busy || currentSlots + 10 > MAX_TOWER_SLOTS}
                    onClick={() => void runPull(10)}
                    className="q-btn px-4 py-2.5 rounded-xl bg-pink-500 text-white text-xs font-bold shadow-[0_3px_0_#BE185D] hover:bg-pink-400 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{t('gachaPullTen')}</span>
                  </button>
                </div>
              </div>

              {/* Results Grid — 100% Towers */}
              {results && (
                <div className="space-y-2.5">
                  <h3 className="font-display text-base font-bold text-[#3D2428] dark:text-rose-50">
                    {t('gachaResultsTitle')}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {results.map((item) => {
                      const tower = CELL_TOWERS[item.towerId];
                      const style = RARITY_STYLE[item.rarity];
                      return (
                        <div
                          key={item.instance.instanceId}
                          className={`p-3 rounded-2xl border-2 flex flex-col items-center text-center gap-2 ${style.cardClass}`}
                        >
                          <div className={`w-full py-0.5 rounded-lg text-[10px] font-mono-num font-bold ${style.badgeClass}`}>
                            {item.rarity}
                          </div>
                          <img
                            src={tower.imageSrc}
                            alt={isZh ? item.nameZh : item.nameEn}
                            referrerPolicy="no-referrer"
                            className={`w-14 h-14 rounded-xl object-cover border-2 ${style.portraitFrameClass}`}
                          />
                          <div className="text-xs font-bold text-[#3D2428] dark:text-rose-50 leading-tight">
                            {isZh ? item.nameZh : item.nameEn}
                          </div>
                          <div className="text-[10px] text-stone-500 dark:text-stone-400 font-semibold">
                            {t('gachaAddedToBag')}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tower Pool & Rare / Epic / Legendary / Mythic Rates */}
              <div className="border border-rose-200 dark:border-rose-900/50 rounded-2xl overflow-hidden">
                <div className="px-4 py-2.5 bg-[var(--surface-soft)] border-b border-rose-100 dark:border-rose-900/50 text-xs font-bold text-[#3D2428] dark:text-rose-50">
                  {t('gachaRatesTitle')}
                </div>
                <div className="divide-y divide-rose-100 dark:divide-rose-900/40">
                  {GACHA_TOWER_POOL.map((drop) => {
                    const info = CELL_TOWERS[drop.towerId];
                    const style = RARITY_STYLE[drop.rarity];
                    return (
                      <div
                        key={drop.towerId}
                        className="px-4 py-3 flex items-center justify-between gap-4 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={info.imageSrc}
                            alt={isZh ? info.nameZh : info.nameEn}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-lg object-cover border border-rose-200 dark:border-rose-800 shrink-0"
                          />
                          <span className={`px-2 py-0.5 rounded-md font-mono-num font-bold text-[11px] shrink-0 ${style.badgeClass}`}>
                            {drop.rarity}
                          </span>
                          <span className="font-bold text-[#3D2428] dark:text-rose-50 truncate">
                            {isZh ? info.nameZh : info.nameEn}
                          </span>
                          <span className="hidden sm:inline text-[11px] text-stone-500 dark:text-stone-400 truncate">
                            · {isZh ? info.zoneZh : info.zoneEn}
                          </span>
                        </div>
                        <span className="font-mono-num font-bold text-rose-600 dark:text-rose-400 shrink-0">
                          {drop.chancePercent}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeModal === 'shop' && (
            <div className="space-y-5">
              <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  {t('itemAtpName')}
                </span>
                <span className="font-mono-num text-xl font-bold text-amber-700 dark:text-amber-300">
                  {progress.inventory.atpCoins.toLocaleString()} ATP
                </span>
              </div>

              <div className="p-8 rounded-3xl border-2 border-dashed border-orange-200 dark:border-orange-800/60 bg-orange-50/40 dark:bg-orange-950/20 text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-orange-100 dark:bg-orange-900/50 text-orange-600 dark:text-orange-300 flex items-center justify-center mx-auto">
                  <Store className="w-7 h-7" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#3D2428] dark:text-rose-50">
                  {t('shopComingSoonTitle')}
                </h3>
                <p className="text-xs sm:text-sm text-stone-600 dark:text-stone-300 max-w-lg mx-auto leading-relaxed">
                  {t('shopComingSoonBody')}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
