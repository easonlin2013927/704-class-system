# v0.50.1 一鍵回報獨立錯誤頁相容性修正

修正 Worker 打包保留函式名稱時，獨立錯誤頁內嵌回報程式依賴外部輔助函式，造成按鈕無法執行的問題。獨立腳本改由打包前的標準來源產生，加入保留名稱及壓縮打包後的實際回報測試。

保留 v0.50.0 的 67 種錯誤代碼、一鍵 GitHub Issue、診斷資料白名單、持久去重、限流及清理。使用者不需登入 GitHub 或填表；API 主機與資料庫不需更新。已設定的 Worker Secret 與 Durable Object 保留。

固定入口 https://easonlin2013927.github.io/704-class-system/
錯誤代碼 https://github.com/easonlin2013927/704-class-system/wiki/System-Error-Codes
回報說明 https://github.com/easonlin2013927/704-class-system/wiki/One-Click-Reports
