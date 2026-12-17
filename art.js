/* =========================================================
   犬關羽：墨影塔防 v4.0 — 滿版 HD 2.5D 渲染引擎
   單一清晰箭頭路線 / 符文戰術石座 / 實質輔助金線 / 招式連攜特效
   ========================================================= */
window.TD_ART = (function () {
  const { MAP_W, MAP_H, FRONTIER_LANES, SOLDIERS, HEROES, ENEMIES } = window.TD_DATA;

  const spriteCache = {};
  const thumbCache = {};
  const glowStampCache = {};

  // 預渲染柔光貼圖（免用吃效能的 shadowBlur，手機穩跑 60FPS 網遊級發光！）
  function getGlowStamp(color) {
    if (glowStampCache[color]) return glowStampCache[color];
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const gctx = c.getContext("2d");
    const g = gctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.22, color);
    g.addColorStop(0.55, color + "55");
    g.addColorStop(1, "rgba(0,0,0,0)");
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, 128, 128);
    glowStampCache[color] = c;
    return c;
  }

  function drawGlow(ctx, x, y, radius, color, alpha) {
    const stamp = getGlowStamp(color);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = alpha == null ? 0.7 : alpha;
    ctx.drawImage(stamp, x - radius, y - radius, radius * 2, radius * 2);
    ctx.restore();
  }
  let onSpriteLoadedCb = null;

  function processCutout(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return img;
    const maxDim = 256;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));

    const c = document.createElement("canvas");
    c.width = cw; c.height = ch;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, cw, ch);

    let data;
    try { data = ctx.getImageData(0, 0, cw, ch); } catch (e) { return img; }
    const px = data.data;

    const cornerAlpha = (x, y) => px[(y * cw + x) * 4 + 3];
    const hasAlpha =
      cornerAlpha(0, 0) < 20 && cornerAlpha(cw - 1, 0) < 20 &&
      cornerAlpha(0, ch - 1) < 20 && cornerAlpha(cw - 1, ch - 1) < 20;

    if (!hasAlpha) {
      const isBg = (i) => {
        const r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
        if (a < 18) return true;
        const bright = (r + g + b) / 3;
        const diff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
        return bright > 230 && diff < 24;
      };
      const visited = new Uint8Array(cw * ch);
      const q = new Int32Array(cw * ch);
      let head = 0, tail = 0;
      const tryPush = (x, y) => {
        const idx = y * cw + x;
        if (visited[idx]) return;
        if (isBg(idx * 4)) { visited[idx] = 1; q[tail++] = idx; }
      };
      for (let x = 0; x < cw; x++) { tryPush(x, 0); tryPush(x, ch - 1); }
      for (let y = 0; y < ch; y++) { tryPush(0, y); tryPush(cw - 1, y); }
      while (head < tail) {
        const idx = q[head++];
        const x = idx % cw, y = (idx - x) / cw;
        px[idx * 4 + 3] = 0;
        if (x > 0) tryPush(x - 1, y);
        if (x + 1 < cw) tryPush(x + 1, y);
        if (y > 0) tryPush(x, y - 1);
        if (y + 1 < ch) tryPush(x, y + 1);
      }
      for (let y = 1; y < ch - 1; y++) {
        for (let x = 1; x < cw - 1; x++) {
          const idx = y * cw + x, p = idx * 4;
          if (px[p + 3] > 0) {
            const bright = (px[p] + px[p + 1] + px[p + 2]) / 3;
            if (bright > 215 && (
              px[(idx - 1) * 4 + 3] === 0 || px[(idx + 1) * 4 + 3] === 0 ||
              px[(idx - cw) * 4 + 3] === 0 || px[(idx + cw) * 4 + 3] === 0
            )) px[p + 3] = Math.round(px[p + 3] * 0.28);
          }
        }
      }
      ctx.putImageData(data, 0, 0);
    }

    // 步進 2px 快速裁切包圍盒（省 75% CPU 時間）
    let minX = cw, minY = ch, maxX = 0, maxY = 0;
    for (let y = 0; y < ch; y += 2) {
      const row = y * cw;
      for (let x = 0; x < cw; x += 2) {
        if (px[(row + x) * 4 + 3] > 20) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return c;

    const pad = 5;
    const rx = Math.max(0, minX - pad), ry = Math.max(0, minY - pad);
    const rw = Math.min(cw - rx, maxX - minX + 2 + pad * 2);
    const rh = Math.min(ch - ry, maxY - minY + 2 + pad * 2);
    const out = document.createElement("canvas");
    out.width = rw; out.height = rh;
    out.getContext("2d").drawImage(c, rx, ry, rw, rh, 0, 0, rw, rh);
    return out;
  }

  const IMG_CACHE_VER = "400";
  const IDB_NAME = "dogGuanyu_artCache_v1";
  const IDB_STORE = "blobs";
  const MAX_CONCURRENT = 3;
  let onSpriteErrorCb = null;
  let idbPromise = null;
  const downloadQueue = [];
  let activeDownloads = 0;

  function openArtDb() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise((resolve) => {
      try {
        if (!window.indexedDB) { resolve(null); return; }
        const req = indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) db.createObjectStore(IDB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
    return idbPromise;
  }

  function idbGet(cacheKey) {
    return openArtDb().then((db) => {
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction(IDB_STORE, "readonly");
          const req = tx.objectStore(IDB_STORE).get(cacheKey);
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => resolve(null);
        } catch (e) { resolve(null); }
      });
    });
  }

  function idbPut(cacheKey, blob) {
    if (!blob) return;
    openArtDb().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(blob, cacheKey);
      } catch (e) {}
    });
  }

  // 把大原圖壓成 ~25KB WebP/PNG 或 ~170KB JPG 寫入本地 IndexedDB，下次進場 0.05 秒秒開！
  function persistCompressedToIdb(cacheKey, processedCanvasOrImg, isMap) {
    try {
      let c = processedCanvasOrImg;
      if (isMap) {
        const iw = processedCanvasOrImg.naturalWidth || processedCanvasOrImg.width || 800;
        const ih = processedCanvasOrImg.naturalHeight || processedCanvasOrImg.height || 1440;
        const sc = Math.min(1, 900 / iw, 1620 / ih);
        c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(iw * sc));
        c.height = Math.max(1, Math.round(ih * sc));
        c.getContext("2d").drawImage(processedCanvasOrImg, 0, 0, c.width, c.height);
        c.toBlob((b) => { if (b) idbPut(cacheKey, b); }, "image/jpeg", 0.82);
      } else if (c && typeof c.toBlob === "function") {
        c.toBlob((b) => {
          if (b && b.size > 0) idbPut(cacheKey, b);
          else c.toBlob((pb) => { if (pb) idbPut(cacheKey, pb); }, "image/png");
        }, "image/webp", 0.88);
      }
    } catch (e) {}
  }

  function clearThumbFor(key) {
    const prefix = key + "_";
    Object.keys(thumbCache).forEach(ck => {
      if (ck === key || ck.startsWith(prefix)) delete thumbCache[ck];
    });
  }

  function pumpQueue() {
    while (activeDownloads < MAX_CONCURRENT && downloadQueue.length > 0) {
      downloadQueue.sort((a, b) => a.priority - b.priority);
      const job = downloadQueue.shift();
      activeDownloads++;
      runNetworkFetch(job);
    }
  }

  function runNetworkFetch(job) {
    const { key, isMap, cacheKey } = job;
    const exts = isMap ? [".jpg", ".jpeg", ".png", ".webp"] : [".png", ".jpg", ".jpeg", ".webp"];
    let attempt = 0;
    let retried = false;

    function finish(ok) {
      activeDownloads = Math.max(0, activeDownloads - 1);
      pumpQueue();
      if (job.onDone) job.onDone(ok);
    }

    function tryNext() {
      if (attempt >= exts.length) {
        if (!retried) {
          retried = true;
          attempt = 0;
          setTimeout(tryNext, 1100);
          return;
        }
        spriteCache[key].failed = true;
        if (onSpriteErrorCb) onSpriteErrorCb(key, isMap);
        finish(false);
        return;
      }
      const ext = exts[attempt++];
      const src = `${key}${ext}?img=${IMG_CACHE_VER}${retried ? "&r=1" : ""}`;
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        spriteCache[key].rawSrc = src;
        const processed = isMap ? img : processCutout(img);
        spriteCache[key].img = processed;
        spriteCache[key].ready = true;
        spriteCache[key].failed = false;
        clearThumbFor(key);
        if (onSpriteLoadedCb) onSpriteLoadedCb(key);
        // 異步壓縮存進 IndexedDB，下次重新整理完全零下載！
        setTimeout(() => persistCompressedToIdb(cacheKey, processed, isMap), 30);
        finish(true);
      };
      img.onerror = tryNext;
      img.src = src;
    }
    tryNext();
  }

  function loadSprite(key, isMap, priority, onDone) {
    if (!key) { if (onDone) onDone(false); return; }
    const prio = typeof priority === "number" ? priority : 2;
    if (spriteCache[key]) {
      if (spriteCache[key].ready && onDone) onDone(true);
      else if (prio < spriteCache[key].priority) {
        spriteCache[key].priority = prio;
        const qItem = downloadQueue.find(j => j.key === key);
        if (qItem) qItem.priority = prio;
      }
      return;
    }

    const cacheKey = `v${IMG_CACHE_VER}_${key}`;
    spriteCache[key] = { img: null, rawSrc: null, ready: false, failed: false, isMap: !!isMap, priority: prio };

    // 優先從本地 IndexedDB 秒讀已壓縮版本（<15ms），完全跳過 GitHub 大檔下載！
    idbGet(cacheKey).then((blob) => {
      if (blob) {
        const url = URL.createObjectURL(blob);
        const img = new Image();
        img.decoding = "async";
        img.onload = () => {
          URL.revokeObjectURL(url);
          spriteCache[key].img = img;
          spriteCache[key].ready = true;
          spriteCache[key].failed = false;
          clearThumbFor(key);
          if (onSpriteLoadedCb) onSpriteLoadedCb(key);
          if (onDone) onDone(true);
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          downloadQueue.push({ key, isMap: !!isMap, priority: spriteCache[key].priority, cacheKey, onDone });
          pumpQueue();
        };
        img.src = url;
      } else {
        downloadQueue.push({ key, isMap: !!isMap, priority: spriteCache[key].priority, cacheKey, onDone });
        pumpQueue();
      }
    });
  }

  function ensureStageMap(stage) {
    if (stage && stage.mapSprite) loadSprite(stage.mapSprite, true, 0);
  }

  function ensureWaveEnemies(stage, startWaveIdx) {
    if (!stage) return;
    const DATA = window.TD_DATA;
    const seen = new Set();
    for (let wi = startWaveIdx; wi <= startWaveIdx + 1; wi++) {
      if (wi < 0) continue;
      const wdef = wi < stage.waves.length ? stage.waves[wi] : (DATA.makeEndlessWave ? DATA.makeEndlessWave(wi) : null);
      if (!wdef || !wdef.groups) continue;
      for (const g of wdef.groups) {
        const edef = ENEMIES[g.t];
        if (edef && edef.sprite && !seen.has(edef.sprite)) {
          seen.add(edef.sprite);
          loadSprite(edef.sprite, false, wi === startWaveIdx ? 2 : 3);
        }
      }
    }
  }

  function ensureSprites(keys, isMap, priority) {
    if (!Array.isArray(keys)) return;
    keys.forEach(k => loadSprite(k, !!isMap, typeof priority === "number" ? priority : 2));
  }

  // 嚴格懶載入：進場只抓「當前關卡底圖 + 6 犬將 + 前兩波敵軍」（省掉 60%+ 首屏流量！）
  function preloadStageCore(stage, cb, errCb, waveIdx) {
    if (cb) onSpriteLoadedCb = cb;
    if (errCb) onSpriteErrorCb = errCb;
    const st = stage || window.TD_DATA.STAGES[0];
    ensureStageMap(st);
    Object.values(SOLDIERS).forEach(s => loadSprite(s.sprite, false, 1));
    Object.keys(HEROES).forEach(k => loadSprite(k, false, 1));
    ensureWaveEnemies(st, waveIdx || 0);
  }

  function preloadAll(cb, errCb) {
    preloadStageCore(window.TD_DATA.STAGES[0], cb, errCb, 0);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function getPortrait(key, kind, lv) {
    const cacheKey = `${key}_${lv || 1}`;
    if (thumbCache[cacheKey]) return thumbCache[cacheKey];

    const sp = spriteCache[key];
    const hasImg = !!(sp && sp.ready && sp.img);

    const c = document.createElement("canvas");
    c.width = 112; c.height = 112;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(56, 48, 8, 56, 56, 56);
    g.addColorStop(0, "#fffaf0"); g.addColorStop(1, "#e2d3b1");
    ctx.fillStyle = g; ctx.fillRect(0, 0, 112, 112);

    if (hasImg) {
      const iw = sp.img.naturalWidth || sp.img.width || 100;
      const ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = Math.min(96 / iw, 96 / ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(sp.img, (112 - dw) / 2, (112 - dh) / 2 + 2, dw, dh);
    } else if (kind === "enemy") {
      drawFallbackEnemy(ctx, key, 56, 66, 36);
    } else {
      drawFallbackHero(ctx, key, 56, 74, 42);
    }

    if (lv && lv >= 3) {
      ctx.strokeStyle = lv >= 8 ? "#f5be3d" : "#3ba57b";
      ctx.lineWidth = 4; ctx.strokeRect(3, 3, 106, 106);
    }

    let url = "";
    try { url = c.toDataURL("image/png"); } catch (e) { url = (sp && sp.rawSrc) || ""; }
    // 只有真正載入完手繪圖資才寫入快取，絕不把預設圓圈鎖死在快取裡！
    if (hasImg && url) thumbCache[cacheKey] = url;
    return url;
  }

  function drawFallbackMap(ctx, stage) {
    const bg = ctx.createLinearGradient(0, 0, 0, MAP_H);
    bg.addColorStop(0, "#2b382c");
    bg.addColorStop(0.5, "#3b4735");
    bg.addColorStop(1, "#202b22");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, MAP_W, MAP_H);
  }

  function drawFallbackHero(ctx, key, x, y, size) {
    const h = HEROES[key] || SOLDIERS[key] || HEROES.guanyu;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = h.color || "#3a8f6a";
    ctx.beginPath(); ctx.arc(0, -size * 0.45, size * 0.40, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1e241d"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#fff8e8";
    ctx.font = `bold ${Math.round(size * 0.32)}px sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText((h.name || "犬").slice(0, 2), 0, -size * 0.45);
    ctx.restore();
  }

  function drawFallbackEnemy(ctx, spriteKey, x, y, size) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = spriteKey.includes("boss") ? "#b82935" : "#6c5244";
    ctx.beginPath(); ctx.arc(0, -size * 0.45, size * 0.36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1e241d"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }

  // =========================================================
  // 主繪製入口（支援 模式A 九曲短道 & 模式B 正面三排陣地割草）
  // =========================================================
  function render(ctx, state, cam, viewW, viewH) {
    const time = state.time;
    const stage = state.stage;
    const isModeB = state.gameMode === "B";

    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);
    ctx.fillStyle = stage.mechanicType === "snow" ? "#1c2832" : (stage.mechanicType === "maple" ? "#261b15" : "#18211a");
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.translate(cam.x, cam.y);
    ctx.scale(cam.scale, cam.scale);

    // 1. 滿版手繪底圖
    const mapSp = spriteCache[stage.mapSprite];
    if (mapSp && mapSp.ready && mapSp.img) {
      ctx.drawImage(mapSp.img, 0, 0, MAP_W, MAP_H);
    } else {
      drawFallbackMap(ctx, stage);
    }

    // 2. 戰場路線（模式A: 精簡短道 / 模式B: 正面四線三排陣地）
    if (isModeB) {
      drawModeBField(ctx, stage, state, time);
    } else {
      drawSinglePathGuide(ctx, stage, state, time);
      if (stage.slipZones && stage.slipZones.length) {
        drawSlipZones(ctx, stage.slipZones, time);
      }
    }

    // 3. 統帥光環、劉備光域與羈絆金線
    drawSupportAurasAndLinks(ctx, state, time);

    // 4. 射程圈、選中提示與武將自由移動目的地標記
    drawRangeRings(ctx, state, time);

    // 5. 戰場石座 / 陣地格子
    drawPads(ctx, state, time);

    // 6. Y 軸深度排序（所有士兵、武將、生物敵軍一起自然前後遮擋！）
    const drawList = [];
    for (const u of state.units) drawList.push({ y: u.y, kind: "unit", obj: u });
    for (const e of state.enemies) if (!e.dead) drawList.push({ y: e.y, kind: "enemy", obj: e });
    drawList.sort((a, b) => a.y - b.y);

    for (const item of drawList) {
      if (item.kind === "unit") drawUnit(ctx, item.obj, state, time);
      else drawEnemy(ctx, item.obj, state, time);
    }

    // 7. 疊加發光特效、彈道、天雷與方向火花
    drawSkillEffects(ctx, state);
    drawProjectiles(ctx, state);
    drawBeams(ctx, state);
    drawParticles(ctx, state);

    // 8. 環境飄雪/落楓 + 精簡傷害跳字
    drawAtmosphere(ctx, stage, time);
    drawFloatTexts(ctx, state);

    ctx.restore();

    // 9. 無框去背武將左上角吼招（小巧絕不擋戰場）
    if (state.cutIn && state.cutIn.life > 0) {
      drawCutInBanner(ctx, state.cutIn, viewW, viewH);
    }
  }

  function drawCutInBanner(ctx, ci, viewW, viewH) {
    const p = 1 - ci.life / ci.maxLife;
    const enter = Math.min(1, p / 0.14);
    const exit = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
    const alpha = enter * exit;
    if (alpha <= 0.01) return;

    const baseX = Math.max(46, Math.min(72, viewW * 0.14));
    const baseY = Math.max(78, Math.min(104, viewH * 0.11));
    const popScale = enter < 1 ? (0.68 + 0.40 * Math.sin(enter * Math.PI * 0.65)) : 1.0;
    const roarVib = p < 0.32 ? Math.sin(p * 85) * 2.0 * (1 - p / 0.32) : 0;

    ctx.save();
    ctx.globalAlpha = alpha;
    drawGlow(ctx, baseX, baseY, 44, ci.color || "#f6c95b", alpha * 0.45);

    const sp = spriteCache[ci.heroId];
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100;
      const ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = (62 / Math.max(iw, ih)) * popScale;
      const dw = iw * sc, dh = ih * sc;
      ctx.save();
      ctx.translate(baseX + roarVib, baseY + roarVib * 0.4);
      ctx.rotate(-0.07 + roarVib * 0.01);
      ctx.drawImage(sp.img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }

    const txtX = baseX + 32 + (1 - enter) * -14 + roarVib;
    ctx.save();
    ctx.translate(txtX, baseY - 2);
    ctx.rotate(-0.04);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = "900 18px sans-serif";
    ctx.lineWidth = 4.5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(18, 12, 8, 0.94)";
    ctx.strokeText(`${ci.name}！`, 0, 0);
    const tg = ctx.createLinearGradient(0, -10, 0, 10);
    tg.addColorStop(0, "#ffffff"); tg.addColorStop(0.5, "#ffe57f"); tg.addColorStop(1, "#ff9e3d");
    ctx.fillStyle = tg;
    ctx.fillText(`${ci.name}！`, 0, 0);
    ctx.restore();
    ctx.restore();
  }

  // 模式 B：正面開闊防線（四條進攻兵道 ＋ 前中後三排陣地帶 ＋ 武聖關牆）
  function drawModeBField(ctx, stage, state, time) {
    ctx.save();
    // 1. 四條垂直兵道微光流
    for (let i = 0; i < FRONTIER_LANES.length; i++) {
      const lx = FRONTIER_LANES[i];
      const lg = ctx.createLinearGradient(lx, 200, lx, 1260);
      lg.addColorStop(0, "rgba(180, 42, 36, 0.24)");
      lg.addColorStop(0.25, "rgba(220, 202, 160, 0.22)");
      lg.addColorStop(0.85, "rgba(220, 202, 160, 0.18)");
      lg.addColorStop(1, "rgba(42, 148, 102, 0.28)");
      ctx.fillStyle = lg;
      ctx.fillRect(lx - 42, 200, 84, 1060);

      // 向下流動箭頭
      ctx.strokeStyle = "rgba(255, 224, 128, 0.36)";
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 18]);
      ctx.lineDashOffset = -time * 48;
      ctx.beginPath(); ctx.moveTo(lx, 225); ctx.lineTo(lx, 1215); ctx.stroke();
      ctx.setLineDash([]);

      // 頂部敵軍出兵口旗徽
      ctx.fillStyle = "#a82820";
      ctx.beginPath(); ctx.arc(lx, 212, 16, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffe58a"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#fff7e0"; ctx.font = "900 12px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("敵", lx, 213);
    }

    // 2. 前中後三排防線視覺帶
    const rowMeta = [
      { y: 650, col: "rgba(224, 165, 58, 0.22)", border: "rgba(255, 210, 110, 0.55)", label: "🛡️ 前排盾牆" },
      { y: 845, col: "rgba(68, 168, 238, 0.18)", border: "rgba(120, 210, 255, 0.50)", label: "⚔️ 中排槍陣" },
      { y: 1040, col: "rgba(56, 188, 122, 0.18)", border: "rgba(110, 240, 178, 0.50)", label: "🏹 後排弓陣" }
    ];
    for (const rm of rowMeta) {
      ctx.fillStyle = rm.col;
      roundRect(ctx, 78, rm.y - 44, 644, 88, 16); ctx.fill();
      ctx.strokeStyle = rm.border; ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 8]); ctx.stroke(); ctx.setLineDash([]);

      ctx.fillStyle = "rgba(18, 26, 20, 0.80)";
      roundRect(ctx, 84, rm.y - 38, 86, 20, 8); ctx.fill();
      ctx.fillStyle = "#fff4d2"; ctx.font = "900 10.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(rm.label, 127, rm.y - 28);
    }

    // 3. 底部「武聖關門」城牆防線
    const wg = ctx.createLinearGradient(0, 1210, 0, 1285);
    wg.addColorStop(0, "#706046"); wg.addColorStop(0.5, "#4c402d"); wg.addColorStop(1, "#2a241a");
    ctx.fillStyle = wg;
    roundRect(ctx, 70, 1212, 660, 62, 14); ctx.fill();
    ctx.strokeStyle = "#f0c25c"; ctx.lineWidth = 2.8; ctx.stroke();
    ctx.fillStyle = "#ffe89e"; ctx.font = "900 16px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("🏯 武 聖 關 門 防 線", 400, 1244);

    ctx.restore();
  }

  // 模式 A：精簡縮短版青石短道＋流動箭頭＋武聖祭壇
  function drawSinglePathGuide(ctx, stage, state, time) {
    const pts = stage.path;
    if (!pts || pts.length < 2) return;
    const isPrep = state.phase === "prep";
    const isSnow = stage.mechanicType === "snow";
    const isMaple = stage.mechanicType === "maple";

    ctx.save();
    ctx.lineCap = "square"; ctx.lineJoin = "miter"; ctx.miterLimit = 4;

    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = isSnow ? "rgba(22, 38, 52, 0.56)" : (isMaple ? "rgba(24, 15, 10, 0.60)" : "rgba(22, 30, 20, 0.52)");
    ctx.lineWidth = 52; ctx.stroke();
    ctx.strokeStyle = isSnow ? "rgba(182, 206, 224, 0.50)" : (isMaple ? "rgba(140, 104, 72, 0.46)" : "rgba(228, 214, 178, 0.46)");
    ctx.lineWidth = 44; ctx.stroke();

    ctx.globalAlpha = isPrep ? 0.92 : 0.52;
    ctx.strokeStyle = isSnow ? "#9eeeff" : "#ffe07d";
    ctx.lineWidth = isPrep ? 4.0 : 2.6;
    ctx.setLineDash([12, 16]); ctx.lineDashOffset = -time * (isPrep ? 64 : 38);
    ctx.stroke(); ctx.setLineDash([]);

    const segLens = [];
    let totalLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segLens.push(l); totalLen += l;
    }
    const spacing = 140;
    const offset = (time * 66) % spacing;
    ctx.globalAlpha = isPrep ? 0.92 : 0.52;
    for (let d = offset; d < totalLen - 45; d += spacing) {
      let acc = 0;
      for (let i = 0; i < segLens.length; i++) {
        if (acc + segLens[i] >= d) {
          const t = (d - acc) / segLens[i];
          const ax = pts[i].x + (pts[i + 1].x - pts[i].x) * t;
          const ay = pts[i].y + (pts[i + 1].y - pts[i].y) * t;
          const ang = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
          ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
          ctx.fillStyle = isSnow ? "#7ce8ff" : "#ffca3a";
          ctx.strokeStyle = "#1a2218"; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -6); ctx.lineTo(-2, 0); ctx.lineTo(-5, 6); ctx.closePath();
          ctx.fill(); ctx.stroke(); ctx.restore();
          break;
        }
        acc += segLens[i];
      }
    }

    const p0 = pts[0];
    ctx.globalAlpha = 0.98;
    ctx.fillStyle = "#b82d25";
    ctx.beginPath(); ctx.arc(p0.x, p0.y, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffe58a"; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = "#fff7e0"; ctx.font = "900 14px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("敵", p0.x, p0.y + 1);

    const pEnd = pts[pts.length - 1];
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.save(); ctx.translate(pEnd.x, pEnd.y);
    ctx.fillStyle = "rgba(12, 18, 14, 0.45)";
    ctx.beginPath(); ctx.ellipse(0, 8, 56, 32, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + Math.PI / 8;
      if (k === 0) ctx.moveTo(Math.cos(a) * 52, Math.sin(a) * 30);
      else ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 30);
    }
    ctx.closePath();
    const ag = ctx.createRadialGradient(0, -4, 6, 0, 0, 52);
    ag.addColorStop(0, "#fff2c2"); ag.addColorStop(0.55, "#c9a55b"); ag.addColorStop(1, "#5c4a26");
    ctx.fillStyle = ag; ctx.fill();
    ctx.strokeStyle = "#ffe48a"; ctx.lineWidth = 2.8; ctx.stroke();
    ctx.strokeStyle = `rgba(124, 242, 192, ${0.48 + pulse * 0.38})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 34 + pulse * 4, 19 + pulse * 2, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#1f4f3c"; ctx.font = "900 14px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("武聖壇", 0, 1);
    ctx.restore();
    ctx.restore();
  }

  function drawSlipZones(ctx, zones, time) {
    ctx.save();
    for (let idx = 0; idx < zones.length; idx++) {
      const z = zones[idx];
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + idx * 1.4);
      const grad = ctx.createRadialGradient(z.x, z.y, 6, z.x, z.y, z.r);
      grad.addColorStop(0, `rgba(128, 232, 255, ${0.30 + pulse * 0.1})`);
      grad.addColorStop(0.7, `rgba(182, 168, 255, ${0.18 + pulse * 0.08})`);
      grad.addColorStop(1, "rgba(128, 232, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(16, 58, 82, 0.82)";
      roundRect(ctx, z.x - 38, z.y - 9, 76, 18, 9); ctx.fill();
      ctx.fillStyle = "#dcf8ff"; ctx.font = "800 10px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("❄️冰道 ⚡+45%", z.x, z.y);
    }
    ctx.restore();
  }

  function drawSupportAurasAndLinks(ctx, state, time) {
    ctx.save();
    for (const u of state.units) {
      if (u.isHero && u.kindId === "liubei") {
        const auraR = u.effAuraRange || u.effRange;
        const g = ctx.createRadialGradient(u.x, u.y, 14, u.x, u.y, auraR);
        g.addColorStop(0, "rgba(255, 218, 92, 0.20)");
        g.addColorStop(1, "rgba(255, 204, 72, 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(u.x, u.y, auraR, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255, 216, 92, 0.52)";
        ctx.lineWidth = 2.0; ctx.setLineDash([8, 8]); ctx.lineDashOffset = -time * 18;
        ctx.beginPath(); ctx.arc(u.x, u.y, auraR, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    for (const link of state.bondLinks) {
      ctx.strokeStyle = link.color;
      ctx.lineWidth = link.thick || 3.4;
      ctx.globalAlpha = 0.65 + 0.2 * Math.sin(time * 4.5);
      ctx.beginPath(); ctx.moveTo(link.x1, link.y1); ctx.lineTo(link.x2, link.y2); ctx.stroke();
    }
    ctx.restore();
  }

  function drawRangeRings(ctx, state, time) {
    ctx.save();
    for (const u of state.units) {
      if (u.canSeeStealth) {
        ctx.strokeStyle = "rgba(74, 185, 255, 0.24)";
        ctx.lineWidth = 1.6; ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.arc(u.x, u.y, u.effRange, 0, Math.PI * 2); ctx.stroke();
      }
      // 奔跑中的武將目的地箭頭光圈
      if (u.isHero && u.moveTarget) {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = "rgba(130, 232, 255, 0.82)";
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(u.x, u.y); ctx.lineTo(u.moveTarget.x, u.moveTarget.y); ctx.stroke();
        ctx.setLineDash([]);
        const p = 0.5 + 0.5 * Math.sin(time * 8);
        ctx.strokeStyle = "#ffe58a"; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(u.moveTarget.x, u.moveTarget.y, 18 + p * 6, 10 + p * 3, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // 選中單位的射程圈
    const selUnit = state.selectedUnitId ? state.units.find(x => x.id === state.selectedUnitId) : null;
    if (selUnit) {
      ctx.fillStyle = selUnit.canSeeStealth ? "rgba(65, 175, 255, 0.13)" : "rgba(62, 184, 132, 0.13)";
      ctx.strokeStyle = selUnit.isHero ? "rgba(255, 215, 92, 0.94)" : "rgba(124, 242, 192, 0.88)";
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(selUnit.x, selUnit.y, selUnit.effRange, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawPads(ctx, state, time) {
    const pads = state.gameMode === "B" ? state.stage.modeBPads : state.stage.pads;
    const movingUnit = state.movingUnitId ? state.units.find(u => u.id === state.movingUnitId) : null;
    const isSoldierMove = movingUnit && !movingUnit.isHero;

    for (const pad of pads) {
      const occ = state.units.find(u => !u.isHero && u.padId === pad.id);
      const isSel = state.selectedPadId === pad.id;
      const isCand = isSoldierMove && movingUnit.padId !== pad.id;

      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.fillStyle = "rgba(12, 20, 14, 0.34)";
      ctx.beginPath(); ctx.ellipse(0, 6, 31, 16, 0, 0, Math.PI * 2); ctx.fill();

      const grad = ctx.createRadialGradient(-4, -3, 3, 0, 0, 30);
      if (isCand) { grad.addColorStop(0, "#8fe6ff"); grad.addColorStop(1, "#1e6e8f"); }
      else if (isSel) { grad.addColorStop(0, "#ffe48a"); grad.addColorStop(1, "#9a6c18"); }
      else if (pad.row === "shield") { grad.addColorStop(0, "#b88940"); grad.addColorStop(1, "#5c3f14"); }
      else if (pad.row === "spear")  { grad.addColorStop(0, "#4e8ec4"); grad.addColorStop(1, "#1e476b"); }
      else if (pad.row === "archer") { grad.addColorStop(0, "#4ca87a"); grad.addColorStop(1, "#1b543b"); }
      else { grad.addColorStop(0, occ ? "#4fa380" : "#62c49c"); grad.addColorStop(1, occ ? "#1d523f" : "#25664d"); }

      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, 0, 29, 15.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isSel ? "#fff2a6" : "#d9ab4e";
      ctx.lineWidth = isSel ? 3.2 : 2.0; ctx.stroke();

      if (isCand) {
        ctx.fillStyle = "#fff9d6"; ctx.font = "900 11px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(occ ? "⇄互換" : "➔移此", 0, 0);
      } else if (!occ) {
        const pulse = 0.7 + 0.3 * Math.sin(time * 3.2 + pad.id);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = "#fffdf2";
        ctx.font = pad.row ? "900 13px sans-serif" : "900 18px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const ic = pad.row === "shield" ? "🛡️" : pad.row === "spear" ? "⚔️" : pad.row === "archer" ? "🏹" : "+";
        ctx.fillText(ic, 0, 0);
      }
      ctx.restore();
    }
  }

  // 統一繪製：所有普通犬兵（3種×3階）＆ 六大唯一犬武將（含奔跑步態＋衝陣無雙殘影！）
  function drawUnit(ctx, u, state, time) {
    const sp = spriteCache[u.sprite];
    const isHero = !!u.isHero;
    const baseSize = isHero
      ? (88 + Math.min(9, u.level - 1) * 4.2)
      : (70 + (u.tier - 1) * 9);

    // 1. 待機呼吸 + 奔跑步態 + 專屬出招動作 + 衝陣無雙！
    const phaseOff = u.id * 1.13;
    const breath = Math.sin(time * 3.4 + phaseOff);
    let bob = breath * 2.4;
    let lungeX = 0, jumpY = 0, tilt = Math.sin(time * 2.1 + phaseOff) * 0.025;
    let stretchX = 1 + breath * 0.022, stretchY = 1 - breath * 0.026;
    let ghostCount = 0;

    // 奔跑移動動畫（所有武將走路都有活力跳躍步態！）
    const isMoving = isHero && (u.moveTarget || u.ultDash);
    if (u.ultDash) {
      // 衝入怪物群放無雙超誇張飛躍＋5 層發光殘影！
      const d = u.ultDash;
      const p = Math.min(1, d.t / Math.max(0.01, d.dur));
      if (d.phase === "in") {
        jumpY = -Math.sin(p * Math.PI) * 42;
        tilt = 0.28 * u.facing;
        stretchX = 1.20; stretchY = 0.88;
        ghostCount = 5;
      } else if (d.phase === "impact") {
        jumpY = -18 - Math.sin(p * Math.PI * 2) * 10;
        tilt = Math.sin(p * Math.PI * 4) * 0.16;
        stretchX = 1.14; stretchY = 1.08;
        ghostCount = 3;
      } else {
        jumpY = -Math.sin(p * Math.PI) * 34;
        tilt = -0.18 * u.facing;
        ghostCount = 3;
      }
    } else if (u.moveTarget) {
      const stride = Math.abs(Math.sin(time * 13 + phaseOff));
      jumpY = -stride * 13;
      tilt = 0.14 * u.facing * (0.6 + stride * 0.5);
      stretchX = 1 + (1 - stride) * 0.08;
      stretchY = 1 - (1 - stride) * 0.07;
      ghostCount = 2;
    } else if (u.atkAnim > 0) {
      const ap = 1 - u.atkAnim;
      if (!isHero) {
        // 普通三排犬兵各自動作！
        if (u.kindId === "shield") {
          // 盾兵：舉盾前撞＋橫掃回彈
          const k = Math.sin(ap * Math.PI);
          lungeX = 14 * k * u.facing; jumpY = -5 * k; tilt = 0.18 * k * u.facing;
          stretchX = 1 + 0.15 * k; stretchY = 1 - 0.10 * k;
          ghostCount = u.tier >= 3 ? 1 : 0;
        } else if (u.kindId === "spear") {
          // 槍兵：高速前刺＋2層殘影
          const k = Math.sin(ap * Math.PI);
          lungeX = 22 * k * u.facing; jumpY = -4 * k; tilt = 0.16 * k * u.facing;
          stretchX = 1 + 0.18 * k; stretchY = 1 - 0.10 * k;
          ghostCount = 2;
        } else {
          // 弓兵：後仰拉滿弦 → 放箭前彈
          if (ap < 0.45) {
            const k = ap / 0.45;
            lungeX = -6 * k * u.facing; tilt = -0.14 * k * u.facing;
            stretchX = 0.92; stretchY = 1.08;
          } else {
            const k = Math.sin(((ap - 0.45) / 0.55) * Math.PI);
            lungeX = 8 * k * u.facing; tilt = 0.08 * k * u.facing;
            stretchX = 1 + 0.10 * k; stretchY = 1 - 0.06 * k;
          }
        }
      } else {
        // 六大犬武將專屬進階動作
        if (u.kindId === "guanyu") {
          if (ap < 0.28) { const k = ap / 0.28; lungeX = -9 * k * u.facing; tilt = -0.18 * k * u.facing; stretchX = 0.93; stretchY = 1.08; }
          else { const k = Math.sin(((ap - 0.28) / 0.72) * Math.PI); lungeX = 20 * k * u.facing; tilt = 0.25 * k * u.facing; jumpY = -8 * k; stretchX = 1 + 0.15 * k; stretchY = 1 - 0.09 * k; ghostCount = 2; }
        } else if (u.kindId === "zhaoyun") {
          const k = Math.sin(ap * Math.PI); lungeX = 26 * k * u.facing; tilt = 0.20 * k * u.facing; jumpY = -6 * k; stretchX = 1 + 0.18 * k; stretchY = 1 - 0.10 * k; ghostCount = 3;
        } else if (u.kindId === "zhangfei") {
          if (ap < 0.52) { const k = Math.sin((ap / 0.52) * Math.PI); jumpY = -28 * k; tilt = -0.12 * k * u.facing; stretchX = 0.92; stretchY = 1.12; }
          else { const k = Math.sin(((ap - 0.52) / 0.48) * Math.PI); lungeX = 12 * k * u.facing; tilt = 0.14 * k * u.facing; stretchX = 1 + 0.22 * k; stretchY = 1 - 0.18 * k; ghostCount = 1; }
        } else if (u.kindId === "zhuge") {
          const k = Math.sin(ap * Math.PI); jumpY = -15 * k; tilt = Math.sin(ap * Math.PI * 2) * 0.09; ghostCount = 1;
        } else if (u.kindId === "lubu") {
          const k = Math.sin(ap * Math.PI); jumpY = -24 * k; lungeX = 16 * k * u.facing; tilt = 0.22 * k * u.facing; ghostCount = 2;
        } else {
          const k = Math.sin(ap * Math.PI); jumpY = -12 * k; lungeX = 8 * k * u.facing;
        }
      }
    }

    ctx.save();
    ctx.translate(u.x, u.y + 4);

    // 士氣狂熱光環（犒賞三軍！）
    if (state.moraleTimer > 0) {
      drawGlow(ctx, 0, -24, 52, "#ff8833", 0.26);
    }

    // 武將專屬 2.5D 流光法陣＋前後景環繞靈火
    const haloCol = isHero
      ? (u.level >= 9 ? "#ff687a" : u.level >= 6 ? "#ffd859" : "#5ef0a8")
      : (u.tier >= 3 ? "#ffe066" : u.tier >= 2 ? "#6ee2ff" : null);

    if (haloCol) {
      const haloR = isHero ? (35 + Math.min(8, u.level - 1) * 2.2) : (26 + u.tier * 3);
      const pulse = 0.5 + 0.5 * Math.sin(time * 3.4 + u.id);
      drawGlow(ctx, 0, -4, haloR * 1.1, haloCol, isHero ? (0.24 + pulse * 0.12) : 0.16);
      ctx.save();
      ctx.scale(1, 0.54);
      ctx.globalCompositeOperation = "lighter";
      const arcRot = time * (isHero ? 1.5 : 1.0) + u.id;
      for (let k = 0; k < 2; k++) {
        const a0 = arcRot + k * Math.PI;
        ctx.strokeStyle = haloCol;
        ctx.globalAlpha = (isHero ? 0.68 : 0.45) + pulse * 0.18;
        ctx.lineWidth = isHero ? 2.8 : 2.0; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(0, 0, haloR, a0, a0 + 1.35); ctx.stroke();
      }
      ctx.restore();
    }

    // 2.5D 前後景流光靈火（武將專屬）
    const wispCnt = isHero ? (u.level >= 7 ? 3 : 2) : 0;
    const drawWisps = (frontHalf) => {
      if (wispCnt <= 0) return;
      const rx = 40, ry = 13, cy = -baseSize * 0.45;
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < wispCnt; i++) {
        const ang = time * 2.2 + (i * Math.PI * 2) / wispCnt + u.id;
        if ((Math.sin(ang) >= 0) !== frontHalf) continue;
        for (let s = 4; s >= 0; s--) {
          const sa = ang - s * 0.18;
          const frac = (5 - s) / 5;
          ctx.globalAlpha = frac * (frontHalf ? 0.82 : 0.40);
          ctx.fillStyle = s === 0 ? "#ffffff" : haloCol;
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * rx, cy + Math.sin(sa) * ry, s === 0 ? 4.0 : 2.8 * frac, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };
    drawWisps(false);

    // 2.5D 動態地面陰影（跳越高影越小）
    const shScale = Math.max(0.45, 1 + jumpY / 64);
    ctx.fillStyle = "rgba(10, 18, 12, 0.42)";
    ctx.beginPath(); ctx.ellipse(lungeX * 0.4, 2, (isHero ? 32 : 24) * shScale, (isHero ? 12 : 9) * shScale, 0, 0, Math.PI * 2); ctx.fill();

    // 高速移動／出招／衝陣殘影
    if (ghostCount > 0 && sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100, ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc, dh = ih * sc;
      for (let g = ghostCount; g >= 1; g--) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.28 / g;
        const gx = u.ultDash ? (-u.ultDash.vx * g * 0.025) : (lungeX * (1 - g * 0.34));
        const gy = u.ultDash ? (-u.ultDash.vy * g * 0.025) : (bob + jumpY * (1 - g * 0.25));
        ctx.translate(gx, gy);
        ctx.rotate(tilt * (1 - g * 0.2));
        ctx.scale(u.facing * stretchX, stretchY);
        ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
        ctx.restore();
      }
    }

    // 角色本體繪製
    ctx.save();
    ctx.translate(lungeX, bob + jumpY);
    ctx.rotate(tilt);
    ctx.scale(u.facing * stretchX, stretchY);
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100, ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
    } else {
      drawFallbackHero(ctx, u.kindId, 0, 0, baseSize * 0.72);
    }
    ctx.restore();

    drawWisps(true);

    // 頭頂簡潔銘牌（武將顯示 👑名+Lv+怒氣條；小兵顯示 階級星★）
    const badgeY = -baseSize + 14;
    if (isHero) {
      ctx.fillStyle = "rgba(24, 18, 12, 0.90)";
      roundRect(ctx, -28, badgeY - 10, 56, 18, 9); ctx.fill();
      ctx.strokeStyle = "#f6c95b"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = "#ffe999"; ctx.font = "900 10.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`👑${HEROES[u.kindId].name}·${u.level}`, 0, badgeY - 0.5);

      const ragePct = Math.min(1, Math.max(0, (u.rage || 0) / 100));
      ctx.fillStyle = "rgba(18, 22, 18, 0.85)"; ctx.fillRect(-22, badgeY + 9, 44, 4.2);
      ctx.fillStyle = ragePct >= 1 ? "#ff6838" : "#4cc3ff";
      ctx.fillRect(-22, badgeY + 9, 44 * ragePct, 4.2);

      if (u.hasPendingSkill) {
        ctx.font = "17px sans-serif";
        ctx.fillText("🌟", 0, badgeY - 22 + Math.sin(time * 7) * 3.5);
      } else if (ragePct >= 1 && state.autoUltMode === "off") {
        ctx.font = "15px sans-serif";
        ctx.fillText("🔥", 0, badgeY - 21 + Math.sin(time * 8) * 3);
      }
    } else {
      // 普通小兵：精簡階級星徽＋統帥加成小箭頭
      const stars = "★".repeat(u.tier || 1);
      ctx.fillStyle = "rgba(18, 28, 22, 0.84)";
      roundRect(ctx, -20, badgeY - 8, 40, 15, 7); ctx.fill();
      ctx.strokeStyle = u.tier >= 3 ? "#ffe066" : (u.tier >= 2 ? "#6ee2ff" : "#9db8a4");
      ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = u.tier >= 3 ? "#ffe57a" : "#f2f7ec";
      ctx.font = "900 9.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`${stars} ${u.level}`, 0, badgeY - 0.5);
      if (u.cmdBoosted) {
        ctx.fillStyle = "#ffe066"; ctx.font = "900 10px sans-serif";
        ctx.fillText("▲", 26, badgeY);
      }
    }
    if (u.canSeeStealth) { ctx.font = "12px sans-serif"; ctx.fillText("👁️", -28, badgeY); }

    ctx.restore();
  }

  // 全生物敵軍動態渲染（飛行振翅 / 疾跑前傾 / 重甲踏步 / 妖師飄浮！）
  function drawEnemy(ctx, e, state, time) {
    const def = ENEMIES[e.type];
    const sp = spriteCache[def.sprite];
    const baseSize = (def.boss ? 140 : 72) * (def.scale || 1);
    const anim = def.anim || "sprint";

    let hop = 0, tilt = 0, sx = 1, sy = 1;
    const isBlocked = e.blockedBy > 0;
    if (anim === "fly") {
      hop = 16 + Math.sin(time * 6.5 + e.id) * 8;
      tilt = Math.sin(time * 4.5 + e.id) * 0.08;
      sx = 1 + Math.sin(time * 12 + e.id) * 0.05;
    } else if (anim === "heavy") {
      const stp = Math.sin(time * (e.enraged ? 9 : 5.2) + e.id);
      hop = Math.abs(stp) * (def.boss ? 4.5 : 5);
      tilt = stp * 0.07;
      sx = 1 + (1 - Math.abs(stp)) * 0.05;
      sy = 1 - (1 - Math.abs(stp)) * 0.04;
    } else if (anim === "caster") {
      hop = 4 + Math.sin(time * 4.8 + e.id) * 4;
      tilt = Math.sin(time * 3.2 + e.id) * 0.05;
    } else {
      // sprint
      const stp = Math.abs(Math.sin(time * (e.onSlip ? 14 : 9.5) + e.id));
      hop = stp * 8.5;
      tilt = (isBlocked ? -0.08 : 0.10) * (e.facing || 1);
      sx = 1 + (1 - stp) * 0.08; sy = 1 - (1 - stp) * 0.07;
    }
    if (e.hitFlash > 0) { sx += 0.14; sy -= 0.12; }

    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.stealth && !e.revealed) ctx.globalAlpha = 0.24;

    if (def.boss) {
      ctx.save();
      ctx.rotate(time * (e.enraged ? 2.4 : 1.1));
      ctx.strokeStyle = e.enraged ? "rgba(255, 68, 88, 0.92)" : "rgba(245, 130, 56, 0.78)";
      ctx.lineWidth = e.enraged ? 4.0 : 2.8; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    const shScale = Math.max(0.5, 1 - hop / 48);
    ctx.fillStyle = "rgba(12, 16, 14, 0.34)";
    ctx.beginPath(); ctx.ellipse(0, 4, baseSize * 0.27 * shScale, baseSize * 0.10 * shScale, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(0, -hop);
    ctx.rotate(tilt);
    ctx.scale((e.facing || 1) * sx, sy);
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100, ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc, dh = ih * sc;
      if (e.hitFlash > 0) ctx.filter = "brightness(2.1) contrast(1.1)";
      ctx.drawImage(sp.img, -dw / 2, -dh + 10, dw, dh);
      ctx.filter = "none";
    } else {
      drawFallbackEnemy(ctx, def.sprite, 0, 0, baseSize * 0.72);
    }
    ctx.restore();

    if (def.boss) {
      ctx.font = "20px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(e.enraged ? "🔥" : "👑", 0, -baseSize + 6 - hop * 0.4);
    }

    if (e.shield > 0) {
      const sr = baseSize * 0.46;
      const sg = ctx.createRadialGradient(-sr * 0.25, -baseSize * 0.5 - hop, 4, 0, -baseSize * 0.42 - hop, sr);
      sg.addColorStop(0, "rgba(255,255,255,0.34)"); sg.addColorStop(0.7, "rgba(115,215,255,0.20)"); sg.addColorStop(1, "rgba(170,120,255,0.62)");
      ctx.fillStyle = sg; ctx.strokeStyle = "rgba(170,238,255,0.88)"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, -baseSize * 0.42 - hop, sr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    ctx.globalAlpha = 1;
    const barW = def.boss ? 94 : 46, barH = def.boss ? 7.5 : 5.5, barY = -baseSize + 4 - hop * 0.5;
    ctx.fillStyle = "rgba(18, 22, 18, 0.85)";
    roundRect(ctx, -barW / 2 - 1, barY - 1, barW + 2, barH + 2, 4); ctx.fill();
    ctx.fillStyle = def.boss ? "#e63946" : "#44c767";
    roundRect(ctx, -barW / 2, barY, barW * Math.max(0, e.hp / e.maxHp), barH, 3); ctx.fill();

    if (e.maxShield > 0 && e.shield > 0) {
      ctx.fillStyle = "#5ad4ff";
      roundRect(ctx, -barW / 2, barY - 5, barW * Math.max(0, e.shield / e.maxShield), 3.8, 2); ctx.fill();
    }

    let iconStr = "";
    if (e.stunTimer > 0) iconStr += "💫";
    if (e.shockTimer > 0) iconStr += "⚡";
    if (e.armorBrokenTimer > 0) iconStr += "🛡️⬇";
    if (e.antiHealTimer > 0) iconStr += "💔";
    if (e.stealth && e.revealed) iconStr += "👁️";
    if (iconStr) {
      ctx.font = "11px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(iconStr, 0, barY - 8);
    }
    ctx.restore();
  }

  function drawSkillEffects(ctx, state) {
    ctx.save();
    for (const fx of state.skillFx) {
      const p = 1 - fx.life / fx.maxLife;
      const alpha = Math.max(0, 1 - p);

      if (fx.kind === "crescent") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * (fx.dragon ? 1.35 : 0.95), fx.dragon ? "#4dffaa" : "#22d484", alpha * 0.52);
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.rotate(fx.angle);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = fx.radius * (0.58 + p * 0.52);
        const thick = (fx.dragon ? 26 : 17) * (0.45 + 0.55 * alpha);
        const cg = ctx.createRadialGradient(-thick * 0.5, 0, r * 0.65, 0, 0, r + 6);
        cg.addColorStop(0, "rgba(30,220,130,0)"); cg.addColorStop(0.55, fx.dragon ? "rgba(72,255,175,0.78)" : "rgba(36,228,142,0.68)");
        cg.addColorStop(0.88, "#c8ffe6"); cg.addColorStop(1, "#ffffff");
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(0, 0, r, -1.12, 1.12, false); ctx.arc(-thick, 0, r * 0.96, 1.02, -1.02, true); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (fx.kind === "shieldBash") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 0.9, "#ffd266", alpha * 0.48);
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.rotate(fx.angle || 0);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = fx.radius * (0.45 + p * 0.65);
        ctx.strokeStyle = "#ffe082"; ctx.lineWidth = 10 * alpha; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(0, 0, r, -0.85, 0.85); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r + 2, -0.65, 0.65); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "spearThrust") {
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.rotate(fx.angle);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const len = fx.len * (0.58 + p * 0.52);
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, "rgba(80,190,255,0)"); g.addColorStop(0.55, "#4cc8ff"); g.addColorStop(1, "#ffffff");
        ctx.strokeStyle = g; ctx.lineWidth = 11 * alpha; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.6 * alpha;
        ctx.beginPath(); ctx.moveTo(len * 0.15, 0); ctx.lineTo(len, 0); ctx.stroke();
        ctx.strokeStyle = "#9ee6ff"; ctx.lineWidth = 2.2 * alpha;
        ctx.beginPath(); ctx.ellipse(len * 0.62, 0, 6 * (1 + p), 16 * (1 + p * 0.6), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "groundSlam") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 0.95, "#ff6828", alpha * 0.48);
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.globalAlpha = alpha;
        const r = fx.radius * (0.35 + p * 0.72);
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
        g.addColorStop(0, "rgba(255,224,120,0.75)"); g.addColorStop(0.55, "rgba(235,86,36,0.45)"); g.addColorStop(1, "rgba(217,68,40,0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#ffb84d"; ctx.lineWidth = 5 * alpha;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffe58a"; ctx.lineWidth = 2.6 * alpha;
        for (let i = 0; i < 7; i++) {
          const a = (i * Math.PI * 2) / 7 + (fx.seed || 0);
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 6); ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.56); ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === "halberdCross") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.35, "#ff2a4b", alpha * 0.68);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const sz = fx.radius * (0.55 + p * 0.68);
        const w = (11 + 5 * (1 - p)) * alpha;
        [-0.68, 0.68].forEach(rot => {
          ctx.save(); ctx.rotate(rot);
          ctx.fillStyle = "#ff2446";
          ctx.beginPath(); ctx.moveTo(-sz, 0); ctx.quadraticCurveTo(0, -w * 1.4, sz, 0); ctx.quadraticCurveTo(0, w * 1.4, -sz, 0); ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.moveTo(-sz * 0.82, 0); ctx.quadraticCurveTo(0, -w * 0.45, sz * 0.82, 0); ctx.quadraticCurveTo(0, w * 0.45, -sz * 0.82, 0); ctx.fill();
          ctx.restore();
        });
        ctx.restore();
      } else if (fx.kind === "shockBurst") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.05, "#4cc8ff", alpha * 0.65);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = fx.radius * (0.38 + p * 0.76);
        ctx.strokeStyle = "#66d9ff"; ctx.lineWidth = 5.5 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.2 * alpha;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + p * 2.4;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a + 0.25) * r * 0.55, Math.sin(a + 0.25) * r * 0.55); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === "critStar") {
        drawGlow(ctx, fx.x, fx.y, fx.radius, "#ffd859", alpha * 0.55);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const s = fx.radius * (0.65 + p * 0.55);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4, rad = i % 2 === 0 ? s : s * 0.22;
          if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (fx.kind === "benevolenceWave" || fx.kind === "ultNova") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 0.9, fx.color || "#ffd859", alpha * 0.52);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * 0.9;
        const r = fx.radius * (0.2 + p * 0.85);
        ctx.strokeStyle = fx.color || "#ffe178"; ctx.lineWidth = 6 * alpha;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawProjectiles(ctx, state) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of state.projectiles) {
      if (p.trail && p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          const a = p.trail[i - 1], b = p.trail[i];
          ctx.strokeStyle = p.color; ctx.globalAlpha = (i / p.trail.length) * 0.78;
          ctx.lineWidth = (i / p.trail.length) * (p.size || 5); ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1; ctx.fillStyle = "#ffffff"; ctx.strokeStyle = p.color; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(p.x, p.y, (p.size || 4.5) * 0.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBeams(ctx, state) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const b of state.beams) {
      const a = Math.max(0, b.life / b.maxLife);
      const pts = [{ x: b.x1, y: b.y1 }];
      if (b.jagged) {
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
        for (let s = 1; s <= 4; s++) {
          const t = s / 5;
          pts.push({ x: b.x1 + dx * t + (Math.random() - 0.5) * 20, y: b.y1 + dy * t + (Math.random() - 0.5) * 20 });
        }
      }
      pts.push({ x: b.x2, y: b.y2 });
      ctx.strokeStyle = b.color; ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.globalAlpha = a * 0.42; ctx.lineWidth = (b.width || 4) * 2.1 * (0.45 + a * 0.55);
      ctx.beginPath(); pts.forEach((pt, i) => i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)); ctx.stroke();
      ctx.globalAlpha = a; ctx.lineWidth = (b.width || 4) * (0.5 + a * 0.5); ctx.stroke();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1.5, (b.width || 4) * 0.36 * a); ctx.stroke();
      if (b.jagged && pts.length >= 4) {
        ctx.strokeStyle = "#d4f6ff"; ctx.lineWidth = 1.4 * a; ctx.globalAlpha = a * 0.72;
        const mid = pts[2];
        ctx.beginPath(); ctx.moveTo(mid.x, mid.y); ctx.lineTo(mid.x + (Math.random() - 0.5) * 44, mid.y + (Math.random() - 0.5) * 36); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawParticles(ctx, state) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      if (pt.ring) {
        ctx.strokeStyle = pt.color; ctx.lineWidth = (pt.lineWidth || 3) * (0.4 + a * 0.6);
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (1.28 - a * 0.78), 0, Math.PI * 2); ctx.stroke();
      } else {
        const vx = pt.vx || 0, vy = pt.vy || 0, spd = Math.hypot(vx, vy);
        if (spd > 28) {
          const tail = Math.min(18, spd * 0.09);
          ctx.strokeStyle = pt.color; ctx.lineWidth = Math.max(1.5, pt.r * a * 0.85); ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(pt.x - (vx / spd) * tail, pt.y - (vy / spd) * tail); ctx.stroke();
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * a, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  function drawAtmosphere(ctx, stage, time) {
    ctx.save();
    if (stage.mechanicType === "snow") {
      for (let i = 0; i < 22; i++) {
        const sx = ((i * 73 + Math.sin(time * 1.1 + i) * 35 + time * 18) % MAP_W + MAP_W) % MAP_W;
        const sy = ((i * 119 + time * 52) % MAP_H);
        ctx.fillStyle = "rgba(242, 250, 255, 0.68)";
        ctx.beginPath(); ctx.arc(sx, sy, 2.1 + (i % 3) * 0.8, 0, Math.PI * 2); ctx.fill();
      }
    } else if (stage.mechanicType === "maple") {
      for (let i = 0; i < 14; i++) {
        const sx = ((i * 97 + Math.sin(time * 0.9 + i) * 40 + time * 16) % MAP_W + MAP_W) % MAP_W;
        const sy = ((i * 143 + time * 30) % MAP_H);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(time * 1.2 + i);
        ctx.fillStyle = i % 2 === 0 ? "rgba(232, 92, 48, 0.55)" : "rgba(248, 162, 58, 0.52)";
        ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.4, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else {
      for (let i = 0; i < 14; i++) {
        const dx = ((i * 97 + time * 12) % MAP_W);
        const dy = ((i * 151 + Math.sin(time + i) * 28 + time * 10) % MAP_H);
        ctx.fillStyle = "rgba(255, 232, 152, 0.34)";
        ctx.beginPath(); ctx.arc(dx, dy, 2.1 + (i % 2), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawFloatTexts(ctx, state) {
    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const f of state.floatTexts) {
      const a = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.globalAlpha = Math.max(0, a);
      const sc = f.big ? 1 + Math.max(0, (f.life / f.maxLife - 0.65) * 0.8) : 1;
      ctx.save(); ctx.translate(f.x, f.y); ctx.scale(sc, sc);
      ctx.font = `900 ${f.size || 13.5}px sans-serif`;
      ctx.lineWidth = 3.2; ctx.strokeStyle = "rgba(18, 20, 18, 0.92)";
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color || "#fffdf5"; ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  return { preloadAll, preloadStageCore, ensureStageMap, ensureWaveEnemies, ensureSprites, getPortrait, render };
})();
