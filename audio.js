/* =========================================================
   犬國無雙 v10.6.10 — 獨立音訊引擎模組 audio.js (window.TD_AUDIO)
   ・從 game.js 拆出：雙軌 BGM 淡入淡出 ＋ WebAudio 合成音效
   ・🔋 省電優化：未啟用合成備援／切背景／靜音時自動關閉 setInterval，零無謂喚醒！
   ========================================================= */
window.TD_AUDIO = (function () {
  let _getState = () => null;
  let _getEnemyDef = () => null;
  let state = null;
  function getEnemyDef(t) { return _getEnemyDef(t); }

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
    stopBgmLoop();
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
      if (bgmSynthLevel > 0.02 && !isAppBackgrounded && !document.hidden) startBgmLoop();
    else if (bgmSynthLevel <= 0.01 && bgmTimer) stopBgmLoop();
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



  function stopBgmLoop() {
    if (bgmTimer) {
      clearInterval(bgmTimer);
      bgmTimer = null;
    }
  }

  function init(getStateFn, getEnemyDefFn) {
    _getState = getStateFn;
    _getEnemyDef = getEnemyDefFn;
    state = _getState();
  }

  return {
    init,
    loadAudioPrefs,
    saveAudioPrefs,
    syncAudioButtonsUI,
    unlockAudio,
    tryBootAutoplayTitle,
    hardCutAllAudio,
    resumeAudioOnForeground,
    stopCustomMp3Bgm,
    updateBgmCrossfade,
    playSfx,
    stopBgmLoop,
    isBackgrounded: () => isAppBackgrounded,
    isUnlocked: () => audioUnlocked
  };
})();
