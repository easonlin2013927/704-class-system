# v0.49.0 統一故障畫面與診斷代碼

系統能攔截的網路、主機、API 及前端程式故障，改用與檢修模式一致的狀態卡片，搭配故障圖示、錯誤代碼、UTC 時間、版本及可取得時的參考編號。Worker 不再轉送上游錯誤 HTML，前端另處理 Worker 本身無法回應及非 JSON 錯誤。內嵌啟動畫面及 Service Worker 提供檔案／頁面載入失敗的備援。

重新檢查只確認健康狀態，保留未儲存表單，不自動重送新增、刪除、寄信或上傳。一般帳密與表單驗證保留原提示，主動檢修狀態仍獨立處理。

此版更新 GitHub Pages、Service Worker 與 Cloudflare Worker；API 程式與資料庫不需更新。

首次 HTML 尚未下載、DNS／憑證及平台在 Worker 執行前拒絕請求等情況無法保證攔截；詳見 Wiki 覆蓋限制。

固定入口 https://easonlin2013927.github.io/704-class-system/
錯誤代碼 https://github.com/easonlin2013927/704-class-system/wiki/System-Error-Codes
