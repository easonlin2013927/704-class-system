# v0.52.4 取消備份密碼最低字數限制

建立完整備份、上傳驗證與確認還原都可使用短密碼，一個字元也可使用。前端與 API 同步取消原本十二字元的最低限制，保留密碼必填及最多 256 個字元。

加密格式不變，既有加密備份仍以原密碼還原。更新 API、Worker 與 Pages，不更改既有資料或帳號密碼政策。

驗證包含短密碼加密與解密、既有長密碼相容性、必填與上限邊界，以及單字元密碼的實際 API 備份下載／上傳／還原流程。

管理員入口：https://easonlin2013927.github.io/704-class-system/admin/
操作說明：https://github.com/easonlin2013927/704-class-system/wiki/Local-Backup-and-Restore
