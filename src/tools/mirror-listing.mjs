// Fill a local directory with the files that are listed in an official play.pokemonshowdown.com
// directory index but are missing locally. Never overwrites an existing file.
//   node mirror-listing.mjs <baseUrl ending with /> <localDir> [file ...]
// With file names given, only those are checked instead of reading the listing.
import fs from 'node:fs';
import path from 'node:path';

const [baseUrl, localDir, ...only] = process.argv.slice(2);
if (!baseUrl?.endsWith('/') || !localDir) {
	console.error('usage: node mirror-listing.mjs <baseUrl/> <localDir> [file ...]');
	process.exit(2);
}
const UA = 'Mozilla/5.0 (local-dex-mirror)';
const CONCURRENCY = 4; // be polite to the upstream server

async function listing() {
	const res = await fetch(baseUrl, {headers: {'user-agent': UA}});
	if (!res.ok) throw new Error(`${baseUrl}: HTTP ${res.status}`);
	const html = await res.text();
	// entries look like href="./name.ext"; directories have no extension and are skipped
	return [...html.matchAll(/href="\.\/([^"?/]+\.[A-Za-z0-9]+)"/g)].map(m => decodeURIComponent(m[1]));
}

// Only plain file names: no path separators or traversal from a remote listing.
const safe = name => /^[A-Za-z0-9 ._()'+,-]+$/.test(name) && !name.includes('..');

const names = (only.length ? only : await listing()).filter(safe);
fs.mkdirSync(localDir, {recursive: true});
const missing = names.filter(n => !fs.existsSync(path.join(localDir, n)));
let done = 0, failed = [];
async function worker() {
	while (missing.length) {
		const name = missing.shift();
		try {
			const res = await fetch(baseUrl + encodeURIComponent(name), {headers: {'user-agent': UA}});
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const buf = Buffer.from(await res.arrayBuffer());
			const dst = path.join(localDir, name);
			fs.writeFileSync(dst + '.part', buf);
			fs.renameSync(dst + '.part', dst);
			done++;
		} catch (e) {
			failed.push(`${name}: ${e.message}`);
		}
	}
}
const toFetch = missing.length;
await Promise.all(Array.from({length: CONCURRENCY}, worker));
console.log(JSON.stringify({url: baseUrl, listed: names.length, missing: toFetch, downloaded: done, failed}));
if (failed.length) process.exitCode = 1;
