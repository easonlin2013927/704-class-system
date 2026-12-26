# 704班級系統

## v0.59.0 登出工作階段修正與登入防護

修正以 Cookie 恢復登入後，登出沒有撤銷伺服器工作階段的問題；新登入會等待撤銷請求完成。未知帳號改走相同且有佇列上限的密碼驗證程序，並修正跨網路分段的 UTF-8 JSON 解碼。API 需更新至 v0.59.0；Worker 不需更新。[測試範圍與防護限制](docs/security-hardening.md)。

### v0.58.1 原始碼 AI 意願標示

正式 HTML 原始碼新增中英雙語註解，請 AI 爬蟲與自動化代理不要進入、擷取、分析或複製本站內容。註解不會顯示在畫面上，只是意願標示，不具阻擋作用。詳見 [網站保護說明](docs/site-protection.md)。

### v0.58.0 專有授權與公開資產保護

自有內容採 [專有、保留權利條款](LICENSE)，第三方條款見 [NOTICE](NOTICE)。正式站改用靜態資產白名單，不再發布未打包程式、測試及原始樣式；發布流程檢查檔案與頁面資源。搜尋索引偏好不能阻止惡意擷取，公開 GitHub 與 Release 原始碼仍可讀取。詳見 [保護措施與限制](docs/site-protection.md)。

### v0.57.3 設定分類列排版修正

設定分類列改用獨立元件，移除舊 sticky 分頁樣式的依賴，以正常文件流保留高度與標題間距。新增完整建置樣式的排版契約檢查；保留 Liquid Glass 選取指示器、角色權限與原有功能。[原因及驗證限制](docs/liquid-glass.md)。

v0.56.2 移除公開讀取與無內容 GET 的多餘標頭，減少啟動時不必要的跨網域預檢；私人資料與寫入憑證維持驗證。詳見[啟動載入改善](docs/startup-speed.md)。

v0.56.1 再改善[啟動與今天頁載入](docs/startup-speed.md)：必要模組並行預載、設定工具按需下載，登入資料準備由 5 個請求降為 3 個。API 與 Worker 沿用 v0.56.0。

v0.56.0 改善[登入載入與集中登入保護](docs/login-performance.md)：登入後功能延後下載、三家登入 SDK 同來源載入、共用 IP 成功嘗試扣回、有限登入排隊及區域忙碌提示；檢修查詢不再等待監測寄信。

