/* =========================================================
   犬關羽：墨影塔防 v1.7 — 戰術資料庫
   雙線分岔 / 12戰術石座 / 六犬鮮明分工 / 高壓15波 / 明確輔助數值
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
    adjDist: 205,
    moveCostBattle: 20 // 整備期免費移動；戰鬥中緊急調度僅需 20 肉乾
  };

  // 六大三國犬將：鮮明分工、數值與招式極端化區隔
  const HEROES = {
    guanyu: {
      id: "guanyu",
      name: "貴賓・關羽",
      title: "武聖破甲",
      role: "大扇形青龍刀氣 / 破甲清群",
      cost: 80,
      color: "#22a86e",
      dmg: 48,
      range: 170,
      rate: 0.92,
      crit: 0.20,
      splash: 72,
      armorBreak: 0.45, // 命中直接削掉敵方 45% 物防！
      dmgType: "phys",
      skillTag: "🐉 每3擊釋放「青龍偃月衝擊波」橫掃重甲群敵",
      desc: "【定位：近中程破甲清場】青龍刀氣掃擊寬廣扇面並直接削弱 45% 護甲，專打高物防「機械指甲剪」與成群小怪，但射程偏短需佔領轉角或中樞。",
      branches: {
        A: { name: "青龍無雙斬", desc: "暴擊率 +18%、暴傷 +40%，每 3 擊青龍波改為無視護甲真傷並碎盾。" },
        B: { name: "武聖威壓陣", desc: "刀氣半徑 +30%、命中掛 65% 破甲與 28% 緩速，替全隊打開輸出缺口。" }
      }
    },
    zhaoyun: {
      id: "zhaoyun",
      name: "黃金獵犬・趙雲",
      title: "七進穿刺",
      role: "極速銀槍連刺 / 專剋護盾",
      cost: 75,
      color: "#3888db",
      dmg: 20,
      range: 215,
      rate: 2.35,
      crit: 0.14,
      pierce: 3,
      dmgType: "phys",
      skillTag: "⚡ 連續攻擊同一目標疊加「七進」最高 +60% 攻速，銀槍直線貫穿3敵",
      desc: "【定位：極速破盾＆直線貫穿】全場最高攻速，銀槍直接貫穿前排刺向後方，連擊保底削盾極快，是「護盾泡澡球」最大天敵；但面對高物防重甲較吃力。",
      branches: {
        A: { name: "百鳥朝鳳槍", desc: "攻速再 +30%、直線貫穿增至 5 敵，三連槍影瞬間蒸發整排護盾。" },
        B: { name: "龍膽穿雲刺", desc: "射程 +22%、對單體連刺每秒疊加易傷至 +40%，專打高速突襲單位。" }
      }
    },
    zhangfei: {
      id: "zhangfei",
      name: "柴犬・張飛",
      title: "裂地斷療",
      role: "重擊暈眩 / 80%重度減療",
      cost: 80,
      color: "#d94b2b",
      dmg: 54,
      range: 145,
      rate: 0.78,
      crit: 0.12,
      splash: 86,
      stunChance: 0.34,
      antiHeal: 0.80, // 壓制 80% 治療效果！
      dmgType: "phys",
      skillTag: "💥 赤墨裂地重錘範圍暈眩，附加 80% 重度減療徹底封殺針筒兵",
      desc: "【定位：超近戰控場＆封療】射程最短但範圍砸擊極狠！穩定暈眩敵軍卡死在交叉口，並掛上 80% 減療讓醫療針筒兵完全奶不動。",
      branches: {
        A: { name: "當陽震天吼", desc: "暈眩機率升至 48% 且延長至 1.0 秒，每 3 擊爆發怒吼音環強制破隱 5 秒。" },
        B: { name: "丈八裂地矛", desc: "重錘半徑 +30%、附加持續 5 秒高傷流血真傷，流血期間受療歸零！" }
      }
    },
    zhuge: {
      id: "zhuge",
      name: "邊牧・諸葛亮",
      title: "臥龍雷師",
      role: "天生反隱 / 連鎖雷電控場",
      cost: 90,
      color: "#228be6",
      dmg: 32,
      range: 245,
      rate: 1.08,
      crit: 0.12,
      chain: 4,
      trueSight: true,
      slow: 0.34,
      dmgType: "lightning",
      skillTag: "🌩️ 天生反隱八卦陣＋4段連鎖天雷；在汜水關滑道雷傷暴增 +45%！",
      desc: "【定位：全場唯一天生反隱＋法術控場】照出所有隱形跳蚤刺客，連鎖天雷無視物理護甲並強效緩速 34%；鄰近友軍可共享反隱與增傷。",
      branches: {
        A: { name: "九霄狂雷陣", desc: "連鎖增至 6 目標、雷傷 +35%，踩在澡堂濕滑區直接觸發麻痺定身。" },
        B: { name: "奇門八卦陣", desc: "反隱與射程 +25%，天雷命中掛上「奇門易傷 +30%」放大全軍輸出！" }
      }
    },
    lubu: {
      id: "lubu",
      name: "柯基・呂布",
      title: "無雙真傷",
      role: "超遠真傷狙殺 / 殘血斬殺",
      cost: 105,
      color: "#b0253f",
      dmg: 96,
      range: 275,
      rate: 0.58,
      crit: 0.28,
      executePct: 0.20,
      dmgType: "true",
      skillTag: "⚔️ 無視一切物防與魔抗！高空劈落猩紅畫戟，對頭目與特種傷害 +35%",
      desc: "【定位：極致單體真傷斬殺】攻速最慢但每一擊都是毀滅級真實傷害，無視任何抗性並直接斬殺殘血；放在「孤峰石座」旁無鄰居時攻速大漲 +30%！",
      branches: {
        A: { name: "鬼神連斬", desc: "斬殺門檻拉高至 28%（對頭目為 12% 額外巨傷），擊殺後 3.5 秒攻速 +60%！" },
        B: { name: "方天滅世戟", desc: "暴傷 +60%、畫戟落地爆出猩紅十字衝擊波，碎盾效率翻倍。" }
      }
    },
    liubei: {
      id: "liubei",
      name: "薩摩耶・劉備",
      title: "仁德軍師",
      role: "超強友軍光環 / 經濟核心",
      cost: 70,
      color: "#e09f24",
      dmg: 14,
      range: 225,
      rate: 0.95,
      crit: 0.08,
      auraAtk: 0.28,  // 顯著輔助：範圍內友軍攻擊 +28%！
      auraSpd: 0.20,  // 顯著輔助：範圍內友軍攻速 +20%！
      goldBonus: 4,
      dmgType: "phys",
      skillTag: "✨ 仁德光環賦予周圍友軍 +28% 攻擊 & +20% 攻速，敵軍陣亡額外掉肉乾",
      desc: "【定位：絕對核心輔助＆經濟引擎】本身輸出極低，但站在「中樞位」能讓周圍 4～5 隻犬將火力直接暴漲近五成，更是啟動桃園金絆與後期經濟的關鍵！",
      branches: {
        A: { name: "仁德盛世", desc: "光環強化至 +42% 攻擊、+30% 攻速、+12% 暴擊！主公灑肉乾冷卻 -25%。" },
        B: { name: "漢室財源", desc: "光環內敵軍陣亡額外掉落 +8 肉乾，每波結束再追加 +30 肉乾軍餉。" }
      }
    }
  };

  // RO 風格四大鍛煉項目
  const FORGE_ITEMS = [
    { id: "str", name: "💪 剛力鍛煉", max: 5, baseCost: 35, stepCost: 22, desc: "每階攻擊力 +18%" },
    { id: "agi", name: "💨 疾風鍛煉", max: 5, baseCost: 35, stepCost: 22, desc: "每階攻速 +14%" },
    { id: "luk", name: "✨ 破陣鍛煉", max: 5, baseCost: 38, stepCost: 24, desc: "每階暴擊率 +7%、暴傷 +18%" },
    { id: "eye", name: "👁️ 鷹眼鍛煉", max: 4, baseCost: 35, stepCost: 24, desc: "射程 +11%；達 +2 覺醒反隱" }
  ];

  // 敵軍圖鑑與鮮明抗性（逼玩家真的要用對角色與站位！）
  const ENEMIES = {
    slime: {
      id: "slime", name: "泡泡史萊姆", sprite: "enemy_slime",
      hp: 95, speed: 66, gold: 10, dmg: 1, scale: 0.92,
      tag: "人海前排",
      desc: "成群湧入的沐浴泡，後期數量極多，靠關羽大刀氣或張飛重錘清場最快。"
    },
    dryer: {
      id: "dryer", name: "憤怒吹風機", sprite: "enemy_dryer",
      hp: 155, speed: 86, gold: 14, dmg: 1, scale: 1.0,
      magRes: 0.25,
      tag: "高速突進",
      desc: "移速極快且具 25% 雷電抗性，容易衝破單薄防線，需要張飛震暈或諸葛亮緩速攔截。"
    },
    clipper: {
      id: "clipper", name: "機械指甲剪", sprite: "enemy_clipper",
      hp: 310, speed: 50, gold: 20, dmg: 2, armor: 0.45, scale: 1.1,
      tag: "45%高物防",
      desc: "【反制】高達 45% 物理減傷！普通物攻打起來像抓癢，必須靠「關羽破甲」、「諸葛亮天雷」或「呂布真傷」擊穿！"
    },
    shadow: {
      id: "shadow", name: "墨影兵卒", sprite: "enemy_shadow",
      hp: 245, speed: 70, gold: 16, dmg: 1, armor: 0.20, magRes: 0.20, scale: 1.05,
      tag: "雙抗精銳",
      desc: "物防與雷抗各 20% 的精銳步兵，考驗劉備輔助光環與鄰位羈絆的總體火力。"
    },
    shield: {
      id: "shield", name: "🛡️ 護盾泡澡球", sprite: "enemy_shield",
      hp: 210, shield: 230, speed: 54, gold: 23, dmg: 2, scale: 1.08,
      special: "shield",
      tag: "特種・厚盾",
      desc: "【反制】護盾未破前物理傷害只剩 45%，盾破會暈眩 0.7 秒！務必派「趙雲極速連刺」或「關羽／呂布碎盾」優先敲開。"
    },
    assassin: {
      id: "assassin", name: "👻 隱形跳蚤刺客", sprite: "enemy_assassin",
      hp: 175, speed: 102, gold: 24, dmg: 2, stealth: true, scale: 0.96,
      special: "assassin",
      tag: "特種・極速潛行",
      desc: "【反制】極速潛行且一般犬將完全看不見！必須擺「諸葛亮」或把前排「鷹眼鍛煉升到 +2」，否則會直接溜進祭壇！"
    },
    medic: {
      id: "medic", name: "💉 醫療針筒兵", sprite: "enemy_medic",
      hp: 220, speed: 56, gold: 25, dmg: 2, healer: true, scale: 1.06,
      special: "medic",
      tag: "特種・群體強奶",
      desc: "【反制】每 2.6 秒替周圍友軍回 22% 血量！沒放「張飛 80% 減療」或把「呂布／趙雲」切【專切特種】狙殺，前排會完全打不死！"
    },
    boss_dryer: {
      id: "boss_dryer", name: "🔥 吹水機校尉（第5波頭目）", sprite: "enemy_dryer",
      hp: 1950, shield: 780, speed: 46, gold: 130, dmg: 5, boss: true, scale: 1.65,
      tag: "五關守將",
      desc: "血量低於 50% 會進入熱風狂暴加速衝刺並再生小盾！務必集中火力與灑肉乾爆發收掉。"
    },
    boss_clipper: {
      id: "boss_clipper", name: "⚔️ 剪指甲將軍（第10波頭目）", sprite: "enemy_clipper",
      hp: 4600, shield: 1550, speed: 40, gold: 185, dmg: 7, armor: 0.48, boss: true, scale: 1.75,
      tag: "十關重甲頭目",
      desc: "48% 超厚鐵甲配 1550 護盾！沒有關羽破甲＋呂布真傷＋劉備光環，幾乎不可能在走進祭壇前擊殺。"
    },
    boss_vet: {
      id: "boss_vet", name: "👑 終極・墨影魔王（第15波頭目）", sprite: "boss_vet",
      hp: 9800, shield: 3200, speed: 37, gold: 320, dmg: 12, armor: 0.30, magRes: 0.25,
      healer: true, boss: true, scale: 1.9,
      tag: "終極雙抗魔王",
      desc: "血量低於 50% 爆發紫焰再生護盾並加速！必須靠張飛封療、劉備滿光環、鄰位羈絆與戰中調度追擊才能過關！"
    }
  };

  // 建立有層次、有雙路壓力、有挑戰性的 15 波配置
  // lane: "L" (左路), "R" (右路), "BOTH" (左右交替雙線夾擊)
  function makeWaves(stageType) {
    const b = stageType === "bathhouse";
    return [
      { lane: "L",    groups: [{ t: "slime", n: b ? 10 : 9, iv: 0.72, lane: "L" }] },
      { lane: "R",    groups: [{ t: "slime", n: 6, iv: 0.62, lane: "R" }, { t: "shield", n: b ? 3 : 2, iv: 1.05, lane: "R" }] },
      { lane: "BOTH", groups: [{ t: "dryer", n: 6, iv: 0.65, lane: "L" }, { t: "medic", n: 2, iv: 1.4, lane: "R" }, { t: "slime", n: 6, iv: 0.55, lane: "R" }] },
      { lane: "BOTH", groups: [{ t: "shadow", n: 6, iv: 0.68, lane: "L" }, { t: "assassin", n: b ? 6 : 5, iv: 0.85, lane: "R" }] },
      { lane: "L",    groups: [{ t: "shield", n: 3, iv: 0.9, lane: "L" }, { t: "boss_dryer", n: 1, iv: 2.0, lane: "L" }, { t: "medic", n: 2, iv: 1.3, lane: "L" }, { t: "dryer", n: 5, iv: 0.6, lane: "R" }] },
      { lane: "BOTH", groups: [{ t: "clipper", n: 6, iv: 0.88, lane: "L" }, { t: "shield", n: 5, iv: 0.92, lane: "R" }, { t: "medic", n: 2, iv: 1.2, lane: "L" }] },
      { lane: "BOTH", groups: [{ t: "dryer", n: 10, iv: 0.48, lane: "L" }, { t: "assassin", n: 7, iv: 0.72, lane: "R" }] },
      { lane: "BOTH", groups: [{ t: "clipper", n: 6, iv: 0.78, lane: "R" }, { t: "medic", n: 4, iv: 1.05, lane: "R" }, { t: "shield", n: 5, iv: 0.85, lane: "L" }, { t: "shadow", n: 6, iv: 0.6, lane: "L" }] },
      { lane: "BOTH", groups: [{ t: "assassin", n: 8, iv: 0.62, lane: "L" }, { t: "assassin", n: 6, iv: 0.68, lane: "R" }, { t: "dryer", n: 8, iv: 0.5, lane: "BOTH" }] },
      { lane: "R",    groups: [{ t: "shield", n: 4, iv: 0.82, lane: "R" }, { t: "boss_clipper", n: 1, iv: 2.2, lane: "R" }, { t: "medic", n: 3, iv: 1.1, lane: "R" }, { t: "assassin", n: 6, iv: 0.7, lane: "L" }] },
      { lane: "BOTH", groups: [{ t: "slime", n: 16, iv: 0.36, lane: "BOTH" }, { t: "shield", n: 7, iv: 0.78, lane: "L" }, { t: "assassin", n: 8, iv: 0.62, lane: "R" }] },
      { lane: "BOTH", groups: [{ t: "clipper", n: 10, iv: 0.66, lane: "L" }, { t: "medic", n: 5, iv: 0.9, lane: "L" }, { t: "clipper", n: 8, iv: 0.72, lane: "R" }, { t: "medic", n: 4, iv: 1.0, lane: "R" }] },
      { lane: "BOTH", groups: [{ t: "dryer", n: 14, iv: 0.42, lane: "BOTH" }, { t: "shield", n: 8, iv: 0.72, lane: "L" }, { t: "assassin", n: 9, iv: 0.55, lane: "R" }] },
      { lane: "BOTH", groups: [{ t: "boss_dryer", n: 1, iv: 1.5, lane: "L" }, { t: "clipper", n: 10, iv: 0.62, lane: "R" }, { t: "medic", n: 5, iv: 0.85, lane: "BOTH" }, { t: "assassin", n: 8, iv: 0.58, lane: "BOTH" }] },
      { lane: "BOTH", groups: [{ t: "shield", n: 6, iv: 0.75, lane: "L" }, { t: "boss_vet", n: 1, iv: 2.0, lane: "L" }, { t: "medic", n: 5, iv: 0.9, lane: "L" }, { t: "clipper", n: 7, iv: 0.68, lane: "R" }, { t: "assassin", n: 8, iv: 0.6, lane: "R" }] }
    ];
  }

  // 戰役關卡定義：雙翼分岔路線 + 12 座經過幾何驗證的戰術石座
  const STAGES = [
    {
      id: "courtyard",
      index: 1,
      name: "第一關・東嶺關雙翼古庭",
      shortName: "東嶺關",
      mapSprite: "map_courtyard",
      unlocked: true,
      startGold: 200,
      themeDesc: "敵軍自龍柱山門兵分「左翼／右翼」雙路繞過荷花池，在池南十字交會後強攻祭壇！善用中樞輔助位與孤峰狙擊位。",
      mechanicLabel: "⚔️ 雙翼夾擊：左右雙路＋池南交叉火網",
      mechanicType: "classic",
      lanes: {
        L: [
          { x: 400, y: 185 }, { x: 400, y: 295 }, { x: 162, y: 315 },
          { x: 144, y: 495 }, { x: 175, y: 656 }, { x: 400, y: 672 },
          { x: 592, y: 706 }, { x: 572, y: 818 }, { x: 400, y: 845 }
        ],
        R: [
          { x: 400, y: 185 }, { x: 400, y: 295 }, { x: 638, y: 315 },
          { x: 656, y: 495 }, { x: 625, y: 656 }, { x: 400, y: 672 },
          { x: 208, y: 706 }, { x: 228, y: 818 }, { x: 400, y: 845 }
        ]
      },
      pads: [
        { id: 0,  x: 278, y: 244, tag: "門左前哨", tip: "封鎖山門分岔與左路起點" },
        { id: 1,  x: 522, y: 244, tag: "門右前哨", tip: "封鎖山門分岔與右路起點" },
        { id: 2,  x: 248, y: 368, tag: "池北左哨", tip: "左路彎道點，與門左前哨相鄰" },
        { id: 3,  x: 552, y: 368, tag: "池北右哨", tip: "右路彎道點，與門右前哨相鄰" },
        { id: 4,  x: 66,  y: 495, tag: "西竹孤峰", tip: "孤立石座！柯基呂布「獨行無雙 +30%速」神位" },
        { id: 5,  x: 734, y: 495, tag: "東竹孤峰", tip: "孤立石座！柯基呂布「獨行無雙 +30%速」神位" },
        { id: 6,  x: 248, y: 604, tag: "池南左樞", tip: "緊鄰中樞與左路出口，桃園金絆黃金位" },
        { id: 7,  x: 552, y: 604, tag: "池南右樞", tip: "緊鄰中樞與右路出口，桃園金絆黃金位" },
        { id: 8,  x: 400, y: 612, tag: "荷池中樞", tip: "全場核心！劉備放這可同時輔助 5 座塔位" },
        { id: 9,  x: 304, y: 744, tag: "祭壇左衛", tip: "守護右路轉入祭壇的終段防線" },
        { id: 10, x: 496, y: 744, tag: "祭壇右衛", tip: "守護左路轉入祭壇的終段防線" },
        { id: 11, x: 400, y: 772, tag: "守壇要衝", tip: "終點十字火網，適合張飛卡線或關羽收尾" }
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
      startGold: 225,
      themeDesc: "皇家御犬溫泉澡堂！左右雙路分別穿過泡泡滑道與熱泉石板，敵軍踩泡加速 +40% 但承受⚡雷電傷害 +45%！",
      mechanicLabel: "🫧 雙路滑道：踩泡移速 +40% · ⚡雷傷 +45%",
      mechanicType: "bath",
      lanes: {
        L: [
          { x: 400, y: 225 }, { x: 400, y: 345 }, { x: 295, y: 392 },
          { x: 278, y: 518 }, { x: 344, y: 640 }, { x: 258, y: 745 },
          { x: 278, y: 826 }, { x: 400, y: 845 }
        ],
        R: [
          { x: 400, y: 225 }, { x: 400, y: 345 }, { x: 524, y: 395 },
          { x: 612, y: 475 }, { x: 576, y: 580 }, { x: 492, y: 660 },
          { x: 546, y: 745 }, { x: 522, y: 826 }, { x: 400, y: 845 }
        ]
      },
      pads: [
        { id: 0,  x: 286, y: 292, tag: "門左石階", tip: "扼守入口與左上泡泡滑道" },
        { id: 1,  x: 514, y: 292, tag: "門右石階", tip: "扼守入口與右翼溫泉通道" },
        { id: 2,  x: 400, y: 442, tag: "中庭樞紐", tip: "同時覆蓋左右兩路，劉備核心位" },
        { id: 3,  x: 168, y: 488, tag: "西廊遠哨", tip: "側翼長程狙擊左路滑道" },
        { id: 4,  x: 710, y: 462, tag: "東廊遠哨", tip: "側翼長程狙擊右路繞道" },
        { id: 5,  x: 366, y: 548, tag: "滑道中樞", tip: "俯瞰左路滑道，諸葛亮放電神位" },
        { id: 6,  x: 474, y: 588, tag: "泉南樞紐", tip: "緊鄰右下巨型泡泡區，雙路支援位" },
        { id: 7,  x: 662, y: 574, tag: "東池外哨", tip: "壓制右翼繞池敵軍" },
        { id: 8,  x: 212, y: 608, tag: "西池外哨", tip: "阻截衝出左滑道的高速刺客" },
        { id: 9,  x: 400, y: 726, tag: "雙道咽喉", tip: "祭壇前黃金交叉點，兼顧左右雙路" },
        { id: 10, x: 152, y: 782, tag: "左下守衛", tip: "左路終段補刀位" },
        { id: 11, x: 652, y: 782, tag: "右下孤峰", tip: "孤立石座！柯基呂布「獨行無雙」神位" }
      ],
      slipZones: [
        { x: 295, y: 392, r: 56 },
        { x: 344, y: 640, r: 58 },
        { x: 492, y: 660, r: 64 }
      ],
      waves: makeWaves("bathhouse")
    },
    {
      id: "xingyang",
      index: 3,
      name: "第三關・滎陽城雙岔石橋",
      shortName: "滎陽城",
      unlocked: false,
      themeDesc: "左右雙山門同時出兵夾擊中央石橋（籌備中）。",
      mechanicLabel: "🌉 籌備中：雙山門極限考驗"
    },
    {
      id: "luoyang",
      index: 4,
      name: "第四關・洛陽夜燈機關街",
      shortName: "洛陽街",
      unlocked: false,
      themeDesc: "夜市花燈長街內建可手動觸發的「滾木礌石」互動機關（籌備中）。",
      mechanicLabel: "🏮 籌備中：主動環境機關"
    }
  ];

  // v1.7 明確可視化的三國鄰位羈絆與輔助規則
  const BONDS = [
    {
      id: "taoyuan",
      name: "桃園三結義",
      desc: "關羽＋張飛＋劉備同場：全體攻 +14%；若任兩位以上「相鄰站位」升級金絆：全體攻 +24%、暴擊 +12%，關羽與張飛每 3 擊爆發連攜青龍刀氣！"
    },
    {
      id: "tigers",
      name: "蜀漢虎將",
      desc: "關羽／趙雲／張飛任 2 位以上「相鄰站位」：鄰位虎將攻速 +18%、對護盾傷害 +30%。"
    },
    {
      id: "wolong",
      name: "臥龍神算",
      desc: "諸葛亮與任一友軍「相鄰站位」：諸葛亮雷傷 +22%，鄰位友軍攻速 +15% 並共享反隱視野！"
    },
    {
      id: "wushuang",
      name: "無雙鬼神",
      desc: "柯基呂布周圍「無任何鄰居」時啟動【獨行無雙】攻速 +30%；若與劉備相鄰則啟動【奉先受鼓舞】斬殺線提高至 28%。"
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
