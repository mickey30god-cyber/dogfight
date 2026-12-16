/* =========================================================
   犬關羽：墨影塔防 v1.6 — 滿版 HD 2.5D 手繪戰場渲染引擎
   ========================================================= */
window.TD_ART = (function () {
  const { MAP_W, MAP_H, HEROES, ENEMIES } = window.TD_DATA;

  const spriteCache = {};   // key -> { img, ready, isMap }
  const thumbCache = {};    // key -> dataURL
  let onSpriteLoadedCb = null;

  // 邊緣洪泛去白底 + 自動緊密裁切（保留角色內部白毛與黑墨描邊）
  function processCutout(img) {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return img;
    // 縮小到合適貼圖上限（避免手機顯存吃太兇，同時保有高清銳利度）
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
    try {
      data = ctx.getImageData(0, 0, cw, ch);
    } catch (e) {
      return img;
    }
    const px = data.data;

    // 若四個角落已經透明，就不需洪泛去背，直接做緊密裁切
    const cornerAlpha = (x, y) => px[(y * cw + x) * 4 + 3];
    const hasAlpha =
      cornerAlpha(0, 0) < 20 &&
      cornerAlpha(cw - 1, 0) < 20 &&
      cornerAlpha(0, ch - 1) < 20 &&
      cornerAlpha(cw - 1, ch - 1) < 20;

    if (!hasAlpha) {
      // 取四角落平均背景色（通常為純白或微米白）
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
        if (isBg(idx * 4)) {
          visited[idx] = 1;
          q[tail++] = idx;
        }
      };

      for (let x = 0; x < cw; x++) { tryPush(x, 0); tryPush(x, ch - 1); }
      for (let y = 0; y < ch; y++) { tryPush(0, y); tryPush(cw - 1, y); }

      while (head < tail) {
        const idx = q[head++];
        const x = idx % cw;
        const y = (idx - x) / cw;
        px[idx * 4 + 3] = 0;
        if (x > 0) tryPush(x - 1, y);
        if (x + 1 < cw) tryPush(x + 1, y);
        if (y > 0) tryPush(x, y - 1);
        if (y + 1 < ch) tryPush(x, y + 1);
      }

      // 柔化一圈 1px 抗鋸齒白邊
      for (let y = 1; y < ch - 1; y++) {
        for (let x = 1; x < cw - 1; x++) {
          const idx = y * cw + x;
          const p = idx * 4;
          if (px[p + 3] > 0) {
            const bright = (px[p] + px[p + 1] + px[p + 2]) / 3;
            if (bright > 215 && (
              px[(idx - 1) * 4 + 3] === 0 ||
              px[(idx + 1) * 4 + 3] === 0 ||
              px[(idx - cw) * 4 + 3] === 0 ||
              px[(idx + cw) * 4 + 3] === 0
            )) {
              px[p + 3] = Math.round(px[p + 3] * 0.28);
            }
          }
        }
      }
      ctx.putImageData(data, 0, 0);
    }

    // 緊密裁切有效邊界
    let minX = cw, minY = ch, maxX = 0, maxY = 0;
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        if (px[(y * cw + x) * 4 + 3] > 20) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return c;

    const pad = 4;
    const rx = Math.max(0, minX - pad);
    const ry = Math.max(0, minY - pad);
    const rw = Math.min(cw - rx, maxX - minX + 1 + pad * 2);
    const rh = Math.min(ch - ry, maxY - minY + 1 + pad * 2);

    const out = document.createElement("canvas");
    out.width = rw;
    out.height = rh;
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
      const src = `${key}${exts[attempt++]}?v=1.6`;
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
      "boss_vet",
      "enemy_slime", "enemy_dryer", "enemy_clipper",
      "enemy_shadow", "enemy_shield", "enemy_assassin", "enemy_medic"
    ].forEach(k => loadSprite(k, false));
  }

  // 生成介面用頭像 DataURL（優先使用高清精靈，否則自動繪製可愛水墨立繪備援）
  function getPortrait(key, kind, lv) {
    const cacheKey = `${key}_${lv || 1}`;
    if (thumbCache[cacheKey]) return thumbCache[cacheKey];

    const c = document.createElement("canvas");
    c.width = 112;
    c.height = 112;
    const ctx = c.getContext("2d");

    // 玉金水墨背景光暈
    const g = ctx.createRadialGradient(56, 48, 8, 56, 56, 56);
    g.addColorStop(0, "#fffaf0");
    g.addColorStop(1, "#e2d3b1");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 112, 112);

    const sp = spriteCache[key];
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.width;
      const ih = sp.img.height;
      const sc = Math.min(98 / iw, 98 / ih);
      const dw = iw * sc;
      const dh = ih * sc;
      ctx.drawImage(sp.img, (112 - dw) / 2, (112 - dh) / 2 + 2, dw, dh);
    } else if (kind === "enemy") {
      drawFallbackEnemy(ctx, key, 56, 66, 36, 0);
    } else {
      drawFallbackHero(ctx, key, 56, 74, 42, 0);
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

  // 圓角矩形相容方法
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // 備援地圖繪製（當玩家還沒上傳 map_*.jpg 時依舊美觀清晰）
  function drawFallbackMap(ctx, stage, time) {
    const isBath = stage.id === "bathhouse";
    const bg = ctx.createLinearGradient(0, 0, 0, MAP_H);
    if (isBath) {
      bg.addColorStop(0, "#d7e2d6");
      bg.addColorStop(0.5, "#e6dfc9");
      bg.addColorStop(1, "#c7d6cc");
    } else {
      bg.addColorStop(0, "#cfd9c6");
      bg.addColorStop(0.5, "#ded6be");
      bg.addColorStop(1, "#c4ceb8");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    // 石板格線
    ctx.strokeStyle = "rgba(82, 92, 74, 0.14)";
    ctx.lineWidth = 2;
    for (let x = 0; x <= MAP_W; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, MAP_H); ctx.stroke();
    }
    for (let y = 0; y <= MAP_H; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP_W, y); ctx.stroke();
    }

    // 古道石路
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    stage.path.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.strokeStyle = isBath ? "#b4c5bc" : "#c5b798";
    ctx.lineWidth = 76;
    ctx.stroke();
    ctx.strokeStyle = isBath ? "#efe7d3" : "#ebe0c7";
    ctx.lineWidth = 60;
    ctx.stroke();
    ctx.restore();

    // 裝飾水域
    if (!isBath) {
      ctx.save();
      ctx.fillStyle = "#5aa4a0";
      ctx.beginPath();
      ctx.ellipse(400, 495, 130, 82, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#8a9884";
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.restore();
    } else {
      // 澡堂溫泉池裝飾
      [[140, 340, 75], [660, 340, 75], [500, 515, 58], [135, 650, 75], [670, 660, 75]].forEach(([x, y, r]) => {
        ctx.fillStyle = "#76c9ca";
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.65, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#7c8b86"; ctx.lineWidth = 6; ctx.stroke();
      });
    }

    // 上方山門 & 下方祭壇標示
    ctx.fillStyle = "#5d3522";
    roundRect(ctx, 290, 95, 220, 90, 12);
    ctx.fill();
    ctx.strokeStyle = "#d9a541";
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = "#3b8a6b";
    ctx.beginPath();
    ctx.arc(400, 845, 76, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e6b84c";
    ctx.lineWidth = 6;
    ctx.stroke();
  }

  function drawFallbackHero(ctx, heroId, x, y, size, time) {
    const h = HEROES[heroId] || HEROES.guanyu;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = h.color;
    ctx.beginPath();
    ctx.arc(0, -size * 0.45, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1e241d";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#fff8e8";
    ctx.font = `bold ${Math.round(size * 0.34)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(h.name.slice(-2), 0, -size * 0.45);
    ctx.restore();
  }

  function drawFallbackEnemy(ctx, spriteKey, x, y, size, time) {
    ctx.save();
    ctx.translate(x, y);
    const col = spriteKey.includes("shield") ? "#6658c7"
      : spriteKey.includes("assassin") ? "#8c2b59"
      : spriteKey.includes("medic") ? "#2d9b72"
      : spriteKey.includes("dryer") ? "#d44b35"
      : "#d978a8";
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, -size * 0.45, size * 0.38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#1e241d";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  // =========================================================
  // 主繪製入口（每幀由 game.js 呼叫）
  // =========================================================
  function render(ctx, state, cam, viewW, viewH) {
    const time = state.time;
    const stage = state.stage;

    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);

    // 柔和水墨外框底色（極限拉伸時不露黑邊）
    ctx.fillStyle = stage.id === "bathhouse" ? "#263330" : "#222b23";
    ctx.fillRect(0, 0, viewW, viewH);

    // 震屏偏移
    let sx = 0, sy = 0;
    if (state.shakeTime > 0 && state.shakeEnabled) {
      const mag = state.shakePower * (state.shakeTime / 0.22);
      sx = (Math.random() - 0.5) * 2 * mag;
      sy = (Math.random() - 0.5) * 2 * mag;
    }

    // 攝影機變換（自由平移 + 中心/雙指縮放）
    ctx.translate(cam.x + sx, cam.y + sy);
    ctx.scale(cam.scale, cam.scale);

    // 1. 繪製滿版手繪地圖底圖
    const mapSp = spriteCache[stage.mapSprite];
    if (mapSp && mapSp.ready && mapSp.img) {
      ctx.drawImage(mapSp.img, 0, 0, MAP_W, MAP_H);
    } else {
      drawFallbackMap(ctx, stage, time);
    }

    // 2. 動態行軍路徑指引（整備期更明顯，戰鬥期柔和）
    drawPathOverlay(ctx, stage, state, time);

    // 3. 汜水關專屬：泡泡滑道動態特效
    if (stage.slipZones && stage.slipZones.length) {
      drawSlipZones(ctx, stage.slipZones, time);
    }

    // 4. 鄰位三國犬絆連線（金色絲光）
    drawAdjacencyLinks(ctx, state, time);

    // 5. 選中／預覽射程圈與反隱八卦圈
    drawRangeRings(ctx, state, time);

    // 6. 翡翠石座（空座帶呼吸加號，已部署帶玉座光影）
    drawPads(ctx, state, time);

    // 7. Y 軸深度排序：把犬將與敵軍混合依腳底 y 座標從上到下繪製（真 2.5D 前後遮擋！）
    const drawList = [];
    for (const t of state.towers) {
      drawList.push({ y: t.y, kind: "tower", obj: t });
    }
    for (const e of state.enemies) {
      if (!e.dead) drawList.push({ y: e.y, kind: "enemy", obj: e });
    }
    drawList.sort((a, b) => a.y - b.y);

    for (const item of drawList) {
      if (item.kind === "tower") drawTower(ctx, item.obj, state, time);
      else drawEnemy(ctx, item.obj, state, time);
    }

    // 8. 飛行彈道、雷電鏈、治療光束、刀氣衝擊波、粒子
    drawProjectiles(ctx, state);
    drawBeams(ctx, state);
    drawParticles(ctx, state);

    // 9. 環境生命力（燈籠微光、熱湯水蒸氣 / 飄浮金塵）
    drawAtmosphere(ctx, stage, time);

    // 10. 分色分級跳動傷害數字
    drawFloatTexts(ctx, state);

    ctx.restore();
  }

  function drawPathOverlay(ctx, stage, state, time) {
    const pts = stage.path;
    if (!pts || pts.length < 2) return;
    const isPrep = state.phase === "prep";

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));

    ctx.strokeStyle = isPrep ? "rgba(255, 226, 128, 0.34)" : "rgba(255, 226, 128, 0.14)";
    ctx.lineWidth = isPrep ? 10 : 6;
    ctx.setLineDash([14, 14]);
    ctx.lineDashOffset = -time * (isPrep ? 44 : 26);
    ctx.stroke();

    // 起點「入」與終點祭壇微光
    if (isPrep) {
      const p0 = pts[0];
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(184, 51, 42, 0.85)";
      ctx.beginPath();
      ctx.arc(p0.x, p0.y + 8, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff4d8";
      ctx.font = "900 13px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("敵", p0.x, p0.y + 9);
    }
    ctx.restore();
  }

  function drawSlipZones(ctx, zones, time) {
    ctx.save();
    for (let idx = 0; idx < zones.length; idx++) {
      const z = zones[idx];
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.6 + idx * 1.4);
      const grad = ctx.createRadialGradient(z.x, z.y, 6, z.x, z.y, z.r);
      grad.addColorStop(0, `rgba(128, 232, 255, ${0.26 + pulse * 0.1})`);
      grad.addColorStop(0.7, `rgba(182, 168, 255, ${0.18 + pulse * 0.08})`);
      grad.addColorStop(1, "rgba(128, 232, 255, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(z.x, z.y, z.r, z.r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = `rgba(150, 238, 255, ${0.42 + pulse * 0.28})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.ellipse(z.x, z.y, z.r * 0.92, z.r * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 飄浮小泡泡
      for (let b = 0; b < 4; b++) {
        const ang = time * 0.9 + b * 1.6 + idx;
        const bx = z.x + Math.cos(ang) * (z.r * 0.52);
        const by = z.y + Math.sin(ang * 1.2) * (z.r * 0.34) - ((time * 16 + b * 9) % 18);
        const br = 3.5 + (b % 3) * 1.5;
        ctx.fillStyle = "rgba(230, 250, 255, 0.55)";
        ctx.strokeStyle = "rgba(120, 215, 255, 0.85)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bx, by, br, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // 清晰標籤
      ctx.fillStyle = "rgba(18, 62, 86, 0.78)";
      roundRect(ctx, z.x - 36, z.y - 10, 72, 20, 10);
      ctx.fill();
      ctx.fillStyle = "#d8f7ff";
      ctx.font = "800 10.5px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🫧滑道 ⚡+30%", z.x, z.y);
    }
    ctx.restore();
  }

  function drawAdjacencyLinks(ctx, state, time) {
    ctx.save();
    // 1. 已生效的鄰位羈絆光絲
    for (const link of state.bondLinks) {
      const grad = ctx.createLinearGradient(link.x1, link.y1, link.x2, link.y2);
      grad.addColorStop(0, link.color);
      grad.addColorStop(0.5, "#fff2b3");
      grad.addColorStop(1, link.color);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.68 + 0.22 * Math.sin(time * 4);
      ctx.beginPath();
      ctx.moveTo(link.x1, link.y1);
      ctx.lineTo(link.x2, link.y2);
      ctx.stroke();

      // 流動光珠
      const t = (time * 0.55) % 1;
      const px = link.x1 + (link.x2 - link.x1) * t;
      const py = link.y1 + (link.y2 - link.y1) * t;
      ctx.fillStyle = "#fff8d6";
      ctx.beginPath();
      ctx.arc(px, py, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 預選空石座時，顯示與周圍已有犬將的潛在鄰位虛線
    if (state.selectedPadId !== null && state.previewHeroId) {
      const pad = state.stage.pads[state.selectedPadId];
      if (pad && !state.towers.find(t => t.padId === pad.id)) {
        for (const t of state.towers) {
          const d = Math.hypot(t.x - pad.x, t.y - pad.y);
          if (d <= window.TD_DATA.ECON.adjDist) {
            ctx.strokeStyle = "rgba(255, 222, 108, 0.85)";
            ctx.lineWidth = 3;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.moveTo(pad.x, pad.y);
            ctx.lineTo(t.x, t.y);
            ctx.stroke();
          }
        }
      }
    }
    ctx.restore();
  }

  function drawRangeRings(ctx, state, time) {
    ctx.save();
    // 所有具反隱能力的犬將顯示淡藍偵測虛線
    for (const t of state.towers) {
      if (t.canSeeStealth) {
        ctx.strokeStyle = "rgba(74, 185, 255, 0.28)";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.effRange, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);

    // 選中塔座的射程圈
    if (state.selectedPadId !== null) {
      const pad = state.stage.pads[state.selectedPadId];
      if (pad) {
        const tower = state.towers.find(t => t.padId === pad.id);
        let r = 0, isTrueSight = false;
        if (tower) {
          r = tower.effRange;
          isTrueSight = tower.canSeeStealth;
        } else if (state.previewHeroId) {
          const h = HEROES[state.previewHeroId];
          r = h.range;
          isTrueSight = !!h.trueSight;
        }
        if (r > 0) {
          ctx.fillStyle = isTrueSight ? "rgba(65, 175, 255, 0.14)" : "rgba(62, 184, 132, 0.14)";
          ctx.strokeStyle = isTrueSight ? "rgba(92, 204, 255, 0.88)" : "rgba(246, 201, 91, 0.9)";
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(pad.x, pad.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
    ctx.restore();
  }

  function drawPads(ctx, state, time) {
    for (const pad of state.stage.pads) {
      const hasTower = state.towers.some(t => t.padId === pad.id);
      const isSel = state.selectedPadId === pad.id;

      ctx.save();
      ctx.translate(pad.x, pad.y);

      // 投影陰影
      ctx.fillStyle = "rgba(15, 24, 18, 0.34)";
      ctx.beginPath();
      ctx.ellipse(0, 7, 36, 20, 0, 0, Math.PI * 2);
      ctx.fill();

      // 翡翠玉金底座
      const grad = ctx.createRadialGradient(-6, -4, 4, 0, 0, 34);
      if (isSel) {
        grad.addColorStop(0, "#75e3b6");
        grad.addColorStop(1, "#1e6e52");
      } else if (hasTower) {
        grad.addColorStop(0, "#50a884");
        grad.addColorStop(1, "#205944");
      } else {
        grad.addColorStop(0, "#62c49c");
        grad.addColorStop(1, "#266b51");
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, 34, 19, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isSel ? "#ffe57a" : "#d9ab4e";
      ctx.lineWidth = isSel ? 3.5 : 2.4;
      ctx.stroke();

      // 空石座呼吸「+」提示
      if (!hasTower) {
        const pulse = 0.72 + 0.28 * Math.sin(time * 3.5 + pad.id);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = "#fff8dc";
        ctx.font = "900 22px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("+", 0, -1);
      }

      // 選中旋轉金色準星
      if (isSel) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = "#ffe57a";
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -time * 28;
        ctx.beginPath();
        ctx.ellipse(0, 0, 42, 25, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawTower(ctx, t, state, time) {
    const hero = HEROES[t.heroId];
    const sp = spriteCache[t.heroId];
    // 角色比例放大 ~1.7 倍！依等級從 126px 成長到 150px
    const baseSize = 124 + (t.level - 1) * 6.5;
    const bob = Math.sin(time * 3.4 + t.padId) * 2.5;
    const atkKick = t.atkAnim > 0 ? Math.sin(t.atkAnim * Math.PI) : 0;
    const lungeX = atkKick * 12 * t.facing;
    const stretchX = 1 + atkKick * 0.08;
    const stretchY = 1 - atkKick * 0.06;

    ctx.save();
    ctx.translate(t.x + lungeX, t.y + 4);

    // 劉備仁德光環 / 主公灑肉乾狂熱光圈
    if (t.heroId === "liubei") {
      ctx.strokeStyle = "rgba(246, 201, 91, 0.36)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, t.effRange * 0.52, t.effRange * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (state.snackTimer > 0) {
      ctx.strokeStyle = "rgba(255, 130, 68, 0.72)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 42 + Math.sin(time * 12) * 3, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Lv.3+ 專屬護身氣場
    if (t.level >= 3) {
      const aura = ctx.createRadialGradient(0, -32, 6, 0, -32, 54);
      aura.addColorStop(0, t.level >= 5 ? "rgba(255, 224, 110, 0.34)" : "rgba(78, 212, 160, 0.25)");
      aura.addColorStop(1, "rgba(255, 224, 110, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, -32, 54, 0, Math.PI * 2);
      ctx.fill();
    }

    // 腳底接觸陰影
    ctx.fillStyle = "rgba(10, 18, 12, 0.38)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 30, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    // 角色立繪（左右朝向 + 呼吸微晃 + 出招擠壓）
    ctx.save();
    ctx.translate(0, bob);
    ctx.scale(t.facing * stretchX, stretchY);
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.width;
      const ih = sp.img.height;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc;
      const dh = ih * sc;
      ctx.drawImage(sp.img, -dw / 2, -dh + 12, dw, dh);
    } else {
      drawFallbackHero(ctx, t.heroId, 0, 0, baseSize * 0.7, time);
    }
    ctx.restore();

    // Lv.5 環繞翡翠飛刃
    if (t.level >= 5) {
      for (let i = 0; i < 3; i++) {
        const ang = time * 3.2 + (i * Math.PI * 2) / 3;
        const bx = Math.cos(ang) * 46;
        const by = -46 + Math.sin(ang) * 18;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang + Math.PI / 2);
        ctx.fillStyle = "#7cf2c0";
        ctx.strokeStyle = "#194a38";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(5, 4);
        ctx.lineTo(0, 10);
        ctx.lineTo(-5, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // 等級徽章 & 反隱眼睛標記
    const badgeY = -baseSize + 14;
    ctx.fillStyle = "rgba(22, 32, 25, 0.86)";
    roundRect(ctx, -22, badgeY - 10, 44, 18, 9);
    ctx.fill();
    ctx.strokeStyle = t.level >= 5 ? "#ffe066" : "#d4a13e";
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = t.level >= 5 ? "#ffe57a" : "#fff5db";
    ctx.font = "900 10.5px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`Lv.${t.level}`, 0, badgeY - 0.5);

    if (t.canSeeStealth) {
      ctx.font = "13px sans-serif";
      ctx.fillText("👁️", 28, badgeY);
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

    // 隱形跳蚤未破隱時半透明紫影
    if (e.stealth && !e.revealed) {
      ctx.globalAlpha = 0.28;
    }

    // Boss 紫焰魔陣
    if (def.boss) {
      ctx.save();
      ctx.rotate(time * 1.1);
      ctx.strokeStyle = e.type === "boss_vet" ? "rgba(182, 85, 255, 0.78)" : "rgba(245, 130, 56, 0.75)";
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 54, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 腳底陰影
    ctx.fillStyle = "rgba(12, 16, 14, 0.34)";
    ctx.beginPath();
    ctx.ellipse(0, 4, baseSize * 0.28, baseSize * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    // 怪物高清精靈
    ctx.save();
    ctx.translate(0, -hop);
    ctx.scale((e.facing || 1) * (1 + hitSquash), 1 - hitSquash);
    if (sp && sp.ready && sp.img) {
      const iw = sp.img.width;
      const ih = sp.img.height;
      const sc = baseSize / Math.max(iw, ih);
      const dw = iw * sc;
      const dh = ih * sc;
      if (e.hitFlash > 0) {
        ctx.filter = "brightness(2.1) contrast(1.1)";
      }
      ctx.drawImage(sp.img, -dw / 2, -dh + 10, dw, dh);
      ctx.filter = "none";
    } else {
      drawFallbackEnemy(ctx, def.sprite, 0, 0, baseSize * 0.72, time);
    }
    ctx.restore();

    // Boss 頭頂金冠（第 5、10 波複用怪加強辨識度）
    if (def.boss && e.type !== "boss_vet") {
      ctx.font = "22px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("👑", 0, -baseSize + 10);
    }

    // 護盾泡泡球半透明光罩
    if (e.shield > 0) {
      const sr = baseSize * 0.48;
      const sg = ctx.createRadialGradient(-sr * 0.25, -baseSize * 0.5, 4, 0, -baseSize * 0.42, sr);
      sg.addColorStop(0, "rgba(255, 255, 255, 0.35)");
      sg.addColorStop(0.7, "rgba(115, 215, 255, 0.22)");
      sg.addColorStop(1, "rgba(170, 120, 255, 0.62)");
      ctx.fillStyle = sg;
      ctx.strokeStyle = "rgba(170, 238, 255, 0.88)";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -baseSize * 0.42, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 血條 & 護盾條
    ctx.globalAlpha = 1;
    const barW = def.boss ? 92 : 48;
    const barH = def.boss ? 8 : 6;
    const barY = -baseSize + 4;

    ctx.fillStyle = "rgba(18, 22, 18, 0.82)";
    roundRect(ctx, -barW / 2 - 1, barY - 1, barW + 2, barH + 2, 4);
    ctx.fill();

    const hpPct = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = def.boss ? "#e63946" : "#44c767";
    roundRect(ctx, -barW / 2, barY, barW * hpPct, barH, 3);
    ctx.fill();

    if (e.maxShield > 0 && e.shield > 0) {
      const shPct = Math.max(0, e.shield / e.maxShield);
      ctx.fillStyle = "#5ad4ff";
      roundRect(ctx, -barW / 2, barY - 5, barW * shPct, 4, 2);
      ctx.fill();
    }

    // 狀態小標記（滑行 / 減速 / 暈眩 / 破隱 / 減療）
    let iconStr = "";
    if (e.stunTimer > 0) iconStr += "💫";
    if (e.onSlip) iconStr += "🫧";
    if (e.slowTimer > 0) iconStr += "❄️";
    if (e.antiHealTimer > 0) iconStr += "💔";
    if (e.stealth && e.revealed) iconStr += "👁️";
    if (iconStr) {
      ctx.font = "12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(iconStr, 0, barY - 9);
    }

    ctx.restore();
  }

  function drawProjectiles(ctx, state) {
    ctx.save();
    for (const p of state.projectiles) {
      // 殘影尾跡
      if (p.trail && p.trail.length > 1) {
        for (let i = 1; i < p.trail.length; i++) {
          const a = p.trail[i - 1], b = p.trail[i];
          ctx.strokeStyle = p.color;
          ctx.globalAlpha = (i / p.trail.length) * 0.65;
          ctx.lineWidth = (i / p.trail.length) * (p.size || 6);
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#fff9e6";
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size || 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawBeams(ctx, state) {
    ctx.save();
    for (const b of state.beams) {
      ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
      ctx.strokeStyle = b.color;
      ctx.lineWidth = b.width || 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(b.x1, b.y1);
      if (b.jagged) {
        const mx = (b.x1 + b.x2) / 2 + (Math.random() - 0.5) * 20;
        const my = (b.y1 + b.y2) / 2 + (Math.random() - 0.5) * 20;
        ctx.lineTo(mx, my);
      }
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();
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
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * (1.25 - a * 0.75), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.r * a, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawAtmosphere(ctx, stage, time) {
    ctx.save();
    if (stage.id === "bathhouse") {
      // 澡堂柔和上升溫泉蒸氣
      for (let i = 0; i < 10; i++) {
        const sx = 110 + ((i * 137) % 580) + Math.sin(time * 0.8 + i) * 16;
        const sy = 760 - ((time * 24 + i * 75) % 520);
        const r = 24 + (i % 3) * 12;
        const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, r);
        g.addColorStop(0, "rgba(255, 255, 255, 0.13)");
        g.addColorStop(1, "rgba(255, 255, 255, 0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 古庭飄浮金塵微粒
      for (let i = 0; i < 14; i++) {
        const dx = ((i * 97 + time * 12) % MAP_W);
        const dy = ((i * 131 + Math.sin(time + i) * 28 + time * 8) % MAP_H);
        ctx.fillStyle = "rgba(255, 232, 152, 0.35)";
        ctx.beginPath();
        ctx.arc(dx, dy, 2.2 + (i % 2), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawFloatTexts(ctx, state) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const f of state.floatTexts) {
      const a = Math.min(1, (f.life / f.maxLife) * 1.4);
      ctx.globalAlpha = Math.max(0, a);
      const sc = f.big ? 1 + Math.max(0, (f.life / f.maxLife - 0.65) * 0.9) : 1;
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(sc, sc);
      ctx.font = `900 ${f.size || 15}px sans-serif`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "rgba(18, 20, 18, 0.92)";
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color || "#fffdf5";
      ctx.fillText(f.text, 0, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  return {
    preloadAll,
    getPortrait,
    render
  };
})();
