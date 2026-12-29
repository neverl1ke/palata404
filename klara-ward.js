/* Ward 406. Only the workbench can commit a conversation or place linen.
   The bedside camera and close-ups are local to this visit. */
(function () {
    'use strict';
    const portrait = 'assets/quest-scenes/rounds/klara-ward.webp';
    const bedside = 'assets/quest-scenes/rounds/klara-bedside.webp';
    const gathered = 'assets/quest-scenes/rounds/gathered-sheet.webp';
    const cloth = [
        'assets/quest-scenes/rounds/sheet-lift.webp',
        'assets/quest-scenes/rounds/sheet-pull.webp',
        'assets/quest-scenes/rounds/sheet-tuck.webp'
    ];
    const reduced = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
    const talk = [
        ['А ось і я. Давай допоможу з простирадлом. Я візьмуся за край біля вікна.',
         'Кларо, хто тепер буде в 406-й?'],
        ['Раз ти мені так допомагаєш, скажу по секрету. Його переводять знизу. У направленні та сама частина, що й у твоєму витягу. Він теж із третьої роти.',
         'А раптом він пам’ятає, як мене звати?', 'пошепки'],
        ['Може, й пам’ятає. Дай йому звикнути до нової палати. Хочеш, я спитаю, чи він готовий з тобою зустрітись?',
         'Спитай, будь ласка.']
    ];
    const farewell = [
        ['Дякую. Я побіжу на пост. Забери, будь ласка, брудну постіль зі стільця й віднеси в кошик у білизняній. А потім зайди до мене.',
         'Добре. Занесу й зайду.']
    ];

    function element(tag, name, text) {
        const el = document.createElement(tag);
        el.className = name;
        if (text) el.textContent = text;
        return el;
    }

    // Reuse only the standing portrait from the last cell. Klara is already
    // on the far side of the bed when the player looks up from the pillow.
    function nurse(scene, entering) {
        const layer = element('div', 'k2-nurse '+(entering ? 'k2-visitor' : 'k2-companion'));
        layer.setAttribute('role', 'img');
        layer.setAttribute('aria-label', 'Клара біля дальнього краю ліжка');
        const actor = element('div', 'k2-actor');
        const pose = element('div', 'k2-pose');
        const strip = new Image();
        strip.alt = '';
        strip.src = portrait;
        strip.style.left = '-351%';
        pose.append(strip);
        const still = element('div', 'k2-pose k2-still');
        const poses = new Image();
        poses.src = bedside;
        poses.alt = '';
        still.append(poses);
        still.hidden = true;
        actor.append(pose, still);
        layer.append(actor);
        scene.append(layer);
        function face(name) {
            const centre = {whisper:275, reach:752, smile:1250}[name];
            still.hidden = !centre;
            pose.hidden = !!centre;
            if (centre) poses.style.left = (231 - centre) / 4.62 + '%';
            if (name === 'reach') {
                // Both grips move with the actor. Reuse the same pose above
                // the two gathers so her fingers wrap around the fabric.
                const sheet = new Image();
                sheet.src = gathered;
                sheet.alt = '';
                sheet.className = 'k2-gathered';
                const hands = still.cloneNode(true);
                hands.classList.add('k2-fingers');
                actor.append(sheet, hands);
                layer.setAttribute('aria-label','Клара тримає дальній край простирадла обома руками');
            }
            layer.dataset.pose = name;
        }
        return {layer, face};
    }

    function converse(host, klara, lines, onComplete) {
        const box = element('div', 'k2-conversation');
        box.dataset.wardTalk = '';
        const name = element('h3', 'kl-name', 'Клара');
        const line = element('p', 'k2-speech');
        line.id = 'ward-line';
        line.setAttribute('aria-live', 'polite');
        const answer = element('button', 'k2-answer');
        answer.type = 'button';
        answer.setAttribute('aria-describedby', line.id);
        if (lines === farewell) answer.dataset.wardGoodbye = '';
        else {
            answer.dataset.wardReply = '';
            answer.dataset.workFocus = 'bed-step';
        }
        box.append(name, line, answer);
        host.append(box);
        let index = 0;
        function say() {
            const [words, reply, aside] = lines[index];
            klara.face(lines === farewell ? 'smile' : aside ? 'whisper' : 'listen');
            name.textContent = 'Клара';
            if (aside) name.append(element('span', 'kl-whisper', aside));
            line.textContent = words;
            answer.textContent = reply;
            answer.focus({preventScroll:true});
        }
        answer.onclick = () => {
            if (++index < lines.length) say();
            else onComplete(box);
        };
        say();
    }

    function arrive(scene, section, board, heard, failure) {
        const klara = nurse(scene, true);
        if (!board.returnRequired || board.wardTalk) {
            klara.face('reach');
            return;
        }
        section.classList.add('k2-listening');
        if (failure) {
            // A failed write must stay retryable even though the normal footer is hidden.
            queueMicrotask(() => {
                if (section.isConnected) converse(section, klara, [[failure, 'Спробувати ще раз']], heard);
            });
            return;
        }
        // The workbench rerenders on every action. Hold the exact previous
        // framing until the pillowcase has slid on, then pan right and up.
        scene.classList.add('k2-at-window');
        const reveal = () => {
            if (section.isConnected) converse(section, klara, talk, heard);
        };
        if (reduced() || !scene.querySelector('.k2-pillow-transition')) {
            queueMicrotask(reveal);
            return;
        }
        const pillow = getComputedStyle(scene).getPropertyValue('--k2-pillow');
        const pan = scene.animate([{transform:pillow}, {transform:getComputedStyle(scene).transform}], {
            delay:740, duration:1030, easing:'cubic-bezier(.4,0,.18,1)', fill:'backwards'
        });
        pan.finished.then(reveal, reveal);
    }

    // Material coordinates on the two 1672 x 941 plates. The far pair of
    // grips anchor the linen. The near pair travel with the player's wrists.
    // Only cloth spans the changing gap between the two rigid forearms.
    const grips = [
        {back:234, front:444, left:656, right:1016, reach:148, drop:126, inset:0,
         outline:new Path2D('M340 234 L289 301 Q158 471 0 550 V941 H1672 V603 Q1480 469 1350 234 Z')},
        {back:343, front:620, left:348, right:1324, reach:100, drop:218, inset:340,
         outline:new Path2D('M334 343 Q182 451 0 538 V941 H1672 V710 Q1561 493 1308 343 Z')}
    ];
    function drawSheet(ctx, image, grip, t) {
        const {back, front, left, right, reach, drop} = grip;
        const width = 1672, height = 941;
        const pull = t*t*(3-2*t);
        const extent = Math.round(reach * pull);
        const fall = Math.round(drop * pull);
        function band(y, h, screenY, screenH, dx) {
            const hem = Math.max(0, Math.round(grip.inset - 1.56*(y-back)));
            const projected = Math.min(hem-dx,Math.max(0, Math.round(grip.inset - 1.56*(screenY-back))));
            ctx.drawImage(image, hem,y,left-hem,h, projected,screenY,left-dx-projected,screenH);
            ctx.drawImage(image, left,y,right-left,h, left-dx,screenY,right-left+2*dx,screenH);
            ctx.drawImage(image, right,y,width-right,h, right+dx,screenY,width-right,screenH);
        }
        // Protect the bed rails, pillow and folded blanket from the moving linen.
        ctx.drawImage(image,0,0);
        ctx.save();
        ctx.clip(grip.outline);
        // A travelling crest dies out under tension. Elevation vanishes
        // at both grips. Project the curved surface in transverse strips.
        let sy = back;
        for (let y=back; y<front; y+=5) {
            const end = Math.min(front,y+5);
            const u = (end-back)/(front-back);
            const rise = 32*Math.sin(Math.PI*u)*Math.sin(Math.PI*t)*
                Math.exp(-18*(u-1.35*t)**2);
            const next = Math.round(end + fall*u - rise);
            band(y,end-y,sy,next-sy,Math.round(extent*u));
            sy = next;
        }
        band(front,height-front,sy,height-front,extent);
        ctx.restore();
    }

    function playInsert(insert, frames, done) {
        // The stills also provide a reduced-motion and canvas-free path.
        if (reduced()) { insert.dataset.grip = 'pull'; setTimeout(done,760); return; }
        const canvas = document.createElement('canvas');
        canvas.width = 1672;
        canvas.height = 941;
        const ctx = canvas.getContext('2d', {alpha:false});
        if (!ctx) {
            setTimeout(() => { insert.dataset.grip = 'pull'; }, 1320);
            setTimeout(() => { insert.dataset.grip = 'tuck'; }, 2930);
            setTimeout(done,3950);
            return;
        }
        canvas.setAttribute('aria-hidden','true');
        insert.firstElementChild.append(canvas);
        drawSheet(ctx, frames[0], grips[0], 0);
        let start;
        function draw(now) {
            if (!insert.isConnected) return;
            start ??= now;
            const ms = now-start;
            if (ms>=1320 && !insert.dataset.grip) insert.dataset.grip = 'pull';
            if (ms<1320) drawSheet(ctx,frames[0],grips[0],ms/1320);
            else if (ms<2930) drawSheet(ctx,frames[1],grips[1],(ms-1320)/1610);
            else {
                canvas.remove();
                insert.dataset.grip = 'tuck';
                setTimeout(done,1100);
                return;
            }
            requestAnimationFrame(draw);
        }
        requestAnimationFrame(draw);
    }

    function spread(scene, finished) {
        const insert = element('div', 'k2-together');
        const plate = element('div', 'k2-plate');
        insert.append(plate);
        const frames = cloth.map((src, i) => {
            const img = new Image();
            img.src = src;
            img.alt = i ? '' : 'Клара тримає дальні кінці простирадла. Разом ви піднімаєте його, натягуєте й розправляєте на матраці.';
            plate.append(img);
            return img;
        });
        scene.append(insert);
        const done = () => {
            if (!insert.isConnected) return;
            insert.remove();
            finished();
        };
        Promise.all(frames.map(img => img.decode())).then(() => {
            if (insert.isConnected) playInsert(insert, frames, done);
        }, done);
    }

    function finish(scene, returnRequired, ready) {
        const host = element('div', 'quest-workbench-host k2-finish');
        host.lang = 'uk';
        host.setAttribute('role', 'dialog');
        host.setAttribute('aria-label', 'Застеляємо ліжко з Кларою');
        host.tabIndex = -1;
        const klara = nurse(scene, false);
        klara.face('smile');
        // The bed view already drew the persistent bundle. Never take it as
        // a side effect of the farewell, or let its target show through it.
        scene.inert = true;
        scene.parentElement.append(host);
        host.focus({preventScroll:true});
        function leave() {
            klara.layer.remove();
            host.remove();
            scene.inert = false;
            ready();
        }
        spread(scene, () => {
            if (!returnRequired) { leave(); return; }
            converse(host, klara, farewell, box => {
                box.remove();
                host.focus({preventScroll:true});
                if (reduced()) { leave(); return; }
                // A short cut back to the chair, with no walking loop.
                scene.animate([{opacity:1},{opacity:0}], 180).finished.then(() => {
                    leave();
                    if (scene.isConnected) scene.animate([{opacity:0},{opacity:1}], 280);
                }, leave);
            });
        });
    }
    window.PalataKlaraWard = Object.freeze({arrive, finish, assets:[portrait, bedside, gathered, ...cloth]});
})();
