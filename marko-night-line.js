/* The night line. Only a completed investigation is sent to the quest engine.
   All clues have a visual equivalent and no step requires timed input. */
(function (root) {
    'use strict';

    function sound() {
        let ctx;
        function play(kind) {
            const Audio = root.AudioContext || root.webkitAudioContext;
            if (!Audio) return;
            try {
                ctx ??= new Audio();
                if (ctx.state === 'suspended') ctx.resume().catch(() => {});
                const tone = (delay, hz, length, volume) => {
                    const at = ctx.currentTime + delay;
                    const osc = ctx.createOscillator(), gain = ctx.createGain();
                    osc.frequency.value = hz;
                    gain.gain.setValueAtTime(0, at);
                    gain.gain.linearRampToValueAtTime(volume, at + .003);
                    gain.gain.exponentialRampToValueAtTime(.0001, at + length);
                    osc.connect(gain).connect(ctx.destination);
                    osc.start(at);
                    osc.stop(at + length);
                };
                if (kind === 'chimes') {
                    [659,523,587,392].forEach((hz,i) => {
                        tone(i*.28,hz,.97,.052);
                        tone(i*.28,hz*2.41,.43,.013);
                    });
                } else if (kind === 'dial') {
                    [0,.05,.1].forEach(t => tone(t,340,.028,.075));
                } else if (kind === 'ring') {
                    [425,450].forEach(hz => tone(.11,hz,.6,.05));
                } else {
                    for (const t of kind === 'knocks' ? [0,.24,.96] : [0]) {
                        tone(t,204,.09,.16);
                        tone(t,914,.13,.055);
                        tone(t,1480,.16,.021);
                    }
                }
            } catch { /* Captions and the dial remain usable without Web Audio. */ }
        }
        return {play, stop() { ctx?.close().catch(() => {}); }};
    }

    // The crossing from III to the left terminal has a gap underneath it,
    // so there are three continuous wires and no ambiguous junction.
    const drawing = `<svg viewBox="0 0 300 310" class="nl-sketch" role="img" aria-label="Три дроти. Знизу зліва направо цифри один, вісім, три. Зверху перший дріт іде до середнього контакту, другий до правого, третій до лівого.">
      <g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round">
        <path d="M51 65 C53 129 154 136 150 245 M150 65 C145 146 248 95 249 245"/>
        <path d="M249 65 C251 165 47 138 51 245" stroke="#dbc29a" stroke-width="16"/>
        <path d="M249 65 C251 165 47 138 51 245"/>
        <path stroke-width="2" d="M37 59q15 12 30 0 M137 59q15 12 29 -1 M234 58q16 14 30 0"/>
        <circle cx="51" cy="247" r="5"/><circle cx="150" cy="247" r="5"/><circle cx="249" cy="247" r="5"/>
      </g>
      <g text-anchor="middle" fill="currentColor">
        <text x="51" y="51">I</text><text x="150" y="51">II</text><text x="249" y="51">III</text>
        <text x="51" y="296">1</text><text x="150" y="296">8</text><text x="249" y="296">3</text>
      </g>
    </svg>`;

    function trace(stage, resolve) {
        const sheet = document.createElement('section');
        sheet.className = 'nl-leaf';
        sheet.innerHTML = `<div class="nl-notes">
            <h2>Журнал лінії · 903</h2>
            <p role="status">Проведи олівцем по вм’ятинах на правій сторінці. Можна й торкатися окремих місць.</p>
            <span class="nl-count"></span>
            <button type="button" class="nl-act" data-marko-next="end" hidden>Запам’ятати схему</button>
            </div>
            <div class="nl-imprint" aria-label="Сліди на папері">
                <div class="nl-graphite" aria-hidden="true">${drawing}</div>
                <div class="nl-patches"></div>
            </div>`;
        stage.append(sheet);
        let rubbing = 0;
        const paper = sheet.querySelector('.nl-imprint');
        const graphite = paper.querySelector('.nl-graphite');
        const patches = sheet.querySelector('.nl-patches');
        const count = sheet.querySelector('.nl-count');
        const done = sheet.querySelector('.nl-act');
        function reveal(button) {
            const n = Number(button.dataset.trace);
            if (rubbing & (1 << n)) return;
            rubbing |= 1 << n;
            button.setAttribute('aria-pressed','true');
            button.classList.add('rubbed');
            const areas = [...patches.children].filter(b => b.classList.contains('rubbed'));
            // Separate layers overlap at the edges like broad pencil strokes.
            graphite.style.maskImage = areas.map(b => {
                const i = Number(b.dataset.trace);
                return 'radial-gradient(ellipse 28% 42% at ' + ((i%3+.5)*100/3) + '% ' +
                    (i<3 ? 25 : 75) + '%,black 69%,transparent 100%)';
            }).join(',');
            count.textContent = areas.length + ' / 6';
            if (rubbing !== 63) return;
            graphite.style.maskImage = 'none';
            graphite.removeAttribute('aria-hidden');
            count.textContent = '';
            sheet.querySelector('[role=status]').textContent = '«Від I, II та III веди пальцем уздовж дротів. Внизу три цифри. Запам’ятай порядок і покажи схему моїй сестрі в 906-й».';
            const diagram = graphite.querySelector('svg');
            diagram.id = 'nl-wiring';
            done.setAttribute('aria-describedby',diagram.id);
            done.hidden = false;
            done.focus({preventScroll:true});
        }
        for (let n = 0; n < 6; n++) {
            const button = document.createElement('button');
            button.type = 'button';
            button.dataset.trace = n;
            button.setAttribute('aria-label','Заштрихувати ділянку ' + (n+1));
            button.setAttribute('aria-pressed','false');
            button.onclick = () => reveal(button);
            patches.append(button);
        }
        function stroke(event) {
            const {left,top,width,height} = patches.getBoundingClientRect();
            const col = Math.floor(3*(event.clientX-left)/width);
            const row = Math.floor(2*(event.clientY-top)/height);
            if (col>=0 && col<3 && row>=0 && row<2) reveal(patches.children[row*3+col]);
        }
        patches.onpointerdown = event => {
            if (event.button !== 0) return;
            patches.setPointerCapture(event.pointerId);
            stroke(event);
        };
        patches.onpointermove = event => {
            if (patches.hasPointerCapture(event.pointerId)) stroke(event);
        };
        done.onclick = () => resolve({rubbing});
    }

    function dial(stage, audio, resolve) {
        const phone = document.createElement('section');
        phone.className = 'nl-phone';
        phone.innerHTML = `<div class="nl-copy">
                <h2>Нічна лінія</h2>
                <p role="status"></p>
                <div class="nl-actions"></div>
            </div>
            <div class="nl-dial" role="group" aria-label="Диск телефону">
                <div class="nl-wheel"></div>
                <output></output>
                <i class="nl-stop"></i>
            </div>
            <aside class="nl-guide" hidden><strong>Набирай від I до III</strong>${drawing}
                <button type="button" data-dial="back">До телефону</button>
            </aside>`;
        stage.append(phone);
        const message = phone.querySelector('[role=status]');
        const actions = phone.querySelector('.nl-actions');
        const output = phone.querySelector('output');
        const guide = phone.querySelector('.nl-guide');
        const disk = phone.querySelector('.nl-dial');
        const wheel = phone.querySelector('.nl-wheel');
        const copy = phone.querySelector('.nl-copy');
        let line = '', beat = '';
        function action(title, key, handler, type = 'dial') {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'nl-act';
            button.dataset[type] = key;
            button.textContent = title;
            button.onclick = handler;
            actions.append(button);
        }
        function pattern(mark) {
            if (mark === '.') audio.play('tap');
            beat += mark;
            output.textContent = beat.replaceAll('.', '•').replace('|',' / ');
            if (beat === '..|.') return resolve({line,beat});
            if (!'..|.'.startsWith(beat)) {
                beat = '';
                message.textContent = 'Тиша. Пригадую, як Марко стукав олівцем по кухлю. Двічі, пауза, тоді ще раз.';
                output.textContent = '—';
                return;
            }
            message.textContent = beat === '..|' ? 'Чекають на останній удар.' :
                beat === '..' ? 'Два удари. Перед останнім Марко завжди чекав.' : 'Відлуння. Він стукав двічі поспіль…';
        }
        function number(n) {
            if (line.length===3) return;
            audio.play('dial');
            if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
                const angle = 32 + (n || 10)*25;
                wheel.getAnimations().forEach(a=>a.cancel());
                wheel.animate([{transform:'rotate(0)'},{transform:'rotate('+angle+'deg)'},{transform:'rotate(0)'}],
                    {duration:320+angle*.62,easing:'ease-in-out'});
            }
            line += n;
            output.textContent = line.padEnd(3,'·');
            if (line.length<3) return;
            if (line !== '831') {
                message.textContent = line === '406' ? '«У палатах немає телефонів». Мені потрібна нічна лінія. Перевірю дроти в журналі.' :
                    'Короткі гудки. На схемі кожен дріт іде до своєї цифри. Почну з першого зліва.';
                return;
            }
            audio.play('ring');
            disk.classList.add('connected');
            disk.querySelectorAll('button').forEach(b=>b.disabled=true);
            actions.replaceChildren();
            message.textContent = 'Хтось узяв слухавку. Чути дихання. Спробую постукати так, як ми з Марком домовлялись.';
            action('Стукнути','knock',()=>pattern('.'),'tap');
            action('Пауза','pause',()=>pattern('|'),'tap');
            actions.firstElementChild.focus({preventScroll:true});
        }
        function reset() {
            line = '';
            message.textContent = 'Наберу три цифри за схемою з 903-ї. Почну з дроту I, тоді II та III.';
            output.textContent = '···';
        }
        for (let i = 1; i<=10; i++) {
            const button = document.createElement('button');
            const angle = -(i-1)*29 - 27;
            button.style.setProperty('--angle',angle+'deg');
            button.type = 'button';
            button.dataset.dial = i%10;
            button.textContent = i%10;
            button.onclick = () => number(i%10);
            disk.append(button);
        }
        action('Схема з 903-ї','guide', () => {
            guide.hidden = false;
            copy.inert = disk.inert = true;
            guide.querySelector('button').focus({preventScroll:true});
        });
        guide.querySelector('button').onclick = () => {
            guide.hidden = true;
            copy.inert = disk.inert = false;
            actions.firstElementChild.focus({preventScroll:true});
        };
        action('Скинути','clear', reset);
        reset();
    }

    root.PalataNightLine = Object.freeze({sound,trace,dial});
})(window);
