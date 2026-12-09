/* Pure raid specialization rules. The game owns actions, counters and persistence. */
(function (root, factory) {
    const api = factory();
    root.PalataCombatSpecialization = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis, function () {
    'use strict';

    const definitions = Object.freeze({
        assault: Object.freeze({
            id: 'assault', name: 'Штурмовик', ability: 'Перехоплення', cost: '1 дія · 1 заряд',
            description: 'Один удар наявною зброєю ближнього бою, поки вибрана дальня зброя перезаряджається. Витрачає звичайну дію; якщо її відлік уже триває, додає до нього час дії. Один заряд на рейд.'
        }),
        sniper: Object.freeze({
            id: 'sniper', name: 'Снайпер', ability: 'Вивірений удар', cost: '1 дія · 1 заряд',
            description: 'Витрачає звичайну дію. Наступна коректна дальня атака має на 20 відсоткових пунктів менший шанс промаху, щонайменше 0. Без вивчених вузлів шкода й шанс критичного удару не змінюються. Один заряд на рейд.'
        }),
        bulwark: Object.freeze({
            id: 'bulwark', name: 'Броненосець', ability: 'Упор', cost: '1 дія · 1 заряд',
            description: 'За видимим попередженням Клари вдвічі зменшує шкоду лише зазначеної контратаки, з округленням угору. Витрачає звичайну дію; якщо її відлік уже триває, додає до нього час дії. Один заряд на рейд; проти інших босів недоступний.'
        }),
        medic: Object.freeze({
            id: 'medic', name: 'Медик', ability: 'Польова перев’язка', cost: '1 дія · 1 із 2 зарядів',
            description: 'Відновлює до 12 HP собі або одному живому пораненому напарнику. На рейд є дві перев’язки, кожна коштує одну дію. У рейді Медика бос відповідає на залп напарників ударом по одному з них. Ціль видно за 5 секунд.'
        })
    });
    const phases = new Set(['ready', 'armed', 'spent']);
    const warningMs = 2500;
    const known = id => typeof id === 'string' && Object.hasOwn(definitions, id);
    const record = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
    const validState = state => record(state) && known(state.id) && phases.has(state.phase)
        && !(state.id === 'assault' && state.phase === 'armed')
        && (state.id !== 'medic' || (Number.isInteger(state.charges) && state.charges >= 0 && state.charges <= 2
            && state.phase === (state.charges ? 'ready' : 'spent')));

    function warningCopy(warning) {
        if (!record(warning) || typeof warning.triggerId !== 'string' || !warning.triggerId
            || !Number.isFinite(warning.dueAt) || warning.dueAt < 0) return null;
        return { triggerId: warning.triggerId, dueAt: warning.dueAt };
    }

    function create(id) {
        if (id === 'medic') return { id, phase: 'ready', warning: null, charges: 2 };
        return known(id) ? { id, phase: 'ready', warning: null } : null;
    }

    function restore(saved, counters) {
        if (!validState(saved)) return null;
        const state = { id: saved.id, phase: saved.phase, warning: null };
        if (state.id === 'medic') return {...state, charges: saved.charges};
        if (state.id !== 'bulwark' || state.phase === 'spent') return state;
        const warning = warningCopy(saved.warning);
        const matches = warning && Array.isArray(counters) && counters.some(row =>
            Array.isArray(row) && row.length === 2
            && row[0] === warning.triggerId && row[1] === warning.dueAt);
        if (matches) state.warning = warning;
        // An armed guard has already spent its charge. A lost target cannot refund it.
        else if (state.phase === 'armed') state.phase = 'spent';
        return state;
    }

    function mayWarn(state, bossKey) {
        return validState(state) && state.id === 'bulwark' && state.phase === 'ready'
            && state.warning == null && bossKey === 'nurse';
    }

    function status(state, context = {}) {
        const denied = reason => ({ available: false, reason });
        if (!validState(state)) return denied('Спеціалізацію не вибрано.');
        if (state.phase === 'spent') return denied('Заряд цього рейду вже витрачено.');
        if (state.phase === 'armed') return denied(state.id === 'sniper'
            ? 'Вивірений удар підготовлено для наступної коректної дальньої атаки.'
            : 'Упор підготовлено для зазначеної контратаки Клари.');
        if (!record(context) || !Number.isFinite(context.now)) return denied('Стан бою недоступний.');
        if (context.battleVisible !== true) return denied('Відкрийте бій, щоб застосувати здібність.');
        if (state.id === 'medic') {
            if (!Number.isFinite(context.cooldownUntil) || context.cooldownUntil > context.now)
                return denied('Дочекайтеся завершення поточної дії.');
            const {patient, target} = context;
            if (!living(patient)) return denied('Медик не може виконати дію.');
            if (!living(target)) return denied('Оберіть живого пораненого учасника рейду.');
            if (target.id === patient.id && (target.hp !== patient.hp || target.maxHp !== patient.maxHp))
                return denied('Стан цілі змінився.');
            if (target.hp === target.maxHp) return denied('Здоров’я цілі повне.');
        } else if (state.id === 'assault') {
            if (context.activeWeapon !== 'ranged') return denied('Виберіть дальню зброю.');
            if (!Number.isFinite(context.rangedReloadAt) || context.rangedReloadAt <= context.now)
                return denied('Перехоплення доступне під час перезарядки дальньої зброї.');
            if (context.hasMelee !== true) return denied('Потрібна наявна зброя ближнього бою.');
        } else if (state.id === 'sniper') {
            if (context.activeWeapon !== 'ranged') return denied('Виберіть дальню зброю.');
            if (!Number.isFinite(context.rangedReloadAt)) return denied('Стан перезарядки недоступний.');
            if (context.rangedReloadAt > context.now) return denied('Дочекайтеся завершення перезарядки.');
            if (!Number.isFinite(context.ammo) || context.ammo <= 0) return denied('Потрібна заряджена дальня зброя.');
            if (!Number.isFinite(context.cooldownUntil)) return denied('Стан дії недоступний.');
            if (context.cooldownUntil > context.now) return denied('Дочекайтеся завершення поточної дії.');
        } else {
            if (context.bossKey !== 'nurse') return denied('Упор доступний лише проти Клари.');
            const warning = warningCopy(state.warning);
            if (!warning) return denied('Дочекайтеся попередження Клари.');
            if (warning.dueAt <= context.now) return denied('Час зазначеної контратаки вже настав.');
            if (context.warningVisible !== true) return denied('Потрібне видиме попередження Клари.');
        }
        return { available: true, reason: null };
    }

    function living(unit) {
        return record(unit) && typeof unit.id === 'string' && unit.id.length > 0 &&
            Number.isSafeInteger(unit.hp) && Number.isSafeInteger(unit.maxHp) && unit.hp > 0 && unit.hp <= unit.maxHp;
    }

    function bandage(state, context, bonus, expectedCharges) {
        if (state?.id !== 'medic' || state.charges !== expectedCharges || !status(state, context).available) return null;
        const {patient, target} = context;
        const self = patient.id === target.id;
        const amount = 12 + (bonus?.heal || 0) + (self ? bonus?.selfHeal || 0 : bonus?.allyHeal || 0)
            + (self && patient.hp <= patient.maxHp / 2 ? bonus?.criticalSelfHeal || 0 : 0)
            + (state.charges === 2 ? bonus?.firstHeal || 0 : 0);
        const charges = state.charges - 1;
        return {
            state: {...state, charges, phase: charges ? 'ready' : 'spent'},
            targetHealing: Math.min(target.maxHp - target.hp, amount),
            selfHealing: self ? 0 : Math.min(patient.maxHp - patient.hp, bonus?.sharedHeal || 0)
        };
    }

    function use(state) {
        if (!validState(state)) return null;
        if (state.id === 'medic') return null;
        if (state.phase !== 'ready') return {
            id: state.id, phase: state.phase,
            warning: state.id === 'bulwark' && state.phase === 'armed' ? warningCopy(state.warning) : null
        };
        return {
            id: state.id, phase: state.id === 'assault' ? 'spent' : 'armed',
            warning: state.id === 'bulwark' ? warningCopy(state.warning) : null
        };
    }

    function spend(state) {
        return validState(state) && state.id !== 'medic' ? { id: state.id, phase: 'spent', warning: null } : null;
    }

    function aimedMiss(miss) {
        return Number.isFinite(miss) ? Math.max(0, miss - 0.20) : 0;
    }

    function guardDamage(damage) {
        return Number.isFinite(damage) ? Math.ceil(Math.max(0, damage) / 2) : 0;
    }

    // A profile earns one point for every completed level, including levels before Clara.
    // The ledger stores purchases only. Reopening the chart cannot grant currency.
    const lessons = Object.freeze({
        drill: {name:'Базова підготовка', cost:1, effect:'+1 шкоди за влучання', damage:1},
        force: {name:'Силова техніка', cost:2, requires:'drill', effect:'+2 шкоди за влучання', damage:2},
        cover: {name:'Робота з укриттям', cost:2, requires:'drill', effect:'−2 шкоди від контратаки (мінімум 1)', guard:2}
    });

    const routes = {
        assault: {
            force: 'Удар навперейми', cover: 'Прикрита перезарядка',
            mastery: {name:'Зустрічний випад', requires:'force', effect:'+3 шкоди перехоплення', intercept:3},
            alternate: {name:'За укриттям', requires:'cover', effect:'Ще −2 шкоди від контратаки під час перезарядки дальньої зброї (мінімум 1)', reloadGuard:2},
            signature: {name:'Завершальний натиск', effect:'+2 шкоди влучання, коли в боса залишилася чверть здоров’я або менше', finisher:2}
        },
        sniper: {
            force: 'Лінія пострілу', cover: 'Запасна позиція',
            mastery: {name:'Контроль подиху', requires:'force', effect:'+2 шкоди підготовленого пострілу та −10 в.п. його шансу промаху', aim:0.1, aimedDamage:2},
            alternate: {name:'Зміна позиції', requires:'cover', effect:'Після пострілу з повного магазина наступна дія готова на 0,6 с раніше (мінімум 0,25 с)', openingRecovery:0.6},
            signature: {name:'Останній набій', effect:'+2 шкоди при влучанні останнім набоєм магазина', lastRound:2}
        },
        bulwark: {
            force: 'Важка рука', cover: 'Захисна стійка',
            mastery: {name:'Стійка опора', requires:'cover', effect:'Ще −2 шкоди під час «Упору» (мінімум 1)', brace:2},
            alternate: {name:'Другий подих', requires:'force', effect:'+2 шкоди зброєю ближнього бою, коли здоров’я не перевищує половини', woundedMelee:2},
            signature: {name:'Витримка', effect:'Ще −1 шкоди від контратаки при половині здоров’я або менше (мінімум 1)', woundedGuard:1}
        }
    };
    function curriculum(id) {
        if (id === 'medic') return {
            drill: {name:'Первинний огляд', cost:1, effect:'+2 HP до кожної перев’язки', heal:2},
            force: {name:'Самодопомога', cost:2, requires:'drill', effect:'Ще +4 HP при лікуванні себе', selfHeal:4},
            cover: {name:'Рука допомоги', cost:2, requires:'drill', effect:'Ще +4 HP обраному напарнику', allyHeal:4},
            mastery: {name:'Другий подих', cost:2, requires:'force', effect:'Ще +5 HP собі, якщо до перев’язки здоров’я не перевищує половини', criticalSelfHeal:5},
            alternate: {name:'Взаємодопомога', cost:2, requires:'cover', effect:'Лікуючи пораненого напарника, відновлюєте собі до 4 HP', sharedHeal:4},
            signature: {name:'Черговий медик', cost:3, requiresAny:['mastery','alternate'], effect:'+4 HP обраній цілі першої перев’язки в рейді', firstHeal:4}
        };
        const route = routes[id];
        return {
            drill: lessons.drill,
            force: {...lessons.force, name:route.force},
            cover: {...lessons.cover, name:route.cover},
            mastery: {...route.mastery, cost:2},
            alternate: {...route.alternate, cost:2},
            signature: {...route.signature, cost:3, requiresAny:['mastery','alternate']}
        };
    }

    function prerequisitesMet(lesson, id, purchases) {
        if (lesson.requiresAny) return lesson.requiresAny.some(parent => purchases.includes(id + '/' + parent));
        return !lesson.requires || purchases.includes(id + '/' + lesson.requires);
    }

    function chart(raw, level, selected, completedTraining = 0, claraVictory = false) {
        const entries = Array.isArray(raw) ? new Set(raw) : new Set();
        const levelPoints = Number.isSafeInteger(level) ? Math.max(0, level - 1) : 0;
        const trainingPoints = Number.isSafeInteger(completedTraining) ? Math.max(0, Math.min(4, completedTraining)) : 0;
        const claraPoints = claraVictory === true ? 1 : 0;
        const earned = levelPoints + trainingPoints + claraPoints;
        const purchases = [];
        let spent = 0;
        for (const id of Object.keys(definitions)) {
            for (const [key, lesson] of Object.entries(curriculum(id))) {
                const path = id + '/' + key;
                if (!entries.has(path) || !prerequisitesMet(lesson, id, purchases)) continue;
                purchases.push(path);
                spent += lesson.cost;
            }
        }
        const points = Math.max(0, earned - spent);
        const nodes = known(selected) ? Object.entries(curriculum(selected)).map(([key, lesson]) => {
            const path = selected + '/' + key;
            const owned = purchases.includes(path);
            const ready = prerequisitesMet(lesson, selected, purchases);
            return {...lesson, key, path, owned, ready, available: !owned && ready && points >= lesson.cost};
        }) : [];
        return {earned, levelPoints, trainingPoints, claraPoints, points, purchases, nodes};
    }

    function trainedAttack(profile, bonus, {aimed, intercepting, melee, wounded, finishing, ammo}) {
        const opening = profile.capacity > 0 && ammo === profile.capacity;
        return {
            ...profile,
            damage: profile.damage + (bonus.damage || 0) + (aimed ? bonus.aimedDamage || 0 : 0)
                + (intercepting ? bonus.intercept || 0 : 0) + (melee && wounded ? bonus.woundedMelee || 0 : 0)
                + (finishing ? bonus.finisher || 0 : 0) + (profile.capacity > 0 && ammo === 1 ? bonus.lastRound || 0 : 0),
            miss: aimed ? Math.max(0, aimedMiss(profile.miss) - (bonus.aim || 0)) : profile.miss,
            cooldown: opening && bonus.openingRecovery ? Math.max(0.25, profile.cooldown - bonus.openingRecovery) : profile.cooldown
        };
    }

    function trainedCounter(baseCounter, bonus, guarded, reloading, wounded) {
        const counter = guarded ? guardDamage(baseCounter) : baseCounter;
        return Math.max(1, counter - (bonus.guard || 0) - (guarded ? bonus.brace || 0 : 0)
            - (reloading ? bonus.reloadGuard || 0 : 0) - (wounded ? bonus.woundedGuard || 0 : 0));
    }

    return Object.freeze({ definitions, lessons, chart, warningMs, create, restore, mayWarn, status, bandage, use, spend, aimedMiss, guardDamage, trainedAttack, trainedCounter });
});
