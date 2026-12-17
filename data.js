/* =========================================================
   犬關羽：墨影無雙 v4.0 — 雙模式 × 犬兵軍團 × 唯一武將衝陣 × 純生物圖鑑
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1440;

  const ECON = {
    startCoins: 240,
    startHp: 20,
    maxLevel: 10,
    maxMetaLevel: 30,
    baseInterestRate: 0.08,
    baseInterestCap: 40,
    streakCapStep: 5,
    maxInterestCap: 85,
    leakInterestRate: 0.04,
    leakInterestCap: 20,
    perfectBonusBase: 18,
    earlyMaxBonus: 75,
    moraleMeatCost: 20,     // 局內花 20 鮮肉「犒賞三軍」大爆士氣
    moraleDuration: 10.0,
    moraleCooldown: 18,
    drumCooldown: 26,       // 沒鮮肉時免費「擊鼓破隱」保底
    drumDuration: 5.5,
    adjDist: 185,
    heroMoveCost: 0,        // 犬武將戰場自由奔跑移防免費（有短 CD 防洗）
    autoWaveDelay: 1.8
  };

  // 局內實戰升等經驗表（Lv.1 -> Lv.10，全場共享 55% 經驗！）
  const EXP_TABLE = [0, 85, 175, 290, 440, 640, 880, 1180, 1540, 1980, 999999];

  // 局外「營帳養角」消耗鮮肉公式（Lv.1 -> Lv.30）
  function getMetaUpgradeCost(curLv) {
    return Math.round(18 + curLv * 14 + Math.pow(curLv, 1.45) * 3.2);
  }

  // 三排普通犬兵（每種 3 階進化，各吃對應犬武將統帥光環！）
  const SOLDIERS = {
    shield: {
      id: "shield", row: "shield", name: "重盾犬兵", shortName: "前排盾兵",
      sprite: "soldier_shield", color: "#c9953b",
      cost: 45, dmg: 26, range: 132, rate: 0.92, crit: 0.10,
      blockCap: 3, splash: 68, maxTargets: 4, stunChance: 0.14, armorBreak: 0.20,
      role: "🛡️ 前排扛線・阻擋反擊",
      commanderNames: "關羽 / 張飛",
      tiers: [
        { tier: 1, name: "木盾步犬",   cost: 0,   dmgM: 1.00, rateM: 1.00, rangeM: 1.00, block: 3, splash: 68,  stun: 0.14, ab: 0.20, stat: "阻擋3敵・小橫掃" },
        { tier: 2, name: "獸面重盾犬", cost: 75,  dmgM: 1.55, rateM: 1.15, rangeM: 1.08, block: 5, splash: 82,  stun: 0.24, ab: 0.35, stat: "阻擋5敵・盾擊震暈" },
        { tier: 3, name: "金甲鐵衛犬", cost: 145, dmgM: 2.35, rateM: 1.32, rangeM: 1.16, block: 8, splash: 102, stun: 0.34, ab: 0.50, stat: "阻擋8敵・範圍破甲50%" }
      ]
    },
    spear: {
      id: "spear", row: "spear", name: "長槍犬兵", shortName: "中排槍兵",
      sprite: "soldier_spear", color: "#4da6e8",
      cost: 55, dmg: 22, range: 195, rate: 1.58, crit: 0.14,
      pierce: 2, shieldMult: 1.45,
      role: "⚔️ 中排貫穿・極速碎盾",
      commanderNames: "趙雲 / 呂布",
      tiers: [
        { tier: 1, name: "竹槍輕犬",   cost: 0,   dmgM: 1.00, rateM: 1.00, rangeM: 1.00, pierce: 2, shieldM: 1.45, stat: "貫穿2敵・碎盾+45%" },
        { tier: 2, name: "赤纓長槍犬", cost: 85,  dmgM: 1.55, rateM: 1.18, rangeM: 1.10, pierce: 3, shieldM: 2.00, stat: "貫穿3敵・碎盾×2" },
        { tier: 3, name: "破甲龍騎槍", cost: 160, dmgM: 2.30, rateM: 1.36, rangeM: 1.18, pierce: 5, shieldM: 2.65, stat: "貫穿5敵・無視35%物防" }
      ]
    },
    archer: {
      id: "archer", row: "archer", name: "弓弩犬兵", shortName: "後排弓兵",
      sprite: "soldier_archer", color: "#3cb878",
      cost: 60, dmg: 20, range: 265, rate: 1.38, crit: 0.16,
      arrows: 1, trueSight: false,
      role: "🏹 後排遠射・三階反隱火箭",
      commanderNames: "諸葛亮 / 劉備",
      tiers: [
        { tier: 1, name: "竹弓獵犬",   cost: 0,   dmgM: 1.00, rateM: 1.00, rangeM: 1.00, arrows: 1, trueSight: false, fireSplash: 0,  stat: "遠程覆蓋・跨道狙擊" },
        { tier: 2, name: "連弩獵犬兵", cost: 90,  dmgM: 1.45, rateM: 1.18, rangeM: 1.10, arrows: 2, trueSight: false, fireSplash: 0,  stat: "雙箭齊發・射程+10%" },
        { tier: 3, name: "奇門神機犬", cost: 170, dmgM: 2.05, rateM: 1.32, rangeM: 1.20, arrows: 3, trueSight: true,  fireSplash: 62, stat: "三連火箭・👁️反隱爆破" }
      ]
    }
  };

  // 10 種主公錦囊（破第 5 / 10 / 15... 波頭目 3 選 1）
  const RELICS = [
    { id: "r_thunder", icon: "⚡", name: "雷霆萬鈞", stat: "引雷連攜傷害 +75%・範圍 +35%" },
    { id: "r_meat",    icon: "🍖", name: "豐盛軍糧", stat: "戰場鮮肉掉落 +60%・立即獲 +🍖35" },
    { id: "r_troop",   icon: "🛡️", name: "精銳練兵", stat: "全場小兵升階費用 -25%・攻 +20%" },
    { id: "r_rage",    icon: "🔥", name: "無雙沸騰", stat: "全武將怒氣充能 +45%" },
    { id: "r_exp",     icon: "📈", name: "武聖特訓", stat: "全軍實戰經驗 +50%" },
    { id: "r_rich",    icon: "💰", name: "財源滾滾", stat: "銅錢利息上限升至 120・立獲 +💰120" },
    { id: "r_shred",   icon: "💥", name: "破甲風暴", stat: "對破甲／護盾敵軍傷害 +30%" },
    { id: "r_morale",  icon: "🥁", name: "酒肉豪情", stat: "犒賞三軍持續 +4 秒・冷卻 -30%" },
    { id: "r_swiftmv", icon: "🏃", name: "疾行衝陣", stat: "武將奔跑移速 +60%・移防後速 +35%(5s)" },
    { id: "r_crit",    icon: "👑", name: "無雙暴走", stat: "全軍暴擊 +12%・暴傷 +35%" }
  ];

  // 六大唯一犬武將（每場各限 1 隻・可自由移動・可衝入怪物群放無雙・強化對應排小兵！）
  const HEROES = {
    guanyu: {
      id: "guanyu", row: "shield", name: "關羽", fullName: "貴賓・關羽",
      tag: "🐉 統帥盾兵・雙破刀氣", combo: "統帥全場前排盾兵攻+25%/破甲+20%",
      cmdLabel: "🛡️ 盾兵統帥：全場盾兵攻+25%・雙破",
      reqValor: 18, cost: 110, color: "#22a86e",
      ult: { name: "青龍偃月破", stat: "[清場] 衝入怪群雙重青龍斬・雙破" },
      ults: {
        A: { name: "青龍偃月破", stat: "[清場] 衝入怪群480%真傷・雙破" },
        B: { name: "單騎武聖斬", stat: "[斬王] 飛撲鎖王1050%真傷・暈2s" }
      },
      dmg: 72, range: 190, rate: 1.02, crit: 0.20, splash: 92, maxTargets: 7, armorBreak: 0.60, magBreak: 0.35, dmgType: "phys",
      skills: {
        3: { A: { name: "青龍暴斬", stat: "暴+15%・暴傷+35%" }, B: { name: "武聖雙破", stat: "雙破75%/50%・+2敵" } },
        6: { A: { name: "真傷刀氣", stat: "3擊青龍改真傷" },     B: { name: "寒霜偃月", stat: "刀氣附緩速35%" } },
        9: { A: { name: "武聖狂斬", stat: "速+25%・暴傷+50%" }, B: { name: "青龍連波", stat: "每2擊放大刀氣" } }
      }
    },
    zhangfei: {
      id: "zhangfei", row: "shield", name: "張飛", fullName: "柴犬・張飛",
      tag: "💥 統帥盾兵・震地封療", combo: "統帥全場前排盾兵阻擋+2・暈率+12%",
      cmdLabel: "🛡️ 盾兵統帥：全場盾兵阻擋+2・暈+12%",
      reqValor: 24, cost: 115, color: "#d94b2b",
      ult: { name: "長坂斷橋吼", stat: "[清場] 躍入敵陣震地暈1.8s・破隱封療" },
      ults: {
        A: { name: "長坂斷橋吼", stat: "[清場] 躍入敵陣震暈1.8s・破隱封療" },
        B: { name: "萬夫裂地吼", stat: "[斬王] 飛砸頭目720%真傷・封療8s" }
      },
      dmg: 58, range: 175, rate: 0.84, crit: 0.12, splash: 95, maxTargets: 7, stunChance: 0.28, antiHeal: 0.85, dmgType: "phys",
      skills: {
        3: { A: { name: "當陽震吼", stat: "暈率36%・4擊破隱" }, B: { name: "丈八裂矛", stat: "範圍+25%・100%封療" } },
        6: { A: { name: "赤墨流血", stat: "附5秒流血真傷" },    B: { name: "鎮軍重壓", stat: "附緩速35%・封療延長" } },
        9: { A: { name: "萬夫莫敵", stat: "攻+30%・範圍+20%" }, B: { name: "連環震地", stat: "速+25%・打暈+50%" } }
      }
    },
    zhaoyun: {
      id: "zhaoyun", row: "spear", name: "趙雲", fullName: "黃金獵犬・趙雲",
      tag: "⚡ 統帥槍兵・極速碎盾", combo: "統帥全場中排槍兵攻速+24%・碎盾+40%",
      cmdLabel: "⚔️ 槍兵統帥：全場槍兵速+24%・碎盾+40%",
      reqValor: 20, cost: 105, color: "#3888db",
      ult: { name: "七進七出", stat: "[清場] 閃襲怪群極速貫穿連斬5.5s" },
      ults: {
        A: { name: "七進七出", stat: "[清場] 衝鋒怪群極速貫穿連斬5.5s" },
        B: { name: "龍膽破王槍", stat: "[斬王] 貼臉鎖王5連刺960%・碎盾" }
      },
      dmg: 26, range: 205, rate: 2.05, crit: 0.16, pierce: 4, dmgType: "phys",
      skills: {
        3: { A: { name: "百鳥朝鳳", stat: "速+20%・貫穿+2" },   B: { name: "龍膽穿雲", stat: "程+16%・易傷+35%" } },
        6: { A: { name: "七進疊速", stat: "連刺疊速上限提高" }, B: { name: "銀槍碎盾", stat: "碎盾傷害+90%" } },
        9: { A: { name: "雙龍貫日", stat: "每3擊傷害175%" },    B: { name: "雷龍穿刺", stat: "普攻附35%雷傷" } }
      }
    },
    lubu: {
      id: "lubu", row: "spear", name: "呂布", fullName: "柯基・呂布",
      tag: "⚔️ 統帥槍兵・無雙真傷", combo: "統帥全場中排槍兵暴+15%・碎盾自動落戟",
      cmdLabel: "⚔️ 槍兵統帥：全場槍兵暴+15%・斬殺增傷",
      reqValor: 42, cost: 145, color: "#b0253f",
      ult: { name: "無雙天下", stat: "[斬王] 凌空躍砸3連超巨真傷戟" },
      ults: {
        A: { name: "無雙天下", stat: "[斬王] 凌空躍砸頭目3連超巨真傷戟" },
        B: { name: "鬼神滅世戟", stat: "[清場] 衝入怪陣6道猩紅真傷戟" }
      },
      dmg: 138, range: 255, rate: 0.64, crit: 0.26, executePct: 0.20, dmgType: "true",
      skills: {
        3: { A: { name: "鬼神斬殺", stat: "26%斬殺・殺敵加速" }, B: { name: "方天滅世", stat: "暴傷+50%・4敵濺射" } },
        6: { A: { name: "弒神真戟", stat: "對王/特種傷+45%" },   B: { name: "赤兔狂奔", stat: "速+25%・程+12%" } },
        9: { A: { name: "雙重天罰", stat: "每2擊雙重畫戟" },     B: { name: "鬼神降臨", stat: "斬殺34%・碎盾翻倍" } }
      }
    },
    zhuge: {
      id: "zhuge", row: "archer", name: "諸葛亮", fullName: "邊牧・諸葛亮",
      tag: "👁️ 統帥弓兵・反隱天雷", combo: "統帥全場後排弓兵👁️反隱・射程+20%",
      cmdLabel: "🏹 弓兵統帥：全場弓兵👁️反隱・程+20%",
      reqValor: 26, cost: 120, color: "#228be6",
      ult: { name: "七星落雷陣", stat: "[清場] 踏陣引12道天雷・感電緩速" },
      ults: {
        A: { name: "七星落雷陣", stat: "[清場] 凌空引12道天雷・感電緩速" },
        B: { name: "八陣天牢雷", stat: "[斬王] 鎖王5連天雷880%・易傷50%" }
      },
      dmg: 32, range: 235, rate: 1.02, crit: 0.12, chain: 5, trueSight: true, slow: 0.36, dmgType: "lightning",
      skills: {
        3: { A: { name: "九霄狂雷", stat: "連鎖+2・雷傷+25%" }, B: { name: "奇門八卦", stat: "程+16%・易傷+30%" } },
        6: { A: { name: "寒風麻痺", stat: "緩45%・冰道必暈" },  B: { name: "引雷增幅", stat: "引雷連攜+65%" } },
        9: { A: { name: "臥龍天劫", stat: "連鎖+2・暴率+18%" }, B: { name: "八陣神算", stat: "鄰位友軍速+18%" } }
      }
    },
    liubei: {
      id: "liubei", row: "archer", name: "劉備", fullName: "薩摩耶・劉備",
      tag: "✨ 統帥弓兵・招財光環", combo: "統帥全場後排弓兵攻+25%・周圍友軍雙增",
      cmdLabel: "🏹 弓兵統帥：全場弓兵攻+25%・殺敵+💰",
      reqValor: 15, cost: 100, color: "#e09f24",
      ult: { name: "仁德天降", stat: "[增益] 衝陣鼓舞+💰60・全軍攻+38%" },
      ults: {
        A: { name: "仁德天降", stat: "[增益] +💰60・全軍攻+38%・補怒" },
        B: { name: "漢帝討逆令", stat: "[決戰] 全軍攻+48%速+28%・補35%怒" }
      },
      dmg: 22, range: 235, rate: 0.96, crit: 0.10, auraAtk: 0.24, auraSpd: 0.18, goldBonus: 2, dmgType: "phys",
      skills: {
        3: { A: { name: "仁德盛世", stat: "光環+36%攻/+25%速" }, B: { name: "漢室財源", stat: "殺敵+💰3・波末+💰40" } },
        6: { A: { name: "桃園軍鼓", stat: "光環友軍暴+14%" },    B: { name: "聚財大陣", stat: "光環+25%・士氣CD-30%" } },
        9: { A: { name: "昭烈皇威", stat: "光環+52%攻/+35%速" }, B: { name: "萬民歸心", stat: "光環友軍經驗+50%" } }
      }
    }
  };

  // 13 種純生物／動物妖獸敵軍（徹底告別吹風機與指甲剪！）
  const ENEMIES = {
    rat: {
      id: "rat", name: "🐭 黃巾鼠兵", sprite: "enemy_rat",
      hp: 82, speed: 94, coins: 4, meat: 0.18, exp: 7, pts: 15, dmg: 1, scale: 0.84,
      anim: "sprint", tag: "割草鼠海", counter: "成群衝鋒｜盾兵橫掃＋弓兵清屏"
    },
    wolf: {
      id: "wolf", name: "🐺 疾風灰狼賊", sprite: "enemy_wolf",
      hp: 195, speed: 126, coins: 7, meat: 0.35, exp: 14, pts: 28, dmg: 1, scale: 0.96,
      anim: "sprint", tag: "極速雙匕突襲", counter: "高速突進｜前排重盾犬阻擋＋諸葛緩速"
    },
    cat: {
      id: "cat", name: "🐱 影爪黑貓", sprite: "enemy_cat",
      hp: 215, speed: 118, coins: 8, meat: 0.45, exp: 16, pts: 38, dmg: 2, stealth: true, scale: 0.94, special: "assassin",
      anim: "sprint", tag: "潛行刺客", counter: "剋星：👁️諸葛亮 / 3階弓兵 / 犒賞破隱"
    },
    bat: {
      id: "bat", name: "🦇 夜影蝙蝠", sprite: "enemy_bat",
      hp: 205, speed: 112, coins: 8, meat: 0.45, exp: 16, pts: 40, dmg: 2, stealth: true, flying: true, scale: 0.98, special: "assassin",
      anim: "fly", tag: "低空潛行飛襲", counter: "無視前排阻擋｜須靠👁️諸葛＋後排弓兵擊落"
    },
    snake: {
      id: "snake", name: "🐍 碧鱗毒蛇兵", sprite: "enemy_snake",
      hp: 310, speed: 84, coins: 8, meat: 0.45, exp: 16, pts: 34, dmg: 2, armor: 0.25, magRes: 0.28, scale: 1.02,
      anim: "sprint", tag: "雙抗毒刃", counter: "雙抗均衡｜關羽武聖雙破＋引雷連攜"
    },
    boar: {
      id: "boar", name: "🐗 重甲山豬衛", sprite: "enemy_boar",
      hp: 520, speed: 58, coins: 10, meat: 0.55, exp: 20, pts: 42, dmg: 2, armor: 0.58, scale: 1.12,
      anim: "heavy", tag: "58%厚甲衝鋒", counter: "剋星：🐉關羽破甲 / 3階長槍 / ⚔️呂布真傷"
    },
    turtle: {
      id: "turtle", name: "🐢 鐵甲巨龜衛", sprite: "enemy_turtle",
      hp: 490, shield: 480, speed: 50, coins: 12, meat: 0.65, exp: 22, pts: 48, dmg: 2, armor: 0.62, scale: 1.14, special: "shield",
      anim: "heavy", tag: "62%鐵殼＋厚盾", counter: "超硬前排｜⚡趙雲＆中排長槍極速碎盾"
    },
    raccoon: {
      id: "raccoon", name: "🦝 爆裂浣熊兵", sprite: "enemy_raccoon",
      hp: 310, shield: 380, speed: 68, coins: 10, meat: 0.55, exp: 20, pts: 44, dmg: 2, scale: 1.04, special: "shield", bombHaste: true,
      anim: "caster", tag: "護盾・亡語加速", counter: "死後炸藥加速周圍｜張飛暈殺或長槍碎盾"
    },
    fox: {
      id: "fox", name: "🦊 白狐道醫", sprite: "enemy_fox",
      hp: 330, speed: 70, coins: 11, meat: 0.60, exp: 22, pts: 48, dmg: 2, magRes: 0.48, healer: true, scale: 1.04, special: "medic",
      anim: "caster", tag: "強奶22%・魔抗", counter: "剋星：💥張飛封療 / ⚔️呂布自動專切"
    },
    crow: {
      id: "crow", name: "🐦‍⬛ 鬼火烏鴉妖道", sprite: "enemy_crow",
      hp: 360, shield: 220, speed: 66, coins: 12, meat: 0.65, exp: 24, pts: 52, dmg: 2, magRes: 0.55, healer: true, scale: 1.06, special: "medic",
      anim: "caster", tag: "55%魔抗・鬼火療癒", counter: "高魔抗妖師｜物理長槍＋張飛封療壓制"
    },
    boss_bear: {
      id: "boss_bear", name: "🐻 黑熊魔將", sprite: "boss_bear",
      hp: 4600, shield: 1700, speed: 48, coins: 110, meat: 16, exp: 200, pts: 520, dmg: 6, armor: 0.48, magRes: 0.25, boss: true, scale: 1.82,
      anim: "heavy", tag: "重裝狼牙棒頭目", counter: "半血狂暴衝陣｜關羽破甲＋全軍衝陣無雙"
    },
    boss_tiger: {
      id: "boss_tiger", name: "🐯 金虎魔將", sprite: "boss_tiger",
      hp: 7600, shield: 2600, speed: 52, coins: 160, meat: 24, exp: 300, pts: 780, dmg: 9, armor: 0.44, magRes: 0.36, boss: true, scale: 1.92,
      anim: "heavy", tag: "獸軍大統帥", counter: "高防高盾半血紫焰｜趙雲碎盾＋呂布斬殺"
    },
    boss_dragon: {
      id: "boss_dragon", name: "🐉 墨焰魔龍王", sprite: "boss_dragon",
      hp: 10800, shield: 3600, speed: 48, coins: 240, meat: 36, exp: 420, pts: 1150, dmg: 12, armor: 0.40, magRes: 0.42, healer: true, flying: true, boss: true, scale: 2.05,
      anim: "fly", tag: "終極飛空魔龍", counter: "盤空強奶雙抗｜後排弓陣＋六將齊發無雙！"
    }
  };

  // v4.0 緊湊 10 波割草節奏（每關 10 波：W5 中頭目、W10 終極頭目！高密度脆皮鼠海＋菁英交錯）
  function makeWaves(stageIdx) {
    const b5 = stageIdx <= 2 ? "boss_bear" : "boss_tiger";
    const b10 = stageIdx === 1 ? "boss_bear" : (stageIdx <= 3 ? "boss_tiger" : "boss_dragon");
    const w10Extra = stageIdx >= 5 ? [{ t: "boss_tiger", n: 1, iv: 2.4 }] : [];
    return [
      { groups: [{ t: "rat", n: 26, iv: 0.28 }, { t: "wolf", n: 5, iv: 0.55 }] },
      { groups: [{ t: "rat", n: 24, iv: 0.24 }, { t: "raccoon", n: 6, iv: 0.50 }, { t: "wolf", n: 10, iv: 0.38 }] },
      { groups: [{ t: "snake", n: 14, iv: 0.34 }, { t: "fox", n: 5, iv: 0.62 }, { t: "rat", n: 28, iv: 0.20 }] },
      { groups: [{ t: "cat", n: 12, iv: 0.34 }, { t: "bat", n: 10, iv: 0.40 }, { t: "boar", n: 8, iv: 0.48 }] },
      { groups: [{ t: "turtle", n: 6, iv: 0.52 }, { t: b5, n: 1, iv: 1.4 }, { t: "fox", n: 5, iv: 0.58 }, { t: "rat", n: 34, iv: 0.16 }] },
      { groups: [{ t: "boar", n: 14, iv: 0.38 }, { t: "turtle", n: 10, iv: 0.45 }, { t: "crow", n: 6, iv: 0.55 }, { t: "wolf", n: 16, iv: 0.26 }] },
      { groups: [{ t: "bat", n: 18, iv: 0.28 }, { t: "cat", n: 16, iv: 0.28 }, { t: "snake", n: 18, iv: 0.26 }, { t: "raccoon", n: 10, iv: 0.42 }] },
      { groups: [{ t: "turtle", n: 14, iv: 0.38 }, { t: "crow", n: 9, iv: 0.48 }, { t: "fox", n: 8, iv: 0.50 }, { t: "boar", n: 14, iv: 0.34 }] },
      { groups: [{ t: "rat", n: 65, iv: 0.11 }, { t: "wolf", n: 26, iv: 0.18 }, { t: "bat", n: 18, iv: 0.24 }, { t: "raccoon", n: 14, iv: 0.34 }] },
      { groups: [
        { t: "turtle", n: 10, iv: 0.42 },
        { t: b10, n: 1, iv: 1.6 },
        ...w10Extra,
        { t: "crow", n: 8, iv: 0.50 },
        { t: "boar", n: 14, iv: 0.34 },
        { t: "bat", n: 16, iv: 0.26 },
        { t: "rat", n: 45, iv: 0.12 }
      ] }
    ];
  }

  function makeEndlessWave(waveIdx) {
    const k = waveIdx - 9;
    const isBoss = (waveIdx + 1) % 5 === 0;
    const iv = Math.max(0.10, 0.24 - k * 0.008);
    const groups = [
      { t: "rat", n: 38 + Math.min(50, k * 4), iv: Math.max(0.08, iv - 0.05) },
      { t: "wolf", n: 16 + Math.min(24, k * 2), iv: iv },
      { t: "turtle", n: 10 + Math.min(18, k * 2), iv: iv + 0.10 },
      { t: "bat", n: 14 + Math.min(22, k * 2), iv: iv + 0.02 },
      { t: "crow", n: 7 + Math.min(12, k), iv: iv + 0.14 }
    ];
    if (isBoss) {
      const cyc = ((waveIdx + 1) / 5) % 3;
      const bType = cyc === 0 ? "boss_dragon" : (cyc === 1 ? "boss_bear" : "boss_tiger");
      groups.splice(2, 0, { t: bType, n: 1 + Math.floor(k / 10), iv: 1.8 });
    }
    return { groups };
  }

  // 模式 B 共用三排陣地格子（4 條兵道 × 前中後 3 排 = 12 戰略陣位）
  const FRONTIER_LANES = [175, 325, 475, 625];
  function makeModeBPads() {
    const pads = [];
    let id = 0;
    const rows = [
      { y: 650, row: "shield", label: "前排盾牆" },
      { y: 845, row: "spear",  label: "中排槍陣" },
      { y: 1040, row: "archer", label: "後排弓陣" }
    ];
    for (const r of rows) {
      for (let li = 0; li < FRONTIER_LANES.length; li++) {
        pads.push({ id: id++, x: FRONTIER_LANES[li], y: r.y, row: r.row, lane: li });
      }
    }
    return pads;
  }

  // 5 大關（模式 A 路線精簡縮短約 35%＋12 精華石座；模式 B 直接切換正面三排防線！）
  const STAGES = [
    {
      id: "bamboo_zig", index: 1, name: "第一關・竹林截擊", shortName: "竹林截擊",
      mapSprite: "map_bamboo_arena", startCoins: 240,
      mechanicLabel: "🎋 緊湊三折短道｜10波快節奏｜黑熊魔將鎮守",
      mechanicType: "bamboo", hpScale: 1.0,
      path: [
        { x: 400, y: 230 }, { x: 400, y: 310 },
        { x: 145, y: 310 }, { x: 145, y: 575 },
        { x: 655, y: 575 }, { x: 655, y: 865 },
        { x: 145, y: 865 }, { x: 145, y: 1140 },
        { x: 400, y: 1140 }, { x: 400, y: 1245 }
      ],
      pads: [
        { id: 0, x: 265, y: 442 }, { id: 1, x: 400, y: 442 }, { id: 2, x: 535, y: 442 },
        { id: 3, x: 265, y: 720 }, { id: 4, x: 400, y: 720 }, { id: 5, x: 535, y: 720 },
        { id: 6, x: 265, y: 1002 }, { id: 7, x: 400, y: 1002 }, { id: 8, x: 535, y: 1002 },
        { id: 9, x: 150, y: 720 }, { id: 10, x: 650, y: 442 }, { id: 11, x: 650, y: 1002 }
      ],
      modeBPads: makeModeBPads(),
      slipZones: [],
      waves: makeWaves(1)
    },
    {
      id: "bamboo_coil", index: 2, name: "第二關・盤龍短陣", shortName: "盤龍短陣",
      mapSprite: "map_bamboo_arena", startCoins: 260,
      mechanicLabel: "🐉 回字核心交叉道｜全軍火力極易集中｜金虎魔將出陣",
      mechanicType: "bamboo", hpScale: 1.15,
      path: [
        { x: 400, y: 230 }, { x: 400, y: 300 },
        { x: 650, y: 300 }, { x: 650, y: 710 },
        { x: 320, y: 710 }, { x: 320, y: 480 },
        { x: 150, y: 480 }, { x: 150, y: 980 },
        { x: 640, y: 980 }, { x: 640, y: 1220 }, { x: 400, y: 1220 }
      ],
      pads: [
        { id: 0, x: 260, y: 385 }, { id: 1, x: 485, y: 420 }, { id: 2, x: 485, y: 585 },
        { id: 3, x: 235, y: 600 }, { id: 4, x: 265, y: 845 }, { id: 5, x: 400, y: 845 },
        { id: 6, x: 545, y: 845 }, { id: 7, x: 265, y: 1110 }, { id: 8, x: 400, y: 1110 },
        { id: 9, x: 535, y: 1110 }, { id: 10, x: 550, y: 230 }, { id: 11, x: 650, y: 845 }
      ],
      modeBPads: makeModeBPads(),
      slipZones: [],
      waves: makeWaves(2)
    },
    {
      id: "maple_fort", index: 3, name: "第三關・楓棧扼道", shortName: "楓棧扼道",
      mapSprite: "map_maple_fort", startCoins: 280,
      mechanicLabel: "🍁 秋楓快攻短棧｜蝙蝠＆灰狼高速壓境｜金虎魔將鎮關",
      mechanicType: "maple", hpScale: 1.28,
      path: [
        { x: 400, y: 230 }, { x: 400, y: 310 },
        { x: 155, y: 310 }, { x: 155, y: 660 },
        { x: 410, y: 660 }, { x: 410, y: 475 },
        { x: 655, y: 475 }, { x: 655, y: 925 },
        { x: 165, y: 925 }, { x: 165, y: 1220 }, { x: 400, y: 1220 }
      ],
      pads: [
        { id: 0, x: 280, y: 425 }, { id: 1, x: 280, y: 560 }, { id: 2, x: 535, y: 375 },
        { id: 3, x: 535, y: 600 }, { id: 4, x: 280, y: 790 }, { id: 5, x: 415, y: 790 },
        { id: 6, x: 545, y: 790 }, { id: 7, x: 285, y: 1065 }, { id: 8, x: 420, y: 1065 },
        { id: 9, x: 555, y: 1065 }, { id: 10, x: 155, y: 790 }, { id: 11, x: 655, y: 1065 }
      ],
      modeBPads: makeModeBPads(),
      slipZones: [],
      waves: makeWaves(3)
    },
    {
      id: "snow_pass", index: 4, name: "第四關・寒松雪道", shortName: "寒松雪道",
      mapSprite: "map_snow_pass", startCoins: 300,
      mechanicLabel: "❄️ 雙冰道加速＋⚡雷傷 +45%｜墨焰魔龍王初登場",
      mechanicType: "snow", hpScale: 1.38,
      path: [
        { x: 400, y: 230 }, { x: 400, y: 310 },
        { x: 635, y: 310 }, { x: 635, y: 585 },
        { x: 165, y: 585 }, { x: 165, y: 880 },
        { x: 635, y: 880 }, { x: 635, y: 1185 }, { x: 400, y: 1185 }
      ],
      pads: [
        { id: 0, x: 270, y: 445 }, { id: 1, x: 400, y: 445 }, { id: 2, x: 525, y: 445 },
        { id: 3, x: 270, y: 730 }, { id: 4, x: 400, y: 730 }, { id: 5, x: 525, y: 730 },
        { id: 6, x: 270, y: 1030 }, { id: 7, x: 400, y: 1030 }, { id: 8, x: 525, y: 1030 },
        { id: 9, x: 165, y: 445 }, { id: 10, x: 635, y: 730 }, { id: 11, x: 165, y: 1030 }
      ],
      modeBPads: makeModeBPads(),
      slipZones: [
        { x: 400, y: 585, r: 66 },
        { x: 400, y: 880, r: 66 }
      ],
      waves: makeWaves(4)
    },
    {
      id: "red_cliff", index: 5, name: "第五關・赤壁炎寨", shortName: "赤壁炎寨",
      mapSprite: "map_maple_fort", startCoins: 330,
      mechanicLabel: "🔥 赤壁終極決戰｜魔龍王×金虎雙魔王聯手壓境",
      mechanicType: "maple", hpScale: 1.50,
      path: [
        { x: 400, y: 225 }, { x: 400, y: 300 },
        { x: 140, y: 300 }, { x: 140, y: 545 },
        { x: 660, y: 545 }, { x: 660, y: 795 },
        { x: 140, y: 795 }, { x: 140, y: 1045 },
        { x: 660, y: 1045 }, { x: 660, y: 1235 }, { x: 400, y: 1235 }
      ],
      pads: [
        { id: 0, x: 265, y: 420 }, { id: 1, x: 400, y: 420 }, { id: 2, x: 535, y: 420 },
        { id: 3, x: 265, y: 670 }, { id: 4, x: 400, y: 670 }, { id: 5, x: 535, y: 670 },
        { id: 6, x: 265, y: 920 }, { id: 7, x: 400, y: 920 }, { id: 8, x: 535, y: 920 },
        { id: 9, x: 265, y: 1150 }, { id: 10, x: 400, y: 1150 }, { id: 11, x: 535, y: 1150 }
      ],
      modeBPads: makeModeBPads(),
      slipZones: [],
      waves: makeWaves(5)
    }
  ];

  return {
    MAP_W, MAP_H, ECON, EXP_TABLE, FRONTIER_LANES,
    SOLDIERS, RELICS, HEROES, ENEMIES, STAGES,
    getMetaUpgradeCost, makeEndlessWave,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
