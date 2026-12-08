// Feature: readable lineup links that anyone (or any AI chatbot) can write by hand.
// The normal share link (#f=...) is compressed, so it can only be made by the
// site. This feature also accepts a plain hash, turns it into the normal
// state and swaps it for a #f= link before the builder starts, so the rest of
// the site sees an ordinary shared lineup. Format (documented in llms.txt):
//
//   #home=Ali,Sam,Joe&away=Lee,Kai,Dan          names in order: keeper first, then defence to attack
//   &formation=231  or  home_formation=231&away_formation=321   (dashes allowed: 2-3-1)
//   &home_name=Reds&away_name=Blues&home_kit=red&away_kit=navy&home_captain=Sam
//   #players=Ali:8:gk,Sam:6,Joe:9,...           the site splits them into two fair teams
//
// Extra names beyond the pitch go on the bench. Unknown keys are ignored.

(function () {
    const KITS = {
        blue: '#1f6fe0', red: '#d7263d', green: '#16a34a', yellow: '#facc15',
        orange: '#f97316', purple: '#7c3aed', sky: '#38bdf8', pink: '#ec4899',
        claret: '#7f1d3a', navy: '#1e3a8a', black: '#1f2937', white: '#f8fafc'
    };
    const DEFAULT_KIT = { h: '#1f6fe0', a: '#d7263d' };
    const SIZES = { '': 11, 'index.html': 11, '10s.html': 10, '9s.html': 9, '8s.html': 8, '7s.html': 7, '6s.html': 6, '5s.html': 5, 'futsal.html': 5 };
    const KEYS = ['home', 'away', 'players', 'formation', 'home_formation', 'away_formation',
        'home_name', 'away_name', 'home_kit', 'away_kit', 'home_captain', 'away_captain'];

    const list = value => (value || '').split(',').map(s => s.trim()).filter(Boolean);
    const clip = name => name.slice(0, 20).toUpperCase();

    /** "4-3-3", "433" or "1-4-3-3" -> "433" (the keeper is never part of the key). */
    function formationKey(value, size) {
        const digits = String(value || '').replace(/\D/g, '');
        if (!digits) return undefined;
        const sum = [...digits].reduce((s, d) => s + Number(d), 0);
        if (digits[0] === '1' && sum === size && digits.length > 1) return digits.slice(1);
        return digits;
    }

    /** "Ali:8:gk", "Ali 8 GK" or "Ali" -> { name, skill, gk } */
    function parsePlayer(text) {
        const parts = text.split(':').map(s => s.trim());
        let name = parts.shift();
        let skill = 3, gk = false, rated = false;
        const rest = parts.length ? parts : [];
        if (!parts.length) {
            // Also accept "Ali 8 GK"
            name = name.replace(/\s*\b(gk|goalie|keeper)\b\s*/i, () => { gk = true; return ' '; }).trim();
            const m = name.match(/\s+(\d+(?:\.\d+)?)$/);
            if (m) { skill = Number(m[1]); rated = true; name = name.slice(0, -m[0].length).trim(); }
        }
        rest.forEach(tok => {
            if (/^(gk|goalie|keeper)$/i.test(tok)) gk = true;
            else if (/^\d+(\.\d+)?$/.test(tok)) { skill = Number(tok); rated = true; }
        });
        return name ? { name, skill, gk, rated } : null;
    }

    /** Small seeded random so the same link always gives the same teams. */
    function seeded(text) {
        let h = 1779033703 ^ text.length;
        for (let i = 0; i < text.length; i++) {
            h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
            h = (h << 13) | (h >>> 19);
        }
        return function () {
            h = (h + 0x6D2B79F5) | 0;
            let t = Math.imul(h ^ (h >>> 15), 1 | h);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    /** Two balanced teams from a players= list, the same split every time. */
    EFL.splitFromLink = function (text) {
        const seen = new Set();
        const players = list(text).map(parsePlayer).filter(p => {
            if (!p || seen.has(p.name.toLowerCase())) return false;
            seen.add(p.name.toLowerCase());
            return true;
        });
        if (!EFL.splitSquad) return [players.filter((_, i) => i % 2 === 0), players.filter((_, i) => i % 2 === 1)];
        const random = Math.random;
        Math.random = seeded(text);
        try { return EFL.splitSquad(players); } finally { Math.random = random; }
    };

    /** Readable hash -> builder state, or null when the hash isn't one. */
    EFL.readableLinkState = function (hash, size) {
        if (!hash || hash.startsWith('#f=')) return null;
        const params = new URLSearchParams(hash.replace(/^#/, ''));
        const keys = [...params.keys()].filter(k => KEYS.includes(k));
        if (!keys.length) return null;
        // An old compressed "#formation=..." link is not ours
        if (keys.length === 1 && keys[0] === 'formation' && !/^[\d\s-]+$/.test(params.get('formation'))) return null;

        let teams = [list(params.get('home')), list(params.get('away'))];
        if (params.get('players') && !teams[0].length && !teams[1].length) {
            teams = EFL.splitFromLink(params.get('players')).map(t => t.map(p => p.name));
        }

        const state = { n: {}, b: { h: [], a: [] } };
        const both = formationKey(params.get('formation'), size);
        const h = formationKey(params.get('home_formation'), size) || both;
        const a = formationKey(params.get('away_formation'), size) || both;
        if (h) state.h = h;
        if (a) state.a = a;

        ['my-team', 'opp-team'].forEach((team, t) => {
            const names = teams[t];
            if (!names.length) return;
            for (let i = 0; i < size; i++) state.n[`${team}_${i}`] = names[i] ? clip(names[i]) : '';
            state.b[t ? 'a' : 'h'] = names.slice(size).map(clip);
        });

        const ident = {};
        ['home', 'away'].forEach((side, t) => {
            const key = t ? 'a' : 'h';
            const info = {};
            const name = (params.get(`${side}_name`) || '').trim();
            if (name) info.n = name.slice(0, 24);
            const kit = (params.get(`${side}_kit`) || '').trim().toLowerCase();
            const color = KITS[kit] || (/^#?[0-9a-f]{6}$/.test(kit) ? '#' + kit.replace('#', '') : '');
            if (color && color !== DEFAULT_KIT[key]) info.c = color;
            const captain = (params.get(`${side}_captain`) || '').trim().toLowerCase();
            const at = teams[t].slice(0, size).findIndex(n => n.toLowerCase() === captain);
            if (captain && at >= 0) info.k = at;
            if (Object.keys(info).length) ident[key] = info;
        });
        if (Object.keys(ident).length) state.t = { h: ident.h || {}, a: ident.a || {} };
        if (!state.b.h.length && !state.b.a.length) delete state.b;
        return state;
    };

    /** Swap a readable hash for the normal share link; returns the state or null. */
    function convert() {
        const size = SIZES[window.location.pathname.split('/').pop()];
        const state = size ? EFL.readableLinkState(window.location.hash, size) : null;
        if (!state || !window.LZString) return null;
        const packed = LZString.compressToEncodedURIComponent(JSON.stringify(state));
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}#f=${packed}`);
        return state;
    }

    // Runs before the builder starts, so it loads the lineup like any shared link
    try {
        if (convert()) EFL.on('ready', () => EFL.track('open_readable_link'));
    } catch (e) {
        console.error('[EFL] readable link failed', e);
    }

    // A readable hash pasted into an already-open page
    window.addEventListener('hashchange', () => {
        try {
            const state = convert();
            if (state && window.formationBuilder) {
                window.formationBuilder.applyState(state);
                EFL.emit('change', 'link');
            }
        } catch (e) {
            console.error('[EFL] readable link failed', e);
        }
    });
})();
