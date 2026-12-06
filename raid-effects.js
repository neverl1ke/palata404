/* Present committed combat events. The raid engine still owns damage and timing. */
(() => {
    'use strict';
    const arena = document.getElementById('battle-arena-screen');
    const modal = document.getElementById('nurse-battle-modal');
    const boss = document.getElementById('nurse-boss-sprite');
    if (!arena || !modal || !boss) return;

    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const layer = document.createElement('div');
    layer.className = 'raid-effects';
    layer.setAttribute('aria-hidden', 'true');
    const warning = document.createElement('div');
    warning.className = 'raid-effects-warning';
    warning.textContent = 'Замах босса';
    warning.hidden = true;
    layer.append(warning);

    const announcement = document.createElement('div');
    announcement.className = 'raid-effects-announcer';
    announcement.setAttribute('role', 'status');
    announcement.setAttribute('aria-atomic', 'true');
    arena.append(layer, announcement);

    const timers = new Map();
    const animations = new Map();

    function visible() {
        return !modal.classList.contains('hidden') && modal.getClientRects().length > 0;
    }

    function discard(node) {
        clearTimeout(timers.get(node));
        timers.delete(node);
        node.remove();
    }

    function transient(node, duration) {
        layer.append(node);
        timers.set(node, setTimeout(() => discard(node), duration));
    }

    function place(node, target, x, y, insetX = 0, insetY = 0) {
        const bounds = arena.getBoundingClientRect();
        const rect = target.getBoundingClientRect();
        if (!bounds.width || !bounds.height) return;
        const wrapper = arena.parentElement;
        const matrix = new DOMMatrixReadOnly(getComputedStyle(wrapper).transform);
        const rotated = Math.abs(matrix.b) > Math.abs(matrix.a);
        // The legacy direct-entry arena rotates 90° in portrait. Positions
        // in the public landscape shell use the same arena-relative anchors.
        const px = rotated ? (rect.top + rect.height * x - bounds.top) / bounds.height
            : (rect.left + rect.width * x - bounds.left) / bounds.width;
        const py = rotated ? (bounds.right - rect.right + rect.width * y) / bounds.width
            : (rect.top + rect.height * y - bounds.top) / bounds.height;
        node.style.left = `${Math.max(insetX, Math.min(1 - insetX, px)) * 100}%`;
        node.style.top = `${Math.max(insetY, Math.min(1 - insetY, py)) * 100}%`;
    }

    function announce(text) {
        announcement.textContent = text;
    }

    function showLabel(channel, tone, text, target, x, y) {
        const previous = layer.querySelector(`[data-effect-channel="${channel}"]`);
        if (previous) discard(previous);
        const label = document.createElement('span');
        label.className = `raid-effects-label raid-effects-label--${tone}`;
        label.dataset.effectChannel = channel;
        label.textContent = text;
        place(label, target, x, y, .1, .17);
        transient(label, 1020);
        announce(text);
    }

    function move(actor, keyframes, duration) {
        if (!actor) return;
        animations.get(actor)?.cancel();
        if (reducedMotion.matches || !actor.animate) return;
        const animation = actor.animate(keyframes, {duration, easing: 'cubic-bezier(.3,.65,.25,1)'});
        animations.set(actor, animation);
        animation.onfinish = () => {
            if (animations.get(actor) === animation) animations.delete(actor);
        };
    }

    function flash(className, target, x, y, duration, channel) {
        if (target && !target.getClientRects().length) return;
        const previous = channel && layer.querySelector(`[data-effect-channel="${channel}"]`);
        if (previous) discard(previous);
        const flash = document.createElement('span');
        flash.className = className;
        if (channel) flash.dataset.effectChannel = channel;
        if (target) place(flash, target, x, y);
        transient(flash, duration);
    }

    function attack(event) {
        const weapon = ['melee', 'ranged'].includes(event.weapon) ? event.weapon : 'unarmed';
        const critical = event.hit && event.critical;
        const tone = event.hit ? critical ? 'critical' : 'outgoing' : 'miss';
        const text = event.hit ? `${critical ? 'Крит · ' : ''}−${event.damage} HP` : 'Промах';
        showLabel('boss', tone, text, boss, .76, .36);

        const weaponCard = arena.querySelector(`[data-raid-weapon="${weapon}"] .weapon-icon-frame`);
        if (weapon === 'ranged') {
            move(weaponCard, [{transform: 'translateX(0)'}, {transform: 'translateX(-7px) rotate(-5deg)', offset: .18},
                {transform: 'translateX(0)'}], 240);
        } else {
            move(weaponCard, [{transform: 'rotate(0deg)'}, {transform: 'translateX(7px) rotate(-14deg)', offset: .25},
                {transform: 'rotate(0deg)'}], 300);
        }

        const style = `raid-effects-strike raid-effects-strike--${weapon}${event.hit ? '' : ' raid-effects-strike--miss'}${critical ? ' raid-effects-strike--critical' : ''}`;
        flash(style, boss, event.hit ? .51 : .82, event.hit ? .44 : .40, 390);
        if (event.hit) move(boss, [
            {transform: 'translateX(-50%)'},
            {transform: `translateX(calc(-50% + ${critical ? 12 : 7}px)) rotate(2deg)`, filter: 'brightness(1.14) saturate(1.2)', offset: .23},
            {transform: 'translateX(-50%)', filter: 'none'}
        ], 270);
    }

    function counter(event) {
        const profile = arena.querySelector('.raid-player') || arena;
        const portrait = document.getElementById('player-battle-avatar-box');
        const tone = event.blocked ? 'blocked' : 'incoming';
        const caption = event.fatal ? 'Последний удар · ' : event.blocked ? 'Блок · ' : '';
        showLabel('player', tone, `${caption}−${event.damage} HP`, profile, .46, -.045);
        const edge = event.fatal ? 'fatal' : tone;
        flash(`raid-effects-edge raid-effects-edge--${edge}`, null, 0, 0, 530, 'edge');

        move(boss, [
            {transform: 'translateX(-50%)'},
            {transform: 'translateX(calc(-50% - 15px)) translateY(11px) scale(1.06) rotate(-3deg)', offset: .25},
            {transform: 'translateX(calc(-50% - 5px)) translateY(3px) scale(1.015)', offset: .64},
            {transform: 'translateX(-50%)'}
        ], 440);

        if (portrait && !event.blocked) {
            flash('raid-effects-portrait-impact', portrait, .5, .5, 420, 'portrait');
            const avatar = portrait.querySelector('.character-paperdoll');
            move(avatar, [{transform: 'translateX(0)'}, {transform: 'translateX(5px) rotate(4deg)', offset: .18},
                {transform: 'translateX(-3px) rotate(-2deg)', offset: .51}, {transform: 'translateX(0)'}], 320);
        }
    }

    function syncWarning() {
        const active = visible() && typeof pendingBossCounters === 'function' && pendingBossCounters().length > 0;
        if (active && warning.hidden) announce(warning.textContent);
        warning.hidden = !active;
        arena.toggleAttribute('data-raid-windup', active);
        if (active) place(warning, boss, .52, .10, .12, .20);
    }

    function reset() {
        for (const node of timers.keys()) discard(node);
        for (const animation of animations.values()) animation.cancel();
        animations.clear();
        warning.hidden = true;
        arena.removeAttribute('data-raid-windup');
        announce('');
    }

    window.addEventListener('raid-presentation', ({detail}) => {
        if (!detail) return;
        if (detail.type === 'reset') {
            reset();
            return;
        }
        if (!visible()) return;
        if (detail.type === 'attack') attack(detail);
        if (detail.type === 'counter') counter(detail);
        if (detail.type === 'heal') {
            const profile = arena.querySelector('.raid-player') || arena;
            showLabel('player', 'heal', `+${detail.amount} HP`, profile, .46, -.045);
            flash('raid-effects-edge raid-effects-edge--heal', null, 0, 0, 530, 'edge');
        }
        if (detail.type === 'ally') showLabel('ally', 'outgoing', `Союзники · −${detail.damage} HP`, boss, .20, .54);
    });
    window.addEventListener('raid-counter-state', syncWarning);
    window.addEventListener('resize', syncWarning);
    window.addEventListener('pagehide', reset);
    window.addEventListener('pageshow', syncWarning);
    reducedMotion.addEventListener('change', () => {
        for (const animation of animations.values()) animation.cancel();
        animations.clear();
    });
    new MutationObserver(() => {
        if (visible()) syncWarning();
        else reset();
    }).observe(modal, {attributes: true, attributeFilter: ['class', 'style']});
})();
