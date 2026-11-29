# 共用介面樣式來源

v0.44.0 將首次登入的主內容圓形效果改為全視窗斜向揭幕：空白遮幕使用三個 polygon 關鍵影格，在 650ms 內由左上退至右下。遮幕不複製畫面，完成、互動、切頁與減少動畫時均清理；卡片在揭幕結束後接續。收合按鈕維持左方同一位置，三條水平線以長度與位移播放 240ms 狀態動畫，取代原箭頭旋轉。

Liquid Glass 主題依 [Apple HIG 材質規範](https://developer.apple.com/design/human-interface-guidelines/materials) 與 [WWDC25 Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) 的層次原則自行撰寫。玻璃主要用於導覽與操作層，內容採可讀的標準材質；沒有移植 Apple 的原生渲染器、圖片或光學著色程式，也不宣稱百分比相同。

網頁材質以 [CSS backdrop-filter](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/backdrop-filter) 的模糊與飽和度、透光色層、邊緣高光及陰影組成，支援前綴、明暗模式、減少透明度與強制色彩降級。選中膠囊只保存位置與功能識別碼，以原生 Web Animations 移動，不截取或複製私人內容。新實作位於 `src/liquid-glass.css`、`src/navigation-motion.css` 與 `src/sidebar-nav.js`。

今天首頁沿用 code.xr 的分段進場方向：頂欄 220ms、側欄延後 30ms 並播放 360ms、主區延後 70ms 並播放 430ms，總長約 500ms，接續既有卡片進場。側欄收合採 240ms 尺寸與圖示過渡。動畫直接作用於現有介面，不複製私人畫面，不增加資料等待時間，快速換頁會清理舊動畫；手機導覽與減少動畫保留。

`code.xr` 補強沿用同一套原生動畫：啟動期間繪製既有 704 標誌，資料準備完成即進入工作台，不加固定等待。非同步卡片在同批資料抵達時依序進場，統計與科目平均只在實際數值改變時短暫上下切換。畫面與帳號各有獨立識別，相同資料重繪不重播；減少動畫時直接顯示結果。沒有加入影片中的素材、假統計或動畫依賴。

`src/uiverse-system.css` 與 `src/public-pages.css` 的元件樣式由本專案自行撰寫，使用原生 HTML/CSS 與既有主題變數。沒有新增 React、Tailwind 或其他元件依賴，也沒有移植下列作品的完整或實質程式碼。

2026-11-27 的視覺研究參考：

- [Input by alexruix](https://uiverse.io/alexruix/slippery-snail-18)：輸入框邊線與短時間的焦點轉換。保留現有可見標籤，沒有採用浮動標籤結構。
- [Button by adamgiebl](https://uiverse.io/adamgiebl/wise-moth-35)：按鈕表面層次與按壓回饋。以細邊線、內側微光與小陰影自行實作。
- [Switch by MuhammadHasann](https://uiverse.io/MuhammadHasann/nasty-moth-15)：原生 checkbox 與 label 控制的切換狀態。沿用專案現有 checkbox、label 與滑塊結構，沒有採用閃爍裝飾。

上述 Uiverse 作品各自標示 MIT License；其著作權屬於原作者。本次只參考互動技巧，沒有複製需要附帶授權聲明的實質程式碼。未來若移植作品程式碼，必須一併保留作品原始著作權與完整 MIT 授權文字。

預設黑白主題與其他可選主題共用元件行為。軟木留言牆、頒獎台金銀銅、主題預覽及登入供應商標誌保留原有配色。滑鼠懸停效果限定支援 hover 的裝置；減少動畫設定停用新增轉換。

後續動態補強亦由本專案自行撰寫：CSS 環形載入、按鈕高光與按壓深度、輸入框焦點內光。GitHub 專案按鈕重用既有 `github-logo.svg`。畫面切換使用 Web Animations API，依畫面識別碼決定是否播放；目前功能切換為 220ms 交叉淡入。

對話框透過共用 `openDialog`／`closeDialog` 控制 180ms 進退場，背景模糊由 0px 轉換到 5px；Escape 與 dialog 表單提交也保留退場動畫。刪除確認、成功圓圈勾勾及新增連結輸入窗沿用共用提示框，不依賴瀏覽器原生 confirm／prompt。這些元件延續 [Uiverse](https://uiverse.io/) 的短動畫、細邊線與狀態回饋方向，程式碼由本專案自行撰寫。

全站補強參考 Uiverse 的 [Buttons](https://uiverse.io/buttons)、[Inputs](https://uiverse.io/inputs)、[Checkboxes](https://uiverse.io/checkboxes)、[Switches](https://uiverse.io/switches)、[Cards](https://uiverse.io/cards)、[Loading UI](https://uiverse.io/ui/loading-ui) 與 [Tooltips](https://uiverse.io/ui/tooltip-ui) 分類，自行實作 `src/ui-motion.js` 與 `src/feature-motion.js`。前者負責共用進退場、忙碌狀態與控制項，後者負責依資料識別碼保留留言／聊天項目與功能動畫。原生日期、下拉選單與勾選形狀保留；僅為其周邊焦點與狀態增加動態，不使用假的進度、假已讀或尚未完成的成功回饋。

## v0.42.0 影片互動參考

使用者提供的 8 部影片僅作互動方式與節奏參考，程式碼由本專案自行撰寫於 `src/video-interactions.js`、`src/video-interactions.css` 與相關功能元件。未搬用影片、照片、背景、音樂或影片中的程式碼，未新增圖表或動畫套件。

- `Instagram.mp4`：管理操作的「⋮」選單、新增按鈕展開面板與搜尋面板；保留原按鈕、權限及 handlers，支援 Escape、外部點擊、鍵盤移焦與手機視窗邊界。
- `Video by ale.uiux.mp4`：按壓深度與按鈕形狀回饋。完成與失敗圖示依真實提交結果顯示，不以忙碌狀態結束推定成功。
- `Video by anside_design.mp4`：checkbox、複製、折疊與分頁等狀態回饋；沿用既有控制項，聊天複製實際寫入剪貼簿。
- `Video by chloemakesdesign.mp4`：細線、清楚留白的操作流程圖，用於帳號設定的授權流程說明，不杜撰統計或引入新圖表庫。
- `Video by code.xr.mp4`：真實登入載入標記後的工作台圓形揭幕（340ms）、卡片依序進場及功能切換交叉淡入（220ms）。只呈現實際資料；不搬用綠色背景、合成照片或循環假統計。
- `Video by codee_map.mp4`：OTP 的分格輸入視覺、貼上、焦點及送出狀態；實際使用 6 位驗證碼，不能以動畫取代後端驗證。
- `Video by figma.create.mp4`：環形、圓點與連線狀態的細線動態；僅用於真實等待或連線狀態，不把聊天輪詢當成對方正在輸入。
- `Video by ui_motion_prompts.mp4`：有實際階段的操作進度，用於 OTP 寄送、驗證與完成；不把單頁作業表單拆成多步驟，也不顯示假百分比。

上述互動維持黑白預設並相容 13 種主題、320px 手機版及減少動畫設定。登入揭幕與功能切換由實際畫面狀態觸發；輸入、輪詢及相同畫面刷新不重播。搜尋入口提供 Ctrl／Cmd + K，結果仍依伺服器權限篩選。
