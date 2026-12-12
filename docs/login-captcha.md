# 登入人機驗證

學生、教師、小老師及管理員的登入頁共用 Google reCAPTCHA v2「我不是機器人」核取方塊。啟用後，帳密及 Google／GitHub／Microsoft 登入均須先完成驗證；有效的記住我工作階段直接恢復，不重複要求驗證。

驗證區沿用系統黑底細線、小圓角與留白，保留 Google 官方深色驗證框及品牌。載入、完成、過期與錯誤提示搭配單色圖示及短動畫；裝置啟用減少動畫時停用動態，手機依可用寬度使用官方精簡尺寸。

v0.48.1 將公開設定與檢修狀態提前並行讀取，允許登入後提前準備共用的 Google 驗證載入器，並預先建立 Google 與 gstatic 連線。檢修中的非管理員入口不建立登入表單與驗證元件。Google 的真人挑戰判定及使用者網路狀態仍會影響勾選後的耗時。

## 建立金鑰

1. 使用管理者 Google 帳號開啟 [reCAPTCHA 管理頁](https://www.google.com/recaptcha/admin/create)。
2. 名稱填 `704班級系統`，類型選 **reCAPTCHA v2／「我不是機器人」核取方塊**。本系統使用 v2 的 Site key／Secret key，不能改用 v3 或 Enterprise assessment 金鑰。
3. 網域填 `easonlin2013927.github.io`。不要填 `https://`、`/704-class-system/` 或個別身分路徑；四個登入入口使用同一組金鑰。
4. 完成後保留 Site key 與 Secret key。Site key 可公開；Secret key 僅存放在 API 主機，不貼到對話、原始碼或 GitHub。

## 設定 API 主機

在樹莓派開啟既有設定檔，不要建立另一份或清空原設定：

```bash
nano "$HOME/.config/704-api/mail-0194.env"
```

新增或更新以下三行。將佔位文字換成剛建立的金鑰；不要使用 `export`，每個變數只保留一行：

```dotenv
RECAPTCHA_SITE_KEY=你的SiteKey
RECAPTCHA_SECRET_KEY=你的SecretKey
RECAPTCHA_HOSTNAMES=easonlin2013927.github.io
```

儲存後依 [API 部署指南](../deploy/README.md) 更新主機，使用對應 Release 的已簽署來源封裝。再重新開啟登入頁，確認公開設定與真人驗證。

```bash
chmod 600 "$HOME/.config/704-api/mail-0194.env"
```

本次驗證載入改善屬前端更新。檢修封鎖需要 API 已支援 v0.48.0 的檢修設定。

## 驗證與故障處理

- 兩項金鑰均未設定時保留原有登入。只設定其中一項、金鑰無效或驗證服務故障時，不會跳過驗證登入。
- 公開設定僅提供 Site key。API 在查帳密或驗證外部身分前，向 Google 查核結果與精確網域白名單。
- 驗證 token 只能使用一次，且 Google 會在兩分鐘後使其失效。登入失敗、驗證過期或外部登入耗時過久時，重新勾選後再試。
- 出現「網站金鑰無效」或網域錯誤時，確認使用 v2 核取方塊金鑰，且 Google 設定及 `RECAPTCHA_HOSTNAMES` 都包含實際登入網域。
- Google 資源遭封鎖時，畫面提供重試。請允許 Google 驗證資源並確認網路；系統不會以略過驗證作為降級方式。
- 此功能不取代密碼、角色權限、登入次數限制或 Firebase 綁定查核。密碼重設與帳戶設定流程沿用原有驗證。

程式與自動測試已整合；實際 Google 金鑰、主機環境與真人驗證，仍須管理者完成以上設定後確認。

參考：[Google v2 顯示方式](https://developers.google.com/recaptcha/docs/display)、[Google 後端驗證及有效期限](https://developers.google.com/recaptcha/docs/verify)。
