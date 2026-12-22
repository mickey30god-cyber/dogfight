/* =========================================================
   犬國無雙 v10.6.10 — 獨立排行榜與雲端同步模組 leaderboard.js (window.TD_LB)
   ・從 game.js 拆出：本機／雲端排行同步、日期正規化防重複、全體清空偵測、排行彈窗渲染
   ========================================================= */
window.TD_LB = (function () {
  let _ctx = null;

  function C() { return _ctx; }

  let leaderboard = [];
  let cloudLbLoading = false;
  let lastCloudSyncTs = 0;

  function init(ctxObj) {
    _ctx = ctxObj;
    try {
      localStorage.removeItem("dogGuanyu_lb_v30");
      localStorage.removeItem("dogGuanyu_lb_v44");
      localStorage.removeItem("dogGuanyu_lb_v75");
      const rawLb = localStorage.getItem(_ctx.LB_KEY);
      if (rawLb) leaderboard = JSON.parse(rawLb);
      if (!Array.isArray(leaderboard)) leaderboard = [];
    } catch (e) { leaderboard = []; }
    leaderboard = dedupAndSortLb(leaderboard);
  }

  function getLbCutoffTs() {
    const c = C(); if (!c) return 0;
    try {
      return Math.max(
        Number(localStorage.getItem(c.WIPE_TS_KEY) || 0),
        Number(localStorage.getItem(c.LB_WIPE_TS_KEY) || 0)
      );
    } catch (e) { return 0; }
  }

  function extractEntryTs(r) {
    if (!r || typeof r !== "object") return 0;
    const direct = Number(r.ts || 0);
    if (direct > 1700000000000) return direct;
    const idStr = String(r.id || "");
    const m = idStr.match(/(\d{13})/);
    return m ? Number(m[1]) : 0;
  }

  function isValidSubmittedEntry(r) {
    const c = C(); if (!c) return false;
    if (!r || typeof r !== "object") return false;
    const nick = String(r.nick || "").trim();
    const score = Number(r.score);
    const wave = Number(r.wave);
    const stageName = String(r.stageName || "").trim();
    if (!nick || !stageName || !Number.isFinite(score) || score <= 0 || !Number.isFinite(wave) || wave <= 0) return false;
    const isCurrentSeason = (r.season === c.LB_SEASON_TAG)
      || String(r.id || "").startsWith("v96_")
      || stageName.includes(c.LB_SEASON_TAG);
    if (!isCurrentSeason) return false;
    const cutoff = getLbCutoffTs();
    if (cutoff > 0) {
      const ets = extractEntryTs(r);
      if (ets > 0) {
        if (ets < cutoff) return false;
      } else {
        const dStr = normalizeLbDateStr(r.date);
        const dt = dStr ? Date.parse(dStr + "T23:59:59Z") : 0;
        if (dt > 0 && dt < cutoff) return false;
      }
    }
    return true;
  }

  function normalizeLbDateStr(raw) {
    const s = String(raw || "").trim().replace(/^'/, "");
    const iso = s.match(/(\d{4}-\d{2}-\d{2})/);
    if (iso) return iso[1];
    if (s) {
      const dt = new Date(s);
      if (!isNaN(dt.getTime())) {
        const y = dt.getFullYear();
        const m = String(dt.getMonth() + 1).padStart(2, "0");
        const d = String(dt.getDate()).padStart(2, "0");
        return `${y}-${m}-${d}`;
      }
    }
    return s.slice(0, 10);
  }

  // 🏆 v10.6.10 每人每榜（關卡通關榜／無盡試煉榜）嚴格只留最高分 1 筆，杜絕同人洗版擠掉朋友！
  function dedupAndSortLb(list) {
    const c = C(); if (!c) return [];
    const byPlayerBoard = new Map();
    for (const r of list) {
      if (!isValidSubmittedEntry(r)) continue;
      const cleanNick = String(r.nick).trim().replace(/^輸不起的/, "").slice(0, 18) || "無名主公";
      const cleanScore = Math.round(Number(r.score));
      const cleanWave = Math.round(Number(r.wave));
      const cleanStage = String(r.stageName).trim();
      const cleanDate = normalizeLbDateStr(r.date);
      const entryId = String(r.id || "").trim();
      const isEndless = r.endless === true || r.endless === "true" || r.endless === "TRUE";
      const boardKey = `${cleanNick.toLowerCase()}|${isEndless ? "E" : "S"}`;
      const norm = {
        id: entryId || `${boardKey}|${cleanScore}|${cleanWave}`,
        nick: cleanNick,
        stageId: r.stageId || "",
        stageName: cleanStage,
        score: cleanScore,
        wave: cleanWave,
        endless: isEndless,
        heroes: Math.max(0, Number(r.heroes) || 0),
        grade: String(r.grade || "A"),
        date: cleanDate,
        ts: extractEntryTs(r),
        season: c.LB_SEASON_TAG
      };
      const prev = byPlayerBoard.get(boardKey);
      if (!prev) {
        byPlayerBoard.set(boardKey, norm);
      } else {
        const better = isEndless
          ? (norm.wave > prev.wave || (norm.wave === prev.wave && norm.score > prev.score))
          : (norm.score > prev.score || (norm.score === prev.score && norm.ts > prev.ts));
        if (better) byPlayerBoard.set(boardKey, norm);
      }
    }
    return Array.from(byPlayerBoard.values())
      .sort((a, b) => (b.score - a.score) || (b.wave - a.wave))
      .slice(0, 120);
  }

  function saveLeaderboard() {
    const c = C(); if (!c || c.isWipingAll()) return;
    try { localStorage.setItem(c.LB_KEY, JSON.stringify(dedupAndSortLb(leaderboard))); } catch (e) {}
  }

  async function syncCloudLeaderboard(forceRender, isInitialSync) {
    const c = C();
    if (!c || !c.CLOUD_LB_URL || c.isWipingAll()) return;
    lastCloudSyncTs = Date.now();
    cloudLbLoading = true;
    try {
      const res = await fetch(c.CLOUD_LB_URL + "?meta=1&t=" + Date.now(), { method: "GET", cache: "no-store" });
      if (res.ok) {
        const payload = await res.json();
        const rows = Array.isArray(payload) ? payload : (payload && Array.isArray(payload.rows) ? payload.rows : null);
        const remoteWipeTs = (!Array.isArray(payload) && payload && Number(payload.wipeTs)) ? Number(payload.wipeTs) : 0;
        const remoteLbWipeTs = (!Array.isArray(payload) && payload && Number(payload.lbWipeTs)) ? Number(payload.lbWipeTs) : 0;
        const localLbWipeTs = Number(localStorage.getItem(c.LB_WIPE_TS_KEY) || 0);
        if (remoteLbWipeTs > localLbWipeTs) {
          localStorage.setItem(c.LB_WIPE_TS_KEY, String(remoteLbWipeTs));
          leaderboard = [];
          localStorage.removeItem(c.LB_KEY);
        }
        const localWipeTs = Number(localStorage.getItem(c.WIPE_TS_KEY) || 0);
        const selfWipeTs = Number(localStorage.getItem(c.WIPE_SELF_KEY) || 0);

        if (remoteWipeTs > localWipeTs) {
          const isOwnRecentWipe = selfWipeTs > 0
            && remoteWipeTs >= selfWipeTs
            && (remoteWipeTs - selfWipeTs) <= 120000
            && Math.abs(Date.now() - selfWipeTs) <= 300000;

          if (isOwnRecentWipe) {
            localStorage.setItem(c.WIPE_TS_KEY, String(remoteWipeTs));
            localStorage.removeItem(c.WIPE_SELF_KEY);
          } else {
            const shouldWipe = isInitialSync ? c.bootHadLocalData : c.hasAnyLocalPlayerData();
            if (shouldWipe) {
              if (c.isWipingAll()) return;
              c.performRemoteWipeReload(remoteWipeTs);
              return;
            }
            localStorage.setItem(c.WIPE_TS_KEY, String(remoteWipeTs));
            localStorage.removeItem(c.WIPE_SELF_KEY);
          }
        } else if (selfWipeTs > 0 && (remoteWipeTs === localWipeTs || Math.abs(Date.now() - selfWipeTs) > 300000)) {
          localStorage.removeItem(c.WIPE_SELF_KEY);
        }

        if (rows) {
          leaderboard = dedupAndSortLb(rows.length ? [...leaderboard, ...rows] : []);
          saveLeaderboard();
        }
      }
    } catch (e) {}
    cloudLbLoading = false;
    if (forceRender && c.isLbModalOpen()) {
      openLeaderboardModal(true);
    }
  }

  function calcGrade(score, win, endlessWave) {
    if (endlessWave >= 20 || score >= 28000) return "S+";
    if (win && score >= 14000) return "S";
    if (win || score >= 8000) return "A";
    if (score >= 4000) return "B";
    return "C";
  }

  function submitLeaderboardEntry(nick, finalScore, win) {
    const c = C(); if (!c) return null;
    const st = c.getState();
    const cleanNick = (nick || c.getActiveLordName() || "").trim().slice(0, 18) || "無名主公";
    const waveReached = win && !st.endlessMode ? st.stage.waves.length : (st.waveIdx + 1);
    const facShort = (c.FACTIONS[st.faction] || c.FACTIONS.shu).shortName;
    const entry = {
      id: "v96_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      ts: Date.now(),
      season: c.LB_SEASON_TAG,
      nick: cleanNick,
      stageId: st.stageId,
      stageName: `[${facShort}·${st.gameMode === "B" ? "野戰" : "塔防"}]${st.stage.shortName}·${c.LB_SEASON_TAG}`,
      score: Math.max(1, Math.round(finalScore)),
      wave: Math.max(1, waveReached),
      endless: !!st.endlessMode,
      heroes: st.towers.filter(t => !t.isSoldier).length,
      grade: calcGrade(finalScore, win, st.endlessMode ? waveReached : 0),
      date: new Date().toISOString().slice(0, 10)
    };
    leaderboard = dedupAndSortLb([...leaderboard, entry]);
    saveLeaderboard();
    if (c.CLOUD_LB_URL) {
      // 📡 v10.6.10 POST＋GET 雙通道備援（同 id 後端自動去重，避免 LINE 內建瀏覽器漏送！）
      const qs = new URLSearchParams({
        action: "submit",
        id: entry.id,
        ts: String(entry.ts),
        season: entry.season,
        nick: entry.nick,
        stageId: entry.stageId,
        stageName: entry.stageName,
        score: String(entry.score),
        wave: String(entry.wave),
        endless: entry.endless ? "true" : "false",
        heroes: String(entry.heroes),
        grade: entry.grade,
        date: entry.date
      }).toString();
      Promise.allSettled([
        fetch(c.CLOUD_LB_URL, {
          method: "POST",
          mode: "no-cors",
          keepalive: true,
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(entry)
        }),
        fetch(`${c.CLOUD_LB_URL}?${qs}`, { method: "GET", mode: "no-cors", keepalive: true })
      ]).then(() => setTimeout(() => syncCloudLeaderboard(false), 1500)).catch(() => {});
    }
    return entry;
  }

  function openLeaderboardModal(skipFetch) {
    const c = C(); if (!c) return;
    const st = c.getState();
    if (c.CLOUD_LB_URL && !skipFetch) syncCloudLeaderboard(true);
    const isEndlessTab = st.lbTab === "endless";
    const list = leaderboard.filter(x => isEndlessTab ? x.endless : !x.endless).sort((a, b) => isEndlessTab ? ((b.wave - a.wave) || (b.score - a.score)) : (b.score - a.score)).slice(0, 50);
    const statusTxt = cloudLbLoading ? "⏳ 同步雲端戰績中…" : "每人取最高分 1 筆・前 50 名";
    const html = `
      <div class="dpsTabs">
        <button class="dpsTab ${!isEndlessTab ? "active" : ""}" data-lbt="stage">🗺️ 關卡通關榜</button>
        <button class="dpsTab ${isEndlessTab ? "active" : ""}" data-lbt="endless">♾️ 無盡試煉榜</button>
      </div>
      <div style="font-size:11px;color:#556051;font-weight:700;margin-bottom:7px;text-align:center">
        目前積分：🏆 ${Math.round(st.score).toLocaleString()}｜${statusTxt}
      </div>
      ${list.length === 0
        ? `<div style="text-align:center;padding:22px;font-size:12.5px;color:#666f60">尚無上榜紀錄，打完一局搶下第一名吧！</div>`
        : list.map((row, idx) => `
            <div class="lbRow ${idx === 0 ? "top1" : idx === 1 ? "top2" : idx === 2 ? "top3" : ""}">
              <div class="lbRank">${idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : (idx + 1)}</div>
              <div class="lbInfo">
                <b>${row.nick} <span class="mPill jade" style="font-size:10px">${row.grade}</span></b>
                <span>${row.stageName} · 第${row.wave}波 · ${row.heroes}將 · ${row.date}</span>
              </div>
              <div class="lbScore">${row.score.toLocaleString()}</div>
            </div>
          `).join("")}
    `;
    c.openModalCustom("🏆 全球排行榜（犬國無雙）", html, (modalBody) => {
      modalBody.querySelectorAll("[data-lbt]").forEach(btn => {
        btn.onclick = () => { st.lbTab = btn.dataset.lbt; openLeaderboardModal(true); };
      });
    });
  }

  function clearLocal() {
    leaderboard = [];
  }

  return {
    init,
    calcGrade,
    submitLeaderboardEntry,
    syncCloudLeaderboard,
    openLeaderboardModal,
    clearLocal,
    dedupAndSortLb,
    getLastCloudSyncTs: () => lastCloudSyncTs
  };
})();
