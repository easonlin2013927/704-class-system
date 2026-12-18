# v0.54.0 AgentMail 寄件服務支援

新增 AgentMail SMTP 寄件服務選擇，使用 agentmail.to 信箱及 API Key，透過 TLS 465 寄送驗證碼、帳號安全信與通知。設定缺少或無效時不會退回 Gmail。API 預設最近二十四小時最多寄送 75 封，後台額度與寄件狀態依所選服務更新；維持原本全站及個人通知開關。外部監測 Worker 使用獨立設定。

新增 Windows 安全設定程式，透過只讀 API 確認信箱後，使用 DPAPI 將金鑰加密保存在本機，不需要 SSH，不建立測試信。使用 UTF-8 BOM 支援 PowerShell 5.1；發布流程檢查腳本語法。隔離驗證容器強制停用所有寄信並移除 AgentMail 金鑰。

驗證包含明確服務選擇、無 Gmail 回退、TLS 主機與地址、實際郵件處理器的驗證信及額度行為、原有帳號安全流程、SMTP 協定與不洩漏憑證的診斷。

發布不代表完成正式切換：主機 API 需更新，並安全設定 API 及監測憑證後驗證。

網站：https://easonlin2013927.github.io/704-class-system/admin/
設定：https://github.com/easonlin2013927/704-class-system/wiki/AgentMail-Setup
