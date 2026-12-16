/* 《犬關羽：墨影塔防・武聖鍛煉錄》 v1.2 — 數值、犬將、技能樹、羈絆與波次資料庫 */
window.DG = window.DG || {};

window.DG.WORLD_W = 800;
window.DG.WORLD_H = 1000;

// S 型青石古道（由上方妖獸山門出發，經紅木拱橋，至下方武聖祭壇）
window.DG.PATH = [
  { x: 400, y: 78 },
  { x: 400, y: 175 },
  { x: 165, y: 175 },
  { x: 165, y: 365 },
  { x: 635, y: 365 },
  { x: 635, y: 515 },
  { x: 165, y: 515 },
  { x: 165, y: 715 },
  { x: 625, y: 715 },
  { x: 625, y: 845 },
  { x: 400, y: 845 },
  { x: 400, y: 925 }
];

// 10 座翡翠石座座標（鄰近距離 <= 235 視為相鄰羈絆）
window.DG.PADS = [
  { id: 0, x: 278, y: 268 },
  { id: 1, x: 522, y: 268 },
  { id: 2, x: 78,  y: 268 },
  { id: 3, x: 722, y: 440 },
  { id: 4, x: 280, y: 440 },
  { id: 5, x: 520, y: 440 },
  { id: 6, x: 290, y: 615 },
  { id: 7, x: 510, y: 615 },
  { id: 8, x: 78,  y: 615 },
  { id: 9, x: 400, y: 778 }
];

// 六大三國名犬武將
window.DG.DOGS = {
  guanyu: {
    id: 'guanyu',
    name: '貴賓・關羽',
    title: '武聖美髯公',
    breed: '灰貴賓',
    cost: 70,
    role: '青龍月牙刀氣・均衡核心',
    color: '#2dd4bf',
    atk: 34,
    aspd: 1.05,
    range: 190,
    crit: 0.16,
    critMult: 1.9,
    projSpeed: 540,
    splash: 46,
    isSupport: false,
    branches: {
      3: [
        { id: 'blade_double', name: '偃月連斬', desc: '35% 機率追加一道 70% 傷害青龍刀氣' },
        { id: 'side_eye', name: '死亡斜眼', desc: '普攻改射穿透翠金雷射並緩速 22%' }
      ],
      5: [
        { id: 'azure_dragon', name: '青龍無雙', desc: '每 5 次攻擊喚出青龍衝擊，大範圍 240% 傷害' },
        { id: 'loyal_aura', name: '武聖威壓', desc: '暴擊率 +18%、暴傷 +45% 並破甲 25%' }
      ]
    }
  },
  zhaoyun: {
    id: 'zhaoyun',
    name: '黃金獵犬・趙雲',
    title: '常山銀龍將',
    breed: '黃金獵犬',
    cost: 80,
    role: '銀龍貫穿槍・越戰越快',
    color: '#fbbf24',
    atk: 28,
    aspd: 1.35,
    range: 210,
    crit: 0.18,
    critMult: 1.85,
    projSpeed: 680,
    pierce: 2,
    isSupport: false,
    branches: {
      3: [
        { id: 'seven_in', name: '七進七出', desc: '連續命中同波敵軍攻速最高疊加 +45%' },
        { id: 'silver_pierce', name: '貫日銀槍', desc: '貫穿上限 +2，每次貫穿不衰減' }
      ],
      5: [
        { id: 'dragon_flurry', name: '幻影槍幕', desc: '每 4 擊齊發 3 支扇形銀龍槍' },
        { id: 'armor_rend', name: '龍膽碎甲', desc: '暴擊附帶 120% 額外真實傷害' }
      ]
    }
  },
  zhangfei: {
    id: 'zhangfei',
    name: '柴犬・張飛',
    title: '燕人震天吼',
    breed: '赤柴',
    cost: 75,
    role: '赤墨重砸・範圍暈眩控場',
    color: '#f87171',
    atk: 46,
    aspd: 0.72,
    range: 155,
    crit: 0.12,
    critMult: 1.8,
    projSpeed: 420,
    splash: 78,
    stunChance: 0.28,
    stunDur: 0.75,
    isSupport: false,
    branches: {
      3: [
        { id: 'roar_stun', name: '燕人咆哮', desc: '暈眩機率升至 45% 並額外破甲 20%' },
        { id: 'ink_bleed', name: '蛇矛裂傷', desc: '命中附加 3 秒紫墨流血（每秒 35% 攻）' }
      ],
      5: [
        { id: 'earth_shatter', name: '震天裂地', desc: '爆炸半徑 +35%，對暈眩目標增傷 50%' },
        { id: 'furious_slam', name: '暴走柴威', desc: '攻速 +35%，每次攻擊震飛小怪少許距離' }
      ]
    }
  },
  zhuge: {
    id: 'zhuge',
    name: '邊牧・諸葛亮',
    title: '臥龍八卦師',
    breed: '邊境牧羊犬',
    cost: 90,
    role: '遠程八卦天雷・連鎖緩速',
    color: '#60a5fa',
    atk: 30,
    aspd: 0.92,
    range: 255,
    crit: 0.12,
    critMult: 1.75,
    projSpeed: 999,
    chain: 3,
    slow: 0.28,
    isSupport: false,
    branches: {
      3: [
        { id: 'bagua_chain', name: '九宮連雷', desc: '連鎖目標 +2（共 5 目標），法傷 +20%' },
        { id: 'frost_wind', name: '借東寒風', desc: '緩速強化至 45%，持續 2.5 秒' }
      ],
      5: [
        { id: 'seven_stars', name: '七星落雷', desc: '每 4 擊在敵陣降下大範圍天雷 260% 法傷' },
        { id: 'hex_mark', name: '奇門易傷', desc: '受天雷擊中敵人承受全傷害 +22%' }
      ]
    }
  },
  lubu: {
    id: 'lubu',
    name: '柯基・呂布',
    title: '短腿無雙戰神',
    breed: '柯基',
    cost: 100,
    role: '超遠狙擊・專斬首領殘血',
    color: '#f43f5e',
    atk: 68,
    aspd: 0.65,
    range: 270,
    crit: 0.25,
    critMult: 2.35,
    projSpeed: 760,
    bossMult: 1.35,
    isSupport: false,
    branches: {
      3: [
        { id: 'sky_execute', name: '方天斬殺', desc: '對血量低於 30% 敵人直接追加真傷斬殺' },
        { id: 'boss_hunter', name: '戟破魔王', desc: '對菁英與 Boss 傷害再 +45%' }
      ],
      5: [
        { id: 'corgi_musou', name: '短腿無雙', desc: '暴擊傷害額外 +70% 且無視敵方護甲' },
        { id: 'crimson_comet', name: '赤兔彗星', desc: '攻速 +38%，命中時爆出小範圍赤焰' }
      ]
    }
  },
  liubei: {
    id: 'liubei',
    name: '薩摩耶・劉備',
    title: '仁德肉乾皇叔',
    breed: '薩摩耶',
    cost: 65,
    role: '鄰格攻速光環・每擊賺肉乾',
    color: '#facc15',
    atk: 16,
    aspd: 0.95,
    range: 175,
    crit: 0.1,
    critMult: 1.5,
    projSpeed: 480,
    goldPerHit: 2,
    auraAtk: 0.16,
    auraAspd: 0.14,
    isSupport: true,
    branches: {
      3: [
        { id: 'benevolence', name: '仁德賜福', desc: '鄰格友軍攻擊 +12%、攻速 +12%' },
        { id: 'jerky_trade', name: '肉乾商道', desc: '每次命中額外 +3 肉乾，波末獎金 +25' }
      ],
      5: [
        { id: 'han_emperor', name: '漢昭烈帝', desc: '光環擴大至全場有效（效果為 75%）' },
        { id: 'golden_feast', name: '御膳肉乾宴', desc: '主公灑肉乾冷卻 -30%，全場暴擊 +10%' }
      ]
    }
  }
};

