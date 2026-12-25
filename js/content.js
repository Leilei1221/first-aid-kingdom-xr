/* 畫面上的所有文字。
 * src 有寫編號的，是急救王國第三章已審核（2026-10-07）的原句，不可自行改寫。
 * src:'操作' 是試驗版的操作說明，沒有醫療內容。 */
export const TEXT={
  place:{title:'選一塊空地',body:'指著地板，按扳機或捏合手指，\n把傷者放在那裡。\n地上大約需要 2 公尺 × 1 公尺的空位。',src:'操作'},
  cal:{title:'找假人',body:'假人平躺、臉朝上，站在旁邊看著它，\n從頭到腳慢慢看一遍。\n比地板高的格子會變綠色。',tip:'抓不到也沒關係：看著假人的胸口，停住 2 秒。',src:'操作'},
  calhold:{title:'停住不要動',body:'輪廓的胸口對著假人的胸口，\n先停住 2 秒，等一下還可以再調整。',src:'操作'},
  calfound:{title:'找到假人了',body:'繼續看著它，不要走動。',src:'操作'},
  fit:{title:'對準了嗎？',body:'捏住胸口拖動：移動位置\n捏住頭或腳拖動：轉方向',tip:'頭的方向相反，就碰「頭腳對調」。\n都對準了，碰「對準了」。',src:'操作'},
  tutTouch:{title:'先練習 1／3：碰',body:'伸手碰一下前面的橘色球。',tip:'已經會玩，就指著下面的「跳過練習」捏手指或按扳機。',src:'操作'},
  tutGrab:{title:'先練習 2／3：抓',body:'捏住橘色球拿起來，再放開。',tip:'用手把：靠近後按住扳機，再放開。',src:'操作'},
  tutPush:{title:'先練習 3／3：按',body:'用食指把綠色按鈕往下按到底。',tip:'中途想離開：左手掌心轉向自己，用右手碰「離開」。拿手把時，按住左手的 X 鍵 2 秒。',src:'操作'},
  safe:{title:'環境安全嗎？',body:'到場先看周圍有沒有危險（如推車、人群擁擠、水邊濕滑），確保自己與傷者安全再靠近。',tip:'把頭轉向左邊看，再轉向右邊看。',src:'K1-1'},
  tap:{title:'確認反應',body:'靠近後拍肩、大聲呼喚，確認傷者有沒有反應。',tip:'拍一下傷者左右兩側的肩膀。',src:'K1-1'},
  noresp:{title:'傷者沒有反應',body:'接著看有沒有呼吸。',src:'操作'},
  breath:{title:'看呼吸',body:'同時看胸腹有沒有起伏，5～10 秒。',tip:'一直看著傷者的胸口。滿 5 秒就可以抬頭。',src:'K1-2；秒數：老師 2026-12-25 指定 5～10 秒'},
  nobreath:{title:'胸腹沒有起伏',body:'沒有反應且沒有正常呼吸，要馬上求救並開始急救，不要等。',src:'K1-1'},
  call:{title:'向路人求救',body:'抬頭看著圍觀的路人。',src:'操作'},
  find:{title:'去拿 AED',body:'AED 就在你後面！\n跟著黃色箭頭轉身，也可以聽聲音找。',src:'操作'},
  open:{title:'打開箱子',body:'走近，伸手碰一下箱門。',tip:'搆不到就指著箱門，捏合手指或按扳機。',src:'操作'},
  take:{title:'拿出 AED',body:'伸手握住 AED，拿起來。',tip:'用手把：靠近後按住扳機或側邊鍵。',src:'操作'},
  carry:{title:'帶到傷者身邊',body:'走到傷者旁邊，張開手放下 AED。',tip:'走慢一點，注意腳下。',src:'操作'},
  far:{title:'離傷者太遠了',body:'再拿起 AED，放到傷者身邊。',src:'操作'},
  power:{title:'打開 AED',body:'按下電源，打開 AED',tip:'用食指把綠色按鈕按到底。',src:'aed.js 步驟 on'},
  look:{title:'AED：「從灰色塑膠盒內撕下白色電擊片」',body:'捏住灰色盒子裡的白色貼片，拿起來。',tip:'用手把：靠近後按住扳機。',src:'影片 IMG_5791、操作'},
  shirt:{title:'AED：「解開病患胸部的衣物」',body:'若胸口有衣物，先移開胸口衣物使皮膚裸露。',tip:'抓住衣服，往旁邊拉開。',src:'K3-2'},
  pull:{title:'再拉開一點',body:'抓住衣服，往旁邊拉，不要太早放開。',src:'操作'},
  pads:{title:'AED：「請依圖示將電擊片連接至皮膚表面」',body:'依貼片上的圖示，把貼片貼在傷者胸口',tip:'捏起貼片，貼到胸口停一下就會黏上。',src:'aed.js 步驟 pads'},
  one:{title:'貼好一片了！',body:'還有一片。看清楚貼片上的圖示。',src:'操作'},
  wrong:{title:'位置和圖示不一樣',body:'貼片位置為前外側或前後位置，實際以貼片上的圖示與語音為準。',tip:'貼片回到 AED 旁邊了，再試一次。',src:'K3-3'},
  miss:{title:'沒有貼到胸口',body:'捏著貼片靠近傷者胸口，停一下再放開。',src:'操作'},
  analyze:{title:'AED：「遠離病患，分析心臟節律」',body:'分析心律時，大家都不要碰傷者',tip:'雙手往兩側張開，再左看、右看。',src:'aed.js 步驟 analyze、K3-2'},
  touched:{title:'碰到傷者了，重來一次',body:'分析時碰觸會干擾判讀。',tip:'手離開傷者，往兩側張開，再左看、右看。',src:'Q3-6'},
  shock:{title:'AED：「建議電擊，遠離病患」',body:'大聲說「大家離開」，確認沒人碰到傷者',tip:'雙手往兩側張開，再左看、右看。',src:'aed.js 步驟 shock'},
  touched2:{title:'碰到傷者了，重來一次',body:'大聲說「大家離開」，確認沒人碰到傷者',tip:'手離開傷者，往兩側張開，再左看、右看。',src:'aed.js 步驟 shock'},
  early:{title:'還不能按電擊鈕',body:'需要電擊時，大聲說「大家離開」，確認沒人碰到傷者再電擊。',src:'aed.js 步驟 shock'},
  press:{title:'AED：「立即按下閃爍的橙色按鈕」',body:'大聲喊出：「第一次電擊！」',tip:'電擊鈕是 AED 上橘色的那一顆，按到底。',src:'老師 2026-12-23 指定'},
  done:{title:'AED：「可以碰觸病患，開始進行 CPR」',body:'電擊後立刻續做 CPR 約 2 分鐘，直到救護人員接手或傷者開始動。',src:'aed.js 步驟 after'}
};
/* 語音：assets/voice/*.mp3（老師本人聲音的 AI 合成，2026-12-23 老師同意）。who：說話的路人；沒有 who 的是 AED */
export const VOICE={
  call:{text:'我來打 119！',who:1},press:{text:'我來壓胸！',who:2},aed:{text:'你後面有 AED，趕快去拿！',who:0},
  /* AED 的句子照學校訓練機的影片（IMG_5791）聽打，老師 2026-12-24 同意；不可自行增減 */
  clothes:{text:'解開病患胸部的衣物'},peel:{text:'從灰色塑膠盒內撕下白色電擊片'},place:{text:'請依圖示將電擊片連接至皮膚表面'},icons:{text:'仔細查看白色自黏電擊片上的圖片'},
  clear:{text:'遠離病患'},analyzing:{text:'分析心臟節律'},advise:{text:'建議電擊'},button:{text:'遠離病患，立即按下閃爍的橙色按鈕'},
  delivered:{text:'電擊已實施'},confirm:{text:'請確認已撥打電話通知緊急醫療救護服務'},cpr:{text:'可以碰觸病患，開始進行 CPR'}
};
/* 每個步驟 AED 要說的話：一直重複，做到了才換下一段（done 只說一遍） */
export const LOOP={shirt:['clothes'],look:['peel'],pads:['place','icons'],analyze:['clear','analyzing'],shock:['advise','button'],done:['delivered','confirm','cpr']};
/* 考試模式：不告訴學生下一步，只說明狀況。沒列在這裡的，AED 的話和「：」開頭照樣顯示標題，內文與小提示拿掉 */
export const EXAM={
  safe:{title:'考試開始',body:'有人倒在地上。\n請依照你學過的步驟急救。'},tap:{title:'請繼續',body:''},breath:{title:'請繼續',body:'覺得看夠了，就抬頭做下一步。'},call:{title:'請繼續',body:''},
  find:{title:'請繼續',body:''},open:{title:'請繼續',body:''},take:{title:'請繼續',body:''},carry:{title:'請繼續',body:''},far:{title:'離傷者太遠了',body:''},power:{title:'AED 已放好',body:'請繼續。'},
  one:{title:'貼好一片了',body:'請繼續。'},wrong:{title:'位置和圖示不一樣',body:'貼片回到 AED 旁邊了。'}
};
