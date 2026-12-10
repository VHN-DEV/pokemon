/*** Local integration (loaded after js/pokedex-pokemon.js by scripts/build-site.ps1; upstream files are untouched) ***/
// Hexagon chart of the base stats beside the stat bars on the Pokemon page (styles in src/web/pokedex.local.css);
// each stat has a color of its own, on its bar and on its point of the chart.
(function () {
	// Clockwise from the top, as on the games' summary screens: [id, chart label, name, color].
	var STATS = [['hp', 'HP', 'HP', '#ef5350'], ['atk', 'Atk', 'Attack', '#f5913e'], ['def', 'Def', 'Defense', '#f2c53d'],
		['spe', 'Spe', 'Speed', '#ec6fad'], ['spd', 'SpD', 'Sp. Def', '#43bf86'], ['spa', 'SpA', 'Sp. Atk', '#5b8def']];
	// 112px wide: what is left beside the stats table. MAX fills the chart, like the bars (200px wide at 200).
	var C = 60, R = 40, MAX = 200;

	function point(i, r) {
		var a = Math.PI / 3 * i - Math.PI / 2;
		return [(C + r * Math.cos(a)).toFixed(1), (C + r * Math.sin(a)).toFixed(1)];
	}
	function hexagon(radiusOf) {
		return $.map(STATS, function (s, i) { return point(i, radiusOf(s[0])).join(','); }).join(' ');
	}

	function chart(species) {
		var stats = species.baseStats;
		var value = function (stat) { return R * Math.min(stats[stat], MAX) / MAX; };
		var label = 'Base stats: ' + $.map(STATS, function (s) { return s[2] + ' ' + stats[s[0]]; }).join(', ');
		var svg = '<svg class="stats-chart" width="112" height="112" viewBox="0 0 120 120" role="img" aria-label="' + label + '">';
		$.each([50, 100, 150, 200], function (i, v) {
			svg += '<polygon class="grid" points="' + hexagon(function () { return R * v / MAX; }) + '" />';
		});
		$.each(STATS, function (i, s) {
			var end = point(i, R), at = point(i, R + 11);
			svg += '<line class="grid" x1="' + C + '" y1="' + C + '" x2="' + end[0] + '" y2="' + end[1] + '" />';
			svg += '<text x="' + at[0] + '" y="' + at[1] + '">' + s[1] + '</text>';
		});
		svg += '<polygon class="value" points="' + hexagon(value) + '" />';
		$.each(STATS, function (i, s) {
			var at = point(i, value(s[0]));
			svg += '<circle cx="' + at[0] + '" cy="' + at[1] + '" r="2.5" style="fill:' + s[3] + '" />';
		});
		return svg + '</svg>';
	}

	var proto = PokedexPokemonPanel.prototype, initialize = proto.initialize;
	proto.initialize = function () {
		initialize.apply(this, arguments);
		// upstream colors a bar by its value; its rows come in BattleStatNames order
		var color = {}, order = Object.keys(BattleStatNames);
		$.each(STATS, function (i, s) { color[s[0]] = s[3]; });
		this.$('table.stats td.statbar span').each(function (i) {
			$(this).css({background: color[order[i]], borderColor: color[order[i]]});
		});
		this.$('table.stats').parent().addClass('stats-with-chart').append(chart(Dex.species.get(this.id)));
	};
})();
