# Pixelmon


## Cấu trúc

```
pokemon/
├── public/        web root (sinh bởi build) – index.php, js/, theme/, client/
├── src/           code tích hợp tự viết: router.php, client-config.local.js, pokedex.local.css, pokeapi-sprites.local.js, stats-chart.local.js, tools/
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
npm run backup:assets  # sao lưu ảnh/âm thanh vào backup\ (đưa lên GitHub Release "assets")
npm run restore:assets # khôi phục từ backup\ hoặc tự tải từ Release (npm run setup đã gọi lệnh này)
```

| Tài liệu | Nội dung |
|---|---|
| [docs/README-LOCAL.md](docs/README-LOCAL.md) | hướng dẫn đầy đủ: cài lại, build, cập nhật, xử lý lỗi, rollback |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | kiến trúc, luồng build, lý do thiết kế |
| [docs/reports/](docs/reports/) | trạng thái repo, phụ thuộc nguồn, kiểm kê assets, kết quả kiểm thử |
| [docs/THIRD-PARTY-NOTICES.md](docs/THIRD-PARTY-NOTICES.md) | nguồn gốc & giấy phép |
