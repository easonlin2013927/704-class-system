# 網站載入與集中登入效能 Implementation Plan

執行狀態（2026-12-19）：使用者已授權全部實作；程式、隔離負載及獨立審查修復完成，完整 CI 已成功。最終容量依量測調整為 16／2／48／10 秒，另加 API 全流程 12 秒截止。實際結果、未能進行的真人瀏覽器驗收與保留限制見 [驗收報告](2026-12-19-login-performance-results.md)。以下保留原計畫與檢查清單作為規劃紀錄。

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans for native execution, or superpowers:subagent-driven-development only if the user selects that execution method. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 減少登入前不必要下載與等待，讓集中登入有界限地排隊，保持驗證、維護與權限行為正確。

**Architecture:** 保留 GitHub Pages、Cloudflare、Firebase、現有 reCAPTCHA 與單一樹莓派。先建立量測，解開維護狀態讀取與外部監測慢 I/O 的耦合，再拆分前端載入、改善登入準備與加入主機容量控制。超出實測能力時明確退讓，不用盲目增大連線池或減弱驗證換取速度。

**Tech Stack:** Node.js、PostgreSQL／pg、Cloudflare Workers／Durable Objects、Firebase Auth、reCAPTCHA v2、esbuild。

**Spec:** [需求與現況證據](2026-12-19-login-performance-spec.md)

## Global Constraints

- 本文件是待審規劃；使用者確認之前不實作、不部署、不壓測正式環境。
- 密碼雜湊與完整驗證不降級；三個提供商的綁定及角色判斷維持原有安全行為。
- 維護狀態不是一般可過期的效能快取；已排隊登入仍須在開始處理與建立工作階段前檢查有效維護限制。
- 第一輪不更換 CAPTCHA 供應商，不新增付費方案，不承諾第三方挑戰／授權的完成時間。
- 不用正式學生帳號做壓測；不輸出帳密、token、完整個資或郵件內容。
- 實作階段每個可發布版本須完成相關檢查、提交、推送、對應部署與 Release；測試未過或外部條件受阻不得聲稱完成。

## Review Focus

- 校園同一 IP 的 44 個不同帳號，不能因正常集中登入被當成同一帳號暴力嘗試；同時仍需總量與惡意嘗試限制（Task 4）。
- OAuth 選帳號／同意畫面停留過久，使 CAPTCHA 過期；只重做必要步驟，不能略過任一驗證（Task 3）。
- 檢修在排隊途中或第三方視窗期間啟用，非管理員必須被擋下（Task 2、4）。
- 多個分頁／裝置取消、離線或重複點擊，不能留下無限等待、重複工作階段或跨帳號共用狀態（Task 3、4）。
- SMTP／監測慢回應及快取更新失敗，不可拖住登入準備或把健康網站誤判成無網路（Task 2、5）。

## 建議驗收範圍

以 Chrome 桌面與一種實際手機瀏覽器，測冷載入、暖載入、一般與慢速網路；分別量測帳密及三種提供商。

初步目標是一般網路登入表單約 3 秒內可操作、SDK 就緒 P95 約 5 秒內、非尖峰後端登入 P95 約 2 秒內；這些是待基線確認的工程目標，不是第三方服務承諾。第一階段基線若顯示目標不可控，先提出調整證據，不偽報達標。

集中登入測試階梯為 5、10、20、44 個不同測試帳號，再以 80、100 個請求驗證過載保護。44 人測試需零串帳、零錯誤授權、無程序退出／OOM，健康檢查與一般已登入 API 可回應；有效登入不因共用 IP 被誤封。完成時間、忙碌比例、P50／P95／P99、記憶體與 DB 等待均納入報告，目標尖峰登入 P95 ≤10 秒，若未達則調整容量或提出主機升級選項。

### Task 1: 建立登入與頁面載入基線

**Files:** 新增 `src/login-performance.js`、`server/login-observability.mjs`；修改 `src/login-preparation.js`、`src/firebase-auth.js`、`server/index.mjs`；測試 `src/login-performance.test.mjs`、`server/login-observability.test.mjs`。

**Interfaces:** `markLoginStage(name, durationMs)` 只接受預先列出的階段名稱與耗時；`withLoginSpan(stage, action)` 在 finally 完成計時，錯誤原樣傳遞，不回傳或記錄 action 的內容。後端登入指標只有管理員可讀。

- [ ] 寫失敗測試：成功／取消／逾時都有耗時且無 token、帳號、密碼；請求 ID 不可串成不同使用者資料。
- [ ] 執行 `node --test src/login-performance.test.mjs server/login-observability.test.mjs` 確認失敗，再加入最小計時實作。
- [ ] 記錄下載／解析、公開設定、CAPTCHA SDK、挑戰、Firebase SDK、提供商視窗、後端交換、權限及登入後首頁等階段，分冷／暖載入。
- [ ] 收集 event-loop 延遲、CPU、RSS、DB pool waitingCount、登入作用中／排隊數及拒絕數；不要只看整段登入秒數。
- [ ] 跑測試、產出基線並提交；後續效能變更與此基線對照。

