# SOURCE DEPENDENCIES

Cách website Dex chính thức vận hành, và cách bản local tái tạo nó.

## 1. Website gốc vận hành thế nào (đọc từ source)

```
dex.pokemonshowdown.com   = repo Pokemon-Showdown-Dex (Apache + PHP)
  .htaccess               /pokemon/*, /moves/*, /items/*, /abilities/*, /types/*, /tiers/*,
                          /egggroups/*, /categories/*, /tags/*, /articles/<id>  -> index.php
  index.php               sinh bởi `build` từ index.template.php (thay route + hash cache-busting)
  js/ theme/ images/      Backbone app: panels.js, pokedex*.js, router.js
  .articles-cached/       sinh bởi cms/build từ articles/*.md (cần package npm `showdown`)

play.pokemonshowdown.com  = repo pokemon-showdown-client (đã build)
  config/config.js        Config.routes -> Dex.resourcePrefix (gốc của mọi URL sprite/audio)
  js/battledata.js        biên dịch từ src/battle-dex*.ts, battle-log.ts, data/text/en.js …
  js/battle-dex-search.js, js/oldclient/search.js
  data/*.js               search-index, pokedex, moves, abilities, items, typechart, learnsets,
                          aliases, formats-data, teambuilder-tables  (sinh bởi build-tools/build-indexes)
  style/                  font-awesome.css (+fonts/), utilichart.css
  sprites/, audio/cries/  KHÔNG có trong repo nào (gitignored) – là cây tài nguyên được deploy riêng

pokemon-showdown (server) -> nguồn dữ liệu: build-indexes của Client đọc caches/pokemon-showdown/dist/
```

Chuỗi phụ thuộc: **Dex → Client (đã build) → Server (dist) ; Dex → cây sprites/audio của Showdown**.

## 2. Đồng bộ phiên bản

| Câu hỏi | Kết luận |
|---|---|
| Dex dùng Client nào? | Không ghim phiên bản; luôn trỏ tới Client đang deploy. Website gốc đang chạy Client `0.11.2 (ce010f8d)` = đúng commit đã clone → dùng HEAD là chính xác nhất. |
| Client cần Server nào? | `build-indexes` mặc định `git pull` Server mới nhất. Ở đây chạy `--no-update` trên Server HEAD `59d1ddf` (1 ngày mới hơn Client). |
| Kiểm chứng | Nội dung chữ của 31 kịch bản kiểm thử (tìm kiếm, chi tiết Pokémon/Move/Ability/Item/Type…) **trùng 100%** giữa local và website gốc; ảnh chụp 24 màn hình trùng 0,000% pixel. Không phát hiện lệch dữ liệu. |
| Sprites dùng cấu trúc nào? | Cây `play.pokemonshowdown.com/sprites/` (`gen5/`, `ani/`, `gen5ani/`, `*-shiny`, `*-back`, `pokemonicons-sheet.png`…). |
| smogon/sprites có tạo ra cây đó? | **Không.** Repo hiện chỉ có `smogon.build.ts`, tạo cây cho smogon.com (`xy/`, `bw/`, `dp/`… tên băm nội dung, file nguồn mã hoá kiểu `swhiscash-s.png`). Không có rule nào sinh `gen5ani/`, `ani-back/`, `pokemonicons-sheet.png`. |
| → Nguồn sprite cho Dex | Gói chính thức `pokemonshowdown.com/files/resources/sprites.zip` (được trang `play.pokemonshowdown.com/sprites/` liên kết), sau đó bổ sung file còn thiếu từ directory listing chính thức. Không ghi đè file đã có. |

## 3. Yêu cầu công cụ

| Repo | Yêu cầu | Dùng |
|---|---|---|
| Client | `engines.node >=24.12.0`; `build` cần Node có type-stripping TS (`lib/news.ts`) | Node **24.23.0 portable** tại `vendor/node` (SHA256 đã kiểm), chỉ thêm vào PATH của tiến trình script |
| Server | `engines.node >=22.18.0` | như trên |
| Dex | Node (build) + package `showdown` (không khai báo trong repo) + PHP có `ctype` | `package.json` ở gốc (showdown 2.1.0); PHP 8.4.15 của XAMPP chạy với `-n` |

Node hệ thống (22.12.0) giữ nguyên, PATH hệ thống không đổi. `npm ci` dùng đúng lockfile; không lockfile upstream nào bị sửa.

## 4. Thay đổi so với website gốc (đều nằm ngoài repo upstream)

