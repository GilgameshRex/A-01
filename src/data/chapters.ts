import type {
  CellTowerInfo,
  ChallengeDefinition,
  ChapterDefinition,
  DungeonDefinition,
  StatGrade,
  TowerId,
  TowerInstance,
  TowerRarity,
  TraitId,
} from '../types/game';

export const HERO_BANNER_SRC = '/src/assets/images/chibi_cell_hero_banner_1797508884350.jpg';
export const BOSS_PREVIEW_SRC = '/src/assets/images/chibi_virus_boss_1797508885851.jpg';

export const MAX_TOWER_LEVEL = 40;
export const MAX_SQUAD_SLOTS = 5;

export const RARITY_DEPLOY_LIMIT: Record<TowerRarity, number> = {
  Rare: 5,
  Epic: 4,
  Legendary: 3,
  Mythic: 2,
};

export function xpRequiredForNextLevel(level: number): number {
  if (level >= MAX_TOWER_LEVEL) return 0;
  return Math.round(45 + (level - 1) * 28 + Math.pow(level - 1, 1.35) * 6);
}

export function getLevelMultiplier(level: number): number {
  const safeLv = Math.min(MAX_TOWER_LEVEL, Math.max(1, level));
  return 1 + (safeLv - 1) * 0.04;
}

/** Convert internal pixel range (860x600 arena) into compact RPG Range display units (e.g. 84px -> "6") */
export function formatRangeUnits(rangePx: number): string {
  const units = rangePx / 14;
  return Number.isInteger(Number(units.toFixed(1)))
    ? String(Math.round(units))
    : units.toFixed(1);
}

export function computeEffectiveStats(inst: TowerInstance) {
  const info = CELL_TOWERS[inst.towerId];
  const lvMult = getLevelMultiplier(inst.level);
  const traitAtk = inst.trait === 'atk_15' ? 1.15 : 1;
  const traitHp = inst.trait === 'hp_20' ? 1.2 : 1;
  const traitSpd = inst.trait === 'spd_12' ? 1.12 : 1;

  const hp = Math.max(
    4,
    Math.round(info.baseHp * lvMult * (1 + inst.statMods.hp / 100) * traitHp),
  );
  const atk = Math.max(
    1,
    Math.round(info.baseAtk * lvMult * (1 + inst.statMods.atk / 100) * traitAtk),
  );
  const range = Math.max(42, Math.round(info.baseRange * (1 + inst.statMods.range / 100)));
  const spa = Math.max(
    0.35,
    info.baseSpa / Math.max(0.3, (1 + inst.statMods.spa / 100) * traitSpd),
  );

  return { hp, atk, range, spa };
}

export const RARITY_STYLE: Record<
  TowerRarity,
  {
    label: TowerRarity;
    badgeClass: string;
    borderClass: string;
    bgClass: string;
    cardClass: string;
    portraitFrameClass: string;
    textClass: string;
  }
> = {
  Rare: {
    label: 'Rare',
    badgeClass: 'bg-sky-500 text-white',
    borderClass: 'border-sky-300 dark:border-sky-700',
    bgClass: 'rarity-card-rare',
    cardClass: 'rarity-card-rare border-sky-300 dark:border-sky-700',
    portraitFrameClass: 'border-sky-300 dark:border-sky-600 shadow-xs',
    textClass: 'text-sky-700 dark:text-sky-300',
  },
  Epic: {
    label: 'Epic',
    badgeClass: 'bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white',
    borderClass: 'border-violet-400 dark:border-violet-500',
    bgClass: 'rarity-card-epic',
    cardClass: 'rarity-card-epic border-violet-400 dark:border-violet-500 shadow-[0_0_14px_rgba(139,92,246,0.18)]',
    portraitFrameClass: 'border-violet-400 dark:border-violet-500 ring-2 ring-violet-400/25',
    textClass: 'text-violet-700 dark:text-violet-300',
  },
  Legendary: {
    label: 'Legendary',
    badgeClass: 'bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-[#3D2428]',
    borderClass: 'border-amber-400 dark:border-amber-500',
    bgClass: 'rarity-card-legendary',
    cardClass: 'rarity-card-legendary border-amber-400 dark:border-amber-500 shadow-[0_0_18px_rgba(245,158,11,0.28)]',
    portraitFrameClass: 'border-amber-400 dark:border-amber-400 ring-2 ring-amber-400/40',
    textClass: 'text-amber-700 dark:text-amber-300',
  },
  Mythic: {
    label: 'Mythic',
    badgeClass: 'bg-gradient-to-r from-rose-500 via-fuchsia-500 to-amber-400 text-white',
    borderClass: 'border-rose-400 dark:border-rose-500',
    bgClass: 'rarity-card-mythic',
    cardClass: 'rarity-card-mythic border-rose-400 dark:border-rose-400 shadow-[0_0_22px_rgba(244,63,94,0.34)]',
    portraitFrameClass: 'border-rose-400 dark:border-rose-400 ring-2 ring-fuchsia-400/50',
    textClass: 'text-rose-600 dark:text-rose-300',
  },
};

