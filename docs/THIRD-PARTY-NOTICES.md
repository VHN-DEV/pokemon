# THIRD-PARTY NOTICES

Dự án này chỉ tích hợp mã nguồn và tài nguyên của bên thứ ba để chạy cục bộ. Đây **không** phải tư vấn pháp lý;
tự kiểm tra điều khoản trước khi phân phối lại hoặc dùng cho mục đích thương mại.

| Thành phần | Nguồn | Giấy phép / điều kiện |
|---|---|---|
| Pokémon Showdown Dex | https://github.com/Zarel/Pokemon-Showdown-Dex | MIT (`vendor/pokemon-showdown-dex/LICENSE`) |
| Pokémon Showdown Client | https://github.com/smogon/pokemon-showdown-client | **AGPL-3.0** (`…/pokemon-showdown-client/LICENSE`). Nếu cung cấp bản đã sửa qua mạng cho người khác, AGPL yêu cầu công khai mã nguồn phần sửa đổi. |
| Pokémon Showdown (server, dữ liệu) | https://github.com/smogon/pokemon-showdown | MIT (`…/pokemon-showdown/LICENSE`) |
| smogon/sprites | https://github.com/smogon/sprites | Mã: MIT. Sprite: thuộc Nintendo / Game Freak / The Pokémon Company; sprite kiểu Black & White cho Pokémon đời sau do cộng đồng vẽ, **giấy phép chưa xác định – nhóm Smogon đề nghị liên hệ trước khi dùng**. Sprite PMD từ SpriteCollab (danh sách tác giả: `spritecollab_credit_names.txt`). (Trích README của repo.) |
| Cây sprite Pokémon Showdown | https://www.pokemonshowdown.com/files/resources/sprites.zip, https://play.pokemonshowdown.com/sprites/ | Không kèm file giấy phép. Phần lớn là tài sản trí tuệ của Nintendo / Game Freak / The Pokémon Company / Creatures; phần do cộng đồng vẽ theo điều kiện như dòng trên. |
| PokeSprite (icon hộp shiny trong `assets/pokeapi/picon-shiny*/`) | https://github.com/msikma/pokesprite | Code MIT; ảnh thuộc Nintendo / Game Freak / The Pokémon Company. |
| pokemon-type-icons (icon SVG 18 hệ trong `src/web/type-icons/`, dùng cho chip lọc và cột hệ trong danh sách) | https://github.com/partywhale/pokemon-type-icons | MIT, Copyright (c) 2022 James Watkins (`src/web/type-icons/LICENSE`). Vẽ lại biểu tượng hệ trong game; biểu tượng gốc thuộc Nintendo / Game Freak / The Pokémon Company. |
| PokeAPI/sprites (sprite Showdown thiếu – danh sách trong `config/manifests/pokeapi-sprites.json`; bộ ảnh bổ sung (artwork, HOME, ảnh động, box icons) trong `assets/pokeapi/`) | https://github.com/PokeAPI/sprites | Sprite thuộc Nintendo / Game Freak / The Pokémon Company; kiểm tra README của repo trước khi phân phối lại. |
| Icon dạng cưỡi Koraidon/Miraidon (`src/web/ride-icons/`) | Thu nhỏ từ ảnh Scarlet/Violet của PokeAPI/sprites (`src/tools/ride-icons.mjs`) | Ảnh gốc thuộc Nintendo / Game Freak / The Pokémon Company; như dòng PokeAPI/sprites. |
| Âm thanh tiếng kêu | https://play.pokemonshowdown.com/audio/cries/ | Không kèm giấy phép; âm thanh gốc thuộc Nintendo / Game Freak / The Pokémon Company. |
| jQuery, Lodash, Backbone | kèm trong repo Dex (`js/lib/`) | MIT |
| Font Awesome 4.7 | kèm trong repo Client (`style/`) | Font: SIL OFL 1.1, CSS: MIT |
| showdown (Markdown → HTML, chỉ dùng lúc build) | https://www.npmjs.com/package/showdown | MIT |
| Node.js 24.23.0 (công cụ build) | https://nodejs.org | MIT |
| playwright-core (chỉ dùng để kiểm thử) | https://www.npmjs.com/package/playwright-core | Apache-2.0 |

**Thương hiệu:** "Pokémon" và tên các Pokémon là thương hiệu của Nintendo, Creatures Inc. và GAME FREAK inc.
"Pokémon Showdown" và "Smogon" thuộc các chủ sở hữu tương ứng. Bản local dành cho sử dụng cá nhân; việc tải
được miễn phí **không** đồng nghĩa với quyền sử dụng thương mại.

Nguồn gốc của từng nhóm asset được ghi trong `config/manifests/assets-manifest.json` (trường `source`).
