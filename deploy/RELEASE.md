# v0.54.2 寄信拒絕原因與重試上限

管理員測試郵件頁和 Excel 新增遮蔽信箱、連結、IP、已知憑證與疑似 token 後的 SMTP 服務回應摘要，不保存 AUTH 回應。舊紀錄無法還原已丟棄的文字。

一般 SMTP 5xx 拒絕立即停止重試；暫時性錯誤最多嘗試三次。明確每日額度或收件者限制分別延後 24 小時或 1 小時，同樣有三次上限。升級前超過上限的任務會在下一次原有排程失敗後停止，成功任務不重送。不另建立群寄測試。

管理員頁及 Wiki 明確區分 SMTP 提交遭拒與已寄出後退信，不再僅依 550／5.7.1 判定學校擋信。驗證涵蓋回應遮蔽、AUTH 隱藏、額度分類、實際寄信工作狀態、Excel、按鈕及帳號安全流程。

更新 Pages 和 API；保留既有 AgentMail 設定和通知開關。

管理員入口：https://easonlin2013927.github.io/704-class-system/admin/
寄信診斷：https://github.com/easonlin2013927/704-class-system/wiki/Mail-Delivery-Diagnostics
