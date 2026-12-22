/* The recorder stays in the staff room. The player takes away an inference. */
(function (root) {
    'use strict';

    const fragments = [
        {title:'Початок запису', text:'Клацання. Крізь шурхіт чути, як десь далеко котять візок.'},
        {title:'Стук по металу', text:'Тук, тук… Пауза. І ще один удар. Так ми з Марком просимо посидіти поруч.', sound:'knocks'},
        {title:'Голос у палаті', text:'Хтось тихо відповідає. «Я тут. Побуду з тобою». Потім скрипить стілець.'},
        {title:'За вікном', text:'Б’є годинник на ратуші. Короткий передзвін відбиває чверть години.', sound:'chimes'},
        {title:'Кінець запису', text:'Двері зачиняються. Лишається тільки шипіння плівки.'}
    ];

    // The five stretches of tape have different silhouettes even with the sound off.
    function trace() {
        const pulses = [[19,7],[55,2],[66,2],[89,2],[105,4],[119,6],[133,4],[152,15],[168,10],[199,5]];
        let path = '';
        for (let x = 0; x < 225; x++) {
            const level = pulses.reduce((peak, [at, width]) =>
                Math.max(peak, 12 * Math.exp(-Math.abs(x - at) / width)), 0);
            const height = .6 + level * (.65 + Math.cos(x * 11.1) * .35);
            path += `M${x} ${(13 - height).toFixed(1)}V${(13 + height).toFixed(1)}`;
        }
        return `<svg viewBox="0 0 225 26" preserveAspectRatio="none" aria-hidden="true">
            <path d="${path}" stroke="currentColor" stroke-width=".72"/></svg>`;
    }

    function mount(stage, resolve, options = {}) {
        const player = document.createElement('section');
        player.className = 'mk-recorder';
        player.setAttribute('aria-label','Службовий магнітофон');
        // Use the copy the player already carries, including its date, print and article.
        const issue = root.PalataCrossword.paper(true, 3);
        const article = issue.querySelector('.mc-report > span').textContent;
        const lines = article.split(/(?<=\.)\s+/);
        const reel = '<span class="mr-reel"><i></i><b></b></span>';
        player.innerHTML = `
            <div class="mr-desk">
                <div class="mr-machine">
                    <div class="mr-feed" aria-hidden="true">
                        <div class="mr-tape"></div>
                        ${reel}${reel}
                        <div class="mr-meter"><i></i></div>
                        <div class="mr-led"></div>
                        <div class="mr-guides"></div>
                    </div>
                    <span class="mr-sticker">Вт · 16 вересня</span>
                    <div class="mr-strip">
                        ${trace()}
                        <span class="mr-cursor"></span>
                        <span class="mr-ticks" aria-hidden="true">
                            ${fragments.map((_, i) => `<span>00:${String(i * 4).padStart(2,'0')}</span>`).join('')}
                        </span>
                        <input type="range" min="0" max="4" step="1" value="0" aria-label="Головка відтворення" data-recorder="seek">
                    </div>
                    <div class="mr-transport">
                        <button type="button" data-recorder="prev">Назад</button>
                        <button type="button" data-recorder="play">Відтворити</button>
                        <button type="button" data-recorder="next">Далі</button>
                    </div>
                </div>
                <div class="mr-transcript">
                    <div class="mr-stamp">Виклик · 406</div>
                    <div aria-live="polite" aria-atomic="true">
                        <h2></h2>
                        <p></p>
                    </div>
                    <em></em>
                </div>
                <button type="button" data-recorder="paper"><span>Звірити з №26</span></button>
            </div>
            <section class="mr-article" aria-label="Стаття з газети №26" hidden>
                <div class="mr-page">
                    <div class="mr-column">
                        <h2></h2>
                        <p>${lines.slice(1,3).join(' ')}</p>
                    </div>
                    <div class="mr-evidence">
                        <p role="status"></p>
                        <button type="button" data-recorder="hour">${lines[0]}</button>
                        <button type="button" data-recorder="quarters">${lines[3]}</button>
                        <button type="button" data-recorder="night">${lines[4]}</button>
                    </div>
                    <button type="button" data-recorder="return">До запису</button>
                </div>
            </section>`;

        const find = selector => player.querySelector(selector);
        const key = name => find('[data-recorder="' + name + '"]');
        const desk = find('.mr-desk');
        const articleView = find('.mr-article');
        const message = find('[role="status"]');
        const head = key('seek');
        const heard = new Set();
        const ready = () => [1, 2, 3].every(i => heard.has(i));
        const prompt = 'На плівці — вівторок, 16 вересня. Який рядок спростовує цю дату?';
        const small = issue.cloneNode(true);
        key('paper').prepend(small);
        find('.mr-page').prepend(issue.querySelector('.mc-masthead'));
        find('.mr-column h2').textContent = issue.querySelector('.mc-report b').textContent;
        find('.mr-column p').before(issue.querySelector('.mc-tower'));

        function listen(index) {
            if (index < 0 || index >= fragments.length) return;
            player.dataset.fragment = index;
            head.value = index;
            const clip = fragments[index];
            head.setAttribute('aria-valuetext', (index * 4) + ' с · ' + clip.title);
            player.style.setProperty('--mr-pos', (10 + index * 20) + '%');
            key('prev').disabled = index === 0;
            key('next').disabled = index === fragments.length - 1;
            find('.mr-transcript h2').textContent = clip.title;
            find('.mr-transcript p').textContent = clip.text;
            heard.add(index);
            find('.mr-ticks').children[index].classList.add('mr-heard');
            find('.mr-transcript em').textContent = ready() ? 'Перевір дату за газетою.' :
                heard.size === 1 ? 'Посунь головку або натисни «Далі».' :
                'Знайди ' + ['стукіт', 'відповідь', 'передзвін'].filter((_, i) => !heard.has(i + 1)).join(', ') + '.';
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                for (const reel of player.querySelectorAll('.mr-reel i')) {
                    reel.getAnimations().forEach(animation => animation.cancel());
                    reel.animate([{rotate:'0deg'},{rotate:'120deg'}], {duration:1300,easing:'ease-in-out'});
                }
                find('.mr-meter i').animate([{rotate:'-28deg'},{rotate:'35deg'},{rotate:'2deg'},{rotate:'22deg'},{rotate:'-28deg'}],900);
            }
            if (clip.sound) options.play?.(clip.sound);
        }

        head.oninput = () => listen(head.valueAsNumber);
        key('prev').onclick = () => listen(head.valueAsNumber - 1);
        key('next').onclick = () => listen(head.valueAsNumber + 1);
        key('play').onclick = () => listen(head.valueAsNumber);
        key('paper').onclick = () => {
            desk.inert = true;
            articleView.hidden = false;
            message.textContent = ready() ? prompt : 'Спершу знайди на плівці стукіт, відповідь і передзвін.';
            key('hour').focus({preventScroll:true});
        };
        key('return').onclick = () => {
            articleView.hidden = true;
            desk.inert = false;
            head.focus({preventScroll:true});
        };
        for (const action of ['hour','quarters','night']) {
            key(action).onclick = () => {
                if (!ready()) {
                    message.textContent = 'Повернись до запису. Ще не всі звуки вдалося розібрати.';
                } else if (action === 'hour') {
                    message.textContent = 'То був бій цілої години. На плівці інший передзвін.';
                } else if (action === 'night') {
                    message.textContent = 'Цей рядок пояснює нічну тишу. А що змінилося вдень?';
                } else if (resolve({clue:'quarters'}) === false) {
                    message.textContent = 'Не вдалося зберегти. Вибери рядок ще раз.';
                }
            };
        }
        stage.append(player);
        listen(0);
    }

    root.PalataRecorder = Object.freeze({mount});
})(window);
