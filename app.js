// Two questions this page answers:
//  1. Which ways of remembering a penguin survive from Safari into the home-screen app?
//  2. Does a real notification arrive, and open the right penguin when tapped?
{
const $ = id => document.getElementById(id);
const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; };
const PENGUINS = { waddles: 'Waddles', pickles: 'Pickles' };
const params = new URLSearchParams(location.search);
const penguin = Object.hasOwn(PENGUINS, params.get('p')) ? params.get('p') : null;
const name = PENGUINS[penguin] || 'the penguin';
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const registered = navigator.serviceWorker?.register('sw.js');
registered?.catch(() => { /* shown by step() */ });
let memory = {};

// ---- the four places a page can keep a note
const stores = {
  'Web address': { get: () => new URLSearchParams(location.hash.slice(1)).get('h'),
    set: v => { const u = new URL(location); u.searchParams.delete('tag'); u.hash = 'h=' + v; history.replaceState(null, '', u); } },
  'Local storage': { get: () => localStorage.getItem('h'), set: v => localStorage.setItem('h', v) },
  'Cookie': { get: () => document.cookie.match(/(?:^|; )h=([^;]+)/)?.[1] ?? null,
    set: v => { document.cookie = `h=${v}; max-age=31536000; path=${new URL('.', location).pathname}; SameSite=Lax; Secure`; } },
  'Saved files': { get: async () => (await (await caches.open('handoff')).match('h'))?.text() ?? null,
    set: async v => (await caches.open('handoff')).put('h', new Response(v)) }
};
async function readAll() {
  const out = {};
  for (const [k, s] of Object.entries(stores)) { try { out[k] = await s.get(); } catch (e) { out[k] = 'error: ' + e.name; } }
  return out;
}

async function show() {
  memory = await readAll();
  if (!installed) {
    // Browser visit: leave the same note everywhere, as the real app would after a scan.
    const note = memory['Local storage'] || memory['Web address'] || (penguin || 'none') + '-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(36);
    for (const s of Object.values(stores)) { try { await s.set(note); } catch { /* reported as missing below */ } }
    memory = await readAll();
  }
  $('where').textContent = installed ? 'Opened from the home screen. A tick means the note left in the browser came across.' : 'Opened in the browser. It has left a note in each place.';
  $('memory').replaceChildren(...Object.entries(memory).map(([k, v]) => {
    const ok = v && !v.startsWith('error'), li = el('li', k + ': ');
    li.append(el('span', ok ? '✓ ' + v : '✗ nothing' + (v ? ' (' + v + ')' : ''), ok ? 'yes' : 'no'));
    return li;
  }));
  await step();
  await log();
}

async function step() {
  const box = $('step');
  if (!penguin && !installed) {
    box.replaceChildren(el('h2', 'Pick a pretend sticker'), el('p', 'This stands in for scanning one.'));
    for (const p of Object.keys(PENGUINS)) { const b = el('button', 'Scan ' + PENGUINS[p]); b.onclick = () => { localStorage.removeItem('h'); location.href = `?p=${p}&tag=pretend`; }; box.append(b); }
    return;
  }
  if (apple && !installed) {
    const ol = document.createElement('ol');
    ['Tap the Share button.', 'Choose Add to Home Screen, then Add.', 'Open “Penguin test” from your home screen.'].forEach(t => ol.append(el('li', t)));
    box.replaceChildren(el('h2', `You found ${name}!`), el('p', 'To follow on an iPhone or iPad:'), ol);
    return;
  }
  if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
    box.replaceChildren(el('h2', 'No notifications here'), el('p', 'This browser can’t receive them. On an iPhone it needs iOS 16.4 or later.'), copyButton(null));
    return;
  }
  let reg;
  try {
    await registered;
    reg = await navigator.serviceWorker.ready;
  } catch (e) {
    box.replaceChildren(el('h2', 'Setup didn’t finish'), el('p', 'This browser wouldn’t start the part that receives notifications: ' + e.message, 'no'), copyButton(null, e.message));
    return;
  }
  const sub = await reg.pushManager.getSubscription();
  if (sub && Notification.permission === 'granted') return following(sub);
  const b = el('button', 'Follow ' + name);
  b.onclick = () => follow(reg, b);
  box.replaceChildren(el('h2', `Follow ${name}`), el('p', 'Your phone will ask if notifications are OK. Tap Allow.'), b);
  if (!penguin) box.prepend(el('p', 'This app opened without knowing which penguin you scanned.', 'no'));
}

async function follow(reg, b) {
  b.disabled = true;
  try {
    // Ask straight from the tap: iPhones refuse if anything slow happens first.
    const answer = await Notification.requestPermission();
    if (answer !== 'granted') throw new Error('Notifications are ' + answer + '. You can change this in the phone’s settings.');
    const key = document.querySelector('meta[name=vapid]').content.replace(/-/g, '+').replace(/_/g, '/');
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(key), c => c.charCodeAt(0)) });
    await reg.showNotification(`You’re following ${name}`, { body: 'This one came from the phone itself. The real test is next.', icon: 'icon-192.png', data: { url: location.href } });
    following(sub);
  } catch (e) {
    b.disabled = false;
    $('step').append(el('p', 'That didn’t work: ' + e.message, 'no'), copyButton(null, e.message));
  }
}

function following(sub) {
  $('step').replaceChildren(el('h2', `Following ${name}`), el('p', 'Now copy the test code and send it to Claude, who will send a real notification back.'), copyButton(sub));
}

function copyButton(sub, error) {
  const wrap = document.createElement('div');
  const b = el('button', 'Copy test code', sub ? '' : 'second');
  b.onclick = async () => {
    const code = JSON.stringify({ penguin, installed, apple, memory, error, agent: navigator.userAgent, subscription: sub?.toJSON() });
    try { await navigator.clipboard.writeText(code); b.textContent = 'Copied'; }
    catch { const t = document.createElement('textarea'); t.value = code; t.readOnly = true; t.setAttribute('aria-label', 'Test code'); wrap.append(t); t.select(); }
  };
  wrap.append(b);
  return wrap;
}

async function log() {
  const saved = await (await caches.open('push-log')).match('log');
  if (!saved) return;
  $('log').replaceChildren(...(await saved.json()).map(n => el('li', `${n.title}, ${new Date(n.at).toLocaleString()}`)));
}

navigator.serviceWorker?.addEventListener('message', e => {
  if (e.data.arrived) log();
  if (e.data.open && e.data.open !== location.href) location.href = e.data.open;
});
show().catch(e => $('step').replaceChildren(el('p', 'Something went wrong: ' + e.message, 'no')));
}
