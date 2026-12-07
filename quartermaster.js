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
        const walletText = element('div', 'quartermaster-wallet-text');
        walletText.append(element('span', '', 'Срібло'), silver);
        wallet.append(icon('coin'), walletText);
        const closeButton = element('button', 'quartermaster-close', '×');
        closeButton.type = 'button';
        closeButton.setAttribute('aria-label', 'Закрити торгівлю');
        closeButton.addEventListener('click', close);
        header.append(heading, wallet, closeButton);

        const body = element('div', 'quartermaster-body');
        const portrait = element('img', 'quartermaster-portrait');
        portrait.src = 'assets/quest-living/quartermaster-portrait.webp?v=ec72867fce20';
        portrait.alt = '';
        portrait.decoding = 'sync';
        portrait.draggable = false;

        const ledger = element('div', 'quartermaster-ledger');
        const listScroll = element('div', 'quartermaster-list-scroll');
        const quote = element('p', 'quartermaster-quote', '«За журналом ця шафа порожня. Обирай, поки ніхто не питає.»');
        const list = element('ul', 'quartermaster-stock');
        list.setAttribute('aria-label', 'Припаси комірника');
        const feedback = element('p', 'quartermaster-feedback');
        feedback.id = 'quartermaster-feedback';
        feedback.setAttribute('role', 'status');
        feedback.setAttribute('aria-atomic', 'true');

        const offers = stock.map(offer => {
            const row = element('li', 'quartermaster-offer');
            const description = element('div', 'quartermaster-item');
            description.append(element('strong', 'quartermaster-item-name', offer.name),
                element('p', 'quartermaster-item-description', offer.description));
            const buy = element('button', 'quartermaster-buy');
            buy.type = 'button';
            buy.dataset.quartermasterBuy = offer.id;
            buy.setAttribute('aria-label', `Купити за ${offer.cost} срібла · ${offer.name}`);
            buy.append(element('span', '', `Купити · ${offer.cost}`), icon('coin'));
            buy.addEventListener('click', () => {
                if (modal.classList.contains('hidden')) return;
                const result = purchase(offer.id);
                feedback.dataset.outcome = result.ok ? 'ok' : 'error';
                feedback.textContent = result.message;
                refresh();
            });
            row.append(icon(offer.icon), description, buy);
            list.append(row);
            return {buy, cost: offer.cost};
        });

        listScroll.append(quote, list);
        ledger.append(listScroll, feedback);
        body.append(portrait, ledger);
        sheet.append(header, body);
        modal.append(sheet);
        document.body.append(modal);
        let opener = null;

        function refresh() {
            const amount = balance();
            silver.textContent = amount;
            const trading = canTrade();
            for (const {buy, cost} of offers) {
                buy.setAttribute('aria-disabled', String(!trading || amount < cost));
            }
        }

        function open(trigger) {
            if (!canTrade()) return false;
            opener = trigger || document.activeElement;
            feedback.textContent = '';
            delete feedback.dataset.outcome;
            refresh();
            modal.classList.remove('hidden');
            listScroll.scrollTop = 0;
            return true;
        }

        function close() {
            modal.classList.add('hidden');
        }

        // The room UI can be rebuilt after a purchase. The modal controller
        // handles the normal opener and this fallback handles its replacement.
        new MutationObserver(() => {
            if (!modal.classList.contains('hidden') || !opener) return;
            const previous = opener;
            opener = null;
            if (previous.isConnected) return;
            requestAnimationFrame(() => {
                const focused = document.activeElement;
                if (!modal.classList.contains('hidden') || (focused !== document.body && !modal.contains(focused))) return;
                restoreFocus(previous)?.focus({preventScroll: true});
            });
        }).observe(modal, {attributes: true, attributeFilter: ['class']});

        return Object.freeze({open, close, refresh});
    }

    window.PalataQuartermaster = Object.freeze({mount});
})();
