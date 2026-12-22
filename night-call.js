/* Narrative views only. The switch and the staff archive own all progression. */
window.PalataNightCall = (() => {
    'use strict';
    const accounts = {
        nurse: {
            question: 'Кличу на допомогу. Чому з поста відповідає мій голос?',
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

    let clearTimer;
    function transition(state) {
        const hud = document.querySelector('.hospital-hud');
        const bubble = hud.querySelector('.night-call');
        const trip = state.mode === 'trip';
        const first = state.trip === 1;
        const fragments = [
            'Знову мій голос. Цього разу спробую розчути, хто поруч.',
            'Лампа згасла. А дзвінок усе лунає. На посту мають бути записи.',
            'Повертаюся по те, чого не вдається згадати вдень.'
        ];
        bubble.querySelector('b').textContent = trip ? 'Трип  /  Виклик із 404' : 'Пацієнт  /  Палата 404';
        bubble.querySelector('span').textContent = trip
            ? first ? 'Тисну кнопку виклику. Лампа гасне. З динаміка мій власний голос…' : fragments[(state.trip - 2) % fragments.length]
            : first ? 'Світло повернулось. На посту мій виклик так і не прийняли.' : 'Кнопка клацнула. За дверима знову чути кроки.';
        bubble.querySelector('em').textContent = trip && first ? '«Я їх чую».':'';
        clearTimeout(clearTimer);
        bubble.hidden = false;
        hud.classList.remove('night-change');
        void hud.offsetWidth;
        hud.classList.add('night-change');
        clearTimer = setTimeout(() => {
            bubble.hidden = true;
            hud.classList.remove('night-change');
        }, first ? 7600 : 4700);
    }
    return Object.freeze({ room, transition, record, summary, observations });
})();
