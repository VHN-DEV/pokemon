// Sprites from PokeAPI/sprites and shiny icons from PokeSprite, in three parts. Sprite ids come from the running Dex
// (as in tests/smoke/assets-coverage.mjs). Never overwrites a file.
//   node fill-from-pokeapi.mjs <localBase> <spritesDir> <pokeapiSpritesBase/> <pokeapiPokemonCsv> <manifestJson> <pokeapiTreesBase/> <extrasDir> <pokespriteBase/> <pokespriteTrees>
// <pokeapiSpritesBase/> and <pokeapiTreesBase/> both point at sprites/pokemon/ of PokeAPI/sprites.
// 1. Fill: sprites the Dex asks for but neither sprites.zip nor play.pokemonshowdown.com has, into <spritesDir>.
//    Per slot: the PokeAPI file of the same style (Showdown animated, Black/White, Platinum...) if it exists,
//    else the same form + view + shininess in another style ("substitute": true in <manifestJson>).
// 2. Extras: sets the Dex has no section for (EXTRAS below), into <extrasDir>/<dir>/<spriteid>.<ext>,
//    plus <extrasDir>/index.json, read by src/web/pokeapi-sprites.local.js to add those sections,
//    and pokeapi-extras.json next to <manifestJson>: the same entries with their source URL (GitHub Pages build).
// 3. Shiny box icons (msikma/pokesprite) for the "-Shiny" rows and Formes entry, into <extrasDir>/picon-shiny*/<spriteid>.png.
import fs from 'node:fs';
import path from 'node:path';
import {chromium} from 'playwright-core';

const [base, spritesDir, apiBase, csvUrl, manifestFile, treesBase, extrasDir, iconBase, iconTrees] = process.argv.slice(2);
if (!iconTrees || !apiBase.endsWith('/') || !treesBase.endsWith('/') || !iconBase.endsWith('/')) {
	console.error('usage: node fill-from-pokeapi.mjs <localBase> <spritesDir> <pokeapiSpritesBase/> <pokeapiPokemonCsv> <manifestJson> <pokeapiTreesBase/> <extrasDir> <pokespriteBase/> <pokespriteTrees>');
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

const PNG = [0x89, 0x50, 0x4e, 0x47], GIF = [0x47, 0x49, 0x46, 0x38];
const isWebp = b => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
const isImage = b => [PNG, GIF].some(sig => sig.every((x, i) => b[i] === x)) || isWebp(b);
// Body of url, or null on 404. Waits and retries when rate-limited.
async function get(url, json = false) {
	for (let attempt = 0; ; attempt++) {
		const r = await fetch(url, {headers: {'user-agent': 'Mozilla/5.0 (local-dex-mirror)'}});
		if (r.status === 404) return null;
		if ((r.status === 429 || r.status >= 500) && attempt < 5) {
			await new Promise(ok => setTimeout(ok, (+r.headers.get('retry-after') || 2 ** attempt * 5) * 1000));
			continue;
		}
		if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
		if (json) return r.json();
		const buf = Buffer.from(await r.arrayBuffer());
		if (!isImage(buf)) throw new Error(`${url}: not a PNG/GIF/WebP`);
		return buf;
	}
}
function save(dst, buf) {
	fs.mkdirSync(path.dirname(dst), {recursive: true});
	fs.writeFileSync(dst + '.part', buf);
	fs.renameSync(dst + '.part', dst);
}
async function pool(jobs, fn) {
	const failed = [];
	await Promise.all(Array.from({length: 8}, async () => {
		while (jobs.length) { const j = jobs.shift(); await fn(j).catch(e => failed.push(e.message)); }
	}));
	return failed;
}

// Showdown sprite id -> PokeAPI pokemon id: names match once punctuation is dropped, except these.
const csv = await fetch(csvUrl);
if (!csv.ok) throw new Error(`${csvUrl}: HTTP ${csv.status}`);
const norm = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const byName = new Map((await csv.text()).trim().split('\n').slice(1).map(l => l.split(','))
	.map(([id, name, sp]) => [norm(name), {id: +id, species: +sp}]));
const RENAMED = {'meowstic-mmega': 'meowstic-male-mega', 'meowstic-fmega': 'meowstic-female-mega', 'urshifu-gmax': 'urshifu-single-strike-gmax'};
// No Terastal Ogerpon in PokeAPI: fill uses the same mask, marked as a substitute (extras skip them).
const STAND_IN = {'ogerpon-tealtera': 'ogerpon', 'ogerpon-wellspringtera': 'ogerpon-wellspring-mask',
	'ogerpon-hearthflametera': 'ogerpon-hearthflame-mask', 'ogerpon-cornerstonetera': 'ogerpon-cornerstone-mask'};
function pokeapiId({spriteid, num}) {
	for (const n of [STAND_IN[spriteid], RENAMED[spriteid], spriteid, spriteid + 'cap', spriteid + 'mask', spriteid.replace(/-f$/, '-female')]) {
		const p = n && byName.get(norm(n));
		if (p && p.species === num) return p.id;
	}
	return null;
}

// --- 1. fill ---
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

const manifest = fs.existsSync(manifestFile) ? JSON.parse(fs.readFileSync(manifestFile, 'utf8')) : {files: {}};
const notFound = [];
let added = 0, substitutes = 0;
const failed = await pool([...missing], async ([key, {dir, s}]) => {
	const id = pokeapiId(s);
	if (id === null) return notFound.push(key + ' (not in PokeAPI)');
	const list = candidates(dir, id);
	for (const c of list) {
		const buf = await get(apiBase + c);
		if (!buf) continue;
		// shortcut: a PNG may land under a .gif name (browsers sniff the image type); re-encode if a strict reader appears.
		save(path.join(spritesDir, key), buf);
		const substitute = c !== list[0] || s.spriteid in STAND_IN;
		manifest.files[key] = {source: apiBase + c, substitute};
		added++; substitutes += substitute;
		return;
	}
	notFound.push(key + ' (no file in PokeAPI)');
});
manifest.files = Object.fromEntries(Object.entries(manifest.files).sort(([a], [b]) => a.localeCompare(b)));
manifest.notInPokeAPI = notFound.sort();
fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, '\t') + '\n');
console.log(JSON.stringify({fill: {wanted: want.size, missing: missing.length, added, substitutes, notInPokeAPI: notFound.length, failed}}));

