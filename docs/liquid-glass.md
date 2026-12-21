# Liquid Glass 修正說明（v0.57.1）

固定入口：https://easonlin2013927.github.io/704-class-system/

在「設定 → 個人化 → 系統風格」選擇 **Liquid Glass**，選擇「深色玻璃」或「亮色玻璃」後儲存。預設仍為曜石工作台，既有明暗設定沿用。

## 截圖問題與原因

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

光學互動程式只在選用 Liquid Glass 時載入，切回其他風格時完整移除事件及注入元素。設定儲存於伺服器帳號；前端 v0.57.1 沿用 API v0.57.0、Worker v0.56.0，無資料表或登入流程變更。

`node --test src/liquid-regression.test.mjs src/navigation-transition.test.mjs src/liquid-glass.test.mjs src/liquid-theme.test.mjs src/theme-controls.test.mjs` 驗證折射 DOM 層級、內容與預覽排除、切換清理、亮暗控制與選取動畫幾何；發布同時執行完整既有 CI、建置及四個入口資源檢查。

本次 Chrome 驗收連線仍回報 `Browser attachment requires a network policy`，因此 DOM 測試不能當作實機截圖、像素或跨瀏覽器視覺驗收。SVG backdrop 在不同瀏覽器仍可能採用一般模糊替代；降低透明度、高對比、forced-colors 與減少動態均有替代處理。不宣稱達成可量測的 95% 原生相似度。
