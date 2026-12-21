/* Marko's copy of the evening paper. Only handing back the pencil advances the story. */
(function (root) {
    'use strict';

    // МАСКА / ДІРКА / КОКОС cross МЕДИК, СИРОК and АВАНС.
    const rows = ['МАСКА', 'Е#И#В', 'ДІРКА', 'И#О#Н', 'КОКОС'];
    const numbers = {0: 1, 2: 2, 4: 3, 10: 4, 20: 5};
    const hints = {
        КІРКА: 'Глянь, у нас же перша «Д».',
        ЗАПАХ: 'А посередині має бути «Р».'
    };
    const strokes = {
        І: 'M20 17 Q25 15 42 14 M33 15 Q27 36 23 47 M15 47 Q24 46 34 46',
        К: 'M27 13 Q19 28 14 47 M47 13 C40 13 31 32 20 32 Q30 28 34 40 T45 45'
    };
    const pencil = '<span class="mc-pencil" aria-hidden="true"><i></i></span>';

    function grid(fresh = false) {
        const cells = [...rows.join('')].map((letter, index) => {
            if (letter === '#') return '<span class="mc-block"></span>';
            const number = numbers[index] ? `<small>${numbers[index]}</small>` : '';
            if (fresh) return `<span>${number}</span>`;
            if (index === 11 || index === 13) return '<span class="mc-blank"></span>';
            return `<span>${number}<i>${letter}</i></span>`;
        });
        const circle = fresh ? '' : `
            <svg viewBox="0 0 300 300" fill="none" stroke="currentColor" stroke-linecap="round">
                <path d="M 274 117 C 202 113, 28 112, 2 124 S -15 177, 7 181 S 262 187, 292 180 S 322 120, 289 118 L 248 116" stroke-width="2"/>
                <path d="M 13 179 C 96 186, 237 184, 290 178" stroke-width="1"/>
            </svg>`;
        return `<span class="mc-grid" aria-hidden="true">${cells.join('')}${circle}</span>`;
    }

    function paper(fresh = false) {
        const prop = document.createElement('span');
        prop.className = 'mc-paper mc-folded';
        prop.setAttribute('aria-hidden', 'true');
        prop.innerHTML = `<span class="mc-stock">
            <b>Вечірні вісті</b>${grid(fresh)}<span class="mc-columns"></span>
        </span>${pencil}`;
        return prop;
    }

    function create(onSolved) {
        const section = document.createElement('section');
        section.className = 'marko-crossword';
        section.setAttribute('aria-label', 'Кросворд Марка');
        section.innerHTML = `
            <div class="mc-paper mc-open">
                <div class="mc-stock">
                    <div class="mc-masthead">
                        <span>№ 24</span><b>Вечірні вісті</b><span>Дозвілля</span>
                    </div>
                    ${grid()}
                    <div class="mc-clue">
                        <div class="mc-label">4. По горизонталі</div>
                        <h2>Що лишається<br>від бублика?</h2>
                        <div class="mc-choices" role="group" aria-label="П’ять літер. Д, пропуск, Р, пропуск, А.">
                            ${['КІРКА', rows[2], 'ЗАПАХ'].map(word =>
                                `<button type="button" data-crossword="${word}">${word}</button>`).join('')}
                        </div>
                        <p role="status">Це слово лишив тобі. Марко</p>
                    </div>
                    <div class="mc-down"><b>По вертикалі.</b> 1.&nbsp;Працівник лікарні. 2.&nbsp;Солодкий, у&nbsp;глазурі. 3.&nbsp;Частина платні наперед.</div>
                </div>
                ${pencil}
            </div>`;

        const choices = section.querySelector('.mc-choices');
        const note = section.querySelector('[role="status"]');
        choices.addEventListener('click', function choose(event) {
            const button = event.target.closest('button[data-crossword]');
            if (!button || button.disabled) return;
            const word = button.dataset.crossword;
            if (word !== rows[2]) {
                note.textContent = hints[word];
                button.disabled = true;
                choices.querySelector('button:enabled').focus({preventScroll: true});
                return;
            }

            choices.removeEventListener('click', choose);
            section.querySelectorAll('.mc-blank').forEach((cell, i) => {
                const letter = word[1 + i * 2];
                cell.innerHTML = `<svg viewBox="0 0 60 60"><desc>${letter}</desc><path
                    d="${strokes[letter]}" pathLength="1" fill="none" stroke="currentColor"
                    stroke-linecap="round" stroke-width="3"/></svg>`;
            });
            note.textContent = 'Зійшлося! А я б не вгадав.';
            const done = document.createElement('button');
            done.type = 'button';
            done.dataset.crossword = 'done';
            done.textContent = 'Передати олівець';
            done.addEventListener('click', function handBack() {
                if (onSolved() !== false) done.removeEventListener('click', handBack);
            });
            choices.removeAttribute('aria-label');
            choices.removeAttribute('role');
            choices.replaceChildren(done);
            done.focus({preventScroll: true});
        });
        return section;
    }

    root.PalataCrossword = Object.freeze({create, paper});
})(window);
