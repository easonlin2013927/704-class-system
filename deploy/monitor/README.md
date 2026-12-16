# 獨立監測與檢修排程

正式服務：https://704-operations-monitor.easonlin2013927.workers.dev

此 Worker 不依賴樹莓派、Docker 或主機磁碟。每分鐘檢查 Pages 首頁及 API health；連續三次失敗通知管理員，連續兩次成功且故障信已被 SMTP 接受後通知恢復。預定檢修只暫停 API 故障通知，網站仍監測。備份開始最多暫停 API 通知十分鐘。備份失敗及距離最後成功超過 36 小時各有通知；成功須同時完成資料庫還原及加密檔案還原驗證。

通知佇列與排程存於 SQLite Durable Object。每封最多自動嘗試三次，每個 UTC 日期最多接受二十封事件信；測試信另外限制每天五封、間隔一分鐘。SMTP 接受不等於進入收件匣。管理員可重試失敗通知。此服務本身、Cloudflare 或 Gmail 同時故障時，仍可能收不到信，並非高可用保證。

部署順序：先部署本服務，再部署主 API Worker 的 OPERATIONS_SERVICE binding，最後發布 Pages。命令：

~~~powershell
npx.cmd wrangler deploy --config deploy/monitor/wrangler.jsonc
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy/backup/Setup-704OperationsSecrets.ps1 -Recipient '管理員收件信箱'
npx.cmd wrangler deploy --config deploy/worker/wrangler.jsonc
powershell.exe -NoProfile -ExecutionPolicy Bypass -File deploy/backup/Setup-704MonitorMail.ps1 -Sender '寄件帳號@gmail.com'
~~~

最後一步在安全輸入提示中填入 Gmail 應用程式密碼，不是一般登入密碼；不要貼進聊天、Issue 或 commit。此程式也可使用 -UseExistingPiSender -PiHost '100.x.x.x' -PiUser '使用者'，經專用 SSH 金鑰讀取現有 api704 的 MAIL_GMAIL_USER、MAIL_GMAIL_APP_PASSWORD，不會輸出秘密。首次連線須先人工核對 SSH 主機指紋。Setup-704OperationsSecrets 將橋接及心跳憑證以目前 Windows 使用者 DPAPI 保存在 LOCALAPPDATA/704-operations，並只上傳到對應 Worker Secret，不放進 OneDrive。

管理員於「設定 → 網站設定 → 外部監測、備份與檢修排程」操作。只有後端確認的 admin 可存取，授權其他角色網站設定權限也無法存取本功能。v0.53.0 後台按鈕改為「寄送檢修通知」，使用 API 寄件設定向使用者發送；本監測服務的管理員測試信仍可由管理腳本呼叫，兩者設定分開。沒有 Gmail 憑證時，監測照常記錄，但不能寄信。

預定檢修採台北時間輸入，保存 UTC；期間一分鐘至七天，最早開始時間不得超過未來 180 天。登入頁會預告時間與公開原因，期間不載入學生、教師、小老師的驗證和登入表單，Worker 也會拒絕其登入和還原登入。管理員可登入。排程結束自動解除排程限制，但不關閉手動檢修。既有已登入工作台維持原有政策，這不是強制停止所有請求的維護鎖。

公開 /schedule 只回傳公開原因及排程，不含信箱或備份憑證。私有 /admin/* 需橋接憑證；/backup/heartbeat 使用另一把僅能回報備份的憑證。主機或 API 本身故障時仍可用已授權的部署憑證更新排程，無法登入後台時不要公開私有 token。

Cron 部署變更可能需約十五分鐘傳播。監測不代替 Cloudflare 的自訂錯誤頁；網站自有錯誤畫面仍取決於 Pages 或已快取的 PWA 能正常載入。
