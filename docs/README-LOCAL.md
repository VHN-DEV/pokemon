# README-LOCAL – Vận hành Pokémon Showdown Dex trên máy

Mọi lệnh chạy trong **Windows PowerShell 5.1** (hoặc Terminal của VS Code), từ thư mục dự án:

```powershell
Set-Location D:\Projects\pokemon
```

Các lệnh `npm run …` gọi script trong `scripts\` bằng `powershell -ExecutionPolicy Bypass`, nên không cần
đổi Execution Policy. Muốn gọi script trực tiếp: `powershell -ExecutionPolicy Bypass -File scripts\<tên>.ps1`.

## 1. Tổng quan

Bản local của https://dex.pokemonshowdown.com/ dựng từ source chính thức, không thiết kế lại.
Website do PHP built-in server phục vụ tại `http://127.0.0.1:<port>/` (mặc định 8000; hiện đặt **8001**
trong `config\local.json` vì lúc cài đặt port 8000 đang được ứng dụng khác dùng).

## 2. Cấu trúc thư mục

Xem [ARCHITECTURE.md](ARCHITECTURE.md). Tóm tắt: `vendor\` (source gốc, không sửa) → `src\` + `config\`
(tích hợp) → `public\` (web root sinh ra) ; `.cache\` (pid, log, staging).

## 3. Vai trò các repository (`vendor\`)

| Repo | Vai trò |
|---|---|
| `pokemon-showdown-dex` | Source website (bắt buộc) |
| `pokemon-showdown-client` | JS (`battledata.js`, search), CSS, font, công cụ build dữ liệu |
| `pokemon-showdown` | Dữ liệu Pokémon/moves/items/abilities/learnsets cho build của Client |

Sprite và âm thanh Dex hiển thị lấy từ cây chính thức của Pokémon Showdown, lưu ở `assets\` (không clone
smogon/sprites: repo đó không tạo ra cây thư mục mà Dex gọi – chi tiết trong `reports\SOURCE-DEPENDENCIES.md`).

## 4. Dependencies

| Công cụ | Phiên bản | Ghi chú |
|---|---|---|
| Git | 2.54 | đã có |
| Node.js | 24.23.0 portable | `vendor\node`, chỉ script của dự án dùng; Node hệ thống (22.12) không đổi |
| npm (hệ thống) | 10.9 | chỉ để gõ `npm start`, `npm run …` |
| PHP | 8.4.15 (XAMPP) | chạy với `-n`; đường dẫn ở `php` trong `config\local.json` |
| curl.exe | có sẵn trong Windows | tải sprites.zip |
| Google Chrome | đã cài | chỉ để kiểm thử |

## 5. Kiểm tra môi trường

```powershell
npm run check
```

## 6. Cài đặt lại từ đầu (máy mới)

Cần ~6 GB trống, máy có Git, Node/npm bất kỳ, PHP 8 và Chrome.

```powershell
Copy-Item config\local.example.json config\local.json   # rồi sửa port/php nếu cần
npm run setup      # clone -> install:tools -> build:data -> restore:assets (~2 GB) -> build:site
npm start
```

`restore:assets` lấy ảnh/âm thanh từ bản sao lưu trong `backup\`, không có thì tải từ GitHub Release `assets` của
repo (xem mục 15). Muốn dựng lại từ nguồn gốc thay vì bản sao lưu: `npm run build:assets`, `npm start`, `npm run fill:sprites`.

## 7. Build dữ liệu Pokémon

```powershell
npm run build:data     # build Server + Client bằng công cụ chính thức, kiểm tra dữ liệu
npm run build:site     # đưa dữ liệu mới vào public\
npm run build          # = hai lệnh trên
```

Kết quả kiểm tra in dạng `Data OK: {"pokedex":1518,"moves":954,"items":587,"abilities":322,...}`.

## 8. Build sprites / assets

```powershell
npm run build:assets                 # giải nén (nếu chưa) + tải file còn thiếu + kiểm kê
npm run build:assets -- -NoSync      # không dùng mạng
npm run build:assets -- -Download    # tải lại sprites.zip (tiếp tục nếu dở dang)
```

Không ghi đè file đã có; GIF giữ nguyên byte gốc (không chuyển đổi/nén lại).

Sprite Dex cần nhưng cả `sprites.zip` lẫn play.pokemonshowdown.com đều không có (Mega Z-A, Gigantamax, Gen 9…)
được bổ sung từ [PokeAPI/sprites](https://github.com/PokeAPI/sprites) – cần server đang chạy (`npm start`) và mạng:

```powershell
npm run fill:sprites
```

Mỗi file thêm vào được ghi kèm URL nguồn trong `config\manifests\pokeapi-sprites.json`. `"substitute": true` nghĩa là
PokeAPI không có ảnh đúng kiểu của ô đó (vd. ô Gen 4 của Venusaur-Gmax, ảnh động của Iron Treads) nên dùng ảnh cùng
dạng/hướng/shiny kiểu khác; ảnh tĩnh PNG khi đó được lưu dưới tên `.gif` (trình duyệt tự nhận dạng).
`notInPokeAPI` liệt kê ô PokeAPI không có (CAP, MissingNo, Pokéstar) – vẫn để trống như website gốc.

Cùng lệnh đó tải thêm các bộ ảnh website gốc không có vào `assets\pokeapi\` (junction
`public\client\pokeapi`); `src\web\pokeapi-sprites.local.js` hiện chúng thành các mục mới, ghi `(PokeAPI)`, trong tab Flavor:

| Mục | Thư mục | Nguồn PokeAPI (dưới `sprites/pokemon/`) | Áp dụng |
|---|---|---|---|
| Official artwork (đầu tab, hiện 192px) | `artwork`, `-shiny` | `other/official-artwork` (PNG 475px) | mọi Pokémon/dạng có ảnh |
| Pokémon HOME renders (đầu tab, hiện 192px) | `home`, `-shiny` | `other/home` (PNG 512px) | mọi Pokémon/dạng có ảnh |
| Animated Legends: Z-A sprites (hiện 192px) | `gen9za`, `-shiny`, `-back`, `-back-shiny` | `versions/generation-ix/legends-za` (WebP động 512px, ~2–4 MB/ảnh) | 559 Pokémon có trong Z-A |
| Gen 6 sprites (Omega Ruby/Alpha Sapphire) | `gen6oras`, `-shiny`, `-back`, `-back-shiny` | `versions/generation-vi/omega-ruby-alpha-sapphire` (PNG) | Gen 1–6 + dạng |
| Box icons (Gen 5, Gen 6, Gen 7) (cuối tab, phóng 2×) | `icons-gen5`, `icons-gen6`, `icons-gen7` | `versions/generation-v/icons`, `-vi/icons`, `-vii/icons` (PNG) | theo từng thế hệ |
| Animated Gen 2 sprites (Crystal) | `gen2ani`, `-shiny` | `versions/generation-ii/crystal/animated` (GIF) | Gen 1–2 |
| Animated Gen 3 sprites (Emerald) | `gen3ani`, `-shiny`, `-back`, `-back-shiny` | `versions/generation-iii/emerald/animated` (APNG) | Gen 1–3 + dạng |
| Animated Gen 4 sprites (Platinum) | `gen4ani`, `-shiny` | `versions/generation-iv/platinum/animated` (APNG) | Gen 1–4 + dạng |
| Animated Gen 5-style sprites | `gen5ani`, `-shiny`, `-back`, `-back-shiny` | `versions/generation-v/black-white/animated` (GIF) | chỉ Pokémon/dạng Gen ≥ 6 (Gen 1–5 đã có mục của Showdown) |
| Animated Gen 7 sprites (Ultra Sun/Ultra Moon) | `gen7ani`, `-shiny`, `-back`, `-back-shiny` | `versions/generation-vii/ultra-sun-ultra-moon` (GIF) | Gen 1–7 + dạng |
| Koraidon Limited Build… (Scarlet/Violet) (hiện 192px, kèm artwork nếu có) | `gen9sv`, `-shiny`, `-back`, `-back-shiny` | `versions/generation-ix/scarlet-violet` (WebP động, ~0,5–3 MB/ảnh) | chỉ 4 dạng cưỡi của Koraidon và 4 của Miraidon |

Các dạng cưỡi (Koraidon Limited/Sprinting/Swimming/Gliding Build, Miraidon Low-Power/Drive/Aquatic/Glide Mode) không
có dữ liệu chiến đấu trong Dex nhưng vẫn được coi như một dạng (giống Mega): có trong mục Formes (và bản shiny), có dòng
riêng trong ô tìm kiếm (dưới Koraidon/Miraidon) và trang riêng `/pokemon/koraidonlimitedbuild` (`…shiny`): chỉ số của
Koraidon/Miraidon, ảnh `gen9sv` của dạng đó ở đầu trang, tab Flavor chỉ có ảnh của dạng đó.
Không nguồn nào có icon pixel cho các dạng này: icon của chúng (`src\web\ride-icons\`, cả bản shiny) được làm từ ảnh
`gen9sv` thu nhỏ về 120×90 (gấp 3 khung icon 40×30, màn hình điện thoại hiện rõ chi tiết), bớt sắc độ, viền tối.
Làm lại sau khi `fill:sprites` đổi ảnh: `node src/tools/ride-icons.mjs assets/pokeapi src/web/ride-icons`.

Ảnh trong các mục này chỉ tải khi cuộn tới (`loading="lazy"`). Showdown Battle GIFs của PokeAPI (`other/showdown`) chính là
mục "Animated Gen 6-9 sprites" sẵn có nên không tải lại.

Tên file = sprite id của Showdown; chỉ ghép khi tên dạng khớp đúng (không lấy ảnh dạng gốc thay cho dạng khác).
`pokeapi\index.json` liệt kê ảnh có sẵn nên trang không hiện ô vỡ; chưa chạy `fill:sprites` thì tab Flavor giữ nguyên như gốc.

Shiny được coi như một dạng (giống Mega): ô tìm kiếm có thêm dòng `<tên>-Shiny` ngay dưới mỗi Pokémon, dẫn tới
`/pokemon/<id>shiny` (trang của chính Pokémon đó, hiện ảnh shiny; mục Evolution dẫn tới bản shiny của từng bậc tiến
hóa); mục Formes có thêm dòng thứ hai gồm bản shiny của từng dạng (`Shiny`, `Mega-Shiny`…). Mục Formes có cả dạng
Gigantamax (Showdown không liệt kê); trang Mega/Gmax và các dạng đổi trong trận hiện chuỗi tiến hóa của dạng gốc. Cạnh bảng Base stats có biểu đồ lục giác 6 chỉ số (`src\web\stats-chart.local.js`).
Icon shiny là icon hộp pixel của [PokeSprite](https://github.com/msikma/pokesprite), cũng do `fill:sprites` tải về
`pokeapi\picon-shiny\` (bộ Gen 7, trùng pixel với icon thường của Showdown). Bộ Gen 8 của PokeSprite (`pokeapi\picon-shiny-gen8\`)
là hình vẽ khác nên chỉ hiện trong tab Flavor (mục "Shiny box icons"); ở dòng Formes và ô tìm kiếm, Gen 8, Gen 9, dạng
Gmax, Hisui, Mega Z-A có icon shiny
được tô lại từ icon thường ngay trên trình duyệt, theo cặp sprite Gen 5 thường/shiny (mỗi màu của icon lấy màu shiny
của màu gần nhất trong sprite; viền xám đậm giữ nguyên). Đây là màu suy ra, không phải icon gốc; trong lúc vẽ (hoặc
nếu không vẽ được) icon thường kèm dấu ★.

## 9. Vị trí các nhóm assets

| Nhóm | Thư mục |
|---|---|
| Sprite Showdown (gen1–gen5, ani, gen5ani, dex, home, afd, shiny, back…) | `assets\sprites\<thư mục>` |
| Icon sheet Pokémon / item | `…\sprites\pokemonicons-sheet.png`, `itemicons-sheet.png` |
| Icon item rời / icon hệ / loại chiêu | `…\sprites\itemicons`, `types`, `typeicons`, `categories` |
| Trainer | `…\sprites\trainers` |
| `types\???.png` | lưu thành `…\sprites\types\%3F%3F%3F.png` (Windows cấm `?`) |
| 2 file trùng tên khác hoa/thường (`unown-L.gif`) | `assets\case-collisions` |
| Ảnh bổ sung từ PokeAPI (artwork, HOME, Z-A, ORAS, USUM, Platinum, Emerald, Crystal, BW cho Gen ≥ 6, box icons), icon shiny từ PokeSprite | `assets\pokeapi\<thư mục>` + `index.json` |
| Tiếng kêu | `assets\audio\cries` |

Số liệu: `reports\ASSET-INVENTORY.md`, `config\manifests\assets-manifest.json`.

## 10. Chạy website

```powershell
npm start
```

In ra `Dex running (PID …): http://127.0.0.1:8001/`. Gọi lại khi đang chạy chỉ báo "Already running".

