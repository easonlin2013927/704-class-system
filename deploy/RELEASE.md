# v0.55.1 恢復 Gmail 系統寄件

系統 API 與外部故障監測改回已授權 Gmail，系統郵件的 From 名稱為「704班級系統」，保留原本 HTML 樣式與 704 標誌。不修改 Gmail 個人寄件預設名稱、Google 帳號名稱或頭像；個人手動寄信仍使用原設定。

Gmail 寄件者頭像與 Google 帳號共用，SMTP 不能可靠地為同一地址逐封設定不同頭像，因此不更改個人頭像。收件者儲存的聯絡人也可能影響顯示名稱。系統與個人寄信仍共用 Gmail 額度，API 保留二十四小時 400 封內部限制及原有有限重試。

驗證涵蓋 Gmail 設定、實際寄信工作的 From 名稱、外部監測 MIME 標頭和既有寄件診斷；正式切換前執行 SMTP 認證與資料備份／還原驗證。不建立群寄測試，不自動重寄先前停止的任務。

更正 Brevo 設定文件：AgentMail 信箱地址已確認被 DMARC 要求網域驗證阻擋，本次不切換至 Brevo。

管理員入口：https://easonlin2013927.github.io/704-class-system/admin/
Gmail 說明：https://github.com/easonlin2013927/704-class-system/wiki/Gmail-System-Sender
