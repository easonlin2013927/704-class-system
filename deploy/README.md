# 1Panel 部署（自架 PostgreSQL）

cloudflared 直接運行在同一台主機時適用下列步驟。系統提供學生、教師、小老師與管理員入口。升級前請依版本說明檢查前端、API 與 Worker 的相容性。

## 1. 準備原始碼

在主機選一個專用目錄下載本 repository，保留 server 與 deploy 的相對位置。若 repository 私人，使用自己的 GitHub 權限下載，不要將 token 放入網址或設定檔。

## 2. 填寫主機端環境設定

複製 deploy/.env.example 為 deploy/.env，僅在主機上修改：

- PGHOST：PostgreSQL 容器名稱。
- PGPORT：容器內部埠，通常為 5432。
- PGDATABASE、PGUSER：已建立的專用資料庫與使用者。
- PGPASSWORD：該使用者的密碼。
- DB_NETWORK：PostgreSQL 所連接的 Docker 網路名稱。
- ALLOWED_ORIGIN：保持 https://easonlin2013927.github.io，不能加網址路徑或尾斜線。
- PUBLIC_API_URL：保持 `https://704-announcement-api.easonlin2013927.workers.dev`。
- UPLOAD_STORAGE_HOST：設定為 1.8 TB 硬碟上的絕對目錄，例如 `/mnt/class-storage/704-uploads`。聊天室檔案、公告附件、頭像與桌布都會存放於此；請先建立目錄並確認 Docker 有讀寫權限。
- CHAT_UPLOAD_DIR：容器內保持 `/data/chat-files`，不需更改。

不要使用資料庫超級使用者。專用帳號必須能在專用資料庫的 public schema 建表，不能授予其他資料庫管理權限。現行資料表由 API 遷移程式管理；舊版 Supabase 初始化腳本已移除，不能將舊流程套用到正式資料庫。

## 3. 啟動

在主機終端進入原始碼目錄，執行：

```sh
docker compose --env-file deploy/.env -f deploy/compose.yml up -d --build
docker compose --env-file deploy/.env -f deploy/compose.yml ps
curl http://127.0.0.1:7040/health
```

健康檢查應回傳 {"status":"ok"}。如果失敗，查看 api704 容器日誌；檢查 Docker 網路、PGHOST、密碼及建表權限。分享日誌前遮蔽個資。

啟動只建立不存在的資料表，不會清空公告。只發佈 127.0.0.1:7040，資料庫不開放外網。

所有上傳位置的單一檔案上限為 400 MB。聊天室附件在建立 72 小時後會自動從資料庫紀錄與 `UPLOAD_STORAGE_HOST` 刪除；公告附件、頭像與桌布不會套用三天期限。備份時請同時備份 PostgreSQL 與 `UPLOAD_STORAGE_HOST`。

v0.47.0 三種上傳共用每帳號 2 GiB、全站 100 GiB 的預設配額，包含進行中上傳的宣告大小。每帳號十五分鐘最多建立二十個上傳。未完成的上傳二十四小時後由既有清理排程回收。既有資料超過配額時仍保留，新增上傳須先釋出空間。

帳密登入計數由 PostgreSQL 保存，每個帳號與來源組合十五分鐘最多八次，每個來源最多八十次。綁定或解除外部登入的密碼確認每個帳號十五分鐘五次。以上計數包含成功嘗試。Worker 必須一併更新以轉送 Cloudflare 提供的來源 IP，並應限制直接存取 Tunnel 的來源，避免繞過 Worker。

更新既有容器時，`update-api.sh` 從目前的 `api704` 讀取上傳掛載與資料庫網路，保留首次啟動時套用的設定。若首次設定使用 `deploy/.env`，可透過 `API_ENV_FILE` 指定同一份檔案的絕對路徑。

