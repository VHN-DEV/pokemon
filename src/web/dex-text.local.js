// Loaded right after battledata.js (scripts/build-site.ps1).
// The client now keeps move/item/ability descriptions in BattleText, read through Dex.text.get();
// the Dex pages still read .desc/.shortDesc from the data objects, which no longer carry them.
['moves', 'items', 'abilities'].forEach(function (table) {
	var get = Dex[table].get;
	Dex[table].get = function () {
		var effect = get.apply(this, arguments);
		if (effect && effect.exists && !effect.desc && !effect.shortDesc) {
			var text = Dex.text.get(effect);
			effect.desc = text.desc || text.shortDesc || '';
			effect.shortDesc = text.shortDesc || effect.desc;
		}
		return effect;
	};
});
