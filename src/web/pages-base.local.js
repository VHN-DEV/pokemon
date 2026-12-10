/*** GitHub Pages build only (scripts/build-pages.ps1 loads it before js/router.js; the local site does not) ***/
// There the site lives under a path (https://<owner>.github.io/<repo>/), while the Dex writes root-absolute
// paths: links "/moves/tackle", articles "/.articles-cached/...". The router gets that path as its root,
// and those paths get it in front.
(function () {
	var BASE = '__PAGES_BASE__';
	Panels.App.prototype.root = BASE;
	$.ajaxPrefilter(function (o) {
		if (/^\/(?!\/)/.test(o.url)) o.url = BASE + o.url.slice(1);
	});

	// Links: "/x" becomes BASE + "x", so a link opened in a new tab works too (a click goes through the router,
	// which takes its root off again). The panels' own go-left/right and back links are built from the root already.
	var done = new WeakMap(), ROOTED = '.pfx-go-left, .pfx-go-right, .pfx-backbutton';
	function fix(a) {
		var href = a.getAttribute('href');
		if (done.get(a) === href) return;
		if (/^\/(?!\/)/.test(href) && !$(a).is(ROOTED)) {
			href = BASE + href.slice(1);
			a.setAttribute('href', href);
		}
		done.set(a, href);
	}
	function fixAll(node) {
		if (node.nodeType !== 1) return;
		if (node.tagName === 'A' && node.hasAttribute('href')) fix(node);
		$.each(node.querySelectorAll('a[href]'), function (i, a) { fix(a); });
	}
	fixAll(document.body);
	new MutationObserver(function (records) {
		$.each(records, function (i, r) {
			if (r.type === 'attributes') fix(r.target);
			else $.each(r.addedNodes, function (j, n) { fixAll(n); });
		});
	}).observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['href']});
})();
