/* Marko's copies of «Вечірні вісті». A saved id denotes one complete
   player word, independent of the printed numbers and of letter positions. */
(function (root) {
    'use strict';

    const issues = {
        1: {
            day:'Субота', date:'13 вересня', weather:'Ясно, +19 °C',
            headline:'До середи вежа мовчатиме',
            article:'На ратуші зупинили годинник. Уперше за тридцять років майстри знімуть з вежі обидві стрілки. Для цього на площу вже пригнали підйомник. Під аркою поки що не ходитимуть трамваї. До неділі кінцева зупинка буде біля пошти.',
            marko: [
                {word:'ЕПІЛОГ', row:1, col:1, down:true},
                {word:'КНИЖКА', row:1, col:5, down:true}
            ],
            clues: [
                {word:'ПЕЧАТКА', row:1, col:0, keys:'АПРИОЧТС',
                    clue:'Засвідчує підпис власним відбитком.',
                    hint:'Моя на довідці аж на фото залізла.'},
                {word:'ЛІТОПИС', row:3, col:0, keys:'ДСТРОИПЛ',
                    clue:'Оповідь, у якій мірою подій є рік.',
                    hint:'У школі читали про князів.'},
                {word:'КОЛОНКА', row:5, col:0, keys:'НАРКОІЛД',
                    clue:'І рубрика автора, і джерело звуку.',
                    hint:'Біля програвача їх було дві.'},
                {word:'НАГОЛОС', row:0, col:3, down:true, keys:'ЗНСИГРАЛ',
                    clue:'Що перетворює за́мок на замо́к?',
                    hint:'На письмі його часто пропускають.'}
            ],
            end:'Залишишся ще трохи?'
        },
        2: {
            day:'Середа', date:'17 вересня', weather:'Дощ, +16 °C', size:8,
            headline:'Місто звіряє час',
            article:'Учора на ратушу повернули стрілки. Велику з них несли втрьох. Від довгої служби метал так стоншився, що кінчик довелося викувати наново. Сьогодні майстри перевірять точність ходу. Першого удару на площі чекають о шостій вечора.',
            marko: [
                {word:'СИМПТОМ', row:0, col:0, down:true},
                {word:'СВІТАНОК', row:0, col:0}
            ],
            clues: [
                {word:'ІНЕРЦІЯ', row:0, col:2, down:true, keys:'ЛЕЯНОІЦАРС',
                    clue:'Через неї пасажир «їде» далі, коли вагон уже став.',
                    hint:'Згадую про неї на кожному повороті.'},
                {word:'ОБОЛОНКА', row:0, col:6, down:true, keys:'КАПІЛДНОБС',
                    clue:'Її мають і клітина, і планета, і капсула.',
                    hint:'Важливо, що під нею.'},
                {word:'ПАРАЛЕЛЬ', row:3, col:0, keys:'ТРКЛЬОИСЕА',
                    clue:'Її проводять і на глобусі, і між подіями.',
                    hint:'Найдовша з них ділить Землю навпіл.'},
                {word:'МАЯТНИК', row:6, col:0, keys:'УНКСИВТЕАД',
                    clue:'У досліді Фуко він довів, що Земля обертається.',
                    hint:'У діда такий відміряв секунди.'}
            ],
            end:'Можна я заберу цей номер?'
        },
        3: {
            day:'Четвер', date:'18 вересня', weather:'Імла, +14 °C', size:8,
            headline:'Над дахами знову чути дзвін',
            article:'Учора на вежі ратуші пробило шосту вечора. На площі спинилися люди. Дехто підняв руку, звіряючи час. Від сьогодні старий годинник відбиватиме і чверті. На ніч, як і раніше, дзвін стихатиме до шостої ранку.',
            marko: [{word:'ДЗЕРКАЛО', row:0, col:0}],
            clues: [
                {word:'ДЕТЕКТОР', row:0, col:0, down:true, keys:'ІРОДАНТЕЛК',
                    clue:'Шукач прихованого сигналу, від радіохвилі до диму.',
                    hint:'Дехто пробує ним виявляти брехню.'},
                {word:'КАМЕРТОН', row:0, col:4, down:true, keys:'ЛАЕІМТКРОН',
                    clue:'Сталева вилка, що задає оркестру висоту тону.',
                    hint:'Ледь удариш — і довго чути «ля».'},
                {word:'ЛОГІКА', row:0, col:6, down:true, keys:'ГІЕЛАУКСОН',
                    clue:'Наука, що перевіряє, чи випливає висновок із засновків.',
                    hint:'Кажуть, буває залізна.'},
                {word:'РЕЗОНАНС', row:7, col:0, keys:'ОЛСДІЗАРНЕ',
                    clue:'Збіг частот, від якого може зруйнуватися міст.',
                    hint:'Тому на мосту й збивають крок.'},
                {word:'ЕКМНЕЗІЯ', row:3, col:0, keys:'МІЗТЯАКОНС', medical:true,
                    clue:'Як називають переживання минулого так, ніби воно відбувається зараз?',
                    hint:'Вісім літер… Може, лікар знає?'}
            ],
            end:'Тепер покажу Маркові.'
        }
    };
    const pencil = '<span class="mc-pencil" aria-hidden="true"><i></i></span>';

    function layout({size = 7, marko, clues}) {
        // A crossing belongs to a single cell, irrespective of who wrote it.
        const board = Array(size * size).fill('');
        const starts = new Set();
        function place(entry) {
            const points = [...entry.word].map((_, i) =>
                entry.row * size + entry.col + i * (entry.down ? size : 1));
            starts.add(points[0]);
            points.forEach((point, i) => { board[point] = entry.word[i]; });
            return points;
        }
        const ink = new Set(marko.flatMap(place));
        const answers = clues.map(place);
        const numbers = [...starts].sort((a, b) => a - b);
        return {board, numbers, size, ink, answers};
    }

    function grid({board, numbers, size, ink}) {
        const squares = board.map((letter, i) => {
            if (!letter) return '<span class="mc-block"></span>';
            const n = numbers.indexOf(i) + 1;
            return `<span>${n ? `<small>${n}</small>` : ''}${ink.has(i) ? `<i>${letter}</i>` : ''}</span>`;
        });
        return `<span class="mc-grid" aria-hidden="true" style="--mc-size:${size}">${squares.join('')}</span>`;
    }

    // A small relief print accompanies the reports on the town clock.
    const tower = `<svg class="mc-tower" viewBox="0 0 160 112" aria-hidden="true">
        <g fill="none" stroke="currentColor" stroke-width="1.1">
            <path d="M0 13h25m1 2h13M4 17h18M0 21h19m7 0h18M0 25h31m9 0h15M0 29h39
                M3 34h51m-49 4h34m-39 5h28m77-18h18m-28 6h59m-40 4h46m-24 4h24
                M96 44h39m-27 4h52m-56 4h31m-21 4h46M95 60h15M2 50h39M13 54h30"/>
            <path stroke-width="2" d="M0 88l20-23 20 21 20-26 15 24 31-17 11 10 17-18 17 14 9-5
                M0 94h160M79 2v22m-6-15h13M65 51v39m27-39v38M62 51h34M60 79h36"/>
            <path fill="currentColor" d="M61 48l4-5q-6-9 7-18l7-12 6 12q14 9 7 18l5 5z
                M86 52h6v26h-7v-4q8-8 1-15zM48 91l10-11h40l12 11zM29 89l25-34 10 12v9L45 89z
                M93 63l13 1 22 27h-16L93 78zM21 65l9-3 10 9-5 10zM5 91l15-22 1 21z
                M132 61l-9 11 8 13 13-7zM143 90l17-21v22zM0 109h160v3H0z"/>
            <path stroke-width="3" d="M78 5h2M63 53h31M62 76h32M49 96v16m7-16v16m43-16v16m5-16v16
                M66 110v-12h6v12m10 0v-12h6v12M5 97v7m6-7v8m7-7v6m8-7v9m8-9v7
                M122 97v8m6-8v6m6-6v8m6-8v9m7-10v8m7-7v8"/>
            <path d="M35 87l19-24m-14 24 14-18m39-2 17 22m-17-17 12 16M0 101h43m70 1h44
                M44 39q4-3 8 1 2-5 7-4m44-20q4-1 7 3 2-5 7-5m4 8q4-2 6 1 3-4 8-3"/>
            <circle cx="77" cy="65" r="9" stroke-width="2.5"/>
            <path stroke-width="1.8" d="M70 65h2m10 0h2m-7 6v2m0-14v7l4-2"/>
            <path stroke="#e6d6b6" d="M78 20Q62 36 69 44m9-18Q67 36 72 43m5-13q-4 6-2 13
                M66 44h24M52 88h43M55 85h38M57 82h33M89 55v20"/>
        </g>
    </svg>`;
    const inscription = '<span class="mc-inscription">По вертикалі наступного разу — мої. <i>Марко</i></span>';

    function newsprint(issue, page) {
        const {day, date, headline, article, weather} = issues[issue];
        return `<span class="mc-masthead">
                <span class="mc-number">№ ${23 + issue}</span>
                <b>Вечірні вісті</b>
                <span class="mc-date"><strong${issue === 2 ? ' class="mc-circled"' : ''}>${day}</strong>${date}</span>
            </span>
            <span class="mc-running-head" aria-hidden="true">
                <span>Міська газета</span><b>Дозвілля</b><span>Сторінка 8</span>
            </span>
            <span class="mc-report">
                <b>${headline}</b>${tower}<span>${article}</span>
                <i>Погода в місті<br>${weather}</i>
            </span>
            <span class="mc-caption">Кросворд</span>
            ${grid(page)}`;
    }

    function paper(fresh = false, issue = 1, completed = false) {
        const prop = document.createElement('span');
        prop.className = 'mc-paper mc-folded';
        prop.setAttribute('aria-hidden', 'true');
        const page = layout(issues[issue]);
        if (completed) page.answers.flat().forEach(point => page.ink.add(point));
        else if (fresh) page.ink.clear();
        const signed = completed && issue === 3;
        prop.innerHTML = `<span class="mc-stock">${newsprint(issue, page)}
            ${signed ? inscription : '<span class="mc-columns"></span>'}
        </span>${signed ? '' : pencil}`;
        return prop;
    }

    function create(onSolved, {issue = 1, solved = [], medical = false, proof = false, onProgress = () => true} = {}) {
        const edition = issues[issue];
        const page = layout(edition);
        const {board, numbers, ink, answers} = page;
        const {clues} = edition;
        const complete = new Set(solved.filter(id => Number.isInteger(id) && id >= 1 && id <= clues.length
            && (medical || !clues[id - 1].medical)));
        const inspecting = proof && issue === 3 && complete.size === clues.length;
        const section = document.createElement('section');
        section.className = 'marko-crossword';
        section.dataset.issue = issue;
        section.setAttribute('aria-label', inspecting ? 'Газета з написом Марка' : 'Кросворд Марка');
        section.innerHTML = `
            <div class="mc-paper mc-open">
                <div class="mc-stock">
                    ${newsprint(issue, page)}
                    <div class="mc-clue">
                        <div class="mc-label"><span></span><b></b></div>
                        <h2></h2>
                        <div class="mc-choices" role="group"></div>
                        <p role="status"></p>
                    </div>
                </div>
                ${inspecting ? '' : pencil}
            </div>`;
        const choices = section.querySelector('.mc-choices');
        const note = section.querySelector('[role="status"]');
        const squares = section.querySelector('.mc-grid').children;
        const question = section.querySelector('h2');
        let index, answer, gaps, draft, reminder;

        function draw() {
            for (let i = 0; i < gaps.length; i++) {
                const square = squares[gaps[i]];
                square.querySelector('i')?.remove();
                if (draft[i]) {
                    const mark = document.createElement('i');
                    mark.textContent = draft[i];
                    square.append(mark);
                }
                square.classList.toggle('mc-next', i === draft.length);
            }
            choices.querySelector('[data-crossword="undo"]').disabled = !draft.length;
            const letters = answer.map(i => squares[i].querySelector('i')?.textContent || 'пропуск');
            choices.setAttribute('aria-label', question.textContent + ' ' + letters.join(', '));
        }

        function show() {
            index = clues.findIndex((_, i) => !complete.has(i + 1));
            section.dataset.word = index === -1 ? 'done' : index + 1;
            const known = new Set(ink);
            for (const id of complete) for (const point of answers[id - 1]) known.add(point);
            const entry = clues[index];
            answer = answers[index] || [];
            gaps = answer.filter(i => !known.has(i));
            draft = [];
            board.forEach((letter, i) => {
                if (!letter) return;
                const square = squares[i];
                square.className = answer.includes(i) ? 'mc-active' : '';
                if (ink.has(i)) square.classList.add('mc-marko');
                if (known.has(i) && !square.querySelector('i')) {
                    const mark = document.createElement('i');
                    mark.textContent = letter;
                    square.append(mark);
                }
            });
            const label = section.querySelector('.mc-label span');
            section.querySelector('.mc-label b').textContent = complete.size + ' / ' + clues.length;
            label.textContent = entry ? (numbers.indexOf(answer[0]) + 1) + '. По ' +
                (entry.down ? 'вертикалі' : 'горизонталі') : medical ? 'Для Марка' : 'Разом із Марком';
            question.textContent = entry ? entry.clue : 'Усі слова зійшлися.';
            question.classList.toggle('mc-medical', !!entry?.medical);
            // Leave the crossings on the page, but no keyboard or answer until the doctor visit.
            if (!entry || (entry.medical && !medical)) {
                choices.removeAttribute('aria-label');
                const action = entry ? 'Відкласти олівець' : issue === 3 ? 'До Марка' : 'Передати олівець';
                choices.innerHTML = `<button type="button" data-crossword="done">${inspecting ? 'Скласти газету' : action}</button>`;
                if (inspecting) {
                    section.dataset.proof = 'true';
                    question.innerHTML = inscription;
                    label.parentElement.remove();
                    note.remove();
                } else note.textContent = entry ? entry.hint : edition.end;
                return;
            }
            reminder = entry.medical ? `Лікар підказав «${entry.word}».` : '';
            const invitation = edition.marko.length === 1 ? 'Одне слово моє. Далі разом?' : 'Два слова мої. Решту разом?';
            note.textContent = reminder || (complete.size ? 'Літери на перетинах уже є.' : invitation);
            choices.style.setProperty('--mc-letters', entry.keys.length / 2);
            choices.innerHTML = [...entry.keys].map(letter =>
                `<button type="button" data-crossword="${letter}">${letter}</button>`).join('') +
                '<button type="button" data-crossword="undo" aria-label="Витерти останню літеру">Стерти</button>' +
                (entry.medical ? '' : '<button type="button" data-crossword="hint" aria-label="Попросити підказку в Марка">Марко?</button>');
            draw();
        }

        function press(event) {
            const button = event.target.closest('button[data-crossword]');
            if (!button || button.disabled) return;
            const key = button.dataset.crossword;
            if (key === 'done') {
                if (onSolved() !== false) choices.removeEventListener('click', press);
                return;
            }
            if (key === 'hint') {
                note.textContent = clues[index].hint;
                return;
            }
            note.textContent = reminder;
            if (key === 'undo') draft.pop();
            else draft.push(key);
            if (draft.length === gaps.length) {
                if (draft.some((letter, i) => letter !== board[gaps[i]])) {
                    draft = [];
                    note.textContent = 'Не сходиться. ' + (reminder || 'Спитаєш мене?');
                } else if (onProgress([...complete, index + 1]) === false) {
                    draft.pop();
                    note.textContent = 'Не збереглося. Повтори літеру.';
                } else {
                    complete.add(index + 1);
                    draw();
                    show();
                    choices.querySelector('button').focus({preventScroll:true});
                    return;
                }
            }
            draw();
        }
        choices.addEventListener('click', press);
        // Only accept letters present on the page, including on a physical keyboard.
        section.addEventListener('keydown', event => {
            if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
            const key = event.key === 'Backspace' ? 'undo' : event.key.toUpperCase();
            const button = [...choices.children].find(item => item.dataset.crossword === key);
            if (!button) return;
            event.preventDefault();
            button.click();
        });
        show();
        return section;
    }
    root.PalataCrossword = Object.freeze({create, paper});
})(window);
