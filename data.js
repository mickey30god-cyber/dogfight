/* =========================================================
   犬關羽：墨影塔防 v2.2 — 無雙奧義 × 主公錦囊3選1 × 無盡試煉
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1000;

  const ECON = {
    startGold: 220,
    startHp: 20,
    maxLevel: 10,
    baseInterestRate: 0.10,
    baseInterestCap: 40,
    streakCapStep: 10,
    maxInterestCap: 100,
    leakInterestRate: 0.05,
    leakInterestCap: 25,
    perfectBonusBase: 16,
    earlyMaxBonus: 95,
    snackCooldown: 26,
    snackDuration: 6.5,
    adjDist: 175,
    moveCostBattle: 20
  };

  // 純實戰打怪升等經驗表（Lv.1 -> Lv.10，Lv.3 / Lv.6 / Lv.9 解鎖技能 2 選 1）
  const EXP_TABLE = [0, 55, 115, 200, 310, 450, 620, 840, 1120, 1480, 999999];

  // 4 階專屬神兵武器進階表（花肉乾購買）
  const WEAPON_TIERS = [
    { tier: 0, label: "凡鐵", cost: 0,   dmg: 0,    rate: 0,    range: 0,    crit: 0,    critMult: 0,    stat: "基礎武器" },
    { tier: 1, label: "精鋼", cost: 85,  dmg: 0.28, rate: 0.10, range: 0.05, crit: 0.03, critMult: 0,    stat: "攻+28%・速+10%" },
    { tier: 2, label: "秘銀", cost: 160, dmg: 0.62, rate: 0.20, range: 0.10, crit: 0.08, critMult: 0.15, stat: "攻+62%・速+20%・暴+8%" },
    { tier: 3, label: "翡翠", cost: 265, dmg: 1.05, rate: 0.30, range: 0.16, crit: 0.14, critMult: 0.30, stat: "攻+105%・速+30%・程+16%" },
    { tier: 4, label: "無雙", cost: 420, dmg: 1.65, rate: 0.42, range: 0.22, crit: 0.20, critMult: 0.55, stat: "攻+165%・速+42%・暴傷+55%" }
  ];

  // v2.2 主公錦囊（打倒第 5 / 10 / 15... 波頭目彈出 3 選 1 全軍詞條！）
  const RELICS = [
    { id: "r_thunder", icon: "⚡", name: "雷霆萬鈞", stat: "感電引雷傷害 +80%・爆炸範圍 +40%" },
    { id: "r_lucky",   icon: "🃏", name: "掉寶幸運星", stat: "所有怪物掉卡機率翻倍（×2）" },
    { id: "r_smith",   icon: "🗡️", name: "神兵特惠", stat: "神兵武器購買費用 -25%" },
    { id: "r_rage",    icon: "🔥", name: "怒氣狂潮", stat: "全軍無雙奧義充能速度 +55%" },
    { id: "r_exp",     icon: "📈", name: "武聖特訓", stat: "全軍打怪獲取經驗 +55%" },
    { id: "r_rich",    icon: "💰", name: "財源滾滾", stat: "利息上限拉高至 150・立即獲 +🍖120" },
    { id: "r_shred",   icon: "💥", name: "破甲風暴", stat: "對破甲／護盾目標傷害 +35%" },
    { id: "r_snack",   icon: "🥩", name: "御膳肉乾", stat: "灑肉乾冷卻 -40%・持續 +3 秒" },
    { id: "r_swiftmv", icon: "🔄", name: "疾行軍令", stat: "戰中移防免費・移防後攻速 +55%（5秒）" },
    { id: "r_crit",    icon: "👑", name: "無雙暴走", stat: "全軍暴擊率 +14%・暴擊傷害 +40%" }
  ];

  // RO 怪物卡片資料庫（武器雙卡槽自由插拔）
  const CARDS = {
    card_slime: {
      id: "card_slime", name: "泡泡史萊姆卡", icon: "🫧", rarity: "common",
      stat: "射程 +16% · 緩速 18%", eff: { range: 0.16, slow: 0.18 }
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
    card_boss_vet: {
      id: "card_boss_vet", name: "墨影魔王卡", icon: "👑", rarity: "legend",
      stat: "攻速 +25% · 攻 +25% · 👁️反隱", eff: { dmg: 0.25, rate: 0.25, trueSight: true }
    }
  };

  // 六大三國犬將：專屬神兵 + 專屬無雙奧義 + Lv.3/6/9 三層技能 2 選 1
  const HEROES = {
    guanyu: {
      id: "guanyu", name: "關羽", fullName: "貴賓・關羽",
      tag: "🐉 破甲・大刀氣", combo: "掛50%破甲 → 趙雲/張飛 +25%傷",
      weapons: ["木柄刀", "精鋼刀", "秘銀偃月", "翡翠青龍刀", "無雙青龍戟"],
      ult: { name: "青龍偃月破", stat: "超大範圍 420% 真傷・破甲 70%（6秒）" },
      cost: 75, color: "#22a86e",
      dmg: 48, range: 185, rate: 0.96, crit: 0.20, splash: 78, armorBreak: 0.50, dmgType: "phys",
      skills: {
        3: { A: { name: "青龍暴斬", stat: "暴+18% · 暴傷+40%" }, B: { name: "武聖威壓", stat: "範圍+30% · 破甲70%" } },
        6: { A: { name: "真傷青龍波", stat: "3擊青龍改真傷碎盾" }, B: { name: "偃月寒霜", stat: "刀氣附35%緩速3秒" } },
        9: { A: { name: "武聖狂斬", stat: "攻速+35% · 暴傷+60%" }, B: { name: "青龍滅世", stat: "每2擊放超大青龍波" } }
      }
    },
    zhaoyun: {
      id: "zhaoyun", name: "趙雲", fullName: "黃金獵犬・趙雲",
      tag: "⚡ 極速・碎盾", combo: "碎盾 → 呂布自動跨場追擊",
      weapons: ["鐵頭槍", "精鋼長槍", "秘銀亮槍", "翡翠龍膽槍", "無雙涯角槍"],
      ult: { name: "七進七出", stat: "6秒攻速 +130%・銀槍貫穿全排碎盾" },
      cost: 70, color: "#3888db",
      dmg: 22, range: 215, rate: 2.40, crit: 0.14, pierce: 3, dmgType: "phys",
      skills: {
        3: { A: { name: "百鳥朝鳳", stat: "速+30% · 貫穿+2敵" }, B: { name: "龍膽穿雲", stat: "程+22% · 單體易傷+35%" } },
        6: { A: { name: "七進極速", stat: "連刺疊速上限+90%" }, B: { name: "銀槍碎盾", stat: "碎盾傷害+80%" } },
        9: { A: { name: "雙龍貫日", stat: "每3擊雙重銀槍貫穿" }, B: { name: "雷龍穿刺", stat: "普攻附35%額外雷傷" } }
      }
    },
    zhangfei: {
      id: "zhangfei", name: "張飛", fullName: "柴犬・張飛",
      tag: "💥 暈眩・封療", combo: "80%封療 · 打破甲 +25%傷",
      weapons: ["粗鐵矛", "精鋼蛇矛", "秘銀蛇矛", "翡翠丈八矛", "無雙破軍矛"],
      ult: { name: "長坂斷橋吼", stat: "全場震暈 2 秒・100%封療・破隱" },
      cost: 75, color: "#d94b2b",
      dmg: 54, range: 165, rate: 0.82, crit: 0.12, splash: 88, stunChance: 0.36, antiHeal: 0.80, dmgType: "phys",
      skills: {
        3: { A: { name: "當陽雷吼", stat: "暈48%/1秒 · 3擊破隱" }, B: { name: "丈八裂矛", stat: "範圍+30% · 100%封療" } },
        6: { A: { name: "赤墨流血", stat: "5秒高傷流血真傷" }, B: { name: "重錘碎甲", stat: "命中額外破甲45%" } },
        9: { A: { name: "萬夫莫敵", stat: "攻+45% · 範圍再+25%" }, B: { name: "連環震地", stat: "速+38% · 對暈怪+50%傷" } }
      }
    },
    zhuge: {
      id: "zhuge", name: "諸葛亮", fullName: "邊牧・諸葛亮",
      tag: "👁️ 反隱・引雷", combo: "掛感電 → 物理命中引雷爆",
      weapons: ["竹紙扇", "白鶴羽扇", "秘銀羽扇", "翡翠八卦扇", "無雙七星扇"],
      ult: { name: "七星落雷陣", stat: "全場狂劈 10 道天雷・全體感電緩速" },
      cost: 85, color: "#228be6",
      dmg: 33, range: 245, rate: 1.10, crit: 0.12, chain: 4, trueSight: true, slow: 0.34, dmgType: "lightning",
      skills: {
        3: { A: { name: "九霄狂雷", stat: "連鎖+2 · 雷傷+35%" }, B: { name: "奇門八卦", stat: "程+25% · 掛易傷+30%" } },
        6: { A: { name: "寒風麻痺", stat: "緩45% · 滑道必暈" }, B: { name: "感電增幅", stat: "引雷連攜傷害+65%" } },
        9: { A: { name: "臥龍天劫", stat: "連鎖+3 · 暴率+22%" }, B: { name: "八陣神算", stat: "鄰位友軍速再+22%" } }
      }
    },
    lubu: {
      id: "lubu", name: "呂布", fullName: "柯基・呂布",
      tag: "⚔️ 真傷・斬殺", combo: "獨行速+30% · 碎盾自動落戟",
      weapons: ["短鐵戟", "精鋼月戟", "秘銀畫戟", "翡翠方天戟", "無雙鬼神戟"],
      ult: { name: "無雙天下", stat: "鎖定最強／頭目連降 3 記超巨真傷戟" },
      cost: 95, color: "#b0253f",
      dmg: 96, range: 275, rate: 0.60, crit: 0.28, executePct: 0.20, dmgType: "true",
      skills: {
        3: { A: { name: "鬼神斬殺", stat: "28%斬殺 · 殺敵速+60%" }, B: { name: "方天滅世", stat: "暴傷+60% · 十字濺射" } },
        6: { A: { name: "弒神真戟", stat: "對頭目/特種再+45%傷" }, B: { name: "赤兔狂奔", stat: "攻速+35% · 射程+15%" } },
        9: { A: { name: "雙重天罰", stat: "每2擊雙重天降畫戟" }, B: { name: "鬼神降臨", stat: "斬殺線35% · 碎盾翻倍" } }
      }
    },
    liubei: {
      id: "liubei", name: "劉備", fullName: "薩摩耶・劉備",
      tag: "✨ 光環・招財", combo: "周圍+30%攻/+22%速 · 殺敵+🍖3",
      weapons: ["木雙劍", "精鋼雙劍", "秘銀雌雄劍", "翡翠仁德劍", "無雙漢帝劍"],
      ult: { name: "仁德天降", stat: "立刻 +🍖45 · 全軍攻+35%（6秒）・幫鄰位補30%怒" },
      cost: 65, color: "#e09f24",
      dmg: 14, range: 225, rate: 0.95, crit: 0.08, auraAtk: 0.30, auraSpd: 0.22, goldBonus: 3, dmgType: "phys",
      skills: {
        3: { A: { name: "仁德盛世", stat: "光環+45%攻/+32%速" }, B: { name: "漢室財源", stat: "殺敵+🍖6 · 波末+🍖35" } },
        6: { A: { name: "桃園軍鼓", stat: "光環友軍暴率+16%" }, B: { name: "聚財大陣", stat: "光環程+30% · 肉乾CD-30%" } },
        9: { A: { name: "昭烈皇威", stat: "光環升至+65%攻/+45%速" }, B: { name: "萬民歸心", stat: "光環友軍經驗+50%" } }
      }
    }
  };

  const ENEMIES = {
    slime: {
      id: "slime", name: "泡泡史萊姆", sprite: "enemy_slime",
      hp: 95, speed: 74, gold: 7, exp: 10, dmg: 1, scale: 0.90,
      dropCard: "card_slime", dropRate: 0.03,
      tag: "人海前排", counter: "剋星：🐉關羽 / 💥張飛"
    },
    dryer: {
      id: "dryer", name: "憤怒吹風機", sprite: "enemy_dryer",
      hp: 160, speed: 94, gold: 10, exp: 14, dmg: 1, scale: 0.98, magRes: 0.25,
      tag: "高速・25%雷抗", counter: "剋星：💥張飛暈眩 / 👁️諸葛緩速"
    },
    clipper: {
      id: "clipper", name: "機械指甲剪", sprite: "enemy_clipper",
      hp: 340, speed: 58, gold: 15, exp: 20, dmg: 2, armor: 0.48, scale: 1.08,
      dropCard: "card_clipper", dropRate: 0.12,
      tag: "48%高物防", counter: "剋星：🐉關羽破甲 / 👁️天雷 / ⚔️呂布"
    },
    shadow: {
      id: "shadow", name: "墨影兵卒", sprite: "enemy_shadow",
      hp: 265, speed: 78, gold: 12, exp: 16, dmg: 1, armor: 0.22, magRes: 0.20, scale: 1.04,
      tag: "雙抗精銳", counter: "剋星：✨劉備光環＋⚡感電引雷"
    },
    shield: {
      id: "shield", name: "🛡️ 護盾泡澡球", sprite: "enemy_shield",
      hp: 225, shield: 260, speed: 62, gold: 17, exp: 22, dmg: 2, scale: 1.06, special: "shield",
      dropCard: "card_shield", dropRate: 0.15,
      tag: "厚盾減傷", counter: "剋星：⚡趙雲碎盾 → ⚔️呂布追擊"
    },
    assassin: {
      id: "assassin", name: "👻 隱形跳蚤刺客", sprite: "enemy_assassin",
      hp: 190, speed: 112, gold: 18, exp: 22, dmg: 2, stealth: true, scale: 0.94, special: "assassin",
      dropCard: "card_assassin", dropRate: 0.15,
      tag: "極速隱形", counter: "剋星：👁️諸葛亮 / 🥩灑肉乾 / 💥張飛奧義"
    },
    medic: {
      id: "medic", name: "💉 醫療針筒兵", sprite: "enemy_medic",
      hp: 240, speed: 64, gold: 19, exp: 24, dmg: 2, healer: true, scale: 1.04, special: "medic",
      dropCard: "card_medic", dropRate: 0.16,
      tag: "群體強奶22%", counter: "剋星：💥張飛封療 / ⚔️呂布自動專切"
    },
    boss_dryer: {
      id: "boss_dryer", name: "🔥 吹水機校尉", sprite: "enemy_dryer",
      hp: 2600, shield: 1050, speed: 52, gold: 120, exp: 160, dmg: 5, boss: true, scale: 1.65,
      dropCard: "card_boss_dryer", dropRate: 1.0,
      tag: "頭目・必掉紫卡", counter: "半血狂暴再盾｜開奧義集火"
    },
    boss_clipper: {
      id: "boss_clipper", name: "⚔️ 剪指甲將軍", sprite: "enemy_clipper",
      hp: 6200, shield: 2100, speed: 46, gold: 175, exp: 240, dmg: 7, armor: 0.50, boss: true, scale: 1.75,
      dropCard: "card_boss_clipper", dropRate: 1.0,
      tag: "重甲頭目・必掉紫卡", counter: "50%重甲｜須🐉關羽破甲＋⚔️呂布真傷"
    },
    boss_vet: {
      id: "boss_vet", name: "👑 墨影魔王", sprite: "boss_vet",
      hp: 13800, shield: 4500, speed: 42, gold: 320, exp: 400, dmg: 12, armor: 0.30, magRes: 0.25,
      healer: true, boss: true, scale: 1.9,
      dropCard: "card_boss_vet", dropRate: 1.0,
      tag: "終極魔王・必掉金卡", counter: "半血強奶再盾｜💥張飛封療＋🔄移位追擊"
    }
  };

  function makeWaves(stageType) {
    const b = stageType === "bathhouse";
    return [
      { groups: [{ t: "slime", n: b ? 18 : 16, iv: 0.45 }] },
      { groups: [{ t: "slime", n: 12, iv: 0.40 }, { t: "shield", n: b ? 5 : 4, iv: 0.68 }, { t: "slime", n: 8, iv: 0.38 }] },
      { groups: [{ t: "dryer", n: 12, iv: 0.42 }, { t: "medic", n: 3, iv: 0.85 }, { t: "slime", n: 12, iv: 0.35 }] },
      { groups: [{ t: "shadow", n: 12, iv: 0.44 }, { t: "assassin", n: b ? 10 : 8, iv: 0.52 }, { t: "slime", n: 10, iv: 0.34 }] },
      { groups: [{ t: "shield", n: 6, iv: 0.58 }, { t: "boss_dryer", n: 1, iv: 1.4 }, { t: "medic", n: 4, iv: 0.80 }, { t: "dryer", n: 10, iv: 0.38 }] },
      { groups: [{ t: "clipper", n: 11, iv: 0.55 }, { t: "shield", n: 8, iv: 0.58 }, { t: "medic", n: 4, iv: 0.78 }] },
      { groups: [{ t: "dryer", n: 18, iv: 0.32 }, { t: "assassin", n: 12, iv: 0.46 }, { t: "shadow", n: 10, iv: 0.40 }] },
      { groups: [{ t: "clipper", n: 11, iv: 0.50 }, { t: "medic", n: 6, iv: 0.68 }, { t: "shield", n: 9, iv: 0.54 }, { t: "shadow", n: 12, iv: 0.38 }] },
      { groups: [{ t: "assassin", n: 18, iv: 0.36 }, { t: "dryer", n: 16, iv: 0.32 }, { t: "shield", n: 6, iv: 0.55 }] },
      { groups: [{ t: "shield", n: 8, iv: 0.52 }, { t: "boss_clipper", n: 1, iv: 1.6 }, { t: "medic", n: 5, iv: 0.72 }, { t: "assassin", n: 10, iv: 0.42 }, { t: "clipper", n: 8, iv: 0.48 }] },
      { groups: [{ t: "slime", n: 30, iv: 0.22 }, { t: "shield", n: 12, iv: 0.48 }, { t: "assassin", n: 14, iv: 0.38 }] },
      { groups: [{ t: "clipper", n: 20, iv: 0.40 }, { t: "medic", n: 9, iv: 0.58 }, { t: "shadow", n: 16, iv: 0.34 }] },
      { groups: [{ t: "dryer", n: 24, iv: 0.26 }, { t: "shield", n: 14, iv: 0.44 }, { t: "assassin", n: 16, iv: 0.34 }] },
      { groups: [{ t: "boss_dryer", n: 2, iv: 2.2 }, { t: "clipper", n: 16, iv: 0.40 }, { t: "medic", n: 8, iv: 0.56 }, { t: "assassin", n: 14, iv: 0.36 }] },
      { groups: [{ t: "shield", n: 10, iv: 0.46 }, { t: "boss_vet", n: 1, iv: 1.8 }, { t: "medic", n: 8, iv: 0.60 }, { t: "clipper", n: 12, iv: 0.42 }, { t: "assassin", n: 14, iv: 0.36 }] }
    ];
  }

  // 無盡試煉動態波次生成器（第 16 波起無限衝層！）
  function makeEndlessWave(waveIdx) {
    const k = waveIdx - 14; // wave 16 => k=1
    const isBoss = (waveIdx + 1) % 5 === 0;
    const iv = Math.max(0.18, 0.34 - k * 0.01);
    const groups = [
      { t: "shield", n: 10 + Math.min(14, k * 2), iv: iv + 0.08 },
      { t: "clipper", n: 12 + Math.min(18, k * 2), iv: iv + 0.04 },
      { t: "assassin", n: 12 + Math.min(20, k * 2), iv },
      { t: "medic", n: 6 + Math.min(10, k), iv: iv + 0.14 }
    ];
    if (isBoss) {
      const bType = ((waveIdx + 1) / 5) % 3 === 0 ? "boss_vet" : (((waveIdx + 1) / 5) % 2 === 0 ? "boss_clipper" : "boss_dryer");
      groups.splice(1, 0, { t: bType, n: 1 + Math.floor(k / 10), iv: 1.8 });
    }
    return { groups };
  }

  const STAGES = [
    {
      id: "courtyard", index: 1, name: "第一關・東嶺關九曲陣", shortName: "東嶺關",
      mapSprite: "map_courtyard", unlocked: true, startGold: 220,
      mechanicLabel: "📐 九曲幾何長道｜14 座自由石座｜♾️ 通關解鎖無盡",
      mechanicType: "classic",
      path: [
        { x: 400, y: 195 }, { x: 400, y: 248 }, { x: 110, y: 248 },
        { x: 110, y: 376 }, { x: 690, y: 376 }, { x: 690, y: 608 },
        { x: 236, y: 608 }, { x: 236, y: 494 }, { x: 110, y: 494 },
        { x: 110, y: 730 }, { x: 690, y: 730 }, { x: 690, y: 838 },
        { x: 400, y: 838 }
      ],
      pads: [
        { id: 0,  x: 205, y: 312 }, { id: 1,  x: 335, y: 312 },
        { id: 2,  x: 470, y: 312 }, { id: 3,  x: 600, y: 312 },
        { id: 4,  x: 255, y: 196 }, { id: 5,  x: 545, y: 196 },
        { id: 6,  x: 173, y: 435 }, { id: 7,  x: 600, y: 492 },
        { id: 8,  x: 205, y: 669 }, { id: 9,  x: 335, y: 669 },
        { id: 10, x: 470, y: 669 }, { id: 11, x: 600, y: 669 },
        { id: 12, x: 225, y: 784 }, { id: 13, x: 575, y: 784 }
      ],
      slipZones: [],
      waves: makeWaves("courtyard")
    },
    {
      id: "bathhouse", index: 2, name: "第二關・汜水關迷宮澡堂", shortName: "汜水關",
      mapSprite: "map_bathhouse", unlocked: true, startGold: 240,
      mechanicLabel: "🫧 五層直角折返滑道｜敵速 +40% · ⚡雷傷 +45%",
      mechanicType: "bath",
      path: [
        { x: 400, y: 215 }, { x: 400, y: 278 }, { x: 685, y: 278 },
        { x: 685, y: 402 }, { x: 115, y: 402 }, { x: 115, y: 646 },
        { x: 275, y: 646 }, { x: 275, y: 524 }, { x: 685, y: 524 },
        { x: 685, y: 646 }, { x: 415, y: 646 }, { x: 415, y: 766 },
        { x: 115, y: 766 }, { x: 115, y: 844 }, { x: 400, y: 844 }
      ],
      pads: [
        { id: 0,  x: 225, y: 340 }, { id: 1,  x: 360, y: 340 },
        { id: 2,  x: 495, y: 340 }, { id: 3,  x: 612, y: 340 },
        { id: 4,  x: 195, y: 463 }, { id: 5,  x: 355, y: 463 },
        { id: 6,  x: 495, y: 463 }, { id: 7,  x: 612, y: 463 },
        { id: 8,  x: 195, y: 585 }, { id: 9,  x: 355, y: 585 },
        { id: 10, x: 495, y: 585 }, { id: 11, x: 612, y: 585 },
        { id: 12, x: 210, y: 706 }, { id: 13, x: 340, y: 706 },
        { id: 14, x: 525, y: 706 }, { id: 15, x: 640, y: 706 }
      ],
      slipZones: [
        { x: 280, y: 402, r: 54 },
        { x: 530, y: 646, r: 56 },
        { x: 280, y: 766, r: 54 }
      ],
      waves: makeWaves("bathhouse")
    },
    { id: "xingyang", index: 3, name: "第三關・滎陽城長橋", shortName: "滎陽城", unlocked: false, mechanicLabel: "🌉 籌備中" },
    { id: "luoyang",  index: 4, name: "第四關・洛陽夜燈街", shortName: "洛陽街", unlocked: false, mechanicLabel: "🏮 籌備中" }
  ];

  return {
    MAP_W, MAP_H, ECON, EXP_TABLE, WEAPON_TIERS, RELICS, CARDS, HEROES, ENEMIES, STAGES,
    makeEndlessWave,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