window.DG.DOG_ORDER = ['guanyu', 'zhaoyun', 'zhangfei', 'zhuge', 'lubu', 'liubei'];

// 三國犬絆
window.DG.BONDS = [
  {
    id: 'taoyuan',
    name: '桃園三結義',
    req: ['guanyu', 'zhangfei', 'liubei'],
    desc: '全場攻擊 +15%、攻速 +10%',
    atkBonus: 0.15,
    aspdBonus: 0.10,
    critBonus: 0
  },
  {
    id: 'five_tigers',
    name: '蜀漢虎將',
    req: ['guanyu', 'zhaoyun', 'zhangfei'],
    desc: '全場暴擊率 +10%、破甲 +15%',
    atkBonus: 0.08,
    aspdBonus: 0,
    critBonus: 0.10
  },
  {
    id: 'wolong',
    name: '智勇雙全',
    req: ['zhuge', 'zhaoyun'],
    desc: '全場攻速 +12%',
    atkBonus: 0,
    aspdBonus: 0.12,
    critBonus: 0
  },
  {
    id: 'musou',
    name: '武聖雙絕',
    req: ['guanyu', 'lubu'],
    desc: '全場暴傷 +35%',
    atkBonus: 0.10,
    aspdBonus: 0,
    critBonus: 0.06
  }
];

