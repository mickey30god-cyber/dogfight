/* =========================================================
   犬關羽：墨影塔防 v1.9 — 精簡數據與 RO 怪物卡片資料庫
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1000;

  const ECON = {
    startGold: 200,
    startHp: 20,
    baseInterestRate: 0.10,
    baseInterestCap: 40,
    streakCapStep: 10,
    maxInterestCap: 100,
    leakInterestRate: 0.05,
    leakInterestCap: 25,
    perfectBonusBase: 14,
    earlyMaxBonus: 90,
    snackCooldown: 28,
    snackDuration: 6.5,
    adjDist: 190,
    moveCostBattle: 20
  };

  // 戰術石座符文（極簡 1 行能力）
  const RUNES = {
    vanguard: { id: "vanguard", icon: "⚔️", short: "破陣", color: "#e68a2e", stat: "碎盾・破甲 +35%" },
    watch:    { id: "watch",    icon: "👁️", short: "瞭望", color: "#3b9eff", stat: "射程 +22%" },
    swift:    { id: "swift",    icon: "💨", short: "疾風", color: "#2bc48a", stat: "攻速 +18%" },
    nexus:    { id: "nexus",    icon: "✨", short: "聚靈", color: "#f5c43d", stat: "光環 +25% · 攻速 +12%" },
    lone:     { id: "lone",     icon: "🔥", short: "孤峰", color: "#e84855", stat: "暴傷 +35%（呂布獨行位）" },
    choke:    { id: "choke",    icon: "💥", short: "咽喉", color: "#c95b3c", stat: "暈眩・減療 +25%" },
    normal:   { id: "normal",   icon: "◆",  short: "主力", color: "#d4a64a", stat: "彎道主力輸出位" }
  };

  // v1.9 RO 怪物卡片資料庫（每隻犬將 2 格武器卡槽自由插拔！）
  const CARDS = {
    card_slime: {
      id: "card_slime", name: "泡泡史萊姆卡", icon: "🫧", rarity: "common",
      stat: "射程 +16% · 緩速 18%",
      eff: { range: 0.16, slow: 0.18 }
    },
    card_clipper: {
      id: "card_clipper", name: "機械指甲剪卡", icon: "✂️", rarity: "rare",
      stat: "無視物防 +35%",
      eff: { armorPen: 0.35 }
    },
    card_shield: {
      id: "card_shield", name: "護盾泡澡球卡", icon: "🛡️", rarity: "rare",
      stat: "碎盾傷害 +50%",
      eff: { shieldMult: 0.50 }
    },
    card_assassin: {
      id: "card_assassin", name: "隱形跳蚤卡", icon: "👻", rarity: "rare",
      stat: "攻速 +22% · 暴率 +8%",
      eff: { rate: 0.22, crit: 0.08 }
    },
    card_medic: {
      id: "card_medic", name: "醫療針筒兵卡", icon: "💉", rarity: "rare",
      stat: "攻擊 +15% · 減療 60%",
      eff: { dmg: 0.15, antiHeal: 0.60 }
    },
    card_boss_dryer: {
      id: "card_boss_dryer", name: "吹水機校尉卡", icon: "🔥", rarity: "epic",
      stat: "攻擊 +28% · 暴傷 +55%",
      eff: { dmg: 0.28, critMult: 0.55 }
    },
    card_boss_clipper: {
      id: "card_boss_clipper", name: "剪指甲將軍卡", icon: "⚔️", rarity: "epic",
      stat: "無視防禦 50% · 攻 +25%",
      eff: { armorPen: 0.50, dmg: 0.25 }
    },
    card_boss_vet: {
      id: "card_boss_vet", name: "墨影魔王卡", icon: "👑", rarity: "legend",
      stat: "攻速 +25% · 攻 +25% · 👁️反隱",
      eff: { dmg: 0.25, rate: 0.25, trueSight: true }
    }
  };

  // 六大三國犬將（極簡能力標籤，拒絕小作文）
  const HEROES = {
    guanyu: {
      id: "guanyu", name: "關羽", fullName: "貴賓・關羽",
      tag: "🐉 破甲・大刀氣", combo: "掛50%破甲 → 趙雲/張飛 +25%傷",
      cost: 80, color: "#22a86e",
      dmg: 48, range: 175, rate: 0.94, crit: 0.20, splash: 74, armorBreak: 0.50, dmgType: "phys",
      branches: {
        A: { name: "青龍無雙", stat: "暴+18% · 暴傷+40% · 3擊真傷" },
        B: { name: "武聖威壓", stat: "範圍+30% · 破甲70% · 緩28%" }
      }
    },
    zhaoyun: {
      id: "zhaoyun", name: "趙雲", fullName: "黃金獵犬・趙雲",
      tag: "⚡ 極速・碎盾", combo: "碎盾 → 呂布自動跨場追擊",
      cost: 75, color: "#3888db",
      dmg: 21, range: 215, rate: 2.38, crit: 0.14, pierce: 3, dmgType: "phys",
      branches: {
        A: { name: "百鳥朝鳳", stat: "速+30% · 貫穿5敵" },
        B: { name: "龍膽穿雲", stat: "程+22% · 單體易傷+35%" }
      }
    },
    zhangfei: {
      id: "zhangfei", name: "張飛", fullName: "柴犬・張飛",
      tag: "💥 暈眩・封療", combo: "80%封療 · 打破甲 +25%傷",
      cost: 80, color: "#d94b2b",
      dmg: 54, range: 150, rate: 0.80, crit: 0.12, splash: 86, stunChance: 0.36, antiHeal: 0.80, dmgType: "phys",
      branches: {
        A: { name: "當陽雷吼", stat: "暈48%/1秒 · 3擊破隱" },
        B: { name: "丈八裂矛", stat: "範圍+30% · 100%封療流血" }
      }
    },
    zhuge: {
      id: "zhuge", name: "諸葛亮", fullName: "邊牧・諸葛亮",
      tag: "👁️ 反隱・引雷", combo: "掛感電 → 物理命中引雷爆",
      cost: 90, color: "#228be6",
      dmg: 32, range: 245, rate: 1.08, crit: 0.12, chain: 4, trueSight: true, slow: 0.34, dmgType: "lightning",
      branches: {
        A: { name: "九霄狂雷", stat: "6連鎖 · 雷+35% · 滑道麻痺" },
        B: { name: "奇門八卦", stat: "程+25% · 掛易傷+30%" }
      }
    },
    lubu: {
      id: "lubu", name: "呂布", fullName: "柯基・呂布",
      tag: "⚔️ 真傷・斬殺", combo: "孤峰速+30% · 碎盾自動落戟",
      cost: 105, color: "#b0253f",
      dmg: 96, range: 280, rate: 0.58, crit: 0.28, executePct: 0.20, dmgType: "true",
      branches: {
        A: { name: "鬼神連斬", stat: "28%斬殺 · 殺敵速+60%" },
        B: { name: "方天滅世", stat: "暴傷+60% · 十字濺射碎盾" }
      }
    },
    liubei: {
      id: "liubei", name: "劉備", fullName: "薩摩耶・劉備",
      tag: "✨ 光環・招財", combo: "周圍+30%攻/+22%速 · 殺敵+🍖4",
      cost: 70, color: "#e09f24",
      dmg: 14, range: 225, rate: 0.95, crit: 0.08, auraAtk: 0.30, auraSpd: 0.22, goldBonus: 4, dmgType: "phys",
      branches: {
        A: { name: "仁德盛世", stat: "光環+45%攻/+32%速/+12%暴" },
        B: { name: "漢室財源", stat: "殺敵+🍖8 · 波末+🍖30" }
      }
    }
  };

  const FORGE_ITEMS = [
    { id: "str", icon: "💪", short: "剛力", max: 5, baseCost: 35, stepCost: 22, stat: "攻+18%" },
    { id: "agi", icon: "💨", short: "疾風", max: 5, baseCost: 35, stepCost: 22, stat: "速+14%" },
    { id: "luk", icon: "✨", short: "破陣", max: 5, baseCost: 38, stepCost: 24, stat: "暴+7%" },
    { id: "eye", icon: "👁️", short: "鷹眼", max: 4, baseCost: 35, stepCost: 24, stat: "程+11%/+2反隱" }
  ];

  const ENEMIES = {
    slime: {
      id: "slime", name: "泡泡史萊姆", sprite: "enemy_slime",
      hp: 95, speed: 66, gold: 10, dmg: 1, scale: 0.92,
      dropCard: "card_slime", dropRate: 0.04,
      tag: "人海前排", counter: "剋星：🐉關羽 / 💥張飛"
    },
    dryer: {
      id: "dryer", name: "憤怒吹風機", sprite: "enemy_dryer",
      hp: 155, speed: 86, gold: 14, dmg: 1, scale: 1.0, magRes: 0.25,
      tag: "高速・25%雷抗", counter: "剋星：💥張飛暈眩 / 👁️諸葛緩速"
    },
    clipper: {
      id: "clipper", name: "機械指甲剪", sprite: "enemy_clipper",
      hp: 315, speed: 50, gold: 20, dmg: 2, armor: 0.48, scale: 1.1,
      dropCard: "card_clipper", dropRate: 0.16,
      tag: "48%高物防", counter: "剋星：🐉關羽破甲 / 👁️天雷 / ⚔️呂布"
    },
    shadow: {
      id: "shadow", name: "墨影兵卒", sprite: "enemy_shadow",
      hp: 250, speed: 70, gold: 16, dmg: 1, armor: 0.22, magRes: 0.20, scale: 1.05,
      tag: "雙抗精銳", counter: "剋星：✨劉備光環＋⚡感電引雷"
    },
    shield: {
      id: "shield", name: "🛡️ 護盾泡澡球", sprite: "enemy_shield",
      hp: 215, shield: 240, speed: 54, gold: 23, dmg: 2, scale: 1.08, special: "shield",
      dropCard: "card_shield", dropRate: 0.20,
      tag: "厚盾減傷", counter: "剋星：⚡趙雲碎盾 → ⚔️呂布追擊"
    },
    assassin: {
      id: "assassin", name: "👻 隱形跳蚤刺客", sprite: "enemy_assassin",
      hp: 180, speed: 102, gold: 24, dmg: 2, stealth: true, scale: 0.96, special: "assassin",
      dropCard: "card_assassin", dropRate: 0.20,
      tag: "高速隱形", counter: "剋星：👁️諸葛亮 / 鷹眼+2 / 🥩灑肉乾"
    },
    medic: {
      id: "medic", name: "💉 醫療針筒兵", sprite: "enemy_medic",
      hp: 225, speed: 56, gold: 25, dmg: 2, healer: true, scale: 1.06, special: "medic",
      dropCard: "card_medic", dropRate: 0.22,
      tag: "群體強奶22%", counter: "剋星：💥張飛封療 / ⚔️呂布【特種】"
    },
    boss_dryer: {
      id: "boss_dryer", name: "🔥 吹水機校尉", sprite: "enemy_dryer",
      hp: 2050, shield: 820, speed: 46, gold: 135, dmg: 5, boss: true, scale: 1.65,
      dropCard: "card_boss_dryer", dropRate: 1.0,
      tag: "第5波頭目・必掉紫卡", counter: "半血狂暴再盾｜開🥩灑肉乾集火"
    },
    boss_clipper: {
      id: "boss_clipper", name: "⚔️ 剪指甲將軍", sprite: "enemy_clipper",
      hp: 4900, shield: 1650, speed: 40, gold: 190, dmg: 7, armor: 0.50, boss: true, scale: 1.75,
      dropCard: "card_boss_clipper", dropRate: 1.0,
      tag: "第10波頭目・必掉紫卡", counter: "50%重甲｜須🐉關羽破甲＋⚔️呂布真傷"
    },
    boss_vet: {
      id: "boss_vet", name: "👑 墨影魔王", sprite: "boss_vet",
      hp: 10200, shield: 3400, speed: 37, gold: 320, dmg: 12, armor: 0.30, magRes: 0.25,
      healer: true, boss: true, scale: 1.9,
      dropCard: "card_boss_vet", dropRate: 1.0,
      tag: "第15波魔王・必掉金卡", counter: "半血強奶再盾｜💥張飛封療＋🔄移位追擊"
    }
  };

  function makeWaves(stageType) {
    const b = stageType === "bathhouse";
    return [
      { groups: [{ t: "slime", n: b ? 11 : 9, iv: 0.72 }] },
      { groups: [{ t: "slime", n: 6, iv: 0.62 }, { t: "shield", n: b ? 3 : 2, iv: 1.05 }] },
      { groups: [{ t: "dryer", n: 6, iv: 0.65 }, { t: "medic", n: 2, iv: 1.35 }, { t: "slime", n: 6, iv: 0.55 }] },
      { groups: [{ t: "shadow", n: 6, iv: 0.68 }, { t: "assassin", n: b ? 6 : 5, iv: 0.85 }] },
      { groups: [{ t: "shield", n: 3, iv: 0.9 }, { t: "boss_dryer", n: 1, iv: 2.0 }, { t: "medic", n: 2, iv: 1.3 }, { t: "dryer", n: 4, iv: 0.6 }] },
      { groups: [{ t: "clipper", n: 6, iv: 0.86 }, { t: "shield", n: 5, iv: 0.90 }, { t: "medic", n: 2, iv: 1.2 }] },
      { groups: [{ t: "dryer", n: 10, iv: 0.48 }, { t: "assassin", n: 7, iv: 0.70 }] },
      { groups: [{ t: "clipper", n: 6, iv: 0.78 }, { t: "medic", n: 4, iv: 1.02 }, { t: "shield", n: 5, iv: 0.85 }, { t: "shadow", n: 6, iv: 0.6 }] },
      { groups: [{ t: "assassin", n: 11, iv: 0.58 }, { t: "dryer", n: 9, iv: 0.48 }] },
      { groups: [{ t: "shield", n: 4, iv: 0.82 }, { t: "boss_clipper", n: 1, iv: 2.2 }, { t: "medic", n: 3, iv: 1.1 }, { t: "assassin", n: 5, iv: 0.68 }] },
      { groups: [{ t: "slime", n: 16, iv: 0.36 }, { t: "shield", n: 7, iv: 0.76 }, { t: "assassin", n: 8, iv: 0.60 }] },
      { groups: [{ t: "clipper", n: 12, iv: 0.64 }, { t: "medic", n: 6, iv: 0.88 }, { t: "shadow", n: 8, iv: 0.55 }] },
      { groups: [{ t: "dryer", n: 14, iv: 0.42 }, { t: "shield", n: 8, iv: 0.72 }, { t: "assassin", n: 9, iv: 0.54 }] },
      { groups: [{ t: "boss_dryer", n: 1, iv: 1.5 }, { t: "clipper", n: 10, iv: 0.62 }, { t: "medic", n: 5, iv: 0.84 }, { t: "assassin", n: 8, iv: 0.56 }] },
      { groups: [{ t: "shield", n: 6, iv: 0.74 }, { t: "boss_vet", n: 1, iv: 2.0 }, { t: "medic", n: 5, iv: 0.88 }, { t: "clipper", n: 7, iv: 0.66 }, { t: "assassin", n: 8, iv: 0.58 }] }
    ];
  }

  const STAGES = [
    {
      id: "courtyard", index: 1, name: "第一關・東嶺關古庭", shortName: "東嶺關",
      mapSprite: "map_courtyard", unlocked: true, startGold: 200,
      mechanicLabel: "✨ 9座符文石座｜前破陣・中聚靈・孤峰・後咽喉",
      mechanicType: "classic",
      path: [
        { x: 400, y: 210 }, { x: 400, y: 315 }, { x: 148, y: 332 },
        { x: 142, y: 668 }, { x: 658, y: 682 }, { x: 656, y: 792 },
        { x: 555, y: 846 }, { x: 400, y: 846 }
      ],
      pads: [
        { id: 0, x: 272, y: 262, rune: "vanguard", tag: "門左破陣" },
        { id: 1, x: 405, y: 382, rune: "watch",    tag: "池北瞭望" },
        { id: 2, x: 234, y: 486, rune: "swift",    tag: "池西疾風" },
        { id: 3, x: 76,  y: 360, rune: "lone",     tag: "西竹孤峰" },
        { id: 4, x: 238, y: 604, rune: "normal",   tag: "西南彎道" },
        { id: 5, x: 400, y: 616, rune: "nexus",    tag: "荷池聚靈" },
        { id: 6, x: 564, y: 606, rune: "swift",    tag: "池東疾風" },
        { id: 7, x: 386, y: 746, rune: "normal",   tag: "祭壇北衛" },
        { id: 8, x: 572, y: 756, rune: "choke",    tag: "東南咽喉" }
      ],
      slipZones: [],
      waves: makeWaves("courtyard")
    },
    {
      id: "bathhouse", index: 2, name: "第二關・汜水關澡堂", shortName: "汜水關",
      mapSprite: "map_bathhouse", unlocked: true, startGold: 225,
      mechanicLabel: "🫧 泡泡滑道｜敵速 +40% · ⚡雷傷 +45%",
      mechanicType: "bath",
      path: [
        { x: 400, y: 235 }, { x: 400, y: 348 }, { x: 288, y: 395 },
        { x: 345, y: 442 }, { x: 625, y: 448 }, { x: 632, y: 546 },
        { x: 495, y: 668 }, { x: 338, y: 656 }, { x: 216, y: 762 },
        { x: 276, y: 838 }, { x: 400, y: 846 }
      ],
      pads: [
        { id: 0, x: 282, y: 302, rune: "vanguard", tag: "門左破陣" },
        { id: 1, x: 495, y: 368, rune: "swift",    tag: "門右疾風" },
        { id: 2, x: 210, y: 484, rune: "watch",    tag: "西廊瞭望" },
        { id: 3, x: 374, y: 548, rune: "nexus",    tag: "泉畔聚靈" },
        { id: 4, x: 548, y: 536, rune: "normal",   tag: "東廊彎道" },
        { id: 5, x: 728, y: 448, rune: "lone",     tag: "東竹孤峰" },
        { id: 6, x: 344, y: 732, rune: "choke",    tag: "泡口咽喉" },
        { id: 7, x: 564, y: 744, rune: "watch",    tag: "東南瞭望" },
        { id: 8, x: 124, y: 782, rune: "normal",   tag: "西南守衛" }
      ],
      slipZones: [
        { x: 288, y: 395, r: 54 },
        { x: 495, y: 668, r: 62 },
        { x: 338, y: 656, r: 56 }
      ],
      waves: makeWaves("bathhouse")
    },
    { id: "xingyang", index: 3, name: "第三關・滎陽城長橋", shortName: "滎陽城", unlocked: false, mechanicLabel: "🌉 籌備中" },
    { id: "luoyang",  index: 4, name: "第四關・洛陽夜燈街", shortName: "洛陽街", unlocked: false, mechanicLabel: "🏮 籌備中" }
  ];

  return {
    MAP_W, MAP_H, ECON, RUNES, CARDS, HEROES, FORGE_ITEMS, ENEMIES, STAGES,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
