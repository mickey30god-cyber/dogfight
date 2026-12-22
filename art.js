/* =========================================================
   犬關羽：墨影塔防 v10.6.10 — 滿版 HD 2.5D 渲染引擎
   單一清晰箭頭路線 / 符文戰術石座 / 實質輔助金線 / 招式連攜特效
   ========================================================= */
window.TD_ART = (function () {
  const DATA = window.TD_DATA;
  const { MAP_W, MAP_H, ECON, SPRITE_PATHS, FACTIONS, EQUIPMENTS, SOLDIERS, HEROES, RIVALS, ENEMIES, MODE_B_FIELD, getUnitDef, getEnemyDef, getFactionHeroes, getEquipDef } = DATA;

  const spriteCache = {};
  const thumbCache = {};
  const glowStampCache = {};

  // 預渲染柔光貼圖（免用吃效能的 shadowBlur，手機穩跑 60FPS 網遊級發光！）
  function normalizeHexColor(col) {
    const s = String(col || "").trim();
    if (/^#[0-9a-fA-F]{6}$/.test(s)) return s;
    if (/^#[0-9a-fA-F]{3}$/.test(s)) return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
    return "#ffe066";
  }

  function getGlowStamp(color) {
    const hex = normalizeHexColor(color);
    if (glowStampCache[hex]) return glowStampCache[hex];
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const gctx = c.getContext("2d");
    const g = gctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.22, hex);
    g.addColorStop(0.55, hex + "55");
    g.addColorStop(1, "rgba(0,0,0,0)");
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, 128, 128);
    glowStampCache[hex] = c;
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
      // 🎨 v10.0.2 智慧四角取樣去背（自動處理白底、灰紫亮底與深色實底，徹底修復 boss_tiger_max 白色方框！）
      const cPts = [[1, 1], [cw - 2, 1], [1, ch - 2], [cw - 2, ch - 2]];
      let bgR = 245, bgG = 245, bgB = 245, useCornerCol = false;
      const cVals = cPts.map(([cx, cy]) => { const p = (cy * cw + cx) * 4; return [px[p], px[p + 1], px[p + 2]]; });
      const med = (arr) => arr.slice().sort((x, y) => x - y)[1];
      const mR = med(cVals.map(v => v[0])), mG = med(cVals.map(v => v[1])), mB = med(cVals.map(v => v[2]));
      const spread = Math.max(...cVals.map(v => Math.hypot(v[0] - mR, v[1] - mG, v[2] - mB)));
      if (spread < 45) { bgR = mR; bgG = mG; bgB = mB; useCornerCol = true; }
      const isBg = (i) => {
        const r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
        if (a < 18) return true;
        if (useCornerCol) {
          const dCol = Math.hypot(r - bgR, g - bgG, b - bgB);
          if (dCol < 44) return true;
        }
        const bright = (r + g + b) / 3;
        const diff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
        return bright > 224 && diff < 30;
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
    // 📱 v10.6.10 立刻釋放暫存畫布，避免 iOS Safari GPU 記憶體溢位清空貼圖！
    c.width = 0; c.height = 0;
    return out;
  }

  function convertCanvasToImageSafe(cv, onImgReady) {
    if (!cv || typeof cv.toDataURL !== "function") {
      if (onImgReady) onImgReady(cv);
      return;
    }
    try {
      const dataUrl = cv.toDataURL("image/png");
      const im = new Image();
      im.onload = () => {
        try { cv.width = 0; cv.height = 0; } catch (e) {}
        if (onImgReady) onImgReady(im);
      };
      im.onerror = () => { if (onImgReady) onImgReady(cv); };
      im.src = dataUrl;
    } catch (e) {
      if (onImgReady) onImgReady(cv);
    }
  }

  const IMG_CACHE_VER = "780";
  const ACTIVE_IDB_PREFIX = "v1011_";
  const IDB_NAME = "dogGuanyu_artCache_v1";
  const IDB_STORE = "blobs";
  const MAX_CONCURRENT = 6;
  let onSpriteErrorCb = null;
  let idbPromise = null;
  let idbPrunedOnce = false;
  const downloadQueue = [];
  let activeDownloads = 0;

  // 🧹 v10.6.10 自動清理手機 IndexedDB 裡殘留的舊版圖片垃圾（v780_ / v1002_ 等過期孤兒快取，避免越積越肥！）
  function pruneStaleIdbBlobs(db) {
    if (!db || idbPrunedOnce) return;
    idbPrunedOnce = true;
    try {
      const tx = db.transaction(IDB_STORE, "readwrite");
      const store = tx.objectStore(IDB_STORE);
      if (typeof store.getAllKeys === "function") {
        const kr = store.getAllKeys();
        kr.onsuccess = () => {
          const keys = kr.result || [];
          let validCnt = 0;
          for (const k of keys) {
            const ks = String(k || "");
            if (!ks.startsWith(ACTIVE_IDB_PREFIX)) {
              try { store.delete(k); } catch (e) {}
            } else {
              validCnt++;
            }
          }
          // 安全上限防爆（超過 180 張時清掉最舊的多餘項目）
          if (validCnt > 180) {
            const extras = keys.filter(k => String(k || "").startsWith(ACTIVE_IDB_PREFIX)).slice(0, validCnt - 160);
            for (const ek of extras) { try { store.delete(ek); } catch (e) {} }
          }
        };
      } else {
        const cr = store.openCursor();
        cr.onsuccess = (ev) => {
          const cur = ev.target.result;
          if (!cur) return;
          if (!String(cur.key || "").startsWith(ACTIVE_IDB_PREFIX)) {
            try { cur.delete(); } catch (e) {}
          }
          cur.continue();
        };
      }
    } catch (e) {}
  }

  function clearAllArtCache() {
    return openArtDb().then((db) => {
      if (!db) return;
      try {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).clear();
      } catch (e) {}
    });
  }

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
        req.onsuccess = () => {
          const db = req.result;
          setTimeout(() => pruneStaleIdbBlobs(db), 600);
          resolve(db);
        };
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
      const iw = processedCanvasOrImg.naturalWidth || processedCanvasOrImg.width || (isMap ? 800 : 256);
      const ih = processedCanvasOrImg.naturalHeight || processedCanvasOrImg.height || (isMap ? 1440 : 256);
      if (!iw || !ih) return;
      const c = document.createElement("canvas");
      if (isMap) {
        const sc = Math.min(1, 900 / iw, 1620 / ih);
        c.width = Math.max(1, Math.round(iw * sc));
        c.height = Math.max(1, Math.round(ih * sc));
        c.getContext("2d").drawImage(processedCanvasOrImg, 0, 0, c.width, c.height);
        c.toBlob((b) => {
          if (b && b.size > 0) idbPut(cacheKey, b);
          try { c.width = 0; c.height = 0; } catch (e) {}
        }, "image/jpeg", 0.82);
      } else {
        c.width = iw; c.height = ih;
        c.getContext("2d").drawImage(processedCanvasOrImg, 0, 0, iw, ih);
        // 📱 v10.6.10 iOS 相容：角色貼圖一律存標準 PNG，停用會導致 iPhone 變空白的 WebP！
        c.toBlob((b) => {
          if (b && b.size > 0) idbPut(cacheKey, b);
          try { c.width = 0; c.height = 0; } catch (e) {}
        }, "image/png");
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

  function buildCandidateUrls(key, isMap) {
    const urls = [];
    const mapped = SPRITE_PATHS && SPRITE_PATHS[key];
    if (isMap) {
      if (mapped) {
        urls.push(`${mapped}.jpg`);
        urls.push(`${mapped}.png`);
        urls.push(`${mapped}.webp`);
      }
      for (const ext of [".jpg", ".jpeg", ".png", ".webp"]) urls.push(`${key}${ext}`);
      for (const ext of [".jpg", ".png"]) urls.push(`assets/maps/${key}${ext}`);
    } else {
      if (mapped) {
        urls.push(`${mapped}.png`);
        urls.push(`${mapped}.webp`);
      }
      if (!mapped) {
        if (key.startsWith("enemy_") || key.startsWith("boss_")) {
          urls.push(`assets/enemies/${key}.png`);
          urls.push(`${key}.png`);
        } else if (key.startsWith("soldier_")) {
          urls.push(`assets/heroes/neutral/${key}.png`);
          urls.push(`${key}.png`);
        } else {
          urls.push(`${key}.png`);
          urls.push(`assets/enemies/${key}.png`);
          urls.push(`assets/heroes/neutral/${key}.png`);
        }
      } else {
        urls.push(`${key}.png`);
      }
      urls.push(`${key}.jpg`);
      urls.push(`${key}.webp`);
    }
    return urls;
  }

  function runNetworkFetch(job) {
    const { key, isMap, cacheKey } = job;
    const candidates = buildCandidateUrls(key, isMap);
    let attempt = 0;
    let retried = false;

    function finish(ok) {
      activeDownloads = Math.max(0, activeDownloads - 1);
      pumpQueue();
      if (job.onDone) job.onDone(ok);
    }

    function tryNext() {
      if (attempt >= candidates.length) {
        if (!retried) {
          retried = true;
          attempt = 0;
          setTimeout(tryNext, 1000);
          return;
        }
        spriteCache[key].failed = true;
        if (onSpriteErrorCb) onSpriteErrorCb(key, isMap);
        finish(false);
        return;
      }
      const basePath = candidates[attempt++];
      const src = `${basePath}?img=${IMG_CACHE_VER}${retried ? "&r=1" : ""}`;
      const img = new Image();
      img.onload = () => {
        spriteCache[key].rawSrc = src;
        if (isMap) {
          spriteCache[key].img = img;
          spriteCache[key].ready = true;
          spriteCache[key].failed = false;
          clearThumbFor(key);
          if (onSpriteLoadedCb) onSpriteLoadedCb(key);
          setTimeout(() => persistCompressedToIdb(cacheKey, img, true), 40);
          finish(true);
        } else {
          const processedCv = processCutout(img);
          // 先掛載並立刻轉為原生 Image 釋放離屏 Canvas，徹底消除 iPhone 貼圖打到一半消失！
          spriteCache[key].img = processedCv;
          spriteCache[key].ready = true;
          spriteCache[key].failed = false;
          convertCanvasToImageSafe(processedCv, (nativeImg) => {
            if (spriteCache[key]) spriteCache[key].img = nativeImg;
            clearThumbFor(key);
            if (onSpriteLoadedCb) onSpriteLoadedCb(key);
            setTimeout(() => persistCompressedToIdb(cacheKey, nativeImg, false), 40);
          });
          clearThumbFor(key);
          if (onSpriteLoadedCb) onSpriteLoadedCb(key);
          finish(true);
        }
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

    // 📱 v10.6.10 換新快取鍵自動跳過舊版在 iPhone 存壞的 WebP 貼圖！
    const cacheKey = `${ACTIVE_IDB_PREFIX}${key}`;
    spriteCache[key] = { img: null, rawSrc: null, ready: false, failed: false, isMap: !!isMap, priority: prio };

    idbGet(cacheKey).then((blob) => {
      if (blob && blob.size > 0) {
        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result;
          const img = new Image();
          img.onload = () => {
            if ((img.naturalWidth || img.width) > 0) {
              spriteCache[key].img = img;
              spriteCache[key].ready = true;
              spriteCache[key].failed = false;
              clearThumbFor(key);
              if (onSpriteLoadedCb) onSpriteLoadedCb(key);
              if (onDone) onDone(true);
            } else {
              downloadQueue.push({ key, isMap: !!isMap, priority: spriteCache[key].priority, cacheKey, onDone });
              pumpQueue();
            }
          };
          img.onerror = () => {
            downloadQueue.push({ key, isMap: !!isMap, priority: spriteCache[key].priority, cacheKey, onDone });
            pumpQueue();
          };
          img.src = dataUrl;
        };
        reader.onerror = () => {
          downloadQueue.push({ key, isMap: !!isMap, priority: spriteCache[key].priority, cacheKey, onDone });
          pumpQueue();
        };
        reader.readAsDataURL(blob);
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
  function preloadStageCore(stage, cb, errCb, waveIdx, factionId) {
    if (cb) onSpriteLoadedCb = cb;
    if (errCb) onSpriteErrorCb = errCb;
    const st = stage || window.TD_DATA.STAGES[0];
    const fid = factionId || "shu";
    const fac = FACTIONS[fid] || FACTIONS.shu;
    ensureStageMap(st);
    if (fac.arenaMap) loadSprite(fac.arenaMap, true, 1);
    const facHeroes = getFactionHeroes(fid);
    facHeroes.forEach(h => loadSprite(h.sprite || h.id, false, 1));
    loadSprite("lubu", false, 2);
    loadSprite("demon_guanyu", false, 2);
    // v7.1 小兵與全部 13 種妖獸優先載入，徹底杜絕模式 A/B 出現無圖圓圈！
    Object.keys(SOLDIERS).forEach(k => {
      loadSprite(k, false, 1);
      loadSprite(k + "_t3", false, 2);
      loadSprite(k + "_t5", false, 2);
    });
    Object.values(ENEMIES).forEach(ed => {
      if (ed && ed.sprite) loadSprite(ed.sprite, false, ed.boss ? 2 : 1);
    });
    ensureWaveEnemies(st, waveIdx || 0);
    if (fac.chairSprite) loadSprite(fac.chairSprite, false, 2);
    ["prop_altar", "prop_drum", "vfx_dragon", "vfx_bagua", "vfx_phoenix", "vfx_asura",
     "event_delivery", "event_bone", "event_dryer", "event_camera",
     "boss_bear_max", "boss_tiger_max", "boss_dragon_max", "lubu_max", "demon_guanyu_max", "wpn_demonguandao", "dog_bone", "dog_frisbee", "dog_chicken", "dog_cone", "dog_roomba", "dog_wagyu"
    ].forEach(k => loadSprite(k, false, 3));
    facHeroes.forEach(h => loadSprite((h.sprite || h.id) + "_max", false, 3));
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

    if (key && !spriteCache[key]) loadSprite(key, false, 1);
    let sp = spriteCache[key];
    let usedExact = !!(sp && sp.ready && sp.img);
    if (!usedExact && key) {
      // 進階皮／封頂皮尚未載入完成時，自動先退回基礎立繪顯示，絕不冒出純色圓圈！
      const baseKey = key.replace(/_(t5|t3|max)$/, "");
      if (key.endsWith("_t5")) {
        const spT3 = spriteCache[baseKey + "_t3"];
        if (spT3 && spT3.ready && spT3.img) sp = spT3;
      }
      if (!(sp && sp.ready && sp.img) && baseKey !== key) {
        if (!spriteCache[baseKey]) loadSprite(baseKey, false, 1);
        const spBase = spriteCache[baseKey];
        if (spBase && spBase.ready && spBase.img) sp = spBase;
      }
    }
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
    try { c.width = 0; c.height = 0; } catch (e) {}
    if (usedExact && url) thumbCache[cacheKey] = url;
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
    ((stage.paths && stage.paths[0]) || stage.path).forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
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
    const h = getUnitDef(heroId) || HEROES.guanyu;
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

  // ⚔️🛡️🏹 v7.9 模式 B：鐵壁盾牆光柵、槍兵突陣流光、弓兵蓄力陣與「武將單挑黃金決鬥圈」
  function drawDuelArenaAndTactics(ctx, state, time) {
    if (state.gameMode !== "B") return;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);

    // 1. 鐵壁盾牆連線光幕（盾兵固守開啟時清楚標示防線！）
    if (state.shieldWallOn) {
      const shields = state.towers
        .filter(u => u.isSoldier && u.heroId === "soldier_shield" && !(u.respawnTimer > 0))
        .sort((a, b) => a.x - b.x);
      if (shields.length > 0) {
        ctx.save();
        if (shields.length >= 2) {
          ctx.beginPath();
          shields.forEach((s, idx) => idx ? ctx.lineTo(s.x, s.y - 16) : ctx.moveTo(s.x, s.y - 16));
          ctx.strokeStyle = `rgba(125, 242, 184, ${0.42 + pulse * 0.24})`;
          ctx.lineWidth = 10;
          ctx.lineCap = "round";
          ctx.stroke();
          ctx.strokeStyle = "#eafff4";
          ctx.lineWidth = 2.6;
          ctx.stroke();
        }
        for (const s of shields) {
          drawGlow(ctx, s.x, s.y - 18, 46, "#6ef5b8", 0.34 + pulse * 0.14);
          ctx.strokeStyle = "#9effd4";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(s.x, s.y - 18, 32, Math.PI * 1.12, Math.PI * 1.88);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 2. 槍兵突陣赤金突刺氣浪
    if ((state.chargeOrderTimer || 0) > 0) {
      ctx.save();
      for (const s of state.towers) {
        if (!s.isSoldier || s.heroId !== "soldier_spear" || s.respawnTimer > 0) continue;
        drawGlow(ctx, s.x, s.y - 20, 42, "#ff6838", 0.38 + pulse * 0.16);
        ctx.strokeStyle = "#ffe066";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(s.x - 16, s.y - 4);
        ctx.lineTo(s.x, s.y - 38);
        ctx.lineTo(s.x + 16, s.y - 4);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 3. 弓兵齊射站樁蓄力光環
    if ((state.volleyChargeTimer || 0) > 0) {
      ctx.save();
      const prog = Math.max(0, Math.min(1, 1 - state.volleyChargeTimer / 0.75));
      for (const s of state.towers) {
        if (!s.isSoldier || s.heroId !== "soldier_archer" || s.respawnTimer > 0) continue;
        drawGlow(ctx, s.x, s.y - 22, 34 + prog * 18, "#66e0ff", 0.42);
        ctx.strokeStyle = "#aef6ff";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(s.x, s.y - 22, 36 - prog * 16, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 4. ⚔️ 武將單挑黃金決鬥圈（1v1 / 兄弟破圈圍毆）
    const duel = state.duel;
    if (duel && duel.phase === "active") {
      const r = duel.radius || 108;
      const isGank = !!duel.gankUnlocked;
      const isEnemyGank = !!duel.enemyGank;
      const ringCol = isGank ? "#ffe066" : (isEnemyGank ? "#ff5252" : "#f6c95b");

      ctx.save();
      ctx.translate(duel.x, duel.y);

      // 內圈水墨金紅光場
      const g = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r);
      g.addColorStop(0, "rgba(255, 224, 102, 0.12)");
      g.addColorStop(0.72, isEnemyGank ? "rgba(180, 26, 26, 0.22)" : "rgba(140, 28, 22, 0.18)");
      g.addColorStop(1, "rgba(255, 200, 72, 0.34)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.76, 0, 0, Math.PI * 2);
      ctx.fill();

      // 外環旋轉金線
      ctx.strokeStyle = ringCol;
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, r, r * 0.76, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 248, 210, 0.85)";
      ctx.lineWidth = 2.0;
      ctx.setLineDash([12, 10]);
      ctx.lineDashOffset = -time * 42;
      ctx.beginPath();
      ctx.ellipse(0, 0, r + 8, (r + 8) * 0.76, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 頂部決鬥狀態銘牌
      const lbl = isGank ? "🔥 兄弟破圈圍毆！" : (isEnemyGank ? "⚠️ 敵軍破圈圍攻！" : "⚔️ 武將單挑 1v1");
      const tw = lbl.length * 12 + 24;
      const ly = -r * 0.76 - 14;
      ctx.fillStyle = isGank ? "rgba(186, 88, 12, 0.94)" : "rgba(140, 24, 22, 0.94)";
      roundRect(ctx, -tw / 2, ly - 12, tw, 24, 12);
      ctx.fill();
      ctx.strokeStyle = "#ffe680";
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.fillStyle = "#fff8dc";
      ctx.font = "900 12px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(lbl, 0, ly);

      ctx.restore();
    }
  }


  // 🌋🔴⚡ v8.4 關卡專屬戰場機關（迷霧／寒潮／赤壁火船）＋ 魔王紅圈預警大招 ＋ 合體無雙大特效
  function drawStageMechanicsAndTelegraphs(ctx, state, time) {
    // 0. 🌦️ v8.9 系統隨機天氣環境效果（低干擾、護眼辨識！）
    if (state.gameMode === "A" && state.weatherId && state.weatherId !== "clear") {
      ctx.save();
      if (state.weatherId === "wind") {
        ctx.strokeStyle = "rgba(220, 250, 232, 0.34)";
        ctx.lineWidth = 2.2;
        ctx.lineCap = "round";
        for (let i = 0; i < 14; i++) {
          const prog = ((time * 0.85 + i * 0.17) % 1);
          const wy = 190 + ((i * 83) % 980);
          const wx = 80 + prog * 640;
          ctx.beginPath();
          ctx.moveTo(wx - 48, wy + Math.sin(time * 3 + i) * 6);
          ctx.lineTo(wx, wy + Math.sin(time * 3 + i + 0.8) * 6);
          ctx.stroke();
        }
      } else if (state.weatherId === "storm") {
        ctx.fillStyle = "rgba(18, 30, 48, 0.14)";
        ctx.fillRect(0, 140, MAP_W, 1120);
        ctx.strokeStyle = "rgba(150, 210, 255, 0.38)";
        ctx.lineWidth = 1.6;
        for (let i = 0; i < 24; i++) {
          const prog = ((time * 1.9 + i * 0.13) % 1);
          const rx = ((i * 97) % 720) + 40;
          const ry = 160 + prog * 1060;
          ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 9, ry + 26); ctx.stroke();
        }
      } else if (state.weatherId === "sun") {
        const sg = ctx.createRadialGradient(400, 210, 20, 400, 210, 520);
        sg.addColorStop(0, "rgba(255, 224, 128, 0.18)");
        sg.addColorStop(1, "rgba(255, 190, 80, 0)");
        ctx.fillStyle = sg;
        ctx.fillRect(0, 140, MAP_W, 1120);
      } else if (state.weatherId === "frost") {
        ctx.fillStyle = "rgba(170, 225, 255, 0.11)";
        ctx.fillRect(0, 140, MAP_W, 1120);
        ctx.fillStyle = "rgba(230, 248, 255, 0.45)";
        for (let i = 0; i < 18; i++) {
          const prog = ((time * 0.32 + i * 0.19) % 1);
          const fx = ((i * 113 + Math.sin(time + i) * 35) % 720) + 40;
          const fy = 160 + prog * 1060;
          ctx.beginPath(); ctx.arc(fx, fy, 3.2, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }

    // 1. 關卡專屬環境機關（模式 A）
    const sm = state.stageMech;
    if (state.gameMode === "A" && sm && sm.kind) {
      if (sm.kind === "mist" && sm.activeTimer > 0) {
        ctx.save();
        const aM = Math.min(1, sm.activeTimer / 0.8) * 0.28;
        const mg = ctx.createRadialGradient(400, 620, 40, 400, 620, 320);
        mg.addColorStop(0, `rgba(215, 175, 130, ${aM})`);
        mg.addColorStop(0.65, `rgba(170, 125, 95, ${aM * 0.65})`);
        mg.addColorStop(1, "rgba(120, 80, 60, 0)");
        ctx.fillStyle = mg;
        ctx.fillRect(40, 340, 720, 560);
        ctx.restore();
      } else if (sm.kind === "frost" && sm.activeTimer > 0) {
        ctx.save();
        const aF = Math.min(1, sm.activeTimer / 0.8) * 0.24;
        ctx.fillStyle = `rgba(130, 215, 255, ${aF})`;
        ctx.fillRect(0, 150, MAP_W, 950);
        ctx.restore();
      } else if (sm.kind === "fireship" && sm.chargeTimer > 0) {
        const prog = Math.max(0, Math.min(1, 1 - sm.chargeTimer / 2.2));
        const fx = 400, fy = 665, fr = 155;
        ctx.save();
        drawGlow(ctx, fx, fy, fr * (0.7 + prog * 0.45), "#ff5c28", 0.35 + prog * 0.25);
        ctx.strokeStyle = "#ffe066";
        ctx.lineWidth = 3.2;
        ctx.setLineDash([10, 7]);
        ctx.beginPath(); ctx.arc(fx, fy, fr, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(255, 108, 36, ${0.14 + prog * 0.26})`;
        ctx.beginPath(); ctx.arc(fx, fy, fr * prog, 0, Math.PI * 2); ctx.fill();
        ctx.font = "900 15px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(24, 10, 6, 0.92)";
        const fTxt = `🔥 赤壁火船引爆 ${sm.chargeTimer.toFixed(1)}s`;
        ctx.strokeText(fTxt, fx, fy - fr - 14);
        ctx.fillStyle = "#ffe885";
        ctx.fillText(fTxt, fx, fy - fr - 14);
        ctx.restore();
      }
    }

    // 2. 🔴 魔王二階段「地上紅圈預警大招」（填滿即引爆：模式 A 移防躲開／模式 B 開盾牆硬扛！）
    if (Array.isArray(state.bossTelegraphs) && state.bossTelegraphs.length > 0) {
      for (const tg of state.bossTelegraphs) {
        const prog = Math.max(0, Math.min(1, 1 - tg.timer / Math.max(0.1, tg.total)));
        const pulse = 0.5 + 0.5 * Math.sin(time * 18);
        ctx.save();
        ctx.translate(tg.x, tg.y);

        // 外警戒紅框
        ctx.fillStyle = `rgba(215, 28, 38, ${0.14 + prog * 0.16})`;
        ctx.beginPath(); ctx.ellipse(0, 0, tg.radius, tg.radius * 0.72, 0, 0, Math.PI * 2); ctx.fill();

        // 內擴散倒數填滿圈
        ctx.fillStyle = `rgba(255, 62, 48, ${0.22 + prog * 0.34})`;
        ctx.beginPath(); ctx.ellipse(0, 0, tg.radius * prog, tg.radius * 0.72 * prog, 0, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = pulse > 0.5 ? "#ff4d5a" : "#ffe066";
        ctx.lineWidth = 3.6;
        ctx.beginPath(); ctx.ellipse(0, 0, tg.radius, tg.radius * 0.72, 0, 0, Math.PI * 2); ctx.stroke();

        // 清晰大字提示（移防 / 立盾）
        const tip = state.gameMode === "B" ? "🛡️快開盾牆!" : "🏃移防閃避!";
        const lbl = `${tg.icon}${tg.name} ${tg.timer.toFixed(1)}s · ${tip}`;
        ctx.font = "900 14px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(18, 6, 8, 0.94)";
        ctx.strokeText(lbl, 0, -tg.radius * 0.72 - 14);
        ctx.fillStyle = "#fff2b2";
        ctx.fillText(lbl, 0, -tg.radius * 0.72 - 14);
        ctx.restore();
      }
    }

    // 3. ⚡🔥 羈絆合體無雙全場大特效
    if (state.comboUltFx && state.comboUltFx.life > 0) {
      const fx = state.comboUltFx;
      const aC = Math.max(0, Math.min(1, fx.life / fx.maxLife));
      const p = 1 - aC;
      ctx.save();
      drawGlow(ctx, 400, 620, 320 + p * 220, fx.color || "#ffe066", aC * 0.58);
      ctx.strokeStyle = fx.color || "#ffe066";
      ctx.globalAlpha = aC * 0.92;
      ctx.lineWidth = 10 * aC + 2;
      ctx.beginPath();
      ctx.moveTo(90, 260 + p * 80); ctx.lineTo(710, 960 - p * 80);
      ctx.moveTo(710, 260 + p * 80); ctx.lineTo(90, 960 - p * 80);
      ctx.stroke();

      ctx.globalAlpha = Math.min(1, aC * 1.4);
      ctx.font = "900 32px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 7; ctx.strokeStyle = "rgba(18, 8, 6, 0.95)";
      const title = `${fx.icon} ${fx.name}！`;
      ctx.strokeText(title, 400, 560 - p * 35);
      const gr = ctx.createLinearGradient(0, 530, 0, 590);
      gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.5, "#ffe87a"); gr.addColorStop(1, fx.color || "#ff7a32");
      ctx.fillStyle = gr;
      ctx.fillText(title, 400, 560 - p * 35);
      ctx.restore();
    }
  }

  function render(ctx, state, cam, viewW, viewH) {
    ctx.save();
    try {
    const time = state.time;
    const stage = state.stage;

    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);
    ctx.fillStyle = stage.mechanicType === "snow" ? "#1e2a34" : (stage.mechanicType === "maple" ? "#261b15" : "#1c251d");
    ctx.fillRect(0, 0, viewW, viewH);

    const facObj = FACTIONS[state.faction] || FACTIONS.shu;
    const arenaKey = (state.gameMode === "B" && facObj.arenaMap) ? facObj.arenaMap : null;
    if (arenaKey && !spriteCache[arenaKey]) loadSprite(arenaKey, true, 0);
    const arenaSp = arenaKey ? spriteCache[arenaKey] : null;
    const mapSp = (arenaSp && arenaSp.ready && arenaSp.img) ? arenaSp : spriteCache[stage.mapSprite];

    // 🖼️ v8.3 折疊機展開／寬螢幕護眼背景：徹底取消雙重底圖重疊！改用沉穩柔暗墨綠漸層＋柔和畫卷邊框
    {
      const bgGrad = ctx.createRadialGradient(viewW * 0.5, viewH * 0.48, Math.min(viewW, viewH) * 0.12, viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.78);
      if (stage.mechanicType === "snow") {
        bgGrad.addColorStop(0, "#18232d");
        bgGrad.addColorStop(1, "#0b1016");
      } else if (stage.mechanicType === "maple") {
        bgGrad.addColorStop(0, "#211612");
        bgGrad.addColorStop(1, "#0d0907");
      } else {
        bgGrad.addColorStop(0, "#152019");
        bgGrad.addColorStop(1, "#090e0b");
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, viewW, viewH);
    }

    const shAmt = Math.min(6.5, (state.screenShake || 0));
    const sx = shAmt > 0.2 ? (Math.sin(time * 68) * shAmt) : 0;
    const sy = shAmt > 0.2 ? (Math.cos(time * 54) * shAmt * 0.75) : 0;

    try {
    ctx.translate(cam.x + sx, cam.y + sy);
    ctx.scale(cam.scale, cam.scale);

    // 1. 滿版手繪底圖（模式 B 優先使用三國專屬角鬥場底圖！）
    if (mapSp && mapSp.ready && mapSp.img) {
      ctx.drawImage(mapSp.img, 0, 0, MAP_W, MAP_H);
      // 👁️ v8.3 護眼柔暗濾鏡：柔和壓暗石板地並於寬屏兩側加微暗收邊，角色更立體不刺眼
      ctx.fillStyle = "rgba(10, 16, 12, 0.28)";
      ctx.fillRect(0, 0, MAP_W, MAP_H);
      if (MAP_W * cam.scale < viewW - 4) {
        const edgeL = ctx.createLinearGradient(0, 0, 38, 0);
        edgeL.addColorStop(0, "rgba(8, 12, 10, 0.72)");
        edgeL.addColorStop(1, "rgba(8, 12, 10, 0)");
        ctx.fillStyle = edgeL; ctx.fillRect(0, 0, 38, MAP_H);
        const edgeR = ctx.createLinearGradient(MAP_W - 38, 0, MAP_W, 0);
        edgeR.addColorStop(0, "rgba(8, 12, 10, 0)");
        edgeR.addColorStop(1, "rgba(8, 12, 10, 0.72)");
        ctx.fillStyle = edgeR; ctx.fillRect(MAP_W - 38, 0, 38, MAP_H);
        ctx.strokeStyle = "rgba(218, 178, 92, 0.34)";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(1.5, 0); ctx.lineTo(1.5, MAP_H);
        ctx.moveTo(MAP_W - 1.5, 0); ctx.lineTo(MAP_W - 1.5, MAP_H);
        ctx.stroke();
      }
    } else {
      drawFallbackMap(ctx, stage);
    }

    // 2. 模式 A（精簡九曲道） vs 模式 B（開闊三排正面防線）
    if (state.gameMode === "B") {
      drawOpenThreeKingdomsArena(ctx, stage, state, time);
    } else {
      drawSinglePathGuide(ctx, stage, state, time);
      if (stage.slipZones && stage.slipZones.length) {
        drawSlipZones(ctx, stage.slipZones, time);
      }
    }

    // 4. 劉備輔助光域與鄰位羈絆光橋
    drawSupportAurasAndLinks(ctx, state, time);

    // 4.5 英雄獨門場地法陣（張飛赤墨裂地火・諸葛八卦困龍陣）
    drawGroundZones(ctx, state, time);
    drawDuelArenaAndTactics(ctx, state, time);
    drawStageMechanicsAndTelegraphs(ctx, state, time);

    // 4.8 三國龍架大戰鼓（擂鼓發動時於場邊震動敲響金波！）
    const drumSp = spriteCache["prop_drum"];
    if (drumSp && drumSp.ready && drumSp.img && state.drumTimer > 0) {
      const dx = 92, dy = state.gameMode === "B" ? 665 : 740;
      const vib = Math.sin(time * 42) * 3.5;
      const scDrum = 1.0 + Math.abs(Math.sin(time * 16)) * 0.12;
      ctx.save();
      ctx.translate(dx + vib, dy);
      drawGlow(ctx, 0, -28, 72, "#ffe066", 0.55);
      ctx.scale(scDrum, scDrum);
      ctx.drawImage(drumSp.img, -54, -92, 108, 108);
      ctx.restore();
    }

    // 5. 射程圈與反隱圈
    drawRangeRings(ctx, state);

    // 6. 9 座符文戰術石座（直接標示 ⚔️破陣 / 👁️瞭望 / 💨疾風 / ✨聚靈 / 🔥孤峰 / 💥咽喉）
    drawPads(ctx, state, time);

    // 7. 分層 Y 軸深度排序：v10.1 小兵與雜魚恆在下層(0)、武將與敵將魔王恆在上層(1)，小兵絕不再擋住武將！
    const drawList = [];
    for (const t of state.towers) {
      if (!(t.respawnTimer > 0)) drawList.push({ layer: t.isSoldier ? 0 : 1, y: t.y, kind: "tower", obj: t });
    }
    for (const e of state.enemies) {
      if (!e.dead) {
        const isBigE = !!(e.isRival || (getEnemyDef(e.type) || {}).boss);
        drawList.push({ layer: isBigE ? 1 : 0, y: e.y, kind: "enemy", obj: e });
      }
    }
    drawList.sort((a, b) => (a.layer - b.layer) || (a.y - b.y));

    for (const item of drawList) {
      if (item.kind === "tower") drawTower(ctx, item.obj, state, time);
      else drawEnemy(ctx, item.obj, state, time);
    }

    // 8. 六犬專屬華麗招式＋連攜雷爆＋彈道
    drawSkillEffects(ctx, state);
    drawProjectiles(ctx, state);
    drawBeams(ctx, state);
    drawParticles(ctx, state);
    // 🤖 v9.6 迷你掃地機器人自主巡航實體
    if (Array.isArray(state.roombas) && state.roombas.length > 0) {
      const rSp = spriteCache["dog_roomba"];
      for (const rb of state.roombas) {
        ctx.save();
        ctx.translate(rb.x, rb.y);
        ctx.fillStyle = "rgba(10, 14, 12, 0.38)";
        ctx.beginPath(); ctx.ellipse(0, 10, 24, 11, 0, 0, Math.PI * 2); ctx.fill();
        drawGlow(ctx, 0, 0, 32, "#6df5c8", 0.35);
        ctx.save();
        ctx.rotate(rb.spin || 0);
        if (rSp && rSp.ready && rSp.img) ctx.drawImage(rSp.img, -24, -24, 48, 48);
        else { ctx.fillStyle = "#c9963a"; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
        if ((rb.idleTimer || 0) > 0) {
          ctx.font = "900 18px sans-serif"; ctx.textAlign = "center";
          ctx.fillStyle = "#ffe66d";
          ctx.fillText("❓", 0, -28 + Math.sin(time * 10) * 3);
        }
        ctx.restore();
      }
    }
    // 🌟 v9.6 戰場實體掉寶：沖天金/紫光柱＋彈跳旋轉裝備本體！
    if (Array.isArray(state.floorDrops) && state.floorDrops.length > 0) {
      for (const fd of state.floorDrops) {
        const def = fd.def;
        if (!def) continue;
        const isLeg = def.rarity === "legend";
        const col = isLeg ? "#ffe066" : (def.rarity === "epic" ? "#d28cff" : "#6ecbff");
        const age = Math.max(0, (fd.maxLife || 3.4) - (fd.life || 0));
        const bounceH = age < 0.65 ? Math.abs(Math.sin((age / 0.65) * Math.PI * 2)) * (56 * (1 - age / 0.65)) : (Math.sin(time * 6 + fd.id) * 5);
        ctx.save();
        ctx.translate(fd.x, fd.y);
        // 沖天光柱
        const pGrad = ctx.createLinearGradient(0, -220, 0, 10);
        pGrad.addColorStop(0, "rgba(255,255,255,0)");
        pGrad.addColorStop(0.55, isLeg ? "rgba(255, 224, 102, 0.36)" : "rgba(210, 140, 255, 0.32)");
        pGrad.addColorStop(1, isLeg ? "rgba(255, 236, 150, 0.78)" : "rgba(220, 165, 255, 0.72)");
        ctx.fillStyle = pGrad;
        ctx.fillRect(-16, -220, 32, 228);
        // 地面發光法陣
        drawGlow(ctx, 0, 0, 48, col, 0.65);
        ctx.strokeStyle = col; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.ellipse(0, 2, 28, 13, 0, 0, Math.PI * 2); ctx.stroke();
        // 裝備本體圖示
        if (def.img && !spriteCache[def.img]) loadSprite(def.img, false, 1);
        const eqSp = def.img ? spriteCache[def.img] : null;
        if (eqSp && eqSp.ready && eqSp.img) {
          ctx.drawImage(eqSp.img, -24, -42 - bounceH, 48, 48);
        } else {
          ctx.font = "28px sans-serif"; ctx.textAlign = "center"; ctx.fillText(def.icon || "🎁", 0, -20 - bounceH);
        }
        // 清晰品名浮標
        ctx.font = "900 13.5px sans-serif"; ctx.textAlign = "center";
        ctx.lineWidth = 3.6; ctx.strokeStyle = "rgba(12, 14, 12, 0.94)";
        ctx.strokeText(def.name, 0, -54 - bounceH);
        ctx.fillStyle = col;
        ctx.fillText(def.name, 0, -54 - bounceH);
        ctx.restore();
      }
    }

    // 8.5 指定衝陣無雙提示圈
    if (state.aimingUltTowerId) {
      const ut = state.towers.find(x => x.id === state.aimingUltTowerId);
      if (ut) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 8);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 224, 96, ${0.55 + pulse * 0.45})`;
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(ut.x, ut.y, 68 + pulse * 10, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // 9. 環境生命力 + 搞笑突發事件世界特效 + 傷害跳字
    drawAtmosphere(ctx, stage, time);
    if (state.funnyEvent && state.funnyEvent.life > 0) {
      drawFunnyEventWorld(ctx, state.funnyEvent, state, time);
    }
    drawFloatTexts(ctx, state);
    } finally {
      ctx.restore();
    }

    // 10. v7.8 無雙招式圖＋名稱改直接浮在施放武將頭頂（絕不擋畫面！）
    // 10.5 戰場角色實景對話氣泡（螢幕空間渲染：清晰大字、直接浮在君主旁邊／外送狗仔頭上、絕不壓頂欄！）
    drawOnMapSpeechBubbles(ctx, state, cam, viewW, viewH, time);
    if (state.funnyEvent && state.funnyEvent.life > 0) {
      drawFunnyEventScreen(ctx, state.funnyEvent, viewW, viewH, time);
    }
    if (state.gameMode === "B" && (state.comboCount || 0) >= 5 && (state.comboTimer || 0) > 0) {
      drawComboHud(ctx, state, viewW, time);
    }
    } finally {
      ctx.restore();
    }
  }

  // v3.5 無框、小巧、去背武將「吼出來」招式提示（絕不擋場、沒有對話框！）
  // 🎬 v7.7 兩段式無雙大特寫 Cut-in（斜切水墨橫幅＋高清大立繪＋毛筆招式名，特寫完再衝鋒！）
  function drawCutInBanner(ctx, ci, viewW, viewH) {
    const p = Math.max(0, Math.min(1, 1 - ci.life / ci.maxLife));
    const enter = Math.min(1, p / 0.18);
    const exit = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
    const alpha = enter * exit;
    if (alpha <= 0.01) return;

    const bandY = viewH * 0.41;
    const bandH = Math.min(136, Math.max(96, viewH * 0.16));
    const slideIn = (1 - Math.pow(1 - enter, 3)) * 0 + Math.pow(1 - enter, 3) * 160;
    const roarVib = p < 0.36 ? Math.sin(p * 95) * 3.0 * (1 - p / 0.36) : 0;
    const accent = ci.color || "#ffe066";

    ctx.save();
    ctx.globalAlpha = alpha;

    // 1. 全屏微暗聚焦層（突出無雙大招瞬間）
    ctx.fillStyle = "rgba(8, 12, 10, 0.36)";
    ctx.fillRect(0, 0, viewW, viewH);

    // 2. 斜切墨金大橫幅
    ctx.save();
    ctx.translate(viewW / 2, bandY);
    ctx.rotate(-0.045);
    const fullW = viewW * 1.25;
    const bgG = ctx.createLinearGradient(-fullW / 2, 0, fullW / 2, 0);
    bgG.addColorStop(0, "rgba(14, 18, 16, 0.94)");
    bgG.addColorStop(0.55, "rgba(28, 22, 18, 0.92)");
    bgG.addColorStop(1, "rgba(14, 18, 16, 0.88)");
    ctx.fillStyle = bgG;
    ctx.fillRect(-fullW / 2, -bandH / 2, fullW, bandH);

    // 上下金焰邊線＋飛白速度線
    ctx.fillStyle = accent;
    ctx.fillRect(-fullW / 2, -bandH / 2, fullW, 4);
    ctx.fillRect(-fullW / 2, bandH / 2 - 4, fullW, 4);

    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 9; i++) {
      const ly = -bandH * 0.42 + (i / 8) * bandH * 0.84;
      const lx = -fullW * 0.48 + ((i * 173 + p * 680) % (fullW * 0.9));
      ctx.fillStyle = i % 2 === 0 ? "rgba(255, 232, 130, 0.24)" : "rgba(255, 255, 255, 0.16)";
      ctx.fillRect(lx, ly, 90 + (i % 3) * 55, 2.2);
    }
    ctx.restore();

    // 3. 左側大立繪（支援神化封頂 _max 立繪！）
    const sp = (ci.useMaxSkin && spriteCache[ci.heroId + "_max"] && spriteCache[ci.heroId + "_max"].ready)
      ? spriteCache[ci.heroId + "_max"] : spriteCache[ci.heroId];
    const heroX = Math.max(82, viewW * 0.23) - slideIn * 0.75 + roarVib;
    const heroY = bandY - 4 + roarVib * 0.4;
    drawGlow(ctx, heroX, heroY, bandH * 0.88, accent, alpha * 0.65);
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100;
      const ih = sp.img.naturalHeight || sp.img.height || 100;
      const targetSz = Math.min(182, Math.max(126, bandH * 1.42));
      const sc = targetSz / Math.max(iw, ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.save();
      ctx.translate(heroX, heroY);
      ctx.rotate(-0.04);
      ctx.drawImage(sp.img, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    }

    // 4. 右側毛筆招式名＋武將名號
    const txtX = Math.max(heroX + 76, viewW * 0.40) + slideIn * 0.85;
    ctx.save();
    ctx.translate(txtX, bandY - 4);
    ctx.rotate(-0.035);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    // 上方小標（武將稱號）
    ctx.font = "900 13px sans-serif";
    ctx.fillStyle = "#ffe99e";
    ctx.strokeStyle = "rgba(10, 12, 10, 0.9)";
    ctx.lineWidth = 3.5;
    const subTxt = `🔥 無雙奧義 · ${ci.sub || ""}`;
    ctx.strokeText(subTxt, 0, -24);
    ctx.fillText(subTxt, 0, -24);

    // 主招式名（大字毛筆描邊漸層）
    const titleSz = Math.min(34, Math.max(22, Math.round(viewW * 0.062)));
    ctx.font = `900 ${titleSz}px sans-serif`;
    ctx.lineWidth = 7;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(16, 10, 8, 0.96)";
    const mainTxt = `${ci.name}！`;
    ctx.strokeText(mainTxt, 0, 12);

    const tg = ctx.createLinearGradient(0, -8, 0, 28);
    tg.addColorStop(0, "#ffffff");
    tg.addColorStop(0.45, "#ffe57f");
    tg.addColorStop(1, "#ff8b2b");
    ctx.fillStyle = tg;
    ctx.fillText(mainTxt, 0, 12);
    ctx.restore();

    ctx.restore();
  }

  // v6.0 模式 B：⚔️ 縮小緊湊角鬥場（無據點血條・全滅即敗・右側君主督戰帥座！）
  function drawOpenThreeKingdomsArena(ctx, stage, state, time) {
    const f = MODE_B_FIELD;
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.2);
    const fac = FACTIONS[state.faction] || FACTIONS.shu;

    ctx.save();

    // 1. 縮小角鬥場水墨戰區柔邊框（清楚呈現近／中／遠機動邊界，不遮美景）
    const padX = 16, padY = 16;
    const rx = f.minX - padX, ry = f.minY - padY;
    const rw = (f.maxX - f.minX) + padX * 2, rh = (f.maxY - f.minY) + padY * 2;
    ctx.fillStyle = "rgba(18, 28, 20, 0.14)";
    roundRect(ctx, rx, ry, rw, rh, 22); ctx.fill();
    ctx.strokeStyle = `rgba(246, 201, 91, ${0.42 + pulse * 0.18})`;
    ctx.lineWidth = 2.6;
    ctx.setLineDash([14, 10]);
    roundRect(ctx, rx, ry, rw, rh, 22); ctx.stroke();
    ctx.setLineDash([]);

    // 淡淡中線交鋒區標記（完全不礙眼，讓玩家感受近/中/遠拉扯空間）
    const midY = (f.minY + f.maxY) / 2;
    ctx.strokeStyle = "rgba(255, 232, 160, 0.22)";
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(rx + 28, midY); ctx.lineTo(rx + rw - 28, midY); ctx.stroke();

        // 📊 v9.6 階段與士氣拔河條已移至頂部獨立大字 HTML HUD（#modeBMoraleHud），戰場視野更寬敞！

    // 🛡️ v9.5 我方「銅牆鐵壁」前排六角光幕特效（開盾牆時一眼看見防禦強化線！）
    if (state.shieldWallOn || (state.shieldWallTimer || 0) > 0) {
      const shs = state.towers.filter(u => u.isSoldier && u.heroId === "soldier_shield" && !(u.respawnTimer > 0));
      const wallY = shs.length ? (shs.reduce((s, u) => s + u.y, 0) / shs.length) : 700;
      ctx.save();
      const grad = ctx.createLinearGradient(150, wallY - 38, 150, wallY + 26);
      grad.addColorStop(0, "rgba(110, 255, 198, 0.0)");
      grad.addColorStop(0.5, `rgba(110, 255, 198, ${0.26 + pulse * 0.14})`);
      grad.addColorStop(1, "rgba(110, 255, 198, 0.0)");
      ctx.fillStyle = grad;
      roundRect(ctx, 130, wallY - 36, 540, 62, 18); ctx.fill();
      ctx.strokeStyle = `rgba(142, 255, 202, ${0.72 + pulse * 0.24})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(145, wallY - 24); ctx.lineTo(655, wallY - 24); ctx.stroke();
      ctx.strokeStyle = `rgba(255, 224, 102, ${0.58 + pulse * 0.25})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.moveTo(155, wallY - 30); ctx.lineTo(645, wallY - 30); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (state.enemyTacticActive === "shield" && (state.enemyTacticTimer || 0) > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(255, 102, 118, ${0.75 + pulse * 0.22})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(165, 455); ctx.lineTo(635, 455); ctx.stroke();
      ctx.fillStyle = "rgba(182, 28, 42, 0.85)";
      roundRect(ctx, 332, 434, 136, 20, 10); ctx.fill();
      ctx.fillStyle = "#ffe6e8"; ctx.font = "900 10.5px sans-serif";
      ctx.fillText("🛡️ 敵軍銅牆鐵壁中", 400, 444);
      ctx.restore();
    }

    // 2. 右側邊緣「👑 君主督戰帥座」（實裝三國專屬水墨帥椅模型！）
    const mx = f.monarchX, my = f.monarchY;
    ctx.save();
    ctx.translate(mx, my);
    const hasMonarch = state.towers.some(t => !t.isSoldier && t.isSidelineMonarch);
    const mg = ctx.createRadialGradient(0, 0, 8, 0, 0, 62);
    mg.addColorStop(0, hasMonarch ? "rgba(255, 224, 96, 0.46)" : "rgba(255, 224, 96, 0.16)");
    mg.addColorStop(1, "rgba(255, 224, 96, 0)");
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.ellipse(0, 0, 62, 36, 0, 0, Math.PI * 2); ctx.fill();
    const chairKey = fac.chairSprite || "chair_shu";
    const chairSp = spriteCache[chairKey];
    if (chairSp && chairSp.ready && chairSp.img) {
      ctx.globalAlpha = hasMonarch ? 1.0 : 0.78;
      ctx.drawImage(chairSp.img, -58, -86, 116, 116);
      ctx.globalAlpha = 1.0;
    } else {
      ctx.strokeStyle = hasMonarch ? "#ffe066" : "rgba(246, 201, 91, 0.42)";
      ctx.lineWidth = hasMonarch ? 2.4 : 1.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.ellipse(0, 0, 40, 22, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    if (!hasMonarch) {
      ctx.fillStyle = "rgba(24, 34, 26, 0.86)";
      roundRect(ctx, -34, 14, 68, 20, 9); ctx.fill();
      ctx.strokeStyle = "#f6c95b"; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = "#ffe8a6"; ctx.font = "900 9.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("👑 君主席", 0, 24);
    }
    ctx.restore();

    ctx.restore();
  }

  // 動態鋪設 2.5D 幾何青石步道＋直角鉚釘＋動態武聖祭壇（底圖完全解耦！）
  function drawSinglePathGuide(ctx, stage, state, time) {
    const allPaths = (stage.paths && stage.paths.length) ? stage.paths : (stage.path ? [stage.path] : []);
    if (!allPaths.length) return;
    const isPrep = state.phase === "prep";
    const isSnow = stage.mechanicType === "snow";
    const isMaple = stage.mechanicType === "maple";

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const pts of allPaths) {
      if (!pts || pts.length < 2) continue;
      ctx.beginPath();
      pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.strokeStyle = isSnow ? "rgba(20, 36, 52, 0.62)" : (isMaple ? "rgba(24, 14, 10, 0.65)" : "rgba(20, 28, 18, 0.58)");
      ctx.lineWidth = 52;
      ctx.stroke();

      ctx.strokeStyle = isSnow ? "rgba(182, 210, 230, 0.42)" : (isMaple ? "rgba(148, 108, 72, 0.40)" : "rgba(226, 210, 170, 0.38)");
      ctx.lineWidth = 44;
      ctx.stroke();

      ctx.globalAlpha = isPrep ? 0.94 : 0.56;
      ctx.strokeStyle = isSnow ? "#9eeeff" : "#ffe07d";
      ctx.lineWidth = isPrep ? 3.2 : 2.2;
      ctx.setLineDash([12, 16]);
      ctx.lineDashOffset = -time * (isPrep ? 64 : 36);
      ctx.stroke();
      ctx.setLineDash([]);

      const segLens = [];
      let totalLen = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        segLens.push(l); totalLen += l;
      }
      const spacing = 148;
      const offset = (time * 66) % spacing;
      ctx.globalAlpha = isPrep ? 0.92 : 0.55;
      for (let d = offset; d < totalLen - 45; d += spacing) {
        let acc = 0;
        for (let i = 0; i < segLens.length; i++) {
          if (acc + segLens[i] >= d) {
            const k = (d - acc) / Math.max(1, segLens[i]);
            const x = pts[i].x + (pts[i + 1].x - pts[i].x) * k;
            const y = pts[i].y + (pts[i + 1].y - pts[i].y) * k;
            const ang = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
            ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
            ctx.fillStyle = isSnow ? "#ffffff" : "#ffe066";
            ctx.strokeStyle = "rgba(24, 30, 22, 0.72)"; ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-6, -6.5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6.5); ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.restore();
            break;
          }
          acc += segLens[i];
        }
      }
      ctx.globalAlpha = 1.0;

      const p0 = pts[0];
      const isPrimaryGate = (pts === allPaths[0]);
      ctx.save(); ctx.translate(p0.x, p0.y);
      if (isPrimaryGate) {
        // 🚩 v8.6 出怪門即時怪物計數器（備戰顯示下波總敵數，開戰即時倒數「剩餘／待出」！）
        const aliveCnt = state.enemies.filter(e => !e.dead).length;
        const queueCnt = (state.spawnQueue && state.spawnQueue.length) || 0;
        const remCnt = aliveCnt + queueCnt;
        let mainTxt = "";
        let subTxt = "";
        if (state.phase === "battle") {
          mainTxt = `敵 剩 ${remCnt}`;
          subTxt = queueCnt > 0 ? `待出 ${queueCnt}` : "已全出";
        } else {
          const nxtW = (state.waveIdx < stage.waves.length) ? stage.waves[state.waveIdx] : (DATA.makeEndlessWave ? DATA.makeEndlessWave(state.waveIdx) : null);
          const nxtTotal = nxtW ? nxtW.groups.reduce((s, gr) => s + (gr.n || 0), 0) : 0;
          mainTxt = `敵門 ${nxtTotal}隻`;
          subTxt = `第${state.waveIdx + 1}波`;
        }
        const pw = 104, ph = 34;
        ctx.fillStyle = "rgba(148, 22, 24, 0.94)";
        roundRect(ctx, -pw / 2, -ph / 2, pw, ph, 14); ctx.fill();
        ctx.strokeStyle = "#ffe27a"; ctx.lineWidth = 3.0; ctx.stroke();
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 16px sans-serif";
        ctx.lineWidth = 3.6; ctx.strokeStyle = "rgba(18, 6, 8, 0.92)";
        ctx.strokeText(mainTxt, 0, -5);
        ctx.fillStyle = "#fff8dc";
        ctx.fillText(mainTxt, 0, -5);
        ctx.font = "900 12.5px sans-serif";
        ctx.fillStyle = "#ffe082";
        ctx.fillText(subTxt, 0, 11);
      } else {
        ctx.fillStyle = "rgba(176, 36, 30, 0.92)";
        ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ffe082"; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.fillStyle = "#fff"; ctx.font = "900 15px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("敵", 0, 1);
      }
      ctx.restore();
    }

    const endPts = allPaths[0];
    const pEnd = endPts[endPts.length - 1];
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.save();
    ctx.translate(pEnd.x, pEnd.y);
    const altarSp = spriteCache["prop_altar"];
    if (altarSp && altarSp.ready && altarSp.img) {
      drawGlow(ctx, 0, -4, 72 + pulse * 8, "#6df5b4", 0.34 + pulse * 0.14);
      const aw = 148, ah = Math.round(aw * (altarSp.img.height / Math.max(1, altarSp.img.width)));
      ctx.drawImage(altarSp.img, -aw / 2, -ah / 2 - 4, aw, ah);
    } else {
      ctx.fillStyle = "rgba(12, 18, 14, 0.45)";
      ctx.beginPath(); ctx.ellipse(0, 8, 56, 32, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(124, 242, 192, ${0.48 + pulse * 0.38})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 34 + pulse * 4, 19 + pulse * 2, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#ffe8a6"; ctx.font = "900 14px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("武聖壇", 0, 1);
    }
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
      const defM = HEROES[t.heroId];
      if (defM && defM.isSupport && !(t.respawnTimer > 0) && !(t.downTimer > 0)) {
        const auraR = Math.min(420, t.effAuraRange || t.effRange);
        const rgb = t.heroId === "caocao" ? "90, 168, 255" : (t.heroId === "sunquan" ? "255, 126, 76" : "255, 218, 92");
        const g = ctx.createRadialGradient(t.x, t.y, 14, t.x, t.y, auraR);
        g.addColorStop(0, `rgba(${rgb}, 0.24)`);
        g.addColorStop(0.75, `rgba(${rgb}, 0.08)`);
        g.addColorStop(1, `rgba(${rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(t.x, t.y, auraR, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = `rgba(${rgb}, 0.64)`;
        ctx.lineWidth = 2.2; ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -time * 18;
        ctx.beginPath(); ctx.arc(t.x, t.y, auraR, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    if (state.gameMode !== "B") for (const link of state.bondLinks) {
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
      const pad = (state.activePads || state.stage.pads)[state.selectedPadId];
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

  function drawGroundZones(ctx, state, time) {
    if (!state.groundZones || !state.groundZones.length) return;
    ctx.save();
    for (const z of state.groundZones) {
      const fade = Math.min(1, z.life / 0.6);
      ctx.save();
      ctx.translate(z.x, z.y);
      ctx.globalAlpha = fade;
      if (z.kind === "lava") {
        // 張飛 Lv.6A 赤墨裂地火：灼熱岩漿裂縫
        const pulse = 0.85 + 0.15 * Math.sin(time * 10 + z.id);
        drawGlow(ctx, 0, 0, z.r * 0.95 * pulse, "#ff5522", 0.36 * fade);
        const lg = ctx.createRadialGradient(0, 0, 6, 0, 0, z.r);
        lg.addColorStop(0, "rgba(255, 210, 72, 0.56)");
        lg.addColorStop(0.55, "rgba(235, 68, 28, 0.42)");
        lg.addColorStop(1, "rgba(180, 28, 12, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.ellipse(0, 0, z.r, z.r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255, 192, 82, 0.72)";
        ctx.lineWidth = 2.2;
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3 + z.id;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * 8, Math.sin(ang) * 5);
          ctx.lineTo(Math.cos(ang + 0.2) * z.r * 0.78, Math.sin(ang + 0.2) * z.r * 0.50);
          ctx.stroke();
        }
      } else if (z.kind === "bagua") {
        // 諸葛亮／司馬懿 八卦困龍陣：優先渲染水墨旋轉八卦陣圖騰 vfx_bagua.png！
        drawGlow(ctx, 0, 0, z.r * 0.9, "#42c6ff", 0.30 * fade);
        ctx.scale(1, 0.68);
        ctx.rotate(time * 1.15 + z.id);
        const bgSp = spriteCache["vfx_bagua"];
        if (bgSp && bgSp.ready && bgSp.img) {
          ctx.globalAlpha = fade * 0.90;
          const sz = z.r * 2.15;
          ctx.drawImage(bgSp.img, -sz / 2, -sz / 2, sz, sz);
        } else {
          ctx.strokeStyle = "rgba(116, 224, 255, 0.76)";
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(0, 0, z.r * 0.88, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = "rgba(255, 226, 120, 0.72)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI) / 4;
            const rx = Math.cos(ang) * z.r * 0.74, ry = Math.sin(ang) * z.r * 0.74;
            if (k === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
          }
          ctx.closePath(); ctx.stroke();
        }
      } else if (z.kind === "frost") {
        // 郭嘉 寒冰領域
        drawGlow(ctx, 0, 0, z.r * 0.9, "#66e0ff", 0.30 * fade);
        const fg = ctx.createRadialGradient(0, 0, 6, 0, 0, z.r);
        fg.addColorStop(0, "rgba(210, 248, 255, 0.52)");
        fg.addColorStop(0.6, "rgba(92, 200, 255, 0.32)");
        fg.addColorStop(1, "rgba(60, 160, 235, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath(); ctx.ellipse(0, 0, z.r, z.r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(180, 244, 255, 0.78)";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(0, 0, z.r * 0.85, z.r * 0.56, 0, 0, Math.PI * 2); ctx.stroke();
      } else if (z.kind === "fire") {
        // 周瑜 赤壁火牆
        const pulse = 0.86 + 0.14 * Math.sin(time * 11 + z.id);
        drawGlow(ctx, 0, 0, z.r * 0.95 * pulse, "#ff4818", 0.38 * fade);
        const rg = ctx.createRadialGradient(0, 0, 6, 0, 0, z.r);
        rg.addColorStop(0, "rgba(255, 224, 96, 0.60)");
        rg.addColorStop(0.55, "rgba(245, 72, 24, 0.44)");
        rg.addColorStop(1, "rgba(180, 20, 10, 0)");
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.ellipse(0, 0, z.r, z.r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
      } else if (z.kind === "enemy_lava") {
        // 持寶魔王施放的敵方岩漿危險區！
        const pulse = 0.85 + 0.15 * Math.sin(time * 12 + z.id);
        drawGlow(ctx, 0, 0, z.r * 0.95 * pulse, "#ff1e42", 0.42 * fade);
        const eg = ctx.createRadialGradient(0, 0, 6, 0, 0, z.r);
        eg.addColorStop(0, "rgba(255, 68, 92, 0.62)");
        eg.addColorStop(0.65, "rgba(180, 12, 42, 0.44)");
        eg.addColorStop(1, "rgba(120, 0, 24, 0)");
        ctx.fillStyle = eg;
        ctx.beginPath(); ctx.ellipse(0, 0, z.r, z.r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#ff5c7a"; ctx.lineWidth = 2.6; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.ellipse(0, 0, z.r * 0.92, z.r * 0.60, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      } else if (z.kind === "enemy_frost") {
        drawGlow(ctx, 0, 0, z.r * 0.9, "#66a8ff", 0.35 * fade);
        ctx.fillStyle = "rgba(88, 168, 255, 0.32)";
        ctx.beginPath(); ctx.ellipse(0, 0, z.r, z.r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#b8e4ff"; ctx.lineWidth = 2.4; ctx.setLineDash([6, 6]);
        ctx.beginPath(); ctx.ellipse(0, 0, z.r * 0.90, z.r * 0.60, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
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

    if (state.gameMode === "B" && state.selectedUnitId) {
      const uSel = state.towers.find(t => t.id === state.selectedUnitId && !(t.respawnTimer > 0));
      if (uSel) {
        ctx.fillStyle = uSel.canSeeStealth ? "rgba(65, 175, 255, 0.12)" : "rgba(62, 184, 132, 0.12)";
        ctx.strokeStyle = uSel.canSeeStealth ? "rgba(92, 204, 255, 0.85)" : "rgba(246, 201, 91, 0.88)";
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(uSel.x, uSel.y, uSel.effRange, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    } else if (state.selectedPadId !== null) {
      const pad = (state.activePads || state.stage.pads)[state.selectedPadId];
      if (pad) {
        const tower = state.towers.find(t => t.padId === pad.id);
        let r = 0, isTrueSight = false;
        if (tower) { r = tower.effRange; isTrueSight = tower.canSeeStealth; }
        else if (state.previewHeroId) {
          const h = getUnitDef(state.previewHeroId);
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
    if (state.gameMode === "B") return;
    const movingTower = state.movingTowerId ? state.towers.find(t => t.id === state.movingTowerId) : null;
    const curDeployed = state.towers.filter(t => !t.isSoldier).length;
    const curSlots = Math.max((ECON && ECON.initModeASlots) || 3, state.modeASlots || 3);
    const maxSlots = (ECON && ECON.maxModeASlots) || 7;
    const slotsFull = curDeployed >= curSlots;
    const padCosts = (ECON && ECON.padUnlockCosts) || [110, 165, 230, 310];
    const nextExpandCost = curSlots < maxSlots ? (padCosts[Math.max(0, curSlots - 3)] || 310) : 0;

    for (const pad of (state.activePads || state.stage.pads)) {
      const occupant = state.towers.find(t => !t.isSoldier && t.padId === pad.id);
      const isSel = state.selectedPadId === pad.id;
      const isMoveCandidate = !!movingTower && movingTower.padId !== pad.id;
      // v8.2 開局所有空點位全開；放滿目前帥位後其餘空位才鎖起來（移防時全圖空位仍可自由移入！）
      const isLockedEmpty = !occupant && !movingTower && slotsFull;

      ctx.save();
      ctx.translate(pad.x, pad.y);

      const rx = 44, ry = 25;

      // 落地柔影 + 2.5D 石座厚底邊（大尺寸更有立體戰台質感！）
      ctx.fillStyle = "rgba(8, 14, 10, 0.44)";
      ctx.beginPath(); ctx.ellipse(0, 10, rx + 4, ry + 2.5, 0, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = isLockedEmpty ? "#1b1d1a" : (isMoveCandidate ? "#124259" : "#153d2e");
      ctx.beginPath(); ctx.ellipse(0, 5, rx, ry, 0, 0, Math.PI * 2); ctx.fill();

      if (isLockedEmpty) {
        const canBuy = nextExpandCost > 0 && state.gold >= nextExpandCost;
        const pulse = 0.5 + 0.5 * Math.sin(time * 4.2 + pad.id);
        const gradL = ctx.createRadialGradient(-8, -5, 4, 0, 0, rx);
        gradL.addColorStop(0, canBuy ? "#6e5a36" : "#444a44");
        gradL.addColorStop(1, canBuy ? "#332714" : "#222723");
        ctx.fillStyle = gradL;
        ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = isSel ? "#fff2a6" : (canBuy ? `rgba(255, 224, 102, ${0.72 + pulse * 0.28})` : "rgba(188, 194, 184, 0.58)");
        ctx.lineWidth = isSel ? 3.4 : (canBuy ? 2.8 : 2.0);
        ctx.setLineDash([7, 5]);
        ctx.stroke();
        ctx.setLineDash([]);

        // 內圈石紋細框
        ctx.strokeStyle = "rgba(255, 240, 190, 0.16)";
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(0, 0, rx - 7, ry - 4.5, 0, 0, Math.PI * 2); ctx.stroke();

        const lockTxt = nextExpandCost > 0 ? `🔒$${nextExpandCost}` : "🔒滿7將";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 18.5px sans-serif";
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "rgba(14, 12, 10, 0.90)";
        ctx.strokeText(lockTxt, 0, 0.5);
        ctx.fillStyle = canBuy ? "#fff29e" : "#cfd6cc";
        ctx.fillText(lockTxt, 0, 0.5);

        if (isSel) {
          ctx.strokeStyle = "#ffe57a"; ctx.lineWidth = 2.8;
          ctx.setLineDash([8, 6]); ctx.lineDashOffset = -time * 28;
          ctx.beginPath(); ctx.ellipse(0, 0, rx + 9, ry + 5.5, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
        continue;
      }

      const grad = ctx.createRadialGradient(-8, -5, 4, 0, 0, rx);
      if (isMoveCandidate) {
        grad.addColorStop(0, "#9beaff"); grad.addColorStop(1, "#1e6e8f");
      } else if (isSel) {
        grad.addColorStop(0, "#9cf5d0"); grad.addColorStop(1, "#1e6e52");
      } else if (pad.onWall) {
        grad.addColorStop(0, occupant ? "#84a4c4" : "#70b8ea"); grad.addColorStop(1, occupant ? "#2a4159" : "#22537a");
      } else if (occupant) {
        grad.addColorStop(0, "#55b58d"); grad.addColorStop(1, "#1e5642");
      } else {
        grad.addColorStop(0, "#72dba9"); grad.addColorStop(1, "#256e52");
      }
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2); ctx.fill();

      // 雙層金邊玉環，質感更像精緻塔防底座
      ctx.strokeStyle = isMoveCandidate ? "#fff29e" : (isSel ? "#ffe880" : "#e6bc5c");
      ctx.lineWidth = (isSel || isMoveCandidate) ? 3.6 : 2.6;
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 250, 224, 0.28)";
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(0, 0, rx - 7, ry - 4.5, 0, 0, Math.PI * 2); ctx.stroke();

      if (isMoveCandidate) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 6 + pad.id);
        ctx.strokeStyle = `rgba(140, 232, 255, ${0.60 + pulse * 0.40})`;
        ctx.lineWidth = 3.0;
        ctx.beginPath(); ctx.ellipse(0, 0, rx + 7 + pulse * 4, ry + 4 + pulse * 2.5, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 14px sans-serif";
        ctx.lineWidth = 3.2; ctx.strokeStyle = "rgba(10, 28, 38, 0.85)";
        const mvTxt = occupant ? "⇄互換" : "➔移此";
        ctx.strokeText(mvTxt, 0, 0);
        ctx.fillStyle = "#fffad6";
        ctx.fillText(mvTxt, 0, 0);
      } else if (!occupant) {
        const pulse = 0.78 + 0.22 * Math.sin(time * 3.4 + pad.id);
        ctx.globalAlpha = pulse;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.font = "900 34px sans-serif";
        ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(16, 48, 34, 0.72)";
        ctx.strokeText("+", 0, -0.5);
        ctx.fillStyle = "#fffef2";
        ctx.fillText("+", 0, -0.5);
      }

      if (isSel) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#ffe57a"; ctx.lineWidth = 2.8;
        ctx.setLineDash([8, 6]); ctx.lineDashOffset = -time * 28;
        ctx.beginPath(); ctx.ellipse(0, 0, rx + 9, ry + 5.5, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawTower(ctx, t, state, time) {
    const def = getUnitDef(t.heroId) || HEROES.guanyu;
    const isSoldier = !!t.isSoldier;
    const baseKey = def.sprite || t.heroId;
    if (!spriteCache[baseKey]) loadSprite(baseKey, false, 1);
    let spKey = baseKey;
    if (isSoldier) {
      if ((t.tier || 1) >= 5) {
        if (!spriteCache[baseKey + "_t5"]) loadSprite(baseKey + "_t5", false, 1);
        if (spriteCache[baseKey + "_t5"] && spriteCache[baseKey + "_t5"].ready) spKey = baseKey + "_t5";
        else if (spriteCache[baseKey + "_t3"] && spriteCache[baseKey + "_t3"].ready) spKey = baseKey + "_t3";
      } else if ((t.tier || 1) >= 3) {
        if (!spriteCache[baseKey + "_t3"]) loadSprite(baseKey + "_t3", false, 1);
        if (spriteCache[baseKey + "_t3"] && spriteCache[baseKey + "_t3"].ready) spKey = baseKey + "_t3";
      }
    } else if (t.useMaxSkin) {
      const mKey = baseKey + "_max";
      if (!spriteCache[mKey]) loadSprite(mKey, false, 1);
      if (spriteCache[mKey] && spriteCache[mKey].ready) spKey = mKey;
    }
    const sp = (spriteCache[spKey] && spriteCache[spKey].ready) ? spriteCache[spKey] : spriteCache[baseKey];
    const isModeA = state.gameMode === "A";
    const baseSize = isSoldier
      ? (t.isEscort ? (94 + ((t.tier || 1) - 1) * 3.5) : (88 + ((t.tier || 1) - 1) * 5.5))
      : (isModeA
          ? (160 + Math.min(4, t.level - 1) * 5.0 + Math.min(4, (t.meritRank || 1) - 1) * 2.0)
          : (136 + Math.min(4, t.level - 1) * 5.0 + Math.min(4, (t.meritRank || 1) - 1) * 2.0));

    // 1. 計算實際渲染位置（支援「奔跑移防」與「武將衝入怪群放無雙」！）
    let renderX = t.x, renderY = t.y;
    let dashGhosts = [];
    let isDashingUlt = false;
    let dashJump = 0;

    if (t.ultDash && t.ultDash.life > 0) {
      isDashingUlt = true;
      const ud = t.ultDash;
      const tCut = ud.tCut || 0;
      const rawElapsed = ud.total - ud.life;
      if (rawElapsed < tCut) {
        // 🎬 第一階段（奧義 Cut-in 蓄力起手）：原地蓄力發光，等大立繪特寫結束才衝！
        const ck = rawElapsed / Math.max(0.01, tCut);
        renderX = ud.sx; renderY = ud.sy;
        dashJump = -Math.sin(ck * Math.PI) * 14;
      } else {
        const elapsed = rawElapsed - tCut;
        const actTotal = Math.max(0.1, ud.total - tCut);
        if (ud.style === "leap") {
          const k = Math.min(1, elapsed / actTotal);
          renderX = ud.sx; renderY = ud.sy;
          dashJump = -Math.sin(k * Math.PI) * 52;
        } else {
          const qBez = (x0, y0, cx, cy, x1, y1, u) => ({
            x: (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1,
            y: (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1
          });
          const cx = ud.cx != null ? ud.cx : (ud.sx + ud.tx) / 2;
          const cy = ud.cy != null ? ud.cy : (ud.sy + ud.ty) / 2 - 90;
          if (elapsed < ud.tIn) {
            const k = elapsed / ud.tIn;
            const ease = 1 - Math.pow(1 - k, 3);
            const pt = qBez(ud.sx, ud.sy, cx, cy, ud.tx, ud.ty, ease);
            renderX = pt.x; renderY = pt.y;
            dashJump = -Math.sin(k * Math.PI) * 40;
            for (let g = 1; g <= 5; g++) {
              const gk = Math.max(0, ease - g * 0.12);
              const gp = qBez(ud.sx, ud.sy, cx, cy, ud.tx, ud.ty, gk);
              dashGhosts.push({ x: gp.x, y: gp.y, a: 0.50 / g });
            }
          } else if (elapsed < ud.tIn + ud.tBurst) {
            const bk = (elapsed - ud.tIn) / ud.tBurst;
            renderX = ud.tx; renderY = ud.ty;
            dashJump = -Math.sin(bk * Math.PI) * 50;
          } else {
            const rk = Math.min(1, (elapsed - ud.tIn - ud.tBurst) / ud.tBack);
            const ease = rk * rk;
            const cx2 = ud.cx2 != null ? ud.cx2 : (ud.sx + ud.tx) / 2;
            const cy2 = ud.cy2 != null ? ud.cy2 : (ud.sy + ud.ty) / 2 + 70;
            const pt = qBez(ud.tx, ud.ty, cx2, cy2, ud.sx, ud.sy, ease);
            renderX = pt.x; renderY = pt.y;
            dashJump = -Math.sin(rk * Math.PI) * 26;
            for (let g = 1; g <= 4; g++) {
              const gk = Math.max(0, ease - g * 0.14);
              const gp = qBez(ud.tx, ud.ty, cx2, cy2, ud.sx, ud.sy, gk);
              dashGhosts.push({ x: gp.x, y: gp.y, a: 0.42 / g });
            }
          }
        }
      }
    }

    // 自由奔跑／拉打／散開步態動態（全員在場上真的會跑！）
    const isRunning = !!t.isMoving;
    const isScattering = (t.scatterTimer || 0) > 0;
    const runFreq = isScattering ? 26 : 19;
    const runHop = isRunning ? Math.abs(Math.sin(time * runFreq + t.id)) * (isScattering ? 12 : 8.5) : 0;
    const runTilt = isRunning ? Math.sin(time * runFreq + t.id) * 0.13 : 0;

    // 2. 2.5D 全角色專屬動作骨架（3種犬兵 + 6大犬將全部會動！）
    const breath = Math.sin(time * 3.4 + t.padId);
    const bob = isRunning ? -runHop : breath * 2.4;
    const ap = t.atkAnim > 0 ? (1 - t.atkAnim) : 0;
    let lungeX = 0, jumpY = dashJump, tilt = runTilt;
    let stretchX = 1 + breath * 0.022, stretchY = 1 - breath * 0.026;
    let ghostCount = 0;

    if (t.atkAnim > 0 && !isDashingUlt) {
      if (t.heroId === "soldier_shield") {
        // 重盾犬兵：持盾後蓄 → 猛力前頂盾擊
        if (ap < 0.32) {
          const k = ap / 0.32;
          lungeX = -7 * k * t.facing; tilt = -0.14 * k * t.facing; stretchX = 0.92; stretchY = 1.08;
        } else {
          const k = Math.sin(((ap - 0.32) / 0.68) * Math.PI);
          lungeX = 16 * k * t.facing; tilt = 0.18 * k * t.facing; jumpY -= 5 * k;
          stretchX = 1 + 0.16 * k; stretchY = 1 - 0.10 * k; ghostCount = 1;
        }
      } else if (t.heroId === "soldier_spear") {
        // 長槍犬兵：疾風弓步突刺＋2層殘影
        const k = Math.sin(ap * Math.PI);
        lungeX = 22 * k * t.facing; tilt = 0.16 * k * t.facing; jumpY -= 4 * k;
        stretchX = 1 + 0.18 * k; stretchY = 1 - 0.10 * k; ghostCount = 2;
      } else if (t.heroId === "soldier_archer") {
        // 弓弩犬兵：後傾拉弓滿弦 → 彈射回正
        if (ap < 0.45) {
          const k = ap / 0.45;
          lungeX = -6 * k * t.facing; tilt = -0.13 * k * t.facing; stretchX = 0.95; stretchY = 1.06;
        } else {
          const k = Math.sin(((ap - 0.45) / 0.55) * Math.PI);
          lungeX = 6 * k * t.facing; tilt = 0.08 * k * t.facing; stretchX = 1 + 0.08 * k; stretchY = 1 - 0.06 * k;
        }
      } else if (t.heroId === "guanyu") {
        if (ap < 0.28) {
          const k = ap / 0.28;
          lungeX = -9 * k * t.facing; tilt = -0.17 * k * t.facing; stretchX = 0.93; stretchY = 1.08;
        } else {
          const k = Math.sin(((ap - 0.28) / 0.72) * Math.PI);
          lungeX = 20 * k * t.facing; tilt = 0.25 * k * t.facing; jumpY -= 8 * k;
          stretchX = 1 + 0.14 * k; stretchY = 1 - 0.09 * k; ghostCount = 2;
        }
      } else if (t.heroId === "zhaoyun") {
        const k = Math.sin(ap * Math.PI);
        lungeX = 26 * k * t.facing; tilt = 0.20 * k * t.facing; jumpY -= 6 * k;
        stretchX = 1 + 0.19 * k; stretchY = 1 - 0.11 * k; ghostCount = 3;
      } else if (t.heroId === "zhangfei") {
        if (ap < 0.55) {
          const k = Math.sin((ap / 0.55) * Math.PI);
          jumpY -= 26 * k; tilt = -0.12 * k * t.facing; stretchX = 0.92; stretchY = 1.12;
        } else {
          const k = Math.sin(((ap - 0.55) / 0.45) * Math.PI);
          lungeX = 11 * k * t.facing; tilt = 0.15 * k * t.facing;
          stretchX = 1 + 0.22 * k; stretchY = 1 - 0.18 * k; ghostCount = 1;
        }
      } else if (t.heroId === "zhuge") {
        const k = Math.sin(ap * Math.PI);
        jumpY -= 14 * k; tilt = Math.sin(ap * Math.PI * 2) * 0.09;
        stretchX = 0.96 + 0.04 * k; stretchY = 1.06 * (1 + 0.04 * k); ghostCount = 1;
      } else if (t.heroId === "lubu" || t.heroId === "demon_guanyu") {
        const k = Math.sin(ap * Math.PI);
        jumpY -= 24 * k; lungeX = 16 * k * t.facing; tilt = 0.22 * k * t.facing;
        stretchX = 1 + 0.14 * k; stretchY = 1 - 0.07 * k; ghostCount = 2;
      } else {
        const k = Math.sin(ap * Math.PI);
        jumpY -= 12 * k; lungeX = 8 * k * t.facing;
        stretchX = 1 + 0.08 * k; stretchY = 1 - 0.05 * k;
      }
    }

    // 先畫衝陣無雙的長距水墨殘影
    if (dashGhosts.length > 0 && sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100, ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc, dh = ih * sc;
      for (const dg of dashGhosts) {
        drawGlow(ctx, dg.x, dg.y - baseSize * 0.35, 36, def.color || "#ffe066", dg.a * 0.65);
        ctx.save();
        ctx.translate(dg.x, dg.y + 4);
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = dg.a;
        ctx.scale(t.facing * 1.12, 0.94);
        ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
        ctx.restore();
      }
    }

    ctx.save();
    ctx.translate(renderX, renderY + 4);

    // 衝陣無雙時全身霸體金焰
    if (isDashingUlt) {
      drawGlow(ctx, 0, -baseSize * 0.4 + jumpY, 64, def.color || "#ffe066", 0.72);
    }

    // ⚔️ 衝鋒令（前/中排紅金戰焰）＆ 🏹 齊射令（遠程青金箭環）
    if (state.chargeOrderTimer > 0 && (def.row === "front" || def.row === "mid")) {
      drawGlow(ctx, 0, -16, 46, "#ff5c38", 0.38 + 0.14 * Math.sin(time * 14));
      ctx.strokeStyle = "rgba(255, 168, 72, 0.92)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 40 + Math.sin(time * 14) * 3, 21, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (state.volleyOrderTimer > 0 && def.row === "back" && !t.isSidelineMonarch) {
      drawGlow(ctx, 0, -16, 44, "#66e0ff", 0.38 + 0.14 * Math.sin(time * 14));
      ctx.strokeStyle = "rgba(110, 234, 255, 0.92)";
      ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.ellipse(0, 0, 38, 20, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // 角色等級／兵階流光地面法陣（v4.4 武將滿級 Lv.10 霸氣無雙發光！）
    const tierOrLv = isSoldier ? (t.tier || 1) : t.level;
    const isMaxHero = !isSoldier && ((t.meritRank || 1) >= 5);
    const hasHalo = isSoldier ? (tierOrLv >= 2) : (tierOrLv >= 2);
    const haloCol = isSoldier
      ? (tierOrLv >= 3 ? "#ffd859" : "#6ee2ff")
      : (isMaxHero ? "#ffe066" : tierOrLv >= 7 ? "#ffd859" : tierOrLv >= 4 ? "#5cd8ff" : "#5ef0a8");
    const haloR = isSoldier ? (26 + tierOrLv * 4) : (34 + Math.min(9, tierOrLv - 1) * 2.6);

    if (hasHalo && !isDashingUlt) {
      const pulse = 0.5 + 0.5 * Math.sin(time * (isMaxHero ? 4.8 : 3.4) + (t.padId || t.id));
      drawGlow(ctx, 0, -4, haloR * (isMaxHero ? 1.15 : 0.95), haloCol, (isMaxHero ? 0.22 : 0.12) + pulse * (isMaxHero ? 0.08 : 0.05));

      // 🌟 v8.0 護眼滿級微光：保留尊貴金輪但去除刺眼白爆光柱，絕不遮擋角色五官！
      if (isMaxHero) {
        drawGlow(ctx, 0, -6, haloR * 1.18, "#ffd859", 0.24 + pulse * 0.10);
      }

      ctx.save();
      ctx.scale(1, 0.54);
      ctx.globalCompositeOperation = "lighter";
      ctx.strokeStyle = haloCol;
      ctx.globalAlpha = (isMaxHero ? 0.65 : 0.36) + pulse * 0.20;
      ctx.lineWidth = isMaxHero ? 3.2 : 2.0;
      ctx.beginPath(); ctx.arc(0, 0, haloR * 0.84, 0, Math.PI * 2); ctx.stroke();
      const arcRot = time * (isMaxHero ? 2.4 : (isSoldier ? 1.1 : 1.5)) + (t.padId || t.id);
      const segs = isMaxHero ? 3 : 2;
      for (let k = 0; k < segs; k++) {
        const a0 = arcRot + (k * Math.PI * 2) / segs;
        ctx.globalAlpha = (isMaxHero ? 0.90 : 0.68) + pulse * 0.14;
        ctx.lineWidth = isMaxHero ? 3.8 : (isSoldier ? 2.2 : 2.8);
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(0, 0, haloR, a0, a0 + 1.15); ctx.stroke();
      }
      ctx.restore();
    }

    // 2.5D 環繞靈火（犬武將 Lv.5+ 與 3 階精銳犬兵）
    const wispCnt = isSoldier ? ((t.tier || 1) >= 3 ? 1 : 0) : (t.level >= 10 ? 3 : (t.level >= 5 ? 2 : 0));
    const drawWisps = (frontHalf) => {
      if (wispCnt <= 0 || isDashingUlt) return;
      const wSpd = isSoldier ? 1.9 : (t.level >= 8 ? 2.5 : 1.9);
      const rx = isSoldier ? 32 : 42, ry = 13, cy = -baseSize * 0.44;
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < wispCnt; i++) {
        const ang = time * wSpd + (i * Math.PI * 2) / wispCnt + t.padId;
        if ((Math.sin(ang) >= 0) !== frontHalf) continue;
        for (let s = 4; s >= 0; s--) {
          const sa = ang - s * 0.17;
          const frac = (5 - s) / 5;
          ctx.globalAlpha = frac * (frontHalf ? 0.85 : 0.42);
          ctx.fillStyle = s === 0 ? "#ffffff" : haloCol;
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * rx, cy + Math.sin(sa) * ry, s === 0 ? 4 : 2.8 * frac, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };
    drawWisps(false);

    // 動態影子
    const shScale = Math.max(0.48, 1 + (bob + jumpY) / 64);
    ctx.fillStyle = "rgba(10, 18, 12, 0.42)";
    ctx.beginPath(); ctx.ellipse(lungeX * 0.4, 2, (isSoldier ? 24 : 31) * shScale, 11 * shScale, 0, 0, Math.PI * 2); ctx.fill();

    // 攻擊高速殘影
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

    // 本體繪製（被東風吹風機吹到炸毛的特定犬將，真的會膨脹成 1.38 倍大毛球！）
    const puffX = (t.puffedTimer || 0) > 0 ? 1.38 : 1.0;
    const puffY = (t.puffedTimer || 0) > 0 ? 1.24 : 1.0;
    ctx.save();
    ctx.translate(lungeX, bob + jumpY);
    ctx.rotate(tilt);
    ctx.scale(t.facing * stretchX * puffX, stretchY * puffY);
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100, ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc, dh = ih * sc;
      // 🔋 v10.6.10 徹底拔除極耗電的每幀濾鏡通道，改用預渲染柔光與輕量高光疊加！
      if (!isSoldier && (t.downTimer || 0) > 0) {
        ctx.globalAlpha = 0.42;
        ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
      } else {
        if (isMaxHero) {
          const glowR = Math.max(dw, dh) * (0.64 + 0.05 * Math.sin(time * 5.2 + t.id));
          drawGlow(ctx, 0, -dh * 0.44 + 10, glowR, "#ffd859", 0.34);
        }
        ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
        if (t.hitFlash > 0) {
          ctx.save();
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = 0.42;
          ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
          ctx.restore();
        }
      }
    } else {
      drawFallbackHero(ctx, t.heroId, 0, 0, baseSize * 0.7);
    }
    ctx.restore();

    drawWisps(true);

    if (isScattering && isSoldier) {
      ctx.strokeStyle = "rgba(255, 224, 120, 0.78)";
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // 🌟 Lv.10 滿級武將升騰金焰光粒
    if (isMaxHero && !isDashingUlt) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let m = 0; m < 6; m++) {
        const prog = ((time * 0.85 + m * 0.17 + t.id * 0.11) % 1);
        const mx = Math.sin(time * 2.6 + m * 2.1 + t.id) * 30;
        const my = 4 - prog * (baseSize * 0.98);
        const ma = Math.sin(prog * Math.PI);
        ctx.globalAlpha = ma * 0.92;
        ctx.fillStyle = m % 2 === 0 ? "#ffffff" : "#ffe066";
        ctx.beginPath();
        ctx.arc(mx, my, (2.2 + (m % 2) * 1.4) * (1 - prog * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 頭頂銘牌（v8.0 親衛小兵不掛頭頂黑框，徹底杜絕遮擋主將；滿級武將只留乾淨文字）
    const badgeY = -baseSize + (isModeA && !isSoldier ? 6 : 8) + jumpY;
    const isMaxLv = !isSoldier && (isMaxHero || t.level >= 5);
    if (!t.isEscort) {
      const bigBadge = !isSoldier;
      const rkTitle = isMaxHero ? "武聖" : ["", "什", "校", "偏", "鎮", "聖"][t.meritRank || 1];
      const badgeTxt = isSoldier ? `Lv.${t.tier || 1}` : `${rkTitle}·Lv.${t.level}`;
      const bw = isSoldier ? 56 : (isModeA ? (isMaxHero ? 136 : 114) : (isMaxHero ? 108 : 88));
      const bh = isSoldier ? 23 : (isModeA ? 34 : 27);
      if (isMaxLv) {
        const mg = ctx.createLinearGradient(-bw / 2, badgeY - bh / 2, bw / 2, badgeY + bh / 2);
        mg.addColorStop(0, "#b86b08"); mg.addColorStop(0.5, "#ffe46e"); mg.addColorStop(1, "#b86b08");
        ctx.fillStyle = mg;
      } else {
        ctx.fillStyle = isSoldier ? "rgba(22, 32, 26, 0.90)" : "rgba(32, 12, 16, 0.95)";
      }
      roundRect(ctx, -bw / 2, badgeY - bh / 2, bw, bh, bh / 2); ctx.fill();
      ctx.strokeStyle = isMaxLv ? "#ffffff" : (isSoldier
        ? ((t.tier || 1) >= 3 ? "#ffe066" : ((t.tier || 1) === 2 ? "#7ce8ff" : "#b5965a"))
        : "#ffe066");
      ctx.lineWidth = bigBadge ? 2.8 : 1.8; ctx.stroke();

      ctx.font = isSoldier ? "900 15px sans-serif" : (isModeA ? "900 22px sans-serif" : "900 19px sans-serif");
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (!isMaxLv) {
        ctx.lineWidth = isModeA ? 4.2 : 3.2;
        ctx.strokeStyle = "rgba(12, 4, 6, 0.94)";
        ctx.strokeText(badgeTxt, 0, badgeY + 0.5);
      }
      ctx.fillStyle = isMaxLv ? "#2c0e00" : (isSoldier ? "#fff8e2" : "#ffef99");
      ctx.fillText(badgeTxt, 0, badgeY + 0.5);

      if (!isMaxLv && t.canSeeStealth) { ctx.font = isModeA ? "16px sans-serif" : "13px sans-serif"; ctx.fillText("👁️", bw / 2 + 13, badgeY); }
      if (!isSoldier && !isMaxLv && t.buffs && t.buffs.length > 0) {
        ctx.fillStyle = "#ffe066"; ctx.font = isModeA ? "900 14px sans-serif" : "900 11px sans-serif";
        ctx.fillText(`▲${t.buffs.length}`, -bw / 2 - 15, badgeY);
      }
    }

    // 🔥 v7.8 無雙喊招：直接在施放武將頭頂浮出「招式圖＋毛筆招式名」，完全不擋戰場畫面！
    if (isDashingUlt && t.ultDash && t.ultDash.uInfo) {
      const udS = t.ultDash;
      const elS = udS.total - udS.life;
      const shoutDur = (udS.tCut || 0.36) + 0.34;
      if (elS <= shoutDur) {
        const spPop = Math.min(1, elS / 0.14);
        const spFade = elS > shoutDur * 0.72 ? Math.max(0, 1 - (elS - shoutDur * 0.72) / (shoutDur * 0.28)) : 1;
        const sy = badgeY - 34;
        ctx.save();
        ctx.globalAlpha = spFade;
        const totemKey = udS.totemSprite || (["guanyu","zhaoyun","machao","zhangfei","liubei"].includes(t.heroId) ? "vfx_dragon"
          : (["zhuge","simayi","guojia","caocao"].includes(t.heroId) ? "vfx_bagua"
          : (["zhouyu","luxun","sunquan","sunshangxiang","taishici","ganning","lumeng"].includes(t.heroId) ? "vfx_phoenix" : "vfx_asura")));
        const tSp = spriteCache[totemKey];
        if (tSp && tSp.ready && tSp.img) {
          const icoSz = 44 * (0.75 + 0.30 * Math.sin(spPop * Math.PI * 0.5));
          drawGlow(ctx, 0, sy - 22, 34, def.color || "#ffe066", 0.55 * spFade);
          ctx.drawImage(tSp.img, -icoSz / 2, sy - 22 - icoSz / 2, icoSz, icoSz);
        }
        ctx.font = "900 17px sans-serif";
        ctx.lineWidth = 4.5;
        ctx.lineJoin = "round";
        ctx.strokeStyle = "rgba(18, 10, 8, 0.96)";
        const shoutTxt = `${udS.uInfo.name}！`;
        ctx.strokeText(shoutTxt, 0, sy + 8);
        const sg = ctx.createLinearGradient(0, sy - 2, 0, sy + 18);
        sg.addColorStop(0, "#ffffff"); sg.addColorStop(0.5, "#ffe57f"); sg.addColorStop(1, "#ff8c32");
        ctx.fillStyle = sg;
        ctx.fillText(shoutTxt, 0, sy + 8);
        ctx.restore();
      }
    }

    // 負傷休戰狀態（被宿敵武將擊倒時原地調息，君主治療可速拉起來！）
    if (!isSoldier && (t.downTimer || 0) > 0) {
      ctx.save();
      ctx.fillStyle = "rgba(140, 22, 26, 0.90)";
      roundRect(ctx, -38, -28, 76, 19, 9); ctx.fill();
      ctx.strokeStyle = "#ffd57a"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = "#fff8dc"; ctx.font = "900 10.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`💫休戰 ${t.downTimer.toFixed(1)}s`, 0, -18.5);
      ctx.restore();
    }

    // 我軍血條與君主護盾條（模式 B 全顯；模式 A 受傷、有護盾或宿敵在場時顯示，平時保持零雜訊！）
    // 🛡️ v8.9 重盾親衛有限扛線耐力條（黃條耗盡即退回休整 12s！）
    if (t.isEscort && t.heroId === "soldier_shield" && typeof t.stamina === "number" && (t.maxStamina || 0) > 0 && t.stamina < t.maxStamina - 0.05) {
      const stPct = Math.max(0, Math.min(1, t.stamina / t.maxStamina));
      const sw = 44, sh = 4.5, sy = badgeY - 10;
      ctx.fillStyle = "rgba(12, 16, 12, 0.88)";
      roundRect(ctx, -sw / 2 - 1, sy - 1, sw + 2, sh + 2, 2.5); ctx.fill();
      ctx.fillStyle = stPct > 0.35 ? "#ffd859" : "#ff6b52";
      roundRect(ctx, -sw / 2, sy, sw * stPct, sh, 2); ctx.fill();
    }
    const showHpBar = (t.maxHp || 0) > 0 && (state.gameMode === "B" || (t.hp < t.maxHp) || (t.shieldHp || 0) > 0 || (t.downTimer || 0) > 0);
    if (showHpBar) {
      const uhpPct = Math.max(0, Math.min(1, (t.hp || 0) / t.maxHp));
      const isTank = t.heroId === "soldier_shield" || def.row === "front";
      const hbw = isSoldier ? (isTank ? 44 : 34) : 52;
      const hbh = isTank ? 5.5 : 4.5;
      const hby = badgeY - 18;
      ctx.fillStyle = "rgba(12, 16, 14, 0.88)";
      roundRect(ctx, -hbw / 2 - 1, hby - 1, hbw + 2, hbh + 2, 3); ctx.fill();
      ctx.fillStyle = uhpPct < 0.3 ? "#ff5252" : (def.isSupport ? "#ffe066" : (isTank ? "#4dd0e1" : "#5be38c"));
      roundRect(ctx, -hbw / 2, hby, hbw * uhpPct, hbh, 2); ctx.fill();
      if ((t.shieldHp || 0) > 0) {
        const shPct = Math.min(1, t.shieldHp / Math.max(1, t.maxHp * 0.55));
        ctx.fillStyle = "#88e6ff";
        roundRect(ctx, -hbw / 2, hby - 4.5, hbw * shPct, 3.2, 1.5); ctx.fill();
      }
    }
    if (state.gameMode === "B" && (t.effBlock || 0) > 0 && (t.blockingCount || 0) > 0) {
      ctx.fillStyle = "rgba(18, 52, 42, 0.9)";
      roundRect(ctx, -22, 8, 44, 15, 7); ctx.fill();
      ctx.fillStyle = "#a8ffda"; ctx.font = "900 9.5px sans-serif";
      ctx.fillText(`🛡️${t.blockingCount}/${t.effBlock}`, 0, 15.5);
    }

    // 犬武將專屬怒氣條與待選天賦 🌟 提示
    // 搞笑事件／君主場邊督戰對話氣泡！
    const fe = state.funnyEvent && state.funnyEvent.life > 0 ? state.funnyEvent : null;
    let stPill = null;
    if ((t.eatingTimer || 0) > 0) stPill = { bg: "rgba(180, 92, 16, 0.94)", bd: "#ffe066", fg: "#fffdf2", txt: "🍖開吃軍糧!" };
    else if ((t.puffedTimer || 0) > 0) stPill = { bg: "rgba(154, 34, 58, 0.92)", bd: "#ffa6b8", fg: "#fff5f7", txt: "💨炸毛遮眼!" };
    else if ((t.eventDebuffTimer || 0) > 0) stPill = { bg: "rgba(128, 36, 78, 0.92)", bd: "#f0a6ff", fg: "#fff", txt: "🤢吃太撐!" };
    else if ((t.eventBuffTimer || 0) > 0) stPill = { bg: "rgba(26, 118, 72, 0.94)", bd: "#ffe46b", fg: "#fffdf2", txt: "🍗吃飽狂暴!" };
    else if ((t.monCritTimer || 0) > 0) stPill = { bg: "rgba(32, 82, 158, 0.92)", bd: "#8ceeff", fg: "#fff", txt: "👑必暴!" };
    else if ((t.monFireTimer || 0) > 0) stPill = { bg: "rgba(176, 56, 22, 0.92)", bd: "#ffd166", fg: "#fff", txt: "🔥疾火!" };
    else if (fe && fe.id === "empty_fort") stPill = { bg: "rgba(255, 252, 238, 0.94)", bd: "#22a86e", fg: "#1c241d", txt: "😇裝沒事" };
    if (!stPill && isSoldier && (t.panicTimer || 0) > 0) stPill = { bg: "rgba(182, 42, 34, 0.94)", bd: "#ffe082", fg: "#fffdf2", txt: "😱好可怕!" };
    else if (!stPill && isSoldier && state.rallyOrderTimer > 0) stPill = { bg: "rgba(22, 118, 72, 0.92)", bd: "#ffe46b", fg: "#fff", txt: "📣穩住!" };
    // 🩸 v9.8 魔關羽「血煞魔氣」層數黑紅魔瘴與入魔態光環！
    if (!isSoldier && t.heroId === "demon_guanyu" && (t.demonStacks || 0) > 0) {
      const stk = t.demonStacks || 0;
      const inDemon = stk >= 5;
      drawGlow(ctx, 0, -baseSize * 0.44, inDemon ? 64 : 44, inDemon ? "#ff1e42" : "#b81c3a", inDemon ? 0.56 : 0.30);
      if (inDemon) {
        ctx.save();
        ctx.strokeStyle = `rgba(255, 42, 75, ${0.58 + 0.30 * Math.sin(time * 9)})`;
        ctx.lineWidth = 3.0;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.ellipse(0, 0, 44, 22, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      ctx.save();
      ctx.fillStyle = inDemon ? "rgba(168, 12, 34, 0.94)" : "rgba(42, 16, 26, 0.90)";
      roundRect(ctx, -28, badgeY - 24, 56, 17, 8); ctx.fill();
      ctx.strokeStyle = inDemon ? "#ff8899" : "#d64560"; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.fillStyle = inDemon ? "#fff0a8" : "#ffc2cc";
      ctx.font = "900 10.5px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`🩸煞×${stk}`, 0, badgeY - 15.5);
      ctx.restore();
    }
    // 🛸 v9.6 恥辱伊莉莎白圈：常駐淡青防舔透明護罩光圈！
    if (!isSoldier && t.equipFxSet && t.equipFxSet.has("dog_cone")) {
      ctx.save();
      const cP = 0.5 + 0.5 * Math.sin(time * 4.5 + t.id);
      ctx.strokeStyle = `rgba(128, 245, 224, ${0.48 + cP * 0.25})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, -baseSize * 0.48, 36, 22, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "rgba(120, 240, 220, 0.10)";
      ctx.fill();
      ctx.restore();
    }
    // 🦴 v9.6 戰斧大骨頭「啃骨暴走」頭頂旋轉金骨＋狂暴金焰！
    if ((t.boneFrenzyTimer || 0) > 0) {
      drawGlow(ctx, 0, -baseSize * 0.45, 48, "#ffd859", 0.48);
      const bSp = spriteCache["dog_bone"];
      ctx.save();
      ctx.translate(0, -baseSize - 26 + Math.sin(time * 14) * 5);
      ctx.rotate(time * 7.5);
      if (bSp && bSp.ready && bSp.img) ctx.drawImage(bSp.img, -20, -20, 40, 40);
      ctx.restore();
    }
    // 🥏 被飛盤路過激勵的興奮小兵（頭頂冒金光 !）
    if ((t.frisbeeHypeTimer || 0) > 0) {
      ctx.save();
      ctx.fillStyle = "#ffe66d";
      ctx.font = "900 16px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("❗⚡", 0, badgeY - 22 + Math.sin(time * 16) * 3);
      ctx.restore();
    }
    if (state.gameMode === "B" && isSoldier && t.heroId === "soldier_shield" && (state.shieldWallOn || (state.shieldWallTimer || 0) > 0)) {
      ctx.save();
      ctx.strokeStyle = "rgba(142, 255, 202, 0.88)";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, -18, 28, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (state.gameMode === "B" && isSoldier && t.heroId === "soldier_spear" && (state.chargeOrderTimer || 0) > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 138, 62, 0.90)";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, -18, 25, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (stPill) {
      const pw = Math.max(66, stPill.txt.length * 10 + 14);
      ctx.fillStyle = stPill.bg;
      roundRect(ctx, -pw / 2, badgeY - 36, pw, 19, 9.5); ctx.fill();
      ctx.strokeStyle = stPill.bd; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = stPill.fg; ctx.font = "900 10.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(stPill.txt, 0, badgeY - 26.5);
    }

    if (state.gameMode === "B" && (state.allyMoraleIndTimer || 0) > 0 && state.allyMoraleDir) {
      const upM = state.allyMoraleDir > 0;
      const mBob = Math.sin(time * 9) * 2.2;
      const mxIco = isSoldier ? 25 : 32;
      const myIco = badgeY - 12 + mBob;
      ctx.save();
      ctx.fillStyle = upM ? "rgba(18, 128, 72, 0.92)" : "rgba(168, 32, 42, 0.92)";
      ctx.beginPath(); ctx.arc(mxIco, myIco, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = upM ? "#9effc8" : "#ffb0b8"; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = upM ? "#eafff2" : "#ffe6e8";
      ctx.font = "900 10px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(upM ? "▲" : "▼", mxIco, myIco + 0.5);
      ctx.restore();
    }

    if (state.gameMode === "B" && !isSoldier && !t.isSidelineMonarch && (t.gankedTimer || 0) > 0) {
      const gPulse = 0.5 + 0.5 * Math.sin(time * 12);
      const gy = badgeY - 58 - gPulse * 4;
      const gw = 104, gh = 26;
      ctx.save();
      ctx.fillStyle = gPulse > 0.5 ? "rgba(208, 22, 38, 0.97)" : "rgba(156, 16, 28, 0.96)";
      roundRect(ctx, -gw / 2, gy, gw, gh, 10); ctx.fill();
      ctx.strokeStyle = "#ffe666"; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.fillStyle = "#ffe666";
      ctx.beginPath(); ctx.moveTo(-6, gy + gh); ctx.lineTo(6, gy + gh); ctx.lineTo(0, gy + gh + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fffef2";
      ctx.font = "900 13.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("⚠️ 被圍毆!", 0, gy + gh / 2 + 0.5);
      ctx.restore();
    }

    if (!isSoldier) {
      const ultLockedA = (state.gameMode === "A" && (t.level || 1) < ((ECON && ECON.maxLevel) || 5));
      const ragePct = Math.min(ultLockedA ? 0.95 : 1, Math.max(0, (t.rage || 0) / 100));
      ctx.fillStyle = "rgba(18, 22, 18, 0.85)";
      ctx.fillRect(-22, badgeY + 9, 44, 4.5);
      ctx.fillStyle = ultLockedA ? "#5f8399" : (ragePct >= 1 ? "#ff7a3b" : "#4cc3ff");
      ctx.fillRect(-22, badgeY + 9, 44 * ragePct, 4.5);

      if (!ultLockedA && ragePct >= 1 && state.autoUltMode === "off") {
        const bounce = Math.sin(time * 8) * 3.5;
        ctx.font = "16px sans-serif";
        ctx.fillText("🔥", 0, badgeY - 23 + bounce);
      }
    }
    ctx.restore();
  }

  function drawEnemy(ctx, e, state, time) {
    const def = getEnemyDef(e.type);
    if (!def) return;
    const isRival = !!e.isRival;
    const hasTreasure = !!(e.heldEquipId && getEquipDef(e.heldEquipId));
    if (def.sprite && !spriteCache[def.sprite]) loadSprite(def.sprite, false, 1);
    let eSpKey = def.sprite;
    if ((def.boss || e.type === "rival_lubu" || e.type === "rival_demon_guanyu") && (e.enraged || hasTreasure)) {
      const emKey = def.sprite + "_max";
      if (!spriteCache[emKey]) loadSprite(emKey, false, 1);
      if (spriteCache[emKey] && spriteCache[emKey].ready) eSpKey = emKey;
    }
    const sp = (spriteCache[eSpKey] && spriteCache[eSpKey].ready) ? spriteCache[eSpKey] : spriteCache[def.sprite];
    const modeAMulE = (state.gameMode === "A") ? 1.22 : 1.12;
    const baseSize = (isRival ? 116 : (def.boss ? 152 : 85)) * modeAMulE * (def.scale || 1) * (hasTreasure ? 1.14 : 1.0);
    const hitSquash = e.hitFlash > 0 ? 0.13 : 0;

    // 13 種生物專屬 2.5D 動態姿勢（飛翔、疾奔、扭行、重踏、撞盾搏鬥！）
    let hoverY = 0, swayX = 0, tilt = 0, stretchX = 1, stretchY = 1;
    if (def.flying) {
      hoverY = 14 + Math.sin(time * 7.2 + e.id) * 8;
      tilt = Math.sin(time * 4.5 + e.id) * 0.08;
      stretchY = 1 + Math.sin(time * 12 + e.id) * 0.06;
    } else if (e.type === "snake") {
      swayX = Math.sin(time * 9 + e.id) * 4.5;
      hoverY = Math.abs(Math.sin(time * 6 + e.id)) * 2.5;
      tilt = Math.cos(time * 9 + e.id) * 0.09;
    } else if (e.attackingCamp || e.blockedById) {
      // 模式 B 攻城猛砸城牆或與前排肉搏！
      const clash = Math.sin(time * (e.attackingCamp ? 13 : 15) + e.id);
      hoverY = Math.max(0, clash) * (e.attackingCamp ? 7 : 5);
      tilt = clash * (e.attackingCamp ? 0.18 : 0.14) * (e.facing || 1);
    } else if (e.speed >= 105) {
      // 狼、黑貓疾奔前傾
      hoverY = Math.abs(Math.sin(time * 11 + e.id)) * 8;
      tilt = 0.11 * (e.facing || 1);
      stretchX = 1.05; stretchY = 0.95;
    } else {
      // 一般踏步／重獸沉穩重踏
      const stepFreq = def.boss ? 5.2 : 7.8;
      hoverY = Math.abs(Math.sin(time * stepFreq + e.id)) * (def.boss ? 5 : 6.5);
      tilt = Math.sin(time * stepFreq + e.id) * (def.boss ? 0.05 : 0.08);
    }

    ctx.save();
    ctx.translate(e.x + swayX, e.y);
    if (e.stealth && !e.revealed) ctx.globalAlpha = 0.26;

    if (hasTreasure) {
      const eqT = getEquipDef(e.heldEquipId);
      const tCol = eqT.rarity === "legend" ? "#ffe066" : "#c77dff";
      const tp = 0.65 + 0.35 * Math.sin(time * 6.5 + e.id);
      drawGlow(ctx, 0, -baseSize * 0.42, baseSize * 0.78, tCol, 0.56 * tp);
      ctx.save();
      ctx.rotate(-time * 2.1);
      ctx.strokeStyle = tCol; ctx.lineWidth = 4.2; ctx.setLineDash([10, 6]);
      ctx.beginPath(); ctx.arc(0, 0, 62, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (def.boss || isRival) {
      if (isRival) drawGlow(ctx, 0, -28, 68, def.color || "#ff2a4b", 0.45);
      ctx.save();
      ctx.rotate(time * (e.enraged || isRival ? 2.4 : 1.1));
      ctx.strokeStyle = isRival ? (def.color || "#ff2a4b") : (e.enraged ? "rgba(255, 68, 88, 0.92)" : (e.type === "boss_dragon" ? "rgba(255, 92, 54, 0.85)" : "rgba(245, 130, 56, 0.80)"));
      ctx.lineWidth = (e.enraged || isRival) ? 4.2 : 3; ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, isRival ? 48 : 54, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    const shScale = Math.max(0.55, 1 - hoverY / 60);
    ctx.fillStyle = "rgba(12, 16, 14, 0.34)";
    ctx.beginPath(); ctx.ellipse(0, 4, baseSize * 0.28 * shScale, baseSize * 0.11 * shScale, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(0, -hoverY);
    ctx.rotate(tilt);
    ctx.scale((e.facing || 1) * (stretchX + hitSquash), stretchY - hitSquash);
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.naturalWidth || sp.img.width || 100, ih = sp.img.naturalHeight || sp.img.height || 100;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc, dh = ih * sc;
      ctx.drawImage(sp.img, -dw / 2, -dh + 10, dw, dh);
      if (e.hitFlash > 0) {
        // 🔋 v10.6.10 零濾鏡受擊閃白（省去每隻怪的離屏濾鏡通道，怪海團戰不卡頓不發燙！）
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = 0.48;
        ctx.drawImage(sp.img, -dw / 2, -dh + 10, dw, dh);
        ctx.restore();
      }
    } else {
      drawFallbackEnemy(ctx, def.sprite, 0, 0, baseSize * 0.72);
    }
    ctx.restore();

    if (hasTreasure) {
      const eqT = getEquipDef(e.heldEquipId);
      const tLabel = `🌟持寶·${eqT.icon}${eqT.name}`;
      const tw = Math.max(108, tLabel.length * 10 + 14);
      const ty = -baseSize - hoverY - 24;
      const tg = ctx.createLinearGradient(-tw / 2, ty - 10, tw / 2, ty + 10);
      tg.addColorStop(0, eqT.rarity === "legend" ? "#9c5b06" : "#56188c");
      tg.addColorStop(0.5, eqT.rarity === "legend" ? "#f5b82e" : "#9d4edd");
      tg.addColorStop(1, eqT.rarity === "legend" ? "#9c5b06" : "#56188c");
      ctx.fillStyle = tg;
      roundRect(ctx, -tw / 2, ty - 10, tw, 20, 10); ctx.fill();
      ctx.strokeStyle = "#fff8d6"; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = "#ffffff"; ctx.font = "900 10.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(tLabel, 0, ty);
      // 繞身旋轉的神兵實物模型（assets/items/*.png）
      const ox = Math.cos(time * 3.2 + e.id) * 54;
      const oy = -baseSize * 0.45 + Math.sin(time * 3.2 + e.id) * 18;
      drawGlow(ctx, ox, oy, 26, "#ffe066", 0.78);
      if (eqT.img && !spriteCache[eqT.img]) loadSprite(eqT.img, false, 2);
      const eqSp = eqT.img ? spriteCache[eqT.img] : null;
      if (eqSp && eqSp.ready && eqSp.img) {
        ctx.drawImage(eqSp.img, ox - 20, oy - 20, 40, 40);
      } else {
        ctx.font = "18px sans-serif";
        ctx.fillText(eqT.icon, ox, oy);
      }
    }
    if (isRival) {
      const rw = 82;
      const ry = -baseSize - hoverY - 12;
      ctx.fillStyle = "rgba(148, 16, 26, 0.92)";
      roundRect(ctx, -rw / 2, ry - 9, rw, 18, 9); ctx.fill();
      ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.fillStyle = "#fff6dc"; ctx.font = "900 10px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`⚔️${def.name.replace(/^[^・]+・/, "")}`, 0, ry);
    } else if (def.boss) {
      ctx.font = "20px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(e.enraged ? "🔥" : "👑", 0, -baseSize - hoverY + 12);
    }

    if (e.shield > 0) {
      const sr = baseSize * 0.48;
      const sg = ctx.createRadialGradient(-sr * 0.25, -baseSize * 0.5 - hoverY, 4, 0, -baseSize * 0.42 - hoverY, sr);
      sg.addColorStop(0, "rgba(255, 255, 255, 0.36)");
      sg.addColorStop(0.7, "rgba(115, 215, 255, 0.22)");
      sg.addColorStop(1, "rgba(170, 120, 255, 0.65)");
      ctx.fillStyle = sg; ctx.strokeStyle = "rgba(170, 238, 255, 0.9)"; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, -baseSize * 0.42 - hoverY, sr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    ctx.globalAlpha = 1;
    const barW = (def.boss || isRival) ? 92 : 48, barH = (def.boss || isRival) ? 8 : 5.5, barY = -baseSize - hoverY + 6;
    ctx.fillStyle = "rgba(18, 22, 18, 0.85)";
    roundRect(ctx, -barW / 2 - 1, barY - 1, barW + 2, barH + 2, 4); ctx.fill();
    ctx.fillStyle = isRival ? "#ff3b5c" : (def.boss ? "#e63946" : "#44c767");
    roundRect(ctx, -barW / 2, barY, barW * Math.max(0, e.hp / e.maxHp), barH, 3); ctx.fill();

    if (e.maxShield > 0 && e.shield > 0) {
      ctx.fillStyle = "#5ad4ff";
      roundRect(ctx, -barW / 2, barY - 5, barW * Math.max(0, e.shield / e.maxShield), 4, 2); ctx.fill();
    }

    let iconStr = "";
    if (e.stunTimer > 0) iconStr += "💫";
    if (e.burnTimer > 0) iconStr += "🔥";
    if (e.curseTimer > 0) iconStr += "🌑";
    if (e.shockTimer > 0) iconStr += "⚡";
    if (e.armorBrokenTimer > 0) iconStr += "🛡️⬇";
    if (e.onSlip) iconStr += "❄️";
    if (e.antiHealTimer > 0) iconStr += "💔";
    if (e.stealth && e.revealed) iconStr += "👁️";
    if ((e.panicTimer || 0) > 0) iconStr = "😱慌亂!";
    if (e.spawnInvuln > 0) iconStr = "🛡️出陣";
    if (iconStr) {
      ctx.font = "900 11.5px sans-serif"; ctx.textAlign = "center";
      ctx.fillStyle = (e.panicTimer || 0) > 0 ? "#ffe680" : "#ffffff";
      ctx.fillText(iconStr, 0, barY - 9);
    }

    if (state.gameMode === "B") {
      if ((state.allyMoraleIndTimer || 0) > 0 && state.allyMoraleDir) {
        const enemyUp = state.allyMoraleDir < 0;
        const mBob = Math.sin(time * 9 + 1.2) * 2.2;
        const exIco = barW / 2 + 12;
        const eyIco = barY + 2 + mBob;
        ctx.save();
        ctx.fillStyle = enemyUp ? "rgba(196, 36, 48, 0.94)" : "rgba(72, 82, 92, 0.90)";
        ctx.beginPath(); ctx.arc(exIco, eyIco, 8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = enemyUp ? "#ffbe6b" : "#b8c4d0"; ctx.lineWidth = 1.2; ctx.stroke();
        ctx.fillStyle = enemyUp ? "#fff4cc" : "#dbe4ed";
        ctx.font = "900 9.5px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(enemyUp ? "▲" : "▼", exIco, eyIco + 0.5);
        ctx.restore();
      }
      if ((state.enemyMoraleTier || 2) >= 3 && !def.boss && !e.isRival) {
        ctx.fillStyle = "#ffdf78";
        ctx.font = "900 9.5px sans-serif"; ctx.textAlign = "left";
        ctx.fillText(`★${state.enemyMoraleTier}`, -barW / 2 - 20, barY + 5);
      }
      if ((e.beingGankedTimer || 0) > 0 && (isRival || def.boss)) {
        const gY = barY - 34;
        ctx.save();
        ctx.fillStyle = "rgba(196, 118, 12, 0.94)";
        roundRect(ctx, -46, gY, 92, 20, 9); ctx.fill();
        ctx.strokeStyle = "#fff199"; ctx.lineWidth = 1.8; ctx.stroke();
        ctx.fillStyle = "#fffef2"; ctx.font = "900 11px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("⚔️ 合擊圍毆!", 0, gY + 10);
        ctx.restore();
      }
      if ((e.musouWindup || 0) > 0) {
        const wp = 0.5 + 0.5 * Math.sin(time * 14);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 58, 78, ${0.75 + wp * 0.25})`;
        ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.arc(0, -18, 44 + wp * 10, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = "rgba(186, 16, 34, 0.96)";
        roundRect(ctx, -64, barY - 58, 128, 24, 10); ctx.fill();
        ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 2.2; ctx.stroke();
        ctx.fillStyle = "#fffef0"; ctx.font = "900 12px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(`🔥 無雙蓄力 ${e.musouWindup.toFixed(1)}s`, 0, barY - 46);
        ctx.restore();
      }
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
      } else if (fx.kind === "detectPulse") {
        // 👁️ 軍師「破妄脈衝」反隱雷達波！
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * 0.85;
        const r = (fx.radius || 260) * (0.18 + p * 0.85);
        ctx.strokeStyle = "#70e8ff"; ctx.lineWidth = 4.5 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffe680"; ctx.lineWidth = 2.0 * alpha;
        ctx.setLineDash([10, 8]);
        ctx.beginPath(); ctx.arc(0, 0, r * 0.86, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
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
      } else if (fx.kind === "weakPoint") {
        // 🎯 弱點打擊：金色瞄準準星鎖定爆閃！
        drawGlow(ctx, fx.x, fx.y, 44, "#ffe066", alpha * 0.75);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = 24 * (1.25 - p * 0.45);
        ctx.strokeStyle = "#ffe66d"; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.4;
        for (let k = 0; k < 4; k++) {
          const ang = k * Math.PI / 2;
          ctx.beginPath();
          ctx.moveTo(Math.cos(ang) * (r * 0.45), Math.sin(ang) * (r * 0.45));
          ctx.lineTo(Math.cos(ang) * (r * 1.45), Math.sin(ang) * (r * 1.45));
          ctx.stroke();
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
      } else if (fx.kind === "shieldBash") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 0.9, "#ffd859", alpha * 0.42);
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.rotate(fx.angle || 0);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = fx.radius * (0.45 + p * 0.6);
        ctx.strokeStyle = "#ffe078"; ctx.lineWidth = 10 * alpha; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(0, 0, r, -0.85, 0.85); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r + 3, -0.65, 0.65); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "waterVortex") {
        // 關羽 Lv.6B 水淹七軍：激流漩渦擊退！
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.0, "#38d9c0", alpha * 0.55);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = fx.radius * (0.35 + p * 0.72);
        ctx.strokeStyle = "#70f5e8"; ctx.lineWidth = 6 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, p * 4, p * 4 + Math.PI * 1.45); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.65, -p * 5, -p * 5 + Math.PI * 1.3); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "bladeWave") {
        // 關羽 Lv.6A 青龍真焰波：貫穿翡翠刀浪！
        const dist = (fx.dist || 210) * p;
        const wx = fx.x + Math.cos(fx.angle) * dist;
        const wy = fx.y + Math.sin(fx.angle) * dist;
        drawGlow(ctx, wx, wy, 56, "#2ef598", alpha * 0.65);
        ctx.save(); ctx.translate(wx, wy); ctx.rotate(fx.angle);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        ctx.strokeStyle = "#4dffb0"; ctx.lineWidth = 10 * alpha; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(-18, 0, 44, -0.95, 0.95); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath(); ctx.arc(-14, 0, 44, -0.78, 0.78); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "starfall") {
        // 諸葛亮 Lv.9A 星落天劫：星隕天雷光柱！
        drawGlow(ctx, fx.x, fx.y, 70 * (0.6 + p * 0.6), "#6ee4ff", alpha * 0.75);
        ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const w = 18 * (1 - p * 0.5);
        const sg = ctx.createLinearGradient(fx.x, fx.y - 260, fx.x, fx.y + 10);
        sg.addColorStop(0, "rgba(110, 228, 255, 0)");
        sg.addColorStop(0.55, "#5cd4ff");
        sg.addColorStop(1, "#ffffff");
        ctx.fillStyle = sg;
        ctx.fillRect(fx.x - w / 2, fx.y - 260, w, 270);
        ctx.strokeStyle = "#ffe58a"; ctx.lineWidth = 4 * alpha;
        ctx.beginPath(); ctx.ellipse(fx.x, fx.y, 52 * (0.3 + p * 0.8), 32 * (0.3 + p * 0.8), 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "scatterWave") {
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * 0.85;
        const r = fx.radius * (0.25 + p * 0.85);
        ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 6 * alpha;
        ctx.setLineDash([14, 10]);
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      } else if (fx.kind === "ultTotem") {
        // 🐉🔥☯️👹 v7.0 無雙大招水墨圖騰（青龍・八卦・赤壁炎鳳・虎牢修羅影）！
        const tSp = spriteCache[fx.sprite];
        const pop = Math.min(1, p / 0.18);
        const fadeOut = p > 0.70 ? Math.max(0, 1 - (p - 0.70) / 0.30) : 1;
        const sc = (0.68 + 0.44 * Math.sin(pop * Math.PI * 0.5)) * (fx.scale || 1.0);
        const sz = (fx.size || 248) * sc;
        const cy = fx.y - p * (fx.rise || 38);
        // 背後微暗墨暈襯底＋彩色柔光，讓精緻水墨青龍／炎鳳／八卦／修羅影清楚躍出地面！
        ctx.save();
        const darkG = ctx.createRadialGradient(fx.x, cy, 8, fx.x, cy, sz * 0.56);
        darkG.addColorStop(0, `rgba(12, 16, 14, ${0.42 * fadeOut})`);
        darkG.addColorStop(1, "rgba(12, 16, 14, 0)");
        ctx.fillStyle = darkG;
        ctx.beginPath(); ctx.arc(fx.x, cy, sz * 0.56, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        drawGlow(ctx, fx.x, cy, sz * 0.56, fx.color || "#ffe066", fadeOut * 0.62);
        if (tSp && tSp.ready && tSp.img) {
          ctx.save();
          ctx.translate(fx.x, cy);
          if (fx.spin) ctx.rotate(p * 2.4);
          ctx.globalAlpha = fadeOut * 0.92;
          const iw = tSp.img.width || 1, ih = tSp.img.height || 1;
          const k = sz / Math.max(iw, ih);
          ctx.drawImage(tSp.img, -(iw * k) / 2, -(ih * k) / 2, iw * k, ih * k);
          ctx.restore();
        }
      } else if (fx.kind === "ultDashBurst") {
        // 武將衝陣無雙大爆炸震波！
        drawGlow(ctx, fx.x, fx.y, fx.radius * (0.9 + p * 0.5), fx.color || "#ffe066", alpha * 0.72);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = fx.radius * (0.28 + p * 0.92);
        ctx.strokeStyle = fx.color || "#ffe066"; ctx.lineWidth = 14 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "arrowRain") {
        // 🏹 v7.9 弓兵齊射：三波蒼藍覆蓋箭雨落點光圈＋密集斜刺箭光！
        const p = 1 - alpha;
        const rad = fx.radius || 150;
        drawGlow(ctx, fx.x, fx.y, rad * 0.95, "#66e0ff", alpha * 0.42);
        ctx.save();
        ctx.strokeStyle = `rgba(140, 238, 255, ${alpha * 0.85})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(fx.x, fx.y, rad * (0.72 + p * 0.28), rad * 0.56 * (0.72 + p * 0.28), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalCompositeOperation = "lighter";
        for (let k = 0; k < 14; k++) {
          const ang = (k / 14) * Math.PI * 2 + 0.35;
          const dist = ((k * 37) % 85) / 100 * rad;
          const ax = fx.x + Math.cos(ang) * dist;
          const ay = fx.y + Math.sin(ang) * dist * 0.6;
          const drop = Math.max(0, 1 - p * 1.45) * 140;
          ctx.strokeStyle = k % 2 === 0 ? "#ffffff" : "#7ce8ff";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(ax - 14, ay - drop - 34);
          ctx.lineTo(ax, ay - drop);
          ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === "lubuFear") {
        const p = 1 - alpha;
        const rad = (fx.radius || 240) * (0.35 + p * 0.65);
        drawGlow(ctx, fx.x, fx.y, rad * 0.85, "#d62848", alpha * 0.35);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 72, 108, ${alpha * 0.9})`;
        ctx.lineWidth = 4.5 * alpha + 1.2;
        ctx.beginPath(); ctx.arc(fx.x, fx.y, rad, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = `rgba(255, 224, 120, ${alpha * 0.65})`;
        ctx.lineWidth = 2.0;
        ctx.setLineDash([12, 8]);
        ctx.beginPath(); ctx.arc(fx.x, fx.y, rad * 0.82, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "fireNova") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.15, "#ff5518", alpha * 0.72);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = fx.radius * (0.3 + p * 0.85);
        ctx.strokeStyle = "#ff6b22"; ctx.lineWidth = 10 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffe57a"; ctx.lineWidth = 4 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "shadowBurst") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.1, "#9c4dff", alpha * 0.70);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = fx.radius * (0.28 + p * 0.85);
        ctx.strokeStyle = "#b878ff"; ctx.lineWidth = 9 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.5 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.6, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "frostNova") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.1, "#66e2ff", alpha * 0.65);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = fx.radius * (0.32 + p * 0.8);
        ctx.strokeStyle = "#8ceeff"; ctx.lineWidth = 7 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3 + p * 0.6;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * r, Math.sin(ang) * r); ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === "healWave") {
        drawGlow(ctx, fx.x, fx.y, fx.radius * 0.65, fx.color || "#5ef0a8", alpha * 0.45);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * 0.9;
        const r = fx.radius * (0.25 + p * 0.82);
        ctx.strokeStyle = fx.color || "#6df5b4"; ctx.lineWidth = 5 * alpha;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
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
      } else if (fx.kind === "chickenScream") {
        // 🐔 鎮魂尖叫雞：彈出尖叫雞＋三圈金色鋸齒魔音環！
        const cSp = spriteCache["dog_chicken"];
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = Math.min(1, alpha * 1.4);
        const pop = 0.8 + 0.35 * Math.sin(p * Math.PI);
        if (cSp && cSp.ready && cSp.img) {
          ctx.drawImage(cSp.img, -28 * pop, -56 * pop, 56 * pop, 56 * pop);
        }
        ctx.globalCompositeOperation = "lighter";
        for (let k = 0; k < 3; k++) {
          const rp = Math.max(0, Math.min(1, p * 1.4 - k * 0.22));
          if (rp <= 0) continue;
          const r = (fx.radius || 160) * rp;
          ctx.strokeStyle = k % 2 === 0 ? "#ffe466" : "#ff9e3d";
          ctx.lineWidth = (5 - k) * (1 - rp);
          ctx.beginPath(); ctx.arc(0, -20, r, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === "coneReflect") {
        // 🛸 恥辱伊莉莎白圈：青白反震電環！
        drawGlow(ctx, fx.x, fx.y, 70, "#70f5e8", alpha * 0.72);
        ctx.save(); ctx.translate(fx.x, fx.y);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        const r = 24 + p * 82;
        ctx.strokeStyle = "#8effea"; ctx.lineWidth = 7 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 3 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "wagyuAroma") {
        // 🥩 頂級和牛凍乾：飄升和牛與暖金香味愛心！
        const wSp = spriteCache["dog_wagyu"];
        drawGlow(ctx, fx.x, fx.y - p * 35, 64, "#ffd166", alpha * 0.55);
        ctx.save(); ctx.translate(fx.x, fx.y - p * 42);
        ctx.globalAlpha = alpha;
        if (wSp && wSp.ready && wSp.img) ctx.drawImage(wSp.img, -24, -24, 48, 48);
        ctx.font = "16px sans-serif"; ctx.textAlign = "center";
        ctx.fillText("✨💕✨", 0, -28 - p * 14);
        ctx.restore();
      } else if (fx.kind === "demonCrescent") {
        // 🩸 魔關羽：黑火暗紅血月偃月刀斬！
        drawGlow(ctx, fx.x, fx.y, fx.radius * 1.35, "#ff1a40", alpha * 0.65);
        ctx.save(); ctx.translate(fx.x, fx.y); ctx.rotate(fx.angle);
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.58 + p * 0.56);
        const thick = 26 * (0.45 + 0.55 * alpha);
        ctx.fillStyle = "rgba(18, 6, 14, 0.72)";
        ctx.beginPath();
        ctx.arc(0, 0, r + 6, -1.20, 1.20, false);
        ctx.arc(-thick * 1.15, 0, r * 0.94, 1.08, -1.08, true);
        ctx.closePath(); ctx.fill();
        ctx.globalCompositeOperation = "lighter";
        const dg = ctx.createRadialGradient(-thick * 0.5, 0, r * 0.60, 0, 0, r + 8);
        dg.addColorStop(0, "rgba(180, 14, 48, 0.0)");
        dg.addColorStop(0.55, "rgba(255, 36, 68, 0.85)");
        dg.addColorStop(0.88, "#ff99a8");
        dg.addColorStop(1, "#ffffff");
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.arc(0, 0, r, -1.16, 1.16, false);
        ctx.arc(-thick, 0, r * 0.96, 1.05, -1.05, true);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (fx.kind === "demonWave") {
        // 🩸 血月魔龍黑焰貫穿刀浪！
        const dist = (fx.dist || 235) * p;
        const wx = fx.x + Math.cos(fx.angle) * dist;
        const wy = fx.y + Math.sin(fx.angle) * dist;
        drawGlow(ctx, wx, wy, 64, "#ff1e42", alpha * 0.72);
        ctx.save(); ctx.translate(wx, wy); ctx.rotate(fx.angle);
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = "#1a0812"; ctx.lineWidth = 18 * alpha; ctx.lineCap = "round";
        ctx.beginPath(); ctx.arc(-20, 0, 48, -1.02, 1.02); ctx.stroke();
        ctx.globalCompositeOperation = "lighter";
        ctx.strokeStyle = "#ff2e4d"; ctx.lineWidth = 10 * alpha;
        ctx.beginPath(); ctx.arc(-18, 0, 48, -0.95, 0.95); ctx.stroke();
        ctx.strokeStyle = "#ffe6a8"; ctx.lineWidth = 3.5 * alpha;
        ctx.beginPath(); ctx.arc(-14, 0, 48, -0.78, 0.78); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "bossClearWave") {
        // 💥 第 7 階段壓軸魔王清場號角金紅衝擊波！
        drawGlow(ctx, 400, 560, 260 + p * 260, "#ffaa33", alpha * 0.65);
        ctx.save(); ctx.translate(400, 560);
        ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha;
        ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 14 * alpha;
        ctx.beginPath(); ctx.arc(0, 0, 60 + p * 380, 0, Math.PI * 2); ctx.stroke();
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
      if (p.isFrisbee) {
        const fSp = spriteCache["dog_frisbee"];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((state.time || 0) * 18 + (p.x * 0.05));
        drawGlow(ctx, 0, 0, 26, "#66f0ff", 0.55);
        if (fSp && fSp.ready && fSp.img) {
          ctx.drawImage(fSp.img, -20, -20, 40, 40);
        } else {
          ctx.fillStyle = "#4dffcc"; ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 3;
          ctx.beginPath(); ctx.ellipse(0, 0, 14, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      } else {
        ctx.globalAlpha = 1; ctx.fillStyle = "#fff9e6"; ctx.strokeStyle = p.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size || 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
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

  // 🎭 v7.3 A / B 模式突發搞笑事件實體水墨道具演出（外送狗仔滿場亂跑＋螢幕空間清晰頭頂氣泡！）
  function getDeliveryPos(fe, state, time) {
    const p = Math.max(0, Math.min(1, 1 - fe.life / fe.maxLife));
    const tgt = fe.targetHeroId ? state.towers.find(t => t.id === fe.targetHeroId) : null;
    const gx = tgt ? tgt.x : (fe.x || 400);
    const gy = tgt ? tgt.y : (fe.y || 640);
    // 0~0.38: 從左側飆車衝到目標武將面前；0.38~0.58: 停在旁邊交餐；0.58~1.0: 飆往右邊離場！
    if (p < 0.38) {
      const k = p / 0.38;
      const ease = 1 - Math.pow(1 - k, 2);
      return { x: -70 + (gx - 42 + 70) * ease, y: gy + Math.sin(k * Math.PI) * 32, dir: 1, delivering: false };
    } else if (p < 0.58) {
      return { x: gx - 42, y: gy + 6, dir: 1, delivering: true };
    } else {
      const k = (p - 0.58) / 0.42;
      const ease = k * k;
      return { x: (gx - 42) + (MAP_W + 90 - (gx - 42)) * ease, y: gy + 6 - Math.sin(k * Math.PI) * 38, dir: 1, delivering: false };
    }
  }

  function drawFunnyEventWorld(ctx, fe, state, time) {
    ctx.save();
    if (fe.id === "delivery") {
      const pos = getDeliveryPos(fe, state, time);
      const bounce = pos.delivering ? Math.sin(time * 10) * 1.5 : Math.sin(time * 32) * 4;
      fe.curX = pos.x; fe.curY = pos.y;
      ctx.fillStyle = "rgba(18, 22, 18, 0.36)";
      ctx.beginPath(); ctx.ellipse(pos.x, pos.y + 30, 46, 14, 0, 0, Math.PI * 2); ctx.fill();
      const dSp = spriteCache["event_delivery"];
      ctx.save();
      ctx.translate(pos.x, pos.y + bounce);
      if (pos.dir < 0) ctx.scale(-1, 1);
      if (dSp && dSp.ready && dSp.img) ctx.drawImage(dSp.img, -64, -72, 128, 128);
      else { ctx.font = "48px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.scale(-1, 1); ctx.fillText("🛵", 0, 0); }
      ctx.restore();
    } else if (fe.id === "blow_dryer") {
      // 💨 v8.5 吹風機直接架在每位受害武將正旁邊貼臉狂吹（完全不在畫面側邊出現多餘狀態框！）
      const drSp = spriteCache["event_dryer"];
      const tIds = fe.targetIds || [];
      for (const tid of tIds) {
        const tg = state.towers.find(u => u.id === tid && !(u.respawnTimer > 0));
        if (!tg) continue;
        // 靠左的武將從右側吹、靠右或中間的從左側吹，避免出畫面邊緣
        const fromLeft = tg.x >= 210;
        const dir = fromLeft ? 1 : -1;
        const vibX = Math.sin(time * 46 + tg.id) * 2.8;
        const vibY = Math.cos(time * 38 + tg.id) * 2.0;
        const dx = tg.x - dir * 82 + vibX;
        const dy = tg.y - 46 + vibY;

        ctx.save();
        ctx.translate(dx, dy);
        if (!fromLeft) ctx.scale(-1, 1);
        if (drSp && drSp.ready && drSp.img) {
          ctx.drawImage(drSp.img, -44, -44, 88, 88);
        } else {
          ctx.font = "38px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText("💨", 0, 0);
        }
        ctx.restore();

        // 貼臉熱風氣流線（從吹嘴直接噴到武將臉上＋吹飛炸毛絨球！）
        const nozX = dx + dir * 32;
        const nozY = dy - 2;
        ctx.save();
        ctx.lineCap = "round";
        for (let k = -2; k <= 2; k++) {
          const prog = ((time * 3.4 + (k + 2) * 0.21 + tg.id * 0.13) % 1);
          const p0 = Math.max(0, prog - 0.34);
          const spanX = (tg.x + dir * 34) - nozX;
          const x1 = nozX + spanX * p0;
          const x2 = nozX + spanX * prog;
          const y1 = nozY + k * 7 + Math.sin(prog * 7 + k) * 4;
          const y2 = nozY + k * 12 + Math.sin(prog * 7 + k + 1.2) * 5;
          ctx.strokeStyle = k % 2 === 0 ? `rgba(255, 240, 185, ${0.90 * (1 - prog * 0.4)})` : `rgba(255, 196, 130, ${0.78 * (1 - prog * 0.4)})`;
          ctx.lineWidth = k === 0 ? 3.2 : 2.2;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        // 武將另一側被吹散的毛球與旋轉氣旋
        for (let m = 0; m < 3; m++) {
          const mp = ((time * 2.5 + m * 0.33) % 1);
          const fx = tg.x + dir * (12 + mp * 48);
          const fy = tg.y - 54 + (m - 1) * 16 - mp * 12;
          ctx.fillStyle = `rgba(255, 245, 224, ${0.75 * (1 - mp)})`;
          ctx.beginPath(); ctx.arc(fx, fy, 4.5 + mp * 3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
    } else if (fe.id === "giant_bone") {
      const bx = fe.x || 400, by = fe.y || 665;
      fe.curX = bx; fe.curY = by;
      const bob = Math.sin(time * 8) * 4;
      drawGlow(ctx, bx, by, 62, "#ffe680", 0.58);
      const bSp = spriteCache["event_bone"];
      if (bSp && bSp.ready && bSp.img) ctx.drawImage(bSp.img, bx - 48, by - 48 + bob, 96, 96);
      else { ctx.font = "42px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("🦴", bx, by + bob); }
      ctx.font = "18px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("💕", bx + Math.sin(time * 5) * 26, by - 46 - ((time * 24) % 18));
    } else if (fe.id === "sudden_rain") {
      ctx.strokeStyle = "rgba(150, 215, 255, 0.55)";
      ctx.lineWidth = 1.9;
      for (let i = 0; i < 42; i++) {
        const rx = ((i * 89 + time * 140) % (MAP_W + 60)) - 30;
        const ry = ((i * 137 + time * 720) % MAP_H);
        ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 12, ry + 34); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawFunnyEventScreen(ctx, fe, viewW, viewH, time) {
    if (fe.id === "empty_fort") {
      ctx.save();
      const blink = Math.sin(time * 12) > 0;
      const cSp = spriteCache["event_camera"];
      if (cSp && cSp.ready && cSp.img) ctx.drawImage(cSp.img, viewW - 72, 92, 56, 56);
      ctx.fillStyle = "rgba(18, 22, 18, 0.88)";
      roundRect(ctx, viewW - 156, 58, 144, 26, 13); ctx.fill();
      ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = blink ? "#ffe066" : "#b88a1e";
      ctx.beginPath(); ctx.arc(viewW - 142, 71, 5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff"; ctx.font = "900 11.5px sans-serif";
      ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText("🏯 孔明暗中窺陣", viewW - 131, 71);
      ctx.restore();
    }
  }

  // 💬 螢幕空間實景對話氣泡渲染器（清晰 13px 大字・自動換行・絕不裁出畫面邊界！）
  function drawComicBubble(ctx, ax, ay, line1, line2, style, align, viewW, minTopY) {
    ctx.save();
    ctx.font = "900 11.5px sans-serif";
    const maxW = Math.min(168, viewW - 44);
    const padX = 7, padY = 5;
    const innerMax = maxW - padX * 2;
    const wrapLine = (txt) => {
      const out = [];
      let cur = "";
      for (const ch of String(txt || "")) {
        if (ctx.measureText(cur + ch).width > innerMax && cur) { out.push(cur); cur = ch; }
        else cur += ch;
      }
      if (cur) out.push(cur);
      return out;
    };
    const l1 = wrapLine(line1);
    ctx.font = "800 11.5px sans-serif";
    const l2 = line2 ? wrapLine(line2) : [];

    let bw = 80;
    ctx.font = "900 13px sans-serif";
    for (const s of l1) bw = Math.max(bw, ctx.measureText(s).width + padX * 2);
    ctx.font = "800 11.5px sans-serif";
    for (const s of l2) bw = Math.max(bw, ctx.measureText(s).width + padX * 2);
    bw = Math.min(maxW, Math.ceil(bw));

    const bh = padY * 2 + l1.length * 17 + (l2.length ? (4 + l2.length * 15) : 0);
    let bx, by;
    if (align === "leftOf") {
      bx = ax - bw - 14;
      by = ay - bh / 2;
    } else {
      bx = ax - bw / 2;
      by = ay - bh - 12;
    }
    bx = Math.max(8, Math.min(viewW - bw - 8, bx));
    by = Math.max(minTopY || 110, by);

    const isBad = style === "bad";
    const isEvent = style === "event";
    ctx.fillStyle = isBad ? "rgba(138, 22, 42, 0.94)" : (isEvent ? "rgba(42, 20, 68, 0.94)" : "rgba(18, 56, 40, 0.94)");
    ctx.strokeStyle = isBad ? "#ff9eb0" : (isEvent ? "#ffe066" : "#ffe47a");
    ctx.lineWidth = 2;
    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.fill();
    ctx.stroke();

    // 對話小尾巴指向說話者！
    ctx.fillStyle = isBad ? "rgba(138, 22, 42, 0.94)" : (isEvent ? "rgba(42, 20, 68, 0.94)" : "rgba(18, 56, 40, 0.94)");
    ctx.beginPath();
    if (align === "leftOf") {
      const ty = Math.max(by + 12, Math.min(by + bh - 12, ay));
      ctx.moveTo(bx + bw - 1, ty - 6);
      ctx.lineTo(bx + bw + 9, ty);
      ctx.lineTo(bx + bw - 1, ty + 6);
    } else {
      const tx = Math.max(bx + 14, Math.min(bx + bw - 14, ax));
      ctx.moveTo(tx - 6, by + bh - 1);
      ctx.lineTo(tx, by + bh + 8);
      ctx.lineTo(tx + 6, by + bh - 1);
    }
    ctx.closePath(); ctx.fill();

    ctx.textAlign = "left"; ctx.textBaseline = "top";
    let cy = by + padY;
    ctx.font = "900 13px sans-serif";
    ctx.fillStyle = "#fffdf2";
    for (const s of l1) { ctx.fillText(s, bx + padX, cy); cy += 17; }
    if (l2.length) {
      cy += 3;
      ctx.font = "800 11.5px sans-serif";
      ctx.fillStyle = isBad ? "#ffd4dc" : "#ffe680";
      for (const s of l2) { ctx.fillText(s, bx + padX, cy); cy += 15; }
    }
    ctx.restore();
  }

  function drawOnMapSpeechBubbles(ctx, state, cam, viewW, viewH, time) {
    const w2s = (wx, wy) => ({ x: wx * cam.scale + cam.x, y: wy * cam.scale + cam.y });

    // 1. 👑 君主督戰語錄：直接浮在右側帥座君主旁邊（往左展開，絕不遮中路！）
    const sideM = state.towers.find(t => !t.isSoldier && t.isSidelineMonarch && t.speechBubble && t.speechTimer > 0);
    if (sideM) {
      const hName = (HEROES[sideM.heroId] || HEROES.liubei).name;
      const mPt = w2s(sideM.x - 20, sideM.y - 48);
      // 📐 v9.6.4 嚴格釘在右側君主帥椅旁（y ≥ 210 且在底欄上方），徹底杜絕壓到士氣條、通知條或連斬！
      const safeY = Math.max(216, Math.min(viewH - 325, mPt.y));
      drawComicBubble(ctx, Math.min(viewW - 8, mPt.x + 12), safeY, `${hName}：${sideM.speechBubble}`, sideM.speechEffect || "", sideM.speechIsBad ? "bad" : "good", "leftOf", viewW, 198);
    }

    // 2. 🎭 突發搞笑事件（100% 三國史實＋狗梗，對話全浮在當事人頭上！）
    const fe = state.funnyEvent && state.funnyEvent.life > 0 ? state.funnyEvent : null;
    if (fe) {
      let wx = fe.curX || fe.x || 400;
      let wy = (fe.curY || fe.y || 620) - 68;
      if (fe.id === "delivery") {
        const pt = w2s(wx, wy - 12);
        const hNm = fe.targetHeroName || "將軍";
        const sub = fe.delivered ? `${hNm}停手開吃軍糧中…` : `木牛流馬急件送給【${hNm}】!`;
        drawComicBubble(ctx, pt.x, pt.y, `🛵「${hNm}的軍糧急件到啦！」`, sub, "event", "center", viewW, state.gameMode === "B" ? 196 : 112);
      } else if (fe.id === "blow_dryer") {
        /* v8.5 吹風機直接架在武將旁邊貼臉吹，不再於側邊顯示額外狀態框！ */
      } else if (fe.id === "giant_bone") {
        const pt = w2s(wx, wy + 12);
        drawComicBubble(ctx, pt.x, pt.y, "🦴 曹公「望骨止渴」！", "貪吃犬兵聞香分心發呆", "event", "center", viewW, state.gameMode === "B" ? 196 : 112);
      } else if (fe.id === "warm_wine") {
        const spk = state.towers.find(t => t.id === fe.targetHeroId) || state.towers[0];
        const pt = spk ? w2s(spk.x, spk.y - 78) : { x: viewW / 2, y: 120 };
        drawComicBubble(ctx, pt.x, pt.y, "🍷「且慢！溫酒還沒溫好！」", "喝完酒壯狗膽 暴擊+45%！", "event", "center", viewW, state.gameMode === "B" ? 196 : 112);
      } else if (fe.id === "jianggan") {
        const spk = state.towers.find(t => t.id === fe.targetHeroId) || state.towers.find(t => !t.isSoldier && !t.isSidelineMonarch);
        const pt = spk ? w2s(spk.x, spk.y - 78) : { x: viewW / 2, y: 120 };
        drawComicBubble(ctx, pt.x, pt.y, "📜 蔣幹誤偷「狗糧採購單」!", "敵軍看傻暈眩・我軍怒氣+22%", "event", "center", viewW, state.gameMode === "B" ? 196 : 112);
      } else if (fe.id === "sudden_rain") {
        const spk = state.towers.find(t => t.heroId === "zhouyu" || t.heroId === "zhuge") || state.towers[0];
        const pt = spk ? w2s(spk.x, spk.y - 76) : { x: viewW / 2, y: 120 };
        drawComicBubble(ctx, pt.x, pt.y, "🌧️「不是吧剛點完赤壁火！」", "諸葛：借風不保固下雨（雷傷+40%）", "event", "center", viewW, state.gameMode === "B" ? 196 : 112);
      } else if (fe.id === "empty_fort") {
        drawComicBubble(ctx, viewW - 92, 182, "🏯 孔明城樓彈琴開空城計！", "敵軍懷疑有埋伏停步 2.2s", "event", "center", viewW, state.gameMode === "B" ? 196 : 112);
      }
    }
  }

  // 🔥 v7.3 模式 B 無雙連斬 COMBO（右上角緊湊顯示，絕不跟左上提示或戰場氣泡重疊！）
  function drawComboHud(ctx, state, viewW, time) {
    const cnt = state.comboCount || 0;
    const pct = Math.max(0, Math.min(1, (state.comboTimer || 0) / 3.8));
    const pop = Math.max(0, (state.comboPop || 0)) * 0.16;
    const tierCol = cnt >= 150 ? "#ff4764" : (cnt >= 80 ? "#ff922b" : (cnt >= 30 ? "#ffe066" : "#8ceeff"));
    const tierTxt = cnt >= 150 ? "🔥萬夫莫敵 +15%攻" : (cnt >= 80 ? "⚡無雙狂潮 +10%攻" : (cnt >= 30 ? "⚔️連斬 +5%攻" : "⚔️連斬勢起"));

    ctx.save();
    const hasDuel = !!(state.duel && (state.duel.phase === "pending" || state.duel.phase === "active"));
    const hasTopAlert = !!(state._recCounterTactic || (state.bossTelegraphs && state.bossTelegraphs.length > 0));
    const x = viewW - 10, y = hasDuel ? 186 : (hasTopAlert ? 156 : 122);
    ctx.translate(x, y);
    ctx.scale(1 + pop, 1 + pop);
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";

    ctx.font = "900 18.5px sans-serif";
    ctx.lineWidth = 4.5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(18, 12, 8, 0.92)";
    ctx.strokeText(`${cnt} 連斬`, 0, 0);
    ctx.fillStyle = tierCol;
    ctx.fillText(`${cnt} 連斬`, 0, 0);

    ctx.font = "900 10px sans-serif";
    ctx.lineWidth = 3;
    ctx.strokeText(tierTxt, 0, 17);
    ctx.fillStyle = "#fff8dc";
    ctx.fillText(tierTxt, 0, 17);

    const bw = 82;
    ctx.fillStyle = "rgba(18, 22, 18, 0.72)";
    ctx.fillRect(-bw, 25, bw, 3.5);
    ctx.fillStyle = tierCol;
    ctx.fillRect(-bw * pct, 25, bw * pct, 3.5);
    ctx.restore();
  }

  return { preloadAll, preloadStageCore, ensureStageMap, ensureWaveEnemies, ensureSprites, getPortrait, clearAllArtCache, render };
})();
