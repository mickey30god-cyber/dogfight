/* =========================================================
   犬國無雙 v10.1.1 — 獨立外圍模組 skilltree.js
   🌳 犬國天賦技能樹（幽默全開版）
   ・1 起點 ＋ 3 大搞笑流派（拆家狂戰／戲精討吃／戲精求生）＋ 1 終極頂點
   ・全 14 節點（56 級・滿點 33,720 鮮肉防膨脹）＋ 免費一鍵洗點 ＋ 舊科技 100% 自動退肉
   ========================================================= */
window.TD_SKILLTREE = (function () {
  let selectedNodeId = "st_root";

  function B() { return window.TD_BRIDGE || null; }

  const BRANCHES = [
    { id: "wreck", name: "🔴 拆家狂戰", sub: "暴擊・破防・沙發爆炸", cls: "br-wreck" },
    { id: "beg",   name: "🟢 戲精討吃", sub: "鮮肉・偷錢・和牛自助", cls: "br-beg" },
    { id: "drama", name: "🔵 戲精求生", sub: "拒獸醫・裝死・半夜空吠", cls: "br-drama" }
  ];

  // 🌳 14 個犬國天賦節點定義（嚴格前置鎖定 ＋ 實戰搞笑觸發特效！）
  const NODES = [
    {
      id: "st_root", branch: "root", tier: 0, maxLv: 5, baseCost: 80, stepCost: 80,
      icon: "🐾", shortName: "開罐聲", name: "聽到開罐聲",
      flavor: "「不管是裝死、翻肚還是躲床底，拉環『喀』一聲 0.2 秒全體瞬移到位！」",
      reqText: "基礎核心（點 Lv.1 立即解封三大流派！）",
      statFmt: (lv) => `全軍攻速 +${lv * 2}% · 開局銅錢 +💰${lv * 12}`,
      nextFmt: (lv) => `每級：全軍攻速 +2% · 開局銅錢 +💰12`
    },
    // 🔴 左路：拆家狂戰系
    {
      id: "st_bite", branch: "wreck", tier: 1, maxLv: 5, baseCost: 110, stepCost: 110,
      req: { id: "st_root", lv: 1 },
      icon: "🛋️", shortName: "咬沙發", name: "咬爛沙發學",
      flavor: "「趁主人出門把沙發海綿掏成下雪現場，這種手藝拿來拆重甲剛剛好。」",
      reqText: "需【🐾 聽到開罐聲】Lv.1",
      statFmt: (lv) => `全軍攻擊 +${(lv * 3.5).toFixed(1)}% · 對重甲/藍盾傷 +${(lv * 3.5).toFixed(1)}%`,
      nextFmt: () => `每級：全軍攻擊 +3.5% · 重甲/藍盾額外傷 +3.5%`
    },
    {
      id: "st_nail", branch: "wreck", tier: 2, maxLv: 5, baseCost: 160, stepCost: 155,
      req: { id: "st_bite", lv: 2 },
      icon: "✂️", shortName: "拒剪甲", name: "拒剪指甲暴走",
      flavor: "「平常乖得像天使，一掏出指甲剪瞬間化身十隻哈士奇扯都扯不住！」",
      reqText: "需【🛋️ 咬爛沙發學】Lv.2",
      statFmt: (lv) => `全軍暴率 +${(lv * 1.8).toFixed(1)}% · 暴傷 +${lv * 6}%`,
      nextFmt: () => `每級：全軍暴率 +1.8% · 暴傷 +6%`
    },
    {
      id: "st_doorbell", branch: "wreck", tier: 3, maxLv: 3, baseCost: 340, stepCost: 300,
      req: { id: "st_nail", lv: 2 },
      icon: "🔔", shortName: "門鈴吠", name: "門鈴一響全棟警報",
      flavor: "「外送員車還沒熄火，三百公尺外就開大狂吠幫整棟鄰居提神醒腦。」",
      reqText: "需【✂️ 拒剪指甲暴走】Lv.2",
      statFmt: (lv) => `集怒 +${lv * 8}% · 開波/進階段全軍狂吠白嫖 +${lv * 6}% 怒氣`,
      nextFmt: () => `每級：集怒 +8% · 每次開波全軍開吠 +6% 怒`
    },
    {
      id: "st_sofa_ult", branch: "wreck", tier: 4, maxLv: 3, baseCost: 560, stepCost: 480,
      req: { id: "st_doorbell", lv: 1 },
      icon: "🌪️", shortName: "沙發爆", name: "不是我弄的・沙發自爆",
      flavor: "「『我只是路過，沙發自己就炸開了！』把敵人當抱枕甩到滿天海綿！」",
      reqText: "需【🔔 門鈴一響全棟警報】Lv.1",
      statFmt: (lv) => `全軍暴擊有 ${lv * 10}% 機率觸發【🛋️沙發自爆】額外 80% 真傷！`,
      nextFmt: () => `每級：暴擊觸發沙發自爆真傷機率 +10%`
    },

    // 🟢 中路：戲精討吃系
    {
      id: "st_tilt", branch: "beg", tier: 1, maxLv: 5, baseCost: 110, stepCost: 110,
      req: { id: "st_root", lv: 1 },
      icon: "🥺", shortName: "歪頭殺", name: "歪頭殺討肉泥",
      flavor: "「頭歪 35 度水汪汪盯著看，連對面拿大刀的小兵都忍不住偷塞零用錢。」",
      reqText: "需【🐾 聽到開罐聲】Lv.1",
      statFmt: (lv) => `鮮肉與戰功 +${lv * 6}% · 擊殺 ${(lv * 3.5).toFixed(1)}% 機率多賺 💰2`,
      nextFmt: () => `每級：鮮肉/戰功 +6% · 殺敵討肉泥多賺 💰2 機率 +3.5%`
    },
    {
      id: "st_chicken", branch: "beg", tier: 2, maxLv: 5, baseCost: 160, stepCost: 155,
      req: { id: "st_tilt", lv: 2 },
      icon: "🍗", shortName: "叼炸雞", name: "偷叼桌上炸雞",
      flavor: "「轉身倒杯水才三秒，整支雞腿連骨頭不見了——眼神還裝作一臉無辜。」",
      reqText: "需【🥺 歪頭殺討肉泥】Lv.2",
      statFmt: (lv) => `開局銅錢 +💰${lv * 20} · 每波/每階段偷來 +💰${lv * 10}`,
      nextFmt: () => `每級：開局銅錢 +💰20 · 每波/階段再偷 +💰10`
    },
    {
      id: "st_fake_ball", branch: "beg", tier: 3, maxLv: 3, baseCost: 340, stepCost: 300,
      req: { id: "st_chicken", lv: 2 },
      icon: "🎾", shortName: "拒假球", name: "假丟球免疫學",
      flavor: "「少來這套！上次空手揮兩下害我衝去撞牆，這次我鷹眼鎖死絕不上當！」",
      reqText: "需【🍗 偷叼桌上炸雞】Lv.2",
      statFmt: (lv) => `全軍射程 +${lv * 4}% · 反隱距離 +${lv * 45}px · 對潛行傷 +${lv * 18}%`,
      nextFmt: () => `每級：射程 +4% · 反隱 +45px · 對潛行傷 +18%`
    },
    {
      id: "st_treat_ult", branch: "beg", tier: 4, maxLv: 3, baseCost: 560, stepCost: 480,
      req: { id: "st_fake_ball", lv: 1 },
      icon: "🥩", shortName: "和牛吧", name: "頂級和牛自助吧",
      flavor: "「開戰前塞兩塊肉乾，連平常看到王就逃跑的親衛都敢衝上去咬魔王小腿！」",
      reqText: "需【🎾 假丟球免疫學】Lv.1",
      statFmt: (lv) => `親衛攻耐 +${lv * 22}%（復活-${lv * 2}s）· B士兵 +${lv * 15}% · 每17s空投肉乾(速+30%)`,
      nextFmt: () => `每級：強化親衛與士兵，並定時空投和牛乾給主力狂飆攻速！`
    },

    // 🔵 右路：戲精求生系
    {
      id: "st_vet", branch: "drama", tier: 1, maxLv: 5, baseCost: 110, stepCost: 110,
      req: { id: "st_root", lv: 1 },
      icon: "💉", shortName: "拒獸醫", name: "拒絕去獸醫院",
      flavor: "「車子一往獸醫院路口左轉，四隻腳瞬間焊死在地板上，十頭牛都拉不走！」",
      reqText: "需【🐾 聽到開罐聲】Lv.1",
      statFmt: (lv) => `全軍血量 +${lv * 5}% · 全傷害減免 +${(lv * 1.4).toFixed(1)}%`,
      nextFmt: () => `每級：全軍血量 +5% · 全傷害減免 +1.4%`
    },
    {
      id: "st_pee", branch: "drama", tier: 2, maxLv: 5, baseCost: 160, stepCost: 155,
      req: { id: "st_vet", lv: 2 },
      icon: "💦", shortName: "佔地盤", name: "佔地盤神聖記號",
      flavor: "「這根電線桿我蓋過章了！踏進地盤的敵軍全都腳滑原地劈腿！」",
      reqText: "需【💉 拒絕去獸醫院】Lv.2",
      statFmt: (lv) => `全軍暈/緩時間 +${lv * 8}% · 敵軍 ${lv * 5}% 機率踩水漬打滑緩速 2.2s`,
      nextFmt: () => `每級：暈緩時長 +8% · 敵軍踩地盤滑倒機率 +5%`
    },
    {
      id: "st_playdead", branch: "drama", tier: 3, maxLv: 3, baseCost: 340, stepCost: 300,
      req: { id: "st_pee", lv: 2 },
      icon: "🎭", shortName: "躲洗澡", name: "裝死躲洗澡",
      flavor: "「聽到『洗澡』兩個字當場翻肚四腳朝天停止呼吸，完美躲過致命一擊！」",
      reqText: "需【💦 佔地盤神聖記號】Lv.2",
      statFmt: (lv) => `A防線氣血 +${lv * 2} · B武將每場 1 次瀕死鎖血無敵 ${(1.5 + lv * 0.5).toFixed(1)}s 並回 ${lv * 18}% 血！`,
      nextFmt: () => `每級：A氣血 +2 · B武將瀕死裝死無敵更久、回血更多！`
    },
    {
      id: "st_bark_ult", branch: "drama", tier: 4, maxLv: 3, baseCost: 560, stepCost: 480,
      req: { id: "st_playdead", lv: 1 },
      icon: "👻", shortName: "三點吠", name: "凌晨三點空吠神功",
      flavor: "「對著根本沒人的黑暗牆角狂吠十分鐘，連大魔王都被毛到起雞皮疙瘩降防！」",
      reqText: "需【🎭 裝死躲洗澡】Lv.1",
      statFmt: (lv) => `每 15s 空吠震波！最多 ${lv * 3} 敵陷入【👻牆角有東西!?】雙防-22%且定身 0.7s`,
      nextFmt: () => `每級：凌晨三點靈異空吠波影響敵人數 +3 名！`
    },

    // 👑 終極頂點
    {
      id: "st_apex", branch: "apex", tier: 5, maxLv: 3, baseCost: 950, stepCost: 850,
      reqTotal: 20,
      icon: "👑", shortName: "這家我最大", name: "皇上御駕親征・這家我最大",
      flavor: "「鏟屎官只是負責付房貸跟買罐罐的，這張床、這張沙發、這座江山——全都是本犬的！」",
      reqText: "需全天賦樹累計投入 ≥ 20 級",
      statFmt: (lv) => `全軍攻 +${lv * 6}% · 無雙傷 +${lv * 12}% · 放無雙再轟【👑本犬說了算!】${lv * 120}% 真傷波！`,
      nextFmt: () => `每級：全軍攻 +6% · 無雙傷 +12% · 額外金骨震波 +120% 真傷！`
    }
  ];

  const NODE_MAP = {};
  NODES.forEach(n => { NODE_MAP[n.id] = n; });

  function getTreeObj(lord) {
    if (!lord) return {};
    if (!lord.skillTree || typeof lord.skillTree !== "object") lord.skillTree = {};
    return lord.skillTree;
  }

  function getLv(lord, nodeId) {
    const tr = getTreeObj(lord);
    const n = NODE_MAP[nodeId];
    if (!n) return 0;
    return Math.max(0, Math.min(n.maxLv, Math.floor(Number(tr[nodeId] || 0))));
  }

  function getTotalPoints(lord) {
    let sum = 0;
    for (const n of NODES) sum += getLv(lord, n.id);
    return sum;
  }

  function getMaxPoints() {
    let sum = 0;
    for (const n of NODES) sum += n.maxLv;
    return sum;
  }

  function getNextCost(node, curLv) {
    return node.baseCost + curLv * node.stepCost;
  }

  function getSpentMeatOnNode(node, curLv) {
    let s = 0;
    for (let i = 0; i < curLv; i++) s += getNextCost(node, i);
    return s;
  }

  function getTotalSpentMeat(lord) {
    let s = 0;
    for (const n of NODES) s += getSpentMeatOnNode(n, getLv(lord, n.id));
    return s;
  }

  function isNodeUnlocked(lord, node) {
    if (!node) return false;
    if (node.req) {
      if (getLv(lord, node.req.id) < node.req.lv) return false;
    }
    if (node.reqTotal) {
      if (getTotalPoints(lord) < node.reqTotal) return false;
    }
    return true;
  }

  // 🔄 自動把舊版 6 項平庸軍政科技 100% 全額退還鮮肉（零損失無痛升級！）
  function migrateOldTechs(lord, silent) {
    if (!lord || lord.oldTechMigrated) return 0;
    const oldDefs = [
      { id: "tech_atk",  baseCost: 140, stepCost: 130 },
      { id: "tech_hp",   baseCost: 130, stepCost: 120 },
      { id: "tech_gold", baseCost: 160, stepCost: 150 },
      { id: "tech_rage", baseCost: 150, stepCost: 140 },
      { id: "tech_crit", baseCost: 150, stepCost: 145 },
      { id: "tech_meat", baseCost: 140, stepCost: 135 }
    ];
    let refund = 0;
    if (lord.techs && typeof lord.techs === "object") {
      for (const od of oldDefs) {
        const lv = Math.max(0, Math.min(10, Math.floor(Number(lord.techs[od.id] || 0))));
        for (let i = 0; i < lv; i++) refund += od.baseCost + i * od.stepCost;
        if (lv > 0) lord.techs[od.id] = 0;
      }
    }
    lord.oldTechMigrated = true;
    if (refund > 0) {
      lord.meat = Math.floor((lord.meat || 0) + refund);
      const br = B();
      if (!silent && br) {
        br.showToast(`🌳 舊科技升級改版！已全額退還 🍖${refund.toLocaleString()} 鮮肉，快來點【犬國天賦樹】！`, "cardDrop", true);
      }
    }
    return refund;
  }

  // 📊 統一回傳給戰鬥核心的所有加成數值（完全相容 getTechBonuses 並擴充搞笑特技！）
  function computeBonuses(lord) {
    if (!lord) {
      return {
        atkAdd: 0, hpAdd: 0, redAdd: 0, startGoldAdd: 0, rageAdd: 0, critAdd: 0, critMAdd: 0, meatMeritAdd: 0,
        rateAdd: 0, rangeAdd: 0, armorShieldDmgAdd: 0, doorbellLv: 0, sofaCritChance: 0,
        tiltGoldChance: 0, waveStealGold: 0, stealthDetectAdd: 0, stealthDmgAdd: 0,
        escortBoostPct: 0, escortReviveCut: 0, modeBSolBoostPct: 0, treatBuffLv: 0,
        ccDurAdd: 0, peeSlipChance: 0, modeAHpAdd: 0, playdeadLv: 0, barkUltLv: 0,
        ultDmgAdd: 0, apexLv: 0, totalPts: 0
      };
    }
    if (!lord.oldTechMigrated) migrateOldTechs(lord, true);
    const lv = (id) => getLv(lord, id);
    const lvRoot = lv("st_root");
    const lvBite = lv("st_bite");
    const lvNail = lv("st_nail");
    const lvDoor = lv("st_doorbell");
    const lvSofa = lv("st_sofa_ult");
    const lvTilt = lv("st_tilt");
    const lvChik = lv("st_chicken");
    const lvBall = lv("st_fake_ball");
    const lvTret = lv("st_treat_ult");
    const lvVet  = lv("st_vet");
    const lvPee  = lv("st_pee");
    const lvDead = lv("st_playdead");
    const lvBark = lv("st_bark_ult");
    const lvApex = lv("st_apex");

    return {
      // 基礎常駐數值（完全取代並承接舊科技）
      atkAdd: lvBite * 0.035 + lvApex * 0.06,
      hpAdd: lvVet * 0.05,
      redAdd: lvVet * 0.014,
      startGoldAdd: lvRoot * 12 + lvChik * 20,
      rageAdd: lvDoor * 0.08,
      critAdd: lvNail * 0.018,
      critMAdd: lvNail * 0.06,
      meatMeritAdd: lvTilt * 0.06,
      // 🌳 v10.1.1 天賦樹專屬擴充數值與搞笑實戰特效！
      rateAdd: lvRoot * 0.02,
      rangeAdd: lvBall * 0.04,
      armorShieldDmgAdd: lvBite * 0.035,
      doorbellLv: lvDoor,
      sofaCritChance: lvSofa * 0.10,
      tiltGoldChance: lvTilt * 0.035,
      waveStealGold: lvChik * 10,
      stealthDetectAdd: lvBall * 45,
      stealthDmgAdd: lvBall * 0.18,
      escortBoostPct: lvTret * 0.22,
      escortReviveCut: lvTret * 2.0,
      modeBSolBoostPct: lvTret * 0.15,
      treatBuffLv: lvTret,
      ccDurAdd: lvPee * 0.08,
      peeSlipChance: lvPee * 0.05,
      modeAHpAdd: lvDead * 2,
      playdeadLv: lvDead,
      barkUltLv: lvBark,
      ultDmgAdd: lvApex * 0.12,
      apexLv: lvApex,
      totalPts: getTotalPoints(lord)
    };
  }

  function renderNodeBtn(lord, node, meatNow) {
    const lv = getLv(lord, node.id);
    const unl = isNodeUnlocked(lord, node);
    const isMax = lv >= node.maxLv;
    const cost = getNextCost(node, lv);
    const canBuy = unl && !isMax && meatNow >= cost;
    const isSel = selectedNodeId === node.id;
    const stateCls = isMax ? "stMax" : (lv > 0 ? "stLit" : (unl ? "stOpen" : "stLock"));
    return `
      <button type="button" class="stNode ${stateCls} ${canBuy ? "stCanBuy" : ""} ${isSel ? "stSel" : ""} ${node.branch === "apex" ? "stApex" : ""}" data-st-pick="${node.id}">
        <span class="stNodeIco">${node.icon}</span>
        <span class="stNodeName">${node.shortName}</span>
        <span class="stNodeLv">${isMax ? "MAX" : `${lv}/${node.maxLv}`}</span>
        ${canBuy ? `<span class="stBuyDot">+</span>` : ""}
      </button>
    `;
  }

  function renderIntoBarracks(container, tabsHtml, onRefresh) {
    const br = B();
    if (!br || !container) return;
    const lord = br.getActiveLord();
    br.ensureLordEquipData(lord);
    const refunded = migrateOldTechs(lord, false);
    if (refunded > 0) {
      br.persistLordsLocal();
      br.updateHud();
      br.updateTitleScreenUI();
    }

    const meatNow = Math.floor(lord.meat || 0);
    const totPts = getTotalPoints(lord);
    const maxPts = getMaxPoints();
    const spentMeat = getTotalSpentMeat(lord);
    const sel = NODE_MAP[selectedNodeId] || NODE_MAP.st_root;
    const selLv = getLv(lord, sel.id);
    const selUnl = isNodeUnlocked(lord, sel);
    const selMax = selLv >= sel.maxLv;
    const selCost = getNextCost(sel, selLv);
    const selCanBuy = selUnl && !selMax && meatNow >= selCost;

    const colHtml = (branchObj) => {
      const bNodes = NODES.filter(n => n.branch === branchObj.id).sort((a, b) => a.tier - b.tier);
      return `
        <div class="stBranchCol ${branchObj.cls}">
          <div class="stBranchHead">
            <b>${branchObj.name}</b>
            <span>${branchObj.sub}</span>
          </div>
          ${bNodes.map((n, idx) => {
            const unl = isNodeUnlocked(lord, n);
            const conn = idx > 0 ? `<div class="stVLine ${unl ? "lit" : ""}"></div>` : "";
            return conn + renderNodeBtn(lord, n, meatNow);
          }).join("")}
        </div>
      `;
    };

    const rootLit = getLv(lord, "st_root") >= 1;
    const apexUnl = isNodeUnlocked(lord, NODE_MAP.st_apex);

    container.innerHTML = `
      ${tabsHtml}
      <div class="stTopBar">
        <div class="stTopStats">
          <span>🌳 天賦點數 <b>${totPts}/${maxPts}</b></span>
          <span>🍖 現有鮮肉 <b>${meatNow.toLocaleString()}</b></span>
        </div>
        <button type="button" id="btnStReset" class="stResetBtn" ${spentMeat > 0 ? "" : "disabled"}>🔄 免費洗點</button>
      </div>

      <div class="stDetailCard">
        <div class="stDetHead">
          <div class="stDetTitle">
            <span class="stDetIco">${sel.icon}</span>
            <div>
              <b>${sel.name}</b>
              <span class="stDetLvPill">Lv.${selLv} / ${sel.maxLv}</span>
            </div>
          </div>
          <button type="button" id="btnStUpgrade" class="stUpBtn ${selCanBuy ? "ready" : ""}" ${selCanBuy ? "" : "disabled"}>
            ${selMax ? "👑 已滿級" : (!selUnl ? "🔒 未解鎖" : `🍖 ${selCost}`)}
          </button>
        </div>
        <div class="stFlavor">${sel.flavor}</div>
        <div class="stEffBox">
          <div><b>${selLv > 0 ? "目前效果" : "點亮效果"}：</b>${sel.statFmt(Math.max(1, selLv))}</div>
          ${!selMax ? `<div class="stNextLine"><b>升級預覽：</b>${sel.nextFmt(selLv)}</div>` : ""}
          ${!selUnl ? `<div class="stReqWarn">🔒 ${sel.reqText}</div>` : ""}
        </div>
      </div>

      <div class="stTreeCanvas">
        <div class="stRootRow">
          ${renderNodeBtn(lord, NODE_MAP.st_root, meatNow)}
        </div>
        <div class="stForkWrap ${rootLit ? "lit" : ""}">
          <div class="stForkStem"></div>
          <div class="stForkBar"></div>
          <div class="stForkLegs"><span></span><span></span><span></span></div>
        </div>
        <div class="stBranchesGrid">
          ${BRANCHES.map(colHtml).join("")}
        </div>
        <div class="stMergeWrap ${apexUnl ? "lit" : ""}">
          <div class="stForkLegs"><span></span><span></span><span></span></div>
          <div class="stForkBar"></div>
          <div class="stForkStem"></div>
        </div>
        <div class="stApexRow">
          ${renderNodeBtn(lord, NODE_MAP.st_apex, meatNow)}
          <div class="stApexHint">${apexUnl ? "✨ 已達 20 級門檻・可覺醒終極犬皇天賦！" : `🔒 總點數滿 20 級解鎖（目前 ${totPts}/20）`}</div>
        </div>
      </div>
    `;

    // Bind node selection
    container.querySelectorAll("[data-st-pick]").forEach(btn => {
      btn.onclick = () => {
        selectedNodeId = btn.dataset.stPick;
        br.playSfx("coin");
        if (typeof onRefresh === "function") onRefresh();
      };
    });

    // Bind Upgrade
    const bUp = container.querySelector("#btnStUpgrade");
    if (bUp) {
      bUp.onclick = () => {
        const curLv = getLv(lord, sel.id);
        const cost = getNextCost(sel, curLv);
        if (!isNodeUnlocked(lord, sel) || curLv >= sel.maxLv || (lord.meat || 0) < cost) return;
        lord.meat = Math.floor(lord.meat - cost);
        const tr = getTreeObj(lord);
        tr[sel.id] = curLv + 1;
        lord.updatedAt = Date.now();
        br.persistLordsLocal();
        br.recalcBondsAndStats();
        br.playSfx("meat");
        br.updateHud();
        br.updateTitleScreenUI();
        if (window.TD_META) window.TD_META.onProgressChanged(true);
        br.showToast(`${sel.icon} 【${sel.name}】升至 Lv.${curLv + 1}！雙模式永久生效！`, "cardDrop", true);
        if (typeof onRefresh === "function") onRefresh();
      };
    }

    // Bind Free Respec (100% Meat Refund!)
    const bRes = container.querySelector("#btnStReset");
    if (bRes) {
      bRes.onclick = () => {
        const ref = getTotalSpentMeat(lord);
        if (ref <= 0) return;
        if (!confirm(`確定要免費洗點嗎？將清空所有天賦並 100% 退還 🍖${ref.toLocaleString()} 鮮肉！`)) return;
        lord.skillTree = {};
        lord.meat = Math.floor((lord.meat || 0) + ref);
        lord.updatedAt = Date.now();
        br.persistLordsLocal();
        br.recalcBondsAndStats();
        br.playSfx("coin");
        br.updateHud();
        br.updateTitleScreenUI();
        br.showToast(`🔄 洗點完成！已全額退還 🍖${ref.toLocaleString()} 鮮肉，重新配一套更鬧的流派吧！`, "cardDrop", true);
        if (typeof onRefresh === "function") onRefresh();
      };
    }
  }

  return {
    BRANCHES,
    NODES,
    NODE_MAP,
    getLv,
    getTotalPoints,
    getMaxPoints,
    migrateOldTechs,
    computeBonuses,
    renderIntoBarracks
  };
})();
