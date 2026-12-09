// Count asset files on disk (no estimates) and write the inventory report + manifest.
//   node inventory.mjs <projectRoot>
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2];
const rel = p => path.relative(root, p).replaceAll('\\', '/');
const mapping = JSON.parse(fs.readFileSync(path.join(root, 'config/asset-mapping.json'), 'utf8'));
const usedDirs = new Set(mapping.sync.spriteDirs);
const usedRoot = new Set(mapping.sync.spriteRootFiles);

function walk(dir, out = []) {
	if (!fs.existsSync(dir)) return out;
	for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
		if (e.name === '.git' || e.name === 'node_modules' || e.name === '.build') continue;
		const p = path.join(dir, e.name);
		if (e.isDirectory()) walk(p, out);
		else if (e.isFile()) out.push({p, size: fs.statSync(p).size, ext: path.extname(e.name).slice(1).toLowerCase() || '(none)'});
	}
	return out;
}
const sum = fs => fs.reduce((a, f) => a + f.size, 0);
const mb = n => (n / 1048576).toFixed(1) + ' MB';
function byExt(files) {
	const m = {};
	for (const f of files) { const k = f.ext === 'jpeg' ? 'jpg' : f.ext; (m[k] ??= {count: 0, bytes: 0}); m[k].count++; m[k].bytes += f.size; }
	return Object.fromEntries(Object.entries(m).sort((a, b) => b[1].count - a[1].count));
}
function byTop(files, base, depth = 1) {
	const m = {};
	for (const f of files) {
		const parts = path.relative(base, f.p).split(path.sep);
		const k = parts.length > depth ? parts.slice(0, depth).join('/') : '(root files)';
		(m[k] ??= {count: 0, bytes: 0}); m[k].count++; m[k].bytes += f.size;
	}
	return Object.fromEntries(Object.entries(m).sort());
}

// --- 1. play.pokemonshowdown.com sprite tree (official zip + sync) ---
const psDir = path.join(root, 'vendor/showdown-assets/sprites');
const ps = walk(psDir);
const psDirs = byTop(ps, psDir);
const isDir = (f, test) => { const d = path.relative(psDir, f.p).split(path.sep); return d.length > 1 && test(d[0]); };
const spriteDir = d => /^(gen\d|ani|dex|home|afd|gen6)/.test(d) && !/icons|bgs/.test(d);
const cat = {
	pokemonSprites: ps.filter(f => isDir(f, spriteDir)),
	front: ps.filter(f => isDir(f, d => spriteDir(d) && !d.includes('back'))),
	back: ps.filter(f => isDir(f, d => spriteDir(d) && d.includes('back'))),
	shiny: ps.filter(f => isDir(f, d => spriteDir(d) && d.includes('shiny'))),
	animated: ps.filter(f => f.ext === 'gif' && isDir(f, spriteDir)),
	icons: ps.filter(f => isDir(f, d => /icons/.test(d)) || /icons.*sheet/.test(path.basename(f.p))),
	trainers: ps.filter(f => isDir(f, d => d.startsWith('trainers')) || path.basename(f.p) === 'trainers-sheet.png'),
	items: ps.filter(f => isDir(f, d => d === 'itemicons') || path.basename(f.p) === 'itemicons-sheet.png'),
	types: ps.filter(f => isDir(f, d => d === 'types' || d === 'typeicons' || d === 'categories')),
};
const ids = d => fs.existsSync(path.join(psDir, d)) ? fs.readdirSync(path.join(psDir, d)).map(n => n.replace(/\.[^.]+$/, '')) : [];
const formIds = new Set([...ids('gen5'), ...ids('ani'), ...ids('dex'), ...ids('home')].filter(n => n.includes('-')));
const dexUsed = ps.filter(f => isDir(f, d => usedDirs.has(d)) || (path.dirname(f.p) === psDir && usedRoot.has(path.basename(f.p))));

// --- 2. audio ---
const audioDir = path.join(root, 'vendor/showdown-assets/audio');
const audio = walk(audioDir);

// --- 3. smogon/sprites source repository ---
const smDir = path.join(root, 'vendor/smogon-sprites');
const sm = walk(path.join(smDir, 'src'));
const smTop = byTop(sm, path.join(smDir, 'src'), 1);
const smTop2 = byTop(sm, path.join(smDir, 'src'), 2);

const row = (k, v) => `| ${k} | ${v.count} | ${mb(v.bytes)} |`;
const table = (obj, h = 'Nhóm') => [`| ${h} | Số file | Dung lượng |`, '|---|---:|---:|', ...Object.entries(obj).map(([k, v]) => row(k, v))].join('\n');
const extTable = files => {
	const e = byExt(files);
	const pick = ['png', 'gif', 'webp', 'svg', 'jpg', 'json'];
	const other = Object.entries(e).filter(([k]) => !pick.includes(k));
	const o = {count: other.reduce((a, [, v]) => a + v.count, 0), bytes: other.reduce((a, [, v]) => a + v.bytes, 0)};
	return [`| Định dạng | Số file | Dung lượng |`, '|---|---:|---:|',
		...pick.map(k => row(k.toUpperCase(), e[k] ?? {count: 0, bytes: 0})),
		row(`Khác (${other.map(([k]) => k).join(', ') || '-'})`, o),
		`| **Tổng** | **${files.length}** | **${mb(sum(files))}** |`].join('\n');
};
const c = k => ({count: cat[k].length, bytes: sum(cat[k])});

