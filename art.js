/* 《犬關羽：墨影塔防・武聖鍛煉錄》 v1.3 — 國風水墨錦鯉庭院、六大犬將、三大特種敵軍與戰鬥特效 */
window.DG = window.DG || {};

(function(DG) {
  let bgCanvas = null;

  function buildBackground() {
    if (bgCanvas) return bgCanvas;
    const W = DG.WORLD_W, H = DG.WORLD_H;
    const c = document.createElement('canvas');
    c.width = W * 2;
    c.height = H * 2;
    const ctx = c.getContext('2d');
    ctx.scale(2, 2);

    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#1c2623');
    g.addColorStop(0.5, '#202b27');
    g.addColorStop(1, '#161f1c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(10, 16, 14, 0.35)';
    ctx.lineWidth = 1;
    for (let y = 0; y < H; y += 44) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      const offset = (Math.floor(y / 44) % 2) * 32;
      for (let x = offset; x < W; x += 64) {
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 44); ctx.stroke();
      }
    }

    const mossSpots = [[65,120,45],[720,160,55],[110,820,60],[710,780,50],[390,260,36],[410,610,48]];
    mossSpots.forEach(([mx, my, mr]) => {
      const mg = ctx.createRadialGradient(mx, my, 4, mx, my, mr);
      mg.addColorStop(0, 'rgba(42, 92, 66, 0.34)');
      mg.addColorStop(1, 'rgba(42, 92, 66, 0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(mx, my, mr, 0, Math.PI * 2); ctx.fill();
    });

    // 中央錦鯉荷花池
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(400, 442, 168, 56, 0, 0, Math.PI * 2);
    const pg = ctx.createRadialGradient(400, 435, 16, 400, 442, 175);
    pg.addColorStop(0, '#1c5c52');
    pg.addColorStop(0.65, '#123a35');
    pg.addColorStop(1, '#0b2220');
    ctx.fillStyle = pg;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#3b4a44';
    ctx.stroke();

    const pads = [[295,436,16],[322,452,12],[492,430,17],[518,452,13]];
    pads.forEach(([lx, ly, lr]) => {
      ctx.fillStyle = '#246648';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.arc(lx, ly, lr, 0.25, Math.PI * 2 - 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#3c8d67';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    ctx.restore();

    // S 型青石古道
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0d1412'; ctx.lineWidth = 68; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = '#3e4742'; ctx.lineWidth = 58; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = '#4e5852'; ctx.lineWidth = 46; tracePath(ctx, DG.PATH); ctx.stroke();
    ctx.strokeStyle = 'rgba(212, 166, 74, 0.28)'; ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 16]); tracePath(ctx, DG.PATH); ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();

    // 紅木拱橋
    drawBridge(ctx, 350, 336, 100, 58);
    drawBridge(ctx, 350, 486, 100, 58);

    // 上方妖獸山門
    ctx.save();
    ctx.fillStyle = '#1e2524';
    ctx.fillRect(305, 16, 190, 56);
    ctx.fillStyle = '#122c27';
    ctx.beginPath();
    ctx.moveTo(278, 36);
    ctx.quadraticCurveTo(400, 4, 522, 36);
    ctx.lineTo(506, 50);
    ctx.quadraticCurveTo(400, 26, 294, 50);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#2d1c16';
    ctx.fillRect(350, 32, 100, 24); ctx.strokeRect(350, 32, 100, 24);
    ctx.fillStyle = '#f5d078';
    ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('墨影山門', 400, 45);
    ctx.restore();

    // 下方武聖肉乾祭壇
    ctx.save();
    const ag = ctx.createRadialGradient(400, 932, 10, 400, 932, 68);
    ag.addColorStop(0, 'rgba(212, 166, 74, 0.42)');
    ag.addColorStop(1, 'rgba(212, 166, 74, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath(); ctx.arc(400, 932, 68, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#29342f';
    ctx.beginPath(); ctx.arc(400, 932, 42, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#d4a64a'; ctx.stroke();

    ctx.fillStyle = '#f5d078';
    ctx.font = 'bold 13px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('武聖祭壇', 400, 956);
    ctx.font = '24px serif';
    ctx.fillText('🍖', 400, 928);
    ctx.restore();

    // 四角石燈籠座
    const lanterns = [[62, 82], [738, 82], [62, 910], [738, 910]];
    lanterns.forEach(([lx, ly]) => {
      ctx.fillStyle = '#3a423e';
      ctx.fillRect(lx - 11, ly - 11, 22, 22);
      ctx.strokeStyle = '#738079'; ctx.lineWidth = 1.5;
      ctx.strokeRect(lx - 11, ly - 11, 22, 22);
      ctx.fillStyle = '#ffcf70';
      ctx.beginPath(); ctx.arc(lx, ly, 6, 0, Math.PI * 2); ctx.fill();
    });

    bgCanvas = c;
    return c;
  }

  function tracePath(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  }

  function drawBridge(ctx, x, y, w, h) {
    ctx.save();
    ctx.fillStyle = '#6e2b23';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#8b372c';
    for (let px = x + 6; px < x + w - 4; px += 14) ctx.fillRect(px, y + 4, 10, h - 8);
    ctx.fillStyle = '#a83e32';
    ctx.fillRect(x - 4, y - 4, w + 8, 7);
    ctx.fillRect(x - 4, y + h - 3, w + 8, 7);
    ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 4, y - 4, w + 8, 7);
    ctx.strokeRect(x - 4, y + h - 3, w + 8, 7);
    ctx.restore();
  }

  DG.drawEnvironment = function(ctx, time) {
    const bg = buildBackground();
    ctx.drawImage(bg, 0, 0, DG.WORLD_W, DG.WORLD_H);

    // 游動錦鯉
    for (let k = 0; k < 2; k++) {
      const ang = time * (0.45 + k * 0.12) + k * Math.PI;
      const kx = 400 + Math.cos(ang) * (76 + k * 28);
      const ky = 442 + Math.sin(ang) * (20 + k * 8);
      const dir = Math.atan2(Math.cos(ang) * (20 + k * 8), -Math.sin(ang) * (76 + k * 28));
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(dir);
      ctx.fillStyle = k === 0 ? '#f97316' : '#fef3c7';
      ctx.beginPath(); ctx.ellipse(0, 0, 10, 4.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, 0);
      ctx.lineTo(-15, -4 + Math.sin(time * 9 + k) * 2);
      ctx.lineTo(-15, 4 + Math.sin(time * 9 + k) * 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 燈籠光暈
    const pulse = 0.24 + Math.sin(time * 3.2) * 0.06;
    const lanterns = [[62, 82], [738, 82], [62, 910], [738, 910]];
    lanterns.forEach(([lx, ly]) => {
      const lg = ctx.createRadialGradient(lx, ly, 4, lx, ly, 68);
      lg.addColorStop(0, `rgba(255, 206, 104, ${pulse})`);
      lg.addColorStop(1, 'rgba(255, 206, 104, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lx, ly, 68, 0, Math.PI * 2); ctx.fill();
    });

    // 右上角搖曳水墨竹葉
    ctx.save();
    ctx.translate(780, 18);
    ctx.rotate(Math.sin(time * 1.4) * 0.05);
    ctx.fillStyle = 'rgba(22, 62, 46, 0.72)';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(0.55 + i * 0.28);
      ctx.beginPath(); ctx.ellipse(-48, 0, 44, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  DG.drawPad = function(ctx, pad, isSelected, hasTower, time) {
    ctx.save();
    ctx.translate(pad.x, pad.y);

    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fillStyle = hasTower ? 'rgba(20, 48, 38, 0.92)' : 'rgba(24, 58, 46, 0.78)';
    ctx.fill();
    ctx.lineWidth = isSelected ? 3 : 2;
    ctx.strokeStyle = isSelected ? '#fde047' : '#43a07e';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(212, 166, 74, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    if (!hasTower) {
      const a = 0.65 + Math.sin(time * 3 + pad.id) * 0.25;
      ctx.strokeStyle = `rgba(167, 243, 208, ${a})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-9, 0); ctx.lineTo(9, 0);
      ctx.moveTo(0, -9); ctx.lineTo(0, 9);
      ctx.stroke();
    }

    if (isSelected) {
      ctx.rotate(time * 1.6);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.arc(0, 0, 36, -0.35, 0.35);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  DG.drawDogTower = function(ctx, tower, time, frenzy, hasTrueSight) {
    const def = DG.DOGS[tower.type];
    ctx.save();
    ctx.translate(tower.x, tower.y);

    // 反隱真視微弱八卦波紋（諸葛亮或鷹眼 >= +2）
    if (hasTrueSight) {
      ctx.save();
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.rotate(time * 0.8);
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    if (frenzy) {
      ctx.beginPath();
      ctx.arc(0, 0, 35 + Math.sin(time * 10) * 3, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    const recoil = tower.animRecoil || 0;
    const sc = 1 + recoil * 0.14;
    ctx.scale(sc, 2 - sc);

    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(0, 18, 20, 8, 0, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = def.id === 'guanyu' ? '#1c5a46' :
                    def.id === 'zhaoyun' ? '#334155' :
                    def.id === 'zhangfei' ? '#5a1e1e' :
                    def.id === 'zhuge' ? '#1e3a5f' :
                    def.id === 'lubu' ? '#4c1d24' : '#785a1c';
    ctx.beginPath(); ctx.roundRect(-14, 2, 28, 17, 7); ctx.fill();
    ctx.strokeStyle = '#d4a64a'; ctx.lineWidth = 1.6; ctx.stroke();

    if (def.id === 'guanyu') {
      ctx.fillStyle = '#5c4033';
      ctx.beginPath(); ctx.arc(0, -8, 15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-13, -4, 6, 0, Math.PI * 2); ctx.arc(13, -4, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1b6d5a';
      ctx.beginPath(); ctx.arc(0, -15, 14, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#c53030'; ctx.fillRect(-14, -17, 28, 5);
      ctx.fillStyle = '#fde68a'; ctx.beginPath(); ctx.arc(0, -19, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#121212';
      ctx.beginPath(); ctx.moveTo(-10, -2); ctx.quadraticCurveTo(0, 20, 10, -2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(-8, -11, 5, 3.5); ctx.fillRect(3, -11, 5, 3.5);
      ctx.fillStyle = '#111'; ctx.fillRect(-5, -10.5, 2.5, 2.5); ctx.fillRect(6, -10.5, 2.5, 2.5);
    } else if (def.id === 'zhaoyun') {
      ctx.fillStyle = '#d99a3a';
      ctx.beginPath(); ctx.ellipse(-14, -5, 5, 11, 0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(14, -5, 5, 11, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f2be63';
      ctx.beginPath(); ctx.arc(0, -8, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath(); ctx.moveTo(-9, -20); ctx.lineTo(0, -28); ctx.lineTo(9, -20); ctx.closePath(); ctx.fill();
      drawCuteEyes(ctx, -5, 5, -9, '#1e293b');
    } else if (def.id === 'zhangfei') {
      ctx.fillStyle = '#c86428';
      ctx.beginPath(); ctx.moveTo(-13, -15); ctx.lineTo(-15, -27); ctx.lineTo(-4, -19); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(13, -15); ctx.lineTo(15, -27); ctx.lineTo(4, -19); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -8, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fce7c8'; ctx.beginPath(); ctx.ellipse(0, -3, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(-9, -13); ctx.lineTo(-3, -10); ctx.moveTo(9, -13); ctx.lineTo(3, -10); ctx.stroke();
      drawCuteEyes(ctx, -5, 5, -8, '#111');
    } else if (def.id === 'zhuge') {
      ctx.fillStyle = '#1f2937'; ctx.beginPath(); ctx.arc(0, -8, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc'; ctx.beginPath(); ctx.ellipse(0, -3, 6, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2563eb'; ctx.fillRect(-11, -24, 22, 9);
      ctx.fillStyle = '#93c5fd'; ctx.fillRect(-13, -17, 26, 3);
      drawCuteEyes(ctx, -5, 5, -9, '#60a5fa');
    } else if (def.id === 'lubu') {
      ctx.fillStyle = '#d97706';
      ctx.beginPath(); ctx.ellipse(-13, -20, 6, 12, -0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(13, -20, 6, 12, 0.35, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -8, 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fffbeb'; ctx.beginPath(); ctx.ellipse(0, -2, 8, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#f43f5e'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -22); ctx.quadraticCurveTo(-20, -34, -28, -22);
      ctx.moveTo(4, -22); ctx.quadraticCurveTo(20, -34, 28, -22);
      ctx.stroke();
      drawCuteEyes(ctx, -5, 5, -9, '#7f1d1d');
    } else {
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, -8, 15, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(-10, -26); ctx.lineTo(-3, -19); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(12, -16); ctx.lineTo(10, -26); ctx.lineTo(3, -19); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(-5, -9, 3, Math.PI, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(5, -9, 3, Math.PI, 0); ctx.stroke();
      ctx.fillStyle = '#fb7185'; ctx.beginPath(); ctx.ellipse(0, -1, 3.5, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    }

    // 等級徽章
    ctx.fillStyle = '#111815';
    ctx.beginPath(); ctx.roundRect(-16, 14, 32, 13, 6); ctx.fill();
    ctx.strokeStyle = '#f5d078'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`Lv.${tower.lv}`, 0, 20.5);

    // 反隱眼小圖示（右上角）
    if (hasTrueSight) {
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath(); ctx.arc(19, -20, 8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.font = '10px sans-serif';
      ctx.fillText('👁', 19, -19.5);
    }

    ctx.restore();
  };

  function drawCuteEyes(ctx, lx, rx, y, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(lx, y, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(rx, y, 2.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1f2937';
    ctx.beginPath(); ctx.arc(0, y + 4, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // 繪製敵軍（含 v1.3 護盾泡澡球、隱形跳蚤刺客、醫療針筒兵）
  DG.drawEnemy = function(ctx, e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);

    const isHidden = e.stealth && e.revealedTimer <= 0;
    if (isHidden) {
      ctx.globalAlpha = 0.28 + Math.sin(time * 9 + e.prog * 0.05) * 0.08;
    }

    const hitSquish = e.hitFlash > 0 ? 1.14 : 1;
    ctx.scale(hitSquish, 2 - hitSquish);

    // 腳底陰影
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, e.radius * 0.78, e.radius * 0.85, e.radius * 0.35, 0, 0, Math.PI * 2); ctx.fill();

    // 狀態圈
    if (e.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.75)'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, e.radius + 4, 0, Math.PI * 2); ctx.stroke();
    }
    if (e.stunTimer > 0) {
      ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -e.radius - 8, 6, 0, Math.PI * 2); ctx.stroke();
    }

    const flash = e.hitFlash > 0;
    const r = e.radius;

    if (e.type === 'slime') {
      ctx.fillStyle = flash ? '#ffffff' : 'rgba(244, 114, 182, 0.86)';
      ctx.beginPath();
      ctx.arc(0, 2, r, Math.PI, 0);
      ctx.quadraticCurveTo(r, r * 0.85, 0, r * 0.85);
      ctx.quadraticCurveTo(-r, r * 0.85, -r, 2);
      ctx.fill();
      if (!flash) {
        ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.arc(-6, -5, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1f2937';
        ctx.beginPath(); ctx.arc(-5, 3, 2, 0, Math.PI * 2); ctx.arc(5, 3, 2, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'bubble_shield') {
      // 護盾泡澡球：內部粉紫泡澡球本體 + 外部虹彩泡泡盾
      ctx.fillStyle = flash ? '#ffffff' : '#6366f1';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2); ctx.fill();
      if (!flash) {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath(); ctx.arc(-5, -2, 3, 0, Math.PI * 2); ctx.arc(5, -2, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1e1b4b';
        ctx.beginPath(); ctx.arc(-5, -2, 1.4, 0, Math.PI * 2); ctx.arc(5, -2, 1.4, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'flea_assassin') {
      // 隱形跳蚤刺客：紫黑忍者跳蚤＋紅頭帶＋雙短匕
      ctx.fillStyle = flash ? '#ffffff' : '#3b1d5a';
      ctx.beginPath(); ctx.ellipse(0, 2, r * 0.92, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 1.6; ctx.stroke();
      if (!flash) {
        // 忍者頭帶
        ctx.fillStyle = '#e11d48';
        ctx.fillRect(-r * 0.75, -5, r * 1.5, 4);
        // 銳利紫眼
        ctx.fillStyle = '#f0abfc';
        ctx.beginPath(); ctx.moveTo(-6, -1); ctx.lineTo(-1, 1); ctx.lineTo(-5, 3); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(6, -1); ctx.lineTo(1, 1); ctx.lineTo(5, 3); ctx.closePath(); ctx.fill();
        // 手持小苦無
        ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(r * 0.7, 2); ctx.lineTo(r * 1.25, -4); ctx.stroke();
      }
    } else if (e.type === 'medic_syringe') {
      // 醫療針筒兵：透明玻璃針管＋翠綠藥液＋紅十字護士帽
      ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0';
      ctx.beginPath(); ctx.roundRect(-r * 0.55, -r * 0.78, r * 1.1, r * 1.45, 6); ctx.fill();
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.8; ctx.stroke();
      if (!flash) {
        // 翠綠治療液
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(-r * 0.42, -2, r * 0.84, r * 0.55);
        // 護士帽紅十字
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-9, -r - 4, 18, 9);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-2, -r - 2.5, 4, 6);
        ctx.fillRect(-4, -r - 0.5, 8, 2);
        // 針頭
        ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, r * 0.65); ctx.lineTo(0, r * 1.05); ctx.stroke();
        // 雙眼
        ctx.fillStyle = '#0f172a';
        ctx.beginPath(); ctx.arc(-4, -6, 2, 0, Math.PI * 2); ctx.arc(4, -6, 2, 0, Math.PI * 2); ctx.fill();
      }
      // 治療光環脈動
      if (e.healPulse > 0) {
        ctx.strokeStyle = `rgba(74, 222, 128, ${e.healPulse})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(0, 0, r + (1 - e.healPulse) * 40, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (e.type === 'dryer' || e.type === 'boss_dryer') {
      ctx.fillStyle = flash ? '#ffffff' : (e.isBoss ? '#db2777' : '#f472b6');
      ctx.beginPath(); ctx.roundRect(-r * 0.9, -r * 0.6, r * 1.6, r * 0.9, 8); ctx.fill();
      ctx.fillRect(-r * 0.15, r * 0.2, r * 0.45, r * 0.75);
      if (!flash) {
        ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(2, -1); ctx.stroke();
        ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(-2, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'clipper' || e.type === 'boss_clipper') {
      ctx.fillStyle = flash ? '#ffffff' : '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(-r, -r * 0.3); ctx.lineTo(r, -r * 0.7); ctx.lineTo(r, r * 0.5); ctx.lineTo(-r, r * 0.3);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 2; ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(3, -2, 3, 0, Math.PI * 2); ctx.fill();
      }
    } else if (e.type === 'boss_vet') {
      ctx.fillStyle = flash ? '#ffffff' : '#1e1b2e';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3; ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#f8fafc'; ctx.fillRect(-r * 0.55, -2, r * 1.1, r * 0.8);
        ctx.fillStyle = '#ef4444'; ctx.fillRect(-3, 4, 6, 16); ctx.fillRect(-8, 9, 16, 6);
        ctx.fillStyle = '#e879f9';
        ctx.beginPath(); ctx.arc(-9, -10, 4, 0, Math.PI * 2); ctx.arc(9, -10, 4, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = flash ? '#ffffff' : '#27272a';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8b5cf6'; ctx.lineWidth = 2; ctx.stroke();
      if (!flash) {
        ctx.fillStyle = '#c084fc'; ctx.fillRect(-6, -4, 4, 3); ctx.fillRect(2, -4, 4, 3);
      }
    }

    // 護盾泡泡球罩（任何有剩餘護盾的敵軍或 Boss 皆顯示半透明虹彩泡罩）
    if (e.shield > 0) {
      const shR = r + 5;
      const sg = ctx.createRadialGradient(-4, -5, 2, 0, 0, shR);
      sg.addColorStop(0, 'rgba(224, 242, 254, 0.45)');
      sg.addColorStop(0.7, 'rgba(56, 189, 248, 0.28)');
      sg.addColorStop(1, 'rgba(125, 211, 252, 0.78)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.arc(0, 0, shR, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2;
      ctx.stroke();
      // 泡泡反光亮點
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath(); ctx.ellipse(-shR * 0.35, -shR * 0.35, 4.5, 2.5, -0.6, 0, Math.PI * 2); ctx.fill();
    }

    // 顯形破隱眼睛標記
    if (e.stealth && e.revealedTimer > 0) {
      ctx.globalAlpha = 1;
      ctx.font = 'bold 13px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('👁️', 0, -r - 17);
    }

    // 血條＋護盾條（隱形未破時略淡）
    const bw = e.isBoss ? 68 : 36;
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

    ctx.restore();
  };

  DG.drawProjectile = function(ctx, p) {
    if (p.trail && p.trail.length > 1) {
      for (let i = 1; i < p.trail.length; i++) {
        const t0 = p.trail[i - 1], t1 = p.trail[i];
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = (i / p.trail.length) * 0.6;
        ctx.lineWidth = (i / p.trail.length) * (p.size * 1.4);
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
      ctx.arc(0, 0, p.size * 1.6, -1.1, 1.1);
      ctx.arc(-4, 0, p.size * 1.2, 1.0, -1.0, true);
      ctx.closePath(); ctx.fill();
    } else if (p.kind === 'spear') {
      ctx.beginPath();
      ctx.moveTo(p.size * 2.2, 0);
      ctx.lineTo(-p.size * 1.2, -p.size * 0.7);
      ctx.lineTo(-p.size * 1.2, p.size * 0.7);
      ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  };
})(window.DG);
