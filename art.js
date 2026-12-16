/* 《犬關羽：墨影塔防・武聖鍛煉錄》 v1.3.5 — 國風水墨庭院重製、2.5D 六犬建模、動態武器與 UI 頭像生成器 */
window.DG = window.DG || {};

(function(DG) {
  let bgCanvas = null;
  const dogPortraitCache = {};
  const enemyPortraitCache = {};

  // 安全圓角矩形輔助（相容舊版 iOS Safari）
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

  // 固定種子隨機（確保離屏石板紋理穩定且精緻）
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
  // 1. 離屏 2x 預繪：國風水墨古庭院（對齊概念圖質感）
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

    // 1.1 深邃水墨石地底色
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#18221e');
    g.addColorStop(0.45, '#1f2b26');
    g.addColorStop(1, '#141c19');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // 1.2 錯落青灰石磚（每塊微調明暗＋立體斜角高光）
    const bh = 46, bw = 68;
    for (let row = 0; row * bh < H; row++) {
      const y = row * bh;
      const offset = (row % 2) * (bw / 2);
      for (let x = -offset; x < W; x += bw) {
        const shade = (rand() - 0.5) * 14;
        const r = Math.round(33 + shade), gr = Math.round(45 + shade), b = Math.round(40 + shade);
        ctx.fillStyle = `rgb(${r},${gr},${b})`;
        ctx.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3);
        // 上邊微弱月光斜角
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(x + 2, y + 2, bw - 4, 2);
        // 偶發石縫裂紋
        if (rand() < 0.22) {
          ctx.strokeStyle = 'rgba(8, 12, 10, 0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          const cx = x + 12 + rand() * 38, cy = y + 10 + rand() * 24;
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + (rand() - 0.5) * 18, cy + (rand() - 0.5) * 14);
          ctx.stroke();
        }
      }
    }

    // 1.3 青苔與水墨暈染斑駁
    const mossSpots = [
      [58, 130, 58], [735, 165, 62], [95, 815, 70], [715, 790, 58],
      [395, 255, 42], [412, 620, 54], [640, 220, 44], [150, 460, 48]
    ];
    mossSpots.forEach(([mx, my, mr]) => {
      const mg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      mg.addColorStop(0, 'rgba(42, 106, 74, 0.36)');
      mg.addColorStop(0.6, 'rgba(29, 76, 54, 0.16)');
      mg.addColorStop(1, 'rgba(29, 76, 54, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    });

    // 1.4 中央翡翠錦鯉荷花池（多層次碧水＋石岸＋盛開粉荷）
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(400, 442, 178, 62, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#2d3934';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#121916';
    ctx.stroke();

    ctx.beginPath();
    ctx.ellipse(400, 442, 168, 55, 0, 0, Math.PI * 2);
    const pg = ctx.createRadialGradient(400, 434, 14, 400, 442, 172);
    pg.addColorStop(0, '#227264');
    pg.addColorStop(0.55, '#13463f');
    pg.addColorStop(0.88, '#0c2d29');
    pg.addColorStop(1, '#081d1b');
    ctx.fillStyle = pg;
    ctx.fill();

    // 池岸點綴鵝卵石
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const sx = 400 + Math.cos(a) * 172;
      const sy = 442 + Math.sin(a) * 58;
      ctx.fillStyle = i % 2 === 0 ? '#495852' : '#37443f';
      ctx.beginPath(); ctx.ellipse(sx, sy, 8, 5, a, 0, Math.PI * 2); ctx.fill();
    }

    // 荷葉與粉紅蓮花
    const lotuses = [[285, 438, 18, true], [316, 456, 13, false], [496, 430, 19, true], [524, 452, 14, false], [358, 412, 11, false]];
    lotuses.forEach(([lx, ly, lr, hasFlower]) => {
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath(); ctx.arc(lx + 2, ly + 3, lr, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#24724e';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, lr, 0.25, Math.PI * 2 - 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#43a576'; ctx.lineWidth = 1; ctx.stroke();
      if (hasFlower) {
        for (let p = 0; p < 6; p++) {
          ctx.save();
          ctx.translate(lx - 2, ly - 2);
          ctx.rotate((p / 6) * Math.PI * 2);
          ctx.fillStyle = p % 2 === 0 ? '#f9a8d4' : '#fbcfe8';
          ctx.beginPath(); ctx.ellipse(5, 0, 5.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(lx - 2, ly - 2, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    });
    ctx.restore();

    // 1.5 S 型青石古道（雙層緣石＋暖金導引紋）
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(6, 10, 8, 0.85)'; ctx.lineWidth = 72; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = '#38423d'; ctx.lineWidth = 62; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = '#4b5650'; ctx.lineWidth = 50; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = '#56625c'; ctx.lineWidth = 38; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = 'rgba(218, 174, 84, 0.34)'; ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 16]); tracePath(ctx, DG.PATH); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();

    // 1.6 雙座古風朱紅拱橋（帶木板接縫、金珠欄柱與水面倒影）
    drawBridge(ctx, 344, 334, 112, 62);
    drawBridge(ctx, 344, 484, 112, 62);

    // 1.7 上方雕花龍柱・墨影山門
    ctx.save();
    // 庭院矮牆與青瓦檐
    ctx.fillStyle = '#24302b';
    ctx.fillRect(14, 14, 286, 36);
    ctx.fillRect(500, 14, 286, 36);
    ctx.fillStyle = '#15342d';
    ctx.fillRect(10, 10, 294, 14);
    ctx.fillRect(496, 10, 294, 14);

    // 山門主體與石階
    ctx.fillStyle = '#2d3733';
    ctx.fillRect(306, 52, 188, 28);
    ctx.fillStyle = '#1a2320';
    ctx.fillRect(310, 18, 180, 56);
    // 兩側盤龍石柱
    [322, 478].forEach(px => {
      ctx.fillStyle = '#4c5752';
      ctx.fillRect(px - 10, 26, 20, 50);
      ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 1.4;
      ctx.strokeRect(px - 10, 26, 20, 50);
    });
    // 雙層飛簷青瓦
    ctx.fillStyle = '#11332c';
    ctx.beginPath();
    ctx.moveTo(268, 38);
    ctx.quadraticCurveTo(400, 0, 532, 38);
    ctx.lineTo(512, 54);
    ctx.quadraticCurveTo(400, 24, 288, 54);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e5bc66'; ctx.lineWidth = 2.2; ctx.stroke();
    // 金邊牌匾
    ctx.fillStyle = '#2b1812';
    rr(ctx, 344, 31, 112, 26, 4); ctx.fill();
    ctx.strokeStyle = '#f5d078'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.fillStyle = '#fce5a2';
    ctx.font = '900 14px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('墨 影 山 門', 400, 44.5);
    ctx.restore();

    // 1.8 下方武聖肉乾八卦祭壇
    ctx.save();
    const ag = ctx.createRadialGradient(400, 930, 8, 400, 930, 78);
    ag.addColorStop(0, 'rgba(245, 208, 120, 0.45)');
    ag.addColorStop(0.55, 'rgba(31, 122, 92, 0.22)');
    ag.addColorStop(1, 'rgba(212, 166, 74, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath(); ctx.arc(400, 930, 78, 0, Math.PI * 2); ctx.fill();

    // 八角玉金祭台
    ctx.fillStyle = '#22332c';
    drawOctagon(ctx, 400, 930, 46);
    ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#d4a64a'; ctx.stroke();

    ctx.fillStyle = '#16241f';
    ctx.beginPath(); ctx.arc(400, 930, 35, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = '#34d399'; ctx.stroke();

    ctx.font = '26px serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('🍖', 400, 924);
    ctx.fillStyle = '#fce5a2';
    ctx.font = '900 12px "Noto Sans TC", sans-serif';
    ctx.fillText('武聖祭壇', 400, 954);
    ctx.restore();

    // 1.9 四角古風石燈籠
    const lanterns = [[64, 88], [736, 88], [64, 906], [736, 906]];
    lanterns.forEach(([lx, ly]) => {
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath(); ctx.ellipse(lx + 3, ly + 15, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d4743';
      rr(ctx, lx - 13, ly - 13, 26, 26, 4); ctx.fill();
      ctx.strokeStyle = '#8b9992'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#ffe082';
      ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 1.4; ctx.stroke();
    });

    // 1.10 四周水墨暗角增加電影層次感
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
    // 橋影
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(x + 4, y + 7, w, h);
    // 橋身木板
    ctx.fillStyle = '#68271f';
    ctx.fillRect(x, y, w, h);
    for (let px = x + 5; px < x + w - 5; px += 12) {
      ctx.fillStyle = (px % 24 === 5) ? '#843429' : '#772d23';
      ctx.fillRect(px, y + 5, 9, h - 10);
    }
    // 兩側朱紅金邊欄杆與柱頭金珠
    [y - 4, y + h - 4].forEach(ry => {
      ctx.fillStyle = '#a83b2e';
      ctx.fillRect(x - 5, ry, w + 10, 8);
      ctx.strokeStyle = '#e5bc66'; ctx.lineWidth = 1.4;
      ctx.strokeRect(x - 5, ry, w + 10, 8);
      [x - 2, x + w / 2, x + w + 2].forEach(px => {
        ctx.fillStyle = '#f5d078';
        ctx.beginPath(); ctx.arc(px, ry + 4, 3.8, 0, Math.PI * 2); ctx.fill();
      });
    });
    ctx.restore();
  }

  // 動態環境層（水波、游動斑點錦鯉、暖黃燈籠呼吸光、飄浮金塵、搖曳水墨竹葉）
  DG.drawEnvironment = function(ctx, time) {
    const bg = buildBackground();
    ctx.drawImage(bg, 0, 0, DG.WORLD_W, DG.WORLD_H);

    // 荷花池細微水波紋
    ctx.save();
    ctx.strokeStyle = 'rgba(134, 239, 172, 0.14)';
    ctx.lineWidth = 1.2;
    for (let r = 0; r < 2; r++) {
      const phase = (time * 0.4 + r * 0.5) % 1;
      ctx.globalAlpha = (1 - phase) * 0.35;
      ctx.beginPath();
      ctx.ellipse(360 + r * 85, 446 - r * 8, 12 + phase * 38, 5 + phase * 14, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 游動錦鯉（含魚鰭、紅白花斑與擺尾）
    for (let k = 0; k < 3; k++) {
      const ang = time * (0.42 + k * 0.1) + k * 2.1;
      const rx = 74 + k * 24, ry = 18 + k * 7;
      const kx = 400 + Math.cos(ang) * rx;
      const ky = 442 + Math.sin(ang) * ry;
      const dir = Math.atan2(Math.cos(ang) * ry, -Math.sin(ang) * rx);
      const wag = Math.sin(time * 9 + k * 2) * 3;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(dir);
      // 胸鰭
      ctx.fillStyle = 'rgba(255, 245, 225, 0.55)';
      ctx.beginPath(); ctx.ellipse(2, -6, 4, 2, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(2, 6, 4, 2, 0.5, 0, Math.PI * 2); ctx.fill();
      // 魚身
      ctx.fillStyle = k === 0 ? '#f97316' : k === 1 ? '#fff7ed' : '#ef4444';
      ctx.beginPath(); ctx.ellipse(0, 0, 11, 4.4, 0, 0, Math.PI * 2); ctx.fill();
      if (k === 1) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(3, -1, 2.5, 0, Math.PI * 2); ctx.arc(-3, 1, 2, 0, Math.PI * 2); ctx.fill();
      }
      // 魚尾
      ctx.beginPath();
      ctx.moveTo(-9, 0);
      ctx.lineTo(-17, -4.5 + wag);
      ctx.lineTo(-17, 4.5 + wag);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 四角石燈籠暖黃呼吸光暈
    const pulse = 0.25 + Math.sin(time * 3.1) * 0.06;
    const lanterns = [[64, 88], [736, 88], [64, 906], [736, 906]];
    lanterns.forEach(([lx, ly]) => {
      const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 76);
      lg.addColorStop(0, `rgba(255, 212, 116, ${pulse})`);
      lg.addColorStop(0.5, `rgba(255, 175, 70, ${pulse * 0.35})`);
      lg.addColorStop(1, 'rgba(255, 175, 70, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lx, ly, 76, 0, Math.PI * 2); ctx.fill();
    });

    // 飄浮金塵微粒（營造水墨仙氣）
    ctx.save();
    for (let i = 0; i < 14; i++) {
      const mx = ((i * 97 + time * (10 + (i % 4) * 4)) % (DG.WORLD_W - 40)) + 20;
      const my = ((i * 131 + Math.sin(time * 0.9 + i) * 35 + time * 7) % (DG.WORLD_H - 60)) + 30;
      const alpha = 0.2 + Math.sin(time * 2.5 + i) * 0.16;
      ctx.fillStyle = i % 3 === 0 ? `rgba(110, 231, 183, ${alpha})` : `rgba(253, 224, 71, ${alpha})`;
      ctx.beginPath(); ctx.arc(mx, my, 1.5 + (i % 2), 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // 右上角＆左上角搖曳水墨竹影
    drawBambooCluster(ctx, 790, 14, time, 1);
    drawBambooCluster(ctx, 10, 26, time + 1.5, -1);
  };

  function drawBambooCluster(ctx, x, y, time, dir) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    ctx.rotate(Math.sin(time * 1.3) * 0.045);
    ctx.fillStyle = 'rgba(18, 56, 42, 0.78)';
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

    // 底座陰影
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath(); ctx.ellipse(0, 8, 33, 24, 0, 0, Math.PI * 2); ctx.fill();

    // 八角翡翠石台
    drawOctagon(ctx, 0, 0, 31);
    const pg = ctx.createRadialGradient(-6, -8, 4, 0, 0, 32);
    pg.addColorStop(0, hasTower ? '#265847' : '#2d6a54');
    pg.addColorStop(1, hasTower ? '#112a21' : '#143328');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.strokeStyle = isSelected ? '#fde047' : '#d4a64a';
    ctx.stroke();

    // 內圈玉紋
    ctx.beginPath(); ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.strokeStyle = hasTower ? 'rgba(52, 211, 153, 0.35)' : 'rgba(110, 231, 183, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    if (!hasTower) {
      const a = 0.65 + Math.sin(time * 3.2 + pad.id) * 0.28;
      ctx.strokeStyle = `rgba(167, 243, 208, ${a})`;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-9, 0); ctx.lineTo(9, 0);
      ctx.moveTo(0, -9); ctx.lineTo(0, 9);
      ctx.stroke();
    }

    // 選中旋轉金準星
    if (isSelected) {
      ctx.rotate(time * 1.6);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.arc(0, 0, 38, -0.34, 0.34);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  // =========================================================
  // 3. 高細節 2.5D 六大三國名犬核心建模（戰場與 UI 頭像共用同一套高精模型）
  // =========================================================
  function renderDogModel(ctx, type, opts) {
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
      // 腳底接觸陰影
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath(); ctx.ellipse(0, 21, 21, 8.5, 0, 0, Math.PI * 2); ctx.fill();

      // Lv.3+ 宗師光環 / Lv.5 武聖神光
      if (lv >= 3) {
        ctx.save();
        ctx.strokeStyle = lv >= 5 ? 'rgba(250, 204, 21, 0.65)' : 'rgba(52, 211, 153, 0.45)';
        ctx.lineWidth = lv >= 5 ? 2.4 : 1.6;
        ctx.beginPath(); ctx.ellipse(0, 20, 25, 11, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
      // 攻擊微彈＋呼吸微晃
      const sc = 1 + recoil * 0.12;
      ctx.translate(0, bob);
      ctx.scale(sc, 2 - sc);
    }

    // 依瞄準方向微翻轉角色朝向（保留清晰度）
    ctx.save();
    if (facingLeft) ctx.scale(-1, 1);

    // 3.1 尾巴（所有犬種皆有動態搖尾）
    drawDogTail(ctx, type, tailWag);

    // 3.2 披風（Lv.3+ 或特定武將擁有飄動披風）
    if (lv >= 3 || type === 'guanyu' || type === 'lubu' || type === 'zhuge') {
      const sway = Math.sin(time * 4.5 + (opts.seed || 0)) * 3;
      ctx.fillStyle = type === 'guanyu' ? '#145a48' :
                      type === 'zhaoyun' ? '#1d4ed8' :
                      type === 'zhangfei' ? '#7f1d1d' :
                      type === 'zhuge' ? '#1e3a8a' :
                      type === 'lubu' ? '#9f1239' : '#b45309';
      ctx.beginPath();
      ctx.moveTo(-13, 0);
      ctx.quadraticCurveTo(-24, 10, -21 + sway, 22);
      ctx.lineTo(15 + sway * 0.4, 20);
      ctx.quadraticCurveTo(18, 9, 13, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 1.1; ctx.stroke();
    }

    // 3.3 戰甲軀幹＋金肩甲＋腰帶＋小腳掌
    drawDogArmor(ctx, type, lv);

    // 3.4 各犬種專屬高細節頭部與配件
    if (type === 'guanyu') drawHeadGuanyu(ctx, time, lv);
    else if (type === 'zhaoyun') drawHeadZhaoyun(ctx, lv);
    else if (type === 'zhangfei') drawHeadZhangfei(ctx, lv);
    else if (type === 'zhuge') drawHeadZhuge(ctx, time, lv);
    else if (type === 'lubu') drawHeadLubu(ctx, time, lv);
    else drawHeadLiubei(ctx, lv);

    // 3.5 手持神兵（會隨攻擊後座力揮砍／突刺！）
    drawDogWeapon(ctx, type, lv, recoil, time, isPortrait);

    ctx.restore(); // 結束左右翻轉

    // 3.6 Lv.5 專屬環繞靈氣飛刃／八卦符（概念圖標誌細節！）
    if (!isPortrait && lv >= 5) {
      const count = type === 'guanyu' ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const a = time * 2.8 + (i / count) * Math.PI * 2;
        const ox = Math.cos(a) * 32;
        const oy = Math.sin(a) * 14 - 4;
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = DG.DOGS[type].color;
        ctx.beginPath();
        ctx.moveTo(6, 0); ctx.lineTo(-4, -2.6); ctx.lineTo(-4, 2.6);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function drawDogTail(ctx, type, wag) {
    ctx.save();
    ctx.translate(-14, 11);
    ctx.rotate(-0.4 + wag);
    if (type === 'guanyu') {
      ctx.fillStyle = '#5c4033';
      ctx.beginPath(); ctx.arc(-5, -3, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'zhaoyun') {
      ctx.fillStyle = '#eab354';
      ctx.beginPath(); ctx.ellipse(-7, -3, 9, 4, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'zhangfei') {
      // 柴犬捲尾
      ctx.strokeStyle = '#d26928'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(-4, -6, 6, 0.2, Math.PI * 1.45); ctx.stroke();
    } else if (type === 'zhuge') {
      ctx.fillStyle = '#1f2937';
      ctx.beginPath(); ctx.ellipse(-7, -2, 8.5, 3.6, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(-13, -4, 3, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'lubu') {
      // 柯基招牌小吐司屁股圓尾
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(-3, -1, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      // 薩摩耶蓬鬆大捲尾
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.arc(-6, -6, 7.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawDogArmor(ctx, type, lv) {
    const bodyCol = type === 'guanyu' ? '#175944' :
                    type === 'zhaoyun' ? '#3b4a5e' :
                    type === 'zhangfei' ? '#581c1c' :
                    type === 'zhuge' ? '#1e3a6d' :
                    type === 'lubu' ? '#4a1525' : '#9a6b18';
    const trimCol = lv >= 5 ? '#fef08a' : '#d4a64a';
    const pawCol = type === 'guanyu' ? '#634435' :
                   type === 'zhaoyun' ? '#f2be63' :
                   type === 'zhangfei' ? '#d97332' :
                   type === 'zhuge' ? '#f8fafc' :
                   type === 'lubu' ? '#fff7ed' : '#ffffff';

    // 小短腿與腳掌
    ctx.fillStyle = pawCol;
    ctx.beginPath(); ctx.ellipse(-7, 19, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, 19, 5, 3.5, 0, 0, Math.PI * 2); ctx.fill();

    // 鎧甲胸腹
    const ag = ctx.createLinearGradient(-14, 2, 14, 18);
    ag.addColorStop(0, bodyCol);
    ag.addColorStop(1, '#111816');
    ctx.fillStyle = ag;
    rr(ctx, -14, 1, 28, 17, 7);
    ctx.fill();
    ctx.strokeStyle = trimCol; ctx.lineWidth = 1.6; ctx.stroke();

    // 胸甲鱗紋 / 金扣腰帶
    ctx.fillStyle = '#2a1c14';
    ctx.fillRect(-13, 11, 26, 4);
    ctx.fillStyle = trimCol;
    ctx.beginPath(); ctx.arc(0, 13, 3.2, 0, Math.PI * 2); ctx.fill();

    // 兩側肩甲（Lv.3 以上加大金邊肩甲）
    const shR = lv >= 3 ? 6.5 : 5;
    [-13, 13].forEach(sx => {
      ctx.fillStyle = bodyCol;
      ctx.beginPath(); ctx.arc(sx, 5, shR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = trimCol; ctx.lineWidth = 1.4; ctx.stroke();
    });
  }

  // 1. 貴賓・關羽（Rocky 招牌捲毛＋墨綠火焰關公帽＋超濃黑長髯＋死亡斜眼）
  function drawHeadGuanyu(ctx, time, lv) {
    // 隨風飄動的墨綠帽尾布
    const sway = Math.sin(time * 4) * 3;
    ctx.fillStyle = '#186655';
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.quadraticCurveTo(-24, -10, -25 + sway, 4);
    ctx.lineTo(-15 + sway * 0.5, 2);
    ctx.quadraticCurveTo(-15, -8, -8, -14);
    ctx.closePath();
    ctx.fill();

    // 灰咖啡捲毛雙耳＋蓬鬆捲毛雲朵頭
    ctx.fillStyle = '#563a2d';
    ctx.beginPath();
    ctx.arc(-14, -7, 7, 0, Math.PI * 2);
    ctx.arc(-15, -1, 5.5, 0, Math.PI * 2);
    ctx.arc(14, -7, 7, 0, Math.PI * 2);
    ctx.arc(15, -1, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // 臉部捲毛層次
    const fg = ctx.createRadialGradient(-3, -11, 3, 0, -8, 16);
    fg.addColorStop(0, '#7c5643');
    fg.addColorStop(1, '#4f3528');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill();
    // 頭頂與兩頰捲毛顆粒感
    ctx.fillStyle = '#6f4c3a';
    [[-9,-12,4.5],[9,-12,4.5],[-10,-4,4],[10,-4,4],[0,-4,6.5]].forEach(([px,py,pr]) => {
      ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
    });

    // 經典墨綠關公帽＋紅頭帶＋祥雲飾＋紅火焰徽章
    ctx.fillStyle = '#1a6b58';
    ctx.beginPath(); ctx.arc(0, -15, 14.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#0e4236'; ctx.lineWidth = 1.2; ctx.stroke();
    // 帽頂丸子
    ctx.fillStyle = '#145244';
    ctx.beginPath(); ctx.arc(0, -28, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5b2b20'; ctx.fillRect(-5, -26, 10, 2.5);
    // 紅布頭帶
    ctx.fillStyle = '#c83232';
    rr(ctx, -15, -18, 30, 5.5, 2.5); ctx.fill();
    // 左側銀灰祥雲裝飾
    ctx.fillStyle = '#cbd5e1';
    ctx.beginPath(); ctx.arc(-11, -19, 3.8, 0, Math.PI * 2); ctx.arc(-14, -22, 2.5, 0, Math.PI * 2); ctx.fill();
    // 正面火焰紋章
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(0, -27); ctx.lineTo(6.5, -18.5); ctx.lineTo(0, -15); ctx.lineTo(-6.5, -18.5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.moveTo(0, -24.5); ctx.lineTo(4, -18.5); ctx.lineTo(0, -16.5); ctx.lineTo(-4, -18.5);
    ctx.closePath(); ctx.fill();

    // 招牌「死亡斜眼」（白眼珠比例大＋黑瞳偏右斜視）
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(-5.5, -10, 3.6, 2.5, -0.08, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5.5, -10, 3.6, 2.5, 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#140c08';
    ctx.beginPath(); ctx.arc(-3.9, -10, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(7.1, -10, 1.8, 0, Math.PI * 2); ctx.fill();
    // 壓低眼皮增添無奈威壓感
    ctx.strokeStyle = '#3b241a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(-2, -11.5); ctx.moveTo(2, -11.5); ctx.lineTo(9, -12); ctx.stroke();

    // 小黑鼻頭
    ctx.fillStyle = '#1a120e';
    ctx.beginPath(); ctx.ellipse(0, -5.5, 3, 2.2, 0, 0, Math.PI * 2); ctx.fill();

    // 超濃密飄逸黑長美髯（多束毛流）
    const beardSway = Math.sin(time * 3.8) * 1.8;
    ctx.fillStyle = '#141414';
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.quadraticCurveTo(-13, 10, -4 + beardSway, 17);
    ctx.quadraticCurveTo(0, 21, 5 + beardSway, 17);
    ctx.quadraticCurveTo(13, 10, 11, -3);
    ctx.quadraticCurveTo(0, 1, -11, -3);
    ctx.closePath();
    ctx.fill();
    // 美髯微光線條
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-4, 1); ctx.quadraticCurveTo(-5, 9, -2 + beardSway, 14);
    ctx.moveTo(4, 1); ctx.quadraticCurveTo(5, 9, 2 + beardSway, 14);
    ctx.stroke();

    // Lv.5 斜眼翠金微光
    if (lv >= 5) {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.8)';
      ctx.beginPath(); ctx.arc(7.2, -10, 1.6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 2. 黃金獵犬・趙雲
  function drawHeadZhaoyun(ctx, lv) {
    // 蓬鬆垂耳
    ctx.fillStyle = '#c9882b';
    ctx.beginPath(); ctx.ellipse(-14, -4, 5.5, 11.5, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -4, 5.5, 11.5, -0.25, 0, Math.PI * 2); ctx.fill();

    // 奶油金毛頭與頸毛
    const fg = ctx.createRadialGradient(-2, -11, 3, 0, -8, 16);
    fg.addColorStop(0, '#fbd38d');
    fg.addColorStop(1, '#d99635');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill();

    // 溫暖吻部
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath(); ctx.ellipse(0, -3, 7.5, 5.8, 0, 0, Math.PI * 2); ctx.fill();

    // 常山銀龍戰冠＋紅纓
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(-11, -18); ctx.lineTo(-6, -24); ctx.lineTo(0, -29); ctx.lineTo(6, -24); ctx.lineTo(11, -18);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = lv >= 5 ? '#facc15' : '#64748b'; ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(0, -21, 2.8, 0, Math.PI * 2); ctx.fill();

    // 陽光眼神與微笑
    drawExpressiveEyes(ctx, -5.5, 5.5, -10, '#1e293b', true);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.ellipse(0, -5, 3, 2.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#78350f'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.arc(-2, -1.8, 2.2, 0.2, Math.PI - 0.2); ctx.arc(2, -1.8, 2.2, 0.2, Math.PI - 0.2); ctx.stroke();
  }

  // 3. 柴犬・張飛
  function drawHeadZhangfei(ctx, lv) {
    // 柴犬招牌尖立耳＋淺色耳內
    [[-1, 1], [1, -1]].forEach(([s]) => {
      ctx.fillStyle = '#c85e22';
      ctx.beginPath(); ctx.moveTo(s * 13, -14); ctx.lineTo(s * 15, -28); ctx.lineTo(s * 4, -19); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fde6c4';
      ctx.beginPath(); ctx.moveTo(s * 11, -15); ctx.lineTo(s * 13, -24); ctx.lineTo(s * 6, -18); ctx.closePath(); ctx.fill();
    });

    // 赤柴圓臉＋招牌奶油頰白毛
    ctx.fillStyle = '#d46a29';
    ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1d6';
    ctx.beginPath(); ctx.ellipse(0, -2.5, 11.5, 7.5, 0, 0, Math.PI * 2); ctx.fill();
    // 柴犬豆豆眉白點
    ctx.beginPath(); ctx.arc(-5, -13, 2.2, 0, Math.PI * 2); ctx.arc(5, -13, 2.2, 0, Math.PI * 2); ctx.fill();

    // 戰盔額帶
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(-12, -20, 24, 4);
    ctx.fillStyle = lv >= 5 ? '#fde047' : '#d4a64a';
    ctx.beginPath(); ctx.arc(0, -18, 3.2, 0, Math.PI * 2); ctx.fill();

    // 粗黑怒眉＋兇萌虎眼＋張嘴怒吼小虎牙
    drawExpressiveEyes(ctx, -5.5, 5.5, -8.5, '#111827', false);
    ctx.strokeStyle = '#111'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-10, -13.5); ctx.lineTo(-2.5, -10.5); ctx.moveTo(10, -13.5); ctx.lineTo(2.5, -10.5); ctx.stroke();

    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.ellipse(0, -5, 3, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#991b1b';
    ctx.beginPath(); ctx.ellipse(0, -0.5, 4.5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(-3, -2); ctx.lineTo(-2, 0.8); ctx.lineTo(-1, -2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(3, -2); ctx.lineTo(2, 0.8); ctx.lineTo(1, -2); ctx.fill();
  }

  // 4. 邊境牧羊犬・諸葛亮
  function drawHeadZhuge(ctx, time, lv) {
    // 半立折耳
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(-18, -23); ctx.lineTo(-5, -19); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(12, -14); ctx.lineTo(18, -23); ctx.lineTo(5, -19); ctx.closePath(); ctx.fill();

    // 黑白邊牧經典開臉
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath(); ctx.ellipse(0, -2, 8.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-3, -19); ctx.lineTo(3, -19); ctx.lineTo(5, -5); ctx.lineTo(-5, -5); ctx.closePath(); ctx.fill();

    // 諸葛高冠綸巾＋八卦金飾
    ctx.fillStyle = '#1d4ed8';
    rr(ctx, -10, -28, 20, 12, 3); ctx.fill();
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.fillStyle = '#f5d078';
    ctx.fillRect(-13, -18, 26, 3.5);
    ctx.beginPath(); ctx.arc(0, -22, 3.5, 0, Math.PI * 2); ctx.fill();

    // 睿智藍瞳
    drawExpressiveEyes(ctx, -5.5, 5.5, -9, '#38bdf8', true);
    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.ellipse(0, -4.5, 2.8, 2, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 5. 柯基・呂布
  function drawHeadLubu(ctx, time, lv) {
    const plumeSway = Math.sin(time * 4.2) * 4;
    // 超長霸氣雙雉雞翎
    ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-3, -24); ctx.bezierCurveTo(-18, -38, -30, -32 + plumeSway, -34, -18 + plumeSway);
    ctx.moveTo(3, -24); ctx.bezierCurveTo(18, -38, 30, -32 - plumeSway, 34, -18 - plumeSway);
    ctx.stroke();
    ctx.strokeStyle = '#fde047'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3, -24); ctx.bezierCurveTo(-17, -36, -28, -30 + plumeSway, -32, -18 + plumeSway);
    ctx.moveTo(3, -24); ctx.bezierCurveTo(17, -36, 28, -30 - plumeSway, 32, -18 - plumeSway);
    ctx.stroke();

    // 柯基超大雷達耳
    [[-1, -0.32], [1, 0.32]].forEach(([s, rot]) => {
      ctx.save();
      ctx.translate(s * 12, -19);
      ctx.rotate(rot);
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.ellipse(0, 0, 6.5, 12.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath(); ctx.ellipse(0, 1, 3.8, 8.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // 柯基臉＋白色鼻樑線
    ctx.fillStyle = '#ea8a1e';
    ctx.beginPath(); ctx.arc(0, -8, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath(); ctx.ellipse(0, -2, 8.5, 6.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(-2.5, -16, 5, 11);

    // 紫金束髮冠
    ctx.fillStyle = '#fbbf24';
    rr(ctx, -6.5, -25, 13, 8, 2); ctx.fill();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath(); ctx.arc(0, -21, 2.5, 0, Math.PI * 2); ctx.fill();

    // 殺氣赤瞳
    drawExpressiveEyes(ctx, -5.5, 5.5, -9, '#b91c1c', false);
    ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(-3, -10.5); ctx.moveTo(9, -12); ctx.lineTo(3, -10.5); ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.ellipse(0, -4.5, 2.8, 2, 0, 0, Math.PI * 2); ctx.fill();
  }

  // 6. 薩摩耶・劉備
  function drawHeadLiubei(ctx, lv) {
    // 蓬鬆雪白圍脖毛
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath(); ctx.arc(0, -4, 17, 0, Math.PI * 2); ctx.fill();
    // 白色三角耳
    [[-1], [1]].forEach(([s]) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(s * 12, -15); ctx.lineTo(s * 11, -27); ctx.lineTo(s * 3, -19); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fecdd3';
      ctx.beginPath(); ctx.moveTo(s * 10, -16); ctx.lineTo(s * 10, -23); ctx.lineTo(s * 5, -18); ctx.closePath(); ctx.fill();
    });
    // 圓滾雪白臉
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, -8, 14.5, 0, Math.PI * 2); ctx.fill();
    // 漢昭烈帝小金冠
    ctx.fillStyle = '#f59e0b';
    rr(ctx, -8, -24, 16, 6.5, 2); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(0, -21, 2.5, 0, Math.PI * 2); ctx.fill();
    // 治癒彎彎笑眼＋粉紅腮紅＋小舌頭
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(-5.5, -9, 3.2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(5.5, -9, 3.2, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
    ctx.beginPath(); ctx.ellipse(-9, -5.5, 3, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -5.5, 3, 1.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.ellipse(0, -5, 2.8, 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath(); ctx.ellipse(0, -0.5, 3.6, 4.6, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawExpressiveEyes(ctx, lx, rx, y, color, bright) {
    [lx, rx].forEach(ex => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex, y, 3.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(ex, y, 2.2, 0, Math.PI * 2); ctx.fill();
      if (bright) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(ex - 0.8, y - 0.8, 0.9, 0, Math.PI * 2); ctx.fill();
      }
    });
  }

  // 3.5 六大專屬神兵（支援揮擊動態＋Lv.3/5 發光特效）
  function drawDogWeapon(ctx, type, lv, recoil, time, isPortrait) {
    ctx.save();
    const swing = isPortrait ? 0 : recoil * 0.95;
    const glow = lv >= 4;

    if (type === 'guanyu') {
      // 青龍偃月刀（右側斜握，攻擊時大幅斬擊）
      ctx.translate(15, 6);
      ctx.rotate(-0.35 + swing);
      ctx.strokeStyle = '#92400e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -18); ctx.stroke();
      // 龍頭護手
      ctx.fillStyle = '#f5d078';
      ctx.beginPath(); ctx.arc(0, -14, 3.8, 0, Math.PI * 2); ctx.fill();
      // 翡翠月牙巨刃
      const bg = ctx.createLinearGradient(0, -32, 14, -14);
      bg.addColorStop(0, '#a7f3d0');
      bg.addColorStop(0.5, '#10b981');
      bg.addColorStop(1, '#065f46');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-1, -15);
      ctx.quadraticCurveTo(13, -20, 8, -34);
      ctx.quadraticCurveTo(1, -28, -2, -16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = glow ? '#fef08a' : '#d1fae5'; ctx.lineWidth = 1.2; ctx.stroke();
    } else if (type === 'zhaoyun') {
      // 龍膽亮銀槍（攻擊時向前突刺）
      ctx.translate(14 + recoil * 10, 5);
      ctx.rotate(0.25);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(-8, 12); ctx.lineTo(14, -18); ctx.stroke();
      // 紅纓
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(10, -13, 3.5, 0, Math.PI * 2); ctx.fill();
      // 銀槍頭
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(19, -25); ctx.lineTo(10, -17); ctx.lineTo(14, -13); ctx.closePath(); ctx.fill();
    } else if (type === 'zhangfei') {
      // 丈八蛇矛（蜿蜒波浪黑金矛刃）
      ctx.translate(15, 6);
      ctx.rotate(-0.2 + swing * 1.1);
      ctx.strokeStyle = '#27272a'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(0, 14); ctx.lineTo(0, -14); ctx.stroke();
      ctx.strokeStyle = glow ? '#f87171' : '#e2e8f0'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, -14); ctx.quadraticCurveTo(5, -19, 0, -23); ctx.quadraticCurveTo(-5, -27, 1, -33);
      ctx.stroke();
    } else if (type === 'zhuge') {
      // 白色鵝毛羽扇（輕搖）
      ctx.translate(14, 7);
      ctx.rotate(Math.sin(time * 4) * 0.16 + swing * 0.5);
      ctx.strokeStyle = '#b45309'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(0, 8); ctx.lineTo(2, -4); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath(); ctx.ellipse(4, -10, 8.5, 11, 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1.2; ctx.stroke();
    } else if (type === 'lubu') {
      // 方天畫戟（雙月牙赤金戰戟）
      ctx.translate(15, 6);
      ctx.rotate(-0.25 + swing);
      ctx.strokeStyle = '#450a0a'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(0, 15); ctx.lineTo(0, -26); ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(3.5, -22); ctx.lineTo(-3.5, -22); ctx.closePath(); ctx.fill();
      // 雙側月牙刃
      ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(4, -21, 6, -1.2, 1.2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-4, -21, 6, Math.PI - 1.2, Math.PI + 1.2);
      ctx.stroke();
    } else {
      // 薩摩耶劉備：雙股肉乾劍（左右開弓）
      ctx.translate(14, 7);
      ctx.rotate(-0.3 + swing * 0.7);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-1.5, -2, 3, 9);
      ctx.fillStyle = '#d97706';
      rr(ctx, -4, -16, 8, 15, 3); ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();
  }

  // 戰場犬將繪製入口
  DG.drawDogTower = function(ctx, tower, time, frenzy, hasTrueSight) {
    ctx.save();
    ctx.translate(tower.x, tower.y);

    // 反隱真視八卦陣紋
    if (hasTrueSight) {
      ctx.save();
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.58)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 4]);
      ctx.rotate(time * 0.85);
      ctx.beginPath(); ctx.arc(0, 0, 33, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    // 主公灑肉乾狂熱光環
    if (frenzy) {
      ctx.beginPath();
      ctx.arc(0, 0, 36 + Math.sin(time * 10) * 3, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }

    // 繪製 2.5D 高細節模型
    renderDogModel(ctx, tower.type, {
      lv: tower.lv,
      time,
      recoil: tower.animRecoil || 0,
      aimAngle: tower.aimAngle || 0,
      seed: tower.padId * 1.7,
      isPortrait: false
    });

    // 等級金框徽章
    ctx.fillStyle = '#0f1714';
    rr(ctx, -17, 15, 34, 13.5, 6); ctx.fill();
    ctx.strokeStyle = tower.lv >= 5 ? '#fef08a' : '#d4a64a';
    ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = tower.lv >= 5 ? '#fde047' : '#f8e6b8';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`Lv.${tower.lv}`, 0, 22);

    // 反隱眼徽章
    if (hasTrueSight) {
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath(); ctx.arc(20, -22, 8.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.font = '10px sans-serif';
      ctx.fillText('👁', 20, -21.5);
    }

    ctx.restore();
  };

  // =========================================================
  // 4. 高解析 UI 武將頭像 & 敵軍頭像生成器（自動快取 DataURL）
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

    // 水墨玉金圓角背景
    const bg = ctx.createRadialGradient(64, 52, 10, 64, 64, 72);
    bg.addColorStop(0, tier >= 5 ? '#2a4a3a' : '#1f372e');
    bg.addColorStop(1, '#0e1714');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 128, 128);

    // 專屬武將色光暈
    const aura = ctx.createRadialGradient(64, 60, 4, 64, 60, 56);
    aura.addColorStop(0, def.color + '44');
    aura.addColorStop(1, def.color + '00');
    ctx.fillStyle = aura;
    ctx.beginPath(); ctx.arc(64, 60, 56, 0, Math.PI * 2); ctx.fill();

    // 內飾金圈
    ctx.strokeStyle = 'rgba(212, 166, 74, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(64, 64, 54, 0, Math.PI * 2); ctx.stroke();

    // 繪製放大置中的犬將立繪模型
    ctx.save();
    ctx.translate(60, 74);
    ctx.scale(1.88, 1.88);
    renderDogModel(ctx, type, { lv: tier, time: 0.4, recoil: 0, aimAngle: 0, isPortrait: true });
    ctx.restore();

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
    bg.addColorStop(0, '#2a2233');
    bg.addColorStop(1, '#111418');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 96, 96);

    const def = DG.ENEMIES[type];
    const mock = {
      type,
      isBoss: !!def.isBoss,
      x: 0, y: 0, prog: 0,
      hp: 100, maxHp: 100,
      shield: def.shieldRatio ? 80 : 0,
      maxShield: def.shieldRatio ? 80 : 0,
      stealth: false, revealedTimer: 1,
      healPulse: 0, hitFlash: 0, slowTimer: 0, stunTimer: 0,
      radius: def.radius
    };

    ctx.save();
    ctx.translate(48, 54);
    ctx.scale(1.25, 1.25);
    drawEnemyBody(ctx, mock, 0, false);
    ctx.restore();

    const url = c.toDataURL('image/png');
    enemyPortraitCache[type] = url;
    return url;
  };

  // =========================================================
  // 5. 高細節敵軍建模繪製
  // =========================================================
  function drawEnemyBody(ctx, e, time, showBars = true) {
    const flash = e.hitFlash > 0;
    const r = e.radius;
    const hop = Math.abs(Math.sin(time * 7 + (e.prog || 0) * 0.08)) * 3;
    ctx.translate(0, -hop);

    if (e.type === 'slime') {
      const sg = ctx.createRadialGradient(-5, -4, 2, 0, 2, r);
      sg.addColorStop(0, flash ? '#ffffff' : '#fbcfe8');
      sg.addColorStop(1, flash ? '#ffffff' : '#ec4899');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(0, 2, r, Math.PI, 0);
      ctx.quadraticCurveTo(r, r * 0.85, 0, r * 0.85);
      ctx.quadraticCurveTo(-r, r * 0.85, -r, 2);
      ctx.fill();
      if (!flash) {
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        ctx.beginPath(); ctx.ellipse(-6, -5, 5, 2.8, -0.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f2937';
        ctx.beginPath(); ctx.arc(-5, 3, 2.2, 0, Math.PI * 2); ctx.arc(5, 3, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'bubble_shield') {
      const bg = ctx.createRadialGradient(-4, -4, 2, 0, 0, r * 0.78);
      bg.addColorStop(0, flash ? '#ffffff' : '#a5b4fc');
      bg.addColorStop(1, flash ? '#ffffff' : '#4f46e5');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.74, 0, Math.PI * 2); ctx.fill();
      if (!flash) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(-5.5, -2, 3.2, 0, Math.PI * 2); ctx.arc(5.5, -2, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e1b4b';
        ctx.beginPath(); ctx.arc(-5.5, -2, 1.5, 0, Math.PI * 2); ctx.arc(5.5, -2, 1.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'flea_assassin') {
      ctx.fillStyle = flash ? '#ffffff' : '#3b155e';
      ctx.beginPath(); ctx.ellipse(0, 2, r * 0.94, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 1.6; ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-r * 0.78, -5, r * 1.56, 4.2);
        // 飄動紅頭帶尾
        ctx.beginPath(); ctx.moveTo(-r * 0.75, -3); ctx.lineTo(-r * 1.35, -7); ctx.lineTo(-r * 1.2, -1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#f0abfc';
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(-1, 1); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(6, -1); ctx.lineTo(1, 1); ctx.lineTo(5, 3); ctx.closePath(); ctx.fill();
        // 雙小苦無
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(r * 0.7, 2); ctx.lineTo(r * 1.3, -4); ctx.stroke();
      }
    } else if (e.type === 'medic_syringe') {
      ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0';
      rr(ctx, -r * 0.56, -r * 0.8, r * 1.12, r * 1.48, 6); ctx.fill();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.8; ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-r * 0.42, -2, r * 0.84, r * 0.56);
        // 刻度線
        ctx.strokeStyle = '#64748b'; ctx.lineWidth = 1;
        [-6, 0, 6].forEach(ky => { ctx.beginPath(); ctx.moveTo(-r * 0.45, ky); ctx.lineTo(-r * 0.15, ky); ctx.stroke(); });
        // 護士帽＋紅十字
        ctx.fillStyle = '#ffffff';
        rr(ctx, -10, -r - 5, 20, 10, 2); ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-2, -r - 3, 4, 6);
        ctx.fillRect(-4, -r - 1, 8, 2);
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
      dg.addColorStop(0, flash ? '#ffffff' : (e.isBoss ? '#f43f5e' : '#f9a8d4'));
      dg.addColorStop(1, flash ? '#ffffff' : (e.isBoss ? '#9d174d' : '#db2777'));
      ctx.fillStyle = dg;
      rr(ctx, -r * 0.92, -r * 0.62, r * 1.65, r * 0.92, 9); ctx.fill();
      ctx.fillRect(-r * 0.16, r * 0.2, r * 0.46, r * 0.78);
      if (!flash) {
        ctx.fillStyle = '#1f2937'; ctx.fillRect(r * 0.68, -r * 0.46, r * 0.24, r * 0.6);
        ctx.strokeStyle = '#111'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-7, -5); ctx.lineTo(2, -1); ctx.stroke();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-2, 0, 2.6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'clipper' || e.type === 'boss_clipper') {
      const cg = ctx.createLinearGradient(-r, -r, r, r);
      cg.addColorStop(0, flash ? '#ffffff' : '#e2e8f0');
      cg.addColorStop(1, flash ? '#ffffff' : '#64748b');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.3); ctx.lineTo(r, -r * 0.72); ctx.lineTo(r, r * 0.5); ctx.lineTo(-r, r * 0.3);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1e293b'; ctx.lineWidth = 2; ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(3, -2, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'boss_vet') {
      // 墨影魔王・白袍獸醫（紫焰光環＋角盔＋紅十字白袍）
      const aura = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.45);
      aura.addColorStop(0, 'rgba(168, 85, 247, 0.42)');
      aura.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = flash ? '#ffffff' : '#1b1629';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 3; ctx.stroke();
      if (!flash) {
        // 惡魔角盔
        ctx.fillStyle = '#4c1d95';
        ctx.beginPath(); ctx.moveTo(-18, -28); ctx.lineTo(-30, -44); ctx.lineTo(-8, -34); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(18, -28); ctx.lineTo(30, -44); ctx.lineTo(8, -34); ctx.closePath(); ctx.fill();
        // 白袍與紅十字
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

    // 虹彩泡泡護盾罩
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
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👁️', 0, -r - 17);
      }
      const bw = e.isBoss ? 70 : 36;
      const bh = e.isBoss ? 7 : 5;
      const by = -r - (e.isBoss ? 15 : 11);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(-bw / 2, by, bw, bh);
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = e.isBoss ? '#c084fc' : (ratio > 0.45 ? '#22c55e' : '#ef4444');
      ctx.fillRect(-bw / 2 + 1, by + 1, (bw - 2) * ratio, bh - 2);

      if (e.maxShield > 0 && e.shield > 0) {
        const shRatio = Math.max(0, e.shield / e.maxShield);
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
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
    if (isHidden) {
      ctx.globalAlpha = 0.28 + Math.sin(time * 9 + e.prog * 0.05) * 0.08;
    }

    const hitSquish = e.hitFlash > 0 ? 1.14 : 1;
    ctx.scale(hitSquish, 2 - hitSquish);

    ctx.fillStyle = 'rgba(0,0,0,0.36)';
    ctx.beginPath(); ctx.ellipse(0, e.radius * 0.78, e.radius * 0.86, e.radius * 0.35, 0, 0, Math.PI * 2); ctx.fill();

    if (e.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.78)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2); ctx.stroke();
    }
    if (e.stunTimer > 0) {
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -e.radius - 8, 6, 0, Math.PI * 2); ctx.stroke();
    }

    drawEnemyBody(ctx, e, time, true);
    ctx.restore();
  };

  // =========================================================
  // 6. 水墨發光彈道繪製
  // =========================================================
  DG.drawProjectile = function(ctx, p) {
    if (p.trail && p.trail.length > 1) {
      for (let i = 1; i < p.trail.length; i++) {
        const t0 = p.trail[i - 1], t1 = p.trail[i];
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = (i / p.trail.length) * 0.65;
        ctx.lineWidth = (i / p.trail.length) * (p.size * 1.55);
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
      // 青龍發光月牙刀氣
      ctx.beginPath();
      ctx.arc(0, 0, p.size * 1.9, -1.15, 1.15);
      ctx.arc(-4.5, 0, p.size * 1.4, 1.0, -1.0, true);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ecfdf5'; ctx.lineWidth = 1.2; ctx.stroke();
    } else if (p.kind === 'spear') {
      ctx.beginPath();
      ctx.moveTo(p.size * 2.5, 0);
      ctx.lineTo(-p.size * 1.3, -p.size * 0.72);
      ctx.lineTo(-p.size * 1.3, p.size * 0.72);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath(); ctx.arc(p.size * 0.8, 0, p.size * 0.35, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.arc(-p.size * 0.25, -p.size * 0.25, p.size * 0.35, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };
})(window.DG);
