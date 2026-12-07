// Builds the static formation guide pages in formations/ from the formation
// data in js/formations.js and the text in scripts/formation-guides-content.mjs.
// Run:  node scripts/make-formation-guides.mjs   (needs `npm install` for lz-string)
import fs from 'fs';
import vm from 'vm';
import { createRequire } from 'module';
import { FORMATS } from './formation-guides-content.mjs';

const require = createRequire(import.meta.url);
const LZString = require('lz-string');
const SITE = 'https://easyfootballlineup.com';

// Load the formation constants exactly as the site uses them
const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('js/formations.js', 'utf8') + '\n;this.F = { FORMATIONS_11V11, FORMATIONS_10V10, FORMATIONS_9V9, FORMATIONS_8V8, FORMATIONS_7V7, FORMATIONS_6V6, FORMATIONS_5V5, FORMATIONS_FUTSAL };', ctx);

const label = key => key.split('').join('-');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Small static pitch diagram of one formation (attacking upwards). */
function diagram(layers, surface = '#2f8a3b') {
  const W = 120, H = 170, pad = 6;
  const outfield = layers.length - 1;
  const y = i => i === 0 ? H - 16 : (outfield === 1 ? H * 0.42 : H - 42 - (i - 1) * ((H - 42 - 26) / (outfield - 1)));
  const dots = layers.flatMap((layer, i) => layer.map(x => {
    const cx = pad + (x / 100) * (W - pad * 2);
    return `<circle cx="${cx.toFixed(1)}" cy="${y(i).toFixed(1)}" r="6.5" fill="${i === 0 ? '#facc15' : '#1f6fe0'}" stroke="#fff" stroke-width="1.6"/>`;
  })).join('');
  return `<svg class="guide-pitch" viewBox="0 0 ${W} ${H}" role="img" aria-label="Diagram of the ${label(layers.map(l => l.length).slice(1).join(''))} formation">
    <rect width="${W}" height="${H}" rx="6" fill="${surface}"/>
    <g fill="none" stroke="rgba(255,255,255,.75)" stroke-width="1.2">
      <rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="2"/>
      <line x1="4" y1="${H / 2}" x2="${W - 4}" y2="${H / 2}"/>
      <circle cx="${W / 2}" cy="${H / 2}" r="14"/>
      <rect x="${W / 2 - 26}" y="4" width="52" height="22"/>
      <rect x="${W / 2 - 26}" y="${H - 26}" width="52" height="22"/>
    </g>${dots}</svg>`;
}

function head({ title, description, path, image = 'og-11v11.jpg', crumbs = [] }) {
  const breadcrumb = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [['Lineup builder', `${SITE}/`], ['Formation guides', `${SITE}/formations/`], ...crumbs]
      .map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item }))
  });
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}">
    <link rel="canonical" href="${SITE}/${path}">
    <meta name="robots" content="index, follow">
    <meta property="og:title" content="${esc(title)}">
    <meta property="og:description" content="${esc(description)}">
    <meta property="og:url" content="${SITE}/${path}">
    <meta property="og:type" content="article">
    <meta property="og:site_name" content="Easy Football Lineup">
    <meta property="og:image" content="${SITE}/images/og/${image}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:image" content="${SITE}/images/og/${image}">
    <script type="application/ld+json">${breadcrumb}</script>
    <link rel="icon" href="data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>⚽</text></svg>">
    <link rel="stylesheet" href="../css/app-styles.css?v=1795669738">
    <link rel="stylesheet" href="../css/guides.css?v=1796631576">
    <script>
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        // Count real visitors only: skip local copies, previews and automated browsers (tests)
        if (/(^|\\.)easyfootballlineup\\.com$/.test(location.hostname) && !navigator.webdriver) {
            var ga = document.createElement('script');
            ga.async = true;
            ga.src = 'https://www.googletagmanager.com/gtag/js?id=G-BGH9W2K44G';
            document.head.appendChild(ga);
            gtag('js', new Date());
            gtag('config', 'G-BGH9W2K44G');
        }
    </script>
