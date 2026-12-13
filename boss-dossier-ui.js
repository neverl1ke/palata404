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
        const emblem = node('img', 'boss-dossier-emblem');
        emblem.src = 'assets/ui/wardrobe/requested-header-emblem.webp'; emblem.alt = '';
        const title = node('div', 'boss-dossier-heading');
        const name = node('h2', '', view.name); name.id = 'boss-dossier-title';
        title.append(node('p', '', 'АРХІВ РЕЙДІВ · СПРАВА ' + view.code), name);
        const exit = button('boss-dossier-close', '×', close);
        exit.setAttribute('aria-label', 'Закрити досьє');
        header.append(emblem, title, exit);

        const body = node('div', 'boss-dossier-body');
        const file = node('section', 'boss-dossier-file');
        const photo = node('img', 'boss-dossier-photo');
        photo.src = view.photo; photo.alt = view.name;
        const lore = node('div', 'boss-dossier-lore');
        lore.append(node('p', '', view.lore),
            node('p', 'boss-dossier-wins', 'Тимчасові нейтралізації · ' + view.progress.wins));
        file.append(photo, lore);
        const folders = node('div', 'boss-dossier-folders');
        folders.setAttribute('role', 'group'); folders.setAttribute('aria-label', 'Складність');
        const selected = node('section', 'boss-dossier-selected');
        selected.setAttribute('aria-live', 'polite');
        body.append(file, folders, selected);

        const footer = node('footer', 'boss-dossier-footer');
        const startNote = node('span', 'boss-dossier-start-note');
        let selectedTier = 1;
        const begin = button('boss-dossier-start', 'Почати бій', () => {
            if (start(selectedTier)) close();
        });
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
            control.append(node('span', 'boss-dossier-roman', romans[index]),
                node('strong', '', tier.name),
                node('small', '', locked ? 'Потрібна перемога на ' + romans[index - 1] : cleared ? '✓ Пройдено' : 'Доступна'));
            folders.append(control);
            return control;
        });
        function update() {
            const model = PalataBossRaids.tier(selectedTier);
            const locked = model.id > view.progress.cleared + 1;
            const first = view.progress.wins === 0;
            const [exp, silver] = first ? view.first : view.repeat;
            folderButtons.forEach((control, index) => control.setAttribute('aria-pressed', String(index + 1 === model.id)));
            begin.disabled = locked;
            startNote.textContent = locked ? 'Переможіть на складності ' + romans[model.id - 2] : 'Бій почнеться після підтвердження';
            const facts = node('dl', 'boss-dossier-facts');
            const list = [
                ['HP', view.enemies.map(enemy => PalataBossRaids.scale(enemy.hp, model.id, 'hp')).join(' / ')],
                ['Шкода', view.enemies.map(enemy => PalataBossRaids.scale(enemy.damage, model.id, 'damage')).join(' / ')],
                ['XP', exp], ['Срібло', silver]
            ];
            for (const [label, value] of list) {
                const fact = node('div');
                fact.append(node('dt', '', label), node('dd', '', value));
                facts.append(fact);
            }
            const loot = node('section', 'boss-dossier-loot');
            const collection = view.collection;
            const missing = collection?.parts.some(part => !part.owned);
            const chance = missing ? PalataBossRaids.chance(model.id, view.progress.dry) : 0;
            loot.append(node('h3', '', collection ? `«${collection.label}» · ${collection.count}/3` : 'Здобич'));
            if (collection) {
                const caption = missing ? `Шанс на одну річ · ${chance}% · Перемог без дропу ${view.progress.dry}` : 'Колекцію зібрано. Нових дропів немає.';
                loot.append(node('p', 'boss-dossier-chance', caption));
                const pieces = node('ul', 'boss-dossier-parts');
                for (const part of collection.parts) {
                    const row = node('li', '', (part.owned ? '✓ ' : '○ ') + part.name);
                    row.dataset.owned = String(part.owned);
                    row.setAttribute('aria-label', part.name + ' · ' + (part.owned ? 'отримано' : 'ще не отримано'));
                    pieces.append(row);
                }
                loot.append(pieces, node('p', 'boss-dossier-fixed', collection.bonus + ' за 3/3'));
            } else {
                loot.append(node('p', 'boss-dossier-chance', 'Випадкових дропів немає.'));
            }
            if (view.key && (view.key.owned || first)) loot.append(node('p', 'boss-dossier-fixed',
                view.key.owned ? '✓ ' + view.key.name : view.key.name + ' · за першу перемогу'));
            selected.replaceChildren(node('h3', 'boss-dossier-stats-title', model.name + ' · ' + (first ? 'перша перемога' : 'повторна перемога')), facts);
            if (view.enemies.length > 1) selected.append(node('p', 'boss-dossier-fixed', view.enemies.map(enemy => enemy.name).join(' / ')));
            if (first && view.mvp) selected.append(node('p', 'boss-dossier-fixed', `З MVP · ${exp + Math.floor(exp / 20)} XP і ${silver + Math.floor(silver / 20)} срібла`));
            selected.append(loot);
        }
        update();
        document.body.append(surface);
        surface.showModal();
        exit.focus();
        return true;
    }
    globalThis.PalataBossDossierUI = Object.freeze({ open });
})();
