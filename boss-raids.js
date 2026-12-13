(function (root) {
    'use strict';
    const tiers = Object.freeze([
        Object.freeze({ id: 1, name: 'Стандартна', hp: 100, damage: 100, chance: 5 }),
        Object.freeze({ id: 2, name: 'Посилена', hp: 130, damage: 115, chance: 8 }),
        Object.freeze({ id: 3, name: 'Критична', hp: 160, damage: 130, chance: 12 })
    ]);
    const definitions = Object.freeze({
        nurse: { set: 'burgundy', repeat: [10, 6] },
        doctor: { set: 'sand', repeat: [24, 16] },
        fixator: { repeat: [6, 2] }, metronome: { repeat: [8, 3] }, duo: { repeat: [13, 5] }
    });
    const tier = id => tiers[id - 1] || tiers[0];
    const scale = (base, id, field) => Math.round(base * tier(id)[field] / 100);
    const whole = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
    function progress(saved, id, legacyWins = 0) {
        const entry = Object.hasOwn(saved || {}, id) ? saved[id] : undefined;
        return { wins: Math.max(whole(legacyWins), whole(entry?.wins)),
            cleared: entry ? Math.min(3, whole(entry.cleared)) : Number(legacyWins > 0),
            dry: Math.min(115, whole(entry?.dry)) };
    }
    function clean(saved) {
        return Object.fromEntries(Object.keys(definitions).filter(id => Object.hasOwn(saved || {}, id))
            .map(id => [id, progress(saved, id)]));
    }
    function chance(id, dry) { return Math.min(100, tier(id).chance + Math.max(0, dry - 19)); }
    function record(previous, id, missing, roll) {
        const next = { ...previous, wins: previous.wins + 1, cleared: Math.max(previous.cleared, id) };
        if (!missing.length) return { next, item: null };
        const effective = chance(id, previous.dry);
        const draw = roll() * 100;
        if (draw >= effective) return { next: { ...next, dry: Math.min(115, next.dry + 1) }, item: null };
        return { next: { ...next, dry: 0 }, item: missing[Math.floor(draw * missing.length / effective)] };
    }
    // The saved raid ID is random and stable across recovery. Derive one roll only
    // when settling a victory, including if settlement retries after a storage failure.
    function rollForRaid(raidId) {
        let hash = 2166136261;
        for (const character of raidId) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619);
        hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
        hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
        return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
    }
    function damage(base, multiplier, flat = 0) { return Math.round(base * multiplier) + flat; }
    const api = Object.freeze({ tiers, definitions, tier, scale, progress, clean, chance, record, rollForRaid, damage });
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.PalataBossRaids = api;
})(globalThis);
