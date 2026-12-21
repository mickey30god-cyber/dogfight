/* =========================================================
   犬關羽：墨影塔防 v10.5.6 — 犬國無雙：22把一人一命專武 × B模式保底打寶與隨機副詞條洗鍊 × 雙分頁換裝頁與紅綠強弱即時對比
   三大陣營 21 位犬武將 × 8 位宿敵踢館名將 × 13 種三國妖獸 × 3營5階犬兵
   ========================================================= */
window.TD_DATA = (function () {
  const MAP_W = 800;
  const MAP_H = 1440;

  const ECON = {
    startGold: 225,
    startHp: 20,
    campMaxHp: 1200,
    maxSoldiersB: 24,
    soldierRespawnTime: 5.0,
    heroRespawnTime: 7.5, // 被宿敵武將擊倒後的負傷休戰時間（君主治療可大幅縮短至 ~3 秒！）
    maxLevel: 5,
    heroLvCosts: [0, 90, 155, 240, 350],
    rallyOrderCd: 14,
    maxMetaLv: 30,
    dupHeroCostStep: 0.65,
    baseInterestRate: 0.05,
    baseInterestCap: 14,
    streakCapStep: 2,
    maxInterestCap: 24,
    leakInterestRate: 0.03,
    leakInterestCap: 15,
    perfectBonusBase: 10,
    earlyMaxBonus: 32,
    drumCooldown: 22,
    drumDuration: 6.0,
    feastMeatCost: 20,
    feastDuration: 10.0,
    adjDist: 195,
    moveCostBattle: 15,
    autoWaveDelay: 1.8,
    maxCombatHeroesB: 6,
    baseSoldierPairsB: 6,
    heroUnlockMight: [0, 0, 0, 0, 0, 0],
    heroSoulLvCostsB: [0, 30, 48, 70, 96],
    modeBUnlockSec: { soldier_shield: 0, soldier_spear: 0, soldier_archer: 0 },
    tigerMax: 3.0,
    tigerStart: 1.0,
    tigerRegenSec: 14.0,
    tacticAntiSpamCd: 8.0,
    shieldWallDur: 6.5,
    spearBreakDur: 5.5,
    sniperVolleyDur: 4.8,
    musouWindupSec: 2.8,
    initModeASlots: 3,
    maxModeASlots: 7,
    modeASlotCosts: [0, 0, 0, 90, 135, 185, 240],
    padUnlockCosts: [90, 135, 185, 240],
    waveStartGold: [0, 18, 22, 26, 30, 34, 38, 42, 46, 50, 54, 58, 62, 66, 70, 74, 78, 84, 92, 105],
    fireOilCost: 65,
    fireOilCd: 14,
    orderChargeCd: 14,
    orderVolleyCd: 15,
    orderGuardCd: 3
  };


  // =========================================================
  // 🎖️ v7.5 局內實戰「5 階三國軍階」（最後一階才出最強 5 階金甲親衛！）
  // 12 波總戰功池 ~1,577，數學模擬精校門檻：[0, 60, 165, 310, 490]
  // =========================================================
  const MERIT_RANKS = [
    { rank: 1, name: "什長",       short: "什", merit: 0,   guards: 0, guardTier: 1, dmgMul: 1.00, critAdd: 0.00, rangeAdd: 0.00, spdAdd: 0.00, penAdd: 0.00, ultMul: 1.00, desc: "單槍匹馬（請花銅錢升級技能樹變強）" },
    { rank: 2, name: "校尉",       short: "校", merit: 75,  guards: 1, guardTier: 1, dmgMul: 1.02, critAdd: 0.02, rangeAdd: 0.03, spdAdd: 0.00, penAdd: 0.00, ultMul: 1.05, desc: "解鎖 1 名親衛兵・微幅增距" },
    { rank: 3, name: "偏將軍",     short: "偏", merit: 195, guards: 2, guardTier: 1, dmgMul: 1.05, critAdd: 0.04, rangeAdd: 0.05, spdAdd: 0.02, penAdd: 0.00, ultMul: 1.12, desc: "解鎖 2 名親衛兵・無雙+12%" },
    { rank: 4, name: "鎮國大將軍", short: "鎮", merit: 360, guards: 2, guardTier: 3, dmgMul: 1.08, critAdd: 0.06, rangeAdd: 0.06, spdAdd: 0.04, penAdd: 0.05, ultMul: 1.20, desc: "親衛晉升 3 階鐵甲・無雙+20%" },
    { rank: 5, name: "武聖封頂",   short: "聖", merit: 560, guards: 2, guardTier: 5, dmgMul: 1.12, critAdd: 0.08, rangeAdd: 0.08, spdAdd: 0.06, penAdd: 0.08, ultMul: 1.30, desc: "親衛晉升 5 階金甲＋金輪・免驚慌" }
  ];

  // 🔓 模式 A 通關後解鎖進「模式 B 刷寶池」的對應裝備
  const STAGE_UNLOCK_EQUIPS = {
    1: ["eq_w_shred", "eq_w_blood", "eq_w_bow_std", "eq_w_fan_std", "eq_m_warhorse", "eq_b_jinfan", "eq_b_iron"],
    2: ["eq_w_zhaoyun", "eq_w_zhangliao", "eq_w_ganning", "eq_w_ssx", "eq_m_ironhorse", "eq_m_zhuafeng", "eq_b_mengde"],
    3: ["eq_w_serpent", "eq_w_pierce", "eq_w_xuchu", "eq_w_xiahoudun", "eq_w_frost", "eq_w_lumeng", "eq_w_taishici", "eq_w_jade", "eq_m_dilu", "eq_b_firebook", "eq_b_taiping"],
    4: ["eq_w_dragonwave", "eq_w_machao", "eq_w_feather", "eq_w_dianwei", "eq_w_simayi", "eq_w_luxun", "eq_m_jueying", "eq_b_bagua"],
    5: ["eq_w_liubei", "eq_w_caocao", "eq_w_sunquan", "eq_w_firefan", "eq_w_halberd", "eq_m_chitu", "eq_b_sunzi", "eq_b_shadow"]
  };

  function getMeritRank(meritVal) {
    const m = Math.max(0, Number(meritVal) || 0);
    let cur = MERIT_RANKS[0];
    for (const r of MERIT_RANKS) if (m >= r.merit) cur = r;
    return cur;
  }

  // 📖 名詞解釋（極簡扼要）
  const GLOSSARY_TERMS = [
    ["⭐ 星數", "模式 A 依通關剩餘氣血評星：⭐⭐⭐ ≥85%(17血) · ⭐⭐ ≥45%(9血) · ⭐ 通關存活；累積 12⭐ 為呂布試煉條件之一。"],
    ["♾️ 無盡", "模式 A 打通第 20 波後續戰的無盡最高波數紀錄。"],
    ["⚔️ 軍階", "擊殺／助攻／光環累積戰功免費晉升（什長→武聖），解鎖親衛兵（最高 5 階金甲）與無雙增幅。"],
    ["💰 等級與無雙", "局內花 💰 升 Lv.1→Lv.5 並點選 7 大純化二選一技能樹；模式 A 升滿 Lv.5 正式解鎖無雙與合體無雙！"],
    ["🛡️ 親衛兵", "軍階 2 階起跟隨主將的小兵（主公上場即自帶 1 名御前重盾），戰功歸主將並協助卡怪／對空。"],
    ["👑 君主光環", "模式 A 君主不補血，專職全軍光環、經濟與安撫驚慌親衛；模式 B 保留回血護盾與場邊搞笑督戰。"],
    ["✨ 名將共鳴", "裝備只要職業相符即可無條件穿戴（已移除負重懲罰）；若武將三維（武/智/統）達標，隨機副詞條額外享 +25% 共鳴加成！"],
    ["🧩 殘片 / 🔩 玄鐵", "殘片可保底自選神兵（史詩 30 片／傳說本命 50 片）；玄鐵（星數×12）精煉升星，或搭鮮肉洗鍊副詞條。"],
    ["🔒 解鎖池", "模式 A 通關解鎖新陣營與裝備池，模式 B 討伐獵場才會刷出對應持寶魔王與搞笑狗狗奇趣裝。"],
    ["📜 征途 / ☁️ 雲端", "主公征途提供 12 步防膨脹里程碑導引；雲端存檔可設 4～12 碼密碼將進度備份至 Google 試算表跨裝置還原。"]
  ];

  // 🕒 版本紀錄（方便對照回退）
  const CHANGELOG = [
    { ver: "v10.5.6", items: [
      "❄️ 精修第四章「寒松冰匯」雙路冰道曲線：微調血量倍率（1.04→0.94）、柔化冰面加速（1.22x→1.15x）與寒霜緩速抗性（0.75→0.86），讓蜀魏吳三國皆能以對應進度順暢通關！",
      "🔥 模式 B 壓軸魔王「2 層以上真狂暴」：保留破 A1 正規隊 1 分鐘內速斬的爽快節奏，僅在拖戰進第 2 層狂暴（96 秒以上）時大幅強化魔王攻速與重擊，杜絕裸裝 Lv.1 小白硬磨過關！",
      "🤖 優化東吳自動測試佈陣（甘寧／呂蒙站前排、太史慈長弓回歸後排 7 號位）並小幅收斂東吳模式 A「錦帆神射」攻速（+25%→+16%，模式 B 不動），達成 33/33 全綠鎖定！"
    ]},
    { ver: "v10.5.5", items: [
      "🌳 徹底拆分「🗡️ 練武＆神兵」與「🌳 犬國天賦」兩大獨立入口（不再打開同一視窗或互相覆蓋！）：練武堂頂部凍結分頁精簡為乾淨 4 格（蜀／魏／吳／神兵）；「🌳 犬國天賦」升級為專屬獨立視窗，內建「陣營快篩頁籤＋未分配點數紅點＋從練武堂跳入可一鍵返回」，首頁天賦鈕也會即時亮出全軍待配點數！",
      "⚖️ 修復模式 B 東吳修羅第 3 階段前排過脆暴斃問題（補齊甘寧／呂蒙／太史慈／周瑜模式 B 坦度對齊蜀魏，不影響模式 A），並修正 X 字雙路圖後排自動測試站位（優先進駐十字中軸 7 號位）！"
    ]},
    { ver: "v10.5.4", items: [
      "🎁 全服驚喜盲盒【限量・傳說神兵盲盒】限時發放！首頁可直接拆盒，內含全部 26 件傳說神兵轉輪輪播演出，最終將解鎖限定前綴稱號【輸不起的】自動套用在主公名號與排行榜前面（原名 100% 獨立保留，未來更新可一鍵移除秒恢復原名！）",
      "⚖️ 依 v10.5.3 33項回歸報表微調最後 4 格：曹魏補強典韋(68)／張遼(62)／司馬懿(58)，並微調寒松冰匯(1.04)與赤壁十字(1.12)，衝刺全三國×雙模式 33/33 全綠通關！"
    ]},
    { ver: "v10.5.3", items: [
      "👑 修復模式 B 曹魏／東吳主公遲遲不進場的重大不公：原本只有劉備有 88 秒保底進場，曹操(65殺)與孫權(32火/520金)缺保底導致魏吳在第 3～4 階段直接無主公團滅；現三國主公統一享有 88 秒保底督戰！",
      "⚖️ 模式 B 普通難度平滑修正：將原本偏高的普通敵攻（1.60x 幾乎追平菁英 1.72x）調順回 1.32x（血 1.40x），並柔化普通持寶魔王血量暴衝（1.25x→1.12x），杜絕純靠抽到持寶與否的運氣翻車！",
      "🗺️ 模式 A 第 2～5 章雙路倍率與三國最後微調（第一章竹林寬道 100% 不動）：微調短雙路與冰道血量（1.04/0.88/1.12/1.18）、小幅收斂東吳模式 A 連環引爆避免 20/20 碾壓，補齊諸葛／許褚／典韋／關羽實戰手感，衝刺 33/33 全面綠燈！"
    ]},
    { ver: "v10.5.2", items: [
      "🦅 徹底修補蜀漢對空結構缺口（攻克 W14 飛蝠烏鴉海）：黃忠攻速 0.55→0.70 並獲得「對空雙矢」專精（瞄準飛怪時自動追加 1 支 75% 追空箭，地面打王維持單矢重狙）、諸葛亮補回 +65% 天雷對空剋制！",
      "⚖️ 曹魏赤壁十字平衡精修：放寬第五章「不屈淨化」冷卻（8s→10.5s）、赤壁倍率微調至 1.38、夏侯惇攻速與郭嘉基傷小幅上修，讓蜀魏吳三國×五章全面對齊！",
      "⚔️ 模式 B 自動回歸測試全面擴編至 33 項：新增 3 項 B 模式核心防線斷言（A見過才解鎖B單向鎖／壓軸魔王分層狂暴／B盾兵不擋王）＋ 補齊「蜀・魏・吳三國全跑普通／菁英／修羅」共 10 場實戰驗收，並修復測試 Bot 裝備職業錯配 Bug！"
    ]},
    { ver: "v10.5.1", items: [
      "☁️ 方案 B【GitHub Actions 雲端自動回歸測試 CI】正式上線！新增 .github/workflows/autotest.yml 與 tests/run_ci_test.mjs，每次上傳 GitHub 自動啟動無頭 Chromium 跑完全 24 項三國×五章實戰回歸，自動輸出報表摘要並抓 JS 報錯！",
      "⚖️ 依 v10.4.4 報表完成最後一哩三國拉齊：補強蜀漢基礎數值對齊魏吳（關羽 68/0.67、趙雲 50、馬超 94、張飛 56），平滑五章倍率（1.04/1.12/1.00/1.30/1.50），並微調模式 B 普通（1.38x/1.60x）防裸裝小白靠臉偷過！"
    ]},
    { ver: "v10.5", items: [
      "🔋 手機省電＆效能大優化：① 徹底拔除 art.js 裡極耗電的每幀濾鏡渲染（怪海團戰手機發熱與掉幀大幅下降）；② 新增智慧省電幀率總管（切背景／首頁／開彈窗／暫停時畫布自動休眠 0 FPS、備戰靜止自動降頻 20 FPS、3x 高解析手機智慧 DPR 封頂 1.75）；③ 音訊合成定時器未發聲時自動停機不空轉！",
      "🧩 大型架構模組化拆檔＋瘦身除重：從 game.js 乾淨拆出 core.js（事件匯流排／模式註冊表／合作指令封包／確定性亂數／省電總管）、audio.js（獨立音訊引擎）、leaderboard.js（獨立排行同步），並清除 12 支廢棄死函式與大量無用過期 CSS 樣式！",
      "🌐 預留未來擴充地基：透過 TD_CORE.bus / TD_CORE.modes / TD_CORE.net 預先打通新模式外掛與未來「線上合作塔防」指令同步接口，日後加新模式免動核心引擎！"
    ]},
    { ver: "v10.4.4", items: [
      "🧹 手機儲存空間自動大掃除（徹底防堵垃圾快取堆積）：① sw.js 改為僅快取程式外殼（~1.2MB），不再把數十 MB 的原始大圖重複塞進 Cache Storage；② art.js 開機自動掃除 IndexedDB 裡舊版殘留的 v780_ / v1002_ 孤兒圖片並設 180 張封頂；③ game.js 自動清除舊版廢棄 localStorage 鍵值，讓大家的手機永遠輕量不佔空間！"
    ]},
    { ver: "v10.4.3", items: [
      "🚀 徹底修復自動回歸測試報告出不來／畫面閃關卡死問題：① 沙盒測試中停用 startStage 自動關彈窗與背景畫面重繪（進度條全程即時可見不消失！）；② 沙盒徹底略過跳字／粒子／光束特效並改為分段非同步運算，全檢速度暴增 5 倍不卡手機；③ 修正跨場未清空 _simWin 旗標並新增「🛑 中止」安全鈕！"
    ]},
    { ver: "v10.4.2", items: [
      "⚖️ 精準收斂模式 A 第 11～20 波指數倍率（1.155→1.105，第 1～10 波含 W10 1.16x 完全不動！）：解決先前關掉銅錢印鈔機後 W14／W18／W20 怪血暴衝 4.22 倍、三國集體卡死後半段的問題，現在 W10→W20 成長曲線與玩家 7 將＋Lv.5 無雙火力精準咬合！",
      "⚔️ 模式 B 普通難度＆魔王狂暴分層校準：普通血攻微調至 1.32x/1.54x，魔王狂暴疊層改依難度分層（普通 48s／菁英 40s／修羅 35s），精準落在「裸裝 Lv.1 會翻車、破 A1 練完將就穩過」的黃金甜區！",
      "🤖 修正 autotest.js 模擬迴圈超時上限（18,000→32,000 步，不再誤切 W18 還有血的場次）並改進 Bot 擺位（主公站中排吃滿光環、遠程輸出站後排，準確反映後排實戰貢獻）！"
    ]},
    { ver: "v10.4.1", items: [
      "⚖️ 依 v10.4 回歸報表徹底拉齊蜀・魏・吳三國強度：收斂東吳「赤壁火海死後無限連鎖真傷炸」與陸遜無上限引爆（模式 A 改為上限 4 目標），同步小幅補強蜀漢（關羽／黃忠／諸葛亮與五虎齊鳴 8 秒）與曹魏（典韋／夏侯惇／司馬懿與魏武揮鞭增傷），並柔化第 4 章寒松冰面移速（1.40x→1.22x）與雙路章節血量曲線",
      "🔥 模式 B 新增壓軸魔王「狂暴加壓」機制：第 7 階段大魔王每存活 35 秒攻擊與範圍狂暴遞增，杜絕 Lv.1 裸裝小白靠無限拖時間磨過普通難度，破 A1 練將後的隊伍則能爽快速斬！",
      "📱 摺疊手機（Galaxy Z Fold 展開／摺合雙屏）與 🍎 iPhone Safari 全面深化優化：展開內屏連頂部資源列一併置中成掌機比例、展開／摺合瞬間自動重算視角防拉伸；補上 -webkit-sticky 凍結分頁、iOS 橫滑順暢天賦頭像列、底部安全區防 Home 條遮擋，以及所有新版按鈕實色底備援！"
    ]},
    { ver: "v10.4", items: [
      "✨ 天賦樹改為「練武堂升級免費贈點（SP）・單路線互斥專精制」：完全不再搶鮮肉！每將升至 Lv.2/4/6/8/10/12/15/18/21/24/28 依序獲贈 11 點天賦點，左右兩條流派僅能二選一（點一邊即鎖另一邊，免費洗點可隨時重配）；曾花在舊版天賦／科技的鮮肉已 100% 自動全額退回！",
      "📌 練武堂頂部分頁欄（蜀／魏／吳／神兵／天賦）改為「凍結置頂」，往下滑動角色或背包也不會再消失；有未分配天賦點的武將將直接亮出紅綠點提醒！",
      "⚖️ 依 v10.3 回歸報表拉齊蜀・魏・吳三國戰力並校準難度：修正東吳太史慈雙箭/甘寧5目標/孫尚香4彈射超標後門，補齊蜀漢關羽清海與局內升級成長，平滑第 3／5 章短圖倍率，並拉回模式 B 普通難度防止裸裝小白過於輕鬆",
      "🤖 自動回歸測試新增「🌳 天賦實戰影響對照測試（0點 vs 單線天賦 A/B 實測）」與單線互斥斷言，並修好雙路圖開局佈陣與親衛擋鼠不擋王測試！"
    ]},
    { ver: "v10.3", items: [
      "🌳 23 位武將專屬「三國幽默天賦樹（138 招全不重複）」正式實裝！練武堂每張武將卡直接附帶「🌳天賦」入口，含關羽【溫酒未涼先清碗】【刮骨療毒拒剪指甲】、諸葛亮【草船借肉泥】【空城計裝死躲獸醫】、曹操【寧教我拆天下沙發】、呂布【馬中赤兔・狗中拆家王】、魔關羽【深淵魔龍・這棟大樓我說了算】等專屬技能，舊點數 100% 自動退肉且每將支援免費洗點！",
      "🎈 全新「節點彈出泡泡」互動介面：移除最上方佔空間的固定說明框，點擊任一節點直接於旁邊彈出輕量氣泡顯示詳情與一鍵升級！",
      "🐛 修復自動回歸測試抓出的重大實戰 Bug：敵方奶媽（妖狐／烏鴉）對魔王補血由原本 20% 最大血（+37,000血/2.6s 無限拖時！）修正封頂為 4% 並移除模式 B 第 7 階段無限奶媽洗版，同時微調 6 將時壓軸魔王血量倍率（0.24→0.15）",
      "🤖 修復 autotest.js 的 3 個測試程式漏接（pack.options 升滿 Lv.5、裸裝驗碎盾分工、親衛站定位驗擋鼠不擋王），全面對齊新版 23 將天賦樹！"
    ]},
    { ver: "v10.2.2", items: [
      "🤖 修正 autotest.js 自動測試引擎三大測試端 Bug（完全未改動遊戲難度）：① spawnEnemy 回傳生成敵人實例（修復兩項機制測試報錯）；② 模式 B 壓軸魔王陣亡於沙盒立即結算（不再被 0.75s 慶祝延遲誤判為 717s 超時敗北）；③ 強化模式 A／B 測試 Bot AI（會存錢擴編到 6～7 將、集中衝 Lv.5 開無雙、模式 B 會升兵種階級與武將等級並召喚主公），讓體檢報表 100% 反映真實玩家戰力！"
    ]},
    { ver: "v10.2.1", items: [
      "🤖 全新獨立模組 autotest.js【自動戰鬥回歸測試引擎（方案 A）】正式實裝！進入開發者後台點「🤖 自動戰鬥回歸測試」，可在不影響真實存檔下以數百倍速實跑真實戰鬥引擎，一鍵驗收三國×五章進度曲線、模式 B 三難度、後排輸出佔比、關羽刮盾與盾兵不擋王，並預留 window.TD_AUTOTEST.runHeadlessForCI() 供後續方案 B（GitHub Actions）直接對接！",
      "⚖️ 確立全新漸進式成長與不浮誇掉寶階梯：完整保留第一章含第 10 波（1.16x）的原汁原味難度；第 2～5 章與模式 B 嚴格對應強化曲線",
      "🎁 模式 B 嚴格分階掉寶＆刷幾場必有收穫：🟢普通（3場保底・只掉藍/紫/狗狗裝，0%跳級傳說）、🟣菁英（4場保底・史詩＋討伐本命專武）、🔴修羅（3場保底・100%純傳說神兵），並修正模式 B 過關鮮肉／玄鐵固定依難度倍率發放（普通~58肉/6鐵、菁英~95肉/10鐵、修羅~139肉/15鐵），刷幾場就能拿武器兼升等！"
    ]},
    { ver: "v10.1.1", items: [
      "📱 摺疊手機展開屏（Galaxy Z Fold 等 640px+）全面優化：徹底修復底欄被往左推歪裁切、左下天氣膠囊飄到黑邊的問題，所有操作列皆完美置中對齊地圖！",
      "🍎 iPhone（iOS Safari）雙重大修復：① 全面替所有漸層按鈕／試穿條補上實色底備援與 light color-scheme，根治白字變隱形；② 角色貼圖改為即時轉原生 Image 釋放離屏畫布並停用 iOS 不穩的 WebP 快取，徹底消除貼圖打到一半消失！",
      "🏆 修復打一場排行榜出現 2～3 筆重複戰績：前後端同步正規化日期格式並以同場簽章去重（附新版 google_apps_script_v10_1.gs）",
      "🗺️ 主畫面整合「開始征戰 ＋ 選關」＋ 新增首頁直達「🌳 犬國天賦」鈕：先選關卡／討伐目標，再點「開始征戰」才會詢問要繼續上一局還是重新開始！",
      "🔄 強化全體清除重置機制：區分「僅清榜」與「全體清空（含清除雲端 Saves 與觸發所有朋友自動重置）」，並於「主公名冊」新增免密碼「🔄 清除本機紀錄・重頭重來」鈕！"
    ]},
    { ver: "v10.1", items: [
      "🌳 全新獨立模組 skilltree.js【犬國天賦技能樹（幽默全開版）】正式上線！取代舊版平庸科技，於「練武堂 → 🌳天賦」開放 14 個搞笑技能節點、三大流派分支與免費洗點（舊科技已自動 100% 退還鮮肉，絕不吃肉！）",
      "🔴【拆家狂戰系】：聽到開罐聲 → 咬爛沙發學 → 拒剪指甲暴走 → 🔔門鈴一響全棟警報（開波狂吠白嫖怒氣）→ 🌪️不是我弄的・沙發自爆（暴擊炸真傷）",
      "🟢【戲精討吃系】：🥺歪頭殺討肉泥 → 🍗偷叼桌上炸雞（開局＆每波偷錢）→ 🎾假丟球免疫學（遠距破隱）→ 🥩頂級和牛自助吧（強化親衛士兵＋每 17s 隨機空投肉乾飆攻速）",
      "🔵【戲精求生系】：💉拒絕去獸醫院 → 💦佔地盤神聖記號（敵軍踩水漬滑倒）→ 🎭裝死躲洗澡（模式 B 瀕死免死鎖血回血！）→ 👻凌晨三點空吠神功（定時靈異震波嚇到敵人降防定身）",
      "👑【終極頂點・這家我最大】：總投入滿 20 級解鎖！全軍最終攻＆無雙大幅強化，每次放無雙額外轟出「👑本犬說了算!」霸氣真傷震波！"
    ]},
    { ver: "v10.0.5", items: [
      "🛡️ 實裝「盾兵擋小兵、不擋敵方武將與魔王」：模式 A 重盾親衛與模式 B 盾兵僅負責攔截一般敵方小兵，敵方名將與大魔王會無視盾兵肉牆直接衝陣（模式 B 需由我方前排武將正面迎戰攔截！），戰鬥難度更真實硬派",
      "☁️ 修復「Google 雲端存檔中心」手機版破圖跑版：修正輸入框最小寬度與按鈕防換行樣式，解決「☁️ 立即備份」被擠成三行與「輸入雲端密碼」衝出藍色卡片外框的問題！"
    ]},
    { ver: "v10.0.4", items: [
      "💡 修復「明明有錢卻點不到武將／卡片維持暗淡」Bug：點將台抽屜改為隨銅錢變動即時亮燈發光，並修正點擊時讀到舊名額快照導致無法召喚的問題！",
      "🗺️ 五大章節路線與石座全面體檢翻新：縮短第一章過長繞道（3,060→2,412px）並拉開三排射程分區、禁止親衛堵在出怪門洞內（y≥320 才攔截），徹底解決後排最後兩位武將完全打不到怪的問題！同時修復第 2～5 章原本讓近戰打不到路的「死位 #1／#7」，並校平五章實際難度曲線（1.08x→1.78x→2.50x→3.35x→4.40x）",
      "⚖️ 蜀・魏・吳三大陣營全體武將數值體檢拉齊：收斂原本過強的東吳多體爆發（太史慈／甘寧／呂蒙／孫尚香）、強化曹魏（典韋／郭嘉／夏侯惇與雙法師對空+80%），三國實戰總輸出誤差收斂至 ±5% 內！"
    ]},
    { ver: "v10.0.3", items: [
      "👁️ 修復小兵／親衛擋住武將的問題：調整 2.5D 圖層渲染順序，所有小兵與一般小怪皆繪製於底層，武將與魔王名將永遠清晰浮於前層不被遮擋！",
      "🎖️ 功勳滿階頭銜補上等級：武聖封頂不再只寫「武聖滿」，改為清楚顯示「武聖·Lv.X」（全軍階一律保留等級數字，一眼看清練度）",
      "⚖️ 雙模式定位與難度重校：模式 A 稍微放寬（血量與跑速微降）讓推圖解鎖更順暢；模式 B 明顯拉高難度（普通 1.35x／菁英 2.05x／修羅 3.10x 血攻＋鼓舞收斂），成為破關 A 後練角刷裝的硬核戰場！",
      "🔒 嚴格實裝「A 模式見過／解鎖的武將，B 模式才能打」：模式 B 討伐池與場中名將嚴格只從 A 模式遭遇過或已通關該陣營解鎖的名將抽選（尚未見過時改出菁英妖獸統領），且模式 B 不再反向偷解鎖未見過的宿命武將",
      "⚔️ 雙模式宿命武將全面降頻：模式 A 每場最多僅 1 次稀有奇遇（機率降至 6%）；模式 B 移除每 24 秒狂刷敵將機制，整場中途最多僅 1 位已解鎖名將登場，保留驚喜感絕不洗頻！"
    ]},
    { ver: "v10.0.2", items: [
      "📐 徹底修復敵方武將／頭目出場通知與其他提示疊字的問題：模式 A/B 的頭目降臨、兵法反制、單挑橫幅與系統通知改採嚴格錯層車道，並移除模式 B 名將登場時重複彈出的雙重通知",
      "⚖️ 模式 A 升級／武器加成收斂 ＋ 防前排全清：微調升級與武器成長約 20%、收緊模式 A 過剩經濟（不再輕鬆全隊 7 將 Lv.5 還剩錢），微幅提升中後段敵軍推進力，讓後排最後兩位武將也有真實表現空間！",
      "⭐ 結算畫面星數支援點擊說明：點擊結算頁星星（或評級）立即展開詳細評星／評級取得條件",
      "📖 說明書與名詞解釋全面翻新：移除過時的「負重」「12波」「25片」「穩定軍心」舊文案，改為最新「✨ 名將共鳴」「20波」「Lv.5無雙」「30/50片自選」「主公征途與雲端存檔」",
      "🎨 順手修復金虎魔王覺醒型態（boss_tiger_max）出現白色方形底框的去背瑕疵！"
    ]},
    { ver: "v10.0.1", items: [
      "🔧 修正模式 A 擴編帥位會自動打開第一格點將台的問題：擴編後只會點亮全地圖綠色「+」，由主公自由挑選想擺放的戰位！",
      "⚖️ 徹底修復「出去練武將、穿裝備回來反而更打不贏」的動態難度陷阱：尚未通關的關卡 100% 鎖定固定難度（絕不因你變強而偷加怪血！），並重校裝備戰力權重與已通關回訪加壓曲線",
      "🛡️ 修復模式 A 主公（劉備／曹操／孫權）親衛不出現的問題：主公一上場即自帶 1 名御前重盾親衛護駕，並補回光環助攻戰功讓主公能順利升階至雙親衛與金甲親衛！"
    ]},
    { ver: "v10.0", items: [
      "🧩 架構正式模組化拆檔：新增獨立外圍模組 meta.js（與核心戰鬥引擎分家），為下一階段 v10.1 三國混搭遠征鋪路！",
      "📜 全新「主公征途」12 步里程碑導引系統：從初通竹林、練武配裝、首戰模式 B、收集狗狗奇趣裝一路導引到魔關羽與修羅呂布，附「🧭 下一步指引」與一鍵領獎",
      "⚖️ 資源經濟防膨脹再校準：同步收斂模式 A 首通獎勵並將部分資源移入 12 步主公征途（全解總計僅 🍖665／🔩64／🧩22，佔單將封頂不到 4%），確保不會輕易練到頂！",
      "☁️ Google 雲端跨裝置存檔中心：直接串接你的 Google 試算表（內附新版 google_apps_script_v10.gs），支援 4～12 碼防覆蓋密碼、過關自動備份、換手機／電腦一鍵還原，並內建離線 DG10 備援存檔碼！"
    ]},
    { ver: "v9.8", items: [
      "🩸 全新次終極隱藏客卿【魔煞貴賓・關羽】（巧克力灰貴賓 Rocky 魔化造型）與滿級深淵魔龍 MAX 形態正式實裝！未解鎖前徹底隱身，需「原版關羽練武堂 Lv.10 ＋ 通關模式 A 第 3 章」解封試煉，並於模式 B 🟣 菁英以上難度親手斬殺【🩸 血月魔聖・關羽】後方可收服！",
      "🗡️ 同步實裝本命傳說魔武【魔龍血月偃月刀】（擊殺雙倍疊血煞魔氣並強化斬殺），以及 3 張全新高精去背水墨透明圖資（一般戰損黑火版、Lv.5 滿級深淵魔龍 MAX 版、血月魔刀）",
      "🔥 魔關羽專屬「血煞魔氣」雙模式機制與獨立二選一技能樹：模式 A 專司後半段路徑倍傷處決（不搶原版關羽前場清海飯碗）；模式 B 疊滿 5 層進入「入魔態」燃血自燒換取 42% 吸血＋40% 穿甲＋血月刀浪，滿級 Lv.5 戰場上直接變身深淵魔龍 MAX 外觀！",
      "☯️ 新增專屬隱藏羈絆【正邪武聖】與合體無雙【青龍血月斬】：原版關羽與魔關羽同場時，原版負責打殘、魔關羽對其砍過敵軍傷 +35%，雙聖同時滿怒可一鍵合斬全場！"
    ]},
    { ver: "v9.7", items: [
      "🌳 七大獨立純化技能樹＋硬性弱點分工：拔除「暴擊無視護盾」與關羽隱藏破甲／碎盾（範圍將打藍盾僅 25% 效）；張飛／許褚獨立拆出「💫 暈控封療樹」、趙雲／張遼專攻「💎 極速碎盾」、馬超／夏侯惇／呂蒙專攻「🛡️ 破甲斬王」、黃忠／孫尚香專攻「🏹 遠程對空」，並補齊曹魏雙法師對空(+50%)與東吳甘寧暈控／呂蒙封療，確保蜀魏吳三國都能過關！",
      "💚 補血機能雙模式分流：模式 A 徹底移除主公補血改 100% 純戰術光環＆經濟增益；模式 B 完整保留主公回血與護盾救場",
      "🧹 模式 A 介面與操作大幅瘦身：點鎖定石座「免確認直接擴充並開點將台」；重設計點將台（未出戰置頂、已出戰沉底變暗、每將一句白話強弱點）；移除擋畫面的右下角救場錦囊，全場 20 波僅於打贏第 8／14 波大王時彈 2 次 3 選 1，平常直接給軍餉零干擾！",
      "⚖️ 模式 A 怪海拉大拉寬＋第 10 波新手考驗牆：單波小兵 +40% 且拉大間距、修掉 W11 異常 9 奶媽海；新增「首通里程碑大獎」（首通 A 第一章即贈 +🍖110 鮮肉 ＋ 🔩12 玄鐵），剛好讓玩家練將後順利挑戰模式 B 普通（裸裝 Lv.1 小白直衝模式 B 仍會吃癟）！"
    ]},
    { ver: "v9.6.5", items: [
      "🔒 模式 A 無雙改為「滿級 Lv.5 正式解鎖」：Lv.1～Lv.4 怒氣上限鎖在 95%（快捷卡與軍帳清楚標示「🔒 Lv.5解鎖無雙」），杜絕前期滿場開大作弊清屏；升滿 Lv.5 立即覺醒解鎖無雙與合體無雙！",
      "⚖️ 模式 A 中後期防單將通吃：第 9 波起拉陡敵軍血量與護盾階梯，第 8 波起頭目與宿敵加入單擊承傷上限（普攻 8.5%／無雙 18%），逼出多武將兵種分工與控場配合"
    ]},
    { ver: "v9.6.4", items: [
      "📐 徹底解決所有對話框與文字互相壓住：君主搞笑氣泡改貼回右側帥椅旁（永遠在士氣條與連斬下方）、Toast 嚴格靠左不撞右側連斬，遇兵法預警或單挑橫幅自動錯層避讓，零重疊！",
      "⚔️ 修復我方武將不迎戰敵將的問題：敵方名將一進場，我方前中排武將立刻取消鎖小怪直衝迎戰敵將，後排遠程同步跟進集火！",
      "⚖️ 中後期「有來有往」動態拉鋸校準：保持前 2 階段舒適開局，第 3～6 階段敵軍血攻隨我方出戰武將數同步動態成長、敵名將進場帶號角反推士氣並收斂君主滿血雪球，中後期不再單方面碾壓",
      "🥁 招滿兵後更有事做：軍團列中間新增「🥁 鼓舞 💰80」（消耗多餘銅錢立刻回 +0.7 虎符、全軍 5s 攻速 +24%、回血 12% 並拉士氣 +6！），並將底部已出戰武將的升級提示改為清楚的「升Lv2」讓戰魂升階一目瞭然！"
    ]},
    { ver: "v9.6.3", items: [
      "🛡️ 修復模式 B 我方小兵擠在中路、放敵軍三線側翼抄家的問題：2 兵自動拆左右半場（230／570）、3 兵對齊三路（165／400／635），重盾會主動橫移截殺越線側翼敵、攔截半徑擴大至 145（開盾牆 180），新招小兵自動補位最缺人的那一線！",
      "⚖️ 模式 B 黃金中庸拉鋸校準：敵軍移速放慢 25%、開場先鋒改為 4 隻、補兵間隔放緩（6.8s→3.8s），重盾血量回升至 580（減傷 40%～50%）、槍／弓傷害調升，敵血（1.28x）與敵攻（0.74x→1.45x）回歸恰到好處的消耗戰",
      "💰 優化開局金幣與戰魂節奏：開局 💰155、自然進帳 💰5/3s、擊殺金 0.70x（保底+2），開局戰魂 14 且提高擊殺戰魂，前 1 分鐘能穩穩拉出雙武將與三線防線！"
    ]},
    { ver: "v9.6.2", items: [
      "🔧 修復士氣卡在 ★4 卻瘋狂重複彈出「晉升 ★5」的震盪 Bug：放寬士氣區間(2~98)並加入 6 點防抖緩衝帶＋通知冷卻，升階真正生效絕不洗頻！",
      "⚖️ 模式 B 真正拉鋸大校準：拔除舊版小兵 +35% 溢出血量與過高減傷、收斂模式 B 長槍/弓兵傷害與多箭、強化敵軍體質與攻速傷害，前排小兵真正會戰損陣亡，不再無腦壓著敵軍打！",
      "💰 收緊模式 B 經濟與士氣節奏：開局降為 💰110、移除重複擊殺金並降低自然進帳，士氣升幅放緩約 60%，每次招兵與開盾都更有取捨",
      "🐯 降低兵法、單挑與掉寶頻率：虎符改為每 14 秒回 1 枚(單招 CD 8s)、敵軍兵法與無雙間隔拉長至 ~30 秒、單挑降至 8%（僅第 4 階段起・每場限 1 次）、全面下調三階掉寶與保底（普通12%/6場、菁英10%/7場、修羅18%/5場）並修正連斬字被士氣條遮住的問題"
    ]},
    { ver: "v9.6.1", items: [
      "🔧 緊急修復清空資料／進入模式 A 時跳出「Cannot access wMain before initialization (行 9690)」紅字報錯的問題（調整按鈕變數宣告順序並補上防呆檢查）",
      "🏆 全球排行榜正式切入「v9.6 新賽季」（自動淘汰 v7.5 舊制 12 波殘留分數），並強化清空資料／新增「🧹 僅清空排行榜」與時間戳過濾機制，徹底解決排行榜清不掉的問題！"
    ]},
    { ver: "v9.6", items: [
      "🐾 新增 6 件「搞笑狗狗奇趣裝備」與專屬實景戰場動畫：🥏超音速飛盤(4連彈射＋小兵興奮加速)、🤖掃地機器人(自主巡航吸彈撞怪偶爾發呆轉圈)、🐔鎮魂尖叫雞(魔音震暈嚇慌)、🦴戰斧大骨頭(旋轉金骨暴走回血)、🛸恥辱伊莉莎白圈(防舔罩反震)、🥩頂級和牛凍乾(聞香拉士氣套盾)！",
      "🏆 雙模式結算頁全面暗金捲軸重製：換上主角灰貴賓 Rocky「凱旋金龍盃／哭哭舉白旗」專屬水墨大徽章，嚴格分流模式 A/B 按鈕不再穿幫；打到的裝備預設入庫並附單鍵「🔨拆解」換精簡材料",
      "⚖️ 模式 B 拉鋸深度校正：改採溫和士氣階級曲線（1.0x→1.48x 徹底根治 30 秒變★5堵門）、新增我方推進防堵門警戒線與敵軍逆風增援波；士氣拔河條獨立搬至頂欄下方大字高對比顯示、單挑降為 20% 機率且每場限 1 次",
      "💥 壓軸魔王「清場大圍毆」＋ 地板光柱實體掉寶：第 7 階段魔王登場自動震退雜魚讓全軍圍毆大王，掉寶時噴出沖天光柱落於戰場地板發光旋轉再飛入袋中！",
      "💎 收緊模式 B 防浮濫三階掉寶：普通專農狗狗裝與過渡裝(3%專武彩蛋)、菁英(18%/5場保底)與修羅(32%/3場保底)主力刷專武且未擁有權重×3、打輸不扣保底、鮮肉鍛造改不抽傳說、殘片自選(史詩30/傳說50)"
    ]},
    { ver: "v9.5.1", items: [
      "🔧 緊急修復模式 B 開戰即報錯卡住（move is not defined）問題，戰鬥順暢運行！",
      "🧹 修正模式 B 隱藏被擋住的舊版殘留徽章，並將有效光環／齊放徽章抬高至軍團指令列正上方零遮擋",
      "💡 新增「點擊即顯迷你說明氣泡」：點紫色戰魂珠、兵力上限、虎符、頂部銅錢／鮮肉／氣血／階段與君主按鈕，立刻在正上方跳出簡明小解釋！",
      "🎨 底部三顆兵法鈕改為全寬三等分均分（消除中間空洞更好按）；重製三張招兵按鈕為單層無框套框清爽版面，隻數移至頭像右下角徹底告別文字裁切！"
    ]},
    { ver: "v9.5", items: [
      "⚖️ 模式 B 慢節奏拉鋸重構：全場小兵與武將移速放慢約 45%、導入雙輪剛性防重疊碰撞（徹底告別貼圖疊坨），兩軍中線紮實對峙！",
      "📊 雙邊「士氣拔河」自動升階：頂端新增我軍 vs 敵軍士氣條，雙方小兵皆隨殺敵戰功與士氣自動升階換甲，每次士氣升降全員浮出 ▲／▼ 小圖示",
      "🐯 兵法鐵三角 × 共用虎符（上限3枚・9秒回1枚・反制成功倒退0.5枚！）：🛡️銅牆鐵壁(歸位排站扛無雙＆剋齊射) ⇄ ⚔️長槍突圍(無視前排切敵弓奶＆破盾牆) ⇄ 🏹弓兵齊射(方向B狙擊殘血＆剋突圍雙倍拉士氣)，敵我通用並提前 2.8s 閃燈提示反制！",
      "💥 無雙吹飛與慌亂機制：敵將 2.8s 蓄力無雙若未開盾牆將直劈我方武將並嚇慌周圍小兵；及時開盾牆由前排盾兵硬吃並帥氣吹飛退滑！敵方 AI 同套規則且主公會跳出右側迷你氣泡搞笑重整慌亂軍心",
      "🎯 動態敵將圍毆與免彈窗操作：敵將數量隨我方武將動態調配（武將遭夾殺頭頂超大紅金「⚠️ 被圍毆!」警示）；模式 B 取消繁瑣二選一與大抽屜，底部點武將一鍵升階、銅錢純粹招兵（重盾💰34／長槍💰38／弓兵💰38）！"
    ]},
    { ver: "v9.4.1", items: [
      "🎨 全新 16 顆手繪水墨小圖示全面實裝：頂欄氣血紅寶心、波次軍旗、模式 B 戰犬盔、五大隨機天氣圖（晴朗／起風／雷雨／烈日／寒霧）全換上水墨風格！",
      "✨ 首頁主選單（出征、練武、關卡、排行、圖鑑、主公）與戰場操作鈕（無雙龍焰、羈絆共鳴環、武將升階箭紋）同步升級水墨徽章，全面告別原生 Emoji 違和感",
      "📦 16 顆新圖全數壓成 192×192 輕量透明 PNG（合計僅 ~210 KB），手機秒開不吃流量！"
    ]},
    { ver: "v9.4", items: [
      "👹 終極隱藏武將「呂布」重製為全遊戲最難取得：未達終極條件前徹底從全遊戲消失（招將／練武堂／神兵庫鍛造／討伐清單全隱藏，舊存檔自動安全收回並退回身上裝備）！",
      "🔒 呂布四重終極解鎖條件：模式 A 五章全破 ＋ 累積 12⭐ ＋ 蜀魏吳三國全通關 → 解封隱藏討伐，於模式 B「🔴 修羅難度」正面斬殺鬼神呂布，方正式入陣並解封方天鬼神戟！",
      "🔥 雙模式全面升壓平衡（補償 v9.3 裝備詞條強度）：模式 A 拉陡 20 波血量與五章階梯（最高 5.65x）、超出戰力動態加壓升至 60%、第 6 波起敵軍加速、收斂自然回怒",
      "⚔️ 模式 B 補齊難度敵傷倍率（菁英 1.25x／修羅 1.55x）並強化敵軍體質、名將壓迫力與微調經濟節奏，考驗三兵種協同與開大時機！"
    ]},
    { ver: "v9.3.4", items: [
      "🎨 第二批 7 把本命專武全數補齊：趙雲「龍膽亮銀槍」、馬超「虎頭湛金槍」、張遼「黃龍鉤鐮刀」、呂蒙「白衣渡江陌刀」、夏侯惇「剛烈麒麟刀」、甘寧「錦帆百翎鋸刀」、太史慈「神亭穿雲雙戟弓」——全三國 22 位武將 100% 一人一圖不撞臉！",
      "✨ 第三批 7 顆戰場介面水墨圖示實裝：紫金戰魂珠（取代 🔮）、模式 A 三大主動救場錦囊（萬箭／冰封／火攻）、模式 B 三大戰法徽章（突陣／齊射／固守）全換手繪水墨去背圖！",
      "📦 全數壓縮為 256×256 輕量透明 PNG（14 張新圖合計僅 266 KB），零負擔秒載入！"
    ]},
    { ver: "v9.3.3", items: [
      "🎨 第一批 8 把本命專武全新水墨高清圖實裝：劉備「雌雄雙股劍」、曹操「倚天鎮嶽劍」、孫權「古錠碧水劍」、許褚「虎癡碎山錘」、孫尚香「日月乾坤火輪」、陸遜「燕尾連營雙劍」、司馬懿「冢虎玄陰扇」、典韋「古之惡來雙戟」",
      "📦 全數輕量壓縮至 256×256 去背透明 PNG（單張僅 13～22 KB，8 張合計僅 132 KB），程式碼與圖資一次包好免手動改語法！"
    ]},
    { ver: "v9.3.2", items: [
      "🔧 徹底修復 v9.3.1 導致整頁按鈕失靈的致命語法錯誤（game.js 宿敵掉寶段重複 else 導致整支腳本未解析）",
      "🔧 修正 data.js 討伐目標表位置（22 把專武討伐池正式生效）",
      "🧹 移除首頁底部重複的版本號文字，全首頁僅保留右上角單一版本鈕（v9.3.2），並將錯誤監控提前至頁首確保不再靜默卡住"
    ]},
    { ver: "v9.3.1", items: [
      "🔧 緊急修復卡在主畫面進不了關卡的兩個致命錯誤：補齊 data.js/game.js 副詞條函式匯出與導入，並修正 startStage 開局初始化誤用存檔物件(obj)導致閃斷的問題",
      "🔧 同步補齊模式 B 續關時還原階段進度(arenaStep)與清場狀態，確保「繼續上一局 / 重新開始」雙模式皆順暢切換"
    ]},
    { ver: "v9.3", items: [
      "🗡️ 22 位武將「一人一把本命專武」全數補齊（雌雄雙股劍、龍膽亮銀槍、虎頭湛金槍、倚天鎮嶽劍、惡來雙戟、虎癡碎山錘、剛烈麒麟刀、黃龍鉤鐮刀、冢虎玄陰扇、古錠碧水劍、燕尾雙劍、白衣陌刀、錦帆鋸刀、神亭雙戟弓、日月火輪等）＋ 5 件四職業過渡武器，開局絕不空手！",
      "🎲 路線 B 打寶大翻修：每件神兵隨機附帶 1~2 條四階副詞條（白/藍/紫/金）並開放「🔄 洗鍊詞條（舊vs新二選一）」；取消過重懲罰，改為三圍達標享「✨ 名將共鳴（副詞條+25%）」；滿★5重複自動拆解為殘片+玄鐵！",
      "🍀 B 模式可見保底氣運（普通4場/菁英3場/修羅2場必出持寶王）＋ 中途敵將必掉戰利品袋（戰敗也保留已入手裝備）＋ 結算戰利品開箱展板",
      "⚖️ 換裝介面全面升級：切開「✅ 直接裝備（閒置）」與「🔄 調換裝備（與他人無痛互換）」雙分頁、隱藏不符職業雜裝、本命專武發金光置頂，且每張裝直接標示「綠升▲／紅降▼」強弱數值即時對比！"
    ]},
    { ver: "v9.2", items: [
      "🔄 每次離開後從主畫面進入關卡，若有未完成進度都會彈出「▶️ 繼續上一局／🔄 重新開始」讓你選；只要偵測到版本更新（過版），舊戰局一律自動重來（永久鮮肉與裝備完整保留）",
      "🆓 B 模式解除全部時間限制：開局 0 秒即自由招募重盾／長槍／弓兵與施放三戰法，兵力上限擴至 12~24 兵",
      "🔮 B 模式資源徹底脫鉤並重調平衡：💰銅錢 100% 專用於招兵與兵營升階，🔮戰魂 100% 專用於招武將與武將升級（不再互搶資源！），並微調中後期敵軍倍率讓會戰刺激又打得贏",
      "✨ 全介面精簡圖示化：首頁音訊鈕、模式 A/B 軍團列、戰法鈕、快捷操作卡與小徽章改用直覺小圖示取代冗長文字，視野更清爽"
    ]},
    { ver: "v9.1", items: [
      "📊 新增「五項軍團戰力總評分」（練武堂、神兵配裝、軍政科技、陣營客卿、通關星數），選關介面直接對比「目前戰力 vs 建議戰力」",
      "⛰️ 第 1～5 章固定難度階梯大幅拉開（1.00x → 1.65x → 2.45x → 3.50x → 4.80x），超出建議戰力時啟動 40% 軟性動態加壓（純挑戰・模式 A 絕無掉寶加成）",
      "🧬 新增章節遞進「敵軍特殊能力」：第 2 章起逐步疊加 💨殘血狂奔 → 🛡️結界韌性 → ❄️寒霜反噬 → 🔥不屈淨化，越後面章節考驗越立體！",
      "⚖️ 修正模式 A 全 Lv.1 掛機撐到 11 波問題：戰功軍階改走功能型瘦身、拉陡第 4～20 波成長曲線並收斂利息溢出",
      "💎 徹底區分雙模式定位：模式 A 掉寶與材料率壓至極低（專注推關與解鎖），模式 B 獨享高掉寶、裝備與養成材料農寶定位！"
    ]},
    { ver: "v9.0", items: [
      "🛡️ 模式 B 改為「純盾開局肉搏 → 兵種漸進解鎖」：開局配 4 隻重盾先鋒迎戰敵方純肉盾小兵；38 秒解鎖長槍營與槍兵突陣、78 秒解鎖弓兵營與弓兵齊射，三兵種循序加入戰場！",
      "⏳ 雙方武將全面延後登場 ＋ 拉長為 7 階段長會戰（總長約 4.5～5 分鐘）：敵方先鋒名將延至 120s、中軍名將 168s、雙將圍攻 218s、討伐魔王 268s；我方首將蓄魂門檻調至 52 魂、主公自動進場延後至中期，不再一下就打完！",
      "📱 模式 B 介面再精簡：前 3 階段尚未解鎖武將時自動收摺武將列成清爽蓄魂條（多還 58px 戰場視野），並精簡無用小圖示、全面消除按鈕吃字"
    ]},
    { ver: "v8.9", items: [
      "🌳 全武將二選一技能樹重製為「五大職業純化階梯分化」：範圍將不跨界拿破甲(改選多掃或單下重擊)、單體將選重擊或破甲碎盾、高速將選極速或暴擊(暴擊再分暴率/暴傷)、法師專職強控或深層減益、主公選加攻或加速！",
      "🐾 怪物五大定位徹底拉開＋溫和混編波次（怪海多隻、重甲2~5隻高防、黑貓高速潛行、第4波空軍僅混4隻蝙蝠容錯警告），並精算第1波結算必面臨升級 vs 招新將抉擇！",
      "🛡️ 重盾親衛新增「有限扛線耐力制」（單隻最多卡2隻且滿5.5秒耐力或血空即退場休整12秒），杜絕無限卡怪",
      "🎒 模式 A 改版為「主動救場錦囊」（萬箭齊發／寒冰鎖江／赤壁火攻，緊急時點一下直接救場）＋「系統隨機天氣」（第5/9/13/17波隨機起風、雷雨、烈日、寒霧，提前1波預告）",
      "👹 傳奇孤狼「呂布」專屬實裝：多面向橫掃穿甲＋「鬼神震懾」威壓波（讓雜兵潛行停步現形・對王破膽降防），搭配1.7倍造價與孤傲不吃陣營羈絆維持平衡！"
    ]},
    { ver: "v8.8", items: [
      "🗺️ 模式 A 徹底重構為「20 波慢節奏策略塔防」：正式拔除多餘全軍陣型、放慢敵軍步調(0.84x)並收緊開局經濟，每波在「升核心將」與「補剋制新將」之間有真實取捨！",
      "🛡️ 方案 A 親衛路障實裝＋嚴格兵種互剋：親衛放大至 94~108px 並自動上路迎敵！重盾每隻嚴格只卡 1~2 隻地面怪（絕不卡整排）、長槍穿刺但不攔怪、弓兵對空 +65%；飛行怪無視攔截且所有近戰無法普攻命中空軍！",
      "🌳 武將定位與雙路線徹底分化：單體將攻擊 +18% 專斬王、範圍將單下 -18% 且掃擊上限壓至 3~4 敵（徹底告別門前單將堵死）、法師直傷 -25% 全面轉強 Debuff 持續與削抗；Lv.2 選定 A/B 路線後即專精該流派到底，絕不混成全能神將！",
      "📱 立即修復模式 B 兵種按鈕隻數與價格被裁切吃掉的問題、修正連斬數字被單挑橫幅擋住，並清理無用小圖示與多餘場內標牌"
    ]},
    { ver: "v8.7", items: [
      "🗺️ 修復出圖與屋頂出兵問題：五大關卡路線全部退回庭園石板內(x:136~664)、正從牌樓門洞(y=222)走出、武聖壇穩坐底欄上方(y=1170)，並把路面視覺大幅加寬為 50px 寬敞大道！",
      "🔊 全新 12 顆真實元素與打擊音效（落雷打雷聲、火攻爆燃聲、寒冰碎晶聲、弓箭破空聲、近戰沉穩劈砍、無雙衝擊波）並大幅壓低預設音量與加上節流防爆音",
      "⚖️ 再度精準校準模式 A 平衡：全軍陣法改為免費變陣並隨波次自動升階，金幣專注用於招將與武將升級；修正中後期波次血量曲線與關羽連斬重置，終結單將堵門與金幣溢出",
      "🛠️ 順手修復快捷小卡「關羽」名稱直向斷行與神兵庫排版細節"
    ]},
    { ver: "v8.6", items: [
      "💰 模式 A 12 波完整經濟重算：開局 💰330 起步＋新增「每波開戰固定軍餉(💰80→💰240)」並微調升級與擴位費用，每波皆有事做，打完 12 波可自然完成全場 90%~95% 目標（約 10 件事做完 9~10 件）",
      "🌀 五大關卡路線全面拉滿全畫面並大幅延長（第一章拉長至 4,590px・+35% 戰線與 11 顆寬敞石座），同時將波次怪物數量提高約 30% 割草更過癮",
      "🚩 出怪門正上方新增即時「敵軍數量計數器」（開戰顯示『剩 XX』與『待出 XX』，備戰顯示『下波 XX敵』）",
      "🔍 武將頭頂銘牌與字體大幅加粗放大（世界座標 25px 粗字高對比外框），手機上清晰秒讀不傷眼",
      "📱 模式 A 底部改為「100% 滿版三鍵指令列」（🚩 全軍陣法 ＋ ⚔️ 帥位／一鍵擴編 ＋ ⚔️ 開波主鈕），徹底消滅底部空白浪費"
    ]},
    { ver: "v8.5", items: [
      "🔊 8 顆戰鬥音效全數重製（32kHz 真實器樂與物理建模：鋼刃劈砍、鍛鋼交鳴、大太鼓與銅鑼無雙、古戰號角、玉石落座、古銅錢、Karplus-Strong 古箏撥弦），徹底擺脫電子音",
      "🎚️ 首頁與選單同步新增「🎵 音樂音量」與「🔊 音效音量」獨立滑桿（0%～100% 即時調整並自動記憶）",
      "💨 吹風機突發事件全面改版：取消側邊狀態框與左牆駐留，改為把吹風機直接架在受害武將正旁邊貼臉狂吹熱風！",
      "⚖️ 裸裝（零裝備／零科技／Lv.1 練武）第一關至第五關難度重算，修復第三波直接卡關問題；24 件神兵與升星倍率同步溫和收斂（降約 45% 膨脹），讓配隊與技能樹回歸主角"
    ]},
    { ver: "v8.4", items: [
      "🔊 內建 8 顆無雙實錄級物理建模短音效（assets/audio/sfx_*.wav：鋼刃劈砍、金屬暴擊、大太鼓銅鑼無雙、戰鼓號角、落石、古銅錢、古箏獎賞、警報），並加入柔和微震感回饋",
      "🌋 第 2～5 關專屬戰場機關（秋楓迷霧風陣、寒松凍潮、赤壁定時火船爆破）＋ 三大魔王「地上紅圈預警大招」（模式 A 移防完美閃避獎 +15% 怒｜模式 B 立鐵壁盾牆 80% 減傷反震！）",
      "🏛️ 練武堂新增「🏛️ 軍政科技樹」（6 大永久科技消耗過剩鮮肉至 Lv.10）＋ 神兵庫「⚡ 一鍵最佳配裝」",
      "⚡ 新增招牌「羈絆合體無雙」（桃園三英・龍虎破天／魏武虎豹奔雷／赤壁火鳳連營／鬼神聯手），2 位以上名將同滿怒時左下角直接亮起合體無雙大鈕！"
    ]},
    { ver: "v8.3", items: [
      "清理關卡三選一無用／過時選項：移除補血、赤壁火油、擂鼓與舊經驗卡，全面換成戰功策勳、疾風號令、穿甲神鍛、絕殺收割流、神臂壓制流等高實用強化",
      "三選一防誤關雙重保護：點旁邊灰幕或按返回不再吃掉獎勵；點右上「👀看戰場」會暫存獎勵並在左下角亮起「🎁待選獎勵」按鈕，隨時可重開原 3 張卡",
      "全介面文字與按鈕護眼放大（頂欄、三選一大卡、快捷操作卡、技能樹、底欄與模式 B 軍團列），並進一步放大武將與怪物尺寸",
      "針對折疊手機寬度深度優化：移除展開時令人眼花的雙重背景重疊，改為沉穩柔暗墨綠畫卷留白邊框；展開屏不再被右側常駐抽屜吃掉一半戰場，窄外屏與寬內屏皆不破圖"
    ]},
    { ver: "v8.2", items: [
      "模式 A 角色與石座大幅放大美化：武將立繪放大 +28%(152~182px)、怪物同步放大 +20%、石座升級為 2.5D 雙層金邊玉石大戰台(44×25)並擴大觸控熱區",
      "模式 A 改為「開局全圖點位全部開放」：前 3 位武將想擺哪一格完全自由選；放滿目前帥位後其餘空位才自動鎖定顯示 🔒 擴編價格",
      "可玩性細節拉滿：點鎖定空位彈出「防誤觸擴編小卡」一鍵擴編並直開點將台；移防／互換不受鎖定限制可自由移去任意空位；退場賣將自動重新亮開全圖點位且永久保留已買帥位"
    ]},
    { ver: "v8.1", items: [
      "模式 B 改為「一次招 1 隻小兵」(盾💰28／槍💰32／弓💰32)並收緊金幣產出(0.72x)，買滿兵後可持續花錢升兵階與點武將技能樹，全程有事做、絕不浮濫",
      "大幅放慢模式 B 戰鬥步調：增兵間隔拉長、攻速降為 0.76x、開局改 7 隻先鋒不暴斃、我軍小兵與敵兵血量同步加厚，不再一下就秒殺",
      "大幅強化模式 B 敵將與主魔王（血量 2.35x・護盾 2.0x・新增單擊爆發上限），讓單挑、破圈圍毆與三戰法完整打滿節奏",
      "全面翻新模式 B 底部操控列：3 張寬敞大兵種卡清楚顯示「現有隻數(×N)」與整排大升階鈕＋獨立武將橫條；主公達成條件自動進場督戰",
      "修復單挑橫幅被通知擋住點不到的問題：單挑橫幅拉至最頂層(z-index:50)，顯示期間所有系統通知自動下移讓路"
    ]},
    { ver: "v8.0", items: [
      "🌳 全面復活 22 位武將「專屬 3 階技能樹（Lv.2 / Lv.4 / Lv.5 二選一覺醒）」＋專屬職責成長，廢除全員通用灌水升級卡！",
      "⚔️ 宿敵（宿命武將）出場率大降：改從第 5 波起算、每場 12 波上限最多 2 次、強制間隔 4 波冷卻，並移除佈陣偷重骰暗雷",
      "💰 模式 A 金幣經濟精算瘦身約 42%（收斂擊殺金、利息與懸賞），終結後期上千金幣花不完；模式 B 獨立維持 1.45x 流暢招兵經濟",
      "👁️ 護眼比例與零溢出修復：修復頂欄波數「11/12」被截斷、鮮肉萬位縮寫(13.9k)、敵門下移避開頂欄、柔暗石板背景護眼濾鏡、砍掉滿級刺眼白光柱、放大武將與怪物、縮小親衛並移除遮臉名牌、開啟快捷小卡自動隱藏底標"
    ]},
    { ver: "v7.9", items: [
      "模式 B 重製三顆有代價互剋兵種戰法：⚔️槍兵突陣(4.5s穿盾破甲60%・強擊退・傷1.45x｜減傷歸零)、🏹弓兵齊射(0.75s站樁蓄力降3波對空破盾箭雨)、🛡️盾兵固守(可切換鐵壁盾牆：正面82%減傷＋格擋敵遠程彈｜移速歸0・攻速40%)",
      "模式 B 三排整齊兵陣防擠團＋武將自動推進，並正式將解鎖後的客卿「鬼神・呂布」加入三國模式 B 出戰列",
      "⚔️ 新增模式 B「武將單挑（1v1 黃金決鬥圈）」＋「🔥 有條件圍毆」：敵將／魔王登場可應戰單挑；圈外兵線打穿自動破圈合擊、血危或遇強敵可主動招呼兄弟圍毆；單挑勝敵全軍士氣崩潰＋賞💰65與18魂"
    ]},
    { ver: "v7.8.3", items: [
      "音樂規則極簡化（首頁／常駐戰鬥／特殊王三段制），徹底移除波次間反覆切曲並改採「先淡出再淡入」單軌切換，杜絕兩首不同節奏重疊混亂",
      "大幅重調畫面比例與 5 大關卡座標：裁掉無用屋頂、左右竹林與底部空石板地，有效戰場覆蓋率拉高至 ~88%～94%，角色與點位同步變大更清晰",
      "寬螢幕／電腦側邊補上柔和全景延伸底圖，消滅黑綠空邊；精簡底部資訊列間距釋放更多戰場高度"
    ]},
    { ver: "v7.8.2", items: [
      "接通四軌實錄配樂：首頁(bgm_title)、備戰(bgm_prep)、戰鬥(bgm_battle)、特殊王／宿敵／持寶魔王(bgm_boss)",
      "60fps 聽感指數曲線平滑淡入淡出（王登場從 0:00 震撼進場、王倒下優雅切回戰鬥、循環尾端無縫微淡化）",
      "首頁頂部新增獨立「🎵 音樂」「🔊 音效」開關（與選單雙向同步並記憶偏好），首次點畫面自動解鎖淡入",
      "離開遊戲畫面／切分頁／鎖屏／切 App 瞬間硬切停播所有音軌與 AudioContext，嚴禁背景播放；sw.js 排除音檔 Range 干擾"
    ]},
    { ver: "v7.8.1", items: [
      "修復 art.js 缺少頂層 DATA 宣告導致的 ReferenceError 與畫面重複縮放問題（並加上 render 安全恢復）",
      "內建音樂重製為「無雙電吉他破音搖滾＋貝斯＋戰鼓」多聲部引擎",
      "完整開通 assets/audio/ 自訂 MP3 自動接管（支援 bgm_prep/battle/boss 與 8 種 sfx_*.mp3）"
    ]},
    { ver: "v7.8", items: [
      "重排第一章為「經典大S三折彎道」＋9顆雙面夾擊點位；A/B 兩模式射程徹底拆家",
      "取消買名額→改成「地圖點位直接花💰解鎖」；點武將直接跳出「精簡操作＆3選1強化小卡」",
      "無雙改於武將頭上直接浮出「招式圖＋毛筆招式名」再衝出，絕不擋畫面；滿級頭頂只留純字",
      "拿掉模式 A 底部兩顆無用技能鍵（親衛慌亂改由開大與君主自動安撫）；出怪間隔拉寬 2.3x 不再打一坨",
      "破防機制重製：取消人人弱點免費破甲，改由各國專職破甲／破魔將與「🛡️破軍」強化擔綱，三國全陣營能力補齊"
    ]},
    { ver: "v7.7", items: [
      "電腦與折疊大屏友善：鎖定固定全景視野、點石座地圖不再亂跳、右側常駐軍帳＋鍵盤快捷鍵(1/2/3/Space/Q/E)",
      "路寬瘦身＋武將與親衛小兵全面放大，視覺比例更聚焦",
      "修復模式 A 親衛小兵階級被洗回 1 階 Bug；改為王/宿敵逼近 260px 觸發 12 秒長效慌亂",
      "無雙改兩段式演出：先跳「大立繪＋毛筆招式名 Cut-in」配 0.18x 慢動作，再弧線衝陣爆發",
      "升級古風五聲音階動態 BGM（古箏＋戰鼓）與多層次刀劍音效，新增獨立音樂開關",
      "模式 B 節奏放慢至 165 秒，前期先鋒兵團紮實廝殺，戰魂與敵軍強度平滑遞增",
      "壓縮新手與滿級老手數值膨脹（改對數成長＋裝備星級柔化），並微調模式 A 怪血讓全隊 7 人都打得到"
    ]},
    { ver: "v7.6.1", items: [
      "修復 updateTitleScreenUI 漏定義 unlockedCnt 導致啟動報錯與畫面全暗問題",
      "修復首頁切模式 B 時「討伐獵場」與難度副標被模式 A 蓋掉的問題",
      "將客卿呂布的無雙大招移回 executeUltBurstAt 並修復普攻音效鍵名（slash→hit）"
    ]},
    { ver: "v7.6", items: [
      "模式 B 升級「指定刷王討伐獵場」：自選已解鎖魔王／宿敵，精準農對應專武",
      "新增模式 B 三階難度（🟢普通 / 🟣菁英 / 🔴修羅），難度越高持寶率與材料倍率越高",
      "👹 開放客卿武將「鬼神・呂布」參戰：擊敗宿敵呂布即解鎖，魏蜀吳三國皆可招募並揮舞方天鬼神戟"
    ]},
    { ver: "v7.5.2", items: ["完整補回 v7.5 誤刪之 hasTrophy / applyBurn / triggerFireDetonate / applyCurse 四支核心函式"] },
    { ver: "v7.5.1", items: [
      "修正其他玩家 localWipeTs=0 無法觸發全體重置的問題（並防止新訪客誤重整）",
      "補上開機與切回前景（30s 冷卻）自動檢查雲端 wipeTs",
      "開發者清空補帶 clientTs 並加自我重置吸收旗標，避免自己被清兩次"
    ]},
    { ver: "v7.5", items: [
      "改名《犬國無雙》，首頁極簡放大＋增強模式 B 招兵主按鈕",
      "模式 A 改 12 波＋三線輪替（回字 / Y字雙匯 / X字交叉）",
      "雙軌養成：花💰升等級 Lv.1~5 × 打怪升 5 階軍階帶兵（末階金甲親衛）",
      "親衛遇王驚慌亂竄＋📣穩定軍心（取代陣法）；潛行怪 148px 或末段 22% 現身",
      "A 模式低彩蛋掉裝專責解鎖、B 模式持寶王 10% 刷裝；局外資源大幅收緊",
      "無雙改貝茲弧線繞切／法師躍起空降＋智能鎖敵",
      "主公改名覆蓋舊名；過關自動登榜；隱藏開發者後台（版號連點 5 下）"
    ]},
    { ver: "v7.4", items: ["折疊螢幕展開全景視野優化；無雙水墨圖騰拉亮拉大", "反隱重製（破妄脈衝＋近戰撞破）；A 模式君主改主動戰術 Buff", "三國史實＋犬梗互動事件（外送餵飯、東風炸毛）", "B 模式 90 怪狂潮強化"] },
    { ver: "v7.3", items: ["實景對話氣泡浮於君主與外送狗仔頭上；修復模式 B 誤顯提前波次", "B 模式 6 戰將全開＋盾槍弓協同 AI＋敵軍多路戰法"] },
    { ver: "v7.2", items: ["四軌獨立通知；A 模式四大職責分家與 3→7 擴編；衝鋒/齊射軍令"] },
    { ver: "v7.1", items: ["修復小兵與妖獸無圖問題；三維負重專武＋殘片玄鐵系統"] },
    { ver: "v7.0", items: ["實裝全套 70+ 張水墨 2.5D 模型、封頂神化皮與無雙圖騰"] }
  ];

  const EXP_TABLE = [0, 80, 175, 305, 470, 680, 940, 1260, 1650, 2150, 999999];

  // =========================================================
  // 圖片分類路徑對應表（優先讀 assets/heroes/...，找不到自動退回根目錄！）
  // =========================================================
  const SPRITE_PATHS = {
    // 蜀漢 7 將（初階 ＋ 封頂神化）
    liubei: "assets/heroes/shu/liubei",         liubei_max: "assets/heroes/shu/liubei_max",
    guanyu: "assets/heroes/shu/guanyu",         guanyu_max: "assets/heroes/shu/guanyu_max",
    zhangfei: "assets/heroes/shu/zhangfei",     zhangfei_max: "assets/heroes/shu/zhangfei_max",
    zhaoyun: "assets/heroes/shu/zhaoyun",       zhaoyun_max: "assets/heroes/shu/zhaoyun_max",
    machao: "assets/heroes/shu/machao",         machao_max: "assets/heroes/shu/machao_max",
    huangzhong: "assets/heroes/shu/huangzhong", huangzhong_max: "assets/heroes/shu/huangzhong_max",
    zhuge: "assets/heroes/shu/zhuge",           zhuge_max: "assets/heroes/shu/zhuge_max",
    // 曹魏 7 將（初階 ＋ 封頂神化）
    caocao: "assets/heroes/wei/caocao",         caocao_max: "assets/heroes/wei/caocao_max",
    dianwei: "assets/heroes/wei/dianwei",       dianwei_max: "assets/heroes/wei/dianwei_max",
    xuchu: "assets/heroes/wei/xuchu",           xuchu_max: "assets/heroes/wei/xuchu_max",
    xiahoudun: "assets/heroes/wei/xiahoudun",   xiahoudun_max: "assets/heroes/wei/xiahoudun_max",
    zhangliao: "assets/heroes/wei/zhangliao",   zhangliao_max: "assets/heroes/wei/zhangliao_max",
    simayi: "assets/heroes/wei/simayi",         simayi_max: "assets/heroes/wei/simayi_max",
    guojia: "assets/heroes/wei/guojia",         guojia_max: "assets/heroes/wei/guojia_max",
    // 東吳 7 將（初階 ＋ 封頂神化）
    sunquan: "assets/heroes/wu/sunquan",               sunquan_max: "assets/heroes/wu/sunquan_max",
    zhouyu: "assets/heroes/wu/zhouyu",                 zhouyu_max: "assets/heroes/wu/zhouyu_max",
    luxun: "assets/heroes/wu/luxun",                   luxun_max: "assets/heroes/wu/luxun_max",
    lumeng: "assets/heroes/wu/lumeng",                 lumeng_max: "assets/heroes/wu/lumeng_max",
    ganning: "assets/heroes/wu/ganning",               ganning_max: "assets/heroes/wu/ganning_max",
    taishici: "assets/heroes/wu/taishici",             taishici_max: "assets/heroes/wu/taishici_max",
    sunshangxiang: "assets/heroes/wu/sunshangxiang",   sunshangxiang_max: "assets/heroes/wu/sunshangxiang_max",
    // 中立宿敵 & 三營 1/3/5 階犬兵
    lubu: "assets/heroes/neutral/lubu",                lubu_max: "assets/heroes/neutral/lubu_max",
    demon_guanyu: "assets/heroes/neutral/demon_guanyu", demon_guanyu_max: "assets/heroes/neutral/demon_guanyu_max",
    soldier_shield: "assets/heroes/neutral/soldier_shield",
    soldier_shield_t3: "assets/heroes/neutral/soldier_shield_t3",
    soldier_shield_t5: "assets/heroes/neutral/soldier_shield_t5",
    soldier_spear: "assets/heroes/neutral/soldier_spear",
    soldier_spear_t3: "assets/heroes/neutral/soldier_spear_t3",
    soldier_spear_t5: "assets/heroes/neutral/soldier_spear_t5",
    soldier_archer: "assets/heroes/neutral/soldier_archer",
    soldier_archer_t3: "assets/heroes/neutral/soldier_archer_t3",
    soldier_archer_t5: "assets/heroes/neutral/soldier_archer_t5",
    // 三大魔王覺醒型態
    boss_bear_max: "assets/enemies/boss_bear_max",
    boss_tiger_max: "assets/enemies/boss_tiger_max",
    boss_dragon_max: "assets/enemies/boss_dragon_max",
    // 模式 B 三國專屬角鬥場底圖
    arena_peach: "assets/maps/arena_peach",
    arena_guandu: "assets/maps/arena_guandu",
    arena_redcliff: "assets/maps/arena_redcliff",
    // 場景物件：君主帥座・祭壇・戰鼓・搞笑事件
    chair_shu: "assets/props/chair_shu",
    chair_wei: "assets/props/chair_wei",
    chair_wu: "assets/props/chair_wu",
    prop_altar: "assets/props/prop_altar",
    prop_drum: "assets/props/prop_drum",
    event_delivery: "assets/props/event_delivery",
    event_bone: "assets/props/event_bone",
    event_dryer: "assets/props/event_dryer",
    event_camera: "assets/props/event_camera",
    // 無雙大招水墨圖騰
    vfx_dragon: "assets/vfx/vfx_dragon",
    vfx_bagua: "assets/vfx/vfx_bagua",
    vfx_phoenix: "assets/vfx/vfx_phoenix",
    vfx_asura: "assets/vfx/vfx_asura",
    // 神兵武器・坐騎・兵法・貨幣材料（28件）
    wpn_guandao: "assets/items/wpn_guandao",
    wpn_halberd: "assets/items/wpn_halberd",
    wpn_demonguandao: "assets/items/wpn_demonguandao",
    wpn_zhugefan: "assets/items/wpn_zhugefan",
    wpn_zhouyufan: "assets/items/wpn_zhouyufan",
    wpn_serpentspear: "assets/items/wpn_serpentspear",
    wpn_frostslips: "assets/items/wpn_frostslips",
    wpn_dragonbow: "assets/items/wpn_dragonbow",
    wpn_jadeseal: "assets/items/wpn_jadeseal",
    wpn_silverspear: "assets/items/wpn_silverspear",
    wpn_cleaver: "assets/items/wpn_cleaver",
    wpn_liubeiswords: "assets/items/wpn_liubeiswords",
    wpn_caocaosword: "assets/items/wpn_caocaosword",
    wpn_sunquansword: "assets/items/wpn_sunquansword",
    wpn_xuchuhammer: "assets/items/wpn_xuchuhammer",
    wpn_ssxwheels: "assets/items/wpn_ssxwheels",
    wpn_luxunswords: "assets/items/wpn_luxunswords",
    wpn_simayifan: "assets/items/wpn_simayifan",
    wpn_dianweihalberds: "assets/items/wpn_dianweihalberds",
    wpn_zhaoyunspear: "assets/items/wpn_zhaoyunspear",
    wpn_machaospear: "assets/items/wpn_machaospear",
    wpn_zhangliaodao: "assets/items/wpn_zhangliaodao",
    wpn_lumengmodao: "assets/items/wpn_lumengmodao",
    wpn_xiahoudun: "assets/items/wpn_xiahoudun",
    wpn_ganningblade: "assets/items/wpn_ganningblade",
    wpn_taishicibow: "assets/items/wpn_taishicibow",
    mat_soul: "assets/items/mat_soul",
    ico_kit_arrows: "assets/items/ico_kit_arrows",
    ico_kit_freeze: "assets/items/ico_kit_freeze",
    ico_kit_fire: "assets/items/ico_kit_fire",
    ico_tac_charge: "assets/items/ico_tac_charge",
    ico_tac_volley: "assets/items/ico_tac_volley",
    ico_tac_shield: "assets/items/ico_tac_shield",
    ico_hud_hp: "assets/items/ico_hud_hp",
    ico_hud_wave: "assets/items/ico_hud_wave",
    ico_hud_dog: "assets/items/ico_hud_dog",
    ico_w_clear: "assets/items/ico_w_clear",
    ico_w_wind: "assets/items/ico_w_wind",
    ico_w_storm: "assets/items/ico_w_storm",
    ico_w_sun: "assets/items/ico_w_sun",
    ico_w_frost: "assets/items/ico_w_frost",
    ico_menu_battle: "assets/items/ico_menu_battle",
    ico_menu_map: "assets/items/ico_menu_map",
    ico_menu_trophy: "assets/items/ico_menu_trophy",
    ico_menu_codex: "assets/items/ico_menu_codex",
    ico_menu_lord: "assets/items/ico_menu_lord",
    ico_act_ult: "assets/items/ico_act_ult",
    ico_act_bond: "assets/items/ico_act_bond",
    ico_act_upgrade: "assets/items/ico_act_upgrade",
    mount_chitu: "assets/items/mount_chitu",
    mount_jueying: "assets/items/mount_jueying",
    mount_dilu: "assets/items/mount_dilu",
    mount_feidian: "assets/items/mount_feidian",
    mount_xiliang: "assets/items/mount_xiliang",
    mount_wuzhui: "assets/items/mount_wuzhui",
    book_bagua: "assets/items/book_bagua",
    book_suntzu: "assets/items/book_suntzu",
    book_taiping: "assets/items/book_taiping",
    book_firecamp: "assets/items/book_firecamp",
    book_wolfgaze: "assets/items/book_wolfgaze",
    book_mengde: "assets/items/book_mengde",
    book_brocadesail: "assets/items/book_brocadesail",
    book_vanguard: "assets/items/book_vanguard",
    mat_coin: "assets/items/mat_coin",
    mat_meat: "assets/items/mat_meat",
    mat_shard: "assets/items/mat_shard",
    mat_iron: "assets/items/mat_iron",
    dog_bone: "assets/items/dog_bone",
    dog_frisbee: "assets/items/dog_frisbee",
    dog_chicken: "assets/items/dog_chicken",
    dog_cone: "assets/items/dog_cone",
    dog_roomba: "assets/items/dog_roomba",
    dog_wagyu: "assets/items/dog_wagyu",
    ui_victory_banner: "assets/items/ui_victory_banner",
    ui_defeat_banner: "assets/items/ui_defeat_banner"
  };

  // =========================================================
  // 魏・蜀・吳 三大陣營定義
  // =========================================================
  const FACTIONS = {
    shu: {
      id: "shu", name: "蜀漢", shortName: "蜀", badge: "🟢 蜀漢",
      color: "#22a86e", accent: "#6df0b4",
      theme: "仁義連攜・五虎破陣",
      desc: "五虎封神合擊・劉備純輔回血・諸葛引雷控場",
      monarch: "liubei", arenaMap: "arena_peach", chairSprite: "chair_shu",
      showcase: ["huangzhong", "zhangfei", "zhuge", "machao", "zhaoyun", "guanyu"],
      heroes: ["liubei", "guanyu", "zhangfei", "zhaoyun", "machao", "huangzhong", "zhuge"]
    },
    wei: {
      id: "wei", name: "曹魏", shortName: "魏", badge: "🔵 曹魏",
      color: "#3b7dd8", accent: "#88c2ff",
      theme: "霸道壓制・冰霜處決",
      desc: "敵負面疊傷・曹操純輔護盾・司馬狼顧真傷",
      monarch: "caocao", arenaMap: "arena_guandu", chairSprite: "chair_wei",
      showcase: ["xuchu", "dianwei", "guojia", "zhangliao", "simayi", "caocao"],
      heroes: ["caocao", "dianwei", "xuchu", "xiahoudun", "zhangliao", "simayi", "guojia"]
    },
    wu: {
      id: "wu", name: "東吳", shortName: "吳", badge: "🔴 東吳",
      color: "#d63e34", accent: "#ff8c75",
      theme: "赤壁火攻・連環引爆",
      desc: "傳火連環炸屏・孫權純輔生財・三都督火海",
      monarch: "sunquan", arenaMap: "arena_redcliff", chairSprite: "chair_wu",
      showcase: ["taishici", "ganning", "lumeng", "sunshangxiang", "luxun", "zhouyu"],
      heroes: ["sunquan", "zhouyu", "luxun", "lumeng", "ganning", "taishici", "sunshangxiang"]
    }
  };

  const RELICS = [
    { id: "r_thunder", icon: "⚡", name: "雷霆萬鈞", stat: "感電引雷／燃燒／詛咒爆發傷害 +60%" },
    { id: "r_meat",    icon: "🍖", name: "豐收獵場", stat: "本局鮮肉掉落量 +50%（帶回局外養角）" },
    { id: "r_rage",    icon: "🔥", name: "怒氣狂潮", stat: "全軍無雙充能速度 +45%" },
    { id: "r_merit",   icon: "🎖️", name: "戰功策勳", stat: "全軍戰功獲取 +55%・親衛更快進階金甲" },
    { id: "r_rich",    icon: "💰", name: "軍餉充盈", stat: "波末利息上限升至 68・立獲 💰95" },
    { id: "r_shred",   icon: "💥", name: "破甲風暴", stat: "對破甲／護盾／燃燒／冰緩敵傷 +30%" },
    { id: "r_haste",   icon: "🌪️", name: "疾風號令", stat: "全軍攻速 +22%・普攻與施法全面提速" },
    { id: "r_swiftmv", icon: "🔄", name: "疾行軍令", stat: "戰中移防免費・移防後攻速爆發 +30%" },
    { id: "r_crit",    icon: "👑", name: "無雙暴走", stat: "全軍暴擊率 +12%・暴擊傷害 +35%" },
    { id: "r_pen",     icon: "🛡️", name: "穿甲神鍛", stat: "全軍物理與法術穿透 +24%・專剋重甲高抗" }
  ];

  // =========================================================
  // 🗡️ v5.1 神兵坐騎兵法裝備系統（原小技能全面移入裝備特技！3格配裝・重複自動升星 ★1~★5）
  // =========================================================
  const EQUIP_SLOTS = [
    { id: "weapon", name: "神兵武器", icon: "🗡️" },
    { id: "mount",  name: "戰場坐騎", icon: "🐎" },
    { id: "book",   name: "兵法秘笈", icon: "📜" }
  ];

  const EQUIPMENTS = {
    // -------------------- ⚔️ 職業通用過渡武器（5件，打到本命前絕不空手！） --------------------
    eq_w_shred: {
      id: "eq_w_shred", reqClass: "melee", img: "wpn_silverspear", slot: "weapon", rarity: "rare", icon: "💎",
      name: "精鋼碎甲槍", stats: { dmgPct: 0.08, ratePct: 0.05 },
      fx: "shield_shred", fxName: "碎盾回怒",
      desc: "近戰通用：碎盾傷害+85%・擊碎護盾回復20%怒氣"
    },
    eq_w_blood: {
      id: "eq_w_blood", reqClass: "melee", img: "wpn_cleaver", slot: "weapon", rarity: "rare", icon: "🩸",
      name: "百煉戰刀", stats: { dmgPct: 0.09 },
      fx: "bleed_frenzy", fxName: "流血狂怒",
      desc: "近戰通用：命中附流血真傷・暴擊攻速短暫飆升"
    },
    eq_w_bow_std: {
      id: "eq_w_bow_std", reqClass: "ranged", img: "wpn_dragonbow", slot: "weapon", rarity: "rare", icon: "🏹",
      name: "精鋼硬弓", stats: { dmgPct: 0.08, rangePct: 0.08 },
      fx: "armor_pen_air", fxName: "穿空勁矢",
      desc: "遠程通用：無視22%物防・對空中飛怪傷害穩定"
    },
    eq_w_fan_std: {
      id: "eq_w_fan_std", reqClass: "mage", img: "wpn_zhugefan", slot: "weapon", rarity: "rare", icon: "🪶",
      name: "青竹軍師扇", stats: { dmgPct: 0.07, rangePct: 0.06, ratePct: 0.05 },
      fx: "frost_zone", fxName: "清風控場",
      desc: "法師通用：命中展開微寒緩速區並削弱雙抗"
    },
    eq_w_jade: {
      id: "eq_w_jade", reqClass: "monarch", img: "wpn_jadeseal", slot: "weapon", rarity: "epic", icon: "💚",
      name: "傳國翡翠璽", stats: { healPct: 0.22, hpPct: 0.12 },
      fx: "monarch_double", fxName: "仁心妙手",
      desc: "主公通用：單次多奶1名友軍・急救復活加速2倍"
    },

    // -------------------- 🟢 蜀漢 7 位武將本命專武（一人一把，絕不共用！） --------------------
    eq_w_liubei: {
      id: "eq_w_liubei", reqClass: "monarch", reqStat: { key: "ldr", val: 84 }, sigHero: ["liubei"], img: "wpn_liubeiswords", slot: "weapon", rarity: "legend", icon: "👑",
      name: "雌雄雙股劍", stats: { healPct: 0.28, hpPct: 0.14, ragePct: 0.16 },
      fx: "monarch_double", fxName: "仁德雙劍",
      desc: "劉備本命：多奶1將且全軍光環集怒加速・急救翻倍"
    },
    eq_w_dragonwave: {
      id: "eq_w_dragonwave", reqClass: "melee", reqStat: { key: "str", val: 84 }, sigHero: ["guanyu"], img: "wpn_guandao", slot: "weapon", rarity: "legend", icon: "🐉",
      name: "青龍真焰刀", stats: { dmgPct: 0.15, crit: 0.04 },
      fx: "dragon_wave", fxName: "青龍刀浪",
      desc: "關羽本命：每3擊斬出220px翡翠真傷刀浪＋雙破甲"
    },
    eq_w_serpent: {
      id: "eq_w_serpent", reqClass: "melee", reqStat: { key: "str", val: 84 }, sigHero: ["zhangfei"], img: "wpn_serpentspear", slot: "weapon", rarity: "legend", icon: "🌋",
      name: "丈八赤焰矛", stats: { dmgPct: 0.14, hpPct: 0.10 },
      fx: "lava_zone", fxName: "裂地岩漿",
      desc: "張飛本命：命中留3.5s灼熱岩漿真傷區＋100%封療反噬"
    },
    eq_w_zhaoyun: {
      id: "eq_w_zhaoyun", reqClass: "melee", reqStat: { key: "str", val: 80 }, sigHero: ["zhaoyun"], img: "wpn_zhaoyunspear", slot: "weapon", rarity: "legend", icon: "⚡",
      name: "龍膽亮銀槍", stats: { dmgPct: 0.12, ratePct: 0.10, crit: 0.05 },
      fx: "shield_shred", fxName: "七進碎盾",
      desc: "趙雲本命：碎盾傷害+110%・破盾立回25%無雙怒氣"
    },
    eq_w_machao: {
      id: "eq_w_machao", reqClass: "melee", reqStat: { key: "str", val: 82 }, sigHero: ["machao"], img: "wpn_machaospear", slot: "weapon", rarity: "legend", icon: "🐎",
      name: "虎頭湛金槍", stats: { dmgPct: 0.16, critMult: 0.22 },
      fx: "armor_pen_air", fxName: "神威破甲",
      desc: "馬超本命：無視28%物防・對頭目與重甲必暴重刺"
    },
    eq_w_pierce: {
      id: "eq_w_pierce", reqClass: "ranged", reqStat: { key: "str", val: 78 }, sigHero: ["huangzhong"], img: "wpn_dragonbow", slot: "weapon", rarity: "legend", icon: "🏹",
      name: "養由基神弓", stats: { dmgPct: 0.14, rangePct: 0.12, crit: 0.05 },
      fx: "armor_pen_air", fxName: "穿楊破甲",
      desc: "黃忠本命：無視28%物防・對空中與頭目必暴擊"
    },
    eq_w_feather: {
      id: "eq_w_feather", reqClass: "mage", reqStat: { key: "int", val: 84 }, sigHero: ["zhuge"], img: "wpn_zhugefan", slot: "weapon", rarity: "legend", icon: "⚡",
      name: "諸葛天雷扇", stats: { dmgPct: 0.13, rangePct: 0.10 },
      fx: "starfall", fxName: "星落天劫",
      desc: "諸葛亮本命：永久全距👁️真視＋破隱增傷・每3擊喚星隕天雷"
    },

    // -------------------- 🔵 曹魏 7 位武將本命專武（一人一把！） --------------------
    eq_w_caocao: {
      id: "eq_w_caocao", reqClass: "monarch", reqStat: { key: "ldr", val: 84 }, sigHero: ["caocao"], img: "wpn_caocaosword", slot: "weapon", rarity: "legend", icon: "🗡️",
      name: "倚天鎮嶽劍", stats: { healPct: 0.26, hpPct: 0.14, dmgRed: 0.06 },
      fx: "monarch_double", fxName: "魏武霸劍",
      desc: "曹操本命：多護1將厚盾並強化全軍暴擊光環・急救翻倍"
    },
    eq_w_dianwei: {
      id: "eq_w_dianwei", reqClass: "melee", reqStat: { key: "str", val: 86 }, sigHero: ["dianwei"], img: "wpn_dianweihalberds", slot: "weapon", rarity: "legend", icon: "🪓",
      name: "古之惡來雙戟", stats: { dmgPct: 0.14, hpPct: 0.12, ratePct: 0.06 },
      fx: "bleed_frenzy", fxName: "惡來血舞",
      desc: "典韋本命：命中附流血真傷・暴擊觸發極速雙戟狂怒"
    },
    eq_w_xuchu: {
      id: "eq_w_xuchu", reqClass: "melee", reqStat: { key: "str", val: 86 }, sigHero: ["xuchu"], img: "wpn_xuchuhammer", slot: "weapon", rarity: "legend", icon: "🔨",
      name: "虎癡碎山錘", stats: { dmgPct: 0.15, hpPct: 0.14 },
      fx: "lava_zone", fxName: "震嶽焦土",
      desc: "許褚本命：重錘震出3.5s灼熱焦土真傷區＋100%封療"
    },
    eq_w_xiahoudun: {
      id: "eq_w_xiahoudun", reqClass: "melee", reqStat: { key: "str", val: 82 }, sigHero: ["xiahoudun"], img: "wpn_xiahoudun", slot: "weapon", rarity: "legend", icon: "🩸",
      name: "剛烈麒麟刀", stats: { dmgPct: 0.16, crit: 0.06 },
      fx: "bleed_frenzy", fxName: "拔矢剛烈",
      desc: "夏侯惇本命：剛烈斬附重度流血真傷・暴擊攻速激增"
    },
    eq_w_zhangliao: {
      id: "eq_w_zhangliao", reqClass: "melee", reqStat: { key: "str", val: 80 }, sigHero: ["zhangliao"], img: "wpn_zhangliaodao", slot: "weapon", rarity: "legend", icon: "⚡",
      name: "黃龍鉤鐮刀", stats: { dmgPct: 0.12, ratePct: 0.10, crit: 0.05 },
      fx: "shield_shred", fxName: "逍遙碎陣",
      desc: "張遼本命：碎盾傷+110%・破盾回怒25%連斬不斷"
    },
    eq_w_simayi: {
      id: "eq_w_simayi", reqClass: "mage", reqStat: { key: "int", val: 84 }, sigHero: ["simayi"], img: "wpn_simayifan", slot: "weapon", rarity: "legend", icon: "🌑",
      name: "冢虎玄陰扇", stats: { dmgPct: 0.13, rangePct: 0.10 },
      fx: "shadow_curse", fxName: "狼顧玄陰",
      desc: "司馬懿本命：命中掛暗影詛咒持續真傷・敵亡傳染2名"
    },
    eq_w_frost: {
      id: "eq_w_frost", reqClass: "mage", reqStat: { key: "int", val: 82 }, sigHero: ["guojia"], img: "wpn_frostslips", slot: "weapon", rarity: "legend", icon: "❄️",
      name: "寒冰鬼才簡", stats: { dmgPct: 0.11, ratePct: 0.08, rangePct: 0.08 },
      fx: "frost_zone", fxName: "極寒領域",
      desc: "郭嘉本命：命中留4s寒冰領域（緩48%＋易傷・每3擊凍結）"
    },

    // -------------------- 🔴 東吳 7 位武將本命專武（一人一把！） --------------------
    eq_w_sunquan: {
      id: "eq_w_sunquan", reqClass: "monarch", reqStat: { key: "ldr", val: 84 }, sigHero: ["sunquan"], img: "wpn_sunquansword", slot: "weapon", rarity: "legend", icon: "⚔️",
      name: "古錠碧水劍", stats: { healPct: 0.26, hpPct: 0.14, ratePct: 0.08 },
      fx: "monarch_double", fxName: "江東碧劍",
      desc: "孫權本命：多護1將並大幅加速急救復活・光環增益更強"
    },
    eq_w_firefan: {
      id: "eq_w_firefan", reqClass: "mage", reqStat: { key: "int", val: 84 }, sigHero: ["zhouyu"], img: "wpn_zhouyufan", slot: "weapon", rarity: "legend", icon: "🔥",
      name: "赤壁烈焰扇", stats: { dmgPct: 0.14, rangePct: 0.08 },
      fx: "fire_spread", fxName: "赤壁傳火",
      desc: "周瑜本命：命中點燃並傳火・燃燒敵死後原地烈焰爆炸"
    },
    eq_w_luxun: {
      id: "eq_w_luxun", reqClass: "mage", reqStat: { key: "int", val: 82 }, sigHero: ["luxun"], img: "wpn_luxunswords", slot: "weapon", rarity: "legend", icon: "💥",
      name: "燕尾連營雙劍", stats: { dmgPct: 0.14, ratePct: 0.08 },
      fx: "fire_detonate", fxName: "火燒連營",
      desc: "陸遜本命：攻擊著火敵人直接觸發範圍真傷連環大爆！"
    },
    eq_w_lumeng: {
      id: "eq_w_lumeng", reqClass: "melee", reqStat: { key: "str", val: 78 }, sigHero: ["lumeng"], img: "wpn_lumengmodao", slot: "weapon", rarity: "legend", icon: "💎",
      name: "白衣渡江陌刀", stats: { dmgPct: 0.15, crit: 0.06 },
      fx: "shield_shred", fxName: "白衣碎盾",
      desc: "呂蒙本命：碎盾傷+110%・破盾立回25%無雙怒氣"
    },
    eq_w_ganning: {
      id: "eq_w_ganning", reqClass: "melee", reqStat: { key: "str", val: 80 }, sigHero: ["ganning"], img: "wpn_ganningblade", slot: "weapon", rarity: "legend", icon: "🏴‍☠️",
      name: "錦帆百翎鋸刀", stats: { dmgPct: 0.13, ratePct: 0.09, crit: 0.05 },
      fx: "bleed_frenzy", fxName: "百騎嗜血",
      desc: "甘寧本命：高速鋸刃掛深層流血・暴擊狂暴連斬"
    },
    eq_w_taishici: {
      id: "eq_w_taishici", reqClass: "ranged", reqStat: { key: "str", val: 80 }, sigHero: ["taishici"], img: "wpn_taishicibow", slot: "weapon", rarity: "legend", icon: "🏹",
      name: "神亭穿雲雙戟弓", stats: { dmgPct: 0.13, ratePct: 0.09, rangePct: 0.10 },
      fx: "armor_pen_air", fxName: "神亭破空",
      desc: "太史慈本命：無視28%物防・對空中與頭目必暴連射"
    },
    eq_w_ssx: {
      id: "eq_w_ssx", reqClass: "ranged", reqStat: { key: "str", val: 76 }, sigHero: ["sunshangxiang"], img: "wpn_ssxwheels", slot: "weapon", rarity: "legend", icon: "🔥",
      name: "日月乾坤火輪", stats: { dmgPct: 0.13, ratePct: 0.09, crit: 0.05 },
      fx: "fire_spread", fxName: "梟姬火輪",
      desc: "孫尚香本命：火輪彈射附帶傳火・敵亡原地引爆烈焰"
    },

    // -------------------- 👹 群雄傳奇本命專武（1件） --------------------
    eq_w_halberd: {
      id: "eq_w_halberd", reqClass: "melee", reqStat: { key: "str", val: 88 }, sigHero: ["lubu"], img: "wpn_halberd", slot: "weapon", rarity: "legend", icon: "👹",
      name: "方天鬼神戟", stats: { dmgPct: 0.17, crit: 0.07 },
      fx: "execute_22", fxName: "鬼神斬殺",
      desc: "呂布本命：小怪血<14%直接斬殺（王/宿敵<6%直斬！）"
    },
    eq_w_demonguandao: {
      id: "eq_w_demonguandao", reqClass: "melee", reqStat: { key: "str", val: 86 }, sigHero: ["demon_guanyu"], img: "wpn_demonguandao", slot: "weapon", rarity: "legend", icon: "🩸",
      name: "魔龍血月偃月刀", stats: { dmgPct: 0.16, crit: 0.06, critMult: 0.18 },
      fx: "bloodmoon_reap", fxName: "血月噬魂",
      desc: "魔關羽本命：擊殺額外+2層血煞魔氣・對殘血與後半段敵斬出猩紅真傷！"
    },

    // -------------------- 🐎 坐騎類（6件） --------------------
    eq_m_chitu: {
      id: "eq_m_chitu", img: "mount_chitu", slot: "mount", rarity: "legend", icon: "🐎",
      name: "赤兔神駒", stats: { ratePct: 0.12, crit: 0.05 },
      fx: "kill_reset", fxName: "單刀連斬",
      desc: "擊殺敵軍立即重置35%攻擊冷卻！收割神駒"
    },
    eq_m_jueying: {
      id: "eq_m_jueying", img: "mount_jueying", slot: "mount", rarity: "epic", icon: "⚡",
      name: "絕影快馬", stats: { ratePct: 0.10, ragePct: 0.16 },
      fx: "double_strike", fxName: "雙龍疾擊",
      desc: "20%機率瞬發額外追擊一次（70%傷害）"
    },
    eq_m_dilu: {
      id: "eq_m_dilu", img: "mount_dilu", slot: "mount", rarity: "epic", icon: "🐴",
      name: "的盧寶馬", stats: { hpPct: 0.16, dmgRed: 0.06 },
      fx: "rival_counter", fxName: "死士反劈",
      desc: "受宿敵攻擊反劈280%真傷・護盾厚度+35%"
    },
    eq_m_zhuafeng: {
      id: "eq_m_zhuafeng", img: "mount_feidian", slot: "mount", rarity: "rare", icon: "🌊",
      name: "爪黃飛電", stats: { dmgPct: 0.07, ratePct: 0.05 },
      fx: "water_kb", fxName: "激流擊退",
      desc: "每3擊激流漩渦擊退敵軍38px並緩速42%"
    },
    eq_m_ironhorse: {
      id: "eq_m_ironhorse", reqClass: "any", reqStat: { key: "str", val: 74 }, img: "mount_xiliang", slot: "mount", rarity: "rare", icon: "🛡️",
      name: "西涼鐵騎", stats: { hpPct: 0.12, dmgPct: 0.06 },
      fx: "stun_break", fxName: "鐵騎震暈",
      desc: "26%機率震暈敵軍0.8s並附65%破甲"
    },
    eq_m_warhorse: {
      id: "eq_m_warhorse", img: "mount_wuzhui", slot: "mount", rarity: "common", icon: "🐴",
      name: "烏騅戰馬", stats: { dmgPct: 0.05, ratePct: 0.04, hpPct: 0.07 },
      fx: "steady_charge", fxName: "穩健奔襲",
      desc: "每4擊對周圍敵人造成一次60%衝鋒餘震"
    },

    // -------------------- 📜 兵法類（8件） --------------------
    eq_b_bagua: {
      id: "eq_b_bagua", img: "book_bagua", slot: "book", rarity: "legend", icon: "☯️",
      name: "八卦陣圖", stats: { dmgPct: 0.09, rangePct: 0.08 },
      fx: "bagua_zone", fxName: "八卦困龍",
      desc: "全將可裝：永久全距👁️真視＋破隱傷+55%・布八卦陣"
    },
    eq_b_sunzi: {
      id: "eq_b_sunzi", img: "book_suntzu", slot: "book", rarity: "legend", icon: "📜",
      name: "孫子兵法", stats: { dmgPct: 0.10, critMult: 0.20, ragePct: 0.18 },
      fx: "auto_rage", fxName: "兵聖蓄勢",
      desc: "戰中每4秒自動額外回復12%無雙怒氣！"
    },
    eq_b_taiping: {
      id: "eq_b_taiping", img: "book_taiping", slot: "book", rarity: "epic", icon: "✨",
      name: "太平要術", stats: { healPct: 0.20, hpPct: 0.14 },
      fx: "global_aura", fxName: "皇威全圖",
      desc: "君主光環與治療覆蓋全圖！每4秒全軍+10%怒"
    },
    eq_b_firebook: {
      id: "eq_b_firebook", img: "book_firecamp", slot: "book", rarity: "epic", icon: "💥",
      name: "連營火攻策", stats: { dmgPct: 0.09 },
      fx: "fire_detonate", fxName: "火燒連營",
      desc: "攻擊著火敵人直接觸發範圍真傷大爆炸！"
    },
    eq_b_shadow: {
      id: "eq_b_shadow", img: "book_wolfgaze", slot: "book", rarity: "epic", icon: "🌑",
      name: "狼顧密卷", stats: { dmgPct: 0.09 },
      fx: "shadow_curse", fxName: "狼顧詛咒",
      desc: "命中掛暗影詛咒持續真傷・敵亡自動傳染2名"
    },
    eq_b_mengde: {
      id: "eq_b_mengde", img: "book_mengde", slot: "book", rarity: "epic", icon: "📘",
      name: "孟德新書", stats: { dmgPct: 0.08, crit: 0.05 },
      fx: "debuff_amp", fxName: "乘勝追擊",
      desc: "對緩速/破甲/暈眩/燃燒/詛咒敵傷+22%"
    },
    eq_b_jinfan: {
      id: "eq_b_jinfan", img: "book_brocadesail", slot: "book", rarity: "rare", icon: "💰",
      name: "錦帆劫營策", stats: { ratePct: 0.05, crit: 0.04 },
      fx: "kill_gold", fxName: "劫營生財",
      desc: "擊殺30%機率額外劫取 +💰1 銅錢（波末+💰10）"
    },
    eq_b_iron: {
      id: "eq_b_iron", img: "book_vanguard", slot: "book", rarity: "common", icon: "🛡️",
      name: "陷陣兵書", stats: { hpPct: 0.12, dmgRed: 0.05 },
      fx: "anti_heal", fxName: "陷陣封療",
      desc: "攻擊附帶85%封療4.5秒・剋制回血妖道"
    },

    // -------------------- 🐾 v9.6 搞笑狗狗奇趣裝備（6件・自帶戰場實景搞笑特效！） --------------------
    eq_b_dog_bone: {
      id: "eq_b_dog_bone", img: "dog_bone", slot: "book", rarity: "rare", icon: "🦴", isDogFun: true,
      name: "戰斧大骨頭", stats: { dmgPct: 0.07, hpPct: 0.09 },
      fx: "dog_bone_frenzy", fxName: "啃骨暴走",
      desc: "狗狗奇趣：15%機率啃骨暴走(頭冒旋轉金骨・攻速+45%・回8%血)"
    },
    eq_b_dog_frisbee: {
      id: "eq_b_dog_frisbee", img: "dog_frisbee", slot: "book", rarity: "epic", icon: "🥏", isDogFun: true,
      name: "超音速飛盤", stats: { ratePct: 0.08, rangePct: 0.07 },
      fx: "dog_frisbee", fxName: "飛盤彈射",
      desc: "狗狗奇趣：每5擊甩出旋轉飛盤4連彈射破甲・沿途友兵興奮加速+30%！"
    },
    eq_b_dog_chicken: {
      id: "eq_b_dog_chicken", img: "dog_chicken", slot: "book", rarity: "epic", icon: "🐔", isDogFun: true,
      name: "鎮魂尖叫雞", stats: { dmgPct: 0.08, crit: 0.04 },
      fx: "dog_chicken", fxName: "嗷嗚震波",
      desc: "狗狗奇趣：隨機彈出尖叫雞擴散魔音環・暈敵1.2s並30%嚇慌敵兵！"
    },
    eq_m_dog_cone: {
      id: "eq_m_dog_cone", img: "dog_cone", slot: "mount", rarity: "epic", icon: "🛸", isDogFun: true,
      name: "恥辱伊莉莎白圈", stats: { hpPct: 0.14, dmgRed: 0.14 },
      fx: "dog_cone", fxName: "防舔反震",
      desc: "狗狗奇趣：自帶防舔防護罩・遭近戰敲擊炸出反震波彈飛並反220%真傷！"
    },
    eq_m_dog_roomba: {
      id: "eq_m_dog_roomba", img: "dog_roomba", slot: "mount", rarity: "epic", icon: "🤖", isDogFun: true,
      name: "掃地機器人", stats: { ratePct: 0.07, hpPct: 0.10 },
      fx: "dog_roomba", fxName: "巡航吸塵",
      desc: "狗狗奇趣：派出迷你掃地機滿場巡航撞怪並吸掉敵彈（偶爾發呆轉圈賣萌）"
    },
    eq_m_dog_wagyu: {
      id: "eq_m_dog_wagyu", img: "dog_wagyu", slot: "mount", rarity: "rare", icon: "🥩", isDogFun: true,
      name: "頂級和牛凍乾", stats: { hpPct: 0.10, ragePct: 0.12 },
      fx: "dog_wagyu", fxName: "聞香狂喜",
      desc: "狗狗奇趣：擊殺機率飄出和牛香氣・我軍士氣+3並替友軍套飽腹護盾！"
    }
  };

  function getEquipDef(id) { return EQUIPMENTS[id] || null; }

  // 🎲 v9.3 路線 B 隨機副詞條池（溫和 4%~14%・四階白/藍/紫/金・依職業部位分池不破壞平衡！）
  const AFFIX_TIERS = {
    common: { id: "common", label: "白", color: "#d8dfd4", weight: 46, score: 1 },
    rare:   { id: "rare",   label: "藍", color: "#6ecbff", weight: 32, score: 2 },
    epic:   { id: "epic",   label: "紫", color: "#d296ff", weight: 16, score: 3 },
    legend: { id: "legend", label: "金", color: "#ffe066", weight: 6,  score: 5 }
  };

  const EQUIP_AFFIX_POOL = {
    dmgPct:    { key: "dmgPct",    name: "攻擊",   ico: "⚔️", vals: { common: 0.04, rare: 0.06, epic: 0.08, legend: 0.11 }, pct: true },
    ratePct:   { key: "ratePct",   name: "攻速",   ico: "⚡", vals: { common: 0.04, rare: 0.06, epic: 0.08, legend: 0.10 }, pct: true },
    crit:      { key: "crit",      name: "暴率",   ico: "💥", vals: { common: 0.02, rare: 0.03, epic: 0.05, legend: 0.07 }, pct: true },
    critMult:  { key: "critMult",  name: "暴傷",   ico: "🔥", vals: { common: 0.08, rare: 0.12, epic: 0.16, legend: 0.22 }, pct: true },
    rangePct:  { key: "rangePct",  name: "射程",   ico: "🎯", vals: { common: 0.04, rare: 0.06, epic: 0.08, legend: 0.11 }, pct: true },
    hpPct:     { key: "hpPct",     name: "血量",   ico: "❤️", vals: { common: 0.06, rare: 0.09, epic: 0.12, legend: 0.16 }, pct: true },
    ragePct:   { key: "ragePct",   name: "集怒",   ico: "🌀", vals: { common: 0.06, rare: 0.09, epic: 0.13, legend: 0.18 }, pct: true },
    bossDmg:   { key: "bossDmg",   name: "對王傷", ico: "👑", vals: { common: 0.05, rare: 0.08, epic: 0.11, legend: 0.15 }, pct: true },
    shieldDmg: { key: "shieldDmg", name: "碎盾傷", ico: "💎", vals: { common: 0.08, rare: 0.12, epic: 0.17, legend: 0.24 }, pct: true },
    burnAmp:   { key: "burnAmp",   name: "對火傷", ico: "🔥", vals: { common: 0.06, rare: 0.09, epic: 0.13, legend: 0.18 }, pct: true },
    debuffAmp: { key: "debuffAmp", name: "對減益", ico: "☠️", vals: { common: 0.05, rare: 0.08, epic: 0.11, legend: 0.15 }, pct: true },
    healPct:   { key: "healPct",   name: "療盾",   ico: "💚", vals: { common: 0.06, rare: 0.10, epic: 0.14, legend: 0.20 }, pct: true }
  };

  function getAffixPoolKeysForEquip(eqDef) {
    if (!eqDef) return ["dmgPct", "ratePct", "hpPct"];
    if (eqDef.slot === "weapon") {
      if (eqDef.reqClass === "monarch") return ["healPct", "hpPct", "ragePct", "rangePct"];
      if (eqDef.reqClass === "mage")    return ["rangePct", "ratePct", "ragePct", "debuffAmp", "burnAmp"];
      if (eqDef.reqClass === "ranged")  return ["dmgPct", "rangePct", "crit", "critMult", "bossDmg", "ratePct"];
      return ["dmgPct", "ratePct", "crit", "critMult", "bossDmg", "shieldDmg", "hpPct"];
    }
    if (eqDef.slot === "mount") return ["ratePct", "hpPct", "ragePct", "crit", "bossDmg", "shieldDmg"];
    return ["dmgPct", "ragePct", "burnAmp", "debuffAmp", "bossDmg", "critMult", "healPct"];
  }

  function rollEquipAffixes(eqDef, diffBias) {
    if (!eqDef) return [];
    const cnt = (eqDef.rarity === "legend" || eqDef.rarity === "epic") ? 2 : 1;
    const keys = [...getAffixPoolKeysForEquip(eqDef)].sort(() => Math.random() - 0.5);
    const chosen = keys.slice(0, cnt);
    const b = diffBias || "normal"; // normal | elite | asura
    const wMap = b === "asura"
      ? { common: 16, rare: 36, epic: 30, legend: 18 }
      : (b === "elite"
        ? { common: 30, rare: 38, epic: 22, legend: 10 }
        : { common: 46, rare: 32, epic: 16, legend: 6 });
    const totW = wMap.common + wMap.rare + wMap.epic + wMap.legend;
    return chosen.map(k => {
      let r = Math.random() * totW;
      let tier = "common";
      for (const tk of ["common", "rare", "epic", "legend"]) {
        r -= wMap[tk];
        if (r <= 0) { tier = tk; break; }
      }
      const meta = EQUIP_AFFIX_POOL[k] || EQUIP_AFFIX_POOL.dmgPct;
      return { key: k, tier, val: meta.vals[tier] };
    });
  }

  function calcAffixScore(affixes) {
    if (!Array.isArray(affixes)) return 0;
    return affixes.reduce((s, a) => s + ((AFFIX_TIERS[a.tier] && AFFIX_TIERS[a.tier].score) || 1) * 10 + Math.round((a.val || 0) * 100), 0);
  }

  function formatAffixSingle(a, resMul) {
    const meta = EQUIP_AFFIX_POOL[a.key];
    if (!meta) return "";
    const v = Math.round((a.val || 0) * (resMul || 1) * 100);
    return `${meta.ico}${meta.name}+${v}%`;
  }

  // =========================================================
  // 💪🧠👑 v7.1 武將基礎三維屬性（達標享「名將共鳴」副詞條 +25%，絕不再做過重懲罰！）
  // =========================================================
  const HERO_ATTRS = {
    liubei:        { cls: "monarch", str: 58, int: 74, ldr: 82 },
    guanyu:        { cls: "melee",   str: 84, int: 68, ldr: 78 },
    zhangfei:      { cls: "melee",   str: 86, int: 46, ldr: 68 },
    zhaoyun:       { cls: "melee",   str: 76, int: 70, ldr: 76 },
    machao:        { cls: "melee",   str: 80, int: 54, ldr: 70 },
    huangzhong:    { cls: "ranged",  str: 78, int: 60, ldr: 68 },
    zhuge:         { cls: "mage",    str: 44, int: 86, ldr: 80 },
    caocao:        { cls: "monarch", str: 66, int: 80, ldr: 84 },
    dianwei:       { cls: "melee",   str: 86, int: 44, ldr: 62 },
    xuchu:         { cls: "melee",   str: 85, int: 45, ldr: 64 },
    xiahoudun:     { cls: "melee",   str: 80, int: 60, ldr: 74 },
    zhangliao:     { cls: "melee",   str: 77, int: 70, ldr: 78 },
    simayi:        { cls: "mage",    str: 52, int: 85, ldr: 80 },
    guojia:        { cls: "mage",    str: 42, int: 84, ldr: 70 },
    sunquan:       { cls: "monarch", str: 62, int: 76, ldr: 82 },
    zhouyu:        { cls: "mage",    str: 62, int: 84, ldr: 80 },
    luxun:         { cls: "mage",    str: 64, int: 82, ldr: 78 },
    lumeng:        { cls: "melee",   str: 74, int: 76, ldr: 76 },
    ganning:       { cls: "melee",   str: 78, int: 58, ldr: 68 },
    taishici:      { cls: "ranged",  str: 78, int: 62, ldr: 70 },
    sunshangxiang: { cls: "ranged",  str: 72, int: 66, ldr: 68 },
    lubu:          { cls: "melee",   str: 90, int: 48, ldr: 72 },
    demon_guanyu:  { cls: "melee",   str: 89, int: 62, ldr: 74 }
  };

  const CLASS_LABELS = { melee: "近戰猛將", ranged: "遠程神射", mage: "軍師法系", monarch: "純輔君主", any: "全職業" };
  const STAT_LABELS = { str: "💪武力", int: "🧠智力", ldr: "👑統帥" };

  function getHeroAttrsAt(heroId, metaLv) {
    const b = HERO_ATTRS[heroId] || { cls: "melee", str: 70, int: 70, ldr: 70 };
    const lvAdd = Math.max(0, (metaLv || 1) - 1);
    const prim = b.cls === "mage" ? "int" : (b.cls === "monarch" ? "ldr" : "str");
    return {
      cls: b.cls,
      str: b.str + lvAdd * (prim === "str" ? 2 : 1),
      int: b.int + lvAdd * (prim === "int" ? 2 : 1),
      ldr: b.ldr + lvAdd * (prim === "ldr" ? 2 : 1)
    };
  }

  // 🌟 v9.3 取消過重懲罰！改為「同職暢裝 100% 基礎屬性、本命專武開 100% 神技＋10%加成、三圍達標副詞條 +25% 共鳴」！
  function evalEquipForHero(eqDef, heroId, metaLv) {
    if (!eqDef) return { allowed: false, reason: "無效裝備", isOverweight: false, resonanceReady: false, affixMul: 1.0, statMul: 0, spdPenalty: 0, isSig: false, hasSigList: false, fxActive: false, fxPower: 0, reqText: "" };
    const attrs = getHeroAttrsAt(heroId, metaLv);
    const reqCls = eqDef.reqClass || "any";
    const allowed = (reqCls === "any" || reqCls === attrs.cls);
    const reason = allowed ? "" : `限${CLASS_LABELS[reqCls] || reqCls}`;

    let resonanceReady = false, reqText = "";
    if (eqDef.reqStat && eqDef.reqStat.key) {
      const k = eqDef.reqStat.key, need = eqDef.reqStat.val;
      const cur = attrs[k] || 0;
      reqText = `共鳴需${STAT_LABELS[k]}${need}`;
      if (cur >= need) resonanceReady = true;
    }

    const hasSigList = Array.isArray(eqDef.sigHero) && eqDef.sigHero.length > 0;
    const isSig = hasSigList ? eqDef.sigHero.includes(heroId) : false;
    // 同職業拿非本命專武一樣能正常用（特技 70%），本命武將拿享 100% 滿效＋白字 +10%！
    const fxActive = allowed;
    const fxPower = !allowed ? 0 : ((eqDef.slot === "weapon" && hasSigList && !isSig) ? 0.70 : 1.0);
    const statMul = !allowed ? 0 : ((eqDef.slot === "weapon" && isSig) ? 1.10 : 1.0);
    const affixMul = resonanceReady ? 1.25 : 1.0;

    return { allowed, reason, isOverweight: false, resonanceReady, affixMul, statMul, spdPenalty: 0, isSig, hasSigList, fxActive, fxPower, reqText, attrs };
  }

  function getEquipStarMul(star) { return 1 + (Math.max(1, star || 1) - 1) * 0.055; }
  function getMetaStatBonus(metaLv) {
    const lv = Math.max(1, Math.min(30, Number(metaLv) || 1));
    const t1 = Math.min(9, lv - 1);
    const t2 = Math.min(10, Math.max(0, lv - 10));
    const t3 = Math.max(0, lv - 20);
    return {
      dmgAdd:  t1 * 0.035 + t2 * 0.020 + t3 * 0.012,
      hpAdd:   t1 * 0.028 + t2 * 0.018 + t3 * 0.012,
      rateAdd: t1 * 0.008 + t2 * 0.005 + t3 * 0.004,
      critAdd: t1 * 0.004 + t2 * 0.002 + t3 * 0.001
    };
  }

  function getEquipImgUrl(eqOrId) { const e = typeof eqOrId === "string" ? EQUIPMENTS[eqOrId] : eqOrId; return (e && e.img && SPRITE_PATHS[e.img]) ? (SPRITE_PATHS[e.img] + ".png?img=980") : ""; }

  // 三大三國犬兵營（模式 B 專用）
  const SOLDIERS = {
    soldier_shield: {
      id: "soldier_shield", name: "重盾犬兵", shortName: "重盾營",
      row: "front", rowLabel: "前排鐵盾", sprite: "soldier_shield",
      cost: 34, singleCost: 34, pairCost: 58, color: "#c9963a", dmgType: "phys",
      maxHp: 660, dmgRed: 0.52, thorns: 0.26,
      dmg: 8, range: 120, meleeReach: 56, rate: 0.54, crit: 0.05, splash: 74, maxTargets: 5, block: 6,
      moveSpeed: 174, idealDist: 42, retreatDist: 0,
      tag: "🛡️ 鐵壁扛傷・嘲諷拉怪",
      commanderHint: "跟隨前排猛將扛線",
      tiers: [
        { tier: 1, name: "木盾新兵", cost: 0,   hpMul: 1.00, dmgMul: 1.00, rateMul: 1.00, rangeMul: 1.00, dmgRed: 0.45, block: 4, stat: "血660・減傷48%・阻擋4敵" },
        { tier: 2, name: "虎賁重盾", cost: 75,  hpMul: 1.45, dmgMul: 1.32, rateMul: 1.10, rangeMul: 1.04, dmgRed: 0.50, block: 5, stat: "血+45%・減傷50%・25%盾擊暈" },
        { tier: 3, name: "白毦鐵衛", cost: 135, hpMul: 1.98, dmgMul: 1.72, rateMul: 1.20, rangeMul: 1.08, dmgRed: 0.55, block: 6, stat: "血+98%・減傷55%・橫掃破甲40%" },
        { tier: 4, name: "陷陣精銳", cost: 210, hpMul: 2.65, dmgMul: 2.20, rateMul: 1.30, rangeMul: 1.12, dmgRed: 0.60, block: 7, stat: "血+165%・減傷60%・附封療60%" },
        { tier: 5, name: "武聖親衛", cost: 310, hpMul: 3.45, dmgMul: 2.80, rateMul: 1.42, rangeMul: 1.15, dmgRed: 0.65, block: 8, stat: "血+245%・減傷65%・強反傷破甲" }
      ]
    },
    soldier_spear: {
      id: "soldier_spear", name: "長槍犬兵", shortName: "長槍營",
      row: "mid", rowLabel: "中距刺殺", sprite: "soldier_spear",
      cost: 38, singleCost: 38, pairCost: 64, color: "#d65a3a", dmgType: "phys",
      maxHp: 225, dmgRed: 0.18, thorns: 0,
      dmg: 40, range: 168, meleeReach: 145, rate: 1.02, crit: 0.18, pierce: 2, block: 0,
      moveSpeed: 178, idealDist: 105, retreatDist: 65,
      tag: "⚔️ 高攻脆皮・貫穿破盾",
      commanderHint: "跟隨中排突擊武將",
      tiers: [
        { tier: 1, name: "竹槍步卒", cost: 0,   hpMul: 1.00, dmgMul: 1.00, rateMul: 1.00, rangeMul: 1.00, pierce: 2, stat: "高攻貫穿2敵・破盾+40%" },
        { tier: 2, name: "赤纓長槍", cost: 85,  hpMul: 1.30, dmgMul: 1.44, rateMul: 1.14, rangeMul: 1.05, pierce: 3, stat: "攻+44%・貫穿3敵・破盾+75%" },
        { tier: 3, name: "龍膽槍騎", cost: 150, hpMul: 1.65, dmgMul: 1.98, rateMul: 1.28, rangeMul: 1.10, pierce: 4, stat: "攻+98%・貫穿4敵・無視45%防" },
        { tier: 4, name: "無當破甲", cost: 230, hpMul: 2.05, dmgMul: 2.65, rateMul: 1.40, rangeMul: 1.14, pierce: 5, stat: "攻+165%・暴率+15%・貫穿5敵" },
        { tier: 5, name: "無雙神槍", cost: 330, hpMul: 2.50, dmgMul: 3.45, rateMul: 1.54, rangeMul: 1.18, pierce: 6, stat: "攻+245%・30%機率雙連穿刺" }
      ]
    },
    soldier_archer: {
      id: "soldier_archer", name: "弓弩犬兵", shortName: "弓弩營",
      row: "back", rowLabel: "遠距齊射", sprite: "soldier_archer",
      cost: 38, singleCost: 38, pairCost: 64, color: "#3b92c9", dmgType: "phys",
      maxHp: 88, dmgRed: 0.02, thorns: 0,
      dmg: 45, range: 475, meleeReach: 450, rate: 0.96, crit: 0.25, multiShot: 1, block: 0,
      moveSpeed: 198, idealDist: 380, retreatDist: 255,
      tag: "🏹 遠距玻璃砲・防空反隱",
      commanderHint: "跟隨遠程軍師齊射",
      tiers: [
        { tier: 1, name: "獵弓犬兵", cost: 0,   hpMul: 1.00, dmgMul: 1.00, rateMul: 1.00, rangeMul: 1.00, multiShot: 1, stat: "超遠拉打・優先擊落飛怪" },
        { tier: 2, name: "連弩營兵", cost: 85,  hpMul: 1.25, dmgMul: 1.40, rateMul: 1.14, rangeMul: 1.05, multiShot: 2, stat: "雙箭齊射・緩速25%" },
        { tier: 3, name: "諸葛神弩", cost: 150, hpMul: 1.55, dmgMul: 1.92, rateMul: 1.26, rangeMul: 1.10, multiShot: 3, stat: "三發火箭濺射・永久👁️反隱" },
        { tier: 4, name: "奇門火矢", cost: 230, hpMul: 1.90, dmgMul: 2.55, rateMul: 1.38, rangeMul: 1.14, multiShot: 3, stat: "三箭爆炎・附易傷25%" },
        { tier: 5, name: "八陣天弓", cost: 330, hpMul: 2.30, dmgMul: 3.30, rateMul: 1.50, rangeMul: 1.18, multiShot: 4, stat: "四箭齊發・對空傷害+60%" }
      ]
    }
  };

  // =========================================================
  // 魏・蜀・吳 三大陣營 21 位犬武將（三位君主為【純輔助・絕不攻擊】！）
  // =========================================================
  const HEROES = {
    // -------------------- 🟢 蜀漢 7 將 --------------------
    liubei: {
      id: "liubei", faction: "shu", isSupport: true,
      name: "劉備", fullName: "薩摩耶・劉備",
      row: "back", rowLabel: "💚 純輔助君主", sprite: "liubei",
      maxHp: 960, dmgRed: 0.28, moveSpeed: 150, idealDist: 230, retreatDist: 145,
      tag: "💚 純輔不攻・仁德回血護盾光環",
      tdTag: "💚 戰術輔｜A模式主動灌怒+懸賞金・遇宿敵才切急救",
      commanderBuff: "純輔助君主：不攻擊，提供仁德光環＋持續回血護盾＋急拉負傷隊友",
      ult: { name: "仁德天降", stat: "[全軍急救] 全員滿血＋拉起負傷・攻+40%・+💰55" },
      ults: {
        A: { name: "仁德天降", stat: "[🌊清兵技] 全員滿血＋拉起負傷・攻+40%・+💰55" },
        B: { name: "漢帝討逆令", stat: "[👑打王技] 全軍厚盾＋攻+55%速+30%・補40%怒" }
      },
      cost: 100, color: "#e09f24", block: 0,
      dmg: 0, healAmt: 165, shieldAmt: 130, range: 295, rate: 0.46, crit: 0, auraAtk: 0.24, auraSpd: 0.16, goldBonus: 1, dmgType: "support",
      skills: {
        3: { A: { name: "仁德盛世", stat: "光環+40%攻/26%速・單次奶2友軍" }, B: { name: "漢室財庫", stat: "光環殺敵+💰2・波末發放+💰55" } },
        6: { A: { name: "桃園戰鼓", stat: "光環暴+16%・怒氣充能+35%" },       B: { name: "仁心妙手", stat: "奶量護盾+60%・急救復活加速2倍" } },
        9: { A: { name: "昭烈皇威", stat: "光環覆蓋全圖！攻+48%速+32%" },     B: { name: "萬民歸心", stat: "每4秒注全圖+12%怒・經驗+60%" } }
      }
    },
    guanyu: {
      id: "guanyu", faction: "shu",
      name: "關羽", fullName: "灰貴賓・關羽",
      row: "front", rowLabel: "🐯 五虎・破陣", sprite: "guanyu",
      maxHp: 1450, dmgRed: 0.45, moveSpeed: 156, idealDist: 52, retreatDist: 0,
      tag: "🐉 武聖雙破・每3擊青龍刀氣", tdTag: "🐉 橫掃雙破甲・每3擊青龍刀氣",
      commanderBuff: "率領🛡️重盾營：血+30%・攻+30%・阻擋+1",
      ult: { name: "青龍偃月破", stat: "[衝陣清場] 殺入敵群 460%真傷・雙破" },
      ults: {
        A: { name: "青龍偃月破", stat: "[🌊清兵技] 殺入敵群 460%真傷・雙破" },
        B: { name: "單騎武聖斬", stat: "[👑打王技] 飛斬頭目 1050%真傷・暈1.8s" }
      },
      cost: 110, color: "#22a86e", block: 6,
      dmg: 68, range: 205, rate: 0.67, crit: 0.20, splash: 92, maxTargets: 6, armorBreak: 0, dmgType: "phys",
      skills: {
        3: { A: { name: "溫酒斬華雄", stat: "對>70%血敵必2.4倍暴斬" },         B: { name: "刮骨破堅",   stat: "雙破75%/50%・敵易傷+20%" } },
        6: { A: { name: "青龍真焰波", stat: "青龍改真傷＋射出貫穿刀浪" },       B: { name: "水淹七軍",   stat: "刀氣激流緩45%並擊退敵軍" } },
        9: { A: { name: "單刀赴會",   stat: "擊殺敵人立即重置30%攻速CD" },      B: { name: "武聖降臨",   stat: "每2擊大刀氣・掃中強制破隱" } }
      }
    },
    zhangfei: {
      id: "zhangfei", faction: "shu",
      name: "張飛", fullName: "柴犬・張飛",
      row: "front", rowLabel: "🐯 五虎・重控", sprite: "zhangfei",
      maxHp: 1620, dmgRed: 0.50, moveSpeed: 152, idealDist: 46, retreatDist: 0,
      tag: "💥 震地群暈・封療兼灼地", tdTag: "💥 震地群暈・封療反噬兼裂地火",
      commanderBuff: "率領🛡️重盾營：血+35%・封療60%・暈率+15%",
      ult: { name: "長坂斷橋吼", stat: "[衝陣清場] 躍入敵陣震暈1.8s・破隱封療" },
      ults: {
        A: { name: "長坂斷橋吼", stat: "[🌊清兵技] 躍入敵陣震暈1.8s・破隱封療" },
        B: { name: "萬夫裂地吼", stat: "[👑打王技] 猛砸頭目 700%真傷・封療8s" }
      },
      cost: 110, color: "#d94b2b", block: 7,
      dmg: 56, range: 192, rate: 0.54, crit: 0.12, splash: 92, maxTargets: 6, stunChance: 0.28, antiHeal: 0.80, dmgType: "phys",
      skills: {
        3: { A: { name: "長坂咆哮",   stat: "每4擊全場怒吼擊退+破隱+暈" },      B: { name: "丈八血矛",   stat: "範圍+25%・100%封療並反噬奶量" } },
        6: { A: { name: "赤墨裂地火", stat: "砸出3.5秒灼熱裂地岩漿真傷區" },     B: { name: "當陽重壓",   stat: "緩42%・暈眩敵受全隊傷+30%" } },
        9: { A: { name: "萬夫莫敵",   stat: "打暈緩敵+75%・震暈爆二次餘震" },    B: { name: "酒豪狂怒",   stat: "速+25%・每砸1敵額外回1.5%怒" } }
      }
    },
    zhaoyun: {
      id: "zhaoyun", faction: "shu",
      name: "趙雲", fullName: "黃金獵犬・趙雲",
      row: "mid", rowLabel: "🐯 五虎・銀槍", sprite: "zhaoyun",
      maxHp: 960, dmgRed: 0.28, moveSpeed: 170, idealDist: 132, retreatDist: 76,
      tag: "⚡ 連刺疊速・貫穿專碎厚盾", tdTag: "⚡ 連刺疊速・貫穿專碎厚盾",
      commanderBuff: "率領⚔️長槍營：攻速+25%・破盾+50%・貫穿+1",
      ult: { name: "七進七出", stat: "[衝陣清場] 穿梭怪群連刺・5.5秒狂速" },
      ults: {
        A: { name: "七進七出", stat: "[🌊清兵技] 穿梭怪群連刺・5.5秒狂速" },
        B: { name: "龍膽破王槍", stat: "[👑打王技] 衝臉頭目 5 連刺 920%・碎盾" }
      },
      cost: 105, color: "#3888db", block: 2,
      dmg: 50, range: 235, rate: 1.29, crit: 0.18, pierce: 4, dmgType: "phys",
      skills: {
        3: { A: { name: "百鳥朝鳳", stat: "每4擊化出扇形3道銀槍虛影" },         B: { name: "銀槍碎甲", stat: "碎盾+120%・破盾立回25%怒" } },
        6: { A: { name: "七進幻影", stat: "連刺5層喚分身補刺65%傷" },           B: { name: "龍鳴穿雲", stat: "程+16%・易傷+35%・疊速上限16" } },
        9: { A: { name: "雙龍貫日", stat: "35%瞬發二連刺＋附30%雷傷" },         B: { name: "常山神將", stat: "暴率+25%・貫穿距離+40%" } }
      }
    },
    machao: {
      id: "machao", faction: "shu",
      name: "馬超", fullName: "哈士奇・馬超",
      row: "mid", rowLabel: "🐯 五虎・銀騎", sprite: "machao",
      maxHp: 1120, dmgRed: 0.34, moveSpeed: 176, idealDist: 112, retreatDist: 56,
      tag: "🐺 西涼銀槍・狂暴衝鋒破甲擊退", tdTag: "🐺 高爆發銀槍貫穿・附帶擊退與破甲",
      commanderBuff: "率領⚔️長槍營：攻+28%・暴+12%・擊退壓制",
      ult: { name: "西涼鐵騎破", stat: "[衝陣清場] 鐵騎踏破敵群 520%真傷＋大擊退" },
      ults: {
        A: { name: "西涼鐵騎破", stat: "[🌊清兵技] 鐵騎踏破敵群 520%真傷＋大擊退" },
        B: { name: "神威天將槍", stat: "[👑打王技] 鎖王貫穿重擊 980%・破甲85%" }
      },
      cost: 115, color: "#34b89c", block: 3,
      dmg: 94, range: 225, rate: 0.79, crit: 0.24, pierce: 4, armorBreak: 0.50, dmgType: "phys",
      skills: {
        3: { A: { name: "錦馬衝鋒", stat: "每3擊貫穿擊退36px＋破甲70%" },       B: { name: "西涼狂狼", stat: "暴擊時攻速+35%持續3秒" } },
        6: { A: { name: "獅盔威嚇", stat: "被擊退敵緩40%且受暴擊傷+40%" },       B: { name: "銀龍旋風", stat: "貫穿末端爆開85px範圍風暴" } },
        9: { A: { name: "神威貫天", stat: "無視55%物防・對王/宿敵傷+50%" },     B: { name: "涼州疾風", stat: "速+30%・每2擊雙倍衝鋒槍" } }
      }
    },
    huangzhong: {
      id: "huangzhong", faction: "shu",
      name: "黃忠", fullName: "雪納瑞・黃忠",
      row: "back", rowLabel: "🐯 五虎・神射", sprite: "huangzhong",
      maxHp: 460, dmgRed: 0.06, moveSpeed: 174, idealDist: 285, retreatDist: 178,
      tag: "🏹 全圖狙擊・百步穿楊對空必暴", tdTag: "🏹 超遠神射狙擊・對空與殘血必暴",
      commanderBuff: "率領🏹弓弩營：射程+30%・暴擊+18%・對空+45%",
      ult: { name: "百步穿楊箭", stat: "[貫穿狙殺] 射出貫穿全圖金龍巨箭 680%真傷" },
      ults: {
        A: { name: "百步穿楊箭", stat: "[🌊清兵技] 射出貫穿全圖金龍巨箭 680%真傷" },
        B: { name: "定軍斬將矢", stat: "[👑打王技] 狙殺最高血王/宿敵 1150%必暴" }
      },
      cost: 120, color: "#c9972e", block: 0,
      dmg: 136, range: 445, rate: 0.70, crit: 0.30, dmgType: "phys",
      skills: {
        3: { A: { name: "老當益壯", stat: "距離越遠越痛（最高+65%）" },          B: { name: "落雁神箭", stat: "對空必暴＋附2連分裂箭" } },
        6: { A: { name: "穿楊破甲", stat: "箭矢直線貫穿3敵並無視50%防" },        B: { name: "烈火龍矢", stat: "命中爆出85px炎環並附燃燒" } },
        9: { A: { name: "定軍神威", stat: "暴傷+75%・對王與宿敵必暴！" },        B: { name: "五虎箭雨", stat: "每3擊齊發4道追蹤金箭" } }
      }
    },
    zhuge: {
      id: "zhuge", faction: "shu",
      name: "諸葛亮", fullName: "邊牧・諸葛亮",
      row: "back", rowLabel: "👁️ 蜀漢・軍師", sprite: "zhuge",
      maxHp: 450, dmgRed: 0.06, moveSpeed: 174, idealDist: 285, retreatDist: 178,
      tag: "⚡ 連鎖天雷・每3擊破隱脈衝", tdTag: "⚡ 連鎖5敵天雷・每3擊破隱脈衝（裝真視裝可永久反隱）",
      commanderBuff: "率領🏹弓弩營：射程+25%・永久👁️反隱・附感電",
      ult: { name: "七星落雷陣", stat: "[衝陣清場] 降 10 道天雷・大範圍緩速" },
      ults: {
        A: { name: "七星落雷陣", stat: "[🌊清兵技] 降 10 道天雷・大範圍緩速" },
        B: { name: "八陣天牢雷", stat: "[👑打王技] 鎖王 5 連天雷 850%・易傷50%" }
      },
      cost: 120, color: "#228be6", block: 0,
      dmg: 48, range: 355, rate: 0.64, crit: 0.12, chain: 5, trueSight: true, slow: 0.34, dmgType: "lightning",
      skills: {
        3: { A: { name: "九霄天雷",   stat: "連鎖+3・25%機率追加天罰落雷" },     B: { name: "八卦困龍陣", stat: "程+18%・布下八卦緩40%易傷陣" } },
        6: { A: { name: "東風寒潮",   stat: "緩48%・15%麻痺暈(冰道必暈)" },       B: { name: "連環引雷訣", stat: "引雷+90%且不消感電連環炸！" } },
        9: { A: { name: "星落天劫",   stat: "每3擊喚3道星隕真雷轟最高血敵" },    B: { name: "八陣軍師",   stat: "周圍友軍速+22%・怒氣充能+30%" } }
      }
    },

    // -------------------- 🔵 曹魏 7 將 --------------------
    caocao: {
      id: "caocao", faction: "wei", isSupport: true,
      name: "曹操", fullName: "杜賓・曹操",
      row: "back", rowLabel: "💚 純輔助君主", sprite: "caocao",
      maxHp: 1020, dmgRed: 0.32, moveSpeed: 152, idealDist: 225, retreatDist: 140,
      tag: "💚 純輔不攻・魏武霸道護盾光環",
      tdTag: "💚 戰術輔｜A模式主動賜必暴+敵易傷・遇宿敵才切急救",
      commanderBuff: "純輔助君主：不攻擊，提供魏武光環＋厚實護盾＋治療速拉負傷隊友",
      ult: { name: "魏武揮鞭", stat: "[全軍統帥] 全員套巨盾＋拉起負傷・攻+50%速+35%" },
      ults: {
        A: { name: "魏武揮鞭", stat: "[🌊清兵技] 全員套巨盾＋拉起負傷・攻+50%速+35%" },
        B: { name: "挾天子令", stat: "[👑打王技] 全員回血＋全場敵易傷45%緩50% 7s" }
      },
      cost: 105, color: "#3b6fd8", block: 0,
      dmg: 0, healAmt: 140, shieldAmt: 210, range: 295, rate: 0.46, crit: 0, auraAtk: 0.28, auraSpd: 0.18, dmgType: "support",
      skills: {
        3: { A: { name: "唯才是舉", stat: "光環攻+42%・每殺敵全軍疊速" },        B: { name: "虎符鐵壁", stat: "護盾厚度+75%・急救復活加速2倍" } },
        6: { A: { name: "短歌行",   stat: "光環暴率+18%・暴傷+35%" },            B: { name: "屯田積糧", stat: "波末額外發放+💰60・全軍經驗+35%" } },
        9: { A: { name: "奸雄霸圖", stat: "光環覆蓋全圖！攻+52%速+30%" },        B: { name: "天下歸心", stat: "每4秒為全圖魏軍套盾並+12%怒" } }
      }
    },
    dianwei: {
      id: "dianwei", faction: "wei",
      name: "典韋", fullName: "羅威納・典韋",
      row: "front", rowLabel: "🛡️ 虎衛・狂坦", sprite: "dianwei",
      maxHp: 1750, dmgRed: 0.54, moveSpeed: 150, idealDist: 44, retreatDist: 0,
      tag: "⚔️ 古之惡來・雙鐵戟狂掃反傷", tdTag: "⚔️ 雙鐵戟範圍狂劈・敵越多揮越快",
      commanderBuff: "率領🛡️重盾營：血+40%・反傷+25%・阻擋+2",
      ult: { name: "惡來狂嵐", stat: "[衝陣清場] 躍入敵群雙戟旋風 500%真傷＋破甲" },
      ults: {
        A: { name: "惡來狂嵐", stat: "[🌊清兵技] 躍入敵群雙戟旋風 500%真傷＋破甲" },
        B: { name: "飛戟絕命", stat: "[👑打王技] 飛擲雙鐵戟斬王 980%真傷・流血" }
      },
      cost: 110, color: "#4d648d", block: 7,
      dmg: 68, range: 196, rate: 0.67, crit: 0.16, splash: 95, maxTargets: 6, armorBreak: 0.45, dmgType: "phys",
      skills: {
        3: { A: { name: "浴血奮戰", stat: "周圍每1敵攻速+8%(上限+64%)" },        B: { name: "雙戟破甲", stat: "破甲70%・附5秒流血真傷" } },
        6: { A: { name: "古之惡來", stat: "每3擊飛擲鐵戟額外追擊遠敵" },         B: { name: "死士護主", stat: "減傷+15%・受宿敵打反劈3倍真傷" } },
        9: { A: { name: "魔軀狂舞", stat: "橫掃範圍+35%・擊殺回自身15%血" },     B: { name: "萬戟齊發", stat: "每2擊暴走旋風・對流血敵傷+65%" } }
      }
    },
    xuchu: {
      id: "xuchu", faction: "wei",
      name: "許褚", fullName: "鬥牛犬・許褚",
      row: "front", rowLabel: "🛡️ 虎衛・重錘", sprite: "xuchu",
      maxHp: 1820, dmgRed: 0.52, moveSpeed: 146, idealDist: 46, retreatDist: 0,
      tag: "🔨 虎癡巨錘・高暴震地群暈", tdTag: "🔨 重錘高暴裂地・超高暈眩與封療",
      commanderBuff: "率領🛡️重盾營：血+38%・暴傷+35%・暈率+18%",
      ult: { name: "虎癡崩山砸", stat: "[衝陣清場] 巨錘崩地 480%重傷＋全暈2.0s" },
      ults: {
        A: { name: "虎癡崩山砸", stat: "[🌊清兵技] 巨錘崩地 480%重傷＋全暈2.0s" },
        B: { name: "裸衣決鬥錘", stat: "[👑打王技] 單挑頭目 1020%必暴・暈2.4s" }
      },
      cost: 112, color: "#b5742c", block: 7,
      dmg: 76, range: 190, rate: 0.46, crit: 0.24, splash: 98, maxTargets: 6, stunChance: 0.34, antiHeal: 0.75, dmgType: "phys",
      skills: {
        3: { A: { name: "裸衣狂錘", stat: "攻+35%・暴傷+50%・碎盾+80%" },        B: { name: "震山鐵印", stat: "暈率45%・砸出裂地緩45%區" } },
        6: { A: { name: "虎嘯撼地", stat: "每3擊全範圍衝擊波擊退35px" },         B: { name: "泰山壓頂", stat: "對暈眩敵傷害直接翻倍！" } },
        9: { A: { name: "萬鈞天錘", stat: "暴擊必砸出二次裂地真傷" },             B: { name: "虎癡霸體", stat: "速+30%・對王/宿敵免控且減傷+20%" } }
      }
    },
    xiahoudun: {
      id: "xiahoudun", faction: "wei",
      name: "夏侯惇", fullName: "德牧・夏侯惇",
      row: "mid", rowLabel: "⚔️ 魏將・剛烈", sprite: "xiahoudun",
      maxHp: 1380, dmgRed: 0.38, moveSpeed: 162, idealDist: 92, retreatDist: 0,
      tag: "👁️ 獨眼剛烈・血越少劈越狠", tdTag: "⚔️ 大刀重斬破甲・剛烈必暴收割",
      commanderBuff: "率領⚔️長槍營：攻+30%・無視35%防・破甲",
      ult: { name: "剛烈拔矢斬", stat: "[衝陣清場] 紅黑大刀狂斬 540%真傷＋破甲80%" },
      ults: {
        A: { name: "剛烈拔矢斬", stat: "[🌊清兵技] 紅黑大刀狂斬 540%真傷＋破甲80%" },
        B: { name: "獨眼滅神刀", stat: "[👑打王技] 重劈王/宿敵 1080%真傷・流血" }
      },
      cost: 115, color: "#3d5a80", block: 4,
      dmg: 122, range: 215, rate: 0.72, crit: 0.22, splash: 82, maxTargets: 5, armorBreak: 0.65, dmgType: "phys",
      skills: {
        3: { A: { name: "剛烈反斬", stat: "對負面狀態敵傷+40%且流血" },          B: { name: "拔矢啖睛", stat: "每3擊斬出180%貫穿血刃波" } },
        6: { A: { name: "破軍刀勢", stat: "破甲升至85%・敵易傷+30%" },           B: { name: "狂狼嗜血", stat: "暴率+20%・攻速隨連擊疊加" } },
        9: { A: { name: "大魏先鋒", stat: "普攻改為半真傷・打王/宿敵+65%" },     B: { name: "不屈戰魂", stat: "血低於60%攻+60%速+40%！" } }
      }
    },
    zhangliao: {
      id: "zhangliao", faction: "wei",
      name: "張遼", fullName: "秋田・張遼",
      row: "mid", rowLabel: "⚔️ 魏將・突陣", sprite: "zhangliao",
      maxHp: 1100, dmgRed: 0.30, moveSpeed: 178, idealDist: 122, retreatDist: 62,
      tag: "🐺 逍遙津極速連斬・恐懼逼退", tdTag: "🐺 高速連斬＋威震恐懼逼退敵軍",
      commanderBuff: "率領⚔️長槍營：速+30%・暴+15%・機率恐懼擊退",
      ult: { name: "威震逍遙津", stat: "[衝陣清場] 疾風連斬 500%＋全場恐懼大倒退" },
      ults: {
        A: { name: "威震逍遙津", stat: "[🌊清兵技] 疾風連斬 500%＋全場恐懼大倒退" },
        B: { name: "突陣斬將戟", stat: "[👑打王技] 6連極速突刺頭目 950%・碎盾" }
      },
      cost: 115, color: "#2d6cb4", block: 2,
      dmg: 62, range: 235, rate: 1.20, crit: 0.22, pierce: 4, dmgType: "phys",
      skills: {
        3: { A: { name: "止啼威名", stat: "每4擊威震恐懼擊退42px＋緩40%" },      B: { name: "月牙連突", stat: "貫穿+2・碎盾傷害+110%" } },
        6: { A: { name: "八百破十萬", stat: "每3擊分身3道鉤戟扇形橫掃" },         B: { name: "疾風追影", stat: "擊殺敵軍重置50%冷卻並加速" } },
        9: { A: { name: "逍遙神速", stat: "35%觸發雙重極速斬＋暴傷+55%" },       B: { name: "破膽處決", stat: "對恐懼/緩速敵25%血直接斬殺！" } }
      }
    },
    simayi: {
      id: "simayi", faction: "wei",
      name: "司馬懿", fullName: "阿富汗・司馬懿",
      row: "back", rowLabel: "👁️ 曹魏・冢虎", sprite: "simayi",
      maxHp: 780, dmgRed: 0.20, moveSpeed: 174, idealDist: 285, retreatDist: 178,
      tag: "🌑 狼顧真傷咒・每3擊破隱脈衝", tdTag: "🌑 連鎖4敵暗影真傷・每3擊破隱脈衝",
      commanderBuff: "率領🏹弓弩營：射程+25%・永久👁️反隱・附暗影詛咒",
      ult: { name: "狼顧天劫陣", stat: "[全場引爆] 引爆全圖暗影詛咒 620%真傷＋易傷" },
      ults: {
        A: { name: "狼顧天劫陣", stat: "[🌊清兵技] 引爆全圖暗影詛咒 620%真傷＋易傷" },
        B: { name: "冢虎噬魂咒", stat: "[👑打王技] 鎖王 5 層深淵真傷咒 1020%" }
      },
      cost: 125, color: "#7642b8", block: 0,
      dmg: 58, range: 355, rate: 0.67, crit: 0.16, chain: 4, trueSight: true, dmgType: "true",
      skills: {
        3: { A: { name: "鬼才狼顧", stat: "詛咒每0.5s跳真傷・敵陣亡傳染" },      B: { name: "深淵封魔", stat: "詛咒附100%封療＋雙抗-35%" } },
        6: { A: { name: "黑影噬心", stat: "對冰緩/破甲敵詛咒傷+85%" },           B: { name: "陰雷天牢", stat: "連鎖+3・每3擊降下暗紫星隕真雷" } },
        9: { A: { name: "晉王天威", stat: "敵低於22%血詛咒直接引爆秒殺！" },     B: { name: "冢虎奪魂", stat: "每爆1詛咒全魏軍回2%怒氣" } }
      }
    },
    guojia: {
      id: "guojia", faction: "wei",
      name: "郭嘉", fullName: "喜樂蒂・郭嘉",
      row: "back", rowLabel: "❄️ 曹魏・鬼才", sprite: "guojia",
      maxHp: 430, dmgRed: 0.05, moveSpeed: 174, idealDist: 285, retreatDist: 178,
      tag: "❄️ 冰霜領域緩速・凍傷全隊增傷", tdTag: "❄️ 範圍寒冰風暴・強緩凍傷兼凍結",
      commanderBuff: "率領🏹弓弩營：附冰緩35%・對緩速敵傷+35%",
      ult: { name: "十勝極寒陣", stat: "[全場冰封] 凍結大範圍敵軍 2.2s＋易傷50%" },
      ults: {
        A: { name: "十勝極寒陣", stat: "[🌊清兵技] 凍結大範圍敵軍 2.2s＋易傷50%" },
        B: { name: "遺計冰棺", stat: "[👑打王技] 冰封頭目降 6 道寒冰槍 860%" }
      },
      cost: 112, color: "#4db8e8", block: 0,
      dmg: 44, range: 350, rate: 0.69, crit: 0.14, splash: 98, slow: 0.42, dmgType: "lightning",
      skills: {
        3: { A: { name: "寒冰玉簡", stat: "留4秒寒冰領域・內敵緩50%易傷30%" },  B: { name: "冰晶連爆", stat: "攻擊冰緩敵額外彈射3道冰錐" } },
        6: { A: { name: "極寒凍結", stat: "每3擊強制凍結範圍敵1.1s" },           B: { name: "鬼謀破防", stat: "凍傷附加物防魔抗雙降40%" } },
        9: { A: { name: "天妒英才", stat: "冰域每秒降冰雹真傷＋範圍+35%" },      B: { name: "遺計安邦", stat: "鄰位魏將速+24%・怒氣充能+35%" } }
      }
    },

    // -------------------- 🔴 東吳 7 將 --------------------
    sunquan: {
      id: "sunquan", faction: "wu", isSupport: true,
      name: "孫權", fullName: "鬆獅・孫權",
      row: "back", rowLabel: "💚 純輔助君主", sprite: "sunquan",
      maxHp: 1000, dmgRed: 0.30, moveSpeed: 148, idealDist: 225, retreatDist: 140,
      tag: "💚 純輔不攻・江東制衡生財回血",
      tdTag: "💚 戰術輔｜A模式主動賜疾速傳火+賺錢・遇宿敵才切急救",
      commanderBuff: "純輔助君主：不攻擊，提供江東制衡光環＋回血護盾＋殺燃燒敵掉錢",
      ult: { name: "江東制衡令", stat: "[全軍急救] 全員滿血厚盾＋拉起負傷・+💰70" },
      ults: {
        A: { name: "江東制衡令", stat: "[🌊清兵技] 全員滿血厚盾＋拉起負傷・+💰70" },
        B: { name: "坐斷東南", stat: "[👑打王技] 全軍攻+45%速+35%・全圖敵點燃" }
      },
      cost: 100, color: "#d65a24", block: 0,
      dmg: 0, healAmt: 155, shieldAmt: 165, range: 295, rate: 0.46, crit: 0, auraAtk: 0.24, auraSpd: 0.18, goldBonus: 2, dmgType: "support",
      skills: {
        3: { A: { name: "制衡軍餉", stat: "燃燒敵陣亡+💰2・波末+💰65" },         B: { name: "碧眼仁治", stat: "奶量護盾+60%・單次奶2友軍" } },
        6: { A: { name: "赤壁燃軍", stat: "光環友軍燃燒與引爆傷+55%" },          B: { name: "江東鐵衛", stat: "急救復活加速2倍・光環暴率+15%" } },
        9: { A: { name: "吳帝天威", stat: "光環覆蓋全圖！攻+46%速+32%" },        B: { name: "萬舸爭流", stat: "每4秒為全圖吳將+12%怒・經驗+55%" } }
      }
    },
    zhouyu: {
      id: "zhouyu", faction: "wu",
      name: "周瑜", fullName: "狐狸犬・周瑜",
      row: "back", rowLabel: "🔥 都督・點火", sprite: "zhouyu",
      maxHp: 580, dmgRed: 0.10, moveSpeed: 176, idealDist: 285, retreatDist: 178,
      tag: "🔥 赤壁火種・普攻點燃自動傳火", tdTag: "🔥 赤壁火扇・掛強烈燃燒並自動擴散",
      commanderBuff: "率領🏹弓弩營：普攻全附燃燒・燃燒傷+40%",
      ult: { name: "火燒赤壁", stat: "[全場焚燒] 召喚烈焰火海 520%＋全圖掛滿強火" },
      ults: {
        A: { name: "火燒赤壁", stat: "[🌊清兵技] 召喚烈焰火海 520%＋全圖掛滿強火" },
        B: { name: "炎鳳焚王", stat: "[👑打王技] 炎鳳直撲頭目 980%真傷＋強燒8s" }
      },
      cost: 118, color: "#e84a27", block: 0,
      dmg: 38, range: 350, rate: 0.68, crit: 0.16, splash: 105, maxTargets: 6, burnDps: 36, dmgType: "lightning",
      skills: {
        3: { A: { name: "風助火勢", stat: "火種擴散範圍+50%・燃燒傷+60%" },      B: { name: "反間破防", stat: "燃燒敵雙抗-35%・易傷+25%" } },
        6: { A: { name: "赤壁火牆", stat: "留4秒烈焰火域持續燒真傷" },           B: { name: "英姿烈扇", stat: "每3擊扇出3道巨型火龍捲" } },
        9: { A: { name: "美周郎炎劫", stat: "燃燒敵死亡必原地炸出110px火爆！" }, B: { name: "大都督令", stat: "全吳軍攻速+20%・火傷改真傷" } }
      }
    },
    luxun: {
      id: "luxun", faction: "wu",
      name: "陸遜", fullName: "可卡犬・陸遜",
      row: "mid", rowLabel: "🔥 都督・引爆", sprite: "luxun",
      maxHp: 940, dmgRed: 0.24, moveSpeed: 158, idealDist: 175, retreatDist: 90,
      tag: "💥 火燒連營・攻擊著火敵連環炸屏", tdTag: "💥 雙劍引爆火種・著火敵連環真傷爆",
      commanderBuff: "率領⚔️長槍營：打燃燒敵觸發火爆・攻+25%",
      ult: { name: "火燒連營", stat: "[全場引爆] 引爆全圖著火敵 650%真傷大爆炸！" },
      ults: {
        A: { name: "火燒連營", stat: "[🌊清兵技] 引爆全圖著火敵 650%真傷大爆炸！" },
        B: { name: "謙謙炎劍", stat: "[👑打王技] 鎖王雙劍連斬引爆 980%真傷" }
      },
      cost: 118, color: "#e66a22", block: 2,
      dmg: 54, range: 245, rate: 0.84, crit: 0.18, burnDps: 24, dmgType: "phys",
      skills: {
        3: { A: { name: "連營爆炎", stat: "引爆範圍+45%・真傷倍率+65%" },        B: { name: "儒將雙劍", stat: "同時攻擊2名著火敵人" } },
        6: { A: { name: "夷陵火陣", stat: "引爆附暈0.7s＋傳火給周圍敵" },        B: { name: "謙遜疊炎", stat: "每次引爆自身攻速+12%(上限+60%)" } },
        9: { A: { name: "焚天七百里", stat: "引爆永不消耗火種・每2擊雙連爆！" }, B: { name: "社稷之臣", stat: "引爆時全吳軍回2%怒氣" } }
      }
    },
    lumeng: {
      id: "lumeng", faction: "wu",
      name: "呂蒙", fullName: "澳牧・呂蒙",
      row: "mid", rowLabel: "👁️ 都督・反隱", sprite: "lumeng",
      maxHp: 1360, dmgRed: 0.38, moveSpeed: 168, idealDist: 120, retreatDist: 55,
      tag: "🗡️ 白衣碎盾斬殺・每3擊破隱脈衝", tdTag: "🗡️ 純單體碎盾斬殺・近身與每3擊破隱",
      commanderBuff: "率領⚔️長槍營：永久👁️反隱・碎盾+70%・斬殺殘血",
      ult: { name: "白衣渡江", stat: "[衝陣突襲] 奇襲切入 540%真傷・碎盾破隱" },
      ults: {
        A: { name: "白衣渡江", stat: "[🌊清兵技] 奇襲切入 540%真傷・碎盾破隱" },
        B: { name: "克己斬將刀", stat: "[👑打王技] 鎖王/奶媽背刺 1050%真傷" }
      },
      cost: 115, color: "#c93848", block: 3,
      dmg: 84, range: 240, rate: 0.82, crit: 0.24, trueSight: true, executePct: 0.20, dmgType: "phys",
      skills: {
        3: { A: { name: "士別三日", stat: "碎盾+130%・破盾追斬150%真傷" },       B: { name: "白衣突襲", stat: "優先專切奶媽/刺客・必暴擊" } },
        6: { A: { name: "涉獵破軍", stat: "附100%封療＋破甲65%" },               B: { name: "克己連斬", stat: "擊殺敵人立即回滿下擊並+15%怒" } },
        9: { A: { name: "國士無雙", stat: "斬殺線升至32%（王/宿敵10%直斬！）" }, B: { name: "江陵伏兵", stat: "反隱範圍+35%・範圍內敵易傷+28%" } }
      }
    },
    ganning: {
      id: "ganning", faction: "wu",
      name: "甘寧", fullName: "比特犬・甘寧",
      row: "front", rowLabel: "⚓ 錦帆・狂斬", sprite: "ganning",
      maxHp: 1680, dmgRed: 0.48, moveSpeed: 174, idealDist: 52, retreatDist: 0,
      tag: "⚓ 錦帆百騎・極速狂刀劫銅錢", tdTag: "⚓ 極速鋸刃橫掃・暴擊附燃燒劫錢",
      commanderBuff: "率領🛡️重盾營：攻速+30%・暴率+15%・殺敵+💰1",
      ult: { name: "百騎劫魏營", stat: "[衝陣清場] 狂刀連斬敵群 500%＋劫💰60" },
      ults: {
        A: { name: "百騎劫魏營", stat: "[🌊清兵技] 狂刀連斬敵群 500%＋劫💰60" },
        B: { name: "錦帆絕命斬", stat: "[👑打王技] 瘋狂連劈王 960%必暴・流血" }
      },
      cost: 110, color: "#d63b2f", block: 5,
      dmg: 38, range: 200, rate: 1.00, crit: 0.26, splash: 84, maxTargets: 5, dmgType: "phys",
      skills: {
        3: { A: { name: "銅鈴奪魄", stat: "擊殺劫💰2・對燃燒敵必暴擊" },         B: { name: "鋸齒狂刃", stat: "暴擊附流血真傷＋點燃" } },
        6: { A: { name: "錦帆連斬", stat: "每3擊瞬發旋風3連橫掃" },              B: { name: "奇襲無畏", stat: "攻速+35%・對宿敵減傷+20%" } },
        9: { A: { name: "百騎無雙", stat: "暴傷+70%・擊殺攻速飆升+60%" },        B: { name: "江表虎臣", stat: "全傷改無視50%防・每斬回血" } }
      }
    },
    taishici: {
      id: "taishici", faction: "wu",
      name: "太史慈", fullName: "拉布拉多・太史慈",
      row: "back", rowLabel: "🏹 江東・神射", sprite: "taishici",
      maxHp: 660, dmgRed: 0.14, moveSpeed: 176, idealDist: 285, retreatDist: 178,
      tag: "🏹 雙箭齊發・防空打王砲台", tdTag: "🏹 雙連神矢極速連射・對空與打王王牌",
      commanderBuff: "率領🏹弓弩營：額外+1箭・對空+50%・攻速+20%",
      ult: { name: "猿臂天箭雨", stat: "[全場箭雨] 傾瀉 18 支燃燒神箭轟炸敵群" },
      ults: {
        A: { name: "猿臂天箭雨", stat: "[🌊清兵技] 傾瀉 18 支燃燒神箭轟炸敵群" },
        B: { name: "貫日雙龍矢", stat: "[👑打王技] 6連雙矢貫穿頭目 1040%・碎盾" }
      },
      cost: 115, color: "#c4452b", block: 0,
      dmg: 42, range: 415, rate: 0.99, crit: 0.24, multiShot: 2, dmgType: "phys",
      skills: {
        3: { A: { name: "三連神矢", stat: "每次齊射升至3箭・優先射飛怪" },        B: { name: "赤焰重箭", stat: "箭矢點燃敵人並破盾+100%" } },
        6: { A: { name: "天義連射", stat: "連射同目標越射越痛（上限+80%）" },     B: { name: "爆炎穿雲", stat: "暴擊觸發80px烈焰爆炸" } },
        9: { A: { name: "江東第一弓", stat: "35%瞬發5箭暴雨・對空傷翻倍！" },     B: { name: "信義無雙", stat: "無視55%物防・打王/宿敵+65%" } }
      }
    },
    sunshangxiang: {
      id: "sunshangxiang", faction: "wu",
      name: "孫尚香", fullName: "蝴蝶犬・孫尚香",
      row: "back", rowLabel: "🔥 梟姬・飛輪", sprite: "sunshangxiang",
      maxHp: 460, dmgRed: 0.06, moveSpeed: 184, idealDist: 275, retreatDist: 172,
      tag: "💫 日月火輪・四連彈射兼全場傳火", tdTag: "💫 乾坤日月輪在敵群彈射 4 次並傳火",
      commanderBuff: "率領🏹弓弩營：攻速+25%・飛彈彈射・傳播火種",
      ult: { name: "烈焰日月舞", stat: "[衝陣彈射] 擲出 3 枚巨火輪狂彈 16 次！" },
      ults: {
        A: { name: "烈焰日月舞", stat: "[🌊清兵技] 擲出 3 枚巨火輪狂彈 16 次！" },
        B: { name: "梟姬絕殺輪", stat: "[👑打王技] 鎖定頭目高速旋切 920%真傷" }
      },
      cost: 110, color: "#e64968", block: 0,
      dmg: 34, range: 365, rate: 0.95, crit: 0.22, bounce: 4, burnDps: 20, dmgType: "phys",
      skills: {
        3: { A: { name: "六連火輪", stat: "彈射次數+2（共6次）不衰減" },          B: { name: "梟姬傳火", stat: "每彈1敵必點燃並降物防40%" } },
        6: { A: { name: "雙輪齊飛", stat: "每3擊同時擲出2枚烈焰日月輪" },         B: { name: "火舞旋風", stat: "彈中著火敵觸發小火爆真傷" } },
        9: { A: { name: "弓腰姬無雙", stat: "暴率+25%・每次彈射皆可暴擊引爆" },   B: { name: "巾幗財運", stat: "攻速+35%・擊殺燃燒敵+💰2" } }
      }
    },
    // 👹 v7.6 客卿武將：鬼神・呂布（討伐呂布解鎖後，三國皆可招募參戰！）
    lubu: {
      id: "lubu", faction: "neutral", isGuest: true,
      name: "呂布", fullName: "柯基鬼神・呂布",
      row: "front", rowLabel: "👹 鬼神・方天戟", sprite: "lubu",
      maxHp: 1180, dmgRed: 0.30, moveSpeed: 186, idealDist: 52, retreatDist: 0,
      tag: "👹 客卿鬼神・方天畫戟橫掃＋殘血斬殺", tdTag: "👹 客卿鬼神・大範圍戟浪橫掃兼斬殺殘血",
      commanderBuff: "鬼神威壓：全營暴擊+12%・斬殺殘血敵軍",
      ult: { name: "天下無雙・修羅降臨", stat: "[修羅清場] 喚六臂修羅魔影橫掃全場並斬殺殘血！" },
      ults: {
        A: { name: "天下無雙・修羅降臨", stat: "[🌊清兵技] 喚六臂修羅魔影橫掃 36 敵＋斬殺！" },
        B: { name: "鬼神方天一戟",       stat: "[👑打王技] 鎖定最強頭目轟出 1200% 真傷重戟！" }
      },
      cost: 185, color: "#ff3355", block: 4,
      dmg: 76, range: 218, rate: 0.88, crit: 0.24, splash: 115, maxTargets: 7, executePct: 0.14, dmgType: "phys",
      skills: {
        3: { A: { name: "無雙戟勢", stat: "橫掃範圍+30%" }, B: { name: "鬼神嗜血", stat: "暴擊回血" } },
        6: { A: { name: "赤兔奔雷", stat: "攻速+25%" },     B: { name: "破軍斬殺", stat: "斬殺線提升" } },
        9: { A: { name: "人中呂布", stat: "全傷+30%" },     B: { name: "修羅降世", stat: "無雙範圍+40%" } }
      }
    },
    // 🩸 v9.8 次終極隱藏客卿：魔煞貴賓・關羽（Rocky 魔化覺醒！A模式後半段終局處決／B模式燃血吸血狂戰）
    demon_guanyu: {
      id: "demon_guanyu", faction: "neutral", isGuest: true,
      name: "魔關羽", fullName: "魔煞貴賓・關羽",
      row: "front", rowLabel: "🩸 魔聖・血煞", sprite: "demon_guanyu",
      maxHp: 1320, dmgRed: 0.34, moveSpeed: 174, idealDist: 50, retreatDist: 0,
      tag: "🩸 血煞獻祭・入魔燃血吸血＋終局處決", tdTag: "🩸 血煞收割｜周遭敵亡疊魔氣・後半段路徑倍傷斬殺",
      commanderBuff: "血煞威壓：全營暴傷+22%・殘血收割",
      ult: { name: "血月滅世斬", stat: "[🌊血焰橫掃] 喚血月魔龍斬出黑焰刀浪 580%真傷＋24%斬殺！" },
      ults: {
        A: { name: "血月滅世斬", stat: "[🌊清兵技] 喚血月魔龍斬出黑焰刀浪 580%真傷＋24%斬殺！" },
        B: { name: "魔聖斷魂刀", stat: "[👑打王技] 飛斬最強頭目 1120% 血煞真傷＋回 45% 血！" }
      },
      cost: 160, color: "#d61c38", block: 5,
      dmg: 70, range: 214, rate: 0.78, crit: 0.24, splash: 102, maxTargets: 5, executePct: 0.18, dmgType: "phys",
      skills: {
        3: { A: { name: "血月處決", stat: "後半段路徑倍傷＋高斬殺" }, B: { name: "魔氣狂潮", stat: "加速疊層＋血焰刀浪" } },
        6: { A: { name: "終點死神", stat: "對王與殘血極致收割" },     B: { name: "瘴氣震懾", stat: "血焰降雙抗＋緩速" } },
        9: { A: { name: "血月終審", stat: "斬殺線升至 26%(王 11%)" }, B: { name: "紅蓮魔龍", stat: "滿層黑焰半真傷橫掃" } }
      }
    }
  };

  // =========================================================
  // ⚔️ 敵對宿敵武將名單（會主動攻擊我方武將！被擊退掉落永久戰利品 Buff＋大量鮮肉）
  // =========================================================
  const RIVALS = {
    rival_lubu: {
      id: "rival_lubu", name: "👹 鬼神・呂布", sprite: "lubu", faction: "neutral",
      hp: 3300, shield: 1050, speed: 52, gold: 80, meatVal: 26, exp: 260, pts: 720, dmg: 6,
      heroAtkDmg: 132, dropEquip: ["eq_w_halberd", "eq_m_chitu"], heroAtkRange: 225, heroAtkCd: 1.75, heroAtkAoe: 110, campDmg: 55, blockWeight: 3,
      armor: 0.38, magRes: 0.28, scale: 1.42, color: "#ff2a4b",
      title: "三英戰呂布",
      triggerDesc: "劉備＋關羽＋張飛同場高機率引來踢館！",
      trophy: { id: "tr_lubu", icon: "🐎", name: "赤兔戰魂", stat: "全軍攻速 +15%" }
    },
    rival_lumeng: {
      id: "rival_lumeng", name: "🦊 白衣・呂蒙", sprite: "lumeng", faction: "wu",
      hp: 2450, shield: 750, speed: 66, gold: 65, meatVal: 20, exp: 210, pts: 560, dmg: 5,
      heroAtkDmg: 132, dropEquip: ["eq_w_shred", "eq_m_ironhorse"], heroAtkRange: 210, heroAtkCd: 1.55, heroAtkAoe: 0, campDmg: 42, blockWeight: 2,
      armor: 0.30, stealth: true, scale: 1.32, color: "#e0485a",
      title: "白衣渡江",
      triggerDesc: "關羽在場時機率引來東吳呂蒙潛行偷襲！",
      trophy: { id: "tr_lumeng", icon: "🗡️", name: "白衣戰略", stat: "全軍暴率 +10%・破盾 +25%" }
    },
    rival_simayi: {
      id: "rival_simayi", name: "🌑 冢虎・司馬懿", sprite: "simayi", faction: "wei",
      hp: 2600, shield: 880, speed: 56, gold: 68, meatVal: 22, exp: 220, pts: 580, dmg: 5,
      heroAtkDmg: 125, dropEquip: ["eq_b_shadow", "eq_b_bagua"], heroAtkRange: 270, heroAtkCd: 1.85, heroAtkAoe: 125, campDmg: 44, blockWeight: 2,
      magRes: 0.45, scale: 1.34, color: "#8c52e0",
      title: "臥龍與冢虎",
      triggerDesc: "諸葛亮在場時機率引來司馬懿暗影襲營！",
      trophy: { id: "tr_simayi", icon: "🌑", name: "冢虎秘策", stat: "全軍暴擊傷害 +30%" }
    },
    rival_zhangliao: {
      id: "rival_zhangliao", name: "🐺 威震・張遼", sprite: "zhangliao", faction: "wei",
      hp: 2650, shield: 750, speed: 68, gold: 68, meatVal: 22, exp: 220, pts: 580, dmg: 5,
      heroAtkDmg: 135, dropEquip: ["eq_m_jueying", "eq_m_zhuafeng"], heroAtkRange: 215, heroAtkCd: 1.45, heroAtkAoe: 95, campDmg: 46, blockWeight: 2,
      armor: 0.36, scale: 1.34, color: "#3888db",
      title: "威震逍遙津",
      triggerDesc: "孫權在場時高機率引來張遼極速突陣！",
      trophy: { id: "tr_zhangliao", icon: "⚡", name: "逍遙威名", stat: "全軍攻擊力 +14%" }
    },
    rival_demon_guanyu: {
      id: "rival_demon_guanyu", name: "🩸 血月魔聖・關羽", sprite: "demon_guanyu", faction: "neutral",
      hp: 3150, shield: 960, speed: 54, gold: 76, meatVal: 25, exp: 250, pts: 680, dmg: 6,
      heroAtkDmg: 138, dropEquip: ["eq_w_demonguandao", "eq_m_chitu"], heroAtkRange: 220, heroAtkCd: 1.65, heroAtkAoe: 115, campDmg: 52, blockWeight: 3,
      armor: 0.38, magRes: 0.30, scale: 1.42, color: "#d61c38",
      title: "血月魔聖降世",
      triggerDesc: "次終極隱藏試煉魔王（需原版關羽 Lv.10 ＋ 通關第 3 章後解封）",
      trophy: { id: "tr_demon_guanyu", icon: "🩸", name: "血月魔魂", stat: "全軍暴傷 +25%・斬殺強化" }
    },
    rival_guanyu: {
      id: "rival_guanyu", name: "🐉 武聖・關羽", sprite: "guanyu", faction: "shu",
      hp: 2950, shield: 820, speed: 56, gold: 72, meatVal: 24, exp: 240, pts: 620, dmg: 5,
      heroAtkDmg: 148, dropEquip: ["eq_w_dragonwave", "eq_m_chitu"], heroAtkRange: 220, heroAtkCd: 1.75, heroAtkAoe: 115, campDmg: 48, blockWeight: 3,
      armor: 0.40, scale: 1.38, color: "#22a86e",
      title: "單刀赴會",
      triggerDesc: "曹操或呂蒙在場時機率引來武聖關羽截擊！",
      trophy: { id: "tr_guanyu", icon: "🐉", name: "青龍刀意", stat: "全軍破甲 +25%" }
    },
    rival_zhouyu: {
      id: "rival_zhouyu", name: "🔥 都督・周瑜", sprite: "zhouyu", faction: "wu",
      hp: 2550, shield: 850, speed: 58, gold: 68, meatVal: 22, exp: 220, pts: 580, dmg: 5,
      heroAtkDmg: 125, dropEquip: ["eq_w_firefan", "eq_b_firebook"], heroAtkRange: 265, heroAtkCd: 1.75, heroAtkAoe: 130, campDmg: 44, blockWeight: 2,
      magRes: 0.40, scale: 1.34, color: "#ff5c2b",
      title: "赤壁炎浪",
      triggerDesc: "曹操或諸葛亮在場時機率引來美周郎火攻！",
      trophy: { id: "tr_zhouyu", icon: "🔥", name: "赤壁火印", stat: "全軍元素＆技能傷害 +20%" }
    },
    rival_dianwei: {
      id: "rival_dianwei", name: "⚔️ 惡來・典韋", sprite: "dianwei", faction: "wei",
      hp: 3100, shield: 700, speed: 52, gold: 70, meatVal: 22, exp: 230, pts: 600, dmg: 5,
      heroAtkDmg: 142, dropEquip: ["eq_m_dilu", "eq_w_blood"], heroAtkRange: 205, heroAtkCd: 1.60, heroAtkAoe: 105, campDmg: 50, blockWeight: 3,
      armor: 0.44, scale: 1.38, color: "#5c749e",
      title: "惡來狂襲",
      triggerDesc: "曹魏宿敵猛將，雙鐵戟猛劈我方前排！",
      trophy: { id: "tr_dianwei", icon: "🛡️", name: "惡來鐵魄", stat: "全軍血量 +25%・減傷 +8%" }
    },
    rival_zhaoyun: {
      id: "rival_zhaoyun", name: "⚡ 常山・趙雲", sprite: "zhaoyun", faction: "shu",
      hp: 2650, shield: 800, speed: 68, gold: 70, meatVal: 22, exp: 230, pts: 600, dmg: 5,
      heroAtkDmg: 132, dropEquip: ["eq_w_shred", "eq_m_ironhorse"], heroAtkRange: 235, heroAtkCd: 1.40, heroAtkAoe: 85, campDmg: 45, blockWeight: 2,
      armor: 0.34, scale: 1.34, color: "#4cc3ff",
      title: "七進七出",
      triggerDesc: "蜀漢常勝將軍突入敵營，極速銀槍連刺！",
      trophy: { id: "tr_zhaoyun", icon: "💫", name: "龍膽銀魂", stat: "全軍怒氣充能 +25%" }
    }
  };

  // =========================================================
  // 13 種純三國妖獸敵軍
  // =========================================================
  const ENEMIES = {
    rat: {
      id: "rat", name: "🐭 黃巾鼠兵", sprite: "enemy_rat",
      hp: 76, speed: 94, gold: 2, meatRate: 0.06, meatVal: 1, exp: 8, pts: 15, dmg: 1, atkDmg: 14, campDmg: 6, blockWeight: 1, scale: 0.86,
      tag: "割草鼠海", counter: "成群脆皮｜範圍橫掃／火燒連營爽快清屏"
    },
    wolf: {
      id: "wolf", name: "🐺 疾風灰狼賊", sprite: "enemy_wolf",
      hp: 155, speed: 112, gold: 3, meatRate: 0.10, meatVal: 1, exp: 13, pts: 24, dmg: 1, atkDmg: 24, campDmg: 10, blockWeight: 1, scale: 0.98,
      tag: "高速雙匕突擊", counter: "衝線極快｜冰緩／八卦減速＋擊退攔截"
    },
    snake: {
      id: "snake", name: "🐍 碧鱗毒蛇兵", sprite: "enemy_snake",
      hp: 225, speed: 86, gold: 3, meatRate: 0.12, meatVal: 1, exp: 16, pts: 32, dmg: 1, atkDmg: 28, campDmg: 12, blockWeight: 1, armor: 0.25, magRes: 0.25, scale: 1.02,
      tag: "雙抗毒刃精銳", counter: "雙抗均衡｜破甲＋元素引爆／真傷剋制"
    },
    cat: {
      id: "cat", name: "🐱 影爪黑貓刺客", sprite: "enemy_cat",
      hp: 155, speed: 134, gold: 4, meatRate: 0.15, meatVal: 1, exp: 18, pts: 42, dmg: 2, atkDmg: 34, campDmg: 14, blockWeight: 1, stealth: true, scale: 0.96, special: "assassin",
      tag: "高速潛行", counter: "近戰貼身/範圍技/火油/軍師脈衝皆可破隱；戴👁️真視裝額外+55%傷！"
    },
    bat: {
      id: "bat", name: "🦇 夜影蝙蝠刺客", sprite: "enemy_bat",
      hp: 148, speed: 118, gold: 4, meatRate: 0.15, meatVal: 1, exp: 18, pts: 44, dmg: 1, atkDmg: 22, campDmg: 12, blockWeight: 0, stealth: false, flying: true, scale: 0.98, special: "assassin",
      tag: "空中潛行・飛越盾陣", counter: "不受近戰阻擋！須靠反隱與神射／法師擊落"
    },
    boar: {
      id: "boar", name: "🐗 重甲山豬衛", sprite: "enemy_boar",
      hp: 385, speed: 58, gold: 6, meatRate: 0.16, meatVal: 2, exp: 22, pts: 42, dmg: 2, atkDmg: 42, campDmg: 22, blockWeight: 2, armor: 0.68, scale: 1.12,
      tag: "重甲猛撞・佔2阻擋", counter: "高物防！破甲猛將／天雷／暗影真傷／火燒連營"
    },
    turtle: {
      id: "turtle", name: "🐢 鐵甲巨龜衛", sprite: "enemy_turtle",
      hp: 345, shield: 350, speed: 50, gold: 7, meatRate: 0.18, meatVal: 2, exp: 24, pts: 48, dmg: 2, atkDmg: 32, campDmg: 20, blockWeight: 2, armor: 0.62, scale: 1.14, special: "shield",
      tag: "重甲厚盾・佔2阻擋", counter: "剋星：趙雲／張遼／呂蒙／太史慈專碎厚盾"
    },
    raccoon: {
      id: "raccoon", name: "🦝 爆裂浣熊兵", sprite: "enemy_raccoon",
      hp: 260, shield: 280, speed: 70, gold: 4, meatRate: 0.15, meatVal: 2, exp: 22, pts: 46, dmg: 2, atkDmg: 28, campDmg: 18, blockWeight: 1, scale: 1.04, special: "shield", bombHaste: true,
      tag: "厚盾・亡語加速", counter: "死後炸藥讓周圍加速｜暈殺或速碎盾"
    },
    fox: {
      id: "fox", name: "🦊 白狐道醫", sprite: "enemy_fox",
      hp: 280, speed: 72, gold: 5, meatRate: 0.16, meatVal: 2, exp: 24, pts: 48, dmg: 2, atkDmg: 18, campDmg: 10, blockWeight: 1, magRes: 0.65, healer: true, scale: 1.04, special: "medic",
      tag: "魔抗・群體強奶", counter: "剋星：張飛／許褚／司馬懿／呂蒙封療斬殺"
    },
    crow: {
      id: "crow", name: "🐦‍⬛ 鬼火烏鴉妖道", sprite: "enemy_crow",
      hp: 310, shield: 190, speed: 70, gold: 5, meatRate: 0.16, meatVal: 2, exp: 24, pts: 50, dmg: 2, atkDmg: 24, campDmg: 14, blockWeight: 1, magRes: 0.65, healer: true, scale: 1.06, special: "medic",
      tag: "58%魔抗・鬼火護符回血", counter: "物理穿透＋封療＋真傷剋制"
    },
    boss_bear: {
      id: "boss_bear", name: "🐻 黑熊魔將", sprite: "boss_bear",
      hp: 3200, shield: 1100, speed: 44, gold: 55, meatRate: 1.0, meatVal: 15, exp: 210, pts: 480, dmg: 6, atkDmg: 95, campDmg: 48, blockWeight: 3, armor: 0.48, boss: true, scale: 1.72,
      tag: "重裝大將・狼牙重擊", counter: "半血狂暴再盾｜開破甲與全軍無雙集火！"
    },
    boss_tiger: {
      id: "boss_tiger", name: "🐯 金虎魔將", sprite: "boss_tiger",
      hp: 5200, shield: 1600, speed: 46, gold: 75, meatRate: 1.0, meatVal: 24, exp: 310, pts: 750, dmg: 8, atkDmg: 118, campDmg: 62, blockWeight: 3, armor: 0.42, magRes: 0.38, boss: true, scale: 1.85,
      tag: "獸軍大將・大量鮮肉", counter: "高攻狂暴｜吃肉犒賞三軍＋全軍齊放無雙！"
    },
    boss_dragon: {
      id: "boss_dragon", name: "🐉 墨焰魔龍王", sprite: "boss_dragon",
      hp: 7500, shield: 2200, speed: 42, gold: 110, meatRate: 1.0, meatVal: 38, exp: 440, pts: 1100, dmg: 12, atkDmg: 135, campDmg: 78, blockWeight: 0, armor: 0.40, magRes: 0.40, healer: true, flying: true, boss: true, scale: 1.98,
      tag: "終極魔龍・盤空霸主", counter: "高血厚盾自回血｜封療＋碎盾＋全軍衝陣無雙！"
    }
  };

  function makeWaves(theme) {
    const midBoss = theme === "snow" || theme === "allstar" ? "boss_tiger" : "boss_bear";
    const midBoss2 = theme === "classic" ? "boss_bear" : "boss_tiger";
    const endBoss = theme === "classic" ? "boss_tiger" : "boss_dragon";
    const isAllStar = theme === "allstar";
    // ⚖️ v9.7 拉大怪海數量與間距（小兵變多、拉開距離不再擠成 2 刀坨）、提早考驗兵種分工、W10 設為新手大考牆、修復 W11 奶媽海！
    return [
      /* W01 鼠狼開胃（剛好夠打！） */ { groups: [{ t: "rat", n: 26, iv: 0.96 }, { t: "wolf", n: 8, iv: 1.12 }] },
      /* W02 怪海拉長線 */ { groups: [{ t: "rat", n: 36, iv: 0.88 }, { t: "wolf", n: 12, iv: 1.05 }] },
      /* W03 重甲初考(考破甲/法師) */ { groups: [{ t: "boar", n: 4, iv: 1.55 }, { t: "rat", n: 34, iv: 0.88 }, { t: "snake", n: 9, iv: 1.08 }] },
      /* W04 空軍考題(考弓手/對空法) */ { groups: [{ t: "rat", n: 28, iv: 0.90 }, { t: "bat", n: 7, iv: 1.18 }, { t: "wolf", n: 14, iv: 1.00 }] },
      /* W05 藍盾鐵龜初現(考碎盾手!) */ { groups: [{ t: "turtle", n: 4, iv: 1.65 }, { t: "raccoon", n: 5, iv: 1.35 }, { t: "rat", n: 36, iv: 0.84 }] },
      /* W06 重甲＋藍盾雙考 */ { groups: [{ t: "turtle", n: 5, iv: 1.50 }, { t: "boar", n: 6, iv: 1.40 }, { t: "wolf", n: 16, iv: 0.96 }] },
      /* W07 潛行＋奶媽初登場 */ { groups: [{ t: "rat", n: 34, iv: 0.82 }, { t: "cat", n: 8, iv: 1.10 }, { t: "fox", n: 2, iv: 1.80 }, { t: "bat", n: 6, iv: 1.12 }] },
      /* W08 首王壓境（打贏送流派3選1！） */ { groups: [{ t: "boar", n: 3, iv: 1.45 }, { t: midBoss, n: 1, iv: 2.2 }, { t: "fox", n: 2, iv: 1.85 }, { t: "rat", n: 36, iv: 0.78 }] },
      /* W09 雙線快慢混編 */ { groups: [{ t: "turtle", n: 4, iv: 1.45 }, { t: "cat", n: 11, iv: 0.98 }, { t: "snake", n: 14, iv: 0.95 }, { t: "rat", n: 34, iv: 0.76 }] },
      /* W10 🧱 新手大考牆（多兵種混編＋雙重壓力，裸裝 Lv.1 須回練武堂養將！） */ { groups: [
        { t: "turtle", n: 5, iv: 1.40 }, { t: "boar", n: 6, iv: 1.30 },
        { t: "bat", n: 10, iv: 0.98 }, { t: "fox", n: 3, iv: 1.75 },
        { t: "wolf", n: 20, iv: 0.85 }, { t: "rat", n: 42, iv: 0.72 }
      ] },
      /* W11 修正奶媽數（3 奶媽合理編制） */ { groups: [{ t: "turtle", n: 5, iv: 1.40 }, { t: "fox", n: 2, iv: 1.90 }, { t: "crow", n: 1, iv: 2.00 }, { t: "wolf", n: 20, iv: 0.84 }, { t: "rat", n: 36, iv: 0.72 }] },
      /* W12 疾速突襲長線 */ { groups: [{ t: "cat", n: 13, iv: 0.92 }, { t: "wolf", n: 24, iv: 0.80 }, { t: "bat", n: 10, iv: 0.96 }, { t: "raccoon", n: 6, iv: 1.25 }] },
      /* W13 鋼鐵重裝推進 */ { groups: [{ t: "turtle", n: 6, iv: 1.35 }, { t: "boar", n: 7, iv: 1.28 }, { t: "fox", n: 3, iv: 1.75 }, { t: "rat", n: 44, iv: 0.68 }] },
      /* W14 二王決戰（打贏送流派3選1！） */ { groups: [{ t: midBoss2, n: 1, iv: 2.2 }, { t: "boar", n: 5, iv: 1.30 }, { t: "bat", n: 10, iv: 0.94 }, { t: "crow", n: 2, iv: 1.85 }, { t: "wolf", n: 22, iv: 0.78 }] },
      /* W15 暗影空襲海 */ { groups: [{ t: "cat", n: 15, iv: 0.88 }, { t: "bat", n: 12, iv: 0.90 }, { t: "crow", n: 3, iv: 1.70 }, { t: "rat", n: 44, iv: 0.66 }] },
      /* W16 重盾雙坦聯軍 */ { groups: [{ t: "turtle", n: 6, iv: 1.30 }, { t: "boar", n: 8, iv: 1.20 }, { t: "fox", n: 3, iv: 1.65 }, { t: "raccoon", n: 7, iv: 1.15 }] },
      /* W17 狂潮長陣奔襲 */ { groups: [{ t: "rat", n: 50, iv: 0.62 }, { t: "wolf", n: 26, iv: 0.74 }, { t: "cat", n: 14, iv: 0.86 }, { t: "bat", n: 12, iv: 0.88 }] },
      /* W18 雙王前哨 */ { groups: [{ t: "boss_bear", n: 1, iv: 2.0 }, { t: "turtle", n: 6, iv: 1.28 }, { t: "boar", n: 6, iv: 1.22 }, { t: "crow", n: 3, iv: 1.65 }, { t: "fox", n: 2, iv: 1.80 }] },
      /* W19 全兵種總攻 */ { groups: [{ t: "turtle", n: 6, iv: 1.25 }, { t: "boar", n: 7, iv: 1.18 }, { t: "cat", n: 15, iv: 0.82 }, { t: "bat", n: 12, iv: 0.86 }, { t: "fox", n: 3, iv: 1.65 }, { t: "rat", n: 46, iv: 0.64 }] },
      /* W20 終極決戰 */ { groups: [
        { t: "turtle", n: 6, iv: 1.22 },
        { t: endBoss, n: 1, iv: 2.4 },
        ...(isAllStar ? [{ t: "boss_tiger", n: 1, iv: 2.8 }] : [{ t: "boss_bear", n: 1, iv: 2.8 }]),
        { t: "crow", n: 3, iv: 1.65 },
        { t: "bat", n: 11, iv: 0.88 },
        { t: "cat", n: 14, iv: 0.82 },
        { t: "rat", n: 46, iv: 0.64 }
      ] }
    ];
  }

  function makeEndlessWave(waveIdx) {
    const k = Math.max(1, waveIdx - 11);
    const isBoss = (waveIdx + 1) % 5 === 0;
    const isMiniBoss = !isBoss && (waveIdx + 1) % 3 === 0;
    const iv = Math.max(0.085, 0.22 - k * 0.008);
    const groups = [
      { t: "rat", n: 34 + Math.min(54, k * 4), iv: Math.max(0.08, iv - 0.04) },
      { t: "wolf", n: 18 + Math.min(28, k * 2), iv: iv + 0.02 },
      { t: "boar", n: 10 + Math.min(20, k * 2), iv: iv + 0.06 },
      { t: "turtle", n: 10 + Math.min(20, k * 2), iv: iv + 0.07 },
      { t: "bat", n: 14 + Math.min(26, k * 2), iv: iv + 0.02 },
      { t: "crow", n: 7 + Math.min(14, k), iv: iv + 0.10 }
    ];
    if (isBoss) {
      const cyc = ((waveIdx + 1) / 5) % 3;
      const bType = cyc === 0 ? "boss_dragon" : (cyc === 1 ? "boss_tiger" : "boss_bear");
      const cnt = 1 + Math.floor(k / 6);
      groups.splice(2, 0, { t: bType, n: cnt, iv: 1.6 });
      if (k >= 6) groups.splice(4, 0, { t: "boss_tiger", n: 1, iv: 2.0 });
    } else if (isMiniBoss && k >= 3) {
      groups.splice(2, 0, { t: "boss_bear", n: 1, iv: 1.6 });
    }
    return { groups };
  }

  const MODE_B_FIELD = {
    enemySpawnY: 385,
    campY: 945,
    campX: 400,
    monarchX: 718,
    monarchY: 665,
    minX: 82,
    maxX: 695,
    minY: 360,
    maxY: 975
  };

  // 👑 君主特殊條件場邊督戰指令（75% 神指令大 Buff / 25% 搞笑瞎指揮短 Debuff）
  const MONARCH_COMMANDS = {
    liubei: {
      condLabel: "陣亡8兵 或 激戰88秒",
      rally: [
        { say: "哭啥！草鞋掉了再編就好，全體立正！", tag: "📣皇叔重整・解慌亂+10士氣" },
        { say: "兄弟別慌！撐過這波戰斧大骨吃到飽！", tag: "📣皇叔激勵・解慌亂+10士氣" }
      ],
      good: [
        { say: "兄弟撐住！打完加菜啃大骨！", morale: 5, buff: "atk", val: 0.20, healPct: 0.10, spawnShield: 1, dur: 5.0, tag: "💚士氣+5・回血+贈1重盾" },
        { say: "仁德感天！全軍士氣振奮！",   morale: 6, buff: "rage", val: 16, healPct: 0.08, dur: 4.5, tag: "💚士氣+6・全將+16%怒" }
      ],
      bad: [
        { say: "等等！山豬眼神好無辜，輕點打！", morale: -4, debuff: "atk", val: -0.14, healPct: 0.12, spawnShield: 1, dur: 3.5, tag: "😅皇叔心軟：士氣-4(但補1重盾!)" },
        { say: "先停一下，我草鞋鞋帶鬆了！",     morale: -3, debuff: "spd", val: -0.14, gold: 34, dur: 3.2, tag: "😅綁鞋帶：士氣-3(撿到💰34)" }
      ]
    },
    caocao: {
      condLabel: "累計擊殺48敵 或 激戰88秒",
      rally: [
        { say: "誰敢逃跑晚上沒收罐頭！給我頂回去！", tag: "📣丞相喝斥・解慌亂+10士氣" },
        { say: "慌什麼！孤在這裡盯著，通通歸隊！",   tag: "📣魏武重整・解慌亂+10士氣" }
      ],
      good: [
        { say: "寧教我負天下狗！全軍壓過去！", morale: 6, buff: "spd", val: 0.22, shieldPct: 0.14, dur: 5.0, tag: "👑士氣+6・全軍護盾+速" },
        { say: "孤親自督陣，暴擊給我拉滿！",   morale: 5, buff: "crit", val: 0.18, shieldPct: 0.12, dur: 5.0, tag: "👑士氣+5・護盾+暴18%" }
      ],
      bad: [
        { say: "孤頭風發作，安靜三秒不准吵！", morale: 6, debuff: "spd", val: -0.16, rage: 18, dur: 3.2, tag: "😅丞相頭風：速-16%(憋出士氣+6＆怒!)" },
        { say: "隊形歪了！全部退半步重排！",   morale: -4, debuff: "atk", val: -0.14, shieldPct: 0.20, dur: 3.2, tag: "😅強迫症：士氣-4(全軍補20%厚盾)" }
      ]
    },
    sunquan: {
      condLabel: "點燃24次/賺💰420 或 激戰88秒",
      rally: [
        { say: "穩住！撐過這波全營發三倍獎金！",   tag: "📣江東撒幣・解慌亂+10士氣" },
        { say: "不准退！退一步年終獎金直接歸零！", tag: "📣老闆查勤・解慌亂+10士氣" }
      ],
      good: [
        { say: "預算無上限！給我往死裡燒！", morale: 5, buff: "burn", val: 0.22, gold: 32, dur: 5.0, tag: "🔥士氣+5・全場燒+💰32" },
        { say: "江東富二代發獎金啦！衝！",   morale: 6, buff: "spd",  val: 0.22, gold: 36, dur: 5.0, tag: "🔥士氣+6・全軍速+💰36" }
      ],
      bad: [
        { say: "報表算錯，先扣一半加班費！", morale: -5, debuff: "spd", val: -0.14, gold: 60, dur: 3.5, tag: "😅砍加班費：士氣-5(省出💰60狂招兵!)" },
        { say: "油價漲了，火先開小一點！",   morale: -4, debuff: "atk", val: -0.14, gold: 52, dur: 3.5, tag: "😅省火油錢：士氣-4(省出💰52!)" }
      ]
    }
  };

  // 🎭 A / B 模式共通突發搞笑事件池（不一定有獎勵，主打一個出其不意讓你笑出來！）
  const FUNNY_EVENTS = [
    { id: "delivery",    icon: "🛵", img: "event_delivery", title: "木牛流馬急件外送！", msg: "軍糧送到指定武將嘴邊！停下來吃 2.8 秒，吃完隨機大補或吃太撐！", dur: 7.5 },
    { id: "blow_dryer",  icon: "💨", img: "event_dryer",    title: "諸葛借東風吹過頭！", msg: "強風直吹 2～3 隻犬將炸成大毛球！毛遮住眼睛攻速 -28%！", dur: 6.5 },
    { id: "giant_bone",  icon: "🦴", img: "event_bone",     title: "曹公望骨止渴！",     msg: "場中掉下醬香大骨頭，敵我貪吃犬當場分心聞味道 2.5 秒！", dur: 5.5 },
    { id: "warm_wine",   icon: "🍷", img: "",               title: "溫酒斬華雄・酒還沒溫！", msg: "武將先喝一口溫酒停手 1.8 秒，隨即酒壯狗膽暴擊 +45%！", dur: 5.5 },
    { id: "jianggan",    icon: "📜", img: "",               title: "蔣幹盜書大烏龍！",   msg: "蔣幹誤偷我軍「狗糧採購單」，敵軍看傻暈眩 2.5 秒！", dur: 5.2 },
    { id: "sudden_rain", icon: "🌧️", img: "",               title: "赤壁借風變雷陣雨！", msg: "周瑜：「剛點的火！」諸葛亮：「借東風不保固下雨」（雷傷 +40%）", dur: 6.0 },
    { id: "empty_fort",  icon: "🏯", img: "event_camera",   title: "孔明空城計開演！",   msg: "城樓琴聲響起，敵軍懷疑有埋伏集體停步 2.2 秒！", dur: 4.8 }
  ];

  // =========================================================
  // 🎯⚡🌊💚 v7.2 模式 A 四大職責分家表（各司其職，絕不人人全能！）
  // =========================================================
  const HERO_ROLES = {
    // 蜀漢
    liubei:        { type: "support", badge: "👑純輔光環", cls: "role-sup",  desc: "不攻擊｜灌怒＋懸賞金（B模式可補血）" },
    guanyu:        { type: "aoe",     badge: "🌊純清怪海", cls: "role-aoe",  desc: "大範圍掃脆皮｜弱點：打藍盾＆重甲刮痧" },
    zhangfei:      { type: "cc",      badge: "💫暈控封療", cls: "role-mul",  desc: "群暈擊退＋封療｜弱點：傷害低需隊友收" },
    zhaoyun:       { type: "shred",   badge: "💎極速碎盾", cls: "role-sgl",  desc: "單體連刺爆藍盾｜弱點：清不動大片怪海" },
    machao:        { type: "breaker", badge: "🛡️破甲斬王", cls: "role-sgl",  desc: "單體扒重甲斬王｜弱點：一次只打一隻" },
    huangzhong:    { type: "ranged",  badge: "🏹超遠對空", cls: "role-sgl",  desc: "全場狙飛怪與王｜弱點：打地面重甲較弱" },
    zhuge:         { type: "mage",    badge: "🔮雷緩破隱", cls: "role-mul",  desc: "連鎖感電緩速破隱｜弱點：直傷低靠狀態" },
    // 曹魏
    caocao:        { type: "support", badge: "👑純輔光環", cls: "role-sup",  desc: "不攻擊｜賜必暴＋敵易傷（B模式套盾）" },
    dianwei:       { type: "aoe",     badge: "🌊純清怪海", cls: "role-aoe",  desc: "雙戟狂掃怪海｜弱點：打藍盾＆重甲刮痧" },
    xuchu:         { type: "cc",      badge: "💫重錘暈控", cls: "role-mul",  desc: "高率群暈＋封療｜弱點：攻速慢傷害偏低" },
    xiahoudun:     { type: "breaker", badge: "🛡️破甲重斬", cls: "role-sgl",  desc: "單體重劈扒重甲｜弱點：遇怪海容易漏" },
    zhangliao:     { type: "shred",   badge: "💎極速碎盾", cls: "role-sgl",  desc: "極速連斬爆藍盾｜弱點：單體清海吃力" },
    simayi:        { type: "mage",    badge: "🔮毒咒對空", cls: "role-mul",  desc: "暗影真傷＋對空反隱｜弱點：爆發較慢" },
    guojia:        { type: "mage",    badge: "🔮寒冰對空", cls: "role-mul",  desc: "強緩凍結＋對空破防｜弱點：直傷極低" },
    // 東吳
    sunquan:       { type: "support", badge: "👑純輔光環", cls: "role-sup",  desc: "不攻擊｜賜疾速傳火賺錢（B模式可補血）" },
    zhouyu:        { type: "mage",    badge: "🔮烈焰傳火", cls: "role-mul",  desc: "點火無視物防＋對空｜弱點：單下直傷低" },
    luxun:         { type: "mage",    badge: "🔮連營引爆", cls: "role-mul",  desc: "引爆著火敵真傷｜弱點：需先點火才痛" },
    lumeng:        { type: "breaker", badge: "🛡️破甲封療", cls: "role-sgl",  desc: "單體斬王＋100%封療反隱｜弱點：無範圍" },
    ganning:       { type: "aoe",     badge: "🌊掃海震暈", cls: "role-aoe",  desc: "快刀掃海＋鐵錨暈控｜弱點：打藍盾刮痧" },
    taishici:      { type: "shred",   badge: "💎雙矢碎盾", cls: "role-sgl",  desc: "遠距雙連爆藍盾對空｜弱點：打重甲吃力" },
    sunshangxiang: { type: "ranged",  badge: "🏹彈射對空", cls: "role-sgl",  desc: "火輪彈射對空傳火｜弱點：打重甲刮痧" },
    lubu:          { type: "legend",  badge: "👹傳奇孤狼", cls: "role-sgl",  desc: "震懾橫掃斬殺｜弱點：造價高不吃羈絆" },
    demon_guanyu:  { type: "demon",   badge: "🩸血煞收割", cls: "role-sgl",  desc: "A後半段倍傷處決｜B入魔燃血狂吸" }
  };

  // 🎯 v7.8 模式 A 專屬平衡射程（與模式 B 寬場風箏脫鉤，防止遠程在塔防打全場！）
  const MODE_A_RANGE = {
    guanyu: 178, zhangfei: 168, dianwei: 176, xuchu: 172, ganning: 170, lubu: 184, demon_guanyu: 186,
    zhaoyun: 186, machao: 184, xiahoudun: 182, zhangliao: 186, luxun: 202, lumeng: 196,
    zhuge: 236, simayi: 236, guojia: 232, zhouyu: 234, sunshangxiang: 234,
    huangzhong: 276, taishici: 262,
    liubei: 245, caocao: 245, sunquan: 245
  };

  // 🌳 v8.0 武將「專屬特質成長」＋「技能樹（Lv.2/4/5 覺醒 A/B）」＋「Lv.3 職責專長深造（依各將定位訂製，絕不全員通用！）」
  // 每升 1 級除解鎖專屬技能外，還會依武將職責自動強化其核心強項！
  const HERO_SPECIALTY_GROWTH = {
    // 蜀漢
    liubei:        { label: "仁德光環", auraAdd: 0.08, healAdd: 0.16, dmgAdd: 0.06 },
    guanyu:        { label: "武聖破陣", dmgAdd: 0.13, penAdd: 0.08, critAdd: 0.03 },
    zhangfei:      { label: "震地重控", dmgAdd: 0.09, hpAdd: 0.16, redAdd: 0.03 },
    zhaoyun:       { label: "銀槍極速", rateAdd: 0.08, critAdd: 0.04, dmgAdd: 0.09 },
    machao:        { label: "錦馬重槍", dmgAdd: 0.14, penAdd: 0.09, bossDmgAdd: 0.08 },
    huangzhong:    { label: "定軍狙王", rangeAdd: 0.07, critMAdd: 0.18, dmgAdd: 0.12 },
    zhuge:         { label: "天雷運籌", dmgAdd: 0.12, rangeAdd: 0.05, rateAdd: 0.05 },
    // 曹魏
    caocao:        { label: "奸雄號令", auraAdd: 0.08, healAdd: 0.15, dmgAdd: 0.07 },
    dianwei:       { label: "惡來橫掃", dmgAdd: 0.12, hpAdd: 0.15, penAdd: 0.06 },
    xuchu:         { label: "虎癡重錘", dmgAdd: 0.10, hpAdd: 0.18, redAdd: 0.03 },
    xiahoudun:     { label: "剛烈破軍", dmgAdd: 0.15, penAdd: 0.09, critMAdd: 0.14 },
    zhangliao:     { label: "逍遙突襲", rateAdd: 0.09, critAdd: 0.04, dmgAdd: 0.10 },
    simayi:        { label: "冢虎真傷", dmgAdd: 0.14, rangeAdd: 0.05, bossDmgAdd: 0.07 },
    guojia:        { label: "遺計寒霜", dmgAdd: 0.10, rangeAdd: 0.06, rateAdd: 0.06 },
    // 東吳
    sunquan:       { label: "江東疾火", auraAdd: 0.08, healAdd: 0.14, rateAdd: 0.06 },
    zhouyu:        { label: "赤壁炎海", dmgAdd: 0.13, rangeAdd: 0.06, rateAdd: 0.04 },
    luxun:         { label: "連營爆炎", dmgAdd: 0.14, critAdd: 0.04, rateAdd: 0.05 },
    lumeng:        { label: "白衣斬將", critAdd: 0.05, critMAdd: 0.16, bossDmgAdd: 0.09 },
    ganning:       { label: "錦帆劫掠", rateAdd: 0.09, penAdd: 0.07, dmgAdd: 0.10 },
    taishici:      { label: "神射連矢", rangeAdd: 0.07, rateAdd: 0.08, bossDmgAdd: 0.08 },
    sunshangxiang: { label: "梟姬火輪", rateAdd: 0.08, rangeAdd: 0.05, dmgAdd: 0.10 },
    // 客卿
    lubu:          { label: "鬼神無雙", dmgAdd: 0.15, critAdd: 0.04, critMAdd: 0.16 },
    demon_guanyu:  { label: "血煞收割", dmgAdd: 0.14, critAdd: 0.04, critMAdd: 0.18 }
  };

  // Lv.2 → Lv.3 專屬深化（按武將定位分流，絕不全員塞同一套通用卡！）
  const HERO_LV3_SPECIALS = {
    aoe: [
      { id: "sp_aoe_cleave", icon: "🌊", name: "橫掃千軍", stat: "物/法攻 +22% · 攻速 +10%", dmgAdd: 0.22, rateAdd: 0.10 },
      { id: "sp_aoe_shred",  icon: "🛡️", name: "重刃破堅", stat: "破甲 +26% · 血量 +22%",    penAdd: 0.26, hpAdd: 0.22 }
    ],
    single: [
      { id: "sp_sgl_flurry", icon: "⚡", name: "極速連斬", stat: "攻速 +22% · 暴率 +10%",    rateAdd: 0.22, critAdd: 0.10 },
      { id: "sp_sgl_slayer", icon: "👑", name: "斬將屠王", stat: "對王傷 +32% · 暴傷 +40%",  bossDmgAdd: 0.32, critMAdd: 0.40 }
    ],
    multi: [
      { id: "sp_mul_surge",  icon: "🌩️", name: "秘術連發", stat: "攻速 +20% · 射程 +14%",    rateAdd: 0.20, rangeAdd: 0.14 },
      { id: "sp_mul_pierce", icon: "🔥", name: "靈脈增威", stat: "技能傷害 +24% · 對王 +18%", dmgAdd: 0.24, bossDmgAdd: 0.18 }
    ],
    support: [
      { id: "sp_sup_aura",   icon: "✨", name: "廣域仁政", stat: "光環覆蓋 +24% · 療盾 +26%", auraAdd: 0.24, healAdd: 0.26 },
      { id: "sp_sup_drum",   icon: "🥁", name: "號令催鋒", stat: "施法頻率 +22% · 療盾 +18%", rateAdd: 0.22, healAdd: 0.18 }
    ]
  };

  const HERO_UPGRADE_CHOICES = HERO_LV3_SPECIALS.aoe;



  // 🌳 v8.9 五大職業純化階梯式二選一技能樹（＋傳奇孤狼呂布）：絕不跨界破壞武將特色！
  // 🌳 v9.7 七大獨立純化技能樹（＋傳奇孤狼）：每個定位專屬手感，徹底消滅假分化！
  const HERO_ARCHETYPES = {
    // 🌊 純範圍清海（不給破甲、打藍盾極弱）
    guanyu: "aoe", dianwei: "aoe", ganning: "aoe",
    // 💫 純控場暈眩（專職群暈、擊退、封療，低傷害）
    zhangfei: "cc", xuchu: "cc",
    // 💎 極速碎盾（單體高頻爆藍盾與回怒）
    zhaoyun: "shred", zhangliao: "shred", taishici: "shred",
    // 🛡️ 破甲斬王（單體深度破防、流血與處決）
    machao: "breaker", xiahoudun: "breaker", lumeng: "breaker",
    // 🏹 遠程對空狙擊（專打飛怪與超遠狙殺）
    huangzhong: "ranged", sunshangxiang: "ranged",
    // 🔮 異常法師（低直傷、專職狀態異常與削抗）
    zhuge: "mage", simayi: "mage", guojia: "mage", zhouyu: "mage", luxun: "mage",
    // 👑 純輔主公（模式 A 純光環經濟／模式 B 保留補血）
    liubei: "support", caocao: "support", sunquan: "support",
    // 👹 傳奇孤狼 / 🩸 血煞魔聖
    lubu: "legend",
    demon_guanyu: "demon"
  };

  const ARCHETYPE_TREES = {
    aoe: {
      roleLabel: "🌊 純範圍清海（不給破甲・專清脆皮怪海）",
      lv2: [
        { key: "A", icon: "🌀", name: "廣域橫掃", stat: "掃擊目標 +2 · 揮砍範圍 +18%", fx: { extraTargets: 2, splashAdd: 0.18 } },
        { key: "B", icon: "💥", name: "連斬收割", stat: "攻速 +18% · 擊殺炸出 35% 濺射", fx: { rateAdd: 0.18, killSplashPct: 0.35 } }
      ],
      A: {
        3: [
          { key: "A3_1", icon: "🌊", name: "半月巨弧", stat: "範圍再 +22% · 目標 +1", fx: { splashAdd: 0.22, extraTargets: 1 } },
          { key: "A3_2", icon: "⚔️", name: "割草重刃", stat: "對無甲脆皮怪海傷害 +38%", fx: { unarmoredDmgAdd: 0.38 } }
        ],
        4: [
          { key: "A4_1", icon: "🌀", name: "橫掃千軍", stat: "目標再 +2 · 攻 +22%", fx: { extraTargets: 2, dmgAdd: 0.22 } },
          { key: "A4_2", icon: "🌪️", name: "旋風連掃", stat: "26% 機率瞬發二連掃", fx: { doubleHitChance: 0.26 } }
        ],
        5: [
          { key: "A5_1", icon: "👑", name: "覆野霸斬", stat: "目標再 +3 · 範圍 +26% · 攻 +24%", fx: { extraTargets: 3, splashAdd: 0.26, dmgAdd: 0.24 } },
          { key: "A5_2", icon: "🔥", name: "無雙割草", stat: "二連掃機率 +28% · 無甲怪海再 +35%", fx: { doubleHitChance: 0.28, unarmoredDmgAdd: 0.35 } }
        ]
      },
      B: {
        3: [
          { key: "B3_1", icon: "⚡", name: "狂風快斬", stat: "攻速再 +24% · 20% 機率二連斬", fx: { rateAdd: 0.24, doubleHitChance: 0.20 } },
          { key: "B3_2", icon: "💥", name: "連環屍爆", stat: "擊殺濺射升至 75%（範圍擴大）", fx: { killSplashPct: 0.40, splashAdd: 0.16 } }
        ],
        4: [
          { key: "B4_1", icon: "🔥", name: "嗜血狂攻", stat: "攻速 +22% · 單下攻 +24%", fx: { rateAdd: 0.22, dmgAdd: 0.24 } },
          { key: "B4_2", icon: "🌋", name: "爆裂餘震", stat: "擊殺濺射再 +40% 並附 0.5s 震暈", fx: { killSplashPct: 0.40, splashStun: 0.5 } }
        ],
        5: [
          { key: "B5_1", icon: "👑", name: "疾刃風暴", stat: "攻速 +32% · 二連斬再 +24%", fx: { rateAdd: 0.32, doubleHitChance: 0.24 } },
          { key: "B5_2", icon: "💥", name: "屍橫遍野", stat: "擊殺濺射再 +55% · 濺射暈 0.8s", fx: { killSplashPct: 0.55, splashStun: 0.3 } }
        ]
      }
    },

    cc: {
      roleLabel: "💫 純硬控暈眩（低傷害・專職留人、擊退與封療）",
      lv2: [
        { key: "A", icon: "💫", name: "重壓長暈", stat: "暈眩機率 +18% · 控場時間 +40%", fx: { stunChanceAdd: 0.18, ccDurAdd: 0.40 } },
        { key: "B", icon: "🚫", name: "震地封療", stat: "震地範圍 +24% · 命中 100% 封療", fx: { splashAdd: 0.24, antiHealSet: 1.00 } }
      ],
      A: {
        3: [
          { key: "A3_1", icon: "💨", name: "斷橋擊退", stat: "每 3 擊重錘震退範圍敵 42px", fx: { ccKnockback: 42 } },
          { key: "A3_2", icon: "💔", name: "震盪易傷", stat: "被暈眩敵軍受全隊傷害 +28%", fx: { vulnOnHit: 1.28 } }
        ],
        4: [
          { key: "A4_1", icon: "💫", name: "連環定身", stat: "暈眩機率再 +20% · 攻速 +18%", fx: { stunChanceAdd: 0.20, rateAdd: 0.18 } },
          { key: "A4_2", icon: "⛓️", name: "泥沼重壓", stat: "命中附加 48% 強緩速 4 秒", fx: { mageSlowSet: 0.48 } }
        ],
        5: [
          { key: "A5_1", icon: "👑", name: "長坂絕響", stat: "震退升至 68px · 控場時間再 +50%", fx: { ccKnockback: 26, ccDurAdd: 0.50 } },
          { key: "A5_2", icon: "💥", name: "暈傷翻倍", stat: "易傷升至 +46% · 暈率再 +18%", fx: { vulnOnHit: 1.46, stunChanceAdd: 0.18 } }
        ]
      },
      B: {
        3: [
          { key: "B3_1", icon: "🌊", name: "大震波紋", stat: "震地範圍再 +26% · 目標 +3", fx: { splashAdd: 0.26, extraTargets: 3 } },
          { key: "B3_2", icon: "👁️", name: "怒吼破隱", stat: "震地強制揭露潛行並緩速 40%", fx: { trueSight: true, mageSlowSet: 0.40 } }
        ],
        4: [
          { key: "B4_1", icon: "🚫", name: "絕育封域", stat: "封療延長 +50% · 附全隊易傷 +30%", fx: { ccDurAdd: 0.50, vulnOnHit: 1.30 } },
          { key: "B4_2", icon: "⚡", name: "疾速重踏", stat: "攻速 +28% · 暈眩機率 +15%", fx: { rateAdd: 0.28, stunChanceAdd: 0.15 } }
        ],
        5: [
          { key: "B5_1", icon: "👑", name: "撼岳天威", stat: "全範圍大震(+30%) · 必緩 55% ＋ 100%封療", fx: { splashAdd: 0.30, mageSlowSet: 0.55, antiHealSet: 1.00 } },
          { key: "B5_2", icon: "🔥", name: "控場反噬", stat: "攻速 +25% · 暈眩觸發 35% 額外真傷餘震", fx: { rateAdd: 0.25, killSplashPct: 0.45, splashStun: 0.6 } }
        ]
      }
    },

    shred: {
      roleLabel: "💎 極速碎盾（單體連擊・專爆藍條護盾與高速收割）",
      lv2: [
        { key: "A", icon: "💎", name: "專精碎盾", stat: "對藍條護盾傷害 +120% · 破盾回 20% 怒", fx: { shieldDmgAdd: 1.20, critRage: 3 } },
        { key: "B", icon: "⚡", name: "疾影連刺", stat: "攻速 +32% · 22% 機率二連刺", fx: { rateAdd: 0.32, doubleHitChance: 0.22 } }
      ],
      A: {
        3: [
          { key: "A3_1", icon: "💥", name: "碎盾爆破", stat: "敲破護盾當場炸出 240% 真傷！", fx: { shieldBurstMul: 2.4 } },
          { key: "A3_2", icon: "⚡", name: "破盾震暈", stat: "碎盾傷再 +90% · 破盾額外暈 1.2s", fx: { shieldDmgAdd: 0.90, shieldStun: 1.2 } }
        ],
        4: [
          { key: "A4_1", icon: "🌀", name: "越刺越快", stat: "連打同目標疊攻速（上限 +52%）", fx: { rampSpdMax: 0.52 } },
          { key: "A4_2", icon: "💥", name: "暴擊碎甲", stat: "暴率 +18% · 暴傷 +55%", fx: { critAdd: 0.18, critMAdd: 0.55 } }
        ],
        5: [
          { key: "A5_1", icon: "👑", name: "天崩碎盾", stat: "碎盾爆破升至 380% 真傷 · 攻速 +28%", fx: { shieldBurstMul: 3.8, rateAdd: 0.28 } },
          { key: "A5_2", icon: "🔥", name: "七進狂瀾", stat: "對有盾目標必暴 · 二連刺 +26%", fx: { shieldDmgAdd: 1.40, doubleHitChance: 0.26 } }
        ]
      },
      B: {
        3: [
          { key: "B3_1", icon: "🌀", name: "極限疊速", stat: "連打同目標疊速上限 +55% · 攻速 +18%", fx: { rampSpdMax: 0.55, rateAdd: 0.18 } },
          { key: "B3_2", icon: "🎯", name: "高頻會心", stat: "暴擊率 +22% · 暴擊額外 +3% 怒", fx: { critAdd: 0.22, critRage: 3 } }
        ],
        4: [
          { key: "B4_1", icon: "⚡", name: "三連幻影", stat: "二連刺機率再 +24% · 碎盾傷 +80%", fx: { doubleHitChance: 0.24, shieldDmgAdd: 0.80 } },
          { key: "B4_2", icon: "💥", name: "致命連刺", stat: "暴擊傷害 +95% · 攻 +18%", fx: { critMAdd: 0.95, dmgAdd: 0.18 } }
        ],
        5: [
          { key: "B5_1", icon: "👑", name: "無影神速", stat: "攻速 +40% · 二連刺再 +26%", fx: { rateAdd: 0.40, doubleHitChance: 0.26 } },
          { key: "B5_2", icon: "🔥", name: "暴走處決", stat: "暴率 +22% · 暴傷 +110% · 碎盾 +90%", fx: { critAdd: 0.22, critMAdd: 1.10, shieldDmgAdd: 0.90 } }
        ]
      }
    },

    breaker: {
      roleLabel: "🛡️ 破甲斬王（單體重殺・專扒重甲物防與處決魔王）",
      lv2: [
        { key: "A", icon: "🛡️", name: "深度破甲", stat: "無視 48% 物防 · 命中扒甲 55%（全隊受益！）", fx: { penAdd: 0.48, armorBreakSet: 0.55 } },
        { key: "B", icon: "👑", name: "斬將屠王", stat: "單體攻 +28% · 對頭目與菁英傷 +34%", fx: { dmgAdd: 0.28, bossDmgAdd: 0.34 } }
      ],
      A: {
        3: [
          { key: "A3_1", icon: "🔨", name: "徹底碎甲", stat: "命中扒甲升至 72% · 無視物防再 +20%", fx: { armorBreakSet: 0.72, penAdd: 0.20 } },
          { key: "A3_2", icon: "💔", name: "破防易傷", stat: "破甲同時附加全隊易傷 +24%", fx: { vulnOnHit: 1.24 } }
        ],
        4: [
          { key: "A4_1", icon: "⚔️", name: "重刃穿透", stat: "單體攻 +30% · 對王傷 +28%", fx: { dmgAdd: 0.30, bossDmgAdd: 0.28 } },
          { key: "A4_2", icon: "💀", name: "重甲處決", stat: "直接斬殺 <16% 血敵（頭目 <7%）", fx: { execAdd: 0.16 } }
        ],
        5: [
          { key: "A5_1", icon: "👑", name: "萬甲皆崩", stat: "命中扒甲 90% · 無視 85% 物防 · 攻 +32%", fx: { armorBreakSet: 0.90, penAdd: 0.30, dmgAdd: 0.32 } },
          { key: "A5_2", icon: "🔥", name: "鬼神斬將", stat: "對王傷再 +48% · 斬殺線升至 22%（王 10%）", fx: { bossDmgAdd: 0.48, execAdd: 0.06 } }
        ]
      },
      B: {
        3: [
          { key: "B3_1", icon: "💥", name: "一擊必殺", stat: "暴傷 +80% · 暴率 +14%", fx: { critMAdd: 0.80, critAdd: 0.14 } },
          { key: "B3_2", icon: "💀", name: "冷血收頭", stat: "直接斬殺 <18% 血敵（頭目 <8%）", fx: { execAdd: 0.18 } }
        ],
        4: [
          { key: "B4_1", icon: "👑", name: "獵王無雙", stat: "對王與菁英再 +42% · 破防 +35%", fx: { bossDmgAdd: 0.42, penAdd: 0.35 } },
          { key: "B4_2", icon: "🩸", name: "剛烈重劈", stat: "單體攻 +38% · 暴傷 +60%", fx: { dmgAdd: 0.38, critMAdd: 0.60 } }
        ],
        5: [
          { key: "B5_1", icon: "🐉", name: "絕命一斬", stat: "單體攻 +46% · 暴傷 +100% · 無視 55% 防", fx: { dmgAdd: 0.46, critMAdd: 1.00, penAdd: 0.55 } },
          { key: "B5_2", icon: "💀", name: "斬首封喉", stat: "對王再 +50% · 斬殺線升至 24%（王 11%）", fx: { bossDmgAdd: 0.50, execAdd: 0.06 } }
        ]
      }
    },

    ranged: {
      roleLabel: "🏹 遠程對空狙擊（超遠射程・專剋空中飛怪與遠點狙王）",
      lv2: [
        { key: "A", icon: "🎯", name: "百步穿楊", stat: "射程 +20% · 對王與遠距傷 +32%", fx: { rangeAdd: 0.20, bossDmgAdd: 0.32 } },
        { key: "B", icon: "🦅", name: "防空天網", stat: "對空中飛怪傷害 +75% · 攻速 +22%", fx: { airDmgAdd: 0.75, rateAdd: 0.22 } }
      ],
      A: {
        3: [
          { key: "A3_1", icon: "💥", name: "鷹眼致命", stat: "暴擊率 +20% · 暴擊傷害 +65%", fx: { critAdd: 0.20, critMAdd: 0.65 } },
          { key: "A3_2", icon: "🎯", name: "千里鎖定", stat: "射程再 +24% · 攻 +24%", fx: { rangeAdd: 0.24, dmgAdd: 0.24 } }
        ],
        4: [
          { key: "A4_1", icon: "👑", name: "定軍狙王", stat: "對頭目與宿敵再 +44% · 無視 35% 防", fx: { bossDmgAdd: 0.44, penAdd: 0.35 } },
          { key: "A4_2", icon: "🔥", name: "裂空爆矢", stat: "暴傷再 +90% · 暴擊額外 +4% 怒", fx: { critMAdd: 0.90, critRage: 4 } }
        ],
        5: [
          { key: "A5_1", icon: "🐉", name: "神弓貫日", stat: "全圖極遠狙擊(+28%) · 單矢攻 +45% · 暴傷 +85%", fx: { rangeAdd: 0.28, dmgAdd: 0.45, critMAdd: 0.85 } },
          { key: "A5_2", icon: "💀", name: "絕殺飛將", stat: "對王傷再 +48% · 斬殺 <20% 殘血（王 9%）", fx: { bossDmgAdd: 0.48, execAdd: 0.20 } }
        ]
      },
      B: {
        3: [
          { key: "B3_1", icon: "⚡", name: "連珠快箭", stat: "攻速再 +26% · 26% 機率雙發連射", fx: { rateAdd: 0.26, doubleHitChance: 0.26 } },
          { key: "B3_2", icon: "🦅", name: "落雁震落", stat: "對空傷再 +85% · 擊中空軍附 45% 緩速", fx: { airDmgAdd: 0.85, mageSlowSet: 0.45 } }
        ],
        4: [
          { key: "B4_1", icon: "🌪️", name: "暴雨箭幕", stat: "雙發機率再 +22% · 暴率 +18%", fx: { doubleHitChance: 0.22, critAdd: 0.18 } },
          { key: "B4_2", icon: "💥", name: "破空爆裂", stat: "擊殺敵人炸出 50% 空中濺射傷", fx: { killSplashPct: 0.50 } }
        ],
        5: [
          { key: "B5_1", icon: "👑", name: "遮天矢雨", stat: "攻速 +36% · 雙發再 +26% · 對空傷 +90%", fx: { rateAdd: 0.36, doubleHitChance: 0.26, airDmgAdd: 0.90 } },
          { key: "B5_2", icon: "🔥", name: "穿雲絕空", stat: "暴傷 +100% · 擊殺濺射 +55% · 射程 +20%", fx: { critMAdd: 1.00, killSplashPct: 0.55, rangeAdd: 0.20 } }
        ]
      }
    },

    mage: {
      roleLabel: "🔮 異常法師（低直傷・專職強控、破隱與削抗元素）",
      lv2: [
        { key: "A", icon: "❄️", name: "強控緩速", stat: "命中緩速升至 46% · 破隱偵測擴大", fx: { mageSlowSet: 0.46, rangeAdd: 0.12, trueSight: true } },
        { key: "B", icon: "☠️", name: "深層減益", stat: "命中附易傷 +26% · 雙抗 -35% · 封療 75%", fx: { vulnOnHit: 1.26, shredRes: 0.35, antiHealSet: 0.75 } }
      ],
      A: {
        3: [
          { key: "A3_1", icon: "⏳", name: "控場延長", stat: "所有緩速與定身持續時間 +55%", fx: { ccDurAdd: 0.55 } },
          { key: "A3_2", icon: "🌀", name: "術法擴散", stat: "攻擊範圍 +24% · 攻速 +16%", fx: { rangeAdd: 0.24, rateAdd: 0.16 } }
        ],
        4: [
          { key: "A4_1", icon: "🧊", name: "禁足凍結", stat: "每 3 擊強制定身敵軍 1.2 秒", fx: { mageFreezeEvery3: 1.2 } },
          { key: "A4_2", icon: "🌩️", name: "廣域覆蓋", stat: "緩速升至 54% · 範圍再 +18%", fx: { mageSlowSet: 0.54, rangeAdd: 0.18 } }
        ],
        5: [
          { key: "A5_1", icon: "❄️", name: "絕對凍域", stat: "定身升至 1.6s · 緩速 60% · 永久全距反隱", fx: { mageFreezeEvery3: 1.6, mageSlowSet: 0.60, trueSight: true } },
          { key: "A5_2", icon: "🌀", name: "天羅地網", stat: "攻速 +28% · 控場持續再 +50% · 範圍 +22%", fx: { rateAdd: 0.28, ccDurAdd: 0.50, rangeAdd: 0.22 } }
        ]
      },
      B: {
        3: [
          { key: "B3_1", icon: "💔", name: "易傷加深", stat: "命中易傷升至 +38% · 雙抗削弱至 50%", fx: { vulnOnHit: 1.38, shredRes: 0.50 } },
          { key: "B3_2", icon: "🚫", name: "徹底封療", stat: "100% 封療 5 秒（奶媽完全奶不動！）", fx: { antiHealSet: 1.00, ccDurAdd: 0.35 } }
        ],
        4: [
          { key: "B4_1", icon: "☠️", name: "蝕骨破軍", stat: "雙抗削弱升至 65% · 易傷升至 +46%", fx: { shredRes: 0.65, vulnOnHit: 1.46 } },
          { key: "B4_2", icon: "🔥", name: "瘟疫傳染", stat: "帶減益敵軍陣亡時，把易傷與破防傳染周圍 2 敵", fx: { spreadDebuff: 2 } }
        ],
        5: [
          { key: "B5_1", icon: "👑", name: "瓦解軍心", stat: "雙抗削弱 75% · 易傷 +56% · 攻速 +20%", fx: { shredRes: 0.75, vulnOnHit: 1.56, rateAdd: 0.20 } },
          { key: "B5_2", icon: "💥", name: "災厄連環", stat: "死亡傳染 4 敵並引爆周圍 18% 最大血真傷", fx: { spreadDebuff: 4, debuffExplodePct: 0.18 } }
        ]
      }
    },

    support: {
      roleLabel: "👑 純輔光環（A模式純增益無補血｜B模式保留急救）",
      lv2: [
        { key: "A", icon: "⚔️", name: "號令強攻", stat: "光環內全軍攻擊 +22% · 暴傷 +20%", fx: { auraAtkAdd: 0.22, auraCritMAdd: 0.20 } },
        { key: "B", icon: "⚡", name: "急行聚怒", stat: "光環內全軍攻速 +20% · 集怒 +22%", fx: { auraSpdAdd: 0.20, auraRageAdd: 0.22 } }
      ],
      A: {
        3: [
          { key: "A3_1", icon: "🎯", name: "廣域仁政", stat: "光環覆蓋半徑 +32%", fx: { auraAdd: 0.32 } },
          { key: "A3_2", icon: "💥", name: "奮威暴傷", stat: "光環暴傷再 +36% · 暴率 +8%", fx: { auraCritMAdd: 0.36, auraCritAdd: 0.08 } }
        ],
        4: [
          { key: "A4_1", icon: "🔥", name: "三軍猛攻", stat: "光環攻擊再 +20%", fx: { auraAtkAdd: 0.20 } },
          { key: "A4_2", icon: "🎯", name: "致命號令", stat: "光環暴率再 +12% · 暴傷 +32%", fx: { auraCritAdd: 0.12, auraCritMAdd: 0.32 } }
        ],
        5: [
          { key: "A5_1", icon: "👑", name: "皇威全圖", stat: "光環覆蓋全地圖 · 全軍攻擊再 +24%", fx: { auraGlobal: true, auraAtkAdd: 0.24 } },
          { key: "A5_2", icon: "⚔️", name: "霸主軍令", stat: "光環暴傷再 +52% · 暴率 +10%", fx: { auraCritMAdd: 0.52, auraCritAdd: 0.10 } }
        ]
      },
      B: {
        3: [
          { key: "B3_1", icon: "🎯", name: "廣域急行", stat: "光環覆蓋半徑 +32%", fx: { auraAdd: 0.32 } },
          { key: "B3_2", icon: "🔥", name: "戰鼓聚怒", stat: "光環內全軍無雙集怒再 +30%", fx: { auraRageAdd: 0.30 } }
        ],
        4: [
          { key: "B4_1", icon: "💨", name: "疾風行軍", stat: "光環攻速再 +20%", fx: { auraSpdAdd: 0.20 } },
          { key: "B4_2", icon: "⚡", name: "怒潮連發", stat: "光環集怒再 +35% · 攻速 +10%", fx: { auraRageAdd: 0.35, auraSpdAdd: 0.10 } }
        ],
        5: [
          { key: "B5_1", icon: "👑", name: "雷霆全軍", stat: "光環覆蓋全地圖 · 全軍攻速再 +24%", fx: { auraGlobal: true, auraSpdAdd: 0.24 } },
          { key: "B5_2", icon: "🥁", name: "無雙總號", stat: "光環集怒再 +45% · 攻速 +14%", fx: { auraRageAdd: 0.45, auraSpdAdd: 0.14 } }
        ]
      }
    },

    legend: {
      roleLabel: "👹 傳奇孤狼（多面向攻擊＋鬼神震懾｜高價不吃羈絆）",
      lv2: [
        { key: "A", icon: "👁️", name: "鬼神震懾", stat: "震懾範圍擴至 300px · 雜兵與潛行停步 1.8s・破膽降防 35%", fx: { lubuFearRange: 60, lubuFearDur: 0.6, lubuFearShred: 0.35 } },
        { key: "B", icon: "👹", name: "方天戟勢", stat: "橫掃範圍 +25% · 無視 35% 物防 · 攻 +24%", fx: { splashAdd: 0.25, penAdd: 0.35, dmgAdd: 0.24 } }
      ],
      A: {
        3: [
          { key: "A3_1", icon: "⚡", name: "威壓頻發", stat: "震懾冷卻縮短至 4.8s · 破隱全範圍", fx: { lubuFearCdCut: 2.2, trueSight: true } },
          { key: "A3_2", icon: "💔", name: "破膽重創", stat: "對被震懾敵軍傷害 +35%（含頭目）", fx: { lubuFearAmp: 0.35 } }
        ],
        4: [
          { key: "A4_1", icon: "👹", name: "修羅威儀", stat: "震懾停步延至 2.4s · 全敵降雙防 48%", fx: { lubuFearDur: 0.6, lubuFearShred: 0.48 } },
          { key: "A4_2", icon: "💥", name: "誅魂戟威", stat: "對震懾敵暴率 +25% · 攻 +24%", fx: { critAdd: 0.25, dmgAdd: 0.24 } }
        ],
        5: [
          { key: "A5_1", icon: "👑", name: "天下懾服", stat: "全圖震懾波！雜兵定身 2.6s・頭目降防 55%", fx: { lubuFearRange: 300, lubuFearShred: 0.55 } },
          { key: "A5_2", icon: "🔥", name: "魔神審判", stat: "對震懾敵傷再 +45% · 斬殺 <18% 殘血", fx: { lubuFearAmp: 0.45, execAdd: 0.18 } }
        ]
      },
      B: {
        3: [
          { key: "B3_1", icon: "🐎", name: "赤兔奔雷", stat: "攻速 +28% · 目標 +2", fx: { rateAdd: 0.28, extraTargets: 2 } },
          { key: "B3_2", icon: "💀", name: "鬼神斬殺", stat: "無視 50% 物防 · 斬殺 <18% 殘血（王 8%）", fx: { penAdd: 0.15, execAdd: 0.18 } }
        ],
        4: [
          { key: "B4_1", icon: "🌪️", name: "飛將連掃", stat: "30% 機率瞬發二連戟 · 攻 +26%", fx: { doubleHitChance: 0.30, dmgAdd: 0.26 } },
          { key: "B4_2", icon: "💥", name: "破軍一戟", stat: "暴傷 +65% · 對王傷 +35%", fx: { critMAdd: 0.65, bossDmgAdd: 0.35 } }
        ],
        5: [
          { key: "B5_1", icon: "👑", name: "人中呂布", stat: "全傷 +38% · 攻速 +24% · 目標 +2", fx: { dmgAdd: 0.38, rateAdd: 0.24, extraTargets: 2 } },
          { key: "B5_2", icon: "👹", name: "修羅降世", stat: "暴傷 +85% · 斬殺升至 22%（王 10%）", fx: { critMAdd: 0.85, execAdd: 0.04 } }
        ]
      }
    },

    demon: {
      roleLabel: "🩸 血煞獻祭（A後半段處決收割｜B入魔燃血吸血）",
      lv2: [
        { key: "A", icon: "💀", name: "血月處決流", stat: "後半段路徑敵傷 +34% · 斬殺線升至 20%（王 8%）", fx: { demonPathAmp: 0.34, execAdd: 0.02 } },
        { key: "B", icon: "🔥", name: "魔氣狂潮",   stat: "敵亡雙倍疊魔氣 · 攻擊 +22%", fx: { demonFastStack: 1, dmgAdd: 0.22 } }
      ],
      A: {
        3: [
          { key: "A3_1", icon: "🩸", name: "絕命收割", stat: "斬殺線再 +3% · 暴傷 +60%", fx: { execAdd: 0.03, critMAdd: 0.60 } },
          { key: "A3_2", icon: "⚔️", name: "終點死神", stat: "後半段敵傷再 +42% · 無視 35% 物防", fx: { demonPathAmp: 0.42, penAdd: 0.35 } }
        ],
        4: [
          { key: "A4_1", icon: "👑", name: "屠王魔刃", stat: "對頭目與菁英傷 +44% · 暴率 +18%", fx: { bossDmgAdd: 0.44, critAdd: 0.18 } },
          { key: "A4_2", icon: "🛡️", name: "血獄破甲", stat: "命中扒甲 60% · 附全隊易傷 +24%", fx: { armorBreakSet: 0.60, vulnOnHit: 1.24 } }
        ],
        5: [
          { key: "A5_1", icon: "💀", name: "血月終審", stat: "斬殺線升至 26%（王 11%）· 後半段總傷翻倍！", fx: { execAdd: 0.03, demonPathAmp: 0.45 } },
          { key: "A5_2", icon: "🐉", name: "魔聖一刀", stat: "單刀攻 +44% · 暴傷 +95% · 無視 55% 防", fx: { dmgAdd: 0.44, critMAdd: 0.95, penAdd: 0.25 } }
        ]
      },
      B: {
        3: [
          { key: "B3_1", icon: "🌊", name: "血煞刀浪", stat: "滿 5 層魔氣普攻追加黑焰血月浪 · 目標 +2", fx: { demonWaveOn: 1, extraTargets: 2 } },
          { key: "B3_2", icon: "⚡", name: "狂血加速", stat: "攻速 +26% · 每層魔氣額外 +2% 攻速", fx: { rateAdd: 0.26, demonStackSpd: 0.02 } }
        ],
        4: [
          { key: "B4_1", icon: "☠️", name: "瘴氣震懾", stat: "血焰降敵雙抗 38% ＋ 緩速 40%", fx: { shredRes: 0.38, mageSlowSet: 0.40 } },
          { key: "B4_2", icon: "💥", name: "魔焰連斬", stat: "28% 機率瞬發二連斬 · 擊殺炸 45% 濺射", fx: { doubleHitChance: 0.28, killSplashPct: 0.45 } }
        ],
        5: [
          { key: "B5_1", icon: "🐉", name: "紅蓮魔龍", stat: "目標再 +3 · 範圍 +28% · 滿層全改真傷！", fx: { extraTargets: 3, splashAdd: 0.28, demonTrueDmg: 1 } },
          { key: "B5_2", icon: "🔥", name: "永恆入魔", stat: "攻速 +36% · 魔氣上限升至 14 層 · 暴傷 +80%", fx: { rateAdd: 0.36, demonMaxStackAdd: 4, critMAdd: 0.80 } }
        ]
      }
    }
  };

  // 🎒 v8.9 主動救場錦囊（模式 A 緊急時點一下立即釋放救回關卡！最多囤 2 顆）
  const RESCUE_KITS = [
    { id: "kit_arrows", icon: "🏹", img: "ico_kit_arrows", name: "萬箭齊發", short: "萬箭", stat: "全場降下破空箭雨：對空中飛怪轟出毀滅真傷並破盾（專救漏招防空！）" },
    { id: "kit_freeze", icon: "❄️", img: "ico_kit_freeze", name: "寒冰鎖江", short: "冰封", stat: "全場敵軍強制冰凍定身 3.5 秒（頭目 1.8 秒）並全圖破隱！" },
    { id: "kit_fire",   icon: "🔥", img: "ico_kit_fire",   name: "赤壁火攻", short: "火攻", stat: "鎖定最靠近武聖壇的敵群砸下毀滅火浪真傷＋強灼燒（專救門前漏怪！）" }
  ];


  // 🧬 v9.1 章節遞進「敵軍特殊能力」（越後面章節疊加越多特質，逼出武將技能樹與兵種搭配！）
  const STAGE_ENEMY_TRAITS = {
    sprint_low:  { id: "sprint_low",  icon: "💨", name: "殘血狂奔", desc: "小怪／菁英低於 40% 血時爆發加速 +35%（持續 2.5s）" },
    ward_shield: { id: "ward_shield", icon: "🛡️", name: "結界韌性", desc: "菁英與重甲每 10s 再生 14% 護盾，受暈眩／定身時間縮短 35%" },
    frost_bite:  { id: "frost_bite",  icon: "❄️", name: "寒霜反噬", desc: "敵軍抗緩速 +25%，陣亡時炸出寒氣削弱周圍重盾 1.2s 耐力" },
    war_cleanse: { id: "war_cleanse", icon: "🔥", name: "不屈淨化", desc: "菁英與重甲每 8s 淨化一次負面並獲 1.5s 霸體，陣亡引爆餘焰" }
  };

  // 🌦️ v8.9 系統隨機天氣事件（每 4 波隨機變天，逼出臨場應變！）
  const WEATHERS = {
    clear: { id: "clear", icon: "🌤️", img: "ico_w_clear", name: "晴朗無風", short: "晴朗", stat: "天候平穩，無額外戰場加成（第 5 波起系統隨機變天！）" },
    wind:  { id: "wind",  icon: "💨", img: "ico_w_wind", name: "借東風",   short: "起風", stat: "弓兵／遠程射程 +18%・攻速 +22%｜火系(周瑜/陸遜/孫尚香)傷害 +35%" },
    storm: { id: "storm", icon: "⛈️", img: "ico_w_storm", name: "雷雨天",   short: "雷雨", stat: "雷咒法師(諸葛/司馬)傷害 +35%｜全地面敵軍泥濘移速 -18%" },
    sun:   { id: "sun",   icon: "☀️", img: "ico_w_sun", name: "烈日當空", short: "烈日", stat: "近戰猛將攻擊 +20%・暴擊傷害 +30%" },
    frost: { id: "frost", icon: "🌫️", img: "ico_w_frost", name: "寒霜起霧", short: "寒霧", stat: "冰系(郭嘉)與所有緩速／易傷／破防持續 +40%・效果加深" }
  };


  // 🏛️ v8.4 三國軍政科技樹（永久消耗過剩鮮肉！Lv.0 → Lv.10）
  const MILITARY_TECHS = [
    { id: "tech_atk",   icon: "⚔️", name: "精鋼鍛造", stat: "全軍基礎攻擊 +4% / 級",       maxLv: 10, baseCost: 140, stepCost: 130, perLv: 0.04 },
    { id: "tech_hp",    icon: "🛡️", name: "玄鐵軍鎧", stat: "全軍血量 +5%・減傷 +1% / 級", maxLv: 10, baseCost: 130, stepCost: 120, perLv: 0.05 },
    { id: "tech_gold",  icon: "💰", name: "屯田軍餉", stat: "每局開局銅錢 +15 / 級",       maxLv: 10, baseCost: 160, stepCost: 150, perLv: 15 },
    { id: "tech_rage",  icon: "🔥", name: "戰魂聚靈", stat: "全軍無雙集怒速度 +5% / 級",   maxLv: 10, baseCost: 150, stepCost: 140, perLv: 0.05 },
    { id: "tech_crit",  icon: "💥", name: "破陣會心", stat: "暴率 +1.5%・暴傷 +5% / 級",   maxLv: 10, baseCost: 150, stepCost: 145, perLv: 0.015 },
    { id: "tech_meat",  icon: "🍖", name: "豐收征討", stat: "戰功與鮮肉獲取 +6% / 級",     maxLv: 10, baseCost: 140, stepCost: 135, perLv: 0.06 }
  ];

  // ⚡🔥 v8.4 招牌「羈絆合體無雙」（陣上 2 位以上對應名將同時滿怒時可一鍵施放！）
  const BOND_COMBO_ULTS = [
    {
      id: "combo_twinguanyu", name: "正邪武聖・青龍血月斬", icon: "☯️", color: "#e63956",
      requireAll: ["guanyu", "demon_guanyu"], minReady: 2,
      desc: "原版關羽與魔關羽雙聖合擊！翡翠青龍與猩紅血月雙刀浪斬穿全場・1700%真傷＋24%斬殺！"
    },
    {
      id: "combo_lubu", name: "天下無雙・鬼神聯手", icon: "👹", color: "#ff3355",
      requireAny: ["lubu"], minReady: 2,
      desc: "呂布率友將同步斬出修羅十字戟浪！1650%真傷＋18%殘血斬殺！"
    },
    {
      id: "combo_shu", name: "桃園三英・龍虎破天", icon: "🐉", color: "#28c980",
      faction: "shu", minReady: 2,
      desc: "蜀漢名將齊出青龍白虎合擊！1550%真傷＋雙破甲＋2.5s暈＋全軍回血！"
    },
    {
      id: "combo_wei", name: "魏武霸圖・虎豹奔雷", icon: "⚡", color: "#4aa8ff",
      faction: "wei", minReady: 2,
      desc: "曹魏猛將引動冰雷天罰齊轟全場！1500%真傷＋4s深寒凍結＋全軍厚盾！"
    },
    {
      id: "combo_wu", name: "赤壁火鳳・焚天連營", icon: "🔥", color: "#ff6b3d",
      faction: "wu", minReady: 2,
      desc: "東吳群英喚巨型赤焰火鳳橫掃！1550%真傷＋全場點燃並立即引爆！"
    }
  ];

  // 👹 v8.4 魔王二階段「紅圈預警大招」（模式 A 移防閃避獎+15%怒｜模式 B 開鐵壁盾牆減傷80%反震！）
  const BOSS_TELEGRAPH_SKILLS = {
    boss_bear:   { name: "裂地巨錘", icon: "🐻", radius: 132, windup: 2.8, dmgMul: 2.1, stunDur: 1.6, color: "#ff5c38" },
    boss_tiger:  { name: "白虎撲殺", icon: "🐯", radius: 124, windup: 2.8, dmgMul: 2.3, stunDur: 1.1, color: "#ffaa22" },
    boss_dragon: { name: "墨焰吐息", icon: "🐉", radius: 152, windup: 2.8, dmgMul: 2.5, stunDur: 1.4, color: "#c84bff", leaveFire: true }
  };

  // 🚩 模式 A 全軍陣法（消耗中後期溢出銅錢升級 Lv.1→Lv.5！）
  const FORMATIONS = {
    f_arrow: { id: "f_arrow", icon: "⚔️", name: "鋒矢陣", desc: "全軍攻擊＋破甲", atkPerLv: 0.09, penPerLv: 0.07 },
    f_wing:  { id: "f_wing",  icon: "🏹", name: "鶴翼陣", desc: "全軍攻速＋射程", spdPerLv: 0.08, rngPerLv: 0.05 },
    f_bagua: { id: "f_bagua", icon: "☯️", name: "八卦陣", desc: "全敵緩速＋易傷", slowPerLv: 0.07, vulnPerLv: 0.07 }
  };
  const FORMATION_COSTS = [0, 70, 120, 180, 250, 340];

  // 🎲 模式 A 每 2 波三選一・流派戰術令（讓每一場玩法完全不一樣！）
  const TACTIC_CARDS = [
    { id: "tc_ricochet", icon: "🏹", name: "穿雲彈射流", stat: "單體打王將普攻額外彈射 1 名鄰敵（65% 傷）" },
    { id: "tc_corpse",   icon: "💥", name: "烈焰屍爆流", stat: "敵人陣亡 32% 機率原地炸出範圍真傷！" },
    { id: "tc_vampgold", icon: "💰", name: "以戰養戰流", stat: "每次暴擊額外劫取 +💰1 銅錢（快速擴軍！）" },
    { id: "tc_bossbane", icon: "👑", name: "斬將屠王流", stat: "全軍對頭目與宿敵傷害 +38%！" },
    { id: "tc_frost",    icon: "❄️", name: "寒霜壓制流", stat: "全軍普攻 25% 機率緩速敵軍 35% 持續 2.5s" },
    { id: "tc_ultsurge", icon: "🔥", name: "連斬蓄勢流", stat: "每擊殺 3 敵，隨機 1 位武將 +5% 無雙怒氣" },
    { id: "tc_execute",  icon: "💀", name: "絕殺收割流", stat: "敵軍血量低於 14% 直接斬殺（對頭目／宿敵 6%）" },
    { id: "tc_reach",    icon: "🎯", name: "神臂壓制流", stat: "全軍攻擊距離 +15%・攻擊遠距敵人傷害 +18%" }
  ];

  // ⚔️ v7.3 模式 B 敵軍多路突破戰法（不再全部擠成一團！）
  const ENEMY_TACTICS_B = [
    { id: "pincer",        name: "雙翼包抄",   desc: "左右兩翼分兵繞過盾牆包夾弓手" },
    { id: "wedge",         name: "楔形強突",   desc: "重甲居中猛撞・疾狼兩側散開突破" },
    { id: "three_way",     name: "三路齊攻",   desc: "左中右三路並進分散我軍防線" },
    { id: "dive_backline", name: "影襲切後",   desc: "刺客貼邊高速繞後直撲遠程弓手" }
  ];


  // =========================================================
  // 🎯 v7.6 模式 B「指定討伐獵場」＆ 三階難度（普通／菁英／修羅）
  // =========================================================
  const MODE_B_DIFFS = {
    normal: { id: "normal", name: "普通", badge: "🟢 普通", hpMul: 1.40, dmgMul: 1.32, treasChance: 0.34, pityMax: 3, rivalDrop: 0.04, legEggChance: 0.00, matMul: 1.00, scoreMul: 1.0, desc: "A1後刷藍/紫/狗狗裝＋升等肉・最多3場必出裝" },
    elite:  { id: "elite",  name: "菁英", badge: "🟣 菁英", hpMul: 2.15, dmgMul: 1.72, treasChance: 0.30, pityMax: 4, rivalDrop: 0.06, legEggChance: 1.00, matMul: 1.65, scoreMul: 1.5, desc: "A3後刷史詩＆本命專武・最多4場必出裝" },
    asura:  { id: "asura",  name: "修羅", badge: "🔴 修羅", hpMul: 3.15, dmgMul: 2.05, treasChance: 0.40, pityMax: 3, rivalDrop: 0.08, legEggChance: 1.00, matMul: 2.40, scoreMul: 2.2, desc: "終局100%純傳說神兵＋海量玄鐵・最多3場必出" }
  };

  const BOUNTY_TARGETS = [
    { id: "boss_bear",      name: "🐻 黑熊魔將",   unlockBy: "default",             drops: ["eq_b_dog_bone", "eq_b_dog_frisbee", "eq_b_dog_chicken", "eq_m_dog_cone", "eq_m_dog_roomba", "eq_m_dog_wagyu"],  desc: "預設開放・農 6 件狗狗奇趣裝備與過渡神兵" },
    { id: "boss_tiger",     name: "🐯 金虎魔將",   unlockBy: "stage:2",             drops: ["eq_w_serpent", "eq_w_machao", "eq_w_pierce", "eq_w_xuchu"],                   desc: "通關 A 第2關・農張飛/馬超/黃忠/許褚專武" },
    { id: "boss_dragon",    name: "🐉 墨焰魔龍王", unlockBy: "stage:3",             drops: ["eq_w_liubei", "eq_w_caocao", "eq_w_sunquan", "eq_w_feather"],                 desc: "通關 A 第3關・農三國主公劍＆諸葛天雷扇" },
    { id: "rival_demon_guanyu", name: "🩸 血月魔聖・關羽", unlockBy: "demon_guanyu_trial", requireDiff: "elite", drops: ["eq_w_demonguandao", "eq_m_chitu", "eq_b_shadow"], desc: "次終極隱藏試煉（限 🟣 菁英／🔴 修羅難度）・斬殺後方正式收服魔關羽並解封魔龍血月偃月刀！" },
    { id: "rival_lubu",     name: "👹 虎牢鬼神・呂布", unlockBy: "lubu_trial", requireDiff: "asura", drops: ["eq_w_halberd", "eq_m_chitu", "eq_b_sunzi"],               desc: "終極隱藏試煉（限 🔴 修羅難度）・斬殺後方正式解鎖傳奇客卿與方天鬼神戟！" },
    { id: "rival_lumeng",   name: "🦊 白衣・呂蒙", unlockBy: "rival:rival_lumeng",  drops: ["eq_w_lumeng", "eq_w_ganning", "eq_w_taishici", "eq_b_jinfan"],                desc: "於 A 模式遭遇呂蒙或以東吳通關解鎖・農呂蒙/甘寧/太史慈專武" },
    { id: "rival_simayi",   name: "🌑 冢虎・司馬懿",unlockBy: "rival:rival_simayi", drops: ["eq_w_simayi", "eq_w_frost", "eq_b_shadow", "eq_b_bagua"],                     desc: "於 A 模式遭遇司馬懿或以曹魏通關解鎖・農司馬/郭嘉專武＆狼顧" },
    { id: "rival_zhangliao",name: "🐺 威震・張遼", unlockBy: "rival:rival_zhangliao",drops: ["eq_w_zhangliao", "eq_w_xiahoudun", "eq_m_jueying", "eq_b_mengde"],           desc: "於 A 模式遭遇張遼或以曹魏通關解鎖・農張遼/夏侯惇專武＆絕影" },
    { id: "rival_guanyu",   name: "🐉 武聖・關羽", unlockBy: "rival:rival_guanyu",  drops: ["eq_w_dragonwave", "eq_m_dilu", "eq_m_chitu"],                                 desc: "於 A 模式遭遇關羽或以蜀漢通關解鎖・農青龍真焰刀＆名馬" },
    { id: "rival_zhouyu",   name: "🔥 都督・周瑜", unlockBy: "rival:rival_zhouyu",  drops: ["eq_w_firefan", "eq_w_luxun", "eq_w_ssx", "eq_b_firebook"],                    desc: "於 A 模式遭遇周瑜或以東吳通關解鎖・農周瑜/陸遜/孫尚香專武" },
    { id: "rival_dianwei",  name: "⚔️ 惡來・典韋", unlockBy: "rival:rival_dianwei", drops: ["eq_w_dianwei", "eq_w_xuchu", "eq_m_ironhorse", "eq_b_iron"],                  desc: "於 A 模式遭遇典韋或以曹魏通關解鎖・農惡來雙戟＆虎癡碎山錘" },
    { id: "rival_zhaoyun",  name: "⚡ 常山・趙雲", unlockBy: "rival:rival_zhaoyun", drops: ["eq_w_zhaoyun", "eq_w_machao", "eq_m_zhuafeng", "eq_b_taiping"],               desc: "於 A 模式遭遇趙雲或以蜀漢通關解鎖・農龍膽亮銀槍＆虎頭湛金槍" }
  ];

  const STAGES = [
    {
      id: "bamboo_zig", index: 1, name: "第一關・竹林寬道", shortName: "竹林寬道",
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 225,
      layoutType: "s_curve", mechanicLabel: "🌀 庭園寬道三折", mechanicType: "bamboo", hpScale: 1.04, recPower: 100, enemyTraits: [],
      initPads: [1, 4, 7],
      paths: [[
        { x: 400, y: 222 }, { x: 400, y: 305 }, { x: 156, y: 305 }, { x: 156, y: 565 },
        { x: 644, y: 565 }, { x: 644, y: 830 }, { x: 156, y: 830 }, { x: 156, y: 1085 },
        { x: 400, y: 1085 }, { x: 400, y: 1170 }
      ]],
      path: [
        { x: 400, y: 222 }, { x: 400, y: 305 }, { x: 156, y: 305 }, { x: 156, y: 565 },
        { x: 644, y: 565 }, { x: 644, y: 830 }, { x: 156, y: 830 }, { x: 156, y: 1085 },
        { x: 400, y: 1085 }, { x: 400, y: 1170 }
      ],
      pads: [
        { id: 0, x: 275, y: 435, row: "front" }, { id: 1, x: 400, y: 435, row: "front" }, { id: 2, x: 525, y: 435, row: "front" },
        { id: 3, x: 275, y: 695, row: "mid" },   { id: 4, x: 400, y: 695, row: "mid" },   { id: 5, x: 525, y: 695, row: "mid" },
        { id: 6, x: 275, y: 955, row: "back" },  { id: 7, x: 400, y: 955, row: "back" },  { id: 8, x: 525, y: 955, row: "back" }
      ],
      slipZones: [],
      waves: makeWaves("classic")
    },
    {
      id: "bamboo_coil", index: 2, name: "第二關・盤龍雙匯", shortName: "盤龍雙匯",
      mapSprite: "map_bamboo_arena", unlocked: true, startGold: 230,
      layoutType: "y_merge", mechanicLabel: "🔱 雙路庭園寬道", initPads: [1, 4, 7], mechanicType: "bamboo", hpScale: 1.04, recPower: 145, enemyTraits: ["sprint_low"],
      paths: [
        [
          { x: 156, y: 222 }, { x: 156, y: 515 }, { x: 400, y: 675 },
          { x: 156, y: 835 }, { x: 156, y: 1035 }, { x: 644, y: 1035 }, { x: 644, y: 1170 }, { x: 400, y: 1170 }
        ],
        [
          { x: 644, y: 222 }, { x: 644, y: 515 }, { x: 400, y: 675 },
          { x: 156, y: 835 }, { x: 156, y: 1035 }, { x: 644, y: 1035 }, { x: 644, y: 1170 }, { x: 400, y: 1170 }
        ]
      ],
      path: [
        { x: 156, y: 222 }, { x: 156, y: 515 }, { x: 400, y: 675 },
        { x: 156, y: 835 }, { x: 156, y: 1035 }, { x: 644, y: 1035 }, { x: 644, y: 1170 }, { x: 400, y: 1170 }
      ],
      pads: [
        { id: 0, x: 268, y: 365, row: "front" }, { id: 1, x: 400, y: 505, row: "front" }, { id: 2, x: 532, y: 365, row: "front" },
        { id: 3, x: 255, y: 675, row: "mid" },   { id: 4, x: 400, y: 825, row: "mid" },   { id: 5, x: 545, y: 675, row: "mid" },
        { id: 6, x: 280, y: 935, row: "back" },  { id: 7, x: 505, y: 935, row: "back" },  { id: 8, x: 400, y: 1105, row: "back" }
      ],
      slipZones: [],
      waves: makeWaves("animal")
    },
    {
      id: "maple_fort", index: 3, name: "第三關・秋楓十字", shortName: "秋楓十字",
      mapSprite: "map_maple_fort", unlocked: true, startGold: 240,
      layoutType: "x_cross", mechanicLabel: "⚔️ X字寬道", initPads: [1, 4, 7], mechanicType: "maple", hpScale: 0.88, recPower: 205, enemyTraits: ["sprint_low", "ward_shield"],
      paths: [
        [
          { x: 148, y: 222 }, { x: 148, y: 415 }, { x: 305, y: 415 }, { x: 400, y: 665 },
          { x: 652, y: 835 }, { x: 652, y: 1055 }, { x: 400, y: 1055 }, { x: 400, y: 1170 }
        ],
        [
          { x: 652, y: 222 }, { x: 652, y: 415 }, { x: 495, y: 415 }, { x: 400, y: 665 },
          { x: 148, y: 835 }, { x: 148, y: 1055 }, { x: 400, y: 1055 }, { x: 400, y: 1170 }
        ]
      ],
      path: [
        { x: 148, y: 222 }, { x: 148, y: 415 }, { x: 305, y: 415 }, { x: 400, y: 665 },
        { x: 652, y: 835 }, { x: 652, y: 1055 }, { x: 400, y: 1055 }, { x: 400, y: 1170 }
      ],
      pads: [
        { id: 0, x: 260, y: 315, row: "front" }, { id: 1, x: 400, y: 335, row: "front" }, { id: 2, x: 540, y: 315, row: "front" },
        { id: 3, x: 235, y: 625, row: "mid" },   { id: 4, x: 400, y: 495, row: "mid" },   { id: 5, x: 565, y: 625, row: "mid" },
        { id: 6, x: 265, y: 945, row: "back" },  { id: 7, x: 400, y: 845, row: "back" },  { id: 8, x: 535, y: 945, row: "back" }
      ],
      slipZones: [],
      waves: makeWaves("animal")
    },
    {
      id: "snow_pass", index: 4, name: "第四關・寒松冰匯", shortName: "寒松冰匯",
      mapSprite: "map_snow_pass", unlocked: true, startGold: 250,
      layoutType: "y_merge", mechanicLabel: "❄️ 冰道雙匯", initPads: [1, 4, 7], mechanicType: "snow", hpScale: 0.94, recPower: 260, enemyTraits: ["sprint_low", "ward_shield", "frost_bite"],
      paths: [
        [
          { x: 156, y: 222 }, { x: 156, y: 515 }, { x: 400, y: 675 },
          { x: 156, y: 835 }, { x: 156, y: 1035 }, { x: 644, y: 1035 }, { x: 644, y: 1170 }, { x: 400, y: 1170 }
        ],
        [
          { x: 644, y: 222 }, { x: 644, y: 515 }, { x: 400, y: 675 },
          { x: 156, y: 835 }, { x: 156, y: 1035 }, { x: 644, y: 1035 }, { x: 644, y: 1170 }, { x: 400, y: 1170 }
        ]
      ],
      path: [
        { x: 156, y: 222 }, { x: 156, y: 515 }, { x: 400, y: 675 },
        { x: 156, y: 835 }, { x: 156, y: 1035 }, { x: 644, y: 1035 }, { x: 644, y: 1170 }, { x: 400, y: 1170 }
      ],
      pads: [
        { id: 0, x: 268, y: 365, row: "front" }, { id: 1, x: 400, y: 505, row: "front" }, { id: 2, x: 532, y: 365, row: "front" },
        { id: 3, x: 255, y: 675, row: "mid" },   { id: 4, x: 400, y: 825, row: "mid" },   { id: 5, x: 545, y: 675, row: "mid" },
        { id: 6, x: 280, y: 935, row: "back" },  { id: 7, x: 505, y: 935, row: "back" },  { id: 8, x: 400, y: 1105, row: "back" }
      ],
      slipZones: [
        { x: 156, y: 425, r: 64 },
        { x: 644, y: 425, r: 64 },
        { x: 400, y: 675, r: 68 }
      ],
      waves: makeWaves("snow")
    },
    {
      id: "red_cliff", index: 5, name: "第五關・赤壁十字", shortName: "赤壁十字",
      mapSprite: "map_maple_fort", unlocked: true, startGold: 260,
      layoutType: "x_cross", mechanicLabel: "🔥 赤壁火船X道", initPads: [1, 4, 7], mechanicType: "maple", hpScale: 1.12, recPower: 340, enemyTraits: ["sprint_low", "ward_shield", "frost_bite", "war_cleanse"],
      paths: [
        [
          { x: 148, y: 222 }, { x: 148, y: 415 }, { x: 305, y: 415 }, { x: 400, y: 665 },
          { x: 652, y: 835 }, { x: 652, y: 1055 }, { x: 400, y: 1055 }, { x: 400, y: 1170 }
        ],
        [
          { x: 652, y: 222 }, { x: 652, y: 415 }, { x: 495, y: 415 }, { x: 400, y: 665 },
          { x: 148, y: 835 }, { x: 148, y: 1055 }, { x: 400, y: 1055 }, { x: 400, y: 1170 }
        ]
      ],
      path: [
        { x: 148, y: 222 }, { x: 148, y: 415 }, { x: 305, y: 415 }, { x: 400, y: 665 },
        { x: 652, y: 835 }, { x: 652, y: 1055 }, { x: 400, y: 1055 }, { x: 400, y: 1170 }
      ],
      pads: [
        { id: 0, x: 260, y: 315, row: "front" }, { id: 1, x: 400, y: 335, row: "front" }, { id: 2, x: 540, y: 315, row: "front" },
        { id: 3, x: 235, y: 625, row: "mid" },   { id: 4, x: 400, y: 495, row: "mid" },   { id: 5, x: 565, y: 625, row: "mid" },
        { id: 6, x: 265, y: 945, row: "back" },  { id: 7, x: 400, y: 845, row: "back" },  { id: 8, x: 535, y: 945, row: "back" }
      ],
      slipZones: [],
      waves: makeWaves("allstar")
    }
  ];

  function getUnitDef(unitId) {
    return HEROES[unitId] || SOLDIERS[unitId] || null;
  }

  function getEnemyDef(type) {
    return ENEMIES[type] || RIVALS[type] || null;
  }

  function getFactionHeroes(fid) {
    const f = FACTIONS[fid] || FACTIONS.shu;
    return f.heroes.map(id => HEROES[id]).filter(Boolean);
  }

  return {
    MAP_W, MAP_H, ECON, EXP_TABLE, MERIT_RANKS, STAGE_UNLOCK_EQUIPS, GLOSSARY_TERMS, CHANGELOG, getMeritRank, SPRITE_PATHS, FACTIONS, RELICS, EQUIP_SLOTS, EQUIPMENTS, AFFIX_TIERS, EQUIP_AFFIX_POOL, rollEquipAffixes, calcAffixScore, formatAffixSingle, HERO_ATTRS, CLASS_LABELS, STAT_LABELS, getHeroAttrsAt, evalEquipForHero, getEquipDef, getEquipStarMul, getMetaStatBonus, getEquipImgUrl,
    SOLDIERS, HEROES, RIVALS, ENEMIES, STAGES, MODE_B_FIELD, MONARCH_COMMANDS, FUNNY_EVENTS, HERO_ROLES, MODE_A_RANGE, HERO_SPECIALTY_GROWTH, HERO_LV3_SPECIALS, HERO_UPGRADE_CHOICES, HERO_ARCHETYPES, ARCHETYPE_TREES, RESCUE_KITS, WEATHERS, STAGE_ENEMY_TRAITS, MILITARY_TECHS, BOND_COMBO_ULTS, BOSS_TELEGRAPH_SKILLS, FORMATIONS, FORMATION_COSTS, TACTIC_CARDS, ENEMY_TACTICS_B, MODE_B_DIFFS, BOUNTY_TARGETS,
    makeEndlessWave, getUnitDef, getEnemyDef, getFactionHeroes,
    getStage: (id) => STAGES.find(s => s.id === id) || STAGES[0]
  };
})();
