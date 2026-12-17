/* =========================================================
   犬關羽：墨影塔防 v1.8.1 — 戰術資料庫
   單一清晰九彎長道 / 9座符文戰術位(杜絕底部聚堆) / 招式連攜相輔相成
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

  // 戰術石座地形印記（讓前、中、後段各司其職，絕不能全塞底部！）
  const RUNES = {
    vanguard: {
      id: "vanguard", icon: "⚔️", short: "破陣", color: "#e68a2e",
      desc: "【前鋒破陣位】破甲與碎盾效率 +35%！放趙雲／關羽先手開甲破盾，替後方鋪路"
    },
    watch: {
      id: "watch", icon: "👁️", short: "瞭望", color: "#3b9eff",
      desc: "【瞭望高台位】攻擊射程 +22%！放諸葛亮／呂布跨區覆蓋兩段長路"
    },
    swift: {
      id: "swift", icon: "💨", short: "疾風", color: "#2bc48a",
      desc: "【疾風連擊位】攻擊速度 +18%！與鄰位結成高速傾瀉火力網"
    },
    nexus: {
      id: "nexus", icon: "✨", short: "聚靈", color: "#f5c43d",
      desc: "【聚靈中樞位】輔助光環範圍 +25%、攻速 +12%！劉備／諸葛亮唯一核心神位"
    },
    lone: {
      id: "lone", icon: "🔥", short: "孤峰", color: "#e84855",
      desc: "【孤峰無雙位】旁無鄰居！放柯基呂布同時觸發「獨行無雙 +30%速」與地形「暴傷 +35%」"
    },
    choke: {
      id: "choke", icon: "💥", short: "咽喉", color: "#c95b3c",
      desc: "【咽喉斷後位】暈眩時間與減療壓制 +25%！張飛卡死終段彎道最佳點位"
    },
    normal: {
      id: "normal", icon: "◆", short: "主力", color: "#d4a64a",
      desc: "【主力要衝位】緊鄰聚靈中樞與大彎道，吃滿輔助光環打核心輸出"
    }
  };

  // 六大三國犬將（強調跨角招式連攜：破甲→痛擊 / 感電→引雷 / 碎盾→呂布追擊 / 封療→斷奶）
  const HEROES = {
    guanyu: {
      id: "guanyu",
      name: "貴賓・關羽",
      title: "武聖破甲",
      role: "大月牙清群 / 先手掛50%破甲",
      cost: 80,
      color: "#22a86e",
      dmg: 48,
      range: 175,
      rate: 0.94,
      crit: 0.20,
      splash: 74,
      armorBreak: 0.50,
      dmgType: "phys",
      skillTag: "🐉 連攜【破甲】：命中掛 50% 破甲，趙雲／張飛打上去額外觸發 +25% 碎甲痛擊！",
      desc: "【定位：前中段破甲開路】翡翠大月牙橫掃群敵並削掉 50% 物防，每 3 擊爆發青龍無雙衝擊波。專剋高物防機械指甲剪，替全隊打開輸出缺口。",
      branches: {
        A: { name: "青龍無雙斬", desc: "暴擊率 +18%、暴傷 +40%，每 3 擊青龍波改為無視護甲真傷並碎盾。" },
        B: { name: "武聖威壓陣", desc: "刀氣半徑 +30%、破甲強化至 70% 並附加 28% 緩速，極大放大全隊傷害。" }
      }
    },
    zhaoyun: {
      id: "zhaoyun",
      name: "黃金獵犬・趙雲",
      title: "七進碎盾",
      role: "極速銀槍貫穿 / 碎盾觸發呂布追擊",
      cost: 75,
      color: "#3888db",
      dmg: 21,
      range: 215,
      rate: 2.38,
      crit: 0.14,
      pierce: 3,
      dmgType: "phys",
      skillTag: "⚡ 連攜【碎盾】：極速敲爆護盾瞬間，場上呂布自動遠程補落一記免費追擊戟！",
      desc: "【定位：前鋒極速破盾】攻速全場最快，銀槍直線貫穿 3 敵，連刺同一目標最高疊 +60% 攻速；敲破護盾能直接喚動呂布跨場補刀！",
      branches: {
        A: { name: "百鳥朝鳳槍", desc: "攻速再 +30%、直線貫穿增至 5 敵，瞬間蒸發整排泡澡球護盾。" },
        B: { name: "龍膽穿雲刺", desc: "射程 +22%、對單體連刺附加易傷 +35%，專殺高速敵軍。" }
      }
    },
    zhangfei: {
      id: "zhangfei",
      name: "柴犬・張飛",
      title: "裂地斷療",
      role: "咽喉重擊暈眩 / 80%重度封療",
      cost: 80,
      color: "#d94b2b",
      dmg: 54,
      range: 150,
      rate: 0.80,
      crit: 0.12,
      splash: 86,
      stunChance: 0.36,
      antiHeal: 0.80,
      dmgType: "phys",
      skillTag: "💥 連攜【封療＆卡線】：把怪釘在彎道讓遠程狂打，打破甲敵軍觸發 +25% 碎甲重擊！",
      desc: "【定位：終段咽喉卡線＆封療】赤墨裂地重錘範圍暈眩，附加 80% 重度減療讓醫療針筒兵與魔王完全奶不動，放「💥 咽喉位」效果再 +25%。",
      branches: {
        A: { name: "當陽震天吼", desc: "暈眩機率升至 48% 且延長至 1.0 秒，每 3 擊怒吼震出全範圍隱形刺客。" },
        B: { name: "丈八裂地矛", desc: "重錘半徑 +30%、附加 5 秒高傷流血真傷，期間敵軍受療歸零！" }
      }
    },
    zhuge: {
      id: "zhuge",
      name: "邊牧・諸葛亮",
      title: "臥龍引雷",
      role: "天生反隱 / 掛感電引爆連攜雷",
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
      skillTag: "🌩️ 連攜【感電引雷】：掛上感電標記後，友軍物理攻擊命中會引爆額外⚡引雷炸裂！",
      desc: "【定位：高台／中樞控場＆全隊增傷】全場唯一天生反隱，4 段連鎖天雷無視物防並緩速 34%，還替敵人掛上「感電」讓物理隊友刀刀引爆額外雷傷！",
      branches: {
        A: { name: "九霄狂雷陣", desc: "連鎖增至 6 目標、雷傷 +35%，踩在澡堂滑道直接觸發麻痺定身。" },
        B: { name: "奇門八卦陣", desc: "射程與反隱 +25%，天雷附加「奇門易傷 +30%」全面放大友軍輸出！" }
      }
    },
    lubu: {
      id: "lubu",
      name: "柯基・呂布",
      title: "無雙斬殺",
      role: "孤峰超遠真傷 / 殘血處決＆碎盾追擊",
      cost: 105,
      color: "#b0253f",
      dmg: 96,
      range: 280,
      rate: 0.58,
      crit: 0.28,
      executePct: 0.20,
      dmgType: "true",
      skillTag: "⚔️ 連攜【破盾追擊】：任何友軍敲爆敵方護盾時，呂布自動跨場落戟免費追擊！",
      desc: "【定位：孤峰超遠真傷處決】無視一切物防魔抗、對頭目與特種傷害 +35% 並斬殺殘血！擺在「🔥 孤峰位（無鄰居）」同時享獨行 +30% 攻速與 +35% 暴傷。",
      branches: {
        A: { name: "鬼神連斬", desc: "斬殺門檻拉高至 28%，擊殺後 3.5 秒攻速暴漲 +60%！" },
        B: { name: "方天滅世戟", desc: "暴傷 +60%、畫戟落地爆出猩紅十字衝擊波，碎盾效率翻倍。" }
      }
    },
    liubei: {
      id: "liubei",
      name: "薩摩耶・劉備",
      title: "仁德中樞",
      role: "巨額範圍輔助 / 經濟紅利引擎",
      cost: 70,
      color: "#e09f24",
      dmg: 14,
      range: 225,
      rate: 0.95,
      crit: 0.08,
      auraAtk: 0.30,
      auraSpd: 0.22,
      goldBonus: 4,
      dmgType: "phys",
      skillTag: "✨ 連攜【聚靈光環】：站「✨ 聚靈位」光環擴大 25%，直接替周圍友軍拉出金線 +30%攻/+22%速！",
      desc: "【定位：絕對核心輔助＆經濟引擎】本身幾乎不打輸出，但站在中段「聚靈台」能讓周圍主力犬將火力翻倍，每次擊殺再額外掉肉乾養全隊！",
      branches: {
        A: { name: "仁德盛世", desc: "光環強化至 +45% 攻擊、+32% 攻速、+12% 暴擊！主公灑肉乾冷卻 -25%。" },
        B: { name: "漢室財源", desc: "光環內敵軍陣亡額外掉落 +8 肉乾，波末追加 +30 肉乾軍餉。" }
      }
    }
  };

  const FORGE_ITEMS = [
    { id: "str", name: "💪 剛力鍛煉", max: 5, baseCost: 35, stepCost: 22, desc: "每階攻擊力 +18%" },
    { id: "agi", name: "💨 疾風鍛煉", max: 5, baseCost: 35, stepCost: 22, desc: "每階攻速 +14%" },
    { id: "luk", name: "✨ 破陣鍛煉", max: 5, baseCost: 38, stepCost: 24, desc: "每階暴擊率 +7%、暴傷 +18%" },
    { id: "eye", name: "👁️ 鷹眼鍛煉", max: 4, baseCost: 35, stepCost: 24, desc: "射程 +11%；達 +2 覺醒反隱" }
  ];

  const ENEMIES = {
    slime: {
      id: "slime", name: "泡泡史萊姆", sprite: "enemy_slime",
      hp: 95, speed: 66, gold: 10, dmg: 1, scale: 0.92,
      tag: "人海前排", desc: "成群湧入的沐浴泡，靠關羽月牙刀氣或張飛重錘清場最快。"
    },
    dryer: {
      id: "dryer", name: "憤怒吹風機", sprite: "enemy_dryer",
      hp: 155, speed: 86, gold: 14, dmg: 1, scale: 1.0, magRes: 0.25,
      tag: "高速突進", desc: "移速極快且帶 25% 雷抗，需要諸葛亮緩速或張飛卡線震暈。"
    },
    clipper: {
      id: "clipper", name: "機械指甲剪", sprite: "enemy_clipper",
      hp: 315, speed: 50, gold: 20, dmg: 2, armor: 0.48, scale: 1.1,
      tag: "48%高物防", desc: "【反制】48% 物理減傷！務必讓關羽在前段先掛 50% 破甲，或靠諸葛亮天雷／呂布真傷擊穿。"
    },
    shadow: {
      id: "shadow", name: "墨影兵卒", sprite: "enemy_shadow",
      hp: 250, speed: 70, gold: 16, dmg: 1, armor: 0.22, magRes: 0.20, scale: 1.05,
      tag: "雙抗精銳", desc: "雙抗精銳步兵，考驗劉備聚靈光環＋諸葛亮感電引雷的連攜傷害。"
    },
    shield: {
      id: "shield", name: "🛡️ 護盾泡澡球", sprite: "enemy_shield",
      hp: 215, shield: 240, speed: 54, gold: 23, dmg: 2, scale: 1.08, special: "shield",
      tag: "特種・厚盾", desc: "【反制】放趙雲在「⚔️ 破陣位」極速敲爆護盾，還會直接觸發呂布跨場落戟追擊！"
    },
    assassin: {
      id: "assassin", name: "👻 隱形跳蚤刺客", sprite: "enemy_assassin",
      hp: 180, speed: 102, gold: 24, dmg: 2, stealth: true, scale: 0.96, special: "assassin",
      tag: "特種・極速潛行", desc: "【反制】把諸葛亮放高台或聚靈台照出（鄰位友軍亦共享反隱！），或點鷹眼 +2。"
    },
    medic: {
      id: "medic", name: "💉 醫療針筒兵", sprite: "enemy_medic",
      hp: 225, speed: 56, gold: 25, dmg: 2, healer: true, scale: 1.06, special: "medic",
      tag: "特種・群體強奶", desc: "【反制】張飛坐鎮咽喉掛 80%～100% 封療，搭配孤峰呂布【專切特種】點殺！"
    },
    boss_dryer: {
      id: "boss_dryer", name: "🔥 吹水機校尉（第5波頭目）", sprite: "enemy_dryer",
      hp: 2050, shield: 820, speed: 46, gold: 135, dmg: 5, boss: true, scale: 1.65,
      tag: "五關守將", desc: "50% 血量進入狂暴加速並再生小盾！前段破盾＋中段聚靈集火＋灑肉乾爆發收頭。"
    },
    boss_clipper: {
      id: "boss_clipper", name: "⚔️ 剪指甲將軍（第10波頭目）", sprite: "enemy_clipper",
      hp: 4900, shield: 1650, speed: 40, gold: 190, dmg: 7, armor: 0.50, boss: true, scale: 1.75,
      tag: "十關重甲頭目", desc: "50% 超厚物防配 1650 護盾！必須靠關羽破甲＋感電引雷＋呂布真傷才啃得動。"
    },
    boss_vet: {
      id: "boss_vet", name: "👑 終極・墨影魔王（第15波頭目）", sprite: "boss_vet",
      hp: 10200, shield: 3400, speed: 37, gold: 320, dmg: 12, armor: 0.30, magRes: 0.25,
      healer: true, boss: true, scale: 1.9,
      tag: "終極雙抗魔王", desc: "半血紫焰狂暴＋自體強奶＋再生護盾！善用前中後段連攜，魔王走過前線後還能花 20 肉乾把前排調度下來追擊！"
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

  // 兩大關卡：單一清晰長路線 + 9座符文戰術石座（前/中/後分散，絕不能全塞底部！）
  const STAGES = [
    {
      id: "courtyard",
      index: 1,
      name: "第一關・東嶺關竹林古庭",
      shortName: "東嶺關",
      mapSprite: "map_courtyard",
      unlocked: true,
      startGold: 200,
      themeDesc: "單一繞池九曲古道，9 座特色符文石座分佈於前鋒、孤峰、聚靈中樞與咽喉！善用前段破甲破盾、中段聚靈引雷與後段斷後斬殺。",
      mechanicLabel: "✨ 符文石座戰陣：破陣→聚靈→孤峰→咽喉相輔相成",
      mechanicType: "classic",
      path: [
        { x: 400, y: 210 }, { x: 400, y: 315 }, { x: 148, y: 332 },
        { x: 142, y: 668 }, { x: 658, y: 682 }, { x: 656, y: 792 },
        { x: 555, y: 846 }, { x: 400, y: 846 }
      ],
      pads: [
        { id: 0, x: 272, y: 262, rune: "vanguard", tag: "門左破陣位" },
        { id: 1, x: 405, y: 382, rune: "watch",    tag: "池北瞭望台" },
        { id: 2, x: 234, y: 486, rune: "swift",    tag: "池西疾風位" },
        { id: 3, x: 76,  y: 360, rune: "lone",     tag: "西竹孤峰台" },
        { id: 4, x: 238, y: 604, rune: "normal",   tag: "西南彎道樞" },
        { id: 5, x: 400, y: 616, rune: "nexus",    tag: "荷池聚靈台" },
        { id: 6, x: 564, y: 606, rune: "swift",    tag: "池東疾風位" },
        { id: 7, x: 386, y: 746, rune: "normal",   tag: "祭壇北衛位" },
        { id: 8, x: 572, y: 756, rune: "choke",    tag: "東南斷後位" }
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
      themeDesc: "單一穿泡九曲澡堂！敵軍沿石板依序踩過三處泡泡滑道（加速 +40%、受⚡雷傷 +45%），讓諸葛亮站聚靈台引雷、張飛守泡口卡死暴衝敵軍！",
      mechanicLabel: "🫧 泡泡滑道：移速 +40% · ⚡雷傷＆引雷炸裂 +45%",
      mechanicType: "bath",
      path: [
        { x: 400, y: 235 }, { x: 400, y: 348 }, { x: 288, y: 395 },
        { x: 345, y: 442 }, { x: 625, y: 448 }, { x: 632, y: 546 },
        { x: 495, y: 668 }, { x: 338, y: 656 }, { x: 216, y: 762 },
        { x: 276, y: 838 }, { x: 400, y: 846 }
      ],
      pads: [
        { id: 0, x: 282, y: 302, rune: "vanguard", tag: "門左破盾位" },
        { id: 1, x: 495, y: 368, rune: "swift",    tag: "門右疾風位" },
        { id: 2, x: 210, y: 484, rune: "watch",    tag: "西廊瞭望台" },
        { id: 3, x: 374, y: 548, rune: "nexus",    tag: "泉畔聚靈台" },
        { id: 4, x: 548, y: 536, rune: "normal",   tag: "東廊轉角樞" },
        { id: 5, x: 728, y: 448, rune: "lone",     tag: "東竹孤峰台" },
        { id: 6, x: 344, y: 732, rune: "choke",    tag: "泡口斷後位" },
        { id: 7, x: 564, y: 744, rune: "watch",    tag: "東南瞭望台" },
        { id: 8, x: 124, y: 782, rune: "normal",   tag: "西南守壇位" }
      ],
      slipZones: [
        { x: 288, y: 395, r: 54 },
        { x: 495, y: 668, r: 62 },
        { x: 338, y: 656, r: 56 }
      ],
      waves: makeWaves("bathhouse")
    },
    {
      id: "xingyang",
      index: 3,
      name: "第三關・滎陽城長橋關隘",
      shortName: "滎陽城",
      unlocked: false,
      themeDesc: "跨河長橋與高台箭樓陣（籌備中）。",
      mechanicLabel: "🌉 籌備中：新戰場地形"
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

  const BONDS = [
    { id: "taoyuan", name: "桃園三結義", desc: "關羽＋張飛＋劉備同場：全體攻 +14%；鄰位升級金絆：全體攻 +24%、暴擊 +12%，關羽與張飛每 3 擊爆發青龍連攜！" },
    { id: "tigers",  name: "蜀漢虎將",   desc: "關羽／趙雲／張飛任 2 位以上相鄰：攻速 +18%、對護盾傷害 +30%。" },
    { id: "wolong",  name: "臥龍神算",   desc: "諸葛亮與任一友軍相鄰：諸葛亮雷傷 +22%，鄰位友軍攻速 +15% 並共享反隱！" },
    { id: "wushuang",name: "無雙鬼神",   desc: "呂布放孤峰無鄰居時【獨行無雙】攻速 +30%（疊加孤峰暴傷 +35%）；與劉備相鄰則斬殺線升至 28%。" }
  ];

  return {
    MAP_W, MAP_H, ECON, RUNES, HEROES, FORGE_ITEMS, ENEMIES, STAGES, BONDS,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
