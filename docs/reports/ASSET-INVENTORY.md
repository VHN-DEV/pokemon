# ASSET INVENTORY

Tạo tự động bởi `scripts/inventory.ps1` lúc 2026-12-09T03:01:33.103Z. Mọi số liệu được đếm trực tiếp trên filesystem.

## 1. Cây sprite của Pokémon Showdown (dùng cho Dex)

Nguồn: gói chính thức `https://www.pokemonshowdown.com/files/resources/sprites.zip` + bổ sung file thiếu từ `https://play.pokemonshowdown.com/sprites/`.
Vị trí: `vendor/showdown-assets/sprites` (phục vụ qua junction `public/client/sprites`, không sao chép).

| Định dạng | Số file | Dung lượng |
|---|---:|---:|
| PNG | 40700 | 202.0 MB |
| GIF | 12521 | 800.8 MB |
| WEBP | 0 | 0.0 MB |
| SVG | 0 | 0.0 MB |
| JPG | 20 | 0.7 MB |
| JSON | 1 | 0.0 MB |
| Khác (mp3, php, html, txt) | 193 | 3.8 MB |
| **Tổng** | **53435** | **1007.3 MB** |

### Phân loại

| Nhóm | Số file | Dung lượng |
|---|---:|---:|
| Pokémon sprites (mọi thư mục gen*/ani*/dex*/home*/afd*) | 46475 | 969.5 MB |
| Front sprites | 30689 | 597.5 MB |
| Back sprites | 15786 | 372.0 MB |
| Shiny sprites | 21665 | 484.0 MB |
| Animated sprites (GIF) | 11307 | 784.3 MB |
| Icons (icon Pokémon/item/type + sheet) | 2109 | 2.3 MB |
| Trainer assets | 2113 | 1.3 MB |
| Item assets (itemicons + itemicons-sheet) | 583 | 0.2 MB |
| Icon hệ/loại chiêu (types, typeicons, categories) | 63 | 0.1 MB |

- Số ID hình thái/biến thể khác nhau (tên có dấu `-` trong gen5/ani/dex/home): **732**
- Các nhóm có thể chồng lấn (vd: một file vừa là back vừa là shiny), nên tổng các dòng không bằng tổng số file.
- Tài nguyên Dex thực sự tham chiếu: **24385 file, 790.0 MB** (29 thư mục + 4 file sheet).
- Thư mục Dex cần nhưng chưa có: không có

### Theo thư mục

| Thư mục | Số file | Dung lượng |
|---|---:|---:|
| (root files) | 17 | 1.8 MB |
| afd | 1973 | 9.3 MB |
| afd-back | 1969 | 9.2 MB |
| afd-back-shiny | 1961 | 9.0 MB |
| afd-shiny | 1962 | 9.8 MB |
| ani | 1686 | 154.6 MB |
| ani-back | 1581 | 126.9 MB |
| ani-back-shiny | 1596 | 129.0 MB |
| ani-shiny | 1642 | 153.3 MB |
| bwicons | 747 | 0.2 MB |
| categories | 4 | 0.0 MB |
| dex | 1457 | 6.4 MB |
| dex-shiny | 1413 | 6.4 MB |
| digimon | 2643 | 32.4 MB |
| gen1 | 158 | 0.1 MB |
| gen1-back | 153 | 0.0 MB |
| gen1rb | 151 | 0.1 MB |
| gen1rg | 151 | 0.1 MB |
| gen1rgb-back | 151 | 0.0 MB |
| gen2 | 278 | 0.1 MB |
| gen2-back | 277 | 0.1 MB |
| gen2-back-shiny | 276 | 0.1 MB |
| gen2-shiny | 276 | 0.1 MB |
| gen2g | 276 | 0.1 MB |
| gen2s | 276 | 0.1 MB |
| gen3 | 423 | 0.3 MB |
| gen3-2 | 396 | 0.3 MB |
| gen3-back | 422 | 0.2 MB |
| gen3-back-shiny | 420 | 0.2 MB |
| gen3-shiny | 421 | 0.3 MB |
| gen3frlg | 152 | 0.1 MB |
| gen3rs | 386 | 0.2 MB |
| gen3rs-shiny | 386 | 0.2 MB |
| gen4 | 683 | 0.5 MB |
| gen4-back | 678 | 0.4 MB |
| gen4-back-shiny | 677 | 0.4 MB |
| gen4-shiny | 679 | 0.5 MB |
| gen4dp | 619 | 0.4 MB |
| gen4dp-2 | 619 | 0.4 MB |
| gen4dp-2-shiny | 619 | 0.4 MB |
| gen4dp-shiny | 619 | 0.4 MB |
| gen5 | 1678 | 1.8 MB |
| gen5-back | 1670 | 1.7 MB |
| gen5-back-shiny | 1647 | 1.6 MB |
| gen5-shiny | 1656 | 2.1 MB |
| gen5ani | 1255 | 61.1 MB |
| gen5ani-back | 1137 | 46.5 MB |
| gen5ani-back-shiny | 1135 | 46.5 MB |
| gen5ani-shiny | 1252 | 61.1 MB |
| gen5icons | 747 | 0.2 MB |
| gen6 | 1091 | 1.8 MB |
| gen6-back | 36 | 0.1 MB |
| gen6bgs | 24 | 1.9 MB |
| home | 1514 | 31.3 MB |
| home-centered | 1514 | 31.3 MB |
| home-centered-shiny | 1514 | 31.3 MB |
| home-shiny | 1514 | 31.3 MB |
| itemicons | 581 | 0.2 MB |
| misc | 18 | 0.0 MB |
| substitutes | 8 | 0.0 MB |
| trainers | 2112 | 1.1 MB |
| typeicons | 19 | 0.0 MB |
| types | 40 | 0.0 MB |

