window.GrandUI = (() => {
    const svgNS = 'http://www.w3.org/2000/svg';
    const meters = new Intl.NumberFormat('fr-BE');

    function element(tag, className, value) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (value) node.textContent = value;
        return node;
    }

    function svg(tag, attrs) {
        const node = document.createElementNS(svgNS, tag);
        Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
        return node;
    }

    function minimap(line, spawn) {
        const xs = line.map(p => p.x), zs = line.map(p => p.z);
        const minX = Math.min(...xs), minZ = Math.min(...zs);
        const width = Math.max(1, Math.max(...xs) - minX), depth = Math.max(1, Math.max(...zs) - minZ);
        const scale = Math.min(148 / width, 59 / depth);
        const ox = 90 - width * scale / 2, oz = 42 - depth * scale / 2;
        const x = p => (ox + (p.x - minX) * scale).toFixed(1);
        const y = p => (oz + (p.z - minZ) * scale).toFixed(1);
        const points = line.filter((_, i) => i % 2 === 0 || i === line.length - 1).map(p => x(p) + ',' + y(p)).join(' ');
        const map = svg('svg', {class:'course-map',viewBox:'0 0 180 84','aria-hidden':'true',focusable:'false'});
        map.append(svg('polyline',{points}));
        const start = spawn && Number.isFinite(spawn.x) && Number.isFinite(spawn.z) ? spawn : line[0];
        map.append(svg('circle',{class:'course-start',cx:x(start),cy:y(start),r:3.7}));
        return map;
    }

    function keepKeyboardPilotFocus() {
        const roster = document.getElementById('driver-grid');
        if (!roster || roster.dataset.focusRestored) return;
        roster.dataset.focusRestored = '1';
        // Selecting a pilot rebuilds the cards. Retain the active button for keyboard users.
        roster.addEventListener('click', event => {
            if (event.detail !== 0) return;
            const card = event.target.closest('button[data-driver]');
            if (!card || card !== document.activeElement) return;
            const id = card.dataset.driver;
            requestAnimationFrame(() => {
                if (document.activeElement !== document.body) return;
                const current = [...roster.querySelectorAll('button[data-driver]')]
                    .find(item => item.dataset.driver === id);
                if (current) current.focus({preventScroll:true});
            });
        }, true);
    }

    function setupCourseView(grid) {
        const toolbar = element('div','course-view-toolbar');
        const legend = element('p','course-legend','Point blanc : départ');
        legend.append(element('span','course-legend-dot'));
        const switcher = element('div','course-view-switch');
        switcher.setAttribute('role','group');
        switcher.setAttribute('aria-label','Présentation des circuits');
        const modes = ['plans','liste'];
        let selected = 'plans';
        try {
            const saved = localStorage.getItem('kx-course-view');
            if (modes.includes(saved)) selected = saved;
        } catch { /* local play remains available with storage disabled */ }
        const buttons = modes.map(mode => {
            const button = element('button','',mode === 'plans' ? 'Plans' : 'Liste');
            button.type = 'button';
            button.setAttribute('aria-controls',grid.id);
            return button;
        });
        function use(mode) {
            grid.dataset.view = mode;
            buttons.forEach((button,index) => button.setAttribute('aria-pressed',String(modes[index] === mode)));
            try { localStorage.setItem('kx-course-view',mode); } catch { /* optional preference */ }
        }
        buttons.forEach((button,index) => button.addEventListener('click',() => use(modes[index])));
        switcher.append(...buttons);
        toolbar.append(legend,switcher);
        grid.before(toolbar);
        use(selected);
    }

    function setupGarageRibbon() {
        const actions = document.querySelector('#driver-select .driver-actions');
        const detail = document.getElementById('driver-detail');
        if (!actions || !detail || actions.querySelector('.driver-ready')) return;
        const readiness = element('p','driver-ready');
        const label = element('span','driver-ready-label','AU VOLANT');
        const identity = element('strong');
        readiness.append(label,identity);
        actions.prepend(readiness);
        function update() {
            const name = detail.querySelector('.driver-identity h2')?.textContent?.trim() || '';
            if (name !== identity.textContent) identity.textContent = name;
            readiness.hidden = !name;
        }
        new MutationObserver(update).observe(detail,{childList:true});
        update();
    }

    function refresh() {
        setupGarageRibbon();
        keepKeyboardPilotFocus();
        const first = document.getElementById('btn-level1');
        if (!first || !window.KITT) return;
        let grid = document.getElementById('grand-course-grid');
        if (!grid) {
            grid = element('div');
            grid.id = 'grand-course-grid';
            first.before(grid);
            setupCourseView(grid);
        }
        for (let level = 1; level <= 10; level++) {
            const button = document.getElementById(level === 4 ? 'btn-custom' : 'btn-level' + level);
            const data = KITT.levelData[level], theme = RacerTracks.themes[level];
            if (!button || !data?.line?.length || !theme) continue;
            const distance = meters.format(Math.round(data.length));
            const checkpoints = data.checkpoints?.length ?? 0;
            const label = element('span','course-number',String(level).padStart(2,'0'));
            label.append(element('b','course-code',level === 4 ? 'ATELIER' : theme.country));
            const stats = element('span','course-distance',distance + ' m / tour');
            stats.append(element('i','course-gates',checkpoints + ' CP'));
            button.classList.add('course-choice');
            button.style.setProperty('--course-accent','#' + theme.accent.toString(16).padStart(6,'0'));
            button.replaceChildren(label,minimap(data.line,data.spawn),element('strong','',theme.name),
                element('span','course-country',theme.destination),stats);
            button.setAttribute('aria-label',theme.name + ' : ' + theme.destination + ', ' + distance +
                ' mètres par tour, ' + checkpoints + ' points de contrôle');
            grid.append(button);
        }
    }
    return {refresh};
})();
