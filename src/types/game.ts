export type AppLanguage = 'zh-TW' | 'en';
export type FontSizeOption = 'sm' | 'md' | 'lg';
export type ThemeMode = 'dark' | 'midnight' | 'light';
export type AccountMode = 'guest' | 'cloud';
export type AppScreen = 'title' | 'lobby';

export type TowerId = 'macrophage' | 'bcell' | 'platelet' | 'tcell' | 'neutrophil';
export type TowerRarity = 'Rare' | 'Epic' | 'Legendary' | 'Mythic';
export type TraitId = 'none' | 'atk_15' | 'hp_20' | 'spd_12' | 'regen_5' | 'crit_18';
export type StatKey = 'atk' | 'hp' | 'range' | 'spa';
export type StatGrade = 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS';

export interface TowerStatMods {
  atk: number;
  hp: number;
  range: number;
  spa: number;
}

export interface TowerInstance {
  instanceId: string;
  towerId: TowerId;
  level: number;
  xp: number;
  evolveTier: number;
  trait: TraitId;
  statMods: TowerStatMods;
  obtainedAt: number;
}

export interface InventoryMap {
  atpCoins: number;
  nucleusShard: number;
  antibodyEssence: number;
  geneSerum: number;
  telomerase: number;
  advTelomerase: number;
}

export interface GameSettings {
  language: AppLanguage;
  fontSize: FontSizeOption;
  theme: ThemeMode;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
}

export interface PlayerProgress {
  nickname: string;
  accountMode: AccountMode;
  uid: string | null;
  unlockedChapter: number;
  unlockedStage: number;
  clearedStages: string[];
  bestEndlessWave: number;
  bestEndlessScore: number;
  totalClears: number;
  towerInstances: TowerInstance[];
  /** Ordered 1 to 5 instanceIds; index 0 is the Team Leader */
  teamSquad: string[];
  inventory: InventoryMap;
  settings: GameSettings;
}

export interface LeaderboardEntry {
  uid: string;
  nickname: string;
  bestWave: number;
  bestScore: number;
  highestChapter: string;
  updatedAtLabel: string;
}

export interface StageDefinition {
  code: string;
  chapter: number;
  stage: number;
  titleZh: string;
  titleEn: string;
  bossZh: string;
  bossEn: string;
  waves: number;
}

export interface ChapterDefinition {
  id: number;
  titleZh: string;
  titleEn: string;
  organZh: string;
  organEn: string;
  descZh: string;
  descEn: string;
  newEnemyZh: string;
  newEnemyEn: string;
  stages: StageDefinition[];
}

export interface CellTowerInfo {
  id: TowerId;
  rarity: TowerRarity;
  nameZh: string;
  nameEn: string;
  zoneZh: string;
  zoneEn: string;
  roleZh: string;
  roleEn: string;
  quoteZh: string;
  quoteEn: string;
  baseHp: number;
  baseAtk: number;
  baseRange: number;
  baseSpa: number;
  imageSrc: string;
}

export interface DungeonDefinition {
  id: string;
  titleZh: string;
  titleEn: string;
  descZh: string;
  descEn: string;
  rewardKey: keyof InventoryMap;
  rewardAmount: number;
  atpBonus: number;
}

export interface ChallengeDefinition {
  id: string;
  titleZh: string;
  titleEn: string;
  ruleZh: string;
  ruleEn: string;
  rewardSerum: number;
  rewardShard: number;
}

export interface GachaPullResult {
  instance: TowerInstance;
  towerId: TowerId;
  rarity: TowerRarity;
  nameZh: string;
  nameEn: string;
}

export type BattleMode = 'story' | 'endless' | 'dungeon' | 'challenge';

export interface BattleConfig {
  mode: BattleMode;
  titleZh: string;
  titleEn: string;
  subtitleZh: string;
  subtitleEn: string;
  chapterId: number;
  totalWaves: number;
  startingAtp: number;
  coreHp: number;
  stage?: StageDefinition;
  dungeon?: DungeonDefinition;
  challenge?: ChallengeDefinition;
}

export interface BattleOutcome {
  victory: boolean;
  wavesCleared: number;
  kills: number;
  score: number;
  coreHpLeft: number;
  unitXpEarned: Record<string, number>;
}

