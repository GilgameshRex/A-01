import type { BattleConfig, TowerId } from '../types/game';

export interface Point2D {
  x: number;
  y: number;
}

export interface ChapterMapLayout {
  chapterId: number;
  vesselWidth: number;
  organTintLight: string;
  organTintDark: string;
  organAccentLight: string;
  organAccentDark: string;
  vesselColor: string;
  vesselInnerGlow: string;
  vesselWallColor: string;
  lanes: Point2D[][];
}

export type EnemyKind = 'coccus' | 'spore' | 'spitter' | 'armored' | 'boss';

export interface EnemyArchetype {
  kind: EnemyKind;
  nameZh: string;
  nameEn: string;
  baseHp: number;
  speed: number;
  atk: number;
  attackRange: number;
  ranged: boolean;
  coreDamage: number;
  atpReward: number;
  xpReward: number;
  scoreReward: number;
  radius: number;
  color: string;
  accentColor: string;
}

export interface WaveSpawnEntry {
  kind: EnemyKind;
  count: number;
  intervalSec: number;
  hpScale: number;
  atkScale: number;
}

/** Deeper 43:30 arena proportion so maps never feel squished or flat */
export const ARENA_WIDTH = 860;
export const ARENA_HEIGHT = 600;

/** No redeploy cooldown — placement limits come from Rarity (Rare 5 / Epic 4 / Legendary 3 / Mythic 2) */
export const TOWER_DEPLOY_META: Record<
  TowerId,
  {
    zone: 'vessel' | 'tissue';
    cost: number;
    blockCap: number;
  }
> = {
  macrophage: { zone: 'vessel', cost: 70, blockCap: 3 },
  platelet: { zone: 'tissue', cost: 60, blockCap: 0 },
  neutrophil: { zone: 'vessel', cost: 95, blockCap: 2 },
  bcell: { zone: 'tissue', cost: 120, blockCap: 0 },
  tcell: { zone: 'vessel', cost: 150, blockCap: 2 },
};

export const CHAPTER_MAPS: Record<number, ChapterMapLayout> = {
  1: {
    chapterId: 1,
    vesselWidth: 74,
    organTintLight: '#FFF0EE',
    organTintDark: '#23151C',
    organAccentLight: 'rgba(225, 29, 72, 0.055)',
    organAccentDark: 'rgba(253, 164, 175, 0.05)',
    vesselColor: '#C83E5B',
    vesselInnerGlow: '#E15A75',
    vesselWallColor: '#F69EB0',
    lanes: [
      [
        { x: 42, y: 120 },
        { x: 250, y: 120 },
        { x: 295, y: 270 },
        { x: 185, y: 455 },
        { x: 470, y: 455 },
        { x: 520, y: 205 },
        { x: 695, y: 205 },
        { x: 755, y: 370 },
        { x: 820, y: 370 },
      ],
    ],
  },
  2: {
    chapterId: 2,
    vesselWidth: 72,
    organTintLight: '#ECF6FB',
    organTintDark: '#131E29',
    organAccentLight: 'rgba(14, 165, 233, 0.06)',
    organAccentDark: 'rgba(125, 211, 252, 0.05)',
    vesselColor: '#B83B5E',
    vesselInnerGlow: '#D95376',
    vesselWallColor: '#ED98B2',
    lanes: [
      [
        { x: 42, y: 470 },
        { x: 230, y: 470 },
        { x: 275, y: 155 },
        { x: 505, y: 155 },
        { x: 550, y: 430 },
        { x: 720, y: 430 },
        { x: 775, y: 245 },
        { x: 820, y: 245 },
      ],
    ],
  },
  3: {
    chapterId: 3,
    vesselWidth: 68,
    organTintLight: '#FDF0F6',
    organTintDark: '#211524',
    organAccentLight: 'rgba(217, 70, 239, 0.05)',
    organAccentDark: 'rgba(240, 171, 252, 0.05)',
    vesselColor: '#BA375C',
    vesselInnerGlow: '#DE547A',
    vesselWallColor: '#F39CB7',
    lanes: [
      [
        { x: 42, y: 125 },
        { x: 275, y: 125 },
        { x: 430, y: 295 },
        { x: 645, y: 295 },
        { x: 820, y: 295 },
      ],
      [
        { x: 42, y: 475 },
        { x: 275, y: 475 },
        { x: 430, y: 295 },
        { x: 645, y: 295 },
        { x: 820, y: 295 },
      ],
    ],
  },
  4: {
    chapterId: 4,
    vesselWidth: 68,
    organTintLight: '#F7F1E6',
    organTintDark: '#201A15',
    organAccentLight: 'rgba(217, 119, 6, 0.055)',
    organAccentDark: 'rgba(252, 211, 77, 0.045)',
    vesselColor: '#AA3453',
    vesselInnerGlow: '#CF4E6E',
    vesselWallColor: '#E78CA4',
    lanes: [
      [
        { x: 42, y: 115 },
        { x: 185, y: 115 },
        { x: 185, y: 485 },
        { x: 385, y: 485 },
        { x: 385, y: 125 },
        { x: 585, y: 125 },
        { x: 585, y: 460 },
        { x: 745, y: 460 },
        { x: 745, y: 290 },
        { x: 820, y: 290 },
      ],
    ],
  },
  5: {
    chapterId: 5,
    vesselWidth: 70,
    organTintLight: '#FFEAEF',
    organTintDark: '#27121A',
    organAccentLight: 'rgba(244, 63, 94, 0.06)',
    organAccentDark: 'rgba(251, 113, 133, 0.05)',
    vesselColor: '#A62349',
    vesselInnerGlow: '#CE3B65',
    vesselWallColor: '#FB7185',
    lanes: [
      [
        { x: 42, y: 120 },
        { x: 245, y: 120 },
        { x: 335, y: 230 },
        { x: 525, y: 230 },
        { x: 645, y: 300 },
        { x: 820, y: 300 },
      ],
      [
        { x: 42, y: 480 },
        { x: 245, y: 480 },
        { x: 335, y: 370 },
        { x: 525, y: 370 },
        { x: 645, y: 300 },
        { x: 820, y: 300 },
      ],
    ],
  },
};

