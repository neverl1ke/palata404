/* The plan owns the overlay and battle lifecycle. The file only reads previews. */
globalThis.PalataLowerDossier = (() => {
    'use strict';
    const rarities = ['Звичайний', 'Незвичайний', 'Рідкісний', 'Дуже рідкісний', 'Унікальний'];
    const percent = points => (points / 100).toFixed(2).replace('.', ',') + '%';
    const count = (boss, entry) => entry.owned.length + '/' + boss.trophies.length;
    const complete = (boss, entry) => entry.owned.length === boss.trophies.length;

    function node(tag, name, ...children) {
        const element = document.createElement(tag);
        element.className = name;
        element.append(...children);
        return element;
    }
    function photo(src, alt = '') {
        const image = node('img', '');
        image.src = src;
        image.alt = alt;
        image.draggable = false;
        return image;
    }
    function button(name, action, ...children) {
        const key = node('button', name, ...children);
        key.type = 'button';
        key.addEventListener('click', action);
        return key;
    }
    function cross(name, action) {
        const key = button(name, action, '×');
        key.setAttribute('aria-label', 'Закрити');
        return key;
    }

    // Scope keys to the active sheet even when the plan beneath has shortcuts.
    function dialog(name, label, close) {
        const panel = node('section', name);
        panel.lang = 'uk';
        panel.tabIndex = -1;
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-label', label);
        panel.setAttribute('aria-modal', 'true');
        const stop = event => event.stopPropagation();
        for (const type of ['click', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'keyup']) {
            panel.addEventListener(type, stop);
        }
        panel.addEventListener('keydown', event => {
            stop(event);
            if (event.key === 'Escape') {
                event.preventDefault();
                if (!event.repeat) close();
            }
            if (event.key === 'Tab') {
                const buttons = Array.from(panel.querySelectorAll('button:enabled'));
                const current = buttons.indexOf(document.activeElement);
                if (current < 0 || (event.shiftKey ? current === 0 : current === buttons.length - 1)) {
                    event.preventDefault();
                    buttons[event.shiftKey ? buttons.length - 1 : 0].focus({preventScroll:true});
                }
            }
        });
        return panel;
    }

    function bonus(boss, entry) {
        const active = complete(boss, entry);
        return node('div', 'ld-bonus' + (active ? ' ld-active' : ''),
            active ? 'Активно постійно' : 'Бонус за 5/5', node('b', '', boss.bonusText));
    }
    function pity(entry, gain) {
        const gauge = node('progress', '');
        gauge.max = PalataLowerCatalog.PITY_LIMIT;
        gauge.value = entry.pityPoints;
        gauge.setAttribute('aria-label', 'Гарантія трофея');
        const label = gain ? 'Гарантія  +' + gain + ' без трофея' : 'Гарантія';
        return node('div', 'ld-pity', label, gauge, node('b', '', entry.pityPoints + '/' + gauge.max));
    }
    function details(trigger, boss, entry, slot, mode) {
        const book = trigger.closest('.ld-book');
        const trophy = boss.trophies[slot];
        const owned = entry.owned.includes(trophy.id);
        function dismiss() {
            veil.remove();
            book.inert = false;
            trigger.focus({preventScroll:true});
        }
        const veil = dialog('ld-detail', trophy.name, dismiss);
        const picture = node('figure', 'ld-evidence', photo(trophy.image));
        if (trophy.temporary) picture.append(node('span', 'ld-draft', 'Ескіз'));
        if (owned) picture.append(node('strong', 'ld-stamp', '✓ Зібрано'));
        const rates = node('dl', 'ld-rates');
        for (const [key, level] of Object.entries(PalataLowerCatalog.modes)) {
            const chance = PalataLowerCatalog.preview(boss, entry, key).chances[slot];
            rates.append(node('div', key === mode ? 'ld-selected' : '',
                node('dt', '', level.name), node('dd', '', percent(chance))));
        }
        const card = node('article', 'ld-sheet ld-note',
            cross('ld-detail-close', dismiss),
            picture,
            node('div', 'ld-notes',
                node('span', 'ld-source', boss.name + '  /  Справа № ' + boss.room),
                node('h3', '', trophy.name),
                node('strong', 'ld-rarity', rarities[slot] + ' трофей'),
                node('p', '', trophy.story),
                rates,
                bonus(boss, entry)));
        if (!complete(boss, entry)) {
            const gains = Object.values(PalataLowerCatalog.modes).map(level => '+' + level.pity).join(' / ');
            card.append(node('p', 'ld-rule', 'Перемога без трофея дає ' + gains + ' бали залежно від складності. '
                + 'За ' + PalataLowerCatalog.PITY_LIMIT + ' балів отримаєш найрідкісніший із відсутніх трофеїв. Новий трофей обнуляє шкалу.'));
        }
        veil.append(card);
        veil.addEventListener('click', event => { if (event.target === veil) dismiss(); });
        book.after(veil);
        book.inert = true;
        veil.focus({preventScroll:true});
    }

    function slots(boss, entry, mode) {
        const strip = node('div', 'ld-slots');
        const chances = PalataLowerCatalog.preview(boss, entry, mode || 'normal').chances;
        boss.trophies.forEach((trophy, index) => {
            const owned = entry.owned.includes(trophy.id);
            const caption = owned ? '✓ зібрано' : percent(chances[index]);
            const key = button('ld-slot', () => details(key, boss, entry, index, mode),
                photo(trophy.image), node('span', owned ? 'ld-stamp' : '', caption));
            key.dataset.trophy = trophy.id;
            key.dataset.owned = String(owned);
            key.setAttribute('aria-label', trophy.name + ', ' + caption);
            key.setAttribute('aria-haspopup', 'dialog');
            strip.append(key);
        });
        return strip;
    }

    function open(host, boss, entry, actions) {
        const close = () => actions.close();
        const panel = dialog('ld-panel ld-dossier', 'Досьє · ' + boss.name, close);
        panel.dataset.boss = boss.id;
        const portrait = node('figure', 'ld-photo', photo(boss.art.portrait, boss.name),
            node('figcaption', '', '«' + boss.quote + '»'));
        if (boss.art.patient) {
            const card = node('span', 'ld-badge', photo(boss.art.patient, boss.doctor));
            card.dataset.room = boss.room;
            portrait.append(card);
        }
        if (boss.art.temporary) portrait.append(node('span', 'ld-draft', 'Ескіз портрета'));
        const left = node('aside', 'ld-plate', portrait, node('p', 'ld-hint', node('strong', '', boss.profession + '. '), boss.hint));
        const heading = node('header', 'ld-head',
            photo('assets/ui/wardrobe/requested-header-emblem.webp'),
            node('div', '', node('h2', '', boss.name), boss.doctor || boss.profession),
            node('strong', 'ld-stamp', 'Справа № ' + boss.room),
            cross('ld-close', close));
        const stats = node('div', 'ld-stats');
        stats.setAttribute('aria-live', 'polite');
        const folders = node('div', 'ld-folders');
        folders.setAttribute('role', 'group');
        folders.setAttribute('aria-label', 'Складність');
        const collection = node('div', 'ld-collection');
        const status = node('div', 'ld-status');
        status.setAttribute('role', 'status');
        const wins = PalataLowerCatalog.wins(entry);
        let selected;
        const begin = button('ld-start', event => {
            if (begin.disabled || event.detail > 1) return;
            begin.disabled = true;
            actions.start(selected);
        }, 'Почати бій');

        function select(mode) {
            selected = mode;
            const view = PalataLowerCatalog.preview(boss, entry, mode);
            for (const folder of folders.children) {
                folder.setAttribute('aria-pressed', String(mode === folder.dataset.difficulty));
            }
            stats.replaceChildren(
                node('span', '', photo('assets/icons/heart.svg'), view.hp + ' HP'),
                node('span', '', photo('assets/icons/swords.svg'), view.damage + ' шкоди'),
                node('span', '', '+' + view.exp + ' EXP'),
                node('span', '', photo('assets/icons/coin.svg'), '+' + view.silver + ' срібла'));
            collection.replaceChildren(
                node('div', 'ld-caption', node('h3', '', boss.collectionName), button('ld-link', event => {
                    const trigger = event.currentTarget;
                    trophies(host, [boss], {[boss.id]:entry}, {close() {
                        host.replaceChildren(panel);
                        trigger.focus({preventScroll:true});
                    }});
                }, 'Колекція ' + count(boss, entry) + ' ›')),
                slots(boss, entry, mode),
                complete(boss, entry) ? bonus(boss, entry) : pity(entry, view.pityGain));
            begin.disabled = !view.unlocked;
            if (view.unlocked) {
                status.replaceChildren(node('b', '', view.first ? 'Перша виплата' : 'Повторна виплата'),
                    node('span', '', 'Стабілізацій · ' + wins));
            } else {
                status.replaceChildren(node('b', '', view.reason));
            }
        }

        for (const [mode, level] of Object.entries(PalataLowerCatalog.modes)) {
            const view = PalataLowerCatalog.preview(boss, entry, mode);
            const numeral = ['I','II','III'][folders.children.length];
            const folder = button('ld-folder', () => select(mode), node('b','',numeral), level.name);
            folder.dataset.difficulty = mode;
            if (!view.unlocked) {
                folder.prepend(photo('assets/icons/lock.svg', 'Закрито'));
                folder.title = view.reason;
            }
            folders.append(folder);
        }
        select('normal');
        const sheet = node('article', 'ld-sheet ld-chart', heading,
            node('p', 'ld-story', boss.story), stats, folders, collection,
            node('footer', '', status, begin));
        panel.append(node('div', 'ld-book', left, sheet));
        host.replaceChildren(panel);
        panel.focus({preventScroll:true});
    }

    function trophies(host, bosses, ledger, {close}, page = 0) {
        const panel = dialog('ld-panel ld-album', 'Трофеї', close);
        panel.classList.toggle('ld-single', bosses.length === 1);
        const spread = bosses.slice(page * 2, page * 2 + 2);
        const draft = spread.some(b => b.art.temporary || b.trophies.some(t => t.temporary));
        const header = node('header', 'ld-album-head', node('h2', '', 'Колекції'),
            draft ? 'Ескізи' : 'Архів персоналу');
        if (bosses.length > 2) {
            const turn = by => () => trophies(host, bosses, ledger, {close}, page + by);
            const back = button('ld-turn', turn(-1), '‹');
            const forward = button('ld-turn', turn(1), '›');
            back.disabled = page === 0;
            forward.disabled = page + 1 === Math.ceil(bosses.length / 2);
            back.setAttribute('aria-label', 'Попередні справи');
            forward.setAttribute('aria-label', 'Наступні справи');
            header.append(back, (page + 1) + ' / ' + Math.ceil(bosses.length / 2), forward);
        }
        header.append(node('span', '', 'Шанси у звичайному режимі'), cross('ld-close', close));
        const book = node('div', 'ld-book', header);
        for (const boss of spread) {
            const entry = ledger[boss.id] || PalataLowerCatalog.emptyEntry(boss);
            const summary = node('section', 'ld-sheet ld-summary',
                node('header', '',
                    node('figure', 'ld-photo', photo(boss.art.portrait, boss.name)),
                    node('div', '',
                        node('span', 'ld-stamp', 'Справа № ' + boss.room),
                        node('h3', '', boss.name),
                        node('p', '', boss.floor + ' поверх · Перемог ' + PalataLowerCatalog.wins(entry)))),
                node('div', 'ld-caption', node('h4', '', boss.collectionName), count(boss, entry)),
                slots(boss, entry),
                complete(boss, entry) ? node('div', 'ld-full', '✓ Колекцію завершено') : pity(entry),
                bonus(boss, entry));
            summary.dataset.boss = boss.id;
            book.append(summary);
        }
        panel.append(book);
        host.replaceChildren(panel);
        panel.focus({preventScroll:true});
    }
    return Object.freeze({open, trophies});
})();
