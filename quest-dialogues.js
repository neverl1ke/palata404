/* Shared staff conversations. This view never writes saves or pays rewards.
   The quest adapter supplies the only state-changing callback. */
(function (root) {
    'use strict';

    const staff = {nurse: 'Клара', doctor: 'Дежурный врач'};

    const conversations = {
        k1: {
            giver: 'nurse',
            title: 'Комплект для процедурної',
            offer: 'На посту чекають один комплект. Звіримося із заявкою? Там на полиці їх легко переплутати.',
            active: 'Зазирни до процедурної. Сумніваєшся — ще раз звір номер партії.',
            ready: 'Є бирка? Дай гляну, з якого вона контейнера.',
            complete: 'Маркування й партія збігаються. Пломба ціла. Дякую, можна передавати на пост.',
            accept: 'Перевірю комплект',
            claim: 'Передати бирку',
            motive: 'Контейнери схожі. Візьмемо чужу партію — і на посту даремно чекатимуть на свою.',
            details: 'У процедурній прочитай заявку й оглянь контейнери. Принеси мені бирку з того, який підходить.',
            hint: 'Самого маркування замало. Перевір партію й пломбу.'
        },
        k2: {
            giver: 'nurse',
            title: 'Чиста постіль для палати 406',
            offer: 'У чотириста шостій треба перестелити ліжко. Візьмеш у білизняній простирадло й наволочку?',
            active: 'Коли ліжко буде готове, принеси квитанцію. Якщо чогось бракує, повернись до мене.',
            ready: 'Ліжко готове? Давай квитанцію, я відмічу заміну.',
            complete: 'Дякую. Білизна на місці, запис у журналі є.',
            accept: 'Займуся постіллю',
            claim: 'Передати квитанцію',
            motive: 'У шостій чекають на чисте ліжко. Краще змінимо все за раз.',
            details: 'Збери комплект за заявкою. Якщо чогось бракує, запиши, чого саме, і підійди до мене.',
            hint: 'Перевір маркування й розмір на упаковці.'
        },
        k3: {
            giver: 'nurse',
            title: 'Записи з процедурної',
            offer: 'Допоможеш звірити записи з процедурної? Мені не дає спокою один рядок у копії.',
            active: 'Папери в процедурній. Познач тільки те, що видно на самих аркушах.',
            ready: 'Покажеш, що вдалося підтвердити?',
            complete: 'Гаразд. Підтверджене залишу, решту перевірю окремо.',
            accept: 'Звірю записи',
            claim: 'Передати аркуш звірки',
            motive: 'Копію підшиють до історії хвороби. Одна помилка в номері палати — і запис опиниться в чужій картці.',
            details: 'Звір час, палату, підпис і комплект. Порожній рядок теж має значення.',
            hint: 'Нерозбірливе ім’я залиш невідомим. Плановий час і фактичний можуть різнитися.'
        },
        d1: {
            giver: 'doctor',
            title: 'Вызовы из палат 407 и 408',
            offer: 'Мне нужны два акта о вызовах из палат 407 и 408. Проверьте, что происходит у кнопки и отвечает ли пост.',
            active: 'Запишите состояние каждой линии отдельно. Сначала наблюдение, потом вывод.',
            ready: 'Оба акта готовы. Передайте их, чтобы я закрыл проверку.',
            complete: 'Результаты приняты. Состояние каждой линии внесено в журнал.',
            accept: 'Начать проверку',
            claim: 'Передать акты',
            motive: 'Горящий индикатор показывает сигнал на узле. Ответ поста нужно подтвердить отдельно.',
            details: 'Осмотрите подключение и выполните пробный вызов в каждой палате. Если обнаружите неполадку, действуйте по своему рабочему листу.',
            hint: 'Запишите состояние разъёма, индикатора и ответ. Если назначено обслуживание, сверьте маркировку узла и адрес для контрольного вызова.'
        },
        d2: {
            giver: 'doctor',
            title: 'Журнал обхода',
            offer: 'Листы обхода перемешали. Разложите их в том порядке, который можно подтвердить записями.',
            active: 'Журнал здесь. Вернитесь к листам, если последовательность ещё не подтверждена.',
            ready: 'Листы собраны? Покажите порядок обхода.',
            complete: 'Порядок принят. Неразборчивое время оставим неустановленным.',
            accept: 'Разобрать журнал',
            claim: 'Передать журнал',
            motive: 'Нам нужен порядок событий, чтобы понять, кто и когда мог зафиксировать наблюдение.',
            details: 'Расположите листы по событиям. Если время на одном листе не читается, используйте только подтверждённые сведения.',
            hint: 'Переверните лист с неразборчивым временем. Отметка до или после другого события может заменить точное время.'
        },
        d3: {
            giver: 'doctor',
            title: 'Повторное наблюдение',
            offer: 'Нужны две записи одного наблюдения. Запишите первое показание и повторите ту же проверку после смены состояния.',
            active: 'Сохраняйте предмет и способ проверки. Сравнение имеет смысл, если в обеих карточках речь об одном и том же.',
            ready: 'Принесите обе записи. Если всё совпало, это тоже результат.',
            complete: 'Карточку принял. Зафиксируем наблюдение, причину пока оставим открытой.',
            accept: 'Начать наблюдение',
            claim: 'Передать карточку',
            motive: 'По одной записи нельзя понять, что именно изменилось и изменилось ли что-нибудь.',
            details: 'Сохраните первую запись в состоянии «Пациент» и повторите ту же проверку после входа в Трип. Сопоставьте факты в двух карточках.',
            hint: 'Записывайте только увиденное. При совпадении отметьте совпадение. Если отклика не было, так и запишите.'
        }
    };

    const nurseTopics = [['motive', 'Навіщо?'], ['details', 'Що робити?'], ['hint', 'На що зважати?']];
    const topics = [['motive', 'Зачем?'], ['details', 'Что делать?'], ['hint', 'Подсказка']];
    const phases = ['offer', 'active', 'ready', 'complete'];
    let dialog;
    let current;

    function element(tag, className, text) {
        const result = document.createElement(tag);
        if (className) result.className = className;
        if (text) result.textContent = text;
        return result;
    }

    function control(text, onClick) {
        const button = element('button', '', text);
        button.type = 'button';
        button.addEventListener('click', onClick);
        return button;
    }

    function outcomeText(conversation) {
        const {id, outcome} = conversation;
        if (!outcome) return '';
        if (typeof outcome === 'string') return outcome;
        if (id === 'k2' && outcome.method === 'assistance') {
            return 'Ми разом притримали край. Тепер простирадло лежить рівно.';
        }
        if (id === 'k2' && outcome.method === 'window') {
            return 'Щойно прикрили вікно, простирадло перестало задиратися.';
        }
        return typeof outcome.result === 'string' ? outcome.result : '';
    }

    function topicText(conversation, key) {
        const {id, revision} = conversation;
        if (id === 'd1' && revision >= 5 && key === 'details') {
            return 'Проверьте первый узел на месте. Если нужен техник, сверим с ним запись обслуживания там же. Контрольный вызов сделайте до перехода в другую палату.';
        }
        if (id === 'k3' && revision < 3 && key === 'hint') {
            return 'Звір час, палату, підпис і комплект. Порожній рядок відрізняється від підписаного.';
        }
        if (id === 'd2' && revision < 3) {
            if (key === 'details') return revision === 1
                ? 'Сравните две записи и укажите, какая была раньше.'
                : 'Разложите листы от ранней записи к поздней. Поля исполнителя оставьте как в оригинале.';
            if (key === 'hint') return 'Сначала сравните указанное время. Более ранняя запись идёт первой.';
        }
        if (id === 'd3' && key === 'details' && revision >= 4) {
            return 'Сначала выберите доступный предмет на рабочем листе. Запишите исходное наблюдение в состоянии «Пациент», затем повторите ту же проверку в Трипе.';
        }
        if (id === 'd3' && key === 'hint' && revision < 4) {
            return 'Сопоставьте время обхода, маршрут и отметку на табличке. Если все три поля совпали, не придумывайте изменения.';
        }
        return conversations[id][key];
    }

    function close(reason = 'programmatic') {
        if (!current) return;
        const departing = current;
        current = null;
        dialog.close();
        departing.onClose?.(reason);
        const target = departing.restoreFocus?.() || departing.anchor;
        if (!current && target?.isConnected && target.getClientRects().length) {
            target.focus({preventScroll: true});
        }
    }

    function ensureDialog() {
        if (dialog) return;
        dialog = element('dialog', 'quest-staff-dialogue');
        dialog.id = 'quest-staff-dialogue';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-labelledby', 'quest-dialogue-character quest-dialogue-title');
        dialog.addEventListener('cancel', event => {
            event.preventDefault();
            close('escape');
        });
        dialog.addEventListener('keydown', event => {
            if (event.key === 'Tab') event.stopPropagation();
            if (event.key === 'Escape') {
                event.stopPropagation();
                event.preventDefault();
                close('escape');
            }
        });
        document.body.append(dialog);
    }

    function dialogueFrame(name, title, portraitPath) {
        const paper = element('article', 'quest-dialogue-paper document-paper');
        const head = element('header', 'quest-dialogue-head');
        if (portraitPath) {
            const portrait = element('img', 'quest-dialogue-portrait');
            portrait.src = portraitPath;
            portrait.alt = '';
            portrait.draggable = false;
            head.append(portrait);
        }
        const titles = element('div', 'quest-dialogue-titles');
        const character = element('p', 'quest-dialogue-character', name);
        character.id = 'quest-dialogue-character';
        const heading = element('h2', '', title);
        heading.id = 'quest-dialogue-title';
        heading.tabIndex = -1;
        titles.append(character, heading);
        head.append(titles);
        const body = element('div', 'quest-dialogue-body');
        const footer = element('footer', 'quest-dialogue-actions');
        paper.append(head, body, footer);
        return {paper, body, footer, heading};
    }

    function showFrame(frame) {
        dialog.replaceChildren(frame.paper);
        if (!dialog.open) dialog.showModal();
        frame.heading.focus({preventScroll: true});
    }

    function confirm(conversation, primary, error) {
        if (current !== conversation || conversation.confirming) return;
        conversation.confirming = true;
        primary.disabled = true;
        error.hidden = true;
        let result;
        try {
            result = conversation.onConfirm?.();
        } catch (error) {
            console.error(error);
        } finally {
            conversation.confirming = false;
        }
        if (current !== conversation) return;
        if (result !== true && result?.ok !== true) {
            primary.disabled = false;
            error.textContent = result?.message || 'Действие не подтверждено. Проверьте сохранение и попробуйте снова.';
            error.hidden = false;
            primary.focus({preventScroll: true});
            error.scrollIntoView({block: 'nearest'});
            return;
        }
        conversation.phase = conversation.phase === 'offer' ? 'active' : 'complete';
        conversation.stage = conversation.getStage?.() ?? conversation.stage;
        conversation.outcome = conversation.getOutcome?.() ?? conversation.outcome;
        render(conversation);
    }

    function render(conversation) {
        const {id, phase, stage, outcome, revision} = conversation;
        const script = conversations[id];

        const nurse = script.giver === 'nurse';
        dialog.dataset.job = id;
        dialog.dataset.phase = phase;
        delete dialog.dataset.character;
        delete dialog.dataset.quiet;
        const portraitPath = root.PalataFloorArt?.resolve(script.giver, 'patient').portrait;
        const frame = dialogueFrame(staff[script.giver], script.title, portraitPath);
        const {body, footer} = frame;
        let line = script[phase];
        if (phase === 'complete' && id === 'd2' && revision < 3) {
            line = 'Порядок принят. Листы снова на своих местах.';
        }
        if (phase === 'complete' && id === 'k3' && revision === 3) {
            line = 'Перенесу уточнення в картку. Номер палати позначу для виправлення, час залишу. А про підпис спитаю в тих, хто тоді чергував.';
        }
        body.append(element('p', 'quest-dialogue-line', line));
        const brief = phase === 'offer' && nurse && root.PalataQuestEngine?.jobBrief(id);
        if (brief) {
            const preview = element('p', 'quest-order-preview');
            preview.id = 'quest-offer-' + id;
            preview.append(element('span', '', brief.purpose), element('small', '', 'Передати — ' + brief.deliverable));
            body.append(preview);
        }
        const stageText = typeof stage === 'string' ? stage : stage?.text;
        if (phase === 'active' && stageText) {
            body.append(element('p', 'quest-dialogue-guidance', stageText));
        }
        const result = outcomeText(conversation);
        if (result && ['ready', 'complete'].includes(phase)) {
            body.append(element('p', 'quest-dialogue-guidance', result));
        }
        if (phase === 'complete' && typeof outcome?.reward === 'string' && !result.includes(outcome.reward)) {
            body.append(element('p', 'quest-dialogue-payout', outcome.reward));
        }

        if (phase !== 'complete') {
            const nav = element('nav', 'quest-dialogue-topics');
            nav.setAttribute('aria-label', nurse ? 'Запитання' : 'Вопросы');
            const reply = element('p', 'quest-dialogue-reply');
            reply.id = 'quest-dialogue-reply';
            reply.setAttribute('role', 'status');
            for (const [key, title] of nurse ? nurseTopics : topics) {
                const topic = control(title, () => {
                    const expanded = topic.getAttribute('aria-expanded') === 'true';
                    for (const other of nav.children) other.setAttribute('aria-expanded', 'false');
                    topic.setAttribute('aria-expanded', String(!expanded));
                    reply.textContent = expanded ? '' : topicText(conversation, key);
                });
                topic.dataset.dialogueTopic = key;
                topic.setAttribute('aria-controls', reply.id);
                topic.setAttribute('aria-expanded', 'false');
                nav.append(topic);
            }
            body.append(nav, reply);
        }

        const error = element('p', 'quest-dialogue-error');
        error.setAttribute('role', 'alert');
        error.hidden = true;
        body.append(error);

        if (phase === 'offer' || phase === 'ready') {
            const primary = control(phase === 'offer' ? script.accept : script.claim, () => confirm(conversation, primary, error));
            primary.dataset.dialogueConfirm = phase;
            if (brief) primary.setAttribute('aria-describedby', 'quest-offer-' + id);
            primary.className = 'quest-dialogue-primary';
            footer.append(primary);
        }
        const finish = phase === 'complete';
        const back = nurse ? (finish ? 'Закрити' : 'Повернуся пізніше') : (finish ? 'Закрыть' : 'Вернусь позже');
        const cancel = control(back, () => close(finish ? 'done' : 'defer'));
        cancel.dataset.dialogueClose = '';
        footer.append(cancel);
        showFrame(frame);
    }

    function open(options) {
        if (!options || !Object.hasOwn(conversations, options.id) || !phases.includes(options.phase)) return false;
        ensureDialog();
        current = {...options, anchor: options.anchor || document.activeElement};
        render(current);
        return true;
    }

    function openFixator(options) {
        if (!options || typeof options.line !== 'string' || !options.line.trim()) return false;
        ensureDialog();
        current = {anchor: options.anchor || current?.anchor || document.activeElement};
        delete dialog.dataset.job;
        dialog.dataset.character = 'fixator';
        dialog.dataset.phase = 'line';
        dialog.dataset.quiet = String(options.quiet === true);
        const frame = dialogueFrame('Фіксатор', 'Розмова', 'assets/floor09/patient/fixator.png');
        frame.paper.lang = 'uk';
        if (options.quiet === true) frame.body.append(element('small', 'quest-dialogue-character', 'Тихо'));
        frame.body.append(element('p', 'quest-dialogue-line', options.line));
        const finish = control('Закрити', () => close('done'));
        finish.dataset.dialogueClose = '';
        frame.footer.append(finish);
        showFrame(frame);
        return true;
    }

    root.PalataQuestDialogues = Object.freeze({open, openFixator, close});
})(globalThis);
