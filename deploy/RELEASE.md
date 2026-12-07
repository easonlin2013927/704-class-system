# v0.47.1 已簽署來源封裝與 API 部署修正

GitHub Actions 在測試成功後，為來源封裝 704-source.tar 產生 Sigstore 簽署的來源證明。API 更新驗證封裝內容、指定工作流程、main 分支、核准的來源提交與版本標籤，然後從該封裝建置映像。

這套流程取代 v0.47.0 未完成配置的人工 GPG 標籤要求。既有 v0.47.0 發布內容保留。主機需要新版 GitHub CLI，並須在執行部署的使用者環境完成 GitHub 登入。

驗證備份時使用驗證資料庫容器內的 pg_restore，避免要求主機另外安裝 PostgreSQL 用戶端。健康檢查確認 API 是否可用，外部登入設定另由實際登入驗收。

使用者已在主機完成完整資料庫與附件備份，並還原到獨立 PostgreSQL 18.6 網路。該次結果顯示帳號 44 筆、公告 1 筆、聊天訊息 28 筆。這是還原可讀性驗證，正式切換與真實 SMTP、Safari 附件仍待驗收。

固定入口 https://easonlin2013927.github.io/704-class-system/
部署方式見 deploy/README.md。
