/* =========================================================
   犬關羽：墨影塔防 v1.6 — 資料庫（多關卡 / 鄰位羈絆 / 敵軍 / 鍛煉）
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1000;

  const ECON = {
    startGold: 190,
    startHp: 20,
    baseInterestRate: 0.10,
    baseInterestCap: 40,
    streakCapStep: 10,
    maxInterestCap: 100,
    leakInterestRate: 0.05,
    leakInterestCap: 25,
    perfectBonusBase: 12,
    earlyMaxBonus: 85,
    snackCooldown: 30,
    snackDuration: 6.5,
    adjDist: 255
  };

  // 六大三國犬將
  const HEROES = {
    guanyu: {
      id: "guanyu",
      name: "貴賓・關羽",
      title: "武聖 Rocky",
      role: "破甲重劈 / 範圍刀氣",
      cost: 75,
      color: "#2b8a62",
      dmg: 38,
      range: 185,
      rate: 1.05,
      crit: 0.18,
      splash: 54,
      armorBreak: 1.8,
      dmgType: "phys",
      desc: "招牌死亡斜眼震懾敵軍，青龍偃月刀自帶範圍掃擊與高額破盾暴擊，升滿 Lv.5 召喚環繞翡翠飛刃。",
      branches: {
        A: { name: "青龍刀聖", desc: "暴擊率 +16%、刀氣範圍 +28%，暴擊追加 1.5 倍碎盾真傷。" },
        B: { name: "武聖威壓", desc: "攻擊降敵 22% 移速並掛 35% 破甲，每 3 擊爆發全周翡翠衝擊波。" }
      }
    },
    zhaoyun: {
      id: "zhaoyun",
      name: "黃金獵犬・趙雲",
      title: "常山七進",
      role: "極速連刺 / 貫穿破盾",
      cost: 70,
      color: "#3b82c4",
      dmg: 22,
      range: 205,
      rate: 2.05,
      crit: 0.14,
      pierce: 2,
      dmgType: "phys",
      desc: "攻速全場最快、銀槍能一次貫穿多名敵人，高頻連擊專剋「護盾泡澡球」。",
      branches: {
        A: { name: "百鳥朝鳳槍", desc: "攻速 +32%、貫穿人數 +2，連擊削盾效率翻倍。" },
        B: { name: "七進七出", desc: "射程 +20%、對單體連刺疊加易傷，專殺高速刺客與後排。" }
      }
    },
    zhangfei: {
      id: "zhangfei",
      name: "柴犬・張飛",
      title: "燕人咆哮",
      role: "重擊控場 / 減療破防",
      cost: 75,
      color: "#c74628",
      dmg: 44,
      range: 165,
      rate: 0.85,
      crit: 0.12,
      splash: 72,
      stunChance: 0.22,
      antiHeal: true,
      dmgType: "phys",
      desc: "丈八蛇矛重砸大範圍震暈並掛上 50% 減療裂傷，克制醫療針筒兵補血；怒吼可炸出隱形刺客。",
      branches: {
        A: { name: "當陽雷吼", desc: "暈眩機率提升至 36%，每 4 擊發動範圍震波強制破隱 4 秒。" },
        B: { name: "蛇矛裂傷", desc: "命中附加 60% 減療與持續流血真傷，徹底封殺治療陣容。" }
      }
    },
    zhuge: {
      id: "zhuge",
      name: "邊牧・諸葛亮",
      title: "臥龍天雷",
      role: "天生反隱 / 連鎖雷電",
      cost: 85,
      color: "#2a7ab0",
      dmg: 29,
      range: 235,
      rate: 1.15,
      crit: 0.12,
      chain: 3,
      trueSight: true,
      slow: 0.26,
      antiHeal: true,
      dmgType: "lightning",
      desc: "天生八卦反隱光環照出所有隱形跳蚤；羽扇引動連鎖天雷減速敵軍，在「汜水關滑道」享 +30% 雷傷神效！",
      branches: {
        A: { name: "九霄狂雷", desc: "連鎖目標 +2、雷電傷害 +30%，潮濕泡泡區觸發雙倍麻痺。" },
        B: { name: "奇門八卦陣", desc: "反隱範圍 +25%、全場減速提升至 38% 並附加 25% 易傷與減療。" }
      }
    },
    lubu: {
      id: "lubu",
      name: "柯基・呂布",
      title: "無雙斬殺",
      role: "超遠狙殺 / 殘血處決",
      cost: 95,
      color: "#9a2b3e",
      dmg: 68,
      range: 255,
      rate: 0.72,
      crit: 0.26,
      executePct: 0.18,
      dmgType: "true",
      desc: "底盤最低殺氣最重，方天畫戟超遠距離打出高暴擊真實傷害，並直接斬殺殘血敵軍與特種目標。",
      branches: {
        A: { name: "鬼神斬殺", desc: "斬殺線提高至 26% 血量，擊殺後 3 秒內攻速暴漲 45%。" },
        B: { name: "方天滅世", desc: "暴擊傷害 +45%、畫戟落地附帶猩紅衝擊波並無視護盾減傷。" }
      }
    },
    liubei: {
      id: "liubei",
      name: "薩摩耶・劉備",
      title: "仁德招財",
      role: "友軍光環 / 肉乾紅利",
      cost: 65,
      color: "#d4982a",
      dmg: 18,
      range: 215,
      rate: 1.1,
      crit: 0.1,
      auraAtk: 0.16,
      auraSpd: 0.12,
      goldBonus: 2,
      dmgType: "phys",
      desc: "微笑天使光環替周圍友軍全面增傷加速，每次擊殺額外掉肉乾，更是啟動「桃園三結義」的靈魂核心。",
      branches: {
        A: { name: "仁德盛世", desc: "光環範圍擴大並提供 +26% 攻擊、+18% 攻速，鄰位觸發強化連攜。" },
        B: { name: "漢室財源", desc: "範圍內敵軍陣亡額外掉落 +5 肉乾，波末額外增加 15 肉乾軍餉。" }
      }
    }
  };

  // RO 風格四大鍛煉項目
  const FORGE_ITEMS = [
    { id: "str", name: "💪 剛力鍛煉", max: 5, baseCost: 30, stepCost: 18, desc: "每階攻擊力 +16%" },
    { id: "agi", name: "💨 疾風鍛煉", max: 5, baseCost: 30, stepCost: 18, desc: "每階攻速 +13%" },
    { id: "luk", name: "✨ 破陣鍛煉", max: 5, baseCost: 35, stepCost: 20, desc: "每階暴擊率 +6%、暴傷 +15%" },
    { id: "eye", name: "👁️ 鷹眼鍛煉", max: 4, baseCost: 32, stepCost: 20, desc: "射程 +10%；達 +2 覺醒反隱" }
  ];

  // 敵軍圖鑑與屬性
  const ENEMIES = {
    slime: {
      id: "slime",
      name: "泡泡史萊姆",
      sprite: "enemy_slime",
      hp: 82,
      speed: 64,
      gold: 11,
      dmg: 1,
      scale: 0.92,
      tag: "基礎前排",
      desc: "成群結隊湧入的粉紅沐浴泡，單體脆弱但數量多，適合用來練刀氣與連擊。"
    },
    dryer: {
      id: "dryer",
      name: "憤怒吹風機",
      sprite: "enemy_dryer",
      hp: 135,
      speed: 78,
      gold: 15,
      dmg: 1,
      scale: 1.0,
      tag: "高速突進",
      desc: "所有狗狗的天敵！移速偏快且噪音惱人，建議用諸葛亮減速或張飛震暈。"
    },
    clipper: {
      id: "clipper",
      name: "機械指甲剪",
      sprite: "enemy_clipper",
      hp: 245,
      speed: 52,
      gold: 20,
      dmg: 2,
      armor: 0.22,
      scale: 1.08,
      tag: "重甲單位",
      desc: "厚實鐵甲減免 22% 物理傷害，交給關羽破甲、呂布真傷或諸葛亮天雷處理。"
    },
    shadow: {
      id: "shadow",
      name: "墨影兵卒",
      sprite: "enemy_shadow",
      hp: 195,
      speed: 68,
      gold: 17,
      dmg: 1,
      scale: 1.04,
      tag: "均衡精銳",
      desc: "墨影魔王麾下主力步兵，攻防均衡且常伴隨特種兵推進。"
    },
    shield: {
      id: "shield",
      name: "🛡️ 護盾泡澡球",
      sprite: "enemy_shield",
      hp: 175,
      shield: 155,
      speed: 55,
      gold: 24,
      dmg: 2,
      scale: 1.06,
      special: "shield",
      tag: "特種・護盾",
      desc: "【反制要點】護盾存在時普通物理只剩 52% 傷害，破盾瞬間暈眩 0.65 秒。用趙雲高頻連擊、關羽暴擊破甲或呂布真傷快速碎盾！"
    },
    assassin: {
      id: "assassin",
      name: "👻 隱形跳蚤刺客",
      sprite: "enemy_assassin",
      hp: 138,
      speed: 96,
      gold: 25,
      dmg: 2,
      stealth: true,
      scale: 0.96,
      special: "assassin",
      tag: "特種・潛行",
      desc: "【反制要點】全程隱形高速衝刺，一般犬將無法瞄準！務必部署邊牧諸葛亮、或將任意犬將「鷹眼鍛煉點至 +2」覺醒反隱，危急時開主公灑肉乾炸出。"
    },
    medic: {
      id: "medic",
      name: "💉 醫療針筒兵",
      sprite: "enemy_medic",
      hp: 170,
      speed: 58,
      gold: 26,
      dmg: 2,
      healer: true,
      scale: 1.04,
      special: "medic",
      tag: "特種・治療",
      desc: "【反制要點】每 3 秒替周圍友軍回復 16% 血量！將呂布或趙雲索敵切至【💉 專切特種】點名狙殺，或用張飛／諸葛亮掛 50% 減療。"
    },
    boss_dryer: {
      id: "boss_dryer",
      name: "🔥 吹水機校尉（第5波頭目）",
      sprite: "enemy_dryer",
      hp: 1450,
      shield: 520,
      speed: 44,
      gold: 135,
      dmg: 5,
      boss: true,
      scale: 1.65,
      tag: "五關守將",
      desc: "身披熱風護盾的巨型吹水機頭目，善用連攜羈絆與灑肉乾爆發集火破盾。"
    },
    boss_clipper: {
      id: "boss_clipper",
      name: "⚔️ 剪指甲將軍（第10波頭目）",
      sprite: "enemy_clipper",
      hp: 3100,
      shield: 950,
      speed: 40,
      gold: 185,
      dmg: 6,
      armor: 0.25,
      boss: true,
      scale: 1.72,
      tag: "十關重甲頭目",
      desc: "厚甲巨剪配高額護盾，沒帶破甲或真傷極難啃動。"
    },
    boss_vet: {
      id: "boss_vet",
      name: "👑 終極・墨影魔王（第15波頭目）",
      sprite: "boss_vet",
      hp: 6400,
      shield: 1950,
      speed: 37,
      gold: 300,
      dmg: 10,
      healer: true,
      boss: true,
      scale: 1.85,
      tag: "終極魔王",
      desc: "統御全場墨影與洗澡惡夢的紫焰魔王，兼具厚盾與回血能力，全力開火守護武聖祭壇！"
    }
  };

  // 建立 15 波配置工具
  function makeWaves(stageType) {
    const isBath = stageType === "bathhouse";
    return [
      { groups: [{ t: "slime", n: isBath ? 10 : 8, iv: 0.78 }] },
      { groups: [{ t: "slime", n: 7, iv: 0.68 }, { t: "shield", n: isBath ? 3 : 2, iv: 1.15 }] },
      { groups: [{ t: "dryer", n: isBath ? 8 : 6, iv: 0.72 }, { t: "medic", n: 2, iv: 1.5 }] },
      { groups: [{ t: "shadow", n: 7, iv: 0.72 }, { t: "assassin", n: isBath ? 5 : 4, iv: 0.95 }] },
      { groups: [{ t: "slime", n: 6, iv: 0.6 }, { t: "boss_dryer", n: 1, iv: 2.2 }, { t: "medic", n: 2, iv: 1.4 }] },
      { groups: [{ t: "clipper", n: 6, iv: 0.95 }, { t: "shield", n: isBath ? 5 : 4, iv: 1.05 }] },
      { groups: [{ t: "dryer", n: 10, iv: 0.56 }, { t: "assassin", n: 5, iv: 0.85 }] },
      { groups: [{ t: "shadow", n: 8, iv: 0.68 }, { t: "medic", n: 4, iv: 1.15 }, { t: "shield", n: 4, iv: 1.0 }] },
      { groups: [{ t: "clipper", n: 8, iv: 0.82 }, { t: "assassin", n: 6, iv: 0.75 }, { t: "dryer", n: 6, iv: 0.6 }] },
      { groups: [{ t: "shield", n: 4, iv: 0.95 }, { t: "boss_clipper", n: 1, iv: 2.4 }, { t: "medic", n: 3, iv: 1.2 }] },
      { groups: [{ t: "slime", n: 14, iv: 0.42 }, { t: "assassin", n: 7, iv: 0.68 }, { t: "shield", n: 5, iv: 0.9 }] },
      { groups: [{ t: "clipper", n: 9, iv: 0.75 }, { t: "medic", n: 5, iv: 1.0 }, { t: "shadow", n: 8, iv: 0.6 }] },
      { groups: [{ t: "dryer", n: 12, iv: 0.48 }, { t: "shield", n: 7, iv: 0.8 }, { t: "assassin", n: 6, iv: 0.68 }] },
      { groups: [{ t: "clipper", n: 10, iv: 0.68 }, { t: "medic", n: 5, iv: 0.92 }, { t: "shield", n: 6, iv: 0.82 }, { t: "assassin", n: 6, iv: 0.68 }] },
      { groups: [{ t: "shield", n: 5, iv: 0.85 }, { t: "medic", n: 4, iv: 1.05 }, { t: "boss_vet", n: 1, iv: 2.5 }, { t: "assassin", n: 6, iv: 0.72 }] }
    ];
  }

  // 戰役關卡定義（800 x 1000 座標系，精準對齊兩張手繪全景圖）
  const STAGES = [
    {
      id: "courtyard",
      index: 1,
      name: "第一關・東嶺關竹林古庭",
      shortName: "東嶺關",
      mapSprite: "map_courtyard",
      unlocked: true,
      startGold: 190,
      themeDesc: "經典 S 型古道與中央荷花錦鯉池，視野開闊、適合練習連勝利息與鄰位三國犬絆站位。",
      mechanicLabel: "🌿 經典古道：無地形減益，專注佈陣",
      mechanicType: "classic",
      // 沿龍柱山門 -> 繞行荷花池 -> 抵八角祭壇
      path: [
        { x: 400, y: 175 },
        { x: 400, y: 315 },
        { x: 220, y: 355 },
        { x: 185, y: 505 },
        { x: 225, y: 650 },
        { x: 565, y: 660 },
        { x: 585, y: 745 },
        { x: 400, y: 855 }
      ],
      pads: [
        { id: 0, x: 280, y: 270 },
        { id: 1, x: 525, y: 270 },
        { id: 2, x: 325, y: 405 },
        { id: 3, x: 525, y: 405 },
        { id: 4, x: 310, y: 555 },
        { id: 5, x: 515, y: 555 },
        { id: 6, x: 115, y: 605 },
        { id: 7, x: 675, y: 620 },
        { id: 8, x: 255, y: 760 },
        { id: 9, x: 515, y: 790 }
      ],
      slipZones: [],
      waves: makeWaves("courtyard")
    },
    {
      id: "bathhouse",
      index: 2,
      name: "第二關・汜水關濕滑澡堂",
      shortName: "汜水關",
      mapSprite: "map_bathhouse",
      unlocked: true,
      startGold: 215,
      themeDesc: "皇家御犬溫泉澡堂！石板佈滿湧出的泡泡滑道，敵軍踩上會高速打滑衝鋒，卻同時成為雷電系犬將的絕佳靶場。",
      mechanicLabel: "🫧 泡泡滑道：踩入移速 +40%，受⚡雷傷 +30%",
      mechanicType: "bath",
      // 精準貼合 map_bathhouse.jpg 的石板通道與三處泡泡積水區
      path: [
        { x: 400, y: 175 },
        { x: 400, y: 335 },
        { x: 305, y: 385 },
        { x: 425, y: 420 },
        { x: 372, y: 518 },
        { x: 345, y: 645 },
        { x: 510, y: 658 },
        { x: 515, y: 725 },
        { x: 400, y: 840 }
      ],
      pads: [
        { id: 0, x: 282, y: 295 },
        { id: 1, x: 518, y: 295 },
        { id: 2, x: 558, y: 392 },
        { id: 3, x: 235, y: 465 },
        { id: 4, x: 290, y: 565 },
        { id: 5, x: 432, y: 600 },
        { id: 6, x: 635, y: 560 },
        { id: 7, x: 262, y: 735 },
        { id: 8, x: 615, y: 745 },
        { id: 9, x: 372, y: 718 }
      ],
      // 三大泡泡滑道區（對應澡堂圖左上、左下、右下三灘泡泡水）
      slipZones: [
        { x: 300, y: 385, r: 58 },
        { x: 345, y: 648, r: 58 },
        { x: 512, y: 660, r: 64 }
      ],
      waves: makeWaves("bathhouse")
    },
    {
      id: "xingyang",
      index: 3,
      name: "第三關・滎陽城雙岔石橋",
      shortName: "滎陽城",
      unlocked: false,
      themeDesc: "左右雙出怪口夾擊中央石橋，考驗雙線分兵與跨橋狙殺（即將開放）。",
      mechanicLabel: "🌉 籌備中：雙路出怪地形"
    },
    {
      id: "luoyang",
      index: 4,
      name: "第四關・洛陽夜燈機關街",
      shortName: "洛陽街",
      unlocked: false,
      themeDesc: "夜市花燈長街內建可手動觸發的「滾木礌石」互動機關（即將開放）。",
      mechanicLabel: "🏮 籌備中：互動戰場機關"
    }
  ];

  // v1.6 三國犬絆站位光環定義
  const BONDS = [
    {
      id: "taoyuan",
      name: "桃園三結義",
      members: ["guanyu", "zhangfei", "liubei"],
      needAdj: true,
      desc: "關羽＋張飛＋劉備同時在場（鄰位升級金絆）：全體攻擊 +18%、暴擊 +10%，關羽與張飛鄰位每 3 擊同步觸發連攜翡翠刀氣！"
    },
    {
      id: "tigers",
      name: "蜀漢虎將",
      members: ["guanyu", "zhaoyun", "zhangfei"],
      minCount: 2,
      needAdj: true,
      desc: "關羽／趙雲／張飛任 2 位以上相鄰站位：鄰位虎將攻速 +15%、破甲碎盾傷害 +22%。"
    },
    {
      id: "wolong",
      name: "臥龍神算",
      members: ["zhuge"],
      needAdj: true,
      desc: "諸葛亮與任一友軍相鄰站位：諸葛亮雷傷 +18%，鄰近友軍攻速 +12% 並共享部分破隱視野。"
    },
    {
      id: "wushuang",
      name: "無雙鬼神",
      members: ["lubu"],
      needAdj: false,
      desc: "呂布周圍有劉備鄰近時斬殺門檻升至 28%；周圍無任何鄰居時啟動「獨行無雙」攻速 +20%。"
    }
  ];

  return {
    MAP_W,
    MAP_H,
    ECON,
    HEROES,
    FORGE_ITEMS,
    ENEMIES,
    STAGES,
    BONDS,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
