// Which sprites the Dex will ask for, and are they on disk?
//   node assets-coverage.mjs <localBase> <spritesDir> [outJson]
// Sprite ids come from the running Dex (Dex.species.get(id).spriteid), so the naming rules are upstream's.
// Files missing locally are checked against play.pokemonshowdown.com: missing there too = upstream gap.
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';

const [base, spritesDir, out] = process.argv.slice(2);
const browser = await chromium.launch({channel: 'chrome', headless: true});
const page = await browser.newPage();
await page.goto(base, {waitUntil: 'networkidle'});
// Same conditions as js/pokedex-pokemon.js: gen5 sprite always; animated gen 6-9 when num > 0 && gen < 10.
const species = await page.evaluate(() => Object.keys(BattlePokedex).map(id => {
	const s = Dex.species.get(id);
	return {id, spriteid: s.spriteid, num: s.num, gen: s.gen, nonstd: s.isNonstandard || null};
}));
await browser.close();

const want = [];
for (const s of species) {
	want.push(['gen5', s.spriteid + '.png', s]);
	if (s.num > 0 && s.gen < 10 && s.id !== 'missingno' && s.id !== 'pichuspikyeared') {
		for (const d of ['ani', 'ani-shiny', 'ani-back', 'ani-back-shiny']) want.push([d, s.spriteid + '.gif', s]);
	}
}
const uniq = new Map(want.map(w => [w[0] + '/' + w[1], w]));
const missing = [...uniq.keys()].filter(k => !fs.existsSync(path.join(spritesDir, k)));
const upstreamStatus = {};
for (let i = 0; i < missing.length; i += 8) {
	await Promise.all(missing.slice(i, i + 8).map(async k => {
		const r = await fetch('https://play.pokemonshowdown.com/sprites/' + k, {method: 'HEAD', headers: {'user-agent': 'Mozilla/5.0 (local-dex-mirror)'}}).catch(() => null);
		upstreamStatus[k] = r ? r.status : 'network-error';
	}));
}
const missingOnlyLocally = missing.filter(k => upstreamStatus[k] === 200);

// GIF animation: count image descriptors (0x2C after a block) roughly via the NETSCAPE loop extension + frame markers.
function gifFrames(file) {
	const b = fs.readFileSync(file);
	let frames = 0;
	for (let i = 0; i < b.length - 1; i++) if (b[i] === 0x21 && b[i + 1] === 0xF9) frames++; // graphic control extension per frame
	return frames;
}
const gifStats = {};
for (const d of ['ani', 'ani-shiny', 'ani-back', 'ani-back-shiny', 'gen5ani', 'gen5ani-shiny', 'gen5ani-back', 'gen5ani-back-shiny']) {
	const dir = path.join(spritesDir, d);
	if (!fs.existsSync(dir)) continue;
	const gifs = fs.readdirSync(dir).filter(n => n.endsWith('.gif'));
	const single = gifs.filter(n => gifFrames(path.join(dir, n)) <= 1);
	gifStats[d] = {gifs: gifs.length, animated: gifs.length - single.length, singleFrame: single.length, singleFrameExamples: single.slice(0, 5)};
}

const summary = {
	species: species.length,
	expectedFiles: uniq.size,
	present: uniq.size - missing.length,
	missingLocally: missing.length,
	missingAlsoUpstream: missing.filter(k => upstreamStatus[k] === 404).length,
	missingOnlyLocally,
	missingUpstreamOtherStatus: missing.filter(k => ![200, 404].includes(upstreamStatus[k])).map(k => `${k} (${upstreamStatus[k]})`),
	missingExamples: missing.slice(0, 40).map(k => `${k} (upstream ${upstreamStatus[k]})`),
	gifStats,
};
console.log(JSON.stringify({...summary, missingExamples: summary.missingExamples.slice(0, 10)}, null, 1));
if (out) fs.writeFileSync(out, JSON.stringify(summary, null, 2));
if (missingOnlyLocally.length) process.exitCode = 1;
