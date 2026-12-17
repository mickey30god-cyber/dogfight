/* =========================================================
   犬關羽：墨影塔防 v4.4 — 武將獨門絕技翻新 × 難度經濟再平衡 × 滿級無雙發光
   純三國動物／妖獸軍團（13種生物）× 3營5階犬兵 × 6大特色犬將
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1440;

  const ECON = {
    startGold: 230,
    startHp: 20,
    campMaxHp: 1200,
    maxSoldiersB: 18,
    soldierRespawnTime: 5.0,
    heroRespawnTime: 6.0,
    maxLevel: 10,
    maxMetaLv: 30,
    dupHeroCostStep: 0.65, // 模式 A 同名武將重複部署加價 65%，鼓勵多將羈絆
    baseInterestRate: 0.07,
    baseInterestCap: 32,
    streakCapStep: 4,
    maxInterestCap: 60,
    leakInterestRate: 0.03,
    leakInterestCap: 15,
    perfectBonusBase: 14,
    earlyMaxBonus: 55,
    drumCooldown: 22,
    drumDuration: 6.0,
    feastMeatCost: 20,
    feastDuration: 10.0,
    adjDist: 190,
    moveCostBattle: 15,
    autoWaveDelay: 1.8,
    heroUnlockMight: [12, 36, 74, 124, 188, 260]
  };

  const EXP_TABLE = [0, 80, 175, 305, 470, 680, 940, 1260, 1650, 2150, 999999];

  const RELICS = [
    { id: "r_thunder", icon: "⚡", name: "雷霆萬鈞", stat: "感電引雷傷害 +75%・範圍 +35%" },
    { id: "r_meat",    icon: "🍖", name: "豐收獵場", stat: "本局鮮肉掉落量 +50%（帶回局外養角）" },
    { id: "r_rage",    icon: "🔥", name: "怒氣狂潮", stat: "全軍無雙充能速度 +45%" },
    { id: "r_exp",     icon: "📈", name: "武聖特訓", stat: "全軍經驗獲取 +50%" },
    { id: "r_rich",    icon: "💰", name: "軍餉充盈", stat: "波末利息上限升至 95・立獲 💰110" },
    { id: "r_shred",   icon: "💥", name: "破甲風暴", stat: "對破甲／護盾敵軍傷害 +35%" },
    { id: "r_drum",    icon: "🥁", name: "戰鼓連鳴", stat: "擂鼓冷卻 -35%・持續 +2.5 秒" },
    { id: "r_swiftmv", icon: "🔄", name: "疾行軍令", stat: "戰中移防免費・全軍移速 +25%" },
    { id: "r_crit",    icon: "👑", name: "無雙暴走", stat: "全軍暴擊率 +12%・暴擊傷害 +35%" },
    { id: "r_legion",  icon: "🛡️", name: "虎賁精銳", stat: "全場普通犬兵血量 +35%・攻速 +25%" }
  ];

  // 三大三國犬兵營（模式 B 專用）
  const SOLDIERS = {
    soldier_shield: {
      id: "soldier_shield", name: "重盾犬兵", shortName: "重盾營",
      row: "front", rowLabel: "前排鐵盾", sprite: "soldier_shield",
      cost: 45, color: "#c9963a", dmgType: "phys",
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
  // 六大三國犬武將（v4.4 全面翻新獨門絕技與質變天賦，每位玩起來截然不同！）
  // =========================================================
  const HEROES = {
    guanyu: {
      id: "guanyu", name: "關羽", fullName: "貴賓・關羽",
      row: "front", rowLabel: "重盾統帥", sprite: "guanyu",
      maxHp: 1350, dmgRed: 0.48, moveSpeed: 156, idealDist: 52, retreatDist: 0,
      tag: "🐉 武聖雙破・率領重盾營", tdTag: "🐉 橫掃雙破甲・每3擊青龍刀氣",
      combo: "重盾營隨行護衛・血+30%/攻+30%・雙破甲",
      commanderBuff: "率領🛡️重盾營：血+30%・攻+30%・阻擋+1",
      ult: { name: "青龍偃月破", stat: "[衝陣清場] 殺入敵群 460%真傷・雙破" },
      ults: {
        A: { name: "青龍偃月破", stat: "[衝陣清場] 殺入敵群 460%真傷・雙破" },
        B: { name: "單騎武聖斬", stat: "[突王必殺] 飛斬頭目 1050%真傷・暈1.8s" }
      },
      cost: 110, color: "#22a86e", block: 6,
      dmg: 70, range: 205, rate: 0.98, crit: 0.20, splash: 92, maxTargets: 6, armorBreak: 0.60, magBreak: 0.35, dmgType: "phys",
      skills: {
        3: {
          A: { name: "溫酒斬華雄", stat: "對>70%血敵必2.4倍暴斬" },
          B: { name: "刮骨破堅",   stat: "雙破75%/50%・敵易傷+20%" }
        },
        6: {
          A: { name: "青龍真焰波", stat: "青龍改真傷＋射出貫穿刀浪" },
          B: { name: "水淹七軍",   stat: "刀氣激流緩45%並擊退敵軍" }
        },
        9: {
          A: { name: "單刀赴會",   stat: "擊殺敵人立即重置60%攻速CD" },
          B: { name: "武聖降臨",   stat: "每2擊大刀氣・掃中強制破隱" }
        }
      }
    },
    zhaoyun: {
      id: "zhaoyun", name: "趙雲", fullName: "黃金獵犬・趙雲",
      row: "mid", rowLabel: "長槍統帥", sprite: "zhaoyun",
      maxHp: 760, dmgRed: 0.24, moveSpeed: 170, idealDist: 132, retreatDist: 76,
      tag: "⚡ 碎盾銀槍・率領長槍營", tdTag: "⚡ 連刺疊速・貫穿專碎厚盾",
      combo: "長槍營隨行突刺・速+25%/破盾+50%",
      commanderBuff: "率領⚔️長槍營：攻速+25%・破盾+50%・貫穿+1",
      ult: { name: "七進七出", stat: "[衝陣清場] 穿梭怪群連刺・5.5秒狂速" },
      ults: {
        A: { name: "七進七出", stat: "[衝陣清場] 穿梭怪群連刺・5.5秒狂速" },
        B: { name: "龍膽破王槍", stat: "[突王必殺] 衝臉頭目 5 連刺 920%・碎盾" }
      },
      cost: 105, color: "#3888db", block: 2,
      dmg: 27, range: 230, rate: 2.02, crit: 0.18, pierce: 4, dmgType: "phys",
      skills: {
        3: {
          A: { name: "百鳥朝鳳", stat: "每4擊化出扇形3道銀槍虛影" },
          B: { name: "銀槍碎甲", stat: "碎盾+120%・破盾立回25%怒" }
        },
        6: {
          A: { name: "七進幻影", stat: "連刺5層喚分身補刺65%傷" },
          B: { name: "龍鳴穿雲", stat: "程+16%・易傷+35%・疊速上限16" }
        },
        9: {
          A: { name: "雙龍貫日", stat: "35%瞬發二連刺＋附30%雷傷" },
          B: { name: "常山神將", stat: "暴率+25%・貫穿距離+40%" }
        }
      }
    },
    zhangfei: {
      id: "zhangfei", name: "張飛", fullName: "柴犬・張飛",
      row: "front", rowLabel: "重盾統帥", sprite: "zhangfei",
      maxHp: 1520, dmgRed: 0.54, moveSpeed: 152, idealDist: 46, retreatDist: 0,
      tag: "💥 萬夫重坦・率領重盾營", tdTag: "💥 震地群暈・封療兼灼地控場",
      combo: "重盾營隨行壓陣・血+35%/暈率+15%/封療",
      commanderBuff: "率領🛡️重盾營：血+35%・封療60%・暈率+15%",
      ult: { name: "長坂斷橋吼", stat: "[衝陣清場] 躍入敵陣震暈1.8s・破隱封療" },
      ults: {
        A: { name: "長坂斷橋吼", stat: "[衝陣清場] 躍入敵陣震暈1.8s・破隱封療" },
        B: { name: "萬夫裂地吼", stat: "[突王必殺] 猛砸頭目 700%真傷・封療8s" }
      },
      cost: 110, color: "#d94b2b", block: 7,
      dmg: 56, range: 192, rate: 0.85, crit: 0.12, splash: 92, maxTargets: 6, stunChance: 0.28, antiHeal: 0.80, dmgType: "phys",
      skills: {
        3: {
          A: { name: "長坂咆哮", stat: "每4擊全場怒吼擊退+破隱+暈" },
          B: { name: "丈八血矛", stat: "範圍+25%・100%封療並反噬奶量" }
        },
        6: {
          A: { name: "赤墨裂地火", stat: "砸出3.5秒灼熱裂地岩漿真傷區" },
          B: { name: "當陽重壓",   stat: "緩42%・暈眩敵受全隊傷+30%" }
        },
        9: {
          A: { name: "萬夫莫敵", stat: "打暈緩敵+75%・震暈爆二次餘震" },
          B: { name: "酒豪狂怒", stat: "速+25%・每砸1敵額外回1.5%怒" }
        }
      }
    },
    zhuge: {
      id: "zhuge", name: "諸葛亮", fullName: "邊牧・諸葛亮",
      row: "back", rowLabel: "弓弩統帥", sprite: "zhuge",
      maxHp: 560, dmgRed: 0.15, moveSpeed: 146, idealDist: 238, retreatDist: 148,
      tag: "👁️ 臥龍天雷・率領弓弩營", tdTag: "👁️ 永久反隱・連鎖感電引雷陣",
      combo: "弓弩營結陣隨行・全獲👁️反隱與感電",
      commanderBuff: "率領🏹弓弩營：射程+25%・永久👁️反隱・附感電",
      ult: { name: "七星落雷陣", stat: "[衝陣清場] 降 10 道天雷・大範圍緩速" },
      ults: {
        A: { name: "七星落雷陣", stat: "[衝陣清場] 降 10 道天雷・大範圍緩速" },
        B: { name: "八陣天牢雷", stat: "[突王必殺] 鎖王 5 連天雷 850%・易傷50%" }
      },
      cost: 120, color: "#228be6", block: 0,
      dmg: 32, range: 268, rate: 1.00, crit: 0.12, chain: 5, trueSight: true, slow: 0.34, dmgType: "lightning",
      skills: {
        3: {
          A: { name: "九霄天雷",   stat: "連鎖+3・25%機率追加天罰落雷" },
          B: { name: "八卦困龍陣", stat: "程+18%・布下八卦緩40%易傷陣" }
        },
        6: {
          A: { name: "東風寒潮",   stat: "緩48%・15%麻痺暈(冰道必暈)" },
          B: { name: "連環引雷訣", stat: "引雷+90%且不消感電連環炸！" }
        },
        9: {
          A: { name: "星落天劫", stat: "每3擊喚3道星隕真雷轟最高血敵" },
          B: { name: "八陣軍師", stat: "周圍友軍速+22%・怒氣充能+30%" }
        }
      }
    },
    lubu: {
      id: "lubu", name: "呂布", fullName: "柯基・呂布",
      row: "mid", rowLabel: "長槍統帥", sprite: "lubu",
      maxHp: 880, dmgRed: 0.28, moveSpeed: 166, idealDist: 138, retreatDist: 74,
      tag: "⚔️ 鬼神真傷・率領長槍營", tdTag: "⚔️ 純真傷無視防・破盾落戟斬王",
      combo: "長槍營隨行斬將・暴+15%/無視物防",
      commanderBuff: "率領⚔️長槍營：攻+30%・暴+15%・無視30%防",
      ult: { name: "無雙天下", stat: "[突王必殺] 躍殺頭目 3 連超巨真傷畫戟" },
      ults: {
        A: { name: "無雙天下", stat: "[突王必殺] 躍殺頭目 3 連超巨真傷畫戟" },
        B: { name: "鬼神滅世戟", stat: "[衝陣清場] 衝入敵群 7 道猩紅真傷戟" }
      },
      cost: 140, color: "#b0253f", block: 3,
      dmg: 134, range: 275, rate: 0.64, crit: 0.26, executePct: 0.20, dmgType: "true",
      skills: {
        3: {
          A: { name: "鬼神斬殺", stat: "26%血秒殺・斬殺狂暴速+55%" },
          B: { name: "無雙血戟", stat: "暴傷+55%・十字血波濺射5敵" }
        },
        6: {
          A: { name: "弒神誅魔", stat: "對王/特種+65%＋附3.5%最大血真傷" },
          B: { name: "赤兔奔襲", stat: "速+28%程+15%・每4擊擲雙飛戟" }
        },
        9: {
          A: { name: "魔神雙戟", stat: "每2擊降雙重天罰戟(195%真傷)" },
          B: { name: "天下無雙", stat: "34%斬殺・連頭目12%血也直斬！" }
        }
      }
    },
    liubei: {
      id: "liubei", name: "劉備", fullName: "薩摩耶・劉備",
      row: "back", rowLabel: "弓弩統帥", sprite: "liubei",
      maxHp: 680, dmgRed: 0.20, moveSpeed: 150, idealDist: 220, retreatDist: 138,
      tag: "✨ 仁德光環・率領弓弩營", tdTag: "✨ 全軍增傷加速光環・生財蓄怒",
      combo: "光環大幅增傷加速＋殺敵掉錢（野戰持續回血）",
      commanderBuff: "率領🏹弓弩營：攻+25%・速+18%・全軍持續回血",
      ult: { name: "仁德天降", stat: "[全軍振奮] 攻+40%・+💰55・補怒回血" },
      ults: {
        A: { name: "仁德天降", stat: "[全軍振奮] 攻+40%・+💰55・補怒回血" },
        B: { name: "漢帝討逆令", stat: "[決戰狂熱] 全軍攻+50%速+30%・補35%怒" }
      },
      cost: 100, color: "#e09f24", block: 0,
      dmg: 22, range: 268, rate: 0.98, crit: 0.10, auraAtk: 0.22, auraSpd: 0.16, goldBonus: 1, dmgType: "phys",
      skills: {
        3: {
          A: { name: "仁德盛世", stat: "光環+38%攻/26%速・普攻3道金劍" },
          B: { name: "漢室財庫", stat: "光環殺敵+💰2・波末發放+💰55" }
        },
        6: {
          A: { name: "桃園戰鼓", stat: "光環友軍暴+16%・怒氣充能+35%" },
          B: { name: "以德服人", stat: "金劍威懾敵緩25%易傷20%・鼓CD-35%" }
        },
        9: {
          A: { name: "昭烈皇威", stat: "光環變為全場覆蓋！攻+45%速+30%" },
          B: { name: "萬民歸心", stat: "每5秒替友軍注+10%怒・經驗+60%" }
        }
      }
    }
  };

  // =========================================================
  // 13 種純三國妖獸敵軍（v4.4 精校經濟與中後期壓迫感）
  // =========================================================
  const ENEMIES = {
    rat: {
      id: "rat", name: "🐭 黃巾鼠兵", sprite: "enemy_rat",
      hp: 72, speed: 94, gold: 3, meatRate: 0.06, meatVal: 1, exp: 8, pts: 15, dmg: 1, atkDmg: 14, campDmg: 6, blockWeight: 1, scale: 0.86,
      tag: "割草鼠海", counter: "成群脆皮｜關羽刀氣＋張飛裂地爽快清屏"
    },
    wolf: {
      id: "wolf", name: "🐺 疾風灰狼賊", sprite: "enemy_wolf",
      hp: 136, speed: 110, gold: 5, meatRate: 0.10, meatVal: 1, exp: 13, pts: 24, dmg: 1, atkDmg: 24, campDmg: 10, blockWeight: 1, scale: 0.98,
      tag: "高速雙匕突擊", counter: "衝線極快｜諸葛八卦緩速＋關羽擊退攔截"
    },
    snake: {
      id: "snake", name: "🐍 碧鱗毒蛇兵", sprite: "enemy_snake",
      hp: 255, speed: 86, gold: 6, meatRate: 0.12, meatVal: 1, exp: 16, pts: 32, dmg: 1, atkDmg: 28, campDmg: 12, blockWeight: 1, armor: 0.30, magRes: 0.30, scale: 1.02,
      tag: "雙抗毒刃精銳", counter: "雙抗均衡｜🐉關羽雙破＋⚡感電引雷剋制"
    },
    cat: {
      id: "cat", name: "🐱 影爪黑貓刺客", sprite: "enemy_cat",
      hp: 205, speed: 122, gold: 7, meatRate: 0.15, meatVal: 1, exp: 18, pts: 42, dmg: 2, atkDmg: 34, campDmg: 14, blockWeight: 1, stealth: true, scale: 0.96, special: "assassin",
      tag: "高速潛行", counter: "剋星：👁️諸葛亮 / 關羽武聖降臨 / 🥁擂鼓破隱"
    },
    bat: {
      id: "bat", name: "🦇 夜影蝙蝠刺客", sprite: "enemy_bat",
      hp: 190, speed: 115, gold: 7, meatRate: 0.15, meatVal: 1, exp: 18, pts: 44, dmg: 2, atkDmg: 22, campDmg: 12, blockWeight: 0, stealth: true, flying: true, scale: 0.98, special: "assassin",
      tag: "空中潛行・飛越盾陣", counter: "不受近戰阻擋！須靠👁️諸葛＋遠程火力擊落"
    },
    boar: {
      id: "boar", name: "🐗 重甲山豬衛", sprite: "enemy_boar",
      hp: 470, speed: 60, gold: 8, meatRate: 0.16, meatVal: 2, exp: 22, pts: 42, dmg: 2, atkDmg: 42, campDmg: 22, blockWeight: 2, armor: 0.60, scale: 1.12,
      tag: "重甲猛撞・佔2阻擋", counter: "高物防！🐉關羽破甲 / 👁️天雷 / ⚔️呂布真傷"
    },
    turtle: {
      id: "turtle", name: "🐢 鐵甲巨龜衛", sprite: "enemy_turtle",
      hp: 430, shield: 410, speed: 52, gold: 9, meatRate: 0.18, meatVal: 2, exp: 24, pts: 48, dmg: 2, atkDmg: 32, campDmg: 20, blockWeight: 2, armor: 0.54, scale: 1.14, special: "shield",
      tag: "重甲厚盾・佔2阻擋", counter: "剋星：⚡趙雲銀槍碎盾 → ⚔️呂布全場追擊"
    },
    raccoon: {
      id: "raccoon", name: "🦝 爆裂浣熊兵", sprite: "enemy_raccoon",
      hp: 290, shield: 360, speed: 70, gold: 8, meatRate: 0.15, meatVal: 2, exp: 22, pts: 46, dmg: 2, atkDmg: 28, campDmg: 18, blockWeight: 1, scale: 1.04, special: "shield", bombHaste: true,
      tag: "厚盾・亡語加速", counter: "死後炸藥讓周圍加速｜💥張飛暈殺或⚡趙雲碎盾"
    },
    fox: {
      id: "fox", name: "🦊 白狐道醫", sprite: "enemy_fox",
      hp: 320, speed: 72, gold: 9, meatRate: 0.16, meatVal: 2, exp: 24, pts: 48, dmg: 2, atkDmg: 18, campDmg: 10, blockWeight: 1, magRes: 0.50, healer: true, scale: 1.04, special: "medic",
      tag: "魔抗・群體強奶", counter: "剋星：💥張飛丈八血矛反噬奶量 / ⚔️呂布專切"
    },
    crow: {
      id: "crow", name: "🐦‍⬛ 鬼火烏鴉妖道", sprite: "enemy_crow",
      hp: 345, shield: 220, speed: 70, gold: 9, meatRate: 0.16, meatVal: 2, exp: 24, pts: 50, dmg: 2, atkDmg: 24, campDmg: 14, blockWeight: 1, magRes: 0.58, healer: true, scale: 1.06, special: "medic",
      tag: "58%魔抗・鬼火護符回血", counter: "諸葛電不太動｜趙雲貫穿＋張飛封療＋呂布真傷"
    },
    boss_bear: {
      id: "boss_bear", name: "🐻 黑熊魔將", sprite: "boss_bear",
      hp: 5200, shield: 2000, speed: 50, gold: 105, meatRate: 1.0, meatVal: 15, exp: 210, pts: 480, dmg: 6, atkDmg: 95, campDmg: 48, blockWeight: 3, armor: 0.48, boss: true, scale: 1.72,
      tag: "重裝大將・狼牙重擊", counter: "半血狂暴再盾｜開關羽雙破＋呂布弒神真傷集火！"
    },
    boss_tiger: {
      id: "boss_tiger", name: "🐯 金虎魔將", sprite: "boss_tiger",
      hp: 8600, shield: 3000, speed: 52, gold: 145, meatRate: 1.0, meatVal: 24, exp: 310, pts: 750, dmg: 8, atkDmg: 118, campDmg: 62, blockWeight: 3, armor: 0.42, magRes: 0.36, boss: true, scale: 1.85,
      tag: "獸軍大將・大量鮮肉", counter: "高攻狂暴｜吃肉犒賞三軍＋全軍齊放無雙！"
    },
    boss_dragon: {
      id: "boss_dragon", name: "🐉 墨焰魔龍王", sprite: "boss_dragon",
      hp: 12600, shield: 4400, speed: 47, gold: 210, meatRate: 1.0, meatVal: 38, exp: 440, pts: 1100, dmg: 12, atkDmg: 135, campDmg: 78, blockWeight: 0, armor: 0.38, magRes: 0.38, healer: true, flying: true, boss: true, scale: 1.98,
      tag: "終極魔龍・盤空霸主", counter: "高血厚盾自回血｜張飛封療＋趙雲碎盾＋呂布斬殺！"
    }
  };

  function makeWaves(theme) {
    const midBoss = theme === "snow" || theme === "allstar" ? "boss_tiger" : "boss_bear";
    const endBoss = theme === "classic" ? "boss_tiger" : "boss_dragon";
    const isAllStar = theme === "allstar";
    return [
      { groups: [{ t: "rat", n: 22, iv: 0.34 }, { t: "wolf", n: 6, iv: 0.48 }] },
      { groups: [{ t: "rat", n: 22, iv: 0.25 }, { t: "wolf", n: 11, iv: 0.36 }, { t: "raccoon", n: 6, iv: 0.52 }] },
      { groups: [{ t: "snake", n: 13, iv: 0.33 }, { t: "boar", n: 8, iv: 0.48 }, { t: "fox", n: 6, iv: 0.60 }, { t: "rat", n: 24, iv: 0.21 }] },
      { groups: [{ t: "cat", n: 14, iv: 0.32 }, { t: "bat", n: 12, iv: 0.38 }, { t: "turtle", n: 7, iv: 0.52 }, { t: "wolf", n: 16, iv: 0.25 }] },
      { groups: [{ t: "raccoon", n: 9, iv: 0.40 }, { t: midBoss, n: 1, iv: 1.2 }, { t: "crow", n: 6, iv: 0.54 }, { t: "rat", n: 30, iv: 0.16 }] },
      { groups: [{ t: "boar", n: 15, iv: 0.36 }, { t: "turtle", n: 10, iv: 0.42 }, { t: "fox", n: 8, iv: 0.50 }, { t: "wolf", n: 22, iv: 0.20 }] },
      { groups: [{ t: "cat", n: 18, iv: 0.26 }, { t: "bat", n: 16, iv: 0.28 }, { t: "snake", n: 16, iv: 0.30 }, { t: "rat", n: 34, iv: 0.14 }] },
      { groups: [{ t: "turtle", n: 14, iv: 0.36 }, { t: "crow", n: 9, iv: 0.44 }, { t: "raccoon", n: 14, iv: 0.36 }, { t: "wolf", n: 24, iv: 0.18 }] },
      { groups: [{ t: "boss_bear", n: 1, iv: 1.5 }, { t: "boar", n: 16, iv: 0.32 }, { t: "bat", n: 16, iv: 0.26 }, { t: "fox", n: 9, iv: 0.46 }, { t: "rat", n: 38, iv: 0.13 }] },
      { groups: [
        { t: "turtle", n: 10, iv: 0.38 },
        { t: endBoss, n: 1, iv: 1.5 },
        ...(isAllStar ? [{ t: "boss_tiger", n: 1, iv: 2.0 }] : []),
        { t: "crow", n: 9, iv: 0.44 },
        { t: "cat", n: 18, iv: 0.24 },
        { t: "wolf", n: 24, iv: 0.18 },
        { t: "rat", n: 40, iv: 0.12 }
      ] }
    ];
  }

  function makeEndlessWave(waveIdx) {
    const k = waveIdx - 9; // W11 -> k=1
    const isBoss = (waveIdx + 1) % 5 === 0;
    const isMiniBoss = !isBoss && (waveIdx + 1) % 3 === 0;
    const iv = Math.max(0.085, 0.22 - k * 0.008);
    const groups = [
      { t: "rat", n: 34 + Math.min(54, k * 4), iv: Math.max(0.08, iv - 0.04) },
      { t: "wolf", n: 18 + Math.min(28, k * 2), iv: iv + 0.02 },
      { t: "boar", n: 10 + Math.min(20, k * 2), iv: iv + 0.06 },
      { t: "turtle", n: 10 + Math.min(20, k * 2), iv: iv + 0.07 },
      { t: "bat", n: 14 + Math.min(26, k * 2), iv: iv + 0.02 },
      { t: "crow", n: 7 + Math.min(14, k), iv: iv + 0.10 }
    ];
    if (isBoss) {
      const cyc = ((waveIdx + 1) / 5) % 3;
      const bType = cyc === 0 ? "boss_dragon" : (cyc === 1 ? "boss_tiger" : "boss_bear");
      const cnt = 1 + Math.floor(k / 6);
      groups.splice(2, 0, { t: bType, n: cnt, iv: 1.6 });
      if (k >= 6) groups.splice(4, 0, { t: "boss_tiger", n: 1, iv: 2.0 });
    } else if (isMiniBoss && k >= 3) {
      groups.splice(2, 0, { t: "boss_bear", n: 1, iv: 1.6 });
    }
    return { groups };
  }

  const MODE_B_FIELD = {
    enemySpawnY: 225,
    campY: 1175,
    campX: 400,
    minX: 88,
    maxX: 712,
    minY: 265,
    maxY: 1155
  };

  // 模式 A：5 大關（v4.4 關卡難度曲線更紮實：1.0 -> 1.20 -> 1.40 -> 1.62 -> 1.88）
  const STAGES = [
    {
      id: "bamboo_zig", index: 1, name: "第一關・竹林短曲陣", shortName: "竹林短曲",
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 230,
      mechanicLabel: "📐 精校緊湊五折道｜14 貼路黃金位｜鼠狼虎獸軍",
      mechanicType: "bamboo", hpScale: 1.00,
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
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 245,
      mechanicLabel: "🐉 中央集火回字道｜14 貼路黃金位｜魔龍王初登場",
      mechanicType: "bamboo", hpScale: 1.22,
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
      mapSprite: "map_maple_fort", unlocked: true, startGold: 260,
      mechanicLabel: "🍁 雙折秋楓隘口｜13 貼路黃金位｜全獸軍壓境",
      mechanicType: "maple", hpScale: 1.44,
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
      mapSprite: "map_snow_pass", unlocked: true, startGold: 275,
      mechanicLabel: "❄️ 二處結冰滑道｜敵速 +40% · ⚡雷傷＆引雷 +45%",
      mechanicType: "snow", hpScale: 1.66,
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
      mapSprite: "map_maple_fort", unlocked: true, startGold: 295,
      mechanicLabel: "🔥 五折烈焰決戰道｜14 貼路黃金位｜虎龍雙魔王會戰",
      mechanicType: "maple", hpScale: 1.90,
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
