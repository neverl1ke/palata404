/* First-person conversation at the post. Only the quest adapter owns progress. */
(function (root) {
    'use strict';

    const art = {
        reading: 'assets/quest-living/klara/reading.webp',
        offer: 'assets/quest-living/klara/offer.webp',
        quiet: 'assets/quest-living/klara/quiet.webp',
        tea: 'assets/quest-living/klara/tea.webp',
        desk: 'assets/quest-living/klara/desk.webp',
        packet: 'assets/quest-living/klara/packet.webp',
        unfolded: 'assets/quest-living/klara/stock.webp',
        emblem: 'assets/quest-living/klara/varta.svg',
        seal: 'assets/quest-living/klara/varta-seal.svg',
        signature: 'assets/quest-living/klara/initials.svg'
    };
    function preload() {
        for (const src of Object.values(art)) {
            const img = new Image();
            img.src = src;
            img.decode().catch(() => {});
        }
    }

    const scenes = {
        intro: ['quiet', 'Привіт. Я Клара. Сідай ближче до лампи. Як ти сьогодні?', [
            ['У голові порожньо. Що зі мною?', 'call'],
            ['Ми вже знайомі?', 'again'],
            ['А ти як? Важка зміна?', 'jobs']
        ]],
        again: ['quiet', 'Так. Учора ми довго сиділи тут, поки не згасла лампа.', [
            ['Навіть цього не пам’ятаю.', 'call'],
            ['А як твоя зміна?', 'jobs']
        ]],
        call: ['quiet', 'Не поспішай. Щось із того, що було до лікарні, пригадується?', [
            ['Нічого. А що там у моїй картці?', 'file']
        ]],
        file: ['reading', 'Лікар написав «амнезія». Стривай… Тут під обкладинкою витяг із наказу.', [
            ['Можеш показати мені цей папірець?', 'offer'],
            ['Давай іншим разом. А як ти?', 'jobs']
        ]],
        met: ['quiet', 'Сідай. Твою картку я далеко не ховала.', [
            ['Можна глянути, що там записано?', 'file'],
            ['Я щодо доручень.', 'jobs']
        ]],
        offer: ['offer', 'Ось, тримай. Обережно, на згині вже рветься.', [
            ['Взяти аркуш', 'folded']
        ]],
        return: ['quiet', 'Так. Бачиш ці дві риски під підписом? Ти так само розписуєшся за ліки.', [
            ['«{name}»… Це мій позивний. Я воюю майже все життя.', 'where'],
            ['Дай іще раз глянути.', 'offer']
        ]],
        where: ['quiet', 'А хто так тебе кликав?', [
            ['Свої. Чую голоси, а облич не пам’ятаю…', 'stay']
        ]],
        stay: ['quiet', 'Посидь зі мною. Я поки розберу ці картки.', [
            ['А як твоя зміна?', 'jobs'],
            ['Дякую. Я зайду пізніше.', 'leave']
        ]],
        seen: ['quiet', 'Заходь. Що в тебе?', [
            ['Я щодо доручень.', 'jobs'],
            ['Можна ще раз побачити той витяг?', 'offer']
        ]]
    };
    // A patient can decline before seeing the work slip, even on a later visit.
    const firstRequest = {
        stay: 'Не квапся. Можемо просто посидіти. А якщо маєш сили, допоможеш мені? Я сама на посту.',
        met: 'Твоя картка тут. Я зараз сама на посту. Якщо маєш сили, допоможеш мені?',
        seen: 'Я сьогодні сама на посту. Якщо маєш сили, допоможеш мені?'
    };
    const agree = 'Так, допоможу. Що потрібно?';
    const defer = 'Вибач, мені треба відпочити.';
    // Klara gives each request in person. The journal keeps the details.
    const orders = {
        k1: {
            accept: 'Добре, принесу бирку.', title: 'Комплект для поста',
            lead: 'У процедурній стоять металеві контейнери. В одному з них перев’язувальний комплект для 406-ї.',
            ask: 'Що принести на пост?',
            offer: 'Лише бирку. Я звірю партію на посту. Учора замість Б-17 мало не видали Б-71.',
            task: 'У процедурній знайди перев’язувальний комплект Б-17. Зніми бирку, пломбу залиш цілою.',
            active: 'Контейнер не відкривай. Якщо пломба пошкоджена, шукай інший.',
            ready: 'Дай гляну на бирку. Сімнадцять чи сімдесят один?',
            complete: 'Б-17. Саме та партія. Дякую, тепер у 406-й зроблять перев’язку.',
            receive: 'Передати бирку', proof: 'Бирка з контейнера', place: 'Процедурна',
            record: 'Комплект перевірили. Пост отримав бирку.'
        },
        k2: {
            accept: 'Я перестелю ліжко.', title: 'Чиста постіль для 406-ї',
            lead: 'Ще одне прохання. У 406-й після перев’язки треба перестелити ліжко. Допоможеш?',
            ask: 'Що потрібно принести?',
            offer: 'На полиці все впереміш. Звір розміри на пакунках, щоб не ходити двічі.',
            task: 'Візьми в білизняній простирадло й наволочку. Застели ліжко в 406-й і принеси мені квитанцію.',
            active: 'У 406-й з вікна тягне. Якщо самотужки не впораєшся, поклич мене.',
            ready: 'Як там із постіллю? Дай квитанцію, я відмічу заміну.',
            complete: 'Дякую. У 406-й нарешті можна відпочити.',
            receive: 'Передати квитанцію', proof: 'Квитанція з 406-ї', place: 'Білизняна',
            record: 'Постіль у 406-й змінили. Квитанцію підшито.'
        },
        k3: {
            accept: 'Я звірю записи.', title: 'Справа № 46',
            lead: 'Пам’ятаєш той комплект? У журналі біля нього стоїть моє ім’я. А я сьогодні нікого не перев’язувала.',
            ask: 'Як це перевірити?',
            offer: 'Боюся, запис про перев’язку потрапить до чужої картки. Допоможеш мені розібратися?',
            task: 'У процедурній звір направлення, лист процедури й копію в журналі. Принеси аркуш звірки.',
            active: 'Запиши тільки те, що вдалося прочитати. За решту спитаю на перезмінці.',
            ready: 'Скажи, ти теж бачиш там моє ім’я?',
            complete: 'Підпису справді не розібрати… Дякую.',
            receive: 'Передати аркуш', proof: 'Аркуш звірки', place: 'Процедурна',
            record: 'Запис повернули до картки 406-ї. Хто підписав лист, невідомо.'
        }
    };

    function order(id, revision) {
        if (!Object.hasOwn(orders, id)) return null;
        const item = orders[id];
        // Older work sheets may only cover delivery or compare two entries.
        if (id === 'k2' && revision < 3) return {...item,
            task: 'Забери чистий комплект у білизняній і віднеси до 406-ї. Принеси квитанцію.',
            active: 'На комплект у 406-й уже чекають.', complete: 'Дякую. Квитанція в мене, білизна в палаті.',
            record: 'Чисту білизну доставили до 406-ї.'};
        if (id === 'k3' && revision < 3) return {...item,
            title: 'Записи з процедурної', task: 'Звір два записи у процедурній і поверни мені аркуш звірки.',
            ready: 'Покажеш розбіжності?', complete: 'Розбіжності позначу. Дякую, що перевірив.',
            record: 'Записи з процедурної звірено.'};
        return item;
    }

    const topics = {
        'talk:k1': 'Нагадай, який комплект шукаємо.',
        'talk:k2': 'Про постіль у 406-й…',
        'talk:k3': 'Ще раз про записи з процедурної…',
        'claim:k1': 'Ось бирка з процедурної.',
        'claim:k2': 'Ось квитанція з 406-ї.',
        'claim:k3': 'Ось результати звірки.',
        'job:linenReserve': 'У білизняній бракує речей. Чим їх замінити?',
        'job:callService407': 'Щодо виклику з 407-ї…',
        'job:callService408': 'Щодо виклику з 408-ї…'
    };

    function request(actions, priority, story) {
        const rank = a => a.id.startsWith('job:') ? 0 : a.id.startsWith('claim:') ? 1 : a.id.endsWith(':' + priority) ? 2 : 3;
        const options = actions.slice().sort((a,b) => rank(a) - rank(b));
        const [verb, id] = (options[0]?.id || '').split(':');
        const entry = orders[id];
        if (verb === 'job') return {pose:'quiet', line:'Щось трапилося? Давай розберемося разом.', options};
        if (story.finished) return {pose:'tea', line:'Журнал я вже закрила. Сідай біля лампи, чай ще гарячий.', options};
        if (verb === 'accept') return {pose:'quiet', line:entry.lead, options};
        if (verb === 'claim') return {pose:'quiet', line:'Бачу, ти з паперами. Що там у нас?', options};
        return {pose:'quiet', line:'Добре, що ти зайшов. Як справи? Нагадати, про що ми домовлялися?', options};
    }

    function node(tag, css, label) {
        const el = document.createElement(tag);
        el.className = css;
        if (label) el.textContent = label;
        return el;
    }
    function control(css, label, handler) {
        const button = node('button', css, label);
        button.type = 'button';
        button.addEventListener('click', handler);
        return button;
    }
    // The game runs in a scaled, fixed-height frame. A phone keyboard can
    // shrink only the outer visual viewport while the frame stays 720px tall.
    function followKeyboard(form, signal) {
        if (document.documentElement.dataset.touchUi !== 'true') return;
        const frame = window.frameElement;
        const viewport = (frame ? window.parent : window).visualViewport;
        if (!viewport) return;
        const fit = () => {
            const box = frame?.getBoundingClientRect() || {top:0, height:innerHeight};
            const scale = box.height / innerHeight;
            if (!scale) return;
            const start = Math.max(0, (viewport.offsetTop - box.top) / scale);
            const end = Math.min(innerHeight, (viewport.offsetTop + viewport.height - box.top) / scale);
            form.classList.toggle('kl-typing', end - start < innerHeight * .83);
            form.style.setProperty('--kl-mid', (start + end) / 2 + 'px');
        };
        for (const event of ['resize', 'scroll']) viewport.addEventListener(event, fit, {signal});
        form.addEventListener('focusin', fit, {signal});
        fit();
    }

    function open({memory, remember, nickname = '', saveNickname, actions, story, startJobs, priority, onAction}) {
        if (document.getElementById('klara-dialogue')) return;
        const revisiting = memory === 'seen' && !!nickname;
        let recorded = revisiting;
        let keyboard;
        const dialog = node('dialog', 'kl-stage');
        dialog.id = 'klara-dialogue';
        if (!startJobs) dialog.classList.add('kl-arrival');
        dialog.lang = 'uk';
        dialog.setAttribute('aria-label', 'Розмова з Кларою');
        const view = node('div', 'kl-view');
        const scene = node('section', 'kl-scene');
        const warning = node('p', 'kl-warning');
        warning.setAttribute('role', 'status');
        const close = control('kl-close', '×', () => dialog.close());
        close.setAttribute('aria-label', 'Завершити розмову');
        close.dataset.klaraClose = '';
        dialog.append(view, scene, warning, close);
        dialog.addEventListener('keydown', event => {
            event.stopPropagation();
            if (event.isComposing || event.keyCode === 229) return;
            if (event.repeat && (event.key === 'Enter' ||
                (event.key === ' ' && event.target.tagName === 'BUTTON'))) event.preventDefault();
            if (event.key === 'Escape') {
                event.preventDefault();
                dialog.close();
            }
        });
        dialog.addEventListener('close', () => {
            keyboard?.abort();
            dialog.remove();
        }, {once:true});
        document.body.append(dialog);

        function checkpoint(progress) {
            if (memory === 'seen' || memory === progress) return;
            if (remember(progress)) {
                memory = progress;
                warning.textContent = '';
            } else warning.textContent = 'Не вдалося зберегти розмову.';
        }
        function shot(name) {
            if (view.dataset.shot === name) return;
            view.dataset.shot = name;
            const image = new Image();
            image.alt = '';
            image.src = art[name];
            image.decode().then(() => {
                if (!view.isConnected || view.dataset.shot !== name) return;
                // Keep the outgoing illustration behind the new one during the dissolve.
                if (view.childElementCount > 1) view.firstElementChild.remove();
                view.append(image);
            }).catch(() => {});
        }

        function inspect(folded) {
            shot('desk');
            const paper = node('article', 'kl-order');
            if (folded) {
                const fold = control('kl-fold', '', () => show('read'));
                fold.append(node('span', 'kl-lift', 'Розгорнути'));
                fold.dataset.klaraUnfold = '';
                paper.append(fold);
                scene.append(paper);
                return;
            }
            checkpoint('seen');
            const form = node('form', 'kl-issue');
            // Only static print lives in the template. Player text uses value/textContent.
            paper.innerHTML = `
                <header>
                    <div class="kl-masthead">
                        <div class="kl-index">ОСОБОВА СПРАВА<br><b>№ 404 / 17</b></div>
                        <div class="kl-arms" aria-hidden="true"></div>
                        <div class="kl-copy">Копія</div>
                    </div>
                    <div class="kl-unit">Штаб гарнізону «Варта»</div>
                    <h2>Витяг із наказу</h2>
                    <div class="kl-meta"><b>№ 47-ОС</b><span>по особовому складу</span><span>12.08.20<i></i></span></div>
                    <div class="kl-record"><label for="kl-nick">Позивний</label></div>
                </header>
                <div class="kl-clause">
                    <p>§ 4. <strong>Звільнити з військової служби</strong> та виключити зі списків частини.</p>
                    <div class="kl-cert">З наказом ознайомлено</div>
                    <div class="kl-seal" aria-hidden="true"></div>
                    <div class="kl-stub">Підшито до картки № 404</div>
                </div>`;
            const detail = control('kl-loupe', '', () => {
                const closer = paper.classList.toggle('kl-closer');
                detail.setAttribute('aria-pressed', String(closer));
                detail.setAttribute('aria-label', closer ? 'Увесь витяг' : 'Роздивитися підпис');
            });
            detail.dataset.klaraZoom = '';
            detail.setAttribute('aria-label', 'Роздивитися підпис');
            detail.setAttribute('aria-pressed', 'false');
            detail.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6.8"/><path d="m15 15 6 6M6.5 10h7M10 6.5v7"/></svg>';
            paper.append(detail);
            const row = paper.querySelector('.kl-record');
            const input = node('input', 'kl-nick');
            input.id = 'kl-nick';
            input.dataset.klaraCallsign = '';
            input.type = 'text';
            input.autocomplete = 'off';
            input.enterKeyHint = 'done';
            input.spellcheck = false;
            input.maxLength = 20;
            input.placeholder = 'Впиши свій нік';
            input.value = nickname;
            const edit = control('kl-edit', '', () => {
                if (input.readOnly) allowEdit();
                input.focus();
                input.select();
            });
            edit.setAttribute('aria-label', 'Змінити позивний');
            edit.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M3 17 16 4l4 4L7 21l-5 1zM17 3l2-2q1-1 2 0l2 2q1 1 0 2l-2 2z"/></svg>';
            const submit = node('button', 'kl-after', 'Зберегти позивний');
            submit.dataset.klaraSave = '';
            submit.type = 'submit';
            const reply = control('kl-after', revisiting ? 'Повернути Кларі' : 'Мене звільнили… Це мій підпис?',
                () => show(revisiting ? 'seen' : 'return'));
            reply.dataset.klaraReturn = '';
            const allowEdit = () => {
                input.readOnly = false;
                input.style.removeProperty('font-size');
                reply.hidden = true;
                submit.hidden = false;
                paper.classList.remove('kl-closer');
                detail.setAttribute('aria-pressed', 'false');
                detail.setAttribute('aria-label', 'Роздивитися підпис');
            };
            const ink = () => {
                input.readOnly = true;
                input.value = nickname;
                // Fit even a long callsign between the label and the pencil.
                const style = getComputedStyle(input);
                const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
                if (input.scrollWidth > input.clientWidth && input.clientWidth > padding) {
                    const scale = (input.clientWidth - padding) / (input.scrollWidth - padding);
                    input.style.setProperty('font-size', parseFloat(style.fontSize) * scale + 'px', 'important');
                }
                input.scrollLeft = 0;
                reply.hidden = false;
                submit.hidden = true;
            };
            input.addEventListener('click', () => { if (input.readOnly) allowEdit(); });
            input.addEventListener('focus', () => {
                if (!input.readOnly && paper.classList.contains('kl-closer')) allowEdit();
            });
            input.addEventListener('input', () => {
                warning.textContent = '';
                input.removeAttribute('aria-invalid');
            });
            form.addEventListener('submit', event => {
                event.preventDefault();
                if (input.readOnly) return;
                const result = saveNickname(input.value);
                if (result.error) {
                    warning.textContent = result.error;
                    input.setAttribute('aria-invalid', 'true');
                    input.focus();
                    return;
                }
                nickname = result.name;
                recorded = true;
                warning.textContent = '';
                ink();
                reply.focus({preventScroll:true});
            });
            row.append(input, edit);
            form.append(paper, submit, reply);
            scene.append(form);
            if (recorded) ink();
            else allowEdit();
            keyboard = new AbortController();
            followKeyboard(form, keyboard.signal);
        }

        function show(key, agreed = false) {
            keyboard?.abort();
            if (key === 'leave') return dialog.close();
            if (key === 'call' || key === 'jobs') checkpoint('met');
            dialog.dataset.beat = key;
            scene.replaceChildren();
            if (key === 'folded' || key === 'read') {
                inspect(key === 'folded');
            } else {
                const jobs = key === 'jobs';
                const offer = jobs ? request(actions(), priority, story) : null;
                const [pose, line, replies] = jobs ? [offer.pose, offer.line, []] : scenes[key];
                shot(pose);
                const text = node('section', 'kl-talk');
                const invitation = story.next === 'k1' && firstRequest[key];
                let greeting = invitation || line;
                if (key === 'seen' && recorded) {
                    greeting = '«' + nickname + '»… ' + (invitation || 'Я запам’ятала. Що в тебе?');
                }
                // The introductory shortcut reaches this point without the invitation.
                const askHere = jobs && story.next === 'k1' && !agreed;
                if (askHere) greeting += ' Допоможеш мені?';
                const speech = node('p', 'kl-line', greeting);
                speech.id = 'kl-line';
                speech.setAttribute('aria-live', 'polite');
                const options = node('div', 'kl-answers');
                text.append(node('h2', 'kl-name', 'Клара'), speech, options);
                scene.append(text);
                const choice = (label, next) => {
                    if (next === 'jobs' && story.finished) label = 'Як ти після зміни?';
                    if (next === 'jobs' && invitation) label = agree;
                    const button = control('kl-answer', label.replace('{name}', () => nickname), () => show(next, !!invitation));
                    button.dataset.klaraNext = next;
                    if (next === 'jobs') button.dataset.klaraJobs = '';
                    options.append(button);
                };
                for (const [label, next] of replies) choice(label, next);
                if (invitation && key !== 'stay') choice(defer, 'leave');
                if (jobs) {
                    for (const {id, label} of offer.options) {
                        const response = askHere && id === 'accept:k1' ? agree :
                            id.startsWith('accept:') ? orders[id.slice(7)].ask : topics[id] || label;
                        const topic = control('kl-answer', response, () => {
                            dialog.close();
                            onAction(id);
                        });
                        topic.dataset.action = id;
                        options.append(topic);
                    }
                    if (story.next === 'k1') choice(defer, 'leave');
                    else if (story.finished && !offer.options.length) choice('Дякую за чай, Кларо.', 'leave');
                    else choice('Повернуся пізніше.', memory || 'intro');
                }
                if (key === 'offer') {
                    const take = control('kl-take', '', () => show('folded'));
                    take.dataset.klaraTake = '';
                    take.setAttribute('aria-label', 'Взяти аркуш з руки Клари');
                    scene.append(take);
                }
            }
            const first = scene.querySelector('.kl-after:not([hidden])') || scene.querySelector('button');
            if (scene.querySelector('.kl-line')) first.setAttribute('aria-describedby', 'kl-line');
            if (key === 'read') {
                scene.querySelector('.kl-clause').id = 'kl-paper';
                first.setAttribute('aria-describedby', 'kl-paper');
            }
            if (dialog.open) first.focus({preventScroll:true});
        }
        show(startJobs ? 'jobs' : memory || 'intro');
        dialog.showModal();
    }
    function rewardLine(payout, received) {
        const line = node('div', 'quest-dialogue-payout');
        line.append(node('small', '', received ? 'Отримано' : 'За здачу'));
        line.append(node('span', 'kl-exp', payout.exp + ' EXP'));
        line.append(node('span', 'kl-silver', payout.silver + ' срібла'));
        if (payout.medical === 'hp_10') line.append(node('span', 'kl-kit', 'Мала аптечка'));
        return line;
    }
    root.PalataKlara = Object.freeze({preload, open, order, rewardLine, art:Object.freeze(art)});
})(window);
