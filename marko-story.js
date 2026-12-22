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
        knock:'assets/quest-living/marko/knock.webp?v=3',
        window:'assets/quest-living/marko/window.webp?v=2',
        ward:'assets/quest-living/marko/ward.webp',
        tea:'assets/quest-living/marko/tea.webp',
        dazed:'assets/quest-living/marko/dazed.webp',
        empty:'assets/quest-living/marko/empty.webp',
        doctor:'assets/floor10-approved/doctor/Sprite_Normal.png'
    };
    const occupied = new Set(['first','carrying','puzzle1','friends','dazed','tea','ease','issue',
        'second','puzzle2','reply','trust','tomorrow','lastPaper','puzzle3','puzzled','askWord','bargain','errand','answer','medical']);
    // Warm only the upcoming cut, while the player is still on the plan.
    function preload({step, room}, destination) {
        if (room !== destination && destination !== 'ward406') return;
        const poses = {
            arrival:['arrival'], dazed:['dazed'], first:['base','panic'], carrying:['base','friend'],
            bench:['base','bench','knock'], seat:['bench','knock'], signal:['bench','knock'],
            second:['base','friend'], friends:['friend'], reply:['friend'], walk:['base','window'], trust:['base']
        };
        const upcoming = destination === 'ward406' ? ['empty', ...(occupied.has(step) ? ['ward'] : [])] : [];
        for (const pose of [...upcoming, ...(poses[step] || [])]) {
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
        missed: 'Після сніданку Марко чекає на мене біля лавки в коридорі B.',
        where: 'Марко не прийшов на зустріч. Запитаю на посту, чи Клара його бачила.',
        absence: 'Сьогодні Марка не буде. Залишу йому на лавці в коридорі B записку й зайду завтра.',
        dazed: 'Наступний ранок. Перевірю, як Марко після вчорашнього огляду. Палата 406.',
        tea: 'Дам Маркові трохи часу. Піду по чай до візка в коридорі B.',
        ease: 'Уже по обіді. Занесу Маркові в 406-ту чай і посиджу поряд.',
        issue: 'На посту в Клари має бути новий випуск. Цього разу Марко чекає на мене.',
        second: 'Віднесу свіжий номер у 406-ту. Знову сядемо за кросворд.',
        puzzle2: '406 · Другий кросворд. Цей випуск Марко хоче залишити собі.',
        reply: '406 · Запитаю, навіщо Маркові ця газета.',
        walk: 'Пройдемося разом до кінця коридору B.',
        trust: 'Марко хоче поговорити наодинці. Зайду до нього в 406-ту.',
        tomorrow: 'Уранці заберу з лавки в коридорі B нашу газету.',
        lastPaper: 'Ми з Марком домовились розгадати №26 разом. Занесу газету в 406-ту.',
        puzzle3: '406 · Газета №26. Марко вже вписав перше слово.',
        puzzled: '406 · Залишилося одне слово. Обговоримо його з Марком.',
        askWord: 'Вісім літер. Може, Клара на посту допоможе розгадати останнє слово?',
        bargain: 'Клара порадила показати газету черговому лікарю в його кабінеті.',
        errand: 'Ординаторська · У лотку на столі знайду маршрутний лист візка №2 за ранкову зміну.',
        answer: 'Віднесу ранковий лист візка №2 черговому лікарю. Він обіцяв назвати слово.',
        medical: 'У кабінеті лікаря впишу останнє слово в №26.',
        missing: 'Повернуся в 406-ту з газетою. Марко чекає.',
        asking: 'У 406-й немає Марка. Спитаю Клару, куди він подівся.',
        gone: 'Марко зник. Ніхто не каже, куди. На ліжку в 406-й лежить наша газета.'
    };
    function note(step, words) {
        if (step === 'puzzle1' || step === 'puzzle2') return notes[step] + ' Мої слова · ' + (words?.length || 0) + '/4';
        if (step === 'puzzle3' || step === 'medical') return notes[step] + ' Разом · ' + (words?.length || 0) + '/5';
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
        where: {
            greeting: 'Ти вже вдруге повз пост проходиш. Когось виглядаєш?',
            ask: 'Ми з Марком домовились зустрітись. Ти його не бачила?',
            lines: {
                marko: ['quiet', 'Черговий лікар ще зранку забрав його на огляд. Марка сьогодні вже не буде.', [
                    ['Можна хоч спитати в лікаря, як він?', 'office']
                ]],
                office: ['quiet', 'Кабінет зачинений до завтра. Марко перед виходом просив передати тобі два слова. «Чай охолоне».', [
                    ['Залишу на лавці записку «Не пий холодного». Передаси?', 'passNote']
                ]],
                passNote: ['quiet', 'Передам. Іди відпочинь. Побачитеся завтра.', [
                    ['Добре. Ще хвилинку на лавці — і до себе.', 'markoDone']
                ]]
            }
        },
        issue: {
            greeting: 'Як там ви двоє? Мені здається, Маркові сьогодні трохи легше.',
            ask: 'Кларо, у тебе є свіжий номер? Ми з Марком чекаємо.',
            lines: {
                marko: ['quiet', 'Тримай. А знаєш, він зранку взяв у мене два олівці. Один довго точив. Сказав, тобі незручно тим коротким.', [
                    ['А сам пише таким, що ледь у пальцях видно. Дякую!', 'markoDone']
                ]]
            }
        },
        askWord: {
            greeting: 'Знову олівець зламався?',
            ask: 'Кларо, ми з Марком застрягли. Як зветься переживання минулого так, ніби воно відбувається зараз?',
            lines: {
                marko: ['quiet', 'А скільки літер? Вісім? Ні, не знаю. Я б тільки навгад сказала.', [
                    ['Марко так хоче дописати цей номер. Хто може знати?', 'refer']
                ]],
                refer: ['quiet', 'Черговий лікар точно знає. Він колись вів цей курс. Застань його в кабінеті до обходу.', [
                    ['Візьму газету з собою.', 'markoDone']
                ]]
            }
        },
        asking: {
            greeting: 'Ти чогось шукаєш?',
            ask: 'Кларо, де Марко? У 406-й порожньо.',
            lines: {
                marko: ['quiet', '…', [
                    ['Його знову забрав лікар? Він повернеться завтра?', 'silent']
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
            heard: ['Марко', 'Отак. І якщо тобі колись стане важко, просто постукай. Я теж почую.', [
                ['Давай ще трохи посидимо.', 'later']
            ]],
            later: ['Марко', 'Чай холодний уже… Завтра іще по кухлю? Одразу після сніданку, на цій лавці. Я місце притримаю.', [
                ['Домовились. До завтра, Марку.', 'end']
            ]],
            missed: ['Коридор B', 'З їдальні вже вивезли посуд. На лавці нікого. Мабуть, розминулись.', [
                ['Сісти й трохи зачекати.', 'noShow']
            ]],
            noShow: ['Коридор B', 'За стіною пробило одинадцяту. Марко так і не прийшов.', [
                ['Спитаю в Клари, де він.', 'end']
            ]],
            dazed: ['Марко', 'Не зачиняй! Там хтось є… Я ж тільки на хвилину вийшов. Ми зараз куди? Це ще ранок?', [
                ['Ми в 406-й. Ранок. Вівторок. Двері відчинені.', 'lost']
            ]],
            lost: ['Марко', 'Вівторок?.. Ні. Лікар сказав… Я не можу зібрати докупи. В голові гуде. Можна зараз тихо?', [
                ['Звісно. Піду по чай. Повернуся по обіді, добре?', 'nod']
            ]],
            nod: ['Марко', 'Ага. Тільки як прийдеш… постукай, як ми домовлялись.', [
                ['Тихо вийти. Дати Маркові час до обіду.', 'end']
            ]],
            ease: ['Палата 406', 'За дверима тихо. Обидва кухлі ще теплі.', [
                ['Постукати двічі, а тоді ще раз.', 'recognise']
            ]],
            recognise: ['Марко', 'Заходь. Я трохи поспав. Зараз ясніше. Клара принесла з лавки твою записку. «Не пий холодного».', [
                ['А ти все одно почекаєш, поки охолоне?', 'teaTime']
            ]],
            teaTime: ['Марко', 'Аякже. Я вже й день у календарі відмітив. Завтра середа, буде свіжий номер. Зайдеш по нього до Клари?', [
                ['Зранку заберу. А поки просто посидимо.', 'end']
            ]],
            second: ['Марко', 'О, ' + call + '! Підглянув, он на полі записано. Тримай довгий олівець. Короткий я вже під себе заточив.', [
                ['Розгорнути свіжий номер.', 'end']
            ]],
            reply: ['Марко', 'Я обвів день угорі. Середа. Буває, прокинусь і ніяк не згадаю, який сьогодні день. Тепер знатиму, куди глянути.', [
                ['Можна я теж щось допишу на полі?', 'write'],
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
            court: ['Марко', 'Он яке маленьке кільце з десятого… У школі ми таке саме з дроту гнули. І м’яч увесь час за паркан летів.', [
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
            promise: ['Марко', 'Її зранку кладуть на нашу лавку. Тільки перше слово моє. Домовились?', [
                ['Домовились.', 'end']
            ]],
            lastPaper: ['Марко', 'Дай-но олівець… «Дзеркало». Одне є. По вертикалі тепер удвох?', [
                ['Підсунути стілець до ліжка.', 'end']
            ]],
            puzzled: ['Марко', 'Минуле переживаєш, наче воно тут, зараз… Вісім літер. Що це за слово таке? Мабуть, медичне.', [
                ['Не знаю. Давай залишимо ці клітинки порожніми?', 'lastClue']
            ]],
            lastClue: ['Марко', 'Мені хоч раз хочеться до кінця. Слухай, спитаєш для мене? Ти ж на пост ідеш.', [
                ['Запитаю в Клари. Почекай, я з газетою повернусь.', 'end']
            ]],
            bargain: ['Черговий лікар', 'Кросворд? За дверима черга, а тобі, бачу, зовсім нічим зайнятися. Словника в бібліотеці не знайшлося?', [
                ['Ви тільки гляньте. Одне слово. Це для мого друга з 406-ї.', 'deal']
            ]],
            deal: ['Черговий лікар', 'З 406-ї… Гаразд. Принесеш мені з ординаторської маршрутний лист другого візка за ранок, тоді й отримаєш відповідь.', [
                ['Де його шукати?', 'tray']
            ]],
            tray: ['Черговий лікар', 'У лотку на столі. Без нього не закрию зміну. Візок номер два, ранкова зміна. Сподіваюся, з цифрами ти даєш собі раду.', [
                ['Піду до ординаторської.', 'end']
            ]],
            errand: ['Ординаторська', 'У лотку три маршрутні листи. Лікар просив ранкову зміну, візок №2.', [
                ['Візок №2', 'wrong'], ['Візок №1', 'wrong'], ['Візок №2', 'found']
            ]],
            found: ['Ординаторська', 'Візок №2. Штамп ранкової зміни. Ось і підпис чергового.', [
                ['Взяти маршрутний лист візка №2.', 'end']
            ]],
            answer: ['Черговий лікар', 'Другий, ранкова. Ну хоч це правильно. Давай сюди свою газету.', [
                ['Ось останнє. Вісім літер.', 'term']
            ]],
            term: ['Черговий лікар', 'Екмнезія. Людина переживає подію з минулого так, ніби все діється цієї миті. Пиши, поки не забулося.', [
                ['Вписати слово в газету.', 'end']
            ]],
            missing: ['Палата 406', 'Марку, вийшло! Слово… Ліжко застелене. Ні халата, ні олівців. Навіть газети з нашими іменами немає.', [
                ['Стукнути двічі, а тоді ще раз.', 'silence']
            ]],
            silence: ['Палата 406', 'У коридорі стихають колеса візка. Ніхто не відповідає.', [
                ['Залишити нашу газету на ліжку.', 'left']
            ]],
            left: ['Палата 406', 'На полі допишу олівцем «Наступного разу по вертикалі — твої».', [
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
    function actor(parent, pose, css, alt = 'Марко') {
        const img = node('img', css);
        img.src = images[pose];
        img.alt = alt;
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
        const nextPage = {carrying:'puzzle1', puzzle1:'friends', second:'puzzle2', puzzle2:'reply',
            lastPaper:'puzzle3', puzzle3:'puzzled', answer:'medical'};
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
                if (++taps === 3) show('heard');
            });
            talk.append(rhythm);
            stage.append(cup);
        }
        function routeSlips(speech) {
            const tray = node('div', 'mk-slips');
            for (const [i, [label, next]] of pages.errand[2].entries()) {
                const slip = node('button', 'mk-slip');
                slip.type = 'button';
                slip.dataset.markoNext = next;
                slip.append(node('small','','МАРШРУТНИЙ ЛИСТ'), node('strong','',label),
                    node('span','', i === 0 ? 'Вечірня' : 'Ранкова'), node('i','','Зміна · 10 поверх'));
                slip.addEventListener('click', () => {
                    if (next === 'found') return show(next);
                    speech.textContent = i === 0 ? 'Це другий візок, але зміна вечірня. Потрібна ранкова.' :
                        'Зміна ранкова, але це перший візок. Лікар просив другий.';
                });
                tray.append(slip);
            }
            stage.append(tray);
        }
        function show(key) {
            if (key === 'end') return complete();
            dialog.dataset.beat = key;
            stage.replaceChildren();
            if (key === 'left' || key === 'rest') placePaper(scene, true, key === 'left' ? 3 : 1, key === 'left');
            const issue = {puzzle1:1,puzzle2:2,puzzle3:3,medical:3}[key];
            if (issue) {
                stage.append(root.PalataCrossword.create(complete, {
                    issue, medical: key === 'medical',
                    solved: words,
                    onProgress: ids => {
                        if (!commit(key, ids)) return false;
                        // Refresh the room target even after closing a resumed puzzle with ×.
                        changed = true;
                        return true;
                    }
                }));
            } else {
                const [who, line, choices] = pages[key];
                const atWindow = step === 'walk' && key !== 'walk' && key !== 'wait';
                stage.classList.toggle('mk-by-window', atWindow);
                if (who === 'Марко' && step !== 'signal' && step !== 'dazed' && !atWindow) {
                    const pose = key === 'panic' ? 'panic' :
                        ['carrying','friends','second','reply','ease','lastPaper','puzzled'].includes(step) ? 'friend' : 'base';
                    actor(stage, pose, 'mk-portrait mk-' + pose);
                }
                if (who === 'Черговий лікар') actor(stage, 'doctor', 'mk-portrait mk-physician', 'Черговий лікар');
                const talk = node('div', 'kl-talk');
                const answers = node('div', 'kl-answers');
                const speech = node('p', 'kl-line', line);
                speech.id = 'marko-speech';
                speech.setAttribute('aria-live', 'polite');
                if (key === 'errand') routeSlips(speech);
                else for (const [label, next] of choices) {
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
                if (key === 'heard' || key === 'silence' || key === 'recognise') talk.append(node('div','mk-rhythm','Тук, тук… тук.'));
                talk.append(answers);
                const time = {carrying:'Наступного ранку', bench:'Після обіду', missed:'Понеділок · після сніданку',
                    dazed:'Вівторок · ранок', ease:'Після обіду', second:'Середа', lastPaper:'Наступного ранку'};
                if (time[key]) talk.prepend(node('p','mk-time',time[key]));
                stage.append(talk);
            }
            if (dialog.open) stage.querySelector('button')?.focus({preventScroll:true});
        }
        document.body.append(dialog);
        show(step);
        dialog.showModal();
    }

    function placePaper(scene, fresh, issue = 1, completed = false) {
        const prop = node('div', 'mk-paper');
        prop.append(root.PalataCrossword.paper(fresh,issue,completed));
        scene.append(prop);
    }
    function room(scene, id, {step, room: destination}, name, commit, refresh, words) {
        const hall = id === 'B';
        const label = {
            missed:'Чекати на Марка', absence:'Залишити записку до ранку', tea:'Взяти чай для двох',
            dazed:'Постукати в 406-ту', ease:'Занести чай',
            lastPaper:'Розгорнути №26', puzzle3:'Продовжити кросворд', puzzled:'Звірити останнє слово',
            bargain:'Запитати про слово', errand:'Звірити маршрутні листи',
            answer:'Віддати лист', medical:'Дописати №26',
            arrival:'Підійти до Клари', paper:'Взяти газету', bench:'Підійти до Марка',
            walk:'Пройтися разом', seat:'Звільнити місце', signal:'Сісти поруч', tomorrow:'Взяти свіжий номер',
            first:'Постукати', delivery:'Залишити газету', carrying:'Сісти поруч',
            puzzle1:'Продовжити кросворд', friends:'Договорити', second:'Дістати газету',
            puzzle2:'Продовжити кросворд', reply:'Вислухати Марка', trust:'Поговорити наодинці', missing:'Оглянути ліжко'
        }[step];
        scene.dataset.marko = hall ? step : id === 'ward406' ? 'ward' : id;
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
            if (step === 'tea') actor(scene, 'tea', 'mk-tea', 'Два кухлі гарячого чаю');
            if (step === 'absence') scene.append(node('span','mk-note','Не пий холодного'));
            if (['bench','seat','paper','tomorrow'].includes(step))
                placePaper(scene, step !== 'seat' && step !== 'bench', step === 'tomorrow' ? 3 : 1);
        } else if (id === 'ward406') {
            // Keep the same tenth-floor view when the dialogue moves into close-up.
            const backdrop = node('img','mk-ward');
            backdrop.src = images.empty;
            backdrop.alt = 'Палата 406 · за вікном дахи';
            scene.append(backdrop);
            if (occupied.has(step)) actor(scene, 'ward', 'mk-ward mk-occupied');
            if (step === 'pause' || step === 'carrying') placePaper(scene, step === 'pause');
            if (step === 'asking' || step === 'gone') placePaper(scene, true, 3, true);
        }
        if (!label || destination !== id) return;
        const direct = ['paper','seat','tomorrow','absence','tea'].includes(step);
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
