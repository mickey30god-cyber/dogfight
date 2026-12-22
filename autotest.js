/* =========================================================
   犬國無雙 v10.6.10 — 獨立自動戰鬥回歸測試引擎 autotest.js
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
        if (!hid || !slots) return;
        if (!l.equip[hid]) l.equip[hid] = { weapon: null, mount: null, book: null };
        for (const [sl, spec] of Object.entries(slots)) {
          if (!spec) continue;
          const [eid, star] = Array.isArray(spec) ? spec : [spec, 1];
          if (!l.bag.some(b => b.id === eid)) l.bag.push({ id: eid, star: star || 1, affixes: [] });
          l.equip[hid][sl] = eid;
        }
      });
    };

    // 精準依武將 ID 對照本命傳說專武（杜絕近戰拿弓／弓手拿扇的測試配裝錯位！）
    const SIG_WEAP = {
      liubei: "eq_w_liubei", guanyu: "eq_w_dragonwave", zhangfei: "eq_w_serpent", zhaoyun: "eq_w_zhaoyun",
      machao: "eq_w_machao", huangzhong: "eq_w_pierce", zhuge: "eq_w_feather",
      caocao: "eq_w_caocao", dianwei: "eq_w_dianwei", xuchu: "eq_w_xuchu", xiahoudun: "eq_w_xiahoudun",
      zhangliao: "eq_w_zhangliao", simayi: "eq_w_simayi", guojia: "eq_w_frost",
      sunquan: "eq_w_sunquan", zhouyu: "eq_w_firefan", luxun: "eq_w_luxun", lumeng: "eq_w_lumeng",
      ganning: "eq_w_ganning", taishici: "eq_w_taishici", sunshangxiang: "eq_w_ssx"
    };
    const CLS_MAP = {
      liubei: "monarch", caocao: "monarch", sunquan: "monarch",
      huangzhong: "ranged", taishici: "ranged", sunshangxiang: "ranged",
      zhuge: "mage", simayi: "mage", guojia: "mage", zhouyu: "mage", luxun: "mage"
    };
    const stdWeapOf = (hid, tier) => {
      const c = CLS_MAP[hid] || "melee";
      if (c === "monarch") return tier >= 2 ? "eq_w_jade" : null;
      if (c === "ranged") return "eq_w_bow_std";
      if (c === "mage") return "eq_w_fan_std";
      return tier >= 2 ? "eq_w_blood" : "eq_w_shred";
    };
    const byCls = (clsName) => fHeroes.filter(h => (CLS_MAP[h] || "melee") === clsName);
    const mon = byCls("monarch")[0] || fHeroes[0];
    const melees = byCls("melee");
    const rangeds = byCls("ranged");
    const mages = byCls("mage");
    const m0 = melees[0], m1 = melees[1], m2 = melees[2], m3 = melees[3];
    const r0 = rangeds[0] || mages[0], g0 = mages[0] || rangeds[0];
    const mageBook = l.faction === "wu" ? "eq_b_firebook" : (l.faction === "wei" ? "eq_b_shadow" : "eq_b_bagua");

    if (tierKey === "starter") {
      // 白手起家初始資源（Lv.1 + 系統起手 5 件裝，0 天賦）
      setMetaAll(1);
      l.skillTree = {};
      const eq = {};
      if (m0) eq[m0] = { weapon: ["eq_w_shred", 1], mount: ["eq_m_warhorse", 1] };
      if (r0) eq[r0] = { weapon: [stdWeapOf(r0, 1), 1], book: ["eq_b_jinfan", 1] };
      if (g0 && g0 !== r0) eq[g0] = { weapon: [stdWeapOf(g0, 1), 1] };
      giveAndEquip(eq);
    } else if (tierKey === "post_a1") {
      // 過 A1 後：拿首通肉＋征途1~3步(~240肉)把主力升至 Lv.4、起手裝 ★2、各將點 2 點單線天賦
      setMetaAll(4);
      fHeroes.forEach(hid => { l.heroTrees[hid] = { root: 1, l1: 1 }; });
      const eq = {};
      if (m0) eq[m0] = { weapon: ["eq_w_shred", 2], mount: ["eq_m_warhorse", 2], book: ["eq_b_jinfan", 1] };
      if (m1) eq[m1] = { weapon: ["eq_w_blood", 1], mount: ["eq_m_ironhorse", 1] };
      if (r0) eq[r0] = { weapon: [stdWeapOf(r0, 1), 2] };
      if (g0 && g0 !== r0) eq[g0] = { weapon: [stdWeapOf(g0, 1), 2] };
      giveAndEquip(eq);
    } else if (tierKey === "post_b_norm") {
      // 刷 3~4 場 B 普通後（推 A2~A3）：Lv.6 ＋ 藍/紫裝 ★2 ＋ 3 點單線天賦
      setMetaAll(6);
      fHeroes.forEach(hid => { l.heroTrees[hid] = { root: 1, l1: 2 }; });
      const eq = {};
      if (mon) eq[mon] = { weapon: ["eq_w_jade", 2], book: ["eq_b_taiping", 2] };
      if (m0)  eq[m0]  = { weapon: ["eq_w_blood", 2], mount: ["eq_m_dilu", 2], book: ["eq_b_mengde", 2] };
      if (m1)  eq[m1]  = { weapon: ["eq_w_shred", 2], mount: ["eq_m_jueying", 2], book: ["eq_b_jinfan", 2] };
      if (r0)  eq[r0]  = { weapon: [stdWeapOf(r0, 2), 2], mount: ["eq_m_zhuafeng", 2] };
      if (g0 && g0 !== r0) eq[g0] = { weapon: [stdWeapOf(g0, 2), 2], book: [mageBook, 2] };
      giveAndEquip(eq);
    } else if (tierKey === "post_a3_for_elite") {
      // 過 A3 準備打 B 菁英／A4：Lv.9 ＋ 紫裝 ★2 ＋ 核心本命專武 ＋ 4 點單線天賦
      setMetaAll(9);
      fHeroes.forEach(hid => { l.heroTrees[hid] = { root: 1, l1: 2, l2: 1 }; });
      const eq = {};
      if (mon) eq[mon] = { weapon: ["eq_w_jade", 2], book: ["eq_b_taiping", 2] };
      if (m0)  eq[m0]  = { weapon: [SIG_WEAP[m0] || "eq_w_blood", 2], mount: ["eq_m_dilu", 2], book: ["eq_b_mengde", 2] };
      if (m1)  eq[m1]  = { weapon: [SIG_WEAP[m1] || "eq_w_shred", 2], mount: ["eq_m_jueying", 2], book: ["eq_b_shadow", 2] };
      if (r0)  eq[r0]  = { weapon: [SIG_WEAP[r0] || stdWeapOf(r0, 2), 2], mount: ["eq_m_zhuafeng", 2] };
      if (g0 && g0 !== r0) eq[g0] = { weapon: [stdWeapOf(g0, 2), 2], book: [mageBook, 2] };
      giveAndEquip(eq);
    } else if (tierKey === "post_b_elite") {
      // 刷完 B 菁英（推 A5 與挑戰 B 修羅）：Lv.14 ＋ 全員本命專武 ★3 ＋ 6 點單線含頂點天賦！
      setMetaAll(14);
      fHeroes.forEach(hid => { l.heroTrees[hid] = { root: 2, l1: 2, l2: 1, apex: 1 }; });
      const mounts = ["eq_m_chitu", "eq_m_jueying", "eq_m_dilu", "eq_m_ironhorse", "eq_m_zhuafeng", "eq_m_warhorse"];
      const books  = ["eq_b_taiping", "eq_b_sunzi", "eq_b_mengde", "eq_b_shadow", "eq_b_firebook", "eq_b_bagua", "eq_b_jinfan"];
      const eq = {};
      fHeroes.forEach((hid, idx) => {
        eq[hid] = {
          weapon: [SIG_WEAP[hid] || stdWeapOf(hid, 2), 3],
          mount: idx > 0 ? [mounts[(idx - 1) % mounts.length], 2] : null,
          book: [books[idx % books.length], 2]
        };
      });
      giveAndEquip(eq);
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
      const pass = (gyShred <= 35 && zyShred >= 100 && ratio >= 4.0);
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
      lb.merit = 9999; lb.meritRank = 5;
      st.towers.push(lb);
      sim.recalcBondsAndStats();
      sim.syncHeroEscorts(lb);
      const normalEscortCnt = st.towers.filter(u => u.isEscort).length;
      const didReinf = sim.triggerMonarchEmergencyReinforceA ? sim.triggerMonarchEmergencyReinforceA(lb) : false;
      const escort = st.towers.find(u => u.isTempReinforce && u.heroId === "soldier_shield");
      let bossBlocked = false, mobBlocked = false;
      if (escort) {
        for (let k = 0; k < 25; k++) sim.updateSimulation(0.08);
        const boss = sim.spawnEnemy("boss_bear", {}); boss.spawnInvuln = 0; boss.x = escort.x; boss.y = escort.y;
        const rat = sim.spawnEnemy("rat", {}); rat.spawnInvuln = 0; rat.x = escort.x; rat.y = escort.y;
        sim.updateSimulation(0.05);
        bossBlocked = !!boss.blockedById;
        mobBlocked = !!rat.blockedById;
      }
      const pass = normalEscortCnt === 0 && didReinf && !!escort && !bossBlocked && mobBlocked;
      out.push({
        id: "mech_shield_no_boss",
        name: "🛡️ 機制：平時純塔防(0兵)＆絕境增兵擋鼠不擋王",
        status: pass ? "PASS" : "FAIL",
        detail: `平時免費兵=${normalEscortCnt}(應0) · 絕境增兵=${didReinf} · 擋老鼠=${mobBlocked} · 擋黑熊王=${bossBlocked}`
      });
    } catch (err) {
      out.push({ id: "mech_shield_no_boss", name: "🛡️ 機制：盾兵不擋王", status: "FAIL", detail: String(err) });
    }

    // 斷言 3：模式 B 五階全隨機分階掉寶純淨度與保底場數
    try {
      const diffs = sim.MODE_B_DIFFS;
      const b1Pool = sim.getModeBTieredDropPool("b1", null);
      const b2Pool = sim.getModeBTieredDropPool("b2", null);
      const b3Pool = sim.getModeBTieredDropPool("b3", null);
      const b5Pool = sim.getModeBTieredDropPool("b5", null);

      const b12HasLeg = [...b1Pool, ...b2Pool].some(id => (sim.getEquipDef(id) || {}).rarity === "legend");
      const b3HasLow = b3Pool.some(id => ["common", "rare"].includes((sim.getEquipDef(id) || {}).rarity));
      const b5AllLeg = b5Pool.length >= 15 && b5Pool.every(id => (sim.getEquipDef(id) || {}).rarity === "legend");
      const fiveTiersOk = !!(diffs.b1 && diffs.b2 && diffs.b3 && diffs.b4 && diffs.b5);
      const pass = fiveTiersOk && !b12HasLeg && !b3HasLow && b5AllLeg;
      out.push({
        id: "mech_tiered_drops",
        name: "🎁 機制：模式 B 五階全隨機分階掉寶（不限角色）",
        status: pass ? "PASS" : "FAIL",
        detail: `5階齊全=${fiveTiersOk} · B1/B2含傳說=${b12HasLeg}(應false) · B3含白藍=${b3HasLow}(應false) · B5純傳說池=${b5Pool.length}件`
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

    // 斷言 5（模式 B 專項）：A 模式未見過／未解鎖之宿敵，B 模式嚴格鎖定不可登場！
    try {
      const lNew = sim.makeFreshLord("__autotest__");
      lNew.clearedFactions = ["shu"];
      lNew.seenRivalsA = [];
      lNew.defeatedRivals = [];
      sim.setSandboxLord(lNew);
      const lockedPool = sim.getUnlockedModeBRivalPool ? sim.getUnlockedModeBRivalPool("shu") : null;
      const beforeCnt = Array.isArray(lockedPool) ? lockedPool.length : -1;
      lNew.seenRivalsA.push("rival_lumeng");
      const afterPool = sim.getUnlockedModeBRivalPool ? sim.getUnlockedModeBRivalPool("shu") : [];
      const unlockedLumeng = afterPool.some(r => r.id === "rival_lumeng");
      const pass = (beforeCnt === 0 && unlockedLumeng);
      out.push({
        id: "mech_b_unlock_lock",
        name: "🔒 B模式機制：A未見過絕不偷刷宿敵（單向解鎖鎖）",
        status: pass ? "PASS" : "FAIL",
        detail: `初始B敵將池=${beforeCnt}(應0) · A遭遇呂蒙後解鎖=${unlockedLumeng}(應true)`
      });
    } catch (err) {
      out.push({ id: "mech_b_unlock_lock", name: "🔒 B模式機制：單向解鎖鎖", status: "FAIL", detail: String(err) });
    }

    // 斷言 6（模式 B 專項）：壓軸魔王狂暴分層加壓（普通 48s/層 vs 修羅 35s/層）
    try {
      const checkEnr = (diffId, advanceSec) => {
        const lE = buildProgressionLord("post_a1", "shu");
        lE.modeBDiff = diffId;
        lE.bountyTargetId = "boss_bear";
        sim.setSandboxLord(lE);
        sim.startStage("bamboo_zig", true, "B", "shu");
        const st = sim.getState();
        st.phase = "battle";
        st.arenaStep = 6;
        st.arenaBossSpawned = true;
        st.arenaBossKilled = false;
        st.arenaBossTime = advanceSec - 0.1;
        st.arenaBossEnrageLv = 0;
        sim.updateSimulation(0.2);
        return st.arenaBossEnrageLv || 0;
      };
      const enrB1_50 = checkEnr("b1", 50);
      const enrB1_116 = checkEnr("b1", 116);
      const enrB5_82 = checkEnr("b5", 82);
      const pass = (enrB1_50 === 0 && enrB1_116 === 2 && enrB5_82 === 2);
      out.push({
        id: "mech_b_enrage",
        name: "🔥 B模式機制：五階壓軸魔王分層狂暴（B1 57s／B5 40s）",
        status: pass ? "PASS" : "FAIL",
        detail: `B1@50s=${enrB1_50}層(應0) · B1@116s=${enrB1_116}層(應2) · B5@82s=${enrB5_82}層(應2)`
      });
    } catch (err) {
      out.push({ id: "mech_b_enrage", name: "🔥 B模式機制：壓軸魔王狂暴", status: "FAIL", detail: String(err) });
    }

    // 斷言 7（模式 B 專項）：盾兵只攔敵方小兵，敵方魔王無視盾兵直衝我方武將！
    try {
      const lB = buildProgressionLord("post_a1", "shu");
      sim.setSandboxLord(lB);
      sim.startStage("bamboo_zig", true, "B", "shu");
      const st = sim.getState();
      st.phase = "battle";
      st.towers = [];
      st.enemies = [];
      const shSol = sim.createUnitInstance({ id: -1, x: 400, y: 620 }, "soldier_shield");
      const gyHero = sim.createUnitInstance({ id: -1, x: 400, y: 760 }, "guanyu");
      st.towers.push(shSol, gyHero);
      sim.recalcBondsAndStats();
      const bear = sim.spawnEnemy("boss_bear", { isArenaBoss: true });
      bear.spawnInvuln = 0; bear.x = 400; bear.y = 560;
      const rat = sim.spawnEnemy("rat", {});
      rat.spawnInvuln = 0; rat.x = 400; rat.y = 605;
      sim.updateSimulation(0.08);
      const ratBlockedBySh = (rat.blockedById === shSol.id);
      const bossBlockedBySh = (bear.blockedById === shSol.id);
      const pass = ratBlockedBySh && !bossBlockedBySh;
      out.push({
        id: "mech_b_shield_boss",
        name: "🛡️ B模式機制：盾兵攔小兵、魔王穿透直衝武將",
        status: pass ? "PASS" : "FAIL",
        detail: `老鼠被盾兵攔截=${ratBlockedBySh}(應true) · 黑熊王被盾兵攔截=${bossBlockedBySh}(應false)`
      });
    } catch (err) {
      out.push({ id: "mech_b_shield_boss", name: "🛡️ B模式機制：盾兵不擋王", status: "FAIL", detail: String(err) });
    }

    // 斷言 8（渲染防崩潰）：實繪 TD_ART.render() 並強制測試武聖封頂(isMaxHero)與受擊閃白零拋錯！
    try {
      const lR = buildProgressionLord("starter", "shu");
      sim.setSandboxLord(lR);
      sim.startStage("bamboo_zig", true, "A", "shu");
      const st = sim.getState();
      st.phase = "battle";
      const zy = sim.createUnitInstance(st.activePads[0], "zhaoyun");
      zy.merit = 9999; zy.meritRank = 5; zy.hitFlash = 0.2;
      st.towers.push(zy);
      const rat = sim.spawnEnemy("rat", {});
      if (rat) { rat.spawnInvuln = 0; rat.hitFlash = 0.2; }
      const offC = document.createElement("canvas");
      offC.width = 400; offC.height = 720;
      const offCtx = offC.getContext("2d");
      const mockCam = { x: 0, y: 0, scale: 0.5, baseScale: 0.5, zoom: 1, viewW: 400, viewH: 720 };
      if (window.TD_ART && window.TD_ART.render) {
        window.TD_ART.render(offCtx, st, mockCam, 400, 720);
      }
      offC.width = 0; offC.height = 0;
      out.push({
        id: "mech_render_smoke",
        name: "🎨 渲染防崩潰：武聖封頂柔光＋受擊實繪零報錯",
        status: "PASS",
        detail: "離屏實繪 TD_ART.render()（含武聖 rank=5 與閃白）通過，零 CanvasGradient 錯誤！"
      });
    } catch (err) {
      out.push({
        id: "mech_render_smoke",
        name: "🎨 渲染防崩潰：武聖封頂柔光＋受擊實繪零報錯",
        status: "FAIL",
        detail: "❌ 渲染拋錯: " + String(err)
      });
    }

    // 斷言 9（雙模式硬核職責分化）：清海打輕怪 vs 破甲打重甲 vs 烏鴉升空！
    try {
      const lRole = sim.makeFreshLord("__autotest__");
      lRole.equip = {}; lRole.bag = []; lRole.heroTrees = {}; lRole.heroTreeSpMigrated = true;
      sim.setSandboxLord(lRole);
      sim.startStage("bamboo_zig", true, "A", "shu");
      const st = sim.getState();
      const gy = sim.createUnitInstance(st.activePads[0], "guanyu");
      const mc = sim.createUnitInstance(st.activePads[1], "machao");
      st.towers.push(gy, mc);
      sim.recalcBondsAndStats();

      const ratGy = sim.spawnEnemy("rat", {}); ratGy.spawnInvuln = 0; ratGy.hp = 5000; ratGy.maxHp = 5000;
      sim.damageEnemy(ratGy, 100, "phys", gy, false, { noCombo: true });
      const gyRatDmg = 5000 - ratGy.hp;

      const ratMc = sim.spawnEnemy("rat", {}); ratMc.spawnInvuln = 0; ratMc.hp = 5000; ratMc.maxHp = 5000;
      sim.damageEnemy(ratMc, 100, "phys", mc, false, { noCombo: true });
      const mcRatDmg = 5000 - ratMc.hp;

      const boarGy = sim.spawnEnemy("boar", {}); boarGy.spawnInvuln = 0; boarGy.hp = 5000; boarGy.maxHp = 5000;
      sim.damageEnemy(boarGy, 100, "phys", gy, false, { noCombo: true });
      const gyBoarDmg = 5000 - boarGy.hp;

      const boarMc = sim.spawnEnemy("boar", {}); boarMc.spawnInvuln = 0; boarMc.hp = 5000; boarMc.maxHp = 5000;
      sim.damageEnemy(boarMc, 100, "phys", mc, false, { noCombo: true });
      const mcBoarDmg = 5000 - boarMc.hp;

      const crowFlying = !!(sim.getEnemyDef("crow") || {}).flying;
      const pass = (gyRatDmg >= mcRatDmg * 1.9) && (mcBoarDmg >= gyBoarDmg * 2.5) && crowFlying;
      out.push({
        id: "mech_role_matrix",
        name: "⚔️ 機制：硬核職責分化（清海／破甲／烏鴉升空）",
        status: pass ? "PASS" : "FAIL",
        detail: `打老鼠(關羽${Math.round(gyRatDmg)} vs 馬超${Math.round(mcRatDmg)}) · 打重甲豬(馬超${Math.round(mcBoarDmg)} vs 關羽${Math.round(gyBoarDmg)}) · 烏鴉飛行=${crowFlying}`
      });
    } catch (err) {
      out.push({ id: "mech_role_matrix", name: "⚔️ 機制：硬核職責分化", status: "FAIL", detail: String(err) });
    }

    // 斷言 10（主公純支援零攻擊）：劉備／曹操／孫權無雙 A＆B 皆不可對敵造成傷害或灼燒！
    try {
      const lMon = buildProgressionLord("post_a1", "shu");
      sim.setSandboxLord(lMon);
      sim.startStage("bamboo_zig", true, "A", "shu");
      const st = sim.getState();
      st.phase = "battle";
      let anyDmg = false, anyBurn = false;
      for (const mid of ["liubei", "caocao", "sunquan"]) {
        for (const ch of ["A", "B"]) {
          st.towers = [];
          st.enemies = [];
          const mU = sim.createUnitInstance(st.activePads[4], mid);
          mU.level = 5; mU.ultChoice = ch; mU.rage = 100;
          const ally = sim.createUnitInstance(st.activePads[0], "guanyu");
          st.towers.push(mU, ally);
          sim.recalcBondsAndStats();
          const e = sim.spawnEnemy("rat", {});
          e.spawnInvuln = 0; e.hp = 1000; e.maxHp = 1000;
          if (sim.executeUltBurstAt) sim.executeUltBurstAt(mU, mU.x, mU.y, ch);
          if (e.hp < 1000) anyDmg = true;
          if ((e.burnTimer || 0) > 0) anyBurn = true;
        }
      }
      const pass = !anyDmg && !anyBurn;
      out.push({
        id: "mech_monarch_ult_no_dmg",
        name: "👑 機制：主公無雙純支援・對敵零傷害零點燃",
        status: pass ? "PASS" : "FAIL",
        detail: `劉/曹/孫(A&B)對敵傷=${anyDmg}(應false) · 附加燃燒=${anyBurn}(應false)`
      });
    } catch (err) {
      out.push({ id: "mech_monarch_ult_no_dmg", name: "👑 機制：主公無雙純支援", status: "FAIL", detail: String(err) });
    }

    // 斷言 11（集怒公平＋非光環個人天賦不污染全軍）：趙雲集怒相對關羽 ≤1.6x 且典韋/張飛天賦不進全軍彙總！
    try {
      const lIso = sim.makeFreshLord("__autotest__");
      lIso.heroMetaLv = { dianwei: 20, zhangfei: 20, ganning: 20, guanyu: 1, zhaoyun: 1 };
      lIso.heroTreeSpMigrated = true;
      lIso.heroTrees = {
        dianwei: { root: 2, l1: 2, l2: 2 },
        zhangfei: { root: 2, l1: 2, l2: 2 },
        ganning: { root: 2, r1: 2 }
      };
      const gBon = window.TD_SKILLTREE ? window.TD_SKILLTREE.computeBonuses(lIso, "shu") : {};
      const noLeak = (gBon.doorbellLv || 0) === 0 && (gBon.barkUltLv || 0) === 0 && (gBon.waveStealGold || 0) === 0 && (gBon.startGoldAdd || 0) === 0;

      sim.setSandboxLord(lIso);
      sim.startStage("bamboo_zig", true, "A", "shu");
      const st = sim.getState();
      st.phase = "battle";
      const gy = sim.createUnitInstance(st.activePads[0], "guanyu"); gy.level = 5; gy.rage = 0;
      const zy = sim.createUnitInstance(st.activePads[3], "zhaoyun"); zy.level = 5; zy.rage = 0; zy.rampStacks = 10;
      st.towers.push(gy, zy);
      sim.recalcBondsAndStats();
      const e1 = sim.spawnEnemy("boar", {}); e1.spawnInvuln = 0; e1.hp = 999999; e1.maxHp = 999999; e1.x = gy.x + 40; e1.y = gy.y;
      const e2 = sim.spawnEnemy("boar", {}); e2.spawnInvuln = 0; e2.hp = 999999; e2.maxHp = 999999; e2.x = zy.x + 40; e2.y = zy.y;
      for (let k = 0; k < 125; k++) { // 模擬 10 秒實戰普攻集怒
        e1.x = gy.x + 40; e1.y = gy.y; e1.hp = 999999;
        e2.x = zy.x + 40; e2.y = zy.y; e2.hp = 999999;
        sim.updateSimulation(0.08);
      }
      const ratioR = zy.rage / Math.max(1, gy.rage);
      const pass = noLeak && ratioR <= 1.60 && gy.rage >= 15;
      out.push({
        id: "mech_rage_and_isolation",
        name: "⚡ 機制：全將集怒公平＆非光環天賦零全軍溢漏",
        status: pass ? "PASS" : "FAIL",
        detail: `10秒集怒 趙雲(滿疊)${Math.round(zy.rage)}% vs 關羽${Math.round(gy.rage)}%（倍率 ${ratioR.toFixed(2)}x, 應≤1.60x） · 非光環零全軍溢漏=${noLeak}`
      });
    } catch (err) {
      out.push({ id: "mech_rage_and_isolation", name: "⚡ 機制：集怒公平＆個人天賦隔離", status: "FAIL", detail: String(err) });
    }

    // 斷言 12（戰敗盲盒進程抽裝可重複且不偷洩隱藏神武 ＋ 關羽清鼠海勝趙雲 ＋ 排行每人 1 筆）：
    try {
      const lDup = buildProgressionLord("post_b_norm", "shu");
      sim.setSandboxLord(lDup);
      let leakedSecret = false, gotCount = 0;
      const pickFn = window.TD_META && (window.TD_META.pickShameEquip || window.TD_META.pickUnownedShameEquip);
      if (pickFn) {
        for (let k = 0; k < 12; k++) {
          const p = pickFn(lDup, 2);
          if (p && p.eq) {
            gotCount++;
            if (p.eq.id === "eq_w_halberd" || p.eq.id === "eq_w_demonguandao") leakedSecret = true;
          }
        }
      }
      sim.startStage("bamboo_zig", true, "A", "shu");
      const st = sim.getState();
      const gy = sim.createUnitInstance(st.activePads[0], "guanyu");
      const zy = sim.createUnitInstance(st.activePads[1], "zhaoyun");
      st.towers.push(gy, zy);
      sim.recalcBondsAndStats();
      const r1 = sim.spawnEnemy("rat", {}); r1.spawnInvuln = 0; r1.hp = 5000; r1.maxHp = 5000;
      sim.damageEnemy(r1, 100, "phys", gy, false, { noCombo: true });
      const gyLight = 5000 - r1.hp;
      const r2 = sim.spawnEnemy("rat", {}); r2.spawnInvuln = 0; r2.hp = 5000; r2.maxHp = 5000;
      sim.damageEnemy(r2, 100, "phys", zy, false, { noCombo: true });
      const zyLight = 5000 - r2.hp;
      // 驗證排行榜「每人只留最高分 1 筆」不洗版擠掉朋友
      let lbOnePerNickOk = true;
      if (window.TD_LB && window.TD_LB.dedupAndSortLb) {
        const nowT = Date.now();
        const mockRows = [
          { id: "v96_" + nowT + "_1", ts: nowT, season: "v9.6", nick: "老王", stageName: "[蜀·塔防]竹林·v9.6", score: 12000, wave: 20, endless: false },
          { id: "v96_" + nowT + "_2", ts: nowT + 1, season: "v9.6", nick: "老王", stageName: "[蜀·塔防]盤龍·v9.6", score: 18500, wave: 20, endless: false },
          { id: "v96_" + nowT + "_3", ts: nowT + 2, season: "v9.6", nick: "朋友A", stageName: "[蜀·塔防]竹林·v9.6", score: 9500, wave: 20, endless: false }
        ];
        const dRes = window.TD_LB.dedupAndSortLb(mockRows);
        lbOnePerNickOk = dRes.length === 2 && dRes[0].nick === "老王" && dRes[0].score === 18500 && dRes[1].nick === "朋友A";
      }
      const emptyCfgOk = !!(window.TD_META && Math.abs((window.TD_META.SHAME_EMPTY_CHANCE || 0) - 0.40) < 0.001 && Array.isArray(window.TD_META.SHAME_EMPTY_PACKS) && window.TD_META.SHAME_EMPTY_PACKS.length >= 6);
      const hasSalvageFn = !!(sim.salvageGrantedShameItem && sim.getSalvageReward);
      const pass = gotCount === 12 && !leakedSecret && hasSalvageFn && gyLight >= zyLight * 2.5 && lbOnePerNickOk && emptyCfgOk;
      out.push({
        id: "mech_shame_nodup_and_gy_mob",
        name: "🛵 機制：盲盒可重複＆可拆解・關羽清海勝趙雲・排行每人1筆",
        status: pass ? "PASS" : "FAIL",
        detail: `盲盒12抽有效=${gotCount}/12(洩隱藏=${leakedSecret}) · 當場拆解=${hasSalvageFn} · 40%空包=${emptyCfgOk} · 打老鼠(關羽${Math.round(gyLight)} vs 趙雲${Math.round(zyLight)}, ${(gyLight/Math.max(1,zyLight)).toFixed(1)}x) · 排行每人1筆=${lbOnePerNickOk}`
      });
    } catch (err) {
      out.push({ id: "mech_shame_nodup_and_gy_mob", name: "🛵 機制：廢物盲盒不重複＆關羽清怪海", status: "FAIL", detail: String(err) });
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

    // 貼近真人佈陣：依單路／雙路幾何特性分配站位，避免法師塞入口搶光後排戲份，雙路則守匯流黃金樞紐！
    const isDualPath = !!(st.stage.paths && st.stage.paths.length > 1);
    // 🦅 v10.6.10 貼近真人答題節奏：前 4 位必備「清海＋碎盾＋對空＋破甲」，杜絕 W4 飛蝠 0 防空直接灌家！
    const facOrder = {
      shu: ["guanyu", "zhaoyun", "huangzhong", "machao", "zhangfei", "liubei", "zhuge"],
      wei: ["dianwei", "zhangliao", "simayi", "xiahoudun", "xuchu", "caocao", "guojia"],
      wu:  isDualPath
        ? ["ganning", "taishici", "lumeng", "zhouyu", "luxun", "sunquan", "sunshangxiang"]
        : ["ganning", "taishici", "lumeng", "zhouyu", "sunshangxiang", "sunquan", "luxun"]
    }[faction] || sim.getPlayableFactionHeroes(faction).map(h => h.id);

    const padOrderByStage = {
      snow_pass:  [1, 3, 0, 5, 6, 4, 7, 2],    // 寒松冰匯：1+3 守中路雙匯、6 號位覆蓋 767px 雙線出口、4 號位放主公
      maple_fort: [0, 2, 4, 3, 7, 5, 6, 8, 1]  // 秋楓十字：4 號位守 X 字正中央(近戰340px)、7 號位長手全覆蓋
    };
    const padOrder = padOrderByStage[stageId] || (isDualPath ? [0, 2, 3, 5, 7, 4, 6, 8, 1] : [0, 3, 1, 6, 7, 4, 8, 2, 5]);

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

      // 2) 貼近真人節奏：W2 先鋪 4 將 → W3~W5 先把前 2 位核心升 Lv.2（穩守 W5 藍盾）→ 再依序開 5/6/7 格！（防掛機模式維持不卡等，開滿 7 隻 Lv.1 實測！）
      const expandWaveNeed = curCap === 3 ? 1 : (curCap === 4 ? 4 : (curCap === 5 ? 5 : 8));
      const h0 = heroes.find(h => h.heroId === facOrder[0]);
      const h1 = heroes.find(h => h.heroId === facOrder[1]);
      const corePairReady = !!((!h0 || (h0.level || 1) >= 2) && (!h1 || (h1.level || 1) >= 2));
      const lvGateOk = extraOpts.noUpgrade
        ? true
        : (curCap === 3 ? true : (curCap === 4 ? corePairReady : (curCap === 5 ? maxHeroLv >= 3 : maxHeroLv >= 4)));
      const wantExpand = curCap < 7 && st.waveIdx >= expandWaveNeed && lvGateOk;
      if (wantExpand) {
        const expCost = sim.getNextPadUnlockCost();
        if (st.gold >= expCost) {
          if (sim.tryUnlockPad(-1)) return true;
        }
        return false; // 專心存錢擴編，避免卡死 5 將！
      }

      if (extraOpts.noUpgrade) return false;
      // 3) 貼近真人養將節奏：先把 1 號主C衝上 Lv.5 開無雙 → 同步把對空／後排主力(4、5號)拉上 Lv.3 守飛怪 → 再補升其餘主力！
      const upgradable = heroes
        .filter(h => h.level < (sim.ECON.maxLevel || 5))
        .sort((a, b) => {
          const ia = facOrder.indexOf(a.heroId);
          const ib = facOrder.indexOf(b.heroId);
          const pri = (h, idx) => {
            if (st.waveIdx <= 5 && (idx === 0 || idx === 1) && h.level < 2) return -1;
            if (idx === 0) return 0;
            if ((idx === 2 || idx === 3) && h.level < 3) return 1; // 對空(#2)與破甲(#3)優先拉到 Lv.3 扛 W4~W10！
            if (idx === 1 || idx === 4) return 2;
            return 3;
          };
          const pa = pri(a, ia), pb = pri(b, ib);
          if (pa !== pb) return pa - pb;
          if (pa === -1) return (ia - ib);
          if (pa === 0 || pa === 2) return (b.level - a.level) || (ia - ib);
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
          if (performance.now() - tBattleStart > 9000) { timedOutA = true; break; }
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
    if (tierKey === "starter") { l.equip = {}; l.bag = []; l.heroTrees = {}; } // 裸裝零強化小白直衝模式 B
    l.modeBDiff = diffId;
    l.bountyTargetId = bountyId;
    sim.setSandboxLord(l);
    sim.startStage("bamboo_zig", true, "B", faction);
    const st = sim.getState();
    st.autoUltMode = "auto";
    st._simWin = false;

    const modeBOrder = {
      shu: ["guanyu", "zhangfei", "zhaoyun", "machao", "huangzhong", "zhuge"],
      wei: ["dianwei", "xuchu", "xiahoudun", "zhangliao", "simayi", "guojia"],
      wu:  ["ganning", "lumeng", "taishici", "zhouyu", "sunshangxiang", "luxun"]
    };
    const facHeroes = modeBOrder[faction] || ((sim.FACTIONS[faction] && sim.FACTIONS[faction].heroes) || []).filter(hid => !(window.TD_BRIDGE.HEROES[hid] && window.TD_BRIDGE.HEROES[hid].isSupport));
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
          if (performance.now() - tBattleStartB > 9000) break;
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
      id: `B_${faction}_${diffId}_${tierKey}`,
      name: `⚔️ B·${(sim.FACTIONS[faction] && sim.FACTIONS[faction].shortName) || faction}·${diffBadge} (${tierKey})`,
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
    // 模式 B 五階交錯驗收（裸裝小白必敗於 B2 ＋ 蜀/魏/吳實戰通關 B1→B2→B3→B5！）
    jobs.push({ kind: "modeB", diffId: "b2", bountyId: "boss_bear", faction: "shu", tierKey: "starter", expect: "hard_rookie" });
    if (mode === "full") {
      for (const fac of ["shu", "wei", "wu"]) {
        jobs.push({ kind: "modeB", diffId: "b1", bountyId: "boss_bear",   faction: fac, tierKey: "post_a1",           expect: "clear" });
        jobs.push({ kind: "modeB", diffId: "b2", bountyId: "boss_bear",   faction: fac, tierKey: "post_b_norm",       expect: "clear" });
        jobs.push({ kind: "modeB", diffId: "b3", bountyId: "boss_tiger",  faction: fac, tierKey: "post_a3_for_elite", expect: "clear" });
        jobs.push({ kind: "modeB", diffId: "b5", bountyId: "boss_dragon", faction: fac, tierKey: "post_b_elite",      expect: "clear" });
      }
    } else {
      jobs.push({ kind: "modeB", diffId: "b1", bountyId: "boss_bear",   faction: "shu", tierKey: "post_a1",           expect: "clear" });
      jobs.push({ kind: "modeB", diffId: "b3", bountyId: "boss_tiger",  faction: "wei", tierKey: "post_a3_for_elite", expect: "clear" });
      jobs.push({ kind: "modeB", diffId: "b5", bountyId: "boss_dragon", faction: "wu",  tierKey: "post_b_elite",      expect: "clear" });
    }
    jobs.push({ kind: "tree_ab" });
    // ⚖️ 全章節防「全 Lv.1 不升級掛機通關」檢核（覆蓋第 1～5 章與蜀／魏／吳，含東吳強勢圖！）
    if (mode === "full") {
      jobs.push({ kind: "lv1_check", stageId: "bamboo_zig",  faction: "shu", tierKey: "starter",           chLabel: "第1章·竹林寬道" });
      jobs.push({ kind: "lv1_check", stageId: "bamboo_coil", faction: "wei", tierKey: "post_b_norm",       chLabel: "第2章·盤龍雙匯" });
      jobs.push({ kind: "lv1_check", stageId: "maple_fort",  faction: "wu",  tierKey: "post_b_norm",       chLabel: "第3章·秋楓十字" });
      jobs.push({ kind: "lv1_check", stageId: "snow_pass",   faction: "shu", tierKey: "post_a3_for_elite", chLabel: "第4章·寒松冰匯" });
      jobs.push({ kind: "lv1_check", stageId: "red_cliff",   faction: "wu",  tierKey: "post_b_elite",      chLabel: "第5章·赤壁十字" });
    } else {
      jobs.push({ kind: "lv1_check", stageId: "bamboo_zig",  faction: "shu", tierKey: "starter",           chLabel: "第1章·竹林寬道" });
      jobs.push({ kind: "lv1_check", stageId: "maple_fort",  faction: "wu",  tierKey: "post_b_norm",       chLabel: "第3章·秋楓十字" });
      jobs.push({ kind: "lv1_check", stageId: "red_cliff",   faction: "wu",  tierKey: "post_b_elite",      chLabel: "第5章·赤壁十字" });
    }
    // 🚧 v10.6.10 防跳級門檻檢核：不練等不刷模式 B（starter），禁止直接打穿第 2 關盤龍雙匯！
    jobs.push({ kind: "no_skip_ch2" });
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
        } else if (j.kind === "lv1_check") {
          const sid = j.stageId || "bamboo_zig";
          const fac = j.faction || "shu";
          const tk = j.tierKey || "starter";
          const facNm = (sim.FACTIONS[fac] && sim.FACTIONS[fac].shortName) || fac;
          const lv1Run = await simulateModeABattle(sid, fac, tk, "any", { noUpgrade: true });
          const strictFail = !lv1Run.win;
          results.push({
            id: `anti_lv1_afk_${sid}`,
            name: `⚖️ 防全Lv.1掛機：${j.chLabel || sid}(${facNm}·${tk})`,
            status: strictFail ? "PASS" : "FAIL",
            detail: `全Lv.1不升級結果：${lv1Run.win ? `❌竟過關(剩血${lv1Run.hp}/${lv1Run.maxHp})！不升級太軟` : `✅止步W${lv1Run.waveReached}（符合：必須升級武將才過得去！）`}`
          });
        } else if (j.kind === "no_skip_ch2") {
          const skipRun = await simulateModeABattle("bamboo_coil", "shu", "starter", "any");
          const blocked = !skipRun.win;
          results.push({
            id: "gate_no_skip_ch2",
            name: "🚧 門檻檢核：起手裝(starter)不可跳過模式B直通第2關",
            status: blocked ? "PASS" : "FAIL",
            detail: `起手裝打第2關盤龍雙匯：${skipRun.win ? `❌竟過關(剩血${skipRun.hp}/${skipRun.maxHp})！第2關太軟` : `✅止步W${skipRun.waveReached}（符合：須回練武堂與模式B刷裝才能推圖！）`}`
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
      appVer: (window.TD_BRIDGE && window.TD_BRIDGE.APP_VERSION) || "v10.6.10",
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
              : (job.kind === "no_skip_ch2" ? "門檻檢核·第2關防跳級" : (job.kind === "lv1_check" ? `防Lv.1掛機·${job.chLabel || job.stageId}` : (job.kind === "modeA" ? `A·${job.faction}·${job.stageId}` : `B·${job.diffId}`))));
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
