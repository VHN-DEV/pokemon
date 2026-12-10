<?php
// Router for PHP's built-in server (scripts\start.ps1): reproduces the RewriteRules of
// vendor/pokemon-showdown-dex/.htaccess (production runs Apache). Document root: public/.
$path = rawurldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
// Apache collapses repeated slashes; upstream relies on it (pokedex-pokemon.js: resourcePrefix + '/sprites/...').
$path = preg_replace('#/{2,}#', '/', $path);
$index = $_SERVER['DOCUMENT_ROOT'] . '/index.php';

if (preg_match('#^/pokedex(/.*)?$#', $path)) {
	header('Location: /', true, 302);
	return true;
}
if ($path === '/'
	|| preg_match('#^/(pokemon|items|abilities|tags|egggroups|moves|types|tiers|categories)(/.*)?$#', $path)
	|| preg_match('#^/articles/[a-z0-9]+/?$#', $path)) {
	require $index;
	return true;
}
if (preg_match('#^/\.git/#', $path)) {
	http_response_code(403);
	return true;
}
// Anything else: a static file from the document root, or 404
// (without this check PHP's server would fall back to index.php).
if (is_file($_SERVER['DOCUMENT_ROOT'] . $path)) return false;
// Names Windows cannot store (sprites/types/???.png) were extracted percent-encoded.
$encoded = preg_replace_callback('#[<>:"|?*]#', fn($m) => sprintf('%%%02X', ord($m[0])), basename($path));
$file = $_SERVER['DOCUMENT_ROOT'] . dirname($path) . '/' . $encoded;
if ($encoded !== basename($path) && is_file($file)) {
	$types = ['png' => 'image/png', 'gif' => 'image/gif', 'jpg' => 'image/jpeg', 'webp' => 'image/webp'];
	header('Content-Type: ' . ($types[strtolower(pathinfo($file, PATHINFO_EXTENSION))] ?? 'application/octet-stream'));
	readfile($file);
	return true;
}
http_response_code(404);
echo '404 Not Found';
return true;
