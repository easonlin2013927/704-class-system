# 登入速度與集中登入保護

v0.56.0 保留四個角色入口、reCAPTCHA、Google／GitHub／Microsoft 綁定登入與原有密碼驗證強度。

固定入口：https://easonlin2013927.github.io/704-class-system/

## 使用者會看到的改變

- 登入後才會下載班級工具、備份與帳號管理等功能；登入所需的共用程式仍立即載入。
- Firebase App／Auth 以對應既有 Firebase 12.6.0 的官方固定版本套件建置，由本站提供獨立快取的 SDK chunk。實際提供商授權與 Google 人機驗證仍須連線到第三方。
- 授權視窗開啟太久、人機驗證過期時，提示重新勾選，最多等待 90 秒；不略過驗證，也不自動重送登入。
- 主機忙碌會在登入區顯示等待秒數，之後由使用者重新驗證並按登入；不顯示整站故障頁。
- 共用學校 IP 的正常成功登入會扣回嘗試額度；失敗嘗試仍受限。同帳號與 IP 的限制 8 次／15 分鐘，來源累計上限調整為 240 次／15 分鐘。保留正常驗證以外的濫用限制，不是無限制登入。

## 主機容量與檢修一致性

每個 API 程序最多同時處理 16 個登入流程，其中最多 2 個執行密碼驗證；外層最多等候 48 個，等候超過 10 秒或佇列已滿回 `503 LOGIN_BUSY` 與 `Retry-After: 3`。參數不表示每秒能處理相同數量，也不代表所有裝置會在 10 秒內完成第三方互動。

API 從開始受理登入起另有 12 秒共同截止時間，包含排隊及驗證，早於 Worker 的 15 秒代理期限。逾時或取消會停止後續授權；最終工作階段與成功額度扣回在同一交易中完成，交易重新確認手動檢修與帳號狀態。

檢修狀態在排隊後及建立工作階段前重新確認，包含本機手動開關與外部排程。非管理員無法利用排隊跨過檢修開始時間。排程來源預設為 `https://704-operations-monitor.easonlin2013927.workers.dev/schedule`，可由維護人員以 `MAINTENANCE_SCHEDULE_URL` 指定同等可信的正式監測服務；查詢失敗不放行。

監測物件改以應用程式佇列串行處理有狀態的監測／寄信操作；`/schedule` 直接讀已提交設定，不被外部探測與 SMTP 等待擋住。其他管理操作仍可能等候監測任務完成。

目前仍為單一 API。不可只複製 API 容器來擴充，因為郵件與其他背景任務需要先處理重複執行問題。

## 維護人員診斷

管理員登入後開啟「健康與備份 → 登入效能診斷 → 讀取診斷」。顯示此瀏覽器的公開設定、SDK、提供商互動與後端交換累計時間，以及 API 程序的登入作用中／排隊／拒絕數、資料庫池等待、RSS、CPU 累計值與事件迴圈延遲。

對應 API 為 `GET /admin/login-performance`，須有效且已完成必要帳號設定的管理員工作階段。計時只保留固定階段名稱、次數與毫秒，不記錄帳號、密碼、郵件地址、驗證 token 或登入內容。CPU 為程序啟動以來的累計 CPU 時間，不是即時百分比。

相同身分的相同 GET 只合併同時進行中的請求，完成即移除；寫入或切換身分不共用舊待用結果。不保存業務資料快取。聊天原有隱藏分頁暫停與錯誤退避保留。

## 驗證與容量測試

- [修改前基線](superpowers/plans/2026-12-19-login-performance-baseline.md)
- [本次驗收結果](superpowers/plans/2026-12-19-login-performance-results.md)
- `scripts/login-load-test.mjs`、`scripts/login-load-fixture.mjs`、`scripts/login-load-scenarios.mjs` 僅供一次性測試資料庫與 Docker 內部網路；不對正式主機使用真人帳號或大量授權。
- 測試驅動要求 `PERF_ISOLATED_FIXTURE=1`、`PGDATABASE=perf704_時間戳記`、`PGHOST=704-perf-db-時間戳記`、`PERF_REMOTE=1`、`PERF_WORK=/perf`、`PERF_API_URL=http://704-perf-api-時間戳記:7040`；未符合會拒絕執行。
- 在受保護暫存目錄以 `PERF_PREPARE=1 PERF_WORK=目錄 node scripts/login-load-test.mjs` 產生一次性測試金鑰；只掛載至測試服務。測試 API 載入 `--import /perf/preload.mjs`（由 login-load-fixture.mjs 複製），對外驗證均為替身；正式 API 不載入此檔。
- 使用全新空白資料庫，停用真寄信，設定測試 CAPTCHA／Firebase 公開設定，完成 API migration 後再執行 driver。driver 會建立 100 個虛構帳號並輸出 5／10／20／44 人、同 IP 與 80／100 請求的去識別化彙總。之後執行 scenarios 驗證檢修、取消與權限。
- 在記憶體較小主機須限制 CPU、監測可用記憶體並設低水位停止；沒有 memory cgroup 支援時，不能將 Node heap 限制當成容器 RSS 限制。
- 清理測試容器、網路、資料卷與測試金鑰，保留去識別化結果。真人挑戰、授權視窗與瀏覽器冷／暖啟動需另行少量人工驗收。

## 發布與回復

同步發布 Pages、API、Worker 與監測 Worker。API 必須可連到排程服務；沿用既有資料庫與附件掛載，升級前備份並演練還原。新版沒有改變業務資料格式。回復時使用部署腳本保留的原 API 容器與對應前端／Worker 版本；不要刪除正式資料庫或重新建立附件目錄。
