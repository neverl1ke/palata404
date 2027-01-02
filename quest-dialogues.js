/* Shared staff conversations. This view never writes saves or pays rewards.
   The quest adapter supplies the only state-changing callback. */
(function (root) {
    'use strict';



    const conversations = {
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
        return typeof outcome.result === 'string' ? outcome.result : '';
    }

    function topicText(conversation, key) {
        const {id, revision} = conversation;
        if (id === 'd1' && revision >= 5 && key === 'details') {
            return 'Проверьте первый узел на месте. Если нужен техник, сверим с ним запись обслуживания там же. Контрольный вызов сделайте до перехода в другую палату.';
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

    function office(person, name) {
        dialog.dataset.office = person;
        dialog.setAttribute('aria-labelledby','quest-dialogue-character');
        const view = element('div','kl-view');
        if (person === 'doctor') {
            const actor = element('div','office-doctor');
            view.append(actor);
        }
        const scene = element('section','kl-scene');
        const talk = element('div','kl-talk');
        const heading = element('h2','kl-name',name);
        heading.id = 'quest-dialogue-character';
        heading.tabIndex = -1;
        const body = element('div','office-lines');
        const footer = element('div','kl-answers');
        talk.append(heading,body,footer);
        const exit = control('×',()=>close('done'));
        exit.className = 'kl-close';
        exit.setAttribute('aria-label','До плану');
        scene.append(talk);
        dialog.replaceChildren(view,scene,exit);
        return {body,footer,heading};
    }

    function showOffice({footer,heading}) {
        for (const button of footer.children) button.classList.add('kl-answer');
        if (!dialog.open) dialog.showModal();
        heading.focus({preventScroll:true});
    }

    function openDoctor(actions, select, onClose) {
        ensureDialog();
        current = {onClose};
        delete dialog.dataset.giver;
        delete dialog.dataset.job;
        delete dialog.dataset.character;
        dialog.dataset.phase = 'visit';
        const frame = office('doctor','Черговий лікар');
        const jobs = actions.filter(a=>/^(accept|talk|claim):d/.test(a.id));
        frame.body.append(element('p','kl-line',jobs.length?'Слухаю. Щодо якого доручення?':'На сьогодні все. Залиште записи на столі.'));
        for (const job of jobs) {
            const [verb,id] = job.id.split(':');
            const button = control((verb==='claim'?'Здати · ':verb==='talk'?'Уточнити · ':'') + conversations[id].title,
                ()=>select(job.id));
            button.dataset.officeAction = job.id;
            frame.footer.append(button);
        }
        const inspect = control('Оглянути кабінет',()=>close('inspect'));
        inspect.dataset.officeInspect = '';
        frame.footer.append(inspect);
        showOffice(frame);
        return true;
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

    function renderKlara(conversation) {
        const {id, phase, revision, outcome, stage, onPlan, onNext} = conversation;
        const {art, order, rewardLine} = root.PalataKlara;
        const {story, payout, returnRequired} = outcome;
        const request = order(id, revision, phase === 'offer' || returnRequired);
        const complete = phase === 'complete';
        const end = complete && story.finished;
        const image = end ? 'tea' : 'quiet';
        dialog.dataset.giver = 'nurse';
        dialog.style.setProperty('--kl-portrait', 'url("' + art[image] + '")');
        const paper = element('article', 'kl-shift');
        paper.lang = 'uk';
        const speaker = element('p', 'kl-name', 'Клара');
        speaker.id = 'quest-dialogue-character';
        let speech = request[phase];
        if (id === 'k2' && phase === 'active') {
            if (stage?.action === 'job:pickupLinen') {
                speech = 'Ми залишили зняту постіль на стільці в 406-й. Забереш її, будь ласка?';
            } else if (stage?.action === 'job:laundry') {
                speech = 'Кошик у білизняній, праворуч від шафи. Залиш там зняту постіль і повертайся до мене.';
            }
        }
        if (end) speech += ' Я заварила чай. Посидиш зі мною?';
        const line = element('p', 'quest-dialogue-line', speech);
        line.id = 'kl-request';
        const slip = element('section', 'kl-slip');
        const label = element('div', 'kl-folio');
        const number = story.ids.indexOf(id) + 1;
        label.append(element('span', '', 'Зміна Клари   /   ' + number + ' з ' + story.total));
        const state = {offer:'Прохання', active:'Прийнято', ready:'До здачі', complete:'Виконано'};
        label.append(element('b', 'kl-mark', end ? 'Зміну закрито' : state[phase]));
        const heading = element('h2', '', request.title);
        heading.id = 'quest-dialogue-title';
        heading.tabIndex = -1;
        const text = {
            offer: request.task,
            active: stage?.text || request.task,
            ready: request.proof,
            complete: request.record
        };
        const preview = element('p', phase === 'offer' ? 'quest-order-preview' : 'quest-dialogue-guidance', text[phase]);
        preview.id = 'quest-offer-' + id;
        const payment = rewardLine(payout, complete);
        payment.id = 'kl-pay';
        slip.append(label, heading, preview, payment);
        const footer = element('footer', 'kl-responses');
        const error = element('p', 'quest-dialogue-error');
        error.setAttribute('role', 'alert');
        error.hidden = true;
        if (phase === 'offer' || phase === 'ready') {
            const primary = control(phase === 'offer' ? request.accept : request.receive, () => confirm(conversation, primary, error));
            primary.dataset.dialogueConfirm = phase;
            primary.setAttribute('aria-describedby', [line.id, preview.id, payment.id].join(' '));
            primary.className = 'quest-dialogue-primary';
            footer.append(primary);
        } else {
            if (end && onNext) {
                const tea = control('Вип’ємо чаю.', () => { close('continue'); onNext(); });
                tea.className = 'quest-dialogue-primary';
                tea.dataset.klaraTea = '';
                footer.append(tea);
            }
            const follow = complete ? onNext : onPlan;
            if (!end && follow) {
                const next = story.next === story.ids[number] && request.follow ? request.follow : 'Інші справи';
                const label = complete ? next : 'Показати на плані';
                const go = control(label, () => { close('continue'); follow(); });
                go.className = 'quest-dialogue-primary';
                go.dataset.klaraContinue = phase;
                footer.append(go);
            }
        }
        const cancel = control(end ? 'Іншим разом' : complete ? 'Зайду пізніше' : phase === 'active' ? 'До медпункту' : 'Іншим разом',
            () => close(complete ? 'done' : 'defer'));
        cancel.dataset.dialogueClose = '';
        footer.append(cancel);
        paper.append(speaker, line, slip, error, footer);
        showFrame({paper, heading});
    }

    function render(conversation) {
        const {id, phase, stage, outcome, revision} = conversation;
        const script = conversations[id];

        dialog.dataset.job = id;
        dialog.dataset.phase = phase;
        delete dialog.dataset.character;
        delete dialog.dataset.quiet;
        delete dialog.dataset.office;
        dialog.setAttribute('aria-labelledby','quest-dialogue-character quest-dialogue-title');
        if (root.PalataKlara?.order(id)) return renderKlara(conversation);
        delete dialog.dataset.giver;
        const frame = office('doctor','Черговий лікар');
        frame.body.append(element('small','office-order',script.title));
        const {body, footer} = frame;
        let line = script[phase];
        if (phase === 'complete' && id === 'd2' && revision < 3) {
            line = 'Порядок принят. Листы снова на своих местах.';
        }
        body.append(element('p', 'kl-line quest-dialogue-line', line));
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
            nav.setAttribute('aria-label', 'Вопросы');
            const reply = element('p', 'quest-dialogue-reply');
            reply.id = 'quest-dialogue-reply';
            reply.setAttribute('role', 'status');
            for (const [key, title] of topics) {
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
            primary.className = 'quest-dialogue-primary';
            footer.append(primary);
        }
        const finish = phase === 'complete';
        const back = finish ? 'Закрыть' : 'Вернусь позже';
        const cancel = control(back, () => close(finish ? 'done' : 'defer'));
        cancel.dataset.dialogueClose = '';
        footer.append(cancel);
        showOffice(frame);
    }

    function open(options) {
        if (!options || !(Object.hasOwn(conversations, options.id) || root.PalataKlara?.order(options.id)) || !phases.includes(options.phase)) return false;
        ensureDialog();
        current = {...options, anchor: options.anchor || document.activeElement};
        render(current);
        return true;
    }

    function rehabilitation(person, name, options) {
        if (!options?.line) return false;
        ensureDialog();
        current = options;
        delete dialog.dataset.job;
        delete dialog.dataset.giver;
        dialog.dataset.character = person;
        dialog.dataset.phase = 'line';
        dialog.dataset.quiet = String(options.quiet === true);
        const frame = office(person,name);
        if (options.quiet) frame.body.append(element('small','office-order','Тихо'));
        frame.body.append(element('p','kl-line quest-dialogue-line',options.line));
        const inspect = control('Оглянути кімнату',()=>close('inspect'));
        inspect.dataset.officeInspect = '';
        const finish = control('До плану',()=>close('done'));
        finish.dataset.dialogueClose = '';
        frame.footer.append(inspect,finish);
        showOffice(frame);
        return true;
    }
    function openFixator(options) {return rehabilitation('fixator','Фіксатор',options);}
    function openMetronome(line,onClose) {return rehabilitation('metronome','Метроном',{line,onClose});}
    root.PalataQuestDialogues = Object.freeze({open, openDoctor, openFixator, openMetronome, close});
})(globalThis);
