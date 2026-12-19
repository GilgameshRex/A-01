import { useCallback, useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { BattleStage } from './components/BattleStage';
import { GameLobby, type LobbyModalKind } from './components/GameLobby';
import { LobbyExtraModals } from './components/LobbyExtraModals';
import { LobbyGrowthModals } from './components/LobbyGrowthModals';
import { LobbyModeModals } from './components/LobbyModeModals';
import { LoginModal } from './components/LoginModal';
import { NewGameModal } from './components/NewGameModal';
import { SettingsModal } from './components/SettingsModal';
import { TitleScreen } from './components/TitleScreen';
import {
  CELL_TOWERS,
  rollGachaTower,
  rollWeightedStatMod,
  rollWeightedTrait,
} from './data/chapters';
import { TRANSLATIONS } from './data/i18n';
import { FEATURE_LOCKS } from './config/featureLocks';
import { auth, googleProvider } from './firebase';
import {
  MAX_TOWER_SLOTS,
  applyTowerCombatXp,
  clearGuestSave,
  createDefaultGuestSave,
  createTowerInstance,
  deleteCloudPlayerData,
  loadGuestSave,
  loadLocalSettings,
  loadOrCreateCloudSave,
  sanitizeNickname,
  saveGuestSave,
  saveLocalSettings,
  submitEndlessLeaderboard,
  syncCloudProgress,
  syncCloudSettings,
  syncCloudSquadAndUpgrades,
  syncLeaderboardNickname,
} from './services/saveService';
import type {
  AppScreen,
  BattleConfig,
  BattleOutcome,
  ChallengeDefinition,
  DungeonDefinition,
  GachaPullResult,
  GameSettings,
  PlayerProgress,
  StageDefinition,
  StatKey,
  TowerInstance,
  TraitId,
} from './types/game';
import { audioEngine } from './utils/audio';

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('title');
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [progress, setProgress] = useState<PlayerProgress | null>(() => loadGuestSave());
  const [settings, setSettings] = useState<GameSettings>(() => loadLocalSettings());

  const [newGameOpen, setNewGameOpen] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginInitialView, setLoginInitialView] = useState<'login' | 'forgot'>('login');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsFocusSection, setSettingsFocusSection] = useState<'general' | 'profile'>('general');
  const [lobbyModal, setLobbyModal] = useState<LobbyModalKind>(null);
  const [activeBattle, setActiveBattle] = useState<{
    config: BattleConfig;
    runKey: number;
  } | null>(null);

  const t = useCallback(
    (key: string): string => {
      return TRANSLATIONS[settings.language][key] ?? key;
    },
    [settings.language],
  );

  useEffect(() => {
    document.documentElement.dataset.fontSize = settings.fontSize;
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.lang = settings.language === 'zh-TW' ? 'zh-Hant' : 'en';
    audioEngine.updateSettings(settings);
    saveLocalSettings(settings);
  }, [settings]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        try {
          const guestSeed = loadGuestSave();
          const cloudSave = await loadOrCreateCloudSave(
            user.uid,
            user.displayName || user.email?.split('@')[0] || '免疫指揮官',
            guestSeed,
          );
          setProgress(cloudSave);
          setSettings(cloudSave.settings);
        } catch (err) {
          console.error('Failed to load cloud save:', err);
        }
      } else {
        const localGuest = loadGuestSave();
        setProgress(localGuest);
        if (localGuest) {
          setSettings(localGuest.settings);
        }
      }
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'auth/operation-not-allowed') return t('authProviderDisabledHint');
    if (code === 'auth/invalid-email') return t('authErrInvalidEmail');
    if (code === 'auth/weak-password') return t('authErrWeakPassword');
    if (code === 'auth/email-already-in-use') return t('authErrEmailInUse');
    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found'
    ) {
      return t('authErrWrongCreds');
    }
    if (code === 'auth/popup-blocked' || code === 'auth/popup-closed-by-user') {
      return t('authErrPopupBlocked');
    }
    return err instanceof Error ? err.message : 'Authentication error';
  };

  const handleStartGuest = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    const freshGuest = createDefaultGuestSave(settings);
    saveGuestSave(freshGuest);
    setProgress(freshGuest);
    setNewGameOpen(false);
    setLobbyModal(null);
    setScreen('lobby');
  };

  const handleRegisterEmail = async (
    nickname: string,
    email: string,
    password: string,
  ): Promise<string | null> => {
    if (FEATURE_LOCKS.register) return null;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName: nickname });
      try {
        await sendEmailVerification(cred.user);
      } catch {
        // Non-fatal if verification email dispatch is throttled
      }
      const cloudSave = await loadOrCreateCloudSave(cred.user.uid, nickname, {
        ...createDefaultGuestSave(settings),
        nickname,
      });
      setProgress(cloudSave);
      setSettings(cloudSave.settings);
      return null;
    } catch (err) {
      return mapAuthError(err);
    }
  };

  const handleCheckEmailVerified = async (): Promise<boolean> => {
    if (!auth.currentUser) return false;
    await auth.currentUser.reload();
    if (auth.currentUser.emailVerified) {
      setNewGameOpen(false);
      setLobbyModal(null);
      setScreen('lobby');
      return true;
    }
    return false;
  };

  const handleResendVerification = async (): Promise<string | null> => {
    if (!auth.currentUser) return null;
    try {
      await sendEmailVerification(auth.currentUser);
      return null;
    } catch (err) {
      return mapAuthError(err);
    }
  };

  const handleSendPasswordReset = async (email: string): Promise<string | null> => {
    try {
      await sendPasswordResetEmail(auth, email);
      return null;
    } catch (err) {
      return mapAuthError(err);
    }
  };

  const handleLoginEmail = async (email: string, password: string): Promise<string | null> => {
    if (FEATURE_LOCKS.continueGame) return null;
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const cloudSave = await loadOrCreateCloudSave(
        cred.user.uid,
        cred.user.displayName || email.split('@')[0] || '免疫指揮官',
      );
      setProgress(cloudSave);
      setSettings(cloudSave.settings);
      setLoginOpen(false);
      setLobbyModal(null);
      setScreen('lobby');
      return null;
    } catch (err) {
      return mapAuthError(err);
    }
  };

  const handleGoogleAuth = async (): Promise<string | null> => {
    if (FEATURE_LOCKS.register && FEATURE_LOCKS.continueGame) return null;
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const guestSeed = loadGuestSave();
      const cloudSave = await loadOrCreateCloudSave(
        cred.user.uid,
        cred.user.displayName || cred.user.email?.split('@')[0] || '免疫指揮官',
        guestSeed,
      );
      setProgress(cloudSave);
      setSettings(cloudSave.settings);
      setNewGameOpen(false);
      setLoginOpen(false);
      setLobbyModal(null);
      setScreen('lobby');
      return null;
    } catch (err) {
      return mapAuthError(err);
    }
  };

  const handleResumeCurrent = () => {
    const active = progress ?? loadGuestSave();
    if (active) {
      setProgress(active);
      setLoginOpen(false);
      setLobbyModal(null);
      setScreen('lobby');
    }
  };

  const handleUpdateSettings = (nextSettings: GameSettings) => {
    setSettings(nextSettings);
    if (progress) {
      const updated = { ...progress, settings: nextSettings };
      setProgress(updated);
      if (updated.accountMode === 'guest') {
        saveGuestSave(updated);
      } else if (updated.uid) {
        void syncCloudSettings(updated.uid, updated.nickname, nextSettings);
      }
    }
  };

  const handleUpdateNickname = async (rawName: string): Promise<string | null> => {
    const trimmed = rawName.trim();
    if (trimmed.length === 0 || trimmed.length > 24) {
      return t('profileNicknameErr');
    }
    const cleanName = sanitizeNickname(trimmed);
    if (!progress) return null;

    const updated: PlayerProgress = { ...progress, nickname: cleanName };
    try {
      if (updated.accountMode === 'cloud' && updated.uid && auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: cleanName });
        await syncCloudSettings(updated.uid, cleanName, updated.settings);
        await syncLeaderboardNickname(updated.uid, cleanName);
      } else {
        saveGuestSave(updated);
      }
      setProgress(updated);
      return null;
    } catch (err) {
      return mapAuthError(err);
    }
  };

  const handleDeleteAccount = async (password?: string): Promise<string | null> => {
    if (!progress) return null;

    if (progress.accountMode === 'guest' || !auth.currentUser) {
      clearGuestSave();
      setProgress(null);
      setActiveBattle(null);
      setLobbyModal(null);
      setSettingsOpen(false);
      setScreen('title');
      return null;
    }

    const user = auth.currentUser;
    const hasPasswordProvider = user.providerData.some((p) => p.providerId === 'password');
    const hasGoogleProvider = user.providerData.some((p) => p.providerId === 'google.com');
    const lastSignInMs = user.metadata.lastSignInTime
      ? Date.parse(user.metadata.lastSignInTime)
      : 0;
    const isStaleSession = !lastSignInMs || Date.now() - lastSignInMs > 60_000;

    try {
      // Re-authenticate before deleting Firestore documents so failed auth never leaves orphaned saves
      if (hasPasswordProvider && user.email) {
        if (!password) {
          return t('deleteAccountErrReauth');
        }
        const cred = EmailAuthProvider.credential(user.email, password);
        await reauthenticateWithCredential(user, cred);
      } else if (hasGoogleProvider && isStaleSession) {
        await reauthenticateWithPopup(user, googleProvider);
      }

      await deleteCloudPlayerData(user.uid);

      try {
        await deleteUser(user);
      } catch (delErr) {
        const code = (delErr as { code?: string })?.code ?? '';
        if (code === 'auth/requires-recent-login' && hasGoogleProvider) {
          await reauthenticateWithPopup(user, googleProvider);
          await deleteUser(user);
        } else {
          throw delErr;
        }
      }

      clearGuestSave();
      setFirebaseUser(null);
      setProgress(null);
      setActiveBattle(null);
      setLobbyModal(null);
      setSettingsOpen(false);
      setScreen('title');
      return null;
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential'
      ) {
        return t('deleteAccountErrWrongPassword');
      }
      if (code === 'auth/requires-recent-login') {
        return t('deleteAccountErrReauth');
      }
      return mapAuthError(err);
    }
  };

  const persistProgressUpdate = async (
    updated: PlayerProgress,
    kind: 'campaign' | 'squad',
  ) => {
    setProgress(updated);
    if (updated.accountMode === 'guest') {
      saveGuestSave(updated);
    } else if (updated.uid) {
      if (kind === 'campaign') {
        await syncCloudProgress(updated);
      } else {
        await syncCloudSquadAndUpgrades(updated);
      }
    }
  };

  const handleSimulateStageClear = async (
    stage: StageDefinition,
    nextInstances?: TowerInstance[],
  ) => {
    if (!progress) return;
    const clearedSet = new Set(progress.clearedStages);
    clearedSet.add(stage.code);

    let nextChapter = progress.unlockedChapter;
    let nextStage = progress.unlockedStage;
    if (
      stage.chapter > progress.unlockedChapter ||
      (stage.chapter === progress.unlockedChapter && stage.stage >= progress.unlockedStage)
    ) {
      if (stage.stage < 5) {
        nextChapter = stage.chapter;
        nextStage = stage.stage + 1;
      } else if (stage.chapter < 5) {
        nextChapter = stage.chapter + 1;
        nextStage = 1;
      }
    }

    const updated: PlayerProgress = {
      ...progress,
      unlockedChapter: nextChapter,
      unlockedStage: nextStage,
      clearedStages: Array.from(clearedSet).slice(0, 25),
      totalClears: progress.totalClears + 1,
      towerInstances: nextInstances ?? progress.towerInstances,
      inventory: {
        ...progress.inventory,
        atpCoins: Math.min(999999, progress.inventory.atpCoins + 150),
        nucleusShard: Math.min(999999, progress.inventory.nucleusShard + 2),
      },
    };
    await persistProgressUpdate(updated, 'campaign');
  };

  const handleSimulateEndlessRun = async (
    wave: number,
    score: number,
    nextInstances?: TowerInstance[],
  ) => {
    if (!progress) return;
    const updated: PlayerProgress = {
      ...progress,
      bestEndlessWave: Math.max(progress.bestEndlessWave, wave),
      bestEndlessScore: Math.max(progress.bestEndlessScore, score),
      towerInstances: nextInstances ?? progress.towerInstances,
      inventory: {
        ...progress.inventory,
        atpCoins: Math.min(999999, progress.inventory.atpCoins + 200),
      },
    };
    await persistProgressUpdate(updated, 'campaign');
    if (!FEATURE_LOCKS.leaderboard && updated.accountMode === 'cloud' && updated.uid) {
      await submitEndlessLeaderboard(updated);
    }
  };

  const handleSimulateDungeon = async (
    dungeon: DungeonDefinition,
    nextInstances?: TowerInstance[],
  ) => {
    if (!progress) return;
    const updated: PlayerProgress = {
      ...progress,
      towerInstances: nextInstances ?? progress.towerInstances,
      inventory: {
        ...progress.inventory,
        atpCoins: Math.min(999999, progress.inventory.atpCoins + dungeon.atpBonus),
        [dungeon.rewardKey]: Math.min(
          999999,
          progress.inventory[dungeon.rewardKey] + dungeon.rewardAmount,
        ),
      },
    };
    await persistProgressUpdate(updated, 'campaign');
  };

  const handleSimulateChallenge = async (
    challenge: ChallengeDefinition,
    nextInstances?: TowerInstance[],
  ) => {
    if (!progress) return;
    const updated: PlayerProgress = {
      ...progress,
      towerInstances: nextInstances ?? progress.towerInstances,
      inventory: {
        ...progress.inventory,
        nucleusShard: Math.min(
          999999,
          progress.inventory.nucleusShard + challenge.rewardShard,
        ),
        geneSerum: Math.min(999999, progress.inventory.geneSerum + challenge.rewardSerum),
      },
    };
    await persistProgressUpdate(updated, 'campaign');
  };

  const handleStartBattle = (config: BattleConfig) => {
    setLobbyModal(null);
    setActiveBattle({ config, runKey: Date.now() });
  };

  const handleCommitBattleOutcome = async (outcome: BattleOutcome) => {
    if (!activeBattle || !progress) return;
    const { config } = activeBattle;
    const nextInstances = applyTowerCombatXp(
      progress.towerInstances,
      outcome.unitXpEarned ?? {},
    );
    const hasXpChange = nextInstances.some(
      (u, idx) =>
        u.level !== progress.towerInstances[idx]?.level ||
        u.xp !== progress.towerInstances[idx]?.xp,
    );

    if (config.mode === 'story' && outcome.victory && config.stage) {
      await handleSimulateStageClear(config.stage, nextInstances);
    } else if (config.mode === 'endless' && outcome.wavesCleared > 0) {
      await handleSimulateEndlessRun(outcome.wavesCleared, outcome.score, nextInstances);
    } else if (config.mode === 'dungeon' && outcome.victory && config.dungeon) {
      await handleSimulateDungeon(config.dungeon, nextInstances);
    } else if (config.mode === 'challenge' && outcome.victory && config.challenge) {
      await handleSimulateChallenge(config.challenge, nextInstances);
    } else if (hasXpChange) {
      await persistProgressUpdate(
        {
          ...progress,
          towerInstances: nextInstances,
        },
        'campaign',
      );
    }
  };

  const handleUpdateSquad = async (nextSquad: string[]) => {
    if (!progress) return;
    const updated: PlayerProgress = {
      ...progress,
      teamSquad: nextSquad,
    };
    await persistProgressUpdate(updated, 'squad');
  };

  const handleReforgeTower = async (instanceId: string): Promise<TraitId | null> => {
    if (!progress) return null;
    const target = progress.towerInstances.find((u) => u.instanceId === instanceId);
    if (!target || progress.inventory.geneSerum < 1) return null;

    const rolled = rollWeightedTrait();

    const updated: PlayerProgress = {
      ...progress,
      towerInstances: progress.towerInstances.map((u) =>
        u.instanceId === instanceId ? { ...u, trait: rolled } : u,
      ),
      inventory: {
        ...progress.inventory,
        geneSerum: progress.inventory.geneSerum - 1,
      },
    };
    await persistProgressUpdate(updated, 'squad');
    return rolled;
  };

  const handleWashAllStats = async (instanceId: string): Promise<boolean> => {
    if (!progress) return false;
    const target = progress.towerInstances.find((u) => u.instanceId === instanceId);
    if (!target || progress.inventory.telomerase < 1) return false;

    const updated: PlayerProgress = {
      ...progress,
      towerInstances: progress.towerInstances.map((u) =>
        u.instanceId === instanceId
          ? {
              ...u,
              statMods: {
                atk: rollWeightedStatMod(),
                hp: rollWeightedStatMod(),
                range: rollWeightedStatMod(),
                spa: rollWeightedStatMod(),
              },
            }
          : u,
      ),
      inventory: {
        ...progress.inventory,
        telomerase: progress.inventory.telomerase - 1,
      },
    };
    await persistProgressUpdate(updated, 'squad');
    return true;
  };

  const handleWashSingleStat = async (instanceId: string, statKey: StatKey): Promise<boolean> => {
    if (!progress) return false;
    const target = progress.towerInstances.find((u) => u.instanceId === instanceId);
    if (!target || progress.inventory.advTelomerase < 1) return false;

    const updated: PlayerProgress = {
      ...progress,
      towerInstances: progress.towerInstances.map((u) =>
        u.instanceId === instanceId
          ? {
              ...u,
              statMods: {
                ...u.statMods,
                [statKey]: rollWeightedStatMod(),
              },
            }
          : u,
      ),
      inventory: {
        ...progress.inventory,
        advTelomerase: progress.inventory.advTelomerase - 1,
      },
    };
    await persistProgressUpdate(updated, 'squad');
    return true;
  };

  const handlePullGacha = async (
    count: 1 | 10,
  ): Promise<{ ok: true; results: GachaPullResult[] } | { ok: false; reason: 'atp' | 'full' }> => {
    if (!progress) return { ok: false, reason: 'atp' };
    if (progress.towerInstances.length + count > MAX_TOWER_SLOTS) {
      return { ok: false, reason: 'full' };
    }
    const cost = count === 1 ? 100 : 900;
    if (progress.inventory.atpCoins < cost) {
      return { ok: false, reason: 'atp' };
    }

    const newInstances: TowerInstance[] = [];
    const results: GachaPullResult[] = [];
    const now = Date.now();

    for (let i = 0; i < count; i += 1) {
      const picked = rollGachaTower();
      const info = CELL_TOWERS[picked];
      const inst = createTowerInstance(picked, {
        instanceId: `unit_${picked}_${now.toString(36)}_${i}_${Math.random().toString(36).slice(2, 6)}`,
        obtainedAt: now + i,
      });
      newInstances.push(inst);
      results.push({
        instance: inst,
        towerId: picked,
        rarity: info.rarity,
        nameZh: info.nameZh,
        nameEn: info.nameEn,
      });
    }

    const updated: PlayerProgress = {
      ...progress,
      towerInstances: [...progress.towerInstances, ...newInstances],
      inventory: {
        ...progress.inventory,
        atpCoins: progress.inventory.atpCoins - cost,
      },
    };
    await persistProgressUpdate(updated, 'squad');
    return { ok: true, results };
  };

  const handleSignOut = async () => {
    if (firebaseUser) {
      await signOut(auth);
    }
    setActiveBattle(null);
    setLobbyModal(null);
    setScreen('title');
  };

  const activeProgress = progress ?? createDefaultGuestSave(settings);

  const activeModeModal =
    lobbyModal === 'story' ||
    lobbyModal === 'endless' ||
    lobbyModal === 'dungeon' ||
    lobbyModal === 'challenge'
      ? lobbyModal
      : null;

  const activeGrowthModal =
    lobbyModal === 'team' ||
    lobbyModal === 'upgrade' ||
    lobbyModal === 'reforge' ||
    lobbyModal === 'bag'
      ? lobbyModal
      : null;

  const activeExtraModal =
    lobbyModal === 'gacha' || lobbyModal === 'shop' ? lobbyModal : null;

  return (
    <>
      {!authReady ? (
        <div className="h-dvh w-screen flex items-center justify-center bg-[var(--lobby-from)] text-sm font-bold text-rose-500 dark:text-rose-300">
          Loading...
        </div>
      ) : screen === 'title' ? (
        <TitleScreen
          t={t}
          onNewGame={() => setNewGameOpen(true)}
          onContinueGame={() => {
            if (FEATURE_LOCKS.continueGame) return;
            setLoginInitialView('login');
            setLoginOpen(true);
          }}
          onOpenSettings={() => {
            setSettingsFocusSection('general');
            setSettingsOpen(true);
          }}
        />
      ) : activeBattle ? (
        <BattleStage
          key={activeBattle.runKey}
          config={activeBattle.config}
          progress={activeProgress}
          t={t}
          onExitLobby={() => setActiveBattle(null)}
          onCommitOutcome={handleCommitBattleOutcome}
          onRestartBattle={() =>
            setActiveBattle((prev) => (prev ? { ...prev, runKey: Date.now() } : null))
          }
        />
      ) : (
        <GameLobby
          progress={activeProgress}
          t={t}
          onOpenModal={(kind) => setLobbyModal(kind)}
          onOpenSettings={() => {
            setSettingsFocusSection('general');
            setSettingsOpen(true);
          }}
          onOpenProfileSettings={() => {
            setSettingsFocusSection('profile');
            setSettingsOpen(true);
          }}
          onReturnTitle={() => {
            setActiveBattle(null);
            setLobbyModal(null);
            setScreen('title');
          }}
          onSignOut={() => void handleSignOut()}
        />
      )}

      {/* Title Screen & Auth Modals */}
      <NewGameModal
        isOpen={newGameOpen}
        hasExistingGuest={Boolean(loadGuestSave())}
        t={t}
        onStartGuest={() => void handleStartGuest()}
        onRegisterEmail={handleRegisterEmail}
        onCheckEmailVerified={handleCheckEmailVerified}
        onResendVerification={handleResendVerification}
        onSkipVerificationToLobby={() => {
          setNewGameOpen(false);
          setLobbyModal(null);
          setScreen('lobby');
        }}
        onGoogleAuth={handleGoogleAuth}
        onSwitchToLogin={() => {
          setNewGameOpen(false);
          setLoginInitialView('login');
          setLoginOpen(true);
        }}
        onSwitchToForgotPassword={() => {
          setNewGameOpen(false);
          setLoginInitialView('forgot');
          setLoginOpen(true);
        }}
        onClose={() => setNewGameOpen(false)}
      />

      <LoginModal
        isOpen={loginOpen}
        initialView={loginInitialView}
        activeProgress={progress}
        hasLocalGuestSave={Boolean(loadGuestSave())}
        t={t}
        onResumeCurrent={handleResumeCurrent}
        onLoginEmail={handleLoginEmail}
        onSendPasswordReset={handleSendPasswordReset}
        onGoogleAuth={handleGoogleAuth}
        onSwitchToRegister={() => {
          if (FEATURE_LOCKS.register) return;
          setLoginOpen(false);
          setNewGameOpen(true);
        }}
        onClose={() => setLoginOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        settings={settings}
        t={t}
        onUpdate={handleUpdateSettings}
        onClose={() => setSettingsOpen(false)}
        canManageAccount={screen !== 'title' && Boolean(progress)}
        accountMode={progress?.accountMode ?? 'guest'}
        nickname={progress?.nickname ?? ''}
        requiresPasswordToDelete={Boolean(
          firebaseUser?.providerData.some((p) => p.providerId === 'password'),
        )}
        focusSection={settingsFocusSection}
        onUpdateNickname={handleUpdateNickname}
        onDeleteAccount={handleDeleteAccount}
      />

      {/* Lobby Play Mode & Growth Modals */}
      <LobbyModeModals
        activeModal={activeModeModal}
        progress={activeProgress}
        t={t}
        onClose={() => setLobbyModal(null)}
        onStartBattle={handleStartBattle}
        onRequestRegisterAccount={() => {
          setLobbyModal(null);
          setNewGameOpen(true);
        }}
      />

      <LobbyGrowthModals
        activeModal={activeGrowthModal}
        progress={activeProgress}
        t={t}
        onClose={() => setLobbyModal(null)}
        onUpdateSquad={handleUpdateSquad}
        onReforgeTower={handleReforgeTower}
        onWashAllStats={handleWashAllStats}
        onWashSingleStat={handleWashSingleStat}
      />

      <LobbyExtraModals
        activeModal={activeExtraModal}
        progress={activeProgress}
        t={t}
        onClose={() => setLobbyModal(null)}
        onPullGacha={handlePullGacha}
      />
    </>
  );
}
