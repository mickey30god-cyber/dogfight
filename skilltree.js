/* =========================================================
   犬國無雙 v10.6.10 — 獨立專屬天賦視窗模組 skilltree.js
   🌳 23 位武將專屬「三國幽默天賦樹」× 🎈 節點彈出泡泡介面
   ・每位武將皆有專屬 6 節點 Y 型天賦樹（1起點 → 左右雙分支各2招 → 1終極頂點，滿點 17 級）
   ・138 招全數融入三國典故＋犬國惡搞梗，零重複！
   ・點擊任何技能節點即於節點旁彈出泡泡顯示說明與一鍵升級，介面乾淨清爽！
   ・自動 100% 退還舊版科技／舊全域天賦鮮肉 ＋ 支援單將免費洗點！
   ========================================================= */
window.TD_SKILLTREE = (function () {
  let activeHeroId = "guanyu";
  let activeFacFilter = "shu";
  let openBubbleNodeId = null;
  let returnToBarracks = false;

  function B() { return window.TD_BRIDGE || null; }

  // 🎯 v10.6.10 練武堂升級贈送天賦點（完全不扣鮮肉！每將單路線滿點 = 3+3+3+2 = 11 點，Lv.28 剛好拿滿！）
  const SP_MILESTONES = [2, 4, 6, 8, 10, 12, 15, 18, 21, 24, 28];

  const SLOT_META = {
    root: { tier: 0, maxLv: 3, branch: "root",  req: null },
    l1:   { tier: 1, maxLv: 3, branch: "left",  req: { slot: "root", lv: 1 } },
    r1:   { tier: 1, maxLv: 3, branch: "right", req: { slot: "root", lv: 1 } },
    l2:   { tier: 2, maxLv: 3, branch: "left",  req: { slot: "l1",   lv: 2 } },
    r2:   { tier: 2, maxLv: 3, branch: "right", req: { slot: "r1",   lv: 2 } },
    apex: { tier: 3, maxLv: 2, branch: "apex",  reqTotal: 6, reqTier2: true }
  };

  // 23 位武將專屬三國犬梗天賦表（每將 6 招：[icon, shortName, fullName, flavor, fxPerLv, statDescFn]）
  // 輔助建構子讓 138 招清晰好維護
  function mk(icon, shortName, name, flavor, fx, descFn) {
    return { icon, shortName, name, flavor, fx, descFn };
  }

  const HERO_TREE_DEFS = {
    // ================= 🟢 蜀漢 7 將 =================
    liubei: {
      lBranch: "🍑 桃園仁德", rBranch: "💰 織席致富",
      nodes: {
        root: mk("👟", "販履罐罐", "織席販履賣罐罐", "「皇叔白手起家靠編草鞋換高級肉泥，全軍開局先塞點心！」", { startGold: 15, auraAdd: 0.05 }, lv => `開局銅錢 +💰${lv*15} · 光環範圍 +${lv*5}%`),
        l1:   mk("🍑", "桃園分肉", "桃園三結義分肉乾", "「不求同年同月生，但求同時開罐罐！光環內兄弟集怒狂飆。」", { rageAdd: 0.08, auraAtk: 0.03 }, lv => `光環內全軍攻 +${lv*3}% · 集怒 +${lv*8}%`),
        l2:   mk("😭", "哭討加菜", "哭倒長城討加菜", "「眼眶泛淚看著鏟屎官就能把江山哭到手，殺敵還能偷掉鮮肉！」", { meatMerit: 0.06, waveGold: 6 }, lv => `鮮肉戰功 +${lv*6}% · 每波/階段加菜 +💰${lv*6}`),
        r1:   mk("🏃", "三顧飛盤", "三顧茅廬追飛盤", "「為了請諸葛亮出山連跑三趟，全軍腿力跟攻速都練出來了。」", { rateAdd: 0.04, auraSpd: 0.03 }, lv => `自身施法 +${lv*4}% · 光環攻速 +${lv*3}%`),
        r2:   mk("🛡️", "仁德護駕", "攜民渡江護親衛", "「就算逃難也要帶上全村小狗！絕境增兵與野戰犬兵更硬更耐扛。」", { escortBoost: 0.18, hpAdd: 0.06 }, lv => `絕境增兵／野戰兵攻耐 +${lv*18}% · 主公血量 +${lv*6}%`),
        apex: mk("👑", "漢室狗王", "漢室宗親・仁德狗王", "「全區公園的狗看到皇叔都要搖尾巴！開局再加防線氣血並強護全軍。」", { modeAHp: 2, auraAtk: 0.05, ultDmg: 0.12 }, lv => `A氣血 +${lv*2} · 光環攻再 +${lv*5}% · 無雙 +${lv*12}%`)
      }
    },
    guanyu: {
      lBranch: "🐉 武聖刀威", rBranch: "🦴 刮骨傲骨",
      nodes: {
        root: mk("🍷", "溫酒清碗", "溫酒未涼先清碗", "「曹操那杯肉湯還沒涼，關二爺三口就把整盆怪海掃得一乾二淨！」", { dmgAdd: 0.04, rateAdd: 0.03 }, lv => `關羽攻 +${lv*4}% · 攻速 +${lv*3}%`),
        l1:   mk("🌊", "水淹水窪", "水淹七軍踩水窪", "「下雨天死都要往最大攤泥水踩下去，揮刀濺得敵軍全滑倒！」", { splashAdd: 0.06, ccDur: 0.08 }, lv => `刀氣範圍 +${lv*6}% · 控場緩速時長 +${lv*8}%`),
        l2:   mk("🐉", "過關拆沙", "過五關拆六沙發", "「一路劈開五座門欄六張沙發，暴擊時順手引爆沙發海綿真傷！」", { critAdd: 0.03, sofaCrit: 0.08 }, lv => `暴率 +${lv*3}% · 暴擊 ${lv*8}% 觸發【🛋️沙發自爆】`),
        r1:   mk("🦴", "刮骨拒甲", "刮骨療毒拒剪指甲", "「下棋刮骨眉頭都不皺，但看到指甲剪瞬間爆氣血防飆升！」", { hpAdd: 0.07, redAdd: 0.025 }, lv => `血量 +${lv*7}% · 減傷 +${(lv*2.5).toFixed(1)}%`),
        r2:   mk("🐎", "單刀佔床", "單刀赴會獨佔大床", "「自己一隻狗橫躺雙人床正中央，誰敢靠近就吃無雙重斬！」", { critMAdd: 0.09, rageAdd: 0.08 }, lv => `暴傷 +${lv*9}% · 集怒速度 +${lv*8}%`),
        apex: mk("👑", "武聖罩家", "武聖駕到・這家我罩的", "「青龍偃月刀一插客廳中央：這張床跟整櫃罐頭全歸關二爺管！」", { dmgAdd: 0.08, ultDmg: 0.16, apexWave: 1 }, lv => `攻 +${lv*8}% · 無雙 +${lv*16}% · 放無雙轟【👑武聖說了算!】真傷波`)
      }
    },
    zhangfei: {
      lBranch: "📣 長坂咆哮", rBranch: "🍷 燕人悍勇",
      nodes: {
        root: mk("📣", "吼破門鈴", "長坂坡吼破門鈴", "「外送員還沒按鈴，張飛先在門內一聲怒吼嚇得全棟鄰居彈起來！」", { ccDur: 0.09, rageAdd: 0.07 }, lv => `暈緩時長 +${lv*9}% · 集怒 +${lv*7}%`),
        l1:   mk("💥", "喝斷橋墩", "喝斷當陽橋嚇退敵", "「嗓門大到把橋都吼裂，震地波範圍更寬、敵人定更久！」", { splashAdd: 0.07, dmgAdd: 0.04 }, lv => `震地範圍 +${lv*7}% · 攻 +${lv*4}%`),
        l2:   mk("👻", "三點怒吼", "當陽夜半空吠神功", "「半夜三點對著走廊陰影狂吼，嚇得目標動彈不得、自己越吼越亢奮！」", { ccDur: 0.14, critAdd: 0.04 }, lv => `自身暈緩時長 +${lv*14}% · 自身暴率 +${lv*4}%`),
        r1:   mk("🍷", "醉翻垃圾", "醉打督郵翻垃圾桶", "「喝完肉湯把客廳垃圾桶整桶翻倒，順便搜出主子藏的私房錢！」", { killGold: 0.05, hpAdd: 0.07 }, lv => `血量 +${lv*7}% · 殺敵 ${lv*5}% 翻出 +💰2`),
        r2:   mk("🛡️", "燕人焊地", "燕人張翼德拒去獸醫", "「四隻小短腿死死吸在磁磚上，模式 B 瀕死還能裝死鎖血一次！」", { redAdd: 0.03, playdead: 1 }, lv => `減傷 +${lv*3}% · B模式每場 1 次【🎭裝死拒看醫】免死回血`),
        apex: mk("👑", "萬人拆家", "萬人敵・拆遍三國沙發", "「大哥二哥別攔我！開無雙直接炸出全場震懾真傷波！」", { ccDur: 0.12, ultDmg: 0.16, apexWave: 1 }, lv => `控場再 +${lv*12}% · 無雙 +${lv*16}% · 無雙附金震波`)
      }
    },
    zhaoyun: {
      lBranch: "⚡ 七進碎盾", rBranch: "🎾 常勝身法",
      nodes: {
        root: mk("⚡", "七進飛盤", "七進七出撿飛盤", "「在百萬曹軍裡面回頭咬住飛盤連一滴口水都沒滴，攻速拉滿！」", { rateAdd: 0.05, critAdd: 0.02 }, lv => `攻速 +${lv*5}% · 暴率 +${lv*2}%`),
        l1:   mk("💎", "長坂破盾", "長坂救主咬破藍盾", "「什麼鐵龜能量罩，在龍膽槍下就跟塑膠包裝袋一樣一撕就破！」", { shieldDmg: 0.18, dmgAdd: 0.04 }, lv => `對藍盾傷 +${lv*18}% · 攻 +${lv*4}%`),
        l2:   mk("🌪️", "銀槍連突", "單騎救主連環突刺", "「進進出出七趟越跑越嗨，暴擊傷害與碎盾爆發全面升級！」", { critMAdd: 0.11, sofaCrit: 0.08 }, lv => `暴傷 +${lv*11}% · 暴擊 ${lv*8}% 觸發額外真傷`),
        r1:   mk("🎾", "拒接假球", "常山子龍拒吃假丟球", "「上次空手假裝丟球害我衝去撞門，現在鷹眼全開專破潛行！」", { rangeAdd: 0.05, stealthDmg: 0.18 }, lv => `射程 +${lv*5}% · 對潛行傷 +${lv*18}%`),
        r2:   mk("🌀", "渾身是膽", "渾身是膽不暈車", "「坐車兜風全程把頭伸出窗外吹風，血量與減傷穩如泰山！」", { hpAdd: 0.06, redAdd: 0.025, rageAdd: 0.07 }, lv => `血 +${lv*6}% · 減傷 +${(lv*2.5).toFixed(1)}% · 集怒 +${lv*7}%`),
        apex: mk("👑", "常勝飛盤", "常勝將軍・飛盤不落地", "「這輩子沒漏接過一塊飛盤！放無雙追加白龍穿盾真傷衝擊！」", { rateAdd: 0.07, shieldDmg: 0.25, apexWave: 1 }, lv => `攻速 +${lv*7}% · 碎盾再 +${lv*25}% · 無雙附真傷波`)
      }
    },
    machao: {
      lBranch: "🛡️ 西涼碎甲", rBranch: "🐺 哈士奇魂",
      nodes: {
        root: mk("🐺", "錦毛拒洗", "西涼錦毛拒洗澡", "「這身西涼帥毛洗完就不蓬了！一身反骨全部灌成純粹物攻！」", { dmgAdd: 0.05, penAdd: 0.06 }, lv => `攻 +${lv*5}% · 無視物防 +${lv*6}%`),
        l1:   mk("✂️", "割鬚棄袍", "殺得曹操割鬚棄袍", "「把對面重甲剝得比曹操的鬍子還乾淨，專門針對高防王！」", { penAdd: 0.08, bossDmg: 0.08 }, lv => `無視物防 +${lv*8}% · 對王傷 +${lv*8}%`),
        l2:   mk("⚔️", "潼關拆箱", "潼關拆甲像拆快遞", "「鏟屎官包裹還沒簽收就先被馬超咬開！暴擊傷害大幅飆升。」", { critAdd: 0.035, critMAdd: 0.11 }, lv => `暴率 +${(lv*3.5).toFixed(1)}% · 暴傷 +${lv*11}%`),
        r1:   mk("💨", "撒手沒飆", "西涼鐵騎・撒手沒", "「牽繩一鬆開直接從桃園衝到長安，攻速跟集怒快到叫不回來！」", { rateAdd: 0.05, rageAdd: 0.08 }, lv => `攻速 +${lv*5}% · 集怒 +${lv*8}%`),
        r2:   mk("🩸", "鐵騎踩泥", "踏破曹營踩泥坑", "「故意往最髒的泥巴滾三圈，血越厚越耐打、順手嚇滑敵軍！」", { hpAdd: 0.07, redAdd: 0.025 }, lv => `血量 +${lv*7}% · 減傷 +${(lv*2.5).toFixed(1)}%`),
        apex: mk("👑", "神威拆牆", "神威天將・哈士奇拆牆", "「別說重甲了，連客廳石膏牆都擋不住！無雙轟出碎甲真傷！」", { bossDmg: 0.14, ultDmg: 0.16, apexWave: 1 }, lv => `對王 +${lv*14}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },
    huangzhong: {
      lBranch: "🏹 定軍狙王", rBranch: "🦅 老當益壯",
      nodes: {
        root: mk("🏹", "百步接肉", "定軍山百步接肉乾", "「十公尺外丟過來的牛肉乾從不落地，射程與單矢威力同步起飛！」", { rangeAdd: 0.05, dmgAdd: 0.04 }, lv => `射程 +${lv*5}% · 攻 +${lv*4}%`),
        l1:   mk("🦅", "老將打蚊", "老當益壯專打飛怪", "「耳朵有點背但蚊子飛過一箭就射下來！對空與狙王痛到哭。」", { bossDmg: 0.08, critAdd: 0.03 }, lv => `對王傷 +${lv*8}% · 暴率 +${lv*3}%`),
        l2:   mk("💥", "穿楊射罐", "神弓穿楊射開罐頭", "「不用開罐器，三百步外一箭精準掀蓋！暴擊爆出超高暴傷。」", { critMAdd: 0.13, penAdd: 0.07 }, lv => `暴傷 +${lv*13}% · 無視物防 +${lv*7}%`),
        r1:   mk("👀", "老花看吃", "老花眼唯獨看得清零食", "「叫名字聽不見，廚房偷撕餅乾袋隔兩道牆都看穿潛行！」", { stealthDmg: 0.20, rateAdd: 0.04 }, lv => `對潛行傷 +${lv*20}% · 攻速 +${lv*4}%`),
        r2:   mk("🎯", "鎖定外送", "千里鎖定外送員", "「外送員還在樓下停車就被狙擊雷達鎖定，集怒速度飛快！」", { rageAdd: 0.09, rangeAdd: 0.05 }, lv => `集怒 +${lv*9}% · 射程再 +${lv*5}%`),
        apex: mk("👑", "定軍終箭", "老驥伏櫪・最後一口歸我", "「寶刀未老、狗牙更利！開無雙額外降下定軍山真傷貫穿波！」", { bossDmg: 0.14, critMAdd: 0.15, apexWave: 1 }, lv => `對王 +${lv*14}% · 暴傷 +${lv*15}% · 無雙附真傷波`)
      }
    },
    zhuge: {
      lBranch: "⚡ 借風喚雷", rBranch: "🎭 空城戲精",
      nodes: {
        root: mk("🪶", "草船借電", "草船借箭順便蓄靜電", "「開三艘紙箱船霧裡繞一圈，毛皮靜電拉滿、落雷距離更遠！」", { dmgAdd: 0.04, rangeAdd: 0.05 }, lv => `自身法傷 +${lv*4}% · 射程 +${lv*5}%`),
        l1:   mk("⚡", "東風吹毛", "借東風吹乾蓬鬆毛", "「洗完澡拒進烘箱，直接站在陽台借東風！連環感電加速狂劈。」", { rateAdd: 0.05, dmgAdd: 0.04 }, lv => `攻速 +${lv*5}% · 雷傷 +${lv*4}%`),
        l2:   mk("🌩️", "七星嚇貓", "七星壇召雷專嚇隔壁貓", "「披星戴月唸咒語，自身感電緩速延長、引雷節奏更快！」", { ccDur: 0.12, rateAdd: 0.04 }, lv => `自身控場時長 +${lv*12}% · 自身攻速 +${lv*4}%`),
        r1:   mk("🎭", "空城躲醫", "空城計裝死躲看獸醫", "「坐在大門口淡定彈古琴裝沒事，司馬懿跟獸醫都被騙退！」", { playdead: 1, hpAdd: 0.06 }, lv => `血 +${lv*6}% · B模式每場 1 次【🎭空城裝死】免死`),
        r2:   mk("📜", "八卦畫圈", "八卦陣佔地盤畫圈", "「繞著客廳地毯轉三圈蓋章完畢，敵軍進陣全露潛行還加速集怒！」", { stealthDmg: 0.20, rageAdd: 0.09 }, lv => `對潛行 +${lv*20}% · 集怒 +${lv*9}%`),
        apex: mk("👑", "臥龍碾壓", "臥龍出山・智商碾壓人類", "「邊牧智商排犬界第一！放無雙順便召出天雷八卦真傷震波！」", { ccDur: 0.12, ultDmg: 0.16, apexWave: 1 }, lv => `控場 +${lv*12}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },

    // ================= 🔵 曹魏 7 將 =================
    caocao: {
      lBranch: "👑 魏武霸業", rBranch: "💰 屯田囤肉",
      nodes: {
        root: mk("👑", "寧拆天下", "寧教我拆天下沙發", "「休教天下沙發負我！主公霸氣加持光環範圍與開局軍餉。」", { startGold: 15, auraAdd: 0.05 }, lv => `開局銅錢 +💰${lv*15} · 光環半徑 +${lv*5}%`),
        l1:   mk("⚡", "挾令罐罐", "挾天子以令罐罐", "「拿著空碗盯著飯廳高喊奉旨開飯，光環內全軍暴率暴傷齊飛！」", { auraAtk: 0.035, critMAdd: 0.08 }, lv => `光環全軍攻 +${(lv*3.5).toFixed(1)}% · 暴傷 +${lv*8}%`),
        l2:   mk("🎯", "揮鞭催飯", "魏武揮鞭準時催飯", "「下午五點零一分還沒倒飼料就開咬褲腳，全軍集怒加速！」", { rageAdd: 0.09, auraSpd: 0.03 }, lv => `集怒 +${lv*9}% · 光環攻速 +${lv*3}%`),
        r1:   mk("🎭", "夢中踢腿", "夢中好殺人・睡覺狂踢", "「睡著做夢追松鼠腳一直在空中狂蹬，不小心把敵人踹醒加血防！」", { hpAdd: 0.07, escortBoost: 0.18 }, lv => `主公血 +${lv*7}% · 御前絕境增兵／野戰兵攻耐 +${lv*18}%`),
        r2:   mk("💰", "屯田肉庫", "屯田囤積頂級肉乾庫", "「沙發縫底下藏了二十根骨頭當戰備糧，每波偷領軍餉兼增肉！」", { waveGold: 7, meatMerit: 0.06 }, lv => `每波/階段 +💰${lv*7} · 鮮肉戰功 +${lv*6}%`),
        apex: mk("👑", "亂世拆王", "治世能犬・亂世拆家王", "「對酒當歌、肉碗幾何！氣血上限提升並讓魏軍光環全面爆發！」", { modeAHp: 2, auraAtk: 0.05, ultDmg: 0.14 }, lv => `A氣血 +${lv*2} · 光環攻再 +${lv*5}% · 無雙 +${lv*14}%`)
      }
    },
    dianwei: {
      lBranch: "🪓 惡來狂掃", rBranch: "🛡️ 宛城護食",
      nodes: {
        root: mk("🪓", "惡來咬門", "古之惡來啃爛門框", "「大門木框跟兩把重戟一樣輕鬆啃成木屑，清怪海基礎攻速齊升！」", { dmgAdd: 0.04, rateAdd: 0.03 }, lv => `攻 +${lv*4}% · 攻速 +${lv*3}%`),
        l1:   mk("🌪️", "雙戟碎紙", "雙戟狂掃人形碎紙機", "「把桌上考卷帳單三秒撕成雪花片，橫掃範圍大幅擴張！」", { splashAdd: 0.07, critAdd: 0.03 }, lv => `揮砍範圍 +${lv*7}% · 暴率 +${lv*3}%`),
        l2:   mk("💥", "門鈴狂劈", "宛城門鈴一響開大劈", "「敢半夜來偷襲？門鈴剛響就滿腔怒火，自身重劈炸出沙發自爆！」", { dmgAdd: 0.05, sofaCrit: 0.08 }, lv => `自身攻 +${lv*5}% · 暴擊 ${lv*8}% 觸發【🛋️沙發自爆】`),
        r1:   mk("🛡️", "宛城護食", "宛城死戰誓死護食盆", "「兵器被偷了照樣抓著飯盆硬扛千軍，血量與減傷硬到離譜！」", { hpAdd: 0.08, redAdd: 0.025 }, lv => `血量 +${lv*8}% · 減傷 +${(lv*2.5).toFixed(1)}%`),
        r2:   mk("💢", "怒瞪郵差", "怒目圓睜嚇跑郵差", "「隔著落地窗無聲死盯外面，連敵軍都被煞氣逼退集怒狂飆！」", { critMAdd: 0.09, rageAdd: 0.08 }, lv => `暴傷 +${lv*9}% · 集怒 +${lv*8}%`),
        apex: mk("👑", "惡來降世", "惡來降世・肉碗絕不退讓", "「一步不退的忠犬戰神！開無雙額外震出雙戟真傷風暴！」", { dmgAdd: 0.08, ultDmg: 0.16, apexWave: 1 }, lv => `攻 +${lv*8}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },
    xuchu: {
      lBranch: "🔨 虎癡重控", rBranch: "🍖 裸衣飯桶",
      nodes: {
        root: mk("🔨", "甩脫背帶", "裸衣鬥馬超甩脫胸背帶", "「嫌牽繩胸背帶太卡直接原地金蟬脫殼！控場暈眩時間更長。」", { ccDur: 0.10, hpAdd: 0.06 }, lv => `控場時長 +${lv*10}% · 血量 +${lv*6}%`),
        l1:   mk("💫", "震翻飯碗", "虎癡重錘震翻不鏽鋼碗", "「飯碗沒滿就用腳踩碗邊『框啷』抗議，震暈範圍大幅擴大！」", { splashAdd: 0.07, dmgAdd: 0.04 }, lv => `震地範圍 +${lv*7}% · 攻 +${lv*4}%`),
        l2:   mk("🚫", "封療搶菜", "怒吼封療順手搶點心", "「敵方奶媽敢在虎癡面前補血？直接一錘敲暈還加集怒！」", { rageAdd: 0.09, critAdd: 0.03 }, lv => `集怒 +${lv*9}% · 暴率 +${lv*3}%`),
        r1:   mk("🍖", "一頓三碗", "一頓三碗飯桶虎侯", "「力氣全靠吃出來的！血防雙雙暴漲，打不死還越吃越壯。」", { hpAdd: 0.08, redAdd: 0.03 }, lv => `血量 +${lv*8}% · 減傷 +${lv*3}%`),
        r2:   mk("🎭", "焊地拒籠", "四腳焊地拒進運輸籠", "「要塞我進籠子門都沒有！模式 B 瀕死觸發裝死無敵回血！」", { playdead: 1, ccDur: 0.08 }, lv => `控場 +${lv*8}% · B模式 1 次【🎭拒進籠裝死】免死`),
        apex: mk("👑", "虎侯天威", "虎侯天威・誰碰碗就震暈", "「曹操的專屬貼身大法鬥！無雙附帶超大重錘真傷震波！」", { hpAdd: 0.10, ultDmg: 0.16, apexWave: 1 }, lv => `血 +${lv*10}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },
    xiahoudun: {
      lBranch: "👁️ 拔矢剛烈", rBranch: "⚔️ 獨眼破甲",
      nodes: {
        root: mk("👁️", "照啃骨頭", "拔矢啖睛照樣啃大骨", "「少一隻眼又怎樣？照樣把最硬的牛膝骨咬成碎粉，破甲直衝！」", { dmgAdd: 0.05, penAdd: 0.06 }, lv => `攻 +${lv*5}% · 無視物防 +${lv*6}%`),
        l1:   mk("🛡️", "剛烈拆箱", "剛烈破甲徒嘴拆紙箱", "「對面山豬鐵龜防再厚都當瓦楞紙撕，破防斬王傷害暴增！」", { penAdd: 0.08, bossDmg: 0.08 }, lv => `無視物防 +${lv*8}% · 對王傷 +${lv*8}%`),
        l2:   mk("💥", "聞香斬王", "盲夏侯不盲・聞香斬王", "「靠鼻子鎖定肉味最濃的大魔王，暴擊與暴傷直接砍穿天際！」", { critAdd: 0.035, critMAdd: 0.12 }, lv => `暴率 +${(lv*3.5).toFixed(1)}% · 暴傷 +${lv*12}%`),
        r1:   mk("🩸", "越傷越兇", "越咬越兇護地盤", "「被蚊子叮一口都要把整隻拖鞋咬爛洩憤，血防厚到像城牆！」", { hpAdd: 0.08, redAdd: 0.025 }, lv => `血 +${lv*8}% · 減傷 +${(lv*2.5).toFixed(1)}%`),
        r2:   mk("⚡", "獨眼快劈", "獨眼鎖定偷吃零食賊", "「雖然只有一隻眼但攻速跟集怒完全沒打折，一刀接一刀！」", { rateAdd: 0.05, rageAdd: 0.08 }, lv => `攻速 +${lv*5}% · 集怒 +${lv*8}%`),
        apex: mk("👑", "元讓一刀", "元讓之怒・一刀劈開罐頭", "「曹魏第一剛烈猛犬！開無雙再轟獨眼重劈真傷震波！」", { bossDmg: 0.14, penAdd: 0.10, apexWave: 1 }, lv => `對王 +${lv*14}% · 穿甲 +${lv*10}% · 無雙附真傷波`)
      }
    },
    zhangliao: {
      lBranch: "🐺 逍遙碎盾", rBranch: "💨 合肥突襲",
      nodes: {
        root: mk("🐺", "止兒夜啼", "威震逍遙津・止小兒夜啼", "「張遼名字一喊出口，別說東吳小孩，連敵軍護盾都先裂一條縫！」", { rateAdd: 0.05, shieldDmg: 0.15 }, lv => `攻速 +${lv*5}% · 碎盾傷 +${lv*15}%`),
        l1:   mk("💎", "八百破十", "八百破十萬・極速爆盾", "「憑一犬之力高速連斬把藍盾切得稀巴爛，攻與碎盾雙飆！」", { shieldDmg: 0.18, dmgAdd: 0.04 }, lv => `碎盾再 +${lv*18}% · 攻 +${lv*4}%`),
        l2:   mk("⚡", "合肥搶香", "合肥突襲搶頭香開門", "「外送員手剛碰到門把，張遼已衝刺到門口搶先開大暴擊！」", { critAdd: 0.04, critMAdd: 0.11 }, lv => `暴率 +${lv*4}% · 暴傷 +${lv*11}%`),
        r1:   mk("💨", "追掃地機", "鬼神速度狂追掃地機", "「跟掃地機器人對決三百回合練出神級攻速與集怒效率！」", { rateAdd: 0.05, rageAdd: 0.09 }, lv => `攻速 +${lv*5}% · 集怒 +${lv*9}%`),
        r2:   mk("🍗", "突陣叼雞", "突入吳營順手叼走炸雞", "「砍完人還順手從孫權餐桌叼走一支雞腿，殺敵加賺銅錢！」", { killGold: 0.05, hpAdd: 0.06 }, lv => `血 +${lv*6}% · 殺敵 ${lv*5}% 順手偷 +💰2`),
        apex: mk("👑", "文遠神速", "文遠神速・外送未到先開門", "「全魏國最快的男人！無雙附帶逍遙津疾影真傷刀浪！」", { rateAdd: 0.08, shieldDmg: 0.22, apexWave: 1 }, lv => `攻速 +${lv*8}% · 碎盾 +${lv*22}% · 無雙附真傷波`)
      }
    },
    simayi: {
      lBranch: "🌑 狼顧暗算", rBranch: "👻 裝病熬王",
      nodes: {
        root: mk("🌑", "狼顧偷吃", "狼顧之相・回頭偷看零食櫃", "「頭轉 180 度盯著櫃頂肉乾罐不眨眼，遠距真傷與射程同步擴大！」", { dmgAdd: 0.045, rangeAdd: 0.05 }, lv => `暗影傷 +${(lv*4.5).toFixed(1)}% · 射程 +${lv*5}%`),
        l1:   mk("🦅", "高平防空", "高平陵政變・反空暗狙", "「平常低調裝乖，空軍飛過頭頂直接冷箭擊落順便破隱！」", { stealthDmg: 0.20, bossDmg: 0.07 }, lv => `對潛行 +${lv*20}% · 對王傷 +${lv*7}%`),
        l2:   mk("☠️", "熬死三代", "熬死三代對手・越拖越痛", "「我不急，等你們全老了罐罐自然是我的！控場延長兼爆傷。」", { ccDur: 0.11, critMAdd: 0.10 }, lv => `異常控場 +${lv*11}% · 暴傷 +${lv*10}%`),
        r1:   mk("👻", "裝病騙醫", "裝病騙曹爽・裝死躲洗澡", "「聽見放洗澡水就原地抽搐吐舌頭，模式 B 瀕死免死一次！」", { playdead: 1, hpAdd: 0.06 }, lv => `血 +${lv*6}% · B模式 1 次【🎭裝病躲洗澡】免死`),
        r2:   mk("🔮", "冢虎蓄勢", "隱忍十年只為一擊集怒", "「表面乖巧坐下，背地裡怒氣條偷偷滿出來準備掀桌！」", { rageAdd: 0.10, rateAdd: 0.04 }, lv => `集怒 +${lv*10}% · 攻速 +${lv*4}%`),
        apex: mk("👑", "冢虎登基", "冢虎登基・最後罐頭歸我", "「笑到最後的才是贏家！開無雙追加暗影真傷全場收割！」", { dmgAdd: 0.08, ultDmg: 0.16, apexWave: 1 }, lv => `攻 +${lv*8}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },
    guojia: {
      lBranch: "❄️ 遺計冰封", rBranch: "📜 鬼才算計",
      nodes: {
        root: mk("❄️", "十種討吃", "十勝十敗・十種討吃法", "「歪頭、握手、翻肚、裝可憐輪流上場，冰霜緩速與攻速全面起飛！」", { ccDur: 0.09, rateAdd: 0.04 }, lv => `冰緩定身 +${lv*9}% · 攻速 +${lv*4}%`),
        l1:   mk("🧊", "遺計冰凍", "遺計定遼東・極寒霜凍", "「留個錦囊就把目標凍成冰棒，自身射程與寒霜控場全面加長！」", { ccDur: 0.11, rangeAdd: 0.05 }, lv => `自身控場時長 +${lv*11}% · 射程 +${lv*5}%`),
        l2:   mk("🦅", "奇佐防空", "奇佐防空・專治吵死人飛蝠", "「鬼才最討厭睡午覺時頭頂有飛蟲嗡嗡叫，對空與異常傷暴增！」", { dmgAdd: 0.06, critAdd: 0.035 }, lv => `寒冰傷 +${lv*6}% · 暴率 +${(lv*3.5).toFixed(1)}%`),
        r1:   mk("👁️", "識破假球", "算無遺策・一眼看穿假丟球", "「主子手腕沒動早就猜到球還在口袋裡！鷹眼反隱精準打臉。」", { stealthDmg: 0.22, rangeAdd: 0.04 }, lv => `對潛行 +${lv*22}% · 射程再 +${lv*4}%`),
        r2:   mk("📜", "十勝奇謀", "十算全中・精算破綻", "「精算敵軍每一步落點，自身法傷與集怒效率同步提升！」", { dmgAdd: 0.04, rageAdd: 0.06 }, lv => `自身法傷 +${lv*4}% · 自身集怒 +${lv*6}%`),
        apex: mk("👑", "鬼才奉孝", "鬼才奉孝・鏟屎官全在算計中", "「你以為你在遛狗？其實是狗在遛你！無雙追加寒冰真傷震波！」", { ccDur: 0.14, ultDmg: 0.16, apexWave: 1 }, lv => `冰控 +${lv*14}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },

    // ================= 🔴 東吳 7 將 =================
    sunquan: {
      lBranch: "👑 江東制衡", rBranch: "🔥 吳帝撒嬌",
      nodes: {
        root: mk("👑", "碧眼柴王", "生子當如孫仲謀・碧眼柴王", "「連曹操都稱讚的江東柴犬王！開局多帶私房錢兼擴光環。」", { startGold: 15, auraAdd: 0.05 }, lv => `開局銅錢 +💰${lv*15} · 光環半徑 +${lv*5}%`),
        l1:   mk("🔥", "左右討吃", "制衡江東・左右兩手討零食", "「左手握手右手換手兩邊都賺，光環內全軍攻速與集怒飆升！」", { auraSpd: 0.035, rageAdd: 0.08 }, lv => `光環攻速 +${(lv*3.5).toFixed(1)}% · 集怒 +${lv*8}%`),
        l2:   mk("💰", "江東首富", "江東首富・頂級罐罐無限續", "「東吳有錢就是任性！每波自動加發軍餉、全軍鮮肉戰功上漲。」", { waveGold: 7, meatMerit: 0.06 }, lv => `每波/階段 +💰${lv*7} · 鮮肉戰功 +${lv*6}%`),
        r1:   mk("🛡️", "坐斷東南", "坐斷東南・沙發絕不讓位", "「柴犬的倔強全三國第一！主公血量與絕境增兵大幅強化。」", { hpAdd: 0.07, escortBoost: 0.18 }, lv => `血 +${lv*7}% · 御前絕境增兵／野戰兵攻耐 +${lv*18}%`),
        r2:   mk("🥩", "江東和牛", "江東頂級和牛自助吧", "「每 17 秒幫江東主力空投一塊肉乾，吃了攻速立刻暴衝 +30%！」", { treatBuff: 1, auraAtk: 0.03 }, lv => `光環攻 +${lv*3}% · 定時空投【🥩和牛乾】飆速`),
        apex: mk("👑", "最會撒嬌", "吳大帝・三國最會撒嬌主公", "「歪頭吐舌柴犬笑直接融化全場！防線加血並讓江東光環起飛！」", { modeAHp: 2, auraSpd: 0.05, ultDmg: 0.14 }, lv => `A氣血 +${lv*2} · 光環速再 +${lv*5}% · 無雙 +${lv*14}%`)
      }
    },
    zhouyu: {
      lBranch: "🔥 赤壁烤肉", rBranch: "🎵 周郎聽袋",
      nodes: {
        root: mk("🔥", "赤壁烤牛", "火燒赤壁順便烤和牛", "「都督點火從不浪費炭火，順手把對面重甲山豬烤成焦香豬排！」", { dmgAdd: 0.045, rangeAdd: 0.04 }, lv => `火焰傷 +${(lv*4.5).toFixed(1)}% · 射程 +${lv*4}%`),
        l1:   mk("💥", "火船燒甲", "連環火船烤穿鐵甲", "「鐵鍊鎖在一起剛好一串全烤熟！對高防與王的灼燒更痛。」", { bossDmg: 0.07, splashAdd: 0.06 }, lv => `對王傷 +${lv*7}% · 火環範圍 +${lv*6}%`),
        l2:   mk("🦅", "仰天烤蝠", "美周郎仰天烤落飛蝠", "「天上飛過來的直接變炭烤雞翅，暴擊與暴傷全開！」", { critAdd: 0.035, critMAdd: 0.10 }, lv => `暴率 +${(lv*3.5).toFixed(1)}% · 暴傷 +${lv*10}%`),
        r1:   mk("🎵", "開袋回頭", "曲有誤周郎顧・開袋即回頭", "「琴彈錯一個音會回頭，零食袋輕輕一響 0.1 秒瞬間盯死你！」", { rateAdd: 0.05, rageAdd: 0.08 }, lv => `攻速 +${lv*5}% · 集怒 +${lv*8}%`),
        r2:   mk("💨", "既生瑜貓", "既生瑜何生貓・暴躁燃燒", "「最討厭別人家貓比我優雅！異常灼燒與控場時間大幅延長。」", { ccDur: 0.10, hpAdd: 0.06 }, lv => `異常時長 +${lv*10}% · 血 +${lv*6}%`),
        apex: mk("👑", "全場烤肉", "大都督・今晚赤壁烤肉我請客", "「羽扇一揮萬頃火海！開無雙再炸出赤壁烈焰真傷震波！」", { dmgAdd: 0.08, ultDmg: 0.16, apexWave: 1 }, lv => `攻 +${lv*8}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },
    luxun: {
      lBranch: "🔥 夷陵連爆", rBranch: "📜 儒將拆箱",
      nodes: {
        root: mk("🔥", "七百紙箱", "火燒連營七百里・拆光紙箱", "「看起來文質彬彬其實拆紙箱最狠，引爆火種傷害與攻速齊漲！」", { dmgAdd: 0.045, rateAdd: 0.04 }, lv => `火爆傷 +${(lv*4.5).toFixed(1)}% · 攻速 +${lv*4}%`),
        l1:   mk("💥", "夷陵就炸", "夷陵引爆・點火瞬間自爆", "「只要敵人身上有一絲火星就引爆，暴擊時再加沙發自爆真傷！」", { critAdd: 0.035, sofaCrit: 0.08 }, lv => `暴率 +${(lv*3.5).toFixed(1)}% · 暴擊 ${lv*8}% 觸發額外真傷`),
        l2:   mk("☠️", "連環融防", "連環燒烤・防禦全融化", "「燒到連鎧甲都融成鐵水，對高防與大魔王打出誇張暴傷！」", { critMAdd: 0.11, bossDmg: 0.07 }, lv => `暴傷 +${lv*11}% · 對王傷 +${lv*7}%`),
        r1:   mk("📜", "書生拆魂", "書生拜將・斯文外表拆家魂", "「平常乖乖坐書房，主人一上班立刻變身火燒連營拆家總帥！」", { rangeAdd: 0.05, rageAdd: 0.08 }, lv => `射程 +${lv*5}% · 集怒 +${lv*8}%`),
        r2:   mk("🧠", "謙遜歪頭", "謙遜歪頭殺・敵軍全中計", "「裝得一臉無辜讓敵軍卸下防備，自身異常延長且暴率提高！」", { ccDur: 0.10, critAdd: 0.035 }, lv => `自身異常時長 +${lv*10}% · 自身暴率 +${(lv*3.5).toFixed(1)}%`),
        apex: mk("👑", "笑著燒完", "江東儒將・笑著把你家燒完", "「禮貌微笑、精準爆破！無雙附帶連營爆炎真傷震波！」", { dmgAdd: 0.08, ultDmg: 0.16, apexWave: 1 }, lv => `攻 +${lv*8}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },
    lumeng: {
      lBranch: "🦊 白衣背刺", rBranch: "👁️ 吳下覺醒",
      nodes: {
        root: mk("🦊", "白衣進廚", "白衣渡江・偷摸潛進廚房", "「腳步比貓還輕，轉眼已經咬著廚房肉排溜出來！破甲直衝。」", { dmgAdd: 0.05, penAdd: 0.06 }, lv => `攻 +${lv*5}% · 無視物防 +${lv*6}%`),
        l1:   mk("🚫", "刮目封療", "士別三日・刮目相看封療", "「現在讀過書了專懂解剖弱點，對頭目與重甲斬擊更致命！」", { bossDmg: 0.09, penAdd: 0.08 }, lv => `對王傷 +${lv*9}% · 穿甲 +${lv*8}%`),
        l2:   mk("💀", "冷血叼走", "襲取荊州・殘血直接叼走", "「趁你病要你命，殘血敵將瞬間暴擊收頭完全不囉嗦！」", { critAdd: 0.04, critMAdd: 0.12 }, lv => `暴率 +${lv*4}% · 暴傷 +${lv*12}%`),
        r1:   mk("👁️", "阿蒙鷹眼", "吳下阿蒙已覺醒・鷹眼破隱", "「別再用老眼光看我！方圓百步內任何潛行刺客一秒揪出來。」", { stealthDmg: 0.22, rangeAdd: 0.05 }, lv => `對潛行 +${lv*22}% · 射程 +${lv*5}%`),
        r2:   mk("⚡", "無聲快斬", "白衣奇襲・快刀集怒", "「悄無聲息連砍三刀，攻速與集怒速度飛快成長！」", { rateAdd: 0.05, rageAdd: 0.08 }, lv => `攻速 +${lv*5}% · 集怒 +${lv*8}%`),
        apex: mk("👑", "清空餐桌", "白衣神將・無聲清空整桌菜", "「等你回頭餐桌已經像剛擦過一樣亮！無雙附斬首真傷波！」", { bossDmg: 0.14, penAdd: 0.10, apexWave: 1 }, lv => `對王 +${lv*14}% · 穿甲 +${lv*10}% · 無雙附真傷波`)
      }
    },
    ganning: {
      lBranch: "⚓ 錦帆狂掃", rBranch: "🔔 劫營發財",
      nodes: {
        root: mk("🔔", "錦帆鈴響", "錦帆鈴響・快刀先聲奪人", "「脖子上掛著鈴鐺一衝出去就叮噹作響，自身揮刀與集怒提速！」", { rateAdd: 0.04, rageAdd: 0.06 }, lv => `自身攻速 +${lv*4}% · 自身集怒 +${lv*6}%`),
        l1:   mk("⚓", "百騎震暈", "百騎劫魏營・鐵錨震暈", "「只帶一百隻狗就把曹營鬧翻天，揮刀範圍與暈控雙雙強化！」", { splashAdd: 0.07, ccDur: 0.09 }, lv => `揮砍範圍 +${lv*7}% · 震暈時長 +${lv*9}%`),
        l2:   mk("🌊", "江東狂犬", "鈴響人到・瘋狂掃怪海", "「人稱江東最瘋狂錦帆犬！暴擊連斬把脆皮怪海切得片甲不留。」", { dmgAdd: 0.05, critAdd: 0.035 }, lv => `攻 +${lv*5}% · 暴率 +${(lv*3.5).toFixed(1)}%`),
        r1:   mk("🍗", "劫營摸雞", "劫營順手摸走桌邊炸雞", "「來都來了不順手帶點戰利品怎麼行？自身殺敵摸錢又越砍越快！」", { killGold: 0.06, rateAdd: 0.04 }, lv => `自身殺敵 ${lv*6}% 摸 +💰2 · 自身攻速 +${lv*4}%`),
        r2:   mk("🛡️", "狂徒硬骨", "錦帆豪傑皮糙肉厚", "「打架從不穿雨衣也不怕淋濕，血量與減傷硬氣十足！」", { hpAdd: 0.07, redAdd: 0.025 }, lv => `血 +${lv*7}% · 減傷 +${(lv*2.5).toFixed(1)}%`),
        apex: mk("👑", "錦帆大盜", "錦帆大盜・今晚這碗肉歸我", "「聽見鈴聲就該把肉交出來！無雙附帶鐵錨狂瀾真傷震波！」", { rateAdd: 0.07, ultDmg: 0.16, apexWave: 1 }, lv => `攻速 +${lv*7}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },
    taishici: {
      lBranch: "💎 神亭雙矢", rBranch: "🦅 北海信義",
      nodes: {
        root: mk("🏹", "雙手接食", "神亭嶺雙連射・左右接零食", "「一次丟兩塊肉乾也能空中雙殺全接住，攻速與碎盾直接飆升！」", { rateAdd: 0.05, shieldDmg: 0.16 }, lv => `攻速 +${lv*5}% · 碎盾傷 +${lv*16}%`),
        l1:   mk("💎", "破盾連矢", "雙矢齊發・藍盾一秒爆", "「兩支重箭專挑能量罩弱點釘下去，碎盾爆發全東吳最狠！」", { shieldDmg: 0.20, dmgAdd: 0.04 }, lv => `碎盾再 +${lv*20}% · 攻 +${lv*4}%`),
        l2:   mk("🦅", "信義防空", "猿臂善射・專打空中飛怪", "「天上飛的蝙蝠烏鴉通通別想過境，暴率暴傷一箭穿心！」", { critAdd: 0.035, critMAdd: 0.12 }, lv => `暴率 +${(lv*3.5).toFixed(1)}% · 暴傷 +${lv*12}%`),
        r1:   mk("🎯", "北海趕飯", "北海救孔融・千里趕飯點", "「再遠都能準時衝回廚房報到，超遠射程與反隱同步強化！」", { rangeAdd: 0.05, stealthDmg: 0.18 }, lv => `射程 +${lv*5}% · 對潛行 +${lv*18}%`),
        r2:   mk("⚡", "弦無虛發", "信義神將・怒氣不間斷", "「講信用說開大就開大，連射集怒速度如機關槍！」", { rageAdd: 0.09, hpAdd: 0.06 }, lv => `集怒 +${lv*9}% · 血 +${lv*6}%`),
        apex: mk("👑", "東萊神射", "東萊神射・雙箭絕不空碗", "「大丈夫生於亂世當帶三尺弓搶第一口肉！無雙附雙矢真傷波！」", { shieldDmg: 0.24, rateAdd: 0.07, apexWave: 1 }, lv => `碎盾 +${lv*24}% · 攻速 +${lv*7}% · 無雙附真傷波`)
      }
    },
    sunshangxiang: {
      lBranch: "🔥 弓腰彈射", rBranch: "💃 藏兵玩具",
      nodes: {
        root: mk("🔥", "火輪追球", "弓腰姬・火輪彈射追球球", "「丟一顆發光球出去直接彈過四面牆壁，攻速與射程齊升！」", { rateAdd: 0.05, rangeAdd: 0.04 }, lv => `攻速 +${lv*5}% · 射程 +${lv*4}%`),
        l1:   mk("🦅", "梟姬擊飛", "梟姬防空・飛盤全數擊落", "「不管空中飛蝠還是飛盤全數火輪打落，攻擊與暴率齊升！」", { dmgAdd: 0.045, critAdd: 0.035 }, lv => `攻 +${(lv*4.5).toFixed(1)}% · 暴率 +${(lv*3.5).toFixed(1)}%`),
        l2:   mk("💥", "連環點火", "一輪彈四隻・順手全烤焦", "「火輪一路彈跳引爆暴擊暴傷，連沙發抱枕都一起炸開！」", { critMAdd: 0.11, sofaCrit: 0.08 }, lv => `暴傷 +${lv*11}% · 暴擊 ${lv*8}% 觸發額外真傷`),
        r1:   mk("💃", "床底藏寶", "洞房藏兵器・床底藏滿玩具", "「掀開床單底下藏了 38 顆網球跟 12 隻尖叫雞，殺敵順手賺錢！」", { killGold: 0.05, rageAdd: 0.08 }, lv => `殺敵 ${lv*5}% 撿 +💰2 · 集怒 +${lv*8}%`),
        r2:   mk("⚡", "霸王小妹", "江東小霸王妹・暴躁連射", "「繼承老哥孫策的火爆脾氣，對王與空中目標絕不客氣！」", { bossDmg: 0.08, hpAdd: 0.06 }, lv => `對王傷 +${lv*8}% · 血 +${lv*6}%`),
        apex: mk("👑", "梟姬霸主", "江東梟姬・誰敢搶我娃娃", "「誰動我尖叫雞就吃全場日月火輪！無雙附灼炎真傷震波！」", { rateAdd: 0.07, ultDmg: 0.16, apexWave: 1 }, lv => `攻速 +${lv*7}% · 無雙 +${lv*16}% · 無雙附真傷波`)
      }
    },

    // ================= 👹 傳奇隱藏客卿 2 將 =================
    lubu: {
      lBranch: "👹 虎牢鬼神", rBranch: "🐎 赤兔拆家",
      nodes: {
        root: mk("👹", "狗中拆王", "馬中赤兔・狗中拆家王", "「全三國戰力天花板柯基！腿雖短但拆沙發跟橫掃千軍無人能敵。」", { dmgAdd: 0.05, rateAdd: 0.04 }, lv => `攻 +${lv*5}% · 攻速 +${lv*4}%`),
        l1:   mk("🪓", "方天爆沙", "方天畫戟・沙發原地自爆", "「一戟劈下去客廳直接下雪！暴率提升兼觸發沙發自爆真傷。」", { critAdd: 0.04, sofaCrit: 0.10 }, lv => `暴率 +${lv*4}% · 暴擊 ${lv*10}% 炸【🛋️沙發自爆】`),
        l2:   mk("💀", "三姓喊爸", "三姓家奴・誰給肉就喊爸", "「認賊作父？不，只要手上有和牛乾我就認你當義父！斬王暴傷。」", { bossDmg: 0.10, critMAdd: 0.12 }, lv => `對王 +${lv*10}% · 暴傷 +${lv*12}%`),
        r1:   mk("👁️", "虎牢鬼威", "虎牢關威壓・天下無敵", "「方天畫戟一揮誰敢近身？自身基礎攻擊與穿甲大幅飆升！」", { dmgAdd: 0.06, penAdd: 0.08 }, lv => `自身攻 +${lv*6}% · 自身穿甲 +${lv*8}%`),
        r2:   mk("🐎", "扯斷牽繩", "赤兔奔雷・散步扯斷牽繩", "「連防爆衝胸背帶都扯成兩截！血防與無雙集怒全面飆升。」", { hpAdd: 0.08, rageAdd: 0.09 }, lv => `血 +${lv*8}% · 集怒 +${lv*9}%`),
        apex: mk("👑", "最兇柯基", "人中呂布・全宇宙最兇柯基", "「天下英雄誰配與本柯基搶床位？開無雙炸出修羅滅世真傷波！」", { dmgAdd: 0.10, ultDmg: 0.18, apexWave: 1 }, lv => `攻 +${lv*10}% · 無雙 +${lv*18}% · 無雙附真傷波`)
      }
    },
    demon_guanyu: {
      lBranch: "🩸 血月魔煞", rBranch: "🔥 黑火狂戰",
      nodes: {
        root: mk("🩸", "黑化剪甲", "血月入魔・拒剪指甲終極版", "「你竟然拿指甲剪碰本聖的腳掌？巧克力灰貴賓當場黑化覺醒！」", { dmgAdd: 0.05, critMAdd: 0.09 }, lv => `魔刀攻 +${lv*5}% · 暴傷 +${lv*9}%`),
        l1:   mk("💀", "叼回逃敵", "麥城逆轉・逃跑照樣叼回來", "「敢走到後半段想偷家？血月魔刀對王與重甲處決傷害拉爆！」", { bossDmg: 0.10, penAdd: 0.08 }, lv => `對王 +${lv*10}% · 穿甲 +${lv*8}%`),
        l2:   mk("🔥", "黑火瘴爆", "黑火瘴氣・誰碰我碗就自爆", "「周身黑火紫瘴全開！暴擊率大漲並高率觸發黑焰真傷爆破。」", { critAdd: 0.04, sofaCrit: 0.10 }, lv => `暴率 +${lv*4}% · 暴擊 ${lv*10}% 炸黑焰真傷`),
        r1:   mk("🧛", "燃血狂吸", "刮骨入魔・越咬越補血", "「痛感化作狂暴攻速與血防，模式 B 燃血入魔撐更久吸更兇！」", { rateAdd: 0.05, hpAdd: 0.08, redAdd: 0.025 }, lv => `攻速 +${lv*5}% · 血 +${lv*8}% · 減傷 +${(lv*2.5).toFixed(1)}%`),
        r2:   mk("☯️", "雙聖拆家", "正邪武聖・兩隻Rocky雙倍拆家", "「一隻正統關羽清前場、一隻魔關羽守後場，集怒快到停不下來！」", { rageAdd: 0.10, playdead: 1 }, lv => `集怒 +${lv*10}% · B模式 1 次【🎭魔軀鎖血】免死`),
        apex: mk("👑", "深淵魔龍", "深淵魔龍・這棟大樓我說了算", "「魔龍血月偃月刀一出，連管委會都要讓路！無雙轟出血月真傷！」", { dmgAdd: 0.10, ultDmg: 0.18, apexWave: 1 }, lv => `攻 +${lv*10}% · 無雙 +${lv*18}% · 無雙附真傷波`)
      }
    }
  };

  function getHeroTreesRoot(lord) {
    if (!lord) return {};
    if (!lord.heroTrees || typeof lord.heroTrees !== "object") lord.heroTrees = {};
    return lord.heroTrees;
  }

  function getHeroTreeObj(lord, heroId) {
    const root = getHeroTreesRoot(lord);
    if (!root[heroId] || typeof root[heroId] !== "object") root[heroId] = {};
    return root[heroId];
  }

  function getLv(lord, heroId, slot) {
    const sm = SLOT_META[slot];
    if (!lord || !sm) return 0;
    const ht = getHeroTreeObj(lord, heroId);
    return Math.max(0, Math.min(sm.maxLv, Math.floor(Number(ht[slot] || 0))));
  }

  // 🔒 偵測該武將目前鎖定的單一路線："left" | "right" | null
  function getChosenBranch(lord, heroId) {
    if (!lord || !heroId) return null;
    if (getLv(lord, heroId, "l1") > 0 || getLv(lord, heroId, "l2") > 0) return "left";
    if (getLv(lord, heroId, "r1") > 0 || getLv(lord, heroId, "r2") > 0) return "right";
    return null;
  }

  // 依據練武堂等級計算該武將擁有的總天賦點數 (0 ~ 11 SP)
  function getEarnedSpForHero(lord, heroId) {
    if (!lord || !heroId) return 0;
    const metaLv = Math.max(1, Math.floor(Number((lord.heroMetaLv && lord.heroMetaLv[heroId]) || 1)));
    let sp = 0;
    for (const mLv of SP_MILESTONES) {
      if (metaLv >= mLv) sp++;
    }
    return sp;
  }

  function getNextSpMilestoneLv(lord, heroId) {
    const metaLv = Math.max(1, Math.floor(Number((lord && lord.heroMetaLv && lord.heroMetaLv[heroId]) || 1)));
    for (const mLv of SP_MILESTONES) {
      if (metaLv < mLv) return mLv;
    }
    return null;
  }

  function getHeroTotalPoints(lord, heroId) {
    let sum = 0;
    for (const sl of Object.keys(SLOT_META)) sum += getLv(lord, heroId, sl);
    return sum;
  }

  function getHeroAvailSp(lord, heroId) {
    return Math.max(0, getEarnedSpForHero(lord, heroId) - getHeroTotalPoints(lord, heroId));
  }

  function getHeroMaxPoints() {
    return 11; // 單路線滿點：3(root) + 3(T1) + 3(T2) + 2(apex) = 11 點
  }

  function getTotalPoints(lord) {
    if (!lord) return 0;
    const root = getHeroTreesRoot(lord);
    let sum = 0;
    for (const hid of Object.keys(HERO_TREE_DEFS)) {
      if (root[hid]) sum += getHeroTotalPoints(lord, hid);
    }
    return sum;
  }

  function isBranchBlocked(lord, heroId, slot) {
    const sm = SLOT_META[slot];
    if (!sm) return false;
    const chosen = getChosenBranch(lord, heroId);
    if (!chosen) return false;
    if (sm.branch === "left" && chosen === "right") return true;
    if (sm.branch === "right" && chosen === "left") return true;
    return false;
  }

  function isSlotUnlocked(lord, heroId, slot) {
    const sm = SLOT_META[slot];
    if (!sm) return false;
    if (isBranchBlocked(lord, heroId, slot)) return false;
    if (sm.req) {
      if (getLv(lord, heroId, sm.req.slot) < sm.req.lv) return false;
    }
    if (sm.reqTotal) {
      if (getHeroTotalPoints(lord, heroId) < sm.reqTotal) return false;
    }
    if (sm.reqTier2) {
      const hasT2 = getLv(lord, heroId, "l2") >= 1 || getLv(lord, heroId, "r2") >= 1;
      if (!hasT2) return false;
    }
    return true;
  }

  // 安全加點（供 UI 與自動回歸測試共同呼叫，強制執行單路線互斥與點數上限！）
  function investPoint(lord, heroId, slot) {
    const sm = SLOT_META[slot];
    if (!lord || !sm || !HERO_TREE_DEFS[heroId]) return { ok: false, reason: "無效節點" };
    if (isBranchBlocked(lord, heroId, slot)) return { ok: false, reason: "已選定另一路線（互斥鎖定）" };
    if (!isSlotUnlocked(lord, heroId, slot)) return { ok: false, reason: "尚未達成前置條件" };
    const curLv = getLv(lord, heroId, slot);
    if (curLv >= sm.maxLv) return { ok: false, reason: "已達上限" };
    if (getHeroAvailSp(lord, heroId) < 1) return { ok: false, reason: "天賦點數不足" };
    const ht = getHeroTreeObj(lord, heroId);
    ht[slot] = curLv + 1;
    return { ok: true, newLv: curLv + 1 };
  }

  // 🔄 100% 無痛退肉遷移：自動把舊版科技、v10.1 舊全域天賦、及 v10.3 曾花鮮肉點的武將天賦全額退回鮮肉！
  function migrateOldTechs(lord, silent) {
    if (!lord || lord.heroTreeSpMigrated) return 0;
    let refund = 0;

    // 1) 舊版 6 項軍政科技
    const oldTechDefs = [
      { id: "tech_atk",  baseCost: 140, stepCost: 130 },
      { id: "tech_hp",   baseCost: 130, stepCost: 120 },
      { id: "tech_gold", baseCost: 160, stepCost: 150 },
      { id: "tech_rage", baseCost: 150, stepCost: 140 },
      { id: "tech_crit", baseCost: 150, stepCost: 145 },
      { id: "tech_meat", baseCost: 140, stepCost: 135 }
    ];
    if (lord.techs && typeof lord.techs === "object") {
      for (const od of oldTechDefs) {
        const lv = Math.max(0, Math.min(10, Math.floor(Number(lord.techs[od.id] || 0))));
        for (let i = 0; i < lv; i++) refund += od.baseCost + i * od.stepCost;
        if (lv > 0) lord.techs[od.id] = 0;
      }
    }

    // 2) v10.1 舊版全域 14 節點天賦樹
    const oldGlobalDefs = {
      st_root: [80, 80], st_bite: [110, 110], st_nail: [160, 155], st_doorbell: [340, 300], st_sofa_ult: [560, 480],
      st_tilt: [110, 110], st_chicken: [160, 155], st_fake_ball: [340, 300], st_treat_ult: [560, 480],
      st_vet: [110, 110], st_pee: [160, 155], st_playdead: [340, 300], st_bark_ult: [560, 480], st_apex: [950, 850]
    };
    if (lord.skillTree && typeof lord.skillTree === "object") {
      for (const [nid, [bc, sc]] of Object.entries(oldGlobalDefs)) {
        const lv = Math.max(0, Math.min(5, Math.floor(Number(lord.skillTree[nid] || 0))));
        for (let i = 0; i < lv; i++) refund += bc + i * sc;
        if (lv > 0) lord.skillTree[nid] = 0;
      }
    }

    // 3) v10.3 曾消耗鮮肉點過的武將天賦 → 100% 退還鮮肉並重置為升級配點制！
    const oldV103Costs = { root: [40, 30], l1: [55, 40], r1: [55, 40], l2: [90, 60], r2: [90, 60], apex: [220, 140] };
    if (lord.heroTrees && typeof lord.heroTrees === "object") {
      for (const hid of Object.keys(lord.heroTrees)) {
        const ht = lord.heroTrees[hid];
        if (!ht || typeof ht !== "object") continue;
        for (const [sl, [bc, sc]] of Object.entries(oldV103Costs)) {
          const lv = Math.max(0, Math.min(3, Math.floor(Number(ht[sl] || 0))));
          for (let i = 0; i < lv; i++) refund += bc + i * sc;
        }
      }
      lord.heroTrees = {};
    }

    lord.oldTechMigrated = true;
    lord.heroTreeMigrated = true;
    lord.heroTreeSpMigrated = true;
    if (refund > 0) {
      lord.meat = Math.floor((lord.meat || 0) + refund);
      const br = B();
      if (!silent && br) {
        br.showToast(`🌳 天賦改為【練武升級免費送點・單線互斥制】！已全額退還 🍖${refund.toLocaleString()} 鮮肉！`, "cardDrop", true);
      }
    }
    return refund;
  }

  // 📊 計算「單一武將」的專屬天賦加成（自動防禦舊存檔雙線殘留：若異常同時有雙線僅取左線）
  function computeHeroBonuses(lord, heroId) {
    const res = {
      dmgAdd: 0, rateAdd: 0, critAdd: 0, critMAdd: 0, hpAdd: 0, redAdd: 0,
      rangeAdd: 0, penAdd: 0, shieldDmg: 0, bossDmg: 0, splashAdd: 0,
      ccDur: 0, rageAdd: 0, auraAdd: 0, auraAtk: 0, auraSpd: 0,
      ultDmg: 0, escortBoost: 0, stealthDmg: 0,
      sofaCrit: 0, killGold: 0, playdeadLv: 0, apexWave: 0,
      barkWave: 0, treatBuff: 0, peeSlip: 0, doorbell: 0,
      startGold: 0, waveGold: 0, meatMerit: 0, modeAHp: 0, pts: 0
    };
    if (!lord || !heroId || !HERO_TREE_DEFS[heroId]) return res;
    if (!lord.heroTreeSpMigrated) migrateOldTechs(lord, true);
    const def = HERO_TREE_DEFS[heroId];
    const chosen = getChosenBranch(lord, heroId);
    for (const sl of Object.keys(SLOT_META)) {
      const sm = SLOT_META[sl];
      if (chosen === "left" && sm.branch === "right") continue;
      if (chosen === "right" && sm.branch === "left") continue;
      const lv = getLv(lord, heroId, sl);
      if (lv <= 0) continue;
      res.pts += lv;
      const fx = def.nodes[sl].fx || {};
      for (const [k, v] of Object.entries(fx)) {
        if (k === "playdead") res.playdeadLv += lv;
        else if (k === "apexWave") res.apexWave += lv;
        else if (k === "barkWave") res.barkWave += lv;
        else if (k === "treatBuff") res.treatBuff += lv;
        else if (k === "doorbell") res.doorbell += lv;
        else if (typeof res[k] === "number") res[k] += v * lv;
      }
    }
    return res;
  }

  // 📊 v10.6.10 嚴格限制：僅光環主公（劉備／曹操／孫權，且限當前出戰陣營）可提供全軍經濟／光環效果！
  // 非光環戰將的個人天賦 100% 僅強化自身，絕不偷塞全軍受惠！
  const AURA_MONARCH_BY_FAC = { shu: "liubei", wei: "caocao", wu: "sunquan" };
  function computeBonuses(lord, activeFactionOpt) {
    const agg = {
      atkAdd: 0, hpAdd: 0, redAdd: 0, startGoldAdd: 0, rageAdd: 0, critAdd: 0, critMAdd: 0, meatMeritAdd: 0,
      rateAdd: 0, rangeAdd: 0, armorShieldDmgAdd: 0, doorbellLv: 0, sofaCritChance: 0,
      tiltGoldChance: 0, waveStealGold: 0, stealthDetectAdd: 0, stealthDmgAdd: 0,
      escortBoostPct: 0, escortReviveCut: 0, modeBSolBoostPct: 0, treatBuffLv: 0,
      ccDurAdd: 0, peeSlipChance: 0, modeAHpAdd: 0, playdeadLv: 0, barkUltLv: 0,
      ultDmgAdd: 0, apexLv: 0, totalPts: 0
    };
    if (!lord) return agg;
    if (!lord.heroTreeSpMigrated) migrateOldTechs(lord, true);
    const allowedMonarchs = activeFactionOpt && AURA_MONARCH_BY_FAC[activeFactionOpt]
      ? [AURA_MONARCH_BY_FAC[activeFactionOpt]]
      : ["liubei", "caocao", "sunquan"];
    for (const hid of Object.keys(HERO_TREE_DEFS)) {
      const hb = computeHeroBonuses(lord, hid);
      if (hb.pts <= 0) continue;
      agg.totalPts += hb.pts;
      if (!allowedMonarchs.includes(hid)) continue;
      agg.startGoldAdd += hb.startGold;
      agg.waveStealGold += hb.waveGold;
      agg.meatMeritAdd += hb.meatMerit;
      agg.modeAHpAdd += hb.modeAHp;
      agg.treatBuffLv = Math.max(agg.treatBuffLv, hb.treatBuff);
      agg.escortBoostPct = Math.max(agg.escortBoostPct, hb.escortBoost);
    }
    agg.startGoldAdd = Math.min(60, agg.startGoldAdd);
    agg.waveStealGold = Math.min(24, agg.waveStealGold);
    agg.meatMeritAdd = Math.min(0.24, agg.meatMeritAdd);
    agg.modeAHpAdd = Math.min(4, agg.modeAHpAdd);
    agg.escortReviveCut = agg.escortBoostPct > 0 ? Math.min(5, Math.round(agg.escortBoostPct * 10)) : 0;
    return agg;
  }

  function getPlayableHeroListForTree(br) {
    const list = [];
    const seen = new Set();
    const pushH = (h) => {
      if (!h || seen.has(h.id) || !HERO_TREE_DEFS[h.id]) return;
      seen.add(h.id);
      list.push(h);
    };
    for (const fid of ["shu", "wei", "wu"]) {
      const unlocked = !br.isFactionUnlocked || br.isFactionUnlocked(fid);
      if (!unlocked) continue;
      const arr = br.getPlayableFactionHeroes ? br.getPlayableFactionHeroes(fid) : [];
      arr.forEach(pushH);
    }
    if (!list.length && br.HEROES && br.HEROES.guanyu) pushH(br.HEROES.guanyu);
    return list;
  }

  function getHeroGroupKey(heroObj) {
    if (!heroObj) return "shu";
    if (heroObj.id === "lubu" || heroObj.id === "demon_guanyu") return "guest";
    return (heroObj.faction === "wei" || heroObj.faction === "wu") ? heroObj.faction : "shu";
  }

  function getTotalAvailSp(lord) {
    const br = B();
    if (!br || !lord) return 0;
    const list = getPlayableHeroListForTree(br);
    let tot = 0;
    for (const h of list) tot += getHeroAvailSp(lord, h.id);
    return tot;
  }

  function syncTitleBadge() {
    const el = document.getElementById("titleSkillTreeBadge");
    if (!el) return;
    const br = B();
    const lord = br && br.getActiveLord ? br.getActiveLord() : null;
    if (!lord) { el.classList.add("hidden"); return; }
    const tot = getTotalAvailSp(lord);
    if (tot > 0) {
      el.textContent = tot > 99 ? "99+" : `+${tot}`;
      el.classList.remove("hidden");
    } else {
      el.classList.add("hidden");
    }
  }

  function openModal(heroId, fromBarracks) {
    const br = B();
    if (!br) return;
    const lord = br.getActiveLord();
    br.ensureLordEquipData(lord);
    const refunded = migrateOldTechs(lord, false);
    if (refunded > 0) {
      br.persistLordsLocal();
      br.updateHud();
      br.updateTitleScreenUI();
    }

    if (typeof fromBarracks === "boolean") returnToBarracks = fromBarracks;
    const playable = getPlayableHeroListForTree(br);

    if (heroId && HERO_TREE_DEFS[heroId] && playable.some(h => h.id === heroId)) {
      activeHeroId = heroId;
      activeFacFilter = getHeroGroupKey(br.HEROES[heroId]);
      openBubbleNodeId = null;
    } else if (!playable.some(h => h.id === activeHeroId)) {
      // 優先自動聚焦到「目前有未分配天賦點」或當前陣營首位武將！
      const curFac = (br.sim && br.sim.getState && br.sim.getState().faction) || "shu";
      const withSp = playable.find(h => getHeroAvailSp(lord, h.id) > 0);
      const inFac = playable.find(h => getHeroGroupKey(h) === curFac);
      const pick = withSp || inFac || playable[0];
      activeHeroId = (pick && pick.id) || "guanyu";
      activeFacFilter = getHeroGroupKey(pick);
      openBubbleNodeId = null;
    } else {
      activeFacFilter = getHeroGroupKey(br.HEROES[activeHeroId]);
    }

    const totalAvail = getTotalAvailSp(lord);
    const titleStr = totalAvail > 0
      ? `🌳 犬國天賦樹（✨全軍待配 ${totalAvail} 點）`
      : "🌳 犬國天賦樹（各將專屬・免費點）";

    br.openModalCustom(titleStr, `<div id="stStandaloneHost"></div>`, (modalBody) => {
      renderStandaloneContent(modalBody, lord, playable);
    });
  }

  function openHeroTree(heroId, fromBarracks) {
    openModal(heroId, fromBarracks !== false);
  }

  function renderNodeBtn(lord, heroId, slot, nodeDef, availSp) {
    const sm = SLOT_META[slot];
    const lv = getLv(lord, heroId, slot);
    const blocked = isBranchBlocked(lord, heroId, slot);
    const unl = isSlotUnlocked(lord, heroId, slot);
    const isMax = lv >= sm.maxLv;
    const canBuy = !blocked && unl && !isMax && availSp >= 1;
    const isSel = openBubbleNodeId === slot;
    const stateCls = blocked ? "stBlocked" : (isMax ? "stMax" : (lv > 0 ? "stLit" : (unl ? "stOpen" : "stLock")));
    return `
      <button type="button" class="stNode ${stateCls} ${canBuy ? "stCanBuy" : ""} ${isSel ? "stSel" : ""} ${slot === "apex" ? "stApex" : ""}" data-st-slot="${slot}">
        <span class="stNodeIco">${blocked ? "🔒" : nodeDef.icon}</span>
        <span class="stNodeName">${nodeDef.shortName}</span>
        <span class="stNodeLv">${blocked ? "已鎖定" : (isMax ? "MAX" : `${lv}/${sm.maxLv}`)}</span>
        ${canBuy ? `<span class="stBuyDot">+</span>` : ""}
      </button>
    `;
  }

  function buildBubbleHtml(lord, heroId, slot, availSp) {
    const treeDef = HERO_TREE_DEFS[heroId];
    if (!treeDef || !treeDef.nodes[slot]) return "";
    const n = treeDef.nodes[slot];
    const sm = SLOT_META[slot];
    const lv = getLv(lord, heroId, slot);
    const blocked = isBranchBlocked(lord, heroId, slot);
    const unl = isSlotUnlocked(lord, heroId, slot);
    const isMax = lv >= sm.maxLv;
    const canBuy = !blocked && unl && !isMax && availSp >= 1;
    const nextSpLv = getNextSpMilestoneLv(lord, heroId);

    let reqText = "";
    if (blocked) {
      const chosenName = getChosenBranch(lord, heroId) === "left" ? treeDef.lBranch : treeDef.rBranch;
      reqText = `🔒 本將已選定【${chosenName}】單一路線，免費洗點即可改走這條！`;
    } else if (!unl) {
      if (sm.req) {
        const pNode = treeDef.nodes[sm.req.slot];
        reqText = `🔒 需先點【${pNode.icon}${pNode.name}】至 Lv.${sm.req.lv}`;
      } else if (sm.reqTotal) {
        reqText = `🔒 需本將已點滿 6 點且單線第 2 層至少 Lv.1（目前 ${getHeroTotalPoints(lord, heroId)}/6）`;
      }
    }

    let btnLabel = "✨ 消耗 1 點天賦點升級";
    if (isMax) btnLabel = "👑 已修練滿級";
    else if (blocked) btnLabel = "🔒 路線互斥（點右上洗點可改選）";
    else if (!unl) btnLabel = "🔒 尚未達成前置條件";
    else if (availSp < 1) btnLabel = nextSpLv ? `⬆️ 練武升至 Lv.${nextSpLv} 獲得天賦點` : "✨ 天賦點已全部用完";

    return `
      <div class="stBubbleHead">
        <div class="stBubbleTitle">
          <span class="stBubbleIco">${n.icon}</span>
          <div>
            <b>${n.name}</b>
            <span class="stDetLvPill">Lv.${lv} / ${sm.maxLv}</span>
          </div>
        </div>
        <button type="button" id="btnCloseStBubble" class="stBubbleClose" aria-label="關閉">✕</button>
      </div>
      <div class="stFlavor">${n.flavor}</div>
      <div class="stEffBox">
        <div><b>${lv > 0 ? "目前效果" : "點亮效果"}：</b>${n.descFn(Math.max(1, lv))}</div>
        ${!isMax && lv > 0 ? `<div class="stNextLine"><b>下一級 (Lv.${lv + 1})：</b>${n.descFn(lv + 1)}</div>` : ""}
        ${reqText ? `<div class="stReqWarn">${reqText}</div>` : ""}
      </div>
      <div class="stBubbleFoot">
        <button type="button" id="btnStBubbleUpgrade" class="stUpBtn ${canBuy ? "ready" : ""}" style="width:100%" ${canBuy ? "" : "disabled"}>
          ${btnLabel}
        </button>
      </div>
    `;
  }

  function positionBubbleNearNode(treeWrap, bubbleEl, anchorBtn) {
    if (!treeWrap || !bubbleEl || !anchorBtn) return;
    const wrapRect = treeWrap.getBoundingClientRect();
    const btnRect = anchorBtn.getBoundingClientRect();
    const bubW = Math.min(286, Math.max(220, wrapRect.width - 16));
    bubbleEl.style.width = bubW + "px";
    bubbleEl.classList.remove("hidden");

    const btnCenterX = (btnRect.left - wrapRect.left) + btnRect.width / 2;
    const btnTop = btnRect.top - wrapRect.top;
    const btnBot = btnRect.bottom - wrapRect.top;
    const bubH = bubbleEl.offsetHeight || 175;

    const preferAbove = (btnTop > bubH + 14) && (anchorBtn.dataset.stSlot === "apex" || anchorBtn.dataset.stSlot === "l2" || anchorBtn.dataset.stSlot === "r2");
    let topPos = preferAbove ? (btnTop - bubH - 10) : (btnBot + 10);
    if (topPos < 6) topPos = btnBot + 10;
    if (topPos + bubH > treeWrap.scrollHeight + 8 && btnTop > bubH + 10) {
      topPos = btnTop - bubH - 10;
    }

    const leftPos = Math.max(8, Math.min(wrapRect.width - bubW - 8, btnCenterX - bubW / 2));
    const arrowX = Math.max(18, Math.min(bubW - 18, btnCenterX - leftPos));

    bubbleEl.style.left = leftPos + "px";
    bubbleEl.style.top = Math.max(4, topPos) + "px";
    bubbleEl.style.setProperty("--arrow-x", arrowX + "px");
    bubbleEl.classList.toggle("arrowBottom", topPos < btnTop);
    bubbleEl.classList.toggle("arrowTop", topPos >= btnTop);
  }

  function renderStandaloneContent(container, lord, playable) {
    const br = B();
    if (!br || !container) return;

    const isUnl = (fid) => !br.isFactionUnlocked || br.isFactionUnlocked(fid);
    const guestHeroes = playable.filter(h => getHeroGroupKey(h) === "guest");
    // 🔒 三國頁籤固定列示（未解鎖僅標 🔒 不顯示武將與天賦）；隱藏雙將（呂布／魔關羽）打到解鎖才出現「👹 客卿」頁籤！
    const groups = [
      { id: "shu", label: "🟢 蜀漢", locked: false,         heroes: playable.filter(h => getHeroGroupKey(h) === "shu") },
      { id: "wei", label: "🔵 曹魏", locked: !isUnl("wei"), heroes: isUnl("wei") ? playable.filter(h => getHeroGroupKey(h) === "wei") : [] },
      { id: "wu",  label: "🔴 東吳", locked: !isUnl("wu"),  heroes: isUnl("wu")  ? playable.filter(h => getHeroGroupKey(h) === "wu")  : [] }
    ];
    if (guestHeroes.length > 0) {
      groups.push({ id: "guest", label: "👹 客卿", locked: false, heroes: guestHeroes });
    }

    if (!groups.some(g => g.id === activeFacFilter)) {
      activeFacFilter = "shu";
    }
    const curGroup = groups.find(g => g.id === activeFacFilter) || groups[0];
    const isCurLocked = !!(curGroup && curGroup.locked);
    const groupHeroes = isCurLocked ? [] : ((curGroup && curGroup.heroes) || playable);
    if (!isCurLocked && !groupHeroes.some(h => h.id === activeHeroId)) {
      activeHeroId = (groupHeroes[0] && groupHeroes[0].id) || "guanyu";
      openBubbleNodeId = null;
    }

    const hero = br.HEROES[activeHeroId] || groupHeroes[0];
    const treeDef = HERO_TREE_DEFS[activeHeroId] || HERO_TREE_DEFS.guanyu;
    const hPts = getHeroTotalPoints(lord, activeHeroId);
    const earnedSp = getEarnedSpForHero(lord, activeHeroId);
    const availSp = getHeroAvailSp(lord, activeHeroId);
    const hMax = getHeroMaxPoints();
    const metaLv = Math.max(1, Math.floor(Number((lord.heroMetaLv && lord.heroMetaLv[activeHeroId]) || 1)));
    const nextSpLv = getNextSpMilestoneLv(lord, activeHeroId);
    const chosen = getChosenBranch(lord, activeHeroId);

    const rootLit = getLv(lord, activeHeroId, "root") >= 1;
    const l2Unl = isSlotUnlocked(lord, activeHeroId, "l2");
    const r2Unl = isSlotUnlocked(lord, activeHeroId, "r2");
    const apexUnl = isSlotUnlocked(lord, activeHeroId, "apex");

    const facTabsHtml = `
      <div class="stFacStickyBar">
        <div class="stFacTabs" style="grid-template-columns:repeat(${groups.length},minmax(0,1fr))">
          ${groups.map(g => {
            const gSp = g.locked ? 0 : g.heroes.reduce((s, h) => s + getHeroAvailSp(lord, h.id), 0);
            return `
              <button type="button" class="stFacTab f-${g.id} ${g.locked ? "locked" : ""} ${g.id === activeFacFilter ? "active" : ""}" data-st-fac="${g.id}">
                <span>${g.label}${g.locked ? "🔒" : ""}</span>
                ${gSp > 0 ? `<em class="stFacDot">${gSp}</em>` : ""}
              </button>
            `;
          }).join("")}
        </div>
        ${returnToBarracks ? `<button type="button" id="btnStBackBarracks" class="stBackBarBtn">← 回練武堂</button>` : ""}
      </div>
    `;

    const heroStripHtml = groupHeroes.map(h => {
      const pts = getHeroTotalPoints(lord, h.id);
      const av = getHeroAvailSp(lord, h.id);
      const isAct = h.id === activeHeroId;
      const spKey = br.getHeroDisplaySprite ? br.getHeroDisplaySprite(h.id) : h.id;
      const thumb = (window.TD_ART && window.TD_ART.getPortrait) ? window.TD_ART.getPortrait(spKey, "hero", 3) : "";
      return `
        <button type="button" class="stHeroChip ${isAct ? "active" : ""}" data-st-hero="${h.id}">
          ${av > 0 ? `<span class="stChipDot">${av}</span>` : ""}
          ${thumb ? `<img src="${thumb}" alt="${h.name}">` : ""}
          <span>${h.name}</span>
          <em>${pts}/${hMax}</em>
        </button>
      `;
    }).join("");

    if (isCurLocked) {
      const unlockHint = curGroup.id === "wei"
        ? "通關模式 A 第 1 關（取得 1 顆星）或通關蜀漢戰役即可解鎖曹魏陣營！"
        : "累計取得 4 顆模式 A 關卡星數或通關曹魏戰役即可解鎖東吳陣營！";
      container.innerHTML = `
        ${facTabsHtml}
        <div class="facLockedCard">
          <div class="flIco">🔒</div>
          <b>${curGroup.label} 陣營尚未解鎖</b>
          <p>${unlockHint}<br>解鎖後即可開啟本國專屬天賦樹並自由配點。</p>
        </div>
      `;
      const bBackL = container.querySelector("#btnStBackBarracks");
      if (bBackL) {
        bBackL.onclick = () => {
          openBubbleNodeId = null;
          returnToBarracks = false;
          br.playSfx("coin");
          if (br.openBarracksModal) br.openBarracksModal();
        };
      }
      container.querySelectorAll("[data-st-fac]").forEach(btn => {
        btn.onclick = () => {
          activeFacFilter = btn.dataset.stFac;
          const nextGrp = groups.find(g => g.id === activeFacFilter);
          if (nextGrp && !nextGrp.locked && nextGrp.heroes.length) {
            const spPick = nextGrp.heroes.find(h => getHeroAvailSp(lord, h.id) > 0) || nextGrp.heroes[0];
            activeHeroId = spPick.id;
          }
          openBubbleNodeId = null;
          br.playSfx("coin");
          renderStandaloneContent(container, lord, playable);
        };
      });
      return;
    }

    container.innerHTML = `
      ${facTabsHtml}
      <div class="stHeroStrip" id="stHeroStrip">${heroStripHtml}</div>

      <div class="stTopBar">
        <div class="stTopStats">
          <span>🌳 <b>${hero.name}</b>(Lv.${metaLv})</span>
          <span>✨ 可用點數 <b style="color:${availSp > 0 ? "#8effca" : "#ffe478"}">${availSp}</b> / ${earnedSp}</span>
          <span style="font-size:10.5px;color:#cde4d2">${nextSpLv ? `升至 Lv.${nextSpLv} 再+1點` : "👑 11點已拿滿"}</span>
        </div>
        <button type="button" id="btnStResetHero" class="stResetBtn" ${hPts > 0 ? "" : "disabled"}>🔄 免費洗點</button>
      </div>

      <div class="stTreeCanvas heroTreeCanvas" id="stTreeCanvas">
        <div class="stTreeHint">${chosen ? `🔒 已鎖定【${chosen === "left" ? treeDef.lBranch : treeDef.rBranch}】單路線（洗點可隨時重選）` : "💡 練武升級免費贈點！左右兩條路線【僅能擇一專精】，點擊節點開泡泡"}</div>

        <div class="stRootRow">
          ${renderNodeBtn(lord, activeHeroId, "root", treeDef.nodes.root, availSp)}
        </div>
        <div class="stForkWrap twoWay ${rootLit ? "lit" : ""}">
          <div class="stForkStem"></div>
          <div class="stForkBar"></div>
          <div class="stForkLegs"><span></span><span></span></div>
        </div>

        <div class="stBranchesGrid twoCols">
          <div class="stBranchCol br-wreck ${chosen === "right" ? "branchLockedCol" : (chosen === "left" ? "branchPickedCol" : "")}">
            <div class="stBranchHead"><b>${treeDef.lBranch}</b>${chosen === "left" ? "<span>✅ 已選路線</span>" : (chosen === "right" ? "<span>🔒 已鎖定</span>" : "<span>二選一</span>")}</div>
            ${renderNodeBtn(lord, activeHeroId, "l1", treeDef.nodes.l1, availSp)}
            <div class="stVLine ${l2Unl ? "lit" : ""}"></div>
            ${renderNodeBtn(lord, activeHeroId, "l2", treeDef.nodes.l2, availSp)}
          </div>
          <div class="stBranchCol br-drama ${chosen === "left" ? "branchLockedCol" : (chosen === "right" ? "branchPickedCol" : "")}">
            <div class="stBranchHead"><b>${treeDef.rBranch}</b>${chosen === "right" ? "<span>✅ 已選路線</span>" : (chosen === "left" ? "<span>🔒 已鎖定</span>" : "<span>二選一</span>")}</div>
            ${renderNodeBtn(lord, activeHeroId, "r1", treeDef.nodes.r1, availSp)}
            <div class="stVLine ${r2Unl ? "lit" : ""}"></div>
            ${renderNodeBtn(lord, activeHeroId, "r2", treeDef.nodes.r2, availSp)}
          </div>
        </div>

        <div class="stMergeWrap twoWay ${apexUnl ? "lit" : ""}">
          <div class="stForkLegs"><span></span><span></span></div>
          <div class="stForkBar"></div>
          <div class="stForkStem"></div>
        </div>
        <div class="stApexRow">
          ${renderNodeBtn(lord, activeHeroId, "apex", treeDef.nodes.apex, availSp)}
          <div class="stApexHint">${apexUnl ? "✨ 達成單線門檻・可覺醒武將終極天賦！" : `🔒 單線點滿 6 點且第 2 層 ≥Lv.1 解鎖（目前 ${hPts}/6）`}</div>
        </div>

        <div id="stPopBubble" class="stPopBubble hidden" role="dialog" aria-label="技能詳情泡泡"></div>
      </div>
    `;

    const treeCanvas = container.querySelector("#stTreeCanvas");
    const bubbleEl = container.querySelector("#stPopBubble");
    const refreshSelf = () => openModal(activeHeroId, returnToBarracks);

    const bBack = container.querySelector("#btnStBackBarracks");
    if (bBack) {
      bBack.onclick = () => {
        openBubbleNodeId = null;
        returnToBarracks = false;
        br.playSfx("coin");
        if (br.openBarracksModal) br.openBarracksModal();
      };
    }

    container.querySelectorAll("[data-st-fac]").forEach(btn => {
      btn.onclick = () => {
        activeFacFilter = btn.dataset.stFac;
        const nextGrp = groups.find(g => g.id === activeFacFilter);
        if (nextGrp && !nextGrp.locked && nextGrp.heroes.length) {
          const spPick = nextGrp.heroes.find(h => getHeroAvailSp(lord, h.id) > 0) || nextGrp.heroes[0];
          activeHeroId = spPick.id;
        }
        openBubbleNodeId = null;
        br.playSfx("coin");
        renderStandaloneContent(container, lord, playable);
      };
    });

    const showBubbleFor = (slot) => {
      openBubbleNodeId = slot;
      const anchor = treeCanvas && treeCanvas.querySelector(`[data-st-slot="${slot}"]`);
      if (!bubbleEl || !anchor) return;
      container.querySelectorAll("[data-st-slot]").forEach(el => el.classList.toggle("stSel", el.dataset.stSlot === slot));
      bubbleEl.innerHTML = buildBubbleHtml(lord, activeHeroId, slot, getHeroAvailSp(lord, activeHeroId));
      positionBubbleNearNode(treeCanvas, bubbleEl, anchor);

      const bClose = bubbleEl.querySelector("#btnCloseStBubble");
      if (bClose) {
        bClose.onclick = (ev) => {
          ev.stopPropagation();
          openBubbleNodeId = null;
          bubbleEl.classList.add("hidden");
          container.querySelectorAll("[data-st-slot]").forEach(el => el.classList.remove("stSel"));
        };
      }
      const bUp = bubbleEl.querySelector("#btnStBubbleUpgrade");
      if (bUp) {
        bUp.onclick = (ev) => {
          ev.stopPropagation();
          const res = investPoint(lord, activeHeroId, slot);
          if (!res.ok) {
            br.showToast(`⚠️ ${res.reason}`, "", true);
            return;
          }
          lord.updatedAt = Date.now();
          br.persistLordsLocal();
          br.recalcBondsAndStats();
          br.playSfx("meat");
          br.updateHud();
          br.updateTitleScreenUI();
          syncTitleBadge();
          if (window.TD_META) window.TD_META.onProgressChanged(true);
          const nDef = treeDef.nodes[slot];
          br.showToast(`${nDef.icon} ${hero.name}【${nDef.name}】升至 Lv.${res.newLv}！`, "cardDrop", true);
          refreshSelf();
        };
      }
    };

    container.querySelectorAll("[data-st-hero]").forEach(btn => {
      btn.onclick = () => {
        activeHeroId = btn.dataset.stHero;
        openBubbleNodeId = null;
        br.playSfx("coin");
        refreshSelf();
      };
    });

    container.querySelectorAll("[data-st-slot]").forEach(btn => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const sl = btn.dataset.stSlot;
        br.playSfx("coin");
        if (openBubbleNodeId === sl && bubbleEl && !bubbleEl.classList.contains("hidden")) {
          openBubbleNodeId = null;
          bubbleEl.classList.add("hidden");
          btn.classList.remove("stSel");
        } else {
          showBubbleFor(sl);
        }
      };
    });

    if (treeCanvas && bubbleEl) {
      treeCanvas.onclick = (ev) => {
        if (!bubbleEl.classList.contains("hidden") && !bubbleEl.contains(ev.target)) {
          openBubbleNodeId = null;
          bubbleEl.classList.add("hidden");
          container.querySelectorAll("[data-st-slot]").forEach(el => el.classList.remove("stSel"));
        }
      };
      bubbleEl.onclick = (ev) => ev.stopPropagation();
    }

    const bReset = container.querySelector("#btnStResetHero");
    if (bReset) {
      bReset.onclick = () => {
        if (getHeroTotalPoints(lord, activeHeroId) <= 0) return;
        if (!confirm(`確定要免費洗點【${hero.name}】嗎？全部天賦點數將全額歸還，可自由改選另一條路線！`)) return;
        const root = getHeroTreesRoot(lord);
        root[activeHeroId] = {};
        lord.updatedAt = Date.now();
        openBubbleNodeId = null;
        br.persistLordsLocal();
        br.recalcBondsAndStats();
        br.playSfx("coin");
        br.updateHud();
        br.updateTitleScreenUI();
        syncTitleBadge();
        br.showToast(`🔄 【${hero.name}】已免費洗點！可重新挑選左／右路線！`, "cardDrop", true);
        refreshSelf();
      };
    }

    if (openBubbleNodeId && treeDef.nodes[openBubbleNodeId]) {
      setTimeout(() => showBubbleFor(openBubbleNodeId), 0);
    }
  }

  function renderIntoBarracks(container, tabsHtml, onRefresh) {
    openModal(activeHeroId, false);
  }

  return {
    HERO_TREE_DEFS,
    SLOT_META,
    SP_MILESTONES,
    getLv,
    getChosenBranch,
    getEarnedSpForHero,
    getNextSpMilestoneLv,
    getHeroTotalPoints,
    getHeroAvailSp,
    getTotalAvailSp,
    getHeroMaxPoints,
    getTotalPoints,
    isBranchBlocked,
    isSlotUnlocked,
    investPoint,
    migrateOldTechs,
    computeHeroBonuses,
    computeBonuses,
    syncTitleBadge,
    openModal,
    openHeroTree,
    renderIntoBarracks
  };
})();
