# v0.50.0 細分錯誤代碼與一鍵問題回報

錯誤目錄由 14 種擴充為 67 種，依實際觀察到的 HTTP 狀態、傳輸階段、主機逾時、檔案類型及前端例外細分；舊版代碼仍保留相容。

故障卡片新增「回報問題」，按一次由 Worker 建立 GitHub Issue，不需使用者登入 GitHub 或填表。自動附上代碼、UTC 時間、版本、入口及可取得的參考編號；不附上帳號、密碼、驗證碼、權杖、表單內容、完整網址或 IP。

SQLite Durable Object 負責跨請求去重及限額，已建立但回應遺失時查詢 GitHub 確認，不盲目重建。未確認、離線、權限失效或限額不足會顯示明確狀態，不宣稱成功。每日排程清理舊紀錄。

更新前端、Service Worker 與 Cloudflare Worker；原 API 與資料庫不需更新。維護人員須設定專案限定 Issues 寫入權杖於 GITHUB_REPORT_TOKEN Secret。

固定入口 https://easonlin2013927.github.io/704-class-system/
錯誤代碼 https://github.com/easonlin2013927/704-class-system/wiki/System-Error-Codes
回報說明 https://github.com/easonlin2013927/704-class-system/wiki/One-Click-Reports
