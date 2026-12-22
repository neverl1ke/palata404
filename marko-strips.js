/* The recorder of the rehabilitation ward. One notch is one major division. */
(function (root) {
    'use strict';
    const notch = 4; // percent of the paper width
    const limit = 3;

    function strip(room, first) {
        const beats = [first, first + 80, first + 240];
        let line = 'M165 78';
        for (let x = 166; x <= 970; x++) {
            let y = 78 + Math.sin(x * 1.1) * .85 + Math.cos(x * .21) + Math.sin(x * .12);
            for (const peak of beats) {
                const t = x - peak;
                if (t >= 0 && t < 47) y -= Math.sin(t * .58) * Math.exp(-t / 13) * 67;
            }
            line += 'L' + x + ' ' + y.toFixed(1);
        }
        return `<div class="ms-strip">
            <strong>${room}</strong>
            <svg viewBox="0 0 1000 155" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                    <pattern id="ms-grid-${room}" width="40" height="40" patternUnits="userSpaceOnUse">
                        <path d="M0 10H40M0 20H40M0 30H40M10 0V40M20 0V40M30 0V40" fill="none" stroke="#914c33" stroke-opacity=".24" stroke-width=".8"/>
                        <path d="M0 40V0H40" fill="none" stroke="#90462b" stroke-opacity=".52" stroke-width="2"/>
                    </pattern>
                </defs>
                <rect x="142" y="10" width="840" height="135" fill="url(#ms-grid-${room})" stroke="#91563880"/>
                <path d="${line}" stroke="#232e37" stroke-width="3" stroke-linejoin="round" fill="none"/>
                <path d="M240 3V152" stroke="#a32c1c" stroke-width="5"/>
                <path d="M229 0H251L240 16ZM229 155H251L240 139Z" fill="#a32c1c"/>
            </svg>
        </div>`;
    }
    function mount(stage, resolve) {
        const desk = document.createElement('section');
        desk.className = 'mk-strips';
        desk.setAttribute('aria-label', 'Звірка стрічок самописця');
        desk.innerHTML = `
            <div class="ms-heading"><h2>Стрічки самописця</h2><span>Час ⟶</span></div>
            <div class="ms-records">
                ${strip('406',320)}
                ${strip('906',640)}
            </div>
            <div class="ms-controls">
                <button type="button" data-align="left">← Ліворуч</button>
                <p role="status" aria-atomic="true"></p>
                <button type="button" data-align="right">Праворуч →</button>
            </div>
            <div class="ms-answers">
                <h3>Звідки надійшов виклик?</h3>
                <button type="button" data-align="406">З 406-ї</button>
                <button type="button" data-align="906">З 906-ї</button>
            </div>`;
        const find = key => desk.querySelector('[data-align="' + key + '"]');
        const paper = desk.querySelector('.ms-strip:last-child');
        const status = desk.querySelector('[role=status]');
        paper.tabIndex = 0;
        paper.setAttribute('role','slider');
        paper.setAttribute('aria-label','Посунути нижню стрічку 906');
        paper.setAttribute('aria-valuemin', -limit);
        paper.setAttribute('aria-valuemax', limit);
        let offset;
        let drag;
        let sent = false;
        function move(value) {
            offset = Math.min(limit, Math.max(-limit, value));
            desk.dataset.offset = offset;
            paper.style.transform = 'translateX(' + offset * notch + '%)';
            paper.setAttribute('aria-valuenow', offset);
            paper.setAttribute('aria-valuetext', offset
                ? 'Риска на ' + Math.abs(offset) + (offset < 0 ? ' лівіше' : ' правіше')
                : 'Риски збіглися. На стрічці 406 удари на поділках 2, 4 і 8, на 906 — 10, 12 і 16.');
            status.textContent = offset
                ? 'Посунь нижню стрічку, щоб червоні риски збіглися.'
                : 'Риски збіглися. На якій стрічці удари з’явилися раніше?';
            find('left').disabled = offset === -limit;
            find('right').disabled = offset === limit;
        }
        find('left').onclick = () => move(offset - 1);
        find('right').onclick = () => move(offset + 1);
        paper.onkeydown = e => {
            if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
            e.preventDefault();
            move(offset + (e.key === 'ArrowRight' ? 1 : -1));
        };
        function distance(event) {
            return drag.from + (event.clientX - drag.x) / drag.step;
        }
        paper.onpointerdown = event => {
            if (event.button !== 0 || drag) return;
            paper.setPointerCapture(event.pointerId);
            drag = {id:event.pointerId, x:event.clientX, from:offset, step:paper.getBoundingClientRect().width * notch / 100};
        };
        paper.onpointermove = event => {
            if (event.pointerId !== drag?.id) return;
            const next = Math.round(distance(event));
            if (next !== offset) move(next);
        };
        paper.onlostpointercapture = () => { drag = null; };
        function answer(source) {
            if (sent) return;
            if (offset) {
                status.textContent = offset > 0
                    ? 'Нижня риска правіше. Зсунь стрічку ліворуч.'
                    : 'Нижня риска лівіше. Зсунь стрічку праворуч.';
            } else if (source !== '406') {
                status.textContent = 'У 906-й уже відповідали. Простеж обидва записи зліва направо.';
            } else {
                sent = true;
                if (resolve({offset:0,source}) === false) {
                    sent = false;
                    status.textContent = 'Не вдалося зберегти. Спробуй ще раз.';
                }
            }
        }
        for (const source of ['406','906']) find(source).onclick = () => answer(source);
        move(2);
        stage.append(desk);
    }

    root.PalataStrips = Object.freeze({mount});
})(window);