</head>`;
}

function nav(current) {
  return `<nav class="guide-nav" aria-label="Formation guides">
        <a href="index.html"${current === 'index' ? ' aria-current="page"' : ''}>All guides</a>
        ${FORMATS.map(f => `<a href="${f.slug}.html"${current === f.slug ? ' aria-current="page"' : ''}>${f.slug}</a>`).join('\n        ')}
    </nav>`;
}

/** Formations offered on the format's page, in picker order (keys like '231' would sort numerically). */
function pickerKeys(fmt) {
  const select = fs.readFileSync(fmt.page, 'utf8').match(/<select id="myTeamFormation"[\s\S]*?<\/select>/)[0];
  return [...select.matchAll(/<option value="([^"]+)"/g)].map(m => m[1]);
}

fs.mkdirSync('formations', { recursive: true });

for (const fmt of FORMATS) {
  const data = ctx.F[fmt.key];
  const keys = pickerKeys(fmt);
  for (const k of keys) if (!fmt.formations[k] || !data[k]) throw new Error(`Missing ${fmt.game} ${k}`);
  const path = `formations/${fmt.slug}.html`;
  const description = `${fmt.title.replace('Formations', 'formations')} explained: ${keys.slice(0, 4).map(label).join(', ')} and more, with diagrams, strengths, weaknesses and a free lineup builder.`;
  const sections = keys.map(k => {
    const [summary, pros, cons, best] = fmt.formations[k];
    const hash = LZString.compressToEncodedURIComponent(JSON.stringify({ h: k, a: k }));
    return `
        <section class="guide-card" id="f-${k}">
            ${diagram(data[k], fmt.court)}
            <div class="guide-text">
                <h2>${label(k)}</h2>
                <p>${esc(summary)}</p>
                <dl>
                    <dt>Strengths</dt><dd>${esc(pros)}</dd>
                    <dt>Watch out for</dt><dd>${esc(cons)}</dd>
                    <dt>Best for</dt><dd>${esc(best)}</dd>
                </dl>
                <a class="guide-cta" href="../${fmt.page}#f=${hash}">Use ${label(k)} in the lineup builder →</a>
            </div>
        </section>`;
  }).join('');
  const extra = (fmt.extra || []).map(([h, text]) => `
        <section class="guide-card guide-card--text">
            <div class="guide-text">
                <h2>${esc(h)}</h2>
                <p>${esc(text)}</p>
            </div>
        </section>`).join('');
  const html = `${head({ title: fmt.seoTitle || `${fmt.title}: ${keys.length} Shapes Explained | Easy Football Lineup`, description, path, image: `og-${fmt.game}.jpg`, crumbs: [[fmt.title, `${SITE}/${path}`]] })}
<body>
    <div class="guide">
        ${nav(fmt.slug)}
        <header class="guide-head">
            <h1>${fmt.title} Explained</h1>
            <p>${esc(fmt.intro)}</p>
            <a class="guide-cta guide-cta--main" href="../${fmt.page}">Open the free ${fmt.slug} lineup builder</a>${fmt.related ? `
            <p class="guide-related"><a href="${fmt.related[0]}">${esc(fmt.related[1])}</a></p>` : ''}
        </header>
        ${sections}${extra}
        <p class="guide-foot">Pick a formation, add your players, split teams fairly and share the lineup to WhatsApp with <a href="../${fmt.page}">Easy Football Lineup</a>. Free, no sign-up.</p>
    </div>
</body>
</html>
`;
  fs.writeFileSync(path, html);
  console.log('wrote', path);
}

// Hub page
const hub = `${head({ title: 'Football Formations Guide: 5-a-side to 11-a-side | Easy Football Lineup', description: 'Every football formation for 5, 6, 7, 8, 9, 10 and 11-a-side, with diagrams, strengths and weaknesses, and a free lineup builder to try them.', path: 'formations/' })}
<body>
    <div class="guide">
        ${nav('index')}
        <header class="guide-head">
            <h1>Football Formations Guide</h1>
            <p>Every formation in the lineup builder, for every team size, with a diagram and what it is good at.</p>
        </header>
        <div class="guide-hub">
        ${FORMATS.map(f => `<a class="guide-hub-card" href="${f.slug}.html"><strong>${f.title}</strong><span>${pickerKeys(f).map(label).join(' · ')}</span></a>`).join('\n        ')}
        <a class="guide-hub-card" href="futsal-positions.html"><strong>Futsal Positions</strong><span>Goleiro · Fixo · Ala · Pivô</span></a>
        </div>
    </div>
