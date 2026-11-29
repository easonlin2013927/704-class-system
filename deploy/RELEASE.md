# v0.44.0 Liquid Glass 與導覽動態

- 新增可選 Liquid Glass 主題，依 Apple 官方材質層次設計玻璃導覽與操作層，內容維持清晰底色。保留原本十三種風格與黑白預設。
- 選單切換使用 220ms 移動高亮，支援快速連續切換、鍵盤、手機、側欄收合及減少動畫；相同項目更新不重播。
- 登入以 650ms 全畫面斜向揭幕，從左上展開到右下；操作、切頁與減少動畫時均清理，不複製私人畫面。
- 側欄改為固定左上三條線按鈕，含內容捲動時的位置保持及線長／位移狀態動畫。
- 修正手機頁首換行、卡片對齊、強制色彩高亮，以及早到偏好更新可能遺失首次點擊的情況。

## API 更新

新主題儲存需要 API v0.44.0，由使用者執行既有更新腳本並確認 DEPLOY_OK v0.44.0。Worker 無新更新需求。前端發布不代表主機或實際郵件驗收已完成。

[API 更新方式](https://github.com/easonlin2013927/704-class-system/blob/main/docs/account-email.md#更新-api)

## 固定入口

- [學生](https://easonlin2013927.github.io/704-class-system/student/)
- [教師](https://easonlin2013927.github.io/704-class-system/teacher/)
- [管理員](https://easonlin2013927.github.io/704-class-system/admin/)
