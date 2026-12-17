/* =========================================================
   犬關羽：墨影塔防 v3.5 — 滿版 HD 2.5D 渲染引擎
   單一清晰箭頭路線 / 符文戰術石座 / 實質輔助金線 / 招式連攜特效
   ========================================================= */
window.TD_ART = (function () {
  const { MAP_W, MAP_H, HEROES, ENEMIES } = window.TD_DATA;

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

  const IMG_CACHE_VER = "312";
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
    const isBath = stage.id === "bathhouse";
    const bg = ctx.createLinearGradient(0, 0, 0, MAP_H);
    bg.addColorStop(0, isBath ? "#d5e0d4" : "#cfd9c6");
    bg.addColorStop(0.5, isBath ? "#e6dec8" : "#ded6be");
    bg.addColorStop(1, isBath ? "#c7d6cc" : "#c4ceb8");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, MAP_W, MAP_H);

    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    stage.path.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = "#bfb59a"; ctx.lineWidth = 70; ctx.stroke();
    ctx.strokeStyle = "#ede3cc"; ctx.lineWidth = 56; ctx.stroke();
    const sp = spriteCache[stage.mapSprite];
    ctx.fillStyle = "rgba(30, 38, 30, 0.72)";
    ctx.font = "800 18px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(sp && sp.failed ? `⚠️ 找不到底圖 ${stage.mapSprite}.jpg` : "⏳ 正在載入戰場底圖…", MAP_W / 2, 115);
    ctx.restore();
  }

  function drawFallbackHero(ctx, heroId, x, y, size) {
    const h = HEROES[heroId] || HEROES.guanyu;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = h.color;
    ctx.beginPath(); ctx.arc(0, -size * 0.45, size * 0.42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1e241d"; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = "#fff8e8";
    ctx.font = `bold ${Math.round(size * 0.34)}px sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(h.name.slice(-2), 0, -size * 0.45);
    ctx.restore();
  }

  function drawFallbackEnemy(ctx, spriteKey, x, y, size) {
    ctx.save(); ctx.translate(x, y);
    const col = spriteKey.includes("shield") ? "#6658c7"
      : spriteKey.includes("assassin") ? "#8c2b59"
      : spriteKey.includes("medic") ? "#2d9b72"
      : spriteKey.includes("dryer") ? "#d44b35" : "#d978a8";
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, -size * 0.45, size * 0.38, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#1e241d"; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.restore();
  }

  // =========================================================
  // 主繪製入口
  // =========================================================
  function render(ctx, state, cam, viewW, viewH) {
    const time = state.time;
    const stage = state.stage;

    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);
    ctx.fillStyle = stage.mechanicType === "snow" ? "#1e2a34" : (stage.mechanicType === "maple" ? "#261b15" : "#1c251d");
    ctx.fillRect(0, 0, viewW, viewH);

    const sx = 0, sy = 0;

    ctx.translate(cam.x + sx, cam.y + sy);
    ctx.scale(cam.scale, cam.scale);

    // 1. 滿版手繪底圖
    const mapSp = spriteCache[stage.mapSprite];
    if (mapSp && mapSp.ready && mapSp.img) {
      ctx.drawImage(mapSp.img, 0, 0, MAP_W, MAP_H);
    } else {
      drawFallbackMap(ctx, stage);
    }

    // 2. 單一清晰發光路徑＋流動方向箭頭
    drawSinglePathGuide(ctx, stage, state, time);

    // 3. 汜水關泡泡滑道區
    if (stage.slipZones && stage.slipZones.length) {
      drawSlipZones(ctx, stage.slipZones, time);
    }

    // 4. 劉備輔助光域與鄰位羈絆光橋
    drawSupportAurasAndLinks(ctx, state, time);

    // 5. 射程圈與反隱圈
    drawRangeRings(ctx, state);

    // 6. 9 座符文戰術石座（直接標示 ⚔️破陣 / 👁️瞭望 / 💨疾風 / ✨聚靈 / 🔥孤峰 / 💥咽喉）
    drawPads(ctx, state, time);

    // 7. Y 軸深度排序
    const drawList = [];
    for (const t of state.towers) drawList.push({ y: t.y, kind: "tower", obj: t });
    for (const e of state.enemies) if (!e.dead) drawList.push({ y: e.y, kind: "enemy", obj: e });
    drawList.sort((a, b) => a.y - b.y);

    for (const item of drawList) {
      if (item.kind === "tower") drawTower(ctx, item.obj, state, time);
      else drawEnemy(ctx, item.obj, state, time);
    }

    // 8. 六犬專屬華麗招式＋連攜雷爆＋彈道
    drawSkillEffects(ctx, state);
    drawProjectiles(ctx, state);
    drawBeams(ctx, state);
    drawParticles(ctx, state);

    // 9. 環境生命力 + 傷害跳字
    drawAtmosphere(ctx, stage, time);
    drawFloatTexts(ctx, state);

    ctx.restore();

    // 10. 無雙奧義水墨 Cut-in 橫幅（螢幕空間渲染，不擋操作、0.9秒帥氣收尾）
    if (state.cutIn && state.cutIn.life > 0) {
      drawCutInBanner(ctx, state.cutIn, viewW, viewH);
    }
  }

  // v3.5 無框、小巧、去背武將「吼出來」招式提示（絕不擋場、沒有對話框！）
  function drawCutInBanner(ctx, ci, viewW, viewH) {
    const p = 1 - ci.life / ci.maxLife;
    const enter = Math.min(1, p / 0.14);
    const exit = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
    const alpha = enter * exit;
    if (alpha <= 0.01) return;

    // 停在畫面左上方小巧區塊（完全不佔中路戰場！）
    const baseX = Math.max(48, Math.min(76, viewW * 0.15));
    const baseY = Math.max(76, Math.min(104, viewH * 0.11));
    const popScale = enter < 1 ? (0.65 + 0.45 * Math.sin(enter * Math.PI * 0.65)) : 1.0;
    // 吼叫微震（只動頭像與文字，螢幕絕不震動）
    const roarVib = p < 0.35 ? Math.sin(p * 85) * 2.2 * (1 - p / 0.35) : 0;

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. 背後柔和放射氣勢光線（無方框、無邊線）
    drawGlow(ctx, baseX, baseY, 48, ci.color || "#f6c95b", alpha * 0.48);
    ctx.save();
    ctx.translate(baseX, baseY);
    ctx.globalCompositeOperation = "lighter";
    ctx.strokeStyle = ci.color || "#ffe066";
    for (let i = 0; i < 8; i++) {
      const a = -0.75 + i * 0.22;
      const r1 = 22 + (i % 2) * 8;
      const r2 = 44 + (i % 3) * 14 + p * 12;
      ctx.globalAlpha = alpha * (0.25 + (i % 2) * 0.2);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.stroke();
    }
    ctx.restore();

    // 2. 純去背武將頭像探出吼招（已經過 processCutout 去背！）
    const sp = spriteCache[ci.heroId];
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100;
      const ih = sp.img.naturalHeight || sp.img.height || 100;
      const targetSz = 66;
      const sc = (targetSz / Math.max(iw, ih)) * popScale;
      const dw = iw * sc, dh = ih * sc;
      ctx.save();
      ctx.translate(baseX + roarVib, baseY + roarVib * 0.5);
      ctx.rotate(-0.08 + roarVib * 0.012);
      ctx.drawImage(sp.img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }

    // 3. 旁邊直接浮出斜向書法喊招大字（無底盒、像從嘴邊吼出來！）
    const txtX = baseX + 34 + (1 - enter) * -18 + roarVib;
    const txtY = baseY - 2;
    ctx.save();
    ctx.translate(txtX, txtY);
    ctx.rotate(-0.05);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    // 淡墨筆刷飛白光暈（純文字襯底，絕非方框）
    const swG = ctx.createLinearGradient(0, 0, 145, 0);
    swG.addColorStop(0, "rgba(18, 16, 12, 0.58)");
    swG.addColorStop(0.7, "rgba(18, 16, 12, 0.22)");
    swG.addColorStop(1, "rgba(18, 16, 12, 0)");
    ctx.fillStyle = swG;
    ctx.beginPath();
    ctx.ellipse(62, 2, 74, 15, -0.02, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = "900 20px sans-serif";
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(18, 12, 8, 0.94)";
    ctx.strokeText(`${ci.name}！`, 0, 0);

    const tg = ctx.createLinearGradient(0, -11, 0, 11);
    tg.addColorStop(0, "#ffffff");
    tg.addColorStop(0.45, "#ffe57f");
    tg.addColorStop(1, "#ff9e3d");
    ctx.fillStyle = tg;
    ctx.fillText(`${ci.name}！`, 0, 0);
    ctx.restore();

    ctx.restore();
  }

  // 動態鋪設 2.5D 幾何青石步道＋直角鉚釘＋動態武聖祭壇（底圖完全解耦！）
  function drawSinglePathGuide(ctx, stage, state, time) {
    const pts = stage.path;
    if (!pts || pts.length < 2) return;
    const isPrep = state.phase === "prep";
    const isSnow = stage.mechanicType === "snow";
    const isMaple = stage.mechanicType === "maple";

    ctx.save();
    ctx.lineCap = "square";
    ctx.lineJoin = "miter";
    ctx.miterLimit = 4;

    // 1. 實體雕刻道路底槽（與純淨底圖自然融合又極度清晰）
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = isSnow ? "rgba(22, 38, 52, 0.56)" : (isMaple ? "rgba(24, 15, 10, 0.62)" : "rgba(22, 30, 20, 0.54)");
    ctx.lineWidth = 48;
    ctx.stroke();

    ctx.strokeStyle = isSnow ? "rgba(182, 206, 224, 0.50)" : (isMaple ? "rgba(140, 104, 72, 0.48)" : "rgba(228, 214, 178, 0.48)");
    ctx.lineWidth = 40;
    ctx.stroke();

    // 2. 暖金流動導引線
    ctx.globalAlpha = isPrep ? 0.94 : 0.56;
    ctx.strokeStyle = isSnow ? "#9eeeff" : "#ffe07d";
    ctx.lineWidth = isPrep ? 4.0 : 2.8;
    ctx.setLineDash([12, 16]);
    ctx.lineDashOffset = -time * (isPrep ? 64 : 36);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3. 沿路線等距方向箭頭
    const segLens = [];
    let totalLen = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      segLens.push(l); totalLen += l;
    }
    const spacing = 145;
    const offset = (time * 66) % spacing;
    ctx.globalAlpha = isPrep ? 0.92 : 0.55;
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

    // 4. 直角幾何轉角鉚釘
    ctx.globalAlpha = isPrep ? 0.88 : 0.48;
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.fillStyle = "#ffe27d"; ctx.strokeStyle = "#182018"; ctx.lineWidth = 1.8;
      ctx.fillRect(pts[i].x - 4.5, pts[i].y - 4.5, 9, 9);
      ctx.strokeRect(pts[i].x - 4.5, pts[i].y - 4.5, 9, 9);
    }

    // 5. 入口「敵」軍門徽章
    const p0 = pts[0];
    ctx.globalAlpha = 0.98;
    ctx.fillStyle = "#b82d25";
    ctx.beginPath(); ctx.arc(p0.x, p0.y, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#ffe58a"; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.fillStyle = "#fff7e0"; ctx.font = "900 14px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("敵", p0.x, p0.y + 1);

    // 6. 終點程式動態「八角武聖祭壇」（不再依賴底圖畫死！）
    const pEnd = pts[pts.length - 1];
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.save();
    ctx.translate(pEnd.x, pEnd.y);
    ctx.fillStyle = "rgba(12, 18, 14, 0.45)";
    ctx.beginPath(); ctx.ellipse(0, 8, 56, 32, 0, 0, Math.PI * 2); ctx.fill();

    // 八角石台
    ctx.beginPath();
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4 + Math.PI / 8;
      const rx = Math.cos(a) * 52, ry = Math.sin(a) * 30;
      if (k === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    const ag = ctx.createRadialGradient(0, -4, 6, 0, 0, 52);
    ag.addColorStop(0, "#fff2c2"); ag.addColorStop(0.55, "#c9a55b"); ag.addColorStop(1, "#5c4a26");
    ctx.fillStyle = ag; ctx.fill();
    ctx.strokeStyle = "#ffe48a"; ctx.lineWidth = 2.8; ctx.stroke();

    // 祭壇陣法脈動光環
    ctx.strokeStyle = `rgba(124, 242, 192, ${0.48 + pulse * 0.38})`;
    ctx.lineWidth = 3;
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
      grad.addColorStop(0.7, `rgba(182, 168, 255, ${0.20 + pulse * 0.08})`);
      grad.addColorStop(1, "rgba(128, 232, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r, z.r * 0.72, 0, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = `rgba(140, 236, 255, ${0.5 + pulse * 0.3})`;
      ctx.lineWidth = 2.2; ctx.setLineDash([7, 7]);
      ctx.beginPath(); ctx.ellipse(z.x, z.y, z.r * 0.92, z.r * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);

      for (let b = 0; b < 4; b++) {
        const ang = time * 0.9 + b * 1.6 + idx;
        const bx = z.x + Math.cos(ang) * (z.r * 0.52);
        const by = z.y + Math.sin(ang * 1.2) * (z.r * 0.34) - ((time * 16 + b * 9) % 18);
        ctx.fillStyle = "rgba(235, 252, 255, 0.62)";
        ctx.strokeStyle = "rgba(120, 215, 255, 0.88)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(bx, by, 3.5 + (b % 3) * 1.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      ctx.fillStyle = "rgba(16, 58, 82, 0.84)";
      roundRect(ctx, z.x - 40, z.y - 10, 80, 20, 10); ctx.fill();
      ctx.fillStyle = "#dcf8ff"; ctx.font = "800 10.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("❄️冰道 ⚡+45%", z.x, z.y);
    }
    ctx.restore();
  }

  function drawSupportAurasAndLinks(ctx, state, time) {
    ctx.save();
    for (const t of state.towers) {
      if (t.heroId === "liubei") {
        const auraR = t.effAuraRange || t.effRange;
        const g = ctx.createRadialGradient(t.x, t.y, 14, t.x, t.y, auraR);
        g.addColorStop(0, "rgba(255, 218, 92, 0.24)");
        g.addColorStop(0.75, "rgba(255, 204, 72, 0.08)");
        g.addColorStop(1, "rgba(255, 204, 72, 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(t.x, t.y, auraR, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = "rgba(255, 216, 92, 0.62)";
        ctx.lineWidth = 2.2; ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -time * 18;
        ctx.beginPath(); ctx.arc(t.x, t.y, auraR, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    for (const link of state.bondLinks) {
      ctx.strokeStyle = link.color;
      ctx.lineWidth = link.thick || 4;
      ctx.globalAlpha = 0.74 + 0.2 * Math.sin(time * 4.5);
      ctx.beginPath(); ctx.moveTo(link.x1, link.y1); ctx.lineTo(link.x2, link.y2); ctx.stroke();

      const prog = (time * 0.65) % 1;
      const px = link.x1 + (link.x2 - link.x1) * prog;
      const py = link.y1 + (link.y2 - link.y1) * prog;
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff9dc";
      ctx.beginPath(); ctx.arc(px, py, 4.8, 0, Math.PI * 2); ctx.fill();
    }

    if (state.selectedPadId !== null && state.previewHeroId && !state.movingTowerId) {
      const pad = state.stage.pads[state.selectedPadId];
      if (pad && !state.towers.find(t => t.padId === pad.id)) {
        for (const t of state.towers) {
          if (Math.hypot(t.x - pad.x, t.y - pad.y) <= window.TD_DATA.ECON.adjDist) {
            ctx.strokeStyle = "rgba(255, 224, 102, 0.92)";
            ctx.lineWidth = 3; ctx.setLineDash([8, 6]);
            ctx.beginPath(); ctx.moveTo(pad.x, pad.y); ctx.lineTo(t.x, t.y); ctx.stroke();
          }
        }
      }
    }
    ctx.restore();
  }

  function drawRangeRings(ctx, state) {
    ctx.save();
    for (const t of state.towers) {
      if (t.canSeeStealth) {
        ctx.strokeStyle = "rgba(74, 185, 255, 0.30)";
        ctx.lineWidth = 1.8; ctx.setLineDash([6, 8]);
        ctx.beginPath(); ctx.arc(t.x, t.y, t.effRange, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    if (state.selectedPadId !== null) {
      const pad = state.stage.pads[state.selectedPadId];
      if (pad) {
        const tower = state.towers.find(t => t.padId === pad.id);
        let r = 0, isTrueSight = false;
        if (tower) { r = tower.effRange; isTrueSight = tower.canSeeStealth; }
        else if (state.previewHeroId) {
          const h = HEROES[state.previewHeroId];
          r = h.range;
          isTrueSight = !!h.trueSight;
        }
        if (r > 0) {
          ctx.fillStyle = isTrueSight ? "rgba(65, 175, 255, 0.14)" : "rgba(62, 184, 132, 0.14)";
          ctx.strokeStyle = isTrueSight ? "rgba(92, 204, 255, 0.9)" : "rgba(246, 201, 91, 0.92)";
          ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.arc(pad.x, pad.y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  // 自由佈陣翡翠石座（統一無角色限制，清爽高辨識）
  function drawPads(ctx, state, time) {
    const movingTower = state.movingTowerId ? state.towers.find(t => t.id === state.movingTowerId) : null;

    for (const pad of state.stage.pads) {
      const occupant = state.towers.find(t => t.padId === pad.id);
      const isSel = state.selectedPadId === pad.id;
      const isMoveCandidate = movingTower && movingTower.padId !== pad.id;

      ctx.save();
      ctx.translate(pad.x, pad.y);

      ctx.fillStyle = "rgba(15, 24, 18, 0.34)";
      ctx.beginPath(); ctx.ellipse(0, 6, 30, 16, 0, 0, Math.PI * 2); ctx.fill();

      const grad = ctx.createRadialGradient(-5, -3, 3, 0, 0, 29);
      if (isMoveCandidate) {
        grad.addColorStop(0, "#8fe6ff"); grad.addColorStop(1, "#1e6e8f");
      } else if (isSel) {
        grad.addColorStop(0, "#86ecc3"); grad.addColorStop(1, "#1e6e52");
      } else if (occupant) {
        grad.addColorStop(0, "#50a884"); grad.addColorStop(1, "#1e5642");
      } else {
        grad.addColorStop(0, "#63c79e"); grad.addColorStop(1, "#25694f");
      }
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, 0, 28, 15.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isMoveCandidate ? "#fff08a" : (isSel ? "#ffe57a" : "#d9ab4e");
      ctx.lineWidth = (isSel || isMoveCandidate) ? 3.2 : 2.1;
      ctx.stroke();

      if (isMoveCandidate) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 6 + pad.id);
        ctx.strokeStyle = `rgba(140, 232, 255, ${0.55 + pulse * 0.45})`;
        ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.ellipse(0, 0, 35 + pulse * 4, 20 + pulse * 2.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "#fff9d6"; ctx.font = "900 11.5px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(occupant ? "⇄互換" : "➔移此", 0, -0.5);
      } else if (!occupant) {
        const pulse = 0.72 + 0.28 * Math.sin(time * 3.2 + pad.id);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = "#fffdf2";
        ctx.font = "900 18px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("+", 0, -0.5);
      }

      if (isSel) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#ffe57a"; ctx.lineWidth = 2.4;
        ctx.setLineDash([7, 5]); ctx.lineDashOffset = -time * 28;
        ctx.beginPath(); ctx.ellipse(0, 0, 37, 21, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawTower(ctx, t, state, time) {
    const sp = spriteCache[t.heroId];
    const baseSize = 82 + Math.min(9, t.level - 1) * 5.6;
    // v3.3 2.5D 角色專屬動態骨架模擬（呼吸伸縮＋前搖蓄力＋躍起/突刺/浮空＋高速殘影！）
    const breath = Math.sin(time * 3.2 + t.padId);
    const bob = breath * 2.2;
    const ap = t.atkAnim > 0 ? (1 - t.atkAnim) : 0; // 0 -> 1 攻擊進度
    let lungeX = 0, jumpY = 0, tilt = 0, stretchX = 1 + breath * 0.02, stretchY = 1 - breath * 0.025;
    let ghostCount = 0, ghostCol = HEROES[t.heroId].color || "#ffe066";

    if (t.atkAnim > 0) {
      if (t.heroId === "guanyu") {
        // 關羽：後拉蓄力 → 前傾大橫掃＋翡翠殘影
        if (ap < 0.28) {
          const k = ap / 0.28;
          lungeX = -8 * k * t.facing; tilt = -0.16 * k * t.facing;
          stretchX = 0.94; stretchY = 1.07;
        } else {
          const k = Math.sin(((ap - 0.28) / 0.72) * Math.PI);
          lungeX = 18 * k * t.facing; tilt = 0.24 * k * t.facing; jumpY = -6 * k;
          stretchX = 1 + 0.13 * k; stretchY = 1 - 0.08 * k;
          ghostCount = 2; ghostCol = "#4dffaa";
        }
      } else if (t.heroId === "zhaoyun") {
        // 趙雲：極速突刺衝鋒＋3 層銀藍殘影
        const k = Math.sin(ap * Math.PI);
        lungeX = 24 * k * t.facing; tilt = 0.18 * k * t.facing; jumpY = -5 * k;
        stretchX = 1 + 0.18 * k; stretchY = 1 - 0.10 * k;
        ghostCount = 3; ghostCol = "#66d4ff";
      } else if (t.heroId === "zhangfei") {
        // 張飛：高高躍起 → 落地重鎚擠壓回彈
        if (ap < 0.55) {
          const k = Math.sin((ap / 0.55) * Math.PI);
          jumpY = -26 * k; tilt = -0.12 * k * t.facing;
          stretchX = 0.92; stretchY = 1.12;
        } else {
          const k = Math.sin(((ap - 0.55) / 0.45) * Math.PI);
          lungeX = 10 * k * t.facing; tilt = 0.14 * k * t.facing;
          stretchX = 1 + 0.22 * k; stretchY = 1 - 0.18 * k;
          ghostCount = 1; ghostCol = "#ff7844";
        }
      } else if (t.heroId === "zhuge") {
        // 諸葛亮：羽扇施法懸浮昇空＋法陣微擺
        const k = Math.sin(ap * Math.PI);
        jumpY = -14 * k; tilt = Math.sin(ap * Math.PI * 2) * 0.08;
        stretchX = 0.96 + 0.04 * k; stretchY = 1.06 * (1 + 0.04 * k);
        ghostCount = 1; ghostCol = "#66d9ff";
      } else if (t.heroId === "lubu") {
        // 呂布：霸氣騰空劈落＋猩紅殘影
        const k = Math.sin(ap * Math.PI);
        jumpY = -22 * k; lungeX = 14 * k * t.facing; tilt = 0.20 * k * t.facing;
        stretchX = 1 + 0.12 * k; stretchY = 1 - 0.06 * k;
        ghostCount = 2; ghostCol = "#ff3355";
      } else {
        // 劉備：振奮小跳＋金光環繞
        const k = Math.sin(ap * Math.PI);
        jumpY = -11 * k; lungeX = 8 * k * t.facing;
        stretchX = 1 + 0.07 * k; stretchY = 1 - 0.05 * k;
      }
    }

    ctx.save();
    ctx.translate(t.x, t.y + 4);

    if (t.buffs && t.buffs.length > 0) {
      ctx.strokeStyle = "rgba(255, 224, 102, 0.82)";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, 0, 39, 22, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (state.snackTimer > 0) {
      ctx.strokeStyle = "rgba(255, 130, 68, 0.85)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 44 + Math.sin(time * 12) * 3, 25, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // v3.5 質感升級：柔和流光地面法陣 + 真 2.5D 前後景流光靈火（徹底拿掉粗糙虛線圈與菱形片！）
    const lv = t.level;
    const isHigh = lv >= 2;
    const haloCol = lv >= 10 ? "#ff687a" : lv >= 7 ? "#ffd859" : lv >= 4 ? "#5cd8ff" : "#5ef0a8";
    const haloR = 32 + Math.min(9, lv - 1) * 2.6;

    // 1. 柔和地面法陣（多層淡流光弧，在角色身後）
    if (isHigh) {
      const pulse = 0.5 + 0.5 * Math.sin(time * (lv >= 7 ? 4.2 : 2.8) + t.padId);
      drawGlow(ctx, 0, -4, haloR * 1.15, haloCol, 0.20 + pulse * 0.12);

      ctx.save();
      ctx.scale(1, 0.54);
      ctx.globalCompositeOperation = "lighter";
      // 柔和內光圈
      ctx.strokeStyle = haloCol;
      ctx.globalAlpha = 0.34 + pulse * 0.16;
      ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(0, 0, haloR * 0.78, 0, Math.PI * 2); ctx.stroke();

      // 兩段漸隱弧光慢速流動（像網遊精細法陣，而非粗糙虛線！）
      const arcRot = time * (lv >= 10 ? 1.8 : 1.0) + t.padId;
      for (let k = 0; k < 2; k++) {
        const a0 = arcRot + k * Math.PI;
        ctx.strokeStyle = haloCol;
        ctx.globalAlpha = 0.65 + pulse * 0.2;
        ctx.lineWidth = lv >= 7 ? 3.0 : 2.2;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(0, 0, haloR, a0, a0 + 1.35); ctx.stroke();
        // 弧頭白熱亮點
        const hx = Math.cos(a0 + 1.35) * haloR, hy = Math.sin(a0 + 1.35) * haloR;
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = 0.85;
        ctx.beginPath(); ctx.arc(hx, hy, 2.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // 2. 預計算 2.5D 環繞靈火（帶弧形流光拖尾，分前後景遮擋角色！）
    const wispCnt = lv >= 10 ? 3 : (lv >= 5 || (t.weaponTier || 0) >= 3 ? 2 : 0);
    const drawWisps = (frontHalf) => {
      if (wispCnt <= 0) return;
      const wSpd = lv >= 8 ? 2.4 : 1.8;
      const rx = 38 + Math.min(8, lv - 4) * 1.8;
      const ry = 13;
      const cy = -baseSize * 0.44;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < wispCnt; i++) {
        const ang = time * wSpd + (i * Math.PI * 2) / wispCnt + t.padId;
        const isFront = Math.sin(ang) >= 0;
        if (isFront !== frontHalf) continue;
        // 繪製漸細弧光拖尾（6 段）
        for (let s = 5; s >= 0; s--) {
          const sa = ang - s * 0.16;
          const sx = Math.cos(sa) * rx;
          const sy = cy + Math.sin(sa) * ry + Math.sin(sa * 2) * 3;
          const frac = (6 - s) / 6;
          ctx.globalAlpha = frac * (frontHalf ? 0.85 : 0.45);
          ctx.fillStyle = s === 0 ? "#ffffff" : haloCol;
          ctx.beginPath();
          ctx.arc(sx, sy, (s === 0 ? 4.2 : 3.2 * frac), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    // 繪製背後半圈靈火
    drawWisps(false);

    // 2.5D 動態地面影子（躍起越高影子越收縮，立體感瞬間出來）
    const shScale = Math.max(0.55, 1 + jumpY / 60);
    ctx.fillStyle = "rgba(10, 18, 12, 0.40)";
    ctx.beginPath(); ctx.ellipse(lungeX * 0.45, 2, 30 * shScale, 12 * shScale, 0, 0, Math.PI * 2); ctx.fill();

    // 高速出招殘影（趙雲/關羽/呂布/張飛）
    if (ghostCount > 0 && sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100, ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc, dh = ih * sc;
      for (let g = ghostCount; g >= 1; g--) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.24 / g;
        ctx.translate(lungeX * (1 - g * 0.32), bob + jumpY * (1 - g * 0.25));
        ctx.rotate(tilt * (1 - g * 0.25));
        ctx.scale(t.facing * stretchX, stretchY);
        ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
        ctx.restore();
      }
    }

    // 角色本體繪製（套用 2.5D 位移、躍起、傾斜與伸縮）
    ctx.save();
    ctx.translate(lungeX, bob + jumpY);
    ctx.rotate(tilt);
    ctx.scale(t.facing * stretchX, stretchY);
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100, ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
    } else {
      drawFallbackHero(ctx, t.heroId, 0, 0, baseSize * 0.7);
    }
    ctx.restore();

    // 繪製前景半圈靈火（真正從身體前方掠過！）
    drawWisps(true);

    // Lv.4+ 柔和上升星屑微粒
    if (lv >= 4) {
      const moteCnt = lv >= 10 ? 6 : (lv >= 7 ? 4 : 2);
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let m = 0; m < moteCnt; m++) {
        const prog = ((time * 0.78 + m / moteCnt + t.padId * 0.17) % 1);
        const mx = Math.sin(prog * 5 + m * 2.1) * 24;
        const my = -8 - prog * (baseSize * 0.85);
        ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.78;
        ctx.fillStyle = haloCol;
        ctx.beginPath(); ctx.arc(mx, my, 2.0 + (m % 2), 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    const badgeY = -baseSize + 14;
    ctx.fillStyle = "rgba(22, 32, 25, 0.88)";
    roundRect(ctx, -23, badgeY - 10, 46, 18, 9); ctx.fill();
    ctx.strokeStyle = t.level >= 10 ? "#ff6b78" : (t.level >= 8 ? "#ffe066" : (t.level >= 5 ? "#7cf2c0" : "#d4a13e"));
    ctx.lineWidth = t.level >= 8 ? 2.0 : 1.4; ctx.stroke();
    ctx.fillStyle = t.level >= 10 ? "#ffb3ba" : (t.level >= 8 ? "#ffe57a" : "#fff5db");
    ctx.font = "900 10.5px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`Lv.${t.level}`, 0, badgeY - 0.5);

    if (t.canSeeStealth) { ctx.font = "13px sans-serif"; ctx.fillText("👁️", 30, badgeY); }
    if (t.buffs && t.buffs.length > 0) {
      ctx.fillStyle = "#ffd954"; ctx.font = "900 10.5px sans-serif";
      ctx.fillText(`▲${t.buffs.length}`, -31, badgeY);
    }
    if (t.cards && (t.cards[0] || t.cards[1])) {
      const CARDS = window.TD_DATA.CARDS;
      const icons = t.cards.filter(Boolean).map(cid => (CARDS[cid] ? CARDS[cid].icon : "🃏")).join("");
      ctx.font = "12px sans-serif";
      ctx.fillText(icons, 0, badgeY - 17);
    }
    // 迷你怒氣條（在 Lv 銘牌正下方）
    const ragePct = Math.min(1, Math.max(0, (t.rage || 0) / 100));
    ctx.fillStyle = "rgba(18, 22, 18, 0.85)";
    ctx.fillRect(-20, badgeY + 9, 40, 4);
    ctx.fillStyle = ragePct >= 1 ? "#ff8c42" : "#4cc3ff";
    ctx.fillRect(-20, badgeY + 9, 40 * ragePct, 4);

    // 頭頂跳動提示（優先顯示 🌟 未選技能，否則手動滿怒顯示 ⚡）
    if (t.hasPendingSkill) {
      const bounce = Math.sin(time * 7) * 4;
      ctx.font = "18px sans-serif";
      ctx.fillText("🌟", 0, badgeY - 34 + bounce);
    } else if (ragePct >= 1 && state.autoUltMode === "off") {
      const bounce = Math.sin(time * 8) * 3.5;
      ctx.font = "16px sans-serif";
      ctx.fillText("⚡", 0, badgeY - 33 + bounce);
    }
    ctx.restore();
  }

  function drawEnemy(ctx, e, state, time) {
    const def = ENEMIES[e.type];
    const sp = spriteCache[def.sprite];
    const baseSize = (def.boss ? 142 : 74) * (def.scale || 1);
    const hop = Math.abs(Math.sin(time * (e.onSlip ? 12 : 7.5) + e.id)) * (def.boss ? 4 : 6);
    const hitSquash = e.hitFlash > 0 ? 0.12 : 0;

    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.stealth && !e.revealed) ctx.globalAlpha = 0.24;

    if (def.boss) {
      ctx.save();
      ctx.rotate(time * (e.enraged ? 2.4 : 1.1));
      ctx.strokeStyle = e.enraged ? "rgba(255, 68, 88, 0.92)" : (e.type === "boss_vet" ? "rgba(182, 85, 255, 0.82)" : "rgba(245, 130, 56, 0.78)");
      ctx.lineWidth = e.enraged ? 4.2 : 3; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = "rgba(12, 16, 14, 0.34)";
    ctx.beginPath(); ctx.ellipse(0, 4, baseSize * 0.28, baseSize * 0.11, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(0, -hop);
    ctx.scale((e.facing || 1) * (1 + hitSquash), 1 - hitSquash);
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

    if (def.boss && e.type !== "boss_vet") {
      ctx.font = "22px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(e.enraged ? "🔥" : "👑", 0, -baseSize + 10);
    }

    if (e.shield > 0) {
      const sr = baseSize * 0.48;
      const sg = ctx.createRadialGradient(-sr * 0.25, -baseSize * 0.5, 4, 0, -baseSize * 0.42, sr);
      sg.addColorStop(0, "rgba(255, 255, 255, 0.36)");
      sg.addColorStop(0.7, "rgba(115, 215, 255, 0.22)");
      sg.addColorStop(1, "rgba(170, 120, 255, 0.65)");
      ctx.fillStyle = sg; ctx.strokeStyle = "rgba(170, 238, 255, 0.9)"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, -baseSize * 0.42, sr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    ctx.globalAlpha = 1;
    const barW = def.boss ? 96 : 50, barH = def.boss ? 8 : 6, barY = -baseSize + 4;
    ctx.fillStyle = "rgba(18, 22, 18, 0.85)";
    roundRect(ctx, -barW / 2 - 1, barY - 1, barW + 2, barH + 2, 4); ctx.fill();
    ctx.fillStyle = def.boss ? "#e63946" : "#44c767";
    roundRect(ctx, -barW / 2, barY, barW * Math.max(0, e.hp / e.maxHp), barH, 3); ctx.fill();

    if (e.maxShield > 0 && e.shield > 0) {
      ctx.fillStyle = "#5ad4ff";
      roundRect(ctx, -barW / 2, barY - 5, barW * Math.max(0, e.shield / e.maxShield), 4, 2); ctx.fill();
    }

    let iconStr = "";
    if (e.stunTimer > 0) iconStr += "💫";
    if (e.shockTimer > 0) iconStr += "⚡";
    if (e.armorBrokenTimer > 0) iconStr += "🛡️⬇";
    if (e.onSlip) iconStr += "🫧";
    if (e.antiHealTimer > 0) iconStr += "💔";
    if (e.poisonStacks > 0) iconStr += "☠️";
    if (e.stealth && e.revealed) iconStr += "👁️";
    if (e.spawnInvuln > 0) iconStr = "🛡️出陣";
    if (iconStr) {
      ctx.font = "12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(iconStr, 0, barY - 9);
    }
    ctx.restore();
  }

  function drawSkillEffects(ctx, state) {
    ctx.save();
    for (const fx of state.skillFx) {
      const p = 1 - fx.life / fx.maxLife;
      const alpha = Math.max(0, 1 - p);

      if (fx.kind === "crescent") {
        // 關羽：真・實心漸細彎月刀鋒（非單純圓弧線條！）
        drawGlow(ctx, fx.x, fx.y, fx.radius * (fx.dragon ? 1.35 : 0.95), fx.dragon ? "#4dffaa" : "#22d484", alpha * 0.50);
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.rotate(fx.angle);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.58 + p * 0.52);
        const thick = (fx.dragon ? 26 : 17) * (0.45 + 0.55 * alpha);
        const cg = ctx.createRadialGradient(-thick * 0.5, 0, r * 0.65, 0, 0, r + 6);
        cg.addColorStop(0, "rgba(30, 220, 130, 0.0)");
        cg.addColorStop(0.55, fx.dragon ? "rgba(72, 255, 175, 0.78)" : "rgba(36, 228, 142, 0.68)");
        cg.addColorStop(0.88, "#c8ffe6");
        cg.addColorStop(1, "#ffffff");
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.arc(0, 0, r, -1.12, 1.12, false);
        ctx.arc(-thick, 0, r * 0.96, 1.02, -1.02, true);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (fx.kind === "spearThrust") {
        // 趙雲：破空圓錐氣流＋電光銀槍貫穿
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.rotate(fx.angle);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        const len = fx.len * (0.58 + p * 0.52);
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, "rgba(80, 190, 255, 0)"); g.addColorStop(0.55, "#4cc8ff"); g.addColorStop(1, "#ffffff");
        ctx.strokeStyle = g; ctx.lineWidth = 12 * alpha; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4 * alpha;
        ctx.beginPath(); ctx.moveTo(len * 0.15, 0); ctx.lineTo(len, 0); ctx.stroke();
        // 破空氣環
        ctx.strokeStyle = "#9ee6ff"; ctx.lineWidth = 2.5 * alpha;
        ctx.beginPath(); ctx.ellipse(len * 0.62, 0, 7 * (1 + p), 18 * (1 + p * 0.6), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        drawGlow(ctx, fx.x + Math.cos(fx.angle) * fx.len * 0.8, fx.y + Math.sin(fx.angle) * fx.len * 0.8, 38, "#66d4ff", alpha * 0.55);
      } else if (fx.kind === "groundSlam") {
        // 張飛：岩漿裂縫＋橘紅震波＋光暈衝擊
        drawGlow(ctx, fx.x, fx.y, fx.radius * 0.95, "#ff6828", alpha * 0.45);
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.globalAlpha = alpha;
        const r = fx.radius * (0.35 + p * 0.72);
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
        g.addColorStop(0, "rgba(255, 224, 120, 0.75)");
        g.addColorStop(0.55, "rgba(235, 86, 36, 0.45)");
        g.addColorStop(1, "rgba(217, 68, 40, 0)");
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#ffb84d"; ctx.lineWidth = 5 * alpha;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffe58a"; ctx.lineWidth = 2.8 * alpha;
        for (let i = 0; i < 7; i++) {
          const a = (i * Math.PI * 2) / 7 + fx.seed;
          ctx.beginPath(); ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 6);
          ctx.lineTo(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.56); ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === "halberdCross") {
        // 呂布：銳利漸細菱形十字血刃（兩端尖銳＋白熱中脊）
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.35, "#ff2a4b", alpha * 0.68);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        const sz = fx.radius * (0.55 + p * 0.68);
        const w = (11 + 5 * (1 - p)) * alpha;
        [-0.68, 0.68].forEach(rot => {
          ctx.save(); ctx.rotate(rot);
          ctx.fillStyle = "#ff2446";
          ctx.beginPath();
          ctx.moveTo(-sz, 0); ctx.quadraticCurveTo(0, -w * 1.4, sz, 0); ctx.quadraticCurveTo(0, w * 1.4, -sz, 0);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.moveTo(-sz * 0.82, 0); ctx.quadraticCurveTo(0, -w * 0.45, sz * 0.82, 0); ctx.quadraticCurveTo(0, w * 0.45, -sz * 0.82, 0);
          ctx.fill();
          ctx.restore();
        });
        ctx.restore();
      } else if (fx.kind === "shockBurst") {
        // 感電引雷：電球閃耀＋分叉電網
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.05, "#4cc8ff", alpha * 0.65);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.38 + p * 0.76);
        ctx.strokeStyle = "#66d9ff"; ctx.lineWidth = 6 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.4 * alpha;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + p * 2.4;
          const mx = Math.cos(a + 0.25) * r * 0.55, my = Math.sin(a + 0.25) * r * 0.55;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(mx, my);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === "critStar") {
        // 漫畫風暴擊白色十字星芒！
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.1, "#ffd859", alpha * 0.6);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        const s = fx.radius * (0.65 + p * 0.6);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          const rad = i % 2 === 0 ? s : s * 0.22;
          if (i === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (fx.kind === "tigerNova") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.1, "#b84dff", alpha * 0.58);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.3 + p * 0.8);
        ctx.strokeStyle = "#e28fff"; ctx.lineWidth = 7 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 3 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "bubbleSlow") {
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.globalAlpha = alpha * 0.8;
        const r = fx.radius * (0.4 + p * 0.65);
        ctx.fillStyle = "rgba(110, 224, 255, 0.25)";
        ctx.strokeStyle = "#7be8ff"; ctx.lineWidth = 2.5 * alpha;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.65, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "benevolenceWave") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 0.55, "#ffd859", alpha * 0.35);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha * 0.85;
        const r = fx.radius * (0.2 + p * 0.85);
        ctx.strokeStyle = "#ffe178"; ctx.lineWidth = 5 * alpha;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawProjectiles(ctx, state) {
    ctx.save();
    for (const p of state.projectiles) {
      if (p.trail && p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          const a = p.trail[i - 1], b = p.trail[i];
          ctx.strokeStyle = p.color; ctx.globalAlpha = (i / p.trail.length) * 0.7;
          ctx.lineWidth = (i / p.trail.length) * (p.size || 6); ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1; ctx.fillStyle = "#fff9e6"; ctx.strokeStyle = p.color; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size || 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBeams(ctx, state) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const b of state.beams) {
      const a = Math.max(0, b.life / b.maxLife);
      ctx.globalAlpha = a;
      const pts = [{ x: b.x1, y: b.y1 }];
      if (b.jagged) {
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
        for (let s = 1; s <= 4; s++) {
          const t = s / 5;
          pts.push({ x: b.x1 + dx * t + (Math.random() - 0.5) * 20, y: b.y1 + dy * t + (Math.random() - 0.5) * 20 });
        }
      }
      pts.push({ x: b.x2, y: b.y2 });

      // 外層光柱
      ctx.strokeStyle = b.color;
      ctx.lineWidth = (b.width || 4) * 2.1 * (0.45 + a * 0.55);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.globalAlpha = a * 0.42;
      ctx.beginPath(); pts.forEach((pt, i) => i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)); ctx.stroke();

      // 中層本體
      ctx.globalAlpha = a;
      ctx.lineWidth = (b.width || 4) * (0.5 + a * 0.5);
      ctx.stroke();

      // 核心白熱電芯
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(1.6, (b.width || 4) * 0.36 * a);
      ctx.stroke();

      // 閃電分叉細電弧（更有真天雷感！）
      if (b.jagged && pts.length >= 4) {
        ctx.strokeStyle = "#d4f6ff";
        ctx.lineWidth = 1.4 * a;
        ctx.globalAlpha = a * 0.72;
        const mid = pts[2];
        ctx.beginPath();
        ctx.moveTo(mid.x, mid.y);
        ctx.lineTo(mid.x + (Math.random() - 0.5) * 44, mid.y + (Math.random() - 0.5) * 36);
        ctx.stroke();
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
        const vx = pt.vx || 0, vy = pt.vy || 0;
        const spd = Math.hypot(vx, vy);
        if (spd > 28) {
          const tail = Math.min(18, spd * 0.09);
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = Math.max(1.5, pt.r * a * 0.85);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y);
          ctx.lineTo(pt.x - (vx / spd) * tail, pt.y - (vy / spd) * tail);
          ctx.stroke();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * a * 0.45, 0, Math.PI * 2); ctx.fill();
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
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 73 + Math.sin(time * 1.1 + i) * 35 + time * 18) % MAP_W + MAP_W) % MAP_W;
        const sy = ((i * 119 + time * 52) % MAP_H);
        ctx.fillStyle = "rgba(242, 250, 255, 0.72)";
        ctx.beginPath(); ctx.arc(sx, sy, 2.2 + (i % 3) * 0.9, 0, Math.PI * 2); ctx.fill();
      }
    } else if (stage.mechanicType === "maple") {
      for (let i = 0; i < 16; i++) {
        const sx = ((i * 97 + Math.sin(time * 0.9 + i) * 40 + time * 16) % MAP_W + MAP_W) % MAP_W;
        const sy = ((i * 143 + time * 30) % MAP_H);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(time * 1.2 + i);
        ctx.fillStyle = i % 2 === 0 ? "rgba(232, 92, 48, 0.58)" : "rgba(248, 162, 58, 0.55)";
        ctx.beginPath(); ctx.ellipse(0, 0, 5, 2.5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else {
      for (let i = 0; i < 16; i++) {
        const dx = ((i * 97 + time * 12) % MAP_W);
        const dy = ((i * 151 + Math.sin(time + i) * 28 + time * 10) % MAP_H);
        ctx.fillStyle = "rgba(255, 232, 152, 0.36)";
        ctx.beginPath(); ctx.arc(dx, dy, 2.2 + (i % 2), 0, Math.PI * 2); ctx.fill();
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
      const sc = f.big ? 1 + Math.max(0, (f.life / f.maxLife - 0.65) * 0.9) : 1;
      ctx.save(); ctx.translate(f.x, f.y); ctx.scale(sc, sc);
      ctx.font = `900 ${f.size || 15}px sans-serif`;
      ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(18, 20, 18, 0.92)";
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color || "#fffdf5"; ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  return { preloadAll, preloadStageCore, ensureStageMap, ensureWaveEnemies, ensureSprites, getPortrait, render };
})();
