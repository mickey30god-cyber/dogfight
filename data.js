/* 《犬關羽：墨影塔防・武聖鍛煉錄》 v1.5 — 數值、犬將、經濟利息常數與加速節奏波次資料庫 */
window.DG = window.DG || {};

window.DG.WORLD_W = 800;
window.DG.WORLD_H = 1000;

// S 型青石古道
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

// 10 座翡翠石座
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

// 六大三國名犬武將（v1.3：諸葛亮天生反隱；任意犬將「鷹眼 ≥ +2」亦解鎖反隱）
window.DG.DOGS = {
  guanyu: {
    id: 'guanyu',
    name: '貴賓・關羽',
    title: '武聖美髯公',
    breed: '灰貴賓',
    cost: 70,
    role: '青龍月牙刀氣・均衡破甲',
    color: '#2dd4bf',
    atk: 34,
    aspd: 1.05,
    range: 190,
    crit: 0.16,
    critMult: 1.9,
    projSpeed: 540,
    splash: 46,
    isSupport: false,
    trueSight: false,
    branches: {
      3: [
        { id: 'blade_double', name: '偃月連斬', desc: '35% 機率追加一道 70% 傷害刀氣（高頻破盾）' },
        { id: 'side_eye', name: '死亡斜眼', desc: '穿透翠金雷射並緩速 22%，且破盾倍率 1.8x' }
      ],
      5: [
        { id: 'azure_dragon', name: '青龍無雙', desc: '每 5 擊喚出青龍衝擊，大範圍 240% 傷害並破隱' },
        { id: 'loyal_aura', name: '武聖威壓', desc: '暴擊 +18%、暴傷 +45%，對護盾造成 2.4x 破甲傷' }
      ]
    }
  },
  zhaoyun: {
    id: 'zhaoyun',
    name: '黃金獵犬・趙雲',
    title: '常山銀龍將',
    breed: '黃金獵犬',
    cost: 80,
    role: '高頻銀龍貫穿・破盾首選',
    color: '#fbbf24',
    atk: 28,
    aspd: 1.38,
    range: 210,
    crit: 0.18,
    critMult: 1.85,
    projSpeed: 680,
    pierce: 2,
    isSupport: false,
    trueSight: false,
    branches: {
      3: [
        { id: 'seven_in', name: '七進七出', desc: '連續命中同波敵軍攻速最高疊加 +45%（極速削盾）' },
        { id: 'silver_pierce', name: '貫日銀槍', desc: '貫穿上限 +2，能直接刺穿前排打到後排醫療兵' }
      ],
      5: [
        { id: 'dragon_flurry', name: '幻影槍幕', desc: '每 4 擊齊發 3 支扇形銀龍槍' },
        { id: 'armor_rend', name: '龍膽碎甲', desc: '命中機率附帶真實傷害，對護盾 2.5x 粉碎效果' }
      ]
    }
  },
  zhangfei: {
    id: 'zhangfei',
    name: '柴犬・張飛',
    title: '燕人震天吼',
    breed: '赤柴',
    cost: 75,
    role: '赤墨重砸・破甲暈眩震隱',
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
    trueSight: false,
    branches: {
      3: [
        { id: 'roar_stun', name: '燕人咆哮', desc: '暈眩升至 45%、破甲 25% 並對護盾造成 2.2x 傷害' },
        { id: 'ink_bleed', name: '蛇矛裂傷', desc: '命中附加 3 秒紫墨流血並壓制敵方治療效果 50%' }
      ],
      5: [
        { id: 'earth_shatter', name: '震天裂地', desc: '重砸半徑 +35%，衝擊波可震出範圍內隱形刺客' },
        { id: 'furious_slam', name: '暴走柴威', desc: '攻速 +35%，高頻重錘打斷醫療針筒兵' }
      ]
    }
  },
  zhuge: {
    id: 'zhuge',
    name: '邊牧・諸葛亮',
    title: '臥龍八卦師',
    breed: '邊境牧羊犬',
    cost: 90,
    role: '👁️ 天生破隱陣・連鎖天雷',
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
    trueSight: true,
    branches: {
      3: [
        { id: 'bagua_chain', name: '九宮連雷', desc: '連鎖 +2（共 5 目標），命中強制顯形 4 秒' },
        { id: 'frost_wind', name: '借東寒風', desc: '緩速強化至 45% 持續 2.5 秒，拖慢高速刺客' }
      ],
      5: [
        { id: 'seven_stars', name: '七星落雷', desc: '每 4 擊降下大範圍天雷 260% 法傷並破盾破隱' },
        { id: 'hex_mark', name: '奇門易傷', desc: '受天雷擊中敵人承受全傷害 +22% 且受療減半' }
      ]
    }
  },
  lubu: {
    id: 'lubu',
    name: '柯基・呂布',
    title: '短腿無雙戰神',
    breed: '柯基',
    cost: 100,
    role: '超遠狙擊・點殺醫療與首領',
    color: '#f43f5e',
    atk: 68,
    aspd: 0.65,
    range: 270,
    crit: 0.25,
    critMult: 2.35,
    projSpeed: 760,
    bossMult: 1.35,
    isSupport: false,
    trueSight: false,
    branches: {
      3: [
        { id: 'sky_execute', name: '方天斬殺', desc: '對血量低於 30% 敵人直接追加真傷斬殺（防補血）' },
        { id: 'boss_hunter', name: '戟破魔王', desc: '對菁英、醫療兵與 Boss 傷害再 +45%' }
      ],
      5: [
        { id: 'corgi_musou', name: '短腿無雙', desc: '暴傷 +70%、無視護甲，對護盾 2.5x 粉碎傷害' },
        { id: 'crimson_comet', name: '赤兔彗星', desc: '攻速 +38%，命中爆出赤焰濺射並破隱' }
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
    trueSight: false,
    branches: {
      3: [
        { id: 'benevolence', name: '仁德賜福', desc: '鄰格友軍攻擊 +12%、攻速 +12%（加速破盾）' },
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
    desc: '全場暴擊率 +10%、破甲破盾強化',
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

// 敵軍資料（v1.3 加入 護盾泡澡球 / 隱形跳蚤刺客 / 醫療針筒兵）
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
  // v1.3 三大反制特種敵軍
  bubble_shield: {
    id: 'bubble_shield',
    name: '護盾泡澡球',
    hp: 155,
    shieldRatio: 0.85,
    speed: 55,
    armor: 6,
    reward: 17,
    radius: 23,
    isBoss: false,
    special: 'shield'
  },
  flea_assassin: {
    id: 'flea_assassin',
    name: '隱形跳蚤刺客',
    hp: 115,
    speed: 96,
    armor: 2,
    reward: 18,
    radius: 17,
    isBoss: false,
    stealth: true,
    special: 'stealth'
  },
  medic_syringe: {
    id: 'medic_syringe',
    name: '醫療針筒兵',
    hp: 165,
    speed: 60,
    armor: 4,
    reward: 20,
    radius: 21,
    isBoss: false,
    healer: true,
    healCd: 3.1,
    healRange: 145,
    healPct: 0.16,
    special: 'medic'
  },
  boss_dryer: {
    id: 'boss_dryer', name: '吹水機校尉', hp: 1450, shieldRatio: 0.25, speed: 44, armor: 12, reward: 115, radius: 34, isBoss: true
  },
  boss_clipper: {
    id: 'boss_clipper', name: '剪指甲將軍', hp: 3400, shieldRatio: 0.30, speed: 40, armor: 20, reward: 175, radius: 36, isBoss: true
  },
  boss_vet: {
    id: 'boss_vet', name: '五關魔王・白袍獸醫', hp: 7800, shieldRatio: 0.35, speed: 38, armor: 28, reward: 320, radius: 40, isBoss: true, healer: true, healCd: 4.5, healRange: 170, healPct: 0.08
  }
};

// 敵軍反制情報圖鑑
window.DG.ENEMY_INTEL = [
  {
    id: 'bubble_shield',
    tag: '🛡️ 護盾生態',
    tagCls: 'shield',
    name: '護盾泡澡球',
    mech: '自帶厚重虹彩泡泡盾，一般物理普攻僅造成 50% 破盾傷害；盾破瞬間會炸開並暈眩 0.6 秒。',
    counter: '反制：派「黃金獵犬・趙雲」或「疾風鍛煉」靠高頻連擊保底削盾，或靠暴擊／破甲／真傷（關羽威壓、張飛咆哮、柯基呂布無雙）打出 2.2x+ 碎盾！'
  },
  {
    id: 'flea_assassin',
    tag: '👻 隱形突襲',
    tagCls: 'stealth',
    name: '隱形跳蚤刺客',
    mech: '高速潛行突進，隱身期間一般犬將無法鎖定，放任不管會直接衝線偷咬祭壇。',
    counter: '反制：部署「邊牧・諸葛亮（天生八卦破隱）」，或幫任何前排犬將把「鷹眼鍛煉升至 +2」解鎖 👁️ 反隱光環；範圍震波與「主公灑肉乾」也能震出顯形！'
  },
  {
    id: 'medic_syringe',
    tag: '💉 後排治療',
    tagCls: 'medic',
    name: '醫療針筒兵',
    mech: '每 3 秒替周圍受傷友軍注入翠綠藥水（回復 16% 血量，對 Boss 亦有效），拖久了前排永遠打不死。',
    counter: '反制：把「柯基・呂布」或「趙雲」索敵策略切換為【專切特種】點殺後排，或用張飛《蛇矛裂傷》／諸葛亮《奇門易傷》掛上 50% 減療壓制！'
  }
];

// v1.5 經濟與連勝利息常數
window.DG.ECONOMY = {
  interestRate: 0.10,       // 無漏怪 10% 利息
  leakedRate: 0.05,         // 漏怪當波 5% 利息
  baseCap: 40,              // 基礎利息上限
  streakCapStep: 10,        // 每 1 連勝提高利息上限 +10
  maxCap: 100,              // 最高利息上限（6 連勝後存 1,000 肉乾躺領 100）
  leakedCap: 25,            // 漏怪當波利息上限
  earlyBase: 14,            // 提前開波基礎賞金
  earlyPerWave: 3,          // 每波額外提前開波賞金
  earlyPerEnemy: 3,         // 場上每隻殘留敵軍加碼賞金
  earlyMax: 85              // 單次提前開波賞金上限
};

// 15 波＋無盡試煉配置（第 2～4 波起循序登場三大特種敵軍，並附下波預警標籤）
window.DG.getWaveConfig = function(wave) {
  const scale = Math.pow(1.22, wave - 1);
  if (wave === 1) return { list: [{ t: 'slime', n: 8, gap: 0.65 }], scale: 1, threats: [] };
  if (wave === 2) return { list: [{ t: 'slime', n: 6, gap: 0.58 }, { t: 'bubble_shield', n: 3, gap: 0.95 }, { t: 'dryer', n: 3, gap: 0.66 }], scale, threats: ['shield'] };
  if (wave === 3) return { list: [{ t: 'clipper', n: 4, gap: 0.78 }, { t: 'medic_syringe', n: 3, gap: 0.92 }, { t: 'dryer', n: 6, gap: 0.60 }], scale, threats: ['medic'] };
  if (wave === 4) return { list: [{ t: 'slime', n: 6, gap: 0.56 }, { t: 'flea_assassin', n: 5, gap: 0.78 }, { t: 'shadow', n: 5, gap: 0.68 }], scale, threats: ['stealth'] };
  if (wave === 5) return { list: [{ t: 'bubble_shield', n: 4, gap: 0.76 }, { t: 'boss_dryer', n: 1, gap: 1.2 }, { t: 'medic_syringe', n: 2, gap: 0.92 }, { t: 'slime', n: 5, gap: 0.52 }], scale, bossName: '東嶺關・吹水機校尉', threats: ['shield', 'medic'] };
  if (wave === 6) return { list: [{ t: 'flea_assassin', n: 7, gap: 0.72 }, { t: 'shadow', n: 8, gap: 0.68 }, { t: 'bubble_shield', n: 4, gap: 0.95 }], scale, threats: ['stealth', 'shield'] };
  if (wave === 7) return { list: [{ t: 'clipper', n: 6, gap: 0.85 }, { t: 'medic_syringe', n: 5, gap: 0.95 }, { t: 'dryer', n: 10, gap: 0.58 }], scale, threats: ['medic'] };
  if (wave === 8) return { list: [{ t: 'bubble_shield', n: 7, gap: 0.78 }, { t: 'flea_assassin', n: 8, gap: 0.68 }, { t: 'medic_syringe', n: 4, gap: 0.95 }], scale, threats: ['shield', 'stealth', 'medic'] };
  if (wave === 9) return { list: [{ t: 'shadow', n: 12, gap: 0.58 }, { t: 'flea_assassin', n: 8, gap: 0.62 }, { t: 'dryer', n: 8, gap: 0.6 }], scale, threats: ['stealth'] };
  if (wave === 10) return { list: [{ t: 'bubble_shield', n: 6, gap: 0.75 }, { t: 'boss_clipper', n: 1, gap: 1.5 }, { t: 'medic_syringe', n: 4, gap: 0.95 }, { t: 'flea_assassin', n: 5, gap: 0.65 }], scale, bossName: '汜水關・剪指甲將軍', threats: ['shield', 'stealth', 'medic'] };
  if (wave === 11) return { list: [{ t: 'flea_assassin', n: 12, gap: 0.52 }, { t: 'bubble_shield', n: 7, gap: 0.72 }, { t: 'shadow', n: 10, gap: 0.55 }], scale, threats: ['stealth', 'shield'] };
  if (wave === 12) return { list: [{ t: 'clipper', n: 10, gap: 0.65 }, { t: 'medic_syringe', n: 7, gap: 0.8 }, { t: 'bubble_shield', n: 7, gap: 0.7 }], scale, threats: ['medic', 'shield'] };
  if (wave === 13) return { list: [{ t: 'flea_assassin', n: 10, gap: 0.55 }, { t: 'boss_dryer', n: 1, gap: 1.4 }, { t: 'medic_syringe', n: 5, gap: 0.85 }, { t: 'dryer', n: 10, gap: 0.52 }], scale, bossName: '滎陽城・隱刃醫療聯軍', threats: ['stealth', 'medic', 'shield'] };
  if (wave === 14) return { list: [{ t: 'bubble_shield', n: 10, gap: 0.62 }, { t: 'flea_assassin', n: 12, gap: 0.5 }, { t: 'medic_syringe', n: 6, gap: 0.78 }], scale, threats: ['shield', 'stealth', 'medic'] };
  if (wave === 15) return { list: [{ t: 'bubble_shield', n: 7, gap: 0.65 }, { t: 'boss_vet', n: 1, gap: 1.6 }, { t: 'medic_syringe', n: 5, gap: 0.85 }, { t: 'flea_assassin', n: 8, gap: 0.58 }], scale, bossName: '五關魔王・白袍獸醫', threats: ['shield', 'stealth', 'medic'] };

  // 無盡試煉（Wave 16+）
  const eScale = Math.pow(1.25, wave - 1);
  const bossPool = ['boss_dryer', 'boss_clipper', 'boss_vet'];
  const bossType = bossPool[wave % bossPool.length];
  return {
    list: [
      { t: 'bubble_shield', n: 6 + (wave % 4), gap: 0.62 },
      { t: 'flea_assassin', n: 7 + (wave % 5), gap: 0.52 },
      { t: 'medic_syringe', n: 4 + (wave % 3), gap: 0.8 },
      ...(wave % 2 === 0 ? [{ t: bossType, n: 1, gap: 1.4 }] : [])
    ],
    scale: eScale,
    bossName: wave % 2 === 0 ? `無盡試煉第 ${wave} 層・墨影強敵` : null,
    threats: ['shield', 'stealth', 'medic']
  };
};