正式升版前，維護者核准確切的提交 SHA。GitHub Actions 在測試通過後產生附有 Sigstore 簽署來源證明的 `704-source.tar`，並附加到該版 Release。部署使用 GitHub CLI 的 `gh attestation verify` 核對封裝內容、來源提交、main 分支及指定工作流程。主機需要支援這些驗證選項的新版 GitHub CLI。

先下載 Release 的來源封裝，驗證成功後才取出並執行 `deploy/update-api.sh`。設定 `API_RELEASE_ARCHIVE` 為來源封裝的絕對路徑。腳本會重做簽章驗證、核對版本標籤與提交，再檢查執行中的腳本內容是否與封裝相同。

切換前先完成下方的完整備份與還原驗證。以 `API_PREDEPLOY_DUMP` 指向完整傾印檔，將副本還原到連在獨立 Docker internal 網路的驗證資料庫。以 `API_VALIDATION_NETWORK` 和 `API_VALIDATION_ENV_FILE` 指定該網路和資料庫設定，驗證環境的 PGHOST 須為可供 docker exec 使用的資料庫容器名稱。腳本使用該容器的 pg_restore 檢查傾印，主機無須另外安裝 PostgreSQL 用戶端。

執行 `bash update-api.sh "$approved_tag" "$approved_sha"`。驗證容器使用獨立網路、暫存上傳目錄並停用 SMTP。成功後切換正式容器。映像回滾可恢復原容器，資料庫結構與資料復原仍需要備份。
## 4. 建立帳號

在管理員入口透過帳號管理建立一般帳號。首次建立管理員時，可在受控主機上執行 `docker exec -i api704 node account.mjs`，從標準輸入提供含 `email`、`password`、`name` 與 `role` 的單筆 JSON。避免將明文密碼寫入檔案、命令列或指令歷史。相同帳號識別值會更新既有帳號並撤銷舊登入。

## 5. Cloudflare Tunnel

同一主機上的 cloudflared，新增「已發佈的應用程式」：

- 子網域 api704，網域 easonlin2013927.dpdns.org，路徑留空。
- 服務 URL：http://127.0.0.1:7040。
- 若介面分成類型與網址，類型選 HTTP，網址填 127.0.0.1:7040。

外部網址是 HTTPS，Tunnel 至本機是 HTTP。不要將服務指向 PostgreSQL 5432 或 1Panel 管理連接埠。Cloudflare Access 若阻擋 API，需另行處理瀏覽器的跨來源驗證；本版本使用自己的帳號驗證。

先開啟 https://api704.easonlin2013927.dpdns.org/health 確認成功，再使用前端登入。

## 6. 正式驗收與備份

以獲授公告發布權限的帳號發布測試公告，確認受眾可閱讀並下載附件。教師及小老師能執行的公告操作依伺服器授與的權限決定。公告與班級資料由伺服器保存。

密碼以 scrypt 雜湊保存。資料庫保存工作階段憑證的雜湊。一般登入的伺服器工作階段效期為八小時。選擇保持登入的工作階段可跨瀏覽器重啟，使用共用裝置後應登出。

每次升級前及定期使用 `pg_dump --format=custom` 備份整個應用程式資料庫，並備份完整上傳目錄。安排維護時段暫停寫入及背景工作，讓資料庫和檔案具備一致的復原點。備份含學生資料與密碼雜湊，應加密、限制存取並保留異機副本。

以 `pg_restore --list` 檢查傾印內容，並在隔離的空資料庫及獨立上傳目錄演練還原。測試環境應停用真實郵件及推播。確認公告、作業、成績、紀錄、聊天與附件可讀取，並記錄復原耗時。


## Cloudflare Workers 新入口

前端目前透過 Workers 連接 API，原 Tunnel 與資料庫仍需維持運作。部署、配額及回復方式見 [Worker 維護說明](worker/README.md)。

## 檢修模式

v0.48.0 提供管理員檢修開關，需要更新 API、Worker 與 Pages。操作方式見 [檢修模式](../docs/maintenance-mode.md)。