const missingDirs = mapping.sync.spriteDirs.filter(d => !fs.existsSync(path.join(psDir, d)));
const now = new Date().toISOString();
const md = `# ASSET INVENTORY

Tạo tự động bởi \`scripts/inventory.ps1\` lúc ${now}. Mọi số liệu được đếm trực tiếp trên filesystem.

## 1. Cây sprite của Pokémon Showdown (dùng cho Dex)

Nguồn: gói chính thức \`${mapping.sources.spritesZip}\` + bổ sung file thiếu từ \`${mapping.sources.spritesBase}\`.
Vị trí: \`${rel(psDir)}\` (phục vụ qua junction \`public/client/sprites\`, không sao chép).

${extTable(ps)}

### Phân loại

| Nhóm | Số file | Dung lượng |
|---|---:|---:|
${row('Pokémon sprites (mọi thư mục gen*/ani*/dex*/home*/afd*)', c('pokemonSprites'))}
${row('Front sprites', c('front'))}
${row('Back sprites', c('back'))}
${row('Shiny sprites', c('shiny'))}
${row('Animated sprites (GIF)', c('animated'))}
${row('Icons (icon Pokémon/item/type + sheet)', c('icons'))}
${row('Trainer assets', c('trainers'))}
${row('Item assets (itemicons + itemicons-sheet)', c('items'))}
${row('Icon hệ/loại chiêu (types, typeicons, categories)', c('types'))}

- Số ID hình thái/biến thể khác nhau (tên có dấu \`-\` trong gen5/ani/dex/home): **${formIds.size}**
- Các nhóm có thể chồng lấn (vd: một file vừa là back vừa là shiny), nên tổng các dòng không bằng tổng số file.
- Tài nguyên Dex thực sự tham chiếu: **${dexUsed.length} file, ${mb(sum(dexUsed))}** (${mapping.sync.spriteDirs.length} thư mục + ${mapping.sync.spriteRootFiles.length} file sheet).
- Thư mục Dex cần nhưng chưa có: ${missingDirs.length ? missingDirs.join(', ') : 'không có'}

### Theo thư mục

${table(psDirs, 'Thư mục')}

## 2. Âm thanh (tiếng kêu Pokémon — trang Pokémon của Dex có trình phát audio)

Vị trí: \`${rel(audioDir)}\` — nguồn \`${mapping.sources.audioBase}\`

${extTable(audio)}

## 3. Repository smogon/sprites (thư viện nguồn, giữ nguyên)

Vị trí: \`${rel(smDir)}\`. Chỉ đếm \`src/\` (bỏ qua .git).

${extTable(sm)}

### Theo thư mục cấp 1

${table(smTop, 'src/...')}

### Theo thư mục cấp 2

${table(smTop2, 'src/...')}

## 4. Artwork / model

- \`src/models\` của smogon/sprites là ảnh GIF render từ model 3D (không có file model 3D như .obj/.fbx/.glb): xem định dạng ở bảng mục 3.
- Không có official artwork (Sugimori) trong cả hai nguồn.
- \`home\`, \`home-centered\` trong cây Showdown là ảnh render từ Pokémon HOME.
`;

fs.mkdirSync(path.join(root, 'docs/reports'), {recursive: true});
fs.writeFileSync(path.join(root, 'docs/reports/ASSET-INVENTORY.md'), md);

const group = (id, source, srcPath, outPath, files, extra = {}) => ({
	id, source, sourcePath: srcPath, outputPath: outPath, files: files.length, bytes: sum(files), extensions: byExt(files), ...extra,
});
const manifest = {
	generatedAt: now,
	groups: [
		...Object.entries(psDirs).map(([d, v]) => ({
			id: 'ps-sprites/' + d, source: mapping.sources.spritesZip, sourcePath: rel(path.join(psDir, d === '(root files)' ? '' : d)),
			outputPath: 'public/client/sprites/' + (d === '(root files)' ? '' : d), files: v.count, bytes: v.bytes,
			type: d === '(root files)' ? 'sheets' : (/icons/.test(d) ? 'icons' : d.startsWith('trainers') ? 'trainers' : 'sprites'),
			buildStatus: 'extracted', usedByDex: usedDirs.has(d) || d === '(root files)',
		})),
		group('ps-audio/cries', mapping.sources.audioBase + 'cries/', rel(path.join(audioDir, 'cries')), 'public/client/audio/cries', audio, {type: 'audio', buildStatus: 'mirrored', usedByDex: true}),
		...Object.entries(smTop).map(([d, v]) => ({
			id: 'smogon-sprites/src/' + d, source: 'https://github.com/smogon/sprites', sourcePath: rel(path.join(smDir, 'src', d)),
			outputPath: null, files: v.count, bytes: v.bytes, type: 'source', buildStatus: 'not-built (not required by the Dex)', usedByDex: false,
		})),
	],
};
fs.mkdirSync(path.join(root, 'config/manifests'), {recursive: true});
fs.writeFileSync(path.join(root, 'config/manifests/assets-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify({showdownSprites: ps.length, audio: audio.length, smogonSrc: sm.length, dexUsed: dexUsed.length, missingDirs}));
