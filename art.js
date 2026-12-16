/* 《犬關羽：墨影塔防・武聖鍛煉錄》 v1.5.5 — Three.js HD-2D 立體水墨庭院＋高清精靈引擎 */
window.DG = window.DG || {};

(function(DG) {
  'use strict';

  const dogPortraitCache = {};
  const enemyPortraitCache = {};
  const fallbackDogCanvasCache = {};
  const enemyCanvasCache = {};
  const sprites = {};
  const spriteTextures = {};

  // =========================================================
  // 0. 智慧邊緣去背＋高清角色 PNG 自動載入器
  //    讀取根目錄：guanyu / zhaoyun / zhangfei / zhuge / lubu / liubei / boss_vet
  // =========================================================
  const SPRITE_KEYS = ['guanyu', 'zhaoyun', 'zhangfei', 'zhuge', 'lubu', 'liubei', 'boss_vet'];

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

  function processSprite(img) {
    try {
      const maxDim = 320;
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

      const corners = [0, (w - 1) * 4, ((h - 1) * w) * 4, ((h - 1) * w + (w - 1)) * 4];
      let whiteCorners = 0;
      for (const idx of corners) {
        if (d[idx + 3] > 220 && d[idx] > 232 && d[idx + 1] > 232 && d[idx + 2] > 232) whiteCorners++;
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
              if (lum > 185) d[i + 3] = Math.round(d[i + 3] * Math.max(0.1, (240 - lum) / 60));
            }
          }
        }
        ctx.putImageData(imgData, 0, 0);
      }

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
      const side = Math.max(cw, ch) + 10;
      const out = document.createElement('canvas');
      out.width = side;
      out.height = side;
      const octx = out.getContext('2d');
      octx.drawImage(c, minX, minY, cw, ch, (side - cw) / 2, (side - ch) / 2, cw, ch);
      return out;
    } catch (e) {
      return img;
    }
  }

  function buildThreeTextureFromSource(src) {
    if (typeof THREE === 'undefined') return null;
    const tex = new THREE.CanvasTexture(src);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }

  function loadSingleSprite(key, exts, idx) {
    if (idx >= exts.length) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (img.naturalWidth > 0) {
        const processed = processSprite(img);
        sprites[key] = processed;
        if (typeof THREE !== 'undefined') {
          if (spriteTextures[key]) spriteTextures[key].dispose();
          spriteTextures[key] = buildThreeTextureFromSource(processed);
        }
        Object.keys(dogPortraitCache).forEach(k => {
          if (k.startsWith(key + '_')) delete dogPortraitCache[k];
        });
        if (enemyPortraitCache[key]) delete enemyPortraitCache[key];
        if (DG.Scene3D && DG.Scene3D.refreshSpriteKey) DG.Scene3D.refreshSpriteKey(key);
        window.dispatchEvent(new CustomEvent('dg-sprites-updated', { detail: { key } }));
      }
    };
    img.onerror = () => loadSingleSprite(key, exts, idx + 1);
    img.src = `${key}.${exts[idx]}?v=1.4-hd2d`;
  }

  SPRITE_KEYS.forEach(key => loadSingleSprite(key, ['png', 'jpg', 'jpeg', 'webp'], 0));

  // =========================================================
  // 1. 備援厚墨犬將與全敵軍 2D 精靈繪製（兼供 UI 頭像與 3D 立牌貼圖）
  // =========================================================
  const INK = '#16110e';

  function drawExpressiveEyes(ctx, lx, rx, y, color, bright) {
    [lx, rx].forEach(ex => {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex, y, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(ex, y, 2.2, 0, Math.PI * 2); ctx.fill();
      if (bright) { ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(ex - 0.8, y - 0.8, 0.9, 0, Math.PI * 2); ctx.fill(); }
    });
  }

  function renderFallbackDogModel(ctx, type, lv) {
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

    // 披風
    ctx.fillStyle = bodyCol;
    ctx.beginPath();
    ctx.moveTo(-13, 0); ctx.quadraticCurveTo(-24, 10, -20, 22);
    ctx.lineTo(15, 20); ctx.quadraticCurveTo(18, 9, 13, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();

    // 腳掌與戰甲
    ctx.fillStyle = pawCol;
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

    // 頭部
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    if (type === 'guanyu') {
      ctx.fillStyle = '#5a3d2f';
      [[-14,-7,7],[14,-7,7]].forEach(([x,y,r]) => { ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); ctx.stroke(); });
      ctx.fillStyle = '#75503d'; ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1b735e'; ctx.beginPath(); ctx.arc(0, -15, 14.8, Math.PI, 0); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#cc3232'; rr(ctx, -15, -18, 30, 5.5, 2.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.moveTo(0,-27); ctx.lineTo(6,-18); ctx.lineTo(0,-15); ctx.lineTo(-6,-18); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.fillRect(-8, -12, 5.5, 3.5); ctx.fillRect(2.5, -12, 5.5, 3.5);
      ctx.fillStyle = '#111'; ctx.fillRect(-5, -11.5, 2.5, 2.5); ctx.fillRect(5.5, -11.5, 2.5, 2.5);
      ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.moveTo(-11,-3); ctx.quadraticCurveTo(0,21,11,-3); ctx.closePath(); ctx.fill();
    } else if (type === 'zhaoyun') {
      ctx.fillStyle = '#c9882b';
      ctx.beginPath(); ctx.ellipse(-14,-4,5.5,11.5,0.25,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(14,-4,5.5,11.5,-0.25,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f2be63'; ctx.beginPath(); ctx.arc(0,-8,14.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e2e8f0'; ctx.beginPath(); ctx.moveTo(-11,-18); ctx.lineTo(0,-29); ctx.lineTo(11,-18); ctx.closePath(); ctx.fill(); ctx.stroke();
      drawExpressiveEyes(ctx, -5.5, 5.5, -10, '#1e293b', true);
    } else if (type === 'zhangfei') {
      ctx.fillStyle = '#c85e22';
      ctx.beginPath(); ctx.moveTo(-13,-14); ctx.lineTo(-15,-28); ctx.lineTo(-4,-19); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(13,-14); ctx.lineTo(15,-28); ctx.lineTo(4,-19); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d46a29'; ctx.beginPath(); ctx.arc(0,-8,14.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff1d6'; ctx.beginPath(); ctx.ellipse(0,-2.5,11.5,7.5,0,0,Math.PI*2); ctx.fill();
      drawExpressiveEyes(ctx, -5.5, 5.5, -8.5, '#111', false);
    } else if (type === 'zhuge') {
      ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0,-8,14.5,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(0,-2,8.5,6.5,0,0,Math.PI*2); ctx.fill();
      ctx.fillStyle = '#1d4ed8'; rr(ctx, -10,-28,20,12,3); ctx.fill(); ctx.stroke();
      drawExpressiveEyes(ctx, -5.5, 5.5, -9, '#38bdf8', true);
    } else if (type === 'lubu') {
      ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-3,-24); ctx.bezierCurveTo(-18,-38,-30,-30,-34,-18); ctx.moveTo(3,-24); ctx.bezierCurveTo(18,-38,30,-30,34,-18); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
      ctx.fillStyle = '#d97706'; ctx.beginPath(); ctx.ellipse(-12,-19,6,12,-0.3,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(12,-19,6,12,0.3,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ea8a1e'; ctx.beginPath(); ctx.arc(0,-8,14,0,Math.PI*2); ctx.fill(); ctx.stroke();
      drawExpressiveEyes(ctx, -5.5, 5.5, -9, '#b91c1c', false);
    } else {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0,-8,15,0,Math.PI*2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f59e0b'; rr(ctx, -8,-24,16,6.5,2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(-5.5,-9,3,Math.PI,0); ctx.stroke(); ctx.beginPath(); ctx.arc(5.5,-9,3,Math.PI,0); ctx.stroke();
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.ellipse(0,-1,3.6,4.5,0,0,Math.PI*2); ctx.fill();
    }
  }

  function getFallbackDogCanvas(type) {
    if (fallbackDogCanvasCache[type]) return fallbackDogCanvasCache[type];
    const c = document.createElement('canvas');
    c.width = 192; c.height = 192;
    const ctx = c.getContext('2d');
    ctx.translate(96, 114);
    ctx.scale(2.5, 2.5);
    renderFallbackDogModel(ctx, type, 1);
    fallbackDogCanvasCache[type] = c;
    return c;
  }

  function drawEnemySprite2D(ctx, type, r) {
    if (type === 'slime') {
      const sg = ctx.createRadialGradient(-5, -4, 2, 0, 2, r);
      sg.addColorStop(0, '#fce7f3'); sg.addColorStop(0.6, '#f472b6'); sg.addColorStop(1, '#db2777');
      ctx.fillStyle = sg; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 2, r, Math.PI, 0); ctx.quadraticCurveTo(r, r * 0.85, 0, r * 0.85); ctx.quadraticCurveTo(-r, r * 0.85, -r, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(-6, -5, 5.5, 3, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-5, 3, 2.4, 0, Math.PI * 2); ctx.arc(5, 3, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.arc(0, 6.5, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'bubble_shield') {
      const bg = ctx.createRadialGradient(-4, -4, 2, 0, 0, r * 0.82);
      bg.addColorStop(0, '#c7d2fe'); bg.addColorStop(1, '#4338ca');
      ctx.fillStyle = bg; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fef08a'; ctx.beginPath(); ctx.arc(-5.5, -2, 3.6, 0, Math.PI * 2); ctx.arc(5.5, -2, 3.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1e1b4b'; ctx.beginPath(); ctx.arc(-5.5, -2, 1.7, 0, Math.PI * 2); ctx.arc(5.5, -2, 1.7, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'flea_assassin') {
      ctx.fillStyle = '#3b155e'; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 2, r * 0.96, r * 0.74, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#e11d48'; ctx.fillRect(-r * 0.78, -5, r * 1.56, 4.4);
      ctx.beginPath(); ctx.moveTo(-r * 0.75, -3); ctx.lineTo(-r * 1.4, -7); ctx.lineTo(-r * 1.2, -1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f0abfc';
      ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(-1, 1); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(6, -1); ctx.lineTo(1, 1); ctx.lineTo(5, 3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f1f5f9'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(r * 0.65, 2); ctx.lineTo(r * 1.35, -5); ctx.stroke();
    } else if (type === 'medic_syringe') {
      ctx.fillStyle = '#e2e8f0'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      rr(ctx, -r * 0.56, -r * 0.8, r * 1.12, r * 1.48, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#22c55e'; ctx.fillRect(-r * 0.42, -2, r * 0.84, r * 0.56);
      ctx.fillStyle = '#ffffff'; rr(ctx, -11, -r - 5, 22, 11, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.fillRect(-2.2, -r - 3, 4.4, 7); ctx.fillRect(-4.5, -r - 0.8, 9, 2.4);
      ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, r * 0.68); ctx.lineTo(0, r * 1.12); ctx.stroke();
      ctx.fillStyle = '#0f172a'; ctx.beginPath(); ctx.arc(-4.2, -6, 2.2, 0, Math.PI * 2); ctx.arc(4.2, -6, 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'dryer' || type === 'boss_dryer') {
      const isBoss = type === 'boss_dryer';
      const dg = ctx.createLinearGradient(-r, -r, r, r);
      dg.addColorStop(0, isBoss ? '#fb7185' : '#fbcfe8'); dg.addColorStop(1, isBoss ? '#9d174d' : '#db2777');
      ctx.fillStyle = dg; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      rr(ctx, -r * 0.92, -r * 0.62, r * 1.65, r * 0.92, 9); ctx.fill(); ctx.stroke();
      rr(ctx, -r * 0.16, r * 0.2, r * 0.46, r * 0.78, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#1f2937'; ctx.fillRect(r * 0.68, -r * 0.46, r * 0.24, r * 0.6);
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(3, -1); ctx.stroke();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(-2, 0, 2.8, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'clipper' || type === 'boss_clipper') {
      ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) => {
        ctx.beginPath(); ctx.moveTo(sx * 4, 4); ctx.lineTo(sx * (r * 0.92), 4 + sy * 4); ctx.lineTo(sx * (r * 1.08), r * 0.9); ctx.stroke();
      });
      const cg = ctx.createLinearGradient(-r, -r, r, r);
      cg.addColorStop(0, '#f1f5f9'); cg.addColorStop(1, '#64748b');
      ctx.fillStyle = cg; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-r * 0.95, -r * 0.35); ctx.lineTo(r * 0.95, -r * 0.78); ctx.lineTo(r * 0.95, r * 0.45); ctx.lineTo(-r * 0.95, r * 0.28); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(3, -2, 3.4, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'boss_vet') {
      ctx.fillStyle = '#1b1629'; ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#4c1d95';
      ctx.beginPath(); ctx.moveTo(-16, -24); ctx.lineTo(-28, -40); ctx.lineTo(-6, -30); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(16, -24); ctx.lineTo(28, -40); ctx.lineTo(6, -30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e879f9'; ctx.beginPath(); ctx.arc(-9, -8, 4.5, 0, Math.PI * 2); ctx.arc(9, -8, 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#27272a'; ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c084fc'; ctx.fillRect(-6.5, -4, 4.5, 3.2); ctx.fillRect(2, -4, 4.5, 3.2);
    }
  }

  function getEnemyCanvas(type) {
    if (type === 'boss_vet' && sprites.boss_vet) return sprites.boss_vet;
    if (enemyCanvasCache[type]) return enemyCanvasCache[type];
    const c = document.createElement('canvas');
    c.width = 192; c.height = 192;
    const ctx = c.getContext('2d');
    const def = DG.ENEMIES[type];
    const sc = def.isBoss ? 1.85 : 2.55;
    ctx.translate(96, 102);
    ctx.scale(sc, sc);
    drawEnemySprite2D(ctx, type, Math.min(30, def.radius));
    enemyCanvasCache[type] = c;
    return c;
  }

  // =========================================================
  // 2. UI 頭像輸出（軍帳選角、升級、DPS 戰報、敵情圖鑑共用）
  // =========================================================
  DG.getDogPortrait = function(type, lv = 1) {
    const tier = lv >= 5 ? 5 : lv >= 3 ? 3 : 1;
    const key = `${type}_${tier}`;
    if (dogPortraitCache[key]) return dogPortraitCache[key];

    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const def = DG.DOGS[type];

    const bg = ctx.createRadialGradient(64, 52, 10, 64, 64, 72);
    bg.addColorStop(0, tier >= 5 ? '#2e5240' : '#1f3930');
    bg.addColorStop(1, '#0d1613');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 128, 128);

    const aura = ctx.createRadialGradient(64, 60, 4, 64, 60, 58);
    aura.addColorStop(0, def.color + '55');
    aura.addColorStop(1, def.color + '00');
    ctx.fillStyle = aura; ctx.beginPath(); ctx.arc(64, 60, 58, 0, Math.PI * 2); ctx.fill();

    ctx.strokeStyle = tier >= 5 ? 'rgba(253, 224, 71, 0.78)' : 'rgba(212, 166, 74, 0.45)';
    ctx.lineWidth = tier >= 5 ? 2.8 : 2;
    ctx.beginPath(); ctx.arc(64, 64, 55, 0, Math.PI * 2); ctx.stroke();

    const src = sprites[type] || getFallbackDogCanvas(type);
    ctx.save();
    ctx.beginPath(); ctx.arc(64, 64, 53, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(src, 6, 6, 116, 116);
    ctx.restore();

    const url = c.toDataURL('image/png');
    dogPortraitCache[key] = url;
    return url;
  };

  DG.getEnemyPortrait = function(type) {
    if (enemyPortraitCache[type]) return enemyPortraitCache[type];
    const c = document.createElement('canvas');
    c.width = 96; c.height = 96;
    const ctx = c.getContext('2d');
    const bg = ctx.createRadialGradient(48, 44, 6, 48, 48, 52);
    bg.addColorStop(0, '#2c2238'); bg.addColorStop(1, '#111418');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 96, 96);

    const src = getEnemyCanvas(type);
    ctx.drawImage(src, 8, 8, 80, 80);

    // 若為護盾泡澡球，補上招牌半透明泡泡外圈
    if (type === 'bubble_shield') {
      ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(48, 50, 34, 0, Math.PI * 2); ctx.stroke();
    }

    const url = c.toDataURL('image/png');
    enemyPortraitCache[type] = url;
    return url;
  };

  // =========================================================
  // 3. 離屏繪製 3D 庭院地面高解析水墨石板＋S型古道貼圖
  // =========================================================
  function buildGroundTexture() {
    const W = 1200, H = 1500;
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.scale(W / DG.WORLD_W, H / DG.WORLD_H);
    const rand = mulberry32(20261216);

    const g = ctx.createLinearGradient(0, 0, 0, DG.WORLD_H);
    g.addColorStop(0, '#5a685c');
    g.addColorStop(0.5, '#687769');
    g.addColorStop(1, '#526054');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, DG.WORLD_W, DG.WORLD_H);

    // 溫潤青灰石磚
    const bh = 46, bw = 68;
    for (let row = 0; row * bh < DG.WORLD_H; row++) {
      const y = row * bh;
      const offset = (row % 2) * (bw / 2);
      for (let x = -offset; x < DG.WORLD_W; x += bw) {
        const shade = (rand() - 0.5) * 18;
        const r = Math.round(118 + shade), gr = Math.round(130 + shade), b = Math.round(116 + shade);
        ctx.fillStyle = `rgb(${r},${gr},${b})`;
        ctx.fillRect(x + 1.8, y + 1.8, bw - 3.6, bh - 3.6);
        ctx.fillStyle = 'rgba(255, 250, 232, 0.14)';
        ctx.fillRect(x + 2, y + 2, bw - 4, 2.2);
        if (rand() < 0.25) {
          ctx.strokeStyle = 'rgba(42, 50, 44, 0.35)'; ctx.lineWidth = 1.1;
          ctx.beginPath();
          const cx = x + 12 + rand() * 38, cy = y + 10 + rand() * 24;
          ctx.moveTo(cx, cy); ctx.lineTo(cx + (rand() - 0.5) * 20, cy + (rand() - 0.5) * 15);
          ctx.stroke();
        }
      }
    }

    // 青苔暈染
    [[58,130,68],[735,165,72],[95,815,82],[715,790,68],[395,255,48],[412,620,62],[640,220,52],[150,460,56]].forEach(([mx,my,mr]) => {
      const mg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      mg.addColorStop(0, 'rgba(76, 162, 102, 0.52)');
      mg.addColorStop(0.65, 'rgba(54, 126, 78, 0.22)');
      mg.addColorStop(1, 'rgba(38, 92, 60, 0)');
      ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    });

    // S 型青石古道
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(DG.PATH[0].x, DG.PATH[0].y);
      for (let i = 1; i < DG.PATH.length; i++) ctx.lineTo(DG.PATH[i].x, DG.PATH[i].y);
    };
    ctx.strokeStyle = '#2d3730'; ctx.lineWidth = 74; trace(); ctx.stroke();
    ctx.strokeStyle = '#8e9280'; ctx.lineWidth = 62; trace(); ctx.stroke();
    ctx.strokeStyle = '#b4b29c'; ctx.lineWidth = 48; trace(); ctx.stroke();
    ctx.strokeStyle = '#c8c4ad'; ctx.lineWidth = 34; trace(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.62)'; ctx.lineWidth = 2.6;
    ctx.setLineDash([12, 16]); trace(); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  // =========================================================
  // 4. Three.js HD-2D 立體水墨庭院主引擎 (DG.Scene3D)
  // =========================================================
  const S = 0.1; // 2D 世界座標 10px = 3D 世界 1 單位
  function w2x(x) { return (x - DG.WORLD_W / 2) * S; }
  function w2z(y) { return (y - DG.WORLD_H / 2) * S; }

  // 計算古道上某點的拱橋抬升高度（讓敵軍真的沿著 3D 朱紅拱橋走上走下！）
  function getBridgeElevation(x, y) {
    if (x < 342 || x > 458) return 0;
    const onTop = Math.abs(y - 365) < 34;
    const onBot = Math.abs(y - 515) < 34;
    if (!onTop && !onBot) return 0;
    const t = Math.max(0, Math.min(1, (x - 344) / 112));
    return Math.sin(t * Math.PI) * 2.15;
  }

  function makeCircleTexture(colorInner, colorOuter, ringOnly) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    if (ringOnly) {
      ctx.strokeStyle = colorInner;
      ctx.lineWidth = 7;
      ctx.setLineDash([14, 10]);
      ctx.beginPath(); ctx.arc(64, 64, 56, 0, Math.PI * 2); ctx.stroke();
    } else {
      const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
      g.addColorStop(0, colorInner);
      g.addColorStop(1, colorOuter);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(64, 64, 60, 0, Math.PI * 2); ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makeBadgeTexture(text, bg, border, fg) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 48;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    rr(ctx, 8, 6, 112, 36, 16); ctx.fill();
    ctx.strokeStyle = border; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = fg;
    ctx.font = '900 22px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 25);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  function makePlaqueTexture(text) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#2e1810';
    ctx.fillRect(0, 0, 256, 64);
    ctx.strokeStyle = '#f5d078'; ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 56);
    ctx.fillStyle = '#fce5a2';
    ctx.font = '900 32px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 34);
    const tex = new THREE.CanvasTexture(c);
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }

  function makeIconTexture(emoji) {
    const c = document.createElement('canvas');
    c.width = 96; c.height = 96;
    const ctx = c.getContext('2d');
    ctx.font = '64px serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(emoji, 48, 52);
    const tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    return tex;
  }

  DG.Scene3D = {
    ready: false,
    renderer: null,
    scene: null,
    camera: null,
    raycaster: null,
    stageWrap: null,

    // 攝影機球座標控制（含平滑阻尼）
    camPreset: 0, // 0: 黃金立體 | 1: 戰術俯視 | 2: 低角鑑賞
    yaw: 0,
    targetYaw: 0,
    pitch: 0.86,       // ~49° 經典 HD-2D 俯角
    targetPitch: 0.86,
    dist: 122,
    targetDist: 122,
    baseDist: 122,
    focusX: 0,
    focusZ: 1.5,
    targetFocusX: 0,
    targetFocusZ: 1.5,

    // 場景動態元件參照
    padGroups: [],
    pickSpheres: [],
    koiList: [],
    lanternLights: [],
    lanternCores: [],
    bambooGroups: [],
    dustPoints: null,
    altarRing: null,
    altarIcon: null,
    waterRipple1: null,
    waterRipple2: null,

    // 選取預覽群組
    selReticle: null,
    rangeFillMesh: null,
    rangeEdgeMesh: null,
    bondLineGroup: null,

    // 動態實體映射表
    towerMap: new Map(),
    enemyMap: new Map(),
    projMap: new Map(),
    effectMap: new Map(),
    floatMap: new Map(),

    // 共用資源
    shared: {},

    init(canvas, stageWrap) {
      if (typeof THREE === 'undefined') {
        throw new Error('Three.js 3D 引擎載入失敗，請檢查網路連線後重整網頁');
      }
      this.stageWrap = stageWrap;
      this.raycaster = new THREE.Raycaster();

      // WebGLRenderer
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false
      });
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      if (THREE.sRGBEncoding) this.renderer.outputEncoding = THREE.sRGBEncoding;

      // Scene ＋ 遠景水墨霧
      this.scene = new THREE.Scene();
      this.scene.background = new THREE.Color(0x273a34);
      this.scene.fog = new THREE.FogExp2(0x273a34, 0.0022);

      // PerspectiveCamera
      this.camera = new THREE.PerspectiveCamera(40, 1, 1, 420);

      // 共用材質與幾何體
      this.shared.shadowTex = makeCircleTexture('rgba(0,0,0,0.58)', 'rgba(0,0,0,0)', false);
      this.shared.sightRingTex = makeCircleTexture('#60a5fa', '#60a5fa', true);
      this.shared.frenzyRingTex = makeCircleTexture('#facc15', '#facc15', true);
      this.shared.bossAuraTex = makeCircleTexture('rgba(168,85,247,0.75)', 'rgba(168,85,247,0)', false);
      this.shared.eyeTex = makeIconTexture('👁️');
      this.shared.plusTex = makeBadgeTexture('＋', 'rgba(16,59,45,0.85)', '#6ee7b7', '#a7f3d0');
      this.shared.bladeGeo = new THREE.ConeGeometry(0.42, 1.4, 4);
      this.shared.bladeGeo.rotateX(Math.PI / 2);
      this.shared.partGeo = new THREE.SphereGeometry(0.32, 6, 6);
      this.shared.shieldGeo = new THREE.SphereGeometry(1, 16, 12);
      this.shared.projOrbGeo = new THREE.SphereGeometry(0.6, 8, 8);
      this.shared.projSpearGeo = new THREE.ConeGeometry(0.45, 2.4, 5);
      this.shared.projSpearGeo.rotateX(Math.PI / 2);
      this.shared.projCresGeo = new THREE.TorusGeometry(0.95, 0.24, 6, 12, Math.PI * 1.15);
      this.shared.projCresGeo.rotateX(Math.PI / 2);
      this.shared.lvBadgeCache = {};
      this.shared.dogTexCache = {};
      this.shared.enemyTexCache = {};

      // 預載已完成的 PNG 轉為 Three Texture
      SPRITE_KEYS.forEach(k => {
        if (sprites[k] && !spriteTextures[k]) {
          spriteTextures[k] = buildThreeTextureFromSource(sprites[k]);
        }
      });

      this.buildLights();
      this.buildWorld();
      this.buildPads();
      this.buildSelectionHelpers();

      this.ready = true;
      this.resize(60);
    },

    getDogTexture(type) {
      if (spriteTextures[type]) return spriteTextures[type];
      if (!this.shared.dogTexCache[type]) {
        this.shared.dogTexCache[type] = buildThreeTextureFromSource(getFallbackDogCanvas(type));
      }
      return this.shared.dogTexCache[type];
    },

    getEnemyTexture(type) {
      if (type === 'boss_vet' && spriteTextures.boss_vet) return spriteTextures.boss_vet;
      if (!this.shared.enemyTexCache[type]) {
        this.shared.enemyTexCache[type] = buildThreeTextureFromSource(getEnemyCanvas(type));
      }
      return this.shared.enemyTexCache[type];
    },

    getLvBadgeTex(lv) {
      if (!this.shared.lvBadgeCache[lv]) {
        const isMax = lv >= 5;
        this.shared.lvBadgeCache[lv] = makeBadgeTexture(
          `Lv.${lv}`, '#0e1714', isMax ? '#fef08a' : '#d4a64a', isMax ? '#fde047' : '#f8e6b8'
        );
      }
      return this.shared.lvBadgeCache[lv];
    },

    refreshSpriteKey(key) {
      if (!this.ready) return;
      const tex = spriteTextures[key];
      if (!tex) return;
      this.towerMap.forEach((entry, tower) => {
        if (tower.type === key && entry.sprite) {
          entry.sprite.material.map = tex;
          entry.sprite.material.needsUpdate = true;
        }
      });
      if (key === 'boss_vet') {
        this.enemyMap.forEach((entry, e) => {
          if (e.type === 'boss_vet' && entry.sprite) {
            entry.sprite.material.map = tex;
            entry.sprite.material.needsUpdate = true;
          }
        });
      }
    },

    buildLights() {
      // 天地環境光（偏水墨青藍＋暖地反光）
      const hemi = new THREE.HemisphereLight(0xf2fff8, 0x6c7a6b, 1.25);
      this.scene.add(hemi);

      // 主月光方向光（投射真實柔陰影）
      const dir = new THREE.DirectionalLight(0xfff8e6, 1.25);
      dir.position.set(36, 78, 32);
      dir.castShadow = true;
      dir.shadow.mapSize.width = 1024;
      dir.shadow.mapSize.height = 1024;
      dir.shadow.camera.near = 15;
      dir.shadow.camera.far = 190;
      const d = 62;
      dir.shadow.camera.left = -d;
      dir.shadow.camera.right = d;
      dir.shadow.camera.top = d;
      dir.shadow.camera.bottom = -d;
      dir.shadow.bias = -0.0012;
      this.scene.add(dir);
    },

    buildWorld() {
      // 1. 庭院立體石台
      const groundTex = buildGroundTexture();
      const topMat = new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.88, metalness: 0.05 });
      const sideMat = new THREE.MeshStandardMaterial({ color: 0x3b4941, roughness: 0.88 });
      const baseGeo = new THREE.BoxGeometry(80, 6, 100);
      const baseMesh = new THREE.Mesh(baseGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
      baseMesh.position.set(0, -3, 0);
      baseMesh.receiveShadow = true;
      this.scene.add(baseMesh);

      // 外圍寬闊深色石坪襯底
      const outerGeo = new THREE.PlaneGeometry(320, 320);
      const outerMat = new THREE.MeshStandardMaterial({ color: 0x22332c, roughness: 0.95 });
      const outer = new THREE.Mesh(outerGeo, outerMat);
      outer.rotation.x = -Math.PI / 2;
      outer.position.y = -6.02;
      this.scene.add(outer);

      // 2. 中央翡翠錦鯉荷花池 (x=400, y=442 => X=0, Z=-5.8)
      const pondGroup = new THREE.Group();
      pondGroup.position.set(0, 0.06, w2z(442));

      // 碧水橢圓面
      const waterGeo = new THREE.CircleGeometry(16.8, 36);
      waterGeo.scale(1, 0.34, 1);
      const waterMat = new THREE.MeshStandardMaterial({
        color: 0x1e8a7a,
        emissive: 0x0c423a,
        roughness: 0.18,
        metalness: 0.35
      });
      const water = new THREE.Mesh(waterGeo, waterMat);
      water.rotation.x = -Math.PI / 2;
      water.receiveShadow = true;
      pondGroup.add(water);

      // 水波紋擴散環
      const ripMat = new THREE.MeshBasicMaterial({ color: 0x86efac, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
      this.waterRipple1 = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 24), ripMat.clone());
      this.waterRipple1.rotation.x = -Math.PI / 2;
      this.waterRipple1.position.set(-4, 0.08, 0.4);
      pondGroup.add(this.waterRipple1);

      this.waterRipple2 = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.0, 24), ripMat.clone());
      this.waterRipple2.rotation.x = -Math.PI / 2;
      this.waterRipple2.position.set(4.5, 0.08, -0.6);
      pondGroup.add(this.waterRipple2);

      // 26 顆立體池岸鵝卵石
      const rockGeo = new THREE.DodecahedronGeometry(0.95, 0);
      const rockMat1 = new THREE.MeshStandardMaterial({ color: 0x4b5852, roughness: 0.9 });
      const rockMat2 = new THREE.MeshStandardMaterial({ color: 0x39443f, roughness: 0.92 });
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2;
        const rock = new THREE.Mesh(rockGeo, i % 2 === 0 ? rockMat1 : rockMat2);
        rock.position.set(Math.cos(a) * 17.0, 0.25, Math.sin(a) * 5.8);
        rock.scale.set(1.2, 0.55, 0.9);
        rock.rotation.y = a;
        rock.castShadow = true;
        rock.receiveShadow = true;
        pondGroup.add(rock);
      }

      // 立體荷葉＋盛開粉荷花
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x247c53, roughness: 0.7 });
      const petalMat = new THREE.MeshStandardMaterial({ color: 0xf9a8d4, emissive: 0x3b0a22, roughness: 0.5 });
      const stamenMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
      [[-11.2, -0.3, 1.8, true], [-8.2, 1.4, 1.3, false], [9.8, -1.1, 1.9, true], [12.4, 1.1, 1.3, false]].forEach(([lx, lz, lr, flower]) => {
        const leaf = new THREE.Mesh(new THREE.CylinderGeometry(lr, lr, 0.14, 14, 1, false, 0.2, Math.PI * 1.82), leafMat);
        leaf.position.set(lx, 0.12, lz);
        pondGroup.add(leaf);
        if (flower) {
          const fg = new THREE.Group();
          fg.position.set(lx, 0.35, lz);
          for (let p = 0; p < 6; p++) {
            const pt = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.75, 4), petalMat);
            const pa = (p / 6) * Math.PI * 2;
            pt.position.set(Math.cos(pa) * 0.42, 0.15, Math.sin(pa) * 0.42);
            pt.rotation.z = -Math.cos(pa) * 0.6;
            pt.rotation.x = Math.sin(pa) * 0.6;
            fg.add(pt);
          }
          const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), stamenMat);
          fg.add(core);
          pondGroup.add(fg);
        }
      });

      // 3 條真正 3D 游動錦鯉
      const koiColors = [0xf97316, 0xfff7ed, 0xef4444];
      for (let k = 0; k < 3; k++) {
        const kg = new THREE.Group();
        const kMat = new THREE.MeshStandardMaterial({ color: koiColors[k], roughness: 0.3 });
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), kMat);
        body.scale.set(2.2, 0.65, 0.9);
        kg.add(body);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.95, 4), kMat);
        tail.rotation.z = Math.PI / 2;
        tail.position.set(-1.15, 0, 0);
        kg.add(tail);
        kg.position.y = 0.22;
        pondGroup.add(kg);
        this.koiList.push({ group: kg, tail, rx: 7.4 + k * 2.5, rz: 1.9 + k * 0.75, speed: 0.45 + k * 0.11, phase: k * 2.1 });
      }
      this.scene.add(pondGroup);

      // 3. 兩座真 3D 拱形朱紅木橋（橫跨錦鯉池上下古道）
      this.buildBridge3D(0, w2z(365));
      this.buildBridge3D(0, w2z(515));

      // 4. 上方 3D 墨影山門與青瓦矮牆
      this.buildGate3D();

      // 5. 下方 3D 武聖肉乾八卦祭壇
      this.buildAltar3D();

      // 6. 四角 3D 古風石燈籠（內含真實暖黃 PointLight！）
      [[64, 88], [736, 88], [64, 906], [736, 906]].forEach(([lx, ly]) => {
        this.buildLantern3D(w2x(lx), w2z(ly));
      });

      // 7. 四周 3D 水墨搖曳竹林
      const bambooPos = [
        [36, -44], [38, -37], [34, -47],
        [-36, -43], [-38, -36],
        [37, 36], [35, 44],
        [-37, 38], [-35, 45]
      ];
      bambooPos.forEach(([bx, bz], idx) => this.buildBamboo3D(bx, bz, idx));

      // 8. 飄浮 3D 水墨金塵粒子
      const count = 65;
      const pos = new Float32Array(count * 3);
      const cols = new Float32Array(count * 3);
      const cGold = new THREE.Color(0xfde047);
      const cJade = new THREE.Color(0x6ee7b7);
      for (let i = 0; i < count; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 76;
        pos[i * 3 + 1] = 1.2 + Math.random() * 14;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 94;
        const c = i % 3 === 0 ? cJade : cGold;
        cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      }
      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      pGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      const pMat = new THREE.PointsMaterial({ size: 0.85, vertexColors: true, transparent: true, opacity: 0.72 });
      this.dustPoints = new THREE.Points(pGeo, pMat);
      this.scene.add(this.dustPoints);
    },

    buildBridge3D(cx, cz) {
      const g = new THREE.Group();
      g.position.set(cx, 0, cz);
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x9c3b2c, roughness: 0.72 });
      const railMat = new THREE.MeshStandardMaterial({ color: 0xd44d3b, roughness: 0.58 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xf5d078, roughness: 0.35, metalness: 0.65 });

      const steps = 11;
      const span = 11.4;
      const plankW = span / steps + 0.14;
      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const px = -span / 2 + t * span;
        const py = Math.sin(t * Math.PI) * 2.15;
        const slope = Math.cos(t * Math.PI) * 0.42;
        const plank = new THREE.Mesh(new THREE.BoxGeometry(plankW, 0.45, 6.2), woodMat);
        plank.position.set(px, py + 0.15, 0);
        plank.rotation.z = slope;
        plank.castShadow = true;
        plank.receiveShadow = true;
        g.add(plank);
      }

      // 兩側立柱、金珠與弧形扶手
      [-2.95, 2.95].forEach(rz => {
        [0.04, 0.5, 0.96].forEach(t => {
          const px = -span / 2 + t * span;
          const py = Math.sin(t * Math.PI) * 2.15;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.3, 0.45), railMat);
          post.position.set(px, py + 1.25, rz);
          post.castShadow = true;
          g.add(post);
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.36, 8, 8), goldMat);
          orb.position.set(px, py + 2.55, rz);
          g.add(orb);
        });
        // 兩段斜向欄杆
        [-0.25, 0.25].forEach((side, idx) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(span * 0.52, 0.34, 0.34), railMat);
          rail.position.set(side * span, 2.25, rz);
          rail.rotation.z = idx === 0 ? 0.36 : -0.36;
          rail.castShadow = true;
          g.add(rail);
        });
      });

      this.scene.add(g);
    },

    buildGate3D() {
      const g = new THREE.Group();
      g.position.set(0, 0, w2z(42));

      const wallMat = new THREE.MeshStandardMaterial({ color: 0x2c3832, roughness: 0.9 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x153e35, roughness: 0.65, metalness: 0.15 });
      const colMat = new THREE.MeshStandardMaterial({ color: 0x56625a, roughness: 0.72 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xe5bc66, roughness: 0.35, metalness: 0.7 });

      // 左右庭院圍牆與青瓦檐
      [-24.5, 24.5].forEach(wx => {
        const wall = new THREE.Mesh(new THREE.BoxGeometry(29, 4.4, 2.2), wallMat);
        wall.position.set(wx, 2.2, -1);
        wall.castShadow = true; wall.receiveShadow = true;
        g.add(wall);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(29.8, 0.9, 3.0), roofMat);
        cap.position.set(wx, 4.7, -1);
        cap.castShadow = true;
        g.add(cap);
      });

      // 山門石階
      const step = new THREE.Mesh(new THREE.BoxGeometry(18, 0.7, 5.5), wallMat);
      step.position.set(0, 0.35, 1.2);
      step.receiveShadow = true;
      g.add(step);

      // 兩側盤龍大圓柱
      [-7.4, 7.4].forEach(px => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.2, 9.2, 12), colMat);
        col.position.set(px, 4.6, 0);
        col.castShadow = true;
        g.add(col);
        [2.2, 5.0, 7.6].forEach(ry => {
          const ring = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.16, 6, 16), goldMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.set(px, ry, 0);
          g.add(ring);
        });
      });

      // 門楣與深墨幽影門洞
      const beam = new THREE.Mesh(new THREE.BoxGeometry(17.5, 2.0, 2.6), new THREE.MeshStandardMaterial({ color: 0x3b1f18, roughness: 0.8 }));
      beam.position.set(0, 8.6, 0);
      beam.castShadow = true;
      g.add(beam);

      // 雙層青瓦飛簷大屋頂
      const roof1 = new THREE.Mesh(new THREE.BoxGeometry(22.5, 1.4, 6.2), roofMat);
      roof1.position.set(0, 10.2, 0);
      roof1.castShadow = true;
      g.add(roof1);

      const roof2 = new THREE.Mesh(new THREE.ConeGeometry(11.5, 3.6, 4), roofMat);
      roof2.rotation.y = Math.PI / 4;
      roof2.scale.set(1.35, 1, 0.45);
      roof2.position.set(0, 12.6, 0);
      roof2.castShadow = true;
      g.add(roof2);

      // 屋脊金條
      const ridge = new THREE.Mesh(new THREE.BoxGeometry(14, 0.45, 0.55), goldMat);
      ridge.position.set(0, 14.35, 0);
      g.add(ridge);

      // 「墨影山門」金字立體牌匾
      const plaqueTex = makePlaqueTexture('墨 影 山 門');
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(10.5, 2.6, 0.45),
        new THREE.MeshBasicMaterial({ map: plaqueTex })
      );
      plaque.position.set(0, 8.6, 1.5);
      g.add(plaque);

      this.scene.add(g);
    },

    buildAltar3D() {
      const g = new THREE.Group();
      g.position.set(0, 0, w2z(930));

      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x21352d, roughness: 0.65 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xe5bc66, roughness: 0.3, metalness: 0.72 });

      // 雙層八角玉金祭台
      const base1 = new THREE.Mesh(new THREE.CylinderGeometry(5.0, 5.6, 0.9, 8), stoneMat);
      base1.position.y = 0.45;
      base1.castShadow = true; base1.receiveShadow = true;
      g.add(base1);

      const trim1 = new THREE.Mesh(new THREE.CylinderGeometry(5.15, 5.15, 0.22, 8), goldMat);
      trim1.position.y = 0.85;
      g.add(trim1);

      const base2 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.0, 0.7, 8), stoneMat);
      base2.position.y = 1.25;
      base2.castShadow = true;
      g.add(base2);

      // 發光旋轉翡翠符文陣
      const ringMat = new THREE.MeshBasicMaterial({ map: makeCircleTexture('#34d399', '#34d399', true), transparent: true, opacity: 0.85, side: THREE.DoubleSide });
      this.altarRing = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5), ringMat);
      this.altarRing.rotation.x = -Math.PI / 2;
      this.altarRing.position.y = 0.14;
      g.add(this.altarRing);

      // 柔和神光光柱
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.0, 9.5, 16, 1, true), beamMat);
      beam.position.y = 6.2;
      g.add(beam);

      // 漂浮發光肉乾聖物立牌
      const meatMat = new THREE.SpriteMaterial({ map: makeIconTexture('🍖'), transparent: true });
      this.altarIcon = new THREE.Sprite(meatMat);
      this.altarIcon.scale.set(4.5, 4.5, 1);
      this.altarIcon.position.y = 4.2;
      g.add(this.altarIcon);

      this.scene.add(g);
    },

    buildLantern3D(x, z) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x45504a, roughness: 0.85 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0x26352e, roughness: 0.7 });

      const base = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 2.6), stoneMat);
      base.position.y = 0.45; base.castShadow = true; g.add(base);

      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 3.4, 6), stoneMat);
      pillar.position.y = 2.6; pillar.castShadow = true; g.add(pillar);

      const coreMat = new THREE.MeshBasicMaterial({ color: 0xffe58f });
      const core = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.6, 1.5), coreMat);
      core.position.y = 5.0; g.add(core);

      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.6, 4), roofMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 6.5; cap.castShadow = true; g.add(cap);

      // 真實暖黃點光源照亮周圍石磚與武將！
      const light = new THREE.PointLight(0xffbe5c, 1.45, 34, 1.6);
      light.position.set(0, 5.4, 0);
      g.add(light);

      this.lanternLights.push(light);
      this.lanternCores.push(core);
      this.scene.add(g);
    },

    buildBamboo3D(x, z, seed) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      const stalkMat = new THREE.MeshStandardMaterial({ color: 0x2c7858, roughness: 0.68 });
      const leafMat = new THREE.MeshStandardMaterial({ color: 0x3ba072, roughness: 0.6, side: THREE.DoubleSide });

      for (let i = 0; i < 3; i++) {
        const h = 12 + ((seed + i) % 4) * 3.2;
        const ox = (i - 1) * 1.4;
        const oz = ((i % 2) - 0.5) * 1.3;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, h, 6), stalkMat);
        stalk.position.set(ox, h / 2, oz);
        stalk.rotation.z = (i - 1) * 0.04;
        stalk.castShadow = true;
        g.add(stalk);

        for (let l = 0; l < 4; l++) {
          const leaf = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), leafMat);
          const la = (l / 4) * Math.PI * 2 + seed;
          leaf.position.set(ox + Math.cos(la) * 1.2, h - 1.5 - l * 1.4, oz + Math.sin(la) * 1.2);
          leaf.rotation.y = -la;
          leaf.rotation.x = 0.45;
          g.add(leaf);
        }
      }
      this.bambooGroups.push({ group: g, seed });
      this.scene.add(g);
    },

    buildPads() {
      const jadeMat = new THREE.MeshStandardMaterial({ color: 0x2b8565, roughness: 0.38, metalness: 0.12 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a64a, roughness: 0.32, metalness: 0.7 });
      const pickMat = new THREE.MeshBasicMaterial({ visible: false });

      DG.PADS.forEach(pad => {
        const g = new THREE.Group();
        g.position.set(w2x(pad.x), 0, w2z(pad.y));

        const base = new THREE.Mesh(new THREE.CylinderGeometry(3.15, 3.55, 0.78, 8), jadeMat);
        base.position.y = 0.39;
        base.castShadow = true;
        base.receiveShadow = true;
        g.add(base);

        const rim = new THREE.Mesh(new THREE.TorusGeometry(3.22, 0.15, 6, 8), goldMat);
        rim.rotation.x = Math.PI / 2;
        rim.rotation.z = Math.PI / 8;
        rim.position.y = 0.78;
        g.add(rim);

        // 空石座發光「＋」漂浮標記
        const plusSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.shared.plusTex, transparent: true }));
        plusSprite.scale.set(2.8, 1.15, 1);
        plusSprite.position.y = 1.65;
        g.add(plusSprite);

        // 隱形加大點擊球（手機單手怎麼轉 3D 都超好點！）
        const pickMesh = new THREE.Mesh(new THREE.SphereGeometry(4.3, 10, 8), pickMat);
        pickMesh.position.y = 1.2;
        pickMesh.userData.padId = pad.id;
        g.add(pickMesh);

        this.scene.add(g);
        this.padGroups.push({ id: pad.id, group: g, plusSprite });
        this.pickSpheres.push(pickMesh);
      });
    },

    buildSelectionHelpers() {
      // 3D 旋轉金準星環
      const retMat = new THREE.MeshBasicMaterial({ map: this.shared.frenzyRingTex, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
      this.selReticle = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 8.8), retMat);
      this.selReticle.rotation.x = -Math.PI / 2;
      this.selReticle.position.y = 0.86;
      this.selReticle.visible = false;
      this.scene.add(this.selReticle);

      // 貼地射程光圈（填充＋虛線外邊）
      this.rangeFillMesh = new THREE.Mesh(
        new THREE.CircleGeometry(1, 48),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
      );
      this.rangeFillMesh.rotation.x = -Math.PI / 2;
      this.rangeFillMesh.position.y = 0.24;
      this.rangeFillMesh.visible = false;
      this.scene.add(this.rangeFillMesh);

      this.rangeEdgeMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.96, 1.0, 48),
        new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
      );
      this.rangeEdgeMesh.rotation.x = -Math.PI / 2;
      this.rangeEdgeMesh.position.y = 0.26;
      this.rangeEdgeMesh.visible = false;
      this.scene.add(this.rangeEdgeMesh);

      // 3D 羈絆預覽空中拋物線群組
      this.bondLineGroup = new THREE.Group();
      this.scene.add(this.bondLineGroup);
    },

    // =========================================================
    // 攝影機控制 API（支援 3 種電影視角、單指旋轉傾斜、雙指縮放）
    // =========================================================
    resize(fpsCap) {
      if (!this.ready || !this.stageWrap) return;
      const rect = this.stageWrap.getBoundingClientRect();
      const w = Math.max(240, rect.width || window.innerWidth || 360);
      const h = Math.max(220, rect.height || window.innerHeight * 0.72 || 480);

      const maxDpr = fpsCap === 30 ? 1.25 : 2;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      this.renderer.setSize(w, h, false);

      const aspect = w / h;
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();

      // 依直立／展開／橫向自動算出完美包覆 10 座石座的最佳鏡頭距離
      const fitDist = aspect < 0.78 ? (98 / Math.max(0.58, aspect * 1.24))
                    : aspect < 1.15 ? 104
                    : 96;
      const ratio = this.baseDist > 0 ? (this.targetDist / this.baseDist) : 1;
      this.baseDist = fitDist;
      this.targetDist = Math.max(52, Math.min(205, fitDist * ratio));
      this.updateCameraTransform(1, 0);
    },

    orbit(dx, dy) {
      this.targetYaw -= dx * 0.0068;
      this.targetPitch = Math.max(0.42, Math.min(1.36, this.targetPitch + dy * 0.0052));
    },

    zoomByFactor(factor) {
      this.targetDist = Math.max(48, Math.min(205, this.targetDist / factor));
    },

    setPreset(idx) {
      this.camPreset = idx % 3;
      this.targetFocusX = 0;
      if (this.camPreset === 0) {
        // 黃金 HD-2D 立體
        this.targetYaw = 0;
        this.targetPitch = 0.86;
        this.targetDist = this.baseDist;
        this.targetFocusZ = 1.5;
      } else if (this.camPreset === 1) {
        // 戰術鳥瞰俯視
        this.targetYaw = 0;
        this.targetPitch = 1.30;
        this.targetDist = this.baseDist * 1.06;
        this.targetFocusZ = 0.5;
      } else {
        // 電影低角斜視鑑賞
        this.targetYaw = -0.36;
        this.targetPitch = 0.54;
        this.targetDist = this.baseDist * 0.78;
        this.targetFocusZ = 4.0;
      }
      return this.camPreset;
    },

    resetCamera() {
      this.setPreset(0);
    },

    isCameraModified() {
      return Math.abs(this.targetYaw) > 0.06 ||
             Math.abs(this.targetPitch - 0.86) > 0.08 ||
             Math.abs(this.targetDist - this.baseDist) > 6;
    },

    updateCameraTransform(lerpAmt, shakeMag) {
      this.yaw += (this.targetYaw - this.yaw) * lerpAmt;
      this.pitch += (this.targetPitch - this.pitch) * lerpAmt;
      this.dist += (this.targetDist - this.dist) * lerpAmt;
      this.focusX += (this.targetFocusX - this.focusX) * lerpAmt;
      this.focusZ += (this.targetFocusZ - this.focusZ) * lerpAmt;

      const horiz = Math.cos(this.pitch) * this.dist;
      const cx = this.focusX + Math.sin(this.yaw) * horiz;
      const cy = Math.sin(this.pitch) * this.dist;
      const cz = this.focusZ + Math.cos(this.yaw) * horiz;

      const sx = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 0.25 : 0;
      const sy = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 0.25 : 0;

      this.camera.position.set(cx + sx, Math.max(8, cy + sy), cz);
      this.camera.lookAt(this.focusX, 1.5, this.focusZ);
    },

    // Three.js Raycaster 3D 射線點選石座
    pickPad(clientX, clientY) {
      if (!this.ready) return null;
      const rect = this.renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      this.raycaster.setFromCamera(ndc, this.camera);
      const hits = this.raycaster.intersectObjects(this.pickSpheres, false);
      if (hits.length > 0) return hits[0].object.userData.padId;
      return null;
    },

    // =========================================================
    // 5. 每幀同步遊戲狀態至 3D 場景並渲染
    // =========================================================
    syncAndRender(state, helpers) {
      if (!this.ready) return;
      const time = state.time;

      // 5.1 攝影機阻尼平滑與微震屏
      this.updateCameraTransform(0.14, state.shakeMag);

      // 5.2 動態環境動畫（錦鯉、水波、燈籠呼吸光、搖曳竹林、祭壇聖物、金塵）
      this.koiList.forEach(k => {
        const ang = time * k.speed + k.phase;
        const kx = Math.cos(ang) * k.rx;
        const kz = Math.sin(ang) * k.rz;
        const dir = Math.atan2(-Math.cos(ang) * k.rz, -Math.sin(ang) * k.rx);
        k.group.position.set(kx, 0.22, kz);
        k.group.rotation.y = dir;
        k.tail.rotation.y = Math.sin(time * 10 + k.phase) * 0.42;
      });

      const r1 = (time * 0.4) % 1;
      const r2 = (time * 0.4 + 0.5) % 1;
      this.waterRipple1.scale.setScalar(1 + r1 * 4.2);
      this.waterRipple1.material.opacity = (1 - r1) * 0.34;
      this.waterRipple2.scale.setScalar(1 + r2 * 4.2);
      this.waterRipple2.material.opacity = (1 - r2) * 0.34;

      this.lanternLights.forEach((lt, idx) => {
        lt.intensity = 1.38 + Math.sin(time * 3.4 + idx * 1.3) * 0.24;
      });

      this.bambooGroups.forEach(b => {
        b.group.rotation.z = Math.sin(time * 1.35 + b.seed) * 0.032;
        b.group.rotation.x = Math.cos(time * 1.1 + b.seed) * 0.02;
      });

      if (this.altarRing) this.altarRing.rotation.z = time * 0.65;
      if (this.altarIcon) this.altarIcon.position.y = 4.2 + Math.sin(time * 3.0) * 0.45;

      if (this.dustPoints) {
        this.dustPoints.rotation.y = time * 0.025;
        this.dustPoints.position.y = Math.sin(time * 0.9) * 0.6;
      }

      // 5.3 同步 10 座翡翠石座空位「＋」標記
      this.padGroups.forEach(pg => {
        const occupied = !!helpers.getTowerAtPad(pg.id);
        pg.plusSprite.visible = !occupied;
        if (!occupied) {
          pg.plusSprite.position.y = 1.65 + Math.sin(time * 3.2 + pg.id) * 0.25;
          pg.plusSprite.material.opacity = 0.72 + Math.sin(time * 3.2 + pg.id) * 0.25;
        }
      });

      // 5.4 選中石座預覽（3D 旋轉準星、貼地射程圈、3D 空中羈絆拋物線）
      this.syncSelectionPreview(state, helpers, time);

      // 5.5 同步犬將 3D 立牌
      this.syncTowers(state, helpers, time);

      // 5.6 同步敵軍 3D 立牌＋立體 3D 護盾球
      this.syncEnemies(state, time);

      // 5.7 同步 3D 飛行彈道
      this.syncProjectiles(state);

      // 5.8 同步 3D 光束、治療線、衝擊波、爆裂粒子
      this.syncEffects(state);

      // 5.9 同步 3D 空間彈跳傷害數字
      this.syncFloats(state);

      this.renderer.render(this.scene, this.camera);
    },

    syncSelectionPreview(state, helpers, time) {
      // 清空上一幀羈絆弧線
      while (this.bondLineGroup.children.length > 0) {
        const ch = this.bondLineGroup.children.pop();
        if (ch.geometry) ch.geometry.dispose();
        if (ch.material) ch.material.dispose();
      }

      if (state.selectedPadId === null) {
        this.selReticle.visible = false;
        this.rangeFillMesh.visible = false;
        this.rangeEdgeMesh.visible = false;
        return;
      }

      const pad = DG.PADS[state.selectedPadId];
      const existing = helpers.getTowerAtPad(pad.id);
      const rng = (existing ? helpers.computeTowerStats(existing).range : DG.DOGS[state.previewDogType].range) * S;
      const hasSight = existing ? helpers.towerHasTrueSight(existing) : !!DG.DOGS[state.previewDogType].trueSight;
      const colHex = hasSight ? 0x60a5fa : new THREE.Color(existing ? DG.DOGS[existing.type].color : DG.DOGS[state.previewDogType].color).getHex();

      const px = w2x(pad.x), pz = w2z(pad.y);
      this.selReticle.visible = true;
      this.selReticle.position.set(px, 0.86, pz);
      this.selReticle.rotation.z = time * 1.4;

      this.rangeFillMesh.visible = true;
      this.rangeFillMesh.position.set(px, 0.24, pz);
      this.rangeFillMesh.scale.set(rng, rng, 1);
      this.rangeFillMesh.material.color.setHex(colHex);

      this.rangeEdgeMesh.visible = true;
      this.rangeEdgeMesh.position.set(px, 0.26, pz);
      this.rangeEdgeMesh.scale.set(rng, rng, 1);
      this.rangeEdgeMesh.material.color.setHex(colHex);

      // 3D 空中羈絆與劉備光環弧線
      const checkType = existing ? existing.type : state.previewDogType;
      state.towers.forEach(other => {
        if (other.padId === pad.id) return;
        const d2d = Math.hypot(pad.x - other.x, pad.y - other.y);
        const isNeighbor = d2d <= 245 && (checkType === 'liubei' || other.type === 'liubei');
        const sharesBond = DG.BONDS.some(b => b.req.includes(checkType) && b.req.includes(other.type) && checkType !== other.type);
        if (isNeighbor || sharesBond) {
          const p0 = new THREE.Vector3(px, 2.2, pz);
          const p2 = new THREE.Vector3(w2x(other.x), 2.2, w2z(other.y));
          const mid = new THREE.Vector3((p0.x + p2.x) / 2, 7.2, (p0.z + p2.z) / 2);
          const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
          const pts = curve.getPoints(18);
          const geo = new THREE.BufferGeometry().setFromPoints(pts);
          const mat = new THREE.LineBasicMaterial({ color: isNeighbor ? 0xfacc15 : 0x34d399 });
          this.bondLineGroup.add(new THREE.Line(geo, mat));
        }
      });
    },

    syncTowers(state, helpers, time) {
      const alive = new Set(state.towers);
      this.towerMap.forEach((entry, tower) => {
        if (!alive.has(tower)) {
          this.scene.remove(entry.group);
          entry.sprite.material.dispose();
          entry.auraMat.dispose();
          this.towerMap.delete(tower);
        }
      });

      const frenzy = state.lordFrenzy > 0;
      state.towers.forEach(t => {
        let entry = this.towerMap.get(t);
        if (!entry) {
          const def = DG.DOGS[t.type];
          const grp = new THREE.Group();
          grp.position.set(w2x(t.x), 0.78, w2z(t.y));

          // 接觸圓影
          const sh = new THREE.Mesh(
            new THREE.PlaneGeometry(5.6, 5.6),
            new THREE.MeshBasicMaterial({ map: this.shared.shadowTex, transparent: true, depthWrite: false })
          );
          sh.rotation.x = -Math.PI / 2;
          sh.position.y = 0.04;
          grp.add(sh);

          // Lv.3+ 護身光環
          const auraMat = new THREE.MeshBasicMaterial({
            map: makeCircleTexture(def.color, 'rgba(0,0,0,0)', false),
            transparent: true, opacity: 0, depthWrite: false
          });
          const aura = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), auraMat);
          aura.rotation.x = -Math.PI / 2;
          aura.position.y = 0.06;
          grp.add(aura);

          // 反隱真視藍圈
          const sightMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(7.6, 7.6),
            new THREE.MeshBasicMaterial({ map: this.shared.sightRingTex, transparent: true, opacity: 0.78, depthWrite: false })
          );
          sightMesh.rotation.x = -Math.PI / 2;
          sightMesh.position.y = 0.09;
          sightMesh.visible = false;
          grp.add(sightMesh);

          // 主公灑肉乾狂熱金圈
          const frenzyMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(8.4, 8.4),
            new THREE.MeshBasicMaterial({ map: this.shared.frenzyRingTex, transparent: true, opacity: 0.9, depthWrite: false })
          );
          frenzyMesh.rotation.x = -Math.PI / 2;
          frenzyMesh.position.y = 0.11;
          frenzyMesh.visible = false;
          grp.add(frenzyMesh);

          // HD-2D 高清犬將立牌 Sprite
          const sprMat = new THREE.SpriteMaterial({ map: this.getDogTexture(t.type), transparent: true });
          const sprite = new THREE.Sprite(sprMat);
          sprite.center.set(0.5, 0.08);
          sprite.position.y = 0.1;
          grp.add(sprite);

          // 等級銘牌
          const lvSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.getLvBadgeTex(t.lv), transparent: true }));
          lvSpr.scale.set(3.2, 1.2, 1);
          lvSpr.position.set(0, 0.95, 2.2);
          grp.add(lvSpr);

          // 反隱眼徽章
          const eyeSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.shared.eyeTex, transparent: true }));
          eyeSpr.scale.set(2.0, 2.0, 1);
          eyeSpr.position.set(3.2, 10.2, 0);
          eyeSpr.visible = false;
          grp.add(eyeSpr);

          // Lv.5 環繞 3D 飛刃群組
          const bladeGrp = new THREE.Group();
          const bCount = t.type === 'guanyu' ? 4 : 3;
          const bMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(def.color) });
          for (let i = 0; i < bCount; i++) {
            const b = new THREE.Mesh(this.shared.bladeGeo, bMat);
            const a = (i / bCount) * Math.PI * 2;
            b.position.set(Math.cos(a) * 4.9, 5.2, Math.sin(a) * 4.9);
            b.rotation.y = -a;
            bladeGrp.add(b);
          }
          bladeGrp.visible = false;
          grp.add(bladeGrp);

          this.scene.add(grp);
          entry = { group: grp, sprite, auraMat, sightMesh, frenzyMesh, lvSpr, eyeSpr, bladeGrp, lastLv: t.lv };
          this.towerMap.set(t, entry);
        }

        // 動態更新：呼吸、攻擊前衝擠壓、朝向翻轉、等級進化
        const seed = t.padId * 1.7;
        const recoil = t.animRecoil || 0;
        const bob = Math.sin(time * 3.5 + seed) * 0.24;
        const baseSz = t.lv >= 5 ? 12.8 : t.lv >= 3 ? 11.8 : 10.8;

        const facingRight = Math.cos(t.aimAngle || 0) > 0.18;
        const flipX = (t.type === 'guanyu' || t.type === 'zhaoyun' || t.type === 'lubu' || t.type === 'zhuge')
          ? (facingRight ? -1 : 1)
          : (Math.cos(t.aimAngle || 0) < -0.18 ? -1 : 1);

        const lungeX = recoil * Math.cos(t.aimAngle || 0) * 0.95;
        const lungeZ = recoil * Math.sin(t.aimAngle || 0) * 0.95;
        entry.sprite.position.set(lungeX, 0.12 + bob, lungeZ);
        entry.sprite.scale.set(flipX * baseSz * (1 + recoil * 0.13), baseSz * (1 - recoil * 0.08), 1);

        entry.auraMat.opacity = t.lv >= 5 ? 0.65 : t.lv >= 3 ? 0.38 : 0;
        const hasSight = helpers.towerHasTrueSight(t);
        entry.sightMesh.visible = hasSight;
        if (hasSight) entry.sightMesh.rotation.z = time * 0.9;
        entry.eyeSpr.visible = hasSight;

        entry.frenzyMesh.visible = frenzy;
        if (frenzy) {
          entry.frenzyMesh.rotation.z = -time * 2.2;
          const fs = 1 + Math.sin(time * 10) * 0.06;
          entry.frenzyMesh.scale.set(fs, fs, 1);
        }

        entry.bladeGrp.visible = t.lv >= 5;
        if (t.lv >= 5) {
          entry.bladeGrp.rotation.y = time * 2.8;
          entry.bladeGrp.position.y = Math.sin(time * 4) * 0.35;
        }

        if (entry.lastLv !== t.lv) {
          entry.lastLv = t.lv;
          entry.lvSpr.material.map = this.getLvBadgeTex(t.lv);
          entry.lvSpr.material.needsUpdate = true;
        }
      });
    },

    updateHpCanvas(entry, e) {
      const ratio = Math.max(0, Math.min(1, e.hp / e.maxHp));
      const shRatio = e.maxShield > 0 ? Math.max(0, Math.min(1, e.shield / e.maxShield)) : 0;
      const key = `${Math.round(ratio * 40)}_${Math.round(shRatio * 40)}`;
      if (entry.lastHpKey === key) return;
      entry.lastHpKey = key;

      const c = entry.hpCanvas;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, c.width, c.height);

      // 血條
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.fillRect(4, 14, 120, 14);
      ctx.fillStyle = e.isBoss ? '#c084fc' : (ratio > 0.45 ? '#22c55e' : '#ef4444');
      ctx.fillRect(6, 16, Math.round(116 * ratio), 10);

      // 護盾條
      if (shRatio > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.82)';
        ctx.fillRect(4, 2, 120, 10);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(6, 4, Math.round(116 * shRatio), 6);
      }
      entry.hpTex.needsUpdate = true;
    },

    syncEnemies(state, time) {
      const alive = new Set(state.enemies);
      this.enemyMap.forEach((entry, e) => {
        if (!alive.has(e)) {
          this.scene.remove(entry.group);
          entry.sprite.material.dispose();
          entry.hpTex.dispose();
          entry.hpSpr.material.dispose();
          if (entry.shieldMesh) entry.shieldMesh.material.dispose();
          this.enemyMap.delete(e);
        }
      });

      state.enemies.forEach(e => {
        let entry = this.enemyMap.get(e);
        if (!entry) {
          const grp = new THREE.Group();

          // 接觸圓影
          const shSize = e.isBoss ? 8.2 : 4.2;
          const sh = new THREE.Mesh(
            new THREE.PlaneGeometry(shSize, shSize),
            new THREE.MeshBasicMaterial({ map: this.shared.shadowTex, transparent: true, depthWrite: false })
          );
          sh.rotation.x = -Math.PI / 2;
          sh.position.y = 0.08;
          grp.add(sh);

          // Boss 專屬旋轉紫焰魔陣
          let bossAura = null;
          if (e.isBoss) {
            bossAura = new THREE.Mesh(
              new THREE.PlaneGeometry(12.5, 12.5),
              new THREE.MeshBasicMaterial({ map: this.shared.bossAuraTex, transparent: true, opacity: 0.82, depthWrite: false })
            );
            bossAura.rotation.x = -Math.PI / 2;
            bossAura.position.y = 0.12;
            grp.add(bossAura);
          }

          // 高清敵軍立牌 Sprite
          const sprMat = new THREE.SpriteMaterial({ map: this.getEnemyTexture(e.type), transparent: true, color: 0xffffff });
          const sprite = new THREE.Sprite(sprMat);
          sprite.center.set(0.5, 0.06);
          grp.add(sprite);

          // 真 3D 透明反光泡泡護盾球體！
          let shieldMesh = null;
          if (e.maxShield > 0) {
            const sMat = new THREE.MeshPhongMaterial({
              color: 0x7dd3fc,
              emissive: 0x0c4a6e,
              specular: 0xffffff,
              shininess: 95,
              transparent: true,
              opacity: 0.42,
              depthWrite: false
            });
            shieldMesh = new THREE.Mesh(this.shared.shieldGeo, sMat);
            const sr = e.isBoss ? 6.8 : 3.9;
            shieldMesh.scale.setScalar(sr);
            shieldMesh.position.y = sr * 0.92;
            grp.add(shieldMesh);
          }

          // 血條＋護盾條 Sprite
          const hpCanvas = document.createElement('canvas');
          hpCanvas.width = 128; hpCanvas.height = 32;
          const hpTex = new THREE.CanvasTexture(hpCanvas);
          const hpSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: hpTex, transparent: true }));
          const hpW = e.isBoss ? 8.2 : 4.6;
          hpSpr.scale.set(hpW, hpW * 0.25, 1);
          hpSpr.position.y = e.isBoss ? 15.6 : 8.2;
          grp.add(hpSpr);

          // 顯形破隱標記 👁️
          let eyeSpr = null;
          if (e.stealth) {
            eyeSpr = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.shared.eyeTex, transparent: true }));
            eyeSpr.scale.set(2.0, 2.0, 1);
            eyeSpr.position.y = 9.8;
            eyeSpr.visible = false;
            grp.add(eyeSpr);
          }

          this.scene.add(grp);
          entry = { group: grp, sprite, shieldMesh, bossAura, hpCanvas, hpTex, hpSpr, eyeSpr, lastHpKey: '' };
          this.enemyMap.set(e, entry);
        }

        // 位置同步（上拱橋會自動沿橋拱抬升！）
        const by = getBridgeElevation(e.x, e.y);
        const hop = e.stunTimer > 0 ? 0 : Math.abs(Math.sin(time * 7.5 + e.prog * 0.08)) * 0.45;
        entry.group.position.set(w2x(e.x), by, w2z(e.y));

        const baseSz = e.type === 'boss_vet' ? 15.6 : e.isBoss ? 12.6 : (e.radius * 0.34);
        const hitSq = e.hitFlash > 0 ? 1.16 : 1;
        entry.sprite.position.y = 0.1 + hop;
        entry.sprite.scale.set(baseSz * hitSq, baseSz * (2 - hitSq), 1);

        // 受擊閃白 / 減速泛冰藍 / 潛行半透明
        const isHidden = e.stealth && e.revealedTimer <= 0;
        entry.sprite.material.opacity = isHidden ? (0.26 + Math.sin(time * 9) * 0.08) : 1.0;
        if (e.hitFlash > 0) entry.sprite.material.color.setHex(0xffffff);
        else if (e.slowTimer > 0) entry.sprite.material.color.setHex(0x93c5fd);
        else if (e.stunTimer > 0) entry.sprite.material.color.setHex(0xfef08a);
        else entry.sprite.material.color.setHex(0xffffff);

        if (entry.shieldMesh) {
          entry.shieldMesh.visible = e.shield > 0;
          if (e.shield > 0) {
            entry.shieldMesh.rotation.y = time * 1.4;
            const pulse = 1 + Math.sin(time * 6) * 0.04;
            const sr = (e.isBoss ? 6.8 : 3.9) * pulse;
            entry.shieldMesh.scale.setScalar(sr);
          }
        }
        if (entry.bossAura) entry.bossAura.rotation.z = -time * 1.1;
        if (entry.eyeSpr) entry.eyeSpr.visible = e.stealth && e.revealedTimer > 0;

        entry.hpSpr.material.opacity = isHidden ? 0.32 : 1.0;
        this.updateHpCanvas(entry, e);
      });
    },

    syncProjectiles(state) {
      const alive = new Set(state.projs);
      this.projMap.forEach((mesh, p) => {
        if (!alive.has(p)) {
          this.scene.remove(mesh);
          mesh.material.dispose();
          this.projMap.delete(p);
        }
      });

      state.projs.forEach(p => {
        let mesh = this.projMap.get(p);
        if (!mesh) {
          const geo = p.kind === 'crescent' ? this.shared.projCresGeo :
                      p.kind === 'spear' ? this.shared.projSpearGeo : this.shared.projOrbGeo;
          const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(p.color) });
          mesh = new THREE.Mesh(geo, mat);
          this.scene.add(mesh);
          this.projMap.set(p, mesh);
        }
        const by = getBridgeElevation(p.x, p.y);
        mesh.position.set(w2x(p.x), 2.8 + by, w2z(p.y));
        mesh.rotation.y = -(p.angle || 0) + Math.PI / 2;
      });
    },

    syncEffects(state) {
      const alive = new Set(state.effects);
      this.effectMap.forEach((obj, ef) => {
        if (!alive.has(ef)) {
          this.scene.remove(obj);
          if (obj.geometry && obj.geometry !== this.shared.partGeo) obj.geometry.dispose();
          if (obj.material) obj.material.dispose();
          this.effectMap.delete(ef);
        }
      });

      state.effects.forEach(ef => {
        const alpha = Math.max(0, ef.life / ef.maxLife);
        let obj = this.effectMap.get(ef);
        if (!obj) {
          if (ef.kind === 'beam' || ef.kind === 'heal') {
            const p1 = new THREE.Vector3(w2x(ef.x1), 3.0, w2z(ef.y1));
            const p2 = new THREE.Vector3(w2x(ef.x2), 2.6, w2z(ef.y2));
            const dist3 = Math.max(0.2, p1.distanceTo(p2));
            const rad = ef.kind === 'heal' ? 0.22 : Math.max(0.18, (ef.w || 3) * 0.085);
            const geo = new THREE.CylinderGeometry(rad, rad, dist3, 6);
            geo.translate(0, dist3 / 2, 0);
            geo.rotateX(Math.PI / 2);
            const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(ef.color), transparent: true, opacity: 0.92 });
            obj = new THREE.Mesh(geo, mat);
            obj.position.copy(p1);
            obj.lookAt(p2);
          } else if (ef.kind === 'ring') {
            const geo = new THREE.RingGeometry(0.76, 1.0, 28);
            const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(ef.color), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
            obj = new THREE.Mesh(geo, mat);
            obj.rotation.x = -Math.PI / 2;
            obj.position.set(w2x(ef.x), 0.5 + getBridgeElevation(ef.x, ef.y), w2z(ef.y));
          } else {
            const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(ef.color), transparent: true, opacity: 0.9 });
            obj = new THREE.Mesh(this.shared.partGeo, mat);
            obj.position.set(w2x(ef.x), 2.4 + Math.random() * 1.4, w2z(ef.y));
          }
          this.scene.add(obj);
          this.effectMap.set(ef, obj);
        }

        if (ef.kind === 'ring') {
          const r3 = ef.r * S * (1.15 - alpha * 0.45);
          obj.scale.set(r3, r3, 1);
          obj.material.opacity = alpha * 0.85;
        } else if (ef.kind === 'part') {
          obj.position.x = w2x(ef.x);
          obj.position.z = w2z(ef.y);
          obj.position.y += 0.05;
          obj.material.opacity = alpha;
          obj.scale.setScalar(Math.max(0.3, alpha * 1.2));
        } else {
          obj.material.opacity = alpha;
        }
      });
    },

    syncFloats(state) {
      const alive = new Set(state.floats);
      this.floatMap.forEach((spr, f) => {
        if (!alive.has(f)) {
          this.scene.remove(spr);
          if (spr.material.map) spr.material.map.dispose();
          spr.material.dispose();
          this.floatMap.delete(f);
        }
      });

      state.floats.forEach(f => {
        let spr = this.floatMap.get(f);
        if (!spr) {
          const c = document.createElement('canvas');
          c.width = 256; c.height = 64;
          const ctx = c.getContext('2d');
          const fSize = Math.min(36, Math.max(20, Math.round((f.size || 14) * 1.85)));
          ctx.font = `900 ${fSize}px "Noto Sans TC", sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(10, 14, 12, 0.92)';
          ctx.strokeText(f.text, 128, 34);
          ctx.fillStyle = f.color;
          ctx.fillText(f.text, 128, 34);
          const tex = new THREE.CanvasTexture(c);
          const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
          spr = new THREE.Sprite(mat);
          spr.scale.set(11.5, 2.9, 1);
          spr.renderOrder = 999;
          this.scene.add(spr);
          this.floatMap.set(f, spr);
        }
        const progress = 1 - Math.max(0, f.life / f.maxLife);
        spr.position.set(w2x(f.x), 5.6 + progress * 4.8, w2z(f.y));
        spr.material.opacity = Math.min(1, f.life / 0.28);
      });
    }
  };
})(window.DG);
