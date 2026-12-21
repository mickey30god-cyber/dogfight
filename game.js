/* =========================================================
   犬關羽：墨影塔防 v7.5 — 犬國無雙：12波三線輪替 × 雙軌軍階帶兵 × A解鎖B刷寶 × 開發者後台 × 持寶魔王 × 君主搞笑督戰 × 滿場風箏 × 雙模式割草 × 主公養角
   ========================================================= */
(function () {
  window.onerror = function (msg, url, line) {
    const b = document.getElementById("errBanner");
    if (b) {
      b.style.display = "block";
      b.textContent = "遊戲錯誤：" + msg + " (行 " + line + ")";
    }
  };

  const DATA = window.TD_DATA;
  const ART = window.TD_ART;
  const {
    MAP_W, MAP_H, ECON, EXP_TABLE, MERIT_RANKS, STAGE_UNLOCK_EQUIPS, GLOSSARY_TERMS, CHANGELOG, getMeritRank, SPRITE_PATHS, FACTIONS, RELICS, EQUIP_SLOTS, EQUIPMENTS, AFFIX_TIERS, EQUIP_AFFIX_POOL, rollEquipAffixes, calcAffixScore, formatAffixSingle, SOLDIERS, HEROES, RIVALS, ENEMIES, STAGES,
    MODE_B_FIELD, MONARCH_COMMANDS, FUNNY_EVENTS, HERO_ROLES, MODE_A_RANGE, HERO_SPECIALTY_GROWTH, HERO_LV3_SPECIALS, HERO_UPGRADE_CHOICES, HERO_ARCHETYPES, ARCHETYPE_TREES, RESCUE_KITS, WEATHERS, STAGE_ENEMY_TRAITS, MILITARY_TECHS, BOND_COMBO_ULTS, BOSS_TELEGRAPH_SKILLS, FORMATIONS, FORMATION_COSTS, TACTIC_CARDS, ENEMY_TACTICS_B, MODE_B_DIFFS, BOUNTY_TARGETS, makeEndlessWave, getUnitDef, getEnemyDef, getFactionHeroes, HERO_ATTRS, CLASS_LABELS, STAT_LABELS, getHeroAttrsAt, evalEquipForHero, getEquipDef, getEquipStarMul, getMetaStatBonus, getEquipImgUrl
  } = DATA;

  const APP_VERSION = window.TD_APP_VERSION || "v10.4.4";
  const LORDS_KEY = "dogGuanyu_lords_v40";
  const ACTIVE_LORD_KEY = "dogGuanyu_activeLord_v40";
  const OLD_CAMP_KEY = "dogGuanyu_campaign_v32";
  const LB_KEY = "dogGuanyu_lb_v96";
  const LB_SEASON_TAG = "v9.6";
  const LB_WIPE_TS_KEY = "dogGuanyu_lb_wipe_ts";
  const CLOUD_LB_URL = "https://script.google.com/macros/s/AKfycbykMWWNVxH34YAAXMQRb_uc3TcvCT-2ufSDWRxqJ2MEsYakLtleC8Yi9YGVfIrQPxTi/exec";

  // =========================================================
  // 主公帳號系統 ＋ 全自動雲端存檔（Google 試算表）
  // =========================================================
  let lordsMap = {};
  let activeLordName = "";

  function makeFreshLord(name, inheritStars) {
    return {
      v: 40,
      name,
      meat: 35, // 開局贈送 35 鮮肉體驗養將或犒賞
      heroMetaLv: Object.fromEntries(Object.keys(HEROES).map(k => [k, 1])),
      stars: inheritStars ? { ...inheritStars } : {},
      bestEndless: 0,
      mode: "A",
      faction: "shu",
      equip: {}, // 預留 v4.1 局外裝備槽無縫相容
      bag: [],
      run: null,
      updatedAt: Date.now()
    };
  }

  function loadLordsFromStorage() {
    try {
      const raw = localStorage.getItem(LORDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") lordsMap = parsed;
      }
      activeLordName = localStorage.getItem(ACTIVE_LORD_KEY) || "";
      if (activeLordName && !lordsMap[activeLordName]) activeLordName = "";
    } catch (e) { lordsMap = {}; activeLordName = ""; }
  }

  function getActiveLord() {
    if (!activeLordName || !lordsMap[activeLordName]) {
      // 尚未建立主公時回傳暫存預設，並於載入後彈出取名名冊
      return makeFreshLord("無名主公");
    }
    const l = lordsMap[activeLordName];
    if (!l.heroMetaLv) l.heroMetaLv = Object.fromEntries(Object.keys(HEROES).map(k => [k, 1]));
    if (!l.stars) l.stars = {};
    if (typeof l.meat !== "number" || isNaN(l.meat)) l.meat = 0;
    ensureLordEquipData(l);
    return l;
  }

  function persistLordsLocal() {
    if (isWipingAll || (typeof state !== "undefined" && state && state._simHeadless)) return;
    try {
      localStorage.setItem(LORDS_KEY, JSON.stringify(lordsMap));
      if (activeLordName) localStorage.setItem(ACTIVE_LORD_KEY, activeLordName);
    } catch (e) {}
  }

  // v4.4 修正：存檔僅保存本機，絕不再對排行榜網址亂送 POST，確保排行榜零垃圾資料！
  function syncLordToCloud() {
    persistLordsLocal();
  }

  function getHeroMetaLv(heroId) {
    const l = getActiveLord();
    return Math.max(1, Number((l.heroMetaLv && l.heroMetaLv[heroId]) || 1));
  }

  const DEV_PW = "888888";
  const DEV_CFG_KEY = "dogGuanyu_dev_cfg_v75";
  const WIPE_TS_KEY = "dogGuanyu_wipe_ts";
  const WIPE_SELF_KEY = "dogGuanyu_wipe_self_ts";
  let isWipingAll = false;
  let lastCloudSyncTs = 0;

  function hasAnyLocalPlayerData() {
    try {
      const rawLords = localStorage.getItem(LORDS_KEY);
      const hasLords = Boolean(rawLords && rawLords !== "{}");
      const rawLb = localStorage.getItem(LB_KEY);
      const hasLb = Boolean(rawLb && rawLb !== "[]");
      return Boolean(hasLords || localStorage.getItem(ACTIVE_LORD_KEY) || localStorage.getItem(OLD_CAMP_KEY) || hasLb);
    } catch (e) {
      return false;
    }
  }
  const bootHadLocalData = hasAnyLocalPlayerData();
  // 🧹 v10.4.4 啟動自動掃除舊版殘留 localStorage 垃圾鍵，不讓手機累積過期廢檔！
  (function cleanupLegacyLocalStorage() {
    try {
      const obsoleteKeys = ["dogGuanyu_lb_v30", "dogGuanyu_lb_v44", "dogGuanyu_lb_v75", "dogGuanyu_tutSeen_v61_"];
      for (const k of obsoleteKeys) localStorage.removeItem(k);
      if (localStorage.getItem(LORDS_KEY)) localStorage.removeItem(OLD_CAMP_KEY);
    } catch (e) {}
  })();
  let devCfg = { hpMul: 1.0, dropMul: 1.0, meritMul: 1.0, spawnMul: 1.0, forceUnlockAll: false };
  try {
    const _dc = JSON.parse(localStorage.getItem(DEV_CFG_KEY) || "null");
    if (_dc && typeof _dc === "object") devCfg = { ...devCfg, ..._dc };
  } catch (e) {}
  function saveDevCfg() {
    try { localStorage.setItem(DEV_CFG_KEY, JSON.stringify(devCfg)); } catch (e) {}
  }

  function getMetaUpgradeCost(curLv) {
    return Math.round(28 + (curLv - 1) * 20 + Math.pow(Math.max(0, curLv - 4), 1.48) * 6);
  }

  // ✨ v7.0 封頂神化造型切換（練武堂 Lv.30 永久解鎖，並支援「✨ 神化試穿」搶先驗收全 22 位封頂外觀！）
  function isHeroUsingMaxSkin(heroId) {
    const l = getActiveLord();
    const pref = l.skinPref && l.skinPref[heroId];
    if (pref === "classic") return false;
    if (l.previewMaxSkins) return true;
    return getHeroMetaLv(heroId) >= ECON.maxMetaLv;
  }

  function getHeroDisplaySprite(heroId) {
    const h = HEROES[heroId];
    const base = (h && h.sprite) || heroId;
    return isHeroUsingMaxSkin(heroId) ? (base + "_max") : base;
  }

  function getSoldierDisplaySprite(soldierId) {
    const lv = state.classTiers[soldierId] || 1;
    if (lv >= 5) return soldierId + "_t5";
    if (lv >= 3) return soldierId + "_t3";
    return soldierId;
  }

  function renderUiIconImg(spriteKey, fallbackEmoji, cls) {
    const base = spriteKey && SPRITE_PATHS && SPRITE_PATHS[spriteKey];
    if (!base) return `<span>${fallbackEmoji || ""}</span>`;
    return `<img class="${cls || "uiIcoImg"}" src="${base}.png?img=980" alt="" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'"><span style="display:none">${fallbackEmoji || ""}</span>`;
  }

  function renderItemImgHtml(eqDef, cls) {
    if (!eqDef) return "";
    const url = getEquipImgUrl(eqDef);
    if (!url) return `<span class="${cls || "eqIco"}">${eqDef.icon}</span>`;
    return `<img class="${cls || "eqIconImg"}" src="${url}" alt="${eqDef.name}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline'"><span class="eqFallbackIco" style="display:none">${eqDef.icon}</span>`;
  }

  // =========================================================
  // 🗡️ v5.1 神兵坐騎兵法裝備系統（小技能全面移入裝備特技！）
  // =========================================================
  const FORGE_MEAT_COST = 80;

  const SHARD_EXCHANGE_COST = 50;
  const SHARD_EPIC_COST = 30;

  function ensureLordEquipData(l) {
    if (!l) return;
    if (!l.equip || typeof l.equip !== "object") l.equip = {};
    if (!Array.isArray(l.bag)) l.bag = [];
    if (typeof l.shards !== "number" || isNaN(l.shards)) l.shards = 6; // 開局贈送 6 片武魂殘片
    if (typeof l.iron !== "number" || isNaN(l.iron)) l.iron = 10;     // 開局贈送 10 塊百煉玄鐵
    if (!Array.isArray(l.clearedFactions)) l.clearedFactions = [];
    if (!Array.isArray(l.unlockedEquips)) l.unlockedEquips = [...(STAGE_UNLOCK_EQUIPS[1] || [])];
    if (!Array.isArray(l.defeatedRivals)) l.defeatedRivals = [];
    if (!Array.isArray(l.seenRivalsA)) l.seenRivalsA = [];
    if (!l.bountyTargetId) l.bountyTargetId = "boss_bear";
    if (!l.modeBDiff || !MODE_B_DIFFS[l.modeBDiff]) l.modeBDiff = "normal";
    if (!l.techs || typeof l.techs !== "object") l.techs = {};
    if (typeof l.pityB !== "number" || isNaN(l.pityB)) l.pityB = 0;
    if (typeof l.lubuTrialCleared !== "boolean") l.lubuTrialCleared = false;
    // 🔒 v9.4 若未達成終極四重條件，安全把舊存檔掛在呂布身上的裝備卸回背包（絕不吞裝！）
    if (!l.lubuTrialCleared && !devCfg.forceUnlockAll && l.equip && l.equip.lubu) {
      l.equip.lubu = { weapon: null, mount: null, book: null };
    }
    if (!l.lubuTrialCleared && !devCfg.forceUnlockAll && l.bountyTargetId === "rival_lubu") {
      l.bountyTargetId = "boss_bear";
    }
    if (typeof l.demonGuanyuTrialCleared !== "boolean") l.demonGuanyuTrialCleared = false;
    if (!Array.isArray(l.journeyClaimed)) l.journeyClaimed = [];
    if (!l.modeBClears || typeof l.modeBClears !== "object") l.modeBClears = { normal: 0, elite: 0, asura: 0 };
    if (typeof l.syncPin !== "string") l.syncPin = "";
    if (typeof l.autoCloudSync !== "boolean") l.autoCloudSync = true;
    if (!l.skillTree || typeof l.skillTree !== "object") l.skillTree = {};
    if (!l.heroTrees || typeof l.heroTrees !== "object") l.heroTrees = {};
    if (window.TD_SKILLTREE && !l.heroTreeSpMigrated) window.TD_SKILLTREE.migrateOldTechs(l, true);
    if (l.heroTreeSpMigrated) {
      if (l.techs && Object.keys(l.techs).length) l.techs = {};
      if (l.skillTree && Object.keys(l.skillTree).length) l.skillTree = {};
    }
    if (!l.demonGuanyuTrialCleared && !devCfg.forceUnlockAll && l.equip && l.equip.demon_guanyu) {
      l.equip.demon_guanyu = { weapon: null, mount: null, book: null };
    }
    if (!l.demonGuanyuTrialCleared && !devCfg.forceUnlockAll && l.bountyTargetId === "rival_demon_guanyu") {
      l.bountyTargetId = "boss_bear";
    }
    const mustStarters = ["eq_w_shred", "eq_w_bow_std", "eq_w_fan_std", "eq_m_warhorse", "eq_b_jinfan"];
    if (l.bag.length === 0) {
      for (const sid of mustStarters) {
        const sDef = getEquipDef(sid);
        l.bag.push({ id: sid, star: 1, affixes: sDef ? rollEquipAffixes(sDef, "normal") : [] });
      }
    } else {
      for (const sid of ["eq_w_bow_std", "eq_w_fan_std"]) {
        if (!l.bag.some(x => x.id === sid)) {
          const sDef = getEquipDef(sid);
          if (sDef) l.bag.push({ id: sid, star: 1, affixes: rollEquipAffixes(sDef, "normal") });
        }
      }
      for (const item of l.bag) {
        if (!Array.isArray(item.affixes) || item.affixes.length === 0) {
          const bDef = getEquipDef(item.id);
          if (bDef) item.affixes = rollEquipAffixes(bDef, "normal");
        }
      }
    }
  }


  // 🏛️ v8.4 三國軍政科技樹：讀寫、升級與全局加成
  function getLordTechLv(techId) {
    const l = getActiveLord();
    if (!l) return 0;
    ensureLordEquipData(l);
    return Math.max(0, Math.min(10, Number(l.techs[techId]) || 0));
  }
  function getTechNextCost(tech) {
    const lv = getLordTechLv(tech.id);
    if (lv >= tech.maxLv) return 0;
    return tech.baseCost + lv * tech.stepCost;
  }
  function getTechBonuses() {
    if (window.TD_SKILLTREE) {
      return window.TD_SKILLTREE.computeBonuses(getActiveLord());
    }
    return {
      atkAdd: getLordTechLv("tech_atk") * 0.04,
      hpAdd: getLordTechLv("tech_hp") * 0.05,
      redAdd: getLordTechLv("tech_hp") * 0.01,
      startGoldAdd: getLordTechLv("tech_gold") * 15,
      rageAdd: getLordTechLv("tech_rage") * 0.05,
      critAdd: getLordTechLv("tech_crit") * 0.015,
      critMAdd: getLordTechLv("tech_crit") * 0.05,
      meatMeritAdd: getLordTechLv("tech_meat") * 0.06
    };
  }


  // 📊 v9.1 五項軍團戰力總評分（裸裝基準 = 100 分｜透明計算練武堂・神兵・科技・陣營・星數！）
  function calcArmyPowerScore(factionOverride) {
    const l = getActiveLord();
    if (!l) return { total: 100, meta: 0, equip: 0, tech: 0, roster: 0, stars: 0 };
    ensureLordEquipData(l);
    const fac = factionOverride || state.faction || "shu";
    const facHeroes = getPlayableFactionHeroes(fac);

    // 1. 練武堂平均等級分
    let sumLv = 0;
    for (const h of facHeroes) sumLv += Math.max(0, getHeroMetaLv(h.id) - 1);
    const meta = Math.round((sumLv / Math.max(1, facHeroes.length)) * 5);

    // 2. 神兵裝備品質與星等分（計算本國已穿戴裝備）
    const rPts = { common: 2, rare: 4, epic: 7, legend: 11 };
    let equip = 0;
    for (const h of facHeroes) {
      const eqMap = l.equip && l.equip[h.id];
      if (!eqMap) continue;
      for (const slot of ["weapon", "mount", "book"]) {
        const eid = eqMap[slot];
        if (!eid) continue;
        const def = getEquipDef(eid);
        const bagIt = l.bag.find(b => b.id === eid);
        if (def && bagIt) equip += (rPts[def.rarity] || 2) + Math.round(Math.max(0, (bagIt.star || 1) - 1) * 1.5);
      }
    }

    // 3. 軍政科技分
    let techLvs = 0;
    if (window.TD_SKILLTREE) techLvs = window.TD_SKILLTREE.getTotalPoints(l);
    else for (const tc of (MILITARY_TECHS || [])) techLvs += getLordTechLv(tc.id);
    const tech = Math.round(techLvs * 2.5);

    // 4. 陣營與客卿解鎖分
    const extraFacs = Math.max(0, (l.clearedFactions ? l.clearedFactions.length : 0));
    const roster = Math.min(2, extraFacs) * 10 + (isGuestLubuUnlocked() ? 20 : 0) + (isGuestDemonGuanyuUnlocked() ? 15 : 0);

    // 5. 征戰星數分
    const starSum = STAGES.reduce((s, st) => s + ((l.stars && l.stars[st.id]) || 0), 0);
    const stars = starSum * 2;

    return { total: 100 + meta + equip + tech + roster + stars, meta, equip, tech, roster, stars };
  }

  // ⛰️ v10.0.1 修正動態難度陷阱：
  // 1) 尚未通關的關卡「100% 鎖定固定難度 (1.00x)」，出去練等／換裝回來保證實打實變強、絕不倒扣！
  // 2) 已通關關卡回頭複習時，超出建議戰力 1.35 倍以上才啟動極溫和動態加壓 (0.22x，上限 1.80x)！
  function getModeADynamicScale(stageObj) {
    const st = stageObj || state.stage;
    if (!st) return { mul: 1.0, curP: 100, recP: 100, overPct: 0 };
    const p = calcArmyPowerScore();
    const recP = st.recPower || 100;
    const l = getActiveLord();
    const clearedBefore = !!(l && l.stars && (l.stars[st.id] || 0) >= 1);
    if (!clearedBefore) return { mul: 1.0, curP: p.total, recP, overPct: 0 };
    const safeThresh = Math.round(recP * 1.35);
    if (p.total <= safeThresh) return { mul: 1.0, curP: p.total, recP, overPct: 0 };
    const overRatio = (p.total - safeThresh) / recP;
    const mul = Math.min(1.80, 1 + overRatio * 0.22);
    return { mul, curP: p.total, recP, overPct: Math.round((mul - 1) * 100) };
  }

  function stageHasEnemyTrait(traitId) {
    if (state.gameMode !== "A" || !state.stage || !Array.isArray(state.stage.enemyTraits)) return false;
    return state.stage.enemyTraits.includes(traitId);
  }

  // ⚡ v8.4 神兵庫「一鍵最佳配裝」：依當前陣營全武將職責自動分發最高評分武器／坐騎／兵書！
  function autoEquipBestForFaction(factionId) {
    const l = getActiveLord();
    if (!l) return 0;
    ensureLordEquipData(l);
    const heroes = getPlayableFactionHeroes(factionId || state.faction);
    if (!heroes.length || !l.bag.length) return 0;
    const rarityScore = { legend: 400, epic: 260, rare: 150, common: 80 };
    const usedEq = new Set();
    const ordered = [...heroes].sort((a, b) => (a.isSupport ? 1 : 0) - (b.isSupport ? 1 : 0) || (b.cost || 0) - (a.cost || 0));
    let equippedCnt = 0;
    for (const h of ordered) {
      if (!l.equip[h.id]) l.equip[h.id] = { weapon: null, mount: null, book: null };
      const metaLv = getHeroMetaLv(h.id);
      for (const slot of ["weapon", "mount", "book"]) {
        let bestId = null, bestSc = -1;
        for (const bagItem of l.bag) {
          if (usedEq.has(bagItem.id)) continue;
          const def = getEquipDef(bagItem.id);
          if (!def || def.slot !== slot) continue;
          const ev = evalEquipForHero(def, h.id, metaLv);
          if (!ev.allowed) continue;
          let sc = (rarityScore[def.rarity] || 80) + (bagItem.star || 1) * 45;
          if (ev.isOverweight) sc -= 220;
          if (def.sigHero && def.sigHero.includes(h.id)) sc += 450;
          sc += calcAffixScore(bagItem.affixes);
          if (h.isSupport && (def.healAdd || def.shieldAdd || def.auraAdd)) sc += 180;
          if (!h.isSupport && (def.dmgAdd || def.critAdd || def.rateAdd)) sc += 90;
          if (sc > bestSc) { bestSc = sc; bestId = bagItem.id; }
        }
        if (bestId) {
          const prevOwner = findEquipOwner(bestId);
          if (prevOwner && prevOwner !== h.id && l.equip[prevOwner]) l.equip[prevOwner][slot] = null;
          l.equip[h.id][slot] = bestId;
          usedEq.add(bestId);
          equippedCnt++;
        }
      }
    }
    persistLordsLocal();
    recalcBondsAndStats();
    playSfx("build");
    return equippedCnt;
  }

  // 🌋🔴 v8.4 關卡專屬環境機關 ＋ 魔王二階段紅圈預警大招引擎
  function initStageMechanic(st) {
    if (!st) return null;
    if (st.id === "bamboo_coil" || st.id === "maple_fort") return { kind: "mist", cd: 14.0, activeTimer: 0 };
    if (st.id === "snow_pass") return { kind: "frost", cd: 16.0, activeTimer: 0 };
    if (st.id === "red_cliff") return { kind: "fireship", cd: 12.0, chargeTimer: 0 };
    return null;
  }

  function triggerScreenFeedback(shakeAmt, hitstopSec) {
    state.screenShake = Math.max(state.screenShake || 0, shakeAmt || 3.5);
    if (hitstopSec > 0) state.hitstopTimer = Math.max(state.hitstopTimer || 0, Math.min(0.05, hitstopSec));
  }

  function spawnBossTelegraph(boss) {
    if (!boss || boss.dead) return;
    const cfg = BOSS_TELEGRAPH_SKILLS && BOSS_TELEGRAPH_SKILLS[boss.type];
    if (!cfg) return;
    const pool = state.towers.filter(t => !t.isSidelineMonarch && !(t.respawnTimer > 0) && !(t.downTimer > 0) && !t.isEscort);
    if (!pool.length) return;
    const heroes = pool.filter(t => !t.isSoldier);
    const pickPool = heroes.length ? heroes : pool;
    const tgt = pickPool[Math.floor(Math.random() * pickPool.length)];
    const tx = Math.max(115, Math.min(MAP_W - 115, tgt.x));
    const ty = Math.max(240, Math.min(state.gameMode === "B" ? 900 : 1080, tgt.y));
    const targetsAtStart = pool.filter(t => Math.hypot(t.x - tx, t.y - ty) <= cfg.radius).map(t => t.id);

    state.bossTelegraphs.push({
      id: state.nextEntityId++,
      bossId: boss.id,
      bossType: boss.type,
      name: cfg.name,
      icon: cfg.icon,
      x: tx, y: ty,
      radius: cfg.radius,
      timer: cfg.windup,
      total: cfg.windup,
      dmgMul: cfg.dmgMul,
      stunDur: cfg.stunDur,
      leaveFire: !!cfg.leaveFire,
      initialTargetIds: targetsAtStart
    });
    playSfx("panic");
    addFloatText(boss.x, boss.y - 96, `${cfg.icon} 蓄力【${cfg.name}】!`, "#ff5c6c", 16, true);
    showToast(state.gameMode === "B"
      ? `🔴 警告！${cfg.icon}${cfg.name} 紅圈預警（${cfg.windup}s）— 快開「🛡️ 盾兵固守」硬扛反震！`
      : `🔴 警告！${cfg.icon}${cfg.name} 紅圈預警（${cfg.windup}s）— 快幫圈內武將「🏃 移防」閃避！`, "", true);
  }

  function updateStageMechanicsAndTelegraphs(step) {
    if (state.phase !== "battle") return;

    const sm = state.stageMech;
    if (state.gameMode === "A" && sm && sm.kind) {
      if (sm.kind === "mist") {
        if (sm.activeTimer > 0) {
          sm.activeTimer = Math.max(0, sm.activeTimer - step);
        } else {
          sm.cd -= step;
          if (sm.cd <= 0 && state.enemies.length > 0) {
            sm.cd = 18.0;
            sm.activeTimer = 5.5;
            for (const e of state.enemies) {
              if (!e.dead && !((getEnemyDef(e.type) || {}).boss) && !e.isRival && e.y >= 340 && e.y <= 900) {
                e.hasteTimer = Math.max(e.hasteTimer || 0, 4.0);
              }
            }
            addFloatText(400, 520, "🍁 迷霧疾風！中路敵軍加速 4s！", "#f0c896", 16, true);
          }
        }
      } else if (sm.kind === "frost") {
        if (sm.activeTimer > 0) {
          sm.activeTimer = Math.max(0, sm.activeTimer - step);
        } else {
          sm.cd -= step;
          if (sm.cd <= 0 && state.enemies.length > 0) {
            sm.cd = 20.0;
            sm.activeTimer = 4.2;
            for (const e of state.enemies) {
              if (!e.dead && e.onSlip) {
                e.slowTimer = Math.max(e.slowTimer || 0, 4.0);
                e.slowFactor = Math.max(e.slowFactor || 0, 0.38);
              }
            }
            addFloatText(400, 520, "❄️ 寒松凍潮！冰道敵軍急緩 38%！", "#9eeeff", 16, true); playSfx("ice");
          }
        }
      } else if (sm.kind === "fireship") {
        if (sm.chargeTimer > 0) {
          sm.chargeTimer -= step;
          if (sm.chargeTimer <= 0) {
            sm.chargeTimer = 0;
            const fx = 400, fy = 665, fr = 165;
            state.skillFx.push({ kind: "fireNova", x: fx, y: fy, radius: fr, life: 0.55, maxLife: 0.55 });
            addRing(fx, fy, fr, "#ff7832", 5.5);
            triggerScreenFeedback(5.2, 0.03);
            playSfx("fire");
            let hitN = 0;
            for (const e of state.enemies) {
              if (e.dead || e.spawnInvuln > 0) continue;
              if (Math.hypot(e.x - fx, e.y - fy) <= fr) {
                const isB = !!((getEnemyDef(e.type) || {}).boss || e.isRival);
                const fdmg = Math.max(120, e.maxHp * (isB ? 0.08 : 0.22));
                applyBurn(e, Math.max(45, fdmg * 0.25), 5.0, state.towers[0] || null);
                damageEnemy(e, fdmg, "true", state.towers[0] || null, true, { silent: true, noCombo: true });
                hitN++;
              }
            }
            addFloatText(fx, fy - 76, hitN > 0 ? `🔥 赤壁火船連爆！燒中 ${hitN} 敵！` : "🔥 赤壁火船爆裂！", "#ff9e3d", 18, true);
          }
        } else {
          sm.cd -= step;
          if (sm.cd <= 0 && state.enemies.length > 0) {
            sm.cd = 16.0;
            sm.chargeTimer = 2.2;
            playSfx("panic");
          }
        }
      }
    }

    for (const e of state.enemies) {
      if (e.dead || e.spawnInvuln > 0) continue;
      if (!BOSS_TELEGRAPH_SKILLS || !BOSS_TELEGRAPH_SKILLS[e.type]) continue;
      if (!e.enraged && e.hp > e.maxHp * 0.65) continue;
      if (typeof e.telegraphCd !== "number") e.telegraphCd = 3.5;
      e.telegraphCd -= step;
      if (e.telegraphCd <= 0 && state.bossTelegraphs.length < 2) {
        e.telegraphCd = 11.5;
        spawnBossTelegraph(e);
      }
    }

    for (let i = state.bossTelegraphs.length - 1; i >= 0; i--) {
      const tg = state.bossTelegraphs[i];
      const boss = state.enemies.find(e => !e.dead && e.id === tg.bossId);
      if (!boss) { state.bossTelegraphs.splice(i, 1); continue; }
      tg.timer -= step;
      if (tg.timer > 0) continue;

      state.bossTelegraphs.splice(i, 1);
      state.skillFx.push({ kind: "fireNova", x: tg.x, y: tg.y, radius: tg.radius, life: 0.48, maxLife: 0.48 });
      addRing(tg.x, tg.y, tg.radius, "#ff3b52", 5.5);
      triggerScreenFeedback(5.8, 0.035);
      playSfx("ult");

      const bDef = getEnemyDef(boss.type) || {};
      const baseRaw = Math.round((bDef.atkDmg || 95) * tg.dmgMul * (1 + state.stage.index * 0.12));
      const inZone = state.towers.filter(u => !u.isSidelineMonarch && !(u.respawnTimer > 0) && !(u.downTimer > 0) && !u.isEscort && Math.hypot(u.x - tg.x, u.y - tg.y) <= tg.radius);

      if (state.gameMode === "A") {
        let dodged = 0;
        for (const tid of (tg.initialTargetIds || [])) {
          const u = state.towers.find(x => x.id === tid && !x.isSoldier);
          if (u && Math.hypot(u.x - tg.x, u.y - tg.y) > tg.radius) {
            u.rage = Math.min(100, (u.rage || 0) + 15);
            addFloatText(u.x, u.y - 84, "✨完美閃避 +15%怒!", "#8effca", 15, true);
            dodged++;
          }
        }
        if (dodged > 0) playSfx("meat");
      }

      const wallCounter = (state.gameMode === "B" && state.shieldWallOn);
      for (const u of inZone) {
        if (wallCounter) {
          damageFriendlyUnit(u, Math.round(baseRaw * 0.22), boss);
        } else {
          damageFriendlyUnit(u, baseRaw, boss);
          if (!u.isSoldier && state.gameMode === "A") {
            u.distractTimer = Math.max(u.distractTimer || 0, tg.stunDur);
          }
        }
      }
      if (wallCounter && inZone.length > 0) {
        addFloatText(tg.x, tg.y - 72, "🛡️ 鐵壁盾牆硬扛反震!", "#8effca", 17, true);
        damageEnemy(boss, Math.max(180, boss.maxHp * 0.05), "true", inZone[0], true, { silent: true });
        applyStun(boss, 1.0);
      }
      if (tg.leaveFire) {
        state.groundZones.push({ id: state.nextEntityId++, kind: "lava", ownerId: 0, owner: null, x: tg.x, y: tg.y, r: tg.radius * 0.72, life: 4.0, tick: 0.4 });
      }
    }
  }

  // ⚡🔥 v8.4 羈絆合體無雙偵測與施放！
  // 🔒 v9.6.5 模式 A 無雙解鎖條件：必須升至滿級 Lv.5 才開放無雙與合體無雙（模式 B 維持原本規則）
  function canHeroUseUltA(t) {
    if (!t || t.isSoldier) return false;
    if (state.gameMode !== "A") return true;
    return (t.level || 1) >= (ECON.maxLevel || 5);
  }

  function findReadyBondCombo() {
    if (!state.enemies.length || state.phase !== "battle") return null;
    const readyHeroes = state.towers.filter(t => !t.isSoldier && !t.isSidelineMonarch && !(t.respawnTimer > 0) && !(t.downTimer > 0) && canHeroUseUltA(t) && (t.rage || 0) >= 100 && !t.ultDash);
    if (readyHeroes.length < 2) return null;
    for (const c of (BOND_COMBO_ULTS || [])) {
      if (c.requireAll) {
        if (c.requireAll.every(rid => readyHeroes.some(h => h.heroId === rid))) {
          const matched = c.requireAll.map(rid => readyHeroes.find(h => h.heroId === rid)).filter(Boolean);
          return { combo: c, heroes: matched };
        }
      } else if (c.requireAny) {
        if (c.requireAny.some(rid => readyHeroes.some(h => h.heroId === rid))) {
          return { combo: c, heroes: readyHeroes.slice(0, 3) };
        }
      } else if (c.faction) {
        const facReady = readyHeroes.filter(h => (HEROES[h.heroId] || {}).faction === c.faction);
        if (facReady.length >= (c.minReady || 2)) {
          return { combo: c, heroes: facReady.slice(0, 3) };
        }
      }
    }
    return null;
  }

  function triggerBondComboUlt(comboPack) {
    if (!comboPack || !comboPack.combo || !comboPack.heroes || comboPack.heroes.length < 2) return false;
    const { combo, heroes } = comboPack;
    const alive = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
    if (!alive.length) return false;

    let sumPower = 0;
    for (const h of heroes) {
      h.rage = 0;
      sumPower += (h.effDmg || 60);
      addRing(h.x, h.y, 110, combo.color, 5);
    }
    const lead = heroes[0];
    const baseBurst = Math.max(480, sumPower * 5.2);

    state.comboUltFx = { name: combo.name, icon: combo.icon, color: combo.color, life: 1.35, maxLife: 1.35 };
    triggerScreenFeedback(6.5, 0.045);
    playSfx("ult");

    for (const e of alive) {
      if (e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 7.0); }
      if (combo.id === "combo_shu") {
        e.armorBrokenTimer = Math.max(e.armorBrokenTimer || 0, 7.0); e.armorBreakVal = Math.max(e.armorBreakVal || 0, 0.80);
        e.magBrokenTimer = Math.max(e.magBrokenTimer || 0, 7.0); e.magBreakVal = Math.max(e.magBreakVal || 0, 0.65);
        applyStun(e, 2.5);
        damageEnemy(e, baseBurst * 1.05, "true", lead, true, { silent: true, isUlt: true });
      } else if (combo.id === "combo_wei") {
        e.slowTimer = Math.max(e.slowTimer || 0, 4.5); e.slowFactor = Math.max(e.slowFactor || 0, 0.60);
        applyStun(e, 1.5);
        damageEnemy(e, baseBurst, "true", lead, true, { silent: true, isUlt: true });
      } else if (combo.id === "combo_twinguanyu") {
        e.armorBrokenTimer = Math.max(e.armorBrokenTimer || 0, 7.5); e.armorBreakVal = Math.max(e.armorBreakVal || 0, 0.75);
        damageEnemy(e, baseBurst * 1.28, "true", lead, true, { silent: true, isUlt: true, shredShield: true });
        if (!e.dead && e.hp / Math.max(1, e.maxHp) <= (((getEnemyDef(e.type) || {}).boss || e.isRival) ? 0.11 : 0.24)) {
          e.hp = 0; killEnemy(e, lead);
        }
      } else if (combo.id === "combo_wu") {
        applyBurn(e, Math.max(65, baseBurst * 0.14), 6.5, lead);
        damageEnemy(e, baseBurst * (e.burnTimer > 0 ? 1.25 : 1.05), "true", lead, true, { silent: true, isUlt: true });
      } else {
        damageEnemy(e, baseBurst * 1.15, "true", lead, true, { silent: true, isUlt: true });
        if (!e.dead && e.hp / Math.max(1, e.maxHp) <= (((getEnemyDef(e.type) || {}).boss || e.isRival) ? 0.10 : 0.18)) {
          e.hp = 0; killEnemy(e, lead);
        }
      }
      addSparks(e.x, e.y - 26, combo.color, 6);
    }

    if (combo.id === "combo_shu") {
      for (const u of state.towers) { u.downTimer = 0; u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.45)); }
    } else if (combo.id === "combo_wei") {
      for (const u of state.towers) { u.shieldHp = Math.min(u.maxHp, (u.shieldHp || 0) + Math.round(u.maxHp * 0.40)); }
    }

    const hNames = heroes.map(h => (HEROES[h.heroId] || {}).name || "武將").join("＋");
    showToast(`⚡ 【合體無雙・${combo.name}】${hNames} 聯手爆發全場！`, "cardDrop", true);
    updateHud();
    return true;
  }

  function addLordShards(n) {
    if (n <= 0 || !activeLordName || !lordsMap[activeLordName]) return;
    ensureLordEquipData(lordsMap[activeLordName]);
    lordsMap[activeLordName].shards = Math.floor((lordsMap[activeLordName].shards || 0) + n);
    persistLordsLocal();
  }

  function addLordIron(n) {
    if (n <= 0 || !activeLordName || !lordsMap[activeLordName]) return;
    ensureLordEquipData(lordsMap[activeLordName]);
    lordsMap[activeLordName].iron = Math.floor((lordsMap[activeLordName].iron || 0) + n);
    persistLordsLocal();
  }

  function isFactionUnlocked(fid) {
    if (fid === "shu") return true;
    const l = getActiveLord();
    ensureLordEquipData(l);
    if (devCfg.forceUnlockAll || l.unlockAllTest) return true;
    const cf = l.clearedFactions || [];
    const totalStars = STAGES.reduce((s, st) => s + ((l.stars && l.stars[st.id]) || 0), 0);
    if (fid === "wei") return cf.includes("shu") || totalStars >= 1;
    if (fid === "wu")  return cf.includes("wei") || totalStars >= 4;
    return true;
  }

  // 👹 v9.4 傳奇隱藏武將「呂布」四重終極解鎖進度（全遊戲最難取得！）
  function getLubuUnlockProgress(lordOpt) {
    const l = lordOpt || getActiveLord();
    if (l) ensureLordEquipData(l);
    const starsMap = (l && l.stars) || {};
    const stagesCleared = STAGES.filter(st => (starsMap[st.id] || 0) >= 1).length;
    const totalStars = STAGES.reduce((s, st) => s + (starsMap[st.id] || 0), 0);
    const cf = (l && Array.isArray(l.clearedFactions)) ? l.clearedFactions : [];
    const factionsCleared = ["shu", "wei", "wu"].filter(fid => cf.includes(fid)).length;
    const prereqMet = (stagesCleared >= STAGES.length) && (totalStars >= 12) && (factionsCleared >= 3);
    const trialCleared = !!(l && l.lubuTrialCleared);
    return {
      stagesCleared, stagesNeed: STAGES.length,
      totalStars, starsNeed: 12,
      factionsCleared, factionsNeed: 3,
      prereqMet,
      trialCleared,
      unlocked: !!(devCfg.forceUnlockAll || (prereqMet && trialCleared))
    };
  }

  function isGuestLubuUnlocked() {
    if (devCfg.forceUnlockAll) return true;
    return getLubuUnlockProgress().unlocked;
  }

  // 🩸 v9.8 次終極隱藏武將「魔關羽」解鎖進度（原版關羽 Lv.10 ＋ 通關模式 A 第 3 章 → 解封試煉 → 菁英以上斬殺！）
  function getDemonGuanyuUnlockProgress(lordOpt) {
    const l = lordOpt || getActiveLord();
    if (l) ensureLordEquipData(l);
    const starsMap = (l && l.stars) || {};
    const stagesCleared = STAGES.filter(st => (starsMap[st.id] || 0) >= 1).length;
    const stage3Cleared = (starsMap["maple_fort"] || 0) >= 1 || stagesCleared >= 3;
    const guanyuLv = Math.max(1, Number((l && l.heroMetaLv && l.heroMetaLv.guanyu) || 1));
    const prereqMet = (guanyuLv >= 10) && stage3Cleared;
    const trialCleared = !!(l && l.demonGuanyuTrialCleared);
    return {
      guanyuLv, guanyuNeed: 10,
      stagesCleared, stagesNeed: 3,
      stage3Cleared,
      prereqMet,
      trialCleared,
      unlocked: !!(devCfg.forceUnlockAll || (prereqMet && trialCleared))
    };
  }

  function isGuestDemonGuanyuUnlocked() {
    if (devCfg.forceUnlockAll) return true;
    return getDemonGuanyuUnlockProgress().unlocked;
  }

  // 🔒 v10.0.3 嚴格規則：僅於「模式 A 遭遇／擊退過」或「模式 A 已通關該陣營」的宿命武將，才能在模式 B 登場或設為討伐目標！
  function isRivalUnlockedForModeB(rid, lordOpt) {
    if (devCfg.forceUnlockAll) return true;
    const l = lordOpt || getActiveLord();
    if (!l) return false;
    ensureLordEquipData(l);
    if ((l.seenRivalsA || []).includes(rid)) return true;
    if ((l.defeatedRivals || []).includes(rid)) return true;
    const rDef = RIVALS[rid];
    if (rDef && rDef.faction && rDef.faction !== "neutral") {
      if ((l.clearedFactions || []).includes(rDef.faction)) return true;
    }
    return false;
  }

  function getUnlockedModeBRivalPool(excludeFaction) {
    return Object.values(RIVALS).filter(r =>
      r.id !== "rival_lubu" &&
      r.id !== "rival_demon_guanyu" &&
      r.faction !== excludeFaction &&
      isRivalUnlockedForModeB(r.id)
    );
  }

  function isBountyUnlocked(bDef) {
    if (!bDef) return false;
    if (devCfg.forceUnlockAll) return true;
    if (bDef.unlockBy === "default") return true;
    const l = getActiveLord(); ensureLordEquipData(l);
    if (bDef.unlockBy === "lubu_trial") {
      return getLubuUnlockProgress(l).prereqMet;
    }
    if (bDef.unlockBy === "demon_guanyu_trial") {
      return getDemonGuanyuUnlockProgress(l).prereqMet;
    }
    if (bDef.unlockBy.startsWith("stage:")) {
      const needIdx = Number(bDef.unlockBy.split(":")[1]) || 1;
      const st = STAGES.find(s => s.index === needIdx);
      return !!(st && (l.stars && l.stars[st.id] >= 1));
    }
    if (bDef.unlockBy.startsWith("rival:")) {
      const rid = bDef.unlockBy.split(":")[1];
      return isRivalUnlockedForModeB(rid, l);
    }
    return false;
  }

  function getActiveBountyTarget() {
    const l = getActiveLord(); ensureLordEquipData(l);
    const found = BOUNTY_TARGETS.find(b => b.id === l.bountyTargetId && isBountyUnlocked(b));
    return found || BOUNTY_TARGETS[0];
  }

  function getActiveModeBDiff() {
    const l = getActiveLord(); ensureLordEquipData(l);
    return MODE_B_DIFFS[l.modeBDiff] || MODE_B_DIFFS.normal;
  }

  // 取得目前陣營可用武將清單（若已解鎖客卿鬼神呂布，自動加入三國陣容！）
  function getPlayableFactionHeroes(fid) {
    const list = [...getFactionHeroes(fid)];
    if (isGuestDemonGuanyuUnlocked() && HEROES.demon_guanyu && !list.some(h => h.id === "demon_guanyu")) {
      list.push(HEROES.demon_guanyu);
    }
    if (isGuestLubuUnlocked() && HEROES.lubu && !list.some(h => h.id === "lubu")) {
      list.push(HEROES.lubu);
    }
    return list;
  }

  function getHeroAttrBadge(heroId) {
    const a = getHeroAttrsAt(heroId, getHeroMetaLv(heroId));
    return `💪${a.str} 🧠${a.int} 👑${a.ldr}`;
  }

  function getHeroEquipSlot(heroId, slotId) {
    const l = getActiveLord();
    ensureLordEquipData(l);
    const rec = l.equip[heroId];
    if (!rec || !rec[slotId]) return null;
    const eqId = rec[slotId];
    const def = getEquipDef(eqId);
    const bagIt = l.bag.find(x => x.id === eqId);
    if (!def || !bagIt) return null;
    return { def, star: bagIt.star || 1, affixes: Array.isArray(bagIt.affixes) ? bagIt.affixes : [], bagIt };
  }

  function getHeroEquipList(heroId) {
    const out = [];
    for (const sl of EQUIP_SLOTS) {
      const it = getHeroEquipSlot(heroId, sl.id);
      if (it) out.push(it);
    }
    return out;
  }

  function hasEquipFx(unit, fxId) {
    if (!unit || unit.isSoldier) return false;
    if (unit.equipFxSet) return unit.equipFxSet.has(fxId);
    return getHeroEquipList(unit.heroId).some(it => it.def.fx === fxId);
  }

  function findEquipOwner(eqId) {
    const l = getActiveLord();
    ensureLordEquipData(l);
    for (const hid of Object.keys(l.equip)) {
      const rec = l.equip[hid];
      if (!rec) continue;
      if (rec.weapon === eqId || rec.mount === eqId || rec.book === eqId) return hid;
    }
    return null;
  }

  function renderAffixChipsHtml(affixes, resMul) {
    if (!Array.isArray(affixes) || !affixes.length) return "";
    return `<div class="affixRow">${affixes.map(a => `<span class="afxChip t-${a.tier || "common"}">${formatAffixSingle(a, resMul || 1)}</span>`).join("")}</div>`;
  }

  // ⚖️ v9.3 換裝即時數值強弱計算機（精準比較換裝前後每一項變強▲／變弱▼！）
  function computeHeroPreviewSnapshot(heroId, slotIdOverride, candItemOrNull) {
    const u = HEROES[heroId];
    if (!u) return null;
    const metaLv = getHeroMetaLv(heroId);
    const mb = getMetaStatBonus(metaLv);
    const _tb = getTechBonuses();
    let dmgAdd = 0.10 + mb.dmgAdd + (_tb.atkAdd || 0);
    let rateAdd = mb.rateAdd;
    let rangeAdd = 0;
    let crit = (u.crit || 0) + mb.critAdd + (_tb.critAdd || 0);
    let critMult = 1.85 + (_tb.critMAdd || 0);
    let hpAdd = 0.10 + mb.hpAdd + (_tb.hpAdd || 0);
    let healAdd = 0, rageAdd = 0, bossAdd = 0, shieldAdd = 0, burnAdd = 0, debuffAdd = 0;
    const fxNames = [];

    for (const sl of EQUIP_SLOTS) {
      const it = (sl.id === slotIdOverride) ? candItemOrNull : getHeroEquipSlot(heroId, sl.id);
      if (!it || !it.def) continue;
      const ev = evalEquipForHero(it.def, heroId, metaLv);
      if (!ev.allowed) continue;
      const sm = getEquipStarMul(it.star) * ev.statMul;
      const st = it.def.stats || {};
      if (st.dmgPct) dmgAdd += st.dmgPct * sm;
      if (st.ratePct) rateAdd += st.ratePct * sm;
      if (st.rangePct) rangeAdd += st.rangePct * sm;
      if (st.crit) crit += st.crit * sm;
      if (st.critMult) critMult += st.critMult * sm;
      if (st.hpPct) hpAdd += st.hpPct * sm;
      if (st.healPct) healAdd += st.healPct * sm;
      if (st.ragePct) rageAdd += st.ragePct * sm;
      if (ev.fxActive && it.def.fxName) {
        fxNames.push(it.def.fxName + (ev.fxPower < 1 ? "(70%)" : ""));
      }
      const am = ev.affixMul || 1.0;
      for (const af of (it.affixes || [])) {
        const v = (af.val || 0) * am;
        if (af.key === "dmgPct") dmgAdd += v;
        else if (af.key === "ratePct") rateAdd += v;
        else if (af.key === "rangePct") rangeAdd += v;
        else if (af.key === "crit") crit += v;
        else if (af.key === "critMult") critMult += v;
        else if (af.key === "hpPct") hpAdd += v;
        else if (af.key === "healPct") healAdd += v;
        else if (af.key === "ragePct") rageAdd += v;
        else if (af.key === "bossDmg") bossAdd += v;
        else if (af.key === "shieldDmg") shieldAdd += v;
        else if (af.key === "burnAmp") burnAdd += v;
        else if (af.key === "debuffAmp") debuffAdd += v;
      }
    }

    const baseRng = (MODE_A_RANGE && MODE_A_RANGE[heroId]) || u.range || 220;
    return {
      dmg: Math.round((u.dmg || 50) * (1 + dmgAdd)),
      rate: Number(((u.rate || 0.8) * (1 + rateAdd)).toFixed(2)),
      range: Math.round(baseRng * (1 + rangeAdd)),
      crit: Math.round(Math.min(0.95, crit) * 100),
      critMult: Math.round(critMult * 100),
      hp: Math.round((u.maxHp || 480) * (1 + hpAdd)),
      heal: Math.round(healAdd * 100),
      rage: Math.round(rageAdd * 100),
      boss: Math.round(bossAdd * 100),
      shield: Math.round(shieldAdd * 100),
      burn: Math.round(burnAdd * 100),
      debuff: Math.round(debuffAdd * 100),
      fxNames
    };
  }

  function renderEquipDeltaHtml(heroId, slotId, candItem) {
    const curSlot = getHeroEquipSlot(heroId, slotId);
    const before = computeHeroPreviewSnapshot(heroId, slotId, curSlot);
    const after = computeHeroPreviewSnapshot(heroId, slotId, candItem);
    if (!before || !after) return "";
    const pills = [];
    const addNum = (ico, lbl, dVal, suffix, isFloat) => {
      if (Math.abs(dVal) < (isFloat ? 0.009 : 0.5)) return;
      const up = dVal > 0;
      const valStr = isFloat ? Math.abs(dVal).toFixed(2) : Math.round(Math.abs(dVal));
      pills.push(`<span class="diffPill ${up ? "up" : "down"}">${ico}${lbl}${up ? "+" : "-"}${valStr}${suffix || ""}${up ? "▲" : "▼"}</span>`);
    };
    const isSup = !!(HEROES[heroId] && HEROES[heroId].isSupport);
    if (!isSup) addNum("⚔️", "攻", after.dmg - before.dmg, "", false);
    addNum("⚡", "速", after.rate - before.rate, "", true);
    addNum("🎯", "程", after.range - before.range, "", false);
    if (!isSup) addNum("💥", "暴", after.crit - before.crit, "%", false);
    if (!isSup) addNum("🔥", "暴傷", after.critMult - before.critMult, "%", false);
    addNum("❤️", "血", after.hp - before.hp, "", false);
    if (isSup) addNum("💚", "療盾", after.heal - before.heal, "%", false);
    addNum("🌀", "集怒", after.rage - before.rage, "%", false);
    addNum("👑", "王傷", after.boss - before.boss, "%", false);
    addNum("💎", "碎盾", after.shield - before.shield, "%", false);
    addNum("🔥", "火傷", after.burn - before.burn, "%", false);
    addNum("☠️", "減益", after.debuff - before.debuff, "%", false);

    const metaLv = getHeroMetaLv(heroId);
    const curFx = (curSlot && curSlot.def) ? (curSlot.def.fxName + (evalEquipForHero(curSlot.def, heroId, metaLv).fxPower < 1 ? "(70%)" : "")) : "";
    const newFx = (candItem && candItem.def) ? (candItem.def.fxName + (evalEquipForHero(candItem.def, heroId, metaLv).fxPower < 1 ? "(70%)" : "")) : "";
    if (newFx !== curFx) {
      if (newFx) pills.push(`<span class="diffPill up">✨+${newFx}</span>`);
      if (curFx) pills.push(`<span class="diffPill down">-${curFx}</span>`);
    }
    if (!pills.length) pills.push(`<span class="diffPill same">數值持平</span>`);
    return `<div class="eqDiffRow">${pills.join("")}</div>`;
  }

  function equipItemToHero(heroId, eqId, doSwap) {
    if (!activeLordName || !lordsMap[activeLordName]) return false;
    const l = lordsMap[activeLordName];
    ensureLordEquipData(l);
    const def = getEquipDef(eqId);
    if (!def || !l.bag.some(x => x.id === eqId)) return false;
    const ev = evalEquipForHero(def, heroId, getHeroMetaLv(heroId));
    if (!ev.allowed) {
      showToast(`🚫 ${HEROES[heroId].name} 無法裝備【${def.name}】（${ev.reason}）`, "", true);
      return false;
    }
    if (!l.equip[heroId]) l.equip[heroId] = { weapon: null, mount: null, book: null };
    const oldSelfEqId = l.equip[heroId][def.slot] || null;
    const prevOwner = findEquipOwner(eqId);

    let swappedTxt = "";
    if (prevOwner && prevOwner !== heroId && l.equip[prevOwner]) {
      if (doSwap && oldSelfEqId) {
        const oldDef = getEquipDef(oldSelfEqId);
        const evPrev = oldDef ? evalEquipForHero(oldDef, prevOwner, getHeroMetaLv(prevOwner)) : null;
        if (evPrev && evPrev.allowed) {
          l.equip[prevOwner][def.slot] = oldSelfEqId;
          swappedTxt = `（已與 ${HEROES[prevOwner].name} 互換【${oldDef.name}】）`;
        } else {
          l.equip[prevOwner][def.slot] = null;
          swappedTxt = `（從 ${HEROES[prevOwner].name} 調撥）`;
        }
      } else {
        l.equip[prevOwner][def.slot] = null;
      }
    }

    l.equip[heroId][def.slot] = eqId;
    persistLordsLocal();
    recalcBondsAndStats();
    playSfx("build");
    if (def.slot === "weapon" && ev.isSig) {
      showToast(`🌟 ${HEROES[heroId].name} 喚醒本命專武【${def.name}】！${swappedTxt}`, "cardDrop", true);
    } else if (ev.resonanceReady) {
      showToast(`✨ ${HEROES[heroId].name} 裝備【${def.name}】觸發名將共鳴(+25%詞條)！${swappedTxt}`, "", true);
    } else {
      showToast(`✅ ${HEROES[heroId].name} 已裝備【${def.name}】${swappedTxt}`, "", true);
    }
    return true;
  }

  function unequipHeroSlot(heroId, slotId) {
    if (!activeLordName || !lordsMap[activeLordName]) return;
    const l = lordsMap[activeLordName];
    ensureLordEquipData(l);
    if (l.equip[heroId]) l.equip[heroId][slotId] = null;
    persistLordsLocal();
    recalcBondsAndStats();
    playSfx("coin");
  }

  function grantEquipItem(eqId, opts) {
    opts = opts || {};
    const def = getEquipDef(eqId);
    if (!def || !activeLordName || !lordsMap[activeLordName]) return null;
    const l = lordsMap[activeLordName];
    ensureLordEquipData(l);
    const diffBias = opts.diffBias || (state.gameMode === "B" ? (getActiveModeBDiff().id || "normal") : "normal");
    const newAffixes = rollEquipAffixes(def, diffBias);
    const ex = l.bag.find(x => x.id === eqId);
    if (opts.dropX != null && opts.dropY != null && state.phase === "battle") {
      spawnFloorLootDrop(opts.dropX, opts.dropY, def);
    }
    if (ex) {
      const prevStar = ex.star || 1;
      let dismantled = false;
      if (prevStar < 5) {
        ex.star = prevStar + 1;
      } else {
        const sr = getSalvageReward(def.rarity);
        l.shards = Math.floor((l.shards || 0) + sr.shards);
        l.iron = Math.floor((l.iron || 0) + sr.iron);
        l.meat = Math.floor((l.meat || 0) + sr.meat);
        dismantled = true;
      }
      const oldScore = calcAffixScore(ex.affixes);
      const newScore = calcAffixScore(newAffixes);
      if (newScore > oldScore || opts.alwaysCompare) {
        state.dupCompareQueue.push({ eqId, oldAffixes: [...(ex.affixes || [])], newAffixes });
      }
      persistLordsLocal();
      recalcBondsAndStats();
      state.runLootLog.push({ uid: state.nextEntityId++, eqId, def, star: ex.star, prevStar, isNew: false, dismantled, salvaged: dismantled, affixes: newAffixes });
      return { def, star: ex.star, isNew: false, dismantled, maxedMeat: 0, affixes: newAffixes };
    } else {
      l.bag.push({ id: eqId, star: 1, affixes: newAffixes });
      persistLordsLocal();
      state.runLootLog.push({ uid: state.nextEntityId++, eqId, def, star: 1, prevStar: 0, isNew: true, dismantled: false, salvaged: false, affixes: newAffixes });
      return { def, star: 1, isNew: true, dismantled: false, maxedMeat: 0, affixes: newAffixes };
    }
  }
  // 🔄 v9.3 副詞條洗鍊視窗（消耗 🍖40 鮮肉 + 🔩6 百煉玄鐵，舊 vs 新詞條二選一！）
  function openReforgeAffixModal(eqId, onDone) {
    const l = getActiveLord();
    if (!l) return;
    ensureLordEquipData(l);
    const bagIt = l.bag.find(x => x.id === eqId);
    const def = getEquipDef(eqId);
    if (!bagIt || !def) return;
    const costMeat = 40, costIron = 6;
    if ((l.meat || 0) < costMeat || (l.iron || 0) < costIron) {
      showToast(`材料不足！洗鍊需 🍖${costMeat}鮮肉 ＋ 🔩${costIron}玄鐵`, "", true);
      return;
    }
    l.meat = Math.floor(l.meat - costMeat);
    l.iron = Math.floor(l.iron - costIron);
    const oldAfx = Array.isArray(bagIt.affixes) ? [...bagIt.affixes] : [];
    const newAfx = rollEquipAffixes(def, "elite");
    persistLordsLocal();
    playSfx("meat");

    setModalChoiceLock(true);
    modalTitle.textContent = `🔄 洗鍊詞條・${def.name}`;
    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;text-align:center">已消耗 🍖${costMeat} ＋ 🔩${costIron}！請決定要保留原詞條或套用新詞條：</div>
      <div class="affixCmpGrid">
        <div class="affixCmpCard">
          <b>📌 原本詞條</b>
          ${renderAffixChipsHtml(oldAfx, 1)}
          <button type="button" id="btnKeepOldAfx" class="primaryBtn" style="margin-top:auto;min-height:38px">保留原詞條</button>
        </div>
        <div class="affixCmpCard newCard">
          <b>✨ 新骰詞條</b>
          ${renderAffixChipsHtml(newAfx, 1)}
          <button type="button" id="btnApplyNewAfx" class="primaryBtn" style="margin-top:auto;min-height:38px">套用新詞條</button>
        </div>
      </div>
    `;
    document.getElementById("btnKeepOldAfx").onclick = () => {
      setModalChoiceLock(false);
      modalOverlay.classList.add("hidden");
      showToast(`📌 保留【${def.name}】原本詞條`, "", true);
      if (onDone) onDone();
    };
    document.getElementById("btnApplyNewAfx").onclick = () => {
      bagIt.affixes = newAfx;
      persistLordsLocal();
      recalcBondsAndStats();
      setModalChoiceLock(false);
      modalOverlay.classList.add("hidden");
      showToast(`✨ 已套用【${def.name}】全新副詞條！`, "cardDrop", true);
      if (onDone) onDone();
    };
    modalOverlay.classList.remove("hidden");
  }

  function openNextDupAffixCompareModal() {
    if (!state.dupCompareQueue || !state.dupCompareQueue.length) return;
    const entry = state.dupCompareQueue.shift();
    const l = getActiveLord();
    const bagIt = l && l.bag.find(x => x.id === entry.eqId);
    const def = getEquipDef(entry.eqId);
    if (!bagIt || !def) { openNextDupAffixCompareModal(); return; }

    setModalChoiceLock(false);
    modalTitle.textContent = `🌟 重複神兵高階詞條・${def.name}`;
    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;text-align:center">剛打到的重複【${def.name}】骰出更好的副詞條！要替換嗎？</div>
      <div class="affixCmpGrid">
        <div class="affixCmpCard">
          <b>📌 目前持有</b>
          ${renderAffixChipsHtml(entry.oldAffixes, 1)}
          <button type="button" id="btnDupKeep" class="primaryBtn" style="margin-top:auto;min-height:38px">保留原本</button>
        </div>
        <div class="affixCmpCard newCard">
          <b>🌟 新掉落詞條</b>
          ${renderAffixChipsHtml(entry.newAffixes, 1)}
          <button type="button" id="btnDupTake" class="primaryBtn" style="margin-top:auto;min-height:38px">替換成新詞條</button>
        </div>
      </div>
    `;
    document.getElementById("btnDupKeep").onclick = () => {
      modalOverlay.classList.add("hidden");
      if (state.dupCompareQueue.length) openNextDupAffixCompareModal();
    };
    document.getElementById("btnDupTake").onclick = () => {
      bagIt.affixes = entry.newAffixes;
      persistLordsLocal();
      recalcBondsAndStats();
      playSfx("meat");
      showToast(`🌟 【${def.name}】已繼承更強副詞條！`, "cardDrop", true);
      modalOverlay.classList.add("hidden");
      if (state.dupCompareQueue.length) openNextDupAffixCompareModal();
    };
    modalOverlay.classList.remove("hidden");
  }

  function rollRandomEquip(tier, preferredIds) {
    if (preferredIds && preferredIds.length && Math.random() < 0.65) {
      return preferredIds[Math.floor(Math.random() * preferredIds.length)];
    }
    const lubuOk = isGuestLubuUnlocked();
    const dgOk = isGuestDemonGuanyuUnlocked();
    const all = Object.values(EQUIPMENTS).filter(x => (lubuOk || x.id !== "eq_w_halberd") && (dgOk || x.id !== "eq_w_demonguandao"));
    const r = Math.random();
    let rarity = "rare";
    if (tier === "legend") rarity = r < 0.55 ? "legend" : "epic";
    else if (tier === "boss") rarity = r < 0.30 ? "legend" : (r < 0.78 ? "epic" : "rare");
    else if (tier === "forge") rarity = r < 0.45 ? "epic" : "rare";
    else rarity = r < 0.08 ? "epic" : (r < 0.45 ? "rare" : "common");
    const pool = all.filter(x => x.rarity === rarity);
    const chosen = (pool.length ? pool : all)[Math.floor(Math.random() * (pool.length ? pool.length : all.length))];
    return chosen.id;
  }

  function formatEquipStats(def, star) {
    const m = getEquipStarMul(star);
    const st = def.stats || {};
    const parts = [];
    if (st.dmgPct) parts.push(`攻+${Math.round(st.dmgPct * m * 100)}%`);
    if (st.ratePct) parts.push(`速+${Math.round(st.ratePct * m * 100)}%`);
    if (st.rangePct) parts.push(`程+${Math.round(st.rangePct * m * 100)}%`);
    if (st.crit) parts.push(`暴+${Math.round(st.crit * m * 100)}%`);
    if (st.critMult) parts.push(`暴傷+${Math.round(st.critMult * m * 100)}%`);
    if (st.hpPct) parts.push(`血+${Math.round(st.hpPct * m * 100)}%`);
    if (st.dmgRed) parts.push(`減傷+${Math.round(st.dmgRed * m * 100)}%`);
    if (st.healPct) parts.push(`奶盾+${Math.round(st.healPct * m * 100)}%`);
    if (st.ragePct) parts.push(`充怒+${Math.round(st.ragePct * m * 100)}%`);
    return parts.join(" · ");
  }

  function getRarityLabel(r) {
    return r === "legend" ? "🟡傳說" : r === "epic" ? "🟣史詩" : r === "rare" ? "🔵稀有" : "🟢精良";
  }

  // =========================================================
  // 排行榜系統
  // =========================================================
  let leaderboard = [];
  let cloudLbLoading = false;
  try {
    // v4.4 徹底清除舊版雜亂排行榜資料
    localStorage.removeItem("dogGuanyu_lb_v30"); localStorage.removeItem("dogGuanyu_lb_v44"); localStorage.removeItem("dogGuanyu_lb_v75");
    const rawLb = localStorage.getItem(LB_KEY);
    if (rawLb) leaderboard = JSON.parse(rawLb);
    if (!Array.isArray(leaderboard)) leaderboard = [];
  } catch (e) { leaderboard = []; }

  function getLbCutoffTs() {
    try {
      return Math.max(
        Number(localStorage.getItem(WIPE_TS_KEY) || 0),
        Number(localStorage.getItem(LB_WIPE_TS_KEY) || 0)
      );
    } catch (e) { return 0; }
  }

  function extractEntryTs(r) {
    if (!r || typeof r !== "object") return 0;
    if (Number(r.ts) > 1e12) return Number(r.ts);
    const m = String(r.id || "").match(/_(\d{13})_/);
    if (m && m[1]) return Number(m[1]);
    return 0;
  }

  function isValidSubmittedEntry(r) {
    if (!r || typeof r !== "object") return false;
    const sc = Number(r.score);
    const wv = Number(r.wave);
    const nk = String(r.nick || "").trim();
    const sn = String(r.stageName || "").trim();
    if (!nk || !sn || !Number.isFinite(sc) || sc <= 0 || !Number.isFinite(wv) || wv < 1) return false;
    // 🏆 v9.6.1 僅接受本賽季(v9.6)戰績，並嚴格過濾掉「清空時間戳」之前的殘留紀錄！
    if (!sn.includes(LB_SEASON_TAG) && r.season !== LB_SEASON_TAG) return false;
    const cutoff = getLbCutoffTs();
    if (cutoff > 0) {
      const ets = extractEntryTs(r);
      if (ets > 0 && ets < cutoff) return false;
      if (ets === 0) {
        const dMs = Date.parse(String(r.date || ""));
        if (!Number.isFinite(dMs) || dMs + 86400000 < cutoff) return false;
      }
    }
    return true;
  }

  function normalizeLbDateStr(raw) {
    const s = String(raw || "").trim().replace(/^'/, "");
    const iso = s.match(/(\d{4}-\d{2}-\d{2})/);
    if (iso) return iso[1];
    if (s) {
      const dt = new Date(s);
      if (!isNaN(dt.getTime())) {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, "0");
        const d = String(dt.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
    }
    return s.slice(0, 10);
  }

  function dedupAndSortLb(list) {
    const byKey = new Map();
    const byId = new Set();
    for (const r of list) {
      if (!isValidSubmittedEntry(r)) continue;
      const cleanNick = String(r.nick).trim().slice(0, 12);
      const cleanScore = Math.round(Number(r.score));
      const cleanWave = Math.round(Number(r.wave));
      const cleanStage = String(r.stageName).trim();
      const cleanDate = normalizeLbDateStr(r.date);
      const entryId = String(r.id || "").trim();
      if (entryId && byId.has(entryId)) continue;
      // 🏆 v10.1.1 強效去重：不受 Google 試算表把日期轉成 Mon Dec 21 影響，同局同分絕不重複 2~3 筆！
      const sigKey = `${cleanNick}|${cleanScore}|${cleanWave}|${cleanStage}`;
      const norm = {
        id: entryId || sigKey,
        nick: cleanNick,
        stageId: r.stageId || "",
        stageName: cleanStage,
        score: cleanScore,
        wave: cleanWave,
        endless: r.endless === true || r.endless === "true" || r.endless === "TRUE",
        heroes: Math.max(0, Number(r.heroes) || 0),
        grade: String(r.grade || "A"),
        date: cleanDate,
        ts: extractEntryTs(r),
        season: LB_SEASON_TAG
      };
      const prev = byKey.get(sigKey);
      if (!prev) {
        byKey.set(sigKey, norm);
        if (entryId) byId.add(entryId);
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(norm.date) && !/^\d{4}-\d{2}-\d{2}$/.test(prev.date)) {
        byKey.set(sigKey, norm);
      }
    }
    return Array.from(byKey.values()).sort((a, b) => b.score - a.score).slice(0, 60);
  }
  leaderboard = dedupAndSortLb(leaderboard);

  function saveLeaderboard() {
    if (isWipingAll) return;
    try { localStorage.setItem(LB_KEY, JSON.stringify(dedupAndSortLb(leaderboard))); } catch (e) {}
  }

  async function syncCloudLeaderboard(forceRender, isInitialSync) {
    if (!CLOUD_LB_URL || isWipingAll) return;
    lastCloudSyncTs = Date.now();
    cloudLbLoading = true;
    try {
      const res = await fetch(CLOUD_LB_URL + "?meta=1&t=" + Date.now(), { method: "GET", cache: "no-store" });
      if (res.ok) {
        const payload = await res.json();
        const rows = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.rows) ? payload.rows : null);
        const remoteWipeTs = (!Array.isArray(payload) && payload && Number(payload.wipeTs)) ? Number(payload.wipeTs) : 0;
        const remoteLbWipeTs = (!Array.isArray(payload) && payload && Number(payload.lbWipeTs)) ? Number(payload.lbWipeTs) : 0;
        const localLbWipeTs = Number(localStorage.getItem(LB_WIPE_TS_KEY) || 0);
        if (remoteLbWipeTs > localLbWipeTs) {
          localStorage.setItem(LB_WIPE_TS_KEY, String(remoteLbWipeTs));
          leaderboard = [];
          localStorage.removeItem(LB_KEY);
        }
        const localWipeTs = Number(localStorage.getItem(WIPE_TS_KEY) || 0);
        const selfWipeTs = Number(localStorage.getItem(WIPE_SELF_KEY) || 0);

        if (remoteWipeTs > localWipeTs) {
          // 若是本裝置剛按下的清空（雲端執行時間可能比 clientTs 晚數秒），只同步時間戳不重複清空自己
          const isOwnRecentWipe = selfWipeTs > 0
            && remoteWipeTs >= selfWipeTs
            && (remoteWipeTs - selfWipeTs) <= 120000
            && Math.abs(Date.now() - selfWipeTs) <= 300000;

          if (isOwnRecentWipe) {
            localStorage.setItem(WIPE_TS_KEY, String(remoteWipeTs));
            localStorage.removeItem(WIPE_SELF_KEY);
          } else {
            const shouldWipe = isInitialSync ? bootHadLocalData : hasAnyLocalPlayerData();
            if (shouldWipe) {
              if (isWipingAll) return;
              isWipingAll = true;
              try {
                localStorage.removeItem(LORDS_KEY);
                localStorage.removeItem(ACTIVE_LORD_KEY);
                localStorage.removeItem(OLD_CAMP_KEY);
                localStorage.removeItem(LB_KEY);
                localStorage.removeItem("dogGuanyu_tutSeen_v61_A");
                localStorage.removeItem("dogGuanyu_tutSeen_v61_B");
                localStorage.removeItem(WIPE_SELF_KEY);
                localStorage.setItem(WIPE_TS_KEY, String(remoteWipeTs));
                sessionStorage.setItem("dg_wiped_notice", "1");
              } catch (e) {}
              leaderboard = []; lordsMap = {}; activeLordName = "";
              location.reload();
              return;
            }
            // 全新訪客（無舊資料）僅靜默記下最新重置戳記，不觸發重整
            localStorage.setItem(WIPE_TS_KEY, String(remoteWipeTs));
            localStorage.removeItem(WIPE_SELF_KEY);
          }
        } else if (selfWipeTs > 0 && (remoteWipeTs === localWipeTs || Math.abs(Date.now() - selfWipeTs) > 300000)) {
          // 雲端時間戳已完全對齊或旗標逾期，清掉自我重置標記
          localStorage.removeItem(WIPE_SELF_KEY);
        }

        if (rows) {
          leaderboard = dedupAndSortLb(rows.length ? [...leaderboard, ...rows] : []);
          saveLeaderboard();
        }
      }
    } catch (e) {}
    cloudLbLoading = false;
    if (forceRender && !modalOverlay.classList.contains("hidden") && modalTitle.textContent.includes("排行榜")) {
      openLeaderboardModal(true);
    }
  }

  function calcGrade(score, win, endlessWave) {
    if (endlessWave >= 20 || score >= 28000) return "S+";
    if (win && score >= 14000) return "S";
    if (win || score >= 8000) return "A";
    if (score >= 4000) return "B";
    return "C";
  }

  function submitLeaderboardEntry(nick, finalScore, win) {
    const cleanNick = (nick || activeLordName || "").trim().slice(0, 12) || "無名主公";
    const waveReached = win && !state.endlessMode ? state.stage.waves.length : (state.waveIdx + 1);
    const modeTag = state.gameMode === "B" ? "[野戰]" : "[塔防]";
    const entry = {
      id: "v96_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      ts: Date.now(),
      season: LB_SEASON_TAG,
      nick: cleanNick,
      stageId: state.stageId,
      stageName: `[${(FACTIONS[state.faction] || FACTIONS.shu).shortName}·${state.gameMode === "B" ? "野戰" : "塔防"}]${state.stage.shortName}·${LB_SEASON_TAG}`,
      score: Math.max(1, Math.round(finalScore)),
      wave: Math.max(1, waveReached),
      endless: !!state.endlessMode,
      heroes: state.towers.filter(t => !t.isSoldier).length,
      grade: calcGrade(finalScore, win, state.endlessMode ? waveReached : 0),
      date: new Date().toISOString().slice(0, 10)
    };
    leaderboard = dedupAndSortLb([...leaderboard, entry]);
    saveLeaderboard();
    if (CLOUD_LB_URL) {
      fetch(CLOUD_LB_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(entry)
      }).then(() => setTimeout(() => syncCloudLeaderboard(false), 1400)).catch(() => {});
    }
    return entry;
  }

  // DOM 引用
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const drawer = document.getElementById("drawer");
  const drawerTitle = document.getElementById("drawerTitle");
  const drawerSub = document.getElementById("drawerSub");
  const drawerBody = document.getElementById("drawerBody");
  const modalOverlay = document.getElementById("modalOverlay");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const endOverlay = document.getElementById("endOverlay");
  const moveBanner = document.getElementById("moveBanner");
  const moveBannerText = document.getElementById("moveBannerText");
  const titleScreen = document.getElementById("titleScreen");

  // 🎸🥁 v7.8.2 雙軌平滑淡入淡出音訊引擎：
  // 1) 首頁(bgm_title)、備戰(bgm_prep)、戰鬥(bgm_battle)、特殊王出場(bgm_boss) 60fps 交叉淡入淡出
  // 2) 自動嘗試播放＋首次任意手勢立即解鎖淡入，絕不因瀏覽器自動播放攔截誤封音檔
  // 3) 離開遊戲畫面(hidden/pagehide/blur/freeze/beforeunload) 瞬間切斷所有音軌與 AudioContext，嚴禁背景播放
  // 4) 首頁與選單雙向同步「音樂開關」「音效開關」並記住偏好
  const AUDIO_PREF_KEY = "dogGuanyu_audio_prefs_v1";
  let audioCtx = null;
  let noiseBuf = null;
  let distCurve = null;
  let bgmSynthGain = null;
  let bgmTimer = null;
  let bgmStepIdx = 0;
  let audioUnlocked = false;
  let isAppBackgrounded = !!document.hidden;
  let customSfxBlocked = {};
  let customSfxPools = {};
  const lastSfxTs = {};

  const BGM_EXTS = [".mp3", ".wav"];
  const SFX_EXTS = [".wav", ".mp3"];
  const BGM_BASE_VOL = { title: 0.42, battle: 0.38, boss: 0.46 };
  const bgmPlayers = {};
  let currentPlayingKey = "";  // 目前實際正在發聲的單一曲目（絕不同時疊兩首歌！）
  let bossBgmHoldTimer = 0;    // 王倒下後防抖緩衝 2.8s，避免雙王或連波來回抽搐切歌
  let bgmSynthLevel = 0;

  function loadAudioPrefs() {
    try {
      const raw = localStorage.getItem(AUDIO_PREF_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (obj && typeof obj === "object") {
        if (typeof obj.bgm === "boolean") state.bgmEnabled = obj.bgm;
        if (typeof obj.sfx === "boolean") state.soundEnabled = obj.sfx;
        if (typeof obj.bgmVol === "number" && !isNaN(obj.bgmVol)) state.bgmVol = Math.max(0, Math.min(1, obj.bgmVol));
        if (typeof obj.sfxVol === "number" && !isNaN(obj.sfxVol)) state.sfxVol = Math.max(0, Math.min(1, obj.sfxVol));
      }
    } catch (e) {}
  }

  function saveAudioPrefs() {
    try {
      localStorage.setItem(AUDIO_PREF_KEY, JSON.stringify({
        bgm: !!state.bgmEnabled,
        sfx: !!state.soundEnabled,
        bgmVol: Number((state.bgmVol ?? 0.70).toFixed(2)),
        sfxVol: Number((state.sfxVol ?? 0.45).toFixed(2))
      }));
    } catch (e) {}
  }

  function makeDistortionCurve(amount) {
    const n = 256;
    const curve = new Float32Array(n);
    const k = amount || 45;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  function ensureAudioCtx() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended" && !isAppBackgrounded) audioCtx.resume().catch(() => {});
    if (!bgmSynthGain && audioCtx) {
      bgmSynthGain = audioCtx.createGain();
      bgmSynthGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
      bgmSynthGain.connect(audioCtx.destination);
    }
    if (!noiseBuf && audioCtx) {
      const len = Math.floor(audioCtx.sampleRate * 0.35);
      noiseBuf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    if (!distCurve) distCurve = makeDistortionCurve(55);
    return audioCtx;
  }

  function getOrCreateBgmPlayer(key) {
    if (!key) return null;
    if (bgmPlayers[key]) return bgmPlayers[key];
    const audio = new Audio();
    audio.loop = true;
    audio.preload = "auto";
    audio.volume = 0;
    const entry = {
      key,
      audio,
      status: "loading",
      extIdx: 0,
      level: 0,
      pendingPlay: false,
      hasLooped: false,
      lastTime: 0
    };
    const loadCurrentExt = () => {
      audio.src = `assets/audio/bgm_${key}${BGM_EXTS[entry.extIdx]}`;
      try { audio.load(); } catch (e) {}
    };
    audio.addEventListener("canplay", () => {
      if (entry.status !== "failed") {
        entry.status = "ready";
        if (entry.pendingPlay && !isAppBackgrounded && state.bgmEnabled && currentPlayingKey === key) {
          entry.audio.play().then(() => {
            audioUnlocked = true;
            entry.pendingPlay = false;
          }).catch(() => {});
        }
      }
    });
    audio.addEventListener("error", () => {
      if (entry.extIdx + 1 < BGM_EXTS.length) {
        entry.extIdx++;
        loadCurrentExt();
      } else {
        entry.status = "failed";
        entry.pendingPlay = false;
      }
    });
    bgmPlayers[key] = entry;
    loadCurrentExt();
    return entry;
  }

  function hasSpecialBossAlive() {
    if (!state || !Array.isArray(state.enemies)) return false;
    return state.enemies.some(e => !e.dead && (
      !!(getEnemyDef(e.type) || {}).boss ||
      !!e.isRival ||
      !!e.isArenaBoss ||
      !!e.heldEquipId
    ));
  }

  // 🎵 v7.8.3 極簡三段規則：首頁(title) ／ 戰場常駐(battle，波次間不亂切！) ／ 特殊王登場(boss，含2.8s防抖)
  function resolveDesiredBgmKey(dt) {
    if (!state.bgmEnabled || isAppBackgrounded || document.hidden) return "";
    if (state.inTitle) {
      bossBgmHoldTimer = 0;
      return "title";
    }
    if (state.paused || state.phase === "over") return "";
    if (hasSpecialBossAlive()) {
      bossBgmHoldTimer = 2.8;
      return "boss";
    }
    if (bossBgmHoldTimer > 0) {
      bossBgmHoldTimer = Math.max(0, bossBgmHoldTimer - (dt || 0));
      if (currentPlayingKey === "boss" && bossBgmHoldTimer > 0) return "boss";
    }
    return "battle";
  }

  function syncAudioButtonsUI() {
    const bMenu = document.getElementById("btnBgm");
    if (bMenu) {
      bMenu.textContent = state.bgmEnabled ? "🎵 音樂開" : "🔇 音樂關";
      bMenu.classList.toggle("on", state.bgmEnabled);
    }
    const sMenu = document.getElementById("btnSound");
    if (sMenu) {
      sMenu.textContent = state.soundEnabled ? "🔊 音效開" : "🔇 靜音";
      sMenu.classList.toggle("on", state.soundEnabled);
    }
    const bTitle = document.getElementById("btnTitleBgm");
    if (bTitle) {
      bTitle.textContent = state.bgmEnabled ? "🎵" : "🔇";
      bTitle.classList.toggle("muted", !state.bgmEnabled);
    }
    const sTitle = document.getElementById("btnTitleSfx");
    if (sTitle) {
      sTitle.textContent = state.soundEnabled ? "🔊" : "🔕";
      sTitle.classList.toggle("muted", !state.soundEnabled);
    }
    const bvPct = Math.round((state.bgmVol ?? 0.70) * 100);
    const svPct = Math.round((state.sfxVol ?? 0.45) * 100);
    for (const id of ["rngBgmVol", "rngTitleBgmVol"]) { const el = document.getElementById(id); if (el) el.value = String(bvPct); }
    for (const id of ["valBgmVol", "valTitleBgmVol"]) { const el = document.getElementById(id); if (el) el.textContent = bvPct + "%"; }
    for (const id of ["rngSfxVol", "rngTitleSfxVol"]) { const el = document.getElementById(id); if (el) el.value = String(svPct); }
    for (const id of ["valSfxVol", "valTitleSfxVol"]) { const el = document.getElementById(id); if (el) el.textContent = svPct + "%"; }
  }

  function attemptPlayPlayer(p) {
    if (!p || p.status === "failed" || isAppBackgrounded || document.hidden || !state.bgmEnabled) return;
    p.pendingPlay = true;
    try {
      const pr = p.audio.play();
      if (pr && typeof pr.then === "function") {
        pr.then(() => {
          audioUnlocked = true;
          p.pendingPlay = false;
        }).catch(() => {});
      }
    } catch (e) {}
  }

  function unlockAudio() {
    if (isAppBackgrounded || document.hidden) return;
    try {
      audioUnlocked = true;
      ensureAudioCtx();
      getOrCreateBgmPlayer("title");
      getOrCreateBgmPlayer("battle");
      getOrCreateBgmPlayer("boss");
      startBgmLoop();
      const desired = resolveDesiredBgmKey(0);
      if (desired && (!currentPlayingKey || currentPlayingKey === desired)) {
        currentPlayingKey = desired;
        const p = getOrCreateBgmPlayer(desired);
        if (p && p.status !== "failed" && p.audio.paused) attemptPlayPlayer(p);
      }
    } catch (e) {}
  }

  function tryBootAutoplayTitle() {
    if (isAppBackgrounded || document.hidden || !state.bgmEnabled) return;
    currentPlayingKey = "title";
    const p = getOrCreateBgmPlayer("title");
    if (p && p.status !== "failed") attemptPlayPlayer(p);
  }

  // 🛑 離開遊戲畫面瞬間硬切：立刻歸零＋暫停所有音檔與 AudioContext，嚴禁背景播放！
  function hardCutAllAudio() {
    isAppBackgrounded = true;
    currentPlayingKey = "";
    bossBgmHoldTimer = 0;
    for (const k of Object.keys(bgmPlayers)) {
      const p = bgmPlayers[k];
      if (!p) continue;
      p.level = 0;
      p.pendingPlay = false;
      try {
        p.audio.volume = 0;
        if (!p.audio.paused) p.audio.pause();
      } catch (e) {}
    }
    for (const k of Object.keys(customSfxPools)) {
      const pool = customSfxPools[k];
      if (!pool || !Array.isArray(pool.voices)) continue;
      for (const v of pool.voices) {
        try { if (!v.paused) v.pause(); v.currentTime = 0; } catch (e) {}
      }
    }
    bgmSynthLevel = 0;
    if (audioCtx) {
      try {
        if (bgmSynthGain) bgmSynthGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
        if (audioCtx.state === "running") audioCtx.suspend().catch(() => {});
      } catch (e) {}
    }
  }

  function resumeAudioOnForeground() {
    if (document.hidden) return;
    isAppBackgrounded = false;
    if (audioCtx && audioUnlocked && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    if (audioUnlocked && state.bgmEnabled) {
      const desired = resolveDesiredBgmKey(0);
      if (desired) {
        currentPlayingKey = desired;
        const p = getOrCreateBgmPlayer(desired);
        if (p && p.status !== "failed" && p.audio.paused) attemptPlayPlayer(p);
      }
    }
  }

  function stopCustomMp3Bgm(immediate) {
    if (immediate) {
      for (const k of Object.keys(bgmPlayers)) {
        const p = bgmPlayers[k];
        if (!p) continue;
        p.level = 0;
        p.pendingPlay = false;
        try { p.audio.volume = 0; if (!p.audio.paused) p.audio.pause(); } catch (e) {}
      }
      bgmSynthLevel = 0;
      if (bgmSynthGain && audioCtx) {
        try { bgmSynthGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.03); } catch (e) {}
      }
      currentPlayingKey = "";
    }
  }

  // 🎧 v7.8.3 序列式單軌淡出→淡入：先將舊曲俐落淡出停播(0.35s)，再將新曲平滑淡入(0.45s)，絕不同時重疊兩首不同節奏曲！
  function updateBgmCrossfade(dt) {
    if (isAppBackgrounded || document.hidden || !audioUnlocked) return;
    const safeDt = Math.max(0.001, Math.min(0.12, dt || 0.016));
    const desiredKey = resolveDesiredBgmKey(safeDt);
    const duckMul = (state.funnyMuteTimer > 0) ? 0.22 : 1.0;

    // 1. 若目前正在播的曲目不是目標曲 → 先把它淡出至 0 並完全暫停
    if (currentPlayingKey && currentPlayingKey !== desiredKey) {
      const curP = bgmPlayers[currentPlayingKey];
      let stillAudible = false;
      if (curP && curP.status !== "failed" && curP.level > 0.005) {
        curP.level = Math.max(0, curP.level - safeDt / 0.35);
        curP.pendingPlay = false;
        const v = Math.pow(curP.level, 1.55) * (BGM_BASE_VOL[currentPlayingKey] || 0.38) * (state.bgmVol ?? 0.70) * duckMul;
        try { curP.audio.volume = Math.max(0, Math.min(1, v)); } catch (e) {}
        if (curP.level > 0.005) stillAudible = true;
        else {
          curP.level = 0;
          try { curP.audio.volume = 0; if (!curP.audio.paused) curP.audio.pause(); } catch (e) {}
        }
      }
      if (bgmSynthLevel > 0.005) {
        bgmSynthLevel = Math.max(0, bgmSynthLevel - safeDt / 0.30);
        if (bgmSynthGain && audioCtx) {
          try { bgmSynthGain.gain.setTargetAtTime(Math.max(0.0001, bgmSynthLevel), audioCtx.currentTime, 0.025); } catch (e) {}
        }
        if (bgmSynthLevel > 0.005) stillAudible = true;
      }
      if (stillAudible) return; // 等舊曲完全安靜再進新曲，零疊音！
      currentPlayingKey = "";
    }

    // 2. 確保所有非目標音軌全部處於靜音暫停
    for (const k of Object.keys(bgmPlayers)) {
      if (k === desiredKey) continue;
      const p = bgmPlayers[k];
      if (!p) continue;
      p.level = 0;
      p.pendingPlay = false;
      try { p.audio.volume = 0; if (!p.audio.paused) p.audio.pause(); } catch (e) {}
    }

    // 3. 若無目標曲（暫停／靜音／結算）直接結束
    if (!desiredKey) {
      bgmSynthLevel = 0;
      if (bgmSynthGain && audioCtx) {
        try { bgmSynthGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.025); } catch (e) {}
      }
      return;
    }

    // 4. 切換至唯一目標曲並平滑淡入(0.45s)
    const isFreshSwitch = (currentPlayingKey !== desiredKey);
    currentPlayingKey = desiredKey;
    const p = getOrCreateBgmPlayer(desiredKey);
    if (p && p.status !== "failed") {
      if (isFreshSwitch && desiredKey === "boss") {
        try { p.audio.currentTime = 0; p.hasLooped = false; p.lastTime = 0; } catch (e) {}
      }
      if (p.audio.paused) attemptPlayPlayer(p);
      p.level = Math.min(1, p.level + safeDt / 0.45);

      let loopEnv = 1.0;
      const a = p.audio;
      if (isFinite(a.duration) && a.duration > 10) {
        if (a.currentTime + 1.0 < p.lastTime) p.hasLooped = true;
        p.lastTime = a.currentTime;
        const rem = a.duration - a.currentTime;
        if (rem < 1.4) loopEnv = Math.max(0.05, rem / 1.4);
        else if (p.hasLooped && a.currentTime < 0.50) loopEnv = Math.max(0.08, a.currentTime / 0.50);
      }
      const v = Math.pow(p.level, 1.55) * (BGM_BASE_VOL[desiredKey] || 0.38) * (state.bgmVol ?? 0.70) * duckMul * loopEnv;
      try { a.volume = Math.max(0, Math.min(1, v)); } catch (e) {}

      // 停掉備援合成器
      bgmSynthLevel = 0;
      if (bgmSynthGain && audioCtx) {
        try { bgmSynthGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.025); } catch (e) {}
      }
    } else {
      // 該曲未放 MP3 時由內建合成器平滑淡入補位
      bgmSynthLevel = Math.min(1, bgmSynthLevel + safeDt / 0.45);
      if (bgmSynthGain && audioCtx) {
        try { bgmSynthGain.gain.setTargetAtTime(Math.max(0.0001, Math.pow(bgmSynthLevel, 1.5) * (state.bgmVol ?? 0.70) * duckMul), audioCtx.currentTime, 0.03); } catch (e) {}
      }
    }
  }

  function playNoiseBurst(ctxA, now, dur, freq, q, vol, type, destNode) {
    if (!noiseBuf) return;
    const src = ctxA.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctxA.createBiquadFilter();
    flt.type = type || "bandpass";
    flt.frequency.setValueAtTime(freq, now);
    flt.Q.setValueAtTime(q || 1.8, now);
    const gn = ctxA.createGain();
    gn.gain.setValueAtTime(Math.max(0.0005, vol), now);
    gn.gain.exponentialRampToValueAtTime(0.0006, now + dur);
    src.connect(flt); flt.connect(gn); gn.connect(destNode || ctxA.destination);
    src.start(now); src.stop(now + dur + 0.01);
  }

  function playTone(ctxA, now, dur, f0, f1, vol, wave, destNode) {
    const osc = ctxA.createOscillator();
    const gn = ctxA.createGain();
    osc.type = wave || "triangle";
    osc.frequency.setValueAtTime(f0, now);
    if (f1 && f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    gn.gain.setValueAtTime(Math.max(0.0005, vol), now);
    gn.gain.exponentialRampToValueAtTime(0.0005, now + dur);
    osc.connect(gn); gn.connect(destNode || ctxA.destination);
    osc.start(now); osc.stop(now + dur + 0.015);
  }

  function playRockGuitar(ctxA, now, dur, freq, vol, powerChord, destNode) {
    const shaper = ctxA.createWaveShaper();
    shaper.curve = distCurve;
    shaper.oversample = "2x";
    const lp = ctxA.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(2600, now);
    lp.frequency.exponentialRampToValueAtTime(1100, now + dur);
    const gn = ctxA.createGain();
    gn.gain.setValueAtTime(0.001, now);
    gn.gain.linearRampToValueAtTime(Math.max(0.002, vol), now + 0.012);
    gn.gain.exponentialRampToValueAtTime(0.0006, now + dur);
    shaper.connect(lp); lp.connect(gn); gn.connect(destNode || ctxA.destination);

    const freqs = powerChord ? [freq, freq * 1.498] : [freq];
    for (const f of freqs) {
      const osc = ctxA.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(f, now);
      osc.connect(shaper);
      osc.start(now); osc.stop(now + dur + 0.02);
    }
  }

  function playKick(ctxA, now, vol, destNode) {
    playTone(ctxA, now, 0.14, 138, 42, vol, "sine", destNode);
  }
  function playSnare(ctxA, now, vol, destNode) {
    playNoiseBurst(ctxA, now, 0.11, 1850, 1.1, vol, "bandpass", destNode);
    playTone(ctxA, now, 0.065, 210, 110, vol * 0.65, "triangle", destNode);
  }

  function tryPlayCustomSfx(key, volMul) {
    if (customSfxBlocked[key]) return false;
    let pool = customSfxPools[key];
    if (!pool) {
      pool = { ready: false, idx: 0, extIdx: 0, voices: [] };
      const probe = new Audio();
      probe.preload = "auto";
      const loadExt = () => {
        probe.src = `assets/audio/sfx_${key}${SFX_EXTS[pool.extIdx]}?v=8.7`;
      };
      probe.oncanplaythrough = () => {
        if (pool.ready) return;
        pool.ready = true;
        const okPath = `assets/audio/sfx_${key}${SFX_EXTS[pool.extIdx]}?v=8.7`;
        for (let i = 1; i < 4; i++) {
          const v = new Audio(okPath);
          v.preload = "auto";
          pool.voices.push(v);
        }
      };
      probe.onerror = () => {
        if (pool.extIdx + 1 < SFX_EXTS.length) {
          pool.extIdx++;
          loadExt();
        } else {
          customSfxBlocked[key] = true;
        }
      };
      pool.voices.push(probe);
      customSfxPools[key] = pool;
      loadExt();
      return false;
    }
    if (!pool.ready) return false;
    try {
      const a = pool.voices[pool.idx % pool.voices.length];
      pool.idx++;
      a.currentTime = 0;
      const SFX_MIX = { hit: 0.24, arrow: 0.26, crit: 0.30, thunder: 0.36, fire: 0.34, ice: 0.32, ult: 0.48, wave: 0.40, panic: 0.38, build: 0.32, coin: 0.28, meat: 0.34 };
      a.volume = Math.min(0.62, (SFX_MIX[key] || 0.30) * volMul);
      a.play().catch(() => {});
      return true;
    } catch (e) {
      return false;
    }
  }

  function playSfx(type) {
    if (!state.soundEnabled || isAppBackgrounded || document.hidden) return;
    const sfxUserVol = Math.max(0, Math.min(1, state.sfxVol ?? 0.45));
    if (sfxUserVol <= 0.005) return;
    const volMul = ((state.funnyMuteTimer > 0) ? 0.14 : 1.0) * sfxUserVol;
    const sfxKey = (type === "combo") ? "ult" : (type === "move" ? "build" : type);
    const nowMs = performance.now();
    const minGap = sfxKey === "hit" ? 95 : (sfxKey === "arrow" ? 105 : (sfxKey === "crit" ? 140 : (sfxKey === "thunder" || sfxKey === "fire" || sfxKey === "ice" ? 185 : (sfxKey === "ult" ? 280 : 60))));
    if (nowMs - (lastSfxTs[sfxKey] || 0) < minGap) return;
    lastSfxTs[sfxKey] = nowMs;

    if (tryPlayCustomSfx(sfxKey, volMul)) return;

    try {
      const ctxA = ensureAudioCtx();
      const now = ctxA.currentTime;
      if (type === "hit") {
        playNoiseBurst(ctxA, now, 0.06, 2600, 1.4, 0.048 * volMul, "bandpass");
        playTone(ctxA, now, 0.055, 220, 75, 0.060 * volMul, "triangle");
      } else if (type === "crit") {
        playNoiseBurst(ctxA, now, 0.10, 3400, 2.2, 0.068 * volMul, "highpass");
        playTone(ctxA, now, 0.15, 1046, 1568, 0.052 * volMul, "sine");
        playRockGuitar(ctxA, now, 0.13, 293.66, 0.065 * volMul, true);
      } else if (type === "ult" || type === "combo") {
        playKick(ctxA, now, 0.18 * volMul);
        playNoiseBurst(ctxA, now, 0.22, 1600, 0.9, 0.085 * volMul, "bandpass");
        playRockGuitar(ctxA, now + 0.02, 0.36, 293.66, 0.090 * volMul, true);
        playTone(ctxA, now + 0.05, 0.42, 587.33, 880, 0.065 * volMul, "triangle");
        playTone(ctxA, now + 0.08, 0.48, 1174.66, 1160, 0.042 * volMul, "sine");
      } else if (type === "wave") {
        playKick(ctxA, now, 0.16 * volMul);
        playSnare(ctxA, now + 0.11, 0.075 * volMul);
        playRockGuitar(ctxA, now + 0.04, 0.34, 220, 0.070 * volMul, true);
        playTone(ctxA, now + 0.12, 0.36, 440, 440, 0.065 * volMul, "sawtooth");
      } else if (type === "meat") {
        playTone(ctxA, now, 0.13, 587.33, 587.33, 0.065 * volMul, "triangle");
        playTone(ctxA, now + 0.06, 0.15, 659.25, 659.25, 0.065 * volMul, "triangle");
        playTone(ctxA, now + 0.12, 0.25, 880, 880, 0.075 * volMul, "sine");
      } else if (type === "coin") {
        playTone(ctxA, now, 0.08, 987.77, 1318.5, 0.055 * volMul, "sine");
        playTone(ctxA, now + 0.045, 0.12, 1480, 1480, 0.045 * volMul, "sine");
      } else if (type === "build" || type === "move") {
        playKick(ctxA, now, 0.10 * volMul);
        playTone(ctxA, now + 0.02, 0.12, 440, 659.25, 0.058 * volMul, "triangle");
      } else if (type === "panic") {
        playTone(ctxA, now, 0.18, 520, 290, 0.075 * volMul, "sawtooth");
      }
    } catch (e) {}
  }

  const PREP_MEL   = [293.66, 0, 349.23, 0, 440.00, 0, 392.00, 0, 349.23, 0, 329.63, 0, 293.66, 0, 220.00, 0];
  const ROCK_BASS  = [146.83, 146.83, 146.83, 146.83, 174.61, 174.61, 196.00, 196.00, 220.00, 220.00, 196.00, 174.61, 130.81, 130.81, 146.83, 146.83];
  const ROCK_LEAD  = [587.33, 0, 523.25, 440.00, 587.33, 659.25, 698.46, 0, 659.25, 587.33, 523.25, 440.00, 523.25, 0, 440.00, 392.00];
  const BOSS_BASS  = [146.83, 146.83, 155.56, 146.83, 174.61, 174.61, 196.00, 174.61, 220.00, 220.00, 233.08, 220.00, 196.00, 174.61, 164.81, 146.83];
  const BOSS_LEAD  = [587.33, 698.46, 659.25, 587.33, 880.00, 0, 783.99, 698.46, 880.00, 932.33, 880.00, 783.99, 698.46, 659.25, 587.33, 0];

  function startBgmLoop() {
    if (bgmTimer) return;
    bgmTimer = setInterval(() => {
      if (!audioUnlocked || isAppBackgrounded || document.hidden || bgmSynthLevel <= 0.01) return;
      const modeKey = resolveDesiredBgmKey(0);
      if (!modeKey) return;
      try {
        if (!audioCtx || audioCtx.state !== "running" || !bgmSynthGain) return;
        const now = audioCtx.currentTime;
        const step16 = bgmStepIdx % 16;
        const dst = bgmSynthGain;

        if (modeKey === "prep" || modeKey === "title") {
          const n = PREP_MEL[step16];
          if (n > 0) playTone(audioCtx, now, 0.42, n, n * 0.997, 0.022, "triangle", dst);
          if (step16 % 8 === 0) playKick(audioCtx, now, 0.040, dst);
        } else if (modeKey === "battle") {
          const bFreq = ROCK_BASS[step16];
          if (step16 % 2 === 0) playTone(audioCtx, now, 0.16, bFreq, bFreq, 0.042, "sawtooth", dst);
          if (step16 % 4 === 0) playRockGuitar(audioCtx, now, 0.24, bFreq * 2, 0.028, true, dst);
          const lFreq = ROCK_LEAD[step16];
          if (lFreq > 0) playRockGuitar(audioCtx, now, 0.17, lFreq, 0.026, false, dst);
          if (step16 % 4 === 0 || step16 === 10) playKick(audioCtx, now, 0.075, dst);
          if (step16 % 4 === 2) playSnare(audioCtx, now, 0.036, dst);
          else playNoiseBurst(audioCtx, now, 0.028, 7200, 1.4, 0.011, "highpass", dst);
        } else {
          const bFreq = BOSS_BASS[step16];
          playTone(audioCtx, now, 0.14, bFreq, bFreq, 0.046, "sawtooth", dst);
          if (step16 % 2 === 0) playRockGuitar(audioCtx, now, 0.18, bFreq * 2, 0.032, true, dst);
          const lFreq = BOSS_LEAD[step16];
          if (lFreq > 0) playRockGuitar(audioCtx, now, 0.16, lFreq, 0.032, false, dst);
          if (step16 % 2 === 0) playKick(audioCtx, now, 0.088, dst);
          if (step16 % 4 === 2) playSnare(audioCtx, now, 0.046, dst);
          else playNoiseBurst(audioCtx, now, 0.026, 7800, 1.5, 0.014, "highpass", dst);
        }
        bgmStepIdx = (bgmStepIdx + 1) % 32;
      } catch (e) {}
    }, 185);
  }


  // 關卡進度解鎖判定（過一關才解鎖下一關）
  function isStageUnlocked(st) {
    if (!st) return false;
    if (devCfg.forceUnlockAll) return true;
    if (st.index <= 1) return true;
    const lord = getActiveLord();
    if ((lord.stars[st.id] || 0) >= 1) return true;
    const prev = STAGES.find(s => s.index === st.index - 1);
    return !!(prev && (lord.stars[prev.id] || 0) >= 1);
  }

  let bossAlertTimer = null;
  function clearToastBox() {
    const box = document.getElementById("toastBox");
    if (box) box.innerHTML = "";
  }

  function showBossAlert(bossName) {
    if (state && state._simHeadless) return;
    const el = document.getElementById("bossAlert");
    if (!el) return;
    clearToastBox();
    el.textContent = `⚠️ 敵將降臨：${bossName}`;
    el.classList.remove("hidden");
    clearTimeout(bossAlertTimer);
    document.body.classList.add("topAlertOpen", "bossAlertOpen");
    bossAlertTimer = setTimeout(() => {
      el.classList.add("hidden");
      document.body.classList.remove("bossAlertOpen");
      if (!state._recCounterTactic) document.body.classList.remove("topAlertOpen", "bossAlertOpen", "tacticBarOpen");
    }, 2300);
  }

  // =========================================================
  // 戰局核心狀態
  // =========================================================
  const state = {
    gameMode: "A",
    faction: "shu",
    trophies: [],
    upcomingRival: null,
    rolledRivalWave: -1,
    rivalsSpawnedRun: 0,
    lastRivalWaveIdx: -99,
    fiveTigersTimer: 0,
    fiveTigersActive: false,
    weiBayeActive: false,
    weiWhipActive: false,
    wuThreeViceroys: false,
    wuRedCliffActive: false,
    wuSunPairActive: false,
    wuSailArcherActive: false,
    shuYuShuiActive: false,
    barracksTab: "shu",
    stageId: "bamboo_zig",
    stage: DATA.getStage("bamboo_zig"),
    activePads: DATA.getStage("bamboo_zig").pads,
    gold: ECON.startGold,
    hp: ECON.startHp,
    maxHp: ECON.startHp,
    campHp: ECON.campMaxHp,
    campMaxHp: ECON.campMaxHp,
    campHitFlash: 0,
    arenaTime: 0,
    arenaStep: 0,
    arenaReinforceCd: 0,
    arenaBossSpawned: false,
    arenaBossKilled: false,
    arenaMightTick: 0,
    comboCount: 0,
    comboTimer: 0,
    comboPop: 0,
    soldiersLostB: 0, soldiersRecruitedB: 0, bBarBuiltKey: "",
    burnsAppliedB: 0,
    goldEarnedB: 0,
    deadHeroesB: [],
    monarchCmdTimer: 9.0,
    monarchModAtk: 0,
    monarchModSpd: 0,
    monarchModCrit: 0,
    monarchModTimer: 0,
    funnyEvent: null,
    funnyEventCd: 24,
    funnyEventsCount: 0,
    funnyMuteTimer: 0,
    classTiers: { soldier_shield: 1, soldier_spear: 1, soldier_archer: 1 },
    selectedUnitId: null,
    liubeiHealTick: 0,
    liubeiRageTick: 0,
    groundZones: [],
    waveIdx: 0,
    phase: "prep",
    might: 0,          // 軍威值：累積解鎖唯一犬武將名額
    streak: 0,
    leakedThisWave: false,
    speed: 1,
    inTitle: true,
    paused: false,
    soundEnabled: true,
    bgmEnabled: true,
    bgmVol: 0.70,
    sfxVol: 0.45,
    fps30: false,
    time: 0,
    drumCd: 0,
    drumTimer: 0,
    feastTimer: 0,
    chargeOrderCd: 0,
    chargeOrderTimer: 0,
    volleyOrderCd: 0,
    volleyOrderTimer: 0,
    guardOrderCd: 0,
    guardOrderTimer: 0,
    shieldWallOn: false,
    volleyChargeTimer: 0,
    volleyWavesLeft: 0,
    volleyWaveTimer: 0,
    enemyFrenzyTimer: 0,
    duel: null,
    duelBannerSig: "",
    rallyOrderCd: 0,
    rallyOrderTimer: 0,
    spawnPathCursor: 0,
    funnyRolledRun: false,
    enemyTacticId: "three_way",
    enemyTacticName: "三路齊攻",
    fireOilCd: 0,
    modeASlots: 3,
    unlockedPads: [],
    padQuickPadId: null,
    padQuickMode: "actions",
    padQuickChoices: [],
    formationId: "f_arrow",
    formationLv: 1,
    tactics: [],
    tacticKillMod: 0,
    teamAtkBuffTimer: 0,
    selectedPadId: null,
    previewHeroId: "soldier_shield",
    movingTowerId: null,
    aimingUltTowerId: null, // 手動指定位置衝陣無雙
    autoUltMode: "auto",    // "auto" | "off"
    showCutIn: true,
    autoWave: false,
    autoWaveTimer: 0,
    relics: [],
    endlessMode: false,
    drawerMode: "none",
    dpsScope: "wave",
    towers: [],
    enemies: [],
    projectiles: [],
    beams: [],
    skillFx: [],
    cutIn: null,
    particles: [],
    floatTexts: [],
    spawnQueue: [],
    spawnTimer: 0,
    bondLinks: [],
    activeBonds: [],
    waveSnapshot: null,
    nextEntityId: 1,
    totalKills: 0,
    meatEarnedRun: 0,
    score: 0,
    scoreSubmitted: false,
    lbTab: "stage",
    manualTab: "guide",
    lastHudGold: -1,
    lastHudMeat: -1,
    lastHudHp: -1
  };

  // 計算目前軍威可迎請的唯一武將上限
  function getUnlockedHeroSlots() {
    let cnt = 0;
    for (const th of ECON.heroUnlockMight) {
      if (state.might >= th) cnt++;
    }
    return cnt;
  }
  function getNextHeroMightThreshold() {
    for (const th of ECON.heroUnlockMight) {
      if (state.might < th) return th;
    }
    return null;
  }

  // 攝影機系統
  const cam = {
    viewW: 400, viewH: 700,
    baseScale: 0.5, zoom: 1.0, scale: 0.5,
    x: 0, y: 0, minZoom: 1.0, maxZoom: 2.35
  };

  function isWideDocked() {
    return window.innerWidth >= 980 && !document.body.classList.contains("fullStage");
  }

  function syncViewportHeight() {
    const vh = Math.min(
      window.innerHeight || 9999,
      window.visualViewport ? Math.round(window.visualViewport.height) : 9999
    );
    if (vh > 200 && vh < 9999) {
      document.documentElement.style.setProperty("--app-h", vh + "px");
    }
  }

  function resizeCanvas(resetView) {
    syncViewportHeight();
    const isB = state.gameMode === "B";
    document.body.classList.toggle("modeB", isB);
    const bBar = document.getElementById("modeBBar");
    if (bBar) bBar.classList.toggle("hidden", !isB || state.inTitle);

    const dpr = Math.min(window.devicePixelRatio || 1, state.fps30 ? 1.5 : 2);
    const rect = document.getElementById("stageWrap").getBoundingClientRect();
    cam.viewW = Math.max(240, rect.width || window.innerWidth);
    cam.viewH = Math.max(300, rect.height || window.innerHeight);
    canvas.width = Math.round(cam.viewW * dpr);
    canvas.height = Math.round(cam.viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const topSafe = 46, botSafe = isB ? 248 : 68;
    const availH = Math.max(240, cam.viewH - topSafe - botSafe);
    // 🖥️📱 v7.8.3 精準裁邊全景框：直接鎖定有效核心戰區，裁掉多餘屋頂、左右竹牆與底部空石板地！
    const playW = isB ? 760 : 800;
    const playH = isB ? 730 : 1230;
    const centerY = isB ? 665 : 696;
    cam.baseScale = Math.min(cam.viewW / playW, availH / playH);
    cam.scale = cam.baseScale * cam.zoom;
    if (resetView) {
      cam.zoom = 1.0; cam.scale = cam.baseScale;
      cam.x = (cam.viewW - MAP_W * cam.scale) / 2;
      cam.y = topSafe + availH / 2 - centerY * cam.scale;
    }
    clampCam(); updateZoomBtn();
    if (isWideDocked() && state.drawerMode === "none") {
      state.drawerMode = "overview";
      drawer.classList.remove("hidden");
      renderDrawer();
    } else if (!isWideDocked() && state.drawerMode === "overview") {
      state.drawerMode = "none";
      drawer.classList.add("hidden");
    }
  }

  function clampCam() {
    cam.scale = cam.baseScale * cam.zoom;
    const mw = MAP_W * cam.scale, mh = MAP_H * cam.scale;
    const isB = state.gameMode === "B";
    const topSafe = 46, botSafe = isB ? 248 : 68;
    const availH = Math.max(240, cam.viewH - topSafe - botSafe);
    const centerY = isB ? 665 : 696;
    if (cam.zoom <= 1.02) {
      cam.x = (cam.viewW - mw) / 2;
      const targetY = topSafe + availH / 2 - centerY * cam.scale;
      const minY = cam.viewH - botSafe - mh;
      const maxY = topSafe;
      cam.y = mh <= availH ? (topSafe + (availH - mh) / 2) : Math.min(maxY, Math.max(minY, targetY));
    } else {
      cam.x = mw <= cam.viewW + 1 ? (cam.viewW - mw) / 2 : Math.min(0, Math.max(cam.viewW - mw, cam.x));
      if (mh <= availH) {
        cam.y = topSafe + (availH - mh) / 2;
      } else {
        const minY = cam.viewH - botSafe - mh;
        cam.y = Math.min(topSafe, Math.max(minY, cam.y));
      }
    }
  }

  function focusWorldPoint(wx, wy) {
    if (cam.zoom <= 1.05) return;
    cam.x = cam.viewW / 2 - wx * cam.scale;
    cam.y = cam.viewH / 2 - wy * cam.scale;
    clampCam();
  }

  function zoomAtScreenPoint(sx, sy, newZoom) {
    const clamped = Math.max(cam.minZoom, Math.min(cam.maxZoom, newZoom));
    const wx = (sx - cam.x) / cam.scale, wy = (sy - cam.y) / cam.scale;
    cam.zoom = clamped; cam.scale = cam.baseScale * cam.zoom;
    cam.x = sx - wx * cam.scale; cam.y = sy - wy * cam.scale;
    clampCam(); updateZoomBtn();
  }

  function screenToWorld(sx, sy) {
    return { x: (sx - cam.x) / cam.scale, y: (sy - cam.y) / cam.scale };
  }

  function updateZoomBtn() {
    const btn = document.getElementById("btnZoomCycle");
    if (btn) btn.textContent = `🔍 ${cam.zoom.toFixed(1)}x`;
  }

  let toastFadeTimer = null, toastRemoveTimer = null;

  // 💡 v9.5.1 點擊即顯迷你說明氣泡（自動定位在該元素正上方或正下方，絕不遮全場！）
  let uiQuickTipTimer = null;
  function hideUiQuickTip() {
    const el = document.getElementById("uiQuickTip");
    if (el) el.classList.add("hidden");
    clearTimeout(uiQuickTipTimer);
  }
  function showUiQuickTip(anchorEl, title, desc, durMs) {
    const tip = document.getElementById("uiQuickTip");
    const wrap = document.getElementById("stageWrap");
    if (!tip || !wrap || !anchorEl) return;
    tip.innerHTML = `<b>${title}</b><span>${desc}</span>`;
    tip.classList.remove("hidden", "above", "below");
    tip.style.left = "8px";
    tip.style.top = "8px";
    const wRect = wrap.getBoundingClientRect();
    const aRect = anchorEl.getBoundingClientRect();
    const tRect = tip.getBoundingClientRect();
    const aCenterX = aRect.left - wRect.left + aRect.width / 2;
    const placeBelow = (aRect.top - wRect.top) < (tRect.height + 24);
    let left = Math.max(8, Math.min(wRect.width - tRect.width - 8, aCenterX - tRect.width / 2));
    let top = placeBelow
      ? (aRect.bottom - wRect.top + 10)
      : (aRect.top - wRect.top - tRect.height - 10);
    top = Math.max(8, Math.min(wRect.height - tRect.height - 8, top));
    const arrowX = Math.max(14, Math.min(tRect.width - 14, aCenterX - left));
    tip.style.left = Math.round(left) + "px";
    tip.style.top = Math.round(top) + "px";
    tip.style.setProperty("--tip-arrow-x", Math.round(arrowX) + "px");
    tip.classList.add(placeBelow ? "below" : "above");
    clearTimeout(uiQuickTipTimer);
    uiQuickTipTimer = setTimeout(hideUiQuickTip, durMs || 4200);
  }
  function showTermTipByKey(anchorEl, key) {
    const isB = state.gameMode === "B";
    if (key === "soul") {
      showUiQuickTip(anchorEl, "🔮 紫色戰魂（召喚＆升階武將）", "擊殺敵軍或隨時間自動累積！專門用來點下方名將頭像【召喚武將】與【一鍵升階】；與招小兵的銅錢完全分開。");
    } else if (key === "soldiers") {
      showUiQuickTip(anchorEl, "🐕 場上兵力 / 上限", `目前小兵 ${state.towers.filter(t => t.isSoldier).length}/${getMaxSoldiersB()}。每多召喚 1 位本國武將，小兵上限自動 +2！`);
    } else if (key === "tiger") {
      const curT = (state.tigerTokens || 0).toFixed(1);
      showUiQuickTip(anchorEl, `🐯 共用虎符（現有 ${curT} / 3 枚）`, "每 14 秒自動回 1 枚。底部三大兵法（突陣／齊射／固守）各耗 1 枚；成功反制敵兵法或擋下無雙立回 +0.5 枚＋士氣+8！");
    } else if (key === "gold") {
      showUiQuickTip(anchorEl, "💰 局內銅錢（軍費）", isB ? "模式 B 專用招兵費（重盾34／長槍38／弓兵38）。殺敵與每 3 秒自動進帳，專心補前排與輸出兵線！" : "模式 A 用來招將、升階與擴編帥位；每波守住沒漏怪可領連勝利息！");
    } else if (key === "meat") {
      showUiQuickTip(anchorEl, "🍖 永久烤鮮肉", "過關、打王與擊退宿敵永久累積！回主畫面【練武堂】養將升三圍、點軍政科技，或在換裝頁【洗鍊副詞條】。");
    } else if (key === "hp") {
      showUiQuickTip(anchorEl, isB ? "🐕 場上存活作戰單位" : "❤️ 武聖壇氣血", isB ? "代表我方目前場上還活著的總人數（含小兵與武將），全軍覆沒即戰敗！" : "漏怪會扣氣血，歸零戰敗；過關剩餘 ≥85% 氣血即可拿滿 3⭐！");
    } else if (key === "wave") {
      showUiQuickTip(anchorEl, isB ? "🚩 會戰階段（1～7）" : "🚩 關卡波數進度", isB ? "第 1～3 階段兵線拉鋸，第 4～6 階段敵方名將進場，第 7 階段壓軸討伐目標魔王登場！" : "守完所有波次即通關！第 5 波起會隨機變換天氣，關鍵波次可挑主動救場錦囊。");
    } else if (key === "monarch") {
      const ms = getMonarchStatusB();
      const cfg = MONARCH_COMMANDS[ms.mid] || {};
      showUiQuickTip(anchorEl, `👑 ${ms.def ? ms.def.name : "君主"}督戰帥席`, ms.active
        ? "君主已在右側帥席督戰！會定時喊話拉士氣／給增益，小兵被打到慌亂時還有高機率跳出搞笑重整軍心；滿怒點一下放全軍大招！"
        : `達標條件：${cfg.condLabel || ms.progressTxt}。達標後點此免費請主公上座督戰、拉士氣與救場！`);
    }
  }

  function showToast(msg, cls, force) {
    if (state && state._simHeadless) return;
    const box = document.getElementById("toastBox");
    if (!box) return;
    const bEl = document.getElementById("bossAlert");
    if (!force && bEl && !bEl.classList.contains("hidden") && cls !== "cardDrop") return;
    if (!force && moveBanner && !moveBanner.classList.contains("hidden")) return;

    clearTimeout(toastFadeTimer);
    clearTimeout(toastRemoveTimer);
    box.innerHTML = "";
    const el = document.createElement("div");
    el.className = "toastItem" + (cls ? " " + cls : "");
    el.textContent = msg;
    box.appendChild(el);
    const dur = cls === "cardDrop" ? 1950 : 1450;
    toastFadeTimer = setTimeout(() => el.classList.add("fadeOut"), dur - 240);
    toastRemoveTimer = setTimeout(() => { if (el.parentNode) el.remove(); }, dur);
  }

  // =========================================================
  // 主畫面狀態與模式切換
  // =========================================================
  function setFaction(fid) {
    if (!FACTIONS[fid]) fid = "shu";
    if (!isFactionUnlocked(fid)) {
      const needTxt = fid === "wei" ? "需先通關【🟢 蜀漢】任一關卡解鎖！（或在練武堂開啟「🔓 測試全解鎖」）" : "需先通關【🔵 曹魏】任一關卡解鎖！（或在練武堂開啟「🔓 測試全解鎖」）";
      showToast(`🔒 ${FACTIONS[fid].name} 尚未解鎖：${needTxt}`, "", true);
      return;
    }
    state.faction = fid;
    state.barracksTab = fid;
    const lord = getActiveLord();
    if (activeLordName && lordsMap[activeLordName]) {
      lord.faction = fid;
      persistLordsLocal();
    }
    if (ART.preloadStageCore) ART.preloadStageCore(state.stage, onArtLoaded, null, state.waveIdx, fid);
    updateTitleScreenUI();
  }

  function setGameMode(mode) {
    state.gameMode = mode === "B" ? "B" : "A";
    const lord = getActiveLord();
    if (activeLordName && lordsMap[activeLordName]) {
      lord.mode = state.gameMode;
      persistLordsLocal();
    }
    document.getElementById("btnModeA").classList.toggle("active", state.gameMode === "A");
    document.getElementById("btnModeB").classList.toggle("active", state.gameMode === "B");
    /* v7.5 極簡介面已移除 modeHelpStrip */
    updateTitleScreenUI();
  }

  function updateTitleScreenUI() {
    const lord = getActiveLord();
    /* v7.5 首頁移除星數與無盡重複徽章 */
    const nameEl = document.getElementById("titleLordName");
    if (nameEl) nameEl.innerHTML = `${renderUiIconImg("ico_menu_lord", "👤", "menuIcoImg")} 主公：${lord.name}`;
    const meatEl = document.getElementById("titleLordMeat");
    if (meatEl) meatEl.textContent = Math.floor(lord.meat || 0);

    const fac = FACTIONS[state.faction] || FACTIONS.shu;
    ["shu", "wei", "wu"].forEach(fid => {
      const btn = document.getElementById("btnFac" + fid[0].toUpperCase() + fid.slice(1));
      if (btn) {
        btn.classList.toggle("active", state.faction === fid);
        btn.classList.toggle("lockedFac", !isFactionUnlocked(fid));
      }
    });
    if (fac.showcase) {
      fac.showcase.forEach((hid, idx) => {
        const imgEl = document.getElementById("tHero" + idx);
        if (!imgEl) return;
        const spKey = getHeroDisplaySprite(hid);
        const primary = (SPRITE_PATHS[spKey] || SPRITE_PATHS[hid] || hid) + ".png?img=700";
        if (imgEl.dataset.curHero !== spKey) {
          imgEl.dataset.curHero = spKey;
          imgEl.onerror = () => {
            imgEl.onerror = null;
            imgEl.src = (SPRITE_PATHS[hid] || hid) + ".png?img=700";
          };
          imgEl.src = primary;
        }
      });
    }

    document.getElementById("btnModeA").classList.toggle("active", state.gameMode === "A");
    document.getElementById("btnModeB").classList.toggle("active", state.gameMode === "B");

    const hasProgress = hasResumableRun(state.gameMode, state.faction);
    const unlockedCnt = STAGES.filter(st => isStageUnlocked(st)).length;
    const playMain = document.getElementById("titlePlayMain");
    const playSub = document.getElementById("titlePlaySub");
    const stagesBtn = document.getElementById("btnTitleStages");
    const modeLabel = `${fac.badge}・${state.gameMode === "B" ? "三國野戰" : "武將塔防"}`;
    const stageTxtEl = document.getElementById("titleStageBtnTxt");
    if (state.gameMode === "B") {
      if (playMain) playMain.innerHTML = `${renderUiIconImg("ico_menu_battle", "⚔️", "menuIcoImg lg")} 開始討伐`;
      if (playSub) playSub.textContent = `${getActiveModeBDiff().badge} · ${getActiveBountyTarget().name}`;
      if (stageTxtEl) stageTxtEl.textContent = "換王 ▾";
    } else {
      if (playMain) playMain.innerHTML = `${renderUiIconImg("ico_menu_battle", "⚔️", "menuIcoImg lg")} 開始征戰`;
      const curStObj = DATA.getStage(state.stageId || "bamboo_zig");
      if (playSub) playSub.textContent = `${curStObj.name}${hasProgress ? "（有存檔）" : ""}`;
      if (stageTxtEl) stageTxtEl.textContent = `選關 ${unlockedCnt}/${STAGES.length}`;
    }
      if (window.TD_META) window.TD_META.syncJourneyBadges();
  }

  function dismissTitleScreen() {
    if (!state.inTitle) return;
    unlockAudio();
    state.inTitle = false;
    if (titleScreen) titleScreen.classList.add("hidden");
    resizeCanvas(true);
    renderModeBBar(true);
    updateHud();
    playSfx("wave");
    try {
      const seenKey = "dogGuanyu_tutSeen_v61_" + state.gameMode;
      if (!localStorage.getItem(seenKey)) {
        setTimeout(() => openModeTutorialModal(state.gameMode, true), 180);
      }
    } catch (e) {}
  }

  function openTitleScreen() {
    cancelActionModes();
    closePopovers();
    autoSave(true);
    state.inTitle = true;
    updateTitleScreenUI();
    if (titleScreen) titleScreen.classList.remove("hidden");
    const bBar = document.getElementById("modeBBar");
    if (bBar) bBar.classList.add("hidden");
    const _dbTs = document.getElementById("duelBanner");
    if (_dbTs) _dbTs.classList.add("hidden");
    const _taTs = document.getElementById("tacticAlertBar");
    if (_taTs) _taTs.classList.add("hidden");
    document.body.classList.remove("topAlertOpen", "bossAlertOpen", "tacticBarOpen");
  }

  // =========================================================
  // 移動／調度（全部單位都能實際奔跑移防！）＆ 指定衝陣無雙
  // =========================================================
  function cancelActionModes() {
    state.movingTowerId = null;
    state.aimingUltTowerId = null;
    moveBanner.classList.add("hidden");
  }

  function enterMoveMode(towerId) {
    const t = state.towers.find(x => x.id === towerId);
    if (!t) return;
    state.aimingUltTowerId = null;
    state.movingTowerId = t.id;
    closeDrawer(true);
    const u = getUnitDef(t.heroId);
    const fee = (state.phase === "prep" || hasRelic("r_swiftmv")) ? "免費" : `💰${ECON.moveCostBattle}`;
    moveBannerText.textContent = `🏃 移防【${u.name}】(${fee})：點目標戰位`;
    clearToastBox();
    moveBanner.classList.remove("hidden");
  }

  function enterAimUltMode(towerId) {
    const t = state.towers.find(x => x.id === towerId);
    if (!t || t.isSoldier || (t.rage || 0) < 100) return;
    if (!canHeroUseUltA(t)) { showToast("🔒 模式 A 需升至 Lv.5 才解鎖無雙！", "", true); return; }
    state.movingTowerId = null;
    state.aimingUltTowerId = t.id;
    closeDrawer(true);
    moveBannerText.textContent = `🎯 點戰場任一位置，讓【${HEROES[t.heroId].name}】衝陣開無雙！`;
    clearToastBox();
    moveBanner.classList.remove("hidden");
  }

  function startUnitRunToPad(unit, pad) {
    unit.padId = pad.id;
    unit.targetX = pad.x;
    unit.targetY = pad.y;
    unit.isMoving = true;
    unit.facing = pad.x >= unit.x ? 1 : -1;
    unit.cd = Math.max(unit.cd, 0.25);
  }

  function executeMoveToPad(targetPadId) {
    const mover = state.towers.find(x => x.id === state.movingTowerId);
    if (!mover || mover.padId === targetPadId) { cancelActionModes(); return; }

    const isBattle = state.phase === "battle";
    const moveFee = (isBattle && !hasRelic("r_swiftmv")) ? ECON.moveCostBattle : 0;
    if (moveFee > 0 && state.gold < moveFee) {
      showToast(`銅錢不足（需 💰${moveFee}）`);
      cancelActionModes(); return;
    }

    const oldPad = state.activePads[mover.padId];
    const newPad = state.activePads[targetPadId];
    if (!newPad) { cancelActionModes(); return; }
    /* v8.2 移防不增加武將總數，全圖任意空石座皆可自由移入或互換！ */
    if (moveFee > 0) state.gold -= moveFee;
    if (hasRelic("r_swiftmv")) mover.moveBoostTimer = 5.0;

    const other = state.towers.find(x => x.padId === targetPadId);
    if (other && oldPad) {
      startUnitRunToPad(other, oldPad);
      addRing(oldPad.x, oldPad.y, 60, "#7ce0ff", 4);
    }

    startUnitRunToPad(mover, newPad);
    addRing(newPad.x, newPad.y, 66, "#ffe28a", 4);
    addSparks(mover.x, mover.y - 16, "#ffe899", 10);

    cancelActionModes();
    recalcBondsAndStats();
    playSfx("move");
    updateHud();
    autoSave();
    const mName = getUnitDef(mover.heroId).name;
    showToast(other ? `⇄ ${mName} ⇄ ${getUnitDef(other.heroId).name} 奔跑換防！` : `🏃 ${mName} 疾奔移防！`);
  }

  // =========================================================
  // 關卡初始化與自動存檔
  // =========================================================
  function startStage(stageId, silent, forceMode, forceFaction) {
    const st = DATA.getStage(stageId);
    if (forceMode) state.gameMode = forceMode;
    if (forceFaction && FACTIONS[forceFaction]) state.faction = forceFaction;
    state.trophies = []; state.upcomingRival = null; state.rolledRivalWave = -1; state.rivalsSpawnedRun = 0; state.lastRivalWaveIdx = -99; state.rivalsSpawnedRun = 0; state.lastRivalWaveIdx = -99; state.fiveTigersTimer = 0;
    state.stageId = st.id;
    state.stage = st;
    state.activePads = state.gameMode === "B" ? [] : st.pads;
    const _tbStart = getTechBonuses();
    state.gold = (state.gameMode === "B" ? 180 : (st.startGold || ECON.startGold)) + (_tbStart.startGoldAdd || 0);
    const _baseHpA = ECON.startHp + (_tbStart.modeAHpAdd || 0);
    state.hp = _baseHpA; state.maxHp = _baseHpA;
    state.stTreatCd = 10.0; state.stBarkCd = 11.0; state.stPeeCd = 0;
    state.campHp = ECON.campMaxHp; state.campMaxHp = ECON.campMaxHp; state.campHitFlash = 0;
    state.arenaTime = 0; state.arenaStep = 0; state.arenaReinforceCd = 0;
    state.arenaBossSpawned = false; state.arenaBossKilled = false; state.arenaBossTime = 0; state.arenaBossEnrageLv = 0; state.arenaMightTick = 0; state.comboCount = 0; state.comboTimer = 0; state.comboPop = 0;
    state.soldiersLostB = 0; state.soldiersRecruitedB = 0; state.burnsAppliedB = 0; state.goldEarnedB = 0; state.deadHeroesB = [];
    state.monarchCmdTimer = 9.0; state.monarchModAtk = 0; state.monarchModSpd = 0; state.monarchModCrit = 0; state.monarchModTimer = 0;
    state.funnyEvent = null; state.funnyEventCd = 22 + Math.random() * 14; state.funnyEventsCount = 0; state.funnyMuteTimer = 0;
    const fEl = document.getElementById("funnyBanner"); if (fEl) fEl.classList.add("hidden");
    state.classTiers = { soldier_shield: 1, soldier_spear: 1, soldier_archer: 1 };
    state.selectedUnitId = null;
    state.waveIdx = 0; state.phase = "prep";
    state.might = 0;
    state.streak = 0; state.leakedThisWave = false;
    state.paused = false; state.drumCd = 0; state.drumTimer = 0; state.feastTimer = 0;
    state.selectedPadId = null;
    cancelActionModes();
    state.relics = [];
    state.endlessMode = false;
    state.teamAtkBuffTimer = 0;
    state.autoWaveTimer = 0;
    state.towers = []; state.enemies = []; state.projectiles = [];
    state.beams = []; state.skillFx = []; state.groundZones = []; state.cutIn = null; state.particles = [];
    state.floatTexts = []; state.spawnQueue = [];
    state.waveSnapshot = null; state.totalKills = 0; state.meatEarnedRun = 0;
    state.score = 0; state.scoreSubmitted = false; state._simWin = false;

    if (!state._simHeadless) {
      closeDrawer();
      endOverlay.classList.add("hidden");
      modalOverlay.classList.add("hidden");
    }
    state.chargeOrderCd = 0; state.chargeOrderTimer = 0;
    state.volleyOrderCd = 0; state.volleyOrderTimer = 0; state.volleyChargeTimer = 0; state.volleyWavesLeft = 0; state.volleyWaveTimer = 0;
    state.guardOrderCd = 0; state.guardOrderTimer = 0; state.shieldWallOn = false; state.enemyFrenzyTimer = 0;
    state.duel = null; state.duelBannerSig = "";
    document.body.classList.remove("duelOpen"); const _dbSt = document.getElementById("duelBanner"); if (_dbSt) _dbSt.classList.add("hidden"); state.rallyOrderCd = 0; state.rallyOrderTimer = 0; state.fireOilCd = 0; state.spawnPathCursor = 0; state.funnyRolledRun = false;
    state.enemyTacticId = "three_way"; state.enemyTacticName = "三路齊攻";
    state.modeASlots = ECON.initModeASlots || 3;
    state.unlockedPads = (st && st.pads) ? st.pads.map(p => p.id) : [];
    state.padQuickPadId = null; state.padQuickMode = "actions"; state.padQuickChoices = [];
    const pqInitEl = document.getElementById("padQuickCard"); if (pqInitEl) pqInitEl.classList.add("hidden");
    state.formationId = "f_arrow"; state.formationLv = 1;
    state.tactics = []; state.tacticKillMod = 0; state.pendingChoiceQueue = []; state.modalLockedChoice = false;
    state.rescueKits = []; state.weatherId = "clear"; state.nextWeatherId = null;
    state.runLootLog = []; state.dupCompareQueue = [];
    state.screenShake = 0; state.hitstopTimer = 0; state.bossTelegraphs = []; state.comboUltFx = null;
    state.stageMech = initStageMechanic(st);
    const msEl = document.getElementById("monarchSpeechBar"); if (msEl) msEl.classList.add("hidden");
    const ltEl = document.getElementById("lootToastBox"); if (ltEl) ltEl.classList.add("hidden");
    state.moraleB = 50; state.allyMoraleTier = 2; state.enemyMoraleTier = 2;
    state.allyMoraleDir = 0; state.allyMoraleIndTimer = 0;
    state.tigerTokens = (ECON && ECON.tigerStart) || 1.0;
    state.shieldWallTimer = 0; state.sniperVolleyTimer = 0;
    state.enemyTacticActive = null; state.enemyTacticTimer = 0;
    state.enemyTacticCd = 28.0; state.enemyTacticCountered = false;
    state.monarchRallyCd = 0; state.dynamicRivalCd = 22.0;
    state.floorDrops = []; state.roombas = []; state.duelsOfferedB = 0; state.midDropCountB = 0; state.rivalsSpawnedB = 0; state.bossClearPause = 0; state.warDrumCdB = 0; state.treasBossPendingWin = false;
    const _taReset = document.getElementById("tacticAlertBar"); if (_taReset) _taReset.classList.add("hidden");
    if (state.gameMode === "B") {
      if (getActiveBountyTarget().id === "rival_lubu" && activeLordName && lordsMap[activeLordName]) {
        lordsMap[activeLordName].modeBDiff = "asura";
      }
      if (getActiveBountyTarget().id === "rival_demon_guanyu" && activeLordName && lordsMap[activeLordName]) {
        if (lordsMap[activeLordName].modeBDiff === "normal") lordsMap[activeLordName].modeBDiff = "elite";
      }
      state.gold = 155 + (_tbStart.startGoldAdd || 0);
      state.classTiers = { soldier_shield: 2, soldier_spear: 2, soldier_archer: 2 };
      state.might = 14; // 開局贈送 14 基礎戰魂，前 1 分鐘順順叫出雙武將！
      state.soldiersRecruitedB = 0;
      // 🛡️ v9.6.3 開局 2 隻前排重盾自動分守左右半場（240 / 560），封鎖敵軍三線側翼！
      [240, 560].forEach((sx) => {
        const vInst = createUnitInstance({ id: -1, x: sx, y: 705 }, "soldier_shield");
        state.towers.push(vInst);
      });
    }
    recalcBondsAndStats();
    for (const u of state.towers) u.hp = u.maxHp;
    if (!state._simHeadless) {
      resizeCanvas(true);
      updateHud();
      autoSave();
      if (ART.ensureStageMap) ART.ensureStageMap(state.stage);
      if (ART.preloadStageCore) ART.preloadStageCore(state.stage, onArtLoaded, null, 0, state.faction);
      if (ART.ensureWaveEnemies) ART.ensureWaveEnemies(state.stage, 0);
    }
    if (!silent) {
      const trNames = (state.gameMode === "A" && Array.isArray(st.enemyTraits) && st.enemyTraits.length)
        ? "｜敵特質：" + st.enemyTraits.map(tid => (STAGE_ENEMY_TRAITS[tid] ? STAGE_ENEMY_TRAITS[tid].icon + STAGE_ENEMY_TRAITS[tid].name : "")).join(" ")
        : "";
      const dynInfo = (state.gameMode === "A") ? getModeADynamicScale(st) : { overPct: 0 };
      const dynStr = dynInfo.overPct > 0 ? `｜動態+${dynInfo.overPct}%` : "";
      showToast(`🚩 ${st.name}${dynStr}${trNames}`, "", true);
    }
  }

  function makeSerializableRun() {
    return {
      v: 50,
      appVer: APP_VERSION,
      gameMode: state.gameMode,
      arenaTime: Math.floor(state.arenaTime || 0),
      arenaStep: state.arenaStep || 0,
      soldiersLostB: state.soldiersLostB || 0,
      goldEarnedB: Math.floor(state.goldEarnedB || 0),
      burnsAppliedB: state.burnsAppliedB || 0,
      moraleB: Math.round(state.moraleB || 50),
      tigerTokens: Number((state.tigerTokens || 1.5).toFixed(2)),
      faction: state.faction,
      trophies: [...state.trophies],
      stageId: state.stageId,
      gold: Math.floor(state.gold),
      hp: state.hp,
      campHp: Math.round(state.campHp),
      classTiers: { ...state.classTiers },
      waveIdx: state.waveIdx,
      might: state.might,
      streak: state.streak,
      totalKills: state.totalKills,
      meatEarnedRun: state.meatEarnedRun,
      score: Math.round(state.score || 0),
      relics: [...state.relics],
      tactics: [...state.tactics],
      pendingChoiceQueue: (state.pendingChoiceQueue || []).map(x => ({ ...x, choiceIds: [...(x.choiceIds || [])] })),
      rescueKits: [...(state.rescueKits || [])],
      weatherId: state.weatherId || "clear",
      nextWeatherId: state.nextWeatherId || null,
      modeASlots: state.modeASlots || 3,
      unlockedPads: [...(state.unlockedPads || [])],
      formationId: state.formationId || "f_arrow",
      formationLv: state.formationLv || 1,
      arenaTime: Math.round(state.arenaTime || 0),
      soldiersLostB: state.soldiersLostB || 0,
      burnsAppliedB: state.burnsAppliedB || 0,
      goldEarnedB: state.goldEarnedB || 0,
      endlessMode: !!state.endlessMode,
      towers: state.towers.filter(t => !t.isEscort).map(t => ({
        padId: t.padId, x: Math.round(t.x), y: Math.round(t.y),
        heroId: t.heroId, isSoldier: !!t.isSoldier,
        isSidelineMonarch: !!t.isSidelineMonarch,
        tier: t.tier || 1, level: t.level, skills: { ...t.skills }, ultChoice: t.ultChoice || null,
        rage: Math.round(t.rage || 0), exp: Math.round(t.exp || 0), merit: Math.round(t.merit || 0), meritRank: t.meritRank || 1, upBonuses: t.upBonuses ? { ...t.upBonuses } : null, lv3SpecName: t.lv3SpecName || "", branchPath: t.branchPath || null, treeFx: t.treeFx ? { ...t.treeFx } : null, treeTags: Array.isArray(t.treeTags) ? [...t.treeTags] : [],
        spent: t.spent, fought: t.fought, totalDmg: Math.round(t.totalDmg), kills: t.kills
      }))
    };
  }

  function isRunVersionValid(obj) {
    return !!(obj && obj.appVer && obj.appVer === APP_VERSION);
  }

  function hasResumableRun(mode, faction, stageIdOpt) {
    const l = getActiveLord();
    if (!l || !l.run) return false;
    if (!isRunVersionValid(l.run)) {
      l.run = null;
      persistLordsLocal();
      return false;
    }
    if (l.run.gameMode !== mode) return false;
    if ((l.run.faction || "shu") !== faction) return false;
    if (stageIdOpt && mode === "A" && l.run.stageId !== stageIdOpt) return false;
    if (mode === "B") {
      return (l.run.arenaTime || 0) > 0 || (l.run.totalKills || 0) > 0 || (l.run.arenaStep || 0) > 0;
    }
    return (l.run.waveIdx || 0) > 0 || (l.run.totalKills || 0) > 0 || (Array.isArray(l.run.towers) && l.run.towers.length > 0);
  }

  function openResumeOrRestartModal(mode, faction, targetStageId) {
    const l = getActiveLord();
    const run = l && l.run;
    if (!hasResumableRun(mode, faction, null)) {
      startStage(targetStageId || state.stageId || "bamboo_zig", false, mode, faction);
      dismissTitleScreen();
      return;
    }
    setModalChoiceLock(false);
    const stRun = DATA.getStage(run.stageId || targetStageId || "bamboo_zig");
    const stNew = DATA.getStage(targetStageId || run.stageId || "bamboo_zig");
    const diffStage = (mode === "A" && stRun.id !== stNew.id);
    const progTxt = mode === "B"
      ? `⚔️ 階段 ${Math.min(7, (run.arenaStep || 0) + 1)}/7 · ⏱️ ${Math.floor(run.arenaTime || 0)}s · 💰${Math.floor(run.gold || 0)} · 🔮${Math.floor(run.might || 0)}`
      : `🚩 第 ${(run.waveIdx || 0) + 1}/${stRun.waves.length} 波 · ❤️${run.hp || 20} · 💰${Math.floor(run.gold || 0)}`;
    modalTitle.textContent = "⚔️ 繼續或重新開始？";
    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;margin-bottom:12px;text-align:center">
        <b>暫存進度：${stRun.name}</b>（${mode === "B" ? "模式 B・野戰" : "模式 A・塔防"}）<br>
        <span style="display:inline-block;margin-top:4px;font-size:13.5px;color:#1b6e4a">${progTxt}</span>
        ${diffStage ? `<br><span style="display:inline-block;margin-top:4px;font-size:12px;color:#9c4a08">📍 你目前選擇的新關卡：<b>${stNew.name}</b></span>` : ""}
      </div>
      <div class="resumeChoiceGrid">
        <button type="button" id="btnChoiceResume" class="primaryBtn" style="min-height:48px;font-size:15px">▶️ 繼續上一局${diffStage ? `（${stRun.shortName}）` : ""}</button>
        <button type="button" id="btnChoiceRestart" class="primaryBtn danger" style="min-height:48px;font-size:15px">🔄 重新開始${diffStage ? `（${stNew.shortName}）` : ""}</button>
      </div>
    `;
    document.getElementById("btnChoiceResume").onclick = () => {
      modalOverlay.classList.add("hidden");
      if (applySerializableRun(l.run)) {
        if (mode === "B" && (state.arenaTime || 0) > 0) state.phase = "battle";
        dismissTitleScreen();
        showToast("▶️ 已接續上一局進度！", "", true);
      } else {
        startStage(targetStageId || st.id, false, mode, faction);
        dismissTitleScreen();
      }
    };
    document.getElementById("btnChoiceRestart").onclick = () => {
      modalOverlay.classList.add("hidden");
      if (activeLordName && lordsMap[activeLordName]) {
        lordsMap[activeLordName].run = null;
        persistLordsLocal();
      }
      startStage(targetStageId || st.id, false, mode, faction);
      dismissTitleScreen();
      showToast("🔄 已重新開局！", "", true);
    };
    modalOverlay.classList.remove("hidden");
  }

  function applySerializableRun(obj) {
    if (!obj || !obj.stageId) return false;
    if (!isRunVersionValid(obj)) return false;
    const st = DATA.getStage(obj.stageId);
    if (!isStageUnlocked(st)) return false;
    state.gameMode = obj.gameMode === "B" ? "B" : "A";
    state.faction = (obj.faction && FACTIONS[obj.faction]) ? obj.faction : "shu";
    state.trophies = Array.isArray(obj.trophies) ? [...obj.trophies] : [];
    state.upcomingRival = null; state.rolledRivalWave = -1;
    state.stageId = st.id; state.stage = st;
    state.activePads = state.gameMode === "B" ? [] : st.pads;
    state.gold = Number(obj.gold) || st.startGold;
    state.hp = Number(obj.hp) || ECON.startHp;
    state.campMaxHp = ECON.campMaxHp;
    const savedCamp = typeof obj.campHp === "number" ? obj.campHp : (typeof obj.wallHp === "number" ? obj.wallHp : ECON.campMaxHp);
    state.campHp = Math.max(1, savedCamp);
    state.campHitFlash = 0;
    state.classTiers = obj.classTiers
      ? { soldier_shield: obj.classTiers.soldier_shield || 1, soldier_spear: obj.classTiers.soldier_spear || 1, soldier_archer: obj.classTiers.soldier_archer || 1 }
      : { soldier_shield: 1, soldier_spear: 1, soldier_archer: 1 };
    state.selectedUnitId = null;
    state.waveIdx = Math.max(0, Number(obj.waveIdx) || 0);
    state.might = Number(obj.might) || 0;
    state.streak = Number(obj.streak) || 0;
    state.totalKills = Number(obj.totalKills) || 0;
    state.meatEarnedRun = Number(obj.meatEarnedRun) || 0;
    state.score = Number(obj.score) || 0;
    state.scoreSubmitted = false;
    state.relics = Array.isArray(obj.relics) ? obj.relics.filter(rid => RELICS.some(r => r.id === rid)) : [];
    state.tactics = Array.isArray(obj.tactics) ? obj.tactics.filter(tid => TACTIC_CARDS.some(x => x.id === tid)) : [];
    state.pendingChoiceQueue = Array.isArray(obj.pendingChoiceQueue) ? obj.pendingChoiceQueue.map(x => ({ ...x, choiceIds: [...(x.choiceIds || [])] })) : [];
    state.rescueKits = Array.isArray(obj.rescueKits) ? obj.rescueKits.slice(0, 2) : [];
    state.weatherId = (obj.weatherId && WEATHERS[obj.weatherId]) ? obj.weatherId : "clear";
    state.nextWeatherId = (obj.nextWeatherId && WEATHERS[obj.nextWeatherId]) ? obj.nextWeatherId : null;
    state.modalLockedChoice = false;
    const legacyCnt = (Array.isArray(obj.unlockedPads) && obj.unlockedPads.length) ? obj.unlockedPads.length : 3;
    state.modeASlots = Math.min(ECON.maxModeASlots || 7, Math.max(ECON.initModeASlots || 3, Number(obj.modeASlots) || 3, legacyCnt));
    state.unlockedPads = (st.pads || []).map(p => p.id);
    state.padQuickPadId = null; state.padQuickMode = "actions"; state.padQuickChoices = [];
    const pqResEl = document.getElementById("padQuickCard"); if (pqResEl) pqResEl.classList.add("hidden");
    state.formationId = (obj.formationId && FORMATIONS[obj.formationId]) ? obj.formationId : "f_arrow";
    state.formationLv = Math.max(1, Math.min(5, Number(obj.formationLv) || 1));
    state.arenaTime = Number(obj.arenaTime) || 0;
    state.arenaStep = Number(obj.arenaStep) || 0;
    state.arenaReinforceCd = 1.5;
    state.moraleB = typeof obj.moraleB === "number" ? obj.moraleB : 50;
    state.allyMoraleTier = getMoraleTier(state.moraleB);
    state.enemyMoraleTier = getMoraleTier(100 - state.moraleB);
    state.tigerTokens = typeof obj.tigerTokens === "number" ? obj.tigerTokens : 1.5;
    state.shieldWallTimer = 0; state.sniperVolleyTimer = 0; state.enemyTacticActive = null; state.enemyTacticTimer = 0; state.enemyTacticCd = 26.0; state.monarchRallyCd = 0; state.dynamicRivalCd = 20.0;
    state.floorDrops = []; state.roombas = []; state.duelsOfferedB = 0; state.midDropCountB = 0; state.rivalsSpawnedB = 0; state.bossClearPause = 0; state.warDrumCdB = 0; state.treasBossPendingWin = false;
    state.arenaBossSpawned = false; state.arenaBossKilled = false; state.arenaBossTime = 0; state.arenaBossEnrageLv = 0;
    state.deadHeroesB = []; state.runLootLog = []; state.dupCompareQueue = [];
    state.soldiersLostB = Number(obj.soldiersLostB) || 0;
    state.burnsAppliedB = Number(obj.burnsAppliedB) || 0;
    state.goldEarnedB = Number(obj.goldEarnedB) || 0;
    state.endlessMode = !!obj.endlessMode;
    state.teamAtkBuffTimer = 0; state.autoWaveTimer = 0;
    state.phase = "prep"; state.leakedThisWave = false;
    cancelActionModes();
    state.enemies = []; state.projectiles = []; state.beams = [];
    state.skillFx = []; state.groundZones = []; state.particles = []; state.floatTexts = [];
    state.spawnQueue = []; state.drumCd = 0; state.drumTimer = 0; state.feastTimer = 0; state.screenShake = 0; state.hitstopTimer = 0; state.bossTelegraphs = []; state.comboUltFx = null; state.stageMech = initStageMechanic(st); state.shieldWallOn = false; state.volleyChargeTimer = 0; state.volleyWavesLeft = 0; state.volleyWaveTimer = 0; state.enemyFrenzyTimer = 0; state.duel = null; state.duelBannerSig = ""; const _dbAp = document.getElementById("duelBanner"); if (_dbAp) _dbAp.classList.add("hidden");
    state.towers = [];

    if (Array.isArray(obj.towers)) {
      for (const td of obj.towers) {
        const uChk = getUnitDef(td.heroId);
        if (!uChk || (!SOLDIERS[td.heroId] && uChk.faction && uChk.faction !== "neutral" && uChk.faction !== state.faction)) {
          state.gold += Number(td.spent) || 110;
          continue;
        }
        if (state.gameMode === "B") {
          const isMonarchSupport = !!(HEROES[td.heroId] && HEROES[td.heroId].isSupport);
          const isSide = !!td.isSidelineMonarch || isMonarchSupport;
          const pos = isSide
            ? { id: -1, x: MODE_B_FIELD.monarchX, y: MODE_B_FIELD.monarchY }
            : { id: -1, x: Number(td.x) || MODE_B_FIELD.campX, y: Number(td.y) || (MODE_B_FIELD.campY - 120) };
          const inst = createUnitInstance(pos, td.heroId, td);
          if (isSide) { inst.isSidelineMonarch = true; inst.facing = -1; }
          state.towers.push(inst);
        } else {
          // v4.3 模式 A 回歸純武將塔防：若舊存檔有小兵則自動退回銅錢！
          if (td.isSoldier || SOLDIERS[td.heroId]) {
            state.gold += Number(td.spent) || 50;
            continue;
          }
          const pad = state.activePads[td.padId];
          if (!pad) continue;
          if (!state.unlockedPads.includes(pad.id)) state.unlockedPads.push(pad.id);
          state.towers.push(createUnitInstance(pad, td.heroId, td));
        }
      }
    }
    recalcBondsAndStats();
    if (state.gameMode === "A") state.towers.filter(u => !u.isSoldier).forEach(h => syncHeroEscorts(h));
    resizeCanvas(true);
    updateHud();
    closeDrawer();
    endOverlay.classList.add("hidden");
    if (ART.ensureStageMap) ART.ensureStageMap(state.stage);
    if (ART.ensureWaveEnemies) ART.ensureWaveEnemies(state.stage, state.waveIdx);
    return true;
  }

  function autoSave(pushCloud) {
    if (isWipingAll || !activeLordName || !lordsMap[activeLordName]) return;
    const snap = state.phase === "over" ? null : ((state.gameMode === "A" && state.phase === "battle" && state.waveSnapshot) ? state.waveSnapshot : makeSerializableRun());
    lordsMap[activeLordName].run = snap;
    lordsMap[activeLordName].mode = state.gameMode;
    lordsMap[activeLordName].faction = state.faction;
    lordsMap[activeLordName].updatedAt = Date.now();
    persistLordsLocal();
    if (pushCloud) syncLordToCloud(false);
  }

  function retryCurrentWave() {
    if (!state.waveSnapshot) { showToast("尚無本波快照"); return; }
    applySerializableRun(state.waveSnapshot);
    showToast(`⏪ 已回溯第 ${state.waveIdx + 1} 波`);
  }

  // =========================================================
  // 單位建置（犬兵 / 唯一犬武將）、統帥光環與屬性運算
  // =========================================================
  function createUnitInstance(pad, unitId, restore) {
    const isSoldier = !!SOLDIERS[unitId];
    const u = getUnitDef(unitId);
    const initTier = isSoldier ? (state.classTiers[unitId] || 1) : 1;
    const baseHp = u.maxHp || 300;
    return {
      id: state.nextEntityId++,
      padId: pad.id,
      x: pad.x, y: pad.y,
      targetX: pad.x, targetY: pad.y,
      isMoving: false,
      heroId: unitId,
      isSoldier,
      tier: initTier,
      level: restore ? restore.level : 1,
      hp: baseHp, maxHp: baseHp, shieldHp: 0, downTimer: 0,
      effHeal: u.healAmt || 0, effShield: u.shieldAmt || 0,
      effDmgRed: u.dmgRed || 0, effThorns: u.thorns || 0,
      hitFlash: 0, respawnTimer: 0, luxunStacks: 0,
      leaderId: null, scatterTimer: 0, scatterX: pad.x, scatterY: pad.y,
      lockedEnemyId: null, kiteTimer: 0, kiteCd: 0, kiteDirX: 0, kiteDirY: 1, kiteSpinDir: (Math.random() < 0.5 ? 1 : -1),
      homeOffX: (Math.random() - 0.5) * 460, homeOffY: (Math.random() - 0.5) * 95,
      isSidelineMonarch: false, speechBubble: "", speechEffect: "", speechTimer: 0, speechIsBad: false, distractTimer: 0,
      eatingTimer: 0, puffedTimer: 0, eventBuffTimer: 0, eventDebuffTimer: 0, wineBuffTimer: 0, monCritTimer: 0, monFireTimer: 0,
      exp: restore ? (restore.exp || 0) : 0,
      merit: restore ? (restore.merit || 0) : 0,
      upBonuses: (restore && restore.upBonuses) ? { ...restore.upBonuses } : { dmgAdd: 0, rangeAdd: 0, critAdd: 0, critMAdd: 0, rateAdd: 0, penAdd: 0, bossDmgAdd: 0, hpAdd: 0, redAdd: 0, auraAdd: 0, healAdd: 0 }, lv3SpecName: (restore && restore.lv3SpecName) ? restore.lv3SpecName : "", branchPath: (restore && restore.branchPath) ? restore.branchPath : null, treeFx: (restore && restore.treeFx) ? { ...restore.treeFx } : {}, treeTags: (restore && Array.isArray(restore.treeTags)) ? [...restore.treeTags] : [],
      meritRank: restore ? (restore.meritRank || 1) : 1,
      isEscort: false,
      ownerHeroId: null,
      escortSlot: 0,
      panicTimer: 0,
      panicDirX: 0, panicDirY: 0, panicTurnCd: 0,
      skills: restore && restore.skills ? { ...restore.skills } : { 3: null, 6: null, 9: null },
      ultChoice: restore ? (restore.ultChoice || "A") : "A",
      hasPendingSkill: false,
      rage: restore ? (restore.rage || 0) : 0,
      ultDash: null,
      ultFrenzyTimer: 0,
      moveBoostTimer: 0,
      spent: restore ? restore.spent : u.cost,
      fought: restore ? !!restore.fought : false,
      cd: 0, atkCount: 0, atkAnim: 0, facing: 1,
      waveDmg: 0, totalDmg: restore ? (restore.totalDmg || 0) : 0,
      kills: restore ? (restore.kills || 0) : 0,
      recentHits: [], frenzyTimer: 0,
      rampTargetId: null, rampStacks: 0,
      blockingCount: 0,
      buffs: [],
      effDmg: u.dmg, effRate: u.rate, effRange: u.range, effAuraRange: u.range,
      effCrit: u.crit, effCritMult: 1.85, effArmorBreak: u.armorBreak || 0, effMagBreak: u.magBreak || 0,
      effBlock: u.block || 0, effPierce: u.pierce || 1, effMultiShot: u.multiShot || 1,
      effArmorPen: 0, effStunBonus: 0, effAntiHeal: u.antiHeal || 0,
      soldierShock: false, soldierKillGold: 0,
      canSeeStealth: !!u.trueSight, adjTaoyuan: false, adjLubuExec: u.executePct || 0,
      shieldBonusMult: 1.0, wolongComboBoost: 1.0, rageGainMult: 1.0
    };
  }

  // v4.2 兵種營級整體升級（一次升級，場上與未來全部同兵種瞬間進化！）
  function upgradeSoldierClass(soldierId) {
    const s = SOLDIERS[soldierId];
    if (!s) return false;
    if (!isSoldierUnlockedB(soldierId)) {
      showToast(`🔒 【${s.shortName}】尚未解鎖（剩 ${getSoldierUnlockRemB(soldierId)}s）`, "", true);
      return false;
    }
    const curLv = state.classTiers[soldierId] || 1;
    if (curLv >= s.tiers.length) return false;
    const nextT = s.tiers[curLv];
    if (state.gold < nextT.cost) {
      showToast(`銅錢不足（升階需 💰${nextT.cost}）`);
      return false;
    }
    state.gold -= nextT.cost;
    state.classTiers[soldierId] = nextT.tier;
    state.might += 5;

    for (const t of state.towers) {
      if (t.isSoldier && t.heroId === soldierId) {
        t.tier = nextT.tier;
        if (!(t.respawnTimer > 0)) addRing(t.x, t.y, 64, "#ffe066", 4);
      }
    }
    recalcBondsAndStats();
    for (const t of state.towers) {
      if (t.isSoldier && t.heroId === soldierId && !(t.respawnTimer > 0)) {
        t.hp = Math.min(t.maxHp, t.hp + t.maxHp * 0.40);
      }
    }
    playSfx("build");
    showToast(`⬆️ 【${s.shortName}】全營晉升 ${"★".repeat(nextT.tier)}${nextT.name}！軍威 +4`, "cardDrop");
    updateHud();
    renderModeBBar(true);
    if (state.drawerMode !== "none") renderDrawer();
    autoSave();
    return true;
  }

  // v6.0 模式 B：不排排站的有機散落出生點（近／中／遠明顯拉開距離！）
  function getOrganicSpawnPosB(row) {
    const f = MODE_B_FIELD;
    let yMin = 695, yMax = 775;
    if (row === "mid") { yMin = 780; yMax = 855; }
    else if (row === "back") { yMin = 865; yMax = 935; }
    // 🛡️ v9.6.3 智慧三線補位：自動偵測左(165)／中(400)／右(635)哪一路同排兵最少，優先補防空洞！
    const laneCenters = [165, 400, 635];
    const rowUnits = state.towers.filter(u => !u.isSidelineMonarch && !(u.respawnTimer > 0) && ((getUnitDef(u.heroId) || {}).row === row));
    const counts = laneCenters.map(cx => rowUnits.filter(u => Math.abs(u.x - cx) < 125).length);
    let minCnt = Math.min(...counts);
    const weakIdx = counts.map((c, i) => (c === minCnt ? i : -1)).filter(i => i >= 0);
    const chosenLaneX = laneCenters[weakIdx[Math.floor(Math.random() * weakIdx.length)]];
    for (let tries = 0; tries < 10; tries++) {
      const x = Math.max(f.minX + 40, Math.min(f.maxX - 40, chosenLaneX + (Math.random() - 0.5) * 86));
      const y = yMin + Math.random() * (yMax - yMin);
      const tooClose = state.towers.some(t => Math.hypot(t.x - x, t.y - y) < 44);
      if (!tooClose || tries === 9) return { x, y };
    }
    return { x: chosenLaneX, y: (yMin + yMax) / 2 };
  }

  function getAliveCombatHeroesB() {
    return state.towers.filter(t => !t.isSoldier && !t.isSidelineMonarch);
  }

  function getMaxSoldiersB() {
    const everHeroes = getAliveCombatHeroesB().length + state.deadHeroesB.length;
    return (ECON.baseSoldierPairsB + Math.min(ECON.maxCombatHeroesB, everHeroes)) * 2;
  }

  // 🆓🔮 v9.2 模式 B 全面自由招兵（無時間鎖！）＋ 資源脫鉤（💰專管小兵｜🔮戰魂專管武將召喚與升級！）

  // 📊 v9.5 雙邊「士氣拔河」自動升階引擎（雙方小兵皆隨殺敵戰功與士氣自動換甲！）
  function getMoraleTier(m, curTier) {
    const t = curTier || 2;
    // 防抖緩衝帶（Hysteresis）：升階門檻 36 / 64 / 80 / 90，降階需跌破門檻以下 6 點，絕不卡邊界來回閃跳！
    if (t >= 5) { if (m < 84) return getMoraleTier(m, 4); return 5; }
    if (t === 4) { if (m >= 90) return 5; if (m < 74) return getMoraleTier(m, 3); return 4; }
    if (t === 3) { if (m >= 80) return 4; if (m < 58) return getMoraleTier(m, 2); return 3; }
    if (t === 2) { if (m >= 64) return 3; if (m < 30) return 1; return 2; }
    if (m >= 36) return getMoraleTier(m, 2);
    return 1;
  }

  const DOG_FUN_IDS = ["eq_b_dog_bone", "eq_b_dog_frisbee", "eq_b_dog_chicken", "eq_m_dog_cone", "eq_m_dog_roomba", "eq_m_dog_wagyu"];

  // 🔨 v9.6 收緊版裝備拆解表（回收零錢、絕不浮濫！藍裝不給殘片）
  function getSalvageReward(rarity) {
    if (rarity === "legend") return { shards: 2, iron: 7, meat: 20 };
    if (rarity === "epic")   return { shards: 1, iron: 4, meat: 12 };
    return { shards: 0, iron: 2, meat: 6 };
  }

  // 🌟 v9.6 戰場實體地板掉寶光柱（掉落地板彈跳旋轉，2.8s自動或點擊飛入袋中！）
  function spawnFloorLootDrop(x, y, def) {
    if (!def || state.phase !== "battle") return;
    const fx = Math.max(100, Math.min(MAP_W - 100, (x || 400) + (Math.random() - 0.5) * 44));
    const fy = Math.max(380, Math.min(860, (y || 560) + (Math.random() - 0.5) * 32));
    state.floorDrops.push({ id: state.nextEntityId++, x: fx, y: fy, def, life: 3.4, maxLife: 3.4 });
    playSfx("meat");
  }

  // 🎲 v9.6 討伐池未擁有 ×3 權重抽獎（杜絕連歪重複裝！）
  function pickWeightedEquipFromPool(poolIds) {
    const l = getActiveLord();
    const owned = new Set((l && l.bag || []).map(x => x.id));
    const valid = (poolIds || []).filter(id => getEquipDef(id));
    if (!valid.length) return "eq_w_shred";
    const weighted = [];
    for (const id of valid) {
      const w = owned.has(id) ? 1 : 3;
      for (let k = 0; k < w; k++) weighted.push(id);
    }
    return weighted[Math.floor(Math.random() * weighted.length)];
  }

  // 🎁 v10.2 模式 B 嚴格分階掉寶池（絕不浮誇跳級・對應難度掉剛好能過下一階的裝備！）
  function getModeBTieredDropPool(diffId, bountyObj) {
    const bountyPool = (bountyObj && bountyObj.drops && bountyObj.drops.length) ? bountyObj.drops : DOG_FUN_IDS;
    if (diffId === "normal") {
      // 🟢 普通：只掉藍裝進階／紫裝史詩／6件搞笑狗狗裝（0% 傳說！刷 2~3 場穩拿武裝推 A2~A3）
      return [
        ...DOG_FUN_IDS,
        "eq_w_blood", "eq_w_jade",
        "eq_m_zhuafeng", "eq_m_ironhorse", "eq_m_dilu", "eq_m_jueying",
        "eq_b_jinfan", "eq_b_mengde", "eq_b_taiping", "eq_b_firebook", "eq_b_shadow"
      ].filter(id => { const eq = getEquipDef(id); return eq && (eq.rarity === "rare" || eq.rarity === "epic"); });
    }
    if (diffId === "asura") {
      // 🔴 修羅：100% 純傳說神兵（討伐目標傳說池；若打黑熊則鎖定赤兔／孫子／八卦等頂級傳說！）
      const legOnly = bountyPool.filter(id => { const eq = getEquipDef(id); return eq && eq.rarity === "legend"; });
      return legOnly.length ? legOnly : ["eq_m_chitu", "eq_b_sunzi", "eq_b_bagua"];
    }
    // 🟣 菁英：討伐目標的史詩＋傳說專武（過濾普通／稀有裝，對應 A4~A5 與魔關羽試煉）
    const elitePool = bountyPool.filter(id => { const eq = getEquipDef(id); return eq && (eq.rarity === "epic" || eq.rarity === "legend"); });
    return elitePool.length ? elitePool : ["eq_w_jade", "eq_m_dilu", "eq_b_taiping", "eq_b_firebook"];
  }

  // 🤖 v9.6 自主巡航掃地機器人 AI（吸彈幕、撞小怪、偶爾發呆轉圈賣萌！）
  function updateDogRoombasAndDrops(step) {
    // 1) 更新地板掉寶光柱
    if (Array.isArray(state.floorDrops) && state.floorDrops.length > 0) {
      for (let i = state.floorDrops.length - 1; i >= 0; i--) {
        state.floorDrops[i].life -= step;
        if (state.floorDrops[i].life <= 0) {
          const fd = state.floorDrops[i];
          addSparks(fd.x, fd.y - 24, "#ffe066", 10);
          state.floorDrops.splice(i, 1);
        }
      }
    }
    // 2) 同步配戴「掃地機器人」的武將巡航機
    const wearers = state.towers.filter(u => !u.isSoldier && !(u.respawnTimer > 0) && !(u.downTimer > 0) && hasEquipFx(u, "dog_roomba"));
    const wearIds = new Set(wearers.map(u => u.id));
    state.roombas = (state.roombas || []).filter(rb => wearIds.has(rb.ownerId));
    for (const w of wearers) {
      if (!state.roombas.some(rb => rb.ownerId === w.id)) {
        state.roombas.push({
          id: state.nextEntityId++, ownerId: w.id,
          x: w.x, y: w.y - 16,
          vx: (Math.random() < 0.5 ? 1 : -1) * 95,
          vy: (Math.random() < 0.5 ? 1 : -1) * 75,
          spin: 0, bumpCd: 0, idleTimer: 0, nextIdleCd: 7 + Math.random() * 6
        });
      }
    }
    const minX = state.gameMode === "B" ? MODE_B_FIELD.minX + 20 : 120;
    const maxX = state.gameMode === "B" ? MODE_B_FIELD.maxX - 20 : 680;
    const minY = state.gameMode === "B" ? 450 : 280;
    const maxY = state.gameMode === "B" ? 880 : 1080;
    for (const rb of state.roombas) {
      const owner = state.towers.find(u => u.id === rb.ownerId);
      rb.bumpCd = Math.max(0, (rb.bumpCd || 0) - step);
      if ((rb.idleTimer || 0) > 0) {
        rb.idleTimer = Math.max(0, rb.idleTimer - step);
        rb.spin += step * 8.5;
        continue;
      }
      rb.nextIdleCd = (rb.nextIdleCd || 8) - step;
      if (rb.nextIdleCd <= 0) {
        rb.idleTimer = 1.25;
        rb.nextIdleCd = 9 + Math.random() * 6;
        continue;
      }
      rb.spin += step * 4.2;
      rb.x += rb.vx * step;
      rb.y += rb.vy * step;
      if (rb.x < minX || rb.x > maxX) { rb.vx = -rb.vx; rb.x = Math.max(minX, Math.min(maxX, rb.x)); }
      if (rb.y < minY || rb.y > maxY) { rb.vy = -rb.vy; rb.y = Math.max(minY, Math.min(maxY, rb.y)); }
      // 撞飛路過小怪並造成輕微碰撞傷
      if (rb.bumpCd <= 0 && owner) {
        for (const e of state.enemies) {
          if (e.dead || e.spawnInvuln > 0 || (getEnemyDef(e.type) || {}).flying) continue;
          if (Math.hypot(e.x - rb.x, e.y - rb.y) <= 44) {
            rb.bumpCd = 0.65;
            knockbackEnemy(e, 32);
            damageEnemy(e, Math.max(24, owner.effDmg * 0.55), "phys", owner, false, { silent: true, noCombo: true });
            addRing(rb.x, rb.y, 38, "#6df5c8", 2.6);
            rb.vx = -rb.vx + (Math.random() - 0.5) * 35;
            rb.vy = -rb.vy + (Math.random() - 0.5) * 35;
            break;
          }
        }
      }
    }
  }

  function shiftMoraleB(delta, reason) {
    if (state.gameMode !== "B" || !delta) return;
    const prevAllyT = state.allyMoraleTier || 2;
    const prevEnemyT = state.enemyMoraleTier || 2;
    // ⚖️ v9.6.2 兩段阻力曲線：高士氣越難再推，確保小兵循序漸進不會開局衝頂！
    let effDelta = delta;
    const curM = typeof state.moraleB === "number" ? state.moraleB : 50;
    if (effDelta > 0) {
      if (curM >= 80) effDelta *= 0.30;
      else if (curM >= 62) effDelta *= 0.50;
    } else if (effDelta < 0) {
      if (curM <= 20) effDelta *= 0.35;
      else if (curM <= 38) effDelta *= 0.55;
    }
    state.moraleB = Math.max(2, Math.min(98, curM + effDelta));
    state.allyMoraleDir = delta > 0 ? 1 : -1;
    state.allyMoraleIndTimer = 2.6;

    const newAllyT = getMoraleTier(state.moraleB, prevAllyT);
    const newEnemyT = getMoraleTier(100 - state.moraleB, prevEnemyT);
    state.allyMoraleTier = newAllyT;
    state.enemyMoraleTier = newEnemyT;

    if (newAllyT !== prevAllyT) {
      state.classTiers = { soldier_shield: newAllyT, soldier_spear: newAllyT, soldier_archer: newAllyT };
      for (const t of state.towers) {
        if (t.isSoldier && !(t.respawnTimer > 0)) {
          t.tier = newAllyT;
          if (newAllyT > prevAllyT) addRing(t.x, t.y, 48, "#8effca", 3.2);
        }
      }
      recalcBondsAndStats();
      const nowT = state.time || 0;
      if (nowT - (state._lastMoraleToastT || -99) >= 5.5) {
        state._lastMoraleToastT = nowT;
        if (newAllyT > prevAllyT) {
          playSfx("meat");
          showToast(`🔥 士氣高昂！我軍小兵晉升 ★${newAllyT} 階！`, "cardDrop", true);
        } else {
          showToast(`⚠️ 士氣受挫！我軍小兵降至 ★${newAllyT} 階！`, "", true);
        }
      }
    }
    if (newEnemyT > prevEnemyT && newEnemyT >= 3) {
      showToast(`🔴 敵軍士氣高漲！敵兵強化至 ★${newEnemyT} 階！`, "", true);
    }
  }

  function consumeTigerTally(cost) {
    const need = cost || 1;
    if ((state.tigerTokens || 0) < need) {
      showToast(`🐯 虎符不足（需 1 枚，每 14 秒自動回復 1 枚）`, "", true);
      return false;
    }
    state.tigerTokens = Math.max(0, (state.tigerTokens || 0) - need);
    return true;
  }

  function refundTigerTally(amt, reasonTxt) {
    const cap = (ECON && ECON.tigerMax) || 3.0;
    state.tigerTokens = Math.min(cap, (state.tigerTokens || 0) + (amt || 0.5));
    shiftMoraleB(8, "counter");
    playSfx("meat");
    if (reasonTxt) showToast(reasonTxt, "cardDrop", true);
  }

  // ⚡ v9.5 模式 B 武將一鍵升階（取消繁瑣二選一與大抽屜，點一下直接變強並回血救場！）
  function upgradeHeroInstantB(unit) {
    if (!unit || unit.isSoldier || unit.level >= ECON.maxLevel) return false;
    const cost = getHeroSoulUpgradeCostB(unit);
    if (state.might < cost) {
      showToast(`🔮 戰魂不足（升階需 🔮${cost}）`, "", true);
      return false;
    }
    state.might -= cost;
    unit.level++;
    if (!unit.upBonuses) unit.upBonuses = { dmgAdd: 0, rangeAdd: 0, critAdd: 0, critMAdd: 0, rateAdd: 0, penAdd: 0, bossDmgAdd: 0, hpAdd: 0, redAdd: 0, auraAdd: 0, healAdd: 0 };
    unit.upBonuses.dmgAdd = (unit.upBonuses.dmgAdd || 0) + 0.22;
    unit.upBonuses.rateAdd = (unit.upBonuses.rateAdd || 0) + 0.12;
    unit.upBonuses.hpAdd = (unit.upBonuses.hpAdd || 0) + 0.20;
    unit.upBonuses.critAdd = (unit.upBonuses.critAdd || 0) + 0.06;
    recalcBondsAndStats();
    unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * 0.35);
    playSfx("build");
    addRing(unit.x, unit.y, 76, "#ffe066", 4.5);
    addFloatText(unit.x, unit.y - 84, `⬆️ Lv.${unit.level} 全能力大幅強化!`, "#ffe66d", 15, true);
    updateHud();
    renderModeBBar();
    autoSave();
    return true;
  }

  // 🥁 v9.6.4 模式 B 金幣消耗技「戰鼓鼓舞 💰80」（招滿兵後花多餘金幣回虎符＋全軍回血加速＋拉士氣！）
  function triggerWarDrumB() {
    if (state.gameMode !== "B" || state.phase !== "battle") return;
    if ((state.warDrumCdB || 0) > 0) {
      showToast(`🥁 戰鼓冷卻中（剩 ${Math.ceil(state.warDrumCdB)}s）`, "", true);
      return;
    }
    const cost = 90;
    if (state.gold < cost) {
      showToast(`💰 銅錢不足（擊鼓鼓舞需 💰${cost}）`, "", true);
      return;
    }
    state.gold -= cost;
    state.warDrumCdB = 12.0;
    state.drumTimer = Math.max(state.drumTimer || 0, 4.5);
    const maxT = (ECON && ECON.tigerMax) || 3.0;
    state.tigerTokens = Math.min(maxT, (state.tigerTokens || 0) + 0.65);
    for (const u of state.towers) {
      if (!u.isSidelineMonarch && !(u.respawnTimer > 0)) {
        u.panicTimer = 0;
        u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.08));
        addRing(u.x, u.y, 44, "#ffe066", 2.8);
      }
    }
    shiftMoraleB(6, "wardrum");
    playSfx("wave");
    addRing(400, 660, 260, "#ffe066", 4.5);
    addFloatText(400, 560, "🥁 戰鼓雷鳴！+0.75虎符・全軍攻速+24%！", "#ffe66d", 17.5, true);
    updateHud();
    renderModeBBar();
  }

  // 📣 v9.5 慌亂軍心時，場邊主公 65% 機率跳出搞笑鼓舞重整全軍！
  function tryMonarchPanicRally() {
    if (state.gameMode !== "B" || (state.monarchRallyCd || 0) > 0) return;
    const sideM = state.towers.find(t => !t.isSoldier && t.isSidelineMonarch);
    if (!sideM) return;
    const cfg = MONARCH_COMMANDS[sideM.heroId];
    if (!cfg || !Array.isArray(cfg.rally) || !cfg.rally.length) return;
    state.monarchRallyCd = 8.5;
    if (Math.random() > 0.65) return;
    const pick = cfg.rally[Math.floor(Math.random() * cfg.rally.length)];
    sideM.speechBubble = pick.say;
    sideM.speechEffect = pick.tag;
    sideM.speechTimer = 4.2;
    sideM.speechIsBad = false;
    for (const u of state.towers) {
      if (u.isSoldier && (u.panicTimer || 0) > 0) u.panicTimer = 0;
    }
    state.rallyOrderTimer = 2.8;
    shiftMoraleB(10, "rally");
    playSfx("meat");
    addRing(sideM.x, sideM.y, 180, "#ffe46b", 4);
    addFloatText(400, 620, "📣 主公激勵！慌亂全解・士氣+10！", "#ffe66d", 17, true);
  }

  // 🧱 v9.5 模式 B 雙輪剛性防重疊碰撞解算（所有小兵與武將絕不疊成一團！）
  function resolveModeBCollisions() {
    if (state.gameMode !== "B") return;
    const f = MODE_B_FIELD;
    const allies = state.towers.filter(u => !u.isSidelineMonarch && !(u.respawnTimer > 0) && !u.ultDash);
    const enemies = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < allies.length; i++) {
        const a = allies[i];
        for (let j = i + 1; j < allies.length; j++) {
          const b = allies[j];
          const minD = (!a.isSoldier && !b.isSoldier) ? 56 : ((!a.isSoldier || !b.isSoldier) ? 48 : 42);
          let dx = b.x - a.x, dy = b.y - a.y;
          let d = Math.hypot(dx, dy);
          if (d < 0.01) { dx = (j % 2 === 0 ? 1 : -1); dy = 0.5; d = Math.hypot(dx, dy); }
          if (d < minD) {
            const ov = (minD - d) * 0.52;
            const nx = dx / d, ny = dy / d;
            a.x = Math.max(f.minX, Math.min(f.maxX, a.x - nx * ov));
            a.y = Math.max(f.minY, Math.min(f.maxY, a.y - ny * ov));
            b.x = Math.max(f.minX, Math.min(f.maxX, b.x + nx * ov));
            b.y = Math.max(f.minY, Math.min(f.maxY, b.y + ny * ov));
          }
        }
      }
      for (let i = 0; i < enemies.length; i++) {
        const a = enemies[i];
        const aBig = !!(a.isRival || (getEnemyDef(a.type) || {}).boss);
        for (let j = i + 1; j < enemies.length; j++) {
          const b = enemies[j];
          const bBig = !!(b.isRival || (getEnemyDef(b.type) || {}).boss);
          const minD = (aBig || bBig) ? 52 : 42;
          let dx = b.x - a.x, dy = b.y - a.y;
          let d = Math.hypot(dx, dy);
          if (d < 0.01) { dx = (j % 2 === 0 ? 1 : -1); dy = -0.5; d = Math.hypot(dx, dy); }
          if (d < minD) {
            const ov = (minD - d) * 0.52;
            const nx = dx / d, ny = dy / d;
            a.x = Math.max(f.minX, Math.min(f.maxX, a.x - nx * ov));
            a.y = Math.max(f.minY, Math.min(f.maxY, a.y - ny * ov));
            b.x = Math.max(f.minX, Math.min(f.maxX, b.x + nx * ov));
            b.y = Math.max(f.minY, Math.min(f.maxY, b.y + ny * ov));
          }
        }
      }
      for (let i = 0; i < allies.length; i++) {
        const a = allies[i];
        for (let j = 0; j < enemies.length; j++) {
          const e = enemies[j];
          if ((getEnemyDef(e.type) || {}).flying) continue;
          const eIsBossOrRival = !!(e.isRival || (getEnemyDef(e.type) || {}).boss || e.isArenaBoss);
          const minD = 36;
          let dx = e.x - a.x, dy = e.y - a.y;
          let d = Math.hypot(dx, dy);
          if (d < 0.01) { dx = 1; dy = -0.5; d = Math.hypot(dx, dy); }
          if (d < minD) {
            const ov = (minD - d) * 0.55;
            const nx = dx / d, ny = dy / d;
            if (eIsBossOrRival && a.isSoldier) {
              // 敵將／魔王直接撞開小兵，不被小兵肉牆卡住！
              a.x = Math.max(f.minX, Math.min(f.maxX, a.x - nx * ov * 1.8));
              a.y = Math.max(f.minY, Math.min(f.maxY, a.y - ny * ov * 1.8));
            } else {
              a.x = Math.max(f.minX, Math.min(f.maxX, a.x - nx * ov));
              a.y = Math.max(f.minY, Math.min(f.maxY, a.y - ny * ov));
              e.x = Math.max(f.minX, Math.min(f.maxX, e.x + nx * ov));
              e.y = Math.max(f.minY, Math.min(f.maxY, e.y + ny * ov));
            }
          }
        }
      }
    }
  }

  // 💥 v9.5 敵將蓄力 2.8s 無雙爆發判定（開銅牆鐵壁→盾兵硬扛吹飛退滑！沒開→直劈我將＋震慌小兵！）
  function resolveEnemyRivalMusouB(e) {
    if (!e || e.dead) return;
    const bDiffDmg = (getActiveModeBDiff().dmgMul || 1.0);
    const shieldUp = !!(state.shieldWallOn || (state.shieldWallTimer || 0) > 0);
    const frontShields = state.towers.filter(u => u.isSoldier && u.heroId === "soldier_shield" && !(u.respawnTimer > 0));
    const aliveHeroes = state.towers.filter(u => !u.isSoldier && !u.isSidelineMonarch && !(u.respawnTimer > 0));

    playSfx("ult");
    triggerScreenFeedback(5.5, 0.035);
    state.skillFx.push({ kind: "halberdCross", x: e.x, y: e.y + 55, radius: 190, life: 0.52, maxLife: 0.52 });

    if (shieldUp && frontShields.length > 0) {
      for (const sh of frontShields) {
        const shDmg = Math.round(sh.maxHp * 0.22 * bDiffDmg);
        damageFriendlyUnit(sh, shDmg, e);
        const angle = Math.atan2(sh.y - e.y, sh.x - e.x);
        sh.kbVx = Math.cos(angle) * 140;
        sh.kbVy = Math.max(175, Math.abs(Math.sin(angle)) * 245);
        sh.kbTimer = 0.42;
      }
      addRing(400, 700, 260, "#8effca", 5);
      addFloatText(400, 620, "🛡️ 銅牆鐵壁硬扛無雙！盾兵震退！", "#8effca", 18, true);
      refundTigerTally(0.5, "🛡️ 完美格擋敵將無雙！回 +0.5 虎符・士氣 +8！");
    } else {
      const tgtHero = aliveHeroes.length
        ? [...aliveHeroes].sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))[0]
        : null;
      if (tgtHero) {
        const rawHeroDmg = Math.round(tgtHero.maxHp * 0.34 * bDiffDmg);
        damageFriendlyUnit(tgtHero, rawHeroDmg, e);
        addFloatText(tgtHero.x, tgtHero.y - 82, `💥 慘吃敵將無雙 -${rawHeroDmg}!`, "#ff4d66", 17, true);
      }
      let panicked = 0;
      for (const u of state.towers) {
        if (u.isSoldier && !(u.respawnTimer > 0) && Math.hypot(u.x - e.x, u.y - e.y) <= 260) {
          u.panicTimer = 3.5;
          const ang = Math.atan2(u.y - e.y, u.x - e.x);
          u.kbVx = Math.cos(ang) * 150;
          u.kbVy = Math.max(120, Math.abs(Math.sin(ang)) * 185);
          u.kbTimer = 0.34;
          panicked++;
        }
      }
      shiftMoraleB(-8, "enemy_musou");
      if (panicked > 0) {
        addFloatText(e.x, e.y + 40, `😱 ${panicked} 名士兵被打到慌亂！`, "#ff99aa", 15.5, true);
        setTimeout(() => { if (state.phase === "battle" && state.gameMode === "B") tryMonarchPanicRally(); }, 650);
      }
    }
  }

  // ⚔️🐯 v9.5 模式 B 敵方兵法 AI ＋ 動態敵將調解（圍毆／被圍毆）＋ 提示條控制
  function updateModeBTacticsAndGank(step) {
    if (state.gameMode !== "B" || state.phase !== "battle") return;

    const maxT = (ECON && ECON.tigerMax) || 3.0;
    const regSec = (ECON && ECON.tigerRegenSec) || 14.0;
    if ((state.tigerTokens || 0) < maxT) {
      state.tigerTokens = Math.min(maxT, (state.tigerTokens || 0) + step / regSec);
    }

    if ((state.allyMoraleIndTimer || 0) > 0) state.allyMoraleIndTimer = Math.max(0, state.allyMoraleIndTimer - step);
    // ⚖️ v9.6 士氣緩慢回歸中線（避免鎖死單邊）＋ 壓軸清場暫停計時
    if ((state.bossClearPause || 0) > 0) state.bossClearPause = Math.max(0, state.bossClearPause - step);
    if ((state.moraleB || 50) > 58) state.moraleB = Math.max(50, state.moraleB - 0.28 * step);
    else if ((state.moraleB || 50) < 42) state.moraleB = Math.min(50, state.moraleB + 0.24 * step);
    const _aTNow = getMoraleTier(state.moraleB, state.allyMoraleTier || 2);
    const _eTNow = getMoraleTier(100 - state.moraleB, state.enemyMoraleTier || 2);
    if (_aTNow !== state.allyMoraleTier) {
      state.allyMoraleTier = _aTNow;
      state.classTiers = { soldier_shield: _aTNow, soldier_spear: _aTNow, soldier_archer: _aTNow };
      for (const u of state.towers) if (u.isSoldier) u.tier = _aTNow;
      recalcBondsAndStats();
    }
    state.enemyMoraleTier = _eTNow;
    // 🛡️ 若敵軍人數過少或落後，主動派出成編隊逆風反撲波（前坦＋中兵＋後奶），確保真拉鋸！
    if (!state.arenaBossSpawned && (state.bossClearPause || 0) <= 0 && state.enemies.length < 5 && (state.moraleB || 50) >= 62) {
      state._underdogCd = (state._underdogCd || 2.0) - step;
      if (state._underdogCd <= 0) {
        state._underdogCd = 9.5;
        const waveComp = state.arenaStep >= 2 ? ["boar", "turtle", "wolf", "snake", "fox"] : ["boar", "boar", "wolf", "rat", "rat"];
        waveComp.forEach((et, idx) => spawnEnemy(et, { tactic: "three_way", laneIdx: idx, hpMul: 1.12 }));
      }
    }
    if ((state.monarchRallyCd || 0) > 0) state.monarchRallyCd = Math.max(0, state.monarchRallyCd - step);
    if ((state.warDrumCdB || 0) > 0) state.warDrumCdB = Math.max(0, state.warDrumCdB - step);
    if ((state.sniperVolleyTimer || 0) > 0) state.sniperVolleyTimer = Math.max(0, state.sniperVolleyTimer - step);
    if ((state.shieldWallTimer || 0) > 0) {
      state.shieldWallTimer = Math.max(0, state.shieldWallTimer - step);
      state.shieldWallOn = state.shieldWallTimer > 0;
      if (!state.shieldWallOn) recalcBondsAndStats();
    } else if (state.shieldWallOn) {
      state.shieldWallOn = false;
      recalcBondsAndStats();
    }

    if ((state.enemyTacticTimer || 0) > 0) {
      state.enemyTacticTimer = Math.max(0, state.enemyTacticTimer - step);
      if (state.enemyTacticActive === "volley") {
        state._eVolleyTick = (state._eVolleyTick || 0.4) - step;
        if (state._eVolleyTick <= 0) {
          state._eVolleyTick = 1.35;
          const targets = state.towers.filter(u => !u.isSidelineMonarch && !(u.respawnTimer > 0));
          const shUp = !!(state.shieldWallOn || (state.shieldWallTimer || 0) > 0);
          if (targets.length) {
            state.skillFx.push({ kind: "arrowRain", x: 400, y: 740, radius: 220, life: 0.36, maxLife: 0.36 });
            const bDiffD = (getActiveModeBDiff().dmgMul || 1.0);
            for (const u of targets) {
              const rawV = Math.round((u.isSoldier ? 32 : 52) * bDiffD * (shUp ? 0.22 : 1.0));
              damageFriendlyUnit(u, rawV, null);
            }
          }
        }
      }
      if (state.enemyTacticTimer <= 0) {
        state.enemyTacticActive = null;
        state.enemyTacticCountered = false;
      }
    } else if (state.enemies.length >= 5 && state.arenaTime >= 28) {
      state.enemyTacticCd = (typeof state.enemyTacticCd === "number" ? state.enemyTacticCd : 28) - step;
      if (state.enemyTacticCd <= 0) {
        state.enemyTacticCd = 28 + Math.random() * 10;
        const pool = ["shield", "charge", "volley"];
        const pick = pool[Math.floor(Math.random() * pool.length)];
        state.enemyTacticActive = pick;
        state.enemyTacticTimer = 5.5;
        state.enemyTacticCountered = false;
        state._eVolleyTick = 0.7;
        playSfx("panic");
        if (pick === "shield") showToast("🛡️ 敵軍開啟【銅牆鐵壁】！快按 ⚔️【突陣】殺穿切後排！", "", true);
        else if (pick === "charge") showToast("⚔️ 敵軍發動【長槍突圍】！快按 🏹【齊射】狙殺搶士氣！", "", true);
        else showToast("🏹 敵軍發動【弓兵齊射】！快按 🛡️【固守】立盾擋箭！", "", true);
      }
    }

    let activeWindupEnemy = null;
    for (const e of state.enemies) {
      if (e.dead || e.spawnInvuln > 0) continue;
      if ((e.panicTimer || 0) > 0) e.panicTimer = Math.max(0, e.panicTimer - step);
      if ((e.beingGankedTimer || 0) > 0) e.beingGankedTimer = Math.max(0, e.beingGankedTimer - step);
      if (!(e.isRival || (getEnemyDef(e.type) || {}).boss)) continue;

      if ((e.musouWindup || 0) > 0) {
        e.musouWindup = Math.max(0, e.musouWindup - step);
        activeWindupEnemy = e;
        if (e.musouWindup <= 0) {
          resolveEnemyRivalMusouB(e);
        }
      } else if (e.stunTimer <= 0 && (e.panicTimer || 0) <= 0) {
        e.musouCd = (typeof e.musouCd === "number" ? e.musouCd : (16 + Math.random() * 6)) - step;
        if (e.musouCd <= 0 && !activeWindupEnemy) {
          e.musouCd = 26 + Math.random() * 8;
          e.musouWindup = (ECON && ECON.musouWindupSec) || 2.8;
          activeWindupEnemy = e;
          playSfx("panic");
          const nm = (getEnemyDef(e.type) || {}).name || "敵將";
          showToast(`🔥 警報！${nm} 蓄力無雙（2.8s）！快按 🛡️【固守】擋招！`, "cardDrop", true);
        }
      }
    }

    // ⚔️ v10.0.3 移除每 24 秒狂刷宿命武將機制！改為當我方多將壓場時派出精銳妖獸突擊隊施壓，確保高難度又不洗宿敵！
    if (state.arenaTime >= 62 && !state.arenaBossSpawned && (state.bossClearPause || 0) <= 0) {
      state.dynamicRivalCd = (typeof state.dynamicRivalCd === "number" ? state.dynamicRivalCd : 28) - step;
      if (state.dynamicRivalCd <= 0) {
        state.dynamicRivalCd = 30;
        const myHeroCnt = getAliveCombatHeroesB().length;
        if (myHeroCnt >= 2 && state.enemies.length < 34) {
          const squad = state.arenaStep >= 3 ? ["turtle", "boar", "cat", "crow", "fox"] : ["boar", "turtle", "wolf", "snake"];
          squad.forEach((et, idx) => spawnEnemy(et, { tactic: state.enemyTacticId, laneIdx: idx, hpMul: 1.18 + (state.arenaStep || 0) * 0.06 }));
          shiftMoraleB(-4, "elite_push");
        }
      }
    }

    const aliveCombatH = getAliveCombatHeroesB();
    for (const h of aliveCombatH) {
      if ((h.gankedTimer || 0) > 0) h.gankedTimer = Math.max(0, h.gankedTimer - step);
      let nearRivals = 0, nearMobs = 0;
      for (const e of state.enemies) {
        if (e.dead || e.spawnInvuln > 0) continue;
        const d = Math.hypot(e.x - h.x, e.y - h.y);
        if ((e.isRival || (getEnemyDef(e.type) || {}).boss) && d <= 185) nearRivals++;
        else if (d <= 135) nearMobs++;
      }
      if (nearRivals >= 2 || (nearRivals >= 1 && nearMobs >= 3) || nearMobs >= 5) {
        h.gankedTimer = 0.6;
      }
    }
    for (const e of state.enemies) {
      if (e.dead || e.spawnInvuln > 0 || !(e.isRival || (getEnemyDef(e.type) || {}).boss)) continue;
      let heroCount = 0;
      for (const h of aliveCombatH) {
        if (Math.hypot(h.x - e.x, h.y - e.y) <= 215) heroCount++;
      }
      if (heroCount >= 2) e.beingGankedTimer = 0.6;
    }

    const alertEl = document.getElementById("tacticAlertBar");
    let recCounter = null;
    let alertTxt = "";
    let alertCls = "";
    if (activeWindupEnemy || state.bossTelegraphs.length > 0) {
      recCounter = "shield";
      const nm = activeWindupEnemy ? ((getEnemyDef(activeWindupEnemy.type) || {}).name || "敵將") : "魔王";
      alertTxt = `🛡️ ${nm}蓄力大招！快按右下【固守】擋招！`;
      alertCls = "tShield";
    } else if (state.enemyTacticActive === "volley" && !state.enemyTacticCountered) {
      recCounter = "shield";
      alertTxt = "🛡️ 敵軍弓兵齊射！快按【固守】舉盾反制！";
      alertCls = "tShield";
    } else if (state.enemyTacticActive === "shield" && !state.enemyTacticCountered) {
      recCounter = "spear";
      alertTxt = "⚔️ 敵開銅牆鐵壁！快按【突陣】殺穿切後排！";
      alertCls = "tSpear";
    } else if (state.enemyTacticActive === "charge" && !state.enemyTacticCountered) {
      recCounter = "volley";
      alertTxt = "🏹 敵軍長槍突圍！快按【齊射】狙殺雙倍士氣！";
      alertCls = "tVolley";
    }
    state._recCounterTactic = recCounter;
    if (alertEl) {
      if (alertTxt) {
        alertEl.className = "tacticAlertBar " + alertCls;
        alertEl.textContent = alertTxt;
        document.body.classList.add("topAlertOpen", "tacticBarOpen");
      } else {
        alertEl.classList.add("hidden");
        document.body.classList.remove("tacticBarOpen");
        const bElA = document.getElementById("bossAlert");
        if (!bElA || bElA.classList.contains("hidden")) document.body.classList.remove("topAlertOpen", "bossAlertOpen", "tacticBarOpen");
      }
    }
  }

  function getSoldierUnlockSecB(soldierId) { return 0; }
  function isSoldierUnlockedB(soldierId) { return true; }
  function getSoldierUnlockRemB(soldierId) { return 0; }

  function getHeroSoulSummonCostB(heroId) {
    const h = HEROES[heroId];
    if (!h) return 38;
    if (heroId === "lubu") return 68;
    if (heroId === "demon_guanyu") return 58;
    return Math.max(34, Math.round((h.cost || 110) * 0.36));
  }
  function getHeroSoulUpgradeCostB(unit) {
    if (!unit || unit.isSoldier || unit.level >= ECON.maxLevel) return 0;
    const arr = (ECON && ECON.heroSoulLvCostsB) || [0, 30, 48, 70, 96];
    const base = arr[unit.level] || 60;
    return unit.heroId === "lubu" ? Math.round(base * 1.5) : (unit.heroId === "demon_guanyu" ? Math.round(base * 1.35) : base);
  }

  function getMonarchStatusB() {
    const fac = FACTIONS[state.faction] || FACTIONS.shu;
    const mid = fac.monarch;
    const mDef = HEROES[mid];
    const active = state.towers.find(t => !t.isSoldier && t.heroId === mid);
    if (active) {
      active.isSidelineMonarch = true;
      return { mid, def: mDef, active, ready: false, progressTxt: "督戰中" };
    }
    const inFight = (state.phase === "battle" || state.arenaTime > 0);
    if (mid === "liubei") {
      const timeOk = inFight && state.arenaTime >= 88;
      const ok = inFight && (state.soldiersLostB >= 8 || timeOk);
      return { mid, def: mDef, active: null, ready: ok, progressTxt: state.soldiersLostB >= 3 ? `💀${Math.min(8, state.soldiersLostB)}/8` : `⏱️${Math.min(88, Math.floor(state.arenaTime))}s` };
    }
    if (mid === "caocao") {
      const ok = inFight && state.totalKills >= 65;
      return { mid, def: mDef, active: null, ready: ok, progressTxt: `⚔️${Math.min(65, state.totalKills)}/65` };
    }
    const ok = inFight && (state.burnsAppliedB >= 32 || state.goldEarnedB >= 520);
    return { mid, def: mDef, active: null, ready: ok, progressTxt: `💰${Math.min(520, Math.floor(state.goldEarnedB))}/520` };
  }

  function summonMonarchSidelineB(isAuto) {
    const st = getMonarchStatusB();
    if (st.active) {
      if (!isAuto) {
        if ((st.active.rage || 0) >= 100) castUltimate(st.active);
        else openUnitDrawerB(st.active.id);
      }
      return;
    }
    if (!st.ready) {
      if (!isAuto) {
        const mc = MONARCH_COMMANDS[st.mid];
        showToast(`👑 【${st.def.name}】達成「${mc ? mc.condLabel : ""}」後會自動進場督戰（目前 ${st.progressTxt}）`, "", true);
      }
      return;
    }
    const inst = createUnitInstance({ id: -1, x: MODE_B_FIELD.monarchX, y: MODE_B_FIELD.monarchY }, st.mid);
    inst.isSidelineMonarch = true;
    inst.facing = -1;
    inst.speechBubble = st.mid === "liubei" ? "兄弟們撐住，我在旁邊幫你們加油！" : (st.mid === "caocao" ? "大局已定，孤來現場蹭戰功！" : "預算帶夠了，誰都別想加班！");
    inst.speechEffect = "👑 場邊督戰・全軍光環開啟";
    inst.speechTimer = 5.5;
    inst.speechIsBad = false;
    state.towers.push(inst);
    recalcBondsAndStats();
    inst.hp = inst.maxHp;
    playSfx("meat");
    addRing(inst.x, inst.y, 92, "#ffe066", 5);
    if (isAuto) showToast(`👑 條件達成！【${st.def.name}】自動御駕親征場邊督戰！`, "cardDrop", true);
    updateHud();
    renderModeBBar();
  }

  function triggerMonarchSidelineCommand(m) {
    const cfg = MONARCH_COMMANDS[m.heroId];
    if (!cfg) return;
    const isBad = Math.random() < 0.25;
    const pool = isBad ? cfg.bad : cfg.good;
    const cmd = pool[Math.floor(Math.random() * pool.length)];
    m.speechBubble = cmd.say;
    m.speechEffect = cmd.tag;
    m.speechTimer = 5.5;
    m.speechIsBad = isBad;
    state.monarchModAtk = 0; state.monarchModSpd = 0; state.monarchModCrit = 0;
    state.monarchModTimer = cmd.dur || 4.0;
    if (cmd.buff === "atk" || cmd.debuff === "atk") state.monarchModAtk = cmd.val;
    if (cmd.buff === "spd" || cmd.debuff === "spd") state.monarchModSpd = cmd.val;
    if (cmd.buff === "crit") state.monarchModCrit = cmd.val;
    if (cmd.buff === "burn") {
      state.monarchModAtk = cmd.val;
      for (const e of state.enemies) if (!e.dead && e.spawnInvuln <= 0) applyBurn(e, 45, 5.0, m, 0);
    }
    if (cmd.healPct) {
      for (const a of state.towers) if (!a.isSidelineMonarch) a.hp = Math.min(a.maxHp, a.hp + a.maxHp * cmd.healPct);
    }
    if (cmd.shieldPct) {
      for (const a of state.towers) if (!a.isSidelineMonarch) a.shieldHp = Math.min(a.maxHp * 0.60, (a.shieldHp || 0) + a.maxHp * cmd.shieldPct);
    }
    if (cmd.gold) state.gold += cmd.gold;
    if (cmd.rage || cmd.buff === "rage") {
      const rAmt = cmd.rage || cmd.val || 18;
      for (const a of state.towers) if (!a.isSoldier && !a.isSidelineMonarch) a.rage = Math.min(100, (a.rage || 0) + rAmt);
    }
    if (cmd.morale) shiftMoraleB(cmd.morale, "monarch");
    if (cmd.spawnShield) {
      const curS = state.towers.filter(u => u.isSoldier).length;
      if (curS < getMaxSoldiersB()) {
        const ptS = getOrganicSpawnPosB("front");
        const sInst = createUnitInstance({ id: -1, x: ptS.x, y: ptS.y }, "soldier_shield");
        state.towers.push(sInst);
        recalcBondsAndStats();
        sInst.hp = sInst.maxHp;
      }
    }
    addFloatText(m.x - 36, m.y - 88, cmd.tag, isBad ? "#ff99aa" : "#ffe66d", 13.5, true);
    // 語錄改直接浮在右側君主旁邊氣泡（不擋頂欄與戰場中路！）
    playSfx(isBad ? "hit" : "coin");
  }

  // 🎭 頻道1：突發搞笑事件獨立大漫畫卡（帶實物水墨圖、停留 5.8~7.5 秒看得完！）
  let funnyBannerTimer = null;
  function showFunnyBanner(ev, durMs) {
    const el = document.getElementById("funnyBanner");
    if (!el) return;
    const imgUrl = (ev.img && SPRITE_PATHS[ev.img]) ? (SPRITE_PATHS[ev.img] + ".png?img=720") : "";
    const mediaHtml = imgUrl
      ? `<img class="funnyCardImg" src="${imgUrl}" alt="" onerror="this.style.display='none'">`
      : `<div class="funnyCardIco">${ev.icon || "🎭"}</div>`;
    el.innerHTML = `${mediaHtml}<div class="funnyCardTxt"><b>${ev.icon || "🎭"} ${ev.title}</b><span>${ev.msg}</span></div>`;
    el.classList.remove("hidden");
    clearTimeout(funnyBannerTimer);
    funnyBannerTimer = setTimeout(() => el.classList.add("hidden"), durMs || 5800);
  }

  // 👑 頻道2：君主督戰語錄獨立大氣泡條（字大清晰、絕不跟事件撞車！）
  let monarchSpeechTimer = null;
  function showMonarchSpeechBar(heroId, sayText, effectTag, isBad) {
    const el = document.getElementById("monarchSpeechBar");
    if (!el) return;
    const h = HEROES[heroId] || HEROES.liubei;
    el.className = "monarchSpeechBar" + (isBad ? " bad" : "");
    el.innerHTML = `
      <img class="monSpeechAva" src="${ART.getPortrait(getHeroDisplaySprite(heroId), "hero", 3)}" alt="${h.name}">
      <div class="monSpeechTxt">
        <b>👑 ${h.name}：「${sayText}」</b>
        <span>${effectTag}</span>
      </div>
    `;
    clearTimeout(monarchSpeechTimer);
    monarchSpeechTimer = setTimeout(() => el.classList.add("hidden"), 5200);
  }

  // 🌟 頻道3：稀有神兵奪寶獨立底部金光卡（與幽默／君主通知徹底分家！）
  let lootToastTimer = null;
  function showLootToast(eqDef, tag, headline) {
    const el = document.getElementById("lootToastBox");
    if (!el || !eqDef) return;
    const url = getEquipImgUrl(eqDef);
    const imgHtml = url ? `<img class="lootToastImg" src="${url}" alt="${eqDef.name}">` : `<span style="font-size:30px">${eqDef.icon}</span>`;
    el.innerHTML = `${imgHtml}<div class="lootToastTxt"><b>${headline || "🌟 獲得稀有神兵！"}</b><span>${eqDef.name}（${tag}）</span></div>`;
    el.classList.remove("hidden");
    clearTimeout(lootToastTimer);
    lootToastTimer = setTimeout(() => el.classList.add("hidden"), 4200);
  }

  function triggerFunnyEvent() {
    if (!FUNNY_EVENTS || !FUNNY_EVENTS.length) return;
    // 外送木牛流馬(30%) ＋ 借東風吹風機(25%) ＋ 其他三國犬事件(45%)
    const r = Math.random();
    let ev;
    if (r < 0.30) ev = FUNNY_EVENTS.find(x => x.id === "delivery");
    else if (r < 0.55) ev = FUNNY_EVENTS.find(x => x.id === "blow_dryer");
    else ev = FUNNY_EVENTS[Math.floor(Math.random() * FUNNY_EVENTS.length)];
    if (!ev) ev = FUNNY_EVENTS[0];

    const combatUnits = state.towers.filter(t => !t.isSidelineMonarch && !(t.respawnTimer > 0) && !(t.downTimer > 0));
    const combatHeroes = combatUnits.filter(t => !t.isSoldier);
    const pickPool = combatHeroes.length ? combatHeroes : combatUnits;

    const fe = {
      id: ev.id, life: ev.dur, maxLife: ev.dur,
      x: 400 + (Math.random() - 0.5) * 160,
      y: state.gameMode === "B" ? (540 + Math.random() * 160) : (560 + Math.random() * 280),
      curX: 400, curY: 620, delivered: false, targetHeroId: null, targetHeroName: "",
      targetIds: [], targetNames: []
    };

    if (ev.id === "delivery") {
      // 🛵 外送狗仔隨機送給場上 1 位指定武將！送到他面前就停手開吃 2.8 秒，吃完隨機增益或減益！
      if (pickPool.length) {
        const lucky = pickPool[Math.floor(Math.random() * pickPool.length)];
        fe.targetHeroId = lucky.id;
        fe.targetHeroName = (getUnitDef(lucky.heroId) || {}).name || "犬將";
      }
    } else if (ev.id === "blow_dryer") {
      // 💨 借東風吹風機：專門針對 2～3 隻指定犬將吹成炸毛球並掛上 Debuff（攻速-28%・暴擊-15%）！
      const shuffled = [...pickPool].sort(() => Math.random() - 0.5);
      const targets = shuffled.slice(0, Math.min(3, Math.max(1, shuffled.length)));
      fe.targetIds = targets.map(t => t.id);
      fe.targetNames = targets.map(t => (getUnitDef(t.heroId) || {}).name || "犬兵");
      for (const tg of targets) {
        tg.puffedTimer = 6.2;
        addFloatText(tg.x, tg.y - 76, "💨炸毛遮眼! 速-28%", "#ff9eb0", 14, true);
      }
    } else if (ev.id === "giant_bone") {
      const ePicks = state.enemies.filter(e => !e.dead && !e.isArenaBoss && !(getEnemyDef(e.type) || {}).boss).slice(0, 2);
      for (const ep of ePicks) { ep.stunTimer = Math.max(ep.stunTimer, 2.5); addFloatText(ep.x, ep.y - 54, "🦴先啃再打!", "#ffe680", 13.5, true); }
      const uPick = combatUnits.find(t => t.heroId === "zhangfei" || t.heroId === "machao" || t.isSoldier);
      if (uPick) { uPick.distractTimer = 2.2; addFloatText(uPick.x, uPick.y - 68, "🦴這骨頭好香!", "#ffe680", 14, true); }
    } else if (ev.id === "warm_wine") {
      if (pickPool.length) {
        const wHero = pickPool[Math.floor(Math.random() * pickPool.length)];
        fe.targetHeroId = wHero.id;
        wHero.distractTimer = 1.6;
        wHero.wineBuffTimer = 8.6; // 停 1.6s 喝酒，接著獲得 7s 酒壯狗膽(+45%暴 +25%攻)！
        addFloatText(wHero.x, wHero.y - 76, "🍷先溫酒再斬! 暴+45%", "#ffe066", 14.5, true);
      }
    } else if (ev.id === "jianggan") {
      const eStuns = state.enemies.filter(e => !e.dead && !(getEnemyDef(e.type) || {}).boss).slice(0, 3);
      for (const ep of eStuns) { ep.stunTimer = Math.max(ep.stunTimer, 2.5); addFloatText(ep.x, ep.y - 54, "📜這是狗糧單?!", "#c8b6ff", 13, false); }
      if (combatHeroes.length) {
        const h = combatHeroes[Math.floor(Math.random() * combatHeroes.length)];
        fe.targetHeroId = h.id;
        h.rage = Math.min(100, (h.rage || 0) + 22);
        addFloatText(h.x, h.y - 78, "😂蔣幹鬧烏龍 +22%怒", "#ffe066", 14.5, true);
        playSfx("combo");
      }
    } else if (ev.id === "empty_fort") {
      for (const e of state.enemies) if (!e.dead) e.stunTimer = Math.max(e.stunTimer, 2.2);
      for (const t of combatUnits) t.distractTimer = Math.max(t.distractTimer || 0, 1.0);
    }

    state.funnyEvent = fe;
    state.funnyEventsCount++;
  }

  // 模式 B：點一次兵就出 2 隻（1隊＝2兵，有機散落絕不排排站！）
  function recruitSoldierB(soldierId) {
    const s = SOLDIERS[soldierId];
    if (!s || state.phase === "over") return;
    if (!isSoldierUnlockedB(soldierId)) {
      const rem = getSoldierUnlockRemB(soldierId);
      showToast(`🔒 【${s.shortName}】將於開戰 ${getSoldierUnlockSecB(soldierId)} 秒解鎖（剩 ${rem}s）`, "", true);
      return;
    }
    const curSoldiers = state.towers.filter(t => t.isSoldier).length;
    const maxS = getMaxSoldiersB();
    if (curSoldiers >= maxS) {
      showToast(`兵力已滿（${curSoldiers}/${maxS}），再召 1 位武將可多帶 2 兵！`, "", true);
      return;
    }
    const cost = s.singleCost || s.cost;
    if (state.gold < cost) {
      showToast(`銅錢不足（招 1 兵需 💰${cost}，目前 💰${Math.floor(state.gold)}）`, "", true);
      return;
    }
    state.gold -= cost;
    const spawnCnt = 1;
    state.soldiersRecruitedB += spawnCnt;
    for (let i = 0; i < spawnCnt; i++) {
      const pt = getOrganicSpawnPosB(s.row);
      const inst = createUnitInstance({ id: -1, x: pt.x, y: pt.y }, soldierId);
      state.towers.push(inst);
      addRing(pt.x, pt.y, 46, s.color, 3.2);
    }
    recalcBondsAndStats();
    for (const t of state.towers.slice(-spawnCnt)) t.hp = t.maxHp;
    playSfx("build");
    updateHud();
    renderModeBBar();
    autoSave();
  }

  // 模式 B：迎請戰鬥犬武將（上限 4 位・有機散落出場・自帶 1 隊兵名額！）
  function summonHeroB(heroId) {
    const h = HEROES[heroId];
    if (!h || h.isSupport || state.phase === "over") return;
    const existing = state.towers.find(t => !t.isSoldier && t.heroId === heroId);
    if (existing) {
      if ((existing.rage || 0) >= 100 && state.enemies.length > 0) {
        castUltimate(existing);
      } else {
        const soulCost = getHeroSoulUpgradeCostB(existing);
        if (soulCost > 0 && state.might >= soulCost) upgradeHeroInstantB(existing);
        else showToast(`⚔️ ${h.name} Lv.${existing.level}｜血 ${Math.ceil(existing.hp)}/${existing.maxHp} · 怒 ${Math.round(existing.rage || 0)}%${soulCost > 0 ? ` · 升階需🔮${soulCost}` : " · 已滿級"}`, "", true);
      }
      return;
    }
    if (state.deadHeroesB.some(dh => dh.heroId === heroId)) {
      showToast(`💀 ${h.name} 已陣亡（君主無雙可救起）`, "", true);
      return;
    }
    const everDeployed = getAliveCombatHeroesB().length + state.deadHeroesB.length;
    if (everDeployed >= ECON.maxCombatHeroesB) {
      showToast(`本場名將已滿編（${ECON.maxCombatHeroesB} 位）`, "", true);
      return;
    }
    const soulCost = getHeroSoulSummonCostB(heroId);
    if (state.might < soulCost) {
      showToast(`🔮 戰魂不足（召 ${h.name} 需 🔮${soulCost}，目前 🔮${Math.floor(state.might)}）`, "", true);
      return;
    }
    state.might -= soulCost;
    const pt = getOrganicSpawnPosB(h.row);
    const inst = createUnitInstance({ id: -1, x: pt.x, y: pt.y }, heroId);
    state.towers.push(inst);
    recalcBondsAndStats();
    inst.hp = inst.maxHp;
    playSfx("meat");
    addRing(pt.x, pt.y, 88, "#ffe066", 4.8);
    showToast(`👑 【${h.fullName}】耗 🔮${soulCost} 出陣！兵力上限 +2`, "cardDrop");
    updateHud();
    renderModeBBar();
    autoSave();
  }
  // 我方單位受傷（模式 A 負傷休戰；模式 B 小兵陣亡直接移除、武將陣亡入待救援列，全滅即敗！）
  function damageFriendlyUnit(unit, rawDmg, attacker) {
    if (!unit || unit.isSidelineMonarch || unit.respawnTimer > 0 || unit.downTimer > 0 || unit.ultDash) return;
    const uRowD = (getUnitDef(unit.heroId) || {}).row;
    let red = Math.min(0.86, (unit.effDmgRed || 0) + (state.guardOrderTimer > 0 ? 0.30 : 0));
    if (state.gameMode === "B" && state.shieldWallOn && unit.isSoldier && unit.heroId === "soldier_shield") red = 0.82;
    if (state.gameMode === "B" && state.chargeOrderTimer > 0 && unit.isSoldier && unit.heroId === "soldier_spear") red = 0;
    let dmg = Math.max(3, Math.round(rawDmg * (1 - red)));
    unit.hitFlash = 0.14;

    if ((unit.shieldHp || 0) > 0) {
      const abs = Math.min(unit.shieldHp, dmg);
      unit.shieldHp -= abs;
      dmg -= abs;
      if (dmg <= 0) {
        addFloatText(unit.x, unit.y - 62, "🛡️抵擋", "#8ce8ff", 11.5, false);
        return;
      }
    }

    unit.hp -= dmg;

    // 持寶魔王拿「👹 方天鬼神戟」：直接斬殺我方低於 22% 血的小兵！
    if (attacker && attacker.heldEquipId === "eq_w_halberd" && unit.isSoldier && unit.hp > 0 && unit.hp / unit.maxHp <= 0.22) {
      unit.hp = 0;
      addFloatText(unit.x, unit.y - 72, "👹鬼神斬殺!", "#ff2a4b", 15, true);
    }

    if (attacker && !attacker.dead) {
      if (hasEquipFx(unit, "dog_cone") && Math.hypot(attacker.x - unit.x, attacker.y - unit.y) <= 135) {
        state.skillFx.push({ kind: "coneReflect", x: unit.x, y: unit.y - 24, life: 0.36, maxLife: 0.36 });
        damageEnemy(attacker, Math.max(40, unit.effDmg * 2.2), "true", unit, true, { silent: true, noCombo: true });
        knockbackEnemy(attacker, 55);
        addFloatText(attacker.x, attacker.y - 68, "🛸 防舔反彈!", "#8effea", 14, true);
      }
      if (hasEquipFx(unit, "rival_counter") && (attacker.isRival || attacker.isArenaBoss)) {
        damageEnemy(attacker, unit.effDmg * 2.8, "true", unit, true, { silent: true, noCombo: true });
        addFloatText(attacker.x, attacker.y - 68, "⚔️死士反劈!", "#ff7a7a", 13.5, true);
      } else if ((unit.effThorns || 0) > 0) {
        const thornDmg = Math.max(4, Math.round(rawDmg * unit.effThorns));
        damageEnemy(attacker, thornDmg, "phys", unit, false, { silent: true, noCombo: true });
      }
    }

    if (unit.heroId === "soldier_shield" && Math.random() < 0.22) {
      addFloatText(unit.x, unit.y - 60, `🛡️-${dmg}`, "#8ce8ff", 11.5, false);
    } else if (!unit.isSoldier || Math.random() < 0.35) {
      addFloatText(unit.x, unit.y - 58, `-${dmg}`, "#ff7a7a", 12, !unit.isSoldier);
    }

    if ((unit.playdeadInvuln || 0) > 0) {
      unit.hp = Math.max(1, unit.hp);
      return;
    }
    if (unit.hp <= 0) {
      const _pdLv = (!unit.isSoldier && state.gameMode === "B" && !unit.playdeadUsed) ? Math.max(getTechBonuses().playdeadLv || 0, (unit.heroTreeFx && unit.heroTreeFx.playdeadLv) || 0) : 0;
      if (_pdLv > 0) {
        unit.playdeadUsed = true;
        unit.playdeadInvuln = 1.5 + _pdLv * 0.5;
        unit.hp = Math.max(1, Math.round(unit.maxHp * (_pdLv * 0.18)));
        addRing(unit.x, unit.y, 76, "#7ce8ff", 4.4);
        addFloatText(unit.x, unit.y - 78, "🎭裝死躲洗澡!免死!", "#8ceeff", 15, true);
        playSfx("combo");
        return;
      }
      unit.hp = 0;
      unit.blockingCount = 0;
      addSparks(unit.x, unit.y - 24, "#ff6b6b", 12);
      const uDef = getUnitDef(unit.heroId);
      if (state.gameMode === "B") {
        // 模式 B 無復活：小兵陣亡直接退場並+1悲憤戰魂；武將陣亡入待救援名單；全軍覆沒即敗！
        state.towers = state.towers.filter(x => x.id !== unit.id && x.ownerHeroId !== unit.id);
        if (unit.isSoldier) {
          state.soldiersLostB++;
          state.might += 1.2;
          shiftMoraleB(-3.0, "ally_lost");
          addFloatText(unit.x, unit.y - 66, "💀陣亡 +1魂", "#ff9999", 12.5, false);
        } else {
          state.deadHeroesB.push(unit);
          shiftMoraleB(-10, "hero_lost");
          addFloatText(unit.x, unit.y - 72, `💀 ${uDef.name}陣亡!`, "#ff5252", 15, true);
          showToast(`💀 【${uDef.name}】戰死沙場！（君主無雙可救回）`);
        }
        recalcBondsAndStats();
        renderModeBBar();
        const remainCombat = state.towers.filter(t => !t.isSidelineMonarch).length;
        if (remainCombat === 0 && state.phase === "battle") {
          finishGame(false);
        }
      } else if (unit.isEscort) {
        unit.respawnTimer = 9.0;
        addFloatText(unit.x, unit.y - 54, "🛡️ 親衛陣亡(9s重生)", "#ffae80", 12, false);
      } else {
        unit.downTimer = ECON.heroRespawnTime;
        addFloatText(unit.x, unit.y - 72, `💫 負傷休戰(${ECON.heroRespawnTime}s)`, "#ffd166", 14, true);
        showToast(`⚠️ ${uDef.name} 被宿敵擊倒！有君主治療可快速救起`);
      }
    }
  }

  // 🌟 持寶魔王實吃裝備特效反打我軍引擎！
  function triggerBossHeldEquipAttack(boss, tgtUnit, baseDmg) {
    if (!boss || !boss.heldEquipId || !tgtUnit) return;
    const eq = getEquipDef(boss.heldEquipId);
    if (!eq) return;
    boss.bossAtkCount = (boss.bossAtkCount || 0) + 1;
    const fx = eq.fx;
    if (fx === "dragon_wave" && boss.bossAtkCount % 3 === 0) {
      const ang = Math.atan2(tgtUnit.y - boss.y, tgtUnit.x - boss.x);
      state.skillFx.push({ kind: "bladeWave", x: boss.x, y: boss.y - 24, angle: ang, dist: 230, life: 0.36, maxLife: 0.36 });
      const ux = Math.cos(ang), uy = Math.sin(ang);
      for (const u of state.towers) {
        if (u.isSidelineMonarch || u.id === tgtUnit.id) continue;
        const rx = u.x - boss.x, ry = u.y - boss.y;
        const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
        if (proj > 0 && proj <= 230 && perp <= 56) damageFriendlyUnit(u, Math.round(baseDmg * 0.85), boss);
      }
      addFloatText(boss.x, boss.y - 84, "🐉魔王青龍刀浪!", "#4dffaa", 14.5, true);
    } else if (fx === "lava_zone" && boss.bossAtkCount % 2 === 0) {
      state.groundZones.push({ id: state.nextEntityId++, kind: "enemy_lava", ownerId: boss.id, owner: boss, x: tgtUnit.x, y: tgtUnit.y, r: 86, life: 3.8, tick: 0.2, dmg: Math.round(baseDmg * 0.36) });
      addFloatText(tgtUnit.x, tgtUnit.y - 74, "🌋魔王裂地火!", "#ff5c7a", 13.5, true);
    } else if (fx === "frost_zone" && boss.bossAtkCount % 3 === 0) {
      state.groundZones.push({ id: state.nextEntityId++, kind: "enemy_frost", ownerId: boss.id, owner: boss, x: tgtUnit.x, y: tgtUnit.y, r: 90, life: 3.5, tick: 0.25, dmg: Math.round(baseDmg * 0.25) });
      tgtUnit.distractTimer = Math.max(tgtUnit.distractTimer || 0, 1.0);
      addFloatText(tgtUnit.x, tgtUnit.y - 74, "❄️魔王冰封!", "#8ceeff", 13.5, true);
    } else if (fx === "fire_spread") {
      state.skillFx.push({ kind: "fireNova", x: tgtUnit.x, y: tgtUnit.y - 18, radius: 92, life: 0.30, maxLife: 0.30 });
      for (const u of state.towers) if (!u.isSidelineMonarch && u.id !== tgtUnit.id && Math.hypot(u.x - tgtUnit.x, u.y - tgtUnit.y) <= 92) {
        damageFriendlyUnit(u, Math.round(baseDmg * 0.45), boss);
      }
    } else if (fx === "stun_break" && Math.random() < 0.28) {
      tgtUnit.distractTimer = Math.max(tgtUnit.distractTimer || 0, 0.9);
      addFloatText(tgtUnit.x, tgtUnit.y - 68, "💫被震暈!", "#ffd859", 13, true);
    } else if (fx === "shadow_curse" && boss.bossAtkCount % 2 === 0) {
      state.skillFx.push({ kind: "shadowBurst", x: tgtUnit.x, y: tgtUnit.y - 20, radius: 90, life: 0.32, maxLife: 0.32 });
      for (const u of state.towers) if (!u.isSidelineMonarch && Math.hypot(u.x - tgtUnit.x, u.y - tgtUnit.y) <= 90) {
        damageFriendlyUnit(u, Math.round(baseDmg * 0.38), boss);
      }
    }
  }

  // 💚 v7.4 君主雙態引擎：模式 A 為主動戰術 Buff 發動機（遇宿敵打殘才切急救）；模式 B 維持急救＋奶盾！
  function performMonarchSupport(t) {
    const def = HEROES[t.heroId];
    if (!def || !def.isSupport) return;
    const isGlobal = t.isSidelineMonarch || hasEquipFx(t, "global_aura");
    const r = isGlobal ? 2400 : (t.effAuraRange || t.effRange);
    const maxTargets = hasEquipFx(t, "monarch_double") ? 2 : 1;
    const fastRevive = hasEquipFx(t, "monarch_double");
    const reviveCut = fastRevive ? 4.4 : 2.6;

    const allies = state.towers.filter(a => a.id !== t.id && !(a.respawnTimer > 0) && (isGlobal || Math.hypot(a.x - t.x, a.y - t.y) <= r));
    if (!allies.length) {
      if (state.gameMode === "A" && state.phase === "battle" && state.enemies.length > 0) {
        grantMerit(t, 3.0);
      } else {
        t.hp = Math.min(t.maxHp, t.hp + t.effHeal * 0.6);
        t.shieldHp = Math.min(t.maxHp * 0.55, (t.shieldHp || 0) + t.effShield * 0.6);
      }
      return;
    }

    const needEmergency = allies.filter(a => (a.downTimer || 0) > 0 || a.hp < a.maxHp * 0.76);

    // 🌟 模式 A 戰術 Buff 模式：無人負傷／殘血時，改為主動施放三國招牌戰術 Buff！
    if (state.gameMode === "A") {
      let calmedM = 0;
      for (const s of state.towers) {
        if (s.isEscort && (s.panicTimer || 0) > 0 && (isGlobal || Math.hypot(s.x - t.x, s.y - t.y) <= r + 80)) {
          s.panicTimer = 0; calmedM++;
          addFloatText(s.x, s.y - 48, "👑君主安撫!", "#8effca", 12, false);
        }
      }
      if (calmedM > 0) addRing(t.x, t.y, 70, "#7df2b8", 3);
    }
    // 👑 v9.7 模式 A 徹底拿掉主公補血機能，專職戰術光環＆增益（模式 B 完整保留主公回血與護盾！）
    if (state.gameMode === "A") {
      const fighters = allies.filter(a => !a.isSoldier && !(HEROES[a.heroId] && HEROES[a.heroId].isSupport));
      const pool = fighters.length ? fighters : allies;
      t.atkAnim = 1.0;
      const beamCol = t.heroId === "caocao" ? "#6eb8ff" : (t.heroId === "sunquan" ? "#ff9852" : "#6df5a8");

      if (t.heroId === "liubei") {
        // 🟢 劉備：對主力灌注 +12% 無雙怒氣 ＋ 標記敵人擊殺 +💰6 懸賞！
        const sorted = [...pool].sort((a, b) => (a.rage || 0) - (b.rage || 0));
        for (const a of sorted.slice(0, maxTargets)) {
          t.facing = a.x >= t.x ? 1 : -1;
          a.rage = Math.min(100, (a.rage || 0) + 12);
          state.beams.push({ x1: t.x, y1: t.y - 44, x2: a.x, y2: a.y - 34, color: "#ffe066", width: 4.5, jagged: false, life: 0.30, maxLife: 0.30 });
          addFloatText(a.x, a.y - 64, "✨仁德+12%怒!", "#ffe46b", 12.5, false);
        }
        const markE = state.enemies.find(e => !e.dead && e.spawnInvuln <= 0 && !e.bountyMarked);
        if (markE) {
          markE.bountyMarked = true;
          addFloatText(markE.x, markE.y - 54, "💰懸賞+6", "#ffe066", 12, false);
        }
      } else if (t.heroId === "caocao") {
        // 🔵 曹操：賜予主力 4.5s「霸道必暴(+100%暴率 +40%暴傷)」＋ 範圍敵人易傷25%緩速22%！
        const sorted = [...pool].sort((a, b) => ((a.monCritTimer || 0) - (b.monCritTimer || 0)) || b.effDmg - a.effDmg);
        for (const a of sorted.slice(0, maxTargets)) {
          t.facing = a.x >= t.x ? 1 : -1;
          a.monCritTimer = 4.5;
          state.beams.push({ x1: t.x, y1: t.y - 44, x2: a.x, y2: a.y - 34, color: "#6eb8ff", width: 4.5, jagged: false, life: 0.30, maxLife: 0.30 });
          addFloatText(a.x, a.y - 64, "👑魏武必暴!", "#8ceeff", 13, false);
        }
        for (const e of state.enemies) {
          if (!e.dead && e.spawnInvuln <= 0 && (isGlobal || Math.hypot(e.x - t.x, e.y - t.y) <= r + 40)) {
            e.vulnTimer = Math.max(e.vulnTimer, 3.8); e.vulnMult = Math.max(e.vulnMult, 1.25);
            e.slowTimer = Math.max(e.slowTimer, 3.0); e.slowFactor = Math.max(e.slowFactor, 0.22);
          }
        }
      } else {
        // 🔴 孫權：賜予主力 4.5s「江東疾火(+35%攻速＋普攻必點燃)」＋ 軍餉 +💰3！
        const sorted = [...pool].sort((a, b) => ((a.monFireTimer || 0) - (b.monFireTimer || 0)) || b.effDmg - a.effDmg);
        for (const a of sorted.slice(0, maxTargets)) {
          t.facing = a.x >= t.x ? 1 : -1;
          a.monFireTimer = 4.5;
          state.beams.push({ x1: t.x, y1: t.y - 44, x2: a.x, y2: a.y - 34, color: "#ff8844", width: 4.5, jagged: false, life: 0.30, maxLife: 0.30 });
          addFloatText(a.x, a.y - 64, "🔥疾火+35%速!", "#ffaa66", 13, false);
        }
        state.gold += 3;
      }
      t.rage = Math.min(100, (t.rage || 0) + 4.0 * (hasRelic("r_rage") ? 1.45 : 1.0));
      grantMerit(t, 4.5);
      state.skillFx.push({ kind: "healWave", x: t.x, y: t.y, radius: Math.min(240, r * 0.65), color: beamCol, life: 0.42, maxLife: 0.42 });
      return;
    }

    // 急救／治療護盾模式（模式 B 或 宿敵把我軍打殘時自動觸發！）
    allies.sort((a, b) => {
      const da = (a.downTimer || 0) > 0 ? 1 : 0;
      const db = (b.downTimer || 0) > 0 ? 1 : 0;
      if (da !== db) return db - da;
      const pa = a.hp / Math.max(1, a.maxHp), pb = b.hp / Math.max(1, b.maxHp);
      if (Math.abs(pa - pb) > 0.05) return pa - pb;
      return (a.shieldHp || 0) - (b.shieldHp || 0);
    });

    t.atkAnim = 1.0;
    const beamCol = t.heroId === "caocao" ? "#6eb8ff" : (t.heroId === "sunquan" ? "#ff9852" : "#6df5a8");
    const picked = allies.slice(0, maxTargets);
    for (const a of picked) {
      t.facing = a.x >= t.x ? 1 : -1;
      state.beams.push({ x1: t.x, y1: t.y - 44, x2: a.x, y2: a.y - 34, color: beamCol, width: 4.5, jagged: false, life: 0.30, maxLife: 0.30 });
      if ((a.downTimer || 0) > 0) {
        a.downTimer = Math.max(0, a.downTimer - reviveCut);
        addRing(a.x, a.y - 14, 54, "#6df5b4", 3.5);
        if (a.downTimer <= 0) {
          a.hp = Math.round(a.maxHp * 0.72);
          a.shieldHp = Math.min(a.maxHp * 0.55, (a.shieldHp || 0) + t.effShield);
          addFloatText(a.x, a.y - 76, "💚 急救重起!", "#7effb2", 15, true);
          playSfx("meat");
        } else {
          addFloatText(a.x, a.y - 68, `💚急救-${reviveCut.toFixed(1)}s`, "#7effb2", 12.5, false);
        }
      } else if (a.hp < a.maxHp) {
        const healed = Math.min(a.maxHp - a.hp, Math.round(t.effHeal));
        a.hp += healed;
        const overflow = Math.max(0, t.effHeal - healed);
        if (overflow > 10) a.shieldHp = Math.min(a.maxHp * 0.55, (a.shieldHp || 0) + overflow * 0.65);
        addFloatText(a.x, a.y - 62, `+💚${healed}`, "#7effb2", 12.5, false);
      } else {
        const shCap = a.maxHp * 0.55;
        if ((a.shieldHp || 0) < shCap) {
          const addSh = Math.min(shCap - (a.shieldHp || 0), Math.round(t.effShield));
          a.shieldHp = (a.shieldHp || 0) + addSh;
          if (addSh >= 20) addFloatText(a.x, a.y - 62, `+🛡️${Math.round(addSh)}`, "#8ce6ff", 11.5, false);
        }
      }
      t.rage = Math.min(100, (t.rage || 0) + 4.0 * (hasRelic("r_rage") ? 1.45 : 1.0));
    }
    state.skillFx.push({ kind: "healWave", x: t.x, y: t.y, radius: Math.min(240, r * 0.65), color: beamCol, life: 0.45, maxLife: 0.45 });
  }

  // ⚔️ v8.0 宿敵感應系統：嚴控頻率（第5波起算・12波最多2次・強制間隔4波冷卻，珍貴有驚喜感！）
  function rollUpcomingRival() {
    if (state.gameMode === "B") return;
    if (state.waveIdx < 6 || state.rolledRivalWave === state.waveIdx) return;
    state.rolledRivalWave = state.waveIdx;
    state.upcomingRival = null;

    // ⚔️ v10.0.3 宿命武將低頻稀有制：正常 20 波每場最多只出 1 位，無盡模式間隔 9 波！
    if (state.waveIdx - (state.lastRivalWaveIdx || -99) < 9) return;
    if (!state.endlessMode && (state.rivalsSpawnedRun || 0) >= 1) return;

    const myHeroIds = new Set(state.towers.filter(t => !t.isSoldier).map(t => t.heroId));
    const rules = [];
    if (myHeroIds.has("guanyu") && state.faction !== "wu") {
      rules.push({ id: "rival_lumeng", chance: 0.06, reason: "關羽在場引來白衣呂蒙！" });
    }
    if (myHeroIds.has("zhuge") && state.faction !== "wei") {
      rules.push({ id: "rival_simayi", chance: 0.06, reason: "臥龍現身引來冢虎司馬懿！" });
    }
    if (myHeroIds.has("sunquan") && state.faction !== "wei") {
      rules.push({ id: "rival_zhangliao", chance: 0.06, reason: "孫權親征引來張遼逍遙突襲！" });
    }
    if (myHeroIds.has("caocao")) {
      rules.push({ id: "rival_guanyu", chance: 0.06, reason: "曹操出陣引來武聖關羽截擊！" });
      rules.push({ id: "rival_zhouyu", chance: 0.055, reason: "曹軍壓境引來美周郎赤壁火攻！" });
    }
    if (myHeroIds.has("simayi")) {
      rules.push({ id: "rival_zhaoyun", chance: 0.06, reason: "司馬懿設陣引來常山趙雲破局！" });
    }
    if (myHeroIds.has("zhouyu") || myHeroIds.has("luxun")) {
      rules.push({ id: "rival_dianwei", chance: 0.055, reason: "東吳火陣引來惡來典韋硬闖！" });
    }

    if (rules.length > 0) {
      const pickR = rules[Math.floor(Math.random() * rules.length)];
      if (Math.random() < pickR.chance) {
        state.upcomingRival = { id: pickR.id, reason: pickR.reason };
      }
    }

    const isMilestone = state.waveIdx === 10 || state.waveIdx === 15 || (state.endlessMode && state.waveIdx % 9 === 0);
    if (!state.upcomingRival && isMilestone && Math.random() < 0.12) {
      const oppPool = Object.values(RIVALS).filter(rv => rv.faction !== state.faction && rv.id !== "rival_lubu" && rv.id !== "rival_demon_guanyu");
      const pick = oppPool[Math.floor(Math.random() * oppPool.length)];
      if (pick) state.upcomingRival = { id: pick.id, reason: `他國名將「${pick.name}」前來踢館！` };
    }

    if (state.upcomingRival) {
      state.rivalsSpawnedRun = (state.rivalsSpawnedRun || 0) + 1;
      state.lastRivalWaveIdx = state.waveIdx;
      const rv = RIVALS[state.upcomingRival.id];
      if (ART.ensureSprites && rv) ART.ensureSprites([rv.sprite], false, 1);
      showToast(`⚔️ 宿敵現蹤：下波 ${rv.name} 踢館！`, "cardDrop");
    }
  }

  // 🔥 武將放無雙時：周圍小兵立刻收到「散開軍令」向四周疾退，空出無雙割草大舞台！
  function scatterSoldiersAround(cx, cy, radius) {
    state.skillFx.push({ kind: "scatterWave", x: cx, y: cy, radius: radius || 180, life: 0.40, maxLife: 0.40 });
    for (const s of state.towers) {
      if (!s.isSoldier || s.respawnTimer > 0) continue;
      const dx = s.x - cx, dy = s.y - cy;
      const d = Math.hypot(dx, dy);
      if (d <= (radius || 235)) {
        const ang = d > 6 ? Math.atan2(dy, dx) : (s.id * 1.7);
        const pushDist = 165 + (s.id % 3) * 20;
        s.scatterTimer = 1.05;
        s.scatterX = Math.max(MODE_B_FIELD.minX, Math.min(MODE_B_FIELD.maxX, cx + Math.cos(ang) * pushDist));
        s.scatterY = Math.max(MODE_B_FIELD.minY, Math.min(MODE_B_FIELD.maxY, cy + Math.sin(ang) * pushDist));
      }
    }
  }

  // v4.4 模式 A：同名武將重複部署漸進加價（鼓勵多將羈絆）＋ 銅錢特訓平衡曲線
  function getHeroDeployCost(heroId) {
    const h = HEROES[heroId];
    if (!h) return 100;
    const sameCnt = state.towers.filter(t => !t.isSoldier && t.heroId === heroId).length;
    return Math.round(h.cost * (1 + sameCnt * (ECON.dupHeroCostStep || 0.65)));
  }

  function getHeroTrainCost(unit) {
    if (!unit || unit.level >= ECON.maxLevel) return 0;
    const need = EXP_TABLE[unit.level] || 100;
    const ratio = Math.min(0.55, ((unit.exp || 0) / need) * 0.55);
    const base = 75 + unit.level * 52 + Math.max(0, unit.level - 5) * 38;
    return Math.max(35, Math.round(base * (1 - ratio)));
  }

  function celebrateMaxLevel(unit) {
    const u = getUnitDef(unit.heroId);
    addRing(unit.x, unit.y - 16, 118, "#ffe066", 6);
    addSparks(unit.x, unit.y - 38, "#ffe66d", 24);
    addFloatText(unit.x, unit.y - 115, `✨ ${u.name} 滿級覺醒！`, "#fff08a", 18, true);
    showToast(`✨ 【${u.fullName || u.name}】達成 Lv.10 無雙覺醒！全身金光閃耀！`, "cardDrop");
    playSfx("meat");
  }

  function trainHeroWithGold(unit) {
    if (!unit || unit.level >= ECON.maxLevel) return false;
    const cost = getHeroTrainCost(unit);
    if (state.gold < cost) {
      showToast(`銅錢不足（特訓需 💰${cost}）`);
      return false;
    }
    state.gold -= cost;
    unit.spent += cost;
    unit.exp = 0;
    unit.level++;
    recalcBondsAndStats();
    if (unit.level >= ECON.maxLevel) {
      celebrateMaxLevel(unit);
    } else {
      playSfx("build");
      addRing(unit.x, unit.y, 74, "#ffe066", 4.5);
      const hasNewSk = getNextPendingSkillLv(unit) !== null;
      addFloatText(unit.x, unit.y - 98, hasNewSk ? `🌟 Lv.${unit.level} 天賦解鎖!` : `⬆️ Lv.${unit.level}!`, "#ffe66d", 16, true);
    }
    updateHud();
    renderDrawer();
    autoSave();
    return true;
  }

  // 敵軍擊退（關羽水淹七軍・張飛長坂咆哮專用；頭目抗擊退 45%）
  function knockbackEnemy(e, distPx) {
    if (!e || e.dead || e.spawnInvuln > 0) return;
    const eff = distPx * ((getEnemyDef(e.type) || {}).boss ? 0.35 : 1.0);
    if (state.gameMode === "B") {
      e.y = Math.max(MODE_B_FIELD.minY, e.y - eff);
      e.progress = Math.max(0, e.progress - eff);
    } else {
      const path = state.stage.path;
      let rem = eff;
      while (rem > 0 && e.wp > 0) {
        const prev = path[e.wp - 1];
        const dx = prev.x - e.x, dy = prev.y - e.y;
        const d = Math.hypot(dx, dy);
        if (d <= 0.1) { e.wp--; continue; }
        if (rem >= d) {
          e.x = prev.x; e.y = prev.y; e.progress = Math.max(0, e.progress - d);
          rem -= d;
          if (e.wp > 1) e.wp--; else break;
        } else {
          e.x += (dx / d) * rem; e.y += (dy / d) * rem;
          e.progress = Math.max(0, e.progress - rem);
          rem = 0;
        }
      }
    }
  }

  function hasSkill(t, lv, ch) {
    return !!(t && t.skills && t.skills[lv] === ch);
  }
  function getNextPendingSkillLv(unit) {
    if (!unit || unit.isSoldier) return null;
    if (unit.level >= 2 && !unit.skills[3]) return 3;
    if (unit.level >= 4 && !unit.skills[6]) return 6;
    if (unit.level >= 5 && !unit.skills[9]) return 9;
    return null;
  }
  function getHeroSkillTags(unit) {
    if (!unit || unit.isSoldier) return [];
    if (Array.isArray(unit.treeTags) && unit.treeTags.length) return [...unit.treeTags];
    const u = HEROES[unit.heroId];
    if (!u || !u.skills) return [];
    const tags = [];
    for (const lv of [3, 6, 9]) {
      const pick = unit.skills && unit.skills[lv];
      if (pick && u.skills[lv] && u.skills[lv][pick]) tags.push(u.skills[lv][pick].name);
    }
    return tags;
  }
  function hasRelic(id) { return state.relics.includes(id); }
  function getWaveDef(idx) { return idx < state.stage.waves.length ? state.stage.waves[idx] : makeEndlessWave(idx); }

  function applyStun(e, dur) {
    if (!e || e.dead || e.stunImmune > 0) return;
    const isBoss = !!(getEnemyDef(e.type) || {}).boss;
    if ((e.ccImmuneTimer || 0) > 0) return;
    const wardCut = (stageHasEnemyTrait("ward_shield") && !isBoss) ? 0.65 : 1.0;
    const effDur = dur * (isBoss ? 0.45 : 1.0) * wardCut * (1 + (getTechBonuses().ccDurAdd || 0));
    if (effDur > e.stunTimer) {
      e.stunTimer = effDur;
      e.pendingImmune = isBoss ? 4.0 : 2.2;
    }
  }

  // =========================================================
  // 🔥 武將「衝入怪物群」放無雙引擎（Dash In -> Burst -> Dash Back）
  // =========================================================
  function findUltDashTarget(t, ch, manualPt) {
    if (manualPt) return { x: Math.max(70, Math.min(MAP_W - 70, manualPt.x)), y: Math.max(210, Math.min(MAP_H - 170, manualPt.y)) };
    const alive = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
    if (!alive.length) return { x: t.x, y: t.y };

    const roleType = (HERO_ROLES[t.heroId] || {}).type || "single";
    const isBossUlt = (ch === "B") || roleType === "single";
    if (isBossUlt) {
      const bosses = alive.filter(e => (getEnemyDef(e.type) || {}).boss || e.isRival);
      const pool = bosses.length ? bosses : alive;
      const best = [...pool].sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield))[0];
      return { x: best.x, y: best.y };
    }
    // 範圍 / 多體無雙：自動鎖定半徑 160px 內怪物最密集處質心！
    let bestPt = { x: alive[0].x, y: alive[0].y }, bestScore = -1;
    for (const e of alive) {
      let sc = (getEnemyDef(e.type) || {}).boss ? 5 : 1;
      for (const o of alive) {
        if (Math.hypot(o.x - e.x, o.y - e.y) <= 160) sc += ((getEnemyDef(o.type) || {}).boss ? 3 : 1);
      }
      if (sc > bestScore) { bestScore = sc; bestPt = { x: e.x, y: e.y }; }
    }
    return bestPt;
  }

  function hasTrophy(tid) { return Array.isArray(state.trophies) && state.trophies.includes(tid); }

  function applyBurn(e, dps, dur, source, spreadRad) {
    if (!e || e.dead || e.spawnInvuln > 0) return;
    let mult = 1.0;
    if (state.wuThreeViceroys) mult += 0.50;
    if (hasRelic("r_thunder")) mult += 0.60;
    if (hasTrophy("tr_zhouyu")) mult += 0.20;
    if (source && source.burnBoost) mult += source.burnBoost;
    if (!(e.burnTimer > 0)) state.burnsAppliedB++;
    e.burnTimer = Math.max(e.burnTimer || 0, dur || 4.5);
    e.burnDps = Math.max(e.burnDps || 0, dps * mult);
    e.burnSource = source || e.burnSource;
    if (source && source.heroId === "zhouyu") {
      e.magBrokenTimer = Math.max(e.magBrokenTimer, 5.0); e.magBreakVal = Math.max(e.magBreakVal, 0.45);
    }
    if (spreadRad && spreadRad > 0) {
      const effRad = spreadRad * (state.wuThreeViceroys ? 1.40 : 1.0);
      for (const oe of state.enemies) {
        if (!oe.dead && oe.id !== e.id && Math.hypot(oe.x - e.x, oe.y - e.y) <= effRad) {
          oe.burnTimer = Math.max(oe.burnTimer || 0, (dur || 4.5) * 0.85);
          oe.burnDps = Math.max(oe.burnDps || 0, dps * mult * 0.85);
          oe.burnSource = source || oe.burnSource;
        }
      }
    }
  }

  function triggerFireDetonate(e, owner, mul, keepBurn) {
    if (!e || e.dead || !(e.burnTimer > 0)) return;
    const stay = keepBurn || state.wuThreeViceroys || (owner && owner.heroId === "luxun" && hasSkill(owner, 9, "A"));
    if (!stay) e.burnTimer = 0;
    const rad = (owner && owner.heroId === "luxun" && hasSkill(owner, 3, "A")) ? 140 : 98;
    const modeAMul = state.gameMode === "A" ? 0.68 : 1.0;
    const dmgMul = (mul || 1.65) * modeAMul * (owner && owner.heroId === "luxun" && hasSkill(owner, 3, "A") ? 1.50 : 1.0) * (hasRelic("r_thunder") ? 1.50 : 1.0);
    const burst = Math.max(owner ? owner.effDmg : 45, e.burnDps || 30) * dmgMul;
    state.skillFx.push({ kind: "fireNova", x: e.x, y: e.y - 20, radius: rad, life: 0.34, maxLife: 0.34 });
    addFloatText(e.x, e.y - 76, "🔥火燒連營!", "#ff8c42", 15, true);
    playSfx("combo");
    const maxDetHits = state.gameMode === "A" ? 4 : 14;
    let detHits = 0;
    for (const oe of state.enemies) {
      if (detHits >= maxDetHits) break;
      if (!oe.dead && Math.hypot(oe.x - e.x, oe.y - e.y) <= rad) {
        if (owner && owner.heroId === "luxun" && hasSkill(owner, 6, "A")) {
          applyStun(oe, 0.70);
          applyBurn(oe, owner.effDmg * 0.55, 4.0, owner, 0);
        }
        damageEnemy(oe, burst, "true", owner, false, { silent: oe.id !== e.id, noCombo: true });
        detHits++;
      }
    }
    if (owner && owner.heroId === "luxun") {
      if (hasSkill(owner, 6, "B")) owner.luxunStacks = Math.min(5, (owner.luxunStacks || 0) + 1);
      if (hasSkill(owner, 9, "B")) {
        for (const ally of state.towers) if (!ally.isSoldier) ally.rage = Math.min(100, (ally.rage || 0) + 2);
      }
    }
  }

  function applyCurse(e, dps, dur, source) {
    if (!e || e.dead || e.spawnInvuln > 0) return;
    let mult = 1.0;
    if (hasRelic("r_thunder")) mult += 0.60;
    if (source && source.twinStratBonus && e.slowTimer > 0) mult += 0.60;
    if (source && hasSkill(source, 6, "A") && (e.slowTimer > 0 || e.armorBrokenTimer > 0)) mult += 0.85;
    e.curseTimer = Math.max(e.curseTimer || 0, dur || 5.0);
    e.curseDps = Math.max(e.curseDps || 0, dps * mult);
    e.curseSource = source || e.curseSource;
    if (source && hasSkill(source, 3, "B")) {
      e.antiHealTimer = Math.max(e.antiHealTimer, 5.0); e.antiHealPct = 1.0;
      e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 5.0); e.armorBreakVal = Math.max(e.armorBreakVal, 0.35);
      e.magBrokenTimer = Math.max(e.magBrokenTimer, 5.0); e.magBreakVal = Math.max(e.magBreakVal, 0.35);
    }
  }

  function castUltimate(t, manualPt) {
    if (!t || t.isSoldier || (t.rage || 0) < 100 || state.phase === "over") return false;
    if (!canHeroUseUltA(t)) {
      if (state.gameMode === "A") showToast(`🔒 ${HEROES[t.heroId] ? HEROES[t.heroId].name : "武將"} 需升至 Lv.5 才解鎖無雙！`, "", true);
      return false;
    }
    if (t.ultDash && t.ultDash.life > 0) return false;
    const h = HEROES[t.heroId];
    const ch = t.ultChoice || "A";
    const uInfo = (h.ults && h.ults[ch]) ? h.ults[ch] : h.ult;

    const tgtPt = h.isSupport ? { x: t.x, y: t.y } : findUltDashTarget(t, ch, manualPt);
    const hCls = (HERO_ATTRS[t.heroId] || {}).cls || "melee";
    const isLeap = h.isSupport || hCls === "ranged" || hCls === "mage";
    const mx = (t.x + tgtPt.x) / 2, my = (t.y + tgtPt.y) / 2;
    const dx = tgtPt.x - t.x, dy = tgtPt.y - t.y, dLen = Math.hypot(dx, dy) || 1;
    const nx = -dy / dLen, ny = dx / dLen;
    const bend = Math.min(135, Math.max(65, dLen * 0.36)) * (Math.random() < 0.5 ? 1 : -1);
    playSfx("ult");
    t.rage = 0;
    t.facing = tgtPt.x >= t.x ? 1 : -1;
    // 主將開無雙瞬間自動穩定自家親衛小兵！
    for (const s of state.towers) if (s.isEscort && s.ownerHeroId === t.id) s.panicTimer = 0;
    const tCut = 0.36;
    const tIn = isLeap ? 0.14 : 0.26, tBurst = 0.34, tBack = isLeap ? 0.16 : 0.26;
    const totalDur = tCut + tIn + tBurst + tBack;
    const totemSprite = ["guanyu","zhaoyun","machao","zhangfei","liubei"].includes(t.heroId) ? "vfx_dragon"
      : (["zhuge","simayi","guojia","caocao"].includes(t.heroId) ? "vfx_bagua"
      : (["zhouyu","luxun","sunquan","sunshangxiang","taishici","ganning","lumeng"].includes(t.heroId) ? "vfx_phoenix" : "vfx_asura"));
    t.ultDash = {
      style: isLeap ? "leap" : "arc",
      sx: t.x, sy: t.y,
      tx: tgtPt.x, ty: tgtPt.y,
      cx: mx + nx * bend, cy: my + ny * bend,
      cx2: mx - nx * (bend * 0.65), cy2: my - ny * (bend * 0.65),
      tCut, tIn, tBurst, tBack, totemSprite,
      total: totalDur, life: totalDur,
      triggered: false, ch, uInfo
    };

    if (state.gameMode === "B") {
      scatterSoldiersAround(t.x, t.y, 240);
      if (Math.hypot(tgtPt.x - t.x, tgtPt.y - t.y) > 90) scatterSoldiersAround(tgtPt.x, tgtPt.y, 185);
    }
    playSfx("ult");
    addRing(t.x, t.y - 20, 86, h.color || "#ffe46b", 4);
    if (state.showCutIn) state.cutIn = { heroId: t.heroId, useMaxSkin: !!t.useMaxSkin, name: uInfo.name, sub: h.fullName, color: h.color, life: 0.58, maxLife: 0.58 };
    updateHud();
    if (state.drawerMode === "pad" && state.selectedPadId === t.padId) renderDrawer();
    return true;
  }

  // 當武將衝入敵陣（或君主開大）到達爆點時觸發全 21 位武將專屬無雙！
  function executeUltBurstAt(t, bx, by, ch) {
    const h = HEROES[t.heroId];
    if (!h) return;
    const _origDmg = t.effDmg;
    const _tbUlt = getTechBonuses();
    const _htUlt = (t && !t.isSoldier && t.heroTreeFx) ? t.heroTreeFx : null;
    t.effDmg = _origDmg * 1.35 * (getMeritRank(t.merit || 0).ultMul || 1.0) * (1 + (_tbUlt.ultDmgAdd || 0) + ((_htUlt && _htUlt.ultDmg) || 0));
    try {
    const alive = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
    if (state.gameMode === "B" && !h.isSupport && alive.length > 0) {
      const bDiffId = getActiveModeBDiff().id || "normal";
      const reactP = bDiffId === "asura" ? 0.68 : (bDiffId === "elite" ? 0.48 : 0.28);
      let enemyBlocked = (state.enemyTacticActive === "shield" && (state.enemyTacticTimer || 0) > 0);
      if (!enemyBlocked && !state.enemyTacticActive && Math.random() < reactP) {
        state.enemyTacticActive = "shield";
        state.enemyTacticTimer = 4.2;
        state.enemyTacticCountered = false;
        enemyBlocked = true;
      }
      if (enemyBlocked) {
        t.effDmg *= 0.42;
        for (const e of alive) {
          if ((e.type === "boar" || e.type === "turtle") && Math.hypot(e.x - bx, e.y - by) <= 230) {
            e.kbVx = (e.x - bx) * 0.65;
            e.kbVy = -200;
            e.kbTimer = 0.40;
          }
        }
        addFloatText(bx, by - 94, "🛡️ 敵方盾陣硬扛無雙・肉盾震飛！", "#ffbe6b", 15, true);
      } else {
        let epan = 0;
        for (const e of alive) {
          if (!e.isRival && !(getEnemyDef(e.type) || {}).boss && Math.hypot(e.x - bx, e.y - by) <= 230) {
            e.panicTimer = 3.2;
            e.kbVx = (e.x - bx) * 0.55;
            e.kbVy = -145;
            e.kbTimer = 0.30;
            epan++;
          }
        }
        shiftMoraleB(8, "ally_musou");
        if (epan > 0) addFloatText(bx, by - 94, `😱 無雙破陣！${epan}敵兵慌亂・士氣+8！`, "#ffe46b", 15.5, true);
      }
    }
    const pickNearBoss = () => {
      if (!alive.length) return null;
      const bosses = alive.filter(e => (getEnemyDef(e.type) || {}).boss || e.isRival);
      const pool = bosses.length ? bosses : alive;
      return [...pool].sort((a, b) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b.x - bx, b.y - by))[0];
    };
    const reviveAndHealAll = (hpPct, shieldPct, rageAdd) => {
      if (state.gameMode === "B" && state.deadHeroesB.length > 0) {
        const fallen = state.deadHeroesB.shift();
        const pt = getOrganicSpawnPosB(HEROES[fallen.heroId].row);
        fallen.x = pt.x; fallen.y = pt.y; fallen.targetX = pt.x; fallen.targetY = pt.y;
        fallen.hp = Math.round(fallen.maxHp * 0.80);
        fallen.shieldHp = Math.round(fallen.maxHp * 0.30);
        state.towers.push(fallen);
        recalcBondsAndStats();
        addRing(pt.x, pt.y, 88, "#7effb2", 5);
        addFloatText(pt.x, pt.y - 82, `💚主公急救復活 ${HEROES[fallen.heroId].name}!`, "#7effb2", 16, true);
        renderModeBBar();
      }
      for (const ally of state.towers) {
        if (ally.downTimer > 0) {
          ally.downTimer = 0;
          ally.hp = Math.round(ally.maxHp * Math.max(0.75, hpPct));
          addFloatText(ally.x, ally.y - 78, "💚 君主救起!", "#7effb2", 15, true);
        } else if (ally.respawnTimer > 0) {
          ally.respawnTimer = 0.1;
        } else if (hpPct > 0) {
          ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * hpPct);
        }
        if (shieldPct > 0 && !(ally.respawnTimer > 0)) {
          ally.shieldHp = Math.min(ally.maxHp * 0.65, (ally.shieldHp || 0) + ally.maxHp * shieldPct);
        }
        if (rageAdd > 0 && ally.id !== t.id && !ally.isSoldier) {
          ally.rage = Math.min(100, (ally.rage || 0) + rageAdd);
        }
      }
    };

    state.skillFx.push({ kind: "ultDashBurst", x: bx, y: by - 16, radius: 195, color: h.color, life: 0.44, maxLife: 0.44 });
    // 🐉🔥☯️👹 v7.0 無雙大招水墨圖騰登場演出！
    const totemSpec =
      (["guanyu", "zhaoyun", "machao", "huangzhong"].includes(t.heroId))
        ? { sprite: "vfx_dragon", color: "#4dffaa", size: 252, rise: 46, spin: false }
      : (["zhuge", "simayi", "guojia", "liubei", "caocao"].includes(t.heroId))
        ? { sprite: "vfx_bagua", color: "#6ce6ff", size: 244, rise: 10, spin: true }
      : (["zhouyu", "luxun", "sunquan", "sunshangxiang", "taishici", "ganning"].includes(t.heroId))
        ? { sprite: "vfx_phoenix", color: "#ff7238", size: 262, rise: 54, spin: false }
      : { sprite: "vfx_asura", color: "#ff3355", size: 252, rise: 36, spin: false };
    state.skillFx.push({ kind: "ultTotem", x: bx, y: by - 46, sprite: totemSpec.sprite, color: totemSpec.color, size: totemSpec.size, rise: totemSpec.rise, spin: totemSpec.spin, life: 1.28, maxLife: 1.28 });
    addSparks(bx, by - 20, h.color || "#ffe066", 18);
    playSfx("crit");

    if (t.heroId === "liubei") {
      state.skillFx.push({ kind: "benevolenceWave", x: bx, y: by, radius: 380, life: 0.68, maxLife: 0.68 });
      if (ch === "B") {
        state.teamAtkBuffTimer = Math.max(state.teamAtkBuffTimer, 7.5);
        reviveAndHealAll(0.60, 0.45, 40);
        addFloatText(bx, by - 72, "✨漢帝討逆・全軍護盾!", "#ffe46b", 16, true);
      } else {
        state.gold += 55;
        state.teamAtkBuffTimer = Math.max(state.teamAtkBuffTimer, 6.5);
        reviveAndHealAll(state.gameMode === "B" ? 0.42 : 1.0, 0.20, 20);
        addFloatText(bx, by - 72, "💚仁德滿血 +💰55!", "#7effb2", 16, true);
      }
      return;
    }
    if (t.heroId === "caocao") {
      state.skillFx.push({ kind: "healWave", x: bx, y: by, radius: 380, color: "#6eb8ff", life: 0.68, maxLife: 0.68 });
      if (ch === "B") {
        reviveAndHealAll(0.65, 0.25, 20);
        for (const e of alive) {
          e.vulnTimer = Math.max(e.vulnTimer, 7.0); e.vulnMult = Math.max(e.vulnMult, 1.45);
          e.slowTimer = Math.max(e.slowTimer, 7.0); e.slowFactor = Math.max(e.slowFactor, 0.50);
        }
        addFloatText(bx, by - 72, "👑挾天子令・全敵易傷!", "#8cc8ff", 16, true);
      } else {
        state.teamAtkBuffTimer = Math.max(state.teamAtkBuffTimer, 7.5);
        reviveAndHealAll(0.50, 0.55, 30);
        for (const ally of state.towers) ally.moveBoostTimer = Math.max(ally.moveBoostTimer || 0, 7.0);
        addFloatText(bx, by - 72, "👑魏武揮鞭・全軍巨盾!", "#8cc8ff", 16, true);
      }
      return;
    }
    if (t.heroId === "sunquan") {
      state.skillFx.push({ kind: "healWave", x: bx, y: by, radius: 380, color: "#ff9852", life: 0.68, maxLife: 0.68 });
      if (ch === "B") {
        state.teamAtkBuffTimer = Math.max(state.teamAtkBuffTimer, 7.5);
        reviveAndHealAll(0.55, 0.30, 25);
        for (const e of alive) applyBurn(e, 65 + t.level * 12, 6.0, t, 0);
        addFloatText(bx, by - 72, "🔥坐斷東南・全圖點燃!", "#ff9852", 16, true);
      } else {
        state.gold += 70;
        reviveAndHealAll(state.gameMode === "B" ? 0.42 : 1.0, 0.25, 20);
        addFloatText(bx, by - 72, "🔥制衡滿血 +💰70!", "#ffe46b", 16, true);
      }
      return;
    }

    if (t.heroId === "guanyu") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "crescent", x: boss.x, y: boss.y - 20, angle: 0, radius: 140, dragon: true, life: 0.45, maxLife: 0.45 });
          applyStun(boss, 1.8);
          boss.armorBrokenTimer = Math.max(boss.armorBrokenTimer, 8.0); boss.armorBreakVal = Math.max(boss.armorBreakVal, 0.75);
          damageEnemy(boss, t.effDmg * 10.5, "true", t, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "crescent", x: bx, y: by - 20, angle: 0, radius: 175, dragon: true, life: 0.45, maxLife: 0.45 });
        state.skillFx.push({ kind: "crescent", x: bx, y: by - 20, angle: Math.PI, radius: 175, dragon: true, life: 0.45, maxLife: 0.45 });
        let hits = 0;
        for (const e of alive) {
          if (hits >= (state.gameMode === "B" ? 36 : 18)) break;
          if (Math.hypot(e.x - bx, e.y - by) <= 260) {
            hits++;
            e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 6.0); e.armorBreakVal = Math.max(e.armorBreakVal, 0.70);
            damageEnemy(e, t.effDmg * 4.6, "true", t, true, { silent: hits > 1, shredShield: true });
          }
        }
      }
    } else if (t.heroId === "zhaoyun") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          for (let i = 0; i < 5; i++) {
            const ang = (i * Math.PI * 2) / 5;
            state.skillFx.push({ kind: "spearThrust", x: boss.x - Math.cos(ang) * 90, y: boss.y - 24 - Math.sin(ang) * 90, angle: ang, len: 180, life: 0.28, maxLife: 0.28 });
            damageEnemy(boss, t.effDmg * 1.85, "phys", t, i === 0, { silent: i > 0, shredShield: true });
          }
        }
      } else {
        t.ultFrenzyTimer = 5.5;
        const near = alive.filter(e => Math.hypot(e.x - bx, e.y - by) <= 260).slice(0, 12);
        for (let i = 0; i < near.length; i++) {
          const e = near[i];
          const ang = Math.atan2(e.y - by, e.x - bx);
          state.skillFx.push({ kind: "spearThrust", x: bx, y: by - 24, angle: ang, len: Math.max(100, Math.hypot(e.x - bx, e.y - by) + 30), life: 0.26, maxLife: 0.26 });
          damageEnemy(e, t.effDmg * 2.8, "phys", t, true, { silent: i > 0, shredShield: true });
        }
      }
    } else if (t.heroId === "zhangfei") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "groundSlam", x: boss.x, y: boss.y, radius: 175, seed: 2.1, life: 0.48, maxLife: 0.48 });
          applyStun(boss, 2.6); boss.antiHealTimer = Math.max(boss.antiHealTimer, 8.0); boss.antiHealPct = 1.0;
          damageEnemy(boss, t.effDmg * 7.0, "true", t, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "groundSlam", x: bx, y: by, radius: 260, seed: 1.2, life: 0.50, maxLife: 0.50 });
        for (const e of alive) {
          if (Math.hypot(e.x - bx, e.y - by) <= 270) {
            applyStun(e, 1.8); e.antiHealTimer = Math.max(e.antiHealTimer, 6.0); e.antiHealPct = 1.0;
            if (e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 5.0); }
            damageEnemy(e, t.effDmg * 2.5, "phys", t, false, { silent: true });
          }
        }
      }
    } else if (t.heroId === "machao") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "spearThrust", x: boss.x - 130, y: boss.y - 24, angle: 0, len: 260, life: 0.34, maxLife: 0.34 });
          boss.armorBrokenTimer = Math.max(boss.armorBrokenTimer, 8.0); boss.armorBreakVal = Math.max(boss.armorBreakVal, 0.85);
          knockbackEnemy(boss, 60);
          damageEnemy(boss, t.effDmg * 9.8, "true", t, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "waterVortex", x: bx, y: by - 16, radius: 230, life: 0.48, maxLife: 0.48 });
        let hc = 0;
        for (const e of alive) {
          if (hc >= (state.gameMode === "B" ? 34 : 16)) break;
          if (Math.hypot(e.x - bx, e.y - by) <= 250) {
            knockbackEnemy(e, 65);
            e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 6.0); e.armorBreakVal = Math.max(e.armorBreakVal, 0.70);
            damageEnemy(e, t.effDmg * 5.2, "true", t, true, { silent: hc > 0, shredShield: true });
            hc++;
          }
        }
      }
    } else if (t.heroId === "huangzhong") {
      const boss = pickNearBoss();
      if (ch === "B" && boss) {
        state.beams.push({ x1: t.x, y1: t.y - 44, x2: boss.x, y2: boss.y - 26, color: "#ffe066", width: 9, jagged: false, life: 0.36, maxLife: 0.36 });
        damageEnemy(boss, t.effDmg * 11.5, "true", t, true, { shredShield: true });
      } else if (alive.length) {
        const tgt = boss || alive[0];
        const ang = Math.atan2(tgt.y - t.y, tgt.x - t.x);
        state.beams.push({ x1: t.x, y1: t.y - 44, x2: t.x + Math.cos(ang) * 900, y2: t.y + Math.sin(ang) * 900, color: "#ffd859", width: 11, jagged: false, life: 0.38, maxLife: 0.38 });
        let hc = 0;
        for (const e of alive) {
          if (hc >= 18) break;
          const rx = e.x - t.x, ry = e.y - t.y;
          const perp = Math.abs(rx * (-Math.sin(ang)) + ry * Math.cos(ang));
          if (perp <= 90) {
            damageEnemy(e, t.effDmg * 6.8, "true", t, true, { silent: hc > 0, shredShield: true });
            hc++;
          }
        }
      }
    } else if (t.heroId === "zhuge") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          boss.vulnTimer = Math.max(boss.vulnTimer, 6.0); boss.vulnMult = Math.max(boss.vulnMult, 1.50);
          boss.shockTimer = Math.max(boss.shockTimer, 6.0); boss.shockSource = t;
          for (let i = 0; i < 5; i++) {
            state.beams.push({ x1: boss.x + (i - 2) * 18, y1: boss.y - 240, x2: boss.x, y2: boss.y - 24, color: "#7ce8ff", width: 6.5, jagged: true, life: 0.34, maxLife: 0.34 });
            damageEnemy(boss, t.effDmg * 1.70, "lightning", t, i === 0, { silent: i > 0 });
          }
        }
      } else if (alive.length > 0) {
        const near = [...alive].sort((a, b) => Math.hypot(a.x - bx, a.y - by) - Math.hypot(b.x - bx, b.y - by));
        for (let i = 0; i < 10; i++) {
          const e = near[i % near.length];
          if (e.dead) continue;
          state.beams.push({ x1: e.x + (Math.random() - 0.5) * 40, y1: e.y - 230, x2: e.x, y2: e.y - 24, color: "#7ce8ff", width: 5.5, jagged: true, life: 0.30, maxLife: 0.30 });
          e.slowTimer = Math.max(e.slowTimer, 4.0); e.slowFactor = Math.max(e.slowFactor, 0.45);
          e.shockTimer = Math.max(e.shockTimer, 5.0); e.shockSource = t;
          damageEnemy(e, t.effDmg * 2.4, "lightning", t, false, { silent: true });
        }
      }
    } else if (t.heroId === "dianwei") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "halberdCross", x: boss.x, y: boss.y - 24, radius: 95, life: 0.40, maxLife: 0.40 });
          boss.bleedTimer = 6.0; boss.bleedDps = t.effDmg * 0.85;
          damageEnemy(boss, t.effDmg * 9.8, "true", t, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "halberdCross", x: bx, y: by - 20, radius: 170, life: 0.45, maxLife: 0.45 });
        let hc = 0;
        for (const e of alive) {
          if (hc >= (state.gameMode === "B" ? 34 : 16)) break;
          if (Math.hypot(e.x - bx, e.y - by) <= 255) {
            e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 6.0); e.armorBreakVal = Math.max(e.armorBreakVal, 0.70);
            damageEnemy(e, t.effDmg * 5.0, "true", t, true, { silent: hc > 0, shredShield: true });
            hc++;
          }
        }
      }
    } else if (t.heroId === "xuchu") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "groundSlam", x: boss.x, y: boss.y, radius: 185, seed: 1.7, life: 0.50, maxLife: 0.50 });
          applyStun(boss, 2.4);
          damageEnemy(boss, t.effDmg * 10.2, "true", t, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "groundSlam", x: bx, y: by, radius: 265, seed: 2.3, life: 0.52, maxLife: 0.52 });
        let hc = 0;
        for (const e of alive) {
          if (Math.hypot(e.x - bx, e.y - by) <= 265) {
            applyStun(e, 2.0);
            damageEnemy(e, t.effDmg * 4.8, "phys", t, true, { silent: hc > 0, shredShield: true });
            hc++;
          }
        }
      }
    } else if (t.heroId === "xiahoudun") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "halberdCross", x: boss.x, y: boss.y - 24, radius: 110, life: 0.42, maxLife: 0.42 });
          boss.bleedTimer = 6.0; boss.bleedDps = t.effDmg * 0.9;
          damageEnemy(boss, t.effDmg * 10.8, "true", t, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "crescent", x: bx, y: by - 20, angle: 0, radius: 175, dragon: true, life: 0.42, maxLife: 0.42 });
        let hc = 0;
        for (const e of alive) {
          if (hc >= (state.gameMode === "B" ? 34 : 16)) break;
          if (Math.hypot(e.x - bx, e.y - by) <= 255) {
            e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 7.0); e.armorBreakVal = Math.max(e.armorBreakVal, 0.80);
            damageEnemy(e, t.effDmg * 5.4, "true", t, true, { silent: hc > 0, shredShield: true });
            hc++;
          }
        }
      }
    } else if (t.heroId === "zhangliao") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI) / 3;
            state.skillFx.push({ kind: "spearThrust", x: boss.x - Math.cos(ang) * 85, y: boss.y - 24 - Math.sin(ang) * 85, angle: ang, len: 170, life: 0.28, maxLife: 0.28 });
            damageEnemy(boss, t.effDmg * 1.60, "phys", t, i === 0, { silent: i > 0, shredShield: true });
          }
        }
      } else {
        state.skillFx.push({ kind: "waterVortex", x: bx, y: by - 16, radius: 245, life: 0.48, maxLife: 0.48 });
        let hc = 0;
        for (const e of alive) {
          if (hc >= (state.gameMode === "B" ? 34 : 16)) break;
          if (Math.hypot(e.x - bx, e.y - by) <= 265) {
            knockbackEnemy(e, 72);
            e.slowTimer = Math.max(e.slowTimer, 4.0); e.slowFactor = Math.max(e.slowFactor, 0.45);
            damageEnemy(e, t.effDmg * 5.0, "phys", t, true, { silent: hc > 0, shredShield: true });
            hc++;
          }
        }
      }
    } else if (t.heroId === "simayi") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "shadowBurst", x: boss.x, y: boss.y - 20, radius: 135, life: 0.44, maxLife: 0.44 });
          applyCurse(boss, t.effDmg * 1.2, 7.0, t);
          damageEnemy(boss, t.effDmg * 10.2, "true", t, true, { shredShield: true });
        }
      } else {
        let hc = 0;
        for (const e of alive) {
          if (e.curseTimer > 0 || Math.hypot(e.x - bx, e.y - by) <= 280) {
            state.skillFx.push({ kind: "shadowBurst", x: e.x, y: e.y - 20, radius: 95, life: 0.36, maxLife: 0.36 });
            e.vulnTimer = Math.max(e.vulnTimer, 5.0); e.vulnMult = Math.max(e.vulnMult, 1.35);
            damageEnemy(e, t.effDmg * (e.curseTimer > 0 ? 6.2 : 3.8), "true", t, hc === 0, { silent: hc > 0 });
            hc++;
            if (hc >= 18) break;
          }
        }
      }
    } else if (t.heroId === "guojia") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          applyStun(boss, 1.8);
          state.skillFx.push({ kind: "frostNova", x: boss.x, y: boss.y - 16, radius: 135, life: 0.46, maxLife: 0.46 });
          damageEnemy(boss, t.effDmg * 8.6, "lightning", t, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "frostNova", x: bx, y: by - 16, radius: 270, life: 0.54, maxLife: 0.54 });
        for (const e of alive) {
          if (Math.hypot(e.x - bx, e.y - by) <= 275) {
            applyStun(e, 2.2);
            e.slowTimer = Math.max(e.slowTimer, 6.0); e.slowFactor = Math.max(e.slowFactor, 0.55);
            e.vulnTimer = Math.max(e.vulnTimer, 6.0); e.vulnMult = Math.max(e.vulnMult, 1.50);
            damageEnemy(e, t.effDmg * 3.8, "lightning", t, false, { silent: true });
          }
        }
      }
    } else if (t.heroId === "zhouyu") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "fireNova", x: boss.x, y: boss.y - 20, radius: 150, life: 0.46, maxLife: 0.46 });
          applyBurn(boss, t.effDmg * 1.4, 8.0, t, 140);
          damageEnemy(boss, t.effDmg * 9.8, "true", t, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "fireNova", x: bx, y: by - 20, radius: 280, life: 0.52, maxLife: 0.52 });
        let hc = 0;
        for (const e of alive) {
          applyBurn(e, t.effDmg * 1.1, 6.5, t, 0);
          if (Math.hypot(e.x - bx, e.y - by) <= 285) {
            damageEnemy(e, t.effDmg * 5.2, "lightning", t, hc === 0, { silent: hc > 0 });
            hc++;
          }
        }
      }
    } else if (t.heroId === "luxun") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          applyBurn(boss, t.effDmg * 0.9, 5.0, t, 0);
          triggerFireDetonate(boss, t, 3.2, true);
          damageEnemy(boss, t.effDmg * 7.5, "true", t, true, { shredShield: true });
        }
      } else {
        let hc = 0;
        for (const e of alive) {
          if (e.burnTimer > 0 || Math.hypot(e.x - bx, e.y - by) <= 260) {
            if (!(e.burnTimer > 0)) applyBurn(e, t.effDmg * 0.7, 4.0, t, 0);
            triggerFireDetonate(e, t, 2.6, true);
            hc++;
            if (hc >= 14) break;
          }
        }
      }
    } else if (t.heroId === "lumeng") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "halberdCross", x: boss.x, y: boss.y - 24, radius: 105, life: 0.40, maxLife: 0.40 });
          boss.antiHealTimer = Math.max(boss.antiHealTimer, 7.0); boss.antiHealPct = 1.0;
          damageEnemy(boss, t.effDmg * 10.5, "true", t, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "crescent", x: bx, y: by - 20, angle: 0, radius: 170, dragon: true, life: 0.42, maxLife: 0.42 });
        let hc = 0;
        for (const e of alive) {
          if (hc >= 15) break;
          if (Math.hypot(e.x - bx, e.y - by) <= 255) {
            if (e.stealth) { e.revealed = true; e.revealTimer = 6.0; }
            damageEnemy(e, t.effDmg * 5.4, "true", t, true, { silent: hc > 0, shredShield: true });
            hc++;
          }
        }
      }
    } else if (t.heroId === "ganning") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "halberdCross", x: boss.x, y: boss.y - 24, radius: 95, life: 0.40, maxLife: 0.40 });
          boss.bleedTimer = 6.0; boss.bleedDps = t.effDmg * 0.8;
          damageEnemy(boss, t.effDmg * 9.6, "phys", t, true, { shredShield: true });
        }
      } else {
        state.gold += 60;
        addFloatText(bx, by - 78, "⚓百騎劫營 +💰60!", "#ffe46b", 15.5, true);
        let hc = 0;
        for (const e of alive) {
          if (hc >= (state.gameMode === "B" ? 34 : 16)) break;
          if (Math.hypot(e.x - bx, e.y - by) <= 255) {
            applyBurn(e, t.effDmg * 0.55, 4.0, t, 0);
            damageEnemy(e, t.effDmg * 5.0, "phys", t, true, { silent: hc > 0, shredShield: true });
            hc++;
          }
        }
      }
    } else if (t.heroId === "taishici") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          for (let i = 0; i < 6; i++) {
            state.beams.push({ x1: t.x, y1: t.y - 44, x2: boss.x + (i - 2.5) * 10, y2: boss.y - 24, color: "#ff7a45", width: 5, jagged: false, life: 0.28, maxLife: 0.28 });
            damageEnemy(boss, t.effDmg * 1.75, "phys", t, i < 2, { silent: i > 0, shredShield: true });
          }
        }
      } else if (alive.length) {
        for (let i = 0; i < 18; i++) {
          const e = alive[i % alive.length];
          if (e.dead) continue;
          state.beams.push({ x1: e.x + (Math.random() - 0.5) * 50, y1: e.y - 220, x2: e.x, y2: e.y - 22, color: "#ff9248", width: 4.5, jagged: false, life: 0.26, maxLife: 0.26 });
          applyBurn(e, t.effDmg * 0.5, 4.0, t, 0);
          damageEnemy(e, t.effDmg * 1.65, "phys", t, i % 3 === 0, { silent: i > 1, shredShield: true });
        }
      }
    } else if (t.heroId === "lubu") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "halberdCross", x: boss.x, y: boss.y - 26, radius: 135, life: 0.48, maxLife: 0.48 });
          boss.armorBrokenTimer = Math.max(boss.armorBrokenTimer, 8.0); boss.armorBreakVal = Math.max(boss.armorBreakVal, 0.85);
          damageEnemy(boss, t.effDmg * 12.0, "true", t, true, { shredShield: true });
          addFloatText(boss.x, boss.y - 84, "👹 鬼神方天一戟!", "#ff3355", 17, true);
        }
      } else {
        state.skillFx.push({ kind: "halberdCross", x: bx, y: by - 22, radius: 225, life: 0.52, maxLife: 0.52 });
        let hits = 0;
        for (const e of alive) {
          if (hits >= (state.gameMode === "B" ? 36 : 18)) break;
          if (Math.hypot(e.x - bx, e.y - by) <= 235) {
            damageEnemy(e, t.effDmg * 4.8, "true", t, true, { silent: hits > 0, shredShield: true });
            hits++;
          }
        }
        addFloatText(bx, by - 78, "👹 天下無雙・修羅降臨!", "#ff4d6d", 17, true);
      }
    } else if (t.heroId === "demon_guanyu") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "demonCrescent", x: boss.x, y: boss.y - 24, angle: 0, radius: 155, life: 0.48, maxLife: 0.48 });
          boss.armorBrokenTimer = Math.max(boss.armorBrokenTimer, 8.0); boss.armorBreakVal = Math.max(boss.armorBreakVal, 0.80);
          damageEnemy(boss, t.effDmg * 11.2, "true", t, true, { shredShield: true, isUlt: true });
          t.hp = Math.min(t.maxHp, t.hp + Math.round(t.maxHp * 0.45));
          addFloatText(boss.x, boss.y - 84, "🩸 魔聖斷魂刀!", "#ff2a4b", 18, true);
        }
      } else {
        state.skillFx.push({ kind: "demonCrescent", x: bx, y: by - 22, angle: 0, radius: 215, life: 0.50, maxLife: 0.50 });
        state.skillFx.push({ kind: "demonCrescent", x: bx, y: by - 22, angle: Math.PI, radius: 215, life: 0.50, maxLife: 0.50 });
        let hits = 0;
        for (const e of alive) {
          if (hits >= (state.gameMode === "B" ? 36 : 18)) break;
          if (Math.hypot(e.x - bx, e.y - by) <= 255) {
            damageEnemy(e, t.effDmg * 5.8, "true", t, true, { silent: hits > 0, shredShield: true, isUlt: true });
            if (!e.dead && e.hp / Math.max(1, e.maxHp) <= (((getEnemyDef(e.type) || {}).boss || e.isRival) ? 0.09 : 0.24)) {
              e.hp = 0; killEnemy(e, t);
            }
            hits++;
          }
        }
        addFloatText(bx, by - 78, "🩸 血月滅世斬!", "#ff2a4b", 18, true);
      }
    } else if (t.heroId === "sunshangxiang") {
      if (ch === "B") {
        const boss = pickNearBoss();
        if (boss) {
          state.skillFx.push({ kind: "fireNova", x: boss.x, y: boss.y - 20, radius: 120, life: 0.42, maxLife: 0.42 });
          applyBurn(boss, t.effDmg * 0.9, 5.0, t, 0);
          damageEnemy(boss, t.effDmg * 9.2, "true", t, true, { shredShield: true });
        }
      } else if (alive.length) {
        for (let k = 0; k < 3; k++) {
          const tgt = alive[k % alive.length];
          state.projectiles.push({
            x: bx, y: by - 36, target: tgt, tx: tgt.x, ty: tgt.y - 26,
            speed: 620, color: "#ff5c7a", size: 8, dmg: t.effDmg * 2.4, dmgType: "phys",
            isCrit: true, tower: t, bouncesLeft: 5, hitIds: new Set(), burnOnHit: true,
            trail: [{ x: bx, y: by - 36 }]
          });
        }
      }
    }
    const _effApexLv = Math.max(_tbUlt.apexLv || 0, (_htUlt && _htUlt.apexWave) || 0);
    if (_effApexLv > 0 && alive.length > 0 && !h.isSupport) {
      const ax = bx || t.x, ay = by || t.y;
      addRing(ax, ay, 195, "#ffe46e", 5.5);
      addFloatText(ax, ay - 96, "👑本犬說了算!", "#fff080", 18, true);
      let aHits = 0;
      for (const ae of alive) {
        if (ae.dead || aHits >= 12) continue;
        if (Math.hypot(ae.x - ax, ae.y - ay) <= 215) {
          damageEnemy(ae, _origDmg * (1.20 * _effApexLv), "true", t, true, { silent: aHits > 0, noCombo: true });
          aHits++;
        }
      }
    }
    } finally { t.effDmg = _origDmg; }
  }

  // 計算全部犬兵＆ 魏蜀吳 21 武將的【陣營群組羈絆】、【君主純輔光環】、【宿敵戰利品】與屬性運算
  function recalcBondsAndStats() {
    const _tb = getTechBonuses();
    const towers = state.towers;
    const links = [];
    const activeBadges = [];

    const adjMap = new Map();
    for (const t of towers) adjMap.set(t.id, []);
    for (let i = 0; i < towers.length; i++) {
      for (let j = i + 1; j < towers.length; j++) {
        const a = towers[i], b = towers[j];
        if (Math.hypot(a.targetX - b.targetX, a.targetY - b.targetY) <= ECON.adjDist) {
          adjMap.get(a.id).push(b); adjMap.get(b.id).push(a);
        }
      }
    }

    const deployedHeroIds = new Set(towers.filter(t => !t.isSoldier).map(t => t.heroId));
    const hasHero = (id) => deployedHeroIds.has(id);
    const linkHeroPair = (ids, color, thick) => {
      const list = towers.filter(t => !t.isSoldier && ids.includes(t.heroId));
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          if (list[i].heroId !== list[j].heroId && Math.hypot(list[i].x - list[j].x, list[i].y - list[j].y) <= 340) {
            links.push({ x1: list[i].x, y1: list[i].y, x2: list[j].x, y2: list[j].y, color, thick: thick || 3.4 });
          }
        }
      }
    };

    for (const t of towers) {
      const dM = HEROES[t.heroId];
      if (!t.isSoldier && dM && dM.isSupport) {
        const eqListM = getHeroEquipList(t.heroId);
        const mLvM = getHeroMetaLv(t.heroId);
        t.equipFxSet = new Set(eqListM.filter(x => evalEquipForHero(x.def, t.heroId, mLvM).fxActive).map(x => x.def.fx));
        if (t.equipFxSet.has("global_aura") || (t.treeFx && t.treeFx.auraGlobal)) t.effAuraRange = 2200;
        else t.effAuraRange = dM.range * (1 + (t.level - 1) * 0.02 + (t.specAuraAdd || 0));
      }
    }

    // 🟢 蜀漢四大招牌群組羈絆
    const fiveTigersIds = ["guanyu", "zhangfei", "zhaoyun", "machao", "huangzhong"];
    const fiveTigersCount = fiveTigersIds.filter(id => hasHero(id)).length;
    state.fiveTigersActive = fiveTigersCount >= 5;
    if (fiveTigersCount >= 5) {
      activeBadges.push({ text: "🐯 五虎封神(5/5)｜五虎攻+35% 暴+15% 破甲+30%・每10秒齊鳴斬！", gold: true });
      linkHeroPair(fiveTigersIds, "#4dffaa", 4.0);
    } else if (fiveTigersCount >= 3) {
      activeBadges.push({ text: `🐯 五虎初聚(${fiveTigersCount}/5)｜五虎攻+15% 速+10%`, gold: false });
      linkHeroPair(fiveTigersIds, "#4dd19c", 3.2);
    }
    const taoyuanAll = hasHero("liubei") && hasHero("guanyu") && hasHero("zhangfei");
    let taoyuanAdj = false;
    if (taoyuanAll) {
      for (const t of towers) {
        if (["liubei", "guanyu", "zhangfei"].includes(t.heroId)) {
          for (const nb of adjMap.get(t.id)) {
            if (["liubei", "guanyu", "zhangfei"].includes(nb.heroId) && nb.heroId !== t.heroId) {
              taoyuanAdj = true;
              if (t.id < nb.id) links.push({ x1: t.x, y1: t.y, x2: nb.x, y2: nb.y, color: "#f6c95b", thick: 4.5 });
            }
          }
        }
      }
      activeBadges.push({ text: taoyuanAdj ? "🍑 桃園金絆｜攻+20% 暴傷+35% 怒+25%" : "🍑 桃園三結義｜攻+20% 暴傷+35%", gold: true });
    }
    const dragonSteed = hasHero("zhaoyun") && hasHero("machao");
    if (dragonSteed) {
      activeBadges.push({ text: "⚡ 龍膽錦騎｜趙雲馬超碎盾翻倍・貫穿+2", gold: false });
      linkHeroPair(["zhaoyun", "machao"], "#5bc0ff", 3.4);
    }
    state.shuYuShuiActive = hasHero("liubei") && hasHero("zhuge");
    if (state.shuYuShuiActive) {
      activeBadges.push({ text: "🌊 君臣魚水｜諸葛連鎖+2・全軍經驗+25%", gold: false });
      linkHeroPair(["liubei", "zhuge"], "#6ce6ff", 3.2);
    }

    // 🔵 曹魏四大招牌群組羈絆
    const tigerGuardDuo = hasHero("dianwei") && hasHero("xuchu");
    const tigerGuardKing = tigerGuardDuo && hasHero("caocao");
    if (tigerGuardDuo) {
      activeBadges.push({ text: tigerGuardKing ? "🛡️ 虎衛護主｜典韋許褚攻+25% 程+20% 速+25%" : "🛡️ 虎衛雙雄｜典韋許褚攻+25% 程+20%", gold: tigerGuardKing });
      linkHeroPair(["dianwei", "xuchu", "caocao"], "#6eb8ff", 3.8);
    }
    const weiTwinStrat = hasHero("guojia") && hasHero("simayi");
    if (weiTwinStrat) {
      activeBadges.push({ text: "❄️ 魏武雙謀｜冰緩敵詛咒真傷+60%・共享反隱", gold: true });
      linkHeroPair(["guojia", "simayi"], "#a875ff", 3.6);
    }
    state.weiWhipActive = hasHero("caocao") && hasHero("xiahoudun") && hasHero("zhangliao");
    if (state.weiWhipActive) {
      activeBadges.push({ text: "👑 魏武揮鞭｜全場敵速-15%・夏侯張遼打弱敵必暴", gold: true });
      linkHeroPair(["caocao", "xiahoudun", "zhangliao"], "#ffe066", 4.0);
    }
    const weiUnique = FACTIONS.wei.heroes.filter(id => hasHero(id)).length;
    state.weiBayeActive = weiUnique >= 5;
    if (state.weiBayeActive) activeBadges.push({ text: "🐺 曹魏霸業(5+)｜敵每1種負面狀態受魏傷+12%(最高+48%)", gold: true });

    // 🔴 東吳四大招牌群組羈絆
    state.wuThreeViceroys = hasHero("zhouyu") && hasHero("luxun") && hasHero("lumeng");
    if (state.wuThreeViceroys) {
      activeBadges.push({ text: "🔥 江東三都督｜燃燒+50% 傳火+40%・陸遜引爆不消火！", gold: true });
      linkHeroPair(["zhouyu", "luxun", "lumeng"], "#ff6b35", 4.2);
    }
    state.wuSailArcherActive = hasHero("ganning") && hasHero("taishici");
    if (state.wuSailArcherActive) {
      activeBadges.push({ text: "⚓ 錦帆神射｜甘寧太史慈速+25% 對空碎盾+45% 普攻點燃", gold: false });
      linkHeroPair(["ganning", "taishici"], "#ff884d", 3.5);
    }
    state.wuSunPairActive = hasHero("sunquan") && hasHero("sunshangxiang");
    if (state.wuSunPairActive) {
      activeBadges.push({ text: "👑 孫氏雙傑｜孫尚香火輪彈射+2・殺燃燒敵+💰1", gold: false });
      linkHeroPair(["sunquan", "sunshangxiang"], "#ffd24c", 3.4);
    }
    const wuUnique = FACTIONS.wu.heroes.filter(id => hasHero(id)).length;
    state.wuRedCliffActive = wuUnique >= 5;
    if (state.wuRedCliffActive) activeBadges.push({ text: "🐉 赤壁火海(5+)｜燃燒敵雙抗-25%・死後炸出烈焰火環！", gold: true });
    // ☯️ v9.8 隱藏羈絆：正邪武聖（原版關羽＋魔關羽同場！）
    state.twinGuanyuActive = hasHero("guanyu") && hasHero("demon_guanyu");
    if (state.twinGuanyuActive) {
      activeBadges.push({ text: "☯️ 正邪武聖｜關羽攻速+20%・魔關羽處決關羽砍過敵傷+35%！", gold: true });
      linkHeroPair(["guanyu", "demon_guanyu"], "#ff4d6d", 4.2);
    }

    const trAtk = hasTrophy("tr_zhangliao") ? 0.14 : 0;
    const trSpd = hasTrophy("tr_lubu") ? 0.15 : 0;
    const trCrit = hasTrophy("tr_lumeng") ? 0.10 : 0;
    const trCritM = (hasTrophy("tr_simayi") ? 0.30 : 0) + (hasTrophy("tr_demon_guanyu") ? 0.25 : 0);
    const trShldM = hasTrophy("tr_lumeng") ? 0.25 : 0;
    const trPen = hasTrophy("tr_guanyu") ? 0.25 : 0;
    const trRage = hasTrophy("tr_zhaoyun") ? 0.25 : 0;
    const trHp = hasTrophy("tr_dianwei") ? 0.25 : 0;
    const trRed = hasTrophy("tr_dianwei") ? 0.08 : 0;

    const activeMonarchs = towers.filter(t => !t.isSoldier && HEROES[t.heroId] && HEROES[t.heroId].isSupport && !(t.respawnTimer > 0) && !(t.downTimer > 0));
    const hasZhouyu9B = towers.some(t => !t.isSoldier && t.heroId === "zhouyu" && hasSkill(t, 9, "B"));

    for (const t of towers) {
      const u = getUnitDef(t.heroId);
      const buffs = [];

      if (t.isSoldier) {
        if (!t.isEscort) t.tier = state.classTiers[t.heroId] || t.tier || 1;
        const td = u.tiers[Math.min(u.tiers.length - 1, t.tier - 1)] || u.tiers[0];
        const isModeBSol = (state.gameMode === "B");
        let hpAdd = (t.level - 1) * 0.08 + trHp + (_tb.hpAdd || 0);
        let dmgAdd = (t.level - 1) * 0.10 + trAtk;
        let rateAdd = (t.level - 1) * 0.025 + trSpd + (hasZhouyu9B ? 0.20 : 0) + (hasRelic("r_haste") ? 0.22 : 0) + ((state.gameMode === "A" && state.weatherId === "wind" && t.heroId === "soldier_archer") ? 0.22 : 0);
        let rangeAdd = (t.level - 1) * 0.012 + (hasTactic("tc_reach") ? 0.15 : 0) + ((state.gameMode === "A" && state.weatherId === "wind" && t.heroId === "soldier_archer") ? 0.18 : 0);
        let crit = u.crit + (t.tier - 1) * 0.02 + trCrit + (hasRelic("r_crit") ? 0.12 : 0);
        let critMult = 1.70 + trCritM + (hasRelic("r_crit") ? 0.35 : 0);
        let block = (td.block || u.block || 0) + ((isModeBSol && state.shieldWallOn && t.heroId === "soldier_shield") ? 4 : 0);
        let pierce = isModeBSol ? Math.min(2, td.pierce || u.pierce || 1) : (td.pierce || u.pierce || 1);
        let multiShot = isModeBSol ? ((t.tier || 1) >= 4 ? 2 : 1) : (td.multiShot || u.multiShot || 1);
        let baseRed = typeof td.dmgRed === "number" ? td.dmgRed : (u.dmgRed || 0);
        if (isModeBSol && t.heroId === "soldier_shield") baseRed = Math.min(0.50, 0.40 + ((t.tier || 1) - 1) * 0.025);
        else if (isModeBSol) baseRed = Math.min(0.18, baseRed * 0.80);
        let dmgRed = Math.min(isModeBSol ? 0.56 : 0.78, baseRed + trRed + (_tb.redAdd || 0));
        let canSee = (t.heroId === "soldier_archer" && t.tier >= 3);
        let shieldMult = ((t.heroId === "soldier_spear") ? (t.tier >= 2 ? 1.75 : 1.40) : 1.0) + trShldM;
        let armorPen = Math.min(0.85, ((t.heroId === "soldier_spear" && t.tier >= 3) ? 0.45 : 0) + trPen);

        const rowHeroes = towers.filter(h => !h.isSoldier && HEROES[h.heroId] && HEROES[h.heroId].row === u.row);
        if (rowHeroes.length > 0) {
          hpAdd += isModeBSol ? 0.12 : 0.28; dmgAdd += isModeBSol ? 0.14 : 0.26; rateAdd += isModeBSol ? 0.10 : 0.20;
          if (u.row === "front") block += 1;
          if (u.row === "mid" && !isModeBSol) pierce += 1;
          if (u.row === "back" && (hasHero("zhuge") || hasHero("simayi") || hasHero("lumeng"))) canSee = true;
          buffs.push({ cls: "jade", text: `👑${HEROES[rowHeroes[0].heroId].name}統帥` });
        }
        for (const m of activeMonarchs) {
          if (m.isSidelineMonarch || hasEquipFx(m, "global_aura") || Math.hypot(m.x - t.x, m.y - t.y) <= m.effAuraRange) { dmgAdd += isModeBSol ? 0.12 : 0.22; rateAdd += isModeBSol ? 0.10 : 0.16; break; }
        }

        // ⚖️ v9.6 模式 B 溫和士氣階級倍率（★1:0.90x → ★5:1.48x，徹底根治 30 秒變★5三倍碾壓堵門！）
        const bMoraleTbl = [
          { hp: 0.90, dmg: 0.90, rate: 0.94 },
          { hp: 1.00, dmg: 1.00, rate: 1.00 },
          { hp: 1.16, dmg: 1.15, rate: 1.06 },
          { hp: 1.32, dmg: 1.30, rate: 1.12 },
          { hp: 1.48, dmg: 1.45, rate: 1.18 }
        ];
        const bRowM = bMoraleTbl[Math.max(0, Math.min(4, (t.tier || 2) - 1))];
        const effHpM = state.gameMode === "B" ? bRowM.hp : (td.hpMul || 1);
        const effDmgM = state.gameMode === "B" ? bRowM.dmg : (td.dmgMul || 1);
        const effRateM = state.gameMode === "B" ? bRowM.rate : (td.rateMul || 1);
        const baseHpS = isModeBSol
          ? (t.heroId === "soldier_shield" ? 580 : (t.heroId === "soldier_spear" ? 225 : 125))
          : (u.maxHp || 200);
        const baseDmgS = isModeBSol
          ? (t.heroId === "soldier_shield" ? 12 : (t.heroId === "soldier_spear" ? 31 : 29))
          : (u.dmg || 20);
        const oldMax = t.maxHp || baseHpS;
        const _solStBoost = t.isEscort ? (_tb.escortBoostPct || 0) : (_tb.modeBSolBoostPct || 0);
        if (t.isEscort && t.heroId === "soldier_shield") t.maxStamina = 5.5 * (1 + (_tb.escortBoostPct || 0));
        const newMax = Math.round(baseHpS * effHpM * (1 + hpAdd + _solStBoost));
        t.maxHp = newMax;
        if (t.hp > newMax) t.hp = newMax;
        else if (newMax > oldMax && !(t.respawnTimer > 0)) t.hp += (newMax - oldMax);
        t.effDmgRed = dmgRed;
        t.effThorns = isModeBSol ? ((t.heroId === "soldier_shield") ? 0.12 : 0) : ((u.thorns || 0) + (t.heroId === "soldier_shield" && t.tier >= 5 ? 0.16 : 0));
        t.buffs = buffs;
        t.effDmg = baseDmgS * effDmgM * (1 + dmgAdd + _solStBoost);
        t.effRate = Math.min(3.2, u.rate * effRateM * Math.min(2.1, 1 + rateAdd));
        t.effRange = t.isEscort ? (t.heroId === "soldier_archer" ? 235 : (t.heroId === "soldier_spear" ? 150 : 110)) : Math.min(540, u.range * td.rangeMul * Math.min(1.50, 1 + rangeAdd));
        t.effCrit = Math.min(0.70, crit);
        t.effCritMult = critMult;
        t.effBlock = block;
        t.effPierce = pierce;
        t.effMultiShot = multiShot;
        t.canSeeStealth = canSee;
        t.shieldBonusMult = shieldMult;
        t.effArmorPen = armorPen;
        t.effArmorBreak = (t.heroId === "soldier_shield" && t.tier >= 3) ? 0.40 : 0;
        t.effStunBonus = (t.heroId === "soldier_shield" && t.tier >= 2) ? 0.25 : 0;
        t.effAntiHeal = (t.heroId === "soldier_shield" && t.tier >= 4) ? 0.60 : 0;
        t.hasPendingSkill = false;
        continue;
      }

      const metaLv = getHeroMetaLv(t.heroId);
      const mb = getMetaStatBonus(metaLv);
      const _ht = (window.TD_SKILLTREE && window.TD_SKILLTREE.computeHeroBonuses)
        ? window.TD_SKILLTREE.computeHeroBonuses(getActiveLord(), t.heroId)
        : null;
      t.heroTreeFx = _ht;
      t.useMaxSkin = isHeroUsingMaxSkin(t.heroId) || (t.heroId === "demon_guanyu" && (t.level || 1) >= (ECON.maxLevel || 5));
      const rkObj = getMeritRank(t.merit || 0); t.meritRank = rkObj.rank;
      // ⚖️ v7.7 新老平衡：+12% 新手基礎保底 ＋ 練武堂對數遞減成長，壓縮新老倍率差至 ~2.8x！
      const upB = t.upBonuses || {};
      const lvSteps = Math.max(0, t.level - 1);
      const spG = (HERO_SPECIALTY_GROWTH && HERO_SPECIALTY_GROWTH[t.heroId]) || { dmgAdd: 0.10 };
      // ⚖️ v10.0.2 收斂局內升級與技能樹數值膨脹（約降 22%），杜絕前 3 隻滿級就清空全場讓後排沒事做！
      const _upScale = state.gameMode === "A" ? 0.90 : 0.92;
      let dmgAdd = 0.08 + mb.dmgAdd + ((_ht && _ht.dmgAdd) || 0) + lvSteps * (spG.dmgAdd || 0.06) * 0.85 + (upB.dmgAdd || 0) * _upScale + (rkObj.dmgMul - 1) + trAtk + (_tb.atkAdd || 0);
      let rateAdd = mb.rateAdd + ((_ht && _ht.rateAdd) || 0) + (_tb.rateAdd || 0) + ((t.treatBuffTimer || 0) > 0 ? 0.30 : 0) + lvSteps * (spG.rateAdd || 0.015) * 0.75 + (upB.rateAdd || 0) * _upScale + rkObj.spdAdd + trSpd + (hasRelic("r_haste") ? 0.22 : 0);
      let rangeAdd = ((_ht && _ht.rangeAdd) || 0) + (_tb.rangeAdd || 0) + lvSteps * (spG.rangeAdd || 0.01) + (upB.rangeAdd || 0) * 0.85 + rkObj.rangeAdd + (hasTactic("tc_reach") ? 0.15 : 0);
      let crit = (u.crit || 0) + ((_ht && _ht.critAdd) || 0) + lvSteps * (spG.critAdd || 0.01) * 0.75 + (upB.critAdd || 0) * _upScale + rkObj.critAdd + mb.critAdd + trCrit + (_tb.critAdd || 0) + (hasRelic("r_crit") ? 0.12 : 0);
      let critMult = 1.80 + ((_ht && _ht.critMAdd) || 0) + lvSteps * (spG.critMAdd || 0) * 0.75 + (upB.critMAdd || 0) * _upScale + trCritM + (_tb.critMAdd || 0) + (hasRelic("r_crit") ? 0.35 : 0);
      let armorBreak = u.armorBreak || 0;
      let magBreak = u.magBreak || 0;
      let armorPen = trPen + ((_ht && _ht.penAdd) || 0) + lvSteps * (spG.penAdd || 0) + (upB.penAdd || 0) + rkObj.penAdd + (hasRelic("r_pen") ? 0.24 : 0);
      t.upBossDmgAdd = lvSteps * (spG.bossDmgAdd || 0) + (upB.bossDmgAdd || 0) + ((_ht && _ht.bossDmg) || 0);
      t.specHpAdd = lvSteps * (spG.hpAdd || 0) + (upB.hpAdd || 0) + ((_ht && _ht.hpAdd) || 0);
      t.specRedAdd = lvSteps * (spG.redAdd || 0) + (upB.redAdd || 0) + ((_ht && _ht.redAdd) || 0);
      t.specAuraAdd = lvSteps * (spG.auraAdd || 0) + (upB.auraAdd || 0) + ((_ht && _ht.auraAdd) || 0);
      t.specHealAdd = lvSteps * (spG.healAdd || 0) + (upB.healAdd || 0);
      // ⚔️ v8.8 嚴格職責分化：單體強爆發、範圍降單下威力、法師降直傷改打核心 Debuff！
      const _hRoleT = (HERO_ROLES[t.heroId] && HERO_ROLES[t.heroId].type) || "single";
      const _hClsT = (HERO_ATTRS[t.heroId] && HERO_ATTRS[t.heroId].cls) || "melee";
      if (!u.isSupport && state.gameMode === "A") {
        if (_hRoleT === "cc") dmgAdd -= 0.34;
        else if (_hClsT === "mage") dmgAdd -= 0.28;
        else if (_hRoleT === "aoe") dmgAdd -= 0.20;
        else if (_hRoleT === "breaker" || _hRoleT === "shred" || _hRoleT === "single") dmgAdd += 0.20;
      }
      // 🌳 v8.9 技能樹直通屬性 + 🌦️ 系統隨機天氣加成
      const tfx = t.treeFx || {};
      if (tfx.armorBreakSet) armorBreak = Math.max(armorBreak, tfx.armorBreakSet);
      if (tfx.trueSight) t.canSeeStealth = true;
      if (state.gameMode === "A" && state.weatherId && state.weatherId !== "clear") {
        const wCls = (HERO_ATTRS[t.heroId] || {}).cls || "melee";
        if (state.weatherId === "wind") {
          if (wCls === "ranged") { rangeAdd += 0.18; rateAdd += 0.22; }
          if (["zhouyu", "luxun", "sunshangxiang"].includes(t.heroId)) { dmgAdd += 0.35; }
        } else if (state.weatherId === "storm") {
          if (["zhuge", "simayi"].includes(t.heroId)) { dmgAdd += 0.35; }
        } else if (state.weatherId === "sun") {
          if (wCls === "melee") { dmgAdd += 0.20; critMult += 0.30; }
        } else if (state.weatherId === "frost") {
          if (t.heroId === "guojia") { dmgAdd += 0.25; rangeAdd += 0.12; }
        }
      }
      if (t.heroId === "lubu") {
        if (hasSkill(t, 6, "A")) rateAdd += 0.25;
        if (hasSkill(t, 9, "A")) dmgAdd += 0.30;
      }
      if (t.heroId === "demon_guanyu") {
        const dMaxStk = 10 + ((tfx && tfx.demonMaxStackAdd) || 0);
        const dStk = Math.min(dMaxStk, t.demonStacks || 0);
        if (dStk > 0) {
          rateAdd += dStk * (0.04 + ((tfx && tfx.demonStackSpd) || 0));
          critMult += dStk * 0.08;
          dmgAdd += dStk * 0.025;
        }
        if (state.gameMode === "B" && dStk >= 5) {
          armorPen = Math.min(0.85, armorPen + 0.40);
          buffs.push({ cls: "red", text: "🩸入魔燃血(42%吸血)" });
        }
      }
      if (state.twinGuanyuActive && (t.heroId === "guanyu" || t.heroId === "demon_guanyu")) {
        if (t.heroId === "guanyu") rateAdd += 0.20;
        buffs.push({ cls: "red", text: "☯️正邪武聖" });
      }
      let canSee = false; // v7.4 反隱重製：改由反隱神裝(全距永久真視)＋軍師每3擊破隱脈衝＋近戰/範圍破隱！
      let execPct = u.executePct || 0;
      let shieldBonusMult = 1.0 + trShldM;
      let wolongComboBoost = 1.0;
      let rageGainMult = 1.0 + trRage;
      let burnBoost = 0;
      let hpAdd = 0.10 + mb.hpAdd + (t.level - 1) * 0.15 + trHp + (_tb.hpAdd || 0) + (t.specHpAdd || 0);
      /* v8.8 模式 A 正式移除全軍陣型加成，回歸純武將專長與兵種配隊！ */
      let dmgRed = Math.min(0.76, (u.dmgRed || 0.20) + trRed);

      if (metaLv > 1) buffs.push({ cls: "purple", text: `🍖養將Lv.${metaLv}` });
      if (t.level >= 10) buffs.push({ cls: "red", text: "✨無雙滿級" });

      const eqItems = getHeroEquipList(t.heroId);
      t.equipFxSet = new Set();
      t.affixMods = { bossDmg: 0, shieldDmg: 0, burnAmp: 0, debuffAmp: 0 };
      let eqHealAdd = 0, eqShieldAdd = 0;
      const _dmgBeforeEq = dmgAdd;
      for (const item of eqItems) {
        const ev = evalEquipForHero(item.def, t.heroId, metaLv);
        if (!ev.allowed) continue;
        const sm = getEquipStarMul(item.star) * ev.statMul * (state.gameMode === "A" ? 0.85 : 0.92);
        const st = item.def.stats || {};
        if (st.dmgPct) dmgAdd += st.dmgPct * sm;
        if (st.ratePct) rateAdd += st.ratePct * sm;
        if (st.rangePct) rangeAdd += st.rangePct * sm;
        if (st.crit) crit += st.crit * sm;
        if (st.critMult) critMult += st.critMult * sm;
        if (st.hpPct) hpAdd += st.hpPct * sm;
        if (st.dmgRed) dmgRed = Math.min(0.78, dmgRed + st.dmgRed * sm);
        if (st.healPct) { eqHealAdd += st.healPct * sm; eqShieldAdd += st.healPct * sm; }
        if (st.ragePct) rageGainMult += st.ragePct * sm;
        const am = ev.affixMul || 1.0;
        for (const af of (item.affixes || [])) {
          const v = (af.val || 0) * am;
          if (af.key === "dmgPct") dmgAdd += v;
          else if (af.key === "ratePct") rateAdd += v;
          else if (af.key === "rangePct") rangeAdd += v;
          else if (af.key === "crit") crit += v;
          else if (af.key === "critMult") critMult += v;
          else if (af.key === "hpPct") hpAdd += v;
          else if (af.key === "healPct") { eqHealAdd += v; eqShieldAdd += v; }
          else if (af.key === "ragePct") rageGainMult += v;
          else if (af.key === "bossDmg") t.affixMods.bossDmg += v;
          else if (af.key === "shieldDmg") t.affixMods.shieldDmg += v;
          else if (af.key === "burnAmp") t.affixMods.burnAmp += v;
          else if (af.key === "debuffAmp") t.affixMods.debuffAmp += v;
        }
        if (ev.fxActive && item.def.fx) {
          t.equipFxSet.add(item.def.fx);
          const sigTag = (item.def.slot === "weapon" && ev.isSig) ? "🌟" : item.def.icon;
          buffs.push({ cls: item.def.rarity === "legend" ? "" : "blue", text: `${sigTag}${item.def.fxName}` });
        }
      }
      // 保留原有傷害增幅上限安全線
      if (t.equipFxSet.has("starfall") || t.equipFxSet.has("bagua_zone")) canSee = true;
      if (t.equipFxSet.has("execute_22")) execPct = Math.max(execPct, 0.14);
      if (t.equipFxSet.has("shield_shred")) shieldBonusMult += 1.10;
      if (t.equipFxSet.has("armor_pen_air")) armorPen = Math.min(0.85, armorPen + 0.28);
      if (t.equipFxSet.has("rival_counter")) eqShieldAdd += 0.35;

      const _rawEqDmg = dmgAdd - _dmgBeforeEq;
      if (_rawEqDmg > 0.42) dmgAdd = _dmgBeforeEq + 0.42 + (_rawEqDmg - 0.42) * 0.45;
      if (t.heroId === "guanyu") {
        if (hasSkill(t, 3, "B")) { armorBreak = Math.min(0.85, armorBreak + 0.15); magBreak = Math.min(0.55, magBreak + 0.15); }
      } else if (t.heroId === "zhaoyun") {
        if (hasSkill(t, 3, "B")) shieldBonusMult += 1.20;
        if (hasSkill(t, 6, "B")) rangeAdd += 0.16;
        if (hasSkill(t, 9, "B")) crit += 0.25;
      } else if (t.heroId === "zhangfei") {
        if (hasSkill(t, 9, "B")) rateAdd += 0.25;
      } else if (t.heroId === "machao") {
        if (hasSkill(t, 9, "A")) armorPen = Math.min(0.85, armorPen + 0.55);
        if (hasSkill(t, 9, "B")) rateAdd += 0.30;
      } else if (t.heroId === "huangzhong") {
        if (hasSkill(t, 6, "A")) armorPen = Math.min(0.85, armorPen + 0.50);
        if (hasSkill(t, 9, "A")) critMult += 0.75;
      } else if (t.heroId === "zhuge") {
        if (hasSkill(t, 3, "B")) rangeAdd += 0.18;
      } else if (t.heroId === "dianwei") {
        if (hasSkill(t, 3, "B")) armorBreak = Math.max(armorBreak, 0.70);
        if (hasSkill(t, 6, "B")) dmgRed = Math.min(0.78, dmgRed + 0.15);
      } else if (t.heroId === "xuchu") {
        if (hasSkill(t, 3, "A")) { dmgAdd += 0.35; critMult += 0.50; shieldBonusMult += 0.80; }
        if (hasSkill(t, 9, "B")) rateAdd += 0.30;
      } else if (t.heroId === "xiahoudun") {
        if (hasSkill(t, 6, "A")) armorBreak = 0.85;
        if (hasSkill(t, 6, "B")) crit += 0.20;
      } else if (t.heroId === "zhangliao") {
        if (hasSkill(t, 3, "B")) shieldBonusMult += 1.10;
        if (hasSkill(t, 9, "A")) critMult += 0.55;
      } else if (t.heroId === "lumeng") {
        if (hasSkill(t, 3, "A")) shieldBonusMult += 1.30;
        if (hasSkill(t, 9, "A")) execPct = 0.32;
        if (hasSkill(t, 9, "B")) rangeAdd += 0.35;
      } else if (t.heroId === "ganning") {
        if (hasSkill(t, 6, "B")) rateAdd += 0.35;
        if (hasSkill(t, 9, "A")) critMult += 0.70;
        if (hasSkill(t, 9, "B")) armorPen = Math.min(0.85, armorPen + 0.50);
      } else if (t.heroId === "taishici") {
        if (hasSkill(t, 3, "B")) shieldBonusMult += 1.00;
        if (hasSkill(t, 9, "B")) armorPen = Math.min(0.85, armorPen + 0.55);
      } else if (t.heroId === "sunshangxiang") {
        if (hasSkill(t, 9, "A")) crit += 0.25;
        if (hasSkill(t, 9, "B")) rateAdd += 0.35;
      }

      for (const m of activeMonarchs) {
        if (m.id === t.id) continue;
        const inAura = m.isSidelineMonarch || hasEquipFx(m, "global_aura") || (m.treeFx && m.treeFx.auraGlobal) || Math.hypot(m.x - t.x, m.y - t.y) <= m.effAuraRange;
        if (!inAura) continue;
        // 👹 呂布孤傲不吃陣營羈絆，主公光環效果減半！
        const lwMul = (t.heroId === "lubu") ? 0.50 : 1.0;
        const mfx = m.treeFx || {};
        const baseAv = (m.heroId === "caocao" ? 0.14 : 0.12) + (mfx.auraAtkAdd || 0);
        const baseSv = (m.heroId === "sunquan" ? 0.12 : 0.08) + (mfx.auraSpdAdd || 0);
        dmgAdd += baseAv * lwMul;
        rateAdd += baseSv * lwMul;
        if (mfx.auraCritAdd) crit += mfx.auraCritAdd * lwMul;
        if (mfx.auraCritMAdd) critMult += mfx.auraCritMAdd * lwMul;
        if (mfx.auraRageAdd) rageGainMult += mfx.auraRageAdd * lwMul;
        const tagLbl = (mfx.auraSpdAdd || 0) > (mfx.auraAtkAdd || 0)
          ? `⚡急行+${Math.round(baseSv * lwMul * 100)}%`
          : `⚔️號令+${Math.round(baseAv * lwMul * 100)}%`;
        buffs.push({ cls: m.heroId === "caocao" ? "blue" : (m.heroId === "sunquan" ? "red" : ""), text: tagLbl });
        if (Math.hypot(m.x - t.x, m.y - t.y) <= 320) {
          links.push({ x1: m.x, y1: m.y, x2: t.x, y2: t.y, color: m.heroId === "caocao" ? "#6eb8ff" : (m.heroId === "sunquan" ? "#ff9454" : "#ffd24c"), thick: 2.6 });
        }
        break;
      }

      for (const nb of adjMap.get(t.id)) {
        if (!nb.isSoldier && nb.heroId === "zhuge" && hasSkill(nb, 9, "B")) { rateAdd += 0.22; rageGainMult += 0.30; buffs.push({ cls: "blue", text: "🌀八陣軍師" }); }
        if (!nb.isSoldier && nb.heroId === "guojia" && hasSkill(nb, 9, "B")) { rateAdd += 0.24; rageGainMult += 0.35; buffs.push({ cls: "blue", text: "❄️遺計安邦" }); }
      }

      if (fiveTigersIds.includes(t.heroId)) {
        if (fiveTigersCount >= 5) { dmgAdd += 0.35; crit += 0.15; armorPen = Math.min(0.85, armorPen + 0.30); buffs.push({ cls: "jade", text: "🐯五虎封神" }); }
        else if (fiveTigersCount >= 3) { dmgAdd += 0.15; rateAdd += 0.10; buffs.push({ cls: "jade", text: "🐯五虎初聚" }); }
      }
      if (taoyuanAll && ["liubei", "guanyu", "zhangfei"].includes(t.heroId)) {
        dmgAdd += 0.20; critMult += 0.35;
        if (taoyuanAdj) rageGainMult += 0.25;
        buffs.push({ cls: "", text: "🍑桃園三結義" });
      }
      t.adjTaoyuan = taoyuanAdj && (t.heroId === "guanyu" || t.heroId === "zhangfei");
      if (dragonSteed && (t.heroId === "zhaoyun" || t.heroId === "machao")) { shieldBonusMult += 1.0; buffs.push({ cls: "blue", text: "⚡龍膽錦騎" }); }
      if (tigerGuardDuo && (t.heroId === "dianwei" || t.heroId === "xuchu")) {
        dmgAdd += 0.25; rangeAdd += 0.20;
        if (tigerGuardKing) rateAdd += 0.25;
        buffs.push({ cls: "blue", text: tigerGuardKing ? "🛡️虎衛護主" : "🛡️虎衛雙雄" });
      }
      t.twinStratBonus = weiTwinStrat && (t.heroId === "simayi" || t.heroId === "guojia");
      if (t.twinStratBonus) { canSee = true; buffs.push({ cls: "purple", text: "❄️魏武雙謀" }); }
      if (state.wuSailArcherActive && (t.heroId === "ganning" || t.heroId === "taishici")) { rateAdd += 0.25; shieldBonusMult += 0.45; buffs.push({ cls: "red", text: "⚓錦帆神射" }); }

      let healMul = 1 + (metaLv - 1) * 0.08 + (t.level - 1) * 0.14 + eqHealAdd + (hasRelic("r_medic") ? 0.45 : 0);
      let shMul = 1 + (metaLv - 1) * 0.08 + (t.level - 1) * 0.14 + eqShieldAdd + (hasRelic("r_medic") ? 0.45 : 0);
      if (t.heroId === "liubei" && hasSkill(t, 6, "B")) { healMul += 0.60; shMul += 0.60; }
      if (t.heroId === "caocao" && hasSkill(t, 3, "B")) shMul += 0.75;
      if (t.heroId === "sunquan" && hasSkill(t, 3, "B")) { healMul += 0.60; shMul += 0.60; }

      const hOldMax = t.maxHp || u.maxHp || 850;
      const hNewMax = Math.round((u.maxHp || 850) * (1 + hpAdd));
      t.maxHp = hNewMax;
      if (t.hp > hNewMax) t.hp = hNewMax;
      else if (hNewMax > hOldMax && !(t.respawnTimer > 0) && !(t.downTimer > 0)) t.hp += (hNewMax - hOldMax);
      t.effDmgRed = dmgRed;
      t.effThorns = (u.row === "front") ? 0.18 : 0;
      t.hasPendingSkill = getNextPendingSkillLv(t) !== null;
      t.buffs = buffs;
      t.effDmg = u.isSupport ? 0 : u.dmg * (1 + dmgAdd);
      t.effHeal = u.isSupport ? Math.round((u.healAmt || 150) * healMul) : 0;
      t.effShield = u.isSupport ? Math.round((u.shieldAmt || 150) * shMul) : 0;
      t.effRate = Math.min(3.4, u.rate * Math.min(2.25, 1 + rateAdd));
      const baseRng = (state.gameMode === "A" && MODE_A_RANGE && MODE_A_RANGE[t.heroId]) ? MODE_A_RANGE[t.heroId] : u.range;
      const rngCap = state.gameMode === "A" ? (335 + Math.round(((t.upBonuses && t.upBonuses.rangeAdd) || 0) * 140)) : 520;
      t.effRange = Math.min(rngCap, baseRng * Math.min(1.55, 1 + rangeAdd));
      t.effCrit = Math.min(0.82, crit);
      t.effCritMult = critMult;
      t.effArmorBreak = armorBreak;
      t.effMagBreak = magBreak;
      t.effArmorPen = armorPen;
      t.effBlock = u.block || 1;
      t.canSeeStealth = canSee;
      t.adjLubuExec = execPct;
      t.shieldBonusMult = shieldBonusMult;
      t.wolongComboBoost = wolongComboBoost;
      t.rageGainMult = rageGainMult;
      t.burnBoost = burnBoost;
    }

    state.bondLinks = links;
    state.activeBonds = activeBadges;
    renderBondBar();
  }

  // =========================================================
  // 波次、利息、免費擂鼓與「耗鮮肉・犒賞三軍」
  // =========================================================
  function calcInterestPreview() {
    const maxCap = hasRelic("r_rich") ? 68 : ECON.maxInterestCap;
    const cap = state.leakedThisWave ? ECON.leakInterestCap : Math.min(maxCap, ECON.baseInterestCap + state.streak * ECON.streakCapStep);
    const rate = state.leakedThisWave ? ECON.leakInterestRate : ECON.baseInterestRate;
    return { gain: Math.min(cap, Math.floor(state.gold * rate)), cap };
  }

  function calcEarlyBonus() {
    if (state.gameMode === "B") return 0;
    if (state.phase !== "battle" || (!state.endlessMode && state.waveIdx >= state.stage.waves.length - 1) || state.spawnQueue.length > 4) return 0;
    const alive = state.enemies.filter(e => !e.dead).length;
    return alive > 0 ? Math.min(ECON.earlyMaxBonus, 20 + state.waveIdx * 3 + alive * 3) : 0;
  }

  function addLordMeat(amount) {
    if (amount <= 0) return;
    if (activeLordName && lordsMap[activeLordName]) {
      const _meatBoost = Math.round(amount * (1 + (getTechBonuses().meatMeritAdd || 0)));
      lordsMap[activeLordName].meat = Math.floor((lordsMap[activeLordName].meat || 0) + _meatBoost);
      state.meatEarnedRun += amount;
      persistLordsLocal();
    }
  }

  function settleWaveReward(wasEarly) {
    const { gain } = calcInterestPreview();
    let perfect = 0;
    if (!state.leakedThisWave) { state.streak++; perfect = ECON.perfectBonusBase + state.waveIdx * 2; }
    else state.streak = 0;
    let liubeiBonus = 0;
    for (const t of state.towers) { if (t.isSoldier) continue; if (hasEquipFx(t, "kill_gold")) liubeiBonus += 10; }
    const _stStealG = getTechBonuses().waveStealGold || 0;
    const total = gain + perfect + liubeiBonus + _stStealG;
    if (_stStealG > 0) addFloatText(400, 560, `🍗偷叼炸雞 +💰${_stStealG}!`, "#ffd466", 15, true);
    const waveMeat = state.gameMode === "A"
      ? (((state.waveIdx + 1) % 4 === 0) ? 1 : 0)
      : Math.round((1 + Math.floor(state.waveIdx / 4)) * (hasRelic("r_meat") ? 1.5 : 1.0));
    if (waveMeat > 0) addLordMeat(waveMeat);
    const waveMult = state.endlessMode ? 2 : 1;
    state.score += (state.waveIdx + 1) * 180 * waveMult + (perfect > 0 ? state.streak * 140 : 0);
    if (total > 0) state.gold += total;
    let repairTxt = "";
    for (const u of state.towers) { u.downTimer = 0; u.hp = u.maxHp; }
    if (state.gameMode === "B") {
      for (const u of state.towers) {
        u.respawnTimer = 0;
        u.hp = u.maxHp;
      }
      if (state.campHp < state.campMaxHp) {
        const rep = Math.round(state.campMaxHp * 0.12);
        state.campHp = Math.min(state.campMaxHp, state.campHp + rep);
        repairTxt = ` · 🚩整營+${rep}`;
      }
    }
    showToast(`${wasEarly ? "⚡提早" : "💰過波"} +💰${total}${waveMeat > 0 ? ` · +🍖${waveMeat}鮮肉` : ""}${repairTxt}`);
    playSfx("coin");
    state.leakedThisWave = false;
  }

  function launchWave(isEarly) {
    if (state.phase === "over") return;
    cancelActionModes();

    // ⚔️ v6.0 模式 B：角鬥場死鬥啟動（開局兵對兵 → 同步出敵將 → 58秒主魔王／持寶魔王壓境！）
    if (state.gameMode === "B") {
      if (state.phase !== "prep") return;
      const fighters = state.towers.filter(t => !t.isSidelineMonarch);
      if (fighters.length === 0) {
        showToast("請先點擊下方出兵按鈕派出先鋒部隊！");
        return;
      }
      state.waveSnapshot = makeSerializableRun();
      state.phase = "battle";
      state.arenaTime = 0;
      const _dbLvB = getTechBonuses().doorbellLv || 0;
      if (_dbLvB > 0) {
        for (const h of state.towers) if (!h.isSoldier) h.rage = Math.min(100, (h.rage || 0) + _dbLvB * 6);
        showToast(`🔔 門鈴一響全棟警報！全軍狂吠開局白嫖 +${_dbLvB * 6}% 無雙怒氣！`, "cardDrop");
      }
      state.arenaStep = 0;
      state.arenaReinforceCd = 2.0;
      state.arenaBossSpawned = false;
      state.arenaBossKilled = false;
      state.comboCount = 0; state.comboTimer = 0; state.comboPop = 0;
      // v7.1 開局直接湧出 24 隻妖獸大軍，滿場割草零冷場！
      // v7.7 開場 14 隻先鋒分三路迎戰，讓前排重盾・中排長槍・後排弓手紮實廝殺，不再開場一秒蒸發！
      // 🛡️ v9.0 階段 1 開場：敵我純肉盾小兵正面互砍！
      const openers = ["boar", "rat", "rat", "boar"];
      state.enemyTacticId = "front_clash"; state.enemyTacticName = "盾兵互砍";
      openers.forEach((ot, idx) => spawnEnemy(ot, { tactic: "front_clash", laneIdx: idx, hpMul: ot === "boar" ? 0.85 : 1.05 }));
      playSfx("wave");
      showToast("⚔️ 野戰開打！💰招兵升營・🔮戰魂招將升技，自由佈陣！", "cardDrop", true);
      updateHud();
      renderModeBBar();
      return;
    }

    if (isEarly) {
      const bonus = calcEarlyBonus();
      if (bonus <= 0) return;
      state.gold += bonus;
      state.score += bonus * 10;
      settleWaveReward(true);
      state.waveIdx++;
      showToast(`⚡ 提前第 ${state.waveIdx + 1} 波 +💰${bonus}`);
    } else {
      if (state.phase !== "prep") return;
      state.waveSnapshot = makeSerializableRun();
      for (const t of state.towers) { t.waveDmg = 0; t.fought = true; }
      state.leakedThisWave = false;
    }

    const waveDef = getWaveDef(state.waveIdx);
    if (!waveDef) return;
    const _dbLvA = getTechBonuses().doorbellLv || 0;
    if (_dbLvA > 0) {
      let barked = false;
      for (const h of state.towers) {
        if (!h.isSoldier) {
          h.rage = Math.min(canHeroUseUltA(h) ? 100 : 95, (h.rage || 0) + _dbLvA * 6);
          if (!barked) { addFloatText(h.x, h.y - 78, `🔔誰按門鈴! +${_dbLvA * 6}%怒`, "#ffe478", 13, true); barked = true; }
        }
      }
    }
    for (const g of waveDef.groups) {
      for (let i = 0; i < g.n; i++) state.spawnQueue.push({ type: g.t, delay: i === 0 ? 0.28 : g.iv });
    }
    if (state.upcomingRival && RIVALS[state.upcomingRival.id]) {
      const midIdx = Math.min(state.spawnQueue.length, Math.max(4, Math.floor(state.spawnQueue.length * 0.42)));
      state.spawnQueue.splice(midIdx, 0, { type: state.upcomingRival.id, delay: 0.9, isRival: true });
      state.upcomingRival = null;
    }
    // 💰 v8.6 每波開戰固定軍餉（第 2 波起每波開戰即發放，不再乾等小怪掉錢！）
    const stipArr = (ECON && ECON.waveStartGold) || [];
    const waveStipend = state.waveIdx < stipArr.length
      ? (stipArr[state.waveIdx] || 0)
      : (240 + (state.waveIdx - stipArr.length + 1) * 18);
    if (waveStipend > 0) {
      state.gold += waveStipend;
      showToast(`💰 第 ${state.waveIdx + 1} 波軍餉發放 +💰${waveStipend}！`, "", false);
    }
    handleWaveWeatherTransition(state.waveIdx);
    recalcBondsAndStats();
    state.phase = "battle";
    state.spawnTimer = 0.22;
    if (ART.ensureWaveEnemies) ART.ensureWaveEnemies(state.stage, state.waveIdx);
    playSfx("wave");
    updateHud();
    autoSave(true);
  }

  function spawnEnemy(type, opts) {
    opts = opts || {};
    const def = getEnemyDef(type);
    if (!def) return;
    if (ART.ensureSprites && def.sprite) ART.ensureSprites([def.sprite], false, 1);
    const isRival = !!RIVALS[type];
    const isTrashMob = (type === "rat" || type === "wolf" || type === "snake" || type === "cat" || type === "bat");
    const _bStepArr = [1.00, 1.18, 1.44, 1.80, 2.22, 2.70, 3.20];
    const _bAliveH = state.gameMode === "B" ? getAliveCombatHeroesB().length : 0;
    const _bHeroScaleHp = state.gameMode === "B" ? (1 + Math.max(0, _bAliveH - 1) * 0.18) : 1.0;
    const stepHpMul = (_bStepArr[Math.min(6, state.arenaStep || 0)] || 1.0) * _bHeroScaleHp;
    const _dynA = state.gameMode === "A" ? getModeADynamicScale(state.stage).mul : 1.0;
    const modeScale = state.gameMode === "B"
      ? (isTrashMob ? (1.36 * stepHpMul) : (isRival || def.boss ? (2.32 * _bHeroScaleHp) : (1.52 * stepHpMul)))
      : ((isTrashMob ? (state.waveIdx < 2 ? 1.02 : 1.24) : (isRival || def.boss ? (state.waveIdx < 5 ? 1.25 : 1.56) : (state.waveIdx < 2 ? 1.10 : 1.36))) * _dynA);
    // v9.4 雙模式硬核升壓曲線（補償 v9.3 裝備副詞條與本命專武強度！）
    // ⚖️ v9.7 模式 A 平滑階梯曲線：W1 舒適起手 → W2~W7 穩步加壓 → W10 新手試煉牆 → W11~W20 平順遞增不暴衝！
    const _w10Wall = (state.gameMode === "A" && state.waveIdx === 9) ? 1.16 : 1.0;
    const baseWavePow = (state.waveIdx < 2
      ? Math.pow(1.18, state.waveIdx)
      : (state.waveIdx < 10
        ? Math.pow(1.18, 1) * Math.pow(1.20, state.waveIdx - 1)
        : (state.waveIdx < 20
          ? Math.pow(1.18, 1) * Math.pow(1.20, 8) * Math.pow(1.105, state.waveIdx - 9)
          : Math.pow(1.18, 1) * Math.pow(1.20, 8) * Math.pow(1.105, 10) * Math.pow(1.22, state.waveIdx - 19)))) * _w10Wall;
    const waveScale = (isRival ? Math.pow(1.21, Math.max(0, state.waveIdx - 2)) : baseWavePow) * (state.stage.hpScale || 1.0) * modeScale;
    const endlessSpdMul = state.waveIdx >= 5 ? Math.min(1.42, 1 + (state.waveIdx - 4) * 0.022) : 1.0;
    const hpMul = opts.hpMul || 1.0;
    const heldEquipId = opts.heldEquipId || null;
    const heldMul = heldEquipId ? 1.25 : 1.0;
    const bDiffHp = state.gameMode === "B" ? (getActiveModeBDiff().hpMul || 1.0) : 1.0;
    const maxHp = Math.round(def.hp * waveScale * hpMul * heldMul * bDiffHp * (devCfg.hpMul || 1.0));
    const maxShield = def.shield ? Math.round(def.shield * waveScale * hpMul * heldMul) : 0;

    let sx, sy, siegeTargetX = 400;
    let laneX = 400, tacticRole = "center";
    if (state.gameMode === "B") {
      const tac = opts.tactic || state.enemyTacticId || "three_way";
      const laneIdx = typeof opts.laneIdx === "number" ? opts.laneIdx : Math.floor(Math.random() * 3);
      if (tac === "pincer") {
        const goLeft = (laneIdx % 2 === 0);
        laneX = goLeft ? (115 + Math.random() * 115) : (545 + Math.random() * 115);
        tacticRole = goLeft ? "flankLeft" : "flankRight";
      } else if (tac === "wedge") {
        const isHeavy = (type === "boar" || type === "turtle" || isRival || def.boss);
        if (isHeavy) { laneX = 335 + Math.random() * 130; tacticRole = "centerRam"; }
        else { const goL = Math.random() < 0.5; laneX = goL ? (160 + Math.random() * 140) : (480 + Math.random() * 140); tacticRole = goL ? "flankLeft" : "flankRight"; }
      } else if (tac === "dive_backline") {
        const goLeft = (laneIdx % 2 === 0);
        laneX = goLeft ? (96 + Math.random() * 75) : (590 + Math.random() * 75);
        tacticRole = "backlineDiver";
      } else {
        // three_way: 左中右三路清楚分流！
        const lanes = [148, 395, 608];
        laneX = lanes[laneIdx % 3] + (Math.random() - 0.5) * 85;
        tacticRole = laneIdx % 3 === 1 ? "centerRam" : (laneIdx % 3 === 0 ? "flankLeft" : "flankRight");
      }
      sx = Math.max(MODE_B_FIELD.minX + 24, Math.min(MODE_B_FIELD.maxX - 24, laneX));
      sy = MODE_B_FIELD.enemySpawnY + Math.random() * 42;
      siegeTargetX = sx;
    } else {
      const allP = (state.stage.paths && state.stage.paths.length) ? state.stage.paths : [state.stage.path];
      var chosenPathIdx = (state.spawnPathCursor++) % allP.length;
      const p0 = allP[chosenPathIdx][0];
      sx = p0.x; sy = p0.y;
    }

    const _newEnemy = {
      id: state.nextEntityId++,
      type, isRival, isArenaBoss: !!opts.isArenaBoss, heldEquipId, bossAtkCount: 0, laneX, tacticRole, flankArcher: (tacticRole === 'backlineDiver') || ((type === 'wolf' || type === 'cat' || type === 'bat' || type === 'rival_lumeng' || type === 'rival_zhangliao') && Math.random() < 0.52),
      rivalAtkCd: 1.0, siegeTargetX, attackingCamp: false, atkCd: 0.6, x: sx, y: sy, wp: 1, pathIdx: (typeof chosenPathIdx === "number" ? chosenPathIdx : 0), laneOffX: state.gameMode === "A" ? ((Math.random() - 0.5) * 18) : 0, laneOffY: state.gameMode === "A" ? ((Math.random() - 0.5) * 12) : 0, facing: 1,
      hp: maxHp, maxHp, shield: maxShield, maxShield,
      speed: def.speed * (state.gameMode === "B" ? 0.64 : 0.90) * endlessSpdMul,
      armor: def.armor || 0, magRes: def.magRes || 0,
      armorBrokenTimer: 0, armorBreakVal: 0,
      magBrokenTimer: 0, magBreakVal: 0,
      shockTimer: 0, shockSource: null, shockProcCd: 0, stunBonusVuln: 0,
      stealth: !!def.stealth, revealed: false, revealTimer: 0,
      healer: !!def.healer, healCd: 2.2,
      slowTimer: 0, slowFactor: 0,
      stunTimer: 0, stunImmune: 0, pendingImmune: 0, antiHealTimer: 0, antiHealPct: 0,
      vulnTimer: 0, vulnMult: 1, bleedTimer: 0, bleedDps: 0,
      burnTimer: 0, burnDps: 0, burnSource: null, burnTick: 0,
      curseTimer: 0, curseDps: 0, curseSource: null, curseTick: 0,
      spawnInvuln: state.gameMode === "B" ? 0.45 : 1.15,
      blockedById: null,
      hitFlash: 0, onSlip: false, enraged: false, hasteTimer: 0,
      progress: 0, dead: false
    };
    state.enemies.push(_newEnemy);
    if (state.gameMode === "B" && (isRival || def.boss || opts.isArenaBoss)) {
      // ⚔️ v9.6.4 敵將登場瞬間：立刻解除我方武將的小怪鎖定、全體主動迎戰敵將，且敵軍吹響反撲號角拉動士氣！
      const combatHs = getAliveCombatHeroesB();
      combatHs.forEach(h => { h.lockedEnemyId = _newEnemy.id; });
      if (combatHs.length > 0) {
        const leadH = combatHs[0];
        addFloatText(leadH.x, leadH.y - 76, "⚔️ 迎戰敵將!", "#ffe66d", 15, true);
      }
      shiftMoraleB(opts.isArenaBoss ? -16 : -10, "rival_arrive");
      offerDuelChallenge(_newEnemy);
    }
    /* v7.7 親衛慌亂改為王/宿敵逼近 260px 內時觸發 12 秒長效慌亂！ */
    if (heldEquipId && getEquipDef(heldEquipId)) {
      const eqT = getEquipDef(heldEquipId);
      showBossAlert(`🌟 持寶魔王【${def.name}】手持 ${eqT.icon}${eqT.name}（擊殺必掉！）`);
      playSfx("combo");
    } else if (isRival) {
      if (state.gameMode === "A" && activeLordName && lordsMap[activeLordName]) {
        const lSeen = lordsMap[activeLordName];
        ensureLordEquipData(lSeen);
        if (type !== "rival_lubu" && type !== "rival_demon_guanyu" && !lSeen.seenRivalsA.includes(type)) {
          lSeen.seenRivalsA.push(type);
          persistLordsLocal();
        }
      }
      showBossAlert(`⚔️宿敵踢館・${def.name}（會攻擊我軍！）`); playSfx("combo");
    }
    else if (def.boss) showBossAlert(def.name);
    return _newEnemy;
  }

  function hasTactic(id) { return state.tactics.includes(id); }

  function triggerLeftTacticBtn() {
    if (state.phase === "over") return;
    if (state.gameMode === "B") {
      if (state.phase !== "battle" || state.chargeOrderCd > 0) return;
      if (!consumeTigerTally(1)) return;
      state.chargeOrderCd = (ECON && ECON.tacticAntiSpamCd) || 5.0;
      state.chargeOrderTimer = (ECON && ECON.spearBreakDur) || 5.5;
      addRing(400, 600, 300, "#ff6838", 5);
      addFloatText(400, 540, "⚔️ 兵法：長槍突圍・直切敵後！", "#ffe066", 19, true);
      playSfx("wave");
      for (const s of state.towers) {
        if (s.isSoldier && s.heroId === "soldier_spear" && !(s.respawnTimer > 0)) {
          s.panicTimer = 0;
          s.lockedEnemyId = null;
          addRing(s.x, s.y - 16, 62, "#ff7840", 3.2);
        }
      }
      if (state.enemyTacticActive === "shield" && !state.enemyTacticCountered) {
        state.enemyTacticCountered = true;
        state.enemyTacticActive = null; state.enemyTacticTimer = 0;
        refundTigerTally(0.5, "⚔️ 完美反制敵軍盾牆！破陣切後＋回 0.5 虎符・士氣+8！");
      } else {
        showToast("⚔️ 【長槍突圍】5.5s 穿陣霸體，繞過前排專斬敵方弓手與奶媽！", "", true);
      }
      updateHud(); renderModeBBar();
      return;
    }
    // 🚩 v8.6 模式 A 左鈕：直接開啟「全軍陣法」介面（變陣＋升級）
    openFormationModal();
  }

  function triggerRightTacticBtn() {
    if (state.phase === "over") return;
    if (state.gameMode === "B") {
      if (state.phase !== "battle" || state.volleyOrderCd > 0) return;
      const archers = state.towers.filter(u => !u.isSidelineMonarch && !(u.respawnTimer > 0) && ((getUnitDef(u.heroId) || {}).row === "back"));
      if (!archers.length) {
        showToast("🏹 場上目前沒有弓兵或遠程武將！", "", true);
        return;
      }
      if (!consumeTigerTally(1)) return;
      state.volleyOrderCd = (ECON && ECON.tacticAntiSpamCd) || 5.0;
      state.sniperVolleyTimer = (ECON && ECON.sniperVolleyDur) || 4.8;
      state.volleyOrderTimer = state.sniperVolleyTimer;
      fireArcherVolleyWave(1);
      addRing(400, 760, 260, "#66e0ff", 4.5);
      addFloatText(400, 620, "🏹 兵法：弓兵齊射・士氣狙擊！", "#8ceeff", 19, true);
      playSfx("arrow");
      if (state.enemyTacticActive === "charge" && !state.enemyTacticCountered) {
        state.enemyTacticCountered = true;
        for (const e of state.enemies) {
          if (!e.dead && e.spawnInvuln <= 0) {
            e.slowTimer = Math.max(e.slowTimer || 0, 3.2);
            e.slowFactor = Math.max(e.slowFactor || 0, 0.48);
          }
        }
        refundTigerTally(0.5, "🏹 完美狙殺敵軍突圍！全敵緩速＋回 0.5 虎符・士氣+8！");
      } else {
        showToast("🏹 【弓兵齊射】4.8s 破甲狙擊殘血與敵將，期間擊殺雙倍飆士氣！", "", true);
      }
      updateHud(); renderModeBBar();
      return;
    }
    // ⚔️ v8.6 模式 A 中鈕：帥位狀態／一鍵擴編帥位
    const depA = getModeADeployedCount();
    const capA = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
    const maxCap = ECON.maxModeASlots || 7;
    if (depA < capA) {
      showToast(`✨ 尚有 ${capA - depA} 位空額！請點選地圖上任一綠色「+」玉石台派將`, "", true);
      return;
    }
    if (capA >= maxCap) {
      showToast(`👑 已達最高 ${maxCap} 位武將上限！點武將可移防或升級技能樹`, "", true);
      return;
    }
    // 找出第一個空石座開啟防誤觸擴編小卡（省去四處找鎖點！）
    // ⚡ v10.0.1 擴編帥位只解鎖名額、點亮全圖綠色「+」，絕不自動打開第一格點將台！
    if (tryUnlockPad(-1)) {
      closePadQuickCard();
      closeDrawer(true);
    }
  }

  function getAutoFormationLv() {
    if (state.gameMode === "B") return 1;
    const w = (state.waveIdx || 0) + 1;
    return Math.min(5, 1 + Math.floor((w - 1) / 3));
  }

  function openFormationModal() {
    setModalChoiceLock(false);
    const curF = FORMATIONS[state.formationId] || FORMATIONS.f_arrow;
    state.formationLv = getAutoFormationLv();
    const lv = state.formationLv;
    modalTitle.textContent = `🚩 全軍陣法（目前：${curF.icon}${curF.name} Lv.${lv}/5）`;
    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;margin-bottom:9px">
        變換陣型完全免費！陣法等級隨波次自動提升（每 3 波自動 +1 階），<b>💰 銅錢請專注用來召將與升級武將技能樹！</b>
      </div>
      <div class="relicPickList">
        ${Object.values(FORMATIONS).map(f => {
          const active = f.id === state.formationId;
          const bonusTxt = f.id === "f_arrow"
            ? `全軍攻 +${Math.round(f.atkPerLv * lv * 100)}% · 破甲 +${Math.round(f.penPerLv * lv * 100)}%`
            : f.id === "f_wing"
            ? `全軍攻速 +${Math.round(f.spdPerLv * lv * 100)}% · 射程 +${Math.round(f.rngPerLv * lv * 100)}%`
            : `全場敵緩速 ${Math.round(f.slowPerLv * lv * 100)}% · 受全軍傷 +${Math.round(f.vulnPerLv * lv * 100)}%`;
          return `
            <button class="relicChoiceCard" style="${active ? "border-color:#26785b;background:linear-gradient(135deg,#e9fbf2,#d0f2e1)" : ""}" data-pick-form="${f.id}">
              <div class="relicIco">${f.icon}</div>
              <div class="relicMeta">
                <b>${f.name} ${active ? "✅ 使用中" : "（免費變陣）"}</b>
                <span>${bonusTxt}</span>
              </div>
            </button>
          `;
        }).join("")}
      </div>
    `;
    modalBody.querySelectorAll("[data-pick-form]").forEach(btn => {
      btn.onclick = () => {
        state.formationId = btn.dataset.pickForm;
        state.formationLv = getAutoFormationLv();
        recalcBondsAndStats(); playSfx("move");
        showToast(`🚩 免費變陣為【${FORMATIONS[state.formationId].name} Lv.${state.formationLv}】！`, "", true);
        updateHud(); openFormationModal();
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  function setModalChoiceLock(locked) {
    state.modalLockedChoice = !!locked;
    const btnC = document.getElementById("btnCloseModal");
    if (btnC) {
      if (locked) {
        btnC.textContent = "👀 看戰場";
        btnC.classList.add("peekBtn");
        btnC.title = "暫時收起以查看戰場（獎勵不會消失！）";
      } else {
        btnC.textContent = "✕";
        btnC.classList.remove("peekBtn");
        btnC.title = "關閉";
      }
    }
  }

  function renderPendingChoiceModal(entry) {
    if (!entry) return;
    if (entry.kind === "tactic") {
      const picks = (entry.choiceIds || []).map(id => TACTIC_CARDS.find(x => x.id === id)).filter(Boolean);
      if (!picks.length) {
        state.pendingChoiceQueue = state.pendingChoiceQueue.filter(x => x !== entry);
        updateHud(); return;
      }
      setModalChoiceLock(true);
      modalTitle.textContent = `🎲 第 ${entry.waveNum} 波・流派戰術令 3 選 1`;
      modalBody.innerHTML = `
        <div class="stageFeat choiceHintBar">挑一張本局專屬流派（點「👀看戰場」可暫收，獎勵絕不消失！）</div>
        <div class="relicPickList">
          ${picks.map(c => `
            <button class="relicChoiceCard" data-pick-tc="${c.id}">
              <div class="relicIco">${c.icon}</div>
              <div class="relicMeta"><b>${c.name}</b><span>${c.stat}</span></div>
            </button>
          `).join("")}
        </div>
      `;
      modalBody.querySelectorAll("[data-pick-tc]").forEach(btn => {
        btn.onclick = () => {
          const cid = btn.dataset.pickTc;
          const c = TACTIC_CARDS.find(x => x.id === cid);
          if (!c) return;
          if (!state.tactics.includes(cid)) state.tactics.push(cid);
          state.pendingChoiceQueue = state.pendingChoiceQueue.filter(x => x !== entry);
          setModalChoiceLock(false);
          recalcBondsAndStats(); playSfx("meat");
          modalOverlay.classList.add("hidden");
          showToast(`🎲 啟用流派【${c.name}】！`, "cardDrop", true);
          updateHud(); autoSave();
          if (state.pendingChoiceQueue.length > 0) setTimeout(() => openNextPendingChoice(), 140);
        };
      });
      modalOverlay.classList.remove("hidden");
      return;
    }

    if (entry.kind === "rescue") {
      const picks = (RESCUE_KITS || []);
      const curCnt = (state.rescueKits || []).length;
      setModalChoiceLock(true);
      modalTitle.textContent = `🎒 第 ${entry.waveNum} 波・主動救場錦囊 3 選 1`;
      modalBody.innerHTML = `
        <div class="stageFeat choiceHintBar">${curCnt >= 2
          ? "錦囊袋已滿（2/2）！選擇新錦囊將替換最早一顆，或直接換成 💰60 軍餉"
          : "挑一顆緊急救場錦囊（點右側按鈕立即施放救回關卡，最多帶 2 顆！）"}</div>
        <div class="relicPickList">
          ${picks.map(k => `
            <button class="relicChoiceCard" data-pick-kit="${k.id}">
              <div class="relicIco">${renderUiIconImg(k.img, k.icon, "kitModalImg")}</div>
              <div class="relicMeta"><b>${k.name}</b><span>${k.stat}</span></div>
            </button>
          `).join("")}
          ${curCnt >= 2 ? `<button class="relicChoiceCard" data-pick-kit="gold60"><div class="relicIco">💰</div><div class="relicMeta"><b>折換軍餉 +💰60</b><span>保留現有 2 顆錦囊並立獲 60 銅錢</span></div></button>` : ""}
        </div>
      `;
      modalBody.querySelectorAll("[data-pick-kit]").forEach(btn => {
        btn.onclick = () => {
          const kid = btn.dataset.pickKit;
          if (kid === "gold60") {
            state.gold += 60;
            showToast("💰 錦囊折換軍餉 +💰60！", "cardDrop", true);
          } else {
            if (!Array.isArray(state.rescueKits)) state.rescueKits = [];
            if (state.rescueKits.length >= 2) state.rescueKits.shift();
            state.rescueKits.push(kid);
            const kObj = picks.find(x => x.id === kid);
            showToast(`🎒 獲得救場錦囊【${kObj ? kObj.name : ""}】！危急時點右側按鈕立即施放！`, "cardDrop", true);
          }
          state.pendingChoiceQueue = state.pendingChoiceQueue.filter(x => x !== entry);
          setModalChoiceLock(false);
          playSfx("meat");
          modalOverlay.classList.add("hidden");
          renderRescueKitBar();
          updateHud(); autoSave(true);
          if (state.pendingChoiceQueue.length > 0) setTimeout(() => openNextPendingChoice(), 140);
        };
      });
      modalOverlay.classList.remove("hidden");
      return;
    }

    if (entry.kind === "relic") {
      const picks = (entry.choiceIds || []).map(id => RELICS.find(x => x.id === id)).filter(Boolean);
      if (!picks.length) {
        state.pendingChoiceQueue = state.pendingChoiceQueue.filter(x => x !== entry);
        updateHud(); return;
      }
      setModalChoiceLock(true);
      modalTitle.textContent = `🎴 第 ${entry.waveNum} 波破王・主公錦囊 3 選 1`;
      modalBody.innerHTML = `
        <div class="stageFeat choiceHintBar">挑選一項主公錦囊（點「👀看戰場」可暫收，絕不會按錯消失！）</div>
        <div class="relicPickList">
          ${picks.map(r => `
            <button class="relicChoiceCard" data-rid="${r.id}">
              <div class="relicIco">${r.icon}</div>
              <div class="relicMeta"><b>${r.name}</b><span>${r.stat}</span></div>
            </button>
          `).join("")}
        </div>
      `;
      modalBody.querySelectorAll("[data-rid]").forEach(btn => {
        btn.onclick = () => {
          const rid = btn.dataset.rid;
          const r = RELICS.find(x => x.id === rid);
          if (!r) return;
          if (!state.relics.includes(rid)) state.relics.push(rid);
          if (rid === "r_rich") state.gold += 95;
          state.pendingChoiceQueue = state.pendingChoiceQueue.filter(x => x !== entry);
          setModalChoiceLock(false);
          recalcBondsAndStats(); playSfx("meat");
          modalOverlay.classList.add("hidden");
          showToast(`🎴 獲得錦囊【${r.name}】！`, "cardDrop", true);
          updateHud(); autoSave(true);
          if (state.pendingChoiceQueue.length > 0) setTimeout(() => openNextPendingChoice(), 140);
        };
      });
      modalOverlay.classList.remove("hidden");
    }
  }

  function openNextPendingChoice() {
    if (!state.pendingChoiceQueue || !state.pendingChoiceQueue.length) return;
    renderPendingChoiceModal(state.pendingChoiceQueue[0]);
  }

  function openTacticChoiceModal(clearedWaveNum) {
    if (state && state._simHeadless) {
      const pool = Object.values(TACTIC_CARDS || {}).filter(c => !(state.tactics || []).includes(c.id));
      if (pool.length) { state.tactics.push(pool[0].id); recalcBondsAndStats(); }
      return;
    }
    const pool = TACTIC_CARDS.filter(c => !state.tactics.includes(c.id));
    if (!pool.length) return;
    const picked = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    const entry = { kind: "tactic", waveNum: clearedWaveNum, choiceIds: picked.map(x => x.id) };
    state.pendingChoiceQueue.push(entry);
    updateHud(); autoSave();
    if (modalOverlay.classList.contains("hidden")) renderPendingChoiceModal(entry);
  }

  // 🛡️ v7.9 模式 B 第三戰法：盾兵固守（可切換「鐵壁盾牆」姿態！開啟：正面減傷82%・阻擋+4・格擋敵遠程彈｜代價：移速歸0・攻速40%）
  function triggerGuardOrderB() {
    if (state.phase !== "battle" || state.guardOrderCd > 0) return;
    if (!consumeTigerTally(1)) return;
    state.guardOrderCd = (ECON && ECON.tacticAntiSpamCd) || 5.0;
    state.shieldWallTimer = (ECON && ECON.shieldWallDur) || 6.5;
    state.shieldWallOn = true;
    recalcBondsAndStats();
    playSfx("build");
    addRing(400, 700, 310, "#7df2b8", 5);
    addFloatText(400, 600, "🛡️ 兵法：銅牆鐵壁・盾兵歸位排站！", "#8effca", 19, true);

    const shields = state.towers.filter(u => u.isSoldier && u.heroId === "soldier_shield" && !(u.respawnTimer > 0));
    shields.forEach(s => { s.panicTimer = 0; });
    for (const e of state.enemies) {
      if (e.dead || e.spawnInvuln > 0) continue;
      if (shields.some(s => Math.hypot(s.x - e.x, s.y - e.y) < 125)) {
        knockbackEnemy(e, 48);
        e.slowTimer = Math.max(e.slowTimer, 1.5); e.slowFactor = Math.max(e.slowFactor, 0.35);
      }
    }
    if (state.enemyTacticActive === "volley" && !state.enemyTacticCountered) {
      state.enemyTacticCountered = true;
      refundTigerTally(0.5, "🛡️ 銅牆鐵壁擋下敵軍箭雨！反制回 0.5 虎符・士氣+8！");
    } else {
      showToast("🛡️ 【銅牆鐵壁】6.5s 盾兵歸位一字排站（82%減傷＋硬扛敵將無雙保護後方！）", "", true);
    }
    updateHud(); renderModeBBar();
  }
  // 🏹 v7.9 弓兵齊射：蓄力 0.75s 後發射單波覆蓋箭雨（共 3 波，對空＋碎盾 2.0x！）
  function fireArcherVolleyWave(waveNum) {
    const archers = state.towers.filter(u => !u.isSidelineMonarch && !(u.respawnTimer > 0) && ((getUnitDef(u.heroId) || {}).row === "back"));
    const cands = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0 && !(state.duel && state.duel.phase === "active" && state.duel.enemyId === e.id));
    if (!archers.length || !cands.length) return;

    // 優先瞄準飛兵、後排奶媽或最密集敵群！
    let bestTgt = cands[0], bestScore = -1e9;
    for (const e of cands) {
      const ed = getEnemyDef(e.type) || {};
      let sc = 0;
      if (ed.flying) sc += 55;
      if (ed.healer) sc += 48;
      for (const o of cands) {
        if (Math.hypot(o.x - e.x, o.y - e.y) <= 145) sc += 12;
      }
      if (sc > bestScore) { bestScore = sc; bestTgt = e; }
    }

    const tx = bestTgt.x, ty = bestTgt.y;
    const rad = 155;
    const leadArcher = archers[0];
    const totalPower = archers.reduce((sum, a) => sum + (a.effDmg || 28) * (a.isSoldier ? 1.15 : 0.95), 0);
    const waveDmg = Math.max(48, totalPower * 0.52);

    state.skillFx.push({ kind: "arrowRain", x: tx, y: ty - 14, radius: rad, life: 0.42, maxLife: 0.42 });
    addRing(tx, ty, rad, "#66e0ff", 3.5);
    const volleyCount = Math.min(8, Math.max(4, archers.length));
    for (let k = 0; k < volleyCount; k++) {
      const a = archers[k % archers.length];
      const ox = (Math.random() - 0.5) * 90, oy = (Math.random() - 0.5) * 70;
      state.beams.push({ x1: a.x, y1: a.y - 34, x2: tx + ox, y2: ty + oy - 16, color: "#8ceeff", width: 3.0, jagged: false, life: 0.24, maxLife: 0.24 });
    }
    for (const e of cands) {
      if (Math.hypot(e.x - tx, e.y - ty) <= rad) {
        const ed = getEnemyDef(e.type) || {};
        const airMul = ed.flying ? 2.0 : 1.0;
        const shMul = (e.shield > 0) ? 2.0 : 1.0;
        if (e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 4.0); }
        damageEnemy(e, waveDmg * airMul * shMul, "phys", leadArcher, true, { silent: true, shredShield: true });
      }
    }
    playSfx("crit");
    addFloatText(tx, ty - 72, `🏹 齊射第 ${waveNum}/3 波!`, "#8ceeff", 16, true); playSfx("arrow");
  }

  // =========================================================
  // ⚔️🔥 v7.9 模式 B：武將單挑（1v1 黃金決鬥圈）＋ 有條件圍毆系統
  // =========================================================
  function getActiveDuelHeroIds() {
    if (!state.duel || state.duel.phase !== "active") return [];
    return [state.duel.heroId, ...(state.duel.gankHeroIds || [])];
  }

  function isUnitInActiveDuel(unit) {
    if (!unit || !state.duel || state.duel.phase !== "active") return false;
    return unit.id === state.duel.heroId || (state.duel.gankHeroIds || []).includes(unit.id);
  }

  function pickBestDuelHeroB() {
    const heroes = state.towers.filter(t => !t.isSoldier && !t.isSidelineMonarch && !(t.respawnTimer > 0) && !(t.downTimer > 0));
    if (!heroes.length) return null;
    return [...heroes].sort((a, b) => {
      const ra = (HEROES[a.heroId] || {}).row;
      const rb = (HEROES[b.heroId] || {}).row;
      const pA = ra === "front" ? 3 : (ra === "mid" ? 2 : 1);
      const pB = rb === "front" ? 3 : (rb === "mid" ? 2 : 1);
      if (pB !== pA) return pB - pA;
      return (b.effDmg + b.maxHp * 0.15) - (a.effDmg + a.maxHp * 0.15);
    })[0];
  }

  function offerDuelChallenge(enemy) {
    if (state.gameMode !== "B" || state.phase !== "battle" || !enemy || enemy.dead) return;
    if (state.duel || enemy.isArenaBoss) return;
    // ⚔️ v9.6 單挑大幅降頻：每場最多 1 次且僅 20% 機率觸發，不打斷大軍圍毆節奏！
    if ((state.arenaStep || 0) < 3 || (state.duelsOfferedB || 0) >= 1 || Math.random() >= 0.08) return;
    state.duelsOfferedB = (state.duelsOfferedB || 0) + 1;
    const hero = pickBestDuelHeroB();
    if (!hero) return;
    state.duel = {
      phase: "pending",
      enemyId: enemy.id,
      heroId: hero.id,
      timer: 10.0,
      x: 400,
      y: 615,
      radius: 108,
      gankHeroIds: [],
      gankUnlocked: false,
      enemyGank: false,
      elapsed: 0
    };
    state.duelBannerSig = "";
    renderDuelBanner();
  }

  function acceptDuelChallenge() {
    const duel = state.duel;
    if (!duel || duel.phase !== "pending") return;
    const enemy = state.enemies.find(e => !e.dead && e.id === duel.enemyId);
    let hero = state.towers.find(t => !t.isSoldier && !t.isSidelineMonarch && t.id === duel.heroId);
    if (!hero) hero = pickBestDuelHeroB();
    if (!enemy || !hero) { skipDuelChallenge(); return; }

    duel.phase = "active";
    duel.heroId = hero.id;
    duel.x = Math.max(MODE_B_FIELD.minX + 125, Math.min(MODE_B_FIELD.maxX - 125, 400));
    duel.y = Math.max(MODE_B_FIELD.minY + 135, Math.min(MODE_B_FIELD.maxY - 155, 615));
    duel.radius = 108;
    duel.gankHeroIds = [];
    duel.gankUnlocked = false;
    duel.enemyGank = false;
    duel.elapsed = 0;

    // 雙方直接拉進黃金決鬥圈兩側對峙
    hero.x = duel.x; hero.y = duel.y + 46; hero.lockedEnemyId = enemy.id;
    enemy.x = duel.x; enemy.y = duel.y - 46; enemy.spawnInvuln = 0;
    addRing(duel.x, duel.y, duel.radius, "#ffe066", 5);
    playSfx("wave");

    const hName = (HEROES[hero.heroId] || {}).name || "主將";
    const eName = (getEnemyDef(enemy.type) || {}).name || "敵將";
    addFloatText(duel.x, duel.y - 84, `⚔️ ${hName} VS ${eName}！`, "#ffe066", 19, true);
    showToast(`⚔️ 【武將單挑】${hName} 迎戰 ${eName}！圈內攻速+25%・集怒+35%，打穿兵線可破圈圍毆！`, "cardDrop", true);
    state.duelBannerSig = "";
    renderDuelBanner();
  }

  function skipDuelChallenge() {
    state.duel = null;
    state.duelBannerSig = "";
    document.body.classList.remove("duelOpen");
    const el = document.getElementById("duelBanner");
    if (el) el.classList.add("hidden");
  }

  function triggerBrotherGank(reasonText) {
    const duel = state.duel;
    if (!duel || duel.phase !== "active" || duel.gankUnlocked) return;
    const others = state.towers.filter(t => !t.isSoldier && !t.isSidelineMonarch && !(t.respawnTimer > 0) && t.id !== duel.heroId);
    if (!others.length) return;
    duel.gankUnlocked = true;
    const primaryHero = state.towers.find(t => t.id === duel.heroId);
    const primId = primaryHero ? primaryHero.heroId : "";
    const swornIds = (primId === "guanyu" || primId === "zhangfei" || primId === "liubei")
      ? ["guanyu", "zhangfei", "zhaoyun", "machao"]
      : ["dianwei", "xuchu", "xiahoudun", "zhouyu", "luxun", "lumeng", "lubu"];
    const sorted = [...others].sort((a, b) => {
      const sa = swornIds.includes(a.heroId) ? 1 : 0;
      const sb = swornIds.includes(b.heroId) ? 1 : 0;
      if (sb !== sa) return sb - sa;
      return (b.effDmg || 0) - (a.effDmg || 0);
    });
    const picked = sorted.slice(0, 2);
    duel.gankHeroIds = picked.map(x => x.id);
    picked.forEach((b, idx) => {
      b.lockedEnemyId = duel.enemyId;
      b.x = duel.x + (idx === 0 ? -56 : 56);
      b.y = duel.y + 24;
      addRing(b.x, b.y, 64, "#ffe066", 4);
    });
    playSfx("ult");
    const names = picked.map(x => (HEROES[x.heroId] || {}).name || "友將").join("、");
    addFloatText(duel.x, duel.y - 96, `🔥 ${names} 破圈圍毆！`, "#ffe066", 19, true);
    showToast(`🔥 ${reasonText || "兄弟破圈圍毆！"}（${names} 衝入決鬥圈合擊！）`, "cardDrop", true);
    state.duelBannerSig = "";
    renderDuelBanner();
  }

  function resolveDuelVictory(enemy) {
    const duel = state.duel;
    state.duel = null;
    state.duelBannerSig = "";
    document.body.classList.remove("duelOpen");
    const el = document.getElementById("duelBanner");
    if (el) el.classList.add("hidden");

    const cx = duel ? duel.x : (enemy ? enemy.x : 400);
    const cy = duel ? duel.y : (enemy ? enemy.y : 600);
    state.gold += 40;
    state.goldEarnedB += 40;
    state.might += 18;
    addRing(cx, cy, 260, "#ffe066", 5.5);
    playSfx("ult");

    // 敵軍全體士氣崩潰：7 秒易傷 +35%、緩速 35%、全體暈眩 1.2 秒！
    for (const oe of state.enemies) {
      if (oe.dead || oe.spawnInvuln > 0) continue;
      oe.vulnTimer = Math.max(oe.vulnTimer || 0, 7.0);
      oe.vulnMult = Math.max(oe.vulnMult || 1, 1.35);
      oe.slowTimer = Math.max(oe.slowTimer || 0, 7.0);
      oe.slowFactor = Math.max(oe.slowFactor || 0, 0.35);
      applyStun(oe, 1.2);
    }
    addFloatText(cx, cy - 86, "🏆 單挑斬將！敵全軍崩潰 (+💰40 +18魂)", "#ffe066", 18, true);
    showToast("🏆 【單挑大勝】敵軍全體士氣崩潰 7 秒（易傷+35%・緩速・暈眩）＋賞 💰40、18 戰魂！", "cardDrop", true);
    updateHud();
    renderModeBBar();
  }

  function resolveDuelDefeat() {
    const duel = state.duel;
    state.duel = null;
    state.duelBannerSig = "";
    document.body.classList.remove("duelOpen");
    const el = document.getElementById("duelBanner");
    if (el) el.classList.add("hidden");

    state.enemyFrenzyTimer = 4.0;
    const cx = duel ? duel.x : 400, cy = duel ? duel.y : 600;
    addRing(cx, cy, 220, "#ff4d5a", 4.5);
    playSfx("panic");
    addFloatText(cx, cy - 80, "💀 單挑落敗！敵軍狂暴 4 秒！", "#ff6677", 18, true);
    showToast("💀 單挑落敗！敵軍士氣大振狂暴 4 秒（移速＋攻速激增）！", "", true);
  }

  function renderDuelBanner() {
    const el = document.getElementById("duelBanner");
    if (!el) return;
    const duel = state.duel;
    if (state.gameMode !== "B" || !duel || state.inTitle || state.phase !== "battle") {
      document.body.classList.remove("duelOpen");
      if (!el.classList.contains("hidden")) el.classList.add("hidden");
      state.duelBannerSig = "";
      return;
    }
    const enemy = state.enemies.find(e => !e.dead && e.id === duel.enemyId);
    const hero = state.towers.find(t => !t.isSoldier && !t.isSidelineMonarch && t.id === duel.heroId);
    if (!enemy || !hero) {
      el.classList.add("hidden");
      state.duelBannerSig = "";
      return;
    }
    const hName = (HEROES[hero.heroId] || {}).name || "主將";
    const eName = (getEnemyDef(enemy.type) || {}).name || "敵將";

    if (duel.phase === "pending") {
      const sec = Math.max(1, Math.ceil(duel.timer || 0));
      const sig = `P_${duel.enemyId}_${duel.heroId}_${sec}`;
      if (state.duelBannerSig === sig) return;
      state.duelBannerSig = sig;
      document.body.classList.add("duelOpen");
      el.className = "duelBanner";
      el.innerHTML = `
        <div class="duelInfo">
          <div class="duelTitle">⚔️ ${eName} 陣前叫陣！</div>
          <div class="duelSub">派【${hName}】單挑（勝賞 💰40＋敵全軍崩潰 · ${sec}s）</div>
        </div>
        <div class="duelBtns">
          <button id="btnDuelAccept" type="button" class="duelBtn accept">⚔️ 應戰單挑</button>
          <button id="btnDuelSkip" type="button" class="duelBtn skip">✕ 略過</button>
        </div>
      `;
      document.getElementById("btnDuelAccept").onclick = () => { unlockAudio(); acceptDuelChallenge(); };
      document.getElementById("btnDuelSkip").onclick = () => skipDuelChallenge();
      return;
    }

    const otherHeroes = state.towers.filter(t => !t.isSoldier && !t.isSidelineMonarch && !(t.respawnTimer > 0) && t.id !== duel.heroId);
    const isToughBoss = ["rival_lubu", "boss_dragon", "boss_tiger"].includes(enemy.type);
    const canManualGank = !duel.gankUnlocked && otherHeroes.length > 0 && ((hero.hp / Math.max(1, hero.maxHp) <= 0.48) || isToughBoss);
    const outsideEnemies = state.enemies.filter(e => !e.dead && e.id !== duel.enemyId).length;
    const hPct = Math.max(0, Math.round((hero.hp / Math.max(1, hero.maxHp)) * 100));
    const ePct = Math.max(0, Math.round((enemy.hp / Math.max(1, enemy.maxHp)) * 100));
    const sig = `A_${duel.enemyId}_${hPct}_${ePct}_${duel.gankUnlocked ? 1 : 0}_${duel.enemyGank ? 1 : 0}_${canManualGank ? 1 : 0}_${outsideEnemies <= 4 ? 1 : 0}`;
    if (state.duelBannerSig === sig) return;
    state.duelBannerSig = sig;

    document.body.classList.add("duelOpen");
    el.className = "duelBanner activeDuel" + (duel.gankUnlocked ? " gankActive" : "");
    const statusSub = duel.gankUnlocked
      ? `🔥 兄弟已破圈合擊！集火斬殺 ${eName}`
      : (duel.enemyGank
        ? `⚠️ 我方兵線潰敗！敵軍正破圈圍攻！`
        : `圈外敵兵剩 ${outsideEnemies} 隻（清至 ≤4 隻自動破圈圍毆）`);

    el.innerHTML = `
      <div class="duelInfo">
        <div class="duelTitle">⚔️ ${hName}(${hPct}%) VS ${eName}(${ePct}%)</div>
        <div class="duelSub">${statusSub}</div>
      </div>
      <div class="duelBtns">
        ${canManualGank ? `<button id="btnDuelGank" type="button" class="duelBtn gank">🔥 招呼兄弟圍毆!</button>` : ""}
      </div>
    `;
    const bGank = document.getElementById("btnDuelGank");
    if (bGank) bGank.onclick = () => { unlockAudio(); triggerBrotherGank("招呼兄弟圍毆！"); };
  }

  function updateDuelSystem(dt, step) {
    const duel = state.duel;
    if (state.gameMode !== "B" || !duel) return;
    const enemy = state.enemies.find(e => !e.dead && e.id === duel.enemyId);
    if (!enemy) {
      if (duel.phase === "active") resolveDuelVictory(null);
      else skipDuelChallenge();
      return;
    }

    if (duel.phase === "pending") {
      const hero = state.towers.find(t => !t.isSoldier && !t.isSidelineMonarch && t.id === duel.heroId);
      if (!hero) {
        const alt = pickBestDuelHeroB();
        if (!alt) { skipDuelChallenge(); return; }
        duel.heroId = alt.id;
      }
      duel.timer -= dt;
      if (duel.timer <= 0) { skipDuelChallenge(); return; }
      renderDuelBanner();
      return;
    }

    // Active duel
    duel.elapsed += step;
    let primaryHero = state.towers.find(t => !t.isSoldier && !t.isSidelineMonarch && t.id === duel.heroId);
    duel.gankHeroIds = (duel.gankHeroIds || []).filter(hid => state.towers.some(t => t.id === hid && !(t.respawnTimer > 0)));
    if (!primaryHero) {
      if (duel.gankHeroIds.length > 0) {
        duel.heroId = duel.gankHeroIds.shift();
        primaryHero = state.towers.find(t => t.id === duel.heroId);
      } else {
        resolveDuelDefeat();
        return;
      }
    }

    // 條件 1：圈外敵軍小兵清到 ≤4 隻，自動觸發「🔥 兵線大破！兄弟破圈合擊！」
    const outsideEnemies = state.enemies.filter(e => !e.dead && e.id !== duel.enemyId).length;
    if (!duel.gankUnlocked && duel.elapsed >= 2.5 && outsideEnemies <= 4) {
      triggerBrotherGank("兵線大破！兄弟破圈合擊！");
    }

    // 條件 3（反制風險）：若圈外我方所有小兵與其他友軍陣亡，敵方雜兵破圈圍攻！
    const duelHeroSet = new Set(getActiveDuelHeroIds());
    const outsideAllies = state.towers.filter(t => !t.isSidelineMonarch && !(t.respawnTimer > 0) && !duelHeroSet.has(t.id)).length;
    if (!duel.enemyGank && outsideAllies === 0 && outsideEnemies > 0) {
      duel.enemyGank = true;
      playSfx("panic");
      showToast("⚠️ 我方圈外兵線潰敗！敵方雜兵破圈圍攻單挑主將！", "", true);
    }

    renderDuelBanner();
  }

  function triggerDrum() { triggerLeftTacticBtn(); }
  function triggerFeast() { triggerRightTacticBtn(); }

  // =========================================================
  // 戰鬥傷害、雙幣掉落與 55% 全圖均分經驗
  // =========================================================
  function addFloatText(x, y, text, color, size, big) {
    if (state && state._simHeadless) return;
    if (state.floatTexts.length >= (big ? 28 : 15)) return; // 精簡跳字不擋戰場視線
    state.floatTexts.push({
      x: Math.max(58, Math.min(MAP_W - 58, x + (Math.random() - 0.5) * 22)), y: Math.max(150, y),
      vx: (Math.random() - 0.5) * 24, vy: big ? -58 : -40,
      text, color, size: size || 14, big: !!big,
      life: big ? 0.92 : 0.68, maxLife: big ? 0.92 : 0.68
    });
  }
  function addRing(x, y, r, color, lineWidth) {
    if (state && state._simHeadless) return;
    state.particles.push({ x, y, r, color, lineWidth: lineWidth || 3, ring: true, life: 0.34, maxLife: 0.34 });
  }
  function addSparks(x, y, color, count) {
    if (state && state._simHeadless) return;
    if (state.particles.length > 90) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2, spd = 40 + Math.random() * 95;
      state.particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 20, r: 3 + Math.random() * 3.5, color, life: 0.30 + Math.random() * 0.22, maxLife: 0.52 });
    }
  }

  function triggerLubuShieldFollowup(enemy) {
    if (enemy.dead) return;
    const lubu = state.towers.find(t => !t.isSoldier && t.heroId === "lubu");
    if (!lubu) return;
    state.beams.push({ x1: enemy.x, y1: enemy.y - 210, x2: enemy.x, y2: enemy.y - 20, color: "#ff3355", width: 7, jagged: false, life: 0.28, maxLife: 0.28 });
    state.skillFx.push({ kind: "halberdCross", x: enemy.x, y: enemy.y - 28, radius: 58, life: 0.35, maxLife: 0.35 });
    addFloatText(enemy.x, enemy.y - 88, "⚔️ 破盾追擊!", "#ff5c72", 15, true);
    playSfx("combo");
    damageEnemy(enemy, lubu.effDmg * 1.10, "true", lubu, true, { noCombo: true });
  }

  function damageEnemy(e, rawDmg, dmgType, tower, isCrit, opts) {
    if (e.dead || e.spawnInvuln > 0) return;
    opts = opts || {};
    const comboAtkMul = (state.gameMode === "B" && state.comboTimer > 0) ? (state.comboCount >= 150 ? 1.15 : state.comboCount >= 80 ? 1.10 : state.comboCount >= 30 ? 1.05 : 1.0) : 1.0;
    let dmg = rawDmg * comboAtkMul * (state.teamAtkBuffTimer > 0 ? 1.38 : 1.0) * (state.feastTimer > 0 ? 1.35 : 1.0) * (state.monarchModTimer > 0 ? (1 + state.monarchModAtk) : 1.0);
    if (hasRelic("r_shred") && (e.armorBrokenTimer > 0 || e.shield > 0 || e.burnTimer > 0 || e.slowTimer > 0)) dmg *= 1.30;
    /* v8.8 模式 A 無陣型 */
    if (hasTactic("tc_bossbane") && ((getEnemyDef(e.type) || {}).boss || e.isRival)) dmg *= 1.38;
    // 🦅 v8.8 對空專精加成：弓兵親衛/弓兵對飛怪 +65%，遠程神射武將對飛怪 +35%！
    if ((getEnemyDef(e.type) || {}).flying && tower) {
      if (tower.heroId === "soldier_archer") dmg *= 1.65;
      else if (!tower.isSoldier) {
        const _airAdd = (tower.treeFx && tower.treeFx.airDmgAdd) || 0;
        if ((HERO_ATTRS[tower.heroId] || {}).cls === "ranged") dmg *= (1.50 + _airAdd);
        else if (tower.heroId === "guojia" || tower.heroId === "simayi") dmg *= (1.80 + _airAdd); // 🔵 曹魏雙法師專責防空！
        else if (_airAdd > 0) dmg *= (1 + _airAdd);
      }
    }
    // 🔮 v8.8 法師軍師專職 Debuff 增幅：命中自動強化雙抗削弱與易傷，成為團隊不可取代的拐點！
    if (tower && !tower.isSoldier && ((HERO_ATTRS[tower.heroId] || {}).cls === "mage") && !opts.noCombo) {
      e.vulnTimer = Math.max(e.vulnTimer || 0, 4.5);
      e.vulnMult = Math.max(e.vulnMult || 1, 1.16);
      e.slowTimer = Math.max(e.slowTimer || 0, 2.8);
      e.slowFactor = Math.max(e.slowFactor || 0, 0.28);
      e.armorBrokenTimer = Math.max(e.armorBrokenTimer || 0, 4.0);
      e.armorBreakVal = Math.max(e.armorBreakVal || 0, 0.22);
    }
    if (hasTactic("tc_reach") && tower && Math.hypot(e.x - tower.x, e.y - tower.y) >= 150) dmg *= 1.18;
    if (state.gameMode === "B") {
      if ((e.beingGankedTimer || 0) > 0 && tower && !tower.isSoldier) dmg *= 1.18;
      const _edB = getEnemyDef(e.type) || {};
      if (tower && tower.isSoldier && tower.heroId === "soldier_spear" && (state.chargeOrderTimer || 0) > 0) {
        if (_edB.healer || e.type === "snake" || e.type === "fox" || e.type === "crow" || e.type === "rival_simayi" || e.type === "rival_zhouyu") dmg *= 1.45;
      }
      if (tower && ((getUnitDef(tower.heroId) || {}).row === "back") && (state.sniperVolleyTimer || 0) > 0) {
        if (state.enemyTacticActive === "charge") dmg *= 1.50;
        else if (e.hp <= e.maxHp * 0.50 || e.isRival || _edB.boss || _edB.flying) dmg *= 1.32;
      }
      if (state.enemyTacticActive === "shield" && (state.enemyTacticTimer || 0) > 0 && !(tower && tower.isSoldier && tower.heroId === "soldier_spear" && (state.chargeOrderTimer || 0) > 0)) {
        dmg *= 0.62;
      }
    }
    // 🎲 v9.3 裝備隨機副詞條實戰增傷（對王／碎盾／火傷共鳴／減益共鳴）
    if (tower && !tower.isSoldier && tower.affixMods) {
      const afm = tower.affixMods;
      if (afm.bossDmg > 0 && ((getEnemyDef(e.type) || {}).boss || e.isRival || e.isArenaBoss)) dmg *= (1 + afm.bossDmg);
      if (afm.shieldDmg > 0 && e.shield > 0) dmg *= (1 + afm.shieldDmg);
      if (afm.burnAmp > 0 && e.burnTimer > 0) dmg *= (1 + afm.burnAmp);
      if (afm.debuffAmp > 0 && (e.slowTimer > 0 || e.armorBrokenTimer > 0 || e.magBrokenTimer > 0 || e.vulnTimer > 0 || e.curseTimer > 0)) dmg *= (1 + afm.debuffAmp);
    }
    // 🌳 v8.9 純化技能樹核心實效
    if (tower && !tower.isSoldier && tower.treeFx) {
      const tf = tower.treeFx;
      const wFrostDur = (state.gameMode === "A" && state.weatherId === "frost") ? 1.40 : 1.0;
      const ccMul = (1 + (tf.ccDurAdd || 0)) * wFrostDur;
      if (tf.unarmoredDmgAdd && (e.armor || 0) <= 0.05) dmg *= (1 + tf.unarmoredDmgAdd);
      if (tf.lubuFearAmp && (e.fearedTimer || 0) > 0) dmg *= (1 + tf.lubuFearAmp);
      if (tower.heroId === "demon_guanyu") {
        // 🩸 模式 A：敵軍走越靠近武聖壇（後半段路徑），魔關羽收割傷害最高翻倍！
        if (state.gameMode === "A") {
          const _epD = (state.stage.paths && state.stage.paths[e.pathIdx || 0]) || state.stage.path || [];
          const _pRatio = _epD.length > 1 ? Math.min(1, (e.wp || 0) / (_epD.length - 1)) : 0;
          if (_pRatio > 0.32) {
            dmg *= (1 + (_pRatio - 0.32) * (1.28 + (tf.demonPathAmp || 0) + (hasEquipFx(tower, "bloodmoon_reap") ? 0.25 : 0)));
          }
        }
        if (state.twinGuanyuActive && e.hitByGuanyu) dmg *= 1.35;
      }
      if (tf.shieldDmgAdd && e.shield > 0) dmg *= (1 + tf.shieldDmgAdd);
      if (tf.armorBreakSet && !opts.noCombo) {
        e.armorBrokenTimer = Math.max(e.armorBrokenTimer || 0, 5.0 * ccMul);
        e.armorBreakVal = Math.max(e.armorBreakVal || 0, tf.armorBreakSet);
      }
      if (tf.shredRes && !opts.noCombo) {
        e.armorBrokenTimer = Math.max(e.armorBrokenTimer || 0, 5.0 * ccMul);
        e.armorBreakVal = Math.max(e.armorBreakVal || 0, tf.shredRes);
        e.magBrokenTimer = Math.max(e.magBrokenTimer || 0, 5.0 * ccMul);
        e.magBreakVal = Math.max(e.magBreakVal || 0, tf.shredRes);
      }
      if (tf.vulnOnHit && !opts.noCombo) {
        const wAmp = (state.gameMode === "A" && state.weatherId === "frost") ? 0.08 : 0;
        e.vulnTimer = Math.max(e.vulnTimer || 0, 5.0 * ccMul);
        e.vulnMult = Math.max(e.vulnMult || 1, tf.vulnOnHit + wAmp);
      }
      if (tf.mageSlowSet && !opts.noCombo) {
        const wAmp = (state.gameMode === "A" && state.weatherId === "frost") ? 0.08 : 0;
        e.slowTimer = Math.max(e.slowTimer || 0, 4.0 * ccMul);
        e.slowFactor = Math.max(e.slowFactor || 0, Math.min(0.68, tf.mageSlowSet + wAmp));
      }
      if (tf.antiHealSet && !opts.noCombo) {
        e.antiHealTimer = Math.max(e.antiHealTimer || 0, 5.0 * ccMul);
        e.antiHealPct = Math.max(e.antiHealPct || 0, tf.antiHealSet);
      }
      if (isCrit && tf.critRage && !opts.noCombo) {
        tower.rage = Math.min(100, (tower.rage || 0) + tf.critRage);
      }
      if (tf.shieldBurstMul && e.shield > 0 && dmg >= e.shield && !opts.noCombo) {
        e._pendingShieldBurst = { mul: tf.shieldBurstMul, stun: tf.shieldStun || 0, src: tower };
      }
    }
    if (tower && (tower.upBossDmgAdd || 0) > 0 && ((getEnemyDef(e.type) || {}).boss || e.isRival)) dmg *= (1 + tower.upBossDmgAdd);
    const _tbDe = getTechBonuses();
    const _htDe = (tower && !tower.isSoldier && tower.heroTreeFx) ? tower.heroTreeFx : null;
    if (_tbDe.armorShieldDmgAdd && (e.shield > 0 || (e.armor || 0) >= 0.30)) dmg *= (1 + _tbDe.armorShieldDmgAdd);
    const _stStealthAdd = (_tbDe.stealthDmgAdd || 0) + ((_htDe && _htDe.stealthDmg) || 0);
    if (_stStealthAdd && (e.stealth || e.revealed)) dmg *= (1 + _stStealthAdd);
    const _sofaP = (_tbDe.sofaCritChance || 0) + ((_htDe && _htDe.sofaCrit) || 0);
    if (isCrit && tower && !opts.noCombo && _sofaP > 0 && Math.random() < _sofaP) {
      addRing(e.x, e.y - 22, 48, "#ff9944", 3.4);
      addFloatText(e.x, e.y - 68, "🛋️沙發自爆!", "#ffbe6b", 13.5, true);
      damageEnemy(e, Math.max(20, dmg * 0.80), "true", tower, false, { silent: true, noCombo: true });
    }
    if (hasTactic("tc_frost") && !opts.noCombo && Math.random() < 0.25) { e.slowTimer = Math.max(e.slowTimer, 2.5); e.slowFactor = Math.max(e.slowFactor, 0.35); }
    if (hasTactic("tc_vampgold") && isCrit && !opts.noCombo) { state.gold += 1; }
    if (tower && (tower.heroId === "zhaoyun" || tower.heroId === "zhangfei" || tower.heroId === "machao" || tower.heroId === "soldier_spear") && e.armorBrokenTimer > 0) dmg *= 1.25;
    if (state.weiBayeActive && tower && HEROES[tower.heroId] && HEROES[tower.heroId].faction === "wei") {
      let debuffs = 0;
      if (e.slowTimer > 0) debuffs++; if (e.armorBrokenTimer > 0) debuffs++; if (e.curseTimer > 0) debuffs++;
      if (e.stunTimer > 0) debuffs++; if (e.antiHealTimer > 0) debuffs++; if (e.vulnTimer > 0) debuffs++; if (e.bleedTimer > 0) debuffs++;
      if (debuffs > 0) dmg *= (1 + Math.min(4, debuffs) * 0.12);
    }
    if (tower && hasEquipFx(tower, "debuff_amp") && (e.slowTimer > 0 || e.armorBrokenTimer > 0 || e.stunTimer > 0 || e.burnTimer > 0 || e.curseTimer > 0 || e.vulnTimer > 0 || e.bleedTimer > 0)) dmg *= 1.22;
    if (tower && tower.heroId === "dianwei" && hasSkill(tower, 9, "B") && e.bleedTimer > 0) dmg *= 1.65;
    if (tower && tower.heroId === "xiahoudun") {
      if (hasSkill(tower, 3, "A") && (e.armorBrokenTimer > 0 || e.slowTimer > 0 || e.bleedTimer > 0)) dmg *= 1.40;
      if (hasSkill(tower, 9, "A") && ((getEnemyDef(e.type) || {}).boss || e.isRival)) dmg *= 1.65;
      if (hasSkill(tower, 9, "B") && tower.hp < tower.maxHp * 0.60) dmg *= 1.60;
    }
    if (tower && tower.heroId === "machao" && hasSkill(tower, 9, "A") && ((getEnemyDef(e.type) || {}).boss || e.isRival)) dmg *= 1.50;
    if (tower && tower.heroId === "taishici" && hasSkill(tower, 9, "B") && ((getEnemyDef(e.type) || {}).boss || e.isRival)) dmg *= 1.65;
    if (tower && tower.heroId === "taishici" && hasSkill(tower, 9, "A") && (getEnemyDef(e.type) || {}).flying) dmg *= 2.0;
    if (e.vulnTimer > 0) dmg *= e.vulnMult;
    if (e.onSlip && dmgType === "lightning") dmg *= 1.45;
    if (state.funnyEvent && state.funnyEvent.id === "sudden_rain" && state.funnyEvent.life > 0 && dmgType === "lightning") dmg *= 1.40;
    if (tower && (tower.eventBuffTimer || 0) > 0) dmg *= 1.40;
    if (tower && (tower.wineBuffTimer || 0) > 0) dmg *= 1.25;
    if (tower && tower.canSeeStealth && e.stealth) dmg *= 1.55;
    if (tower && tower.heroId === "soldier_archer" && (tower.tier || 1) >= 5 && (getEnemyDef(e.type) || {}).flying) dmg *= 1.60;
    if (e.stunTimer > 0 && e.stunBonusVuln > 0) dmg *= (1 + e.stunBonusVuln);
    if (tower && !tower.isSoldier && tower.heroId === "lubu" && ((getEnemyDef(e.type) || {}).boss || (getEnemyDef(e.type) || {}).special)) {
      dmg *= (hasSkill(tower, 6, "A") ? 1.65 : 1.35);
      if (hasSkill(tower, 6, "A") && !opts.noMaxHpBonus) {
        dmg += Math.min(tower.effDmg * 4.5, e.maxHp * 0.035);
      }
    }
    if (tower && !tower.isSoldier && tower.heroId === "zhangfei" && hasSkill(tower, 9, "A") && (e.stunTimer > 0 || e.slowTimer > 0)) dmg *= 1.75;

    if (e.shield > 0) {
      // 💎 v9.7 徹底拉開「碎盾手 vs 範圍清海」：暴擊不再免費穿盾！範圍將打藍盾僅剩 25% 刮痧，必須交給碎盾專職將！
      const _tArch = (tower && !tower.isSoldier && HERO_ARCHETYPES) ? HERO_ARCHETYPES[tower.heroId] : "";
      const isDedicatedShred = !!(tower && (_tArch === "shred" || tower.heroId === "soldier_spear" || hasEquipFx(tower, "shield_shred")));
      const isAoeOrCc = (_tArch === "aoe" || _tArch === "cc");
      let shieldDmg = dmg * (tower ? tower.shieldBonusMult : 1.0);
      if (isDedicatedShred || opts.shredShield) {
        shieldDmg *= isDedicatedShred ? 1.55 : 1.20;
      } else if (isAoeOrCc) {
        shieldDmg *= 0.25;
      } else if (dmgType === "true") {
        shieldDmg *= 0.90;
      } else if (dmgType === "phys") {
        shieldDmg *= 0.45;
      } else {
        shieldDmg *= 0.70;
      }
      e.shield -= shieldDmg;
      if (e.shield <= 0) {
        const overflow = -e.shield;
        e.shield = 0; applyStun(e, 0.72);
        addRing(e.x, e.y - 32, 58, "#7be0ff", 4.5);
        addFloatText(e.x, e.y - 68, "💥 碎盾!", "#7be0ff", 16, true);
        if (overflow > 0) e.hp -= overflow * 0.5;
        if (tower && !tower.isSoldier && hasEquipFx(tower, "shield_shred")) {
          tower.rage = Math.min(100, (tower.rage || 0) + 25);
          addFloatText(tower.x, tower.y - 84, "⚡碎盾+25%怒!", "#7be8ff", 13.5, true);
        }
        if (tower && tower.heroId === "lumeng" && hasSkill(tower, 3, "A")) {
          damageEnemy(e, tower.effDmg * 1.50, "true", tower, true, { silent: true, noCombo: true });
          addFloatText(e.x, e.y - 84, "🗡️破盾追斬!", "#ff6b80", 14, true);
        }
      } else {
        e.hitFlash = 0.08;
    if (e.stealth && !e.revealed && state.gameMode === "A") {
        const epArr = (state.stage.paths && state.stage.paths[e.pathIdx || 0]) || state.stage.path;
        if (epArr && epArr.length >= 2 && e.wp >= Math.floor(epArr.length * 0.78)) {
          e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 9.0);
          addFloatText(e.x, e.y - 54, "👁️現身!", "#8ceeff", 12, false);
        }
      }
      if (e.stealth && !e.revealed) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 4.0); }
        if (tower) { if (!e.hitByIds) e.hitByIds = new Set(); e.hitByIds.add(tower.isEscort ? tower.ownerHeroId : tower.id); }
        recordDamage(tower, shieldDmg);
        return;
      }
    } else {
      const burnResCut = (state.wuRedCliffActive && e.burnTimer > 0) ? 0.25 : 0;
    if (state.weiWhipActive && tower && !tower.isSoldier && (HEROES[tower.heroId] || {}).faction === "wei" && (e.slowTimer > 0 || e.armorBrokenTimer > 0 || e.magBrokenTimer > 0)) {
      dmg *= 1.12;
    }
      if (dmgType === "phys" && e.armor > 0) {
        const breakP = (e.armorBrokenTimer > 0 ? e.armorBreakVal : 0) + burnResCut;
        const penP = tower ? (tower.effArmorPen || 0) : 0;
        dmg *= (1 - Math.max(0, e.armor * (1 - Math.min(0.95, breakP + penP))));
      } else if (dmgType === "lightning" && e.magRes > 0) {
        const mb = (e.magBrokenTimer > 0 ? e.magBreakVal : 0) + burnResCut + (hasRelic("r_pen") ? 0.24 : 0);
        dmg *= (1 - Math.max(0, e.magRes * (1 - Math.min(0.90, mb))));
      }
      if (tower) { if (!e.hitByIds) e.hitByIds = new Set(); e.hitByIds.add(tower.isEscort ? tower.ownerHeroId : tower.id); }
      if (((getEnemyDef(e.type) || {}).boss || e.isRival || e.isArenaBoss)) {
        if (state.gameMode === "B") {
          const capPct = opts.isUlt ? 0.15 : 0.07;
          dmg = Math.min(dmg, Math.max(45, e.maxHp * capPct));
        } else if (state.waveIdx >= 7) {
          const capPctA = opts.isUlt ? 0.18 : 0.085;
          dmg = Math.min(dmg, Math.max(60, e.maxHp * capPctA));
        }
      }
      e.hp -= dmg;
      if (e._pendingShieldBurst && e.shield <= 0 && e.hp > 0) {
        const sb = e._pendingShieldBurst; e._pendingShieldBurst = null;
        const bDmg = Math.round((sb.src.effDmg || 60) * sb.mul);
        e.hp -= bDmg;
        if (sb.stun > 0) applyStun(e, sb.stun);
        addRing(e.x, e.y - 24, 62, "#8ceeff", 3.5);
        addFloatText(e.x, e.y - 62, `💎碎盾爆-${bDmg}`, "#8ceeff", 14, true);
      }
      if (tower && !tower.isSoldier && tower.treeFx && tower.treeFx.execAdd && e.hp > 0 && !opts.noCombo) {
        const isBossT = !!((getEnemyDef(e.type) || {}).boss || e.isRival || e.isArenaBoss);
        const th = isBossT ? (tower.treeFx.execAdd * 0.45) : tower.treeFx.execAdd;
        if (e.hp / Math.max(1, e.maxHp) <= th) {
          e.hp = 0;
          addFloatText(e.x, e.y - 48, "💀斬殺!", "#ff5c77", 14.5, true);
        }
      }
      if (hasTactic("tc_execute") && e.hp > 0 && !opts.noCombo) {
        const isBossEx = !!((getEnemyDef(e.type) || {}).boss || e.isRival || e.isArenaBoss);
        const exThresh = isBossEx ? 0.06 : 0.14;
        if (e.hp / Math.max(1, e.maxHp) <= exThresh) {
          e.hp = 0;
          addFloatText(e.x, e.y - 44, "💀斬殺!", "#ff5c77", 14, true);
        }
      }
    }

    e.hitFlash = 0.08;
    if (tower && !tower.isSoldier && tower.heroId === "guanyu") e.hitByGuanyu = true;
    if (tower && !tower.isSoldier && tower.heroId === "demon_guanyu" && state.gameMode === "B" && (tower.demonStacks || 0) >= 5 && dmg > 0 && !opts.noCombo) {
      const vamp = Math.min(Math.round(tower.maxHp * 0.14), Math.max(8, Math.round(dmg * 0.42)));
      tower.hp = Math.min(tower.maxHp, tower.hp + vamp);
    }
    if (opts.shareTower && tower && opts.shareTower.id !== tower.id) {
      recordDamage(tower, dmg * 0.5); recordDamage(opts.shareTower, dmg * 0.5);
    } else recordDamage(tower, dmg);

    // 感電引雷連攜（諸葛 Lv.6B 連環引雷訣：傷害+90% 且不消印記可連續炸！）
    if (!opts.noCombo && dmgType === "phys" && e.shockTimer > 0 && (e.shockProcCd || 0) <= 0 && !e.dead) {
      const src = e.shockSource || tower;
      const keepShock = !!(src && !src.isSoldier && src.heroId === "zhuge" && hasSkill(src, 6, "B"));
      if (keepShock) e.shockProcCd = 0.50;
      else e.shockTimer = 0;
      const thunderMult = hasRelic("r_thunder") ? 1.75 : 1.0;
      const burstRad = hasRelic("r_thunder") ? 102 : 76;
      const burstDmg = (src ? src.effDmg : 30) * (e.onSlip ? 1.45 : 1.0) * (keepShock ? 1.90 : 1.10) * thunderMult * (tower ? (tower.wolongComboBoost || 1.0) : 1.0);
      state.skillFx.push({ kind: "shockBurst", x: e.x, y: e.y - 24, radius: burstRad, life: 0.28, maxLife: 0.28 });
      addFloatText(e.x, e.y - 74, "⚡ 引雷!", "#7be8ff", 14.5, true);
      playSfx("combo");
      for (const oe of state.enemies) {
        if (!oe.dead && Math.hypot(oe.x - e.x, oe.y - e.y) <= burstRad) {
          damageEnemy(oe, burstDmg, "lightning", tower, false, { silent: true, noCombo: true, shareTower: src });
        }
      }
    }

    // 💨 v9.1 第 2 章起敵軍特質「殘血狂奔」：小怪／菁英低於 40% 血爆發加速 2.5s！
    if (stageHasEnemyTrait("sprint_low") && !e._sprintedLow && !((getEnemyDef(e.type) || {}).boss) && !e.isRival && e.hp > 0 && e.hp <= e.maxHp * 0.40) {
      e._sprintedLow = true;
      e.hasteTimer = Math.max(e.hasteTimer || 0, 2.5);
      if (Math.random() < 0.35) addFloatText(e.x, e.y - 44, "💨狂奔!", "#ffd166", 11.5, false);
    }

    // 頭目半血狂暴
    if ((getEnemyDef(e.type) || {}).boss && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.enraged = true; e.speed *= 1.25;
      e.shield += Math.round(e.maxShield * 0.35);
      addRing(e.x, e.y - 30, 88, "#ff3b5c", 5);
      addFloatText(e.x, e.y - 90, "🔥 頭目狂暴!", "#ff5268", 16, true);
      triggerScreenFeedback(4.2, 0.025);
      if (BOSS_TELEGRAPH_SKILLS && BOSS_TELEGRAPH_SKILLS[e.type]) { e.telegraphCd = 1.6; }
    }

    // 斬殺判定（呂蒙國士無雙・張遼破膽處決・司馬懿晉王天威）
    if (tower && !tower.isSoldier && e.hp > 0) {
      const isB = !!((getEnemyDef(e.type) || {}).boss || e.isRival);
      let execTh = tower.adjLubuExec || 0;
      const canBossExec = (hasEquipFx(tower, "execute_22") && e.hp / e.maxHp <= 0.06);
      if (tower.heroId === "zhangliao" && hasSkill(tower, 9, "B") && e.slowTimer > 0) execTh = Math.max(execTh, 0.25);
      if (tower.heroId === "simayi" && hasSkill(tower, 9, "A") && e.curseTimer > 0) execTh = Math.max(execTh, 0.22);
      if ((!isB && execTh > 0 && e.hp / e.maxHp <= execTh) || (isB && canBossExec)) {
        e.hp = 0;
        addFloatText(e.x, e.y - 72, isB ? "⚔️ 絕殺斬王!" : "⚔️ 斬殺!", "#ff4d5a", isB ? 20 : 17, true);
        if (tower.heroId === "lumeng" && hasSkill(tower, 6, "B")) { tower.cd = 0; tower.rage = Math.min(100, (tower.rage || 0) + 15); }
      }
    }

    const col = isCrit ? "#ffd859" : dmgType === "lightning" ? "#66d9ff" : dmgType === "true" ? "#ff5c6a" : "#fff9ec";
    if (isCrit || dmgType === "true" || state.gameMode === "A" || state.enemies.length <= 14) {
      addFloatText(e.x, e.y - 46, (isCrit ? "暴 " : "") + Math.round(dmg), col, isCrit ? 17 : 13, isCrit);
    }
    const _hidSfx = tower ? tower.heroId : "";
    const _elemSfx = (dmgType === "lightning" || _hidSfx === "zhuge") ? "thunder"
      : ((_hidSfx === "guojia") ? "ice"
      : ((_hidSfx === "zhouyu" || _hidSfx === "luxun" || _hidSfx === "sunshangxiang") ? "fire"
      : ((_hidSfx === "huangzhong" || _hidSfx === "taishici" || _hidSfx === "soldier_archer") ? "arrow" : null)));
    if (isCrit) {
      playSfx(_elemSfx || "crit");
      state.skillFx.push({ kind: "critStar", x: e.x, y: e.y - 30, radius: 32, life: 0.20, maxLife: 0.20 });
    } else if (!opts.silent) {
      playSfx(_elemSfx || "hit");
    }

    if (e.hp <= 0) killEnemy(e, tower);
  }

  function recordDamage(tower, amount) {
    if (!tower || amount <= 0) return;
    tower.waveDmg += amount; tower.totalDmg += amount;
    tower.recentHits.push({ t: state.time, dmg: amount });
  }


  // 🎖️ v7.5 雙軌戰功軍階與親衛小兵管理

  // 🛣️ v8.8 方案 A：計算離指定座標最近的馬路點（讓重盾親衛直接站到馬路正中央實體攔怪！）

  // 💰 v8.9 武將升級費（傳奇孤狼呂布造價 1.7x，維持強而不破格！）
  function getHeroUpgradeCost(unit) {
    if (!unit || unit.isSoldier || unit.level >= ECON.maxLevel) return 0;
    const base = (ECON.heroLvCosts && ECON.heroLvCosts[unit.level]) || 120;
    return unit.heroId === "lubu" ? Math.round(base * 1.7) : (unit.heroId === "demon_guanyu" ? Math.round(base * 1.45) : base);
  }

  // 🌦️ v8.9 系統隨機天氣系統：每 4 波隨機變天（W5/W9/W13/W17，前 1 波預告！）
  function rollRandomWeatherId(excludeId) {
    const pool = ["wind", "storm", "sun", "frost"].filter(id => id !== excludeId);
    return pool[Math.floor(Math.random() * pool.length)] || "wind";
  }

  function handleWaveWeatherTransition(enteringWaveIdx) {
    if (state.gameMode !== "A") return;
    const waveNum = enteringWaveIdx + 1; // 1-based
    // 第 5、9、13、17 波（以及無盡每 4 波）切換天氣！
    if (waveNum >= 5 && (waveNum - 5) % 4 === 0) {
      const picked = state.nextWeatherId || rollRandomWeatherId(state.weatherId);
      state.weatherId = picked;
      state.nextWeatherId = null;
      const wDef = WEATHERS[picked] || WEATHERS.clear;
      recalcBondsAndStats();
      playSfx(picked === "storm" ? "thunder" : (picked === "frost" ? "ice" : "wave"));
      showToast(`${wDef.icon} 天象突變【${wDef.name}】！${wDef.stat}`, "cardDrop", true);
    }
  }

  function previewUpcomingWeatherIfNeeded() {
    if (state.gameMode !== "A") return;
    const nextWaveNum = state.waveIdx + 1; // 下一個即將開打的波數
    if (nextWaveNum >= 5 && (nextWaveNum - 5) % 4 === 0 && !state.nextWeatherId) {
      state.nextWeatherId = rollRandomWeatherId(state.weatherId);
      const nw = WEATHERS[state.nextWeatherId];
      if (nw) showToast(`🌦️ 天象預告：第 ${nextWaveNum} 波將變為【${nw.icon}${nw.name}】(${nw.stat})`, "", true);
    }
  }

  // 🎒 v8.9 主動救場錦囊系統（點一下立刻釋放救回關卡！）
  function renderRescueKitBar() {
    const bar = document.getElementById("rescueKitBar");
    if (bar) bar.classList.add("hidden");
  }

  function useRescueKit(slotIdx) {
    if (state.gameMode !== "A" || state.phase !== "battle") {
      showToast("🎒 請在開戰危急時再點救場錦囊！", "", true);
      return;
    }
    const kits = state.rescueKits || [];
    const kid = kits[slotIdx];
    if (!kid) return;
    const alive = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
    if (!alive.length) {
      showToast("場上尚無敵軍，留著救場用！", "", true);
      return;
    }
    kits.splice(slotIdx, 1);
    const leadHero = state.towers.find(t => !t.isSoldier) || null;
    const basePow = 240 + state.waveIdx * 85;

    if (kid === "kit_arrows") {
      playSfx("arrow");
      triggerScreenFeedback(4.2, 0.02);
      state.skillFx.push({ kind: "arrowRain", x: 400, y: 560, radius: 320, life: 0.55, maxLife: 0.55 });
      let airHit = 0;
      for (const e of alive) {
        const isAir = !!(getEnemyDef(e.type) || {}).flying;
        const isBoss = !!((getEnemyDef(e.type) || {}).boss || e.isRival);
        if (isAir) {
          airHit++;
          const airDmg = isBoss ? Math.max(basePow * 1.4, e.maxHp * 0.14) : Math.max(basePow * 2.4, e.maxHp * 0.85);
          damageEnemy(e, airDmg, "true", leadHero, true, { silent: true, shredShield: true, noCombo: true });
        } else {
          damageEnemy(e, basePow * 0.72, "phys", leadHero, false, { silent: true, noCombo: true });
        }
      }
      addFloatText(400, 480, airHit > 0 ? `🏹 萬箭救場！貫落 ${airHit} 飛怪！` : "🏹 萬箭齊發救場！", "#9effcc", 20, true);
      showToast("🏹 施放【萬箭齊發】！全場對空破盾箭雨救場！", "cardDrop", true);
    } else if (kid === "kit_freeze") {
      playSfx("ice");
      triggerScreenFeedback(3.8, 0.02);
      state.skillFx.push({ kind: "frostNova", x: 400, y: 650, radius: 360, life: 0.60, maxLife: 0.60 });
      for (const e of alive) {
        const isBoss = !!((getEnemyDef(e.type) || {}).boss || e.isRival);
        if (e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer || 0, 6.0); }
        e.stunImmune = 0;
        applyStun(e, isBoss ? 1.8 : 3.5);
        e.slowTimer = Math.max(e.slowTimer || 0, 5.5);
        e.slowFactor = Math.max(e.slowFactor || 0, 0.45);
      }
      addFloatText(400, 520, "❄️ 寒冰鎖江！全場定身 3.5 秒！", "#aef6ff", 20, true);
      showToast("❄️ 施放【寒冰鎖江】！全軍定身並全圖破隱！", "cardDrop", true);
    } else if (kid === "kit_fire") {
      playSfx("fire");
      triggerScreenFeedback(5.2, 0.03);
      // 鎖定最靠近武聖壇（progress 最高）的危急敵群！
      const frontE = [...alive].sort((a, b) => (b.progress || 0) - (a.progress || 0))[0];
      const fx = frontE.x, fy = frontE.y, fr = 195;
      state.skillFx.push({ kind: "fireNova", x: fx, y: fy, radius: fr, life: 0.55, maxLife: 0.55 });
      addRing(fx, fy, fr, "#ff6832", 5.5);
      for (const e of alive) {
        if (Math.hypot(e.x - fx, e.y - fy) <= fr) {
          const isBoss = !!((getEnemyDef(e.type) || {}).boss || e.isRival);
          const fdmg = isBoss ? Math.max(basePow * 1.5, e.maxHp * 0.14) : Math.max(basePow * 2.2, e.maxHp * 0.62);
          applyBurn(e, Math.max(55, basePow * 0.25), 5.0, leadHero);
          damageEnemy(e, fdmg, "true", leadHero, true, { silent: true, noCombo: true });
        }
      }
      addFloatText(fx, fy - 76, "🔥 赤壁火攻救場！", "#ff9e3d", 20, true);
      showToast("🔥 施放【赤壁火攻】！重創最前方威脅敵群！", "cardDrop", true);
    }
    renderRescueKitBar();
    updateHud();
    autoSave();
  }

  function openRescueKitChoiceModal(clearedWaveNum) {
    const entry = { kind: "rescue", waveNum: clearedWaveNum, choiceIds: (RESCUE_KITS || []).map(k => k.id) };
    state.pendingChoiceQueue.push(entry);
    updateHud(); autoSave(true);
    if (modalOverlay.classList.contains("hidden")) renderPendingChoiceModal(entry);
  }

  // 👹 v8.9 傳奇孤狼「呂布」專屬鬼神震懾威壓波！
  function triggerLubuFearPulse(lubu) {
    if (!lubu || lubu.dead || lubu.downTimer > 0 || lubu.respawnTimer > 0) return;
    const fx = lubu.treeFx || {};
    const rad = 240 + (fx.lubuFearRange || 0);
    const dur = 1.2 + (fx.lubuFearDur || 0);
    const shred = 0.25 + (fx.lubuFearShred || 0);
    state.skillFx.push({ kind: "lubuFear", x: lubu.x, y: lubu.y - 24, radius: rad, life: 0.48, maxLife: 0.48 });
    let cnt = 0;
    for (const e of state.enemies) {
      if (e.dead || e.spawnInvuln > 0) continue;
      if (Math.hypot(e.x - lubu.x, e.y - lubu.y) > rad) continue;
      const def = getEnemyDef(e.type) || {};
      const isBoss = !!(def.boss || e.isRival);
      const isElite = !!(def.special || (def.armor || 0) >= 0.5);
      if (e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer || 0, 5.0); }
      e.fearedTimer = Math.max(e.fearedTimer || 0, 4.5);
      e.armorBrokenTimer = Math.max(e.armorBrokenTimer || 0, 4.0);
      e.armorBreakVal = Math.max(e.armorBreakVal || 0, shred);
      e.magBrokenTimer = Math.max(e.magBrokenTimer || 0, 4.0);
      e.magBreakVal = Math.max(e.magBreakVal || 0, shred);
      if (!isBoss) {
        const effD = isElite ? dur * 0.5 : dur;
        applyStun(e, effD);
        e.slowTimer = Math.max(e.slowTimer || 0, 4.0);
        e.slowFactor = Math.max(e.slowFactor || 0, isElite ? 0.25 : 0.45);
      }
      cnt++;
    }
    if (cnt > 0) {
      playSfx("panic");
      addFloatText(lubu.x, lubu.y - 92, `👹 鬼神震懾! (${cnt}敵膽寒)`, "#ff5272", 16, true);
    }
  }

  function findNearestRoadPoint(px, py) {
    const allPaths = (state.stage && state.stage.paths && state.stage.paths.length)
      ? state.stage.paths
      : ((state.stage && state.stage.path) ? [state.stage.path] : []);
    let bestX = px, bestY = py, bestD = 1e9, bestTx = 1, bestTy = 0;
    for (const pts of allPaths) {
      if (!pts || pts.length < 2) continue;
      for (let i = 0; i < pts.length - 1; i++) {
        const x1 = pts[i].x, y1 = pts[i].y, x2 = pts[i + 1].x, y2 = pts[i + 1].y;
        const dx = x2 - x1, dy = y2 - y1;
        const l2 = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l2));
        const cx = x1 + t * dx, cy = y1 + t * dy;
        const d = Math.hypot(px - cx, py - cy);
        if (d < bestD) {
          bestD = d; bestX = cx; bestY = cy;
          const len = Math.sqrt(l2);
          bestTx = dx / len; bestTy = dy / len;
        }
      }
    }
    return { x: bestX, y: bestY, tx: bestTx, ty: bestTy, dist: bestD };
  }

  // 🦅 v8.8 嚴格對空判定：近戰武將與盾／槍兵無法普攻打到飛行怪！僅弓手／遠程／法師可對空！
  function canUnitHitFlying(t) {
    if (!t) return false;
    if (t.isSoldier) return t.heroId === "soldier_archer";
    const cls = (HERO_ATTRS[t.heroId] || {}).cls || "melee";
    return cls === "ranged" || cls === "mage";
  }

  function getEscortTypeForHero(heroId) {
    const h = HEROES[heroId];
    if (!h) return "soldier_shield";
    if (h.isSupport || h.row === "front") return "soldier_shield";
    if (h.row === "mid") return "soldier_spear";
    return "soldier_archer";
  }

  function syncHeroEscorts(hero) {
    if (!hero || hero.isSoldier || state.gameMode !== "A") return;
    const rk = getMeritRank(hero.merit || 0);
    hero.meritRank = rk.rank;
    const hDefSc = HEROES[hero.heroId];
    // 👑 v10.0.1 主公不親自攻擊，上場即自帶 1 名御前重盾親衛護駕（軍階晉升後再擴至 2 名→鐵甲→金甲！）
    const wantCnt = Math.max((hDefSc && hDefSc.isSupport) ? 1 : 0, rk.guards || 0);
    const wantTier = rk.guardTier || 1;
    const sType = getEscortTypeForHero(hero.heroId);

    const existing = state.towers.filter(u => u.isEscort && u.ownerHeroId === hero.id);
    // 升級現有親衛的階級與外觀（1階→3階鐵甲→5階金甲！）
    for (const ex of existing) {
      if (ex.tier !== wantTier) {
        ex.tier = wantTier;
        const sDef = SOLDIERS[sType] || SOLDIERS.soldier_shield;
        ex.maxHp = Math.round((sDef.maxHp || 180) * (1 + (wantTier - 1) * 0.45));
        ex.hp = ex.maxHp;
        ex.effDmg = Math.round((sDef.dmg || 16) * (1 + (wantTier - 1) * 0.55));
        addRing(ex.x, ex.y, 44, wantTier >= 5 ? "#ffe066" : "#70d6ff", 3.5);
      }
    }
    // 補足新增親衛小兵
    for (let slot = existing.length; slot < wantCnt; slot++) {
      const ang = slot === 0 ? -2.35 : -0.78;
      const sx = hero.x + (slot === 0 ? -62 : 62);
      const sy = hero.y + 32;
      const inst = createUnitInstance({ id: -1, x: sx, y: sy }, sType);
      inst.isEscort = true;
      inst.ownerHeroId = hero.id;
      inst.escortSlot = slot;
      inst.tier = wantTier;
      const sDef = SOLDIERS[sType] || SOLDIERS.soldier_shield;
      inst.maxHp = Math.round((sDef.maxHp || 240) * (sType === "soldier_shield" ? 1.15 : 0.85) * (1 + (wantTier - 1) * 0.45));
      inst.hp = inst.maxHp;
      if (sType === "soldier_shield") { inst.maxStamina = 5.5; inst.stamina = 5.5; }
      inst.effDmg = Math.round((sDef.dmg || 16) * (1 + (wantTier - 1) * 0.55));
      inst.effRange = sType === "soldier_archer" ? 210 : (sType === "soldier_spear" ? 130 : 95);
      inst.effRate = sDef.rate || 0.85;
      inst.effBlock = sType === "soldier_shield" ? (2 + wantTier) : 1;
      inst.spent = 0;
      state.towers.push(inst);
      addRing(sx, sy, 48, "#ffe066", 3.5);
      addFloatText(sx, sy - 46, wantTier >= 5 ? "👑金甲親衛歸位!" : "🛡️親衛報到!", "#ffe46b", 12.5, true);
    }
  }

  function grantMerit(unit, amount) {
    if (!unit || amount <= 0 || state.gameMode !== "A") return;
    // 若擊殺/助攻者為親衛小兵，戰功全數歸自家主將！
    const hero = unit.isEscort
      ? state.towers.find(u => u.id === unit.ownerHeroId && !u.isSoldier)
      : (!unit.isSoldier ? unit : null);
    if (!hero) return;
    const prevRk = hero.meritRank || 1;
    hero.merit = (hero.merit || 0) + amount * (devCfg.meritMul || 1.0);
    const curRk = getMeritRank(hero.merit);
    if (curRk.rank > prevRk) {
      hero.meritRank = curRk.rank;
      recalcBondsAndStats();
      syncHeroEscorts(hero);
      playSfx("meat");
      addRing(hero.x, hero.y, 82, curRk.rank >= 5 ? "#ffe066" : "#6df5b4", 4.5);
      addFloatText(hero.x, hero.y - 98, `🎖️ 晉升【${curRk.name}】!`, "#ffe46b", 16.5, true);
      showToast(`🎖️ ${HEROES[hero.heroId].name} 晉升【${curRk.name}】！${curRk.desc}`, "cardDrop", true);
      if (state.drawerMode === "pad" && state.selectedPadId === hero.padId) renderDrawer();
    }
  }

  // 😱 王/宿敵登場時：未滿五階武聖之主將的親衛小兵嚇到亂竄 5.5 秒！
  function triggerEscortPanic(bossName) {
    let panicked = 0;
    for (const s of state.towers) {
      if (!s.isEscort) continue;
      const owner = state.towers.find(u => u.id === s.ownerHeroId);
      if (owner && (owner.meritRank || 1) >= 5) continue; // 武聖親衛免疫小驚慌！
      s.panicTimer = 5.5;
      s.panicTurnCd = 0.05;
      panicked++;
    }
    if (panicked > 0) {
      showToast(`😱 【${bossName}】威壓太強，${panicked} 名親衛嚇到亂竄！快按「📣穩定軍心」`, "", true);
    }
  }

  // 📣 模式 A「穩定軍心」（取代陣法鈕）：立即召回所有亂竄親衛＋全軍4s護盾攻速+20%！
  function triggerRallyOrderA() {
    if (state.phase === "over" || state.rallyOrderCd > 0) return;
    state.rallyOrderCd = ECON.rallyOrderCd || 14;
    state.rallyOrderTimer = 4.0;
    let calmed = 0;
    for (const u of state.towers) {
      if (u.panicTimer > 0) { u.panicTimer = 0; calmed++; }
      u.shieldHp = Math.min(u.maxHp * 0.60, (u.shieldHp || 0) + u.maxHp * 0.25);
      addRing(u.x, u.y, 44, "#7df2b8", 3);
    }
    playSfx("wave");
    addFloatText(400, 620, calmed > 0 ? `📣 穩定軍心！${calmed} 兵歸隊` : "📣 全軍士氣大振！", "#8effca", 18, true);
    showToast(calmed > 0 ? `📣 穩定軍心！${calmed} 名親衛立即歸隊（護盾＋攻速+20%）` : "📣 全軍振奮：護盾＋攻速+20%（4秒）", "", true);
    updateHud();
  }

  // 💰 模式 A 花銅錢升等級（Lv.1→Lv.5，4下封頂）
  function upgradeHeroLevelGold(unit) {
    if (!unit || unit.isSoldier || unit.level >= ECON.maxLevel) return;
    const cost = getHeroUpgradeCost(unit);
    if (state.gold < cost) { showToast(`銅錢不足（需 💰${cost}）`, "", true); return; }
    state.gold -= cost;
    unit.level++;
    unit.spent = (unit.spent || 0) + cost;
    recalcBondsAndStats();
    unit.hp = unit.maxHp;
    playSfx("build");
    addRing(unit.x, unit.y, 70, "#ffe066", 4);
    addFloatText(unit.x, unit.y - 92, `⬆️ Lv.${unit.level}!`, "#ffe66d", 16, true);
    updateHud(); renderDrawer(); autoSave();
  }

  function grantUnitExp(unit, amount) {
    // v7.5 雙軌改制：經驗改為實戰戰功升軍階，等級改由花費銅錢升 Lv.1→Lv.5
    if (state.gameMode === "A" && unit && amount > 0) return;
  }

  function killEnemy(e, killer) {
    if (e.dead) return;
    e.dead = true;
    state.totalKills++;
    if (killer) killer.kills++;
    // 🩸 v9.8 魔關羽「血煞魔氣」疊層（擊殺或 360px 內敵亡自動吸收魔氣！）
    let _dgStackChanged = false;
    for (const dg of state.towers) {
      if (!dg.isSoldier && dg.heroId === "demon_guanyu" && !(dg.respawnTimer > 0) && !(dg.downTimer > 0)) {
        const isSelfKill = !!(killer && killer.id === dg.id);
        if (isSelfKill || Math.hypot(dg.x - e.x, dg.y - e.y) <= 360) {
          const maxS = 10 + ((dg.treeFx && dg.treeFx.demonMaxStackAdd) || 0);
          const addS = 1 + ((dg.treeFx && dg.treeFx.demonFastStack) ? 1 : 0) + (isSelfKill && hasEquipFx(dg, "bloodmoon_reap") ? 1 : 0);
          const prevS = dg.demonStacks || 0;
          dg.demonStacks = Math.min(maxS, prevS + addS);
          if (dg.demonStacks !== prevS) {
            _dgStackChanged = true;
            if (prevS < 5 && dg.demonStacks >= 5) {
              addRing(dg.x, dg.y, 76, "#ff1e42", 4.2);
              addFloatText(dg.x, dg.y - 84, state.gameMode === "B" ? "🩸 入魔態・燃血狂吸!" : "🩸 血煞入魔・魔刀覺醒!", "#ff4d6d", 15.5, true);
            }
          }
        }
      }
    }
    if (_dgStackChanged) recalcBondsAndStats();

    const def = (getEnemyDef(e.type) || {});
    let goldReward = def.gold + (killer ? (killer.soldierKillGold || 0) : 0) + (e.bountyMarked ? 3 : 0);
    state.score += (def.pts || 15) * (state.endlessMode ? 2 : 1);

    if (state.gameMode === "B") {
      if (state.duel && state.duel.enemyId === e.id) {
        if (state.duel.phase === "active") resolveDuelVictory(e);
        else skipDuelChallenge();
      }
      state.comboCount = (state.comboCount || 0) + 1;
      state.comboTimer = 3.8;
      state.comboPop = 1.0;
      if (state.comboCount === 50 || state.comboCount === 100 || state.comboCount === 200) {
        addFloatText(400, 520, `🔥 ${state.comboCount} 連斬・無雙狂潮！`, "#ffe066", 20, true);
        playSfx("combo");
      }
      const prevSlots = getUnlockedHeroSlots();
      state.might += (def.boss || e.isRival) ? 12 : 0.72;
      const mGain = ((def.boss || e.isRival) ? 4.5 : 0.55) * ((state.sniperVolleyTimer || 0) > 0 ? 1.8 : 1.0);
      shiftMoraleB(mGain, "kill");
      const newSlots = getUnlockedHeroSlots();
      if (newSlots > prevSlots && newSlots <= ECON.maxCombatHeroesB) {
        showToast(`👑 戰魂達標！可召第 ${newSlots} 位戰鬥犬將！`, "cardDrop", true);
        playSfx("meat");
      }
      if (e.isRival && activeLordName && lordsMap[activeLordName]) {
        const lObjB = lordsMap[activeLordName]; ensureLordEquipData(lObjB);
        if (e.type === "rival_lubu") {
          const curDiffId = getActiveModeBDiff().id;
          if (e.isArenaBoss && curDiffId === "asura" && getLubuUnlockProgress(lObjB).prereqMet) {
            if (!lObjB.lubuTrialCleared) {
              lObjB.lubuTrialCleared = true;
              if (!lObjB.defeatedRivals.includes("rival_lubu")) lObjB.defeatedRivals.push("rival_lubu");
              persistLordsLocal();
              showToast("👹 奇蹟達成！修羅斬殺鬼神呂布！終極傳奇客卿【呂布】正式入陣、方天鬼神戟解封！", "cardDrop", true);
            }
          }
        } else if (e.type === "rival_demon_guanyu") {
          const curDiffId = getActiveModeBDiff().id;
          if (e.isArenaBoss && (curDiffId === "elite" || curDiffId === "asura") && getDemonGuanyuUnlockProgress(lObjB).prereqMet) {
            if (!lObjB.demonGuanyuTrialCleared) {
              lObjB.demonGuanyuTrialCleared = true;
              if (!lObjB.defeatedRivals.includes("rival_demon_guanyu")) lObjB.defeatedRivals.push("rival_demon_guanyu");
              persistLordsLocal();
              showToast("🩸 魔聖臣服！成功斬殺血月魔聖！次終極客卿【魔煞貴賓・關羽】入陣、魔龍血月偃月刀解封！", "cardDrop", true);
            }
          }
        }
      }
      if (e.isRival || def.boss) {
        const dMul = getActiveModeBDiff().matMul || 1.0;
        const shAdd = Math.max(1, Math.round((e.isArenaBoss ? 3 : 1) * dMul));
        const irAdd = Math.max(1, Math.round((e.isArenaBoss ? 6 : 2) * dMul));
        addLordShards(shAdd); addLordIron(irAdd);
        addFloatText(e.x, e.y - 76, `+🧩${shAdd}殘片 +🔩${irAdd}玄鐵`, "#ffe480", 14, true);
      }
      if (e.heldEquipId && getEquipDef(e.heldEquipId)) {
        const resH = grantEquipItem(e.heldEquipId, { dropX: e.x, dropY: e.y });
        if (resH) {
          const tag = resH.dismantled ? "滿★自動拆" : (resH.isNew ? "NEW!" : `★${resH.star}`);
          addFloatText(e.x, e.y - 98, `🌟掉寶 ${resH.def.name}(${tag})`, "#ffe46b", 17.5, true);
          showLootToast(resH.def, tag, "🌟 斬殺持寶魔王奪得神兵！");
          playSfx("meat");
        }
      }
      if (e.isArenaBoss) {
        const _lWinP = getActiveLord();
        if (_lWinP) {
          ensureLordEquipData(_lWinP);
          _lWinP.pityB = e.heldEquipId ? 0 : ((_lWinP.pityB || 0) + 1);
          persistLordsLocal();
        }
        state.arenaBossKilled = true;
        // 留 1.8 秒看地板光柱掉寶特效再進結算頁！
        if (state._simHeadless) { finishGame(true); }
        else { setTimeout(() => { if (state.phase === "battle" && state.gameMode === "B") finishGame(true); }, e.heldEquipId ? 1750 : 750); }
      }
    }

    if (killer && !killer.isSoldier) {
      if (hasEquipFx(killer, "dog_wagyu") && (killer.wagyuCd || 0) <= 0 && Math.random() < 0.22) {
        killer.wagyuCd = 3.5;
        state.skillFx.push({ kind: "wagyuAroma", x: e.x, y: e.y - 20, life: 0.72, maxLife: 0.72 });
        if (state.gameMode === "B") shiftMoraleB(3, "wagyu");
        for (const ally of state.towers) {
          if (!ally.isSidelineMonarch && !(ally.respawnTimer > 0) && Math.hypot(ally.x - killer.x, ally.y - killer.y) <= 210) {
            ally.shieldHp = Math.min(ally.maxHp * 0.60, (ally.shieldHp || 0) + Math.round(ally.maxHp * 0.12));
          }
        }
        addFloatText(e.x, e.y - 68, "🥩 和牛香氣・全隊護盾!", "#ffd866", 14, true);
      }
      if (hasEquipFx(killer, "kill_reset")) killer.cd *= 0.65;
      if (hasEquipFx(killer, "kill_gold") && Math.random() < 0.30) goldReward += 1;
    }
    if (state.towers.some(m => !m.isSoldier && m.heroId === "caocao" && hasSkill(m, 3, "A"))) {
      for (const ally of state.towers) if (!ally.isSoldier && !HEROES[ally.heroId].isSupport) ally.frenzyTimer = Math.max(ally.frenzyTimer || 0, 1.4);
    }

    if (e.burnTimer > 0 && (state.wuRedCliffActive || (e.burnSource && hasEquipFx(e.burnSource, "fire_spread")))) {
      const bRad = state.gameMode === "A" ? 96 : 108;
      state.skillFx.push({ kind: "fireNova", x: e.x, y: e.y - 18, radius: bRad, life: 0.30, maxLife: 0.30 });
      const bDmg = Math.max(35, (e.burnDps || 30) * (state.gameMode === "A" ? 0.95 : 1.45));
      const maxBoom = state.gameMode === "A" ? 4 : 12;
      let boomHits = 0;
      for (const oe of state.enemies) {
        if (boomHits >= maxBoom) break;
        if (!oe.dead && oe.id !== e.id && Math.hypot(oe.x - e.x, oe.y - e.y) <= bRad) {
          applyBurn(oe, (e.burnDps || 30) * 0.80, 3.0, e.burnSource, 0);
          damageEnemy(oe, bDmg, "true", e.burnSource || killer, false, { silent: true, noCombo: true });
          boomHits++;
        }
      }
    }

    if (e.curseTimer > 0 && e.curseSource) {
      if (hasEquipFx(e.curseSource, "shadow_curse")) {
        let spread = 0;
        for (const oe of state.enemies) {
          if (!oe.dead && oe.id !== e.id && Math.hypot(oe.x - e.x, oe.y - e.y) <= 135 && spread < 2) {
            applyCurse(oe, e.curseDps || 45, 4.5, e.curseSource); spread++;
          }
        }
      }
      if (hasSkill(e.curseSource, 9, "B")) {
        for (const ally of state.towers) if (!ally.isSoldier) ally.rage = Math.min(100, (ally.rage || 0) + 2);
      }
    }

    if (state.waveIdx >= 10) goldReward = Math.max(1, Math.round(goldReward * Math.max(0.45, 1 - (state.waveIdx - 9) * 0.06)));

    if (state.wuSunPairActive && e.burnTimer > 0 && Math.random() < 0.40) goldReward += 1;
    for (const lb of state.towers) {
      if (lb.isSoldier) continue;
      if (lb.heroId === "liubei" && (hasSkill(lb, 9, "A") || Math.hypot(lb.x - e.x, lb.y - e.y) <= lb.effAuraRange)) { if (Math.random() < 0.35) goldReward += 1; break; }
      if (lb.heroId === "sunquan" && e.burnTimer > 0 && (hasSkill(lb, 9, "A") || Math.hypot(lb.x - e.x, lb.y - e.y) <= lb.effAuraRange)) { if (Math.random() < 0.40) goldReward += 1; break; }
    }

    // 爆裂浣熊亡語加速
    if (def.bombHaste && e.stunTimer <= 0) {
      addRing(e.x, e.y - 20, 120, "#66e8ff", 4);
      for (const ally of state.enemies) {
        if (!ally.dead && ally.id !== e.id && Math.hypot(ally.x - e.x, ally.y - e.y) <= 120) {
          ally.hasteTimer = Math.max(ally.hasteTimer || 0, 2.2);
        }
      }
    }

    // 🧬 v9.1 章節敵軍亡語特質：寒霜反噬(第4章+消耗親衛耐力) & 不屈餘焰(第5章+菁英自爆傷親衛)
    if (state.gameMode === "A") {
      if (stageHasEnemyTrait("frost_bite")) {
        for (const u of state.towers) {
          if (u.isEscort && u.heroId === "soldier_shield" && !(u.respawnTimer > 0) && Math.hypot(u.x - e.x, u.y - e.y) <= 115) {
            if (typeof u.stamina === "number") u.stamina = Math.max(0, u.stamina - 1.2);
          }
        }
      }
      if (stageHasEnemyTrait("war_cleanse") && (def.special || (def.armor || 0) >= 0.45)) {
        addRing(e.x, e.y - 20, 95, "#ff6838", 3.0);
        for (const u of state.towers) {
          if (u.isEscort && !(u.respawnTimer > 0) && Math.hypot(u.x - e.x, u.y - e.y) <= 105) {
            damageFriendlyUnit(u, Math.round(u.maxHp * 0.25), e);
          }
        }
      }
    }
    // 🌳 v8.9 範圍B線「擊殺爆裂」＋ 法師B線「瘟疫傳染／災厄連環」
    if (killer && !killer.isSoldier && killer.treeFx) {
      const ktf = killer.treeFx;
      if (ktf.killSplashPct > 0) {
        const sRad = 96 * (1 + (ktf.splashAdd || 0));
        state.skillFx.push({ kind: "fireNova", x: e.x, y: e.y - 16, radius: sRad, life: 0.28, maxLife: 0.28 });
        for (const oe of state.enemies) {
          if (oe.dead || oe.id === e.id || (getEnemyDef(oe.type) || {}).flying) continue;
          if (Math.hypot(oe.x - e.x, oe.y - e.y) <= sRad) {
            if (ktf.splashStun) applyStun(oe, ktf.splashStun);
            damageEnemy(oe, killer.effDmg * ktf.killSplashPct, "phys", killer, false, { silent: true, noCombo: true });
          }
        }
      }
      if (ktf.spreadDebuff > 0 && ((e.vulnTimer || 0) > 0 || (e.armorBrokenTimer || 0) > 0 || (e.slowTimer || 0) > 0)) {
        const near = state.enemies.filter(oe => !oe.dead && oe.id !== e.id && Math.hypot(oe.x - e.x, oe.y - e.y) <= 165).slice(0, ktf.spreadDebuff);
        for (const oe of near) {
          oe.vulnTimer = Math.max(oe.vulnTimer || 0, 4.5); oe.vulnMult = Math.max(oe.vulnMult || 1, e.vulnMult || 1.25);
          oe.armorBrokenTimer = Math.max(oe.armorBrokenTimer || 0, 4.5); oe.armorBreakVal = Math.max(oe.armorBreakVal || 0, e.armorBreakVal || 0.35);
          oe.magBrokenTimer = Math.max(oe.magBrokenTimer || 0, 4.5); oe.magBreakVal = Math.max(oe.magBreakVal || 0, e.magBreakVal || 0.35);
          if (ktf.debuffExplodePct) damageEnemy(oe, Math.max(45, e.maxHp * ktf.debuffExplodePct), "true", killer, false, { silent: true, noCombo: true });
        }
      }
    }
    if (hasTactic("tc_corpse") && Math.random() < 0.32) {
      state.skillFx.push({ kind: "fireNova", x: e.x, y: e.y - 16, radius: 95, life: 0.28, maxLife: 0.28 });
      for (const oe of state.enemies) if (!oe.dead && oe.id !== e.id && Math.hypot(oe.x - e.x, oe.y - e.y) <= 95) {
        damageEnemy(oe, Math.max(40, e.maxHp * 0.22), "true", killer, false, { silent: true, noCombo: true });
      }
    }
    if (hasTactic("tc_ultsurge")) {
      state.tacticKillMod = (state.tacticKillMod || 0) + 1;
      if (state.tacticKillMod >= 3) {
        state.tacticKillMod = 0;
        const hs = state.towers.filter(x => !x.isSoldier && !(x.downTimer > 0));
        if (hs.length) {
          const pick = hs[Math.floor(Math.random() * hs.length)];
          pick.rage = Math.min(100, (pick.rage || 0) + 5);
        }
      }
    }

    // 🎖️ v7.5 戰功分配：擊殺 100%・助攻(曾攻擊/負面/破隱) 50%・出戰保底分潤 15%！
    if (state.gameMode === "A") {
      const baseMerit = ((def.boss || e.isRival) ? 18 : (def.special ? 2.5 : 1.0)) * (hasRelic("r_merit") ? 1.55 : 1.0) * (1 + (getTechBonuses().meatMeritAdd || 0));
      const killerHeroId = killer ? (killer.isEscort ? killer.ownerHeroId : (!killer.isSoldier ? killer.id : null)) : null;
      const heroes = state.towers.filter(u => !u.isSoldier);
      const shareM = (baseMerit * 0.15) / Math.max(1, heroes.length);
      const killerUnitObj = killerHeroId ? heroes.find(x => x.id === killerHeroId) : null;
      for (const h of heroes) {
        const isSupM = !!(HEROES[h.heroId] && HEROES[h.heroId].isSupport);
        const supAssisted = isSupM && killerUnitObj && (
          hasEquipFx(h, "global_aura") ||
          (h.treeFx && h.treeFx.auraGlobal) ||
          Math.hypot(h.x - killerUnitObj.x, h.y - killerUnitObj.y) <= (h.effAuraRange || h.effRange || 260) ||
          (killerUnitObj.monCritTimer || 0) > 0 || (killerUnitObj.monFireTimer || 0) > 0
        );
        if (killerHeroId && h.id === killerHeroId) grantMerit(h, baseMerit * 1.0);
        else if (supAssisted) grantMerit(h, baseMerit * 0.60);
        else if (e.hitByIds && e.hitByIds.has(h.id)) grantMerit(h, baseMerit * 0.50);
        else grantMerit(h, shareM);
      }
    }
    // v4.0 徹底解決「前面練得到、後面打不到」：65% 給擊殺者 ＋ 55% 全圖均分給所有已部署單位！
    const baseExp = def.exp || 10;
    let expMul = 1.0;
    if (state.shuYuShuiActive) expMul += 0.25;
    if (state.towers.some(lb => !lb.isSoldier && ((lb.heroId === "liubei" && hasSkill(lb, 9, "B")) || (lb.heroId === "sunquan" && hasSkill(lb, 9, "B"))))) expMul += 0.55;
    if (state.towers.some(lb => !lb.isSoldier && lb.heroId === "caocao" && hasSkill(lb, 6, "B"))) expMul += 0.35;
    if (killer) grantUnitExp(killer, Math.max(1, Math.round(baseExp * 0.65 * expMul)));
    if (state.towers.length > 0) {
      const sharePerUnit = Math.max(1, Math.round((baseExp * 0.55 * expMul) / Math.max(1, state.towers.length * 0.65)));
      for (const u of state.towers) {
        if (!killer || u.id !== killer.id) grantUnitExp(u, sharePerUnit);
      }
    }

    // 💰 銅錢入帳
    if (state.gameMode === "B") goldReward = Math.max(2, Math.round(goldReward * 0.70));
    const _kHt = (killer && !killer.isSoldier && killer.heroTreeFx) ? killer.heroTreeFx : null;
    const _tiltP = (getTechBonuses().tiltGoldChance || 0) + ((_kHt && _kHt.killGold) || 0);
    if (_tiltP > 0 && Math.random() < _tiltP) {
      goldReward += 2;
      if (Math.random() < 0.25) addFloatText(e.x, e.y - 54, "🥺歪頭討錢+💰2", "#ffe478", 12, false);
    }
    state.gold += goldReward;
    state.goldEarnedB += goldReward;
    if (state.gameMode === "A" || def.boss || e.isRival || state.enemies.length <= 16) addFloatText(e.x, e.y - 28, `+💰${goldReward}`, "#ffdf6e", 12.5, false);
    addSparks(e.x, e.y - 26, def.boss ? "#ff8844" : "#f6c95b", def.boss ? 22 : 6);

    // 🍖 鮮肉掉落（永久存進主公倉庫！）
    const isA = state.gameMode === "A";
    const meatChance = isA
      ? Math.min(0.28, (def.meatRate || 0.08) * (def.boss ? 0.55 : 0.16))
      : Math.min(1.0, (def.meatRate || 0.08) * (hasRelic("r_meat") ? 1.45 : 1.0));
    if (Math.random() < meatChance) {
      const mAmt = isA
        ? (def.boss ? Math.max(1, Math.round((def.meatVal || 10) * 0.20)) : 1)
        : Math.max(1, Math.round((def.meatVal || 1) * (hasRelic("r_meat") ? 1.5 : 1.0)));
      addLordMeat(mAmt);
      addFloatText(e.x, e.y - 54, `+🍖${mAmt}`, "#ff9e5e", def.boss ? 16 : 12.5, !!def.boss);
      if (def.boss) playSfx("meat");
    }

    if (killer && !killer.isSoldier) {
      const rGain = (def.boss ? 9 : 0.35) * (hasRelic("r_rage") ? 1.45 : 1.0) * (state.feastTimer > 0 ? 1.8 : 1.0);
      killer.rage = Math.min(100, (killer.rage || 0) + rGain);
    }
    if (e.isRival) {
      const mRival = state.gameMode === "A" ? Math.max(2, Math.round((def.meatVal || 22) * 0.16)) : Math.round((def.meatVal || 22) * (hasRelic("r_meat") ? 1.5 : 1.0));
      addLordMeat(mRival);
      if (def.trophy && !state.trophies.includes(def.trophy.id)) {
        state.trophies.push(def.trophy.id);
        recalcBondsAndStats();
        showToast(`🏆 擊退宿敵 ${def.name}！獲得【${def.trophy.icon}${def.trophy.name}】＋🍖${mRival}`, "cardDrop");
      } else {
        showToast(`🏆 擊退宿敵 ${def.name}！+💰${goldReward} · +🍖${mRival}鮮肉！`, "cardDrop");
      }
      playSfx("meat");
      // 記錄模式 A 擊退宿敵（嚴格限定模式 A 才解鎖 B 模式討伐目標！）
      if (state.gameMode === "A" && activeLordName && lordsMap[activeLordName]) {
        const lObjR = lordsMap[activeLordName];
        ensureLordEquipData(lObjR);
        if (e.type !== "rival_lubu" && e.type !== "rival_demon_guanyu") {
          if (!lObjR.seenRivalsA.includes(e.type)) lObjR.seenRivalsA.push(e.type);
          if (!lObjR.defeatedRivals.includes(e.type)) {
            lObjR.defeatedRivals.push(e.type);
            showToast(`🎯 已解鎖 B 模式討伐目標【${def.name}】！`, "cardDrop", true);
          }
        }
        persistLordsLocal();
      }
      // 解鎖此宿敵專武進「模式 B 刷寶池」！
      if (activeLordName && lordsMap[activeLordName] && Array.isArray(def.dropEquip)) {
        ensureLordEquipData(lordsMap[activeLordName]);
        for (const eid of def.dropEquip) {
          if (!lordsMap[activeLordName].unlockedEquips.includes(eid)) lordsMap[activeLordName].unlockedEquips.push(eid);
        }
        persistLordsLocal();
      }
      if (state.gameMode === "B") {
        // 💎 v9.6 防浮濫收緊：中途名將每場最多掉 1 件（僅限狗狗奇趣裝／過渡與史詩坐騎兵法，絕不偷噴傳說專武！）
        const _bDiffR = getActiveModeBDiff();
        const _rDropP = (_bDiffR.rivalDrop || 0.08) * (devCfg.dropMul || 1.0);
        if ((state.midDropCountB || 0) < 1 && Math.random() < _rDropP) {
          state.midDropCountB = (state.midDropCountB || 0) + 1;
          const midPool = _bDiffR.id === "normal"
            ? [...DOG_FUN_IDS, "eq_w_shred", "eq_w_blood", "eq_w_bow_std", "eq_w_fan_std", "eq_m_zhuafeng", "eq_b_jinfan"]
            : [...DOG_FUN_IDS, "eq_m_jueying", "eq_m_dilu", "eq_b_firebook", "eq_b_shadow", "eq_b_mengde", "eq_b_taiping"];
          const dropId = pickWeightedEquipFromPool(midPool);
          const dropRes = grantEquipItem(dropId, { diffBias: _bDiffR.id, dropX: e.x, dropY: e.y });
          if (dropRes) {
            const tag = dropRes.dismantled ? "滿★自動拆" : (dropRes.isNew ? "NEW!" : `★${dropRes.star}`);
            showLootToast(dropRes.def, tag, "🎁 敵將戰利品袋掉寶！");
          }
        }
      } else {
        if (Math.random() < 0.10) addLordIron(1);
        if (Math.random() < 0.002) {
          const dropId = rollRandomEquip("boss", def.dropEquip);
          const dropRes = grantEquipItem(dropId, { diffBias: "normal" });
          if (dropRes) {
            const tag = dropRes.dismantled ? "拆🧩2🔩8" : (dropRes.isNew ? "NEW!" : `★${dropRes.star}`);
            showLootToast(dropRes.def, tag, "🌟 彩蛋掉寶！");
          }
        } else {
          showToast(`🏆 擊退 ${def.name}！已解鎖 B 模式刷寶池`);
        }
      }
    } else if (def.boss) {
      if (state.gameMode === "B") { if (Math.random() < 0.65) { addLordShards(1); addLordIron(1); } } else if (Math.random() < 0.10) { addLordIron(1); }
      const _bDropP = state.gameMode === "A" ? 0.001 : 0;
      if (Math.random() < _bDropP) {
        const dropId = rollRandomEquip("boss");
        const dropRes = grantEquipItem(dropId);
        if (dropRes) {
          const tag = dropRes.maxedMeat ? `換🍖+${dropRes.maxedMeat}` : (dropRes.isNew ? "新!" : `★${dropRes.star}`);
          showLootToast(dropRes.def, tag, "🏆 彩蛋！頭目掉寶！");
        }
      } else {
        showToast(`🏆 斬殺 ${def.name}！+💰${goldReward}`);
      }
    }
  }

  // 索敵邏輯
  function pickTarget(t) {
    const cands = [];
    const activeDuelB = (state.gameMode === "B" && state.duel && state.duel.phase === "active") ? state.duel : null;
    const unitInDuel = activeDuelB ? isUnitInActiveDuel(t) : false;
    for (const e of state.enemies) {
      if (e.dead || e.spawnInvuln > 0) continue;
      if (activeDuelB) {
        if (unitInDuel && e.id !== activeDuelB.enemyId) continue;
        if (!unitInDuel && e.id === activeDuelB.enemyId) continue;
      }
      if (e.stealth && !e.revealed && !t.canSeeStealth) continue;
      if ((getEnemyDef(e.type) || {}).flying && !canUnitHitFlying(t)) continue;
      const vRngMul = (state.volleyOrderTimer > 0 && ((getUnitDef(t.heroId) || {}).row === "back")) ? 1.22 : 1.0;
      if (Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange * vRngMul) cands.push(e);
    }
    if (!cands.length) return null;
    if (state.gameMode === "B" && t.isSoldier && t.heroId === "soldier_spear" && (state.chargeOrderTimer || 0) > 0) {
      const backE = cands.filter(e => e.type === "fox" || e.type === "crow" || e.type === "snake" || e.type === "rival_simayi" || e.type === "rival_zhouyu");
      if (backE.length) return backE.sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
    }
    if (state.gameMode === "B" && (state.sniperVolleyTimer || 0) > 0 && ((getUnitDef(t.heroId) || {}).row === "back")) {
      return [...cands].sort((a, b) => {
        const scoreE = (x) => {
          const dX = getEnemyDef(x.type) || {};
          return (x.hp / Math.max(1, x.maxHp)) * 100 - (x.isRival || dX.boss ? 28 : 0) - (dX.flying ? 24 : 0) - (state.enemyTacticActive === "charge" ? 20 : 0);
        };
        return scoreE(a) - scoreE(b);
      })[0];
    }
    if (t.heroId === "lumeng") {
      const pri = cands.filter(e => (getEnemyDef(e.type) || {}).healer || (getEnemyDef(e.type) || {}).special || e.isRival);
      if (pri.length) return pri.sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
    } else if (t.heroId === "luxun") {
      const burning = cands.filter(e => e.burnTimer > 0);
      if (burning.length) return burning.sort((a, b) => b.progress - a.progress)[0];
    } else if (t.heroId === "zhangfei" || t.heroId === "xuchu") {
      const hl = cands.filter(e => (getEnemyDef(e.type) || {}).healer);
      if (hl.length) return hl.sort((a, b) => b.progress - a.progress)[0];
    } else if (t.heroId === "huangzhong" || t.heroId === "taishici" || t.heroId === "soldier_archer") {
      const flyers = cands.filter(e => (getEnemyDef(e.type) || {}).flying);
      if (flyers.length) return flyers.sort((a, b) => b.progress - a.progress)[0];
    }
    cands.sort((a, b) => b.progress - a.progress);
    return cands[0];
  }

  function fireUnit(t, target) {
    const u = getUnitDef(t.heroId);
    t.atkCount++;
    t.atkAnim = 1.0;
    t.facing = target.x >= t.x ? 1 : -1;

    const critBonusM = (state.monarchModTimer > 0 ? state.monarchModCrit : 0) + ((state.chargeOrderTimer > 0 && (u.row === "front" || u.row === "mid")) ? 0.35 : 0) + ((t.monCritTimer || 0) > 0 ? 1.0 : 0) + ((t.wineBuffTimer || 0) > 0 ? 0.45 : 0) - ((t.puffedTimer || 0) > 0 ? 0.15 : 0);
    const isCrit = Math.random() < Math.min(0.95, (t.effCrit || 0) + critBonusM);
    // 🎯 v6.0 弱點打擊系統（遠程弓手與中排高機率瞄準敵軍弱點：背對／追別人／破甲／奶媽 → 1.65倍破防爆閃！）
    const isWeakCand = (u.row === "back" || u.row === "mid");
    const targetExposed = (target.armorBrokenTimer > 0) || (target.facing * (t.x - target.x) < 0) || !!(getEnemyDef(target.type) || {}).healer || (target.flankArcher);
    const volleyForceWeak = (state.volleyOrderTimer > 0 && u.row === "back");
    const weakChance = volleyForceWeak ? 1.0 : (isWeakCand ? (targetExposed ? 0.44 : 0.26) : 0.12);
    const isWeakHit = Math.random() < weakChance;
    let baseDmg = t.effDmg * (isCrit ? (t.effCritMult + ((t.monCritTimer || 0) > 0 ? 0.40 : 0)) : 1);
    if (isWeakHit) {
      baseDmg *= 1.65;
      /* v7.8 破防交由專職破甲／破魔武將與🛡️破軍強化，取消人人免費破甲！ */
      target.armorBreakVal = Math.max(target.armorBreakVal || 0, 0.50);
      state.skillFx.push({ kind: "weakPoint", x: target.x, y: target.y - 28, life: 0.26, maxLife: 0.26 });
      if (isCrit && Math.random() < 0.35) addFloatText(target.x, target.y - 54, "🎯弱點", "#ffe66d", 12, false);
    }
    if ((t.monFireTimer || 0) > 0) {
      applyBurn(target, Math.max(22, t.effDmg * 0.45), 4.2, t, 85);
    }
    // 👁️ v7.4 軍師每 3 擊發出「破妄脈衝」偵測 265px 內潛行怪 4 秒（不再永久無腦免費全圖反隱）
    if (u.trueSight && t.atkCount % 3 === 0) {
      state.skillFx.push({ kind: "detectPulse", x: t.x, y: t.y - 20, radius: 265, life: 0.42, maxLife: 0.42 });
      for (const se of state.enemies) {
        if (!se.dead && se.stealth && Math.hypot(se.x - t.x, se.y - t.y) <= 265) {
          se.revealed = true; se.revealTimer = Math.max(se.revealTimer, 4.2);
          addFloatText(se.x, se.y - 56, "👁️破妄現形!", "#8ceeff", 13, true);
        }
      }
    }
    const aimAngle = Math.atan2((target.y - 26) - (t.y - 40), target.x - t.x);

    // ---- 3 種普通犬兵攻擊 ----
    if (t.heroId === "soldier_shield") {
      const rad = (u.splash || 68) + (t.tier - 1) * 10;
      state.skillFx.push({ kind: "shieldBash", x: target.x, y: target.y - 22, angle: aimAngle, radius: rad * 0.72, life: 0.25, maxLife: 0.25 });
      let hits = 0;
      for (const e of state.enemies) {
        if (e.dead || (getEnemyDef(e.type) || {}).flying || hits >= (u.maxTargets || 4)) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          if (t.effArmorBreak > 0) { e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 4.0); e.armorBreakVal = Math.max(e.armorBreakVal, t.effArmorBreak); }
          if (t.effAntiHeal > 0) { e.antiHealTimer = Math.max(e.antiHealTimer, 4.0); e.antiHealPct = Math.max(e.antiHealPct, t.effAntiHeal); }
          if (t.effStunBonus > 0 && Math.random() < t.effStunBonus) applyStun(e, 0.75);
          damageEnemy(e, baseDmg * (e.id === target.id ? 1 : 0.72), "phys", t, isCrit && e.id === target.id, { silent: e.id !== target.id });
          hits++;
        }
      }
      return;
    }

    if (t.heroId === "soldier_spear") {
      const distT = Math.hypot(target.x - t.x, (target.y - 26) - (t.y - 40));
      state.skillFx.push({ kind: "spearThrust", x: t.x, y: t.y - 40, angle: aimAngle, len: Math.max(85, distT + 42), life: 0.18, maxLife: 0.18 });
      const ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
      let hits = 0;
      for (const e of state.enemies) {
        if (e.dead || (getEnemyDef(e.type) || {}).flying || hits >= (t.effPierce || 2)) continue;
        const rx = e.x - t.x, ry = (e.y - 26) - (t.y - 40);
        const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
        if (e.id === target.id || (proj > 0 && proj <= distT + 75 && perp <= 36)) {
          const isSpearChargeB = (state.gameMode === "B" && state.chargeOrderTimer > 0);
          if (isSpearChargeB) {
            e.armorBrokenTimer = Math.max(e.armorBrokenTimer || 0, 4.5);
            e.armorBreakVal = Math.max(e.armorBreakVal || 0, 0.60);
            knockbackEnemy(e, 62);
          }
          const chargeMul = isSpearChargeB ? 1.45 : 1.0;
          damageEnemy(e, baseDmg * chargeMul * (hits === 0 ? 1 : 0.76), "phys", t, (isCrit || isSpearChargeB) && hits === 0, { silent: hits > 0, shredShield: t.tier >= 2 || isSpearChargeB });
          if (t.tier >= 5 && hits === 0 && !e.dead && Math.random() < 0.30) {
            damageEnemy(e, baseDmg * 0.70, "phys", t, false, { silent: true, shredShield: true });
          }
          hits++;
        }
      }
      return;
    }

    if (t.heroId === "soldier_archer") {
      const shots = t.effMultiShot || 1;
      const cands = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0 && (!e.stealth || e.revealed || t.canSeeStealth) && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange)
        .sort((a, b) => b.progress - a.progress);
      for (let i = 0; i < Math.min(shots, cands.length); i++) {
        const tgt = cands[i];
        state.projectiles.push({
          x: t.x, y: t.y - 42, target: tgt, tx: tgt.x, ty: tgt.y - 26,
          speed: 560, color: t.tier >= 3 ? "#ff8838" : "#70d6ff", size: t.tier >= 3 ? 6 : 4.5,
          dmg: baseDmg * (i === 0 ? 1 : 0.80), dmgType: "phys", isCrit: isCrit && i === 0,
          tower: t, fireSplash: t.tier >= 3 ? 58 : 0, slowOnHit: t.tier >= 2 ? 0.22 : 0,
          shockOnHit: !!t.soldierShock, vulnOnHit: t.tier >= 4 ? 1.25 : 1, trail: [{ x: t.x, y: t.y - 42 }]
        });
      }
      return;
    }

    // ---- v5.1 魏・蜀・吳 18 位戰鬥犬武將攻擊 ＋ 裝備自帶特殊技能觸發！----
    if (u.isSupport) return;

    if (hasEquipFx(t, "armor_pen_air") && ((getEnemyDef(target.type) || {}).flying || (getEnemyDef(target.type) || {}).boss || target.isRival)) {
      damageEnemy(target, t.effDmg * (t.effCritMult - 1) * 0.55, "phys", t, true, { silent: true, noCombo: true, shredShield: true });
    }
    if (hasEquipFx(t, "bleed_frenzy")) {
      target.bleedTimer = Math.max(target.bleedTimer || 0, 4.5);
      target.bleedDps = Math.max(target.bleedDps || 0, t.effDmg * 0.45);
      if (isCrit) t.frenzyTimer = Math.max(t.frenzyTimer || 0, 3.0);
    }
    if (hasEquipFx(t, "anti_heal")) {
      target.antiHealTimer = Math.max(target.antiHealTimer || 0, 4.5);
      target.antiHealPct = Math.max(target.antiHealPct || 0, 0.85);
    }
    if (hasEquipFx(t, "stun_break")) {
      target.armorBrokenTimer = Math.max(target.armorBrokenTimer || 0, 5.0);
      target.armorBreakVal = Math.max(target.armorBreakVal || 0, 0.65);
      if (Math.random() < 0.26) applyStun(target, 0.80);
    }
    if (hasEquipFx(t, "fire_spread")) applyBurn(target, t.effDmg * 0.65, 5.0, t, 105);
    if (hasEquipFx(t, "shadow_curse")) applyCurse(target, t.effDmg * 0.68, 5.0, t);
    if (hasEquipFx(t, "fire_detonate") && target.burnTimer > 0 && t.heroId !== "luxun") triggerFireDetonate(target, t, 1.55, false);
    if (hasEquipFx(t, "lava_zone")) {
      target.antiHealTimer = Math.max(target.antiHealTimer || 0, 5.0); target.antiHealPct = 1.0; target.reverseHealSource = t;
      const exL = state.groundZones.filter(z => z.kind === "lava" && z.ownerId === t.id);
      if (exL.length >= 2) state.groundZones.splice(state.groundZones.indexOf(exL[0]), 1);
      state.groundZones.push({ id: state.nextEntityId++, kind: "lava", ownerId: t.id, owner: t, x: target.x, y: target.y - 6, r: 78, life: 3.5, tick: 0.1 });
    }
    if (hasEquipFx(t, "frost_zone")) {
      const prevF = state.groundZones.findIndex(z => z.kind === "frost" && z.ownerId === t.id);
      if (prevF !== -1) state.groundZones.splice(prevF, 1);
      state.groundZones.push({ id: state.nextEntityId++, kind: "frost", ownerId: t.id, owner: t, x: target.x, y: target.y - 4, r: 92, life: 4.0, tick: 0.1 });
      if (t.atkCount % 3 === 0) {
        state.skillFx.push({ kind: "frostNova", x: target.x, y: target.y - 14, radius: 92, life: 0.30, maxLife: 0.30 });
        for (const fe of state.enemies) if (!fe.dead && Math.hypot(fe.x - target.x, fe.y - target.y) <= 95) applyStun(fe, 1.0);
      }
    }
    if (hasEquipFx(t, "bagua_zone")) {
      const prevB = state.groundZones.findIndex(z => z.kind === "bagua" && z.ownerId === t.id);
      if (prevB !== -1) state.groundZones.splice(prevB, 1);
      state.groundZones.push({ id: state.nextEntityId++, kind: "bagua", ownerId: t.id, owner: t, x: target.x, y: target.y - 4, r: 94, life: 4.0, tick: 0.1 });
    }
    if (hasEquipFx(t, "dragon_wave") && t.atkCount % 3 === 0) {
      state.skillFx.push({ kind: "bladeWave", x: target.x, y: target.y - 24, angle: aimAngle, dist: 220, life: 0.34, maxLife: 0.34 });
      const ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
      let wHits = 0;
      for (const oe of state.enemies) {
        if (oe.dead || wHits >= 8) continue;
        const rx = oe.x - target.x, ry = oe.y - target.y;
        const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
        if (proj >= -10 && proj <= 220 && perp <= 54) {
          oe.armorBrokenTimer = Math.max(oe.armorBrokenTimer, 5.0); oe.armorBreakVal = Math.max(oe.armorBreakVal, 0.65);
          oe.magBrokenTimer = Math.max(oe.magBrokenTimer, 5.0); oe.magBreakVal = Math.max(oe.magBreakVal, 0.45);
          damageEnemy(oe, t.effDmg * 1.30, "true", t, false, { silent: true, shredShield: true, noCombo: true }); wHits++;
        }
      }
    }
    if (hasEquipFx(t, "starfall") && t.atkCount % 3 === 0) {
      const high = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0).sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield)).slice(0, 2);
      for (const he of high) {
        state.skillFx.push({ kind: "starfall", x: he.x, y: he.y - 14, life: 0.36, maxLife: 0.36 });
        damageEnemy(he, t.effDmg * 1.85, "true", t, true, { silent: true, noCombo: true });
      }
    }
    if (hasEquipFx(t, "water_kb") && t.atkCount % 3 === 0) {
      state.skillFx.push({ kind: "waterVortex", x: target.x, y: target.y - 16, radius: 95, life: 0.38, maxLife: 0.38 });
      for (const we of state.enemies) {
        if (!we.dead && Math.hypot(we.x - target.x, we.y - target.y) <= 98) {
          knockbackEnemy(we, 38);
          we.slowTimer = Math.max(we.slowTimer, 3.0); we.slowFactor = Math.max(we.slowFactor, 0.42);
        }
      }
    }
    if (hasEquipFx(t, "steady_charge") && t.atkCount % 4 === 0) {
      addRing(target.x, target.y - 16, 85, "#ffe078", 3.5);
      for (const ce of state.enemies) if (!ce.dead && ce.id !== target.id && Math.hypot(ce.x - target.x, ce.y - target.y) <= 85) {
        damageEnemy(ce, t.effDmg * 0.60, "phys", t, false, { silent: true, noCombo: true });
      }
    }
    // 🐾 v9.6 六件狗狗奇趣裝備實戰實景特效！
    if (hasEquipFx(t, "dog_bone_frenzy") && Math.random() < 0.15) {
      t.boneFrenzyTimer = 4.0;
      t.hp = Math.min(t.maxHp, t.hp + Math.round(t.maxHp * 0.08));
      addRing(t.x, t.y - 20, 62, "#ffe066", 3.5);
      addFloatText(t.x, t.y - 84, "🦴 啃骨暴走! 速+45%", "#ffe66d", 14.5, true);
      playSfx("meat");
    }
    if (hasEquipFx(t, "dog_frisbee") && t.atkCount % 5 === 0 && !target.dead) {
      // 🥏 甩出真正會飛來飛去 4 連彈射的旋轉飛盤！
      state.projectiles.push({
        x: t.x, y: t.y - 38, target, tx: target.x, ty: target.y - 24,
        speed: 540, color: "#66f5e0", size: 10, dmg: Math.max(36, t.effDmg * 0.95), dmgType: "phys",
        isCrit: false, tower: t, isFrisbee: true,
        bouncesLeft: 3, hitIds: new Set(), armorBreakOnHit: 0.45,
        trail: [{ x: t.x, y: t.y - 38 }]
      });
      addFloatText(t.x, t.y - 78, "🥏 飛盤出擊!", "#7cf5ff", 14, true);
      playSfx("arrow");
    }
    if (hasEquipFx(t, "dog_chicken") && (t.chickenCd || 0) <= 0 && Math.random() < 0.16) {
      t.chickenCd = 4.5;
      state.skillFx.push({ kind: "chickenScream", x: t.x + 28, y: t.y - 20, radius: 165, life: 0.65, maxLife: 0.65 });
      addFloatText(t.x, t.y - 88, "🐔 嗷嗚—!!", "#ffe066", 18, true);
      playSfx("panic");
      for (const ce of state.enemies) {
        if (!ce.dead && ce.spawnInvuln <= 0 && Math.hypot(ce.x - t.x, ce.y - t.y) <= 165) {
          applyStun(ce, 1.2);
          if (!ce.isRival && !(getEnemyDef(ce.type) || {}).boss && Math.random() < 0.30) ce.panicTimer = 2.6;
        }
      }
    }
    if (hasEquipFx(t, "double_strike") && Math.random() < 0.20 && !target.dead) {
      state.skillFx.push({ kind: "spearThrust", x: t.x, y: t.y - 42, angle: aimAngle, len: 120, life: 0.16, maxLife: 0.16 });
      damageEnemy(target, baseDmg * 0.80, "phys", t, false, { silent: true, noCombo: true });
    }

    if (t.heroId === "guanyu") {
      const isDragon = t.atkCount % (hasSkill(t, 9, "B") ? 2 : 3) === 0;
      const rad = (u.splash + (hasSkill(t, 3, "B") ? 22 : 0)) * (isDragon ? 1.32 : 1.0);
      state.skillFx.push({ kind: "crescent", x: target.x, y: target.y - 26, angle: aimAngle, radius: rad * 0.74, dragon: isDragon, life: 0.30, maxLife: 0.30 });
      const _et = (t.treeFx && t.treeFx.extraTargets) || 0;
      const cap = state.gameMode === "A" ? ((isDragon ? 5 : 4) + _et) : ((u.maxTargets || 6) + 6 + _et + (isDragon ? 3 : 0));
      let hits = 0;
      for (const e of state.enemies) {
        if (e.dead || (getEnemyDef(e.type) || {}).flying || hits >= cap) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          const isMain = e.id === target.id;
          // 🌊 v9.7 關羽純化為範圍清海（移除普攻免費破甲，把破甲留給破甲專職將！）
          if (hasSkill(t, 3, "B")) { e.vulnTimer = Math.max(e.vulnTimer, 4.5); e.vulnMult = Math.max(e.vulnMult, 1.20); }
          if (isDragon && hasSkill(t, 9, "B") && e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 5.0); }
          if (isDragon && hasSkill(t, 6, "B")) { e.slowTimer = Math.max(e.slowTimer, 3.2); e.slowFactor = Math.max(e.slowFactor, 0.45); knockbackEnemy(e, 28); }
          let hitCrit = isCrit && isMain;
          let hitDmg = baseDmg * (isDragon ? (isMain ? 1.45 : 1.0) : (isMain ? 1.0 : 0.72));
          if (hasSkill(t, 3, "A") && e.hp / e.maxHp >= 0.70) { hitCrit = true; hitDmg = t.effDmg * 2.40 * (isMain ? 1.0 : 0.75); }
          damageEnemy(e, hitDmg, (isDragon && hasSkill(t, 6, "A")) ? "true" : "phys", t, hitCrit, { silent: !isMain, shredShield: false });
          hits++;
        }
      }
      if (isDragon) {
        if (hasSkill(t, 6, "B")) state.skillFx.push({ kind: "waterVortex", x: target.x, y: target.y - 16, radius: rad * 0.95, life: 0.42, maxLife: 0.42 });
        else addRing(target.x, target.y - 24, rad, "#4dffaa", 4);
        target.antiHealTimer = Math.max(target.antiHealTimer || 0, 5.0); target.antiHealPct = 1.0;
      if (hasSkill(t, 6, "A")) {
          state.skillFx.push({ kind: "bladeWave", x: target.x, y: target.y - 24, angle: aimAngle, dist: 215, life: 0.34, maxLife: 0.34 });
          const ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
          let wHits = 0;
          for (const oe of state.enemies) {
            if (oe.dead || oe.id === target.id || wHits >= 8) continue;
            const rx = oe.x - target.x, ry = oe.y - target.y;
            const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
            if (proj > 12 && proj <= 220 && perp <= 54) { damageEnemy(oe, t.effDmg * 1.15, "true", t, false, { silent: true, shredShield: true }); wHits++; }
          }
        }
      }
      return;
    }

    if (t.heroId === "zhaoyun") {
      const maxRamp = hasSkill(t, 6, "B") ? 16 : 10;
      if (t.rampTargetId === target.id) t.rampStacks = Math.min(maxRamp, t.rampStacks + 1);
      else { t.rampTargetId = target.id; t.rampStacks = 0; }
      const distT = Math.hypot(target.x - t.x, (target.y - 28) - (t.y - 44));
      const pierceExt = hasSkill(t, 9, "B") ? 1.40 : 1.0;
      const maxP = state.gameMode === "A" ? (hasTactic("tc_ricochet") ? 2 : 1) : ((u.pierce || 4) + (t.level >= 8 ? 2 : 0) + (t.ultFrenzyTimer > 0 ? 4 : 0) + (t.buffs.some(b => b.text.includes("龍膽")) ? 2 : 0));
      const doSpearLine = (ang, dmgMul, silentAll) => {
        const len = Math.max(95, (distT + 48) * pierceExt);
        state.skillFx.push({ kind: "spearThrust", x: t.x, y: t.y - 44, angle: ang, len, life: 0.18, maxLife: 0.18 });
        let hc = 0; const ux = Math.cos(ang), uy = Math.sin(ang);
        for (const e of state.enemies) {
          if (e.dead || hc >= maxP) continue;
          const rx = e.x - t.x, ry = (e.y - 28) - (t.y - 44);
          const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
          if ((ang === aimAngle && e.id === target.id) || (proj > 0 && proj <= len + 25 && perp <= 40)) {
            if (hasSkill(t, 6, "B")) { e.vulnTimer = Math.max(e.vulnTimer, 3.0); e.vulnMult = Math.max(e.vulnMult, 1.35); }
            damageEnemy(e, baseDmg * dmgMul * (hc === 0 ? 1 : 0.78), "phys", t, isCrit && hc === 0 && !silentAll, { silent: silentAll || hc > 0, shredShield: true });
            if (hasSkill(t, 9, "A")) damageEnemy(e, baseDmg * 0.30, "lightning", t, false, { silent: true, noCombo: true });
            hc++;
          }
        }
      };
      if (hasSkill(t, 3, "A") && t.atkCount % 4 === 0) { doSpearLine(aimAngle - 0.28, 0.85, true); doSpearLine(aimAngle, 1.05, false); doSpearLine(aimAngle + 0.28, 0.85, true); }
      else doSpearLine(aimAngle, 1.0, false);
      if (hasSkill(t, 6, "A") && t.rampStacks >= 5 && !target.dead) doSpearLine(aimAngle + (Math.random() - 0.5) * 0.14, 0.65, true);
      if (hasSkill(t, 9, "A") && Math.random() < 0.35 && !target.dead) doSpearLine(aimAngle, 0.90, true);
      return;
    }

    if (t.heroId === "zhangfei") {
      const rad = u.splash * (hasSkill(t, 3, "B") ? 1.25 : 1.0);
      state.skillFx.push({ kind: "groundSlam", x: target.x, y: target.y - 8, radius: rad, seed: Math.random() * 3, life: 0.36, maxLife: 0.36 });
      const _etZ = (t.treeFx && t.treeFx.extraTargets) || 0;
      const cap = state.gameMode === "A" ? (3 + _etZ) : ((u.maxTargets || 6) + _etZ);
      let hits = 0, stunnedAny = false;
      for (const e of state.enemies) {
        if (e.dead || (getEnemyDef(e.type) || {}).flying || hits >= cap) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          e.antiHealTimer = Math.max(e.antiHealTimer, hasSkill(t, 3, "B") ? 6.5 : 5.0);
          e.antiHealPct = Math.max(e.antiHealPct, hasSkill(t, 3, "B") ? 1.0 : 0.80);
          if (hasSkill(t, 3, "B")) e.reverseHealSource = t;
          if (hasSkill(t, 6, "B")) { e.slowTimer = Math.max(e.slowTimer, 3.2); e.slowFactor = Math.max(e.slowFactor, 0.42); e.stunBonusVuln = Math.max(e.stunBonusVuln || 0, 0.30); }
          const _zfDur = 0.90 * (1 + ((t.treeFx && t.treeFx.ccDurAdd) || 0));
          if (Math.random() < Math.min(0.85, (u.stunChance || 0.28) + ((t.treeFx && t.treeFx.stunChanceAdd) || 0))) { applyStun(e, _zfDur); stunnedAny = true; }
          if (t.treeFx && t.treeFx.ccKnockback && (t.atkCount % 3 === 0)) knockbackEnemy(e, t.treeFx.ccKnockback);
          damageEnemy(e, baseDmg * (e.id === target.id ? 1 : 0.72), "phys", t, isCrit && e.id === target.id, { silent: e.id !== target.id });
          if (hasSkill(t, 9, "B")) t.rage = Math.min(100, (t.rage || 0) + 1.5);
          hits++;
        }
      }
      if (hasSkill(t, 6, "A")) {
        const ex = state.groundZones.filter(z => z.kind === "lava" && z.ownerId === t.id);
        if (ex.length >= 2) state.groundZones.splice(state.groundZones.indexOf(ex[0]), 1);
        state.groundZones.push({ id: state.nextEntityId++, kind: "lava", ownerId: t.id, owner: t, x: target.x, y: target.y - 6, r: 78, life: 3.5, tick: 0.1 });
      }
      if (hasSkill(t, 9, "A") && stunnedAny) {
        addRing(target.x, target.y - 10, rad * 1.15, "#ff7840", 4.5);
        for (const e of state.enemies) if (!e.dead && Math.hypot(e.x - target.x, e.y - target.y) <= rad * 1.12) damageEnemy(e, t.effDmg * 0.55, "phys", t, false, { silent: true, noCombo: true });
      }
      if ((hasSkill(t, 3, "A") || t.adjTaoyuan) && t.atkCount % 4 === 0) {
        addRing(t.x, t.y, t.effRange, "#ff8b4d", 5);
        for (const e of state.enemies) if (!e.dead && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) {
          if (e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 5.0); }
          if (hasSkill(t, 3, "A")) { knockbackEnemy(e, 38); applyStun(e, 0.90); }
        }
      }
      return;
    }

    if (t.heroId === "machao") {
      if (isCrit && hasSkill(t, 3, "B")) t.frenzyTimer = 3.0;
      const isCharge = t.atkCount % (hasSkill(t, 9, "B") ? 2 : 3) === 0;
      const distT = Math.hypot(target.x - t.x, (target.y - 26) - (t.y - 42));
      const len = Math.max(105, distT + 55);
      state.skillFx.push({ kind: "spearThrust", x: t.x, y: t.y - 42, angle: aimAngle, len, life: 0.22, maxLife: 0.22 });
      const maxP = state.gameMode === "A" ? (hasTactic("tc_ricochet") ? 2 : 1) : ((u.pierce || 4) + (t.buffs.some(b => b.text.includes("龍膽")) ? 2 : 0));
      const ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
      let hc = 0;
      for (const e of state.enemies) {
        if (e.dead || hc >= maxP) continue;
        const rx = e.x - t.x, ry = (e.y - 26) - (t.y - 42);
        const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
        if (e.id === target.id || (proj > 0 && proj <= len + 25 && perp <= 42)) {
          e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 5.0); e.armorBreakVal = Math.max(e.armorBreakVal, (isCharge && hasSkill(t, 3, "A")) ? 0.70 : 0.50);
          if (isCharge && hasSkill(t, 3, "A")) {
            knockbackEnemy(e, 36);
            if (hasSkill(t, 6, "A")) { e.slowTimer = Math.max(e.slowTimer, 3.0); e.slowFactor = Math.max(e.slowFactor, 0.40); e.vulnTimer = Math.max(e.vulnTimer, 3.0); e.vulnMult = Math.max(e.vulnMult, 1.35); }
          }
          const mul = isCharge && hasSkill(t, 9, "B") ? 1.85 : (isCharge ? 1.35 : 1.0);
          damageEnemy(e, baseDmg * mul * (hc === 0 ? 1 : 0.80), "phys", t, isCrit && hc === 0, { silent: hc > 0, shredShield: true });
          hc++;
        }
      }
      if (hasSkill(t, 6, "B")) {
        state.skillFx.push({ kind: "waterVortex", x: target.x, y: target.y - 16, radius: 85, life: 0.30, maxLife: 0.30 });
        for (const oe of state.enemies) if (!oe.dead && oe.id !== target.id && Math.hypot(oe.x - target.x, oe.y - target.y) <= 85) damageEnemy(oe, t.effDmg * 0.65, "phys", t, false, { silent: true, noCombo: true });
      }
      return;
    }

    if (t.heroId === "huangzhong") {
      const dist = Math.hypot(target.x - t.x, target.y - t.y);
      const farMul = hasSkill(t, 3, "A") ? (1 + Math.min(0.65, (dist / 350) * 0.65)) : 1.0;
      const forceCrit = (hasSkill(t, 3, "B") && (getEnemyDef(target.type) || {}).flying) || (hasSkill(t, 9, "A") && ((getEnemyDef(target.type) || {}).boss || target.isRival));
      const effC = forceCrit || isCrit;
      const shotDmg = t.effDmg * (effC ? t.effCritMult : 1) * farMul;
      const shots = (hasSkill(t, 9, "B") && t.atkCount % 3 === 0) ? 4 : (hasSkill(t, 3, "B") ? 2 : 1);
      const pool = shots > 1
        ? state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0 && (!e.stealth || e.revealed || t.canSeeStealth) && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange).sort((a, b) => b.progress - a.progress).slice(0, shots)
        : [target];
      for (let i = 0; i < pool.length; i++) {
        const tgt = pool[i];
        state.beams.push({ x1: t.x, y1: t.y - 42, x2: tgt.x, y2: tgt.y - 26, color: "#ffe066", width: i === 0 ? 5.2 : 3.4, jagged: false, life: 0.18, maxLife: 0.18 });
        damageEnemy(tgt, shotDmg * (i === 0 ? 1 : 0.72), "phys", t, effC && i === 0, { silent: i > 0, shredShield: true });
        if (hasSkill(t, 6, "B") && i === 0) { state.skillFx.push({ kind: "fireNova", x: tgt.x, y: tgt.y - 20, radius: 85, life: 0.28, maxLife: 0.28 }); applyBurn(tgt, t.effDmg * 0.55, 4.0, t, 80); }
        if (hasSkill(t, 6, "A") && i === 0) {
          let pc = 0;
          for (const oe of state.enemies) if (!oe.dead && oe.id !== tgt.id && Math.hypot(oe.x - tgt.x, oe.y - tgt.y) <= 95 && pc < 2) { damageEnemy(oe, shotDmg * 0.65, "phys", t, false, { silent: true, noCombo: true }); pc++; }
        }
      }
      return;
    }

    if (t.heroId === "zhuge") {
      const maxChain = u.chain + (hasSkill(t, 3, "A") ? 3 : 0) + (state.shuYuShuiActive ? 2 : 0);
      const hitSet = new Set();
      let cur = target, px = t.x, py = t.y - 48;
      for (let i = 0; i < maxChain && cur; i++) {
        hitSet.add(cur.id);
        state.beams.push({ x1: px, y1: py, x2: cur.x, y2: cur.y - 32, color: cur.onSlip ? "#aef6ff" : "#52c7ff", width: cur.onSlip ? 5.5 : 3.8, jagged: true, life: 0.24, maxLife: 0.24 });
        cur.slowTimer = Math.max(cur.slowTimer, 2.8); cur.slowFactor = Math.max(cur.slowFactor, hasSkill(t, 6, "A") ? 0.48 : 0.34);
        cur.magBrokenTimer = Math.max(cur.magBrokenTimer, 5.0); cur.magBreakVal = Math.max(cur.magBreakVal, 0.50);
        cur.shockTimer = Math.max(cur.shockTimer, 4.2); cur.shockSource = t;
        if (hasSkill(t, 6, "A") && (cur.onSlip || Math.random() < 0.15)) applyStun(cur, 0.60);
        damageEnemy(cur, baseDmg * (i === 0 ? 1 : 0.80), "lightning", t, isCrit && i === 0, { silent: i > 0 });
        if (hasSkill(t, 3, "A") && !cur.dead && Math.random() < 0.25) {
          state.beams.push({ x1: cur.x, y1: cur.y - 210, x2: cur.x, y2: cur.y - 24, color: "#aef6ff", width: 5.5, jagged: true, life: 0.26, maxLife: 0.26 });
          damageEnemy(cur, t.effDmg * 0.85, "lightning", t, false, { silent: true });
        }
        px = cur.x; py = cur.y - 32;
        let next = null, bestD = 195;
        for (const e of state.enemies) { if (e.dead || hitSet.has(e.id)) continue; const d = Math.hypot(e.x - cur.x, e.y - cur.y); if (d < bestD) { bestD = d; next = e; } }
        cur = next;
      }
      if (hasSkill(t, 3, "B")) {
        const prev = state.groundZones.findIndex(z => z.kind === "bagua" && z.ownerId === t.id);
        if (prev !== -1) state.groundZones.splice(prev, 1);
        state.groundZones.push({ id: state.nextEntityId++, kind: "bagua", ownerId: t.id, owner: t, x: target.x, y: target.y - 4, r: 92, life: 4.0, tick: 0.1 });
      }
      if (hasSkill(t, 9, "A") && t.atkCount % 3 === 0) {
        const high = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0).sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield)).slice(0, 3);
        for (const he of high) { state.skillFx.push({ kind: "starfall", x: he.x, y: he.y - 14, life: 0.36, maxLife: 0.36 }); damageEnemy(he, t.effDmg * 1.95, "true", t, true, { silent: true }); }
      }
      return;
    }

    if (t.heroId === "dianwei") {
      const rad = (u.splash || 95) * (hasSkill(t, 9, "A") ? 1.35 : 1.0);
      const isWhirl = hasSkill(t, 9, "B") && t.atkCount % 2 === 0;
      state.skillFx.push({ kind: "halberdCross", x: target.x, y: target.y - 22, radius: isWhirl ? 76 : 52, life: 0.28, maxLife: 0.28 });
      let hits = 0;
      for (const e of state.enemies) {
        if (e.dead || (getEnemyDef(e.type) || {}).flying || hits >= (state.gameMode === "A" ? (4 + ((t.treeFx && t.treeFx.extraTargets) || 0)) : ((u.maxTargets || 6) + 5 + ((t.treeFx && t.treeFx.extraTargets) || 0)))) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 4.5); e.armorBreakVal = Math.max(e.armorBreakVal, t.effArmorBreak || 0.45);
          if (hasSkill(t, 3, "B")) { e.bleedTimer = 5.0; e.bleedDps = t.effDmg * 0.45; }
          damageEnemy(e, baseDmg * (isWhirl ? 1.40 : 1.0) * (e.id === target.id ? 1 : 0.76), "phys", t, isCrit && e.id === target.id, { silent: e.id !== target.id });
          hits++;
        }
      }
      if (hasSkill(t, 6, "A") && t.atkCount % 3 === 0) {
        const far = state.enemies.find(e => !e.dead && e.id !== target.id && e.spawnInvuln <= 0 && Math.hypot(e.x - t.x, e.y - t.y) <= 320);
        if (far) { state.beams.push({ x1: t.x, y1: t.y - 38, x2: far.x, y2: far.y - 24, color: "#9eb8d9", width: 5, jagged: false, life: 0.20, maxLife: 0.20 }); damageEnemy(far, t.effDmg * 1.45, "phys", t, true, { silent: true }); }
      }
      return;
    }

    if (t.heroId === "xuchu") {
      const rad = u.splash || 98;
      state.skillFx.push({ kind: "groundSlam", x: target.x, y: target.y - 8, radius: rad, seed: Math.random() * 3, life: 0.36, maxLife: 0.36 });
      const stChance = hasSkill(t, 3, "B") ? 0.45 : u.stunChance;
      let hits = 0;
      for (const e of state.enemies) {
        if (e.dead || (getEnemyDef(e.type) || {}).flying || hits >= (state.gameMode === "A" ? (3 + ((t.treeFx && t.treeFx.extraTargets) || 0)) : ((u.maxTargets || 6) + 5 + ((t.treeFx && t.treeFx.extraTargets) || 0)))) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          e.antiHealTimer = Math.max(e.antiHealTimer, 4.5); e.antiHealPct = Math.max(e.antiHealPct, 0.75);
          if (hasSkill(t, 3, "B")) { e.slowTimer = Math.max(e.slowTimer, 3.0); e.slowFactor = Math.max(e.slowFactor, 0.45); }
          const _xcDur = 0.95 * (1 + ((t.treeFx && t.treeFx.ccDurAdd) || 0));
          if (Math.random() < Math.min(0.85, stChance + ((t.treeFx && t.treeFx.stunChanceAdd) || 0))) applyStun(e, _xcDur);
          if (t.treeFx && t.treeFx.ccKnockback && (t.atkCount % 3 === 0)) knockbackEnemy(e, t.treeFx.ccKnockback);
          if (hasSkill(t, 6, "A") && t.atkCount % 3 === 0) knockbackEnemy(e, 35);
          damageEnemy(e, baseDmg * (e.id === target.id ? 1 : 0.75), "phys", t, isCrit && e.id === target.id, { silent: e.id !== target.id, shredShield: true });
          hits++;
        }
      }
      if (hasSkill(t, 9, "A") && isCrit) {
        addRing(target.x, target.y - 8, rad * 1.15, "#ffd859", 5);
        for (const e of state.enemies) if (!e.dead && Math.hypot(e.x - target.x, e.y - target.y) <= rad * 1.15) damageEnemy(e, t.effDmg * 0.75, "true", t, false, { silent: true, noCombo: true });
      }
      return;
    }

    if (t.heroId === "xiahoudun") {
      if (hasSkill(t, 6, "B")) t.rampStacks = Math.min(10, (t.rampStacks || 0) + 1);
      const whipCrit = state.weiWhipActive && (target.armorBrokenTimer > 0 || target.slowTimer > 0);
      const effC = whipCrit || isCrit;
      const dmgVal = t.effDmg * (effC ? t.effCritMult : 1);
      const isWave = hasSkill(t, 3, "B") && t.atkCount % 3 === 0;
      state.skillFx.push({ kind: "crescent", x: target.x, y: target.y - 24, angle: aimAngle, radius: isWave ? 92 : 66, dragon: isWave, life: 0.28, maxLife: 0.28 });
      let hits = 0;
      const xCap = state.gameMode === "A" ? (hasTactic("tc_ricochet") ? 2 : 1) : ((u.maxTargets || 5) + 5);
      for (const e of state.enemies) {
        if (e.dead || hits >= xCap) continue;
        if (e.id === target.id || (xCap > 1 && Math.hypot(e.x - target.x, e.y - target.y) <= (u.splash || 82))) {
          e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 5.5); e.armorBreakVal = Math.max(e.armorBreakVal, t.effArmorBreak || 0.65);
          if (hasSkill(t, 3, "A")) { e.bleedTimer = 4.5; e.bleedDps = t.effDmg * 0.40; }
          if (hasSkill(t, 6, "A")) { e.vulnTimer = Math.max(e.vulnTimer, 4.5); e.vulnMult = Math.max(e.vulnMult, 1.30); }
          damageEnemy(e, dmgVal * (isWave ? 1.80 : 1.0) * (e.id === target.id ? 1 : 0.74), hasSkill(t, 9, "A") ? "true" : "phys", t, effC && e.id === target.id, { silent: e.id !== target.id, shredShield: true });
          hits++;
        }
      }
      return;
    }

    if (t.heroId === "zhangliao") {
      const whipCrit = state.weiWhipActive && (target.armorBrokenTimer > 0 || target.slowTimer > 0);
      const effC = whipCrit || isCrit;
      const dmgVal = t.effDmg * (effC ? t.effCritMult : 1);
      const distT = Math.hypot(target.x - t.x, (target.y - 26) - (t.y - 42));
      const maxP = state.gameMode === "A" ? (hasTactic("tc_ricochet") ? 2 : 1) : ((u.pierce || 4) + (hasSkill(t, 3, "B") ? 2 : 0));
      const doLiaoSlash = (ang, mul, silent) => {
        const len = Math.max(95, distT + 48);
        state.skillFx.push({ kind: "spearThrust", x: t.x, y: t.y - 42, angle: ang, len, life: 0.18, maxLife: 0.18 });
        let hc = 0; const ux = Math.cos(ang), uy = Math.sin(ang);
        for (const e of state.enemies) {
          if (e.dead || hc >= maxP) continue;
          const rx = e.x - t.x, ry = (e.y - 26) - (t.y - 42);
          const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
          if ((ang === aimAngle && e.id === target.id) || (proj > 0 && proj <= len + 25 && perp <= 40)) {
            if (hasSkill(t, 3, "A") && t.atkCount % 4 === 0) { knockbackEnemy(e, 42); e.slowTimer = Math.max(e.slowTimer, 3.0); e.slowFactor = Math.max(e.slowFactor, 0.40); }
            damageEnemy(e, dmgVal * mul * (hc === 0 ? 1 : 0.78), "phys", t, effC && hc === 0 && !silent, { silent: silent || hc > 0, shredShield: true });
            hc++;
          }
        }
      };
      if (hasSkill(t, 6, "A") && t.atkCount % 3 === 0) { doLiaoSlash(aimAngle - 0.28, 0.85, true); doLiaoSlash(aimAngle, 1.05, false); doLiaoSlash(aimAngle + 0.28, 0.85, true); }
      else doLiaoSlash(aimAngle, 1.0, false);
      if (hasSkill(t, 9, "A") && Math.random() < 0.35 && !target.dead) doLiaoSlash(aimAngle, 0.90, true);
      return;
    }

    if (t.heroId === "simayi") {
      const maxChain = (u.chain || 4) + (hasSkill(t, 6, "B") ? 3 : 0);
      const hitSet = new Set();
      let cur = target, px = t.x, py = t.y - 46;
      for (let i = 0; i < maxChain && cur; i++) {
        hitSet.add(cur.id);
        state.beams.push({ x1: px, y1: py, x2: cur.x, y2: cur.y - 30, color: "#a864ff", width: 4.2, jagged: true, life: 0.24, maxLife: 0.24 });
        applyCurse(cur, t.effDmg * 0.75, 5.2, t);
        cur.magBrokenTimer = Math.max(cur.magBrokenTimer, 4.5); cur.magBreakVal = Math.max(cur.magBreakVal, 0.40);
        cur.antiHealTimer = Math.max(cur.antiHealTimer, 4.5); cur.antiHealPct = Math.max(cur.antiHealPct, 0.85);
        damageEnemy(cur, baseDmg * (i === 0 ? 1 : 0.78), "true", t, isCrit && i === 0, { silent: i > 0 });
        px = cur.x; py = cur.y - 30;
        let next = null, bestD = 195;
        for (const e of state.enemies) { if (e.dead || hitSet.has(e.id)) continue; const d = Math.hypot(e.x - cur.x, e.y - cur.y); if (d < bestD) { bestD = d; next = e; } }
        cur = next;
      }
      if (hasSkill(t, 6, "B") && t.atkCount % 3 === 0) {
        state.skillFx.push({ kind: "shadowBurst", x: target.x, y: target.y - 20, radius: 105, life: 0.34, maxLife: 0.34 });
        for (const oe of state.enemies) if (!oe.dead && Math.hypot(oe.x - target.x, oe.y - target.y) <= 105) damageEnemy(oe, t.effDmg * 1.45, "true", t, false, { silent: true });
      }
      return;
    }

    if (t.heroId === "guojia") {
      const rad = (u.splash || 98) * (hasSkill(t, 9, "A") ? 1.35 : 1.0);
      state.skillFx.push({ kind: "frostNova", x: target.x, y: target.y - 14, radius: rad * 0.85, life: 0.32, maxLife: 0.32 });
      const doFreeze = hasSkill(t, 6, "A") && t.atkCount % 3 === 0;
      let hc = 0;
      for (const e of state.enemies) {
        if (e.dead || hc >= 8) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          e.slowTimer = Math.max(e.slowTimer, 3.8); e.magBrokenTimer = Math.max(e.magBrokenTimer, 5.0); e.magBreakVal = Math.max(e.magBreakVal, 0.55); e.slowFactor = Math.max(e.slowFactor, hasSkill(t, 3, "A") ? 0.50 : 0.42);
          e.vulnTimer = Math.max(e.vulnTimer, 3.8); e.vulnMult = Math.max(e.vulnMult, 1.30);
          if (hasSkill(t, 6, "B")) { e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 4.0); e.armorBreakVal = Math.max(e.armorBreakVal, 0.40); e.magBrokenTimer = Math.max(e.magBrokenTimer, 4.0); e.magBreakVal = Math.max(e.magBreakVal, 0.40); }
          if (doFreeze) applyStun(e, 1.10);
          damageEnemy(e, baseDmg * (e.id === target.id ? 1 : 0.78), "lightning", t, isCrit && e.id === target.id, { silent: e.id !== target.id });
          hc++;
        }
      }
      if (hasSkill(t, 3, "A")) {
        const prev = state.groundZones.findIndex(z => z.kind === "frost" && z.ownerId === t.id);
        if (prev !== -1) state.groundZones.splice(prev, 1);
        state.groundZones.push({ id: state.nextEntityId++, kind: "frost", ownerId: t.id, owner: t, x: target.x, y: target.y - 4, r: hasSkill(t, 9, "A") ? 120 : 92, life: 4.0, tick: 0.1 });
      }
      if (hasSkill(t, 3, "B") && target.slowTimer > 0) {
        const near = state.enemies.filter(e => !e.dead && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 170).slice(0, 3);
        for (const ne of near) { state.beams.push({ x1: target.x, y1: target.y - 24, x2: ne.x, y2: ne.y - 24, color: "#8ceeff", width: 3.5, jagged: false, life: 0.20, maxLife: 0.20 }); damageEnemy(ne, t.effDmg * 0.75, "lightning", t, false, { silent: true }); }
      }
      return;
    }

    if (t.heroId === "zhouyu") {
      const rad = (u.splash || 105) * (hasSkill(t, 3, "A") ? 1.35 : 1.0);
      const isFan = hasSkill(t, 6, "B") && t.atkCount % 3 === 0;
      state.skillFx.push({ kind: "fireNova", x: target.x, y: target.y - 18, radius: rad * (isFan ? 1.25 : 0.88), life: 0.32, maxLife: 0.32 });
      const bDps = (u.burnDps || 36) * (1 + (t.level - 1) * 0.15) * (hasSkill(t, 3, "A") ? 1.60 : 1.0);
      let hc = 0;
      for (const e of state.enemies) {
        if (e.dead || hc >= (isFan ? 10 : 6)) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          applyBurn(e, bDps, 5.2, t, hasSkill(t, 3, "A") ? 135 : 95);
          damageEnemy(e, baseDmg * (isFan ? 1.65 : 1.0) * (e.id === target.id ? 1 : 0.76), hasSkill(t, 9, "B") ? "true" : "lightning", t, isCrit && e.id === target.id, { silent: e.id !== target.id });
          hc++;
        }
      }
      if (hasSkill(t, 6, "A")) {
        const prev = state.groundZones.findIndex(z => z.kind === "fire" && z.ownerId === t.id);
        if (prev !== -1) state.groundZones.splice(prev, 1);
        state.groundZones.push({ id: state.nextEntityId++, kind: "fire", ownerId: t.id, owner: t, x: target.x, y: target.y - 6, r: 92, life: 4.0, tick: 0.1 });
      }
      return;
    }

    if (t.heroId === "luxun") {
      const targets = hasSkill(t, 3, "B")
        ? state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0 && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange).sort((a, b) => ((b.burnTimer > 0) - (a.burnTimer > 0)) || b.progress - a.progress).slice(0, 2)
        : [target];
      for (let i = 0; i < targets.length; i++) {
        const tgt = targets[i];
        state.beams.push({ x1: t.x, y1: t.y - 40, x2: tgt.x, y2: tgt.y - 26, color: "#ff7838", width: 4.5, jagged: false, life: 0.20, maxLife: 0.20 });
        damageEnemy(tgt, baseDmg * (i === 0 ? 1 : 0.85), "phys", t, isCrit && i === 0, { silent: i > 0 });
        if (!tgt.dead) {
          if (tgt.burnTimer > 0) {
            triggerFireDetonate(tgt, t, 1.70, false);
            if (hasSkill(t, 9, "A") && t.atkCount % 2 === 0 && !tgt.dead) triggerFireDetonate(tgt, t, 1.40, true);
          } else {
            applyBurn(tgt, (u.burnDps || 24) * (1 + (t.level - 1) * 0.14), 4.5, t, 0);
          }
        }
      }
      return;
    }

    if (t.heroId === "lumeng") {
      const ambushCrit = hasSkill(t, 3, "B") && ((getEnemyDef(target.type) || {}).healer || (getEnemyDef(target.type) || {}).special);
      const effC = ambushCrit || isCrit;
      const dmgVal = t.effDmg * (effC ? t.effCritMult : 1);
      state.skillFx.push({ kind: "crescent", x: target.x, y: target.y - 24, angle: aimAngle, radius: 60, dragon: effC, life: 0.26, maxLife: 0.26 });
      if (hasSkill(t, 6, "A")) {
        target.antiHealTimer = Math.max(target.antiHealTimer, 5.5); target.antiHealPct = 1.0;
        target.armorBrokenTimer = Math.max(target.armorBrokenTimer, 5.5); target.armorBreakVal = Math.max(target.armorBreakVal, 0.65);
      }
      if (hasSkill(t, 9, "B")) { target.vulnTimer = Math.max(target.vulnTimer, 4.0); target.vulnMult = Math.max(target.vulnMult, 1.28); }
      damageEnemy(target, dmgVal, "phys", t, effC, { shredShield: true });
      return;
    }

    if (t.heroId === "ganning") {
      const burnCrit = hasSkill(t, 3, "A") && target.burnTimer > 0;
      const effC = burnCrit || isCrit;
      const dmgVal = t.effDmg * (effC ? t.effCritMult : 1);
      const swings = (hasSkill(t, 6, "A") && t.atkCount % 3 === 0) ? 3 : 1;
      for (let sw = 0; sw < swings; sw++) {
        state.skillFx.push({ kind: "crescent", x: target.x, y: target.y - 22, angle: aimAngle + (sw - 1) * 0.5, radius: 68, dragon: sw === 1, life: 0.24, maxLife: 0.24 });
        let hits = 0;
        for (const e of state.enemies) {
          if (e.dead || hits >= (state.gameMode === "B" ? ((u.maxTargets || 5) + 5) : (4 + ((t.treeFx && t.treeFx.extraTargets) || 0)))) continue;
          if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= (u.splash || 84)) {
            if (Math.random() < (0.24 + ((t.treeFx && t.treeFx.stunChanceAdd) || 0))) applyStun(e, 0.85);
            if (state.wuSailArcherActive || (hasSkill(t, 3, "B") && effC)) applyBurn(e, t.effDmg * 0.45, 4.0, t, 0);
            if (hasSkill(t, 3, "B") && effC) { e.bleedTimer = 4.0; e.bleedDps = t.effDmg * 0.40; }
            damageEnemy(e, dmgVal * (sw === 0 ? 1 : 0.65) * (e.id === target.id ? 1 : 0.72), "phys", t, effC && e.id === target.id && sw === 0, { silent: sw > 0 || e.id !== target.id });
            hits++;
          }
        }
      }
      if (hasSkill(t, 9, "B")) t.hp = Math.min(t.maxHp, t.hp + t.maxHp * 0.04);
      return;
    }

    if (t.heroId === "taishici") {
      if (t.rampTargetId === target.id) t.rampStacks = Math.min(10, (t.rampStacks || 0) + 1);
      else { t.rampTargetId = target.id; t.rampStacks = 0; }
      const rampMul = hasSkill(t, 6, "A") ? (1 + t.rampStacks * 0.08) : 1.0;
      const isBurst5 = hasSkill(t, 9, "A") && Math.random() < 0.35;
      const shots = isBurst5 ? 5 : (hasSkill(t, 3, "A") ? 3 : 2);
      const cands = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0 && (!e.stealth || e.revealed || t.canSeeStealth) && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange)
        .sort((a, b) => (((getEnemyDef(b.type) || {}).flying ? 1 : 0) - ((getEnemyDef(a.type) || {}).flying ? 1 : 0)) || b.progress - a.progress);
      for (let i = 0; i < shots; i++) {
        const tgt = cands[i % cands.length] || target;
        state.projectiles.push({
          x: t.x, y: t.y - 42, target: tgt, tx: tgt.x, ty: tgt.y - 26,
          speed: 620, color: "#ff7238", size: 5.5, dmg: (baseDmg * rampMul * (i === 0 ? 1 : 0.82)) * (state.gameMode === "A" ? 0.65 : 1.0), dmgType: "phys",
          isCrit: isCrit && i === 0, tower: t,
          burnOnHit: state.wuSailArcherActive || hasSkill(t, 3, "B"),
          fireSplash: (hasSkill(t, 6, "B") && isCrit && i === 0) ? 82 : 0,
          trail: [{ x: t.x, y: t.y - 42 }]
        });
      }
      return;
    }

    if (t.heroId === "lubu") {
      // 👹 客卿鬼神・呂布：方天畫戟超大範圍橫掃＋殘血斬殺！
      const rad = (u.splash || 115) * (state.gameMode === "B" ? 1.15 : 1.0) * (hasSkill(t, 3, "A") ? 1.30 : 1.0);
      state.skillFx.push({ kind: "halberdCross", x: target.x, y: target.y - 24, radius: rad, life: 0.28, maxLife: 0.28 });
      const cap = state.gameMode === "A" ? (4 + ((t.treeFx && t.treeFx.extraTargets) || 0)) : ((u.maxTargets || 7) + 6 + ((t.treeFx && t.treeFx.extraTargets) || 0));
      let hits = 0;
      for (const e of state.enemies) {
        if (e.dead || (getEnemyDef(e.type) || {}).flying || hits >= cap) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          const isMain = e.id === target.id;
          damageEnemy(e, baseDmg * (isMain ? 1.05 : 0.78), "phys", t, isCrit && isMain, { silent: !isMain, shredShield: isMain });
          hits++;
        }
      }
      playSfx(isCrit ? "crit" : "hit");
      return;
    }
    if (t.heroId === "demon_guanyu") {
      // 🩸 v9.8 魔關羽普攻：黑火血月偃月斬（入魔滿5層／專武／B3_1 追加貫穿血焰刀浪！）
      const dStk = t.demonStacks || 0;
      const inDemon = dStk >= 5;
      const tfD = t.treeFx || {};
      const rad = (u.splash || 102) * (1 + (tfD.splashAdd || 0)) * (inDemon ? 1.16 : 1.0);
      state.skillFx.push({ kind: "demonCrescent", x: target.x, y: target.y - 24, angle: aimAngle, radius: rad * 0.78, life: 0.30, maxLife: 0.30 });
      const cap = state.gameMode === "A" ? (3 + (tfD.extraTargets || 0)) : ((u.maxTargets || 5) + 4 + (tfD.extraTargets || 0));
      const dType = (tfD.demonTrueDmg && inDemon) ? "true" : "phys";
      let hits = 0;
      for (const e of state.enemies) {
        if (e.dead || (getEnemyDef(e.type) || {}).flying || hits >= cap) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          const isMain = e.id === target.id;
          damageEnemy(e, baseDmg * (isMain ? 1.06 : 0.78), dType, t, isCrit && isMain, { silent: !isMain, shredShield: inDemon && isMain });
          hits++;
        }
      }
      if (inDemon && (t.atkCount % 3 === 0 || tfD.demonWaveOn || hasEquipFx(t, "bloodmoon_reap"))) {
        state.skillFx.push({ kind: "demonWave", x: target.x, y: target.y - 24, angle: aimAngle, dist: 235, life: 0.36, maxLife: 0.36 });
        const ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
        let wHits = 0;
        for (const oe of state.enemies) {
          if (oe.dead || oe.id === target.id || wHits >= 7) continue;
          const rx = oe.x - target.x, ry = oe.y - target.y;
          const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
          if (proj >= 0 && proj <= 235 && perp <= 56) {
            damageEnemy(oe, t.effDmg * 1.15, "true", t, false, { silent: true, noCombo: true });
            wHits++;
          }
        }
      }
      playSfx(isCrit ? "crit" : "hit");
      return;
    }
    if (t.heroId === "sunshangxiang") {
      const maxBounces = (state.gameMode === "A" ? 3 : (u.bounce || 4)) + (hasSkill(t, 3, "A") ? 2 : 0) + (state.wuSunPairActive ? 1 : 0);
      const wheels = (hasSkill(t, 6, "A") && t.atkCount % 3 === 0) ? 2 : 1;
      for (let w = 0; w < wheels; w++) {
        state.projectiles.push({
          x: t.x, y: t.y - 40, target, tx: target.x, ty: target.y - 26,
          speed: 590, color: "#ff5c7a", size: 7, dmg: baseDmg * (w === 0 ? 1 : 0.85), dmgType: "phys",
          isCrit: isCrit && w === 0, tower: t,
          bouncesLeft: maxBounces - 1, hitIds: new Set(),
          burnOnHit: true, armorBreakOnHit: hasSkill(t, 3, "B") ? 0.40 : 0,
          detonateSmallOnBurn: hasSkill(t, 6, "B") || hasSkill(t, 9, "A"),
          noBounceDecay: hasSkill(t, 3, "A"),
          trail: [{ x: t.x, y: t.y - 40 }]
        });
      }
    }
  }

  // =========================================================
  // 主模擬迴圈（含模式 A/B 行軍、實體盾牆阻擋、奔跑移防、衝陣無雙）
  // =========================================================
  function updateSimulation(dt) {
    if (state.inTitle || state.paused || state.phase === "over") return;
    if (state._simHeadless) {
      if (state.beams.length) state.beams.length = 0;
      if (state.skillFx.length) state.skillFx.length = 0;
      if (state.particles.length) state.particles.length = 0;
      if (state.floatTexts.length) state.floatTexts.length = 0;
      if (state.cutIn) state.cutIn = null;
      if (state.comboUltFx) state.comboUltFx = null;
      state.hitstopTimer = 0;
    }
    if (state.screenShake > 0) state.screenShake = Math.max(0, state.screenShake - dt * 18);
    if (state.comboUltFx) { state.comboUltFx.life -= dt; if (state.comboUltFx.life <= 0) state.comboUltFx = null; }
    if (state.hitstopTimer > 0) { state.hitstopTimer = Math.max(0, state.hitstopTimer - dt); return; }
    if (state.cutIn) { state.cutIn.life -= dt; if (state.cutIn.life <= 0) state.cutIn = null; }
    const step = dt * state.speed;
    state.time += step;
    updateStageMechanicsAndTelegraphs(step);
    if (state.drumCd > 0) state.drumCd = Math.max(0, state.drumCd - step);
    if (state.drumTimer > 0) state.drumTimer = Math.max(0, state.drumTimer - step);
    if (state.feastTimer > 0) state.feastTimer = Math.max(0, state.feastTimer - step);
    if (state.chargeOrderCd > 0) state.chargeOrderCd = Math.max(0, state.chargeOrderCd - step);
    if (state.chargeOrderTimer > 0) state.chargeOrderTimer = Math.max(0, state.chargeOrderTimer - step);
    if (state.volleyOrderCd > 0) state.volleyOrderCd = Math.max(0, state.volleyOrderCd - step);
    if (state.volleyOrderTimer > 0) state.volleyOrderTimer = Math.max(0, state.volleyOrderTimer - step);
    if (state.guardOrderCd > 0) state.guardOrderCd = Math.max(0, state.guardOrderCd - step);
    if (state.guardOrderTimer > 0) state.guardOrderTimer = Math.max(0, state.guardOrderTimer - step);
    if (state.enemyFrenzyTimer > 0) state.enemyFrenzyTimer = Math.max(0, state.enemyFrenzyTimer - step);
    if (state.gameMode === "B" && state.phase === "battle") {
      if (state.volleyChargeTimer > 0) {
        state.volleyChargeTimer = Math.max(0, state.volleyChargeTimer - step);
        if (state.volleyChargeTimer <= 0 && state.volleyWavesLeft > 0) {
          state.volleyOrderTimer = 1.6;
          fireArcherVolleyWave(4 - state.volleyWavesLeft);
          state.volleyWavesLeft--;
          state.volleyWaveTimer = 0.42;
        }
      } else if (state.volleyWavesLeft > 0) {
        state.volleyWaveTimer -= step;
        if (state.volleyWaveTimer <= 0) {
          fireArcherVolleyWave(4 - state.volleyWavesLeft);
          state.volleyWavesLeft--;
          state.volleyWaveTimer = 0.42;
        }
      }
      updateModeBTacticsAndGank(step);
      updateDuelSystem(dt, step);
    }
    if (state.rallyOrderCd > 0) state.rallyOrderCd = Math.max(0, state.rallyOrderCd - step);
    if (state.rallyOrderTimer > 0) state.rallyOrderTimer = Math.max(0, state.rallyOrderTimer - step);
    if (state.fireOilCd > 0) state.fireOilCd = Math.max(0, state.fireOilCd - step);
    if (state.teamAtkBuffTimer > 0) state.teamAtkBuffTimer = Math.max(0, state.teamAtkBuffTimer - step);
    if (state.campHitFlash > 0) state.campHitFlash = Math.max(0, state.campHitFlash - dt);
    if (state.monarchModTimer > 0) state.monarchModTimer = Math.max(0, state.monarchModTimer - step);
    if (state.funnyMuteTimer > 0) state.funnyMuteTimer = Math.max(0, state.funnyMuteTimer - dt);

    // 🎭 A / B 模式共通突發搞笑事件計時器
    if (state.funnyEvent) {
      state.funnyEvent.life -= dt;
      if (state.funnyEvent.id === "delivery") {
        const fe = state.funnyEvent;
        const pDel = 1 - fe.life / fe.maxLife;
        if (!fe.delivered && pDel >= 0.38) {
          fe.delivered = true;
          const tg = fe.targetHeroId ? state.towers.find(u => u.id === fe.targetHeroId) : null;
          if (tg) {
            tg.eatingTimer = 2.8;
            addFloatText(tg.x, tg.y - 78, "🍖收到軍糧! 停手開吃!", "#ffe46b", 15, true);
            playSfx("meat");
          }
        }
      }
      if (state.funnyEvent.life <= 0) state.funnyEvent = null;
    } else if (state.phase === "battle" && !state.funnyRolledRun && state.funnyEventsCount < 1 && (state.gameMode === "B" || state.waveIdx >= 2)) {
      state.funnyEventCd -= dt;
      if (state.funnyEventCd <= 0) {
        state.funnyRolledRun = true;
        if (Math.random() < 0.28) triggerFunnyEvent();
      }
    }

    // ⚔️ v7.1 模式 B：68 怪無雙大軍狂潮（滿場割草＋零冷場急援＋持寶魔王 35% 登場！）
    if (state.gameMode === "B" && state.phase === "battle" && !state.arenaBossKilled) {
      state.arenaTime += step;
      if (state.arenaBossSpawned && !state.arenaBossKilled) {
        state.arenaBossTime = (state.arenaBossTime || 0) + step;
        const _enrStepSec = (getActiveModeBDiff().id === "normal") ? 48 : ((getActiveModeBDiff().id === "elite") ? 40 : 35);
        const nextEnr = Math.min(5, Math.floor(state.arenaBossTime / _enrStepSec));
        if (nextEnr > (state.arenaBossEnrageLv || 0)) {
          state.arenaBossEnrageLv = nextEnr;
          showToast(`🔥 壓軸魔王狂暴第 ${nextEnr} 層（攻擊+${nextEnr * 28}%）！速戰速決！`, "cardDrop", true);
        }
      }
      if (state.comboTimer > 0) {
        state.comboTimer = Math.max(0, state.comboTimer - step);
        if (state.comboTimer <= 0) state.comboCount = 0;
      }
      if (state.comboPop > 0) state.comboPop = Math.max(0, state.comboPop - dt * 4.5);

      // 👑 v8.1 主公達成條件自動御駕出場督戰！
      const _monChk = getMonarchStatusB();
      if (_monChk.ready && !_monChk.active) {
        summonMonarchSidelineB(true);
      } else if (_monChk.active && state.autoUlt && (_monChk.active.rage || 0) >= 100 && state.enemies.length > 0 && !_monChk.active.ultDash) {
        castUltimate(_monChk.active);
      }

      state.arenaMightTick += step;
      if (state.arenaMightTick >= 3.0) {
        state.arenaMightTick -= 3.0;
        state.might += 1.6;
        state.gold += 5;
        state.goldEarnedB += 5;
      }

      // ⚔️ v9.0 模式 B：7 階段長會戰（純盾肉搏 → 槍兵解鎖 → 弓兵解鎖 → 雙方名將輪番對決 → 268s 魔王決戰！）
      const phaseCaps  = [12, 18, 24, 30, 36, 42, 50];
      const phaseIvs   = [6.8, 6.2, 5.6, 5.0, 4.5, 4.1, 3.8];
      const phasePacks = [3, 4, 4, 5, 6, 6, 7];
      const curStepIdx = Math.min(6, state.arenaStep || 0);
      const curCap = phaseCaps[curStepIdx];
      state.arenaReinforceCd -= step;
      const minFloor = 4 + Math.min(5, curStepIdx);
      if (state.enemies.length < minFloor && state.arenaReinforceCd > 1.75) state.arenaReinforceCd = 1.65;
      if ((state.bossClearPause || 0) <= 0 && state.arenaReinforceCd <= 0 && state.enemies.length < curCap) {
        state.arenaReinforceCd = phaseIvs[curStepIdx];
        if (curStepIdx >= 2 && ENEMY_TACTICS_B && ENEMY_TACTICS_B.length && Math.random() < 0.42) {
          const pickT = ENEMY_TACTICS_B[Math.floor(Math.random() * ENEMY_TACTICS_B.length)];
          state.enemyTacticId = pickT.id;
          state.enemyTacticName = pickT.name;
        }
        const packSz = Math.min(curCap - state.enemies.length, Math.max(2, Math.round(phasePacks[curStepIdx] * (devCfg.spawnMul || 1.0))));
        // 依階段嚴格漸進開放敵方兵種：階段 1 純肉盾步卒 → 階段 2 增中距離／疾狼 → 階段 3 起才出空軍／潛行／奶媽！
        const stagePools = [
          ["rat", "rat", "rat", "boar", "turtle"],                                          // ① 純肉盾小兵互砍
          ["rat", "rat", "wolf", "wolf", "snake", "snake", "boar"],                         // ② 加入突擊與雙抗步卒
          ["rat", "wolf", "snake", "cat", "bat", "boar", "fox"],                            // ③ 三軍齊發（空軍／刺客／道醫）
          ["rat", "wolf", "snake", "cat", "bat", "boar", "turtle", "fox"],                  // ④ 先鋒名將階段
          ["wolf", "snake", "cat", "bat", "boar", "turtle", "raccoon", "fox", "crow"],      // ⑤ 中軍會戰
          ["wolf", "cat", "bat", "boar", "turtle", "raccoon", "fox", "crow"],               // ⑥ 雙將圍攻
          ["wolf", "cat", "bat", "boar", "turtle", "raccoon"]                               // ⑦ 魔王決戰（移除無限奶媽洗版）
        ];
        const pool = stagePools[curStepIdx] || stagePools[3];
        for (let k = 0; k < packSz; k++) {
          const et = pool[Math.floor(Math.random() * pool.length)];
          const earlyMul = (curStepIdx === 0 && (et === "boar" || et === "turtle")) ? 0.78 : 1.0;
          spawnEnemy(et, { tactic: state.enemyTacticId, laneIdx: k, hpMul: earlyMul });
        }
      }

      // 階段 2（第 38 秒）：解鎖長槍營＆槍兵突陣！敵方加入疾狼與毒蛇
      if (state.arenaStep === 0 && state.arenaTime >= 38) {
        state.arenaStep = 1;
        state.enemyTacticId = "three_way"; state.enemyTacticName = "狼蛇突陣";
        for (let i = 0; i < 6; i++) spawnEnemy(["wolf", "snake", "rat", "boar"][i % 4], { tactic: state.enemyTacticId, laneIdx: i });
        playSfx("wave");
        showToast("⚔️ 【階段2】敵方狼蛇突擊兵壓境！", "cardDrop", true);
        renderModeBBar();
      }
      // 階段 3（第 78 秒）：解鎖弓兵營＆弓兵齊射！敵方派出飛蝠、黑貓、白狐
      if (state.arenaStep === 1 && state.arenaTime >= 78) {
        state.arenaStep = 2;
        state.enemyTacticId = "three_way"; state.enemyTacticName = "三軍齊發";
        for (let i = 0; i < 8; i++) spawnEnemy(["bat", "cat", "fox", "wolf", "rat"][i % 5], { tactic: state.enemyTacticId, laneIdx: i });
        playSfx("wave");
        showToast("🏹 【階段3】敵軍空軍與道醫登場！", "cardDrop", true);
        renderModeBBar();
      }
      // 階段 4（第 120 秒）：精銳重裝先鋒壓境（不狂刷宿命武將，由重甲妖獸大軍正面施壓！）
      if (state.arenaStep === 2 && state.arenaTime >= 120) {
        state.arenaStep = 3;
        const _tbStg = getTechBonuses();
        if (_tbStg.waveStealGold > 0) { state.gold += _tbStg.waveStealGold; addFloatText(400, 560, `🍗偷叼炸雞 +💰${_tbStg.waveStealGold}!`, "#ffd466", 14.5, true); }
        if (_tbStg.doorbellLv > 0) { for (const hB of state.towers) if (!hB.isSoldier) hB.rage = Math.min(100, (hB.rage || 0) + _tbStg.doorbellLv * 6); }
        spawnEnemy("boss_bear", { hpMul: 0.72 });
        for (let i = 0; i < 9; i++) spawnEnemy(["boar", "turtle", "wolf", "snake", "fox"][i % 5], { tactic: state.enemyTacticId, laneIdx: i, hpMul: 1.12 });
        showBossAlert("階段4 精銳重裝先鋒壓境！");
      }
      // 階段 5（第 168 秒）：中軍決戰（35% 機率僅從「A 模式已見過／解鎖名將池」出 1 位宿敵，絕不劇透、整場中途上限 1 位！）
      if (state.arenaStep === 3 && state.arenaTime >= 168) {
        state.arenaStep = 4;
        const _tbStg = getTechBonuses();
        if (_tbStg.waveStealGold > 0) { state.gold += _tbStg.waveStealGold; addFloatText(400, 560, `🍗偷叼炸雞 +💰${_tbStg.waveStealGold}!`, "#ffd466", 14.5, true); }
        if (_tbStg.doorbellLv > 0) { for (const hB of state.towers) if (!hB.isSoldier) hB.rage = Math.min(100, (hB.rage || 0) + _tbStg.doorbellLv * 6); }
        const unlRivals = getUnlockedModeBRivalPool(state.faction);
        if (unlRivals.length > 0 && (state.rivalsSpawnedB || 0) < 1 && Math.random() < 0.35) {
          state.rivalsSpawnedB = (state.rivalsSpawnedB || 0) + 1;
          const r2 = unlRivals[Math.floor(Math.random() * unlRivals.length)];
          if (ART.ensureSprites) ART.ensureSprites([r2.sprite], false, 1);
          spawnEnemy(r2.id, { hpMul: 1.42 });
          showBossAlert(`階段5 宿敵突襲・${r2.name}`);
        } else {
          spawnEnemy("boss_bear", { hpMul: 0.95 });
          showBossAlert("階段5 中軍精銳妖獸總攻！");
        }
        for (let i = 0; i < 11; i++) spawnEnemy(["wolf", "cat", "snake", "bat", "fox", "turtle"][i % 6], { tactic: state.enemyTacticId, laneIdx: i, hpMul: 1.15 });
      }
      // 階段 6（第 218 秒）：總攻前哨（若第 5 階段沒出宿敵，25% 機率補出 1 位已解鎖名將；否則派出雙妖獸統領！）
      if (state.arenaStep === 4 && state.arenaTime >= 218) {
        state.arenaStep = 5;
        const _tbStg = getTechBonuses();
        if (_tbStg.waveStealGold > 0) { state.gold += _tbStg.waveStealGold; addFloatText(400, 560, `🍗偷叼炸雞 +💰${_tbStg.waveStealGold}!`, "#ffd466", 14.5, true); }
        if (_tbStg.doorbellLv > 0) { for (const hB of state.towers) if (!hB.isSoldier) hB.rage = Math.min(100, (hB.rage || 0) + _tbStg.doorbellLv * 6); }
        const unlRivals = getUnlockedModeBRivalPool(state.faction);
        if (unlRivals.length > 0 && (state.rivalsSpawnedB || 0) < 1 && Math.random() < 0.25) {
          state.rivalsSpawnedB = (state.rivalsSpawnedB || 0) + 1;
          const r3 = unlRivals[Math.floor(Math.random() * unlRivals.length)];
          if (ART.ensureSprites) ART.ensureSprites([r3.sprite], false, 1);
          spawnEnemy(r3.id, { hpMul: 1.52 });
          showBossAlert(`階段6 敵將殿後・${r3.name}`);
        } else {
          spawnEnemy("boss_bear", { hpMul: 1.05 });
          spawnEnemy("turtle", { hpMul: 2.2 });
          showBossAlert("階段6 雙重裝統領衝陣！");
        }
        for (let i = 0; i < 13; i++) spawnEnemy(["wolf", "cat", "bat", "boar", "turtle", "crow", "fox"][i % 7], { tactic: state.enemyTacticId, laneIdx: i, hpMul: 1.18 });
      }
            // 階段 7（第 268 秒）：壓軸決戰！🌟 指定討伐目標魔王登場！
      if (state.arenaStep === 5 && state.arenaTime >= 248) {
        state.arenaStep = 6;
        state.arenaBossSpawned = true;
        state.arenaBossTime = 0;
        state.arenaBossEnrageLv = 0;
        state.bossClearPause = 14.0;
        // 💥 v9.6 壓軸魔王「清場大圍毆」演出：震退並清除場上雜魚小兵，讓全軍集中圍毆壓軸大王！
        for (const oe of state.enemies) {
          if (!oe.dead && !oe.isRival && !(getEnemyDef(oe.type) || {}).boss) {
            oe.dead = true;
            addSparks(oe.x, oe.y - 20, "#ffe066", 4);
          }
        }
        state.enemies = state.enemies.filter(e => !e.dead);
        state.skillFx.push({ kind: "bossClearWave", x: 400, y: 560, radius: 380, life: 0.65, maxLife: 0.65 });
        triggerScreenFeedback(6.0, 0.04);
        playSfx("ult");
        // 全軍自動收攏回中場包圍壓軸魔王！
        for (const u of state.towers) {
          if (!u.isSidelineMonarch && !(u.respawnTimer > 0)) {
            u.panicTimer = 0;
            u.lockedEnemyId = null;
          }
        }

        const bounty = getActiveBountyTarget();
        const bDiff = getActiveModeBDiff();
        const mainType = bounty ? bounty.id : "boss_bear";
        const _lPity = getActiveLord();
        if (_lPity) ensureLordEquipData(_lPity);
        const pityCap = bDiff.pityMax || 5;
        const hitPity = !!(_lPity && (_lPity.pityB || 0) >= pityCap - 1);
        const isTreasure = hitPity || (Math.random() < ((bDiff.treasChance || 0.18) * (devCfg.dropMul || 1.0)));
        state.treasBossPendingWin = !!isTreasure;

        let heldEq = null;
        if (isTreasure) {
          const tieredPool = getModeBTieredDropPool(bDiff.id, bounty);
          heldEq = pickWeightedEquipFromPool(tieredPool);
        }
        if (hitPity && heldEq) showToast("🍀 保底氣運爆發！本場壓軸魔王持寶登場（斬殺必掉・戰敗不扣保底）！", "cardDrop", true);
        else showToast("🔥 壓軸決戰！雜魚清場，全軍集火圍毆大魔王！", "cardDrop", true);

        const bDef = getEnemyDef(mainType);
        if (ART.ensureSprites && bDef) ART.ensureSprites([bDef.sprite], false, 1);
        spawnEnemy(mainType, { isArenaBoss: true, heldEquipId: heldEq, hpMul: mainType === "rival_lubu" ? 3.05 : (mainType === "rival_demon_guanyu" ? 2.85 : 2.65) });
      }
    }

    state.liubeiRageTick += step;
    if (state.liubeiRageTick >= 4.0) {
      state.liubeiRageTick -= 4.0;
      for (const m of state.towers) {
        if (m.isSoldier || (m.respawnTimer > 0) || (m.downTimer > 0)) continue;
        if (hasEquipFx(m, "auto_rage") && state.phase === "battle" && state.enemies.length > 0) {
          m.rage = Math.min(100, (m.rage || 0) + 12);
        }
        if (hasEquipFx(m, "global_aura")) {
          for (const ally of state.towers) {
            if (ally.isSoldier || ally.id === m.id || ally.respawnTimer > 0) continue;
            ally.rage = Math.min(100, (ally.rage || 0) + 10);
          }
        }
      }
    }

    // 🐯 五虎封神（5/5）：每 10 秒自動發動一次全場「五虎齊鳴合擊斬」！
    if (state.fiveTigersActive && state.phase === "battle" && state.enemies.length > 0) {
      state.fiveTigersTimer += step;
      if (state.fiveTigersTimer >= 8.0) {
        state.fiveTigersTimer = 0;
        const tigers = state.towers.filter(t => !t.isSoldier && ["guanyu", "zhangfei", "zhaoyun", "machao", "huangzhong"].includes(t.heroId) && !(t.downTimer > 0) && !(t.respawnTimer > 0));
        if (tigers.length >= 3) {
          const avgDmg = tigers.reduce((s, x) => s + x.effDmg, 0) / tigers.length;
          const tgts = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0).slice(0, 12);
          if (tgts.length) {
            addFloatText(400, 560, "🐯 五虎齊鳴合擊斬！", "#ffe066", 20, true);
            playSfx("combo");
            for (const e of tgts) {
              state.skillFx.push({ kind: "crescent", x: e.x, y: e.y - 22, angle: Math.random() * 3, radius: 75, dragon: true, life: 0.34, maxLife: 0.34 });
              damageEnemy(e, avgDmg * 3.4, "true", tigers[0], true, { silent: true, shredShield: true });
            }
          }
        }
      }
    }

    // 英雄場地法陣結算（張飛岩漿・諸葛八卦・郭嘉寒冰・周瑜赤壁火牆）
    if (state.groundZones.length > 0) {
      for (const z of state.groundZones) {
        z.life -= step;
        z.tick -= step;
        if (z.tick <= 0) {
          z.tick = 0.45;
          for (const e of state.enemies) {
            if (e.dead || e.spawnInvuln > 0) continue;
            if (Math.hypot(e.x - z.x, e.y - z.y) <= z.r) {
              if (z.kind === "lava" && z.owner) damageEnemy(e, z.owner.effDmg * 0.42, "true", z.owner, false, { silent: true, noCombo: true });
              else if (z.kind === "bagua") { e.slowTimer = Math.max(e.slowTimer, 0.8); e.slowFactor = Math.max(e.slowFactor, 0.40); e.vulnTimer = Math.max(e.vulnTimer, 0.8); e.vulnMult = Math.max(e.vulnMult, 1.30); }
              else if (z.kind === "frost" && z.owner) {
                e.slowTimer = Math.max(e.slowTimer, 0.9); e.slowFactor = Math.max(e.slowFactor, 0.50);
                e.vulnTimer = Math.max(e.vulnTimer, 0.9); e.vulnMult = Math.max(e.vulnMult, 1.30);
                if (hasSkill(z.owner, 9, "A")) damageEnemy(e, z.owner.effDmg * 0.45, "true", z.owner, false, { silent: true, noCombo: true });
              } else if (z.kind === "fire" && z.owner) {
                applyBurn(e, z.owner.effDmg * 0.85, 3.5, z.owner, 0);
                damageEnemy(e, z.owner.effDmg * 0.48, "true", z.owner, false, { silent: true, noCombo: true });
              }
            }
          }
        }
        if (z.tick === 0.45 && (z.kind === "enemy_lava" || z.kind === "enemy_frost")) {
          for (const u of state.towers) {
            if (u.isSidelineMonarch || u.ultDash) continue;
            if (Math.hypot(u.x - z.x, u.y - z.y) <= z.r) {
              damageFriendlyUnit(u, z.dmg || 26, z.owner);
            }
          }
        }
      }
      state.groundZones = state.groundZones.filter(z => z.life > 0);
    }

    if (state.phase === "battle" && state.spawnQueue.length > 0) {
      state.spawnTimer -= step;
      if (state.spawnTimer <= 0) {
        const nxt = state.spawnQueue.shift();
        spawnEnemy(nxt.type);
        state.spawnTimer = state.spawnQueue.length > 0 ? state.spawnQueue[0].delay : 0;
      }
    }

    // 1. 單位動畫、復活計時、衝陣無雙與【模式 B 三國自由走位 AI】
    if (state.gameMode === "B") {
      // 1a. 場邊督戰君主：每 12 秒下達一次搞笑督戰指令（75%神指令 / 25%瞎指揮！）
      const sideM = state.towers.find(t => !t.isSoldier && t.isSidelineMonarch);
      if (sideM && state.phase === "battle") {
        if (sideM.speechTimer > 0) sideM.speechTimer = Math.max(0, sideM.speechTimer - dt);
        state.monarchCmdTimer -= step;
        if (state.monarchCmdTimer <= 0) {
          state.monarchCmdTimer = 16.5;
          triggerMonarchSidelineCommand(sideM);
        }
      }

      // 1b. 自動編組：小兵認領同兵種的存活武將當統帥，隨主將移動作戰！
      const rowLeaders = { front: [], mid: [], back: [] };
      const allCombatLeaders = [];
      for (const h of state.towers) {
        if (!h.isSoldier && !h.isSidelineMonarch && !(h.respawnTimer > 0)) {
          const r = HEROES[h.heroId].row;
          if (rowLeaders[r]) rowLeaders[r].push(h);
          allCombatLeaders.push(h);
        }
      }
      const rowCounters = { front: 0, mid: 0, back: 0 };
      for (const s of state.towers) {
        if (!s.isSoldier) continue;
        const r = SOLDIERS[s.heroId].row;
        const list = (rowLeaders[r] && rowLeaders[r].length > 0) ? rowLeaders[r] : allCombatLeaders;
        const idx = rowCounters[r]++;
        if (list.length > 0) {
          s.leaderId = list[idx % list.length].id;
          s.squadSlot = Math.floor(idx / list.length);
        } else {
          s.leaderId = null;
          s.squadSlot = idx;
        }
      }
    }

    const spdBonusRelic = hasRelic("r_swiftmv") ? 1.25 : 1.0;
    const aliveEnemies = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);

    for (const t of state.towers) {
      t.blockingCount = 0;
      if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - dt);
      if ((t.boneFrenzyTimer || 0) > 0) t.boneFrenzyTimer = Math.max(0, t.boneFrenzyTimer - step);
      if ((t.frisbeeHypeTimer || 0) > 0) t.frisbeeHypeTimer = Math.max(0, t.frisbeeHypeTimer - step);
      if ((t.chickenCd || 0) > 0) t.chickenCd = Math.max(0, t.chickenCd - step);
      if ((t.wagyuCd || 0) > 0) t.wagyuCd = Math.max(0, t.wagyuCd - step);

      if (t.downTimer > 0) {
        t.downTimer -= step;
        if (t.downTimer <= 0) {
          t.downTimer = 0;
          t.hp = Math.round(t.maxHp * 0.72);
          addRing(t.x, t.y, 58, "#7cf2c0", 3.5);
          addFloatText(t.x, t.y - 68, "⚔️ 滿血重起!", "#90ffca", 14, true);
        }
        continue;
      }

      if (t.respawnTimer > 0) {
        t.respawnTimer -= step;
        if (t.respawnTimer <= 0) {
          t.respawnTimer = 0;
          t.hp = t.maxHp;
          if (t.maxStamina) t.stamina = t.maxStamina;
          if (t.isEscort) {
            const ownR = state.towers.find(u => u.id === t.ownerHeroId && !u.isSoldier);
            t.x = ownR ? ownR.x : t.x;
            t.y = ownR ? (ownR.y + 18) : t.y;
          } else {
            t.x = MODE_B_FIELD.campX + (Math.random() - 0.5) * 140;
            t.y = MODE_B_FIELD.campY - 30;
          }
          addRing(t.x, t.y, 54, "#7cf2c0", 3.5);
          addFloatText(t.x, t.y - 54, "⚔️ 歸陣!", "#90ffca", 13, false);
        }
        continue;
      }

      if (t.ultDash) {
        t.ultDash.life -= dt;
        const elapsed = t.ultDash.total - t.ultDash.life;
        if (!t.ultDash.triggered && elapsed >= ((t.ultDash.tCut || 0) + t.ultDash.tIn)) {
          t.ultDash.triggered = true;
          executeUltBurstAt(t, t.ultDash.tx, t.ultDash.ty, t.ultDash.ch);
        }
        if (t.ultDash.life <= 0) t.ultDash = null;
        continue;
      }

      if ((t.playdeadInvuln || 0) > 0) t.playdeadInvuln = Math.max(0, t.playdeadInvuln - step);
      if ((t.treatBuffTimer || 0) > 0) {
        t.treatBuffTimer = Math.max(0, t.treatBuffTimer - step);
        if (t.treatBuffTimer <= 0) recalcBondsAndStats();
      }
      if ((t.eatingTimer || 0) > 0) { t.isMoving = false; continue; }
      if (t.distractTimer > 0) {
        t.distractTimer = Math.max(0, t.distractTimer - dt);
        t.isMoving = false;
        continue;
      }

      if (state.gameMode === "B") {
        // 場邊督戰君主乖乖坐帥座吃瓜，絕不亂跑！
        if (t.isSidelineMonarch) {
          t.x = MODE_B_FIELD.monarchX; t.y = MODE_B_FIELD.monarchY;
          t.facing = -1; t.isMoving = false;
          continue;
        }

        // ---- v7.9 模式 B：三排整齊兵陣（盾一字牆／槍穿縫突陣／弓站樁齊射）× 武將自動推進 × 單挑黃金圈！----
        const uDef = getUnitDef(t.heroId);
        const isFront = uDef.row === "front";
        const isMid = uDef.row === "mid";
        const isBack = uDef.row === "back";
        const isShieldSol = t.isSoldier && t.heroId === "soldier_shield";
        const isSpearSol = t.isSoldier && t.heroId === "soldier_spear";
        const isArcherSol = t.isSoldier && t.heroId === "soldier_archer";
        const activeDuelB = (state.duel && state.duel.phase === "active") ? state.duel : null;
        const unitInDuel = activeDuelB ? isUnitInActiveDuel(t) : false;

        const modSpdMul = state.monarchModTimer > 0 ? Math.max(0.65, 1 + state.monarchModSpd) : 1.0;
        const spearChargeSpd = (state.chargeOrderTimer > 0 && isSpearSol) ? 1.85 : 1.0;
        const moveSpd = (uDef.moveSpeed || 172) * 0.50 * spdBonusRelic * modSpdMul * spearChargeSpd;
        let vx = 0, vy = 0;

        const friendlyShields = state.towers.filter(u => !u.isSidelineMonarch && !(u.respawnTimer > 0) && ((getUnitDef(u.heroId) || {}).row === "front"));
        const friendlyShieldSols = friendlyShields.filter(u => u.isSoldier && u.heroId === "soldier_shield").sort((a, b) => a.id - b.id);
        const friendlySpearSols = state.towers.filter(u => u.isSoldier && u.heroId === "soldier_spear" && !(u.respawnTimer > 0)).sort((a, b) => a.id - b.id);
        const friendlyArcherSols = state.towers.filter(u => u.isSoldier && u.heroId === "soldier_archer" && !(u.respawnTimer > 0)).sort((a, b) => a.id - b.id);

        if (unitInDuel && activeDuelB) {
          // ⚔️ 決鬥圈內武將：直衝單挑敵將對決，不脫離決鬥圈！
          const duelE = aliveEnemies.find(e => e.id === activeDuelB.enemyId);
          if (duelE) {
            t.lockedEnemyId = duelE.id;
            const dx = duelE.x - t.x, dy = duelE.y - t.y, dist = Math.hypot(dx, dy) || 1;
            const idealD = isBack ? 86 : 46;
            if (dist > idealD) {
              vx = (dx / dist) * moveSpd * 1.35;
              vy = (dy / dist) * moveSpd * 1.35;
            }
          }
        } else if ((t.kbTimer || 0) > 0) {
          t.kbTimer = Math.max(0, t.kbTimer - step);
          vx = t.kbVx || 0; vy = t.kbVy || 0;
          t.kbVx *= 0.90; t.kbVy *= 0.90;
        } else if (isShieldSol && (state.shieldWallOn || (state.shieldWallTimer || 0) > 0)) {
          const idxS = Math.max(0, friendlyShieldSols.findIndex(x => x.id === t.id));
          const cntS = Math.max(1, friendlyShieldSols.length);
          const homeX = cntS === 1 ? 400
            : (cntS === 2 ? (idxS === 0 ? 230 : 570)
            : (cntS === 3 ? [165, 400, 635][idxS]
            : (130 + (idxS / (cntS - 1)) * 540)));
          const homeY = 700;
          const hdx = homeX - t.x, hdy = homeY - t.y, hd = Math.hypot(hdx, hdy);
          if (hd > 10) { vx = (hdx / hd) * moveSpd * 1.65; vy = (hdy / hd) * moveSpd * 1.65; }
          else { vx = 0; vy = 0; }
        } else if (isArcherSol && state.volleyChargeTimer > 0) {
          // 🏹 弓兵齊射蓄力 0.75s：完全站樁不能拉打逃跑（真實戰術代價！）
          vx = 0; vy = 0;
        } else if (t.scatterTimer > 0) {
          t.scatterTimer -= dt;
          const dx = t.scatterX - t.x, dy = t.scatterY - t.y;
          const d = Math.hypot(dx, dy);
          if (d > 10) { vx = (dx / d) * moveSpd * 1.95; vy = (dy / d) * moveSpd * 1.95; }
        } else {
          // 過濾出圈外可接戰敵軍（單挑中的敵將不干擾圈外兵線）
          const outerEnemies = activeDuelB ? aliveEnemies.filter(e => e.id !== activeDuelB.enemyId) : aliveEnemies;
          const aliveRivalsOut = outerEnemies.filter(e => (e.isRival || (getEnemyDef(e.type) || {}).boss) && (!e.stealth || e.revealed || t.canSeeStealth) && !(isFront && (getEnemyDef(e.type) || {}).flying));
          let target = t.lockedEnemyId ? outerEnemies.find(e => e.id === t.lockedEnemyId) : null;
          if (target) {
            const td = Math.hypot(target.x - t.x, target.y - t.y);
            const unseen = target.stealth && !target.revealed && !t.canSeeStealth;
            const badFly = isFront && (getEnemyDef(target.type) || {}).flying;
            // ⚔️ v9.6.4 敵方名將／魔王現身時，我方武將立刻放棄雜魚、主動衝上去迎戰敵將！
            const shouldSwitchRival = (!t.isSoldier && aliveRivalsOut.length > 0 && !target.isRival && !(getEnemyDef(target.type) || {}).boss);
            if (unseen || badFly || shouldSwitchRival || td > Math.max(t.effRange * 1.30, 320)) target = null;
          }
          if (!target) {
            let bestScore = 1e9;
            for (const e of outerEnemies) {
              if (e.stealth && !e.revealed && !t.canSeeStealth) continue;
              if (isFront && (getEnemyDef(e.type) || {}).flying) continue;
              const ed = getEnemyDef(e.type) || {};
              const d = Math.hypot(e.x - t.x, e.y - t.y);
              let sc = d;
              if (isSpearSol && state.chargeOrderTimer > 0) {
                if (e.type === "fox" || e.type === "crow" || e.type === "snake" || e.type === "rival_simayi" || e.type === "rival_zhouyu" || ed.healer) sc -= 520;
                else if (e.y < 520) sc -= 180;
              } else if (isFront) {
                if (e.y > 680) sc -= (e.y - 680) * 1.35;
                if (e.flankArcher) sc -= 150;
                if (!t.isSoldier && (ed.boss || e.isRival)) sc -= 880; // ⚔️ 前排武將最優先衝鋒迎戰敵將！
              } else if (isMid && !t.isSoldier) {
                if (ed.boss || e.isRival) sc -= 820; // ⚔️ 中排武將同步切入圍攻敵將！
                else if (ed.healer || ed.special) sc -= 200;
              } else if (isBack) {
                if (!t.isSoldier && (ed.boss || e.isRival)) sc -= 520; // 🏹 遠程／軍師武將優先集火敵將！
                if (ed.flying || ed.healer) sc -= 150;
              }
              if (sc < bestScore) { bestScore = sc; target = e; }
            }
            t.lockedEnemyId = target ? target.id : null;
          }

          // 🛡️ v9.6.3 全寬三線陣型槽位：2兵分守左右(230/570)、3兵嚴格對齊左中右三路(165/400/635)、4+兵鋪滿全場(130~670)！
          const slotXOf = (list, unitObj) => {
            const idx = Math.max(0, list.findIndex(x => x.id === unitObj.id));
            const cnt = Math.max(1, list.length);
            if (cnt === 1) return 400;
            if (cnt === 2) return idx === 0 ? 230 : 570;
            if (cnt === 3) return [165, 400, 635][idx];
            return 130 + (idx / (cnt - 1)) * 540;
          };

          if (isBack && outerEnemies.length > 0) {
            const kiteThresh = t.isSoldier ? 225 : 155;
            let repX = 0, repY = 0, dangerCnt = 0, nearestDist = 9999;
            for (const e of outerEnemies) {
              const dx = t.x - e.x, dy = t.y - e.y;
              const d = Math.hypot(dx, dy) || 1;
              if (d < nearestDist) nearestDist = d;
              if (d < kiteThresh) {
                const w = Math.pow((kiteThresh - d) / kiteThresh, 1.15);
                repX += (dx / d) * w; repY += (dy / d) * w; dangerCnt++;
              }
            }
            if (dangerCnt > 0) {
              const f = MODE_B_FIELD;
              const margin = 82;
              let wallX = 0, wallY = 0;
              if (t.x < f.minX + margin) wallX += 1.45;
              if (t.x > f.maxX - margin) wallX -= 1.45;
              if (t.y < f.minY + margin) wallY += 1.45;
              if (t.y > f.maxY - margin) wallY -= 1.45;
              const kx = repX * 1.75 + wallX * 1.40;
              const ky = repY * 1.75 + wallY * 1.40;
              const kl = Math.hypot(kx, ky) || 1;
              vx = (kx / kl) * moveSpd * 1.22;
              vy = (ky / kl) * moveSpd * 1.22;
            } else if (isArcherSol) {
              // 弓兵整齊橫排站定後方齊射線
              const ax = slotXOf(friendlyArcherSols, t);
              const ay = target ? Math.max(790, Math.min(915, target.y + 265)) : 885;
              const adx = ax - t.x, ady = ay - t.y, ad = Math.hypot(adx, ady);
              if (ad > 22) { vx = (adx / ad) * moveSpd * 0.88; vy = (ady / ad) * moveSpd * 0.88; }
            } else if (target) {
              const dx = target.x - t.x, dy = target.y - t.y, dist = Math.hypot(dx, dy) || 1;
              const wantR = Math.min(340, t.effRange * 0.84);
              if (dist > wantR && nearestDist > 165) {
                vx = (dx / dist) * moveSpd * 1.05;
                vy = (dy / dist) * moveSpd * 1.05;
              }
            }
          } else if (isSpearSol && state.chargeOrderTimer > 0 && target) {
            // ⚔️ 槍兵突陣中：脫離盾後掩護，高速錐形穿盾直線衝刺！
            const dx = target.x - t.x, dy = target.y - t.y, dist = Math.hypot(dx, dy) || 1;
            if (dist > 44) {
              vx = (dx / dist) * moveSpd;
              vy = (dy / dist) * moveSpd;
            }
          } else if (isMid && outerEnemies.length > 0) {
            if (isSpearSol && friendlyShieldSols.length > 0) {
              // 長槍兵平時嚴格站在盾牆正後方 58px 處隔盾整齊戳人！
              const sx = slotXOf(friendlySpearSols, t);
              const avgShieldY = friendlyShieldSols.reduce((s, sh) => s + sh.y, 0) / friendlyShieldSols.length;
              const sy = Math.min(MODE_B_FIELD.maxY - 50, avgShieldY + 58);
              const hdx = sx - t.x, hdy = sy - t.y, hd = Math.hypot(hdx, hdy);
              if (hd > 18) { vx = (hdx / hd) * moveSpd; vy = (hdy / hd) * moveSpd; }
            } else if (target) {
              // 中排武將自動切入推進（繞側剁奶媽或破盾）
              const dx = target.x - t.x, dy = target.y - t.y, dist = Math.hypot(dx, dy) || 1;
              const idealMid = t.isSoldier ? 95 : Math.min(115, t.effRange * 0.72);
              if (dist > idealMid) { vx = (dx / dist) * moveSpd * 1.05; vy = (dy / dist) * moveSpd * 1.05; }
              else if (t.isSoldier && dist < 64) { vx = -(dx / dist) * moveSpd * 0.85; vy = -(dy / dist) * moveSpd * 0.85; }
            }
          } else if (isFront && target) {
            if (isShieldSol) {
              // 🛡️ v9.6.3 重盾主動三線巡防＋橫移截殺側翼越線敵軍（不再死守中路放側翼偷家！）
              const laneX = slotXOf(friendlyShieldSols, t);
              const groundOut = outerEnemies.filter(e => !(getEnemyDef(e.type) || {}).flying);
              // 優先攔截同線半區內最靠後的敵人，其次攔截任何越過 y>560 企圖抄後排的側翼敵！
              const laneThreat = groundOut
                .filter(e => Math.abs(e.x - laneX) <= 215)
                .sort((a, b) => (b.y - a.y) * 1.4 + (Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y)))[0];
              const flankLeak = groundOut
                .filter(e => e.y >= 560 && !e.blockedById)
                .sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
              const aimE = laneThreat || flankLeak || target;
              // 若發現有人逼近我方中後排，重盾全力橫移卡位攔截；平時兼顧所屬路線與敵人位置！
              const isEmergency = !!(aimE && aimE.y >= 585);
              const gx = isEmergency ? aimE.x : (laneX * 0.42 + aimE.x * 0.58);
              const gy = Math.max(MODE_B_FIELD.minY + 60, aimE.y + 34);
              const dx = gx - t.x, dy = gy - t.y, dist = Math.hypot(dx, dy) || 1;
              if (t.blockingCount === 0 && dist > 22) {
                const intSpd = isEmergency ? moveSpd * 1.32 : moveSpd * 1.12;
                vx = (dx / dist) * intSpd; vy = (dy / dist) * intSpd;
              }
            } else {
              // 前排武將自動帶頭壓線推進！
              const dx = target.x - t.x, dy = target.y - t.y, dist = Math.hypot(dx, dy) || 1;
              if (dist > 48) { vx = (dx / dist) * moveSpd * 1.12; vy = (dy / dist) * moveSpd * 1.12; }
            }
          } else if (!target) {
            const fx = isShieldSol ? slotXOf(friendlyShieldSols, t)
              : (isSpearSol ? slotXOf(friendlySpearSols, t)
              : (isArcherSol ? slotXOf(friendlyArcherSols, t) : Math.max(MODE_B_FIELD.minX + 44, Math.min(MODE_B_FIELD.maxX - 44, 400 + (t.homeOffX || 0)))));
            const fy = isFront ? 700 : (isMid ? 765 : 885);
            const dx = fx - t.x, dy = fy - t.y, d = Math.hypot(dx, dy);
            if (d > 20) { vx = (dx / d) * moveSpd * 0.85; vy = (dy / d) * moveSpd * 0.85; }
          }

          // 同排橫向推開防重疊（單挑圈外才套用）
          for (const o of state.towers) {
            if (o.id === t.id || o.isSidelineMonarch) continue;
            if (activeDuelB && isUnitInActiveDuel(o)) continue;
            const ox = t.x - o.x, oy = t.y - o.y;
            const od = Math.hypot(ox, oy);
            if (od > 0.1 && od < 38) {
              const push = ((38 - od) / 38) * 105;
              vx += (ox / od) * push; vy += (oy / od) * push;
            }
          }
        }

        const vMag = Math.hypot(vx, vy);
        if (vMag > 20) {
          t.x = Math.max(MODE_B_FIELD.minX, Math.min(MODE_B_FIELD.maxX, t.x + vx * step));
          const minAllyY = (isSpearSol && (state.chargeOrderTimer || 0) > 0) ? 420 : (state.arenaBossSpawned ? 430 : 470);
          t.y = Math.max(minAllyY, Math.min(MODE_B_FIELD.maxY, t.y + vy * step));
          t.targetX = t.x; t.targetY = t.y;
          t.isMoving = true;
          if (Math.abs(vx) > 10) t.facing = vx >= 0 ? 1 : -1;
        } else {
          t.isMoving = false;
        }
      } else if (t.isEscort) {
        const owner = state.towers.find(u => u.id === t.ownerHeroId && !u.isSoldier);
        if (!owner) { t.hp = 0; continue; }
        // 😱 v7.7 近身威壓：王或宿敵真正逼近主將／親衛 260px 內才嚇破膽（長達 12 秒，按穩定軍心／開無雙／斬王立即解除！）
        if ((owner.meritRank || 1) < 5) {
          if (!t.panickedBossIds) t.panickedBossIds = new Set();
          for (const be of state.enemies) {
            if (be.dead || be.spawnInvuln > 0) continue;
            const bDef = getEnemyDef(be.type) || {};
            if (!bDef.boss && !be.isRival) continue;
            if (t.panickedBossIds.has(be.id)) continue;
            if (Math.hypot(be.x - t.x, be.y - t.y) <= 260 || Math.hypot(be.x - owner.x, be.y - owner.y) <= 260) {
              t.panickedBossIds.add(be.id);
              t.panicTimer = 7.5;
              t.panicBossId = be.id;
              t.panicTurnCd = 0.05;
              playSfx("panic");
              addFloatText(t.x, t.y - 54, "😱 王來了快逃!!", "#ff9eb0", 13.5, true);
              if (!be._warnedPanic) {
                be._warnedPanic = true;
                showToast(`😱 【${bDef.name || "魔王"}】逼近陣前！親衛嚇到亂竄（開大或君主可安撫）`, "", true);
              }
              break;
            }
          }
          if (t.panicTimer > 0 && t.panicBossId && !state.enemies.some(be => !be.dead && be.id === t.panicBossId)) {
            t.panicTimer = 0; t.panicBossId = null;
          }
        }
        if (t.panicTimer > 0) {
          t.panicTimer = Math.max(0, t.panicTimer - step);
          t.panicTurnCd = (t.panicTurnCd || 0) - step;
          if (t.panicTurnCd <= 0) {
            t.panicTurnCd = 0.28 + Math.random() * 0.22;
            const ang = Math.random() * Math.PI * 2;
            t.panicDirX = Math.cos(ang); t.panicDirY = Math.sin(ang);
          }
          t.x = Math.max(60, Math.min(MAP_W - 60, t.x + t.panicDirX * 165 * step));
          t.y = Math.max(220, Math.min(MAP_H - 120, t.y + t.panicDirY * 145 * step));
          // 限制在主將周圍 135px 內亂竄，畫面搞笑又不跑丟
          const dxo = t.x - owner.x, dyo = t.y - owner.y, ddo = Math.hypot(dxo, dyo);
          if (ddo > 135) { t.x = owner.x + (dxo / ddo) * 135; t.y = owner.y + (dyo / ddo) * 135; }
          t.facing = t.panicDirX >= 0 ? 1 : -1;
          t.isMoving = true;
          continue;
        }
        // 🛡️⚔️🏹 v8.8 方案 A：重盾親衛直接站上馬路中央卡怪(最多2隻)；長槍站路緣穿刺不卡怪；弓兵站主將側翼對空！
        const roadPt = findNearestRoadPoint(owner.x, owner.y);
        const slotOff = ((t.escortSlot || 0) === 0 ? -1 : 1);
        let hx = owner.x + slotOff * 58, hy = owner.y + 28;
        if (t.heroId === "soldier_shield") {
          hx = roadPt.x + roadPt.tx * (slotOff * 22);
          hy = roadPt.y + roadPt.ty * (slotOff * 22);
          t.effBlock = 2; // 嚴格最多卡 2 隻地面怪，且受有限耐力限制！
          if (typeof t.maxStamina !== "number") { t.maxStamina = 5.5; t.stamina = 5.5; }
          if ((t.blockingCount || 0) === 0 && t.stamina < t.maxStamina) t.stamina = Math.min(t.maxStamina, t.stamina + step * 0.85);
        } else if (t.heroId === "soldier_spear") {
          const rx = owner.x - roadPt.x, ry = owner.y - roadPt.y;
          const rl = Math.hypot(rx, ry) || 1;
          hx = roadPt.x + (rx / rl) * 38 + roadPt.tx * (slotOff * 24);
          hy = roadPt.y + (ry / rl) * 38 + roadPt.ty * (slotOff * 24);
          t.effBlock = 0; // 長槍無法攔怪！
        } else {
          hx = owner.x + slotOff * 62;
          hy = owner.y + 26;
          t.effBlock = 0; // 弓兵無法攔怪！
        }
        const dx = hx - t.x, dy = hy - t.y, dd = Math.hypot(dx, dy);
        if (dd > 10) { t.x += (dx / dd) * 220 * step; t.y += (dy / dd) * 220 * step; t.facing = dx >= 0 ? 1 : -1; t.isMoving = true; }
        else { t.isMoving = false; }
      } else if (t.isMoving) {
        const dx = t.targetX - t.x, dy = t.targetY - t.y;
        const dist = Math.hypot(dx, dy);
        const mv = 560 * step;
        if (dist <= mv) {
          t.x = t.targetX; t.y = t.targetY; t.isMoving = false;
          addRing(t.x, t.y, 44, "#ffe28a", 3);
        } else {
          t.x += (dx / dist) * mv; t.y += (dy / dist) * mv;
          t.facing = dx >= 0 ? 1 : -1;
          if (Math.random() < 0.35) addSparks(t.x, t.y, "#e6d8b5", 1);
        }
      }
    }

    const path = state.stage.path;
    const slipZones = state.gameMode === "A" ? (state.stage.slipZones || []) : [];

    // 2. 敵軍更新（模式 A 走九曲折線 / 模式 B 走 4 路正面進攻＋前排盾牆實體攔截！）
    for (const e of state.enemies) {
      if (e.dead) continue;
      e.blockedById = null;
      if (e.spawnInvuln > 0) e.spawnInvuln = Math.max(0, e.spawnInvuln - step);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) { e.slowTimer -= step; if (e.slowTimer <= 0) e.slowFactor = 0; }
      if (e.armorBrokenTimer > 0) { e.armorBrokenTimer -= step; if (e.armorBrokenTimer <= 0) e.armorBreakVal = 0; }
      if (e.magBrokenTimer > 0) { e.magBrokenTimer -= step; if (e.magBrokenTimer <= 0) e.magBreakVal = 0; }
      if (e.shockProcCd > 0) e.shockProcCd = Math.max(0, e.shockProcCd - step);
      if (e.shockTimer > 0) { e.shockTimer -= step; if (e.shockTimer <= 0) e.shockSource = null; }
      if (e.antiHealTimer > 0) { e.antiHealTimer -= step; if (e.antiHealTimer <= 0) e.antiHealPct = 0; }
      if (e.vulnTimer > 0) { e.vulnTimer -= step; if (e.vulnTimer <= 0) e.vulnMult = 1; }
      if (e.revealTimer > 0) { e.revealTimer -= step; if (e.revealTimer <= 0) e.revealed = false; }

      if (e.stealth && !e.revealed) {
        for (const t of state.towers) {
          if (t.respawnTimer > 0 || t.downTimer > 0 || t.isSidelineMonarch) continue;
          const d = Math.hypot(e.x - t.x, e.y - t.y);
          const uDefS = getUnitDef(t.heroId) || {};
          if (t.canSeeStealth && d <= t.effRange) {
            e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 2.5); break;
          }
          // 近戰貼身（118px）或軍師近身洞察（148px）直接撞破潛行，不再死綁軍師！
          // v7.5 潛行怪防卡關：靠近任一友軍 148px 內直接現身，前期零反隱裝也能穩過！
          if (d <= 148) {
            e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 4.0);
            addFloatText(e.x, e.y - 54, "👁️現形!", "#8ceeff", 12, false);
            break;
          }
        }
      }

      if (e.bleedTimer > 0) {
        e.bleedTimer -= step; e.hp -= e.bleedDps * step;
        if (e.hp <= 0) { killEnemy(e, null); continue; }
      }
      if (e.burnTimer > 0) {
        e.burnTimer -= step; e.burnTick = (e.burnTick || 0) + step;
        if (e.burnTick >= 0.50) {
          e.burnTick -= 0.50;
          const bType = (e.burnSource && e.burnSource.heroId === "zhouyu" && hasSkill(e.burnSource, 9, "B")) ? "true" : "lightning";
          damageEnemy(e, (e.burnDps || 24) * 0.50, bType, e.burnSource, false, { silent: true, noCombo: true });
          if (e.dead) continue;
        }
      }
      if (e.curseTimer > 0) {
        e.curseTimer -= step; e.curseTick = (e.curseTick || 0) + step;
        if (e.curseTick >= 0.50) {
          e.curseTick -= 0.50;
          damageEnemy(e, (e.curseDps || 32) * 0.50, "true", e.curseSource, false, { silent: true, noCombo: true });
          if (e.dead) continue;
        }
      }
      // ⚔️ 宿敵武將踢館攻擊 AI（主動攻擊射程內我方武將！）
      if (e.isRival && e.spawnInvuln <= 0 && e.stunTimer <= 0) {
        e.rivalAtkCd = (e.rivalAtkCd || 0.8) - step;
        if (e.rivalAtkCd <= 0) {
          const rDef = RIVALS[e.type];
          const rRange = rDef.heroAtkRange || 215;
          const myTargets = state.towers.filter(t => !(t.downTimer > 0) && !(t.respawnTimer > 0) && !t.ultDash && Math.hypot(t.x - e.x, t.y - e.y) <= rRange);
          if (myTargets.length) {
            myTargets.sort((a, b) => {
              if (e.type === "rival_lumeng") {
                const ga = a.heroId === "guanyu" ? -300 : 0, gb = b.heroId === "guanyu" ? -300 : 0;
                return (Math.hypot(a.x - e.x, a.y - e.y) + ga) - (Math.hypot(b.x - e.x, b.y - e.y) + gb);
              }
              return Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y);
            });
            const tgtHero = myTargets[0];
            e.rivalAtkCd = rDef.heroAtkCd || 1.65;
            const rDiffM = state.gameMode === "B" ? (getActiveModeBDiff().dmgMul || 1.0) : (1 + Math.max(0, (state.stage.index || 1) - 1) * 0.20);
            const rDmg = Math.round((rDef.heroAtkDmg || 150) * (1 + Math.max(0, state.waveIdx - 2) * 0.14) * rDiffM);
            state.beams.push({ x1: e.x, y1: e.y - 36, x2: tgtHero.x, y2: tgtHero.y - 34, color: rDef.color || "#ff3b5c", width: 5.5, jagged: e.type === "rival_simayi" || e.type === "rival_lubu", life: 0.28, maxLife: 0.28 });
            state.skillFx.push({ kind: "halberdCross", x: tgtHero.x, y: tgtHero.y - 26, radius: 46, life: 0.28, maxLife: 0.28 });
            damageFriendlyUnit(tgtHero, rDmg, e);
            if ((rDef.heroAtkAoe || 0) > 0) {
              for (const otherH of myTargets) {
                if (otherH.id !== tgtHero.id && Math.hypot(otherH.x - tgtHero.x, otherH.y - tgtHero.y) <= rDef.heroAtkAoe) {
                  damageFriendlyUnit(otherH, Math.round(rDmg * 0.60), e);
                }
              }
            }
          } else {
            e.rivalAtkCd = 0.35;
          }
        }
      }

      if (e.healer) {
        e.healCd -= step;
        if (e.healCd <= 0) {
          e.healCd = 2.6;
          let healedAny = false;
          for (const ally of state.enemies) {
            if (ally.dead || ally.hp >= ally.maxHp) continue;
            if (Math.hypot(ally.x - e.x, ally.y - e.y) <= 175) {
              // ⚖️ v10.3 修復奶媽對頭目回 20% 最大血（+37,000血/2.6s 無限拖時 Bug！）：對王/宿敵嚴格封頂 4%
              const _isBigAlly = !!((getEnemyDef(ally.type) || {}).boss || ally.isRival || ally.isArenaBoss);
              const rawHeal = _isBigAlly
                ? Math.min(ally.maxHp * 0.04, state.gameMode === "B" ? 2400 : 1200)
                : (ally.maxHp * 0.18);
              const antiP = ally.antiHealTimer > 0 ? ally.antiHealPct : 0;
              const amt = rawHeal * Math.max(0, 1 - antiP);
              if (antiP >= 0.99 && ally.reverseHealSource && !ally.dead) {
                // 張飛 Lv.3B 丈八血矛：100% 封療並將被禁療量反噬為真傷！
                const rev = Math.min(ally.reverseHealSource.effDmg * 4.5, rawHeal * 0.65);
                damageEnemy(ally, rev, "true", ally.reverseHealSource, false, { silent: true, noCombo: true });
                addFloatText(ally.x, ally.y - 62, "💔禁療反噬!", "#ff6680", 12.5, false);
              } else if (amt > 1) {
                ally.hp = Math.min(ally.maxHp, ally.hp + amt);
                state.beams.push({ x1: e.x, y1: e.y - 30, x2: ally.x, y2: ally.y - 30, color: "#52e396", width: 3.2, life: 0.35, maxLife: 0.35 });
                healedAny = true;
              }
            }
          }
          if (healedAny) addRing(e.x, e.y - 24, 52, "#52e396", 2.5);
        }
      }

      e.onSlip = false;
      for (const z of slipZones) {
        const dx = (e.x - z.x) / z.r, dy = (e.y - z.y) / (z.r * 0.72);
        if (dx * dx + dy * dy <= 1) { e.onSlip = true; break; }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= step;
        if (e.stunTimer <= 0 && e.pendingImmune > 0) { e.stunImmune = e.pendingImmune; e.pendingImmune = 0; }
        continue;
      }
      if (e.stunImmune > 0) e.stunImmune = Math.max(0, e.stunImmune - step);
      if (e.hasteTimer > 0) e.hasteTimer = Math.max(0, e.hasteTimer - step);
      if (e.fearedTimer > 0) e.fearedTimer = Math.max(0, e.fearedTimer - step);
      if ((e.ccImmuneTimer || 0) > 0) e.ccImmuneTimer = Math.max(0, e.ccImmuneTimer - step);
      // 🧬 v9.1 章節敵軍週期特質：結界再生盾(第3章+) & 不屈淨化(第5章+)
      if (state.gameMode === "A" && e.spawnInvuln <= 0) {
        const _edT = getEnemyDef(e.type) || {};
        const _isHeavyOrElite = !!(_edT.special || (_edT.armor || 0) >= 0.45 || _edT.boss || e.isRival);
        if (_isHeavyOrElite && stageHasEnemyTrait("ward_shield")) {
          e._wardCd = (typeof e._wardCd === "number" ? e._wardCd : 6.0) - step;
          if (e._wardCd <= 0) {
            e._wardCd = 10.0;
            const addSh = Math.round(e.maxHp * 0.14);
            e.shield = Math.min(Math.max(e.maxShield || 0, Math.round(e.maxHp * 0.35)), (e.shield || 0) + addSh);
            if (e.maxShield < e.shield) e.maxShield = e.shield;
            addRing(e.x, e.y - 24, 38, "#8ceeff", 2.5);
          }
        }
        if (_isHeavyOrElite && stageHasEnemyTrait("war_cleanse")) {
          e._cleanseCd = (typeof e._cleanseCd === "number" ? e._cleanseCd : 5.0) - step;
          if (e._cleanseCd <= 0) {
            e._cleanseCd = 8.0;
            e.slowTimer = 0; e.slowFactor = 0; e.vulnTimer = 0; e.vulnMult = 1;
            e.armorBrokenTimer = 0; e.armorBreakVal = 0; e.magBrokenTimer = 0; e.magBreakVal = 0;
            e.stunTimer = 0; e.ccImmuneTimer = 1.5;
            addRing(e.x, e.y - 24, 46, "#ff7a40", 3.0);
            addFloatText(e.x, e.y - 54, "🔥淨化霸體!", "#ff9e5e", 12, false);
          }
        }
      }

      const baguaSlow = 1.0;
      const stormMud = (state.gameMode === "A" && state.weatherId === "storm" && !(getEnemyDef(e.type) || {}).flying) ? 0.82 : 1.0;
      const effSlow = stageHasEnemyTrait("frost_bite") ? (e.slowFactor * 0.75) : e.slowFactor;
      const spd = e.speed * (1 - effSlow) * stormMud * (state.weiWhipActive ? 0.85 : 1.0) * (e.onSlip ? 1.22 : 1.0) * (e.hasteTimer > 0 ? 1.35 : 1.0);
      const def = (getEnemyDef(e.type) || {});

      if (state.gameMode === "B") {
        // v7.3 模式 B：敵軍多路戰法突破（分路進攻＋繞過滿載盾兵切弓手＋同類防擠團！）
        e.attackingCamp = false;
        const bw = def.blockWeight || 1;
        const chituSpd = ((e.heldEquipId === "eq_m_chitu") ? 1.25 : 1.0) * (state.enemyFrenzyTimer > 0 ? 1.28 : 1.0);
        const isRangedEnemy = (e.type === "fox" || e.type === "crow" || e.type === "snake" || e.type === "rival_simayi" || e.type === "rival_zhouyu");
        const atkRange = isRangedEnemy ? 168 : (e.isArenaBoss || def.boss || e.isRival ? 74 : 52);

        const aliveAllies = state.towers.filter(t => !t.isSidelineMonarch && !(t.respawnTimer > 0) && !t.ultDash);
        if (aliveAllies.length === 0) continue;

        const activeDuelB = (state.duel && state.duel.phase === "active") ? state.duel : null;
        const isDuelBoss = !!(activeDuelB && e.id === activeDuelB.enemyId);
        let allyPool = aliveAllies;
        if (activeDuelB) {
          if (isDuelBoss) {
            const dIds = getActiveDuelHeroIds();
            const dPool = aliveAllies.filter(t => dIds.includes(t.id));
            if (dPool.length) allyPool = dPool;
          } else if (!activeDuelB.enemyGank) {
            const dIds = getActiveDuelHeroIds();
            const oPool = aliveAllies.filter(t => !dIds.includes(t.id));
            if (oPool.length) allyPool = oPool;
          }
        }

        // 1. 🛡️ v10.0.5 盾兵僅擋敵方小兵，絕不擋敵方武將／魔王！（敵將／魔王僅能由我方前排武將正面攔截）
        const isEnemyGeneral = !!(e.isRival || def.boss || e.isArenaBoss);
        let interceptShield = null;
        if (!isDuelBoss && !def.flying && !isRangedEnemy) {
          let bestShD = state.shieldWallOn ? 180 : 145;
          for (const t of allyPool) {
            if (isEnemyGeneral && t.isSoldier) continue; // 小兵擋不住敵方武將與魔王！
            const uRow = (getUnitDef(t.heroId) || {}).row;
            if (uRow !== "front") continue;
            const d = Math.hypot(t.x - e.x, t.y - e.y);
            if (d < bestShD && (t.blockingCount + bw <= (t.effBlock || 6))) {
              bestShD = d; interceptShield = t;
            }
          }
        }

        let targetUnit = interceptShield;
        if (!targetUnit) {
          let bestPri = 1e9;
          for (const t of allyPool) {
            const d = Math.hypot(t.x - e.x, t.y - e.y);
            const uRow = (getUnitDef(t.heroId) || {}).row;
            let pri = d;
            if (!isDuelBoss) {
              // 敵方武將／魔王無視廉價盾兵，直接衝向我方武將開戰（場上無武將時才清小兵）
              if (isEnemyGeneral && !t.isSoldier) pri -= 720;
              else if (e.flankArcher && uRow === "back") pri -= 260;
              else if (e.tacticRole === "flankLeft" || e.tacticRole === "flankRight") {
                if (uRow === "back") pri -= 160;
                else if (uRow === "mid") pri -= 80;
              }
            }
            if (pri < bestPri) { bestPri = pri; targetUnit = t; }
          }
        }

        if (targetUnit) {
          const dx = targetUnit.x - e.x, dy = targetUnit.y - e.y, dist = Math.hypot(dx, dy) || 1;
          if (Math.abs(dx) > 3) e.facing = dx >= 0 ? 1 : -1;
          if (dist <= atkRange) {
            if (!isRangedEnemy && !def.flying) {
              targetUnit.blockingCount += bw;
              e.blockedById = targetUnit.id;
            }
            e.atkCd -= step * chituSpd * (isDuelBoss ? 1.25 : 1.0);
            if (e.atkCd <= 0) {
              e.atkCd = (def.boss || e.isRival) ? 1.65 : 1.42;
              const rawAtk = def.heroAtkDmg || def.atkDmg || 18;
              const stepDmgArr = [0.84, 0.96, 1.08, 1.22, 1.36, 1.50, 1.66];
              const bDiffDmg = state.gameMode === "B" ? (getActiveModeBDiff().dmgMul || 1.0) : (1 + Math.max(0, (state.stage.index || 1) - 1) * 0.22);
              const vsSoldierMul = (targetUnit.isSoldier && !def.boss && !e.isRival) ? (stepDmgArr[Math.min(6, state.arenaStep || 0)] || 0.95) : 1.0;
              if ((e.panicTimer || 0) > 0 || (e.musouWindup || 0) > 0) continue;
              const eMoraleMul = state.gameMode === "B" ? (0.86 + ((state.enemyMoraleTier || 2) - 1) * 0.12) : 1.0;
              const _bHeroAtkM = state.gameMode === "B" ? (1 + Math.max(0, getAliveCombatHeroesB().length - 1) * 0.12) : 1.0;
              const _enrMul = (state.gameMode === "B" && e.isArenaBoss) ? (1 + (state.arenaBossEnrageLv || 0) * 0.28) : 1.0;
              const eDmg = Math.round(rawAtk * (1 + state.stage.index * 0.14) * vsSoldierMul * bDiffDmg * eMoraleMul * _bHeroAtkM * _enrMul);
              let actualVictim = targetUnit;
              if (isRangedEnemy && !isDuelBoss && state.shieldWallOn && ((getUnitDef(targetUnit.heroId) || {}).row !== "front")) {
                const wallSh = allyPool
                  .filter(u => u.isSoldier && u.heroId === "soldier_shield")
                  .sort((a, b) => Math.hypot(a.x - targetUnit.x, a.y - targetUnit.y) - Math.hypot(b.x - targetUnit.x, b.y - targetUnit.y))[0];
                if (wallSh) {
                  actualVictim = wallSh;
                  addFloatText(wallSh.x, wallSh.y - 54, "🛡️盾牆格擋!", "#8effca", 11.5, false);
                }
              }
              if (isRangedEnemy) {
                state.beams.push({ x1: e.x, y1: e.y - 30, x2: actualVictim.x, y2: actualVictim.y - 26, color: actualVictim !== targetUnit ? "#8effca" : "#ff7a90", width: 3.6, jagged: false, life: 0.22, maxLife: 0.22 });
              }
              damageFriendlyUnit(actualVictim, eDmg, e);
              if (e.heldEquipId) triggerBossHeldEquipAttack(e, targetUnit, eDmg);
              if ((def.boss || e.isRival) && (def.heroAtkAoe || 85) > 0) {
                for (const otherU of aliveAllies) {
                  const _aoeR = (def.heroAtkAoe || 85) * (e.isArenaBoss ? (1 + (state.arenaBossEnrageLv || 0) * 0.15) : 1.0);
                  if (otherU.id !== targetUnit.id && Math.hypot(otherU.x - targetUnit.x, otherU.y - targetUnit.y) <= _aoeR) {
                    damageFriendlyUnit(otherU, Math.round(eDmg * 0.55), e);
                  }
                }
              }
            }
          } else {
            // 多路突破導航：前半段沿指定路線（左翼／右翼／中路）拉開陣形，繞過滿載盾兵往後排突破！
            let goalX = targetUnit.x, goalY = targetUnit.y;
            if (!interceptShield && e.y < 690 && (e.tacticRole === "flankLeft" || e.tacticRole === "flankRight" || e.tacticRole === "backlineDiver")) {
              goalX = e.laneX || goalX;
              goalY = Math.min(targetUnit.y, e.y + 130);
            }
            let mx = goalX - e.x, my = goalY - e.y;
            const ml = Math.hypot(mx, my) || 1;
            mx /= ml; my /= ml;

            // 繞過已被其他敵人卡滿的前排盾兵，主動嘗試兩翼突破！
            if (!interceptShield && !def.flying) {
              for (const t of aliveAllies) {
                if ((getUnitDef(t.heroId) || {}).row !== "front") continue;
                if (t.blockingCount < (t.effBlock || 6)) continue;
                const sx = e.x - t.x, sy = e.y - t.y, sd = Math.hypot(sx, sy);
                if (sd > 1 && sd < 92) {
                  const sideDir = (e.x < t.x) ? -1 : 1;
                  mx += sideDir * 0.85;
                  my += 0.35;
                }
              }
            }

            // 敵軍同類 38px 柔和散開（徹底告別 20 隻怪疊成一坨！）
            let sepX = 0, sepY = 0;
            for (const oe of state.enemies) {
              if (oe.id === e.id || oe.dead) continue;
              const ox = e.x - oe.x, oy = e.y - oe.y;
              const od = Math.hypot(ox, oy);
              if (od > 0.1 && od < 38) {
                const w = (38 - od) / 38;
                sepX += (ox / od) * w; sepY += (oy / od) * w;
              }
            }
            const fx = mx + sepX * 0.85, fy = my + sepY * 0.85;
            const fl = Math.hypot(fx, fy) || 1;
            if ((e.kbTimer || 0) > 0) {
              e.kbTimer = Math.max(0, e.kbTimer - step);
              e.x = Math.max(MODE_B_FIELD.minX, Math.min(MODE_B_FIELD.maxX, e.x + (e.kbVx || 0) * step));
              e.y = Math.max(MODE_B_FIELD.minY, Math.min(MODE_B_FIELD.maxY, e.y + (e.kbVy || 0) * step));
              e.kbVx *= 0.90; e.kbVy *= 0.90;
            } else if ((e.panicTimer || 0) > 0) {
              const pAng = Math.sin(state.time * 5 + e.id) * 1.4 - Math.PI / 2;
              const pm = spd * 0.55 * step;
              e.x = Math.max(MODE_B_FIELD.minX, Math.min(MODE_B_FIELD.maxX, e.x + Math.cos(pAng) * pm));
              e.y = Math.max(MODE_B_FIELD.minY, Math.min(MODE_B_FIELD.maxY, e.y + Math.sin(pAng) * pm));
            } else {
              const eChargeSpd = (state.enemyTacticActive === "charge" && !isRangedEnemy) ? 1.38 : ((state.enemyTacticActive === "shield" && (e.type === "boar" || e.type === "turtle")) ? 0.20 : 1.0);
              const move = spd * 0.47 * chituSpd * eChargeSpd * step;
              e.x = Math.max(MODE_B_FIELD.minX, Math.min(MODE_B_FIELD.maxX, e.x + (fx / fl) * move));
              e.y = Math.max(MODE_B_FIELD.minY, Math.min(MODE_B_FIELD.maxY, e.y + (fy / fl) * move));
              e.progress += move;
            }
          }
        }
      } else {
        // 🛡️ v10.0.5 模式 A 實體路障攔截：重盾親衛僅擋一般地面小兵（頭目與宿命武將無視盾兵直接踏過！）
        let blockerA = null;
        if (!def.flying && !def.boss && !e.isRival && e.spawnInvuln <= 0) {
          let bestBD = 46;
          for (const t of state.towers) {
            if (!t.isEscort || t.heroId !== "soldier_shield" || t.respawnTimer > 0 || t.downTimer > 0 || (t.panicTimer || 0) > 0 || e.y < 320) continue;
            if ((t.blockingCount || 0) >= 2) continue;
            const d = Math.hypot(t.x - e.x, t.y - e.y);
            if (d < bestBD) { bestBD = d; blockerA = t; }
          }
        }
        if (blockerA) {
          blockerA.blockingCount = (blockerA.blockingCount || 0) + 1;
          if (typeof blockerA.maxStamina !== "number") { blockerA.maxStamina = 5.5; blockerA.stamina = 5.5; }
          blockerA.stamina = Math.max(0, blockerA.stamina - step);
          if (blockerA.stamina <= 0) {
            const _escCd = Math.max(5.0, 12.0 - (getTechBonuses().escortReviveCut || 0));
            blockerA.respawnTimer = _escCd;
            blockerA.stamina = blockerA.maxStamina;
            blockerA.blockingCount = 0;
            addFloatText(blockerA.x, blockerA.y - 54, `💨 盾兵休整(${_escCd}s)`, "#ffe082", 12.5, false);
            continue;
          }
          e.blockedById = blockerA.id;
          if (Math.abs(blockerA.x - e.x) > 2) e.facing = blockerA.x >= e.x ? 1 : -1;
          e.atkCd = (e.atkCd || 0.7) - step;
          if (e.atkCd <= 0) {
            e.atkCd = (def.boss || e.isRival) ? 1.35 : 1.25;
            const eHitDmg = Math.round((def.atkDmg || 22) * (1 + state.waveIdx * 0.12));
            damageFriendlyUnit(blockerA, eHitDmg, e);
          }
          continue;
        }
        const ePath = (state.stage.paths && state.stage.paths[e.pathIdx || 0]) || path;
        const tgt = ePath[e.wp];
        if (!tgt) continue;
        const isLastWp = e.wp >= ePath.length - 1;
        const txW = tgt.x + (isLastWp ? 0 : (e.laneOffX || 0));
        const tyW = tgt.y + (isLastWp ? 0 : (e.laneOffY || 0));
        const dx = txW - e.x, dy = tyW - e.y, dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 1) e.facing = dx >= 0 ? 1 : -1;
        const move = spd * step;
        if (dist <= move) {
          e.x = txW; e.y = tyW; e.progress += dist; e.wp++;
          if (e.wp >= ePath.length) {
            e.dead = true; state.leakedThisWave = true;
            const loss = def.dmg || 1;
            state.hp = Math.max(0, state.hp - loss);
            const endPt = ePath[ePath.length - 1];
            addFloatText(endPt.x, endPt.y - 36, `💔 -${loss}`, "#ff5252", 18, true);
            if (state.hp <= 0) { finishGame(false); return; }
          }
        } else {
          e.x += (dx / dist) * move; e.y += (dy / dist) * move; e.progress += move;
        }
      }
    }
    state.enemies = state.enemies.filter(e => !e.dead);

    // 3. 我方全體開火與自動衝陣無雙
    const hasBossAlive = state.enemies.some(e => !e.dead && e.spawnInvuln <= 0 && ((getEnemyDef(e.type) || {}).boss || e.isRival));
    for (const t of state.towers) {
      if (t.atkAnim > 0) t.atkAnim = Math.max(0, t.atkAnim - dt * 3.4);
      if (t.frenzyTimer > 0) t.frenzyTimer = Math.max(0, t.frenzyTimer - step);
      if (t.puffedTimer > 0) t.puffedTimer = Math.max(0, t.puffedTimer - step);
      if (t.eventBuffTimer > 0) t.eventBuffTimer = Math.max(0, t.eventBuffTimer - step);
      if (t.eventDebuffTimer > 0) t.eventDebuffTimer = Math.max(0, t.eventDebuffTimer - step);
      if (t.wineBuffTimer > 0) t.wineBuffTimer = Math.max(0, t.wineBuffTimer - step);
      if (t.monCritTimer > 0) t.monCritTimer = Math.max(0, t.monCritTimer - step);
      if (t.monFireTimer > 0) t.monFireTimer = Math.max(0, t.monFireTimer - step);
      if (t.eatingTimer > 0) {
        t.eatingTimer -= step;
        if (t.eatingTimer <= 0) {
          t.eatingTimer = 0;
          const nm = (getUnitDef(t.heroId) || {}).name || "武將";
          if (Math.random() < 0.55) {
            t.eventBuffTimer = 8.0;
            t.hp = Math.min(t.maxHp, t.hp + t.maxHp * 0.25);
            addFloatText(t.x, t.y - 82, "🍗吃飽爆發! 攻+40%速+35%", "#7effb2", 15, true);
            showToast(`🍗 【${nm}】吃完軍糧戰力爆表（攻+40%・速+35% 8s）！`, "", true);
            playSfx("meat");
          } else {
            t.eventDebuffTimer = 6.0;
            addFloatText(t.x, t.y - 82, "🤢吃太撐跑不動! 速-30%", "#ff9eb0", 15, true);
            showToast(`🤢 【${nm}】吃太撐鬧肚子（攻速 -30% 6s）…`, "", true);
            playSfx("hit");
          }
        }
        continue;
      }
      if (t.ultFrenzyTimer > 0) t.ultFrenzyTimer = Math.max(0, t.ultFrenzyTimer - step);
      // 👹 呂布定期發動「鬼神震懾」威壓波！
      if (!t.isSoldier && t.heroId === "demon_guanyu" && state.gameMode === "B" && state.phase === "battle" && state.enemies.length > 0 && !(t.respawnTimer > 0) && (t.demonStacks || 0) >= 5) {
        t.hp = Math.max(1, t.hp - t.maxHp * 0.022 * step);
      }
      if (!t.isSoldier && t.heroId === "lubu" && state.phase === "battle" && !(t.downTimer > 0) && !(t.respawnTimer > 0)) {
        if (typeof t.lubuFearCd !== "number") t.lubuFearCd = 1.2;
        t.lubuFearCd -= step;
        if (t.lubuFearCd <= 0 && state.enemies.length > 0) {
          const baseCd = Math.max(3.8, 7.0 - ((t.treeFx && t.treeFx.lubuFearCdCut) || 0));
          t.lubuFearCd = baseCd;
          triggerLubuFearPulse(t);
        }
      }
      if (t.moveBoostTimer > 0) t.moveBoostTimer = Math.max(0, t.moveBoostTimer - step);
      while (t.recentHits.length && state.time - t.recentHits[0].t > 5) t.recentHits.shift();

      if (t.respawnTimer > 0 || t.downTimer > 0 || t.ultDash || (t.panicTimer || 0) > 0 || (state.gameMode === "A" && t.isMoving && !t.isEscort) || (t.scatterTimer || 0) > 0) continue;

      const uDefAct = getUnitDef(t.heroId);
      const isPureSupport = !!(uDefAct && uDefAct.isSupport);

      if (!t.isSoldier && state.gameMode === "A" && !canHeroUseUltA(t) && (t.rage || 0) > 95) {
        t.rage = 95;
      }
      if (!t.isSoldier && canHeroUseUltA(t) && (t.rage || 0) >= 100 && state.enemies.length > 0) {
        if (state.autoUltMode === "auto") {
          castUltimate(t);
          continue;
        }
      }

      if (isPureSupport) {
        if (state.phase === "battle" && state.enemies.length > 0) {
          const _rCapS = canHeroUseUltA(t) ? 100 : 95;
          t.rage = Math.min(_rCapS, (t.rage || 0) + 1.35 * step * (t.rageGainMult || 1.0) * (hasRelic("r_rage") ? 1.45 : 1.0));
        }
        t.cd -= step;
        if (t.cd <= 0 && (state.phase === "battle" || state.towers.some(a => a.hp < a.maxHp || a.downTimer > 0))) {
          performMonarchSupport(t);
          const sp = t.effRate * (state.feastTimer > 0 ? 1.45 : (state.drumTimer > 0 ? 1.25 : 1.0));
          t.cd = 1 / Math.min(4.0, sp);
        }
        continue;
      }

      t.cd -= step;
      if (t.cd <= 0) {
        const tgt = pickTarget(t);
        if (tgt) {
          fireUnit(t, tgt);
          if (!t.isSoldier && t.treeFx) {
            if (t.treeFx.rampSpdMax) {
              if (t._rampTgtId === tgt.id) t._treeRamp = Math.min(t.treeFx.rampSpdMax, (t._treeRamp || 0) + 0.06);
              else { t._rampTgtId = tgt.id; t._treeRamp = 0.06; }
            }
            if (t.treeFx.doubleHitChance && !tgt.dead && Math.random() < t.treeFx.doubleHitChance) {
              damageEnemy(tgt, t.effDmg * 0.80, (HEROES[t.heroId] || {}).dmgType || "phys", t, false, { silent: true, noCombo: true });
            }
            if (t.treeFx.mageFreezeEvery3 && (t.atkCount % 3 === 0) && !tgt.dead) {
              applyStun(tgt, t.treeFx.mageFreezeEvery3 * (1 + (t.treeFx.ccDurAdd || 0)));
            }
          }
          if (!t.isSoldier) {
            const baseGain = Math.min(3.4, Math.max(1.2, (state.gameMode === "B" ? 1.8 : 1.45) / Math.max(0.42, HEROES[t.heroId].rate)));
            const duelRageM = (isUnitInActiveDuel(t) ? 1.35 : 1.0) * (1 + (getTechBonuses().rageAdd || 0));
            const _rCapAtk = canHeroUseUltA(t) ? 100 : 95;
            t.rage = Math.min(_rCapAtk, (t.rage || 0) + baseGain * duelRageM * (t.rageGainMult || 1.0) * (hasRelic("r_rage") ? 1.45 : 1.0) * (state.feastTimer > 0 ? 2.0 : 1.0));
          }
          let effSpd = t.effRate;
          if (t.heroId === "zhaoyun") effSpd *= (1 + t.rampStacks * 0.045);
          if (t.heroId === "xiahoudun" && hasSkill(t, 6, "B")) effSpd *= (1 + (t.rampStacks || 0) * 0.04);
          if (t.heroId === "xiahoudun" && hasSkill(t, 9, "B") && t.hp < t.maxHp * 0.60) effSpd *= 1.40;
          if (t.heroId === "luxun" && hasSkill(t, 6, "B")) effSpd *= (1 + (t.luxunStacks || 0) * 0.12);
          if (t.heroId === "dianwei" && hasSkill(t, 3, "A")) {
            const nearCnt = state.enemies.filter(e => !e.dead && Math.hypot(e.x - t.x, e.y - t.y) <= 185).length;
            effSpd *= (1 + Math.min(8, nearCnt) * 0.08);
          }
          if (state.monarchModTimer > 0) effSpd *= Math.max(0.65, 1 + state.monarchModSpd);
          if (state.gameMode === "B" && state.chargeOrderTimer > 0 && t.isSoldier && t.heroId === "soldier_spear") effSpd *= 1.35;
          if (state.gameMode === "B" && (state.sniperVolleyTimer || 0) > 0 && ((getUnitDef(t.heroId) || {}).row === "back")) effSpd *= 1.42;
          if ((t.boneFrenzyTimer || 0) > 0) effSpd *= 1.45;
          if ((t.frisbeeHypeTimer || 0) > 0) effSpd *= 1.30;
          if (state.gameMode === "B" && (state.drumTimer || 0) > 0) effSpd *= 1.24;
          if (state.gameMode === "B" && state.shieldWallOn && t.isSoldier && t.heroId === "soldier_shield") effSpd *= 0.40;
          if (state.volleyOrderTimer > 0 && uDefAct.row === "back") effSpd *= 1.45;
          if (state.gameMode === "B") effSpd *= 0.76;
          if (isUnitInActiveDuel(t)) effSpd *= 1.25;
          if (state.rallyOrderTimer > 0) effSpd *= 1.20;
          if (t._treeRamp) effSpd *= (1 + t._treeRamp);
          if ((t.monFireTimer || 0) > 0) effSpd *= 1.35;
          if ((t.eventBuffTimer || 0) > 0) effSpd *= 1.35;
          if ((t.puffedTimer || 0) > 0) effSpd *= 0.72;
          if ((t.eventDebuffTimer || 0) > 0) effSpd *= 0.70;
          else if (state.drumTimer > 0) effSpd *= 1.25;
          if (t.frenzyTimer > 0) effSpd *= 1.55;
          if (t.ultFrenzyTimer > 0) effSpd *= 1.90;
          if (t.moveBoostTimer > 0) effSpd *= 1.45;
          t.cd = 1 / Math.min(4.8, effSpd);
        }
      }
    }

    // 4. 箭矢／法球彈道
    if (state.gameMode === "B" && state.phase === "battle") resolveModeBCollisions();
    if (state.phase === "battle") updateDogRoombasAndDrops(step);
    const aliveProj = [];
    for (const p of state.projectiles) {
      if (p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y - 26; }
      const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy);
      const move = p.speed * step;
      if (dist <= move) {
        if (p.target && !p.target.dead) {
          if (p.slowOnHit > 0) { p.target.slowTimer = Math.max(p.target.slowTimer, 2.2); p.target.slowFactor = Math.max(p.target.slowFactor, p.slowOnHit); }
          if (p.shockOnHit) { p.target.shockTimer = Math.max(p.target.shockTimer, 3.0); p.target.shockSource = p.tower; }
          if (p.vulnOnHit > 1) { p.target.vulnTimer = Math.max(p.target.vulnTimer, 3.0); p.target.vulnMult = Math.max(p.target.vulnMult, p.vulnOnHit); }
          if (p.armorBreakOnHit > 0) { p.target.armorBrokenTimer = Math.max(p.target.armorBrokenTimer, 4.5); p.target.armorBreakVal = Math.max(p.target.armorBreakVal, p.armorBreakOnHit); }
          const wasBurning = p.target.burnTimer > 0;
          if (p.burnOnHit) applyBurn(p.target, (p.tower ? p.tower.effDmg * 0.60 : 24), 4.5, p.tower, 0);
          damageEnemy(p.target, p.dmg, p.dmgType, p.tower, p.isCrit);
          if (p.detonateSmallOnBurn && wasBurning && !p.target.dead) {
            state.skillFx.push({ kind: "fireNova", x: p.target.x, y: p.target.y - 18, radius: 68, life: 0.24, maxLife: 0.24 });
            damageEnemy(p.target, p.dmg * 0.65, "true", p.tower, false, { silent: true, noCombo: true });
          }
          if ((p.bouncesLeft || 0) > 0) {
            if (!p.hitIds) p.hitIds = new Set();
            p.hitIds.add(p.target.id);
            const nextTgt = state.enemies.find(ne => !ne.dead && !p.hitIds.has(ne.id) && Math.hypot(ne.x - p.tx, ne.y - p.ty) <= 210);
            if (nextTgt) {
              aliveProj.push({
                ...p, x: p.tx, y: p.ty, target: nextTgt, tx: nextTgt.x, ty: nextTgt.y - 26,
                dmg: p.dmg * (p.noBounceDecay ? 1.0 : 0.88),
                bouncesLeft: p.bouncesLeft - 1, trail: [{ x: p.tx, y: p.ty }]
              });
            }
          }
          if (p.isFrisbee) {
            for (const ally of state.towers) {
              if (ally.isSoldier && !(ally.respawnTimer > 0) && Math.hypot(ally.x - p.tx, ally.y - p.ty) <= 145) {
                ally.frisbeeHypeTimer = 3.5;
              }
            }
          }
          if (p.fireSplash > 0) {
            addRing(p.tx, p.ty, p.fireSplash, "#ff8838", 3);
            let sc = 0;
            for (const oe of state.enemies) {
              if (sc >= 3) break;
              if (!oe.dead && oe.id !== p.target.id && Math.hypot(oe.x - p.tx, oe.y - p.ty) <= p.fireSplash) {
                damageEnemy(oe, p.dmg * 0.55, "phys", p.tower, false, { silent: true, noCombo: true }); sc++;
              }
            }
          }
        }
        addSparks(p.tx, p.ty, p.color, 3);
      } else {
        p.x += (dx / dist) * move; p.y += (dy / dist) * move;
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 6) p.trail.shift();
        aliveProj.push(p);
      }
    }
    state.projectiles = aliveProj;

    state.beams = state.beams.filter(b => { b.life -= step; return b.life > 0; });
    state.skillFx = state.skillFx.filter(fx => { fx.life -= step; return fx.life > 0; });
    state.particles = state.particles.filter(pt => {
      pt.life -= step;
      if (!pt.ring) { pt.x += (pt.vx || 0) * step; pt.y += (pt.vy || 0) * step; pt.vy = (pt.vy || 0) + 180 * step; }
      return pt.life > 0;
    });
    state.floatTexts = state.floatTexts.filter(f => {
      f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 40 * dt;
      return f.life > 0;
    });

    // 🌳 v10.1 犬國天賦技能樹・實戰幽默特效週期觸發（和牛空投／凌晨三點空吠／佔地盤滑倒）
    if (state.phase === "battle" && state.enemies.length > 0) {
      const _tbPer = getTechBonuses();
      if (_tbPer.treatBuffLv > 0) {
        state.stTreatCd = (typeof state.stTreatCd === "number" ? state.stTreatCd : 12.0) - step;
        if (state.stTreatCd <= 0) {
          state.stTreatCd = 17.0;
          const fighters = state.towers.filter(u => !u.isSoldier && !(HEROES[u.heroId] && HEROES[u.heroId].isSupport) && !(u.respawnTimer > 0) && !(u.downTimer > 0));
          if (fighters.length) {
            const lucky = fighters[Math.floor(Math.random() * fighters.length)];
            lucky.treatBuffTimer = 4.5;
            recalcBondsAndStats();
            addRing(lucky.x, lucky.y, 64, "#ff9f43", 3.6);
            addFloatText(lucky.x, lucky.y - 76, "🥩偷吃和牛乾! 速+30%", "#ffd466", 13.5, true);
          }
        }
      }
      if (_tbPer.barkUltLv > 0) {
        state.stBarkCd = (typeof state.stBarkCd === "number" ? state.stBarkCd : 11.0) - step;
        if (state.stBarkCd <= 0) {
          state.stBarkCd = 15.0;
          const aliveE = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
          if (aliveE.length) {
            const maxScare = _tbPer.barkUltLv * 3;
            let scared = 0;
            for (const se of aliveE) {
              if (scared >= maxScare) break;
              se.armorBrokenTimer = Math.max(se.armorBrokenTimer || 0, 5.0);
              se.armorBreakVal = Math.max(se.armorBreakVal || 0, 0.22);
              se.magBrokenTimer = Math.max(se.magBrokenTimer || 0, 5.0);
              se.magBreakVal = Math.max(se.magBreakVal || 0, 0.22);
              applyStun(se, 0.70);
              if (scared === 0) addFloatText(se.x, se.y - 68, "👻牆角有東西!?", "#c792ff", 14, true);
              scared++;
            }
            addRing(400, 620, 260, "#b87cff", 4.0);
          }
        }
      }
      if (_tbPer.peeSlipChance > 0) {
        state.stPeeCd = (typeof state.stPeeCd === "number" ? state.stPeeCd : 1.6) - step;
        if (state.stPeeCd <= 0) {
          state.stPeeCd = 1.6;
          const groundE = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0 && !(getEnemyDef(e.type) || {}).flying);
          if (groundE.length && Math.random() < _tbPer.peeSlipChance) {
            const slipE = groundE[Math.floor(Math.random() * groundE.length)];
            slipE.slowTimer = Math.max(slipE.slowTimer || 0, 2.2 * (1 + (_tbPer.ccDurAdd || 0)));
            slipE.slowFactor = Math.max(slipE.slowFactor || 0, 0.45);
            addFloatText(slipE.x, slipE.y - 54, "💦踩到地盤滑倒!", "#80e5ff", 12.5, false);
          }
        }
      }
    }

    // 5. 波次清場判定
    if (state.gameMode === "A" && state.phase === "battle" && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      const clearedNum = state.waveIdx + 1;
      if (!state.endlessMode && state.waveIdx >= state.stage.waves.length - 1) {
        finishGame(true);
      } else {
        settleWaveReward(false);
        const lord = getActiveLord();
        if (state.endlessMode && clearedNum > (lord.bestEndless || 0) && activeLordName && lordsMap[activeLordName]) {
          lordsMap[activeLordName].bestEndless = clearedNum;
          persistLordsLocal();
        }
        state.waveIdx++;
        state.phase = "prep";
        rollUpcomingRival();
        state.autoWaveTimer = state.autoWave ? ECON.autoWaveDelay : 0;
        autoSave(true);
        previewUpcomingWeatherIfNeeded();
        // 🧹 v9.7 模式 A 砍掉救場錦囊與頻繁彈窗：全場僅在打贏第 8 波首王與第 14 波二王時彈出一次 3 選 1，平常直接領錢零打斷！
        if (state.gameMode === "A") {
          if (clearedNum === 8 || clearedNum === 14 || (state.endlessMode && clearedNum % 6 === 0)) {
            openTacticChoiceModal(clearedNum);
          } else {
            const extraGold = 6 + Math.min(14, clearedNum);
            state.gold += extraGold;
            showToast(`💰 第 ${clearedNum} 波軍餉補給 +💰${extraGold}`, "", false);
          }
        }
      }
    }

    if (state.phase === "prep" && state.autoWave && state.waveIdx > 0 && modalOverlay.classList.contains("hidden") && endOverlay.classList.contains("hidden")) {
      if (state.autoWaveTimer <= 0) state.autoWaveTimer = ECON.autoWaveDelay;
      state.autoWaveTimer -= dt;
      if (state.autoWaveTimer <= 0) { state.autoWaveTimer = 0; launchWave(false); }
    }
  }

  function finishGame(win) {
    if (state.phase === "over") return;
    state.phase = "over";
    if (state._simHeadless) { state._simWin = !!win; return; }
    state.pendingChoiceQueue = []; state.modalLockedChoice = false;
    state.duel = null; state.shieldWallOn = false; state.volleyChargeTimer = 0; state.volleyWavesLeft = 0; const _dbFg = document.getElementById("duelBanner"); if (_dbFg) _dbFg.classList.add("hidden"); const _taFg = document.getElementById("tacticAlertBar"); if (_taFg) _taFg.classList.add("hidden"); document.body.classList.remove("topAlertOpen", "bossAlertOpen", "tacticBarOpen");
    cancelActionModes(); closeDrawer();
    endOverlay.classList.remove("hidden");

    const aliveB = state.towers.filter(t => !t.isSidelineMonarch).length;
    const hpRatio = state.gameMode === "B" ? Math.min(1, aliveB / 6) : (state.hp / Math.max(1, state.maxHp));
    const hpBonus = Math.round(hpRatio * 10000);
    const winBonus = win ? 3000 : 0;
    const finalScore = Math.round(state.score + hpBonus + winBonus);
    state.score = finalScore;
    if (win) {
      const bMatM = state.gameMode === "B" ? (getActiveModeBDiff().matMul || 1.0) : 1.0;
      const _lPreWin = getActiveLord();
      const _isFirstClearA = (state.gameMode === "A" && _lPreWin && !(_lPreWin.stars && _lPreWin.stars[state.stageId] >= 1));
      // ⚖️ v10.0 防膨脹經濟校準：部分首通鮮肉／玄鐵移入【主公征途】，雙軌合計維持黃金節奏不提前封頂！
      const firstClearMeatA = _isFirstClearA ? (55 + state.stage.index * 10) : 0;
      const firstClearIronA = _isFirstClearA ? (5 + state.stage.index * 1) : 0;
      const mWin = state.gameMode === "B"
        ? Math.round(42 * bMatM)
        : (14 + state.stage.index * 5 + firstClearMeatA);
      const shWin = state.gameMode === "B" ? Math.max(2, Math.round(2 * bMatM)) : (_isFirstClearA ? 2 : 0);
      const irWin = state.gameMode === "B" ? Math.max(6, Math.round(6 * bMatM)) : (2 + firstClearIronA);
      addLordMeat(mWin); if (shWin > 0) addLordShards(shWin); if (irWin > 0) addLordIron(irWin);
      if (_isFirstClearA) {
        showToast(`🎉 首通獎勵！+🍖${firstClearMeatA}鮮肉 · +🔩${firstClearIronA}玄鐵 · +🧩2殘片（別忘了去【📜征途】領里程碑！）`, "cardDrop", true);
      }
      if (activeLordName && lordsMap[activeLordName]) {
        const lObj = lordsMap[activeLordName];
        ensureLordEquipData(lObj);
        const stEq = STAGE_UNLOCK_EQUIPS[state.stage.index] || [];
        let newUnl = 0;
        for (const eid of stEq) {
          if (!lObj.unlockedEquips.includes(eid)) { lObj.unlockedEquips.push(eid); newUnl++; }
        }
        if (!lObj.clearedFactions.includes(state.faction)) {
          lObj.clearedFactions.push(state.faction);
          const nextFac = state.faction === "shu" ? "🔵 曹魏" : (state.faction === "wei" ? "🔴 東吳" : "");
          if (nextFac) showToast(`🔓 解鎖新陣營【${nextFac}】！`, "cardDrop", true);
        }
        if (state.gameMode === "B") {
          const dId = getActiveModeBDiff().id || "normal";
          lObj.modeBClears[dId] = (lObj.modeBClears[dId] || 0) + 1;
        }
        persistLordsLocal();
        if (newUnl > 0) showToast(`🔓 已解鎖 ${newUnl} 件神兵進 B 模式刷寶池！`, "cardDrop", true);
        if (window.TD_META) window.TD_META.onProgressChanged(true);
      }
      showToast(state.gameMode === "A" ? `🏆 破關成功！+🍖${mWin} · +🔩${irWin}玄鐵（刷寶請進模式 B！）` : `🏆 討伐大豐收：+🍖${mWin} · +🧩${shWin}殘片 · +🔩${irWin}玄鐵`, "cardDrop", true);
    }
    updateHud();

    let stars = 0, newlyUnlocked = null;
    const lord = getActiveLord();
    if (win && activeLordName && lordsMap[activeLordName]) {
      const firstClear = !(lord.stars[state.stageId] >= 1);
      stars = hpRatio >= 0.85 ? 3 : hpRatio >= 0.45 ? 2 : 1;
      if ((lord.stars[state.stageId] || 0) < stars) lord.stars[state.stageId] = stars;
      if (firstClear) {
        const nxt = STAGES.find(s => s.index === state.stage.index + 1);
        if (nxt) newlyUnlocked = nxt;
      }
    }
    autoSave(true);

    const waveNum = win && !state.endlessMode ? state.stage.waves.length : (state.waveIdx + 1);
    const grade = calcGrade(finalScore, win, state.endlessMode ? waveNum : 0);

    // 🏆 v9.6 暗金捲軸結算頁（灰貴賓 Rocky 專屬凱旋／戰敗大徽章 ＋ 單鍵拆解戰利品 ＋ 嚴格分流 A/B 按鈕！）
    const endCardEl = endOverlay.querySelector(".endCard");
    if (endCardEl) endCardEl.classList.toggle("isDefeat", !win);
    const bImg = document.getElementById("endBannerImg");
    const bEmo = document.getElementById("endBadge");
    if (bEmo) { bEmo.textContent = win ? "🏆" : "💔"; bEmo.style.display = "none"; }
    if (bImg) {
      bImg.style.display = "block";
      bImg.src = win ? "assets/items/ui_victory_banner.png?img=960" : "assets/items/ui_defeat_banner.png?img=960";
    }
    const isBEnd = state.gameMode === "B";
    document.getElementById("endTitle").textContent = win
      ? (isBEnd ? `討伐凱旋・斬殺${getActiveBountyTarget().name.replace(/^[^\s]+\s*/, "")}！` : `${state.stage.shortName} 凱旋通關！`)
      : (isBEnd ? "全軍覆沒・整軍再戰" : `止步第 ${state.waveIdx + 1} 波`);
    const endStarsEl = document.getElementById("endStars");
    const endStarHelpEl = document.getElementById("endStarHelp");
    const starLabelTxt = win
      ? (isBEnd ? `${getActiveModeBDiff().badge} · 評級 【${grade}】` : ("⭐".repeat(stars) + "☆".repeat(3 - stars)))
      : `評級 【${grade}】`;
    if (endStarsEl) {
      endStarsEl.innerHTML = `<span>${starLabelTxt}</span><span class="starHelpPill">ⓘ 評星說明</span>`;
      if (endStarHelpEl) {
        endStarHelpEl.classList.add("hidden");
        endStarHelpEl.innerHTML = isBEnd
          ? `<b>🏆 模式 B 評級規則</b><br>・<b>S+</b>：積分 ≥ 28,000（或無盡 ≥ 20 波）<br>・<b>S</b>：討伐通關且積分 ≥ 14,000<br>・<b>A</b>：討伐通關或積分 ≥ 8,000<br>・存活戰力獎依結算時場上存活人數計算；模式 B 不計關卡星數。`
          : `<b>⭐ 模式 A 關卡評星規則（目前氣血 ${state.hp}/${state.maxHp}）</b><br>・<b>⭐⭐⭐ 三星</b>：通關且剩餘氣血 ≥ 85%（${Math.ceil(state.maxHp * 0.85)}/${state.maxHp} 以上）<br>・<b>⭐⭐ 二星</b>：通關且剩餘氣血 ≥ 45%（${Math.ceil(state.maxHp * 0.45)}/${state.maxHp} 以上）<br>・<b>⭐ 一星</b>：守住武聖壇通關（未通關不給星）<br>・累積星數可提升軍團戰力評分，滿 <b>12⭐</b> 為呂布終極試煉前置條件之一！`;
        endStarsEl.onclick = () => {
          playSfx("coin");
          endStarHelpEl.classList.toggle("hidden");
        };
      }
    }

    document.getElementById("endScoreBox").innerHTML = `
      最終積分（評級 ${grade}）
      <span class="bigNum">🏆 ${finalScore.toLocaleString()}</span>
      <span style="font-size:11px;color:#d6e8d4">${isBEnd ? `存活戰力獎 +${hpBonus.toLocaleString()}` : `氣血獎 +${hpBonus.toLocaleString()}`}${winBonus ? " · 凱旋獎 +3,000" : ""}</span>
    `;
    document.getElementById("endStats").innerHTML = `
      <div class="statPill"><span>本局鮮肉</span>🍖 +${state.meatEarnedRun}</div>
      <div class="statPill"><span>累計擊殺</span>⚔️ ${state.totalKills}</div>
      <div class="statPill"><span>${isBEnd ? "討伐難度" : "出陣人數"}</span>${isBEnd ? getActiveModeBDiff().badge : `🐕 ${state.towers.length}`}</div>
    `;

    // 🎁 滿寬戰利品區（預設全數自動入庫，只留單顆「🔨拆解」鈕換精簡材料！）
    const lootPanel = document.getElementById("endLootPanel");
    const renderEndLootPanel = () => {
      if (!lootPanel) return;
      const lootLog = state.runLootLog || [];
      if (!lootLog.length) { lootPanel.classList.add("hidden"); return; }
      lootPanel.classList.remove("hidden");
      lootPanel.innerHTML = `
        <div class="endLootHead">
          <span>🎁 本局戰利品（已全部自動入庫）</span>
          <span style="font-size:11px;color:#b7d6c3">不要的點右側拆解</span>
        </div>
        ${lootLog.map((lk, idx) => {
          const sr = getSalvageReward(lk.def.rarity);
          const srTxt = `${sr.shards > 0 ? `🧩${sr.shards}` : ""}🔩${sr.iron}🍖${sr.meat}`;
          const stLabel = lk.dismantled ? "滿★自動拆" : (lk.isNew ? "NEW!" : `★${lk.star}`);
          return `
            <div class="endLootRow r-${lk.def.rarity} ${lk.salvaged ? "dismantled" : ""}">
              <div class="endLootIco">${renderItemImgHtml(lk.def, "eqListImg")}</div>
              <div class="endLootMeta">
                <b>${lk.def.name}<span class="elTag">${stLabel}</span></b>
                ${renderAffixChipsHtml(lk.affixes, 1)}
              </div>
              ${lk.salvaged
                ? `<div class="endSalvageDone">✅ 已拆解<br>${srTxt}</div>`
                : `<button type="button" class="endSalvageBtn" data-salvage-idx="${idx}">🔨 拆解<br>${srTxt}</button>`}
            </div>
          `;
        }).join("")}
      `;
      lootPanel.querySelectorAll("[data-salvage-idx]").forEach(btn => {
        btn.onclick = () => {
          const idx = Number(btn.dataset.salvageIdx);
          const lk = (state.runLootLog || [])[idx];
          if (!lk || lk.salvaged) return;
          const l = lordsMap[activeLordName];
          if (!l) return;
          ensureLordEquipData(l);
          const bagIdx = l.bag.findIndex(x => x.id === lk.eqId);
          if (bagIdx !== -1) {
            if (lk.isNew && (l.bag[bagIdx].star || 1) <= 1) {
              // 若剛新獲得且無人配戴或先幫卸除再移出背包
              for (const hid of Object.keys(l.equip || {})) {
                const rec = l.equip[hid];
                if (rec && rec[lk.def.slot] === lk.eqId) rec[lk.def.slot] = null;
              }
              l.bag.splice(bagIdx, 1);
            } else if (!lk.isNew && (l.bag[bagIdx].star || 1) > 1) {
              l.bag[bagIdx].star = Math.max(1, (l.bag[bagIdx].star || 1) - 1);
            }
          }
          const sr = getSalvageReward(lk.def.rarity);
          if (sr.shards > 0) l.shards = Math.floor((l.shards || 0) + sr.shards);
          l.iron = Math.floor((l.iron || 0) + sr.iron);
          l.meat = Math.floor((l.meat || 0) + sr.meat);
          lk.salvaged = true;
          persistLordsLocal();
          recalcBondsAndStats();
          playSfx("coin");
          showToast(`🔨 已拆解【${lk.def.name}】獲得 ${sr.shards > 0 ? `🧩+${sr.shards} ` : ""}🔩+${sr.iron} 🍖+${sr.meat}！`, "", true);
          renderEndLootPanel();
        };
      });
    };
    renderEndLootPanel();

    if (state.dupCompareQueue && state.dupCompareQueue.length > 0) {
      setTimeout(() => openNextDupAffixCompareModal(), 380);
    }

    const rankBox = document.getElementById("endRankSubmit");
    if (win && !state.scoreSubmitted) {
      submitLeaderboardEntry(activeLordName || "無名主公", finalScore, true);
      state.scoreSubmitted = true;
      rankBox.innerHTML = `<div class="stageFeat" style="width:100%;margin:0;text-align:center">🏆 已自動登榜：${activeLordName || "無名主公"}</div>`;
    } else if (state.scoreSubmitted) {
      rankBox.innerHTML = `<div class="stageFeat" style="width:100%;margin:0;text-align:center">🏆 已自動登榜</div>`;
    } else {
      rankBox.innerHTML = `<div class="stageFeat" style="width:100%;margin:0;text-align:center">${isBEnd && state.treasBossPendingWin ? "🍀 放心！本場保底氣運未歸零，整頓後再來討伐！" : "凱旋通關將自動寫入排行榜"}</div>`;
    }

    // 嚴格依模式分流按鈕（徹底杜絕模式 B 結算出現模式 A 無盡或盤龍雙匯！）
    const actions = document.getElementById("endActions");
    actions.innerHTML = "";
    if (isBEnd) {
      const bAgain = document.createElement("button");
      bAgain.className = "primaryBtn";
      bAgain.textContent = `⚔️ 再戰一場（${getActiveModeBDiff().badge} · ${getActiveBountyTarget().name}）`;
      bAgain.onclick = () => startStage(state.stageId, false, "B", state.faction);
      actions.appendChild(bAgain);

      const bPickB = document.createElement("button");
      bPickB.className = "primaryBtn weaponBtn w-t3";
      bPickB.textContent = "🎯 更換討伐目標與難度";
      bPickB.onclick = () => { endOverlay.classList.add("hidden"); openTitleScreen(); openStageModal(); };
      actions.appendChild(bPickB);
    } else {
      if (!win && state.waveSnapshot) {
        const bRetry = document.createElement("button");
        bRetry.className = "primaryBtn";
        bRetry.textContent = `⏪ 重打第 ${state.waveIdx + 1} 波`;
        bRetry.onclick = retryCurrentWave;
        actions.appendChild(bRetry);
      }
      const nextStageObj = STAGES.find(s => s.index === state.stage.index + 1 && isStageUnlocked(s));
      if (win && nextStageObj) {
        if (newlyUnlocked) showToast(`🔓 已解鎖新關卡：${newlyUnlocked.name}！`, "cardDrop");
        const bNext = document.createElement("button");
        bNext.className = "primaryBtn";
        bNext.textContent = `🔓 進入下一關：${nextStageObj.shortName}`;
        bNext.onclick = () => startStage(nextStageObj.id, false, "A", state.faction);
        actions.appendChild(bNext);
      }
      if (win && !state.endlessMode) {
        const bEnd = document.createElement("button");
        bEnd.className = "primaryBtn weaponBtn w-t4";
        bEnd.textContent = "♾️ 繼續無盡割草衝分";
        bEnd.onclick = () => {
          endOverlay.classList.add("hidden");
          state.endlessMode = true; state.scoreSubmitted = false; state.phase = "prep";
          state.waveIdx = state.stage.waves.length;
          settleWaveReward(false); updateHud(); autoSave(true);
          openRelicChoiceModal(state.stage.waves.length);
        };
        actions.appendChild(bEnd);
      }
    }

    const bBar = document.createElement("button");
    bBar.className = "primaryBtn weaponBtn";
    bBar.textContent = `🗡️ 練武堂＆神兵庫（存肉 ${Math.floor(getActiveLord().meat || 0)}）`;
    bBar.onclick = () => { endOverlay.classList.add("hidden"); openTitleScreen(); openBarracksModal(); };
    actions.appendChild(bBar);

    const endFootRow = document.createElement("div");
    endFootRow.className = "btnRow2";
    endFootRow.style.marginTop = "2px";
    const bRestart = document.createElement("button");
    bRestart.className = "primaryBtn secondary";
    bRestart.style.marginTop = "0";
    bRestart.textContent = isBEnd ? "🔄 重開野戰" : "🔄 重玩本關";
    bRestart.onclick = () => startStage(state.stageId, false, state.gameMode, state.faction);
    const bHome = document.createElement("button");
    bHome.className = "primaryBtn secondary";
    bHome.style.marginTop = "0";
    bHome.textContent = "🏠 回主畫面";
    bHome.onclick = () => { endOverlay.classList.add("hidden"); openTitleScreen(); };
    endFootRow.appendChild(bRestart);
    endFootRow.appendChild(bHome);
    actions.appendChild(endFootRow);
  }
  // =========================================================
  // HUD 與軍帳抽屜（小兵部署 × 軍威迎請犬將 × 衝陣無雙）
  // =========================================================
  function renderBondBar() {
    const btn = document.getElementById("btnBondSummary");
    const pop = document.getElementById("bondPopover");
    if (!btn || !pop) return;
    const n = state.activeBonds.length;
    if (n === 0) { btn.classList.add("hidden"); pop.classList.add("hidden"); return; }
    btn.classList.remove("hidden");
    const bSig = String(n);
    if (btn.dataset.bSig !== bSig) {
      btn.dataset.bSig = bSig;
      btn.innerHTML = `${renderUiIconImg("ico_act_bond", "✨", "chipIcoImg")}<span>${n}光環</span>`;
    }
    pop.innerHTML = state.activeBonds.map(b => `<div class="popBondItem ${b.gold ? "goldLink" : ""}">${b.text}</div>`).join("");
  }

  function updateHud() {
    if (state && state._simHeadless) return;
    const lord = getActiveLord();
    const stTag = document.getElementById("stageNameShort");
    if (stTag) stTag.textContent = `📍 [${(FACTIONS[state.faction] || FACTIONS.shu).shortName}·${state.gameMode === "B" ? "野戰" : "塔防"}] ${state.stage.shortName}`;

    const fmtHudNum = (n) => n >= 10000 ? ((n / 1000).toFixed(1).replace(/\.0$/, "") + "k") : String(n);
    const curGold = Math.floor(state.gold);
    const goldEl = document.getElementById("valGold");
    if (goldEl) {
      goldEl.textContent = fmtHudNum(curGold);
      if (state.lastHudGold !== -1 && state.lastHudGold !== curGold) {
        const p = goldEl.parentElement; if (p) { p.classList.remove("pop"); void p.offsetWidth; p.classList.add("pop"); }
      }
      state.lastHudGold = curGold;
    }

    const curMeat = Math.floor(lord.meat || 0);
    const meatEl = document.getElementById("valMeat");
    if (meatEl) {
      meatEl.textContent = fmtHudNum(curMeat);
      if (state.lastHudMeat !== -1 && state.lastHudMeat !== curMeat) {
        const p = meatEl.parentElement; if (p) { p.classList.remove("pop"); void p.offsetWidth; p.classList.add("pop"); }
      }
      state.lastHudMeat = curMeat;
    }

    const icoHp = document.getElementById("icoHp");
    const hpEl = document.getElementById("valHp");
    const aliveCombatB = state.towers.filter(t => !t.isSidelineMonarch).length;
    if (icoHp) icoHp.textContent = state.gameMode === "B" ? "🐕" : "❤️";
    const icoHpImg = document.getElementById("icoHpImg");
    if (icoHpImg) {
      const wantKey = state.gameMode === "B" ? "ico_hud_dog" : "ico_hud_hp";
      if (icoHpImg.dataset.icoKey !== wantKey) {
        icoHpImg.dataset.icoKey = wantKey;
        icoHpImg.style.display = "";
        if (icoHp) icoHp.style.display = "none";
        icoHpImg.src = `assets/items/${wantKey}.png?img=941`;
      }
    }
    if (hpEl) {
      const dispHp = state.gameMode === "B" ? aliveCombatB : state.hp;
      const isDanger = state.gameMode === "B" ? (aliveCombatB <= 2) : (state.hp <= 5);
      hpEl.textContent = dispHp;
      const hb = hpEl.parentElement;
      if (hb) {
        hb.classList.toggle("danger", isDanger);
        if (state.lastHudHp !== -1 && state.lastHudHp !== dispHp) { hb.classList.remove("pop"); void hb.offsetWidth; hb.classList.add("pop"); }
      }
      state.lastHudHp = dispHp;
    }

    document.getElementById("valWave").textContent = state.gameMode === "B" ? (state.arenaBossSpawned ? "👑7/7" : `${Math.min(7, (state.arenaStep || 0) + 1)}/7`) : (state.endlessMode ? `♾️${state.waveIdx + 1}` : `${state.waveIdx + 1}/${state.stage.waves.length}`);
    // 📊 v9.6 更新頂部獨立大字「士氣拔河條」（#modeBMoraleHud）
    const mHud = document.getElementById("modeBMoraleHud");
    if (mHud) {
      if (state.gameMode === "B" && !state.inTitle && state.phase !== "over") {
        mHud.classList.remove("hidden");
        const mV = Math.max(2, Math.min(98, Math.round(typeof state.moraleB === "number" ? state.moraleB : 50)));
        const eV = 100 - mV;
        const aT = state.allyMoraleTier || 2;
        const eT = state.enemyMoraleTier || 2;
        const pNames = ["① 盾陣肉搏", "② 槍陣破盾", "③ 三軍齊發", "④ 先鋒名將", "⑤ 中軍會戰", "⑥ 雙將圍攻", "👑 壓軸魔王決戰"];
        const pLbl = (pNames[Math.min(6, state.arenaStep || 0)] || "野戰交鋒") + (state.enemyTacticName ? ` · ${state.enemyTacticName}` : "");
        const elPh = document.getElementById("mHudPhase"); if (elPh && elPh.textContent !== pLbl) elPh.textContent = pLbl;
        const elMd = document.getElementById("mHudMidTxt");
        const mdStr = `我軍 ★${aT}  vs  ★${eT} 敵軍`;
        if (elMd && elMd.textContent !== mdStr) elMd.textContent = mdStr;
        const elAf = document.getElementById("mHudAllyFill"); if (elAf) elAf.style.width = mV + "%";
        const elKn = document.getElementById("mHudKnot"); if (elKn) elKn.style.left = mV + "%";
        const elAv = document.getElementById("mHudAllyVal"); if (elAv) elAv.textContent = `我軍 ${mV}`;
        const elEv = document.getElementById("mHudEnemyVal"); if (elEv) elEv.textContent = `${eV} 敵軍`;
      } else {
        mHud.classList.add("hidden");
      }
    }
    const scEl = document.getElementById("valScore");
    if (scEl) scEl.textContent = Math.round(state.score || 0).toLocaleString();

    // 🧹 v9.5.1 模式 B 軍團列已內建兵力／戰魂／虎符，隱藏過時的 mightPill 與模式 A 專用利息條 econPill！
    const mp = document.getElementById("mightPill");
    if (mp) mp.classList.add("hidden");

    const { gain } = calcInterestPreview();
    const ep = document.getElementById("econPill");
    if (ep) {
      if (state.gameMode === "B") {
        ep.classList.add("hidden");
      } else {
        ep.classList.remove("hidden");
        ep.textContent = state.leakedThisWave ? `⚠️+💰${gain}` : `🔥${state.streak} +💰${gain}`;
      }
    }

    const wPill = document.getElementById("weatherPill");
    if (wPill) {
      if (state.gameMode === "A" && !state.inTitle) {
        const curW = (WEATHERS && WEATHERS[state.weatherId]) || WEATHERS.clear;
        const nxtW = state.nextWeatherId ? WEATHERS[state.nextWeatherId] : null;
        wPill.className = `miniChip weatherChip ${curW.id}`;
        const wSig = curW.id + "|" + (nxtW ? nxtW.id : "");
        if (wPill.dataset.wSig !== wSig) {
          wPill.dataset.wSig = wSig;
          wPill.innerHTML = nxtW
            ? `${renderUiIconImg(curW.img, curW.icon, "chipIcoImg")}<span>${curW.short}→</span>${renderUiIconImg(nxtW.img, nxtW.icon, "chipIcoImg")}`
            : `${renderUiIconImg(curW.img, curW.icon, "chipIcoImg")}<span>${curW.short}</span>`;
        }
      } else {
        wPill.classList.add("hidden");
      }
    }
    renderRescueKitBar();
    const pendBtn = document.getElementById("btnPendingChoice");
    if (pendBtn) {
      const pCnt = (state.pendingChoiceQueue || []).length;
      if (pCnt > 0 && !state.inTitle && state.phase !== "over") {
        pendBtn.classList.remove("hidden");
        pendBtn.textContent = pCnt > 1 ? `🎁 待選獎勵(${pCnt})` : "🎁 待選獎勵!";
      } else {
        pendBtn.classList.add("hidden");
      }
    }
    const relicBtn = document.getElementById("btnRelicBag");
    if (relicBtn) {
      const totalBag = state.relics.length + state.trophies.length;
      if (totalBag > 0) { relicBtn.classList.remove("hidden"); relicBtn.textContent = `🎴${state.relics.length}${state.trophies.length ? `🏆${state.trophies.length}` : ""}`; }
      else relicBtn.classList.add("hidden");
    }
    const rChip = document.getElementById("btnRivalWarn");
    if (rChip) {
      if (state.upcomingRival && RIVALS[state.upcomingRival.id]) {
        const rv = RIVALS[state.upcomingRival.id];
        rChip.classList.remove("hidden");
        rChip.textContent = `⚔️ 宿敵:${rv.name.replace(/^[^・]+・/, "")}`;
      } else {
        rChip.classList.add("hidden");
      }
    }

    const ultAllBtn = document.getElementById("btnUltAll");
    if (ultAllBtn) {
      const comboReady = findReadyBondCombo();
      const readyCnt = state.enemies.length > 0 ? state.towers.filter(t => !t.isSoldier && !(t.respawnTimer > 0) && canHeroUseUltA(t) && (t.rage || 0) >= 100 && !t.ultDash).length : 0;
      if (comboReady && state.phase === "battle") {
        ultAllBtn.classList.remove("hidden");
        ultAllBtn.classList.add("comboReady");
        const cSig = "c|" + comboReady.combo.name; if (ultAllBtn.dataset.uSig !== cSig) { ultAllBtn.dataset.uSig = cSig; ultAllBtn.innerHTML = `${renderUiIconImg("ico_act_ult", "⚡", "chipIcoImg")}<span>${comboReady.combo.name.split("・")[0]}!</span>`; }
      } else if (readyCnt > 0 && state.phase === "battle") {
        ultAllBtn.classList.remove("hidden");
        ultAllBtn.classList.remove("comboReady");
        const uSig = "r|" + readyCnt;
        if (ultAllBtn.dataset.uSig !== uSig) {
          ultAllBtn.dataset.uSig = uSig;
          ultAllBtn.innerHTML = `${renderUiIconImg("ico_act_ult", "🔥", "chipIcoImg")}<span>齊放(${readyCnt})</span>`;
        }
      } else {
        ultAllBtn.classList.add("hidden");
        ultAllBtn.classList.remove("comboReady");
      }
    }

    const wBtn = document.getElementById("btnWarnSummary");
    if (wBtn) {
      const icons = [];
      const nw = getWaveDef(state.waveIdx);
      if (nw) {
        const types = new Set(nw.groups.map(g => g.t));
        if (types.has("boss_bear") || types.has("boss_tiger") || types.has("boss_dragon")) icons.push("👑");
        if (types.has("bat") || types.has("cat")) icons.push("🦇");
        if (types.has("turtle") || types.has("boar")) icons.push("🐢");
        if (types.has("crow") || types.has("fox")) icons.push("🦊");
      }
      if (state.gameMode === "A" && state.stage.mechanicType === "snow") icons.push("❄️");
      if (icons.length) { wBtn.classList.remove("hidden"); wBtn.textContent = `⚠️${icons.join("")}`; }
      else wBtn.classList.add("hidden");
    }

    if (state.padQuickPadId !== null) { if (state.padQuickMode === "actions") renderPadQuickCard(); else if (state.padQuickMode === "expand") openExpandSlotQuickCard(state.padQuickPadId); }
    // 💡 v10.0.4 點將台即時亮燈更新：戰鬥中銅錢進帳立刻點亮可召喚武將，絕不再出現「有錢卻灰掉不能點」！
    if (state.gameMode === "A" && state.drawerMode === "pad" && !drawer.classList.contains("hidden")) {
      const buildBtns = drawerBody.querySelectorAll("[data-build-uid]");
      if (buildBtns.length > 0) {
        const liveDep = getModeADeployedCount();
        const liveCap = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
        const liveFull = liveDep >= liveCap;
        const subWanted = `已出陣 ${liveDep}/${liveCap} 將 · 點擊直接派將`;
        if (drawerSub.textContent !== subWanted) drawerSub.textContent = subWanted;
        buildBtns.forEach(btn => {
          const uid = btn.dataset.buildUid;
          const alreadyIn = state.towers.some(t => !t.isSoldier && t.heroId === uid);
          const costNow = getHeroDeployCost(uid);
          const canBuyNow = !alreadyIn && !liveFull && state.gold >= costNow;
          btn.classList.toggle("cantAfford", !canBuyNow);
          btn.classList.toggle("canAffordReady", canBuyNow);
        });
      }
    }
    // v7.2 底部戰術雙鍵（模式 B：衝鋒令＋齊射令｜模式 A：赤壁火油＋全軍陣法！）
    const btnDrum = document.getElementById("btnDrum");
    const dMain = document.getElementById("drumMain");
    const dSub = document.getElementById("drumCdText");
    const btnFeast = document.getElementById("btnFeast");
    const fMain = document.getElementById("feastMain");
    const fSub = document.getElementById("feastSub");
    const btnWave = document.getElementById("btnNextWave");
    const wMain = document.getElementById("nextWaveMain");
    const wSub = document.getElementById("nextWaveSub");

    const setTacMain = (el, key, fb, txt) => {
      const sig = key + "|" + txt;
      if (el.dataset.tacSig === sig) return;
      el.dataset.tacSig = sig;
      el.innerHTML = `${renderUiIconImg(key, fb, "tacIcoImg")}<span>${txt}</span>`;
    };
    if (state.gameMode === "B") {
      const hasTally = (state.tigerTokens || 0) >= 1.0;
      const recC = state._recCounterTactic || null;
      btnDrum.className = "actBtn drum" + (state.chargeOrderTimer > 0 ? " tacticActive" : "") + (recC === "spear" && hasTally && state.chargeOrderCd <= 0 ? " counterGlow" : "");
      if (state.chargeOrderTimer > 0) { btnDrum.disabled = true; setTacMain(dMain, "ico_tac_charge", "⚔️", `${state.chargeOrderTimer.toFixed(1)}s`); dSub.textContent = "切後排中"; }
      else if (state.chargeOrderCd > 0) { btnDrum.disabled = true; setTacMain(dMain, "ico_tac_charge", "⚔️", `${Math.ceil(state.chargeOrderCd)}s`); dSub.textContent = "冷卻"; }
      else { btnDrum.disabled = state.phase !== "battle" || !hasTally; setTacMain(dMain, "ico_tac_charge", "⚔️", "突陣"); dSub.textContent = hasTally ? "切後|剋盾" : "需1虎符"; }

      btnFeast.className = "actBtn snack" + ((state.sniperVolleyTimer || 0) > 0 ? " tacticActive" : "") + (recC === "volley" && hasTally && state.volleyOrderCd <= 0 ? " counterGlow" : "");
      if ((state.sniperVolleyTimer || 0) > 0) { btnFeast.disabled = true; setTacMain(fMain, "ico_tac_volley", "🏹", `${state.sniperVolleyTimer.toFixed(1)}s`); fSub.textContent = "雙倍士氣"; }
      else if (state.volleyOrderCd > 0) { btnFeast.disabled = true; setTacMain(fMain, "ico_tac_volley", "🏹", `${Math.ceil(state.volleyOrderCd)}s`); fSub.textContent = "冷卻"; }
      else { btnFeast.disabled = state.phase !== "battle" || !hasTally; setTacMain(fMain, "ico_tac_volley", "🏹", "齊射"); fSub.textContent = hasTally ? "狙殺|剋突" : "需1虎符"; }
    } else {
      if (dMain && dMain.dataset.tacSig) delete dMain.dataset.tacSig;
      if (fMain && fMain.dataset.tacSig) delete fMain.dataset.tacSig;
      if (wMain && wMain.dataset.tacSig) delete wMain.dataset.tacSig;
      /* v8.8 模式 A 隱藏左陣型鈕，底欄精簡為「帥位擴編 ＋ 開波主鈕」雙大鍵！ */

      // ⚔️ v8.6 模式 A 滿版底欄中鈕：帥位狀態／擴編帥位
      const depA = getModeADeployedCount();
      const capA = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
      const maxCap = ECON.maxModeASlots || 7;
      const nxtCA = getNextPadUnlockCost();
      const canExp = depA >= capA && capA < maxCap && state.gold >= nxtCA;
      btnFeast.disabled = false;
      btnFeast.className = "actBtn modeASlotBtn" + (canExp ? " canUp" : "");
      if (depA < capA) {
        fMain.textContent = `⚔️ ${depA}/${capA}`;
        fSub.textContent = "點 + 派將";
      } else if (capA < maxCap) {
        fMain.textContent = `🔓 +1位 (${capA + 1})`;
        fSub.textContent = `💰${nxtCA}`;
      } else {
        fMain.textContent = `👑 ${depA}/${maxCap}`;
        fSub.textContent = "已滿編";
      }
    }

    // 下一波按鈕（btnWave / wMain / wSub 已於上方提前宣告，避免模式 A 初始化前存取錯誤！）
    const earlyBonus = calcEarlyBonus();
    if (state.phase === "prep") {
      btnWave.disabled = false; btnWave.className = "actBtn start";
      wMain.textContent = state.gameMode === "B" ? "⚔️ 角鬥開戰" : `⚔️ 第 ${state.waveIdx + 1} 波`;
      if (state.autoWave && state.autoWaveTimer > 0 && state.gameMode === "A") { wSub.textContent = `🔁 ${state.autoWaveTimer.toFixed(1)}s 自動開戰`; wSub.classList.remove("hidden"); }
      else wSub.classList.add("hidden");
    } else if (state.gameMode === "B") {
      const hasTallyW = (state.tigerTokens || 0) >= 1.0;
      const recCW = state._recCounterTactic || null;
      const shActive = (state.shieldWallTimer || 0) > 0;
      btnWave.className = "actBtn guardBtn" + (shActive ? " wallOn tacticActive" : "") + (recCW === "shield" && hasTallyW && !shActive && state.guardOrderCd <= 0 ? " counterGlow" : "");
      wSub.classList.remove("hidden");
      if (shActive) {
        btnWave.disabled = true;
        setTacMain(wMain, "ico_tac_shield", "🛡️", `${state.shieldWallTimer.toFixed(1)}s`);
        wSub.textContent = "銅牆扛大中";
      } else if (state.guardOrderCd > 0) {
        btnWave.disabled = true;
        setTacMain(wMain, "ico_tac_shield", "🛡️", `${Math.ceil(state.guardOrderCd)}s`);
        wSub.textContent = "冷卻";
      } else {
        btnWave.disabled = !hasTallyW;
        setTacMain(wMain, "ico_tac_shield", "🛡️", "固守");
        wSub.textContent = hasTallyW ? "扛大|剋箭" : "需1虎符";
      }
    } else if (earlyBonus > 0) {
      btnWave.disabled = false; btnWave.className = "actBtn early";
      wMain.textContent = `⚡ 提前第 ${state.waveIdx + 2} 波`;
      wSub.textContent = `+💰${earlyBonus}`; wSub.classList.remove("hidden");
    } else {
      btnWave.disabled = true; btnWave.className = "actBtn start";
      wMain.textContent = `⚔️ 剩 ${state.spawnQueue.length + state.enemies.length} 敵`;
      wSub.classList.add("hidden");
    }
  }

  // v6.2 模式 B 底部操作列（iOS 蘋果觸控徹底修復：只建一次 DOM、後續原地更新，絕不重繪吃掉點擊！）
  function buildModeBBarDom() {
    const monStrip = document.getElementById("bMonarchStrip");
    const colsWrap = document.getElementById("bCols3");
    if (!monStrip || !colsWrap) return;

    state.bBarBuiltKey = state.faction + "_" + (isGuestLubuUnlocked() ? "1" : "0") + "_" + (isGuestDemonGuanyuUnlocked() ? "1" : "0");
    monStrip.innerHTML = `
      <span class="bArmyInfo" id="bArmyInfoTxt"></span>
      <span class="bStripRight">
        <button id="btnWarDrumB" type="button" class="bWarDrumBtn" title="消耗銅錢擊鼓：回+0.75虎符、全軍5秒攻速+24%、回12%血、士氣+6">🥁鼓舞💰90</button>
        <button id="btnCallMonarchB" type="button" class="bMonarchBtn"></button>
      </span>
    `;
    document.getElementById("btnWarDrumB").onclick = (ev) => { ev.stopPropagation(); unlockAudio(); triggerWarDrumB(); };
    document.getElementById("btnCallMonarchB").onclick = (ev) => {
      ev.stopPropagation();
      unlockAudio();
      const ms = getMonarchStatusB();
      if (!ms.active && !ms.ready) { showTermTipByKey(ev.currentTarget, "monarch"); return; }
      summonMonarchSidelineB(false);
    };
    const _aInfoB = document.getElementById("bArmyInfoTxt");
    if (_aInfoB) _aInfoB.onclick = (ev) => {
      const chip = ev.target && ev.target.closest ? ev.target.closest("[data-tip]") : null;
      if (!chip) return;
      ev.stopPropagation();
      unlockAudio();
      showTermTipByKey(chip, chip.dataset.tip);
    };

    const facCombatHeroes = getPlayableFactionHeroes(state.faction).filter(h => !h.isSupport);
    const colSpecs = [
      { row: "front", sid: "soldier_shield", cls: "c-front", short: "重盾" },
      { row: "mid",   sid: "soldier_spear",  cls: "c-mid",   short: "長槍" },
      { row: "back",  sid: "soldier_archer", cls: "c-back",  short: "弓兵" }
    ];

    colsWrap.className = "bCols3 bLayoutV81";
    colsWrap.innerHTML = `
      <div class="bTroopGrid3">
        ${colSpecs.map(col => {
          const s = SOLDIERS[col.sid];
          return `
            <div class="bTroopBigCard pureRecruit ${col.cls}" id="bCard_${s.id}">
              <button type="button" class="bTroopRecruit" id="bRec_${s.id}" data-rec-sid="${s.id}">
                <div class="bTroopImgWrap">
                  <img class="bTroopImg" id="bRecImg_${s.id}" src="${ART.getPortrait(getSoldierDisplaySprite(s.id), "hero", state.classTiers[s.id] || 2)}" alt="${s.shortName}">
                  <span class="bTroopCntCorner" id="bRecCnt_${s.id}">×0</span>
                </div>
                <div class="bTroopMeta">
                  <div class="bTroopName"><span>${col.short}</span><span class="bTroopTierMini" id="bRecTier_${s.id}">★2</span></div>
                  <div class="bTroopSub" id="bRecSub_${s.id}"></div>
                </div>
              </button>
            </div>
          `;
        }).join("")}
      </div>
      <div id="bHeroLockNote" class="bHeroLockNote hidden"></div>
      <div id="bHeroStripWrap" class="bHeroStrip">
        ${facCombatHeroes.map(h => `
          <button type="button" class="bHeroBtn" id="bHero_${h.id}" data-bhid="${h.id}">
            <img class="bHeroThumb" id="bHeroImg_${h.id}" src="${ART.getPortrait(getHeroDisplaySprite(h.id), "hero", 2)}" alt="${h.name}">
            <span class="bHeroLbl">${h.name}</span>
            <span class="bHeroCost" id="bHeroSub_${h.id}"></span>
            <span class="bHeroRage" id="bHeroRageWrap_${h.id}" style="display:none"><i id="bHeroRageBar_${h.id}" style="width:0%"></i></span>
          </button>
        `).join("")}
      </div>
    `;

    colsWrap.querySelectorAll("[data-rec-sid]").forEach(btn => {
      btn.onclick = () => { unlockAudio(); recruitSoldierB(btn.dataset.recSid); };
    });
    colsWrap.querySelectorAll("[data-up-sid]").forEach(btn => {
      btn.onclick = () => { unlockAudio(); upgradeSoldierClass(btn.dataset.upSid); };
    });
    colsWrap.querySelectorAll("[data-bhid]").forEach(btn => {
      btn.onclick = () => { unlockAudio(); summonHeroB(btn.dataset.bhid); };
    });
  }

  function renderModeBBar(forceRebuild) {
    if (state && state._simHeadless) return;
    const bar = document.getElementById("modeBBar");
    if (!bar) return;
    if (state.gameMode !== "B" || state.inTitle) { bar.classList.add("hidden"); return; }
    bar.classList.remove("hidden");

    const expectedBarKey = state.faction + "_" + (isGuestLubuUnlocked() ? "1" : "0") + "_" + (isGuestDemonGuanyuUnlocked() ? "1" : "0");
    if (forceRebuild || state.bBarBuiltKey !== expectedBarKey || !document.getElementById("bArmyInfoTxt")) {
      buildModeBBarDom();
    }

    const totalSoldiers = state.towers.filter(t => t.isSoldier).length;
    const maxS = getMaxSoldiersB();
    const everHeroes = getAliveCombatHeroesB().length + state.deadHeroesB.length;

    const infoEl = document.getElementById("bArmyInfoTxt");
    if (infoEl) {
      const tVal = Math.max(0, Math.min(3, state.tigerTokens || 0));
      const tHalf = Math.floor(tVal * 2);
      const aSig = `${totalSoldiers}/${maxS}|${everHeroes}|${Math.floor(state.might)}|${tHalf}`;
      if (infoEl.dataset.aSig !== aSig) {
        infoEl.dataset.aSig = aSig;
        const tDots = [0, 1, 2].map(idx => {
          const cls = tVal >= idx + 1 ? "full" : (tVal >= idx + 0.5 ? "half" : "");
          return `<i class="bTigerDot ${cls}"></i>`;
        }).join("");
        infoEl.innerHTML = `<span class="bStatTag" data-tip="soldiers">${renderUiIconImg("ico_hud_dog", "🐕", "bMiniIcoImg")}${totalSoldiers}/${maxS}</span><span class="bStatTag soulPill" data-tip="soul">${renderUiIconImg("mat_soul", "🔮", "soulIcoImg")}${Math.floor(state.might)}</span><span class="bTigerPill" data-tip="tiger">🐯${tDots}</span>`;
      }
    }
    const bDrum = document.getElementById("btnWarDrumB");
    if (bDrum) {
      const wdCd = state.warDrumCdB || 0;
      const canDrum = state.phase === "battle" && wdCd <= 0 && state.gold >= 90;
      bDrum.disabled = !canDrum;
      const wdTxt = wdCd > 0 ? `🥁${Math.ceil(wdCd)}s` : "🥁鼓舞💰90";
      if (bDrum.textContent !== wdTxt) bDrum.textContent = wdTxt;
    }
    const bMon = document.getElementById("btnCallMonarchB");
    if (bMon) {
      const ms = getMonarchStatusB();
      let mCls = "bMonarchBtn", mLbl = `👑${ms.def.name} ${ms.progressTxt}`;
      if (ms.active) {
        const mr = Math.round(ms.active.rage || 0);
        if (mr >= 100) { mCls += " ultReady"; mLbl = `🔥${ms.def.name}!`; }
        else { mCls += " active"; mLbl = `👑${mr}%`; }
      }
      if (bMon.className !== mCls) bMon.className = mCls;
      if (bMon.dataset.mLbl !== mLbl) {
        bMon.dataset.mLbl = mLbl;
        if (mLbl.startsWith("🔥")) bMon.innerHTML = `${renderUiIconImg("ico_act_ult", "🔥", "bMiniIcoImg")}${mLbl.slice(2)}`;
        else if (mLbl.startsWith("👑")) bMon.innerHTML = `${renderUiIconImg("ico_menu_lord", "👑", "bMiniIcoImg")}${mLbl.slice(2)}`;
        else bMon.textContent = mLbl;
      }
    }

    for (const s of Object.values(SOLDIERS)) {
      const lv = state.classTiers[s.id] || 1;
      const nextT = lv < s.tiers.length ? s.tiers[lv] : null;
      const aliveCnt = state.towers.filter(t => t.isSoldier && t.heroId === s.id).length;
      const sCost = s.singleCost || s.cost;
      const canBuy = state.gold >= sCost && totalSoldiers < maxS;
      const canUp = !!(nextT && state.gold >= nextT.cost);

      const cardEl = document.getElementById("bCard_" + s.id);
      if (cardEl) cardEl.classList.remove("lockedTroop");

      const recBtn = document.getElementById("bRec_" + s.id);
      if (recBtn) { recBtn.disabled = !canBuy; recBtn.classList.toggle("canBuy", !!canBuy); }
      const cntEl = document.getElementById("bRecCnt_" + s.id);
      if (cntEl) cntEl.textContent = `×${aliveCnt}`;
      const trEl = document.getElementById("bRecTier_" + s.id);
      if (trEl) trEl.textContent = `★${lv}`;
      const imgEl = document.getElementById("bRecImg_" + s.id);
      if (imgEl && imgEl.dataset.tierKey !== String(lv)) {
        imgEl.dataset.tierKey = String(lv);
        imgEl.src = ART.getPortrait(getSoldierDisplaySprite(s.id), "hero", lv);
      }
      const sEl = document.getElementById("bRecSub_" + s.id);
      const subSig = totalSoldiers >= maxS ? "MAX" : String(sCost);
      if (sEl && sEl.dataset.subSig !== subSig) {
        sEl.dataset.subSig = subSig;
        sEl.innerHTML = totalSoldiers >= maxS ? "已滿" : `${renderUiIconImg("mat_coin", "💰", "bCoinMini")}<span>${sCost}</span>`;
      }
      const upBtn = document.getElementById("bUp_" + s.id);
      if (upBtn) {
        upBtn.disabled = !canUp;
        const upTxt = nextT ? `${nextT.tier}|${nextT.cost}` : "MAX";
        if (upBtn.dataset.lbl !== upTxt) {
          upBtn.dataset.lbl = upTxt;
          upBtn.innerHTML = nextT ? `<span>⬆️★${nextT.tier}</span><span>💰${nextT.cost}</span>` : `<span>👑MAX</span>`;
        }
      }
    }

    // 🆓 v9.2 永遠展開名將列（直接顯示 🔮 戰魂消耗，隨時自由召喚＆升級！）
    const stripEl = document.getElementById("bHeroStripWrap");
    const noteEl = document.getElementById("bHeroLockNote");
    if (stripEl) stripEl.classList.remove("hidden");
    if (noteEl) noteEl.classList.add("hidden");
    document.body.classList.remove("bCompactBar");

    const facCombatHeroes = getPlayableFactionHeroes(state.faction).filter(h => !h.isSupport);
    for (const h of facCombatHeroes) {
      const btn = document.getElementById("bHero_" + h.id);
      if (!btn) continue;
      const inst = state.towers.find(t => !t.isSoldier && t.heroId === h.id);
      const isDead = state.deadHeroesB.some(dh => dh.heroId === h.id);
      let cls = "bHeroBtn", subTxt = "", ragePct = 0;

      if (inst) {
        ragePct = Math.min(100, Math.round(inst.rage || 0));
        const soulUp = getHeroSoulUpgradeCostB(inst);
        if (ragePct >= 100) { cls += " ultReady"; subTxt = "🔥開大"; }
        else if (soulUp > 0 && state.might >= soulUp) { cls += " deployed canUpSkill"; subTxt = `升Lv${inst.level + 1}🔮${soulUp}`; }
        else { cls += " deployed"; subTxt = `Lv.${inst.level}`; }
      } else if (isDead) {
        cls += " deadB"; subTxt = "💀待救";
      } else if (everHeroes >= ECON.maxCombatHeroesB) {
        cls += " locked"; subTxt = "滿";
      } else {
        const sCost = getHeroSoulSummonCostB(h.id);
        if (state.might >= sCost) { cls += " canSummon"; subTxt = `🔮${sCost}`; }
        else { cls += " needGold"; subTxt = `🔮${sCost}`; }
      }

      if (btn.className !== cls) btn.className = cls;
      const subEl = document.getElementById("bHeroSub_" + h.id);
      if (subEl && subEl.dataset.lbl !== subTxt) {
        subEl.dataset.lbl = subTxt;
        if (subTxt.includes("🔥")) {
          subEl.innerHTML = subTxt.replace("🔥", renderUiIconImg("ico_act_ult", "🔥", "soulMiniImg"));
        } else if (subTxt.includes("🔮")) {
          let sHtml = subTxt.replace("🔮", renderUiIconImg("mat_soul", "🔮", "soulMiniImg"));
          if (sHtml.includes("⬆️")) sHtml = sHtml.replace("⬆️", renderUiIconImg("ico_act_upgrade", "⬆️", "soulMiniImg"));
          subEl.innerHTML = sHtml;
        } else {
          subEl.textContent = subTxt;
        }
      }
      const rw = document.getElementById("bHeroRageWrap_" + h.id);
      const rb = document.getElementById("bHeroRageBar_" + h.id);
      if (rw && rb) {
        rw.style.display = inst ? "block" : "none";
        if (inst) rb.style.width = ragePct + "%";
      }
    }
  }
  function openUnitDrawerB(unitId) {
    const unit = state.towers.find(t => t.id === unitId);
    if (!unit) return;
    state.selectedUnitId = unit.id;
    state.selectedPadId = null;
    state.drawerMode = "pad";
    drawer.classList.remove("hidden");
    renderDrawer();
  }


  // 🔒🔓 v8.2 模式 A 全圖點位自由佈陣：開局全開放，放滿目前帥位後其餘空位才鎖定（移防不受限！）
  function getModeADeployedCount() {
    return state.towers.filter(t => !t.isSoldier).length;
  }

  function isModeASlotsFull() {
    if (state.gameMode === "B") return false;
    const curSlots = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
    return getModeADeployedCount() >= curSlots;
  }

  function isPadUnlocked(padId) {
    if (state.gameMode === "B") return true;
    // 有武將的格、或移防模式、或帥位還沒滿時，全部開放！
    if (state.movingTowerId) return true;
    if (state.towers.some(t => !t.isSoldier && t.padId === padId)) return true;
    return !isModeASlotsFull();
  }

  function getNextPadUnlockCost() {
    const curSlots = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
    const maxSlots = ECON.maxModeASlots || 7;
    if (curSlots >= maxSlots) return 0;
    const costs = ECON.padUnlockCosts || [110, 165, 230, 310];
    return costs[Math.max(0, curSlots - 3)] || 310;
  }

  function tryUnlockPad(padId) {
    const curSlots = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
    const maxSlots = ECON.maxModeASlots || 7;
    if (curSlots >= maxSlots) {
      showToast(`👑 已達最大出陣上限（${maxSlots} 位）！可透過移防或退場調整陣型`, "", true);
      return false;
    }
    const cost = getNextPadUnlockCost();
    if (state.gold < cost) {
      showToast(`銅錢不足（擴編第 ${curSlots + 1} 帥位需 💰${cost}）`, "", true);
      return false;
    }
    state.gold -= cost;
    state.modeASlots = curSlots + 1;
    const pad = state.activePads.find(p => p.id === padId);
    if (pad) addRing(pad.x, pad.y, 92, "#ffe066", 4.8);
    playSfx("build");
    showToast(`🔓 帥位擴編成功（${state.modeASlots}/${maxSlots} 將）！請點擊地圖任一綠色「+」位置派將`, "cardDrop", true);
    updateHud(); autoSave();
    return true;
  }

  // 點擊鎖定空石座時彈出防誤觸小卡：確認後一鍵擴編並直開點將台！
  function openExpandSlotQuickCard(padId) {
    const pad = state.activePads.find(p => p.id === padId);
    if (!pad) return;
    const curDeployed = getModeADeployedCount();
    const curSlots = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
    const maxSlots = ECON.maxModeASlots || 7;
    const cost = getNextPadUnlockCost();
    state.selectedPadId = padId;
    state.padQuickPadId = padId;
    state.padQuickMode = "expand";
    document.body.classList.add("pqOpen");
    if (!isWideDocked()) {
      state.drawerMode = "none";
      drawer.classList.add("hidden");
    }
    const el = document.getElementById("padQuickCard");
    if (!el) return;
    const canExpand = curSlots < maxSlots;
    const canAfford = canExpand && state.gold >= cost;
    el.innerHTML = `
      <div class="pqHead" style="margin-bottom:6px">
        <div class="pqTitleWrap">
          <div class="pqTitle">🔒 戰位 #${pad.id + 1} · 帥位已滿 (${curDeployed}/${curSlots})</div>
          <div class="pqMeta">${canExpand
            ? `花費 💰${cost} 擴編至 ${curSlots + 1}/${maxSlots} 位即可派將（移防調位完全免費不受鎖定限制）`
            : `已達本局最高 ${maxSlots} 位武將上限！可點場上武將「🏃移防」或「♻️退場」變陣`}</div>
        </div>
        <button id="btnPqClose" class="pqClose" type="button">✕</button>
      </div>
      <div style="display:grid;grid-template-columns:${canExpand ? "1.6fr 0.85fr" : "1fr"};gap:7px">
        ${canExpand ? `<button id="btnPqExpandGo" type="button" class="pqBtn upBtn" ${canAfford ? "" : "disabled"}>🔓 擴編並派將 💰${cost}</button>` : ""}
        <button id="btnPqCancelExp" type="button" class="pqBtn">取消</button>
      </div>
    `;
    el.classList.remove("hidden");
    document.getElementById("btnPqClose").onclick = () => { closePadQuickCard(); state.selectedPadId = null; };
    document.getElementById("btnPqCancelExp").onclick = () => { closePadQuickCard(); state.selectedPadId = null; };
    const bGo = document.getElementById("btnPqExpandGo");
    if (bGo) {
      bGo.onclick = () => {
        if (tryUnlockPad(padId)) {
          closePadQuickCard();
          openPadDrawer(padId);
        }
      };
    }
  }

  function closePadQuickCard() {
    state.padQuickPadId = null;
    state.padQuickMode = "actions";
    state.padQuickChoices = [];
    document.body.classList.remove("pqOpen");
    const el = document.getElementById("padQuickCard");
    if (el) el.classList.add("hidden");
  }

  // 🌳 v8.9 五大職業純化階梯式二選一技能樹（＋傳奇孤狼呂布）：不跨界破壞武將特色！
  function getHeroUpgradeOptions(unit) {
    if (!unit || unit.isSoldier || unit.level >= ECON.maxLevel) return null;
    const u = HEROES[unit.heroId];
    if (!u) return null;
    const nextLv = unit.level + 1;
    const arch = (HERO_ARCHETYPES && HERO_ARCHETYPES[unit.heroId]) || (u.isSupport ? "support" : "single");
    const tree = (ARCHETYPE_TREES && ARCHETYPE_TREES[arch]) || ARCHETYPE_TREES.single;

    if (nextLv === 2) {
      return {
        kind: "treeLv2",
        title: `🌳 ${u.name} · 決定流派走向（Lv.2 二選一）`,
        hint: tree.roleLabel,
        options: tree.lv2
      };
    }

    const branch = unit.branchPath === "B" ? "B" : "A";
    const stepOpts = tree[branch] && tree[branch][nextLv];
    if (!stepOpts) return null;
    const bName = (tree.lv2.find(x => x.key === branch) || {}).name || ("路線" + branch);
    return {
      kind: "treeStep",
      title: `🌳 ${u.name} · 【${bName}】Lv.${nextLv} 深化`,
      hint: `${tree.roleLabel}（沿已選流派繼續分化）`,
      options: stepOpts
    };
  }

  function openPadQuickCard(padId, mode) {
    const unit = state.towers.find(t => !t.isSoldier && t.padId === padId);
    if (!unit) { closePadQuickCard(); return; }
    state.selectedPadId = padId;
    state.padQuickPadId = padId;
    state.padQuickMode = mode || "actions";
    document.body.classList.add("pqOpen");
    if (!isWideDocked()) {
      state.drawerMode = "none";
      drawer.classList.add("hidden");
    } else {
      state.drawerMode = "pad";
      drawer.classList.remove("hidden");
      renderDrawer();
    }
    renderPadQuickCard();
  }

  function applyHeroUpgradeChoice(unit, choiceKey) {
    if (!unit || unit.isSoldier || unit.level >= ECON.maxLevel) return;
    const isB = state.gameMode === "B";
    const cost = isB ? getHeroSoulUpgradeCostB(unit) : getHeroUpgradeCost(unit);
    if (isB) {
      if (state.might < cost) { showToast(`🔮 戰魂不足（需 🔮${cost}）`, "", true); return; }
    } else {
      if (state.gold < cost) { showToast(`💰 銅錢不足（需 💰${cost}）`, "", true); return; }
    }
    const pack = getHeroUpgradeOptions(unit);
    if (!pack) return;
    const picked = pack.options.find(o => o.key === choiceKey);
    if (!picked) return;

    if (isB) state.might -= cost;
    else state.gold -= cost;
    unit.level++;
    unit.spent = (unit.spent || 0) + cost;
    if (!unit.skills) unit.skills = {};
    if (!unit.treeFx) unit.treeFx = {};
    if (!Array.isArray(unit.treeTags)) unit.treeTags = [];
    if (!unit.upBonuses) unit.upBonuses = { dmgAdd: 0, rangeAdd: 0, critAdd: 0, critMAdd: 0, rateAdd: 0, penAdd: 0, bossDmgAdd: 0, hpAdd: 0, redAdd: 0, auraAdd: 0, healAdd: 0 };

    if (pack.kind === "treeLv2") {
      unit.branchPath = picked.key;
    }
    unit.treeTags.push(picked.name);

    const fx = picked.fx || {};
    const addKeys = ["dmgAdd", "rateAdd", "rangeAdd", "critAdd", "critMAdd", "penAdd", "bossDmgAdd", "hpAdd", "auraAdd", "healAdd"];
    for (const k of addKeys) {
      if (fx[k]) unit.upBonuses[k] = (unit.upBonuses[k] || 0) + fx[k];
    }
    const sumTreeKeys = [
      "extraTargets", "doubleHitChance", "splashAdd", "unarmoredDmgAdd", "killSplashPct", "splashStun", "stunChanceAdd", "ccKnockback", "airDmgAdd",
      "shieldDmgAdd", "execAdd", "shieldBurstMul", "shieldStun", "rampSpdMax", "critRage",
      "ccDurAdd", "spreadDebuff", "debuffExplodePct",
      "auraAtkAdd", "auraSpdAdd", "auraCritAdd", "auraCritMAdd", "auraRageAdd",
      "lubuFearRange", "lubuFearDur", "lubuFearCdCut", "lubuFearAmp", "demonPathAmp", "demonFastStack", "demonWaveOn", "demonStackSpd", "demonTrueDmg", "demonMaxStackAdd"
    ];
    for (const k of sumTreeKeys) {
      if (fx[k]) unit.treeFx[k] = (unit.treeFx[k] || 0) + fx[k];
    }
    const maxTreeKeys = ["armorBreakSet", "vulnOnHit", "mageSlowSet", "shredRes", "antiHealSet", "mageFreezeEvery3", "lubuFearShred"];
    for (const k of maxTreeKeys) {
      if (fx[k]) unit.treeFx[k] = Math.max(unit.treeFx[k] || 0, fx[k]);
    }
    if (fx.trueSight) unit.treeFx.trueSight = true;
    if (fx.auraGlobal) unit.treeFx.auraGlobal = true;

    recalcBondsAndStats();
    unit.hp = unit.maxHp;
    playSfx("build");
    addRing(unit.x, unit.y, 78, "#ffe066", 4.5);
    if (!isB && unit.level >= ECON.maxLevel) {
      addFloatText(unit.x, unit.y - 96, `🔥 滿級 Lv.${unit.level}・無雙解鎖!`, "#ffaa44", 16.5, true);
      showToast(`🔥 【${HEROES[unit.heroId] ? HEROES[unit.heroId].name : "武將"}】達成 Lv.${unit.level} 滿級！正式解鎖無雙必殺！`, "cardDrop", true);
    } else {
      addFloatText(unit.x, unit.y - 96, `🌳 專精「${picked.name}」Lv.${unit.level}!`, "#ffe66d", 15.5, true);
    }
    state.padQuickMode = "actions";
    state.padQuickChoices = [];
    updateHud();
    if (state.gameMode === "A") renderPadQuickCard();
    if (state.drawerMode === "pad") renderDrawer();
    autoSave();
  }

  function openHeroSkillModalB(unit) {
    setModalChoiceLock(false);
    if (!unit || unit.isSoldier || unit.level >= ECON.maxLevel) return;
    const isB = state.gameMode === "B";
    const cost = isB ? getHeroSoulUpgradeCostB(unit) : getHeroUpgradeCost(unit);
    const curRes = isB ? state.might : state.gold;
    const ico = isB ? "🔮" : "💰";
    if (curRes < cost) { showToast(`${isB ? "戰魂" : "銅錢"}不足（需 ${ico}${cost}）`, "", true); return; }
    const pack = getHeroUpgradeOptions(unit);
    if (!pack) return;
    modalTitle.textContent = `${pack.title}（${ico}${cost}）`;
    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;margin-bottom:8px;text-align:center">${pack.hint} · 升至 Lv.${unit.level + 1}</div>
      <div class="relicPickList">
        ${pack.options.map(c => `
          <button class="relicChoiceCard" data-pick-hsk="${c.key}">
            <div class="relicIco">${c.icon}</div>
            <div class="relicMeta"><b>${c.name}</b><span>${c.stat}</span></div>
          </button>
        `).join("")}
      </div>
    `;
    modalBody.querySelectorAll("[data-pick-hsk]").forEach(btn => {
      btn.onclick = () => {
        modalOverlay.classList.add("hidden");
        applyHeroUpgradeChoice(unit, btn.dataset.pickHsk);
        renderModeBBar();
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  function renderPadQuickCard() {
    const el = document.getElementById("padQuickCard");
    if (!el) return;
    if (state.gameMode !== "A" || state.padQuickPadId === null) {
      el.classList.add("hidden");
      document.body.classList.remove("pqOpen");
      return;
    }
    const unit = state.towers.find(t => !t.isSoldier && t.padId === state.padQuickPadId);
    if (!unit) { closePadQuickCard(); return; }
    const u = HEROES[unit.heroId];
    const curRk = getMeritRank(unit.merit || 0);
    const isMax = unit.level >= ECON.maxLevel;
    const lvCost = isMax ? 0 : getHeroUpgradeCost(unit);
    const refundGold = Math.round(unit.spent * (!unit.fought ? 1.0 : 0.8));
    const moveText = (state.phase === "prep" || hasRelic("r_swiftmv")) ? "🏃 移防" : `🏃 $${ECON.moveCostBattle}`;
    const skTags = getHeroSkillTags(unit);
    const spLabel = (HERO_SPECIALTY_GROWTH && HERO_SPECIALTY_GROWTH[unit.heroId] && HERO_SPECIALTY_GROWTH[unit.heroId].label) || "";

    const headHtml = `
      <div class="pqHead">
        <img class="pqAva" src="${ART.getPortrait(getHeroDisplaySprite(unit.heroId), "hero", unit.level)}" alt="${u.name}">
        <div class="pqTitleWrap">
          <div class="pqTitle">${u.name} <span>Lv.${unit.level}/${ECON.maxLevel} · ${curRk.name}${spLabel ? " · " + spLabel : ""}</span></div>
          <div class="pqMeta">${u.isSupport
            ? (state.gameMode === "A" ? `👑純光環輔助 · 🎯${Math.round(unit.effAuraRange > 1000 ? 999 : unit.effAuraRange)}` : `💚${Math.round(unit.effHeal)} · 🛡️${Math.round(unit.effShield)} · 🎯${Math.round(unit.effAuraRange > 1000 ? 999 : unit.effAuraRange)}`)
            : `⚔️${Math.round(unit.effDmg)} · ⚡${unit.effRate.toFixed(2)} · 🎯${Math.round(unit.effRange)} · 💥${Math.round((unit.effCrit || 0) * 100)}%`}</div>
          ${(skTags.length || !isMax) ? `<div class="pqSkillTags">${skTags.map(n => `<span class="pqSkillTag">✦${n}</span>`).join("")}${!isMax ? `<span class="pqUltLockTag">🔒 Lv.${ECON.maxLevel}解鎖無雙</span>` : `<span class="pqSkillTag">🔥無雙已解鎖</span>`}</div>` : ""}
        </div>
        <button id="btnPqClose" class="pqClose" type="button">✕</button>
      </div>
    `;

    if (state.padQuickMode === "upgrade" && !isMax) {
      const pack = getHeroUpgradeOptions(unit);
      if (!pack) { state.padQuickMode = "actions"; renderPadQuickCard(); return; }
      el.innerHTML = headHtml + `
        <div style="font-size:12px;font-weight:900;color:#ffe680;margin-bottom:2px">${pack.title}（💰${lvCost} → Lv.${unit.level + 1}）</div>
        <div class="pqSpecHint">${pack.hint}</div>
        <div class="pqUpGrid2">
          ${pack.options.map(c => `
            <button type="button" class="pqUpPick skillBranch" data-pq-up="${c.key}">
              <b>${c.icon} ${c.name}</b>
              <span>${c.stat}</span>
            </button>
          `).join("")}
        </div>
        <button id="btnPqBack" type="button" class="pqBtn" style="width:100%;min-height:30px;margin-top:6px">← 返回操作</button>
      `;
      el.classList.remove("hidden");
      document.getElementById("btnPqClose").onclick = () => { closePadQuickCard(); state.selectedPadId = null; };
      document.getElementById("btnPqBack").onclick = () => { state.padQuickMode = "actions"; renderPadQuickCard(); };
      el.querySelectorAll("[data-pq-up]").forEach(btn => {
        btn.onclick = () => applyHeroUpgradeChoice(unit, btn.dataset.pqUp);
      });
      return;
    }

    const nextPack = !isMax ? getHeroUpgradeOptions(unit) : null;
    const upLbl = isMax ? `${renderUiIconImg("ico_menu_lord", "👑", "pqIcoImg")}<br>MAX` : `${renderUiIconImg("ico_act_upgrade", "⬆️", "pqIcoImg")}<br>💰${lvCost}`;

    el.innerHTML = headHtml + `
      <div class="pqBtns4">
        <button id="btnPqUp" type="button" class="pqBtn upBtn" ${isMax || state.gold < lvCost ? "disabled" : ""}>${upLbl}</button>
        <button id="btnPqMove" type="button" class="pqBtn">${moveText}</button>
        <button id="btnPqEquip" type="button" class="pqBtn">${renderUiIconImg("ico_menu_battle", "🗡️", "pqIcoImg")}<br>裝備</button>
        <button id="btnPqSell" type="button" class="pqBtn sellBtn">♻️<br>+$${refundGold}</button>
      </div>
    `;
    el.classList.remove("hidden");
    document.getElementById("btnPqClose").onclick = () => { closePadQuickCard(); state.selectedPadId = null; };
    document.getElementById("btnPqUp").onclick = () => {
      if (isMax || state.gold < lvCost) return;
      openPadQuickCard(unit.padId, "upgrade");
    };
    document.getElementById("btnPqMove").onclick = () => { closePadQuickCard(); enterMoveMode(unit.id); };
    document.getElementById("btnPqEquip").onclick = () => { closePadQuickCard(); openPadDrawer(unit.padId); };
    document.getElementById("btnPqSell").onclick = () => {
      state.gold += refundGold;
      state.towers = state.towers.filter(x => x.id !== unit.id && x.ownerHeroId !== unit.id);
      recalcBondsAndStats(); playSfx("coin");
      showToast(`♻️ 退場 +💰${refundGold}`);
      closePadQuickCard(); closeDrawer(); updateHud(); autoSave();
    };
  }

  function openPadDrawer(padId) {
    state.selectedPadId = padId;
    state.drawerMode = "pad";
    drawer.classList.remove("hidden");
    /* v7.7 固定全景視角：點選石座地圖絕不亂跳！ */
    renderDrawer();
  }

  function openDpsDrawer() {
    state.drawerMode = "dps";
    drawer.classList.remove("hidden");
    renderDrawer();
  }

  function closeDrawer(keepMode) {
    closePadQuickCard();
    state.selectedPadId = null;
    state.selectedUnitId = null;
    if (!keepMode) cancelActionModes();
    if (isWideDocked()) {
      state.drawerMode = "overview";
      drawer.classList.remove("hidden");
      renderDrawer();
    } else {
      state.drawerMode = "none";
      drawer.classList.add("hidden");
    }
  }

  function renderOverviewPanel() {
    const modeName = state.gameMode === "B" ? "三國野戰" : "武將塔防";
    drawerTitle.textContent = `軍帳司令台・${state.stage.shortName}`;
    drawerSub.textContent = `[${modeName}] 已派 ${state.towers.length}/${state.activePads.length} 單位`;

    const sorted = [...state.towers].sort((a, b) => (a.isSoldier ? 1 : 0) - (b.isSoldier ? 1 : 0) || (b.hasPendingSkill ? 1 : 0) - (a.hasPendingSkill ? 1 : 0) || b.totalDmg - a.totalDmg);
    drawerBody.innerHTML = `
      <div class="ovSummary">
        <div class="statPill"><span>積分</span>🏆${Math.round(state.score).toLocaleString()}</div>
        <div class="statPill"><span>鮮肉</span>🍖${Math.floor(getActiveLord().meat || 0)}</div>
        <div class="statPill"><span>擊殺</span>⚔️${state.totalKills}</div>
      </div>
      <div class="ovQuickRow">
        <button id="ovBtnBar" class="ovQuickBtn">🍖 練武堂</button>
        <button id="ovBtnLb" class="ovQuickBtn">🏆 排行</button>
        <button id="ovBtnDps" class="ovQuickBtn">📊 DPS</button>
      </div>
      <div class="secLabel"><span>🐕 場上軍團（點選操作／衝陣）</span><span>${state.towers.length} 位</span></div>
      ${sorted.length === 0
        ? `<div class="stageFeat" style="text-align:center">${state.gameMode === "B" ? "點下方兵營招兵出戰，累積軍威迎請犬武將！" : "點左側地圖任意 <b>+</b> 石座部署三國犬武將！"}</div>`
        : sorted.map(t => {
            const u = getUnitDef(t.heroId);
            return `
              <div class="ovHeroRow ${t.hasPendingSkill ? "pending" : ""}" data-ov-pid="${t.padId}" data-ov-uid="${t.id}">
                <img class="heroThumb" style="width:36px;height:36px" src="${ART.getPortrait(u.sprite || t.heroId, "hero", t.level)}" alt="${u.name}">
                <div style="flex:1;min-width:0">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <b style="font-size:12px">${t.isSoldier ? "★".repeat(t.tier || 1) : "👑"}${u.name} Lv.${t.level} ${t.hasPendingSkill ? "🌟" : ""}</b>
                    <span style="font-size:10.5px;font-weight:800;color:#8a5508">${t.isSoldier ? u.rowLabel : `🔥${Math.min(100, Math.round(t.rage || 0))}%`}</span>
                  </div>
                  <div style="font-size:10px;color:#556051">攻 ${Math.round(t.effDmg)} · 殺 ${t.kills}</div>
                </div>
              </div>
            `;
          }).join("")}
    `;
    const b0 = document.getElementById("ovBtnBar"); if (b0) b0.onclick = openBarracksModal;
    const b1 = document.getElementById("ovBtnLb"); if (b1) b1.onclick = openLeaderboardModal;
    const b3 = document.getElementById("ovBtnDps"); if (b3) b3.onclick = openDpsDrawer;
    drawerBody.querySelectorAll("[data-ov-pid]").forEach(el => { el.onclick = () => { const pid = Number(el.dataset.ovPid); if (state.gameMode === "B") openUnitDrawerB(Number(el.dataset.ovUid)); else openPadDrawer(pid); }; });
  }

  function renderDrawer() {
    if (state.drawerMode === "overview") { renderOverviewPanel(); return; }
    if (state.drawerMode === "dps") { renderDpsPanel(); return; }
    if (state.drawerMode !== "pad") return;
    let pad = null, unit = null;
    if (state.gameMode === "B") {
      unit = state.towers.find(t => t.id === state.selectedUnitId);
      if (!unit) return;
    } else {
      if (state.selectedPadId === null) return;
      pad = state.activePads[state.selectedPadId];
      if (!pad) return;
      unit = state.towers.find(t => t.padId === pad.id);
    }

    // 1. 模式 A 空石座：點位已解鎖直接派將（鎖定點位可於地圖直接花💰解鎖！）
    if (!unit) {
      const facObj = FACTIONS[state.faction] || FACTIONS.shu;
      const curDeployed = state.towers.filter(t => !t.isSoldier).length;
      const maxSlots = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
      const isFull = curDeployed >= maxSlots;

      drawerTitle.textContent = `${facObj.badge}點將台 · 戰位 #${pad.id + 1}`;
      drawerSub.textContent = `已出陣 ${curDeployed}/${maxSlots} 將 · 點擊直接派將`;

      const allFacH = getPlayableFactionHeroes(state.faction);
      const isDep = (hid) => state.towers.some(t => !t.isSoldier && t.heroId === hid);
      const availH = allFacH.filter(h => !isDep(h.id));
      const deployedH = allFacH.filter(h => isDep(h.id));
      const renderHeroPickCard = (h, alreadyIn) => {
        const dynCost = getHeroDeployCost(h.id);
        const role = HERO_ROLES[h.id] || { badge: "⚔️戰將", cls: "role-sgl", desc: h.tdTag };
        return `
          <button type="button" class="heroCard v97Card ${h.isSupport ? "supportCard" : ""} ${alreadyIn ? "deployedSink" : ""} ${(!alreadyIn && !isFull && state.gold >= dynCost) ? "canAffordReady" : "cantAfford"}" data-build-uid="${h.id}">
            <div class="heroCardTop">
              <img class="heroThumb" src="${ART.getPortrait(getHeroDisplaySprite(h.id), "hero", 3)}" alt="${h.name}">
              <div class="heroMeta">
                <div class="heroTopLine">
                  <span class="heroName">${h.name}</span>
                  <span class="heroCost">${alreadyIn ? "已出戰" : `💰${dynCost}`}</span>
                </div>
                <span class="roleTag ${role.cls}">${role.badge}</span>
              </div>
            </div>
            <div class="heroWeakLine">${role.desc}</div>
          </button>
        `;
      };

      drawerBody.innerHTML = `
        <div class="heroGrid v97Grid">
          ${availH.map(h => renderHeroPickCard(h, false)).join("")}
          ${deployedH.length ? `<div class="heroDividerLbl">✅ 已出戰（${deployedH.length}）</div>${deployedH.map(h => renderHeroPickCard(h, true)).join("")}` : ""}
        </div>
      `;
            drawerBody.querySelectorAll("[data-build-uid]").forEach(btn => {
        btn.onclick = () => {
          const uid = btn.dataset.buildUid;
          const u = HEROES[uid];
          if (!u) return;
          if (state.towers.some(t => !t.isSoldier && t.heroId === uid)) {
            showToast(`👑 ${u.name} 已在場上，請改召其他職責武將配隊！`, "", true); return;
          }
          const liveDepC = getModeADeployedCount();
          const liveCapC = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
          if (liveDepC >= liveCapC) {
            showToast(`👑 已達出陣上限（${liveDepC}/${liveCapC}），請先點地圖 🔒 擴編！`, "", true); return;
          }
          const dynCost = getHeroDeployCost(uid);
          if (state.gold < dynCost) { showToast(`銅錢不足（需 💰${dynCost}）`, "", true); return; }
          state.gold -= dynCost;
          const inst = createUnitInstance(pad, uid);
          inst.spent = dynCost;
          state.towers.push(inst);
          recalcBondsAndStats();
          if (state.gameMode === "A") syncHeroEscorts(inst);
          playSfx("build");
          addRing(pad.x, pad.y, 88, u.color || "#ffe066", 4.5);
          if (uid === "lubu" && state.phase === "battle") triggerLubuFearPulse(inst);
          const nowDep = getModeADeployedCount();
          const nowCap = Math.max(ECON.initModeASlots || 3, state.modeASlots || 3);
          if (nowDep >= nowCap) {
            const nxtC = getNextPadUnlockCost();
            showToast(nxtC > 0
              ? `🔒 已出陣 ${nowDep}/${nowCap} 將，其餘空位已鎖定（點任意 🔒 可花 💰${nxtC} 擴編，移防不受限）`
              : `👑 已達 ${nowCap} 將滿編！可隨時點武將移防或升級技能樹`, "", true);
          }
          updateHud(); autoSave(); closeDrawer();
        };
      });
      return;
    }

    // 2. 已部署普通犬兵（1→2→3 階進階 ＋ 奔跑移防 ＋ 撤退）
    const u = getUnitDef(unit.heroId);
    const needExp = EXP_TABLE[unit.level] || 999999;
    const curRk = getMeritRank(unit.merit || 0);
    const nxtRk = MERIT_RANKS.find(r => r.rank === curRk.rank + 1) || null;
    const mPct = nxtRk ? Math.min(100, Math.round((((unit.merit || 0) - curRk.merit) / Math.max(1, nxtRk.merit - curRk.merit)) * 100)) : 100;
    const lvUpCost = getHeroUpgradeCost(unit);
    const expHtml = !unit.isSoldier ? `
      <div class="meritBox">
        <div class="meritTop">
          <span>🎖️ ${curRk.name}</span>
          <span>${nxtRk ? `戰功 ${Math.floor(unit.merit || 0)}/${nxtRk.merit}` : "👑 武聖封頂"}</span>
        </div>
        <div class="expBarTrack"><div class="expBarFill" style="width:${mPct}%"></div></div>
      </div>
    ` : "";
    const refundGold = Math.round(unit.spent * (!unit.fought ? 1.0 : 0.8));
    const moveText = (state.phase === "prep" || hasRelic("r_swiftmv")) ? "🏃<br>免費" : `🏃<br>💰${ECON.moveCostBattle}`;
    const buffsHtml = unit.buffs.length ? `<div class="buffList">${unit.buffs.map(b => `<span class="buffChip ${b.cls}">${b.text}</span>`).join("")}</div>` : "";

    if (unit.isSoldier) {
      const cLv = state.classTiers[unit.heroId] || 1;
      const curT = u.tiers[cLv - 1] || u.tiers[0];
      const nextT = cLv < u.tiers.length ? u.tiers[cLv] : null;
      drawerTitle.textContent = `${"★".repeat(cLv)} ${curT.name} Lv.${unit.level}`;
      drawerSub.textContent = `${u.shortName} ${cLv}/5階（全營同步升級）· ${u.commanderHint}`;

      drawerBody.innerHTML = `
        <div class="towerTopRow">
          <img class="towerAvatar" src="${ART.getPortrait(u.sprite, "hero", unit.tier + 1)}" alt="${u.name}">
          <div style="flex:1;min-width:0">
            <div class="statStrip">
              <div class="statPill"><span>攻擊</span>⚔️${Math.round(unit.effDmg)}</div>
              <div class="statPill"><span>攻速</span>⚡${unit.effRate.toFixed(2)}</div>
              <div class="statPill"><span>射程</span>🎯${Math.round(unit.effRange)}</div>
              <div class="statPill"><span>${state.gameMode === "B" && unit.effBlock > 0 ? "阻擋" : "暴擊"}</span>${state.gameMode === "B" && unit.effBlock > 0 ? `🛡️${unit.effBlock}` : `💥${Math.round(unit.effCrit * 100)}%`}</div>
            </div>
            ${expHtml}
            ${buffsHtml}
          </div>
        </div>

        <div class="weaponBar">
          <span>⚔️ <b>${curT.name}</b>（全營 ${cLv}/5階）</span>
          <span>${curT.stat}</span>
        </div>

        <div class="actionRow3">
          ${nextT
            ? `<button id="btnPromoteSoldier" class="primaryBtn weaponBtn w-t${nextT.tier}" ${state.gold < nextT.cost ? "disabled" : ""}>⬆️ 全營升${nextT.tier}階 💰${nextT.cost}</button>`
            : `<button class="primaryBtn weaponBtn w-t4" disabled>👑 精銳滿階</button>`}
          <button id="btnMoveTower" class="primaryBtn moveBtn">${moveText}</button>
          <button id="btnSell" class="primaryBtn danger">♻️ +💰${refundGold}</button>
        </div>

        ${nextT ? `<div class="cmdAuraBox">✨ 進階預覽【${nextT.name}】：${nextT.stat}</div>` : `<div class="cmdAuraBox">👑 已達 3 階親衛精銳！搭配對應犬武將觸發統帥光環！</div>`}
      `;

      const bPro = document.getElementById("btnPromoteSoldier");
      if (bPro && nextT) {
        bPro.onclick = () => upgradeSoldierClass(unit.heroId);
      }
      document.getElementById("btnMoveTower").onclick = () => enterMoveMode(unit.id);
      document.getElementById("btnSell").onclick = () => {
        state.gold += refundGold;
        state.towers = state.towers.filter(x => x.id !== unit.id);
        recalcBondsAndStats(); playSfx("coin");
        showToast(`♻️ 撤退 +💰${refundGold}`);
        updateHud(); closeDrawer(); autoSave();
      };
      return;
    }

    // 3. 已部署犬武將（v5.1：移除局內花錢升等＆小技能 → 改為 3 格神兵配裝 ＋ 清兵/打王無雙！）
    drawerTitle.textContent = `👑 ${u.fullName} Lv.${unit.level}`;
    drawerSub.textContent = `養將 Lv.${getHeroMetaLv(unit.heroId)} · ${getHeroAttrBadge(unit.heroId)}`;

    const ultUnlocked = canHeroUseUltA(unit);
    const rageVal = Math.min(ultUnlocked ? 100 : 95, Math.round(unit.rage || 0));
    const ultReady = ultUnlocked && rageVal >= 100;
    const curUltCh = unit.ultChoice || "A";

    const eqSlotsHtml = EQUIP_SLOTS.map(sl => {
      const eq = getHeroEquipSlot(unit.heroId, sl.id);
      if (eq) {
        const ev = evalEquipForHero(eq.def, unit.heroId, getHeroMetaLv(unit.heroId));
        const fxLbl = ev.isOverweight ? "⚠️過重減半" : (ev.fxActive ? `${eq.def.slot === "weapon" && ev.hasSigList ? "🌟" : ""}${eq.def.fxName}` : "📘僅加屬性");
        return `
          <button class="equipSlotBtn filled r-${eq.def.rarity} ${ev.isOverweight ? "overweight" : ""}" data-eq-slot="${sl.id}">
            ${renderItemImgHtml(eq.def, "eqSlotImg")}
            <span class="eqName">${eq.def.name}★${eq.star}</span>
            <span class="eqFx ${ev.isOverweight ? "warn" : ""}">${fxLbl}</span>
          </button>
        `;
      }
      return `
        <button class="equipSlotBtn" data-eq-slot="${sl.id}">
          <span class="eqIco">${sl.icon}</span>
          <span class="eqEmptyLbl">+ ${sl.name}</span>
        </button>
      `;
    }).join("");

    drawerBody.innerHTML = `
      <div class="towerTopRow">
        <img class="towerAvatar" src="${ART.getPortrait(getHeroDisplaySprite(unit.heroId), "hero", unit.level)}" alt="${u.name}">
        <div style="flex:1;min-width:0">
          <div class="statStrip">
            ${u.isSupport
              ? `<div class="statPill"><span>治療</span>💚${Math.round(unit.effHeal)}</div>
                 <div class="statPill"><span>護盾</span>🛡️${Math.round(unit.effShield)}</div>
                 <div class="statPill"><span>光環</span>🎯${unit.effAuraRange > 1000 ? "全圖" : Math.round(unit.effAuraRange)}</div>
                 <div class="statPill"><span>血量</span>❤️${Math.ceil(unit.hp)}</div>`
              : `<div class="statPill"><span>攻擊</span>⚔️${Math.round(unit.effDmg)}</div>
                 <div class="statPill"><span>攻速</span>⚡${unit.effRate.toFixed(2)}</div>
                 <div class="statPill"><span>射程</span>🎯${Math.round(unit.effRange)}</div>
                 <div class="statPill"><span>血量</span>❤️${Math.ceil(unit.hp)}</div>`}
          </div>
          ${expHtml}
          ${buffsHtml}
        </div>
      </div>

      ${state.gameMode === "B"
        ? `<div class="cmdAuraBox">👑 <b>統帥光環</b>：${u.commanderBuff}</div>
           <div class="weaponBar"><span>❤️ 血量 <b>${Math.ceil(unit.hp)}/${unit.maxHp}</b></span><span>🛡️ 減傷 ${Math.round((unit.effDmgRed || 0) * 100)}% · 自由衝鋒中</span></div>`
        : `<div class="cmdAuraBox">${u.tdTag || u.tag}</div>
           <div class="actionRow2">
             <button id="btnLvUpGold" class="primaryBtn" ${unit.level >= ECON.maxLevel || state.gold < lvUpCost ? "disabled" : ""}>${unit.level >= ECON.maxLevel ? "👑 等級滿 Lv.5" : `⬆️ Lv.${unit.level + 1} (💰${lvUpCost})`}</button>
             <button id="btnMoveTower" class="primaryBtn moveBtn">${moveText}</button>
           </div>
           <button id="btnSell" class="primaryBtn danger" style="margin-top:5px;min-height:34px">♻️ 退場 +💰${refundGold}</button>`}

      <div class="equipSection">
        <div class="equipHeader">
          <span>🗡️ 神兵裝備（裝上自帶特殊技能）</span>
          <span style="color:#8a5508">點擊配裝</span>
        </div>
        <div class="equipGrid3">${eqSlotsHtml}</div>
      </div>

      <div class="ultSection">
        <div class="ultSectionHead">
          <span>🔥 無雙必殺${ultUnlocked ? "（選清兵技或打王技）" : "（🔒 Lv.5 解鎖）"}</span>
          <button id="btnToggleAutoUlt" class="ultModeBtn ${state.autoUltMode === "auto" ? "m-auto" : ""}">${state.autoUltMode === "auto" ? "⚡ 自動施放" : "✋ 手動施放"}</button>
        </div>
        ${!ultUnlocked ? `<div class="ultLockBanner">🔒 升至滿級 Lv.${ECON.maxLevel} 即正式解鎖無雙與合體無雙（目前 Lv.${unit.level}，怒氣暫存上限 95%）</div>` : ""}
        <div class="ultModePair">
          <button class="ultTypeBtn ${curUltCh === "A" ? "active" : ""}" data-ult-ch="A">
            <b>🌊 ${u.ults.A.name}</b>
            <span>${u.ults.A.stat}</span>
          </button>
          <button class="ultTypeBtn ${curUltCh === "B" ? "active" : ""}" data-ult-ch="B">
            <b>👑 ${u.ults.B.name}</b>
            <span>${u.ults.B.stat}</span>
          </button>
        </div>
        <div class="ultRow">
          <div class="ultBarTrack"><div class="ultBarFill ${ultReady ? "ready" : ""}" style="width:${rageVal}%"></div></div>
          <button id="btnAimUlt" class="ultDashBtn" ${ultReady ? "" : "disabled"} title="點擊地圖指定衝入位置">🎯指點</button>
          <button id="btnCastUlt" class="ultCastBtn" ${ultReady ? "" : "disabled"}>${!ultUnlocked ? "🔒Lv.5" : (ultReady ? "🔥 衝陣!" : rageVal + "%")}</button>
        </div>
      </div>
    `;

    drawerBody.querySelectorAll("[data-eq-slot]").forEach(btn => {
      btn.onclick = () => openHeroEquipPickerModal(unit.heroId, btn.dataset.eqSlot, true);
    });
    const bCast = document.getElementById("btnCastUlt");
    if (bCast) bCast.onclick = () => { if (castUltimate(unit)) closeDrawer(); };
    const bAim = document.getElementById("btnAimUlt");
    if (bAim) bAim.onclick = () => enterAimUltMode(unit.id);
    drawerBody.querySelectorAll("[data-ult-ch]").forEach(btn => {
      btn.onclick = () => {
        unit.ultChoice = btn.dataset.ultCh; playSfx("coin");
        showToast(`🔥 ${u.name} 切換為【${u.ults[unit.ultChoice].name}】！`);
        renderDrawer(); autoSave();
      };
    });
    const bAutoU = document.getElementById("btnToggleAutoUlt");
    if (bAutoU) bAutoU.onclick = cycleAutoUltMode;
    const bLvG = document.getElementById("btnLvUpGold");
    if (bLvG) bLvG.onclick = () => { if (state.gameMode === "B") openHeroSkillModalB(unit); else openPadQuickCard(unit.padId, "upgrade"); };
    const bMvH = document.getElementById("btnMoveTower");
    if (bMvH) bMvH.onclick = () => enterMoveMode(unit.id);
    const bSellH = document.getElementById("btnSell");
    if (bSellH) bSellH.onclick = () => {
      state.gold += refundGold;
      state.towers = state.towers.filter(x => x.id !== unit.id);
      recalcBondsAndStats(); playSfx("coin");
      showToast(`♻️ 退場 +💰${refundGold}`);
      updateHud(); closeDrawer(); autoSave();
    };
  }

  function renderDpsPanel() {
    drawerTitle.textContent = "📊 戰報 DPS";
    drawerSub.textContent = "點列表鎖定單位";
    const list = state.towers.map(t => ({
      t, val: state.dpsScope === "wave" ? t.waveDmg : t.totalDmg,
      dps5: t.recentHits.reduce((s, x) => s + x.dmg, 0) / 5
    })).sort((a, b) => b.val - a.val);
    const sum = list.reduce((s, x) => s + x.val, 0) || 1;

    drawerBody.innerHTML = `
      <div class="dpsTabs">
        <button class="dpsTab ${state.dpsScope === "wave" ? "active" : ""}" data-sc="wave">本波</button>
        <button class="dpsTab ${state.dpsScope === "total" ? "active" : ""}" data-sc="total">整局</button>
      </div>
      ${list.length === 0 ? `<div style="text-align:center;padding:18px;color:#6a7064;font-size:12px">尚未部署單位</div>` : list.map((row, idx) => {
        const u = getUnitDef(row.t.heroId);
        const pct = Math.round((row.val / sum) * 100);
        return `
          <div class="dpsRow" data-pid="${row.t.padId}" data-uid="${row.t.id}">
            <img class="heroThumb" style="width:38px;height:38px" src="${ART.getPortrait(u.sprite || row.t.heroId, "hero", row.t.level)}" alt="${u.name}">
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                <b style="font-size:12.5px">${row.t.isSoldier ? "★".repeat(row.t.tier || 1) : "👑"}${u.name} Lv.${row.t.level} ${idx === 0 && row.val > 0 ? '<span class="tagMvp">MVP</span>' : ""}</b>
                <span style="font-size:11px;font-weight:900;color:#8a5508">${Math.round(row.val)} (${pct}%)</span>
              </div>
              <div style="font-size:10px;color:#5d6558">DPS:${Math.round(row.dps5)} · 殺:${row.t.kills}</div>
              <div class="dpsBarTrack"><div class="dpsBarFill" style="width:${pct}%"></div></div>
            </div>
          </div>
        `;
      }).join("")}
    `;
    drawerBody.querySelectorAll(".dpsTab").forEach(btn => { btn.onclick = () => { state.dpsScope = btn.dataset.sc; renderDpsPanel(); }; });
    drawerBody.querySelectorAll(".dpsRow").forEach(el => { el.onclick = () => { if (state.gameMode === "B") openUnitDrawerB(Number(el.dataset.uid)); else openPadDrawer(Number(el.dataset.pid)); }; });
  }

  // =========================================================
  // 各類彈窗（主公名冊 / 養將練武堂 / 關卡 / 錦囊 / 排行榜 / 完整說明書）
  // =========================================================
  function openLordManagerModal(forceCreate) {
    setModalChoiceLock(false);
    modalTitle.textContent = forceCreate ? "📜 恭迎主公・建立名號" : "👤 主公名冊（本機多主公存檔）";
    const names = Object.keys(lordsMap);
    modalBody.innerHTML = `
      <div class="endRankSubmit" style="margin-bottom:8px">
        <input id="inpLordName" class="nickInput" maxlength="12" placeholder="輸入主公名號">
        <button id="btnCreateLord" class="primaryBtn" style="width:auto;margin-top:0;padding:0 12px;min-height:38px">✨ 建立</button>
      </div>
      ${activeLordName && lordsMap[activeLordName] ? `
      <div class="endRankSubmit" style="margin-bottom:10px">
        <input id="inpRenameLord" class="nickInput" maxlength="12" placeholder="修改目前主公名稱" value="${activeLordName}">
        <button id="btnRenameLord" class="primaryBtn" style="width:auto;margin-top:0;padding:0 12px;min-height:38px;background:#26785b">✏️ 改名</button>
      </div>` : ""}
      
      <button type="button" id="btnOpenCloudFromLord" class="primaryBtn moveBtn" style="margin-top:0;margin-bottom:9px;min-height:38px">☁️ Google 雲端存檔與跨裝置還原</button>
      <button type="button" id="btnSelfResetLocal" class="devDangerBtn" style="margin-top:0;margin-bottom:9px;min-height:36px;font-size:12.5px">🔄 清除本機紀錄・從頭重來（含裝備與進度）</button>
      ${names.length > 0 ? `<div class="secLabel"><span>📂 本機已記錄主公（點選切換）</span><span>${names.length} 位</span></div>` : ""}
      ${names.map(nm => {
        const l = lordsMap[nm];
        const stCnt = STAGES.reduce((s, st) => s + ((l.stars && l.stars[st.id]) || 0), 0);
        const isCur = nm === activeLordName;
        return `
          <div class="lordRow ${isCur ? "active" : ""}">
            <div>
              <b style="font-size:13px">${isCur ? "👑 " : "👤 "}${nm}</b>
              <div style="font-size:10.5px;color:#556051;font-weight:700">🍖 鮮肉 ${Math.floor(l.meat || 0)} · ⭐ ${stCnt}/${STAGES.length * 3}</div>
            </div>
            ${isCur
              ? `<span class="mPill jade">使用中</span>`
              : `<button class="primaryBtn" style="width:auto;margin-top:0;min-height:32px;padding:0 12px;font-size:12px" data-sw-lord="${nm}">切換</button>`}
          </div>
        `;
      }).join("")}
    `;

    const activateLord = (nm, isNew) => {
      activeLordName = nm;
      persistLordsLocal();
      const l = lordsMap[nm];
      state.gameMode = l.mode === "B" ? "B" : "A";
      if (l.run && !isRunVersionValid(l.run)) { l.run = null; persistLordsLocal(); }
      if (!isNew && l.run && applySerializableRun(l.run)) {
        showToast(`👑 歡迎回來，${nm} 主公！`);
      } else {
        startStage("bamboo_zig", true, state.gameMode, state.faction);
        showToast(`📜 ${nm} 主公起兵！贈送開局鮮肉 🍖${l.meat}`);
      }
      updateTitleScreenUI();
      modalOverlay.classList.add("hidden");
      syncLordToCloud(true);
    };

    document.getElementById("btnCreateLord").onclick = () => {
      const nm = (document.getElementById("inpLordName").value || "").trim().slice(0, 12);
      if (!nm) { showToast("請先輸入主公名號！"); return; }
      if (lordsMap[nm]) {
        showToast(`主公「${nm}」已存在，直接為您切換！`);
        activateLord(nm, false);
        return;
      }
      // 首次從舊 v3.7 升級過來的第一位主公可繼承舊關卡星等，之後新增主公一律乾淨重來！
      let oldStars = null;
      if (Object.keys(lordsMap).length === 0) {
        try {
          const old = JSON.parse(localStorage.getItem(OLD_CAMP_KEY) || "null");
          if (old && old.stars) oldStars = old.stars;
        } catch (e) {}
      }
      lordsMap[nm] = makeFreshLord(nm, oldStars);
      activateLord(nm, true);
    };



    const bRen = document.getElementById("btnRenameLord");
    if (bRen) {
      bRen.onclick = () => {
        const newNm = (document.getElementById("inpRenameLord").value || "").trim().slice(0, 12);
        if (!newNm) { showToast("名稱不能為空"); return; }
        if (newNm === activeLordName) { showToast("名稱未變更"); return; }
        if (lordsMap[newNm]) { showToast("此名稱已存在，請換一個"); return; }
        const oldData = lordsMap[activeLordName];
        oldData.name = newNm;
        oldData.updatedAt = Date.now();
        lordsMap[newNm] = oldData;
        delete lordsMap[activeLordName];
        activeLordName = newNm;
        persistLordsLocal();
        updateTitleScreenUI();
        showToast(`✏️ 已改名為【${newNm}】，進度完整保留！`);
        openLordManagerModal(false);
      };
    }
    const _bCfl = document.getElementById("btnOpenCloudFromLord");
    if (_bCfl) _bCfl.onclick = () => { if (window.TD_META) window.TD_META.openCloudSaveModal(); };
    const _bSrl = document.getElementById("btnSelfResetLocal");
    if (_bSrl) _bSrl.onclick = () => {
      if (!confirm("🔄 確定要清除這台裝置的所有主公紀錄、傳說裝備與關卡進度，從頭重玩嗎？")) return;
      if (!confirm("再次確認：清除後這台手機將恢復全新 Lv.1 狀態！")) return;
      isWipingAll = true;
      try {
        localStorage.removeItem(LORDS_KEY);
        localStorage.removeItem(ACTIVE_LORD_KEY);
        localStorage.removeItem(OLD_CAMP_KEY);
        localStorage.removeItem(LB_KEY);
        localStorage.removeItem("dogGuanyu_tutSeen_v61_A");
        localStorage.removeItem("dogGuanyu_tutSeen_v61_B");
      } catch (e) {}
      location.reload();
    };
    modalBody.querySelectorAll("[data-sw-lord]").forEach(btn => {
      btn.onclick = () => activateLord(btn.dataset.swLord, false);
    });
    modalOverlay.classList.remove("hidden");
  }

  function openHeroEquipPickerModal(heroId, slotId, returnToDrawer) {
    setModalChoiceLock(false);
    const h = HEROES[heroId];
    const mLv = getHeroMetaLv(heroId);
    const attrs = getHeroAttrsAt(heroId, mLv);
    const slotObj = EQUIP_SLOTS.find(s => s.id === slotId) || EQUIP_SLOTS[0];
    const lord = getActiveLord();
    ensureLordEquipData(lord);
    const curEq = getHeroEquipSlot(heroId, slotId);
    const rarityOrder = { legend: 4, epic: 3, rare: 2, common: 1 };

    const allCompatible = lord.bag
      .map(b => ({ def: getEquipDef(b.id), star: b.star || 1, affixes: Array.isArray(b.affixes) ? b.affixes : [], bagIt: b }))
      .filter(x => x.def && x.def.slot === slotId && evalEquipForHero(x.def, heroId, mLv).allowed)
      .sort((a, b) => {
        const aSig = (a.def.sigHero && a.def.sigHero.includes(heroId)) ? 1 : 0;
        const bSig = (b.def.sigHero && b.def.sigHero.includes(heroId)) ? 1 : 0;
        if (bSig !== aSig) return bSig - aSig;
        return (rarityOrder[b.def.rarity] - rarityOrder[a.def.rarity]) || (b.star - a.star) || (calcAffixScore(b.affixes) - calcAffixScore(a.affixes));
      });

    const directItems = allCompatible.filter(it => !findEquipOwner(it.def.id));
    const swapItems = allCompatible.filter(it => {
      const own = findEquipOwner(it.def.id);
      return own && own !== heroId;
    });

    const activeTab = (state.eqPickerTab === "swap" && swapItems.length > 0) ? "swap" : "direct";
    const listToShow = activeTab === "swap" ? swapItems : directItems;

    const curEv = curEq ? evalEquipForHero(curEq.def, heroId, mLv) : null;
    const canReforgeCur = !!(curEq && (lord.meat || 0) >= 40 && (lord.iron || 0) >= 6);

    modalTitle.textContent = `${slotObj.icon} ${h.name}・${slotObj.name}配裝`;
    modalBody.innerHTML = `
      <div class="eqCurrentBox">
        ${curEq ? `
          <div class="eqCurTop">
            <div class="eqListIco">${renderItemImgHtml(curEq.def, "eqListImg")}</div>
            <div style="flex:1;min-width:0">
              <div style="font-size:14.5px;font-weight:900;color:#ffe680">
                ${curEq.def.name} ★${curEq.star}
                ${curEv.isSig ? `<span class="eqSigBadge">⭐ 本命</span>` : ""}
                ${curEv.resonanceReady ? `<span class="eqSigBadge" style="background:#1c7c54">✨共鳴+25%</span>` : ""}
              </div>
              <div style="font-size:11.5px;color:#d6eadc;margin-top:2px">${formatEquipStats(curEq.def, curEq.star)} · ${curEq.def.fxName}</div>
              ${renderAffixChipsHtml(curEq.affixes, curEv.affixMul)}
            </div>
          </div>
          <div class="eqCurBtns">
            <button type="button" id="btnReforgeCur" class="eqReforgeBtn" ${canReforgeCur ? "" : "disabled"}>🔄 洗鍊詞條（🍖40+🔩6）</button>
            <button type="button" id="btnUnequipCur" class="eqUnequipBtn">♻️ 卸下</button>
          </div>
        ` : `
          <div style="font-size:13px;font-weight:800;color:#ffe8a3">
            <b>${h.name}</b>（${CLASS_LABELS[attrs.cls]}｜💪${attrs.str} 🧠${attrs.int} 👑${attrs.ldr}）<br>
            <span style="color:#c8ded0">目前此欄位空白，請從下方挑選${slotObj.name}！</span>
          </div>
        `}
      </div>

      <div class="eqPickerTabs">
        <button type="button" class="eqPickerTab ${activeTab === "direct" ? "active" : ""}" data-eqtab="direct">✅ 直接裝備 (${directItems.length})</button>
        <button type="button" class="eqPickerTab ${activeTab === "swap" ? "active" : ""}" data-eqtab="swap">🔄 調換裝備 (${swapItems.length})</button>
      </div>

      ${listToShow.length === 0
        ? `<div style="text-align:center;padding:20px;font-size:13px;color:#666f60">${activeTab === "direct"
            ? `目前沒有閒置的${CLASS_LABELS[attrs.cls]}${slotObj.name}${swapItems.length ? "，可點右側「🔄 調換裝備」從隊友調撥！" : "，快進模式 B 刷寶或去神兵庫打造！"}`
            : "沒有其他武將正在配戴同職業裝備"}</div>`
        : listToShow.map(it => {
            const ownerId = findEquipOwner(it.def.id);
            const ownerName = ownerId && HEROES[ownerId] ? HEROES[ownerId].name : "";
            const ev = evalEquipForHero(it.def, heroId, mLv);
            const sigNames = (it.def.sigHero || []).map(id => id === "lubu" ? "呂布" : (id === "demon_guanyu" ? "魔關羽" : (HEROES[id] ? HEROES[id].name : id))).join("/");
            const fxNote = (it.def.slot === "weapon" && ev.hasSigList)
              ? (ev.isSig ? `🌟 本命滿效【${it.def.fxName}】${it.def.desc}` : `✨【${it.def.fxName}(70%)】本命:${sigNames}`)
              : `✨【${it.def.fxName}】${it.def.desc}`;
            return `
              <div class="equipListCard r-${it.def.rarity} ${ev.isSig ? "sigHighlight" : ""}">
                <div class="eqListIco">${renderItemImgHtml(it.def, "eqListImg")}</div>
                <div class="eqListMeta">
                  <b>
                    ${it.def.name} <span style="color:#9c6208">★${it.star}</span>
                    ${ev.isSig ? `<span class="eqSigBadge">⭐本命</span>` : ""}
                    ${ev.resonanceReady ? `<span class="eqSigBadge" style="background:#1c7c54">✨共鳴</span>` : ""}
                    ${ownerName ? `<span class="eqOwnerTag">👤${ownerName}</span>` : ""}
                  </b>
                  <span class="eqSub">${fxNote}</span>
                  <span class="eqStat">${formatEquipStats(it.def, it.star)}</span>
                  ${renderAffixChipsHtml(it.affixes, ev.affixMul)}
                  ${renderEquipDeltaHtml(heroId, slotId, it)}
                </div>
                <button class="eqActionBtn" data-pick-eq="${it.def.id}" data-is-swap="${ownerId ? "1" : "0"}">
                  ${ownerId ? "🔄\n互換" : "✅\n裝備"}
                </button>
              </div>
            `;
          }).join("")}
    `;

    const bUn = document.getElementById("btnUnequipCur");
    if (bUn) bUn.onclick = () => {
      unequipHeroSlot(heroId, slotId);
      openHeroEquipPickerModal(heroId, slotId, returnToDrawer);
      if (returnToDrawer) renderDrawer();
    };
    const bRef = document.getElementById("btnReforgeCur");
    if (bRef && curEq) bRef.onclick = () => {
      openReforgeAffixModal(curEq.def.id, () => {
        openHeroEquipPickerModal(heroId, slotId, returnToDrawer);
        if (returnToDrawer) renderDrawer();
      });
    };
    modalBody.querySelectorAll("[data-eqtab]").forEach(btn => {
      btn.onclick = () => {
        state.eqPickerTab = btn.dataset.eqtab;
        openHeroEquipPickerModal(heroId, slotId, returnToDrawer);
      };
    });
    modalBody.querySelectorAll("[data-pick-eq]").forEach(btn => {
      btn.onclick = () => {
        const eqId = btn.dataset.pickEq;
        const isSwap = btn.dataset.isSwap === "1";
        if (!equipItemToHero(heroId, eqId, isSwap)) return;
        modalOverlay.classList.add("hidden");
        if (returnToDrawer) renderDrawer(); else openBarracksModal();
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  function openBarracksModal() {
    setModalChoiceLock(false);
    const lord = getActiveLord();
    ensureLordEquipData(lord);
    const bTab = (state.barracksTab === "armory" || state.barracksTab === "tech" || FACTIONS[state.barracksTab]) ? state.barracksTab : state.faction;

    modalTitle.textContent = `🗡️ 練武堂＆神兵庫（🍖${Math.floor(lord.meat || 0)}）`;
    const tabsHtml = `
      <div class="barracksTabs" style="grid-template-columns:repeat(5,1fr)">
        ${Object.values(FACTIONS).map(f => `
          <button class="barracksTab f-${f.id} ${bTab === f.id ? "active" : ""}" data-btab="${f.id}">${f.shortName}軍${isFactionUnlocked(f.id) ? "" : "🔒"}</button>
        `).join("")}
        <button class="barracksTab ${bTab === "armory" ? "active" : ""}" style="${bTab === "armory" ? "background:#a85b0b;color:#fff;border-color:#ffe066" : ""}" data-btab="armory">🗡️神兵</button>
        <button class="barracksTab ${bTab === "tech" ? "active" : ""}" style="${bTab === "tech" ? "background:#1e6e52;color:#fff;border-color:#8effca" : ""}" data-btab="tech">🌳天賦</button>
      </div>
    `;

    if (bTab === "tech") {
      if (window.TD_SKILLTREE) {
        window.TD_SKILLTREE.renderIntoBarracks(modalBody, tabsHtml, openBarracksModal);
      } else {
        modalBody.innerHTML = `${tabsHtml}<div class="stageFeat">🌳 天賦技能樹模組載入中…</div>`;
      }
    } else if (bTab === "armory") {
      const rarityOrder = { legend: 4, epic: 3, rare: 2, common: 1 };
      const allBag = lord.bag
        .map(b => ({ def: getEquipDef(b.id), star: b.star || 1, affixes: Array.isArray(b.affixes) ? b.affixes : [] }))
        .filter(x => x.def)
        .sort((a, b) => (rarityOrder[b.def.rarity] - rarityOrder[a.def.rarity]) || (b.star - a.star));
      const ownedIds = new Set(lord.bag.map(x => x.id));
      const lubuUnlArm = isGuestLubuUnlocked();
      const craftPool = Object.values(EQUIPMENTS)
        .filter(eq => !ownedIds.has(eq.id) && (eq.rarity === "legend" || eq.rarity === "epic") && (lubuUnlArm || eq.id !== "eq_w_halberd") && (isGuestDemonGuanyuUnlocked() || eq.id !== "eq_w_demonguandao"))
        .sort((a, b) => rarityOrder[b.rarity] - rarityOrder[a.rarity]);

      modalBody.innerHTML = tabsHtml + `
        <button type="button" id="btnAutoEquipAll" class="autoEquipBtn">⚡ 一鍵最佳配裝（依本國武將職責自動分發最強神兵！）</button>
        <div class="resBar3">
          <div class="resCard3"><img src="assets/items/mat_meat.png?img=710" alt=""><b>${Math.floor(lord.meat || 0)}</b><span>烤鮮肉</span></div>
          <div class="resCard3"><img src="assets/items/mat_shard.png?img=710" alt=""><b>${Math.floor(lord.shards || 0)}</b><span>武魂殘片</span></div>
          <div class="resCard3"><img src="assets/items/mat_iron.png?img=710" alt=""><b>${Math.floor(lord.iron || 0)}</b><span>百煉玄鐵</span></div>
        </div>
        <div class="forgeBanner">
          <div>
            <b>🔥 鮮肉工坊鍛造（過渡／狗狗奇趣／史詩裝）</b>
            <span>本命傳說專武限模式 B 菁英／修羅討伐取得！</span>
          </div>
          <button id="btnForgeEquip" class="barracksUpBtn" ${(lord.meat || 0) < FORGE_MEAT_COST ? "disabled" : ""}>🍖${FORGE_MEAT_COST}<br>鍛造</button>
        </div>
        <div class="secLabel"><span>🎒 已擁有神兵（${allBag.length}/${Object.keys(EQUIPMENTS).length}）</span><span>🔩 玄鐵可直接精煉升星</span></div>
        ${allBag.map(it => {
          const ownerId = findEquipOwner(it.def.id);
          const ownerTxt = ownerId && HEROES[ownerId] ? `👑 ${HEROES[ownerId].name}` : "閒置中";
          const ironCost = it.star * 12;
          const canRefine = it.star < 5 && (lord.iron || 0) >= ironCost;
          return `
            <div class="equipListCard r-${it.def.rarity}">
              <div class="eqListIco">${renderItemImgHtml(it.def, "eqListImg")}</div>
              <div class="eqListMeta">
                <b>${it.def.name} <span style="color:#9c6208">★${it.star}</span> <span style="font-size:10px">${getRarityLabel(it.def.rarity)}</span></b>
                <span class="eqSub">✨【${it.def.fxName}】${it.def.desc}</span>
                <span class="eqStat">${formatEquipStats(it.def, it.star)} · ${ownerTxt}</span>
                ${renderAffixChipsHtml(it.affixes, 1)}
              </div>
              <div style="display:flex;flex-direction:column;gap:4px;flex-shrink:0">
                ${it.star < 5
                  ? `<button class="eqActionBtn" data-refine-eq="${it.def.id}" ${canRefine ? "" : "disabled"}>🔩${ironCost}<br>升★${it.star + 1}</button>`
                  : `<span class="mPill jade" style="text-align:center">滿★5</span>`}
                <button class="eqActionBtn" style="background:linear-gradient(135deg,#9a520c,#6e3606);font-size:11px;min-height:30px" data-arm-reforge="${it.def.id}" ${(lord.meat || 0) >= 40 && (lord.iron || 0) >= 6 ? "" : "disabled"}>🔄洗鍊</button>
              </div>
            </div>
          `;
        }).join("")}
        ${craftPool.length > 0 ? `
          <div class="secLabel"><span>🧩 武魂殘片保底自選（史詩 30 片｜傳說本命 50 片）</span><span>目前 🧩${Math.floor(lord.shards || 0)}</span></div>
          ${craftPool.map(eq => {
            const sigNames = (eq.sigHero || []).map(id => id === "lubu" ? "呂布" : (id === "demon_guanyu" ? "魔關羽" : (HEROES[id] ? HEROES[id].name : id))).join("/");
            const sCostEq = eq.rarity === "legend" ? SHARD_EXCHANGE_COST : SHARD_EPIC_COST;
            return `
              <div class="equipListCard r-${eq.rarity}">
                <div class="eqListIco">${renderItemImgHtml(eq, "eqListImg")}</div>
                <div class="eqListMeta">
                  <b>${eq.name} <span style="font-size:10px">${getRarityLabel(eq.rarity)}${sigNames ? ` · 本命:${sigNames}` : ""}</span></b>
                  <span class="eqSub">✨【${eq.fxName}】${eq.desc}</span>
                  <span class="eqStat">${formatEquipStats(eq, 1)}${eq.reqStat ? ` · 共鳴${STAT_LABELS[eq.reqStat.key]}${eq.reqStat.val}` : ""}</span>
                </div>
                <button class="eqActionBtn" data-craft-eq="${eq.id}" ${(lord.shards || 0) < sCostEq ? "disabled" : ""}>🧩${sCostEq}<br>指定造</button>
              </div>
            `;
          }).join("")}
        ` : ""}
      `;

      const bForge = document.getElementById("btnForgeEquip");
      if (bForge) bForge.onclick = () => {
        const l = getActiveLord();
        if ((l.meat || 0) < FORGE_MEAT_COST) return;
        if (activeLordName && lordsMap[activeLordName]) {
          lordsMap[activeLordName].meat -= FORGE_MEAT_COST;
          persistLordsLocal();
        }
        const forgePool = Object.values(EQUIPMENTS).filter(eq => eq.rarity !== "legend").map(eq => eq.id);
        const res = grantEquipItem(pickWeightedEquipFromPool(forgePool));
        playSfx("meat");
        updateHud(); updateTitleScreenUI();
        if (res) {
          const tag = res.dismantled ? "滿★拆🧩2🔩8" : (res.isNew ? "NEW!" : `升至★${res.star}!`);
          showToast(`🔥 鍛造出【${res.def.name}】(${tag})！`, "cardDrop", true);
        }
        openBarracksModal();
      };
      modalBody.querySelectorAll("[data-arm-reforge]").forEach(btn => {
        btn.onclick = () => openReforgeAffixModal(btn.dataset.armReforge, () => openBarracksModal());
      });
      modalBody.querySelectorAll("[data-refine-eq]").forEach(btn => {
        btn.onclick = () => {
          const eqId = btn.dataset.refineEq;
          const l = lordsMap[activeLordName];
          if (!l) return;
          const entry = l.bag.find(x => x.id === eqId);
          if (!entry || entry.star >= 5) return;
          const cost = entry.star * 12;
          if ((l.iron || 0) < cost) return;
          l.iron -= cost;
          entry.star++;
          persistLordsLocal();
          recalcBondsAndStats();
          playSfx("build");
          showToast(`🔩 【${getEquipDef(eqId).name}】玄鐵精煉升至 ★${entry.star}！`, "cardDrop", true);
          openBarracksModal();
        };
      });
      modalBody.querySelectorAll("[data-craft-eq]").forEach(btn => {
        btn.onclick = () => {
          const eqId = btn.dataset.craftEq;
          const l = lordsMap[activeLordName];
          const cDef = getEquipDef(eqId);
          const sNeed = (cDef && cDef.rarity === "legend") ? SHARD_EXCHANGE_COST : SHARD_EPIC_COST;
          if (!l || (l.shards || 0) < sNeed) return;
          l.shards -= sNeed;
          const res = grantEquipItem(eqId);
          persistLordsLocal();
          playSfx("meat");
          if (res) showToast(`🧩 武魂殘片保底鍛造出【${res.def.name}】！`, "cardDrop", true);
          openBarracksModal();
        };
      });
    } else {
      const fList = getPlayableFactionHeroes(bTab);
      if (ART.ensureSprites) {
        ART.ensureSprites(fList.map(h => h.sprite || h.id), false, 1);
        ART.ensureSprites(fList.map(h => (h.sprite || h.id) + "_max"), false, 2);
      }
      const isPrevMax = !!lord.previewMaxSkins;
      const isUnlockAll = !!lord.unlockAllTest;

      modalBody.innerHTML = tabsHtml + `
        <div class="skinPreviewBar">
          <div>
            <b>✨ 神化試穿 ＆ 陣營測試開關</b>
            <span>Lv.30 永久神化；升級提升 💪武🧠智👑統 扛動重神兵</span>
          </div>
          <div style="display:flex;gap:4px;flex-shrink:0">
            <button id="btnToggleMaxPreview" class="skinToggleBtn ${isPrevMax ? "on" : ""}">${isPrevMax ? "✨試穿開" : "👁️試穿"}</button>
            <button id="btnToggleUnlockAll" class="skinToggleBtn ${isUnlockAll ? "on" : ""}">${isUnlockAll ? "🔓全陣營" : "🔒全解鎖"}</button>
          </div>
        </div>
        ${fList.map(h => {
          const mlv = getHeroMetaLv(h.id);
          const cost = getMetaUpgradeCost(mlv);
          const maxed = mlv >= ECON.maxMetaLv;
          const attrs = getHeroAttrsAt(h.id, mlv);
          const eqMini = EQUIP_SLOTS.map(sl => {
            const eq = getHeroEquipSlot(h.id, sl.id);
            const ev = eq ? evalEquipForHero(eq.def, h.id, mlv) : null;
            return `<button class="mPill ${eq ? (ev.isOverweight ? "red" : "jade") : ""}" style="cursor:pointer" data-bar-eq="${h.id}|${sl.id}">${eq ? `${ev.isOverweight ? "⚠️" : eq.def.icon}${eq.def.name.slice(0, 4)}★${eq.star}` : `+${sl.icon}`}</button>`;
          }).join("");
          return `
            <div class="barracksCard">
              <img class="codexImg" src="${ART.getPortrait(getHeroDisplaySprite(h.id), "hero", Math.min(10, mlv))}" alt="${h.name}">
              <div class="barracksMeta">
                <b>${h.fullName} <span style="color:#9c6208">Lv.${mlv}/${ECON.maxMetaLv}</span></b>
                <span>💪${attrs.str} 🧠${attrs.int} 👑${attrs.ldr} · ${CLASS_LABELS[attrs.cls]}</span>
                <div style="display:flex;flex-wrap:wrap;gap:3px;margin-top:4px">${eqMini}</div>
              </div>
              <div class="barracksRightCol">
                <button type="button" class="barracksUpBtn" data-meta-hid="${h.id}" ${maxed || (lord.meat || 0) < cost ? "disabled" : ""}>
                  ${maxed ? "👑滿級" : `🍖${cost}<br>升級`}
                </button>
                <button type="button" class="barracksTreeBtn ${(window.TD_SKILLTREE && window.TD_SKILLTREE.getHeroAvailSp(lord, h.id) > 0) ? "hasSp" : ""}" data-hero-tree="${h.id}">
                  ${window.TD_SKILLTREE
                    ? (window.TD_SKILLTREE.getHeroAvailSp(lord, h.id) > 0
                      ? `🌳點天賦 (+${window.TD_SKILLTREE.getHeroAvailSp(lord, h.id)})`
                      : `🌳天賦 ${window.TD_SKILLTREE.getHeroTotalPoints(lord, h.id)}/${window.TD_SKILLTREE.getHeroMaxPoints()}`)
                    : "🌳天賦"}
                </button>
              </div>
            </div>
          `;
        }).join("")}
      `;

      const bSkinPrev = document.getElementById("btnToggleMaxPreview");
      if (bSkinPrev) bSkinPrev.onclick = () => {
        if (activeLordName && lordsMap[activeLordName]) {
          lordsMap[activeLordName].previewMaxSkins = !lordsMap[activeLordName].previewMaxSkins;
          persistLordsLocal();
        }
        recalcBondsAndStats();
        updateTitleScreenUI();
        if (state.gameMode === "B" && !state.inTitle) renderModeBBar(true);
        playSfx("coin");
        showToast(getActiveLord().previewMaxSkins ? "✨ 已開啟全三國【Lv.30 神化外觀試穿】！" : "🎨 已切回依等級顯示造型", "cardDrop", true);
        openBarracksModal();
      };
      const bUnlockAll = document.getElementById("btnToggleUnlockAll");
      if (bUnlockAll) bUnlockAll.onclick = () => {
        if (activeLordName && lordsMap[activeLordName]) {
          lordsMap[activeLordName].unlockAllTest = !lordsMap[activeLordName].unlockAllTest;
          persistLordsLocal();
        }
        updateTitleScreenUI();
        playSfx("coin");
        showToast(getActiveLord().unlockAllTest ? "🔓 測試模式：魏蜀吳三國陣營已全數解鎖！" : "🔒 已恢復【蜀→魏→吳】依序解鎖規則", "cardDrop", true);
        openBarracksModal();
      };
      modalBody.querySelectorAll("[data-bar-eq]").forEach(btn => {
        btn.onclick = () => {
          const [hid, sid] = btn.dataset.barEq.split("|");
          openHeroEquipPickerModal(hid, sid, false);
        };
      });
      modalBody.querySelectorAll("[data-hero-tree]").forEach(btn => {
        btn.onclick = () => {
          playSfx("coin");
          if (window.TD_SKILLTREE) window.TD_SKILLTREE.openHeroTree(btn.dataset.heroTree);
        };
      });
      modalBody.querySelectorAll("[data-meta-hid]").forEach(btn => {
        btn.onclick = () => {
          const hid = btn.dataset.metaHid;
          const l = getActiveLord();
          const mlv = getHeroMetaLv(hid);
          const cost = getMetaUpgradeCost(mlv);
          if (mlv >= ECON.maxMetaLv || (l.meat || 0) < cost) return;
          if (activeLordName && lordsMap[activeLordName]) {
            lordsMap[activeLordName].meat -= cost;
            lordsMap[activeLordName].heroMetaLv[hid] = mlv + 1;
            persistLordsLocal();
          }
          recalcBondsAndStats();
          playSfx("meat");
          updateHud(); updateTitleScreenUI();
          const _gotSp = !!(window.TD_SKILLTREE && window.TD_SKILLTREE.SP_MILESTONES && window.TD_SKILLTREE.SP_MILESTONES.includes(mlv + 1));
          showToast(_gotSp ? `✨ ${HEROES[hid].name} 升至 Lv.${mlv + 1}！獲得 +1 專屬天賦點（快點🌳天賦）！` : `🍖 ${HEROES[hid].name} 永久升至 Lv.${mlv + 1}！三維屬性提升！`, _gotSp ? "cardDrop" : "", true);
          openBarracksModal();
        };
      });
    }

        const _bAutoEq = document.getElementById("btnAutoEquipAll");
    if (_bAutoEq) {
      _bAutoEq.onclick = () => {
        const cnt = autoEquipBestForFaction(state.faction);
        showToast(cnt > 0 ? `⚡ 已為【${(FACTIONS[state.faction] || {}).name || "本國"}】自動配妥 ${cnt} 件最佳神兵！` : "目前神兵庫尚無可分配裝備", "cardDrop", true);
        updateHud(); openBarracksModal();
      };
    }
    modalBody.querySelectorAll("[data-btab]").forEach(btn => {
      btn.onclick = () => { state.barracksTab = btn.dataset.btab; openBarracksModal(); };
    });
    modalOverlay.classList.remove("hidden");
  }

  function openLeaderboardModal(skipFetch) {
    setModalChoiceLock(false);
    if (CLOUD_LB_URL && !skipFetch) syncCloudLeaderboard(true);
    modalTitle.textContent = "🏆 全球排行榜（犬國無雙）";
    const isEndlessTab = state.lbTab === "endless";
    const list = leaderboard.filter(x => isEndlessTab ? x.endless : !x.endless).slice(0, 15);
    const statusTxt = cloudLbLoading ? "⏳ 同步雲端戰績中…" : "過關自動寫入";
    modalBody.innerHTML = `
      <div class="dpsTabs">
        <button class="dpsTab ${!isEndlessTab ? "active" : ""}" data-lbt="stage">🗺️ 關卡通關榜</button>
        <button class="dpsTab ${isEndlessTab ? "active" : ""}" data-lbt="endless">♾️ 無盡試煉榜</button>
      </div>
      <div style="font-size:11px;color:#556051;font-weight:700;margin-bottom:7px;text-align:center">
        目前積分：🏆 ${Math.round(state.score).toLocaleString()}｜${statusTxt}
      </div>
      ${list.length === 0
        ? `<div style="text-align:center;padding:22px;font-size:12.5px;color:#666f60">尚無上榜紀錄，打完一局搶下第一名吧！</div>`
        : list.map((row, idx) => `
            <div class="lbRow ${idx === 0 ? "top1" : idx === 1 ? "top2" : idx === 2 ? "top3" : ""}">
              <div class="lbRank">${idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : idx + 1}</div>
              <div style="min-width:0;flex:1">
                <div class="lbName">${row.nick}<span class="lbGrade">${row.grade}</span></div>
                <div class="lbSub">${row.stageName} · 第${row.wave}波 · ${row.heroes}將 · ${row.date}</div>
              </div>
              <div class="lbScore">${Number(row.score).toLocaleString()}</div>
            </div>
          `).join("")}
    `;
    modalBody.querySelectorAll("[data-lbt]").forEach(btn => { btn.onclick = () => { state.lbTab = btn.dataset.lbt; openLeaderboardModal(); }; });
    modalOverlay.classList.remove("hidden");
  }

  function openStageModal() {
    setModalChoiceLock(false);
    const lord = getActiveLord(); ensureLordEquipData(lord);
    if (state.gameMode === "B") {
      const curB = getActiveBountyTarget();
      const curD = getActiveModeBDiff();
      modalTitle.textContent = "🎯 模式 B・指定討伐獵場";
      modalBody.innerHTML = `
        <div class="pityBarCard">
          <span>🍀 持寶魔王保底氣運（${curD.name} ${curD.pityMax || 4} 場必出！）</span>
          <b>${Math.min(curD.pityMax || 4, (lord.pityB || 0) + 1)} / ${curD.pityMax || 4}${(lord.pityB || 0) >= (curD.pityMax || 4) - 1 ? " 🔥本場必出!" : ""}</b>
        </div>
        <div class="bountyDiffRow">
          ${Object.values(MODE_B_DIFFS).map(df => `
            <button class="bountyDiffBtn ${df.id === curD.id ? "active" : ""}" data-bdiff="${df.id}">
              <b>${df.badge}</b>
              <span>${df.desc}</span>
            </button>
          `).join("")}
        </div>
        ${BOUNTY_TARGETS.filter(bt => (bt.id !== "rival_lubu" && bt.id !== "rival_demon_guanyu") || isBountyUnlocked(bt)).map(bt => {
          const unl = isBountyUnlocked(bt);
          const isSel = bt.id === curB.id;
          const reqAsura = bt.requireDiff === "asura";
          const reqElite = bt.requireDiff === "elite";
          const isTrialB = reqAsura || reqElite;
          const dropNames = bt.drops.map(eid => (EQUIPMENTS[eid] ? EQUIPMENTS[eid].name : eid)).join(" / ");
          return `
            <div class="stageCard ${isSel && unl ? "current" : ""} ${!unl ? "locked" : ""} ${reqAsura ? "lubuTrialCard" : (reqElite ? "demonTrialCard" : "")}">
              <div class="stageCardTop">
                <div class="stageCardTitle">${bt.name}</div>
                <div style="font-size:12px;font-weight:900;color:${unl ? (isTrialB ? "#c42828" : "#1c7c54") : "#888"}">${isSel ? "✅ 討伐目標" : (unl ? (reqAsura ? "🔥 終極試煉" : (reqElite ? "🩸 魔聖試煉" : "已解鎖")) : "🔒 未解鎖")}</div>
              </div>
              <div class="stageFeat">${bt.desc}<br><b>🎯 掉落池</b>：${dropNames}</div>
              ${unl
                ? `<button class="primaryBtn ${isTrialB ? "danger" : ""}" style="min-height:38px" data-pick-bounty="${bt.id}">${reqAsura ? "👹 以【🔴 修羅難度】挑戰終極試煉" : (reqElite ? `🩸 以【${curD.id === "asura" ? "🔴 修羅" : "🟣 菁英"}難度】挑戰魔聖試煉` : `⚔️ 鎖定討伐（${curD.name}）`)}</button>`
                : `<div class="stageLockNote">🔒 先於模式 A 達成條件解鎖</div>`}
            </div>
          `;
        }).join("")}
        ${(() => {
          const dp = getDemonGuanyuUnlockProgress(lord);
          if (dp.prereqMet) return "";
          return `
            <div class="stageCard locked mysteryTrialCard">
              <div class="stageCardTop">
                <div class="stageCardTitle">🩸 ？？？・魔聖覺醒試煉</div>
                <div style="font-size:12px;font-weight:900;color:#888">🔒 封印中</div>
              </div>
              <div class="stageFeat">
                達成以下前置條件，解封次終極隱藏試煉（限 🟣 菁英／🔴 修羅難度）：<br>
                <b>① 關羽練武堂</b> Lv.${dp.guanyuLv}/${dp.guanyuNeed} ·
                <b>② 模式 A 通關第 3 章</b> ${dp.stage3Cleared ? "✅ 已達成" : `${dp.stagesCleared}/${dp.stagesNeed}`}
              </div>
            </div>
          `;
        })()}
        ${(() => {
          const lp = getLubuUnlockProgress(lord);
          if (lp.prereqMet) return "";
          return `
            <div class="stageCard locked mysteryTrialCard">
              <div class="stageCardTop">
                <div class="stageCardTitle">❓ ？？？・終極隱藏武將試煉</div>
                <div style="font-size:12px;font-weight:900;color:#888">🔒 封印中</div>
              </div>
              <div class="stageFeat">
                達成以下全部前置條件，將解封全遊戲最難隱藏試煉（限 🔴 修羅難度）：<br>
                <b>① 五章全破</b> ${lp.stagesCleared}/${lp.stagesNeed} ·
                <b>② 總星數</b> ${lp.totalStars}/${lp.starsNeed}⭐ ·
                <b>③ 三國全通</b> ${lp.factionsCleared}/${lp.factionsNeed}
              </div>
            </div>
          `;
        })()}
      `;
      modalBody.querySelectorAll("[data-bdiff]").forEach(btn => {
        btn.onclick = () => {
          if (activeLordName && lordsMap[activeLordName]) {
            lordsMap[activeLordName].modeBDiff = btn.dataset.bdiff;
            persistLordsLocal();
          }
          playSfx("coin");
          updateTitleScreenUI();
          openStageModal();
        };
      });
      modalBody.querySelectorAll("[data-pick-bounty]").forEach(btn => {
        btn.onclick = () => {
          const bid = btn.dataset.pickBounty;
          if (activeLordName && lordsMap[activeLordName]) {
            lordsMap[activeLordName].bountyTargetId = bid;
            if (bid === "rival_lubu") {
              lordsMap[activeLordName].modeBDiff = "asura";
              showToast("🔥 終極試煉自動鎖定【🔴 修羅難度】！唯有正面斬殺鬼神方能收服！", "cardDrop", true);
            }
            if (bid === "rival_demon_guanyu" && lordsMap[activeLordName].modeBDiff === "normal") {
              lordsMap[activeLordName].modeBDiff = "elite";
              showToast("🩸 魔聖試煉自動切換至【🟣 菁英難度】！斬殺血月魔聖方可收服！", "cardDrop", true);
            }
            persistLordsLocal();
          }
          updateTitleScreenUI();
          if (state.inTitle) {
            modalOverlay.classList.add("hidden");
            const bObj = getActiveBountyTarget();
            showToast(`🎯 已鎖定【${getActiveModeBDiff().badge} · ${bObj.name}】，按「開始征戰」出發！`, "cardDrop", true);
          } else {
            startStage(state.stageId || "bamboo_zig", false, "B", state.faction);
            dismissTitleScreen();
          }
        };
      });
      modalOverlay.classList.remove("hidden");
      return;
    }

    const unlockedCnt = STAGES.filter(st => isStageUnlocked(st)).length;
    const totalStars = STAGES.reduce((s, st) => s + ((lord.stars && lord.stars[st.id]) || 0), 0);
    const pwr = calcArmyPowerScore();
    modalTitle.textContent = `🗺️ 關卡（${unlockedCnt}/${STAGES.length} · ⭐${totalStars}/${STAGES.length * 3}）`;
    modalBody.innerHTML = `
      <div class="powerScoreCard">
        <div class="powerTopRow">
          <span>⚔️ 當前軍團戰力</span>
          <b>${pwr.total} 分</b>
        </div>
        <div class="powerBreak5">
          <span>練武 +${pwr.meta}</span>
          <span>神兵 +${pwr.equip}</span>
          <span>科技 +${pwr.tech}</span>
          <span>陣營 +${pwr.roster}</span>
          <span>星數 +${pwr.stars}</span>
        </div>
        <div class="powerNote">未通關關卡維持 100% 固定難度（出去練將穿裝回來保證變強！）；已通關關卡回訪超標 35% 才會溫和加壓維持趣味</div>
      </div>
      ${STAGES.map(st => {
        const unlocked = isStageUnlocked(st);
        const stars = (lord.stars && lord.stars[st.id]) || 0;
        const isCur = st.id === state.stageId;
        const starStr = unlocked ? ("⭐".repeat(stars) + "☆".repeat(3 - stars)) : "🔒";
        const dyn = getModeADynamicScale(st);
        const recP = st.recPower || 100;
        const pCls = pwr.total < recP * 0.9 ? "pHard" : (pwr.total >= recP * 1.25 ? "pDyn" : "pFit");
        const pTxt = pwr.total < recP * 0.9
          ? `建議戰力 ${recP}（硬仗）`
          : (dyn.overPct > 0 ? `建議 ${recP} · 動態強度 +${dyn.overPct}%` : `建議戰力 ${recP}（適中）`);
        const traitTags = (st.enemyTraits || []).map(tid => {
          const tr = STAGE_ENEMY_TRAITS && STAGE_ENEMY_TRAITS[tid];
          return tr ? `<span class="stageTraitTag" title="${tr.desc}">${tr.icon}${tr.name}</span>` : "";
        }).join("");
        return `
          <div class="stageCard ${isCur && unlocked ? "current" : ""} ${!unlocked ? "locked" : ""}">
            <div class="stageCardTop">
              <div class="stageCardTitle">${st.name}</div>
              <div style="font-size:13px;font-weight:900">${starStr}</div>
            </div>
            <div class="stagePowerRow ${pCls}">
              <span>基礎強度 ${st.hpScale.toFixed(2)}x</span>
              <b>${pTxt}</b>
            </div>
            <div class="stageFeat ${st.mechanicType === "snow" ? "ice" : ""}">
              ${st.mechanicLabel}
              ${traitTags ? `<div class="stageTraitList">敵軍特質：${traitTags}</div>` : `<div class="stageTraitList">敵軍特質：無（基礎兵種教學）</div>`}
            </div>
            ${unlocked
              ? `<button class="primaryBtn" style="min-height:38px" data-sid="${st.id}">${state.inTitle ? (isCur ? "✅ 目前已選（點此確認）" : "📍 選擇此關") : "⚔️ 切換出征"}</button>`
              : `<div class="stageLockNote">🔒 先過前一關解鎖</div>`}
          </div>
        `;
      }).join("")}
    `;
    modalBody.querySelectorAll("[data-sid]").forEach(btn => {
      btn.onclick = () => {
        const st = DATA.getStage(btn.dataset.sid);
        if (!isStageUnlocked(st)) { showToast("🔒 請先過前一關！"); return; }
        if (state.inTitle) {
          state.stageId = st.id;
          state.stage = st;
          modalOverlay.classList.add("hidden");
          updateTitleScreenUI();
          playSfx("coin");
          showToast(`📍 已選定【${st.name}】，按「開始征戰」出發！`, "cardDrop", true);
        } else {
          startStage(st.id, false, state.gameMode, state.faction);
          dismissTitleScreen();
        }
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  function openRelicChoiceModal(clearedWaveNum) {
    const pool = RELICS.filter(r => !state.relics.includes(r.id));
    if (!pool.length) return;
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    const entry = { kind: "relic", waveNum: clearedWaveNum, choiceIds: shuffled.map(x => x.id) };
    state.pendingChoiceQueue.push(entry);
    updateHud(); autoSave(true);
    if (modalOverlay.classList.contains("hidden")) renderPendingChoiceModal(entry);
  }

  function openRelicBagModal() {
    setModalChoiceLock(false);
    modalTitle.textContent = `🎴 錦囊(${state.relics.length}) ＆ 🏆 宿敵戰利品(${state.trophies.length})`;
    const trophyObjs = state.trophies.map(tid => Object.values(RIVALS).find(r => r.trophy && r.trophy.id === tid)).filter(Boolean);
    modalBody.innerHTML = `
      ${trophyObjs.length ? `
        <div class="secLabel"><span>🏆 宿敵踢館戰利品（本局永久生效）</span><span>${trophyObjs.length} 件</span></div>
        <div class="relicPickList" style="margin-bottom:10px">
          ${trophyObjs.map(r => `<div class="relicChoiceCard" style="cursor:default;border-color:#d63e34"><div class="relicIco">${r.trophy.icon}</div><div class="relicMeta"><b>${r.trophy.name}（擊退${r.name}）</b><span>${r.trophy.stat}</span></div></div>`).join("")}
        </div>
      ` : ""}
      <div class="secLabel"><span>🎴 主公錦囊（破第 5 / 10 波頭目 3 選 1）</span><span>${state.relics.length} 件</span></div>
      ${state.relics.length === 0
        ? `<div style="text-align:center;padding:14px;font-size:12px;color:#686f62">擊敗第 5 / 10 波頭目可 3 選 1 領取！</div>`
        : `<div class="relicPickList">${state.relics.map(rid => {
            const r = RELICS.find(x => x.id === rid);
            return r ? `<div class="relicChoiceCard" style="cursor:default"><div class="relicIco">${r.icon}</div><div class="relicMeta"><b>${r.name}</b><span>${r.stat}</span></div></div>` : "";
          }).join("")}</div>`}
    `;
    modalOverlay.classList.remove("hidden");
  }


  // =========================================================
  // 📘 v6.2 各模式專屬速成教學彈窗（首次進模式自動教學 ＋ 頂欄 ❓ 隨時重看！）
  // =========================================================
  function openModeTutorialModal(modeOverride, autoTriggered) {
    const m = modeOverride || state.gameMode;
    const isB = (m === "B");
    const fac = FACTIONS[state.faction] || FACTIONS.shu;
    if (autoTriggered) {
      try { localStorage.setItem("dogGuanyu_tutSeen_v61_" + m, "1"); } catch (e) {}
    }

    modalTitle.textContent = isB ? "⚔️ 模式 B・三國無雙角鬥場玩法教學" : "🗺️ 模式 A・三國武將塔防玩法教學";
    modalBody.innerHTML = isB ? `
      <div class="stageFeat" style="margin-top:0;margin-bottom:8px;text-align:center">
        <b>目標：率領 ${fac.badge} 大軍殺穿 5 階段獸潮，斬殺壓軸【🌟持寶魔王】奪取神兵！</b><br>
        ⚠️ 無據點血條——我方戰鬥單位<b>全滅即敗</b>，陣亡小兵記得隨時補兵！
      </div>
      <div class="tutStepCard">
        <div class="tutNum">1</div>
        <div class="tutBody">
          <b>點一次兵出 2 隻！近・中・遠自動分層打法</b>
          <span>左欄 <b>🛡️重盾</b> 貼臉硬扛並攔截偷襲；中欄 <b>⚔️長槍</b> 150px 側移穿刺；右欄 <b>🏹弓弩</b> 拉遠 300px 狙擊，被近戰貼臉會<b>滿場繞圈風箏逃跑</b>，並有高機率觸發金色準星 <b>🎯弱點打擊(1.65倍)</b>！</span>
        </div>
      </div>
      <div class="tutStepCard">
        <div class="tutNum">2</div>
        <div class="tutBody">
          <b>殺敵集「戰魂」同步招出 4 位無雙武將</b>
          <span>開局先兵對兵割草集戰魂，下方武將亮起 <b>✨金色</b> 代表可出陣！每召 1 位武將，兵力上限再 <b>+2</b>；怒氣滿變 <b>🔥紅燈</b> 點一下直接衝陣開無雙清屏！</span>
        </div>
      </div>
      <div class="tutStepCard">
        <div class="tutNum">3</div>
        <div class="tutBody">
          <b>免費請駕【👑${HEROES[fac.monarch].name}】場邊督戰 ＋ 搶【🌟持寶魔王】神兵</b>
          <span>達成頂條條件（${MONARCH_COMMANDS[fac.monarch].condLabel}）免費請君主坐鎮右側開全軍光環（偶爾瞎指揮搞笑，開無雙還能救活陣亡武將！）。第 5 階段若遇 <b>🌟發金光持寶魔王</b>，他會實吃裝備特效反打，打死 <b>100% 奪取該神兵</b>！</span>
        </div>
      </div>
      <div class="btnRow2">
        <button id="btnTutFullCodex" class="primaryBtn secondary" style="margin-top:0">📖 完整圖鑑說明書</button>
        <button id="btnTutGo" class="primaryBtn" style="margin-top:0">⚔️ 知道了，開打！</button>
      </div>
    ` : `
      <div class="stageFeat" style="margin-top:0;margin-bottom:8px;text-align:center">
        <b>目標：在九曲戰道佈署 ${fac.badge} 犬武將，守住 10 波妖獸與宿敵踢館！</b>
      </div>
      <div class="tutStepCard">
        <div class="tutNum">1</div>
        <div class="tutBody">
          <b>點地圖「＋」翡翠石座請將，靠實戰自然升等</b>
          <span>關卡內不需花銅錢點升等，全隊共享戰鬥經驗自然升級（Lv.10 滿級發金光！）。湊齊 <b>五虎上將／曹魏霸業／江東三都督</b> 觸發超強陣營羈絆。</span>
        </div>
      </div>
      <div class="tutStepCard">
        <div class="tutNum">2</div>
        <div class="tutBody">
          <b>打王／宿敵噴神兵 → 點武將穿 3 格神裝自帶特技</b>
          <span>所有特殊小技能全做在 <b>🗡️武器・🐎坐騎・📜兵法</b> 裡，誰穿誰就自帶刀浪、裂地火、八卦陣、赤兔連斬等神技！點 <b>🗡️ 練武＆神兵</b> 還能花鮮肉鍛造與永久強化。</span>
        </div>
      </div>
      <div class="tutStepCard">
        <div class="tutNum">3</div>
        <div class="tutBody">
          <b>無雙自由切換「🌊清兵技 / 👑打王技」＋ 君主純輔急救</b>
          <span>點武將一鍵切換清兵或打王大招（預設滿怒自動開）；遇 <b>⚔️宿敵踢館</b> 會攻擊我軍，記得放 <b>💚純輔君主</b> 補血套盾，3 秒就能把負傷武將硬拉起來！</span>
        </div>
      </div>
      <div class="btnRow2">
        <button id="btnTutFullCodex" class="primaryBtn secondary" style="margin-top:0">📖 完整圖鑑說明書</button>
        <button id="btnTutGo" class="primaryBtn" style="margin-top:0">⚔️ 知道了，開打！</button>
      </div>
    `;
    document.getElementById("btnTutFullCodex").onclick = () => openCodexModal();
    document.getElementById("btnTutGo").onclick = () => modalOverlay.classList.add("hidden");
    modalOverlay.classList.remove("hidden");
  }

  // 完整 4 分頁說明書（同步 v4.0 雙模式、犬兵三階、衝陣無雙、13 動物妖獸、雙幣與主公存檔）
  function openCodexModal() {
    setModalChoiceLock(false);
    modalTitle.textContent = `📖 說明書（${APP_VERSION}）`;
    const tab = (state.manualTab === "glossary" || state.manualTab === "log") ? state.manualTab : "quick";
    const tabsHtml = `
      <div class="manualTabs" style="grid-template-columns:repeat(3,1fr)">
        <button class="manualTab ${tab === "quick" ? "active" : ""}" data-mtab="quick">⚡ 快速上手</button>
        <button class="manualTab ${tab === "glossary" ? "active" : ""}" data-mtab="glossary">📘 名詞解釋</button>
        <button class="manualTab ${tab === "log" ? "active" : ""}" data-mtab="log">🕒 版本紀錄</button>
      </div>
    `;
    let bodyHtml = "";
    if (tab === "quick") {
      bodyHtml = `
        <div class="manualList">
          • <b>雙模式分工</b>：先打 <b>模式 A（20波策略塔防）</b>解鎖陣營與裝備池，再進 <b>模式 B（三國野戰）</b>刷持寶魔王農專武、狗狗奇趣裝與養成材料。<br>
          • <b>7 大純化分工與無雙</b>：範圍清海打藍盾極弱，請搭配 <b>💎碎盾／🛡️破甲／💫暈控／🏹對空／🔮異常法師</b>；模式 A 武將升滿 <b>Lv.5</b> 正式解鎖無雙與合體無雙！<br>
          • <b>雙軌養成與親衛</b>：局內花 💰 升 <b>Lv.1→5</b> 點選二選一技能樹；實戰賺戰功免費升 <b>5 階軍階</b>帶親衛兵（主公上場即自帶 1 名御前重盾）。<br>
          • <b>名將共鳴（零負重）</b>：只要職業相符就能穿戴神兵，無負重懲罰；三維達標更可讓副詞條額外 <b>+25%</b>！<br>
          • <b>模式 B 虎符兵法</b>：共用虎符施放 <b>⚔️突陣 / 🏹齊射 / 🛡️固守</b> 互剋；招滿兵後可用 <b>🥁鼓舞 💰80</b> 回虎符與全軍爆發。<br>
          • <b>征途與雲端</b>：點首頁 <b>📜 征途</b>領取 12 步里程碑獎勵；點 <b>☁️ 雲端</b>設密碼即可跨裝置同步存檔至 Google 試算表。<br>
          • <b>電腦快捷鍵</b>：<code>1 / 2 / 3</code> 施放底部兵法、<code>Space</code> 開波或暫停、<code>Q / E</code> 切換石座、<code>Esc</code> 關閉視窗。
        </div>
      `;
    } else if (tab === "glossary") {
      bodyHtml = GLOSSARY_TERMS.map(([k, v]) => `
        <div class="verLogCard" style="border-left-color:#26785b">
          <b style="color:#1b5c43">${k}</b>
          <div style="font-size:12.5px;color:#2b3529;line-height:1.4">${v}</div>
        </div>
      `).join("");
    } else {
      bodyHtml = CHANGELOG.map(c => `
        <div class="verLogCard">
          <b>${c.ver}</b>
          <ul>${c.items.map(it => `<li>${it}</li>`).join("")}</ul>
        </div>
      `).join("");
    }
    modalBody.innerHTML = tabsHtml + bodyHtml;
    modalBody.querySelectorAll("[data-mtab]").forEach(btn => {
      btn.onclick = () => { state.manualTab = btn.dataset.mtab; openCodexModal(); };
    });
    modalOverlay.classList.remove("hidden");
  }

  // 🛠️ 隱藏開發者控制台（主畫面版號連點 5 下 → 輸入密碼 888888）
  function openDevConsoleModal() {
    const l = getActiveLord(); ensureLordEquipData(l);
    const multOpts = [0.5, 1.0, 1.5, 2.0, 3.0, 5.0];
    const mkOpts = (cur) => multOpts.map(v => `<option value="${v}" ${Math.abs(cur - v) < 0.05 ? "selected" : ""}>${v}x</option>`).join("");
    modalTitle.textContent = "🛠️ 開發者測試控制台";
    modalBody.innerHTML = `
      <div class="devGrid">
        <div class="devRow"><span>敵軍血量</span><select id="devHpMul">${mkOpts(devCfg.hpMul || 1)}</select></div>
        <div class="devRow"><span>掉寶倍率</span><select id="devDropMul">${mkOpts(devCfg.dropMul || 1)}</select></div>
        <div class="devRow"><span>戰功倍率</span><select id="devMeritMul">${mkOpts(devCfg.meritMul || 1)}</select></div>
        <div class="devRow"><span>怪潮密度</span><select id="devSpawnMul">${mkOpts(devCfg.spawnMul || 1)}</select></div>
      </div>
      <div class="actionRow2" style="margin-top:6px">
        <button id="devToggleUnlock" class="primaryBtn">${devCfg.forceUnlockAll ? "🔓 全關卡/陣營已解鎖" : "🔒 一鍵解鎖全關卡"}</button>
        <button id="devMaxRage" class="primaryBtn" style="background:#b8620b">🔥 全軍滿怒氣</button>
      </div>
      <div class="actionRow2" style="margin-top:6px">
        <button id="devAddRes" class="primaryBtn" style="background:#26785b">🎁 +1000肉 / +50片 / +100鐵</button>
        <button id="devAddGold" class="primaryBtn" style="background:#3d5a80">💰 +1000 局內銅錢</button>
      </div>
      <div class="actionRow2" style="margin-top:6px">
        <button id="devTrigEvent" class="primaryBtn" style="background:#6c3b8e">🎭 觸發搞笑事件</button>
        <button id="devTrigRival" class="primaryBtn" style="background:#9e2a2b">⚔️ 召喚呂布踢館</button>
      </div>
      <button id="devOpenAutoTest" class="primaryBtn" style="margin-top:8px;background-color:#1c5f8a;background-image:linear-gradient(135deg,#2579b0,#144668);border-color:#8ceeff">🤖 自動戰鬥回歸測試（方案 A・500x速）</button>
      <button id="devWipeLbOnly" class="primaryBtn" style="margin-top:8px;background:linear-gradient(135deg,#8c4a12,#592c08);border-color:#ffd57a">🧹 僅清空排行榜（保留本機主公與神兵）</button>
      <button id="devWipeAll" class="devDangerBtn">💥 清除所有資料（含清空全球排行榜）</button>
    `;
    document.getElementById("devHpMul").onchange = (e) => { devCfg.hpMul = Number(e.target.value); saveDevCfg(); };
    document.getElementById("devDropMul").onchange = (e) => { devCfg.dropMul = Number(e.target.value); saveDevCfg(); };
    document.getElementById("devMeritMul").onchange = (e) => { devCfg.meritMul = Number(e.target.value); saveDevCfg(); };
    document.getElementById("devSpawnMul").onchange = (e) => { devCfg.spawnMul = Number(e.target.value); saveDevCfg(); };
    document.getElementById("devToggleUnlock").onclick = () => {
      devCfg.forceUnlockAll = !devCfg.forceUnlockAll;
      saveDevCfg(); updateTitleScreenUI();
      showToast(devCfg.forceUnlockAll ? "🔓 已強制解鎖全關卡與三國！" : "🔒 已恢復正常解鎖規則");
      openDevConsoleModal();
    };
    document.getElementById("devMaxRage").onclick = () => {
      state.towers.forEach(t => { if (!t.isSoldier) t.rage = 100; });
      showToast("🔥 全員怒氣已拉滿！");
    };
    document.getElementById("devAddRes").onclick = () => {
      addLordMeat(1000); addLordShards(50); addLordIron(100);
      updateHud(); updateTitleScreenUI();
      showToast("🎁 已補給 +1000肉 / +50殘片 / +100玄鐵");
    };
    document.getElementById("devAddGold").onclick = () => {
      state.gold += 1000; updateHud();
      showToast("💰 已增加 +1000 局內銅錢");
    };
    document.getElementById("devTrigEvent").onclick = () => {
      modalOverlay.classList.add("hidden");
      triggerFunnyEvent();
    };
    document.getElementById("devTrigRival").onclick = () => {
      modalOverlay.classList.add("hidden");
      spawnEnemy("rival_lubu", { isRival: true });
    };
    const _bAt = document.getElementById("devOpenAutoTest");
    if (_bAt) _bAt.onclick = () => {
      if (window.TD_AUTOTEST) window.TD_AUTOTEST.openModal();
      else showToast("⚠️ autotest.js 尚未載入", "", true);
    };
    const sendCloudWipeSignal = async (actionName, tsVal) => {
      if (!CLOUD_LB_URL) return;
      const tasks = [
        fetch(CLOUD_LB_URL, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ action: actionName, pw: DEV_PW, clientTs: tsVal })
        }).catch(() => {}),
        fetch(`${CLOUD_LB_URL}?action=${encodeURIComponent(actionName)}&pw=${encodeURIComponent(DEV_PW)}&clientTs=${tsVal}&t=${Date.now()}`, {
          method: "GET",
          mode: "no-cors",
          cache: "no-store"
        }).catch(() => {})
      ];
      await Promise.all(tasks);
      await new Promise(r => setTimeout(r, 850));
    };
    document.getElementById("devWipeLbOnly").onclick = async () => {
      if (!confirm("🧹 確定要清空目前排行榜紀錄嗎？（主公存檔與神兵會保留）")) return;
      const nowTs = Date.now();
      leaderboard = [];
      try {
        localStorage.removeItem(LB_KEY);
        localStorage.removeItem("dogGuanyu_lb_v75");
        localStorage.setItem(LB_WIPE_TS_KEY, String(nowTs));
      } catch (e) {}
      await sendCloudWipeSignal("wipe_lb", nowTs);
      showToast("🧹 排行榜已徹底清空！", "cardDrop", true);
      modalOverlay.classList.add("hidden");
    };
    document.getElementById("devWipeAll").onclick = async () => {
      if (!confirm("⚠️ 確定要清除所有資料（包含全球排行榜，所有人都重頭來）嗎？")) return;
      if (!confirm("再次確認：這個動作無法復原！")) return;
      const nowTs = Date.now();
      isWipingAll = true;
      leaderboard = [];
      try {
        await sendCloudWipeSignal("wipe_all", nowTs);
      } catch (e) {}
      try {
        localStorage.clear();
        localStorage.setItem(WIPE_TS_KEY, String(nowTs));
        localStorage.setItem(LB_WIPE_TS_KEY, String(nowTs));
        localStorage.setItem(WIPE_SELF_KEY, String(nowTs));
      } catch (e) {}
      alert("✅ 已清空本機與送出雲端清空指令，即將重新載入！");
      location.reload();
    };
    modalOverlay.classList.remove("hidden");
  }

  // =========================================================
  // 觸控平移、縮放、點座與按鍵綁定
  // =========================================================
  const pointers = new Map();
  let dragStart = null, movedDist = 0, pinchStartDist = 0, pinchStartZoom = 1;

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    pointers.set(e.pointerId, pt);
    if (pointers.size === 1) { dragStart = { x: pt.x, y: pt.y, camX: cam.x, camY: cam.y }; movedDist = 0; }
    else if (pointers.size === 2) {
      const arr = Array.from(pointers.values());
      pinchStartDist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      pinchStartZoom = cam.zoom; movedDist = 999;
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const rect = canvas.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    pointers.set(e.pointerId, pt);
    if (pointers.size === 1 && dragStart) {
      const dx = pt.x - dragStart.x, dy = pt.y - dragStart.y;
      movedDist = Math.max(movedDist, Math.hypot(dx, dy));
      if (movedDist > 6 && cam.zoom > 1.02) { cam.x = dragStart.camX + dx; cam.y = dragStart.camY + dy; clampCam(); }
    } else if (pointers.size === 2 && pinchStartDist > 10) {
      const arr = Array.from(pointers.values());
      zoomAtScreenPoint((arr[0].x + arr[1].x) / 2, (arr[0].y + arr[1].y) / 2, pinchStartZoom * (Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y) / pinchStartDist));
    }
  });
  function onPointerUp(e) {
    const pt = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if (pointers.size === 0 && pt && movedDist <= 10) handleMapTap(pt.x, pt.y);
    if (pointers.size === 1) {
      const rem = Array.from(pointers.values())[0];
      dragStart = { x: rem.x, y: rem.y, camX: cam.x, camY: cam.y };
    } else dragStart = null;
  }
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    zoomAtScreenPoint(e.clientX - rect.left, e.clientY - rect.top, cam.zoom * (e.deltaY < 0 ? 1.14 : 0.88));
  }, { passive: false });

  const bondPopover = document.getElementById("bondPopover");
  const menuPopover = document.getElementById("menuPopover");
  function closePopovers() {
    if (bondPopover) bondPopover.classList.add("hidden");
    if (menuPopover) menuPopover.classList.add("hidden");
    renderBondBar();
  }

  function handleMapTap(sx, sy) {
    closePopovers();
    const w = screenToWorld(sx, sy);

    // 若正處於「🎯 指定位置衝陣無雙」模式：點戰場任何地方直接衝過去開大！
    if (state.aimingUltTowerId) {
      const ut = state.towers.find(x => x.id === state.aimingUltTowerId);
      cancelActionModes();
      if (ut) castUltimate(ut, { x: w.x, y: w.y });
      return;
    }

    if (Array.isArray(state.floorDrops) && state.floorDrops.length > 0) {
      for (let i = state.floorDrops.length - 1; i >= 0; i--) {
        const fd = state.floorDrops[i];
        if (Math.hypot(w.x - fd.x, w.y - (fd.y - 20)) <= 52) {
          addSparks(fd.x, fd.y - 20, "#ffe066", 14);
          addFloatText(fd.x, fd.y - 46, `✨已入袋 ${fd.def.name}`, "#ffe66d", 14.5, true);
          playSfx("coin");
          state.floorDrops.splice(i, 1);
          return;
        }
      }
    }
    if (state.gameMode === "B") {
      let hitU = null, bestUD = Math.max(52, 34 / cam.scale);
      for (const u of state.towers) {
        if (u.respawnTimer > 0) continue;
        const d = Math.hypot(w.x - u.x, w.y - (u.y - 24));
        if (d < bestUD) { bestUD = d; hitU = u; }
      }
      if (hitU) {
        if (!hitU.isSoldier) {
          if ((hitU.rage || 0) >= 100 && state.enemies.length > 0) castUltimate(hitU);
          else {
            const scB = getHeroSoulUpgradeCostB(hitU);
            if (scB > 0 && state.might >= scB) upgradeHeroInstantB(hitU);
            else showToast(`⚔️ ${(HEROES[hitU.heroId] || {}).name || "武將"} Lv.${hitU.level}｜血 ${Math.ceil(hitU.hp)}/${hitU.maxHp}・殺 ${hitU.kills || 0}`, "", true);
          }
        }
        else {
          state.selectedUnitId = hitU.id;
          const ud = getUnitDef(hitU.heroId);
          showToast(`${ud.shortName} ${state.classTiers[hitU.heroId]}階｜血 ${Math.ceil(hitU.hp)}/${hitU.maxHp}・減傷 ${Math.round((hitU.effDmgRed || 0) * 100)}%・攻 ${Math.round(hitU.effDmg)}`);
        }
      } else closeDrawer();
      return;
    }

    const hitR = Math.max(64, 48 / cam.scale);
    let best = null, bestD = hitR;
    for (const pad of state.activePads) {
      const d = Math.hypot(w.x - pad.x, w.y - pad.y);
      if (d < bestD) { bestD = d; best = pad; }
    }
    if (state.movingTowerId) {
      if (best) executeMoveToPad(best.id);
      else cancelActionModes();
      return;
    }
    if (best) {
      const occ = state.towers.find(t => !t.isSoldier && t.padId === best.id);
      if (occ) {
        openPadQuickCard(best.id, "actions");
      } else if (isModeASlotsFull()) {
        // ⚡ v10.0.1 點擊鎖定點位直接解鎖名額、亮起全部「+」石座，由主公自由挑格子再點將！
        if (tryUnlockPad(best.id)) {
          closePadQuickCard();
          closeDrawer(true);
        }
      } else {
        closePadQuickCard();
        openPadDrawer(best.id);
      }
    } else {
      closePadQuickCard();
      closeDrawer();
    }
  }

  // 按鍵綁定
  document.getElementById("btnCancelMove").onclick = cancelActionModes;
  document.getElementById("btnRestartStage").onclick = () => { closePopovers(); startStage(state.stageId, false, state.gameMode, state.faction); };
  document.getElementById("btnBarracksMenu").onclick = () => { closePopovers(); openBarracksModal(); };
  document.getElementById("btnCodex").onclick = () => { closePopovers(); openCodexModal(); };
  const bQuickHelp = document.getElementById("btnQuickHelp");
  if (bQuickHelp) bQuickHelp.onclick = () => { unlockAudio(); closePopovers(); openModeTutorialModal(state.gameMode, false); };
  /* v7.5 極簡介面移除首頁 modeHelpStrip */
  document.getElementById("btnLeaderboard").onclick = () => { closePopovers(); openLeaderboardModal(); };
  document.getElementById("btnRelicBag").onclick = () => { closePopovers(); openRelicBagModal(); };
  document.getElementById("btnCloseModal").onclick = () => {
    if (!activeLordName && Object.keys(lordsMap).length === 0) {
      showToast("請先建立一位主公名號！"); return;
    }
    if (state.modalLockedChoice) {
      setModalChoiceLock(false);
      modalOverlay.classList.add("hidden");
      showToast("🎁 三選一獎勵已暫存於左下角「🎁 待選獎勵」，隨時點開繼續選！", "cardDrop", true);
      updateHud();
      return;
    }
    modalOverlay.classList.add("hidden");
  };
  modalOverlay.onclick = (e) => {
    if (e.target !== modalOverlay) return;
    if (state.modalLockedChoice) {
      showToast("👆 請點選一張強化，或按右上「👀 看戰場」暫收（不會消失！）", "", true);
      return;
    }
    if (activeLordName || Object.keys(lordsMap).length > 0) {
      modalOverlay.classList.add("hidden");
    }
  };
  const _btnPending = document.getElementById("btnPendingChoice");
  if (_btnPending) _btnPending.onclick = () => { unlockAudio(); openNextPendingChoice(); };
  const _wPillBtn = document.getElementById("weatherPill");
  if (_wPillBtn) {
    _wPillBtn.onclick = (ev) => {
      ev.stopPropagation();
      const curW = (WEATHERS && WEATHERS[state.weatherId]) || WEATHERS.clear;
      const nxtW = state.nextWeatherId ? WEATHERS[state.nextWeatherId] : null;
      showUiQuickTip(ev.currentTarget, `${curW.icon} 當前天氣：${curW.name}`, nxtW ? `${curW.stat}｜下波預告：${nxtW.icon}${nxtW.name}` : curW.stat);
    };
  }

  document.getElementById("btnSpeed").onclick = (e) => {
    state.speed = state.speed === 1 ? 2 : state.speed === 2 ? 3 : 1;
    e.currentTarget.textContent = `${state.speed}x`;
    e.currentTarget.classList.toggle("on", state.speed > 1);
  };
  function toggleAutoWave() {
    state.autoWave = !state.autoWave;
    const bTop = document.getElementById("btnAutoWave");
    const bMenu = document.getElementById("btnAutoWaveMenu");
    if (bTop) bTop.classList.toggle("on", state.autoWave);
    if (bMenu) { bMenu.textContent = state.autoWave ? "🔁 連續出波：開" : "🔁 連續出波：關"; bMenu.classList.toggle("on", state.autoWave); }
    if (state.autoWave && state.phase === "prep" && state.waveIdx > 0) state.autoWaveTimer = 0.6;
    else state.autoWaveTimer = 0;
    showToast(state.autoWave ? "🔁 連續出波：開啟" : "⏸ 連續出波：關閉");
    updateHud();
  }
  document.getElementById("btnAutoWave").onclick = toggleAutoWave;
  document.getElementById("btnAutoWaveMenu").onclick = toggleAutoWave;
  document.getElementById("btnToggleDock").onclick = (e) => {
    document.body.classList.toggle("fullStage");
    const isFull = document.body.classList.contains("fullStage");
    e.currentTarget.classList.toggle("on", isFull);
    if (isFull && state.drawerMode === "overview") { state.drawerMode = "none"; drawer.classList.add("hidden"); }
    resizeCanvas(true);
  };
  document.getElementById("btnMenu").onclick = (e) => {
    e.stopPropagation();
    if (bondPopover) bondPopover.classList.add("hidden");
    if (menuPopover) menuPopover.classList.toggle("hidden");
    renderBondBar();
  };
  document.getElementById("btnPause").onclick = (e) => {
    state.paused = !state.paused;
    e.currentTarget.textContent = state.paused ? "▶ 繼續" : "⏸ 暫停";
    e.currentTarget.classList.toggle("on", state.paused);
  };
  document.getElementById("btnDps").onclick = () => {
    closePopovers();
    if (state.drawerMode === "dps") closeDrawer();
    else openDpsDrawer();
  };
  document.getElementById("mightPill").onclick = () => {
    const unlocked = getUnlockedHeroSlots(), dep = state.towers.filter(t => !t.isSoldier).length;
    const nxt = getNextHeroMightThreshold();
    showToast(unlocked > dep ? `👑 可點任意空座迎請犬武將（${dep}/${unlocked}）！` : (nxt ? `👑 軍威 ${state.might}/${nxt}，擊殺敵軍或出兵可累積！` : "👑 六大犬武將名額已全解鎖！"));
  };
  document.getElementById("econPill").onclick = (ev) => {
    ev.stopPropagation();
    const { gain, cap } = calcInterestPreview();
    showUiQuickTip(ev.currentTarget, "🔥 連勝與利息", `本波結束可領利息 +💰${gain}（目前上限 ${cap}），沒漏怪可繼續疊高連勝！`);
  };
  document.querySelectorAll("[data-hudtip]").forEach(el => {
    el.onclick = (ev) => {
      ev.stopPropagation();
      unlockAudio();
      showTermTipByKey(el, el.dataset.hudtip);
    };
  });
  const _uiTipEl = document.getElementById("uiQuickTip");
  if (_uiTipEl) _uiTipEl.onclick = (ev) => { ev.stopPropagation(); hideUiQuickTip(); };
  document.addEventListener("pointerdown", (ev) => {
    const tip = document.getElementById("uiQuickTip");
    if (!tip || tip.classList.contains("hidden")) return;
    if (tip.contains(ev.target)) return;
    if (ev.target && ev.target.closest && (ev.target.closest("[data-tip]") || ev.target.closest("[data-hudtip]") || ev.target.closest("#weatherPill") || ev.target.closest("#econPill") || ev.target.closest("#btnCallMonarchB"))) return;
    hideUiQuickTip();
  });
  document.getElementById("btnBondSummary").onclick = (e) => {
    e.stopPropagation();
    if (menuPopover) menuPopover.classList.add("hidden");
    if (bondPopover) bondPopover.classList.toggle("hidden");
    renderBondBar();
  };
  document.getElementById("btnWarnSummary").onclick = () => { closePopovers(); state.manualTab = "enemies"; openCodexModal(); };

  function cycleAutoUltMode() {
    state.autoUltMode = state.autoUltMode === "auto" ? "off" : "auto";
    const setBtn = document.getElementById("btnAutoUlt");
    if (setBtn) {
      setBtn.textContent = state.autoUltMode === "auto" ? "⚡ 自動無雙" : "✋ 手動無雙";
      setBtn.classList.toggle("on", state.autoUltMode === "auto");
    }
    showToast(state.autoUltMode === "auto" ? "⚡ 無雙模式：滿怒自動施放（依所選清兵／打王技）" : "✋ 無雙模式：手動點擊施放");
    if (state.drawerMode === "pad") renderDrawer();
  }
  document.getElementById("btnAutoUlt").onclick = cycleAutoUltMode;
  document.getElementById("btnCutIn").onclick = (e) => {
    state.showCutIn = !state.showCutIn;
    if (!state.showCutIn) state.cutIn = null;
    e.currentTarget.textContent = state.showCutIn ? "🎬 奧義提示" : "🎬 提示：關";
    e.currentTarget.classList.toggle("on", state.showCutIn);
  };
  function toggleSfxEnabled() {
    state.soundEnabled = !state.soundEnabled;
    saveAudioPrefs();
    syncAudioButtonsUI();
    if (state.soundEnabled) { unlockAudio(); playSfx("coin"); }
  }
  function toggleBgmEnabled() {
    state.bgmEnabled = !state.bgmEnabled;
    saveAudioPrefs();
    syncAudioButtonsUI();
    if (state.bgmEnabled) {
      unlockAudio();
    } else {
      stopCustomMp3Bgm(false);
    }
  }
  document.getElementById("btnSound").onclick = toggleSfxEnabled;
  const _btnBgm = document.getElementById("btnBgm");
  if (_btnBgm) _btnBgm.onclick = toggleBgmEnabled;
  const _btnTitleBgm = document.getElementById("btnTitleBgm");
  if (_btnTitleBgm) _btnTitleBgm.onclick = (ev) => { ev.stopPropagation(); toggleBgmEnabled(); };
  const _btnTitleSfx = document.getElementById("btnTitleSfx");
  if (_btnTitleSfx) _btnTitleSfx.onclick = (ev) => { ev.stopPropagation(); toggleSfxEnabled(); };
  const _btnTitleVol = document.getElementById("btnTitleVol");
  const _titleVolPop = document.getElementById("titleVolPop");
  if (_btnTitleVol && _titleVolPop) {
    _btnTitleVol.onclick = (ev) => {
      ev.stopPropagation();
      unlockAudio();
      _titleVolPop.classList.toggle("hidden");
    };
    _titleVolPop.onclick = (ev) => ev.stopPropagation();
    document.addEventListener("pointerdown", (ev) => {
      if (!_titleVolPop.classList.contains("hidden") && !_titleVolPop.contains(ev.target) && ev.target !== _btnTitleVol) {
        _titleVolPop.classList.add("hidden");
      }
    });
  }
  function setBgmVolumePct(pct) {
    const v = Math.max(0, Math.min(1, Number(pct) / 100));
    state.bgmVol = v;
    if (v <= 0.005) state.bgmEnabled = false;
    else if (!state.bgmEnabled) { state.bgmEnabled = true; unlockAudio(); }
    saveAudioPrefs();
    syncAudioButtonsUI();
  }
  function setSfxVolumePct(pct, previewPing) {
    const v = Math.max(0, Math.min(1, Number(pct) / 100));
    state.sfxVol = v;
    if (v <= 0.005) state.soundEnabled = false;
    else if (!state.soundEnabled) state.soundEnabled = true;
    saveAudioPrefs();
    syncAudioButtonsUI();
    if (previewPing && v > 0.01) { unlockAudio(); playSfx("coin"); }
  }
  for (const id of ["rngBgmVol", "rngTitleBgmVol"]) {
    const el = document.getElementById(id);
    if (el) el.oninput = (ev) => setBgmVolumePct(ev.target.value);
  }
  for (const id of ["rngSfxVol", "rngTitleSfxVol"]) {
    const el = document.getElementById(id);
    if (el) {
      el.oninput = (ev) => setSfxVolumePct(ev.target.value, false);
      el.onchange = (ev) => setSfxVolumePct(ev.target.value, true);
    }
  }

  // 首次任意點擊／觸控／按鍵立即解鎖音訊並平滑淡入首頁音樂
  function handleAudioUnlockGesture() {
    if (!audioUnlocked && !isAppBackgrounded && !document.hidden) unlockAudio();
  }
  window.addEventListener("pointerdown", handleAudioUnlockGesture, { capture: true, passive: true });
  window.addEventListener("touchstart", handleAudioUnlockGesture, { capture: true, passive: true });
  window.addEventListener("click", handleAudioUnlockGesture, { capture: true, passive: true });
  window.addEventListener("keydown", handleAudioUnlockGesture, { capture: true, passive: true });
  document.getElementById("btnFps").onclick = (e) => {
    state.fps30 = !state.fps30;
    e.currentTarget.textContent = state.fps30 ? "🔋 30FPS" : "🔋 60FPS";
    e.currentTarget.classList.toggle("on", state.fps30);
    resizeCanvas(false);
  };
  document.getElementById("btnCheckUpdate").onclick = () => {
    closePopovers(); autoSave(true);
    showToast("🔄 正在清除舊快取並抓取最新版…");
    setTimeout(() => { if (typeof window.TD_FORCE_UPDATE === "function") window.TD_FORCE_UPDATE(false); else location.reload(); }, 350);
  };
  document.getElementById("btnBackTitle").onclick = openTitleScreen;
  document.getElementById("btnUltAll").onclick = () => {
    const comboReady = findReadyBondCombo();
    if (comboReady) { triggerBondComboUlt(comboReady); return; }
    const ready = state.towers.filter(t => !t.isSoldier && !(t.respawnTimer > 0) && canHeroUseUltA(t) && (t.rage || 0) >= 100 && !t.ultDash);
    if (!ready.length || !state.enemies.length) return;
    let cnt = 0;
    for (const t of ready) if (castUltimate(t)) cnt++;
    if (cnt > 1) { triggerScreenFeedback(4.8, 0.03); showToast(`🔥 全軍 ${cnt} 將同時衝入敵陣放無雙！`); }
  };

  // 主畫面陣營與模式按鈕
  document.getElementById("btnFacShu").onclick = () => setFaction("shu");
  document.getElementById("btnFacWei").onclick = () => setFaction("wei");
  document.getElementById("btnFacWu").onclick = () => setFaction("wu");
  const rWarnBtn = document.getElementById("btnRivalWarn");
  if (rWarnBtn) rWarnBtn.onclick = () => {
    if (!state.upcomingRival) return;
    const rv = RIVALS[state.upcomingRival.id];
    if (rv) showToast(`⚔️ ${rv.name}：${state.upcomingRival.reason}｜擊退掉【${rv.trophy.icon}${rv.trophy.name}】`, "cardDrop");
  };
  document.getElementById("btnModeA").onclick = () => setGameMode("A");
  document.getElementById("btnModeB").onclick = () => setGameMode("B");
  document.getElementById("btnTitleLord").onclick = () => { unlockAudio(); openLordManagerModal(false); };
  const _bLordMgr = document.getElementById("btnTitleLordMgr"); if (_bLordMgr) _bLordMgr.onclick = () => { unlockAudio(); openLordManagerModal(false); };
  document.getElementById("btnTitleBarracks").onclick = () => { unlockAudio(); openBarracksModal(); };
  document.getElementById("btnTitleStages").onclick = () => { unlockAudio(); openStageModal(); };
  let _verTaps = 0, _verTapTimer = null;
  const _updPill = document.getElementById("titleUpdatePill");
  if (_updPill) {
    _updPill.onclick = () => {
      unlockAudio();
      _verTaps++;
      clearTimeout(_verTapTimer);
      if (_verTaps >= 5) {
        _verTaps = 0;
        const pw = prompt("請輸入開發者密碼：");
        if (pw === DEV_PW) openDevConsoleModal();
        else if (pw !== null) showToast("密碼錯誤");
        return;
      }
      _verTapTimer = setTimeout(() => {
        _verTaps = 0;
        if (typeof window.TD_FORCE_UPDATE === "function") window.TD_FORCE_UPDATE(false);
      }, 420);
    };
  }
  document.getElementById("btnTitleLb").onclick = () => { unlockAudio(); openLeaderboardModal(); };
  document.getElementById("btnTitleCodex").onclick = () => { unlockAudio(); openCodexModal(); };
  document.getElementById("btnTitlePlay").onclick = () => {
    if (!activeLordName) { openLordManagerModal(true); return; }
    // 🎯 v10.1.1 選完關卡按「開始征戰」才詢問要繼續上一局還是重新開始！
    if (hasResumableRun(state.gameMode, state.faction, null)) {
      openResumeOrRestartModal(state.gameMode, state.faction, state.stageId);
    } else {
      startStage(state.stageId, false, state.gameMode, state.faction);
      dismissTitleScreen();
    }
  };
  const _bTitleSt = document.getElementById("btnTitleSkillTree");
  if (_bTitleSt) {
    _bTitleSt.onclick = () => {
      unlockAudio();
      state.barracksTab = "tech";
      openBarracksModal();
    };
  }

  document.getElementById("btnZoomCycle").onclick = () => {
    const next = cam.zoom < 1.25 ? 1.45 : cam.zoom < 1.75 ? 1.9 : 1.0;
    if (next === 1.0) resizeCanvas(true);
    else zoomAtScreenPoint(cam.viewW / 2, cam.viewH / 2, next);
  };
  document.getElementById("btnCamReset").onclick = () => { closePopovers(); resizeCanvas(true); };

  document.getElementById("btnDrum").onclick = triggerDrum;
  document.getElementById("btnFeast").onclick = triggerFeast;
  document.getElementById("btnNextWave").onclick = () => {
    if (state.phase === "prep") launchWave(false);
    else if (state.gameMode === "B") triggerGuardOrderB();
    else if (calcEarlyBonus() > 0) launchWave(true);
  };

  document.getElementById("btnCloseDrawer").onclick = () => closeDrawer();
  document.getElementById("drawerHandle").onclick = () => closeDrawer();

  function cyclePad(dir) {
    const n = state.activePads.length;
    openPadDrawer(state.selectedPadId === null ? 0 : (state.selectedPadId + dir + n) % n);
  }
  document.getElementById("btnPrevPad").onclick = () => cyclePad(-1);
  document.getElementById("btnNextPad").onclick = () => cyclePad(1);

  window.addEventListener("keydown", (e) => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (e.key === "Escape") { cancelActionModes(); closePopovers(); closeDrawer(); if (state.modalLockedChoice) { setModalChoiceLock(false); modalOverlay.classList.add("hidden"); showToast("🎁 獎勵已暫存於左下角「🎁 待選獎勵」！"); updateHud(); return; } if (activeLordName) modalOverlay.classList.add("hidden"); return; }
    if (state.inTitle || !modalOverlay.classList.contains("hidden")) return;
    if (e.key === "q" || e.key === "Q") cyclePad(-1);
    else if (e.key === "e" || e.key === "E") cyclePad(1);
    else if (e.key === "1") triggerLeftTacticBtn();
    else if (e.key === "2") triggerRightTacticBtn();
    else if (e.key === "3") { const bw = document.getElementById("btnNextWave"); if (bw && !bw.disabled) bw.click(); }
    else if (e.key === " ") {
      e.preventDefault();
      if (state.phase === "prep") launchWave(false);
      else {
        state.paused = !state.paused;
        const bp = document.getElementById("btnPause");
        if (bp) bp.textContent = state.paused ? "▶ 繼續" : "⏸ 暫停";
        showToast(state.paused ? "⏸ 已暫停（按空白鍵繼續）" : "▶ 繼續戰鬥");
      }
    }
  });

  let resizeTimer = null, _lastViewportW = window.innerWidth;
  function scheduleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const curW = window.innerWidth;
      const foldedSwitched = Math.abs(curW - _lastViewportW) > 100;
      _lastViewportW = curW;
      resizeCanvas(foldedSwitched || cam.zoom <= 1.02);
    }, 90);
  }
  window.addEventListener("resize", scheduleResize);
  window.addEventListener("orientationchange", scheduleResize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleResize);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      autoSave(true);
      hardCutAllAudio();
    } else {
      resumeAudioOnForeground();
      if (!isWipingAll && Date.now() - lastCloudSyncTs > 30000) {
        syncCloudLeaderboard(false, false);
      }
    }
  });
  window.addEventListener("pagehide", () => { autoSave(true); hardCutAllAudio(); });
  window.addEventListener("beforeunload", () => { hardCutAllAudio(); });
  document.addEventListener("freeze", () => { hardCutAllAudio(); });
  window.addEventListener("blur", () => { hardCutAllAudio(); });
  window.addEventListener("focus", () => { resumeAudioOnForeground(); });
  window.addEventListener("pageshow", () => { resumeAudioOnForeground(); });

  let artRedrawTimer = null;
  function onArtLoaded() {
    clearTimeout(artRedrawTimer);
    artRedrawTimer = setTimeout(() => {
      if (state.gameMode === "B" && !state.inTitle) renderModeBBar(true);
      if (state.drawerMode !== "none") renderDrawer();
      if (!modalOverlay.classList.contains("hidden") && (modalTitle.textContent.includes("說明書") || modalTitle.textContent.includes("練武堂"))) {
        if (modalTitle.textContent.includes("練武堂")) openBarracksModal();
        else openCodexModal();
      }
    }, 60);
  }

  // 啟動載入主公與存檔
  loadLordsFromStorage();
  if (activeLordName && lordsMap[activeLordName]) {
    const l = lordsMap[activeLordName];
    state.gameMode = l.mode === "B" ? "B" : "A";
    state.faction = (l.faction && FACTIONS[l.faction]) ? l.faction : "shu";
    if (l.run && !isRunVersionValid(l.run)) {
      l.run = null;
      persistLordsLocal();
    }
    if (!(l.run && applySerializableRun(l.run))) {
      startStage("bamboo_zig", true, state.gameMode, state.faction);
    }
  } else {
    startStage("bamboo_zig", true, "A", "shu");
    openLordManagerModal(true);
  }
  loadAudioPrefs();
  syncAudioButtonsUI();
  tryBootAutoplayTitle();
  updateTitleScreenUI();
  ART.preloadStageCore(state.stage, onArtLoaded, null, state.waveIdx, state.faction);
  try {
    if (sessionStorage.getItem("dg_wiped_notice") === "1") {
      sessionStorage.removeItem("dg_wiped_notice");
      setTimeout(() => showToast("🧹 伺服器已重置，本機存檔與排行榜已同步清空！", "", true), 250);
    }
  } catch (e) {}
  syncCloudLeaderboard(false, true);

  let lastTs = performance.now();
  let hudTick = 0;

  function frame(ts) {
    requestAnimationFrame(frame);
    if (state._simHeadless) { lastTs = ts; return; }
    const rawDt = (ts - lastTs) / 1000;
    if (state.fps30 && rawDt < 0.031) return;
    lastTs = ts;
    const dt = Math.min(0.05, rawDt);

    updateBgmCrossfade(dt);
    updateSimulation(dt);
    ART.render(ctx, state, cam, cam.viewW, cam.viewH);

    hudTick += dt;
    if (hudTick >= 0.2) {
      hudTick = 0;
      updateHud();
      if (state.gameMode === "B" && !state.inTitle) renderModeBBar();
      if (state.drawerMode === "dps") renderDpsPanel();
      else if (state.drawerMode === "overview" && Math.floor(state.time * 5) % 4 === 0) renderOverviewPanel();
      else if (state.drawerMode === "pad" && (state.selectedPadId !== null || state.selectedUnitId !== null)) {
        const t = state.gameMode === "B"
          ? state.towers.find(x => x.id === state.selectedUnitId)
          : state.towers.find(x => x.padId === state.selectedPadId);
        if (t && !t.isSoldier) {
          const rVal = Math.min(100, Math.round(t.rage || 0));
          const fill = drawerBody.querySelector(".ultBarFill");
          const btn = document.getElementById("btnCastUlt");
          const aim = document.getElementById("btnAimUlt");
          if (fill) { fill.style.width = rVal + "%"; fill.classList.toggle("ready", rVal >= 100); }
          if (btn) { btn.disabled = rVal < 100; btn.textContent = rVal >= 100 ? "🔥 衝陣!" : rVal + "%"; }
          if (aim) aim.disabled = rVal < 100;
        }
      }
    }
  }

  // 🧩 v10.0 獨立外圍模組橋接介面（供 meta.js 及未來 v10.1 遠征模組安全存取，零耦合！）
  window.TD_BRIDGE = {
    APP_VERSION,
    CLOUD_LB_URL,
    DEV_PW,
    STAGES,
    HEROES,
    EQUIPMENTS,
    getActiveLord,
    getActiveLordName: () => activeLordName,
    getLordsMap: () => lordsMap,
    ensureLordEquipData,
    persistLordsLocal,
    recalcBondsAndStats,
    updateHud,
    updateTitleScreenUI,
    showToast,
    playSfx,
    unlockAudio,
    closePopovers,
    setGameMode,
    openBarracksModal,
    openStageModal,
    isFactionUnlocked,
    getPlayableFactionHeroes,
    getHeroDisplaySprite,
    setBarracksTab: (tab) => { state.barracksTab = tab; },
    openModalCustom: (title, html, onBind) => {
      setModalChoiceLock(false);
      modalTitle.textContent = title;
      modalBody.innerHTML = html;
      if (typeof onBind === "function") onBind(modalBody);
      modalOverlay.classList.remove("hidden");
    },
    closeModal: () => {
      setModalChoiceLock(false);
      modalOverlay.classList.add("hidden");
    },
    applyRestoredLord: (nm, dataObj) => {
      const cleanName = String(nm || dataObj.name || "無名主公").trim().slice(0, 12);
      const merged = { ...makeFreshLord(cleanName), ...dataObj, name: cleanName, run: null };
      ensureLordEquipData(merged);
      lordsMap[cleanName] = merged;
      activeLordName = cleanName;
      persistLordsLocal();
      state.faction = (merged.faction && FACTIONS[merged.faction]) ? merged.faction : "shu";
      state.gameMode = merged.mode === "B" ? "B" : "A";
      startStage("bamboo_zig", true, state.gameMode, state.faction);
      updateTitleScreenUI();
      updateHud();
    },
    sim: {
      getState: () => state,
      MODE_B_DIFFS,
      BOUNTY_TARGETS,
      FACTIONS,
      SOLDIERS,
      ECON,
      RIVALS,
      HERO_ROLES,
      HERO_ARCHETYPES,
      getStage: (id) => DATA.getStage(id),
      getEnemyDef,
      getEquipDef,
      getModeBTieredDropPool,
      startStage,
      launchWave,
      updateSimulation,
      recalcBondsAndStats,
      syncHeroEscorts,
      createUnitInstance,
      tryUnlockPad,
      getHeroDeployCost,
      getHeroUpgradeCost,
      getHeroUpgradeOptions,
      applyHeroUpgradeChoice,
      getNextPadUnlockCost,
      getModeADeployedCount,
      getPlayableFactionHeroes,
      recruitSoldierB,
      upgradeSoldierClass,
      summonHeroB,
      upgradeHeroInstantB,
      summonMonarchSidelineB,
      getHeroSoulSummonCostB,
      getHeroSoulUpgradeCostB,
      triggerLeftTacticBtn,
      triggerRightTacticBtn,
      triggerGuardOrderB,
      triggerWarDrumB,
      castUltimate,
      spawnEnemy,
      damageEnemy,
      makeFreshLord,
      enterSandbox: () => {
        const snap = {
          lordsMap: JSON.parse(JSON.stringify(lordsMap)),
          activeLordName,
          stageId: state.stageId,
          gameMode: state.gameMode,
          faction: state.faction,
          inTitle: state.inTitle
        };
        state._simHeadless = true;
        state.inTitle = false;
        state.paused = false;
        return snap;
      },
      setSandboxLord: (lordObj) => {
        const nm = "__autotest__";
        lordObj.name = nm;
        ensureLordEquipData(lordObj);
        lordsMap[nm] = lordObj;
        activeLordName = nm;
      },
      exitSandbox: (snap) => {
        delete lordsMap["__autotest__"];
        if (snap) {
          Object.keys(lordsMap).forEach(k => delete lordsMap[k]);
          Object.assign(lordsMap, snap.lordsMap || {});
          activeLordName = snap.activeLordName || "";
          state.gameMode = snap.gameMode || "A";
          state.faction = snap.faction || "shu";
          // 保持 _simHeadless=true 跑完還原 startStage，避免把正在看報表的 modalOverlay 關閉！
          state._simHeadless = true;
          startStage(snap.stageId || "bamboo_zig", true, state.gameMode, state.faction);
          state.inTitle = !!snap.inTitle;
          if (state.inTitle) titleScreen.classList.remove("hidden");
        }
        state._simHeadless = false;
        recalcBondsAndStats();
        resizeCanvas(true);
        updateHud();
        updateTitleScreenUI();
      }
    }
  };
  if (window.TD_META && typeof window.TD_META.init === "function") window.TD_META.init();
  window.addEventListener("DOMContentLoaded", () => {
    if (window.TD_META && typeof window.TD_META.init === "function") window.TD_META.init();
  });

  ART.render(ctx, state, cam, cam.viewW, cam.viewH);
  requestAnimationFrame(frame);
})();