export const CELL_TOWERS: Record<TowerId, CellTowerInfo> = {
  macrophage: {
    id: 'macrophage',
    rarity: 'Rare',
    nameZh: '巨噬細胞',
    nameEn: 'Macrophage',
    zoneZh: '血管內 · 近戰攔截',
    zoneEn: 'In-Vessel · Melee Blocker',
    roleZh: '駐守血管阻擋病菌前進，承受傷害時血條扣減，高耐久前排盾衛（上限 5 隻）。',
    roleEn: 'Stands inside vessels to block incoming germs with sturdy HP (Max 5).',
    quoteZh: '「交給我來擋住這些調皮病菌吧！」',
    quoteEn: '"Leave the front line blocking to me!"',
    baseHp: 12,
    baseAtk: 2,
    baseRange: 84,
    baseSpa: 1.4,
    imageSrc: '/src/assets/images/chibi_macrophage_tower_1797508885140.jpg',
  },
  platelet: {
    id: 'platelet',
    rarity: 'Rare',
    nameZh: '血小板小幫手',
    nameEn: 'Platelet Helper',
    zoneZh: '血管外 · 產能治療',
    zoneEn: 'Tissue Zone · Economy & Heal',
    roleZh: '生產 ATP 能量資源並修補受傷細胞血條，維繫整條防線運作（上限 5 隻）。',
    roleEn: 'Generates ATP energy and heals damaged allied cells (Max 5).',
    quoteZh: '「大家加油！繃帶和能量都送來囉！」',
    quoteEn: '"Stay strong! Bandages and ATP arriving!"',
    baseHp: 8,
    baseAtk: 2,
    baseRange: 140,
    baseSpa: 2.2,
    imageSrc: '/src/assets/images/chibi_platelet_tower_1797508886272.jpg',
  },
  neutrophil: {
    id: 'neutrophil',
    rarity: 'Epic',
    nameZh: '嗜中性球巡邏兵',
    nameEn: 'Neutrophil Patrol',
    zoneZh: '血管內 · 近戰控場',
    zoneEn: 'In-Vessel · Melee Slow',
    roleZh: '吹響哨音展開捕捉網減緩敵人移動速度，配合遠程細胞集火（上限 4 隻）。',
    roleEn: 'Deploys capture nets inside vessels to slow advancing germs (Max 4).',
    quoteZh: '「嗶嗶！前方血管禁止超速闖關！」',
    quoteEn: '"Tweet! No speeding inside this vessel!"',
    baseHp: 14,
    baseAtk: 3,
    baseRange: 98,
    baseSpa: 1.25,
    imageSrc: '/src/assets/images/chibi_neutrophil_tower_1797510014686.jpg',
  },
  bcell: {
    id: 'bcell',
    rarity: 'Legendary',
    nameZh: 'B 細胞射手',
    nameEn: 'B-Cell Blaster',
    zoneZh: '血管外 · 遠程輸出',
    zoneEn: 'Tissue Zone · Ranged DPS',
    roleZh: '從組織區發射 Y 字抗體泡泡，須防備遠程敵人的毒素反擊（上限 3 隻）。',
    roleEn: 'Fires Y-shaped antibody bubbles from tissue zones (Max 3).',
    quoteZh: '「抗體鎖定完成，準備泡泡齊射！」',
    quoteEn: '"Antibody lock-on ready, bubble barrage!"',
    baseHp: 10,
    baseAtk: 4,
    baseRange: 196,
    baseSpa: 1.1,
    imageSrc: '/src/assets/images/chibi_bcell_tower_1797508885573.jpg',
  },
  tcell: {
    id: 'tcell',
    rarity: 'Mythic',
    nameZh: '殺手 T 細胞',
    nameEn: 'Killer T-Cell',
    zoneZh: '血管內 · 近戰爆發',
    zoneEn: 'In-Vessel · Melee Burst',
    roleZh: '揮舞雙刃快速斬擊血管內的病毒與高甲病菌，高攻速近戰主力（上限 2 隻）。',
    roleEn: 'Slashes pathogens inside vessels with twin energy blades (Max 2).',
    quoteZh: '「雙刃出擊，一隻病毒都別想溜過去！」',
    quoteEn: '"Twin blades ready—no virus gets past me!"',
    baseHp: 16,
    baseAtk: 6,
    baseRange: 91,
    baseSpa: 0.9,
    imageSrc: '/src/assets/images/chibi_tcell_tower_1797510015685.jpg',
  },
};

