/* «Олівцем». Dialogue pages are local to one conversation. The quest engine
   confirms each hand-off, including the last word, before the scene changes. */
(function (root) {
    'use strict';
    const images = {
        arrival:'assets/quest-living/marko/arrival.webp?v=4',
        hall:'assets/quest-living/marko/hall.webp',
        waiting:'assets/quest-living/marko/waiting.webp',
        seated:'assets/quest-living/marko/seated.webp',
        alarm:'assets/quest-living/marko/alarm.webp',
        startled:'assets/quest-living/marko/startled.webp',
        crossword:'assets/quest-living/marko/crossword.webp',
        confide:'assets/quest-living/marko/confide.webp',
        leaf:'assets/quest-living/marko/leaf.webp',
        tape:'assets/quest-living/marko/collector-tape.webp',
        rotary:'assets/quest-living/marko/rotary.webp',
        edition:'assets/quest-living/marko/edition.webp',
        newsstand:'assets/quest-living/marko/newsstand.webp',
        night:'assets/quest-living/marko/night.webp',
        knock:'assets/quest-living/marko/knock.webp?v=4',
        window:'assets/quest-living/marko/window.webp?v=3',
        ward:'assets/quest-living/marko/ward.webp?v=2',
        tea:'assets/quest-living/marko/tea.webp',
        dazed:'assets/quest-living/marko/dazed.webp?v=2',
        empty:'assets/quest-living/marko/empty.webp?v=2',
        doctor:'assets/floor10-approved/doctor/Sprite_Normal.png'
    };
    // While the last clue is unanswered the player can drop in without moving
    // the main objective. Once the doctor speaks even a half-filled paper is too late.
    const visiting = new Set(['askWord','bargain','errand','dispatch','rounds','lights','callback','answer']);
    const occupied = new Set(['first','carrying','puzzle1','friends','dazed','tea','ease','issue',
        'second','puzzle2','reply','trust','tomorrow','lastPaper','puzzle3','puzzled', ...visiting]);
    const hallScene = step => step === 'signal' ? 'seated' :
        ['bench','seat','walk'].includes(step) ? 'waiting' : 'hall';
    // Warm only the upcoming cut, while the player is still on the plan.
    function preload({step, room}, destination) {
        if (room !== destination && destination !== 'ward406' && destination !== 'B') return;
        const poses = {
            arrival:['arrival'], dazed:['dazed'], first:['startled','alarm'], carrying:['crossword'],
            bench:['seated'], seat:['seated','knock'], signal:['knock'], rounds:['leaf'], overnight:['night'],
            errand:['tape'], lights:['rotary','leaf'], callback:['rotary','leaf'], paper:['edition','newsstand'], tomorrow:['edition','newsstand'],
            second:['crossword'], friends:['crossword'], reply:['crossword'], walk:['window'], trust:['confide']
        };
        const upcoming = destination === 'ward406' ? ['empty', ...(occupied.has(step) ? ['ward'] : [])] :
            destination === 'B' ? [hallScene(step)] : [];
        if (destination === 'ward406' && visiting.has(step)) upcoming.push('confide');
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
        seat: 'Перекладу газету з лавки на столик в коридорі B, щоб Маркові було видно двері.',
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
        errand: 'Ординаторська · Знайду магнітофон і перевірю, чи можна вірити даті на плівці.',
        dispatch: 'На плівці чути передзвін чвертей. Покажу лікарю замітку з №26.',
        rounds: 'Направлення до Фіксатора · спущуся сходами в 901 і зайду до кабінету 903.',
        lights: '9-й поверх · зайду до Метронома в залу 906 зі схемою з 903-ї.',
        callback: '9-й поверх · повернуся до телефону в 906-й і наберу номер за схемою з 903-ї.',
        answer: 'У слухавці я почув наш знак. Лікар чекає в кабінеті. Що йому сказати?',
        medical: 'У кабінеті лікаря допишу «ЕКМНЕЗІЯ» в №26.',
        missing: 'Повернуся в 406-ту з газетою. Марко чекає.',
        overnight: 'На посту вже нічна зміна. Переночую в 404-й і зранку розпитаю Клару.',
        asking: 'Новий день. Спитаю Клару на посту, куди подівся Марко.',
        gone: 'Хто залишив підпис на полі газети? Вона досі лежить на ліжку в 406-й.'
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
            greeting: 'Доброго ранку. Що з тобою? Ти наче всю ніч не спав.',
            ask: 'Кларо, куди перевели Марка? Я вчора зайшов у 406-ту, а там уже порожньо.',
            lines: {
                marko: ['quiet', 'Марка?.. Зачекай, я не розумію. Про кого ти?', [
                    ['Ти провела його до палати. Ми ще разом застеляли йому ліжко.', 'bed']
                ]],
                bed: ['quiet', 'Ліжко ми з тобою застелили. Але ж того дня так ніхто і не приїхав.', [
                    ['А газети? Ти йому два олівці дала. Довгий і короткий.', 'pencils']
                ]],
                pencils: ['quiet', 'Два олівці я дала тобі. Ти попросив, щоб один був про запас. Слухай, може, присядеш?', [
                    ['Я на хвилинку в 406-ту. Хочу дещо перечитати.', 'markoDone']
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

    function scenes(name, testimony) {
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
            paper: ['Вечірні вісті', 'Субота, 13 вересня. Пишуть, що годинник на ратуші зупинили. На кросворді хтось залишив олівець.', [
                ['Взяти №24 для Марка.', 'end']
            ]],
            tomorrow: ['Вечірні вісті', 'Четвер, 18 вересня. Над дахами знову чути дзвін. На кросворді лежить Марків червоний олівець.', [
                ['Забрати №26. Перше слово за Марком.', 'end']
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
            bench: ['Марко', 'Можеш перекласти газету з краю на столик? Звідти видно двері. Коли хтось підходить ззаду, я…', [
                ['Авжеж. Підкочу столик і сяду поруч.', 'end']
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
            court: ['Марко', 'З десятого поверху кільце завбільшки з обручку. А за корпусами… Глянь, скільки лісу. До самого обрію.', [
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
            lastPaper: ['Марко', 'Дай-но олівець… «Дзеркало». Одне є. Цього разу по вертикалі вдвох, а наступного я сам. Так і запишемо?', [
                ['Підсунути стілець до ліжка.', 'end']
            ]],
            puzzled: ['Марко', 'Минуле переживаєш, наче воно тут, зараз… Вісім літер. Що це за слово таке? Мабуть, медичне.', [
                ['Не знаю. Давай залишимо ці клітинки порожніми?', 'lastClue']
            ]],
            lastClue: ['Марко', 'Мені хоч раз хочеться до кінця. Слухай, спитаєш для мене? Ти ж на пост ідеш.', [
                ['Запитаю в Клари. Почекай, я з газетою повернусь.', 'end']
            ]],
            bargain: ['Черговий лікар', 'Я другу ніч без сну. А ти з кросвордом. Поклади газету… Стривай. Сьогоднішня?', [
                ['Так. Для друга з 406-ї шукаю одне слово.', 'deal']
            ]],
            deal: ['Черговий лікар', 'З 406-ї? На цьому поверсі зайняті всього дві палати. А на нічній лінії 406-ї я чую ще один голос.', [
                ['Хтось кликав на допомогу?', 'tray']
            ]],
            tray: ['Черговий лікар', 'Клара перевірила обидві палати. В ординаторській є запис. На котушці стоїть дата, коли лінію вимкнули. Перевір її. Тоді поговоримо про слово.', [
                ['Забрати газету й піти до магнітофона.', 'end']
            ]],
            found: ['Ординаторська', 'На котушці вівторок. А чверті на ратуші почали відбивати лише сьогодні. Ще раз прокручую початок. Двічі, пауза… і ще раз.', [
                ['Забрати котушку й показати лікарю замітку.', 'leave']
            ]],
            dispatch: ['Черговий лікар', 'Четвер… Отже, запис свіжий. Нічна лінія йде до центру реабілітації поверхом нижче. Звідти мені клялися, що телефон мовчить.', [
                ['То мені тепер на дев’ятий?', 'instructions']
            ]],
            instructions: ['Черговий лікар', 'У центрі працюють дві сестри. Віднеси котушку в 903-тю, там тебе направлять далі. З’ясуй, звідки дзвонили й хто відповів.', [
                ['А якщо на сходах зупинять?', 'pass']
            ]],
            pass: ['Черговий лікар', 'Покажеш моє направлення. Сходи в кінці секції C. Назад через 901-шу. І щоб про 406-ту в коридорі ні слова.', [
                ['Взяти направлення й котушку.', 'end']
            ]],
            rounds: ['Фіксатор', 'Не клади котушку на край. Я вже одну ловила. Ти від чергового? Мене тут Фіксатором кличуть. Допомагаю людям знову стати на ноги.', [
                ['Ви знаєте, як працює нічна лінія?', 'examine'],
                ['А чому саме Фіксатор?', 'hand']
            ]],
            hand: ['Фіксатор', 'Колись тримала за лікоть кожного, хто вчився ходити. А потім сестра показала, як важливо вчасно прибрати руку. Прізвисько лишилось.', [
                ['Ваша сестра теж тут працює?', 'sister']
            ]],
            sister: ['Фіксатор', 'Через коридор, у залі ходьби. Почуєш, як вона рахує кроки, одразу впізнаєш. Ану, покажи плівку.', [
                ['На коробці написано «406».', 'examine']
            ]],
            examine: ['Фіксатор', 'Пам’ятаєш кнопку біля ліжка? За нею мікрофон. Навіть коли гасло світло, ми з сестрою чули одна одну з різних поверхів. Тут у журналі була схема…', [
                ['Сторінку вирвали. А на наступній щось видно.', 'trace']
            ]],
            afterRounds: ['Фіксатор', 'Збережи схему. Віднеси котушку моїй сестрі в 906-ту. У неї друга половина запису.', [
                ['Як мені її впізнати?', 'recognition']
            ]],
            recognition: ['Фіксатор', 'Вона відбиває ритм, навіть коли гортає журнал. Тільки не кажи, що я назвала її диригенткою.', [
                ['Піду до неї.', 'leave']
            ]],
            lights: ['Метроном', 'Раз, два… Стій, далі самостійно. Ой, це я за звичкою. Тут мене звуть Метроном. Тобі на заняття чи від моєї сестри?', [
                ['Від сестри. Ось запис лінії 406-ї. Хто стукав першим?', 'tapes'],
                ['Ви завжди рахуєте вголос?', 'pace']
            ]],
            pace: ['Метроном', 'Хіба що не уві сні. Сестра вчить тримати рівновагу, я допомагаю знайти свій крок. А от у тебе олівець у кишені відбиває дуже знайомий такт.', [
                ['Його мені дав друг із 406-ї. Я приніс запис.', 'tapes']
            ]],
            tapes: ['Метроном', 'Із 406-ї? Зачекай. Кожен кінець лінії має свій самописець. Ось наша стрічка, а ось твоя. Коли вмикаю запис, на обох з’являється червона риска.', [
                ['Покласти стрічки поруч і звірити час.', 'align']
            ]],
            callback: ['Метроном', 'Перший стукіт з десятого. А ось тут йому відповіли з цієї зали. Я знаю цей голос. Мій. Тільки я сьогодні до телефону ще не підходила.', [
                ['Можна передзвонити?', 'call']
            ]],
            call: ['Метроном', 'Набери три цифри зі схеми. Коли хтось підніме слухавку, постукай, як на плівці. А я залишу обидві руки на столі. Бачиш?', [
                ['Зняти слухавку.', 'dial']
            ]],
            afterCall: ['Метроном', 'Ти теж це чув? Я ж весь час була поруч із тобою. Телефон більше не чіпай. Повертайся через 901-шу.', [
                ['Забрати котушку.', 'leave']
            ]],
            afterFixator: ['Фіксатор', 'Вона теж почула себе? Тоді не проси її слухати вдруге. Скажи черговому, що обидві були на місці.', [
                ['Дякую. Повернуся на десятий.', 'leave']
            ]],
            connected: ['Нічна лінія', '«Я тут. Побуду з тобою». Ті самі слова, що на плівці. Потім з того боку хтось теж стукає. Двічі… й раз.', [
                ['Я знаю цей знак. Покласти слухавку.', 'end']
            ]],
            answer: ['Черговий лікар', 'Значить, відповідь із 906-ї. А виклик із 406-ї… Номер палати я бачу. Чиє ім’я мені записати?', [
                ['Сказати, що так стукає Марко.', 'name'],
                ['Повторити стукіт. Імені не називати.', 'sound'],
                ['Мовчки закрити його журнал.', 'silent']
            ]],
            name: ['Черговий лікар', 'Марко… Ні, почекай. Так я вже записував. Дивися, ось тут, під… Дай сюди газету.', [
                ['Чому ви закреслили рядок?', 'term']
            ]],
            sound: ['Черговий лікар', 'Стій. Третій я сам. Ми з братом отак через стінку… Гаразд, графа лишиться порожня.', [
                ['А тепер допоможіть мені з останнім словом.', 'term']
            ]],
            silent: ['Черговий лікар', 'Руку з журналу прибери. Я й сам можу його закрити. Ти ж не за цим до мене прийшов. Де твій кросворд?', [
                ['Показати останнє слово.', 'term']
            ]],
            term: ['Черговий лікар', 'Екмнезія. Людина переживає подію з минулого так, ніби все діється цієї миті. Пиши, поки не забулося.', [
                ['Вписати слово в газету.', 'medical']
            ]],
            revisit: ['Марко', 'Двері самі відчиняються від протягу. А я вже навчився розрізняти, коли це ти. Сідай.', [
                ['Пам’ятаєш наш знак?', 'taps'],
                ['А пам’ятаєш, що ми побачили за вікном?', 'trees'],
                ['Я ще пошукаю слово. До зустрічі.', 'leave']
            ]],
            steady: ['Марко', 'Вона носить олівець за вухом? Пам’ятаю, як мені тримали лікоть. Потім кажуть «далі сам». Озираюсь, а вона вже за три кроки від мене.', [
                ['І ти дійшов?', 'stepBack']
            ]],
            stepBack: ['Марко', 'Дійшов. Вона ще пожартувала, що тепер доведеться самому йти по чай.', [
                ['Тоді завтра твоя черга.', 'leave']
            ]],
            phoneMemory: ['Марко', 'Дзвінка? Тут навіть телефону немає. Але поки тебе не було, я чув, як за стіною хтось стукає. Двічі, пауза…', [
                ['І ще раз. Ти відповів?', 'knockBack']
            ]],
            knockBack: ['Марко', 'А ти б на моєму місці не відповів? Я думав, це ти.', [
                ['Я скоро повернуся. Газету не ховай.', 'leave']
            ]],
            taps: ['Марко', 'Два рази й ще раз. Я вночі спробував. Чутно аж з того кінця коридору. Ти як, побудеш трохи?', [
                ['Посидіти разом. Чай знову охолоне.', 'cold']
            ]],
            cold: ['Марко', 'Зате я вперше за весь тиждень допив його до дна. Слово почекає. Я тут.', [
                ['Посидіти ще хвильку й тихо вийти.', 'leave']
            ]],
            trees: ['Марко', 'Сосни. Я думав, що від лікарні видно місто, а звідси самі дерева. І та червона герань. Пам’ятаю.', [
                ['Ще постоїмо там якось удвох.', 'leave']
            ]],
            missing: ['Палата 406', 'Марку, вийшло! Слово… Де його капці? І халата немає. На тумбочці навіть сліду від кухля не лишилось.', [
                ['Постукати двічі, а тоді ще раз.', 'silence']
            ]],
            silence: ['Палата 406', ({
                name:'Лікар сказав, що вже писав його ім’я. А потім так швидко закреслив рядок, що я не встиг нічого прочитати.',
                sound:'У кабінеті він упізнав стукіт ще до третього удару. Тут і після третього тихо.',
                silent:'Я так і не назвав його імені в кабінеті. А тут, у порожній палаті, вже втретє кличу вголос.'
            })[testimony] || 'У коридорі стихають колеса візка. Ніхто не відповідає.', [
                ['Залишити нашу газету на ліжку.', 'left']
            ]],
            left: ['Палата 406', 'Клара вже здала зміну. Може, до ранку він повернеться й першим побачить відповідь.', [
                ['Повернутися до себе в 404-ту.', 'end']
            ]],
            overnight: ['Палата 404', 'За стіною хтось двічі стукає по трубі. До самого світанку чекаю на третій удар.', [
                ['Дочекатися ранку й піти на пост.', 'end']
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
    function talk(scene, step, nickname, commit, refresh, words, testimony) {
        if (document.getElementById('marko-dialogue')) return;
        const pages = scenes(nickname, testimony);
        if (step === 'revisit') {
            const visit = scene.dataset.visit;
            if (visit === 'lights' || visit === 'callback')
                pages.revisit[2].unshift(['Пам’ятаєш Фіксатора з дев’ятого?', 'steady']);
            if (visit === 'answer')
                pages.revisit[2].unshift(['Ти часом не чув дзвінка?', 'phoneMemory']);
        }
        const sound = root.PalataNightLine.sound();
        let evidence;
        const dialog = node('dialog', 'kl-stage');
        dialog.id = 'marko-dialogue';
        dialog.lang = 'uk';
        dialog.dataset.visit = step;
        dialog.setAttribute('aria-label',scene.dataset.referralRoom ? 'Реабілітація · '+scene.dataset.referralRoom : 'Олівцем · Палата 406');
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
            sound.stop();
            dialog.remove();
            if (changed) refresh();
            else if (step === 'missing' || step === 'delivery') scene.querySelector('.mk-paper')?.remove();
        }, {once:true});
        // Each hand-off is saved before replacing the page. An unfinished issue
        // can be reopened directly without repeating the invitation.
        const nextPage = {carrying:'puzzle1', puzzle1:'friends', second:'puzzle2', puzzle2:'reply',
            lastPaper:'puzzle3', puzzle3:'puzzled', answer:'medical'};
        function complete() {
            if (!commit(step, undefined, evidence)) {
                warning.textContent = failed;
                return false;
            }
            warning.textContent = '';
            changed = true;
            if (step === 'errand') {
                show('found');
            } else if (step === 'rounds' || step === 'callback') {
                show(step === 'rounds' ? 'afterRounds' : 'afterCall');
            } else if (step === 'lights') {
                step = 'callback';
                evidence = undefined;
                show(step);
            } else if (nextPage[step]) {
                step = nextPage[step];
                // Commit the doctor's answer before it is visible, even if the player
                // closes the dialogue without writing a single letter.
                show(step === 'medical' ? 'term' : step);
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
        function show(key) {
            if (key === 'leave') return dialog.close();
            if (key === 'end') return complete();
            dialog.dataset.beat = key;
            // Keep the physical dial in place while the voice on the line answers.
            const phone = key === 'connected' && stage.querySelector('.nl-phone');
            if (phone) {
                phone.replaceChildren(phone.querySelector('.nl-dial'));
                phone.inert = true;
            } else stage.replaceChildren();
            stage.className = 'kl-scene';
            const issue = {puzzle1:1,puzzle2:2,puzzle3:3,medical:3}[key];
            if (key === 'errand') {
                root.PalataRecorder.mount(stage, result => {
                    evidence = result;
                    return complete();
                }, sound);
            } else if (key === 'trace') {
                root.PalataNightLine.trace(stage, result => {
                    evidence = result;
                    complete();
                });
            } else if (key === 'align') {
                root.PalataStrips.mount(stage, result => {
                    evidence = result;
                    return complete();
                });
            } else if (key === 'dial') {
                root.PalataNightLine.dial(stage, sound, result => {
                    evidence = result;
                    show('connected');
                });
            } else if (key === 'proof') {
                stage.append(root.PalataCrossword.create(() => dialog.close(), {
                    issue:3, medical:true, proof:true, solved:[1,2,3,4,5]
                }));
            } else if (issue) {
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
                if (key === 'left' || key === 'rest') placePaper(scene, true, key === 'left' ? 3 : 1, key === 'left');
                const [who, line, choices] = pages[key];
                const atWindow = step === 'walk' && key !== 'walk' && key !== 'wait';
                stage.classList.toggle('mk-by-window', atWindow);
                if (who === 'Марко' && !['signal','bench','walk','dazed'].includes(step)) {
                    const pose = key === 'panic' ? 'alarm' : key === 'first' ? 'startled' :
                        ['trust','revisit','ease'].includes(step) ? 'confide' : 'crossword';
                    stage.style.setProperty('--mk-picture', 'url(' + images[pose] + ')');
                    stage.classList.add('mk-illustrated');
                }
                if (who === 'Черговий лікар') actor(stage, 'doctor', 'mk-portrait mk-physician', 'Черговий лікар');
                const talk = node('div', 'kl-talk');
                const answers = node('div', 'kl-answers');
                const speech = node('p', 'kl-line', line);
                speech.id = 'marko-speech';
                speech.setAttribute('aria-live', 'polite');
                for (const [label, next] of choices) {
                    const answer = node('button', 'kl-answer', label);
                    answer.dataset.markoNext = next;
                    if (key === 'answer') answer.dataset.testimony = next;
                    answer.setAttribute('aria-describedby', speech.id);
                    answer.addEventListener('click', () => {
                        if (key === 'answer') evidence = {testimony:next};
                        if (next === 'term') complete();
                        else show(next);
                    });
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
                const time = {overnight:'Четвер · ніч', carrying:'Наступного ранку', bench:'Після обіду', missed:'Понеділок · після сніданку',
                    dazed:'Вівторок · ранок', ease:'Після обіду', second:'Середа', lastPaper:'Наступного ранку'};
                if (time[key]) talk.prepend(node('p','mk-time',time[key]));
                stage.append(talk);
            }
            if (dialog.open) stage.querySelector('button:enabled:not([hidden])')?.focus({preventScroll:true});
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
    function room(scene, id, {step, room: destination}, name, commit, refresh, words, testimony) {
        const hall = id === 'B';
        const revisit = id === 'ward406' && visiting.has(step);
        const proof = id === 'ward406' && ['overnight','asking','gone'].includes(step);
        const action = revisit ? 'revisit' : proof ? 'proof' : step;
        const label = {
            revisit:'Побути з Марком', proof:'Перечитати №26', overnight:'Лягти спати',
            dispatch:'Показати замітку',
            missed:'Чекати на Марка', absence:'Залишити записку до ранку', tea:'Взяти чай для двох',
            dazed:'Постукати в 406-ту', ease:'Занести чай',
            lastPaper:'Розгорнути №26', puzzle3:'Продовжити кросворд', puzzled:'Звірити останнє слово',
            bargain:'Запитати про слово', errand:'Прослухати запис',
            answer:'Розповісти про дзвінок', medical:'Дописати №26',
            arrival:'Підійти до Клари', paper:'Взяти газету', bench:'Підійти до Марка',
            walk:'Пройтися разом', seat:'Звільнити місце', signal:'Сісти поруч', tomorrow:'Взяти свіжий номер',
            first:'Постукати', delivery:'Залишити газету', carrying:'Сісти поруч',
            puzzle1:'Продовжити кросворд', friends:'Договорити', second:'Дістати газету',
            puzzle2:'Продовжити кросворд', reply:'Вислухати Марка', trust:'Поговорити наодинці', missing:'Оглянути ліжко'
        }[action];
        scene.dataset.marko = hall ? step : id === 'ward406' ? 'ward' : id;
        scene.dataset.visit = step;
        if (hall) {
            if (step === 'arrival') {
                // The escort and its cast shadows are painted in the same perspective as the corridor.
                const painting = scene.querySelector('.scene-painting');
                painting.src = images.arrival;
                painting.alt = 'Біля дверей у коридорі Клара підтримує Марка правою рукою за спину.';
            }
            if (step === 'arrival') actor(scene, 'hall','mk-setting mk-wing','');
            else if (hallScene(step) !== 'hall') actor(scene, hallScene(step), 'mk-setting', 'Марко в коридорі');
            if (step === 'tea') actor(scene, 'tea', 'mk-tea', 'Два кухлі гарячого чаю');
            if (step === 'absence') scene.append(node('span','mk-note','Не пий холодного'));
            if (['bench','seat','paper','tomorrow'].includes(step))
                actor(scene, 'edition','mk-edition','Складена газета з червоним олівцем');
        } else if (id === 'ward406') {
            // Keep the same tenth-floor view when the dialogue moves into close-up.
            const backdrop = node('img','mk-ward');
            backdrop.src = images.empty;
            backdrop.alt = 'Палата 406 · за вікном ліс';
            scene.append(backdrop);
            if (occupied.has(step)) actor(scene, 'ward', 'mk-ward mk-occupied');
            if (step === 'pause' || step === 'carrying') placePaper(scene, step === 'pause');
            if (proof) placePaper(scene, true, 3, true);
        } else if (id === 'collector' && step === 'errand') {
            actor(scene,'tape','mk-setting','На столі лежить магнітофон');
        } else if (id === 'ward404' && step === 'overnight') {
            actor(scene,'night','mk-setting','Палата 404 · ніч');
        }
        if (!label || (destination !== id && !revisit && !proof)) return;
        const direct = ['seat','absence','tea'].includes(step);
        const target = node('button', 'round-target mk-target');
        target.type = 'button';
        target.dataset.markoTarget = action;
        target.setAttribute('aria-label', label);
        if (!direct) target.setAttribute('aria-haspopup','dialog');
        target.append(node('span', 'round-label', label));
        target.addEventListener('click', () => {
            if (!direct) return talk(scene, action, name, commit, refresh, words, testimony);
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
    root.PalataMarko = Object.freeze({room, klara, note, preload, talk});
})(window);
