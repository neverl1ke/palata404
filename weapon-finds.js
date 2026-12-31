(function (root) {
    'use strict';

    const finds = Object.freeze([
        Object.freeze({
            id: 'procedure-reserve',
            modelId: 'gear-pm',
            room: 'procedure',
            requiredFlag: 'unlockB',
            inspectMode: 'patient',
            collectMode: 'trip',
            initialRank: 0,
            icon: 'pistol',
            description: 'Табельний пістолет з резервної скриньки процедурної.',
            scene: Object.freeze({
                object: 'Скринька на візку',
                clue: 'Резерв охорони. Під підкладкою.',
                collect: 'Дістати ПМ зі скриньки',
                caption: 'ПМ',
                taken: 'Скринька порожня',
                inspectFirst: 'На скриньці стерлася позначка. Огляньте її в «Пацієнті».',
                received: 'ПМ +0 у спорядженні. Медпункт Клари поруч.'
            })
        })
    ]);

    function normalize(raw) {
        return Object.fromEntries(finds
            .filter(find => ['inspected', 'collected'].includes(raw?.[find.id]))
            .map(find => [find.id, raw[find.id]]));
    }

    function phase(find, route, progress) {
        if (route?.room !== find.room || route.battle || route.floor09?.active ||
            route.flags?.[find.requiredFlag] !== true) return null;

        const status = progress?.[find.id];
        if (route.mode === find.inspectMode) return status ? 'clue' : 'inspect';
        if (route.mode !== find.collectMode) return null;
        if (status === 'collected') return 'empty';
        return status === 'inspected' ? 'collect' : 'unread';
    }

    function render(scene, route, progress, act) {
        for (const find of finds) {
            const stage = phase(find, route, progress);
            if (!stage) continue;

            const prop = document.createElement('section');
            prop.className = 'weapon-find';
            prop.dataset.weaponFind = find.id;
            prop.dataset.findPhase = stage;
            prop.setAttribute('aria-label', find.scene.object);

            if (['clue', 'collect', 'empty'].includes(stage)) {
                const tin = document.createElement('span');
                tin.className = 'weapon-find-tin';
                tin.setAttribute('aria-hidden', 'true');
                prop.append(tin);
            }

            if (stage === 'clue') {
                const slip = document.createElement('p');
                slip.className = 'weapon-find-slip';
                slip.textContent = find.scene.clue;
                prop.append(slip);
            }

            if (['inspect', 'unread', 'collect'].includes(stage)) {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'weapon-find-target';
                const label = stage === 'collect' ? find.scene.collect : 'Оглянути ' + find.scene.object.toLowerCase();
                button.setAttribute('aria-label', label);
                if (stage === 'collect') {
                    const item = document.createElement('img');
                    item.src = 'assets/icons/' + find.icon + '.svg';
                    item.alt = '';
                    item.draggable = false;
                    button.append(item);
                }
                const caption = document.createElement('span');
                caption.textContent = stage === 'collect' ? find.scene.caption + ' +' + find.initialRank : find.scene.object;
                button.append(caption);
                button.addEventListener('click', () => act(find, stage));
                prop.append(button);
            }
            if (stage === 'empty') {
                const caption = document.createElement('p');
                caption.className = 'weapon-find-empty';
                caption.textContent = find.scene.taken;
                prop.append(caption);
            }
            scene.append(prop);
        }
    }

    root.PalataWeaponFinds = Object.freeze({ finds, normalize, phase, render });
})(globalThis);
