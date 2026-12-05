// Feature: point futsal players from the 5-a-side page to the futsal court.
// Before futsal.html existed, Google sent futsal searches to 5s.html, and many
// people still land there. A small banner offers the futsal court and
// formations. Hidden for good once dismissed or used, and on shared links
// (they get the "make your own" banner instead).

(function () {
    const KEY = 'eflFutsalNudge';
    if (window.location.hash.startsWith('#f=')) return;
    try { if (localStorage.getItem(KEY)) return; } catch (e) { return; }
    const anchor = document.querySelector('.field-container');
    if (!anchor) return;
    EFL.css('css/feature-futsal-nudge.css?v=1796510400');

    const bar = document.createElement('div');
    bar.className = 'futsal-nudge';
    bar.setAttribute('role', 'note');
    bar.innerHTML = `
        <p><strong>Playing futsal?</strong> Use the futsal court with futsal formations: 3-1, 2-2, 4-0 and more.</p>
        <div class="futsal-nudge-actions">
            <a class="futsal-nudge-btn" href="futsal.html">Futsal court</a>
            <button type="button" class="futsal-nudge-close" aria-label="Hide this message">×</button>
        </div>`;
    anchor.parentNode.insertBefore(bar, anchor);

    const remember = () => { try { localStorage.setItem(KEY, '1'); } catch (e) { /* private mode */ } };
    bar.querySelector('.futsal-nudge-btn').addEventListener('click', () => {
        EFL.track('futsal_nudge_click');
        remember();
    });
    bar.querySelector('.futsal-nudge-close').addEventListener('click', () => {
        EFL.track('futsal_nudge_dismiss');
        remember();
        bar.remove();
    });
})();
