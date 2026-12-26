# v0.59.0 登出工作階段修正與登入防護

- 修正 Cookie 恢復登入後登出未撤銷伺服器工作階段的問題。
- 所有登出均發出撤銷請求，新登入等待撤銷完成，保留既有身分切換防護。
- 未知帳號使用同一個受限密碼驗證佇列，降低回應時間探測帳號的風險。
- JSON 請求依位元組限制大小，合併後解碼 UTF-8；保留原有 400／413 與 256 KiB 上限。
- 驗證與正式 API 容器移除 Linux capabilities，啟用 no-new-privileges，並在 CI 檢查實際程序限制。

儲存庫與歷史 Release 仍公開；未啟用前端 Cloudflare 爬蟲封鎖，不能保證防止複製或截圖。
帳號與介面測試範圍見 [安全補強說明](https://github.com/easonlin2013927/704-class-system/blob/main/docs/security-hardening.md)。

更新前端與 API 至 v0.59.0，Worker 沿用 v0.56.0。

固定入口：https://easonlin2013927.github.io/704-class-system/
