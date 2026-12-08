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
            setId: 'slate', family: 'underarmor', label: 'Сланець',
            sourceText: 'Перша видача спорядження в ординаторській на 10-му поверсі у режимі «Пацієнт».',
            source: 'first-equipment-issue', items: underarmorItems('slate')
        },
        {
            setId: 'sand', family: 'underarmor', label: 'Пісок',
            sourceText: 'Придбайте за срібло у Степана в Трипі.',
            source: 'stepan', items: underarmorItems('sand')
        },
        {
            setId: 'olive', family: 'underarmor', label: 'Оливкові кросівки',
            sourceText: 'Виконайте побічну справу 909 → 906.',
            note: 'Погоджені кросівки. Сорочка й штани потребують окремих шарів.',
            source: 'floor09-support', items: ['gear-olive-sneakers']
        },
        {
            setId: 'burgundy', family: 'underarmor', label: 'Бордо',
            sourceText: 'Уперше переможіть дует на 9-му поверсі.',
            source: 'floor09-duo', items: underarmorItems('burgundy')
        }
    ];
    const itemSets = new Map(catalog.flatMap(set => set.items.map(id => [id, set])));
    const earnable = catalog.filter(set => set.source);
    let readProfile = () => undefined;

    function normalize(profile) {
        const saved = Array.isArray(profile?.unlocked) ? profile.unlocked : [];
        return {
            version: 1,
            unlocked: earnable.filter(set => saved.includes(set.setId)).map(set => set.setId)
        };
    }

    function grant(profile, setId, source) {
        if (!profile || !earnable.some(set => set.setId === setId && set.source === source)) return null;
        const current = normalize(profile);
        if (current.unlocked.includes(setId)) return null;
        current.unlocked.push(setId);
        return normalize(current);
    }

    function view(set, profile) {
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
        } else if (profile.unlocked.includes(setId)) {
            state = 'owned';
        } else if (set.future) {
            state = 'future';
        }
        return { setId, family, label, sourceText, note, state, available: ['starter', 'legacy', 'owned'].includes(state) };
    }

    globalThis.PalataOutfitAccess = Object.freeze({
        normalize,
        grant,
        setProfileReader(read) { readProfile = read; },
        item(id) {
            const set = itemSets.get(id);
            return set ? view(set, readProfile()) : null;
        },
        sets() { return catalog.map(set => view(set, readProfile())); }
    });
})();
