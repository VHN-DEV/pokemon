/*** Local integration (loaded after js/pokedex-pokemon.js by scripts/build-site.ps1; upstream files are untouched) ***/
// Shiny as a forme of its own, like Mega (styles in src/web/pokedex.local.css):
// - search: a "-Shiny" row under each Pokemon row, linking to /pokemon/<id>shiny, a page for <id> showing the shiny sprite;
// - header: a second Formes line with the shiny version of every forme (Shiny, Mega-Shiny...);
//   on a shiny page, Evolution lists the shiny version of every stage.
//   Icons: PokeSprite's shiny box icons (npm run fill:sprites); without one, the normal icon marked with a star.
// Sprite additions to the Flavor tab:
// - Flavor tab: every sprite section in two rows, normal (front, back) then shiny (front, back);
// - Flavor tab: the sets downloaded from PokeAPI/sprites (npm run fill:sprites), one section per set.
//   <client>/pokeapi/index.json lists the sprite ids each directory has, so a section never shows a missing image.
// Koraidon's builds and Miraidon's modes (RIDE): a "Ride formes" header line and a Flavor section each.
(function () {
	var four = function (d) { return [[d, d + '-back'], [d + '-shiny', d + '-back-shiny']]; };
	var GROUPS = [
		// [title, existing section it goes after (none: at the end), rows of directories, image class]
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
		['Box icons (Gen 5, Gen 6, Gen 7)', '', [['icons-gen5', 'icons-gen6', 'icons-gen7']], 'pokeapi-icon']
	];
	// Scarlet/Violet ride forms, not Dex species (no battle data): a "Ride formes" line in the header,
	// and a Flavor section each from gen9sv, plus official artwork where PokeAPI has it (sprite id <species>-<forme id>).
	var RIDE = {
		koraidon: ['Limited Build', 'Sprinting Build', 'Swimming Build', 'Gliding Build'],
		miraidon: ['Low-Power Mode', 'Drive Mode', 'Aquatic Mode', 'Glide Mode']
	};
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
		var species = Dex.species.get(panel.id), groups = GROUPS.slice();
		// [..., sprite id] as the 5th item; reversed so they come out in order
		$.each((RIDE[species.id] || []).slice().reverse(), function (i, name) {
			groups.push([species.name + ' ' + name + ' (Scarlet/Violet)', 'Animated Gen 6-9 sprites', four('gen9sv').concat([['artwork', 'artwork-shiny']]), 'pokeapi-large', species.id + '-' + toID(name)]);
		});
		var $chart = panel.$('.utilichart');
		$.each(groups, function (i, g) {
			var rows = [], id = g[4] || species.spriteid;
			$.each(g[2], function (j, row) {
				var imgs = $.map($.grep(row, function (d) { return has(d, id); }), function (d) {
					return $('<img loading="lazy" />').addClass(g[3] || '').attr('src', src(d, id))[0];
				});
				if (imgs.length) rows = rows.concat(spritesTable(imgs));
			});
			if (!rows.length) return;
			var section = [$('<li class="resultheader"><h3>' + g[0] + ' <small>(PokeAPI)</small></h3></li>')[0],
				$('<li class="content"></li>').append(rows)[0]];
			var $after = $chart.find('li.resultheader h3').filter(function () { return $(this).text() === g[1]; })
				.closest('li').next();
			if ($after.length) $after.after(section);
			else $chart.append(section);
		});
	}

	// "<species id>shiny" (not itself a species) -> that species, else null.
	function shinyOf(id) {
		id = toID(id);
		if (id.slice(-5) !== 'shiny' || Dex.species.get(id).exists) return null;
		var species = Dex.species.get(id.slice(0, -5));
		return species.exists ? species : null;
	}
	// Style for a 40x30 icon box showing the species' shiny icon; $el gets "shiny-noicon" when there is none.
	function setShinyIcon($el, species) {
		var id = species.spriteid, style;
		// Gen 7 icons: the sheet's own icons recolored, aligned at this offset on PokeSprite's 68x56 canvas
		if (has('picon-shiny', id)) style = 'background:transparent url(' + src('picon-shiny', id) + ') no-repeat -14px -25px';
		// shortcut: Gen 8 icons are drawn bigger than the 40x30 box, so they are shown whole at half size; crop per icon if that looks too small.
		else if (has('picon-shiny-gen8', id)) style = 'background:transparent url(' + src('picon-shiny-gen8', id) + ') no-repeat center / 34px 28px;image-rendering:pixelated';
		$el.attr('style', style || Dex.getPokemonIcon(species)).toggleClass('shiny-noicon', !style);
	}

	function addShinyHeader(panel, isShiny) {
		var $sprite = panel.$('img.sprite').first();
		var normal = $sprite.attr('src') || '', shiny = normal.replace('/sprites/gen5/', '/sprites/gen5-shiny/');
		if (shiny === normal) return;
		var species = Dex.species.get(panel.id), url = '/pokemon/' + panel.id;
		var link = function (href) { return $('<a data-target="replace"></a>').attr('href', href); };
		var probe = new Image();
		probe.onload = function () {
			if (isShiny) {
				$sprite.attr('src', shiny);
				panel.$('h1 a').first().attr('href', url + 'shiny').append('<small>-Shiny</small>');
				panel.$('table.evos td > div').each(function () {
					var $name = $(this).children('a, strong').first(), $a = $name.filter('a');
					var stage = $a.length ? Dex.species.get($a.attr('href').split('/').pop()) : species;
					var $icon = $name.find('.picon');
					ready.always(function () { setShinyIcon($icon, stage); });
					$a.attr('href', '/pokemon/' + stage.id + 'shiny');
					$name.append('<small>-Shiny</small>');
				});
			}

			// Formes, second line: the shiny version of each forme upstream lists (base + otherFormes), linked
			// like them; on a shiny page that one is the current one.
			var base = species.forme ? Dex.species.get(species.baseSpecies) : species;
			var $shinyLine = $('<div></div>');
			$.each([base.id].concat(base.otherFormes || []), function (i, formeId) {
				var forme = Dex.species.get(formeId), name = forme.id === base.id ? base.baseForme : forme.forme;
				var $icon = $('<span class="picon"></span>');
				ready.always(function () { setShinyIcon($icon, forme); });
				$shinyLine.append(i ? ', ' : '', (isShiny && forme.id === species.id ? $('<strong></strong>') : link('/pokemon/' + forme.id + 'shiny'))
					.append($icon, (name ? name + '-' : '') + 'Shiny'));
			});
			var $dd = panel.$('.dexentry dt').filter(function () { return $(this).text() === 'Formes:'; }).next('dd');
			if ($dd.length) {
				if (isShiny) $dd.children('strong').replaceWith(function () { return link(url).append($(this).contents()); });
				var $req = $dd.children('div').first(); // "Must hold ..." stays last
				if ($req.length) $req.before($shinyLine);
				else $dd.append($shinyLine);
			} else {
				// No other formes: Formes becomes "Base" over "Shiny", where upstream puts it (after Evolution).
				var $base = (isShiny ? link(url) : $('<strong></strong>'))
					.append($('<span class="picon"></span>').attr('style', Dex.getPokemonIcon(species)), species.baseForme || 'Base');
				panel.$('.dexentry dt').filter(function () { return $(this).text() === 'Evolution:'; }).next('dd')
					.after($('<dt>Formes:</dt>'), ' ', $('<dd></dd>').append($base, $shinyLine));
			}
		};
		probe.src = shiny;
	}

	// Like upstream's "Cosmetic formes": names with the species icon, no links (they have no page).
	function addRideFormes(panel) {
		var species = Dex.species.get(panel.id), names = RIDE[species.id];
		if (!names) return;
		var icon = '<span class="picon" style="' + Dex.getPokemonIcon(species) + '"></span>';
		panel.$('.dexentry dt').filter(function () { return $(this).text() === 'Evolution:'; }).parent()
			.append('<dt>Ride formes:</dt> ', $('<dd></dd>').html($.map(names, function (n) { return icon + n; }).join(', ')));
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
		var shinyBase = shinyOf(id);
		initialize.call(this, shinyBase ? shinyBase.id : id);
		addShinyHeader(this, !!shinyBase);
		addRideFormes(this);
	};
	proto.renderDetails = function () {
		renderDetails.apply(this, arguments);
		splitShinyRows(this);
		if (index) addSections(this);
		else waiting.push(this);
	};

	// Search: with a query typed, a "-Shiny" row (id "<id>shiny") under each Pokemon row; not where Pokemon rows are filters.
	var search = BattleSearch.prototype, find = search.find, renderRow = search.renderRow;
	search.find = function () {
		var changed = find.apply(this, arguments);
		if (changed && this.q && !this.engine.filterLabel('pokemon')) {
			this.resultSet = $.map(this.resultSet, function (row) {
				return row[0] === 'pokemon' && Dex.species.get(row[1]).num > 0 ? [row, ['pokemon', row[1] + 'shiny'].concat(row.slice(2))] : [row];
			});
			this.renderedIndex = 0;
			this.renderingDone = false;
			this.updateScroll();
		}
		return changed;
	};
	search.renderRow = function (id, type) {
		var species = type === 'pokemon' && shinyOf(id);
		if (!species) return renderRow.apply(this, arguments);
		var args = [].slice.call(arguments);
		args[0] = species.id;
		var $row = $(renderRow.apply(this, args)), $a = $row.find('a');
		if ($a.attr('href')) $a.attr('href', $a.attr('href') + 'shiny');
		setShinyIcon($row.find('.iconcol span'), species);
		$row.find('.pokemonnamecol').append('<small>-Shiny</small>');
		return $row[0].outerHTML;
	};
})();
