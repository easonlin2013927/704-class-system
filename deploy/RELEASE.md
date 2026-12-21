# v0.56.2 減少跨網域讀取等待

- 延續v0.56.1的必要模組並行預載、設定工具按需下載、今天頁登入準備5個請求降為3個。
- 無內容GET不再帶多餘JSON標頭，公開讀取不附Bearer token，減少不必要的跨網域預檢等待。
- Cookie、私人資料請求的登入憑證及JSON寫入保留；公開端點失敗不清除私人登入。

本版只更新前端，API與Worker沿用v0.56.0。
固定入口：https://easonlin2013927.github.io/704-class-system/
詳細比較與限制：docs/startup-speed.md
