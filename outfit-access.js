(function () {
    'use strict';

    const underarmorItems = color => ['shirt', 'pants', 'sneakers'].map(part => `gear-${color}-${part}`);
    const catalog = [
        {
            setId: 'pajamas-blue', family: 'pajamas', label: 'Синя смугаста',
            sourceText: 'Доступна від початку гри.',
            starter: true, items: ['patient-pajama-top', 'patient-pajama-pants', 'patient-pajama-slippers']
        },
        {
            setId: 'pajamas-linen', family: 'pajamas', label: 'Друга розмальовка',
            sourceText: 'Виконайте доручення в білизняній.',
            items: []
        },
        {
            setId: 'pajamas-shop', family: 'pajamas', label: 'Третя розмальовка',
            sourceText: 'Придбайте за срібло у Степана в Трипі.',
            items: []
        },
        {
            setId: 'pajamas-find', family: 'pajamas', label: 'Четверта розмальовка',
            sourceText: 'Необов’язкова знахідка на 10-му поверсі.',
            items: []
        },
        {
            setId: 'slate', family: 'underarmor', label: 'Сланець', bonus: 'Точність +1 в. п.', stat: 'accuracy', amount: 1,
            sourceText: 'Перша видача спорядження в ординаторській на 10-му поверсі у режимі «Пацієнт».',
            source: 'first-equipment-issue', items: underarmorItems('slate')
        },
        {
            setId: 'sand', family: 'underarmor', label: 'Пісок', bonus: 'Макс. HP +2', stat: 'maxHp', amount: 2,
            sourceText: 'Дроп у Чергового лікаря або покупка за срібло у Степана в Трипі.',
            source: 'stepan', items: underarmorItems('sand')
        },
        {
            setId: 'olive', family: 'underarmor', label: 'Оливковий', bonus: 'Макс. витривалість +1', stat: 'maxEnergy', amount: 1,
            sourceText: 'Виконайте побічну справу 909 → 906.',
            note: 'Погоджені кросівки. Сорочка й штани потребують окремих шарів.',
            source: 'floor09-support', items: ['gear-olive-sneakers']
        },
        {
            setId: 'burgundy', family: 'underarmor', label: 'Бордо', bonus: 'Шкода +5 після множників', stat: 'damage', amount: 5,
            sourceText: 'Дроп у Сестри Клари в Трипі.',
            legacyUnlock: true, items: underarmorItems('burgundy')
        }
    ];
    const itemSets = new Map(catalog.flatMap(set => set.items.map(id => [id, set])));
    const earnable = catalog.filter(set => set.source);
    let readProfile = () => undefined;

    function normalize(profile) {
        const saved = Array.isArray(profile?.unlocked) ? profile.unlocked : [];
        const pieces = Array.isArray(profile?.pieces) ? profile.pieces : [];
        const validPieces = [...itemSets.keys()].filter(id => pieces.includes(id) && itemSets.get(id).stat);
        return {
            version: 1,
            unlocked: catalog.filter(set => (set.source || set.legacyUnlock) && saved.includes(set.setId)).map(set => set.setId),
            ...(validPieces.length ? { pieces: validPieces } : {})
        };
    }

    function grant(profile, setId, source) {
        if (!profile || !earnable.some(set => set.setId === setId && set.source === source)) return null;
        const current = normalize(profile);
        if (current.unlocked.includes(setId)) return null;
        current.unlocked.push(setId);
        return normalize(current);
    }

    function owns(set, profile, id) {
        return set.starter || profile === undefined || profile?.unlocked?.includes(set.setId)
            || profile?.pieces?.includes(id) === true;
    }

    function view(set, profile, id) {
        const { setId, family, label, sourceText } = set;
        let state = 'locked';
        let note = set.note || '';
        if (set.items.length === 0) {
            state = 'missing';
            note = 'Потрібні погоджена палітра й шари одягу.';
        } else if (set.starter) {
            state = 'starter';
        } else if (profile === undefined) {
            state = 'legacy';
        } else if (id ? owns(set, profile, id) : set.items.every(piece => owns(set, profile, piece))) {
            state = 'owned';
        } else if (set.future) {
            state = 'future';
        }
        const parts = set.items.map(item => ({
            id: item, owned: owns(set, profile, item),
            name: ({shirt:'Сорочка',pants:'Штани',sneakers:'Кросівки'})[item.split('-').at(-1)]
        }));
        const count = parts.filter(part => part.owned).length;
        return { setId, family, label, sourceText, note, state, parts, count, bonus: set.bonus, available: ['starter', 'legacy', 'owned'].includes(state) };
    }

    function bonuses(profile) {
        const totals = { damage: 0, accuracy: 0, maxHp: 0, maxEnergy: 0 };
        for (const set of catalog) {
            if (set.stat && view(set, profile).count === 3) totals[set.stat] += set.amount;
        }
        return totals;
    }

    function applyVitals(stats, applied = stats.collectionVitals) {
        const bonus = bonuses(stats.outfitAccess);
        for (const field of ['maxHp', 'maxEnergy']) {
            const previous = [0, field === 'maxHp' ? 2 : 1].includes(applied?.[field]) ? applied[field] : 0;
            stats[field] += Math.max(0, bonus[field] - previous);
        }
        stats.collectionVitals = { maxHp: bonus.maxHp, maxEnergy: bonus.maxEnergy };
    }

    globalThis.PalataOutfitAccess = Object.freeze({
        normalize,
        grant, bonuses, applyVitals,
        collection(id, profile) {
            const set = catalog.find(entry => entry.stat && entry.setId === id);
            return set ? view(set, profile) : null;
        },
        awardPiece(profile, id) {
            const set = itemSets.get(id);
            if (!set?.stat || owns(set, profile, id)) return profile;
            return normalize({ ...profile, pieces: [...(profile.pieces || []), id] });
        },
        setProfileReader(read) { readProfile = read; },
        item(id) {
            const set = itemSets.get(id);
            return set ? view(set, readProfile(), id) : null;
        },
        sets() { return catalog.map(set => view(set, readProfile())); }
    });
})();