// --- 2. extras ---
// [local dir, PokeAPI dir under sprites/pokemon/, species it applies to]
const all = () => true;
// <local>, <local>-shiny, <local>-back, <local>-back-shiny from <remote>, <remote>/shiny, <remote>/back, <remote>/back/shiny
const views = (local, remote, applies = all, vs = ['', '/shiny', '/back', '/back/shiny']) =>
	vs.map(v => [local + v.replaceAll('/', '-'), remote + v, applies]);
const EXTRAS = [
	...views('gen2ani', 'versions/generation-ii/crystal/animated', all, ['', '/shiny']),
	...views('gen3ani', 'versions/generation-iii/emerald/animated'),
	...views('gen4ani', 'versions/generation-iv/platinum/animated', all, ['', '/shiny']),
	// the Dex already shows Showdown's gen5ani for gen < 6
	...views('gen5ani', 'versions/generation-v/black-white/animated', s => s.gen >= 6),
	...views('gen6oras', 'versions/generation-vi/omega-ruby-alpha-sapphire'),
	...views('gen7ani', 'versions/generation-vii/ultra-sun-ultra-moon'),
	...views('gen9za', 'versions/generation-ix/legends-za'),
	...views('home', 'other/home', all, ['', '/shiny']),
	...views('artwork', 'other/official-artwork', all, ['', '/shiny']),
	['icons-gen5', 'versions/generation-v/icons', all],
	['icons-gen6', 'versions/generation-vi/icons', all],
	['icons-gen7', 'versions/generation-vii/icons', all],
	// only for the ride forms below: Showdown has its own sprites for the rest of Gen 9
	...views('gen9sv', 'versions/generation-ix/scarlet-violet', s => RIDE.includes(s.spriteid)),
];
// Koraidon's builds and Miraidon's modes: Scarlet/Violet ride forms, not Dex species (no battle data);
// src/web/pokeapi-sprites.local.js gives them pages of their own, like formes.
const RIDE = ['koraidon-limitedbuild', 'koraidon-sprintingbuild', 'koraidon-swimmingbuild', 'koraidon-glidingbuild',
	'miraidon-lowpowermode', 'miraidon-drivemode', 'miraidon-aquaticmode', 'miraidon-glidemode'];
const rideSpecies = RIDE.map(spriteid => ({id: norm(spriteid), spriteid, num: spriteid.startsWith('koraidon') ? 1007 : 1008, gen: 9}));
// PokeAPI names files <pokemon id> (10001+ for formes) or <dex number>-<form name> (unown-b -> 201-b).
const fileKey = stem => stem.replace(/^(\d+)-(.+)$/, (_, n, f) => n + '-' + norm(f));
function stems(s) {
	const dash = s.spriteid.indexOf('-');
	if (dash < 0) return [String(s.num)];
	const form = s.spriteid.slice(dash + 1), id = pokeapiId(s);
	return [id > 10000 && String(id), s.num + '-' + norm(form), form === 'f' && s.num + '-female'].filter(Boolean);
}
const trees = {};
const extraJobs = [];
// Where each extra comes from: {dir: {base, files: {spriteid: file under base}}}; the GitHub Pages build serves them from there.
const sources = {};
const addSource = (dir, base, id, f) => { (sources[dir] ??= {base, files: {}}).files[id] = f; };
for (const [dir, remote, applies] of EXTRAS) {
	// one tree per generation (versions/generation-ii) or for other/ (the whole repo is too big for one tree)
	const root = remote.split('/').slice(0, remote.startsWith('versions/') ? 2 : 1).join('/');
	trees[root] ??= await get(treesBase + root + '?recursive=1', true);
	if (!trees[root] || trees[root].truncated) throw new Error(`${treesBase + root}: missing or truncated tree`);
	const prefix = remote.slice(root.length + 1) + '/';
	const files = new Map(trees[root].tree.filter(t => t.type === 'blob' && t.path.startsWith(prefix) && !t.path.slice(prefix.length).includes('/'))
		.map(t => t.path.slice(prefix.length)).map(f => [fileKey(f.replace(/\.\w+$/, '')), f]));
	const seen = new Set();
	for (const s of species.concat(rideSpecies)) {
		if (seen.has(s.spriteid) || s.spriteid in STAND_IN || !applies(s) || !/^[a-z0-9-]+$/.test(s.spriteid)) continue;
		const f = stems(s).map(k => files.get(k)).find(Boolean);
		if (!f) continue;
		seen.add(s.spriteid);
		addSource(dir, apiBase + remote + '/', s.spriteid, f);
		const dst = path.join(extrasDir, dir, s.spriteid + path.extname(f));
		if (!fs.existsSync(dst)) extraJobs.push({url: apiBase + remote + '/' + f, dst});
	}
}