/** Balanced low-number enemy archetypes (first enemy starts at HP 5) */
export const ENEMY_ARCHETYPES: Record<EnemyKind, EnemyArchetype> = {
  coccus: {
    kind: 'coccus',
    nameZh: '圓滾球菌',
    nameEn: 'Round Coccus',
    baseHp: 5,
    speed: 46,
    atk: 1,
    attackRange: 30,
    ranged: false,
    coreDamage: 1,
    atpReward: 9,
    xpReward: 10,
    scoreReward: 30,
    radius: 15,
    color: '#A3E635',
    accentColor: '#4D7C0F',
  },
  spore: {
    kind: 'spore',
    nameZh: '速跑芽孢',
    nameEn: 'Swift Spore',
    baseHp: 4,
    speed: 74,
    atk: 1,
    attackRange: 28,
    ranged: false,
    coreDamage: 1,
    atpReward: 8,
    xpReward: 10,
    scoreReward: 40,
    radius: 13,
    color: '#FBBF24',
    accentColor: '#B45309',
  },
  spitter: {
    kind: 'spitter',
    nameZh: '飛沫射手',
    nameEn: 'Droplet Spitter',
    baseHp: 8,
    speed: 40,
    atk: 2,
    attackRange: 165,
    ranged: true,
    coreDamage: 2,
    atpReward: 14,
    xpReward: 16,
    scoreReward: 65,
    radius: 16,
    color: '#C084FC',
    accentColor: '#6B21A8',
  },
  armored: {
    kind: 'armored',
    nameZh: '鐵甲芽孢',
    nameEn: 'Armored Bacillus',
    baseHp: 16,
    speed: 30,
    atk: 3,
    attackRange: 34,
    ranged: false,
    coreDamage: 2,
    atpReward: 18,
    xpReward: 24,
    scoreReward: 100,
    radius: 19,
    color: '#60A5FA',
    accentColor: '#1E3A8A',
  },
  boss: {
    kind: 'boss',
    nameZh: '變異冠狀 Boss',
    nameEn: 'Mutant Crown Boss',
    baseHp: 42,
    speed: 23,
    atk: 4,
    attackRange: 160,
    ranged: true,
    coreDamage: 5,
    atpReward: 60,
    xpReward: 75,
    scoreReward: 400,
    radius: 27,
    color: '#F43F5E',
    accentColor: '#881337',
  },
};

