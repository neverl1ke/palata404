/* Narrative views only. The switch and the staff archive own all progression. */
window.PalataNightCall = (() => {
    'use strict';
    const accounts = {
        nurse: {
            question: 'Хто дзвонив з порожньої палати? Чому я чую свій голос?',
            notes: [
                'Щойно вона опустила руку, дзвінок стих. На посту горіла тільки лампочка 404.',
                'Сьогодні чую перші слова ще до дзвінка. «Не гаси…» Решту заглушає тріск.',
                '«Не гаси лампу». Тепер чутно всю фразу. І як хтось поруч зі мною затамував подих.',
                'На посту двічі клацнуло. Клара потяглася до вимикача. «Я ж обіцяла», — сказала вона.',
                'Світло згасло всюди, крім 404-ї. Згадую теплу долоню на своїх очах. «Так легше? Лампу я залишу».'
            ],
            questions: [
                'Знову дзвонить 404-та. Треба почути, що було перед дзвінком.',
                '«Не гаси…» За тріском було ще слово. Яке?',
                'Чий подих чути поруч із моїм?',
                'Хочу згадати, що вона мені обіцяла.'
            ]
        },
        doctor: {
            question: 'Він стоїть між мною і сходами. А в руці тримає мою картку.',
            notes: [
                'Він відступає. На бланку мій підпис. Самої миті підписання не пам’ятаю.',
                'Над моїм підписом проступив час. Третя ночі. Графа «Дата» порожня.',
                'Цього разу бачу заголовок. «Згода на повторний запис».',
                'Під бланком лежав другий примірник. На обох та сама пляма. На копії ще вологе чорнило.',
                'На звороті моєю рукою виведено «Якщо забуду, увімкніть з початку». Останнє слово обведене двічі.'
            ],
            questions: [
                'Підпис мій. А де дата?',
                'Третя ночі. Треба побачити, що вгорі на бланку.',
                'Повторний запис чого? Під аркушем щось було.',
                'Що на звороті мого примірника?'
            ]
        }
    };

    function record(id) {
        const account = accounts[id];
        if (!Object.hasOwn(accounts, id)) return null;
        const entry = staffArchiveState?.cases[id];
        const wins = entry?.victories || 0;
        const pool = staffCaseConfig(id).documents.filter(doc => doc.acquisition === 'raid');
        const found = pool.filter(doc => Object.hasOwn(entry?.documents || {}, doc.id)).length;
        const total = account.notes.length;
        const question = !wins ? account.question : account.questions[wins - 1] ||
            (found < pool.length ? 'Мої записи зібрано. У справі ще бракує чужих свідчень.' :
                'Зі справою звірено. Можу повернутися по деталі для зброї.');
        return { wins, question, total, found, available: pool.length, notes: account.notes.slice(0, wins) };
    }

    function room(info, message, id) {
        const start = info.querySelector('[data-action="boss:'+id+'"]');
        if (!start) return;
        const report = record(id);
        if (!report) return;
        message.classList.add('night-question');
        message.textContent = report.question;
        start.textContent = report.wins ? 'Повторити бій' : 'Почати бій';
        start.classList.add('night-fight');
        const next = document.createElement('p');
        next.className = 'night-aim';
        next.textContent = report.notes.length < report.total
            ? 'За перемогу — спогад ' + (report.notes.length + 1) + ' з ' + report.total
            : 'Повтор за бажанням · деталі для зброї';
        start.after(next);
    }

    function observations(id) {
        const report = record(id);
        if (!report?.wins) return '';
        const lines = report.notes.map(note => '<li>'+escapeHTML(note)+'</li>').join('');
        return '<details class="night-memories"><summary>Мої спогади · ' + report.notes.length +
            ' з ' + report.total + '</summary><ol>' + lines + '</ol></details>';
    }

    function summary(result) {
        const line = document.getElementById('victory-night-note');
        if (!line) return;
        const id = result.boss.id;
        const report = record(id);
        const won = report?.wins && report.wins <= report.total &&
            staffArchiveState.processedRaids[result.battleId]?.bossId === id;
        line.hidden = !won;
        line.replaceChildren();
        if (!won) return;
        const label = document.createElement('strong');
        label.textContent = 'Спогад ' + report.wins + '/' + report.total + ' · Архів персоналу → Службові спостереження';
        line.append(label, report.notes.at(-1));
    }

    // Borrow the sound of the same switchboard used on the night line.
    // Never play on restore or leave an audio context running between visits.
    let disconnect;
    function cue(kind) {
        if (document.hidden || !navigator.userActivation?.hasBeenActive) return;
        const audio = window.PalataNightLine?.sound();
        if (!audio) return;
        disconnect?.();
        audio.play(kind);
        const timer = setTimeout(() => {
            audio.stop();
            disconnect = null;
        }, 1250);
        disconnect = () => {
            clearTimeout(timer);
            audio.stop();
        };
    }

    function connect(stage, onAnswer) {
        const box = document.getElementById('first-call');
        if (box.open) return;
        clearTimeout(clearTimer);
        const hud = document.querySelector('.hospital-hud');
        hud.querySelector('.night-call').hidden = true;
        const answer = box.querySelector('.call-answer');
        const line = box.querySelector('#call-line');
        const incoming = stage === 'ringing';
        box.querySelector('time').textContent = incoming ? '03:00' : '404';
        const lines = incoming ? [
            ['Чотириста четверта? Це сестринський пост. Ви вже втретє дзвоните. Що сталося?', 'Але палата була порожня. Хто дзвонив?'],
            ['Дивно… Чую вас двічі. Червона кнопка біля дверей викликає пост. Натисніть ще раз, щоб скинути виклик. Зачекайте…', 'Прислухатися']
        ] : [
            [stage === 'door' ? 'Сестринський пост. Ви теж чули гуркіт? Перевірте двері між секціями A і B. До них ведуть мокрі сліди.'
                : 'Якщо двері знову заклинить, знадобиться рукоять. Гляньте, чи вона на місці в резервній шафі ординаторської A.',
            stage === 'door' ? 'Піти по слідах' : 'До шафи в ординаторській']
        ];
        let step=0;
        function show() {
            line.textContent = lines[step][0];
            answer.textContent = lines[step][1];
            hud.dataset.call = incoming ? step ? 'echo' : 'incoming' : 'post';
        }
        box.onkeydown = e => e.stopPropagation();
        box.oncancel = () => { delete hud.dataset.call; };
        answer.onclick = () => {
            if (!box.open) return;
            if (++step < lines.length) return show();
            box.close();
            delete hud.dataset.call;
            onAnswer(stage);
        };
        show();
        box.showModal();
        cue(incoming ? 'ring' : 'dial');
    }

    let clearTimer;
    function transition(state, story = false) {
        const hud = document.querySelector('.hospital-hud');
        const bubble = hud.querySelector('.night-call');
        const trip = state.mode === 'trip';
        const first = state.trip === 1;
        cue(story ? 'knocks' : 'tap');
        const fragments = [
            'Знову мій голос. Цього разу спробую розчути, хто поруч.',
            'Лампа згасла. А дзвінок усе лунає. На посту мають бути записи.',
            'Повертаюся по те, чого не вдається згадати вдень.'
        ];
        bubble.querySelector('b').textContent = trip ? story ? '03:00  /  Виклик із 404' : 'Трип  /  Виклик із 404' : 'Пацієнт  /  Палата 404';
        bubble.querySelector('span').textContent = trip
            ? story ? 'Лампа гасне, перш ніж я торкаюся кнопки. З динаміка лунає мій голос.' : fragments[Math.max(0,state.trip - 2) % fragments.length]
            : first ? 'Світло повернулось. Знову один голос. «Чотириста четверта, ви тут?»' : 'Кнопка клацнула. За дверима знову чути кроки.';
        bubble.querySelector('em').textContent = story ? '«Я їх чую». В коридорі гримить засув.' : first && !trip ? 'Тепер я знаю, як повернутись.' : '';
        if (story) {
            const hint = document.createElement('small');
            hint.textContent = 'Скинути виклик — червона кнопка біля дверей.';
            bubble.append(hint);
        } else bubble.querySelector('small')?.remove();
        clearTimeout(clearTimer);
        bubble.hidden = false;
        hud.classList.remove('night-change');
        void hud.offsetWidth;
        hud.classList.add('night-change');
        clearTimer = setTimeout(() => {
            bubble.hidden = true;
            hud.classList.remove('night-change');
        }, story ? 11200 : first ? 7600 : 4700);
    }
    return Object.freeze({ connect, room, transition, record, summary, observations });
})();
