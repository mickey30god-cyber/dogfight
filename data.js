/* =========================================================
   犬關羽：墨影塔防 v4.3 — 三國自由野戰軍團 × 盾攻分化 × 兵營升階
   純三國動物／妖獸軍團（13種生物）× 3營5階犬兵 × 6大唯一犬將
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1440;

  const ECON = {
    startGold: 240,
    startHp: 20,
    campMaxHp: 1200,
    maxSoldiersB: 18,
    soldierRespawnTime: 5.0,
    heroRespawnTime: 6.0,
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
    { id: "r_swiftmv", icon: "🔄", name: "疾行軍令", stat: "戰中移防免費・全軍移速 +25%" },
    { id: "r_crit",    icon: "👑", name: "無雙暴走", stat: "全軍暴擊率 +12%・暴擊傷害 +35%" },
    { id: "r_legion",  icon: "🛡️", name: "虎賁精銳", stat: "全場普通犬兵血量 +35%・攻速 +25%" }
  ];

  // =========================================================
  // 三大三國犬兵營（明顯區分「重盾坦度」vs「槍弓高攻脆皮」！兵種整體升 1→5 階）
  // =========================================================
  const SOLDIERS = {
    soldier_shield: {
      id: "soldier_shield", name: "重盾犬兵", shortName: "重盾營",
      row: "front", rowLabel: "前排鐵盾", sprite: "soldier_shield",
      cost: 45, color: "#c9963a", dmgType: "phys",
      // 高血、高減傷、高阻擋、低單體輸出 → 真正的前排肉盾！
      maxHp: 560, dmgRed: 0.45, thorns: 0.22,
      dmg: 22, range: 170, meleeReach: 72, rate: 0.88, crit: 0.08, splash: 82, maxTargets: 5, block: 4,
      moveSpeed: 136, idealDist: 44, retreatDist: 0,
      tag: "🛡️ 鐵壁扛傷・嘲諷拉怪",
      commanderHint: "跟隨 🐉關羽 / 💥張飛 扛線",
      tiers: [
        { tier: 1, name: "木盾新兵", cost: 0,   hpMul: 1.00, dmgMul: 1.00, rateMul: 1.00, rangeMul: 1.00, dmgRed: 0.45, block: 4, stat: "血560・減傷45%・阻擋4敵" },
        { tier: 2, name: "虎賁重盾", cost: 75,  hpMul: 1.45, dmgMul: 1.32, rateMul: 1.10, rangeMul: 1.04, dmgRed: 0.50, block: 5, stat: "血+45%・減傷50%・25%盾擊暈" },
        { tier: 3, name: "白毦鐵衛", cost: 135, hpMul: 1.98, dmgMul: 1.72, rateMul: 1.20, rangeMul: 1.08, dmgRed: 0.55, block: 6, stat: "血+98%・減傷55%・橫掃破甲40%" },
        { tier: 4, name: "陷陣精銳", cost: 210, hpMul: 2.65, dmgMul: 2.20, rateMul: 1.30, rangeMul: 1.12, dmgRed: 0.60, block: 7, stat: "血+165%・減傷60%・附封療60%" },
        { tier: 5, name: "武聖親衛", cost: 310, hpMul: 3.45, dmgMul: 2.80, rateMul: 1.42, rangeMul: 1.15, dmgRed: 0.65, block: 8, stat: "血+245%・減傷65%・強反傷破甲" }
      ]
    },
    soldier_spear: {
      id: "soldier_spear", name: "長槍犬兵", shortName: "長槍營",
      row: "mid", rowLabel: "中距刺殺", sprite: "soldier_spear",
      cost: 55, color: "#d65a3a", dmgType: "phys",
      // 中低血、低防，但極高貫穿火力＋碎盾破甲！會拉開中距離輸出
      maxHp: 210, dmgRed: 0.14, thorns: 0,
      dmg: 38, range: 225, meleeReach: 165, rate: 1.62, crit: 0.18, pierce: 2, block: 1,
      moveSpeed: 148, idealDist: 132, retreatDist: 82,
      tag: "⚔️ 高攻脆皮・貫穿破盾",
      commanderHint: "跟隨 ⚡趙雲 / ⚔️呂布 突刺",
      tiers: [
        { tier: 1, name: "竹槍步卒", cost: 0,   hpMul: 1.00, dmgMul: 1.00, rateMul: 1.00, rangeMul: 1.00, pierce: 2, stat: "高攻貫穿2敵・破盾+40%" },
        { tier: 2, name: "赤纓長槍", cost: 85,  hpMul: 1.30, dmgMul: 1.44, rateMul: 1.14, rangeMul: 1.05, pierce: 3, stat: "攻+44%・貫穿3敵・破盾+75%" },
        { tier: 3, name: "龍膽槍騎", cost: 150, hpMul: 1.65, dmgMul: 1.98, rateMul: 1.28, rangeMul: 1.10, pierce: 4, stat: "攻+98%・貫穿4敵・無視45%防" },
        { tier: 4, name: "無當破甲", cost: 230, hpMul: 2.05, dmgMul: 2.65, rateMul: 1.40, rangeMul: 1.14, pierce: 5, stat: "攻+165%・暴率+15%・貫穿5敵" },
        { tier: 5, name: "無雙神槍", cost: 330, hpMul: 2.50, dmgMul: 3.45, rateMul: 1.54, rangeMul: 1.18, pierce: 6, stat: "攻+245%・30%機率雙連穿刺" }
      ]
    },
    soldier_archer: {
      id: "soldier_archer", name: "弓弩犬兵", shortName: "弓弩營",
      row: "back", rowLabel: "遠距齊射", sprite: "soldier_archer",
      cost: 55, color: "#3b92c9", dmgType: "phys",
      // 玻璃大砲：極脆皮但射程最遠、多箭爆發＋防空反隱！遇敵自動拉打風箏
      maxHp: 145, dmgRed: 0.05, thorns: 0,
      dmg: 36, range: 288, meleeReach: 265, rate: 1.46, crit: 0.18, multiShot: 1, block: 0,
      moveSpeed: 142, idealDist: 235, retreatDist: 150,
      tag: "🏹 遠距玻璃砲・防空反隱",
      commanderHint: "跟隨 👁️諸葛 / ✨劉備 齊射",
      tiers: [
        { tier: 1, name: "獵弓犬兵", cost: 0,   hpMul: 1.00, dmgMul: 1.00, rateMul: 1.00, rangeMul: 1.00, multiShot: 1, stat: "超遠拉打・優先擊落飛怪" },
        { tier: 2, name: "連弩營兵", cost: 85,  hpMul: 1.25, dmgMul: 1.40, rateMul: 1.14, rangeMul: 1.05, multiShot: 2, stat: "雙箭齊射・緩速25%" },
        { tier: 3, name: "諸葛神弩", cost: 150, hpMul: 1.55, dmgMul: 1.92, rateMul: 1.26, rangeMul: 1.10, multiShot: 3, stat: "三發火箭濺射・永久👁️反隱" },
        { tier: 4, name: "奇門火矢", cost: 230, hpMul: 1.90, dmgMul: 2.55, rateMul: 1.38, rangeMul: 1.14, multiShot: 3, stat: "三箭爆炎・附易傷25%" },
        { tier: 5, name: "八陣天弓", cost: 330, hpMul: 2.30, dmgMul: 3.30, rateMul: 1.50, rangeMul: 1.18, multiShot: 4, stat: "四箭齊發・對空傷害+60%" }
      ]
    }
  };

  // =========================================================
  // 六大唯一三國犬武將（關羽/張飛硬扛、趙雲/呂布切殺、諸葛/劉備遠程策應與回血！）
  // =========================================================
  const HEROES = {
    guanyu: {
      id: "guanyu", name: "關羽", fullName: "貴賓・關羽",
      row: "front", rowLabel: "重盾統帥", sprite: "guanyu",
      maxHp: 1350, dmgRed: 0.48, moveSpeed: 156, idealDist: 52, retreatDist: 0,
      tag: "🐉 武聖雙破・率領重盾營", tdTag: "🐉 橫掃雙破甲・每3擊青龍刀氣", combo: "重盾營隨行護衛・血+30%/攻+30%・雙破甲",
      commanderBuff: "率領🛡️重盾營：血+30%・攻+30%・阻擋+1",
      ult: { name: "青龍偃月破", stat: "[散開衝陣] 小兵散開・單騎 460%真傷雙破" },
      ults: {
        A: { name: "青龍偃月破", stat: "[散開衝陣] 小兵散開・單騎 460%真傷雙破" },
        B: { name: "單騎武聖斬", stat: "[突王必殺] 飛斬頭目 1050%真傷・暈1.8s" }
      },
      cost: 105, color: "#22a86e", block: 6,
      dmg: 74, range: 205, rate: 1.00, crit: 0.20, splash: 92, maxTargets: 6, armorBreak: 0.60, magBreak: 0.35, dmgType: "phys",
      skills: {
        3: { A: { name: "青龍暴斬", stat: "暴+15%・暴傷+35%" }, B: { name: "武聖雙破", stat: "雙破75%/50%・+2敵" } },
        6: { A: { name: "真傷刀氣", stat: "3擊青龍改真傷" },     B: { name: "寒霜偃月", stat: "刀氣附緩速35%" } },
        9: { A: { name: "武聖狂斬", stat: "速+25%・暴傷+50%" }, B: { name: "青龍連波", stat: "每2擊放大刀氣" } }
      }
    },
    zhaoyun: {
      id: "zhaoyun", name: "趙雲", fullName: "黃金獵犬・趙雲",
      row: "mid", rowLabel: "長槍統帥", sprite: "zhaoyun",
      maxHp: 760, dmgRed: 0.24, moveSpeed: 170, idealDist: 132, retreatDist: 76,
      tag: "⚡ 碎盾銀槍・率領長槍營", tdTag: "⚡ 高速直線貫穿・專碎厚盾", combo: "長槍營隨行突刺・速+25%/破盾+50%",
      commanderBuff: "率領⚔️長槍營：攻速+25%・破盾+50%・貫穿+1",
      ult: { name: "七進七出", stat: "[散開衝陣] 小兵散開・穿梭怪群5.5秒狂速" },
      ults: {
        A: { name: "七進七出", stat: "[散開衝陣] 小兵散開・穿梭怪群5.5秒狂速" },
        B: { name: "龍膽破王槍", stat: "[突王必殺] 衝臉頭目 5 連刺 920%・碎盾" }
      },
      cost: 100, color: "#3888db", block: 2,
      dmg: 28, range: 230, rate: 2.08, crit: 0.18, pierce: 4, dmgType: "phys",
      skills: {
        3: { A: { name: "百鳥朝鳳", stat: "速+20%・貫穿+2" },   B: { name: "龍膽穿雲", stat: "程+16%・易傷+35%" } },
        6: { A: { name: "七進疊速", stat: "連刺疊速上限提高" }, B: { name: "銀槍碎盾", stat: "碎盾傷害+90%" } },
        9: { A: { name: "雙龍貫日", stat: "每3擊傷害175%" },    B: { name: "雷龍穿刺", stat: "普攻附35%雷傷" } }
      }
    },
    zhangfei: {
      id: "zhangfei", name: "張飛", fullName: "柴犬・張飛",
      row: "front", rowLabel: "重盾統帥", sprite: "zhangfei",
      maxHp: 1520, dmgRed: 0.54, moveSpeed: 152, idealDist: 46, retreatDist: 0,
      tag: "💥 萬夫重坦・率領重盾營", tdTag: "💥 震地群暈・封鎖敵軍治療", combo: "重盾營隨行壓陣・減傷+10%/暈率+15%/封療",
      commanderBuff: "率領🛡️重盾營：血+35%・封療60%・暈率+15%",
      ult: { name: "長坂斷橋吼", stat: "[散開衝陣] 小兵散開・躍入敵陣震暈1.8s" },
      ults: {
        A: { name: "長坂斷橋吼", stat: "[散開衝陣] 小兵散開・躍入敵陣震暈1.8s" },
        B: { name: "萬夫裂地吼", stat: "[突王必殺] 猛砸頭目 700%真傷・封療8s" }
      },
      cost: 105, color: "#d94b2b", block: 7,
      dmg: 58, range: 192, rate: 0.86, crit: 0.12, splash: 92, maxTargets: 6, stunChance: 0.28, antiHeal: 0.80, dmgType: "phys",
      skills: {
        3: { A: { name: "當陽震吼", stat: "暈率36%・4擊破隱" }, B: { name: "丈八裂矛", stat: "範圍+25%・100%封療" } },
        6: { A: { name: "赤墨流血", stat: "附5秒流血真傷" },    B: { name: "鎮軍重壓", stat: "附緩速35%・封療延長" } },
        9: { A: { name: "萬夫莫敵", stat: "攻+30%・範圍+20%" }, B: { name: "連環震地", stat: "速+25%・打暈+50%" } }
      }
    },
    zhuge: {
      id: "zhuge", name: "諸葛亮", fullName: "邊牧・諸葛亮",
      row: "back", rowLabel: "弓弩統帥", sprite: "zhuge",
      maxHp: 560, dmgRed: 0.15, moveSpeed: 146, idealDist: 238, retreatDist: 148,
      tag: "👁️ 臥龍天雷・率領弓弩營", tdTag: "👁️ 全圖反隱・連鎖感電緩速", combo: "弓弩營結陣隨行・全獲👁️反隱與感電",
      commanderBuff: "率領🏹弓弩營：射程+25%・永久👁️反隱・附感電",
      ult: { name: "七星落雷陣", stat: "[散開衝陣] 小兵散開・降 10 道天雷緩速" },
      ults: {
        A: { name: "七星落雷陣", stat: "[散開衝陣] 小兵散開・降 10 道天雷緩速" },
        B: { name: "八陣天牢雷", stat: "[突王必殺] 鎖王 5 連天雷 850%・易傷50%" }
      },
      cost: 115, color: "#228be6", block: 0,
      dmg: 34, range: 268, rate: 1.04, crit: 0.12, chain: 5, trueSight: true, slow: 0.34, dmgType: "lightning",
      skills: {
        3: { A: { name: "九霄狂雷", stat: "連鎖+2・雷傷+25%" }, B: { name: "奇門八卦", stat: "程+16%・易傷+30%" } },
        6: { A: { name: "寒風麻痺", stat: "緩45%・冰道必暈" },  B: { name: "引雷增幅", stat: "引雷連攜+65%" } },
        9: { A: { name: "臥龍天劫", stat: "連鎖+2・暴率+18%" }, B: { name: "八陣神算", stat: "鄰位友軍速+18%" } }
      }
    },
    lubu: {
      id: "lubu", name: "呂布", fullName: "柯基・呂布",
      row: "mid", rowLabel: "長槍統帥", sprite: "lubu",
      maxHp: 880, dmgRed: 0.28, moveSpeed: 166, idealDist: 138, retreatDist: 74,
      tag: "⚔️ 鬼神真傷・率領長槍營", tdTag: "⚔️ 無視防禦真傷・破盾追擊斬王", combo: "長槍營隨行斬將・暴+15%/無視物防",
      commanderBuff: "率領⚔️長槍營：攻+30%・暴+15%・無視30%防",
      ult: { name: "無雙天下", stat: "[散開斬王] 小兵散開・躍殺頭目 3 連真傷戟" },
      ults: {
        A: { name: "無雙天下", stat: "[散開斬王] 小兵散開・躍殺頭目 3 連真傷戟" },
        B: { name: "鬼神滅世戟", stat: "[散開衝陣] 小兵散開・6 道猩紅真傷戟" }
      },
      cost: 130, color: "#b0253f", block: 3,
      dmg: 142, range: 275, rate: 0.65, crit: 0.26, executePct: 0.20, dmgType: "true",
      skills: {
        3: { A: { name: "鬼神斬殺", stat: "25%斬殺・殺敵加速" }, B: { name: "方天滅世", stat: "暴傷+50%・4敵濺射" } },
        6: { A: { name: "弒神真戟", stat: "對王/特種傷+45%" },   B: { name: "赤兔狂奔", stat: "速+25%・程+12%" } },
        9: { A: { name: "雙重天罰", stat: "每2擊雙重畫戟" },     B: { name: "鬼神降臨", stat: "斬殺32%・碎盾翻倍" } }
      }
    },
    liubei: {
      id: "liubei", name: "劉備", fullName: "薩摩耶・劉備",
      row: "back", rowLabel: "弓弩統帥", sprite: "liubei",
      maxHp: 680, dmgRed: 0.20, moveSpeed: 150, idealDist: 220, retreatDist: 138,
      tag: "✨ 仁德回血・率領弓弩營", tdTag: "✨ 全場增傷加速光環・殺敵掉錢", combo: "光環持續治療周圍友軍・弓弩營攻+25%/掉錢",
      commanderBuff: "率領🏹弓弩營：攻+25%・速+18%・全軍持續回血",
      ult: { name: "仁德天降", stat: "[散開振奮] 全軍回血50%・攻+40%・+💰55" },
      ults: {
        A: { name: "仁德天降", stat: "[散開振奮] 全軍回血50%・攻+40%・+💰55" },
        B: { name: "漢帝討逆令", stat: "[決戰狂熱] 全軍滿血・攻+50%速+30%・補怒" }
      },
      cost: 95, color: "#e09f24", block: 0,
      dmg: 22, range: 268, rate: 0.98, crit: 0.10, auraAtk: 0.22, auraSpd: 0.16, goldBonus: 1, dmgType: "phys",
      skills: {
        3: { A: { name: "仁德盛世", stat: "光環+35%攻/+24%速" }, B: { name: "漢室財源", stat: "殺敵+💰3・波末+💰40" } },
        6: { A: { name: "桃園軍鼓", stat: "光環友軍暴+14%" },    B: { name: "聚財大陣", stat: "光環+25%・擂鼓CD-30%" } },
        9: { A: { name: "昭烈皇威", stat: "光環+50%攻/+34%速" }, B: { name: "萬民歸心", stat: "光環友軍經驗+50%" } }
      }
    }
  };

  // =========================================================
  // 13 種純三國妖獸敵軍（含對我軍攻擊力 atkDmg 與 對大營傷害 campDmg）
  // =========================================================
  const ENEMIES = {
    rat: {
      id: "rat", name: "🐭 黃巾鼠兵", sprite: "enemy_rat",
      hp: 68, speed: 92, gold: 4, meatRate: 0.10, meatVal: 1, exp: 8, pts: 15, dmg: 1, atkDmg: 14, campDmg: 6, blockWeight: 1, scale: 0.86,
      tag: "割草鼠海", counter: "成群脆皮｜重盾橫掃＋長槍貫穿爽快清屏"
    },
    wolf: {
      id: "wolf", name: "🐺 疾風灰狼賊", sprite: "enemy_wolf",
      hp: 128, speed: 108, gold: 6, meatRate: 0.16, meatVal: 1, exp: 13, pts: 24, dmg: 1, atkDmg: 24, campDmg: 10, blockWeight: 1, scale: 0.98,
      tag: "高速雙匕突擊", counter: "咬脆皮極痛｜務必用🛡️重盾營卡在前面攔截！"
    },
    snake: {
      id: "snake", name: "🐍 碧鱗毒蛇兵", sprite: "enemy_snake",
      hp: 240, speed: 84, gold: 8, meatRate: 0.20, meatVal: 1, exp: 16, pts: 32, dmg: 1, atkDmg: 28, campDmg: 12, blockWeight: 1, armor: 0.28, magRes: 0.28, scale: 1.02,
      tag: "雙抗毒刃精銳", counter: "雙抗均衡｜🐉關羽雙破＋⚡感電引雷剋制"
    },
    cat: {
      id: "cat", name: "🐱 影爪黑貓刺客", sprite: "enemy_cat",
      hp: 188, speed: 118, gold: 9, meatRate: 0.25, meatVal: 2, exp: 18, pts: 42, dmg: 2, atkDmg: 34, campDmg: 14, blockWeight: 1, stealth: true, scale: 0.96, special: "assassin",
      tag: "高速潛行", counter: "剋星：👁️諸葛亮 / 3階諸葛神弩 / 🥁擂鼓破隱"
    },
    bat: {
      id: "bat", name: "🦇 夜影蝙蝠刺客", sprite: "enemy_bat",
      hp: 175, speed: 112, gold: 9, meatRate: 0.25, meatVal: 2, exp: 18, pts: 44, dmg: 2, atkDmg: 22, campDmg: 12, blockWeight: 0, stealth: true, flying: true, scale: 0.98, special: "assassin",
      tag: "空中潛行・飛越盾陣", counter: "不受近戰阻擋！須靠🏹弓弩營＋👁️諸葛擊落"
    },
    boar: {
      id: "boar", name: "🐗 重甲山豬衛", sprite: "enemy_boar",
      hp: 430, speed: 58, gold: 10, meatRate: 0.26, meatVal: 2, exp: 22, pts: 42, dmg: 2, atkDmg: 42, campDmg: 22, blockWeight: 2, armor: 0.58, scale: 1.12,
      tag: "重甲猛撞・佔2阻擋", counter: "衝擊力驚人！🛡️重盾硬扛＋🐉關羽破甲＋⚔️長槍破防"
    },
    turtle: {
      id: "turtle", name: "🐢 鐵甲巨龜衛", sprite: "enemy_turtle",
      hp: 390, shield: 360, speed: 50, gold: 12, meatRate: 0.30, meatVal: 2, exp: 24, pts: 48, dmg: 2, atkDmg: 32, campDmg: 20, blockWeight: 2, armor: 0.52, scale: 1.14, special: "shield",
      tag: "重甲厚盾・佔2阻擋", counter: "剋星：⚡趙雲＆長槍營碎盾 → ⚔️呂布追擊"
    },
    raccoon: {
      id: "raccoon", name: "🦝 爆裂浣熊兵", sprite: "enemy_raccoon",
      hp: 265, shield: 320, speed: 68, gold: 10, meatRate: 0.25, meatVal: 2, exp: 22, pts: 46, dmg: 2, atkDmg: 28, campDmg: 18, blockWeight: 1, scale: 1.04, special: "shield", bombHaste: true,
      tag: "厚盾・亡語加速", counter: "死後炸藥讓周圍加速｜💥張飛暈殺或⚡趙雲碎盾"
    },
    fox: {
      id: "fox", name: "🦊 白狐道醫", sprite: "enemy_fox",
      hp: 295, speed: 70, gold: 11, meatRate: 0.28, meatVal: 2, exp: 24, pts: 48, dmg: 2, atkDmg: 18, campDmg: 10, blockWeight: 1, magRes: 0.48, healer: true, scale: 1.04, special: "medic",
      tag: "魔抗・群體強奶", counter: "剋星：💥張飛封療 / ⚔️呂布自動專切"
    },
    crow: {
      id: "crow", name: "🐦‍⬛ 鬼火烏鴉妖道", sprite: "enemy_crow",
      hp: 310, shield: 190, speed: 68, gold: 11, meatRate: 0.28, meatVal: 2, exp: 24, pts: 50, dmg: 2, atkDmg: 24, campDmg: 14, blockWeight: 1, magRes: 0.55, healer: true, scale: 1.06, special: "medic",
      tag: "55%魔抗・鬼火護符回血", counter: "諸葛電不太動｜物理長槍＋張飛封療＋呂布斬殺"
    },
    boss_bear: {
      id: "boss_bear", name: "🐻 黑熊魔將", sprite: "boss_bear",
      hp: 4400, shield: 1600, speed: 48, gold: 130, meatRate: 1.0, meatVal: 18, exp: 200, pts: 480, dmg: 6, atkDmg: 95, campDmg: 48, blockWeight: 3, armor: 0.46, boss: true, scale: 1.72,
      tag: "重裝大將・狼牙重擊", counter: "脆皮一棒秒！須靠🛡️重盾營與關羽張飛頂住，散開開無雙！"
    },
    boss_tiger: {
      id: "boss_tiger", name: "🐯 金虎魔將", sprite: "boss_tiger",
      hp: 7200, shield: 2400, speed: 50, gold: 180, meatRate: 1.0, meatVal: 28, exp: 300, pts: 750, dmg: 8, atkDmg: 118, campDmg: 62, blockWeight: 3, armor: 0.40, magRes: 0.34, boss: true, scale: 1.85,
      tag: "獸軍大將・大量鮮肉", counter: "高攻狂暴｜吃肉犒賞三軍回血＋全軍齊放無雙！"
    },
    boss_dragon: {
      id: "boss_dragon", name: "🐉 墨焰魔龍王", sprite: "boss_dragon",
      hp: 10200, shield: 3400, speed: 45, gold: 260, meatRate: 1.0, meatVal: 45, exp: 420, pts: 1100, dmg: 12, atkDmg: 135, campDmg: 78, blockWeight: 0, armor: 0.36, magRes: 0.36, healer: true, flying: true, boss: true, scale: 1.98,
      tag: "終極魔龍・盤空霸主", counter: "飛越盾陣直撲大營！弓弩齊射＋全軍衝陣無雙終結！"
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

  // 模式 B：⚔️ 三國群英野戰（純淨水墨庭園・無城牆・無四線・無石座！）
  const MODE_B_FIELD = {
    enemySpawnY: 225,
    campY: 1175,
    campX: 400,
    minX: 88,
    maxX: 712,
    minY: 265,
    maxY: 1155
  };

  // 模式 A：5 大關（保底九曲塔防，道距精校 185px，全部戰位貼路零死角）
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
    MODE_B_FIELD,
    makeEndlessWave, getUnitDef,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
