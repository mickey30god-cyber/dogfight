/* =========================================================
   犬國無雙 v10.6.10 — 獨立外圍模組 meta.js
   1. 📜 主公征途（12 步成長里程碑導引 × 防膨脹精算獎勵）
   2. ☁️ Google 雲端存檔中心（沿用主公 Google 試算表／Apps Script ＋ PIN 防覆蓋 ＋ 自動備份 ＋ 離線存檔碼）
   ========================================================= */
window.TD_META = (function () {
  const DOG_FUN_IDS = ["eq_b_dog_bone", "eq_b_dog_frisbee", "eq_b_dog_chicken", "eq_m_dog_cone", "eq_m_dog_roomba", "eq_m_dog_wagyu"];
  let lastAutoCloudTs = 0;
  let cloudBusy = false;

  // 🎁 限時惡搞禮物盒總開關（⚠️ 之後更新只要把 enabled 改成 false，
  // 所有人的「輸不起的」稱號與首頁禮物盒會瞬間消失，100% 無損恢復原本的主公名字！）
  const EVENT_GIFT_CFG = {
    id: "prank_sore_loser_2026",
    enabled: false,
    prefix: "輸不起的",
    title: "🎁 全服補償・傳說神兵隨機盲盒"
  };
  let prankRolling = false;
  let prankTimerId = null;

  function hasActivePrankTitle(lordObj) {
    return !!(EVENT_GIFT_CFG.enabled && lordObj && lordObj.prankGiftId === EVENT_GIFT_CFG.id);
  }

  function getTitlePrefix(lordObj) {
    return hasActivePrankTitle(lordObj) ? EVENT_GIFT_CFG.prefix : "";
  }

  function getDisplayLordName(lordObjOrName) {
    const br = B();
    let lObj = null;
    let rawName = "";
    if (lordObjOrName && typeof lordObjOrName === "object") {
      lObj = lordObjOrName;
      rawName = String(lObj.name || "");
    } else {
      rawName = String(lordObjOrName || "");
      const map = br && br.getLordsMap ? br.getLordsMap() : null;
      if (map && rawName && map[rawName]) lObj = map[rawName];
      else if (br && br.getActiveLord) lObj = br.getActiveLord();
    }
    if (!rawName && lObj) rawName = String(lObj.name || "");
    if (!rawName) rawName = "無名主公";
    return hasActivePrankTitle(lObj) ? `${EVENT_GIFT_CFG.prefix}${rawName}` : rawName;
  }

  function syncPrankGiftUI() {
    const btn = document.getElementById("btnTitlePrankGift");
    if (!btn) return;
    if (!EVENT_GIFT_CFG.enabled) {
      btn.classList.add("hidden");
      return;
    }
    const br = B();
    const l = br && br.getActiveLord ? br.getActiveLord() : null;
    if (!l || !br.getActiveLordName()) {
      btn.classList.add("hidden");
      return;
    }
    btn.classList.remove("hidden");
    const claimed = hasActivePrankTitle(l);
    btn.classList.toggle("claimed", claimed);
    const txtEl = document.getElementById("prankGiftBtnText");
    const tagEl = document.getElementById("prankGiftBtnTag");
    if (claimed) {
      if (txtEl) txtEl.textContent = `限定稱號已套用：【${EVENT_GIFT_CFG.prefix}】`;
      if (tagEl) tagEl.textContent = "重看開盒";
    } else {
      if (txtEl) txtEl.textContent = "全服補償・領取【傳說神兵隨機盲盒】×1！";
      if (tagEl) tagEl.textContent = "點我拆盒";
    }
  }

  function openPrankGiftModal() {
    const br = B();
    if (!br || !EVENT_GIFT_CFG.enabled) return;
    const nm = br.getActiveLordName();
    const map = br.getLordsMap();
    if (!nm || !map[nm]) {
      br.showToast("請先建立主公名號再領取盲盒！", "", true);
      return;
    }
    const lord = map[nm];
    const alreadyClaimed = hasActivePrankTitle(lord);
    const allLegends = Object.values(br.EQUIPMENTS || {}).filter(eq => eq && eq.rarity === "legend");
    const getImgUrl = (eq) => (window.TD_DATA && window.TD_DATA.getEquipImgUrl) ? window.TD_DATA.getEquipImgUrl(eq) : "";

    const renderSlotItem = (eq) => {
      const url = getImgUrl(eq);
      const imgHtml = url
        ? `<img class="pgSlotImg" src="${url}" alt="${eq.name}" onerror="this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='flex'"><span class="pgSlotEmoji" style="display:none">${eq.icon || "🗡️"}</span>`
        : `<span class="pgSlotEmoji">${eq.icon || "🗡️"}</span>`;
      return `
        <div class="pgSlotFrame legend">
          <div class="pgSlotGlow"></div>
          <div class="pgSlotRarity">★ 傳說神兵 ★</div>
          <div class="pgSlotArt">${imgHtml}</div>
          <div class="pgSlotName">${eq.icon || ""} ${eq.name}</div>
        </div>
      `;
    };

    const renderPrankResult = () => `
      <div class="pgSlotFrame prankReveal">
        <div class="pgPrankStamp">🤡 限定傳奇稱號</div>
        <div class="pgPrankBigTitle">【${EVENT_GIFT_CFG.prefix}】</div>
        <div class="pgPrankPreview">已套用至名稱：<b>👑 ${EVENT_GIFT_CFG.prefix}${lord.name}</b></div>
        <div class="pgPrankQuote">「傳說神兵？想得美！想拿神兵自己去模式 B 刷啦～這份『${EVENT_GIFT_CFG.prefix}』限定稱號已貼心幫你掛在名字前面囉！」</div>
        <div class="pgPrankConsolation">🎁 安慰獎：🍖 +1 塊塞牙縫鮮肉</div>
      </div>
    `;

    const initEq = allLegends[0] || { icon: "🐉", name: "青龍真焰刀" };
    const bodyHtml = `
      <div class="pgModalWrap">
        <div class="pgIntroNote">
          ${alreadyClaimed
            ? `🤡 主公 <b>${lord.name}</b> 已拆過本次限量傳說盲盒，點擊下方可重溫驚喜瞬間！`
            : `✨ 內含全遊戲 <b>${allLegends.length} 件傳說本命神兵＆頂級神馬兵法</b>（青龍真焰刀、方天鬼神戟、赤兔馬、諸葛天雷扇等），隨機必中 1 件！`}
        </div>
        <div id="pgRouletteStage" class="pgRouletteStage">
          ${alreadyClaimed ? renderPrankResult() : renderSlotItem(initEq)}
        </div>
        <div class="pgPreviewStrip">
          ${allLegends.slice(0, 8).map(eq => {
            const u = getImgUrl(eq);
            return `<span class="pgMiniChip" title="${eq.name}">${u ? `<img src="${u}" alt="" onerror="this.style.display='none'">` : ""}${eq.icon || "✨"}</span>`;
          }).join("")}
          <span class="pgMiniMore">+${Math.max(0, allLegends.length - 8)} 傳說</span>
        </div>
        <button type="button" id="btnStartPrankRoll" class="primaryBtn weaponBtn pgOpenBtn">
          ${alreadyClaimed ? "🔁 再看一次開盒動畫！" : "✨ 立即拆開傳說盲盒！"}
        </button>
      </div>
    `;

    if (prankTimerId) { clearTimeout(prankTimerId); prankTimerId = null; }
    prankRolling = false;

    br.openModalCustom(EVENT_GIFT_CFG.title, bodyHtml, (modalBody) => {
      const stageEl = modalBody.querySelector("#pgRouletteStage");
      const btnRoll = modalBody.querySelector("#btnStartPrankRoll");
      if (!btnRoll || !stageEl) return;

      btnRoll.onclick = () => {
        if (prankRolling || allLegends.length === 0) return;
        prankRolling = true;
        btnRoll.disabled = true;
        btnRoll.textContent = "🎰 傳說神兵抽取中…";

        const isFirstOpen = !hasActivePrankTitle(lord);
        if (isFirstOpen) {
          // 立刻鎖定稱號（就算開到一半滑掉網頁也躲不掉哈哈！但完全不動 lord.name 原名！）
          lord.prankGiftId = EVENT_GIFT_CFG.id;
          lord.meat = Math.floor((lord.meat || 0) + 1);
          lord.updatedAt = Date.now();
          br.persistLordsLocal();
          br.updateHud();
          br.updateTitleScreenUI();
          scheduleAutoCloudSave();
        }

        // 建立輪播序列：最後三格故意停在最誘人的三大傳說神器！
        const teaserIds = ["eq_w_halberd", "eq_w_demonguandao", "eq_m_chitu"];
        const teasers = teaserIds.map(id => allLegends.find(x => x.id === id)).filter(Boolean);
        const seq = [];
        for (let i = 0; i < 24; i++) {
          seq.push(allLegends[Math.floor(Math.random() * allLegends.length)]);
        }
        teasers.forEach(t => seq.push(t));

        let stepIdx = 0;
        const tickNext = () => {
          // 若視窗被關閉則安全結束
          if (!document.body.contains(stageEl)) {
            prankRolling = false;
            prankTimerId = null;
            return;
          }
          if (stepIdx < seq.length) {
            const eq = seq[stepIdx];
            stageEl.innerHTML = renderSlotItem(eq);
            stageEl.classList.remove("pgTickPop");
            void stageEl.offsetWidth;
            stageEl.classList.add("pgTickPop");
            br.playSfx("coin");
            stepIdx++;
            // 漸慢節奏：前期快轉 55ms → 後段急煞 460ms 拉滿期待感！
            const rem = seq.length - stepIdx;
            const delay = rem > 14 ? 58 : (rem > 8 ? 95 : (rem > 4 ? 160 : (rem > 1 ? 280 : 480)));
            prankTimerId = setTimeout(tickNext, delay);
          } else {
            // 戲劇停頓 0.55 秒後大翻車揭曉！
            prankTimerId = setTimeout(() => {
              prankRolling = false;
              prankTimerId = null;
              if (!document.body.contains(stageEl)) return;
              br.playSfx("panic");
              stageEl.innerHTML = renderPrankResult();
              stageEl.classList.remove("pgTickPop");
              stageEl.classList.add("pgShakeReveal");
              syncPrankGiftUI();
              br.updateTitleScreenUI();
              br.showToast(`🤡 恭喜獲得限定稱號【${EVENT_GIFT_CFG.prefix}】！已套用在名字前面！`, "cardDrop", true);
              btnRoll.disabled = false;
              btnRoll.textContent = "😤 氣死我了（收下稱號）";
              btnRoll.onclick = () => br.closeModal();
            }, 560);
          }
        };
        tickNext();
      };
    });
  }

  function B() { return window.TD_BRIDGE || null; }

  // 📜 12 步主公征途（總計 🍖665 鮮肉・🔩64 玄鐵・🧩22 殘片：僅佔單將滿等 4%，導引流暢絕不膨脹！）

  // =========================================================
  // 😭🛵 v10.6.10 同關卡 3 連敗【柴犬外送・廢物救星盲盒】
  //   1) 鄙視眼神柴犬外送員主持，逐條點選認罪真實戰敗廢物數據
  //   2) 柴犬外送員送上紅金盲盒＋「魔關羽 vs 呂布」終極釣魚二選一
  //   3) 無情羞辱「想得美！」並發送 1 件依進程決定品質、且【保證不與倉庫重複】的新裝備！
  // =========================================================
  const SHAME_TIER_WEIGHTS = [
    { minCleared: 4, label: "終局傳說池", weights: { epic: 20, legend: 80 } },
    { minCleared: 3, label: "菁英進階池", weights: { epic: 55, legend: 45 } },
    { minCleared: 2, label: "中期史詩池", weights: { rare: 15, epic: 70, legend: 15 } },
    { minCleared: 1, label: "雙路開荒池", weights: { rare: 55, epic: 45 } },
    { minCleared: 0, label: "新手救急池", weights: { common: 20, rare: 80 } }
  ];

  // 😭💛 v10.6.10 戰敗盲盒 40% 爆笑空包池（先毒舌虧一下、再補滿高濃度情緒價值，絕不讓朋友心碎！）
  const SHAME_EMPTY_CHANCE = 0.40;
  const SHAME_EMPTY_PACKS = [
    {
      badge: "🧻 40% 限定空包彈",
      title: "😭 輸不起愛哭哭",
      roast: "想得美！神將沒有、裝備也剛好被隔壁黃巾鼠偷叼走了，盒子裡只剩一包【輸不起愛哭哭】衛生紙給你擦眼淚！",
      comfort: "不過講正經的啦主公，你剛剛的排兵布陣已經很有大將之風了，純粹是這關妖獸太不講武德！擦乾眼淚再戰一把，下一盒肯定出大貨，本柴犬永遠挺你！🐾💛"
    },
    {
      badge: "💨 40% 空氣神兵認證",
      title: "🧻 頂級舒潔・擦淚空盒",
      roast: "登愣——打開只有一股香噴噴的台灣空氣！神將飛了、神兵也放假去烤肉了，外送員只能先頒給你一張【空包彈尊榮體驗券】。",
      comfort: "別氣餒啦！能扛到剛剛那裡其實已經海放一半路人主公了，你只是把歐氣暫時借給別人一下而已～深呼吸一口，等等把對面那群妖獸按在地上摩擦！🔥"
    },
    {
      badge: "🍼 40% 巨嬰特供空包",
      title: "🍼 巨嬰主公・奶嘴安慰包",
      roast: "哎呀手氣微黑抽到 40% 空包啦！魔關羽跟呂布都在忙著啃大骨頭沒空理你，今天先塞一顆奶嘴給你止哭～",
      comfort: "沒關係沒關係，這場打輸絕不是你的錯，絕對是手機螢幕太滑、對面怪太卑鄙！你超棒的，這點小挫折連替你提鞋都不配，馬上就能逆轉勝！✨"
    },
    {
      badge: "🏆 40% 精神勝利大獎",
      title: "👏 氣勢滿分・空氣神兵 ×1",
      roast: "恭喜抽中稀有的空氣神兵一把（攻擊力 +0、尊嚴 -10）！裝備這次沒搭上外送車，先領張精神勝利獎狀頂著。",
      comfort: "但說良心話，剛那場你的指揮節奏超帥，連我這隻柴犬在場邊都看到差點拍掌！就差臨門一腳而已，去練武堂吃口肉再殺回去，這關馬上就是你的囊中物！💪"
    },
    {
      badge: "🫂 40% 暖心空包特派",
      title: "🫂 柴犬愛的抱抱・尊榮空包",
      roast: "想得美！呂布跟神兵都翹班去吃和牛了，這個盒子裡只有本柴犬滿滿的嘲笑……跟一個超用力的抱抱！",
      comfort: "主公辛苦了啦！關卡本來就是拿來挑戰的，每多打一場你對兵種剋制的理解就越神，我看好你下一場直接無傷通關秀給全排行榜看！🌟"
    },
    {
      badge: "🍀 40% 歐氣蓄力空包",
      title: "🍀 墊刀成功・下次必出大貨",
      roast: "叮咚！本盒內容物：0 件裝備、100% 嘲諷！外送員剛在路上顛了一下，不小心把你的武器顛進水溝了（才怪）。",
      comfort: "別難過～這叫「先幫未來的傳說神兵墊刀」！把衰運都在這盒用光了，等等一進去手氣直接起飛，本外送員先幫你預約下一場的凱旋慶功宴！🎉"
    }
  ];

  // 🎁 v10.6.10 戰敗盲盒全裝備隨機抽（允許重複！依進程品質分階抽取，抽到後由玩家決定留著升星或當場拆掉換材料！）
  function pickShameEquip(lord, clearedStagesCount) {
    const br = B();
    const eqMap = (br && br.EQUIPMENTS) || (window.TD_DATA && window.TD_DATA.EQUIPMENTS) || {};
    const lubuUnl = !!(br && br.sim && br.sim.isGuestLubuUnlocked && br.sim.isGuestLubuUnlocked());
    const demonUnl = !!(br && br.sim && br.sim.isGuestDemonGuanyuUnlocked && br.sim.isGuestDemonGuanyuUnlocked());

    const eligible = Object.values(eqMap).filter(eq => {
      if (!eq || !eq.id) return false;
      if (eq.id === "eq_w_halberd" && !lubuUnl) return false;
      if (eq.id === "eq_w_demonguandao" && !demonUnl) return false;
      return true;
    });
    if (!eligible.length) return { eq: null, tierLabel: "全裝備隨機池" };

    const tierCfg = SHAME_TIER_WEIGHTS.find(t => (clearedStagesCount || 0) >= t.minCleared) || SHAME_TIER_WEIGHTS[SHAME_TIER_WEIGHTS.length - 1];
    const byRar = { common: [], rare: [], epic: [], legend: [] };
    for (const eq of eligible) {
      if (byRar[eq.rarity]) byRar[eq.rarity].push(eq);
    }

    const availEntries = Object.entries(tierCfg.weights).filter(([r, w]) => w > 0 && byRar[r] && byRar[r].length > 0);
    if (availEntries.length > 0) {
      const totW = availEntries.reduce((s, [, w]) => s + w, 0);
      let roll = Math.random() * totW;
      let pickedRar = availEntries[0][0];
      for (const [r, w] of availEntries) {
        roll -= w;
        if (roll <= 0) { pickedRar = r; break; }
      }
      const list = byRar[pickedRar];
      return { eq: list[Math.floor(Math.random() * list.length)], tierLabel: tierCfg.label };
    }
    return { eq: eligible[Math.floor(Math.random() * eligible.length)], tierLabel: tierCfg.label };
  }
  const pickUnownedShameEquip = pickShameEquip;

  function openShameRescueModal(ctx) {
    const br = B();
    if (!br || !ctx) return;
    const lord = br.getActiveLord();
    if (!lord) return;
    br.ensureLordEquipData(lord);

    const fails = Math.max(1, Number(ctx.fails) || 1);
    const isStreak = fails >= 2;
    const stageName = ctx.stageLabel || "這一關";
    const progTxt = ctx.progressTxt || "開局沒多久";
    const leakTxt = ctx.leakTxt || "防線全面崩盤";
    const hoardedVal = Math.floor(Number(ctx.hoardedGold) || 0);
    const hoardedUnit = ctx.isModeB ? "戰魂／軍餉" : "銅錢";
    const maxLv = Math.max(1, Number(ctx.maxHeroLv) || 1);
    const weakHero = ctx.lowestHeroName || "自家後排";
    const weakDmg = Math.round(Number(ctx.lowestHeroDmg) || 0);
    const smugImgHtml = `<img class="shibaDeliveryImg" src="assets/props/event_delivery_smug.png?img=1066" alt="鄙視柴犬外送員" onerror="this.onerror=null;this.src='assets/props/event_delivery.png?img=980'">`;
    const boxImgHtml = `<img class="shameBoxMini" src="assets/items/ico_mystery_box.png?img=1066" alt="廢物救星盲盒" onerror="this.style.display='none'">`;

    const line1 = isStreak
      ? `我雙手承認：我已經在【${stageName}】連續跪了整整 ${fails} 次，這局只撐到【${progTxt}】就慘遭【${leakTxt}】。`
      : `我雙手承認：剛在【${stageName}】出師不利，這把只撐到【${progTxt}】就慘遭【${leakTxt}】。`;

    const line2 = hoardedVal >= 120
      ? `我含淚承認：戰死當下口袋還緊握著【${hoardedUnit} ${hoardedVal}】捨不得花，是打算帶去陰間買頂級罐罐嗎？`
      : `我含淚承認：把家當全砸下去還是被打成狗糧，連對面黃巾鼠兵都轉頭用同情的眼神看我。`;

    const line3 = weakDmg <= 50
      ? `我羞愧承認：全隊最高才升到 Lv.${maxLv}，而且【${weakHero}】整場只打了 ${weakDmg} 傷害，根本站在場上吹冷氣逛夜市！`
      : `我羞愧承認：全隊最高才升到 Lv.${maxLv}，全隊墊底的【${weakHero}】只貢獻了 ${weakDmg.toLocaleString()} 傷害，明顯是我指揮還要再練練。`;

    const shameItems = [
      line1,
      line2,
      line3,
      `我當眾發誓：領完柴犬外送【廢物救星盲盒】後（就算抽到空包也不哭哭），會好好看職業分工跟升等再殺回去！`
    ];

    const renderStep1 = () => {
      const stampTxt = isStreak ? `🚨 連跪 ${fails} 次・柴犬外送急救` : "🚨 戰敗即送・柴犬外送關懷";
      const headTitle = isStreak ? `主公，你已經連輸 ${fails} 次了欸…` : "主公，這把不小心翻車啦？";
      const headSub = isStreak
        ? `同一關【<b>${stageName}</b>】連跪 ${fails} 把，柴犬外送員又拎著<b>【廢物救星盲盒】</b>來了（60% 出裝備可留可拆／40% 爆笑空包），先逐條點選認罪：`
        : `在【<b>${stageName}</b>】戰敗沒關係！柴犬外送員火速送來<b>【廢物救星盲盒】</b>（60% 出進程裝備可留可拆／40% 抽中安慰空包），開盒前請先逐條認罪：`;

      const html = `
        <div class="shameWrap">
          <div class="shameHeadBox">
            <div class="shameHeadFlex">
              ${smugImgHtml}
              <div class="shameHeadCopy">
                <div class="shameStamp">${stampTxt}</div>
                <div class="shameRoastTitle">${headTitle}</div>
                <p class="shameRoastSub">${headSub}</p>
              </div>
            </div>
          </div>
          <div class="shameCheckList">
            ${shameItems.map((txt, idx) => `
              <button type="button" class="shameChkRow" data-shame-idx="${idx}">
                <span class="shameBox">☐</span>
                <span class="shameTxt">${txt}</span>
                <span class="shameTag">點我認罪</span>
              </button>
            `).join("")}
          </div>
          <button type="button" id="btnCallShibaRescue" class="primaryBtn shameCallBtn" disabled>
            🔒 請先勾選以上全部 4 條戰敗證據 (0/4)
          </button>
        </div>
      `;

      br.openModalCustom("😭 戰敗反省・柴犬盲盒領取單", html, (modalBody) => {
        const checked = new Set();
        const btnCall = modalBody.querySelector("#btnCallShibaRescue");
        modalBody.querySelectorAll("[data-shame-idx]").forEach(row => {
          row.onclick = () => {
            const idx = Number(row.dataset.shameIdx);
            if (checked.has(idx)) return;
            checked.add(idx);
            br.playSfx("coin");
            row.classList.add("checked");
            const box = row.querySelector(".shameBox");
            const tag = row.querySelector(".shameTag");
            if (box) box.textContent = "☑";
            if (tag) tag.textContent = "已認罪";
            if (btnCall) {
              if (checked.size >= shameItems.length) {
                btnCall.disabled = false;
                btnCall.classList.add("ready");
                btnCall.textContent = "🛵 呼叫柴犬外送員開【廢物救星盲盒】！";
              } else {
                btnCall.textContent = `🔒 請先勾選以上全部 4 條戰敗證據 (${checked.size}/${shameItems.length})`;
              }
            }
          };
        });
        if (btnCall) {
          btnCall.onclick = () => {
            if (checked.size < shameItems.length) return;
            br.playSfx("ult");
            renderStep2Choice();
          };
        }
      });
    };

    const renderStep2Choice = () => {
      const html = `
        <div class="shameWrap">
          <div class="shibaHeroCard">
            ${smugImgHtml}
            <div class="shibaSpeech">
              <b>🛵 柴犬外送員（鄙視斜眼）：</b>「汪！急件送到！看主公剛剛四條全部乖乖認罪跪得這麼標準，外送員破例送你一份${boxImgHtml}<b>【廢物救星終極盲盒】</b>——以下兩位頂級隱藏神將，免費任選一位試試手氣！」
            </div>
          </div>
          <div class="shameBaitGrid">
            <button type="button" class="shameBaitCard demon" data-shame-bait="demon_guanyu">
              <img src="assets/heroes/neutral/demon_guanyu.png?img=500" alt="魔關羽" onerror="this.style.display='none'">
              <span class="baitBadge">🩸 隱藏魔聖</span>
              <b>免費領取【魔關羽】</b>
              <em>血煞收割・一刀清屏</em>
            </button>
            <button type="button" class="shameBaitCard lubu" data-shame-bait="lubu">
              <img src="assets/heroes/neutral/lubu.png?img=500" alt="呂布" onerror="this.style.display='none'">
              <span class="baitBadge">👹 傳奇鬼神</span>
              <b>免費領取【呂布】</b>
              <em>天下無雙・方天破軍</em>
            </button>
          </div>
          <div style="text-align:center;font-size:11px;font-weight:800;color:#7a4b10">✨ 每次戰敗必送盲盒・點擊卡片立即開盒！</div>
        </div>
      `;
      br.openModalCustom("🛵 柴犬外送・廢物救星盲盒！", html, (modalBody) => {
        modalBody.querySelectorAll("[data-shame-bait]").forEach(btn => {
          btn.onclick = () => renderStep3Reveal(btn.dataset.shameBait);
        });
      });
    };

    const renderStep3Reveal = (pickedBait) => {
      br.playSfx("panic");
      const isEmptyBox = Math.random() < SHAME_EMPTY_CHANCE;

      if (isEmptyBox) {
        const pack = SHAME_EMPTY_PACKS[Math.floor(Math.random() * SHAME_EMPTY_PACKS.length)];
        lord.meat = Math.floor((lord.meat || 0) + 5);
        br.persistLordsLocal();
        br.updateHud();
        br.updateTitleScreenUI();
        scheduleAutoCloudSave();
        br.showToast(`😭 抽到空包【${pack.title}】！柴犬拍拍請吃 🍖+5 鮮肉壓壓驚！`, "cardDrop", true);

        const html = `
          <div class="shameWrap">
            <div class="shameTwistCard pgShakeReveal">
              <div class="shameTwistTop">
                ${smugImgHtml}
                <div>
                  <div class="shameTwistStamp">🤡 想・得・美！！</div>
                  <div class="shameTwistQuote">「${pack.roast}」</div>
                </div>
              </div>
            </div>
            <div class="shameEmptyBox">
              <div class="shameEmptyBadge">${pack.badge}</div>
              <div class="shameEmptyTitle">${pack.title}</div>
              <div class="shameComfortCard">
                <div class="shameComfortLabel">💛 柴犬外送員・滿格情緒價值補給</div>
                <div class="shameComfortTxt">${pack.comfort}</div>
              </div>
              <div class="shameSnackPill">🍖 安慰小點心：+5 烤鮮肉（空包無裝備・先吃口肉壓壓驚）</div>
            </div>
            <button type="button" id="btnShameAccept" class="primaryBtn weaponBtn pgOpenBtn">
              🥹 好啦有被安慰到，擦乾眼淚再戰！
            </button>
          </div>
        `;
        br.openModalCustom("😭 盲盒開獎・空包安慰獎！", html, (modalBody) => {
          const bAcc = modalBody.querySelector("#btnShameAccept");
          if (bAcc) bAcc.onclick = () => br.closeModal();
        });
        return;
      }

      const pick = pickShameEquip(lord, ctx.clearedStagesCount || 0);
      let rewardHtml = "";
      let toastMsg = "";
      let grantRes = null;
      let salvagePreview = null;
      const biasMap = ["b1", "b2", "b3", "b4", "b5"];
      const diffBias = biasMap[Math.min(4, Math.max(0, ctx.clearedStagesCount || 0))];
      const streakWord = isStreak ? `連跪 ${fails} 次` : "剛翻車";

      const roastQuote = pickedBait === "lubu"
        ? `「想得美！！就你剛剛${streakWord}那個排兵布陣，送你呂布他明天就騎著赤兔馬連夜跳槽去對面當大王！神將自己去打試煉啦，先拿這件裝備回家惡補（重複不要就當場拆掉）！」`
        : `「想得美！！魔關羽剛偷看了一眼你的戰績差點氣到原地退魔，寧願回監獄也不想跟你出征！收起你的幻想，廢物救星只配領裝備，想留著升星還是拆材料自己選！」`;

      if (pick.eq && br.sim && br.sim.grantEquipItem) {
        grantRes = br.sim.grantEquipItem(pick.eq.id, { diffBias, skipRunLootLog: true });
        const eqDef = (grantRes && grantRes.def) || pick.eq;
        const imgUrl = (window.TD_DATA && window.TD_DATA.getEquipImgUrl) ? window.TD_DATA.getEquipImgUrl(eqDef) : "";
        const rarName = eqDef.rarity === "legend" ? "★ 傳說神兵 ★" : (eqDef.rarity === "epic" ? "◆ 史詩神兵 ◆" : (eqDef.rarity === "rare" ? "● 稀有裝備 ●" : "○ 實用裝備 ○"));
        const sr = (br.sim.getSalvageReward) ? br.sim.getSalvageReward(eqDef.rarity) : { shards: 0, iron: 2, meat: 6 };
        salvagePreview = sr;
        const srTxt = `${sr.shards > 0 ? `🧩+${sr.shards} ` : ""}🔩+${sr.iron} 🍖+${sr.meat}`;
        const statusTag = grantRes && grantRes.dismantled
          ? `滿★5自動拆解（${srTxt}）`
          : (grantRes && grantRes.isNew
            ? "NEW! 全新入庫"
            : `重複升星 ★${grantRes.prevStar || 1} → ★${grantRes.star || 2}`);
        const afxHtml = (grantRes && grantRes.affixes && br.sim.renderAffixChipsHtml)
          ? `<div class="shameAffixRow">${br.sim.renderAffixChipsHtml(grantRes.affixes, 2)}</div>`
          : "";
        const warmNote = grantRes && grantRes.dismantled
          ? "💛 倉庫這把已經滿 ★5 囉，外送員直接幫你拆成滿滿強化材料！"
          : (grantRes && !grantRes.isNew
            ? "💛 抽到重複裝囉～看你要留著升星變更猛，還是直接按右邊拆掉換強化材料！"
            : "💛 拍拍啦主公～你其實差一點點就贏了，換上這件新神兵（或拆成材料強化主力）回去輾壓對面！");
        rewardHtml = `
          <div class="shameEquipBox r-${eqDef.rarity}" id="shameEquipCard">
            <div class="shameEqBadge">${rarName} · ${statusTag}</div>
            <div class="shameEqArt">
              ${imgUrl ? `<img src="${imgUrl}" alt="${eqDef.name}" onerror="this.style.display='none'">` : `<span>${eqDef.icon || "🗡️"}</span>`}
            </div>
            <div class="shameEqName">${eqDef.icon || ""} ${eqDef.name}</div>
            ${afxHtml}
            <div class="shameEqDesc">${eqDef.desc || ""}</div>
            <div class="shameEqMeta" id="shameEqMetaTxt">📦 來源：${pick.tierLabel}（已先入庫，可隨時點下方拆解）</div>
            <div class="shameWarmNote">${warmNote}</div>
          </div>
        `;
        toastMsg = grantRes && grantRes.dismantled
          ? `🛵 柴犬盲盒開出滿★【${eqDef.name}】自動拆得 ${srTxt}！`
          : (grantRes && grantRes.isNew
            ? `🛵 柴犬盲盒開出新裝備【${eqDef.name}】！`
            : `🛵 柴犬盲盒開出重複【${eqDef.name}】（★${grantRes.star}，可當場拆解）！`);
      }

      br.updateHud();
      br.updateTitleScreenUI();
      scheduleAutoCloudSave();
      br.showToast(toastMsg, "cardDrop", true);

      const canSalvageNow = !!(grantRes && !grantRes.dismantled && br.sim && br.sim.salvageGrantedShameItem);
      const srBtnTxt = salvagePreview
        ? `${salvagePreview.shards > 0 ? `🧩${salvagePreview.shards}` : ""}🔩${salvagePreview.iron}🍖${salvagePreview.meat}`
        : "";
      const keepLabel = (grantRes && !grantRes.isNew && !grantRes.dismantled)
        ? `✅ 留著升 ★${grantRes.star}`
        : "✅ 收下這件裝備";

      const actionHtml = canSalvageNow
        ? `
          <div class="shameActRow2">
            <button type="button" id="btnShameAccept" class="primaryBtn weaponBtn pgOpenBtn">${keepLabel}</button>
            <button type="button" id="btnShameSalvage" class="primaryBtn shameSalvageBtn">🔨 拆掉換材料<br><small>${srBtnTxt}</small></button>
          </div>
        `
        : `
          <button type="button" id="btnShameAccept" class="primaryBtn weaponBtn pgOpenBtn">
            😭 謝謝外送員羞辱與鼓勵，收下材料去練功
          </button>
        `;

      const html = `
        <div class="shameWrap">
          <div class="shameTwistCard pgShakeReveal">
            <div class="shameTwistTop">
              ${smugImgHtml}
              <div>
                <div class="shameTwistStamp">🤡 想・得・美！！</div>
                <div class="shameTwistQuote">${roastQuote}</div>
              </div>
            </div>
          </div>
          ${rewardHtml}
          ${actionHtml}
        </div>
      `;
      br.openModalCustom("🤡 柴犬外送・想得美！", html, (modalBody) => {
        const bAcc = modalBody.querySelector("#btnShameAccept");
        const bSal = modalBody.querySelector("#btnShameSalvage");
        const finishAndCompare = () => {
          br.closeModal();
          if (br.sim && br.sim.openNextDupAffixCompareModal) {
            const stNow = br.getState && br.getState();
            if (stNow && Array.isArray(stNow.dupCompareQueue) && stNow.dupCompareQueue.length > 0) {
              setTimeout(() => br.sim.openNextDupAffixCompareModal(), 200);
            }
          }
        };
        if (bAcc) bAcc.onclick = finishAndCompare;
        if (bSal && canSalvageNow) {
          let doneSalvage = false;
          bSal.onclick = () => {
            if (doneSalvage) return;
            doneSalvage = true;
            const srDone = br.sim.salvageGrantedShameItem(grantRes);
            if (!srDone) return;
            br.playSfx("coin");
            scheduleAutoCloudSave();
            const gotTxt = `${srDone.shards > 0 ? `🧩+${srDone.shards} ` : ""}🔩+${srDone.iron} 🍖+${srDone.meat}`;
            br.showToast(`🔨 已拆解【${grantRes.def.name}】獲得 ${gotTxt}！`, "cardDrop", true);
            const metaEl = modalBody.querySelector("#shameEqMetaTxt");
            if (metaEl) metaEl.textContent = `🔨 已當場拆解！獲得 ${gotTxt}`;
            const cardEl = modalBody.querySelector("#shameEquipCard");
            if (cardEl) cardEl.classList.add("salvagedDone");
            bSal.disabled = true;
            bSal.innerHTML = `✅ 已拆解<br><small>${gotTxt}</small>`;
            if (bAcc) bAcc.textContent = "🔥 收工！回去練功再戰";
          };
        }
      });
    };

    renderStep1();
  }

  const JOURNEY_STEPS = [
    {
      id: "j_a1_clear", step: 1, icon: "🚩", title: "初試啼聲",
      desc: "通關模式 A【第一關・竹林寬道】",
      reward: { meat: 35, iron: 4, shards: 0 },
      cta: { label: "🗺️ 去選關", act: "stages_a" },
      check: (l) => ((l.stars && l.stars.bamboo_zig) || 0) >= 1
    },
    {
      id: "j_meta_lv3", step: 2, icon: "🍖", title: "練武強兵",
      desc: "於練武堂將任 1 位武將升至 Lv.3",
      reward: { meat: 25, iron: 4, shards: 0 },
      cta: { label: "🗡️ 去練武堂", act: "barracks" },
      check: (l) => Object.values(l.heroMetaLv || {}).some(v => Number(v) >= 3)
    },
    {
      id: "j_equip_3", step: 3, icon: "🛡️", title: "披甲上陣",
      desc: "替任 1 位武將穿滿 3 格神兵（武器・坐騎・兵法）",
      reward: { meat: 20, iron: 4, shards: 0 },
      cta: { label: "🗡️ 去配裝", act: "barracks" },
      check: (l) => Object.values(l.equip || {}).some(e => e && e.weapon && e.mount && e.book)
    },
    {
      id: "j_b_norm", step: 4, icon: "⚔️", title: "野戰初捷",
      desc: "通關模式 B「🟢 B1初戰（含以上）」討伐 1 次",
      reward: { meat: 40, iron: 5, shards: 1 },
      cta: { label: "🎯 去模式 B", act: "stages_b" },
      check: (l) => {
        const mc = l.modeBClears || {};
        return ((mc.b1 || 0) + (mc.b2 || 0) + (mc.b3 || 0) + (mc.b4 || 0) + (mc.b5 || 0) + (mc.normal || 0) + (mc.elite || 0) + (mc.asura || 0)) >= 1;
      }
    },
    {
      id: "j_dog_fun", step: 5, icon: "🐾", title: "犬國奇趣",
      desc: "獲得任 1 件「搞笑狗狗奇趣裝備」（飛盤／掃地機／尖叫雞等）",
      reward: { meat: 30, iron: 4, shards: 1 },
      cta: { label: "🎯 打黑熊刷寶", act: "stages_b" },
      check: (l) => Array.isArray(l.bag) && l.bag.some(it => DOG_FUN_IDS.includes(it.id))
    },
    {
      id: "j_fac_wei", step: 6, icon: "🔵", title: "三分天下",
      desc: "以【🔵 曹魏】或【🔴 東吳】通關模式 A 任 1 關卡",
      reward: { meat: 45, iron: 5, shards: 2 },
      cta: { label: "🗺️ 切換陣營", act: "close" },
      check: (l) => Array.isArray(l.clearedFactions) && (l.clearedFactions.includes("wei") || l.clearedFactions.includes("wu"))
    },
    {
      id: "j_a3_clear", step: 7, icon: "🍁", title: "秋楓破陣",
      desc: "通關模式 A【第三關・秋楓十字】（解鎖魔聖前置條件之一）",
      reward: { meat: 55, iron: 5, shards: 2 },
      cta: { label: "🗺️ 去推第 3 關", act: "stages_a" },
      check: (l) => ((l.stars && l.stars.maple_fort) || 0) >= 1
    },
    {
      id: "j_b_elite", step: 8, icon: "🟣", title: "菁英獵手",
      desc: "通關模式 B「🟣 B3菁英（含以上）」討伐 1 次",
      reward: { meat: 60, iron: 6, shards: 2 },
      cta: { label: "🎯 挑戰 B3 菁英", act: "stages_b" },
      check: (l) => {
        const mc = l.modeBClears || {};
        return ((mc.b3 || 0) + (mc.b4 || 0) + (mc.b5 || 0) + (mc.elite || 0) + (mc.asura || 0)) >= 1;
      }
    },
    {
      id: "j_gy_lv10", step: 9, icon: "🐉", title: "武聖初成",
      desc: "於練武堂將原版「關羽」升至 Lv.10（解封魔聖覺醒試煉！）",
      reward: { meat: 70, iron: 6, shards: 2 },
      cta: { label: "🗡️ 強化關羽", act: "barracks" },
      check: (l) => Number((l.heroMetaLv && l.heroMetaLv.guanyu) || 1) >= 10
    },
    {
      id: "j_demon_gy", step: 10, icon: "🩸", title: "血月臣服",
      desc: "於模式 B【🟣 B3菁英】以上斬殺試煉魔王，收服【魔煞貴賓・關羽】",
      reward: { meat: 85, iron: 7, shards: 3 },
      cta: { label: "🩸 挑戰魔聖", act: "stages_b" },
      check: (l) => !!l.demonGuanyuTrialCleared
    },
    {
      id: "j_a5_all", step: 11, icon: "⭐", title: "一統五關",
      desc: "模式 A 五大關卡全破且累積滿 12⭐",
      reward: { meat: 90, iron: 7, shards: 4 },
      cta: { label: "🗺️ 補星推關", act: "stages_a" },
      check: (l, br) => {
        const sts = (br && br.STAGES) || [];
        const stars = l.stars || {};
        const cleared = sts.filter(s => (stars[s.id] || 0) >= 1).length;
        const tot = sts.reduce((acc, s) => acc + (stars[s.id] || 0), 0);
        return cleared >= sts.length && tot >= 12;
      }
    },
    {
      id: "j_lubu", step: 12, icon: "👹", title: "天下無雙",
      desc: "於模式 B「🔴 B5修羅」正面斬殺鬼神，收服【呂布】",
      reward: { meat: 110, iron: 7, shards: 5 },
      cta: { label: "👹 終極試煉", act: "stages_b" },
      check: (l) => !!l.lubuTrialCleared
    }
  ];

  function getJourneyStats(lord) {
    const br = B();
    if (!lord || !br) return { done: 0, claimed: 0, claimable: 0, total: JOURNEY_STEPS.length, nextStep: JOURNEY_STEPS[0] };
    br.ensureLordEquipData(lord);
    const claimedSet = new Set(Array.isArray(lord.journeyClaimed) ? lord.journeyClaimed : []);
    let done = 0, claimed = 0, claimable = 0, nextStep = null;
    for (const st of JOURNEY_STEPS) {
      const ok = !!st.check(lord, br);
      const isCl = claimedSet.has(st.id);
      if (ok) done++;
      if (isCl) claimed++;
      if (ok && !isCl) claimable++;
      if (!isCl && !nextStep) nextStep = st;
    }
    return { done, claimed, claimable, total: JOURNEY_STEPS.length, nextStep };
  }

  function formatRewardText(r) {
    const parts = [];
    if (r.meat) parts.push(`🍖+${r.meat}`);
    if (r.iron) parts.push(`🔩+${r.iron}`);
    if (r.shards) parts.push(`🧩+${r.shards}`);
    return parts.join(" · ");
  }

  function claimStepReward(stepId, silent) {
    const br = B();
    if (!br) return false;
    const nm = br.getActiveLordName();
    const map = br.getLordsMap();
    if (!nm || !map[nm]) return false;
    const l = map[nm];
    br.ensureLordEquipData(l);
    const st = JOURNEY_STEPS.find(x => x.id === stepId);
    if (!st) return false;
    if (!Array.isArray(l.journeyClaimed)) l.journeyClaimed = [];
    if (l.journeyClaimed.includes(stepId)) return false;
    if (!st.check(l, br)) return false;

    l.journeyClaimed.push(stepId);
    if (st.reward.meat) l.meat = Math.floor((l.meat || 0) + st.reward.meat);
    if (st.reward.iron) l.iron = Math.floor((l.iron || 0) + st.reward.iron);
    if (st.reward.shards) l.shards = Math.floor((l.shards || 0) + st.reward.shards);
    l.updatedAt = Date.now();
    br.persistLordsLocal();
    br.updateHud();
    br.updateTitleScreenUI();
    if (!silent) {
      br.playSfx("meat");
      br.showToast(`📜 達成征途【${st.title}】！領取 ${formatRewardText(st.reward)}`, "cardDrop", true);
    }
    scheduleAutoCloudSave();
    return true;
  }

  function syncJourneyBadges() {
    const br = B();
    if (!br) return;
    const l = br.getActiveLord();
    const js = getJourneyStats(l);
    const badge = document.getElementById("titleJourneyBadge");
    if (badge) {
      if (js.claimable > 0) {
        badge.textContent = String(js.claimable);
        badge.classList.remove("hidden");
      } else {
        badge.classList.add("hidden");
      }
    }
  }

  function openJourneyModal() {
    const br = B();
    if (!br) return;
    const l = br.getActiveLord();
    const js = getJourneyStats(l);
    const claimedSet = new Set(Array.isArray(l.journeyClaimed) ? l.journeyClaimed : []);
    const pct = Math.round((js.claimed / js.total) * 100);

    const nextBannerHtml = js.nextStep ? `
      <div class="journeyNextCard">
        <div class="jNextMeta">
          <b>🧭 下一步目標：${js.nextStep.icon} ${js.nextStep.title}</b>
          <span>${js.nextStep.desc}（獎 ${formatRewardText(js.nextStep.reward)}）</span>
        </div>
        <button type="button" id="btnJourneyGoNext" class="jGoBtn">${js.nextStep.cta ? js.nextStep.cta.label : "前往"}</button>
      </div>
    ` : `<div class="journeyNextCard doneAll"><b>👑 恭喜主公！12 步犬國征途全數稱霸！</b><span>靜候 v10.6.10 三國混搭終局遠征開啟！</span></div>`;

    const bodyHtml = `
      <div class="journeyHeaderCard">
        <div class="jHeadTop">
          <span>📜 主公征途進度（${js.claimed} / ${js.total}）</span>
          <b>${pct}%</b>
        </div>
        <div class="jProgTrack"><div class="jProgFill" style="width:${pct}%"></div></div>
        <div class="jHeadSub">每項里程碑限領 1 次 · 獎勵經防膨脹精算，陪你從新手穩健養到修羅斬呂布！</div>
        ${js.claimable > 0 ? `<button type="button" id="btnClaimAllJourney" class="primaryBtn weaponBtn" style="margin-top:8px;min-height:40px">🎁 一鍵領取全部可領獎勵（${js.claimable} 項）</button>` : ""}
      </div>
      ${nextBannerHtml}
      <div class="journeyList">
        ${JOURNEY_STEPS.map(st => {
          const ok = !!st.check(l, br);
          const isCl = claimedSet.has(st.id);
          const cls = isCl ? "claimed" : (ok ? "ready" : "pending");
          return `
            <div class="journeyRow ${cls}">
              <div class="jStepNum">${isCl ? "✅" : st.step}</div>
              <div class="jRowMeta">
                <b>${st.icon} ${st.title}</b>
                <span class="jRowDesc">${st.desc}</span>
                <span class="jRowRew">獎勵：${formatRewardText(st.reward)}</span>
              </div>
              <div class="jRowAct">
                ${isCl
                  ? `<span class="jDoneTag">已領取</span>`
                  : (ok
                    ? `<button type="button" class="jClaimBtn" data-claim-j="${st.id}">領取</button>`
                    : `<span class="jLockTag">進行中</span>`)}
              </div>
            </div>
          `;
        }).join("")}
      </div>
    `;

    br.openModalCustom(`📜 主公征途（${js.claimed}/${js.total}）`, bodyHtml, (modalBody) => {
      const bAll = modalBody.querySelector("#btnClaimAllJourney");
      if (bAll) {
        bAll.onclick = () => {
          let cnt = 0;
          for (const st of JOURNEY_STEPS) {
            if (claimStepReward(st.id, true)) cnt++;
          }
          if (cnt > 0) {
            br.playSfx("meat");
            br.showToast(`🎁 一鍵領取 ${cnt} 項主公征途獎勵！`, "cardDrop", true);
            syncJourneyBadges();
            openJourneyModal();
          }
        };
      }
      const bGo = modalBody.querySelector("#btnJourneyGoNext");
      if (bGo && js.nextStep && js.nextStep.cta) {
        bGo.onclick = () => {
          const act = js.nextStep.cta.act;
          br.closeModal();
          if (act === "barracks") br.openBarracksModal();
          else if (act === "stages_a") { br.setGameMode("A"); br.openStageModal(); }
          else if (act === "stages_b") { br.setGameMode("B"); br.openStageModal(); }
        };
      }
      modalBody.querySelectorAll("[data-claim-j]").forEach(btn => {
        btn.onclick = () => {
          if (claimStepReward(btn.dataset.claimJ, false)) {
            syncJourneyBadges();
            openJourneyModal();
          }
        };
      });
    });
  }

  // =========================================================
  // ☁️ Google 雲端存檔中心（串接你的 Google 試算表 Apps Script ＋ PIN 鎖 ＋ 備援存檔碼）
  // =========================================================
  function buildCleanCloudPayload(lord) {
    const copy = {};
    const keepKeys = [
      "v", "name", "meat", "iron", "shards", "heroMetaLv", "stars", "bestEndless",
      "mode", "faction", "equip", "bag", "techs", "skillTree", "oldTechMigrated", "heroTrees", "heroTreeMigrated", "heroTreeSpMigrated", "clearedFactions", "unlockedEquips",
      "defeatedRivals", "seenRivalsA", "bountyTargetId", "modeBDiff", "pityB", "lubuTrialCleared",
      "demonGuanyuTrialCleared", "journeyClaimed", "modeBClears", "failStreaks", "failPityClaims", "skinPref",
      "previewMaxSkins", "autoCloudSync", "updatedAt"
    ];
    for (const k of keepKeys) {
      if (lord[k] !== undefined) copy[k] = lord[k];
    }
    copy.updatedAt = Date.now();
    return copy;
  }

  function encodeSaveCode(lordObj) {
    const clean = buildCleanCloudPayload(lordObj);
    const json = JSON.stringify(clean);
    const bytes = new TextEncoder().encode(json);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return "DG10:" + btoa(bin);
  }

  function decodeSaveCode(codeStr) {
    const raw = String(codeStr || "").trim();
    if (!raw.startsWith("DG10:")) throw new Error("格式不符（需以 DG10: 開頭）");
    const bin = atob(raw.slice(5));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const obj = JSON.parse(new TextDecoder().decode(bytes));
    if (!obj || typeof obj !== "object" || !obj.name) throw new Error("存檔內容損毀");
    return obj;
  }

  function sanitizePin(p) {
    return String(p || "").trim().replace(/\s+/g, "").slice(0, 12);
  }

  async function uploadLordToGoogleCloud(pinOverride, silent) {
    const br = B();
    if (!br || !br.CLOUD_LB_URL) return { ok: false, msg: "尚未設定雲端網址" };
    const nm = br.getActiveLordName();
    const map = br.getLordsMap();
    if (!nm || !map[nm]) return { ok: false, msg: "請先建立主公名號" };
    const l = map[nm];
    br.ensureLordEquipData(l);
    const pin = sanitizePin(pinOverride !== undefined ? pinOverride : l.syncPin);
    if (pin.length < 4) {
      if (!silent) br.showToast("🔐 請先設定 4～12 位雲端密碼（防止他人覆蓋存檔）", "", true);
      return { ok: false, msg: "密碼至少 4 碼" };
    }
    if (cloudBusy) return { ok: false, msg: "同步中，請稍候" };
    cloudBusy = true;
    l.syncPin = pin;
    l.updatedAt = Date.now();
    br.persistLordsLocal();

    const payload = buildCleanCloudPayload(l);
    const reqBody = JSON.stringify({
      action: "save_lord",
      lord: nm,
      pin: pin,
      appVer: br.APP_VERSION || "v10.6.10",
      updatedAt: payload.updatedAt,
      data: payload
    });

    try {
      let parsed = null;
      try {
        const res = await fetch(br.CLOUD_LB_URL, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: reqBody
        });
        if (res.ok) parsed = await res.json().catch(() => null);
      } catch (corsErr) {
        // 若瀏覽器因跨網域限制無法讀回 POST 回應，改用 no-cors 送出後再由 GET 驗證時間戳
        await fetch(br.CLOUD_LB_URL, {
          method: "POST",
          mode: "no-cors",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: reqBody
        });
      }
      cloudBusy = false;
      if (parsed && parsed.ok === false) {
        if (!silent) br.showToast(`❌ 雲端拒絕：${parsed.err || "密碼不符或腳本尚未更新"}`, "", true);
        return { ok: false, msg: parsed.err || "上傳失敗" };
      }
      l.lastCloudSyncAt = Date.now();
      lastAutoCloudTs = Date.now();
      br.persistLordsLocal();
      if (!silent) {
        br.playSfx("meat");
        br.showToast(`☁️ 已備份【${nm}】存檔至你的 Google 雲端！`, "cardDrop", true);
      }
      return { ok: true, msg: "已上傳至 Google 雲端" };
    } catch (e) {
      cloudBusy = false;
      if (!silent) br.showToast("⚠️ 網路連線異常，暫無法連線 Google 雲端", "", true);
      return { ok: false, msg: "連線失敗" };
    }
  }

  async function downloadLordFromGoogleCloud(targetName, pinInput) {
    const br = B();
    if (!br || !br.CLOUD_LB_URL) return { ok: false, msg: "尚未設定雲端網址" };
    const nm = String(targetName || "").trim().slice(0, 12);
    const pin = sanitizePin(pinInput);
    if (!nm || pin.length < 4) {
      br.showToast("請輸入主公名號與至少 4 碼雲端密碼！", "", true);
      return { ok: false, msg: "欄位不足" };
    }
    if (cloudBusy) return { ok: false, msg: "同步中" };
    cloudBusy = true;
    try {
      const url = `${br.CLOUD_LB_URL}?action=load_save&lord=${encodeURIComponent(nm)}&pin=${encodeURIComponent(pin)}&t=${Date.now()}`;
      const res = await fetch(url, { method: "GET", cache: "no-store" });
      cloudBusy = false;
      if (!res.ok) {
        br.showToast("⚠️ 雲端伺服器無回應，請確認 Apps Script 已部署 v10 版", "", true);
        return { ok: false, msg: "HTTP " + res.status };
      }
      const json = await res.json();
      if (!json || !json.ok || !json.data) {
        const errTxt = (json && json.err) ? json.err : "找不到此主公存檔（或 Apps Script 尚未貼上 v10 雲端存檔程式）";
        br.showToast(`❌ ${errTxt}`, "", true);
        return { ok: false, msg: errTxt };
      }
      const restored = json.data;
      restored.name = nm;
      restored.syncPin = pin;
      restored.lastCloudSyncAt = Date.now();
      br.applyRestoredLord(nm, restored);
      syncJourneyBadges();
      br.playSfx("meat");
      br.showToast(`📥 已從 Google 雲端成功還原【${nm}】全部進度！`, "cardDrop", true);
      return { ok: true, msg: "還原成功" };
    } catch (e) {
      cloudBusy = false;
      br.showToast("⚠️ 無法讀取雲端存檔（請確認網路或 Apps Script 部署權限）", "", true);
      return { ok: false, msg: "讀取失敗" };
    }
  }

  function scheduleAutoCloudSave() {
    const br = B();
    if (!br) return;
    const nm = br.getActiveLordName();
    const map = br.getLordsMap();
    const l = nm && map[nm];
    if (!l || !l.syncPin || l.syncPin.length < 4 || l.autoCloudSync === false) return;
    if (Date.now() - lastAutoCloudTs < 30000) return;
    lastAutoCloudTs = Date.now();
    uploadLordToGoogleCloud(l.syncPin, true);
  }

  function openCloudSaveModal() {
    const br = B();
    if (!br) return;
    const nm = br.getActiveLordName();
    const l = br.getActiveLord();
    br.ensureLordEquipData(l);
    const hasPin = !!(l.syncPin && l.syncPin.length >= 4);
    const autoOn = l.autoCloudSync !== false;
    const lastTxt = l.lastCloudSyncAt ? new Date(l.lastCloudSyncAt).toLocaleString() : "尚未上傳";

    const bodyHtml = `
      <div class="cloudSecCard">
        <div class="cloudSecTitle">☁️ Google 雲端即時同步（主公：${nm || "未建立"}）</div>
        <div class="cloudNote">直接存入你自己的 Google 試算表【Saves】分頁！設一組 4～12 位密碼，換手機或用電腦輸入「名號＋密碼」一鍵無縫接續。</div>
        <div class="cloudFormRow">
          <input id="inpCloudPin" class="nickInput" type="password" maxlength="12" placeholder="雲端密碼（4～12碼）" value="${l.syncPin || ""}">
          <button type="button" id="btnCloudUpload" class="primaryBtn" style="width:auto;margin-top:0;padding:0 14px;min-height:38px">☁️ 立即備份</button>
        </div>
        <div class="cloudMetaRow">
          <span>上次備份：<b>${lastTxt}</b></span>
          <label class="cloudToggle"><input id="chkAutoCloud" type="checkbox" ${autoOn ? "checked" : ""}> 過關自動備份</label>
        </div>
      </div>

      <div class="cloudSecCard restoreCard">
        <div class="cloudSecTitle">📥 換裝置從 Google 雲端還原</div>
        <div class="cloudFormGrid">
          <input id="inpLoadLord" class="nickInput" maxlength="12" placeholder="主公名號" value="${nm || ""}">
          <input id="inpLoadPin" class="nickInput" type="password" maxlength="12" placeholder="輸入雲端密碼" value="${hasPin ? l.syncPin : ""}">
        </div>
        <button type="button" id="btnCloudDownload" class="primaryBtn moveBtn" style="margin-top:7px;min-height:40px">📥 從 Google 雲端下載並還原</button>
      </div>

      <div class="cloudSecCard backupCard">
        <div class="cloudSecTitle">📋 離線備援存檔碼（免雲端也能跨裝置複製）</div>
        <textarea id="txtSaveCode" class="saveArea" placeholder="點「產生存檔碼」可複製帶走，或直接貼上 DG10:... 存檔碼按「匯入還原」"></textarea>
        <div class="btnRow2">
          <button type="button" id="btnGenSaveCode" class="primaryBtn secondary" style="margin-top:0">📤 產生並複製</button>
          <button type="button" id="btnImpSaveCode" class="primaryBtn weaponBtn" style="margin-top:0">📥 貼碼匯入</button>
        </div>
      </div>
    `;

    br.openModalCustom("☁️ Google 雲端存檔中心", bodyHtml, (modalBody) => {
      const inpPin = modalBody.querySelector("#inpCloudPin");
      const chkAuto = modalBody.querySelector("#chkAutoCloud");
      if (chkAuto) {
        chkAuto.onchange = () => {
          const curNm = br.getActiveLordName();
          const map = br.getLordsMap();
          if (curNm && map[curNm]) {
            map[curNm].autoCloudSync = chkAuto.checked;
            br.persistLordsLocal();
            br.showToast(chkAuto.checked ? "🔄 已開啟過關自動雲端備份" : "⏸ 已關閉自動雲端備份");
          }
        };
      }
      const bUp = modalBody.querySelector("#btnCloudUpload");
      if (bUp) {
        bUp.onclick = async () => {
          bUp.disabled = true; bUp.textContent = "⏳ 上傳中…";
          const r = await uploadLordToGoogleCloud(inpPin ? inpPin.value : "", false);
          bUp.disabled = false; bUp.textContent = "☁️ 立即備份";
          if (r.ok) openCloudSaveModal();
        };
      }
      const bDn = modalBody.querySelector("#btnCloudDownload");
      if (bDn) {
        bDn.onclick = async () => {
          const loadNm = (modalBody.querySelector("#inpLoadLord") || {}).value || "";
          const loadPin = (modalBody.querySelector("#inpLoadPin") || {}).value || "";
          if (!confirm(`確定要從 Google 雲端下載【${loadNm}】並覆蓋本機同名存檔嗎？`)) return;
          bDn.disabled = true; bDn.textContent = "⏳ 下載還原中…";
          const r = await downloadLordFromGoogleCloud(loadNm, loadPin);
          bDn.disabled = false; bDn.textContent = "📥 從 Google 雲端下載並還原";
          if (r.ok) br.closeModal();
        };
      }
      const txtCode = modalBody.querySelector("#txtSaveCode");
      const bGen = modalBody.querySelector("#btnGenSaveCode");
      if (bGen && txtCode) {
        bGen.onclick = () => {
          const code = encodeSaveCode(br.getActiveLord());
          txtCode.value = code;
          txtCode.select();
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(code).catch(() => {});
          }
          br.playSfx("coin");
          br.showToast("📋 已產生並複製存檔碼！貼到新裝置即可還原", "cardDrop", true);
        };
      }
      const bImp = modalBody.querySelector("#btnImpSaveCode");
      if (bImp && txtCode) {
        bImp.onclick = () => {
          try {
            const obj = decodeSaveCode(txtCode.value);
            if (!confirm(`確定要匯入主公【${obj.name}】（🍖${Math.floor(obj.meat || 0)}鮮肉）的存檔嗎？`)) return;
            br.applyRestoredLord(obj.name, obj);
            syncJourneyBadges();
            br.playSfx("meat");
            br.showToast(`✅ 已成功匯入【${obj.name}】完整存檔！`, "cardDrop", true);
            br.closeModal();
          } catch (err) {
            br.showToast(`❌ 存檔碼錯誤：${err.message}`, "", true);
          }
        };
      }
    });
  }

  function onProgressChanged(tryCloud) {
    syncJourneyBadges();
    if (tryCloud) scheduleAutoCloudSave();
  }

  function init() {
    const bJ = document.getElementById("btnTitleJourney");
    if (bJ) bJ.onclick = () => { const br = B(); if (br) br.unlockAudio(); openJourneyModal(); };
    const bJM = document.getElementById("btnJourneyMenu");
    if (bJM) bJM.onclick = () => { const br = B(); if (br) br.closePopovers(); openJourneyModal(); };
    const bC = document.getElementById("btnTitleCloud");
    if (bC) bC.onclick = () => { const br = B(); if (br) br.unlockAudio(); openCloudSaveModal(); };
    const bCM = document.getElementById("btnCloudMenu");
    if (bCM) bCM.onclick = () => { const br = B(); if (br) br.closePopovers(); openCloudSaveModal(); };
    const bPg = document.getElementById("btnTitlePrankGift");
    if (bPg) bPg.onclick = () => { const br = B(); if (br) br.unlockAudio(); openPrankGiftModal(); };
    syncJourneyBadges();
    syncPrankGiftUI();
  }

  let _inited = false;
  function safeInit() {
    if (_inited) return;
    _inited = true;
    init();
  }
  if (document.readyState !== "loading") setTimeout(safeInit, 0);
  else window.addEventListener("DOMContentLoaded", safeInit);

  return {
    EVENT_GIFT_CFG,
    hasActivePrankTitle,
    getTitlePrefix,
    getDisplayLordName,
    syncPrankGiftUI,
    openPrankGiftModal,
    SHAME_EMPTY_CHANCE,
    SHAME_EMPTY_PACKS,
    pickShameEquip,
    pickUnownedShameEquip,
    openShameRescueModal,
    JOURNEY_STEPS,
    getJourneyStats,
    syncJourneyBadges,
    openJourneyModal,
    openCloudSaveModal,
    uploadLordToGoogleCloud,
    downloadLordFromGoogleCloud,
    scheduleAutoCloudSave,
    onProgressChanged,
    init: safeInit
  };
})();