// --- 3. shiny icons ---
// [local dir, PokeSprite dir]. Gen 7 style first: Showdown's icon sheet has the same icons, so they line up with it.
// The Gen 8 icons are other drawings: shown only in the Flavor tab (src/web/pokeapi-sprites.local.js recolors Showdown's icon instead).
const ICONS = [['picon-shiny', 'pokemon-gen7x'], ['picon-shiny-gen8', 'pokemon-gen8']];
const ICON_RENAMED = {'necrozma-duskmane': 'necrozma-dusk', 'necrozma-dawnwings': 'necrozma-dawn'};
// PokeSprite spells some forms out (pikachu-original-cap, calyrex-ice-rider, alcremie-ruby-cream-strawberry, female/meowstic).
const iconKeys = id => [ICON_RENAMED[id], id, id + 'cap', id + 'rider', id + 'strawberry', id.endsWith('-f') && 'female/' + id.slice(0, -2)]
	.filter(Boolean).map(norm);
const iconFound = new Set();
for (const [dir, remote] of ICONS) {
	const tree = await get(iconTrees + remote + '?recursive=1', true);
	if (!tree || tree.truncated) throw new Error(`${iconTrees + remote}: missing or truncated tree`);
	const files = new Map(tree.tree.filter(t => t.type === 'blob' && /^shiny\/.+\.png$/.test(t.path))
		.map(t => [norm(t.path.slice('shiny/'.length, -'.png'.length)), t.path]));
	for (const s of species) {
		if (iconFound.has(s.spriteid) || !/^[a-z0-9-]+$/.test(s.spriteid)) continue;
		const f = iconKeys(s.spriteid).map(k => files.get(k)).find(Boolean);
		if (!f) continue;
		iconFound.add(s.spriteid);
		addSource(dir, iconBase + remote + '/', s.spriteid, f);
		const dst = path.join(extrasDir, dir, s.spriteid + '.png');
		if (!fs.existsSync(dst)) extraJobs.push({url: iconBase + remote + '/' + f, dst});
	}
}

const queued = extraJobs.length;
const extraFailed = await pool(extraJobs, async ({url, dst}) => {
	const buf = await get(url);
	if (!buf) throw new Error(`${url}: HTTP 404`);
	save(dst, buf);
});
// Index of what is on disk (not only this run), so the page never shows a missing image.
const index = {};
for (const [dir] of [...EXTRAS, ...ICONS]) {
	const names = fs.existsSync(path.join(extrasDir, dir)) ? fs.readdirSync(path.join(extrasDir, dir)).filter(n => !n.endsWith('.part')) : [];
	if (names.length) index[dir] = {ext: path.extname(names[0]), ids: names.map(n => n.replace(/\.\w+$/, '')).sort()};
}
fs.writeFileSync(path.join(extrasDir, 'index.json'), JSON.stringify(index));
// Same entries with their source, next to <manifestJson>: the index.json of the GitHub Pages build (scripts/build-pages.ps1).
const remoteIndex = Object.fromEntries(Object.entries(index).filter(([dir]) => sources[dir]).map(([dir, {ids}]) =>
	[dir, {base: sources[dir].base, files: Object.fromEntries(ids.filter(id => sources[dir].files[id]).map(id => [id, sources[dir].files[id]]))}]));
fs.writeFileSync(path.join(path.dirname(manifestFile), 'pokeapi-extras.json'), JSON.stringify(remoteIndex, null, '\t') + '\n');
console.log(JSON.stringify({extras: {downloaded: queued - extraFailed.length, failed: extraFailed,
	onDisk: Object.fromEntries(Object.entries(index).map(([d, v]) => [d, v.ids.length]))}}));
if (failed.length || extraFailed.length) process.exitCode = 1;
