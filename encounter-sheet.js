/* A chart over the current plan, with no implicit room change or raid timer. */
window.PalataEncounterSheet = (() => {
    'use strict';
    const sheet = document.getElementById('encounter-sheet');
    // Keep Tab/Escape in the native dialog, away from the plan underneath.
    sheet.addEventListener('keydown', event => event.stopPropagation());
    const element = selector => sheet.querySelector(selector);
    const text = (selector,value) => { element(selector).textContent = value; };
    const action = (selector, perform) => {
        const button = element(selector);
        button.hidden = !perform;
        button.onclick = () => {
            if (!sheet.open) return;
            sheet.close();
            perform?.();
        };
    };
    function open(view) {
        if (sheet.open) return false;
        sheet.dataset.encounter = view.id;
        sheet.dataset.floor = view.floor;
        text('.encounter-file', 'Справа № ' + view.code);
        text('.encounter-division', view.floor + '-й поверх   /   ' + view.room);
        text('#encounter-name', view.name);
        text('.encounter-description', view.description);
        text('.encounter-scrawl', view.handnote);
        text('.encounter-progress', view.progress);
        text('.encounter-extra', view.extra);
        const index = element('.encounter-index');
        index.hidden = !view.memories;
        index.replaceChildren();
        if (view.memories) {
            const {total, wins} = view.memories;
            for (let i = 1; i <= total; i++) {
                const slot = document.createElement('span');
                slot.textContent = String(i).padStart(2, '0');
                slot.className = i <= wins ? 'remembered' : i === wins + 1 ? 'pending' : '';
                index.append(slot);
            }
        }
        const photo = element('.encounter-photo img');
        photo.alt = view.name;
        photo.src = view.portrait;
        const table = element('tbody');
        table.replaceChildren();
        for (const enemy of view.enemies) {
            const row = table.insertRow();
            const name = document.createElement('th');
            name.scope = 'row';
            name.textContent = enemy.name;
            row.append(name);
            row.insertCell().textContent = enemy.hp;
            row.insertCell().textContent = enemy.damage;
        }
        text('.encounter-pay', view.exp || view.silver
            ? '+' + view.exp + ' XP   ·   +' + view.silver + ' срібла'
            : 'Без повторної виплати');
        text('.encounter-start', view.label || 'Почати бій');
        action('.encounter-start', view.begin);
        action('.encounter-enter', view.enter);
        element('.encounter-close').onclick = () => sheet.close();
        element('.encounter-fields').scrollTop = 0;
        sheet.showModal();
        return true;
    }
    function tenth(id, begin, enter) {
        const boss = getBossDefinition(id);
        const record = PalataNightCall.record(id);
        const parts = WEAPON_RAID_MATERIALS[id];
        const more = record.wins < record.total;
        const count = more ? 'Спогад ' + (record.wins + 1) + ' з ' + record.total
            : 'Спогади зібрано · ' + record.total + '/' + record.total;
        const materials = '+' + parts.equipmentParts + (parts.equipmentParts === 1 ? ' деталь' : ' деталі')
            + (parts.experimentalComponents ? ' · +' + parts.experimentalComponents + ' експ. компонент' : '');
        return open({
            id, floor:10, code:boss.dossier.code,
            room:id === 'nurse' ? 'Медпункт' : 'Кабінет лікаря',
            name:id === 'nurse' ? 'Сестра Клара' : boss.name,
            portrait:id === 'nurse' ? 'assets/floor10-approved/nurse/Dossier_Trip.png'
                : 'assets/floor10-approved/doctor/Dossier_Trip.png',
            description:record.question,
            handnote:id === 'nurse' ? '03:00. Виклик із 404-ї.' : '03:00. У нього моя картка.',
            progress:record.wins ? 'Перемог · ' + record.wins : 'Перший контакт',
            enemies:[{name:id === 'nurse' ? 'Клара' : 'Черговий лікар',hp:boss.hp,damage:boss.damage}],
            exp:boss.expReward, silver:boss.silverReward,
            extra:count+'   /   '+materials, memories:record, begin, enter
        });
    }
    return Object.freeze({open,tenth});
})();
