# 網站與原始碼保護（v0.58.1）

官方固定入口：https://easonlin2013927.github.io/704-class-system/

## v0.58.1 原始碼內的意願標示

所有正式 HTML 頁面的 `</head>` 前加入 `704-AI-PREFERENCE` 中英雙語
HTML 註解，請 AI 不要進入、擷取、分析、複製或用於訓練。包含根入口、
四角色入口、介紹、隱私權、服務條款、驗證／重設頁與 404 頁。
以瀏覽器「檢視網頁原始碼」搜尋 `704-AI-PREFERENCE` 即可看到；註解
不會出現在可見頁面，也不新增攔截、驗證、追蹤或權限邏輯。
這只是偏好標示，不是標準化的 AI 禁入機制，也不保證任何 AI 會遵守。
由共用建置函式加入，不依賴對每個入口手動重複貼上。

## 本版已實作

- 根目錄 `LICENSE` 明確採專有、保留權利聲明，並非開源授權；根套件以
  `license: UNLICENSED` 標示。只適用權利人擁有的內容，不取代第三方條款、
  使用者內容、依法允許的用途或已有效授出的權利。不宣稱條款能保證防抄襲。
- 官方站發布 `LICENSE.txt`、`NOTICE.txt`，服務條款提供固定連結。
  JavaScript 與 CSS 建置產物加入權利提示；第三方 bundled legal comments
  及 DOMPurify、Firebase、Octicons 完整授權仍保留。
- `scripts/site-publish-policy.mjs` 明列 `/src` 可發布的 12 個運作資源：圖示、
  登入供應商標誌、四角色 manifest、軟木圖片及公開頁 CSS。不再遞迴發布
  `src`；未打包 JavaScript、測試與其他原始樣式不再從正式站提供。
- 建置明確關閉 source maps。正式站所需的最小化 JavaScript/CSS 仍必須
  傳送到使用者裝置，因此仍可被閱讀、分析或截圖。
- HTML 提供 `noindex,nofollow,nosnippet,noimageindex` 搜尋偏好，包括四入口、
  介紹、政策、條款、驗證與 404 頁。這會降低遵守規則的搜尋引擎曝光，
  不是機器人封鎖、登入驗證或立即移除已存在的索引。
- Release 及 Pages 上傳前均執行發布檔案檢查：禁止原始模組、測試、source
  maps 及私人目錄混入產物，同時確認四入口、公開頁、PWA 圖示及授權連結可用。
- 未修改帳號權限、登入供應商、reCAPTCHA、後端資料或預設外觀。
- 開發測試工具 `linkedom` 的 `htmlparser2` 以限定 override 更新至 11.0.0，
  使用含修補的 `domutils` 4.1.2，排除舊版解析工具的拒絕服務風險。
  override 只套用在 linkedom；需使用專案既定的 Node.js 22，並以完整測試
  確認 DOM 相容性。CI 的根目錄 audit 改為同時掃描開發依賴。

## 仍存在的公開入口

GitHub 儲存庫、歷史提交、Wiki、Release 及 `704-source.tar` 目前仍公開。
移除 Pages 上的原始檔不能隱藏這些副本，也不會刪除他人已保存的檔案。
GitHub 公開儲存庫的平台查看與 fork 權利仍依平台條款適用；`LICENSE` 不
宣稱可以撤回已有效授出的權利。現有根目錄在本版之前沒有授權檔，但這不
等於確認每個歷史檔案都沒有其他授權或其他權利人。

API 原有登入身分及角色權限才是資料存取邊界；CORS、隱藏按鈕、公開
Firebase 設定、壓縮程式碼或前端來源比對都不能代替伺服器授權。
這輪沒有進行全面 API 滲透測試，也不宣稱已證明所有端點沒有漏洞。

## 後續較強的保護與相依條件

1. **讓原始碼改為私人**：先確認 GitHub 帳號方案是否支援私人儲存庫的
   Pages，或移轉靜態主機。必須同時安排公開 Wiki、錯誤碼連結、Issue
   回報及 Release 原始碼下載的去向；直接改私人可能使既有流程失效。
   本版沒有改變儲存庫可見性，也沒有刪除歷史 Release。
2. **讓前端經過可管理的 Cloudflare 網域**：目前 `github.io` 前端不受
   API Worker 的 Cloudflare 網域政策保護。需要先選定前端正式網域，
   再處理 Firebase 授權網域、OAuth 回呼、reCAPTCHA、CORS、PWA 及固定入口。
   不能只在 API 開啟選項，就聲稱已擋住前端的 AI 抓取。
3. **啟用邊緣爬蟲政策與針對性速率限制**：先觀察再限制已知爬蟲及明顯
   異常流量，避免全班共用校園 IP 時被誤擋。仍無法辨認或阻止所有自動化
   瀏覽器、人工截圖及重新實作。

本版沒有在 `/704-class-system/robots.txt` 放置假裝全站生效的規則；爬蟲
會讀取網域根 `/robots.txt`，而專案 Pages 的子路徑不是該網域根。
也沒有加入禁止右鍵、鍵盤、選取文字、前端假權限或全站強制人機挑戰。

## 驗證與官方參考

`node --test scripts/site-protection.test.mjs` 在 `npm run build` 後執行，
驗證的是實際部署產物，不代表瀏覽器畫面或第三方爬蟲已遵守規則。

- [GitHub 授權說明](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository)
- [GitHub Pages 支援的可見性與方案](https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages)
- [Google robots meta 與索引偏好](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag)
- [Google robots.txt 的限制](https://developers.google.com/search/docs/crawling-indexing/robots/intro)
- [Cloudflare AI 爬蟲政策](https://developers.cloudflare.com/bots/additional-configurations/block-ai-bots/)
- [domutils 安全修補說明](https://github.com/advisories/GHSA-42h4-gpjh-8xhf)
- [htmlparser2 11 的相容性變更](https://github.com/fb55/htmlparser2/releases/tag/v11.0.0)
