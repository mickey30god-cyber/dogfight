/* =========================================================
   犬關羽：墨影無雙 v4.0 — 雙模式 × 犬兵軍團 × 武將衝陣無雙 × 主公雲端存檔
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
  const { MAP_W, MAP_H, ECON, EXP_TABLE, FRONTIER_LANES, SOLDIERS, RELICS, HEROES, ENEMIES, STAGES, getMetaUpgradeCost, makeEndlessWave } = DATA;

  const APP_VERSION = window.TD_APP_VERSION || "v4.0";
  const LORDS_KEY = "dogGuanyu_lords_v40";
  const ACTIVE_LORD_KEY = "dogGuanyu_activeLord_v40";
  const LB_KEY = "dogGuanyu_lb_v40";
  // 沿用您的 Google Apps Script 網址（支援排行榜＋主公雲端自動存檔！）
  const CLOUD_LB_URL = "https://script.google.com/macros/s/AKfycbykMWWNVxH34YAAXMQRb_uc3TcvCT-2ufSDWRxqJ2MEsYakLtleC8Yi9YGVfIrQPxTi/exec";

  // =========================================================
  // 主公帳號與全自動雲端存檔系統
  // =========================================================
  let lordsDB = {};
  let activeLordName = "";
  let leaderboard = [];
  let cloudLbLoading = false;
  let cloudSyncTimer = null;

  try {
    const r = localStorage.getItem(LORDS_KEY);
    if (r) lordsDB = JSON.parse(r) || {};
  } catch (e) { lordsDB = {}; }
  try { activeLordName = localStorage.getItem(ACTIVE_LORD_KEY) || ""; } catch (e) {}
  try {
    const rlb = localStorage.getItem(LB_KEY);
    if (rlb) leaderboard = JSON.parse(rlb);
    if (!Array.isArray(leaderboard)) leaderboard = [];
  } catch (e) { leaderboard = []; }

  function createEmptyLord(name) {
    return {
      name,
      meat: 30, // 新主公軍糧見面禮，可直接體驗養角或犒賞三軍
      heroMeta: { guanyu: 1, zhangfei: 1, zhaoyun: 1, lubu: 1, zhuge: 1, liubei: 1 },
      starsA: {},
      starsB: {},
      bestEndless: 0,
      runA: null,
      runB: null,
      updatedAt: Date.now()
    };
  }

  function getLord() {
    if (!activeLordName || !lordsDB[activeLordName]) {
      const names = Object.keys(lordsDB);
      if (names.length > 0) activeLordName = names[0];
      else {
        activeLordName = "無名主公";
        lordsDB[activeLordName] = createEmptyLord(activeLordName);
      }
    }
    const p = lordsDB[activeLordName];
    if (!p.heroMeta) p.heroMeta = { guanyu: 1, zhangfei: 1, zhaoyun: 1, lubu: 1, zhuge: 1, liubei: 1 };
    if (!p.starsA) p.starsA = {};
    if (!p.starsB) p.starsB = {};
    return p;
  }

  function saveLordsLocal() {
    try {
      const p = getLord();
      p.updatedAt = Date.now();
      localStorage.setItem(LORDS_KEY, JSON.stringify(lordsDB));
      localStorage.setItem(ACTIVE_LORD_KEY, activeLordName);
    } catch (e) {}
  }

  function scheduleCloudProfileSync() {
    if (!CLOUD_LB_URL || !activeLordName || activeLordName === "無名主公") return;
    clearTimeout(cloudSyncTimer);
    cloudSyncTimer = setTimeout(() => {
      const p = getLord();
      const payload = {
        action: "save_profile",
        lordName: p.name,
        profile: {
          name: p.name, meat: Math.floor(p.meat || 0),
          heroMeta: p.heroMeta, starsA: p.starsA, starsB: p.starsB,
          bestEndless: p.bestEndless || 0, updatedAt: Date.now()
        }
      };
      fetch(CLOUD_LB_URL, {
        method: "POST", mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      }).catch(() => {});
    }, 1500);
  }

  async function tryLoadCloudProfile(name) {
    if (!CLOUD_LB_URL || !name) return null;
    try {
      const res = await fetch(`${CLOUD_LB_URL}?action=load_profile&lord=${encodeURIComponent(name)}&t=${Date.now()}`);
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.profile && data.profile.name) return data.profile;
    } catch (e) {}
    return null;
  }

  function saveLeaderboard() {
    try { localStorage.setItem(LB_KEY, JSON.stringify(leaderboard.slice(0, 60))); } catch (e) {}
  }

  async function syncCloudLeaderboard(forceRender) {
    if (!CLOUD_LB_URL) return;
    cloudLbLoading = true;
    try {
      const res = await fetch(CLOUD_LB_URL + "?t=" + Date.now(), { method: "GET" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          leaderboard = data.sort((a, b) => Number(b.score) - Number(a.score)).slice(0, 60);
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
    if (endlessWave >= 20 || score >= 32000) return "S+";
    if (win && score >= 14000) return "S";
    if (win || score >= 8000) return "A";
    if (score >= 4000) return "B";
    return "C";
  }

  function submitLeaderboardEntry(nick, finalScore, win) {
    const cleanNick = (nick || activeLordName || "").trim().slice(0, 12) || "無名主公";
    const waveReached = win && !state.endlessMode ? state.stage.waves.length : (state.waveIdx + 1);
    const entry = {
      id: Date.now() + "_" + Math.floor(Math.random() * 999),
      nick: cleanNick,
      stageId: state.stageId,
      stageName: `${state.stage.shortName}(${state.gameMode})`,
      score: Math.round(finalScore),
      wave: waveReached,
      endless: !!state.endlessMode,
      heroes: state.units.filter(u => u.isHero).length,
      grade: calcGrade(finalScore, win, state.endlessMode ? waveReached : 0),
      date: new Date().toISOString().slice(0, 10)
    };
    leaderboard.push(entry);
    leaderboard.sort((a, b) => b.score - a.score);
    saveLeaderboard();
    if (CLOUD_LB_URL) {
      fetch(CLOUD_LB_URL, {
        method: "POST", mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(entry)
      }).then(() => setTimeout(() => syncCloudLeaderboard(false), 1200)).catch(() => {});
    }
    return entry;
  }

  // =========================================================
  // DOM 參考與精簡音效引擎
  // =========================================================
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

  let audioCtx = null;
  function unlockAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
    } catch (e) {}
  }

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
        osc.frequency.exponentialRampToValueAtTime(95, now + 0.055);
        gain.gain.setValueAtTime(0.05, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        osc.start(now); osc.stop(now + 0.06);
      } else if (type === "crit" || type === "combo") {
        osc.type = "sawtooth"; osc.frequency.setValueAtTime(type === "combo" ? 660 : 520, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.12);
        gain.gain.setValueAtTime(0.085, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now); osc.stop(now + 0.13);
      } else if (type === "coin") {
        osc.type = "sine"; osc.frequency.setValueAtTime(820, now); osc.frequency.setValueAtTime(1100, now + 0.05);
        gain.gain.setValueAtTime(0.065, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        osc.start(now); osc.stop(now + 0.14);
      } else if (type === "build" || type === "move") {
        osc.type = "triangle"; osc.frequency.setValueAtTime(360, now); osc.frequency.exponentialRampToValueAtTime(680, now + 0.11);
        gain.gain.setValueAtTime(0.08, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc.start(now); osc.stop(now + 0.13);
      } else if (type === "wave") {
        osc.type = "sawtooth"; osc.frequency.setValueAtTime(190, now); osc.frequency.exponentialRampToValueAtTime(410, now + 0.22);
        gain.gain.setValueAtTime(0.08, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
        osc.start(now); osc.stop(now + 0.24);
      }
    } catch (e) {}
  }

  // =========================================================
  // 核心遊戲狀態
  // =========================================================
  const state = {
    gameMode: "A",          // "A" (九曲突擊) | "B" (三排陣地割草)
    stageId: "bamboo_zig",
    stage: DATA.getStage("bamboo_zig"),
    coins: ECON.startCoins, // 💰 局內銅錢
    meatEarned: 0,          // 本局累積斬獲的鮮肉
    meatFrac: 0,            // 鮮肉小數累進
    valor: 10,              // 🎖️ 軍威值（召犬武將用，開局給 10 點）
    hp: ECON.startHp,
    maxHp: ECON.startHp,
    waveIdx: 0,
    phase: "prep",
    streak: 0,
    leakedThisWave: false,
    speed: 1,
    inTitle: true,
    paused: false,
    soundEnabled: true,
    fps30: false,
    time: 0,
    moraleCd: 0,
    moraleTimer: 0,
    moraleIsMeat: false,
    selectedPadId: null,
    selectedUnitId: null,
    movingUnitId: null,
    autoUltMode: "boss",    // "boss" | "auto" | "off"
    showCutIn: true,
    autoWave: false,
    autoWaveTimer: 0,
    relics: [],
    endlessMode: false,
    teamAtkBuffTimer: 0,
    drawerMode: "none",     // "none" | "overview" | "pad" | "unit" | "summon" | "dps"
    dpsScope: "wave",
    units: [],              // 包含普通犬兵 (!isHero) 與唯一犬武將 (isHero)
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
    score: 0,
    scoreSubmitted: false,
    lbTab: "stage",
    manualTab: "guide",
    lastHudCoins: -1,
    lastHudMeat: -1,
    lastHudHp: -1
  };

  const cam = {
    viewW: 400, viewH: 700,
    baseScale: 0.5, zoom: 1.0, scale: 0.5,
    x: 0, y: 0, minZoom: 1.0, maxZoom: 2.35
  };

  function isWideDocked() {
    return window.innerWidth >= 700 && !document.body.classList.contains("fullStage");
  }

  function getActivePads() {
    return state.gameMode === "B" ? state.stage.modeBPads : state.stage.pads;
  }

  function getStarsMap() {
    const p = getLord();
    return state.gameMode === "B" ? p.starsB : p.starsA;
  }

  function isStageUnlocked(st) {
    if (!st) return false;
    if (st.index <= 1) return true;
    const sm = getStarsMap();
    if ((sm[st.id] || 0) >= 1) return true;
    const prev = STAGES.find(s => s.index === st.index - 1);
    return !!(prev && (sm[prev.id] || 0) >= 1);
  }

  function resizeCanvas(resetView) {
    const dpr = Math.min(window.devicePixelRatio || 1, state.fps30 ? 1.5 : 2);
    const rect = document.getElementById("stageWrap").getBoundingClientRect();
    cam.viewW = Math.max(240, rect.width || window.innerWidth);
    cam.viewH = Math.max(300, rect.height || window.innerHeight);
    canvas.width = Math.round(cam.viewW * dpr);
    canvas.height = Math.round(cam.viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const topSafe = 38, botSafe = 54;
    const availH = Math.max(220, cam.viewH - topSafe - botSafe);
    const fitW = cam.viewW / MAP_W;
    const fitH = availH / MAP_H;
    cam.baseScale = Math.min(fitW, fitH);
    if (document.body.classList.contains("fullStage") && cam.viewW >= 700) {
      cam.baseScale = Math.min(fitW * 0.98, fitH * 1.45);
    }
    cam.scale = cam.baseScale * cam.zoom;

    if (resetView) {
      cam.zoom = 1.0; cam.scale = cam.baseScale;
      cam.x = (cam.viewW - MAP_W * cam.scale) / 2;
      cam.y = MAP_H * cam.scale <= availH ? topSafe + (availH - MAP_H * cam.scale) / 2 : topSafe;
    }
    clampCam(); updateZoomBtn();
    if (isWideDocked() && state.drawerMode === "none") {
      state.drawerMode = "overview"; drawer.classList.remove("hidden"); renderDrawer();
    } else if (!isWideDocked() && state.drawerMode === "overview") {
      state.drawerMode = "none"; drawer.classList.add("hidden");
    }
  }

  function clampCam() {
    cam.scale = cam.baseScale * cam.zoom;
    const mw = MAP_W * cam.scale, mh = MAP_H * cam.scale;
    const mx = 36, my = 64;
    cam.x = mw <= cam.viewW ? (cam.viewW - mw) / 2 : Math.min(mx, Math.max(cam.viewW - mw - mx, cam.x));
    cam.y = mh <= cam.viewH ? (cam.viewH - mh) / 2 : Math.min(my, Math.max(cam.viewH - mh - my, cam.y));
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

  // =========================================================
  // 精簡不擋視野通知（嚴格 1 條取代制・1.25 秒自動淡出！）
  // =========================================================
  let toastTimer = null;
  function showToast(msg, cls) {
    const box = document.getElementById("toastBox");
    if (!box) return;
    box.innerHTML = "";
    const el = document.createElement("div");
    el.className = "toastItem" + (cls ? " " + cls : "");
    el.textContent = msg;
    box.appendChild(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.remove(); }, 1350);
  }

  let bossAlertTimer = null;
  function showBossAlert(bossName) {
    const el = document.getElementById("bossAlert");
    if (!el) return;
    el.textContent = `⚠️ ${bossName} 降臨！`;
    el.classList.remove("hidden");
    clearTimeout(bossAlertTimer);
    bossAlertTimer = setTimeout(() => el.classList.add("hidden"), 1550);
  }

  // =========================================================
  // 主畫面與主公切換
  // =========================================================
  function updateTitleScreenUI() {
    const p = getLord();
    const sm = getStarsMap();
    const totalStars = STAGES.reduce((s, st) => s + (sm[st.id] || 0), 0);
    const unlockedCnt = STAGES.filter(st => isStageUnlocked(st)).length;

    const lEl = document.getElementById("titleLordName");
    if (lEl) lEl.textContent = p.name;
    const mlEl = document.getElementById("menuLordName");
    if (mlEl) mlEl.textContent = p.name;
    const mEl = document.getElementById("titleMeatBadge");
    if (mEl) mEl.textContent = `🍖 ${Math.floor(p.meat || 0)}`;
    const sEl = document.getElementById("titleStarBadge");
    if (sEl) sEl.textContent = `⭐ ${totalStars}/${STAGES.length * 3}`;

    const bA = document.getElementById("btnModeA");
    const bB = document.getElementById("btnModeB");
    if (bA) bA.classList.toggle("active", state.gameMode === "A");
    if (bB) bB.classList.toggle("active", state.gameMode === "B");

    const hasProg = state.units.length > 0 || state.waveIdx > 0;
    const playMain = document.getElementById("titlePlayMain");
    const playSub = document.getElementById("titlePlaySub");
    const stagesBtn = document.getElementById("btnTitleStages");
    if (playMain) playMain.textContent = hasProg ? "⚔️ 繼續征戰" : "⚔️ 開始征戰";
    if (playSub) {
      const mTag = state.gameMode === "B" ? "三排割草" : "九曲突擊";
      playSub.textContent = hasProg
        ? `${mTag}・${state.stage.shortName} 第${state.waveIdx + 1}波`
        : `${mTag}・${state.stage.name}`;
    }
    if (stagesBtn) stagesBtn.textContent = `🗺️ 關卡（${unlockedCnt}/${STAGES.length}）`;
  }

  function switchGameMode(mode) {
    if (state.gameMode === mode) return;
    autoSaveRun();
    state.gameMode = mode;
    loadActiveModeRun();
    updateTitleScreenUI();
    playSfx("coin");
  }

  function dismissTitleScreen() {
    if (!state.inTitle) return;
    unlockAudio();
    state.inTitle = false;
    if (titleScreen) titleScreen.classList.add("hidden");
    resizeCanvas(true);
    updateHud();
    playSfx("wave");
  }

  function openTitleScreen() {
    cancelMoveMode();
    closePopovers();
    autoSaveRun();
    state.inTitle = true;
    updateTitleScreenUI();
    if (titleScreen) titleScreen.classList.remove("hidden");
  }

  function openLordModal(isFirstSetup) {
    modalTitle.textContent = isFirstSetup ? "📜 冊封主公名號" : "👤 切換 / 新增主公";
    const names = Object.keys(lordsDB).filter(n => n !== "無名主公");
    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;margin-bottom:8px">
        取個專屬主公名號，系統將全程自動存檔並同步至雲端！新增主公可從零重新開荒。
      </div>
      <div style="display:flex;gap:6px;margin-bottom:10px">
        <input id="inpNewLord" class="nickInput" maxlength="12" placeholder="輸入主公名號（如：乾冰）" value="">
        <button id="btnCreateLord" class="primaryBtn" style="width:auto;margin-top:0;padding:0 14px;min-height:38px">✨ 啟程</button>
      </div>
      ${names.length > 0 ? `
        <div class="secLabel"><span>📋 已冊封主公（點擊切換）</span><span>${names.length} 位</span></div>
        ${names.map(n => {
          const lp = lordsDB[n];
          const stars = Object.values(lp.starsA || {}).reduce((a, b) => a + b, 0) + Object.values(lp.starsB || {}).reduce((a, b) => a + b, 0);
          return `
            <div class="lordRow ${n === activeLordName ? "active" : ""}">
              <div>
                <b style="font-size:13px">${n} ${n === activeLordName ? "（目前）" : ""}</b>
                <div style="font-size:10.5px;color:#556051;font-weight:700">🍖 ${Math.floor(lp.meat || 0)} 鮮肉 · ⭐ ${stars} 星</div>
              </div>
              ${n !== activeLordName ? `<button class="primaryBtn secondary" style="width:auto;margin-top:0;min-height:32px;padding:0 12px;font-size:11.5px" data-sw-lord="${n}">切換</button>` : ""}
            </div>
          `;
        }).join("")}
      ` : ""}
    `;
    document.getElementById("btnCreateLord").onclick = async () => {
      const val = (document.getElementById("inpNewLord").value || "").trim().slice(0, 12);
      if (!val) { showToast("請輸入主公名號"); return; }
      autoSaveRun();
      if (!lordsDB[val]) {
        // 先試著從雲端抓這位主公的進度（支援換機無痛續玩！）
        const cloudP = await tryLoadCloudProfile(val);
        lordsDB[val] = cloudP ? Object.assign(createEmptyLord(val), cloudP) : createEmptyLord(val);
        // 清掉預設臨時帳號
        if (lordsDB["無名主公"] && Object.keys(lordsDB).length > 1) delete lordsDB["無名主公"];
      }
      activeLordName = val;
      saveLordsLocal();
      loadActiveModeRun();
      updateTitleScreenUI();
      modalOverlay.classList.add("hidden");
      showToast(`👑 歡迎主公【${val}】！`);
      scheduleCloudProfileSync();
    };
    modalBody.querySelectorAll("[data-sw-lord]").forEach(btn => {
      btn.onclick = () => {
        autoSaveRun();
        activeLordName = btn.dataset.swLord;
        saveLordsLocal();
        loadActiveModeRun();
        updateTitleScreenUI();
        modalOverlay.classList.add("hidden");
        showToast(`👤 已切換主公【${activeLordName}】`);
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  // =========================================================
  // 局外【🏕️ 營帳養角】（消耗永久鮮肉強化六大犬武將！）
  // =========================================================
  function openCampModal() {
    const p = getLord();
    modalTitle.textContent = `🏕️ 養角營帳（🍖 ${Math.floor(p.meat || 0)} 鮮肉）`;
    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;margin-bottom:8px">
        消耗永久鮮肉提升犬武將<b>永久等級（每級 攻+8%・速+2%）</b>，雙模式永久生效！<br>
        <span style="color:#8a4f04">🗡️ Boss 專屬紅武軍械庫將於下一版 v4.1 開放</span>
      </div>
      ${Object.values(HEROES).map(h => {
        const mlv = (p.heroMeta && p.heroMeta[h.id]) || 1;
        const isMax = mlv >= ECON.maxMetaLevel;
        const cost = getMetaUpgradeCost(mlv);
        const can = !isMax && (p.meat || 0) >= cost;
        const atkBonus = (mlv - 1) * 8;
        const spdBonus = (mlv - 1) * 2;
        return `
          <div class="campHeroCard">
            <img class="codexImg" src="${ART.getPortrait(h.id, "hero", Math.min(10, mlv))}" alt="${h.name}">
            <div class="campHeroMeta">
              <b>${h.fullName} <span style="color:#9c6208">永久 Lv.${mlv}</span></b>
              <div class="sub">${h.cmdLabel}</div>
              <div style="font-size:10.5px;color:#4a5447;font-weight:800;margin-top:2px">永久加成：⚔️+${atkBonus}% ・ ⚡+${spdBonus}%</div>
            </div>
            <button class="campUpBtn" data-up-hero="${h.id}" ${can ? "" : "disabled"}>
              ${isMax ? "👑 MAX" : `🍖${cost} 升級`}
            </button>
          </div>
        `;
      }).join("")}
    `;
    modalBody.querySelectorAll("[data-up-hero]").forEach(btn => {
      btn.onclick = () => {
        const hid = btn.dataset.upHero;
        const mlv = (p.heroMeta && p.heroMeta[hid]) || 1;
        if (mlv >= ECON.maxMetaLevel) return;
        const cost = getMetaUpgradeCost(mlv);
        if ((p.meat || 0) < cost) return;
        p.meat -= cost;
        p.heroMeta[hid] = mlv + 1;
        saveLordsLocal();
        scheduleCloudProfileSync();
        recalcAllStats();
        playSfx("build");
        updateHud();
        updateTitleScreenUI();
        openCampModal();
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  // =========================================================
  // 關卡啟動、存檔快照與單位建立
  // =========================================================
  function startStage(stageId, silent) {
    const st = DATA.getStage(stageId);
    state.stageId = st.id; state.stage = st;
    state.coins = st.startCoins || ECON.startCoins;
    state.meatEarned = 0; state.meatFrac = 0;
    state.valor = 10;
    state.hp = ECON.startHp; state.maxHp = ECON.startHp;
    state.waveIdx = 0; state.phase = "prep";
    state.streak = 0; state.leakedThisWave = false;
    state.paused = false; state.moraleCd = 0; state.moraleTimer = 0;
    state.selectedPadId = null; state.selectedUnitId = null; state.movingUnitId = null;
    state.relics = []; state.endlessMode = false;
    state.teamAtkBuffTimer = 0; state.autoWaveTimer = 0;
    moveBanner.classList.add("hidden");
    state.units = []; state.enemies = []; state.projectiles = [];
    state.beams = []; state.skillFx = []; state.cutIn = null;
    state.particles = []; state.floatTexts = []; state.spawnQueue = [];
    state.waveSnapshot = null; state.totalKills = 0; state.score = 0; state.scoreSubmitted = false;

    closeDrawer();
    endOverlay.classList.add("hidden");
    modalOverlay.classList.add("hidden");
    recalcAllStats();
    resizeCanvas(true);
    updateHud();
    autoSaveRun();
    if (ART.ensureStageMap) ART.ensureStageMap(state.stage);
    if (ART.ensureWaveEnemies) ART.ensureWaveEnemies(state.stage, 0);
    if (!silent) showToast(`🚩 ${st.shortName}`);
  }

  function makeSerializableRun() {
    return {
      v: 40, mode: state.gameMode, stageId: state.stageId,
      coins: Math.floor(state.coins), valor: Math.floor(state.valor),
      hp: state.hp, waveIdx: state.waveIdx, streak: state.streak,
      totalKills: state.totalKills, score: Math.round(state.score || 0),
      relics: [...state.relics], endlessMode: !!state.endlessMode,
      units: state.units.map(u => ({
        isHero: !!u.isHero, kindId: u.kindId, padId: u.padId,
        x: Math.round(u.anchorX || u.x), y: Math.round(u.anchorY || u.y),
        tier: u.tier || 1, level: u.level, exp: Math.round(u.exp || 0),
        skills: u.skills ? { ...u.skills } : null, ultChoice: u.ultChoice || null,
        rage: Math.round(u.rage || 0), spent: u.spent, fought: u.fought,
        totalDmg: Math.round(u.totalDmg || 0), kills: u.kills || 0
      }))
    };
  }

  function applySerializableRun(obj) {
    if (!obj || obj.v !== 40 || !obj.stageId) return false;
    const st = DATA.getStage(obj.stageId);
    if (!isStageUnlocked(st)) return false;
    state.stageId = st.id; state.stage = st;
    state.coins = Number(obj.coins) || st.startCoins;
    state.valor = Number(obj.valor) || 10;
    state.hp = Number(obj.hp) || ECON.startHp;
    state.waveIdx = Math.max(0, Number(obj.waveIdx) || 0);
    state.streak = Number(obj.streak) || 0;
    state.totalKills = Number(obj.totalKills) || 0;
    state.score = Number(obj.score) || 0;
    state.scoreSubmitted = false;
    state.relics = Array.isArray(obj.relics) ? obj.relics.filter(r => RELICS.some(x => x.id === r)) : [];
    state.endlessMode = !!obj.endlessMode;
    state.phase = "prep"; state.leakedThisWave = false;
    state.movingUnitId = null; moveBanner.classList.add("hidden");
    state.enemies = []; state.projectiles = []; state.beams = [];
    state.skillFx = []; state.particles = []; state.floatTexts = [];
    state.spawnQueue = []; state.moraleCd = 0; state.moraleTimer = 0;
    state.units = [];

    const pads = getActivePads();
    if (Array.isArray(obj.units)) {
      for (const ud of obj.units) {
        if (ud.isHero && HEROES[ud.kindId]) {
          state.units.push(createHeroUnit(ud.kindId, ud.x || 400, ud.y || 720, ud));
        } else if (!ud.isHero && SOLDIERS[ud.kindId] && pads[ud.padId]) {
          state.units.push(createSoldierUnit(pads[ud.padId], ud.kindId, ud));
        }
      }
    }
    recalcAllStats(); resizeCanvas(true); updateHud(); closeDrawer();
    endOverlay.classList.add("hidden");
    if (ART.ensureStageMap) ART.ensureStageMap(state.stage);
    if (ART.ensureWaveEnemies) ART.ensureWaveEnemies(state.stage, state.waveIdx);
    return true;
  }

  function autoSaveRun() {
    const p = getLord();
    const snap = state.phase === "battle" && state.waveSnapshot ? state.waveSnapshot : makeSerializableRun();
    if (state.gameMode === "B") p.runB = snap;
    else p.runA = snap;
    saveLordsLocal();
  }

  function loadActiveModeRun() {
    const p = getLord();
    const saved = state.gameMode === "B" ? p.runB : p.runA;
    if (!saved || !applySerializableRun(saved)) {
      startStage("bamboo_zig", true);
    }
  }

  function createSoldierUnit(pad, kindId, restore) {
    const s = SOLDIERS[kindId];
    return {
      id: state.nextEntityId++,
      isHero: false, kindId, row: s.row, sprite: s.sprite,
      padId: pad.id, lane: pad.lane,
      x: pad.x, y: pad.y, anchorX: pad.x, anchorY: pad.y,
      tier: restore ? (restore.tier || 1) : 1,
      level: restore ? (restore.level || 1) : 1,
      exp: restore ? (restore.exp || 0) : 0,
      spent: restore ? (restore.spent || s.cost) : s.cost,
      fought: restore ? !!restore.fought : false,
      cd: 0, atkCount: 0, atkAnim: 0, facing: 1,
      waveDmg: 0, totalDmg: restore ? (restore.totalDmg || 0) : 0,
      kills: restore ? (restore.kills || 0) : 0, recentHits: [],
      buffs: [], cmdBoosted: false,
      effDmg: s.dmg, effRate: s.rate, effRange: s.range, effCrit: s.crit, effCritMult: 1.8,
      effBlockCap: s.blockCap || 0, canSeeStealth: false
    };
  }

  function createHeroUnit(heroId, x, y, restore) {
    const h = HEROES[heroId];
    return {
      id: state.nextEntityId++,
      isHero: true, kindId: heroId, row: h.row, sprite: heroId,
      padId: null,
      x, y, anchorX: x, anchorY: y,
      moveTarget: null, ultDash: null,
      level: restore ? (restore.level || 1) : 1,
      exp: restore ? (restore.exp || 0) : 0,
      skills: restore && restore.skills ? { ...restore.skills } : { 3: null, 6: null, 9: null },
      ultChoice: restore ? (restore.ultChoice || null) : null,
      hasPendingSkill: false,
      rage: restore ? (restore.rage || 0) : 35, // 武將登場自帶 35% 戰意
      ultFrenzyTimer: 0, moveBoostTimer: 0, frenzyTimer: 0,
      spent: restore ? (restore.spent || h.cost) : h.cost,
      fought: restore ? !!restore.fought : false,
      cd: 0, atkCount: 0, atkAnim: 0, facing: 1,
      waveDmg: 0, totalDmg: restore ? (restore.totalDmg || 0) : 0,
      kills: restore ? (restore.kills || 0) : 0, recentHits: [],
      rampTargetId: null, rampStacks: 0, buffs: [],
      effDmg: h.dmg, effRate: h.rate, effRange: h.range, effAuraRange: h.range,
      effCrit: h.crit, effCritMult: 1.9, effArmorBreak: h.armorBreak || 0, effMagBreak: h.magBreak || 0,
      canSeeStealth: !!h.trueSight, adjTaoyuan: false, adjLubuExec: h.executePct || 0,
      shieldBonusMult: 1.0, wolongComboBoost: 1.0
    };
  }

  function hasSkill(u, lv, ch) { return !!(u && u.isHero && u.skills && u.skills[lv] === ch); }
  function getNextPendingSkillLv(u) {
    if (!u || !u.isHero) return null;
    for (const lv of [3, 6, 9]) if (u.level >= lv && (!u.skills || !u.skills[lv])) return lv;
    return null;
  }
  function hasRelic(id) { return state.relics.includes(id); }
  function getWaveDef(idx) { return idx < state.stage.waves.length ? state.stage.waves[idx] : makeEndlessWave(idx); }

  // =========================================================
  // 統帥光環、局外永久等級與數值重算
  // =========================================================
  function recalcAllStats() {
    const p = getLord();
    const units = state.units;
    const heroes = units.filter(u => u.isHero);
    const hasHero = (id) => heroes.some(h => h.kindId === id);

    const links = [];
    const activeBadges = [];

    // 統帥光環統計（每請出 1 位犬武將，全場該排小兵直接大強化！）
    const cmdShield = (hasHero("guanyu") ? 1 : 0) + (hasHero("zhangfei") ? 1 : 0);
    const cmdSpear  = (hasHero("zhaoyun") ? 1 : 0) + (hasHero("lubu") ? 1 : 0);
    const cmdArcher = (hasHero("zhuge") ? 1 : 0) + (hasHero("liubei") ? 1 : 0);

    if (hasHero("guanyu"))   activeBadges.push({ text: "🐉 關羽統帥｜盾兵攻+25%・雙破", gold: true });
    if (hasHero("zhangfei")) activeBadges.push({ text: "💥 張飛統帥｜盾兵阻擋+2・暈+12%", gold: true });
    if (hasHero("zhaoyun"))  activeBadges.push({ text: "⚡ 趙雲統帥｜槍兵速+24%・碎盾+40%", gold: false });
    if (hasHero("lubu"))     activeBadges.push({ text: "⚔️ 呂布統帥｜槍兵暴+15%・破盾追擊", gold: true });
    if (hasHero("zhuge"))    activeBadges.push({ text: "👁️ 諸葛統帥｜弓兵反隱・程+20%", gold: false });
    if (hasHero("liubei"))   activeBadges.push({ text: "✨ 劉備統帥｜弓兵攻+25%・殺敵+💰", gold: true });

    const taoyuanAll = hasHero("guanyu") && hasHero("zhangfei") && hasHero("liubei");
    if (taoyuanAll) activeBadges.push({ text: "🍑 桃園結義｜全軍攻+18%・暴+8%", gold: true });

    for (const h of heroes) {
      if (h.kindId === "liubei") {
        const br = hasSkill(h, 6, "B") ? 1.25 : 1.0;
        h.effAuraRange = HEROES.liubei.range * br * (1 + (h.level - 1) * 0.015);
      }
    }

    // 重算所有單位（普通小兵 ＋ 唯一犬武將）
    for (const u of units) {
      const buffs = [];
      let bestLbAtk = 0, bestLbSpd = 0, bestLbCrit = 0;
      for (const lb of heroes) {
        if (lb.kindId === "liubei" && lb.id !== u.id && Math.hypot(lb.x - u.x, lb.y - u.y) <= lb.effAuraRange) {
          bestLbAtk = Math.max(bestLbAtk, hasSkill(lb, 9, "A") ? 0.52 : (hasSkill(lb, 3, "A") ? 0.36 : 0.24));
          bestLbSpd = Math.max(bestLbSpd, hasSkill(lb, 9, "A") ? 0.35 : (hasSkill(lb, 3, "A") ? 0.25 : 0.18));
          if (hasSkill(lb, 6, "A")) bestLbCrit = Math.max(bestLbCrit, 0.14);
          if (u.isHero) links.push({ x1: lb.x, y1: lb.y, x2: u.x, y2: u.y, color: "#ffd24c", thick: 2.6 });
        }
      }

      if (!u.isHero) {
        // 普通犬兵數值
        const s = SOLDIERS[u.kindId];
        const tInfo = s.tiers[(u.tier || 1) - 1] || s.tiers[0];
        let dmgAdd = (u.level - 1) * 0.11 + bestLbAtk + (taoyuanAll ? 0.18 : 0) + (hasRelic("r_troop") ? 0.20 : 0);
        let rateAdd = (u.level - 1) * 0.025 + bestLbSpd;
        let rangeAdd = (u.level - 1) * 0.01;
        let crit = s.crit + (u.level - 1) * 0.008 + bestLbCrit + (taoyuanAll ? 0.08 : 0) + (hasRelic("r_crit") ? 0.12 : 0);
        let critMult = 1.80 + (hasRelic("r_crit") ? 0.35 : 0);
        let canSee = !!tInfo.trueSight;
        let blockCap = tInfo.block || 0;
        let stunChance = tInfo.stun || 0;
        let ab = tInfo.ab || 0;
        let shieldMult = tInfo.shieldM || 1.0;

        u.cmdBoosted = false;
        if (u.row === "shield") {
          if (hasHero("guanyu"))   { dmgAdd += 0.25; ab = Math.min(0.75, ab + 0.20); u.cmdBoosted = true; buffs.push({ cls: "jade", text: "🐉關羽統帥" }); }
          if (hasHero("zhangfei")) { blockCap += 2; stunChance += 0.12; u.cmdBoosted = true; buffs.push({ cls: "red", text: "💥張飛統帥" }); }
        } else if (u.row === "spear") {
          if (hasHero("zhaoyun")) { rateAdd += 0.24; shieldMult += 0.40; u.cmdBoosted = true; buffs.push({ cls: "blue", text: "⚡趙雲統帥" }); }
          if (hasHero("lubu"))    { crit += 0.15; dmgAdd += 0.18; u.cmdBoosted = true; buffs.push({ cls: "red", text: "⚔️呂布統帥" }); }
        } else if (u.row === "archer") {
          if (hasHero("zhuge"))  { canSee = true; rangeAdd += 0.20; u.cmdBoosted = true; buffs.push({ cls: "blue", text: "👁️諸葛統帥" }); }
          if (hasHero("liubei")) { dmgAdd += 0.25; u.cmdBoosted = true; buffs.push({ cls: "", text: "✨劉備統帥" }); }
        }
        if (bestLbAtk > 0) buffs.push({ cls: "", text: `✨光環+${Math.round(bestLbAtk * 100)}%` });

        u.buffs = buffs;
        u.effDmg = s.dmg * tInfo.dmgM * (1 + dmgAdd);
        u.effRate = Math.min(5.2, s.rate * tInfo.rateM * (1 + rateAdd));
        u.effRange = Math.min(400, s.range * tInfo.rangeM * (1 + rangeAdd));
        u.effCrit = Math.min(0.75, crit);
        u.effCritMult = critMult;
        u.effBlockCap = blockCap;
        u.effStun = stunChance;
        u.effArmorBreak = ab;
        u.effShieldMult = shieldMult;
        u.effPierce = tInfo.pierce || 1;
        u.effArrows = tInfo.arrows || 1;
        u.effFireSplash = tInfo.fireSplash || 0;
        u.effSplash = tInfo.splash || 68;
        u.canSeeStealth = canSee;
      } else {
        // 唯一犬武將（疊加局外永久等級＋局內等級＋天賦＋羈絆！）
        const h = HEROES[u.kindId];
        const metaLv = (p.heroMeta && p.heroMeta[u.kindId]) || 1;
        let dmgAdd = (metaLv - 1) * 0.08 + (u.level - 1) * 0.14 + (u.level >= 8 ? 0.16 : 0) + (u.level >= 10 ? 0.24 : 0) + bestLbAtk + (taoyuanAll ? 0.18 : 0);
        let rateAdd = (metaLv - 1) * 0.02 + (u.level - 1) * 0.032 + (u.level >= 8 ? 0.08 : 0) + bestLbSpd;
        let rangeAdd = (u.level - 1) * 0.015;
        let crit = h.crit + (u.level - 1) * 0.01 + bestLbCrit + (taoyuanAll ? 0.08 : 0) + (hasRelic("r_crit") ? 0.12 : 0);
        let critMult = 1.90 + (u.level >= 10 ? 0.30 : 0) + (hasRelic("r_crit") ? 0.35 : 0);
        let ab = h.armorBreak || 0, mb = h.magBreak || 0;
        let execPct = h.executePct || 0, shMult = 1.0;

        if (metaLv > 1) buffs.push({ cls: "", text: `🏕️永久Lv.${metaLv}` });
        if (u.kindId === "guanyu") {
          if (hasSkill(u, 3, "A")) { crit += 0.15; critMult += 0.35; }
          if (hasSkill(u, 3, "B")) { ab = Math.min(0.85, ab + 0.15); mb = Math.min(0.55, mb + 0.15); }
          if (hasSkill(u, 9, "A")) { rateAdd += 0.25; critMult += 0.50; }
        } else if (u.kindId === "zhaoyun") {
          if (hasSkill(u, 3, "A")) rateAdd += 0.20;
          if (hasSkill(u, 3, "B")) rangeAdd += 0.16;
          if (hasSkill(u, 6, "B")) shMult += 0.90;
        } else if (u.kindId === "zhangfei") {
          if (hasSkill(u, 9, "A")) dmgAdd += 0.30;
          if (hasSkill(u, 9, "B")) rateAdd += 0.25;
        } else if (u.kindId === "zhuge") {
          if (hasSkill(u, 3, "A")) dmgAdd += 0.25;
          if (hasSkill(u, 3, "B")) rangeAdd += 0.16;
          if (hasSkill(u, 9, "A")) crit += 0.18;
        } else if (u.kindId === "lubu") {
          if (hasSkill(u, 3, "A")) execPct = 0.26;
          if (hasSkill(u, 3, "B")) { critMult += 0.50; shMult += 0.50; }
          if (hasSkill(u, 6, "B")) { rateAdd += 0.25; rangeAdd += 0.12; }
          if (hasSkill(u, 9, "B")) { execPct = 0.34; shMult += 1.0; }
        }

        // 武將間鄰位羈絆
        for (const oh of heroes) {
          if (oh.id === u.id) continue;
          if (Math.hypot(oh.x - u.x, oh.y - u.y) <= ECON.adjDist) {
            if (oh.kindId === "zhuge" && hasSkill(oh, 9, "B")) rateAdd += 0.18;
            if (u.id < oh.id) links.push({ x1: u.x, y1: u.y, x2: oh.x, y2: oh.y, color: "#7ce8ff", thick: 3.0 });
          }
        }

        u.hasPendingSkill = getNextPendingSkillLv(u) !== null;
        u.buffs = buffs;
        u.effDmg = h.dmg * (1 + dmgAdd);
        u.effRate = Math.min(5.8, h.rate * Math.min(2.6, 1 + rateAdd));
        u.effRange = Math.min(340, h.range * Math.min(1.45, 1 + rangeAdd));
        u.effCrit = Math.min(0.80, crit);
        u.effCritMult = critMult;
        u.effArmorBreak = ab;
        u.effMagBreak = mb;
        u.canSeeStealth = !!h.trueSight;
        u.adjLubuExec = execPct;
        u.shieldBonusMult = shMult;
        u.wolongComboBoost = hasHero("zhuge") ? 1.30 : 1.0;
      }
    }

    state.bondLinks = links;
    state.activeBonds = activeBadges;
    renderBondBar();
  }

  // =========================================================
  // 移動／自由奔跑移防 & 衝入怪物群放無雙！
  // =========================================================
  function enterMoveMode(unitId) {
    const u = state.units.find(x => x.id === unitId);
    if (!u) return;
    state.movingUnitId = u.id;
    closeDrawer(true);
    moveBannerText.textContent = u.isHero
      ? `🏃 點地圖任意處，讓【${HEROES[u.kindId].name}】奔跑過去`
      : `🔄 點目標石座，移防【${SOLDIERS[u.kindId].name}】`;
    moveBanner.classList.remove("hidden");
  }

  function cancelMoveMode() {
    state.movingUnitId = null;
    moveBanner.classList.add("hidden");
  }

  function commandHeroMove(hero, wx, wy) {
    const tx = Math.max(85, Math.min(MAP_W - 85, wx));
    const ty = Math.max(240, Math.min(MAP_H - 180, wy));
    hero.anchorX = tx; hero.anchorY = ty;
    hero.moveTarget = { x: tx, y: ty };
    hero.facing = tx >= hero.x ? 1 : -1;
    if (hasRelic("r_swiftmv")) hero.moveBoostTimer = 5.0;
    addRing(tx, ty, 36, "#ffe58a", 3);
    playSfx("move");
    cancelMoveMode();
  }

  function executeSoldierMove(soldier, targetPadId) {
    const pads = getActivePads();
    const newPad = pads[targetPadId];
    if (!newPad || soldier.padId === targetPadId) { cancelMoveMode(); return; }
    const oldPad = pads[soldier.padId];
    const other = state.units.find(u => !u.isHero && u.padId === targetPadId);
    if (other && oldPad) {
      other.padId = oldPad.id; other.lane = oldPad.lane;
      other.x = other.anchorX = oldPad.x; other.y = other.anchorY = oldPad.y;
    }
    soldier.padId = newPad.id; soldier.lane = newPad.lane;
    soldier.x = soldier.anchorX = newPad.x; soldier.y = soldier.anchorY = newPad.y;
    addRing(newPad.x, newPad.y, 56, "#7ce0ff", 3.5);
    playSfx("move");
    cancelMoveMode();
    recalcAllStats();
    autoSaveRun();
  }

  function applyStun(e, dur) {
    if (!e || e.dead || e.stunImmune > 0) return;
    const isBoss = !!ENEMIES[e.type].boss;
    const effDur = dur * (isBoss ? 0.45 : 1.0);
    if (effDur > e.stunTimer) {
      e.stunTimer = effDur;
      e.pendingImmune = isBoss ? 4.0 : 2.2;
    }
  }

  // 尋找怪群最密集中心（或頭目位置），讓犬武將衝進去放無雙！
  function findBestUltSpot(hero, ch) {
    const alive = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
    if (!alive.length) return { x: hero.anchorX, y: hero.anchorY, target: null };
    const isBossUlt = (hero.kindId === "lubu" && ch === "A") || (hero.kindId !== "lubu" && hero.kindId !== "liubei" && ch === "B");
    if (isBossUlt) {
      const bosses = alive.filter(e => ENEMIES[e.type].boss);
      const pool = bosses.length ? bosses : alive;
      const top = [...pool].sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield))[0];
      return { x: top.x, y: top.y, target: top };
    }
    // 找周圍 170px 內怪物最多的「黃金割草核心點」！
    let best = alive[0], bestCnt = -1;
    for (const e of alive) {
      let c = 0;
      for (const o of alive) if (Math.hypot(o.x - e.x, o.y - e.y) <= 170) c++;
      if (c > bestCnt) { bestCnt = c; best = e; }
    }
    return { x: best.x, y: best.y, target: best };
  }

  // 發動「衝入怪物群放無雙」！
  function castUltimate(hero) {
    if (!hero || !hero.isHero || (hero.rage || 0) < 100 || state.phase === "over") return false;
    const alive = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
    if (!alive.length) return false;

    const h = HEROES[hero.kindId];
    const ch = hero.ultChoice || "A";
    const uInfo = (h.ults && h.ults[ch]) ? h.ults[ch] : h.ult;
    hero.rage = 0;
    hero.atkAnim = 1.0;

    const spot = findBestUltSpot(hero, ch);
    const sx = hero.x, sy = hero.y;
    const tx = Math.max(75, Math.min(MAP_W - 75, spot.x));
    const ty = Math.max(230, Math.min(MAP_H - 180, spot.y));
    hero.facing = tx >= sx ? 1 : -1;

    // 啟動 3 階段衝陣無雙動畫：in (0.20s 飛衝入群) -> impact (0.34s 落地炸屏) -> back (0.22s 躍回原位)
    hero.ultDash = {
      phase: "in", t: 0, dur: 0.20,
      sx, sy, tx, ty,
      vx: (tx - sx) / 0.20, vy: (ty - sy) / 0.20,
      ch, targetId: spot.target ? spot.target.id : null,
      detonated: false
    };

    playSfx("combo");
    if (state.showCutIn) {
      state.cutIn = { heroId: hero.kindId, name: uInfo.name, color: h.color, life: 0.85, maxLife: 0.85 };
    }
    updateHud();
    if (state.drawerMode === "unit" && state.selectedUnitId === hero.id) renderDrawer();
    return true;
  }

  function detonateHeroUltimate(u) {
    const d = u.ultDash;
    if (!d || d.detonated) return;
    d.detonated = true;
    const cx = u.x, cy = u.y;
    const ch = d.ch || "A";
    const h = HEROES[u.kindId];
    const alive = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
    const pickTarget = () => {
      const byId = alive.find(e => e.id === d.targetId);
      if (byId) return byId;
      const bosses = alive.filter(e => ENEMIES[e.type].boss);
      const pool = bosses.length ? bosses : alive;
      return pool.length ? [...pool].sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield))[0] : null;
    };

    state.skillFx.push({ kind: "ultNova", x: cx, y: cy - 12, radius: 220, color: h.color, life: 0.48, maxLife: 0.48 });
    addSparks(cx, cy - 20, h.color, 18);

    if (u.kindId === "guanyu") {
      if (ch === "B") {
        const b = pickTarget();
        if (b) {
          state.skillFx.push({ kind: "crescent", x: b.x, y: b.y - 20, angle: 0, radius: 135, dragon: true, life: 0.42, maxLife: 0.42 });
          applyStun(b, 2.0);
          b.armorBrokenTimer = Math.max(b.armorBrokenTimer, 8.0); b.armorBreakVal = Math.max(b.armorBreakVal, 0.75);
          b.magBrokenTimer = Math.max(b.magBrokenTimer, 8.0); b.magBreakVal = Math.max(b.magBreakVal, 0.45);
          damageEnemy(b, u.effDmg * 10.5, "true", u, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "crescent", x: cx, y: cy - 18, angle: 0, radius: 210, dragon: true, life: 0.45, maxLife: 0.45 });
        state.skillFx.push({ kind: "crescent", x: cx, y: cy - 18, angle: Math.PI, radius: 210, dragon: true, life: 0.45, maxLife: 0.45 });
        for (const e of alive) {
          if (Math.hypot(e.x - cx, e.y - cy) <= 270) {
            e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 6.0); e.armorBreakVal = Math.max(e.armorBreakVal, 0.70);
            e.magBrokenTimer = Math.max(e.magBrokenTimer, 6.0); e.magBreakVal = Math.max(e.magBreakVal, 0.40);
            damageEnemy(e, u.effDmg * 4.8, "true", u, true, { silent: true, shredShield: true });
          }
        }
      }
    } else if (u.kindId === "zhaoyun") {
      if (ch === "B") {
        const b = pickTarget();
        if (b) {
          for (let i = 0; i < 5; i++) {
            state.skillFx.push({ kind: "spearThrust", x: cx - 50, y: cy - 34 + (i - 2) * 12, angle: 0, len: 130, life: 0.25, maxLife: 0.25 });
            damageEnemy(b, u.effDmg * 1.92, "phys", u, i === 0, { silent: i > 0, shredShield: true });
          }
        }
      } else {
        u.ultFrenzyTimer = 5.5;
        for (const e of alive) {
          if (Math.hypot(e.x - cx, e.y - cy) <= 240) {
            state.skillFx.push({ kind: "spearThrust", x: cx, y: cy - 30, angle: Math.atan2(e.y - cy, e.x - cx), len: 140, life: 0.24, maxLife: 0.24 });
            damageEnemy(e, u.effDmg * 3.0, "phys", u, true, { silent: true, shredShield: true });
          }
        }
      }
    } else if (u.kindId === "zhangfei") {
      if (ch === "B") {
        const b = pickTarget();
        if (b) {
          state.skillFx.push({ kind: "groundSlam", x: b.x, y: b.y, radius: 185, seed: 2.1, life: 0.45, maxLife: 0.45 });
          applyStun(b, 2.6); b.antiHealTimer = Math.max(b.antiHealTimer, 8.0); b.antiHealPct = 1.0;
          damageEnemy(b, u.effDmg * 7.2, "true", u, true, { shredShield: true });
        }
      } else {
        state.skillFx.push({ kind: "groundSlam", x: cx, y: cy, radius: 280, seed: 1.2, life: 0.48, maxLife: 0.48 });
        for (const e of alive) {
          if (Math.hypot(e.x - cx, e.y - cy) <= 290) {
            applyStun(e, 1.8); e.antiHealTimer = Math.max(e.antiHealTimer, 6.0); e.antiHealPct = 1.0;
            if (e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 5.5); }
            damageEnemy(e, u.effDmg * 2.5, "phys", u, false, { silent: true });
          }
        }
      }
    } else if (u.kindId === "zhuge") {
      if (ch === "B") {
        const b = pickTarget();
        if (b) {
          b.vulnTimer = Math.max(b.vulnTimer, 6.0); b.vulnMult = Math.max(b.vulnMult, 1.50);
          b.shockTimer = Math.max(b.shockTimer, 6.0); b.shockSource = u;
          for (let i = 0; i < 5; i++) {
            state.beams.push({ x1: b.x + (i - 2) * 18, y1: b.y - 240, x2: b.x, y2: b.y - 24, color: "#7ce8ff", width: 6.5, jagged: true, life: 0.34, maxLife: 0.34 });
            damageEnemy(b, u.effDmg * 1.76, "lightning", u, i === 0, { silent: i > 0 });
          }
        }
      } else if (alive.length > 0) {
        for (let i = 0; i < 12; i++) {
          const e = alive[i % alive.length];
          if (e.dead) continue;
          state.beams.push({ x1: e.x + (Math.random() - 0.5) * 40, y1: e.y - 230, x2: e.x, y2: e.y - 24, color: "#7ce8ff", width: 5.5, jagged: true, life: 0.30, maxLife: 0.30 });
          e.slowTimer = Math.max(e.slowTimer, 4.0); e.slowFactor = Math.max(e.slowFactor, 0.45);
          e.shockTimer = Math.max(e.shockTimer, 5.0); e.shockSource = u;
          damageEnemy(e, u.effDmg * 2.5, "lightning", u, false, { silent: true });
        }
      }
    } else if (u.kindId === "lubu") {
      if (ch === "B") {
        for (let i = 0; i < Math.min(7, alive.length); i++) {
          const tgt = alive[i];
          state.beams.push({ x1: tgt.x, y1: tgt.y - 240, x2: tgt.x, y2: tgt.y - 20, color: "#ff2a4b", width: 6.5, jagged: false, life: 0.30, maxLife: 0.30 });
          state.skillFx.push({ kind: "halberdCross", x: tgt.x, y: tgt.y - 28, radius: 80, life: 0.36, maxLife: 0.36 });
          damageEnemy(tgt, u.effDmg * 3.4, "true", u, true, { silent: i > 0, shredShield: true });
        }
      } else {
        const sorted = [...alive].sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield));
        for (let i = 0; i < 3 && sorted.length > 0; i++) {
          const tgt = sorted[0].dead ? sorted.find(x => !x.dead) : sorted[0];
          if (!tgt) break;
          state.beams.push({ x1: tgt.x + (i - 1) * 18, y1: tgt.y - 250, x2: tgt.x, y2: tgt.y - 20, color: "#ff2a4b", width: 8, jagged: false, life: 0.32, maxLife: 0.32 });
          state.skillFx.push({ kind: "halberdCross", x: tgt.x, y: tgt.y - 28, radius: 92, life: 0.40, maxLife: 0.40 });
          damageEnemy(tgt, u.effDmg * 3.4, "true", u, true, { silent: i > 0, shredShield: true });
        }
      }
    } else if (u.kindId === "liubei") {
      if (ch === "B") {
        state.teamAtkBuffTimer = Math.max(state.teamAtkBuffTimer, 7.0);
        for (const a of state.units) {
          if (a.isHero && a.id !== u.id) {
            a.moveBoostTimer = Math.max(a.moveBoostTimer || 0, 7.0);
            a.rage = Math.min(100, (a.rage || 0) + 35);
          }
        }
      } else {
        state.coins += 60;
        state.teamAtkBuffTimer = Math.max(state.teamAtkBuffTimer, 6.0);
        for (const a of state.units) {
          if (a.isHero && a.id !== u.id) a.rage = Math.min(100, (a.rage || 0) + 22);
        }
      }
      state.skillFx.push({ kind: "benevolenceWave", x: cx, y: cy, radius: 340, life: 0.65, maxLife: 0.65 });
    }
  }

  // =========================================================
  // 波次、雙幣經濟與「🔥 犒賞三軍」
  // =========================================================
  function calcInterestPreview() {
    const maxCap = hasRelic("r_rich") ? 120 : ECON.maxInterestCap;
    const cap = state.leakedThisWave
      ? ECON.leakInterestCap
      : Math.min(maxCap, ECON.baseInterestCap + state.streak * ECON.streakCapStep);
    const rate = state.leakedThisWave ? ECON.leakInterestRate : ECON.baseInterestRate;
    return { gain: Math.min(cap, Math.floor(state.coins * rate)), cap };
  }

  function calcEarlyBonus() {
    if (state.phase !== "battle" || (!state.endlessMode && state.waveIdx >= state.stage.waves.length - 1) || state.spawnQueue.length > 4) return 0;
    const alive = state.enemies.filter(e => !e.dead).length;
    return alive > 0 ? Math.min(ECON.earlyMaxBonus, 20 + state.waveIdx * 4 + alive * 3) : 0;
  }

  function settleWaveReward(wasEarly) {
    const { gain } = calcInterestPreview();
    let perfect = 0;
    if (!state.leakedThisWave) { state.streak++; perfect = ECON.perfectBonusBase + state.waveIdx * 3; }
    else state.streak = 0;
    const lbBonus = state.units.some(u => u.isHero && u.kindId === "liubei" && hasSkill(u, 3, "B")) ? 40 : 0;
    state.score += (state.waveIdx + 1) * 180 * (state.endlessMode ? 2 : 1) + (perfect > 0 ? state.streak * 120 : 0);
    state.coins += gain + perfect + lbBonus;
    // 波末穩定送永久鮮肉進倉庫！
    const waveMeat = 4 + Math.floor((state.waveIdx + 1) * 0.8);
    const p = getLord();
    p.meat = (p.meat || 0) + waveMeat;
    state.meatEarned += waveMeat;
    playSfx("coin");
    state.leakedThisWave = false;
    saveLordsLocal();
    scheduleCloudProfileSync();
  }

  function launchWave(isEarly) {
    if (state.phase === "over") return;
    cancelMoveMode();
    if (isEarly) {
      const bonus = calcEarlyBonus();
      if (bonus <= 0) return;
      state.coins += bonus; state.score += bonus * 10;
      settleWaveReward(true);
      state.waveIdx++;
    } else {
      if (state.phase !== "prep") return;
      state.waveSnapshot = makeSerializableRun();
      for (const u of state.units) { u.waveDmg = 0; u.fought = true; }
      state.leakedThisWave = false;
    }

    const waveDef = getWaveDef(state.waveIdx);
    if (!waveDef) return;
    let laneIdx = 0;
    for (const g of waveDef.groups) {
      for (let i = 0; i < g.n; i++) {
        state.spawnQueue.push({ type: g.t, delay: i === 0 ? 0.28 : g.iv, lane: laneIdx % FRONTIER_LANES.length });
        laneIdx++;
      }
    }
    state.phase = "battle";
    state.spawnTimer = 0.22;
    if (ART.ensureWaveEnemies) ART.ensureWaveEnemies(state.stage, state.waveIdx);
    playSfx("wave");
    updateHud();
    autoSaveRun();
  }

  function spawnEnemy(type, lane) {
    const def = ENEMIES[type];
    const isB = state.gameMode === "B";
    const p0 = isB ? { x: FRONTIER_LANES[lane % FRONTIER_LANES.length] + (Math.random() - 0.5) * 24, y: 205 } : state.stage.path[0];
    const waveScale = Math.pow(1.22, state.waveIdx) * (state.stage.hpScale || 1.0);
    const maxHp = Math.round(def.hp * waveScale);
    const maxShield = def.shield ? Math.round(def.shield * waveScale) : 0;

    state.enemies.push({
      id: state.nextEntityId++,
      type, x: p0.x, y: p0.y, wp: 1, lane: lane % FRONTIER_LANES.length, facing: 1,
      hp: maxHp, maxHp, shield: maxShield, maxShield,
      speed: def.speed * (isB ? 0.86 : 1.0),
      armor: def.armor || 0, magRes: def.magRes || 0,
      armorBrokenTimer: 0, armorBreakVal: 0, magBrokenTimer: 0, magBreakVal: 0,
      shockTimer: 0, shockSource: null,
      stealth: !!def.stealth, revealed: false, revealTimer: 0,
      healer: !!def.healer, healCd: 2.2,
      slowTimer: 0, slowFactor: 0, stunTimer: 0, stunImmune: 0, pendingImmune: 0,
      antiHealTimer: 0, antiHealPct: 0, vulnTimer: 0, vulnMult: 1,
      bleedTimer: 0, bleedDps: 0, spawnInvuln: 0.85,
      hitFlash: 0, onSlip: false, enraged: false, hasteTimer: 0,
      blockedBy: 0, progress: 0, dead: false
    });
    if (def.boss) showBossAlert(def.name);
  }

  // 底部「🔥 犒賞三軍」：有鮮肉吃肉爆強士氣，沒鮮肉免費擊鼓破隱！
  function triggerMorale() {
    if (state.moraleCd > 0 || state.phase === "over") return;
    const p = getLord();
    const hasLb6B = state.units.some(u => u.isHero && u.kindId === "liubei" && hasSkill(u, 6, "B"));
    const cdMult = (hasLb6B ? 0.70 : 1.0) * (hasRelic("r_morale") ? 0.70 : 1.0);

    if ((p.meat || 0) >= ECON.moraleMeatCost) {
      p.meat -= ECON.moraleMeatCost;
      state.moraleIsMeat = true;
      state.moraleCd = Math.round(ECON.moraleCooldown * cdMult);
      state.moraleTimer = ECON.moraleDuration + (hasRelic("r_morale") ? 4.0 : 0);
      saveLordsLocal(); scheduleCloudProfileSync();
      showToast("🔥 犒賞三軍！全軍狂熱10s");
    } else {
      state.moraleIsMeat = false;
      state.moraleCd = Math.round(ECON.drumCooldown * cdMult);
      state.moraleTimer = ECON.drumDuration;
      showToast("🥁 擊鼓破隱！攻速+25%");
    }
    for (const e of state.enemies) {
      if (!e.dead && e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 6.5); }
    }
    addRing(400, 680, 360, state.moraleIsMeat ? "#ff8c38" : "#ffe066", 5);
    playSfx("wave");
    updateHud();
  }

  // =========================================================
  // 戰鬥運算、55% 全圖共享經驗與節流跳字
  // =========================================================
  function addFloatText(x, y, text, color, size, big) {
    if (state.floatTexts.length >= 26) {
      if (!big) return;
      state.floatTexts.shift();
    }
    state.floatTexts.push({
      x: x + (Math.random() - 0.5) * 18, y,
      vx: (Math.random() - 0.5) * 18, vy: big ? -52 : -36,
      text, color, size: size || 13, big: !!big,
      life: big ? 0.85 : 0.60, maxLife: big ? 0.85 : 0.60
    });
  }

  function addRing(x, y, r, color, lineWidth) {
    state.particles.push({ x, y, r, color, lineWidth: lineWidth || 3, ring: true, life: 0.34, maxLife: 0.34 });
  }

  function addSparks(x, y, color, count) {
    if (state.particles.length > 90) count = Math.min(count, 3);
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2, spd = 40 + Math.random() * 95;
      state.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 20,
        r: 2.8 + Math.random() * 3.0, color,
        life: 0.28 + Math.random() * 0.20, maxLife: 0.48
      });
    }
  }

  function triggerLubuFollowup(enemy) {
    if (enemy.dead) return;
    const lubu = state.units.find(u => u.isHero && u.kindId === "lubu");
    if (!lubu) return;
    state.beams.push({ x1: enemy.x, y1: enemy.y - 200, x2: enemy.x, y2: enemy.y - 20, color: "#ff3355", width: 6.5, jagged: false, life: 0.26, maxLife: 0.26 });
    state.skillFx.push({ kind: "halberdCross", x: enemy.x, y: enemy.y - 26, radius: 56, life: 0.32, maxLife: 0.32 });
    playSfx("combo");
    damageEnemy(enemy, lubu.effDmg * 1.15, "true", lubu, true, { noCombo: true });
  }

  function damageEnemy(e, rawDmg, dmgType, unit, isCrit, opts) {
    if (e.dead || e.spawnInvuln > 0) return;
    opts = opts || {};
    let dmg = rawDmg * (state.teamAtkBuffTimer > 0 ? 1.38 : 1.0) * (state.moraleTimer > 0 && state.moraleIsMeat ? 1.35 : 1.0);
    if (hasRelic("r_shred") && (e.armorBrokenTimer > 0 || e.shield > 0)) dmg *= 1.30;
    if (e.vulnTimer > 0) dmg *= e.vulnMult;
    if (e.onSlip && dmgType === "lightning") dmg *= 1.45;
    if (unit && unit.isHero && unit.kindId === "lubu" && (ENEMIES[e.type].boss || ENEMIES[e.type].special)) {
      dmg *= hasSkill(unit, 6, "A") ? 1.85 : 1.40;
    }

    if (e.shield > 0) {
      const shM = unit ? (unit.isHero ? (unit.shieldBonusMult || 1.0) : (unit.effShieldMult || 1.0)) : 1.0;
      let sd = dmg * shM;
      if (dmgType === "true" || isCrit || opts.shredShield) sd *= isCrit ? 1.65 : 1.4;
      else if (dmgType === "phys") {
        const isSpear = unit && (unit.kindId === "zhaoyun" || unit.kindId === "spear");
        sd = Math.max(e.maxShield * (isSpear ? 0.08 : 0.035), sd * (isSpear ? 0.72 : 0.45));
      }
      e.shield -= sd;
      recordDamage(unit, sd);
      if (e.shield <= 0) {
        const ov = -e.shield; e.shield = 0; applyStun(e, 0.7);
        addRing(e.x, e.y - 30, 56, "#7be0ff", 4);
        addFloatText(e.x, e.y - 62, "💥碎盾", "#7be0ff", 14, true);
        if (ov > 0) e.hp -= ov * 0.5;
        if (!opts.noCombo && (!unit || unit.kindId !== "lubu")) triggerLubuFollowup(e);
      } else {
        e.hitFlash = 0.07; return;
      }
    } else {
      if (dmgType === "phys" && e.armor > 0) {
        const bp = e.armorBrokenTimer > 0 ? e.armorBreakVal : 0;
        const pen = (unit && !unit.isHero && unit.kindId === "spear" && unit.tier >= 3) ? 0.35 : 0;
        dmg *= (1 - Math.max(0, e.armor * (1 - Math.min(0.95, bp + pen))));
      } else if (dmgType === "lightning" && e.magRes > 0) {
        const mb = e.magBrokenTimer > 0 ? e.magBreakVal : 0;
        dmg *= (1 - Math.max(0, e.magRes * (1 - Math.min(0.90, mb))));
      }
      e.hp -= dmg;
    }

    e.hitFlash = 0.07;
    if (opts.shareUnit && unit && opts.shareUnit.id !== unit.id) {
      recordDamage(unit, dmg * 0.5); recordDamage(opts.shareUnit, dmg * 0.5);
    } else {
      recordDamage(unit, dmg);
    }

    if (!opts.noCombo && dmgType === "phys" && e.shockTimer > 0 && !e.dead) {
      e.shockTimer = 0;
      const src = e.shockSource || unit;
      const tm = hasRelic("r_thunder") ? 1.75 : 1.0;
      const rad = hasRelic("r_thunder") ? 102 : 76;
      const bd = (src ? src.effDmg : 30) * (e.onSlip ? 1.45 : 1.0) * (hasSkill(src, 6, "B") ? 1.75 : 1.15) * tm;
      state.skillFx.push({ kind: "shockBurst", x: e.x, y: e.y - 24, radius: rad, life: 0.26, maxLife: 0.26 });
      for (const oe of state.enemies) {
        if (!oe.dead && Math.hypot(oe.x - e.x, oe.y - e.y) <= rad) {
          damageEnemy(oe, bd, "lightning", unit, false, { silent: true, noCombo: true, shareUnit: src });
        }
      }
    }

    if (ENEMIES[e.type].boss && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.enraged = true; e.speed *= 1.26;
      e.shield += Math.round(e.maxShield * 0.35);
      addRing(e.x, e.y - 30, 84, "#ff3b5c", 5);
      addFloatText(e.x, e.y - 84, "🔥狂暴!", "#ff5268", 15, true);
    }

    if (unit && unit.isHero && unit.adjLubuExec > 0 && e.hp > 0 && !ENEMIES[e.type].boss && e.hp / e.maxHp <= unit.adjLubuExec) {
      e.hp = 0;
      addFloatText(e.x, e.y - 68, "⚔️斬殺", "#ff4d5a", 16, true);
      if (hasSkill(unit, 3, "A")) unit.frenzyTimer = 3.5;
    }

    if (isCrit || !opts.silent) {
      const col = isCrit ? "#ffd859" : dmgType === "lightning" ? "#66d9ff" : dmgType === "true" ? "#ff5c6a" : "#fff9ec";
      addFloatText(e.x, e.y - 44, (isCrit ? "暴" : "") + Math.round(dmg), col, isCrit ? 16 : 12, isCrit);
    }
    if (isCrit) {
      playSfx("crit");
      state.skillFx.push({ kind: "critStar", x: e.x, y: e.y - 28, radius: 30, life: 0.20, maxLife: 0.20 });
    } else if (!opts.silent) playSfx("hit");

    if (e.hp <= 0) killEnemy(e, unit);
  }

  function recordDamage(u, amt) {
    if (!u || amt <= 0) return;
    u.waveDmg += amt; u.totalDmg += amt;
    u.recentHits.push({ t: state.time, dmg: amt });
  }

  function grantExp(u, amt) {
    if (!u || amt <= 0 || u.level >= ECON.maxLevel) return;
    u.exp = (u.exp || 0) + Math.round(amt * (hasRelic("r_exp") ? 1.50 : 1.0));
    let leveled = false;
    while (u.level < ECON.maxLevel && u.exp >= EXP_TABLE[u.level]) {
      u.exp -= EXP_TABLE[u.level]; u.level++; leveled = true;
    }
    if (leveled) {
      recalcAllStats();
      addRing(u.x, u.y, 64, "#ffe066", 3.5);
      addFloatText(u.x, u.y - 88, u.isHero && getNextPendingSkillLv(u) ? `🌟Lv.${u.level}天賦` : `⬆️Lv.${u.level}`, "#ffe66d", 14, true);
      if (state.drawerMode === "unit" && state.selectedUnitId === u.id) renderDrawer();
    }
  }

  function killEnemy(e, killer) {
    if (e.dead) return;
    e.dead = true;
    state.totalKills++;
    if (killer) killer.kills++;

    const def = ENEMIES[e.type];
    let coinGain = def.coins || 4;
    if (state.units.some(u => u.isHero && u.kindId === "liubei")) coinGain += 1;
    state.coins += coinGain;
    state.valor += def.boss ? 14 : 1;
    state.score += (def.pts || 15) * (state.endlessMode ? 2 : 1);

    // 鮮肉永久入帳（小怪累積掉落，頭目直接爆噴一大波鮮肉！）
    const meatMult = hasRelic("r_meat") ? 1.60 : 1.0;
    state.meatFrac += (def.meat || 0.2) * meatMult;
    if (state.meatFrac >= 1) {
      const mGain = Math.floor(state.meatFrac);
      state.meatFrac -= mGain;
      const p = getLord();
      p.meat = (p.meat || 0) + mGain;
      state.meatEarned += mGain;
      if (def.boss || mGain >= 3) addFloatText(e.x, e.y - 54, `+🍖${mGain}`, "#ffb37a", 14, true);
    }

    // 55% 全圖共享經驗：徹底解決「前面練得到、後面打不到」！
    const baseExp = def.exp || 10;
    if (killer) {
      grantExp(killer, Math.round(baseExp * 0.70));
      if (killer.isHero) {
        const rMult = (hasRelic("r_rage") ? 1.45 : 1.0) * (state.moraleTimer > 0 && state.moraleIsMeat ? 2.0 : 1.0);
        killer.rage = Math.min(100, (killer.rage || 0) + (def.boss ? 16 : 1.2) * rMult);
      }
    }
    if (state.units.length > 0) {
      const share = Math.max(2, Math.round((baseExp * 0.55) / Math.max(1, state.units.length * 0.55)));
      for (const ally of state.units) {
        if (!killer || ally.id !== killer.id) grantExp(ally, share);
      }
    }

    if (def.bombHaste && e.stunTimer <= 0) {
      addRing(e.x, e.y - 18, 110, "#66e8ff", 3.5);
      for (const a of state.enemies) {
        if (!a.dead && a.id !== e.id && Math.hypot(a.x - e.x, a.y - e.y) <= 110) a.hasteTimer = Math.max(a.hasteTimer || 0, 2.0);
      }
    }
    addSparks(e.x, e.y - 26, def.boss ? "#ff8844" : "#f6c95b", def.boss ? 22 : 6);
    if (def.boss) showToast(`🏆 斬殺 ${def.name} +🍖${Math.round(def.meat * meatMult)}`);
  }

  function pickTarget(u) {
    const cands = [];
    for (const e of state.enemies) {
      if (e.dead || e.spawnInvuln > 0) continue;
      if (e.stealth && !e.revealed && !u.canSeeStealth) continue;
      if (Math.hypot(e.x - u.x, e.y - u.y) <= u.effRange) cands.push(e);
    }
    if (!cands.length) return null;
    if (u.isHero && u.kindId === "lubu") {
      const sp = cands.filter(e => ENEMIES[e.type].special || ENEMIES[e.type].boss);
      if (sp.length) return sp.sort((a, b) => b.progress - a.progress)[0];
    }
    cands.sort((a, b) => b.progress - a.progress);
    return cands[0];
  }

  function fireUnit(u, target) {
    u.atkCount++;
    u.atkAnim = 1.0;
    u.facing = target.x >= u.x ? 1 : -1;
    const isCrit = Math.random() < u.effCrit;
    const baseDmg = u.effDmg * (isCrit ? u.effCritMult : 1.0);
    const aimAngle = Math.atan2((target.y - 26) - (u.y - 40), target.x - u.x);

    if (!u.isHero) {
      // 普通三排犬兵攻擊
      if (u.kindId === "shield") {
        const rad = u.effSplash || 72;
        state.skillFx.push({ kind: "shieldBash", x: target.x, y: target.y - 20, angle: aimAngle, radius: rad * 0.72, life: 0.24, maxLife: 0.24 });
        let hits = 0;
        for (const e of state.enemies) {
          if (e.dead || hits >= (u.tier >= 3 ? 6 : 4)) continue;
          if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
            if (u.effArmorBreak > 0) {
              e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 4.0);
              e.armorBreakVal = Math.max(e.armorBreakVal, u.effArmorBreak);
            }
            if (Math.random() < (u.effStun || 0.14)) applyStun(e, 0.65);
            damageEnemy(e, baseDmg * (e.id === target.id ? 1.0 : 0.72), "phys", u, isCrit && e.id === target.id, { silent: e.id !== target.id });
            hits++;
          }
        }
        return;
      }
      if (u.kindId === "spear") {
        const dist = Math.hypot(target.x - u.x, (target.y - 26) - (u.y - 40));
        state.skillFx.push({ kind: "spearThrust", x: u.x, y: u.y - 36, angle: aimAngle, len: Math.max(85, dist + 42), life: 0.17, maxLife: 0.17 });
        const ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
        let hits = 0;
        for (const e of state.enemies) {
          if (e.dead || hits >= (u.effPierce || 2)) continue;
          const rx = e.x - u.x, ry = (e.y - 26) - (u.y - 36);
          const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
          if (e.id === target.id || (proj > 0 && proj <= dist + 75 && perp <= 38)) {
            damageEnemy(e, baseDmg * (hits === 0 ? 1.0 : 0.80), "phys", u, isCrit && hits === 0, { silent: hits > 0, shredShield: true });
            hits++;
          }
        }
        return;
      }
      // archer: 1~3 箭齊發（3階附爆裂火箭！）
      const arrCnt = u.effArrows || 1;
      const targets = [target];
      if (arrCnt > 1) {
        const others = state.enemies.filter(e => !e.dead && e.id !== target.id && (!e.stealth || e.revealed || u.canSeeStealth) && Math.hypot(e.x - u.x, e.y - u.y) <= u.effRange);
        others.sort((a, b) => b.progress - a.progress);
        for (let i = 0; i < arrCnt - 1; i++) targets.push(others[i] || target);
      }
      for (let i = 0; i < targets.length; i++) {
        const tgt = targets[i];
        state.projectiles.push({
          x: u.x, y: u.y - 40, target: tgt, tx: tgt.x, ty: tgt.y - 26,
          speed: 580, color: u.tier >= 3 ? "#ff8b38" : "#78f0a8", size: u.tier >= 3 ? 5.5 : 4.2,
          dmg: baseDmg * (i === 0 ? 1 : 0.78), dmgType: "phys", isCrit: isCrit && i === 0,
          unit: u, splash: u.effFireSplash || 0, trail: [{ x: u.x, y: u.y - 40 }]
        });
      }
      return;
    }

    // 六大犬武將普攻
    const h = HEROES[u.kindId];
    if (u.kindId === "guanyu") {
      const isD = u.atkCount % (hasSkill(u, 9, "B") ? 2 : 3) === 0;
      const rad = (h.splash + (hasSkill(u, 3, "B") ? 24 : 0)) * (isD ? 1.32 : 1.0);
      state.skillFx.push({ kind: "crescent", x: target.x, y: target.y - 26, angle: aimAngle, radius: rad * 0.75, dragon: isD, life: 0.30, maxLife: 0.30 });
      let hits = 0;
      for (const e of state.enemies) {
        if (e.dead || hits >= (h.maxTargets + (isD ? 3 : 0))) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          const isM = e.id === target.id;
          e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 5.5); e.armorBreakVal = Math.max(e.armorBreakVal, u.effArmorBreak || 0.60);
          e.magBrokenTimer = Math.max(e.magBrokenTimer, 5.5); e.magBreakVal = Math.max(e.magBreakVal, u.effMagBreak || 0.35);
          if (hasSkill(u, 6, "B")) { e.slowTimer = Math.max(e.slowTimer, 3.0); e.slowFactor = Math.max(e.slowFactor, 0.35); }
          damageEnemy(e, baseDmg * (isD ? (isM ? 1.45 : 1.0) : (isM ? 1.0 : 0.72)), (isD && hasSkill(u, 6, "A")) ? "true" : "phys", u, isCrit && isM, { silent: !isM, shredShield: isD });
          hits++;
        }
      }
    } else if (u.kindId === "zhaoyun") {
      if (u.rampTargetId === target.id) u.rampStacks = Math.min(hasSkill(u, 6, "A") ? 12 : 8, u.rampStacks + 1);
      else { u.rampTargetId = target.id; u.rampStacks = 0; }
      const dist = Math.hypot(target.x - u.x, (target.y - 26) - (u.y - 42));
      state.skillFx.push({ kind: "spearThrust", x: u.x, y: u.y - 42, angle: aimAngle, len: Math.max(95, dist + 50), life: 0.18, maxLife: 0.18 });
      const ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
      let hits = 0;
      const cap = h.pierce + (hasSkill(u, 3, "A") ? 2 : 0) + (u.ultFrenzyTimer > 0 ? 4 : 0);
      for (const e of state.enemies) {
        if (e.dead || hits >= cap) continue;
        const rx = e.x - u.x, ry = (e.y - 26) - (u.y - 42);
        const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
        if (e.id === target.id || (proj > 0 && proj <= dist + 85 && perp <= 40)) {
          if (hasSkill(u, 3, "B")) { e.vulnTimer = Math.max(e.vulnTimer, 2.8); e.vulnMult = Math.max(e.vulnMult, 1.35); }
          const mult = (hasSkill(u, 9, "A") && u.atkCount % 3 === 0) ? 1.75 : 1.0;
          damageEnemy(e, baseDmg * mult * (hits === 0 ? 1 : 0.8), "phys", u, isCrit && hits === 0, { silent: hits > 0, shredShield: true });
          if (hasSkill(u, 9, "B")) damageEnemy(e, baseDmg * 0.35, "lightning", u, false, { silent: true, noCombo: true });
          hits++;
        }
      }
    } else if (u.kindId === "zhangfei") {
      const rad = h.splash * (hasSkill(u, 3, "B") ? 1.25 : 1.0) * (hasSkill(u, 9, "A") ? 1.20 : 1.0);
      state.skillFx.push({ kind: "groundSlam", x: target.x, y: target.y - 8, radius: rad, seed: Math.random() * 3, life: 0.34, maxLife: 0.34 });
      let hits = 0;
      for (const e of state.enemies) {
        if (e.dead || hits >= h.maxTargets + (hasSkill(u, 3, "B") ? 2 : 0)) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          e.antiHealTimer = Math.max(e.antiHealTimer, hasSkill(u, 6, "B") ? 6.0 : 5.0);
          e.antiHealPct = Math.max(e.antiHealPct, hasSkill(u, 3, "B") ? 1.0 : 0.85);
          if (hasSkill(u, 6, "B")) { e.slowTimer = Math.max(e.slowTimer, 3.0); e.slowFactor = Math.max(e.slowFactor, 0.35); }
          if (Math.random() < (hasSkill(u, 3, "A") ? 0.36 : h.stunChance)) applyStun(e, 0.8);
          if (hasSkill(u, 6, "A")) { e.bleedTimer = 5.0; e.bleedDps = u.effDmg * 0.35; }
          damageEnemy(e, baseDmg * (e.id === target.id ? 1 : 0.74), "phys", u, isCrit && e.id === target.id, { silent: e.id !== target.id });
          hits++;
        }
      }
    } else if (u.kindId === "zhuge") {
      const maxChain = h.chain + (hasSkill(u, 3, "A") ? 2 : 0) + (hasSkill(u, 9, "A") ? 2 : 0);
      const hitSet = new Set(); let cur = target, px = u.x, py = u.y - 46;
      for (let i = 0; i < maxChain && cur; i++) {
        hitSet.add(cur.id);
        state.beams.push({ x1: px, y1: py, x2: cur.x, y2: cur.y - 30, color: cur.onSlip ? "#aef6ff" : "#52c7ff", width: 4.0, jagged: true, life: 0.22, maxLife: 0.22 });
        cur.slowTimer = Math.max(cur.slowTimer, 2.8); cur.slowFactor = Math.max(cur.slowFactor, hasSkill(u, 6, "A") ? 0.45 : 0.36);
        cur.shockTimer = Math.max(cur.shockTimer, 4.0); cur.shockSource = u;
        if (hasSkill(u, 3, "B")) { cur.vulnTimer = Math.max(cur.vulnTimer, 3.4); cur.vulnMult = Math.max(cur.vulnMult, 1.30); }
        damageEnemy(cur, baseDmg * (i === 0 ? 1 : 0.80), "lightning", u, isCrit && i === 0, { silent: i > 0 });
        px = cur.x; py = cur.y - 30;
        let nxt = null, bd = 185;
        for (const e of state.enemies) {
          if (e.dead || hitSet.has(e.id)) continue;
          const d = Math.hypot(e.x - cur.x, e.y - cur.y);
          if (d < bd) { bd = d; nxt = e; }
        }
        cur = nxt;
      }
    } else if (u.kindId === "lubu") {
      state.beams.push({ x1: target.x, y1: target.y - 190, x2: target.x, y2: target.y - 20, color: "#ff3355", width: 6, jagged: false, life: 0.22, maxLife: 0.22 });
      state.skillFx.push({ kind: "halberdCross", x: target.x, y: target.y - 26, radius: hasSkill(u, 3, "B") ? 68 : 50, life: 0.30, maxLife: 0.30 });
      const lb2 = hasSkill(u, 9, "A") && u.atkCount % 2 === 0;
      damageEnemy(target, baseDmg * (lb2 ? 1.85 : 1.0), "true", u, isCrit, { shredShield: true });
      if (hasSkill(u, 3, "B")) {
        let sp = 0;
        for (const e of state.enemies) {
          if (sp >= 4) break;
          if (!e.dead && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 68) {
            damageEnemy(e, baseDmg * 0.55, "true", u, false, { silent: true, shredShield: true }); sp++;
          }
        }
      }
    } else {
      state.projectiles.push({
        x: u.x, y: u.y - 44, target, tx: target.x, ty: target.y - 28,
        speed: 520, color: h.color, size: 5, dmg: baseDmg, dmgType: "phys",
        isCrit, unit: u, splash: 0, trail: [{ x: u.x, y: u.y - 44 }]
      });
    }
  }

  // =========================================================
  // 主模擬迴圈（支援模式A/B + 武將奔跑 + 衝入怪群無雙 + 前排實體阻擋！）
  // =========================================================
  function updateSimulation(dt) {
    if (state.inTitle || state.paused || state.phase === "over") return;
    const step = dt * state.speed;
    state.time += step;

    if (state.cutIn) { state.cutIn.life -= dt; if (state.cutIn.life <= 0) state.cutIn = null; }
    if (state.moraleCd > 0) state.moraleCd = Math.max(0, state.moraleCd - step);
    if (state.moraleTimer > 0) state.moraleTimer = Math.max(0, state.moraleTimer - step);
    if (state.teamAtkBuffTimer > 0) state.teamAtkBuffTimer = Math.max(0, state.teamAtkBuffTimer - step);

    if (state.phase === "battle" && state.spawnQueue.length > 0) {
      state.spawnTimer -= step;
      if (state.spawnTimer <= 0) {
        const nxt = state.spawnQueue.shift();
        spawnEnemy(nxt.type, nxt.lane || 0);
        state.spawnTimer = state.spawnQueue.length > 0 ? state.spawnQueue[0].delay : 0;
      }
    }

    // 計算模式 B 前排盾兵的即時阻擋名額
    const isModeB = state.gameMode === "B";
    const blockers = isModeB ? state.units.filter(u => !u.isHero && u.kindId === "shield").map(u => ({ u, used: 0 })) : [];

    const path = state.stage.path;
    const slipZones = !isModeB ? (state.stage.slipZones || []) : [];

    for (const e of state.enemies) {
      if (e.dead) continue;
      if (e.spawnInvuln > 0) e.spawnInvuln = Math.max(0, e.spawnInvuln - step);
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.slowTimer > 0) { e.slowTimer -= step; if (e.slowTimer <= 0) e.slowFactor = 0; }
      if (e.armorBrokenTimer > 0) { e.armorBrokenTimer -= step; if (e.armorBrokenTimer <= 0) e.armorBreakVal = 0; }
      if (e.magBrokenTimer > 0) { e.magBrokenTimer -= step; if (e.magBrokenTimer <= 0) e.magBreakVal = 0; }
      if (e.shockTimer > 0) { e.shockTimer -= step; if (e.shockTimer <= 0) e.shockSource = null; }
      if (e.antiHealTimer > 0) { e.antiHealTimer -= step; if (e.antiHealTimer <= 0) e.antiHealPct = 0; }
      if (e.vulnTimer > 0) { e.vulnTimer -= step; if (e.vulnTimer <= 0) e.vulnMult = 1; }
      if (e.revealTimer > 0) { e.revealTimer -= step; if (e.revealTimer <= 0) e.revealed = false; }

      if (e.stealth && !e.revealed) {
        for (const u of state.units) {
          if (u.canSeeStealth && Math.hypot(e.x - u.x, e.y - u.y) <= u.effRange) {
            e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 1.2); break;
          }
        }
      }
      if (e.bleedTimer > 0) {
        e.bleedTimer -= step; e.hp -= e.bleedDps * step;
        if (e.hp <= 0) { killEnemy(e, null); continue; }
      }
      if (e.healer) {
        e.healCd -= step;
        if (e.healCd <= 0) {
          e.healCd = 2.6;
          for (const a of state.enemies) {
            if (!a.dead && a.hp < a.maxHp && Math.hypot(a.x - e.x, a.y - e.y) <= 175) {
              const keep = Math.max(0, 1 - (a.antiHealTimer > 0 ? a.antiHealPct : 0));
              const amt = a.maxHp * 0.20 * keep;
              if (amt > 1) {
                a.hp = Math.min(a.maxHp, a.hp + amt);
                state.beams.push({ x1: e.x, y1: e.y - 28, x2: a.x, y2: a.y - 28, color: "#52e396", width: 2.8, life: 0.30, maxLife: 0.30 });
              }
            }
          }
        }
      }

      e.onSlip = slipZones.some(z => ((e.x - z.x) / z.r) ** 2 + ((e.y - z.y) / (z.r * 0.72)) ** 2 <= 1);
      if (e.stunTimer > 0) {
        e.stunTimer -= step;
        if (e.stunTimer <= 0 && e.pendingImmune > 0) { e.stunImmune = e.pendingImmune; e.pendingImmune = 0; }
        continue;
      }
      if (e.stunImmune > 0) e.stunImmune = Math.max(0, e.stunImmune - step);
      if (e.hasteTimer > 0) e.hasteTimer = Math.max(0, e.hasteTimer - step);

      const def = ENEMIES[e.type];
      const spd = e.speed * (1 - e.slowFactor) * (e.onSlip ? 1.40 : 1.0) * (e.hasteTimer > 0 ? 1.35 : 1.0);
      e.blockedBy = 0;

      if (isModeB) {
        // 模式 B：垂直往下衝，撞到同兵道前排重盾犬兵會被實體阻擋（飛行怪可飛越！）
        if (!def.flying) {
          for (const bk of blockers) {
            if (bk.used < (bk.u.effBlockCap || 3) && Math.abs(e.x - bk.u.x) <= 68 && e.y >= bk.u.y - 72 && e.y <= bk.u.y + 18) {
              bk.used++; e.blockedBy = bk.u.id; break;
            }
          }
        }
        if (e.blockedBy === 0) {
          const mv = spd * step;
          e.y += mv; e.progress += mv;
          e.facing = e.x < 400 ? 1 : -1;
          if (e.y >= 1228) {
            e.dead = true; state.leakedThisWave = true;
            state.hp = Math.max(0, state.hp - (def.dmg || 1));
            addFloatText(e.x, 1200, `💔-${def.dmg || 1}`, "#ff5252", 16, true);
            if (state.hp <= 0) { finishGame(false); return; }
          }
        }
      } else {
        // 模式 A：精簡短道循跡前進
        const tgt = path[e.wp];
        if (!tgt) continue;
        const dx = tgt.x - e.x, dy = tgt.y - e.y, dist = Math.hypot(dx, dy);
        if (Math.abs(dx) > 1) e.facing = dx >= 0 ? 1 : -1;
        const mv = spd * step;
        if (dist <= mv) {
          e.x = tgt.x; e.y = tgt.y; e.progress += dist; e.wp++;
          if (e.wp >= path.length) {
            e.dead = true; state.leakedThisWave = true;
            state.hp = Math.max(0, state.hp - (def.dmg || 1));
            addFloatText(tgt.x, tgt.y - 34, `💔-${def.dmg || 1}`, "#ff5252", 16, true);
            if (state.hp <= 0) { finishGame(false); return; }
          }
        } else {
          e.x += (dx / dist) * mv; e.y += (dy / dist) * mv; e.progress += mv;
        }
      }
    }
    state.enemies = state.enemies.filter(e => !e.dead);

    // 更新所有單位：武將衝陣無雙位移 ＋ 自由奔跑 ＋ 普攻！
    const hasBossAlive = state.enemies.some(e => !e.dead && e.spawnInvuln <= 0 && ENEMIES[e.type].boss);
    for (const u of state.units) {
      if (u.atkAnim > 0) u.atkAnim = Math.max(0, u.atkAnim - dt * 3.5);
      if (u.frenzyTimer > 0) u.frenzyTimer = Math.max(0, u.frenzyTimer - step);
      if (u.ultFrenzyTimer > 0) u.ultFrenzyTimer = Math.max(0, u.ultFrenzyTimer - step);
      if (u.moveBoostTimer > 0) u.moveBoostTimer = Math.max(0, u.moveBoostTimer - step);
      while (u.recentHits.length && state.time - u.recentHits[0].t > 5) u.recentHits.shift();

      // 1. 衝入怪物群放無雙狀態機（in -> impact -> back）
      if (u.isHero && u.ultDash) {
        const d = u.ultDash;
        d.t += dt;
        const p = Math.min(1, d.t / Math.max(0.01, d.dur));
        if (d.phase === "in") {
          const ease = 1 - (1 - p) * (1 - p);
          u.x = d.sx + (d.tx - d.sx) * ease;
          u.y = d.sy + (d.ty - d.sy) * ease;
          if (p >= 1) {
            u.x = d.tx; u.y = d.ty;
            detonateHeroUltimate(u);
            d.phase = "impact"; d.t = 0; d.dur = 0.34;
          }
        } else if (d.phase === "impact") {
          if (p >= 1) {
            d.phase = "back"; d.t = 0; d.dur = 0.22;
            d.vx = (u.anchorX - u.x) / 0.22; d.vy = (u.anchorY - u.y) / 0.22;
            u.facing = u.anchorX >= u.x ? 1 : -1;
          }
        } else {
          const ease = p * (2 - p);
          u.x = d.tx + (u.anchorX - d.tx) * ease;
          u.y = d.ty + (u.anchorY - d.ty) * ease;
          if (p >= 1) { u.x = u.anchorX; u.y = u.anchorY; u.ultDash = null; }
        }
        continue; // 衝陣無雙演出期間暫停普攻
      }

      // 2. 武將自由奔跑移防（邊跑邊揚塵！）
      if (u.isHero && u.moveTarget) {
        const dx = u.moveTarget.x - u.x, dy = u.moveTarget.y - u.y;
        const dist = Math.hypot(dx, dy);
        const runSpd = hasRelic("r_swiftmv") ? 420 : 280;
        const mv = runSpd * step;
        if (Math.random() < 0.35) addSparks(u.x, u.y + 2, "#e8d9b5", 1);
        if (dist <= mv) {
          u.x = u.moveTarget.x; u.y = u.moveTarget.y; u.moveTarget = null;
          recalcAllStats();
        } else {
          u.x += (dx / dist) * mv; u.y += (dy / dist) * mv;
          u.facing = dx >= 0 ? 1 : -1;
        }
      }

      // 3. 自動無雙判斷
      if (u.isHero && (u.rage || 0) >= 100 && state.enemies.length > 0) {
        if (state.autoUltMode === "auto" || (state.autoUltMode === "boss" && hasBossAlive)) {
          castUltimate(u);
          continue;
        }
      }

      // 4. 普攻計時
      u.cd -= step;
      if (u.cd <= 0) {
        const tgt = pickTarget(u);
        if (tgt) {
          fireUnit(u, tgt);
          if (u.isHero) {
            const bg = Math.min(3.2, Math.max(1.0, 1.8 / Math.max(0.55, HEROES[u.kindId].rate)));
            const rMult = (hasRelic("r_rage") ? 1.45 : 1.0) * (state.moraleTimer > 0 && state.moraleIsMeat ? 2.0 : 1.0);
            u.rage = Math.min(100, (u.rage || 0) + bg * rMult);
          }
          let espd = u.effRate;
          if (u.isHero && u.kindId === "zhaoyun") espd *= (1 + u.rampStacks * 0.045);
          if (state.moraleTimer > 0) espd *= state.moraleIsMeat ? 1.55 : 1.25;
          if (u.frenzyTimer > 0) espd *= 1.45;
          if (u.ultFrenzyTimer > 0) espd *= 1.90;
          if (u.moveBoostTimer > 0) espd *= 1.35;
          u.cd = 1 / Math.min(8.5, espd);
        }
      }
    }

    const aliveProj = [];
    for (const p of state.projectiles) {
      if (p.target && !p.target.dead) { p.tx = p.target.x; p.ty = p.target.y - 26; }
      const dx = p.tx - p.x, dy = p.ty - p.y, dist = Math.hypot(dx, dy);
      const mv = p.speed * step;
      if (dist <= mv) {
        if (p.target && !p.target.dead) {
          damageEnemy(p.target, p.dmg, p.dmgType, p.unit, p.isCrit);
          if (p.splash > 0) {
            addRing(p.tx, p.ty, p.splash, "#ff8c38", 2.5);
            for (const oe of state.enemies) {
              if (!oe.dead && oe.id !== p.target.id && Math.hypot(oe.x - p.tx, oe.y - p.ty) <= p.splash) {
                damageEnemy(oe, p.dmg * 0.55, "phys", p.unit, false, { silent: true, noCombo: true });
              }
            }
          }
        }
        addSparks(p.tx, p.ty, p.color, 3);
      } else {
        p.x += (dx / dist) * mv; p.y += (dy / dist) * mv;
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
      if (!pt.ring) { pt.x += (pt.vx || 0) * step; pt.y += (pt.vy || 0) * step; pt.vy = (pt.vy || 0) + 170 * step; }
      return pt.life > 0;
    });
    state.floatTexts = state.floatTexts.filter(f => {
      f.life -= dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 38 * dt;
      return f.life > 0;
    });

    if (state.phase === "battle" && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      const clearedNum = state.waveIdx + 1;
      if (!state.endlessMode && state.waveIdx >= state.stage.waves.length - 1) {
        finishGame(true);
      } else {
        settleWaveReward(false);
        const p = getLord();
        if (state.endlessMode && clearedNum > (p.bestEndless || 0)) { p.bestEndless = clearedNum; saveLordsLocal(); }
        state.waveIdx++;
        state.phase = "prep";
        state.autoWaveTimer = state.autoWave ? ECON.autoWaveDelay : 0;
        autoSaveRun();
        if (clearedNum % 5 === 0) openRelicChoiceModal(clearedNum);
      }
    }

    if (state.phase === "prep" && state.autoWave && state.waveIdx > 0 && modalOverlay.classList.contains("hidden") && endOverlay.classList.contains("hidden")) {
      if (state.autoWaveTimer <= 0) state.autoWaveTimer = ECON.autoWaveDelay;
      state.autoWaveTimer -= dt;
      if (state.autoWaveTimer <= 0) { state.autoWaveTimer = 0; launchWave(false); }
    }
  }

  function finishGame(win) {
    state.phase = "over";
    cancelMoveMode(); closeDrawer();
    endOverlay.classList.remove("hidden");

    const p = getLord();
    const sm = getStarsMap();
    const hpBonus = state.hp * 500;
    const winBonus = win ? 3000 : 0;
    const finalScore = Math.round(state.score + hpBonus + winBonus);
    state.score = finalScore;
    if (win) {
      const clearMeat = 18 + state.stage.index * 6;
      p.meat = (p.meat || 0) + clearMeat;
      state.meatEarned += clearMeat;
    }
    updateHud();

    let stars = 0;
    if (win) {
      stars = state.hp >= 18 ? 3 : state.hp >= 10 ? 2 : 1;
      if ((sm[state.stageId] || 0) < stars) { sm[state.stageId] = stars; }
    }
    saveLordsLocal();
    scheduleCloudProfileSync();

    const waveNum = win && !state.endlessMode ? state.stage.waves.length : (state.waveIdx + 1);
    const grade = calcGrade(finalScore, win, state.endlessMode ? waveNum : 0);

    document.getElementById("endBadge").textContent = win ? "🏆" : "💔";
    document.getElementById("endTitle").textContent = win ? `${state.stage.shortName} 通關！` : `止步第 ${state.waveIdx + 1} 波`;
    document.getElementById("endStars").textContent = win ? ("⭐".repeat(stars) + "☆".repeat(3 - stars)) : `評級 【${grade}】`;
    document.getElementById("endScoreBox").innerHTML = `
      最終積分（評級 ${grade}）
      <span class="bigNum">🏆 ${finalScore.toLocaleString()}</span>
      <span style="font-size:10.5px;color:#d6e3d0">本局斬獲永久鮮肉 +🍖${state.meatEarned}</span>
    `;
    document.getElementById("endStats").innerHTML = `
      <div class="statPill"><span>武將</span>👑 ${state.units.filter(u => u.isHero).length}/6</div>
      <div class="statPill"><span>犬兵</span>🛡️ ${state.units.filter(u => !u.isHero).length}</div>
      <div class="statPill"><span>擊殺</span>⚔️ ${state.totalKills}</div>
    `;

    const rankBox = document.getElementById("endRankSubmit");
    if (!state.scoreSubmitted) {
      rankBox.innerHTML = `
        <input id="inpNick" class="nickInput" maxlength="12" value="${p.name.split('"').join('')}">
        <button id="btnSubmitScore" class="primaryBtn" style="width:auto;margin-top:0;padding:0 14px;min-height:38px">🏆 登榜</button>
      `;
      document.getElementById("btnSubmitScore").onclick = () => {
        submitLeaderboardEntry(document.getElementById("inpNick").value, finalScore, win);
        state.scoreSubmitted = true;
        rankBox.innerHTML = `<div class="stageFeat" style="width:100%;margin:0;text-align:center">✅ 已登錄全球排行榜！</div>`;
      };
    }

    const actions = document.getElementById("endActions");
    actions.innerHTML = "";
    if (!win && state.waveSnapshot) {
      const bR = document.createElement("button");
      bR.className = "primaryBtn"; bR.textContent = `⏪ 重打第 ${state.waveIdx + 1} 波`;
      bR.onclick = () => applySerializableRun(state.waveSnapshot);
      actions.appendChild(bR);
    }
    if (win && !state.endlessMode) {
      const bEnd = document.createElement("button");
      bEnd.className = "primaryBtn weaponBtn w-t4"; bEnd.textContent = "♾️ 繼續無盡試煉（第 11 波起）";
      bEnd.onclick = () => {
        endOverlay.classList.add("hidden");
        state.endlessMode = true; state.scoreSubmitted = false;
        state.phase = "prep"; state.waveIdx = state.stage.waves.length;
        settleWaveReward(false); updateHud(); autoSaveRun(); openRelicChoiceModal(10);
      };
      actions.appendChild(bEnd);
    }
    const nxt = STAGES.find(s => s.index === state.stage.index + 1 && isStageUnlocked(s));
    if (win && nxt) {
      const bN = document.createElement("button");
      bN.className = "primaryBtn"; bN.textContent = `🔓 下一關：${nxt.shortName}`;
      bN.onclick = () => startStage(nxt.id);
      actions.appendChild(bN);
    }
    const bCamp = document.createElement("button");
    bCamp.className = "primaryBtn secondary"; bCamp.textContent = "🏕️ 去營帳花鮮肉養角";
    bCamp.onclick = () => { endOverlay.classList.add("hidden"); openCampModal(); };
    actions.appendChild(bCamp);

    const bRestart = document.createElement("button");
    bRestart.className = "primaryBtn secondary"; bRestart.textContent = "🔄 重玩本關";
    bRestart.onclick = () => startStage(state.stageId);
    actions.appendChild(bRestart);
  }

  // =========================================================
  // HUD 與軍帳抽屜（派小兵 / 升階 / 召唯一犬武將 / 衝陣無雙）
  // =========================================================
  function renderBondBar() {
    const btn = document.getElementById("btnBondSummary");
    const pop = document.getElementById("bondPopover");
    if (!btn || !pop) return;
    const n = state.activeBonds.length;
    if (n === 0) { btn.classList.add("hidden"); pop.classList.add("hidden"); return; }
    btn.classList.remove("hidden");
    btn.textContent = `✨${n}統帥`;
    pop.innerHTML = state.activeBonds.map(b => `<div class="popBondItem ${b.gold ? "goldLink" : ""}">${b.text}</div>`).join("");
  }

  function countSummonableHeroes() {
    const deployed = new Set(state.units.filter(u => u.isHero).map(u => u.kindId));
    return Object.values(HEROES).filter(h => !deployed.has(h.id) && state.valor >= h.reqValor && state.coins >= h.cost).length;
  }

  function updateHud() {
    const p = getLord();
    const stTag = document.getElementById("stageNameShort");
    if (stTag) stTag.textContent = `📍 ${state.stage.shortName} (${state.gameMode})`;

    const cVal = Math.floor(state.coins);
    const cEl = document.getElementById("valCoins");
    if (cEl) { cEl.textContent = cVal; state.lastHudCoins = cVal; }

    const mVal = Math.floor(p.meat || 0);
    const mEl = document.getElementById("valMeat");
    if (mEl) { mEl.textContent = mVal; state.lastHudMeat = mVal; }

    const hpEl = document.getElementById("valHp");
    if (hpEl) {
      hpEl.textContent = state.hp;
      if (hpEl.parentElement) hpEl.parentElement.classList.toggle("danger", state.hp <= 5);
    }
    document.getElementById("valWave").textContent = state.endlessMode ? `♾️${state.waveIdx + 1}` : `${state.waveIdx + 1}/${state.stage.waves.length}`;
    const scEl = document.getElementById("valScore");
    if (scEl) scEl.textContent = Math.round(state.score || 0).toLocaleString();

    const { gain } = calcInterestPreview();
    const ep = document.getElementById("econPill");
    if (ep) ep.textContent = state.leakedThisWave ? `⚠️+💰${gain}` : `🔥${state.streak} +💰${gain}`;

    const vp = document.getElementById("valorPill");
    if (vp) vp.textContent = `🎖️軍威 ${Math.floor(state.valor)}`;

    const rb = document.getElementById("btnRelicBag");
    if (rb) { rb.classList.toggle("hidden", state.relics.length === 0); rb.textContent = `🎴${state.relics.length}`; }

    const ultAllBtn = document.getElementById("btnUltAll");
    if (ultAllBtn) {
      const readyCnt = state.enemies.length > 0 ? state.units.filter(u => u.isHero && (u.rage || 0) >= 100 && !u.ultDash).length : 0;
      ultAllBtn.classList.toggle("hidden", !(readyCnt > 0 && state.phase === "battle"));
      ultAllBtn.textContent = `🔥 齊衝無雙(${readyCnt})`;
    }

    // 底部左鈕：犒賞三軍 / 擊鼓破隱
    const bMor = document.getElementById("btnMorale");
    const mMain = document.getElementById("moraleMain");
    const mSub = document.getElementById("moraleSub");
    if (state.moraleTimer > 0) {
      bMor.disabled = true; mMain.textContent = `🔥 ${state.moraleTimer.toFixed(1)}s`; mSub.textContent = state.moraleIsMeat ? "酒肉狂熱" : "擊鼓破隱";
    } else if (state.moraleCd > 0) {
      bMor.disabled = true; mMain.textContent = `⏳ ${Math.ceil(state.moraleCd)}s`; mSub.textContent = "冷卻中";
    } else if (mVal >= ECON.moraleMeatCost) {
      bMor.disabled = false; mMain.textContent = "🔥 犒賞三軍"; mSub.textContent = `🍖${ECON.moraleMeatCost} 狂熱10s`;
    } else {
      bMor.disabled = false; mMain.textContent = "🥁 擊鼓破隱"; mSub.textContent = "免費 速+25%";
    }

    // 底部中鈕：👑 召武將
    const bSum = document.getElementById("btnSummonHero");
    const sMain = document.getElementById("summonMain");
    const sSub = document.getElementById("summonSub");
    const hCnt = state.units.filter(u => u.isHero).length;
    const canSum = countSummonableHeroes();
    if (bSum) {
      bSum.classList.toggle("ready", canSum > 0);
      sMain.textContent = canSum > 0 ? `👑 可召(${canSum})` : "👑 召武將";
      sSub.textContent = `${hCnt}/6 已出陣`;
    }

    // 底部右鈕：開波
    const btnWave = document.getElementById("btnNextWave");
    const wMain = document.getElementById("nextWaveMain");
    const wSub = document.getElementById("nextWaveSub");
    const early = calcEarlyBonus();
    if (state.phase === "prep") {
      btnWave.disabled = false; btnWave.className = "actBtn start";
      wMain.textContent = `⚔️ 第 ${state.waveIdx + 1} 波`;
      if (state.autoWave && state.autoWaveTimer > 0) { wSub.textContent = `🔁 ${state.autoWaveTimer.toFixed(1)}s`; wSub.classList.remove("hidden"); }
      else wSub.classList.add("hidden");
    } else if (early > 0) {
      btnWave.disabled = false; btnWave.className = "actBtn early";
      wMain.textContent = `⚡ 提前下波`; wSub.textContent = `+💰${early}`; wSub.classList.remove("hidden");
    } else {
      btnWave.disabled = true; btnWave.className = "actBtn start";
      wMain.textContent = `⚔️ 剩 ${state.spawnQueue.length + state.enemies.length}`; wSub.classList.add("hidden");
    }
  }

  function openPadDrawer(padId) {
    state.selectedPadId = padId; state.selectedUnitId = null;
    state.drawerMode = "pad"; drawer.classList.remove("hidden"); renderDrawer();
  }
  function openUnitDrawer(unitId) {
    const u = state.units.find(x => x.id === unitId);
    if (!u) return;
    state.selectedUnitId = u.id; state.selectedPadId = u.isHero ? null : u.padId;
    state.drawerMode = "unit"; drawer.classList.remove("hidden"); renderDrawer();
  }
  function openSummonDrawer() {
    state.selectedPadId = null; state.selectedUnitId = null;
    state.drawerMode = "summon"; drawer.classList.remove("hidden"); renderDrawer();
  }
  function openDpsDrawer() {
    state.drawerMode = "dps"; drawer.classList.remove("hidden"); renderDrawer();
  }
  function closeDrawer(keepMove) {
    state.selectedPadId = null; state.selectedUnitId = null;
    if (!keepMove) cancelMoveMode();
    if (isWideDocked()) { state.drawerMode = "overview"; drawer.classList.remove("hidden"); renderDrawer(); }
    else { state.drawerMode = "none"; drawer.classList.add("hidden"); }
  }

  function renderDrawer() {
    if (state.drawerMode === "overview") { renderOverviewPanel(); return; }
    if (state.drawerMode === "dps") { renderDpsPanel(); return; }
    if (state.drawerMode === "summon") { renderSummonHeroPanel(); return; }
    if (state.drawerMode === "unit") { renderUnitPanel(); return; }
    if (state.drawerMode === "pad") { renderPadDeployPanel(); return; }
  }

  function renderOverviewPanel() {
    const heroes = state.units.filter(u => u.isHero);
    const soldiers = state.units.filter(u => !u.isHero);
    drawerTitle.textContent = `軍帳司令台・${state.stage.shortName}`;
    drawerSub.textContent = `👑 ${heroes.length}/6 武將 · 🛡️ ${soldiers.length} 犬兵 · 🎖️軍威 ${Math.floor(state.valor)}`;
    const sorted = [...state.units].sort((a, b) => (b.isHero ? 1 : 0) - (a.isHero ? 1 : 0) || b.totalDmg - a.totalDmg);
    drawerBody.innerHTML = `
      <div class="ovQuickRow">
        <button id="ovBtnSum" class="ovQuickBtn">👑 召武將</button>
        <button id="ovBtnCamp" class="ovQuickBtn">🏕️ 養角</button>
        <button id="ovBtnDps" class="ovQuickBtn">📊 DPS</button>
      </div>
      <div class="secLabel"><span>🐕 場上軍團（點擊選取／移防）</span><span>${state.units.length} 位</span></div>
      ${sorted.length === 0
        ? `<div class="stageFeat" style="text-align:center">點左側 <b>+</b> 石座先部署普通犬兵，積累軍威再召六大犬武將！</div>`
        : sorted.map(u => {
            const name = u.isHero ? `👑${HEROES[u.kindId].name}` : `${SOLDIERS[u.kindId].tiers[u.tier - 1].name}`;
            const sub = u.isHero ? `Lv.${u.level} · 🔥${Math.round(u.rage || 0)}%` : `${"★".repeat(u.tier)} Lv.${u.level}`;
            return `
              <div class="ovHeroRow ${u.hasPendingSkill ? "pending" : ""}" data-ov-uid="${u.id}">
                <img class="heroThumb" style="width:36px;height:36px" src="${ART.getPortrait(u.sprite, "hero", u.level)}" alt="">
                <div style="flex:1;min-width:0">
                  <div style="display:flex;justify-content:space-between">
                    <b style="font-size:12px">${name} ${u.hasPendingSkill ? "🌟" : ""}</b>
                    <span style="font-size:10.5px;font-weight:800;color:#8a5508">${sub}</span>
                  </div>
                  <div style="font-size:10px;color:#556051">攻 ${Math.round(u.effDmg)} · 殺 ${u.kills}</div>
                </div>
              </div>
            `;
          }).join("")}
    `;
    document.getElementById("ovBtnSum").onclick = openSummonDrawer;
    document.getElementById("ovBtnCamp").onclick = openCampModal;
    document.getElementById("ovBtnDps").onclick = openDpsDrawer;
    drawerBody.querySelectorAll("[data-ov-uid]").forEach(el => {
      el.onclick = () => openUnitDrawer(Number(el.dataset.ovUid));
    });
  }

  function renderPadDeployPanel() {
    const pads = getActivePads();
    const pad = pads[state.selectedPadId];
    if (!pad) return;
    const occ = state.units.find(u => !u.isHero && u.padId === pad.id);
    if (occ) { openUnitDrawer(occ.id); return; }

    drawerTitle.textContent = `部署普通犬兵 · #${pad.id + 1}`;
    drawerSub.textContent = pad.row ? `推薦：${SOLDIERS[pad.row].shortName}` : "點選立即出陣（前盾・中槍・後弓）";

    drawerBody.innerHTML = `
      <div class="soldierCardRow">
        ${Object.values(SOLDIERS).map(s => `
          <button class="soldierBtn ${pad.row === s.row ? "rec" : ""} ${state.coins < s.cost ? "cantAfford" : ""}" data-dep-sid="${s.id}">
            <img src="${ART.getPortrait(s.sprite, "hero", 1)}" alt="${s.name}">
            <div class="sName">${s.name}</div>
            <div class="sCost">💰${s.cost}</div>
            <div class="sSub">${s.shortName}</div>
          </button>
        `).join("")}
      </div>
      <div class="stageFeat" style="margin-top:8px;font-size:11px">
        💡 小兵可花 💰 升至 <b>3 階</b>；累積 🎖️軍威 後點底部 <b>👑 召武將</b> 請出唯一統帥加成全軍！
      </div>
    `;
    drawerBody.querySelectorAll("[data-dep-sid]").forEach(btn => {
      btn.onclick = () => {
        const s = SOLDIERS[btn.dataset.depSid];
        if (state.coins < s.cost) { showToast(`銅錢不足（需💰${s.cost}）`); return; }
        state.coins -= s.cost;
        state.units.push(createSoldierUnit(pad, s.id));
        recalcAllStats(); playSfx("build");
        addRing(pad.x, pad.y, 60, "#ffe28a", 3.5);
        updateHud(); autoSaveRun(); closeDrawer();
      };
    });
  }

  function renderSummonHeroPanel() {
    const p = getLord();
    const deployed = new Set(state.units.filter(u => u.isHero).map(u => u.kindId));
    drawerTitle.textContent = `👑 迎請唯一犬武將（${deployed.size}/6）`;
    drawerSub.textContent = `目前 🎖️軍威 ${Math.floor(state.valor)} · 💰銅錢 ${Math.floor(state.coins)}（每位限 1 隻・可自由移動衝陣）`;

    drawerBody.innerHTML = `
      <div class="heroGrid">
        ${Object.values(HEROES).map(h => {
          const isOut = deployed.has(h.id);
          const mlv = (p.heroMeta && p.heroMeta[h.id]) || 1;
          const okV = state.valor >= h.reqValor;
          const okC = state.coins >= h.cost;
          const can = !isOut && okV && okC;
          return `
            <button class="heroCard ${(!can && !isOut) ? "cantAfford" : ""}" data-sum-hid="${h.id}" ${isOut ? "disabled" : ""}>
              <div class="heroCardTop">
                <img class="heroThumb" src="${ART.getPortrait(h.id, "hero", mlv)}" alt="${h.name}">
                <div class="heroMeta">
                  <div class="heroTopLine">
                    <span class="heroName">${h.name} <small style="color:#26785b">Lv.${mlv}</small></span>
                    <span class="heroCost">${isOut ? "✅在陣" : `💰${h.cost}`}</span>
                  </div>
                  <div class="heroTag">${h.tag}</div>
                </div>
              </div>
              <div class="heroMiniStats">
                <span>${okV ? "✅" : "🔒"}🎖️${h.reqValor}</span>
                <span>${SOLDIERS[h.row].shortName}統帥</span>
              </div>
            </button>
          `;
        }).join("")}
      </div>
    `;
    drawerBody.querySelectorAll("[data-sum-hid]").forEach(btn => {
      btn.onclick = () => {
        const h = HEROES[btn.dataset.sumHid];
        if (!h || deployed.has(h.id)) return;
        if (state.valor < h.reqValor) { showToast(`需軍威 🎖️${h.reqValor}`); return; }
        if (state.coins < h.cost) { showToast(`需銅錢 💰${h.cost}`); return; }
        state.coins -= h.cost;
        // 登場在戰場中央偏上，可立即點地圖任意奔跑移防！
        const sx = 280 + Math.random() * 240;
        const sy = state.gameMode === "B" ? (h.row === "shield" ? 560 : h.row === "spear" ? 750 : 940) : 640 + (Math.random() - 0.5) * 160;
        const hero = createHeroUnit(h.id, sx, sy);
        state.units.push(hero);
        recalcAllStats(); playSfx("wave");
        addRing(sx, sy, 86, "#ffe480", 5);
        addSparks(sx, sy - 20, h.color, 16);
        showToast(`👑 ${h.fullName} 降臨戰場！`);
        updateHud(); autoSaveRun(); closeDrawer();
      };
    });
  }

  function renderUnitPanel() {
    const u = state.units.find(x => x.id === state.selectedUnitId);
    if (!u) { closeDrawer(); return; }

    const refund = Math.round(u.spent * (!u.fought ? 1.0 : 0.8));
    const needExp = EXP_TABLE[u.level] || 999999;
    const expPct = u.level >= ECON.maxLevel ? 100 : Math.min(100, Math.round(((u.exp || 0) / needExp) * 100));
    const expHtml = u.level >= ECON.maxLevel
      ? `<div class="expWrap"><div class="expBarTrack"><div class="expBarFill" style="width:100%"></div></div><span class="expTxt">MAX Lv.10</span></div>`
      : `<div class="expWrap"><div class="expBarTrack"><div class="expBarFill" style="width:${expPct}%"></div></div><span class="expTxt">經驗 ${Math.round(u.exp || 0)}/${needExp}</span></div>`;
    const buffsHtml = u.buffs.length ? `<div class="buffList">${u.buffs.map(b => `<span class="buffChip ${b.cls}">${b.text}</span>`).join("")}</div>` : "";

    if (!u.isHero) {
      // 普通犬兵面板：升階 (1階→2階→3階) / 移位 / 撤退
      const s = SOLDIERS[u.kindId];
      const curT = s.tiers[u.tier - 1];
      const nxtT = u.tier < 3 ? s.tiers[u.tier] : null;
      const upCost = nxtT ? Math.round(nxtT.cost * (hasRelic("r_troop") ? 0.75 : 1.0)) : 0;

      drawerTitle.textContent = `${curT.name}（${"★".repeat(u.tier)} Lv.${u.level}）`;
      drawerSub.textContent = `${s.role} · 吃 ${s.commanderNames} 統帥加成`;

      drawerBody.innerHTML = `
        <div class="towerTopRow">
          <img class="towerAvatar" src="${ART.getPortrait(u.sprite, "hero", u.tier * 3)}" alt="${curT.name}">
          <div style="flex:1;min-width:0">
            <div class="statStrip">
              <div class="statPill"><span>攻擊</span>⚔️${Math.round(u.effDmg)}</div>
              <div class="statPill"><span>攻速</span>⚡${u.effRate.toFixed(2)}</div>
              <div class="statPill"><span>射程</span>🎯${Math.round(u.effRange)}</div>
              <div class="statPill"><span>暴擊</span>💥${Math.round(u.effCrit * 100)}%</div>
            </div>
            ${expHtml}
            ${buffsHtml}
          </div>
        </div>
        <div class="weaponBar">
          <span>${"★".repeat(u.tier)} <b>${curT.name}</b></span>
          <span>${nxtT ? `下階：${nxtT.stat}` : "👑 滿階精銳"}</span>
        </div>
        <div class="actionRow3">
          ${nxtT
            ? `<button id="btnUpSoldier" class="primaryBtn weaponBtn w-t${nxtT.tier}" ${state.coins < upCost ? "disabled" : ""}>⬆️ ${nxtT.name} 💰${upCost}</button>`
            : `<button class="primaryBtn weaponBtn w-t4" disabled>👑 已達3階</button>`}
          <button id="btnMoveUnit" class="primaryBtn moveBtn">🔄 移位</button>
          <button id="btnSellUnit" class="primaryBtn danger">♻️ +💰${refund}</button>
        </div>
      `;
      const bUp = document.getElementById("btnUpSoldier");
      if (bUp && nxtT) {
        bUp.onclick = () => {
          if (state.coins < upCost) return;
          state.coins -= upCost; u.spent += upCost; u.tier = nxtT.tier;
          recalcAllStats(); playSfx("build");
          addRing(u.x, u.y, 70, "#ffe066", 4);
          updateHud(); renderDrawer(); autoSaveRun();
        };
      }
      document.getElementById("btnMoveUnit").onclick = () => enterMoveMode(u.id);
      document.getElementById("btnSellUnit").onclick = () => {
        state.coins += refund;
        state.units = state.units.filter(x => x.id !== u.id);
        recalcAllStats(); playSfx("coin"); updateHud(); closeDrawer(); autoSaveRun();
      };
      return;
    }

    // 唯一犬武將面板：自由奔跑移防 + 升級天賦(被動) + 衝陣無雙必殺(主動)
    const h = HEROES[u.kindId];
    const p = getLord();
    const metaLv = (p.heroMeta && p.heroMeta[u.kindId]) || 1;
    drawerTitle.textContent = `👑 ${h.fullName}（局內Lv.${u.level} / 永久Lv.${metaLv}）`;
    drawerSub.textContent = h.cmdLabel;

    const pendingLv = getNextPendingSkillLv(u);
    const pickedTags = [3, 6, 9].filter(lv => u.skills && u.skills[lv] && h.skills[lv])
      .map(lv => `<span class="talentTag">Lv.${lv} ${h.skills[lv][u.skills[lv]].name}</span>`).join("");
    let talentHtml = "";
    if (pendingLv && h.skills && h.skills[pendingLv]) {
      const pair = h.skills[pendingLv];
      talentHtml = `
        <div class="talentSection">
          <div class="talentHeader"><span>📘 升級天賦（被動・2選1）</span><span>Lv.${pendingLv}解鎖</span></div>
          <div class="talentPickRow">
            <button class="talentBtn" data-sk-lv="${pendingLv}" data-sk-ch="A"><b>${pair.A.name}</b><span>${pair.A.stat}</span></button>
            <button class="talentBtn" data-sk-lv="${pendingLv}" data-sk-ch="B"><b>${pair.B.name}</b><span>${pair.B.stat}</span></button>
          </div>
        </div>
      `;
    } else {
      const nxtH = u.level < 3 ? "Lv.3" : u.level < 6 ? "Lv.6" : u.level < 9 ? "Lv.9" : "全解鎖";
      talentHtml = `
        <div class="talentSection">
          <div class="talentHeader"><span>📘 升級天賦（被動）</span><span class="talentHint">${nxtH === "全解鎖" ? "已全習得" : nxtH + " 解鎖"}</span></div>
          ${pickedTags ? `<div class="talentDoneList">${pickedTags}</div>` : `<div class="talentHint">打怪至 Lv.3/6/9 解鎖永久被動</div>`}
        </div>
      `;
    }

    const rageVal = Math.min(100, Math.round(u.rage || 0));
    const ultReady = rageVal >= 100 && !u.ultDash;
    const uInfo = (h.ults && h.ults[u.ultChoice || "A"]) || h.ult;

    drawerBody.innerHTML = `
      <div class="towerTopRow">
        <img class="towerAvatar" src="${ART.getPortrait(u.kindId, "hero", u.level)}" alt="${h.name}">
        <div style="flex:1;min-width:0">
          <div class="statStrip">
            <div class="statPill"><span>攻擊</span>⚔️${Math.round(u.effDmg)}</div>
            <div class="statPill"><span>攻速</span>⚡${u.effRate.toFixed(2)}</div>
            <div class="statPill"><span>射程</span>🎯${Math.round(u.effRange)}</div>
            <div class="statPill"><span>暴擊</span>💥${Math.round(u.effCrit * 100)}%</div>
          </div>
          ${expHtml}
          ${buffsHtml}
        </div>
      </div>

      <div class="btnRow2" style="margin-top:6px">
        <button id="btnMoveUnit" class="primaryBtn moveBtn" style="margin-top:0;min-height:36px">🏃 自由奔跑移防</button>
        <button id="btnSellUnit" class="primaryBtn danger" style="margin-top:0;min-height:36px">♻️ 撤退 +💰${refund}</button>
      </div>

      ${talentHtml}

      <div class="ultSection">
        <div class="ultSectionHead">
          <span>🔥 衝陣無雙（衝入怪群炸屏！）</span>
          <div style="display:flex;gap:4px">
            ${u.ultChoice ? `<button id="btnSwitchUlt" class="ultSwitchBtn">切換</button>` : ""}
            <button id="btnToggleAutoUlt" class="ultModeBtn m-${state.autoUltMode}">${state.autoUltMode === "boss" ? "👑 僅王開" : state.autoUltMode === "auto" ? "⚡ 自動開" : "✋ 手動開"}</button>
          </div>
        </div>
        ${!u.ultChoice ? `
          <div class="ultPickRow">
            <button class="ultPickBtn" data-ult-ch="A"><b>${h.ults.A.name}</b><span>${h.ults.A.stat}</span></button>
            <button class="ultPickBtn" data-ult-ch="B"><b>${h.ults.B.name}</b><span>${h.ults.B.stat}</span></button>
          </div>
        ` : `
          <div style="font-size:12px;font-weight:900;color:#fff4c2">${uInfo.name}</div>
          <div class="ultDesc">${uInfo.stat}</div>
        `}
        <div class="ultRow">
          <div class="ultBarTrack"><div class="ultBarFill ${ultReady ? "ready" : ""}" style="width:${rageVal}%"></div></div>
          <button id="btnCastUlt" class="ultCastBtn" ${ultReady ? "" : "disabled"}>${ultReady ? "🔥 衝陣釋放!" : rageVal + "%"}</button>
        </div>
      </div>
    `;

    document.getElementById("btnMoveUnit").onclick = () => enterMoveMode(u.id);
    document.getElementById("btnSellUnit").onclick = () => {
      state.coins += refund;
      state.units = state.units.filter(x => x.id !== u.id);
      recalcAllStats(); playSfx("coin"); updateHud(); closeDrawer(); autoSaveRun();
    };
    const bCast = document.getElementById("btnCastUlt");
    if (bCast) bCast.onclick = () => { if (castUltimate(u)) closeDrawer(); };
    drawerBody.querySelectorAll("[data-ult-ch]").forEach(btn => {
      btn.onclick = () => { u.ultChoice = btn.dataset.ultCh; playSfx("coin"); renderDrawer(); autoSaveRun(); };
    });
    const bSw = document.getElementById("btnSwitchUlt");
    if (bSw) bSw.onclick = () => { u.ultChoice = null; renderDrawer(); autoSaveRun(); };
    const bAu = document.getElementById("btnToggleAutoUlt");
    if (bAu) bAu.onclick = () => cycleAutoUltMode();
    drawerBody.querySelectorAll("[data-sk-lv]").forEach(btn => {
      btn.onclick = () => {
        u.skills[Number(btn.dataset.skLv)] = btn.dataset.skCh;
        recalcAllStats(); playSfx("build"); addRing(u.x, u.y, 70, "#7cf2c0", 4);
        updateHud(); renderDrawer(); autoSaveRun();
      };
    });
  }

  function renderDpsPanel() {
    drawerTitle.textContent = "📊 戰報 DPS";
    drawerSub.textContent = "點列表鎖定單位";
    const list = state.units.map(u => ({
      u, val: state.dpsScope === "wave" ? u.waveDmg : u.totalDmg,
      dps5: u.recentHits.reduce((s, x) => s + x.dmg, 0) / 5
    })).sort((a, b) => b.val - a.val);
    const sum = list.reduce((s, x) => s + x.val, 0) || 1;
    drawerBody.innerHTML = `
      <div class="dpsTabs">
        <button class="dpsTab ${state.dpsScope === "wave" ? "active" : ""}" data-sc="wave">本波</button>
        <button class="dpsTab ${state.dpsScope === "total" ? "active" : ""}" data-sc="total">整局</button>
      </div>
      ${list.length === 0 ? `<div style="text-align:center;padding:18px;color:#6a7064;font-size:12px">尚未部署單位</div>` : list.map((row, idx) => {
        const u = row.u;
        const name = u.isHero ? `👑${HEROES[u.kindId].name}` : SOLDIERS[u.kindId].tiers[u.tier - 1].name;
        const pct = Math.round((row.val / sum) * 100);
        return `
          <div class="dpsRow" data-uid="${u.id}">
            <img class="heroThumb" style="width:36px;height:36px" src="${ART.getPortrait(u.sprite, "hero", u.level)}" alt="">
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between">
                <b style="font-size:12px">${name} Lv.${u.level} ${idx === 0 && row.val > 0 ? '<span class="tagMvp">MVP</span>' : ""}</b>
                <span style="font-size:11px;font-weight:900;color:#8a5508">${Math.round(row.val)} (${pct}%)</span>
              </div>
              <div style="font-size:10px;color:#5d6558">DPS:${Math.round(row.dps5)} · 殺:${u.kills}</div>
              <div class="dpsBarTrack"><div class="dpsBarFill" style="width:${pct}%"></div></div>
            </div>
          </div>
        `;
      }).join("")}
    `;
    drawerBody.querySelectorAll(".dpsTab").forEach(btn => { btn.onclick = () => { state.dpsScope = btn.dataset.sc; renderDpsPanel(); }; });
    drawerBody.querySelectorAll(".dpsRow").forEach(el => { el.onclick = () => openUnitDrawer(Number(el.dataset.uid)); });
  }

  // =========================================================
  // 彈窗（排行榜 / 關卡 / 錦囊 / v4.0 完整說明書）
  // =========================================================
  function openLeaderboardModal(skipFetch) {
    if (CLOUD_LB_URL && !skipFetch) syncCloudLeaderboard(true);
    modalTitle.textContent = "🏆 武聖全球即時排行榜";
    const isEnd = state.lbTab === "endless";
    const list = leaderboard.filter(x => isEnd ? x.endless : !x.endless).slice(0, 15);
    modalBody.innerHTML = `
      <div class="dpsTabs">
        <button class="dpsTab ${!isEnd ? "active" : ""}" data-lbt="stage">🗺️ 通關榜</button>
        <button class="dpsTab ${isEnd ? "active" : ""}" data-lbt="endless">♾️ 無盡榜</button>
      </div>
      <div style="font-size:11px;color:#556051;font-weight:700;margin-bottom:7px;text-align:center">
        ${cloudLbLoading ? "⏳ 同步雲端中…" : "🌐 已連線雲端即時排行"}
      </div>
      ${list.length === 0 ? `<div style="text-align:center;padding:22px;font-size:12.5px;color:#666f60">尚無紀錄，搶下第一名！</div>` : list.map((row, idx) => `
        <div class="lbRow ${idx === 0 ? "top1" : idx === 1 ? "top2" : idx === 2 ? "top3" : ""}">
          <div class="lbRank">${idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : idx + 1}</div>
          <div style="min-width:0;flex:1">
            <div class="lbName">${row.nick}<span class="lbGrade">${row.grade}</span></div>
            <div class="lbSub">${row.stageName} · W${row.wave} · ${row.date}</div>
          </div>
          <div class="lbScore">${Number(row.score).toLocaleString()}</div>
        </div>
      `).join("")}
    `;
    modalBody.querySelectorAll("[data-lbt]").forEach(b => { b.onclick = () => { state.lbTab = b.dataset.lbt; openLeaderboardModal(true); }; });
    modalOverlay.classList.remove("hidden");
  }

  function openStageModal() {
    const sm = getStarsMap();
    const unlockedCnt = STAGES.filter(st => isStageUnlocked(st)).length;
    modalTitle.textContent = `🗺️ ${state.gameMode === "B" ? "模式B・三排割草" : "模式A・九曲突擊"}（${unlockedCnt}/${STAGES.length}）`;
    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;margin-bottom:8px;text-align:center">
        🚩 通關當關第 10 波，即解鎖下一關！雙模式各自紀錄星等進度
      </div>
      ${STAGES.map(st => {
        const unlocked = isStageUnlocked(st);
        const stars = sm[st.id] || 0;
        const prev = STAGES.find(s => s.index === st.index - 1);
        return `
          <div class="stageCard ${st.id === state.stageId && unlocked ? "current" : ""} ${!unlocked ? "locked" : ""}">
            <div class="stageCardTop">
              <div class="stageCardTitle">${st.name}</div>
              <div style="font-size:12.5px;font-weight:900">${unlocked ? ("⭐".repeat(stars) + "☆".repeat(3 - stars)) : "🔒 未解鎖"}</div>
            </div>
            <div class="stageFeat ${st.mechanicType === "snow" ? "ice" : ""}">${st.mechanicLabel}</div>
            ${unlocked
              ? `<button class="primaryBtn" style="min-height:36px" data-sid="${st.id}">⚔️ 出征挑戰</button>`
              : `<div class="stageLockNote">🔒 需先通關「${prev ? prev.shortName : "上一關"}」</div>`}
          </div>
        `;
      }).join("")}
    `;
    modalBody.querySelectorAll("[data-sid]").forEach(btn => {
      btn.onclick = () => {
        const st = DATA.getStage(btn.dataset.sid);
        if (!isStageUnlocked(st)) return;
        startStage(st.id); dismissTitleScreen();
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  function openRelicChoiceModal(clearedNum) {
    const pool = RELICS.filter(r => !state.relics.includes(r.id));
    if (!pool.length) return;
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    modalTitle.textContent = `🎴 第 ${clearedNum} 波通關・錦囊 3 選 1`;
    modalBody.innerHTML = `
      <div class="relicPickList">
        ${shuffled.map(r => `
          <button class="relicChoiceCard" data-rid="${r.id}">
            <div class="relicIco">${r.icon}</div>
            <div class="relicMeta"><b>${r.name}</b><span>${r.stat}</span></div>
          </button>
        `).join("")}
      </div>
    `;
    modalBody.querySelectorAll("[data-rid]").forEach(btn => {
      btn.onclick = () => {
        const r = RELICS.find(x => x.id === btn.dataset.rid);
        if (!r) return;
        state.relics.push(r.id);
        if (r.id === "r_rich") state.coins += 120;
        if (r.id === "r_meat") { const p = getLord(); p.meat = (p.meat || 0) + 35; saveLordsLocal(); }
        recalcAllStats(); playSfx("build");
        modalOverlay.classList.add("hidden");
        showToast(`🎴 獲得【${r.name}】`);
        updateHud(); autoSaveRun();
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  function openRelicBagModal() {
    modalTitle.textContent = `🎴 主公錦囊（${state.relics.length}）`;
    modalBody.innerHTML = state.relics.length === 0
      ? `<div style="text-align:center;padding:18px;font-size:12.5px;color:#686f62">破第 5 / 10 / 15 波領取！</div>`
      : `<div class="relicPickList">${state.relics.map(rid => {
          const r = RELICS.find(x => x.id === rid);
          return r ? `<div class="relicChoiceCard" style="cursor:default"><div class="relicIco">${r.icon}</div><div class="relicMeta"><b>${r.name}</b><span>${r.stat}</span></div></div>` : "";
        }).join("")}</div>`;
    modalOverlay.classList.remove("hidden");
  }

  function openCodexModal() {
    modalTitle.textContent = `📖 遊戲說明書（${APP_VERSION}）`;
    const tab = state.manualTab || "guide";
    const allEnemyKeys = Object.keys(ENEMIES);
    if (tab === "enemies" && ART.ensureSprites) ART.ensureSprites(allEnemyKeys.map(k => ENEMIES[k].sprite), false, 1);

    const tabsHtml = `
      <div class="manualTabs">
        <button class="manualTab ${tab === "guide" ? "active" : ""}" data-mtab="guide">📘 雙模式經濟</button>
        <button class="manualTab ${tab === "soldiers" ? "active" : ""}" data-mtab="soldiers">🛡️ 三排犬兵</button>
        <button class="manualTab ${tab === "heroes" ? "active" : ""}" data-mtab="heroes">👑 六大犬將</button>
        <button class="manualTab ${tab === "enemies" ? "active" : ""}" data-mtab="enemies">👾 13種妖獸</button>
      </div>
    `;
    let bodyHtml = "";
    if (tab === "guide") {
      bodyHtml = `
        <div class="manualSec">
          <h3>⚔️ 雙模式自由選擇</h3>
          <ul class="manualList">
            <li><b>🗺️ 模式 A・九曲突擊</b>：路線精簡為 10 波快節奏短道，擊殺經驗 <b>55% 全圖共享</b>，後排永不掉等；犬武將可點擊地圖任意位置自由奔跑移防。</li>
            <li><b>⚔️ 模式 B・三排陣地割草</b>：正面 4 條兵道敵海湧下，<b>前排盾牆實體阻擋敵軍</b>、中排長槍貫穿、後排弓雨覆蓋，犬武將衝入怪群開無雙清屏！</li>
          </ul>
        </div>
        <div class="manualSec">
          <h3>💰 雙幣制度（銅錢 vs. 鮮肉）</h3>
          <ul class="manualList">
            <li><b>💰 銅錢（純局內）</b>：打怪與利息獲得，用來部署普通犬兵、升至 3 階，以及軍威達標後迎請六大犬武將。</li>
            <li><b>🍖 鮮肉（永久保留）</b>：打怪、過波、斬王穩定累積進倉庫！可在主畫面 <b>🏕️ 養角營帳</b> 幫六大武將永久升等（Lv.1～30），或在戰鬥中點 <b>🔥 犒賞三軍（🍖20）</b> 讓全軍攻+35%、速+55%、怒氣×2 狂飆 10 秒！</li>
          </ul>
        </div>
        <div class="manualSec">
          <h3>🔥 衝陣無雙與主公雲端存檔</h3>
          <ul class="manualList">
            <li><b>衝入怪物群放無雙</b>：滿怒施放時，犬武將會拉出 5 層殘影直衝怪物最密集群（或飛撲頭目臉上）落地炸屏再帥氣躍回！</li>
            <li><b>主公名號自動存檔</b>：初次取名後全程自動存檔並同步雲端；點「🔄 切換主公」可新開完全乾淨的進度。</li>
          </ul>
        </div>
      `;
    } else if (tab === "soldiers") {
      bodyHtml = Object.values(SOLDIERS).map(s => `
        <div class="manualHeroCard">
          <div class="manualHeroTop">
            <img class="codexImg" src="${ART.getPortrait(s.sprite, "hero", 1)}" alt="${s.name}">
            <div class="manualHeroMeta">
              <h4>${s.name} <span style="font-size:11px;color:#9c6208">💰${s.cost}</span></h4>
              <div class="manualHeroSub">${s.role} · 吃 ${s.commanderNames} 統帥</div>
            </div>
          </div>
          <div class="manualHeroGrid">
            ${s.tiers.map(t => `<div><b>${"★".repeat(t.tier)} ${t.name}</b>${t.cost ? ` (💰${t.cost})` : ""}：${t.stat}</div>`).join("")}
          </div>
        </div>
      `).join("");
    } else if (tab === "heroes") {
      bodyHtml = Object.values(HEROES).map(h => `
        <div class="manualHeroCard">
          <div class="manualHeroTop">
            <img class="codexImg" src="${ART.getPortrait(h.id, "hero", 1)}" alt="${h.name}">
            <div class="manualHeroMeta">
              <h4>👑 ${h.fullName} <span style="font-size:11px;color:#9c6208">🎖️${h.reqValor} · 💰${h.cost}</span></h4>
              <div class="manualHeroSub">${h.cmdLabel}</div>
            </div>
          </div>
          <div class="manualHeroGrid">
            <div>📘 <b>天賦</b>：Lv.3 ${h.skills[3].A.name}/${h.skills[3].B.name} · Lv.6 ${h.skills[6].A.name}/${h.skills[6].B.name} · Lv.9 ${h.skills[9].A.name}/${h.skills[9].B.name}</div>
            <div>🔥 <b>衝陣無雙</b>：${h.ults.A.name}（${h.ults.A.stat}）／ ${h.ults.B.name}（${h.ults.B.stat}）</div>
          </div>
        </div>
      `).join("");
    } else {
      bodyHtml = `<div class="codexGrid">${allEnemyKeys.map(k => {
        const e = ENEMIES[k];
        return `
          <div class="codexCard">
            <img class="codexImg" src="${ART.getPortrait(e.sprite, "enemy")}" alt="${e.name}">
            <div class="codexTxt" style="flex:1;min-width:0">
              <h4>${e.name} <span style="font-size:10.5px;color:#8a5508">【${e.tag}】</span></h4>
              <div class="cTag">${e.counter}</div>
            </div>
          </div>
        `;
      }).join("")}</div>`;
    }
    modalBody.innerHTML = tabsHtml + bodyHtml;
    modalBody.scrollTop = 0;
    modalBody.querySelectorAll("[data-mtab]").forEach(btn => { btn.onclick = () => { state.manualTab = btn.dataset.mtab; openCodexModal(); }; });
    modalOverlay.classList.remove("hidden");
  }

  // =========================================================
  // 觸控平移、縮放、點選單位/石座/武將自由移動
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

  const bondPopover = document.getElementById("bondPopover");
  const menuPopover = document.getElementById("menuPopover");
  function closePopovers() {
    if (bondPopover) bondPopover.classList.add("hidden");
    if (menuPopover) menuPopover.classList.add("hidden");
  }

  function handleMapTap(sx, sy) {
    closePopovers();
    const w = screenToWorld(sx, sy);

    // 1. 正在移動模式？
    if (state.movingUnitId) {
      const u = state.units.find(x => x.id === state.movingUnitId);
      if (u && u.isHero) {
        // 武將可以點地圖上任何座標直接奔跑過去！
        commandHeroMove(u, w.x, w.y);
        return;
      } else if (u && !u.isHero) {
        const pads = getActivePads();
        let best = null, bd = Math.max(48, 30 / cam.scale);
        for (const p of pads) { const d = Math.hypot(w.x - p.x, w.y - p.y); if (d < bd) { bd = d; best = p; } }
        if (best) executeSoldierMove(u, best.id);
        else cancelMoveMode();
        return;
      }
    }

    // 2. 先判是否點到自由移動的犬武將
    const hitR = Math.max(46, 30 / cam.scale);
    let bestHero = null, bhD = hitR;
    for (const u of state.units) {
      if (!u.isHero) continue;
      const d = Math.hypot(w.x - u.x, w.y - (u.y - 24));
      if (d < bhD) { bhD = d; bestHero = u; }
    }
    if (bestHero) { openUnitDrawer(bestHero.id); return; }

    // 3. 再判是否點到石座／小兵
    const pads = getActivePads();
    let bestPad = null, bpD = hitR;
    for (const pad of pads) {
      const d = Math.hypot(w.x - pad.x, w.y - pad.y);
      if (d < bpD) { bpD = d; bestPad = pad; }
    }
    if (bestPad) openPadDrawer(bestPad.id);
    else closeDrawer();
  }

  // =========================================================
  // 按鈕事件綁定
  // =========================================================
  document.getElementById("btnCancelMove").onclick = cancelMoveMode;
  document.getElementById("btnRestartStage").onclick = () => { closePopovers(); startStage(state.stageId); };
  document.getElementById("btnCodex").onclick = () => { closePopovers(); openCodexModal(); };
  document.getElementById("btnCampInGame").onclick = () => { closePopovers(); openCampModal(); };
  document.getElementById("btnLeaderboard").onclick = () => { closePopovers(); openLeaderboardModal(); };
  document.getElementById("btnRelicBag").onclick = () => { closePopovers(); openRelicBagModal(); };
  document.getElementById("btnCloseModal").onclick = () => modalOverlay.classList.add("hidden");
  modalOverlay.onclick = (e) => { if (e.target === modalOverlay) modalOverlay.classList.add("hidden"); };

  document.getElementById("btnSpeed").onclick = (e) => {
    state.speed = state.speed === 1 ? 2 : state.speed === 2 ? 3 : 1;
    e.currentTarget.textContent = `${state.speed}x`;
    e.currentTarget.classList.toggle("on", state.speed > 1);
  };
  function toggleAutoWave() {
    state.autoWave = !state.autoWave;
    document.getElementById("btnAutoWave").classList.toggle("on", state.autoWave);
    const bm = document.getElementById("btnAutoWaveMenu");
    bm.textContent = state.autoWave ? "🔁 連續出波：開" : "🔁 連續出波：關";
    bm.classList.toggle("on", state.autoWave);
    if (state.autoWave && state.phase === "prep" && state.waveIdx > 0) state.autoWaveTimer = 0.6;
    showToast(state.autoWave ? "🔁 連續出波：開" : "⏸ 連續出波：關");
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
  };
  document.getElementById("btnPause").onclick = (e) => {
    state.paused = !state.paused;
    e.currentTarget.textContent = state.paused ? "▶ 繼續" : "⏸ 暫停";
    e.currentTarget.classList.toggle("on", state.paused);
  };
  document.getElementById("btnDps").onclick = () => {
    closePopovers();
    if (state.drawerMode === "dps") closeDrawer(); else openDpsDrawer();
  };
  document.getElementById("econPill").onclick = () => {
    const { gain, cap } = calcInterestPreview();
    showToast(`💰 利息 +${gain}（上限${cap}）`);
  };
  document.getElementById("valorPill").onclick = () => openSummonDrawer();
  document.getElementById("btnBondSummary").onclick = (e) => {
    e.stopPropagation();
    if (menuPopover) menuPopover.classList.add("hidden");
    if (bondPopover) bondPopover.classList.toggle("hidden");
  };

  function cycleAutoUltMode() {
    state.autoUltMode = state.autoUltMode === "boss" ? "auto" : (state.autoUltMode === "auto" ? "off" : "boss");
    const sb = document.getElementById("btnAutoUlt");
    sb.textContent = state.autoUltMode === "boss" ? "👑 僅王開大" : (state.autoUltMode === "auto" ? "⚡ 全自動大" : "✋ 手動開大");
    sb.classList.toggle("on", state.autoUltMode !== "off");
    showToast(sb.textContent);
    if (state.drawerMode === "unit") renderDrawer();
  }
  document.getElementById("btnAutoUlt").onclick = cycleAutoUltMode;
  document.getElementById("btnCutIn").onclick = (e) => {
    state.showCutIn = !state.showCutIn;
    if (!state.showCutIn) state.cutIn = null;
    e.currentTarget.textContent = state.showCutIn ? "🎬 吼招提示" : "🎬 提示：關";
    e.currentTarget.classList.toggle("on", state.showCutIn);
  };
  document.getElementById("btnSound").onclick = (e) => {
    state.soundEnabled = !state.soundEnabled;
    e.currentTarget.textContent = state.soundEnabled ? "🔊 音效開" : "🔇 靜音";
    e.currentTarget.classList.toggle("on", state.soundEnabled);
  };
  document.getElementById("btnFps").onclick = (e) => {
    state.fps30 = !state.fps30;
    e.currentTarget.textContent = state.fps30 ? "🔋 30FPS" : "🔋 60FPS";
    e.currentTarget.classList.toggle("on", state.fps30);
    resizeCanvas(false);
  };
  document.getElementById("btnCheckUpdate").onclick = () => {
    closePopovers(); autoSaveRun();
    showToast("🔄 檢查更新中…");
    setTimeout(() => { if (typeof window.TD_FORCE_UPDATE === "function") window.TD_FORCE_UPDATE(false); else location.reload(); }, 300);
  };
  document.getElementById("btnBackTitle").onclick = openTitleScreen;
  document.getElementById("btnUltAll").onclick = () => {
    const ready = state.units.filter(u => u.isHero && (u.rage || 0) >= 100 && !u.ultDash);
    if (!ready.length || !state.enemies.length) return;
    let cnt = 0;
    for (const h of ready) if (castUltimate(h)) cnt++;
    if (cnt > 1) showToast(`🔥 ${cnt}將齊衝無雙！`);
  };

  // 主畫面按鈕
  document.getElementById("btnModeA").onclick = () => switchGameMode("A");
  document.getElementById("btnModeB").onclick = () => switchGameMode("B");
  document.getElementById("btnTitlePlay").onclick = () => { dismissTitleScreen(); };
  document.getElementById("btnTitleCamp").onclick = () => { unlockAudio(); openCampModal(); };
  document.getElementById("btnTitleStages").onclick = () => { unlockAudio(); openStageModal(); };
  document.getElementById("btnTitleLb").onclick = () => { unlockAudio(); openLeaderboardModal(); };
  document.getElementById("btnTitleCodex").onclick = () => { unlockAudio(); openCodexModal(); };
  document.getElementById("btnTitleLord").onclick = () => { unlockAudio(); openLordModal(false); };
  document.getElementById("btnTitleSwitchLord").onclick = () => { unlockAudio(); openLordModal(false); };

  document.getElementById("btnZoomCycle").onclick = () => {
    const next = cam.zoom < 1.25 ? 1.45 : cam.zoom < 1.75 ? 1.9 : 1.0;
    if (next === 1.0) resizeCanvas(true); else zoomAtScreenPoint(cam.viewW / 2, cam.viewH / 2, next);
  };
  document.getElementById("btnCamReset").onclick = () => { closePopovers(); resizeCanvas(true); };

  document.getElementById("btnMorale").onclick = triggerMorale;
  document.getElementById("btnSummonHero").onclick = () => {
    if (state.drawerMode === "summon") closeDrawer(); else openSummonDrawer();
  };
  document.getElementById("btnNextWave").onclick = () => {
    if (state.phase === "prep") launchWave(false);
    else if (calcEarlyBonus() > 0) launchWave(true);
  };
  document.getElementById("btnCloseDrawer").onclick = () => closeDrawer();
  document.getElementById("drawerHandle").onclick = () => closeDrawer();

  function cycleUnit(dir) {
    if (!state.units.length) return;
    const idx = state.units.findIndex(u => u.id === state.selectedUnitId);
    const nxt = idx === -1 ? 0 : (idx + dir + state.units.length) % state.units.length;
    openUnitDrawer(state.units[nxt].id);
  }
  document.getElementById("btnPrevPad").onclick = () => cycleUnit(-1);
  document.getElementById("btnNextPad").onclick = () => cycleUnit(1);

  window.addEventListener("keydown", (e) => {
    if (e.key === "q" || e.key === "Q") cycleUnit(-1);
    if (e.key === "e" || e.key === "E") cycleUnit(1);
    if (e.key === "Escape") { cancelMoveMode(); closePopovers(); closeDrawer(); modalOverlay.classList.add("hidden"); }
  });

  let resizeTimer = null;
  function scheduleResize() { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => resizeCanvas(cam.zoom <= 1.02), 80); }
  window.addEventListener("resize", scheduleResize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleResize);
  document.addEventListener("visibilitychange", () => { if (document.hidden) autoSaveRun(); });

  let artRedrawTimer = null;
  function onArtLoaded() {
    clearTimeout(artRedrawTimer);
    artRedrawTimer = setTimeout(() => { if (state.drawerMode !== "none") renderDrawer(); }, 60);
  }

  // 啟動初始化
  const firstTime = !activeLordName || activeLordName === "無名主公" || !lordsDB[activeLordName];
  getLord();
  loadActiveModeRun();
  updateTitleScreenUI();
  ART.preloadStageCore(state.stage, onArtLoaded, null, state.waveIdx);
  if (firstTime) openLordModal(true);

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
      else if (state.drawerMode === "overview" && Math.floor(state.time * 5) % 4 === 0) renderOverviewPanel();
      else if (state.drawerMode === "unit" && state.selectedUnitId) {
        const u = state.units.find(x => x.id === state.selectedUnitId);
        if (u && u.isHero) {
          const rVal = Math.min(100, Math.round(u.rage || 0));
          const fill = drawerBody.querySelector(".ultBarFill");
          const btn = document.getElementById("btnCastUlt");
          if (fill) { fill.style.width = rVal + "%"; fill.classList.toggle("ready", rVal >= 100); }
          if (btn) { btn.disabled = rVal < 100 || !!u.ultDash; btn.textContent = rVal >= 100 ? "🔥 衝陣釋放!" : rVal + "%"; }
        }
      }
    }
  }

  ART.render(ctx, state, cam, cam.viewW, cam.viewH);
  requestAnimationFrame(frame);
})();