| # | Ở đâu | Thay đổi | Lý do |
|---|---|---|---|
| 1 | `.cache/staging/dex.pokemonshowdown.com/config/config.js` (sinh ra) | `routes.client = <host>:<port>/client` | Cơ chế chính thức của Dex để đổi host Client |
| 2 | `public/index.php` (hậu xử lý trong `build-site.ps1`) | URL `//<host>:<port>/client/…` → `/client/…` | Cùng origin; chạy được trên mọi host/port mà không build lại |
| 3 | như trên | Bỏ header của site (`.pfx-topbar`: Home/Pokédex/Replay/Strategy/Forum/Play) | Chỉ dùng Dex local, không cần điều hướng sang các trang Showdown |
| 3b | `theme/pokedex.css` (nối `src/web/pokedex.local.css` trong staging, trước `node build` để hash cache-busting đúng) | `.pfx-go-left/right` `top: 0` (header đã bỏ); tên Pokémon/move/item dài trong danh sách kết quả cắt bằng "…"; giao diện riêng (font hệ thống, màu theo biến CSS, chế độ tối, bố cục trang Pokémon/move, header tìm kiếm ghim) – chỉ đổi màu/chữ/khoảng cách, giữ chiều cao dòng 33px mà danh sách kết quả dựa vào | Tên dài (vd. 10,000,000 Volt Thunderbolt) đè lên icon hệ; giao diện gọn, dễ dùng trên mobile |
| 3c | `index.template.php` + `js/` trong staging (trước `node build`) | Thêm `src/web/dex-text.local.js` ngay sau `battledata.js`: điền `desc`/`shortDesc` của move/item/ability từ `Dex.text.get()` | Client mới chuyển mô tả sang `BattleText`; Dex vẫn đọc `.desc` nên trang move hiện "undefined", item/ability để trống |
| 4 | `public/client/config/config.js` | Nối thêm `src/web/client-config.local.js`: `Config.routes.client = location.host + '/client'` | `Dex.resourcePrefix` (sprites, icons, audio) lấy từ đây |
| 5 | `src/server/router.php` | Tái tạo RewriteRule của `.htaccess` cho PHP built-in server; gộp `//`; 404 cho file không tồn tại; phục vụ `types/???.png` | Production dùng Apache; Windows không cho ký tự `?` trong tên file |
| 6 | `config.js` của Client | Lấy file đích thật của symlink Git `play.pokemonshowdown.com/config/config.js → ../../config/config.js` | Windows checkout symlink thành file text |
| 7 | `public/index.php` + `public/js/pokeapi-sprites.local.js` (từ `src/web/`, thêm trong `build-site.ps1`) | Bọc `PokedexPokemonPanel.prototype.renderDetails`: sau khi tab Flavor render, chèn các mục ảnh động lấy từ PokeAPI (`/client/pokeapi/`, ghi `(PokeAPI)`). Bọc `initialize` (id `<id>shiny` → trang của `<id>` ở dạng Shiny; id dạng cưỡi `koraidonlimitedbuild`… → trang Koraidon/Miraidon ở dạng đó; Formes viết lại: thêm Gmax, dạng cưỡi, dòng shiny; Evolution của dạng Mega/Gmax lấy từ bản render gốc của dạng gốc) và `BattleSearch.prototype.find`/`renderRow` (thêm dòng `-Shiny` và dòng dạng cưỡi vào kết quả tìm kiếm); icon shiny thiếu được tô lại bằng canvas từ cặp sprite Gen 5 | Bổ sung ảnh động pixel/shiny website gốc không có, shiny như một dạng; source upstream không đổi |
| 8 | `public/index.php` + `public/js/stats-chart.local.js` (từ `src/web/`, thêm trong `build-site.ps1`) | Bọc `PokedexPokemonPanel.prototype.initialize`: thêm biểu đồ lục giác (SVG) 6 chỉ số gốc cạnh `table.stats`, cùng thang với thanh chỉ số (200 = đầy) | Xem nhanh hình dạng chỉ số; source upstream không đổi |
| 9 | `public/index.php` + `public/js/dex-ux.local.js` (từ `src/web/`, thêm sau `pokedex-search.js` trong `build-site.ps1`) | Bọc `Dex.getTypeIcon` (icon SVG hệ thay badge pixel 32×14 ở mọi danh sách; `???`/Stellar giữ badge cũ), `BattleSearch.prototype.updateScroll` (danh sách > 50 dòng: render từng trang + thanh trang, dòng Filters/sort lặp lại mỗi trang), `renderPokemonSortRow`/`renderMoveSortRow` (class chiều sắp xếp), `renderPokemonRow`/`renderMoveRow` (đánh dấu icon hệ/category, ability, tier khớp bộ lọc hoặc mục "X-type Pokémon"); `PokedexSearchPanel.prototype.initialize`/`updateFilters` (chip lọc hệ/category gọi `addFilter`/`removeFilter` của engine); `PokedexPokemonPanel.prototype.renderFullLearnset`/`selectTab` (hàng chọn mục learnset); nút sáng/tối | Ít phải cuộn, biết vì sao kết quả hiện; source upstream không đổi |
| 10 | `public/index.php` (`build-site.ps1`) + `public/images/type-icons/` (từ `src/web/type-icons/`) | Script nhỏ trong `<head>` đặt `data-theme` (lựa chọn đã lưu, không thì theo hệ điều hành) trước khi vẽ trang; icon SVG 18 hệ cho chip lọc và danh sách | Không nháy nền sáng khi mở ở chế độ tối |
| 9 | Bản GitHub Pages: `.cache/pages/` (`scripts/build-pages.ps1`, workflow `.github/workflows/pages.yml`) | Từ `public/`: `index.php` → `index.html` + `404.html`; thêm `js/pages-base.local.js` (từ `src/web/`) trước `router.js`: `Panels.App.prototype.root` = `/<repo>/`, `$.ajaxPrefilter` và MutationObserver thêm `/<repo>` vào đường dẫn tuyệt đối; `config.js` trỏ client về `/<repo>/client`; `client/pokeapi/index.json` = `config/manifests/pokeapi-extras.json` (ảnh PokeAPI/PokeSprite lấy từ nguồn) | Pages phục vụ site dưới `/<repo>/`, tĩnh, tối đa 1 GB; source upstream không đổi |

Không có patch nào cho code upstream.
