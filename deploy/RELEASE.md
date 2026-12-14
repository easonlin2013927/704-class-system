# v0.51.0 外部監測、加密備份與檢修排程

新增不依賴樹莓派的每分鐘監測、持續故障與恢復郵件、備份失敗及逾期通知，並提供管理員設定介面、限額及安全寄件設定。

提供 Windows 跨裝置備份程式：SSH 拉取一致的 PostgreSQL 與附件副本，隔離還原資料庫、核對附件 SHA-256、restic 加密並實際讀回驗證。首次真實驗證成功後才安裝每日排程，不自動刪除舊備份。

預定檢修支援台北時間輸入、公開預告及預計恢復時間；期間在非管理員驗證與登入前攔截，管理員仍可登入。結束不會解除手動檢修。

部署新增 704-operations-monitor Worker 及主 Worker 服務綁定；不更改 API 程式、資料庫結構或既有資料。郵件需安全設定 Gmail 憑證；備份需 SSH 授權、使用者選定目的地及通過首次正式驗證。Windows 副本驗證不等於 OneDrive 雲端同步已確認。Firebase Spark 不會自動升級付費。

驗證包含登入攔截、權限、排程邊界、監測與 SMTP 錯誤情境，以及 Linux 真正 PostgreSQL 還原與 Windows DPAPI / restic 讀回 CI。

固定入口：https://easonlin2013927.github.io/704-class-system/
管理員：https://easonlin2013927.github.io/704-class-system/admin/
使用說明：https://github.com/easonlin2013927/704-class-system/wiki/Operations-and-Backups
