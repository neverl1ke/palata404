/* Production floor 9 progression. No profile writes, combat simulation or currency. */
(function (root, factory) {
    const api = factory();
    root.PalataFloor09Progress = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis, function () {
    'use strict';
    const clone = value => JSON.parse(JSON.stringify(value));
    const own = (value, key) => Object.hasOwn(value, key);
    const object = value => Boolean(value && typeof value === 'object' && !Array.isArray(value));
    const modeValid = mode => mode === 'patient' || mode === 'trip';
    const roomList = [
        ['901', 'Сходовий хол', 'A'], ['902', 'Пост реабілітації', 'A'],
        ['903', 'Кабінет функціонального огляду', 'A'], ['904', 'Роздягальня', 'A'],
        ['905', 'Тиха кімната', 'A'], ['906', 'Зала відновлення ходьби', 'B'],
        ['907', 'Кабінет координації', 'B'], ['908', 'Зала дозованої активності', 'B'],
        ['909', 'Видача засобів опори', 'B'], ['910', 'Майстерня трудотерапії', 'C'],
        ['911', 'Побутовий тренінг', 'C'], ['912', 'Кабінет апаратної терапії', 'C'],
        ['913', 'Обслуговування обладнання', 'B'], ['914', 'Доступний санвузол', 'A'],
        ['A', 'Коридор A', 'A'], ['B', 'Коридор B', 'B'], ['C', 'Коридор C', 'C']
    ].map(([id, name, section]) => ({ id, name, section, staffOnly: id === '913' }));
    const rooms = Object.fromEntries(roomList.map(room => [room.id, room]));
    const noteText = {
        plan: 'У журналі обхід обривається о 21:17. На полях записано «Знеструмлення». На плані дві стрілки ведуть до залу 906, кожна з іншим почерком.',
        examination: 'У картці функціонального огляду зафіксовано підбір опори та перевірку стійкості. Ви звірили призначення з результатом огляду.',
        anchor: 'На підвіконні тихої кімнати лежить запасний ліхтар із порожнім батарейним відсіком. Під ним клаптик: «Якщо загубимося, зустрінемось біля вікна. Почуєш три удари — іди на звук».',
        coordination: 'У клінічному журналі кабінету координації записано план вправ і результат повторної перевірки. Ви звірили запис із карткою спостереження.',
        activity: 'У графі «Після відновлення світла» хтось занотував вправу для двох. Дату виправлено двічі. На звороті чиясь помітка олівцем: «Я чула рахунок і після того, як вони пішли».',
        workshop: 'У відомості видачі ключа від майстерні два підписи, такі самі, як на картці й у журналі. Поруч записано: «Ще один обхід. Підемо разом, якщо знову згасне».',
        household: 'На підносі дві чашки. Під однією клаптик із тихої кімнати, тільки останній рядок інший: «Почуєш три удари — зачекай на мене». Обидва записи зроблено тим самим почерком.',
        apparatus: 'Стрічка реєстратора закінчується двома короткими відмітками о 21:17. Під ними рукою дописано «дві на місці». Графи «Хто перевірив» і «Коли повернулися» порожні.'
    };
    const noteDependencies = {
        examination: ['plan'], anchor: ['plan'], coordination: ['examination'], activity: ['coordination'],
        workshop: ['activity'], household: ['workshop'], apparatus: ['household']
    };
    const noteDirections = {
        plan: 'прочитайте план у 902', examination: 'зафіксуйте огляд у 903', anchor: 'позначте орієнтир у 905',
        coordination: 'прочитайте запис у 907', activity: 'звірте вправу у 908',
        workshop: 'зафіксуйте роботу у 910', household: 'зробіть запис тренінгу у 911'
    };
    const encounters = {
        fixator: { id: 'fixator', room: '903', name: 'Фіксатор' },
        metronome: { id: 'metronome', room: '906', name: 'Метроном' },
        duo: { id: 'duo', room: '912', name: 'Фіксатор і Метроном' }
    };
    const storyInspections = {
        'story:exam-couch': {
            room: '903', flag: 'fixator', label: 'Оглянути кушетку',
            message: 'Картку Фіксатора збережено.'
        },
        'story:rhythm-card': {
            room: '907', flag: 'metronome', label: 'Оглянути картку вправ',
            message: 'Картку вправ збережено.'
        }
    };

    const knockChoices = {
        'story:knocks-sound': 'sound',
        'story:knocks-window': 'window'
    };

    function knocksAvailable(state) {
        return state.clears.duo && state.notes.anchor && state.notes.household;
    }

    function knocksInvitation(state) {
        if (!state.clears.duo || state.story.knocksEnding) return '';
        return knocksAvailable(state)
            ? 'Якщо захочете, поверніться в тиху кімнату 905. Біля вікна знову чути три удари.'
            : 'Якщо захочете дізнатися, звідки чути три удари, порівняйте записки в 905 і 911 у режимі Пацієнта.';
    }

    function initial() {
        return {
            version: 1, active: false, room: '901',
            notes: Object.fromEntries(Object.keys(noteText).map(id => [id, false])),
            preparation: {
                AB: { cleared: false, tested: false },
                BC: { inspected: false, serviced: false, tested: false },
                support: { inspected: false, fitted: false, completed: false }
            },
            commissions: { fixator: 0, metronome: 0, duo: 0 },
            clears: { fixator: false, metronome: false, duo: false },
            story: { fixator: false, metronome: false, preludeSeen: false, archiveRecorded: false, fixatorReactionHeard: false }
        };
    }

    function gates(state) {
        const a = state.preparation.AB, b = state.preparation.BC;
        const am = [], bm = [];
        if (!state.notes.plan) am.push('Прочитати план у 902');
        if (!state.notes.examination) am.push('Зафіксувати огляд у 903');
        if (!state.notes.anchor) am.push('Знайти орієнтир повернення у 905');
        if (!a.cleared) am.push('Звільнити дугу дверей A/B у коридорі A');
        if (!a.tested) am.push('Перевірити хід дверей A/B у коридорі A');
        if (!state.notes.coordination) bm.push('Прочитати запис у 907');
        if (!b.inspected) bm.push('Оглянути вузол B/C у коридорі B');
        if (!b.serviced) bm.push('Звірити заявку через зовнішнє вікно 913 з коридору B');
        if (!b.tested) bm.push('Перевірити двері B/C у коридорі B після обслуговування');
        const preparedA = am.length === 0, preparedB = bm.length === 0;
        if (!state.clears.fixator) am.push('Перемогти Фіксатора у 903 в Трипі');
        if (!state.clears.metronome) bm.push('Перемогти Метронома у 906 в Трипі');
        return {
            AB: { prepared: preparedA, bossWon: state.clears.fixator, open: preparedA && state.clears.fixator, missing: am },
            BC: { prepared: preparedB, bossWon: state.clears.metronome, open: preparedB && state.clears.metronome, missing: bm }
        };
    }

    function sectionAvailable(state, mode, section) {
        const g = gates(state);
        return mode === 'patient' || section === 'A' || section === 'B' && g.AB.open
            || section === 'C' && g.AB.open && g.BC.open;
    }

    function restore(raw) {
        if (raw == null) return initial(); // Older floor 10 records have no floor 9 member.
        if (!object(raw) || Object.keys(initial()).some(key => key !== 'story' && key !== 'commissions' && !own(raw, key)) || raw.version !== 1
            || Object.keys(raw).some(key => !own(initial(), key))
            || typeof raw.active !== 'boolean' || typeof raw.room !== 'string' || !own(rooms, raw.room)
            || rooms[raw.room].staffOnly) return null;
        const result = initial(); result.active = raw.active; result.room = raw.active ? raw.room : '901';
        function flags(source, target) {
            if (!object(source) || Object.keys(source).some(key => !own(target, key))
                || Object.keys(target).some(key => !own(source, key))) return false;
            for (const key of Object.keys(target)) {
                if (typeof source[key] !== 'boolean') return false;
                target[key] = source[key];
            }
            return true;
        }
        if (!flags(raw.notes, result.notes) || !flags(raw.clears, result.clears)
            || !object(raw.preparation) || Object.keys(raw.preparation).some(key => !own(result.preparation, key))
            || Object.keys(result.preparation).some(key => !own(raw.preparation, key))) return null;
        // Optional room work was introduced after the first floor 9 saves.
        if (own(raw, 'commissions')) {
            const stages = raw.commissions;
            if (!object(stages) || Object.keys(stages).some(key => !own(result.commissions, key))) return null;
            for (const giver of Object.keys(result.commissions)) {
                if (giver === 'duo' && !own(stages, giver)) continue;
                if (!own(stages, giver) || !Number.isInteger(stages[giver]) || stages[giver] < 0 || stages[giver] > 3) return null;
                result.commissions[giver] = stages[giver];
            }
            if (result.commissions.duo > 0 && (result.commissions.fixator !== 3 || result.commissions.metronome !== 3)) return null;
        }
        // Older version 1 records have no story, or the original four story flags.
        // Optional endings are absent until the player chooses one.
        if (own(raw, 'story')) {
            if (!object(raw.story)) return null;
            const story = { ...raw.story };
            if (!own(raw.story, 'fixatorReactionHeard')) story.fixatorReactionHeard = false;
            const ending = story.knocksEnding;
            if (own(story, 'knocksEnding')) {
                if (ending !== 'sound' && ending !== 'window' || !knocksAvailable(result)) return null;
                delete story.knocksEnding;
            }
            if (!flags(story, result.story)) return null;
            if (ending) result.story.knocksEnding = ending;
        }
        for (const key of Object.keys(result.preparation)) {
            if (!flags(raw.preparation[key], result.preparation[key])) return null;
        }
        for (const [note, dependencies] of Object.entries(noteDependencies)) {
            if (result.notes[note] && dependencies.some(id => !result.notes[id])) return null;
        }
        const a = result.preparation.AB, b = result.preparation.BC, s = result.preparation.support;
        if (a.cleared && (!result.notes.plan || !result.notes.examination || !result.notes.anchor)
            || a.tested && !a.cleared || b.inspected && !result.notes.coordination
            || b.serviced && !b.inspected || b.tested && !b.serviced
            || s.fitted && !s.inspected || s.completed && !s.fitted
            || result.clears.fixator && !result.notes.examination
            || result.clears.metronome && (!gates(result).AB.open || !result.notes.coordination)
            || result.clears.duo && (!gates(result).AB.open || !gates(result).BC.open)
            || result.story.archiveRecorded && !result.clears.duo
            || result.story.preludeSeen && (!gates(result).AB.open || !gates(result).BC.open)
            || result.story.fixatorReactionHeard && !result.clears.fixator) return null;
        return result;
    }

    function response(ok, state, message, reward) {
        return { ok, state, message, ...(reward ? { reward } : {}) };
    }
    function checked(state, mode) {
        const restored = restore(state);
        return restored && modeValid(mode) ? restored : null;
    }
    function enter(state, mode) {
        const next = checked(state, mode);
        if (!next) return response(false, null, 'Не вдалося прочитати стан дев’ятого поверху.');
        if (mode !== 'trip') return response(false, next, 'Спуск на дев’ятий поверх доступний у Трипі.');
        if (next.active) return response(false, next, 'Ви вже на дев’ятому поверсі.');
        next.active = true; next.room = '901';
        return response(true, next, ['Дев’ятий поверх. Ви в сходовому холі 901, режим Трип.', knocksInvitation(next)].filter(Boolean).join(' '));
    }
    function leave(state, mode) {
        const next = checked(state, mode);
        if (!next) return response(false, null, 'Не вдалося прочитати стан дев’ятого поверху.');
        if (!next.active || next.room !== '901') return response(false, next, 'Повернутися на десятий можна лише зі сходового холу 901.');
        next.active = false; next.room = '901';
        return response(true, next, 'Ви повертаєтеся на десятий поверх. Записи й завершена робота збережені.');
    }
    function reconcileMode(state, nextMode) {
        const next = checked(state, nextMode);
        if (!next) return response(false, null, 'Невідомий режим або некоректний стан поверху.');
        const returned = next.active && !sectionAvailable(next, nextMode, rooms[next.room].section);
        if (returned) next.room = '901';
        return response(true, next, returned
            ? 'У Трипі ця секція ще закрита. Ви повернулися до холу 901; записи й підготовка збережені.'
            : nextMode === 'patient' ? 'Пацієнт: публічні секції A, B і C доступні. Вхід до 913 службовий.'
                : 'Трип: проходи залежать від підготовки дверей і перемог.');
    }

    const operations = [
        { id: 'read-plan', room: '902', label: 'Прочитати план і зробити запис', note: 'plan' },
        { id: 'record-exam', room: '903', label: 'Зафіксувати функціональний огляд', note: 'examination' },
        { id: 'record-anchor', room: '905', label: 'Позначити орієнтир повернення', note: 'anchor' },
        { id: 'read-coordination', room: '907', label: 'Прочитати запис координації', note: 'coordination' },
        { id: 'record-activity', room: '908', label: 'Звірити послідовність вправи', note: 'activity' },
        { id: 'record-workshop', room: '910', label: 'Зафіксувати послідовність роботи', note: 'workshop' },
        { id: 'record-household', room: '911', label: 'Зробити запис побутового тренінгу', note: 'household' },
        { id: 'record-apparatus', room: '912', label: 'Звірити час із записом', note: 'apparatus' },
        { id: 'clear-ab', room: 'A', label: 'Звільнити дугу дверей A/B', part: 'AB', flag: 'cleared' },
        { id: 'test-ab', room: 'A', label: 'Перевірити хід дверей A/B', part: 'AB', flag: 'tested' },
        { id: 'inspect-bc', room: 'B', label: 'Оглянути вузол B/C', part: 'BC', flag: 'inspected' },
        { id: 'request-service', room: 'B', label: 'Звірити заявку через зовнішнє вікно 913', part: 'BC', flag: 'serviced' },
        { id: 'test-bc', room: 'B', label: 'Перевірити двері B/C після обслуговування', part: 'BC', flag: 'tested' },
        { id: 'locker-support', room: '904', label: 'Відкрити шафку і звірити мірку на ремені опори', part: 'support', flag: 'inspected' },
        { id: 'inspect-support', room: '909', label: 'Оглянути стан і сумісність опори', part: 'support', flag: 'inspected' },
        { id: 'fit-support', room: '909', label: 'Підібрати й перевірити опору для ходьби', part: 'support', flag: 'fitted' },
        { id: 'test-walk', room: '906', label: 'Пройти вправу з підготовленою опорою з 909', part: 'support', flag: 'completed' }
    ];
    const supportNextStep = 'Опору підготовлено. Пройдіть вправу в залі 906.';

    function operationReason(state, operation) {
        if (operation.note) {
            if (state.notes[operation.note]) return 'Цей запис уже зроблено.';
            const missing = (noteDependencies[operation.note] || []).filter(id => !state.notes[id]);
            if (missing.length) return 'Спершу ' + missing.map(id => noteDirections[id]).join('; ') + '.';
        } else {
            if (state.preparation[operation.part][operation.flag]) {
                return operation.id === 'fit-support' && !state.preparation.support.completed
                    ? supportNextStep : 'Цю роботу вже завершено.';
            }
            const a = state.preparation.AB, b = state.preparation.BC, s = state.preparation.support;
            if (operation.id === 'clear-ab' && (!state.notes.plan || !state.notes.examination || !state.notes.anchor)) return 'Потрібні план 902, огляд 903 та орієнтир 905.';
            if (operation.id === 'test-ab' && !a.cleared) return 'Спершу звільніть дугу дверей A/B.';
            if (operation.id === 'inspect-bc' && !state.notes.coordination) return 'Спершу прочитайте запис у 907.';
            if (operation.id === 'request-service' && !b.inspected) return 'Спершу огляньте фактичний вузол B/C.';
            if (operation.id === 'test-bc' && !b.serviced) return 'Спершу звірте заявку через зовнішнє вікно 913.';
            if (operation.id === 'fit-support' && !s.inspected) return 'Спершу огляньте опору у 909.';
            if (operation.id === 'test-walk' && !s.fitted) return 'Спершу підготуйте сумісну опору у 909.';
        }
        return null;
    }

    const commissionSteps = {
        fixator: [
            ['accept', 'Фіксатор підсуває деталі ближче.'],
            ['split', 'Розрізна муфта лягла навколо поручня. Залишилося закрити скобу.'],
            ['seat', 'Скоба замкнулася. Фіксатор простягає вам другу м’яку муфту.']
        ],
        metronome: [
            ['accept', 'Метроном звільнила місце біля столу.'],
            ['listen', 'Ви завели маятник. Тепер відтворіть його позивний.'],
            ['pattern-1101', 'Метроном підхопила ваш ритм. Тепер ви впізнаєте її вступний такт.']
        ],
        duo: [
            ['accept', 'Фіксатор і Метроном поставили перед вами дві котушки одного запису.'],
            ['pressure', 'Глухий натиск знайдено. Доберіть відповідь на другій доріжці.'],
            ['signal', 'Дві доріжки зведено. Перед боєм у 912 можна звірити порядок сигналів.']
        ]
    };
    function advanceCommission(next, mode, action) {
        const [, giver, input, ...extra] = action.split(':');
        if (!own(commissionSteps, giver) || extra.length || !input) return response(false, next, 'Невідома дія з дорученням.');
        if (mode !== 'patient' || next.room !== encounters[giver].room)
            return response(false, next, 'Поверніться до фахівчині в кімнату ' + encounters[giver].room + '.');
        if (giver === 'duo' && (next.commissions.fixator !== 3 || next.commissions.metronome !== 3))
            return response(false, next, 'Спершу завершіть доручення Фіксатора у 903 і Метронома у 906.');
        const stage = next.commissions[giver];
        if (stage === 3) return response(false, next, 'Це доручення вже виконано.');
        const [required, message] = commissionSteps[giver][stage];
        if (input !== required) return response(false, next, 'Ця дія не просуває доручення.');
        next.commissions[giver] = stage + 1;
        return response(true, next, message);
    }

    function apply(state, mode, action) {
        const next = checked(state, mode);
        if (!next) return response(false, null, 'Не вдалося прочитати стан дев’ятого поверху.');
        if (!next.active) return response(false, next, 'Спершу спустіться на дев’ятий поверх.');
        if (action === 'alarm') {
            if (next.room !== '901') return response(false, next, 'Тривожна кнопка розташована на сходовому майданчику 901.');
            const nextMode = mode === 'trip' ? 'patient' : 'trip';
            return { ...reconcileMode(next, nextMode), mode: nextMode };
        }
        if (typeof action === 'string' && action.startsWith('commission:')) return advanceCommission(next, mode, action);
        if (action === 'talk:fixator') {
            if (mode !== 'patient' || next.room !== '903') return response(false, next, 'Поговорити з Фіксатором можна в кабінеті 903 у режимі Пацієнт.');
            const reaction = next.clears.fixator && !next.story.fixatorReactionHeard;
            if (reaction) next.story.fixatorReactionHeard = true;
            return { ...response(true, next, reaction ? 'Реакцію Фіксатора збережено.' : 'Розмова з Фіксатором.'), reaction };
        }
        if (typeof action === 'string' && action.startsWith('story:')) {
            if (own(knockChoices, action)) {
                if (next.room !== '905' || !knocksAvailable(next)) return response(false, next, 'Зараз цих ударів тут не чути.');
                if (next.story.knocksEnding) return response(false, next, 'Цей вибір уже збережено.');
                next.story.knocksEnding = knockChoices[action];
                return response(true, next, 'Три удари. Ваш вибір збережено.');
            }
            const inspection = own(storyInspections, action) ? storyInspections[action] : null;
            if (!inspection) return response(false, next, 'Невідомий об’єкт огляду.');
            if (mode !== 'patient') return response(false, next, 'Цей огляд доступний у режимі Пацієнт.');
            if (next.room !== inspection.room) return response(false, next, 'Оглянути цей об’єкт можна лише у приміщенні ' + inspection.room + '.');
            if (next.story[inspection.flag]) return response(false, next, 'Цю картку вже збережено.');
            next.story[inspection.flag] = true;
            return response(true, next, inspection.message);
        }
        if (!sectionAvailable(next, mode, rooms[next.room].section)) next.room = '901';
        if (typeof action !== 'string') return response(false, next, 'Невідома дія.');
        if (action.startsWith('move:')) {
            const id = action.slice(5);
            if (!own(rooms, id)) return response(false, next, 'Такого приміщення на плані немає.');
            if (rooms[id].staffOnly) return response(false, next, '913 — службове приміщення. Зверніться до зовнішнього вікна з коридору B.');
            if (!sectionAvailable(next, mode, rooms[id].section)) return response(false, next, 'Прохід у цю секцію в Трипі ще закритий. Потрібні підготовка та перемога.');
            next.room = id; return response(true, next, rooms[id].name + '.');
        }
        const operation = operations.find(item => item.id === action);
        if (!operation || operation.room !== next.room) return response(false, next, 'Ця дія виконується в іншому приміщенні.');
        if (mode !== 'patient') return response(false, next, 'Ця підготовка й записи виконуються в режимі Пацієнт.');
        const reason = operationReason(next, operation);
        if (reason) return response(false, next, reason);
        if (operation.note) {
            next.notes[operation.note] = true;
            if (operation.note === 'anchor' || operation.note === 'household') {
                const invitation = knocksAvailable(next) && !next.story.knocksEnding
                    ? 'Три удари знову чути біля вікна у 905-й.' : 'Клаптик збережено у записах поверху.';
                return response(true, next, invitation);
            }
            return response(true, next, noteText[operation.note]);
        }
        next.preparation[operation.part][operation.flag] = true;
        if (operation.id === 'locker-support') return response(true, next,
            'На внутрішній стінці шафки олівцем обведено пряжку. Ремінь збігається з контуром. Мірку звірено — у 909 одразу переходьте до підбору опори.');
        if (operation.id === 'fit-support') return response(true, next, supportNextStep);
        if (operation.id === 'test-walk') return response(true, next,
            'Вправу у 906 завершено з опорою, підготовленою у 909. Відкрито оливкові кросівки.', 'olive-footwear');
        return response(true, next, operation.label + ': виконано. Підготовка збережена.');
    }

    function encounterAvailable(state, mode, id) {
        const next = checked(state, mode), encounter = typeof id === 'string' && own(encounters, id) ? encounters[id] : null;
        const deny = reason => ({ available: false, reason });
        if (!next || !encounter) return deny('Невідомий бій або некоректний стан поверху.');
        if (!next.active || mode !== 'trip') {
            if (!next.active || id !== 'duo') return deny('Бої доступні лише на дев’ятому поверсі в Трипі.');
            const missing = [];
            if (!next.clears.fixator) missing.push('Фіксатора в 903');
            if (!next.clears.metronome) missing.push('Метронома в 906');
            const wins = missing.length ? ' Для цієї зустрічі переможіть ' + missing.join(' та ') + '.' : '';
            return deny('Увійдіть у Трип тривожною кнопкою в 901.' + wins);
        }
        if (next.room !== encounter.room) return deny('Потрібно бути у приміщенні ' + encounter.room + '.');
        if (!sectionAvailable(next, mode, rooms[encounter.room].section)) return deny('Секція ще закрита.');
        if (id === 'fixator' && !next.notes.examination) return deny('Спершу зафіксуйте огляд у 903 в режимі Пацієнт.');
        if (id === 'metronome' && !next.notes.coordination) return deny('Спершу прочитайте запис у 907 в режимі Пацієнт.');
        if (id === 'duo' && (!next.clears.fixator || !next.clears.metronome)) return deny('Потрібні дві окремі перемоги: 903 та 906.');
        return { available: true, reason: null };
    }
    function recordWin(state, mode, id) {
        const next = checked(state, mode), allowed = encounterAvailable(state, mode, id);
        if (!next || !allowed.available) return response(false, next, allowed.reason);
        const first = !next.clears[id]; next.clears[id] = true;
        const archiveNote = id === 'duo' && !next.story.archiveRecorded;
        if (archiveNote) next.story.archiveRecorded = true;
        const message = first && id === 'duo' ? 'Перемогу зафіксовано. Відкрито комплект «Бордо».'
            : first ? 'Перемогу зафіксовано; підготовка й попередні перемоги збережені.'
                : id === 'duo' ? 'Повторну перемогу зафіксовано. Одноразову відзнаку вже отримано.'
                    : 'Повторну перемогу зафіксовано; підготовка й попередні перемоги збережені.';
        return { ...response(true, next, message,
            first && id === 'duo' ? 'burgundy' : undefined), ...(archiveNote ? { archiveNote: true } : {}),
            ...(id === 'duo' && first ? { invitation: knocksInvitation(next) } : {}) };
    }

    function markPreludeSeen(state, mode) {
        const next = checked(state, mode), allowed = encounterAvailable(state, mode, 'duo');
        if (!next || !allowed.available) return response(false, next, allowed.reason);
        if (next.story.preludeSeen) return { ...response(true, next, 'Вступ до зустрічі вже збережено.'), unchanged: true };
        next.story.preludeSeen = true;
        return response(true, next, 'Вступ до зустрічі збережено.');
    }

    function view(state, mode) {
        const next = checked(state, mode);
        if (!next) return null;
        const hasAlarm = next.active && next.room === '901';
        if (next.active && !sectionAvailable(next, mode, rooms[next.room].section)) next.room = '901';
        const result = {
            active: next.active, mode, room: next.room, roomName: rooms[next.room].name,
            rooms: roomList.map(room => {
                const available = next.active && !room.staffOnly && sectionAvailable(next, mode, room.section);
                return { ...room, available, current: next.active && next.room === room.id,
                    reason: available ? null : room.staffOnly ? 'Службове приміщення; зовнішнє вікно доступне з B.' : 'Секція недоступна в цьому режимі.' };
            }),
            actions: next.active ? operations.filter(operation => operation.room === next.room).map(operation => {
                const reason = mode !== 'patient' ? 'Доступно в режимі Пацієнт.' : operationReason(next, operation);
                return { id: operation.id, label: operation.label, enabled: !reason, reason };
            }) : [],
            threeKnocks: {available: knocksAvailable(next), ending: next.story.knocksEnding || null},
            gates: gates(next), commissions: { ...next.commissions }, preparation: clone(next.preparation), clears: clone(next.clears), story: clone(next.story),
            notes: Object.entries(noteText).filter(([id]) => next.notes[id]).map(([id, text]) => ({ id, text })),
            canLeave: next.active && next.room === '901',
            canTalkFixator: next.active && mode === 'patient' && next.room === '903',
            encounters: Object.values(encounters).map(encounter => ({ ...encounter, ...encounterAvailable(next, mode, encounter.id) })),
            message: mode === 'patient' ? 'Публічні секції відкриті. Оглядайте приміщення, звіряйте записи та готуйте проходи.'
                : 'Для кожного проходу потрібні підготовка та окрема перемога. 913 не має проходу до C.'
        };
        if (hasAlarm) result.actions.unshift({
            id: 'alarm', label: 'Тривожна кнопка · ' + (mode === 'trip' ? 'Вийти з Трипу' : 'Увійти в Трип'), enabled: true
        });
        if (next.active) for (const [id, inspection] of Object.entries(storyInspections)) {
            if (inspection.room !== next.room) continue;
            const reason = mode !== 'patient' ? 'Доступно в режимі Пацієнт.'
                : next.story[inspection.flag] ? 'Цю картку вже збережено.' : null;
            result.actions.push({ id, label: inspection.label, enabled: !reason, reason });
        }
        return result;
    }
    return Object.freeze({ initial, restore, enter, leave, reconcileMode, apply, view, encounterAvailable, recordWin, markPreludeSeen });
});
