# Liquid Glass 光學風格（v0.57.0）

固定入口：https://easonlin2013927.github.io/704-class-system/

開啟「設定 → 個人化 → 系統風格」，選擇原本的 **Liquid Glass** 卡片，再選「深色玻璃」或「亮色玻璃」，最後按「儲存系統風格」。這次直接覆蓋舊版，沒有增加重複風格；系統預設仍為「曜石工作台」。既有 Liquid Glass 帳號會使用新版深色材質。亮色選擇也儲存於伺服器帳號，不使用瀏覽器儲存作為資料庫。

## 材質與互動

- SVG `liquid-refraction` 使用兩層 fractal noise 和 scale 16 displacement；卡片與浮動面板的獨立邊緣層以 radial mask 限制折射範圍。
- 玻璃面使用 32px 模糊、飽和度、四層 inset 反射陰影與兩層環境陰影。玻璃表面不使用實線外框。
- 動態高彩度環境桌布、委派式游標追光，每個動畫影格最多更新一次。觸控不啟動游標追光。
- 膠囊按鈕、滑動的分段指示器、按壓伸展的開關、凹面輸入框、自訂選單外觀與檔案按鈕；range 保留瀏覽器的拖曳及鍵盤操作，更新玻璃填色比例。
- 彈窗保留原本的焦點管理與關閉行為，使用模糊遮罩和彈性進場。
- 切換風格不重建個人資料表單，因此未儲存暱稱等草稿不會遺失；返回其他風格會移除注入的 SVG、桌布、材質層和事件監聽。

## 載入與相容性

光學互動模組只在選用 Liquid Glass 時下載；明暗設定工具隨個人化功能載入。預設登入不預載這些互動程式。已渲染頁面更換、視窗尺寸或分段選項變更時重新對齊效果。

減少動態效果會停止背景動畫與追光。減少透明度、高對比和不支援 backdrop-filter 的瀏覽器使用實色替代材質；forced-colors 使用系統色與可見焦點。SVG backdrop 折射的支援程度依瀏覽器而異，模糊與反射光仍可獨立呈現。

`liquid-glass.md` 是本版的設計驗收規格。已實作其要求的光學與互動機制；「95%+」屬視覺目標，沒有客觀像素比對基準可證明百分比。本次 Chrome 實機視覺驗收因 Codex 桌面程式回報「Browser attachment requires a network policy」而受阻，不能將 DOM 測試宣稱為跨瀏覽器視覺驗收。

## 驗證方式

`node --test src/liquid-theme.test.mjs src/liquid-glass.test.mjs src/theme-controls.test.mjs` 驗證亮暗映射、預設回復、單一風格卡、草稿保留、DOM 重複注入防護、動態頁面、指示器、追光合併更新、減少動態及清理。

正式發布執行完整既有 CI、建置與各入口資源檢查。API 只擴充可儲存的主題識別值 `liquid-glass-light`，不變更資料表結構；Worker 沿用 v0.56.0。