Giao diện (`src\web\pokedex.local.css`, `src\web\dex-ux.local.js`): danh sách dài hơn 50 dòng chia trang (thanh trang
ở cuối); icon hệ trong danh sách là SVG (rê chuột xem tên hệ); tab Pokémon/Moves có hàng icon hệ (và Physical/Special/Status) để lọc bằng một lần bấm, bấm lại để bỏ; phần khớp
với từ khoá được tô vàng, icon hệ/ability/category khớp bộ lọc được viền; cột đang sắp xếp có mũi tên chiều (bấm lại để
đảo, lần ba để bỏ). Trang Pokémon, tab Moves: hàng nút chọn mục (Level-up, TM/HM, Egg…). Nút gạt góc phải dưới
(Solrock/Lunatone) đổi sáng/tối; lựa chọn lưu trong trình duyệt, chưa chọn thì theo hệ điều hành.

## 11. Dừng server

```powershell
npm stop
```

Chỉ dừng tiến trình có PID trong `.cache\server.pid` và dòng lệnh chứa `router.php` + `public`.

## 12. Cập nhật source

```powershell
npm run update -- -Repo Dex      # hoặc Client, Server
npm run versions                 # branch/commit/thay đổi local của 3 repo
```

`git pull --ff-only`; từ chối nếu repo có thay đổi local; không reset/clean. In commit trước/sau và
gợi ý lệnh build tiếp theo.

