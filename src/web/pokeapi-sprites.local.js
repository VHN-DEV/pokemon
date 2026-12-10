/*** Local integration (loaded after js/pokedex-pokemon.js by scripts/build-site.ps1; upstream files are untouched) ***/
// Shiny as a forme of its own, like Mega (styles in src/web/pokedex.local.css):
// - search: a "-Shiny" row under each Pokemon row, linking to /pokemon/<id>shiny, a page for <id> showing the shiny sprite;
// - header: a second Formes line with the shiny version of every forme (Shiny, Mega-Shiny...);
//   on a shiny page, Evolution lists the shiny version of every stage.
//   Icons: PokeSprite's shiny box icons in Showdown's own drawing (npm run fill:sprites); else the normal icon recolored (recolor below).
// - Formes also lists the Gigantamax formes (upstream leaves them out) and the ride formes (RIDE).
// - Evolution of a Mega, Gigantamax or other in-battle forme: the line of the species it changes from.
// Sprite additions to the Flavor tab:
// - Flavor tab: every sprite section in two rows, normal (front, back) then shiny (front, back);
// - Flavor tab: the sets downloaded from PokeAPI/sprites (npm run fill:sprites), one section per set.
//   <client>/pokeapi/index.json lists the sprite ids each directory has, so a section never shows a missing image.
(function () {
	var four = function (d) { return [[d, d + '-back'], [d + '-shiny', d + '-back-shiny']]; };
	var GROUPS = [
		// [title, existing section it goes after (none: at the end), rows of directories, image class, source (PokeAPI)]
		// Groups after the same section come out in reverse order: the last one listed is first.
		['Pok&eacute;mon HOME renders', 'Flavor', four('home'), 'pokeapi-large'],
		['Official artwork', 'Flavor', four('artwork'), 'pokeapi-large'],
		['Gen 6 sprites (Omega Ruby/Alpha Sapphire)', 'Animated Gen 6-9 sprites', four('gen6oras')],
		['Animated Gen 7 sprites (Ultra Sun/Ultra Moon)', 'Animated Gen 6-9 sprites', four('gen7ani')],
		['Animated Legends: Z-A sprites', 'Animated Gen 6-9 sprites', four('gen9za'), 'pokeapi-large'],
		['Animated Gen 5-style sprites', 'Gen 5 Sprites', four('gen5ani')],
		['Animated Gen 4 sprites (Platinum)', 'Gen 4 Sprites', four('gen4ani')],
		['Animated Gen 3 sprites (Emerald)', 'Gen 3 Sprites', four('gen3ani')],
		['Animated Gen 2 sprites (Crystal)', 'Gen 2 Sprites', four('gen2ani')],
		['Box icons (Gen 5, Gen 6, Gen 7)', '', [['icons-gen5', 'icons-gen6', 'icons-gen7']], 'pokeapi-icon'],
		// Gen 8: other drawings than Showdown's, which the shiny Formes line and search rows recolor instead
		['Shiny box icons (Gen 7, Gen 8)', '', [['picon-shiny', 'picon-shiny-gen8']], 'pokeapi-icon', 'PokeSprite']
	];
	// Scarlet/Violet ride forms, not Dex species (no battle data): formes like Mega all the same, with a page each
	// (/pokemon/koraidonlimitedbuild, and its shiny one) showing the species' data, its gen9sv sprite in the header
	// and in Flavor only its own sprites: gen9sv, plus official artwork where PokeAPI has it (sprite id <species>-<forme id>).
	var RIDE = {
		koraidon: ['Limited-Build', 'Sprinting-Build', 'Swimming-Build', 'Gliding-Build'],
		miraidon: ['Low-Power-Mode', 'Drive-Mode', 'Aquatic-Mode', 'Glide-Mode']
	};
	// Their icons, made from those renders (src/tools/ride-icons.mjs) at 3 times the 40x30 box; build-site puts
	// src/web/ride-icons in images/, beside js/ (under GitHub Pages' base path too).
	var RIDE_ICONS = document.currentScript.src.replace(/js\/[^\/]*$/, 'images/ride-icons/');
	function rideIcon(spriteid, shiny) {
		return 'background:transparent url(' + RIDE_ICONS + spriteid + (shiny ? '-shiny' : '') + '.png) no-repeat center / 40px 30px';
	}
	var index = null, waiting = [];

	// One row of sprites: [table, clearing div] (an array keeps the order; jQuery .add may not for detached nodes).
	function spritesTable(imgs) {
		var $table = $('<table class="sprites"><tr></tr></table>');
		$.each(imgs, function (i, img) { $table.find('tr').append($('<td></td>').append(img)); });
		return [$table[0], $('<div style="clear:left"></div>')[0]];
	}
	// Upstream puts front, front shiny, back, back shiny on one line: regroup into a normal row and a shiny row.
	function splitShinyRows(panel) {
		panel.$('.utilichart li.content').each(function () {
			var normal = [], shiny = [];
			$(this).find('table.sprites img').each(function () {
				(/-shiny\//.test(this.getAttribute('src')) ? shiny : normal).push(this);
			});
			if (!shiny.length) return;
			$(this).find('table.sprites').first().before(spritesTable(normal).concat(spritesTable(shiny)));
			$(this).find('table.sprites').slice(2).remove();
		});
	}

	function has(dir, id) {
		return !!(index && index[dir] && index[dir].lookup[id]);
	}
	// This server's copy, or the source when index.json lists one per file (GitHub Pages build: config/manifests/pokeapi-extras.json).
	function src(dir, id) {
		var d = index[dir];
		return d.files ? d.base + d.files[id] : Dex.resourcePrefix + 'pokeapi/' + dir + '/' + id + d.ext;
	}
	function addSections(panel) {
		var species = Dex.species.get(panel.id), groups = GROUPS, id = species.spriteid;
		if (panel.ride) {
			groups = [[species.name + ' ' + panel.ride.name.replace(/-/g, ' ') + ' (Scarlet/Violet)', 'Flavor',
				four('gen9sv').concat([['artwork', 'artwork-shiny']]), 'pokeapi-large']];
			id = panel.ride.spriteid;
		}
		var $chart = panel.$('.utilichart');
		$.each(groups, function (i, g) {
			var rows = [];
			$.each(g[2], function (j, row) {
				var imgs = $.map($.grep(row, function (d) { return has(d, id); }), function (d) {
					return $('<img loading="lazy" />').addClass(g[3] || '').attr('src', src(d, id))[0];
				});
				if (imgs.length) rows = rows.concat(spritesTable(imgs));
			});
			if (!rows.length) return;
			var section = [$('<li class="resultheader"><h3>' + g[0] + ' <small>(' + (g[4] || 'PokeAPI') + ')</small></h3></li>')[0],
				$('<li class="content"></li>').append(rows)[0]];
			var $after = $chart.find('li.resultheader h3').filter(function () { return $(this).text() === g[1]; })
				.closest('li').next();
			if ($after.length) $after.after(section);
			else $chart.append(section);
		});
	}

	// The pages this file adds: "<species>shiny", "<species><ride forme>" and "<species><ride forme>shiny".
	// id -> {species, shiny, ride: {name, spriteid}}; null for an id upstream has a page for.
	function pageOf(id) {
		id = toID(id);
		if (Dex.species.get(id).exists) return null;
		var shiny = id.slice(-5) === 'shiny', bare = shiny ? id.slice(0, -5) : id, species = Dex.species.get(bare), page = null;
		if (species.exists) return shiny ? {species: species, shiny: true} : null;
		$.each(RIDE, function (base, names) {
			$.each(names, function (i, name) {
				if (base + toID(name) === bare) page = {species: Dex.species.get(base), shiny: shiny, ride: {name: name, spriteid: base + '-' + toID(name)}};
			});
		});
		return page;
	}
	// Every forme of a base species as [page id, forme name ('' for an unnamed base), species of its data and icon,
	// ride forme sprite id]:
	// upstream's list (base, otherFormes), then the Gigantamax formes of those, then the ride formes.
	function formesOf(base) {
		var listed = $.map([base.name].concat(base.otherFormes || []), function (name) { return Dex.species.get(name); });
		var gmax = $.grep($.map(listed, function (s) { return Dex.species.get(s.id + 'gmax'); }), function (s) { return s.exists; });
		return $.map(listed.concat(gmax), function (s) { return [[s.id, s.id === base.id ? base.baseForme || '' : s.forme, s]]; })
			.concat($.map(RIDE[base.id] || [], function (name) { return [[base.id + toID(name), name, base, base.id + '-' + toID(name)]]; }));
	}

	// Shiny icons PokeSprite has none of in Showdown's drawing (Gen 8 and 9, Gigantamax, Legends: Z-A Megas...): the normal icon recolored as the Gen 5 sprite is in
	// its shiny version (the same picture in other colors): each icon color takes the shiny color of the closest color
	// of the normal sprite. Dark grays (outlines) stay. Drawn once per species into a style rule, so search rows,
	// rendered as HTML strings, get it too.
	var images = {}, recolored = {}, $rules = $('<style></style>').appendTo('head');
	function image(url) {
		if (images[url]) return images[url];
		var d = $.Deferred(), img = new Image();
		img.crossOrigin = 'anonymous'; // readable by a canvas from hosts that allow it too (PokeAPI's, on GitHub Pages)
		img.onload = function () { d.resolve(img); };
		img.onerror = d.reject;
		img.src = url;
		return (images[url] = d.promise());
	}
	function context(img, x, y, w, h) {
		var canvas = document.createElement('canvas'), g = canvas.getContext('2d');
		canvas.width = w;
		canvas.height = h;
		g.drawImage(img, x, y, w, h, 0, 0, w, h);
		return g;
	}
	function recolor(species) {
		var id = species.id, m = /url\(([^)]+)\).*?(-?\d+)px (-?\d+)px/.exec(Dex.getPokemonIcon(species));
		var gen5 = Dex.resourcePrefix + 'sprites/gen5';
		if (recolored[id] || !m) return;
		recolored[id] = true;
		$.when(image(m[1]), image(gen5 + '/' + species.spriteid + '.png'), image(gen5 + '-shiny/' + species.spriteid + '.png')).done(function (sheet, normal, shiny) {
			try {
				var w = normal.width, h = normal.height, N = context(normal, 0, 0, w, h).getImageData(0, 0, w, h).data;
				var S = context(shiny, 0, 0, w, h).getImageData(0, 0, w, h).data, votes = {}, palette = [];
				for (var i = 0; i < N.length; i += 4) {
					if (N[i + 3] < 128) continue;
					var from = N[i] << 16 | N[i + 1] << 8 | N[i + 2], to = S[i] << 16 | S[i + 1] << 8 | S[i + 2];
					(votes[from] = votes[from] || {})[to] = (votes[from][to] || 0) + 1;
				}
				$.each(votes, function (from, count) {
					var to = null;
					$.each(count, function (c, n) { if (to === null || n > count[to]) to = c; });
					palette.push([from >> 16, from >> 8 & 255, from & 255, to >> 16, to >> 8 & 255, to & 255]);
				});
				var g = context(sheet, -m[2], -m[3], 40, 30), icon = g.getImageData(0, 0, 40, 30), d = icon.data;
				for (i = 0; i < d.length; i += 4) {
					var hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]), best = null, bestDist = Infinity;
					if (!d[i + 3] || (hi - lo <= 10 && hi <= 70)) continue;
					for (var j = 0; j < palette.length; j++) {
						var p = palette[j], r = d[i] - p[0], gr = d[i + 1] - p[1], b = d[i + 2] - p[2], dist = 2 * r * r + 4 * gr * gr + 3 * b * b;
						if (dist < bestDist) { bestDist = dist; best = p; }
					}
					// the shiny color, as much lighter or darker as the icon color is than its match (the array clamps)
					for (var c = 0; c < 3; c++) d[i + c] = best[3 + c] + d[i + c] - best[c];
				}
				g.putImageData(icon, 0, 0);
				$rules.append('.shiny-' + id + '{background:transparent url(' + g.canvas.toDataURL() + ') no-repeat 0 0 !important}' +
					'.shiny-' + id + '::after{display:none !important}');
			} catch (e) {} // a canvas another origin's image made unreadable: the starred icon stays
		});
	}
	// Style for a 40x30 icon box showing the species' shiny icon; without a PokeSprite one, the normal icon with a star
	// ("shiny-noicon") until recolor draws it.
	function setShinyIcon($el, species) {
		var id = species.spriteid, style;
		// Gen 7 icons: the sheet's own icons recolored, aligned at this offset on PokeSprite's 68x56 canvas
		if (has('picon-shiny', id)) style = 'background:transparent url(' + src('picon-shiny', id) + ') no-repeat -14px -25px';
		$el.attr('style', style || Dex.getPokemonIcon(species)).toggleClass('shiny-noicon', !style);
		if (!style) {
			$el.addClass('shiny-' + species.id);
			recolor(species);
		}
	}

	// Megas, Gigantamax and other in-battle formes have no evolution upstream: show the line of the species they change from.
	function addEvolution(panel) {
		var species = Dex.species.get(panel.id), from = species.changesFrom && Dex.species.get(species.changesFrom);
		if (!from || species.prevo || species.evos || !(from.prevo || from.evos)) return;
		// upstream's own rendering of that species' page, not shown
		var page = Object.create(proto);
		page.html = function (buf) { this.buf = buf; };
		page.renderFullLearnset = $.noop;
		initialize.call(page, from.id);
		var $evo = $('<div></div>').html(page.buf).find('dt').filter(function () { return $(this).text() === 'Evolution:'; }).next('dd');
		$evo.find('strong').replaceWith(function () {
			return $('<a data-target="replace"></a>').attr('href', '/pokemon/' + from.id).append($(this).contents());
		});
		$evo.children('div').remove(); // "Evolves from ...": about that species
		panel.$('.dexentry dt').filter(function () { return $(this).text() === 'Evolution:'; }).next('dd').empty().append($evo.contents());
	}

	// page: pageOf(this page's id), null on upstream's own pages.
	function addHeader(panel, page) {
		var species = Dex.species.get(panel.id), shiny = page && page.shiny, ride = page && page.ride;
		var pageId = (ride ? species.id + toID(ride.name) : species.id) + (shiny ? 'shiny' : '');
		var link = function (id) { return $('<a data-target="replace"></a>').attr('href', '/pokemon/' + id); };
		var $sprite = panel.$('img.sprite').first(), $h1 = panel.$('h1 a').first();
		if (page) $h1.attr('href', '/pokemon/' + pageId).append('<small>' + (ride ? '-' + ride.name : '') + (shiny ? '-Shiny' : '') + '</small>');
		if (shiny) $sprite.attr('src', $sprite.attr('src').replace('/sprites/gen5/', '/sprites/gen5-shiny/'));
		if (ride) {
			ready.always(function () {
				var dir = shiny ? 'gen9sv-shiny' : 'gen9sv';
				// the render is animated: its first frame, still like the other sprites
				if (has(dir, ride.spriteid)) image(src(dir, ride.spriteid)).done(function (img) {
					$sprite.attr('src', context(img, 0, 0, img.width, img.height).canvas.toDataURL());
				});
			});
		}
		if (shiny) {
			panel.$('table.evos td > div').each(function () {
				var $name = $(this).children('a, strong').first(), $a = $name.filter('a');
				var stage = $a.length ? Dex.species.get($a.attr('href').split('/').pop()) : species;
				var $icon = $name.find('.picon');
				ready.always(function () { setShinyIcon($icon, stage); });
				$a.attr('href', '/pokemon/' + stage.id + 'shiny');
				$name.append('<small>-Shiny</small>');
			});
		}

		// Formes: every forme (formesOf) on one line, their shiny versions on a second; the current one not linked.
		// Not for CAP and the like (no shiny rows in search either).
		if (!(species.num > 0)) return;
		var base = species.forme ? Dex.species.get(species.baseSpecies) : species, $lines = $();
		$.each(['', 'shiny'], function (i, suffix) {
			var $line = $('<div></div>');
			$.each(formesOf(base), function (j, f) {
				var $icon = $('<span class="picon"></span>');
				if (f[3]) $icon.attr('style', rideIcon(f[3], suffix));
				else if (suffix) ready.always(function () { setShinyIcon($icon, f[2]); });
				else $icon.attr('style', Dex.getPokemonIcon(f[2]));
				$line.append(j ? ', ' : '', (f[0] + suffix === pageId ? $('<strong></strong>') : link(f[0] + suffix))
					.append($icon, suffix ? (f[1] ? f[1] + '-' : '') + 'Shiny' : f[1] || 'Base'));
			});
			$lines = $lines.add($line);
		});
		var $dd = panel.$('.dexentry dt').filter(function () { return $(this).text() === 'Formes:'; }).next('dd');
		if ($dd.length) {
			// upstream's line goes; "Must hold ..." stays last
			$dd.contents().not($dd.children('div')).remove();
			$dd.prepend($lines);
		} else {
			// where upstream puts Formes (after Evolution)
			panel.$('.dexentry dt').filter(function () { return $(this).text() === 'Evolution:'; }).next('dd')
				.after($('<dt>Formes:</dt>'), ' ', $('<dd></dd>').append($lines));
		}
	}

	// Missing index (fill:sprites not run yet): no PokeAPI sections.
	var ready = $.getJSON(Dex.resourcePrefix + 'pokeapi/index.json').done(function (data) {
		$.each(data, function (dir, d) {
			d.lookup = {};
			$.each(d.ids || Object.keys(d.files), function (i, id) { d.lookup[id] = true; });
		});
		index = data;
		$.each(waiting, function (i, panel) {
			// only if the Flavor tab is still the one shown
			if (panel.$('.utilichart h3').first().text() === 'Flavor') addSections(panel);
		});
		waiting = [];
	});

	var proto = PokedexPokemonPanel.prototype;
	var initialize = proto.initialize, renderDetails = proto.renderDetails;
	proto.initialize = function (id) {
		var page = pageOf(id);
		this.ride = page && page.ride;
		initialize.call(this, page ? page.species.id : id);
		addEvolution(this);
		addHeader(this, page);
	};
	proto.renderDetails = function () {
		renderDetails.apply(this, arguments);
		// a ride forme's page: its own sprites only (addSections), not upstream's ones of the species
		if (this.ride) this.$('.utilichart table.sprites').closest('li').prev('li.resultheader').addBack().remove();
		splitShinyRows(this);
		if (index) addSections(this);
		else waiting.push(this);
	};

	// Search: with a query typed, under each Pokemon row its "-Shiny" row, then its ride formes' rows;
	// not where Pokemon rows are filters.
	var search = BattleSearch.prototype, find = search.find, renderRow = search.renderRow;
	search.find = function () {
		var changed = find.apply(this, arguments);
		if (changed && this.q && !this.engine.filterLabel('pokemon')) {
			this.resultSet = $.map(this.resultSet, function (row) {
				if (row[0] !== 'pokemon' || !(Dex.species.get(row[1]).num > 0)) return [row];
				var ids = [row[1]].concat($.map(RIDE[row[1]] || [], function (name) { return row[1] + toID(name); }));
				return $.map(ids, function (id) {
					return [['pokemon', id].concat(row.slice(2)), ['pokemon', id + 'shiny'].concat(row.slice(2))];
				});
			});
			this.renderedIndex = 0;
			this.renderingDone = false;
			this.updateScroll();
		}
		return changed;
	};
	search.renderRow = function (id, type) {
		var page = type === 'pokemon' && pageOf(id);
		if (!page) return renderRow.apply(this, arguments);
		var args = [].slice.call(arguments);
		args[0] = page.species.id;
		var $row = $(renderRow.apply(this, args)), $a = $row.find('a');
		if ($a.attr('href')) $a.attr('href', $a.attr('href').replace(/[^\/]*$/, toID(id)));
		if (page.ride) $row.find('.iconcol span').attr('style', rideIcon(page.ride.spriteid, page.shiny));
		else if (page.shiny) setShinyIcon($row.find('.iconcol span'), page.species);
		$row.find('.pokemonnamecol').append('<small>' + (page.ride ? '-' + page.ride.name : '') + (page.shiny ? '-Shiny' : '') + '</small>');
		return $row[0].outerHTML;
	};
})();
