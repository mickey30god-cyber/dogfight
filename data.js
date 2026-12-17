/* =========================================================
   犬關羽：墨影塔防 v3.2 — 連續開波 × 大軍平衡重構 × 質變 RO 靈魂卡
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1440;

  const ECON = {
    startGold: 250,
    startHp: 20,
    maxLevel: 10,
    baseInterestRate: 0.08,
    baseInterestCap: 35,
    streakCapStep: 5,
    maxInterestCap: 75,
    leakInterestRate: 0.04,
    leakInterestCap: 18,
    perfectBonusBase: 14,
    earlyMaxBonus: 70,
    snackCooldown: 28,
    snackDuration: 6.0,
    adjDist: 170,
    moveCostBattle: 20,
    autoWaveDelay: 1.8
  };

  // 打怪升等經驗表（Lv.1 -> Lv.10）
  const EXP_TABLE = [0, 100, 210, 360, 560, 820, 1140, 1520, 1980, 2550, 999999];

  // 4 階專屬神兵武器進階表（採加法疊加，數值收斂防止單核膨脹！）
  const WEAPON_TIERS = [
    { tier: 0, label: "凡鐵", cost: 0,   dmg: 0,    rate: 0,    range: 0,    crit: 0,    critMult: 0,    stat: "基礎武器" },
    { tier: 1, label: "精鋼", cost: 95,  dmg: 0.22, rate: 0.07, range: 0.03, crit: 0.02, critMult: 0,    stat: "攻+22%・速+7%" },
    { tier: 2, label: "秘銀", cost: 185, dmg: 0.46, rate: 0.14, range: 0.06, crit: 0.05, critMult: 0.10, stat: "攻+46%・速+14%・暴+5%" },
    { tier: 3, label: "翡翠", cost: 310, dmg: 0.74, rate: 0.22, range: 0.09, crit: 0.09, critMult: 0.22, stat: "攻+74%・速+22%・程+9%" },
    { tier: 4, label: "無雙", cost: 490, dmg: 1.08, rate: 0.30, range: 0.12, crit: 0.14, critMult: 0.38, stat: "攻+108%・速+30%・暴傷+38%" }
  ];

  // 10 種主公錦囊（破第 5 / 10 / 15... 波頭目 3 選 1）
  const RELICS = [
    { id: "r_thunder", icon: "⚡", name: "雷霆萬鈞", stat: "感電引雷傷害 +75%・爆炸範圍 +35%" },
    { id: "r_lucky",   icon: "🃏", name: "掉寶幸運星", stat: "怪物掉卡機率 ×1.8（並立贈隨機藍卡1張）" },
    { id: "r_smith",   icon: "🗡️", name: "神兵特惠", stat: "神兵武器購買費用 -25%" },
    { id: "r_rage",    icon: "🔥", name: "怒氣狂潮", stat: "全軍無雙奧義充能速度 +45%" },
    { id: "r_exp",     icon: "📈", name: "武聖特訓", stat: "全軍打怪獲取經驗 +50%" },
    { id: "r_rich",    icon: "💰", name: "財源滾滾", stat: "利息上限升至 110・立即獲 +🍖120" },
    { id: "r_shred",   icon: "💥", name: "破甲風暴", stat: "對破甲／護盾目標傷害 +30%" },
    { id: "r_snack",   icon: "🥩", name: "御膳肉乾", stat: "灑肉乾冷卻 -35%・持續 +2.5 秒" },
    { id: "r_swiftmv", icon: "🔄", name: "疾行軍令", stat: "戰中移防免費・移防後攻速 +45%(5秒)" },
    { id: "r_crit",    icon: "👑", name: "無雙暴走", stat: "全軍暴擊率 +12%・暴擊傷害 +35%" }
  ];

  // v3.2 RO 靈魂質變卡片（超稀有掉落，每張直接改變該犬將的戰鬥機制！）
  const CARDS = {
    card_rat: {
      id: "card_rat", name: "黃巾鼠兵卡", icon: "🐭", rarity: "common",
      stat: "【連擊偷肉】25%機率雙連擊・殺敵+🍖3",
      eff: { doubleHit: 0.25, killGold: 3 }
    },
    card_slime: {
      id: "card_slime", name: "泡泡史萊姆卡", icon: "🫧", rarity: "common",
      stat: "【黏泡陷阱】命中爆開85px緩速泡(緩35%)",
      eff: { splashSlow: 0.35, splashSlowRad: 85 }
    },
    card_cat: {
      id: "card_cat", name: "影爪黑貓卡", icon: "🐱", rarity: "rare",
      stat: "【夜視影殺】永久👁️反隱・對潛行/高速+65%傷",
      eff: { trueSight: true, fastBonus: 0.65 }
    },
    card_boar: {
      id: "card_boar", name: "重甲山豬卡", icon: "🐗", rarity: "rare",
      stat: "【破城撞擊】無視60%物防・每4擊震暈0.8秒",
      eff: { armorPen: 0.60, stunEvery: 4, stunDur: 0.8 }
    },
    card_fox: {
      id: "card_fox", name: "白狐道醫卡", icon: "🦊", rarity: "rare",
      stat: "【妖狐詛咒】命中100%封療＋易傷+30%(3秒)",
      eff: { antiHeal: 1.0, vulnBonus: 1.30 }
    },
    card_raccoon: {
      id: "card_raccoon", name: "爆裂浣熊卡", icon: "🦝", rarity: "rare",
      stat: "【符桶濺射】攻擊附75px範圍爆炸(45%傷)＋碎盾+100%",
      eff: { splashDmg: 0.45, splashRad: 75, shieldMult: 1.0 }
    },
    card_clipper: {
      id: "card_clipper", name: "機械指甲剪卡", icon: "✂️", rarity: "rare",
      stat: "【剪甲真傷】每次命中附敵方最大血量2.5%真傷",
      eff: { hpPctTrue: 0.025 }
    },
    card_shield: {
      id: "card_shield", name: "護盾泡澡球卡", icon: "🛡️", rarity: "rare",
      stat: "【震盪充能】怒氣獲取+55%・碎盾傷害+85%",
      eff: { rageBonus: 0.55, shieldMult: 0.85 }
    },
    card_assassin: {
      id: "card_assassin", name: "隱形跳蚤卡", icon: "👻", rarity: "rare",
      stat: "【嗜血狂襲】暴率+20%・暴擊立刻縮短35%冷卻",
      eff: { crit: 0.20, critCdReset: 0.35 }
    },
    card_medic: {
      id: "card_medic", name: "醫療針筒兵卡", icon: "💉", rarity: "rare",
      stat: "【劇毒針劑】命中疊加劇毒流血(最高5層真傷)",
      eff: { poisonStack: 0.28 }
    },
    card_boss_dryer: {
      id: "card_boss_dryer", name: "吹水機校尉卡", icon: "🔥", rarity: "epic",
      stat: "【烈風火鏈】普攻彈射3敵烈風(60%傷)＋暴傷+60%",
      eff: { fireChain: 3, critMult: 0.60 }
    },
    card_boss_clipper: {
      id: "card_boss_clipper", name: "剪指甲將軍卡", icon: "⚔️", rarity: "epic",
      stat: "【巨剪處決】無視75%物防・對殘血(<35%)傷×2",
      eff: { armorPen: 0.75, lowHpMult: 2.0 }
    },
    card_boss_tiger: {
      id: "card_boss_tiger", name: "金虎魔將卡", icon: "🐯", rarity: "legend",
      stat: "【魔虎無雙】每3擊爆140px紫焰震波(180%真傷+破甲)",
      eff: { tigerNova: true, dmg: 0.25 }
    },
    card_boss_vet: {
      id: "card_boss_vet", name: "墨影魔王卡", icon: "👑", rarity: "legend",
      stat: "【魔王威壓】👁️反隱・程+22%・放奧義返還40%怒氣",
      eff: { trueSight: true, range: 0.22, ultRefund: 40 }
    }
  };

  // 六大三國犬將（收斂射程與攻速倍率，打造各司其職的多將協同戰場）
  const HEROES = {
    guanyu: {
      id: "guanyu", name: "關羽", fullName: "貴賓・關羽",
      tag: "🐉 破甲・5敵刀氣", combo: "掛50%破甲 → 趙雲/張飛 +25%傷",
      weapons: ["木柄刀", "精鋼刀", "秘銀偃月", "翡翠青龍刀", "無雙青龍戟"],
      ult: { name: "青龍偃月破", stat: "大範圍 380% 真傷・破甲 70%（最多14敵）" },
      ults: {
        A: { name: "青龍偃月破", stat: "範圍 380% 真傷・破甲 70%（清場破陣）" },
        B: { name: "單騎武聖斬", stat: "鎖王重劈 900% 真傷＋碎盾＋暈 1.8 秒（斬王專武）" }
      },
      cost: 65, color: "#22a86e",
      dmg: 46, range: 168, rate: 0.90, crit: 0.16, splash: 74, maxTargets: 5, armorBreak: 0.50, dmgType: "phys",
      skills: {
        3: { A: { name: "青龍暴斬", stat: "暴+15% · 暴傷+35%" }, B: { name: "武聖威壓", stat: "範圍+25% · 破甲70% · +2目標" } },
        6: { A: { name: "真傷青龍波", stat: "3擊青龍改真傷碎盾" }, B: { name: "偃月寒霜", stat: "刀氣附35%緩速3秒" } },
        9: { A: { name: "武聖狂斬", stat: "攻速+25% · 暴傷+50%" }, B: { name: "青龍滅世", stat: "每2擊放超大青龍波" } }
      }
    },
    zhaoyun: {
      id: "zhaoyun", name: "趙雲", fullName: "黃金獵犬・趙雲",
      tag: "⚡ 極速・3敵貫穿", combo: "碎盾 → 呂布自動跨場追擊",
      weapons: ["鐵頭槍", "精鋼長槍", "秘銀亮槍", "翡翠龍膽槍", "無雙涯角槍"],
      ult: { name: "七進七出", stat: "5.5秒攻速爆發・銀槍貫穿連斬碎盾" },
      ults: {
        A: { name: "七進七出", stat: "5.5秒攻速爆發・銀槍貫穿連斬碎盾" },
        B: { name: "龍膽破王槍", stat: "鎖王連刺 5 槍共 820% 傷・額外碎盾 200%" }
      },
      cost: 60, color: "#3888db",
      dmg: 20, range: 188, rate: 2.05, crit: 0.12, pierce: 3, dmgType: "phys",
      skills: {
        3: { A: { name: "百鳥朝鳳", stat: "速+20% · 貫穿+1敵" }, B: { name: "龍膽穿雲", stat: "程+16% · 單體易傷+30%" } },
        6: { A: { name: "七進極速", stat: "連刺疊速上限+55%" }, B: { name: "銀槍碎盾", stat: "碎盾傷害+80%" } },
        9: { A: { name: "雙龍貫日", stat: "每3擊雙重銀槍貫穿" }, B: { name: "雷龍穿刺", stat: "普攻附30%額外雷傷" } }
      }
    },
    zhangfei: {
      id: "zhangfei", name: "張飛", fullName: "柴犬・張飛",
      tag: "💥 暈眩・封療6敵", combo: "80%封療 · 打破甲 +25%傷",
      weapons: ["粗鐵矛", "精鋼蛇矛", "秘銀蛇矛", "翡翠丈八矛", "無雙破軍矛"],
      ult: { name: "長坂斷橋吼", stat: "全場震暈 2 秒・100%封療・破隱" },
      ults: {
        A: { name: "長坂斷橋吼", stat: "全場震暈 2 秒・100%封療・破隱" },
        B: { name: "萬夫裂地吼", stat: "重鎚王 720% 真傷・暈 3 秒・100%封療 8 秒" }
      },
      cost: 65, color: "#d94b2b",
      dmg: 50, range: 155, rate: 0.78, crit: 0.10, splash: 82, maxTargets: 6, stunChance: 0.34, antiHeal: 0.80, dmgType: "phys",
      skills: {
        3: { A: { name: "當陽雷吼", stat: "暈45%/1秒 · 3擊破隱" }, B: { name: "丈八裂矛", stat: "範圍+25% · 100%封療 · +2目標" } },
        6: { A: { name: "赤墨流血", stat: "5秒高傷流血真傷" }, B: { name: "重錘碎甲", stat: "命中額外破甲45%" } },
        9: { A: { name: "萬夫莫敵", stat: "攻+35% · 範圍再+20%" }, B: { name: "連環震地", stat: "速+28% · 對暈怪+50%傷" } }
      }
    },
    zhuge: {
      id: "zhuge", name: "諸葛亮", fullName: "邊牧・諸葛亮",
      tag: "👁️ 唯一天生反隱・感電", combo: "掛感電 → 物理命中引雷爆",
      weapons: ["竹紙扇", "白鶴羽扇", "秘銀羽扇", "翡翠八卦扇", "無雙七星扇"],
      ult: { name: "七星落雷陣", stat: "全場狂劈 10 道天雷・全體感電緩速" },
      ults: {
        A: { name: "七星落雷陣", stat: "全場狂劈 10 道天雷・全體感電緩速" },
        B: { name: "八陣天牢雷", stat: "鎖王連轟 5 道天雷共 780% 傷・易傷+50% 6秒" }
      },
      cost: 75, color: "#228be6",
      dmg: 31, range: 215, rate: 1.00, crit: 0.10, chain: 4, trueSight: true, slow: 0.34, dmgType: "lightning",
      skills: {
        3: { A: { name: "九霄狂雷", stat: "連鎖+2 · 雷傷+28%" }, B: { name: "奇門八卦", stat: "程+18% · 掛易傷+28%" } },
        6: { A: { name: "寒風麻痺", stat: "緩45% · 冰道必暈" }, B: { name: "感電增幅", stat: "引雷連攜傷害+65%" } },
        9: { A: { name: "臥龍天劫", stat: "連鎖+2 · 暴率+18%" }, B: { name: "八陣神算", stat: "鄰位友軍速再+18%" } }
      }
    },
    lubu: {
      id: "lubu", name: "呂布", fullName: "柯基・呂布",
      tag: "⚔️ 真傷・斬殺特種", combo: "獨行速+25% · 碎盾自動落戟",
      weapons: ["短鐵戟", "精鋼月戟", "秘銀畫戟", "翡翠方天戟", "無雙鬼神戟"],
      ult: { name: "無雙天下", stat: "鎖定最強／頭目連降 3 記超巨真傷戟" },
      ults: {
        A: { name: "無雙天下", stat: "鎖王連降 3 記超巨真傷戟（共 930% 真傷）" },
        B: { name: "鬼神滅世戟", stat: "大範圍 6 道猩紅真傷戟（最多10敵・破盾）" }
      },
      cost: 85, color: "#b0253f",
      dmg: 92, range: 240, rate: 0.56, crit: 0.24, executePct: 0.18, dmgType: "true",
      skills: {
        3: { A: { name: "鬼神斬殺", stat: "25%斬殺 · 殺敵速+45%" }, B: { name: "方天滅世", stat: "暴傷+50% · 4敵十字濺射" } },
        6: { A: { name: "弒神真戟", stat: "對頭目/特種再+40%傷" }, B: { name: "赤兔狂奔", stat: "攻速+25% · 射程+12%" } },
        9: { A: { name: "雙重天罰", stat: "每2擊雙重天降畫戟" }, B: { name: "鬼神降臨", stat: "斬殺線32% · 碎盾翻倍" } }
      }
    },
    liubei: {
      id: "liubei", name: "劉備", fullName: "薩摩耶・劉備",
      tag: "✨ 光環・招財增援", combo: "周圍+22%攻/+16%速 · 殺敵+🍖1",
      weapons: ["木雙劍", "精鋼雙劍", "秘銀雌雄劍", "翡翠仁德劍", "無雙漢帝劍"],
      ult: { name: "仁德天降", stat: "+🍖45 · 全軍攻+30%(6秒)・鄰位補30%怒" },
      ults: {
        A: { name: "仁德天降", stat: "+🍖45 · 全軍攻+30%(6秒)・鄰位補30%怒" },
        B: { name: "漢帝討逆令", stat: "全軍攻+45% & 速+25%(7秒)・鄰位補50%怒" }
      },
      cost: 60, color: "#e09f24",
      dmg: 14, range: 215, rate: 0.90, crit: 0.08, auraAtk: 0.22, auraSpd: 0.16, goldBonus: 1, dmgType: "phys",
      skills: {
        3: { A: { name: "仁德盛世", stat: "光環+35%攻/+24%速" }, B: { name: "漢室財源", stat: "殺敵+🍖3 · 波末+🍖35" } },
        6: { A: { name: "桃園軍鼓", stat: "光環友軍暴率+14%" }, B: { name: "聚財大陣", stat: "光環程+25% · 肉乾CD-30%" } },
        9: { A: { name: "昭烈皇威", stat: "光環升至+50%攻/+34%速" }, B: { name: "萬民歸心", stat: "光環友軍經驗+50%" } }
      }
    }
  };

  // 16 種敵軍（大幅下修掉卡率至稀有水準：小怪 0.35%、特種 1.5~2.2%、頭目必掉 100%！強化血量與雙抗分化）
  const ENEMIES = {
    rat: {
      id: "rat", name: "🐭 黃巾鼠兵", sprite: "enemy_rat",
      hp: 105, speed: 96, gold: 3, exp: 7, pts: 15, dmg: 1, scale: 0.86,
      dropCard: "card_rat", dropRate: 0.0035,
      tag: "極速鼠海", counter: "人海衝鋒｜需多隻犬將接力清場"
    },
    cat: {
      id: "cat", name: "🐱 影爪黑貓刺客", sprite: "enemy_cat",
      hp: 255, speed: 124, gold: 8, exp: 18, pts: 45, dmg: 2, stealth: true, scale: 0.96, special: "assassin",
      dropCard: "card_cat", dropRate: 0.018,
      tag: "超速潛行・離開視野再隱", counter: "剋星：沿途多點佈👁️諸葛 / 🐱黑貓卡 / 🥩灑肉乾"
    },
    boar: {
      id: "boar", name: "🐗 重甲山豬衛", sprite: "enemy_boar",
      hp: 580, speed: 58, gold: 9, exp: 20, pts: 42, dmg: 2, armor: 0.62, scale: 1.12,
      dropCard: "card_boar", dropRate: 0.018,
      tag: "62%超厚物防", counter: "剋星：🐉關羽破甲 / 👁️天雷 / ⚔️呂布真傷"
    },
    fox: {
      id: "fox", name: "🦊 白狐道醫", sprite: "enemy_fox",
      hp: 360, speed: 70, gold: 10, exp: 22, pts: 48, dmg: 2, magRes: 0.50, healer: true, scale: 1.04, special: "medic",
      dropCard: "card_fox", dropRate: 0.022,
      tag: "50%魔抗・玉符強奶", counter: "剋星：💥張飛封療 / ⚔️呂布自動專切"
    },
    raccoon: {
      id: "raccoon", name: "🦝 爆裂浣熊兵", sprite: "enemy_raccoon",
      hp: 340, shield: 420, speed: 66, gold: 10, exp: 22, pts: 48, dmg: 2, scale: 1.06, special: "shield", bombHaste: true,
      dropCard: "card_raccoon", dropRate: 0.020,
      tag: "厚盾・亡語加速", counter: "死後炸藥讓周圍加速｜💥張飛暈殺或⚡趙雲碎盾"
    },
    boss_tiger: {
      id: "boss_tiger", name: "🐯 金虎魔將", sprite: "boss_tiger",
      hp: 14500, shield: 4800, speed: 48, gold: 180, exp: 320, pts: 750, dmg: 10, armor: 0.42, magRes: 0.30, boss: true, scale: 1.92,
      dropCard: "card_boss_tiger", dropRate: 1.0,
      tag: "獸軍大將・必掉金卡", counter: "半血紫焰狂暴再盾｜須全線集火＋奧義連發"
    },
    slime: {
      id: "slime", name: "泡泡史萊姆", sprite: "enemy_slime",
      hp: 135, speed: 80, gold: 4, exp: 8, pts: 15, dmg: 1, scale: 0.88,
      dropCard: "card_slime", dropRate: 0.004,
      tag: "成群前排", counter: "剋星：🐉關羽 / 💥張飛"
    },
    dryer: {
      id: "dryer", name: "憤怒吹風機", sprite: "enemy_dryer",
      hp: 240, speed: 102, gold: 6, exp: 12, pts: 24, dmg: 1, scale: 0.96, magRes: 0.55,
      tag: "高速・55%高魔抗", counter: "諸葛電不太動｜剋星：💥張飛暈眩 / ⚡趙雲"
    },
    clipper: {
      id: "clipper", name: "機械指甲剪", sprite: "enemy_clipper",
      hp: 500, speed: 62, gold: 8, exp: 18, pts: 38, dmg: 2, armor: 0.58, scale: 1.06,
      dropCard: "card_clipper", dropRate: 0.016,
      tag: "58%高物防", counter: "剋星：🐉關羽破甲 / 👁️天雷 / ⚔️呂布"
    },
    shadow: {
      id: "shadow", name: "墨影兵卒", sprite: "enemy_shadow",
      hp: 390, speed: 84, gold: 7, exp: 14, pts: 30, dmg: 1, armor: 0.32, magRes: 0.32, scale: 1.02,
      tag: "雙抗精銳", counter: "剋星：✨劉備光環＋⚡感電引雷"
    },
    shield: {
      id: "shield", name: "🛡️ 護盾泡澡球", sprite: "enemy_shield",
      hp: 310, shield: 400, speed: 66, gold: 9, exp: 20, pts: 42, dmg: 2, scale: 1.04, special: "shield",
      dropCard: "card_shield", dropRate: 0.018,
      tag: "厚盾減傷", counter: "剋星：⚡趙雲碎盾 → ⚔️呂布追擊"
    },
    assassin: {
      id: "assassin", name: "👻 隱形跳蚤刺客", sprite: "enemy_assassin",
      hp: 255, speed: 118, gold: 9, exp: 20, pts: 44, dmg: 2, stealth: true, scale: 0.92, special: "assassin",
      dropCard: "card_assassin", dropRate: 0.018,
      tag: "極速潛行", counter: "剋星：👁️諸葛亮 / 🐱黑貓卡 / 🥩灑肉乾"
    },
    medic: {
      id: "medic", name: "💉 醫療針筒兵", sprite: "enemy_medic",
      hp: 345, speed: 68, gold: 10, exp: 22, pts: 45, dmg: 2, magRes: 0.35, healer: true, scale: 1.02, special: "medic",
      dropCard: "card_medic", dropRate: 0.020,
      tag: "群體強奶22%", counter: "剋星：💥張飛封療 / ⚔️呂布自動專切"
    },
    boss_dryer: {
      id: "boss_dryer", name: "🔥 吹水機校尉", sprite: "enemy_dryer",
      hp: 5200, shield: 2100, speed: 56, gold: 105, exp: 180, pts: 450, dmg: 5, magRes: 0.45, boss: true, scale: 1.65,
      dropCard: "card_boss_dryer", dropRate: 1.0,
      tag: "魔抗頭目・必掉紫卡", counter: "半血狂暴再盾｜物理主將＋奧義集火"
    },
    boss_clipper: {
      id: "boss_clipper", name: "⚔️ 剪指甲將軍", sprite: "enemy_clipper",
      hp: 12000, shield: 4200, speed: 50, gold: 145, exp: 260, pts: 600, dmg: 7, armor: 0.58, boss: true, scale: 1.75,
      dropCard: "card_boss_clipper", dropRate: 1.0,
      tag: "重甲頭目・必掉紫卡", counter: "58%重甲｜須🐉關羽破甲＋👁️天雷＋⚔️呂布"
    },
    boss_vet: {
      id: "boss_vet", name: "👑 墨影魔王", sprite: "boss_vet",
      hp: 26000, shield: 8500, speed: 46, gold: 260, exp: 420, pts: 950, dmg: 12, armor: 0.38, magRes: 0.35,
      healer: true, boss: true, scale: 1.9,
      dropCard: "card_boss_vet", dropRate: 1.0,
      tag: "終極魔王・必掉金卡", counter: "半血強奶再盾｜多將縱深圍殺＋🔄移位追擊"
    }
  };

  function makeWaves(theme) {
    const isAnimal = theme === "animal" || theme === "snow";
    const isAllStar = theme === "allstar";
    const sw = isAnimal ? "rat" : "slime";
    const st = isAnimal ? "cat" : "assassin";
    const tk = isAnimal ? "boar" : "clipper";
    const hl = isAnimal ? "fox" : "medic";
    const sh = isAnimal ? "raccoon" : "shield";
    const b10 = (isAnimal || isAllStar) ? "boss_tiger" : "boss_clipper";
    const b15 = theme === "animal" ? "boss_tiger" : "boss_vet";

    return [
      { groups: [{ t: "rat", n: 24, iv: 0.34 }] },
      { groups: [{ t: sw, n: 18, iv: 0.32 }, { t: sh, n: 6, iv: 0.52 }, { t: "rat", n: 16, iv: 0.28 }] },
      { groups: [{ t: "dryer", n: 16, iv: 0.32 }, { t: hl, n: 5, iv: 0.65 }, { t: "rat", n: 22, iv: 0.25 }] },
      { groups: [{ t: "shadow", n: 16, iv: 0.35 }, { t: st, n: 14, iv: 0.38 }, { t: "boar", n: 7, iv: 0.52 }] },
      { groups: [{ t: sh, n: 8, iv: 0.45 }, { t: "boss_dryer", n: 1, iv: 1.2 }, { t: hl, n: 5, iv: 0.62 }, { t: "rat", n: 28, iv: 0.22 }] },
      { groups: [{ t: tk, n: 16, iv: 0.42 }, { t: sh, n: 12, iv: 0.44 }, { t: hl, n: 6, iv: 0.58 }, { t: "rat", n: 24, iv: 0.22 }] },
      { groups: [{ t: "cat", n: 18, iv: 0.32 }, { t: "dryer", n: 22, iv: 0.24 }, { t: "raccoon", n: 10, iv: 0.45 }] },
      { groups: [{ t: "boar", n: 16, iv: 0.40 }, { t: "fox", n: 9, iv: 0.52 }, { t: "shield", n: 12, iv: 0.42 }, { t: "shadow", n: 18, iv: 0.28 }] },
      { groups: [{ t: "cat", n: 22, iv: 0.26 }, { t: "assassin", n: 16, iv: 0.28 }, { t: "rat", n: 36, iv: 0.16 }] },
      { groups: [{ t: "raccoon", n: 10, iv: 0.42 }, { t: b10, n: 1, iv: 1.4 }, { t: "fox", n: 7, iv: 0.54 }, { t: "boar", n: 14, iv: 0.38 }, { t: "cat", n: 16, iv: 0.30 }] },
      { groups: [{ t: "rat", n: 55, iv: 0.14 }, { t: "raccoon", n: 16, iv: 0.38 }, { t: "cat", n: 18, iv: 0.28 }] },
      { groups: [{ t: "boar", n: 20, iv: 0.34 }, { t: "clipper", n: 16, iv: 0.36 }, { t: "fox", n: 11, iv: 0.46 }, { t: "shadow", n: 20, iv: 0.26 }] },
      { groups: [{ t: "dryer", n: 30, iv: 0.20 }, { t: "raccoon", n: 18, iv: 0.34 }, { t: "cat", n: 24, iv: 0.24 }] },
      { groups: [{ t: "boss_dryer", n: 2, iv: 1.8 }, { t: "boss_clipper", n: 1, iv: 2.0 }, { t: "boar", n: 18, iv: 0.32 }, { t: "fox", n: 10, iv: 0.44 }, { t: "cat", n: 18, iv: 0.26 }] },
      { groups: [
        { t: "raccoon", n: 14, iv: 0.36 },
        { t: b15, n: 1, iv: 1.6 },
        ...(isAllStar ? [{ t: "boss_tiger", n: 1, iv: 2.0 }] : []),
        { t: "fox", n: 10, iv: 0.46 },
        { t: "boar", n: 16, iv: 0.34 },
        { t: "cat", n: 22, iv: 0.24 },
        { t: "rat", n: 36, iv: 0.14 }
      ] }
    ];
  }

  function makeEndlessWave(waveIdx) {
    const k = waveIdx - 14;
    const isBoss = (waveIdx + 1) % 5 === 0;
    const iv = Math.max(0.12, 0.26 - k * 0.008);
    const groups = [
      { t: "rat", n: 30 + Math.min(40, k * 3), iv: Math.max(0.10, iv - 0.04) },
      { t: "raccoon", n: 12 + Math.min(18, k * 2), iv: iv + 0.08 },
      { t: "boar", n: 14 + Math.min(22, k * 2), iv: iv + 0.05 },
      { t: "cat", n: 16 + Math.min(26, k * 2), iv },
      { t: "fox", n: 8 + Math.min(12, k), iv: iv + 0.12 }
    ];
    if (isBoss) {
      const cyc = ((waveIdx + 1) / 5) % 3;
      const bType = cyc === 0 ? "boss_vet" : (cyc === 1 ? "boss_tiger" : "boss_clipper");
      groups.splice(2, 0, { t: bType, n: 1 + Math.floor(k / 8), iv: 1.6 });
    }
    return { groups };
  }

  function gridPads(ys, xs, extras) {
    const out = [];
    let id = 0;
    for (const y of ys) for (const x of xs) out.push({ id: id++, x, y });
    if (extras) for (const [x, y] of extras) out.push({ id: id++, x, y });
    return out;
  }

  const STAGES = [
    {
      id: "bamboo_zig", index: 1, name: "第一關・竹林九曲陣", shortName: "竹林九曲",
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 250,
      mechanicLabel: "📐 六層直角長道（4480px）｜22 座自由石座｜鼠貓獸軍登場",
      mechanicType: "bamboo", hpScale: 1.0,
      path: [
        { x: 400, y: 215 }, { x: 400, y: 270 }, { x: 115, y: 270 }, { x: 115, y: 440 },
        { x: 685, y: 440 }, { x: 685, y: 610 }, { x: 115, y: 610 }, { x: 115, y: 780 },
        { x: 685, y: 780 }, { x: 685, y: 950 }, { x: 115, y: 950 }, { x: 115, y: 1120 },
        { x: 685, y: 1120 }, { x: 685, y: 1275 }, { x: 400, y: 1275 }
      ],
      pads: gridPads([355, 525, 695, 865, 1035], [210, 340, 465, 595], [[240, 1198], [560, 1198]]),
      slipZones: [],
      waves: makeWaves("classic")
    },
    {
      id: "bamboo_coil", index: 2, name: "第二關・竹林回字盤龍", shortName: "回字盤龍",
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 265,
      mechanicLabel: "🐉 同底圖異路線！雙梳折返陣｜21 座自由石座｜金虎魔將鎮關",
      mechanicType: "bamboo", hpScale: 1.15,
      path: [
        { x: 400, y: 215 }, { x: 400, y: 275 }, { x: 685, y: 275 }, { x: 685, y: 735 },
        { x: 525, y: 735 }, { x: 525, y: 425 }, { x: 275, y: 425 }, { x: 275, y: 735 },
        { x: 115, y: 735 }, { x: 115, y: 905 }, { x: 685, y: 905 }, { x: 685, y: 1275 },
        { x: 525, y: 1275 }, { x: 525, y: 1065 }, { x: 275, y: 1065 }, { x: 275, y: 1275 },
        { x: 400, y: 1275 }
      ],
      pads: [
        { id: 0, x: 210, y: 350 }, { id: 1, x: 340, y: 350 }, { id: 2, x: 465, y: 350 }, { id: 3, x: 605, y: 350 },
        { id: 4, x: 195, y: 510 }, { id: 5, x: 400, y: 510 }, { id: 6, x: 605, y: 510 },
        { id: 7, x: 195, y: 645 }, { id: 8, x: 400, y: 645 }, { id: 9, x: 605, y: 645 },
        { id: 10, x: 210, y: 820 }, { id: 11, x: 340, y: 820 }, { id: 12, x: 465, y: 820 }, { id: 13, x: 595, y: 820 },
        { id: 14, x: 210, y: 985 }, { id: 15, x: 340, y: 985 }, { id: 16, x: 465, y: 985 }, { id: 17, x: 605, y: 985 },
        { id: 18, x: 195, y: 1170 }, { id: 19, x: 400, y: 1170 }, { id: 20, x: 605, y: 1170 }
      ],
      slipZones: [],
      waves: makeWaves("animal")
    },
    {
      id: "maple_fort", index: 3, name: "第三關・楓棧雙折營", shortName: "楓棧雙折",
      mapSprite: "map_maple_fort", unlocked: true, startGold: 280,
      mechanicLabel: "🍁 秋楓木棧雙折迷宮（4200px）｜22 座自由石座｜全獸軍壓境",
      mechanicType: "maple", hpScale: 1.28,
      path: [
        { x: 400, y: 215 }, { x: 400, y: 275 }, { x: 120, y: 275 }, { x: 120, y: 605 },
        { x: 285, y: 605 }, { x: 285, y: 435 }, { x: 680, y: 435 }, { x: 680, y: 605 },
        { x: 445, y: 605 }, { x: 445, y: 770 }, { x: 120, y: 770 }, { x: 120, y: 940 },
        { x: 680, y: 940 }, { x: 680, y: 1110 }, { x: 120, y: 1110 }, { x: 120, y: 1275 },
        { x: 400, y: 1275 }
      ],
      pads: [
        { id: 0, x: 205, y: 355 }, { id: 1, x: 365, y: 355 }, { id: 2, x: 525, y: 355 }, { id: 3, x: 635, y: 355 },
        { id: 4, x: 202, y: 515 }, { id: 5, x: 365, y: 520 }, { id: 6, x: 515, y: 520 }, { id: 7, x: 620, y: 520 },
        { id: 8, x: 205, y: 688 }, { id: 9, x: 365, y: 688 }, { id: 10, x: 535, y: 688 }, { id: 11, x: 645, y: 688 },
        { id: 12, x: 215, y: 855 }, { id: 13, x: 345, y: 855 }, { id: 14, x: 475, y: 855 }, { id: 15, x: 600, y: 855 },
        { id: 16, x: 215, y: 1025 }, { id: 17, x: 345, y: 1025 }, { id: 18, x: 475, y: 1025 }, { id: 19, x: 600, y: 1025 },
        { id: 20, x: 265, y: 1192 }, { id: 21, x: 535, y: 1192 }
      ],
      slipZones: [],
      waves: makeWaves("animal")
    },
    {
      id: "snow_pass", index: 4, name: "第四關・寒松冰道雪關", shortName: "寒松雪關",
      mapSprite: "map_snow_pass", unlocked: true, startGold: 295,
      mechanicLabel: "❄️ 三處結冰滑道｜敵速 +40% · ⚡雷傷＆引雷 +45%",
      mechanicType: "snow", hpScale: 1.38,
      path: [
        { x: 400, y: 215 }, { x: 400, y: 275 }, { x: 635, y: 275 }, { x: 635, y: 440 },
        { x: 165, y: 440 }, { x: 165, y: 610 }, { x: 635, y: 610 }, { x: 635, y: 780 },
        { x: 165, y: 780 }, { x: 165, y: 950 }, { x: 635, y: 950 }, { x: 635, y: 1120 },
        { x: 165, y: 1120 }, { x: 165, y: 1275 }, { x: 400, y: 1275 }
      ],
      pads: gridPads([358, 525, 695, 865, 1035], [245, 350, 455, 555], [[295, 1198], [505, 1198]]),
      slipZones: [
        { x: 400, y: 440, r: 64 },
        { x: 400, y: 780, r: 66 },
        { x: 400, y: 1120, r: 64 }
      ],
      waves: makeWaves("snow")
    },
    {
      id: "red_cliff", index: 5, name: "第五關・赤壁九轉炎寨", shortName: "赤壁炎寨",
      mapSprite: "map_maple_fort", unlocked: true, startGold: 320,
      mechanicLabel: "🔥 七層超長迷宮（5145px）｜24 石座｜雙魔王終極會戰",
      mechanicType: "maple", hpScale: 1.55,
      path: [
        { x: 400, y: 210 }, { x: 400, y: 265 }, { x: 110, y: 265 }, { x: 110, y: 415 },
        { x: 690, y: 415 }, { x: 690, y: 565 }, { x: 110, y: 565 }, { x: 110, y: 715 },
        { x: 690, y: 715 }, { x: 690, y: 865 }, { x: 110, y: 865 }, { x: 110, y: 1015 },
        { x: 690, y: 1015 }, { x: 690, y: 1165 }, { x: 110, y: 1165 }, { x: 110, y: 1295 },
        { x: 400, y: 1295 }
      ],
      pads: gridPads([340, 490, 640, 790, 940, 1090], [215, 340, 465, 590]),
      slipZones: [],
      waves: makeWaves("allstar")
    }
  ];

  return {
    MAP_W, MAP_H, ECON, EXP_TABLE, WEAPON_TIERS, RELICS, CARDS, HEROES, ENEMIES, STAGES,
    makeEndlessWave,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
