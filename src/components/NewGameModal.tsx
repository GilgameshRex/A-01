import React, { useState } from 'react';
import { Cloud, Eye, EyeOff, HardDrive, MailCheck, Sparkles, UserPlus, X } from 'lucide-react';
import { audioEngine } from '../utils/audio';
import { CaptchaBox, generateCaptchaCode } from './CaptchaBox';
import { ChainLockOverlay } from './ChainLockOverlay';
import { FEATURE_LOCKS } from '../config/featureLocks';

interface NewGameModalProps {
  isOpen: boolean;
  hasExistingGuest: boolean;
  t: (key: string) => string;
  onStartGuest: () => void;
  onRegisterEmail: (nickname: string, email: string, password: string) => Promise<string | null>;
  onCheckEmailVerified: () => Promise<boolean>;
  onResendVerification: () => Promise<string | null>;
  onSkipVerificationToLobby: () => void;
  onGoogleAuth: () => Promise<string | null>;
  onSwitchToLogin: () => void;
  onSwitchToForgotPassword: () => void;
  onClose: () => void;
}

export function NewGameModal({
  isOpen,
  hasExistingGuest,
  t,
  onStartGuest,
  onRegisterEmail,
  onCheckEmailVerified,
  onResendVerification,
  onSkipVerificationToLobby,
  onGoogleAuth,
  onSwitchToLogin,
  onSwitchToForgotPassword,
  onClose,
}: NewGameModalProps) {
  const [step, setStep] = useState<'choice' | 'register' | 'verify'>('choice');
  const [confirmGuestReset, setConfirmGuestReset] = useState(false);
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [captchaCode, setCaptchaCode] = useState(() => generateCaptchaCode());
  const [captchaInput, setCaptchaInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const refreshCaptcha = () => {
    setCaptchaCode(generateCaptchaCode());
    setCaptchaInput('');
  };

  const resetAndClose = () => {
    setStep('choice');
    setConfirmGuestReset(false);
    setErrorMsg(null);
    setInfoMsg(null);
    onClose();
  };

  const handleGuestClick = () => {
    audioEngine.playClick();
    if (hasExistingGuest && !confirmGuestReset) {
      setConfirmGuestReset(true);
      return;
    }
    setConfirmGuestReset(false);
    onStartGuest();
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (FEATURE_LOCKS.register) return;
    audioEngine.playClick();
    const cleanNick = nickname.trim();
    const cleanEmail = email.trim();

    if (!cleanNick || cleanNick.length > 24) {
      setErrorMsg(t('authErrNicknameRequired'));
      return;
    }
    if (password.length < 6) {
      setErrorMsg(t('authErrWeakPassword'));
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(t('authErrPasswordMismatch'));
      return;
    }
    if (captchaInput.trim().toUpperCase() !== captchaCode) {
      setErrorMsg(t('authErrCaptchaMismatch'));
      refreshCaptcha();
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    const err = await onRegisterEmail(cleanNick, cleanEmail, password);
    setSubmitting(false);
    if (err) {
      setErrorMsg(err);
      refreshCaptcha();
    } else {
      audioEngine.playSuccess();
      setStep('verify');
    }
  };

  const handleGoogleClick = async () => {
    if (FEATURE_LOCKS.register) return;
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
      aria-labelledby="new-game-title"
    >
      <div className="w-full max-w-2xl bg-[var(--surface-card)] border-2 border-rose-200 dark:border-rose-900/60 rounded-3xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-5 bg-[var(--surface-soft)] border-b border-rose-100 dark:border-rose-900/50">
          <div>
            <h2
              id="new-game-title"
              className="font-display text-2xl font-bold text-[#3D2428] dark:text-rose-50"
            >
              {step === 'verify' ? t('verifyEmailTitle') : t('newGameTitle')}
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-300 mt-0.5">
              {step === 'verify' ? t('verifyEmailHint') : t('newGameDesc')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              resetAndClose();
            }}
            aria-label={t('btnClose')}
            className="p-2 rounded-xl text-stone-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-100/70 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 max-h-[80vh] overflow-y-auto">
          {step === 'choice' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Guest Mode Card */}
              <div className="flex flex-col justify-between p-5 rounded-2xl bg-[var(--surface-soft)] border-2 border-amber-200 dark:border-amber-800/60">
                <div className="space-y-3">
                  <div className="flex items-center gap-2.5 text-amber-700 dark:text-amber-300">
                    <HardDrive className="w-5 h-5 shrink-0" />
                    <h3 className="font-display text-lg font-bold text-[#3D2428] dark:text-rose-50">
                      {t('guestCardTitle')}
                    </h3>
                  </div>
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    {t('guestCardSub')}
                  </p>
                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    {t('guestCardNote')}
                  </p>
                </div>

                <div className="mt-5">
                  {confirmGuestReset ? (
                    <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 space-y-2.5">
                      <p className="text-xs text-amber-900 dark:text-amber-200 font-medium">
                        {t('confirmNewGuestOverwrite')}
                      </p>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleGuestClick}
                          className="q-btn flex-1 py-2 px-3 rounded-xl bg-amber-500 text-white text-xs font-bold shadow-[0_3px_0_#B45309] hover:bg-amber-600 whitespace-nowrap"
                        >
                          {t('confirmYes')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmGuestReset(false)}
                          className="py-2 px-3 rounded-xl bg-[var(--surface-card)] border border-stone-200 dark:border-stone-700 text-stone-700 dark:text-stone-200 text-xs font-bold hover:bg-stone-50 dark:hover:bg-white/10 whitespace-nowrap"
                        >
                          {t('confirmCancel')}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGuestClick}
                      className="q-btn w-full py-3 px-4 rounded-2xl bg-amber-400 text-[#3D2428] font-bold text-sm shadow-[0_4px_0_#D97706] hover:bg-amber-300 whitespace-nowrap"
                    >
                      {t('guestBtnStart')}
                    </button>
                  )}
                </div>
              </div>

              {/* Account Registration Card (Temporarily Locked) */}
              <div className="relative flex flex-col justify-between p-5 rounded-2xl bg-rose-50/60 dark:bg-rose-950/35 border-2 border-rose-300 dark:border-rose-800/70 overflow-hidden">
                <div className={`space-y-3 ${FEATURE_LOCKS.register ? 'opacity-55 pointer-events-none select-none' : ''}`}>
                  <div className="flex items-center gap-2.5 text-rose-600 dark:text-rose-400">
                    <Cloud className="w-5 h-5 shrink-0" />
                    <h3 className="font-display text-lg font-bold text-[#3D2428] dark:text-rose-50">
                      {t('accountCardTitle')}
                    </h3>
                  </div>
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {t('accountCardSub')}
                  </p>
                  <p className="text-sm text-stone-600 dark:text-stone-300 leading-relaxed">
                    {t('accountCardNote')}
                  </p>
                </div>

                <div className={`mt-5 space-y-2.5 ${FEATURE_LOCKS.register ? 'opacity-55 pointer-events-none select-none' : ''}`}>
                  <button
                    type="button"
                    disabled={FEATURE_LOCKS.register}
                    aria-disabled={FEATURE_LOCKS.register}
                    tabIndex={FEATURE_LOCKS.register ? -1 : undefined}
                    onClick={() => {
                      if (FEATURE_LOCKS.register) return;
                      audioEngine.playClick();
                      setStep('register');
                    }}
                    className="w-full py-3 px-4 rounded-2xl bg-rose-500 text-white font-bold text-sm shadow-[0_4px_0_#BE123C] flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>{t('accountCardTitle')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={FEATURE_LOCKS.register}
                    aria-disabled={FEATURE_LOCKS.register}
                    tabIndex={FEATURE_LOCKS.register ? -1 : undefined}
                    onClick={() => void handleGoogleClick()}
                    className="w-full py-2.5 px-4 rounded-2xl bg-[var(--surface-card)] border-2 border-rose-200 dark:border-rose-800 text-[#3D2428] dark:text-rose-50 font-bold text-xs flex items-center justify-center gap-2 whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
                    <span>{t('btnGoogleContinue')}</span>
                  </button>
                </div>

                {FEATURE_LOCKS.register && <ChainLockOverlay label={t('accountCardTitle')} />}
              </div>
            </div>
          )}

          {step === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              {errorMsg && (
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 leading-relaxed">
                  {errorMsg}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="reg-nickname"
                    className="block text-sm font-bold text-[#3D2428] dark:text-rose-50 mb-1.5"
                  >
                    {t('regNicknameLabel')}
                  </label>
                  <input
                    id="reg-nickname"
                    type="text"
                    maxLength={24}
                    required
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder={t('regNicknamePlaceholder')}
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-input)] text-[#3D2428] dark:text-rose-50 border border-rose-200 dark:border-rose-800/70 focus:outline-none focus:ring-2 focus:ring-rose-400 text-sm placeholder:text-stone-400 dark:placeholder:text-stone-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-sm font-bold text-[#3D2428] dark:text-rose-50 mb-1.5"
                  >
                    {t('regEmailLabel')}
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('regEmailPlaceholder')}
                    className="w-full px-4 py-2.5 rounded-xl bg-[var(--surface-input)] text-[#3D2428] dark:text-rose-50 border border-rose-200 dark:border-rose-800/70 focus:outline-none focus:ring-2 focus:ring-rose-400 text-sm placeholder:text-stone-400 dark:placeholder:text-stone-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-sm font-bold text-[#3D2428] dark:text-rose-50 mb-1.5"
                  >
                    {t('regPasswordLabel')}
                  </label>
                  <div className="relative">
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      minLength={6}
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

                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="block text-sm font-bold text-[#3D2428] dark:text-rose-50 mb-1.5"
                  >
                    {t('regConfirmPasswordLabel')}
                  </label>
                  <div className="relative">
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      minLength={6}
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t('regConfirmPasswordPlaceholder')}
                      className="w-full pl-4 pr-11 py-2.5 rounded-xl bg-[var(--surface-input)] text-[#3D2428] dark:text-rose-50 border border-rose-200 dark:border-rose-800/70 focus:outline-none focus:ring-2 focus:ring-rose-400 text-sm placeholder:text-stone-400 dark:placeholder:text-stone-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword ? t('toggleHidePassword') : t('toggleShowPassword')
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-stone-500 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:bg-rose-50 dark:hover:bg-white/10 transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <p className="text-xs text-amber-800 dark:text-amber-200 bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 rounded-xl px-3.5 py-2 leading-relaxed">
                {t('regPasswordNote')}
              </p>

              <div>
                <label
                  htmlFor="reg-captcha"
                  className="block text-sm font-bold text-[#3D2428] dark:text-rose-50 mb-1.5"
                >
                  {t('regCaptchaLabel')}
                </label>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <input
                    id="reg-captcha"
                    type="text"
                    maxLength={5}
                    required
                    value={captchaInput}
                    onChange={(e) => setCaptchaInput(e.target.value.toUpperCase())}
                    placeholder={t('regCaptchaPlaceholder')}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-[var(--surface-input)] text-[#3D2428] dark:text-rose-50 border border-rose-200 dark:border-rose-800/70 focus:outline-none focus:ring-2 focus:ring-rose-400 text-sm font-mono-num uppercase tracking-widest placeholder:text-stone-400 dark:placeholder:text-stone-500"
                  />
                  <CaptchaBox
                    code={captchaCode}
                    refreshLabel={t('regCaptchaRefresh')}
                    onRefresh={refreshCaptcha}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="q-btn w-full py-3 px-4 rounded-2xl bg-rose-500 text-white font-bold text-sm shadow-[0_4px_0_#BE123C] hover:bg-rose-600 disabled:opacity-60 whitespace-nowrap"
              >
                {t('regBtnSubmit')}
              </button>

              <div className="relative py-1 flex items-center justify-center">
                <div className="border-t border-rose-100 dark:border-rose-900/50 w-full" />
                <span className="px-3 bg-[var(--surface-card)] text-xs text-stone-400 whitespace-nowrap">
                  {t('orDivider')}
                </span>
                <div className="border-t border-rose-100 dark:border-rose-900/50 w-full" />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleClick}
                className="q-btn w-full py-2.5 px-4 rounded-2xl bg-[var(--surface-soft)] border-2 border-rose-200 dark:border-rose-800 text-[#3D2428] dark:text-rose-50 font-bold text-sm hover:bg-rose-50 dark:hover:bg-white/10 flex items-center justify-center gap-2 disabled:opacity-60 whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4 text-rose-500 dark:text-rose-400" />
                <span>{t('btnGoogleContinue')}</span>
              </button>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep('choice');
                    setErrorMsg(null);
                  }}
                  className="text-stone-500 dark:text-stone-400 hover:text-[#3D2428] dark:hover:text-white font-medium"
                >
                  {t('btnClose')}
                </button>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={onSwitchToLogin}
                    className="text-rose-600 dark:text-rose-400 hover:underline font-bold"
                  >
                    {t('authSwitchToLogin')}
                  </button>
                  <span className="text-stone-300 dark:text-stone-600" aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={onSwitchToForgotPassword}
                    className="text-stone-600 dark:text-stone-300 hover:text-rose-600 dark:hover:text-rose-300 hover:underline font-bold"
                  >
                    {t('forgotPasswordLink')}
                  </button>
                </div>
              </div>
            </form>
          )}

          {step === 'verify' && (
            <div className="space-y-5 text-center py-2">
              <div className="w-16 h-16 rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 border-2 border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-300 flex items-center justify-center mx-auto">
                <MailCheck className="w-8 h-8" />
              </div>

              <div className="space-y-1.5">
                <p className="text-sm text-stone-600 dark:text-stone-300">{t('verifyEmailDesc')}</p>
                <p className="font-mono-num text-base font-bold text-[#3D2428] dark:text-rose-50">{email}</p>
              </div>

              {errorMsg && (
                <div className="p-3 rounded-2xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200">
                  {errorMsg}
                </div>
              )}
              {infoMsg && (
                <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-200 font-medium">
                  {infoMsg}
                </div>
              )}

              <div className="space-y-2.5 max-w-sm mx-auto">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    audioEngine.playClick();
                    setSubmitting(true);
                    setErrorMsg(null);
                    const ok = await onCheckEmailVerified();
                    setSubmitting(false);
                    if (ok) {
                      audioEngine.playSuccess();
                      resetAndClose();
                    } else {
                      setErrorMsg(t('verifyEmailNotYet'));
                    }
                  }}
                  className="q-btn w-full py-3 px-4 rounded-2xl bg-emerald-500 text-white font-bold text-sm shadow-[0_4px_0_#047857] hover:bg-emerald-600"
                >
                  {t('verifyEmailCheckBtn')}
                </button>

                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    audioEngine.playClick();
                    setSubmitting(true);
                    setErrorMsg(null);
                    setInfoMsg(null);
                    const err = await onResendVerification();
                    setSubmitting(false);
                    if (err) {
                      setErrorMsg(err);
                    } else {
                      setInfoMsg(t('verifyEmailResent'));
                    }
                  }}
                  className="q-btn w-full py-2.5 px-4 rounded-2xl bg-[var(--surface-soft)] border-2 border-rose-200 dark:border-rose-800 text-[#3D2428] dark:text-rose-50 font-bold text-xs hover:bg-rose-50 dark:hover:bg-white/10"
                >
                  {t('verifyEmailResendBtn')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playClick();
                    setStep('choice');
                    onSkipVerificationToLobby();
                  }}
                  className="text-xs text-stone-500 dark:text-stone-400 hover:text-rose-600 dark:hover:text-rose-300 underline pt-1"
                >
                  {t('verifyEmailSkipBtn')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
