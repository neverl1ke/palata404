/* Marko's two copies of «Вечірні вісті». A saved id denotes one complete
   player word, independent of the printed numbers and of letter positions. */
(function (root) {
    'use strict';

    const size = 7;
    const issues = {
        1: {
            marko: [
                {word:'ЧАЙ', row:0, col:3, down:true},
                {word:'ВІКНО', row:0, col:6, down:true}
            ],
            clues: [
                {word:'ЧАЙНИК', row:2, col:1, keys:'АОИНЧР',
                    clue:'З носиком і вушком, а голова кипить.',
                    hint:'Наш на плиті свистить.'},
                {word:'НИТКА', row:2, col:4, down:true, keys:'КИЛАТС',
                    clue:'Що тягнеться за голкою крізь тканину?',
                    hint:'У мене на руці червона.'},
                {word:'СВІТЛО', row:4, col:1, keys:'ІСАНЛВ',
                    clue:'Що проходить крізь шибку, не розбивши її?',
                    hint:'Його дає і лампа, і сонце.'},
                {word:'ЧАШКА', row:6, col:0, keys:'ШИЧАКС',
                    clue:'Має вушко й стоїть на блюдці.',
                    hint:'З неї п’ємо чай.'}
            ],
            end:'Залишишся ще трохи?'
        },
        2: {
            marko: [
                {word:'ЛИСТ', row:0, col:6, down:true},
                {word:'ГІЛКА', row:2, col:2, down:true}
            ],
            clues: [
                {word:'ГОЛОС', row:2, col:2, keys:'ЛАОГІР',
                    clue:'Що можна впізнати, не бачачи обличчя?',
                    hint:'Буває тихий, хрипкий…'},
                {word:'СЛОВО', row:4, col:1, keys:'ЕМСОВА',
                    clue:'Його дають і тримають без рук.',
                    hint:'Даси його — дотримайся.'},
                {word:'ЛАВКА', row:2, col:4, down:true, keys:'АПРЕІК',
                    clue:'Місце в парку, де можна сісти вдвох.',
                    hint:'Така є в нас під вікном.'},
                {word:'ХМАРА', row:6, col:0, keys:'РСМЕХТ',
                    clue:'Несеться небом і поливає землю.',
                    hint:'Вона часом затуляє сонце.'}
            ],
            end:'Можна я заберу цей номер?'
        }
    };
    const pencil = '<span class="mc-pencil" aria-hidden="true"><i></i></span>';

    const cells = entry => [...entry.word].map((_, i) =>
        entry.row * size + entry.col + i * (entry.down ? size : 1));

    function layout(issue) {
        // A crossing belongs to a single cell, irrespective of who wrote it.
        const board = Array(size * size).fill('');
        const starts = new Set();
        for (const entry of [...issue.marko, ...issue.clues]) {
            const points = cells(entry);
            starts.add(points[0]);
            points.forEach((point, i) => { board[point] = entry.word[i]; });
        }
        const numbers = [...starts].sort((a, b) => a - b);
        return {board, numbers};
    }

    function grid({board, numbers}, ink) {
        const squares = board.map((letter, i) => {
            if (!letter) return '<span class="mc-block"></span>';
            const n = numbers.indexOf(i) + 1;
            return `<span>${n ? `<small>${n}</small>` : ''}${ink.has(i) ? `<i>${letter}</i>` : ''}</span>`;
        });
        return `<span class="mc-grid" aria-hidden="true">${squares.join('')}</span>`;
    }

    function paper(fresh = false) {
        const prop = document.createElement('span');
        prop.className = 'mc-paper mc-folded';
        prop.setAttribute('aria-hidden', 'true');
        const ink = new Set(fresh ? [] : issues[1].marko.flatMap(cells));
        prop.innerHTML = `<span class="mc-stock">
            <b>Вечірні вісті</b>${grid(layout(issues[1]), ink)}<span class="mc-columns"></span>
        </span>${pencil}`;
        return prop;
    }

    function create(onSolved, {issue = 1, solved = [], onProgress = () => true} = {}) {
        const edition = issues[issue];
        const {board, numbers} = layout(edition);
        const {marko, clues} = edition;
        const complete = new Set(solved.filter(id => Number.isInteger(id) && id >= 1 && id <= clues.length));
        const ink = new Set(marko.flatMap(cells));
        const section = document.createElement('section');
        section.className = 'marko-crossword';
        section.dataset.issue = issue;
        section.setAttribute('aria-label', 'Кросворд Марка');
        section.innerHTML = `
            <div class="mc-paper mc-open">
                <div class="mc-stock">
                    <div class="mc-masthead">
                        <span>№ ${23 + issue}</span><b>Вечірні вісті</b><span>Дозвілля</span>
                    </div>
                    ${grid({board, numbers}, ink)}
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
        let index, answer, gaps, draft, hints;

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
            for (const id of complete) for (const point of cells(clues[id - 1])) known.add(point);
            const entry = clues[index];
            answer = entry ? cells(entry) : [];
            gaps = answer.filter(i => !known.has(i));
            draft = [];
            hints = 0;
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
            if (!entry) {
                label.textContent = 'Разом із Марком';
                question.textContent = 'Усі слова зійшлися.';
                choices.removeAttribute('aria-label');
                choices.innerHTML = '<button type="button" data-crossword="done">Передати олівець</button>';
                note.textContent = edition.end;
                return;
            }
            label.textContent = (numbers.indexOf(answer[0]) + 1) + '. По ' + (entry.down ? 'вертикалі' : 'горизонталі');
            question.textContent = entry.clue;
            note.textContent = complete.size ? 'Літери на перетинах уже є.' : 'Два слова мої. Решту разом?';
            choices.innerHTML = [...entry.keys].map(letter =>
                `<button type="button" data-crossword="${letter}">${letter}</button>`).join('') +
                '<button type="button" data-crossword="undo" aria-label="Витерти останню літеру">Стерти</button>' +
                '<button type="button" data-crossword="hint" aria-label="Попросити підказку в Марка">Марко?</button>';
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
                note.textContent = hints++ ? 'Далі впиши «' + board[gaps[draft.length]] + '».' : clues[index].hint;
                return;
            }
            note.textContent = '';
            if (key === 'undo') draft.pop();
            else draft.push(key);
            if (draft.length === gaps.length) {
                if (draft.some((letter, i) => letter !== board[gaps[i]])) {
                    draft = [];
                    note.textContent = 'Не сходиться. Спитаєш мене?';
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
        show();
        return section;
    }
    root.PalataCrossword = Object.freeze({create, paper});
})(window);
