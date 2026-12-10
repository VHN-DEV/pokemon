/*** Local integration (loaded after js/pokedex-search.js by scripts/build-site.ps1; upstream files are untouched) ***/
// Finding things with less scrolling (styles in src/web/pokedex.local.css):
// - result lists over PAGE rows come in pages with a pager; the filter line and sort row head every page;
// - sort row: an arrow under the sorted column gives the direction (click: sort, again: reverse, a third time: off);
// - Pokemon and Moves tabs: one-click filter chips above the list, a type symbol per type (and move categories);
// - rows kept by a filter, or listed under a "Fire-type Pokemon"-style section, mark what matched
//   (type or category icon, ability, tier), as the typed text is marked in names;
// - Pokemon page, Moves tab: a bar of the learnset sections (Level-up, TM/HM, Egg...) shows one section at a time;
// - type symbols (src/web/type-icons) in place of the pixel type badges, in every list;
// - a light/dark toggle (bottom right).
(function () {
	var PAGE = 50;
	var TYPES = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying',
		'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
	// Sort columns whose plain sort is high to low (the engine sorts names and types A to Z).
	var HIGH_FIRST = {hp: 1, atk: 1, def: 1, spa: 1, spd: 1, spe: 1, bst: 1, power: 1, accuracy: 1, pp: 1};
	var search = BattleSearch.prototype;

	// Every list renders types through Dex.getTypeIcon. Types without a symbol (???, Stellar) keep the badge.
	var getTypeIcon = Dex.getTypeIcon;
	Dex.getTypeIcon = function (type, b) {
		var name = Dex.types.get(type).name;
		if ($.inArray(name, TYPES) < 0) return getTypeIcon.apply(this, arguments);
		return '<img src="/images/type-icons/' + name.toLowerCase() + '.svg" alt="' + name + '" title="' + name +
			'" width="18" height="18" class="dex-typeicon' + (b ? ' b' : '') + '" />';
	};

	/* --- Pages --- */

	// Rows rendered as upstream's updateScroll renders them.
	function renderRows(s, rows) {
		var buf = '';
		$.each(rows, function (i, row) {
			var label, error = '';
			if ((label = s.engine.filterLabel(row[0]))) error = '<span class="col filtercol"><em>' + label + '</em></span>';
			else if ((label = s.engine.illegalLabel(row[1]))) error = '<span class="col illegalcol"><em>' + label + '</em></span>';
			buf += s.renderRow(row[1], row[0], row.length > 3 ? row[2] : 0, row.length > 3 ? row[3] : 0, error,
				row[1] in s.cur ? ' class="cur"' : '');
		});
		return buf;
	}
	// Previous, first, current +-1, last, next.
	function pager(page, pages, count) {
		var nums = [0], buf = '';
		for (var p = Math.max(1, page - 1); p <= Math.min(pages - 2, page + 1); p++) nums.push(p);
		nums.push(pages - 1);
		function button(p, text, label) {
			var current = p === page && !label;
			return '<button type="button" class="button" value="' + p + '"' + (label ? ' aria-label="' + label + '"' : '') +
				(current ? ' aria-current="page"' : '') + (current || p < 0 || p >= pages ? ' disabled' : '') + '>' + text + '</button>';
		}
		buf += button(page - 1, '<i class="fa fa-chevron-left"></i>', 'Previous page');
		$.each(nums, function (i, p) {
			if (i && p > nums[i - 1] + 1) buf += '<span class="dex-gap">&hellip;</span>';
			buf += button(p, p + 1);
		});
		buf += button(page + 1, '<i class="fa fa-chevron-right"></i>', 'Next page');
		return '<nav class="dex-pager" aria-label="Result pages">' + buf +
			'<span class="dex-pager-info">' + count + ' results</span></nav>';
	}
	function bindPager(s) {
		if ($.data(s.el, 'dexPager')) return;
		$.data(s.el, 'dexPager', true);
		// Bound on the results element and not bubbling: the panel's own click handler would focus the search box
		// (opening the keyboard on phones).
		s.$el.on('click', '.dex-pager button', function (e) {
			e.preventDefault();
			e.stopPropagation();
			s.dexPage = +this.value;
			s.renderingDone = false;
			s.updateScroll();
			s.$viewport.scrollTop(0);
			// the first row becomes the keyboard selection, as after a search (Enter opens it)
			s.$el.find('.result a').first().trigger('mouseover');
		});
	}
	var updateScroll = search.updateScroll;
	search.updateScroll = function () {
		var set = this.resultSet;
		if (this.renderingDone || !set) return updateScroll.apply(this, arguments);
		var head = 0;
		while (head < set.length && /^(html|sort)/.test(set[head][0])) head++;
		if (set.length - head <= PAGE) return updateScroll.apply(this, arguments);
		if (set !== this.dexPagedSet) {
			this.dexPagedSet = set;
			this.dexPage = 0;
			this.dexCount = $.grep(set, function (row) { return !/^(html|sort|header)/.test(row[0]); }).length;
		}
		var pages = Math.ceil((set.length - head) / PAGE), page = Math.min(this.dexPage, pages - 1);
		var from = head + page * PAGE, rows = set.slice(from, from + PAGE);
		// a page starting inside a section repeats that section's header
		if (rows[0][0] !== 'header') {
			for (var i = from - 1; i >= head; i--) {
				if (set[i][0] === 'header') { rows.unshift(set[i]); break; }
			}
		}
		this.el.innerHTML = '<ul class="utilichart">' + renderRows(this, set.slice(0, head).concat(rows)) + '</ul>' +
			pager(page, pages, this.dexCount);
		this.renderedIndex = set.length;
		this.renderingDone = true;
		bindPager(this);
	};

	/* --- Sort direction --- */

	$.each(['renderPokemonSortRow', 'renderMoveSortRow'], function (i, name) {
		var render = search[name];
		search[name] = function () {
			var html = render.apply(this, arguments);
			if (!this.sortCol) return html;
			var highFirst = !HIGH_FIRST[this.sortCol] === !!this.engine.reverseSort;
			return html.replace('class="sortrow"', 'class="sortrow ' + (highFirst ? 'dex-desc' : 'dex-asc') + '"');
		};
	});

	/* --- Why a row is listed --- */

	// What the list is narrowed by: its filters, plus what "Fire-type Pokémon"-style section headers name.
	function terms(s) {
		if (s.dexTerms && s.dexTermsOf === s.resultSet) return s.dexTerms;
		var found = (s.filters || []).slice();
		$.each(s.resultSet || [], function (i, row) {
			var m;
			if (row[0] !== 'header') return;
			if ((m = /^(.+)-type (?:Pokémon|moves)$/.exec(row[1]))) found.push(['type', m[1]]);
			else if ((m = /^(Physical|Special|Status) moves$/.exec(row[1]))) found.push(['category', m[1]]);
			else if ((m = /^(.+) Pokémon$/.exec(row[1]))) found.push(['ability', m[1]]);
		});
		s.dexTermsOf = s.resultSet;
		return (s.dexTerms = found);
	}
	function markText($cols, text) {
		$cols.contents().filter(function () {
			return this.nodeType === 3 && this.nodeValue === text;
		}).wrap('<mark class="dex-hit"></mark>');
	}
	function mark(s, html) {
		var found = terms(s);
		if (!found.length) return html;
		var $row = $(html);
		$.each(found, function (i, f) {
			if (f[0] === 'type') $row.find('.typecol img[src$="/type-icons/' + f[1].toLowerCase() + '.svg"]').addClass('dex-hit');
			else if (f[0] === 'category') $row.find('.typecol img[src$="/categories/' + f[1] + '.png"]').addClass('dex-hit');
			else if (f[0] === 'ability') markText($row.find('.abilitycol, .twoabilitycol'), f[1]);
			else if (f[0] === 'tier') markText($row.find('.numcol'), f[1]);
		});
		return $row[0].outerHTML;
	}
	// Only the instance methods: BattleSearch.renderPokemonRow etc. (used by entry pages) keep the upstream functions.
	$.each(['renderPokemonRow', 'renderMoveRow'], function (i, name) {
		var render = search[name];
		search[name] = function () {
			return mark(this, render.apply(this, arguments));
		};
	});

	/* --- Quick filter chips (Pokemon and Moves tabs) --- */

	function chip(entry, name, cls) {
		return '<button type="button" class="dex-chip ' + cls + '" data-entry="' + entry + '" aria-pressed="false">' + name + '</button>';
	}
	// A type is its symbol (src/web/type-icons); the name is the tooltip and the accessible name.
	function typeChip(type) {
		return '<button type="button" class="dex-chip dex-type" data-entry="type|' + type + '" aria-pressed="false" title="' + type +
			'" aria-label="' + type + '"><img src="/images/type-icons/' + type.toLowerCase() + '.svg" alt="" width="24" height="24"></button>';
	}
	var panel = PokedexSearchPanel.prototype, initialize = panel.initialize, updateFilters = panel.updateFilters;
	panel.initialize = function () {
		initialize.apply(this, arguments);
		var typed = this.search && this.search.engine.typedSearch, kind = typed && typed.searchType;
		if (kind !== 'pokemon' && kind !== 'move') return;
		var buf = '', self = this;
		$.each(TYPES, function (i, t) { buf += typeChip(t); });
		if (kind === 'move') {
			$.each(['Physical', 'Special', 'Status'], function (i, c) { buf += chip('category|' + c, c, 'dex-' + c.toLowerCase()); });
		}
		$('<div class="dex-chips dex-filters" role="group" aria-label="Quick filters">' + buf + '</div>')
			// under the form, not in it: the pinned header stays short (title, tabs, search box)
			.insertAfter(this.$('form.pokedex'))
			.on('click', 'button', function (e) {
				// not bubbling to the panel, which would focus the search box (the keyboard on phones)
				e.preventDefault();
				e.stopPropagation();
				if (this.getAttribute('aria-pressed') === 'true') {
					self.search.engine.removeFilter(this.getAttribute('data-entry').split('|'));
					self.search.filters = self.search.engine.filters;
				} else {
					self.search.addFilter(this);
				}
				// as when a filter is picked from the results: the typed text is cleared
				self.$searchbox.val('');
				self.find('');
			});
		this.updateFilters();
	};
	panel.updateFilters = function () {
		updateFilters.apply(this, arguments);
		var active = {};
		$.each((this.search && this.search.engine.filters) || [], function (i, f) { active[f[0] + '|' + f[1]] = true; });
		this.$('.dex-filters .dex-chip').each(function () {
			this.setAttribute('aria-pressed', active[this.getAttribute('data-entry')] ? 'true' : 'false');
		});
	};

	/* --- Learnset sections (Pokemon page) --- */

	var pokemon = PokedexPokemonPanel.prototype, renderFullLearnset = pokemon.renderFullLearnset, selectTab = pokemon.selectTab;
	pokemon.selectTab = function () {
		this.$('.dex-sections').remove();
		return selectTab.apply(this, arguments);
	};
	pokemon.renderFullLearnset = function () {
		renderFullLearnset.apply(this, arguments);
		this.$('.dex-sections').remove();
		var self = this, $chart = this.$('.utilichart'), sections = [], total = 0;
		$chart.children('li').each(function () {
			if ($(this).hasClass('resultheader')) sections.push({name: $(this).text(), count: 0});
			else if (sections.length) { sections[sections.length - 1].count++; total++; }
			$(this).attr('data-section', sections.length - 1);
		});
		if (sections.length < 2) return;
		// The tab bar and this bar are pinned together while the list scrolls.
		if (!this.$('.dex-tabs').length) this.$('.tabbar').wrap('<div class="dex-tabs"></div>');
		var $bar = $('<div class="dex-chips dex-sections" role="group" aria-label="Learnset sections"></div>');
		$.each([{name: 'All', count: total}].concat(sections), function (i, section) {
			$('<button type="button" class="dex-chip"></button>').val(i - 1).attr('aria-pressed', i ? 'false' : 'true')
				.text(section.name + ' ').append($('<small></small>').text(section.count)).appendTo($bar);
		});
		$bar.appendTo(this.$('.dex-tabs')).on('click', 'button', function (e) {
			e.preventDefault();
			var section = this.value;
			$(this).attr('aria-pressed', 'true').siblings().attr('aria-pressed', 'false');
			$chart.children('li').each(function () {
				$(this).toggle(section === '-1' || this.getAttribute('data-section') === section);
			});
			// if the list's top is scrolled away, bring it back under the pinned bars
			var top = $chart.offset().top - self.$el.offset().top + self.$el.scrollTop() - self.$('.dex-tabs').outerHeight();
			if (self.$el.scrollTop() > top) self.$el.scrollTop(top);
		});
	};

	/* --- Light / dark theme --- */

	// The stored choice (else the system's) is applied in <head> by scripts/build-site.ps1, before anything is drawn.
	var root = document.documentElement;
	var $toggle = $('<button type="button" class="dex-theme-toggle" aria-label="Dark mode">' +
		'<span class="dex-knob"><span class="dex-sun"></span><span class="dex-moon"></span></span></button>');
	$toggle.find('.dex-sun').attr('style', Dex.getPokemonIcon('solrock'));
	$toggle.find('.dex-moon').attr('style', Dex.getPokemonIcon('lunatone'));
	function showTheme() {
		var dark = root.getAttribute('data-theme') === 'dark';
		$toggle.attr({'aria-pressed': String(dark), title: dark ? 'Switch to light mode' : 'Switch to dark mode'});
	}
	$toggle.on('click', function () {
		var theme = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
		root.setAttribute('data-theme', theme);
		try { localStorage.setItem('dex-theme', theme); } catch (e) {}
		showTheme();
	});
	showTheme();
	$(function () { $toggle.appendTo('body'); });
})();
