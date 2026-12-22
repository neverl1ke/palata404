/* Marko's copies of «Вечірні вісті». A saved id denotes one complete
   player word, independent of the printed numbers and of letter positions. */
(function (root) {
    'use strict';

    const issues = {
        1: {
            marko: [
                {word:'ЧАЙ', row:0, col:3, down:true},
                {word:'ВІКНО', row:0, col:6, down:true}
            ],
            clues: [
                {word:'ЧАЙНИК', row:2, col:1, keys:'АОИМНЧРС',
                    clue:'Де під кришкою народжується свист?',
                    hint:'Як почую, дістаю заварку.'},
                {word:'НИТКА', row:2, col:4, down:true, keys:'КИЛАТСОП',
                    clue:'Її слід на полотні називають швом.',
                    hint:'Шукай кінець на котушці.'},
                {word:'СВІТЛО', row:4, col:1, keys:'ІСАНЛВЗЕ',
                    clue:'Що можна і пролити, і ввімкнути?',
                    hint:'Падає з вікна аж до ліжка.'},
                {word:'ЧАШКА', row:6, col:0, keys:'ШИЧАКСУР',
                    clue:'Що ставлять на блюдце вушком праворуч?',
                    hint:'Я тримаю її обома руками, гріюся.'}
            ],
            end:'Залишишся ще трохи?'
        },
        2: {
            marko: [
                {word:'ЛИСТ', row:0, col:6, down:true},
                {word:'ГІЛКА', row:2, col:2, down:true}
            ],
            clues: [
                {word:'ГОЛОС', row:2, col:2, keys:'НАЛУІРОДЕС',
                    clue:'Його віддають на виборах і зривають криком.',
                    hint:'Твій я вже й за дверима впізнаю.'},
                {word:'СЛОВО', row:4, col:1, keys:'ЕМСОНІВАРИ',
                    clue:'Буває вставним, останнім і чесним.',
                    hint:'Даси його — дотримайся.'},
                {word:'ЛАВКА', row:2, col:4, down:true, keys:'УПРЕАІКНТО',
                    clue:'І дрібна крамниця, і місце під липою.',
                    hint:'Пам’ятаєш, де ми пили чай?'},
                {word:'ХМАРА', row:6, col:0, keys:'РСМЕІТКХШВ',
                    clue:'Що важчає від води, не торкаючись землі?',
                    hint:'Її тінь біжить полем за вітром.'}
            ],
            end:'Можна я заберу цей номер?'
        },
        3: {
            size: 8,
            marko: [{word:'ДЗЕРКАЛО', row:0, col:0}],
            clues: [
                {word:'ЗГАДКА', row:0, col:1, down:true, keys:'ИКСАОДНВГЛ',
                    clue:'Побіжна в розмові, добра про людину.',
                    hint:'На неї лишають фото з підписом.'},
                {word:'РОДИНА', row:0, col:3, down:true, keys:'ІНРАКВДИТО',
                    clue:'На її дереві замість листя — імена.',
                    hint:'На гілках і дід, і онука.'},
                {word:'ЛАСТІВКА', row:0, col:6, down:true, keys:'ІКРИСАВНОТ',
                    clue:'Хвіст як ножиці, а дім ліпить із глини.',
                    hint:'Одна така весни не робить.'},
                {word:'КАЛЕНДАР', row:7, col:0, keys:'ДИТКЛАРЕОН',
                    clue:'Що на стіні за рік худне на цілу книжку?',
                    hint:'У бабусі на кухні був відривний.'},
                {word:'ЕКМНЕЗІЯ', row:4, col:0, keys:'МІЗТЯАЕОНС', medical:true,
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

    function paper(fresh = false, issue = 1, completed = false) {
        const prop = document.createElement('span');
        prop.className = 'mc-paper mc-folded';
        prop.setAttribute('aria-hidden', 'true');
        const page = layout(issues[issue]);
        if (completed) page.answers.flat().forEach(point => page.ink.add(point));
        else if (fresh) page.ink.clear();
        prop.innerHTML = `<span class="mc-stock">
            <b>Вечірні вісті</b>${grid(page)}<span class="mc-columns"></span>
        </span>${pencil}`;
        return prop;
    }

    function create(onSolved, {issue = 1, solved = [], medical = false, onProgress = () => true} = {}) {
        const edition = issues[issue];
        const page = layout(edition);
        const {board, numbers, ink, answers} = page;
        const {clues} = edition;
        const complete = new Set(solved.filter(id => Number.isInteger(id) && id >= 1 && id <= clues.length
            && (medical || !clues[id - 1].medical)));
        const section = document.createElement('section');
        section.className = 'marko-crossword';
        section.dataset.issue = issue;
        section.setAttribute('aria-label', 'Кросворд Марка');
        section.innerHTML = `
            <div class="mc-paper mc-open">
                <div class="mc-stock">
                    <div class="mc-masthead">
                        <span>№ ${23 + issue}</span><b>Вечірні вісті</b><span>${issue === 2 ? 'Середа' : issue === 3 ? 'Четвер' : 'Дозвілля'}</span>
                    </div>
                    ${grid(page)}
                    <div class="mc-clue">
                        <div class="mc-label"><span></span><b></b></div>
                        <h2></h2>
                        <div class="mc-choices" role="group"></div>
                        <p role="status"></p>
                    </div>
                </div>
                ${pencil}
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
                choices.innerHTML = `<button type="button" data-crossword="done">${action}</button>`;
                note.textContent = entry ? entry.hint : edition.end;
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
