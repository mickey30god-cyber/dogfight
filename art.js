/* =========================================================
   犬關羽：墨影塔防 v1.7 — 滿版 HD 2.5D 渲染引擎
   清晰雙線箭頭 / 六犬專屬招式動畫 / 輔助光環可視化 / 移動調度高亮
   ========================================================= */
window.TD_ART = (function () {
  const { MAP_W, MAP_H, HEROES, ENEMIES } = window.TD_DATA;

  const spriteCache = {};
  const thumbCache = {};
  let onSpriteLoadedCb = null;

  function processCutout(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return img;
    const maxDim = 360;
    const scale = Math.min(1, maxDim / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));

    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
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

    let minX = cw, minY = ch, maxX = 0, maxY = 0;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        if (px[(y * cw + x) * 4 + 3] > 20) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return c;

    const pad = 4;
    const rx = Math.max(0, minX - pad), ry = Math.max(0, minY - pad);
    const rw = Math.min(cw - rx, maxX - minX + 1 + pad * 2);
    const rh = Math.min(ch - ry, maxY - minY + 1 + pad * 2);
    const out = document.createElement("canvas");
    out.width = rw; out.height = rh;
    out.getContext("2d").drawImage(c, rx, ry, rw, rh, 0, 0, rw, rh);
    return out;
  }

  function loadSprite(key, isMap) {
    if (spriteCache[key]) return;
    spriteCache[key] = { img: null, ready: false, isMap: !!isMap };
    const exts = isMap ? [".jpg", ".png", ".webp"] : [".png", ".jpg", ".webp"];
    let attempt = 0;
    function tryNext() {
      if (attempt >= exts.length) return;
      const src = `${key}${exts[attempt++]}?v=1.7`;
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        spriteCache[key].img = isMap ? img : processCutout(img);
        spriteCache[key].ready = true;
        delete thumbCache[key];
        if (onSpriteLoadedCb) onSpriteLoadedCb(key);
      };
      img.onerror = tryNext;
      img.src = src;
    }
    tryNext();
  }

  function preloadAll(cb) {
    onSpriteLoadedCb = cb;
    ["map_courtyard", "map_bathhouse"].forEach(k => loadSprite(k, true));
    Object.keys(HEROES).forEach(k => loadSprite(k, false));
    [
      "boss_vet", "enemy_slime", "enemy_dryer", "enemy_clipper",
      "enemy_shadow", "enemy_shield", "enemy_assassin", "enemy_medic"
    ].forEach(k => loadSprite(k, false));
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

    const c = document.createElement("canvas");
    c.width = 112; c.height = 112;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(56, 48, 8, 56, 56, 56);
    g.addColorStop(0, "#fffaf0"); g.addColorStop(1, "#e2d3b1");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 112, 112);

    const sp = spriteCache[key];
    if (sp && sp.ready && sp.img) {
      const sc = Math.min(98 / sp.img.width, 98 / sp.img.height);
      const dw = sp.img.width * sc, dh = sp.img.height * sc;
      ctx.drawImage(sp.img, (112 - dw) / 2, (112 - dh) / 2 + 2, dw, dh);
    } else if (kind === "enemy") {
      drawFallbackEnemy(ctx, key, 56, 66, 36);
    } else {
      drawFallbackHero(ctx, key, 56, 74, 42);
    }

    if (lv && lv >= 3) {
      ctx.strokeStyle = lv >= 5 ? "#f5be3d" : "#3ba57b";
      ctx.lineWidth = 4;
      ctx.strokeRect(3, 3, 106, 106);
    }
    const url = c.toDataURL("image/png");
    thumbCache[cacheKey] = url;
    return url;
  }

  function drawFallbackMap(ctx, stage) {
    const isBath = stage.id === "bathhouse";
    const bg = ctx.createLinearGradient(0, 0, 0, MAP_H);
    bg.addColorStop(0, isBath ? "#d5e0d4" : "#cfd9c6");
    bg.addColorStop(0.5, isBath ? "#e6dec8" : "#ded6be");
    bg.addColorStop(1, isBath ? "#c7d6cc" : "#c4ceb8");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // 畫雙路石道
    for (const pts of Object.values(stage.lanes)) {
      ctx.save();
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.beginPath();
      pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.strokeStyle = "#bfb59a"; ctx.lineWidth = 66; ctx.stroke();
      ctx.strokeStyle = "#ede3cc"; ctx.lineWidth = 52; ctx.stroke();
      ctx.restore();
    }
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
    ctx.fillStyle = stage.id === "bathhouse" ? "#263330" : "#222b23";
    ctx.fillRect(0, 0, viewW, viewH);

    let sx = 0, sy = 0;
    if (state.shakeTime > 0 && state.shakeEnabled) {
      const mag = state.shakePower * (state.shakeTime / 0.22);
      sx = (Math.random() - 0.5) * 2 * mag;
      sy = (Math.random() - 0.5) * 2 * mag;
    }

    ctx.translate(cam.x + sx, cam.y + sy);
    ctx.scale(cam.scale, cam.scale);

    // 1. 滿版手繪底圖
    const mapSp = spriteCache[stage.mapSprite];
    if (mapSp && mapSp.ready && mapSp.img) {
      ctx.drawImage(mapSp.img, 0, 0, MAP_W, MAP_H);
    } else {
      drawFallbackMap(ctx, stage);
    }

    // 2. 高可視度雙線行軍路線 + 流動方向箭頭（左路暖金 / 右路天青）
    drawDualLaneGuides(ctx, stage, state, time);

    // 3. 汜水關泡泡滑道區
    if (stage.slipZones && stage.slipZones.length) {
      drawSlipZones(ctx, stage.slipZones, time);
    }

    // 4. 輔助光環與鄰位羈絆流動光橋
    drawSupportAurasAndLinks(ctx, state, time);

    // 5. 射程圈與反隱圈
    drawRangeRings(ctx, state);

    // 6. 12 座翡翠石座（含移動模式高亮）
    drawPads(ctx, state, time);

    // 7. Y 軸深度排序：犬將與敵軍真實 2.5D 前後遮擋
    const drawList = [];
    for (const t of state.towers) drawList.push({ y: t.y, kind: "tower", obj: t });
    for (const e of state.enemies) if (!e.dead) drawList.push({ y: e.y, kind: "enemy", obj: e });
    drawList.sort((a, b) => a.y - b.y);

    for (const item of drawList) {
      if (item.kind === "tower") drawTower(ctx, item.obj, state, time);
      else drawEnemy(ctx, item.obj, state, time);
    }

    // 8. 六犬專屬招式特效（月牙刀氣弧、青龍波、銀槍光刺、赤墨裂地、九霄閃電、猩紅十字畫戟）
    drawSkillEffects(ctx, state);
    drawProjectiles(ctx, state);
    drawBeams(ctx, state);
    drawParticles(ctx, state);

    // 9. 環境生命力 + 傷害跳字
    drawAtmosphere(ctx, stage, time);
    drawFloatTexts(ctx, state);

    ctx.restore();
  }

  // 清晰高可視度雙路線 + 流動方向箭頭
  function drawDualLaneGuides(ctx, stage, state, time) {
    const waveDef = stage.waves[state.waveIdx];
    const activeLane = waveDef ? waveDef.lane : "BOTH";
    const isPrep = state.phase === "prep";

    const configs = [
      { key: "L", color: "#ffbe42", glow: "rgba(255, 190, 66, 0.32)", label: "左翼" },
      { key: "R", color: "#58caff", glow: "rgba(88, 202, 255, 0.30)", label: "右翼" }
    ];

    for (const cfg of configs) {
      const pts = stage.lanes[cfg.key];
      if (!pts || pts.length < 2) continue;
      const isHot = activeLane === "BOTH" || activeLane === cfg.key;
      const alpha = isPrep ? (isHot ? 0.92 : 0.28) : (isHot ? 0.48 : 0.16);

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // 底層深色外框（讓路線在淺色石板上超級清楚）
      ctx.globalAlpha = alpha * 0.65;
      ctx.beginPath();
      pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.strokeStyle = "rgba(20, 26, 20, 0.72)";
      ctx.lineWidth = isHot ? 16 : 10;
      ctx.stroke();

      // 內層發光路徑
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = cfg.glow;
      ctx.lineWidth = isHot ? 12 : 7;
      ctx.stroke();

      // 流動虛線
      ctx.strokeStyle = cfg.color;
      ctx.lineWidth = isHot ? 4.2 : 2.5;
      ctx.setLineDash([12, 16]);
      ctx.lineDashOffset = -time * (isHot ? 56 : 24);
      ctx.stroke();
      ctx.setLineDash([]);

      // 沿路徑繪製流動方向箭頭（一眼看懂怪物走哪裡、怎麼轉彎）
      if (isHot) {
        const segLens = [];
        let totalLen = 0;
        for (let i = 0; i < pts.length - 1; i++) {
          const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
          segLens.push(l);
          totalLen += l;
        }
        const spacing = 115;
        const offset = (time * 58) % spacing;
        for (let d = offset; d < totalLen - 30; d += spacing) {
          let acc = 0;
          for (let i = 0; i < segLens.length; i++) {
            if (acc + segLens[i] >= d) {
              const t = (d - acc) / segLens[i];
              const ax = pts[i].x + (pts[i + 1].x - pts[i].x) * t;
              const ay = pts[i].y + (pts[i + 1].y - pts[i].y) * t;
              const ang = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
              ctx.save();
              ctx.translate(ax, ay);
              ctx.rotate(ang);
              ctx.fillStyle = cfg.color;
              ctx.strokeStyle = "#182018";
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(9, 0);
              ctx.lineTo(-6, -6.5);
              ctx.lineTo(-3, 0);
              ctx.lineTo(-6, 6.5);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();
              ctx.restore();
              break;
            }
            acc += segLens[i];
          }
        }
      }

      // 分岔點標籤（左翼 / 右翼）
      if (isPrep && isHot) {
        const pTag = pts[2];
        ctx.globalAlpha = 0.95;
        ctx.fillStyle = "rgba(20, 26, 20, 0.85)";
        roundRect(ctx, pTag.x - 24, pTag.y - 12, 48, 22, 11);
        ctx.fill();
        ctx.strokeStyle = cfg.color;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = cfg.color;
        ctx.font = "900 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(cfg.label, pTag.x, pTag.y - 1);
      }
      ctx.restore();
    }

    // 祭壇終點守護光環
    ctx.save();
    const pEnd = stage.lanes.L[stage.lanes.L.length - 1];
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.strokeStyle = `rgba(255, 214, 102, ${0.42 + pulse * 0.25})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(pEnd.x, pEnd.y + 4, 48 + pulse * 4, 26 + pulse * 2, 0, 0, Math.PI * 2);
    ctx.stroke();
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
      ctx.beginPath();
      ctx.ellipse(z.x, z.y, z.r, z.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(140, 236, 255, ${0.5 + pulse * 0.3})`;
      ctx.lineWidth = 2.2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.ellipse(z.x, z.y, z.r * 0.92, z.r * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      for (let b = 0; b < 4; b++) {
        const ang = time * 0.9 + b * 1.6 + idx;
        const bx = z.x + Math.cos(ang) * (z.r * 0.52);
        const by = z.y + Math.sin(ang * 1.2) * (z.r * 0.34) - ((time * 16 + b * 9) % 18);
        ctx.fillStyle = "rgba(235, 252, 255, 0.62)";
        ctx.strokeStyle = "rgba(120, 215, 255, 0.88)";
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(bx, by, 3.5 + (b % 3) * 1.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }

      ctx.fillStyle = "rgba(16, 58, 82, 0.84)";
      roundRect(ctx, z.x - 40, z.y - 10, 80, 20, 10);
      ctx.fill();
      ctx.fillStyle = "#dcf8ff";
      ctx.font = "800 10.5px sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText("🫧滑道 ⚡+45%", z.x, z.y);
    }
    ctx.restore();
  }

  // 輔助光環與鄰位羈絆光橋（讓輔助關係一目了然！）
  function drawSupportAurasAndLinks(ctx, state, time) {
    ctx.save();
    // 1. 劉備「仁德光環」實質覆蓋領域（溫暖金光）
    for (const t of state.towers) {
      if (t.heroId === "liubei") {
        const auraR = t.effRange * (t.branch === "A" ? 1.18 : 1.0);
        const g = ctx.createRadialGradient(t.x, t.y, 14, t.x, t.y, auraR);
        g.addColorStop(0, "rgba(255, 218, 92, 0.22)");
        g.addColorStop(0.75, "rgba(255, 204, 72, 0.08)");
        g.addColorStop(1, "rgba(255, 204, 72, 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(t.x, t.y, auraR, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = "rgba(255, 216, 92, 0.58)";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -time * 18;
        ctx.beginPath(); ctx.arc(t.x, t.y, auraR, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // 2. 生效中的鄰位羈絆與劉備輔助連線
    for (const link of state.bondLinks) {
      ctx.strokeStyle = link.color;
      ctx.lineWidth = link.thick || 4;
      ctx.globalAlpha = 0.72 + 0.2 * Math.sin(time * 4.5);
      ctx.beginPath();
      ctx.moveTo(link.x1, link.y1);
      ctx.lineTo(link.x2, link.y2);
      ctx.stroke();

      const prog = (time * 0.65) % 1;
      const px = link.x1 + (link.x2 - link.x1) * prog;
      const py = link.y1 + (link.y2 - link.y1) * prog;
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff9dc";
      ctx.beginPath(); ctx.arc(px, py, 4.8, 0, Math.PI * 2); ctx.fill();
    }

    // 3. 預覽空座或移動目標時的鄰位虛線
    if (state.selectedPadId !== null && state.previewHeroId && !state.movingTowerId) {
      const pad = state.stage.pads[state.selectedPadId];
      if (pad && !state.towers.find(t => t.padId === pad.id)) {
        for (const t of state.towers) {
          if (Math.hypot(t.x - pad.x, t.y - pad.y) <= window.TD_DATA.ECON.adjDist) {
            ctx.strokeStyle = "rgba(255, 224, 102, 0.9)";
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 6]);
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
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 8]);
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
          r = h.range; isTrueSight = !!h.trueSight;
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

  function drawPads(ctx, state, time) {
    const movingTower = state.movingTowerId ? state.towers.find(t => t.id === state.movingTowerId) : null;

    for (const pad of state.stage.pads) {
      const occupant = state.towers.find(t => t.padId === pad.id);
      const isSel = state.selectedPadId === pad.id;
      const isMoveCandidate = movingTower && movingTower.padId !== pad.id;

      ctx.save();
      ctx.translate(pad.x, pad.y);

      ctx.fillStyle = "rgba(15, 24, 18, 0.36)";
      ctx.beginPath(); ctx.ellipse(0, 7, 35, 19, 0, 0, Math.PI * 2); ctx.fill();

      const grad = ctx.createRadialGradient(-6, -4, 4, 0, 0, 34);
      if (isMoveCandidate) {
        grad.addColorStop(0, "#8fe6ff");
        grad.addColorStop(1, "#1e6e8f");
      } else if (isSel) {
        grad.addColorStop(0, "#75e3b6");
        grad.addColorStop(1, "#1e6e52");
      } else if (occupant) {
        grad.addColorStop(0, "#4ca682");
        grad.addColorStop(1, "#1e5440");
      } else {
        grad.addColorStop(0, "#62c49c");
        grad.addColorStop(1, "#266b51");
      }
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.ellipse(0, 0, 33, 18, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isMoveCandidate ? "#fff08a" : (isSel ? "#ffe57a" : "#d9ab4e");
      ctx.lineWidth = (isSel || isMoveCandidate) ? 3.5 : 2.3;
      ctx.stroke();

      // 移動模式脈動光圈
      if (isMoveCandidate) {
        const pulse = 0.5 + 0.5 * Math.sin(time * 6 + pad.id);
        ctx.strokeStyle = `rgba(140, 232, 255, ${0.55 + pulse * 0.45})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 0, 40 + pulse * 5, 23 + pulse * 3, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#fff9d6";
        ctx.font = "900 13px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(occupant ? "⇄ 互換" : "➔ 移此", 0, -1);
      } else if (!occupant) {
        const pulse = 0.72 + 0.28 * Math.sin(time * 3.5 + pad.id);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = "#fff8dc";
        ctx.font = "900 22px sans-serif";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText("+", 0, -1);
      }

      if (isSel) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#ffe57a";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -time * 28;
        ctx.beginPath(); ctx.ellipse(0, 0, 42, 24, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawTower(ctx, t, state, time) {
    const sp = spriteCache[t.heroId];
    const baseSize = 122 + (t.level - 1) * 6.5;
    const bob = Math.sin(time * 3.4 + t.padId) * 2.5;
    const atkKick = t.atkAnim > 0 ? Math.sin(t.atkAnim * Math.PI) : 0;
    const lungeX = atkKick * 14 * t.facing;
    const stretchX = 1 + atkKick * 0.10;
    const stretchY = 1 - atkKick * 0.07;

    ctx.save();
    ctx.translate(t.x + lungeX, t.y + 4);

    // 受到輔助 Buff 時腳下發光圈（明確看見誰正在吃輔助！）
    if (t.buffs && t.buffs.length > 0) {
      ctx.strokeStyle = "rgba(255, 224, 102, 0.78)";
      ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(0, 0, 38, 21, 0, 0, Math.PI * 2); ctx.stroke();
    }
    if (state.snackTimer > 0) {
      ctx.strokeStyle = "rgba(255, 130, 68, 0.8)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(0, 0, 43 + Math.sin(time * 12) * 3, 24, 0, 0, Math.PI * 2); ctx.stroke();
    }

    if (t.level >= 3) {
      const aura = ctx.createRadialGradient(0, -32, 6, 0, -32, 54);
      aura.addColorStop(0, t.level >= 5 ? "rgba(255, 224, 110, 0.36)" : "rgba(78, 212, 160, 0.26)");
      aura.addColorStop(1, "rgba(255, 224, 110, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, -32, 54, 0, Math.PI * 2); ctx.fill();
    }

    // 腳底陰影
    ctx.fillStyle = "rgba(10, 18, 12, 0.38)";
    ctx.beginPath(); ctx.ellipse(0, 2, 30, 12, 0, 0, Math.PI * 2); ctx.fill();

    // 角色立繪
    ctx.save();
    ctx.translate(0, bob);
    ctx.scale(t.facing * stretchX, stretchY);
    if (sp && sp.ready && sp.img) {
      const sc = baseSize / Math.max(sp.img.width, sp.img.height);
      const dw = sp.img.width * sc, dh = sp.img.height * sc;
      ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
    } else {
      drawFallbackHero(ctx, t.heroId, 0, 0, baseSize * 0.7);
    }
    ctx.restore();

    // Lv.5 環繞飛刃
    if (t.level >= 5) {
      for (let i = 0; i < 3; i++) {
        const ang = time * 3.2 + (i * Math.PI * 2) / 3;
        const bx = Math.cos(ang) * 46, by = -46 + Math.sin(ang) * 18;
        ctx.save(); ctx.translate(bx, by); ctx.rotate(ang + Math.PI / 2);
        ctx.fillStyle = "#7cf2c0"; ctx.strokeStyle = "#194a38"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(5, 4); ctx.lineTo(0, 10); ctx.lineTo(-5, 4); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    // 等級徽章 + Buff 數量小標
    const badgeY = -baseSize + 14;
    ctx.fillStyle = "rgba(22, 32, 25, 0.88)";
    roundRect(ctx, -23, badgeY - 10, 46, 18, 9);
    ctx.fill();
    ctx.strokeStyle = t.level >= 5 ? "#ffe066" : "#d4a13e";
    ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = t.level >= 5 ? "#ffe57a" : "#fff5db";
    ctx.font = "900 10.5px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(`Lv.${t.level}`, 0, badgeY - 0.5);

    if (t.canSeeStealth) {
      ctx.font = "13px sans-serif";
      ctx.fillText("👁️", 30, badgeY);
    }
    if (t.buffs && t.buffs.length > 0) {
      ctx.fillStyle = "#ffd954";
      ctx.font = "900 10px sans-serif";
      ctx.fillText(`▲${t.buffs.length}`, -31, badgeY);
    }
    ctx.restore();
  }

  function drawEnemy(ctx, e, state, time) {
    const def = ENEMIES[e.type];
    const sp = spriteCache[def.sprite];
    const baseSize = (def.boss ? 156 : 82) * (def.scale || 1);
    const hop = Math.abs(Math.sin(time * (e.onSlip ? 12 : 7.5) + e.id)) * (def.boss ? 4 : 6);
    const hitSquash = e.hitFlash > 0 ? 0.12 : 0;

    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.stealth && !e.revealed) ctx.globalAlpha = 0.24;

    if (def.boss) {
      ctx.save();
      ctx.rotate(time * (e.enraged ? 2.4 : 1.1));
      ctx.strokeStyle = e.enraged ? "rgba(255, 68, 88, 0.9)" : (e.type === "boss_vet" ? "rgba(182, 85, 255, 0.8)" : "rgba(245, 130, 56, 0.78)");
      ctx.lineWidth = e.enraged ? 4.2 : 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath(); ctx.arc(0, 0, 56, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = "rgba(12, 16, 14, 0.34)";
    ctx.beginPath(); ctx.ellipse(0, 4, baseSize * 0.28, baseSize * 0.11, 0, 0, Math.PI * 2); ctx.fill();

    ctx.save();
    ctx.translate(0, -hop);
    ctx.scale((e.facing || 1) * (1 + hitSquash), 1 - hitSquash);
    if (sp && sp.ready && sp.img) {
      const sc = baseSize / Math.max(sp.img.width, sp.img.height);
      const dw = sp.img.width * sc, dh = sp.img.height * sc;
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
    if (e.onSlip) iconStr += "🫧";
    if (e.slowTimer > 0) iconStr += "❄️";
    if (e.armorBrokenTimer > 0) iconStr += "🛡️⬇";
    if (e.antiHealTimer > 0) iconStr += "💔";
    if (e.stealth && e.revealed) iconStr += "👁️";
    if (iconStr) {
      ctx.font = "12px sans-serif"; ctx.textAlign = "center";
      ctx.fillText(iconStr, 0, barY - 9);
    }
    ctx.restore();
  }

  // =========================================================
  // 六犬專屬華麗招式動畫渲染！
  // =========================================================
  function drawSkillEffects(ctx, state) {
    ctx.save();
    for (const fx of state.skillFx) {
      const p = 1 - fx.life / fx.maxLife; // 0 -> 1
      const alpha = Math.max(0, 1 - p);

      if (fx.kind === "crescent") {
        // 關羽：翡翠發光大月牙刀氣弧
        ctx.save();
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.angle);
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.65 + p * 0.45);
        ctx.strokeStyle = fx.dragon ? "#9effcf" : "#3cf0a5";
        ctx.lineWidth = (fx.dragon ? 16 : 11) * alpha;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, r, -0.95, 0.95);
        ctx.stroke();

        ctx.strokeStyle = "#fff9d6";
        ctx.lineWidth = (fx.dragon ? 6 : 4) * alpha;
        ctx.beginPath();
        ctx.arc(0, 0, r + 2, -0.78, 0.78);
        ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "spearThrust") {
        // 趙雲：高速亮銀穿刺槍芒（三道流星殘影）
        ctx.save();
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.angle);
        ctx.globalAlpha = alpha;
        const len = fx.len * (0.55 + p * 0.55);
        const g = ctx.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, "rgba(120, 200, 255, 0)");
        g.addColorStop(0.6, "#7fd4ff");
        g.addColorStop(1, "#ffffff");
        ctx.strokeStyle = g;
        ctx.lineWidth = 7 * alpha;
        ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
        // 側邊槍花
        ctx.lineWidth = 2.5 * alpha;
        ctx.beginPath(); ctx.moveTo(len * 0.25, -7); ctx.lineTo(len * 0.88, -2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(len * 0.25, 7); ctx.lineTo(len * 0.88, 2); ctx.stroke();
        ctx.restore();
      } else if (fx.kind === "groundSlam") {
        // 張飛：赤金裂地衝擊震波 + 放射地裂線
        ctx.save();
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.35 + p * 0.72);
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
        g.addColorStop(0, "rgba(255, 196, 88, 0.65)");
        g.addColorStop(0.7, "rgba(217, 68, 40, 0.35)");
        g.addColorStop(1, "rgba(217, 68, 40, 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = "#ff9a44";
        ctx.lineWidth = 4 * alpha;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.62, 0, 0, Math.PI * 2); ctx.stroke();

        // 放射裂紋
        ctx.strokeStyle = "#3a160c";
        ctx.lineWidth = 2.4 * alpha;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + fx.seed;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 6);
          ctx.lineTo(Math.cos(a) * r * 0.88, Math.sin(a) * r * 0.54);
          ctx.stroke();
        }
        ctx.restore();
      } else if (fx.kind === "halberdCross") {
        // 呂布：猩紅方天畫戟十字天罰斬擊！
        ctx.save();
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha;
        const sz = fx.radius * (0.5 + p * 0.6);
        [-0.65, 0.65].forEach(rot => {
          ctx.save();
          ctx.rotate(rot);
          ctx.strokeStyle = "#ff2a4b";
          ctx.lineWidth = 10 * alpha;
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(-sz, 0); ctx.lineTo(sz, 0); ctx.stroke();
          ctx.strokeStyle = "#fff0c2";
          ctx.lineWidth = 3.5 * alpha;
          ctx.beginPath(); ctx.moveTo(-sz * 0.85, 0); ctx.lineTo(sz * 0.85, 0); ctx.stroke();
          ctx.restore();
        });
        ctx.restore();
      } else if (fx.kind === "benevolenceWave") {
        // 劉備：金色仁德祥雲擴散波
        ctx.save();
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha * 0.75;
        const r = fx.radius * (0.2 + p * 0.85);
        ctx.strokeStyle = "#ffe178";
        ctx.lineWidth = 4 * alpha;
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
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = (i / p.trail.length) * 0.7;
          ctx.lineWidth = (i / p.trail.length) * (p.size || 6);
          ctx.lineCap = "round";
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff9e6";
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size || 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawBeams(ctx, state) {
    ctx.save();
    for (const b of state.beams) {
      const a = Math.max(0, b.life / b.maxLife);
      ctx.globalAlpha = a;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = (b.width || 3.5) * (0.5 + a * 0.5);
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      if (b.jagged) {
        const dx = b.x2 - b.x1, dy = b.y2 - b.y1;
        for (let s = 1; s <= 3; s++) {
          const t = s / 4;
          ctx.lineTo(b.x1 + dx * t + (Math.random() - 0.5) * 18, b.y1 + dy * t + (Math.random() - 0.5) * 18);
        }
      }
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      if (b.jagged) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.6 * a;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawParticles(ctx, state) {
    ctx.save();
    for (const pt of state.particles) {
      const a = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = a;
      if (pt.ring) {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = pt.lineWidth || 3;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * (1.25 - a * 0.75), 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r * a, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawAtmosphere(ctx, stage, time) {
    ctx.save();
    if (stage.id === "bathhouse") {
      for (let i = 0; i < 10; i++) {
        const sx = 110 + ((i * 137) % 580) + Math.sin(time * 0.8 + i) * 16;
        const sy = 760 - ((time * 24 + i * 75) % 520);
        const r = 24 + (i % 3) * 12;
        const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
        g.addColorStop(0, "rgba(255, 255, 255, 0.13)");
        g.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (let i = 0; i < 14; i++) {
        const dx = ((i * 97 + time * 12) % MAP_W);
        const dy = ((i * 131 + Math.sin(time + i) * 28 + time * 8) % MAP_H);
        ctx.fillStyle = "rgba(255, 232, 152, 0.35)";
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
      ctx.save();
      ctx.translate(f.x, f.y); ctx.scale(sc, sc);
      ctx.font = `900 ${f.size || 15}px sans-serif`;
      ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(18, 20, 18, 0.92)";
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color || "#fffdf5";
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  return { preloadAll, getPortrait, render };
})();