</body>
</html>
`;
fs.writeFileSync('formations/index.html', hub);
console.log('wrote formations/index.html');

// Futsal positions guide (people search for the Portuguese names: fixo, ala, pivô)
{
  const W = 200, H = 300;
  const spot = (x, y, label, colour = '#1f6fe0') => `
      <circle cx="${x}" cy="${y}" r="11" fill="${colour}" stroke="#fff" stroke-width="2"/>
      <text x="${x}" y="${y + 27}" text-anchor="middle" font-size="13" font-weight="700" fill="#fff" stroke="rgba(0,0,0,.55)" stroke-width="3" paint-order="stroke">${label}</text>`;
  const court = `<svg class="guide-court" viewBox="0 0 ${W} ${H}" role="img" aria-label="Futsal positions on the court: goleiro, fixo, two alas and pivô">
    <rect width="${W}" height="${H}" rx="8" fill="#1f5f9e"/>
    <rect x="10" y="10" width="${W - 20}" height="${H - 20}" fill="#c98f55"/>
    <g fill="none" stroke="rgba(255,255,255,.9)" stroke-width="1.6">
      <rect x="10" y="10" width="${W - 20}" height="${H - 20}"/>
      <line x1="10" y1="${H / 2}" x2="${W - 10}" y2="${H / 2}"/>
      <circle cx="${W / 2}" cy="${H / 2}" r="18"/>
      <path d="M40 ${H - 10} A 52 46 0 0 1 160 ${H - 10}"/>
      <path d="M40 10 A 52 46 0 0 0 160 10"/>
    </g>${spot(100, H - 54, 'Goleiro', '#facc15')}${spot(100, H - 112, 'Fixo')}${spot(38, 168, 'Ala')}${spot(162, 168, 'Ala')}${spot(100, 92, 'Pivô')}
  </svg>`;
  const ROLES = [
    ['Goleiro (goalkeeper)', 'The futsal goalkeeper does far more than save shots. With a small court and no offside, the goleiro starts most attacks with a quick throw, organises the defence and, in the power play, can come out to play as a fifth outfield player. Good feet matter as much as good hands.'],
    ['Fixo (defender)', 'The fixo is the last outfield player and the organiser at the back. They read the game, cover the alas, win the ball and start the build-up with a simple pass. In a 3-1 or a diamond the fixo is the deepest player; in a 4-0 they rotate out of the role and someone else covers.'],
    ['Ala (winger)', 'The two alas play on the flanks. They are the engine of the team: they press, track back to defend the wings and drive forward to create overloads and shots. Most futsal rotations run through the alas, so they need stamina, quick feet and the confidence to beat a player one against one.'],
    ['Pivô (pivot, target player)', 'The pivô plays furthest forward, usually with their back to goal. They hold the ball up under pressure, lay it off to runners, turn to shoot and press the opposition fixo. A strong pivô lets the rest of the team push up together.'],
    ['Universal player', 'Modern futsal values players who can play every outfield role. In a 4-0 rotation, all four outfield players take turns as fixo, ala and pivô, which makes the team hard to mark and hard to predict.'],
  ];
  const FAQ = [
    ['How many players are on a futsal team?', 'Five on the court for each team: one goalkeeper and four outfield players. A squad can have up to nine substitutes, and substitutions are rolling and unlimited.'],
    ['What is a fixo in futsal?', 'The fixo is the deepest outfield player, the futsal equivalent of a centre-back. They defend, cover and start attacks.'],
    ['What does pivô mean in futsal?', 'Pivô (pivot) is the most advanced player, a target player who holds the ball up with their back to goal and links the attack.'],
    ['Which futsal formation uses these positions?', 'The 3-1 and the 1-2-1 diamond both use one fixo, two alas and one pivô, which is why they are the most common futsal formations.'],
  ];
  const html = `${head({ title: 'Futsal Positions Explained: Goleiro, Fixo, Ala and Pivô | Easy Football Lineup', description: 'Futsal positions explained: what the goleiro, fixo, alas and pivô do, how they rotate, and which futsal formations use them. With a court diagram and a free futsal lineup maker.', path: 'formations/futsal-positions.html', image: 'og-futsal.jpg', crumbs: [['Futsal Formations', `${SITE}/formations/futsal.html`], ['Futsal Positions', `${SITE}/formations/futsal-positions.html`]] })}
<body>
    <div class="guide">
        ${nav('futsal-positions')}
        <header class="guide-head">
            <h1>Futsal Positions Explained</h1>
            <p>A futsal team has a goalkeeper and four outfield players. Their positions have Portuguese names that come from Brazil, where modern futsal grew up: the goleiro, the fixo, two alas and the pivô. Here is what each one does.</p>
            <a class="guide-cta guide-cta--main" href="../futsal.html">Open the free futsal lineup maker</a>
        </header>
        <section class="guide-card guide-card--court">
            ${court}
            <div class="guide-text">
                <h2>Where each futsal position plays</h2>
                <p>This is the classic 3-1 and diamond setup: the goleiro in goal, the fixo in front of them, an ala on each wing and the pivô up front. In open play these roles rotate constantly, but this is where players line up and where they defend from.</p>
                <a class="guide-cta" href="futsal.html">See all five futsal formations →</a>
            </div>
        </section>
        ${ROLES.map(([h, t]) => `
        <section class="guide-card guide-card--text">
            <div class="guide-text">
                <h2>${esc(h)}</h2>
                <p>${esc(t)}</p>
            </div>
        </section>`).join('')}
        <section class="guide-card guide-card--text">
            <div class="guide-text">
                <h2>Futsal positions FAQ</h2>
                <dl>${FAQ.map(([q, a]) => `
                    <dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}
                </dl>
            </div>
        </section>
        <p class="guide-foot">Put your players in their futsal positions on a real court, then share the lineup to WhatsApp with the <a href="../futsal.html">free futsal lineup maker</a>. No sign-up.</p>
    </div>
</body>
</html>
`;
  fs.writeFileSync('formations/futsal-positions.html', html);
  console.log('wrote formations/futsal-positions.html');
}
