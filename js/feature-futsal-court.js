// Feature: futsal court colour. Futsal is played on wooden sports-hall
// floors and on painted blue or green courts, so players can pick the floor
// that looks like theirs. The choice is remembered and travels in share
// links (state key "c"), so friends see the same court.

(function () {
    if (document.body.dataset.pitch !== 'futsal' || typeof FUTSAL_SURFACES === 'undefined') return;
    const KEY = 'eflCourt';
    const valid = c => Object.prototype.hasOwnProperty.call(FUTSAL_SURFACES, c);
    let court = 'wood';
    try { const saved = localStorage.getItem(KEY); if (valid(saved)) court = saved; } catch (e) { /* keep wood */ }
    document.body.dataset.court = court;

    function redraw() {
        const field = document.getElementById('field');
        if (!field) return;
        field._pitchSize = null;
        renderPitch(field);
    }

    function setCourt(next, { save = true } = {}) {
        if (!valid(next)) return;
        court = next;
        document.body.dataset.court = next;
        if (save) { try { localStorage.setItem(KEY, next); } catch (e) { /* private mode */ } }
        document.querySelectorAll('.court-picker button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.court === next)));
        redraw();
    }

    EFL.on('state:collect', state => { state.c = court; });
    EFL.on('state:apply', state => { if (valid(state.c)) setCourt(state.c, { save: false }); });

    const anchor = document.querySelector('.field-container');
    if (!anchor) return;
    EFL.css('css/feature-futsal-court.css?v=1796510400');
    const picker = document.createElement('div');
    picker.className = 'court-picker';
    picker.setAttribute('role', 'group');
    picker.setAttribute('aria-label', 'Court colour');
    picker.innerHTML = '<span class="court-picker-label">Court</span>' + Object.entries(FUTSAL_SURFACES).map(([id, s]) =>
        `<button type="button" data-court="${id}" aria-pressed="${id === court}"><span class="court-swatch" style="--floor:${s.floor};--runoff:${s.runoff}"></span>${s.label}</button>`).join('');
    anchor.parentNode.insertBefore(picker, anchor.nextSibling);
    picker.addEventListener('click', e => {
        const btn = e.target.closest('button[data-court]');
        if (!btn || btn.dataset.court === court) return;
        setCourt(btn.dataset.court);
        EFL.track('court_colour', { court });
        EFL.emit('change', 'court');
    });
    redraw();
})();
