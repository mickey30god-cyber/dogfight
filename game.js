/* =========================================================
   犬關羽：墨影塔防 v1.6 — 核心引擎（滿版平移縮放 / 關卡選單 / 鄰位羈絆 / 經濟存檔）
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
  const { MAP_W, MAP_H, ECON, HEROES, FORGE_ITEMS, ENEMIES, STAGES } = DATA;

  const SAVE_KEY = "dogGuanyu_run_v16";
  const CAMP_KEY = "dogGuanyu_campaign_v16";

  // DOM 參照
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

  // 輕量 Web Audio 音效合成
  let audioCtx = null;
  function playSfx(type) {
    if (!state.soundEnabled) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      if (type === "hit") {
        osc.type = "triangle"; osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(90, now + 0.06);
        gain.gain.setValueAtTime(0.06, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.start(now); osc.stop(now + 0.065);
      } else if (type === "crit") {
        osc.type = "sawtooth"; osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
        gain.gain.setValueAtTime(0.09, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        osc.start(now); osc.stop(now + 0.12);
      } else if (type === "coin") {
        osc.type = "sine"; osc.frequency.setValueAtTime(760, now);
        osc.frequency.setValueAtTime(1040, now + 0.05);
        gain.gain.setValueAtTime(0.07, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.start(now); osc.stop(now + 0.15);
      } else if (type === "build") {
        osc.type = "triangle"; osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(640, now + 0.12);
        gain.gain.setValueAtTime(0.09, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.start(now); osc.stop(now + 0.14);
      } else if (type === "wave") {
        osc.type = "sawtooth"; osc.frequency.setValueAtTime(190, now);
        osc.frequency.exponentialRampToValueAtTime(380, now + 0.22);
        gain.gain.setValueAtTime(0.08, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now); osc.stop(now + 0.25);
      }
    } catch (e) {}
  }

  // 戰役星級紀錄
  let campaign = { stars: {} };
  try {
    const raw = localStorage.getItem(CAMP_KEY);
    if (raw) campaign = JSON.parse(raw);
  } catch (e) {}
  function saveCampaign() {
    try { localStorage.setItem(CAMP_KEY, JSON.stringify(campaign)); } catch (e) {}
  }

  // 核心狀態
  const state = {
    stageId: "courtyard",
    stage: DATA.getStage("courtyard"),
    gold: ECON.startGold,
    hp: ECON.startHp,
    maxHp: ECON.startHp,
    waveIdx: 0, // 0-based (0 = 第1波)
    phase: "prep", // prep | battle | over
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
    drawerMode: "none", // none | pad | dps
    dpsScope: "wave",
    towers: [],
    enemies: [],
    projectiles: [],
    beams: [],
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

  // 攝影機（自由平移 + 定點無段縮放）
  const cam = {
    viewW: 400,
    viewH: 700,
    baseScale: 0.5,
    zoom: 1.0,
    scale: 0.5,
    x: 0,
    y: 0,
    minZoom: 1.0,
    maxZoom: 2.35
  };

  function resizeCanvas(resetView) {
    const dpr = Math.min(window.devicePixelRatio || 1, state.fps30 ? 1.5 : 2);
    const rect = document.getElementById("stageWrap").getBoundingClientRect();
    cam.viewW = Math.max(240, rect.width || window.innerWidth);
    cam.viewH = Math.max(300, rect.height || window.innerHeight);
    canvas.width = Math.round(cam.viewW * dpr);
    canvas.height = Math.round(cam.viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 計算智慧滿版基準倍率（盡量填滿螢幕、不留多餘黑邊，同時把主要戰區安全居中）
    const topSafe = cam.viewW <= 460 ? 74 : 48;
    const botSafe = 66;
    const availH = Math.max(200, cam.viewH - topSafe - botSafe);
    const fitW = cam.viewW / MAP_W;
    const fitH = availH / (MAP_H * 0.88);
    // 兼顧直立長螢幕與摺疊大螢幕：取讓地圖飽滿但不會裁掉兩翼塔座的倍率
    cam.baseScale = Math.min(fitW * 1.06, Math.max(fitW * 0.94, fitH));
    cam.scale = cam.baseScale * cam.zoom;

    if (resetView) {
      cam.zoom = 1.0;
      cam.scale = cam.baseScale;
      cam.x = (cam.viewW - MAP_W * cam.scale) / 2;
      cam.y = topSafe + (availH - MAP_H * cam.scale) / 2;
    }
    clampCam();
    updateZoomBtn();
  }

  function clampCam() {
    cam.scale = cam.baseScale * cam.zoom;
    const mw = MAP_W * cam.scale;
    const mh = MAP_H * cam.scale;
    const marginX = 36;
    const marginY = 64;

    if (mw <= cam.viewW) {
      cam.x = (cam.viewW - mw) / 2;
    } else {
      cam.x = Math.min(marginX, Math.max(cam.viewW - mw - marginX, cam.x));
    }
    if (mh <= cam.viewH) {
      cam.y = (cam.viewH - mh) / 2;
    } else {
      cam.y = Math.min(marginY, Math.max(cam.viewH - mh - marginY, cam.y));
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
    const wx = (sx - cam.x) / cam.scale;
    const wy = (sy - cam.y) / cam.scale;
    cam.zoom = clamped;
    cam.scale = cam.baseScale * cam.zoom;
    cam.x = sx - wx * cam.scale;
    cam.y = sy - wy * cam.scale;
    clampCam();
    updateZoomBtn();
  }

  function screenToWorld(sx, sy) {
    return {
      x: (sx - cam.x) / cam.scale,
      y: (sy - cam.y) / cam.scale
    };
  }

  function updateZoomBtn() {
    const btn = document.getElementById("btnZoomCycle");
    if (btn) btn.textContent = `🔍 ${cam.zoom.toFixed(1)}x`;
  }

  // Toast 提示
  function showToast(msg) {
    const box = document.getElementById("toastBox");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toastItem";
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  }

  // =========================================================
  // 關卡初始化與快照／存檔系統
  // =========================================================
  function startStage(stageId, silent) {
    const st = DATA.getStage(stageId);
    state.stageId = st.id;
    state.stage = st;
    state.gold = st.startGold || ECON.startGold;
    state.hp = ECON.startHp;
    state.maxHp = ECON.startHp;
    state.waveIdx = 0;
    state.phase = "prep";
    state.streak = 0;
    state.leakedThisWave = false;
    state.paused = false;
    state.snackCd = 0;
    state.snackTimer = 0;
    state.selectedPadId = null;
    state.towers = [];
    state.enemies = [];
    state.projectiles = [];
    state.beams = [];
    state.particles = [];
    state.floatTexts = [];
    state.spawnQueue = [];
    state.waveSnapshot = null;
    state.totalKills = 0;

    closeDrawer();
    endOverlay.classList.add("hidden");
    modalOverlay.classList.add("hidden");
    recalcBondsAndStats();
    resizeCanvas(true);
    updateHud();
    autoSave();
    if (!silent) showToast(`🚩 進入【${st.name}】`);
  }

  function makeSerializableState() {
    return {
      v: 16,
      stageId: state.stageId,
      gold: Math.floor(state.gold),
      hp: state.hp,
      waveIdx: state.waveIdx,
      streak: state.streak,
      totalKills: state.totalKills,
      towers: state.towers.map(t => ({
        padId: t.padId,
        heroId: t.heroId,
        level: t.level,
        branch: t.branch,
        targetMode: t.targetMode,
        forge: { ...t.forge },
        spent: t.spent,
        fought: t.fought,
        totalDmg: Math.round(t.totalDmg),
        kills: t.kills
      }))
    };
  }

  function applySerializableState(obj) {
    if (!obj || !obj.stageId) return false;
    const st = DATA.getStage(obj.stageId);
    state.stageId = st.id;
    state.stage = st;
    state.gold = Number(obj.gold) || st.startGold;
    state.hp = Number(obj.hp) || ECON.startHp;
    state.waveIdx = Math.max(0, Math.min(st.waves.length - 1, Number(obj.waveIdx) || 0));
    state.streak = Number(obj.streak) || 0;
    state.totalKills = Number(obj.totalKills) || 0;
    state.phase = "prep";
    state.leakedThisWave = false;
    state.enemies = [];
    state.projectiles = [];
    state.beams = [];
    state.particles = [];
    state.floatTexts = [];
    state.spawnQueue = [];
    state.snackCd = 0;
    state.snackTimer = 0;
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
      const snap = state.phase === "battle" && state.waveSnapshot
        ? state.waveSnapshot
        : makeSerializableState();
      localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
    } catch (e) {}
  }

  function exportSaveCode() {
    const snap = state.phase === "battle" && state.waveSnapshot
      ? state.waveSnapshot
      : makeSerializableState();
    const json = JSON.stringify(snap);
    return "DG16-" + btoa(unescape(encodeURIComponent(json)));
  }

  function importSaveCode(code) {
    try {
      const clean = code.trim().replace(/^DG16-/, "");
      const json = decodeURIComponent(escape(atob(clean)));
      const obj = JSON.parse(json);
      if (applySerializableState(obj)) {
        autoSave();
        showToast("💾 跨端存檔讀取成功！");
        return true;
      }
    } catch (e) {}
    showToast("❌ 序號格式無效，請確認完整複製");
    return false;
  }

  function retryCurrentWave() {
    if (!state.waveSnapshot) {
      showToast("目前沒有可回溯的本波快照");
      return;
    }
    applySerializableState(state.waveSnapshot);
    showToast(`⏪ 已回溯至第 ${state.waveIdx + 1} 波開戰前`);
  }

  // =========================================================
  // 犬將建置、鍛煉、鄰位三國犬絆計算
  // =========================================================
  function createTowerInstance(pad, heroId, restore) {
    const h = HEROES[heroId];
    return {
      id: state.nextEntityId++,
      padId: pad.id,
      x: pad.x,
      y: pad.y,
      heroId,
      level: restore ? restore.level : 1,
      branch: restore ? restore.branch : null,
      targetMode: restore ? (restore.targetMode || "first") : "first",
      forge: restore ? { ...restore.forge } : { str: 0, agi: 0, luk: 0, eye: 0 },
      spent: restore ? restore.spent : h.cost,
      fought: restore ? !!restore.fought : false,
      cd: 0,
      atkCount: 0,
      atkAnim: 0,
      facing: 1,
      waveDmg: 0,
      totalDmg: restore ? (restore.totalDmg || 0) : 0,
      kills: restore ? (restore.kills || 0) : 0,
      recentHits: [], // { t, dmg } for 5s DPS
      frenzyTimer: 0,
      // 動態計算屬性
      effDmg: h.dmg,
      effRate: h.rate,
      effRange: h.range,
      effCrit: h.crit,
      effCritMult: 1.85,
      effArmorBreak: h.armorBreak || 1.0,
      canSeeStealth: !!h.trueSight,
      adjTaoyuan: false,
      adjLubuExec: h.executePct || 0
    };
  }

  function recalcBondsAndStats() {
    const towers = state.towers;
    const links = [];
    const activeBadges = [];

    // 建鄰位圖
    const adjMap = new Map();
    for (const t of towers) adjMap.set(t.id, []);
    for (let i = 0; i < towers.length; i++) {
      for (let j = i + 1; j < towers.length; j++) {
        const a = towers[i], b = towers[j];
        if (Math.hypot(a.x - b.x, a.y - b.y) <= ECON.adjDist) {
          adjMap.get(a.id).push(b);
          adjMap.get(b.id).push(a);
        }
      }
    }

    const hasHero = (id) => towers.some(t => t.heroId === id);
    const taoyuanAll = hasHero("guanyu") && hasHero("zhangfei") && hasHero("liubei");

    // 檢查桃園三結義是否有鄰位連接
    let taoyuanGold = false;
    if (taoyuanAll) {
      for (const t of towers) {
        if (["guanyu", "zhangfei", "liubei"].includes(t.heroId)) {
          for (const nb of adjMap.get(t.id)) {
            if (["guanyu", "zhangfei", "liubei"].includes(nb.heroId) && nb.heroId !== t.heroId) {
              taoyuanGold = true;
              if (t.id < nb.id) {
                links.push({ x1: t.x, y1: t.y, x2: nb.x, y2: nb.y, color: "#f6c95b" });
              }
            }
          }
        }
      }
      activeBadges.push({
        text: taoyuanGold ? "🍑 桃園三結義·金絆(鄰位連攜)" : "🍑 桃園三結義(全體+12%攻)",
        gold: taoyuanGold
      });
    }

    // 檢查蜀漢虎將鄰位
    const tigerIds = new Set();
    const tigerSet = ["guanyu", "zhaoyun", "zhangfei"];
    for (const t of towers) {
      if (!tigerSet.includes(t.heroId)) continue;
      for (const nb of adjMap.get(t.id)) {
        if (tigerSet.includes(nb.heroId) && nb.heroId !== t.heroId) {
          tigerIds.add(t.id);
          tigerIds.add(nb.id);
          if (t.id < nb.id) {
            links.push({ x1: t.x, y1: t.y, x2: nb.x, y2: nb.y, color: "#4dd19c" });
          }
        }
      }
    }
    if (tigerIds.size >= 2) {
      activeBadges.push({ text: "🐯 蜀漢虎將·鄰位(速+15% 破盾+22%)", gold: true });
    }

    // 檢查臥龍神算鄰位
    const wolongIds = new Set();
    for (const t of towers) {
      if (t.heroId !== "zhuge") continue;
      const nbs = adjMap.get(t.id);
      if (nbs.length > 0) {
        wolongIds.add(t.id);
        for (const nb of nbs) {
          wolongIds.add(nb.id);
          links.push({ x1: t.x, y1: t.y, x2: nb.x, y2: nb.y, color: "#5bc0ff" });
        }
      }
    }
    if (wolongIds.size >= 2) {
      activeBadges.push({ text: "⚡ 臥龍神算·鄰位(雷傷+18% 友軍+12%速)", gold: false });
    }

    // 檢查呂布無雙（鄰近劉備 OR 孤立無雙）
    let lubuBadge = null;
    for (const t of towers) {
      if (t.heroId !== "lubu") continue;
      const nbs = adjMap.get(t.id);
      if (nbs.some(nb => nb.heroId === "liubei")) {
        lubuBadge = "⚔️ 奉先受鼓舞(斬殺線28%)";
      } else if (nbs.length === 0) {
        lubuBadge = "🔥 獨行無雙(攻速+20%)";
      }
    }
    if (lubuBadge) activeBadges.push({ text: lubuBadge, gold: true });

    state.bondLinks = links;
    state.activeBonds = activeBadges;

    // 計算每座塔的最終數值
    for (const t of towers) {
      const h = HEROES[t.heroId];
      const lvMult = 1 + (t.level - 1) * 0.34;
      let dmg = h.dmg * lvMult * (1 + t.forge.str * 0.16);
      let rate = h.rate * (1 + (t.level - 1) * 0.08) * (1 + t.forge.agi * 0.13);
      let range = h.range * (1 + (t.level - 1) * 0.04) * (1 + t.forge.eye * 0.10);
      let crit = h.crit + t.forge.luk * 0.06;
      let critMult = 1.85 + t.forge.luk * 0.15;
      let armorBreak = h.armorBreak || 1.0;
      let canSee = !!h.trueSight || t.forge.eye >= 2;
      let execPct = h.executePct || 0;

      // 分支專精加成
      if (t.branch === "A") {
        if (t.heroId === "guanyu") { crit += 0.16; armorBreak += 0.5; }
        if (t.heroId === "zhaoyun") { rate *= 1.32; }
        if (t.heroId === "zhuge") { dmg *= 1.30; }
        if (t.heroId === "lubu") { execPct = 0.26; }
      } else if (t.branch === "B") {
        if (t.heroId === "zhaoyun") { range *= 1.20; }
        if (t.heroId === "zhuge") { range *= 1.25; }
        if (t.heroId === "lubu") { critMult += 0.45; }
      }

      // 劉備場上範圍光環
      for (const lb of towers) {
        if (lb.heroId === "liubei" && lb.id !== t.id) {
          const lbR = HEROES.liubei.range * (lb.branch === "A" ? 1.25 : 1.0);
          if (Math.hypot(lb.x - t.x, lb.y - t.y) <= lbR) {
            dmg *= (lb.branch === "A" ? 1.26 : 1.16);
            rate *= (lb.branch === "A" ? 1.18 : 1.12);
          }
        }
      }

      // 羈絆加成
      if (taoyuanAll) {
        dmg *= taoyuanGold ? 1.18 : 1.12;
        if (taoyuanGold) crit += 0.10;
      }
      t.adjTaoyuan = taoyuanGold && (t.heroId === "guanyu" || t.heroId === "zhangfei");

      if (tigerIds.has(t.id)) {
        rate *= 1.15;
        armorBreak += 0.22;
      }
      if (wolongIds.has(t.id)) {
        if (t.heroId === "zhuge") dmg *= 1.18;
        else rate *= 1.12;
      }
      if (t.heroId === "lubu") {
        const nbs = adjMap.get(t.id);
        if (nbs.some(nb => nb.heroId === "liubei")) execPct = Math.max(execPct, 0.28);
        else if (nbs.length === 0) rate *= 1.20;
      }

      t.effDmg = dmg;
      t.effRate = rate;
      t.effRange = range;
      t.effCrit = Math.min(0.85, crit);
      t.effCritMult = critMult;
      t.effArmorBreak = armorBreak;
      t.canSeeStealth = canSee;
      t.adjLubuExec = execPct;
    }

    renderBondBar();
  }

  // =========================================================
  // 波次與經濟利息（含提前開波）
  // =========================================================
  function calcInterestPreview() {
    const cap = state.leakedThisWave
      ? ECON.leakInterestCap
      : Math.min(ECON.maxInterestCap, ECON.baseInterestCap + state.streak * ECON.streakCapStep);
    const rate = state.leakedThisWave ? ECON.leakInterestRate : ECON.baseInterestRate;
    const gain = Math.min(cap, Math.floor(state.gold * rate));
    return { gain, cap };
  }

  function calcEarlyBonus() {
    if (state.phase !== "battle") return 0;
    if (state.waveIdx >= state.stage.waves.length - 1) return 0;
    if (state.spawnQueue.length > 3) return 0;
    const alive = state.enemies.filter(e => !e.dead).length;
    if (alive <= 0) return 0;
    return Math.min(ECON.earlyMaxBonus, 18 + state.waveIdx * 3 + alive * 4);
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
    for (const t of state.towers) {
      if (t.heroId === "liubei" && t.branch === "B") liubeiBonus += 15;
    }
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
    if (isEarly) {
      const bonus = calcEarlyBonus();
      if (bonus <= 0) return;
      state.gold += bonus;
      settleWaveReward(true);
      state.waveIdx++;
      showToast(`⚡ 提前迎戰第 ${state.waveIdx + 1} 波！搶得賞金 +🍖${bonus}`);
    } else {
      if (state.phase !== "prep") return;
      // 整備期開戰前拍下快照供本波重打
      state.waveSnapshot = makeSerializableState();
      for (const t of state.towers) {
        t.waveDmg = 0;
        t.fought = true;
      }
      state.leakedThisWave = false;
    }

    const waveDef = state.stage.waves[state.waveIdx];
    if (!waveDef) return;
    for (const g of waveDef.groups) {
      for (let i = 0; i < g.n; i++) {
        state.spawnQueue.push({ type: g.t, delay: i === 0 ? 0.35 : g.iv });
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
    const waveScale = 1 + state.waveIdx * 0.14 + (state.stageId === "bathhouse" ? 0.12 : 0);
    const maxHp = Math.round(def.hp * waveScale);
    const maxShield = def.shield ? Math.round(def.shield * waveScale) : 0;
    state.enemies.push({
      id: state.nextEntityId++,
      type,
      x: p0.x,
      y: p0.y,
      wp: 1,
      facing: 1,
      hp: maxHp,
      maxHp,
      shield: maxShield,
      maxShield,
      speed: def.speed,
      armor: def.armor || 0,
      stealth: !!def.stealth,
      revealed: false,
      revealTimer: 0,
      healer: !!def.healer,
      healCd: 2.2,
      slowTimer: 0,
      slowFactor: 0,
      stunTimer: 0,
      antiHealTimer: 0,
      vulnTimer: 0,
      bleedTimer: 0,
      bleedDps: 0,
      hitFlash: 0,
      onSlip: false,
      progress: 0,
      dead: false
    });
  }

  // =========================================================
  // 主公灑肉乾（破隱 + 攻速大爆發）
  // =========================================================
  function triggerSnack() {
    if (state.snackCd > 0 || state.phase === "over") return;
    state.snackCd = ECON.snackCooldown;
    state.snackTimer = ECON.snackDuration;
    for (const e of state.enemies) {
      if (!e.dead && e.stealth) {
        e.revealed = true;
        e.revealTimer = Math.max(e.revealTimer, 5.5);
        addFloatText(e.x, e.y - 54, "👁️ 破隱!", "#75d5ff", 14, true);
      }
    }
    addRing(400, 500, 320, "#ffaa44", 5);
    triggerShake(6);
    playSfx("wave");
    showToast("🥩 主公灑肉乾！全軍攻速 +55% 並炸出全場隱形刺客！");
    updateHud();
  }

  // =========================================================
  // 戰鬥運算主迴圈
  // =========================================================
  function triggerShake(power) {
    if (!state.shakeEnabled) return;
    state.shakeTime = 0.22;
    state.shakePower = Math.max(state.shakePower, power);
  }

  function addFloatText(x, y, text, color, size, big) {
    state.floatTexts.push({
      x: x + (Math.random() - 0.5) * 22,
      y,
      vx: (Math.random() - 0.5) * 24,
      vy: big ? -58 : -40,
      text,
      color,
      size: size || 14,
      big: !!big,
      life: big ? 0.95 : 0.72,
      maxLife: big ? 0.95 : 0.72
    });
  }

  function addRing(x, y, r, color, lineWidth) {
    state.particles.push({
      x, y, r, color, lineWidth: lineWidth || 3,
      ring: true, life: 0.34, maxLife: 0.34
    });
  }

  function addSparks(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 95;
      state.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        r: 3 + Math.random() * 3.5,
        color,
        life: 0.32 + Math.random() * 0.22,
        maxLife: 0.54
      });
    }
  }

  function damageEnemy(e, rawDmg, dmgType, tower, isCrit, opts) {
    if (e.dead) return;
    opts = opts || {};
    let dmg = rawDmg;

    // 易傷與破甲
    if (e.vulnTimer > 0) dmg *= 1.25;

    // 汜水關泡泡滑道：雷電傷害 +30%！
    if (e.onSlip && dmgType === "lightning") {
      dmg *= 1.30;
    }

    // 護盾減傷 / 碎盾判定
    if (e.shield > 0) {
      let shieldDmg = dmg;
      if (dmgType === "true" || isCrit || opts.breakMult) {
        shieldDmg *= (opts.breakMult || (tower ? tower.effArmorBreak : 1.0)) * (isCrit ? 1.55 : 1.35);
      } else if (dmgType === "phys") {
        shieldDmg = Math.max(e.maxShield * 0.06, dmg * 0.52);
      }
      e.shield -= shieldDmg;
      if (e.shield <= 0) {
        const overflow = -e.shield;
        e.shield = 0;
        e.stunTimer = Math.max(e.stunTimer, 0.65);
        addRing(e.x, e.y - 32, 54, "#7be0ff", 4);
        addFloatText(e.x, e.y - 68, "💥 碎盾暈眩!", "#7be0ff", 16, true);
        triggerShake(5);
        if (overflow > 0) e.hp -= overflow * 0.5;
      } else {
        e.hitFlash = 0.08;
        addFloatText(e.x, e.y - 54, `🛡️-${Math.round(shieldDmg)}`, "#7ce0ff", 13, false);
        recordDamage(tower, shieldDmg);
        return;
      }
    } else {
      if (dmgType === "phys" && e.armor > 0) {
        const effArmor = Math.max(0, e.armor - (tower && tower.branch === "B" && tower.heroId === "guanyu" ? 0.2 : 0));
        dmg *= (1 - effArmor);
      }
      e.hp -= dmg;
    }

    e.hitFlash = 0.08;
    recordDamage(tower, dmg);

    // 呂布殘血斬殺判定
    if (tower && tower.adjLubuExec > 0 && e.hp > 0 && !ENEMIES[e.type].boss) {
      if (e.hp / e.maxHp <= tower.adjLubuExec) {
        e.hp = 0;
        addFloatText(e.x, e.y - 72, "⚔️ 斬殺!", "#ff4d5a", 18, true);
        triggerShake(7);
        if (tower.branch === "A") tower.frenzyTimer = 3.0;
      }
    }

    // 分色傷害跳字
    const col = isCrit ? "#ffd859"
      : dmgType === "lightning" ? "#66d9ff"
      : dmgType === "true" ? "#ff5c6a"
      : dmgType === "bleed" ? "#d580ff"
      : "#fff9ec";
    addFloatText(
      e.x,
      e.y - 46,
      (isCrit ? "暴 " : "") + Math.round(dmg),
      col,
      isCrit ? 18 : 13.5,
      isCrit
    );
    if (isCrit) {
      playSfx("crit");
      triggerShake(4.2);
    } else if (!opts.silent) {
      playSfx("hit");
    }

    if (e.hp <= 0) {
      killEnemy(e, tower);
    }
  }

  function recordDamage(tower, amount) {
    if (!tower || amount <= 0) return;
    tower.waveDmg += amount;
    tower.totalDmg += amount;
    tower.recentHits.push({ t: state.time, dmg: amount });
  }

  function killEnemy(e, killer) {
    if (e.dead) return;
    e.dead = true;
    state.totalKills++;
    if (killer) killer.kills++;

    let reward = ENEMIES[e.type].gold;
    // 劉備招財光環額外肉乾
    for (const lb of state.towers) {
      if (lb.heroId === "liubei" && Math.hypot(lb.x - e.x, lb.y - e.y) <= lb.effRange * 1.1) {
        reward += lb.branch === "B" ? 5 : 2;
      }
    }
    state.gold += reward;
    addFloatText(e.x, e.y - 30, `+🍖${reward}`, "#ffdf6e", 13, false);
    addSparks(e.x, e.y - 28, ENEMIES[e.type].boss ? "#ff8844" : "#f6c95b", ENEMIES[e.type].boss ? 22 : 8);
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
      if (Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) {
        cands.push(e);
      }
    }
    if (!cands.length) return null;

    if (t.targetMode === "special") {
      const specs = cands.filter(e => ENEMIES[e.type].special || ENEMIES[e.type].boss);
      if (specs.length) {
        specs.sort((a, b) => (ENEMIES[b.type].healer ? 1 : 0) - (ENEMIES[a.type].healer ? 1 : 0) || b.progress - a.progress);
        return specs[0];
      }
    }
    if (t.targetMode === "strong") {
      cands.sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield));
      return cands[0];
    }
    if (t.targetMode === "weak") {
      cands.sort((a, b) => (a.hp + a.shield) - (b.hp + b.shield));
      return cands[0];
    }
    cands.sort((a, b) => b.progress - a.progress);
    return cands[0];
  }

  function fireTower(t, target) {
    const h = HEROES[t.heroId];
    t.atkCount++;
    t.atkAnim = 1.0;
    t.facing = target.x >= t.x ? 1 : -1;

    const isCrit = Math.random() < t.effCrit;
    const baseDmg = t.effDmg * (isCrit ? t.effCritMult : 1);

    // 諸葛亮：直接引動連鎖天雷
    if (t.heroId === "zhuge") {
      const maxChain = h.chain + (t.branch === "A" ? 2 : 0);
      const hitSet = new Set();
      let cur = target;
      let prevX = t.x, prevY = t.y - 48;
      for (let i = 0; i < maxChain && cur; i++) {
        hitSet.add(cur.id);
        state.beams.push({
          x1: prevX, y1: prevY, x2: cur.x, y2: cur.y - 32,
          color: cur.onSlip ? "#aef3ff" : "#56caff",
          width: cur.onSlip ? 5 : 3.4, jagged: true, life: 0.22, maxLife: 0.22
        });
        cur.slowTimer = Math.max(cur.slowTimer, 2.4);
        cur.slowFactor = Math.max(cur.slowFactor, t.branch === "B" ? 0.38 : 0.26);
        cur.antiHealTimer = Math.max(cur.antiHealTimer, 3.5);
        if (t.branch === "B") cur.vulnTimer = Math.max(cur.vulnTimer, 3.0);
        if (cur.onSlip && t.branch === "A") cur.stunTimer = Math.max(cur.stunTimer, 0.35);
        damageEnemy(cur, baseDmg * (i === 0 ? 1 : 0.78), "lightning", t, isCrit && i === 0, { silent: i > 0 });

        prevX = cur.x; prevY = cur.y - 32;
        let next = null, bestD = 170;
        for (const e of state.enemies) {
          if (e.dead || hitSet.has(e.id)) continue;
          const d = Math.hypot(e.x - cur.x, e.y - cur.y);
          if (d < bestD) { bestD = d; next = e; }
        }
        cur = next;
      }
      return;
    }

    // 桃園三結義·金絆連攜刀氣（每 3 擊）
    if (t.adjTaoyuan && t.atkCount % 3 === 0) {
      addRing(target.x, target.y - 24, 90, "#66f0b0", 4.5);
      for (const e of state.enemies) {
        if (!e.dead && Math.hypot(e.x - target.x, e.y - target.y) <= 95) {
          damageEnemy(e, t.effDmg * 0.85, "true", t, false, { silent: true });
        }
      }
      addFloatText(t.x, t.y - 110, "🍑 桃園連攜刀氣!", "#90ffca", 14, true);
    }

    // 發射帶粒子殘影的飛行彈道
    state.projectiles.push({
      x: t.x,
      y: t.y - 46,
      target,
      tx: target.x,
      ty: target.y - 28,
      speed: t.heroId === "lubu" ? 680 : t.heroId === "zhaoyun" ? 620 : 520,
      color: h.color,
      size: t.heroId === "lubu" ? 7.5 : 5.5,
      dmg: baseDmg,
      dmgType: h.dmgType,
      isCrit,
      tower: t,
      trail: [{ x: t.x, y: t.y - 46 }]
    });
  }

  function onProjectileHit(p) {
    const t = p.tower;
    const h = HEROES[t.heroId];
    const target = p.target;

    // 關羽 / 張飛範圍濺射
    const splashR = (h.splash || 0) * (t.heroId === "guanyu" && t.branch === "A" ? 1.28 : 1) + (t.heroId === "lubu" && t.branch === "B" ? 56 : 0);
    if (splashR > 0) {
      addRing(p.tx, p.ty, splashR, h.color, 3);
      for (const e of state.enemies) {
        if (e.dead) continue;
        if (Math.hypot(e.x - p.tx, e.y - p.ty) <= splashR) {
          const isMain = target && e.id === target.id;
          damageEnemy(e, p.dmg * (isMain ? 1 : 0.65), p.dmgType, t, p.isCrit && isMain, { silent: !isMain });
          if (t.heroId === "zhangfei") {
            e.antiHealTimer = Math.max(e.antiHealTimer, 4.0);
            const stunP = t.branch === "A" ? 0.36 : 0.22;
            if (Math.random() < stunP) e.stunTimer = Math.max(e.stunTimer, 0.75);
            if (t.branch === "B") { e.bleedTimer = 4.0; e.bleedDps = t.effDmg * 0.25; }
          }
          if (t.heroId === "guanyu" && t.branch === "B") {
            e.slowTimer = Math.max(e.slowTimer, 2.0);
            e.slowFactor = Math.max(e.slowFactor, 0.22);
          }
        }
      }
      // 張飛雷吼破隱（每 4 擊）
      if (t.heroId === "zhangfei" && t.branch === "A" && t.atkCount % 4 === 0) {
        addRing(t.x, t.y, t.effRange, "#ff8b4d", 4);
        for (const e of state.enemies) {
          if (!e.dead && e.stealth && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) {
            e.revealed = true;
            e.revealTimer = Math.max(e.revealTimer, 4.0);
          }
        }
      }
    } else if (target && !target.dead) {
      damageEnemy(target, p.dmg, p.dmgType, t, p.isCrit);
      // 趙雲貫穿額外目標
      if (t.heroId === "zhaoyun") {
        let extra = (h.pierce || 1) + (t.branch === "A" ? 2 : 0) - 1;
        for (const e of state.enemies) {
          if (extra <= 0) break;
          if (e.dead || e.id === target.id) continue;
          if (Math.hypot(e.x - target.x, e.y - target.y) <= 78) {
            damageEnemy(e, p.dmg * 0.72, "phys", t, false, { silent: true });
            extra--;
          }
        }
        if (t.branch === "B") target.vulnTimer = Math.max(target.vulnTimer, 2.5);
      }
    }
    addSparks(p.tx, p.ty, p.color, 5);
  }

  function updateSimulation(dt) {
    if (state.paused || state.phase === "over") return;
    const step = dt * state.speed;
    state.time += step;

    if (state.shakeTime > 0) state.shakeTime = Math.max(0, state.shakeTime - dt);
    if (state.snackCd > 0) state.snackCd = Math.max(0, state.snackCd - step);
    if (state.snackTimer > 0) state.snackTimer = Math.max(0, state.snackTimer - step);

    // 1. 出怪佇列
    if (state.phase === "battle" && state.spawnQueue.length > 0) {
      state.spawnTimer -= step;
      if (state.spawnTimer <= 0) {
        const nxt = state.spawnQueue.shift();
        spawnEnemy(nxt.type);
        state.spawnTimer = state.spawnQueue.length > 0 ? state.spawnQueue[0].delay : 0;
      }
    }

    // 2. 更新敵軍（含汜水關泡泡滑道 + 反隱偵測 + 醫療補血）
    const path = state.stage.path;
    const slipZones = state.stage.slipZones || [];

    for (const e of state.enemies) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) { e.slowTimer -= step; if (e.slowTimer <= 0) e.slowFactor = 0; }
      if (e.antiHealTimer > 0) e.antiHealTimer -= step;
      if (e.vulnTimer > 0) e.vulnTimer -= step;
      if (e.revealTimer > 0) {
        e.revealTimer -= step;
        if (e.revealTimer <= 0) e.revealed = false;
      }

      // 反隱光環即時偵測
      if (e.stealth && !e.revealed) {
        for (const t of state.towers) {
          if (t.canSeeStealth && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) {
            e.revealed = true;
            e.revealTimer = Math.max(e.revealTimer, 1.2);
            break;
          }
        }
      }

      // 流血持續傷
      if (e.bleedTimer > 0) {
        e.bleedTimer -= step;
        e.hp -= e.bleedDps * step;
        if (e.hp <= 0) { killEnemy(e, null); continue; }
      }

      // 醫療針筒兵 / 墨影魔王補血
      if (e.healer) {
        e.healCd -= step;
        if (e.healCd <= 0) {
          e.healCd = 3.0;
          let healedAny = false;
          for (const ally of state.enemies) {
            if (ally.dead || ally.hp >= ally.maxHp) continue;
            if (Math.hypot(ally.x - e.x, ally.y - e.y) <= 165) {
              const mult = ally.antiHealTimer > 0 ? 0.45 : 1.0;
              const amt = ally.maxHp * 0.16 * mult;
              ally.hp = Math.min(ally.maxHp, ally.hp + amt);
              state.beams.push({
                x1: e.x, y1: e.y - 30, x2: ally.x, y2: ally.y - 30,
                color: "#52e396", width: 3, life: 0.35, maxLife: 0.35
              });
              addFloatText(ally.x, ally.y - 54, `+${Math.round(amt)}`, "#6effae", 12, false);
              healedAny = true;
            }
          }
          if (healedAny) addRing(e.x, e.y - 24, 52, "#52e396", 2.5);
        }
      }

      // 檢查是否踩在汜水關泡泡滑道區
      e.onSlip = false;
      for (const z of slipZones) {
        const dx = (e.x - z.x) / z.r;
        const dy = (e.y - z.y) / (z.r * 0.72);
        if (dx * dx + dy * dy <= 1) { e.onSlip = true; break; }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= step;
        continue;
      }

      // 沿路徑移動
      const spd = e.speed * (1 - e.slowFactor) * (e.onSlip ? 1.40 : 1.0);
      const tgt = path[e.wp];
      if (!tgt) continue;
      const dx = tgt.x - e.x;
      const dy = tgt.y - e.y;
      const dist = Math.hypot(dx, dy);
      if (Math.abs(dx) > 1) e.facing = dx >= 0 ? 1 : -1;

      const move = spd * step;
      if (dist <= move) {
        e.x = tgt.x;
        e.y = tgt.y;
        e.progress += dist;
        e.wp++;
        if (e.wp >= path.length) {
          // 敵軍突破武聖祭壇！
          e.dead = true;
          state.leakedThisWave = true;
          const loss = ENEMIES[e.type].dmg || 1;
          state.hp = Math.max(0, state.hp - loss);
          triggerShake(9);
          addFloatText(400, 815, `💔 祭壇 -${loss}`, "#ff5252", 18, true);
          if (state.hp <= 0) {
            finishGame(false);
            return;
          }
        }
      } else {
        e.x += (dx / dist) * move;
        e.y += (dy / dist) * move;
        e.progress += move;
      }
    }

    // 清理已死亡敵軍
    state.enemies = state.enemies.filter(e => !e.dead);

    // 3. 犬將自動索敵攻擊
    for (const t of state.towers) {
      if (t.atkAnim > 0) t.atkAnim = Math.max(0, t.atkAnim - dt * 5);
      if (t.frenzyTimer > 0) t.frenzyTimer = Math.max(0, t.frenzyTimer - step);
      // 清除超過 5 秒的 DPS 紀錄
      while (t.recentHits.length && state.time - t.recentHits[0].t > 5) {
        t.recentHits.shift();
      }

      t.cd -= step;
      if (t.cd <= 0) {
        const tgt = pickTarget(t);
        if (tgt) {
          fireTower(t, tgt);
          let effSpd = t.effRate;
          if (state.snackTimer > 0) effSpd *= 1.55;
          if (t.frenzyTimer > 0) effSpd *= 1.45;
          t.cd = 1 / effSpd;
        }
      }
    }

    // 4. 更新飛行彈道
    const aliveProj = [];
    for (const p of state.projectiles) {
      if (p.target && !p.target.dead) {
        p.tx = p.target.x;
        p.ty = p.target.y - 28;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const move = p.speed * step;
      if (dist <= move) {
        onProjectileHit(p);
      } else {
        p.x += (dx / dist) * move;
        p.y += (dy / dist) * move;
        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 7) p.trail.shift();
        aliveProj.push(p);
      }
    }
    state.projectiles = aliveProj;

    // 5. 更新光束、粒子、傷害跳字
    state.beams = state.beams.filter(b => { b.life -= step; return b.life > 0; });
    state.particles = state.particles.filter(pt => {
      pt.life -= step;
      if (!pt.ring) {
        pt.x += (pt.vx || 0) * step;
        pt.y += (pt.vy || 0) * step;
        pt.vy = (pt.vy || 0) + 180 * step;
      }
      return pt.life > 0;
    });
    state.floatTexts = state.floatTexts.filter(f => {
      f.life -= dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 40 * dt;
      return f.life > 0;
    });

    // 6. 檢查波次結束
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
    closeDrawer();
    endOverlay.classList.remove("hidden");

    let stars = 0;
    if (win) {
      stars = state.hp >= 18 ? 3 : state.hp >= 10 ? 2 : 1;
      if ((campaign.stars[state.stageId] || 0) < stars) {
        campaign.stars[state.stageId] = stars;
        saveCampaign();
      }
    }

    document.getElementById("endBadge").textContent = win ? "🏆" : "💔";
    document.getElementById("endTitle").textContent = win
      ? `【${state.stage.shortName}】大獲全勝！`
      : `第 ${state.waveIdx + 1} 波祭壇失守`;
    document.getElementById("endStars").textContent = win ? "⭐".repeat(stars) + "☆".repeat(3 - stars) : "";
    document.getElementById("endDesc").textContent = win
      ? "犬關羽與三國眾犬完美守住武聖祭壇！你可以直接挑戰下一座關卡，或再衝三星滿血紀錄。"
      : "別灰心！你可以直接點下方「重打本波」時光倒流回開戰前重新調陣與反制。";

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
      bRetry.textContent = `⏪ 重打第 ${state.waveIdx + 1} 波（調整陣容）`;
      bRetry.onclick = retryCurrentWave;
      actions.appendChild(bRetry);
    }
    if (win && state.stageId === "courtyard") {
      const bNext = document.createElement("button");
      bNext.className = "primaryBtn";
      bNext.textContent = "🛁 前往第二關：汜水關濕滑澡堂";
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
    const bar = document.getElementById("bondBar");
    if (!bar) return;
    bar.innerHTML = state.activeBonds
      .map(b => `<span class="bondBadge ${b.gold ? "goldLink" : ""}">${b.text}</span>`)
      .join("");
  }

  function updateHud() {
    document.getElementById("stageNameShort").textContent = state.stage.shortName;
    document.getElementById("valGold").textContent = Math.floor(state.gold);
    document.getElementById("valHp").textContent = state.hp;
    document.getElementById("valWave").textContent = `${state.waveIdx + 1}/${state.stage.waves.length}`;

    // 利息預估膠囊
    const { gain, cap } = calcInterestPreview();
    const ep = document.getElementById("econPill");
    if (ep) {
      ep.textContent = state.leakedThisWave
        ? `⚠️ 本波漏怪 · 息 +🍖${gain}/${cap}`
        : `🔥 ${state.streak}連無傷 · 息 +🍖${gain}/${cap}`;
    }

    // 左上特種預警 + 地形提示
    const warnRow = document.getElementById("warnRow");
    if (warnRow) {
      const chips = [];
      if (state.stageId === "bathhouse") {
        chips.push(`<span class="warnChip terrain" onclick="window.__openCodex()">🫧 泡泡滑道：移速+40% ⚡雷傷+30%</span>`);
      }
      const nextWave = state.stage.waves[state.waveIdx];
      if (nextWave) {
        const types = new Set(nextWave.groups.map(g => g.t));
        if (types.has("shield")) chips.push(`<span class="warnChip" onclick="window.__openCodex()">🛡️ 預警：護盾泡澡球</span>`);
        if (types.has("assassin")) chips.push(`<span class="warnChip" onclick="window.__openCodex()">👻 預警：隱形跳蚤刺客</span>`);
        if (types.has("medic")) chips.push(`<span class="warnChip" onclick="window.__openCodex()">💉 預警：醫療針筒兵</span>`);
        if (types.has("boss_dryer") || types.has("boss_clipper") || types.has("boss_vet")) {
          chips.push(`<span class="warnChip" onclick="window.__openCodex()">👑 頭目降臨！</span>`);
        }
      }
      warnRow.innerHTML = chips.join("");
    }

    // 主公灑肉乾按鈕
    const btnSnack = document.getElementById("btnSnack");
    const snackSub = document.getElementById("snackCdText");
    if (state.snackTimer > 0) {
      btnSnack.disabled = true;
      snackSub.textContent = `🔥 狂熱中 ${state.snackTimer.toFixed(1)}s`;
    } else if (state.snackCd > 0) {
      btnSnack.disabled = true;
      snackSub.textContent = `冷卻 ${Math.ceil(state.snackCd)}s`;
    } else {
      btnSnack.disabled = false;
      snackSub.textContent = "就緒 · 破隱爆發";
    }

    // 開波 / 提前放下一波按鈕
    const btnWave = document.getElementById("btnNextWave");
    const wMain = document.getElementById("nextWaveMain");
    const wSub = document.getElementById("nextWaveSub");
    const earlyBonus = calcEarlyBonus();

    if (state.phase === "prep") {
      btnWave.disabled = false;
      btnWave.className = "actBtn start";
      wMain.textContent = `⚔️ 迎戰第 ${state.waveIdx + 1} 波`;
      wSub.textContent = state.towers.length ? "開戰前撤防 100% 退費" : "點地圖翡翠石座佈陣";
    } else if (earlyBonus > 0) {
      btnWave.disabled = false;
      btnWave.className = "actBtn early";
      wMain.textContent = `⚡ 提前開第 ${state.waveIdx + 2} 波`;
      wSub.textContent = `現領賞金 +🍖${earlyBonus}`;
    } else {
      btnWave.disabled = true;
      btnWave.className = "actBtn start";
      const remain = state.spawnQueue.length + state.enemies.length;
      wMain.textContent = `⚔️ 第 ${state.waveIdx + 1} 波激戰中`;
      wSub.textContent = `剩餘敵軍 ${remain} 隻`;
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

  function closeDrawer() {
    state.drawerMode = "none";
    state.selectedPadId = null;
    drawer.classList.add("hidden");
  }

  function renderDrawer() {
    if (state.drawerMode === "dps") {
      renderDpsPanel();
      return;
    }
    if (state.drawerMode !== "pad" || state.selectedPadId === null) return;

    const pad = state.stage.pads[state.selectedPadId];
    if (!pad) return;
    const tower = state.towers.find(t => t.padId === pad.id);

    if (!tower) {
      // 空翡翠石座：點座部署犬將（含高清武將頭像 + 射程與鄰位羈絆預覽）
      drawerTitle.textContent = `部署犬將 · #${pad.id + 1} 號石座`;
      drawerSub.textContent = "點選下方犬將預覽射程與鄰位羈絆，確認後部署";

      const prevHero = HEROES[state.previewHeroId] || HEROES.guanyu;
      const adjTowers = state.towers.filter(t => Math.hypot(t.x - pad.x, t.y - pad.y) <= ECON.adjDist);
      const bondHint = adjTowers.length
        ? `🔗 鄰近友軍：${adjTowers.map(t => HEROES[t.heroId].name).join("、")}（擺放可觸發三國鄰位羈絆！）`
        : "💡 此位置目前無鄰近犬將（非常適合柯基呂布觸發「獨行無雙」攻速 +20%）";

      drawerBody.innerHTML = `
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
          <div class="previewBondNote">${bondHint}</div>
          <button id="btnConfirmBuild" class="primaryBtn" ${state.gold < prevHero.cost ? "disabled" : ""}>
            ✅ 確認部署 ${prevHero.name}（🍖 ${prevHero.cost}）
          </button>
        </div>
      `;

      drawerBody.querySelectorAll(".heroCard").forEach(btn => {
        btn.onclick = () => {
          state.previewHeroId = btn.dataset.hid;
          renderDrawer();
        };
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
          updateHud();
          renderDrawer();
          autoSave();
        };
      }
      return;
    }

    // 已有犬將：顯示升級、專精分支、RO 四項鍛煉、索敵模式與智慧退費
    const h = HEROES[tower.heroId];
    const upCost = tower.level < 5 ? Math.round(h.cost * (0.75 + tower.level * 0.45)) : 0;
    const refundRate = !tower.fought ? 1.0 : 0.8;
    const refundGold = Math.round(tower.spent * refundRate);

    drawerTitle.textContent = `${h.name} · Lv.${tower.level}`;
    drawerSub.textContent = `#${pad.id + 1} 號石座${tower.canSeeStealth ? " · 👁️ 具反隱視野" : ""}`;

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
      branchHtml = `<div class="previewBondNote">🌟 已覺醒流派【${bObj.name}】：${bObj.desc}</div>`;
    }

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
          <div class="previewDesc">${h.role} · 累計擊殺 ${tower.kills} 隻</div>
        </div>
      </div>

      <div class="statGrid">
        <div class="statCell"><span>攻擊力</span><b>${Math.round(tower.effDmg)}</b></div>
        <div class="statCell"><span>攻速/秒</span><b>${tower.effRate.toFixed(2)}</b></div>
        <div class="statCell"><span>射程</span><b>${Math.round(tower.effRange)}</b></div>
        <div class="statCell"><span>暴擊率</span><b>${Math.round(tower.effCrit * 100)}%</b></div>
      </div>

      ${tower.level < 5 ? `
        <button id="btnUpgrade" class="primaryBtn" ${state.gold < upCost ? "disabled" : ""}>
          ⬆️ 晉升 Lv.${tower.level + 1}（🍖 ${upCost}）${tower.level === 4 ? "· 解鎖環繞飛刃" : ""}
        </button>
      ` : `<div class="previewBondNote" style="text-align:center">✨ 已達滿級武聖境界（環繞翡翠飛刃常駐）</div>`}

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

      <button id="btnSell" class="primaryBtn danger" style="margin-top:12px">
        ♻️ 撤防退費（+${refundGold} 🍖 · ${refundRate === 1 ? "未開戰100%全退" : "80%退費"}）
      </button>
    `;

    const bUp = document.getElementById("btnUpgrade");
    if (bUp) {
      bUp.onclick = () => {
        if (state.gold < upCost || tower.level >= 5) return;
        state.gold -= upCost;
        tower.spent += upCost;
        tower.level++;
        recalcBondsAndStats();
        playSfx("build");
        addRing(tower.x, tower.y, 72, "#ffe066", 4);
        updateHud();
        renderDrawer();
        autoSave();
      };
    }

    drawerBody.querySelectorAll(".branchBtn").forEach(btn => {
      btn.onclick = () => {
        tower.branch = btn.dataset.br;
        recalcBondsAndStats();
        playSfx("build");
        showToast(`🌟 ${h.name} 覺醒【${h.branches[tower.branch].name}】！`);
        renderDrawer();
        autoSave();
      };
    });

    drawerBody.querySelectorAll(".targetBtn").forEach(btn => {
      btn.onclick = () => {
        tower.targetMode = btn.dataset.tm;
        renderDrawer();
        autoSave();
      };
    });

    drawerBody.querySelectorAll(".forgeBtn").forEach(btn => {
      btn.onclick = () => {
        const f = FORGE_ITEMS.find(x => x.id === btn.dataset.fid);
        const cur = tower.forge[f.id] || 0;
        const cost = f.baseCost + cur * f.stepCost;
        if (cur >= f.max || state.gold < cost) return;
        state.gold -= cost;
        tower.spent += cost;
        tower.forge[f.id] = cur + 1;
        recalcBondsAndStats();
        playSfx("coin");
        if (f.id === "eye" && cur + 1 === 2) {
          showToast(`👁️ ${h.name} 鷹眼 +2，覺醒反隱破潛行！`);
        }
        updateHud();
        renderDrawer();
        autoSave();
      };
    });

    document.getElementById("btnSell").onclick = () => {
      state.gold += refundGold;
      state.towers = state.towers.filter(x => x.id !== tower.id);
      recalcBondsAndStats();
      playSfx("coin");
      showToast(`♻️ 已撤防並退回 +🍖${refundGold}`);
      updateHud();
      renderDrawer();
      autoSave();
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
        const isSlack = row.t.heroId !== "liubei" && sum > 400 && row.val < avg * 0.32;
        return `
          <div class="dpsRow" data-pid="${row.t.padId}">
            <img class="heroThumb" style="width:44px;height:44px" src="${ART.getPortrait(row.t.heroId, "hero", row.t.level)}" alt="${h.name}">
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                <b style="font-size:13px">${h.name} Lv.${row.t.level} ${isMvp ? '<span class="tagMvp">👑MVP</span>' : ""} ${isSlack ? '<span class="tagSlack">🐟划水中</span>' : ""}</b>
                <span style="font-size:11.5px;font-weight:800;color:#8a5508">${Math.round(row.val)} (${pct}%)</span>
              </div>
              <div style="font-size:10.5px;color:#5d6558;margin-top:2px">5秒DPS: ${Math.round(row.dps5)} · 擊殺: ${row.t.kills}</div>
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

  // =========================================================
  // 戰役關卡選單 / 敵情圖鑑 / 軍機存檔 Modal
  // =========================================================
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
    modalTitle.textContent = "📖 敵情與地形反制圖鑑";
    const list = ["shield", "assassin", "medic", "slime", "dryer", "clipper", "shadow", "boss_vet"];
    modalBody.innerHTML = `
      <div class="stageFeat bath" style="margin-bottom:10px">
        <b>🛁 汜水關地形機關【泡泡滑道】：</b><br>
        敵軍踩過三處發光泡泡積水時會打滑加速 <b>+40%</b>，但身體濕透導致承受<b>⚡ 雷電傷害 +30%</b>（邊牧・諸葛亮主場！）。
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
        遊戲會在佈陣與波次結束時自動存檔。若本波漏怪或翻車，也可隨時點下方按鈕時光倒流重打本波！
      </div>
      ${state.waveSnapshot ? `
        <button id="btnModalRetry" class="primaryBtn" style="margin-bottom:10px">
          ⏪ 時光倒流：重打第 ${state.waveIdx + 1} 波
        </button>
      ` : ""}
      <div class="secLabel"><span>📤 跨裝置存檔序號（複製貼到別台手機／電腦）</span></div>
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
      if (importSaveCode(document.getElementById("txtSaveCode").value)) {
        modalOverlay.classList.add("hidden");
      }
    };
    modalOverlay.classList.remove("hidden");
  }

  // =========================================================
  // 自由平移 + 雙指中點縮放 + 精準 2D 點座（零中心旋轉！）
  // =========================================================
  const pointers = new Map();
  let dragStart = null;
  let movedDist = 0;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;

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
      movedDist = 999; // 防止雙指放開誤觸點擊
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    const rect = canvas.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    pointers.set(e.pointerId, pt);

    if (pointers.size === 1 && dragStart) {
      const dx = pt.x - dragStart.x;
      const dy = pt.y - dragStart.y;
      movedDist = Math.max(movedDist, Math.hypot(dx, dy));
      if (movedDist > 6) {
        cam.x = dragStart.camX + dx;
        cam.y = dragStart.camY + dy;
        clampCam();
      }
    } else if (pointers.size === 2 && pinchStartDist > 10) {
      const arr = Array.from(pointers.values());
      const dist = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
      const midX = (arr[0].x + arr[1].x) / 2;
      const midY = (arr[0].y + arr[1].y) / 2;
      zoomAtScreenPoint(midX, midY, pinchStartZoom * (dist / pinchStartDist));
    }
  });

  function onPointerUp(e) {
    const pt = pointers.get(e.pointerId);
    pointers.delete(e.pointerId);

    if (pointers.size === 0 && pt && movedDist <= 10) {
      handleMapTap(pt.x, pt.y);
    }
    if (pointers.size === 1) {
      const rem = Array.from(pointers.values())[0];
      dragStart = { x: rem.x, y: rem.y, camX: cam.x, camY: cam.y };
    } else {
      dragStart = null;
    }
  }
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);

  // 滑鼠滾輪定點縮放（電腦端好操作）
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.14 : 0.88;
    zoomAtScreenPoint(sx, sy, cam.zoom * factor);
  }, { passive: false });

  function handleMapTap(sx, sy) {
    const w = screenToWorld(sx, sy);
    // 動態觸控補償半徑（小螢幕至少給 30px CSS 點擊半徑）
    const hitR = Math.max(46, 30 / cam.scale);
    let best = null, bestD = hitR;
    for (const pad of state.stage.pads) {
      const d = Math.hypot(w.x - pad.x, w.y - pad.y);
      if (d < bestD) { bestD = d; best = pad; }
    }
    if (best) {
      openPadDrawer(best.id);
    } else {
      closeDrawer();
    }
  }

  // =========================================================
  // 按鈕事件與快捷鍵綁定
  // =========================================================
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
  document.getElementById("btnSound").onclick = (e) => {
    state.soundEnabled = !state.soundEnabled;
    e.currentTarget.textContent = state.soundEnabled ? "🔊" : "🔇";
  };
  document.getElementById("btnShake").onclick = (e) => {
    state.shakeEnabled = !state.shakeEnabled;
    e.currentTarget.classList.toggle("on", state.shakeEnabled);
  };
  document.getElementById("btnFps").onclick = (e) => {
    state.fps30 = !state.fps30;
    e.currentTarget.textContent = state.fps30 ? "🔋30" : "🔋60";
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

  document.getElementById("btnCloseDrawer").onclick = closeDrawer;
  document.getElementById("drawerHandle").onclick = closeDrawer;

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
    if (e.key === "Escape") { closeDrawer(); modalOverlay.classList.add("hidden"); }
  });

  // 摺疊機展開/收合與瀏覽器網址列動態適配
  let resizeTimer = null;
  function scheduleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => resizeCanvas(cam.zoom <= 1.02), 80);
  }
  window.addEventListener("resize", scheduleResize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleResize);
  document.addEventListener("visibilitychange", () => { if (document.hidden) autoSave(); });

  // =========================================================
  // 啟動與主迴圈
  // =========================================================
  ART.preloadAll(() => {
    if (state.drawerMode !== "none") renderDrawer();
  });

  // 嘗試自動讀取上次本機存檔
  let loaded = false;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && obj.v === 16) loaded = applySerializableState(obj);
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

  // 立即繪製首幀防止白屏
  ART.render(ctx, state, cam, cam.viewW, cam.viewH);
  requestAnimationFrame(frame);
})();
