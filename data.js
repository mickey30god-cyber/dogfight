/* =========================================================
   犬關羽：墨影塔防 v4.1 — 聖盔谷攻城戰 × 模式A全兵種平衡重調
   純三國動物／妖獸軍團（13種生物）× 3排9階犬兵 × 6大唯一犬將
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1440;

  const ECON = {
    startGold: 240,
    startHp: 20,
    wallMaxHp: 1000,
    maxLevel: 10,
    maxMetaLv: 30,
    baseInterestRate: 0.08,
    baseInterestCap: 35,
    streakCapStep: 5,
    maxInterestCap: 75,
    leakInterestRate: 0.04,
    leakInterestCap: 18,
    perfectBonusBase: 16,
    earlyMaxBonus: 65,
    drumCooldown: 22,
    drumDuration: 6.0,
    feastMeatCost: 20,
    feastDuration: 10.0,
    adjDist: 190,
    moveCostBattle: 15,
    autoWaveDelay: 1.8,
    heroUnlockMight: [12, 36, 74, 124, 188, 260]
  };

  const EXP_TABLE = [0, 75, 160, 275, 420, 610, 840, 1120, 1460, 1880, 999999];

  const RELICS = [
    { id: "r_thunder", icon: "⚡", name: "雷霆萬鈞", stat: "感電引雷傷害 +75%・範圍 +35%" },
    { id: "r_meat",    icon: "🍖", name: "豐收獵場", stat: "本局鮮肉掉落量 +60%（帶回局外養角）" },
    { id: "r_rage",    icon: "🔥", name: "怒氣狂潮", stat: "全軍無雙充能速度 +45%" },
    { id: "r_exp",     icon: "📈", name: "武聖特訓", stat: "全軍經驗獲取 +50%" },
    { id: "r_rich",    icon: "💰", name: "軍餉充盈", stat: "波末利息上限升至 110・立獲 💰120" },
    { id: "r_shred",   icon: "💥", name: "破甲風暴", stat: "對破甲／護盾敵軍傷害 +35%" },
    { id: "r_drum",    icon: "🥁", name: "戰鼓連鳴", stat: "擂鼓冷卻 -35%・持續 +2.5 秒" },
    { id: "r_swiftmv", icon: "🔄", name: "疾行軍令", stat: "戰中移防免費・移防後攻速 +45%(5秒)" },
    { id: "r_crit",    icon: "👑", name: "無雙暴走", stat: "全軍暴擊率 +12%・暴擊傷害 +35%" },
    { id: "r_legion",  icon: "🛡️", name: "虎賁精銳", stat: "全場普通犬兵攻速 +25%・攻擊 +25%" }
  ];

  // =========================================================
  // 三排九階普通犬兵（v4.1 全面拉長射程與強化基礎火力，模式A/B皆順手！）
  // =========================================================
  const SOLDIERS = {
    soldier_shield: {
      id: "soldier_shield", name: "重盾犬兵", shortName: "重盾兵",
      row: "front", rowLabel: "前排", sprite: "soldier_shield",
      cost: 45, color: "#c9963a", dmgType: "phys",
      dmg: 36, range: 175, rate: 0.96, crit: 0.12, splash: 82, maxTargets: 5, block: 3,
      tag: "🛡️ 城外扛線・大範圍橫掃",
      commanderHint: "受 🐉關羽 / 💥張飛 統帥強化",
      tiers: [
        { tier: 1, name: "木盾新兵", cost: 0,  dmgMul: 1.00, rateMul: 1.00, rangeMul: 1.00, block: 3, stat: "阻擋3敵・橫掃5敵" },
        { tier: 2, name: "獸面重盾", cost: 68, dmgMul: 1.55, rateMul: 1.15, rangeMul: 1.06, block: 5, stat: "阻擋5敵・28%盾擊暈眩" },
        { tier: 3, name: "金甲鐵衛", cost: 130,dmgMul: 2.30, rateMul: 1.32, rangeMul: 1.12, block: 7, stat: "阻擋7敵・橫掃破甲45%" }
      ]
    },
    soldier_spear: {
      id: "soldier_spear", name: "長槍犬兵", shortName: "長槍兵",
      row: "mid", rowLabel: "中排", sprite: "soldier_spear",
      cost: 55, color: "#d65a3a", dmgType: "phys",
      dmg: 28, range: 225, rate: 1.55, crit: 0.15, pierce: 2, block: 1,
      tag: "⚔️ 中排長刺・貫穿破盾",
      commanderHint: "受 ⚡趙雲 / ⚔️呂布 統帥強化",
      tiers: [
        { tier: 1, name: "竹槍步卒", cost: 0,  dmgMul: 1.00, rateMul: 1.00, rangeMul: 1.00, pierce: 2, stat: "長距貫穿2敵・破盾+35%" },
        { tier: 2, name: "赤纓長槍", cost: 78, dmgMul: 1.52, rateMul: 1.18, rangeMul: 1.07, pierce: 3, stat: "貫穿3敵・破盾+70%・連刺" },
        { tier: 3, name: "破甲突擊", cost: 145,dmgMul: 2.25, rateMul: 1.36, rangeMul: 1.14, pierce: 4, stat: "貫穿4敵・無視45%物防" }
      ]
    },
    soldier_archer: {
      id: "soldier_archer", name: "弓弩犬兵", shortName: "弓弩兵",
      row: "back", rowLabel: "後排", sprite: "soldier_archer",
      cost: 55, color: "#3b92c9", dmgType: "phys",
      dmg: 30, range: 285, rate: 1.38, crit: 0.15, multiShot: 1, block: 0,
      tag: "🏹 城頭遠射・3階反隱火箭",
      commanderHint: "受 👁️諸葛 / ✨劉備 統帥強化",
      tiers: [
        { tier: 1, name: "獵弓犬兵", cost: 0,  dmgMul: 1.00, rateMul: 1.00, rangeMul: 1.00, multiShot: 1, stat: "超遠覆蓋・優先射飛怪" },
        { tier: 2, name: "連弩獵犬", cost: 78, dmgMul: 1.48, rateMul: 1.20, rangeMul: 1.07, multiShot: 2, stat: "雙箭齊射・附緩速24%" },
        { tier: 3, name: "奇門神機", cost: 145,dmgMul: 2.15, rateMul: 1.34, rangeMul: 1.14, multiShot: 3, stat: "三發火箭濺射・永久👁️反隱" }
      ]
    }
  };

  // =========================================================
  // 六大唯一犬武將（全場各限 1 隻・軍威迎請・統帥對應兵種・衝陣無雙！）
  // =========================================================
  const HEROES = {
    guanyu: {
      id: "guanyu", name: "關羽", fullName: "貴賓・關羽",
      row: "front", rowLabel: "前排統帥", sprite: "guanyu",
      tag: "🐉 雙破甲・前排統帥", combo: "全場重盾兵攻+30%/阻擋+1・破物防60%+降魔抗35%",
      commanderBuff: "全場🛡️重盾兵：攻+30%・阻擋+1・暴率+10%",
      ult: { name: "青龍偃月破", stat: "[衝陣清場] 殺入怪群 460%真傷・雙破" },
      ults: {
        A: { name: "青龍偃月破", stat: "[衝陣清場] 殺入怪群 460%真傷・雙破" },
        B: { name: "單騎武聖斬", stat: "[突王必殺] 飛斬頭目 1050%真傷・暈1.8s" }
      },
      cost: 105, color: "#22a86e", block: 6,
      dmg: 70, range: 205, rate: 1.00, crit: 0.20, splash: 92, maxTargets: 6, armorBreak: 0.60, magBreak: 0.35, dmgType: "phys",
      skills: {
        3: { A: { name: "青龍暴斬", stat: "暴+15%・暴傷+35%" }, B: { name: "武聖雙破", stat: "雙破75%/50%・+2敵" } },
        6: { A: { name: "真傷刀氣", stat: "3擊青龍改真傷" },     B: { name: "寒霜偃月", stat: "刀氣附緩速35%" } },
        9: { A: { name: "武聖狂斬", stat: "速+25%・暴傷+50%" }, B: { name: "青龍連波", stat: "每2擊放大刀氣" } }
      }
    },
    zhaoyun: {
      id: "zhaoyun", name: "趙雲", fullName: "黃金獵犬・趙雲",
      row: "mid", rowLabel: "中排統帥", sprite: "zhaoyun",
      tag: "⚡ 碎盾王・中排統帥", combo: "全場長槍兵速+25%/破盾+50%・極速貫穿",
      commanderBuff: "全場⚔️長槍兵：攻速+25%・破盾+50%・貫穿+1",
      ult: { name: "七進七出", stat: "[衝陣清場] 穿梭怪群連刺・5.5秒狂速" },
      ults: {
        A: { name: "七進七出", stat: "[衝陣清場] 穿梭怪群連刺・5.5秒狂速" },
        B: { name: "龍膽破王槍", stat: "[突王必殺] 衝臉頭目 5 連刺 920%・碎盾" }
      },
      cost: 100, color: "#3888db", block: 3,
      dmg: 26, range: 230, rate: 2.05, crit: 0.16, pierce: 4, dmgType: "phys",
      skills: {
        3: { A: { name: "百鳥朝鳳", stat: "速+20%・貫穿+2" },   B: { name: "龍膽穿雲", stat: "程+16%・易傷+35%" } },
        6: { A: { name: "七進疊速", stat: "連刺疊速上限提高" }, B: { name: "銀槍碎盾", stat: "碎盾傷害+90%" } },
        9: { A: { name: "雙龍貫日", stat: "每3擊傷害175%" },    B: { name: "雷龍穿刺", stat: "普攻附35%雷傷" } }
      }
    },
    zhangfei: {
      id: "zhangfei", name: "張飛", fullName: "柴犬・張飛",
      row: "front", rowLabel: "前排統帥", sprite: "zhangfei",
      tag: "💥 控場封療・前排統帥", combo: "全場重盾兵暈率+15%/封療・群暈壓制",
      commanderBuff: "全場🛡️重盾兵：攻+25%・附封療60%・暈率+15%",
      ult: { name: "長坂斷橋吼", stat: "[衝陣清場] 躍入敵陣震暈1.8s・破隱封療" },
      ults: {
        A: { name: "長坂斷橋吼", stat: "[衝陣清場] 躍入敵陣震暈1.8s・破隱封療" },
        B: { name: "萬夫裂地吼", stat: "[突王必殺] 猛砸頭目 700%真傷・封療8s" }
      },
      cost: 105, color: "#d94b2b", block: 6,
      dmg: 56, range: 192, rate: 0.84, crit: 0.12, splash: 92, maxTargets: 6, stunChance: 0.28, antiHeal: 0.80, dmgType: "phys",
      skills: {
        3: { A: { name: "當陽震吼", stat: "暈率36%・4擊破隱" }, B: { name: "丈八裂矛", stat: "範圍+25%・100%封療" } },
        6: { A: { name: "赤墨流血", stat: "附5秒流血真傷" },    B: { name: "鎮軍重壓", stat: "附緩速35%・封療延長" } },
        9: { A: { name: "萬夫莫敵", stat: "攻+30%・範圍+20%" }, B: { name: "連環震地", stat: "速+25%・打暈+50%" } }
      }
    },
    zhuge: {
      id: "zhuge", name: "諸葛亮", fullName: "邊牧・諸葛亮",
      row: "back", rowLabel: "後排統帥", sprite: "zhuge",
      tag: "👁️ 反隱引雷・後排統帥", combo: "全場弓弩兵獲👁️反隱/程+25%・感電連攜",
      commanderBuff: "全場🏹弓弩兵：射程+25%・永久👁️反隱・附感電",
      ult: { name: "七星落雷陣", stat: "[衝陣清場] 踏罡步陣降 10 道天雷・緩速" },
      ults: {
        A: { name: "七星落雷陣", stat: "[衝陣清場] 踏罡步陣降 10 道天雷・緩速" },
        B: { name: "八陣天牢雷", stat: "[突王必殺] 鎖王 5 連天雷 850%・易傷50%" }
      },
      cost: 115, color: "#228be6", block: 1,
      dmg: 32, range: 268, rate: 1.02, crit: 0.12, chain: 5, trueSight: true, slow: 0.34, dmgType: "lightning",
      skills: {
        3: { A: { name: "九霄狂雷", stat: "連鎖+2・雷傷+25%" }, B: { name: "奇門八卦", stat: "程+16%・易傷+30%" } },
        6: { A: { name: "寒風麻痺", stat: "緩45%・冰道必暈" },  B: { name: "引雷增幅", stat: "引雷連攜+65%" } },
        9: { A: { name: "臥龍天劫", stat: "連鎖+2・暴率+18%" }, B: { name: "八陣神算", stat: "鄰位友軍速+18%" } }
      }
    },
    lubu: {
      id: "lubu", name: "呂布", fullName: "柯基・呂布",
      row: "mid", rowLabel: "中排統帥", sprite: "lubu",
      tag: "⚔️ 真傷斬王・中排統帥", combo: "全場長槍兵暴+15%/無視物防・碎盾落戟",
      commanderBuff: "全場⚔️長槍兵：攻+30%・暴+15%・無視30%防",
      ult: { name: "無雙天下", stat: "[突王必殺] 躍殺頭目 3 連超巨真傷畫戟" },
      ults: {
        A: { name: "無雙天下", stat: "[突王必殺] 躍殺頭目 3 連超巨真傷畫戟" },
        B: { name: "鬼神滅世戟", stat: "[衝陣清場] 衝入敵群 6 道猩紅真傷戟" }
      },
      cost: 130, color: "#b0253f", block: 4,
      dmg: 136, range: 275, rate: 0.64, crit: 0.26, executePct: 0.20, dmgType: "true",
      skills: {
        3: { A: { name: "鬼神斬殺", stat: "25%斬殺・殺敵加速" }, B: { name: "方天滅世", stat: "暴傷+50%・4敵濺射" } },
        6: { A: { name: "弒神真戟", stat: "對王/特種傷+45%" },   B: { name: "赤兔狂奔", stat: "速+25%・程+12%" } },
        9: { A: { name: "雙重天罰", stat: "每2擊雙重畫戟" },     B: { name: "鬼神降臨", stat: "斬殺32%・碎盾翻倍" } }
      }
    },
    liubei: {
      id: "liubei", name: "劉備", fullName: "薩摩耶・劉備",
      row: "back", rowLabel: "後排統帥", sprite: "liubei",
      tag: "✨ 全軍光環・後排統帥", combo: "全場弓弩兵攻+25%/殺敵掉錢・仁德振奮",
      commanderBuff: "全場🏹弓弩兵：攻+25%・攻速+18%・殺敵+💰1",
      ult: { name: "仁德天降", stat: "[衝陣振奮] 鼓舞全軍攻+40%・+💰55・補怒" },
      ults: {
        A: { name: "仁德天降", stat: "[衝陣振奮] 鼓舞全軍攻+40%・+💰55・補怒" },
        B: { name: "漢帝討逆令", stat: "[決戰狂熱] 全軍攻+50%速+30%・補35%怒" }
      },
      cost: 95, color: "#e09f24", block: 1,
      dmg: 22, range: 268, rate: 0.98, crit: 0.10, auraAtk: 0.22, auraSpd: 0.16, goldBonus: 1, dmgType: "phys",
      skills: {
        3: { A: { name: "仁德盛世", stat: "光環+35%攻/+24%速" }, B: { name: "漢室財源", stat: "殺敵+💰3・波末+💰40" } },
        6: { A: { name: "桃園軍鼓", stat: "光環友軍暴+14%" },    B: { name: "聚財大陣", stat: "光環+25%・擂鼓CD-30%" } },
        9: { A: { name: "昭烈皇威", stat: "光環+50%攻/+34%速" }, B: { name: "萬民歸心", stat: "光環友軍經驗+50%" } }
      }
    }
  };

  // =========================================================
  // 13 種純三國動物與妖獸敵軍（含攻城拆牆傷害 wallDmg 與 阻擋佔用 blockWeight）
  // =========================================================
  const ENEMIES = {
    rat: {
      id: "rat", name: "🐭 黃巾鼠兵", sprite: "enemy_rat",
      hp: 68, speed: 92, gold: 4, meatRate: 0.10, meatVal: 1, exp: 8, pts: 15, dmg: 1, wallDmg: 6, blockWeight: 1, scale: 0.86,
      tag: "割草鼠海", counter: "成群脆皮｜重盾橫掃＋長槍貫穿爽快清屏"
    },
    wolf: {
      id: "wolf", name: "🐺 疾風灰狼賊", sprite: "enemy_wolf",
      hp: 128, speed: 108, gold: 6, meatRate: 0.16, meatVal: 1, exp: 13, pts: 24, dmg: 1, wallDmg: 10, blockWeight: 1, scale: 0.98,
      tag: "高速雙匕突擊", counter: "衝線極快｜城外🛡️重盾攔截＋中排長槍收割"
    },
    snake: {
      id: "snake", name: "🐍 碧鱗毒蛇兵", sprite: "enemy_snake",
      hp: 240, speed: 84, gold: 8, meatRate: 0.20, meatVal: 1, exp: 16, pts: 32, dmg: 1, wallDmg: 12, blockWeight: 1, armor: 0.28, magRes: 0.28, scale: 1.02,
      tag: "雙抗毒刃精銳", counter: "雙抗均衡｜🐉關羽雙破＋⚡感電引雷剋制"
    },
    cat: {
      id: "cat", name: "🐱 影爪黑貓刺客", sprite: "enemy_cat",
      hp: 188, speed: 118, gold: 9, meatRate: 0.25, meatVal: 2, exp: 18, pts: 42, dmg: 2, wallDmg: 14, blockWeight: 1, stealth: true, scale: 0.96, special: "assassin",
      tag: "高速潛行", counter: "剋星：👁️諸葛亮 / 3階神機弓兵 / 🥁擂鼓破隱"
    },
    bat: {
      id: "bat", name: "🦇 夜影蝙蝠刺客", sprite: "enemy_bat",
      hp: 175, speed: 112, gold: 9, meatRate: 0.25, meatVal: 2, exp: 18, pts: 44, dmg: 2, wallDmg: 12, blockWeight: 0, stealth: true, flying: true, scale: 0.98, special: "assassin",
      tag: "空中潛行・飛越城外前排", counter: "直撲城頭！須靠城牆🏹弓弩＋👁️諸葛防空"
    },
    boar: {
      id: "boar", name: "🐗 重甲山豬衛", sprite: "enemy_boar",
      hp: 430, speed: 58, gold: 10, meatRate: 0.26, meatVal: 2, exp: 22, pts: 42, dmg: 2, wallDmg: 22, blockWeight: 2, armor: 0.58, scale: 1.12,
      tag: "重甲撞城・佔2阻擋", counter: "撞牆極痛！🐉關羽破甲 / 👁️天雷 / ⚔️呂布真傷"
    },
    turtle: {
      id: "turtle", name: "🐢 鐵甲巨龜衛", sprite: "enemy_turtle",
      hp: 390, shield: 360, speed: 50, gold: 12, meatRate: 0.30, meatVal: 2, exp: 24, pts: 48, dmg: 2, wallDmg: 20, blockWeight: 2, armor: 0.52, scale: 1.14, special: "shield",
      tag: "重甲厚盾・佔2阻擋", counter: "剋星：⚡趙雲＆長槍兵碎盾 → ⚔️呂布追擊"
    },
    raccoon: {
      id: "raccoon", name: "🦝 爆裂浣熊兵", sprite: "enemy_raccoon",
      hp: 265, shield: 320, speed: 68, gold: 10, meatRate: 0.25, meatVal: 2, exp: 22, pts: 46, dmg: 2, wallDmg: 18, blockWeight: 1, scale: 1.04, special: "shield", bombHaste: true,
      tag: "厚盾・亡語加速", counter: "死後炸藥讓周圍加速｜💥張飛暈殺或⚡趙雲碎盾"
    },
    fox: {
      id: "fox", name: "🦊 白狐道醫", sprite: "enemy_fox",
      hp: 295, speed: 70, gold: 11, meatRate: 0.28, meatVal: 2, exp: 24, pts: 48, dmg: 2, wallDmg: 10, blockWeight: 1, magRes: 0.48, healer: true, scale: 1.04, special: "medic",
      tag: "魔抗・群體強奶", counter: "剋星：💥張飛封療 / ⚔️呂布自動專切"
    },
    crow: {
      id: "crow", name: "🐦‍⬛ 鬼火烏鴉妖道", sprite: "enemy_crow",
      hp: 310, shield: 190, speed: 68, gold: 11, meatRate: 0.28, meatVal: 2, exp: 24, pts: 50, dmg: 2, wallDmg: 14, blockWeight: 1, magRes: 0.55, healer: true, scale: 1.06, special: "medic",
      tag: "55%魔抗・鬼火護符回血", counter: "諸葛電不太動｜物理長槍＋張飛封療＋呂布斬殺"
    },
    boss_bear: {
      id: "boss_bear", name: "🐻 黑熊魔將", sprite: "boss_bear",
      hp: 4400, shield: 1600, speed: 48, gold: 130, meatRate: 1.0, meatVal: 18, exp: 200, pts: 480, dmg: 6, wallDmg: 48, blockWeight: 3, armor: 0.46, boss: true, scale: 1.72,
      tag: "重裝攻城頭目・佔3阻擋", counter: "砸城極猛！半血狂暴再盾｜開武將衝陣無雙集火"
    },
    boss_tiger: {
      id: "boss_tiger", name: "🐯 金虎魔將", sprite: "boss_tiger",
      hp: 7200, shield: 2400, speed: 50, gold: 180, meatRate: 1.0, meatVal: 28, exp: 300, pts: 750, dmg: 8, wallDmg: 62, blockWeight: 3, armor: 0.40, magRes: 0.34, boss: true, scale: 1.85,
      tag: "獸軍大將・大量鮮肉", counter: "高攻速狂暴｜吃肉犒賞三軍（兼修城牆）＋齊放無雙"
    },
    boss_dragon: {
      id: "boss_dragon", name: "🐉 墨焰魔龍王", sprite: "boss_dragon",
      hp: 10200, shield: 3400, speed: 45, gold: 260, meatRate: 1.0, meatVal: 45, exp: 420, pts: 1100, dmg: 12, wallDmg: 78, blockWeight: 0, armor: 0.36, magRes: 0.36, healer: true, flying: true, boss: true, scale: 1.98,
      tag: "終極魔龍・凌空吐焰攻城", counter: "飛越前排直撲城牆！城頭弓陣＋全軍衝陣無雙終結！"
    }
  };

  function makeWaves(theme) {
    const midBoss = theme === "snow" || theme === "allstar" ? "boss_tiger" : "boss_bear";
    const endBoss = theme === "classic" ? "boss_tiger" : "boss_dragon";
    const isAllStar = theme === "allstar";
    return [
      { groups: [{ t: "rat", n: 22, iv: 0.34 }, { t: "wolf", n: 5, iv: 0.50 }] },
      { groups: [{ t: "rat", n: 22, iv: 0.26 }, { t: "wolf", n: 10, iv: 0.38 }, { t: "raccoon", n: 5, iv: 0.54 }] },
      { groups: [{ t: "snake", n: 12, iv: 0.34 }, { t: "boar", n: 7, iv: 0.50 }, { t: "fox", n: 5, iv: 0.64 }, { t: "rat", n: 24, iv: 0.22 }] },
      { groups: [{ t: "cat", n: 13, iv: 0.34 }, { t: "bat", n: 10, iv: 0.40 }, { t: "turtle", n: 6, iv: 0.54 }, { t: "wolf", n: 15, iv: 0.26 }] },
      { groups: [{ t: "raccoon", n: 8, iv: 0.42 }, { t: midBoss, n: 1, iv: 1.2 }, { t: "crow", n: 5, iv: 0.58 }, { t: "rat", n: 30, iv: 0.17 }] },
      { groups: [{ t: "boar", n: 13, iv: 0.38 }, { t: "turtle", n: 9, iv: 0.44 }, { t: "fox", n: 7, iv: 0.54 }, { t: "wolf", n: 20, iv: 0.22 }] },
      { groups: [{ t: "cat", n: 16, iv: 0.28 }, { t: "bat", n: 15, iv: 0.30 }, { t: "snake", n: 15, iv: 0.32 }, { t: "rat", n: 34, iv: 0.15 }] },
      { groups: [{ t: "turtle", n: 13, iv: 0.38 }, { t: "crow", n: 8, iv: 0.46 }, { t: "raccoon", n: 13, iv: 0.38 }, { t: "wolf", n: 22, iv: 0.20 }] },
      { groups: [{ t: "boss_bear", n: 1, iv: 1.6 }, { t: "boar", n: 15, iv: 0.34 }, { t: "bat", n: 15, iv: 0.28 }, { t: "fox", n: 8, iv: 0.48 }, { t: "rat", n: 38, iv: 0.14 }] },
      { groups: [
        { t: "turtle", n: 9, iv: 0.40 },
        { t: endBoss, n: 1, iv: 1.5 },
        ...(isAllStar ? [{ t: "boss_tiger", n: 1, iv: 2.2 }] : []),
        { t: "crow", n: 8, iv: 0.46 },
        { t: "cat", n: 16, iv: 0.26 },
        { t: "wolf", n: 22, iv: 0.20 },
        { t: "rat", n: 40, iv: 0.13 }
      ] }
    ];
  }

  function makeEndlessWave(waveIdx) {
    const k = waveIdx - 9;
    const isBoss = (waveIdx + 1) % 5 === 0;
    const iv = Math.max(0.10, 0.24 - k * 0.007);
    const groups = [
      { t: "rat", n: 36 + Math.min(48, k * 4), iv: Math.max(0.09, iv - 0.04) },
      { t: "wolf", n: 16 + Math.min(24, k * 2), iv: iv + 0.02 },
      { t: "turtle", n: 10 + Math.min(18, k * 2), iv: iv + 0.08 },
      { t: "bat", n: 14 + Math.min(22, k * 2), iv: iv + 0.02 },
      { t: "crow", n: 6 + Math.min(12, k), iv: iv + 0.12 }
    ];
    if (isBoss) {
      const cyc = ((waveIdx + 1) / 5) % 3;
      const bType = cyc === 0 ? "boss_dragon" : (cyc === 1 ? "boss_tiger" : "boss_bear");
      groups.splice(2, 0, { t: bType, n: 1 + Math.floor(k / 10), iv: 1.8 });
    }
    return { groups };
  }

  // =========================================================
  // 模式 B：🏰 聖盔谷攻城戰（獨立可拆模組・無死板四線道！）
  //   城外野戰前排 (y=755) -> 城下中排 (y=905) -> 巨石城牆 (y=975~1145) -> 城頭高台後排 (y=1075)
  // =========================================================
  const MODE_B_SIEGE = {
    wallY: 975,       // 地面怪物衝到這裡開始猛砸城牆！
    flyWallY: 942,    // 飛行怪直撲城頭上空攻擊城牆！
    frontY: 755,
    midY: 905,
    wallTopY: 1075,
    pads: [
      // 🛡️ 城外野戰前排（在拒馬防線外扛怪！覆蓋整個 800px 城外荒野）
      { id: 0,  x: 175, y: 755, row: "front", onWall: false },
      { id: 1,  x: 325, y: 755, row: "front", onWall: false },
      { id: 2,  x: 475, y: 755, row: "front", onWall: false },
      { id: 3,  x: 625, y: 755, row: "front", onWall: false },
      // ⚔️ 城下甕城中排（緊貼城牆腳下，長槍越過前排瘋狂貫穿＋保護城門）
      { id: 4,  x: 175, y: 905, row: "mid",   onWall: false },
      { id: 5,  x: 325, y: 905, row: "mid",   onWall: false },
      { id: 6,  x: 475, y: 905, row: "mid",   onWall: false },
      { id: 7,  x: 625, y: 905, row: "mid",   onWall: false },
      // 🏹 城牆垛口高台後排（站在聖盔巨牆頂端！射程+38%・攻速+12%・對空+25%）
      { id: 8,  x: 175, y: 1075, row: "back", onWall: true },
      { id: 9,  x: 325, y: 1075, row: "back", onWall: true },
      { id: 10, x: 475, y: 1075, row: "back", onWall: true },
      { id: 11, x: 625, y: 1075, row: "back", onWall: true }
    ]
  };

  // =========================================================
  // 模式 A：5 大關（v4.1 精校道距 ~185px，全部戰位貼路 80~95px，零打不到死角！）
  // =========================================================
  const STAGES = [
    {
      id: "bamboo_zig", index: 1, name: "第一關・竹林短曲陣", shortName: "竹林短曲",
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 240,
      mechanicLabel: "📐 精校緊湊五折道｜14 貼路黃金位｜鼠狼虎獸軍",
      mechanicType: "bamboo", hpScale: 1.0,
      path: [
        { x: 400, y: 220 }, { x: 400, y: 295 }, { x: 145, y: 295 }, { x: 145, y: 485 },
        { x: 655, y: 485 }, { x: 655, y: 675 }, { x: 145, y: 675 }, { x: 145, y: 865 },
        { x: 655, y: 865 }, { x: 655, y: 1055 }, { x: 145, y: 1055 }, { x: 145, y: 1215 },
        { x: 400, y: 1215 }
      ],
      pads: [
        { id: 0,  x: 245, y: 390, row: "front" }, { id: 1,  x: 400, y: 390, row: "front" }, { id: 2,  x: 555, y: 390, row: "front" },
        { id: 3,  x: 245, y: 580, row: "mid" },   { id: 4,  x: 400, y: 580, row: "mid" },   { id: 5,  x: 555, y: 580, row: "mid" },
        { id: 6,  x: 245, y: 770, row: "mid" },   { id: 7,  x: 400, y: 770, row: "mid" },   { id: 8,  x: 555, y: 770, row: "back" },
        { id: 9,  x: 245, y: 960, row: "back" },  { id: 10, x: 400, y: 960, row: "back" },  { id: 11, x: 555, y: 960, row: "back" },
        { id: 12, x: 280, y: 1135, row: "back" }, { id: 13, x: 520, y: 1135, row: "back" }
      ],
      slipZones: [],
      waves: makeWaves("classic")
    },
    {
      id: "bamboo_coil", index: 2, name: "第二關・盤龍演武場", shortName: "盤龍演武",
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 255,
      mechanicLabel: "🐉 中央集火回字道｜14 貼路黃金位｜魔龍王初登場",
      mechanicType: "bamboo", hpScale: 1.15,
      path: [
        { x: 400, y: 220 }, { x: 400, y: 295 }, { x: 655, y: 295 }, { x: 655, y: 675 },
        { x: 480, y: 675 }, { x: 480, y: 465 }, { x: 320, y: 465 }, { x: 320, y: 675 },
        { x: 145, y: 675 }, { x: 145, y: 875 }, { x: 655, y: 875 }, { x: 655, y: 1075 },
        { x: 145, y: 1075 }, { x: 145, y: 1215 }, { x: 400, y: 1215 }
      ],
      pads: [
        { id: 0,  x: 275, y: 380, row: "front" }, { id: 1,  x: 400, y: 380, row: "front" }, { id: 2,  x: 568, y: 380, row: "front" },
        { id: 3,  x: 232, y: 570, row: "mid" },   { id: 4,  x: 400, y: 570, row: "mid" },   { id: 5,  x: 568, y: 570, row: "mid" },
        { id: 6,  x: 245, y: 775, row: "mid" },   { id: 7,  x: 400, y: 775, row: "mid" },   { id: 8,  x: 555, y: 775, row: "back" },
        { id: 9,  x: 245, y: 975, row: "back" },  { id: 10, x: 400, y: 975, row: "back" },  { id: 11, x: 555, y: 975, row: "back" },
        { id: 12, x: 280, y: 1145, row: "back" }, { id: 13, x: 520, y: 1145, row: "back" }
      ],
      slipZones: [],
      waves: makeWaves("animal")
    },
    {
      id: "maple_fort", index: 3, name: "第三關・秋楓棧道營", shortName: "秋楓棧道",
      mapSprite: "map_maple_fort", unlocked: true, startGold: 270,
      mechanicLabel: "🍁 雙折秋楓隘口｜13 貼路黃金位｜全獸軍壓境",
      mechanicType: "maple", hpScale: 1.28,
      path: [
        { x: 400, y: 220 }, { x: 400, y: 295 }, { x: 145, y: 295 }, { x: 145, y: 635 },
        { x: 335, y: 635 }, { x: 335, y: 465 }, { x: 655, y: 465 }, { x: 655, y: 815 },
        { x: 145, y: 815 }, { x: 145, y: 1010 }, { x: 655, y: 1010 }, { x: 655, y: 1210 },
        { x: 400, y: 1210 }
      ],
      pads: [
        { id: 0,  x: 240, y: 380, row: "front" }, { id: 1,  x: 490, y: 380, row: "front" }, { id: 2,  x: 605, y: 380, row: "front" },
        { id: 3,  x: 240, y: 550, row: "mid" },   { id: 4,  x: 495, y: 550, row: "mid" },   { id: 5,  x: 565, y: 725, row: "mid" },
        { id: 6,  x: 245, y: 725, row: "mid" },   { id: 7,  x: 400, y: 725, row: "back" },
        { id: 8,  x: 245, y: 912, row: "back" },  { id: 9,  x: 400, y: 912, row: "back" },  { id: 10, x: 555, y: 912, row: "back" },
        { id: 11, x: 275, y: 1110, row: "back" }, { id: 12, x: 525, y: 1110, row: "back" }
      ],
      slipZones: [],
      waves: makeWaves("animal")
    },
    {
      id: "snow_pass", index: 4, name: "第四關・寒松冰道雪關", shortName: "寒松雪關",
      mapSprite: "map_snow_pass", unlocked: true, startGold: 285,
      mechanicLabel: "❄️ 二處結冰滑道｜敵速 +40% · ⚡雷傷＆引雷 +45%",
      mechanicType: "snow", hpScale: 1.38,
      path: [
        { x: 400, y: 220 }, { x: 400, y: 295 }, { x: 640, y: 295 }, { x: 640, y: 485 },
        { x: 160, y: 485 }, { x: 160, y: 675 }, { x: 640, y: 675 }, { x: 640, y: 865 },
        { x: 160, y: 865 }, { x: 160, y: 1055 }, { x: 640, y: 1055 }, { x: 640, y: 1215 },
        { x: 400, y: 1215 }
      ],
      pads: [
        { id: 0,  x: 255, y: 390, row: "front" }, { id: 1,  x: 400, y: 390, row: "front" }, { id: 2,  x: 545, y: 390, row: "front" },
        { id: 3,  x: 255, y: 580, row: "mid" },   { id: 4,  x: 400, y: 580, row: "mid" },   { id: 5,  x: 545, y: 580, row: "mid" },
        { id: 6,  x: 255, y: 770, row: "mid" },   { id: 7,  x: 400, y: 770, row: "mid" },   { id: 8,  x: 545, y: 770, row: "back" },
        { id: 9,  x: 255, y: 960, row: "back" },  { id: 10, x: 400, y: 960, row: "back" },  { id: 11, x: 545, y: 960, row: "back" },
        { id: 12, x: 280, y: 1135, row: "back" }, { id: 13, x: 520, y: 1135, row: "back" }
      ],
      slipZones: [
        { x: 400, y: 485, r: 66 },
        { x: 400, y: 865, r: 66 }
      ],
      waves: makeWaves("snow")
    },
    {
      id: "red_cliff", index: 5, name: "第五關・赤壁魔龍決戰", shortName: "赤壁炎寨",
      mapSprite: "map_maple_fort", unlocked: true, startGold: 305,
      mechanicLabel: "🔥 五折烈焰決戰道｜14 貼路黃金位｜虎龍雙魔王會戰",
      mechanicType: "maple", hpScale: 1.48,
      path: [
        { x: 400, y: 220 }, { x: 400, y: 295 }, { x: 135, y: 295 }, { x: 135, y: 480 },
        { x: 665, y: 480 }, { x: 665, y: 665 }, { x: 135, y: 665 }, { x: 135, y: 850 },
        { x: 665, y: 850 }, { x: 665, y: 1035 }, { x: 135, y: 1035 }, { x: 135, y: 1215 },
        { x: 400, y: 1215 }
      ],
      pads: [
        { id: 0,  x: 245, y: 388, row: "front" }, { id: 1,  x: 400, y: 388, row: "front" }, { id: 2,  x: 555, y: 388, row: "front" },
        { id: 3,  x: 245, y: 572, row: "front" }, { id: 4,  x: 400, y: 572, row: "mid" },   { id: 5,  x: 555, y: 572, row: "mid" },
        { id: 6,  x: 245, y: 758, row: "mid" },   { id: 7,  x: 400, y: 758, row: "mid" },   { id: 8,  x: 555, y: 758, row: "back" },
        { id: 9,  x: 245, y: 942, row: "back" },  { id: 10, x: 400, y: 942, row: "back" },  { id: 11, x: 555, y: 942, row: "back" },
        { id: 12, x: 275, y: 1125, row: "back" }, { id: 13, x: 525, y: 1125, row: "back" }
      ],
      slipZones: [],
      waves: makeWaves("allstar")
    }
  ];

  function getUnitDef(unitId) {
    return HEROES[unitId] || SOLDIERS[unitId] || null;
  }

  return {
    MAP_W, MAP_H, ECON, EXP_TABLE, RELICS, SOLDIERS, HEROES, ENEMIES, STAGES,
    MODE_B_SIEGE,
    makeEndlessWave, getUnitDef,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