## 13. Build lại website từ đầu

```powershell
npm stop
npm run clean       # xoá public\ và .cache\staging (không đụng vendor\)
npm run build
npm start
```

## 14. Kiểm tra lỗi

```powershell
npm test                 # routing + 31 kịch bản UI (thường + chặn mạng ngoài) + đối chứng website gốc
npm run test:visual      # thêm chụp & so sánh ảnh với website gốc -> reports\screenshots
npm run test:assets      # sprite Dex cần có đủ không, GIF có động không
npm run inventory        # đếm lại assets
Get-Content .cache\php-server.log -Tail 30
```

| Lỗi | Cách xử lý |
|---|---|
| `Port 8000 is used by PID …` | Dừng ứng dụng đó, hoặc đổi `port` trong `config\local.json` (không cần build lại) |
| `Missing portable Node` / `Missing node module` | `npm run install:tools` |
| Junction hỏng sau khi đổi tên/chuyển thư mục dự án | `npm run build` (tạo lại mọi junction) |
| `UI translation template needs manual changes` khi build Client | File bị checkout CRLF: `git -C vendor\pokemon-showdown-client config core.autocrlf false`, rồi checkout lại file sạch |
| Sprite không hiện | `npm run build:assets` rồi `npm run build:site`; sprite dạng mới (Mega Z-A, Gmax, Gen 9): `npm start` rồi `npm run fill:sprites` |
| `PHP not found` | Sửa `php` trong `config\local.json` |
| `scripts\x.ps1 cannot be loaded…` khi gọi trực tiếp | Dùng `npm run …` hoặc `powershell -ExecutionPolicy Bypass -File scripts\x.ps1` |

