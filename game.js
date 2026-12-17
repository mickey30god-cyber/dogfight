/* =========================================================
   犬關羽：墨影塔防 v3.7 — 極簡清晰介面 × RO 怪物掉卡雙卡槽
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
  const { MAP_W, MAP_H, ECON, EXP_TABLE, WEAPON_TIERS, RELICS, CARDS, HEROES, ENEMIES, STAGES, makeEndlessWave } = DATA;

  const APP_VERSION = window.TD_APP_VERSION || "v3.7";
  const SAVE_KEY = "dogGuanyu_run_v32";
  const CAMP_KEY = "dogGuanyu_campaign_v32";
  const LB_KEY = "dogGuanyu_lb_v30";
  const NICK_KEY = "dogGuanyu_nick_v30";
  // 填入你的 Google Apps Script 網頁應用程式網址，即刻開啟跨人即時雲端排行榜！
  const CLOUD_LB_URL = "https://script.google.com/macros/s/AKfycbykMWWNVxH34YAAXMQRb_uc3TcvCT-2ufSDWRxqJ2MEsYakLtleC8Yi9YGVfIrQPxTi/exec";

  let leaderboard = [];
  let cloudLbLoading = false;
  let cloudLbReady = false;

  async function syncCloudLeaderboard(forceRender) {
    if (!CLOUD_LB_URL) return;
    cloudLbLoading = true;
    try {
      const res = await fetch(CLOUD_LB_URL + "?t=" + Date.now(), { method: "GET" });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          leaderboard = data.sort((a, b) => Number(b.score) - Number(a.score)).slice(0, 60);
          cloudLbReady = true;
          saveLeaderboard();
        }
      }
    } catch (e) {}
    cloudLbLoading = false;
    if (forceRender && !modalOverlay.classList.contains("hidden") && modalTitle.textContent.includes("排行榜")) {
      openLeaderboardModal(true);
    }
  }
  try {
    const rawLb = localStorage.getItem(LB_KEY);
    if (rawLb) leaderboard = JSON.parse(rawLb);
    if (!Array.isArray(leaderboard)) leaderboard = [];
  } catch (e) { leaderboard = []; }
  function saveLeaderboard() {
    try { localStorage.setItem(LB_KEY, JSON.stringify(leaderboard.slice(0, 60))); } catch (e) {}
  }
  function getSavedNick() {
    try { return localStorage.getItem(NICK_KEY) || ""; } catch (e) { return ""; }
  }
  function setSavedNick(n) {
    try { localStorage.setItem(NICK_KEY, n); } catch (e) {}
  }
  function calcGrade(score, win, endlessWave) {
    if (endlessWave >= 25 || score >= 35000) return "S+";
    if (win && score >= 16000) return "S";
    if (win || score >= 9000) return "A";
    if (score >= 4500) return "B";
    return "C";
  }
  // 預留 v3.2 雲端排行榜掛鉤（未來填入 Firebase/Supabase 即自動跨人同步）
  function submitLeaderboardEntry(nick, finalScore, win) {
    const cleanNick = (nick || "").trim().slice(0, 12) || "無名主公";
    setSavedNick(cleanNick);
    const waveReached = win && !state.endlessMode ? state.stage.waves.length : (state.waveIdx + 1);
    const entry = {
      id: Date.now() + "_" + Math.floor(Math.random() * 999),
      nick: cleanNick,
      stageId: state.stageId,
      stageName: state.stage.shortName,
      score: Math.round(finalScore),
      wave: waveReached,
      endless: !!state.endlessMode,
      heroes: state.towers.length,
      grade: calcGrade(finalScore, win, state.endlessMode ? waveReached : 0),
      date: new Date().toISOString().slice(0, 10)
    };
    leaderboard.push(entry);
    leaderboard.sort((a, b) => b.score - a.score);
    saveLeaderboard();
    if (CLOUD_LB_URL) {
      fetch(CLOUD_LB_URL, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(entry)
      }).then(() => setTimeout(() => syncCloudLeaderboard(false), 1200)).catch(() => {});
    }
    return entry;
  }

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
      } else if (type === "card") {
        // RO 掉卡清脆雙和弦！
        osc.type = "sine";
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.setValueAtTime(1174, now + 0.07);
        osc.frequency.setValueAtTime(1568, now + 0.14);
        gain.gain.setValueAtTime(0.09, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
        osc.start(now); osc.stop(now + 0.31);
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

  // v3.7 嚴格通關解鎖制：過一關才解鎖下一關（已留有舊星等紀錄則相容保留）
  function isStageUnlocked(st) {
    if (!st) return false;
    if (st.index <= 1) return true;
    if ((campaign.stars[st.id] || 0) >= 1) return true;
    const prev = STAGES.find(s => s.index === st.index - 1);
    return !!(prev && (campaign.stars[prev.id] || 0) >= 1);
  }

  let bossAlertTimer = null;
  function showBossAlert(bossName) {
    const el = document.getElementById("bossAlert");
    if (!el) return;
    el.textContent = `⚠️ 頭目降臨：${bossName}！`;
    el.classList.remove("hidden");
    clearTimeout(bossAlertTimer);
    bossAlertTimer = setTimeout(() => el.classList.add("hidden"), 2400);
  }

  const state = {
    stageId: "bamboo_zig",
    stage: DATA.getStage("bamboo_zig"),
    gold: ECON.startGold,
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
    shakeEnabled: false,
    fps30: false,
    time: 0,
    shakeTime: 0,
    shakePower: 0,
    snackCd: 0,
    snackTimer: 0,
    selectedPadId: null,
    previewHeroId: "guanyu",
    movingTowerId: null,
    pickingSlotIdx: null, // 正在挑選卡片的槽位 (0 或 1)
    autoUltMode: "boss", // "auto" | "boss" | "off" (預設僅對王自動開大，留怒氣打王超爽！)
    showCutIn: true,
    autoWave: false,
    autoWaveTimer: 0,
    relics: [],           // 已獲得的主公錦囊 ID
    endlessMode: false,
    teamAtkBuffTimer: 0,  // 劉備奧義全軍攻擊強化倒數
    cardBag: [],          // 背包中尚未裝備的卡片 ID 陣列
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
    score: 0,
    scoreSubmitted: false,
    lbTab: "stage",
    manualTab: "guide",
    lastHudGold: -1,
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

  function resizeCanvas(resetView) {
    const dpr = Math.min(window.devicePixelRatio || 1, state.fps30 ? 1.5 : 2);
    const rect = document.getElementById("stageWrap").getBoundingClientRect();
    cam.viewW = Math.max(240, rect.width || window.innerWidth);
    cam.viewH = Math.max(300, rect.height || window.innerHeight);
    canvas.width = Math.round(cam.viewW * dpr);
    canvas.height = Math.round(cam.viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 單排極簡頂欄只需 38px，9:16 戰場直接滿版貼齊！
    const topSafe = 38;
    const botSafe = 52;
    const availH = Math.max(220, cam.viewH - topSafe - botSafe);
    const fitW = cam.viewW / MAP_W;
    const fitH = availH / MAP_H;
    // 在 9:16 直立機與 Z Fold 展開左半邊都剛好無黑邊滿版！
    cam.baseScale = Math.min(fitW, fitH);
    // 若在寬螢幕按了「滿版」模式，自動以寬度微放大方便上下捲動貼臉看大軍
    if (document.body.classList.contains("fullStage") && cam.viewW >= 700) {
      cam.baseScale = Math.min(fitW * 0.98, fitH * 1.45);
    }
    cam.scale = cam.baseScale * cam.zoom;

    if (resetView) {
      cam.zoom = 1.0; cam.scale = cam.baseScale;
      cam.x = (cam.viewW - MAP_W * cam.scale) / 2;
      cam.y = MAP_H * cam.scale <= availH
        ? topSafe + (availH - MAP_H * cam.scale) / 2
        : topSafe;
    }
    clampCam(); updateZoomBtn();
    // 寬螢幕常駐軍帳：切進寬螢幕且目前沒開抽屜時自動顯示總覽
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

  function showToast(msg, cls) {
    const box = document.getElementById("toastBox");
    if (!box) return;
    const el = document.createElement("div");
    el.className = "toastItem" + (cls ? " " + cls : "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => el.remove(), 2400);
  }

  function unlockAudio() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
    } catch (e) {}
  }

  function updateTitleScreenUI() {
    const totalStars = STAGES.reduce((s, st) => s + (campaign.stars[st.id] || 0), 0);
    const unlockedCnt = STAGES.filter(st => isStageUnlocked(st)).length;
    const starEl = document.getElementById("titleStarBadge");
    if (starEl) {
      const endTxt = campaign.bestEndless ? ` · ♾️W${campaign.bestEndless}` : "";
      starEl.textContent = `⭐ ${totalStars}/${STAGES.length * 3}${endTxt}`;
    }
    const hasProgress = state.towers.length > 0 || state.waveIdx > 0;
    const playMain = document.getElementById("titlePlayMain");
    const playSub = document.getElementById("titlePlaySub");
    const stagesBtn = document.getElementById("btnTitleStages");
    if (hasProgress) {
      if (playMain) playMain.textContent = "⚔️ 繼續征戰";
      if (playSub) playSub.textContent = `${state.stage.shortName}・第 ${state.waveIdx + 1} 波（已派 ${state.towers.length} 將）`;
      if (stagesBtn) stagesBtn.textContent = `🗺️ 關卡進度（已解鎖 ${unlockedCnt}/${STAGES.length} 關）`;
    } else {
      if (playMain) playMain.textContent = "⚔️ 開始征戰";
      if (playSub) playSub.textContent = `${state.stage.name}`;
      if (stagesBtn) stagesBtn.textContent = `🗺️ 選擇關卡（已解鎖 ${unlockedCnt}/${STAGES.length} 關）`;
    }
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
    autoSave();
    state.inTitle = true;
    updateTitleScreenUI();
    if (titleScreen) titleScreen.classList.remove("hidden");
  }

  // =========================================================
  // 移動／調度角色
  // =========================================================
  function enterMoveMode(towerId) {
    const t = state.towers.find(x => x.id === towerId);
    if (!t) return;
    state.movingTowerId = t.id;
    closeDrawer(true);
    const fee = state.phase === "prep" ? "免費" : `🍖${ECON.moveCostBattle}`;
    moveBannerText.textContent = `🔄 移防【${HEROES[t.heroId].name}】(${fee})：點目標石座`;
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
    const moveFee = (isBattle && !hasRelic("r_swiftmv")) ? ECON.moveCostBattle : 0;
    if (moveFee > 0 && state.gold < moveFee) {
      showToast(`肉乾不足（需 🍖${moveFee}）`);
      cancelMoveMode(); return;
    }

    const oldPad = state.stage.pads[mover.padId];
    const newPad = state.stage.pads[targetPadId];
    if (!newPad) { cancelMoveMode(); return; }
    if (moveFee > 0) state.gold -= moveFee;
    if (hasRelic("r_swiftmv")) mover.moveBoostTimer = 5.0;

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
      ? `⇄ ${HEROES[mover.heroId].name} ⇄ ${HEROES[other.heroId].name}`
      : `🔄 ${HEROES[mover.heroId].name} → #${newPad.id + 1}石座`
    );
  }

  // =========================================================
  // 關卡初始化與快照／存檔（含卡片背包）
  // =========================================================
  function startStage(stageId, silent) {
    const st = DATA.getStage(stageId);
    state.stageId = st.id; state.stage = st;
    state.gold = st.startGold || ECON.startGold;
    state.hp = ECON.startHp; state.maxHp = ECON.startHp;
    state.waveIdx = 0; state.phase = "prep";
    state.streak = 0; state.leakedThisWave = false;
    state.paused = false; state.snackCd = 0; state.snackTimer = 0;
    state.selectedPadId = null; state.movingTowerId = null; state.pickingSlotIdx = null;
    state.cardBag = [];
    state.relics = [];
    state.endlessMode = false;
    state.teamAtkBuffTimer = 0;
    state.autoWaveTimer = 0;
    moveBanner.classList.add("hidden");
    state.towers = []; state.enemies = []; state.projectiles = [];
    state.beams = []; state.skillFx = []; state.cutIn = null; state.particles = [];
    state.floatTexts = []; state.spawnQueue = [];
    state.waveSnapshot = null; state.totalKills = 0; state.score = 0; state.scoreSubmitted = false;

    closeDrawer();
    endOverlay.classList.add("hidden");
    modalOverlay.classList.add("hidden");
    recalcBondsAndStats();
    resizeCanvas(true);
    updateHud();
    autoSave();
    if (ART.ensureStageMap) ART.ensureStageMap(state.stage);
    if (ART.ensureWaveEnemies) ART.ensureWaveEnemies(state.stage, 0);
    if (!silent) showToast(`🚩 ${st.name}`);
  }

  function makeSerializableState() {
    return {
      v: 32,
      stageId: state.stageId,
      gold: Math.floor(state.gold),
      hp: state.hp,
      waveIdx: state.waveIdx,
      streak: state.streak,
      totalKills: state.totalKills,
      score: Math.round(state.score || 0),
      cardBag: [...state.cardBag],
      relics: [...state.relics],
      endlessMode: !!state.endlessMode,
      towers: state.towers.map(t => ({
        padId: t.padId, heroId: t.heroId, level: t.level, weaponTier: t.weaponTier || 0, skills: { ...t.skills }, ultChoice: t.ultChoice || null,
        cards: [...t.cards], rage: Math.round(t.rage || 0),
        exp: Math.round(t.exp || 0), spent: t.spent, fought: t.fought, totalDmg: Math.round(t.totalDmg), kills: t.kills
      }))
    };
  }

  function applySerializableState(obj) {
    if (!obj || !obj.stageId) return false;
    const st = DATA.getStage(obj.stageId);
    state.stageId = st.id; state.stage = st;
    state.gold = Number(obj.gold) || st.startGold;
    state.hp = Number(obj.hp) || ECON.startHp;
    state.waveIdx = Math.max(0, Number(obj.waveIdx) || 0);
    state.streak = Number(obj.streak) || 0;
    state.totalKills = Number(obj.totalKills) || 0;
    state.score = Number(obj.score) || 0;
    state.scoreSubmitted = false;
    state.cardBag = Array.isArray(obj.cardBag) ? obj.cardBag.filter(c => CARDS[c]) : [];
    state.relics = Array.isArray(obj.relics) ? obj.relics.filter(rid => RELICS.some(r => r.id === rid)) : [];
    state.endlessMode = !!obj.endlessMode;
    state.teamAtkBuffTimer = 0;
    state.autoWaveTimer = 0;
    state.phase = "prep"; state.leakedThisWave = false;
    state.movingTowerId = null; state.pickingSlotIdx = null;
    moveBanner.classList.add("hidden");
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
    if (ART.ensureStageMap) ART.ensureStageMap(state.stage);
    if (ART.ensureWaveEnemies) ART.ensureWaveEnemies(state.stage, state.waveIdx);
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
    return "DG32-" + btoa(unescape(encodeURIComponent(JSON.stringify(snap))));
  }

  function importSaveCode(code) {
    try {
      const clean = code.trim().replace(/^DG(?:1[6-9]|2[0-9]|3[0-2])-/, "");
      const obj = JSON.parse(decodeURIComponent(escape(atob(clean))));
      if (applySerializableState(obj)) {
        autoSave(); showToast("💾 存檔讀取成功！"); return true;
      }
    } catch (e) {}
    showToast("❌ 序號無效");
    return false;
  }

  function retryCurrentWave() {
    if (!state.waveSnapshot) { showToast("尚無本波快照"); return; }
    applySerializableState(state.waveSnapshot);
    showToast(`⏪ 已回溯第 ${state.waveIdx + 1} 波`);
  }

  // =========================================================
  // 犬將建置、RO 卡片雙槽插拔、符文與輔助計算
  // =========================================================
  function createTowerInstance(pad, heroId, restore) {
    const h = HEROES[heroId];
    const restoredCards = restore && Array.isArray(restore.cards)
      ? [restore.cards[0] && CARDS[restore.cards[0]] ? restore.cards[0] : null,
         restore.cards[1] && CARDS[restore.cards[1]] ? restore.cards[1] : null]
      : [null, null];
    return {
      id: state.nextEntityId++,
      padId: pad.id, x: pad.x, y: pad.y, heroId,
      level: restore ? restore.level : 1,
      exp: restore ? (restore.exp || 0) : 0,
      weaponTier: restore ? (restore.weaponTier || 0) : 0,
      skills: restore && restore.skills ? { ...restore.skills } : { 3: null, 6: null, 9: null },
      ultChoice: restore ? (restore.ultChoice || null) : null,
      hasPendingSkill: false,
      rage: restore ? (restore.rage || 0) : 0,
      ultFrenzyTimer: 0,
      moveBoostTimer: 0,
      cards: restoredCards,
      spent: restore ? restore.spent : h.cost,
      fought: restore ? !!restore.fought : false,
      cd: 0, atkCount: 0, atkAnim: 0, facing: 1,
      waveDmg: 0, totalDmg: restore ? (restore.totalDmg || 0) : 0,
      kills: restore ? (restore.kills || 0) : 0,
      recentHits: [], frenzyTimer: 0,
      rampTargetId: null, rampStacks: 0,
      buffs: [],
      effDmg: h.dmg, effRate: h.rate, effRange: h.range, effAuraRange: h.range,
      effCrit: h.crit, effCritMult: 1.9, effArmorBreak: h.armorBreak || 0, effMagBreak: h.magBreak || 0,
      cardArmorPen: 0, cardSlow: 0, cardAntiHeal: 0,
      canSeeStealth: !!h.trueSight, adjTaoyuan: false, adjLubuExec: h.executePct || 0,
      shieldBonusMult: 1.0, chokeMult: 1.0
    };
  }

  function hasSkill(t, lv, choice) {
    return !!(t && t.skills && t.skills[lv] === choice);
  }
  function getNextPendingSkillLv(t) {
    for (const lv of [3, 6, 9]) {
      if (t.level >= lv && (!t.skills || !t.skills[lv])) return lv;
    }
    return null;
  }
  function hasRelic(id) {
    return state.relics.includes(id);
  }
  function getWeaponCost(wt) {
    return hasRelic("r_smith") ? Math.round(wt.cost * 0.75) : wt.cost;
  }
  function getWaveDef(idx) {
    return idx < state.stage.waves.length ? state.stage.waves[idx] : makeEndlessWave(idx);
  }

  // v3.5 控場抗性與免控保護（封殺全張飛永控王，頭目暈眩減半＋解暈後 4 秒免控霸體）
  function applyStun(e, dur) {
    if (!e || e.dead || e.stunImmune > 0) return;
    const isBoss = !!ENEMIES[e.type].boss;
    const effDur = dur * (isBoss ? 0.45 : 1.0);
    if (effDur > e.stunTimer) {
      e.stunTimer = effDur;
      e.pendingImmune = isBoss ? 4.0 : 2.2;
    }
  }

  // v3.5 六大犬將專屬【無雙必殺】釋放引擎
  function castUltimate(t) {
    if (!t || (t.rage || 0) < 100 || state.phase === "over") return false;
    const h = HEROES[t.heroId];
    const ch = t.ultChoice || "A";
    const uInfo = (h.ults && h.ults[ch]) ? h.ults[ch] : h.ult;
    t.rage = Math.min(80, t.cardUltRefund || 0);
    t.atkAnim = 1.0;
    playSfx("combo");
    addRing(t.x, t.y - 20, 110, "#ffe46b", 5);
    addFloatText(t.x, t.y - 122, `⚡ ${uInfo.name}!`, "#ffe66d", 17, true);
    if (state.showCutIn) state.cutIn = { heroId: t.heroId, name: uInfo.name, sub: h.fullName, color: h.color, life: 0.92, maxLife: 0.92 };

    const alive = state.enemies.filter(e => !e.dead && e.spawnInvuln <= 0);
    const pickBossOrStrong = () => {
      if (!alive.length) return null;
      const bosses = alive.filter(e => ENEMIES[e.type].boss);
      const pool = bosses.length ? bosses : alive;
      return [...pool].sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield))[0];
    };

    if (t.heroId === "guanyu") {
      if (ch === "B") {
        // 單騎武聖斬：鎖王重劈 900% 真傷 + 碎盾 + 暈 1.8 秒
        const boss = pickBossOrStrong();
        if (boss) {
          state.skillFx.push({ kind: "crescent", x: boss.x, y: boss.y - 20, angle: 0, radius: 120, dragon: true, life: 0.42, maxLife: 0.42 });
          applyStun(boss, 1.8);
          boss.armorBrokenTimer = Math.max(boss.armorBrokenTimer, 8.0);
          boss.armorBreakVal = Math.max(boss.armorBreakVal, 0.75);
          boss.magBrokenTimer = Math.max(boss.magBrokenTimer, 8.0);
          boss.magBreakVal = Math.max(boss.magBreakVal, 0.45);
          damageEnemy(boss, t.effDmg * 10.0, "true", t, true, { shredShield: true });
        }
      } else {
        const rad = 360;
        addRing(t.x, t.y, rad, "#4dffaa", 6);
        state.skillFx.push({ kind: "crescent", x: t.x, y: t.y - 20, angle: t.facing > 0 ? 0 : Math.PI, radius: 190, dragon: true, life: 0.45, maxLife: 0.45 });
        let ultHit = 0;
        for (const e of alive) {
          if (ultHit >= 14) break;
          if (Math.hypot(e.x - t.x, e.y - t.y) <= rad) {
            ultHit++;
            e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 6.0);
            e.armorBreakVal = Math.max(e.armorBreakVal, 0.70);
            e.magBrokenTimer = Math.max(e.magBrokenTimer, 6.0);
            e.magBreakVal = Math.max(e.magBreakVal, 0.40);
            damageEnemy(e, t.effDmg * 4.2, "true", t, true, { silent: true, shredShield: true });
          }
        }
      }
    } else if (t.heroId === "zhaoyun") {
      if (ch === "B") {
        // 龍膽破王槍：鎖王連刺 5 槍共 820% 傷 + 超強碎盾
        const boss = pickBossOrStrong();
        if (boss) {
          for (let i = 0; i < 5; i++) {
            const ang = Math.atan2(boss.y - t.y, boss.x - t.x) + (i - 2) * 0.08;
            state.skillFx.push({ kind: "spearThrust", x: t.x, y: t.y - 44, angle: ang, len: Math.hypot(boss.x - t.x, boss.y - t.y) + 40, life: 0.25, maxLife: 0.25 });
            damageEnemy(boss, t.effDmg * 1.80, "phys", t, i === 0, { silent: i > 0, shredShield: true });
          }
        }
      } else {
        t.ultFrenzyTimer = 5.5;
        addRing(t.x, t.y, 180, "#66ccff", 5);
        for (const e of alive.slice(0, 8)) {
          const ang = Math.atan2(e.y - t.y, e.x - t.x);
          state.skillFx.push({ kind: "spearThrust", x: t.x, y: t.y - 44, angle: ang, len: Math.hypot(e.x - t.x, e.y - t.y) + 30, life: 0.24, maxLife: 0.24 });
          damageEnemy(e, t.effDmg * 2.4, "phys", t, true, { silent: true, shredShield: true });
        }
      }
    } else if (t.heroId === "zhangfei") {
      if (ch === "B") {
        // 萬夫裂地吼：重鎚王 720% 真傷 + 暈 3 秒 + 100% 封療 8 秒
        const boss = pickBossOrStrong();
        if (boss) {
          state.skillFx.push({ kind: "groundSlam", x: boss.x, y: boss.y, radius: 165, seed: 2.1, life: 0.45, maxLife: 0.45 });
          applyStun(boss, 2.6);
          boss.antiHealTimer = Math.max(boss.antiHealTimer, 8.0);
          boss.antiHealPct = 1.0;
          damageEnemy(boss, t.effDmg * 6.5, "true", t, true, { shredShield: true });
        }
      } else {
        addRing(t.x, t.y, 340, "#ff7844", 6);
        state.skillFx.push({ kind: "groundSlam", x: t.x, y: t.y, radius: 260, seed: 1.2, life: 0.48, maxLife: 0.48 });
        for (const e of alive) {
          if (Math.hypot(e.x - t.x, e.y - t.y) <= 340) {
            applyStun(e, 1.8);
            e.antiHealTimer = Math.max(e.antiHealTimer, 6.0);
            e.antiHealPct = 1.0;
            if (e.stealth) { e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 5.0); }
            damageEnemy(e, t.effDmg * 2.0, "phys", t, false, { silent: true });
          }
        }
      }
    } else if (t.heroId === "zhuge") {
      if (ch === "B") {
        // 八陣天牢雷：鎖王連轟 5 道天雷共 780% 傷 + 易傷 +50% 6 秒
        const boss = pickBossOrStrong();
        if (boss) {
          boss.vulnTimer = Math.max(boss.vulnTimer, 6.0);
          boss.vulnMult = Math.max(boss.vulnMult, 1.50);
          boss.shockTimer = Math.max(boss.shockTimer, 6.0);
          boss.shockSource = t;
          for (let i = 0; i < 5; i++) {
            state.beams.push({ x1: boss.x + (i - 2) * 18, y1: boss.y - 240, x2: boss.x, y2: boss.y - 24, color: "#7ce8ff", width: 6.5, jagged: true, life: 0.34, maxLife: 0.34 });
            damageEnemy(boss, t.effDmg * 1.65, "lightning", t, i === 0, { silent: i > 0 });
          }
        }
      } else if (alive.length > 0) {
        for (let i = 0; i < 10; i++) {
          const e = alive[i % alive.length];
          if (e.dead) continue;
          state.beams.push({ x1: e.x + (Math.random() - 0.5) * 40, y1: e.y - 230, x2: e.x, y2: e.y - 24, color: "#7ce8ff", width: 5.5, jagged: true, life: 0.30, maxLife: 0.30 });
          e.slowTimer = Math.max(e.slowTimer, 4.0);
          e.slowFactor = Math.max(e.slowFactor, 0.45);
          e.shockTimer = Math.max(e.shockTimer, 5.0);
          e.shockSource = t;
          damageEnemy(e, t.effDmg * 2.3, "lightning", t, false, { silent: true });
        }
      }
    } else if (t.heroId === "lubu") {
      if (ch === "B") {
        // 鬼神滅世戟：大範圍 6 道猩紅真傷戟
        const targets = alive.slice(0, 10);
        for (let i = 0; i < Math.min(6, targets.length); i++) {
          const tgt = targets[i];
          state.beams.push({ x1: tgt.x, y1: tgt.y - 240, x2: tgt.x, y2: tgt.y - 20, color: "#ff2a4b", width: 6.5, jagged: false, life: 0.30, maxLife: 0.30 });
          state.skillFx.push({ kind: "halberdCross", x: tgt.x, y: tgt.y - 28, radius: 75, life: 0.36, maxLife: 0.36 });
          damageEnemy(tgt, t.effDmg * 3.4, "true", t, true, { silent: i > 0, shredShield: true });
        }
      } else {
        const sorted = [...alive].sort((a, b) => (b.hp + b.shield) - (a.hp + a.shield));
        for (let i = 0; i < 3 && sorted.length > 0; i++) {
          const tgt = sorted[0].dead ? sorted.find(x => !x.dead) : sorted[0];
          if (!tgt) break;
          state.beams.push({ x1: tgt.x + (i - 1) * 18, y1: tgt.y - 250, x2: tgt.x, y2: tgt.y - 20, color: "#ff2a4b", width: 8, jagged: false, life: 0.32, maxLife: 0.32 });
          state.skillFx.push({ kind: "halberdCross", x: tgt.x, y: tgt.y - 28, radius: 85, life: 0.40, maxLife: 0.40 });
          damageEnemy(tgt, t.effDmg * 3.1, "true", t, true, { silent: i > 0, shredShield: true });
        }
      }
    } else if (t.heroId === "liubei") {
      if (ch === "B") {
        // 漢帝討逆令：全軍攻+45% & 速+25%(7秒)・鄰位補50%怒
        state.teamAtkBuffTimer = Math.max(state.teamAtkBuffTimer, 7.0);
        addFloatText(t.x, t.y - 80, "全軍討逆狂熱!", "#ffe46b", 15, true);
        state.skillFx.push({ kind: "benevolenceWave", x: t.x, y: t.y, radius: 360, life: 0.65, maxLife: 0.65 });
        for (const ally of state.towers) {
          if (ally.id !== t.id) {
            ally.moveBoostTimer = Math.max(ally.moveBoostTimer || 0, 7.0);
            if (Math.hypot(ally.x - t.x, ally.y - t.y) <= t.effAuraRange + 80) {
              ally.rage = Math.min(100, (ally.rage || 0) + 20);
            }
          }
        }
      } else {
        state.gold += 45;
        state.teamAtkBuffTimer = Math.max(state.teamAtkBuffTimer, 6.0);
        addFloatText(t.x, t.y - 80, "+🍖45 全軍振奮!", "#ffe46b", 15, true);
        state.skillFx.push({ kind: "benevolenceWave", x: t.x, y: t.y, radius: 320, life: 0.65, maxLife: 0.65 });
        for (const ally of state.towers) {
          if (ally.id !== t.id && Math.hypot(ally.x - t.x, ally.y - t.y) <= t.effAuraRange + 60) {
            ally.rage = Math.min(100, (ally.rage || 0) + 30);
          }
        }
      }
    }

    updateHud();
    if (state.drawerMode === "pad" && state.selectedPadId === t.padId) renderDrawer();
    return true;
  }

  function equipCardToTower(tower, slotIdx, cardId) {
    const bagIdx = state.cardBag.indexOf(cardId);
    if (bagIdx === -1) return;
    // 若該槽原本有卡，先退回背包
    if (tower.cards[slotIdx]) state.cardBag.push(tower.cards[slotIdx]);
    state.cardBag.splice(bagIdx, 1);
    tower.cards[slotIdx] = cardId;
    state.pickingSlotIdx = null;
    recalcBondsAndStats();
    playSfx("card");
    addRing(tower.x, tower.y, 64, "#d69bff", 4);
    updateHud();
    renderDrawer();
    autoSave();
  }

  function unequipCardFromTower(tower, slotIdx) {
    const cid = tower.cards[slotIdx];
    if (!cid) return;
    tower.cards[slotIdx] = null;
    state.cardBag.push(cid);
    state.pickingSlotIdx = null;
    recalcBondsAndStats();
    playSfx("coin");
    updateHud();
    renderDrawer();
    autoSave();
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

    for (const t of towers) {
      if (t.heroId === "liubei") {
        const brMult = hasSkill(t, 6, "B") ? 1.25 : 1.0;
        const lvRange = 1 + (t.level - 1) * 0.015;
        t.effAuraRange = HEROES.liubei.range * brMult * lvRange;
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
        text: taoyuanGold ? "🍑 桃園金絆｜攻+20% 暴+10%" : "🍑 桃園結義｜攻+12%",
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
    if (tigerIds.size >= 2) activeBadges.push({ text: "🐯 蜀漢虎將｜速+14% 破盾+25%", gold: true });

    // v3.2 修正：臥龍神算不再免費讓全隊反隱（防止 1 隻物理將包辦全場），改為大幅強化引雷連攜 +35%！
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
    if (wolongIds.size >= 2) activeBadges.push({ text: "⚡ 臥龍神算｜雷＆引雷連攜+35%", gold: false });

    let lubuBadge = null;
    for (const t of towers) {
      if (t.heroId !== "lubu") continue;
      const nbs = adjMap.get(t.id);
      if (nbs.some(nb => nb.heroId === "liubei")) lubuBadge = "⚔️ 奉先鼓舞｜斬殺25%";
      else if (nbs.length === 0) lubuBadge = "🔥 獨行無雙｜呂布速+25%";
    }
    if (lubuBadge) activeBadges.push({ text: lubuBadge, gold: true });

    // v3.2 平衡核心：採用「加法分桶＋攻速合理上限」，杜絕 1 隻趙雲攻速 14.2/s 堵門秒殺！
    for (const t of towers) {
      const h = HEROES[t.heroId];
      const buffs = [];

      let dmgAdd = (t.level - 1) * 0.14 + (t.level >= 8 ? 0.16 : 0) + (t.level >= 10 ? 0.24 : 0);
      let rateAdd = (t.level - 1) * 0.032 + (t.level >= 8 ? 0.08 : 0);
      let rangeAdd = (t.level - 1) * 0.015;
      let crit = h.crit + (t.level - 1) * 0.01 + (hasRelic("r_crit") ? 0.12 : 0);
      let critMult = 1.85 + (t.level >= 10 ? 0.30 : 0) + (hasRelic("r_crit") ? 0.35 : 0);
      let armorBreak = h.armorBreak || 0;
      let magBreak = h.magBreak || 0;
      let canSee = !!h.trueSight;
      let execPct = h.executePct || 0;
      let shieldBonusMult = 1.0;
      let chokeMult = 1.0;
      let wolongComboBoost = 1.0;

      // 卡片質變屬性容器
      const cp = {
        armorPen: 0, antiHeal: 0, killGold: 0, rageBonus: 0,
        doubleHit: 0, splashSlow: 0, splashSlowRad: 0, fastBonus: 0,
        stunEvery: 0, stunDur: 0, vulnBonus: 1, splashDmg: 0, splashRad: 0,
        hpPctTrue: 0, critCdReset: 0, poisonStack: 0, fireChain: 0,
        lowHpMult: 1, tigerNova: false, ultRefund: 0
      };

      if (t.level >= 10) buffs.push({ cls: "red", text: "👑無雙滿級" });
      else if (t.level >= 8) buffs.push({ cls: "", text: "🌟武聖真氣" });

      // RO 靈魂雙卡槽效果彙整
      for (const cid of t.cards) {
        if (!cid || !CARDS[cid]) continue;
        const ce = CARDS[cid].eff;
        if (ce.dmg) dmgAdd += ce.dmg;
        if (ce.rate) rateAdd += ce.rate;
        if (ce.range) rangeAdd += ce.range;
        if (ce.crit) crit += ce.crit;
        if (ce.critMult) critMult += ce.critMult;
        if (ce.shieldMult) shieldBonusMult += ce.shieldMult;
        if (ce.armorPen) cp.armorPen = Math.min(0.95, cp.armorPen + ce.armorPen);
        if (ce.antiHeal) cp.antiHeal = Math.max(cp.antiHeal, ce.antiHeal);
        if (ce.killGold) cp.killGold += ce.killGold;
        if (ce.rageBonus) cp.rageBonus += ce.rageBonus;
        if (ce.trueSight) canSee = true;
        if (ce.doubleHit) cp.doubleHit = Math.min(0.65, cp.doubleHit + ce.doubleHit);
        if (ce.splashSlow) { cp.splashSlow = Math.max(cp.splashSlow, ce.splashSlow); cp.splashSlowRad = Math.max(cp.splashSlowRad, ce.splashSlowRad || 85); }
        if (ce.fastBonus) cp.fastBonus += ce.fastBonus;
        if (ce.stunEvery) { cp.stunEvery = cp.stunEvery ? Math.min(cp.stunEvery, ce.stunEvery) : ce.stunEvery; cp.stunDur = Math.max(cp.stunDur, ce.stunDur || 0.8); }
        if (ce.vulnBonus) cp.vulnBonus = Math.max(cp.vulnBonus, ce.vulnBonus);
        if (ce.splashDmg) { cp.splashDmg += ce.splashDmg; cp.splashRad = Math.max(cp.splashRad, ce.splashRad || 75); }
        if (ce.hpPctTrue) cp.hpPctTrue += ce.hpPctTrue;
        if (ce.critCdReset) cp.critCdReset = Math.min(0.60, cp.critCdReset + ce.critCdReset);
        if (ce.poisonStack) cp.poisonStack += ce.poisonStack;
        if (ce.fireChain) cp.fireChain += ce.fireChain;
        if (ce.lowHpMult) cp.lowHpMult = Math.max(cp.lowHpMult, ce.lowHpMult);
        if (ce.tigerNova) cp.tigerNova = true;
        if (ce.ultRefund) cp.ultRefund = Math.min(70, cp.ultRefund + ce.ultRefund);
        buffs.push({ cls: "purple", text: `${CARDS[cid].icon}${CARDS[cid].name.replace("卡","")}` });
      }

      // 神兵武器進階加成 (T1 ~ T4，進加法池)
      const wt = WEAPON_TIERS[t.weaponTier || 0] || WEAPON_TIERS[0];
      if (wt.tier > 0) {
        dmgAdd += wt.dmg;
        rateAdd += wt.rate;
        rangeAdd += wt.range;
        crit += wt.crit;
        critMult += wt.critMult;
        buffs.push({ cls: wt.tier >= 4 ? "red" : wt.tier >= 3 ? "jade" : "", text: `🗡️${h.weapons[wt.tier]}` });
      }

      // Lv.3 / Lv.6 / Lv.9 技能 2 選 1 加成
      if (t.heroId === "guanyu") {
        if (hasSkill(t, 3, "A")) { crit += 0.15; critMult += 0.35; }
        if (hasSkill(t, 3, "B")) { armorBreak = Math.min(0.85, armorBreak + 0.15); magBreak = Math.min(0.55, magBreak + 0.15); }
        if (hasSkill(t, 9, "A")) { rateAdd += 0.25; critMult += 0.50; }
      } else if (t.heroId === "zhaoyun") {
        if (hasSkill(t, 3, "A")) rateAdd += 0.20;
        if (hasSkill(t, 3, "B")) rangeAdd += 0.16;
        if (hasSkill(t, 6, "B")) shieldBonusMult += 0.90;
      } else if (t.heroId === "zhangfei") {
        if (hasSkill(t, 9, "A")) dmgAdd += 0.30;
        if (hasSkill(t, 9, "B")) rateAdd += 0.25;
      } else if (t.heroId === "zhuge") {
        if (hasSkill(t, 3, "A")) dmgAdd += 0.25;
        if (hasSkill(t, 3, "B")) rangeAdd += 0.16;
        if (hasSkill(t, 9, "A")) crit += 0.18;
      } else if (t.heroId === "lubu") {
        if (hasSkill(t, 3, "A")) execPct = 0.25;
        if (hasSkill(t, 3, "B")) { critMult += 0.50; shieldBonusMult += 0.50; }
        if (hasSkill(t, 6, "B")) { rateAdd += 0.25; rangeAdd += 0.12; }
        if (hasSkill(t, 9, "B")) { execPct = 0.32; shieldBonusMult += 1.0; }
      }

      // 劉備仁德光環
      let bestLbAtk = 0, bestLbSpd = 0, bestLbCrit = 0;
      for (const lb of towers) {
        if (lb.heroId === "liubei" && lb.id !== t.id) {
          if (Math.hypot(lb.x - t.x, lb.y - t.y) <= lb.effAuraRange) {
            const atkVal = hasSkill(lb, 9, "A") ? 0.50 : (hasSkill(lb, 3, "A") ? 0.35 : 0.22);
            const spdVal = hasSkill(lb, 9, "A") ? 0.34 : (hasSkill(lb, 3, "A") ? 0.24 : 0.16);
            bestLbAtk = Math.max(bestLbAtk, atkVal);
            bestLbSpd = Math.max(bestLbSpd, spdVal);
            if (hasSkill(lb, 6, "A")) bestLbCrit = Math.max(bestLbCrit, 0.14);
            links.push({ x1: lb.x, y1: lb.y, x2: t.x, y2: t.y, color: "#ffd24c", thick: 2.8 });
          }
        }
      }
      for (const nb of adjMap.get(t.id)) {
        if (nb.heroId === "zhuge" && hasSkill(nb, 9, "B")) rateAdd += 0.18;
      }
      t.hasPendingSkill = getNextPendingSkillLv(t) !== null;
      if (bestLbAtk > 0) {
        dmgAdd += bestLbAtk; rateAdd += bestLbSpd; crit += bestLbCrit;
        buffs.push({ cls: "", text: `✨劉備+${Math.round(bestLbAtk*100)}%攻` });
      }

      if (taoyuanAll) {
        dmgAdd += taoyuanGold ? 0.20 : 0.12;
        if (taoyuanGold) crit += 0.10;
        buffs.push({ cls: "", text: taoyuanGold ? "🍑桃園金絆" : "🍑桃園+12%" });
      }
      t.adjTaoyuan = taoyuanGold && (t.heroId === "guanyu" || t.heroId === "zhangfei");

      if (tigerIds.has(t.id)) { rateAdd += 0.14; shieldBonusMult += 0.25; buffs.push({ cls: "jade", text: "🐯虎將+14%速" }); }
      if (wolongIds.has(t.id)) {
        if (t.heroId === "zhuge") { dmgAdd += 0.20; buffs.push({ cls: "blue", text: "⚡臥龍+20%雷" }); }
        else { wolongComboBoost = 1.35; buffs.push({ cls: "blue", text: "⚡引雷+35%" }); }
      }
      if (t.heroId === "lubu") {
        const nbs = adjMap.get(t.id);
        if (nbs.some(nb => nb.heroId === "liubei")) { execPct = Math.max(execPct, 0.25); buffs.push({ cls: "red", text: "⚔️斬殺25%" }); }
        else if (nbs.length === 0) { rateAdd += 0.25; buffs.push({ cls: "red", text: "🔥獨行+25%速" }); }
      }

      // 攻速上限保護（常態最高 2.5 倍原始攻速且不超過 5.5/秒，奧義爆發再往上跳）
      const effRate = Math.min(5.5, h.rate * Math.min(2.50, 1 + rateAdd));
      const effRange = Math.min(315, h.range * Math.min(1.42, 1 + rangeAdd));

      t.buffs = buffs;
      t.effDmg = h.dmg * (1 + dmgAdd);
      t.effRate = effRate;
      t.effRange = effRange;
      t.effCrit = Math.min(0.75, crit);
      t.effCritMult = critMult;
      t.effArmorBreak = armorBreak;
      t.effMagBreak = magBreak;
      t.canSeeStealth = canSee;
      t.adjLubuExec = execPct;
      t.shieldBonusMult = shieldBonusMult;
      t.chokeMult = chokeMult;
      t.wolongComboBoost = wolongComboBoost;
      t.cardPassives = cp;
      t.cardArmorPen = cp.armorPen;
      t.cardAntiHeal = cp.antiHeal;
      t.cardKillGold = cp.killGold;
      t.cardRageBonus = cp.rageBonus;
      t.cardUltRefund = cp.ultRefund;
    }

    state.bondLinks = links;
    state.activeBonds = activeBadges;
    renderBondBar();
  }

  // =========================================================
  // 波次與經濟利息
  // =========================================================
  function calcInterestPreview() {
    const maxCap = hasRelic("r_rich") ? 160 : ECON.maxInterestCap;
    const cap = state.leakedThisWave
      ? ECON.leakInterestCap
      : Math.min(maxCap, ECON.baseInterestCap + state.streak * ECON.streakCapStep);
    const rate = state.leakedThisWave ? ECON.leakInterestRate : ECON.baseInterestRate;
    return { gain: Math.min(cap, Math.floor(state.gold * rate)), cap };
  }

  function calcEarlyBonus() {
    if (state.phase !== "battle" || (!state.endlessMode && state.waveIdx >= state.stage.waves.length - 1) || state.spawnQueue.length > 4) return 0;
    const alive = state.enemies.filter(e => !e.dead).length;
    return alive > 0 ? Math.min(ECON.earlyMaxBonus, 20 + state.waveIdx * 3 + alive * 4) : 0;
  }

  function settleWaveReward(wasEarly) {
    const { gain } = calcInterestPreview();
    let perfect = 0;
    if (!state.leakedThisWave) { state.streak++; perfect = ECON.perfectBonusBase + state.waveIdx * 2; }
    else state.streak = 0;
    let liubeiBonus = 0;
    for (const t of state.towers) if (t.heroId === "liubei" && hasSkill(t, 3, "B")) liubeiBonus += 35;
    const total = gain + perfect + liubeiBonus;
    // 波次與無傷連勝積分！
    const waveMult = state.endlessMode ? 2 : 1;
    state.score += (state.waveIdx + 1) * 150 * waveMult + (perfect > 0 ? state.streak * 120 : 0);
    if (total > 0) {
      state.gold += total;
      showToast(`${wasEarly ? "⚡提早" : "💰結算"} +🍖${total}（息${gain}${perfect ? "・無傷" + perfect : ""}）`);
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
      state.score += bonus * 10;
      settleWaveReward(true);
      state.waveIdx++;
      showToast(`⚡ 提前第 ${state.waveIdx + 1} 波 +🍖${bonus}`);
    } else {
      if (state.phase !== "prep") return;
      state.waveSnapshot = makeSerializableState();
      for (const t of state.towers) { t.waveDmg = 0; t.fought = true; }
      state.leakedThisWave = false;
    }

    const waveDef = getWaveDef(state.waveIdx);
    if (!waveDef) return;
    for (const g of waveDef.groups) {
      for (let i = 0; i < g.n; i++) state.spawnQueue.push({ type: g.t, delay: i === 0 ? 0.32 : g.iv });
    }
    state.phase = "battle";
    state.spawnTimer = 0.25;
    if (ART.ensureWaveEnemies) ART.ensureWaveEnemies(state.stage, state.waveIdx);
    playSfx("wave");
    updateHud();
    autoSave();
  }

  function spawnEnemy(type) {
    const def = ENEMIES[type];
    const p0 = state.stage.path[0];
    // v3.5 精調曲線：6 將各司其職、單將海必敗、5 關皆可穩過
    const lateBoost = state.waveIdx >= 9 ? 1.03 : 1.0;
    const waveScale = Math.pow(1.172, state.waveIdx) * lateBoost * (state.stage.hpScale || 1.0);
    const maxHp = Math.round(def.hp * waveScale);
    const maxShield = def.shield ? Math.round(def.shield * waveScale) : 0;
    state.enemies.push({
      id: state.nextEntityId++,
      type, x: p0.x, y: p0.y, wp: 1, facing: 1,
      hp: maxHp, maxHp, shield: maxShield, maxShield,
      speed: def.speed, armor: def.armor || 0, magRes: def.magRes || 0,
      armorBrokenTimer: 0, armorBreakVal: 0,
      magBrokenTimer: 0, magBreakVal: 0,
      shockTimer: 0, shockSource: null,
      stealth: !!def.stealth, revealed: false, revealTimer: 0,
      healer: !!def.healer, healCd: 2.0,
      slowTimer: 0, slowFactor: 0,
      stunTimer: 0, stunImmune: 0, pendingImmune: 0, antiHealTimer: 0, antiHealPct: 0,
      vulnTimer: 0, vulnMult: 1, bleedTimer: 0, bleedDps: 0,
      poisonTimer: 0, poisonStacks: 0, poisonDps: 0, poisonSource: null,
      spawnInvuln: 1.05, // 出門下階梯 1.05 秒霸體保護，防止堵門秒殺！
      hitFlash: 0, onSlip: false, enraged: false, hasteTimer: 0,
      progress: 0, dead: false
    });
    if (def.boss) showBossAlert(def.name);
  }

  function triggerSnack() {
    if (state.snackCd > 0 || state.phase === "over") return;
    const hasLiubeiA = state.towers.some(t => t.heroId === "liubei" && hasSkill(t, 6, "B"));
    let cd = hasLiubeiA ? ECON.snackCooldown * 0.70 : ECON.snackCooldown;
    if (hasRelic("r_snack")) cd *= 0.65;
    state.snackCd = Math.round(cd);
    state.snackTimer = ECON.snackDuration + (hasRelic("r_snack") ? 2.5 : 0);
    for (const e of state.enemies) {
      if (!e.dead && e.stealth) {
        e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 6.0);
        addFloatText(e.x, e.y - 54, "👁️ 破隱!", "#75d5ff", 14, true);
      }
    }
    addRing(400, 500, 340, "#ffaa44", 5);
    triggerShake(6);
    playSfx("wave");
    showToast("🥩 全軍攻速 +55% · 全場破隱！");
    updateHud();
  }

  // =========================================================
  // 戰鬥運算 + RO 掉卡掉落判定
  // =========================================================
  function triggerShake() { /* 螢幕震動已依玩家要求取消 */ }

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

  function triggerLubuShieldFollowup(enemy) {
    if (enemy.dead) return;
    const lubu = state.towers.find(t => t.heroId === "lubu");
    if (!lubu) return;
    state.beams.push({ x1: enemy.x, y1: enemy.y - 210, x2: enemy.x, y2: enemy.y - 20, color: "#ff3355", width: 7, jagged: false, life: 0.28, maxLife: 0.28 });
    state.skillFx.push({ kind: "halberdCross", x: enemy.x, y: enemy.y - 28, radius: 58, life: 0.35, maxLife: 0.35 });
    addFloatText(enemy.x, enemy.y - 88, "⚔️ 破盾追擊!", "#ff5c72", 15, true);
    playSfx("combo");
    damageEnemy(enemy, lubu.effDmg * 1.10, "true", lubu, true, { noCombo: true });
  }

  function damageEnemy(e, rawDmg, dmgType, tower, isCrit, opts) {
    if (e.dead) return;
    opts = opts || {};
    let dmg = rawDmg * (state.teamAtkBuffTimer > 0 ? 1.35 : 1.0);
    if (hasRelic("r_shred") && (e.armorBrokenTimer > 0 || e.shield > 0)) dmg *= 1.30;

    if (tower && (tower.heroId === "zhaoyun" || tower.heroId === "zhangfei") && e.armorBrokenTimer > 0) dmg *= 1.25;
    if (e.vulnTimer > 0) dmg *= e.vulnMult;
    if (e.onSlip && dmgType === "lightning") dmg *= 1.45;
    if (tower && tower.heroId === "lubu" && (ENEMIES[e.type].boss || ENEMIES[e.type].special)) dmg *= (hasSkill(tower, 6, "A") ? 1.85 : 1.40);
    if (tower && tower.heroId === "zhangfei" && hasSkill(tower, 9, "B") && e.stunTimer > 0) dmg *= 1.50;

    if (e.spawnInvuln > 0) return;

    // v3.2 RO 靈魂卡片質變觸發（僅限普攻/非連鎖遞迴觸發）
    const cp = tower ? tower.cardPassives : null;
    if (cp) {
      // 🐱 影爪黑貓卡：對潛行或高速怪 +65% 傷害
      if (cp.fastBonus > 0 && (ENEMIES[e.type].stealth || e.speed >= 95)) dmg *= (1 + cp.fastBonus);
      // ⚔️ 剪指甲將軍卡：對低於 35% 血量目標傷害翻倍
      if (cp.lowHpMult > 1 && e.hp / e.maxHp <= 0.35) dmg *= cp.lowHpMult;
      // 🦊 白狐道醫卡：100% 封療 + 易傷 +30%
      if (cp.antiHeal > 0) {
        e.antiHealTimer = Math.max(e.antiHealTimer, 4.0);
        e.antiHealPct = Math.max(e.antiHealPct, cp.antiHeal);
      }
      if (cp.vulnBonus > 1) {
        e.vulnTimer = Math.max(e.vulnTimer, 3.0);
        e.vulnMult = Math.max(e.vulnMult, cp.vulnBonus);
      }
      // 💉 醫療針筒兵卡：疊加劇毒流血（最高 5 層真傷）
      if (cp.poisonStack > 0 && !opts.noCardProc) {
        e.poisonStacks = Math.min(5, (e.poisonStacks || 0) + 1);
        e.poisonTimer = 4.0;
        e.poisonDps = tower.effDmg * cp.poisonStack * e.poisonStacks;
        e.poisonSource = tower;
      }
      // ✂️ 機械指甲剪卡：附目標最大血量 2.5% 真傷（頭目上限 3.2x 攻擊）
      if (cp.hpPctTrue > 0 && !opts.noCardProc) {
        const pctExtra = Math.min(tower.effDmg * 3.2, e.maxHp * cp.hpPctTrue);
        e.hp -= pctExtra;
        recordDamage(tower, pctExtra);
      }
      // 👻 隱形跳蚤卡：暴擊立即縮短下一擊冷卻 35%
      if (isCrit && cp.critCdReset > 0 && !opts.noCardProc) {
        tower.critResetReady = cp.critCdReset;
      }
      // 🫧 泡泡史萊姆卡：命中爆開 85px 緩速泡
      if (cp.splashSlow > 0 && !opts.noCardProc) {
        state.skillFx.push({ kind: "bubbleSlow", x: e.x, y: e.y - 10, radius: cp.splashSlowRad, life: 0.25, maxLife: 0.25 });
        for (const oe of state.enemies) {
          if (!oe.dead && Math.hypot(oe.x - e.x, oe.y - e.y) <= cp.splashSlowRad) {
            oe.slowTimer = Math.max(oe.slowTimer, 2.5);
            oe.slowFactor = Math.max(oe.slowFactor, cp.splashSlow);
          }
        }
      }
      // 🦝 爆裂浣熊卡：普攻附 75px 範圍爆炸（讓呂布／趙雲變身範圍砲！）
      if (cp.splashDmg > 0 && !opts.noCardProc && !opts.silent) {
        addRing(e.x, e.y - 20, cp.splashRad, "#ff9944", 3);
        let spCnt = 0;
        for (const oe of state.enemies) {
          if (spCnt >= 4) break;
          if (!oe.dead && oe.id !== e.id && oe.spawnInvuln <= 0 && Math.hypot(oe.x - e.x, oe.y - e.y) <= cp.splashRad) {
            damageEnemy(oe, rawDmg * cp.splashDmg, dmgType, tower, false, { silent: true, noCombo: true, noCardProc: true, shredShield: true });
            spCnt++;
          }
        }
      }
      // 🔥 吹水機校尉卡：普攻彈射 3 敵烈風火鏈
      if (cp.fireChain > 0 && !opts.noCardProc && !opts.silent) {
        let prev = e, used = new Set([e.id]);
        for (let ci = 0; ci < cp.fireChain; ci++) {
          let nxt = null, bd = 155;
          for (const oe of state.enemies) {
            if (oe.dead || oe.spawnInvuln > 0 || used.has(oe.id)) continue;
            const d = Math.hypot(oe.x - prev.x, oe.y - prev.y);
            if (d < bd) { bd = d; nxt = oe; }
          }
          if (!nxt) break;
          used.add(nxt.id);
          state.beams.push({ x1: prev.x, y1: prev.y - 26, x2: nxt.x, y2: nxt.y - 26, color: "#ff7838", width: 3.4, jagged: true, life: 0.20, maxLife: 0.20 });
          damageEnemy(nxt, tower.effDmg * 0.60, "lightning", tower, false, { silent: true, noCombo: true, noCardProc: true });
          prev = nxt;
        }
      }
    }

    if (e.shield > 0) {
      let shieldDmg = dmg * (tower ? tower.shieldBonusMult : 1.0);
      if (dmgType === "true" || isCrit || opts.shredShield) {
        shieldDmg *= isCrit ? 1.65 : 1.4;
      } else if (dmgType === "phys") {
        const isZy = tower && tower.heroId === "zhaoyun";
        const minChip = e.maxShield * (isZy ? 0.085 : 0.035);
        shieldDmg = Math.max(minChip, shieldDmg * (isZy ? 0.65 : 0.40));
      }
      e.shield -= shieldDmg;
      if (e.shield <= 0) {
        const overflow = -e.shield;
        e.shield = 0; applyStun(e, 0.72);
        addRing(e.x, e.y - 32, 58, "#7be0ff", 4.5);
        addFloatText(e.x, e.y - 68, "💥 碎盾!", "#7be0ff", 16, true);
        triggerShake(5.5);
        if (overflow > 0) e.hp -= overflow * 0.5;
        if (!opts.noCombo && tower && tower.heroId !== "lubu") triggerLubuShieldFollowup(e);
      } else {
        e.hitFlash = 0.08;
        addFloatText(e.x, e.y - 54, `🛡️-${Math.round(shieldDmg)}`, "#7ce0ff", 13, false);
        recordDamage(tower, shieldDmg);
        return;
      }
    } else {
      if (dmgType === "phys" && e.armor > 0) {
        const breakP = e.armorBrokenTimer > 0 ? e.armorBreakVal : 0;
        const penP = tower ? tower.cardArmorPen : 0;
        const effArmor = Math.max(0, e.armor * (1 - Math.min(0.95, breakP + penP)));
        dmg *= (1 - effArmor);
      } else if (dmgType === "lightning" && e.magRes > 0) {
        const mb = e.magBrokenTimer > 0 ? e.magBreakVal : 0;
        const effMag = Math.max(0, e.magRes * (1 - Math.min(0.90, mb)));
        dmg *= (1 - effMag);
      }
      e.hp -= dmg;
    }

    e.hitFlash = 0.08;
    if (opts.shareTower && tower && opts.shareTower.id !== tower.id) {
      recordDamage(tower, dmg * 0.5);
      recordDamage(opts.shareTower, dmg * 0.5);
    } else {
      recordDamage(tower, dmg);
    }

    if (!opts.noCombo && dmgType === "phys" && e.shockTimer > 0 && !e.dead) {
      e.shockTimer = 0;
      const src = e.shockSource || tower;
      const thunderMult = hasRelic("r_thunder") ? 1.75 : 1.0;
      const burstRad = hasRelic("r_thunder") ? 100 : 74;
      const burstDmg = (src ? src.effDmg : 30) * (e.onSlip ? 1.45 : 1.0) * (hasSkill(src, 6, "B") ? 1.75 : 1.10) * thunderMult * (tower ? (tower.wolongComboBoost || 1.0) : 1.0);
      state.skillFx.push({ kind: "shockBurst", x: e.x, y: e.y - 24, radius: burstRad, life: 0.28, maxLife: 0.28 });
      addFloatText(e.x, e.y - 74, "⚡ 引雷!", "#7be8ff", 15, true);
      playSfx("combo");
      for (const oe of state.enemies) {
        if (!oe.dead && Math.hypot(oe.x - e.x, oe.y - e.y) <= burstRad) {
          damageEnemy(oe, burstDmg, "lightning", tower, false, { silent: true, noCombo: true, shareTower: src });
        }
      }
    }

    if (ENEMIES[e.type].boss && !e.enraged && e.hp > 0 && e.hp <= e.maxHp * 0.5) {
      e.enraged = true; e.speed *= 1.28;
      e.shield += Math.round(e.maxShield * 0.35);
      addRing(e.x, e.y - 30, 88, "#ff3b5c", 5);
      addFloatText(e.x, e.y - 90, "🔥 頭目狂暴!", "#ff5268", 16, true);
      triggerShake(8);
    }

    if (tower && tower.adjLubuExec > 0 && e.hp > 0 && !ENEMIES[e.type].boss && e.hp / e.maxHp <= tower.adjLubuExec) {
      e.hp = 0;
      addFloatText(e.x, e.y - 72, "⚔️ 斬殺!", "#ff4d5a", 18, true);
      triggerShake(7);
      if (hasSkill(tower, 3, "A")) tower.frenzyTimer = 3.5;
    }

    const col = isCrit ? "#ffd859" : dmgType === "lightning" ? "#66d9ff" : dmgType === "true" ? "#ff5c6a" : dmgType === "bleed" ? "#d580ff" : "#fff9ec";
    addFloatText(e.x, e.y - 46, (isCrit ? "暴 " : "") + Math.round(dmg), col, isCrit ? 18 : 13.5, isCrit);
    if (isCrit) { playSfx("crit"); state.skillFx.push({ kind: "critStar", x: e.x, y: e.y - 30, radius: 34, life: 0.22, maxLife: 0.22 }); }
    else if (!opts.silent) playSfx("hit");

    if (e.hp <= 0) killEnemy(e, tower);
  }

  function recordDamage(tower, amount) {
    if (!tower || amount <= 0) return;
    tower.waveDmg += amount; tower.totalDmg += amount;
    tower.recentHits.push({ t: state.time, dmg: amount });
  }

  function grantHeroExp(tower, amount) {
    if (!tower || amount <= 0 || tower.level >= ECON.maxLevel) return;
    tower.exp = (tower.exp || 0) + Math.round(amount * (hasRelic("r_exp") ? 1.50 : 1.0));
    let leveled = false;
    while (tower.level < ECON.maxLevel && tower.exp >= EXP_TABLE[tower.level]) {
      tower.exp -= EXP_TABLE[tower.level];
      tower.level++;
      leveled = true;
    }
    if (leveled) {
      recalcBondsAndStats();
      playSfx("build");
      addRing(tower.x, tower.y, 76, "#ffe066", 4.5);
      const hasNewSkill = getNextPendingSkillLv(tower) !== null;
      addFloatText(tower.x, tower.y - 108, hasNewSkill ? `🌟 Lv.${tower.level} 技能解鎖!` : `⬆️ Lv.${tower.level}!`, "#ffe66d", 17, true);
      if (hasNewSkill) showToast(`🌟 ${HEROES[tower.heroId].name} 達 Lv.${tower.level}，可選新技能！`);
      if (state.drawerMode === "pad" && state.selectedPadId === tower.padId) renderDrawer();
    }
  }

  function killEnemy(e, killer) {
    if (e.dead) return;
    e.dead = true;
    state.totalKills++;
    if (killer) killer.kills++;

    const def = ENEMIES[e.type];
    let reward = def.gold + (killer ? (killer.cardKillGold || 0) : 0);
    state.score += (def.pts || 15) * (state.endlessMode ? 2 : 1);
    const baseExp = def.exp || 10;
    for (const lb of state.towers) {
      if (lb.heroId === "liubei" && Math.hypot(lb.x - e.x, lb.y - e.y) <= lb.effAuraRange) {
        reward += hasSkill(lb, 3, "B") ? 3 : 1;
        if (!killer || lb.id !== killer.id) grantHeroExp(lb, Math.round(baseExp * 0.40));
      }
    }
    // 🦝 爆裂浣熊亡語：若未被暈眩，死亡炸裂讓周圍敵軍短暫狂奔加速 2 秒！
    if (def.bombHaste && e.stunTimer <= 0) {
      addRing(e.x, e.y - 20, 120, "#66e8ff", 4);
      addFloatText(e.x, e.y - 64, "💥 符桶加速!", "#7ce8ff", 13.5, true);
      for (const ally of state.enemies) {
        if (!ally.dead && ally.id !== e.id && Math.hypot(ally.x - e.x, ally.y - e.y) <= 120) {
          ally.hasteTimer = Math.max(ally.hasteTimer || 0, 2.2);
        }
      }
    }
    if (killer) {
      const lbExpBoost = state.towers.some(lb => lb.heroId === "liubei" && hasSkill(lb, 9, "B") && Math.hypot(lb.x - killer.x, lb.y - killer.y) <= lb.effAuraRange) ? 1.5 : 1.0;
      grantHeroExp(killer, Math.round(baseExp * lbExpBoost));
      for (const ally of state.towers) {
        if (ally.id !== killer.id && Math.hypot(ally.x - e.x, ally.y - e.y) <= 280) {
          grantHeroExp(ally, Math.round(baseExp * 0.35));
        }
      }
    }
    state.gold += reward;
    addFloatText(e.x, e.y - 30, `+🍖${reward}`, "#ffdf6e", 13, false);
    addSparks(e.x, e.y - 28, def.boss ? "#ff8844" : "#f6c95b", def.boss ? 24 : 8);

    // v3.2 RO 怪物掉卡判定！
    if (killer) {
      const rGain = (def.boss ? 12 : 0.6) * (hasRelic("r_rage") ? 1.35 : 1.0) * (1 + (killer.cardRageBonus || 0));
      killer.rage = Math.min(100, (killer.rage || 0) + rGain);
    }
    const effDropRate = Math.min(1.0, (def.dropRate || 0) * (hasRelic("r_lucky") ? 1.8 : 1.0));
    if (def.dropCard && CARDS[def.dropCard] && Math.random() < effDropRate) {
      const card = CARDS[def.dropCard];
      state.cardBag.push(card.id);
      playSfx("card");
      addRing(e.x, e.y - 26, 76, "#e09cff", 4.5);
      addFloatText(e.x, e.y - 84, `🃏 掉卡！${card.icon}${card.name}`, "#f5c2ff", 16, true);
      showToast(`🃏 掉寶！【${card.name}】${card.stat}`, "cardDrop");
      updateHud();
    } else if (def.boss) {
      triggerShake(11);
      showToast(`🏆 擊敗 ${def.name} +🍖${reward}`);
    }
  }

  // 智慧自動索敵（呂布專切特種／頭目、張飛優先斷奶、其餘直打最前線威脅）
  function pickTarget(t) {
    const cands = [];
    for (const e of state.enemies) {
      if (e.dead || e.spawnInvuln > 0) continue;
      if (e.stealth && !e.revealed && !t.canSeeStealth) continue;
      if (Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) cands.push(e);
    }
    if (!cands.length) return null;
    if (t.heroId === "lubu") {
      const specs = cands.filter(e => ENEMIES[e.type].special || ENEMIES[e.type].boss);
      if (specs.length) {
        specs.sort((a, b) => (ENEMIES[b.type].healer ? 1 : 0) - (ENEMIES[a.type].healer ? 1 : 0) || b.progress - a.progress);
        return specs[0];
      }
    } else if (t.heroId === "zhangfei") {
      const healers = cands.filter(e => ENEMIES[e.type].healer);
      if (healers.length) { healers.sort((a, b) => b.progress - a.progress); return healers[0]; }
    }
    cands.sort((a, b) => b.progress - a.progress);
    return cands[0];
  }

  function fireTower(t, target, isDoubleProc) {
    const h = HEROES[t.heroId];
    if (!isDoubleProc) t.atkCount++;
    t.atkAnim = 1.0;
    t.facing = target.x >= t.x ? 1 : -1;

    // 卡片觸發型特效（每 N 擊或機率連擊）
    const cp = t.cardPassives;
    if (cp && !isDoubleProc) {
      // 🐗 重甲山豬卡：每 4 擊震暈目標 0.8 秒
      if (cp.stunEvery > 0 && t.atkCount % cp.stunEvery === 0 && !target.dead) {
        applyStun(target, cp.stunDur);
        addFloatText(target.x, target.y - 66, "🐗 撞暈!", "#ffd166", 13.5, true);
      }
      // 🐯 金虎魔將卡：每 3 擊爆發 140px 紫焰真傷震波 + 破甲 60%
      if (cp.tigerNova && t.atkCount % 3 === 0) {
        state.skillFx.push({ kind: "tigerNova", x: target.x, y: target.y - 18, radius: 140, life: 0.36, maxLife: 0.36 });
        addFloatText(target.x, target.y - 84, "🐯 魔虎震波!", "#e59eff", 15, true);
        let tn = 0;
        for (const oe of state.enemies) {
          if (tn >= 7) break;
          if (!oe.dead && oe.spawnInvuln <= 0 && Math.hypot(oe.x - target.x, oe.y - target.y) <= 140) {
            oe.armorBrokenTimer = Math.max(oe.armorBrokenTimer, 5.0);
            oe.armorBreakVal = Math.max(oe.armorBreakVal, 0.60);
            damageEnemy(oe, t.effDmg * 1.80, "true", t, false, { silent: tn > 0, noCombo: true, noCardProc: true, shredShield: true });
            tn++;
          }
        }
      }
      // 🐭 黃巾鼠兵卡：25% 機率觸發額外連擊！
      if (cp.doubleHit > 0 && Math.random() < cp.doubleHit && !target.dead) {
        addFloatText(t.x, t.y - 96, "🐭 連擊!", "#ffe680", 12.5, false);
        fireTower(t, target, true);
      }
    }

    const isCrit = Math.random() < t.effCrit;
    const baseDmg = t.effDmg * (isCrit ? t.effCritMult : 1);
    const aimAngle = Math.atan2((target.y - 28) - (t.y - 44), target.x - t.x);

    if (t.heroId === "guanyu") {
      const isDragon = t.atkCount % (hasSkill(t, 9, "B") ? 2 : 3) === 0;
      const rad = (h.splash + (hasSkill(t, 3, "B") ? 24 : 0) + (hasSkill(t, 9, "B") ? 22 : 0)) * (isDragon ? 1.32 : 1.0);
      state.skillFx.push({ kind: "crescent", x: target.x, y: target.y - 26, angle: aimAngle, radius: rad * 0.72, dragon: isDragon, life: 0.30, maxLife: 0.30 });
      const gyCap = (h.maxTargets || 5) + (hasSkill(t, 3, "B") ? 2 : 0) + (isDragon ? 3 : 0);
      let gyHits = 0;
      for (const e of state.enemies) {
        if (e.dead || gyHits >= gyCap) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          const isMain = e.id === target.id;
          e.armorBrokenTimer = Math.max(e.armorBrokenTimer, 5.5);
          e.armorBreakVal = Math.max(e.armorBreakVal, t.effArmorBreak || 0.60);
          e.magBrokenTimer = Math.max(e.magBrokenTimer, 5.5);
          e.magBreakVal = Math.max(e.magBreakVal, t.effMagBreak || 0.35);
          if (hasSkill(t, 6, "B")) { e.slowTimer = Math.max(e.slowTimer, 3.0); e.slowFactor = Math.max(e.slowFactor, 0.35); }
          const dtype = (isDragon && hasSkill(t, 6, "A")) ? "true" : "phys";
          damageEnemy(e, baseDmg * (isDragon ? (isMain ? 1.45 : 1.0) : (isMain ? 1.0 : 0.70)), dtype, t, isCrit && isMain, { silent: !isMain, shredShield: isDragon });
          gyHits++;
        }
      }
      if (isDragon) {
        addRing(target.x, target.y - 24, rad, "#4dffaa", 4);
        if (t.adjTaoyuan) addFloatText(t.x, t.y - 110, "🐉 青龍連攜!", "#90ffca", 14, true);
      }
      return;
    }

    if (t.heroId === "zhaoyun") {
      if (t.rampTargetId === target.id) t.rampStacks = Math.min(hasSkill(t, 6, "A") ? 12 : 8, t.rampStacks + 1);
      else { t.rampTargetId = target.id; t.rampStacks = 0; }
      const distToTgt = Math.hypot(target.x - t.x, (target.y - 28) - (t.y - 44));
      state.skillFx.push({ kind: "spearThrust", x: t.x, y: t.y - 44, angle: aimAngle, len: Math.max(90, distToTgt + 48), life: 0.18, maxLife: 0.18 });
      const maxPierce = (h.pierce || 3) + (hasSkill(t, 3, "A") ? 2 : 0) + (t.level >= 8 ? 2 : 0) + (t.ultFrenzyTimer > 0 ? 4 : 0);
      let hitCount = 0;
      const ux = Math.cos(aimAngle), uy = Math.sin(aimAngle);
      for (const e of state.enemies) {
        if (e.dead || hitCount >= maxPierce) continue;
        const rx = e.x - t.x, ry = (e.y - 28) - (t.y - 44);
        const proj = rx * ux + ry * uy, perp = Math.abs(rx * (-uy) + ry * ux);
        if (e.id === target.id || (proj > 0 && proj <= distToTgt + 85 && perp <= 40)) {
          if (hasSkill(t, 3, "B")) { e.vulnTimer = Math.max(e.vulnTimer, 2.8); e.vulnMult = Math.max(e.vulnMult, 1.35); }
          const zyMult = (hasSkill(t, 9, "A") && t.atkCount % 3 === 0) ? 1.75 : 1.0;
          damageEnemy(e, baseDmg * zyMult * (hitCount === 0 ? 1 : 0.78), "phys", t, isCrit && hitCount === 0, { silent: hitCount > 0 });
          if (hasSkill(t, 9, "B")) damageEnemy(e, baseDmg * 0.35, "lightning", t, false, { silent: true, noCombo: true });
          hitCount++;
        }
      }
      return;
    }

    if (t.heroId === "zhangfei") {
      const rad = h.splash * (hasSkill(t, 3, "B") ? 1.25 : 1.0) * (hasSkill(t, 9, "A") ? 1.20 : 1.0);
      state.skillFx.push({ kind: "groundSlam", x: target.x, y: target.y - 8, radius: rad, seed: Math.random() * 3, life: 0.36, maxLife: 0.36 });
      const zfCap = (h.maxTargets || 6) + (hasSkill(t, 3, "B") ? 2 : 0);
      let zfHits = 0;
      for (const e of state.enemies) {
        if (e.dead || zfHits >= zfCap) continue;
        if (e.id === target.id || Math.hypot(e.x - target.x, e.y - target.y) <= rad) {
          e.antiHealTimer = Math.max(e.antiHealTimer, (hasSkill(t, 6, "B") ? 6.0 : 5.0) * t.chokeMult);
          e.antiHealPct = Math.max(e.antiHealPct, Math.min(1.0, (hasSkill(t, 3, "B") ? 1.0 : 0.80) * t.chokeMult));
          if (hasSkill(t, 6, "B")) { e.slowTimer = Math.max(e.slowTimer, 3.0); e.slowFactor = Math.max(e.slowFactor, 0.35); }
          const stunP = Math.min(0.65, (hasSkill(t, 3, "A") ? 0.36 : h.stunChance) * t.chokeMult);
          if (Math.random() < stunP) applyStun(e, (hasSkill(t, 3, "A") ? 0.9 : 0.7) * t.chokeMult);
          if (hasSkill(t, 6, "A")) { e.bleedTimer = 5.0; e.bleedDps = t.effDmg * 0.35; }
          damageEnemy(e, baseDmg * (e.id === target.id ? 1 : 0.72), "phys", t, isCrit && e.id === target.id, { silent: e.id !== target.id });
          zfHits++;
        }
      }
      if ((hasSkill(t, 3, "A") || t.adjTaoyuan) && t.atkCount % 4 === 0) {
        addRing(t.x, t.y, t.effRange, "#ff8b4d", 4.5);
        for (const e of state.enemies) {
          if (!e.dead && e.stealth && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) {
            e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 4.0);
          }
        }
      }
      return;
    }

    if (t.heroId === "zhuge") {
      const maxChain = h.chain + (hasSkill(t, 3, "A") ? 2 : 0) + (hasSkill(t, 9, "A") ? 2 : 0);
      const hitSet = new Set();
      let cur = target, prevX = t.x, prevY = t.y - 48;
      for (let i = 0; i < maxChain && cur; i++) {
        hitSet.add(cur.id);
        state.beams.push({ x1: prevX, y1: prevY, x2: cur.x, y2: cur.y - 32, color: cur.onSlip ? "#aef6ff" : "#52c7ff", width: cur.onSlip ? 5.5 : 3.8, jagged: true, life: 0.24, maxLife: 0.24 });
        cur.slowTimer = Math.max(cur.slowTimer, 2.8);
        cur.slowFactor = Math.max(cur.slowFactor, hasSkill(t, 6, "A") ? 0.45 : 0.34);
        cur.shockTimer = Math.max(cur.shockTimer, 4.0);
        cur.shockSource = t;
        if (hasSkill(t, 3, "B")) { cur.vulnTimer = Math.max(cur.vulnTimer, 3.4); cur.vulnMult = Math.max(cur.vulnMult, 1.30); }
        if (cur.onSlip && hasSkill(t, 6, "A")) applyStun(cur, 0.55);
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
      state.beams.push({ x1: target.x, y1: target.y - 190, x2: target.x, y2: target.y - 20, color: "#ff3355", width: 6, jagged: false, life: 0.22, maxLife: 0.22 });
      state.skillFx.push({ kind: "halberdCross", x: target.x, y: target.y - 28, radius: hasSkill(t, 3, "B") ? 68 : 48, life: 0.32, maxLife: 0.32 });
      const lbDouble = hasSkill(t, 9, "A") && t.atkCount % 2 === 0;
      damageEnemy(target, baseDmg * (lbDouble ? 1.85 : 1.0), "true", t, isCrit, { shredShield: true });
      if (hasSkill(t, 3, "B")) {
        addRing(target.x, target.y - 24, 66, "#ff3b5c", 4);
        let lbSp = 0;
        for (const e of state.enemies) {
          if (lbSp >= 4) break;
          if (!e.dead && e.id !== target.id && Math.hypot(e.x - target.x, e.y - target.y) <= 66) {
            damageEnemy(e, baseDmg * 0.55, "true", t, false, { silent: true, shredShield: true });
            lbSp++;
          }
        }
      }
      return;
    }

    if (t.atkCount % 3 === 0) {
      state.skillFx.push({ kind: "benevolenceWave", x: t.x, y: t.y, radius: t.effAuraRange * 0.92, life: 0.55, maxLife: 0.55 });
    }
    state.projectiles.push({
      x: t.x, y: t.y - 44, target, tx: target.x, ty: target.y - 28,
      speed: 500, color: h.color, size: 5, dmg: baseDmg, dmgType: "phys",
      isCrit, tower: t, trail: [{ x: t.x, y: t.y - 44 }]
    });
  }

  function updateSimulation(dt) {
    if (state.inTitle || state.paused || state.phase === "over") return;
    const step = dt * state.speed;
    state.time += step;

    if (state.cutIn) { state.cutIn.life -= dt; if (state.cutIn.life <= 0) state.cutIn = null; }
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
        for (const t of state.towers) {
          if (t.canSeeStealth && Math.hypot(e.x - t.x, e.y - t.y) <= t.effRange) {
            e.revealed = true; e.revealTimer = Math.max(e.revealTimer, 1.2); break;
          }
        }
      }

      if (e.bleedTimer > 0) {
        e.bleedTimer -= step; e.hp -= e.bleedDps * step;
        if (e.hp <= 0) { killEnemy(e, null); continue; }
      }
      if (e.poisonTimer > 0) {
        e.poisonTimer -= step;
        const pTick = e.poisonDps * step;
        e.hp -= pTick;
        if (e.poisonSource) recordDamage(e.poisonSource, pTick);
        if (e.poisonTimer <= 0) { e.poisonStacks = 0; e.poisonDps = 0; }
        if (e.hp <= 0) { killEnemy(e, e.poisonSource); continue; }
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

      if (e.stunTimer > 0) { e.stunTimer -= step; if (e.stunTimer <= 0 && e.pendingImmune > 0) { e.stunImmune = e.pendingImmune; e.pendingImmune = 0; } continue; }
      if (e.stunImmune > 0) e.stunImmune = Math.max(0, e.stunImmune - step);

      if (e.hasteTimer > 0) e.hasteTimer = Math.max(0, e.hasteTimer - step);
      const spd = e.speed * (1 - e.slowFactor) * (e.onSlip ? 1.40 : 1.0) * (e.hasteTimer > 0 ? 1.35 : 1.0);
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
          const endPt = path[path.length - 1]; addFloatText(endPt.x, endPt.y - 36, `💔 -${loss}`, "#ff5252", 18, true);
          if (state.hp <= 0) { finishGame(false); return; }
        }
      } else {
        e.x += (dx / dist) * move; e.y += (dy / dist) * move; e.progress += move;
      }
    }
    state.enemies = state.enemies.filter(e => !e.dead);

    if (state.teamAtkBuffTimer > 0) state.teamAtkBuffTimer = Math.max(0, state.teamAtkBuffTimer - step);

    for (const t of state.towers) {
      if (t.atkAnim > 0) t.atkAnim = Math.max(0, t.atkAnim - dt * 3.4);
      if (t.frenzyTimer > 0) t.frenzyTimer = Math.max(0, t.frenzyTimer - step);
      if (t.ultFrenzyTimer > 0) t.ultFrenzyTimer = Math.max(0, t.ultFrenzyTimer - step);
      if (t.moveBoostTimer > 0) t.moveBoostTimer = Math.max(0, t.moveBoostTimer - step);
      while (t.recentHits.length && state.time - t.recentHits[0].t > 5) t.recentHits.shift();

      // v3.5 三段自動無雙：全自動 / 僅對王開大 / 手動
      if ((t.rage || 0) >= 100 && state.enemies.length > 0) {
        if (state.autoUltMode === "auto") {
          castUltimate(t);
        } else if (state.autoUltMode === "boss" && state.enemies.some(e => !e.dead && e.spawnInvuln <= 0 && ENEMIES[e.type].boss)) {
          castUltimate(t);
        }
      }

      t.cd -= step;
      if (t.cd <= 0) {
        const tgt = pickTarget(t);
        if (tgt) {
          fireTower(t, tgt);
          // v3.5 降頻無雙充能（一場關鍵時刻開大，不再每幾秒狂炸！）
          const baseGain = Math.min(2.8, Math.max(0.8, 1.5 / Math.max(0.55, HEROES[t.heroId].rate)));
          t.rage = Math.min(100, (t.rage || 0) + baseGain * (hasRelic("r_rage") ? 1.35 : 1.0) * (1 + (t.cardRageBonus || 0)));
          let effSpd = t.effRate;
          if (t.heroId === "zhaoyun") effSpd *= (1 + t.rampStacks * 0.045);
          if (state.snackTimer > 0) effSpd *= 1.45;
          if (t.frenzyTimer > 0) effSpd *= 1.45;
          if (t.ultFrenzyTimer > 0) effSpd *= 1.90;
          if (t.moveBoostTimer > 0) effSpd *= 1.45;
          effSpd = Math.min(8.5, effSpd);
          let nextCd = 1 / effSpd;
          if (t.critResetReady > 0) { nextCd *= (1 - t.critResetReady); t.critResetReady = 0; }
          t.cd = nextCd;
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
      const clearedNum = state.waveIdx + 1;
      if (!state.endlessMode && state.waveIdx >= state.stage.waves.length - 1) {
        finishGame(true);
      } else {
        settleWaveReward(false);
        if (state.endlessMode && clearedNum > (campaign.bestEndless || 0)) {
          campaign.bestEndless = clearedNum; saveCampaign();
        }
        state.waveIdx++;
        state.phase = "prep";
        state.autoWaveTimer = state.autoWave ? ECON.autoWaveDelay : 0;
        autoSave();
        // 每破完第 5 / 10 / 15 / 20... 波頭目，彈出【主公錦囊 3 選 1】！
        if (clearedNum % 5 === 0) {
          openRelicChoiceModal(clearedNum);
        }
      }
    }

    // v3.2 波次連續開關：整備期自動倒數開下一波（彈窗打開時自動暫停不干擾選錦囊！）
    if (state.phase === "prep" && state.autoWave && state.waveIdx > 0 && modalOverlay.classList.contains("hidden") && endOverlay.classList.contains("hidden")) {
      if (state.autoWaveTimer <= 0) state.autoWaveTimer = ECON.autoWaveDelay;
      state.autoWaveTimer -= dt;
      if (state.autoWaveTimer <= 0) {
        state.autoWaveTimer = 0;
        launchWave(false);
      }
    }
  }

  function finishGame(win) {
    state.phase = "over";
    cancelMoveMode(); closeDrawer();
    endOverlay.classList.remove("hidden");

    const hpBonus = state.hp * 500;
    const winBonus = win ? 3000 : 0;
    const finalScore = Math.round(state.score + hpBonus + winBonus);
    state.score = finalScore;
    updateHud();

    let stars = 0;
    let newlyUnlocked = null;
    if (win) {
      const firstClear = !(campaign.stars[state.stageId] >= 1);
      stars = state.hp >= 18 ? 3 : state.hp >= 10 ? 2 : 1;
      if ((campaign.stars[state.stageId] || 0) < stars) { campaign.stars[state.stageId] = stars; saveCampaign(); }
      if (firstClear) {
        const nxt = STAGES.find(s => s.index === state.stage.index + 1);
        if (nxt) newlyUnlocked = nxt;
      }
    }
    const waveNum = win && !state.endlessMode ? state.stage.waves.length : (state.waveIdx + 1);
    const grade = calcGrade(finalScore, win, state.endlessMode ? waveNum : 0);

    document.getElementById("endBadge").textContent = win ? "🏆" : "💔";
    document.getElementById("endTitle").textContent = win ? `${state.stage.shortName} 通關！` : `止步第 ${state.waveIdx + 1} 波`;
    document.getElementById("endStars").textContent = win ? ("⭐".repeat(stars) + "☆".repeat(3 - stars)) : `評級 【${grade}】`;

    document.getElementById("endScoreBox").innerHTML = `
      最終積分（評級 ${grade}）
      <span class="bigNum">🏆 ${finalScore.toLocaleString()}</span>
      <span style="font-size:10.5px;color:#d6e3d0">氣血獎 +${hpBonus.toLocaleString()}${winBonus ? " · 通關獎 +3,000" : ""}</span>
    `;

    const totalCards = state.cardBag.length + state.towers.reduce((s, t) => s + t.cards.filter(Boolean).length, 0);
    document.getElementById("endStats").innerHTML = `
      <div class="statPill"><span>出陣</span>🐕 ${state.towers.length}將</div>
      <div class="statPill"><span>擊殺</span>⚔️ ${state.totalKills}</div>
      <div class="statPill"><span>獲卡</span>🃏 ${totalCards}</div>
    `;

    // 玩家暱稱登記排行榜！
    const rankBox = document.getElementById("endRankSubmit");
    if (!state.scoreSubmitted) {
      rankBox.innerHTML = `
        <input id="inpNick" class="nickInput" maxlength="12" placeholder="輸入暱稱上排行榜" value="${getSavedNick().split('"').join('')}">
        <button id="btnSubmitScore" class="primaryBtn" style="width:auto;margin-top:0;padding:0 14px;min-height:38px">🏆 登榜</button>
      `;
      document.getElementById("btnSubmitScore").onclick = () => {
        const nick = document.getElementById("inpNick").value;
        submitLeaderboardEntry(nick, finalScore, win);
        state.scoreSubmitted = true;
        rankBox.innerHTML = `<div class="stageFeat" style="width:100%;margin:0;text-align:center">✅ 已登記至【${state.stage.shortName}】排行榜！</div>`;
        showToast("🏆 戰績已寫入排行榜！");
      };
    } else {
      rankBox.innerHTML = `<div class="stageFeat" style="width:100%;margin:0;text-align:center">✅ 本局已登錄排行榜</div>`;
    }

    const actions = document.getElementById("endActions");
    actions.innerHTML = "";
    if (!win && state.waveSnapshot) {
      const bRetry = document.createElement("button");
      bRetry.className = "primaryBtn";
      bRetry.textContent = `⏪ 重打第 ${state.waveIdx + 1} 波`;
      bRetry.onclick = retryCurrentWave;
      actions.appendChild(bRetry);
    }
    if (win && !state.endlessMode) {
      const bEnd = document.createElement("button");
      bEnd.className = "primaryBtn weaponBtn w-t4";
      bEnd.textContent = "♾️ 繼續無盡試煉衝分（第 16 波起）";
      bEnd.onclick = () => {
        endOverlay.classList.add("hidden");
        state.endlessMode = true;
        state.scoreSubmitted = false;
        state.phase = "prep";
        state.waveIdx = state.stage.waves.length;
        settleWaveReward(false);
        updateHud(); autoSave();
        openRelicChoiceModal(15);
      };
      actions.appendChild(bEnd);
    }
    const nextStageObj = STAGES.find(s => s.index === state.stage.index + 1 && isStageUnlocked(s));
    if (win && nextStageObj) {
      if (newlyUnlocked) showToast(`🔓 已解鎖新關卡：${newlyUnlocked.name}！`, "cardDrop");
      const bNext = document.createElement("button");
      bNext.className = "primaryBtn";
      bNext.textContent = `🔓 進入下一關：${nextStageObj.shortName}`;
      bNext.onclick = () => startStage(nextStageObj.id);
      actions.appendChild(bNext);
    }
    const bLb = document.createElement("button");
    bLb.className = "primaryBtn secondary";
    bLb.textContent = "🏆 查看排行榜";
    bLb.onclick = () => { endOverlay.classList.add("hidden"); openLeaderboardModal(); };
    actions.appendChild(bLb);

    const bRestart = document.createElement("button");
    bRestart.className = "primaryBtn secondary";
    bRestart.textContent = "🔄 重玩本關";
    bRestart.onclick = () => startStage(state.stageId);
    actions.appendChild(bRestart);
  }

  // =========================================================
  // HUD 與極簡軍帳 UI
  // =========================================================
  function renderBondBar() {
    const btn = document.getElementById("btnBondSummary");
    const pop = document.getElementById("bondPopover");
    if (!btn || !pop) return;
    const n = state.activeBonds.length;
    if (n === 0) { btn.classList.add("hidden"); pop.classList.add("hidden"); return; }
    btn.classList.remove("hidden");
    const open = !pop.classList.contains("hidden");
    btn.textContent = `✨${n}羈絆`;
    pop.innerHTML = state.activeBonds
      .map(b => `<div class="popBondItem ${b.gold ? "goldLink" : ""}">${b.text}</div>`).join("");
  }

  function updateHud() {
    const stTag = document.getElementById("stageNameShort");
    if (stTag) stTag.textContent = `📍 ${state.stage.shortName}`;

    const curGold = Math.floor(state.gold);
    const goldEl = document.getElementById("valGold");
    if (goldEl) {
      goldEl.textContent = curGold;
      if (state.lastHudGold !== -1 && state.lastHudGold !== curGold) {
        const p = goldEl.parentElement;
        if (p) { p.classList.remove("pop"); void p.offsetWidth; p.classList.add("pop"); }
      }
      state.lastHudGold = curGold;
    }

    const hpEl = document.getElementById("valHp");
    if (hpEl) {
      hpEl.textContent = state.hp;
      const hpBox = hpEl.parentElement;
      if (hpBox) {
        hpBox.classList.toggle("danger", state.hp <= 5);
        if (state.lastHudHp !== -1 && state.lastHudHp !== state.hp) {
          hpBox.classList.remove("pop"); void hpBox.offsetWidth; hpBox.classList.add("pop");
        }
      }
      state.lastHudHp = state.hp;
    }

    document.getElementById("valWave").textContent = state.endlessMode ? `♾️${state.waveIdx + 1}` : `${state.waveIdx + 1}/${state.stage.waves.length}`;
    const scEl = document.getElementById("valScore");
    if (scEl) scEl.textContent = Math.round(state.score || 0).toLocaleString();

    const { gain } = calcInterestPreview();
    const ep = document.getElementById("econPill");
    if (ep) ep.textContent = state.leakedThisWave ? `⚠️+🍖${gain}` : `🔥${state.streak} +🍖${gain}`;

    const relicBtn = document.getElementById("btnRelicBag");
    if (relicBtn) {
      if (state.relics.length > 0) {
        relicBtn.classList.remove("hidden");
        relicBtn.textContent = `🎴${state.relics.length}`;
      } else relicBtn.classList.add("hidden");
    }

    // 卡片背包快捷鈕
    const bagBtn = document.getElementById("btnCardBag");
    const eqCount = state.towers.reduce((s, t) => s + t.cards.filter(Boolean).length, 0);
    if (bagBtn) {
      if (state.cardBag.length > 0 || eqCount > 0) {
        bagBtn.classList.remove("hidden");
        bagBtn.textContent = `🃏${state.cardBag.length}`;
        const hasOpenSlot = state.cardBag.length > 0 && state.towers.some(t => !t.cards[0] || !t.cards[1]);
        bagBtn.classList.toggle("hasEmptySlot", hasOpenSlot);
      } else {
        bagBtn.classList.add("hidden");
      }
    }

    // 🔥 一鍵全軍齊放鈕：當場上有敵人且至少 1 位犬將滿怒時亮起！
    const ultAllBtn = document.getElementById("btnUltAll");
    if (ultAllBtn) {
      const readyCnt = state.enemies.length > 0
        ? state.towers.filter(t => (t.rage || 0) >= 100).length
        : 0;
      if (readyCnt > 0 && state.phase === "battle") {
        ultAllBtn.classList.remove("hidden");
        ultAllBtn.textContent = `🔥 全軍齊放(${readyCnt})`;
      } else {
        ultAllBtn.classList.add("hidden");
      }
    }

    const wBtn = document.getElementById("btnWarnSummary");
    if (wBtn) {
      const icons = [];
      const nextWave = getWaveDef(state.waveIdx);
      if (nextWave) {
        const types = new Set(nextWave.groups.map(g => g.t));
        if (types.has("boss_tiger") || types.has("boss_dryer") || types.has("boss_clipper") || types.has("boss_vet")) icons.push("👑");
        if (types.has("boar") || types.has("clipper")) icons.push("🐗");
        if (types.has("raccoon") || types.has("shield")) icons.push("🦝");
        if (types.has("cat") || types.has("assassin")) icons.push("🐱");
        if (types.has("fox") || types.has("medic")) icons.push("🦊");
      }
      if (state.stage.mechanicType === "snow") icons.push("❄️");
      if (icons.length) {
        wBtn.classList.remove("hidden");
        wBtn.classList.toggle("ice", state.stage.mechanicType === "snow");
        wBtn.textContent = `⚠️${icons.join("")}`;
      } else wBtn.classList.add("hidden");
    }

    const btnSnack = document.getElementById("btnSnack");
    const snackMain = document.getElementById("snackMain");
    const snackSub = document.getElementById("snackCdText");
    if (state.snackTimer > 0) {
      btnSnack.disabled = true; snackMain.textContent = `🔥 ${state.snackTimer.toFixed(1)}s`; snackSub.textContent = "狂熱中";
    } else if (state.snackCd > 0) {
      btnSnack.disabled = true; snackMain.textContent = `🥩 ${Math.ceil(state.snackCd)}s`; snackSub.textContent = "冷卻中";
    } else {
      btnSnack.disabled = false; snackMain.textContent = "🥩 灑肉乾"; snackSub.textContent = "破隱+55%速";
    }

    const btnWave = document.getElementById("btnNextWave");
    const wMain = document.getElementById("nextWaveMain");
    const wSub = document.getElementById("nextWaveSub");
    const earlyBonus = calcEarlyBonus();

    if (state.phase === "prep") {
      btnWave.disabled = false; btnWave.className = "actBtn start";
      wMain.textContent = `⚔️ 第 ${state.waveIdx + 1} 波`;
      if (state.autoWave && state.autoWaveTimer > 0) {
        wSub.textContent = `🔁 ${state.autoWaveTimer.toFixed(1)}s 自動開戰`;
        wSub.classList.remove("hidden");
      } else {
        wSub.classList.add("hidden");
      }
    } else if (earlyBonus > 0) {
      btnWave.disabled = false; btnWave.className = "actBtn early";
      wMain.textContent = `⚡ 提前第 ${state.waveIdx + 2} 波`;
      wSub.textContent = `+🍖${earlyBonus}`;
      wSub.classList.remove("hidden");
    } else {
      btnWave.disabled = true; btnWave.className = "actBtn start";
      wMain.textContent = `⚔️ 剩 ${state.spawnQueue.length + state.enemies.length} 敵`;
      wSub.classList.add("hidden");
    }
  }

  function openPadDrawer(padId) {
    state.selectedPadId = padId;
    state.pickingSlotIdx = null;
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
    state.selectedPadId = null;
    state.pickingSlotIdx = null;
    if (!keepMove) cancelMoveMode();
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
    drawerTitle.textContent = `軍帳司令台・${state.stage.shortName}`;
    drawerSub.textContent = `已派 ${state.towers.length}/${state.stage.pads.length} 將｜點石座一鍵佈陣`;

    const sorted = [...state.towers].sort((a, b) => (b.hasPendingSkill ? 1 : 0) - (a.hasPendingSkill ? 1 : 0) || b.level - a.level || b.totalDmg - a.totalDmg);
    drawerBody.innerHTML = `
      <div class="ovSummary">
        <div class="statPill"><span>積分</span>🏆${Math.round(state.score).toLocaleString()}</div>
        <div class="statPill"><span>擊殺</span>⚔️${state.totalKills}</div>
        <div class="statPill"><span>背包卡</span>🃏${state.cardBag.length}</div>
      </div>
      <div class="ovQuickRow">
        <button id="ovBtnLb" class="ovQuickBtn">🏆 排行</button>
        <button id="ovBtnBag" class="ovQuickBtn">🃏 卡片</button>
        <button id="ovBtnDps" class="ovQuickBtn">📊 DPS</button>
      </div>
      <div class="secLabel"><span>🐕 場上大軍（點此快速選取）</span><span>${state.towers.length} 位</span></div>
      ${sorted.length === 0
        ? `<div class="stageFeat" style="text-align:center">點左側地圖任意 <b>+</b> 石座立即部署犬將！</div>`
        : sorted.map(t => {
            const h = HEROES[t.heroId];
            const rage = Math.min(100, Math.round(t.rage || 0));
            return `
              <div class="ovHeroRow ${t.hasPendingSkill ? "pending" : ""}" data-ov-pid="${t.padId}">
                <img class="heroThumb" style="width:36px;height:36px" src="${ART.getPortrait(t.heroId, "hero", t.level)}" alt="${h.name}">
                <div style="flex:1;min-width:0">
                  <div style="display:flex;justify-content:space-between;align-items:center">
                    <b style="font-size:12px">${h.name} Lv.${t.level} ${t.hasPendingSkill ? "🌟" : ""}</b>
                    <span style="font-size:10.5px;font-weight:800;color:#8a5508">T${t.weaponTier || 0} · ⚡${rage}%</span>
                  </div>
                  <div style="font-size:10px;color:#556051">${h.weapons[t.weaponTier || 0]} · 殺 ${t.kills}</div>
                </div>
              </div>
            `;
          }).join("")}
    `;
    const b1 = document.getElementById("ovBtnLb"); if (b1) b1.onclick = openLeaderboardModal;
    const b2 = document.getElementById("ovBtnBag"); if (b2) b2.onclick = openCardBagModal;
    const b3 = document.getElementById("ovBtnDps"); if (b3) b3.onclick = openDpsDrawer;
    drawerBody.querySelectorAll("[data-ov-pid]").forEach(el => {
      el.onclick = () => openPadDrawer(Number(el.dataset.ovPid));
    });
  }

  function renderDrawer() {
    if (state.drawerMode === "overview") { renderOverviewPanel(); return; }
    if (state.drawerMode === "dps") { renderDpsPanel(); return; }
    if (state.drawerMode !== "pad" || state.selectedPadId === null) return;

    const pad = state.stage.pads[state.selectedPadId];
    if (!pad) return;
    const tower = state.towers.find(t => t.padId === pad.id);

    // 1. 空石座：點一下直接部署並自動收合回主畫面（零多餘確認步驟！）
    if (!tower) {
      drawerTitle.textContent = `一鍵部署 · #${pad.id + 1}`;
      drawerSub.textContent = "點擊直接上陣並返回戰場";

      drawerBody.innerHTML = `
        <div class="heroGrid">
          ${Object.values(HEROES).map(h => `
            <button class="heroCard instantCard ${state.gold < h.cost ? "cantAfford" : ""}" data-build-hid="${h.id}">
              <div class="heroCardTop">
                <img class="heroThumb" src="${ART.getPortrait(h.id, "hero", 1)}" alt="${h.name}">
                <div class="heroMeta">
                  <div class="heroTopLine">
                    <span class="heroName">${h.name}</span>
                    <span class="heroCost">🍖${h.cost}</span>
                  </div>
                  <div class="heroTag">${h.tag}</div>
                </div>
              </div>
              <div class="heroMiniStats">
                <span>⚔️${h.dmg}</span><span>⚡${h.rate}</span><span>🎯${h.range}</span>
              </div>
            </button>
          `).join("")}
        </div>
      `;

      drawerBody.querySelectorAll("[data-build-hid]").forEach(btn => {
        btn.onclick = () => {
          const h = HEROES[btn.dataset.buildHid];
          if (!h) return;
          if (state.gold < h.cost) {
            showToast(`肉乾不足（需 🍖${h.cost}）`);
            return;
          }
          state.gold -= h.cost;
          state.towers.push(createTowerInstance(pad, h.id));
          recalcBondsAndStats();
          playSfx("build");
          addRing(pad.x, pad.y, 68, "#ffe28a", 4);
          updateHud();
          autoSave();
          closeDrawer(); // 部署完直接回到主畫面！
        };
      });
      return;
    }

    // 2. 已部署犬將：實戰 EXP 升等（Lv.3/6/9 技能2選1） + 花肉乾買專屬神兵（T1~T4） + RO雙卡槽
    const h = HEROES[tower.heroId];
    const curTier = tower.weaponTier || 0;
    const nextWt = curTier < WEAPON_TIERS.length - 1 ? WEAPON_TIERS[curTier + 1] : null;
    const curWName = h.weapons[curTier] || "凡鐵";
    const nextWName = nextWt ? (h.weapons[nextWt.tier] || nextWt.label) : "";

    const needExp = EXP_TABLE[tower.level] || 999999;
    const expPct = tower.level >= ECON.maxLevel ? 100 : Math.min(100, Math.round(((tower.exp || 0) / needExp) * 100));
    const expHtml = tower.level >= ECON.maxLevel
      ? `<div class="expWrap"><div class="expBarTrack"><div class="expBarFill" style="width:100%"></div></div><span class="expTxt">MAX Lv.10</span></div>`
      : `<div class="expWrap"><div class="expBarTrack"><div class="expBarFill" style="width:${expPct}%"></div></div><span class="expTxt">打怪升等 ${Math.round(tower.exp || 0)}/${needExp}</span></div>`;

    const refundGold = Math.round(tower.spent * (!tower.fought ? 1.0 : 0.8));
    const moveText = state.phase === "prep" ? "🔄 移位" : `🔄 🍖${ECON.moveCostBattle}`;

    drawerTitle.textContent = `${h.fullName} Lv.${tower.level}`;
    drawerSub.textContent = `#${pad.id + 1} · ${h.combo}`;

    const buffsHtml = tower.buffs.length
      ? `<div class="buffList">${tower.buffs.map(b => `<span class="buffChip ${b.cls}">${b.text}</span>`).join("")}</div>`
      : "";

    // 📘 升級天賦（被動：Lv.3 / Lv.6 / Lv.9 免費 2 選 1，與無雙主動大招徹底分區！）
    const pendingLv = getNextPendingSkillLv(tower);
    const pickedTags = [3, 6, 9]
      .filter(lv => tower.skills && tower.skills[lv] && h.skills[lv])
      .map(lv => {
        const sk = h.skills[lv][tower.skills[lv]];
        return `<span class="talentTag">Lv.${lv} ${sk.name}（${sk.stat}）</span>`;
      }).join("");
    let talentSectionHtml = "";
    if (pendingLv && h.skills && h.skills[pendingLv]) {
      const pair = h.skills[pendingLv];
      talentSectionHtml = `
        <div class="talentSection">
          <div class="talentHeader"><span>📘 升級天賦（被動・免費2選1）</span><span>Lv.${pendingLv}解鎖</span></div>
          <div class="talentPickRow">
            <button class="talentBtn" data-sk-lv="${pendingLv}" data-sk-ch="A"><b>${pair.A.name}</b><span>${pair.A.stat}</span></button>
            <button class="talentBtn" data-sk-lv="${pendingLv}" data-sk-ch="B"><b>${pair.B.name}</b><span>${pair.B.stat}</span></button>
          </div>
          ${pickedTags ? `<div class="talentDoneList" style="margin-top:5px">${pickedTags}</div>` : ""}
        </div>
      `;
    } else {
      const nextLvHint = tower.level < 3 ? "Lv.3" : tower.level < 6 ? "Lv.6" : tower.level < 9 ? "Lv.9" : "全解鎖";
      talentSectionHtml = `
        <div class="talentSection">
          <div class="talentHeader"><span>📘 升級天賦（被動）</span><span class="talentHint">${nextLvHint === "全解鎖" ? "已全習得" : nextLvHint + " 解鎖新天賦"}</span></div>
          ${pickedTags ? `<div class="talentDoneList">${pickedTags}</div>` : `<div class="talentHint">打怪升至 Lv.3 / 6 / 9 解鎖永久被動強化</div>`}
        </div>
      `;
    }

    // 武器雙卡槽 HTML
    const renderSlot = (idx) => {
      const cid = tower.cards[idx];
      if (!cid || !CARDS[cid]) {
        const hint = state.cardBag.length > 0 ? `+ 插卡 (${state.cardBag.length})` : "+ 空卡槽";
        return `<button class="cardSlot" data-slot="${idx}"><span class="slotEmpty">${hint}</span></button>`;
      }
      const c = CARDS[cid];
      return `
        <div class="cardSlot filled r-${c.rarity}" data-slot="${idx}">
          <div class="slotMain">
            <div class="slotName">${c.icon} ${c.name}</div>
            <div class="slotStat">${c.stat}</div>
          </div>
          <button class="slotRemove" data-rm-slot="${idx}" title="卸下">✕</button>
        </div>
      `;
    };

    let cardPickerHtml = "";
    if (state.pickingSlotIdx !== null) {
      if (state.cardBag.length === 0) {
        cardPickerHtml = `<div class="cardPickBox" style="text-align:center;font-size:11.5px;font-weight:700;color:#6b5c42">背包尚無卡片（擊殺特種怪／頭目掉落）</div>`;
      } else {
        const counts = {};
        state.cardBag.forEach(cid => { counts[cid] = (counts[cid] || 0) + 1; });
        cardPickerHtml = `
          <div class="cardPickBox">
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;font-weight:900;color:#5b1d8f">
              <span>🃏 插入槽位 ${state.pickingSlotIdx + 1}</span>
              <button id="btnClosePick" style="border:none;background:none;font-weight:900;color:#a3251e;cursor:pointer">✕</button>
            </div>
            <div class="cardPickGrid">
              ${Object.entries(counts).map(([cid, cnt]) => {
                const c = CARDS[cid];
                return `
                  <button class="cardPickItem r-${c.rarity}" data-pick-cid="${cid}">
                    <div class="slotName">${c.icon} ${c.name} ×${cnt}</div>
                    <div class="slotStat">${c.stat}</div>
                  </button>
                `;
              }).join("")}
            </div>
          </div>
        `;
      }
    }

    const nextCost = nextWt ? getWeaponCost(nextWt) : 0;
    const rageVal = Math.min(100, Math.round(tower.rage || 0));
    const ultReady = rageVal >= 100;

    drawerBody.innerHTML = `
      <div class="towerTopRow">
        <img class="towerAvatar" src="${ART.getPortrait(tower.heroId, "hero", tower.level)}" alt="${h.name}">
        <div style="flex:1;min-width:0">
          <div class="statStrip">
            <div class="statPill"><span>攻擊</span>⚔️${Math.round(tower.effDmg)}</div>
            <div class="statPill"><span>攻速</span>⚡${tower.effRate.toFixed(2)}</div>
            <div class="statPill"><span>射程</span>🎯${Math.round(tower.effRange)}</div>
            <div class="statPill"><span>暴擊</span>💥${Math.round(tower.effCrit * 100)}%</div>
          </div>
          ${expHtml}
          ${buffsHtml}
        </div>
      </div>

      <div class="weaponBar">
        <span>🗡️ <b>${curWName}</b>（T${curTier}/4）</span>
        <span>${nextWt ? nextWt.stat : "👑 頂階神兵"}</span>
      </div>

      <div class="actionRow3">
        ${nextWt
          ? `<button id="btnBuyWeapon" class="primaryBtn weaponBtn w-t${nextWt.tier}" ${state.gold < nextCost ? "disabled" : ""}>🗡️ ${nextWName} 🍖${nextCost}</button>`
          : `<button class="primaryBtn weaponBtn w-t4" disabled>👑 神兵頂階</button>`}
        <button id="btnMoveTower" class="primaryBtn moveBtn">${hasRelic("r_swiftmv") ? "🔄 移位(免)" : moveText}</button>
        <button id="btnSell" class="primaryBtn danger">♻️ +🍖${refundGold}</button>
      </div>

      ${talentSectionHtml}

      <div class="ultSection">
        <div class="ultSectionHead">
          <span>🔥 無雙必殺（主動大招）</span>
          <div style="display:flex;gap:4px">
            ${(tower.ultChoice && h.ults) ? `<button id="btnSwitchUlt" class="ultSwitchBtn">切換</button>` : ""}
            <button id="btnToggleAutoUlt" class="ultModeBtn m-${state.autoUltMode}">${state.autoUltMode === "boss" ? "👑 僅對王開" : state.autoUltMode === "auto" ? "⚡ 自動開" : "✋ 手動開"}</button>
          </div>
        </div>
        ${(!tower.ultChoice && h.ults) ? `
          <div class="ultPickRow">
            <button class="ultPickBtn" data-ult-ch="A"><b>${h.ults.A.name}</b><span>${h.ults.A.stat}</span></button>
            <button class="ultPickBtn" data-ult-ch="B"><b>${h.ults.B.name}</b><span>${h.ults.B.stat}</span></button>
          </div>
        ` : `
          <div style="font-size:12px;font-weight:900;color:#fff4c2">${(h.ults && h.ults[tower.ultChoice || "A"] ? h.ults[tower.ultChoice || "A"] : h.ult).name}</div>
          <div class="ultDesc">${(h.ults && h.ults[tower.ultChoice || "A"] ? h.ults[tower.ultChoice || "A"] : h.ult).stat}</div>
        `}
        <div class="ultRow">
          <div class="ultBarTrack"><div class="ultBarFill ${ultReady ? "ready" : ""}" style="width:${rageVal}%"></div></div>
          <button id="btnCastUlt" class="ultCastBtn" ${ultReady ? "" : "disabled"}>${ultReady ? "🔥 釋放!" : rageVal + "%"}</button>
        </div>
      </div>

      <div class="secLabel"><span>🃏 武器雙卡槽</span><span>背包 ${state.cardBag.length}</span></div>
      <div class="cardSlotRow">
        ${renderSlot(0)}
        ${renderSlot(1)}
      </div>
      ${cardPickerHtml}
    `;

    // 購買專屬神兵
    const bWpn = document.getElementById("btnBuyWeapon");
    if (bWpn && nextWt) {
      bWpn.onclick = () => {
        if (state.gold < nextCost) return;
        state.gold -= nextCost;
        tower.spent += nextCost;
        tower.weaponTier = nextWt.tier;
        recalcBondsAndStats();
        playSfx("build");
        addRing(tower.x, tower.y, 74, nextWt.tier >= 4 ? "#ff6b78" : "#ffe066", 4.5);
        showToast(`🗡️ ${h.name} 裝備【${nextWName}】！`);
        updateHud(); renderDrawer(); autoSave();
      };
    }

    // 奧義施放 & 自動開關
    const bCast = document.getElementById("btnCastUlt");
    if (bCast) bCast.onclick = () => { if (castUltimate(tower)) closeDrawer(); };
    drawerBody.querySelectorAll("[data-ult-ch]").forEach(btn => {
      btn.onclick = () => {
        tower.ultChoice = btn.dataset.ultCh;
        playSfx("card");
        const chosen = h.ults[tower.ultChoice];
        showToast(`⚡ ${h.name} 裝備無雙【${chosen.name}】！`);
        renderDrawer(); autoSave();
      };
    });
    const bSwUlt = document.getElementById("btnSwitchUlt");
    if (bSwUlt) bSwUlt.onclick = () => { tower.ultChoice = null; renderDrawer(); autoSave(); };
    const bAutoU = document.getElementById("btnToggleAutoUlt");
    if (bAutoU) bAutoU.onclick = () => cycleAutoUltMode();

    // 選擇 Lv.3 / Lv.6 / Lv.9 技能 2 選 1
    drawerBody.querySelectorAll("[data-sk-lv]").forEach(btn => {
      btn.onclick = () => {
        const lv = Number(btn.dataset.skLv);
        const ch = btn.dataset.skCh;
        tower.skills[lv] = ch;
        recalcBondsAndStats();
        playSfx("card");
        addRing(tower.x, tower.y, 78, "#7cf2c0", 4.5);
        showToast(`🌟 ${h.name} 習得【${h.skills[lv][ch].name}】！`);
        updateHud(); renderDrawer(); autoSave();
      };
    });

    document.getElementById("btnMoveTower").onclick = () => enterMoveMode(tower.id);

    drawerBody.querySelectorAll("[data-rm-slot]").forEach(btn => {
      btn.onclick = (e) => { e.stopPropagation(); unequipCardFromTower(tower, Number(btn.dataset.rmSlot)); };
    });
    drawerBody.querySelectorAll("[data-slot]").forEach(el => {
      el.onclick = () => {
        const idx = Number(el.dataset.slot);
        state.pickingSlotIdx = state.pickingSlotIdx === idx ? null : idx;
        renderDrawer();
      };
    });
    const bClosePick = document.getElementById("btnClosePick");
    if (bClosePick) bClosePick.onclick = () => { state.pickingSlotIdx = null; renderDrawer(); };
    drawerBody.querySelectorAll("[data-pick-cid]").forEach(btn => {
      btn.onclick = () => equipCardToTower(tower, state.pickingSlotIdx, btn.dataset.pickCid);
    });

    document.getElementById("btnSell").onclick = () => {
      let returned = 0;
      for (let i = 0; i < 2; i++) {
        if (tower.cards[i]) { state.cardBag.push(tower.cards[i]); returned++; }
      }
      state.gold += refundGold;
      state.towers = state.towers.filter(x => x.id !== tower.id);
      recalcBondsAndStats(); playSfx("coin");
      showToast(`♻️ +🍖${refundGold}` + (returned ? `（退回 ${returned} 張卡）` : ""));
      updateHud(); closeDrawer(); autoSave();
    };
  }

  function renderDpsPanel() {
    drawerTitle.textContent = "📊 戰報 DPS";
    drawerSub.textContent = "點列表鎖定塔座";

    const list = state.towers.map(t => {
      const val = state.dpsScope === "wave" ? t.waveDmg : t.totalDmg;
      const dps5 = t.recentHits.reduce((s, x) => s + x.dmg, 0) / 5;
      return { t, val, dps5 };
    }).sort((a, b) => b.val - a.val);

    const sum = list.reduce((s, x) => s + x.val, 0) || 1;
    const avg = sum / Math.max(1, list.length);

    drawerBody.innerHTML = `
      <div class="dpsTabs">
        <button class="dpsTab ${state.dpsScope === "wave" ? "active" : ""}" data-sc="wave">本波</button>
        <button class="dpsTab ${state.dpsScope === "total" ? "active" : ""}" data-sc="total">整局</button>
      </div>
      ${list.length === 0 ? `<div style="text-align:center;padding:18px;color:#6a7064;font-size:12px">尚未部署犬將</div>` : list.map((row, idx) => {
        const h = HEROES[row.t.heroId];
        const pct = Math.round((row.val / sum) * 100);
        const isMvp = idx === 0 && row.val > 0;
        const isSlack = row.t.heroId !== "liubei" && sum > 450 && row.val < avg * 0.30;
        return `
          <div class="dpsRow" data-pid="${row.t.padId}">
            <img class="heroThumb" style="width:38px;height:38px" src="${ART.getPortrait(row.t.heroId, "hero", row.t.level)}" alt="${h.name}">
            <div style="flex:1;min-width:0">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
                <b style="font-size:12.5px">${h.name} Lv.${row.t.level} ${isMvp ? '<span class="tagMvp">MVP</span>' : ""} ${isSlack ? '<span class="tagSlack">划水</span>' : ""}</b>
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
    drawerBody.querySelectorAll(".dpsRow").forEach(el => { el.onclick = () => openPadDrawer(Number(el.dataset.pid)); });
  }

  // =========================================================
  // 極簡彈窗（關卡 / 卡片背包 / 圖鑑 / 存檔）
  // =========================================================
  function openLeaderboardModal(skipFetch) {
    if (CLOUD_LB_URL && !skipFetch) syncCloudLeaderboard(true);
    modalTitle.textContent = CLOUD_LB_URL ? "🏆 武聖全球即時排行榜" : "🏆 武聖積分排行榜";
    const isEndlessTab = state.lbTab === "endless";
    const list = leaderboard.filter(x => isEndlessTab ? x.endless : !x.endless).slice(0, 15);
    const statusTxt = CLOUD_LB_URL
      ? (cloudLbLoading ? "⏳ 同步雲端戰績中…" : "🌐 已連線雲端即時排行")
      : "本機紀錄（填入 Apps Script 網址即開啟雲端連線）";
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
    modalBody.querySelectorAll("[data-lbt]").forEach(btn => {
      btn.onclick = () => { state.lbTab = btn.dataset.lbt; openLeaderboardModal(); };
    });
    modalOverlay.classList.remove("hidden");
  }

  function openStageModal() {
    const unlockedCnt = STAGES.filter(st => isStageUnlocked(st)).length;
    modalTitle.textContent = `🗺️ 關卡總覽（已解鎖 ${unlockedCnt}/${STAGES.length} 關）`;
    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;margin-bottom:8px;text-align:center">
        🚩 通關規則：過完目前關卡（第 15 波），即可解鎖並進入下一關！
      </div>
      ${STAGES.map(st => {
        const unlocked = isStageUnlocked(st);
        const stars = campaign.stars[st.id] || 0;
        const isCur = st.id === state.stageId;
        const prev = STAGES.find(s => s.index === st.index - 1);
        const starStr = unlocked ? ("⭐".repeat(stars) + "☆".repeat(3 - stars)) : "🔒 未解鎖";
        return `
          <div class="stageCard ${isCur && unlocked ? "current" : ""} ${!unlocked ? "locked" : ""}">
            <div class="stageCardTop">
              <div class="stageCardTitle">${st.name}</div>
              <div style="font-size:12.5px;font-weight:900">${starStr}</div>
            </div>
            <div class="stageFeat ${st.mechanicType === "snow" ? "ice" : ""}">${st.mechanicLabel}</div>
            ${unlocked
              ? `<button class="primaryBtn" style="min-height:36px" data-sid="${st.id}">${isCur && (state.towers.length > 0 || state.waveIdx > 0) ? "🔄 重開本關" : "⚔️ 出征挑戰"}</button>`
              : `<div class="stageLockNote">🔒 需先通關「${prev ? prev.shortName : "上一關"}」方可解鎖</div>`}
          </div>
        `;
      }).join("")}
    `;
    modalBody.querySelectorAll("[data-sid]").forEach(btn => {
      btn.onclick = () => {
        const st = DATA.getStage(btn.dataset.sid);
        if (!isStageUnlocked(st)) { showToast("🔒 請先通關前一關！"); return; }
        startStage(st.id);
        dismissTitleScreen();
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  function openRelicChoiceModal(clearedWaveNum) {
    const pool = RELICS.filter(r => !state.relics.includes(r.id));
    if (!pool.length) return;
    // 洗牌抽 3 張不重複主公錦囊
    const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
    modalTitle.textContent = `🎴 第 ${clearedWaveNum} 波通關・主公錦囊 3 選 1`;
    modalBody.innerHTML = `
      <div class="relicPickList">
        ${shuffled.map(r => `
          <button class="relicChoiceCard" data-rid="${r.id}">
            <div class="relicIco">${r.icon}</div>
            <div class="relicMeta">
              <b>${r.name}</b>
              <span>${r.stat}</span>
            </div>
          </button>
        `).join("")}
      </div>
    `;
    modalBody.querySelectorAll("[data-rid]").forEach(btn => {
      btn.onclick = () => {
        const rid = btn.dataset.rid;
        const r = RELICS.find(x => x.id === rid);
        if (!r) return;
        state.relics.push(rid);
        if (rid === "r_rich") state.gold += 120;
        if (rid === "r_lucky") {
          const rares = Object.values(CARDS).filter(c => c.rarity === "rare");
          const gift = rares[Math.floor(Math.random() * rares.length)];
          if (gift) { state.cardBag.push(gift.id); showToast(`🃏 幸運贈禮：【${gift.name}】`, "cardDrop"); }
        }
        recalcBondsAndStats();
        playSfx("card");
        modalOverlay.classList.add("hidden");
        showToast(`🎴 獲得錦囊【${r.name}】！`, "cardDrop");
        updateHud(); autoSave();
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  function openRelicBagModal() {
    modalTitle.textContent = `🎴 已獲得主公錦囊（${state.relics.length}）`;
    modalBody.innerHTML = state.relics.length === 0
      ? `<div style="text-align:center;padding:18px;font-size:12.5px;color:#686f62">擊敗第 5 / 10 / 15 波頭目可 3 選 1 領取！</div>`
      : `<div class="relicPickList">${state.relics.map(rid => {
          const r = RELICS.find(x => x.id === rid);
          return r ? `<div class="relicChoiceCard" style="cursor:default"><div class="relicIco">${r.icon}</div><div class="relicMeta"><b>${r.name}</b><span>${r.stat}</span></div></div>` : "";
        }).join("")}</div>`;
    modalOverlay.classList.remove("hidden");
  }

  function openCardBagModal() {
    modalTitle.textContent = `🃏 怪物卡片背包（${state.cardBag.length}）`;
    const counts = {};
    state.cardBag.forEach(cid => { counts[cid] = (counts[cid] || 0) + 1; });
    const entries = Object.entries(counts);

    modalBody.innerHTML = `
      <div class="stageFeat" style="margin-top:0;margin-bottom:8px">點戰場犬將 → 點【武器雙卡槽】即可自由插拔！</div>
      ${entries.length === 0
        ? `<div style="text-align:center;padding:18px;font-size:12.5px;color:#686f62">背包已空（擊殺特種怪或第 5/10/15 波頭目掉落）</div>`
        : `<div class="bagGrid">${entries.map(([cid, cnt]) => {
            const c = CARDS[cid];
            return `
              <div class="bagCard r-${c.rarity}">
                <div class="slotName">${c.icon} ${c.name} ×${cnt}</div>
                <div class="slotStat" style="margin-top:3px">${c.stat}</div>
              </div>
            `;
          }).join("")}</div>`}
      <div class="secLabel" style="margin-top:12px"><span>📖 全部可掉落卡片一覽</span></div>
      <div class="bagGrid">
        ${Object.values(CARDS).map(c => `
          <div class="bagCard r-${c.rarity}" style="opacity:0.88">
            <div class="slotName">${c.icon} ${c.name}</div>
            <div class="slotStat" style="margin-top:2px">${c.stat}</div>
          </div>
        `).join("")}
      </div>
    `;
    modalOverlay.classList.remove("hidden");
  }

  function openCodexModal() {
    modalTitle.textContent = `📖 遊戲完整說明書（${APP_VERSION}）`;
    const tab = state.manualTab || "guide";
    const allEnemyKeys = Object.keys(ENEMIES);
    if (tab === "enemies" && ART.ensureSprites) {
      ART.ensureSprites(allEnemyKeys.map(k => ENEMIES[k].sprite), false, 1);
    }

    const tabsHtml = `
      <div class="manualTabs">
        <button class="manualTab ${tab === "guide" ? "active" : ""}" data-mtab="guide">📘 玩法經濟</button>
        <button class="manualTab ${tab === "heroes" ? "active" : ""}" data-mtab="heroes">🐕 六將羈絆</button>
        <button class="manualTab ${tab === "enemies" ? "active" : ""}" data-mtab="enemies">👾 敵軍頭目</button>
        <button class="manualTab ${tab === "items" ? "active" : ""}" data-mtab="items">🃏 卡片錦囊</button>
      </div>
    `;

    let bodyHtml = "";

    if (tab === "guide") {
      bodyHtml = `
        <div class="manualSec">
          <h3>⚔️ 基本操作與戰場規則</h3>
          <ul class="manualList">
            <li><b>一鍵佈陣</b>：點擊地圖上任意 <b>+</b> 翡翠石座，直接點犬將即可上陣並自動返回戰場。</li>
            <li><b>免費移防／互換</b>：點已部署犬將 → <b>🔄 移位</b>，整備期完全免費、戰鬥中花 🍖20 即可移往空座或與隊友互換位置。</li>
            <li><b>鏡頭與節奏</b>：支援單指拖曳、雙指縮放，頂欄可切換 <b>1x / 2x / 3x</b> 倍速與 <b>🔁 連續出波</b>（第 2 波起自動接戰）。</li>
            <li><b>🥩 灑肉乾</b>：全軍攻速 +55% 持續 6 秒並立即<b>全場破隱</b>（冷卻 28 秒），打黑貓刺客海或頭目衝刺時必開。</li>
            <li><b>出門霸體</b>：敵軍剛出營門 1.05 秒內具霸體保護，請將火力沿途縱深鋪設而非全擠在門口。</li>
          </ul>
        </div>

        <div class="manualSec">
          <h3>📈 養成兩條線（打怪升等 × 肉乾神兵）</h3>
          <ul class="manualList">
            <li><b>實戰升等（Lv.1～10）</b>：擊殺敵軍獲得經驗（周圍 280px 友軍共享 35% 助攻經驗），每升一級自動強化攻速與攻擊，達 <b>Lv.8 / Lv.10</b> 再啟額外質變。</li>
            <li><b>📘 升級天賦（被動・免費 2 選 1）</b>：每達 <b>Lv.3 / Lv.6 / Lv.9</b> 頭頂跳出 🌟，點進綠色天賦卡免費二選一，永久強化該犬將。</li>
            <li><b>🗡️ 專屬神兵（T1～T4）</b>：消耗肉乾依序鍛造 <b>精鋼(🍖95) → 秘銀(🍖185) → 翡翠(🍖310) → 無雙(🍖490)</b>，大幅提升攻擊、攻速、射程與暴擊。</li>
            <li><b>♻️ 撤退退費</b>：當波未參戰 100% 原價退肉乾，已參戰退 80%，身上插著的卡片會全數退回背包。</li>
          </ul>
        </div>

        <div class="manualSec">
          <h3>🔥 無雙必殺與三段自動開大</h3>
          <ul class="manualList">
            <li><b>主動大招</b>：普攻與擊殺累積怒氣至 100% 可施放；每位犬將皆可於 <b>[清場] / [斬王]</b> 兩招間自由切換。</li>
            <li><b>三段模式</b>：可在 ☰ 選單或犬將面板切換 <b>👑 僅王開大</b>（預設：平常存怒、頭目出場全軍齊放）／<b>⚡ 全自動</b>／<b>✋ 手動開大</b>。</li>
            <li><b>🔥 全軍齊放</b>：戰鬥中只要有滿怒犬將，左下角會浮現紅色齊放鈕，一指同步釋放全場滿怒大招。</li>
            <li><b>🎬 奧義提示</b>：預設以去背武將左上角吼招呈現，可於 ☰ 選單隨時開關。</li>
          </ul>
        </div>

        <div class="manualSec">
          <h3>💰 肉乾經濟、通關解鎖與排行榜</h3>
          <ul class="manualList">
            <li><b>波末利息</b>：無傷守波享 <b>8%</b> 利息（基礎上限 35，每無傷連勝 +1 波上限 +5，最高 75）；若該波漏怪則降為 <b>4%</b>（上限 18）。</li>
            <li><b>無傷與早開獎勵</b>：無傷過波額外領 <b>🍖14 + 波數×2</b>；波尾提早點「⚡提前開下一波」再賺額外肉乾與積分。</li>
            <li><b>過關解鎖制</b>：共 5 大關（每關 15 波），通關當關才能解鎖下一關；戰中無法隨意換關，可至主畫面挑戰已解鎖關卡。</li>
            <li><b>♾️ 無盡試煉與評級</b>：通關第 15 波後可續戰無盡試煉（積分雙倍），結算依積分評定 <b>S+ / S / A / B / C</b> 並同步至全球即時排行榜。</li>
            <li><b>💾 自動存檔與追版</b>：系統每波自動存檔，亦可匯出序號跨裝置載入；每次開啟桌面 App 皆自動檢查並更新至最新版。</li>
          </ul>
        </div>

        <div class="manualSec">
          <h3>🗺️ 五大關卡地形特色</h3>
          <ul class="manualList">
            ${STAGES.map(st => `<li><b>${st.name}</b>：${st.mechanicLabel}</li>`).join("")}
          </ul>
        </div>
      `;
    } else if (tab === "heroes") {
      bodyHtml = `
        <div class="manualSec">
          <h3>✨ 四大陣型羈絆（鄰位距離 ≤ 170px 觸發金線）</h3>
          <ul class="manualList">
            <li><b>🍑 桃園結義 / 桃園金絆</b>：場上同時有 關羽＋張飛＋劉備 攻+12%；若彼此相鄰升級為金絆 <b>攻+20%、暴+10%</b>，並強化關羽青龍連攜與張飛破隱吼。</li>
            <li><b>🐯 蜀漢虎將</b>：關羽、趙雲、張飛 任兩人相鄰，獲得 <b>攻速+14%、碎盾傷害+25%</b>。</li>
            <li><b>⚡ 臥龍神算</b>：諸葛亮與任一友軍相鄰，諸葛雷傷 +20%、鄰位友軍觸發 <b>引雷連攜傷害 +35%</b>。</li>
            <li><b>⚔️ 奉先鼓舞 / 🔥 獨行無雙</b>：呂布鄰近劉備獲得 <b>斬殺線升至 25%</b>；若周圍完全獨行則獲得 <b>攻速 +25%</b>。</li>
          </ul>
        </div>

        <div class="manualSec">
          <h3>🔗 四大實戰連攜核心</h3>
          <ul class="manualList">
            <li><b>🐉 關羽武聖雙破</b>：普攻同時破除 <b>60% 物防＋35% 魔抗</b>，讓趙雲／張飛打破甲目標 +25% 傷，也讓諸葛打高魔抗怪痛超多。</li>
            <li><b>👁️ 諸葛感電引雷</b>：天雷掛上感電後，任一物理將命中即引爆範圍引雷（傷害與經驗由兩人平分）。</li>
            <li><b>⚡ 趙雲碎盾 → ⚔️ 呂布追擊</b>：任何護盾被打破瞬間，全場呂布自動從天降下真實傷害畫戟補刀。</li>
            <li><b>✨ 劉備仁德光環</b>：覆蓋範圍內友軍 <b>攻+22%～50% / 速+16%～34%</b>，且擊殺額外掉肉乾與助攻經驗。</li>
          </ul>
        </div>

        ${Object.values(HEROES).map(h => `
          <div class="manualHeroCard">
            <div class="manualHeroTop">
              <img class="codexImg" src="${ART.getPortrait(h.id, "hero", 1)}" alt="${h.name}">
              <div class="manualHeroMeta">
                <h4>${h.fullName} <span style="font-size:11px;color:#9c6208">🍖${h.cost}</span></h4>
                <div class="manualHeroSub">${h.tag} · ${h.combo}</div>
                <div class="manualBadgeRow">
                  <span class="mPill">⚔️攻 ${h.dmg}</span>
                  <span class="mPill jade">⚡速 ${h.rate}</span>
                  <span class="mPill blue">🎯程 ${h.range}</span>
                  <span class="mPill red">💥暴 ${Math.round(h.crit * 100)}%</span>
                </div>
              </div>
            </div>
            <div class="manualHeroGrid">
              <div>📘 <b>升級天賦</b>：Lv.3 ${h.skills[3].A.name}/${h.skills[3].B.name} · Lv.6 ${h.skills[6].A.name}/${h.skills[6].B.name} · Lv.9 ${h.skills[9].A.name}/${h.skills[9].B.name}</div>
              <div>🔥 <b>無雙必殺</b>：${h.ults.A.name}（${h.ults.A.stat}）／ ${h.ults.B.name}（${h.ults.B.stat}）</div>
            </div>
          </div>
        `).join("")}
      `;
    } else if (tab === "enemies") {
      bodyHtml = `
        <div class="manualSec">
          <h3>🛡️ 敵軍特殊機制與控場抗性</h3>
          <ul class="manualList">
            <li><b>解暈免控霸體</b>：小怪解暈後獲 <b>2.2 秒</b>免控；頭目暈眩時間減半且解暈後獲 <b>4 秒</b>免控（無法單靠張飛海永控）。</li>
            <li><b>潛行單位（黑貓／跳蚤）</b>：未進反隱視野無法鎖定，須沿途佈署 <b>👁️ 諸葛亮</b>、插 <b>🐱 黑貓卡</b> 或開 <b>🥩 灑肉乾</b>破隱。</li>
            <li><b>強奶單位（白狐／針筒）</b>：每 2.6 秒為周圍回血 22%，須靠 <b>💥 張飛封療</b> 或 <b>⚔️ 呂布自動專切</b>優先拔除。</li>
            <li><b>頭目半血狂暴</b>：血量低於 50% 立即加速 +28% 並再補一層護盾，建議留滿無雙怒氣一波灌死。</li>
          </ul>
        </div>
        <div class="codexGrid">
          ${allEnemyKeys.map(k => {
            const e = ENEMIES[k];
            const pills = [];
            if (e.boss) pills.push('<span class="mPill red">👑 頭目</span>');
            if (e.shield) pills.push(`<span class="mPill blue">🛡️ 護盾</span>`);
            if (e.armor) pills.push(`<span class="mPill">物防 ${Math.round(e.armor * 100)}%</span>`);
            if (e.magRes) pills.push(`<span class="mPill purple">魔抗 ${Math.round(e.magRes * 100)}%</span>`);
            if (e.stealth) pills.push('<span class="mPill purple">👻 潛行</span>');
            if (e.healer) pills.push('<span class="mPill jade">💚 治療</span>');
            if (e.bombHaste) pills.push('<span class="mPill red">💥 亡語加速</span>');
            return `
              <div class="codexCard">
                <img class="codexImg" src="${ART.getPortrait(e.sprite, "enemy")}" alt="${e.name}">
                <div class="codexTxt" style="flex:1;min-width:0">
                  <h4>${e.name} <span style="font-size:10.5px;color:#8a5508">【${e.tag}】</span></h4>
                  <div class="manualBadgeRow">${pills.join("")}<span class="mPill">🍖+${e.gold}</span></div>
                  <div class="cTag" style="margin-top:3px">${e.counter}</div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="manualSec">
          <h3>🃏 RO 靈魂雙卡槽規則</h3>
          <ul class="manualList">
            <li>每位犬將擁有 <b>2 個武器卡槽</b>，點擊戰場犬將即可隨時免費插拔，撤退時卡片自動退回背包。</li>
            <li><b>掉落機率</b>：一般小怪 0.35%～0.4%、特種精銳 1.6%～2.2%、<b>頭目 100% 必掉</b>（搭配「🃏 掉寶幸運星」錦囊掉落率 ×1.8）。</li>
          </ul>
        </div>
        <div class="bagGrid" style="margin-bottom:10px">
          ${Object.values(CARDS).map(c => `
            <div class="bagCard r-${c.rarity}">
              <div class="slotName">${c.icon} ${c.name}</div>
              <div class="slotStat" style="margin-top:3px">${c.stat}</div>
            </div>
          `).join("")}
        </div>

        <div class="manualSec">
          <h3>🎴 主公錦囊（每破第 5 / 10 / 15... 波頭目 3 選 1）</h3>
          <ul class="manualList">
            ${RELICS.map(r => `<li><b>${r.icon} ${r.name}</b>：${r.stat}</li>`).join("")}
          </ul>
        </div>
      `;
    }

    modalBody.innerHTML = tabsHtml + bodyHtml;
    modalBody.scrollTop = 0;
    modalBody.querySelectorAll("[data-mtab]").forEach(btn => {
      btn.onclick = () => {
        state.manualTab = btn.dataset.mtab;
        openCodexModal();
      };
    });
    modalOverlay.classList.remove("hidden");
  }

  function openSaveModal() {
    modalTitle.textContent = "💾 存檔與重打";
    const code = exportSaveCode();
    modalBody.innerHTML = `
      ${state.waveSnapshot ? `<button id="btnModalRetry" class="primaryBtn" style="margin-top:0;margin-bottom:9px">⏪ 重打第 ${state.waveIdx + 1} 波</button>` : ""}
      <textarea id="txtSaveCode" class="saveArea">${code}</textarea>
      <div class="btnRow2">
        <button id="btnCopyCode" class="primaryBtn" style="margin-top:0">📋 複製序號</button>
        <button id="btnLoadCode" class="primaryBtn secondary" style="margin-top:0">📥 貼上載入</button>
      </div>
    `;
    const bRetry = document.getElementById("btnModalRetry");
    if (bRetry) bRetry.onclick = () => { modalOverlay.classList.add("hidden"); retryCurrentWave(); };
    document.getElementById("btnCopyCode").onclick = () => {
      const ta = document.getElementById("txtSaveCode"); ta.select();
      try { navigator.clipboard.writeText(ta.value); } catch (e) { document.execCommand("copy"); }
      showToast("📋 已複製存檔序號");
    };
    document.getElementById("btnLoadCode").onclick = () => {
      if (importSaveCode(document.getElementById("txtSaveCode").value)) { modalOverlay.classList.add("hidden"); dismissTitleScreen(); }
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
    renderBondBar();
  }

  function handleMapTap(sx, sy) {
    closePopovers();
    const w = screenToWorld(sx, sy);
    const hitR = Math.max(44, 28 / cam.scale);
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
  document.getElementById("btnRestartStage").onclick = () => {
    closePopovers();
    startStage(state.stageId);
    showToast(`🔄 已重開【${state.stage.shortName}】`);
  };
  document.getElementById("btnCodex").onclick = () => { closePopovers(); openCodexModal(); };
  document.getElementById("btnSave").onclick = () => { closePopovers(); openSaveModal(); };
  document.getElementById("btnLeaderboard").onclick = () => { closePopovers(); openLeaderboardModal(); };
  document.getElementById("btnCardBag").onclick = () => { closePopovers(); openCardBagModal(); };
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
    const bTop = document.getElementById("btnAutoWave");
    const bMenu = document.getElementById("btnAutoWaveMenu");
    if (bTop) bTop.classList.toggle("on", state.autoWave);
    if (bMenu) {
      bMenu.textContent = state.autoWave ? "🔁 連續出波：開" : "🔁 連續出波：關";
      bMenu.classList.toggle("on", state.autoWave);
    }
    if (state.autoWave && state.phase === "prep" && state.waveIdx > 0) {
      state.autoWaveTimer = 0.6;
      showToast("🔁 連續出波已開啟！清場後自動接戰");
    } else if (state.autoWave && state.waveIdx === 0) {
      state.autoWaveTimer = 0;
      showToast("🔁 連續出波已開啟！第一波請先佈陣後手動開戰");
    } else {
      state.autoWaveTimer = 0;
      showToast(state.autoWave ? "🔁 連續出波：開啟" : "⏸ 連續出波：關閉");
    }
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

  document.getElementById("econPill").onclick = () => {
    const { gain, cap } = calcInterestPreview();
    showToast(`💰 本波利息 +🍖${gain}（上限 ${cap}）`);
  };
  document.getElementById("btnBondSummary").onclick = (e) => {
    e.stopPropagation();
    if (menuPopover) menuPopover.classList.add("hidden");
    if (bondPopover) bondPopover.classList.toggle("hidden");
    renderBondBar();
  };
  document.getElementById("btnWarnSummary").onclick = () => { closePopovers(); openCodexModal(); };

  function cycleAutoUltMode() {
    state.autoUltMode = state.autoUltMode === "boss" ? "auto" : (state.autoUltMode === "auto" ? "off" : "boss");
    const setBtn = document.getElementById("btnAutoUlt");
    if (setBtn) {
      setBtn.textContent = state.autoUltMode === "boss" ? "👑 僅王開大" : (state.autoUltMode === "auto" ? "⚡ 全自動大" : "✋ 手動開大");
      setBtn.classList.toggle("on", state.autoUltMode !== "off");
    }
    showToast(state.autoUltMode === "boss" ? "👑 無雙模式：僅對王自動開大" : (state.autoUltMode === "auto" ? "⚡ 無雙模式：滿怒自動開大" : "✋ 無雙模式：手動點擊釋放"));
    if (state.drawerMode === "pad") renderDrawer();
  }
  document.getElementById("btnAutoUlt").onclick = cycleAutoUltMode;
  document.getElementById("btnCutIn").onclick = (e) => {
    state.showCutIn = !state.showCutIn;
    if (!state.showCutIn) state.cutIn = null;
    e.currentTarget.textContent = state.showCutIn ? "🎬 奧義提示" : "🎬 提示：關";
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
    closePopovers();
    autoSave();
    showToast("🔄 正在清除舊快取並抓取最新版…");
    setTimeout(() => {
      if (typeof window.TD_FORCE_UPDATE === "function") window.TD_FORCE_UPDATE(false);
      else location.reload();
    }, 350);
  };
  document.getElementById("btnBackTitle").onclick = openTitleScreen;
  document.getElementById("btnUltAll").onclick = () => {
    const ready = state.towers.filter(t => (t.rage || 0) >= 100);
    if (!ready.length || !state.enemies.length) return;
    let castCnt = 0;
    for (const t of ready) {
      if (castUltimate(t)) castCnt++;
    }
    if (castCnt > 1) showToast(`🔥 全軍 ${castCnt} 將齊發無雙！`);
  };
  document.getElementById("btnTitlePlay").onclick = () => {
    dismissTitleScreen();
    showToast(`⚔️ ${state.stage.name}・準備佈陣！`);
  };
  document.getElementById("btnTitleStages").onclick = () => { unlockAudio(); openStageModal(); };
  document.getElementById("btnTitleLb").onclick = () => { unlockAudio(); openLeaderboardModal(); };
  document.getElementById("btnTitleCodex").onclick = () => { unlockAudio(); openCodexModal(); };
  document.getElementById("btnTitleSave").onclick = () => { unlockAudio(); openSaveModal(); };

  document.getElementById("btnZoomCycle").onclick = () => {
    const next = cam.zoom < 1.25 ? 1.45 : cam.zoom < 1.75 ? 1.9 : 1.0;
    if (next === 1.0) resizeCanvas(true);
    else zoomAtScreenPoint(cam.viewW / 2, cam.viewH / 2, next);
  };
  document.getElementById("btnCamReset").onclick = () => { closePopovers(); resizeCanvas(true); };

  document.getElementById("btnSnack").onclick = triggerSnack;
  document.getElementById("btnNextWave").onclick = () => {
    if (state.phase === "prep") launchWave(false);
    else if (calcEarlyBonus() > 0) launchWave(true);
  };

  document.getElementById("btnCloseDrawer").onclick = () => closeDrawer();
  document.getElementById("drawerHandle").onclick = () => closeDrawer();

  function cyclePad(dir) {
    const n = state.stage.pads.length;
    openPadDrawer(state.selectedPadId === null ? 0 : (state.selectedPadId + dir + n) % n);
  }
  document.getElementById("btnPrevPad").onclick = () => cyclePad(-1);
  document.getElementById("btnNextPad").onclick = () => cyclePad(1);

  window.addEventListener("keydown", (e) => {
    if (e.key === "q" || e.key === "Q") cyclePad(-1);
    if (e.key === "e" || e.key === "E") cyclePad(1);
    if (e.key === "Escape") { cancelMoveMode(); closePopovers(); closeDrawer(); modalOverlay.classList.add("hidden"); }
  });

  let resizeTimer = null;
  function scheduleResize() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => resizeCanvas(cam.zoom <= 1.02), 80);
  }
  window.addEventListener("resize", scheduleResize);
  if (window.visualViewport) window.visualViewport.addEventListener("resize", scheduleResize);
  document.addEventListener("visibilitychange", () => { if (document.hidden) autoSave(); });

  let artRedrawTimer = null;
  function onArtLoaded() {
    clearTimeout(artRedrawTimer);
    artRedrawTimer = setTimeout(() => {
      if (state.drawerMode !== "none") renderDrawer();
      if (!modalOverlay.classList.contains("hidden") && modalTitle.textContent.includes("說明書")) openCodexModal();
    }, 60);
  }

  let loaded = false;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const obj = JSON.parse(raw);
      if (obj && obj.v === 32 && isStageUnlocked(DATA.getStage(obj.stageId))) {
        loaded = applySerializableState(obj);
      }
    }
  } catch (e) {}
  if (!loaded) startStage("bamboo_zig", true);
  updateTitleScreenUI();

  ART.preloadStageCore(state.stage, onArtLoaded, null, state.waveIdx);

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
      else if (state.drawerMode === "pad" && state.selectedPadId !== null) {
        const t = state.towers.find(x => x.padId === state.selectedPadId);
        if (t) {
          const rVal = Math.min(100, Math.round(t.rage || 0));
          const fill = drawerBody.querySelector(".ultBarFill");
          const btn = document.getElementById("btnCastUlt");
          if (fill) { fill.style.width = rVal + "%"; fill.classList.toggle("ready", rVal >= 100); }
          if (btn) { btn.disabled = rVal < 100; btn.textContent = rVal >= 100 ? "🔥 釋放!" : rVal + "%"; }
        }
      }
    }
  }

  ART.render(ctx, state, cam, cam.viewW, cam.viewH);
  requestAnimationFrame(frame);
})();
