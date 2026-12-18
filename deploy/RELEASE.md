# v0.55.0 Brevo SMTP 寄件

API、帳號安全通知、一般通知及外部監測支援 Brevo，使用 smtp-relay.brevo.com:465 TLS。SMTP Login 與已驗證的 From 寄件地址分開，避免用技術帳號當寄件者，保留共用 HTML 樣式。

新增 Windows 安全設定工具：隱藏輸入 SMTP key、驗證帳密但不寄信，使用 DPAPI 儲存在本機。補上註冊、寄件地址驗證、SMTP key 與 API key 差異、帳號啟用及未驗證網域地址改寫說明。

Brevo 的系統滾動二十四小時寄送上限預設 270 封，可設為 1 至 300，預留外部監測額度。這不是供應商共用計數器，實際額度仍以 Brevo 為準。測試容器禁止寄送並清除 Brevo 金鑰，診斷遮蔽 SMTP key。

驗證涵蓋設定完整性、SMTP Login 與信封／From 位址分離、實際外部監測 SMTP 傳輸格式、既有供應商與帳號安全流程。完成 Brevo 憑證、寄件地址驗證及帳號啟用之前，正式環境保留現有寄件服務；版本發布不代表已完成切換，不自動重寄舊任務。

管理員入口：https://easonlin2013927.github.io/704-class-system/admin/
Brevo 設定：https://github.com/easonlin2013927/704-class-system/wiki/Brevo-Setup
