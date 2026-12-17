/* =========================================================
   犬關羽：墨影塔防 v3.0 — 9:16 滿版長道 × 動物大軍 × 積分排行榜
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1440;

  const ECON = {
    startGold: 260,
    startHp: 20,
    maxLevel: 10,
    baseInterestRate: 0.10,
    baseInterestCap: 45,
    streakCapStep: 10,
    maxInterestCap: 110,
    leakInterestRate: 0.05,
    leakInterestCap: 25,
    perfectBonusBase: 18,
    earlyMaxBonus: 100,
    snackCooldown: 26,
    snackDuration: 6.5,
    adjDist: 170,
    moveCostBattle: 20
  };

  // 打怪升等經驗表（Lv.1 -> Lv.10；因怪量翻倍，經驗門檻同步拉高保持節奏）
  const EXP_TABLE = [0, 90, 185, 310, 480, 700, 960, 1280, 1680, 2200, 999999];

  // 4 階專屬神兵武器進階表（花肉乾購買）
  const WEAPON_TIERS = [
    { tier: 0, label: "凡鐵", cost: 0,   dmg: 0,    rate: 0,    range: 0,    crit: 0,    critMult: 0,    stat: "基礎武器" },
    { tier: 1, label: "精鋼", cost: 90,  dmg: 0.28, rate: 0.10, range: 0.05, crit: 0.03, critMult: 0,    stat: "攻+28%・速+10%" },
    { tier: 2, label: "秘銀", cost: 170, dmg: 0.62, rate: 0.20, range: 0.10, crit: 0.08, critMult: 0.15, stat: "攻+62%・速+20%・暴+8%" },
    { tier: 3, label: "翡翠", cost: 280, dmg: 1.05, rate: 0.30, range: 0.16, crit: 0.14, critMult: 0.30, stat: "攻+105%・速+30%・程+16%" },
    { tier: 4, label: "無雙", cost: 450, dmg: 1.65, rate: 0.42, range: 0.22, crit: 0.20, critMult: 0.55, stat: "攻+165%・速+42%・暴傷+55%" }
  ];

  // 10 種主公錦囊（破第 5 / 10 / 15... 波頭目 3 選 1）
  const RELICS = [
    { id: "r_thunder", icon: "⚡", name: "雷霆萬鈞", stat: "感電引雷傷害 +80%・範圍 +40%" },
    { id: "r_lucky",   icon: "🃏", name: "掉寶幸運星", stat: "所有怪物掉卡機率翻倍（×2）" },
    { id: "r_smith",   icon: "🗡️", name: "神兵特惠", stat: "神兵武器購買費用 -25%" },
    { id: "r_rage",    icon: "🔥", name: "怒氣狂潮", stat: "全軍無雙奧義充能速度 +55%" },
    { id: "r_exp",     icon: "📈", name: "武聖特訓", stat: "全軍打怪獲取經驗 +55%" },
    { id: "r_rich",    icon: "💰", name: "財源滾滾", stat: "利息上限拉高至 160・立即獲 +🍖140" },
    { id: "r_shred",   icon: "💥", name: "破甲風暴", stat: "對破甲／護盾目標傷害 +35%" },
    { id: "r_snack",   icon: "🥩", name: "御膳肉乾", stat: "灑肉乾冷卻 -40%・持續 +3 秒" },
    { id: "r_swiftmv", icon: "🔄", name: "疾行軍令", stat: "戰中移防免費・移防後攻速 +55%(5秒)" },
    { id: "r_crit",    icon: "👑", name: "無雙暴走", stat: "全軍暴擊率 +14%・暴擊傷害 +40%" }
  ];

  // 14 張 RO 怪物卡片（含 6 張全新動物大軍卡！）
  const CARDS = {
    card_rat: {
      id: "card_rat", name: "黃巾鼠兵卡", icon: "🐭", rarity: "common",
      stat: "攻速 +18% · 殺敵額外 +🍖1", eff: { rate: 0.18, killGold: 1 }
    },
    card_slime: {
      id: "card_slime", name: "泡泡史萊姆卡", icon: "🫧", rarity: "common",
      stat: "射程 +16% · 緩速 18%", eff: { range: 0.16, slow: 0.18 }
    },
    card_cat: {
      id: "card_cat", name: "影爪黑貓卡", icon: "🐱", rarity: "rare",
      stat: "暴率 +14% · 👁️反隱", eff: { crit: 0.14, trueSight: true }
    },
    card_boar: {
      id: "card_boar", name: "重甲山豬卡", icon: "🐗", rarity: "rare",
      stat: "無視物防 +42% · 攻 +12%", eff: { armorPen: 0.42, dmg: 0.12 }
    },
    card_fox: {
      id: "card_fox", name: "白狐道醫卡", icon: "🦊", rarity: "rare",
      stat: "攻擊 +18% · 減療 75%", eff: { dmg: 0.18, antiHeal: 0.75 }
    },
    card_raccoon: {
      id: "card_raccoon", name: "爆裂浣熊卡", icon: "🦝", rarity: "rare",
      stat: "碎盾 +65% · 怒氣充能 +25%", eff: { shieldMult: 0.65, rageBonus: 0.25 }
    },
    card_clipper: {
      id: "card_clipper", name: "機械指甲剪卡", icon: "✂️", rarity: "rare",
      stat: "無視物防 +35%", eff: { armorPen: 0.35 }
    },
    card_shield: {
      id: "card_shield", name: "護盾泡澡球卡", icon: "🛡️", rarity: "rare",
      stat: "碎盾傷害 +50%", eff: { shieldMult: 0.50 }
    },
    card_assassin: {
      id: "card_assassin", name: "隱形跳蚤卡", icon: "👻", rarity: "rare",
      stat: "攻速 +22% · 暴率 +8%", eff: { rate: 0.22, crit: 0.08 }
    },
    card_medic: {
      id: "card_medic", name: "醫療針筒兵卡", icon: "💉", rarity: "rare",
      stat: "攻擊 +15% · 減療 60%", eff: { dmg: 0.15, antiHeal: 0.60 }
    },
    card_boss_dryer: {
      id: "card_boss_dryer", name: "吹水機校尉卡", icon: "🔥", rarity: "epic",
      stat: "攻擊 +28% · 暴傷 +55%", eff: { dmg: 0.28, critMult: 0.55 }
    },
    card_boss_clipper: {
      id: "card_boss_clipper", name: "剪指甲將軍卡", icon: "⚔️", rarity: "epic",
      stat: "無視防禦 50% · 攻 +25%", eff: { armorPen: 0.50, dmg: 0.25 }
    },
    card_boss_tiger: {
      id: "card_boss_tiger", name: "金虎魔將卡", icon: "🐯", rarity: "legend",
      stat: "攻 +35% · 暴傷 +65% · 穿防35%", eff: { dmg: 0.35, critMult: 0.65, armorPen: 0.35 }
    },
    card_boss_vet: {
      id: "card_boss_vet", name: "墨影魔王卡", icon: "👑", rarity: "legend",
      stat: "攻 +25% · 速 +25% · 👁️反隱", eff: { dmg: 0.25, rate: 0.25, trueSight: true }
    }
  };

  // 六大三國犬將（合理調降費用與 AoE 單次目標上限，引導鋪滿 8~16 隻大軍協同！）
  const HEROES = {
    guanyu: {
      id: "guanyu", name: "關羽", fullName: "貴賓・關羽",
      tag: "🐉 破甲・5敵刀氣", combo: "掛50%破甲 → 趙雲/張飛 +25%傷",
      weapons: ["木柄刀", "精鋼刀", "秘銀偃月", "翡翠青龍刀", "無雙青龍戟"],
      ult: { name: "青龍偃月破", stat: "大範圍 420% 真傷・破甲 70%（最多16敵）" },
      cost: 65, color: "#22a86e",
      dmg: 44, range: 178, rate: 0.94, crit: 0.18, splash: 76, maxTargets: 5, armorBreak: 0.50, dmgType: "phys",
      skills: {
        3: { A: { name: "青龍暴斬", stat: "暴+18% · 暴傷+40%" }, B: { name: "武聖威壓", stat: "範圍+30% · 破甲70% · +2目標" } },
        6: { A: { name: "真傷青龍波", stat: "3擊青龍改真傷碎盾" }, B: { name: "偃月寒霜", stat: "刀氣附35%緩速3秒" } },
        9: { A: { name: "武聖狂斬", stat: "攻速+35% · 暴傷+60%" }, B: { name: "青龍滅世", stat: "每2擊放超大青龍波" } }
      }
    },
    zhaoyun: {
      id: "zhaoyun", name: "趙雲", fullName: "黃金獵犬・趙雲",
      tag: "⚡ 極速・3敵貫穿", combo: "碎盾 → 呂布自動跨場追擊",
      weapons: ["鐵頭槍", "精鋼長槍", "秘銀亮槍", "翡翠龍膽槍", "無雙涯角槍"],
      ult: { name: "七進七出", stat: "6秒攻速 +130%・銀槍貫穿連斬碎盾" },
      cost: 60, color: "#3888db",
      dmg: 20, range: 205, rate: 2.35, crit: 0.14, pierce: 3, dmgType: "phys",
      skills: {
        3: { A: { name: "百鳥朝鳳", stat: "速+30% · 貫穿+2敵" }, B: { name: "龍膽穿雲", stat: "程+22% · 單體易傷+35%" } },
        6: { A: { name: "七進極速", stat: "連刺疊速上限+90%" }, B: { name: "銀槍碎盾", stat: "碎盾傷害+80%" } },
        9: { A: { name: "雙龍貫日", stat: "每3擊雙重銀槍貫穿" }, B: { name: "雷龍穿刺", stat: "普攻附35%額外雷傷" } }
      }
    },
    zhangfei: {
      id: "zhangfei", name: "張飛", fullName: "柴犬・張飛",
      tag: "💥 暈眩・封療6敵", combo: "80%封療 · 打破甲 +25%傷",
      weapons: ["粗鐵矛", "精鋼蛇矛", "秘銀蛇矛", "翡翠丈八矛", "無雙破軍矛"],
      ult: { name: "長坂斷橋吼", stat: "全場震暈 2 秒・100%封療・破隱" },
      cost: 65, color: "#d94b2b",
      dmg: 48, range: 162, rate: 0.80, crit: 0.12, splash: 86, maxTargets: 6, stunChance: 0.36, antiHeal: 0.80, dmgType: "phys",
      skills: {
        3: { A: { name: "當陽雷吼", stat: "暈48%/1秒 · 3擊破隱" }, B: { name: "丈八裂矛", stat: "範圍+30% · 100%封療 · +2目標" } },
        6: { A: { name: "赤墨流血", stat: "5秒高傷流血真傷" }, B: { name: "重錘碎甲", stat: "命中額外破甲45%" } },
        9: { A: { name: "萬夫莫敵", stat: "攻+45% · 範圍再+25%" }, B: { name: "連環震地", stat: "速+38% · 對暈怪+50%傷" } }
      }
    },
    zhuge: {
      id: "zhuge", name: "諸葛亮", fullName: "邊牧・諸葛亮",
      tag: "👁️ 反隱・4段感電", combo: "掛感電 → 物理命中引雷爆",
      weapons: ["竹紙扇", "白鶴羽扇", "秘銀羽扇", "翡翠八卦扇", "無雙七星扇"],
      ult: { name: "七星落雷陣", stat: "全場狂劈 12 道天雷・全體感電緩速" },
      cost: 75, color: "#228be6",
      dmg: 30, range: 235, rate: 1.06, crit: 0.12, chain: 4, trueSight: true, slow: 0.34, dmgType: "lightning",
      skills: {
        3: { A: { name: "九霄狂雷", stat: "連鎖+2 · 雷傷+35%" }, B: { name: "奇門八卦", stat: "程+25% · 掛易傷+30%" } },
        6: { A: { name: "寒風麻痺", stat: "緩45% · 冰道必暈" }, B: { name: "感電增幅", stat: "引雷連攜傷害+65%" } },
        9: { A: { name: "臥龍天劫", stat: "連鎖+3 · 暴率+22%" }, B: { name: "八陣神算", stat: "鄰位友軍速再+22%" } }
      }
    },
    lubu: {
      id: "lubu", name: "呂布", fullName: "柯基・呂布",
      tag: "⚔️ 真傷・斬殺特種", combo: "獨行速+30% · 碎盾自動落戟",
      weapons: ["短鐵戟", "精鋼月戟", "秘銀畫戟", "翡翠方天戟", "無雙鬼神戟"],
      ult: { name: "無雙天下", stat: "鎖定最強／頭目連降 3 記超巨真傷戟" },
      cost: 85, color: "#b0253f",
      dmg: 90, range: 265, rate: 0.58, crit: 0.26, executePct: 0.20, dmgType: "true",
      skills: {
        3: { A: { name: "鬼神斬殺", stat: "28%斬殺 · 殺敵速+60%" }, B: { name: "方天滅世", stat: "暴傷+60% · 4敵十字濺射" } },
        6: { A: { name: "弒神真戟", stat: "對頭目/特種再+45%傷" }, B: { name: "赤兔狂奔", stat: "攻速+35% · 射程+15%" } },
        9: { A: { name: "雙重天罰", stat: "每2擊雙重天降畫戟" }, B: { name: "鬼神降臨", stat: "斬殺線35% · 碎盾翻倍" } }
      }
    },
    liubei: {
      id: "liubei", name: "劉備", fullName: "薩摩耶・劉備",
      tag: "✨ 光環・招財增援", combo: "周圍+30%攻/+22%速 · 殺敵+🍖2",
      weapons: ["木雙劍", "精鋼雙劍", "秘銀雌雄劍", "翡翠仁德劍", "無雙漢帝劍"],
      ult: { name: "仁德天降", stat: "+🍖50 · 全軍攻+35%(6秒)・幫鄰位補30%怒" },
      cost: 60, color: "#e09f24",
      dmg: 14, range: 225, rate: 0.95, crit: 0.08, auraAtk: 0.30, auraSpd: 0.22, goldBonus: 2, dmgType: "phys",
      skills: {
        3: { A: { name: "仁德盛世", stat: "光環+45%攻/+32%速" }, B: { name: "漢室財源", stat: "殺敵+🍖4 · 波末+🍖40" } },
        6: { A: { name: "桃園軍鼓", stat: "光環友軍暴率+16%" }, B: { name: "聚財大陣", stat: "光環程+30% · 肉乾CD-30%" } },
        9: { A: { name: "昭烈皇威", stat: "光環升至+65%攻/+45%速" }, B: { name: "萬民歸心", stat: "光環友軍經驗+50%" } }
      }
    }
  };

  // 16 種敵軍（6 種全新動物軍團 + 10 種經典怪；每隻帶積分 pts）
  const ENEMIES = {
    rat: {
      id: "rat", name: "🐭 黃巾鼠兵", sprite: "enemy_rat",
      hp: 82, speed: 92, gold: 4, exp: 8, pts: 15, dmg: 1, scale: 0.86,
      dropCard: "card_rat", dropRate: 0.025,
      tag: "極速鼠海", counter: "人海衝鋒｜需多隻犬將接力清場"
    },
    cat: {
      id: "cat", name: "🐱 影爪黑貓刺客", sprite: "enemy_cat",
      hp: 195, speed: 120, gold: 13, exp: 20, pts: 40, dmg: 2, stealth: true, scale: 0.96, special: "assassin",
      dropCard: "card_cat", dropRate: 0.12,
      tag: "超速潛行", counter: "剋星：👁️諸葛亮 / 🐱黑貓卡 / 🥩灑肉乾"
    },
    boar: {
      id: "boar", name: "🐗 重甲山豬衛", sprite: "enemy_boar",
      hp: 420, speed: 56, gold: 13, exp: 20, pts: 38, dmg: 2, armor: 0.55, scale: 1.12,
      dropCard: "card_boar", dropRate: 0.11,
      tag: "55%超厚物防", counter: "剋星：🐉關羽破甲 / 👁️天雷 / ⚔️呂布"
    },
    fox: {
      id: "fox", name: "🦊 白狐道醫", sprite: "enemy_fox",
      hp: 265, speed: 68, gold: 15, exp: 22, pts: 45, dmg: 2, healer: true, scale: 1.04, special: "medic",
      dropCard: "card_fox", dropRate: 0.13,
      tag: "群體玉符強奶", counter: "剋星：💥張飛封療 / ⚔️呂布自動專切"
    },
    raccoon: {
      id: "raccoon", name: "🦝 爆裂浣熊兵", sprite: "enemy_raccoon",
      hp: 255, shield: 300, speed: 64, gold: 15, exp: 22, pts: 45, dmg: 2, scale: 1.06, special: "shield", bombHaste: true,
      dropCard: "card_raccoon", dropRate: 0.13,
      tag: "厚盾・亡語加速", counter: "死後炸藥讓周圍加速｜💥張飛暈殺或⚡趙雲碎盾"
    },
    boss_tiger: {
      id: "boss_tiger", name: "🐯 金虎魔將", sprite: "boss_tiger",
      hp: 9600, shield: 3200, speed: 46, gold: 240, exp: 320, pts: 650, dmg: 10, armor: 0.35, boss: true, scale: 1.92,
      dropCard: "card_boss_tiger", dropRate: 1.0,
      tag: "獸軍大將・必掉金卡", counter: "半血紫焰狂暴再盾｜🐉破甲＋⚔️呂布＋⚡全軍奧義"
    },
    slime: {
      id: "slime", name: "泡泡史萊姆", sprite: "enemy_slime",
      hp: 105, speed: 78, gold: 5, exp: 9, pts: 15, dmg: 1, scale: 0.88,
      dropCard: "card_slime", dropRate: 0.025,
      tag: "成群前排", counter: "剋星：🐉關羽 / 💥張飛"
    },
    dryer: {
      id: "dryer", name: "憤怒吹風機", sprite: "enemy_dryer",
      hp: 175, speed: 98, gold: 8, exp: 12, pts: 22, dmg: 1, scale: 0.96, magRes: 0.25,
      tag: "高速・25%雷抗", counter: "剋星：💥張飛暈眩 / ⚡趙雲連刺"
    },
    clipper: {
      id: "clipper", name: "機械指甲剪", sprite: "enemy_clipper",
      hp: 365, speed: 60, gold: 12, exp: 18, pts: 35, dmg: 2, armor: 0.48, scale: 1.06,
      dropCard: "card_clipper", dropRate: 0.10,
      tag: "48%高物防", counter: "剋星：🐉關羽破甲 / 👁️天雷 / ⚔️呂布"
    },
    shadow: {
      id: "shadow", name: "墨影兵卒", sprite: "enemy_shadow",
      hp: 290, speed: 80, gold: 10, exp: 14, pts: 28, dmg: 1, armor: 0.22, magRes: 0.20, scale: 1.02,
      tag: "雙抗精銳", counter: "剋星：✨劉備光環＋⚡感電引雷"
    },
    shield: {
      id: "shield", name: "🛡️ 護盾泡澡球", sprite: "enemy_shield",
      hp: 235, shield: 280, speed: 64, gold: 14, exp: 20, pts: 40, dmg: 2, scale: 1.04, special: "shield",
      dropCard: "card_shield", dropRate: 0.12,
      tag: "厚盾減傷", counter: "剋星：⚡趙雲碎盾 → ⚔️呂布追擊"
    },
    assassin: {
      id: "assassin", name: "👻 隱形跳蚤刺客", sprite: "enemy_assassin",
      hp: 195, speed: 114, gold: 14, exp: 20, pts: 40, dmg: 2, stealth: true, scale: 0.92, special: "assassin",
      dropCard: "card_assassin", dropRate: 0.12,
      tag: "極速隱形", counter: "剋星：👁️諸葛亮 / 🥩灑肉乾 / 💥張飛奧義"
    },
    medic: {
      id: "medic", name: "💉 醫療針筒兵", sprite: "enemy_medic",
      hp: 255, speed: 66, gold: 15, exp: 22, pts: 42, dmg: 2, healer: true, scale: 1.02, special: "medic",
      dropCard: "card_medic", dropRate: 0.13,
      tag: "群體強奶22%", counter: "剋星：💥張飛封療 / ⚔️呂布自動專切"
    },
    boss_dryer: {
      id: "boss_dryer", name: "🔥 吹水機校尉", sprite: "enemy_dryer",
      hp: 3600, shield: 1400, speed: 54, gold: 130, exp: 180, pts: 420, dmg: 5, boss: true, scale: 1.65,
      dropCard: "card_boss_dryer", dropRate: 1.0,
      tag: "前鋒頭目・必掉紫卡", counter: "半血狂暴再盾｜開奧義集火"
    },
    boss_clipper: {
      id: "boss_clipper", name: "⚔️ 剪指甲將軍", sprite: "enemy_clipper",
      hp: 8200, shield: 2800, speed: 48, gold: 185, exp: 260, pts: 550, dmg: 7, armor: 0.50, boss: true, scale: 1.75,
      dropCard: "card_boss_clipper", dropRate: 1.0,
      tag: "重甲頭目・必掉紫卡", counter: "50%重甲｜須🐉關羽破甲＋⚔️呂布真傷"
    },
    boss_vet: {
      id: "boss_vet", name: "👑 墨影魔王", sprite: "boss_vet",
      hp: 17500, shield: 5600, speed: 44, gold: 340, exp: 420, pts: 850, dmg: 12, armor: 0.30, magRes: 0.25,
      healer: true, boss: true, scale: 1.9,
      dropCard: "card_boss_vet", dropRate: 1.0,
      tag: "終極魔王・必掉金卡", counter: "半血強奶再盾｜💥張飛封療＋🔄移位追擊"
    }
  };

  // v3.0 大軍怪潮波次（全面擴增怪海，讓 5,000px 長道隨時戰火連天，杜絕 1~2 隻通關！）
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
      { groups: [{ t: "shadow", n: 16, iv: 0.35 }, { t: st, n: 14, iv: 0.38 }, { t: "boar", n: 6, iv: 0.55 }] },
      { groups: [{ t: sh, n: 8, iv: 0.45 }, { t: "boss_dryer", n: 1, iv: 1.2 }, { t: hl, n: 5, iv: 0.62 }, { t: "rat", n: 28, iv: 0.22 }] },
      { groups: [{ t: tk, n: 16, iv: 0.42 }, { t: sh, n: 12, iv: 0.44 }, { t: hl, n: 6, iv: 0.58 }, { t: "rat", n: 22, iv: 0.22 }] },
      { groups: [{ t: "cat", n: 18, iv: 0.32 }, { t: "dryer", n: 22, iv: 0.24 }, { t: "raccoon", n: 10, iv: 0.45 }] },
      { groups: [{ t: "boar", n: 16, iv: 0.40 }, { t: "fox", n: 9, iv: 0.52 }, { t: "shield", n: 12, iv: 0.42 }, { t: "shadow", n: 18, iv: 0.28 }] },
      { groups: [{ t: "cat", n: 22, iv: 0.26 }, { t: "assassin", n: 16, iv: 0.28 }, { t: "rat", n: 35, iv: 0.16 }] },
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

  // 無盡試煉動態波次生成器（第 16 波起無限衝分！）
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

  // =========================================================
  // 五大關卡（完全解耦！3 張淨空 9:16 地坪動態鋪出 5 套幾何長路線）
  // =========================================================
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
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 260,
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
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 275,
      mechanicLabel: "🐉 同底圖異路線！雙梳折返陣｜21 座自由石座｜金虎魔將鎮關",
      mechanicType: "bamboo", hpScale: 1.12,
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
      mapSprite: "map_maple_fort", unlocked: true, startGold: 290,
      mechanicLabel: "🍁 秋楓木棧雙折迷宮（4200px）｜22 座自由石座｜全獸軍壓境",
      mechanicType: "maple", hpScale: 1.24,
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
      mapSprite: "map_snow_pass", unlocked: true, startGold: 300,
      mechanicLabel: "❄️ 三處結冰滑道｜敵速 +40% · ⚡雷傷＆引雷 +45%",
      mechanicType: "snow", hpScale: 1.32,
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
      mapSprite: "map_maple_fort", unlocked: true, startGold: 330,
      mechanicLabel: "🔥 七層超長迷宮（5145px）｜24 石座｜雙魔王終極會戰",
      mechanicType: "maple", hpScale: 1.48,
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
