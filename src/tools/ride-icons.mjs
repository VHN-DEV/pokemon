// Box icons for Koraidon's and Miraidon's ride formes, which have no pixel icon anywhere (Showdown, PokeSprite, PokeAPI):
// each one's Scarlet/Violet render (<pokeapiDir>/gen9sv and gen9sv-shiny, from npm run fill:sprites) shrunk to 120x90,
// three times the 40x30 icon box, so a phone screen shows the detail; hard edges, fewer shades, a darkened rim.
//   node ride-icons.mjs <pokeapiDir> <outDir>     -> <outDir>/<spriteid>.png, <spriteid>-shiny.png
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';

const [dir, out] = process.argv.slice(2);
if (!out) {
	console.error('usage: node ride-icons.mjs <pokeapiDir> <outDir>');
	process.exit(1);
}
const S = 3, W = 40 * S, H = 30 * S;

// In a page: canvas does the decoding (animated WebP: its first frame) and the drawing.
function draw([src, W, H]) {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.onerror = reject;
		img.onload = () => {
			const c = document.createElement('canvas'), g = c.getContext('2d');
			c.width = img.width;
			c.height = img.height;
			g.drawImage(img, 0, 0);
			const d = g.getImageData(0, 0, c.width, c.height).data;
			let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
			for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
				if (d[(y * c.width + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
			}
			if (x1 < 0) return reject(new Error('empty image'));
			const w = x1 - x0 + 1, h = y1 - y0 + 1, s = Math.min((W - 2) / w, (H - 2) / h), dw = Math.round(w * s), dh = Math.round(h * s);
			// halving step by step keeps more detail than one big shrink
			let from = c, sx = x0, sy = y0, sw = w, sh = h;
			while (sw / 2 > dw) {
				const t = document.createElement('canvas'), tg = t.getContext('2d');
				t.width = Math.ceil(sw / 2);
				t.height = Math.ceil(sh / 2);
				tg.imageSmoothingQuality = 'high';
				tg.drawImage(from, sx, sy, sw, sh, 0, 0, t.width, t.height);
				from = t; sx = 0; sy = 0; sw = t.width; sh = t.height;
			}
			const o = document.createElement('canvas'), og = o.getContext('2d');
			o.width = W;
			o.height = H;
			og.imageSmoothingQuality = 'high';
			// centered, standing on the bottom like the sheet's icons
			og.drawImage(from, sx, sy, sw, sh, Math.round((W - dw) / 2), H - dh - 1, dw, dh);
			const im = og.getImageData(0, 0, W, H), q = im.data;
			for (let i = 0; i < q.length; i += 4) {
				if (q[i + 3] < 128) { q[i + 3] = 0; continue; }
				q[i + 3] = 255;
				// a little more saturation and contrast, shades in steps of 24 (the array clamps)
				const m = (q[i] + q[i + 1] + q[i + 2]) / 3;
				for (let k = 0; k < 3; k++) {
					const v = m + (q[i + k] - m) * 1.25;
					q[i + k] = Math.round(((v - 128) * 1.1 + 128) / 24) * 24;
				}
			}
			const solid = (x, y) => x >= 0 && y >= 0 && x < W && y < H && q[(y * W + x) * 4 + 3];
			const rim = [];
			for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
				if (solid(x, y) && !(solid(x + 1, y) && solid(x - 1, y) && solid(x, y + 1) && solid(x, y - 1))) rim.push((y * W + x) * 4);
			}
			for (const i of rim) for (let k = 0; k < 3; k++) q[i + k] *= .3;
			og.putImageData(im, 0, 0);
			resolve(o.toDataURL());
		};
		img.src = src;
	});
}

const browser = await chromium.launch({channel: 'chrome', headless: true});
const page = await browser.newPage();
fs.mkdirSync(out, {recursive: true});
let n = 0;
for (const [set, suffix] of [['gen9sv', ''], ['gen9sv-shiny', '-shiny']]) {
	for (const file of fs.readdirSync(path.join(dir, set))) {
		const ext = path.extname(file), bytes = fs.readFileSync(path.join(dir, set, file));
		const png = await page.evaluate(draw, ['data:image/' + ext.slice(1) + ';base64,' + bytes.toString('base64'), W, H]);
		fs.writeFileSync(path.join(out, path.basename(file, ext) + suffix + '.png'), Buffer.from(png.split(',')[1], 'base64'));
		n++;
	}
}
await browser.close();
console.log(`${n} icons (${W}x${H}) in ${out}`);
