# v0.42.1 code.xr 工作台動態補強

- 啟動與恢復登入時繪製 704 線條標誌。資料準備完成即進入系統，不增加固定等待。
- 頁面揭幕後，非同步卡片依序進場；相同畫面與資料重繪不重播，帳號與畫面各有獨立識別。
- 今天管理統計與科目平均僅在真實數值改變時短暫上下切換，不產生假數字。
- 保留既有圓形揭幕、管理選單、快捷搜尋、OTP、對話框動畫、鍵盤操作及減少動畫設定。
- 本版只更新前端。若尚未更新 v0.42.0 API，仍須完成原 API 更新才能使用 OTP；真實郵件驗收仍由使用者完成。

## 固定入口

- [學生](https://easonlin2013927.github.io/704-class-system/student/)
- [教師](https://easonlin2013927.github.io/704-class-system/teacher/)
- [管理員](https://easonlin2013927.github.io/704-class-system/admin/)
- [API 與郵件更新說明](https://github.com/easonlin2013927/704-class-system/blob/main/docs/account-email.md)
