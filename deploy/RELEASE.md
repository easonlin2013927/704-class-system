# v0.46.0 小老師獨立入口與 PWA 名稱

- 新增小老師獨立登入及 PWA 安裝入口，包含帳號密碼、外部登入、記住我及重設密碼流程。
- 四入口的 PWA 名稱統一為「704班級系統｜學生／教師／小老師／管理員」。保留原學生、教師安裝識別碼；管理員仍可使用一般網頁。
- 保留小老師從舊教師入口登入的相容性；教師帳號不能使用小老師入口，帳號權限不變。
- 修正手機介紹頁入口按鈕擠壓換行；430px 以下改為單欄。
- 手機模擬排版通過 680 次檢查，涵蓋四角色、主要頁面與彈窗、觸控、橫向及安裝提示。四入口登入驗證另通過 57 次檢查。未涵蓋實機 Safari、軟體鍵盤或作業系統實際安裝。

小老師新入口需要將 API 更新至 v0.46.0；Worker 路由不變，不需更新 Worker。API 由管理者執行更新指令；實際 SMTP 寄信與收取驗證碼仍需管理者驗收。

已安裝的 PWA 若仍顯示舊名稱，可從對應入口重新安裝；作業系統可能因顯示空間縮短名稱。

## 固定入口

- [學生](https://easonlin2013927.github.io/704-class-system/student/)
- [教師](https://easonlin2013927.github.io/704-class-system/teacher/)
- [小老師](https://easonlin2013927.github.io/704-class-system/assistant/)
- [管理員](https://easonlin2013927.github.io/704-class-system/admin/)

## API 更新

```bash
curl -fsSL https://raw.githubusercontent.com/easonlin2013927/704-class-system/main/deploy/update-api.sh -o /tmp/704-update-api.sh
bash /tmp/704-update-api.sh
```

完成應顯示 `DEPLOY_OK v0.46.0`。
