# Pokémon Showdown Dex – bản chạy local

Bản sao chạy trên máy Windows của **https://dex.pokemonshowdown.com/**, dựng từ chính source chính thức
(Dex + Client + Server của Pokémon Showdown), dữ liệu build bằng công cụ chính thức và kho sprite/âm thanh tải về máy.

- Giao diện: 24/24 màn hình (desktop + mobile) trùng **0% pixel** với website gốc.
- Chức năng: 31/31 kịch bản qua giao diện thật PASS, nội dung trùng 100% với website gốc.
- Mạng: **0 request ra ngoài** khi duyệt Dex; vẫn chạy đủ khi chặn mọi host ngoài.

## Cấu trúc

```
pokemon/
├── public/        web root (sinh bởi build) – index.php, js/, theme/, client/
├── src/           code tích hợp tự viết: router.php, client-config.local.js, tools/
├── vendor/        source gốc (không sửa) + sprites/audio + Node portable
├── config/        cấu hình: local.json, asset-mapping.json, manifests/
├── scripts/       script PowerShell (gọi qua npm)
├── tests/         kiểm thử trình duyệt
├── docs/          hướng dẫn, kiến trúc, giấy phép, reports/
├── .cache/        pid, log, staging build
└── package.json
```

## Lệnh

```powershell
Set-Location D:\Projects\pokemon
npm start              # chạy http://127.0.0.1:8001/ (port trong config\local.json)
npm stop
npm run build          # build lại dữ liệu + website
npm test               # kiểm thử (npm run test:visual để so ảnh với website gốc)
npm run update -- -Repo Dex
```

| Tài liệu | Nội dung |
|---|---|
| [docs/README-LOCAL.md](docs/README-LOCAL.md) | hướng dẫn đầy đủ: cài lại, build, cập nhật, xử lý lỗi, rollback |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | kiến trúc, luồng build, lý do thiết kế |
| [docs/reports/](docs/reports/) | trạng thái repo, phụ thuộc nguồn, kiểm kê assets, kết quả kiểm thử |
| [docs/THIRD-PARTY-NOTICES.md](docs/THIRD-PARTY-NOTICES.md) | nguồn gốc & giấy phép |

Phạm vi: chỉ website Dex. Battle client, replay, ladder, đăng nhập… không được triển khai;
liên kết tới chúng giữ nguyên như website gốc.
