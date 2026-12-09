# LOCAL TEST RESULT

Ngày kiểm thử: 2026-12-09. Trình duyệt: Google Chrome (headless) qua `playwright-core` 1.65.2.
Local: `http://127.0.0.1:8001/` (port 8000 đang bị ứng dụng khác `node serve.js` chiếm – xem mục 6).
Gốc: `https://dex.pokemonshowdown.com/`.

Chạy lại: `npm run test:visual` và `npm run test:assets`.

## 1. HTTP / routing (`npm test`) – 20/20 PASS

Mọi route của `.htaccess` (`/pokemon/…`, `/moves/…`, `/abilities/…`, `/items/…`, `/types/…`, `/tiers/…`,
`/egggroups/…`, `/categories/…`, `/tags/`, `/articles/…`) trả 200 khi mở trực tiếp/refresh; `/pokedex` → 302 `/`;
file không tồn tại → 404; `types/???.png` và `client//sprites/...` (double slash) → 200.

## 2. Chức năng qua giao diện thật (`tests/functional/dex-functional.mjs`)

| Lần chạy | Kết quả | Request | Request ra ngoài | Console error |
|---|---|---:|---:|---:|
| Local | **31/31 PASS** | 704 | **0** | 0 |
| Local, chặn mọi host ngoài (mô phỏng mất Internet) | **31/31 PASS** | 704 | 0 | 0 |
| Website gốc (đối chứng cho chính bộ test) | 30/31 | 704 | 493 (play.pokemonshowdown.com) | 2 |

Lần chạy trên website gốc trượt 1 check vì `fetch()` file audio khác origin bị CORS chặn – hạn chế của
cách kiểm tra, không phải lỗi website. **Nội dung chữ ghi lại ở cả 31 check trùng 100% giữa local và gốc.**

Các check: trang chủ (header, tab, ô tìm kiếm); tìm Pokémon/Move/Ability/Item/Type; icon trong kết quả
(sheet); tìm gần đúng `pikaku`; viết tắt `hjk`; biệt danh `pdon`; mở panel từ kết quả và quay lại;
filter tab Pokémon (`prankster` + `thunder wave`, 12 kết quả); filter tab Moves (`electric`);
chi tiết Charizard (số dex, hệ, đặc tính, chỉ số, tiến hoá, Mega-X/Y, learnset, sprite gen 5);
tab Flavor (26 ảnh, 8 GIF động, tất cả tải được); audio tiếng kêu; Rotom-Wash; Ninetales-Alola;
chi tiết Thunderbolt (+icon hệ/loại); Levitate; Leftovers (+icon item); trang hệ Fire (bảng khắc chế,
60 icon); tier OU; egg group Monster; category Physical; article Hazards; refresh deep link.

Request lỗi duy nhất ở local: `net::ERR_ABORTED …/audio/cries/charizard.mp3` – trình duyệt huỷ tải
trước của thẻ `<audio>` khi chuyển trang; cùng file đó tải thành công trong check audio.

## 3. So sánh giao diện (`tests/visual/compare.mjs`)

Viewport desktop 1280×800 và mobile 390×844, 12 màn hình mỗi viewport: trang chủ, đang gõ tìm kiếm,
hover kết quả, tab Pokémon, tab Moves, Charizard, Charizard/Flavor (GIF), Thunderbolt, Levitate,
Leftovers, Fire, article Hazards.

**Kết quả: 24/24 màn hình khác 0,000% pixel** (ảnh trùng từng byte). Đã kiểm chứng phép đo không bị
"mù": log server xác nhận ảnh local được tải từ server local, và so 2 trang khác nhau cho 8,51%.

Ảnh: `docs/reports/screenshots/<desktop|mobile>/<tên>-live.png`, `-local.png`, `-diff.png`;
số liệu: `docs/reports/screenshots/visual-result.json`.

## 4. Assets (`npm run test:assets`)

- Dex tham chiếu 7.112 file sprite cho 1.518 species (gen5 + 4 biến thể ani, theo đúng điều kiện của
  `pokedex-pokemon.js`, spriteid lấy từ runtime Dex). Có **6.809**; **303 file thiếu đều cũng 404 trên
  server gốc** (vd. `ani/*-gmax.gif`) → local có mọi sprite mà website gốc có.
- GIF động: `ani` 1655/1686 nhiều frame, `ani-shiny` 1636/1642, `gen5ani` 1254/1255… GIF một frame
  (vd. `ani/barbaracle-mega.gif`) **trùng SHA-256 với file trên server gốc** – vốn là ảnh tĩnh ở nguồn,
  không phải do xử lý. Không file nào bị chuyển đổi/nén lại.

## 5. Độc lập mạng

| Loại | Trạng thái |
|---|---|
| JS/CSS/font của Client | Local (`/client/js`, `/client/style`) |
| Dữ liệu (JS data, search index, learnsets) | Local (`/client/data` → `public/client/data`) |
| Sprites, icon sheet, type/category icon | Local (`/client/sprites` → `vendor/showdown-assets/sprites`) |
| Audio tiếng kêu | Local (`/client/audio` → `vendor/showdown-assets/audio`) |
| Article | Local (`/.articles-cached`) |
| External assets / API khi xem Dex | **Không có** (0 request ra ngoài trong 704 request) |
| Liên kết điều hướng ngoài (giữ nguyên như gốc) | Home/Replay → pokemonshowdown.com, Strategy/Forum → smogon.com, Play → play.pokemonshowdown.com, link CAP/Bulbapedia trong nội dung |

Kiểm tra offline: thực hiện ở mức trình duyệt (huỷ mọi request không phải local) – 31/31 PASS.
**Chưa** ngắt card mạng vật lý của máy (sẽ ảnh hưởng ứng dụng khác của bạn). Server PHP không tự gửi request ra ngoài.

## 6. Khác biệt / hạn chế đã biết

- Đang chạy ở port **8001** vì 8000 bị chiếm. Đổi `port` trong `config/local.json` về 8000 khi trống (không cần build lại).
- Website gốc hiện **không hiển thị mô tả** chiêu/đặc tính/vật phẩm (trang Thunderbolt hiện chữ `undefined`). Local giống hệt – là hành vi upstream hiện tại, không sửa.
- Sprite đã có không được cập nhật nếu upstream thay nội dung cùng tên (đồng bộ chỉ thêm file mới). Muốn làm mới: xoá `vendor/showdown-assets/sprites` rồi chạy `build-assets.ps1 -Download`.
- Chỉ kiểm tra nhánh tiếng Anh (Dex chỉ có tiếng Anh).
