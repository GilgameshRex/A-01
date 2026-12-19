import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, LogIn, MailCheck, Play, Sparkles, X } from 'lucide-react';
import type { PlayerProgress } from '../types/game';
import { audioEngine } from '../utils/audio';
import { FEATURE_LOCKS } from '../config/featureLocks';

interface LoginModalProps {
  isOpen: boolean;
  initialView?: 'login' | 'forgot';
  activeProgress: PlayerProgress | null;
  hasLocalGuestSave: boolean;
  t: (key: string) => string;
  onResumeCurrent: () => void;
  onLoginEmail: (email: string, password: string) => Promise<string | null>;
  onSendPasswordReset: (email: string) => Promise<string | null>;
  onGoogleAuth: () => Promise<string | null>;
  onSwitchToRegister: () => void;
  onClose: () => void;
}

export function LoginModal({
  isOpen,
  initialView = 'login',
  activeProgress,
  hasLocalGuestSave,
  t,
  onResumeCurrent,
  onLoginEmail,
  onSendPasswordReset,
  onGoogleAuth,
  onSwitchToRegister,
  onClose,
}: LoginModalProps) {
  const [view, setView] = useState<'login' | 'forgot'>(initialView);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setView(initialView);
      setErrorMsg(null);
      setResetSent(false);
    }
  }, [isOpen, initialView]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    audioEngine.playClick();
    setSubmitting(true);
    setErrorMsg(null);
    const err = await onLoginEmail(email.trim(), password);
    setSubmitting(false);
    if (err) {
      setErrorMsg(err);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    audioEngine.playClick();
    setSubmitting(true);
    setErrorMsg(null);
    setResetSent(false);
    const err = await onSendPasswordReset(email.trim());
    setSubmitting(false);
    if (err) {
      setErrorMsg(err);
    } else {
      audioEngine.playSuccess();
      setResetSent(true);
    }
  };

  const handleGoogle = async () => {
    audioEngine.playClick();
    setSubmitting(true);
    setErrorMsg(null);
    const err = await onGoogleAuth();
    setSubmitting(false);
    if (err) {
      setErrorMsg(err);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-modal-title"
    >
      <div className="w-full max-w-md bg-[var(--surface-card)] border-2 border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 bg-[var(--surface-soft)] border-b border-rose-100 dark:border-rose-900/50">
          <div>
            <h2
              id="login-modal-title"
              className="font-display text-2xl font-bold text-[#3D2428] dark:text-rose-50"
            >
              {view === 'forgot' ? t('forgotPasswordTitle') : t('loginTitle')}
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">
              {view === 'forgot' ? t('forgotPasswordDesc') : t('loginDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setErrorMsg(null);
              onClose();
            }}
            aria-label={t('btnClose')}
            className="p-2 rounded-xl text-stone-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {view === 'forgot' ? (
            <form onSubmit={handleResetSubmit} className="space-y-4">
              <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                {t('forgotPasswordSecurityNote')}
              </div>

              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                  {errorMsg}
                </div>
              )}

              {resetSent && (
                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-medium flex items-start gap-2 leading-relaxed">
                  <MailCheck className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{t('forgotPasswordSentMsg')}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-sm font-bold text-[#3D2428] dark:text-rose-50 mb-1.5"
                >
                  {t('loginEmailLabel')}
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('loginEmailPlaceholder')}
                  className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-input)] text-[#3D2428] dark:text-rose-50 border border-rose-200 dark:border-rose-800/70 focus:outline-none focus:ring-2 focus:ring-rose-400 text-sm placeholder:text-stone-400 dark:placeholder:text-stone-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="q-btn w-full py-3 px-4 rounded-2xl bg-rose-500 text-white font-bold text-sm shadow-[0_4px_0_#BE123C] hover:bg-rose-600 flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4" />
                <span>{t('forgotPasswordSendBtn')}</span>
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setView('login');
                    setErrorMsg(null);
                    setResetSent(false);
                  }}
                  className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-bold"
                >
                  {t('forgotPasswordBackBtn')}
                </button>
              </div>
            </form>
          ) : (
            <>
              {(activeProgress || hasLocalGuestSave) && (
                <div className="p-4 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-200">
                    <span>{t('loginContinueLocalTitle')}</span>
                    <span className="font-mono-num">
                      {activeProgress
                        ? `${activeProgress.nickname} · ${activeProgress.unlockedChapter}-${activeProgress.unlockedStage}`
                        : 'Local'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      onResumeCurrent();
                    }}
                    className="q-btn w-full py-2.5 px-4 rounded-xl bg-emerald-500 text-white text-sm font-bold shadow-[0_3px_0_#047857] hover:bg-emerald-600 flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>{t('loginContinueLocalBtn')}</span>
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {errorMsg && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                    {errorMsg}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-sm font-bold text-[#3D2428] dark:text-rose-50 mb-1.5"
                  >
                    {t('loginEmailLabel')}
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('loginEmailPlaceholder')}
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-input)] text-[#3D2428] dark:text-rose-50 border border-rose-200 dark:border-rose-800/70 focus:outline-none focus:ring-2 focus:ring-rose-400 text-sm placeholder:text-stone-400 dark:placeholder:text-stone-500"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-bold text-[#3D2428] dark:text-rose-50"
                    >
                      {t('regPasswordLabel')}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setView('forgot');
                        setErrorMsg(null);
                        setResetSent(false);
                      }}
                      className="text-xs text-rose-600 dark:text-rose-400 hover:underline font-bold"
                    >
                      {t('forgotPasswordLink')}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('regPasswordPlaceholder')}
                      className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-[var(--surface-input)] text-[#3D2428] dark:text-rose-50 border border-rose-200 dark:border-rose-800/70 focus:outline-none focus:ring-2 focus:ring-rose-400 text-sm placeholder:text-stone-400 dark:placeholder:text-stone-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? t('toggleHidePassword') : t('toggleShowPassword')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-stone-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-white/10 transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="q-btn w-full py-3 px-4 rounded-2xl bg-rose-500 text-white font-bold text-sm shadow-[0_4px_0_#BE123C] hover:bg-rose-600 flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{t('loginBtnSubmit')}</span>
                </button>
              </form>

              <div className="relative flex items-center justify-center">
                <div className="border-t border-rose-100 dark:border-rose-900/50 w-full" />
                <span className="px-3 bg-[var(--surface-card)] text-xs text-stone-400 whitespace-nowrap">
                  {t('orDivider')}
                </span>
                <div className="border-t border-rose-100 dark:border-rose-900/50 w-full" />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogle}
                className="q-btn w-full py-2.5 px-4 rounded-2xl bg-[var(--surface-soft)] border-2 border-rose-200 dark:border-rose-800 text-[#3D2428] dark:text-rose-50 font-bold text-sm hover:bg-rose-50 dark:hover:bg-white/10 flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                <span>{t('btnGoogleContinue')}</span>
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  disabled={FEATURE_LOCKS.register}
                  aria-disabled={FEATURE_LOCKS.register}
                  onClick={() => {
                    if (FEATURE_LOCKS.register) return;
                    onSwitchToRegister();
                  }}
                  className={`text-xs font-bold ${
                    FEATURE_LOCKS.register
                      ? 'text-stone-400 cursor-not-allowed line-through'
                      : 'text-rose-600 dark:text-rose-400 hover:underline'
                  }`}
                >
                  {t('authSwitchToRegister')}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
