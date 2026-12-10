# Kiến trúc

Bố cục web thông thường: `vendor/` (mã bên thứ ba) + `assets/` (ảnh, âm thanh tải về) → `src/` + `config/` (tích hợp)
→ `public/` (web root sinh ra).

```
D:\Projects\pokemon\
├── public\                            WEB ROOT – sinh bởi scripts\build-site.ps1, xoá & tạo lại được
│   ├── index.php  favicon.ico         index.php sinh từ index.template.php của Dex
│   ├── js\ theme\ images\ .articles-cached\
│   └── client\                        tương ứng play.pokemonshowdown.com
│       ├── config\ js\ style\ data\   copy các file Dex cần (config\asset-mapping.json)
│       └── sprites\ audio\ pokeapi\   junction -> assets\ (không sao chép vài GB)
├── src\
│   ├── web\                           chèn vào site khi build (scripts\build-site.ps1)
│   │   ├── client-config.local.js     nối vào config.js: tài nguyên lấy từ máy local
│   │   ├── dex-text.local.js          nạp sau battledata.js: mô tả move/item/ability
│   │   ├── dex-ux.local.js            nạp sau js\pokedex-search.js: phân trang kết quả, chiều sắp xếp, chip lọc hệ, icon hệ SVG trong danh sách, đánh dấu lý do khớp, tab mục learnset, nút sáng/tối
│   │   ├── pages-base.local.js        chỉ bản GitHub Pages (build-pages.ps1): router, link, ajax dưới đường dẫn /<repo>/
│   │   ├── pokedex.local.css          nối vào theme\pokedex.css: giao diện (màu, chữ, bố cục, chế độ tối), header bỏ, tên dài "…"
│   │   ├── pokeapi-sprites.local.js   nạp sau js\pokedex-pokemon.js: mục ảnh động PokeAPI ở tab Flavor, dạng Shiny (tìm kiếm + trang), dạng cưỡi Koraidon/Miraidon
│   │   ├── stats-chart.local.js       nạp sau js\pokedex-pokemon.js: biểu đồ lục giác chỉ số gốc cạnh bảng Base stats
│   │   ├── type-icons\                icon SVG 18 hệ (partywhale/pokemon-type-icons, MIT) -> public\images\type-icons
│   │   └── ride-icons\                icon các dạng cưỡi Koraidon/Miraidon (ride-icons.mjs) -> public\images\ride-icons
│   ├── server\router.php              thay .htaccess của Dex cho PHP built-in server
│   └── tools\                         mirror-listing.mjs (đồng bộ sprite), inventory.mjs (kiểm kê),
│                                      fill-from-pokeapi.mjs (sprite thiếu + bộ ảnh bổ sung từ PokeAPI + icon shiny PokeSprite),
│                                      ride-icons.mjs (icon dạng cưỡi từ ảnh gen9sv)
├── assets\                            ảnh, âm thanh tải về (gitignored; sao lưu lên GitHub Release)
│   ├── sprites\                       cây sprite của Showdown (giải nén từ sprites.zip + bổ sung)
│   ├── pokeapi\                       bộ ảnh bổ sung từ PokeAPI (artwork, HOME, ảnh động, icons), icon shiny PokeSprite, index.json
│   ├── audio\cries\                   tiếng kêu
│   └── case-collisions\               2 file trùng tên khác hoa/thường
├── vendor\                            KHÔNG sửa (git status của 3 repo luôn sạch)
│   ├── pokemon-showdown-dex\          source website
│   ├── pokemon-showdown-client\       + node_modules, output build (gitignored), caches\pokemon-showdown (junction)
│   ├── pokemon-showdown\              + node_modules, dist\ (gitignored)
│   ├── dex.pokemonshowdown.com        junction -> pokemon-showdown-dex (Client đọc articles ở đây)
│   └── node\                          Node 24.23.0 portable
├── config\
│   ├── local.json                     cấu hình máy này (port, php); local.example.json, production.example.json
│   ├── asset-mapping.json             file Client Dex cần, thư mục sprite cần đồng bộ, junction
│   ├── upstreams.json  toolchain.json
│   └── manifests\                     upstream-versions.json, assets-manifest.json, pokeapi-sprites.json,
│                                      pokeapi-extras.json (nguồn của từng ảnh bổ sung; index.json của bản Pages) – sinh tự động
├── scripts\                           _common.ps1 + 1 file / 1 việc (xem package.json)
├── .github\workflows\pages.yml      build trên GitHub Actions -> GitHub Pages (https://<owner>.github.io/<repo>/)
├── tests\                             functional\ visual\ smoke\ (playwright-core + Chrome đã cài)
├── docs\                              README-LOCAL.md, ARCHITECTURE.md, THIRD-PARTY-NOTICES.md, reports\
├── backup\                            showdown-assets-<ngày giờ>-<n>of<tổng>.zip (backup:assets; gitignored, đưa lên Release)
├── .cache\                            server.pid, php-server.log, staging\ (copy Dex để build), pages\ (bản GitHub Pages)
├── node_modules\                      showdown (build Dex), playwright-core (test)
└── package.json  README.md  .gitignore  .gitattributes  .editorconfig
```

## Luồng build

```
npm run install:tools   Node portable ; npm ci (Server, Client) ; npm install (gốc)
npm run build:data      Server: node build -> dist\
                        Client: node build full --no-update -> data\*.js, js\battledata.js ...
                        kiểm tra 11 file dữ liệu nạp được + đếm bản ghi
npm run build:assets    sprites.zip -> assets\sprites\ (1 lần, xong xoá zip) ; tải file thiếu từ listing chính thức ; kiểm kê
npm run build:site      copy Dex -> .cache\staging ; config.js (routes) ; node build (index.php, articles)
                        -> public\ ; copy file Client + data ; nối config local ; junction sprites/audio
npm start               php -n -S host:port -t public src\server\router.php
npm run build:pages     public\ -> .cache\pages\ : index.html + 404.html, đường dẫn /<repo>/, sprite + tiếng kêu Dex dùng
                        (~850 MB), ảnh PokeAPI/PokeSprite lấy từ nguồn (GitHub Actions: -FromRelease)
```

## Vì sao như vậy

- **Không sửa vendor**: mọi khác biệt với website gốc là cấu hình (`config.js` của Dex), file nối thêm
  (`src\web\client-config.local.js`) hoặc hậu xử lý output – liệt kê đủ trong `docs\reports\SOURCE-DEPENDENCIES.md`.
- **Không nhân bản sprites**: `public\client\sprites` là junction (liên kết thư mục, không cần quyền Admin).
- **Dọn an toàn**: `Remove-GeneratedDir` chỉ xoá trong `public\`/`.cache\` và gỡ junction mà không đi
  xuyên qua (PS 5.1 `Remove-Item -Recurse` có thể xoá vào thư mục đích).
- **PHP built-in server**: Dex chỉ cần PHP cho `index.php`; không cần Apache, `router.php` tái tạo RewriteRule.
- **URL `/client/…` tương đối + `location.host`**: đổi port không cần build lại.
- **Junction dùng đường dẫn tuyệt đối**: sau khi đổi tên/chuyển thư mục dự án, chạy `npm run build` để tạo lại.
