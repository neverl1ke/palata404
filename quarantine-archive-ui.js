(() => {
    'use strict';

    const rule = 'Під час карантину медична шафа опечатана. Аптечки в бою недоступні.';
    let previousOpen = false;

    function element(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function makeSeal() {
        const seal = element('span', 'quarantine-seal', 'Карантин пройдено');
        seal.lang = 'uk';
        seal.dataset.quarantineSeal = '';
        return seal;
    }

    function render({ open, available, reason, completed }, { toggle: onToggle, start: onStart }) {
        const prior = document.activeElement;
        const opened = open && !previousOpen;
        const closed = !open && previousOpen;
        previousOpen = open;

        const root = element('section', 'quarantine-archive');
        root.lang = 'uk';
        root.dataset.quarantineArchive = '';
        const toggle = element('button', 'quarantine-folder-toggle');
        toggle.id = 'quarantine-title';
        toggle.type = 'button';
        toggle.dataset.quarantineOpen = '';
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-controls', 'quarantine-panel');
        const disclosure = element('span', 'quarantine-folder-disclosure', open ? '−' : '+');
        disclosure.setAttribute('aria-hidden', 'true');
        toggle.append(element('span', 'quarantine-folder-name', 'Карантин'), disclosure);
        toggle.addEventListener('click', () => onToggle(!open));

        const panel = element('section', 'quarantine-case-paper');
        panel.id = 'quarantine-panel';
        panel.hidden = !open;
        panel.setAttribute('aria-labelledby', 'quarantine-title');
        const restriction = element('p', 'quarantine-rule', rule);
        restriction.id = 'quarantine-rule';
        restriction.tabIndex = -1;
        restriction.dataset.quarantineRule = '';
        const availability = element('p', 'quarantine-availability', reason);
        availability.id = 'quarantine-availability';
        availability.hidden = !reason;
        availability.setAttribute('role', 'status');

        const footer = element('footer', 'quarantine-case-actions');
        const start = element('button', 'quarantine-start', 'Почати карантин');
        start.type = 'button';
        start.dataset.quarantineStart = '';
        start.disabled = !available;
        start.setAttribute('aria-describedby', reason ? 'quarantine-rule quarantine-availability' : 'quarantine-rule');
        start.addEventListener('click', () => { if (!start.disabled) onStart(); });
        footer.append(start);
        if (open && completed) footer.append(makeSeal());
        panel.append(restriction, availability, footer);
        root.append(toggle, panel);

        let focus;
        if (opened) focus = restriction;
        else if (closed || prior?.hasAttribute('data-quarantine-open')) focus = toggle;
        else if (open && prior?.hasAttribute('data-quarantine-start')) focus = start.disabled ? restriction : start;
        if (focus) requestAnimationFrame(() => {
            if (root.isConnected && root.getClientRects().length) focus.focus({ preventScroll: true });
        });
        return root;
    }

    globalThis.PalataQuarantineArchiveUI = Object.freeze({ render, makeSeal });
})();
