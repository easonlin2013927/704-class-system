# v0.50.2 GitHub 回報連線相容性修正

GitHub 回報連線改用 manual 重新導向模式，符合目前 Worker 的相容性日期，並維持不跟隨重新導向、不轉送權杖到其他網址。加入對應回歸檢查。

保留 67 種錯誤代碼、一鍵 GitHub Issue、v0.50.1 獨立錯誤頁修正，以及持久去重、限額與清理。既有 Secret 與回報紀錄保留，原 API 及資料庫不需更新。

固定入口 https://easonlin2013927.github.io/704-class-system/
錯誤代碼 https://github.com/easonlin2013927/704-class-system/wiki/System-Error-Codes
回報說明 https://github.com/easonlin2013927/704-class-system/wiki/One-Click-Reports
