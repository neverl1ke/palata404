/* The chart is a preview. Only the combat controller commits the validated
   destination, the first duo prelude and the new battle together. */
(() => {
    'use strict';
    const notes = {
        fixator: {
            description: 'На кушетці туго затягнуто ремені. Фіксатор тримає один кінець і чекає.',
            handnote: 'Перед натиском вона завмирає. Саме тоді треба впертися.'
        },
        metronome: {
            description: 'На столі лежить картка вправ. Метроном відбиває ритм по самому краю стола.',
            handnote: 'Доки триває відлік, влучання зриває сигнал.'
        },
        duo: {
            description: 'У залі два місця. Фіксатор не зводить очей із руки сестри.',
            handnote: 'Щойно Метроном підніме руку, сестра стисне пальці.'
        }
    };

    // F9.apply works on a validated copy. Re-run it at start, including when
    // the player has just returned from the prelude or changed the save.
    function visit(id, state, rooms) {
        if (!Object.hasOwn(rooms, id) || !state.floor09?.active || state.mode !== 'trip' ||
            state.markoVisit || state.floor09Battle) {
            return { ok: false, message: 'Зустріч доступна у Трипі на дев’ятому поверсі.' };
        }
        const floor = globalThis.PalataFloor09Progress;
        const move = floor.apply(state.floor09, state.mode, 'move:' + rooms[id]);
        if (!move.ok) return move;
        const check = floor.encounterAvailable(move.state, state.mode, id);
        return check.available ? move : { ok: false, message: check.reason };
    }

    function open(id, state, rooms, payouts, start, feedback, act) {
        const preview = visit(id, state, rooms);
        if (!preview.ok) return feedback(preview.message);
        const floor = preview.state;
        const duo = id === 'duo';
        const roster = globalThis.PalataFloor09Combat.balance.enemies;
        const enemies = (duo ? ['fixator', 'metronome'] : [id]).map(key => {
            const enemy = roster[key];
            return { name: enemy.name, hp: duo ? enemy.duoHp : enemy.soloHp, damage: enemy.damage };
        });
        const name = enemies.map(enemy => enemy.name).join(' і ');
        const first = !floor.clears[id];
        const { exp, silver } = first ? payouts[id] : { exp: 0, silver: 0 };
        const ownsBurgundy = duo && globalThis.PalataOutfitAccess?.item('gear-burgundy-shirt')?.available;
        const extra = !first ? 'Першу нагороду вже отримано.'
            : ownsBurgundy ? 'Комплект «Бордо» вже доступний у гардеробі.'
            : duo ? 'За першу перемогу відкриється комплект «Бордо».'
            : id === 'fixator' ? 'Для проходу A/B потрібні перемога й підготовка.'
            : 'Для проходу B/C потрібні перемога й підготовка.';
        const handnote = duo && floor.commissions.duo === 3
            ? 'Стрічка № 912. Впертися, тоді влучити в Метронома.'
            : notes[id].handnote;
        return globalThis.PalataEncounterSheet.open({
            id, code: '09-' + rooms[id], floor: 9, room: rooms[id], name, enemies,
            portrait: 'assets/floor09/trip/' + (duo ? 'duo' : id + '-solo') + '.png',
            description: notes[id].description, handnote, exp, silver, extra,
            progress: first ? 'Перша перемога' : 'Повторна зустріч',
            ...(duo && !floor.story.preludeSeen ? { label: 'Почати зустріч' } : {}),
            enter: act && state.floor09.room !== rooms[id] ? () => act('move:' + rooms[id]) : null,
            begin: () => start(id)
        });
    }

    globalThis.PalataNightEncounters = Object.freeze({ open, visit });
})();