## 15. Backup và rollback

- **Source**: mỗi repo trong `vendor\` là Git. Quay về commit cũ (ghi ở `config\manifests\upstream-versions.json`):
  `git -C vendor\pokemon-showdown-dex fetch --depth 1 origin <commit>` rồi
  `git -C vendor\pokemon-showdown-dex checkout <commit>`, sau đó `npm run build`.
  Trở lại nhánh: `git -C vendor\pokemon-showdown-dex checkout master`.
- **public\, .cache\**: luôn tái tạo được; không cần backup.
- **Assets**: `sprites.zip` bị xoá sau khi giải nén (nội dung đã nằm trong `assets\sprites\`); muốn giải nén lại từ gốc:
  xoá `assets\sprites` rồi `npm run build:assets` (tự tải lại zip).
- **Sao lưu ảnh/âm thanh để không phụ thuộc link ngoài** (toàn bộ `assets\`: sprites Showdown + ảnh bổ sung từ PokeAPI
  + tiếng kêu). Các zip không nằm trong git (`backup\` bị bỏ qua):

  ```powershell
  npm run backup:assets      # -> backup\showdown-assets-<ngày giờ>-1of2.zip, -2of2.zip (mỗi phần ≤ 1,5 GiB, đọc lại kiểm tra)
  npm run restore:assets     # bộ mới nhất đủ phần trong backup\; không có thì tải từ GitHub Release; chỉ thêm file thiếu
  npm run build:site         # tạo lại junction nếu public\ chưa có
  powershell -ExecutionPolicy Bypass -File scripts\restore-assets.ps1 -Path E:\Backup\a-1of2.zip,E:\Backup\a-2of2.zip
  ```

  **Đưa lên GitHub để người clone có ảnh** (làm mỗi khi assets thay đổi): trên GitHub → *Releases* → *Draft a new
  release* → tag `assets` → kéo thả **tất cả** file `showdown-assets-<ngày giờ>-*of*.zip` của cùng một lần sao lưu →
  *Publish release* (hoặc `gh release upload assets backup\showdown-assets-<ngày giờ>-*.zip`). `restore:assets` đọc release qua `sources.assetsRelease` trong `config\asset-mapping.json`
  (repo phải public; đổi URL này nếu fork), chọn bộ mới nhất đủ phần, kiểm tra kích thước rồi giải nén.
  Bản sao lưu chỉ gồm assets; mã nguồn upstream (GitHub), Node portable và gói npm vẫn tải qua mạng.
- **Cần backup**: `config\local.json` (mã nguồn đã nằm trong git).

## 16. Bản online (GitHub Pages)

`.github\workflows\pages.yml` build lại site trên GitHub Actions (Windows, cùng các script trên) mỗi lần push lên
`main` và đăng lên `https://<owner>.github.io/<repo>/` (Settings → Pages → Source: *GitHub Actions*; repo public).
Repo upstream lấy đúng commit ghi trong `config\manifests\upstream-versions.json`.

