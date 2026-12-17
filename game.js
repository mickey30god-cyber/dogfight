/* =========================================================
   犬關羽：墨影塔防 v1.8.1 — 核心引擎
   單一清晰長道 / 9座符文戰術位 / 跨角招式連攜(破甲+引雷+碎盾追擊) / 移動互換
   ========================================================= */
(function () {
  window.onerror = function (msg, url, line) {
    const b = document.getElementById("errBanner");
    if (b) {
      b.style.display = "block";
      b.textContent = "遊戲發生錯誤：" + msg + " (行 " + line + ")";
    }
  };

  const DATA = window.TD_DATA;
  const ART = window.TD_ART;
  const { MAP_W, MAP_H, ECON, RUNES, HEROES, FORGE_ITEMS, ENEMIES, STAGES } = DATA;

  const SAVE_KEY = "dogGuanyu_run_v18";
  const CAMP_KEY = "dogGuanyu_campaign_v18";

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

  let audioCtx = null;
  function playSfx(type) {
    if (!state.soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain); gain.connect(audioCtx.destination);
      if (type === "hit") {
        osc.type = "triangle"; osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.06);
        gain.gain.setValueAtTime(0.055, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now); osc.stop(now + 0.065);
      } else if (type === "crit" || type === "combo") {
        osc.type = "sawtooth"; osc.frequency.setValueAtTime(type === "combo" ? 680 : 540, now);
        osc.frequency.exponentialRampToValueAtTime(170, now + 0.13);
        gain.gain.setValueAtTime(0.09, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.start(now); osc.stop(now + 0.14);
      } else if (type === "coin") {
        osc.type = "sine"; osc.frequency.setValueAtTime(780, now);
        osc.frequency.setValueAtTime(1060, now + 0.05);
        gain.gain.setValueAtTime(0.07, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now); osc.stop(now + 0.15);
      } else if (type === "build" || type === "move") {
        osc.type = "triangle"; osc.frequency.setValueAtTime(360, now);
        osc.frequency.exponentialRampToValueAtTime(680, now + 0.12);
        gain.gain.setValueAtTime(0.085, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.start(now); osc.stop(now + 0.14);
      } else if (type === "wave") {
        osc.type = "sawtooth"; osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(390, now + 0.22);
        gain.gain.setValueAtTime(0.08, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now); osc.stop(now + 0.25);
      }
    } catch (e) {}
  }

  let campaign = { stars: {} };
  try {
    const raw = localStorage.getItem(CAMP_KEY);
    if (raw) campaign = JSON.parse(raw);
  } catch (e) {}
  function saveCampaign() {
    try { localStorage.setItem(CAMP_KEY, JSON.stringify(campaign)); } catch (e) {}
  }

  const state = {
    stageId: "courtyard",
    stage: DATA.getStage("courtyard"),
    gold: ECON.startGold,
    hp: ECON.startHp,
    maxHp: ECON.startHp,
    waveIdx: 0,
    phase: "prep",
    streak: 0,
    leakedThisWave: false,
    speed: 1,
    paused: false,
    soundEnabled: true,
    shakeEnabled: true,
    fps30: false,
    time: 0,
    shakeTime: 0,
    shakePower: 0,
    snackCd: 0,
    snackTimer: 0,
    selectedPadId: null,
    previewHeroId: "guanyu",
    movingTowerId: null,
    drawerMode: "none",
    dpsScope: "wave",
    towers: [],
    enemies: [],
    projectiles: [],
    beams: [],
    skillFx: [],
    particles: [],
    floatTexts: [],
    spawnQueue: [],
    spawnTimer: 0,
    bondLinks: [],
    activeBonds: [],
    waveSnapshot: null,
    nextEntityId: 1,
    totalKills: 0
  };

  const cam = {
    viewW: 400, viewH: 700,
    baseScale: 0.5, zoom: 1.0, scale: 0.5,
    x: 0, y: 0, minZoom: 1.0, maxZoom: 2.35
  };

  function resizeCanvas(resetView) {
    const dpr = Math.min(window.devicePixelRatio || 1, state.fps30 ? 1.5 : 2);
    const rect = document.getElementById("stageWrap").getBoundingClientRect();
    cam.viewW = Math.max(240, rect.width || window.innerWidth);
    cam.viewH = Math.max(300, rect.height || window.innerHeight);
    canvas.width = Math.round(cam.viewW * dpr);
    canvas.height = Math.round(cam.viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const topSafe = cam.viewW <= 520 ? 102 : 78;
    const botSafe = 64;
    const availH = Math.max(200, cam.viewH - topSafe - botSafe);
    const fitW = cam.viewW / MAP_W;
    const fitH = availH / (MAP_H * 0.90);
    cam.baseScale = Math.min(fitW * 0.99, Math.max(fitW * 0.94, fitH));
    cam.scale = cam.baseScale * cam.zoom;

    if (resetView) {
      cam.zoom = 1.0; cam.scale = cam.baseScale;
      cam.x = (cam.viewW - MAP_W * cam.scale) / 2;
      cam.y = topSafe + (availH - MAP_H * cam.scale) / 2;
    }
    clampCam(); updateZoomBtn();
  }

  function clampCam() {
    cam.scale = cam.baseScale * cam.zoom;
    const mw = MAP_W * cam.scale, mh = MAP_H * cam.scale;
    const marginX = 36, marginY = 64;
    cam.x = mw <= cam.viewW ? (cam.viewW - mw) / 2 : Math.min(marginX, Math.max(cam.viewW - mw - marginX, cam.x));
    cam.y = mh <= cam.viewH ? (cam.viewH - mh) / 2 : Math.min(marginY, Math.max(cam.viewH - mh - marginY, cam.y));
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

  function showToast(msg) {
    const box = document.getElementById("toastBox");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toastItem"; el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  // =========================================================
  // 移動／調度角色（整備期免費、戰鬥中 20 肉乾緊急換位＆雙將互換）
  // =========================================================
  function enterMoveMode(towerId) {
    const t = state.towers.find(x => x.id === towerId);
    if (!t) return;
    state.movingTowerId = t.id;
    closeDrawer(true);
    const costNote = state.phase === "prep" ? "（整備期免費）" : `（戰鬥中調度需 🍖${ECON.moveCostBattle}）`;
    moveBannerText.textContent = `🔄 調度【${HEROES[t.heroId].name}】：點目標石座移動或互換 ${costNote}`;
    moveBanner.classList.remove("hidden");
  }

  function cancelMoveMode() {
    state.movingTowerId = null;
    moveBanner.classList.add("hidden");
  }

  function executeMoveToPad(targetPadId) {
    const mover = state.towers.find(x => x.id === state.movingTowerId);
    if (!mover || mover.padId === targetPadId) { cancelMoveMode(); return; }

    const isBattle = state.phase === "battle";
    if (isBattle && state.gold < ECON.moveCostBattle) {
      showToast(`肉乾不足！戰鬥中緊急調度需 🍖${ECON.moveCostBattle}`);
      cancelMoveMode(); return;
    }

    const oldPad = state.stage.pads[mover.padId];
    const newPad = state.stage.pads[targetPadId];
    if (!newPad) { cancelMoveMode(); return; }
    if (isBattle) state.gold -= ECON.moveCostBattle;

    const other = state.towers.find(x => x.padId === targetPadId);
    if (other) {
      other.padId = oldPad.id; other.x = oldPad.x; other.y = oldPad.y;
      addRing(oldPad.x, oldPad.y, 64, "#7ce0ff", 4);
    }

    mover.padId = newPad.id; mover.x = newPad.x; mover.y = newPad.y;
    mover.cd = Math.max(mover.cd, 0.25);
    addRing(newPad.x, newPad.y, 68, "#ffe28a", 4);
    addSparks(newPad.x, newPad.y - 24, "#7ce0ff", 10);

    cancelMoveMode();
    recalcBondsAndStats();
    playSfx("move");
    updateHud();
    autoSave();
    showToast(other
      ? `⇄ 【${HEROES[mover.heroId].name}】與【${HEROES[other.heroId].name}】互換完成！`
      : `🔄 【${HEROES[mover.heroId].name}】移防至【${newPad.tag}】`
    );
  }

  // =========================================================
  // 關卡初始化與快照／存檔
  // =========================================================
  function startStage(stageId, silent) {
    const st = DATA.getStage(stageId);
    state.stageId = st.id; state.stage = st;
    state.gold = st.startGold || ECON.startGold;
    state.hp = ECON.startHp; state.maxHp = ECON.startHp;
    state.waveIdx = 0; state.phase = "prep";
    state.streak = 0; state.leakedThisWave = false;
    state.paused = false; state.snackCd = 0; state.snackTimer = 0;
    state.selectedPadId = null; state.movingTowerId = null;
    moveBanner.classList.add("hidden");
    state.towers = []; state.enemies = []; state.projectiles = [];
    state.beams = []; state.skillFx = []; state.particles = [];
    state.floatTexts = []; state.spawnQueue = [];
    state.waveSnapshot = null; state.totalKills = 0;

    closeDrawer();
    endOverlay.classList.add("hidden");
    modalOverlay.classList.add("hidden");
    recalcBondsAndStats();
    resizeCanvas(true);
    updateHud();
    autoSave();
    if (!silent) showToast(`🚩 出征【${st.name}】`);
  }

  function makeSerializableState() {
    return {
      v: 18,
      stageId: state.stageId,
      gold: Math.floor(state.gold),
      hp: state.hp,
      waveIdx: state.waveIdx,
      streak: state.streak,
      totalKills: state.totalKills,
      towers: state.towers.map(t => ({
        padId: t.padId, heroId: t.heroId, level: t.level, branch: t.branch,
        targetMode: t.targetMode, forge: { ...t.forge }, spent: t.spent,
        fought: t.fought, totalDmg: Math.round(t.totalDmg), kills: t.kills
      }))
    };
  }

  function applySerializableState(obj) {
    if (!obj || !obj.stageId) return false;
    const st = DATA.getStage(obj.stageId);
    state.stageId = st.id; state.stage = st;
    state.gold = Number(obj.gold) || st.startGold;
    state.hp = Number(obj.hp) || ECON.startHp;
    state.waveIdx = Math.max(0, Math.min(st.waves.length - 1, Number(obj.waveIdx) || 0));
    state.streak = Number(obj.streak) || 0;
    state.totalKills = Number(obj.totalKills) || 0;
    state.phase = "prep"; state.leakedThisWave = false;
    state.movingTowerId = null; moveBanner.classList.add("hidden");
    state.enemies = []; state.projectiles = []; state.beams = [];
    state.skillFx = []; state.particles = []; state.floatTexts = [];
    state.spawnQueue = []; state.snackCd = 0; state.snackTimer = 0;
    state.towers = [];

    if (Array.isArray(obj.towers)) {
      for (const td of obj.towers) {
        const pad = st.pads[td.padId];
        if (!pad || !HEROES[td.heroId]) continue;
        state.towers.push(createTowerInstance(pad, td.heroId, td));
      }
    }
    recalcBondsAndStats();
    resizeCanvas(true);
    updateHud();
    closeDrawer();
    endOverlay.classList.add("hidden");
    return true;
  }

  function autoSave() {
    try {
      const snap = state.phase === "battle" && state.waveSnapshot ? state.waveSnapshot : makeSerializableState();
      localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
    } catch (e) {}
  }

  function exportSaveCode() {
    const snap = state.phase === "battle" && state.waveSnapshot ? state.waveSnapshot : makeSerializableState();
    return "DG18-" + btoa(unescape(encodeURIComponent(JSON.stringify(snap))));
  }

  function importSaveCode(code) {
    try {
      const clean = code.trim().replace(/^DG1[678]-/, "");
      const obj = JSON.parse(decodeURIComponent(escape(atob(clean))));
      if (applySerializableState(obj)) {
        autoSave(); showToast("💾 跨端存檔讀取成功！"); return true;
      }
    } catch (e) {}
    showToast("❌ 序號格式無效，請確認完整複製");
    return false;
  }

  function retryCurrentWave() {
    if (!state.waveSnapshot) { showToast("目前沒有可回溯的本波快照"); return; }
    applySerializableState(state.waveSnapshot);
    showToast(`⏪ 已回溯至第 ${state.waveIdx + 1} 波開戰前`);
  }

  // =========================================================
  // 犬將建置、符文石座加成、鄰位羈絆與明確輔助連線
  // =========================================================
  function createTowerInstance(pad, heroId, restore) {
    const h = HEROES[heroId];
    return {
      id: state.nextEntityId++,
      padId: pad.id, x: pad.x, y: pad.y, heroId,
      level: restore ? restore.level : 1,
      branch: restore ? restore.branch : null,
      targetMode: restore ? (restore.targetMode || "first") : (heroId === "lubu" ? "special" : "first"),
      forge: restore ? { ...restore.forge } : { str: 0, agi: 0, luk: 0, eye: 0 },
      spent: restore ? restore.spent : h.cost,
      fought: restore ? !!restore.fought : false,
      cd: 0, atkCount: 0, atkAnim: 0, facing: 1,
      waveDmg: 0, totalDmg: restore ? (restore.totalDmg || 0) : 0,
      kills: restore ? (restore.kills || 0) : 0,
      recentHits: [], frenzyTimer: 0,
      rampTargetId: null, rampStacks: 0,
      buffs: [],
      effDmg: h.dmg, effRate: h.rate, effRange: h.range, effAuraRange: h.range,
      effCrit: h.crit, effCritMult: 1.9, effArmorBreak: h.armorBreak || 0,
      canSeeStealth: !!h.trueSight, adjTaoyuan: false, adjLubuExec: h.executePct || 0,
      shieldBonusMult: 1.0, chokeMult: 1.0
    };
  }

  function recalcBondsAndStats() {
    const towers = state.towers;
    const links = [];
    const activeBadges = [];

    const adjMap = new Map();
    for (const t of towers) adjMap.set(t.id, []);
    for (let i = 0; i < towers.length; i++) {
      for (let j = i + 1; j < towers.length; j++) {
        const a = towers[i], b = towers[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) <= ECON.adjDist) {
          adjMap.get(a.id).push(b); adjMap.get(b.id).push(a);
        }
      }
    }

    // 預先算好劉備光環半徑（站 ✨ 聚靈台直接擴大 25%！）
    for (const t of towers) {
      if (t.heroId === "liubei") {
        const pad = state.stage.pads[t.padId];
        const nexusMult = pad && pad.rune === "nexus" ? 1.25 : 1.0;
        const brMult = t.branch === "A" ? 1.15 : 1.0;
        t.effAuraRange = HEROES.liubei.range * nexusMult * brMult;
      }
    }

    const hasHero = (id) => towers.some(t => t.heroId === id);
    const taoyuanAll = hasHero("guanyu") && hasHero("zhangfei") && hasHero("liubei");

    let taoyuanGold = false;
    if (taoyuanAll) {
      for (const t of towers) {
        if (["guanyu", "zhangfei", "liubei"].includes(t.heroId)) {
          for (const nb of adjMap.get(t.id)) {
            if (["guanyu", "zhangfei", "liubei"].includes(nb.heroId) && nb.heroId !== t.heroId) {
              taoyuanGold = true;
              if (t.id < nb.id) links.push({ x1: t.x, y1: t.y, x2: nb.x, y2: nb.y, color: "#f6c95b", thick: 4.5 });
            }
          }
        }
      }
      activeBadges.push({
        text: taoyuanGold ? "🍑 桃園金絆(+24%攻/+12%暴+連攜)" : "🍑 桃園結義(全體+14%攻)",
        gold: taoyuanGold
      });
    }

    const tigerIds = new Set();
    const tigerSet = ["guanyu", "zhaoyun", "zhangfei"];
    for (const t of towers) {
      if (!tigerSet.includes(t.heroId)) continue;
      for (const nb of adjMap.get(t.id)) {
        if (tigerSet.includes(nb.heroId) && nb.heroId !== t.heroId) {
          tigerIds.add(t.id); tigerIds.add(nb.id);
          if (t.id < nb.id) links.push({ x1: t.x, y1: t.y, x2: nb.x, y2: nb.y, color: "#4dd19c", thick: 3.8 });
        }
      }
    }
    if (tigerIds.size >= 2) {
      activeBadges.push({ text: "🐯 蜀漢虎將·鄰位(速+18% 破盾+30%)", gold: true });
    }

    const wolongIds = new Set();
    for (const t of towers) {
      if (t.heroId !== "zhuge") continue;
      const nbs = adjMap.get(t.id);
      if (nbs.length > 0) {
        wolongIds.add(t.id);
        for (const nb of nbs) {
          wolongIds.add(nb.id);
          links.push({ x1: t.x, y1: t.y, x2: nb.x, y2: nb.y, color: "#5bc0ff", thick: 3.5 });
        }
      }
    }
    if (wolongIds.size >= 2) {
      activeBadges.push({ text: "⚡ 臥龍神算·鄰位(雷+22% 共享反隱)", gold: false });
    }

    let lubuBadge = null;
    for (const t of towers) {
      if (t.heroId !== "lubu") continue;
      const nbs = adjMap.get(t.id);
      if (nbs.some(nb => nb.heroId === "liubei")) lubuBadge = "⚔️ 奉先受鼓舞(斬殺28%)";
      else if (nbs.length === 0) lubuBadge = "🔥 獨行無雙(呂布+30%速)";
    }
    if (lubuBadge) activeBadges.push({ text: lubuBadge, gold: true });

    // 計算每座塔的最終數值、符文地形加成與明確 Buff 列表
    for (const t of towers) {
      const h = HEROES[t.heroId];
      const pad = state.stage.pads[t.padId];
      const runeId = pad ? pad.rune : "normal";
      const buffs = [];

      const lvMult = 1 + (t.level - 1) * 0.30;
      let dmg = h.dmg * lvMult * (1 + t.forge.str * 0.18);
      let rate = h.rate * (1 + (t.level - 1) * 0.06) * (1 + t.forge.agi * 0.14);
      let range = h.range * (1 + (t.level - 1) * 0.03) * (1 + t.forge.eye * 0.11);
      let crit = h.crit + t.forge.luk * 0.07;
      let critMult = 1.9 + t.forge.luk * 0.18;
      let armorBreak = h.armorBreak || 0;
      let canSee = !!h.trueSight || t.forge.eye >= 2;
      let execPct = h.executePct || 0;
      let shieldBonusMult = 1.0;
      let chokeMult = 1.0;

      // 符文戰術石座地形加成！
      if (runeId === "vanguard") {
        shieldBonusMult += 0.35;
        armorBreak = Math.min(0.85, armorBreak + 0.15);
        buffs.push({ cls: "", text: "⚔️ 破陣地形 碎盾＆破甲+35%" });
      } else if (runeId === "watch") {
        range *= 1.22;
        buffs.push({ cls: "blue", text: "👁️ 瞭望高台 射程+22%" });
      } else if (runeId === "swift") {
        rate *= 1.18;
        buffs.push({ cls: "jade", text: "💨 疾風地形 攻速+18%" });
      } else if (runeId === "nexus") {
        rate *= 1.12;
        buffs.push({ cls: "", text: "✨ 聚靈中樞 光環+25%/速+12%" });
      } else if (runeId === "lone") {
        critMult += 0.35;
        buffs.push({ cls: "red", text: "🔥 孤峰地形 暴傷+35%" });
      } else if (runeId === "choke") {
        chokeMult = 1.25;
        buffs.push({ cls: "red", text: "💥 咽喉地形 暈眩＆減療+25%" });
      }

      if (t.branch === "A") {
        if (t.heroId === "guanyu") { crit += 0.18; critMult += 0.40; }
        if (t.heroId === "zhaoyun") { rate *= 1.30; }
        if (t.heroId === "zhuge") { dmg *= 1.35; }
        if (t.heroId === "lubu") { execPct = 0.28; }
      } else if (t.branch === "B") {
        if (t.heroId === "guanyu") { armorBreak = Math.min(0.85, armorBreak + 0.20); }
        if (t.heroId === "zhaoyun") { range *= 1.22; }
        if (t.heroId === "zhuge") { range *= 1.25; }
        if (t.heroId === "lubu") { critMult += 0.60; shieldBonusMult += 0.8; }
      }

      // 劉備仁德光環（加上明確金色輔助線！）
      let bestLbAtk = 0, bestLbSpd = 0, bestLbCrit = 0;
      for (const lb of towers) {
        if (lb.heroId === "liubei" && lb.id !== t.id) {
          if (Math.hypot(lb.x - t.x, lb.y - t.y) <= lb.effAuraRange) {
            bestLbAtk = Math.max(bestLbAtk, lb.branch === "A" ? 0.45 : 0.30);
            bestLbSpd = Math.max(bestLbSpd, lb.branch === "A" ? 0.32 : 0.22);
            if (lb.branch === "A") bestLbCrit = 0.12;
            links.push({ x1: lb.x, y1: lb.y, x2: t.x, y2: t.y, color: "#ffd24c", thick: 2.8 });
          }
        }
      }
      if (bestLbAtk > 0) {
        dmg *= (1 + bestLbAtk);
        rate *= (1 + bestLbSpd);
        crit += bestLbCrit;
        buffs.push({
          cls: "",
          text: `✨ 劉備仁德 +${Math.round(bestLbAtk * 100)}%攻/+${Math.round(bestLbSpd * 100)}%速` + (bestLbCrit ? `/+${Math.round(bestLbCrit * 100)}%暴` : "")
        });
      }

      if (taoyuanAll) {
        dmg *= taoyuanGold ? 1.24 : 1.14;
        if (taoyuanGold) crit += 0.12;
        buffs.push({ cls: "", text: taoyuanGold ? "🍑 桃園金絆 +24%攻/+12%暴" : "🍑 桃園結義 +14%攻" });
      }
      t.adjTaoyuan = taoyuanGold && (t.heroId === "guanyu" || t.heroId === "zhangfei");

      if (tigerIds.has(t.id)) {
        rate *= 1.18; shieldBonusMult += 0.30;
        buffs.push({ cls: "jade", text: "🐯 蜀漢虎將 +18%速/+30%破盾" });
      }

      if (wolongIds.has(t.id)) {
        if (t.heroId === "zhuge") {
          dmg *= 1.22;
          buffs.push({ cls: "blue", text: "⚡ 臥龍神算 雷傷+22%" });
        } else {
          rate *= 1.15; canSee = true;
          buffs.push({ cls: "blue", text: "⚡ 臥龍輔助 +15%速/共享反隱" });
        }
      }

      if (t.heroId === "lubu") {
        const nbs = adjMap.get(t.id);
        if (nbs.some(nb => nb.heroId === "liubei")) {
          execPct = Math.max(execPct, 0.28);
          buffs.push({ cls: "red", text: "⚔️ 奉先受鼓舞 斬殺28%" });
        } else if (nbs.length === 0) {
          rate *= 1.30;
          buffs.push({ cls: "red", text: "🔥 獨行無雙 +30%攻速" });
        }
      }

      t.buffs = buffs;
      t.effDmg = dmg; t.effRate = rate; t.effRange = range;
      t.effCrit = Math.min(0.88, crit); t.effCritMult = critMult;
      t.effArmorBreak = armorBreak; t.canSeeStealth = canSee;
      t.adjLubuExec = execPct; t.shieldBonusMult = shieldBonusMult;
      t.chokeMult = chokeMult;
    }

    state.bondLinks = links;
    state.activeBonds = activeBadges;
    renderBondBar();
  }

  // =========================================================
  // 波次與經濟利息
  // =========================================================
  function calcInterestPreview() {
    const cap = state.leakedThisWave
      ? ECON.leakInterestCap
      : Math.min(ECON.maxInterestCap, ECON.baseInterestCap + state.streak * ECON.streakCapStep);
    const rate = state.leakedThisWave ? ECON.leakInterestRate : ECON.baseInterestRate;
    return { gain: Math.min(cap, Math.floor(state.gold * rate)), cap };
  }

  function calcEarlyBonus() {
    if (state.phase !== "battle") return 0;
    if (state.waveIdx >= state.stage.waves.length - 1) return 0;
    if (state.spawnQueue.length > 4) return 0;
    const alive = state.enemies.filter(e => !e.dead).length;
    if (alive <= 0) return 0;
    return Math.min(ECON.earlyMaxBonus, 20 + state.waveIdx * 3 + alive * 4);
  }

  function settleWaveReward(wasEarly) {
    const { gain } = calcInterestPreview();
    let perfect = 0;
    if (!state.leakedThisWave) {
      state.streak++;
      perfect = ECON.perfectBonusBase + state.waveIdx * 2;
    } else {
      state.streak = 0;
    }
    let liubeiBonus = 0;
    for (const t of state.towers) if (t.heroId === "liubei" && t.branch === "B") liubeiBonus += 30;
    const total = gain + perfect + liubeiBonus;
    if (total > 0) {
      state.gold += total;
      showToast(
        `${wasEarly ? "⚡ 提早結算" : "💰 波次結算"}：利息 +🍖${gain}` +
        (perfect ? ` · 無傷 +🍖${perfect}` : "") +
        (liubeiBonus ? ` · 漢室財源 +🍖${liubeiBonus}` : "")
      );
      playSfx("coin");
    }
    state.leakedThisWave = false;
  }

  function launchWave(isEarly) {
    if (state.phase === "over") return;
    cancelMoveMode();
    if (isEarly) {
      const bonus = calcEarlyBonus();
      if (bonus <= 0) return;
      state.gold += bonus;
      settleWaveReward(true);
      state.waveIdx++;
      showToast(`⚡ 提前迎戰第 ${state.waveIdx + 1} 波！搶得賞金 +🍖${bonus}`);
    } else {
      if (state.phase !== "prep") return;
      state.waveSnapshot = makeSerializableState();
      for (const t of state.towers) { t.waveDmg = 0; t.fought = true; }
      state.leakedThisWave = false;
    }

    const waveDef = state.stage.waves[state.waveIdx];
    if (!waveDef) return;
    for (const g of waveDef.groups) {
      for (let i = 0; i < g.n; i++) {
        state.spawnQueue.push({ type: g.t, delay: i === 0 ? 0.32 : g.iv });
      }
    }
    state.phase = "battle";
    state.spawnTimer = 0.25;
    playSfx("wave");
    updateHud();
    autoSave();
  }

  function spawnEnemy(type) {
    const def = ENEMIES[type];
    const p0 = state.stage.path[0];
    const waveScale = Math.pow(1.135, state.waveIdx) * (state.stageId === "bathhouse" ? 1.12 : 1.0);
    const maxHp = Math.round(def.hp * waveScale);
    const maxShield = def.shield ? Math.round(def.shield * waveScale) : 0;
    state.enemies.push({
      id: state.nextEntityId++,
      type, x: p0.x, y: p0.y, wp: 1, facing: 1,
      hp: maxHp, maxHp, shield: maxShield, maxShield,
      speed: def.speed, armor: def.armor || 0, magRes: def.magRes || 0,
      armorBrokenTimer: 0, armorBreakVal: 0,
      shockTimer: 0, shockSource: null, // 諸葛亮【感電】連攜標記！
      stealth: !!def.stealth, revealed: false, revealTimer: 0,
      healer: !!def.healer, healCd: 2.0,
      slowTimer: 0, slowFactor: 0,
      stunTimer: 0, antiHealTimer: 0, antiHealPct: 0,
      vulnTimer: 0, vulnMult: 1, bleedTimer: 0, bleedDps: 0,
      hitFlash: 0, onSlip: false, enraged: false,
      progress: 0, dead: false
    });
  }

  function triggerSnack() {
    if (state.snackCd > 0 || state.phase === "over") return;
    const hasLiubeiA = state.towers.some(t => t.heroId === "liubei" && t.branch === "A");
    state.snackCd = hasLiubeiA ? Math.round(ECON.snackCooldown * 0.75) : ECON.snackCooldown;
    state.snackTimer = ECON.snackDuration;
    for (const e of state.enemies) {
      if (!e.dead && e.stealth) {
        e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 6.0);
        addFloatText(e.x, e.y - 54, "👁️ 破隱!", "#75d5ff", 14, true);
      }
    }
    addRing(400, 500, 340, "#ffaa44", 5);
    triggerShake(6);
    playSfx("wave");
    showToast("🥩 主公灑肉乾！全軍攻速 +55% 並炸出全場隱形刺客！");
    updateHud();
  }

  // =========================================================
  // 戰鬥運算＋跨角招式連攜（破甲痛擊 / 感電引雷 / 碎盾呂布追擊）
  // =========================================================
  function triggerShake(power) {
    if (!state.shakeEnabled) return;
    state.shakeTime = 0.22;
    state.shakePower = Math.max(state.shakePower, power);
  }

  function addFloatText(x, y, text, color, size, big) {
    state.floatTexts.push({
      x: x + (Math.random() - 0.5) * 22, y,
      vx: (Math.random() - 0.5) * 24, vy: big ? -58 : -40,
      text, color, size: size || 14, big: !!big,
      life: big ? 0.95 : 0.72, maxLife: big ? 0.95 : 0.72
    });
  }

  function addRing(x, y, r, color, lineWidth) {
    state.particles.push({ x, y, r, color, lineWidth: lineWidth || 3, ring: true, life: 0.34, maxLife: 0.34 });
  }

  function addSparks(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2, spd = 40 + Math.random() * 95;
      state.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 20,
        r: 3 + Math.random() * 3.5, color,
        life: 0.32 + Math.random() * 0.22, maxLife: 0.54
      });
    }
  }

  // 連攜 3：任何友軍敲爆護盾瞬間，場上呂布跨場免費補落「無雙追擊戟」！
  function triggerLubuShieldFollowup(enemy) {
    if (enemy.dead) return;
    const lubu = state.towers.find(t => t.heroId === "lubu");
    if (!lubu) return;
    state.beams.push({
      x1: enemy.x, y1: enemy.y - 210, x2: enemy.x, y2: enemy.y - 20,
      color: "#ff3355", width: 7, jagged: false, life: 0.28, maxLife: 0.28
    });
    state.skillFx.push({
      kind: "halberdCross", x: enemy.x, y: enemy.y - 28,
      radius: 58, life: 0.35, maxLife: 0.35
    });
    addFloatText(enemy.x, enemy.y - 88, "⚔️ 破盾連攜・呂布追擊!", "#ff5c72", 15.5, true);
    playSfx("combo");
    damageEnemy(enemy, lubu.effDmg * 0.95, "true", lubu, true, { noCombo: true });
  }

  function damageEnemy(e, rawDmg, dmgType, tower, isCrit, opts) {
    if (e.dead) return;
    opts = opts || {};
    let dmg = rawDmg;

    // 連攜 1：趙雲／張飛命中「關羽破甲」目標觸發 +25% 碎甲痛擊！
    if (tower && (tower.heroId === "zhaoyun" || tower.heroId === "zhangfei") && e.armorBrokenTimer > 0) {
      dmg *= 1.25;
    }
    if (e.vulnTimer > 0) dmg *= e.vulnMult;
    if (e.onSlip && dmgType === "lightning") dmg *= 1.45;
    if (tower && tower.heroId === "lubu" && (ENEMIES[e.type].boss || ENEMIES[e.type].special)) {
      dmg *= 1.35;
    }

    // 護盾判定
    if (e.shield > 0) {
      let shieldDmg = dmg * (tower ? tower.shieldBonusMult : 1.0);
      if (dmgType === "true" || isCrit || opts.shredShield) {
        shieldDmg *= isCrit ? 1.65 : 1.4;
      } else if (dmgType === "phys") {
        const minChip = (tower && tower.heroId === "zhaoyun") ? e.maxShield * 0.075 : e.maxShield * 0.04;
        shieldDmg = Math.max(minChip, shieldDmg * 0.45);
      }
      e.shield -= shieldDmg;
      if (e.shield <= 0) {
        const overflow = -e.shield;
        e.shield = 0;
        e.stunTimer = Math.max(e.stunTimer, 0.72);
        addRing(e.x, e.y - 32, 58, "#7be0ff", 4.5);
        addFloatText(e.x, e.y - 68, "💥 碎盾暈眩!", "#7be0ff", 16, true);
        triggerShake(5.5);
        if (overflow > 0) e.hp -= overflow * 0.5;
        // 觸發呂布跨場追擊連攜！
        if (!opts.noCombo && tower && tower.heroId !== "lubu") {
          triggerLubuShieldFollowup(e);
        }
      } else {
        e.hitFlash = 0.08;
        addFloatText(e.x, e.y - 54, `🛡️-${Math.round(shieldDmg)}`, "#7ce0ff", 13, false);
        recordDamage(tower, shieldDmg);
        return;
      }
    } else {
      if (dmgType === "phys" && e.armor > 0) {
        const effArmor = Math.max(0, e.armor * (1 - (e.armorBrokenTimer > 0 ? e.armorBreakVal : 0)));
        dmg *= (1 - effArmor);
      } else if (dmgType === "lightning" && e.magRes > 0) {
        dmg *= (1 - e.magRes);
      }
      e.hp -= dmg;
    }

    e.hitFlash = 0.08;
    recordDamage(tower, dmg);

    // 連攜 2：物理犬將擊中「諸葛亮感電」敵軍 → 引爆範圍⚡引雷炸裂！
    if (!opts.noCombo && dmgType === "phys" && e.shockTimer > 0 && !e.dead) {
      e.shockTimer = 0; // 消耗感電引爆
      const src = e.shockSource || tower;
      const burstDmg = (src ? src.effDmg : 36) * (e.onSlip ? 1.45 : 1.0) * 1.15;
      state.skillFx.push({ kind: "shockBurst", x: e.x, y: e.y - 24, radius: 74, life: 0.28, maxLife: 0.28 });
      addFloatText(e.x, e.y - 74, "⚡ 引雷連攜!", "#7be8ff", 15, true);
      playSfx("combo");
      for (const oe of state.enemies) {
        if (!oe.dead && Math.hypot(oe.x - e.x, oe.y - e.y) <= 74) {
          damageEnemy(oe, burstDmg, "lightning", src, false, { silent: true, noCombo: true });
        }
      }
    }

    // Boss 半血狂暴階段
    if (ENEMIES[e.type].boss && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.enraged = true;
      e.speed *= 1.28;
      e.shield += Math.round(e.maxShield * 0.35);
      addRing(e.x, e.y - 30, 88, "#ff3b5c", 5);
      addFloatText(e.x, e.y - 90, "🔥 頭目狂暴！再生護盾", "#ff5268", 16, true);
      triggerShake(8);
    }

    // 呂布殘血斬殺
    if (tower && tower.adjLubuExec > 0 && e.hp > 0) {
      if (!ENEMIES[e.type].boss && e.hp / e.maxHp <= tower.adjLubuExec) {
        e.hp = 0;
        addFloatText(e.x, e.y - 72, "⚔️ 斬殺!", "#ff4d5a", 18, true);
        triggerShake(7);
        if (tower.branch === "A") tower.frenzyTimer = 3.5;
      }
    }

    const col = isCrit ? "#ffd859"
      : dmgType === "lightning" ? "#66d9ff"
      : dmgType === "true" ? "#ff5c6a"
      : dmgType === "bleed" ? "#d580ff" : "#fff9ec";
    addFloatText(e.x, e.y - 46, (isCrit ? "暴 " : "") + Math.round(dmg), col, isCrit ? 18 : 13.5, isCrit);
    if (isCrit) { playSfx("crit"); triggerShake(4.2); }
    else if (!opts.silent) playSfx("hit");

    if (e.hp <= 0) killEnemy(e, tower);
  }

  function recordDamage(tower, amount) {
    if (!tower || amount <= 0) return;
    tower.waveDmg += amount; tower.totalDmg += amount;
    tower.recentHits.push({ t: state.time, dmg: amount });
  }

  function killEnemy(e, killer) {
    if (e.dead) return;
    e.dead = true;
    state.totalKills++;
    if (killer) killer.kills++;

    let reward = ENEMIES[e.type].gold;
    for (const lb of state.towers) {
      if (lb.heroId === "liubei" && Math.hypot(lb.x - e.x, lb.y - e.y) <= lb.effAuraRange) {
        reward += lb.branch === "B" ? 8 : 4;
      }
    }
    state.gold += reward;
    addFloatText(e.x, e.y - 30, `+🍖${reward}`, "#ffdf6e", 13, false);
    addSparks(e.x, e.y - 28, ENEMIES[e.type].boss ? "#ff8844" : "#f6c95b", ENEMIES[e.type].boss ? 24 : 8);
    if (ENEMIES[e.type].boss) {
      triggerShake(11);
      showToast(`🏆 擊敗【${ENEMIES[e.type].name}】！賞金 +🍖${reward}`);
    }
  }

  function pickTarget(t) {
    const cands = [];
    for (const e of state.enemies) {
      if (e.dead) continue;
      if (e.stealth && !e.revealed && !t.canSeeStealth) continue;
      if (Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) cands.push(e);
    }
    if (!cands.length) return null;

    if (t.targetMode === "special") {
      const specs = cands.filter(e => ENEMIES[e.type].special || ENEMIES[e.type].boss);
      if (specs.length) {
        specs.sort((a, b) => (ENEMIES[b.type].healer ? 1 : 0) - (ENEMIES[a.type].healer ? 1 : 0) || b.progress - a.progress);
        return specs[0];
      }
    }
    if (t.targetMode === "strong") { cands.sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield)); return cands[0]; }
    if (t.targetMode === "weak") { cands.sort((a, b) => (a.hp + a.shield) - (b.hp + b.shield)); return cands[0]; }
    cands.sort((a, b) => b.progress - a.progress);
    return cands[0];
  }

  function fireTower(t, target) {
    const h = HEROES[t.heroId];
    t.atkCount++; t.atkAnim = 1.0;
    t.facing = target.x >= t.x ? 1 : -1;

    const isCrit = Math.random() < t.effCrit;
    const baseDmg = t.effDmg * (isCrit ? t.effCritMult : 1);
    const aimAngle = Math.atan2((target.y - 28) - (t.y - 44), target.x - t.x);

    if (t.heroId === "guanyu") {
      const isDragon = t.atkCount % 3 === 0;
      const rad = (h.splash + (t.branch === "B" ? 22 : 0)) * (isDragon ? 1.32 : 1.0);
      state.skillFx.push({
        kind: "crescent", x: target.x, y: target.y - 26, angle: aimAngle,
        radius: rad * 0.72, dragon: isDragon, life: 0.30, maxLife: 0.30
      });
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          const isMain = e.id === target.id;
          e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 5.5);
          e.armorBreakVal = Math.max(e.armorBreakVal, t.effArmorBreak || 0.50);
          if (t.branch === "B") { e.slowTimer = Math.max(e.slowTimer, 2.4); e.slowFactor = Math.max(e.slowFactor, 0.28); }
          const dtype = (isDragon && t.branch === "A") ? "true" : "phys";
          const mult = isDragon ? (isMain ? 1.45 : 1.0) : (isMain ? 1.0 : 0.70);
          damageEnemy(e, baseDmg * mult, dtype, t, isCrit && isMain, { silent: !isMain, shredShield: isDragon });
        }
      }
      if (isDragon) {
        addRing(target.x, target.y - 24, rad, "#4dffaa", 4);
        if (t.adjTaoyuan) addFloatText(t.x, t.y - 110, "🐉 桃園青龍連攜!", "#90ffca", 14, true);
      }
      return;
    }

    if (t.heroId === "zhaoyun") {
      if (t.rampTargetId === target.id) t.rampStacks = Math.min(8, t.rampStacks + 1);
      else { t.rampTargetId = target.id; t.rampStacks = 0; }

      const distToTgt = Math.hypot(target.x - t.x, (target.y - 28) - (t.y - 44));
      state.skillFx.push({
        kind: "spearThrust", x: t.x, y: t.y - 44, angle: aimAngle,
        len: Math.max(90, distToTgt + 48), life: 0.18, maxLife: 0.18
      });

      const maxPierce = (h.pierce || 3) + (t.branch === "A" ? 2 : 0);
      let hitCount = 0;
      const ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
      for (const e of state.enemies) {
        if (e.dead || hitCount >= maxPierce) continue;
        const rx = e.x - t.x, ry = (e.y - 28) - (t.y - 44);
        const proj = rx * ux + ry * uy;
        const perp = Math.abs(rx * (-uy) + ry * ux);
        if (e.id === target.id || (proj > 0 && proj <= distToTgt + 85 && perp <= 40)) {
          if (t.branch === "B") { e.vulnTimer = Math.max(e.vulnTimer, 2.8); e.vulnMult = Math.max(e.vulnMult, 1.35); }
          damageEnemy(e, baseDmg * (hitCount === 0 ? 1 : 0.78), "phys", t, isCrit && hitCount === 0, { silent: hitCount > 0 });
          hitCount++;
        }
      }
      return;
    }

    if (t.heroId === "zhangfei") {
      const rad = h.splash * (t.branch === "B" ? 1.30 : 1.0);
      state.skillFx.push({
        kind: "groundSlam", x: target.x, y: target.y - 8, radius: rad,
        seed: Math.random() * 3, life: 0.36, maxLife: 0.36
      });
      triggerShake(4.8);
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          e.antiHealTimer = Math.max(e.antiHealTimer, 5.0 * t.chokeMult);
          e.antiHealPct = Math.max(e.antiHealPct, Math.min(1.0, (t.branch === "B" ? 1.0 : 0.80) * t.chokeMult));
          const stunP = Math.min(0.75, (t.branch === "A" ? 0.48 : h.stunChance) * t.chokeMult);
          if (Math.random() < stunP) e.stunTimer = Math.max(e.stunTimer, (t.branch === "A" ? 1.0 : 0.75) * t.chokeMult);
          if (t.branch === "B") { e.bleedTimer = 5.0; e.bleedDps = t.effDmg * 0.32; }
          damageEnemy(e, baseDmg * (e.id === target.id ? 1 : 0.75), "phys", t, isCrit && e.id === target.id, { silent: e.id !== target.id });
        }
      }
      if ((t.branch === "A" || t.adjTaoyuan) && t.atkCount % 3 === 0) {
        addRing(t.x, t.y, t.effRange, "#ff8b4d", 4.5);
        for (const e of state.enemies) {
          if (!e.dead && e.stealth && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) {
            e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 5.0);
          }
        }
      }
      return;
    }

    if (t.heroId === "zhuge") {
      const maxChain = h.chain + (t.branch === "A" ? 2 : 0);
      const hitSet = new Set();
      let cur = target, prevX = t.x, prevY = t.y - 48;
      for (let i = 0; i < maxChain && cur; i++) {
        hitSet.add(cur.id);
        state.beams.push({
          x1: prevX, y1: prevY, x2: cur.x, y2: cur.y - 32,
          color: cur.onSlip ? "#aef6ff" : "#52c7ff",
          width: cur.onSlip ? 5.5 : 3.8, jagged: true, life: 0.24, maxLife: 0.24
        });
        cur.slowTimer = Math.max(cur.slowTimer, 2.8);
        cur.slowFactor = Math.max(cur.slowFactor, t.branch === "B" ? 0.42 : 0.34);
        // 掛上【感電】連攜標記，讓任何物理隊友命中時引爆引雷炸裂！
        cur.shockTimer = Math.max(cur.shockTimer, 4.0);
        cur.shockSource = t;
        if (t.branch === "B") { cur.vulnTimer = Math.max(cur.vulnTimer, 3.4); cur.vulnMult = Math.max(cur.vulnMult, 1.30); }
        if (cur.onSlip && t.branch === "A") cur.stunTimer = Math.max(cur.stunTimer, 0.48);
        damageEnemy(cur, baseDmg * (i === 0 ? 1 : 0.80), "lightning", t, isCrit && i === 0, { silent: i > 0 });

        prevX = cur.x; prevY = cur.y - 32;
        let next = null, bestD = 185;
        for (const e of state.enemies) {
          if (e.dead || hitSet.has(e.id)) continue;
          const d = Math.hypot(e.x - cur.x, e.y - cur.y);
          if (d < bestD) { bestD = d; next = e; }
        }
        cur = next;
      }
      return;
    }

    if (t.heroId === "lubu") {
      state.beams.push({
        x1: target.x, y1: target.y - 190, x2: target.x, y2: target.y - 20,
        color: "#ff3355", width: 6, jagged: false, life: 0.22, maxLife: 0.22
      });
      state.skillFx.push({
        kind: "halberdCross", x: target.x, y: target.y - 28,
        radius: t.branch === "B" ? 68 : 48, life: 0.32, maxLife: 0.32
      });
      damageEnemy(target, baseDmg, "true", t, isCrit, { shredShield: true });
      if (t.branch === "B") {
        addRing(target.x, target.y - 24, 66, "#ff3b5c", 4);
        for (const e of state.enemies) {
          if (!e.dead && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 66) {
            damageEnemy(e, baseDmg * 0.55, "true", t, false, { silent: true, shredShield: true });
          }
        }
      }
      return;
    }

    if (t.atkCount % 3 === 0) {
      state.skillFx.push({
        kind: "benevolenceWave", x: t.x, y: t.y,
        radius: t.effAuraRange * 0.92, life: 0.55, maxLife: 0.55
      });
    }
    state.projectiles.push({
      x: t.x, y: t.y - 44, target, tx: target.x, ty: target.y - 28,
      speed: 500, color: h.color, size: 5, dmg: baseDmg, dmgType: "phys",
      isCrit, tower: t, trail: [{ x: t.x, y: t.y - 44 }]
    });
  }

  function updateSimulation(dt) {
    if (state.paused || state.phase === "over") return;
    const step = dt * state.speed;
    state.time += step;

    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (state.snackCd > 0) state.snackCd = Math.max(0, state.snackCd - step);
    if (state.snackTimer > 0) state.snackTimer = Math.max(0, state.snackTimer - step);

    if (state.phase === "battle" && state.spawnQueue.length > 0) {
      state.spawnTimer -= step;
      if (state.spawnTimer <= 0) {
        const nxt = state.spawnQueue.shift();
        spawnEnemy(nxt.type);
        state.spawnTimer = state.spawnQueue.length > 0 ? state.spawnQueue[0].delay : 0;
      }
    }

    const path = state.stage.path;
    const slipZones = state.stage.slipZones || [];

    for (const e of state.enemies) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) { e.slowTimer -= step; if (e.slowTimer <= 0) e.slowFactor = 0; }
      if (e.armorBrokenTimer > 0) { e.armorBrokenTimer -= step; if (e.armorBrokenTimer <= 0) e.armorBreakVal = 0; }
      if (e.shockTimer > 0) { e.shockTimer -= step; if (e.shockTimer <= 0) e.shockSource = null; }
      if (e.antiHealTimer > 0) { e.antiHealTimer -= step; if (e.antiHealTimer <= 0) e.antiHealPct = 0; }
      if (e.vulnTimer > 0) { e.vulnTimer -= step; if (e.vulnTimer <= 0) e.vulnMult = 1; }
      if (e.revealTimer > 0) { e.revealTimer -= step; if (e.revealTimer <= 0) e.revealed = false; }

      if (e.stealth && !e.revealed) {
        for (const t of state.towers) {
          if (t.canSeeStealth && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) {
            e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 1.2); break;
          }
        }
      }

      if (e.bleedTimer > 0) {
        e.bleedTimer -= step;
        e.hp -= e.bleedDps * step;
        if (e.hp <= 0) { killEnemy(e, null); continue; }
      }

      if (e.healer) {
        e.healCd -= step;
        if (e.healCd <= 0) {
          e.healCd = 2.6;
          let healedAny = false;
          for (const ally of state.enemies) {
            if (ally.dead || ally.hp >= ally.maxHp) continue;
            if (Math.hypot(ally.x - e.x, ally.y - e.y) <= 175) {
              const keep = Math.max(0, 1 - (ally.antiHealTimer > 0 ? ally.antiHealPct : 0));
              const amt = ally.maxHp * 0.22 * keep;
              if (amt > 1) {
                ally.hp = Math.min(ally.maxHp, ally.hp + amt);
                state.beams.push({ x1: e.x, y1: e.y - 30, x2: ally.x, y2: ally.y - 30, color: "#52e396", width: 3.2, life: 0.35, maxLife: 0.35 });
                addFloatText(ally.x, ally.y - 54, `+${Math.round(amt)}`, "#6effae", 12, false);
                healedAny = true;
              } else {
                addFloatText(ally.x, ally.y - 54, "💔 封療!", "#ff7588", 11.5, false);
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

      if (e.stunTimer > 0) { e.stunTimer -= step; continue; }

      const spd = e.speed * (1 - e.slowFactor) * (e.onSlip ? 1.40 : 1.0);
      const tgt = path[e.wp];
      if (!tgt) continue;
      const dx = tgt.x - e.x, dy = tgt.y - e.y, dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 1) e.facing = dx >= 0 ? 1 : -1;

      const move = spd * step;
      if (dist <= move) {
        e.x = tgt.x; e.y = tgt.y; e.progress += dist; e.wp++;
        if (e.wp >= path.length) {
          e.dead = true; state.leakedThisWave = true;
          const loss = ENEMIES[e.type].dmg || 1;
          state.hp = Math.max(0, state.hp - loss);
          triggerShake(9);
          addFloatText(400, 815, `💔 祭壇 -${loss}`, "#ff5252", 18, true);
          if (state.hp <= 0) { finishGame(false); return; }
        }
      } else {
        e.x += (dx / dist) * move; e.y += (dy / dist) * move; e.progress += move;
      }
    }
    state.enemies = state.enemies.filter(e => !e.dead);

    for (const t of state.towers) {
      if (t.atkAnim > 0) t.atkAnim = Math.max(0, t.atkAnim - dt * 5);
      if (t.frenzyTimer > 0) t.frenzyTimer = Math.max(0, t.frenzyTimer - step);
      while (t.recentHits.length && state.time - t.recentHits[0].t > 5) t.recentHits.shift();

      t.cd -= step;
      if (t.cd <= 0) {
        const tgt = pickTarget(t);
        if (tgt) {
          fireTower(t, tgt);
          let effSpd = t.effRate;
          if (t.heroId === "zhaoyun") effSpd *= (1 + t.rampStacks * 0.075);
          if (state.snackTimer > 0) effSpd *= 1.55;
          if (t.frenzyTimer > 0) effSpd *= 1.60;
          t.cd = 1 / effSpd;
        }
      }
    }

    const aliveProj = [];
    for (const p of state.projectiles) {
      if (p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y - 28; }
      const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy);
      const move = p.speed * step;
      if (dist <= move) {
        if (p.target && !p.target.dead) damageEnemy(p.target, p.dmg, p.dmgType, p.tower, p.isCrit);
        addSparks(p.tx, p.ty, p.color, 4);
      } else {
        p.x += (dx / dist) * move; p.y += (dy / dist) * move;
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 7) p.trail.shift();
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

    if (state.phase === "battle" && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      if (state.waveIdx >= state.stage.waves.length - 1) {
        finishGame(true);
      } else {
        settleWaveReward(false);
        state.waveIdx++;
        state.phase = "prep";
        autoSave();
      }
    }
  }

  function finishGame(win) {
    state.phase = "over";
    cancelMoveMode(); closeDrawer();
    endOverlay.classList.remove("hidden");

    let stars = 0;
    if (win) {
      stars = state.hp >= 18 ? 3 : state.hp >= 10 ? 2 : 1;
      if ((campaign.stars[state.stageId] || 0) < stars) {
        campaign.stars[state.stageId] = stars; saveCampaign();
      }
    }

    document.getElementById("endBadge").textContent = win ? "🏆" : "💔";
    document.getElementById("endTitle").textContent = win ? `【${state.stage.shortName}】大獲全勝！` : `第 ${state.waveIdx + 1} 波祭壇失守`;
    document.getElementById("endStars").textContent = win ? "⭐".repeat(stars) + "☆".repeat(3 - stars) : "";
    document.getElementById("endDesc").textContent = win
      ? "你完美運用了符文石座定位、聚靈光環與跨角連攜，成功守護武聖祭壇！"
      : "點下方「重打本波」就能免費重新移動陣容：試試前段趙雲破盾＋關羽破甲、中段劉備站聚靈台、孤峰放呂布再戰！";

    document.getElementById("endStats").innerHTML = `
      <div class="statCell"><span>剩餘氣血</span><b>❤️ ${state.hp}/${state.maxHp}</b></div>
      <div class="statCell"><span>總計擊殺</span><b>⚔️ ${state.totalKills}</b></div>
      <div class="statCell"><span>最高連無傷</span><b>🔥 ${state.streak}波</b></div>
    `;

    const actions = document.getElementById("endActions");
    actions.innerHTML = "";
    if (!win && state.waveSnapshot) {
      const bRetry = document.createElement("button");
      bRetry.className = "primaryBtn";
      bRetry.textContent = `⏪ 重打第 ${state.waveIdx + 1} 波（調整符文站位）`;
      bRetry.onclick = retryCurrentWave;
      actions.appendChild(bRetry);
    }
    if (win && state.stageId === "courtyard") {
      const bNext = document.createElement("button");
      bNext.className = "primaryBtn";
      bNext.textContent = "🛁 挑戰第二關：汜水關濕滑澡堂";
      bNext.onclick = () => startStage("bathhouse");
      actions.appendChild(bNext);
    }
    const bStage = document.createElement("button");
    bStage.className = "primaryBtn secondary";
    bStage.textContent = "🗺️ 開啟戰役關卡選單";
    bStage.onclick = () => { endOverlay.classList.add("hidden"); openStageModal(); };
    actions.appendChild(bStage);

    const bRestart = document.createElement("button");
    bRestart.className = "primaryBtn secondary";
    bRestart.textContent = "🔄 重新挑戰本關";
    bRestart.onclick = () => startStage(state.stageId);
    actions.appendChild(bRestart);
  }

  // =========================================================
  // HUD 與懸浮軍帳 UI
  // =========================================================
  function renderBondBar() {
    const btn = document.getElementById("btnBondSummary");
    const pop = document.getElementById("bondPopover");
    if (!btn || !pop) return;
    const n = state.activeBonds.length;
    if (n === 0) {
      btn.classList.add("hidden");
      pop.classList.add("hidden");
      return;
    }
    btn.classList.remove("hidden");
    const open = !pop.classList.contains("hidden");
    btn.textContent = `✨ ${n}羈絆 ${open ? "▴" : "▾"}`;
    pop.innerHTML = state.activeBonds
      .map(b => `<div class="popBondItem ${b.gold ? "goldLink" : ""}">${b.text}</div>`).join("");
  }

  function updateHud() {
    document.getElementById("stageNameShort").textContent = state.stage.shortName;
    document.getElementById("valGold").textContent = Math.floor(state.gold);
    document.getElementById("valHp").textContent = state.hp;
    document.getElementById("valWave").textContent = `${state.waveIdx + 1}/${state.stage.waves.length}`;

    const { gain, cap } = calcInterestPreview();
    const ep = document.getElementById("econPill");
    if (ep) {
      ep.textContent = state.leakedThisWave
        ? `⚠️ 漏怪 +🍖${gain}`
        : `🔥${state.streak}連 +🍖${gain}`;
      ep.dataset.cap = String(cap);
      ep.dataset.gain = String(gain);
    }

    const wBtn = document.getElementById("btnWarnSummary");
    if (wBtn) {
      const icons = [];
      const nextWave = state.stage.waves[state.waveIdx];
      if (nextWave) {
        const types = new Set(nextWave.groups.map(g => g.t));
        if (types.has("boss_dryer") || types.has("boss_clipper") || types.has("boss_vet")) icons.push("👑");
        if (types.has("clipper")) icons.push("✂️");
        if (types.has("shield")) icons.push("🛡️");
        if (types.has("assassin")) icons.push("👻");
        if (types.has("medic")) icons.push("💉");
      }
      if (state.stageId === "bathhouse") icons.push("🫧");
      if (icons.length) {
        wBtn.classList.remove("hidden");
        wBtn.classList.toggle("bath", state.stageId === "bathhouse");
        wBtn.textContent = `⚠️ ${icons.join("")}`;
      } else {
        wBtn.classList.add("hidden");
      }
    }

    const btnSnack = document.getElementById("btnSnack");
    const snackSub = document.getElementById("snackCdText");
    if (state.snackTimer > 0) { btnSnack.disabled = true; snackSub.textContent = `🔥 狂熱中 ${state.snackTimer.toFixed(1)}s`; }
    else if (state.snackCd > 0) { btnSnack.disabled = true; snackSub.textContent = `冷卻 ${Math.ceil(state.snackCd)}s`; }
    else { btnSnack.disabled = false; snackSub.textContent = "就緒 · 破隱爆發"; }

    const btnWave = document.getElementById("btnNextWave");
    const wMain = document.getElementById("nextWaveMain");
    const wSub = document.getElementById("nextWaveSub");
    const earlyBonus = calcEarlyBonus();

    if (state.phase === "prep") {
      btnWave.disabled = false; btnWave.className = "actBtn start";
      wMain.textContent = `⚔️ 迎戰第 ${state.waveIdx + 1} 波`;
      wSub.textContent = state.towers.length ? "整備期移動＆撤防全免費" : "點地圖符文石座佈陣";
    } else if (earlyBonus > 0) {
      btnWave.disabled = false; btnWave.className = "actBtn early";
      wMain.textContent = `⚡ 提前開第 ${state.waveIdx + 2} 波`;
      wSub.textContent = `現領賞金 +🍖${earlyBonus}`;
    } else {
      btnWave.disabled = true; btnWave.className = "actBtn start";
      wMain.textContent = `⚔️ 第 ${state.waveIdx + 1} 波激戰中`;
      wSub.textContent = `剩餘敵軍 ${state.spawnQueue.length + state.enemies.length} 隻`;
    }
  }

  function openPadDrawer(padId) {
    state.selectedPadId = padId;
    state.drawerMode = "pad";
    drawer.classList.remove("hidden");
    const pad = state.stage.pads[padId];
    if (pad) focusWorldPoint(pad.x, pad.y);
    renderDrawer();
  }

  function openDpsDrawer() {
    state.drawerMode = "dps";
    drawer.classList.remove("hidden");
    renderDrawer();
  }

  function closeDrawer(keepMove) {
    state.drawerMode = "none";
    state.selectedPadId = null;
    drawer.classList.add("hidden");
    if (!keepMove) cancelMoveMode();
  }

  function renderDrawer() {
    if (state.drawerMode === "dps") { renderDpsPanel(); return; }
    if (state.drawerMode !== "pad" || state.selectedPadId === null) return;

    const pad = state.stage.pads[state.selectedPadId];
    if (!pad) return;
    const rune = RUNES[pad.rune] || RUNES.normal;
    const tower = state.towers.find(t => t.padId === pad.id);

    if (!tower) {
      drawerTitle.textContent = `${rune.icon} ${pad.tag}（#${pad.id + 1}）`;
      drawerSub.textContent = "點選犬將預覽射程、地形印記與鄰位連線";

      const prevHero = HEROES[state.previewHeroId] || HEROES.guanyu;
      const adjTowers = state.towers.filter(t => Math.hypot(t.x - pad.x, t.y - pad.y) <= ECON.adjDist);
      const bondHint = adjTowers.length
        ? `🔗 鄰近友軍：${adjTowers.map(t => HEROES[t.heroId].name).join("、")}（相鄰可觸發羈絆或共享反隱！）`
        : "🔥 獨立點位（旁無鄰居）：擺柯基・呂布直接啟動【獨行無雙 +30% 攻速】！";

      drawerBody.innerHTML = `
        <div class="runeBanner">${rune.icon} ${rune.desc}</div>
        <div class="heroGrid">
          ${Object.values(HEROES).map(h => `
            <button class="heroCard ${h.id === prevHero.id ? "selected" : ""} ${state.gold < h.cost ? "cantAfford" : ""}" data-hid="${h.id}">
              <img class="heroThumb" src="${ART.getPortrait(h.id, "hero", 1)}" alt="${h.name}">
              <div class="heroMeta">
                <div class="heroName">${h.name}</div>
                <div class="heroRole">${h.role}</div>
                <div class="heroCost">🍖 ${h.cost}</div>
              </div>
            </button>
          `).join("")}
        </div>
        <div class="previewBox">
          <div class="previewTop">
            <img class="previewImg" src="${ART.getPortrait(prevHero.id, "hero", 1)}" alt="${prevHero.name}">
            <div>
              <div style="font-size:15px;font-weight:900">${prevHero.name} <span style="font-size:11px;color:#2b7a5e">【${prevHero.title}】</span></div>
              <div class="previewDesc">${prevHero.desc}</div>
            </div>
          </div>
          <div class="comboBox">${prevHero.skillTag}</div>
          <div class="previewBondNote">${bondHint}</div>
          <button id="btnConfirmBuild" class="primaryBtn" ${state.gold < prevHero.cost ? "disabled" : ""}>
            ✅ 確認部署 ${prevHero.name}（🍖 ${prevHero.cost}）
          </button>
        </div>
      `;

      drawerBody.querySelectorAll(".heroCard").forEach(btn => {
        btn.onclick = () => { state.previewHeroId = btn.dataset.hid; renderDrawer(); };
      });
      const bConfirm = document.getElementById("btnConfirmBuild");
      if (bConfirm) {
        bConfirm.onclick = () => {
          if (state.gold < prevHero.cost) return;
          state.gold -= prevHero.cost;
          state.towers.push(createTowerInstance(pad, prevHero.id));
          recalcBondsAndStats();
          playSfx("build");
          addRing(pad.x, pad.y, 68, "#ffe28a", 4);
          updateHud(); renderDrawer(); autoSave();
        };
      }
      return;
    }

    const h = HEROES[tower.heroId];
    const upCost = tower.level < 5 ? Math.round(h.cost * (0.85 + tower.level * 0.52)) : 0;
    const refundRate = !tower.fought ? 1.0 : 0.8;
    const refundGold = Math.round(tower.spent * refundRate);
    const moveLabel = state.phase === "prep" ? "🔄 移動位置 (免費)" : `🔄 緊急移防 (🍖${ECON.moveCostBattle})`;

    drawerTitle.textContent = `${h.name} · Lv.${tower.level}`;
    drawerSub.textContent = `${rune.icon} ${pad.tag}${tower.canSeeStealth ? " · 👁️ 反隱生效" : ""}`;

    let branchHtml = "";
    if (tower.level >= 3 && !tower.branch) {
      branchHtml = `
        <div class="secLabel"><span>🌟 Lv.3 流派覺醒（免費二選一）</span></div>
        <div class="branchRow">
          <button class="branchBtn" data-br="A"><b>${h.branches.A.name}</b><span>${h.branches.A.desc}</span></button>
          <button class="branchBtn" data-br="B"><b>${h.branches.B.name}</b><span>${h.branches.B.desc}</span></button>
        </div>
      `;
    } else if (tower.branch) {
      const bObj = h.branches[tower.branch];
      branchHtml = `<div class="previewBondNote">🌟 已覺醒【${bObj.name}】：${bObj.desc}</div>`;
    }

    const buffsHtml = tower.buffs && tower.buffs.length
      ? `<div class="buffList">${tower.buffs.map(b => `<span class="buffChip ${b.cls}">${b.text}</span>`).join("")}</div>`
      : `<div class="buffList"><span class="buffChip" style="opacity:0.65">尚未吃到任何地形／輔助加成（試著移動至符文石座或劉備旁！）</span></div>`;

    const targets = [
      ["first", "🎯 優先最前"],
      ["strong", "🛡️ 優先最強"],
      ["weak", "🩸 優先最弱"],
      ["special", "💉 專切特種"]
    ];

    drawerBody.innerHTML = `
      <div class="towerHeadCard">
        <img class="previewImg" src="${ART.getPortrait(tower.heroId, "hero", tower.level)}" alt="${h.name}">
        <div style="flex:1">
          <div style="font-size:15px;font-weight:900">${h.name} <span style="color:#9c6208">Lv.${tower.level}</span></div>
          <div class="previewDesc">${h.skillTag}</div>
        </div>
      </div>

      ${buffsHtml}

      <div class="statGrid">
        <div class="statCell"><span>最終攻擊</span><b>${Math.round(tower.effDmg)}</b></div>
        <div class="statCell"><span>攻速/秒</span><b>${tower.effRate.toFixed(2)}</b></div>
        <div class="statCell"><span>射程</span><b>${Math.round(tower.effRange)}</b></div>
        <div class="statCell"><span>暴擊率</span><b>${Math.round(tower.effCrit * 100)}%</b></div>
      </div>

      ${tower.level < 5 ? `
        <button id="btnUpgrade" class="primaryBtn" ${state.gold < upCost ? "disabled" : ""}>
          ⬆️ 晉升 Lv.${tower.level + 1}（🍖 ${upCost}）${tower.level === 4 ? "· 解鎖環繞飛刃" : ""}
        </button>
      ` : `<div class="previewBondNote" style="text-align:center">✨ 已達滿級武聖境界（環繞翡翠飛刃常駐）</div>`}

      <div class="actionRow2">
        <button id="btnMoveTower" class="primaryBtn moveBtn">${moveLabel}</button>
        <button id="btnSell" class="primaryBtn danger" style="margin-top:0">♻️ 撤防 +🍖${refundGold}</button>
      </div>

      ${branchHtml}

      <div class="secLabel"><span>🎯 索敵戰術策略</span></div>
      <div class="targetGrid">
        ${targets.map(([k, lbl]) => `
          <button class="targetBtn ${tower.targetMode === k ? "active" : ""}" data-tm="${k}">${lbl}</button>
        `).join("")}
      </div>

      <div class="secLabel"><span>🔨 武聖鍛煉（RO 屬性強化）</span></div>
      <div class="forgeGrid">
        ${FORGE_ITEMS.map(f => {
          const cur = tower.forge[f.id] || 0;
          const cost = f.baseCost + cur * f.stepCost;
          const maxed = cur >= f.max;
          return `
            <button class="forgeBtn" data-fid="${f.id}" ${(maxed || state.gold < cost) ? "disabled" : ""}>
              <div class="ft"><span>${f.name} +${cur}</span><span>${maxed ? "MAX" : "🍖" + cost}</span></div>
              <div class="fd">${f.desc}</div>
            </button>
          `;
        }).join("")}
      </div>
    `;

    const bUp = document.getElementById("btnUpgrade");
    if (bUp) {
      bUp.onclick = () => {
        if (state.gold < upCost || tower.level >= 5) return;
        state.gold -= upCost; tower.spent += upCost; tower.level++;
        recalcBondsAndStats(); playSfx("build");
        addRing(tower.x, tower.y, 72, "#ffe066", 4);
        updateHud(); renderDrawer(); autoSave();
      };
    }

    document.getElementById("btnMoveTower").onclick = () => enterMoveMode(tower.id);

    drawerBody.querySelectorAll(".branchBtn").forEach(btn => {
      btn.onclick = () => {
        tower.branch = btn.dataset.br;
        recalcBondsAndStats(); playSfx("build");
        showToast(`🌟 ${h.name} 覺醒【${h.branches[tower.branch].name}】！`);
        renderDrawer(); autoSave();
      };
    });

    drawerBody.querySelectorAll(".targetBtn").forEach(btn => {
      btn.onclick = () => { tower.targetMode = btn.dataset.tm; renderDrawer(); autoSave(); };
    });

    drawerBody.querySelectorAll(".forgeBtn").forEach(btn => {
      btn.onclick = () => {
        const f = FORGE_ITEMS.find(x => x.id === btn.dataset.fid);
        const cur = tower.forge[f.id] || 0;
        const cost = f.baseCost + cur * f.stepCost;
        if (cur >= f.max || state.gold < cost) return;
        state.gold -= cost; tower.spent += cost; tower.forge[f.id] = cur + 1;
        recalcBondsAndStats(); playSfx("coin");
        if (f.id === "eye" && cur + 1 === 2) showToast(`👁️ ${h.name} 鷹眼 +2，覺醒反隱破潛行！`);
        updateHud(); renderDrawer(); autoSave();
      };
    });

    document.getElementById("btnSell").onclick = () => {
      state.gold += refundGold;
      state.towers = state.towers.filter(x => x.id !== tower.id);
      recalcBondsAndStats(); playSfx("coin");
      showToast(`♻️ 已撤防並退回 +🍖${refundGold}`);
      updateHud(); renderDrawer(); autoSave();
    };
  }

  function renderDpsPanel() {
    drawerTitle.textContent = "📊 即時戰報 (DPS)";
    drawerSub.textContent = "點擊列表中的犬將可直接鎖定該塔座";

    const list = state.towers.map(t => {
      const val = state.dpsScope === "wave" ? t.waveDmg : t.totalDmg;
      const dps5 = t.recentHits.reduce((s, x) => s + x.dmg, 0) / 5;
      return { t, val, dps5 };
    }).sort((a, b) => b.val - a.val);

    const sum = list.reduce((s, x) => s + x.val, 0) || 1;
    const avg = sum / Math.max(1, list.length);

    drawerBody.innerHTML = `
      <div class="dpsTabs">
        <button class="dpsTab ${state.dpsScope === "wave" ? "active" : ""}" data-sc="wave">本波傷害</button>
        <button class="dpsTab ${state.dpsScope === "total" ? "active" : ""}" data-sc="total">整局總計</button>
      </div>
      ${list.length === 0 ? `<div style="text-align:center;padding:24px;color:#6a7064">尚未部署任何犬將</div>` : list.map((row, idx) => {
        const h = HEROES[row.t.heroId];
        const pct = Math.round((row.val / sum) * 100);
        const isMvp = idx === 0 && row.val > 0;
        const isSlack = row.t.heroId !== "liubei" && sum > 450 && row.val < avg * 0.30;
        return `
          <div class="dpsRow" data-pid="${row.t.padId}">
            <img class="heroThumb" style="width:44px;height:44px" src="${ART.getPortrait(row.t.heroId, "hero", row.t.level)}" alt="${h.name}">
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                <b style="font-size:13px">${h.name} Lv.${row.t.level} ${isMvp ? '<span class="tagMvp">👑MVP</span>' : ""} ${isSlack ? '<span class="tagSlack">🐟划水中</span>' : ""}</b>
                <span style="font-size:11.5px;font-weight:800;color:#8a5508">${Math.round(row.val)} (${pct}%)</span>
              </div>
              <div style="font-size:10.5px;color:#5d6558;margin-top:2px">5秒DPS: ${Math.round(row.dps5)} · 擊殺: ${row.t.kills} · 輔助數: ${row.t.buffs.length}</div>
              <div class="dpsBarTrack"><div class="dpsBarFill" style="width:${pct}%"></div></div>
            </div>
          </div>
        `;
      }).join("")}
    `;

    drawerBody.querySelectorAll(".dpsTab").forEach(btn => {
      btn.onclick = () => { state.dpsScope = btn.dataset.sc; renderDpsPanel(); };
    });
    drawerBody.querySelectorAll(".dpsRow").forEach(el => {
      el.onclick = () => openPadDrawer(Number(el.dataset.pid));
    });
  }

  function openStageModal() {
    modalTitle.textContent = "🗺️ 五關戰役選單";
    modalBody.innerHTML = STAGES.map(st => {
      const stars = campaign.stars[st.id] || 0;
      const isCur = st.id === state.stageId;
      const starStr = st.unlocked ? ("⭐".repeat(stars) + "☆".repeat(3 - stars)) : "🔒";
      return `
        <div class="stageCard ${isCur ? "current" : ""} ${!st.unlocked ? "locked" : ""}">
          <div class="stageCardTop">
            <div class="stageCardTitle">${st.name} ${isCur ? '<span class="tagMvp">目前戰場</span>' : ""}</div>
            <div class="stageStars">${starStr}</div>
          </div>
          <div style="font-size:12px;color:#4f574b;margin-top:4px;line-height:1.45">${st.themeDesc}</div>
          <div class="stageFeat ${st.mechanicType === "bath" ? "bath" : ""}">${st.mechanicLabel}</div>
          ${st.unlocked ? `
            <button class="primaryBtn" style="margin-top:8px;min-height:38px" data-sid="${st.id}">
              ${isCur ? "🔄 重新開始本關" : `⚔️ 出征【${st.shortName}】`}
            </button>
          ` : ""}
        </div>
      `;
    }).join("");

    modalBody.querySelectorAll("[data-sid]").forEach(btn => {
      btn.onclick = () => startStage(btn.dataset.sid);
    });
    modalOverlay.classList.remove("hidden");
  }

  function openCodexModal() {
    modalTitle.textContent = "📖 跨角連攜與敵情反制圖鑑";
    const list = ["clipper", "shield", "assassin", "medic", "slime", "dryer", "shadow", "boss_vet"];
    modalBody.innerHTML = `
      <div class="stageFeat bath" style="margin-bottom:10px">
        <b>🤝 四大相輔相成連攜系統：</b><br>
        1. <b>關羽破甲 → 趙雲／張飛</b>：命中破甲目標觸發 +25% 碎甲痛擊！<br>
        2. <b>諸葛亮感電 → 物理全軍</b>：物理命中感電目標引爆範圍⚡引雷炸裂！<br>
        3. <b>趙雲碎盾 → 柯基呂布</b>：敲爆護盾瞬間，呂布自動跨場落戟免費追擊！<br>
        4. <b>劉備聚靈台</b>：站 ✨ 聚靈位光環再擴大 25%，直接替周圍友軍拉金線增傷加速！
      </div>
      ${list.map(k => {
        const e = ENEMIES[k];
        return `
          <div class="codexCard">
            <img class="codexImg" src="${ART.getPortrait(e.sprite, "enemy")}" alt="${e.name}">
            <div class="codexTxt">
              <h4>${e.name} <span style="font-size:11px;color:#2b7a5e">【${e.tag}】</span></h4>
              <p>${e.desc}</p>
            </div>
          </div>
        `;
      }).join("")}
    `;
    modalOverlay.classList.remove("hidden");
  }
  window.__openCodex = openCodexModal;

  function openSaveModal() {
    modalTitle.textContent = "💾 軍機存檔與跨端續戰";
    const code = exportSaveCode();
    modalBody.innerHTML = `
      <div style="font-size:12.5px;color:#454d42;line-height:1.5;margin-bottom:8px">
        遊戲會在佈陣、移動調度與波次結束時自動存檔。若本波漏怪或翻車，隨時點下方按鈕時光倒流重打本波！
      </div>
      ${state.waveSnapshot ? `
        <button id="btnModalRetry" class="primaryBtn" style="margin-bottom:10px">
          ⏪ 時光倒流：重打第 ${state.waveIdx + 1} 波
        </button>
      ` : ""}
      <div class="secLabel"><span>📤 跨裝置存檔序號</span></div>
      <textarea id="txtSaveCode" class="saveArea">${code}</textarea>
      <div class="btnRow2">
        <button id="btnCopyCode" class="primaryBtn" style="margin-top:0">📋 複製目前序號</button>
        <button id="btnLoadCode" class="primaryBtn secondary" style="margin-top:0">📥 貼上並載入</button>
      </div>
    `;
    const bRetry = document.getElementById("btnModalRetry");
    if (bRetry) bRetry.onclick = () => { modalOverlay.classList.add("hidden"); retryCurrentWave(); };
    document.getElementById("btnCopyCode").onclick = () => {
      const ta = document.getElementById("txtSaveCode");
      ta.select();
      try { navigator.clipboard.writeText(ta.value); } catch (e) { document.execCommand("copy"); }
      showToast("📋 已複製跨端存檔序號！");
    };
    document.getElementById("btnLoadCode").onclick = () => {
      if (importSaveCode(document.getElementById("txtSaveCode").value)) modalOverlay.classList.add("hidden");
    };
    modalOverlay.classList.remove("hidden");
  }

  // =========================================================
  // 自由平移 + 雙指中點縮放 + 點座／移動調度
  // =========================================================
  const pointers = new Map();
  let dragStart = null, movedDist = 0, pinchStartDist = 0, pinchStartZoom = 1;

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    pointers.set(e.pointerId, pt);
    if (pointers.size === 1) {
      dragStart = { x: pt.x, y: pt.y, camX: cam.x, camY: cam.y };
      movedDist = 0;
    } else if (pointers.size === 2) {
      const arr = Array.from(pointers.values());
      pinchStartDist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      pinchStartZoom = cam.zoom;
      movedDist = 999;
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
      if (movedDist > 6) { cam.x = dragStart.camX + dx; cam.y = dragStart.camY + dy; clampCam(); }
    } else if (pointers.size === 2 && pinchStartDist > 10) {
      const arr = Array.from(pointers.values());
      const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      zoomAtScreenPoint((arr[0].x + arr[1].x) / 2, (arr[0].y + arr[1].y) / 2, pinchStartZoom * (d / pinchStartDist));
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

  function handleMapTap(sx, sy) {
    closePopovers();
    const w = screenToWorld(sx, sy);
    const hitR = Math.max(46, 30 / cam.scale);
    let best = null, bestD = hitR;
    for (const pad of state.stage.pads) {
      const d = Math.hypot(w.x - pad.x, w.y - pad.y);
      if (d < bestD) { bestD = d; best = pad; }
    }
    if (state.movingTowerId) {
      if (best) executeMoveToPad(best.id);
      else cancelMoveMode();
      return;
    }
    if (best) openPadDrawer(best.id);
    else closeDrawer();
  }

  document.getElementById("btnCancelMove").onclick = cancelMoveMode;
  document.getElementById("btnStage").onclick = openStageModal;
  document.getElementById("btnCodex").onclick = openCodexModal;
  document.getElementById("btnSave").onclick = openSaveModal;
  document.getElementById("btnCloseModal").onclick = () => modalOverlay.classList.add("hidden");
  modalOverlay.onclick = (e) => { if (e.target === modalOverlay) modalOverlay.classList.add("hidden"); };

  document.getElementById("btnSpeed").onclick = (e) => {
    state.speed = state.speed === 1 ? 2 : state.speed === 2 ? 3 : 1;
    e.currentTarget.textContent = `⏩${state.speed}x`;
    e.currentTarget.classList.toggle("on", state.speed > 1);
  };
  document.getElementById("btnPause").onclick = (e) => {
    state.paused = !state.paused;
    e.currentTarget.textContent = state.paused ? "▶" : "⏸";
    e.currentTarget.classList.toggle("on", state.paused);
  };
  document.getElementById("btnDps").onclick = () => {
    if (state.drawerMode === "dps") closeDrawer();
    else openDpsDrawer();
  };
  const bondPopover = document.getElementById("bondPopover");
  const settingsPopover = document.getElementById("settingsPopover");
  function closePopovers() {
    if (bondPopover) bondPopover.classList.add("hidden");
    if (settingsPopover) settingsPopover.classList.add("hidden");
    renderBondBar();
  }

  document.getElementById("econPill").onclick = () => {
    const { gain, cap } = calcInterestPreview();
    showToast(`💰 本波結算利息 +🍖${gain}（上限 ${cap}，無傷連勝可提高上限至 100）`);
  };
  document.getElementById("btnBondSummary").onclick = (e) => {
    e.stopPropagation();
    if (settingsPopover) settingsPopover.classList.add("hidden");
    if (bondPopover) bondPopover.classList.toggle("hidden");
    renderBondBar();
  };
  document.getElementById("btnWarnSummary").onclick = () => {
    closePopovers();
    openCodexModal();
  };
  document.getElementById("btnSettings").onclick = (e) => {
    e.stopPropagation();
    if (bondPopover) bondPopover.classList.add("hidden");
    if (settingsPopover) settingsPopover.classList.toggle("hidden");
    renderBondBar();
  };

  document.getElementById("btnSound").onclick = (e) => {
    state.soundEnabled = !state.soundEnabled;
    e.currentTarget.textContent = state.soundEnabled ? "🔊 音效：開啟" : "🔇 音效：靜音";
    e.currentTarget.classList.toggle("on", state.soundEnabled);
  };
  document.getElementById("btnShake").onclick = (e) => {
    state.shakeEnabled = !state.shakeEnabled;
    e.currentTarget.textContent = state.shakeEnabled ? "📳 震屏：開啟" : "📳 震屏：關閉";
    e.currentTarget.classList.toggle("on", state.shakeEnabled);
  };
  document.getElementById("btnFps").onclick = (e) => {
    state.fps30 = !state.fps30;
    e.currentTarget.textContent = state.fps30 ? "🔋 幀率：30 FPS (省電)" : "🔋 幀率：60 FPS";
    e.currentTarget.classList.toggle("on", state.fps30);
    resizeCanvas(false);
  };

  document.getElementById("btnZoomCycle").onclick = () => {
    const next = cam.zoom < 1.25 ? 1.45 : cam.zoom < 1.75 ? 1.9 : 1.0;
    if (next === 1.0) resizeCanvas(true);
    else zoomAtScreenPoint(cam.viewW / 2, cam.viewH / 2, next);
  };
  document.getElementById("btnCamReset").onclick = () => resizeCanvas(true);

  document.getElementById("btnSnack").onclick = triggerSnack;
  document.getElementById("btnNextWave").onclick = () => {
    if (state.phase === "prep") launchWave(false);
    else if (calcEarlyBonus() > 0) launchWave(true);
  };

  document.getElementById("btnCloseDrawer").onclick = () => closeDrawer();
  document.getElementById("drawerHandle").onclick = () => closeDrawer();

  function cyclePad(dir) {
    const n = state.stage.pads.length;
    const cur = state.selectedPadId === null ? 0 : (state.selectedPadId + dir + n) % n;
    openPadDrawer(cur);
  }
  document.getElementById("btnPrevPad").onclick = () => cyclePad(-1);
  document.getElementById("btnNextPad").onclick = () => cyclePad(1);

  window.addEventListener("keydown", (e) => {
    if (e.key === "q" || e.key === "Q") cyclePad(-1);
    if (e.key === "e" || e.key === "E") cyclePad(1);
    if (e.key === "Escape") { cancelMoveMode(); closeDrawer(); modalOverlay.classList.add("hidden"); }
  });

  let resizeTimer = null;
  function scheduleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => resizeCanvas(cam.zoom <= 1.02), 80);
  }
  window.addEventListener("resize", scheduleResize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleResize);
  document.addEventListener("visibilitychange", () => { if (document.hidden) autoSave(); });

  ART.preloadAll(() => { if (state.drawerMode !== "none") renderDrawer(); });

  let loaded = false;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && obj.v === 18) loaded = applySerializableState(obj);
    }
  } catch (e) {}
  if (!loaded) startStage("courtyard", true);

  let lastTs = performance.now();
  let hudTick = 0;

  function frame(ts) {
    requestAnimationFrame(frame);
    const rawDt = (ts - lastTs) / 1000;
    if (state.fps30 && rawDt < 0.031) return;
    lastTs = ts;
    const dt = Math.min(0.05, rawDt);

    updateSimulation(dt);
    ART.render(ctx, state, cam, cam.viewW, cam.viewH);

    hudTick += dt;
    if (hudTick >= 0.2) {
      hudTick = 0;
      updateHud();
      if (state.drawerMode === "dps") renderDpsPanel();
    }
  }

  ART.render(ctx, state, cam, cam.viewW, cam.viewH);
  requestAnimationFrame(frame);
})();
