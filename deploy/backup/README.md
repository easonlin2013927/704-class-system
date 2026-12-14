# 跨裝置加密備份與還原驗證

Firebase Spark 不能提供目前需要的 Cloud Storage for Firebase 備份空間；不要為此自動升級 Blaze。此實作由另一台 Windows 電腦透過已核對主機指紋的 SSH 從樹莓派拉取備份，再使用 restic 加密到使用者選定的目錄。OneDrive 目錄是選項，需另外確認容量與同步完成。

## 首次安裝

先決定備份位置；不可把唯一備份放在樹莓派原磁碟。先在樹莓派加入專用 SSH 公鑰，確認對應帳號可以執行 Docker，並從 Windows 執行 ssh 核對指紋。私鑰留在 Windows 使用者 .ssh，不能放入 GitHub、OneDrive 或備份包。安裝指令中的位址與帳號請替換。

~~~powershell
Set-Location -LiteralPath '你的704-class-system專案目錄'
$restic = & .\deploy\backup\Get-704Restic.ps1
& .\deploy\backup\Install-704Backup.ps1 -Repository '已同意的異地備份目錄\repository' -HostAddress '100.x.x.x' -SshUser '樹莓派使用者' -ResticExe $restic -HeartbeatSecretFile (Join-Path $env:LOCALAPPDATA '704-operations\heartbeat-token.xml')
~~~

安裝會立即執行首次真實備份與還原驗證，成功才建立每天 02:30 的 Windows 排程；登入中的電腦必須開機、連網且能連到樹莓派。錯過時間會於下次可用時補執行。每天產生新快照，不會自動刪除舊快照，請監測容量。

匯出前核對原外接硬碟 UUID、可寫狀態、來源及暫存空間；錯誤、shutdown 或唯讀時拒絕。短暫停止 api704，使完整 PostgreSQL dump 與附件保持一致，複製完成立即重啟 API；成功與一般錯誤退出都會執行重啟清理。斷電或 SIGKILL 無法保證清理，需人工確認 API。主機上另開無網路、無公開連接埠的 PostgreSQL 容器，使用原資料庫不可變映像還原 dump，核對六個主要資料表筆數與所有附件 SHA-256。驗證容器與專屬磁碟區完成後移除，不會刪正式容器或資料。

Windows 以二進位串流接收，使用 restic 加密，再讀回檢查所有資料、還原該快照及比對原始包雜湊。明文暫存只在受保護的專屬工作目錄，結束時清理。備份包包含完整資料庫、附件及 API 環境設定，後者含秘密；不要解密到共用目錄或回傳給 Issue。

restic 密碼由 DPAPI 保護，復原金鑰另存 LOCALAPPDATA/704-operations/backup-recovery-key.txt。請將復原金鑰另存離線安全處；不要只依賴同一台 Windows 的 DPAPI，電腦毀損後會無法解密。遺失金鑰無法復原。

「已完成還原驗證」表示樹莓派資料庫還原及 Windows 加密包讀回驗證成功，**不代表已驗證 OneDrive 雲端副本**。使用 OneDrive 時，須確認沒有同步錯誤、檔案已上傳；重要版本應另外從 OneDrive 網站下載到另一個受保護目錄再用 restic check / restore 驗證。未完成雲端同步前，只能稱 Windows 跨裝置副本。

## 手動執行與檢查

~~~powershell
& (Join-Path $env:LOCALAPPDATA '704-operations\agent\Invoke-704Backup.ps1') -ConfigPath (Join-Path $env:LOCALAPPDATA '704-operations\backup-config.json')
Get-ScheduledTaskInfo -TaskName '704-System-Verified-Backup'
Get-Content -LiteralPath (Join-Path $env:LOCALAPPDATA '704-operations\last-verified.json')
~~~

失敗只回報固定診斷碼；原始輸出留在私有工作紀錄，不能貼上含秘密的完整檔案。監測開關只控制是否通知，不停止 Windows 工作排程。

## 災難復原

先保留故障硬碟及現有資料，不覆寫正式資料。從異地取回整份 restic repository 與另外保存的復原金鑰。在受保護的離線工作目錄輸入金鑰到 RESTIC_PASSWORD（只限目前程序），設定 RESTIC_REPOSITORY，執行 restic snapshots、restic check --read-data、restic restore 快照ID --target 私有空目錄，之後清除程序中的密碼。還原出 snapshot.tar 後，先列出成員再解包；執行 sha256sum --check SHA256SUMS。

以相同 PostgreSQL 主版本建立全新隔離容器及空磁碟區，透過 pg_restore --exit-on-error --single-transaction --no-owner --no-privileges 還原 database.dump。先核對 counts.json 中六表筆數，再解壓 uploads.tar.gz 並以 files.sha256 核對附件。請勿直接解壓進正式附件目錄。以 api-environment.json 重新建立受保護的環境檔，先停用寄信、背景通知與外部整合；使用備份記錄的 API 版本在隔離環境驗證登入、公告及附件。驗證無誤後才安排正式切換，保留舊資料以便回復，切換後重設可能外洩的憑證。這份備份不包含整台作業系統、Cloudflare 設定與 DNS；這些須依部署文件重新建立。

Linux CI 會實際啟停測試 API、dump/restore PostgreSQL、核對附件、驗證錯盤拒絕與出錯重啟；Windows CI 會實際執行 DPAPI、二進位傳輸及 restic 加密讀回還原。CI 使用合成資料，不代替正式資料首次驗證。

Firebase 方案依據：[官方 Cloud Storage 方案變更說明](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)。
