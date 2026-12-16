/* 《犬關羽：墨影塔防・武聖鍛煉錄》 v1.2 — 核心塔防引擎、點座預覽、雙指縮放、DPS戰報與音效 */
(function(DG) {
  'use strict';

  // 全域防白屏報錯橫幅
  window.onerror = function(msg, src, line) {
    const b = document.getElementById('errBanner');
    if (b) {
      b.textContent = `系統提醒：${msg} (行 ${line})`;
      b.classList.remove('hidden');
    }
  };

  // DOM 參照
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');
  const stageWrap = document.getElementById('stageWrap');
  const uiGold = document.getElementById('uiGold');
  const uiLives = document.getElementById('uiLives');
  const uiWave = document.getElementById('uiWave');
  const bondBar = document.getElementById('bondBar');
  const btnDps = document.getElementById('btnDps');
  const btnSpeed = document.getElementById('btnSpeed');
  const btnFps = document.getElementById('btnFps');
  const btnShake = document.getElementById('btnShake');
  const btnMute = document.getElementById('btnMute');
  const btnResetZoom = document.getElementById('btnResetZoom');
  const btnLordSkill = document.getElementById('btnLordSkill');
  const lordCdEl = document.getElementById('lordCd');
  const btnNextWave = document.getElementById('btnNextWave');
  const waveBtnTxt = document.getElementById('waveBtnTxt');
  const bossBanner = document.getElementById('bossBanner');
  const bossTitle = document.getElementById('bossTitle');
  const endOverlay = document.getElementById('endOverlay');
  const endBadge = document.getElementById('endBadge');
  const endTitle = document.getElementById('endTitle');
  const endDesc = document.getElementById('endDesc');
  const endStats = document.getElementById('endStats');
  const btnEndless = document.getElementById('btnEndless');
  const btnRestart = document.getElementById('btnRestart');
  const cmdPanel = document.getElementById('cmdPanel');
  const panelTag = document.getElementById('panelTag');
  const panelTitle = document.getElementById('panelTitle');
  const panelBody = document.getElementById('panelBody');
  const btnPrevTower = document.getElementById('btnPrevTower');
  const btnNextTower = document.getElementById('btnNextTower');
  const btnClosePanel = document.getElementById('btnClosePanel');

  // 簡易五聲音階音效引擎（首次點擊自動解鎖 iOS Safari）
  const AudioSys = {
    ac: null,
    muted: false,
    unlock() {
      if (!this.ac) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ac = new AC();
      }
      if (this.ac && this.ac.state === 'suspended') this.ac.resume().catch(() => {});
    },
    beep(freq, dur, type = 'triangle', vol = 0.06) {
      if (this.muted || !this.ac) return;
      try {
        const o = this.ac.createOscillator();
        const g = this.ac.createGain();
        o.type = type;
        o.frequency.setValueAtTime(freq, this.ac.currentTime);
        g.gain.setValueAtTime(vol, this.ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, this.ac.currentTime + dur);
        o.connect(g);
        g.connect(this.ac.destination);
        o.start();
        o.stop(this.ac.currentTime + dur);
      } catch (e) {}
    },
    hit(isCrit) { this.beep(isCrit ? 660 : 440, isCrit ? 0.11 : 0.06, isCrit ? 'sawtooth' : 'triangle', isCrit ? 0.07 : 0.035); },
    build() { this.beep(523, 0.08); setTimeout(() => this.beep(659, 0.11), 65); },
    skill() { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => this.beep(f, 0.14, 'triangle', 0.07), i * 55)); }
  };

  // 遊戲狀態
  const state = {
    gold: 180,
    lives: 20,
    wave: 0,
    maxWave: 15,
    endless: false,
    waveActive: false,
    spawnQueue: [],
    spawnTimer: 0,
    towers: [],
    enemies: [],
    projs: [],
    effects: [],
    floats: [],
    selectedPadId: null,
    previewDogType: 'guanyu',
    panelMode: 'idle', // 'idle' | 'pad' | 'dps'
    dpsTab: 'wave',    // 'wave' | 'total'
    speed: 1,
    fpsCap: 60,
    shakeEnabled: true,
    shakeMag: 0,
    lordCd: 0,
    lordFrenzy: 0,
    time: 0,
    totalKills: 0,
    bossBannerTimer: 0,
    gameOver: false,
    victoryShown: false,
    // 視口與雙指縮放平移
    viewScale: 1,
    baseScale: 1,
    offsetX: 0,
    offsetY: 0,
    panX: 0,
    panY: 0
  };

  // 工具函式
  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function getTowerAtPad(padId) { return state.towers.find(t => t.padId === padId) || null; }

  // 計算當前啟動的三國犬絆
  function getActiveBonds(extraType = null) {
    const present = new Set(state.towers.map(t => t.type));
    if (extraType) present.add(extraType);
    return DG.BONDS.filter(b => b.req.every(r => present.has(r)));
  }

  // 計算單座犬將即時數值（含等級、三項鍛煉、劉備鄰格光環、犬絆、主公灑肉乾）
  function computeTowerStats(t) {
    const def = DG.DOGS[t.type];
    const bonds = getActiveBonds();
    let atkMult = 1 + (t.lv - 1) * 0.28 + t.trainAtk * 0.14;
    let aspdMult = 1 + (t.lv - 1) * 0.08 + t.trainAspd * 0.12;
    let rangeAdd = (t.lv - 1) * 8 + t.trainRng * 16;
    let critAdd = t.trainRng * 0.03;
    let critMult = def.critMult;

    // 羈絆加成
    bonds.forEach(b => {
      atkMult += b.atkBonus;
      aspdMult += b.aspdBonus;
      critAdd += b.critBonus;
      if (b.id === 'musou') critMult += 0.35;
    });

    // 劉備鄰格／全場光環
    state.towers.forEach(other => {
      if (other.type !== 'liubei' || other === t) return;
      const oDef = DG.DOGS.liubei;
      const d = dist(t.x, t.y, other.x, other.y);
      const isGlobal = other.branch5 === 'han_emperor';
      if (d <= 245 || isGlobal) {
        const factor = d <= 245 ? 1 : 0.75;
        const extra = other.branch3 === 'benevolence' ? 0.12 : 0;
        atkMult += (oDef.auraAtk + extra) * factor;
        aspdMult += (oDef.auraAspd + extra) * factor;
      }
      if (other.branch5 === 'golden_feast') critAdd += 0.10;
    });

    // 專精加成
    if (t.branch5 === 'loyal_aura') { critAdd += 0.18; critMult += 0.45; }
    if (t.branch5 === 'furious_slam') aspdMult += 0.35;
    if (t.branch5 === 'corgi_musou') critMult += 0.70;
    if (t.branch5 === 'crimson_comet') aspdMult += 0.38;
    if (t.branch3 === 'seven_in') aspdMult += Math.min(0.45, (t.rampStacks || 0) * 0.05);

    // 主公灑肉乾狂熱
    if (state.lordFrenzy > 0) {
      atkMult += 0.25;
      aspdMult += 0.25;
    }

    return {
      atk: Math.round(def.atk * atkMult),
      aspd: +(def.aspd * aspdMult).toFixed(2),
      range: Math.round(def.range + rangeAdd),
      crit: Math.min(0.95, def.crit + critAdd),
      critMult
    };
  }

  // 畫布自適應（零尺寸保底＋Retina DPR）
  function resizeCanvas() {
    const rect = stageWrap.getBoundingClientRect();
    const w = Math.max(300, rect.width || window.innerWidth || 360);
    const h = Math.max(300, rect.height || window.innerHeight * 0.75 || 480);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    state.baseScale = Math.min(w / DG.WORLD_W, h / DG.WORLD_H);
    clampPan(w, h);
    render();
  }

  function clampPan(w, h) {
    const s = state.baseScale * state.viewScale;
    const drawW = DG.WORLD_W * s;
    const drawH = DG.WORLD_H * s;
    const maxPanX = Math.max(0, (drawW - w) / 2);
    const maxPanY = Math.max(0, (drawH - h) / 2);
    state.panX = Math.max(-maxPanX, Math.min(maxPanX, state.panX));
    state.panY = Math.max(-maxPanY, Math.min(maxPanY, state.panY));
    state.offsetX = (w - drawW) / 2 + state.panX;
    state.offsetY = (h - drawH) / 2 + state.panY;
    btnResetZoom.classList.toggle('hidden', state.viewScale <= 1.02);
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const s = state.baseScale * state.viewScale;
    return {
      x: (sx - state.offsetX) / s,
      y: (sy - state.offsetY) / s
    };
  }

  // 更新頂部 HUD 與羈絆列
  function syncHud() {
    uiGold.textContent = Math.floor(state.gold);
    uiLives.textContent = state.lives;
    uiWave.textContent = state.endless ? `無盡 ${state.wave}` : `${Math.max(1, state.wave)} / ${state.maxWave}`;

    const bonds = getActiveBonds();
    bondBar.innerHTML = bonds.map(b => `<span class="bond-chip" title="${b.desc}">✨ ${b.name}</span>`).join('');

    if (state.lordFrenzy > 0) {
      btnLordSkill.classList.remove('cooldown');
      lordCdEl.textContent = `狂熱 ${state.lordFrenzy.toFixed(0)}s`;
    } else if (state.lordCd > 0) {
      btnLordSkill.classList.add('cooldown');
      lordCdEl.textContent = `${Math.ceil(state.lordCd)}s`;
    } else {
      btnLordSkill.classList.remove('cooldown');
      lordCdEl.textContent = '就緒';
    }

    if (state.waveActive) {
      btnNextWave.classList.add('running');
      waveBtnTxt.textContent = `⚔️ 第 ${state.wave} 波激戰中 (${state.enemies.length + state.spawnQueue.length})`;
    } else {
      btnNextWave.classList.remove('running');
      waveBtnTxt.textContent = `⚔️ 迎戰第 ${state.wave + 1} 波`;
    }
  }

  // 面板開合
  function openPanel() { cmdPanel.classList.remove('closed'); }
  function closePanel() {
    cmdPanel.classList.add('closed');
    state.selectedPadId = null;
    if (state.panelMode === 'dps') btnDps.classList.remove('active');
    state.panelMode = 'idle';
  }

  // 渲染右側／底部軍帳面板
  function renderPanel() {
    if (state.panelMode === 'dps') {
      renderDpsPanel();
      return;
    }
    if (state.selectedPadId === null) {
      panelTag.textContent = '軍帳';
      panelTitle.textContent = '點選翡翠石座佈陣';
      panelBody.innerHTML = `
        <div class="hint-box">
          <strong>【純粹點座佈陣】</strong><br/>
          點擊戰場上任一顆發光的 <strong>翡翠石座 (+)</strong>，即可即時預覽各犬將的射程圈與鄰近羈絆連線。<br/><br/>
          💡 支援雙指縮放戰場、<code>Q / E</code> 快速切換已建塔位，點擊右上 <strong>📊</strong> 可隨時揪出哪隻狗在划水！
        </div>`;
      return;
    }

    const pad = DG.PADS[state.selectedPadId];
    const tower = getTowerAtPad(pad.id);

    if (!tower) {
      // 空石座部署介面
      panelTag.textContent = `石座 #${pad.id + 1}`;
      panelTitle.textContent = '預覽並部署三國犬將';
      const selDef = DG.DOGS[state.previewDogType];
      const canBuy = state.gold >= selDef.cost;
      const cardsHtml = DG.DOG_ORDER.map(id => {
        const d = DG.DOGS[id];
        const sel = id === state.previewDogType ? 'selected' : '';
        const dis = state.gold < d.cost ? 'cant-afford' : '';
        return `
          <button class="dog-card ${sel} ${dis}" data-preview="${id}">
            <div class="dog-card-top">
              <span class="dog-name">${d.name}</span>
              <span class="dog-cost">🍖${d.cost}</span>
            </div>
            <div class="dog-role">${d.role}</div>
          </button>`;
      }).join('');

      panelBody.innerHTML = `
        <div class="deploy-grid">${cardsHtml}</div>
        <div class="preview-box">
          <div><strong>${selDef.name}</strong> · <small>${selDef.title}（${selDef.breed}）</small></div>
          <div class="preview-stats">
            <span class="stat-chip">⚔️ 攻 ${selDef.atk}</span>
            <span class="stat-chip">⚡ 速 ${selDef.aspd}/s</span>
            <span class="stat-chip">🎯 程 ${selDef.range}</span>
            <span class="stat-chip">💥 暴 ${Math.round(selDef.crit * 100)}%</span>
          </div>
          <button id="btnConfirmDeploy" class="act-btn jade full" ${canBuy ? '' : 'disabled'}>
            ${canBuy ? `✅ 確認部署 ${selDef.name}（🍖${selDef.cost}）` : `肉乾不足（需 🍖${selDef.cost}）`}
          </button>
        </div>`;

      panelBody.querySelectorAll('[data-preview]').forEach(btn => {
        btn.onclick = () => {
          state.previewDogType = btn.dataset.preview;
          renderPanel();
        };
      });
      const confirmBtn = document.getElementById('btnConfirmDeploy');
      if (confirmBtn) confirmBtn.onclick = () => deployTower(pad, state.previewDogType);
      return;
    }

    // 已部署犬將：升級、三項鍛煉、索敵策略、Lv.3/Lv.5 分支技能樹
    const def = DG.DOGS[tower.type];
    const st = computeTowerStats(tower);
    const upCost = tower.lv < 5 ? Math.round(def.cost * (0.75 + tower.lv * 0.55)) : 0;
    const trainCostAtk = 35 + tower.trainAtk * 25;
    const trainCostAspd = 35 + tower.trainAspd * 25;
    const trainCostRng = 35 + tower.trainRng * 25;
    const sellRefund = Math.round(tower.invested * 0.8);

    panelTag.textContent = `塔座 #${pad.id + 1}`;
    panelTitle.textContent = `${def.name} Lv.${tower.lv}`;

    const renderBranchRow = (reqLv) => {
      const pair = def.branches[reqLv];
      const chosen = reqLv === 3 ? tower.branch3 : tower.branch5;
      const unlocked = tower.lv >= reqLv;
      return `
        <div class="sec-title">
          <span>Lv.${reqLv} 流派專精（二選一）</span>
          <span>${unlocked ? (chosen ? '已啟用' : '請選擇！') : `Lv.${reqLv} 解鎖`}</span>
        </div>
        <div class="branch-pair">
          ${pair.map(b => `
            <button class="branch-card ${chosen === b.id ? 'chosen' : ''} ${unlocked ? '' : 'locked'}"
              data-branch-lv="${reqLv}" data-branch-id="${b.id}" ${unlocked ? '' : 'disabled'}>
              <div class="b-name">${chosen === b.id ? '✅ ' : ''}${b.name}</div>
              <div class="b-desc">${b.desc}</div>
            </button>`).join('')}
        </div>`;
    };

    panelBody.innerHTML = `
      <div class="tower-hero">
        <div>
          <strong>${def.name}</strong> <small>Lv.${tower.lv} / 5</small>
          <div class="tower-meta">⚔️${st.atk} · ⚡${st.aspd}/s · 🎯${st.range} · 💥${Math.round(st.crit * 100)}%</div>
        </div>
        <button id="btnUpgradeLv" class="act-btn gold" ${tower.lv >= 5 || state.gold < upCost ? 'disabled' : ''}>
          ${tower.lv >= 5 ? '✨ 滿級' : `⬆️ 升等 🍖${upCost}`}
        </button>
      </div>

      <div class="sec-title"><span>🎯 索敵策略</span><span>累積傷害 ${Math.round(tower.totalDmg).toLocaleString()}</span></div>
      <div class="target-row">
        ${[['first', '最前線'], ['strong', '最高血'], ['weak', '最殘血']].map(([k, lbl]) => `
          <button class="act-btn parchment ${tower.targetMode === k ? 'active' : ''}" data-tmode="${k}">${lbl}</button>
        `).join('')}
      </div>

      <div class="sec-title"><span>⚒️ 個別武藝鍛煉（上限 +5）</span></div>
      <div class="train-grid">
        <button class="train-btn" data-train="atk" ${tower.trainAtk >= 5 || state.gold < trainCostAtk ? 'disabled' : ''}>
          <span>鋒刃 +${tower.trainAtk}</span>
          <small>${tower.trainAtk >= 5 ? 'MAX' : `🍖${trainCostAtk}`}</small>
        </button>
        <button class="train-btn" data-train="aspd" ${tower.trainAspd >= 5 || state.gold < trainCostAspd ? 'disabled' : ''}>
          <span>疾風 +${tower.trainAspd}</span>
          <small>${tower.trainAspd >= 5 ? 'MAX' : `🍖${trainCostAspd}`}</small>
        </button>
        <button class="train-btn" data-train="rng" ${tower.trainRng >= 5 || state.gold < trainCostRng ? 'disabled' : ''}>
          <span>鷹眼 +${tower.trainRng}</span>
          <small>${tower.trainRng >= 5 ? 'MAX' : `🍖${trainCostRng}`}</small>
        </button>
      </div>

      ${renderBranchRow(3)}
      ${renderBranchRow(5)}

      <div class="foot-actions">
        <button id="btnResetBranch" class="act-btn parchment" style="flex:1">♻️ 免費洗點</button>
        <button id="btnSellTower" class="act-btn danger" style="flex:1">💰 撤防 +🍖${sellRefund}</button>
      </div>`;

    document.getElementById('btnUpgradeLv').onclick = () => {
      if (tower.lv >= 5 || state.gold < upCost) return;
      state.gold -= upCost;
      tower.invested += upCost;
      tower.lv++;
      AudioSys.build();
      spawnBurst(tower.x, tower.y, '#facc15', 14);
      syncHud();
      renderPanel();
    };

    panelBody.querySelectorAll('[data-tmode]').forEach(btn => {
      btn.onclick = () => { tower.targetMode = btn.dataset.tmode; renderPanel(); };
    });

    panelBody.querySelectorAll('[data-train]').forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.train;
        const prop = k === 'atk' ? 'trainAtk' : k === 'aspd' ? 'trainAspd' : 'trainRng';
        const cost = 35 + tower[prop] * 25;
        if (tower[prop] >= 5 || state.gold < cost) return;
        state.gold -= cost;
        tower.invested += cost;
        tower[prop]++;
        AudioSys.beep(587, 0.08);
        spawnBurst(tower.x, tower.y, '#34d399', 8);
        syncHud();
        renderPanel();
      };
    });

    panelBody.querySelectorAll('[data-branch-id]').forEach(btn => {
      btn.onclick = () => {
        const lv = Number(btn.dataset.branchLv);
        if (tower.lv < lv) return;
        if (lv === 3) tower.branch3 = btn.dataset.branchId;
        if (lv === 5) tower.branch5 = btn.dataset.branchId;
        AudioSys.skill();
        renderPanel();
      };
    });

    document.getElementById('btnResetBranch').onclick = () => {
      tower.branch3 = null;
      tower.branch5 = null;
      AudioSys.beep(440, 0.08);
      renderPanel();
    };

    document.getElementById('btnSellTower').onclick = () => {
      state.gold += sellRefund;
      state.towers = state.towers.filter(x => x !== tower);
      AudioSys.beep(330, 0.1);
      syncHud();
      renderPanel();
    };
  }

  // 即時戰報 (DPS) 面板
  function renderDpsPanel() {
    panelTag.textContent = '即時戰報';
    panelTitle.textContent = '全軍輸出與划水監控';

    const list = state.towers.map(t => {
      const dmg = state.dpsTab === 'wave' ? t.waveDmg : t.totalDmg;
      // 5 秒滑動 DPS
      const now = state.time;
      t.recentHits = t.recentHits.filter(h => now - h.t <= 5);
      const dps5 = t.recentHits.reduce((s, h) => s + h.d, 0) / 5;
      return { t, dmg, dps5 };
    }).sort((a, b) => b.dmg - a.dmg);

    const sumDmg = list.reduce((s, x) => s + x.dmg, 0) || 1;
    const avgNonSup = (() => {
      const arr = list.filter(x => !DG.DOGS[x.t.type].isSupport);
      return arr.length ? arr.reduce((s, x) => s + x.dmg, 0) / arr.length : 0;
    })();

    const rowsHtml = list.length ? list.map((item, idx) => {
      const def = DG.DOGS[item.t.type];
      const pct = Math.round((item.dmg / sumDmg) * 100);
      const isMvp = idx === 0 && item.dmg > 0;
      const isSlack = state.wave > 0 && !def.isSupport && avgNonSup > 120 && item.dmg < avgNonSup * 0.32;
      return `
        <div class="dps-row" data-focus-pad="${item.t.padId}">
          <div class="dps-top">
            <span>#${item.t.padId + 1} ${def.name} Lv.${item.t.lv}</span>
            <span class="dps-badges">
              ${isMvp ? '<span class="badge-mvp">👑 MVP</span>' : ''}
              ${isSlack ? '<span class="badge-slack">🐟 划水中</span>' : ''}
              <span>${Math.round(item.dmg).toLocaleString()}</span>
            </span>
          </div>
          <div class="dps-bar-bg"><div class="dps-bar-fill" style="width:${Math.max(4, pct)}%"></div></div>
          <div class="dps-sub">
            <span>5秒 DPS：${Math.round(item.dps5)}</span>
            <span>佔比 ${pct}% · 擊殺 ${item.t.kills}</span>
          </div>
        </div>`;
    }).join('') : '<div class="hint-box">場上尚未部署犬將，請先點選翡翠石座！</div>';

    panelBody.innerHTML = `
      <div class="dps-tabs">
        <button class="act-btn parchment ${state.dpsTab === 'wave' ? 'active' : ''}" style="flex:1" data-dpstab="wave">本波統計</button>
        <button class="act-btn parchment ${state.dpsTab === 'total' ? 'active' : ''}" style="flex:1" data-dpstab="total">全場累計</button>
      </div>
      ${rowsHtml}`;

    panelBody.querySelectorAll('[data-dpstab]').forEach(b => {
      b.onclick = () => { state.dpsTab = b.dataset.dpstab; renderDpsPanel(); };
    });
    panelBody.querySelectorAll('[data-focus-pad]').forEach(row => {
      row.onclick = () => {
        state.selectedPadId = Number(row.dataset.focusPad);
        state.panelMode = 'pad';
        btnDps.classList.remove('active');
        renderPanel();
      };
    });
  }

  // 部署犬將
  function deployTower(pad, type) {
    const def = DG.DOGS[type];
    if (state.gold < def.cost || getTowerAtPad(pad.id)) return;
    state.gold -= def.cost;
    state.towers.push({
      padId: pad.id,
      x: pad.x,
      y: pad.y,
      type,
      lv: 1,
      invested: def.cost,
      trainAtk: 0,
      trainAspd: 0,
      trainRng: 0,
      branch3: null,
      branch5: null,
      targetMode: type === 'lubu' ? 'strong' : 'first',
      cd: 0,
      atkCount: 0,
      rampStacks: 0,
      animRecoil: 0,
      waveDmg: 0,
      totalDmg: 0,
      kills: 0,
      recentHits: []
    });
    AudioSys.build();
    spawnBurst(pad.x, pad.y, def.color, 14);
    syncHud();
    renderPanel();
  }

  // 開啟下一波
  function startNextWave() {
    if (state.waveActive || state.gameOver) return;
    AudioSys.unlock();
    state.wave++;
    state.waveActive = true;
    state.towers.forEach(t => { t.waveDmg = 0; t.rampStacks = 0; });

    const cfg = DG.getWaveConfig(state.wave);
    state.spawnQueue = [];
    cfg.list.forEach(group => {
      for (let i = 0; i < group.n; i++) {
        state.spawnQueue.push({ type: group.t, gap: group.gap, scale: cfg.scale });
      }
    });
    state.spawnTimer = 0.2;

    if (cfg.bossName) {
      bossTitle.textContent = cfg.bossName;
      bossBanner.classList.remove('hidden');
      state.bossBannerTimer = 2.6;
      triggerShake(9);
      AudioSys.skill();
    } else {
      AudioSys.beep(440, 0.1);
    }
    syncHud();
  }

  function spawnEnemy(type, scale) {
    const def = DG.ENEMIES[type];
    const start = DG.PATH[0];
    const hp = Math.round(def.hp * scale);
    state.enemies.push({
      type,
      isBoss: def.isBoss,
      x: start.x,
      y: start.y,
      seg: 0,
      prog: 0,
      hp,
      maxHp: hp,
      speed: def.speed,
      armor: def.armor,
      reward: def.reward,
      radius: def.radius,
      hitFlash: 0,
      slowTimer: 0,
      slowVal: 0,
      stunTimer: 0,
      bleedTimer: 0,
      bleedDps: 0,
      bleedSource: null,
      armorBreak: 0,
      hexMark: 0
    });
  }

  function triggerShake(mag) {
    if (!state.shakeEnabled) return;
    state.shakeMag = Math.max(state.shakeMag, mag);
  }

  function spawnBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 140;
      state.effects.push({
        kind: 'part',
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        r: 2.5 + Math.random() * 3,
        color,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6
      });
    }
  }

  function spawnFloat(x, y, text, color, size = 14) {
    state.floats.push({
      x: x + (Math.random() - 0.5) * 18,
      y: y - 12,
      vx: (Math.random() - 0.5) * 28,
      vy: -52 - Math.random() * 20,
      text,
      color,
      size,
      life: 0.78,
      maxLife: 0.78
    });
  }

  // 核心傷害結算（分色分級、暴擊震屏、DPS 紀錄）
  function dealDamage(tower, enemy, rawDmg, opts = {}) {
    if (!enemy || enemy.hp <= 0) return;
    const isTrue = !!opts.isTrue;
    const isMagic = !!opts.isMagic;
    const isDot = !!opts.isDot;
    let dmg = rawDmg;

    if (!isTrue) {
      let effArmor = Math.max(0, enemy.armor * (1 - enemy.armorBreak));
      dmg = Math.max(1, dmg * (100 / (100 + effArmor * 2.2)));
    }
    if (enemy.hexMark > 0) dmg *= 1.22;

    const st = tower ? computeTowerStats(tower) : null;
    let isCrit = false;
    if (opts.canCrit !== false && st && !isDot && Math.random() < st.crit) {
      isCrit = true;
      dmg *= st.critMult;
    }

    dmg = Math.round(dmg);
    enemy.hp -= dmg;
    enemy.hitFlash = 0.075;

    if (tower) {
      tower.waveDmg += dmg;
      tower.totalDmg += dmg;
      tower.recentHits.push({ t: state.time, d: dmg });
    }

    // 分色分級跳字
    let color = '#f8f5ec', size = 13, label = `${dmg}`;
    if (isTrue) { color = '#fb7185'; size = 16; label = `斬 ${dmg}`; }
    else if (isDot) { color = '#c084fc'; size = 12; }
    else if (isCrit) { color = '#facc15'; size = 17; label = `暴擊 ${dmg}!`; triggerShake(3.2); }
    else if (isMagic) { color = '#38bdf8'; size = 14; }
    spawnFloat(enemy.x, enemy.y, label, color, size);

    if (!isDot) AudioSys.hit(isCrit);

    if (enemy.hp <= 0) {
      state.gold += enemy.reward;
      state.totalKills++;
      if (tower) tower.kills++;
      spawnBurst(enemy.x, enemy.y, enemy.isBoss ? '#facc15' : '#a7f3d0', enemy.isBoss ? 28 : 10);
      if (enemy.isBoss) triggerShake(11);
      syncHud();
    }
  }

  // 索敵邏輯
  function findTarget(tower, range) {
    const inRange = state.enemies.filter(e => e.hp > 0 && dist(tower.x, tower.y, e.x, e.y) <= range + e.radius);
    if (!inRange.length) return null;
    if (tower.targetMode === 'strong') {
      inRange.sort((a, b) => (b.isBoss - a.isBoss) || (b.hp - a.hp));
    } else if (tower.targetMode === 'weak') {
      inRange.sort((a, b) => a.hp - b.hp);
    } else {
      inRange.sort((a, b) => b.prog - a.prog);
    }
    return inRange[0];
  }

  // 犬將發動攻擊
  function fireTower(t, target) {
    const def = DG.DOGS[t.type];
    const st = computeTowerStats(t);
    t.atkCount++;
    t.animRecoil = 1;

    // 薩摩耶劉備：產金
    if (t.type === 'liubei') {
      state.gold += def.goldPerHit + (t.branch3 === 'jerky_trade' ? 3 : 0);
      syncHud();
    }

    // 邊牧諸葛亮：即時連鎖天雷
    if (t.type === 'zhuge') {
      const maxChain = def.chain + (t.branch3 === 'bagua_chain' ? 2 : 0);
      const slowAmt = t.branch3 === 'frost_wind' ? 0.45 : def.slow;
      const slowDur = t.branch3 === 'frost_wind' ? 2.5 : 1.6;
      const hitSet = new Set();
      let cur = target;
      let prevX = t.x, prevY = t.y - 10;
      const mult = t.branch3 === 'bagua_chain' ? 1.2 : 1;

      for (let i = 0; i < maxChain && cur; i++) {
        hitSet.add(cur);
        state.effects.push({ kind: 'beam', x1: prevX, y1: prevY, x2: cur.x, y2: cur.y, color: '#60a5fa', w: 3, life: 0.16, maxLife: 0.16 });
        dealDamage(t, cur, st.atk * mult, { isMagic: true });
        cur.slowTimer = Math.max(cur.slowTimer, slowDur);
        cur.slowVal = Math.max(cur.slowVal, slowAmt);
        if (t.branch5 === 'hex_mark') cur.hexMark = 3.0;
        prevX = cur.x; prevY = cur.y;
        cur = state.enemies.find(e => e.hp > 0 && !hitSet.has(e) && dist(prevX, prevY, e.x, e.y) <= 130);
      }

      if (t.branch5 === 'seven_stars' && t.atkCount % 4 === 0) {
        state.effects.push({ kind: 'ring', x: target.x, y: target.y, r: 96, color: '#38bdf8', life: 0.32, maxLife: 0.32 });
        state.enemies.forEach(e => {
          if (e.hp > 0 && dist(e.x, e.y, target.x, target.y) <= 96) {
            dealDamage(t, e, st.atk * 2.6, { isMagic: true });
          }
        });
        triggerShake(5);
      }
      return;
    }

    // 貴賓關羽：死亡斜眼雷射分支
    if (t.type === 'guanyu' && t.branch3 === 'side_eye') {
      const ang = Math.atan2(target.y - t.y, target.x - t.x);
      const ex = t.x + Math.cos(ang) * st.range;
      const ey = t.y + Math.sin(ang) * st.range;
      state.effects.push({ kind: 'beam', x1: t.x, y1: t.y - 8, x2: ex, y2: ey, color: '#34d399', w: 5, life: 0.18, maxLife: 0.18 });
      state.enemies.forEach(e => {
        if (e.hp <= 0) return;
        const dLine = pointToSegDist(e.x, e.y, t.x, t.y, ex, ey);
        if (dLine <= e.radius + 18) {
          dealDamage(t, e, st.atk * 1.15, { isMagic: true });
          e.slowTimer = Math.max(e.slowTimer, 1.4);
          e.slowVal = Math.max(e.slowVal, 0.22);
        }
      });
      if (t.branch5 === 'azure_dragon' && t.atkCount % 5 === 0) triggerAzureDragon(t, target, st);
      return;
    }

    // 射出實體飛行彈道
    const baseAngle = Math.atan2(target.y - t.y, target.x - t.x);
    const shots = (t.type === 'zhaoyun' && t.branch5 === 'dragon_flurry' && t.atkCount % 4 === 0)
      ? [-0.22, 0, 0.22] : [0];

    shots.forEach(offset => {
      spawnProj(t, target, baseAngle + offset, st, 1);
    });

    // 關羽偃月連斬
    if (t.type === 'guanyu' && t.branch3 === 'blade_double' && Math.random() < 0.35) {
      spawnProj(t, target, baseAngle + 0.08, st, 0.7);
    }
    // 關羽青龍無雙
    if (t.type === 'guanyu' && t.branch5 === 'azure_dragon' && t.atkCount % 5 === 0) {
      triggerAzureDragon(t, target, st);
    }
    // 趙雲七進七出疊層
    if (t.type === 'zhaoyun' && t.branch3 === 'seven_in') {
      t.rampStacks = Math.min(9, (t.rampStacks || 0) + 1);
    }
  }

  function triggerAzureDragon(t, target, st) {
    state.effects.push({ kind: 'ring', x: target.x, y: target.y, r: 108, color: '#10b981', life: 0.4, maxLife: 0.4 });
    spawnBurst(target.x, target.y, '#34d399', 18);
    triggerShake(6);
    state.enemies.forEach(e => {
      if (e.hp > 0 && dist(e.x, e.y, target.x, target.y) <= 108) {
        dealDamage(t, e, st.atk * 2.4, { isMagic: false });
      }
    });
  }

  function spawnProj(t, target, angle, st, dmgMult) {
    const def = DG.DOGS[t.type];
    const kind = t.type === 'guanyu' ? 'crescent' : t.type === 'zhaoyun' ? 'spear' : 'orb';
    const pierce = (def.pierce || 1) + (t.branch3 === 'silver_pierce' ? 2 : 0);
    state.projs.push({
      tower: t,
      x: t.x,
      y: t.y - 6,
      vx: Math.cos(angle) * def.projSpeed,
      vy: Math.sin(angle) * def.projSpeed,
      angle,
      speed: def.projSpeed,
      target: pierce <= 1 ? target : null,
      dmg: st.atk * dmgMult,
      color: def.color,
      size: t.type === 'zhangfei' ? 7 : 5.5,
      kind,
      pierce,
      hitIds: new Set(),
      life: 1.5,
      trail: [{ x: t.x, y: t.y - 6 }]
    });
  }

  function pointToSegDist(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const l2 = dx * dx + dy * dy || 1;
    let t = ((px - x1) * dx + (py - y1) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  // 主更新迴圈
  function update(dt) {
    if (state.gameOver) return;
    state.time += dt;

    if (state.shakeMag > 0) state.shakeMag = Math.max(0, state.shakeMag - dt * 28);
    if (state.bossBannerTimer > 0) {
      state.bossBannerTimer -= dt;
      if (state.bossBannerTimer <= 0) bossBanner.classList.add('hidden');
    }

    if (state.lordFrenzy > 0) state.lordFrenzy = Math.max(0, state.lordFrenzy - dt);
    if (state.lordCd > 0) state.lordCd = Math.max(0, state.lordCd - dt);

    // 刷怪佇列
    if (state.waveActive && state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const next = state.spawnQueue.shift();
        spawnEnemy(next.type, next.scale);
        state.spawnTimer = next.gap;
      }
    }

    // 更新敵軍移動與狀態
    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hp <= 0) { state.enemies.splice(i, 1); continue; }

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.hexMark > 0) e.hexMark -= dt;
      if (e.bleedTimer > 0) {
        e.bleedTimer -= dt;
        e._bleedAcc = (e._bleedAcc || 0) + dt;
        if (e._bleedAcc >= 0.5) {
          e._bleedAcc = 0;
          dealDamage(e.bleedSource, e, e.bleedDps * 0.5, { isDot: true, canCrit: false });
          if (e.hp <= 0) { state.enemies.splice(i, 1); continue; }
        }
      }

      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }

      const slowFactor = e.slowTimer > 0 ? (1 - e.slowVal) : 1;
      let move = e.speed * slowFactor * dt;
      while (move > 0 && e.seg < DG.PATH.length - 1) {
        const tgt = DG.PATH[e.seg + 1];
        const d = dist(e.x, e.y, tgt.x, tgt.y);
        if (d <= move) {
          e.x = tgt.x; e.y = tgt.y;
          e.seg++;
          e.prog += d;
          move -= d;
        } else {
          e.x += ((tgt.x - e.x) / d) * move;
          e.y += ((tgt.y - e.y) / d) * move;
          e.prog += move;
          move = 0;
        }
      }

      // 抵達武聖祭壇
      if (e.seg >= DG.PATH.length - 1) {
        const loss = e.isBoss ? 5 : 1;
        state.lives = Math.max(0, state.lives - loss);
        triggerShake(10);
        spawnFloat(400, 900, `-${loss} ❤️`, '#ef4444', 18);
        state.enemies.splice(i, 1);
        syncHud();
        if (state.lives <= 0) showEndScreen(false);
      }
    }

    // 更新犬將冷卻與自動索敵
    state.towers.forEach(t => {
      if (t.animRecoil > 0) t.animRecoil = Math.max(0, t.animRecoil - dt * 5);
      if (t.cd > 0) t.cd -= dt;
      if (t.cd <= 0 && state.enemies.length > 0) {
        const st = computeTowerStats(t);
        const tgt = findTarget(t, st.range);
        if (tgt) {
          fireTower(t, tgt);
          t.cd = 1 / st.aspd;
        }
      }
    });

    // 更新彈道
    for (let i = state.projs.length - 1; i >= 0; i--) {
      const p = state.projs[i];
      p.life -= dt;
      if (p.life <= 0) { state.projs.splice(i, 1); continue; }

      if (p.target && p.target.hp > 0) {
        const ang = Math.atan2(p.target.y - p.y, p.target.x - p.x);
        p.vx = Math.cos(ang) * p.speed;
        p.vy = Math.sin(ang) * p.speed;
        p.angle = ang;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 7) p.trail.shift();

      for (let j = 0; j < state.enemies.length; j++) {
        const e = state.enemies[j];
        if (e.hp <= 0 || p.hitIds.has(e)) continue;
        if (dist(p.x, p.y, e.x, e.y) <= e.radius + p.size + 6) {
          p.hitIds.add(e);
          applyProjHit(p, e);
          p.pierce--;
          if (p.pierce <= 0) { state.projs.splice(i, 1); break; }
        }
      }
    }

    // 更新粒子與跳字
    for (let i = state.effects.length - 1; i >= 0; i--) {
      const ef = state.effects[i];
      ef.life -= dt;
      if (ef.kind === 'part') { ef.x += ef.vx * dt; ef.y += ef.vy * dt; ef.vx *= 0.94; ef.vy *= 0.94; }
      if (ef.life <= 0) state.effects.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i--) {
      const f = state.floats[i];
      f.life -= dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 65 * dt;
      if (f.life <= 0) state.floats.splice(i, 1);
    }

    // 檢查波次結束
    if (state.waveActive && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      state.waveActive = false;
      let bonus = 30 + state.wave * 6;
      state.towers.forEach(t => { if (t.branch3 === 'jerky_trade') bonus += 25; });
      state.gold += bonus;
      spawnFloat(400, 480, `波次凱旋 +🍖${bonus}`, '#fde047', 18);
      AudioSys.skill();
      syncHud();
      if (state.panelMode === 'pad') renderPanel();
      if (state.wave === state.maxWave && !state.victoryShown) {
        state.victoryShown = true;
        showEndScreen(true);
      }
    }
  }

  function applyProjHit(p, e) {
    const t = p.tower;
    const def = DG.DOGS[t.type];
    let dmg = p.dmg;

    if (t.type === 'lubu' && (e.isBoss || e.type === 'clipper')) {
      dmg *= def.bossMult * (t.branch3 === 'boss_hunter' ? 1.45 : 1);
    }
    if (t.type === 'zhangfei' && t.branch5 === 'earth_shatter' && e.stunTimer > 0) {
      dmg *= 1.5;
    }

    const ignoreArmor = t.type === 'lubu' && t.branch5 === 'corgi_musou';
    dealDamage(t, e, dmg, { isTrue: ignoreArmor });

    // 關羽武聖威壓破甲
    if (t.type === 'guanyu' && t.branch5 === 'loyal_aura') e.armorBreak = Math.max(e.armorBreak, 0.25);

    // 趙雲龍膽碎甲
    if (t.type === 'zhaoyun' && t.branch5 === 'armor_rend' && Math.random() < 0.35) {
      dealDamage(t, e, dmg * 0.6, { isTrue: true, canCrit: false });
    }

    // 柯基呂布斬殺
    if (t.type === 'lubu' && t.branch3 === 'sky_execute' && e.hp > 0 && e.hp / e.maxHp < 0.30) {
      dealDamage(t, e, e.isBoss ? dmg * 1.4 : e.hp + 10, { isTrue: true, canCrit: false });
    }

    // 範圍濺射（關羽、張飛、赤兔呂布）
    let splash = def.splash || 0;
    if (t.type === 'zhangfei' && t.branch5 === 'earth_shatter') splash *= 1.35;
    if (t.type === 'lubu' && t.branch5 === 'crimson_comet') splash = 62;
    if (splash > 0) {
      state.effects.push({ kind: 'ring', x: e.x, y: e.y, r: splash, color: def.color, life: 0.2, maxLife: 0.2 });
      state.enemies.forEach(o => {
        if (o !== e && o.hp > 0 && dist(o.x, o.y, e.x, e.y) <= splash) {
          dealDamage(t, o, dmg * 0.6, { canCrit: false });
        }
      });
    }

    // 張飛暈眩與流血
    if (t.type === 'zhangfei') {
      const stunP = t.branch3 === 'roar_stun' ? 0.45 : def.stunChance;
      if (Math.random() < stunP && !e.isBoss) {
        e.stunTimer = Math.max(e.stunTimer, def.stunDur);
        if (t.branch3 === 'roar_stun') e.armorBreak = Math.max(e.armorBreak, 0.2);
      }
      if (t.branch3 === 'ink_bleed') {
        e.bleedTimer = 3.0;
        e.bleedDps = dmg * 0.35;
        e.bleedSource = t;
      }
    }
  }

  // 主畫面渲染
  function render() {
    const rect = stageWrap.getBoundingClientRect();
    const w = Math.max(300, rect.width || 360);
    const h = Math.max(300, rect.height || 480);
    ctx.clearRect(0, 0, w, h);

    const sx = state.shakeMag > 0 ? (Math.random() - 0.5) * state.shakeMag : 0;
    const sy = state.shakeMag > 0 ? (Math.random() - 0.5) * state.shakeMag : 0;
    const scale = state.baseScale * state.viewScale;

    ctx.save();
    ctx.translate(state.offsetX + sx, state.offsetY + sy);
    ctx.scale(scale, scale);

    // 1. 背景庭院
    DG.drawEnvironment(ctx, state.time);

    // 2. 預覽射程圈與羈絆連線（選中空石座或已建塔座時）
    if (state.selectedPadId !== null) {
      const pad = DG.PADS[state.selectedPadId];
      const existing = getTowerAtPad(pad.id);
      const rng = existing ? computeTowerStats(existing).range : DG.DOGS[state.previewDogType].range;
      const col = existing ? DG.DOGS[existing.type].color : DG.DOGS[state.previewDogType].color;

      ctx.save();
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, rng, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(52, 211, 153, 0.11)';
      ctx.fill();
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      // 顯示鄰近光環與羈絆預覽連線
      const checkType = existing ? existing.type : state.previewDogType;
      state.towers.forEach(other => {
        if (other.padId === pad.id) return;
        const isNeighbor = dist(pad.x, pad.y, other.x, other.y) <= 245 && (checkType === 'liubei' || other.type === 'liubei');
        const sharesBond = DG.BONDS.some(b => b.req.includes(checkType) && b.req.includes(other.type) && checkType !== other.type);
        if (isNeighbor || sharesBond) {
          ctx.beginPath();
          ctx.moveTo(pad.x, pad.y);
          ctx.lineTo(other.x, other.y);
          ctx.strokeStyle = isNeighbor ? '#facc15' : '#34d399';
          ctx.lineWidth = 3;
          ctx.setLineDash([6, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      });
      ctx.restore();
    }

    // 3. 10 座翡翠石座
    DG.PADS.forEach(pad => {
      const hasT = !!getTowerAtPad(pad.id);
      DG.drawPad(ctx, pad, state.selectedPadId === pad.id, hasT, state.time);
    });

    // 4. 犬將（按 Y 軸排序）
    state.towers.forEach(t => DG.drawDogTower(ctx, t, state.time, state.lordFrenzy > 0));

    // 5. 敵軍（按 Y 軸排序）
    const sortedEnemies = [...state.enemies].sort((a, b) => a.y - b.y);
    sortedEnemies.forEach(e => DG.drawEnemy(ctx, e, state.time));

    // 6. 彈道
    state.projs.forEach(p => DG.drawProjectile(ctx, p));

    // 7. 特效（雷射、衝擊波、粒子）
    state.effects.forEach(ef => {
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (ef.kind === 'beam') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = ef.w;
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo(ef.x2, ef.y2); ctx.stroke();
      } else if (ef.kind === 'ring') {
        ctx.strokeStyle = ef.color;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * (1.15 - alpha * 0.4), 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = ef.color;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });

    // 8. 傷害跳字
    state.floats.forEach(f => {
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life / 0.25);
      ctx.font = `900 ${f.size}px "Noto Sans TC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(10, 14, 12, 0.85)';
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.restore();
    });

    ctx.restore();
  }

  function showEndScreen(won) {
    if (!won) state.gameOver = true;
    endOverlay.classList.remove('hidden');
    endBadge.textContent = won ? '武聖凱旋' : '祭壇失守';
    endTitle.textContent = won ? '過五關斬肉乾！' : '肉乾被搶光了...';
    endDesc.textContent = won ? '你已成功守住十五波墨影大軍，要繼續挑戰無盡試煉嗎？' : `守到第 ${state.wave} 波，調整一下羈絆站位再戰一場！`;
    const mvp = [...state.towers].sort((a, b) => b.totalDmg - a.totalDmg)[0];
    endStats.innerHTML = `
      🚩 達成波次：第 ${state.wave} 波<br/>
      ⚔️ 累計擊退：${state.totalKills} 隻敵軍<br/>
      👑 全場 MVP：${mvp ? `${DG.DOGS[mvp.type].name}（${Math.round(mvp.totalDmg).toLocaleString()} 傷害）` : '無'}
    `;
    btnEndless.classList.toggle('hidden', !won);
  }

  function resetGame() {
    state.gold = 180;
    state.lives = 20;
    state.wave = 0;
    state.endless = false;
    state.waveActive = false;
    state.spawnQueue = [];
    state.towers = [];
    state.enemies = [];
    state.projs = [];
    state.effects = [];
    state.floats = [];
    state.selectedPadId = null;
    state.panelMode = 'idle';
    state.lordCd = 0;
    state.lordFrenzy = 0;
    state.totalKills = 0;
    state.gameOver = false;
    state.victoryShown = false;
    endOverlay.classList.add('hidden');
    closePanel();
    syncHud();
    renderPanel();
  }

  // 快速塔位切換（按鈕 & Q/E 快捷鍵）
  function cycleTower(dir) {
    if (!state.towers.length) return;
    const sorted = [...state.towers].sort((a, b) => a.padId - b.padId);
    const curIdx = sorted.findIndex(t => t.padId === state.selectedPadId);
    const nextIdx = curIdx === -1 ? 0 : (curIdx + dir + sorted.length) % sorted.length;
    state.selectedPadId = sorted[nextIdx].padId;
    state.panelMode = 'pad';
    btnDps.classList.remove('active');
    openPanel();
    renderPanel();
  }

  // 觸控／滑鼠互動（點選石座、雙指縮放、單指拖曳平移、點空白秒收抽屜）
  const pointers = new Map();
  let dragStart = null;
  let moved = false;
  let pinchStartDist = 0;
  let pinchStartScale = 1;

  canvas.addEventListener('pointerdown', (e) => {
    AudioSys.unlock();
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    moved = false;
    if (pointers.size === 1) {
      dragStart = { x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY };
    } else if (pointers.size === 2) {
      const pts = [...pointers.values()];
      pinchStartDist = dist(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
      pinchStartScale = state.viewScale;
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const rect = stageWrap.getBoundingClientRect();

    if (pointers.size === 2) {
      moved = true;
      const pts = [...pointers.values()];
      const d = dist(pts[0].x, pts[0].y, pts[1].x, pts[1].y);
      if (pinchStartDist > 10) {
        state.viewScale = Math.max(1, Math.min(1.85, pinchStartScale * (d / pinchStartDist)));
        clampPan(rect.width, rect.height);
      }
    } else if (pointers.size === 1 && dragStart && state.viewScale > 1.02) {
      const dx = e.clientX - dragStart.x;
      const dy = e.clientY - dragStart.y;
      if (Math.hypot(dx, dy) > 8) moved = true;
      state.panX = dragStart.panX + dx;
      state.panY = dragStart.panY + dy;
      clampPan(rect.width, rect.height);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size === 0 && !moved) {
      const wp = screenToWorld(e.clientX, e.clientY);
      const hitPad = DG.PADS.find(p => dist(wp.x, wp.y, p.x, p.y) <= 38);
      if (hitPad) {
        state.selectedPadId = hitPad.id;
        state.panelMode = 'pad';
        btnDps.classList.remove('active');
        openPanel();
        renderPanel();
      } else {
        closePanel();
      }
    }
  });
  canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));

  // 滾輪縮放（桌機支援）
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = stageWrap.getBoundingClientRect();
    state.viewScale = Math.max(1, Math.min(1.85, state.viewScale + (e.deltaY < 0 ? 0.12 : -0.12)));
    clampPan(rect.width, rect.height);
  }, { passive: false });

  // 按鈕事件綁定
  btnNextWave.onclick = startNextWave;

  btnLordSkill.onclick = () => {
    AudioSys.unlock();
    if (state.lordCd > 0 || state.gameOver) return;
    const hasFeast = state.towers.some(t => t.branch5 === 'golden_feast');
    state.lordFrenzy = 8;
    state.lordCd = hasFeast ? 21 : 30;
    AudioSys.skill();
    triggerShake(6);
    for (let i = 0; i < 16; i++) {
      spawnFloat(120 + Math.random() * 560, 180 + Math.random() * 640, '🍖', '#facc15', 20);
    }
    syncHud();
  };

  btnDps.onclick = () => {
    if (state.panelMode === 'dps' && !cmdPanel.classList.contains('closed')) {
      closePanel();
    } else {
      state.panelMode = 'dps';
      btnDps.classList.add('active');
      openPanel();
      renderDpsPanel();
    }
  };

  btnSpeed.onclick = () => {
    state.speed = state.speed === 1 ? 2 : 1;
    btnSpeed.textContent = `${state.speed}x`;
    btnSpeed.classList.toggle('active', state.speed === 2);
  };

  btnFps.onclick = () => {
    state.fpsCap = state.fpsCap === 60 ? 30 : 60;
    btnFps.textContent = `🔋${state.fpsCap}`;
    btnFps.classList.toggle('active', state.fpsCap === 30);
  };

  btnShake.onclick = () => {
    state.shakeEnabled = !state.shakeEnabled;
    btnShake.classList.toggle('off', !state.shakeEnabled);
  };

  btnMute.onclick = () => {
    AudioSys.muted = !AudioSys.muted;
    btnMute.textContent = AudioSys.muted ? '🔇' : '🔊';
    btnMute.classList.toggle('off', AudioSys.muted);
  };

  btnResetZoom.onclick = () => {
    state.viewScale = 1;
    state.panX = 0;
    state.panY = 0;
    const rect = stageWrap.getBoundingClientRect();
    clampPan(rect.width, rect.height);
  };

  btnPrevTower.onclick = () => cycleTower(-1);
  btnNextTower.onclick = () => cycleTower(1);
  btnClosePanel.onclick = closePanel;

  btnEndless.onclick = () => {
    state.endless = true;
    endOverlay.classList.add('hidden');
    syncHud();
  };
  btnRestart.onclick = resetGame;

  window.addEventListener('keydown', (e) => {
    if (e.key === 'q' || e.key === 'Q') cycleTower(-1);
    if (e.key === 'e' || e.key === 'E') cycleTower(1);
    if (e.key === ' ') { e.preventDefault(); startNextWave(); }
  });

  // 視窗縮放監聽（支援三星 Z Fold 即時展開／摺疊）
  window.addEventListener('resize', resizeCanvas);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvas).observe(stageWrap);
  }

  // 主迴圈（含 60/30FPS 省電節流與 DPS 面板定期更新）
  let lastTs = performance.now();
  let hudTick = 0;
  function loop(ts) {
    requestAnimationFrame(loop);
    const minDelta = 1000 / state.fpsCap;
    if (ts - lastTs < minDelta * 0.85) return;
    const rawDt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;

    update(rawDt * state.speed);
    render();

    hudTick += rawDt;
    if (hudTick >= 0.35) {
      hudTick = 0;
      syncHud();
      if (state.panelMode === 'dps' && !cmdPanel.classList.contains('closed')) {
        renderDpsPanel();
      }
    }
  }

  // 初始化
  syncHud();
  renderPanel();
  resizeCanvas();
  requestAnimationFrame(loop);
})(window.DG);
