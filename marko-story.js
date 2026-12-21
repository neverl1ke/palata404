/* «Олівцем». Dialogue pages are local to one conversation. The quest engine
   confirms each hand-off, including the last word, before the scene changes. */
(function (root) {
    'use strict';
    const images = 'assets/quest-living/marko/';
    const notes = {
        arrival: 'Біля дверей у коридорі B чути голос Клари.',
        warning: 'Клара провела новенького до 406-ї. Розпитаю її на посту.',
        first: 'Марко з моєї роти. Дозволив зайти до 406-ї. Спершу постукати.',
        space: 'Марко попросив вийти. Дам йому спокій. Зайду до Клари на пост.',
        paper: 'Марко залишив «Вечірні вісті» на лавці в коридорі B. Просив принести.',
        carrying: 'Газета в мене. Віднесу її Маркові в 406-ту.',
        friends: 'Останнє слово вгадали разом. Марко в 406-й хоче щось розповісти.',
        bench: 'Марко чекає на нашій лавці біля вікна в коридорі B.',
        issue: 'Договорилися про ще один кросворд. Свіжий номер має бути в Клари.',
        missing: 'Новий номер для нас двох. Занесу в 406-ту.',
        asking: 'У 406-й ні речей, ні Марка. Спитаю Клару, куди він подівся.',
        gone: 'Марко зник. Клара нічого не сказала. Газета на його ліжку. Вертикалі я залишив йому.'
    };

    // Use the same nurse, reply controls and save boundary as the other visits.
    const visits = {
        warning: {
            ask: 'Кларо, кого ти провела в 406-ту?',
            lines: {
                marko: ['quiet', 'Його звати Марко. Так, із твоєї третьої роти. Я спитала, чи можна до нього зайти. Каже, на хвилинку.', [
                    ['Він мене впізнав?', 'caution'], ['Може, краще завтра?', 'later']
                ]],
                later: ['quiet', 'Як тобі зручно. Тільки пам’ятай, він може передумати. І ти теж.', [
                    ['Як мені з ним заговорити?', 'caution']
                ]],
                caution: ['quiet', 'Спитай його самого. Тільки обережно. Він часом губиться, його охоплює паніка. Постукай. Якщо попросить вийти, не наполягай.', [
                    ['Добре. Постукаю в 406-ту.', 'markoDone']
                ]]
            }
        },
        space: {
            ask: 'Він виставив мене за двері.',
            lines: {
                marko: ['quiet', 'А я щойно від нього. Знаєш, що він спитав? Чи ти ще тут.', [
                    ['А що йому потрібно?', 'favour']
                ]],
                favour: ['quiet', 'На лавці біля вікна в коридорі B лишилася його газета. Просив саме тебе її принести. Каже, у вас там якесь слово не сходиться.', [
                    ['Гаразд, гляну на лавці.', 'markoDone']
                ]]
            }
        },
        issue: {
            ask: 'Кларо, є свіжі «Вечірні вісті»?',
            lines: {
                marko: ['quiet', 'Ви й сьогодні разом? Тримай. Цього разу я навіть у кросворд не зазирала.', [
                    ['Дякую. Віднесу Маркові в 406-ту.', 'markoDone']
                ]]
            }
        },
        asking: {
            ask: 'Де Марко? У 406-й порожньо.',
            lines: {
                marko: ['quiet', '…', [
                    ['Його виписали? Перевели?', 'silence']
                ]],
                silence: ['quiet', 'Мені нічого тобі сказати.', [
                    ['Кларо, я ж можу хоча б передати йому газету?', 'noAnswer']
                ]],
                noAnswer: ['quiet', 'Залиш її там.', [
                    ['Вона вже там.', 'markoDone']
                ]]
            }
        }
    };
    function klara(stage, commit) {
        // Before the first sighting, retain the original conversation over tea.
        if (!stage || stage.step === 'arrival') return null;
        const visit = visits[stage.step];
        return visit ? {...visit, save: () => commit(stage.step)} : {};
    }

    function scenes(name) {
        return {
            arrival: ['Клара', 'Зачекай. Дай нам пройти, будь ласка.', [
                ['Це він? З моєї роти?', 'escort']
            ]],
            escort: ['Клара', 'Тихіше. Зараз до нього не можна. Я проведу його в 406-ту. Зайди до мене на пост, там поговоримо.', [
                ['Відступити й пропустити їх', 'end']
            ]],
            first: ['Марко', 'Ну? Що там іще?', [
                ['Я теж із третьої. Пам’ятаєш мене?', 'angry'],
                ['Клара сказала, можна зайти.', 'boundary']
            ]],
            angry: ['Марко', 'Знову! Скільки можна пхати мені під ніс фотографії й питати, кого я пам’ятаю? Вийди. І двері зачини.', [
                ['Вибач. Зачиню тихо.', 'end']
            ]],
            boundary: ['Марко', 'Ну то з Кларою й балакай. З мене на сьогодні досить. Двері за собою зачини.', [
                ['Гаразд. Я за дверима.', 'end']
            ]],
            carrying: ['Марко', 'О, знайшлася. Дякую. Слухай… я тоді нагримав на тебе. Вибач.', [
                ['Можна я сяду?', 'sit'], ['Якщо хочеш, я піду.', 'stay']
            ]],
            stay: ['Марко', 'Ні, побудь трохи. Я ж Клару сам попросив. Хотів поговорити, а тепер язик не повертається.', [
                ['Я слухаю.', 'sit']
            ]],
            sit: ['Марко', 'Сідай. Після поранення в мене цілі тижні з пам’яті випали. А ще панічні атаки. Клацне замок, і я знов у тій машині.', [
                ['Двері залишити відчиненими?', 'door'], ['Можемо просто посидіти.', 'quiet']
            ]],
            door: ['Марко', 'Так, дякую. Дивись, тут одне слово лишилося. Допоможеш?', [
                ['Розгорнути газету', 'puzzle']
            ]],
            quiet: ['Марко', 'Оце добре… А можна я поки допишу? Тут одне слово ніяк.', [
                ['Гляньмо разом.', 'puzzle']
            ]],
            friends: ['Марко', 'Дірка! Точно. Слухай, а ми ж і в роті завжди з останнього слова починали.', [
                ['Ти мене впізнав?', 'recall']
            ]],
            recall: ['Марко', (name ? '«' + name + '». ' : '') + 'По голосу. Пам’ятаєш наші наряди? Ти мені — по горизонталі, я тобі — по вертикалі. Імені твого я й тоді не знав.', [
                ['А я наших чергувань зовсім не пам’ятаю.', 'window']
            ]],
            window: ['Марко', 'То ходімо до вікна в коридор B. Там є лавка на двох. Дещо нагадаю.', [
                ['Зустрінемось біля вікна.', 'end']
            ]],
            bench: ['Марко', 'Сідай. Ще один спогад для тебе. У нас із тобою був знак на випадок, коли світло гасло.', [
                ['Покажеш?', 'signal']
            ]],
            signal: ['Марко', 'Олівцем по кухлю. Двічі швидко, пауза — і ще раз. Щоб я в темряві знав, що ти поруч.', [
                ['Тук-тук… тук.', 'knock'], ['Я й тепер іноді боюся темряви.', 'fear']
            ]],
            knock: ['Марко', 'Отак. А я тобі відповідав. Тук-тук… тук. Тепер, як почуєш уночі, знатимеш, що я тут.', [
                ['А якщо я не відповім?', 'wake']
            ]],
            fear: ['Марко', 'То стукай у стіну. Я відповім. Хоч о третій ночі. Домовились?', [
                ['Домовились. А якщо я просплю?', 'wake']
            ]],
            wake: ['Марко', 'То вранці прийду будити. Я ж не дам тобі проспати сніданок. Кажуть, будуть бублики.', [
                ['Чи тільки дірки від них?', 'tomorrow']
            ]],
            tomorrow: ['Марко', 'Уже третя газета за тиждень, а ти досі мені вертикалі лишаєш. Зайдеш до Клари по свіжий номер? З мене чай і два олівці.', [
                ['Звісно, друже. Як завжди.', 'end']
            ]],
            missing: ['Палата 406', 'Тук-тук… тук. Ніхто не відповідає. Ліжко застелене точнісінько так, як ми з Кларою залишили його до приїзду Марка.', [
                ['Залишити газету на ліжку', 'left']
            ]],
            left: ['Палата 406', 'По вертикалі — жодної літери.', [
                ['Треба спитати Клару.', 'end']
            ]]
        };
    }
    function node(tag, css, text) {
        const el = document.createElement(tag);
        el.className = css;
        if (text) el.textContent = text;
        return el;
    }
    function actor(parent, pose, css) {
        const img = node('img', css);
        img.src = images + pose + '.webp';
        img.alt = 'Марко';
        img.draggable = false;
        parent.append(img);
    }
    const failed = 'Не вдалося зберегти. Спробуй ще раз.';
    function talk(scene, step, nickname, commit, refresh) {
        if (document.getElementById('marko-dialogue')) return;
        const pages = scenes(nickname);
        if (step === 'bench') new Image().src = 'assets/quest-living/marko/knock.webp';
        const dialog = node('dialog', 'kl-stage');
        dialog.id = 'marko-dialogue';
        dialog.lang = 'uk';
        dialog.dataset.visit = step;
        dialog.setAttribute('aria-label', 'Олівцем · Палата 406');
        const stage = node('section', 'kl-scene');
        const warning = node('p', 'kl-warning');
        warning.setAttribute('role', 'alert');
        const close = node('button', 'kl-close', '×');
        close.setAttribute('aria-label', 'Перервати розмову');
        close.addEventListener('click', () => dialog.close());
        dialog.append(stage, close, warning);
        dialog.addEventListener('keydown', event => {
            event.stopPropagation();
            if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
        });
        let changed = false;
        dialog.addEventListener('close', () => {
            dialog.remove();
            if (changed) refresh();
            else if (step === 'missing') scene.querySelector('.mk-paper')?.remove();
        }, {once:true});
        function complete() {
            if (!commit(step)) {
                warning.textContent = failed;
                return false;
            }
            warning.textContent = '';
            changed = true;
            if (step === 'carrying') {
                step = 'friends';
                show(step);
            } else dialog.close();
        }
        function show(key) {
            if (key === 'end') return complete();
            dialog.dataset.beat = key;
            stage.replaceChildren();
            if (key === 'left') placePaper(scene, true);
            if (key === 'puzzle') {
                stage.append(root.PalataCrossword.create(complete));
            } else {
                const [who, line, choices] = pages[key];
                if (who === 'Марко' && !['signal','knock','fear'].includes(key)) {
                    const atEase = step === 'friends' || step === 'bench';
                    actor(stage, atEase ? 'friend' : 'base', 'mk-portrait ' + (atEase ? 'mk-warm' : 'mk-tense'));
                }
                const talk = node('div', 'kl-talk');
                const answers = node('div', 'kl-answers');
                const speech = node('p', 'kl-line', line);
                speech.id = 'marko-speech';
                speech.setAttribute('aria-live', 'polite');
                for (const [label, next] of choices) {
                    const answer = node('button', 'kl-answer', label);
                    answer.dataset.markoNext = next;
                    answer.setAttribute('aria-describedby', speech.id);
                    answer.addEventListener('click', () => show(next));
                    answers.append(answer);
                }
                talk.append(node('h2', 'kl-name', who), speech);
                if (key === 'signal' || key === 'knock') {
                    const rhythm = node('div', 'mk-rhythm');
                    for (const word of ['Тук, ', 'тук… ', 'тук.']) rhythm.append(node('i', '', word));
                    talk.append(rhythm);
                }
                talk.append(answers);
                if (key === 'tomorrow') talk.prepend(node('p','mk-time','Та сама лавка · за кілька днів'));
                stage.append(talk);
            }
            if (dialog.open) stage.querySelector('button')?.focus({preventScroll:true});
        }
        document.body.append(dialog);
        show(step);
        dialog.showModal();
    }

    function placePaper(scene, fresh) {
        const prop = node('div', 'mk-paper');
        prop.append(root.PalataCrossword.paper(fresh));
        scene.append(prop);
    }
    function room(scene, id, step, name, commit, refresh) {
        const hall = id === 'B';
        const visit = hall ? step : 'ward';
        const waiting = ['warning','first','space','paper','carrying','friends','issue'].includes(step);
        const label = hall ? {
            arrival:'Підійти до Клари', paper:'Взяти газету', bench:'Сісти поруч'
        }[step] : {
            first:'Постукати', carrying:'Віддати газету', friends:'Договорити', missing:'Оглянути ліжко'
        }[step];
        scene.dataset.marko = visit;
        if (hall && step === 'arrival') {
            actor(scene, 'base', 'mk-man');
            scene.append(node('div', 'mk-nurse'));
        } else if (hall && step === 'bench') {
            actor(scene, 'bench', 'mk-sitting');
        } else if (!hall && waiting) {
            actor(scene, 'base', 'mk-man');
        }
        if (hall ? step === 'paper' : ['asking','gone'].includes(step)) {
            placePaper(scene, !hall);
        }
        if (!label) return;
        const target = node('button', 'round-target mk-target');
        target.type = 'button';
        target.dataset.markoTarget = step;
        target.setAttribute('aria-label', label);
        if (step !== 'paper') target.setAttribute('aria-haspopup','dialog');
        target.append(node('span', 'round-label', label));
        target.addEventListener('click', () => {
            if (step !== 'paper') return talk(scene, step, name, commit, refresh);
            if (!commit(step)) {
                const error = node('div', 'mk-error', failed);
                error.setAttribute('role','alert');
                scene.querySelector('.mk-error')?.remove();
                scene.append(error);
                return;
            }
            refresh();
        });
        scene.append(target);
    }
    root.PalataMarko = Object.freeze({room, klara, note:step => notes[step]});
})(window);
