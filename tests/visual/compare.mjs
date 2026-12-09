// Screenshot the official Dex and the local one in the same viewport and measure pixel differences.
//   node compare.mjs <localBase> <outDir> [liveBase]
// Writes <outDir>/<viewport>/<name>-live.png, -local.png, -diff.png and <outDir>/visual-result.json
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';

const localBase = (process.argv[2] || 'http://127.0.0.1:8000/').replace(/\/?$/, '/');
const outDir = process.argv[3];
const liveBase = (process.argv[4] || 'https://dex.pokemonshowdown.com/').replace(/\/?$/, '/');

const viewports = {desktop: {width: 1280, height: 800}, mobile: {width: 390, height: 844}};
// name -> [path, optional action run after load]
const scenarios = {
	home: [''],
	'search-pikachu': ['', async p => { await p.locator('input.searchbox').last().click(); await p.keyboard.type('pikachu', {delay: 20}); }],
	'search-hover': ['', async p => {
		await p.locator('input.searchbox').last().click(); await p.keyboard.type('char', {delay: 20});
		await p.waitForTimeout(500); await p.locator('.results a[href="/pokemon/charizard"]').first().hover();
	}],
	'pokemon-tab': ['pokemon/'],
	'moves-tab': ['moves/'],
	'pokemon-charizard': ['pokemon/charizard'],
	'pokemon-charizard-flavor': ['pokemon/charizard', async p => { await p.locator('.tabbar button[value=details]').last().click(); }],
	'move-thunderbolt': ['moves/thunderbolt'],
	'ability-levitate': ['abilities/levitate'],
	'item-leftovers': ['items/leftovers'],
	'type-fire': ['types/fire'],
	'article-hazards': ['articles/hazards'],
};

const browser = await chromium.launch({channel: 'chrome', headless: true});
async function shoot(base, vp, [p, action], file) {
	const ctx = await browser.newContext({viewport: vp, deviceScaleFactor: 1});
	const page = await ctx.newPage();
	await page.goto(base + p, {waitUntil: 'networkidle'});
	if (action) await action(page);
	await page.waitForTimeout(1500);
	await page.screenshot({path: file, animations: 'disabled', caret: 'hide'});
	await ctx.close();
}
const results = [];
const cmp = await browser.newPage();
for (const [vpName, vp] of Object.entries(viewports)) {
	const dir = path.join(outDir, vpName);
	fs.mkdirSync(dir, {recursive: true});
	for (const [name, sc] of Object.entries(scenarios)) {
		const live = path.join(dir, `${name}-live.png`), local = path.join(dir, `${name}-local.png`);
		await shoot(liveBase, vp, sc, live);
		await shoot(localBase, vp, sc, local);
		const toUrl = f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64');
		const r = await cmp.evaluate(async ([a, b]) => {
			const load = s => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = s; });
			const [ia, ib] = await Promise.all([load(a), load(b)]);
			const w = Math.max(ia.width, ib.width), h = Math.max(ia.height, ib.height);
			const get = img => { const c = new OffscreenCanvas(w, h); const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data; };
			const da = get(ia), db = get(ib);
			const c = new OffscreenCanvas(w, h), x = c.getContext('2d'), out = x.createImageData(w, h);
			let diff = 0;
			for (let i = 0; i < da.length; i += 4) {
				const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
				const g = (da[i] + da[i + 1] + da[i + 2]) / 12 + 170;
				if (d > 48) { diff++; out.data.set([255, 0, 0, 255], i); } else out.data.set([g, g, g, 255], i);
			}
			x.putImageData(out, 0, 0);
			const blob = await c.convertToBlob({type: 'image/png'});
			const buf = new Uint8Array(await blob.arrayBuffer());
			let bin = ''; for (const byte of buf) bin += String.fromCharCode(byte);
			return {ratio: diff / (w * h), diffPixels: diff, w, h, png: btoa(bin)};
		}, [toUrl(live), toUrl(local)]);
		fs.writeFileSync(path.join(dir, `${name}-diff.png`), Buffer.from(r.png, 'base64'));
		results.push({viewport: vpName, name, diffPercent: +(r.ratio * 100).toFixed(3), diffPixels: r.diffPixels, size: `${r.w}x${r.h}`});
		console.log(`${vpName.padEnd(8)} ${name.padEnd(26)} diff ${(r.ratio * 100).toFixed(3)}%`);
	}
}
fs.writeFileSync(path.join(outDir, 'visual-result.json'), JSON.stringify({localBase, liveBase, when: new Date().toISOString(), results}, null, 2));
await browser.close();
