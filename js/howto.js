// "How to play": short, kid-friendly pages with a strategy page at the end (DEC-013).
// Combo and raccoon pages are built from config, so they never go out of date.
import { SEEDS, COMBOS, THIEVES, ABILITIES } from './config.js';

const crys = (seed) => `<i class="hcrys" style="--c:${SEEDS[seed].color};--c2:${SEEDS[seed].glow}"></i>`;

const PAGES = [
  {
    icon: '💎', title: 'Save the shards!',
    body: `<p>Petra is <b>Crystal Girl</b>. She can grow magic crystals.</p>
      <p>The <b>Bandit Raccoons</b> want to steal the shards from her vault 🦝💨</p>
      <p>Stop them all, from morning until midnight, and you win!</p>
      <p>New here? Start on <b>🌱 Easy</b>. When it feels too easy, pick a harder level on the title screen.</p>`,
  },
  {
    icon: '🌱', title: '1. Grow a crystal',
    body: `<p>Tap a <b>garden plot</b> (the brown squares) and pick a seed.</p>
      <p>It grows by itself. <b>Tap it</b> to sing to it and it grows faster ♪</p>
      <p>When it <b>sparkles</b>, tap it to pick it.</p>`,
  },
  {
    icon: '🛡️', title: '2. Guard the road',
    body: `<p>Your crystal goes in your <b>bag</b> at the bottom.</p>
      <p>Tap it, then tap a <b>round stone pad</b> next to the road.</p>
      <p>Now it zaps any raccoon that comes close!</p>`,
  },
  {
    icon: '⭐', title: '3. Make it stronger',
    body: `<p>Knocking out raccoons gives you <b>✦ glimmer</b>.</p>
      <p>Tap a crystal on the road and tap <b>Grow</b> to make it bigger. Bigger = stronger and reaches further.</p>
      <p>Four kinds of crystal:</p>
      <ul class="hlist">${Object.keys(SEEDS).map(k => `<li>${crys(k)}<span><b>${SEEDS[k].short}</b>: ${SEEDS[k].desc}</span></li>`).join('')}</ul>`,
  },
  {
    icon: '🤝', title: '4. Crystal combos',
    body: `<p>Put two crystals <b>close together</b> and they team up! A glowing line joins them.</p>
      <p>When you're holding a crystal, pads that glow <b style="color:#ffd36b">gold</b> make a combo.</p>
      <ul class="hlist">${Object.values(COMBOS).map(c => `<li>${crys(c.a)}${crys(c.b)}<span><b style="color:${c.color}">${c.name}</b>: ${c.desc}</span></li>`).join('')}</ul>`,
  },
  {
    icon: '🦸‍♀️', title: '5. Crystal Girl helps',
    body: `<p><b>Tap Crystal Girl</b> to use her powers. A gold star over her head means one is ready.</p>
      <ul class="hlist">${Object.values(ABILITIES).map(a => `<li><i class="hpow">${a.icon}</i><span><b>${a.name}</b>: ${a.desc}</span></li>`).join('')}</ul>
      <p>When you knock out a raccoon carrying shards, she <b>flies over and brings them home</b>. Be quick: other raccoons can grab them first!</p>`,
  },
  {
    icon: '🦝', title: 'Meet the gang',
    body: `<ul class="hlist">${['sneak', 'dasher', 'bruiser', 'stack', 'boss'].map(k => `<li><i class="hpow" style="background:${THIEVES[k].color}">🦝</i><span><b>${THIEVES[k].name}</b>: ${THIEVES[k].blurb}</span></li>`).join('')}</ul>
      <p>If a raccoon gets away with shards, the whole gang gets <b>tougher</b> (you'll see "Gang +%" at the top).</p>`,
  },
  {
    icon: '🏆', title: 'Tips to win',
    body: `<ul class="tips">
      <li><b>Plant all four plots</b> at the start. More crystals, more defence.</li>
      <li>Put crystals where the road <b>bends</b>: they get to zap raccoons twice.</li>
      <li><b>Rose</b> slows raccoons down. Put it just before your strongest crystals.</li>
      <li><b>Geodes</b> are best where raccoons bunch up in groups.</li>
      <li>Read <b>Next heist</b> before each wave. Lots of fast Dashers? Slow them down!</li>
      <li>Keep a couple of crystals <b>near the vault</b>: it's your last chance to stop a thief.</li>
      <li>Save the <b>Freeze Bomb</b> for raccoons running off with shards.</li>
      <li>Before wave 1, <b>move pads</b> to corners and near the vault.</li>
      <li>Ready early? Tap <b>Send wave</b> for bonus ✦.</li>
    </ul>`,
  },
];

export function setupHowTo(show) {
  const card = document.getElementById('howCard');
  let page = 0;
  const render = () => {
    const p = PAGES[page];
    card.innerHTML = `<div class="hicon">${p.icon}</div><h2>${p.title}</h2><div class="hbody">${p.body}</div>
      <div class="hdots">${PAGES.map((_, i) => `<i class="${i === page ? 'on' : ''}"></i>`).join('')}</div>
      <div class="hnav"><button class="link-btn" id="howPrev" ${page ? '' : 'style="visibility:hidden"'}>◀ Back</button>
      <button class="big-btn" id="howNext">${page === PAGES.length - 1 ? 'Got it!' : 'Next ▶'}</button></div>`;
    document.getElementById('howPrev').onclick = () => { page = Math.max(0, page - 1); render(); };
    document.getElementById('howNext').onclick = () => { if (page === PAGES.length - 1) show(false); else { page++; render(); } };
  };
  return () => { page = 0; render(); show(true); };
}
