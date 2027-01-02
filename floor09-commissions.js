/* Patient-room activities. The controller remains the sole owner of saved progress. */
(function (root) {
    'use strict';
    const cases = {
        fixator: {
            room: '903', name: 'Фіксатор', title: 'Поки поручень мовчить',
            opener: ['Оглянути скобу', 'Підібрати муфту', 'Замкнути скобу', 'Перевірити поручень'],
            voice: [
                '«Чуєш, як стукає? Людина вже сіла, а поручень ще тремтить. Допоможеш?»',
                '«Поручень приварений. Нам треба щось м’яке, що можна надіти збоку».',
                '«Муфта на місці. Притисни її скобою. Різьбу не чіпай — потім буде не відкрутити».',
                '«Тихо. Візьми другу муфту собі. Коли натисне — впрись, вона прийме перший поштовх».'
            ],
            after: '«У палаті тепер тихіше. Якщо знову зустрінемося в Трипі, запасну муфту тримай при собі».',
            afterDuo: '«Після 912 тут можна сісти й не здригнутися. Глянь: і скоба ціла, і поручень тихий».',
            effect: 'Запасна муфта поглинає до 4 од. шкоди від першого натиску Фіксатора в кожній зустрічі з нею, зокрема у 912.',
            alt: 'На столі біля поручня лежать шайба, розрізна м’яка муфта і клин. На трубі розімкнена скоба.',
            journal: ['Підібрати м’яку деталь, що надягається збоку.', 'Муфту надіто. Притиснути її скобою.', 'Поручень закріплено. Запасна муфта захищає від першого натиску.']
        },
        metronome: {
            room: '906', name: 'Метроном', title: 'Такт для двох',
            opener: ['Підійти до маятника', 'Завести маятник', 'Відбити позивний', 'Згадати позивний'],
            voice: [
                '«Коли гасне світло, коридор краде останній звук. Запам’ятаєш мій позивний? Тоді почуєш його раніше».',
                '«Заведи маятник. Дивись, на яку долю він стукає, а яку пропускає».',
                '«Твоя черга. Відбий позивний у своєму темпі. Паузу теж треба зіграти».',
                '«Оце він! Наступного разу впізнаєш мене вже за першим ударом».'
            ],
            after: '«Тепер тут тихо. Повторімо вступ ще раз, поки ніхто не заглушив маятник».',
            afterDuo: '«У 912 було два голоси. А в тій паузі я вперше почула, як затих натиск».',
            effect: 'Знайомий вступ дає 1 додаткову секунду на перший сигнал Метронома в кожному бою з нею, зокрема у 912.',
            alt: 'Дерев’яний механічний метроном із латунним маятником на старому столі.',
            journal: ['Побачити або почути зразок біля маятника.', 'Повторити позивний ударами або викласти його по долях.', 'Позивний вивчено. На перший сигнал є додаткова секунда.']
        },
        duo: {
            room: '912', name: 'Фіксатор і Метроном', title: 'Дві доріжки',
            opener: ['Звести дві котушки', 'Виставити вступ', 'Добрати відповідь', 'Прокрутити спільний запис'],
            voice: [
                'Фіксатор кладе котушку біля другої. «На моїй чути тільки низький поштовх». — «А на моїй — що було далі. Зведемо їх?»',
                '«Слухай початок. Підлога здригнулася. Це було ще до того, як я почула маятник».',
                '«Ось мій натиск. Що сталося потім?» Метроном тримає руку над другою котушкою.',
                '«Спочатку мій натиск». — «Потім мій сигнал. Поки він звучить, ще можна втрутитися».'
            ],
            after: '«На першій котушці вже нічого не виправиш». Метроном підсуває другу: «А тут у нас із тобою вийшло».',
            afterDuo: 'Фіксатор притискає плівку долонею. «Цього разу ми чуємо одне одного». — «Залиш разом», — каже Метроном.',
            effect: 'Зведений запис відкриває тактичну підказку перед зустріччю з дуетом у Трипі.',
            alt: 'На старому апараті дві окремі котушки з плівкою. Між ними спільна зчитувальна головка.',
            journal: ['Вибрати подію, яка першою пролунала на записі.', 'Добрати другий сигнал до натиску.', 'Зведений запис: спершу упертися, потім влучити в Метронома до підсилення.']
        }
    };
    const art = 'assets/floor09/commissions/';
    const parts = {
        washer: ['Ціла шайба', 'У шайби немає прорізу. Вона не пройде через приварений кінець.'],
        split: ['Розрізна муфта', ''],
        wedge: ['Твердий клин', 'Клин хитається на круглій трубі. Потрібна м’яка округла деталь.'],
        bolt: ['Повернути гвинт', 'Гвинт тримає саму завісу. Залиште його на місці.'],
        seat: ['Замкнути скобу', '']
    };
    let active = null;
    function node(tag, cls, text) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (text) el.textContent = text;
        return el;
    }
    function button(label, id, click) {
        const b = node('button', 'commission-control', label);
        b.type = 'button';
        b.dataset.commissionAction = id;
        b.addEventListener('keydown', e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); });
        b.addEventListener('click', () => click(b));
        return b;
    }
    function announce(session, text) {
        session.feedback.textContent = text;
    }
    function advance(session, operation) {
        const previous = session.stage;
        const ok = session.handlers.act('commission:' + session.giver + ':' + operation, session.returnButton);
        // A successful commit redraws the production floor synchronously. Its render
        // hook supplies a fresh view (including the newly-mounted return button).
        if (ok && session.stage > previous) return true;
        announce(session, 'Не вдалося зберегти дію. Можна спробувати ще раз.');
        return false;
    }
    function cancelSample(session) {
        for (const timer of session.timers) clearTimeout(timer);
        session.timers = [];
        session.playing = false;
    }
    function tone(session, frequency, duration) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        try {
            session.audio ||= new Audio();
            const ctx = session.audio;
            if (ctx.state === 'suspended') ctx.resume().catch(() => {});
            const osc = ctx.createOscillator(), gain = ctx.createGain();
            const now = ctx.currentTime;
            osc.type = 'sine';
            osc.frequency.value = frequency;
            gain.gain.setValueAtTime(.12, now);
            gain.gain.exponentialRampToValueAtTime(.001, now + duration);
            osc.connect(gain); gain.connect(ctx.destination);
            osc.start(now); osc.stop(now + duration + .005);
        } catch (_) { /* The visible sample works without an audio device. */ }
    }
    function clickSound(session, high) {
        if (session.sound?.checked) tone(session, high ? 720 : 490, .065);
    }
    function markBeats(session, selected, current) {
        session.beats.forEach((beat, index) => {
            beat.dataset.struck = String(selected.includes(index));
            beat.dataset.current = String(index === current);
        });
    }
    function playSample(session) {
        if (session.playing) return;
        session.taps = []; session.sequence = new Set();
        const sample = [0, 1, 3], interval = 480, heard = [];
        session.playing = true;
        session.controls.querySelectorAll('button').forEach(b => b.disabled = true);
        const play = i => {
            const hit = sample.includes(i);
            if (hit) { heard.push(i); clickSound(session, i === 0); }
            markBeats(session, heard, i);
            session.strip.dataset.cue = hit ? 'hit' : 'rest';
            session.strip.lastChild.textContent = hit ? 'Удар' : 'Тиша';
        };
        play(0);
        for (let i = 1; i < 4; i++) session.timers.push(setTimeout(() => play(i), interval * i));
        session.timers.push(setTimeout(() => {
            cancelSample(session);
            if (session.stage === 1) {
                if (advance(session, 'listen')) return;
            }
            draw(session, true);
            announce(session, session.stage === 3 ? 'Позивний прозвучав: удар, удар, тиша, удар.' : 'Зразок: удар, удар, тиша, удар. Тепер ваша черга.');
        }, interval * 4));
    }
    function rhythmMatches(times) {
        if (times.length !== 3) return false;
        const short = times[1] - times[0], long = times[2] - times[1];
        return short >= 160 && short <= 1600 && long >= short * 1.45 && long <= short * 2.8;
    }
    function tap(session) {
        clickSound(session, !session.taps.length);
        const now = performance.now();
        if (session.taps.length && now - session.taps.at(-1) > 4500) session.taps = [];
        session.taps.push(now);
        const count = session.taps.length;
        markBeats(session, [0, 1, 3].slice(0, count), [0, 1, 3][count - 1]);
        if (count < 3) {
            announce(session, 'Прийнято ударів: ' + count + ' із 3.');
            return;
        }
        if (rhythmMatches(session.taps)) { session.taps = []; advance(session, 'pattern-1101'); return; }
        announce(session, 'Не той ритм. Між другим і третім ударом витримайте вдвічі довшу паузу. Можна одразу повторити.');
        session.taps = []; markBeats(session, [], -1);
    }
    function showRhythm(session) {
        const { controls, stage } = session;
        session.beats = [];
        session.strip = node('div', 'commission-strip');
        session.strip.setAttribute('aria-hidden','true');
        ['I', 'II', 'III', 'IV'].forEach(name => {
            const beat = node('span', 'commission-mark', name);
            session.strip.append(beat); session.beats.push(beat);
        });
        session.strip.append(node('b', '', 'Маятник'));
        session.figure.append(session.strip);
        if (stage >= 1) {
            const checkbox = node('input');
            checkbox.type = 'checkbox'; checkbox.checked = session.soundEnabled;
            checkbox.addEventListener('change', () => { session.soundEnabled = checkbox.checked; });
            const label = node('label', 'commission-sound');
            label.append(checkbox, document.createTextNode(' Звук маятника'));
            session.sound = checkbox;
            controls.append(label, button(stage === 1 ? 'Завести й побачити такт' : 'Повторити зразок', 'listen', () => playSample(session)));
        }
        if (stage !== 2) return;
        controls.append(button(session.stepMode ? 'Відбивати в темпі' : 'Викласти без таймера', 'step-mode', () => {
            session.stepMode = !session.stepMode; session.taps = []; session.sequence.clear(); draw(session, true);
        }));
        if (!session.stepMode) {
            const key = button('Відбити удар', 'tap', () => tap(session));
            key.classList.add('commission-key');
            controls.prepend(key);
            return;
        }
        const grid = node('div', 'commission-beat-grid');
        const beatNames = ['I', 'II', 'III', 'IV'];
        for (let i = 0; i < 4; i++) {
            const b = button(beatNames[i], 'beat-' + (i + 1), beat => {
                const on = !session.sequence.has(i);
                if (on) { session.sequence.add(i); clickSound(session, i === 0); } else session.sequence.delete(i);
                beat.setAttribute('aria-pressed', String(on));
                markBeats(session, Array.from(session.sequence), -1);
            });
            b.setAttribute('aria-label','Удар на долю ' + (i + 1)); b.setAttribute('aria-pressed','false'); grid.append(b);
        }
        const check = button('Зіграти послідовність', 'check', () => {
            if ([0,1,3].every(i => session.sequence.has(i)) && session.sequence.size === 3) {
                advance(session, 'pattern-1101');
            } else {
                announce(session, 'Рахуємо чотири долі. Метроном мовчить тільки на третю. Змініть вибрані долі.');
            }
        });
        controls.prepend(node('p','commission-instruction','Позначте долі, на яких був удар.'), grid, check);
    }
    function showHardware(session) {
        const ids = session.stage === 1 ? ['washer','split','wedge'] : ['bolt','seat'];
        const tray = node('div','commission-tray');
        for (const id of ids) {
            const b = button(parts[id][0], id, () => {
                if (parts[id][1]) announce(session, parts[id][1]);
                else advance(session, id);
            });
            b.classList.add('commission-part');
            const picture = node('img'); picture.src = art + id + '.webp'; picture.alt = '';
            b.prepend(picture); tray.append(b);
        }
        session.controls.append(tray);
    }
    function showReels(session) {
        const first = session.stage === 1;
        const levels = first ? [3,7,22,30,24,17,14,11,9,8,6,5,4,3,2,2]
            : [20,4,2,2,18,4,2,2,2,2,2,2,19,4,2,2];
        const strip = node('div','commission-wave');
        const shape = node('div','commission-wave-bars');
        shape.setAttribute('aria-hidden','true');
        for (const height of levels) {
            const bar = node('i');
            bar.style.height = height + 'px';
            shape.append(bar);
        }
        const caption = first ? 'Низький поштовх поступово стихає' : 'Три короткі імпульси, одна доля тиші';
        strip.append(shape,node('span','',caption)); session.figure.append(strip);
        const play = button('Прослухати доріжку','audition',b => {
            b.disabled = true;
            const pitches = first ? [[0,95,.40]] : [[0,480,.07],[170,480,.07],[510,580,.07]];
            for (const [delay,hz,length] of pitches) {
                if (delay === 0) tone(session,hz,length);
                else session.timers.push(setTimeout(() => tone(session,hz,length),delay));
            }
            strip.dataset.playing = 'true';
            announce(session, caption + '.');
            session.timers.push(setTimeout(() => {b.disabled=false;delete strip.dataset.playing;},850));
        });
        const tray = node('div','commission-tray');
        for (const [id,label] of [['pressure','Глухий натиск'],['signal','Сигнал маятника']]) {
            const b = button(label,id,() => {
                if (id === (first ? 'pressure' : 'signal')) advance(session,id);
                else announce(session,first
                    ? 'Перед маятником здригається підлога. Що дало цей низький поштовх?'
                    : 'Натиск уже записаний. На другій доріжці чутно вступ маятника.');
            });
            b.classList.add('commission-part');
            const picture = node('img'); picture.src = art + id + '.webp'; picture.alt = '';
            b.prepend(picture); tray.append(b);
        }
        session.controls.append(node('p','commission-instruction',first ? 'Перша доріжка · вступ' : 'Друга доріжка · відповідь'),tray,play);
    }
    function draw(session, focus) {
        const { giver, stage, view, dialog } = session, c = cases[giver];
        dialog.dataset.stage = String(stage);
        const close = button('Закрити', 'close', () => dialog.close());
        const title = node('h2', '', c.title);
        title.id = 'commission-title'; title.tabIndex = -1;
        const head = node('header','commission-head');
        const heading = node('div');
        heading.append(node('p','commission-kicker', c.room + ' / ' + c.name),title); head.append(heading,close);
        const figure = node('figure','commission-scene');
        const img = node('img','commission-picture');
        const railState = ['fixator','fixator','fitted','fixed'];
        img.src = art + (giver === 'fixator' ? railState[stage] : giver) + '.webp';
        img.alt = c.alt;
        if (giver === 'fixator' && stage >= 2) img.alt = stage === 2
            ? 'М’яку муфту вже надіто на поручень. Латунна скоба відкрита.'
            : 'Замкнена скоба з м’якою муфтою на поручні.';
        figure.append(img); session.figure = figure;
        const body = node('div','commission-body');
        const quote = node('p','commission-voice', voice(view, giver));
        const controls = session.controls = node('div','commission-controls');
        const feedback = session.feedback = node('p','commission-feedback'); feedback.setAttribute('role','status');
        if (stage === 0) {
            controls.append(button(({fixator:'Допомогти з поручнем',metronome:'Вивчити позивний',duo:'Звести запис'})[giver],'accept',() => advance(session,'accept')));
        } else if (stage < 3 && giver === 'fixator') showHardware(session);
        else if (giver === 'metronome' && stage > 0) showRhythm(session);
        else if (stage < 3 && giver === 'duo') showReels(session);
        const effect = node('p','commission-effect', c.effect);
        if (stage === 0 || stage === 3) body.append(quote,effect,controls,feedback);
        else body.append(quote,controls,feedback);
        if (stage === 3) figure.append(node('figcaption','commission-caption',({fixator:'Скоба замкнена',metronome:'Позивний вивчено',duo:'Доріжки зведено'})[giver]));
        const sheet = node('div','commission-sheet');
        sheet.append(head,figure,body); dialog.replaceChildren(sheet);
        if (focus) title.focus({preventScroll:true});
    }
    function open(view, handlers, giver, opener) {
        if (active) return;
        const dialog = node('dialog','floor09-commission');
        dialog.setAttribute('aria-labelledby','commission-title');
        const session = active = {
            dialog, view, giver, handlers, returnButton:opener, stage:view.commissions[giver],
            timers:[], taps:[], sequence:new Set(), soundEnabled:false, stepMode:false
        };
        dialog.dataset.giver = giver;
        dialog.addEventListener('close', () => {
            cancelSample(session);
            if (session.audio && session.audio.state !== 'closed') session.audio.close().catch(() => {});
            active = null; dialog.remove(); session.returnButton?.focus({preventScroll:true});
        }, {once:true});
        document.body.append(dialog); draw(session,false); dialog.showModal(); dialog.querySelector('h2').focus({preventScroll:true});
    }
    function voice(view, giver) {
        const stage = view.commissions[giver], c = cases[giver];
        return stage === 3 && view.clears?.duo ? c.afterDuo : stage === 3 && view.clears?.[giver] ? c.after : c.voice[stage];
    }
    function render(view, handlers) {
        const giver = Object.keys(cases).find(k => view.room === cases[k].room);
        if (!giver || !view.active || view.mode !== 'patient' || !view.commissions) return null;
        if (giver === 'duo' && (view.commissions.fixator !== 3 || view.commissions.metronome !== 3)) return null;
        const opener = button(cases[giver].opener[view.commissions[giver]],'open',() => open(view,handlers,giver,opener));
        opener.classList.add('commission-open'); opener.dataset.commissionOpen = giver;
        opener.setAttribute('aria-haspopup','dialog');
        if (active?.giver === giver) {
            active.handlers = handlers; active.returnButton = opener; active.view = view;
            if (view.commissions[giver] !== active.stage) {
                active.stage = view.commissions[giver]; cancelSample(active); draw(active,true);
            }
        }
        return opener;
    }
    function journal(view) {
        return Object.entries(view.commissions || {}).filter(([id,stage]) => cases[id] && stage > 0).map(([id,stage]) => ({
            id: 'commission-' + id, text: cases[id].room + ' · ' + cases[id].name + '. ' + cases[id].journal[stage-1]
        }));
    }
    root.PalataFloor09Commissions = Object.freeze({render, journal, voice});
})(globalThis);
