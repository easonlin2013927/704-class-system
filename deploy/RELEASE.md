# v0.45.1 重設密碼先驗證與寄送重試

- 輸入 OTP 後，先由後端確認正確，才顯示新密碼頁。錯碼直接停留驗碼步驟。
- 預先驗碼不改帳號資料；儲存時仍重新驗證並原子消耗驗證碼，保留五次錯誤鎖定、到期、主信箱與操作綁定。
- 安全 OTP 郵件遇到 SMTP 失敗時，30 秒後重試，避免五分鐘後才重試時驗證碼已到期。
- 新增只讀寄送診斷，不輸出收件者、驗證碼或密鑰。實際 SMTP 與收件結果仍須在主機驗收。

## 部署

前端及 Worker 更新驗碼流程與精確允許路徑；使用者仍須執行 API 更新腳本並確認 `DEPLOY_OK v0.45.1`。沒有新增資料庫欄位。

[API 更新及安全診斷](https://github.com/easonlin2013927/704-class-system/blob/main/docs/account-email.md)

## 固定入口

- [學生](https://easonlin2013927.github.io/704-class-system/student/)
- [教師](https://easonlin2013927.github.io/704-class-system/teacher/)
- [管理員](https://easonlin2013927.github.io/704-class-system/admin/)
