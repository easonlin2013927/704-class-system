# 使用個人 Gmail 寄出系統通知（v0.55.1）

管理員入口：https://easonlin2013927.github.io/704-class-system/admin/

## 寄件名稱與個人設定

系統使用已授權 Gmail 帳號，透過 `smtp.gmail.com:465` TLS 寄送。API、驗證碼、通知與主機外部監測都在每封系統郵件的 From 標頭填入「704班級系統」及實際 Gmail 地址；不呼叫 Google 個人資料設定，不修改 Gmail 的「Send mail as」預設名稱。

因此使用者平常在 Gmail 手動寄信時，仍沿用自己的名稱與既有設定。收件者儲存的聯絡人名稱及郵件軟體可能影響最後顯示，無法保證每一個客戶端都使用標頭中的名稱。實際 Gmail 地址仍可由收件者查看，不是隱藏地址或建立另一個信箱。

## 頭像

Gmail 頭像與 Google 帳號共用，無法透過每封 SMTP 郵件可靠地指定另一個 Gmail 寄件者頭像。為避免影響個人使用，不修改帳號頭像。系統 HTML 信件內保留 704 標誌、黑白版面及系統名稱；內文標誌不等於收件匣的寄件者頭像。

官方：[Gmail 頭像與 Google 帳號共用](https://support.google.com/mail/answer/35529)、[Gmail 寄件名稱設定](https://support.google.com/mail/answer/8158)。

## 憑證與額度

API 使用 `MAIL_PROVIDER=gmail`、`MAIL_GMAIL_USER`、`MAIL_GMAIL_APP_PASSWORD`；外部監測使用 `MONITOR_MAIL_PROVIDER=gmail`、`MONITOR_GMAIL_USER`、`MONITOR_GMAIL_PASSWORD`。應用程式密碼只保留在受保護的伺服器環境檔與 Cloudflare Secret，不放入前端、Git 或聊天。

系統採用既有每二十四小時最多 400 封的內部限制，外部監測維持每日二十封事件通知與五封測試限制。這些不是 Google 的獨立額度，個人寄信、系統寄信與其他程式共用同一 Gmail 帳號的供應商額度；Google 也可能因異常寄送、退信等原因提早限制。不能保證大量系統寄信完全不影響同帳號個人寄信。

切換保留通知開關、資料與 HTML 樣式，不自動重送先前停止的失敗任務，也不建立整批測試。SMTP 登入驗證只證明帳密可用，不等於信件已被接受、投遞或閱讀。

官方：[Gmail 寄送限制](https://support.google.com/mail/answer/22839)、[應用程式密碼](https://support.google.com/accounts/answer/185833)。
