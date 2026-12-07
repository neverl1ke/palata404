(() => {
    'use strict';

    const modalId = 'quartermaster-modal';

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function icon(key) {
        const image = element('img', 'quartermaster-icon');
        image.src = GAME_ICONS[resolveIconKey(key)];
        image.alt = '';
        image.draggable = false;
        return image;
    }

    function mount({canTrade, purchase, balance, stock, restoreFocus}) {
        const modal = element('div', 'quartermaster-overlay hidden');
        modal.id = modalId;
        modal.lang = 'uk';
        modal.setAttribute('role', 'dialog');
        modal.setAttribute('aria-modal', 'true');
        modal.setAttribute('aria-labelledby', 'quartermaster-title');
        modal.tabIndex = -1;

        const sheet = element('div', 'quartermaster-sheet');
        const header = element('header', 'quartermaster-header');
        const heading = element('div', 'quartermaster-heading');
        const title = element('h2', '', 'Степан «Комірник»');
        title.id = 'quartermaster-title';
        heading.append(element('p', 'quartermaster-location', 'Комора · Секція А · Трип'), title);
        const wallet = element('div', 'quartermaster-wallet');
        const silver = element('strong', 'quartermaster-silver');
        wallet.append(icon('coin'), element('span', '', 'Срібло'), silver);
        const closeButton = element('button', 'quartermaster-close', '×');
        closeButton.type = 'button';
        closeButton.setAttribute('aria-label', 'Закрити торгівлю');
        closeButton.addEventListener('click', close);
        header.append(heading, closeButton);

        const ledger = element('div', 'quartermaster-ledger');
        const listScroll = element('div', 'quartermaster-list-scroll');
        const tabs = element('div', 'quartermaster-tabs');
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', 'Товари комірника');
        const catalogs = [
            {id: 'supplies', title: 'Припаси'},
            {id: 'armor', title: 'Бронежилети'},
            {id: 'helmets', title: 'Шоломи'},
            {id: 'clothing', title: 'Одяг'}
        ].map(({id, title}) => {
            const tab = element('button', 'quartermaster-tab', title);
            const panel = element('section', 'quartermaster-catalog');
            const list = element('ul', 'quartermaster-stock');
            tab.type = 'button';
            tab.id = `quartermaster-tab-${id}`;
            tab.dataset.quartermasterTab = id;
            tab.setAttribute('role', 'tab');
            tab.setAttribute('aria-controls', `quartermaster-catalog-${id}`);
            panel.id = `quartermaster-catalog-${id}`;
            panel.setAttribute('role', 'tabpanel');
            panel.setAttribute('aria-labelledby', tab.id);
            panel.append(list);
            tabs.append(tab);
            listScroll.append(panel);
            return {id, tab, panel, list};
        });
        for (const [index, catalog] of catalogs.entries()) {
            catalog.tab.addEventListener('click', () => selectCatalog(catalog.id));
            catalog.tab.addEventListener('keydown', event => {
                const target = {
                    ArrowLeft: (index + catalogs.length - 1) % catalogs.length,
                    ArrowRight: (index + 1) % catalogs.length,
                    Home: 0,
                    End: catalogs.length - 1
                }[event.key];
                if (!Number.isInteger(target)) return;
                event.preventDefault();
                selectCatalog(catalogs[target].id);
                catalogs[target].tab.focus({preventScroll: true});
            });
        }
        const feedback = element('p', 'quartermaster-feedback');
        feedback.id = 'quartermaster-feedback';
        feedback.setAttribute('role', 'status');
        feedback.setAttribute('aria-atomic', 'true');

        const offers = [];
        for (const offer of stock) {
            const catalog = catalogs.find(entry => entry.id === offer.category) || catalogs[0];
            const row = element('li', 'quartermaster-offer');
            row.dataset.quartermasterCategory = catalog.id;
            const description = element('div', 'quartermaster-item');
            const details = element('p', 'quartermaster-item-description', offer.description);
            description.append(element('strong', 'quartermaster-item-name', offer.name), details);
            const preview = offer.image ? element('img', 'quartermaster-item-art') : icon(offer.icon);
            if (offer.image) {
                preview.src = offer.image;
                preview.alt = '';
                preview.draggable = false;
            }
            row.append(preview, description);
            catalog.list.append(row);
            if (offer.wardrobe) {
                row.dataset.quartermasterState = 'wardrobe';
                description.insertBefore(element('small', 'quartermaster-wardrobe-state', 'У гардеробі'), details);
                continue;
            }
            const buy = element('button', 'quartermaster-buy');
            buy.type = 'button';
            buy.dataset.quartermasterBuy = offer.id;
            const buyLabel = element('span', 'quartermaster-buy-label', 'Купити');
            const price = element('span', 'quartermaster-price', offer.cost);
            price.append(icon('coin'));
            buy.append(buyLabel, price);
            buy.addEventListener('click', () => {
                if (modal.classList.contains('hidden')) return;
                const result = purchase(offer.id);
                feedback.dataset.outcome = result.ok ? 'ok' : 'error';
                feedback.textContent = result.message;
                refresh();
            });
            row.append(buy);
            offers.push({row, offer, buy, buyLabel, price});
        }
        for (const {panel, list} of catalogs) {
            if (list.children.length === 0) panel.append(element('p', 'quartermaster-empty', 'Немає товарів.'));
            if (!list.querySelector('button')) panel.tabIndex = 0;
        }

        ledger.append(listScroll, feedback);
        sheet.append(header, wallet, tabs, ledger);
        modal.append(sheet);
        document.body.append(modal);
        let opener = null;

        function selectCatalog(id) {
            for (const catalog of catalogs) {
                const selected = catalog.id === id;
                catalog.tab.setAttribute('aria-selected', String(selected));
                catalog.tab.tabIndex = selected ? 0 : -1;
                catalog.panel.hidden = !selected;
            }
            listScroll.scrollTop = 0;
        }

        function refresh() {
            const amount = balance();
            silver.textContent = amount;
            const trading = canTrade();
            for (const {row, offer, buy, buyLabel, price} of offers) {
                const owned = offer.owned?.() === true;
                const state = owned ? 'owned' : !trading ? 'closed' : amount < offer.cost ? 'unaffordable' : 'available';
                const label = owned ? 'Придбано' : !trading ? 'Закрито' : 'Купити';
                row.dataset.quartermasterState = state;
                buyLabel.textContent = label;
                price.hidden = owned;
                buy.setAttribute('aria-disabled', String(state !== 'available'));
                buy.setAttribute('aria-label', state === 'unaffordable'
                    ? `Бракує срібла · ${offer.name}, ${offer.cost}`
                    : `${label} · ${offer.name}${state === 'available' ? `, ${offer.cost} срібла` : ''}`);
            }
        }

        function open(trigger) {
            if (!canTrade()) return false;
            opener = trigger || document.activeElement;
            feedback.textContent = '';
            delete feedback.dataset.outcome;
            refresh();
            modal.classList.remove('hidden');
            selectCatalog('supplies');
            return true;
        }

        function close() {
            modal.classList.add('hidden');
        }

        // The room toolbar is hidden during trade and purchases can rebuild it.
        // Restore the original control or its replacement after the modal closes.
        new MutationObserver(() => {
            if (!modal.classList.contains('hidden') || !opener) return;
            const previous = opener;
            opener = null;
            requestAnimationFrame(() => {
                const focused = document.activeElement;
                if (!modal.classList.contains('hidden') || (focused !== document.body && !modal.contains(focused))) return;
                (previous.isConnected ? previous : restoreFocus(previous))?.focus({preventScroll: true});
            });
        }).observe(modal, {attributes: true, attributeFilter: ['class']});

        return Object.freeze({open, close, refresh});
    }

    window.PalataQuartermaster = Object.freeze({mount});
})();
