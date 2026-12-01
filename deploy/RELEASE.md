# v0.45.0 登入人機驗證

- 所有登入入口加入 Google reCAPTCHA v2 核取方塊，保護帳密與 Google／GitHub／Microsoft 登入；有效的記住我工作階段不重複驗證。
- 後端先查核 Google 驗證結果及精確網域白名單，再驗證帳密或外部身分、建立工作階段。缺少、過期、重複、無效或服務故障均不放行。
- 支援繁體中文、手機精簡尺寸、載入失敗重試與每次新登入後重置。

## 管理者設定

需要管理者建立 reCAPTCHA v2 Site key／Secret key，保存在 API 主機環境後更新至 `DEPLOY_OK v0.45.0`，再確認實際 Google 驗證。程式部署完成不代表真人驗證已啟用。

兩項金鑰均未設定時保留原有登入；部分設定時拒絕登入。Secret key 不得放入前端、GitHub 或對話。Worker 不需更新，亦不需資料庫遷移。

[完整設定步驟](https://github.com/easonlin2013927/704-class-system/blob/main/docs/login-captcha.md)

## 固定入口

- [學生](https://easonlin2013927.github.io/704-class-system/student/)
- [教師](https://easonlin2013927.github.io/704-class-system/teacher/)
- [管理員](https://easonlin2013927.github.io/704-class-system/admin/)
