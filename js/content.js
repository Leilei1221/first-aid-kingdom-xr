/* 畫面上的所有文字。
 * src 有寫編號的，是急救王國第三章已審核（2026-10-07）的原句，不可自行改寫。
 * src:'操作' 是試驗版的操作說明，沒有醫療內容。 */
export const TEXT={
  place:{title:'選一塊空地',body:'指著地板，按扳機，把傷者放在那裡。\n地上大約需要 2 公尺 × 1 公尺的空位。',src:'操作'},
  find:{title:'找到 AED',body:'有人倒下了！AED 就掛在這個房間裡。\n轉身找一找，也可以聽聲音找。',src:'操作'},
  open:{title:'打開箱子',body:'指著箱門，按扳機打開。',src:'操作'},
  take:{title:'拿出 AED',body:'指著 AED，按住扳機拿起來，\n帶到傷者身邊再放開。',src:'操作'},
  far:{title:'離傷者太遠了',body:'再拿起 AED，放到傷者身邊。',src:'操作'},
  power:{title:'打開 AED',body:'按下電源，打開 AED',src:'aed.js 步驟 on'},
  shirt:{title:'移開衣物',body:'若胸口有衣物，先移開胸口衣物使皮膚裸露。',tip:'指著衣服，按扳機。',src:'K3-2'},
  pads:{title:'AED：「請依圖示貼上貼片」',body:'依貼片上的圖示，把貼片貼在傷者胸口',tip:'按住扳機拿起貼片，靠近胸口再放開。',src:'aed.js 步驟 pads'},
  one:{title:'貼好一片了！',body:'還有一片。看清楚貼片上的圖示。',src:'操作'},
  wrong:{title:'位置和圖示不一樣',body:'貼片位置為前外側或前後位置，實際以貼片上的圖示與語音為準。',tip:'貼片回到 AED 旁邊了，再試一次。',src:'K3-3'},
  miss:{title:'沒有貼到胸口',body:'拿著貼片靠近傷者胸口，再放開扳機。',src:'操作'},
  done:{title:'AED：「正在分析心律，請勿碰觸傷者」',body:'兩片都貼好了！試驗版到這裡結束。',src:'aed.js 步驟 analyze'}
};
export const VOICE={pads:'請依圖示貼上貼片',analyze:'正在分析心律，請勿碰觸傷者'};
