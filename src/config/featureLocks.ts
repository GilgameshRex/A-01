/**
 * Centralized flags for temporarily locked features.
 * Flip a flag to `false` to re-enable the feature across UI and handlers.
 */
export const FEATURE_LOCKS = {
  continueGame: true,
  register: true,
  leaderboard: true,
} as const;
