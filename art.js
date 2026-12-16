/* 《犬關羽：墨影塔防・武聖鍛煉錄》 v1.3.6 — 概念圖高清精靈引擎（內建自動去背＋自動裁切＋厚墨備援） */
window.DG = window.DG || {};

(function(DG) {
  let bgCanvas = null;
  const dogPortraitCache = {};
  const enemyPortraitCache = {};

  // =========================================================
  // 0. 高精角色圖片自動載入＋智慧邊緣去背引擎
  //    把生成的角色圖放進 GitHub 根目錄即可自動啟用（支援 .png 或 .jpg）：
  //    guanyu / zhaoyun / zhangfei / zhuge / lubu / liubei / boss_vet
  // =========================================================
  const SPRITE_KEYS = ['guanyu', 'zhaoyun', 'zhangfei', 'zhuge', 'lubu', 'liubei', 'boss_vet'];
  const sprites = {};

  // 邊緣 Flood-Fill 自動去白底＋自動緊密裁切：
  // 1) 若原本就是透明 PNG，只做緊密裁切；
  // 2) 若下載成白底 PNG/JPG，只會從四週邊界往內清除連通白底，
  //    完全不會傷到薩摩耶劉備或邊牧諸葛亮黑線框內的白色毛髮！
  function processSprite(img) {
    try {
      const maxDim = 256;
      const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));

      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, w, h);

      const imgData = ctx.getImageData(0, 0, w, h);
      const d = imgData.data;

      // 檢查四個角落是否為不透明淺白底
      const corners = [0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + (w - 1)) * 4];
      let whiteCorners = 0;
      for (const idx of corners) {
        if (d[idx + 3] > 220 && d[idx] > 232 && d[idx + 1] > 232 && d[idx + 2] > 232) {
          whiteCorners++;
        }
      }

      if (whiteCorners >= 2) {
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0, tail = 0;

        const isBgPixel = (p) => {
          const i = p * 4;
          const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
          if (a < 25) return true;
          const minC = Math.min(r, g, b);
          const maxC = Math.max(r, g, b);
          return minC > 224 && (maxC - minC) < 26;
        };

        const enqueue = (x, y) => {
          const p = y * w + x;
          if (!visited[p] && isBgPixel(p)) {
            visited[p] = 1;
            queue[tail++] = p;
          }
        };

        for (let x = 0; x < w; x++) { enqueue(x, 0); enqueue(x, h - 1); }
        for (let y = 0; y < h; y++) { enqueue(0, y); enqueue(w - 1, y); }

        while (head < tail) {
          const p = queue[head++];
          d[p * 4 + 3] = 0;
          const x = p % w, y = (p - x) / w;
          if (x > 0) enqueue(x - 1, y);
          if (x + 1 < w) enqueue(x + 1, y);
          if (y > 0) enqueue(x, y - 1);
          if (y + 1 < h) enqueue(x, y + 1);
        }

        // 柔化外圍 1px 白邊抗鋸齒
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const p = y * w + x;
            const i = p * 4;
            if (d[i + 3] === 0) continue;
            const hasTransNeighbor =
              d[(p - 1) * 4 + 3] === 0 || d[(p + 1) * 4 + 3] === 0 ||
              d[(p - w) * 4 + 3] === 0 || d[(p + w) * 4 + 3] === 0;
            if (hasTransNeighbor) {
              const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
              if (lum > 185) {
                d[i + 3] = Math.round(d[i + 3] * Math.max(0.1, (240 - lum) / 60));
              }
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

      // 緊密裁切透明邊界，讓角色在塔座上比例飽滿統一
      let minX = w, minY = h, maxX = 0, maxY = 0;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (d[(y * w + x) * 4 + 3] > 28) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX <= minX || maxY <= minY) return img;

      const cw = maxX - minX + 1;
      const ch = maxY - minY + 1;
      const side = Math.max(cw, ch) + 8;
      const out = document.createElement('canvas');
      out.width = side;
      out.height = side;
      const octx = out.getContext('2d');
      octx.drawImage(c, minX, minY, cw, ch, (side - cw) / 2, (side - ch) / 2, cw, ch);
      return out;
    } catch (e) {
      // 若跨域或安全限制無法讀取像素，直接回傳原圖
      return img;
    }
  }

  function loadSingleSprite(key, exts, idx) {
    if (idx >= exts.length) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth > 0) {
        sprites[key] = processSprite(img);
        Object.keys(dogPortraitCache).forEach(k => {
          if (k.startsWith(key + '_')) delete dogPortraitCache[k];
        });
        if (enemyPortraitCache[key]) delete enemyPortraitCache[key];
        window.dispatchEvent(new CustomEvent('dg-sprites-updated', { detail: { key } }));
      }
    };
    img.onerror = () => loadSingleSprite(key, exts, idx + 1);
    img.src = `${key}.${exts[idx]}?v=1.3.6`;
  }

  SPRITE_KEYS.forEach(key => loadSingleSprite(key, ['png', 'jpg', 'jpeg', 'webp'], 0));

  function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function mulberry32(seed) {
    let a = seed;
    return function() {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // =========================================================
  // 1. 離屏 2x 預繪：概念圖同款國風水墨石板庭院
  // =========================================================
  function buildBackground() {
    if (bgCanvas) return bgCanvas;
    const W = DG.WORLD_W, H = DG.WORLD_H;
    const c = document.createElement('canvas');
    c.width = W * 2;
    c.height = H * 2;
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);
    const rand = mulberry32(20261216);

    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1e2723');
    g.addColorStop(0.5, '#26312b');
    g.addColorStop(1, '#18201d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 溫潤青灰石磚＋深墨石縫＋青苔裂紋
    const bh = 46, bw = 68;
    for (let row = 0; row * bh < H; row++) {
      const y = row * bh;
      const offset = (row % 2) * (bw / 2);
      for (let x = -offset; x < W; x += bw) {
        const shade = (rand() - 0.5) * 16;
        const r = Math.round(44 + shade), gr = Math.round(54 + shade), b = Math.round(48 + shade);
        ctx.fillStyle = `rgb(${r},${gr},${b})`;
        ctx.fillRect(x + 1.6, y + 1.6, bw - 3.2, bh - 3.2);
        ctx.fillStyle = 'rgba(255, 245, 220, 0.045)';
        ctx.fillRect(x + 2, y + 2, bw - 4, 2.2);
        if (rand() < 0.24) {
          ctx.strokeStyle = 'rgba(12, 16, 14, 0.42)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          const cx = x + 12 + rand() * 38, cy = y + 10 + rand() * 24;
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + (rand() - 0.5) * 20, cy + (rand() - 0.5) * 15);
          ctx.stroke();
        }
      }
    }

    const mossSpots = [
      [58, 130, 64], [735, 165, 68], [95, 815, 76], [715, 790, 64],
      [395, 255, 44], [412, 620, 56], [640, 220, 48], [150, 460, 52]
    ];
    mossSpots.forEach(([mx, my, mr]) => {
      const mg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      mg.addColorStop(0, 'rgba(56, 122, 82, 0.4)');
      mg.addColorStop(0.6, 'rgba(34, 86, 58, 0.18)');
      mg.addColorStop(1, 'rgba(34, 86, 58, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    });

    // 中央錦鯉荷花池
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(400, 442, 178, 62, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#334039'; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = '#121815'; ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(400, 442, 168, 55, 0, 0, Math.PI * 2);
    const pg = ctx.createRadialGradient(400, 434, 14, 400, 442, 172);
    pg.addColorStop(0, '#237a6a');
    pg.addColorStop(0.55, '#134c43');
    pg.addColorStop(0.9, '#0b2d28');
    pg.addColorStop(1, '#071c19');
    ctx.fillStyle = pg; ctx.fill();

    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const sx = 400 + Math.cos(a) * 172, sy = 442 + Math.sin(a) * 58;
      ctx.fillStyle = i % 2 === 0 ? '#55645c' : '#3f4c45';
      ctx.beginPath(); ctx.ellipse(sx, sy, 8, 5, a, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(10,14,12,0.55)'; ctx.lineWidth = 1; ctx.stroke();
    }

    const lotuses = [[285, 438, 18, true], [316, 456, 13, false], [496, 430, 19, true], [524, 452, 14, false], [358, 412, 11, false]];
    lotuses.forEach(([lx, ly, lr, hasFlower]) => {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath(); ctx.arc(lx + 2, ly + 3, lr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#257c53';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.arc(lx, ly, lr, 0.25, Math.PI * 2 - 0.2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#123826'; ctx.lineWidth = 1.4; ctx.stroke();
      if (hasFlower) {
        for (let p = 0; p < 6; p++) {
          ctx.save();
          ctx.translate(lx - 2, ly - 2);
          ctx.rotate((p / 6) * Math.PI * 2);
          ctx.fillStyle = p % 2 === 0 ? '#f9a8d4' : '#fce7f3';
          ctx.beginPath(); ctx.ellipse(5, 0, 5.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(lx - 2, ly - 2, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();

    // S 型青石古道
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0c110f'; ctx.lineWidth = 74; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = '#475049'; ctx.lineWidth = 62; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = '#626b61'; ctx.lineWidth = 48; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = '#737c70'; ctx.lineWidth = 36; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = 'rgba(236, 196, 108, 0.38)'; ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 16]); tracePath(ctx, DG.PATH); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();

    // 朱紅古橋
    drawBridge(ctx, 344, 334, 112, 62);
    drawBridge(ctx, 344, 484, 112, 62);

    // 上方盤龍雕柱・墨影山門
    ctx.save();
    ctx.fillStyle = '#2d3832';
    ctx.fillRect(14, 14, 286, 36); ctx.fillRect(500, 14, 286, 36);
    ctx.fillStyle = '#183a32';
    ctx.fillRect(10, 10, 294, 14); ctx.fillRect(496, 10, 294, 14);

    ctx.fillStyle = '#38423c'; ctx.fillRect(306, 52, 188, 28);
    ctx.fillStyle = '#1d2522'; ctx.fillRect(310, 18, 180, 56);
    [322, 478].forEach(px => {
      ctx.fillStyle = '#5c665f'; ctx.fillRect(px - 10, 26, 20, 50);
      ctx.strokeStyle = '#e2b659'; ctx.lineWidth = 1.6; ctx.strokeRect(px - 10, 26, 20, 50);
    });
    ctx.fillStyle = '#133a32';
    ctx.beginPath();
    ctx.moveTo(266, 38); ctx.quadraticCurveTo(400, -2, 534, 38);
    ctx.lineTo(514, 54); ctx.quadraticCurveTo(400, 24, 286, 54);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#f0c86d'; ctx.lineWidth = 2.2; ctx.stroke();

    ctx.fillStyle = '#2e1912';
    rr(ctx, 344, 31, 112, 26, 4); ctx.fill();
    ctx.strokeStyle = '#f5d078'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fce5a2';
    ctx.font = '900 14px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('墨 影 山 門', 400, 44.5);
    ctx.restore();

    // 下方武聖肉乾八卦祭壇
    ctx.save();
    const ag = ctx.createRadialGradient(400, 930, 8, 400, 930, 82);
    ag.addColorStop(0, 'rgba(245, 208, 120, 0.5)');
    ag.addColorStop(0.55, 'rgba(31, 122, 92, 0.25)');
    ag.addColorStop(1, 'rgba(212, 166, 74, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath(); ctx.arc(400, 930, 82, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#24372f';
    drawOctagon(ctx, 400, 930, 46); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#e5bc66'; ctx.stroke();

    ctx.fillStyle = '#15251f';
    ctx.beginPath(); ctx.arc(400, 930, 35, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = '#34d399'; ctx.stroke();

    ctx.font = '26px serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🍖', 400, 924);
    ctx.fillStyle = '#fce5a2';
    ctx.font = '900 12px "Noto Sans TC", sans-serif';
    ctx.fillText('武聖祭壇', 400, 954);
    ctx.restore();

    // 四角暖光石燈籠
    const lanterns = [[64, 88], [736, 88], [64, 906], [736, 906]];
    lanterns.forEach(([lx, ly]) => {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(lx + 3, ly + 15, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#47524c';
      rr(ctx, lx - 13, ly - 13, 26, 26, 4); ctx.fill();
      ctx.strokeStyle = '#141a17'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#ffe58f';
      ctx.beginPath(); ctx.arc(lx, ly, 7.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 1.5; ctx.stroke();
    });

    const vig = ctx.createRadialGradient(W / 2, H / 2, W * 0.36, W / 2, H / 2, H * 0.68);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 10, 9, 0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);

    bgCanvas = c;
    return c;
  }

  function tracePath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  }

  function drawOctagon(ctx, cx, cy, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
  }

  function drawBridge(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
    ctx.fillRect(x + 4, y + 7, w, h);
    ctx.fillStyle = '#68271f';
    ctx.fillRect(x, y, w, h);
    for (let px = x + 5; px < x + w - 5; px += 12) {
      ctx.fillStyle = (px % 24 === 5) ? '#843429' : '#772d23';
      ctx.fillRect(px, y + 5, 9, h - 10);
    }
    [y - 4, y + h - 4].forEach(ry => {
      ctx.fillStyle = '#a83b2e';
      ctx.fillRect(x - 5, ry, w + 10, 8);
      ctx.strokeStyle = '#e5bc66'; ctx.lineWidth = 1.5;
      ctx.strokeRect(x - 5, ry, w + 10, 8);
      [x - 2, x + w / 2, x + w + 2].forEach(px => {
        ctx.fillStyle = '#f5d078';
        ctx.beginPath(); ctx.arc(px, ry + 4, 3.8, 0, Math.PI * 2); ctx.fill();
      });
    });
    ctx.restore();
  }

  DG.drawEnvironment = function(ctx, time) {
    const bg = buildBackground();
    ctx.drawImage(bg, 0, 0, DG.WORLD_W, DG.WORLD_H);

    // 荷花池水波
    ctx.save();
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.16)';
    ctx.lineWidth = 1.2;
    for (let r = 0; r < 2; r++) {
      const phase = (time * 0.4 + r * 0.5) % 1;
      ctx.globalAlpha = (1 - phase) * 0.36;
      ctx.beginPath();
      ctx.ellipse(360 + r * 85, 446 - r * 8, 12 + phase * 38, 5 + phase * 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 3 條游動錦鯉
    for (let k = 0; k < 3; k++) {
      const ang = time * (0.42 + k * 0.1) + k * 2.1;
      const rx = 74 + k * 24, ry = 18 + k * 7;
      const kx = 400 + Math.cos(ang) * rx, ky = 442 + Math.sin(ang) * ry;
      const dir = Math.atan2(Math.cos(ang) * ry, -Math.sin(ang) * rx);
      const wag = Math.sin(time * 9 + k * 2) * 3;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(dir);
      ctx.fillStyle = 'rgba(255, 245, 225, 0.55)';
      ctx.beginPath(); ctx.ellipse(2, -6, 4, 2, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(2, 6, 4, 2, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = k === 0 ? '#f97316' : k === 1 ? '#fff7ed' : '#ef4444';
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 4.4, 0, 0, Math.PI * 2); ctx.fill();
      if (k === 1) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(3, -1, 2.5, 0, Math.PI * 2); ctx.arc(-3, 1, 2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.beginPath();
      ctx.moveTo(-9, 0); ctx.lineTo(-17, -4.5 + wag); ctx.lineTo(-17, 4.5 + wag); ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // 石燈籠暖光
    const pulse = 0.27 + Math.sin(time * 3.1) * 0.06;
    [[64, 88], [736, 88], [64, 906], [736, 906]].forEach(([lx, ly]) => {
      const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 82);
      lg.addColorStop(0, `rgba(255, 212, 116, ${pulse})`);
      lg.addColorStop(0.5, `rgba(255, 175, 70, ${pulse * 0.35})`);
      lg.addColorStop(1, 'rgba(255, 175, 70, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lx, ly, 82, 0, Math.PI * 2); ctx.fill();
    });

    // 水墨金塵微粒
    ctx.save();
    for (let i = 0; i < 16; i++) {
      const mx = ((i * 97 + time * (10 + (i % 4) * 4)) % (DG.WORLD_W - 40)) + 20;
      const my = ((i * 131 + Math.sin(time * 0.9 + i) * 35 + time * 7) % (DG.WORLD_H - 60)) + 30;
      const alpha = 0.22 + Math.sin(time * 2.5 + i) * 0.16;
      ctx.fillStyle = i % 3 === 0 ? `rgba(110, 231, 183, ${alpha})` : `rgba(253, 224, 71, ${alpha})`;
      ctx.beginPath(); ctx.arc(mx, my, 1.5 + (i % 2), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    drawBambooCluster(ctx, 790, 14, time, 1);
    drawBambooCluster(ctx, 10, 26, time + 1.5, -1);
  };

  function drawBambooCluster(ctx, x, y, time, dir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.rotate(Math.sin(time * 1.3) * 0.045);
    ctx.fillStyle = 'rgba(18, 58, 42, 0.8)';
    for (let i = 0; i < 5; i++) {
      ctx.save();
      ctx.rotate(0.42 + i * 0.24);
      ctx.beginPath(); ctx.ellipse(-52, 0, 48, 7.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // =========================================================
  // 2. 八角翡翠建塔石座
  // =========================================================
  DG.drawPad = function(ctx, pad, isSelected, hasTower, time) {
    ctx.save();
    ctx.translate(pad.x, pad.y);

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(0, 8, 33, 24, 0, 0, Math.PI * 2); ctx.fill();

    drawOctagon(ctx, 0, 0, 31);
    const pg = ctx.createRadialGradient(-6, -8, 4, 0, 0, 32);
    pg.addColorStop(0, hasTower ? '#265847' : '#2d6a54');
    pg.addColorStop(1, hasTower ? '#112a21' : '#143328');
    ctx.fillStyle = pg; ctx.fill();
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.strokeStyle = isSelected ? '#fde047' : '#d4a64a'; ctx.stroke();

    ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.strokeStyle = hasTower ? 'rgba(52, 211, 153, 0.35)' : 'rgba(110, 231, 183, 0.58)';
    ctx.lineWidth = 1.4; ctx.stroke();

    if (!hasTower) {
      const a = 0.65 + Math.sin(time * 3.2 + pad.id) * 0.28;
      ctx.strokeStyle = `rgba(167, 243, 208, ${a})`;
      ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, 0); ctx.lineTo(9, 0);
      ctx.moveTo(0, -9); ctx.lineTo(0, 9);
      ctx.stroke();
    }

    if (isSelected) {
      ctx.rotate(time * 1.6);
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath(); ctx.arc(0, 0, 38, -0.34, 0.34); ctx.stroke();
      }
    }
    ctx.restore();
  };

  // =========================================================
  // 3. 戰場犬將渲染：優先繪製概念圖高清精靈，未上傳則用厚墨水墨模型備援
  // =========================================================
  DG.drawDogTower = function(ctx, tower, time, frenzy, hasTrueSight) {
    const def = DG.DOGS[tower.type];
    const lv = tower.lv;
    const recoil = tower.animRecoil || 0;
    const aimAngle = tower.aimAngle || 0;
    const seed = tower.padId * 1.7;

    ctx.save();
    ctx.translate(tower.x, tower.y);

    // 反隱真視八卦陣紋
    if (hasTrueSight) {
      ctx.save();
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.65)';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.rotate(time * 0.9);
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 主公灑肉乾狂熱光環
    if (frenzy) {
      ctx.beginPath();
      ctx.arc(0, 0, 37 + Math.sin(time * 10) * 3, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.9)';
      ctx.lineWidth = 2.8;
      ctx.stroke();
    }

    // Lv.3+ 專屬護身氣場
    if (lv >= 3) {
      const auraR = lv >= 5 ? 38 : 31;
      const ag = ctx.createRadialGradient(0, -4, 8, 0, -4, auraR);
      ag.addColorStop(0, def.color + '00');
      ag.addColorStop(0.7, def.color + (lv >= 5 ? '48' : '2a'));
      ag.addColorStop(1, def.color + '00');
      ctx.fillStyle = ag;
      ctx.beginPath(); ctx.arc(0, -4, auraR, 0, Math.PI * 2); ctx.fill();
    }

    // 腳底厚實接觸影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
    ctx.beginPath(); ctx.ellipse(0, 21, 24, 9, 0, 0, Math.PI * 2); ctx.fill();

    const sprite = sprites[tower.type];
    if (sprite) {
      // ★ 渲染概念圖高清精靈（自帶呼吸微動、攻擊前衝擠壓與面向轉向）
      const bob = Math.sin(time * 3.5 + seed) * 2.1;
      const facingRight = Math.cos(aimAngle) > 0.18;
      // 預設立繪兵器偏左，往右打時自動水平鏡像讓武器指向敵軍
      const flipX = (tower.type === 'guanyu' || tower.type === 'zhaoyun' || tower.type === 'lubu' || tower.type === 'zhuge')
        ? (facingRight ? -1 : 1)
        : (Math.cos(aimAngle) < -0.18 ? -1 : 1);
      const lungeX = recoil * Math.cos(aimAngle) * 7.5;
      const lungeY = recoil * Math.sin(aimAngle) * 4.5;
      const squashX = 1 + recoil * 0.13;
      const squashY = 1 - recoil * 0.09;
      const size = lv >= 5 ? 88 : lv >= 3 ? 82 : 76;

      ctx.save();
      ctx.translate(lungeX, -11 + bob + lungeY);
      ctx.scale(flipX * squashX, squashY);
      if (lv >= 5 || frenzy) {
        ctx.shadowColor = frenzy ? '#facc15' : def.color;
        ctx.shadowBlur = 12;
      }
      ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
      ctx.restore();
    } else {
      renderFallbackDogModel(ctx, tower.type, { lv, time, recoil, aimAngle, seed, isPortrait: false });
    }

    // Lv.5 環繞翡翠／神兵靈刃（概念圖同款特效）
    if (lv >= 5) {
      const count = tower.type === 'guanyu' ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const a = time * 3.0 + (i / count) * Math.PI * 2;
        const ox = Math.cos(a) * 36;
        const oy = Math.sin(a) * 15 - 6;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = def.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(7, 0); ctx.lineTo(-4.5, -2.8); ctx.lineTo(-4.5, 2.8);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    // 等級金框徽章
    ctx.fillStyle = '#0e1613';
    rr(ctx, -17, 15, 34, 13.5, 6); ctx.fill();
    ctx.strokeStyle = lv >= 5 ? '#fef08a' : '#d4a64a';
    ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = lv >= 5 ? '#fde047' : '#f8e6b8';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`Lv.${lv}`, 0, 22);

    if (hasTrueSight) {
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath(); ctx.arc(22, -24, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1.4; ctx.stroke();
      ctx.font = '10px sans-serif';
      ctx.fillText('👁', 22, -23.5);
    }

    ctx.restore();
  };

  // =========================================================
  // 3B. 厚墨描邊賽璐璐備援模型（未放 PNG 時也緊貼概念圖風格）
  // =========================================================
  const INK = '#16110e';

  function renderFallbackDogModel(ctx, type, opts) {
    const lv = opts.lv || 1;
    const time = opts.time || 0;
    const recoil = opts.recoil || 0;
    const aimAngle = opts.aimAngle != null ? opts.aimAngle : 0;
    const isPortrait = !!opts.isPortrait;

    const bob = isPortrait ? 0 : Math.sin(time * 3.4 + (opts.seed || 0)) * 1.6;
    const tailWag = Math.sin(time * 7.5 + (opts.seed || 0)) * 0.28;
    const facingLeft = !isPortrait && Math.cos(aimAngle) < -0.15;

    ctx.save();
    if (!isPortrait) {
      const sc = 1 + recoil * 0.12;
      ctx.translate(0, bob);
      ctx.scale(sc, 2 - sc);
    }
    if (facingLeft) ctx.scale(-1, 1);

    drawDogTail(ctx, type, tailWag);

    if (lv >= 3 || type === 'guanyu' || type === 'lubu' || type === 'zhuge') {
      const sway = Math.sin(time * 4.5 + (opts.seed || 0)) * 3;
      ctx.fillStyle = type === 'guanyu' ? '#14604c' :
                      type === 'zhaoyun' ? '#1d4ed8' :
                      type === 'zhangfei' ? '#881c1c' :
                      type === 'zhuge' ? '#1e3a8a' :
                      type === 'lubu' ? '#9f1239' : '#b45309';
      ctx.beginPath();
      ctx.moveTo(-13, 0); ctx.quadraticCurveTo(-24, 10, -21 + sway, 22);
      ctx.lineTo(15 + sway * 0.4, 20); ctx.quadraticCurveTo(18, 9, 13, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
    }

    drawDogArmor(ctx, type, lv);
    if (type === 'guanyu') drawHeadGuanyu(ctx, time, lv);
    else if (type === 'zhaoyun') drawHeadZhaoyun(ctx, lv);
    else if (type === 'zhangfei') drawHeadZhangfei(ctx, lv);
    else if (type === 'zhuge') drawHeadZhuge(ctx, time, lv);
    else if (type === 'lubu') drawHeadLubu(ctx, time, lv);
    else drawHeadLiubei(ctx, lv);
    drawDogWeapon(ctx, type, lv, recoil, time, isPortrait);

    ctx.restore();
  }

  function drawDogTail(ctx, type, wag) {
    ctx.save();
    ctx.translate(-14, 11);
    ctx.rotate(-0.4 + wag);
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    if (type === 'guanyu') {
      ctx.fillStyle = '#5c4033'; ctx.beginPath(); ctx.arc(-5, -3, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (type === 'zhaoyun') {
      ctx.fillStyle = '#eab354'; ctx.beginPath(); ctx.ellipse(-7, -3, 9, 4, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (type === 'zhangfei') {
      ctx.strokeStyle = '#d26928'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-4, -6, 6, 0.2, Math.PI * 1.45); ctx.stroke();
    } else if (type === 'zhuge') {
      ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.ellipse(-7, -2, 8.5, 3.6, -0.3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (type === 'lubu') {
      ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(-3, -1, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.arc(-6, -6, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  function drawDogArmor(ctx, type, lv) {
    const bodyCol = type === 'guanyu' ? '#1c6b50' :
                    type === 'zhaoyun' ? '#475569' :
                    type === 'zhangfei' ? '#7a2020' :
                    type === 'zhuge' ? '#1e40af' :
                    type === 'lubu' ? '#5e172c' : '#b7791f';
    const trimCol = lv >= 5 ? '#fef08a' : '#e5bc66';
    const pawCol = type === 'guanyu' ? '#634435' :
                   type === 'zhaoyun' ? '#f2be63' :
                   type === 'zhangfei' ? '#d97332' :
                   type === 'zhuge' ? '#f8fafc' :
                   type === 'lubu' ? '#fff7ed' : '#ffffff';

    ctx.fillStyle = pawCol; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(-7, 19, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(7, 19, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    const ag = ctx.createLinearGradient(-14, 2, 14, 18);
    ag.addColorStop(0, bodyCol); ag.addColorStop(1, '#121917');
    ctx.fillStyle = ag;
    rr(ctx, -14, 1, 28, 17, 7); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();

    ctx.strokeStyle = trimCol; ctx.lineWidth = 1.4;
    rr(ctx, -11, 3.5, 22, 12, 5); ctx.stroke();

    ctx.fillStyle = '#2a1c14'; ctx.fillRect(-13, 11, 26, 4);
    ctx.fillStyle = trimCol; ctx.beginPath(); ctx.arc(0, 13, 3.4, 0, Math.PI * 2); ctx.fill();

    const shR = lv >= 3 ? 6.8 : 5.2;
    [-13, 13].forEach(sx => {
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.arc(sx, 5, shR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.strokeStyle = trimCol; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(sx, 5, shR - 1.8, 0, Math.PI * 2); ctx.stroke();
    });
  }

  function drawHeadGuanyu(ctx, time, lv) {
    const sway = Math.sin(time * 4) * 3;
    ctx.fillStyle = '#1a6e5b'; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-12, -16); ctx.quadraticCurveTo(-25, -10, -26 + sway, 4);
    ctx.lineTo(-15 + sway * 0.5, 2); ctx.quadraticCurveTo(-15, -8, -8, -14);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#5a3d2f';
    [[-14,-7,7],[-15,-1,5.5],[14,-7,7],[15,-1,5.5]].forEach(([x,y,r]) => {
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });

    const fg = ctx.createRadialGradient(-3, -11, 3, 0, -8, 16);
    fg.addColorStop(0, '#855c47'); fg.addColorStop(1, '#4f3528');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#1b735e';
    ctx.beginPath(); ctx.arc(0, -15, 14.8, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#145244';
    ctx.beginPath(); ctx.arc(0, -28, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#cc3232';
    rr(ctx, -15, -18, 30, 5.5, 2.5); ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.moveTo(0, -27); ctx.lineTo(6.5, -18.5); ctx.lineTo(0, -15); ctx.lineTo(-6.5, -18.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath(); ctx.moveTo(0, -24.5); ctx.lineTo(4, -18.5); ctx.lineTo(0, -16.5); ctx.lineTo(-4, -18.5); ctx.closePath(); ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-5.5, -10, 3.6, 2.5, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5.5, -10, 3.6, 2.5, 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#140c08';
    ctx.beginPath(); ctx.arc(-3.9, -10, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(7.1, -10, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(-2, -11.5); ctx.moveTo(2, -11.5); ctx.lineTo(9, -12); ctx.stroke();

    ctx.fillStyle = '#1a120e';
    ctx.beginPath(); ctx.ellipse(0, -5.5, 3, 2.2, 0, 0, Math.PI * 2); ctx.fill();

    const beardSway = Math.sin(time * 3.8) * 1.8;
    ctx.fillStyle = '#151515';
    ctx.beginPath();
    ctx.moveTo(-11, -3); ctx.quadraticCurveTo(-13, 10, -4 + beardSway, 17);
    ctx.quadraticCurveTo(0, 21, 5 + beardSway, 17); ctx.quadraticCurveTo(13, 10, 11, -3);
    ctx.quadraticCurveTo(0, 1, -11, -3); ctx.closePath(); ctx.fill();
    if (lv >= 5) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.9)';
      ctx.beginPath(); ctx.arc(7.2, -10, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawHeadZhaoyun(ctx, lv) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillStyle = '#c9882b';
    ctx.beginPath(); ctx.ellipse(-14, -4, 5.5, 11.5, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(14, -4, 5.5, 11.5, -0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const fg = ctx.createRadialGradient(-2, -11, 3, 0, -8, 16);
    fg.addColorStop(0, '#fbd38d'); fg.addColorStop(1, '#d99635');
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(0, -3, 7.5, 5.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath(); ctx.moveTo(-11, -18); ctx.lineTo(-6, -24); ctx.lineTo(0, -29); ctx.lineTo(6, -24); ctx.lineTo(11, -18); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(0, -21, 2.8, 0, Math.PI * 2); ctx.fill();
    drawExpressiveEyes(ctx, -5.5, 5.5, -10, '#1e293b', true);
    ctx.fillStyle = '#1e293b'; ctx.beginPath(); ctx.ellipse(0, -5, 3, 2.2, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawHeadZhangfei(ctx, lv) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    [[-1], [1]].forEach(([s]) => {
      ctx.fillStyle = '#c85e22';
      ctx.beginPath(); ctx.moveTo(s * 13, -14); ctx.lineTo(s * 15, -28); ctx.lineTo(s * 4, -19); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fde6c4';
      ctx.beginPath(); ctx.moveTo(s * 11, -15); ctx.lineTo(s * 13, -24); ctx.lineTo(s * 6, -18); ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = '#d46a29'; ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff1d6'; ctx.beginPath(); ctx.ellipse(0, -2.5, 11.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7f1d1d'; ctx.fillRect(-12, -20, 24, 4);
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(0, -18, 3.2, 0, Math.PI * 2); ctx.fill();
    drawExpressiveEyes(ctx, -5.5, 5.5, -8.5, '#111827', false);
    ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, -13.5); ctx.lineTo(-2.5, -10.5); ctx.moveTo(10, -13.5); ctx.lineTo(2.5, -10.5); ctx.stroke();
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(0, -5, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#991b1b'; ctx.beginPath(); ctx.ellipse(0, -0.5, 4.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawHeadZhuge(ctx, time, lv) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(-18, -23); ctx.lineTo(-5, -19); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, -14); ctx.lineTo(18, -23); ctx.lineTo(5, -19); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(0, -2, 8.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-3, -19); ctx.lineTo(3, -19); ctx.lineTo(5, -5); ctx.lineTo(-5, -5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1d4ed8'; rr(ctx, -10, -28, 20, 12, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5d078'; ctx.fillRect(-13, -18, 26, 3.5);
    drawExpressiveEyes(ctx, -5.5, 5.5, -9, '#38bdf8', true);
    ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.ellipse(0, -4.5, 2.8, 2, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawHeadLubu(ctx, time, lv) {
    const plumeSway = Math.sin(time * 4.2) * 4;
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, -24); ctx.bezierCurveTo(-18, -38, -30, -32 + plumeSway, -34, -18 + plumeSway);
    ctx.moveTo(3, -24); ctx.bezierCurveTo(18, -38, 30, -32 - plumeSway, 34, -18 - plumeSway);
    ctx.stroke();

    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    [[-1, -0.32], [1, 0.32]].forEach(([s, rot]) => {
      ctx.save(); ctx.translate(s * 12, -19); ctx.rotate(rot);
      ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 12.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef3c7'; ctx.beginPath(); ctx.ellipse(0, 1, 3.8, 8.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });
    ctx.fillStyle = '#ea8a1e'; ctx.beginPath(); ctx.arc(0, -8, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.ellipse(0, -2, 8.5, 6.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-2.5, -16, 5, 11);
    ctx.fillStyle = '#fbbf24'; rr(ctx, -6.5, -25, 13, 8, 2); ctx.fill(); ctx.stroke();
    drawExpressiveEyes(ctx, -5.5, 5.5, -9, '#b91c1c', false);
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(0, -4.5, 2.8, 2, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawHeadLiubei(ctx, lv) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.fillStyle = '#f1f5f9'; ctx.beginPath(); ctx.arc(0, -4, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    [[-1], [1]].forEach(([s]) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(s * 12, -15); ctx.lineTo(s * 11, -27); ctx.lineTo(s * 3, -19); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fecdd3';
      ctx.beginPath(); ctx.moveTo(s * 10, -16); ctx.lineTo(s * 10, -23); ctx.lineTo(s * 5, -18); ctx.closePath(); ctx.fill();
    });
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f59e0b'; rr(ctx, -8, -24, 16, 6.5, 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-5.5, -9, 3.2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(5.5, -9, 3.2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.ellipse(0, -5, 2.8, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.ellipse(0, -0.5, 3.6, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawExpressiveEyes(ctx, lx, rx, y, color, bright) {
    [lx, rx].forEach(ex => {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex, y, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(ex, y, 2.2, 0, Math.PI * 2); ctx.fill();
      if (bright) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex - 0.8, y - 0.8, 0.9, 0, Math.PI * 2); ctx.fill(); }
    });
  }

  function drawDogWeapon(ctx, type, lv, recoil, time, isPortrait) {
    ctx.save();
    const swing = isPortrait ? 0 : recoil * 0.95;
    if (type === 'guanyu') {
      ctx.translate(15, 6); ctx.rotate(-0.35 + swing);
      ctx.strokeStyle = '#78350f'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -18); ctx.stroke();
      ctx.fillStyle = '#f5d078'; ctx.beginPath(); ctx.arc(0, -14, 4, 0, Math.PI * 2); ctx.fill();
      const bg = ctx.createLinearGradient(0, -32, 14, -14);
      bg.addColorStop(0, '#a7f3d0'); bg.addColorStop(0.5, '#10b981'); bg.addColorStop(1, '#065f46');
      ctx.fillStyle = bg; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-1, -15); ctx.quadraticCurveTo(13, -20, 8, -34); ctx.quadraticCurveTo(1, -28, -2, -16); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (type === 'zhaoyun') {
      ctx.translate(14 + recoil * 10, 5); ctx.rotate(0.25);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(14, -18); ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(10, -13, 3.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(19, -25); ctx.lineTo(10, -17); ctx.lineTo(14, -13); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (type === 'zhangfei') {
      ctx.translate(15, 6); ctx.rotate(-0.2 + swing * 1.1);
      ctx.strokeStyle = '#27272a'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -14); ctx.stroke();
      ctx.strokeStyle = '#f87171'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.quadraticCurveTo(5, -19, 0, -23); ctx.quadraticCurveTo(-5, -27, 1, -33); ctx.stroke();
    } else if (type === 'zhuge') {
      ctx.translate(14, 7); ctx.rotate(Math.sin(time * 4) * 0.16 + swing * 0.5);
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(2, -4); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(4, -10, 8.5, 11, 0.25, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (type === 'lubu') {
      ctx.translate(15, 6); ctx.rotate(-0.25 + swing);
      ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 15); ctx.lineTo(0, -26); ctx.stroke();
      ctx.fillStyle = '#f43f5e'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(3.5, -22); ctx.lineTo(-3.5, -22); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(4, -21, 6, -1.2, 1.2); ctx.stroke();
      ctx.beginPath(); ctx.arc(-4, -21, 6, Math.PI - 1.2, Math.PI + 1.2); ctx.stroke();
    } else {
      ctx.translate(14, 7); ctx.rotate(-0.3 + swing * 0.7);
      ctx.fillStyle = '#f59e0b'; ctx.fillRect(-1.5, -2, 3, 9);
      ctx.fillStyle = '#d97706'; ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
      rr(ctx, -4, -16, 8, 15, 3); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  // =========================================================
  // 4. 高解析 UI 武將頭像 & 敵軍頭像生成器（自動套用去背後高清精靈）
  // =========================================================
  DG.getDogPortrait = function(type, lv = 1) {
    const tier = lv >= 5 ? 5 : lv >= 3 ? 3 : 1;
    const key = `${type}_${tier}`;
    if (dogPortraitCache[key]) return dogPortraitCache[key];

    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const def = DG.DOGS[type];

    const bg = ctx.createRadialGradient(64, 52, 10, 64, 64, 72);
    bg.addColorStop(0, tier >= 5 ? '#2e5240' : '#1f3930');
    bg.addColorStop(1, '#0d1613');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 128);

    const aura = ctx.createRadialGradient(64, 60, 4, 64, 60, 58);
    aura.addColorStop(0, def.color + '55');
    aura.addColorStop(1, def.color + '00');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(64, 60, 58, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = tier >= 5 ? 'rgba(253, 224, 71, 0.75)' : 'rgba(212, 166, 74, 0.45)';
    ctx.lineWidth = tier >= 5 ? 2.8 : 2;
    ctx.beginPath(); ctx.arc(64, 64, 55, 0, Math.PI * 2); ctx.stroke();

    const sprite = sprites[type];
    if (sprite) {
      ctx.save();
      ctx.beginPath(); ctx.arc(64, 64, 53, 0, Math.PI * 2); ctx.clip();
      ctx.drawImage(sprite, 6, 6, 116, 116);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(60, 74);
      ctx.scale(1.88, 1.88);
      renderFallbackDogModel(ctx, type, { lv: tier, time: 0.4, recoil: 0, aimAngle: 0, isPortrait: true });
      ctx.restore();
    }

    const url = c.toDataURL('image/png');
    dogPortraitCache[key] = url;
    return url;
  };

  DG.getEnemyPortrait = function(type) {
    if (enemyPortraitCache[type]) return enemyPortraitCache[type];
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d');

    const bg = ctx.createRadialGradient(48, 44, 6, 48, 48, 52);
    bg.addColorStop(0, '#2c2238'); bg.addColorStop(1, '#111418');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 96, 96);

    const def = DG.ENEMIES[type];
    const mock = {
      type, isBoss: !!def.isBoss, x: 0, y: 0, prog: 0,
      hp: 100, maxHp: 100,
      shield: def.shieldRatio ? 80 : 0, maxShield: def.shieldRatio ? 80 : 0,
      stealth: false, revealedTimer: 1, healPulse: 0, hitFlash: 0, slowTimer: 0, stunTimer: 0,
      radius: def.radius
    };

    ctx.save();
    ctx.translate(48, 54);
    ctx.scale(1.22, 1.22);
    drawEnemyBody(ctx, mock, 0, false);
    ctx.restore();

    const url = c.toDataURL('image/png');
    enemyPortraitCache[type] = url;
    return url;
  };

  // =========================================================
  // 5. 概念圖風格敵軍繪製（含蜘蛛機械長腳指甲剪、高清墨影魔王）
  // =========================================================
  function drawEnemyBody(ctx, e, time, showBars = true) {
    const flash = e.hitFlash > 0;
    const r = e.radius;
    const hop = Math.abs(Math.sin(time * 7 + (e.prog || 0) * 0.08)) * 3;
    ctx.translate(0, -hop);

    if (e.type === 'boss_vet' && sprites.boss_vet && !flash) {
      const aura = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 1.65);
      aura.addColorStop(0, 'rgba(168, 85, 247, 0.58)');
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2); ctx.fill();
      const sz = r * 2.95;
      ctx.drawImage(sprites.boss_vet, -sz / 2, -sz / 2 - 8, sz, sz);
    } else if (e.type === 'slime') {
      const sg = ctx.createRadialGradient(-5, -4, 2, 0, 2, r);
      sg.addColorStop(0, flash ? '#ffffff' : '#fce7f3');
      sg.addColorStop(0.65, flash ? '#ffffff' : '#f472b6');
      sg.addColorStop(1, flash ? '#ffffff' : '#db2777');
      ctx.fillStyle = sg; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 2, r, Math.PI, 0);
      ctx.quadraticCurveTo(r, r * 0.85, 0, r * 0.85);
      ctx.quadraticCurveTo(-r, r * 0.85, -r, 2);
      ctx.fill(); ctx.stroke();
      if (!flash) {
        ctx.fillStyle = 'rgba(255,255,255,0.8)';
        ctx.beginPath(); ctx.ellipse(-6, -5, 5, 2.8, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = INK;
        ctx.beginPath(); ctx.arc(-5, 3, 2.2, 0, Math.PI * 2); ctx.arc(5, 3, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'bubble_shield') {
      const bg = ctx.createRadialGradient(-4, -4, 2, 0, 0, r * 0.78);
      bg.addColorStop(0, flash ? '#ffffff' : '#a5b4fc');
      bg.addColorStop(1, flash ? '#ffffff' : '#4338ca');
      ctx.fillStyle = bg; ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(-5.5, -2, 3.2, 0, Math.PI * 2); ctx.arc(5.5, -2, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e1b4b';
        ctx.beginPath(); ctx.arc(-5.5, -2, 1.5, 0, Math.PI * 2); ctx.arc(5.5, -2, 1.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'flea_assassin') {
      ctx.fillStyle = flash ? '#ffffff' : '#3b155e';
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.ellipse(0, 2, r * 0.94, r * 0.72, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#e11d48'; ctx.fillRect(-r * 0.78, -5, r * 1.56, 4.2);
        ctx.beginPath(); ctx.moveTo(-r * 0.75, -3); ctx.lineTo(-r * 1.35, -7); ctx.lineTo(-r * 1.2, -1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f0abfc';
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(-1, 1); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(6, -1); ctx.lineTo(1, 1); ctx.lineTo(5, 3); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(r * 0.7, 2); ctx.lineTo(r * 1.3, -4); ctx.stroke();
      }
    } else if (e.type === 'medic_syringe') {
      ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0';
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      rr(ctx, -r * 0.56, -r * 0.8, r * 1.12, r * 1.48, 6); ctx.fill(); ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#22c55e'; ctx.fillRect(-r * 0.42, -2, r * 0.84, r * 0.56);
        ctx.fillStyle = '#ffffff'; rr(ctx, -10, -r - 5, 20, 10, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ef4444'; ctx.fillRect(-2, -r - 3, 4, 6); ctx.fillRect(-4, -r - 1, 8, 2);
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, r * 0.68); ctx.lineTo(0, r * 1.08); ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(-4, -6, 2, 0, Math.PI * 2); ctx.arc(4, -6, 2, 0, Math.PI * 2); ctx.fill();
      }
      if (e.healPulse > 0) {
        ctx.strokeStyle = `rgba(74, 222, 128, ${e.healPulse})`; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, r + (1 - e.healPulse) * 40, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (e.type === 'dryer' || e.type === 'boss_dryer') {
      const dg = ctx.createLinearGradient(-r, -r, r, r);
      dg.addColorStop(0, flash ? '#ffffff' : (e.isBoss ? '#f43f5e' : '#fbcfe8'));
      dg.addColorStop(1, flash ? '#ffffff' : (e.isBoss ? '#9d174d' : '#db2777'));
      ctx.fillStyle = dg; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      rr(ctx, -r * 0.92, -r * 0.62, r * 1.65, r * 0.92, 9); ctx.fill(); ctx.stroke();
      rr(ctx, -r * 0.16, r * 0.2, r * 0.46, r * 0.78, 4); ctx.fill(); ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#1f2937'; ctx.fillRect(r * 0.68, -r * 0.46, r * 0.24, r * 0.6);
        ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(3, -1); ctx.stroke();
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-2, 0, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'clipper' || e.type === 'boss_clipper') {
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      const legWag = Math.sin(time * 12 + (e.prog || 0) * 0.1) * 4;
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.moveTo(sx * 4, 4);
        ctx.lineTo(sx * (r * 0.9), 4 + sy * 4 + legWag * sx);
        ctx.lineTo(sx * (r * 1.05), r * 0.85);
        ctx.stroke();
      });
      const cg = ctx.createLinearGradient(-r, -r, r, r);
      cg.addColorStop(0, flash ? '#ffffff' : '#e2e8f0');
      cg.addColorStop(1, flash ? '#ffffff' : '#64748b');
      ctx.fillStyle = cg; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, -r * 0.35); ctx.lineTo(r * 0.95, -r * 0.78);
      ctx.lineTo(r * 0.95, r * 0.45); ctx.lineTo(-r * 0.95, r * 0.28);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(3, -2, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'boss_vet') {
      const aura = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.45);
      aura.addColorStop(0, 'rgba(168, 85, 247, 0.45)');
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = flash ? '#ffffff' : '#1b1629';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3; ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#4c1d95';
        ctx.beginPath(); ctx.moveTo(-18, -28); ctx.lineTo(-30, -44); ctx.lineTo(-8, -34); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(18, -28); ctx.lineTo(30, -44); ctx.lineTo(8, -34); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(-r * 0.56, -2, r * 1.12, r * 0.82);
        ctx.fillStyle = '#ef4444'; ctx.fillRect(-3.5, 4, 7, 17); ctx.fillRect(-8.5, 9, 17, 7);
        ctx.fillStyle = '#e879f9';
        ctx.beginPath(); ctx.arc(-10, -11, 4.5, 0, Math.PI * 2); ctx.arc(10, -11, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = flash ? '#ffffff' : '#27272a';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 2.2; ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#c084fc'; ctx.fillRect(-6, -4, 4, 3); ctx.fillRect(2, -4, 4, 3);
      }
    }

    if (e.shield > 0) {
      const shR = r + 5;
      const sg = ctx.createRadialGradient(-4, -5, 2, 0, 0, shR);
      sg.addColorStop(0, 'rgba(224, 242, 254, 0.45)');
      sg.addColorStop(0.7, 'rgba(56, 189, 248, 0.28)');
      sg.addColorStop(1, 'rgba(125, 211, 252, 0.82)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(0, 0, shR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath(); ctx.ellipse(-shR * 0.35, -shR * 0.35, 4.5, 2.5, -0.6, 0, Math.PI * 2); ctx.fill();
    }

    if (showBars) {
      if (e.stealth && e.revealedTimer > 0) {
        ctx.globalAlpha = 1;
        ctx.font = 'bold 13px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('👁️', 0, -r - 17);
      }
      const bw = e.isBoss ? 72 : 36;
      const bh = e.isBoss ? 7 : 5;
      const by = -r - (e.isBoss ? 18 : 11);
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(-bw / 2, by, bw, bh);
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = e.isBoss ? '#c084fc' : (ratio > 0.45 ? '#22c55e' : '#ef4444');
      ctx.fillRect(-bw / 2 + 1, by + 1, (bw - 2) * ratio, bh - 2);

      if (e.maxShield > 0 && e.shield > 0) {
        const shRatio = Math.max(0, e.shield / e.maxShield);
        ctx.fillStyle = 'rgba(0,0,0,0.75)';
        ctx.fillRect(-bw / 2, by - 5, bw, 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-bw / 2 + 1, by - 4, (bw - 2) * shRatio, 2);
      }
    }
  }

  DG.drawEnemy = function(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);

    const isHidden = e.stealth && e.revealedTimer <= 0;
    if (isHidden) ctx.globalAlpha = 0.28 + Math.sin(time * 9 + e.prog * 0.05) * 0.08;

    const hitSquish = e.hitFlash > 0 ? 1.14 : 1;
    ctx.scale(hitSquish, 2 - hitSquish);

    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(0, e.radius * 0.78, e.radius * 0.88, e.radius * 0.36, 0, 0, Math.PI * 2); ctx.fill();

    if (e.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.8)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2); ctx.stroke();
    }
    if (e.stunTimer > 0) {
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -e.radius - 8, 6, 0, Math.PI * 2); ctx.stroke();
    }

    drawEnemyBody(ctx, e, time, true);
    ctx.restore();
  };

  DG.drawProjectile = function(ctx, p) {
    if (p.trail && p.trail.length > 1) {
      for (let i = 1; i < p.trail.length; i++) {
        const t0 = p.trail[i - 1], t1 = p.trail[i];
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = (i / p.trail.length) * 0.7;
        ctx.lineWidth = (i / p.trail.length) * (p.size * 1.6);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(t0.x, t0.y); ctx.lineTo(t1.x, t1.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle || 0);
    ctx.fillStyle = p.color;
    if (p.kind === 'crescent') {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 2.0, -1.18, 1.18);
      ctx.arc(-4.5, 0, p.size * 1.45, 1.0, -1.0, true);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ecfdf5'; ctx.lineWidth = 1.4; ctx.stroke();
    } else if (p.kind === 'spear') {
      ctx.beginPath();
      ctx.moveTo(p.size * 2.5, 0); ctx.lineTo(-p.size * 1.3, -p.size * 0.72); ctx.lineTo(-p.size * 1.3, p.size * 0.72);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.arc(p.size * 0.8, 0, p.size * 0.35, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath(); ctx.arc(-p.size * 0.25, -p.size * 0.25, p.size * 0.35, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };
})(window.DG);
