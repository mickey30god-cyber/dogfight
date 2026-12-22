/* =========================================================
   犬國無雙 v10.6.10 — 核心底層架構模組 core.js (window.TD_CORE)
   1. 📡 EventBus：解耦戰局事件（wave:start / wave:clear / enemy:kill / stage:finish），方便新模式掛載
   2. 🧩 ModeRegistry：統一管理模式 A / B 與未來遠征／線上合作塔防模式
   3. 🌐 Co-op Action & Seeded RNG：指令封包化與確定性亂數接口，預留未來線上合作同步地基
   4. 🔋 Mobile Battery Governor：背景 0 FPS 停機、首頁/彈窗 0 FPS 休眠、備戰靜止 20 FPS 節能、智慧 DPR 封頂
   ========================================================= */
window.TD_CORE = (function () {
  // ---------------- 1. EventBus ----------------
  const listeners = new Map();
  const bus = {
    on(evt, fn) {
      if (!evt || typeof fn !== "function") return () => {};
      if (!listeners.has(evt)) listeners.set(evt, new Set());
      listeners.get(evt).add(fn);
      return () => bus.off(evt, fn);
    },
    once(evt, fn) {
      const wrap = (...args) => { bus.off(evt, wrap); fn(...args); };
      return bus.on(evt, wrap);
    },
    off(evt, fn) {
      const s = listeners.get(evt);
      if (s) s.delete(fn);
    },
    emit(evt, payload) {
      const s = listeners.get(evt);
      if (!s || s.size === 0) return;
      for (const fn of Array.from(s)) {
        try { fn(payload); } catch (e) {}
      }
    }
  };

  // ---------------- 2. Mode Registry ----------------
  const modeMap = new Map();
  const modes = {
    register(id, meta) {
      if (!id) return;
      modeMap.set(id, { id, ...(meta || {}) });
    },
    get(id) { return modeMap.get(id) || null; },
    list() { return Array.from(modeMap.values()); }
  };

  // ---------------- 3. Deterministic Seeded PRNG (for future Co-op Lockstep) ----------------
  let rngState = 0;
  let rngSeeded = false;
  const rng = {
    seed(s) {
      rngState = (Number(s) >>> 0) || 1;
      rngSeeded = true;
    },
    clearSeed() { rngSeeded = false; },
    isSeeded() { return rngSeeded; },
    next() {
      if (!rngSeeded) return Math.random();
      let t = (rngState += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
  };

  // ---------------- 4. Co-op Action Dispatcher & Net Transport Hook ----------------
  let localPlayerId = "p1";
  let actionSeq = 0;
  let netTransport = null; // 未來線上合作可掛入 WebSocket / WebRTC / Firebase transport
  const actionHandlers = new Map();
  const recentLog = [];

  const net = {
    setPlayerId(id) { if (id) localPlayerId = String(id); },
    getPlayerId() { return localPlayerId; },
    attachTransport(transportObj) { netTransport = transportObj || null; },
    isOnline() { return !!(netTransport && typeof netTransport.send === "function"); },
    registerHandler(type, fn) { if (type && typeof fn === "function") actionHandlers.set(type, fn); },
    dispatchAction(type, payload) {
      const pkt = {
        seq: ++actionSeq,
        t: Date.now(),
        playerId: localPlayerId,
        type: String(type || ""),
        payload: payload || {}
      };
      recentLog.push(pkt);
      if (recentLog.length > 120) recentLog.shift();
      bus.emit("action:local", pkt);
      if (net.isOnline()) {
        try { netTransport.send(pkt); } catch (e) {}
      }
      const fn = actionHandlers.get(pkt.type);
      if (fn) return fn(pkt.payload, pkt);
      return null;
    },
    receiveRemoteAction(pkt) {
      if (!pkt || !pkt.type) return null;
      bus.emit("action:remote", pkt);
      const fn = actionHandlers.get(pkt.type);
      return fn ? fn(pkt.payload || {}, pkt) : null;
    },
    getActionLog() { return recentLog.slice(); }
  };

  // ---------------- 5. Mobile Battery & Frame Governor ----------------
  let lastInteractTs = performance.now();
  let wakeCallback = null;
  let forceOneRender = false;
  let isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "");

  const perf = {
    isMobile() { return isMobileUa; },
    setWakeCallback(fn) { wakeCallback = typeof fn === "function" ? fn : null; },
    touchInteraction() {
      lastInteractTs = performance.now();
      perf.wake(true);
    },
    markDirty() {
      forceOneRender = true;
      if (wakeCallback) wakeCallback();
    },
    wake(markDirty) {
      if (markDirty) forceOneRender = true;
      if (wakeCallback) wakeCallback();
    },
    consumeDirty() {
      if (!forceOneRender) return false;
      forceOneRender = false;
      return true;
    },
    // 🔋 智慧省電 DPR：3x 高解析手機封頂 1.75（省約 30% GPU 像素填滿耗電且字體依舊銳利）
    computeDpr(fps30) {
      const raw = window.devicePixelRatio || 1;
      if (fps30) return Math.min(raw, 1.4);
      if (isMobileUa && raw >= 2.5) return 1.75;
      return Math.min(raw, isMobileUa ? 1.85 : 2.0);
    },
    // 🔋 計算當前畫面是否應休眠（0 FPS）或節能降頻（20 FPS）
    // 回傳值：{ sleep: boolean, minFrameMs: number, mode: string }
    evaluateFrameBudget(st, modalOpen, endOpen) {
      if (document.hidden) return { sleep: true, minFrameMs: 1000, mode: "bg_sleep" };
      if (!st) return { sleep: false, minFrameMs: 0, mode: "active" };
      if (st._simHeadless) return { sleep: false, minFrameMs: 100, mode: "headless" };

      // 首頁／全屏彈窗／結算頁遮住畫布時：徹底停掉背後空轉的 60 FPS 畫布！
      if (st.inTitle || modalOpen || endOpen) {
        return { sleep: true, minFrameMs: 1000, mode: "ui_sleep" };
      }
      if (st.paused) {
        if (forceOneRender) return { sleep: false, minFrameMs: 0, mode: "paused_dirty" };
        return { sleep: true, minFrameMs: 1000, mode: "paused_sleep" };
      }

      // 備戰靜止階段（無敵人、無彈道、無特效且 900ms 內無滑動）：自動降頻至 20 FPS（省電 ~66%）
      const isQuietPrep = st.phase === "prep"
        && (!st.enemies || st.enemies.length === 0)
        && (!st.projectiles || st.projectiles.length === 0)
        && (!st.skillFx || st.skillFx.length === 0)
        && (!st.particles || st.particles.length === 0)
        && (!st.beams || st.beams.length === 0)
        && !st.movingTowerId
        && (performance.now() - lastInteractTs > 900);

      if (isQuietPrep) {
        return { sleep: false, minFrameMs: 50, mode: "prep_eco20" };
      }
      if (st.fps30) {
        return { sleep: false, minFrameMs: 32, mode: "eco30" };
      }
      return { sleep: false, minFrameMs: 0, mode: "battle60" };
    }
  };

  // 全域輕量互動喚醒（含 click/keydown 後一拍喚醒，確保關閉彈窗、解除暫停或按 Esc 立刻恢復 60FPS！）
  window.addEventListener("pointerdown", () => { lastInteractTs = performance.now(); if (wakeCallback) wakeCallback(); }, { passive: true });
  window.addEventListener("pointermove", () => { lastInteractTs = performance.now(); }, { passive: true });
  window.addEventListener("click", () => { lastInteractTs = performance.now(); setTimeout(() => perf.wake(true), 0); }, true);
  window.addEventListener("keydown", () => { lastInteractTs = performance.now(); setTimeout(() => perf.wake(true), 0); }, true);

  return {
    VERSION: "v10.6.10",
    bus,
    modes,
    rng,
    net,
    perf
  };
})();