export const ALL_TOWER_IDS: TowerId[] = [
  'macrophage',
  'platelet',
  'neutrophil',
  'bcell',
  'tcell',
];

export interface GachaTowerDrop {
  towerId: TowerId;
  rarity: TowerRarity;
  chancePercent: number;
}

export const GACHA_TOWER_POOL: GachaTowerDrop[] = [
  { towerId: 'tcell', rarity: 'Mythic', chancePercent: 2 },
  { towerId: 'bcell', rarity: 'Legendary', chancePercent: 8 },
  { towerId: 'neutrophil', rarity: 'Epic', chancePercent: 25 },
  { towerId: 'macrophage', rarity: 'Rare', chancePercent: 32.5 },
  { towerId: 'platelet', rarity: 'Rare', chancePercent: 32.5 },
];

export function rollGachaTower(): TowerId {
  const r = Math.random() * 100;
  let acc = 0;
  for (const item of GACHA_TOWER_POOL) {
    acc += item.chancePercent;
    if (r <= acc) return item.towerId;
  }
  return 'macrophage';
}

export interface TraitConfig {
  id: Exclude<TraitId, 'none'>;
  labelZh: string;
  labelEn: string;
  tierZh: string;
  tierEn: string;
  chancePercent: number;
}

export const TRAIT_POOL: TraitConfig[] = [
  { id: 'atk_15', labelZh: '攻擊力 +15%', labelEn: 'Attack +15%', tierZh: '稀有', tierEn: 'Rare', chancePercent: 25 },
  { id: 'hp_20', labelZh: '最大血量 +20%', labelEn: 'Max HP +20%', tierZh: '稀有', tierEn: 'Rare', chancePercent: 25 },
  { id: 'spd_12', labelZh: '攻速 +12%', labelEn: 'Attack Speed +12%', tierZh: '精良', tierEn: 'Fine', chancePercent: 25 },
  { id: 'crit_18', labelZh: '暴擊機率 +18%', labelEn: 'Crit Rate +18%', tierZh: '傳說', tierEn: 'Epic', chancePercent: 15 },
  { id: 'regen_5', labelZh: '每秒自癒 +5%', labelEn: 'Self-Regen +5%/s', tierZh: '傳說', tierEn: 'Epic', chancePercent: 10 },
];

export const TRAIT_INFO: Record<
  TraitId,
  { labelZh: string; labelEn: string; tierZh: string; tierEn: string }
> = {
  none: { labelZh: '無詞條', labelEn: 'None', tierZh: '基礎', tierEn: 'Base' },
  atk_15: { labelZh: '攻擊力 +15%', labelEn: 'Attack +15%', tierZh: '稀有', tierEn: 'Rare' },
  hp_20: { labelZh: '最大血量 +20%', labelEn: 'Max HP +20%', tierZh: '稀有', tierEn: 'Rare' },
  spd_12: { labelZh: '攻速 +12%', labelEn: 'Attack Speed +12%', tierZh: '精良', tierEn: 'Fine' },
  regen_5: { labelZh: '每秒自癒 +5%', labelEn: 'Self-Regen +5%/s', tierZh: '傳說', tierEn: 'Epic' },
  crit_18: { labelZh: '暴擊機率 +18%', labelEn: 'Crit Rate +18%', tierZh: '傳說', tierEn: 'Epic' },
};

export interface StatGradeBand {
  grade: StatGrade;
  min: number;
  max: number;
  rangeLabel: string;
  chancePercent: number;
  colorClass: string;
}

