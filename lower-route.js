/* Shared route model. Victories belong to the battle ledger. Opening a dossier,
   looking at a lock or changing mode never moves the player. */
(() => {
    'use strict';

    function diagnosticRoom(id, arena) {
        const base = `assets/lower/floor08/rooms/${id}`;
        const trip = arena ? `assets/lower/floor08/${arena}/background.webp` : `${base}-trip.webp`;
        return {patient: `${base}-patient.webp`, trip, final: true};
    }

    // Each row describes a view of a room, in reading order. A condition only
    // changes the text/prop. All persistent actions and access rules live below.
    function note(title, text, prop) {
        return {title, text, prop};
    }
    // Room addresses from the master sheets. Only a floor with a complete
    // scenario registered in floors below can be entered or create save data.
    function layout(name, a, b, c, exit, encounters) {
        const ranges = [a,b,c,exit+1];
        const addresses = Object.fromEntries(['A','B','C'].map((section,i) => [
            section, Array.from({length: ranges[i+1]-ranges[i]}, (_,n) => String(ranges[i]+n))
        ]));
        return {name, start:String(a), exit:String(exit), addresses, encounters:encounters.map(String)};
    }
    const plans = {
        '8': layout('Функціональна діагностика', 801,805,809,812,[805,809]),
        '7': layout('Аптека і внутрішня доставка', 701,705,709,712,[705,710]),
        '6': layout('Психотерапевтичне відділення', 601,605,609,612,[605,609]),
        '5': layout('Тривале перебування', 501,506,510,513,[506,510]),
        '4': layout('Кризове спостереження / переведення', 421,425,429,432,[425,429]),
        '3': layout('Архів і контроль якості', 301,305,309,312,[305,309]),
        '2': layout('Інженерна служба та зв’язок', 201,205,209,212,[205,209]),
        '1': layout('Приймання, адміністрація, вихід', 101,105,109,112,[102,109])
    };
    function register(data) {
        const plan = plans[data.id];
        const rooms = Object.values(plan.addresses).flat();
        const all = data.rooms.map(r => r.id);
        if (rooms.length !== all.length || !rooms.every(id => all.includes(id)) ||
            data.rooms.some(r => !plan.addresses[r.section]?.includes(r.id) ||
                plan.encounters.includes(r.id) !== !!r.introduction || !r.art?.patient || !r.art.trip) ||
            data.sections.map(s => s.id).join('') !== 'ABC' ||
            !data.actions.complete || data.actions.complete.at !== plan.exit)
            throw new Error('Mismatched floor plan ' + data.id);
        return {...plan, ...data};
    }
    const diagnostics = {
        id: '8',
        directory: diagnosticRoom('801'),
        sections: [
            {id: 'A', name: 'Реєстрація'},
            {id: 'B', name: 'Обстеження', gate: {
                id: 'ab', name: 'Прохід A/B', art: diagnosticRoom('ab'),
                requires: [{step: 'envelope', hint: 'Підпишіть конверт у 802.'},
                           {step: 'frame', hint: 'У Трипі вирівняйте рамку на дверях A/B.'}],
                story: (s, c, mode) => s.frame ?
                    note('Суміщено', 'Тепер обидві ручки відкидають одну тінь. Звідси видно табличку «Рентген». Прохід відкритий в обох режимах.', 'aligned') :
                    !s.envelope ? note('Порожній паз', 'На коробці рамки є проріз завширшки з поштовий конверт. Над ним синіє штамп поста діагностики.') :
                    mode === 'trip' ? note('Дві ручки', 'Край конверта точно ліг у паз. За склом дві ручки, але тінь є тільки в однієї. Наведіть рамку на неї.', 'frame') :
                    note('Рамка перегляду', 'Конверт увійшов у паз, скло досі темне. На звороті є підказка. У Трипі на дверях з’являється друга ручка.')
            }},
            {id: 'C', name: 'Спостереження', gate: {
                id: 'bc', name: 'Прохід B/C', art: diagnosticRoom('bc'),
                requires: [{won: '805', hint: 'Стабілізуйте Негатива в 805 у Трипі.'},
                           {step: 'compare', hint: 'Зіставте знімки в 807 у режимі «Пацієнт».'}],
                story: (s, c) => note('Два контакти', (c['805'] ? 'Індикатор 805 світиться рівно.' : 'Індикатор 805 блимає.') +
                    (s.compare ? ' У журналі є запис із 807.' : ' У журналі порожній рядок навпроти 807.') +
                    (s.compare && c['805'] ? ' Замок клацнув. За дверима шелестить стрічка.' : ' Для відкриття потрібні обидва підтвердження.'), 'contacts')
            }}
        ],
        // Two rows of rooms per section, from the stair hall towards the exit.
        rooms: [
            {id: '801', section: 'A', name: 'Сходовий хол', art: diagnosticRoom('801'), up: true,
                story: (s, c) => c['809'] ?
                    note('Зворотний шлях', 'У журналі поверху лишився невідомий виклик 831. До старих досьє можна повернутися з плану в Трипі.') :
                    note('Два положення', 'Перемикач на стіні переводить лікарню з одного режиму в інший. Дістатися до нього можна через план з будь-якої кімнати.')},
            {id: '802', section: 'A', name: 'Пост діагностики', art: diagnosticRoom('802'),
                story: s => s.deliver ? note('Видано', 'Під копіркою видно номер 805. У графі «Кількість знімків» одиницю виправили на двійку.') :
                    s.envelope ? note('Конверт підписано', 'На згині — відбиток дверей A/B і двох ручок. Під однією темний слід. У Трипі обери ручку з тінню.', 'signed') :
                    note('Направлення з 901', 'Кладу на пост конверт з дев’ятого. Під копіркою збігаються обидва номери. 406 — палата, 805 — кабінет лікаря. Лишається мій підпис.', 'envelope'),
                trip: () => note('Під копіркою', 'Тут усі підписи віддзеркалені. Засвідчити направлення можна на посту в режимі «Пацієнт».')},
            {id: '803', section: 'A', name: 'ЕЕГ', art: diagnosticRoom('803'),
                story: s => s.eeg ? note('Контрольна риска', 'На кінці стрічки стоїть пряма риска з написом «Стоп». Після неї папір чистий. Запам’ятайте, де має закінчуватися запис.', 'control') :
                    note('Еталонний запис', 'У лотку під апаратом лежить коротка стрічка для перевірки реєстраторів. Кінець загорнувся всередину.'),
                trip: () => note('Холостий хід', 'Котушки нерухомі. Перо повторює кожен ваш крок і зупиняється разом із вами.')},
            {id: '804', section: 'A', name: 'Підготовча', art: diagnosticRoom('804'),
                story: s => s.guide ? note('Пам’ятка', '«Якщо бачите дві ручки, дивіться на підлогу. Тінь відкидає тільки справжня». На полях приписано олівцем «Із проєкціями те саме».') :
                    note('Під серветкою', 'Між двома скельцями затиснуто складену пам’ятку з кабінету рентгенолога.'),
                trip: () => note('Єдина тінь', 'На столику дві однакові склянки. Під однією темніє тінь. Під другою видно деревину навіть крізь дно.')},
            {id: '805', section: 'B', name: 'Рентген', art: diagnosticRoom('805', 'negative'), introduction: 'negative',
                story: (s, c) => c['805'] ? note('Григорій Воронцов', '«Лампу я вимкнув. А ваш номер досі на склі». Воронцов протирає скло рукавом. Цифри не зникають.') :
                    s.negative ? note('Григорій Воронцов', '«Тоді звірте плівки в 807». Воронцов прикриває лампу долонею. «Лампу можна переставити. Тінь усе одно видасть справжню проєкцію».', 'films') :
                    s.deliver ? note('Григорій Воронцов', 'Воронцов підносить плівки до світла. «406… А це ваша, 404. “Повторний запис”. Дати вже не розібрати. Дивно. Ви вже були в нас. Чому вас направили знову?»', 'films') :
                    note('Григорій Воронцов', '«Конверт давайте за край. Обережно, там плівка». Лікар відсуває затискач і вмикає негатоскоп.', 'signed')},
            {id: '806', section: 'B', name: 'Проявна', art: diagnosticRoom('806'),
                story: s => s.batch ? note('Одна касета', 'Номери різні. Зарубка від касети одна й та сама. Хтось домалював біля другої крихітну людину.') :
                    note('Журнал проявлення', 'В останньому рядку дві плівки з одного обстеження. До журналу скотчем приклеєні зрізані кутики.'),
                trip: () => note('Червоне світло', 'Ви простягаєте руку до плівки. На стіні ваша тінь тягнеться до іншої.')},
            {id: '807', section: 'B', name: 'Кабінет висновків', art: diagnosticRoom('807'),
                story: s => !s.negative ? note('Порожня рамка', 'Бракує обох знімків. Їх має передати лікар-рентгенолог у 805.') :
                    s.compare ? note('Запис у журналі', 'На плівці 404 за моїм плечем ще один силует. Обидва повернули голову так само. У журналі B/C навпроти 807 загорілася крапка.', 'marked') :
                    note('Дві плівки', '406 ліворуч, 404 праворуч. Свій нахил голови впізнаю відразу. На якому знімку з’явився другий силует?', 'compare'),
                trip: () => note('Порожня графа', 'Слова на сторінці міняються місцями. Звірити знімки у світлі лампи можна в режимі «Пацієнт».')},
            {id: '808', section: 'B', name: 'Кімната очікування', art: diagnosticRoom('808'),
                story: s => s.ticket ? note('Талон без імені', '«До лікарки в 809. Спершу взяти обидва записи у 810». Талон затертий на згинах, наче його довго носили в кишені.') :
                    note('Між сидіннями', 'Зі щілини в оббивці стирчить край талона. Зверху замість номера черги надруковано час нічного прийому.'),
                trip: () => note('Черга', 'Сидіння біля вікна повільно прогинається. За мить поруч просідає ще одне.')},
            {id: '809', section: 'C', name: 'Спостереження сну', art: diagnosticRoom('809', 'sleepless'), introduction: 'sleepless',
                story: (s, c) => c['809'] ? note('Лариса Мельник', '«Вас на сьогодні не записували». Лариса гортає журнал назад. Навпроти 404 час вписано ще до мого приходу.') :
                    s.sleepless ? note('Лариса Мельник', '«Три секунди… Я весь час дивилась на годинник. Не знаю, хто ще слухав». Лариса тре повіки. Її тінь не кліпає.') :
                    s.tape ? note('Лариса Мельник', 'Лариса прислухається до стіни. «На 831 вже мало бути тихо. Скільки часу минуло від зупинки до другого сигналу?»', 'voice') :
                    note('Лариса Мельник', '«Тихіше. Чуєте?» Лікарка дивиться на годинник. «Принесіть обидва записи з 810. Треба знати, коли зупинився апарат».')},
            {id: '810', section: 'C', name: 'Кімната реєстраторів', art: diagnosticRoom('810'),
                story: (s, c, mode, story) => s.tape ? note('Лінія 831 · +3 с',
                    'Два удари. Пауза. Один. ' + (story?.known ? 'Марко. Я вже тягнуся відповісти олівцем.' : 'Хтось стукає за стіною. Хто там?') +
                    ' На краю стрічки — «Наступне спостереження · 404».', 'voice') :
                    note('Два записи', 'Вгорі журнал апарата, внизу стрічка біля ліжка. Початок збігається до секунди. Де видно сигнал після зупинки?', 'tape'),
                trip: () => note('Шурхіт', 'Котушка крутиться у зворотний бік. Щоб звірити стрічку з журналом, поверніться в режим «Пацієнт».')},
            {id: '811', section: 'C', name: 'Чергова', art: diagnosticRoom('811'),
                story: (s, c) => c['809'] ? note('Лінія 831', 'У списку внутрішніх номерів такого немає. На місці останнього виклику хтось залишив рівно три порожні клітинки.') :
                    s.call ? note('Нічна зміна', '«Коли блимають два індикатори, спершу гасіть той, що спрацював раніше». Слухавка клацнула, хоча диск не обертався.') :
                    note('Внутрішній зв’язок', 'Телефон дзвонить під шаром пилу. На диску табличка «Нічна зміна».')},
            {id: '812', section: 'C', name: 'Сходи вниз', art: diagnosticRoom('812'), down: true,
                story: (s, c, mode, story) => s.complete ? note('Заявка на комплект',
                    'Для 404-ї. Без імені. Віза є, але підпис нерозбірливий. Надіслано на 7-й, у відділення забезпечення. ' +
                    (story?.gone ? 'Я шукав Марка. А тепер готують і мене?' : 'Що для мене готують унизу?') + ' Двері замкнені.', 'complete') :
                    c['809'] ? note('Копія з 809', 'Нічний журнал розкрито на рядку 404. Час огляду вписано наперед. Нижче, за скобою, край заявки.', 'call') :
                    note('Нічне чергування', 'Двері тримає електромагніт. Кабель іде до кімнати спостереження сну. Потрібна стабілізація 809.')}
        ],
        actions: {
            envelope: {at: '802', label: 'Підписати конверт для 805'},
            frame: {at: 'gate:ab', mode: 'trip', needs: 'envelope', label: 'Вирівняти рамку за тінню',
                choices: ['Ліва ручка', 'Права ручка'], correct: 0, retry: 'У правої ручки немає тіні. Перевірте другу.'},
            deliver: {at: '805', needs: 'frame', label: 'Передати конверт'},
            negative: {at: '805', needs: 'deliver', label: 'Я не пам’ятаю цього огляду'},
            compare: {at: '807', needs: 'negative', label: 'Позначити другий силует',
                choices: ['Знімок I', 'Знімок II'], correct: 1, retry: 'На першій плівці один контур. Де їх два?'},
            tape: {at: '810', needs: 'compare', label: 'Зіставити записи',
                choices: ['Апарат', 'Стрічка'], correct: 1, vertical: true, retry: 'Апарат зупинився. На якому записі є ще один сигнал?'},
            sleepless: {at: '809', needs: 'tape', label: 'Три секунди. Ось тут.'},
            complete: {at: '812', mode: 'either', needs: 'sleepless', won: '809', label: 'Зняти копію заявки'},
            eeg: {at: '803', label: 'Розгорнути стрічку'},
            guide: {at: '804', label: 'Прочитати пам’ятку'},
            batch: {at: '806', label: 'Звірити номери'},
            ticket: {at: '808', label: 'Витягти талон'},
            call: {at: '811', mode: 'either', until: '809', label: 'Зняти слухавку'}
        },
        // The first unmet objective supplies both the map pin and the room hint.
        objectives: [
            {step: 'envelope', text: 'Підпишіть конверт на посту діагностики у 802.'},
            {step: 'frame', text: 'Вирівняйте рамку на дверях A/B з боку секції A.'},
            {step: 'deliver', text: 'Передайте конверт рентгенологу в 805.'},
            {step: 'negative', text: 'Розпитайте Григорія Воронцова про знімки в 805.'},
            {step: 'compare', text: 'Зіставте знімки й позначте різницю в 807.'},
            {won: '805', text: 'Відкрийте досьє у 805 і стабілізуйте Негатива.'},
            {step: 'tape', text: 'Прохід B/C відкрито. Зіставте два записи в 810.'},
            {step: 'sleepless', text: 'Передайте стрічку Ларисі Мельник у 809.'},
            {won: '809', text: 'Відкрийте досьє у 809 і стабілізуйте Безсонну.'},
            {step: 'complete', text: 'Знайдіть копію нічного запису біля сходів 812.'}
        ],
        end: 'Поверх пройдено. Досьє доступні в Трипі. Через 801 можна повернутися нагору.'
    };

    const floors = Object.freeze(Object.fromEntries([diagnostics].map(data => [data.id, register(data)])));
    const config = floor => typeof floor === 'object' ? floor : floors[floor];
    const findRoom = (floor, id) => floor.rooms.find(room => room.id === id);
    const gateKey = section => section.gate && 'gate:' + section.gate.id;
    function initial(floor) {
        const {start, actions} = config(floor);
        return {room: start, view: 'plan', steps: Object.fromEntries(Object.keys(actions).map(id => [id, false]))};
    }
    function missing(gate, steps, clears) {
        return gate.requires.filter(rule => rule.won ? clears?.[rule.won] !== true : !steps[rule.step]);
    }
    // Gates protect all sections beyond them. A gate itself is inspected from
    // the previous section, including the A side of a still locked A/B.
    function firstLock(floor, at, steps, clears) {
        const room = findRoom(floor, at);
        for (const section of floor.sections) {
            if (at === gateKey(section)) return null;
            if (section.gate && missing(section.gate, steps, clears).length) return section.gate;
            if (section.id === room?.section) return null;
        }
        return null;
    }
    function valid(floor, route, clears) {
        floor = config(floor);
        if (!floor?.rooms || !findRoom(floor, route?.room) || !route.steps || Array.isArray(route.steps)) return false;
        if (route.view !== 'plan' && route.view !== 'room' && !floor.sections.some(s => s.gate && gateKey(s) === route.view)) return false;
        const {steps} = route;
        if (Object.keys(steps).length !== Object.keys(floor.actions).length) return false;
        // Storage may validate the route separately from its victory ledger.
        const wins = clears ?? Object.fromEntries(floor.rooms.filter(r => r.introduction).map(r => [r.id, true]));
        for (const [id, rule] of Object.entries(floor.actions)) {
            if (typeof steps[id] !== 'boolean') return false;
            if (steps[id] && ((rule.needs && !steps[rule.needs]) || (rule.won && wins[rule.won] !== true) ||
                firstLock(floor, rule.at, steps, wins))) return false;
        }
        return !firstLock(floor, route.room, steps, wins) &&
            (!route.view.startsWith('gate:') || !firstLock(floor, route.view, steps, wins));
    }
    function nextAction(floor, route, mode, clears) {
        const at = route.view === 'room' ? route.room : route.view;
        return Object.keys(floor.actions).find(id => {
            const rule = floor.actions[id];
            return rule.at === at && !route.steps[id] && (rule.mode === 'either' || (rule.mode || 'patient') === mode) &&
                (!rule.needs || route.steps[rule.needs]) && (!rule.won || clears[rule.won] === true) &&
                (!rule.until || !clears[rule.until]);
        });
    }
    function canFight(floor, route, mode, clears, id) {
        floor = config(floor);
        if (mode !== 'trip' || route?.view !== 'plan' || !valid(floor, route, clears || {})) return false;
        const room = findRoom(floor, id);
        return !!room?.introduction && route.steps[room.introduction] && !firstLock(floor, id, route.steps, clears);
    }
    function apply(floor, route, mode, clears, action) {
        floor = config(floor);
        clears = clears || {};
        if (!['patient', 'trip'].includes(mode) || !valid(floor, route, clears) || typeof action !== 'string') return null;
        if (action === 'mode' && route.view === 'room' && route.room === floor.start) return {route: {...route, view: 'plan'}, mode: mode === 'trip' ? 'patient' : 'trip'};
        if (route.view === 'plan') {
            const room = action.startsWith('enter:') && findRoom(floor, action.slice(6));
            if (room && !(room.introduction && mode === 'trip') && !firstLock(floor, room.id, route.steps, clears)) {
                return {route: {...route, view: 'room', room: room.id}, mode};
            }
            if (floor.sections.some(s => s.gate && gateKey(s) === action) && !firstLock(floor, action, route.steps, clears)) {
                return {route: {...route, view: action}, mode};
            }
        } else {
            if (action === 'plan') return {route: {...route, view: 'plan'}, mode};
            if (action === nextAction(floor, route, mode, clears)) {
                return {route: {...route, steps: {...route.steps, [action]: true}}, mode};
            }
        }
        return null;
    }
    function goal(floor, {steps}, mode, clears) {
        const next = floor.objectives.find(rule => rule.won ? !clears[rule.won] : !steps[rule.step]);
        if (!next) return {text: floor.end};
        const task = floor.actions[next.step];
        const targetMode = next.won ? 'trip' : task.mode || 'patient';
        const change = targetMode !== 'either' && mode !== targetMode;
        const prefix = change ? 'У ' + floor.start + ' увімкніть режим «' + (mode === 'trip' ? 'Пацієнт' : 'Трип') + '». ' : '';
        return {at: change ? floor.start : next.won || task.at, text: prefix + next.text, change};
    }

    function el(tag, className, ...children) {
        const item = document.createElement(tag);
        item.className = className;
        item.append(...children);
        return item;
    }
    function icon(name) {
        const paths = {
            badge: 'M9 2h6v7h7v6h-7v7H9v-7H2V9h7z',
            trophy: 'M7 3h10v6a5 5 0 1 1-10 0zM7 5H2v2a6 6 0 0 0 6 6m9-8h5v2a6 6 0 0 1-6 6m-4 1v5m-5 2h10',
            lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3',
            check: 'M4 12l5 5L20 6',
            stairs: 'M2 20h6v-5h5v-5h5V5h4M3 11l7-7M3 4h7v7',
            signal: 'M0 12l3 1 2-2 2 1h5l2-5 2 11 2-8 3 2 4-1 2 2 4-2 2 1h3l2-8 3 17 2-13 3 6 3-2 3 1 3-2 3 1h5',
            arrow: 'M3 12h18m-7-7 7 7-7 7',
            map: 'M2 5l7-2 6 2 7-2v16l-7 2-6-2-7 2zM9 3v16M15 5v16',
            target: 'M12 1v5m0 12v5M1 12h5m12 0h5M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M12 10v4'
        };
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', name === 'signal' ? '0 0 64 24' : '0 0 24 24');
        svg.setAttribute('class', 'lr-icon lr-' + name);
        svg.setAttribute('aria-hidden', 'true');
        const path = document.createElementNS(svg.namespaceURI, 'path');
        path.setAttribute('d', paths[name]);
        svg.append(path);
        return svg;
    }
    function key(view, type, value, ...content) {
        const button = el('button', 'lr-key', ...content);
        button.type = 'button';
        button.setAttribute('data-lower-' + type, value);
        button.disabled = !!view.handlers.resume && type !== 'resume' && type !== 'trophies';
        button.addEventListener('click', () => view.handlers[type](value));
        return button;
    }
    function header(view) {
        const {floor, mode, route, handlers} = view;
        const title = route.view === 'plan' ? 'План евакуації' : 'Відділення';
        const bar = el('header', 'lr-header',
            el('div', 'lr-floor', icon('badge'), floor.id.padStart(2, '0')),
            el('div', 'lr-heading', el('small', '', title + '  /  ' + floor.id + '-й поверх'), el('h2', '', floor.name)));
        const status = el('div', 'lr-mode', el('b', '', mode === 'trip' ? 'Трип' : 'Пацієнт'),
            el('small', '', 'Перемикач у ' + floor.start));
        if (!handlers.resume && view.story?.notes.length) {
            const log = el('button', 'lr-key', 'Справа · ' + view.story.notes.length);
            log.type = 'button';
            log.dataset.lowerNotes = '';
            log.onclick = () => PalataDiagnosticStory.showNotes(view.story.notes);
            bar.append(log);
        }
        if (handlers.resume) bar.append(key(view, 'resume', '', 'До рейду'));
        bar.append(key(view, 'trophies', '', icon('trophy'), 'Трофеї'), status);
        return bar;
    }
    function lockReason(view, at) {
        const {floor, route, clears, mode} = view;
        const gate = firstLock(floor, at, route.steps, clears);
        if (gate) return gate.name + ' зачинено. ' + missing(gate, route.steps, clears).map(r => r.hint).join(' ');
        const room = findRoom(floor, at);
        if (room?.introduction && mode === 'trip' && !route.steps[room.introduction]) {
            return 'Досьє відкриється після розмови в ' + at + '. ' + view.next.text;
        }
        return '';
    }
    function target(view, at, label) {
        const {floor, route, mode, clears, next} = view;
        const reason = lockReason(view, at);
        const dossier = canFight(floor, route, mode, clears, at);
        const action = at.startsWith('gate:') ? at : 'enter:' + at;
        const button = reason ? el('button', 'lr-key') : key(view, dossier ? 'dossier' : 'action', dossier ? at : action);
        if (reason) {
            button.type = 'button';
            button.disabled = !!view.handlers.resume;
            button.dataset.lowerLocked = at;
            button.addEventListener('click', () => {
                view.message.replaceChildren(icon('lock'), el('span', '', reason));
                view.message.dataset.locked = 'true';
                const reset = el('button', 'lr-key', 'До цілі');
                reset.type = 'button';
                reset.onclick = () => {
                    view.message.replaceChildren(icon('target'), el('span', '', next.text));
                    delete view.message.dataset.locked;
                    button.focus();
                };
                view.message.append(reset);
            });
        }
        button.setAttribute('aria-label', (dossier ? 'Досьє · ' : '') + label + (reason ? ' · ' + reason : ''));
        if (at === next.at) button.dataset.goal = 'true';
        return button;
    }
    function roomDoor(view, room) {
        const {route, mode, clears, bosses} = view;
        const here = room.id === route.room;
        const boss = room.introduction && bosses.find(b => b.room === room.id);
        const door = target(view, room.id, room.id + ' · ' + room.name);
        door.classList.add('lr-room');
        door.dataset.lowerRoom = room.id;
        if (here) door.setAttribute('aria-current', 'location');
        if (door.dataset.lowerDossier && boss) door.setAttribute('aria-label', 'Досьє · ' + room.id + ' · ' + boss.name);
        const number = el('b', 'lr-number', room.id);
        if (door.dataset.lowerLocked) number.prepend(icon('lock'));
        else if (clears[room.id]) number.prepend(icon('check'));
        else if (room.up || room.down) number.prepend(icon('stairs'));
        else if (boss && mode === 'trip') number.prepend(icon('signal'));
        if (room.down) number.classList.add('lr-down');
        const name = boss && mode === 'trip' && door.dataset.lowerDossier ? boss.name : room.name;
        door.append(number, el('span', 'lr-room-name', name), el('span', 'lr-leaf'));
        if (here) door.append(el('span', 'lr-here', 'Ви тут'));
        return door;
    }
    function plan(view) {
        const {floor, route, clears, next} = view;
        view.message = el('div', 'lr-message', icon('target'), el('span', '', next.text));
        view.message.setAttribute('role', 'status');
        const map = el('div', 'lr-plan');
        const sheet = el('div', 'lr-sheet');
        floor.sections.forEach((section, index) => {
            const caption = el('h3', 'lr-caption', el('b', '', section.id), section.name);
            const wing = el('div', 'lr-wing', caption);
            const list = floor.rooms.filter(room => room.section === section.id);
            const split = Math.ceil(list.length / 2);
            for (const row of [list.slice(0, split), list.slice(split)]) {
                wing.append(el('div', 'lr-row', ...row.map(room => roomDoor(view, room))));
            }
            const passage = el('div', 'lr-passage');
            if (section.gate) {
                const gate = target(view, gateKey(section), section.gate.name);
                const open = !missing(section.gate, route.steps, clears).length;
                gate.classList.add('lr-gate');
                gate.dataset.open = String(open);
                gate.append(icon(open ? 'check' : 'lock'), floor.sections[index - 1].id + '/' + section.id);
                passage.append(gate);
            }
            wing.append(passage);
            sheet.append(wing);
        });
        const legend = el('div', 'lr-legend', el('span', '', icon('lock'), 'Зачинено'),
            el('span', '', icon('check'), 'Стабілізовано'), el('span', '', icon('target'), 'Ціль'));
        map.append(sheet, legend, view.message);
        return map;
    }
    // Evidence is drawn as readable notation over temporary room paintings.
    function evidence(prop, view) {
        const item = el('div', 'lr-prop lr-evidence-' + prop);
        if (prop === 'envelope' || prop === 'signed') {
            item.append(el('small', '', 'ПОСТ 802'), el('b', '', '406 → 805'), el('span', '', prop === 'signed' ? 'Підписано · A/B' : 'Підпис _______'));
        } else if (prop === 'frame' || prop === 'aligned') {
            item.append(el('i', ''), el('i', ''), el('span', '', icon('target')));
            item.setAttribute('role', 'img');
            item.setAttribute('aria-label', prop === 'aligned' ? 'Рамку суміщено з тінню.' : 'Ліва ручка відкидає тінь. Під правою порожньо.');
        } else if (prop === 'contacts') {
            const gate = view.floor.sections.find(section => gateKey(section) === view.route.view).gate;
            for (const {won, step} of gate.requires) {
                const done = won ? view.clears[won] : view.route.steps[step];
                item.append(el('span', '', icon(done ? 'check' : 'lock'), won || view.floor.actions[step].at));
            }
        } else if (['compare', 'films', 'marked'].includes(prop)) {
            for (const label of ['I', 'II']) {
                const film = el('div', 'lr-film', el('span', '', label === 'II' ? 'II · 404' : 'I · 406'));
                item.append(film);
            }
            item.setAttribute('aria-label', 'На другому знімку праворуч ще один силует.');
            item.setAttribute('role', 'img');
        } else if (['control', 'tape', 'voice'].includes(prop)) {
            item.append(el('div', '', 'Апарат', icon('signal'), 'Стоп'));
            if (prop !== 'control') item.append(el('div', '', 'Стрічка', icon('signal'), '+3 с', icon('signal')));
            if (prop === 'voice') item.append(el('b', '', '831 · ••  |  •  →  404'));
        } else if (['complete', 'call'].includes(prop)) {
            if (prop === 'complete') item.append(el('small', '', 'ЗАБЕЗПЕЧЕННЯ · 7-Й ПОВЕРХ'), el('b', '', '№ 404'), 'Комплект / 1 шт. · Надіслано');
            else item.append(el('small', '', 'НІЧНА ЗМІНА'), el('b', '', '831'), 'Копія журналу');
        }
        return item;
    }
    // The conversation is transient. Hand-offs still go through the route
    // reducer and the save adapter, just like every other object in the room.
    function converse(trigger, doctor, view, action, story) {
        const room = trigger.closest('.lr-route');
        const host = room.parentElement;
        const negative = doctor.room === '805';
        const continued = trigger.hasAttribute('data-followup');
        trigger.removeAttribute('data-followup');
        const portrait = el('div', negative ? 'kl-view' : 'consult-portrait');
        const line = el('p', negative ? 'kl-line' : '');
        line.setAttribute('aria-live','polite');
        const answers = el('div', negative ? 'kl-answers consult-answers' : 'consult-answers');
        const leave = el('button', negative ? 'kl-close consult-leave' : 'lr-key consult-leave',
            negative ? '×' : 'Завершити розмову');
        let panel;
        if (negative) {
            // Use the same stage and typography as the nurse. A native dialog
            // escapes the scaled plan while retaining the room's DOM lifetime.
            panel = el('dialog', 'kl-stage', portrait, el('div', 'kl-scene',
                el('section', 'kl-talk', el('h2', 'kl-name', doctor.doctor), line, answers)), leave);
            panel.id = 'negative-dialogue';
            line.id = 'negative-line';
            leave.setAttribute('aria-label', 'Завершити розмову');
            panel.oncancel = event => { event.preventDefault(); leave.click(); };
        } else {
            panel = el('section', 'lr-consult', portrait, el('article','',
                el('small','', doctor.room + '  /  ' + doctor.profession), el('h2','',doctor.doctor), line, answers, leave));
        }
        panel.setAttribute('role','dialog');
        panel.setAttribute('aria-label',doctor.doctor);
        panel.setAttribute('aria-modal','true');
        room.inert = true;
        host.append(panel);
        if (negative) panel.showModal();
        leave.onclick = () => {
            if (negative) panel.close();
            panel.remove();
            room.inert = false;
            trigger.focus({preventScroll:true});
        };
        panel.onkeydown = event => {
            if (event.key === 'Escape') {event.preventDefault(); event.stopPropagation(); leave.click();}
        };
        function say(frame, text, ...choices) {
            if (negative) {
                // Only the actor changes. The cabinet and viewing light stay fixed.
                panel.dataset.pose = frame;
                portrait.replaceChildren(el('div', 'xr-pose'));
            } else portrait.style.backgroundPosition = (frame % 3 * 50) + '% ' + (frame < 3 ? 0 : 100) + '%';
            line.textContent = text;
            answers.replaceChildren();
            for (const [label, next] of choices) {
                const answer = el('button', negative ? 'kl-answer' : 'lr-key', label);
                if (next === commit) answer.dataset.lowerAction = action;
                answer.onclick = next;
                answers.append(answer);
            }
            if (negative) {
                if (answers.firstChild) answers.firstChild.setAttribute('aria-describedby', line.id);
                line.parentElement.scrollTop = 0;
            }
            (answers.firstChild || leave).focus({preventScroll:true});
        }
        function commit() {
            if (!action || !panel.isConnected) return;
            if (negative) leave.click(); // A failed save must leave the retry button reachable.
            view.handlers.action(action);
            // Only follow a successful commit. A failed write leaves the
            // existing retry surface in charge, never a second award.
            if (!room.isConnected) {
                const next = host.querySelector('[data-consult]');
                if (negative) next?.setAttribute('data-followup', '');
                next?.click();
            }
        }
        const marko = view.story?.known;
        function begin() {
            if (action === 'deliver') {
                say('request', 'Двері прикрийте. Засвітите плівку. Конверт із дев’ятого? Давайте за край.',
                    ['Передати конверт 406 → 805', commit],
                    [marko ? 'Ви обстежували Марка?' : 'На конверті немає імені.', () =>
                        say('recognition', 'Я отримую тільки номери. Ім’я спитайте на посту. Хоча… Цей згин я вже бачив.',
                            ['Передати конверт 406 → 805', commit])]);
            } else if (action === 'negative') {
                say(continued ? 'open' : 'examine', '406… А друга плівка під клапаном. Тут ваш номер, 404. «Повторний запис». Ви вже були в нас. Навіщо вас направили знову?',
                    ['Я не пам’ятаю. Дайте звірити плівки.', commit],
                    ['Коли був перший огляд?', () => say('examine', 'Емульсія зійшла саме там, де дата. Візьміть за кутики. Бачите, що за вашим плечем?',
                        ['Взяти обидві плівки для звірки', commit])]);
            } else if (action === 'sleepless') {
                say(3, 'Тихіше. На лінії 831 вже мало бути тихо. Дайте обидва записи. Я виставлю початок.',
                    ['Передати журнал і стрічку з 810', () =>
                        say(4, 'Ось тут я вимкнула апарат. А біля ліжка перо ще рухалось. Скільки минуло до другого сигналу?',
                            ['Три секунди. Ось тут.', commit],
                            [marko ? 'Два удари, пауза, один. Так стукав Марко.' : 'Хто стукає за стіною?', () =>
                                say(5, 'Я теж почула. Подивіться на стрічку. Одна клітинка — секунда. Рахуйте від зупинки.',
                                    ['Три секунди. Ось тут.', commit])])]);
            } else if (view.clears[doctor.room]) {
                say(negative ? 'light' : 5, story.text);
            } else if (negative && !view.route.steps.negative) {
                say('request', story.text);
            } else if (negative) {
                say(continued ? 'handover' : 'light', (continued ? 'Тримайте обидві. ' : '') + 'Звірте їх на світловому столі в 807. Лампу можна переставити. Тінь усе одно видасть справжню проєкцію.',
                    ['А якщо обидві справжні?', () => say('recognition', 'Тоді порахуйте, скільки людей вийшло з кабінету.')]);
            } else if (view.route.steps.sleepless) {
                say(5, 'Три секунди… Я весь час дивилась на годинник. Не знаю, хто ще слухав.',
                    ['Чий номер на краю стрічки?', () => say(4, 'Наступне спостереження — 404. Дивно. Я ще не відкривала журнал на завтра.')]);
            } else {
                say(3, 'Чуєте? Принесіть обидва записи з 810. Треба знати, коли зупинився апарат.',
                    ['Де шукати другий запис?', () => say(4, 'Під журналом лежить стрічка від ліжка. Сумістіть перші риски.')]);
            }
        }
        begin();
    }

    function scene(view) {
        const {floor, route, mode, clears, handlers, next} = view;
        const place = route.view === 'room' ? findRoom(floor, route.room) : floor.sections.find(s => gateKey(s) === route.view).gate;
        const action = nextAction(floor, route, mode, clears);
        const story = (mode === 'trip' && place.trip ? place.trip : place.story)(route.steps, clears, mode, view.story);
        const image = el('img', 'lr-art');
        image.src = place.art[mode];
        image.alt = '';
        const stage = el('figure', 'lr-stage', image);
        stage.dataset.place = place.id;
        const doctor = mode === 'patient' ? view.bosses.find(b => b.room === place.id) : null;
        if (doctor?.art.patient) {
            stage.dataset.office = doctor.room;
            const actor = el('img', 'lr-person');
            actor.src = doctor.art.patient;
            actor.alt = doctor.profession;
            stage.append(actor);
        }
        if (!place.art.final) stage.append(el('figcaption', '', 'Ескіз приміщення'));

        // The optional clues are painted into their rooms. Reuse the task's
        // action for the corresponding object, without a second tab stop.
        const prop = doctor ? null : story.prop ? evidence(story.prop, view) :
            action ? el('div', 'lr-object') : null;
        if (prop) stage.append(prop);
        const paper = el('section', 'lr-page',
            el('div', 'lr-place', (place.section ? place.id + ' · ' : '') + place.name),
            el('h3', '', story.title), el('p', '', story.text));
        const hint = el('div', 'lr-hint', icon('target'), next.text);
        hint.setAttribute('role', 'status');
        const spec = floor.actions[action];
        if (doctor) {
            const talk = el('button', 'lr-key lr-task', 'Поговорити', icon('arrow'));
            talk.dataset.consult = doctor.room;
            talk.disabled = !!handlers.resume;
            talk.onclick = () => converse(talk, doctor, view, action, story);
            stage.querySelector('.lr-person').onclick = () => talk.click();
            stage.append(talk);
            const radiology = doctor.room === '805';
            if (radiology) {
                // Warm the two pose sheets and the office only on a visit to 805.
                for (const file of ['office', 'consult', 'return']) {
                    const image = new Image();
                    image.src = 'assets/lower/floor08/negative/' + file + '.webp';
                }
            }
            paper.querySelector('p').textContent = radiology ?
                (route.steps.deliver ? 'Воронцов підносить плівку до світла й затуляє долонею дату.' : 'На негатоскопі спалахує білий прямокутник. Лікар простягає руку по конверт.') :
                (route.steps.sleepless ? 'Лікарка згортає стрічку. Шурхіт за стіною не стихає.' : 'Лариса Мельник прислухається до стіни. Стрілка реєстратора здригається.');
        } else if (spec?.choices) {
            const options = el('div', 'lr-options');
            const buttons = spec.choices.map((label, index) => {
                if (spec.correct === index) return key(view, 'action', action, label);
                const button = el('button', 'lr-key', label);
                button.type = 'button';
                button.dataset.lowerMiss = action;
                button.disabled = !!handlers.resume;
                button.onclick = () => hint.replaceChildren(icon('target'), spec.retry);
                return button;
            });
            options.append(...buttons);
            stage.append(options);
            if (prop && !handlers.resume) {
                prop.dataset.lowerEvidence = action;
                prop.onclick = event => {
                    const rect = prop.getBoundingClientRect();
                    const second = spec.vertical ? event.clientY > rect.top + rect.height/2 : event.clientX > rect.left + rect.width/2;
                    buttons[Number(second)].click();
                };
            }
        } else if (action) {
            const task = key(view, 'action', action, floor.actions[action].label, icon('arrow'));
            task.classList.add('lr-task');
            stage.append(task);
            // The prop and the large caption activate the same task. Only
            // the caption participates in keyboard navigation.
            if (prop && !task.disabled) {
                prop.dataset.lowerEvidence = action;
                prop.addEventListener('click', () => task.click());
            }
        } else if (place.up) {
            const change = key(view, 'action', 'mode', el('i', ''), mode === 'trip' ? 'Увімкнути режим «Пацієнт»' : 'Увімкнути Трип');
            stage.append(change);
            const up = key(view, 'up', '', icon('stairs'), 'До вибору поверху');
            up.classList.add('lr-task');
            stage.append(up);
            if (handlers.report) paper.append(key(view, 'report', '', 'Останній звіт'));
        }
        paper.append(hint, key(view, 'action', 'plan', icon('map'), 'План поверху'));
        return el('div', 'lr-scene', stage, paper);
    }
    function render(host, state, handlers) {
        const view = {bosses: [], clears: {}, ...state, floor: config(state.floor), handlers};
        const {floor, route, mode, clears} = view;
        view.next = handlers.resume ? {text: 'Рейд триває. Натисніть «До рейду», щоб повернутися в бій.'} :
            goal(floor, route, mode, clears);
        const root = el('section', 'lr-route', header(view), route.view === 'plan' ? plan(view) : scene(view));
        root.lang = 'uk';
        root.dataset.mode = mode;
        root.dataset.view = route.view;
        host.replaceChildren(root);
    }
    const api = Object.freeze({plans, floors, initial, valid, apply, canFight, render});
    globalThis.PalataLowerRoute = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})();
