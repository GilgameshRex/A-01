import { useState } from 'react';
import { Play, Settings, Sparkles } from 'lucide-react';
import { HERO_BANNER_SRC } from '../data/chapters';
import { audioEngine } from '../utils/audio';
import { ChainLockOverlay } from './ChainLockOverlay';
import { FEATURE_LOCKS } from '../config/featureLocks';

interface TitleScreenProps {
  t: (key: string) => string;
  onNewGame: () => void;
  onContinueGame: () => void;
  onOpenSettings: () => void;
}

export function TitleScreen({
  t,
  onNewGame,
  onContinueGame,
  onOpenSettings,
}: TitleScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="relative h-dvh w-screen overflow-hidden select-none bg-[var(--lobby-from)]">
      {/* Single Fullscreen Game Background Image */}
      {!imgFailed && (
        <img
          src={HERO_BANNER_SRC}
          alt={t('appTitle')}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      )}

      {/* Measured contrast scrim so title and 3 menu buttons stay legible */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#2C1317]/80 via-[#2C1317]/30 to-[#2C1317]/40 dark:from-black/85 dark:via-[#120A16]/45 dark:to-[#120A16]/60" />

      {/* Centered Title + Strictly 3 Options */}
      <div className="relative z-10 h-full w-full flex flex-col items-center justify-between py-12 px-6">
        {/* Game Logo Title */}
        <div className="text-center space-y-2 mt-4 sm:mt-8">
          <p className="text-sm font-bold tracking-widest text-rose-100 drop-shadow-sm">
            {t('appSubtitle')}
          </p>
          <h1
            className="font-display text-5xl sm:text-6xl font-bold text-white tracking-tight drop-shadow-[0_4px_12px_rgba(44,19,23,0.65)]"
            style={{ textWrap: 'balance' }}
          >
            {t('appTitle')}
          </h1>
        </div>

        {/* Strictly 3 Menu Options: New Game, Continue Game, Settings */}
        <div className="w-full max-w-xs space-y-3.5 mb-4 sm:mb-8">
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onNewGame();
            }}
            className="q-btn w-full py-4 px-6 rounded-2xl bg-rose-500 text-white font-display text-xl font-bold shadow-[0_5px_0_#9F1239,0_12px_24px_rgba(0,0,0,0.28)] hover:bg-rose-400 flex items-center justify-center gap-3 whitespace-nowrap"
          >
            <Sparkles className="w-5 h-5" />
            <span>{t('btnNewGame')}</span>
          </button>

          <div className="relative rounded-2xl overflow-hidden">
            <button
              type="button"
              disabled={FEATURE_LOCKS.continueGame}
              aria-disabled={FEATURE_LOCKS.continueGame}
              tabIndex={FEATURE_LOCKS.continueGame ? -1 : undefined}
              onClick={() => {
                if (FEATURE_LOCKS.continueGame) return;
                audioEngine.playClick();
                onContinueGame();
              }}
              className={`w-full py-4 px-6 rounded-2xl font-display text-xl font-bold flex items-center justify-center gap-3 whitespace-nowrap ${
                FEATURE_LOCKS.continueGame
                  ? 'bg-amber-400/80 text-[#3D2428] shadow-[0_5px_0_#B45309,0_12px_24px_rgba(0,0,0,0.25)] opacity-65 pointer-events-none'
                  : 'q-btn bg-amber-400 text-[#3D2428] shadow-[0_5px_0_#B45309,0_12px_24px_rgba(0,0,0,0.25)] hover:bg-amber-300'
              }`}
            >
              <Play className="w-5 h-5 fill-current" />
              <span>{t('btnContinueGame')}</span>
            </button>
            {FEATURE_LOCKS.continueGame && <ChainLockOverlay compact label={t('btnContinueGame')} />}
          </div>

          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onOpenSettings();
            }}
            className="q-btn w-full py-3.5 px-6 rounded-2xl bg-white/95 dark:bg-[var(--surface-card)]/95 text-[#3D2428] dark:text-rose-50 border border-transparent dark:border-rose-900/60 font-display text-lg font-bold shadow-[0_5px_0_#CBD5E1,0_12px_24px_rgba(0,0,0,0.22)] dark:shadow-[0_5px_0_#3A243B,0_12px_24px_rgba(0,0,0,0.45)] hover:bg-white dark:hover:bg-[var(--surface-soft)] flex items-center justify-center gap-3 whitespace-nowrap"
          >
            <Settings className="w-5 h-5 text-rose-500 dark:text-rose-400" />
            <span>{t('btnSettings')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
