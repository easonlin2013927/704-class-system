# v0.44.1 恢復頂端跑馬公告

- 恢復登入入口與登入後頁面的公告循環捲動，非同步取得公告與切換畫面後也會播放。
- 滑鼠停留、鍵盤聚焦時暫停；離開後繼續。
- 減少動畫時完整換行顯示，長公告不截斷，保留 HTML 跳脫及手機版配置。

本版僅更新前端，API 與 Worker 不需更新；既有 API v0.44.0 的部署需求不變。

## 固定入口

- [學生](https://easonlin2013927.github.io/704-class-system/student/)
- [教師](https://easonlin2013927.github.io/704-class-system/teacher/)
- [管理員](https://easonlin2013927.github.io/704-class-system/admin/)
