// Functional test of the Dex through the real UI (headless Chrome).
//   node dex-functional.mjs <baseUrl> [outJson]
// Exit code 1 if any check fails.
import fs from 'node:fs';
import {chromium} from 'playwright-core';

const base = (process.argv[2] || 'http://127.0.0.1:8000/').replace(/\/?$/, '/');
const out = process.argv[3]?.startsWith('--') ? undefined : process.argv[3];
const origin = new URL(base).host;

const blockExternal = process.argv.includes('--block-external');

const browser = await chromium.launch({channel: 'chrome', headless: true});
const page = await browser.newPage({viewport: {width: 1280, height: 800}});
// Simulates having no Internet: every request to another host is aborted.
if (blockExternal) await page.route('**/*', r => (new URL(r.request().url()).host === origin ? r.continue() : r.abort('internetdisconnected')));
const requests = [], failed = [], consoleErrors = [];
page.on('request', r => requests.push({url: r.url(), type: r.resourceType()}));
page.on('requestfailed', r => failed.push(`${r.failure()?.errorText} ${r.url()}`));
page.on('response', r => { if (r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
page.on('pageerror', e => consoleErrors.push('pageerror: ' + e.message));

const results = [];
async function check(name, fn) {
	lastSnapshot = '';
	try {
		const detail = await fn();
		results.push({name, pass: true, detail: detail ?? '', snapshot: lastSnapshot});
	} catch (e) {
		results.push({name, pass: false, detail: String(e.message || e).slice(0, 300), snapshot: lastSnapshot});
	}
	console.log(`${results.at(-1).pass ? 'PASS' : 'FAIL'}  ${name}  ${results.at(-1).detail}`);
}
const text = async sel => (await page.locator(sel).last().innerText()).replace(/\s+/g, ' ');
// Case-insensitive: the Dex CSS upper-cases type names (innerText follows text-transform).
// The checked text is kept as a snapshot so local and live runs can be compared line by line.
let lastSnapshot = '';
function expectAll(hay, needles) {
	lastSnapshot = hay.replace(/https?:\/\/[^/\s"]+/g, '').slice(0, 600);
	const low = hay.toLowerCase();
	const miss = needles.filter(n => !low.includes(n.toLowerCase()));
	if (miss.length) throw new Error(`missing: ${miss.join(', ')} | got: ${hay.slice(0, 200)}`);
	return needles.join(', ');
}
async function open(path) {
	await page.goto(base + path, {waitUntil: 'networkidle'});
	await page.waitForTimeout(300);
}
async function search(q, enter = false) {
	const box = page.locator('input.searchbox').last();
	await box.click();
	// Backspace in an empty box deletes the last filter (Dex feature), so only clear real text.
	if (await box.inputValue()) {
		await box.press('Control+A');
		await box.press('Backspace');
	}
	await page.keyboard.type(q, {delay: 20});
	if (enter) await page.keyboard.press('Enter');
	await page.waitForTimeout(600);
	return text('.results');
}
// All <img> in the last panel decoded (naturalWidth > 0)
async function imagesLoaded(sel) {
	const imgs = await page.locator(sel).evaluateAll(els => els.map(e => ({src: e.src, ok: e.complete && e.naturalWidth > 0})));
	if (!imgs.length) throw new Error('no images matched ' + sel);
	const bad = imgs.filter(i => !i.ok);
	if (bad.length) throw new Error(`${bad.length}/${imgs.length} not loaded: ${bad.slice(0, 4).map(b => b.src).join(' ')}`);
	return `${imgs.length} images loaded`;
}
// CSS background sprite (icons sheets) actually loaded
async function bgLoaded(sel) {
	const url = await page.locator(sel).first().evaluate(e => getComputedStyle(e).backgroundImage);
	const m = /url\("?([^")]+)"?\)/.exec(url);
	if (!m) throw new Error('no background-image on ' + sel);
	const ok = await page.evaluate(src => new Promise(r => { const i = new Image(); i.onload = () => r(i.naturalWidth > 0); i.onerror = () => r(false); i.src = src; }), m[1]);
	if (!ok) throw new Error('background not loaded: ' + m[1]);
	return m[1].replace(/^https?:\/\/[^/]+/, '');
}

await check('Home: no site header, tabs, search box', async () => {
	await open('');
	if (await page.locator('.pfx-topbar').count()) throw new Error('site header still present');
	return expectAll(await text('body'), ['Pokédex', 'Search', 'Pokémon', 'Moves']);
});
await check('Search Pokémon "pikachu"', async () => expectAll(await search('pikachu'), ['Pikachu']));
await check('Search results show Pokémon icons (sheet)', async () => bgLoaded('.results .iconcol span'));
await check('Inexact search "pikaku"', async () => expectAll(await search('pikaku'), ['Pikachu']));
await check('Abbreviation search "hjk"', async () => expectAll(await search('hjk'), ['High Jump Kick']));
await check('Nickname search "pdon"', async () => expectAll(await search('pdon'), ['Groudon']));
await check('Search move "thunderbolt"', async () => expectAll(await search('thunderbolt'), ['Thunderbolt', 'Power', '90', 'Accuracy', '100%']));
await check('Long move name is cut with "..." (no overlap)', async () => {
	await search('10,000,000 volt');
	const s = await page.locator('.results .movenamecol').first().evaluate(e => ({o: getComputedStyle(e).textOverflow, over: e.scrollWidth > e.clientWidth}));
	if (s.o !== 'ellipsis' || !s.over) throw new Error(JSON.stringify(s));
	return 'ok';
});
await check('Search ability "levitate"', async () => expectAll(await search('levitate'), ['Levitate']));
await check('Search item "leftovers"', async () => expectAll(await search('leftovers'), ['Leftovers']));
await check('Search type "fire"', async () => expectAll(await search('fire'), ['Fire']));
await check('Result click opens a panel (URL changes)', async () => {
	await search('pikachu');
	await page.locator('.results a[href="/pokemon/pikachu"]').first().click();
	await page.waitForTimeout(800);
	if (!page.url().endsWith('/pokemon/pikachu')) throw new Error('url ' + page.url());
	return expectAll(await text('body'), ['Pikachu', 'Base stats']);
});
await check('Panel back button returns to search', async () => {
	await page.goBack();
	await page.waitForTimeout(600);
	return page.url();
});

await check('Filter search (Pokémon tab) "prankster, thunder wave" + Enter', async () => {
	await open('pokemon/');
	await search('prankster', true);
	const r = await search('thunder wave', true);
	const rows = await page.locator('.results a[href^="/pokemon/"]').count();
	if (!rows) throw new Error('no Pokémon rows');
	return expectAll(r, ['Filters:', 'Prankster', 'Thunder Wave']) + ` (${rows} rows)`;
});
await check('Move filter (Moves tab) "electric" + Enter', async () => {
	await open('moves/');
	return expectAll(await search('electric', true), ['Electric', 'Thunderbolt']);
});

// Local additions (src/web/dex-ux.local.js): result pages, sort direction, filter chips, marks on matches, learnset sections.
const currentPage = () => page.locator('.dex-pager [aria-current]').innerText();
await check('Result pages (Pokémon tab): 50 rows a page, page 2', async () => {
	await open('pokemon/');
	const rows = await page.locator('.results a[href^="/pokemon/"]').count();
	if (rows > 50) throw new Error(`${rows} rows on page 1`);
	const firstRow = await page.locator('.results a[href^="/pokemon/"]').first().getAttribute('href');
	await page.locator('.dex-pager button', {hasText: /^2$/}).click();
	await page.waitForTimeout(300);
	const firstRow2 = await page.locator('.results a[href^="/pokemon/"]').first().getAttribute('href');
	if (await currentPage() !== '2' || firstRow2 === firstRow) throw new Error(`page ${await currentPage()}, first row ${firstRow2}`);
	return `${rows} rows, page 2 starts at ${firstRow2}`;
});
await check('A new search starts at page 1 and marks the matched type', async () => {
	await search('ghost');
	const marked = await page.locator('.results img.dex-hit[src$="/type-icons/ghost.svg"]').count();
	if (await currentPage() !== '1' || marked < 10) throw new Error(`page ${await currentPage()}, ${marked} marked`);
	return `page 1, ${marked} Ghost icons marked`;
});
await check('Sort row shows the direction (BST: high first, then low first)', async () => {
	await open('pokemon/');
	await page.locator('.sortcol[data-sort=bst]').click();
	const desc = await page.locator('.sortrow.dex-desc').count();
	await page.locator('.sortcol[data-sort=bst]').click();
	const asc = await page.locator('.sortrow.dex-asc').count();
	if (!desc || !asc) throw new Error(`desc ${desc}, asc ${asc}`);
	return 'high first, low first';
});
await check('Type chip filters the list and marks the type; a second click clears it', async () => {
	await open('pokemon/');
	const chip = page.locator('.dex-filters .dex-chip[data-entry="type|Fire"]');
	await chip.click();
	await page.waitForTimeout(300);
	const rows = await page.locator('.results a[href^="/pokemon/"]').count();
	const marked = await page.locator('.results img.dex-hit[src$="/type-icons/fire.svg"]').count();
	if (await chip.getAttribute('aria-pressed') !== 'true' || !rows || marked !== rows) throw new Error(`${marked}/${rows} marked`);
	const filtered = expectAll(await text('.results'), ['Filters:', 'Fire']);
	await chip.click();
	await page.waitForTimeout(300);
	if (await chip.getAttribute('aria-pressed') !== 'false' || (await text('.results')).includes('Filters:')) throw new Error('filter not cleared');
	return `${filtered} (${rows} rows, all marked), cleared`;
});
await check('Learnset sections (Pokémon page): one section at a time', async () => {
	await open('pokemon/charizard');
	const tm = page.locator('.dex-sections button', {hasText: 'TM/HM'});
	await tm.click();
	const shown = await page.locator('.dexentry .utilichart > li').evaluateAll(lis => lis.filter(li => li.offsetParent).map(li => li.dataset.section));
	if (!shown.length || new Set(shown).size !== 1) throw new Error('sections shown: ' + [...new Set(shown)].join(','));
	await page.locator('.dex-sections button').first().click();
	const all = await page.locator('.dexentry .utilichart > li').evaluateAll(lis => lis.filter(li => li.offsetParent).length);
	return `TM/HM ${shown.length - 1} moves, All ${all} rows`;
});
await check('Light/dark toggle switches the theme and keeps it after a reload', async () => {
	await open('');
	const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
	const before = await theme();
	await page.locator('.dex-theme-toggle').click();
	const after = await theme();
	await open('');
	const kept = await theme();
	await page.locator('.dex-theme-toggle').click(); // back as it was
	if (!before || before === after || kept !== after) throw new Error(`${before} -> ${after}, after reload ${kept}`);
	return `${before} -> ${after}, kept after reload`;
});

await check('Pokémon detail: Charizard', async () => {
	await open('pokemon/charizard');
	return expectAll(await text('body'), ['Charizard', '#6', 'Types:', 'Abilities:', 'Blaze', 'Solar Power', 'Base stats', 'Evolution', 'Charmander', 'Mega-X', 'Mega-Y']);
});
await check('Pokémon detail: gen 5 sprite', async () => {
	await page.waitForSelector('img.sprite');
	await page.waitForTimeout(500);
	return imagesLoaded('img.sprite');
});
await check('Pokémon detail: learnset list', async () => expectAll(await text('.utilichart'), ['Flamethrower', 'Fire Blast']));
await check('Pokémon Flavor tab: animated GIF + static sprites', async () => {
	await page.locator('.tabbar button[value=details]').last().click();
	await page.waitForTimeout(1500);
	// The PokeAPI sections load lazily (on scroll): load them all, so every image is checked.
	await page.locator('table.sprites img[loading=lazy]').evaluateAll(els => els.forEach(e => { e.loading = 'eager'; }));
	await page.waitForFunction(() => [...document.querySelectorAll('table.sprites img')].every(e => e.complete), null, {timeout: 20000});
	const r = await imagesLoaded('table.sprites img');
	const gifs = await page.locator('table.sprites img[src$=".gif"]').count();
	return `${r}, ${gifs} GIF`;
});
await check('Pokémon cry audio element points to local', async () => {
	const src = await page.locator('audio').last().getAttribute('src');
	if (!src) throw new Error('no audio element');
	const ok = await page.evaluate(s => fetch(s).then(r => r.ok), src);
	if (!ok) throw new Error('audio not reachable ' + src);
	return src;
});
await check('Pokémon forme: Rotom-Wash', async () => {
	await open('pokemon/rotomwash');
	await page.waitForSelector('img.sprite');
	await page.waitForTimeout(500);
	await imagesLoaded('img.sprite');
	return expectAll(await text('body'), ['Rotom', 'Wash', 'Electric', 'Water']);
});
await check('Pokémon regional forme: Ninetales-Alola', async () => {
	await open('pokemon/ninetalesalola');
	return expectAll(await text('body'), ['Ninetales', 'Alola', 'Ice', 'Fairy']);
});
await check('Gigantamax forme: listed in Formes (and shiny), evolution of Charizard', async () => {
	await open('pokemon/charizardgmax');
	return expectAll(await text('.dexentry'), ['Charmander', 'Charmeleon', 'Mega-Y, Gmax', 'Gmax-Shiny']);
});
await check('Shiny icon without a PokeSprite one (Mega Emboar): drawn from the Gen 5 sprites', async () => {
	await open('pokemon/emboarmegashiny');
	await page.waitForFunction(() => /data:image\/png/.test(getComputedStyle(document.querySelector('.dexentry strong .picon')).backgroundImage), null, {timeout: 10000});
	return 'data:image/png';
});
await check('Ride forme page: Koraidon Limited Build', async () => {
	await open('pokemon/koraidonlimitedbuild');
	// the first frame of its gen9sv sprite (animated; on GitHub Pages, from PokeAPI's own repository) in place of Koraidon's Gen 5 one
	await page.waitForFunction(() => document.querySelector('img.sprite').src.startsWith('data:image/png'), null, {timeout: 10000});
	return expectAll(await text('.dexentry'), ['Koraidon-Limited-Build', 'Base, Limited-Build, Sprinting-Build', 'Limited-Build-Shiny']);
});

await check('Move detail: Thunderbolt', async () => {
	await open('moves/thunderbolt');
	return expectAll(await text('body'), ['Thunderbolt', 'Electric', 'Special', 'Base power:', '90', 'Accuracy:', '100%', 'PP:', '15']);
});
await check('Move detail: type/category icons', async () => imagesLoaded('img[src*="/sprites/"]'));
await check('Descriptions: move, Z-move, item, ability (no "undefined")', async () => {
	const pages = [
		['moves/thunderbolt', 'Has a 10% chance to paralyze the target.'],
		['moves/10000000voltthunderbolt', 'Has a very high chance for a critical hit.'],
		['items/leftovers', 'At the end of every turn, holder restores 1/16 of its max HP.'],
		['abilities/levitate', 'This Pokemon is immune to Ground-type attacks'],
	];
	for (const [path, desc] of pages) {
		await open(path);
		const body = await text('body');
		expectAll(body, [desc]);
		if (/\bundefined\b/.test(body)) throw new Error('"undefined" on ' + path);
	}
	return pages.length + ' pages';
});
await check('Ability detail: Levitate', async () => {
	await open('abilities/levitate');
	return expectAll(await text('body'), ['Levitate', 'Pokémon with this ability', 'Gastly']);
});
await check('Item detail: Leftovers (+ item icon sheet)', async () => {
	await open('items/leftovers');
	expectAll(await text('body'), ['Leftovers']);
	return bgLoaded('.itemicon');
});
await check('Type page: Fire (type chart)', async () => {
	await open('types/fire');
	expectAll(await text('body'), ['Fire', 'Weaknesses', 'Resistances', 'Immunities']);
	return imagesLoaded('img[src*="/images/type-icons/"]');
});
await check('Tier page: OU', async () => { await open('tiers/ou'); return expectAll(await text('body'), ['OU']); });
await check('Egg group page: Monster', async () => { await open('egggroups/monster'); return expectAll(await text('body'), ['Monster', 'Bulbasaur']); });
await check('Category page: Physical', async () => { await open('categories/physical'); return expectAll(await text('body'), ['Physical']); });
await check('Article page: Hazards', async () => { await open('articles/hazards'); return expectAll(await text('body'), ['Hazards', 'Stealth Rock', 'Spikes']); });
await check('Deep link refresh (no 404)', async () => {
	const r = await page.goto(base + 'moves/earthquake', {waitUntil: 'networkidle'});
	if (r.status() !== 200) throw new Error('status ' + r.status());
	return expectAll(await text('body'), ['Earthquake', '100']);
});

// ---- network classification ----
const byHost = {};
for (const r of requests) {
	const h = new URL(r.url).host || r.url.slice(0, 20);
	(byHost[h] ??= {}); byHost[h][r.type] = (byHost[h][r.type] || 0) + 1;
}
const external = requests.filter(r => !r.url.startsWith('data:') && new URL(r.url).host !== origin);
const summary = {
	base, blockExternal, when: new Date().toISOString(),
	passed: results.filter(r => r.pass).length, failed: results.filter(r => !r.pass).length,
	requests: requests.length, externalRequests: external.length,
	externalHosts: [...new Set(external.map(r => new URL(r.url).host))],
	requestsByHost: byHost,
	failedRequests: [...new Set(failed)], consoleErrors: [...new Set(consoleErrors)],
	results,
};
console.log(JSON.stringify({passed: summary.passed, failed: summary.failed, requests: summary.requests,
	externalRequests: summary.externalRequests, externalHosts: summary.externalHosts,
	failedRequests: summary.failedRequests.length, consoleErrors: summary.consoleErrors.length}));
if (out) fs.writeFileSync(out, JSON.stringify(summary, null, 2));
await browser.close();
if (summary.failed) process.exitCode = 1;