## 2. Âm thanh (tiếng kêu Pokémon — trang Pokémon của Dex có trình phát audio)

Vị trí: `vendor/showdown-assets/audio` — nguồn `https://play.pokemonshowdown.com/audio/`

| Định dạng | Số file | Dung lượng |
|---|---:|---:|
| PNG | 0 | 0.0 MB |
| GIF | 0 | 0.0 MB |
| WEBP | 0 | 0.0 MB |
| SVG | 0 | 0.0 MB |
| JPG | 0 | 0.0 MB |
| JSON | 0 | 0.0 MB |
| Khác (mp3, ogg) | 2124 | 22.3 MB |
| **Tổng** | **2124** | **22.3 MB** |

## 3. Repository smogon/sprites (thư viện nguồn, giữ nguyên)

Vị trí: `vendor/smogon-sprites`. Chỉ đếm `src/` (bỏ qua .git).

| Định dạng | Số file | Dung lượng |
|---|---:|---:|
| PNG | 48498 | 573.1 MB |
| GIF | 9937 | 665.9 MB |
| WEBP | 0 | 0.0 MB |
| SVG | 3 | 0.0 MB |
| JPG | 0 | 0.0 MB |
| JSON | 0 | 0.0 MB |
| Khác (md) | 1 | 0.0 MB |
| **Tổng** | **58439** | **1239.0 MB** |

### Theo thư mục cấp 1

| src/... | Số file | Dung lượng |
|---|---:|---:|
| (root files) | 1 | 0.0 MB |
| _uncategorized | 4086 | 20.2 MB |
| afd | 4961 | 11.3 MB |
| champions | 852 | 8.5 MB |
| dex | 2177 | 7.5 MB |
| gen9species | 172 | 1.7 MB |
| minisprites | 7381 | 27.4 MB |
| models | 6031 | 523.6 MB |
| pmd | 2969 | 1.6 MB |
| previews | 5704 | 483.3 MB |
| sprites | 24105 | 153.9 MB |

### Theo thư mục cấp 2

| src/... | Số file | Dung lượng |
|---|---:|---:|
| (root files) | 17163 | 554.2 MB |
| _uncategorized/canonical | 3967 | 20.1 MB |
| _uncategorized/items | 3 | 0.0 MB |
| _uncategorized/noncanonical | 116 | 0.1 MB |
| minisprites/items | 570 | 0.2 MB |
| minisprites/otheritems | 284 | 0.1 MB |
| minisprites/pokemon | 6527 | 27.2 MB |
| previews/gen8 | 2562 | 227.2 MB |
| previews/gen9 | 3142 | 256.1 MB |
| sprites/gen1 | 1062 | 0.4 MB |
| sprites/gen2 | 2865 | 2.6 MB |
| sprites/gen3 | 2894 | 1.6 MB |
| sprites/gen4 | 10833 | 6.7 MB |
| sprites/gen5 | 6451 | 142.6 MB |

## 4. Artwork / model

- `src/models` của smogon/sprites là ảnh GIF render từ model 3D (không có file model 3D như .obj/.fbx/.glb): xem định dạng ở bảng mục 3.
- Không có official artwork (Sugimori) trong cả hai nguồn.
- `home`, `home-centered` trong cây Showdown là ảnh render từ Pokémon HOME.
