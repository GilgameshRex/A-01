import { useState } from 'react';
import { Check, Globe, Moon, Music, Sparkles, Sun, Type, Volume2, X } from 'lucide-react';
import type { AppLanguage, FontSizeOption, GameSettings, ThemeMode } from '../types/game';
import { audioEngine } from '../utils/audio';

interface SettingsModalProps {
  isOpen: boolean;
  settings: GameSettings;
  t: (key: string) => string;
  onUpdate: (next: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  settings,
  t,
  onUpdate,
  onClose,
}: SettingsModalProps) {
  const [musicPlaying, setMusicPlaying] = useState(audioEngine.isMusicPlaying());

  if (!isOpen) return null;

  const handleLanguageChange = (language: AppLanguage) => {
    audioEngine.playClick();
    onUpdate({ ...settings, language });
  };

  const handleFontChange = (fontSize: FontSizeOption) => {
    audioEngine.playClick();
    onUpdate({ ...settings, fontSize });
  };

  const handleThemeChange = (theme: ThemeMode) => {
    audioEngine.playClick();
    onUpdate({ ...settings, theme });
  };

  const handleSliderChange = (
    field: 'masterVolume' | 'musicVolume' | 'sfxVolume',
    value: number,
  ) => {
    const next = { ...settings, [field]: value };
    audioEngine.updateSettings(next);
    onUpdate(next);
  };

  const handleToggleMusic = () => {
    const playing = audioEngine.togglePreviewMusic();
    setMusicPlaying(playing);
  };

  const handleTestSfx = () => {
    audioEngine.playSuccess();
  };

  const themeOptions: { key: ThemeMode; labelKey: string; swatch: string; icon: typeof Moon }[] = [
    { key: 'dark', labelKey: 'themeDark', swatch: 'bg-[#241B27] border-rose-500/60', icon: Moon },
    { key: 'midnight', labelKey: 'themeMidnight', swatch: 'bg-[#0E1322] border-indigo-400/60', icon: Sparkles },
    { key: 'light', labelKey: 'themeLight', swatch: 'bg-[#FFF5F6] border-rose-300', icon: Sun },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-xl bg-[var(--surface-card)] border-2 border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 bg-[var(--surface-soft)] border-b border-rose-100 dark:border-rose-900/50">
          <div>
            <h2
              id="settings-modal-title"
              className="font-display text-2xl font-bold text-[#3D2428] dark:text-rose-50"
            >
              {t('settingsTitle')}
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">{t('settingsDesc')}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onClose();
            }}
            aria-label={t('btnClose')}
            className="p-2 rounded-xl text-stone-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* Background Light / Dark Theme Selector */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#3D2428] dark:text-rose-50">
              <Moon className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              <span>{t('settingTheme')}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 bg-[var(--surface-soft)] rounded-2xl border border-rose-100 dark:border-rose-900/50">
              {themeOptions.map((opt) => {
                const active = settings.theme === opt.key;
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleThemeChange(opt.key)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap ${
                      active
                        ? 'bg-[var(--surface-card)] text-rose-600 dark:text-rose-300 shadow-sm border border-rose-300 dark:border-rose-500/70'
                        : 'text-stone-600 dark:text-stone-300 hover:text-[#3D2428] dark:hover:text-white'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full border shrink-0 ${opt.swatch}`} />
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{t(opt.labelKey)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Language Selector */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#3D2428] dark:text-rose-50">
              <Globe className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              <span>{t('settingLanguage')}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 p-1.5 bg-[var(--surface-soft)] rounded-2xl border border-rose-100 dark:border-rose-900/50">
              <button
                type="button"
                onClick={() => handleLanguageChange('zh-TW')}
                className={`py-2.5 px-4 rounded-xl text-sm font-bold transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-2 ${
                  settings.language === 'zh-TW'
                    ? 'bg-[var(--surface-card)] text-rose-600 dark:text-rose-300 shadow-sm border border-rose-200 dark:border-rose-500/70'
                    : 'text-stone-600 dark:text-stone-300 hover:text-[#3D2428] dark:hover:text-white'
                }`}
              >
                {settings.language === 'zh-TW' && <Check className="w-4 h-4" />}
                <span>{t('langZh')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`py-2.5 px-4 rounded-xl text-sm font-bold transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-2 ${
                  settings.language === 'en'
                    ? 'bg-[var(--surface-card)] text-rose-600 dark:text-rose-300 shadow-sm border border-rose-200 dark:border-rose-500/70'
                    : 'text-stone-600 dark:text-stone-300 hover:text-[#3D2428] dark:hover:text-white'
                }`}
              >
                {settings.language === 'en' && <Check className="w-4 h-4" />}
                <span>{t('langEn')}</span>
              </button>
            </div>
          </section>

          {/* UI Font Size Selector */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#3D2428] dark:text-rose-50">
              <Type className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              <span>{t('settingFontSize')}</span>
            </div>
            <div className="grid grid-cols-3 gap-2 p-1.5 bg-[var(--surface-soft)] rounded-2xl border border-rose-100 dark:border-rose-900/50">
              {(['sm', 'md', 'lg'] as FontSizeOption[]).map((sizeKey) => {
                const labelKey =
                  sizeKey === 'sm' ? 'fontSm' : sizeKey === 'md' ? 'fontMd' : 'fontLg';
                const active = settings.fontSize === sizeKey;
                return (
                  <button
                    key={sizeKey}
                    type="button"
                    onClick={() => handleFontChange(sizeKey)}
                    className={`py-2.5 px-3 rounded-xl text-sm font-bold transition-all whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 ${
                      active
                        ? 'bg-[var(--surface-card)] text-rose-600 dark:text-rose-300 shadow-sm border border-rose-200 dark:border-rose-500/70'
                        : 'text-stone-600 dark:text-stone-300 hover:text-[#3D2428] dark:hover:text-white'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    <span>{t(labelKey)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Audio Controls: Master, Music, SFX */}
          <section className="space-y-4 pt-2 border-t border-rose-100 dark:border-rose-900/50">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-[#3D2428] dark:text-rose-50">
                <Volume2 className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                <span>{t('settingAudioTitle')}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleMusic}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    musicPlaying
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/50'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" />
                  <span>{musicPlaying ? t('settingMusicPlaying') : t('settingTestMusic')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleTestSfx}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-700/70 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-colors whitespace-nowrap shrink-0"
                >
                  {t('settingTestSfx')}
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <label htmlFor="slider-master" className="font-semibold text-stone-700 dark:text-stone-200">
                    {t('settingMaster')}
                  </label>
                  <span className="font-mono-num text-sm font-bold text-rose-600 dark:text-rose-400">
                    {settings.masterVolume}%
                  </span>
                </div>
                <input
                  id="slider-master"
                  type="range"
                  min={0}
                  max={100}
                  value={settings.masterVolume}
                  onChange={(e) => handleSliderChange('masterVolume', Number(e.target.value))}
                  className="w-full accent-rose-500 cursor-pointer h-2.5 bg-rose-100 dark:bg-white/10 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <label htmlFor="slider-music" className="font-semibold text-stone-700 dark:text-stone-200">
                    {t('settingMusic')}
                  </label>
                  <span className="font-mono-num text-sm font-bold text-rose-600 dark:text-rose-400">
                    {settings.musicVolume}%
                  </span>
                </div>
                <input
                  id="slider-music"
                  type="range"
                  min={0}
                  max={100}
                  value={settings.musicVolume}
                  onChange={(e) => handleSliderChange('musicVolume', Number(e.target.value))}
                  className="w-full accent-rose-500 cursor-pointer h-2.5 bg-rose-100 dark:bg-white/10 rounded-lg"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between text-sm">
                  <label htmlFor="slider-sfx" className="font-semibold text-stone-700 dark:text-stone-200">
                    {t('settingSfx')}
                  </label>
                  <span className="font-mono-num text-sm font-bold text-rose-600 dark:text-rose-400">
                    {settings.sfxVolume}%
                  </span>
                </div>
                <input
                  id="slider-sfx"
                  type="range"
                  min={0}
                  max={100}
                  value={settings.sfxVolume}
                  onChange={(e) => handleSliderChange('sfxVolume', Number(e.target.value))}
                  className="w-full accent-rose-500 cursor-pointer h-2.5 bg-rose-100 dark:bg-white/10 rounded-lg"
                />
              </div>
            </div>
          </section>
        </div>

        <div className="px-6 py-4 bg-[var(--surface-soft)] border-t border-rose-100 dark:border-rose-900/50 flex items-center justify-between">
          <span className="text-xs text-stone-500 dark:text-stone-400">{t('settingSavedToast')}</span>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              onClose();
            }}
            className="q-btn px-5 py-2.5 rounded-2xl bg-rose-500 text-white text-sm font-bold shadow-[0_3px_0_#BE123C] hover:bg-rose-600 whitespace-nowrap shrink-0"
          >
            {t('btnClose')}
          </button>
        </div>
      </div>
    </div>
  );
}
