/*** Local integration (loaded after js/pokedex-pokemon.js by scripts/build-site.ps1; upstream files are untouched) ***/
// Hexagon chart of the base stats beside the stat bars on the Pokemon page (styles in src/web/pokedex.local.css).
(function () {
	// Clockwise from the top, as on the games' summary screens.
	var STATS = [['hp', 'HP', 'HP'], ['atk', 'Atk', 'Attack'], ['def', 'Def', 'Defense'],
		['spe', 'Spe', 'Speed'], ['spd', 'SpD', 'Sp. Def'], ['spa', 'SpA', 'Sp. Atk']];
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
		var stats = species.baseStats, bst = 0;
		$.each(STATS, function (i, s) { bst += stats[s[0]]; });
		var hue = Math.floor(bst / 6 * 180 / 255); // the bars' color formula, on the average stat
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
		svg += '<polygon class="value" style="fill:hsla(' + hue + ',85%,45%,.45);stroke:hsl(' + hue + ',75%,35%)" points="' +
			hexagon(function (stat) { return R * Math.min(stats[stat], MAX) / MAX; }) + '" />';
		return svg + '</svg>';
	}

	var proto = PokedexPokemonPanel.prototype, initialize = proto.initialize;
	proto.initialize = function () {
		initialize.apply(this, arguments);
		this.$('table.stats').parent().addClass('stats-with-chart').append(chart(Dex.species.get(this.id)));
	};
})();
