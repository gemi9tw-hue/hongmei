# 小紅莓水果統計

專為水果攤商與現場人員（3 人共用）設計的行動優先庫存與進出貨統計 App。  
目前已內建 **🍏 棗子（8 種規格：`2.0`、`2.5`、`3.0`、`3.5`、`4.0`、`4.5`、`大花`、`小花`）**，並支援在「⚙️ 設定」中隨時擴充其他水果品項、修改 8 位配合果農名稱及 A/B/C 人員暱稱。

## 主要功能
- **無需綁定 Google 帳號**：手機打開選擇 `A`、`B`、`C` 即可登入，並可隨時自訂暱稱。
- **今日看板**：即時掌握今日總進貨、總銷售件數、還剩可賣件數與營業額。
- **昨日剩貨一鍵轉「賰貨」**：隔日開市一鍵將未售完品項轉為今日賰貨，與新貨分開計價與扣減。
- **整頁式進貨調價**：一次展開所有規格填寫進貨件數、新貨價與賰貨價，並可選擇 8 位配合果農來源及沿用昨日價格。
- **快速出貨與現場議價**：選規格、貨況（新貨/賰貨）、購買客人、件數與成交價（支援快速折價），送出立即扣減庫存。
- **客人對帳總覽**：自動彙總每位客人今日叫了哪些品項與應收總金額。
- **明細撤銷防誤觸與 Excel 匯出**：撤銷紀錄前會跳出確認視窗，並支援一鍵匯出 CSV 報表。

---

## 本機開發與試用

未連線 Firebase 前，系統會自動以「本機試用模式」運作（資料存於瀏覽器 `localStorage`）：

```bash
npm install
npm run dev
```

---

## 發布到 GitHub Pages（免費託管）

本專案已內建 `.github/workflows/deploy.yml`：
1. 在 GitHub 建立一個新的 Repository（例如 `cranberry-fruit-tracker`），將本專案程式碼 `git push` 到 `main` 分支。
2. 到 GitHub Repository 的 **Settings ➜ Pages ➜ Build and deployment**，將 **Source** 改為 **GitHub Actions**。
3. 推送後等待約 1 分鐘即可取得專屬網址，老闆與員工用手機打開網址並「加入主畫面」即可像 App 一樣使用。

---

## 開通 Google Firebase 雲端即時同步（3 支手機同步）

只需要您用一個 Google 帳號在 Firebase 後台開通一次即可（免費方案額度極高），**員工手機完全不需登入 Google**：

1. 前往 [Firebase Console](https://console.firebase.google.com/) 建立新專案（免費）。
2. 左側選單進入 **Build ➜ Authentication ➜ Sign-in method**，啟用 **匿名（Anonymous）** 登入。
3. 左側選單進入 **Build ➜ Firestore Database** 建立資料庫（地區建議選 `asia-east1` 台灣）。
4. 在 Firestore 的 **Rules（規則）** 分頁，將本專案的 [`firestore.rules`](./firestore.rules) 內容貼上並發布。
5. 回到專案總覽新增一個 **網頁應用程式（Web App）**，複製畫面上的 `firebaseConfig` 物件。
6. 打開本 App 右上角 **「⚙️ 設定 ➜ 雲端同步」**，貼上 `firebaseConfig` 並儲存即可立即連線！（若想讓 3 支手機打開就自動連線免貼設定，也可將 `firebaseConfig` 直接填入 `src/services/dataService.js` 的 `HARDCODED_FIREBASE_CONFIG`。）
