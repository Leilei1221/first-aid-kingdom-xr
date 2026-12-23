# 急救王國 透視解謎（試驗版）

用 Meta Quest 3 的瀏覽器玩的透視（WebXR）小關卡：在真實的房間裡找到 AED → 打開箱子 → 拿到傷者身邊 → 開機 → 移開衣物 → 貼兩片貼片。
和原本的急救王國完全分開：不同資料夾、不登入、不連資料庫、不存任何資料。

## 在電腦上看
```
python3 -m http.server 8790 --bind 127.0.0.1
```
打開 http://127.0.0.1:8790 ，按「用滑鼠預覽」。

## 在眼鏡上玩
用 Quest 3 的瀏覽器打開 https://leilei1221.github.io/first-aid-kingdom-xr/ （透視功能只能在 https 網址使用），按「戴眼鏡開始」。
- 扳機：選擇、按住拿東西、放開放下
- 側邊握把鍵：AED 箱的位置不好時，指著箱子按住可以搬動
- 徒手捏合理論上也能操作，還沒有在真機測過
- 眼鏡做過「房間設定」時，AED 箱會掛在真的牆上；沒做過就出現在玩家背後約 1.7 公尺

## 檔案
- `js/content.js`：所有文字。醫療句子逐字取自急救王國第三章已審核內容（檔內有標編號），不可自行改寫
- `js/models.js`：立體模型（全部用程式畫）；貼片正確位置在 `targets`，依第三章 AED 圖示
- `js/main.js`：流程與操作
- `js/casualty.js`：傷者（照第三章倒地的漁夫 ch3_fisher_down 做的立體版，手繪色塊＋墨線）
- `js/scenery.js`：港口場景（窗景、小物、路人、海浪聲），只是佈景，開始畫面可關掉
- `js/plaza.js`：藍堡港口市集廣場（預設場景；全虛擬，用 immersive-vr）。攤位、公告板、花盆、船是從第三章原畫剪下的立牌（`tools/plaza_art.py`），房子、石板地、天空用程式畫成手繪風（圖由 `tools/paint.js` 畫好，用 `tools/paint.py` 存成 `assets/pz_*.webp`；改了要重跑）
- `js/bake.js`：合併不會動的零件，減輕眼鏡負擔
- `assets/`：港口圖取自急救王國第三章；三位路人是老師 2026-12-23 生的擔心版（`tools/import_people.py` 轉檔，原圖不進 repo）
- `vendor/`：Three.js 0.188.0（MIT）
- `tools/xr_test.py`：模擬 Quest 3 的自動測試（`tools/vendor/iwer.min.js` 只給測試用，MIT）

## 還沒做
按壓、判斷與求救、電擊步驟、記錄成績。貼片「容許誤差」目前是 7.5 公分，屬遊戲參數，不是醫學數字。
