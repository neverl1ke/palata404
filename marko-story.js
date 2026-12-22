/* «Олівцем». Dialogue pages are local to one conversation. The quest engine
   confirms each hand-off, including the last word, before the scene changes. */
(function (root) {
    'use strict';
    const images = {
        arrival:'assets/quest-living/marko/arrival.webp?v=4',
        base:'assets/quest-living/marko/base.webp?v=2',
        panic:'assets/quest-living/marko/panic.webp?v=2',
        friend:'assets/quest-living/marko/friend.webp?v=2',
        bench:'assets/quest-living/marko/bench.webp?v=2',
        knock:'assets/quest-living/marko/knock.webp?v=2',
        window:'assets/quest-living/marko/window.webp'
    };
    // Warm only the upcoming cut, while the player is still on the plan.
    function preload({step, room}, destination) {
        if (room !== destination) return;
        const poses = {
            arrival:['arrival'], first:['base','panic'], carrying:['base','friend'],
            bench:['base','bench','knock'], seat:['bench','knock'], signal:['bench','knock'],
            second:['base','friend'], friends:['friend'], reply:['friend'], walk:['base','window'], trust:['base']
        };
        for (const pose of poses[step] || []) {
            const image = new Image();
            image.src = images[pose];
            image.decode().catch(() => {}); // A failed preload must not block navigation.
        }
    }

    const notes = {
        arrival: 'Біля дверей у коридорі B чути голос Клари.',
        warning: 'Клара провела новенького до 406-ї. Розпитаю її на посту.',
        first: 'Марко дозволив зазирнути до 406-ї. Спершу постукаю.',
        space: 'Маркові стало зле. Треба покликати Клару на посту.',
        paper: 'Візьму для Марка газету з кросвордом на лавці в коридорі B.',
        delivery: 'Тихенько залишу газету на тумбочці в 406-й.',
        pause: 'Газета в нього. Завтра спитаю на посту, як Марко.',
        carrying: 'Марко попросив мене зайти в 406-ту. Застряг на одному слові.',
        puzzle1: '406 · Наш перший кросворд. Марко вписав дві відповіді.',
        friends: '406 · Марко попросив залишитися ще трохи.',
        bench: 'Марко запропонував випити чаю біля вікна в коридорі B.',
        seat: 'Приберу газети з лавки в коридорі B, щоб Маркові було видно двері.',
        signal: 'Марко показує мені щось олівцем. Сяду поруч у коридорі B.',
        issue: 'На посту в Клари має бути новий випуск. Цього разу Марко чекає на мене.',
        second: 'Віднесу свіжий номер у 406-ту. Знову сядемо за кросворд.',
        puzzle2: '406 · Другий кросворд. Цей випуск Марко хоче залишити собі.',
        reply: '406 · Запитаю, навіщо Маркові ця газета.',
        walk: 'Пройдемося разом до кінця коридору B.',
        trust: 'Марко хоче поговорити наодинці. Зайду до нього в 406-ту.',
        tomorrow: 'Уранці заберу з лавки в коридорі B нашу газету.',
        missing: 'Новий випуск для нас двох. Занесу в 406-ту.',
        asking: 'У 406-й ні речей, ні Марка. Спитаю Клару, куди він подівся.',
        gone: 'Марко зник. Ніхто не каже, куди. Газета на його ліжку. Слова по вертикалі чекають на нього.'
    };
    function note(step, words) {
        if (step === 'puzzle1' || step === 'puzzle2') return notes[step] + ' Мої слова · ' + (words?.length || 0) + '/4';
        return notes[step];
    }

    // These conversations use the regular nurse station, including the return to the room.
    const visits = {
        warning: {
            ask: 'Кларо, це той хлопець із третьої роти?',
            lines: {
                marko: ['quiet', 'Так. Його звати Марко. Я запитала, чи хоче він когось бачити. Сказав, що можна зайти на хвилинку.', [
                    ['Може, він мене пам’ятає?', 'caution'], ['Як мені з ним заговорити?', 'later']
                ]],
                caution: ['quiet', 'Не знаю. У Марка теж великі прогалини в пам’яті. Якщо він тебе не впізнає, не намагайся нагадати все одразу.', [
                    ['Я просто привітаюсь.', 'later']
                ]],
                later: ['quiet', 'Постукай і залиш двері відчиненими. Іноді його раптово охоплює паніка. Якщо попросить вийти, вийди й поклич мене.', [
                    ['Добре. Піду в 406-ту.', 'markoDone']
                ]]
            }
        },
        space: {
            greeting: 'Що сталося? Я чула голос із 406-ї.',
            ask: 'Кларо, Маркові бракує повітря. Він попросив мене вийти.',
            lines: {
                marko: ['quiet', 'Я зараз до нього. Почекай тут, добре?', [
                    ['Зачекати на посту.', 'back']
                ]],
                back: ['quiet', 'Уже дихає рівніше. Йому дуже тяжко. По кілька ночей не спить, часом прокидається й не розуміє, де він.', [
                    ['Мені краще поки не заходити?', 'rest']
                ]],
                rest: ['quiet', 'Дай йому оговтатися. Про те, що було на службі, нехай сам заговорить, коли зможе.', [
                    ['А чим йому зараз можна допомогти?', 'paper']
                ]],
                paper: ['quiet', 'На заняттях йому порадили кросворди. Каже, рахує клітинки й потроху заспокоюється. На лавці в коридорі B є газета.', [
                    ['Залишу на тумбочці в 406-й. Тихенько.', 'markoDone']
                ]]
            }
        },
        pause: {
            greeting: 'Доброго ранку. Тебе тут уже питали.',
            ask: 'Марко? Як він сьогодні?',
            lines: {
                marko: ['quiet', 'Ще вдосвіта попросив підточити олівець. А щойно передав, що без тебе не впорається з кросвордом. Це він так запрошує в гості.', [
                    ['Зайду. Сподіваюся, там легкі слова.', 'markoDone']
                ]]
            }
        },
        issue: {
            ask: 'Кларо, у тебе є свіжий номер? Ми з Марком чекаємо.',
            lines: {
                marko: ['quiet', 'Тримай. А знаєш, він зранку взяв у мене два олівці. Один довго точив. Сказав, тобі незручно тим коротким.', [
                    ['А сам пише таким, що ледь у пальцях видно. Дякую!', 'markoDone']
                ]]
            }
        },
        asking: {
            greeting: 'Ти чогось шукаєш?',
            ask: 'Кларо, де Марко? У 406-й порожньо.',
            lines: {
                marko: ['quiet', '…', [
                    ['Його перевели? Ми домовилися сьогодні зустрітись.', 'silent']
                ]],
                silent: ['quiet', 'Я не можу тобі нічого сказати.', [
                    ['Якщо побачиш його, скажи, що газета на ліжку.', 'markoDone']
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
        const call = name ? '«' + name + '»' : '404';
        return {
            arrival: ['Клара', 'Почекай тут, будь ласка. Я проведу його до палати.', [
                ['Це до нас, у 406-ту?', 'hall']
            ]],
            hall: ['Клара', 'Так. Дай нам трохи часу. Зайдеш потім до мене на пост.', [
                ['Відійти, звільнити прохід.', 'end']
            ]],
            first: ['Марко', 'Хто там?.. Не зачиняй. Я просив, не зачиняй!', [
                ['Двері відчинені. Я відійду.', 'panic']
            ]],
            panic: ['Марко', 'Не можу… повітря… Вийди звідси! Геть!', [
                ['Вийти й покликати Клару.', 'end']
            ]],
            delivery: ['Палата 406', 'Марко ще на процедурах. Залишу газету там, де він її побачить.', [
                ['Покласти газету на тумбочку.', 'rest']
            ]],
            rest: ['Палата 406', 'Сторінка з кросвордом зверху. Олівець залишу поряд.', [
                ['Тихо вийти. Вранці зайти до Клари.', 'end']
            ]],
            carrying: ['Марко', 'Це від тебе газета?.. Повернувся з процедур, а вона вже тут. Я пів ночі над нею просидів.', [
                ['Можна сісти тут, збоку?', 'sit'],
                ['Хочеш, я почитаю вголос?', 'read']
            ]],
            read: ['Марко', 'Краще тихенько. У мене від голосів за стіною досі голова гуде.', [
                ['Тоді підсунь мені газету.', 'sit']
            ]],
            sit: ['Марко', 'Отут, ближче. Як збиваюсь, починаю рахувати клітинки спочатку. Два слова вже є. Решту удвох?', [
                ['Посунути стілець і взяти олівець.', 'end']
            ]],
            friends: ['Марко', 'Я тоді крикнув, а ти одразу за двері. Спасибі, що не ставиш питань. Як тебе звати?', [
                [name ? 'Мій позивний — ' + call + '. Можеш так і кликати.' : 'Я з 404-ї. Власного імені теж не пам’ятаю.', 'margin']
            ]],
            margin: ['Марко', 'Можна запишу на полі? Буває, ввечері говорив із людиною, а вранці дивлюсь на неї як уперше.', [
                ['Запиши. Я теж із третьої роти. Звідти мене й привезли сюди.', 'invite']
            ]],
            invite: ['Марко', 'Тоді й ти моє запиши. Марко. Як рознесуть чай, побудеш зі мною в коридорі? Там є лавка.', [
                ['Зустрінемося біля вікна.', 'end']
            ]],
            bench: ['Марко', 'Можеш прибрати газети з краю? Звідти видно двері. Коли хтось підходить ззаду, я…', [
                ['Авжеж. Я сяду з іншого боку.', 'end']
            ]],
            signal: ['Марко', 'Мені інколи і слова не вимовити. А самому сидіти ще гірше. Давай придумаємо знак?', [
                ['Як я зрозумію, що можна лишитись?', 'cup']
            ]],
            cup: ['Марко', 'Олівцем по кухлю. Двічі, а тоді ще раз. Це значить «посидь зі мною». Спробуй.', []],
            answer: ['Марко', 'Отак. І якщо тобі колись стане важко, просто постукай. Я теж почую.', [
                ['Давай ще трохи посидимо.', 'later']
            ]],
            later: ['Марко', 'Чай холодний уже… А можна й наступний номер разом? У середу Клара обіцяла принести свіжу газету.', [
                ['У середу зайду до неї на пост.', 'end']
            ]],
            second: ['Марко', 'О, ' + call + '! Підглянув, он на полі записано. Тримай довгий олівець. Короткий я вже під себе заточив.', [
                ['Розгорнути свіжий номер.', 'end']
            ]],
            reply: ['Марко', 'Я підкреслив дні, коли ми тут сиділи. Якщо прокидаюсь і не знаю, котрий зараз місяць, дивлюсь на дату вгорі.', [
                ['Можна я поруч із датою щось допишу?', 'write'],
                ['Залиш собі. Мені буде кому нагадати.', 'outside']
            ]],
            write: ['Марко', 'Давай. Тільки олівцем.', [
                ['Написати «Чай пити, поки гарячий».', 'outside']
            ]],
            outside: ['Марко', 'А тепер ходімо пройдемося. Вже кілька днів збираюся дійти аж до кінця коридору. Зі мною підеш?', [
                ['Певно. Ходімо потихеньку.', 'end']
            ]],
            walk: ['Марко', 'Зачекай… Знову той візок. Коли гримлять колеса, я на мить наче в іншому місці.', [
                ['Зупинимося тут. Я поруч.', 'window'],
                ['Хочеш, повернемося?', 'wait']
            ]],
            wait: ['Марко', 'Давай ще хвилинку. До вікна ж два кроки лишилося.', [
                ['Почекати й разом підійти до вікна.', 'window']
            ]],
            window: ['Марко', 'Коли таке стається, я шукаю очима щось знайоме. От як олівець у руці. А ти що бачиш? Покажи.', []],
            court: ['Марко', 'Баскетбольне кільце. Без сітки… У школі ми таке саме з дроту гнули. І м’яч увесь час за паркан летів.', [
                ['Тобі вже трохи легше?', 'yard']
            ]],
            flower: ['Марко', 'Герань. Бабуся такі на літо виносила на ґанок. А я м’ячем раз три горщики збив.', [
                ['Тобі вже трохи легше?', 'yard']
            ]],
            yard: ['Марко', 'Ага. Дякую. А ти чого ночами не спиш? Бачив, як у тебе під дверима світилося.', [
                ['Боюся заснути. Раптом зранку ще чогось не згадаю.', 'ourSign']
            ]],
            ourSign: ['Марко', 'Наступного разу стукай до мене. Двічі, а тоді ще раз. Хоч посидимо. Знаєш… я хочу дещо розказати. Тільки в палаті.', [
                ['Ходімо назад у 406-ту.', 'end']
            ]],
            trust: ['Марко', 'Дякую, що не розпитуєш про хлопців із третьої. Можна я сам? Тільки дай договорити.', [
                ['Я слухаю.', 'when']
            ]],
            when: ['Марко', 'Ти пам’ятаєш хоча б дату, коли тебе забрали звідти?', [
                ['Зачитати Маркові дату зі свого витягу.', 'company']
            ]],
            company: ['Марко', 'Он як… До твого батальйону я потрапив уже після того, як тебе перевели сюди. Ще кілька місяців служив у третій.', [
                ['Посунути стілець ближче.', 'memory']
            ]],
            memory: ['Марко', 'У мене фотографія була. Знаю, що це мої, а облич не впізнаю. Імен теж майже не лишилося.', [
                ['Я поруч. Не поспішай.', 'morning']
            ]],
            morning: ['Марко', 'А той ранок пам’ятаю до хвилини. Вся моя рота загинула в мене на очах. Я все лежав і чекав, що хтось озветься.', [
                ['Мовчки побути поруч.', 'captivity']
            ]],
            captivity: ['Марко', 'Потім мене взяли в полон. Там катували. Скільки я там пробув, знаю тільки з паперів… Досить на сьогодні.', [
                ['Добре. Мені залишитись?', 'stay']
            ]],
            stay: ['Марко', 'Так. У роті ми з тобою розминулися. А тут щоранку чекаю, коли ти прийдеш. Навіть коли не можу згадати позивний.', [
                ['Завтра зранку прийду з газетою, друже.', 'promise']
            ]],
            promise: ['Марко', 'Її зранку кладуть на нашу лавку. І по вертикалі мої. Домовились?', [
                ['Домовились.', 'end']
            ]],
            missing: ['Палата 406', 'Ліжко застелене. Немає ні олівців, ні газети з нашими іменами.', [
                ['Стукнути двічі, а тоді ще раз.', 'silence']
            ]],
            silence: ['Палата 406', 'У коридорі стихають колеса візка. Ніхто не відповідає.', [
                ['Залишити свіжий номер на ліжку.', 'left']
            ]],
            left: ['Палата 406', 'Поля чисті. По вертикалі — його.', [
                ['Запитати Клару на посту.', 'end']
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
        img.src = images[pose];
        img.alt = 'Марко';
        img.draggable = false;
        parent.append(img);
    }
    const failed = 'Не вдалося зберегти. Спробуй ще раз.';
    function talk(scene, step, nickname, commit, refresh, words) {
        if (document.getElementById('marko-dialogue')) return;
        const pages = scenes(nickname);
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
            else if (step === 'missing' || step === 'delivery') scene.querySelector('.mk-paper')?.remove();
        }, {once:true});
        // Each hand-off is saved before replacing the page. An unfinished issue
        // can be reopened directly without repeating the invitation.
        const nextPage = {carrying:'puzzle1', puzzle1:'friends', second:'puzzle2', puzzle2:'reply'};
        function complete() {
            if (!commit(step)) {
                warning.textContent = failed;
                return false;
            }
            warning.textContent = '';
            changed = true;
            if (nextPage[step]) {
                step = nextPage[step];
                show(step);
            } else dialog.close();
            return true;
        }
        function knock(talk) {
            const rhythm = node('div','mk-rhythm');
            rhythm.setAttribute('aria-live','polite');
            const cup = node('button','mk-cup');
            cup.type = 'button';
            cup.dataset.markoKnock = '';
            cup.setAttribute('aria-label','Стукнути олівцем по кухлю');
            cup.setAttribute('aria-describedby','marko-speech');
            let taps = 0;
            cup.addEventListener('click', () => {
                rhythm.append(node('i','',['Тук, ','тук… ','тук.'][taps]));
                cup.getAnimations().forEach(animation => animation.cancel());
                if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
                    cup.animate([{transform:'scale(.9)'},{transform:'scale(1)'}],{duration:220});
                if (++taps === 3) show('answer');
            });
            talk.append(rhythm);
            stage.append(cup);
        }
        function show(key) {
            if (key === 'end') return complete();
            dialog.dataset.beat = key;
            stage.replaceChildren();
            if (key === 'left' || key === 'rest') placePaper(scene, true);
            if (key === 'puzzle1' || key === 'puzzle2') {
                stage.append(root.PalataCrossword.create(complete, {
                    issue: key === 'puzzle1' ? 1 : 2,
                    solved: words,
                    onProgress: ids => commit(key, ids)
                }));
            } else {
                const [who, line, choices] = pages[key];
                const atWindow = step === 'walk' && key !== 'walk' && key !== 'wait';
                stage.classList.toggle('mk-by-window', atWindow);
                if (who === 'Марко' && step !== 'signal' && !atWindow) {
                    const pose = key === 'panic' ? 'panic' :
                        ['carrying','friends','second','reply'].includes(step) ? 'friend' : 'base';
                    actor(stage, pose, 'mk-portrait mk-' + pose);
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
                if (key === 'cup') knock(talk);
                if (key === 'window') {
                    for (const [object, label] of [['court','Показати на кільце у дворі'], ['flower','Показати на герань']]) {
                        const target = node('button', 'mk-point');
                        target.type = 'button';
                        target.dataset.markoNext = object;
                        target.setAttribute('aria-label',label);
                        target.setAttribute('aria-describedby',speech.id);
                        target.onclick = () => show(object);
                        stage.append(target);
                    }
                }
                if (key === 'answer' || key === 'silence') talk.append(node('div','mk-rhythm','Тук, тук… тук.'));
                talk.append(answers);
                const time = {carrying:'Наступного ранку', bench:'Після обіду', second:'За кілька днів · середа', missing:'Наступного ранку'};
                if (time[key]) talk.prepend(node('p','mk-time',time[key]));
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
    function room(scene, id, step, name, commit, refresh, words) {
        const hall = id === 'B';
        const label = hall ? {
            arrival:'Підійти до Клари', paper:'Взяти газету', bench:'Підійти до Марка',
            walk:'Пройтися разом', seat:'Звільнити місце', signal:'Сісти поруч', tomorrow:'Взяти свіжий номер'
        }[step] : {
            first:'Постукати', delivery:'Залишити газету', carrying:'Сісти поруч',
            puzzle1:'Продовжити кросворд', friends:'Договорити', second:'Дістати газету',
            puzzle2:'Продовжити кросворд', reply:'Вислухати Марка', trust:'Поговорити наодинці', missing:'Оглянути ліжко'
        }[step];
        scene.dataset.marko = hall ? step : 'ward';
        scene.dataset.visit = step;
        if (hall) {
            if (step === 'arrival') {
                // The escort and its cast shadows are painted in the same perspective as the corridor.
                const painting = scene.querySelector('.scene-painting');
                painting.src = images.arrival;
                painting.alt = 'Біля дверей у коридорі Клара підтримує Марка правою рукою за спину.';
            }
            if (step === 'bench' || step === 'seat' || step === 'walk') actor(scene, 'base', 'mk-man');
            if (step === 'signal') actor(scene, 'bench', 'mk-sitting');
            if (['bench','seat','paper','tomorrow'].includes(step)) placePaper(scene, step !== 'seat' && step !== 'bench');
        } else {
            if (['first','carrying','puzzle1','friends','issue','second','puzzle2','reply','trust'].includes(step))
                actor(scene, 'base', 'mk-man');
            if (['pause','carrying','asking','gone'].includes(step)) placePaper(scene, step !== 'carrying');
        }
        if (!label) return;
        const direct = ['paper','seat','tomorrow'].includes(step);
        const target = node('button', 'round-target mk-target');
        target.type = 'button';
        target.dataset.markoTarget = step;
        target.setAttribute('aria-label', label);
        if (!direct) target.setAttribute('aria-haspopup','dialog');
        target.append(node('span', 'round-label', label));
        target.addEventListener('click', () => {
            if (!direct) return talk(scene, step, name, commit, refresh, words);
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
    root.PalataMarko = Object.freeze({room, klara, note, preload});
})(window);