// 敵軍資料
window.DG.ENEMIES = {
  slime: {
    id: 'slime', name: '泡泡史萊姆', hp: 85, speed: 62, armor: 0, reward: 8, radius: 18, isBoss: false
  },
  dryer: {
    id: 'dryer', name: '憤怒吹風機', hp: 140, speed: 78, armor: 4, reward: 11, radius: 20, isBoss: false
  },
  clipper: {
    id: 'clipper', name: '機械指甲剪', hp: 230, speed: 54, armor: 10, reward: 14, radius: 22, isBoss: false
  },
  shadow: {
    id: 'shadow', name: '墨影兵卒', hp: 185, speed: 72, armor: 8, reward: 13, radius: 20, isBoss: false
  },
  boss_dryer: {
    id: 'boss_dryer', name: '吹水機校尉', hp: 1450, speed: 44, armor: 12, reward: 110, radius: 34, isBoss: true
  },
  boss_clipper: {
    id: 'boss_clipper', name: '剪指甲將軍', hp: 3400, speed: 40, armor: 20, reward: 170, radius: 36, isBoss: true
  },
  boss_vet: {
    id: 'boss_vet', name: '五關魔王・白袍獸醫', hp: 7800, speed: 38, armor: 28, reward: 320, radius: 40, isBoss: true
  }
};

// 15 波配置（第 16 波起由函式動態生成無盡試煉）
window.DG.getWaveConfig = function(wave) {
  const scale = Math.pow(1.23, wave - 1);
  if (wave === 1) return { list: [{ t: 'slime', n: 8, gap: 0.95 }], scale: 1 };
  if (wave === 2) return { list: [{ t: 'slime', n: 7, gap: 0.85 }, { t: 'dryer', n: 4, gap: 0.9 }], scale };
  if (wave === 3) return { list: [{ t: 'dryer', n: 8, gap: 0.8 }, { t: 'clipper', n: 4, gap: 1.1 }], scale };
  if (wave === 4) return { list: [{ t: 'slime', n: 10, gap: 0.65 }, { t: 'shadow', n: 6, gap: 0.85 }], scale };
  if (wave === 5) return { list: [{ t: 'dryer', n: 6, gap: 0.8 }, { t: 'boss_dryer', n: 1, gap: 1.4 }, { t: 'slime', n: 6, gap: 0.6 }], scale, bossName: '東嶺關・吹水機校尉' };
  if (wave === 6) return { list: [{ t: 'shadow', n: 10, gap: 0.7 }, { t: 'clipper', n: 6, gap: 0.95 }], scale };
  if (wave === 7) return { list: [{ t: 'dryer', n: 12, gap: 0.62 }, { t: 'shadow', n: 8, gap: 0.72 }], scale };
  if (wave === 8) return { list: [{ t: 'clipper', n: 10, gap: 0.85 }, { t: 'slime', n: 12, gap: 0.45 }], scale };
  if (wave === 9) return { list: [{ t: 'shadow', n: 12, gap: 0.62 }, { t: 'dryer', n: 10, gap: 0.62 }], scale };
  if (wave === 10) return { list: [{ t: 'clipper', n: 8, gap: 0.8 }, { t: 'boss_clipper', n: 1, gap: 1.5 }, { t: 'shadow', n: 8, gap: 0.6 }], scale, bossName: '汜水關・剪指甲將軍' };
  if (wave === 11) return { list: [{ t: 'shadow', n: 15, gap: 0.55 }, { t: 'clipper', n: 9, gap: 0.75 }], scale };
  if (wave === 12) return { list: [{ t: 'dryer', n: 16, gap: 0.5 }, { t: 'clipper', n: 10, gap: 0.7 }], scale };
  if (wave === 13) return { list: [{ t: 'shadow', n: 16, gap: 0.5 }, { t: 'boss_dryer', n: 1, gap: 1.4 }, { t: 'dryer', n: 10, gap: 0.55 }], scale, bossName: '滎陽城・雙雄突襲' };
  if (wave === 14) return { list: [{ t: 'clipper', n: 14, gap: 0.62 }, { t: 'shadow', n: 16, gap: 0.48 }], scale };
  if (wave === 15) return { list: [{ t: 'shadow', n: 10, gap: 0.55 }, { t: 'boss_vet', n: 1, gap: 1.6 }, { t: 'clipper', n: 8, gap: 0.65 }], scale, bossName: '五關魔王・白袍獸醫' };

  // 無盡試煉（Wave 16+）
  const eScale = Math.pow(1.26, wave - 1);
  const bossPool = ['boss_dryer', 'boss_clipper', 'boss_vet'];
  const bossType = bossPool[wave % bossPool.length];
  return {
    list: [
      { t: 'shadow', n: 12 + (wave % 6), gap: 0.48 },
      { t: 'clipper', n: 8 + (wave % 5), gap: 0.6 },
      ...(wave % 2 === 0 ? [{ t: bossType, n: 1, gap: 1.4 }] : [])
    ],
    scale: eScale,
    bossName: wave % 2 === 0 ? `無盡試煉第 ${wave} 層・墨影強敵` : null
  };
};
