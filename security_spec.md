# Security Specification: Cell Defense Online

## 1. Data Invariants
1. A `players/{playerId}` document belongs exclusively to the authenticated user whose `request.auth.uid == playerId`, and `uid` inside the document must match `request.auth.uid`.
2. `players/{playerId}` contains no raw email/phone PII fields; only game progression, preferences, and display `nickname` (1..24 chars).
3. `clearedStages` is strictly bounded to `<= 25` elements (5 chapters x 5 stages), and numeric progression/volume fields are strictly range-checked (`unlockedChapter` 1..5, `unlockedStage` 1..5, volumes 0..100).
4. `leaderboard/{entryId}` and `leaderboard_v2/{entryId}` are keyed by `entryId == request.auth.uid` so each player owns at most one leaderboard record and cannot overwrite or delete another player's ranking.
5. All `createdAt` and `updatedAt` timestamps must match `request.time`, and `uid` and `createdAt` are immutable after creation.

## 2. Dirty Dozen Adversarial Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read or write to `/players/{uid}`.
2. User A attempting `get`, `create`, `update`, or `delete` on `/players/{userB_uid}`.
3. Creating `/players/{uid}` with spoofed `uid: "other_user"`.
4. Creating `/players/{uid}` with a shadow field `isAdmin: true` or `vip: true`.
5. Updating `/players/{uid}` attempting to mutate immutable `uid` or `createdAt`.
6. Creating `/players/{uid}` with `clearedStages` exceeding 25 items (array resource attack).
7. Creating `/players/{uid}` with `nickname` longer than 24 characters or empty string.
8. Creating `/players/{uid}` with client-forged `createdAt` timestamp instead of server `request.time`.
9. Updating `/players/{uid}` with `settingsMasterVolume: 999` (out-of-bounds integer).
10. User A attempting to update or delete `/leaderboard/{userB_uid}` or `/leaderboard_v2/{userB_uid}`.
11. Creating `/leaderboard_v2/{uid}` with negative `bestScore: -500` or `bestWave: 1000000`.
12. Running an unrestricted `list` query on `/players` to enumerate other players' private saves.
