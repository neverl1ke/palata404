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
        heading.append(element('p', 'quartermaster-location', 'Комора · Трип'), title);
        const wallet = element('div', 'quartermaster-wallet');
        const silver = element('strong', 'quartermaster-silver');
        wallet.append(icon('coin'), element('span', '', 'Срібло'), silver);
        const closeButton = element('button', 'quartermaster-close', '×');
        closeButton.type = 'button';
        closeButton.setAttribute('aria-label', 'Закрити торгівлю');
        closeButton.addEventListener('click', close);
        heading.append(wallet);
        header.append(heading, closeButton);

        const ledger = element('div', 'quartermaster-ledger');
        const listView = element('div', 'quartermaster-list-view');
        const listScroll = element('div', 'quartermaster-list-scroll');
        listView.append(listScroll);
        listScroll.id = 'quartermaster-offers';
        const more = element('button', 'quartermaster-more', 'Наступні товари ↓');
        more.type = 'button';
        more.hidden = true;
        more.setAttribute('aria-controls', listScroll.id);
        more.addEventListener('click', () => {
            const rows = [...listScroll.querySelectorAll('.quartermaster-catalog:not([hidden]) li')];
            const bottom = listScroll.getBoundingClientRect().bottom;
            const next = rows.find(row => row.getBoundingClientRect().bottom > bottom + 1);
            listScroll.scrollBy({top: listScroll.clientHeight * 0.85, behavior: 'instant'});
            const restoreFocus = document.activeElement === more;
            updateScrollEdges();
            if (restoreFocus && more.style.visibility === 'hidden') next?.querySelector('button')?.focus({preventScroll: true});
        });
        const tabs = element('div', 'quartermaster-tabs');
        tabs.setAttribute('role', 'tablist');
        tabs.setAttribute('aria-label', 'Товари комірника');
        const catalogs = [
            {id: 'supplies', title: 'Припаси'},
            {id: 'armor', title: 'Бронежилети'},
            {id: 'helmets', title: 'Шоломи'},
            {id: 'clothing', title: 'Одяг'}
        ].map(({id, title}) => {
            const tab = element('button', 'quartermaster-tab');
            const art = element('img', 'quartermaster-category-art');
            art.src = `assets/ui/stepan/${id}.webp`;
            art.alt = '';
            art.draggable = false;
            tab.append(art);
            tab.title = title;
            tab.setAttribute('aria-label', title);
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
            const comparison = element('small', 'quartermaster-comparison');
            if (offer.comparison) description.append(comparison);
            if (offer.origin) description.append(element('p', 'quartermaster-item-origin', offer.origin));
            const preview = offer.image ? element('img', 'quartermaster-item-art') : icon(offer.icon);
            if (offer.image) {
                preview.src = offer.image;
                preview.alt = '';
                preview.draggable = false;
            }
            const itemFrame = element('div', 'quartermaster-product-frame');
            itemFrame.append(preview);
            row.append(itemFrame, description);
            catalog.list.append(row);
            const buy = element('button', 'quartermaster-buy');
            buy.type = 'button';
            buy.dataset.quartermasterBuy = offer.id;
            const buyLabel = element('span', 'quartermaster-buy-label', 'Купити');
            const price = element('span', 'quartermaster-price', offer.cost);
            price.append(icon('coin'));
            buy.append(buyLabel, price);
            buy.addEventListener('click', () => {
                if (modal.classList.contains('hidden')) return;
                const previousBalance = balance();
                const result = purchase(offer.id);
                const spent = previousBalance - balance();
                feedback.dataset.outcome = result.ok ? 'ok' : 'error';
                feedback.replaceChildren(element('span', 'quartermaster-receipt-message', result.message));
                if (result.ok && spent > 0) {
                    const cost = element('strong', 'quartermaster-receipt-cost', `−${spent}`);
                    cost.append(icon('coin'));
                    feedback.append(cost);
                }
                refresh();
                updateScrollEdges();
            });
            row.append(buy);
            offers.push({row, offer, buy, buyLabel, price, comparison});
        }
        for (const {panel, list} of catalogs) {
            if (list.children.length === 0) panel.append(element('p', 'quartermaster-empty', 'Немає товарів.'));
            if (!list.querySelector('button')) panel.tabIndex = 0;
        }

        ledger.append(listView, more, feedback);
        sheet.append(header, tabs, ledger);
        modal.append(sheet);
        document.body.append(modal);
        let opener = null;

        function updateScrollEdges() {
            // The wide layout reserves space for the footer. The compact pager
            // shares the category row and takes no height from the list.
            const footerHeight = getComputedStyle(more).position === 'absolute' ? 0 : more.offsetHeight;
            more.hidden = listScroll.scrollHeight <= listScroll.clientHeight + footerHeight + 1;
            const {scrollTop, clientHeight, scrollHeight} = listScroll;
            more.style.visibility = scrollHeight - scrollTop > clientHeight + 1 ? 'visible' : 'hidden';
            listView.toggleAttribute('data-scroll-before', scrollTop > 1);
        }
        listScroll.addEventListener('scroll', updateScrollEdges, {passive: true});
        listScroll.addEventListener('keydown', event => {
            if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
            const {scrollTop, clientHeight, scrollHeight} = listScroll;
            const top = {
                ArrowUp: scrollTop - 40,
                ArrowDown: scrollTop + 40,
                PageUp: scrollTop - clientHeight,
                PageDown: scrollTop + clientHeight,
                Home: 0,
                End: scrollHeight
            }[event.key];
            if (!Number.isFinite(top)) return;
            event.preventDefault();
            listScroll.scrollTo({top, behavior: 'instant'});
            updateScrollEdges();
        });
        new ResizeObserver(updateScrollEdges).observe(listScroll);

        function selectCatalog(id) {
            for (const catalog of catalogs) {
                const selected = catalog.id === id;
                catalog.tab.setAttribute('aria-selected', String(selected));
                catalog.tab.tabIndex = selected ? 0 : -1;
                catalog.panel.hidden = !selected;
            }
            listScroll.scrollTo({top: 0, behavior: 'instant'});
            updateScrollEdges();
        }

        function refresh() {
            const amount = balance();
            silver.textContent = amount;
            const trading = canTrade();
            for (const {row, offer, buy, buyLabel, price, comparison} of offers) {
                const owned = offer.owned?.() === true;
                const state = owned ? 'owned' : !trading ? 'closed' : amount < offer.cost ? 'unaffordable' : 'available';
                const label = {owned: offer.ownedLabel?.() || 'Придбано', closed: 'Закрито', unaffordable: 'Бракує', available: 'Купити'}[state];
                row.dataset.quartermasterState = state;
                buyLabel.textContent = state === 'unaffordable' ? `Бракує ${offer.cost - amount}` : label;
                if (offer.comparison) comparison.textContent = offer.comparison();
                price.hidden = owned;
                buy.setAttribute('aria-disabled', String(state !== 'available'));
                buy.setAttribute('aria-label', state === 'unaffordable'
                    ? `Бракує ${offer.cost - amount} срібла · ${offer.name}, ціна ${offer.cost}`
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