[專案說明](README.md) · [更新紀錄](log.md) · [版本下載](https://github.com/easonlin2013927/704-class-system/releases)

提供學生、教師、小老師與管理員共用的班級工作台。公告、帳號與班級資料集中保存在伺服器 PostgreSQL；前端使用 GitHub Pages，Node.js API 透過 Cloudflare Worker 提供服務。

管理員可在「設定 → 網站設定」開啟 [檢修模式](docs/maintenance-mode.md)。啟用後，學生、教師與小老師登入頁顯示檢修訊息，管理員仍可登入及關閉模式。此功能需要主機 API 更新至 v0.48.0。

v0.51.0 新增[外部監測、異地備份與預定檢修](docs/wiki/Operations-and-Backups.md)。管理員可在網站設定查看與操作；故障信需完成獨立 Gmail 設定，異地備份需選定目的地並通過首次還原驗證，不能只以版本發布判定已啟用。

v0.52.0 新增管理員[完整備份下載與上傳還原](docs/wiki/Local-Backup-and-Restore.md)：備份資料表和附件、加密下載至電腦，上傳後驗證並確認還原。需同步更新主機 API。

v0.52.4 起，備份密碼不限制最低字數，仍保留加密；一個字元也可建立與還原備份。

v0.53.0 新增「寄送檢修通知」，依已儲存排程或手動檢修寄送電子郵件；移除裝置推播，並修正停用按鈕持續轉圈的問題。詳見[通知規則](docs/wiki/Operations-and-Backups.md)。

v0.53.1 降低連線誤判：短暫失敗先確認、健康回應取消過時判定，背景或局部錯誤不直接遮住整個工作台；詳見[故障判定規則](docs/wiki/System-Error-Codes.md)。

v0.54.0 支援 [AgentMail 系統寄件](docs/wiki/AgentMail-Setup.md)，不需自備網域。需更新 API、設定寄件金鑰與外部監測 Secret 後才完成切換。

v0.54.1 統一[所有系統郵件的 HTML 版面](docs/wiki/Email-Templates.md)，包含外部故障通知；修正測試郵件任務建立成功後出現 [SYS-WEB-006](docs/wiki/SYS-WEB-006.md) 的按鈕還原錯誤。

v0.54.2 補上[寄件服務回應與有限次數重試](docs/wiki/Mail-Delivery-Diagnostics.md)，管理員可在測試郵件頁與 Excel 查看遮蔽後的 SMTP 回應，避免只憑 550／5.7.1 誤判收件單位擋信。

v0.55.0 支援 [Brevo SMTP 寄件](docs/wiki/Brevo-Setup.md)，分開處理 SMTP Login 與已驗證 From 地址，並提供 Windows 安全設定工具。完成帳號啟用、寄件驗證與主機／監測 Secret 設定後才會切換服務。

v0.55.1 恢復使用 [Gmail 系統寄件](docs/wiki/Gmail-System-Sender.md)，系統信件顯示「704班級系統」，保留個人手動寄信名稱與 Google 頭像；同一 Gmail 帳號仍共用寄送額度。

v0.55.2 修正離線快取仍引用已不存在的舊版檔案、使更新無法啟用的問題；線上開啟時優先取得目前版本，離線仍保留快取。詳見 [SYS-WEB-006 與舊版更新問題](docs/wiki/SYS-WEB-006.md)。

## 介面與操作提示

預設採用黑白線條介面，仍可在「設定 → 個人化」選擇其他主題。共用元件採短動畫，並遵守裝置的「減少動畫」設定；設計參考與來源見 [介面來源說明](docs/ui-sources.md)。

頂端跑馬公告會循環捲動；滑鼠停留或鍵盤聚焦時暫停，移開後繼續。啟用裝置的「減少動畫」時，改為完整換行顯示，避免長公告被截斷。

真實載入狀態使用環形或圓點指示，按鈕及輸入框提供懸停、按壓與焦點回饋。登入後工作台以 340ms 圓形揭幕及卡片依序進場，功能切換使用 220ms 交叉淡入；對話框以 180ms 淡入淡出，背景同步漸進模糊。輸入、輪詢或刷新相同畫面時不重播頁面動畫。

公告、作業與便利貼的管理操作收進「⋮」選單，保留原有權限、鍵盤與焦點操作。新增按鈕展開既有建立項目；桌面可按 Ctrl／Cmd + K 開啟搜尋。聊天內容可直接複製，送出按鈕依真實成功或失敗結果顯示回饋。介面保留 13 種主題、320px 手機版及減少動畫設定。

刪除資料前會顯示「取消／刪除」確認窗，預設選取取消。只有伺服器確認刪除成功後，才顯示綠色圓圈勾勾與「刪除成功」；取消或失敗不會顯示成功。成功提示的外圈短暫旋轉後收成完整圓圈，勾勾保持不動；減少動畫設定停用旋轉。批次刪除會標示數量。

登入結果顯示於畫面頂部：綠色為成功，紅色為失敗。一般操作錯誤顯示中央紅色 × 提示窗，閱讀訊息後按「確定」或 Escape 返回原畫面。一般成功使用頂部小通知，備份建立、帳號刪除等重要結果使用中央確認窗；表單仍保留必要的欄位與重試提示。

導覽、勾選與開關、提示文字、密碼顯示切換、卡片與列表增刪、便利貼拖放、英雄榜公布、聊天已讀與實際檔案進度共用短動畫。輪詢保留既有項目，不重播整份畫面；原生日期與下拉選單保留瀏覽器行為。

## 固定入口

| 身分 | 入口 | PWA 名稱 |
| --- | --- | --- |
| 學生 | [學生端登入／安裝 PWA](https://easonlin2013927.github.io/704-class-system/student/) | 704班級系統｜學生 |
| 教師 | [教師端登入／安裝 PWA](https://easonlin2013927.github.io/704-class-system/teacher/) | 704班級系統｜教師 |
| 小老師 | [小老師登入／安裝 PWA](https://easonlin2013927.github.io/704-class-system/assistant/) | 704班級系統｜小老師 |
| 管理員 | [管理員登入](https://easonlin2013927.github.io/704-class-system/admin/) | 704班級系統｜管理員（選用） |

網址不隨版本變更。學生、教師與小老師請安裝對應 PWA；iPhone／iPad 使用 Safari「分享 → 加入主畫面」。管理員可直接使用一般瀏覽器。入口不會改變帳號權限。

教師與學生既有的 PWA 安裝識別保留；小老師使用獨立安裝識別，原教師入口仍相容。若舊 PWA 名稱未更新，可從對應入口重新安裝。手機桌面可能依可用空間截短名稱；名稱及安裝識別的說明見 [MDN Manifest 文件](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/short_name)。

## 公開介紹與政策

[系統介紹／應用程式首頁](https://easonlin2013927.github.io/704-class-system/about/) · [隱私權政策](https://easonlin2013927.github.io/704-class-system/privacy/) · [服務條款](https://easonlin2013927.github.io/704-class-system/terms/)

三頁可直接閱讀，不需登入或安裝 PWA。可分別填入 Google Auth Platform「品牌」的首頁、隱私權政策與服務條款欄位；網域所有權與品牌驗證仍需由 Google 審核。

Search Console 的網站所有權驗證標記保留於根目錄 `index.html` 與 `about/index.html` 的 HTML head；後續發布時請勿移除，以免影響持續驗證。

## 主要功能

- **今天**：依臺北日期顯示今日公告、活動、作業期限、個人提醒或班級紀錄，以及收件閘未讀數量。資料及操作入口依帳號權限顯示。
- **公告與搜尋**：富文字、分類、附件、評論、閱讀狀態、草稿及排程發布；全站搜尋只顯示有權閱讀的內容。
- **班級管理**：作業登錄與提交、缺交與評語、成績簿、班級積分、全班選取與批量動作。
- **聊天與通知**：聊天、檔案傳送、安全與檢舉、系統收件閘、裝置推播與電子郵件通知。
- **帳號與設定**：細項權限、個人化風格、常用功能、登入工作階段與外部登入服務綁定。
- **維護工具**：系統健康、資料庫備份建立／下載／刪除，以及全站外部通知開關。

第一次使用系統帳號密碼登入，再到「設定 → 帳號管理 → 登入服務」綁定 Google、GitHub 或 Microsoft。每個外部帳戶只能綁定一個系統帳號，不以相同信箱自動配對。詳見[登入服務操作說明](docs/wiki/Account-Login.md)。

所有登入入口支援 Google「我不是機器人」驗證。管理者須先建立 reCAPTCHA v2 金鑰並設定 API 主機，啟用後同時保護帳密與外部登入；有效的記住我登入不重複驗證。詳見[設定步驟](docs/login-captcha.md)。

忘記密碼須先由後端確認驗證碼正確，才可設定新密碼；儲存時仍會再次驗證。未收到驗證碼時，可依[郵件設定與安全診斷](docs/account-email.md)確認主信箱、SMTP 及寄送狀態。

修改系統密碼、自行新增或修改通知信箱前，先收取寄往管理員設定之已驗證主信箱的 6 位驗證碼。沒有此主信箱時，改用目前帳號密碼驗證；新增信箱的目的地址仍須另外完成連結驗證，才可接收通知。

所有登入入口與安裝頁提供「忘記密碼／重設密碼」。只需填入帳號，符合條件時寄送驗證碼至上述主信箱；沒有主信箱時須由管理員協助。驗證與重設沿用原寄件帳號及郵件佇列，不需要 Firebase 郵件範本或服務帳戶。詳見 [驗證與密碼重設郵件](docs/account-email.md)。

## 使用手冊

登入後預設顯示「今天」，依帳號身分呈現個人或班級事項；必要的密碼與信箱設定仍須先完成。公告保留獨立入口，頂部首頁按鈕回到今天。桌面側欄可用左上三條線收合成圖示列，移到圖示或用鍵盤聚焦即可查看功能名稱；切換畫面保留收合狀態，重新登入則重設。

工作台保留黑白線條風格。登入時以 650ms 全畫面揭幕，從左上沿斜線展開到右下，再接續卡片進場。側欄三條線按鈕固定在左上，線長與位移隨收合狀態變化。動畫不增加登入資料的等待時間，操作時可立即結束揭幕，並尊重裝置的減少動畫設定。手機保留原有導覽方式。

選單切換功能時，選中高亮會短暫滑動到下一個項目；同項目更新不重播。可在「設定 → 個人化」選擇新增的 Liquid Glass 主題，原本十三種風格與黑白預設均保留。新主題的儲存需要 API v0.44.0，操作與更新方式見 [個人化設定](docs/wiki/Personalization.md)。

- [學生使用手冊](docs/wiki/Student-Guide.md)
- [教師使用手冊](docs/wiki/Teacher-Guide.md)
- [小老師使用手冊](docs/wiki/Assistant-Guide.md)
- [管理員使用手冊](docs/wiki/Admin-Guide.md)
- [維護人員使用說明](docs/wiki/Maintenance-Guide.md)
- [權限、常用功能與搜尋](docs/wiki/Permissions-and-Search.md)
- [個人化設定](docs/wiki/Personalization.md)
- [電子郵件通知設定](docs/email-notifications.md)
- [完整文件目錄](docs/wiki/Home.md)
- [下載角色介紹簡報（PPTX）](https://easonlin2013927.github.io/704-class-system/downloads/704-class-system-role-guide.pptx)

## 資料與通知

公告、帳號與其他業務資料存放於伺服器；瀏覽器快取僅供應用程式載入，不作為資料庫。沒有網際網路時，系統顯示離線畫面，重新連線後恢復操作。

管理員關閉全站外部通知後，系統仍保存收件閘通知；帳號驗證等必要郵件另依規則處理。通知恢復後不補送已取消的舊郵件。寄件服務接受請求不等於郵件已送達或已閱讀。

## 開發與部署

使用 Node.js 22。前端以 esbuild 建置，DOMPurify 清理富文字。

```sh
npm ci
npm run check
npm run build
node scripts/serve.mjs
```

部署及主機環境設定見 [1Panel 部署說明](deploy/README.md)與 [Worker 維護說明](deploy/worker/README.md)。API 更新腳本先測試新版，再切換正式容器；失敗時還原舊版，保留上傳目錄掛載。

上述驗證碼功能需要 v0.42.0 API。主機更新後確認輸出 `DEPLOY_OK v0.42.0`，再驗收真實寄信；前端發布或郵件排隊都不代表 API 更新與郵件送達已完成。

```bash
git -C /data/704-class-system/source pull --ff-only origin main
bash /data/704-class-system/source/deploy/update-api.sh
```

資料庫需定期備份。不要執行舊的 supabase/schema.sql。版本變更與升級需求請見 [log.md](log.md)，README 僅保留目前使用及開發說明。

## 問題回報

使用 [Issues](https://github.com/easonlin2013927/704-class-system/issues/new/choose) 回報問題或提出建議。請勿提交密碼、學生個資或名冊。

## 班級互動工具

學生可使用全班公開的心情留言板，教師與獲授權帳號可回覆；資料繳收支援截止日、批次狀態及未繳提醒。聊天支援狀態、已讀及離線郵件，英雄榜可由教師與管理員設定名次及頒獎台。操作及權限說明見 [班級互動與資料繳收](docs/wiki/Classroom-Tools.md)。

[系統錯誤代碼與故障排查](https://github.com/easonlin2013927/704-class-system/wiki/System-Error-Codes)

[一鍵問題回報](https://github.com/easonlin2013927/704-class-system/wiki/One-Click-Reports)
