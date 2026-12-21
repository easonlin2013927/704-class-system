# Liquid Glass 修正說明（v0.57.3）

固定入口：https://easonlin2013927.github.io/704-class-system/

在「設定 → 個人化 → 系統風格」選擇 **Liquid Glass**，選擇「深色玻璃」或「亮色玻璃」後儲存。預設仍為曜石工作台，既有明暗設定沿用。

## 截圖問題與原因

v0.57.3 處理分類列仍遮住標題的追加回報。設定入口改用獨立的 `settings-categories`，不再共用其他課務工具的 sticky `settings-tabs`。元件在正常文件流保留高度，明確指定實體 `top:0`、relative 與無 transform 的定位契約，並保留分類列與標題的間距。亮暗主題與玻璃引擎都使用同一個元件；角色分類可見性及按鈕事件保持原本邏輯。

前一版檢查線上 CSS 是否含有 inset 重設，無法證明實際畫面沒有重疊。本次新增 `scripts/settings-layout.test.mjs`：以實際 settingsTabs 輸出檢查角色分類，再解析完整建置 CSS，確認深／亮玻璃模式的明確定位約束，以及元件不再匹配舊分頁類別。這是排版契約檢查，仍不等同於瀏覽器像素或幾何驗收。

v0.57.2 針對新增截圖處理兩個來源：設定分頁雖改成 relative，仍繼承 sticky 的 `top`，因此視覺位置向下偏移而覆蓋標題；一般導覽會重建整個工作台、將主內容從 25% 透明度淡入，且新玻璃節點等到下一動畫幀才套材質，合起來造成閃爍。

分頁現在清除所有 inset、維持正常文件流並保留標題間距。一般導覽取消整頁透明度動畫，標記內容為 stable 以避免卡片另做入場淡入；初次登入仍保留原入場效果。學校功能間只替換 main，保留頂端列與側欄；帳號、權限、姓名或常用功能等改變時仍重新建立，防止舊介面跨帳號沿用。首次資料或設定模組載入留在內容區，錯誤仍可重試或返回今天，保留原本的過期回應防護。

主要渲染後同步套用玻璃材質，動態新增節點改用合併的微任務，在下一次繪製前完成。灰階填色降低為深色 36%／亮色 46%，模糊降低為 18px，保留 2px 窄邊折射與四層反射光，並以柔和灰階環境光增加通透層次。

使用者提供的兩張截圖顯示文字重影、強烈藍紫色和風格卡片的巨大圓弧。原實作將折射覆蓋層放在內容之後、`z-index:2`，使 backdrop-filter 取樣到已繪製文字。百分比 radial mask 也未能在長方形面板保留固定寬度邊框，配合 scale 16 位移造成大量扭曲。

另外，一般按鈕規則中 `:is()` 的選擇器權重蓋過卡片圓角，讓預覽卡片變成膠囊；所有側欄列都有獨立的玻璃填色與陰影，使共用選取指示器失去作用。高彩度背景與 200% 飽和度則放大了額外色偏。

## 修正方式與設計依據

1. **玻璃與內容分層**：導覽列、側欄、工具列、彈窗及浮動選單使用 regular 類型的透明灰色材質；公告、設定表單、資料表與預覽卡片使用清晰的一般材質。[Apple Materials 指南](https://developer.apple.com/design/human-interface-guidelines/materials) 建議將 Liquid Glass 保留在導覽／控制層，內容層使用 standard materials。
2. **文字不進入折射取樣**：折射元素改為第一個子元素、`z-index:-1`，以固定 2px padding 和排除中央的 mask-composite 限定窄邊緣；位移降為 2px，加入雜訊平滑。保留四層柔和 inset 邊光與低強度游標追光，取消文字陰影。[網頁 CSS／SVG 實作分析](https://atlaspuplabs.com/blog/liquid-glass-but-in-css) 說明背景折射、模糊及反射光需各自處理，並指出瀏覽器支援差異。
3. **中性灰色**：移除藍紫青裝飾光暈、彩色主要按鈕及選取填色，濾鏡飽和度回到 100%。保留深／亮兩種灰階材質。使用者自行上傳的桌布保持原樣；其他風格的預覽仍呈現各自配色。
4. **單一側欄選取膠囊**：未選取的列融入側欄，選取指示器從上一位置移到新位置，以三段關鍵影格做有限伸展並在 420ms 內收斂。快速切換由目前的可見位置接續；不從螢幕外飛入；減少動態時直接定位。這是對 [Apple matchedGeometry／glassEffectID 說明](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views) 的網頁近似，並非呼叫原生 SwiftUI 材質引擎。
5. **避免玻璃疊玻璃**：側欄列與頂端按鈕不再各套一層折射。這符合 [WWDC25 Meet Liquid Glass](https://developer.apple.com/videos/play/wwdc2025/219/) 對材質層級與可讀性的建議。

本次使用者「不要額外顏色、透明灰色」及修正顯示問題的最新要求，優先於根目錄 `liquid-glass.md` 先前要求所有內容都玻璃化、高彩度背景及大範圍折射的規定。

## 載入、驗證與限制

光學互動程式只在選用 Liquid Glass 時載入，切回其他風格時完整移除事件及注入元素。設定儲存於伺服器帳號；前端 v0.57.3 沿用 API v0.57.0、Worker v0.56.0，無資料表或登入流程變更。

`node --test src/liquid-regression.test.mjs src/navigation-transition.test.mjs src/liquid-glass.test.mjs src/liquid-theme.test.mjs src/theme-controls.test.mjs` 驗證折射 DOM 層級、內容與預覽排除、切換清理、亮暗控制與選取動畫幾何；發布同時執行完整既有 CI、建置及四個入口資源檢查。

`node --test src/view-stability.test.mjs src/school-shell.test.mjs src/deferred-view.test.mjs` 另驗證一般導覽不做整頁淡入、同路由重畫穩定、導覽節點及事件保留、跨帳號重建與局部載入。DOM 測試不能驗證實際玻璃渲染或畫面是否有可見閃爍。

本次 Chrome 驗收連線仍回報 `Browser attachment requires a network policy`，因此 DOM 測試不能當作實機截圖、像素或跨瀏覽器視覺驗收。SVG backdrop 在不同瀏覽器仍可能採用一般模糊替代；降低透明度、高對比、forced-colors 與減少動態均有替代處理。不宣稱達成可量測的 95% 原生相似度。
