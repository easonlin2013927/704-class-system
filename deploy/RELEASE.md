# v0.52.3 完整備份下載與上傳還原

管理員可在「系統健康與備份中心」下載包含資料表與附件的加密 .704backup 檔，並分段上傳、驗證及還原。還原前預覽時間、版本與筆數，需重新驗證管理員密碼及明確確認；執行前自動保留目前狀態的加密備份。

驗證包含密碼、AES-GCM 完整性、附件 SHA-256、結構相容性及資料庫交易演練。正式匯入使用交易，檔案使用新識別碼以保留原附件。所有登入會失效，待寄通知不重播，成功後維持檢修模式供管理員確認。

單檔上限 8 GB，解壓後 20 GB。備份密碼遺失無法復原。舊版 .json.gz 不能直接上傳還原。伺服器環境、外部服務、DNS 與作業系統需另行建立；不是整台主機映像。

需更新 API、Worker 與 Pages。前端遇到舊 API 會停用新功能，避免把舊資料表備份誤認為完整備份。驗證包含合成資料的 PostgreSQL 還原、實際 API 下載／上傳／驗證／確認流程、權限與失敗回復。

固定入口：https://easonlin2013927.github.io/704-class-system/
管理員：https://easonlin2013927.github.io/704-class-system/admin/
完整操作：https://github.com/easonlin2013927/704-class-system/wiki/Local-Backup-and-Restore

映像明確設定程式檔為可讀權限，驗證 umask 077 匯出後仍能以非 root 帳號執行 API。