Khác bản local (`scripts\build-pages.ps1`):

- Site nằm dưới đường dẫn `/<repo>/`: `src\web\pages-base.local.js` đặt root cho router, thêm đường dẫn đó vào link và
  ajax (trang Pokémon là `/<repo>/pokemon/pikachu`). `index.php` thành `index.html` (trang tìm kiếm) và `404.html`
  (mọi trang khác: Pages trả `404.html` cho đường dẫn không có file, router đọc URL và hiện đúng trang – mã HTTP vẫn là 404).
- Pages giới hạn 1 GB: chỉ chứa sprite và tiếng kêu Dex dùng (~850 MB, lấy từ bộ sao lưu mới nhất trên Release
  `assets`). Các bộ ảnh PokeAPI (6+ GB) và icon shiny PokeSprite tải thẳng từ GitHub của PokeAPI/PokeSprite theo
  `config\manifests\pokeapi-extras.json` (do `fill:sprites` sinh; commit lại khi chạy `fill:sprites`).
- Thử trên máy: `npm run build:pages` (lấy ảnh từ `assets\`) rồi phục vụ `.cache\pages\` dưới `/pokemon/`.

Assets đổi thì `npm run backup:assets`, đưa bộ zip mới lên Release `assets` (mục 15) rồi chạy lại workflow
(*Actions* → *Pages* → *Run workflow*).

## 17. Hạn chế đã biết

- Website gốc hiện không hiển thị mô tả chiêu/đặc tính/vật phẩm (hiện `undefined`); bản local giống hệt.
- Đồng bộ sprite chỉ thêm file mới, không phát hiện file upstream đổi nội dung cùng tên.
- Kiểm thử offline thực hiện bằng cách chặn mạng ngoài trong trình duyệt; chưa ngắt mạng vật lý.
- PHP built-in server đơn luồng: đủ cho một người dùng, không dành cho phục vụ công khai.
