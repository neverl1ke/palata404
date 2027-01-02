/* First-person conversation at the post. Only the quest adapter owns progress. */
(function (root) {
    'use strict';

    const art = {
        reading: 'assets/quest-living/klara/reading.webp',
        offer: 'assets/quest-living/klara/offer.webp',
        quiet: 'assets/quest-living/klara/quiet.webp',
        tea: 'assets/quest-scenes/rounds/tea-pair.webp',
        desk: 'assets/quest-living/klara/desk.webp',
        packet: 'assets/quest-living/klara/packet.webp',
        unfolded: 'assets/quest-living/klara/stock.webp',
        emblem: 'assets/quest-living/klara/varta.svg',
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
        seen: ['quiet', 'Слухаю тебе.', [
            ['Хочу поговорити про твоє прохання.', 'jobs'],
            ['Можна ще раз побачити той витяг?', 'offer']
        ]],
        company: ['tea', 'Машина ще в дорозі. Я пам’ятаю, про що ми говорили в палаті. Хочеш із ним познайомитися?', [
            ['Так. Коли він буде готовий.', 'name'],
            ['Я поки не готовий. Давай про інше.', 'jobs']
        ]],
        name: ['tea', 'Домовились. Я покличу тебе, якщо він захоче поговорити. А ти поки допивай, бо захолоне.', [
            ['Дякую. Я ще дещо хотів спитати.', 'jobs'],
            ['Я зайду пізніше, Кларо.', 'leave']
        ]],
        history: ['tea', 'Коли я тільки прийшла сюди, заварювали чай на дев’ятому. Дівчата стукали ложкою по батареї, і я бігла вниз зі своєю чашкою.', [
            ['А тепер чому п’єш тут?', 'blackout'],
            ['Можна ще дещо спитати?', 'jobs']
        ]],
        blackout: ['tea', 'Одного вечора згасло світло. Я спустилася з ліхтариком. На столі парували дві чашки. У коридорі ні душі.', [
            ['Ти їх знайшла?', 'knocks'],
            ['А можна спитати про інше?', 'jobs']
        ]],
        knocks: ['tea', 'Я гукнула їх. Тоді тричі стукнули по батареї. Згори. Звідси, з мого порожнього кабінету.', [
            ['Ти пам’ятаєш, як мене сюди привезли?', 'lamp'],
            ['А що ти ще пам’ятаєш?', 'jobs']
        ]],
        lamp: ['tea', 'Коли тебе привезли, ти вчепився в мій рукав. Просив не гасити лампу. Бачиш, я й удень її не вимикаю.', [
            ['Я ще щось казав?', 'listen'],
            ['Я хочу спитати про дещо інше.', 'jobs']
        ]],
        listen: ['tea', 'Раз у раз повторював «Я їх чую». Я сіла тут, поруч із тобою. До ранку ми слухали вдвох.', [
            ['А ти почула щось?', 'sounds'],
            ['Дякую. Можна ще спитати?', 'jobs']
        ]],
        sounds: ['tea', 'Ложечку в порожній чашці. Мабуть, від вітру бряжчала. Давай я тобі ще наллю.', [
            ['Налий. Я ще трохи посиджу.', 'jobs'],
            ['Дякую за чай, Кларо. До завтра.', 'leave']
        ]]
    };
    const greetings = [
        ['Привіт. Як ти сьогодні? Голова не паморочиться?', 'Усе добре. Я щодо твого прохання.'],
        ['Рада тебе бачити. Як справи? Може, присядеш?', 'Дякую, присяду. Є що розповісти.'],
        ['Заходь, у мене є хвилинка. Вдалося трохи відпочити?', 'Трохи. Давай про твоє прохання.'],
        ['Привіт. Сідай ближче до світла. Як ти почуваєшся?', 'Сьогодні вже краще. Можемо поговорити?']
    ];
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
            lead: 'Лікар просить підготувати бинти й серветки до приїзду в 406-ту. У процедурній на полицях під вікном стоять металеві контейнери.',
            ask: 'Що принести на пост?', follow: 'А як там у 406-й?',
            offer: 'Лише бирку. Б-17 — номер партії. Я звірю партію на посту, а контейнер забере чергова.',
            task: 'На полицях знайди перев’язувальний комплект Б-17. Зніми бирку, пломбу залиш цілою.',
            active: 'На застібці дріт із металевою пломбою. Якщо дріт обірваний або пломбу зірвано, шукай інший контейнер.',
            ready: 'Пломба ціла? Тоді давай бирку, звірю номер із заявкою.',
            complete: 'Б-17. Збігається. Дякую, зараз передам комплект черговій бригаді.',
            receive: 'Передати бирку', proof: 'Бирку з перевіреного контейнера знято.', place: 'Процедурна',
            record: 'Клара звірила партію й видала комплект для 406-ї.'
        },
        k2: {
            accept: 'Я допоможу.', title: 'Чиста постіль для 406-ї',
            lead: 'У 406-й давно порожньо. До нас переводять пацієнта з нижнього відділення. Допоможеш мені застелити для нього ліжко?',
            ask: 'А з чого мені почати?', follow: 'Кларо, щось не так?',
            offer: 'Спершу зміни наволочку. Я сама зайду в 406-ту, щойно звільнюся. Простирадло натягнемо разом.',
            task: 'У шафі в білизняній знайди чисті наволочку й простирадло. Літера «М» на обох речах позначає комплект для 406-ї.',
            active: 'Як застелимо ліжко, забери брудну постіль зі стільця й віднеси в кошик у білизняній. Тоді зайди на пост.',
            ready: 'Дякую. Залишив у кошику для прання? Я подзвоню, щоб забрали.',
            complete: 'От і добре. Тепер у 406-й усе готове до його приїзду.',
            receive: 'Так, усе в кошику.', proof: 'Брудна постіль у кошику в білизняній.', place: 'Білизняна',
            record: 'Ми з Кларою застелили ліжко. Брудну постіль я відніс у кошик.'
        },
        k3: {
            accept: 'Перевірю.', title: 'Справа № 46',
            lead: 'Пам’ятаєш ті бинти? У журналі пишуть, що я зробила перев’язку в 407-й. Там порожньо. Я лише видала комплект для 406-ї.',
            ask: 'А що написано в інших паперах?',
            offer: 'Направлення — це план. А в листі перев’язки ставлять час і підпис уже після процедури. Звір його з журналом.',
            task: 'Справа № 46 на столі в процедурній. Звір палату, час і підпис. Поклади аркуш звірки в лоток потрібної палати.',
            active: 'Мені треба знати, коли це записали. Якщо підпису не розібрати, так і скажи.',
            ready: 'Яка палата в листі? Хто підписав?',
            complete: 'О дев’ятій двадцять п’ять? Я тоді ще тільки замовляла постіль. У 406-й нікого не було. Залиш мені обидва аркуші.',
            receive: 'Показати звірку', proof: 'У листі 406-та, 09:25. У журналі 407-ма. Підпис не розібрати.', place: 'Процедурна',
            record: 'У листі вказано порожню 406-ту, у журналі — 407-му. Хто підписав лист, невідомо.'
        }
    };

    function order(id, revision, returnRequired) {
        if (!Object.hasOwn(orders, id)) return null;
        const item = orders[id];
        // Older work sheets may only cover delivery or compare two entries.
        if (id === 'k2' && revision < 3) return {...item,
            task: 'Забери чистий комплект у білизняній і віднеси до 406-ї.',
            ready: 'Як там із доставкою в 406-ту?', proof: 'Чистий комплект доставлено.', receive: 'Підтвердити доставку',
            active: 'На комплект у 406-й уже чекають.', complete: 'Дякую. Білизна в палаті.',
            record: 'Чисту білизну доставили до 406-ї.'};
        if (id === 'k2' && revision && !returnRequired) return {...item,
            task: 'Візьми чисту наволочку й простирадло в білизняній. Застели ліжко в 406-й.',
            active: 'Я підійду в 406-ту, щоб допомогти з простирадлом.',
            ready: 'Можна передати черговій, що ліжко готове?', receive: 'Так, усе готово.',
            proof: 'У 406-й чиста постіль.', complete: 'Дякую. У 406-й тепер можна відпочити.',
            record: 'Ліжко у 406-й застелено.'};
        if (id === 'k3' && revision < 3) return {...item,
            title: 'Записи з процедурної', task: 'Звір два записи у процедурній і поверни мені аркуш звірки.',
            proof: 'Записи звірено.', ready: 'Покажеш розбіжності?', complete: 'Розбіжності позначу. Дякую, що перевірив.',
            record: 'Записи з процедурної звірено.'};
        return item;
    }

    const topics = {
        'talk:k1': 'Нагадай, який комплект шукаємо.',
        'talk:k2': 'Про постіль у 406-й…',
        'talk:k3': 'Ще раз про записи з процедурної…',
        'claim:k1': 'Ось бирка з процедурної.',
        'claim:k2': 'Хочу сказати про постіль у 406-й.',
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
        if (story.finished) return {pose:'tea', line:'Тримай чай. Обережно, чашка гаряча. Ти щось хотів спитати?', options};
        if (verb === 'accept') return {pose:'quiet', line:entry.lead, options};
        if (verb === 'claim') return {pose:'quiet', line:{
            k1:'Вдалося знайти контейнер для 406-ї?',
            k2:'Я так поспішала на пост, що навіть не подякувала тобі. Як там справи?',
            k3:'Що вдалося з’ясувати в процедурній?'
        }[id], options};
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

    function open({memory, returns = 0, remember, tea, marko, returnRequired, nickname = '', saveNickname, actions, story, startJobs, priority, onAction, onLeave}) {
        if (document.getElementById('klara-dialogue')) return;
        const revisiting = memory === 'seen' && !!nickname;
        // Resuming an unfinished introduction or following a hand-off isn't a new visit.
        const introduced = revisiting || story.active.length || story.completed;
        let arrival = !startJobs && !!memory && introduced && remember('return');
        let teaStarted = false;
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
            if (!dialog.dataset.followup) onLeave?.();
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
                    <div class="kl-portrait">
                        <div class="kl-photo-seal" aria-hidden="true"></div>
                        <div class="kl-photo" role="img" aria-label="Фотографія з особової справи">
                            <div class="character-paperdoll" aria-hidden="true"></div>
                        </div>
                    </div>
                    <div class="kl-masthead">
                        <div class="kl-copy">Копія</div>
                        <div class="kl-arms" aria-hidden="true"></div>
                        <div class="kl-unit">Штаб гарнізону «Варта»</div>
                        <h2>Витяг із наказу</h2>
                        <div class="kl-meta"><span>12.08.20<i aria-label="рік затерто"></i></span><span>по особовому складу</span><b>№ 47-ОС</b></div>
                        <div class="kl-division"><span>Військова частина <b>В-0417</b></span><b>3-тя рота</b></div>
                    </div>
                    <div class="kl-record"><label for="kl-nick">Позивний</label></div>
                </header>
                <div class="kl-clause">
                    <p><span>§ 4</span> <strong>Звільнити з військової служби</strong> за станом здоров’я.</p>
                    <div class="kl-board">
                        <div class="kl-ruling">
                            <b>Висновок ВЛК</b>
                            <span>№ 81</span>
                            <span>від 10.08.20<i aria-label="рік затерто"></i></span>
                        </div>
                        <div class="kl-findings">
                            <div>Наслідки контузії. Ретроградна амнезія.</div>
                            <div><b>Непридатність до військової служби.</b></div>
                            <div>Направити на реабілітацію.</div>
                        </div>
                    </div>
                    <div class="kl-cert">З наказом ознайомлено</div>
                    <div class="kl-attest">Згідно з оригіналом<br>Служба кадрів</div>
                    <div class="kl-seal" role="img" aria-label="Печатка гарнізону «Варта», військова частина В-0417">
                        <b>ВАРТА</b>
                        <span>В-0417</span>
                    </div>
                    <div class="kl-stub">Особова справа № 17 &nbsp; · &nbsp; Арк. 1</div>
                </div>`;
            // The document and HUD use the same registered avatar layers.
            // A dedicated prefix leaves the live HUD portrait in place.
            root.renderPaperDollAt(paper.querySelector('.kl-photo .character-paperdoll'), 'kl-order-');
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
            if (key === 'markoDone') {
                if (marko.save()) dialog.close();
                else warning.textContent = 'Не вдалося зберегти розмову. Спробуй ще раз.';
                return;
            }
            if (key === 'call' || key === 'jobs') checkpoint('met');
            dialog.dataset.beat = key;
            scene.replaceChildren();
            if (key === 'folded' || key === 'read') {
                inspect(key === 'folded');
            } else {
                const jobs = key === 'jobs';
                const offer = jobs ? request(actions(), priority, story) : null;
                if (!tea && story.finished && ['history', 'lamp', 'company'].includes(key)) {
                    tea = remember('tea');
                    if (!tea) warning.textContent = 'Не вдалося зберегти розмову.';
                }
                const [pose, line, replies] = jobs ? [offer.pose, offer.line, []] : marko?.lines?.[key] || scenes[key];
                shot(pose);
                const text = node('section', 'kl-talk');
                const invitation = story.next === 'k1' && firstRequest[key];
                let greeting = invitation || line;
                let reply;
                if (arrival) {
                    arrival = false;
                    if (revisiting && returns === 0) {
                        greeting = '«' + nickname + '». Я запам’ятала. ' + (invitation || 'Як ти?');
                    } else {
                        const index = Math.max(0, returns - (revisiting ? 1 : 0));
                        [greeting, reply] = greetings[index % greetings.length];
                        if (invitation) greeting += ' Допоможеш мені знайти комплект для лікаря?';
                    }
                }
                if (marko?.greeting && (key === 'seen' || key === 'met')) {
                    greeting = marko.greeting;
                    reply = null;
                }
                if (jobs && story.finished) {
                    if (teaStarted) greeting = 'Я слухаю. У нас ще є час.';
                    teaStarted = true;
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
                    if (next === 'jobs' && story.finished && !teaStarted) label = 'Можна ще на чай?';
                    if (next === 'jobs' && story.active.length) label = reply || 'Усе гаразд. Я щодо твого прохання.';
                    if (next === 'jobs' && story.next && !invitation && (key === 'met' || key === 'seen')) label = 'Дякую, я добре. А як твоя зміна?';
                    if (next === 'jobs' && invitation) label = agree;
                    const button = control('kl-answer', label.replace('{name}', () => nickname), () => show(next, !!invitation));
                    button.dataset.klaraNext = next;
                    if (next === 'jobs') button.dataset.klaraJobs = '';
                    options.append(button);
                };
                if (marko?.ask && (key === 'seen' || key === 'met' || key === 'intro')) choice(marko.ask, 'marko');
                for (const [label, next] of replies) choice(label, next);
                if (invitation && key !== 'stay') choice(defer, 'leave');
                if (jobs) {
                    for (const {id, label} of offer.options) {
                        const response = askHere && id === 'accept:k1' ? agree :
                            id === 'claim:k2' && returnRequired ? 'Я відніс брудну постіль у білизняну.' :
                            id.startsWith('accept:') ? orders[id.slice(7)].ask : topics[id] || label;
                        const topic = control('kl-answer', response, () => {
                            dialog.dataset.followup = id;
                            dialog.close();
                            onAction(id);
                        });
                        topic.dataset.action = id;
                        options.append(topic);
                    }
                    if (story.next === 'k1') choice(defer, 'leave');
                    else if (story.finished && !offer.options.length) {
                        choice('Ти давно в цій лікарні?', 'history');
                        choice('Як мене сюди привезли?', 'lamp');
                        if (marko?.ask) choice(marko.ask, 'marko');
                        else if (!marko && returnRequired) choice('А той хлопець із третьої роти?', 'company');
                        choice('Дякую за чай, Кларо.', 'leave');
                    } else choice('Зайду пізніше.', 'leave');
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
