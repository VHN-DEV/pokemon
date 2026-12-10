// Fill sprites the Dex asks for but neither sprites.zip nor play.pokemonshowdown.com has, from PokeAPI/sprites.
//   node fill-from-pokeapi.mjs <localBase> <spritesDir> <pokeapiSpritesBase/> <pokeapiPokemonCsv> <manifestJson>
// Sprite ids come from the running Dex (as in tests/smoke/assets-coverage.mjs). Never overwrites a file.
// Per slot: the PokeAPI file of the same style (Showdown animated, Black/White, Platinum...) if it exists,
// else the same form + view + shininess in another style ("substitute": true in the manifest).
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';

const [base, spritesDir, apiBase, csvUrl, manifestFile] = process.argv.slice(2);
if (!manifestFile || !apiBase.endsWith('/')) {
	console.error('usage: node fill-from-pokeapi.mjs <localBase> <spritesDir> <pokeapiSpritesBase/> <pokeapiPokemonCsv> <manifestJson>');
	process.exit(2);
}

const browser = await chromium.launch({channel: 'chrome', headless: true});
const page = await browser.newPage();
await page.goto(base, {waitUntil: 'networkidle'});
const species = await page.evaluate(() => Object.keys(BattlePokedex).map(id => {
	const s = Dex.species.get(id);
	return {id, spriteid: s.spriteid, num: s.num, gen: s.gen};
}));
await browser.close();

// Same sections and conditions as renderDetails() in js/pokedex-pokemon.js.
const four = d => [d, d + '-shiny', d + '-back', d + '-back-shiny'];
const want = new Map();
for (const s of species) {
	const add = (dirs, ext) => dirs.forEach(d => want.set(d + '/' + s.spriteid + ext, {dir: d, s}));
	add(['gen5'], '.png');
	if (s.num > 0 && s.gen < 10 && s.id !== 'missingno' && s.id !== 'pichuspikyeared') add(four('ani'), '.gif');
	if (s.id !== 'pichuspikyeared') {
		add(four('gen5'), '.png');
		if (s.gen < 6 && s.id !== 'missingno') add(four('gen5ani'), '.gif');
	}
	if (s.gen < 5) add(four('gen4'), '.png');
	if (s.gen < 4) add(four('gen3'), '.png');
	if (s.gen < 3) add(four('gen2'), '.png');
	if (s.gen < 2) add(['gen1', 'gen1-back'], '.png');
}
const safe = k => /^[a-z0-9-]+\/[a-z0-9-]+\.(png|gif)$/.test(k);
const missing = [...want].filter(([k]) => safe(k) && !fs.existsSync(path.join(spritesDir, k)));

// Showdown sprite id -> PokeAPI pokemon id: names match once punctuation is dropped, except these.
const res = await fetch(csvUrl);
if (!res.ok) throw new Error(`${csvUrl}: HTTP ${res.status}`);
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const byName = new Map((await res.text()).trim().split('\n').slice(1).map(l => l.split(','))
	.map(([id, name, sp]) => [norm(name), {id: +id, species: +sp}]));
const RENAMED = {'meowstic-mmega': 'meowstic-male-mega', 'meowstic-fmega': 'meowstic-female-mega', 'urshifu-gmax': 'urshifu-single-strike-gmax'};
// No Terastal Ogerpon in PokeAPI: use the same mask, marked as a substitute.
const STAND_IN = {'ogerpon-tealtera': 'ogerpon', 'ogerpon-wellspringtera': 'ogerpon-wellspring-mask',
	'ogerpon-hearthflametera': 'ogerpon-hearthflame-mask', 'ogerpon-cornerstonetera': 'ogerpon-cornerstone-mask'};
function pokeapiId({spriteid, num}) {
	for (const n of [STAND_IN[spriteid], RENAMED[spriteid], spriteid, spriteid + 'cap', spriteid + 'mask']) {
		const p = n && byName.get(norm(n));
		if (p && p.species === num) return p.id;
	}
	return null;
}
const STYLE = {ani: 'other/showdown/', gen5ani: 'versions/generation-v/black-white/animated/', gen5: 'versions/generation-v/black-white/',
	gen4: 'versions/generation-iv/platinum/', gen3: 'versions/generation-iii/ruby-sapphire/', gen2: 'versions/generation-ii/crystal/',
	gen1: 'versions/generation-i/red-blue/'};
function candidates(dir, id) {
	const [, gen, back, shiny] = dir.match(/^(ani|gen5ani|gen\d)(-back)?(-shiny)?$/);
	const v = (back ? 'back/' : '') + (shiny ? 'shiny/' : '');
	const gif = gen.endsWith('ani');
	const list = [STYLE[gen] + v + id + (gif ? '.gif' : '.png'), 'other/showdown/' + v + id + '.gif', v + id + '.png'];
	return [...new Set(gif ? list : [list[0], list[2], list[1]])];
}

const PNG = [0x89, 0x50, 0x4e, 0x47], GIF = [0x47, 0x49, 0x46, 0x38];
const isImage = b => [PNG, GIF].some(sig => sig.every((x, i) => b[i] === x));
const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {files: {}};
const notFound = [];
let added = 0, substitutes = 0;
async function fill([key, {dir, s}]) {
	const id = pokeapiId(s);
	if (id === null) return notFound.push(key + ' (not in PokeAPI)');
	const list = candidates(dir, id);
	for (const c of list) {
		const r = await fetch(apiBase + c);
		if (r.status === 404) continue;
		if (!r.ok) throw new Error(`${apiBase + c}: HTTP ${r.status}`);
		const buf = Buffer.from(await r.arrayBuffer());
		if (!isImage(buf)) throw new Error(`${apiBase + c}: not a PNG/GIF`);
		// shortcut: a PNG may land under a .gif name (browsers sniff the image type); re-encode if a strict reader appears.
		const dst = path.join(spritesDir, key);
		fs.writeFileSync(dst + '.part', buf);
		fs.renameSync(dst + '.part', dst);
		const substitute = c !== list[0] || s.spriteid in STAND_IN;
		manifest.files[key] = {source: apiBase + c, substitute};
		added++; substitutes += substitute;
		return;
	}
	notFound.push(key + ' (no file in PokeAPI)');
}
const queue = [...missing], failed = [];
await Promise.all(Array.from({length: 8}, async () => {
	while (queue.length) { const job = queue.shift(); await fill(job).catch(e => failed.push(e.message)); }
}));

manifest.files = Object.fromEntries(Object.entries(manifest.files).sort(([a], [b]) => a.localeCompare(b)));
manifest.notInPokeAPI = notFound.sort();
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, '\t') + '\n');
console.log(JSON.stringify({wanted: want.size, missing: missing.length, added, substitutes, notInPokeAPI: notFound.length, failed}));
if (failed.length) process.exitCode = 1;