### Task 2: 讓維護狀態讀取不等待監測或寄信

**Files:** 修改 `deploy/monitor/index.mjs`、`deploy/worker/operations.mjs`；新增 `deploy/monitor/concurrency.test.mjs`，擴充 `deploy/monitor/control.test.mjs`、`deploy/worker/operations.test.mjs`。

**Interfaces:** `/schedule` 的回應格式不變；設定只回傳已提交狀態。初始化可用 blockConcurrencyWhile，但外部 SMTP／探測不持有整個物件的長時間阻擋；短狀態更新採原子提交，外部工作以唯一事件 ID 領取與結算。

- [ ] 寫失敗測試：延遲探測或 SMTP 時，並行 `/schedule` 仍能取得正確設定；同時更新排程不遺失、不發出重複事件通知。
- [ ] 跑 `node --test deploy/monitor/concurrency.test.mjs deploy/monitor/control.test.mjs deploy/worker/operations.test.mjs`，確認重現後拆開慢 I/O 與短狀態操作。
- [ ] 保留維護開始／結束邊界、手動檢修優先與非管理員阻擋；不以放寬或長時間快取檢修狀態換取速度。
- [ ] 模擬 DO 重啟、SMTP 結果不明、設定競態和服務失聯；不使用正式通知信驗證。
- [ ] 測試通過後分階段發布；確認登入前準備延遲與故障通知行為後再進下一階段。

### Task 3: 精簡登入頁與三個提供商的準備流程

**Files:** 修改 `scripts/build.mjs`、`package.json`、`package-lock.json`、`src/main.js`、`src/login-preparation.js`、`src/login-captcha.js`、`src/firebase-auth.js`；新增 `src/login-features.js` 作登入後功能載入邊界；擴充對應 login、firebase、portal-build 測試。

**Interfaces:** 保留 `prepareLogin`、`mountLoginCaptcha`、`mountProviderLogin` 的呼叫契約；共享準備只屬於相同設定的 SDK，不共享帳號、token 或登入結果。登入後功能由 `loadLoginFeatures()` 回傳既有功能模組，依既有權限使用。

- [ ] 寫失敗測試：非管理員檢修時零第三方驗證請求、三個按鈕只初始化一次 SDK、取消後可重試、重渲染不重建已有效的準備工作。
- [ ] 跑現有 `src/login-preparation.test.mjs`、`src/login-captcha.test.mjs`、`src/login-flow.test.mjs`、`src/firebase-auth.test.mjs`，補足案例再修改。
- [ ] 調整 main.js 功能邊界，登入前不先下載成績、聊天、備份、管理員操作等模組；Firebase 官方固定版本 SDK 改為同來源獨立快取 chunk，評估實際壓縮傳輸大小，不照原始檔大小報成下載量。
- [ ] 保留並利用現有 async／preconnect／共享 Promise；維護允許後盡早準備。公開設定可去重或短快取，維護、登入、工作階段與權限不快取。只有量測證實需要時才合併準備 API，維持舊入口相容。
- [ ] 正確區分挑戰未就緒、過期、取消與網路錯誤；OAuth 授權已完成但人機驗證過期時，設計只重做必要驗證的流程，最後仍完整驗證兩份證明。彈窗須由使用者點擊直接開啟，保留選帳號。
- [ ] `npm run build` 後跑建置資源、入口、離線與以上登入測試；比較下載、SDK ready 及第一個可操作畫面的變化，再提交發布。

### Task 4: 集中登入的有界排隊與公平限流

**Files:** 新增 `server/login-admission.mjs` 與測試；修改 `server/index.mjs`、`server/login-limits.mjs`、`src/cloud.js`、`src/firebase-auth.js`、`src/login-captcha.js`、`src/system-errors.js`；擴充登入與檢修測試。

**Interfaces:** `createLoginAdmission({maxActive,maxQueued,maxWaitMs})` 產生可取消的 `run(action,{signal})`，成功／失敗／取消都釋放名額；忙碌為 `503 LOGIN_BUSY` 附 `Retry-After`，惡意嘗試仍為 `429`。前端將 `LOGIN_BUSY` 視為區域訊息，不觸發無網路全頁。

- [ ] 先寫測試：不同帳號公平排隊、排隊滿／過期／中斷可釋放、同一按鈕不可重送、成功後不重播、檢修期間不授權。
- [ ] 壓測起始參數：最多 8 個登入流程、最多 2 個密碼驗證工作同時執行、最多 48 個等待、排隊最長 10 秒；這是測試起點，須依 RSS／延遲調整，不直接宣稱能支撐 44 人。
- [ ] 先作格式／大小／來源等便宜檢查，再進入昂貴工作；密碼運算成本不變，不盲目提高 libuv 工作數或 PostgreSQL pool。
- [ ] 將帳號錯誤限制、來源濫用限制及容量排隊分層。保留防爆破與來源總量保護，同校 IP 的有效不同帳號不能因既有 80 次硬限制而全班誤封；具體門檻需由有效／惡意混合測試決定。
- [ ] 將帳密與三個提供商登入納入同一容量政策，排隊後、建立 session 前再檢查有效維護與帳號狀態。跨 Worker、API 的逾時需一致，避免前端已判斷失敗而伺服器繼續建立登入。
- [ ] POST 不作一般自動重送；明確忙碌才顯示倒數／重試，重新取得仍有效的驗證。公開 GET 的重試採上限與隨機退避，不讓所有客戶端同秒重打。
- [ ] 跑 `node --test server/login-admission.test.mjs server/login-limits.test.mjs server/maintenance.test.mjs src/login-flow.test.mjs src/system-failure.test.mjs`；通過後提交、灰度發布並觀察一般 API。

