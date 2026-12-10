/*** Local integration (loaded after js/pokedex-pokemon.js by scripts/build-site.ps1; upstream files are untouched) ***/
// Adds the animated sprite sets downloaded from PokeAPI/sprites (npm run fill:sprites) to the Flavor tab.
// <client>/pokeapi/index.json lists the sprite ids each directory has, so a section never shows a missing image.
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

	function has(dir, id) {
		return !!(index[dir] && index[dir].lookup[id]);
	}
	function addSections(panel) {
		var id = Dex.species.get(panel.id).spriteid;
		var $chart = panel.$('.utilichart');
		$.each(GROUPS, function (i, g) {
			var dir = g[2], buf = '';
			$.each([[dir, dir + '-shiny'], [dir + '-back', dir + '-back-shiny']], function (j, row) {
				var cells = $.grep(row, function (d) { return has(d, id); });
				if (!cells.length) return;
				buf += '<table class="sprites"><tr>';
				$.each(cells, function (k, d) {
					buf += '<td><img src="' + Dex.resourcePrefix + 'pokeapi/' + d + '/' + id + index[d].ext + '" /></td>';
				});
				buf += '</tr></table>';
			});
			if (!buf) return;
			buf = '<li class="resultheader"><h3>' + g[0] + ' <small>(PokeAPI)</small></h3></li>' +
				'<li class="content">' + buf + '<div style="clear:left"></div></li>';
			var $after = $chart.find('li.resultheader h3').filter(function () { return $(this).text() === g[1]; })
				.closest('li').next('li.content');
			if ($after.length) $after.after(buf);
			else $chart.append(buf);
		});
	}

	// Missing index (fill:sprites not run yet): the tab stays as upstream renders it.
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

	var renderDetails = PokedexPokemonPanel.prototype.renderDetails;
	PokedexPokemonPanel.prototype.renderDetails = function () {
		renderDetails.apply(this, arguments);
		if (index) addSections(this);
		else waiting.push(this);
	};
})();
