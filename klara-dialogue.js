/* First-person conversation at the post. Only the quest adapter owns progress. */
(function (root) {
    'use strict';

    const art = {
        listen: 'assets/quest-living/klara/listen.webp',
        reading: 'assets/quest-living/klara/reading.webp',
        offer: 'assets/quest-living/klara/offer.webp',
        quiet: 'assets/quest-living/klara/quiet.webp',
        desk: 'assets/quest-living/klara/desk.webp',
        packet: 'assets/quest-living/klara/packet.webp',
        unfolded: 'assets/quest-living/klara/unfolded.webp'
    };
    function preload() {
        for (const src of Object.values(art)) {
            const img = new Image();
            img.src = src;
            img.decode().catch(() => {});
        }
    }

    // The callsign belongs to the story, independent of the player's account.
    const scenes = {
        intro: ['listen', 'Привіт. Я Клара. Давай сьогодні спробуємо ще раз. Як мені тебе називати?', [
            ['Крук. Це мій позивний.', 'call'],
            ['Ми вже знайомі?', 'again'],
            ['Я щодо доручень.', 'jobs']
        ]],
        again: ['quiet', 'Так. Учора ми довго сиділи тут, поки не згасла лампа. Твого імені я так і не почула.', [
            ['Імені не пам’ятаю. Позивний — Крук.', 'call'],
            ['Я щодо доручень.', 'jobs']
        ]],
        call: ['listen', 'Крук… Добре. А ще щось пам’ятаєш? До лікарні.', [
            ['Тільки позивний. І що воюю майже все життя. Більше нічого.', 'file']
        ]],
        file: ['reading', 'Лікар записав у картці «амнезія». А отут, під останньою сторінкою… Тут витяг із наказу.', [
            ['Можеш показати мені цей папірець?', 'offer'],
            ['Давай іншим разом. Чим тобі допомогти?', 'jobs']
        ]],
        met: ['listen', 'Сідай. Твою картку я далеко не ховала.', [
            ['Пам’ятаю тільки позивний і війну. Що в картці?', 'file'],
            ['Я щодо доручень.', 'jobs']
        ]],
        offer: ['offer', 'Ось, тримай. Обережно, на згині вже рветься.', [
            ['Взяти аркуш', 'folded']
        ]],
        return: ['quiet', 'Так, твій. На всіх паперах ти отак закреслюєш останню літеру.', [
            ['Я досі думаю, що треба повертатися.', 'where'],
            ['Дай іще раз глянути.', 'offer']
        ]],
        where: ['quiet', 'Куди, Круче?', [
            ['До своїх. Хоч би одне ім’я згадати…', 'stay']
        ]],
        stay: ['listen', 'Посидь зі мною. Я поки розберу ці картки.', [
            ['Кларо, дай мені щось робити.', 'jobs'],
            ['Дякую. Я зайду пізніше.', 'leave']
        ]],
        seen: ['listen', 'Заходь, Круче. Що в тебе?', [
            ['Я щодо доручень.', 'jobs'],
            ['Можна ще раз побачити той витяг?', 'offer']
        ]]
    };
    const topics = {
        'accept:k1': 'Що треба перевірити в процедурній?',
        'accept:k2': 'Кому потрібна чиста постіль?',
        'accept:k3': 'Що не так із записами?',
        'claim:k1': 'Ось бирка з процедурної.',
        'claim:k2': 'Ось квитанція з 406-ї.',
        'claim:k3': 'Ось результати звірки.',
        'talk:k1': 'Нагадай, який комплект шукаємо.',
        'talk:k2': 'Про постіль у 406-й…',
        'talk:k3': 'Ще раз про записи з процедурної…',
        'job:linenReserve': 'У білизняній бракує речей. Чим їх замінити?',
        'job:callService407': 'Щодо виклику з 407-ї…',
        'job:callService408': 'Щодо виклику з 408-ї…'
    };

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
    function open({memory, remember, actions, priority, onAction}) {
        if (document.getElementById('klara-dialogue')) return;
        const dialog = node('dialog', 'kl-stage');
        dialog.id = 'klara-dialogue';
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
            if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
            if (event.key === 'Escape') {
                event.preventDefault();
                dialog.close();
            }
        });
        dialog.addEventListener('close', () => dialog.remove(), {once:true});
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
            paper.innerHTML = `
                <header>
                    <div class="kl-index">ОСОБОВА СПРАВА <b>Копія</b></div>
                    <h2>Витяг із наказу</h2>
                    <p>по особовому складу</p>
                    <div class="kl-record">Позивний <strong>Крук</strong><i aria-hidden="true"></i></div>
                </header>
                <div class="kl-clause">
                    <p>§ 4. <strong>Звільнити з військової служби</strong> та виключити зі списків особового складу частини.</p>
                    <div class="kl-signature">З наказом ознайомлено <span>Крук</span></div>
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
            const reply = control('kl-after', 'Мене звільнили… Це мій підпис?', () => show('return'));
            reply.dataset.klaraReturn = '';
            scene.append(paper, reply);
        }

        function show(key) {
            if (key === 'leave') return dialog.close();
            if (key === 'call' || key === 'jobs') checkpoint('met');
            dialog.dataset.beat = key;
            scene.replaceChildren();
            if (key === 'folded' || key === 'read') {
                inspect(key === 'folded');
            } else {
                const jobs = key === 'jobs';
                const [pose, line, replies] = jobs ? ['listen', 'Слухаю тебе.', []] : scenes[key];
                shot(pose);
                const text = node('section', 'kl-talk');
                const speech = node('p', 'kl-line', line);
                speech.id = 'kl-line';
                speech.setAttribute('aria-live', 'polite');
                const options = node('div', 'kl-answers');
                text.append(node('h2', 'kl-name', 'Клара'), speech, options);
                scene.append(text);
                const choice = (label, next) => {
                    const button = control('kl-answer', label, () => show(next));
                    button.dataset.klaraNext = next;
                    if (next === 'jobs') button.dataset.klaraJobs = '';
                    options.append(button);
                };
                for (const [label, next] of replies) choice(label, next);
                if (jobs) {
                    const rank = a => a.id.startsWith('claim:') ? 0 : a.id.endsWith(':' + priority) ? 1 : 2;
                    for (const {id, label} of actions().sort((a,b) => rank(a) - rank(b))) {
                        const topic = control('kl-answer', topics[id] || label, () => {
                            dialog.close();
                            onAction(id);
                        });
                        topic.dataset.action = id;
                        options.append(topic);
                    }
                    choice('Поговорімо про інше.', memory || 'intro');
                }
                if (key === 'offer') {
                    const take = control('kl-take', '', () => show('folded'));
                    take.dataset.klaraTake = '';
                    take.setAttribute('aria-label', 'Взяти аркуш з руки Клари');
                    scene.append(take);
                }
            }
            const first = scene.querySelector('button');
            if (scene.querySelector('.kl-line')) first.setAttribute('aria-describedby', 'kl-line');
            if (key === 'read') {
                scene.querySelector('.kl-clause').id = 'kl-paper';
                first.setAttribute('aria-describedby', 'kl-paper');
            }
            if (dialog.open) first.focus({preventScroll:true});
        }
        show(memory || 'intro');
        dialog.showModal();
    }
    root.PalataKlara = Object.freeze({preload, open});
})(window);