### Task 5: 全站操作與登入後請求調度

**Files:** 修改 `src/cloud.js`、`src/main.js`、`src/school.js`、`src/chat.js`、`src/ui-motion.js`、`scripts/build.mjs`、`service-worker.js`；查詢優化限量測證實有關的 `server/school.mjs`、`server/today.mjs`、`server/classroom.mjs`；新增 `src/request-scheduling.test.mjs`，擴充建置與全站相關測試。

**Interfaces:** 公開設定與同一使用者相同 GET 可作短期 in-flight 合併；不能跨帳號共用結果。寫入仍只送一次，登出／切換帳號清除相關待用資料。

- [ ] 寫失敗測試：切換使用者、離頁、寫入後重讀不拿舊資料；多個相同讀取合併，但不同帳號不共用。
- [ ] 登入後先載權限與必要首頁，其他資料分階段載入；避免 render 一次拉取整站。僅在可見頁面執行需要的輪詢，背景頁降低頻率，保留必要通知語意。
- [ ] 依 Task 1 指標決定慢查詢的索引／查詢合併，先用 EXPLAIN 在資料副本驗證，不假設所有問題都靠加索引或提高 DB 連線數解決。
- [ ] 控制動畫與反覆 DOM 更新，不用純粹縮短畫面延遲掩蓋真實等待。保留新版 Service Worker 的版本一致與離線回復測試。
- [ ] 跑 `node --test src/request-scheduling.test.mjs scripts/portal-build.test.mjs scripts/system-fallback.test.mjs` 及受影響功能測試，對照基線後提交發布。

### Task 6: 隔離壓測、容量決策與部署回復

**Files:** 新增 `scripts/login-load-test.mjs`、`scripts/login-load-test.test.mjs`、`docs/login-performance.md`；依需要更新 `deploy/update-api.sh`、錯誤碼 Wiki 與 Release 文件。

**Interfaces:** 壓測工具只允許明確的測試 URL 與測試帳號檔，不接受正式主機作預設；輸出去識別化階段耗時、成功／忙碌／錯誤數、CPU／RSS／DB 等待。

- [ ] 寫工具防誤測試，拒絕正式預設 URL、無上限請求或缺少測試資料；以測試 token／模擬供應商驗證後端，不自動解真人 CAPTCHA。
- [ ] 執行 5／10／20／44、過載 80／100、同 IP、慢第三方、監測寄信卡住、檢修切換、斷線取消及重複分頁情境。
- [ ] 與 Task 1 比較並確認需求驗收；第三方真人授權分開少量人工驗證，不能將 mock 結果寫成 Google／GitHub／Microsoft 實測速度。
- [ ] 未達容量目標時先調整排程與背景工作；若主機確實不足，提出較大記憶體主機／VPS 選項及成本，由使用者決定。多容器擴展前必須解決郵件排程重複執行與附件共用，不直接複製 api704。
- [ ] 完成必要備份、測試、提交、推送、對應 Pages／API／Worker 部署、Release 與 Wiki；任一階段指標退步可獨立回復，保留原入口及帳號資料。

## 建議順序與待審決策

建議先做 Task 1–2，確認真正等待來源，再做 Task 3–4，最後 Task 5–6。這是同一目標的分階段交付，不是一次重寫整站。

預設保留 reCAPTCHA。若基線顯示主要時間確實花在 Google 挑戰與地區網路，另提交 Cloudflare Turnstile 的比較方案；它需要重新整合前後端驗證及測試，不保證任何網路都更快，未獲同意不更換。

建議採 native：由主代理在本對話逐階段實作、依驗收數據決定下一步。若使用者希望每階段加上獨立審查，可選 subagent-driven；本次規劃未派子代理，未進入實作。

## 參考資料

- [Google reCAPTCHA 載入建議](https://developers.google.com/recaptcha/docs/loading)：非同步、提早載入與 preconnect；本專案已具備部分措施。
- [Firebase Auth 依賴調整](https://firebase.google.com/docs/auth/web/custom-dependencies)：按實際需要載入官方 SDK 依賴，不能省略必需的彈窗解析器。
- [node-postgres Pool 指標](https://node-postgres.com/apis/pool)：pool.waitingCount、容量與逾時。
- [Cloudflare Durable Object blockConcurrencyWhile](https://developers.cloudflare.com/durable-objects/api/state/#blockconcurrencywhile)：避免把整段慢外部 I/O 放進長時間阻擋。
