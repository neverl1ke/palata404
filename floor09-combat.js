/* Floor 09 combat. Provisional balance, no inventory, profile writes or loot. */
(function (root, factory) {
    'use strict';
    const api = factory(root.PalataBossRaids || (typeof module === 'object' && module.exports ? require('./boss-raids') : null));
    root.PalataFloor09Combat = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis, function (raids) {
    'use strict';

    const brand = 'palata404-floor09-combat';
    const version = 1;
    const maxTime = Number.MAX_SAFE_INTEGER;
    const kinds = ['fixator', 'metronome'];
    const balance = freeze({
        provisional: true, startupMs: 1000, cueMs: 3000, recoveryMs: 2000,
        guardMultiplier: 0.6, supportMultiplier: 1.5,
        braceRecoveryMs: 2000, padReduction: 4, rehearsedSignalMs: 1000,
        enemies: {
            fixator: { name: 'Фіксатор', soloHp: 90, duoHp: 82, damage: 12 },
            metronome: { name: 'Метроном', soloHp: 80, duoHp: 72, damage: 10 }
        }
    });
    const encounters = freeze({ '903': ['fixator'], '906': ['metronome'], '912': kinds.slice() });
    const copy = value => JSON.parse(JSON.stringify(value));
    const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const integer = value => Number.isSafeInteger(value) && value >= 0;
    const clock = value => integer(value) && value <= maxTime;
    const actionClock = value => clock(value) && value <= maxTime - 60000;
    const finite = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
    const textId = value => typeof value === 'string' && value.length > 0 && value.length <= 160;
    function freeze(value) {
        if (value !== null && typeof value === 'object') {
            Object.values(value).forEach(freeze);
            Object.freeze(value);
        }
        return value;
    }
    function result(ok, state, message) {
        return freeze({ ok, state: state == null ? null : copy(state), message });
    }
    function profileValid(profile) {
        return object(profile) && finite(profile.damage, 0, 1000000)
            && [undefined, 0, 5].includes(profile.flatDamage)
            && finite(profile.miss, 0, 1) && finite(profile.critical, 0, 1)
            && finite(profile.criticalMultiplier, 1, 10) && finite(profile.cooldown, 0.25, 60)
            && ((profile.capacity === undefined && profile.reload === undefined)
                || (integer(profile.capacity) && profile.capacity <= 100
                    && (profile.capacity ? finite(profile.reload, 0.25, 60) : profile.reload === 0)));
    }
    const alive = state => state.enemies.filter(enemy => enemy.hp > 0);
    const bothAlive = state => state.encounter === '912' && alive(state).length === 2;
    function addEvent(state, at, type, fields) {
        state.eventSerial++;
        const event = { id: state.id + ':event:' + state.eventSerial, at, type, ...fields };
        state.events.push(event);
        state.events = state.events.slice(-24);
    }
    function finish(state, outcome, now) {
        state.phase = 'finished';
        state.phaseAt = now;
        state.nextCueAt = 0;
        state.cue = null;
        state.supportReady = false;
        state.player.reloadingUntil = 0;
        state.outcome = outcome;
        state.result = { id: state.id + ':' + outcome, battleId: state.id, outcome, at: now };
        addEvent(state, now, 'result', {
            message: outcome === 'victory' ? 'Бій завершено: перемога.' : 'Бій завершено: поразка.'
        });
    }
    function recover(state, now) {
        state.phase = 'recovery';
        state.phaseAt = now;
        state.nextCueAt = now + balance.recoveryMs;
        state.cue = null;
    }
    function beginCue(state, now) {
        const living = alive(state);
        let actor = living.find(enemy => enemy.id === state.nextActor) || living[0];
        if (!actor) { finish(state, 'victory', now); return; }
        state.cueSerial++;
        const press = actor.id === 'fixator';
        state.cue = {
            id: state.id + ':cue:' + state.cueSerial,
            actor: actor.id, kind: press ? 'press' : 'signal',
            name: press ? 'Фіксатор готує натиск' : 'Метроном подає сигнал',
            startedAt: now, dueAt: now + balance.cueMs,
            interruptible: !press, boosted: press && state.supportReady,
            supportOnly: !press && bothAlive(state)
        };
        if (!press && state.preparation?.tempoReady) {
            state.preparation.tempoReady = false;
            state.cue.rehearsed = true;
            state.cue.dueAt += balance.rehearsedSignalMs;
            state.cue.name += ' · знайомий ритм, ще 1 с для відповіді';
        }
        state.phase = 'cue';
        state.phaseAt = now;
        state.nextCueAt = 0;
        state.nextActor = bothAlive(state) ? (press ? 'metronome' : 'fixator') : actor.id;
        addEvent(state, now, 'cue', { actor: actor.id, message: state.cue.name + '.' });
    }
    function resolveCue(state, now) {
        const cue = state.cue;
        const actor = state.enemies.find(enemy => enemy.id === cue.actor && enemy.hp > 0);
        if (!actor) { recover(state, now); return; }
        if (cue.kind === 'signal' && cue.supportOnly) {
            // A pair's support signal never becomes a surprise solo strike.
            if (bothAlive(state)) {
                state.supportReady = true;
                addEvent(state, now, 'support', {
                    actor: actor.id, message: 'Сигнал підсилює лише наступний натиск Фіксатора.'
                });
            }
        } else {
            let damage = raids.scale(balance.enemies[actor.id].damage, state.tier, 'damage');
            const boosted = actor.id === 'fixator' && state.supportReady && bothAlive(state);
            if (boosted) damage = Math.round(damage * balance.supportMultiplier);
            if (actor.id === 'fixator') state.supportReady = false;
            damage = Math.max(1, Math.ceil(damage * 100 / (100 + state.player.armor)));
            let detail = '';
            if (cue.braced) {
                const reduced = Math.floor(damage / 2);
                detail += ' Упор зняв ' + (damage - reduced) + ' шкоди.';
                damage = reduced;
                state.player.nextAttackAt = Math.max(state.player.nextAttackAt, now + balance.braceRecoveryMs);
            }
            if (actor.id === 'fixator' && state.preparation?.padReady) {
                const absorbed = Math.min(damage, balance.padReduction);
                state.preparation.padReady = false;
                damage -= absorbed;
                detail += ' Накладка з 903 поглинула ' + absorbed + ' шкоди.';
            }
            const actualDamage = Math.min(state.player.hp, damage);
            state.player.hp -= actualDamage;
            addEvent(state, now, 'enemy-attack', {
                actor: actor.id, target: 'player', damage: actualDamage, boosted,
                message: balance.enemies[actor.id].name + ': −' + actualDamage + ' HP.' + detail
            });
        }
        if (state.player.hp === 0) finish(state, 'defeat', now);
        else recover(state, now);
    }
    function tick(state, now) {
        if (state.outcome) return false;
        if (state.cue) {
            if (state.cue.dueAt > now) return false;
            state.now = now;
            resolveCue(state, now);
            return true;
        }
        if (state.nextCueAt > now) return false;
        state.now = now;
        beginCue(state, now);
        return true;
    }
    function completeReload(state, now) {
        if (state.outcome || !state.player.reloadingUntil || now < state.player.reloadingUntil) return false;
        state.now = now;
        state.player.ammo = state.player.maxAmmo;
        state.player.reloadingUntil = 0;
        addEvent(state, now, 'reloaded', { actor: 'player', message: 'Перезарядку завершено.' });
        return true;
    }
    function armReload(state, now) {
        state.player.reloadingUntil = now + Math.round(state.player.profile.reload * 1000);
        addEvent(state, now, 'reload', { actor: 'player', message: 'Перезарядка.' });
    }

    function stateValid(state) {
        if (!object(state) || ![undefined, 1, 2, 3].includes(state.tier) || state.brand !== brand || state.version !== version || !textId(state.id)
            || !Object.hasOwn(encounters, state.encounter) || !clock(state.startedAt) || !clock(state.now)
            || state.now < state.startedAt || !clock(state.phaseAt) || state.phaseAt > state.now || state.phaseAt < state.startedAt
            || !integer(state.cueSerial) || !integer(state.eventSerial)
            || state.cueSerial > maxTime || state.eventSerial > maxTime
            || !['startup', 'cue', 'recovery', 'finished'].includes(state.phase)
            || ![null, 'victory', 'defeat'].includes(state.outcome) || typeof state.supportReady !== 'boolean'
            || !kinds.includes(state.nextActor) || !object(state.player) || !profileValid(state.player.profile)
            || !integer(state.player.hp) || !integer(state.player.maxHp) || state.player.maxHp < 1
            || state.player.maxHp > 1000000 || state.player.hp > state.player.maxHp
            || (state.player.turns !== undefined && (!integer(state.player.turns) || state.player.turns > state.eventSerial))
            || !finite(state.player.armor, 0, 1000000) || !clock(state.player.nextAttackAt)
            || state.player.nextAttackAt > state.now + 60000 || !Array.isArray(state.enemies)
            || state.enemies.length !== encounters[state.encounter].length || !Array.isArray(state.events)
            || state.events.length > 24 || !clock(state.nextCueAt)) return false;
        if (state.preparation !== undefined && (!object(state.preparation)
            || typeof state.preparation.padReady !== 'boolean' || typeof state.preparation.tempoReady !== 'boolean'
            || (state.preparation.padReady && !encounters[state.encounter].includes('fixator'))
            || (state.preparation.tempoReady && !encounters[state.encounter].includes('metronome')))) return false;
        const capacity = state.player.profile.capacity || 0;
        if (state.player.maxAmmo !== capacity || !integer(state.player.ammo) || state.player.ammo > capacity
            || !clock(state.player.reloadingUntil) || state.player.reloadingUntil > state.now + 60000
            || (!capacity && (state.player.ammo !== 0 || state.player.reloadingUntil !== 0))
            || (state.player.reloadingUntil && state.player.ammo >= capacity)
            || (capacity && !state.outcome && state.player.ammo === 0 && !state.player.reloadingUntil)) return false;
        const expected = encounters[state.encounter];
        for (let index = 0; index < expected.length; index++) {
            const enemy = state.enemies[index], id = expected[index], spec = balance.enemies[id];
            const maxHp = raids.scale(state.encounter === '912' ? spec.duoHp : spec.soloHp, state.tier, 'hp');
            if (!object(enemy) || enemy.id !== id || enemy.name !== spec.name || enemy.maxHp !== maxHp
                || !integer(enemy.hp) || enemy.hp > maxHp) return false;
        }
        if (!state.enemies.some(enemy => enemy.id === state.nextActor)) return false;
        if (state.supportReady && !bothAlive(state)) return false;
        if (!state.events.every(event => object(event) && textId(event.id)
            && event.id.startsWith(state.id + ':event:') && clock(event.at) && event.at <= state.now
            && typeof event.message === 'string' && event.message.length <= 300
            && ['cue', 'support', 'enemy-attack', 'attack', 'interrupt', 'defeated', 'result', 'reload', 'reloaded', 'brace'].includes(event.type)
            && (event.damage === undefined || integer(event.damage)))) return false;
        if (state.events.length !== Math.min(24, state.eventSerial)
            || state.events.some((event, index) => event.id !== state.id + ':event:' + (state.eventSerial - state.events.length + index + 1)
                || event.at < state.startedAt || (index > 0 && event.at < state.events[index - 1].at))) return false;
        if (state.outcome) {
            return state.phase === 'finished' && state.cue === null && state.nextCueAt === 0
                && !state.supportReady && !state.player.reloadingUntil && object(state.result) && state.result.battleId === state.id
                && state.result.id === state.id + ':' + state.outcome && state.result.outcome === state.outcome
                && state.result.at === state.phaseAt
                && (state.outcome === 'victory' ? alive(state).length === 0 && state.player.hp > 0
                    : state.player.hp === 0 && alive(state).length > 0);
        }
        if (state.phase === 'finished' || state.result !== null || state.player.hp === 0 || alive(state).length === 0) return false;
        if (state.phase !== 'cue') {
            const delay = state.phase === 'startup' ? balance.startupMs : balance.recoveryMs;
            return state.cue === null && state.nextCueAt === state.phaseAt + delay;
        }
        const cue = state.cue;
        if (!object(cue) || !integer(state.cueSerial) || state.cueSerial < 1
            || cue.id !== state.id + ':cue:' + state.cueSerial || cue.startedAt !== state.phaseAt
            || cue.dueAt !== cue.startedAt + balance.cueMs + (cue.rehearsed ? balance.rehearsedSignalMs : 0) || !clock(cue.dueAt) || state.nextCueAt !== 0
            || !state.enemies.some(enemy => enemy.id === cue.actor && enemy.hp > 0)
            || typeof cue.interruptible !== 'boolean' || typeof cue.boosted !== 'boolean'
            || typeof cue.supportOnly !== 'boolean' || typeof cue.name !== 'string') return false;
        if (cue.rehearsed !== undefined && (cue.rehearsed !== true || cue.actor !== 'metronome'
            || state.preparation?.tempoReady !== false)) return false;
        if (cue.braced !== undefined && (cue.braced !== true || cue.actor !== 'fixator'
            || state.player.nextAttackAt < cue.dueAt + balance.braceRecoveryMs)) return false;
        if (cue.actor === 'fixator') return cue.kind === 'press' && !cue.interruptible && !cue.supportOnly
            && cue.boosted === state.supportReady;
        return cue.kind === 'signal' && cue.interruptible && !cue.boosted && cue.supportOnly === bothAlive(state);
    }
    function restore(raw) {
        try {
            return stateValid(raw) ? result(true, raw, 'Стан бою відновлено.')
                : result(false, null, 'Стан бою має невідомий або пошкоджений формат.');
        } catch (_) { return result(false, null, 'Стан бою має невідомий або пошкоджений формат.'); }
    }
    function start(encounter, options = {}) {
        if (!object(options) || !['string', 'number'].includes(typeof encounter)) {
            return result(false, null, 'Потрібні коректні параметри нового бою.');
        }
        encounter = String(encounter);
        const maxHp = options.maxHp === undefined ? options.hp : options.maxHp;
        if (!Object.hasOwn(encounters, encounter) || !textId(options.id) || !actionClock(options.now)
            || !integer(options.hp) || options.hp < 1 || !integer(maxHp) || maxHp < options.hp || maxHp > 1000000
            || !finite(options.armor, 0, 1000000) || !profileValid(options.profile)) {
            return result(false, null, 'Потрібні коректні параметри нового бою.');
        }
        const profile = Object.fromEntries(['damage', 'miss', 'critical', 'criticalMultiplier', 'cooldown']
            .map(key => [key, options.profile[key]]));
        if (options.profile.capacity !== undefined) {
            profile.capacity = options.profile.capacity;
            profile.reload = options.profile.reload;
        }
        if (options.profile.flatDamage) profile.flatDamage = options.profile.flatDamage;
        const tier = raids.tier(options.tier).id;
        const capacity = profile.capacity || 0;
        const padReady = options.preparation?.pad === true && encounters[encounter].includes('fixator');
        const tempoReady = options.preparation?.tempo === true && encounters[encounter].includes('metronome');
        return result(true, {
            brand, version, id: options.id, encounter, tier, startedAt: options.now, now: options.now,
            ...(padReady || tempoReady ? {preparation: {padReady, tempoReady}} : {}),
            player: { hp: options.hp, maxHp, armor: options.armor, profile, nextAttackAt: options.now,
                ammo: capacity, maxAmmo: capacity, reloadingUntil: 0, turns: 0 },
            enemies: encounters[encounter].map(id => {
                const spec = balance.enemies[id];
                const hp = raids.scale(encounter === '912' ? spec.duoHp : spec.soloHp, tier, 'hp');
                return { id, name: spec.name, hp, maxHp: hp };
            }),
            phase: 'startup', phaseAt: options.now, nextCueAt: options.now + balance.startupMs,
            nextActor: encounters[encounter][0], cue: null, supportReady: false,
            cueSerial: 0, eventSerial: 0, events: [], outcome: null, result: null
        }, 'Бій почався. Бойові значення попередні.');
    }
    function advance(raw, now) {
        const restored = restore(raw);
        if (!restored.ok) return restored;
        if (!actionClock(now) || now < raw.now) return result(false, raw, 'Некоректний час бою.');
        if (raw.outcome) return result(true, raw, 'Бій уже завершено.');
        const state = copy(raw), reloaded = completeReload(state, now), changed = tick(state, now) || reloaded;
        return result(true, state, changed ? state.events.at(-1).message : 'Стан бою не змінився.');
    }
    function hitDamage(profile, hp, guarded, critical) {
        const impact = Math.round(profile.damage * (critical ? profile.criticalMultiplier : 1));
        return Math.min(hp, (guarded ? Math.round(impact * balance.guardMultiplier) : impact) + (profile.flatDamage || 0));
    }

    function attack(raw, target, now, rolls = {}) {
        const restored = restore(raw);
        if (!restored.ok) return restored;
        if (!actionClock(now) || now < raw.now || raw.outcome || !kinds.includes(target) || !object(rolls)
            || !raw.enemies.some(enemy => enemy.id === target && enemy.hp > 0)
            || !finite(rolls.hitRoll, 0, 1) || rolls.hitRoll === 1
            || !finite(rolls.criticalRoll, 0, 1) || rolls.criticalRoll === 1) {
            return result(false, raw, 'Атака зараз недоступна або має некоректні параметри.');
        }
        if (now < raw.player.nextAttackAt) return result(false, raw, 'Дочекайтеся завершення поточної дії.');
        if (raw.player.reloadingUntil > now) return result(false, raw, 'Триває перезарядка.');
        const state = copy(raw);
        completeReload(state, now);
        // An attack at/after the deadline cannot retroactively interrupt the cue.
        tick(state, now);
        if (state.outcome) return result(true, state, state.events.at(-1).message);
        if (now < state.player.nextAttackAt) return result(true, state, state.events.at(-1).message);
        state.now = now;
        const enemy = state.enemies.find(enemy => enemy.id === target), profile = state.player.profile;
        if (state.player.maxAmmo) state.player.ammo--;
        const hit = rolls.hitRoll >= profile.miss;
        const critical = hit && rolls.criticalRoll < profile.critical;
        const guarded = hit && target === 'fixator' && state.cue?.actor === target && state.cue.kind === 'press';
        const damage = hit ? hitDamage(profile, enemy.hp, guarded, critical) : 0;
        enemy.hp -= damage;
        state.player.turns = (state.player.turns ?? state.events.filter(event => event.type === 'attack').length) + 1;
        state.player.nextAttackAt = now + Math.round(profile.cooldown * 1000);
        addEvent(state, now, 'attack', { actor: 'player', target, damage, hit, critical, guarded,
            message: hit ? enemy.name + ': −' + damage + ' HP' + (guarded ? ' · захищений натиск.' : '.') : 'Промах.' });
        if (hit && state.cue?.actor === 'metronome' && target === 'metronome') {
            addEvent(state, now, 'interrupt', { actor: 'player', target, message: 'Сигнал Метронома перервано влучанням.' });
            recover(state, now);
        }
        if (enemy.hp === 0) {
            state.supportReady = false;
            if (state.cue?.actor === 'fixator') state.cue.boosted = false;
            addEvent(state, now, 'defeated', { target, message: enemy.name + ' більше не діє.' });
            if (alive(state).length === 0) finish(state, 'victory', now);
            else {
                state.nextActor = alive(state)[0].id;
                if (state.cue && (state.cue.actor === target || state.cue.supportOnly)) recover(state, now);
            }
        }
        if (!state.outcome && state.player.maxAmmo && state.player.ammo === 0) armReload(state, now);
        return result(true, state, state.events.at(-1).message);
    }
    function brace(raw, now) {
        const restored = restore(raw);
        if (!restored.ok) return restored;
        const cue = raw.cue;
        if (!actionClock(now) || now < raw.now || cue?.kind !== 'press' || cue.braced || now >= cue.dueAt)
            return result(false, raw, 'Упертися можна, поки Фіксатор готує натиск.');
        const state = copy(raw);
        state.now = now;
        state.cue.braced = true;
        state.player.nextAttackAt = Math.max(state.player.nextAttackAt, cue.dueAt + balance.braceRecoveryMs);
        state.player.turns = (state.player.turns ?? state.events.filter(event => event.type === 'attack').length) + 1;
        addEvent(state, now, 'brace', {actor:'player', message:'Упор утримано. Наступний натиск завдасть удвічі менше шкоди.'});
        return result(true, state, state.events.at(-1).message);
    }
    function reload(raw, now) {
        const restored = restore(raw);
        if (!restored.ok) return restored;
        if (!actionClock(now) || now < raw.now || raw.outcome || !raw.player.maxAmmo
            || raw.player.ammo >= raw.player.maxAmmo || raw.player.reloadingUntil) {
            return result(false, raw, 'Перезарядка зараз недоступна.');
        }
        const state = copy(raw);
        tick(state, now);
        if (state.outcome) return result(true, state, state.events.at(-1).message);
        state.now = now;
        armReload(state, now);
        return result(true, state, state.events.at(-1).message);
    }
    function view(raw, now = raw?.now) {
        if (!restore(raw).ok || !clock(now)) return null;
        now = Math.max(now, raw.now);
        const dueAt = raw.cue?.dueAt || raw.nextCueAt;
        const needsAdvance = !raw.outcome && (dueAt <= now || (raw.player.reloadingUntil > 0 && raw.player.reloadingUntil <= now));
        return freeze({
            id: raw.id, encounter: raw.encounter, phase: raw.phase, outcome: raw.outcome,
            player: { hp: raw.player.hp, maxHp: raw.player.maxHp, armor: raw.player.armor, nextAttackAt: raw.player.nextAttackAt,
                ammo: raw.player.ammo, maxAmmo: raw.player.maxAmmo, reloadingUntil: raw.player.reloadingUntil },
            enemies: raw.enemies.map(enemy => {
                const guarded = enemy.id === 'fixator' && raw.cue?.actor === enemy.id && raw.cue.kind === 'press' && !needsAdvance;
                return {...enemy, alive:enemy.hp > 0, guarded,
                    normalHit:hitDamage(raw.player.profile, enemy.hp, guarded, false)};
            }),
            cue: raw.cue ? { ...raw.cue } : null, nextCueAt: raw.nextCueAt,
            canBrace: raw.cue?.kind === 'press' && !raw.cue.braced && now < raw.cue.dueAt,
            attackAvailable: !raw.outcome && !needsAdvance && now >= raw.player.nextAttackAt && !raw.player.reloadingUntil,
            reloadAvailable: !raw.outcome && !needsAdvance && raw.player.maxAmmo > raw.player.ammo && !raw.player.reloadingUntil,
            reloadMs: Math.max(0, raw.player.reloadingUntil - now),
            cooldownMs: Math.max(0, raw.player.nextAttackAt - now), needsAdvance,
            supportReady: raw.supportReady, events: copy(raw.events), lastEvent: copy(raw.events.at(-1) || null),
            result: raw.result ? { ...raw.result } : null
        });
    }
    return Object.freeze({ version, balance, encounters, start, restore, advance, attack, brace, reload, view });
});
