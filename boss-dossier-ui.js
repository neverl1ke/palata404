(function () {
    'use strict';
    const romans = ['I', 'II', 'III'];
    const node = (tag, className, value) => {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (value !== undefined) el.textContent = value;
        return el;
    };
    const button = (className, label, action) => {
        const el = node('button', className, label);
        el.type = 'button';
        el.addEventListener('click', action);
        return el;
    };

    function dossierStats(view, tier, first) {
        const damage = enemy => PalataBossRaids.scale(enemy.damage, tier, 'damage');
        const health = enemy => PalataBossRaids.scale(enemy.hp, tier, 'hp');
        const [exp, silver] = first ? view.first : view.repeat;
        const summary = node('div', 'boss-dossier-summary');
        const facts = node('dl', 'boss-dossier-facts');
        const payout = [['XP', exp], ['Срібло', silver]];
        if (view.enemies.length === 1) {
            const [enemy] = view.enemies;
            payout.unshift(['HP', health(enemy)], ['Шкода', damage(enemy)]);
        } else {
            const table = node('table', 'boss-dossier-enemies');
            table.setAttribute('aria-label', 'Характеристики учасників дуету');
            const head = table.createTHead().insertRow();
            for (const label of ['Об’єкт', 'HP', 'Шкода']) {
                const cell = node('th', '', label);
                cell.scope = 'col';
                head.append(cell);
            }
            const rows = table.createTBody();
            for (const enemy of view.enemies) {
                const name = node('th', '', enemy.name);
                name.scope = 'row';
                rows.insertRow().append(name, node('td', '', health(enemy)), node('td', '', damage(enemy)));
            }
            summary.append(table);
        }
        for (const [label, value] of payout) {
            const fact = node('div');
            fact.append(node('dt', '', label), node('dd', '', value));
            facts.append(fact);
        }
        summary.append(facts);
        return summary;
    }

    function buildLoot(view) {
        const collection = view.collection;
        const loot = node('section', 'boss-dossier-loot');
        const heading = node('div', 'boss-dossier-loot-heading');
        heading.append(node('h3', '', 'Речові докази'));
        if (collection) heading.append(node('span', 'boss-dossier-collection', `«${collection.label}» · ${collection.count}/3`));
        heading.append(node('span', 'boss-dossier-wins', 'Нейтралізації · ' + view.progress.wins));
        const tray = node('div', 'boss-dossier-evidence');
        loot.append(heading, tray);
        if (collection) {
            const pieces = node('ul', 'boss-dossier-parts');
            for (const part of collection.parts) {
                const row = node('li', 'boss-dossier-item');
                row.dataset.owned = String(part.owned);
                row.setAttribute('aria-label', part.name + ' · ' + (part.owned ? 'отримано' : 'ще не отримано'));
                const item = PAPER_DOLL_ITEMS.find(({ id }) => id === part.id);
                const source = item && wardrobeItemImage(item);
                if (source) {
                    row.dataset.slot = item.slot;
                    const image = node('img', 'boss-dossier-item-art');
                    image.src = source;
                    image.alt = '';
                    image.draggable = false;
                    row.append(image);
                }
                const caption = node('div', 'boss-dossier-item-caption');
                caption.append(node('span', '', part.name));
                if (part.owned) {
                    const check = node('span', 'boss-dossier-check', '✓');
                    check.setAttribute('aria-hidden', 'true');
                    caption.append(check);
                }
                row.append(caption);
                pieces.append(row);
            }
            tray.append(pieces);
        }
        const chance = node('p', 'boss-dossier-chance');
        chance.setAttribute('aria-live', 'polite');
        const details = node('div', 'boss-dossier-loot-details');
        details.append(chance);
        if (collection) details.append(node('p', '', collection.bonus + ' за 3/3'));
        if (view.key && (view.key.owned || view.progress.wins === 0)) {
            details.append(node('p', 'boss-dossier-key',
                view.key.owned ? '✓ ' + view.key.name : view.key.name + ' · за першу перемогу'));
        }
        tray.append(details);
        return { loot, chance, missing: collection?.parts.some(part => !part.owned) };
    }

    let dialog;
    function open(view, start) {
        if (dialog?.open) return false;
        const previous = document.activeElement;
        const surface = node('dialog', 'boss-dossier');
        dialog = surface;
        surface.lang = 'uk';
        surface.setAttribute('aria-labelledby', 'boss-dossier-title');
        const close = () => surface.close();
        surface.addEventListener('keydown', event => {
            if (event.key !== 'Escape' && event.key !== 'Tab') return;
            event.stopPropagation();
            if (event.key === 'Escape') {
                event.preventDefault();
                close();
            }
        });
        surface.addEventListener('close', () => {
            surface.remove();
            if (dialog === surface) dialog = null;
            if (previous?.getClientRects().length) previous.focus({ preventScroll: true });
        });

        const header = node('header', 'boss-dossier-header');
        const folio = node('div', 'boss-dossier-folio', 'Особова справа № ' + view.code);
        const exit = button('boss-dossier-close', '×', close);
        exit.setAttribute('aria-label', 'Закрити досьє');
        header.append(folio, exit);

        const body = node('div', 'boss-dossier-body');
        const sheet = node('div', 'boss-dossier-sheet');
        const letterhead = node('div', 'boss-dossier-letterhead');
        const emblem = node('img', 'boss-dossier-emblem');
        emblem.src = 'assets/ui/wardrobe/requested-header-emblem.webp';
        emblem.alt = '';
        const title = node('div', 'boss-dossier-heading');
        const name = node('h2', '', view.name);
        name.id = 'boss-dossier-title';
        title.append(node('p', '', 'Архів лікарні №404'), name);
        letterhead.append(emblem, title);

        const file = node('section', 'boss-dossier-file');
        const portrait = node('figure', 'boss-dossier-mount');
        const photo = node('img', 'boss-dossier-photo');
        photo.src = view.photo;
        photo.alt = view.name;
        photo.draggable = false;
        portrait.append(photo);
        file.append(portrait, node('p', 'boss-dossier-lore', view.lore));

        const data = node('section', 'boss-dossier-data');
        const folders = node('div', 'boss-dossier-folders');
        folders.setAttribute('role', 'group');
        folders.setAttribute('aria-label', 'Складність');
        const selected = node('section', 'boss-dossier-selected');
        selected.setAttribute('aria-live', 'polite');
        const { loot, chance, missing } = buildLoot(view);
        const note = node('p', 'boss-dossier-handwriting', 'Звірено з журналом');
        data.append(letterhead, folders, selected, loot, note);
        sheet.append(file, data);
        body.append(sheet);

        const footer = node('footer', 'boss-dossier-footer');
        const startNote = node('p', 'boss-dossier-start-note');
        startNote.id = 'boss-dossier-start-note';
        startNote.setAttribute('role', 'status');
        let selectedTier = 1;
        const begin = button('boss-dossier-start', 'Почати бій', () => {
            if (start(selectedTier)) close();
        });
        begin.setAttribute('aria-describedby', startNote.id);
        footer.append(startNote, begin);
        surface.append(header, body, footer);

        const folderButtons = PalataBossRaids.tiers.map((tier, index) => {
            const locked = tier.id > view.progress.cleared + 1;
            const cleared = tier.id <= view.progress.cleared;
            const control = button('boss-dossier-folder', '', () => {
                selectedTier = tier.id;
                update();
            });
            control.dataset.bossTier = tier.id;
            control.dataset.locked = String(locked);
            const label = node('span', 'boss-dossier-folder-label');
            const status = node('small', 'boss-dossier-folder-status');
            label.append(node('strong', '', tier.name), status);
            control.append(node('span', 'boss-dossier-roman', romans[index]), label);
            folders.append(control);
            return { control, status, locked, cleared };
        });

        function update() {
            const model = PalataBossRaids.tier(selectedTier);
            const locked = model.id > view.progress.cleared + 1;
            const first = view.progress.wins === 0;
            const [exp, silver] = first ? view.first : view.repeat;
            folderButtons.forEach(({ control, status, locked, cleared }, index) => {
                const active = index + 1 === model.id;
                control.setAttribute('aria-pressed', String(active));
                status.textContent = locked ? 'Після перемоги на ' + romans[index - 1]
                    : active ? 'Вибрана' : cleared ? 'Пройдена' : 'Доступна';
            });
            begin.disabled = locked;
            startNote.textContent = locked ? 'Для доступу переможіть на складності ' + romans[model.id - 2] + '.' : '';

            selected.replaceChildren(
                node('h3', 'boss-dossier-stats-title', first ? 'Перша перемога' : 'Повторна перемога'),
                dossierStats(view, model.id, first));
            if (first && view.mvp) selected.append(node('p', 'boss-dossier-mvp',
                `З MVP · ${exp + Math.floor(exp / 20)} XP і ${silver + Math.floor(silver / 20)} срібла`));
            if (!view.collection) chance.textContent = 'Випадкових дропів немає.';
            else if (!missing) chance.textContent = 'Колекцію зібрано. Нових дропів немає.';
            else chance.textContent =
                `Шанс дропу ${PalataBossRaids.chance(model.id, view.progress.dry)}% · Сухих перемог ${view.progress.dry}`;
        }
        update();
        document.body.append(surface);
        surface.showModal();
        exit.focus();
        return true;
    }
    globalThis.PalataBossDossierUI = Object.freeze({ open });
})();