export const STAT_GRADE_BANDS: StatGradeBand[] = [
  { grade: 'E', min: -20.0, max: -12.1, rangeLabel: '-20% ~ -12.1%', chancePercent: 12, colorClass: 'text-stone-500 dark:text-stone-400' },
  { grade: 'D', min: -12.0, max: -5.1, rangeLabel: '-12% ~ -5.1%', chancePercent: 18, colorClass: 'text-sky-600 dark:text-sky-400' },
  { grade: 'C', min: -5.0, max: 0.0, rangeLabel: '-5% ~ 0%', chancePercent: 25, colorClass: 'text-emerald-600 dark:text-emerald-400' },
  { grade: 'B', min: 0.1, max: 5.0, rangeLabel: '+0.1% ~ +5%', chancePercent: 22, colorClass: 'text-violet-600 dark:text-violet-400' },
  { grade: 'A', min: 5.1, max: 10.0, rangeLabel: '+5.1% ~ +10%', chancePercent: 13, colorClass: 'text-amber-600 dark:text-amber-400' },
  { grade: 'S', min: 10.1, max: 15.0, rangeLabel: '+10.1% ~ +15%', chancePercent: 7, colorClass: 'text-rose-600 dark:text-rose-400' },
  { grade: 'SS', min: 15.1, max: 20.0, rangeLabel: '+15.1% ~ +20%', chancePercent: 3, colorClass: 'text-fuchsia-600 dark:text-fuchsia-400' },
];

export function getStatGrade(val: number): StatGradeBand {
  if (val <= -12.1) return STAT_GRADE_BANDS[0];
  if (val <= -5.1) return STAT_GRADE_BANDS[1];
  if (val <= 0) return STAT_GRADE_BANDS[2];
  if (val <= 5) return STAT_GRADE_BANDS[3];
  if (val <= 10) return STAT_GRADE_BANDS[4];
  if (val <= 15) return STAT_GRADE_BANDS[5];
  return STAT_GRADE_BANDS[6];
}

export function rollWeightedTrait(): Exclude<TraitId, 'none'> {
  const r = Math.random() * 100;
  let acc = 0;
  for (const item of TRAIT_POOL) {
    acc += item.chancePercent;
    if (r <= acc) return item.id;
  }
  return 'atk_15';
}

export function rollWeightedStatMod(): number {
  const r = Math.random() * 100;
  let acc = 0;
  for (const band of STAT_GRADE_BANDS) {
    acc += band.chancePercent;
    if (r <= acc) {
      const raw = band.min + Math.random() * (band.max - band.min);
      return Math.round(raw * 10) / 10;
    }
  }
  return 5.0;
}

const STAGE_SUFFIXES = [
  { zh: '前哨巡邏', en: 'Outpost Patrol', bossZh: '調皮球菌小隊長', bossEn: 'Coccus Captain' },
  { zh: '支流交會', en: 'Capillary Fork', bossZh: '分裂桿菌雙子', bossEn: 'Twin Bacillus' },
  { zh: '急流防線', en: 'Rapid Stream', bossZh: '毒霧孢子長老', bossEn: 'Spore Elder' },
  { zh: '深層包圍', en: 'Deep Siege', bossZh: '裝甲寄生蟲騎士', bossEn: 'Armored Parasite' },
  { zh: '核心決戰', en: 'Core Showdown', bossZh: '變異冠狀魔王', bossEn: 'Mutant Crown Lord' },
];

const CHAPTER_SEEDS = [
  {
    id: 1,
    titleZh: '第一章：表皮微傷口',
    titleEn: 'Ch.1 Skin Scratch',
    organZh: '表皮微血管區',
    organEn: 'Dermal Capillaries',
    descZh: '皮膚出現細小擦傷，第一批球菌沿著淺層微血管闖入！',
    descEn: 'A tiny skin scrape opened the outer barrier.',
    newEnemyZh: '圓滾球菌 / 速跑芽孢',
    newEnemyEn: 'Round Coccus / Swift Spore',
  },
  {
    id: 2,
    titleZh: '第二章：呼吸道纖毛',
    titleEn: 'Ch.2 Airway Cilia',
    organZh: '氣管黏膜防線',
    organEn: 'Tracheal Mucosa',
    descZh: '飛沫病毒出現遠程噴吐攻擊，考驗遠程細胞血量管理！',
    descEn: 'Airborne droplets bring ranged viral spitters!',
    newEnemyZh: '飛沫射手 / 黏液史萊姆',
    newEnemyEn: 'Droplet Spitter / Mucus Slime',
  },
  {
    id: 3,
    titleZh: '第三章：肺泡微血管網',
    titleEn: 'Ch.3 Alveoli Mesh',
    organZh: '氣體交換區',
    organEn: 'Alveolar Exchange',
    descZh: '多條分岔微血管同時進攻，考驗近戰攔截與治療配合！',
    descEn: 'Branching capillary lanes demand smart blocking!',
    newEnemyZh: '分裂黴菌 / 隱身奈米毒',
    newEnemyEn: 'Splitting Mold / Stealth Virion',
  },
  {
    id: 4,
    titleZh: '第四章：腸道淋巴結',
    titleEn: 'Ch.4 Gut Lymph Nodes',
    organZh: '消化道防衛圈',
    organEn: 'Intestinal Lymph',
    descZh: '高防禦外殼細菌與寄生蟲登場，需要高階進化輸出！',
    descEn: 'Armored bacteria test your evolved squad.',
    newEnemyZh: '鐵甲芽孢 / 酸蝕毒素怪',
    newEnemyEn: 'Armored Bacillus / Acid Toxin',
  },
  {
    id: 5,
    titleZh: '第五章：主動脈與心臟',
    titleEn: 'Ch.5 Heart Core',
    organZh: '核心中樞防線',
    organEn: 'Cardiac Citadel',
    descZh: '最終戰場！所有變異病菌齊聚主動脈，全力死守心臟！',
    descEn: 'Final battle! Defend the heart core.',
    newEnemyZh: '皇冠突變體 / 複合病毒群',
    newEnemyEn: 'Crown Mutant / Hybrid Swarm',
  },
];

