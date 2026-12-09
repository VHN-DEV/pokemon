# REPOSITORY STATUS

Ghi nhận ngày 2026-12-09 (giờ máy: UTC+7). Bản máy đọc được: `config/manifests/upstream-versions.json`
(cập nhật lại bằng `scripts\versions.ps1 -WriteManifest`).

| Repository | Vai trò | Branch | Commit | Ngày commit | Clone lúc | Trạng thái |
|---|---|---|---|---|---|---|
| [Zarel/Pokemon-Showdown-Dex](https://github.com/Zarel/Pokemon-Showdown-Dex.git) | **Bắt buộc** – source website | master | `d80540eafa1f2677000597f23dfc54e666ec3aa5` | 2026-08-16 | 2026-12-09 08:43 | sạch, shallow |
| [smogon/pokemon-showdown-client](https://github.com/smogon/pokemon-showdown-client.git) | Dependency – JS/CSS/font, công cụ build dữ liệu | master | `ce010f8d7c2a526368797e381a5be6b12f23a17b` | 2026-12-03 | 2026-12-09 08:43 | sạch, shallow |
| [smogon/pokemon-showdown](https://github.com/smogon/pokemon-showdown.git) | Dependency dữ liệu | master | `59d1ddf8aa3d01bb54ad3a5a0721b8543f5ceeb4` | 2026-12-08 | 2026-12-09 08:43 | sạch, shallow |
| [smogon/sprites](https://github.com/smogon/sprites.git) | Thư viện nguồn assets | master | `5eb182dd5bd8d6246299af3a8301d4fbbd0c5b18` | 2026-12-07 | 2026-12-09 08:51 | sạch, shallow |

"Sạch" = `git status --porcelain` trả về 0 dòng (kể cả file untracked): mọi sản phẩm build nằm trong
thư mục đã được chính repo gitignore (`node_modules/`, `dist/`, `caches/`, `play.pokemonshowdown.com/data|js/`).

## Ghi chú

- **Shallow clone** (`--depth 1`): không repo nào cần lịch sử/tags để build. Cần lịch sử thì chạy
  `git -C <repo> fetch --unshallow`.
- **Line ending**: Git toàn cục của máy đặt `core.autocrlf=true`, làm file bị checkout thành CRLF và
  khiến công cụ translations của Client báo lỗi `maps to missing region`. Đã đặt `core.autocrlf=false`
  **riêng cho 3 repo** (Dex, Client, Server) và checkout lại các file đang sạch bằng LF. Không đổi config toàn cục.
- **Junction** (liên kết thư mục, không phải bản sao) để tái tạo bố cục mà công cụ build upstream mong đợi:
  - `pokemon-showdown-client/caches/pokemon-showdown` → `pokemon-showdown` (`caches/` được Client gitignore)
  - `vendor/dex.pokemonshowdown.com` → `pokemon-showdown-dex` (Client đọc `../dex.pokemonshowdown.com/articles`)
- Không có submodule, không dùng Git LFS ở cả 4 repo.
- Website gốc đang chạy Client `0.11.2 (ce010f8d)` (đọc từ `play.pokemonshowdown.com/config/config.js`) – trùng với commit đã clone.
