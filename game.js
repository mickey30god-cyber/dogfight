/* 《犬關羽：墨影塔防・武聖鍛煉錄》 v1.3.6 — 美術建模串接、武將立繪介面、敵軍反制與跨裝置視口引擎 */
(function(DG) {
  'use strict';

  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function(x, y, w, h, r) {
      const rr = Math.min(typeof r === 'number' ? r : (r && r[0]) || 0, Math.abs(w) / 2, Math.abs(h) / 2);
      this.beginPath();
      this.moveTo(x + rr, y);
      this.arcTo(x + w, y, x + w, y + h, rr);
      this.arcTo(x + w, y + h, x, y + h, rr);
      this.arcTo(x, y + h, x, y, rr);
      this.arcTo(x, y, x + w, y, rr);
      this.closePath();
      return this;
    };
  }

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
  const stageHudTop = document.getElementById('stageHudTop');
  const stageHudBottom = document.getElementById('stageHudBottom');
  const uiGold = document.getElementById('uiGold');
  const uiLives = document.getElementById('uiLives');
  const uiWave = document.getElementById('uiWave');
  const bondBar = document.getElementById('bondBar');
  const threatBar = document.getElementById('threatBar');
  const btnIntel = document.getElementById('btnIntel');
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
  const drawerGrip = document.getElementById('drawerGrip');
  const panelTag = document.getElementById('panelTag');
  const panelTitle = document.getElementById('panelTitle');
  const panelBody = document.getElementById('panelBody');
  const btnPrevTower = document.getElementById('btnPrevTower');
  const btnNextTower = document.getElementById('btnNextTower');
  const btnClosePanel = document.getElementById('btnClosePanel');

  // 音效引擎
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
    shatter() { this.beep(880, 0.08, 'sine', 0.08); setTimeout(() => this.beep(1174, 0.14, 'triangle', 0.07), 50); },
    heal() { this.beep(587, 0.12, 'sine', 0.045); },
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
    panelMode: 'idle', // 'idle' | 'pad' | 'dps' | 'intel'
    dpsTab: 'wave',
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
    viewScale: 1,
    baseScale: 1,
    offsetX: 0,
    offsetY: 0,
    panX: 0,
    panY: 0,
    safeTopPad: 42,
    safeBotPad: 64
  };

  function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }
  function getTowerAtPad(padId) { return state.towers.find(t => t.padId === padId) || null; }
  function towerHasTrueSight(t) { return !!DG.DOGS[t.type].trueSight || t.trainRng >= 2; }

  function getActiveBonds(extraType = null) {
    const present = new Set(state.towers.map(t => t.type));
    if (extraType) present.add(extraType);
    return DG.BONDS.filter(b => b.req.every(r => present.has(r)));
  }

  function computeTowerStats(t) {
    const def = DG.DOGS[t.type];
    const bonds = getActiveBonds();
    let atkMult = 1 + (t.lv - 1) * 0.28 + t.trainAtk * 0.14;
    let aspdMult = 1 + (t.lv - 1) * 0.08 + t.trainAspd * 0.12;
    let rangeAdd = (t.lv - 1) * 8 + t.trainRng * 16;
    let critAdd = t.trainRng * 0.03;
    let critMult = def.critMult;

    bonds.forEach(b => {
      atkMult += b.atkBonus;
      aspdMult += b.aspdBonus;
      critAdd += b.critBonus;
      if (b.id === 'musou') critMult += 0.35;
    });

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

    if (t.branch5 === 'loyal_aura') { critAdd += 0.18; critMult += 0.45; }
    if (t.branch5 === 'furious_slam') aspdMult += 0.35;
    if (t.branch5 === 'corgi_musou') critMult += 0.70;
    if (t.branch5 === 'crimson_comet') aspdMult += 0.38;
    if (t.branch3 === 'seven_in') aspdMult += Math.min(0.45, (t.rampStacks || 0) * 0.05);

    if (state.lordFrenzy > 0) {
      atkMult += 0.25;
      aspdMult += 0.25;
    }

    return {
      atk: Math.round(def.atk * atkMult),
      aspd: +(def.aspd * aspdMult).toFixed(2),
      range: Math.round(def.range + rangeAdd),
      crit: Math.min(0.95, def.crit + critAdd),
      critMult,
      trueSight: towerHasTrueSight(t)
    };
  }

  // 跨裝置視口同步
  function syncViewportHeight() {
    const vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight || document.documentElement.clientHeight;
    if (vh > 180) document.documentElement.style.setProperty('--app-h', `${Math.round(vh)}px`);
    resizeCanvas();
  }

  function resizeCanvas() {
    const rect = stageWrap.getBoundingClientRect();
    const w = Math.max(240, rect.width || window.innerWidth || 360);
    const h = Math.max(220, rect.height || window.innerHeight * 0.72 || 480);

    const maxDpr = state.fpsCap === 30 ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const topH = stageHudTop ? Math.max(22, Math.min(68, stageHudTop.offsetHeight + 10)) : 32;
    const botH = stageHudBottom ? Math.max(54, Math.min(92, stageHudBottom.offsetHeight + 18)) : 66;
    state.safeTopPad = topH;
    state.safeBotPad = botH;

    const availW = Math.max(180, w - 8);
    const availH = Math.max(180, h - topH - botH);
    state.baseScale = Math.min(availW / DG.WORLD_W, availH / DG.WORLD_H);

    clampPan(w, h);
    render();
  }

  function clampPan(w, h) {
    const s = state.baseScale * state.viewScale;
    const drawW = DG.WORLD_W * s;
    const drawH = DG.WORLD_H * s;
    const availH = Math.max(180, h - state.safeTopPad - state.safeBotPad);

    const baseOffX = (w - drawW) / 2;
    const baseOffY = state.viewScale <= 1.02
      ? state.safeTopPad + (availH - drawH) / 2
      : (h - drawH) / 2;

    const maxPanX = Math.max(0, (drawW - w) / 2 + 12);
    const maxPanY = Math.max(0, (drawH - availH) / 2 + 24);
    state.panX = Math.max(-maxPanX, Math.min(maxPanX, state.panX));
    state.panY = Math.max(-maxPanY, Math.min(maxPanY, state.panY));

    state.offsetX = baseOffX + state.panX;
    state.offsetY = baseOffY + state.panY;
    btnResetZoom.classList.toggle('hidden', state.viewScale <= 1.02);
  }

  function screenToWorld(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const s = state.baseScale * state.viewScale;
    return { x: (sx - state.offsetX) / s, y: (sy - state.offsetY) / s };
  }

  function syncHud() {
    uiGold.textContent = Math.floor(state.gold);
    uiLives.textContent = state.lives;
    uiWave.textContent = state.endless ? `無盡 ${state.wave}` : `${Math.max(1, state.wave)} / ${state.maxWave}`;

    const bonds = getActiveBonds();
    bondBar.innerHTML = bonds.map(b => `<span class="bond-chip" title="${b.desc}">✨ ${b.name}</span>`).join('');

    const targetWave = state.waveActive ? state.wave : state.wave + 1;
    const wCfg = DG.getWaveConfig(targetWave);
    const prefix = state.waveActive ? `第${targetWave}波` : `下波預警`;
    const threatMeta = {
      shield: { cls: 'shield', txt: '🛡️ 護盾球' },
      stealth: { cls: 'stealth', txt: '👻 隱形刺客' },
      medic: { cls: 'medic', txt: '💉 醫療針筒' }
    };
    if (wCfg.threats && wCfg.threats.length) {
      threatBar.innerHTML = wCfg.threats.map(tk => {
        const m = threatMeta[tk];
        return `<span class="threat-chip ${m.cls}" data-open-intel="${tk}">${prefix}：${m.txt}</span>`;
      }).join('');
      threatBar.querySelectorAll('[data-open-intel]').forEach(el => {
        el.onclick = () => openIntelPanel(el.dataset.openIntel);
      });
    } else {
      threatBar.innerHTML = '';
    }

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
      waveBtnTxt.textContent = `⚔️ 第 ${state.wave} 波 (${state.enemies.length + state.spawnQueue.length})`;
    } else {
      btnNextWave.classList.remove('running');
      waveBtnTxt.textContent = `⚔️ 迎戰第 ${state.wave + 1} 波`;
    }
  }

  function openPanel() { cmdPanel.classList.remove('closed'); }
  function closePanel() {
    cmdPanel.classList.add('closed');
    state.selectedPadId = null;
    btnDps.classList.remove('active');
    btnIntel.classList.remove('active');
    state.panelMode = 'idle';
    renderPanel();
  }

  function openIntelPanel(highlightKey = null) {
    state.panelMode = 'intel';
    btnIntel.classList.add('active');
    btnDps.classList.remove('active');
    openPanel();
    renderIntelPanel(highlightKey);
  }

  // 敵軍反制情報圖鑑（附高細節敵軍頭像）
  function renderIntelPanel(highlightKey = null) {
    panelTag.textContent = '敵情圖鑑';
    panelTitle.textContent = '特種敵軍與反制生態';

    const keyMap = { shield: 'bubble_shield', stealth: 'flea_assassin', medic: 'medic_syringe' };
    const hiId = keyMap[highlightKey] || null;

    panelBody.innerHTML = DG.ENEMY_INTEL.map(item => `
      <div class="intel-card ${hiId === item.id ? 'highlight' : ''}">
        <div class="intel-top">
          <img class="enemy-avatar" src="${DG.getEnemyPortrait(item.id)}" alt="${item.name}" />
          <div class="intel-head">
            <span>${item.name}</span>
            <span class="intel-tag ${item.tagCls}">${item.tag}</span>
          </div>
        </div>
        <div class="intel-body">${item.mech}</div>
        <div class="intel-counter">💡 ${item.counter}</div>
      </div>
    `).join('') + `
      <div class="hint-box">
        <strong>戰術小抄：</strong>善用犬將面板的 <strong>【專切特種】</strong> 索敵模式點殺後排醫療針筒兵；鷹眼鍛煉 <strong>+2</strong> 就能讓任意犬將具備 👁️ 反隱能力！
      </div>`;
  }

  // 右側／底部軍帳面板（全面掛載六大犬將高解析立繪頭像）
  function renderPanel() {
    if (state.panelMode === 'dps') { renderDpsPanel(); return; }
    if (state.panelMode === 'intel') { renderIntelPanel(); return; }

    if (state.selectedPadId === null) {
      panelTag.textContent = '軍帳';
      panelTitle.textContent = '點選翡翠石座佈陣';
      const rosterIcons = DG.DOG_ORDER.map(id =>
        `<img class="dog-avatar-sm" src="${DG.getDogPortrait(id, 1)}" title="${DG.DOGS[id].name}" alt="${DG.DOGS[id].name}" />`
      ).join('');
      panelBody.innerHTML = `
        <div class="hint-box">
          <div class="roster-strip">${rosterIcons}</div>
          <strong>【六大三國犬將待命中】</strong><br/>
          點擊戰場上任一顆 <strong>翡翠石座 (+)</strong>，即可查看犬將立繪、預覽射程與羈絆連線並部署！<br/><br/>
          🛡️ <strong>護盾球</strong>：高頻／暴擊破盾 · 👻 <strong>刺客</strong>：諸葛亮或鷹眼 +2 反隱 · 💉 <strong>針筒兵</strong>：切【專切特種】點殺
        </div>`;
      return;
    }

    const pad = DG.PADS[state.selectedPadId];
    const tower = getTowerAtPad(pad.id);

    if (!tower) {
      // 空石座：帶武將頭像圖案的 6 犬選擇卡＋放大預覽立繪
      panelTag.textContent = `石座 #${pad.id + 1}`;
      panelTitle.textContent = '選擇並部署三國犬將';
      const selDef = DG.DOGS[state.previewDogType];
      const canBuy = state.gold >= selDef.cost;
      const cardsHtml = DG.DOG_ORDER.map(id => {
        const d = DG.DOGS[id];
        const sel = id === state.previewDogType ? 'selected' : '';
        const dis = state.gold < d.cost ? 'cant-afford' : '';
        return `
          <button class="dog-card ${sel} ${dis}" data-preview="${id}">
            <div class="dog-card-head">
              <img class="dog-avatar-sm" src="${DG.getDogPortrait(id, 1)}" alt="${d.name}" />
              <div class="dog-card-info">
                <span class="dog-name">${d.name}</span>
                <span class="dog-cost">🍖${d.cost}</span>
              </div>
            </div>
            <div class="dog-role">${d.role}</div>
          </button>`;
      }).join('');

      panelBody.innerHTML = `
        <div class="deploy-grid">${cardsHtml}</div>
        <div class="preview-box">
          <div class="preview-head">
            <img class="dog-avatar-lg" src="${DG.getDogPortrait(selDef.id, 1)}" alt="${selDef.name}" />
            <div class="preview-meta">
              <div><strong>${selDef.name}</strong> · <small>${selDef.title}（${selDef.breed}）</small></div>
              <div class="preview-stats">
                <span class="stat-chip">⚔️ ${selDef.atk}</span>
                <span class="stat-chip">⚡ ${selDef.aspd}/s</span>
                <span class="stat-chip">🎯 ${selDef.range}</span>
                <span class="stat-chip">💥 ${Math.round(selDef.crit * 100)}%</span>
                ${selDef.trueSight ? '<span class="stat-chip sight">👁️ 破隱</span>' : ''}
              </div>
            </div>
          </div>
          <button id="btnConfirmDeploy" class="act-btn jade full" ${canBuy ? '' : 'disabled'}>
            ${canBuy ? `✅ 確認部署 ${selDef.name}（🍖${selDef.cost}）` : `肉乾不足（需 🍖${selDef.cost}）`}
          </button>
        </div>`;

      panelBody.querySelectorAll('[data-preview]').forEach(btn => {
        btn.onclick = () => { state.previewDogType = btn.dataset.preview; renderPanel(); };
      });
      const confirmBtn = document.getElementById('btnConfirmDeploy');
      if (confirmBtn) confirmBtn.onclick = () => deployTower(pad, state.previewDogType);
      return;
    }

    // 已部署犬將：動態等級立繪頭像＋升級＋索敵＋鍛煉＋專精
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
        <div class="tower-hero-left">
          <img class="dog-avatar-lg" src="${DG.getDogPortrait(tower.type, tower.lv)}" alt="${def.name}" />
          <div class="tower-hero-txt">
            <div><strong>${def.name}</strong> <small>Lv.${tower.lv}/5</small>${st.trueSight ? '<span class="sight-badge">👁️反隱</span>' : ''}</div>
            <div class="tower-meta">⚔️${st.atk} · ⚡${st.aspd}/s<br/>🎯${st.range} · 💥${Math.round(st.crit * 100)}%</div>
          </div>
        </div>
        <button id="btnUpgradeLv" class="act-btn gold" ${tower.lv >= 5 || state.gold < upCost ? 'disabled' : ''}>
          ${tower.lv >= 5 ? '✨ 滿級' : `⬆️ 升等<br/>🍖${upCost}`}
        </button>
      </div>

      <div class="sec-title"><span>🎯 索敵策略（反制必切）</span><span>總傷 ${Math.round(tower.totalDmg).toLocaleString()}</span></div>
      <div class="target-row">
        ${[
          ['first', '最前線'],
          ['strong', '最高血'],
          ['weak', '最殘血'],
          ['special', '💉 專切特種']
        ].map(([k, lbl]) => `
          <button class="act-btn parchment ${tower.targetMode === k ? 'active' : ''}" data-tmode="${k}">${lbl}</button>
        `).join('')}
      </div>

      <div class="sec-title">
        <span>⚒️ 個別武藝鍛煉（上限 +5）</span>
        <span>${!def.trueSight && tower.trainRng < 2 ? '鷹眼 +2 解鎖反隱' : '👁️ 已具備破隱'}</span>
      </div>
      <div class="train-grid">
        <button class="train-btn" data-train="atk" ${tower.trainAtk >= 5 || state.gold < trainCostAtk ? 'disabled' : ''}>
          <span>鋒刃 +${tower.trainAtk}</span>
          <small>${tower.trainAtk >= 5 ? 'MAX' : `🍖${trainCostAtk}`}</small>
        </button>
        <button class="train-btn" data-train="aspd" ${tower.trainAspd >= 5 || state.gold < trainCostAspd ? 'disabled' : ''}>
          <span>疾風 +${tower.trainAspd}</span>
          <small>${tower.trainAspd >= 5 ? 'MAX' : `🍖${trainCostAspd}`}</small>
        </button>
        <button class="train-btn ${tower.trainRng >= 2 ? 'sight-on' : ''}" data-train="rng" ${tower.trainRng >= 5 || state.gold < trainCostRng ? 'disabled' : ''}>
          <span>鷹眼 +${tower.trainRng}${tower.trainRng >= 2 ? ' 👁' : ''}</span>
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
      spawnBurst(tower.x, tower.y, '#facc15', 16);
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
        if (prop === 'trainRng' && tower.trainRng === 2 && !def.trueSight) {
          spawnFloat(tower.x, tower.y - 16, '👁️ 鷹眼反隱覺醒!', '#60a5fa', 15);
          AudioSys.skill();
        } else {
          AudioSys.beep(587, 0.08);
        }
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

  // 即時戰報 (DPS)（每隻狗旁顯示專屬立繪頭像）
  function renderDpsPanel() {
    panelTag.textContent = '即時戰報';
    panelTitle.textContent = '全軍輸出與划水監控';

    const list = state.towers.map(t => {
      const dmg = state.dpsTab === 'wave' ? t.waveDmg : t.totalDmg;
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
            <span class="dps-who">
              <img class="dog-avatar-xs" src="${DG.getDogPortrait(item.t.type, item.t.lv)}" alt="${def.name}" />
              <span>#${item.t.padId + 1} ${def.name} Lv.${item.t.lv}</span>
            </span>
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
      targetMode: type === 'lubu' ? 'special' : 'first',
      cd: 0,
      atkCount: 0,
      rampStacks: 0,
      aimAngle: 0,
      animRecoil: 0,
      waveDmg: 0,
      totalDmg: 0,
      kills: 0,
      recentHits: []
    });
    AudioSys.build();
    spawnBurst(pad.x, pad.y, def.color, 16);
    syncHud();
    renderPanel();
  }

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
    resizeCanvas();
  }

  function spawnEnemy(type, scale) {
    const def = DG.ENEMIES[type];
    const start = DG.PATH[0];
    const hp = Math.round(def.hp * scale);
    const maxShield = def.shieldRatio ? Math.round(hp * def.shieldRatio) : 0;
    state.enemies.push({
      type,
      isBoss: !!def.isBoss,
      special: def.special || null,
      x: start.x,
      y: start.y,
      seg: 0,
      prog: 0,
      hp,
      maxHp: hp,
      shield: maxShield,
      maxShield,
      stealth: !!def.stealth,
      revealedTimer: 0,
      healer: !!def.healer,
      healCd: def.healCd ? def.healCd * 0.6 : 0,
      healPulse: 0,
      antiHealTimer: 0,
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

  function revealEnemy(enemy, dur = 3.0, showText = false) {
    if (!enemy || !enemy.stealth) return;
    const wasHidden = enemy.revealedTimer <= 0;
    enemy.revealedTimer = Math.max(enemy.revealedTimer, dur);
    if (wasHidden && showText) spawnFloat(enemy.x, enemy.y - 12, '👁️ 破隱!', '#60a5fa', 14);
  }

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
    enemy.hitFlash = 0.075;

    let dealtTotal = dmg;
    if (enemy.shield > 0) {
      let shieldMult = opts.shieldMult || 0.52;
      if (isTrue) shieldMult = Math.max(shieldMult, 2.3);
      else if (isCrit) shieldMult = Math.max(shieldMult, 1.85);
      else if (enemy.armorBreak > 0) shieldMult = Math.max(shieldMult, 1.75);
      if (tower && getActiveBonds().some(b => b.id === 'five_tigers')) shieldMult += 0.35;

      const minChip = isDot ? 0 : Math.ceil(enemy.maxShield * 0.06);
      const shieldDmg = Math.max(minChip, Math.round(dmg * shieldMult));
      const absorbed = Math.min(enemy.shield, shieldDmg);
      enemy.shield -= absorbed;
      dealtTotal = absorbed;

      if (tower) {
        tower.waveDmg += absorbed;
        tower.totalDmg += absorbed;
        tower.recentHits.push({ t: state.time, d: absorbed });
      }

      if (enemy.shield <= 0) {
        enemy.shield = 0;
        if (!enemy.isBoss) enemy.stunTimer = Math.max(enemy.stunTimer, 0.65);
        state.effects.push({ kind: 'ring', x: enemy.x, y: enemy.y, r: enemy.radius + 26, color: '#38bdf8', life: 0.32, maxLife: 0.32 });
        spawnBurst(enemy.x, enemy.y, '#7dd3fc', 16);
        spawnFloat(enemy.x, enemy.y - 10, '💥 破盾!', '#38bdf8', 17);
        triggerShake(4.5);
        AudioSys.shatter();
      } else {
        spawnFloat(enemy.x, enemy.y, `🛡️-${absorbed}`, shieldMult >= 1.7 ? '#7dd3fc' : '#bae6fd', shieldMult >= 1.7 ? 14 : 12);
        if (!isDot) AudioSys.beep(720, 0.045, 'sine', 0.035);
      }
      return;
    }

    enemy.hp -= dmg;
    if (tower) {
      tower.waveDmg += dealtTotal;
      tower.totalDmg += dealtTotal;
      tower.recentHits.push({ t: state.time, d: dealtTotal });
    }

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

  function findTarget(tower, range) {
    const inRange = state.enemies.filter(e => {
      if (e.hp <= 0) return false;
      if (e.stealth && e.revealedTimer <= 0) return false;
      return dist(tower.x, tower.y, e.x, e.y) <= range + e.radius;
    });
    if (!inRange.length) return null;

    if (tower.targetMode === 'special') {
      const prio = (e) => e.healer ? 4 : (e.stealth ? 3 : (e.shield > 0 ? 2 : (e.isBoss ? 1 : 0)));
      inRange.sort((a, b) => (prio(b) - prio(a)) || (b.prog - a.prog));
    } else if (tower.targetMode === 'strong') {
      inRange.sort((a, b) => (b.isBoss - a.isBoss) || ((b.hp + b.shield) - (a.hp + a.shield)));
    } else if (tower.targetMode === 'weak') {
      inRange.sort((a, b) => (a.hp + a.shield) - (b.hp + b.shield));
    } else {
      inRange.sort((a, b) => b.prog - a.prog);
    }
    return inRange[0];
  }

  function fireTower(t, target) {
    const def = DG.DOGS[t.type];
    const st = computeTowerStats(t);
    t.atkCount++;
    t.animRecoil = 1;
    t.aimAngle = Math.atan2(target.y - t.y, target.x - t.x);

    if (t.type === 'liubei') {
      state.gold += def.goldPerHit + (t.branch3 === 'jerky_trade' ? 3 : 0);
      syncHud();
    }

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
        revealEnemy(cur, t.branch3 === 'bagua_chain' ? 4.0 : 2.5, true);
        dealDamage(t, cur, st.atk * mult, { isMagic: true, shieldMult: 1.15 });
        cur.slowTimer = Math.max(cur.slowTimer, slowDur);
        cur.slowVal = Math.max(cur.slowVal, slowAmt);
        if (t.branch5 === 'hex_mark') {
          cur.hexMark = 3.0;
          cur.antiHealTimer = Math.max(cur.antiHealTimer, 3.0);
        }
        prevX = cur.x; prevY = cur.y;
        cur = state.enemies.find(e => e.hp > 0 && !hitSet.has(e) && dist(prevX, prevY, e.x, e.y) <= 135);
      }

      if (t.branch5 === 'seven_stars' && t.atkCount % 4 === 0) {
        state.effects.push({ kind: 'ring', x: target.x, y: target.y, r: 98, color: '#38bdf8', life: 0.32, maxLife: 0.32 });
        state.enemies.forEach(e => {
          if (e.hp > 0 && dist(e.x, e.y, target.x, target.y) <= 98) {
            revealEnemy(e, 4.0, true);
            dealDamage(t, e, st.atk * 2.6, { isMagic: true, shieldMult: 2.0 });
          }
        });
        triggerShake(5);
      }
      return;
    }

    if (t.type === 'guanyu' && t.branch3 === 'side_eye') {
      const ang = t.aimAngle;
      const ex = t.x + Math.cos(ang) * st.range;
      const ey = t.y + Math.sin(ang) * st.range;
      state.effects.push({ kind: 'beam', x1: t.x, y1: t.y - 8, x2: ex, y2: ey, color: '#34d399', w: 5, life: 0.18, maxLife: 0.18 });
      state.enemies.forEach(e => {
        if (e.hp <= 0) return;
        const dLine = pointToSegDist(e.x, e.y, t.x, t.y, ex, ey);
        if (dLine <= e.radius + 18) {
          dealDamage(t, e, st.atk * 1.15, { isMagic: true, shieldMult: 1.8 });
          e.slowTimer = Math.max(e.slowTimer, 1.4);
          e.slowVal = Math.max(e.slowVal, 0.22);
        }
      });
      if (t.branch5 === 'azure_dragon' && t.atkCount % 5 === 0) triggerAzureDragon(t, target, st);
      return;
    }

    const baseAngle = t.aimAngle;
    const shots = (t.type === 'zhaoyun' && t.branch5 === 'dragon_flurry' && t.atkCount % 4 === 0)
      ? [-0.22, 0, 0.22] : [0];

    shots.forEach(offset => spawnProj(t, target, baseAngle + offset, st, 1));

    if (t.type === 'guanyu' && t.branch3 === 'blade_double' && Math.random() < 0.35) {
      spawnProj(t, target, baseAngle + 0.08, st, 0.7);
    }
    if (t.type === 'guanyu' && t.branch5 === 'azure_dragon' && t.atkCount % 5 === 0) {
      triggerAzureDragon(t, target, st);
    }
    if (t.type === 'zhaoyun' && t.branch3 === 'seven_in') {
      t.rampStacks = Math.min(9, (t.rampStacks || 0) + 1);
    }
  }

  function triggerAzureDragon(t, target, st) {
    state.effects.push({ kind: 'ring', x: target.x, y: target.y, r: 112, color: '#10b981', life: 0.4, maxLife: 0.4 });
    spawnBurst(target.x, target.y, '#34d399', 18);
    triggerShake(6);
    state.enemies.forEach(e => {
      if (e.hp > 0 && dist(e.x, e.y, target.x, target.y) <= 112) {
        revealEnemy(e, 3.5, true);
        dealDamage(t, e, st.atk * 2.4, { shieldMult: 2.0 });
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

    if (state.waveActive && state.spawnQueue.length > 0) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        const next = state.spawnQueue.shift();
        spawnEnemy(next.type, next.scale);
        state.spawnTimer = next.gap;
      }
    }

    const sightTowers = state.towers.filter(towerHasTrueSight).map(t => ({ t, r: computeTowerStats(t).range }));
    if (sightTowers.length) {
      state.enemies.forEach(e => {
        if (!e.stealth || e.hp <= 0) return;
        for (const stw of sightTowers) {
          if (dist(e.x, e.y, stw.t.x, stw.t.y) <= stw.r + e.radius) {
            revealEnemy(e, 0.65, e.revealedTimer <= 0);
            break;
          }
        }
      });
    }

    for (let i = state.enemies.length - 1; i >= 0; i--) {
      const e = state.enemies[i];
      if (e.hp <= 0) { state.enemies.splice(i, 1); continue; }

      if (e.hitFlash > 0) e.hitFlash -= dt;
      if (e.slowTimer > 0) e.slowTimer -= dt;
      if (e.hexMark > 0) e.hexMark -= dt;
      if (e.revealedTimer > 0) e.revealedTimer = Math.max(0, e.revealedTimer - dt);
      if (e.antiHealTimer > 0) e.antiHealTimer = Math.max(0, e.antiHealTimer - dt);
      if (e.healPulse > 0) e.healPulse = Math.max(0, e.healPulse - dt * 2.2);

      if (e.bleedTimer > 0) {
        e.bleedTimer -= dt;
        e._bleedAcc = (e._bleedAcc || 0) + dt;
        if (e._bleedAcc >= 0.5) {
          e._bleedAcc = 0;
          dealDamage(e.bleedSource, e, e.bleedDps * 0.5, { isDot: true, canCrit: false });
          if (e.hp <= 0) { state.enemies.splice(i, 1); continue; }
        }
      }

      if (e.stunTimer > 0) { e.stunTimer -= dt; continue; }

      if (e.healer) {
        const def = DG.ENEMIES[e.type];
        e.healCd -= dt;
        if (e.healCd <= 0) {
          const candidates = state.enemies
            .filter(a => a.hp > 0 && a.hp < a.maxHp && dist(e.x, e.y, a.x, a.y) <= def.healRange)
            .sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp));
          if (candidates.length > 0) {
            candidates.slice(0, 2).forEach(ally => {
              const pct = ally.isBoss ? Math.min(0.06, def.healPct) : def.healPct;
              const antiMult = ally.antiHealTimer > 0 ? 0.5 : 1;
              const healAmt = Math.max(12, Math.round(ally.maxHp * pct * antiMult));
              ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
              state.effects.push({ kind: 'heal', x1: e.x, y1: e.y, x2: ally.x, y2: ally.y, color: '#4ade80', w: 3, life: 0.35, maxLife: 0.35 });
              spawnFloat(ally.x, ally.y - 8, `+${healAmt}${antiMult < 1 ? ' (減療)' : ''}`, '#4ade80', 13);
            });
            e.healPulse = 1;
            AudioSys.heal();
            e.healCd = def.healCd;
          } else {
            e.healCd = 0.5;
          }
        }
      }

      const slowFactor = e.slowTimer > 0 ? (1 - e.slowVal) : 1;
      let move = e.speed * slowFactor * dt;
      while (move > 0 && e.seg < DG.PATH.length - 1) {
        const tgt = DG.PATH[e.seg + 1];
        const d = dist(e.x, e.y, tgt.x, tgt.y);
        if (d <= move) {
          e.x = tgt.x; e.y = tgt.y;
          e.seg++; e.prog += d; move -= d;
        } else {
          e.x += ((tgt.x - e.x) / d) * move;
          e.y += ((tgt.y - e.y) / d) * move;
          e.prog += move; move = 0;
        }
      }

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

    for (let i = state.projs.length - 1; i >= 0; i--) {
      const p = state.projs[i];
      p.life -= dt;
      if (p.life <= 0) { state.projs.splice(i, 1); continue; }

      if (p.target && p.target.hp > 0 && !(p.target.stealth && p.target.revealedTimer <= 0)) {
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
        if (e.stealth && e.revealedTimer <= 0 && p.pierce <= 1) continue;
        if (dist(p.x, p.y, e.x, e.y) <= e.radius + p.size + 6) {
          p.hitIds.add(e);
          applyProjHit(p, e);
          p.pierce--;
          if (p.pierce <= 0) { state.projs.splice(i, 1); break; }
        }
      }
    }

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

    if (state.waveActive && state.spawnQueue.length === 0 && state.enemies.length === 0) {
      state.waveActive = false;
      let bonus = 30 + state.wave * 6;
      state.towers.forEach(t => { if (t.branch3 === 'jerky_trade') bonus += 25; });
      state.gold += bonus;
      spawnFloat(400, 480, `波次凱旋 +🍖${bonus}`, '#fde047', 18);
      AudioSys.skill();
      syncHud();
      resizeCanvas();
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
    let shieldMult = 0.55;

    if (t.type === 'lubu' && (e.isBoss || e.type === 'clipper' || e.healer)) {
      dmg *= def.bossMult * (t.branch3 === 'boss_hunter' ? 1.45 : 1);
    }
    if (t.type === 'zhangfei' && t.branch5 === 'earth_shatter' && e.stunTimer > 0) dmg *= 1.5;
    if (t.type === 'guanyu' && t.branch5 === 'loyal_aura') shieldMult = 2.4;
    if (t.type === 'zhangfei' && t.branch3 === 'roar_stun') shieldMult = 2.2;
    if (t.type === 'zhaoyun' && t.branch5 === 'armor_rend') shieldMult = 2.5;
    if (t.type === 'lubu' && t.branch5 === 'corgi_musou') shieldMult = 2.5;

    const ignoreArmor = t.type === 'lubu' && t.branch5 === 'corgi_musou';
    dealDamage(t, e, dmg, { isTrue: ignoreArmor, shieldMult });

    if (t.type === 'guanyu' && t.branch5 === 'loyal_aura') e.armorBreak = Math.max(e.armorBreak, 0.25);

    if (t.type === 'zhaoyun' && t.branch5 === 'armor_rend' && Math.random() < 0.35) {
      dealDamage(t, e, dmg * 0.65, { isTrue: true, canCrit: false, shieldMult: 2.5 });
    }

    if (t.type === 'lubu' && t.branch3 === 'sky_execute' && e.hp > 0 && e.shield <= 0 && e.hp / e.maxHp < 0.30) {
      dealDamage(t, e, e.isBoss ? dmg * 1.4 : e.hp + 10, { isTrue: true, canCrit: false });
    }

    let splash = def.splash || 0;
    if (t.type === 'zhangfei' && t.branch5 === 'earth_shatter') splash *= 1.35;
    if (t.type === 'lubu' && t.branch5 === 'crimson_comet') splash = 66;
    if (splash > 0) {
      const revealSplash = (t.type === 'zhangfei' && t.branch5 === 'earth_shatter') || (t.type === 'lubu' && t.branch5 === 'crimson_comet');
      state.effects.push({ kind: 'ring', x: e.x, y: e.y, r: splash, color: def.color, life: 0.2, maxLife: 0.2 });
      state.enemies.forEach(o => {
        if (o !== e && o.hp > 0 && dist(o.x, o.y, e.x, e.y) <= splash) {
          if (revealSplash) revealEnemy(o, 3.5, true);
          dealDamage(t, o, dmg * 0.6, { canCrit: false, shieldMult });
        }
      });
    }

    if (t.type === 'zhangfei') {
      const stunP = t.branch3 === 'roar_stun' ? 0.45 : def.stunChance;
      if (Math.random() < stunP && !e.isBoss) {
        e.stunTimer = Math.max(e.stunTimer, def.stunDur);
        if (t.branch3 === 'roar_stun') e.armorBreak = Math.max(e.armorBreak, 0.25);
      }
      if (t.branch3 === 'ink_bleed') {
        e.bleedTimer = 3.0;
        e.bleedDps = dmg * 0.35;
        e.bleedSource = t;
        e.antiHealTimer = Math.max(e.antiHealTimer, 3.0);
      }
    }
  }

  function render() {
    const rect = stageWrap.getBoundingClientRect();
    const w = Math.max(240, rect.width || 360);
    const h = Math.max(220, rect.height || 480);
    ctx.clearRect(0, 0, w, h);

    const sx = state.shakeMag > 0 ? (Math.random() - 0.5) * state.shakeMag : 0;
    const sy = state.shakeMag > 0 ? (Math.random() - 0.5) * state.shakeMag : 0;
    const scale = state.baseScale * state.viewScale;

    ctx.save();
    ctx.translate(state.offsetX + sx, state.offsetY + sy);
    ctx.scale(scale, scale);

    DG.drawEnvironment(ctx, state.time);

    if (state.selectedPadId !== null) {
      const pad = DG.PADS[state.selectedPadId];
      const existing = getTowerAtPad(pad.id);
      const rng = existing ? computeTowerStats(existing).range : DG.DOGS[state.previewDogType].range;
      const col = existing ? DG.DOGS[existing.type].color : DG.DOGS[state.previewDogType].color;
      const hasSight = existing ? towerHasTrueSight(existing) : !!DG.DOGS[state.previewDogType].trueSight;

      ctx.save();
      ctx.beginPath();
      ctx.arc(pad.x, pad.y, rng, 0, Math.PI * 2);
      ctx.fillStyle = hasSight ? 'rgba(96, 165, 250, 0.12)' : 'rgba(52, 211, 153, 0.11)';
      ctx.fill();
      ctx.strokeStyle = hasSight ? '#60a5fa' : col;
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);

      const checkType = existing ? existing.type : state.previewDogType;
      state.towers.forEach(other => {
        if (other.padId === pad.id) return;
        const isNeighbor = dist(pad.x, pad.y, other.x, other.y) <= 245 && (checkType === 'liubei' || other.type === 'liubei');
        const sharesBond = DG.BONDS.some(b => b.req.includes(checkType) && b.req.includes(other.type) && checkType !== other.type);
        if (isNeighbor || sharesBond) {
          ctx.beginPath(); ctx.moveTo(pad.x, pad.y); ctx.lineTo(other.x, other.y);
          ctx.strokeStyle = isNeighbor ? '#facc15' : '#34d399';
          ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
        }
      });
      ctx.restore();
    }

    DG.PADS.forEach(pad => {
      const hasT = !!getTowerAtPad(pad.id);
      DG.drawPad(ctx, pad, state.selectedPadId === pad.id, hasT, state.time);
    });

    state.towers.forEach(t => DG.drawDogTower(ctx, t, state.time, state.lordFrenzy > 0, towerHasTrueSight(t)));

    const sortedEnemies = [...state.enemies].sort((a, b) => a.y - b.y);
    sortedEnemies.forEach(e => DG.drawEnemy(ctx, e, state.time));

    state.projs.forEach(p => DG.drawProjectile(ctx, p));

    state.effects.forEach(ef => {
      const alpha = Math.max(0, ef.life / ef.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (ef.kind === 'beam') {
        ctx.strokeStyle = ef.color; ctx.lineWidth = ef.w; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo(ef.x2, ef.y2); ctx.stroke();
      } else if (ef.kind === 'heal') {
        ctx.strokeStyle = ef.color; ctx.lineWidth = ef.w; ctx.setLineDash([6, 5]);
        ctx.beginPath(); ctx.moveTo(ef.x1, ef.y1); ctx.lineTo(ef.x2, ef.y2); ctx.stroke();
        ctx.setLineDash([]);
      } else if (ef.kind === 'ring') {
        ctx.strokeStyle = ef.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r * (1.15 - alpha * 0.4), 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.fillStyle = ef.color;
        ctx.beginPath(); ctx.arc(ef.x, ef.y, ef.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    });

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
    endDesc.textContent = won ? '你已成功守住十五波反制大軍，要繼續挑戰無盡試煉嗎？' : `守到第 ${state.wave} 波，調整一下反隱與專切後排陣容再戰！`;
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

  function cycleTower(dir) {
    if (!state.towers.length) return;
    const sorted = [...state.towers].sort((a, b) => a.padId - b.padId);
    const curIdx = sorted.findIndex(t => t.padId === state.selectedPadId);
    const nextIdx = curIdx === -1 ? 0 : (curIdx + dir + sorted.length) % sorted.length;
    state.selectedPadId = sorted[nextIdx].padId;
    state.panelMode = 'pad';
    btnDps.classList.remove('active');
    btnIntel.classList.remove('active');
    openPanel();
    renderPanel();
  }

  document.addEventListener('gesturestart', (e) => e.preventDefault(), { passive: false });
  document.addEventListener('gesturechange', (e) => e.preventDefault(), { passive: false });

  const pointers = new Map();
  let dragStart = null;
  let moved = false;
  let pinchStartDist = 0;
  let pinchStartScale = 1;

  canvas.addEventListener('pointerdown', (e) => {
    AudioSys.unlock();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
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
      const curScale = Math.max(0.25, state.baseScale * state.viewScale);
      const hitRadius = Math.max(38, Math.min(64, 26 / curScale));
      let hitPad = null;
      let bestDist = hitRadius;
      for (const p of DG.PADS) {
        const d = dist(wp.x, wp.y, p.x, p.y);
        if (d <= bestDist) { bestDist = d; hitPad = p; }
      }
      if (hitPad) {
        state.selectedPadId = hitPad.id;
        state.panelMode = 'pad';
        btnDps.classList.remove('active');
        btnIntel.classList.remove('active');
        openPanel();
        renderPanel();
      } else {
        closePanel();
      }
    }
  });
  canvas.addEventListener('pointercancel', (e) => pointers.delete(e.pointerId));

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const rect = stageWrap.getBoundingClientRect();
    state.viewScale = Math.max(1, Math.min(1.85, state.viewScale + (e.deltaY < 0 ? 0.12 : -0.12)));
    clampPan(rect.width, rect.height);
  }, { passive: false });

  btnNextWave.onclick = startNextWave;

  btnLordSkill.onclick = () => {
    AudioSys.unlock();
    if (state.lordCd > 0 || state.gameOver) return;
    const hasFeast = state.towers.some(t => t.branch5 === 'golden_feast');
    state.lordFrenzy = 8;
    state.lordCd = hasFeast ? 21 : 30;
    AudioSys.skill();
    triggerShake(6);
    state.enemies.forEach(e => {
      if (e.hp > 0 && e.stealth) revealEnemy(e, 4.0, true);
    });
    for (let i = 0; i < 16; i++) {
      spawnFloat(120 + Math.random() * 560, 180 + Math.random() * 640, '🍖', '#facc15', 20);
    }
    syncHud();
  };

  btnIntel.onclick = () => {
    if (state.panelMode === 'intel' && !cmdPanel.classList.contains('closed')) closePanel();
    else openIntelPanel();
  };

  btnDps.onclick = () => {
    if (state.panelMode === 'dps' && !cmdPanel.classList.contains('closed')) {
      closePanel();
    } else {
      state.panelMode = 'dps';
      btnDps.classList.add('active');
      btnIntel.classList.remove('active');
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
    resizeCanvas();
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
    state.viewScale = 1; state.panX = 0; state.panY = 0;
    const rect = stageWrap.getBoundingClientRect();
    clampPan(rect.width, rect.height);
  };

  btnPrevTower.onclick = () => cycleTower(-1);
  btnNextTower.onclick = () => cycleTower(1);
  btnClosePanel.onclick = closePanel;
  if (drawerGrip) drawerGrip.onclick = closePanel;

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

  function scheduleViewportSync() {
    syncViewportHeight();
    setTimeout(syncViewportHeight, 140);
    setTimeout(syncViewportHeight, 360);
  }
  window.addEventListener('resize', scheduleViewportSync);
  window.addEventListener('orientationchange', scheduleViewportSync);
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncViewportHeight);
    window.visualViewport.addEventListener('scroll', syncViewportHeight);
  }
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(resizeCanvas).observe(stageWrap);
  }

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

  window.addEventListener('dg-sprites-updated', () => { renderPanel(); render(); });

  syncHud();
  renderPanel();
  scheduleViewportSync();
  requestAnimationFrame(loop);
})(window.DG);
