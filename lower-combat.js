/* Serializable lower-floor encounters. The caller owns the clock, saves and settlement. */
(function (root, factory) {
    'use strict';
    const api = factory();
    root.PalataLowerCombat = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis, function () {
    'use strict';

    const limit = 300000;
    const difficulties = { normal: 'Звичайний', hard: 'Посилений', nightmare: 'Кошмар' };
    const mechanics = {
        projection: { opening: 4600, charge: [3800] },
        impulse: { opening: 4900, charge: [3400, 4800] }
    };
    const slot = ['I', 'II', 'III'];
    const inRange = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
    const int = (n, lo = 0, hi = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= lo && n <= hi;
    const isId = value => typeof value === 'string' && value.length > 0 && value.length <= 200;
    const projection = state => state.mechanic === 'projection';
    const phase = state => state.enemyHp * 2 <= state.enemyMaxHp ? 2 : 1;
    const maxTargets = state => projection(state) ? 2 : 3;
    const deadline = state => state.startedAt + limit;
    const canAttack = (s, now) => now >= s.nextAttackAt && !s.reloadingUntil && (projection(s) || !s.signals.length);
    const canReload = s => s.ammo < s.profile.capacity && !s.reloadingUntil;
    const canGuard = s => s.signals.length > 0 && !s.guarded;

    function validProfile(p) {
        return p && inRange(p.damage, 1, 1000000) && inRange(p.cooldown, 0.25, 60)
            && inRange(p.miss, 0, 1) && inRange(p.critical, 0, 1) && inRange(p.criticalMultiplier, 1, 10)
            && int(p.capacity, 0, 100) && (p.capacity ? inRange(p.reload, 0.25, 60) : p.reload === 0);
    }

    function valid(s, boss) {
        if (s?.version !== 1 || !isId(s.id) || !isId(s.bossId) || s.bossId !== boss?.id || s.mechanic !== boss.mechanic
            || !isId(s.mechanic) || !Object.hasOwn(mechanics, s.mechanic) || !isId(s.difficulty) || !Object.hasOwn(difficulties, s.difficulty)
            || !int(s.startedAt, 0, Number.MAX_SAFE_INTEGER - limit - 60000) || !int(s.now, s.startedAt, deadline(s))
            || !int(s.maxHp, 1, 1000000) || !int(s.hp, 0, s.maxHp) || !inRange(s.armor, 0, 1000000)
            || !int(s.enemyMaxHp, 1, 1000000) || !int(s.enemyHp, 0, s.enemyMaxHp) || !int(s.enemyDamage, 1, 1000000)
            || ![null, 'victory', 'defeat', 'timeout', 'fled'].includes(s.outcome)
            || (s.hp === 0) !== (s.outcome === 'defeat') || (s.enemyHp === 0) !== (s.outcome === 'victory')
            || (s.now === deadline(s)) !== (s.outcome === 'timeout')
            || !int(s.turns) || !validProfile(s.profile) || !int(s.ammo, 0, s.profile.capacity)
            || !int(s.nextAttackAt, s.startedAt, s.now + Math.round(s.profile.cooldown * 1000))
            || (s.reloadingUntil !== 0 && (!int(s.reloadingUntil, s.now + 1, s.now + Math.round(s.profile.reload * 1000))
                || s.ammo === s.profile.capacity))
            || (s.profile.capacity && !s.ammo && !s.reloadingUntil && !s.outcome)
            || s.phase !== phase(s) || !int(s.target, 0, maxTargets(s) - 1)
            || typeof s.guarded !== 'boolean' || typeof s.shift !== 'boolean'
            || !Array.isArray(s.signals) || typeof s.message !== 'string' || s.message.length > 80
            || !int(s.eventAt, s.startedAt, s.now)) return false;
        if (s.outcome) return !s.signals.length && !s.guarded && !s.shift && !s.nextSignalAt && !s.reloadingUntil;
        const { opening, charge } = mechanics[s.mechanic];
        if (!int(s.cycleAt, s.startedAt, s.now)) return false;
        if (!s.signals.length) return !s.guarded && !s.shift && s.nextSignalAt === s.cycleAt + opening && s.nextSignalAt > s.now;
        if (s.nextSignalAt !== 0 || s.signals.length > Math.min(s.phase, charge.length)
            || (s.shift && (!projection(s) || s.phase !== 2))) return false;
        // Muting one indicator must never move the other indicator's deadline.
        let last = -1;
        for (const signal of s.signals) {
            if (!int(signal?.target, 0, maxTargets(s) - 1)) return false;
            const index = (signal.target - s.target + maxTargets(s)) % maxTargets(s);
            if (index <= last || index >= s.phase || index >= charge.length
                || signal.dueAt !== s.cycleAt + charge[index] || signal.dueAt <= s.now) return false;
            last = index;
        }
        return true;
    }

    function start(boss, options) {
        if (!options || !isId(boss?.mechanic) || !Object.hasOwn(mechanics, boss.mechanic)) return null;
        const { id, difficulty, now, hp, maxHp, armor, enemyHp, enemyDamage } = options;
        const { damage, cooldown, miss = 0, critical = 0, criticalMultiplier = 1.5, capacity = 0, reload = 0 } = options.profile || {};
        const state = {
            version: 1, id, bossId: boss.id, mechanic: boss.mechanic, difficulty, startedAt: now, now,
            hp, maxHp, armor, enemyHp, enemyMaxHp: enemyHp, enemyDamage, outcome: null,
            profile: { damage, cooldown, miss, critical, criticalMultiplier, capacity, reload },
            ammo: capacity, reloadingUntil: 0, nextAttackAt: now, turns: 0,
            phase: 1, target: 0, message: '', eventAt: now
        };
        openWindow(state, now);
        return valid(state, boss) ? state : null;
    }

    function openWindow(s, at) {
        s.cycleAt = at;
        s.nextSignalAt = at + mechanics[s.mechanic].opening;
        s.signals = [];
        s.guarded = false;
        s.shift = false;
    }

    function warn(s, at) {
        s.cycleAt = at;
        s.nextSignalAt = 0;
        // Only a fully telegraphed second-phase flash can move the lamp.
        s.shift = projection(s) && s.phase === 2;
        if (!projection(s)) s.target = (s.target + 1) % 3;
        s.signals = mechanics[s.mechanic].charge.slice(0, s.phase).map((delay, i) => ({
            target: (s.target + i) % maxTargets(s), dueAt: at + delay
        }));
    }

    function finish(s, outcome, at) {
        s.now = at;
        s.outcome = outcome;
        s.signals = [];
        s.shift = s.guarded = false;
        s.nextSignalAt = s.reloadingUntil = 0;
    }

    function note(s, at, text) {
        s.message = text;
        s.eventAt = at;
    }

    function wound(s, at, reflected) {
        const amount = Math.ceil(s.enemyDamage * 100 / (100 + s.armor) * (reflected ? 0.25 : 1));
        const damage = Math.min(s.hp, amount);
        s.hp -= damage;
        note(s, at, (reflected ? 'Відбиття' : 'Поранення') + ' −' + damage + ' HP');
        if (!s.hp) finish(s, 'defeat', at);
    }

    function resolveSignal(s, at) {
        s.signals = s.signals.slice(1);
        if (s.guarded) note(s, at, 'Удар відбито');
        else wound(s, at, false);
        if (s.outcome) return;
        if (s.shift) s.target = 1 - s.target;
        if (!s.signals.length) openWindow(s, at);
    }

    function nextEvent(s) {
        const due = s.signals[0]?.dueAt || s.nextSignalAt;
        return Math.min(deadline(s), due, s.reloadingUntil || Infinity);
    }

    // Run deadlines before input, including every missed event after a tab suspension.
    function advance(s, now) {
        while (!s.outcome && nextEvent(s) <= now) {
            const at = nextEvent(s);
            if (at === deadline(s)) finish(s, 'timeout', at);
            else if (at === s.reloadingUntil) {
                s.reloadingUntil = 0;
                s.ammo = s.profile.capacity;
            } else if (at === s.nextSignalAt) warn(s, at);
            else resolveSignal(s, at);
        }
    }

    function attack(s, target, now) {
        const p = s.profile;
        if (!canAttack(s, now) || (projection(s) && !int(target, 0, 1))) return false;
        s.nextAttackAt = now + Math.round(p.cooldown * 1000);
        if (p.capacity && --s.ammo === 0) s.reloadingUntil = now + Math.round(p.reload * 1000);
        if (projection(s) && target !== s.target) wound(s, now, true);
        else if (Math.random() < p.miss) note(s, now, 'Промах');
        else {
            const critical = Math.random() < p.critical;
            const damage = Math.min(s.enemyHp, Math.round(p.damage * (critical ? p.criticalMultiplier : 1)));
            s.enemyHp -= damage;
            s.phase = phase(s);
            note(s, now, (critical ? 'Критичний удар' : 'Влучання') + ' −' + damage + ' HP');
            if (!s.enemyHp) finish(s, 'victory', now);
        }
        return true;
    }

    function perform(s, action, now) {
        switch (action?.type) {
            case 'retreat':
                finish(s, 'fled', now);
                return true;
            case 'attack':
                return attack(s, action.target, now);
            case 'guard':
                if (!canGuard(s)) return false;
                s.guarded = true;
                note(s, now, 'Захист готовий');
                return true;
            case 'interrupt':
                if (projection(s) || !s.signals.some(signal => signal.target === action.target)) return false;
                s.signals = s.signals.filter(signal => signal.target !== action.target);
                note(s, now, 'Імпульс ' + slot[action.target] + ' приглушено');
                if (!s.signals.length) openWindow(s, now);
                return true;
            case 'reload':
                if (!canReload(s)) return false;
                s.reloadingUntil = now + Math.round(s.profile.reload * 1000);
                return true;
            default: return false;
        }
    }

    function step(state, action, now) {
        if (!state || state.outcome || !int(now, state.now) || !valid(state, { id: state.bossId, mechanic: state.mechanic })) return state;
        const due = now >= nextEvent(state);
        if (!due && action?.type === 'tick') return state;
        // Actions replace, never mutate, nested signal arrays or the weapon snapshot.
        const s = { ...state };
        if (due) advance(s, now);
        if (s.outcome) return s;
        const acted = perform(s, action, now);
        if (!acted && !due) return state;
        if (acted && action.type !== 'retreat') s.turns++;
        s.now = now;
        return s;
    }

    // The view owns no timers. The same controls survive clock updates, focus and touches.
    const views = new WeakMap();
    const seconds = ms => (Math.ceil(Math.max(0, ms) / 100) / 10).toFixed(1).replace('.', ',') + ' с';
    const two = n => String(n).padStart(2, '0');
    const icon = name => '<img alt="" src="assets/icons/' + name + '.svg" draggable="false">';
    const label = (node, text) => { if (node.textContent !== text) node.textContent = text; };
    const fill = (node, fraction) => node.style.setProperty('--fill', Math.max(0, Math.min(1, fraction)) * 100 + '%');

    // Each projection is a separate clickable film. Only one casts a shadow.
    function film(index) {
        const ribs = '<path d="M32 15 Q20 9 10 21 M32 19 Q17 10 11 32 Q5 44 10 71 M30 24 Q5 26 26 36 M30 30 Q0 34 26 43 M30 37 Q-2 42 26 50 M30 44 Q-4 51 26 57 M30 51 Q-4 60 26 65 M30 58 Q-2 70 23 73 M30 65 Q6 78 17 82"/>';
        return `<button type="button" class="lc-film" data-lc="attack" data-target="${index}">
            <svg viewBox="0 0 68 92" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path d="M34 3V88" stroke-width="7" stroke-dasharray="3 1" opacity=".6"/>
                <g stroke-linecap="round">${ribs}<g transform="translate(68 0) scale(-1 1)">${ribs}</g></g>
                <path d="M14 20C4 9 26 10 25 4 M54 20C64 9 42 10 43 4" opacity=".5"/>
            </svg>
            <span>Знімок ${slot[index]}</span><small></small><strong></strong>
        </button>`;
    }

    function indicator(index) {
        return `<button type="button" class="lc-pulse" data-lc="interrupt" data-target="${index}">
            <b>${slot[index]}</b><span></span><strong></strong><i></i>
        </button>`;
    }

    function setScene(panel, boss) {
        const { sprite, background, trip } = boss.art;
        const room = panel.querySelector('.lc-ambient');
        const actor = panel.querySelector('.lc-scene');
        const caption = panel.querySelector('.lc-caption');
        actor.alt = boss.name;
        function painting() {
            room.onerror = actor.onerror = null;
            delete panel.dataset.layers;
            room.src = actor.src = trip;
            caption.hidden = false;
        }
        // Keep a complete painting when either production layer is absent or unavailable.
        if (!sprite || !background) return painting();
        panel.dataset.layers = 'true';
        caption.hidden = true;
        room.onerror = actor.onerror = painting;
        room.src = background;
        actor.src = sprite;
    }

    function mount(host, boss, s) {
        const panel = document.createElement('section');
        panel.className = 'lower-combat';
        panel.lang = 'uk';
        panel.dataset.mechanic = s.mechanic;
        panel.setAttribute('aria-label', 'Бій · ' + boss.name);
        panel.innerHTML = `
            <img class="lc-ambient" alt="" draggable="false">
            <img class="lc-scene" draggable="false">
            <div class="lc-clock"><div>До кінця<time></time></div><div>Зала<b></b></div></div>
            <div class="lc-boss">
                <b></b><strong></strong><span></span><i class="lc-hp"></i>
            </div>
            <div class="lc-menu">
                <button type="button" data-lc="minimize" title="Час бою не зупиняється">Згорнути</button>
                <button type="button" data-lc="retreat" title="Завершити без нагород">Відступ</button>
            </div>
            <div class="lc-cue">
                <div class="lc-phase"></div>
                <div class="lc-warning"><strong aria-live="polite"></strong><time></time></div>
                <i></i><div class="lc-hint"></div>
            </div>
            <div class="lc-feedback" role="status"></div>
            <button type="button" data-lc="guard">${icon('shield')}<strong></strong><small></small></button>
            <div class="lc-vitals">
                <strong>Пацієнт</strong><span></span><i class="lc-hp"></i><small></small>
            </div>
            <div class="lc-console">
                ${projection(s) ? film(0) + film(1) : [0, 1, 2].map(indicator).join('') +
                    `<button type="button" class="lc-strike" data-lc="attack">${icon('swords')}<strong>Атакувати</strong><small></small></button>`}
            </div>
            <button type="button" data-lc="reload">${icon('repeat')}<strong></strong><small></small></button>
            <div class="lc-caption">Ескіз сцени</div>`;
        const get = selector => panel.querySelector(selector);
        setScene(panel, boss);
        label(get('.lc-clock b'), boss.room);
        label(get('.lc-boss b'), 'БОС');
        label(get('.lc-boss strong'), boss.name);
        label(get('.lc-vitals small'), 'Броня ' + s.armor + ' · Удар ' + s.profile.damage);
        const view = {
            id: s.id, panel, get, clock: get('.lc-clock time'), cue: get('.lc-cue'),
            guard: get('[data-lc=guard]'), reload: get('[data-lc=reload]'),
            attacks: [...panel.querySelectorAll('[data-lc=attack]')],
            pulses: [...panel.querySelectorAll('[data-lc=interrupt]')]
        };
        panel.addEventListener('click', event => {
            const button = event.target.closest('button[data-lc]');
            if (!button || button.disabled || panel !== host.firstElementChild) return;
            const { lc, target } = button.dataset;
            if (lc === 'minimize') view.handlers.minimize();
            else view.handlers.action(target === undefined ? { type: lc } : { type: lc, target: Number(target) });
        });
        host.replaceChildren(panel);
        views.set(host, view);
        return view;
    }

    function describe(s) {
        const alert = s.signals.length > 0;
        if (projection(s)) {
            const hint = s.shift ? 'Після спалаху тінь перейде на знімок ' + slot[1 - s.target] + '.'
                : 'Атакуй знімок із тінню. Його позначено рамкою.';
            return { title: alert ? (s.shift ? 'Рух лампи' : 'Спалах') : 'До сигналу', hint };
        }
        return alert ? {
            title: s.signals.length === 2 ? 'Два імпульси' : 'Імпульс ' + slot[s.signals[0].target],
            hint: s.guarded ? 'Захист діє до кінця серії. Приглуши сигнал, щоб атакувати.'
                : 'Приглуши кожен активний сигнал або ввімкни захист.'
        } : { title: 'Час атаки', hint: 'Тінь пильнує. Атакуй, поки індикатори мовчать.' };
    }

    function updateCue(view, s, now) {
        const { get, cue, guard } = view;
        const { title, hint } = describe(s);
        const due = s.signals[0]?.dueAt || s.nextSignalAt;
        label(get('.lc-phase'), 'Фаза ' + slot[s.phase - 1] + ' · ' + difficulties[s.difficulty]);
        label(get('.lc-warning strong'), title);
        label(get('.lc-warning time'), seconds(due - now));
        label(get('.lc-hint'), hint);
        cue.dataset.status = s.guarded ? 'guarded' : s.signals.length ? 'warning' : 'ready';
        fill(get('.lc-cue i'), (due - now) / (due - s.cycleAt));
        guard.disabled = !canGuard(s);
        label(guard.querySelector('strong'), s.guarded ? 'Під захистом' : 'Захист');
        label(guard.querySelector('small'), s.guarded ? 'До кінця серії' : s.signals.length ? 'Відбити удар' : 'За сигналом');
        view.pulses.forEach((button, index) => {
            const signal = s.signals.find(item => item.target === index);
            button.disabled = !signal;
            label(button.querySelector('span'), signal ? seconds(signal.dueAt - now) : 'Тиша');
            label(button.querySelector('strong'), signal ? 'Приглушити' : '');
            fill(button, signal ? (now - s.cycleAt) / (signal.dueAt - s.cycleAt) : 0);
        });
    }

    function updateWeapon(view, s, now) {
        const { reload, attacks } = view;
        const ready = canAttack(s, now);
        const time = seconds(Math.max(s.nextAttackAt, s.reloadingUntil) - now);
        reload.hidden = !s.profile.capacity;
        if (!reload.hidden) {
            reload.disabled = !canReload(s);
            label(reload.querySelector('strong'), 'Набої ' + s.ammo + '/' + s.profile.capacity);
            label(reload.querySelector('small'), s.reloadingUntil ? seconds(s.reloadingUntil - now) : 'Перезарядити');
        }
        attacks.forEach((button, index) => {
            button.disabled = !ready;
            if (projection(s)) {
                button.dataset.real = String(index === s.target);
                label(button.querySelector('small'), index === s.target ? 'Є тінь' : 'Без тіні');
                label(button.querySelector('strong'), ready ? 'Атакувати' : time);
            } else {
                label(button.querySelector('small'), s.signals.length ? 'Після сигналу' : ready ? 'Удар готовий' : time);
            }
        });
    }

    function render(host, boss, s, now, handlers) {
        let view = views.get(host);
        if (!view || view.id !== s.id || view.panel !== host.firstElementChild) view = mount(host, boss, s);
        view.handlers = handlers;
        const { clock, get, panel } = view;
        now = Math.max(s.now, now);
        const left = Math.ceil(Math.max(0, deadline(s) - now) / 1000);
        label(clock, two(Math.floor(left / 60)) + ':' + two(left % 60));
        clock.parentElement.style.setProperty('--hand', (now - s.startedAt) * 0.006 + 'deg');
        clock.dataset.urgent = String(left <= 30);
        label(get('.lc-boss span'), 'HP ' + s.enemyHp + '/' + s.enemyMaxHp);
        label(get('.lc-vitals span'), 'HP ' + s.hp + '/' + s.maxHp);
        fill(get('.lc-boss i'), s.enemyHp / s.enemyMaxHp);
        fill(get('.lc-vitals i'), s.hp / s.maxHp);
        label(get('.lc-feedback'), now - s.eventAt < 3600 ? s.message : '');
        updateCue(view, s, now);
        updateWeapon(view, s, now);
        if (view.previous && (s.hp < view.previous.hp || s.enemyHp < view.previous.enemyHp)
            && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const hit = s.hp < view.previous.hp ? '.lc-vitals' : '.lc-scene';
            get(hit).animate?.([{ filter: 'brightness(1.34) sepia(.45)' }, { filter: 'none' }], { duration: 320 });
        }
        view.previous = s;
        panel.dataset.phase = s.phase;
        if (projection(s)) panel.dataset.lamp = s.target;
    }

    return Object.freeze({ start, valid, step, render });
});
