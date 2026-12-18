# Brevo 寄件設定（v0.55.0）

管理員入口：https://easonlin2013927.github.io/704-class-system/admin/

## 註冊與啟用

1. 到 https://www.brevo.com/ 選 Sign up free，依實際情況註冊並完成帳號驗證。寄件服務仍可能要求帳號審核或啟用 Transactional 功能。
2. 到 Settings → Senders, Domains, IPs → Senders 新增寄件者，名稱填「704班級系統」，信箱填自己擁有或管理的專用地址，完成寄到該信箱的驗證。
3. 本專案已確認 `704-class-sys-notify@agentmail.to` 會被 Brevo 以 DMARC 政策要求驗證網域，不能使用此地址：信箱持有人沒有 agentmail.to 的 DNS 管理權。若要用 Brevo，需使用自己能管理 DNS、且 Brevo 接受的寄件網域。不要把他人的網域填成自己的網域。使用者目前選擇改回 Gmail，見 [Gmail 系統寄件](Gmail-System-Sender)。
4. 到 Settings → SMTP & API → SMTP，複製 Login，建立專用 SMTP key。Login 可能是帳號信箱或 `ID@smtp-brevo.com`，必須依後台顯示，不自行猜測。
5. SMTP key 與 API key 不同；不要填 Brevo 登入密碼。SMTP Login 是技術驗證識別，不能作為 From 寄件地址。

官方：[SMTP 設定](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP)、[建立 SMTP key](https://help.brevo.com/hc/en-us/articles/7959631848850-Create-and-manage-your-SMTP-keys)、[未驗證網域的地址改寫](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders)。

## 在 Windows 安全設定

在 PowerShell 執行：

~~~powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "C:\Users\eason\OneDrive\Desktop\程式專案\704-class-system\deploy\backup\Set-704BrevoSmtp.ps1"
~~~

依序輸入已驗證的寄件地址、SMTP Login、SMTP key。金鑰輸入不顯示，不要貼到聊天、GitHub Issue 或程式碼。工具只建立 TLS 連線驗證 SMTP 帳密，不寄出郵件；成功顯示 `BREVO_SMTP_READY`。

工具使用本專案已安裝的 Node.js／nodemailer，Windows PowerShell 5.1 可直接解析。資料透過 Windows DPAPI 加密儲存在 `%LOCALAPPDATA%/704-operations/brevo-sender.xml`，不放在 OneDrive 或 Git。此步尚未切換正式服務，也不代表寄件地址已通過驗證或帳號已啟用寄送。

## 正式環境設定

API 和外部監測先更新至 v0.55.0，再由維護人員使用受保護的環境檔／Cloudflare Secret 設定：

| API 變數 | 外部監測 Worker 變數 | 用途 |
| --- | --- | --- |
| `MAIL_PROVIDER=brevo` | `MONITOR_MAIL_PROVIDER=brevo` | 明確選擇 Brevo，不回退到 Gmail 或 AgentMail |
| `BREVO_SENDER_ADDRESS` | `MONITOR_BREVO_SENDER_ADDRESS` | 已驗證的 From 寄件地址 |
| `BREVO_SMTP_LOGIN` | `MONITOR_BREVO_SMTP_LOGIN` | Brevo SMTP 頁面的 Login |
| `BREVO_SMTP_KEY` | `MONITOR_BREVO_SMTP_KEY` | SMTP key，僅保留於伺服器或 Secret |

主機固定 `smtp-relay.brevo.com:465`，連線即使用 TLS。API 預設滾動二十四小時最多寄 270 封，可用 `MAIL_DAILY_LIMIT` 設為 1 至 300；預留額度給故障通知。Brevo 免費方案目前標示每天 300 封，系統與供應商不是共同計數器，其他手動寄信及程式仍會使用供應商額度。外部監測保留原本每日二十封事件與五封測試限制。

切換要保留原資料、附件、通知開關與 HTML 樣式；測試容器禁止寄送並清除各服務的金鑰。沒有 Brevo 憑證或帳號尚未啟用時，先保留現有寄件設定，不宣稱切換完成。切換不會自動重寄先前失敗或已成功的通知。

官方：[免費方案與 API／SMTP 額度](https://www.brevo.com/products/transactional-email/)。寄送故障查閱：[寄信診斷](Mail-Delivery-Diagnostics)。