export function distToSegment(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  const projX = a.x + t * dx;
  const projY = a.y + t * dy;
  return Math.hypot(p.x - projX, p.y - projY);
}

export function isPointInVessel(
  point: Point2D,
  layout: ChapterMapLayout,
  roadStartX?: number,
): boolean {
  const halfW = layout.vesselWidth * 0.5;
  for (const lane of layout.lanes) {
    if (roadStartX !== undefined && roadStartX < lane[0].x) {
      if (distToSegment(point, { x: roadStartX, y: lane[0].y }, lane[0]) <= halfW) {
        return true;
      }
    }
    for (let i = 0; i < lane.length - 1; i += 1) {
      if (distToSegment(point, lane[i], lane[i + 1]) <= halfW) {
        return true;
      }
    }
  }
  return false;
}

export function buildWaveEntries(config: BattleConfig, waveNum: number): WaveSpawnEntry[] {
  const ch = config.chapterId;
  const stageNum = config.stage?.stage ?? 1;
  const isBossRush = config.challenge?.id === 'crown_boss_rush';

  // Smooth progressive difficulty scaling starting at 1.0x (1-1 Wave 1 first enemy = HP 5)
  const difficulty =
    config.mode === 'endless'
      ? 1.0 + (waveNum - 1) * 0.28
      : 1.0 + (ch - 1) * 0.85 + (stageNum - 1) * 0.16 + (waveNum - 1) * 0.12;

  const hpScale = difficulty;
  const atkScale =
    config.mode === 'endless'
      ? 1.0 + (waveNum - 1) * 0.14
      : 1.0 + (ch - 1) * 0.45 + (stageNum - 1) * 0.08 + (waveNum - 1) * 0.06;

  if (isBossRush) {
    return [
      { kind: 'coccus', count: 3 + waveNum, intervalSec: 1.1, hpScale, atkScale },
      { kind: 'boss', count: 1, intervalSec: 2.2, hpScale: hpScale * (0.9 + waveNum * 0.14), atkScale },
    ];
  }

  const isFinalWave = config.mode !== 'endless' && waveNum === config.totalWaves;
  const isEndlessBossWave = config.mode === 'endless' && waveNum % 5 === 0;

  // Gentle onboarding on Ch 1-1 Wave 1 & 2: exact HP 5 Coccus on Wave 1
  if (config.mode === 'story' && ch === 1 && stageNum === 1 && waveNum <= 2) {
    return [
      {
        kind: 'coccus',
        count: 2 + waveNum,
        intervalSec: 1.85,
        hpScale: waveNum === 1 ? 1.0 : 1.15,
        atkScale: 1.0,
      },
    ];
  }

  const entries: WaveSpawnEntry[] = [
    {
      kind: 'coccus',
      count: 3 + Math.min(7, Math.floor(waveNum * 0.65)),
      intervalSec: Math.max(0.8, 1.45 - waveNum * 0.035),
      hpScale,
      atkScale,
    },
  ];

  if (waveNum >= 2) {
    entries.push({
      kind: 'spore',
      count: 2 + Math.floor(waveNum * 0.45),
      intervalSec: 1.1,
      hpScale,
      atkScale,
    });
  }

  if (ch >= 2 || waveNum >= 4 || config.challenge?.id === 'toxin_storm') {
    entries.push({
      kind: 'spitter',
      count: 1 + Math.floor(waveNum / 3),
      intervalSec: 1.85,
      hpScale,
      atkScale,
    });
  }

  if (ch >= 3 || waveNum >= 5) {
    entries.push({
      kind: 'armored',
      count: 1 + Math.floor(waveNum / 4),
      intervalSec: 2.25,
      hpScale,
      atkScale,
    });
  }

  if (isFinalWave || isEndlessBossWave) {
    entries.push({
      kind: 'boss',
      count: 1,
      intervalSec: 2.5,
      hpScale: hpScale * 1.12,
      atkScale: atkScale * 1.08,
    });
  }

  return entries;
}
