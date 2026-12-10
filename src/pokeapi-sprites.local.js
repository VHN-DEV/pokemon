/*** Local integration (loaded after js/pokedex-pokemon.js by scripts/build-site.ps1; upstream files are untouched) ***/
// Sprite additions to the Pokemon page (styles in src/pokedex.local.css):
// - header: the shiny Gen 5 sprite on its own line under the main one, and a "Shiny" entry in Formes that swaps them;
// - Flavor tab: every sprite section in two rows, normal (front, back) then shiny (front, back);
// - Flavor tab: the animated sets downloaded from PokeAPI/sprites (npm run fill:sprites), one section per set.
//   <client>/pokeapi/index.json lists the sprite ids each directory has, so a section never shows a missing image.
(function () {
	var GROUPS = [
		// [title, existing section it goes after, directory]
		['Animated Gen 7 sprites (Ultra Sun/Ultra Moon)', 'Animated Gen 6-9 sprites', 'gen7ani'],
		['Animated Gen 5-style sprites', 'Gen 5 Sprites', 'gen5ani'],
		['Animated Gen 4 sprites (Platinum)', 'Gen 4 Sprites', 'gen4ani'],
		['Animated Gen 3 sprites (Emerald)', 'Gen 3 Sprites', 'gen3ani'],
		['Animated Gen 2 sprites (Crystal)', 'Gen 2 Sprites', 'gen2ani']
	];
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
		return !!(index[dir] && index[dir].lookup[id]);
	}
	function addSections(panel) {
		var id = Dex.species.get(panel.id).spriteid;
		var $chart = panel.$('.utilichart');
		$.each(GROUPS, function (i, g) {
			var dir = g[2], rows = [];
			$.each([[dir, dir + '-back'], [dir + '-shiny', dir + '-back-shiny']], function (j, row) {
				var imgs = $.map($.grep(row, function (d) { return has(d, id); }), function (d) {
					return $('<img />').attr('src', Dex.resourcePrefix + 'pokeapi/' + d + '/' + id + index[d].ext)[0];
				});
				if (imgs.length) rows = rows.concat(spritesTable(imgs));
			});
			if (!rows.length) return;
			var section = [$('<li class="resultheader"><h3>' + g[0] + ' <small>(PokeAPI)</small></h3></li>')[0],
				$('<li class="content"></li>').append(rows)[0]];
			var $after = $chart.find('li.resultheader h3').filter(function () { return $(this).text() === g[1]; })
				.closest('li').next('li.content');
			if ($after.length) $after.after(section);
			else $chart.append(section);
		});
	}

	function addShinyHeader(panel) {
		var $sprite = panel.$('img.sprite').first();
		var normal = $sprite.attr('src') || '', shiny = normal.replace('/sprites/gen5/', '/sprites/gen5-shiny/');
		if (shiny === normal) return;
		var probe = new Image();
		probe.onload = function () {
			var $other = $('<img alt="" width="96" height="96" />').attr('src', shiny);
			var $caption = $('<small class="sprite-caption">Shiny</small>');
			$sprite.wrap('<div class="sprite-stack"></div>').after($other, $caption);

			var $toggle = $('<span class="shiny-toggle" role="button" tabindex="0" aria-pressed="false"></span>')
				.append($('<span class="picon"></span>').css('background', 'url("' + shiny + '") no-repeat center / 48px 48px'), 'Shiny');
			var toggle = function () {
				var on = $toggle.attr('aria-pressed') !== 'true';
				$toggle.attr('aria-pressed', String(on));
				$sprite.attr('src', on ? shiny : normal);
				$other.attr('src', on ? normal : shiny);
				$caption.text(on ? 'Normal' : 'Shiny');
			};
			$toggle.on('click', toggle).on('keydown', function (e) {
				if (e.which === 13 || e.which === 32) { e.preventDefault(); toggle(); }
			});

			var $dd = panel.$('.dexentry dt').filter(function () { return $(this).text() === 'Formes:'; }).next('dd');
			if ($dd.length) {
				var $req = $dd.children('div').first(); // "Must hold ..." stays last
				if ($req.length) $req.before(', ', $toggle);
				else $dd.append(', ', $toggle);
			} else {
				// No other formes: Formes becomes "Base, Shiny", where upstream puts it (after Evolution).
				var species = Dex.species.get(panel.id);
				var $base = $('<strong></strong>').append($('<span class="picon"></span>').attr('style', Dex.getPokemonIcon(species)), species.baseForme || 'Base');
				panel.$('.dexentry dt').filter(function () { return $(this).text() === 'Evolution:'; }).next('dd')
					.after($('<dt>Formes:</dt>'), ' ', $('<dd></dd>').append($base, ', ', $toggle));
			}
		};
		probe.src = shiny;
	}

	// Missing index (fill:sprites not run yet): no PokeAPI sections.
	$.getJSON(Dex.resourcePrefix + 'pokeapi/index.json').done(function (data) {
		$.each(data, function (dir, d) {
			d.lookup = {};
			$.each(d.ids, function (i, id) { d.lookup[id] = true; });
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
	proto.initialize = function () {
		initialize.apply(this, arguments);
		addShinyHeader(this);
	};
	proto.renderDetails = function () {
		renderDetails.apply(this, arguments);
		splitShinyRows(this);
		if (index) addSections(this);
		else waiting.push(this);
	};
})();
