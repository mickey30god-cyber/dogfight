/* =========================================================
   犬關羽：墨影塔防 v7.4 — 主公嘴砲Buff引擎 × 三國宿命創傷Debuff × 武將幽默小特技
   三大陣營 21 位犬武將 × 8 位宿敵踢館名將 × 13 種三國妖獸 × 3營5階犬兵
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
    heroRespawnTime: 7.5, // 被宿敵武將擊倒後的負傷休戰時間（君主治療可大幅縮短至 ~3 秒！）
    maxLevel: 10,
    maxMetaLv: 30,
    dupHeroCostStep: 0.65,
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
    adjDist: 195,
    moveCostBattle: 15,
    autoWaveDelay: 1.8,
    maxCombatHeroesB: 6,
    baseSoldierPairsB: 3,
    heroUnlockMight: [22, 54, 92, 138, 192, 255],
    initModeASlots: 3,
    maxModeASlots: 7,
    modeASlotCosts: [0, 0, 0, 110, 175, 250, 340],
    fireOilCost: 65,
    fireOilCd: 14,
    orderChargeCd: 16,
    orderVolleyCd: 16,
    orderGuardCd: 14
  };

  const EXP_TABLE = [0, 80, 175, 305, 470, 680, 940, 1260, 1650, 2150, 999999];

  // =========================================================
  // 圖片分類路徑對應表（優先讀 assets/heroes/...，找不到自動退回根目錄！）
  // =========================================================
  const SPRITE_PATHS = {
    // 蜀漢 7 將（初階 ＋ 封頂神化）
    liubei: "assets/heroes/shu/liubei",         liubei_max: "assets/heroes/shu/liubei_max",
    guanyu: "assets/heroes/shu/guanyu",         guanyu_max: "assets/heroes/shu/guanyu_max",
    zhangfei: "assets/heroes/shu/zhangfei",     zhangfei_max: "assets/heroes/shu/zhangfei_max",
    zhaoyun: "assets/heroes/shu/zhaoyun",       zhaoyun_max: "assets/heroes/shu/zhaoyun_max",
    machao: "assets/heroes/shu/machao",         machao_max: "assets/heroes/shu/machao_max",
    huangzhong: "assets/heroes/shu/huangzhong", huangzhong_max: "assets/heroes/shu/huangzhong_max",
    zhuge: "assets/heroes/shu/zhuge",           zhuge_max: "assets/heroes/shu/zhuge_max",
    // 曹魏 7 將（初階 ＋ 封頂神化）
    caocao: "assets/heroes/wei/caocao",         caocao_max: "assets/heroes/wei/caocao_max",
    dianwei: "assets/heroes/wei/dianwei",       dianwei_max: "assets/heroes/wei/dianwei_max",
    xuchu: "assets/heroes/wei/xuchu",           xuchu_max: "assets/heroes/wei/xuchu_max",
    xiahoudun: "assets/heroes/wei/xiahoudun",   xiahoudun_max: "assets/heroes/wei/xiahoudun_max",
    zhangliao: "assets/heroes/wei/zhangliao",   zhangliao_max: "assets/heroes/wei/zhangliao_max",
    simayi: "assets/heroes/wei/simayi",         simayi_max: "assets/heroes/wei/simayi_max",
    guojia: "assets/heroes/wei/guojia",         guojia_max: "assets/heroes/wei/guojia_max",
    // 東吳 7 將（初階 ＋ 封頂神化）
    sunquan: "assets/heroes/wu/sunquan",               sunquan_max: "assets/heroes/wu/sunquan_max",
    zhouyu: "assets/heroes/wu/zhouyu",                 zhouyu_max: "assets/heroes/wu/zhouyu_max",
    luxun: "assets/heroes/wu/luxun",                   luxun_max: "assets/heroes/wu/luxun_max",
    lumeng: "assets/heroes/wu/lumeng",                 lumeng_max: "assets/heroes/wu/lumeng_max",
    ganning: "assets/heroes/wu/ganning",               ganning_max: "assets/heroes/wu/ganning_max",
    taishici: "assets/heroes/wu/taishici",             taishici_max: "assets/heroes/wu/taishici_max",
    sunshangxiang: "assets/heroes/wu/sunshangxiang",   sunshangxiang_max: "assets/heroes/wu/sunshangxiang_max",
    // 中立宿敵 & 三營 1/3/5 階犬兵
    lubu: "assets/heroes/neutral/lubu",                lubu_max: "assets/heroes/neutral/lubu_max",
    soldier_shield: "assets/heroes/neutral/soldier_shield",
    soldier_shield_t3: "assets/heroes/neutral/soldier_shield_t3",
    soldier_shield_t5: "assets/heroes/neutral/soldier_shield_t5",
    soldier_spear: "assets/heroes/neutral/soldier_spear",
    soldier_spear_t3: "assets/heroes/neutral/soldier_spear_t3",
    soldier_spear_t5: "assets/heroes/neutral/soldier_spear_t5",
    soldier_archer: "assets/heroes/neutral/soldier_archer",
    soldier_archer_t3: "assets/heroes/neutral/soldier_archer_t3",
    soldier_archer_t5: "assets/heroes/neutral/soldier_archer_t5",
    // 三大魔王覺醒型態
    boss_bear_max: "assets/enemies/boss_bear_max",
    boss_tiger_max: "assets/enemies/boss_tiger_max",
    boss_dragon_max: "assets/enemies/boss_dragon_max",
    // 模式 B 三國專屬角鬥場底圖
    arena_peach: "assets/maps/arena_peach",
    arena_guandu: "assets/maps/arena_guandu",
    arena_redcliff: "assets/maps/arena_redcliff",
    // 場景物件：君主帥座・祭壇・戰鼓・搞笑事件
    chair_shu: "assets/props/chair_shu",
    chair_wei: "assets/props/chair_wei",
    chair_wu: "assets/props/chair_wu",
    prop_altar: "assets/props/prop_altar",
    prop_drum: "assets/props/prop_drum",
    event_delivery: "assets/props/event_delivery",
    event_bone: "assets/props/event_bone",
    event_dryer: "assets/props/event_dryer",
    event_camera: "assets/props/event_camera",
    // 無雙大招水墨圖騰
    vfx_dragon: "assets/vfx/vfx_dragon",
    vfx_bagua: "assets/vfx/vfx_bagua",
    vfx_phoenix: "assets/vfx/vfx_phoenix",
    vfx_asura: "assets/vfx/vfx_asura",
    // 神兵武器・坐騎・兵法・貨幣材料（28件）
    wpn_guandao: "assets/items/wpn_guandao",
    wpn_halberd: "assets/items/wpn_halberd",
    wpn_zhugefan: "assets/items/wpn_zhugefan",
    wpn_zhouyufan: "assets/items/wpn_zhouyufan",
    wpn_serpentspear: "assets/items/wpn_serpentspear",
    wpn_frostslips: "assets/items/wpn_frostslips",
    wpn_dragonbow: "assets/items/wpn_dragonbow",
    wpn_jadeseal: "assets/items/wpn_jadeseal",
    wpn_silverspear: "assets/items/wpn_silverspear",
    wpn_cleaver: "assets/items/wpn_cleaver",
    mount_chitu: "assets/items/mount_chitu",
    mount_jueying: "assets/items/mount_jueying",
    mount_dilu: "assets/items/mount_dilu",
    mount_feidian: "assets/items/mount_feidian",
    mount_xiliang: "assets/items/mount_xiliang",
    mount_wuzhui: "assets/items/mount_wuzhui",
    book_bagua: "assets/items/book_bagua",
    book_suntzu: "assets/items/book_suntzu",
    book_taiping: "assets/items/book_taiping",
    book_firecamp: "assets/items/book_firecamp",
    book_wolfgaze: "assets/items/book_wolfgaze",
    book_mengde: "assets/items/book_mengde",
    book_brocadesail: "assets/items/book_brocadesail",
    book_vanguard: "assets/items/book_vanguard",
    mat_coin: "assets/items/mat_coin",
    mat_meat: "assets/items/mat_meat",
    mat_shard: "assets/items/mat_shard",
    mat_iron: "assets/items/mat_iron"
  };

  // =========================================================
  // 魏・蜀・吳 三大陣營定義
  // =========================================================
  const FACTIONS = {
    shu: {
      id: "shu", name: "蜀漢", shortName: "蜀", badge: "🟢 蜀漢",
      color: "#22a86e", accent: "#6df0b4",
      theme: "仁義連攜・五虎破陣",
      desc: "五虎封神合擊・劉備純輔回血・諸葛引雷控場",
      monarch: "liubei", arenaMap: "arena_peach", chairSprite: "chair_shu",
      showcase: ["huangzhong", "zhangfei", "zhuge", "machao", "zhaoyun", "guanyu"],
      heroes: ["liubei", "guanyu", "zhangfei", "zhaoyun", "machao", "huangzhong", "zhuge"]
    },
    wei: {
      id: "wei", name: "曹魏", shortName: "魏", badge: "🔵 曹魏",
      color: "#3b7dd8", accent: "#88c2ff",
      theme: "霸道壓制・冰霜處決",
      desc: "敵負面疊傷・曹操純輔護盾・司馬狼顧真傷",
      monarch: "caocao", arenaMap: "arena_guandu", chairSprite: "chair_wei",
      showcase: ["xuchu", "dianwei", "guojia", "zhangliao", "simayi", "caocao"],
      heroes: ["caocao", "dianwei", "xuchu", "xiahoudun", "zhangliao", "simayi", "guojia"]
    },
    wu: {
      id: "wu", name: "東吳", shortName: "吳", badge: "🔴 東吳",
      color: "#d63e34", accent: "#ff8c75",
      theme: "赤壁火攻・連環引爆",
      desc: "傳火連環炸屏・孫權純輔生財・三都督火海",
      monarch: "sunquan", arenaMap: "arena_redcliff", chairSprite: "chair_wu",
      showcase: ["taishici", "ganning", "lumeng", "sunshangxiang", "luxun", "zhouyu"],
      heroes: ["sunquan", "zhouyu", "luxun", "lumeng", "ganning", "taishici", "sunshangxiang"]
    }
  };

  const RELICS = [
    { id: "r_thunder", icon: "⚡", name: "雷霆萬鈞", stat: "感電引雷／燃燒／詛咒爆發傷害 +60%" },
    { id: "r_meat",    icon: "🍖", name: "豐收獵場", stat: "本局鮮肉掉落量 +50%（帶回局外養角）" },
    { id: "r_rage",    icon: "🔥", name: "怒氣狂潮", stat: "全軍無雙充能速度 +45%" },
    { id: "r_exp",     icon: "📈", name: "武聖特訓", stat: "全軍經驗獲取 +50%" },
    { id: "r_rich",    icon: "💰", name: "軍餉充盈", stat: "波末利息上限升至 95・立獲 💰110" },
    { id: "r_shred",   icon: "💥", name: "破甲風暴", stat: "對破甲／護盾／燃燒／冰緩敵傷 +30%" },
    { id: "r_drum",    icon: "🥁", name: "戰鼓連鳴", stat: "擂鼓冷卻 -35%・持續 +2.5 秒" },
    { id: "r_swiftmv", icon: "🔄", name: "疾行軍令", stat: "戰中移防免費・全軍移速 +25%" },
    { id: "r_crit",    icon: "👑", name: "無雙暴走", stat: "全軍暴擊率 +12%・暴擊傷害 +35%" },
    { id: "r_medic",   icon: "💚", name: "仁心妙手", stat: "君主治療與護盾 +45%・全軍血量 +30%" }
  ];

  // =========================================================
  // 🗡️ v5.1 神兵坐騎兵法裝備系統（原小技能全面移入裝備特技！3格配裝・重複自動升星 ★1~★5）
  // =========================================================
  const EQUIP_SLOTS = [
    { id: "weapon", name: "神兵武器", icon: "🗡️" },
    { id: "mount",  name: "戰場坐騎", icon: "🐎" },
    { id: "book",   name: "兵法秘笈", icon: "📜" }
  ];

  const EQUIPMENTS = {
    // -------------------- 🗡️ 武器類（10件） --------------------
    eq_w_dragonwave: {
      id: "eq_w_dragonwave", reqClass: "melee", reqStat: { key: "str", val: 80 }, sigHero: ["guanyu"], img: "wpn_guandao", slot: "weapon", rarity: "legend", icon: "🐉",
      name: "青龍真焰刀", stats: { dmgPct: 0.26 },
      fx: "dragon_wave", fxName: "青龍刀浪",
      desc: "每3擊斬出220px貫穿翡翠真傷刀浪＋雙破甲"
    },
    eq_w_halberd: {
      id: "eq_w_halberd", reqClass: "melee", reqStat: { key: "str", val: 86 }, sigHero: ["lubu"], img: "wpn_halberd", slot: "weapon", rarity: "legend", icon: "👹",
      name: "方天鬼神戟", stats: { dmgPct: 0.36, crit: 0.15 },
      fx: "execute_22", fxName: "鬼神斬殺",
      desc: "小怪血<22%直接斬殺（王/宿敵<10%直斬！）"
    },
    eq_w_feather: {
      id: "eq_w_feather", reqClass: "mage", reqStat: { key: "int", val: 82 }, sigHero: ["zhuge"], img: "wpn_zhugefan", slot: "weapon", rarity: "legend", icon: "⚡",
      name: "諸葛天雷扇", stats: { dmgPct: 0.24, rangePct: 0.15 },
      fx: "starfall", fxName: "星落天劫",
      desc: "永久👁️反隱・每3擊喚2道星隕真雷轟最高血敵"
    },
    eq_w_firefan: {
      id: "eq_w_firefan", reqClass: "mage", reqStat: { key: "int", val: 80 }, sigHero: ["zhouyu", "luxun"], img: "wpn_zhouyufan", slot: "weapon", rarity: "legend", icon: "🔥",
      name: "赤壁烈焰扇", stats: { dmgPct: 0.24 },
      fx: "fire_spread", fxName: "赤壁傳火",
      desc: "命中點燃敵軍並傳火・燃燒敵死後原地烈焰爆炸"
    },
    eq_w_serpent: {
      id: "eq_w_serpent", reqClass: "melee", reqStat: { key: "str", val: 82 }, sigHero: ["zhangfei", "xuchu"], img: "wpn_serpentspear", slot: "weapon", rarity: "epic", icon: "🌋",
      name: "丈八赤焰矛", stats: { dmgPct: 0.22 },
      fx: "lava_zone", fxName: "裂地岩漿",
      desc: "命中留3.5s灼熱岩漿真傷區＋100%封療反噬"
    },
    eq_w_frost: {
      id: "eq_w_frost", reqClass: "mage", reqStat: { key: "int", val: 78 }, sigHero: ["guojia", "simayi"], img: "wpn_frostslips", slot: "weapon", rarity: "epic", icon: "❄️",
      name: "寒冰鬼才簡", stats: { dmgPct: 0.18, ratePct: 0.10 },
      fx: "frost_zone", fxName: "極寒領域",
      desc: "命中留4s寒冰領域（緩48%＋易傷30%・每3擊凍結）"
    },
    eq_w_pierce: {
      id: "eq_w_pierce", reqClass: "ranged", reqStat: { key: "str", val: 74 }, sigHero: ["huangzhong", "taishici", "sunshangxiang"], img: "wpn_dragonbow", slot: "weapon", rarity: "epic", icon: "🏹",
      name: "養由基神弓", stats: { dmgPct: 0.20, rangePct: 0.22 },
      fx: "armor_pen_air", fxName: "穿楊破甲",
      desc: "無視48%物防・對空中與頭目必暴擊"
    },
    eq_w_jade: {
      id: "eq_w_jade", reqClass: "monarch", reqStat: { key: "ldr", val: 80 }, sigHero: ["liubei", "caocao", "sunquan"], img: "wpn_jadeseal", slot: "weapon", rarity: "epic", icon: "💚",
      name: "仁德翡翠玉璽", stats: { healPct: 0.50, hpPct: 0.20 },
      fx: "monarch_double", fxName: "仁心妙手",
      desc: "君主神裝：單次多奶1名友軍・急救復活加速2倍"
    },
    eq_w_shred: {
      id: "eq_w_shred", reqClass: "melee", reqStat: { key: "str", val: 74 }, sigHero: ["zhaoyun", "machao", "zhangliao", "lumeng"], img: "wpn_silverspear", slot: "weapon", rarity: "rare", icon: "💎",
      name: "亮銀碎甲槍", stats: { dmgPct: 0.16, ratePct: 0.10 },
      fx: "shield_shred", fxName: "碎盾回怒",
      desc: "碎盾傷害+110%・擊碎護盾立即回復25%怒氣"
    },
    eq_w_blood: {
      id: "eq_w_blood", reqClass: "melee", reqStat: { key: "str", val: 74 }, sigHero: ["ganning", "dianwei", "xiahoudun"], img: "wpn_cleaver", slot: "weapon", rarity: "rare", icon: "🩸",
      name: "嗜血大砍刀", stats: { dmgPct: 0.18 },
      fx: "bleed_frenzy", fxName: "流血狂怒",
      desc: "命中附4.5s流血真傷・暴擊攻速飆升+35%"
    },

    // -------------------- 🐎 坐騎類（6件） --------------------
    eq_m_chitu: {
      id: "eq_m_chitu", img: "mount_chitu", slot: "mount", rarity: "legend", icon: "🐎",
      name: "赤兔神駒", stats: { ratePct: 0.24, crit: 0.10 },
      fx: "kill_reset", fxName: "單刀連斬",
      desc: "擊殺敵軍立即重置55%攻擊冷卻！收割神駒"
    },
    eq_m_jueying: {
      id: "eq_m_jueying", img: "mount_jueying", slot: "mount", rarity: "epic", icon: "⚡",
      name: "絕影快馬", stats: { ratePct: 0.18, ragePct: 0.35 },
      fx: "double_strike", fxName: "雙龍疾擊",
      desc: "30%機率瞬發額外追擊一次（80%傷害）"
    },
    eq_m_dilu: {
      id: "eq_m_dilu", img: "mount_dilu", slot: "mount", rarity: "epic", icon: "🐴",
      name: "的盧寶馬", stats: { hpPct: 0.32, dmgRed: 0.12 },
      fx: "rival_counter", fxName: "死士反劈",
      desc: "受宿敵攻擊反劈280%真傷・護盾厚度+35%"
    },
    eq_m_zhuafeng: {
      id: "eq_m_zhuafeng", img: "mount_feidian", slot: "mount", rarity: "rare", icon: "🌊",
      name: "爪黃飛電", stats: { dmgPct: 0.14, ratePct: 0.10 },
      fx: "water_kb", fxName: "激流擊退",
      desc: "每3擊激流漩渦擊退敵軍38px並緩速42%"
    },
    eq_m_ironhorse: {
      id: "eq_m_ironhorse", reqClass: "any", reqStat: { key: "str", val: 72 }, img: "mount_xiliang", slot: "mount", rarity: "rare", icon: "🛡️",
      name: "西涼鐵騎", stats: { hpPct: 0.22, dmgPct: 0.12 },
      fx: "stun_break", fxName: "鐵騎震暈",
      desc: "26%機率震暈敵軍0.8s並附65%破甲"
    },
    eq_m_warhorse: {
      id: "eq_m_warhorse", img: "mount_wuzhui", slot: "mount", rarity: "common", icon: "🐴",
      name: "烏騅戰馬", stats: { dmgPct: 0.10, ratePct: 0.08, hpPct: 0.12 },
      fx: "steady_charge", fxName: "穩健奔襲",
      desc: "每4擊對周圍敵人造成一次60%衝鋒餘震"
    },

    // -------------------- 📜 兵法類（8件） --------------------
    eq_b_bagua: {
      id: "eq_b_bagua", img: "book_bagua", slot: "book", rarity: "legend", icon: "☯️",
      name: "八卦陣圖", stats: { dmgPct: 0.18, rangePct: 0.16 },
      fx: "bagua_zone", fxName: "八卦困龍",
      desc: "永久👁️反隱・命中布下八卦陣（緩42%＋易傷32%）"
    },
    eq_b_sunzi: {
      id: "eq_b_sunzi", img: "book_suntzu", slot: "book", rarity: "legend", icon: "📜",
      name: "孫子兵法", stats: { dmgPct: 0.20, critMult: 0.45, ragePct: 0.40 },
      fx: "auto_rage", fxName: "兵聖蓄勢",
      desc: "戰中每4秒自動額外回復12%無雙怒氣！"
    },
    eq_b_taiping: {
      id: "eq_b_taiping", img: "book_taiping", slot: "book", rarity: "epic", icon: "✨",
      name: "太平要術", stats: { healPct: 0.40, hpPct: 0.25 },
      fx: "global_aura", fxName: "皇威全圖",
      desc: "君主光環與治療覆蓋全圖！每4秒全軍+10%怒"
    },
    eq_b_firebook: {
      id: "eq_b_firebook", img: "book_firecamp", slot: "book", rarity: "epic", icon: "💥",
      name: "連營火攻策", stats: { dmgPct: 0.18 },
      fx: "fire_detonate", fxName: "火燒連營",
      desc: "攻擊著火敵人直接觸發範圍真傷大爆炸！"
    },
    eq_b_shadow: {
      id: "eq_b_shadow", img: "book_wolfgaze", slot: "book", rarity: "epic", icon: "🌑",
      name: "狼顧密卷", stats: { dmgPct: 0.18 },
      fx: "shadow_curse", fxName: "狼顧詛咒",
      desc: "命中掛暗影詛咒持續真傷・敵亡自動傳染2名"
    },
    eq_b_mengde: {
      id: "eq_b_mengde", img: "book_mengde", slot: "book", rarity: "epic", icon: "📘",
      name: "孟德新書", stats: { dmgPct: 0.16, crit: 0.12 },
      fx: "debuff_amp", fxName: "乘勝追擊",
      desc: "對緩速/破甲/暈眩/燃燒/詛咒敵傷+42%"
    },
    eq_b_jinfan: {
      id: "eq_b_jinfan", img: "book_brocadesail", slot: "book", rarity: "rare", icon: "💰",
      name: "錦帆劫營策", stats: { ratePct: 0.10, crit: 0.08 },
      fx: "kill_gold", fxName: "劫營生財",
      desc: "擊殺敵軍額外劫取 +💰2 銅錢（波末+💰35）"
    },
    eq_b_iron: {
      id: "eq_b_iron", img: "book_vanguard", slot: "book", rarity: "common", icon: "🛡️",
      name: "陷陣兵書", stats: { hpPct: 0.20, dmgRed: 0.10 },
      fx: "anti_heal", fxName: "陷陣封療",
      desc: "攻擊附帶85%封療4.5秒・剋制回血妖道"
    }
  };

  function getEquipDef(id) { return EQUIPMENTS[id] || null; }

  // =========================================================
  // 💪🧠👑 v7.1 武將基礎三維屬性（武力/智力/統帥・隨練武堂等級提升，決定能否扛動重神兵！）
  // =========================================================
  const HERO_ATTRS = {
    // 蜀漢
    liubei:        { cls: "monarch", str: 58, int: 74, ldr: 82 },
    guanyu:        { cls: "melee",   str: 84, int: 68, ldr: 78 },
    zhangfei:      { cls: "melee",   str: 86, int: 46, ldr: 68 },
    zhaoyun:       { cls: "melee",   str: 76, int: 70, ldr: 76 },
    machao:        { cls: "melee",   str: 80, int: 54, ldr: 70 },
    huangzhong:    { cls: "ranged",  str: 78, int: 60, ldr: 68 },
    zhuge:         { cls: "mage",    str: 44, int: 86, ldr: 80 },
    // 曹魏
    caocao:        { cls: "monarch", str: 66, int: 80, ldr: 84 },
    dianwei:       { cls: "melee",   str: 86, int: 44, ldr: 62 },
    xuchu:         { cls: "melee",   str: 85, int: 45, ldr: 64 },
    xiahoudun:     { cls: "melee",   str: 80, int: 60, ldr: 74 },
    zhangliao:     { cls: "melee",   str: 77, int: 70, ldr: 78 },
    simayi:        { cls: "mage",    str: 52, int: 85, ldr: 80 },
    guojia:        { cls: "mage",    str: 42, int: 84, ldr: 70 },
    // 東吳
    sunquan:       { cls: "monarch", str: 62, int: 76, ldr: 82 },
    zhouyu:        { cls: "mage",    str: 62, int: 84, ldr: 80 },
    luxun:         { cls: "mage",    str: 64, int: 82, ldr: 78 },
    lumeng:        { cls: "melee",   str: 74, int: 76, ldr: 76 },
    ganning:       { cls: "melee",   str: 78, int: 58, ldr: 68 },
    taishici:      { cls: "ranged",  str: 78, int: 62, ldr: 70 },
    sunshangxiang: { cls: "ranged",  str: 72, int: 66, ldr: 68 }
  };

  const CLASS_LABELS = { melee: "近戰猛將", ranged: "遠程神射", mage: "軍師法系", monarch: "純輔君主", any: "全職業" };
  const STAT_LABELS = { str: "💪武力", int: "🧠智力", ldr: "👑統帥" };

  function getHeroAttrsAt(heroId, metaLv) {
    const b = HERO_ATTRS[heroId] || { cls: "melee", str: 70, int: 70, ldr: 70 };
    const lvAdd = Math.max(0, (metaLv || 1) - 1);
    const prim = b.cls === "mage" ? "int" : (b.cls === "monarch" ? "ldr" : "str");
    return {
      cls: b.cls,
      str: b.str + lvAdd * (prim === "str" ? 2 : 1),
      int: b.int + lvAdd * (prim === "int" ? 2 : 1),
      ldr: b.ldr + lvAdd * (prim === "ldr" ? 2 : 1)
    };
  }

  function evalEquipForHero(eqDef, heroId, metaLv) {
    if (!eqDef) return { allowed: false, reason: "無效裝備", isOverweight: false, statMul: 0, spdPenalty: 0, isSig: false, fxActive: false, reqText: "" };
    const attrs = getHeroAttrsAt(heroId, metaLv);
    const reqCls = eqDef.reqClass || "any";
    const allowed = (reqCls === "any" || reqCls === attrs.cls);
    const reason = allowed ? "" : `限${CLASS_LABELS[reqCls] || reqCls}`;

    let isOverweight = false, reqText = "";
    if (eqDef.reqStat && eqDef.reqStat.key) {
      const k = eqDef.reqStat.key, need = eqDef.reqStat.val;
      const cur = attrs[k] || 0;
      reqText = `需${STAT_LABELS[k]}${need}`;
      if (cur < need) isOverweight = true;
    }

    const hasSigList = Array.isArray(eqDef.sigHero) && eqDef.sigHero.length > 0;
    const isSig = hasSigList ? eqDef.sigHero.includes(heroId) : true;
    // 武器設有本命武將時：僅本命武將（且未過重）才觸發專屬神技，其他人只加白字屬性！坐騎與兵法全將通用
    const fxActive = allowed && !isOverweight && (eqDef.slot !== "weapon" || !hasSigList || isSig);
    const statMul = !allowed ? 0 : (isOverweight ? 0.50 : 1.0);
    const spdPenalty = (allowed && isOverweight) ? 0.15 : 0;

    return { allowed, reason, isOverweight, statMul, spdPenalty, isSig, hasSigList, fxActive, reqText, attrs };
  }

  function getEquipStarMul(star) { return 1 + (Math.max(1, star || 1) - 1) * 0.25; }
  function getEquipImgUrl(eqOrId) { const e = typeof eqOrId === "string" ? EQUIPMENTS[eqOrId] : eqOrId; return (e && e.img && SPRITE_PATHS[e.img]) ? (SPRITE_PATHS[e.img] + ".png?img=700") : ""; }

  // 三大三國犬兵營（模式 B 專用）
  const SOLDIERS = {
    soldier_shield: {
      id: "soldier_shield", name: "重盾犬兵", shortName: "重盾營",
      row: "front", rowLabel: "前排鐵盾", sprite: "soldier_shield",
      cost: 45, pairCost: 45, color: "#c9963a", dmgType: "phys",
      maxHp: 560, dmgRed: 0.50, thorns: 0.26,
      dmg: 8, range: 120, meleeReach: 56, rate: 0.54, crit: 0.05, splash: 74, maxTargets: 5, block: 6,
      moveSpeed: 174, idealDist: 42, retreatDist: 0,
      tag: "🛡️ 鐵壁扛傷・嘲諷拉怪",
      commanderHint: "跟隨前排猛將扛線",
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
      cost: 50, pairCost: 50, color: "#d65a3a", dmgType: "phys",
      maxHp: 185, dmgRed: 0.15, thorns: 0,
      dmg: 40, range: 168, meleeReach: 145, rate: 1.02, crit: 0.18, pierce: 2, block: 1,
      moveSpeed: 178, idealDist: 105, retreatDist: 65,
      tag: "⚔️ 高攻脆皮・貫穿破盾",
      commanderHint: "跟隨中排突擊武將",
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
      cost: 50, pairCost: 50, color: "#3b92c9", dmgType: "phys",
      maxHp: 72, dmgRed: 0.00, thorns: 0,
      dmg: 45, range: 475, meleeReach: 450, rate: 0.96, crit: 0.25, multiShot: 1, block: 0,
      moveSpeed: 198, idealDist: 380, retreatDist: 255,
      tag: "🏹 遠距玻璃砲・防空反隱",
      commanderHint: "跟隨遠程軍師齊射",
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
  // 魏・蜀・吳 三大陣營 21 位犬武將（三位君主為【純輔助・絕不攻擊】！）
  // =========================================================
  const HEROES = {
    // -------------------- 🟢 蜀漢 7 將 --------------------
    liubei: {
      id: "liubei", faction: "shu", isSupport: true,
      name: "劉備", fullName: "薩摩耶・劉備",
      row: "back", rowLabel: "💚 純輔助君主", sprite: "liubei",
      maxHp: 960, dmgRed: 0.28, moveSpeed: 150, idealDist: 230, retreatDist: 145,
      tag: "💚 純輔不攻・仁德回血護盾光環",
      tdTag: "💚 純輔助｜專職光環＋治療護盾＋速拉負傷隊友",
      commanderBuff: "純輔助君主：不攻擊，提供仁德光環＋持續回血護盾＋急拉負傷隊友",
      ult: { name: "仁德天降", stat: "[全軍急救] 全員滿血＋拉起負傷・攻+40%・+💰55" },
      ults: {
        A: { name: "仁德天降", stat: "[🌊清兵技] 全員滿血＋拉起負傷・攻+40%・+💰55" },
        B: { name: "漢帝討逆令", stat: "[👑打王技] 全軍厚盾＋攻+55%速+30%・補40%怒" }
      },
      cost: 100, color: "#e09f24", block: 0,
      dmg: 0, healAmt: 165, shieldAmt: 130, range: 295, rate: 0.46, crit: 0, auraAtk: 0.24, auraSpd: 0.16, goldBonus: 1, dmgType: "support",
      skills: {
        3: { A: { name: "仁德盛世", stat: "光環+40%攻/26%速・單次奶2友軍" }, B: { name: "漢室財庫", stat: "光環殺敵+💰2・波末發放+💰55" } },
        6: { A: { name: "桃園戰鼓", stat: "光環暴+16%・怒氣充能+35%" },       B: { name: "仁心妙手", stat: "奶量護盾+60%・急救復活加速2倍" } },
        9: { A: { name: "昭烈皇威", stat: "光環覆蓋全圖！攻+48%速+32%" },     B: { name: "萬民歸心", stat: "每4秒注全圖+12%怒・經驗+60%" } }
      }
    },
    guanyu: {
      id: "guanyu", faction: "shu",
      name: "關羽", fullName: "灰貴賓・關羽",
      row: "front", rowLabel: "🐯 五虎・破陣", sprite: "guanyu",
      maxHp: 1450, dmgRed: 0.45, moveSpeed: 156, idealDist: 52, retreatDist: 0,
      tag: "🐉 武聖雙破・每3擊青龍刀氣", tdTag: "🐉 橫掃雙破甲・每3擊青龍刀氣",
      commanderBuff: "率領🛡️重盾營：血+30%・攻+30%・阻擋+1",
      ult: { name: "青龍偃月破", stat: "[衝陣清場] 殺入敵群 460%真傷・雙破" },
      ults: {
        A: { name: "青龍偃月破", stat: "[🌊清兵技] 殺入敵群 460%真傷・雙破" },
        B: { name: "單騎武聖斬", stat: "[👑打王技] 飛斬頭目 1050%真傷・暈1.8s" }
      },
      cost: 110, color: "#22a86e", block: 6,
      dmg: 58, range: 205, rate: 0.63, crit: 0.20, splash: 92, maxTargets: 6, armorBreak: 0.60, magBreak: 0.35, dmgType: "phys",
      skills: {
        3: { A: { name: "溫酒斬華雄", stat: "對>70%血敵必2.4倍暴斬" },         B: { name: "刮骨破堅",   stat: "雙破75%/50%・敵易傷+20%" } },
        6: { A: { name: "青龍真焰波", stat: "青龍改真傷＋射出貫穿刀浪" },       B: { name: "水淹七軍",   stat: "刀氣激流緩45%並擊退敵軍" } },
        9: { A: { name: "單刀赴會",   stat: "擊殺敵人立即重置60%攻速CD" },      B: { name: "武聖降臨",   stat: "每2擊大刀氣・掃中強制破隱" } }
      }
    },
    zhangfei: {
      id: "zhangfei", faction: "shu",
      name: "張飛", fullName: "柴犬・張飛",
      row: "front", rowLabel: "🐯 五虎・重控", sprite: "zhangfei",
      maxHp: 1620, dmgRed: 0.50, moveSpeed: 152, idealDist: 46, retreatDist: 0,
      tag: "💥 震地群暈・封療兼灼地", tdTag: "💥 震地群暈・封療反噬兼裂地火",
      commanderBuff: "率領🛡️重盾營：血+35%・封療60%・暈率+15%",
      ult: { name: "長坂斷橋吼", stat: "[衝陣清場] 躍入敵陣震暈1.8s・破隱封療" },
      ults: {
        A: { name: "長坂斷橋吼", stat: "[🌊清兵技] 躍入敵陣震暈1.8s・破隱封療" },
        B: { name: "萬夫裂地吼", stat: "[👑打王技] 猛砸頭目 700%真傷・封療8s" }
      },
      cost: 110, color: "#d94b2b", block: 7,
      dmg: 46, range: 192, rate: 0.54, crit: 0.12, splash: 92, maxTargets: 6, stunChance: 0.28, antiHeal: 0.80, dmgType: "phys",
      skills: {
        3: { A: { name: "長坂咆哮",   stat: "每4擊全場怒吼擊退+破隱+暈" },      B: { name: "丈八血矛",   stat: "範圍+25%・100%封療並反噬奶量" } },
        6: { A: { name: "赤墨裂地火", stat: "砸出3.5秒灼熱裂地岩漿真傷區" },     B: { name: "當陽重壓",   stat: "緩42%・暈眩敵受全隊傷+30%" } },
        9: { A: { name: "萬夫莫敵",   stat: "打暈緩敵+75%・震暈爆二次餘震" },    B: { name: "酒豪狂怒",   stat: "速+25%・每砸1敵額外回1.5%怒" } }
      }
    },
    zhaoyun: {
      id: "zhaoyun", faction: "shu",
      name: "趙雲", fullName: "黃金獵犬・趙雲",
      row: "mid", rowLabel: "🐯 五虎・銀槍", sprite: "zhaoyun",
      maxHp: 960, dmgRed: 0.28, moveSpeed: 170, idealDist: 132, retreatDist: 76,
      tag: "⚡ 連刺疊速・貫穿專碎厚盾", tdTag: "⚡ 連刺疊速・貫穿專碎厚盾",
      commanderBuff: "率領⚔️長槍營：攻速+25%・破盾+50%・貫穿+1",
      ult: { name: "七進七出", stat: "[衝陣清場] 穿梭怪群連刺・5.5秒狂速" },
      ults: {
        A: { name: "七進七出", stat: "[🌊清兵技] 穿梭怪群連刺・5.5秒狂速" },
        B: { name: "龍膽破王槍", stat: "[👑打王技] 衝臉頭目 5 連刺 920%・碎盾" }
      },
      cost: 105, color: "#3888db", block: 2,
      dmg: 42, range: 235, rate: 1.29, crit: 0.18, pierce: 4, dmgType: "phys",
      skills: {
        3: { A: { name: "百鳥朝鳳", stat: "每4擊化出扇形3道銀槍虛影" },         B: { name: "銀槍碎甲", stat: "碎盾+120%・破盾立回25%怒" } },
        6: { A: { name: "七進幻影", stat: "連刺5層喚分身補刺65%傷" },           B: { name: "龍鳴穿雲", stat: "程+16%・易傷+35%・疊速上限16" } },
        9: { A: { name: "雙龍貫日", stat: "35%瞬發二連刺＋附30%雷傷" },         B: { name: "常山神將", stat: "暴率+25%・貫穿距離+40%" } }
      }
    },
    machao: {
      id: "machao", faction: "shu",
      name: "馬超", fullName: "哈士奇・馬超",
      row: "mid", rowLabel: "🐯 五虎・銀騎", sprite: "machao",
      maxHp: 1120, dmgRed: 0.34, moveSpeed: 176, idealDist: 112, retreatDist: 56,
      tag: "🐺 西涼銀槍・狂暴衝鋒破甲擊退", tdTag: "🐺 高爆發銀槍貫穿・附帶擊退與破甲",
      commanderBuff: "率領⚔️長槍營：攻+28%・暴+12%・擊退壓制",
      ult: { name: "西涼鐵騎破", stat: "[衝陣清場] 鐵騎踏破敵群 520%真傷＋大擊退" },
      ults: {
        A: { name: "西涼鐵騎破", stat: "[🌊清兵技] 鐵騎踏破敵群 520%真傷＋大擊退" },
        B: { name: "神威天將槍", stat: "[👑打王技] 鎖王貫穿重擊 980%・破甲85%" }
      },
      cost: 115, color: "#34b89c", block: 3,
      dmg: 92, range: 225, rate: 0.79, crit: 0.24, pierce: 4, armorBreak: 0.50, dmgType: "phys",
      skills: {
        3: { A: { name: "錦馬衝鋒", stat: "每3擊貫穿擊退36px＋破甲70%" },       B: { name: "西涼狂狼", stat: "暴擊時攻速+35%持續3秒" } },
        6: { A: { name: "獅盔威嚇", stat: "被擊退敵緩40%且受暴擊傷+40%" },       B: { name: "銀龍旋風", stat: "貫穿末端爆開85px範圍風暴" } },
        9: { A: { name: "神威貫天", stat: "無視55%物防・對王/宿敵傷+50%" },     B: { name: "涼州疾風", stat: "速+30%・每2擊雙倍衝鋒槍" } }
      }
    },
    huangzhong: {
      id: "huangzhong", faction: "shu",
      name: "黃忠", fullName: "雪納瑞・黃忠",
      row: "back", rowLabel: "🐯 五虎・神射", sprite: "huangzhong",
      maxHp: 460, dmgRed: 0.06, moveSpeed: 174, idealDist: 285, retreatDist: 178,
      tag: "🏹 全圖狙擊・百步穿楊對空必暴", tdTag: "🏹 超遠神射狙擊・對空與殘血必暴",
      commanderBuff: "率領🏹弓弩營：射程+30%・暴擊+18%・對空+45%",
      ult: { name: "百步穿楊箭", stat: "[貫穿狙殺] 射出貫穿全圖金龍巨箭 680%真傷" },
      ults: {
        A: { name: "百步穿楊箭", stat: "[🌊清兵技] 射出貫穿全圖金龍巨箭 680%真傷" },
        B: { name: "定軍斬將矢", stat: "[👑打王技] 狙殺最高血王/宿敵 1150%必暴" }
      },
      cost: 120, color: "#c9972e", block: 0,
      dmg: 124, range: 445, rate: 0.55, crit: 0.30, dmgType: "phys",
      skills: {
        3: { A: { name: "老當益壯", stat: "距離越遠越痛（最高+65%）" },          B: { name: "落雁神箭", stat: "對空必暴＋附2連分裂箭" } },
        6: { A: { name: "穿楊破甲", stat: "箭矢直線貫穿3敵並無視50%防" },        B: { name: "烈火龍矢", stat: "命中爆出85px炎環並附燃燒" } },
        9: { A: { name: "定軍神威", stat: "暴傷+75%・對王與宿敵必暴！" },        B: { name: "五虎箭雨", stat: "每3擊齊發4道追蹤金箭" } }
      }
    },
    zhuge: {
      id: "zhuge", faction: "shu",
      name: "諸葛亮", fullName: "邊牧・諸葛亮",
      row: "back", rowLabel: "👁️ 蜀漢・軍師", sprite: "zhuge",
      maxHp: 450, dmgRed: 0.06, moveSpeed: 174, idealDist: 285, retreatDist: 178,
      tag: "👁️ 永久反隱・連鎖感電天雷", tdTag: "👁️ 永久反隱・連鎖感電八卦引雷陣",
      commanderBuff: "率領🏹弓弩營：射程+25%・永久👁️反隱・附感電",
      ult: { name: "七星落雷陣", stat: "[衝陣清場] 降 10 道天雷・大範圍緩速" },
      ults: {
        A: { name: "七星落雷陣", stat: "[🌊清兵技] 降 10 道天雷・大範圍緩速" },
        B: { name: "八陣天牢雷", stat: "[👑打王技] 鎖王 5 連天雷 850%・易傷50%" }
      },
      cost: 120, color: "#228be6", block: 0,
      dmg: 34, range: 355, rate: 0.64, crit: 0.12, chain: 5, trueSight: true, slow: 0.34, dmgType: "lightning",
      skills: {
        3: { A: { name: "九霄天雷",   stat: "連鎖+3・25%機率追加天罰落雷" },     B: { name: "八卦困龍陣", stat: "程+18%・布下八卦緩40%易傷陣" } },
        6: { A: { name: "東風寒潮",   stat: "緩48%・15%麻痺暈(冰道必暈)" },       B: { name: "連環引雷訣", stat: "引雷+90%且不消感電連環炸！" } },
        9: { A: { name: "星落天劫",   stat: "每3擊喚3道星隕真雷轟最高血敵" },    B: { name: "八陣軍師",   stat: "周圍友軍速+22%・怒氣充能+30%" } }
      }
    },

    // -------------------- 🔵 曹魏 7 將 --------------------
    caocao: {
      id: "caocao", faction: "wei", isSupport: true,
      name: "曹操", fullName: "杜賓・曹操",
      row: "back", rowLabel: "💚 純輔助君主", sprite: "caocao",
      maxHp: 1020, dmgRed: 0.32, moveSpeed: 152, idealDist: 225, retreatDist: 140,
      tag: "💚 純輔不攻・魏武霸道護盾光環",
      tdTag: "💚 純輔助｜專職增攻暴光環＋霸道厚盾＋急救隊友",
      commanderBuff: "純輔助君主：不攻擊，提供魏武光環＋厚實護盾＋治療速拉負傷隊友",
      ult: { name: "魏武揮鞭", stat: "[全軍統帥] 全員套巨盾＋拉起負傷・攻+50%速+35%" },
      ults: {
        A: { name: "魏武揮鞭", stat: "[🌊清兵技] 全員套巨盾＋拉起負傷・攻+50%速+35%" },
        B: { name: "挾天子令", stat: "[👑打王技] 全員回血＋全場敵易傷45%緩50% 7s" }
      },
      cost: 105, color: "#3b6fd8", block: 0,
      dmg: 0, healAmt: 140, shieldAmt: 210, range: 295, rate: 0.46, crit: 0, auraAtk: 0.28, auraSpd: 0.18, dmgType: "support",
      skills: {
        3: { A: { name: "唯才是舉", stat: "光環攻+42%・每殺敵全軍疊速" },        B: { name: "虎符鐵壁", stat: "護盾厚度+75%・急救復活加速2倍" } },
        6: { A: { name: "短歌行",   stat: "光環暴率+18%・暴傷+35%" },            B: { name: "屯田積糧", stat: "波末額外發放+💰60・全軍經驗+35%" } },
        9: { A: { name: "奸雄霸圖", stat: "光環覆蓋全圖！攻+52%速+30%" },        B: { name: "天下歸心", stat: "每4秒為全圖魏軍套盾並+12%怒" } }
      }
    },
    dianwei: {
      id: "dianwei", faction: "wei",
      name: "典韋", fullName: "羅威納・典韋",
      row: "front", rowLabel: "🛡️ 虎衛・狂坦", sprite: "dianwei",
      maxHp: 1750, dmgRed: 0.54, moveSpeed: 150, idealDist: 44, retreatDist: 0,
      tag: "⚔️ 古之惡來・雙鐵戟狂掃反傷", tdTag: "⚔️ 雙鐵戟範圍狂劈・敵越多揮越快",
      commanderBuff: "率領🛡️重盾營：血+40%・反傷+25%・阻擋+2",
      ult: { name: "惡來狂嵐", stat: "[衝陣清場] 躍入敵群雙戟旋風 500%真傷＋破甲" },
      ults: {
        A: { name: "惡來狂嵐", stat: "[🌊清兵技] 躍入敵群雙戟旋風 500%真傷＋破甲" },
        B: { name: "飛戟絕命", stat: "[👑打王技] 飛擲雙鐵戟斬王 980%真傷・流血" }
      },
      cost: 110, color: "#4d648d", block: 7,
      dmg: 52, range: 196, rate: 0.67, crit: 0.16, splash: 95, maxTargets: 6, armorBreak: 0.45, dmgType: "phys",
      skills: {
        3: { A: { name: "浴血奮戰", stat: "周圍每1敵攻速+8%(上限+64%)" },        B: { name: "雙戟破甲", stat: "破甲70%・附5秒流血真傷" } },
        6: { A: { name: "古之惡來", stat: "每3擊飛擲鐵戟額外追擊遠敵" },         B: { name: "死士護主", stat: "減傷+15%・受宿敵打反劈3倍真傷" } },
        9: { A: { name: "魔軀狂舞", stat: "橫掃範圍+35%・擊殺回自身15%血" },     B: { name: "萬戟齊發", stat: "每2擊暴走旋風・對流血敵傷+65%" } }
      }
    },
    xuchu: {
      id: "xuchu", faction: "wei",
      name: "許褚", fullName: "鬥牛犬・許褚",
      row: "front", rowLabel: "🛡️ 虎衛・重錘", sprite: "xuchu",
      maxHp: 1820, dmgRed: 0.52, moveSpeed: 146, idealDist: 46, retreatDist: 0,
      tag: "🔨 虎癡巨錘・高暴震地群暈", tdTag: "🔨 重錘高暴裂地・超高暈眩與封療",
      commanderBuff: "率領🛡️重盾營：血+38%・暴傷+35%・暈率+18%",
      ult: { name: "虎癡崩山砸", stat: "[衝陣清場] 巨錘崩地 480%重傷＋全暈2.0s" },
      ults: {
        A: { name: "虎癡崩山砸", stat: "[🌊清兵技] 巨錘崩地 480%重傷＋全暈2.0s" },
        B: { name: "裸衣決鬥錘", stat: "[👑打王技] 單挑頭目 1020%必暴・暈2.4s" }
      },
      cost: 112, color: "#b5742c", block: 7,
      dmg: 68, range: 190, rate: 0.46, crit: 0.24, splash: 98, maxTargets: 6, stunChance: 0.34, antiHeal: 0.75, dmgType: "phys",
      skills: {
        3: { A: { name: "裸衣狂錘", stat: "攻+35%・暴傷+50%・碎盾+80%" },        B: { name: "震山鐵印", stat: "暈率45%・砸出裂地緩45%區" } },
        6: { A: { name: "虎嘯撼地", stat: "每3擊全範圍衝擊波擊退35px" },         B: { name: "泰山壓頂", stat: "對暈眩敵傷害直接翻倍！" } },
        9: { A: { name: "萬鈞天錘", stat: "暴擊必砸出二次裂地真傷" },             B: { name: "虎癡霸體", stat: "速+30%・對王/宿敵免控且減傷+20%" } }
      }
    },
    xiahoudun: {
      id: "xiahoudun", faction: "wei",
      name: "夏侯惇", fullName: "德牧・夏侯惇",
      row: "mid", rowLabel: "⚔️ 魏將・剛烈", sprite: "xiahoudun",
      maxHp: 1380, dmgRed: 0.38, moveSpeed: 162, idealDist: 92, retreatDist: 0,
      tag: "👁️ 獨眼剛烈・血越少劈越狠", tdTag: "⚔️ 大刀重斬破甲・剛烈必暴收割",
      commanderBuff: "率領⚔️長槍營：攻+30%・無視35%防・破甲",
      ult: { name: "剛烈拔矢斬", stat: "[衝陣清場] 紅黑大刀狂斬 540%真傷＋破甲80%" },
      ults: {
        A: { name: "剛烈拔矢斬", stat: "[🌊清兵技] 紅黑大刀狂斬 540%真傷＋破甲80%" },
        B: { name: "獨眼滅神刀", stat: "[👑打王技] 重劈王/宿敵 1080%真傷・流血" }
      },
      cost: 115, color: "#3d5a80", block: 4,
      dmg: 112, range: 215, rate: 0.61, crit: 0.22, splash: 82, maxTargets: 5, armorBreak: 0.65, dmgType: "phys",
      skills: {
        3: { A: { name: "剛烈反斬", stat: "對負面狀態敵傷+40%且流血" },          B: { name: "拔矢啖睛", stat: "每3擊斬出180%貫穿血刃波" } },
        6: { A: { name: "破軍刀勢", stat: "破甲升至85%・敵易傷+30%" },           B: { name: "狂狼嗜血", stat: "暴率+20%・攻速隨連擊疊加" } },
        9: { A: { name: "大魏先鋒", stat: "普攻改為半真傷・打王/宿敵+65%" },     B: { name: "不屈戰魂", stat: "血低於60%攻+60%速+40%！" } }
      }
    },
    zhangliao: {
      id: "zhangliao", faction: "wei",
      name: "張遼", fullName: "秋田・張遼",
      row: "mid", rowLabel: "⚔️ 魏將・突陣", sprite: "zhangliao",
      maxHp: 1100, dmgRed: 0.30, moveSpeed: 178, idealDist: 122, retreatDist: 62,
      tag: "🐺 逍遙津極速連斬・恐懼逼退", tdTag: "🐺 高速連斬＋威震恐懼逼退敵軍",
      commanderBuff: "率領⚔️長槍營：速+30%・暴+15%・機率恐懼擊退",
      ult: { name: "威震逍遙津", stat: "[衝陣清場] 疾風連斬 500%＋全場恐懼大倒退" },
      ults: {
        A: { name: "威震逍遙津", stat: "[🌊清兵技] 疾風連斬 500%＋全場恐懼大倒退" },
        B: { name: "突陣斬將戟", stat: "[👑打王技] 6連極速突刺頭目 950%・碎盾" }
      },
      cost: 115, color: "#2d6cb4", block: 2,
      dmg: 56, range: 235, rate: 1.20, crit: 0.22, pierce: 4, dmgType: "phys",
      skills: {
        3: { A: { name: "止啼威名", stat: "每4擊威震恐懼擊退42px＋緩40%" },      B: { name: "月牙連突", stat: "貫穿+2・碎盾傷害+110%" } },
        6: { A: { name: "八百破十萬", stat: "每3擊分身3道鉤戟扇形橫掃" },         B: { name: "疾風追影", stat: "擊殺敵軍重置50%冷卻並加速" } },
        9: { A: { name: "逍遙神速", stat: "35%觸發雙重極速斬＋暴傷+55%" },       B: { name: "破膽處決", stat: "對恐懼/緩速敵25%血直接斬殺！" } }
      }
    },
    simayi: {
      id: "simayi", faction: "wei",
      name: "司馬懿", fullName: "阿富汗・司馬懿",
      row: "back", rowLabel: "👁️ 曹魏・冢虎", sprite: "simayi",
      maxHp: 780, dmgRed: 0.20, moveSpeed: 174, idealDist: 285, retreatDist: 178,
      tag: "🌑 永久反隱・狼顧暗影詛咒真傷", tdTag: "🌑 永久反隱・掛暗影詛咒延遲引爆真傷",
      commanderBuff: "率領🏹弓弩營：射程+25%・永久👁️反隱・附暗影詛咒",
      ult: { name: "狼顧天劫陣", stat: "[全場引爆] 引爆全圖暗影詛咒 620%真傷＋易傷" },
      ults: {
        A: { name: "狼顧天劫陣", stat: "[🌊清兵技] 引爆全圖暗影詛咒 620%真傷＋易傷" },
        B: { name: "冢虎噬魂咒", stat: "[👑打王技] 鎖王 5 層深淵真傷咒 1020%" }
      },
      cost: 125, color: "#7642b8", block: 0,
      dmg: 46, range: 355, rate: 0.67, crit: 0.16, chain: 4, trueSight: true, dmgType: "true",
      skills: {
        3: { A: { name: "鬼才狼顧", stat: "詛咒每0.5s跳真傷・敵陣亡傳染" },      B: { name: "深淵封魔", stat: "詛咒附100%封療＋雙抗-35%" } },
        6: { A: { name: "黑影噬心", stat: "對冰緩/破甲敵詛咒傷+85%" },           B: { name: "陰雷天牢", stat: "連鎖+3・每3擊降下暗紫星隕真雷" } },
        9: { A: { name: "晉王天威", stat: "敵低於22%血詛咒直接引爆秒殺！" },     B: { name: "冢虎奪魂", stat: "每爆1詛咒全魏軍回2%怒氣" } }
      }
    },
    guojia: {
      id: "guojia", faction: "wei",
      name: "郭嘉", fullName: "喜樂蒂・郭嘉",
      row: "back", rowLabel: "❄️ 曹魏・鬼才", sprite: "guojia",
      maxHp: 430, dmgRed: 0.05, moveSpeed: 174, idealDist: 285, retreatDist: 178,
      tag: "❄️ 冰霜領域緩速・凍傷全隊增傷", tdTag: "❄️ 範圍寒冰風暴・強緩凍傷兼凍結",
      commanderBuff: "率領🏹弓弩營：附冰緩35%・對緩速敵傷+35%",
      ult: { name: "十勝極寒陣", stat: "[全場冰封] 凍結大範圍敵軍 2.2s＋易傷50%" },
      ults: {
        A: { name: "十勝極寒陣", stat: "[🌊清兵技] 凍結大範圍敵軍 2.2s＋易傷50%" },
        B: { name: "遺計冰棺", stat: "[👑打王技] 冰封頭目降 6 道寒冰槍 860%" }
      },
      cost: 112, color: "#4db8e8", block: 0,
      dmg: 32, range: 350, rate: 0.69, crit: 0.14, splash: 98, slow: 0.42, dmgType: "lightning",
      skills: {
        3: { A: { name: "寒冰玉簡", stat: "留4秒寒冰領域・內敵緩50%易傷30%" },  B: { name: "冰晶連爆", stat: "攻擊冰緩敵額外彈射3道冰錐" } },
        6: { A: { name: "極寒凍結", stat: "每3擊強制凍結範圍敵1.1s" },           B: { name: "鬼謀破防", stat: "凍傷附加物防魔抗雙降40%" } },
        9: { A: { name: "天妒英才", stat: "冰域每秒降冰雹真傷＋範圍+35%" },      B: { name: "遺計安邦", stat: "鄰位魏將速+24%・怒氣充能+35%" } }
      }
    },

    // -------------------- 🔴 東吳 7 將 --------------------
    sunquan: {
      id: "sunquan", faction: "wu", isSupport: true,
      name: "孫權", fullName: "鬆獅・孫權",
      row: "back", rowLabel: "💚 純輔助君主", sprite: "sunquan",
      maxHp: 1000, dmgRed: 0.30, moveSpeed: 148, idealDist: 225, retreatDist: 140,
      tag: "💚 純輔不攻・江東制衡生財回血",
      tdTag: "💚 純輔助｜燃燒增傷光環＋生財軍餉＋急救護盾",
      commanderBuff: "純輔助君主：不攻擊，提供江東制衡光環＋回血護盾＋殺燃燒敵掉錢",
      ult: { name: "江東制衡令", stat: "[全軍急救] 全員滿血厚盾＋拉起負傷・+💰70" },
      ults: {
        A: { name: "江東制衡令", stat: "[🌊清兵技] 全員滿血厚盾＋拉起負傷・+💰70" },
        B: { name: "坐斷東南", stat: "[👑打王技] 全軍攻+45%速+35%・全圖敵點燃" }
      },
      cost: 100, color: "#d65a24", block: 0,
      dmg: 0, healAmt: 155, shieldAmt: 165, range: 295, rate: 0.46, crit: 0, auraAtk: 0.24, auraSpd: 0.18, goldBonus: 2, dmgType: "support",
      skills: {
        3: { A: { name: "制衡軍餉", stat: "燃燒敵陣亡+💰2・波末+💰65" },         B: { name: "碧眼仁治", stat: "奶量護盾+60%・單次奶2友軍" } },
        6: { A: { name: "赤壁燃軍", stat: "光環友軍燃燒與引爆傷+55%" },          B: { name: "江東鐵衛", stat: "急救復活加速2倍・光環暴率+15%" } },
        9: { A: { name: "吳帝天威", stat: "光環覆蓋全圖！攻+46%速+32%" },        B: { name: "萬舸爭流", stat: "每4秒為全圖吳將+12%怒・經驗+55%" } }
      }
    },
    zhouyu: {
      id: "zhouyu", faction: "wu",
      name: "周瑜", fullName: "狐狸犬・周瑜",
      row: "back", rowLabel: "🔥 都督・點火", sprite: "zhouyu",
      maxHp: 480, dmgRed: 0.06, moveSpeed: 176, idealDist: 285, retreatDist: 178,
      tag: "🔥 赤壁火種・普攻點燃自動傳火", tdTag: "🔥 赤壁火扇・掛強烈燃燒並自動擴散",
      commanderBuff: "率領🏹弓弩營：普攻全附燃燒・燃燒傷+40%",
      ult: { name: "火燒赤壁", stat: "[全場焚燒] 召喚烈焰火海 520%＋全圖掛滿強火" },
      ults: {
        A: { name: "火燒赤壁", stat: "[🌊清兵技] 召喚烈焰火海 520%＋全圖掛滿強火" },
        B: { name: "炎鳳焚王", stat: "[👑打王技] 炎鳳直撲頭目 980%真傷＋強燒8s" }
      },
      cost: 118, color: "#e84a27", block: 0,
      dmg: 38, range: 350, rate: 0.68, crit: 0.16, splash: 105, maxTargets: 6, burnDps: 36, dmgType: "lightning",
      skills: {
        3: { A: { name: "風助火勢", stat: "火種擴散範圍+50%・燃燒傷+60%" },      B: { name: "反間破防", stat: "燃燒敵雙抗-35%・易傷+25%" } },
        6: { A: { name: "赤壁火牆", stat: "留4秒烈焰火域持續燒真傷" },           B: { name: "英姿烈扇", stat: "每3擊扇出3道巨型火龍捲" } },
        9: { A: { name: "美周郎炎劫", stat: "燃燒敵死亡必原地炸出110px火爆！" }, B: { name: "大都督令", stat: "全吳軍攻速+20%・火傷改真傷" } }
      }
    },
    luxun: {
      id: "luxun", faction: "wu",
      name: "陸遜", fullName: "可卡犬・陸遜",
      row: "mid", rowLabel: "🔥 都督・引爆", sprite: "luxun",
      maxHp: 940, dmgRed: 0.24, moveSpeed: 158, idealDist: 175, retreatDist: 90,
      tag: "💥 火燒連營・攻擊著火敵連環炸屏", tdTag: "💥 雙劍引爆火種・著火敵連環真傷爆",
      commanderBuff: "率領⚔️長槍營：打燃燒敵觸發火爆・攻+25%",
      ult: { name: "火燒連營", stat: "[全場引爆] 引爆全圖著火敵 650%真傷大爆炸！" },
      ults: {
        A: { name: "火燒連營", stat: "[🌊清兵技] 引爆全圖著火敵 650%真傷大爆炸！" },
        B: { name: "謙謙炎劍", stat: "[👑打王技] 鎖王雙劍連斬引爆 980%真傷" }
      },
      cost: 118, color: "#e66a22", block: 2,
      dmg: 54, range: 245, rate: 0.84, crit: 0.18, burnDps: 24, dmgType: "phys",
      skills: {
        3: { A: { name: "連營爆炎", stat: "引爆範圍+45%・真傷倍率+65%" },        B: { name: "儒將雙劍", stat: "同時攻擊2名著火敵人" } },
        6: { A: { name: "夷陵火陣", stat: "引爆附暈0.7s＋傳火給周圍敵" },        B: { name: "謙遜疊炎", stat: "每次引爆自身攻速+12%(上限+60%)" } },
        9: { A: { name: "焚天七百里", stat: "引爆永不消耗火種・每2擊雙連爆！" }, B: { name: "社稷之臣", stat: "引爆時全吳軍回2%怒氣" } }
      }
    },
    lumeng: {
      id: "lumeng", faction: "wu",
      name: "呂蒙", fullName: "澳牧・呂蒙",
      row: "mid", rowLabel: "👁️ 都督・反隱", sprite: "lumeng",
      maxHp: 1080, dmgRed: 0.30, moveSpeed: 168, idealDist: 120, retreatDist: 55,
      tag: "👁️ 白衣渡江・永久反隱碎盾斬殺", tdTag: "👁️ 永久反隱・專碎厚盾與斬殺殘血",
      commanderBuff: "率領⚔️長槍營：永久👁️反隱・碎盾+70%・斬殺殘血",
      ult: { name: "白衣渡江", stat: "[衝陣突襲] 奇襲切入 540%真傷・碎盾破隱" },
      ults: {
        A: { name: "白衣渡江", stat: "[🌊清兵技] 奇襲切入 540%真傷・碎盾破隱" },
        B: { name: "克己斬將刀", stat: "[👑打王技] 鎖王/奶媽背刺 1050%真傷" }
      },
      cost: 115, color: "#c93848", block: 3,
      dmg: 98, range: 240, rate: 0.82, crit: 0.24, trueSight: true, executePct: 0.20, dmgType: "phys",
      skills: {
        3: { A: { name: "士別三日", stat: "碎盾+130%・破盾追斬150%真傷" },       B: { name: "白衣突襲", stat: "優先專切奶媽/刺客・必暴擊" } },
        6: { A: { name: "涉獵破軍", stat: "附100%封療＋破甲65%" },               B: { name: "克己連斬", stat: "擊殺敵人立即回滿下擊並+15%怒" } },
        9: { A: { name: "國士無雙", stat: "斬殺線升至32%（王/宿敵10%直斬！）" }, B: { name: "江陵伏兵", stat: "反隱範圍+35%・範圍內敵易傷+28%" } }
      }
    },
    ganning: {
      id: "ganning", faction: "wu",
      name: "甘寧", fullName: "比特犬・甘寧",
      row: "front", rowLabel: "⚓ 錦帆・狂斬", sprite: "ganning",
      maxHp: 1420, dmgRed: 0.40, moveSpeed: 174, idealDist: 52, retreatDist: 0,
      tag: "⚓ 錦帆百騎・極速狂刀劫銅錢", tdTag: "⚓ 極速鋸刃橫掃・暴擊附燃燒劫錢",
      commanderBuff: "率領🛡️重盾營：攻速+30%・暴率+15%・殺敵+💰1",
      ult: { name: "百騎劫魏營", stat: "[衝陣清場] 狂刀連斬敵群 500%＋劫💰60" },
      ults: {
        A: { name: "百騎劫魏營", stat: "[🌊清兵技] 狂刀連斬敵群 500%＋劫💰60" },
        B: { name: "錦帆絕命斬", stat: "[👑打王技] 瘋狂連劈王 960%必暴・流血" }
      },
      cost: 110, color: "#d63b2f", block: 5,
      dmg: 46, range: 200, rate: 1.00, crit: 0.26, splash: 84, maxTargets: 5, dmgType: "phys",
      skills: {
        3: { A: { name: "銅鈴奪魄", stat: "擊殺劫💰2・對燃燒敵必暴擊" },         B: { name: "鋸齒狂刃", stat: "暴擊附流血真傷＋點燃" } },
        6: { A: { name: "錦帆連斬", stat: "每3擊瞬發旋風3連橫掃" },              B: { name: "奇襲無畏", stat: "攻速+35%・對宿敵減傷+20%" } },
        9: { A: { name: "百騎無雙", stat: "暴傷+70%・擊殺攻速飆升+60%" },        B: { name: "江表虎臣", stat: "全傷改無視50%防・每斬回血" } }
      }
    },
    taishici: {
      id: "taishici", faction: "wu",
      name: "太史慈", fullName: "拉布拉多・太史慈",
      row: "back", rowLabel: "🏹 江東・神射", sprite: "taishici",
      maxHp: 520, dmgRed: 0.08, moveSpeed: 176, idealDist: 285, retreatDist: 178,
      tag: "🏹 雙箭齊發・防空打王砲台", tdTag: "🏹 雙連神矢極速連射・對空與打王王牌",
      commanderBuff: "率領🏹弓弩營：額外+1箭・對空+50%・攻速+20%",
      ult: { name: "猿臂天箭雨", stat: "[全場箭雨] 傾瀉 18 支燃燒神箭轟炸敵群" },
      ults: {
        A: { name: "猿臂天箭雨", stat: "[🌊清兵技] 傾瀉 18 支燃燒神箭轟炸敵群" },
        B: { name: "貫日雙龍矢", stat: "[👑打王技] 6連雙矢貫穿頭目 1040%・碎盾" }
      },
      cost: 115, color: "#c4452b", block: 0,
      dmg: 58, range: 415, rate: 0.99, crit: 0.24, multiShot: 2, dmgType: "phys",
      skills: {
        3: { A: { name: "三連神矢", stat: "每次齊射升至3箭・優先射飛怪" },        B: { name: "赤焰重箭", stat: "箭矢點燃敵人並破盾+100%" } },
        6: { A: { name: "天義連射", stat: "連射同目標越射越痛（上限+80%）" },     B: { name: "爆炎穿雲", stat: "暴擊觸發80px烈焰爆炸" } },
        9: { A: { name: "江東第一弓", stat: "35%瞬發5箭暴雨・對空傷翻倍！" },     B: { name: "信義無雙", stat: "無視55%物防・打王/宿敵+65%" } }
      }
    },
    sunshangxiang: {
      id: "sunshangxiang", faction: "wu",
      name: "孫尚香", fullName: "蝴蝶犬・孫尚香",
      row: "back", rowLabel: "🔥 梟姬・飛輪", sprite: "sunshangxiang",
      maxHp: 460, dmgRed: 0.06, moveSpeed: 184, idealDist: 275, retreatDist: 172,
      tag: "💫 日月火輪・四連彈射兼全場傳火", tdTag: "💫 乾坤日月輪在敵群彈射 4 次並傳火",
      commanderBuff: "率領🏹弓弩營：攻速+25%・飛彈彈射・傳播火種",
      ult: { name: "烈焰日月舞", stat: "[衝陣彈射] 擲出 3 枚巨火輪狂彈 16 次！" },
      ults: {
        A: { name: "烈焰日月舞", stat: "[🌊清兵技] 擲出 3 枚巨火輪狂彈 16 次！" },
        B: { name: "梟姬絕殺輪", stat: "[👑打王技] 鎖定頭目高速旋切 920%真傷" }
      },
      cost: 110, color: "#e64968", block: 0,
      dmg: 42, range: 365, rate: 0.95, crit: 0.22, bounce: 4, burnDps: 20, dmgType: "phys",
      skills: {
        3: { A: { name: "六連火輪", stat: "彈射次數+2（共6次）不衰減" },          B: { name: "梟姬傳火", stat: "每彈1敵必點燃並降物防40%" } },
        6: { A: { name: "雙輪齊飛", stat: "每3擊同時擲出2枚烈焰日月輪" },         B: { name: "火舞旋風", stat: "彈中著火敵觸發小火爆真傷" } },
        9: { A: { name: "弓腰姬無雙", stat: "暴率+25%・每次彈射皆可暴擊引爆" },   B: { name: "巾幗財運", stat: "攻速+35%・擊殺燃燒敵+💰2" } }
      }
    }
  };

  // =========================================================
  // ⚔️ 敵對宿敵武將名單（會主動攻擊我方武將！被擊退掉落永久戰利品 Buff＋大量鮮肉）
  // =========================================================
  const RIVALS = {
    rival_lubu: {
      id: "rival_lubu", name: "👹 鬼神・呂布", sprite: "lubu", faction: "neutral",
      hp: 3300, shield: 1050, speed: 52, gold: 150, meatVal: 26, exp: 260, pts: 720, dmg: 6,
      heroAtkDmg: 132, dropEquip: ["eq_w_halberd", "eq_m_chitu"], heroAtkRange: 225, heroAtkCd: 1.75, heroAtkAoe: 110, campDmg: 55, blockWeight: 3,
      armor: 0.38, magRes: 0.28, scale: 1.42, color: "#ff2a4b",
      title: "三英戰呂布",
      triggerDesc: "劉備＋關羽＋張飛同場高機率引來踢館！",
      trophy: { id: "tr_lubu", icon: "🐎", name: "赤兔戰魂", stat: "全軍攻速 +15%" }
    },
    rival_lumeng: {
      id: "rival_lumeng", name: "🦊 白衣・呂蒙", sprite: "lumeng", faction: "wu",
      hp: 2450, shield: 750, speed: 66, gold: 120, meatVal: 20, exp: 210, pts: 560, dmg: 5,
      heroAtkDmg: 132, dropEquip: ["eq_w_shred", "eq_m_ironhorse"], heroAtkRange: 210, heroAtkCd: 1.55, heroAtkAoe: 0, campDmg: 42, blockWeight: 2,
      armor: 0.30, stealth: true, scale: 1.32, color: "#e0485a",
      title: "白衣渡江",
      triggerDesc: "關羽在場時機率引來東吳呂蒙潛行偷襲！",
      trophy: { id: "tr_lumeng", icon: "🗡️", name: "白衣戰略", stat: "全軍暴率 +10%・破盾 +25%" }
    },
    rival_simayi: {
      id: "rival_simayi", name: "🌑 冢虎・司馬懿", sprite: "simayi", faction: "wei",
      hp: 2600, shield: 880, speed: 56, gold: 125, meatVal: 22, exp: 220, pts: 580, dmg: 5,
      heroAtkDmg: 125, dropEquip: ["eq_b_shadow", "eq_b_bagua"], heroAtkRange: 270, heroAtkCd: 1.85, heroAtkAoe: 125, campDmg: 44, blockWeight: 2,
      magRes: 0.45, scale: 1.34, color: "#8c52e0",
      title: "臥龍與冢虎",
      triggerDesc: "諸葛亮在場時機率引來司馬懿暗影襲營！",
      trophy: { id: "tr_simayi", icon: "🌑", name: "冢虎秘策", stat: "全軍暴擊傷害 +30%" }
    },
    rival_zhangliao: {
      id: "rival_zhangliao", name: "🐺 威震・張遼", sprite: "zhangliao", faction: "wei",
      hp: 2650, shield: 750, speed: 68, gold: 125, meatVal: 22, exp: 220, pts: 580, dmg: 5,
      heroAtkDmg: 135, dropEquip: ["eq_m_jueying", "eq_m_zhuafeng"], heroAtkRange: 215, heroAtkCd: 1.45, heroAtkAoe: 95, campDmg: 46, blockWeight: 2,
      armor: 0.36, scale: 1.34, color: "#3888db",
      title: "威震逍遙津",
      triggerDesc: "孫權在場時高機率引來張遼極速突陣！",
      trophy: { id: "tr_zhangliao", icon: "⚡", name: "逍遙威名", stat: "全軍攻擊力 +14%" }
    },
    rival_guanyu: {
      id: "rival_guanyu", name: "🐉 武聖・關羽", sprite: "guanyu", faction: "shu",
      hp: 2950, shield: 820, speed: 56, gold: 135, meatVal: 24, exp: 240, pts: 620, dmg: 5,
      heroAtkDmg: 148, dropEquip: ["eq_w_dragonwave", "eq_m_chitu"], heroAtkRange: 220, heroAtkCd: 1.75, heroAtkAoe: 115, campDmg: 48, blockWeight: 3,
      armor: 0.40, scale: 1.38, color: "#22a86e",
      title: "單刀赴會",
      triggerDesc: "曹操或呂蒙在場時機率引來武聖關羽截擊！",
      trophy: { id: "tr_guanyu", icon: "🐉", name: "青龍刀意", stat: "全軍破甲 +25%" }
    },
    rival_zhouyu: {
      id: "rival_zhouyu", name: "🔥 都督・周瑜", sprite: "zhouyu", faction: "wu",
      hp: 2550, shield: 850, speed: 58, gold: 125, meatVal: 22, exp: 220, pts: 580, dmg: 5,
      heroAtkDmg: 125, dropEquip: ["eq_w_firefan", "eq_b_firebook"], heroAtkRange: 265, heroAtkCd: 1.75, heroAtkAoe: 130, campDmg: 44, blockWeight: 2,
      magRes: 0.40, scale: 1.34, color: "#ff5c2b",
      title: "赤壁炎浪",
      triggerDesc: "曹操或諸葛亮在場時機率引來美周郎火攻！",
      trophy: { id: "tr_zhouyu", icon: "🔥", name: "赤壁火印", stat: "全軍元素＆技能傷害 +20%" }
    },
    rival_dianwei: {
      id: "rival_dianwei", name: "⚔️ 惡來・典韋", sprite: "dianwei", faction: "wei",
      hp: 3100, shield: 700, speed: 52, gold: 130, meatVal: 22, exp: 230, pts: 600, dmg: 5,
      heroAtkDmg: 142, dropEquip: ["eq_m_dilu", "eq_w_blood"], heroAtkRange: 205, heroAtkCd: 1.60, heroAtkAoe: 105, campDmg: 50, blockWeight: 3,
      armor: 0.44, scale: 1.38, color: "#5c749e",
      title: "惡來狂襲",
      triggerDesc: "曹魏宿敵猛將，雙鐵戟猛劈我方前排！",
      trophy: { id: "tr_dianwei", icon: "🛡️", name: "惡來鐵魄", stat: "全軍血量 +25%・減傷 +8%" }
    },
    rival_zhaoyun: {
      id: "rival_zhaoyun", name: "⚡ 常山・趙雲", sprite: "zhaoyun", faction: "shu",
      hp: 2650, shield: 800, speed: 68, gold: 130, meatVal: 22, exp: 230, pts: 600, dmg: 5,
      heroAtkDmg: 132, dropEquip: ["eq_w_shred", "eq_m_ironhorse"], heroAtkRange: 235, heroAtkCd: 1.40, heroAtkAoe: 85, campDmg: 45, blockWeight: 2,
      armor: 0.34, scale: 1.34, color: "#4cc3ff",
      title: "七進七出",
      triggerDesc: "蜀漢常勝將軍突入敵營，極速銀槍連刺！",
      trophy: { id: "tr_zhaoyun", icon: "💫", name: "龍膽銀魂", stat: "全軍怒氣充能 +25%" }
    }
  };

  // =========================================================
  // 13 種純三國妖獸敵軍
  // =========================================================
  const ENEMIES = {
    rat: {
      id: "rat", name: "🐭 黃巾鼠兵", sprite: "enemy_rat",
      hp: 84, speed: 96, gold: 3, meatRate: 0.06, meatVal: 1, exp: 8, pts: 15, dmg: 1, atkDmg: 14, campDmg: 6, blockWeight: 1, scale: 0.86,
      tag: "割草鼠海", counter: "成群脆皮｜範圍橫掃／火燒連營爽快清屏"
    },
    wolf: {
      id: "wolf", name: "🐺 疾風灰狼賊", sprite: "enemy_wolf",
      hp: 155, speed: 112, gold: 5, meatRate: 0.10, meatVal: 1, exp: 13, pts: 24, dmg: 1, atkDmg: 24, campDmg: 10, blockWeight: 1, scale: 0.98,
      tag: "高速雙匕突擊", counter: "衝線極快｜冰緩／八卦減速＋擊退攔截"
    },
    snake: {
      id: "snake", name: "🐍 碧鱗毒蛇兵", sprite: "enemy_snake",
      hp: 255, speed: 86, gold: 6, meatRate: 0.12, meatVal: 1, exp: 16, pts: 32, dmg: 1, atkDmg: 28, campDmg: 12, blockWeight: 1, armor: 0.30, magRes: 0.30, scale: 1.02,
      tag: "雙抗毒刃精銳", counter: "雙抗均衡｜破甲＋元素引爆／真傷剋制"
    },
    cat: {
      id: "cat", name: "🐱 影爪黑貓刺客", sprite: "enemy_cat",
      hp: 205, speed: 122, gold: 7, meatRate: 0.15, meatVal: 1, exp: 18, pts: 42, dmg: 2, atkDmg: 34, campDmg: 14, blockWeight: 1, stealth: true, scale: 0.96, special: "assassin",
      tag: "高速潛行", counter: "剋星：👁️諸葛亮／司馬懿／呂蒙／🥁擂鼓破隱"
    },
    bat: {
      id: "bat", name: "🦇 夜影蝙蝠刺客", sprite: "enemy_bat",
      hp: 190, speed: 115, gold: 7, meatRate: 0.15, meatVal: 1, exp: 18, pts: 44, dmg: 2, atkDmg: 22, campDmg: 12, blockWeight: 0, stealth: true, flying: true, scale: 0.98, special: "assassin",
      tag: "空中潛行・飛越盾陣", counter: "不受近戰阻擋！須靠反隱與神射／法師擊落"
    },
    boar: {
      id: "boar", name: "🐗 重甲山豬衛", sprite: "enemy_boar",
      hp: 470, speed: 60, gold: 8, meatRate: 0.16, meatVal: 2, exp: 22, pts: 42, dmg: 2, atkDmg: 42, campDmg: 22, blockWeight: 2, armor: 0.60, scale: 1.12,
      tag: "重甲猛撞・佔2阻擋", counter: "高物防！破甲猛將／天雷／暗影真傷／火燒連營"
    },
    turtle: {
      id: "turtle", name: "🐢 鐵甲巨龜衛", sprite: "enemy_turtle",
      hp: 430, shield: 410, speed: 52, gold: 9, meatRate: 0.18, meatVal: 2, exp: 24, pts: 48, dmg: 2, atkDmg: 32, campDmg: 20, blockWeight: 2, armor: 0.54, scale: 1.14, special: "shield",
      tag: "重甲厚盾・佔2阻擋", counter: "剋星：趙雲／張遼／呂蒙／太史慈專碎厚盾"
    },
    raccoon: {
      id: "raccoon", name: "🦝 爆裂浣熊兵", sprite: "enemy_raccoon",
      hp: 290, shield: 360, speed: 70, gold: 8, meatRate: 0.15, meatVal: 2, exp: 22, pts: 46, dmg: 2, atkDmg: 28, campDmg: 18, blockWeight: 1, scale: 1.04, special: "shield", bombHaste: true,
      tag: "厚盾・亡語加速", counter: "死後炸藥讓周圍加速｜暈殺或速碎盾"
    },
    fox: {
      id: "fox", name: "🦊 白狐道醫", sprite: "enemy_fox",
      hp: 320, speed: 72, gold: 9, meatRate: 0.16, meatVal: 2, exp: 24, pts: 48, dmg: 2, atkDmg: 18, campDmg: 10, blockWeight: 1, magRes: 0.50, healer: true, scale: 1.04, special: "medic",
      tag: "魔抗・群體強奶", counter: "剋星：張飛／許褚／司馬懿／呂蒙封療斬殺"
    },
    crow: {
      id: "crow", name: "🐦‍⬛ 鬼火烏鴉妖道", sprite: "enemy_crow",
      hp: 345, shield: 220, speed: 70, gold: 9, meatRate: 0.16, meatVal: 2, exp: 24, pts: 50, dmg: 2, atkDmg: 24, campDmg: 14, blockWeight: 1, magRes: 0.58, healer: true, scale: 1.06, special: "medic",
      tag: "58%魔抗・鬼火護符回血", counter: "物理穿透＋封療＋真傷剋制"
    },
    boss_bear: {
      id: "boss_bear", name: "🐻 黑熊魔將", sprite: "boss_bear",
      hp: 3600, shield: 1300, speed: 44, gold: 105, meatRate: 1.0, meatVal: 15, exp: 210, pts: 480, dmg: 6, atkDmg: 95, campDmg: 48, blockWeight: 3, armor: 0.48, boss: true, scale: 1.72,
      tag: "重裝大將・狼牙重擊", counter: "半血狂暴再盾｜開破甲與全軍無雙集火！"
    },
    boss_tiger: {
      id: "boss_tiger", name: "🐯 金虎魔將", sprite: "boss_tiger",
      hp: 5800, shield: 1900, speed: 46, gold: 145, meatRate: 1.0, meatVal: 24, exp: 310, pts: 750, dmg: 8, atkDmg: 118, campDmg: 62, blockWeight: 3, armor: 0.42, magRes: 0.36, boss: true, scale: 1.85,
      tag: "獸軍大將・大量鮮肉", counter: "高攻狂暴｜吃肉犒賞三軍＋全軍齊放無雙！"
    },
    boss_dragon: {
      id: "boss_dragon", name: "🐉 墨焰魔龍王", sprite: "boss_dragon",
      hp: 8400, shield: 2600, speed: 42, gold: 210, meatRate: 1.0, meatVal: 38, exp: 440, pts: 1100, dmg: 12, atkDmg: 135, campDmg: 78, blockWeight: 0, armor: 0.38, magRes: 0.38, healer: true, flying: true, boss: true, scale: 1.98,
      tag: "終極魔龍・盤空霸主", counter: "高血厚盾自回血｜封療＋碎盾＋全軍衝陣無雙！"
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
    const k = waveIdx - 9;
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
    enemySpawnY: 385,
    campY: 945,
    campX: 400,
    monarchX: 718,
    monarchY: 665,
    minX: 82,
    maxX: 695,
    minY: 360,
    maxY: 975
  };

  // 👑 v7.4 三國君主爆笑督戰＆鼓舞語錄（A / B 模式全面通用！75% 神鼓舞 / 25% 搞笑瞎指揮）
  const MONARCH_COMMANDS = {
    liubei: {
      condLabel: "戰中陣亡6兵 或 激戰滿38秒",
      good: [
        { say: "兄弟撐住！打完這局加菜啃大骨！",       buff: "atk",  val: 0.32, healPct: 0.16, gold: 18, dur: 5.5, tag: "💚全軍攻+32%・回血+💰18" },
        { say: "我哭給你們看還不行嗎？快開無雙啦！",   buff: "rage", val: 20,   atkAdd: 0.18,  dur: 5.0, tag: "💚全軍+20%怒・攻+18%" },
        { say: "當年草鞋我都編了，這點怪算什麼！",     buff: "spd",  val: 0.30, gold: 25,      dur: 5.5, tag: "💚全軍速+30%・+💰25" },
        { say: "漢室就靠你們了，我負責在旁邊喊666！",  buff: "crit", val: 0.24, atkAdd: 0.22,  dur: 5.5, tag: "💚全軍暴+24%・攻+22%" }
      ],
      bad: [
        { say: "等等！那隻鼠兵眼神好可憐，輕點打！",   debuff: "atk", val: -0.18, healPct: 0.10, dur: 3.5, tag: "😅皇叔心軟：攻-18%(回10%血)" },
        { say: "先停一下，我草鞋鞋帶鬆了！",           debuff: "spd", val: -0.18, gold: 25,      dur: 3.5, tag: "😅皇叔綁鞋帶：速-18%(撿+💰25)" },
        { say: "欸阿斗剛剛是不是又掉地上了?!",         debuff: "atk", val: -0.15, rage: 18,      dur: 3.2, tag: "😅全軍嚇一跳：攻-15%(+18%怒)" }
      ]
    },
    caocao: {
      condLabel: "本場累計擊殺滿 50 敵",
      good: [
        { say: "寧教我負天下狗！全軍加速衝鋒！",       buff: "spd",  val: 0.35, shieldPct: 0.22, dur: 5.5, tag: "👑全軍速+35%・厚盾22%" },
        { say: "今年年終看表現，暴擊給我拉滿！",       buff: "crit", val: 0.30, atkAdd: 0.20,    dur: 5.5, tag: "👑畫大餅成功：暴+30%・攻+20%" },
        { say: "對酒當歌，怪幾何？通通給我易傷！",     buff: "vuln", val: 0.28, atkAdd: 0.20,    dur: 5.5, tag: "👑全敵易傷+28%・緩速30%" },
        { say: "唯才是舉！打死對面那隻直接升副總！",   buff: "atk",  val: 0.36, shieldPct: 0.18, dur: 5.5, tag: "👑全軍攻+36%・厚盾18%" }
      ],
      bad: [
        { say: "孤頭風發作，全部安靜三秒不准吵！",     debuff: "spd", val: -0.20, rage: 18,      dur: 3.2, tag: "😅丞相頭風：速-20%(憋+18%怒)" },
        { say: "誰准你砍這麼快？KPI報表會跑掉！",      debuff: "atk", val: -0.16, shieldPct: 0.20, dur: 3.2, tag: "😅慣老闆發作：攻-16%(補盾20%)" },
        { say: "對面那隻好像人妻…咳，我是說人才！",    debuff: "spd", val: -0.16, gold: 28,      dur: 3.2, tag: "😅全軍傻眼：速-16%(+💰28)" }
      ]
    },
    sunquan: {
      condLabel: "戰中點燃25次 或 賺滿💰450",
      good: [
        { say: "預算無上限！火油給我往死裡倒！",       buff: "burn", val: 0.32, gold: 25,      dur: 5.5, tag: "🔥全場點燃・攻+32%・+💰25" },
        { say: "江東富二代發獎金啦！攻速全開！",       buff: "spd",  val: 0.38, gold: 35,      dur: 5.5, tag: "🔥撒幣激勵：速+38%・+💰35" },
        { say: "爸哥打下的江山，今天全場免單！",       buff: "crit", val: 0.26, burnAll: true,   dur: 5.5, tag: "🔥全場點燃・暴+26%" },
        { say: "十萬大軍怕啥？頂多被張遼追著跑！",     buff: "atk",  val: 0.30, rage: 18, gold: 20, dur: 5.5, tag: "🔥攻+30%・+18%怒・+💰20" }
      ],
      bad: [
        { say: "欸報表算錯，先扣一半加班費！",         debuff: "spd", val: -0.18, gold: 40,      dur: 3.5, tag: "😅砍加班費：速-18%(省+💰40)" },
        { say: "油價漲了，火先轉小火慢燉！",           debuff: "atk", val: -0.16, gold: 32,      dur: 3.5, tag: "😅省油錢：攻-16%(+💰32)" },
        { say: "欸碧眼美瞳掉了，幫我找一下！",         debuff: "spd", val: -0.18, critAdd: 0.22, dur: 3.2, tag: "😅低頭找隱眼：速-18%(暴+22%)" }
      ]
    }
  };

  // 🎭 A / B 模式共通突發搞笑事件池（不一定有獎勵，主打一個出其不意讓你笑出來！）
  const FUNNY_EVENTS = [
    { id: "delivery",    icon: "🛵", img: "event_delivery", title: "外送狗仔亂入！",   msg: "誰點的水煮雞胸肉沒留門牌？借過借過！", dur: 7.2 },
    { id: "hoa_mute",    icon: "🤫", img: "",               title: "管委會廣播檢舉！",   msg: "「住戶投訴狗叫聲太大，請放低音量！」（全場強制小聲砍 5.5 秒）", dur: 5.5 },
    { id: "blow_dryer",  icon: "💨", img: "event_dryer",    title: "寵物吹風機開最強！", msg: "一陣逆風吹來，長毛犬將集體炸毛變成 1.3 倍圓滾滾毛球！", dur: 7.5 },
    { id: "giant_bone",  icon: "🦴", img: "event_bone",     title: "天降香噴噴大骨頭！", msg: "場中央掉下一根大骨頭，貪吃狗狗瞬間分心聞味道發呆 2.5 秒！", dur: 5.5 },
    { id: "poach_hr",    icon: "💼", img: "",               title: "敵國 HR 現場挖角！", msg: "「跳槽過來年薪翻倍還配赤兔馬！」我將怒吼拒絕（怒氣 +22%）", dur: 5.5 },
    { id: "sudden_rain", icon: "🌧️", img: "",               title: "突發午後西北雨！",   msg: "周瑜：「不是吧我剛點的火！」諸葛亮：「先說好這次不是我借的風」", dur: 6.0 },
    { id: "pet_cam",     icon: "📸", img: "event_camera",   title: "主公監視器亮紅燈！", msg: "「主公打開監視器偷看中…」全場敵我瞬間立正裝乖 1.6 秒！", dur: 4.5 }
  ];

  // =========================================================
  // 🎯⚡🌊💚 v7.2 模式 A 四大職責分家表（各司其職，絕不人人全能！）
  // =========================================================
  const HERO_ROLES = {
    // 蜀漢
    liubei:        { type: "support", badge: "💚鼓舞拐", cls: "role-sup",    desc: "不攻擊・充怒印鈔＋嘴砲全軍鼓舞(遇王急救)" },
    guanyu:        { type: "aoe",     badge: "🌊範圍清兵", cls: "role-aoe",  desc: "大範圍刀氣清兵破甲（單打頭目偏慢）" },
    zhangfei:      { type: "aoe",     badge: "🌊範圍控場", cls: "role-aoe",  desc: "震地群暈＋封療（傷害低、專控怪海）" },
    zhaoyun:       { type: "single",  badge: "🎯單體打王", cls: "role-sgl",  desc: "純單體極速連刺破盾（無範圍清兵）" },
    machao:        { type: "single",  badge: "🎯單體打王", cls: "role-sgl",  desc: "純單體重槍高暴破甲（專捅大怪與王）" },
    huangzhong:    { type: "single",  badge: "🎯單體狙王", cls: "role-sgl",  desc: "超遠純單體必暴狙擊（打王＆防空核心）" },
    zhuge:         { type: "multi",   badge: "⚡多體連鎖", cls: "role-mul",  desc: "連鎖 5 敵天雷＋永久反隱緩速" },
    // 曹魏
    caocao:        { type: "support", badge: "💚暴擊拐", cls: "role-sup",    desc: "不攻擊・點名必暴＋全敵易傷＋慣老闆督陣" },
    dianwei:       { type: "aoe",     badge: "🌊範圍清兵", cls: "role-aoe",  desc: "雙鐵戟大範圍橫掃（抗傷清雜魚主力）" },
    xuchu:         { type: "aoe",     badge: "🌊範圍控場", cls: "role-aoe",  desc: "巨錘震地群暈封療（重控坦）" },
    xiahoudun:     { type: "single",  badge: "🎯單體打王", cls: "role-sgl",  desc: "純單體剛烈重斬破甲（專劈頭目宿敵）" },
    zhangliao:     { type: "single",  badge: "🎯單體打王", cls: "role-sgl",  desc: "純單體極速連突碎盾（切王專家）" },
    simayi:        { type: "multi",   badge: "⚡多體連鎖", cls: "role-mul",  desc: "連鎖 4 敵暗影真傷咒＋永久反隱" },
    guojia:        { type: "aoe",     badge: "🌊範圍控場", cls: "role-aoe",  desc: "大範圍寒冰強緩易傷（控場輔助法師）" },
    // 東吳
    sunquan:       { type: "support", badge: "💚攻速拐", cls: "role-sup",    desc: "不攻擊・全隊助燃加速＋撒幣鼓舞(遇王急救)" },
    zhouyu:        { type: "aoe",     badge: "🌊範圍點火", cls: "role-aoe",  desc: "大範圍赤壁傳火（鋪火種清兵核心）" },
    luxun:         { type: "multi",   badge: "⚡多體引爆", cls: "role-mul",  desc: "雙劍引爆著火敵人（中量爆發收割）" },
    lumeng:        { type: "single",  badge: "🎯單體斬王", cls: "role-sgl",  desc: "純單體反隱碎盾斬殺（專切奶媽與王）" },
    ganning:       { type: "aoe",     badge: "🌊範圍清兵", cls: "role-aoe",  desc: "高速鋸刀群掃劫銅錢（割草發財）" },
    taishici:      { type: "single",  badge: "🎯單體連射", cls: "role-sgl",  desc: "超遠雙箭專打頭目與空中飛怪" },
    sunshangxiang: { type: "multi",   badge: "⚡多體彈射", cls: "role-mul",  desc: "日月火輪 4 連彈射兼傳火" }
  };

  // 🚩 模式 A 全軍陣法（消耗中後期溢出銅錢升級 Lv.1→Lv.5！）
  const FORMATIONS = {
    f_arrow: { id: "f_arrow", icon: "⚔️", name: "鋒矢陣", desc: "全軍攻擊＋破甲", atkPerLv: 0.09, penPerLv: 0.07 },
    f_wing:  { id: "f_wing",  icon: "🏹", name: "鶴翼陣", desc: "全軍攻速＋射程", spdPerLv: 0.08, rngPerLv: 0.05 },
    f_bagua: { id: "f_bagua", icon: "☯️", name: "八卦陣", desc: "全敵緩速＋易傷", slowPerLv: 0.07, vulnPerLv: 0.07 }
  };
  const FORMATION_COSTS = [0, 80, 145, 225, 320, 440];

  // 🎲 模式 A 每 2 波三選一・流派戰術令（讓每一場玩法完全不一樣！）
  const TACTIC_CARDS = [
    { id: "tc_ricochet", icon: "🏹", name: "穿雲彈射流", stat: "單體打王將普攻額外彈射 1 名鄰敵（65% 傷）" },
    { id: "tc_corpse",   icon: "💥", name: "烈焰屍爆流", stat: "敵人陣亡 32% 機率原地炸出範圍真傷！" },
    { id: "tc_vampgold", icon: "💰", name: "以戰養戰流", stat: "每次暴擊額外劫取 +💰2 銅錢（快速擴軍！）" },
    { id: "tc_bossbane", icon: "👑", name: "斬將屠王流", stat: "全軍對頭目與宿敵傷害 +38%！" },
    { id: "tc_frost",    icon: "❄️", name: "寒霜壓制流", stat: "全軍普攻 25% 機率緩速敵軍 35% 持續 2.5s" },
    { id: "tc_ultsurge", icon: "🔥", name: "連斬蓄勢流", stat: "每擊殺 3 敵，隨機 1 位武將 +5% 無雙怒氣" },
    { id: "tc_fireoil",  icon: "🏺", name: "猛火連環流", stat: "計策「赤壁火油」冷卻 -40%・傷害翻倍！" },
    { id: "tc_guard",    icon: "🛡️", name: "鐵壁仁軍流", stat: "君主治療護盾 +40%・全軍血量 +35%" }
  ];

  // ⚔️ v7.3 模式 B 敵軍多路突破戰法（不再全部擠成一團！）
  const ENEMY_TACTICS_B = [
    { id: "pincer",        name: "雙翼包抄",   desc: "左右兩翼分兵繞過盾牆包夾弓手" },
    { id: "wedge",         name: "楔形強突",   desc: "重甲居中猛撞・疾狼兩側散開突破" },
    { id: "three_way",     name: "三路齊攻",   desc: "左中右三路並進分散我軍防線" },
    { id: "dive_backline", name: "影襲切後",   desc: "刺客貼邊高速繞後直撲遠程弓手" }
  ];

  // =========================================================
  // 😰🔥 v7.4 三國宿命剋星＆歷史創傷（PTSD）系統（A / B 模式通用！）
  // 當宿敵登場時，歷史上打輸／被陰過的角色攻擊力減半並冒搞笑氣泡；剋星則反獲增傷！
  // =========================================================
  const HISTORICAL_RIVALRIES = {
    rival_lumeng: [
      { heroId: "guanyu",   atkMul: 0.50, tag: "😰失荊州-50%", say: "等等！我背後怎麼涼涼的…荊州還在吧?!", isDebuff: true },
      { heroId: "liubei",   atkMul: 1.00, tag: "😢緊盯二弟",   say: "呂蒙你給我離我二弟遠一點！", isDebuff: false }
    ],
    rival_zhangliao: [
      { heroId: "sunquan",  atkMul: 1.00, tag: "😱逍遙津陰影", say: "救命啊張遼來了！小師津斷橋誰幫我修一下！", isDebuff: true },
      { heroId: "ganning",  atkMul: 0.50, tag: "😱張遼止啼-50%", say: "奇怪腿怎麼在抖…合肥陰影太深了！", isDebuff: true },
      { heroId: "taishici", atkMul: 0.50, tag: "😱張遼止啼-50%", say: "手好抖箭都拉不穩，他怎麼只帶八百人?!", isDebuff: true },
      { heroId: "lumeng",   atkMul: 0.55, tag: "😱合肥陰影-45%", say: "主公你先跳馬逃跑，我再想想辦法…", isDebuff: true }
    ],
    rival_zhouyu: [
      { heroId: "caocao",   atkMul: 1.00, tag: "🔥連環船陰影", say: "誰叫你們把船鎖在一起的?! 龐統你出來！", isDebuff: true },
      { heroId: "xiahoudun",atkMul: 0.50, tag: "🔥赤壁暈船-50%", say: "這風怎麼從東南吹來…我開始暈船了！", isDebuff: true },
      { heroId: "zhangliao",atkMul: 0.55, tag: "🔥聞煙腿軟-45%", say: "怎麼一股烤肉味？丞相快找小船撤啊！", isDebuff: true },
      { heroId: "xuchu",    atkMul: 0.55, tag: "🔥火燒屁股-45%", say: "救火啊！我裸衣背心都快燒起來了！", isDebuff: true },
      { heroId: "zhuge",    atkMul: 1.35, tag: "🪭氣死周瑜+35%", say: "都督別激動，氣壞身子划不來喔～", isDebuff: false }
    ],
    rival_guanyu: [
      { heroId: "xiahoudun",atkMul: 0.50, tag: "🌊過關陰影-50%", say: "他怎麼又提著青龍刀走過來了?! 沒收過路費啊！", isDebuff: true },
      { heroId: "dianwei",  atkMul: 0.55, tag: "🌊青龍威壓-45%", say: "這隻灰貴賓鬍子甩起來怎麼這麼兇！", isDebuff: true },
      { heroId: "caocao",   atkMul: 1.00, tag: "😍愛才心癢",   say: "雲長回來吧！赤兔馬鑰匙我都還留著！", isDebuff: false },
      { heroId: "lumeng",   atkMul: 1.35, tag: "🦊白衣剋星+35%", say: "關將軍別只顧看前面，看看你後面喔～", isDebuff: false }
    ],
    rival_simayi: [
      { heroId: "zhuge",    atkMul: 0.50, tag: "⌛過勞熬鷹-50%", say: "老烏龜又不出戰…我五丈原加班加到快過勞死了！", isDebuff: true },
      { heroId: "machao",   atkMul: 0.65, tag: "😰被耗瘋-35%",  say: "出來單挑啊！蹲在陣裡泡養生茶算什麼！", isDebuff: true }
    ],
    rival_lubu: [
      { heroId: "xuchu",    atkMul: 0.50, tag: "👹濮陽陰影-50%", say: "這傢伙戰力開外掛吧！說好單挑怎麼像打魔王！", isDebuff: true },
      { heroId: "dianwei",  atkMul: 0.50, tag: "👹鬼神威壓-50%", say: "典某扛不住了，快叫夏侯他們一起圍毆！", isDebuff: true },
      { heroId: "xiahoudun",atkMul: 0.55, tag: "👹方天陰影-45%", say: "一戟差點把我另一隻眼也削掉！", isDebuff: true },
      { heroId: "guanyu",   atkMul: 0.65, tag: "⚔️虎牢單挑-35%", say: "三姓家奴有種下馬單挑！（湊三英可破防！）", isDebuff: true, threeBrosFlip: { atkMul: 1.35, tag: "🔥三英破呂+35%", say: "大哥三弟一起上！今天把他方天畫戟拆了！" } },
      { heroId: "zhangfei", atkMul: 0.65, tag: "⚔️虎牢單挑-35%", say: "哇呀呀！這短腿柯基怎麼揮戟這麼痛！", isDebuff: true, threeBrosFlip: { atkMul: 1.35, tag: "🔥三英破呂+35%", say: "大哥二哥包抄！看我丈八矛戳爆他！" } }
    ],
    rival_dianwei: [
      { heroId: "ganning",  atkMul: 0.55, tag: "🛡️砍不動-45%", say: "砍半天這隻羅威納怎麼連毛都沒掉一根?!", isDebuff: true },
      { heroId: "luxun",    atkMul: 0.55, tag: "🛡️莽夫難搞-45%", say: "書生遇到這種肉盾真的沒轍啊…", isDebuff: true }
    ],
    rival_zhaoyun: [
      { heroId: "zhangliao",atkMul: 0.50, tag: "⚡長坂陰影-50%", say: "他懷裡還抱著阿斗怎麼跑得比我還快?!", isDebuff: true },
      { heroId: "xuchu",    atkMul: 0.55, tag: "⚡七進七出-45%", say: "根本抓不住這隻黃金獵犬啊！", isDebuff: true }
    ]
  };

  // 🎭 v7.4 武將幽默日常小特技（戰中偶發觸發・帶頭頂漫畫氣泡＋實用微特效，絕不刷屏！）
  const HERO_FUNNY_PASSIVES = {
    guanyu:        { name: "🧔 捋鬚裝帥",     say: "溫酒還沒涼，看我這刀帥不帥！",       fx: "next_crit",  tag: "下擊必2倍暴擊!" },
    zhangfei:      { name: "🍺 偷喝高粱酒",   say: "嗝～這杯算大哥帳上的！",             fx: "frenzy_kb",  tag: "酒醉狂速3s+震退!" },
    zhaoyun:       { name: "🍼 檢查懷裡阿斗", say: "少主別亂動，抓緊我的毛啊！",         fx: "shield_rage",tag: "厚盾+10%怒!" },
    machao:        { name: "🐺 哈士奇拆家魂", say: "這地板磚看了就不爽，拆了！",         fx: "aoe_stun",   tag: "拆地板震暈周圍!" },
    huangzhong:    { name: "👓 擦亮老花眼鏡", say: "眼鏡擦乾淨了，這兩箭包準！",         fx: "weak_shots", tag: "下2箭必中弱點!" },
    zhuge:         { name: "🪭 順手借個風",   say: "今天微風偏南，剛好吹你們臉上～",     fx: "wind_push",  tag: "全場敵微退+緩速!" },
    dianwei:       { name: "🍖 偷啃生肉補血", say: "打架好餓，先咬兩口繼續扛！",         fx: "heal_frenzy",tag: "回血25%+加速!" },
    xuchu:         { name: "👕 脫甲散熱裸衣", say: "穿這麼厚熱死了，直接光膀子打！",     fx: "frenzy_crit",tag: "攻速+暴率飆升4s!" },
    xiahoudun:     { name: "👁️ 獨眼鷹眼鎖定", say: "少一隻眼瞄準反而不用閉眼，讚！",     fx: "next_crit",  tag: "下擊必暴破甲!" },
    zhangliao:     { name: "🐺 喊一聲嚇哭敵", say: "東吳小朋友再哭我就過去找你囉！",     fx: "wind_push",  tag: "嚇退敵軍+緩速!" },
    simayi:        { name: "🍵 現場泡養生茶", say: "急什麼，熬到你們下班我就贏了～",     fx: "shield_rage",tag: "護盾+12%怒!" },
    guojia:        { name: "🧊 加冰塊降降溫", say: "大熱天請各位吃碗挫冰吧～",           fx: "wind_push",  tag: "寒風緩速全敵!" },
    zhouyu:        { name: "🔥 順手點個香氛", say: "這味道真香…喔是對面燒焦味！",        fx: "burn_near",  tag: "周圍敵軍全點燃!" },
    luxun:         { name: "🔥 補一根火柴",   say: "這堆柴排這麼整齊，不燒可惜啊～",     fx: "burn_near",  tag: "引燃周圍敵軍!" },
    lumeng:        { name: "📚 趁空背單字",   say: "士別三日，我剛剛又多背了十頁！",     fx: "next_crit",  tag: "讀書Buff下擊必暴!" },
    ganning:       { name: "🔔 搖鈴收過路費", say: "叮鈴鈴～過路保護費交出來！",         fx: "steal_gold", tag: "現場劫取 +💰15!" },
    taishici:      { name: "🎯 雙箭炫技",     say: "一隻手拉弓？兩箭一起射才過癮！",     fx: "weak_shots", tag: "下2箭必中弱點!" },
    sunshangxiang: { name: "💫 炫耀乾坤圈",   say: "本小姐這火輪可是限量聯名款！",       fx: "frenzy_crit",tag: "攻速+暴率飆升4s!" }
  };

  const STAGES = [
    {
      id: "bamboo_zig", index: 1, name: "第一關・竹林短曲陣", shortName: "竹林短曲",
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 240,
      mechanicLabel: "📐 精校緊湊五折道｜14 貼路黃金位｜宿敵初現",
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
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 255,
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
      mapSprite: "map_maple_fort", unlocked: true, startGold: 270,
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
      mapSprite: "map_snow_pass", unlocked: true, startGold: 285,
      mechanicLabel: "❄️ 二處結冰滑道｜敵速 +40% · ⚡元素傷害 +45%",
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
      mapSprite: "map_maple_fort", unlocked: true, startGold: 305,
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

  function getEnemyDef(type) {
    return ENEMIES[type] || RIVALS[type] || null;
  }

  function getFactionHeroes(fid) {
    const f = FACTIONS[fid] || FACTIONS.shu;
    return f.heroes.map(id => HEROES[id]).filter(Boolean);
  }

  return {
    MAP_W, MAP_H, ECON, EXP_TABLE, SPRITE_PATHS, FACTIONS, RELICS, EQUIP_SLOTS, EQUIPMENTS, HERO_ATTRS, CLASS_LABELS, STAT_LABELS, getHeroAttrsAt, evalEquipForHero, getEquipDef, getEquipStarMul, getEquipImgUrl,
    SOLDIERS, HEROES, RIVALS, ENEMIES, STAGES, MODE_B_FIELD, MONARCH_COMMANDS, FUNNY_EVENTS, HERO_ROLES, FORMATIONS, FORMATION_COSTS, TACTIC_CARDS, ENEMY_TACTICS_B, HISTORICAL_RIVALRIES, HERO_FUNNY_PASSIVES,
    makeEndlessWave, getUnitDef, getEnemyDef, getFactionHeroes,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