export const CHAPTERS: ChapterDefinition[] = CHAPTER_SEEDS.map((ch) => ({
  ...ch,
  stages: STAGE_SUFFIXES.map((st, idx) => {
    const stageNum = idx + 1;
    return {
      code: `${ch.id}-${stageNum}`,
      chapter: ch.id,
      stage: stageNum,
      titleZh: `${ch.id}-${stageNum} ${st.zh}`,
      titleEn: `${ch.id}-${stageNum} ${st.en}`,
      bossZh: `${ch.organZh.slice(0, 2)}·${st.bossZh}`,
      bossEn: `${st.bossEn} (Ch.${ch.id})`,
      waves: 5 + ch.id * 2 + stageNum,
    };
  }),
}));

export const DUNGEONS: DungeonDefinition[] = [
  {
    id: 'atp_supply',
    titleZh: 'ATP 能量補給線',
    titleEn: 'ATP Supply Line',
    descZh: '護送紅血球車隊穿越微血管，大量獲得 ATP 能量幣與細胞核結晶！',
    descEn: 'Escort red blood cells to earn ATP Coins and Nucleus Shards.',
    rewardKey: 'nucleusShard',
    rewardAmount: 4,
    atpBonus: 350,
  },
  {
    id: 'telomere_lab',
    titleZh: '端粒酶萃取室',
    titleEn: 'Telomerase Lab',
    descZh: '純化細胞端粒酶與高階端粒酶，用來洗鍊 ATK、HP、RANGE、SPA（攻速）！',
    descEn: 'Farm Telomerase and Advanced Telomerase for ATK / HP / RANGE / SPA reforging.',
    rewardKey: 'telomerase',
    rewardAmount: 3,
    atpBonus: 220,
  },
  {
    id: 'gene_vault',
    titleZh: '基因重組試煉庫',
    titleEn: 'Gene Serum Vault',
    descZh: '擊敗變異孢子群，取得替細胞洗鍊詞條的基因重組液與抗體精華！',
    descEn: 'Clear mutant spores to collect Gene Serum for trait reforging.',
    rewardKey: 'geneSerum',
    rewardAmount: 3,
    atpBonus: 240,
  },
];

export const CHALLENGES: ChallengeDefinition[] = [
  {
    id: 'toxin_storm',
    titleZh: '劇毒遠射狂潮',
    titleEn: 'Toxin Sniper Storm',
    ruleZh: '特殊規則：所有敵人皆具備遠程攻擊能力，血管外防禦塔會承受雙倍遠程火力。',
    ruleEn: 'Rule: All pathogens gain ranged attacks targeting tissue-zone towers.',
    rewardSerum: 4,
    rewardShard: 3,
  },
  {
    id: 'no_heal_siege',
    titleZh: '高壓死守試煉',
    titleEn: 'No-Regen Endurance',
    ruleZh: '特殊規則：場上細胞無法恢復血量，考驗前排巨噬細胞輪替部署。',
    ruleEn: 'Rule: Healing is disabled; manage melee tower HP carefully.',
    rewardSerum: 5,
    rewardShard: 5,
  },
  {
    id: 'crown_boss_rush',
    titleZh: '皇冠 Boss 連戰',
    titleEn: 'Crown Boss Rush',
    ruleZh: '特殊規則：連續迎戰 1 至 5 章所有鎮守 Boss，通關獲得豐厚進化資源！',
    ruleEn: 'Rule: Face every chapter Boss back-to-back for huge upgrade loot!',
    rewardSerum: 6,
    rewardShard: 8,
  },
];
