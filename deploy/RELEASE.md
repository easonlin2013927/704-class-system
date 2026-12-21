# v0.57.3 設定分類列排版修正

- 設定入口分類改用獨立元件，移除對舊 sticky 分頁類別的依賴。
- 明確限制實體 top、relative 及無 transform 的定位，保留分類列高度與標題間距。
- 保留 Liquid Glass 單一選取指示器、分類事件及各角色可見性。
- 新增實際分類 HTML 與完整建置 CSS 的排版契約檢查；測試不等同於瀏覽器視覺驗收。

僅更新前端，API 沿用 v0.57.0、Worker 沿用 v0.56.0。Chrome 畫面驗收連線仍受桌面程式網路政策阻擋。

[修正與驗證限制](https://github.com/easonlin2013927/704-class-system/blob/main/docs/liquid-glass.md)

固定入口：https://easonlin2013927.github.io/704-class-system/
