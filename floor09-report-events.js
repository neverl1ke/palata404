/* A small, evidence-only account of one retained duo signal cycle. */
(function (root, factory) {
    'use strict';
    const api = factory();
    root.PalataFloor09ReportEvents = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(globalThis, function () {
    'use strict';

    const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const snapshot = rows => Object.freeze(rows.map(row => Object.freeze({ ...row })));

    function summarize(events, enemies) {
        if (!Array.isArray(events)) return snapshot([]);
        const fixator = Array.isArray(enemies) && enemies.find(enemy => object(enemy) && enemy.id === 'fixator');
        const fixatorAlive = !!fixator && (Number.isFinite(fixator.hp)
            ? fixator.hp > 0 && fixator.alive !== false : fixator.alive === true);
        const fixatorDeath = events.findIndex(event => object(event)
            && event.type === 'defeated' && event.target === 'fixator');
        // A retained later death proves she was still present at that earlier signal.
        // If her death predates the retained tail, solo Metronome cues are ambiguous.
        const duoAt = index => fixatorAlive || fixatorDeath > index;
        let current = null;
        let latestResolved = null;
        let lastAt = -1;

        for (let index = 0; index < events.length; index++) {
            const event = events[index];
            if (!object(event) || typeof event.type !== 'string') {
                current = null;
                continue;
            }
            // Array order matters, including attack/interrupt/death at the same time.
            if (event.at !== undefined) {
                if (!Number.isSafeInteger(event.at) || event.at < lastAt || event.at < 0) return snapshot([]);
                lastAt = event.at;
            }
            if (event.type === 'cue') {
                if (event.actor === 'metronome') {
                    current = { rows: [{ kind: 'signal' }], duo: duoAt(index), outcome: null, press: false };
                } else if (event.actor === 'fixator' && current && current.outcome === 'supported' && !current.press) {
                    current.press = true;
                } else {
                    current = null;
                }
                continue;
            }
            if (event.type === 'support') {
                if (current && !current.outcome && event.actor === 'metronome') {
                    // Actual support is itself positive proof of a linked duo signal.
                    current.duo = true;
                    current.outcome = 'supported';
                    current.rows.push({ kind: 'supported' });
                    latestResolved = current.rows.slice();
                }
                continue;
            }
            if (event.type === 'interrupt') {
                if (current && !current.outcome && current.duo
                    && event.actor === 'player' && event.target === 'metronome') {
                    latestResolved = [...current.rows, { kind: 'interrupted' }];
                }
                current = null;
                continue;
            }
            if (event.type === 'enemy-attack') {
                if (current && current.outcome === 'supported' && current.press
                    && event.actor === 'fixator' && event.target === 'player' && event.boosted === true
                    && Number.isSafeInteger(event.damage) && event.damage >= 0) {
                    latestResolved = [...current.rows, { kind: 'boosted-hit', damage: event.damage }];
                }
                current = null;
                continue;
            }
            // A fallen partner cancels unused support. Neither a later solo hit nor
            // another signal may be attached to that earlier support resolution.
            if (event.type === 'defeated' || event.type === 'result') current = null;
        }
        if (latestResolved) return snapshot(latestResolved);
        return snapshot(current && current.duo && !current.outcome ? current.rows : []);
    }

    return Object.freeze({ summarize });
});
