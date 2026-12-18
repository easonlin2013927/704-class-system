# AgentMail 寄件設定（v0.54.0）

管理員入口：https://easonlin2013927.github.io/704-class-system/admin/

系統可使用 AgentMail SMTP，寄件地址與 Inbox ID 都是 `704-class-sys-notify@agentmail.to`。使用 `smtp.agentmail.to:465`，連線即啟用 TLS；API Key 是 SMTP 密碼。官方說明：https://docs.agentmail.to/imap-smtp 。不需自備網域。

## 安全輸入金鑰

先在 AgentMail 建立 API Key，不要貼進聊天、GitHub Issue、前端程式或 OneDrive 檔案。在專案目錄的 Windows PowerShell 執行：

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File ".\deploy\backup\Set-704AgentMailKey.ps1"
~~~

不需要連接樹莓派。金鑰輸入不顯示，透過 HTTPS 只讀取指定信箱以確認權限，不寄送測試信。成功顯示 AGENTMAIL_KEY_READY，並用 Windows DPAPI 加密儲存在 LOCALAPPDATA/704-operations/agentmail-sender.xml；只供相同 Windows 使用者讀取。此步不會變更正式寄件服務。腳本使用 UTF-8 BOM，支援 Windows PowerShell 5.1。

## 主機與外部監測設定

API 必須更新至 v0.54.0，再由維護人員將金鑰安全寫入原本受保護的環境檔，重新建立 API 容器。不要直接把 API Key 填入 Gmail 欄位。

| API 環境變數 | 值 |
| --- | --- |
| MAIL_PROVIDER | agentmail |
| AGENTMAIL_INBOX_ID | 704-class-sys-notify@agentmail.to |
| AGENTMAIL_API_KEY | 由安全輸入取得的金鑰 |
| MAIL_DAILY_LIMIT | 預設 75，可設 1 至 100 |

外部監測 Worker 更新後，將 MONITOR_MAIL_PROVIDER 設為 agentmail，MONITOR_AGENTMAIL_INBOX_ID 設為完整信箱地址，MONITOR_AGENTMAIL_API_KEY 透過 Cloudflare Secret 設定。MONITOR_EMAIL_TO 保留管理員已設定的故障收件地址。金鑰只保留在伺服器或 Secret，不放到 Pages 或回傳給瀏覽器。

選擇 agentmail 後，缺少或無效的設定不會退回 Gmail。舊版仍可使用原 Gmail 設定，便於分階段部署；尚未完成主機部署與憑證設定時，不能宣稱已切換。全站通知開關不會因換寄件服務自動開啟。

## 額度與郵件狀態

API 預設最近二十四小時最多接受寄送 75 封，為外部監測等預留額度。外部監測維持每 UTC 日事件二十封、測試信五封的既有限制；這不是跨服務共同額度鎖，跨日、重試或其他程式使用同一帳號時，供應商額度仍可能先達限。AgentMail 免費額度請以當下後台為準，文件：https://docs.agentmail.to/faq 。

驗證碼、帳號安全信與一般通知都使用選定寄件服務。全站通知關閉時，帳號安全驗證仍可寄送；其他通知尊重全站開關及個人偏好。SMTP 接受不等於已進入收件匣；診斷保留安全錯誤碼，不公開金鑰。

測試容器強制 MAIL_DELIVERY_DISABLED=true 並移除 AgentMail 金鑰，不會寄出正式信件。切換前保留資料庫與附件備份，檢查 SMTP 認證及服務狀態；未經使用者指示不建立群寄測試。
