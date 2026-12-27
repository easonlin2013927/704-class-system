# 704班級系統

提供學生、教師、小老師與管理員使用的班級工作台，整合公告、作業、班級互動、通知與系統管理。帳號、公告及其他業務資料儲存在伺服器，不使用瀏覽器本地儲存作為資料庫。

[開啟系統](https://easonlin2013927.github.io/704-class-system/) · [使用手冊](docs/wiki/Home.md) · [更新紀錄](log.md) · [版本與發布說明](https://github.com/easonlin2013927/704-class-system/releases)

## 登入入口

| 身分 | 固定入口 | 使用方式 |
| --- | --- | --- |
| 學生 | [學生端](https://easonlin2013927.github.io/704-class-system/student/) | 依畫面指引安裝 PWA，再以配發帳號登入 |
| 教師 | [教師端](https://easonlin2013927.github.io/704-class-system/teacher/) | 依畫面指引安裝 PWA，再以配發帳號登入 |
| 小老師 | [小老師端](https://easonlin2013927.github.io/704-class-system/assistant/) | 使用獨立入口，功能依授權開放 |
| 管理員 | [管理員端](https://easonlin2013927.github.io/704-class-system/admin/) | 可直接使用瀏覽器登入 |

首次使用須取得教師或管理員配發的系統帳號。登入後依要求完成密碼與通知信箱設定；Google、GitHub、Microsoft 為選用登入方式，必須先在帳號設定中綁定，不會因外部信箱相同就自動取得權限。

忘記密碼時，可從登入頁要求驗證碼；沒有符合條件的主信箱時，請聯絡管理員。檢修期間，學生、教師與小老師入口會顯示檢修畫面，管理員仍可登入處理。

## 主要功能

- **今天、公告與搜尋**：依角色呈現當日事項、作業進度、公告、草稿及排程；搜尋結果遵守資料權限。
- **教學與班級管理**：作業、繳交紀錄、成績、學生紀錄、積分、科目及授權管理。
- **班級互動**：留言板、英雄榜、資料繳收、聊天、附件及已讀狀態。
- **個人化**：暱稱、頭像、桌布、常用功能與多種外觀；預設黑白風格，可選 Liquid Glass 深色或亮色模式。
- **通知與維護**：電子郵件、站內通知、檢修排程、服務監測、備份下載及上傳還原。

功能由角色及個別權限共同決定；看得到入口不代表擁有所有管理權限。系統寄件服務接受郵件，也不代表郵件已進入收件匣或被閱讀。

## 使用文件

| 主題 | 文件 |
| --- | --- |
| 各身分操作 | [學生](docs/wiki/Student-Guide.md)、[教師](docs/wiki/Teacher-Guide.md)、[小老師](docs/wiki/Assistant-Guide.md)、[管理員](docs/wiki/Admin-Guide.md) |
| 帳號與權限 | [登入與綁定](docs/wiki/Account-Login.md)、[權限與搜尋](docs/wiki/Permissions-and-Search.md) |
| 外觀與常用功能 | [個人化設定](docs/wiki/Personalization.md) |
| 電子郵件 | [通知規則](docs/email-notifications.md)、[Gmail 系統寄件](docs/wiki/Gmail-System-Sender.md)、[投遞診斷](docs/wiki/Mail-Delivery-Diagnostics.md) |
| 檢修與監測 | [檢修模式](docs/maintenance-mode.md)、[外部監測與備份](docs/wiki/Operations-and-Backups.md) |
| 完整備份與還原 | [本機備份下載及上傳還原](docs/wiki/Local-Backup-and-Restore.md) |
| 故障與問題回報 | [錯誤代碼](docs/wiki/System-Error-Codes.md)、[一鍵回報](docs/wiki/One-Click-Reports.md) |
| 維護人員 | [管理員環境設定](docs/wiki/Administrator-Setup.md)、[維護手冊](docs/wiki/Maintenance-Guide.md) |

[完整文件目錄](docs/wiki/Home.md) · [角色介紹簡報](https://easonlin2013927.github.io/704-class-system/downloads/704-class-system-role-guide.pptx)

## 系統架構

GitHub Pages 提供靜態前端，Cloudflare Worker 代理 API；自架 Node.js API 處理身分、權限與班級功能，PostgreSQL 保存業務資料，上傳檔案儲存在主機掛載目錄。

| 目錄 | 用途 |
| --- | --- |
| `src/` | 前端模組、樣式、圖示與 PWA 設定 |
| `server/` | API、資料表遷移、身分驗證及伺服器測試 |
| `deploy/` | 主機部署、Worker、監測與備份工具 |
| `scripts/` | 建置、本機預覽與測試工具 |
| `docs/` | 使用文件、設計依據、檢查報告及正式簡報 |
| `tools/presentation/` | 角色簡報產生程式 |

## 本機開發

使用 **Node.js 22**：

```sh
npm ci
npm --prefix server ci
npm run check
npm run build
node scripts/serve.mjs
```

預覽網址為 `http://127.0.0.1:4173`。本機預覽不會自行建立資料庫；測試涉及寫入、寄信或還原時，應使用獨立測試環境。完整自動檢查項目以 [CI 工作流程](.github/workflows/release.yml) 為準；語法檢查通過不等同完整驗收。

## 部署與資料維護

- [主機與 PostgreSQL 部署](deploy/README.md)
- [Cloudflare Worker 維護](deploy/worker/README.md)
- [外部監測服務](deploy/monitor/README.md)
- [備份工具設定](deploy/backup/README.md)

API 更新須使用對應 Release 的來源檔、核准提交及已驗證的備份／還原環境。`deploy/update-api.sh` 需要版本與提交參數；請依部署手冊操作，不要直接無參數執行。前端、API、Worker 的更新範圍依各次發布說明判斷。

備份必須同時涵蓋資料庫與上傳檔案，並定期演練還原。瀏覽器快取不能取代備份；既有備份也不會因線上資料刪除而自動消失。

## 安全、授權與回報

自有內容採 [專有、保留權利條款](LICENSE)，第三方權利見 [NOTICE](NOTICE)。公開原始碼、註解與搜尋索引偏好都不是防止複製或入侵的技術保證。

安全性問題請依 [SECURITY.md](SECURITY.md) 私下通報。一般功能問題可使用 [GitHub Issues](https://github.com/easonlin2013927/704-class-system/issues/new/choose)，不要提供密碼、憑證、學生個資、名冊或完整備份。

[系統介紹](https://easonlin2013927.github.io/704-class-system/about/) · [隱私權政策](https://easonlin2013927.github.io/704-class-system/privacy/) · [服務條款](https://easonlin2013927.github.io/704-class-system/terms/)

README 僅記錄目前的專案介紹、使用方式與維護入口；版本變更請寫入 [log.md](log.md) 及 Release。程式、測試、部署腳本、授權與原始設計文件不能僅因檔名較舊或未被前端直接載入就刪除。
