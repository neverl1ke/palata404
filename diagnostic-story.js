/* The paper in 912 is the envelope registered in 802. The existing clears,
   room actions and ledger are the source of truth for the case notes. */
(() => {
    'use strict';
    function stage(s) {
        if (!s.floor09?.clears.duo) return null;
        // Existing patients keep both directory access and all completed work.
        if (s.lower?.routes[8]) return 'sealed';
        return s.diagnostic === 'legacy-read' ? 'read' : s.diagnostic || 'filed';
    }
    function valid(s) {
        return s.diagnostic === undefined || (s.version === 12 && !!s.floor09?.clears?.duo &&
            ['filed','read','legacy-read','sealed'].includes(s.diagnostic) && (!s.lower?.routes[8] || s.diagnostic === 'sealed'));
    }
    // A pre-chapter clearance already unlocked the directory. Inspecting the
    // lining must not revoke that access while the patient is still in Trip.
    function directoryBlocked(s) {
        return s.diagnostic === 'filed' || s.diagnostic === 'read';
    }
    function context(s) {
        const phase = stage(s);
        const known = !!s.marko && !['arrival','warning','first','space','paper','delivery','pause',
            'carrying','puzzle1','friends','bench','seat','signal'].includes(s.marko);
        const gone = ['overnight','asking','gone'].includes(s.marko);
        const notes = [];
        const steps = s.lower?.routes[8]?.steps || {};
        const won = slug => s.lower?.ledger['floor08-'+slug]?.wins.normal;
        if (phase) notes.push(['912 · Протокол', 'Два підписи, третій рядок порожній.' +
            (phase === 'filed' ? ' Оглянути підкладку в 901.' : ' Під підкладкою — направлення 406 → 805. Ім’я закреслено.')]);
        if (phase === 'sealed') notes.push(['901 · Конверт', steps.envelope ?
            'Пост 802 засвідчив направлення. Справжню ручку A/B видає тінь.' : 'Передати в рентген. Спершу поставити підпис на посту 802.']);
        if (steps.deliver) notes.push(['805 · Дві плівки', '406 і 404 в одному пакеті. На моїй — «повторний запис». Дата стерта.']);
        if (steps.compare) notes.push(['807 · Зіставлення', 'На плівці 404 за моїм плечем другий силует. Підтвердження надійшло до B/C.']);
        if (won('negative')) notes.push(['805 · Негатоскоп', 'Коли лампа згасла, на склі лишився мій номер. Контакт 805 замкнено.']);
        if (steps.tape) notes.push(['810 · Лінія 831', 'Через три секунди після зупинки — два удари, пауза й один. Наступне спостереження — 404.']);
        if (won('sleepless')) notes.push(['809 · Нічна зміна', 'Час мого наступного огляду вписано заздалегідь. Копія біля сходів 812.']);
        if (steps.complete) notes.push(['812 · Заявка', 'Комплект без імені для 404-ї. Надіслано у відділення забезпечення на 7-му. Віза є, але підпис нерозбірливий.']);
        return {phase, known, gone, notes};
    }

    function action(s) {
        const phase = stage(s), room = s.floor09?.room;
        if (!phase || !s.floor09.active || s.floor09Battle || s.markoVisit || !['901','912'].includes(room)) return null;
        if (phase === 'filed') return 'Оглянути підкладку протоколу 912';
        if (room === '912') return phase === 'read' ? 'Направлення · до 901' : null;
        if (s.mode === 'trip') return 'Направлення · 805';
        return phase === 'sealed' ? '↓ Спуститися в хол 801' : 'Поговорити з сестрою про 406';
    }
    function element(tag, text) {
        const n = document.createElement(tag);
        if (text) n.textContent = text;
        return n;
    }
    function journal(notes) {
        const list = element('details');
        list.className = 'diagnostic-notes';
        list.append(element('summary','Справа 406 → 805 · '+notes.length));
        for (const [title, detail] of notes) list.append(element('strong', title), element('p',detail));
        return list;
    }
    function sheet() {
        const panel = element('dialog');
        panel.lang = 'uk';
        panel.className = 'diagnostic-slip';
        const close = element('button','Закрити');
        close.onclick = () => panel.close();
        panel.append(close);
        panel.addEventListener('close', () => panel.remove());
        panel.addEventListener('keydown', e => e.stopPropagation());
        document.body.append(panel);
        return panel;
    }
    function showNotes(notes) {
        const panel = sheet(), list = journal(notes);
        list.open = true;
        panel.append(list);
        panel.showModal();
    }
    function inspect(s, commit, descend) {
        if (!action(s)) return;
        const {phase,gone} = context(s);
        const landing = s.floor09.room === '901' && s.mode === 'patient';
        if (landing && phase === 'sealed') return descend();
        const panel = sheet();
        const hint = s.floor09.room !== '901' ? 'На посту в холі 901 мають знати, кому це віднести.' :
            !landing ? 'Натисни тривожну кнопку в 901. Сестра тут лише в режимі «Пацієнт».' : 'Сестра розправляє край паперу.';
        function reveal() {
            const ending = s.floor09.story?.knocksEnding;
            const label = ending === 'sound' ? 'Коли шелест стихає, під підкладкою щось стукає.' :
                ending === 'window' ? 'На просвіт біля вікна видно другий аркуш.' : 'Під підкладкою цупкий папір.';
            panel.append(element('small', label), element('h2','Направлення 406 → 805'), element('p','Прізвище   ▰▰▰▰▰▰   /   Рентген'), element('p', hint));
        }
        function save(next, label, done) {
            const button = element('button',label);
            button.dataset.diagnostic = next;
            button.onclick = () => {
                const checkpoint = next === 'read' && !s.diagnostic ? 'legacy-read' : next;
                if (!commit(checkpoint)) {
                    button.textContent = 'Запис не вдався. Повторити';
                    return;
                }
                button.remove();
                done();
            };
            panel.append(button);
        }
        if (phase === 'filed') {
            panel.append(element('small','РЕАБІЛІТАЦІЯ    /    912'),element('h2','Протокол стабілізації'),
                element('i','I     Фіксатор\nII    Метроном\nIII   __________________'));
            save('read','Підняти підкладку',reveal);
        } else if (landing) {
            const photo = element('img');
            photo.src = 'assets/floor09/patient/metronome.png';
            photo.alt = 'Метроном';
            panel.append(photo,element('small','901    /    МЕТРОНОМ'),element('h2','406 → 805'),
                element('p',gone ? '«До 406-ї його не повернули. Знімки залишилися в 805-й».'
                    : '«Це матеріали обстеження з 406-ї. На нашому посту лишається тільки копія».'),
                element('p','«Поклади направлення сюди. Зареєструй конверт у 802 і віддай Воронцову в 805».'));
            save('sealed','Взяти конверт',()=>panel.close());
        } else reveal();
        panel.showModal();
    }
    function stairs() {
        const cut = element('button','901   ↓   801');
        cut.className = 'diagnostic-stairs';
        cut.append(element('span','На півпрольоті гул ламп обривається. Унизу клацає затискач.'));
        document.getElementById('lower-floor').append(cut);
        cut.onclick = () => cut.remove();
        setTimeout(()=>cut.remove(), 3000);
    }
    const api = {stage,valid,directoryBlocked,context,action,inspect,stairs,journal,showNotes};
    globalThis.PalataDiagnosticStory = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})();
