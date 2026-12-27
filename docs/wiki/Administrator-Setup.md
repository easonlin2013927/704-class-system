# 管理員設定與維護

目前系統使用自架 PostgreSQL、Node.js API、Cloudflare Worker 與 GitHub Pages。
資料表由 API 遷移程式管理，不使用舊版 Supabase 帳號與初始化流程。

## 建立環境

1. 依 [主機部署手冊](https://github.com/easonlin2013927/704-class-system/blob/main/deploy/README.md) 準備專用資料庫、資料庫使用者、Docker 網路與持久化上傳目錄。
2. 主機端依 `deploy/.env.example` 設定環境變數。資料庫密碼、寄信金鑰及其他私密資訊不可放入前端、Git 或公開紀錄。
3. 依 [Worker 維護說明](https://github.com/easonlin2013927/704-class-system/blob/main/deploy/worker/README.md) 設定 API 代理；前端的 `src/config.js` 只放公開 API 網址。
4. 執行健康檢查，確認資料庫連線及上傳目錄可寫，再建立與配發系統帳號。
5. 依 [維護手冊](Maintenance-Guide.md) 及 [登入綁定說明](Account-Login.md) 驗收角色權限與選用登入提供商。

不能以 GitHub repository 或瀏覽器本地儲存代替資料庫，也不要把舊版初始化 SQL 套用到現有資料庫。

## 前端發布與 API 升級

前端使用 Node.js 22 建置，正式站只發布 `dist/`。推送主分支後，應確認 GitHub Actions、Pages 與 Release 結果，而不是只確認推送成功。

API 升級前須有完整資料庫備份、附件備份與隔離還原驗證；使用指定版本的簽章來源與提交執行更新腳本，保留失敗還原能力。具體參數與必要環境設定以 [主機部署手冊](https://github.com/easonlin2013927/704-class-system/blob/main/deploy/README.md) 及該次 Release 為準。

私人儲存庫的 Pages、Wiki 與下載入口可用性依帳號方案而定。改變可見性前，先安排這些入口及問題回報的去向，避免服務中斷。

## 帳號、檢修與寄件

- 帳號及角色由管理員配發，前端入口不能授予權限。
- Google、GitHub、Microsoft 登入必須在系統帳密登入後主動綁定；不能只憑信箱相同配對。
- [檢修模式](https://github.com/easonlin2013927/704-class-system/blob/main/docs/maintenance-mode.md) 啟用時，只有管理員可以登入與處理系統設定。
- 電子郵件依 [通知設定](https://github.com/easonlin2013927/704-class-system/blob/main/docs/email-notifications.md) 與 [寄件診斷](Mail-Delivery-Diagnostics.md) 處理；寄件服務接受不代表收件人已收到。
- 不要將測試信、備份還原或批量修改當成純粹的畫面測試。

## 備份與驗收

使用 [完整備份與還原](Local-Backup-and-Restore.md) 保存資料庫與附件，並確認實際可還原。外部監測及異地備份依 [維運設定](Operations-and-Backups.md) 另行配置，不因發布版本就視為已啟用。

正式驗收至少包含：四角色入口與權限、重新開啟後的登入恢復、登出撤銷、公告與附件、通知規則、備份還原，以及檢修期間的管理員存取。測試帳號與測試資料完成後必須清理。

## 文件與安全問題

`docs/wiki/` 是文件來源；GitHub 原生 Wiki 為獨立 Git repository，主分支推送不會自動同步 Wiki。更新文件時須確認兩邊的發布範圍。

Wiki 分類不是權限隔離；資料存取由伺服器身分及權限控制。安全問題依 [安全回報方式](https://github.com/easonlin2013927/704-class-system/blob/main/SECURITY.md) 私下通報，不在公開 Issue 張貼憑證或個資。
