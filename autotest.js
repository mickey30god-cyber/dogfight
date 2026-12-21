/* =========================================================
   犬國無雙 v10.4.4 — 獨立自動戰鬥回歸測試引擎 autotest.js
   ・方案 A：開發者後台一鍵啟動，於沙盒中 500x 速實跑真實 game.js 引擎（零存檔污染）
   ・方案 B 對接：直接暴露 window.TD_AUTOTEST.runHeadlessForCI(mode) 供 GitHub Actions Playwright 呼叫！
   ========================================================= */
window.TD_AUTOTEST = (function () {
  let running = false;
  let abortRequested = false;
  let lastReport = null;

  function S() { return (window.TD_BRIDGE && window.TD_BRIDGE.sim) || null; }

  // 依據「第一章初始資源可過(容許漏怪) → 後續依序投入獲得資源＋B模式對應裝備」建立標準測試主公
  function buildProgressionLord(tierKey, faction) {
    const sim = S();
    const l = sim.makeFreshLord("__autotest__");
    l.faction = faction || "shu";
    l.clearedFactions = ["shu", "wei", "wu"];
    l.oldTechMigrated = true; l.heroTreeMigrated = true; l.heroTreeSpMigrated = true; l.heroTrees = {};
    const fHeroes = (sim.FACTIONS[l.faction] && sim.FACTIONS[l.faction].heroes) || [];
    const setMetaAll = (lv) => { fHeroes.forEach(hid => { l.heroMetaLv[hid] = lv; }); };
    const giveAndEquip = (itemsByHero) => {
      l.bag = [];
      Object.entries(itemsByHero).forEach(([hid, slots]) => {
        if (!l.equip[hid]) l.equip[hid] = { weapon: null, mount: null, book: null };
        for (const [sl, spec] of Object.entries(slots)) {
          if (!spec) continue;
          const [eid, star] = Array.isArray(spec) ? spec : [spec, 1];
          if (!l.bag.some(b => b.id === eid)) l.bag.push({ id: eid, star: star || 1, affixes: [] });
          l.equip[hid][sl] = eid;
        }
      });
    };

    const sigMap = {
      shu: ["eq_w_dragonwave", "eq_w_zhaoyun", "eq_w_machao", "eq_w_pierce", "eq_w_feather", "eq_w_serpent"],
      wei: ["eq_w_dianwei", "eq_w_zhangliao", "eq_w_xiahoudun", "eq_w_simayi", "eq_w_frost", "eq_w_xuchu"],
      wu:  ["eq_w_ganning", "eq_w_taishici", "eq_w_lumeng", "eq_w_firefan", "eq_w_ssx", "eq_w_luxun"]
    }[l.faction] || [];

    if (tierKey === "starter") {
      // 白手起家初始資源（Lv.1 + 系統起手 5 件裝，0 天賦）
      setMetaAll(1);
      l.skillTree = {};
      giveAndEquip({
        [fHeroes[1]]: { weapon: ["eq_w_shred", 1], mount: ["eq_m_warhorse", 1] },
        [fHeroes[3]]: { weapon: ["eq_w_bow_std", 1], book: ["eq_b_jinfan", 1] },
        [fHeroes[5]]: { weapon: ["eq_w_fan_std", 1] }
      });
    } else if (tierKey === "post_a1") {
      // 過 A1 後：拿首通肉＋征途把主力升到 Lv.3、起手裝精煉 ★2、點開罐聲 Lv.1
      setMetaAll(3);
      l.heroTrees = {}; fHeroes.forEach(hid => { l.heroTrees[hid] = { root: 1 }; });
      giveAndEquip({
        [fHeroes[1]]: { weapon: ["eq_w_shred", 2], mount: ["eq_m_warhorse", 2], book: ["eq_b_jinfan", 1] },
        [fHeroes[2]]: { weapon: ["eq_w_blood", 1], mount: ["eq_m_ironhorse", 1] },
        [fHeroes[3]]: { weapon: ["eq_w_bow_std", 2] },
        [fHeroes[5]]: { weapon: ["eq_w_fan_std", 2] }
      });
    } else if (tierKey === "post_b_norm") {
      // 刷 3~4 場 B 普通後（用於推 A2~A3）：Lv.5~6 ＋ 藍/紫裝 ★2 ＋ 天賦 6 點
      setMetaAll(6);
      l.heroTrees = {}; fHeroes.forEach(hid => { l.heroTrees[hid] = { root: 1, l1: 2 }; });
      giveAndEquip({
        [fHeroes[0]]: { weapon: ["eq_w_jade", 2], book: ["eq_b_taiping", 2] },
        [fHeroes[1]]: { weapon: ["eq_w_blood", 2], mount: ["eq_m_dilu", 2], book: ["eq_b_mengde", 2] },
        [fHeroes[3]]: { weapon: ["eq_w_shred", 2], mount: ["eq_m_jueying", 2], book: ["eq_b_jinfan", 2] },
        [fHeroes[4]]: { weapon: ["eq_w_bow_std", 2], mount: ["eq_m_zhuafeng", 2] },
        [fHeroes[5]]: { weapon: ["eq_w_fan_std", 2], book: ["eq_b_firebook", 2] }
      });
    } else if (tierKey === "post_a3_for_elite") {
      // 過 A3 準備打 B 菁英／A4：Lv.9 ＋ 滿紫裝 ★2 ＋ 1 把專武 ＋ 天賦 12 點
      setMetaAll(9);
      l.heroTrees = {}; fHeroes.forEach(hid => { l.heroTrees[hid] = { root: 1, l1: 2, l2: 1 }; });
      giveAndEquip({
        [fHeroes[0]]: { weapon: ["eq_w_jade", 2], book: ["eq_b_taiping", 2] },
        [fHeroes[1]]: { weapon: [sigMap[0] || "eq_w_blood", 2], mount: ["eq_m_dilu", 2], book: ["eq_b_mengde", 2] },
        [fHeroes[3]]: { weapon: [sigMap[1] || "eq_w_shred", 2], mount: ["eq_m_jueying", 2], book: ["eq_b_shadow", 2] },
        [fHeroes[4]]: { weapon: ["eq_w_blood", 2], mount: ["eq_m_ironhorse", 2] },
        [fHeroes[5]]: { weapon: ["eq_w_fan_std", 2], book: ["eq_b_firebook", 2] }
      });
    } else if (tierKey === "post_b_elite") {
      // 刷完 B 菁英（推 A5 與挑戰 B 修羅）：Lv.14 ＋ 4 把傳說專武 ★3 ＋ 天賦 22 點（解鎖頂點！）
      setMetaAll(14);
      l.heroTrees = {};
      fHeroes.forEach(hid => { l.heroTrees[hid] = { root: 2, l1: 2, l2: 1, apex: 1 }; });
      giveAndEquip({
        [fHeroes[0]]: { weapon: ["eq_w_jade", 3], book: ["eq_b_taiping", 3] },
        [fHeroes[1]]: { weapon: [sigMap[0] || "eq_w_dragonwave", 3], mount: ["eq_m_chitu", 2], book: ["eq_b_sunzi", 2] },
        [fHeroes[2]]: { weapon: [sigMap[5] || "eq_w_serpent", 2], mount: ["eq_m_ironhorse", 3] },
        [fHeroes[3]]: { weapon: [sigMap[1] || "eq_w_zhaoyun", 3], mount: ["eq_m_jueying", 3], book: ["eq_b_mengde", 3] },
        [fHeroes[4]]: { weapon: [sigMap[2] || "eq_w_machao", 3], mount: ["eq_m_dilu", 3], book: ["eq_b_shadow", 3] },
        [fHeroes[5]]: { weapon: [sigMap[3] || "eq_w_pierce", 3], book: ["eq_b_firebook", 3] },
        [fHeroes[6]]: { weapon: [sigMap[4] || "eq_w_feather", 3], book: ["eq_b_bagua", 2] }
      });
    }
    return l;
  }

  // =========================================================
  // 1) 四大關鍵機制硬性回歸斷言（防改 A 壞 B！）
  // =========================================================
  function runMechanismChecks() {
    const sim = S();
    const out = [];

    // 斷言 1：關羽(AOE)打藍盾刮痧 vs 趙雲(Shred)高倍碎盾
    try {
      const l = sim.makeFreshLord("__autotest__");
      l.equip = {}; l.bag = []; l.heroTrees = {}; l.heroTreeMigrated = true;
      sim.setSandboxLord(l);
      sim.startStage("bamboo_zig", true, "A", "shu");
      const st = sim.getState();
      const gy = sim.createUnitInstance(st.activePads[0], "guanyu");
      const zy = sim.createUnitInstance(st.activePads[1], "zhaoyun");
      st.towers.push(gy, zy);
      sim.recalcBondsAndStats();

      const t1 = sim.spawnEnemy("turtle", {}); t1.spawnInvuln = 0; t1.maxShield = 10000; t1.shield = 10000;
      sim.damageEnemy(t1, 100, "phys", gy, true, { noCombo: true });
      const gyShred = 10000 - t1.shield;

      const t2 = sim.spawnEnemy("turtle", {}); t2.spawnInvuln = 0; t2.maxShield = 10000; t2.shield = 10000;
      sim.damageEnemy(t2, 100, "phys", zy, true, { noCombo: true });
      const zyShred = 10000 - t2.shield;

      const ratio = zyShred / Math.max(1, gyShred);
      const pass = (gyShred <= 35 && zyShred >= 130 && ratio >= 4.0);
      out.push({
        id: "mech_shield_role",
        name: "💎 機制：關羽暴擊打藍盾刮痧 vs 趙雲碎盾",
        status: pass ? "PASS" : "FAIL",
        detail: `關羽暴擊碎盾 ${gyShred.toFixed(0)} vs 趙雲 ${zyShred.toFixed(0)}（倍率 ${ratio.toFixed(1)}x，要求 ≥4.0x）`
      });
    } catch (err) {
      out.push({ id: "mech_shield_role", name: "💎 機制：碎盾分工", status: "FAIL", detail: String(err) });
    }

    // 斷言 2：盾兵擋小兵、不擋大魔王
    try {
      const l = buildProgressionLord("starter", "shu");
      sim.setSandboxLord(l);
      sim.startStage("bamboo_zig", true, "A", "shu");
      const st = sim.getState();
      st.phase = "battle";
      const lb = sim.createUnitInstance(st.activePads[4], "liubei");
      lb.merit = 9999; lb.meritRank = 5; // 滿階武聖親衛免疫遇王驚慌，精準檢驗擋小兵不擋王！
      st.towers.push(lb);
      sim.recalcBondsAndStats();
      sim.syncHeroEscorts(lb);
      const escort = st.towers.find(u => u.isEscort && u.heroId === "soldier_shield");
      let bossBlocked = false, mobBlocked = false;
      if (escort) {
        for (let k = 0; k < 25; k++) sim.updateSimulation(0.08); // 讓重盾親衛站定位於路中央
        const boss = sim.spawnEnemy("boss_bear", {}); boss.spawnInvuln = 0; boss.x = escort.x; boss.y = escort.y;
        const rat = sim.spawnEnemy("rat", {}); rat.spawnInvuln = 0; rat.x = escort.x; rat.y = escort.y;
        sim.updateSimulation(0.05);
        bossBlocked = !!boss.blockedById;
        mobBlocked = !!rat.blockedById;
      }
      const pass = !!escort && !bossBlocked && mobBlocked;
      out.push({
        id: "mech_shield_no_boss",
        name: "🛡️ 機制：重盾親衛擋小兵、絕不擋魔王",
        status: pass ? "PASS" : "FAIL",
        detail: `主公帶親衛=${!!escort} · 擋老鼠=${mobBlocked} · 擋黑熊王=${bossBlocked}（應為 false）`
      });
    } catch (err) {
      out.push({ id: "mech_shield_no_boss", name: "🛡️ 機制：盾兵不擋王", status: "FAIL", detail: String(err) });
    }

    // 斷言 3：模式 B 分階掉寶純淨度與保底場數
    try {
      const diffs = sim.MODE_B_DIFFS;
      const bear = sim.BOUNTY_TARGETS.find(b => b.id === "boss_bear");
      const tiger = sim.BOUNTY_TARGETS.find(b => b.id === "boss_tiger");
      const normPool = sim.getModeBTieredDropPool("normal", tiger);
      const elitePool = sim.getModeBTieredDropPool("elite", tiger);
      const asuraPool = sim.getModeBTieredDropPool("asura", bear);

      const normHasLeg = normPool.some(id => (sim.getEquipDef(id) || {}).rarity === "legend");
      const eliteHasLow = elitePool.some(id => ["common", "rare"].includes((sim.getEquipDef(id) || {}).rarity));
      const asuraAllLeg = asuraPool.length > 0 && asuraPool.every(id => (sim.getEquipDef(id) || {}).rarity === "legend");
      const pityOk = diffs.normal.pityMax <= 4 && diffs.elite.pityMax <= 4 && diffs.asura.pityMax <= 4;
      const pass = !normHasLeg && !eliteHasLow && asuraAllLeg && pityOk;
      out.push({
        id: "mech_tiered_drops",
        name: "🎁 機制：模式 B 不浮誇分階掉寶＆刷幾場保底",
        status: pass ? "PASS" : "FAIL",
        detail: `普通含傳說=${normHasLeg}(應false) · 菁英含白藍=${eliteHasLow}(應false) · 修羅純傳說=${asuraAllLeg} · 保底 ${diffs.normal.pityMax}/${diffs.elite.pityMax}/${diffs.asura.pityMax}場`
      });
    } catch (err) {
      out.push({ id: "mech_tiered_drops", name: "🎁 機制：分階掉寶", status: "FAIL", detail: String(err) });
    }

    // 斷言 4：23將專屬三國天賦樹・升級贈點＆單路線互斥鎖定驗證
    try {
      const stMod = window.TD_SKILLTREE;
      const heroCnt = stMod ? Object.keys(stMod.HERO_TREE_DEFS || {}).length : 0;
      const l = sim.makeFreshLord("__autotest__");
      l.heroTreeSpMigrated = true; l.heroTrees = {}; l.heroMetaLv.guanyu = 15; // 應贈 7 SP
      const sp15 = stMod ? stMod.getEarnedSpForHero(l, "guanyu") : 0;
      const r1 = stMod ? stMod.investPoint(l, "guanyu", "root") : { ok: false };
      const rL = stMod ? stMod.investPoint(l, "guanyu", "l1") : { ok: false };
      const rR = stMod ? stMod.investPoint(l, "guanyu", "r1") : { ok: true }; // 必須被互斥鎖擋下！
      const hbGy = stMod ? stMod.computeHeroBonuses(l, "guanyu") : null;
      const pass = heroCnt === 23 && sp15 === 7 && r1.ok && rL.ok && !rR.ok && hbGy && hbGy.dmgAdd > 0;
      out.push({
        id: "mech_skilltree",
        name: "🌳 機制：23將天賦樹・升級送點＆單路線互斥鎖定",
        status: pass ? "PASS" : "FAIL",
        detail: stMod ? `涵蓋=${heroCnt}/23將 · Lv.15得${sp15}點 · 選左後鎖右=${!rR.ok}(應true) · 關羽攻+${Math.round(hbGy.dmgAdd*100)}%` : "TD_SKILLTREE 未載入"
      });
    } catch (err) {
      out.push({ id: "mech_skilltree", name: "🌳 機制：天賦樹", status: "FAIL", detail: String(err) });
    }

    return out;
  }

  // =========================================================
  // 2) 模式 A 高速實戰 Bot（依真實經濟佈陣、擴編、升級二選一、開波、測前後排佔比！）
  // =========================================================
  async function simulateModeABattle(stageId, faction, tierKey, expectRule, extraOpts) {
    extraOpts = extraOpts || {};
    const sim = S();
    const l = buildProgressionLord(tierKey, faction);
    if (extraOpts.zeroTree) l.heroTrees = {};
    sim.setSandboxLord(l);
    sim.startStage(stageId, true, "A", faction);
    const st = sim.getState();
    st.autoUltMode = "auto";
    st._simWin = false;

    // 按各國戰術順序派將：清海 → 碎盾 → 破甲 → 控場/法師 → 遠程收尾 → 主公(站中排吃滿光環!)
    const facOrder = {
      shu: ["guanyu", "zhaoyun", "machao", "zhangfei", "huangzhong", "liubei", "zhuge"],
      wei: ["dianwei", "zhangliao", "xiahoudun", "xuchu", "simayi", "caocao", "guojia"],
      wu:  ["ganning", "taishici", "lumeng", "zhouyu", "sunshangxiang", "sunquan", "luxun"]
    }[faction] || sim.getPlayableFactionHeroes(faction).map(h => h.id);

    // 貼近真人佈陣：近戰主C站前中、遠程長手站後排收尾、主公站中排中央覆蓋三排光環！
    const isDualPath = !!(st.stage.paths && st.stage.paths.length > 1);
    const padOrder = isDualPath ? [0, 2, 3, 5, 6, 4, 8, 1, 7] : [0, 3, 1, 6, 7, 4, 8, 2, 5];

    let nanCount = 0;
    let errMsg = "";
    const stepDt = 0.08;
    const maxWaves = st.stage.waves.length;

    const botManageEconomy = () => {
      const deployedIds = new Set(st.towers.filter(t => !t.isSoldier).map(t => t.heroId));
      const curDep = sim.getModeADeployedCount();
      const curCap = Math.max(sim.ECON.initModeASlots || 3, st.modeASlots || 3);

      // 1) 還有空位優先留錢派齊新將（不先亂花掉）
      if (curDep < curCap) {
        const nextHid = facOrder.find(id => !deployedIds.has(id));
        const freePadId = padOrder.find(pid => st.activePads[pid] && !st.towers.some(t => !t.isSoldier && t.padId === pid));
        if (nextHid && freePadId !== undefined) {
          const cost = sim.getHeroDeployCost(nextHid);
          if (st.gold >= cost) {
            st.gold -= cost;
            const inst = sim.createUnitInstance(st.activePads[freePadId], nextHid);
            inst.spent = cost;
            st.towers.push(inst);
            sim.recalcBondsAndStats();
            sim.syncHeroEscorts(inst);
            return true;
          }
          return false; // 存錢等派這隻新將
        }
      }

      const heroes = st.towers.filter(t => !t.isSoldier);
      const maxHeroLv = heroes.reduce((m, h) => Math.max(m, h.level || 1), 1);

      // 2) 規劃擴編節奏：W2→4將、W4→5將、W6→6將、W10→7將（存錢擴編，不被 $90 小升級搶花光！）
      const expandWaveNeed = curCap === 3 ? 1 : (curCap === 4 ? 3 : (curCap === 5 ? 5 : 9));
      const needCoreLv = curCap >= 6 ? 3 : 1;
      const wantExpand = curCap < 7 && st.waveIdx >= expandWaveNeed && maxHeroLv >= needCoreLv;
      if (wantExpand) {
        const expCost = sim.getNextPadUnlockCost();
        if (st.gold >= expCost) {
          if (sim.tryUnlockPad(-1)) return true;
        }
        return false; // 專心存錢擴編，避免卡死 5 將！
      }

      // 3) 集中養核：優先把前 2 位核心主C衝上 Lv.5 開無雙，再補升其他武將！
      const upgradable = heroes
        .filter(h => h.level < (sim.ECON.maxLevel || 5))
        .sort((a, b) => {
          const ia = facOrder.indexOf(a.heroId);
          const ib = facOrder.indexOf(b.heroId);
          const aCore = ia >= 0 && ia <= 2 ? 0 : 1;
          const bCore = ib >= 0 && ib <= 2 ? 0 : 1;
          if (aCore !== bCore) return aCore - bCore;
          // 核心內部先把第一隻衝高解鎖無雙
          if (aCore === 0) return (b.level - a.level) || (ia - ib);
          return (a.level - b.level) || (ia - ib);
        });
      for (const u of upgradable) {
        const upCost = sim.getHeroUpgradeCost(u);
        if (st.gold >= upCost) {
          const pack = sim.getHeroUpgradeOptions(u);
          if (pack && pack.options && pack.options.length) {
            sim.applyHeroUpgradeChoice(u, pack.options[0].key);
            return true;
          }
        }
        break; // 存錢給第一順位核心升級
      }
      return false;
    };

    let timedOutA = false;
    const tBattleStart = performance.now();
    try {
      for (let guard = 0; guard < 26000 && st.phase !== "over"; guard++) {
        if (abortRequested) { errMsg = "已手動中止"; break; }
        if (guard > 0 && guard % 1200 === 0) {
          if (performance.now() - tBattleStart > 4500) { timedOutA = true; break; }
          await new Promise(r => setTimeout(r, 0));
        }
        if (guard === 25999) timedOutA = true;
        if (guard % 8 === 0) {
          let loops = 0;
          while (loops < 4 && botManageEconomy()) loops++;
        }
        if (st.phase === "prep") {
          sim.launchWave(false);
        }
        sim.updateSimulation(stepDt);
        if (guard % 60 === 0) {
          for (const e of st.enemies) if (isNaN(e.hp) || isNaN(e.x)) nanCount++;
          for (const t of st.towers) if (isNaN(t.effDmg) || isNaN(t.hp)) nanCount++;
        }
      }
    } catch (err) {
      errMsg = String(err);
    }

    const win = !!st._simWin;
    const waveReached = Math.min(maxWaves, (st.waveIdx || 0) + 1);
    const heroes = st.towers.filter(t => !t.isSoldier);
    let fDmg = 0, mDmg = 0, bDmg = 0;
    for (const h of heroes) {
      const p = st.activePads[h.padId];
      const d = h.totalDmg || 0;
      if (p && p.row === "front") fDmg += d;
      else if (p && p.row === "mid") mDmg += d;
      else bDmg += d;
    }
    const totD = Math.max(1, fDmg + mDmg + bDmg);
    const backPct = Math.round((bDmg / totD) * 100);
    const frontPct = Math.round((fDmg / totD) * 100);
    const midPct = Math.round((mDmg / totD) * 100);

    let status = "PASS";
    if (errMsg || nanCount > 0) status = "FAIL";
    else if (expectRule === "clear" && !win) status = "FAIL";
    else if (expectRule === "clear" && backPct < 4 && heroes.length >= 6) status = "WARN";

    const stObj = sim.getStage(stageId);
    const facNm = (sim.FACTIONS[faction] && sim.FACTIONS[faction].shortName) || faction;
    return {
      id: `A_${faction}_${stageId}`,
      name: `🗺️ A·${facNm}·${stObj.shortName} (${tierKey})`,
      status,
      win,
      waveReached,
      hp: st.hp,
      maxHp: st.maxHp,
      backPct,
      totalTeamDmg: Math.round(fDmg + mDmg + bDmg),
      detail: errMsg
        ? `❌ 報錯: ${errMsg}`
        : `${win ? "✅通關" : (timedOutA ? `⏱️超時W${waveReached}` : `❌止步W${waveReached}`)} · 血${st.hp}/${st.maxHp} · ${heroes.length}將(頂Lv.${heroes.reduce((m,h)=>Math.max(m,h.level||1),1)}) · 輸出前${frontPct}%/中${midPct}%/後${backPct}%${nanCount ? ` · NaN:${nanCount}` : ""}`
    };
  }

  // =========================================================
  // 3) 模式 B 高速實戰 Bot（自動招兵、召武將、兵法反制、鼓舞、開大！）
  // =========================================================
  async function simulateModeBBattle(diffId, bountyId, faction, tierKey, expectRule) {
    const sim = S();
    const l = buildProgressionLord(tierKey, faction);
    l.modeBDiff = diffId;
    l.bountyTargetId = bountyId;
    sim.setSandboxLord(l);
    sim.startStage("bamboo_zig", true, "B", faction);
    const st = sim.getState();
    st.autoUltMode = "auto";
    st._simWin = false;

    const facHeroes = ((sim.FACTIONS[faction] && sim.FACTIONS[faction].heroes) || []).filter(hid => !(window.TD_BRIDGE.HEROES[hid] && window.TD_BRIDGE.HEROES[hid].isSupport));
    let nanCount = 0;
    let errMsg = "";
    const stepDt = 0.08;

    try {
      // 開局先招 3 盾 2 槍 2 弓起手
      for (let i = 0; i < 3; i++) sim.recruitSoldierB("soldier_shield");
      for (let i = 0; i < 2; i++) sim.recruitSoldierB("soldier_spear");
      for (let i = 0; i < 2; i++) sim.recruitSoldierB("soldier_archer");
      sim.launchWave(false);

      const tBattleStartB = performance.now();
      for (let guard = 0; guard < 9000 && st.phase !== "over"; guard++) {
        if (abortRequested) { errMsg = "已手動中止"; break; }
        if (guard > 0 && guard % 1200 === 0) {
          if (performance.now() - tBattleStartB > 4500) break;
          await new Promise(r => setTimeout(r, 0));
        }
        if (guard % 8 === 0) {
          // 1) 主公督戰就緒就自動上陣
          if (sim.summonMonarchSidelineB) sim.summonMonarchSidelineB(true);

          // 2) 戰魂調度：先召出 4 名主力武將 → 再交替升 Lv.2~5 與補滿第 5~6 名武將！
          const combatHeroes = st.towers.filter(t => !t.isSoldier && !t.isSidelineMonarch && !(t.respawnTimer > 0));
          const aliveH = new Set(combatHeroes.map(t => t.heroId));
          const nextH = facHeroes.find(hid => !aliveH.has(hid));
          if (nextH && combatHeroes.length < 4 && st.might >= sim.getHeroSoulSummonCostB(nextH)) {
            sim.summonHeroB(nextH);
          } else {
            const lowH = combatHeroes.filter(h => (h.level || 1) < 5).sort((a, b) => (a.level || 1) - (b.level || 1))[0];
            if (lowH && sim.upgradeHeroInstantB && st.might >= sim.getHeroSoulUpgradeCostB(lowH)) {
              sim.upgradeHeroInstantB(lowH);
            } else if (nextH && st.might >= sim.getHeroSoulSummonCostB(nextH)) {
              sim.summonHeroB(nextH);
            }
          }

          // 3) 補三營犬兵 ＋ 有餘錢升兵種階級（T1→T5）＋ 擊鼓鼓舞
          const shCnt = st.towers.filter(t => t.isSoldier && t.heroId === "soldier_shield").length;
          const spCnt = st.towers.filter(t => t.isSoldier && t.heroId === "soldier_spear").length;
          const arCnt = st.towers.filter(t => t.isSoldier && t.heroId === "soldier_archer").length;
          if (shCnt < 5 && st.gold >= 26) sim.recruitSoldierB("soldier_shield");
          else if (spCnt < 4 && st.gold >= 30) sim.recruitSoldierB("soldier_spear");
          else if (arCnt < 4 && st.gold >= 32) sim.recruitSoldierB("soldier_archer");
          else {
            // 升級兵營階級（盾→槍→弓輪流升）
            let uppedSol = false;
            if (sim.upgradeSoldierClass) {
              const sOrder = ["soldier_shield", "soldier_spear", "soldier_archer"].sort((a, b) => (st.classTiers[a] || 1) - (st.classTiers[b] || 1));
              for (const sid of sOrder) {
                const sDef = sim.SOLDIERS[sid];
                const curLv = st.classTiers[sid] || 1;
                if (sDef && curLv < sDef.tiers.length && st.gold >= sDef.tiers[curLv].cost) {
                  if (sim.upgradeSoldierClass(sid)) { uppedSol = true; break; }
                }
              }
            }
            if (!uppedSol && st.gold >= 100 && (st.warDrumCdB || 0) <= 0) sim.triggerWarDrumB();
          }

          // 4) 虎符夠用時自動應對敵方兵法
          if ((st.tigerTokens || 0) >= 1.1) {
            const rec = st._recCounterTactic || "guard";
            if (rec === "guard" && (st.guardOrderCd || 0) <= 0) sim.triggerGuardOrderB();
            else if (rec === "charge" && (st.chargeOrderCd || 0) <= 0) sim.triggerLeftTacticBtn();
            else if (rec === "volley" && (st.volleyOrderCd || 0) <= 0) sim.triggerRightTacticBtn();
          }
        }
        sim.updateSimulation(stepDt);
        if (guard % 50 === 0) {
          for (const e of st.enemies) if (isNaN(e.hp)) nanCount++;
          for (const t of st.towers) if (isNaN(t.hp)) nanCount++;
        }
      }
    } catch (err) {
      errMsg = String(err);
    }

    const win = !!st._simWin;
    const sec = Math.round(st.arenaTime || 0);
    const stepNo = Math.min(7, (st.arenaStep || 0) + 1);
    const aliveU = st.towers.filter(t => !t.isSidelineMonarch && !(t.respawnTimer > 0)).length;
    const diffBadge = (sim.MODE_B_DIFFS[diffId] && sim.MODE_B_DIFFS[diffId].badge) || diffId;

    let status = "PASS";
    if (errMsg || nanCount > 0) status = "FAIL";
    else if (expectRule === "clear" && !win) status = "FAIL";
    else if (expectRule === "hard_rookie" && win) status = "WARN"; // 裸裝 Lv.1 贏了代表普通可能偏簡單！

    return {
      id: `B_${diffId}_${tierKey}`,
      name: `⚔️ B·${diffBadge} (${tierKey})`,
      status,
      win,
      sec,
      detail: errMsg
        ? `❌ 報錯: ${errMsg}`
        : `${win ? "✅討伐成功" : (aliveU > 0 ? `⏱️超時未斬王(階${stepNo}/7)` : `❌團滅(階${stepNo}/7)`)} · ${sec}s · 存活${aliveU}員${expectRule === "hard_rookie" ? (win ? "（⚠️新手過易）" : "（符合：須先過A1養將）") : ""}`
    };
  }

  // =========================================================
  // 4) 執行總入口（支援 UI 非同步不卡頓 ＋ 方案 B CI 單行呼叫！）
  // =========================================================
  function buildJobList(mode) {
    const jobs = [{ kind: "mech" }];
    if (mode === "full") {
      const stages = [
        ["bamboo_zig", "starter", "clear"],
        ["bamboo_coil", "post_b_norm", "clear"],
        ["maple_fort", "post_b_norm", "clear"],
        ["snow_pass", "post_a3_for_elite", "clear"],
        ["red_cliff", "post_b_elite", "clear"]
      ];
      for (const fac of ["shu", "wei", "wu"]) {
        for (const [sid, tk, exp] of stages) {
          jobs.push({ kind: "modeA", stageId: sid, faction: fac, tierKey: tk, expect: exp });
        }
      }
    } else {
      // 快速體檢：覆蓋前／中／後三章代表 ＋ 三國各一場
      jobs.push({ kind: "modeA", stageId: "bamboo_zig", faction: "shu", tierKey: "starter", expect: "clear" });
      jobs.push({ kind: "modeA", stageId: "bamboo_coil", faction: "wei", tierKey: "post_b_norm", expect: "clear" });
      jobs.push({ kind: "modeA", stageId: "maple_fort", faction: "wu", tierKey: "post_b_norm", expect: "clear" });
      jobs.push({ kind: "modeA", stageId: "red_cliff", faction: "shu", tierKey: "post_b_elite", expect: "clear" });
    }
    // 模式 B 四段階梯驗收（裸裝小白 vs 破A1後普通 vs 菁英 vs 修羅）
    jobs.push({ kind: "modeB", diffId: "normal", bountyId: "boss_bear", faction: "shu", tierKey: "starter", expect: "hard_rookie" });
    jobs.push({ kind: "modeB", diffId: "normal", bountyId: "boss_bear", faction: "shu", tierKey: "post_a1", expect: "clear" });
    jobs.push({ kind: "modeB", diffId: "elite",  bountyId: "boss_tiger", faction: "shu", tierKey: "post_a3_for_elite", expect: "clear" });
    jobs.push({ kind: "modeB", diffId: "asura",  bountyId: "boss_dragon", faction: "shu", tierKey: "post_b_elite", expect: "clear" });
    jobs.push({ kind: "tree_ab" });
    return jobs;
  }

  async function runSuite(mode, onProgress) {
    const sim = S();
    if (!sim) throw new Error("TD_BRIDGE.sim 尚未就緒");
    if (running) return lastReport;
    running = true;
    abortRequested = false;
    const t0 = performance.now();
    const snap = sim.enterSandbox();
    const results = [];
    const jobs = buildJobList(mode === "full" ? "full" : "quick");

    try {
      for (let i = 0; i < jobs.length; i++) {
        if (abortRequested) break;
        const j = jobs[i];
        if (typeof onProgress === "function") onProgress(i + 1, jobs.length, j, Math.round(performance.now() - t0));
        await new Promise(r => setTimeout(r, 16));
        if (j.kind === "mech") {
          results.push(...runMechanismChecks());
        } else if (j.kind === "modeA") {
          results.push(await simulateModeABattle(j.stageId, j.faction, j.tierKey, j.expect));
        } else if (j.kind === "modeB") {
          results.push(await simulateModeBBattle(j.diffId, j.bountyId, j.faction, j.tierKey, j.expect));
        } else if (j.kind === "tree_ab") {
          const noTree = await simulateModeABattle("snow_pass", "shu", "post_b_elite", "any", { zeroTree: true });
          const withTree = await simulateModeABattle("snow_pass", "shu", "post_b_elite", "any", { zeroTree: false });
          const hpGain = (withTree.hp || 0) - (noTree.hp || 0);
          const waveGain = (withTree.waveReached || 0) - (noTree.waveReached || 0);
          const dmgPct = Math.round(((withTree.totalTeamDmg - noTree.totalTeamDmg) / Math.max(1, noTree.totalTeamDmg)) * 100);
          const better = (withTree.win && !noTree.win) || hpGain > 0 || waveGain > 0 || dmgPct >= 5;
          results.push({
            id: "ab_skilltree_impact",
            name: "🌳 實戰對照：天賦樹對戰局影響（0點 vs 單線天賦）",
            status: better ? "PASS" : "WARN",
            detail: `0天賦(${noTree.win ? "通關" : "W" + noTree.waveReached}/血${noTree.hp}) vs 單線天賦(${withTree.win ? "通關" : "W" + withTree.waveReached}/血${withTree.hp}) · 總傷變化 ${dmgPct >= 0 ? "+" : ""}${dmgPct}%`
          });
        }
      }
    } finally {
      sim.exitSandbox(snap);
      running = false;
    }

    const elapsedMs = Math.round(performance.now() - t0);
    const passed = results.filter(r => r.status === "PASS").length;
    const warnings = results.filter(r => r.status === "WARN").length;
    const failed = results.filter(r => r.status === "FAIL").length;
    lastReport = {
      appVer: (window.TD_BRIDGE && window.TD_BRIDGE.APP_VERSION) || "v10.4.4",
      mode: mode === "full" ? "full" : "quick",
      elapsedMs,
      total: results.length,
      passed,
      warnings,
      failed,
      results
    };
    return lastReport;
  }

  function formatReportText(rep) {
    if (!rep) return "";
    const lines = [
      `=== 犬國無雙 ${rep.appVer} 自動戰鬥回歸報表 (${rep.mode} | ${rep.elapsedMs}ms) ===`,
      `總計 ${rep.total} 項：✅ PASS ${rep.passed} | ⚠️ WARN ${rep.warnings} | ❌ FAIL ${rep.failed}`,
      ""
    ];
    for (const r of rep.results) {
      const ico = r.status === "PASS" ? "✅" : (r.status === "WARN" ? "⚠️" : "❌");
      lines.push(`${ico} [${r.status}] ${r.name} -> ${r.detail}`);
    }
    return lines.join("\n");
  }

  function openModal() {
    const br = window.TD_BRIDGE;
    if (!br) return;
    const rep = lastReport;
    const summaryHtml = rep ? `
      <div class="atSummaryBar ${rep.failed > 0 ? "hasFail" : "allOk"}">
        <span>✅ PASS <b>${rep.passed}</b></span>
        <span>⚠️ WARN <b>${rep.warnings}</b></span>
        <span>❌ FAIL <b>${rep.failed}</b></span>
        <span>⏱️ ${(rep.elapsedMs / 1000).toFixed(1)}s</span>
      </div>
      <div class="atResultList">
        ${rep.results.map(r => `
          <div class="atRow st-${r.status.toLowerCase()}">
            <div class="atRowTop">
              <b>${r.name}</b>
              <span class="atBadge ${r.status.toLowerCase()}">${r.status}</span>
            </div>
            <div class="atRowDet">${r.detail}</div>
          </div>
        `).join("")}
      </div>
      <button type="button" id="btnAtCopy" class="primaryBtn weaponBtn" style="margin-top:8px;min-height:38px">📋 複製完整體檢報表（貼給 Gemini 調平衡）</button>
    ` : `<div class="stageFeat" style="text-align:center">按下按鈕即於隔離沙盒以 500x 速實跑真實戰鬥（<b>完全不動到你的本機與雲端存檔</b>）！</div>`;

    const html = `
      <div class="atBtnsRow">
        <button type="button" id="btnAtQuick" class="primaryBtn" style="margin-top:0;min-height:42px">⚡ 快速體檢（約 2 秒）</button>
        <button type="button" id="btnAtFull" class="primaryBtn moveBtn" style="margin-top:0;min-height:42px">🔥 三國×五章全檢（約 5 秒）</button>
      </div>
      <div id="atProgBox" class="atProgBox hidden"><span id="atProgTxt">⏳ 測試中…</span><button type="button" id="btnAtAbort" class="atAbortBtn">🛑 中止</button></div>
      ${summaryHtml}
    `;

    br.openModalCustom("🤖 自動戰鬥回歸測試（方案 A）", html, (modalBody) => {
      const progBox = modalBody.querySelector("#atProgBox");
      const progTxt = modalBody.querySelector("#atProgTxt");
      const bAbort = modalBody.querySelector("#btnAtAbort");
      if (bAbort) {
        bAbort.onclick = () => {
          abortRequested = true;
          if (progTxt) progTxt.textContent = "🛑 正在安全中止並還原存檔…";
        };
      }
      const startRun = async (mode) => {
        if (running) return;
        const bQ = modalBody.querySelector("#btnAtQuick");
        const bF = modalBody.querySelector("#btnAtFull");
        if (bQ) bQ.disabled = true;
        if (bF) bF.disabled = true;
        if (progBox) progBox.classList.remove("hidden");
        if (progTxt) progTxt.textContent = "⏳ 正在無渲染高速沙盒啟動引擎…";
        try {
          await runSuite(mode, (cur, tot, job, ms) => {
            const lbl = job.kind === "mech" ? "4項機制斷言"
              : (job.kind === "tree_ab" ? "天賦A/B實戰對照"
              : (job.kind === "modeA" ? `A·${job.faction}·${job.stageId}` : `B·${job.diffId}`));
            if (progTxt) progTxt.textContent = `⏳ (${cur}/${tot}) ${lbl} · ${(ms / 1000).toFixed(1)}s`;
          });
          openModal();
        } catch (err) {
          if (progTxt) progTxt.textContent = "❌ 測試引擎異常：" + String(err);
          if (bQ) bQ.disabled = false;
          if (bF) bF.disabled = false;
        }
      };
      const bQ = modalBody.querySelector("#btnAtQuick");
      const bF = modalBody.querySelector("#btnAtFull");
      if (bQ) bQ.onclick = () => startRun("quick");
      if (bF) bF.onclick = () => startRun("full");
      const bCp = modalBody.querySelector("#btnAtCopy");
      if (bCp) {
        bCp.onclick = () => {
          const txt = formatReportText(lastReport);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).catch(() => {});
          }
          br.playSfx("coin");
          br.showToast("📋 已複製自動回歸體檢報表！", "cardDrop", true);
        };
      }
    });
  }

  return {
    runSuite,
    runHeadlessForCI: (mode) => runSuite(mode || "quick"),
    formatReportText,
    getLastReport: () => lastReport,
    openModal
  };
})();
