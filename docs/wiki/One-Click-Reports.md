# 一鍵問題回報

自 v0.50.0 起，系統故障卡片提供「回報問題」。按一次後，Worker 直接透過 GitHub API 建立本專案 Issue，顯示「已回報」及 Issue 連結。使用者不需要 GitHub 帳號，也不需填寫表單。Issue 的作者是維護人員設定權杖所屬的帳號。

固定入口：https://easonlin2013927.github.io/704-class-system/

## 自動附上的資訊

- 錯誤代碼與對應狀態名稱。
- UTC 發生時間、前端版本、入口類別。
- 取得 Worker 回應時的參考編號。
- 隨機回報 ID，用於重試去重。

**不會附上**姓名、帳號、信箱、密碼、驗證碼、登入權杖、表單內容、聊天／公告內容、截圖、完整網址、網址參數、原始例外堆疊、IP 或裝置指紋。按鈕下方會告知使用者這些診斷資訊將公開到 GitHub。接收端只接受上述白名單欄位，不能讓訪客指定 Issue 標題、內文、儲存庫、標籤或指派人員。

## 去重與失敗情況

同一張卡片的重試沿用同一個回報 ID。按鈕送出期間不能重複點擊；成功後再次按下也不會新增 Issue。後端使用 SQLite Durable Object 序列化處理，重啟或跨連線重送也會查詢已保存的結果。

若 GitHub 已建立 Issue 但連線中斷，系統會以回報 ID 查詢 GitHub 上的既有 Issue，不會直接再建立一筆。仍無法確認時顯示 `SYS-RPT-008`，不會宣稱成功；請稍後按「重試回報」確認。同一筆未確認的回報最多每 10 秒查詢一次。查詢僅檢查近期前 100 筆 Issue，無法確認時應由維護人員比對時間及回報 ID 處理。

回報紀錄由每日清理排程移除 7 天前資料，通常保留約 7–8 天；超過 7 天的發生時間不接受提交。重新開啟頁面產生的新卡片視為新回報。瀏覽器不將回報內容寫入本地資料庫。

裝置完全離線、回報 Worker／Cloudflare 不可用或 GitHub 中斷時，無法立即建立 Issue。畫面會保留可辨識的回報錯誤代碼，恢復連線後可再試；系統不會將「尚未確認」說成「已建立」。

## 濫用與配額保護

回報端點為 `/public/error-reports`，由 Worker 自行處理，不依賴樹莓派、Docker 或 PostgreSQL，因此原系統主機停止仍可回報。Worker 本身或整個 Cloudflare 平台失效時則不保證可用。

只接受正式網站與 Worker 自身頁面的來源、POST JSON，以及最多 2 KiB 的內容。每個來源 IP 在 10 分鐘內最多啟動 10 筆新回報，全站每天（UTC）最多啟動 50 筆；已成功的重複回報直接取回既有結果。匿名來源仍可能被偽造，因此另以全站限額控制 GitHub 寫入量。名額不足回傳 `SYS-RPT-003`。

IP 不會寫入 Issue。Worker 使用每日與伺服器 Secret 綁定的 HMAC 雜湊作為限流鍵，儲存在 Cloudflare 端；不保存原始 IP，也不回傳給使用者。回報資料與業務資料分開，公告與使用者資料仍存放在原伺服器。

## 維護人員初次設定

1. 在 GitHub 建立 fine-grained personal access token，只授權 `easonlin2013927/704-class-system`，Repository permissions 的 **Issues** 設成 **Read and write**，其餘維持預設。
2. 在專案目錄執行下列指令，依提示輸入權杖，不要將權杖加到指令參數或聊天中：

```powershell
npx.cmd wrangler secret put GITHUB_REPORT_TOKEN --config deploy/worker/wrangler.jsonc
```

3. 使用完整儲存庫執行 Wrangler 部署；設定檔會建立 SQLite Durable Object `ErrorReportStore` 作為去重與限流儲存。
4. 驗證一次自動建立及重複提交，確認只產生一筆 Issue。測試 Issue 應標示測試並於驗證後關閉。

權杖僅保存在 Worker Secret，不得放入前端、Git、Wiki 或 Issue。權杖到期時以相同 Secret 名稱更新；權限失效會顯示 `SYS-RPT-002`，缺少 Secret 或儲存綁定則顯示 `SYS-RPT-001`。

相關文件：[完整錯誤代碼](System-Error-Codes) · [GitHub 建立 Issue API](https://docs.github.com/en/rest/issues/issues#create-an-issue) · [Cloudflare Durable Objects](https://developers.cloudflare.com/durable-objects/)

## v0.50.1 相容性修正

獨立 Worker 錯誤頁與備援頁改使用打包前產生的回報腳本，避免 Worker 打包器加入的外部函式使按鈕失效。既有權杖、去重紀錄與限額保留，不需重新設定。

v0.50.2 將 GitHub 連線固定為不自動跟隨重新導向的 `manual` 模式，支援專案目前的 Worker 相容性日期。參考 [Cloudflare 重新導向模式相容性](https://developers.cloudflare.com/changelog/post/2026-11-28-fetch-redirect-error/)。
