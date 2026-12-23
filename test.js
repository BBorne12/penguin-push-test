// Tries the parts of the real app that depend on the phone. phone.js is the real app's own file, copied as it is.
import * as phone from './phone.js';

const $ = q => document.querySelector(q), app = $('#app'), iphone = phone.kind === 'iphone', home = phone.installed();
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const kv = { get: k => { try { return JSON.parse(localStorage.getItem('pt.' + k)); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('pt.' + k, JSON.stringify(v)); } catch { /* shown as "not remembered" */ } } };
const place = home ? 'h' : 'b'; // home screen or browser: phones treat the two differently
let done = kv.get('done') || {}, at = '', stop = null, shot = null, note = '', sub = null;

/* ---------- what there is to try ---------- */
const TESTS = {
  where: ['Find where we are', 'Location, with its permission'],
  photo: ['Take a photo', 'The camera, and removing the hidden location'],
  scan: ['Scan a sticker', 'Reading a penguin’s sticker inside the app'],
  share: ['Share a link', 'The phone’s share menu'],
  install: ['Put it on the home screen', 'Then open it from there for part 2'],
  notify: ['Get a notification', 'And open the app by tapping it'],
  offline: ['Open with no signal', 'In airplane mode'],
};
const LIST = home ? ['where', 'photo', 'scan', 'notify', 'offline'] : ['where', 'photo', 'scan', 'share', 'install'];
const key = t => (t === 'install' ? 'h' : place) + '.' + t;
const save = (t, ok, why) => { done[key(t)] = { ok, note: why, at: new Date().toISOString() }; kv.set('done', done); };

/* ---------- pieces ---------- */
const chevron = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const ask = (title, body) => '<div class="ask"><button class="back" data-back>' + chevron + 'Back</button><div class="top2"></div><div class="body"><h1>' + title + '</h1>' + body + '</div></div>';
const btn = (t, d, c = 'go') => '<button class="' + c + '" data-do="' + d + '">' + t + '</button>';
const steps = l => '<ol class="steps how">' + l.map(x => '<li><span>' + x + '</span></li>').join('') + '</ol>';
const said = () => note ? '<div class="res" role="status">' + note + '</div>' : '';
const yesno = q => '<p style="margin-top:16px"><b>' + q + '</b></p>' + btn('Yes', 'yes') + btn('No', 'no', 'second');
const badge = d => !d ? '<i>Try it</i>' : d.ok ? '<i class="ok">Works</i>' : '<i class="no">Problem</i>';

/* ---------- screens ---------- */
const V = {
  '': () => {
    const n = LIST.filter(t => done[key(t)]).length;
    return '<div class="pad"><div class="head"><h1>Penguin phone test</h1></div><div class="none"><p>' + (home
      ? '<b>Part 2: from your home screen.</b> Phones treat this like a separate app, so some things are worth trying again.'
      : '<b>Part 1: in your browser.</b> Try each one. The last one takes you to part 2.') + '</p><p style="margin-top:8px">This is only a test page. Your location, photos and scans stay on this phone, and nothing here changes the real game.</p></div>'
      + LIST.map(t => '<button class="t" data-open="' + t + '"><b>' + TESTS[t][0] + '</b><small>' + esc(done[key(t)]?.note || TESTS[t][1]) + '</small>' + badge(done[key(t)]) + '</button>').join('')
      + '<button class="go" data-open="results">' + (n === LIST.length ? 'All tried! See the results' : 'See the results') + '</button><p style="height:30px"></p></div>';
  },
  where: () => ask('Where are we?', '<p>Your phone will ask to share your location. Tap <b>Allow</b>.</p>' + btn('Find me', 'where') + said()),
  photo: () => ask('Take a photo', '<p>This should open the camera straight away, not your photo library.</p>' + btn(shot ? 'Take another' : 'Open the camera', 'photo', shot ? 'second' : 'go') + said() + (shot ? yesno('Did the camera open, and is the photo the right way up?') : '')),
  scan: () => ask('Scan a sticker', '<p>Point it at the sticker on the bottom of any penguin.</p>' + (phone.canScan() ? '<div class="cam live"><video id="cam" playsinline muted></video><span id="camsay" role="status">Point it at the sticker</span></div>' : '<p class="err">This browser can’t use the camera here.</p>') + said() + btn('It won’t read it', 'noscan', 'quiet')),
  share: () => ask('Share a link', '<p>This should open your phone’s share menu. You can close it without sending.</p>' + btn('Share', 'share') + said() + (note ? yesno('Did the share menu open?') : '')),
  install: () => ask('Put it on the home screen', '<p>This is how people would keep the real app.</p>' + (iphone
    ? steps(['Tap <b>Share</b>. It may be behind the three dots.', 'Scroll down and tap <b>Add to Home Screen</b>.', 'Tap <b>Add</b>. Then open <b>Penguin test</b> from your home screen.'])
    : (phone.canInstall() ? btn('Install the app', 'install') : steps(['Tap the <b>three dots</b> at the top of your browser.', 'Tap <b>Add to home screen</b>, then <b>Install</b>.'])) + '<p style="margin-top:14px">Then open <b>Penguin test</b> from your home screen.</p>') + said() + btn('That didn’t work', 'noinstall', 'quiet')),
  notify: () => ask('Get a notification', '<p>Your phone will ask if notifications are OK. Tap <b>Allow</b>. One should arrive right away. <b>Tap it</b> when it does.</p>' + btn(done[key('notify')] ? 'Send another' : 'Turn on notifications', 'notify') + said() + btn('Nothing arrived', 'nonotify', 'quiet')),
  offline: () => ask('Open with no signal', steps(['Turn on <b>airplane mode</b>, and check that Wi-Fi is off too.', 'Close this app completely: swipe up, then swipe it away.', 'Open <b>Penguin test</b> again. It should say it worked.', 'Turn airplane mode off again.']) + said() + btn('It wouldn’t open', 'nooffline', 'quiet')),
  results: () => ask('Your results', '<p>Copy these and paste them to Claude. They include your kind of phone and browser, and ' + (sub ? 'a code that lets Claude send this phone a real test notification. They don’t include' : 'not') + ' your location, photos or sticker codes.</p>' + btn('Copy my results', 'copy') + '<label for="out">What gets copied</label><textarea id="out" readonly>' + esc(report()) + '</textarea>' + btn('Start over', 'clear', 'quiet')),
};
function report() {
  const line = (p, t) => { const d = done[p + '.' + t]; return '  ' + TESTS[t][0] + ': ' + (!d ? 'not tried' : (d.ok ? 'works' : 'PROBLEM') + (d.note ? ' (' + d.note + ')' : '')); };
  return ['Penguin phone test, version 1', 'Phone: ' + navigator.userAgent, 'Screen: ' + innerWidth + ' x ' + innerHeight + ', opened from ' + (home ? 'the home screen' : 'the browser'),
    'In the browser', ...['where', 'photo', 'scan', 'share'].map(t => line('b', t)), 'From the home screen', ...['install', 'where', 'photo', 'scan', 'notify', 'offline'].map(t => line('h', t)),
    ...(kv.get('arrived') ? ['Real notification: ' + kv.get('arrived')] : []), ...(sub ? ['Code: ' + JSON.stringify(sub)] : [])].join('\n');
}

/* ---------- moving around, with the phone's own Back too ---------- */
function show(t, push) {
  stop?.(); stop = null;
  if (at !== t) { note = ''; shot = null; }
  at = t;
  if (push) history.pushState({ at }, '');
  // on an iPhone the icon keeps the address, so what to remember goes in the address
  if (iphone && !home) history.replaceState(history.state, '', t === 'install' ? '?carry=' + carry() : './');
  draw();
  app.scrollTop = 0;
}
function draw() {
  app.innerHTML = V[at]();
  if (at === 'scan' && $('#cam')) {
    const from = Date.now(); let misses = 0;
    stop = phone.watch($('#cam'), found => {
      if (!found) { misses++; $('#camsay').textContent = 'That isn’t one of our stickers'; return; }
      const text = 'Read penguin ' + found.num + ' in ' + ((Date.now() - from) / 1000).toFixed(1) + ' seconds, with ' + (window.jsQR ? 'our reader' : 'the phone’s own reader') + (found.key ? '' : ', no key on it') + (misses ? ', after ' + misses + ' misses' : '');
      save('scan', true, text); note = '<b>It works!</b> ' + esc(text) + '.'; stop?.(); stop = null;
      $('.cam').remove(); $('.quiet').insertAdjacentHTML('beforebegin', said() + btn('Scan another', 'rescan', 'second')); $('.quiet').remove();
    }, why => { const t = why === 'reader' ? 'The reader couldn’t load' : 'The camera is off or wasn’t allowed'; save('scan', false, t); $('#camsay').textContent = t; });
  }
}
addEventListener('popstate', e => show(e.state?.at || ''));
document.addEventListener('visibilitychange', () => { if (document.hidden && at === 'scan') { stop?.(); stop = null; } else if (!document.hidden && at === 'scan' && $('#cam')) draw(); });

/* ---------- handing over from Safari to the home screen ---------- */
const id = () => { let i = kv.get('id'); if (!i) kv.set('id', i = Math.random().toString(36).slice(2, 8)); return i; };
const carry = () => id() + Object.entries(done).filter(([k]) => k[0] === 'b').map(([k, d]) => '.' + k.slice(2) + (d.ok ? 1 : 0)).join('');
function arrived() {
  if (!home || done['h.install']) return;
  const code = phone.readLink(location.href).carry, [from, ...list] = code.split('.'), same = kv.get('id');
  for (const x of list) { const t = x.slice(0, -1); if (Object.hasOwn(TESTS, t) && !done['b.' + t]) done['b.' + t] = { ok: x.endsWith('1'), note: 'tried in the browser' }; }
  const ok = !!same || !!from;
  save('install', ok, same ? 'opened, and it remembered the browser by itself' + (from ? ', and the address came too' : '') : from ? 'opened, and the address brought the memory over' : 'opened, but it forgot what the browser knew');
  if (!same && from) kv.set('id', from);
}

/* ---------- the tests ---------- */
const has = (buf, word) => { const b = new Uint8Array(buf), w = [...word].map(c => c.charCodeAt(0)); for (let i = 0; i < Math.min(b.length, 131072); i++) if (w.every((c, j) => b[i + j] === c)) return true; return false; };
const DO = {
  async where() {
    note = 'Looking…'; draw();
    const t = Date.now();
    try {
      const l = await phone.locate(0), sure = l.accuracy + ' m', ok = l.accuracy <= 100;
      save('where', ok, 'within ' + sure + ', took ' + ((Date.now() - t) / 1000).toFixed(1) + ' s' + (ok ? '' : ', only a rough area'));
      note = '<b>' + (ok ? 'It works!' : 'Only a rough area.') + '</b> You’re at ' + l.lat.toFixed(5) + ', ' + l.lng.toFixed(5) + ', give or take ' + sure + ' (' + Math.round(l.accuracy * 3.281) + ' feet).' + (ok ? '' : ' Check that Precise Location is on for this browser, or try outside.');
    } catch (why) {
      save('where', false, why === 'denied' ? 'location was off or not allowed' : 'location was on, but the phone couldn’t find it');
      note = why === 'denied' ? '<b>Location is off.</b> These are the steps the real app gives. Please check that they’re right:' + steps(iphone
        ? ['Open <b>Settings</b>, then <b>Privacy & Security</b>, then <b>Location Services</b>. Turn it on.', 'Tap <b>Safari Websites</b>, then <b>While Using the App</b>.', 'Come back here and try again.']
        : ['Turn on <b>Location</b> for your phone.', home ? 'Hold the app’s icon, then tap <b>App info</b>, then <b>Permissions</b>.' : 'Tap the icon to the left of the web address, then <b>Permissions</b>.', 'Turn on <b>Location</b>, and try again.']) : '<b>Your phone couldn’t find the spot.</b> Try outside, or near a window.';
    }
  },
  async photo() {
    kv.set('shooting', Date.now());
    let p; try { p = await phone.takePhoto(); } catch (e) { save('photo', false, 'the photo couldn’t be read: ' + e.message); note = 'That photo couldn’t be read.'; kv.set('shooting', null); return; }
    kv.set('shooting', null);
    if (!p) { note = 'No photo was taken.'; return; }
    const i = new Image(); i.src = p.url; await i.decode();
    const clean = !has(p.buf, 'Exif'), text = i.naturalWidth + ' x ' + i.naturalHeight + ', ' + Math.round(p.buf.byteLength / 1024) + ' KB, ' + (clean ? 'hidden location removed' : 'HIDDEN DETAILS STILL THERE');
    shot = { text, clean }; note = esc(text) + '<img alt="Your photo" src="' + p.url + '">';
  },
  async share() { const r = await phone.share('Penguin phone test', new URL('./', location.href).href); note = r ? esc(r) : 'Back from the share menu.'; },
  async install() { note = await phone.install() ? 'Installing. It may take a few seconds to show up.' : 'It wasn’t installed.'; },
  async notify() {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) { save('notify', false, 'this browser can’t receive them'); note = 'This browser can’t receive notifications. An iPhone needs iOS 16.4 or later.'; return; }
    try {
      const answer = await Notification.requestPermission(); // straight from the tap, or iPhones refuse
      if (answer !== 'granted') throw Error('permission was ' + answer);
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification('Biscuit is in Paris!', { body: 'Tap this to finish the test.', icon: 'icon-192.png', data: { real: false } });
      if (!done[key('notify')]?.ok) save('notify', false, 'sent, but not tapped yet');
      note = '<b>Sent.</b> Tap it when it shows up. It may be in your list of notifications.';
      try { const k = $('meta[name=vapid]').content.replace(/-/g, '+').replace(/_/g, '/'); sub = (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(atob(k), c => c.charCodeAt(0)) })).toJSON(); } catch (e) { note += ' (This phone couldn’t sign up for real ones: ' + esc(e.message) + ')'; }
    } catch (e) { save('notify', false, e.message); note = 'That didn’t work: ' + esc(e.message) + '. You can change this in your phone’s settings.'; }
  },
  yes() { save(at, at !== 'photo' || shot.clean, at === 'photo' ? shot.text : 'the menu opened'); history.back(); },
  no() { save(at, false, at === 'photo' ? 'wrong way up, or the camera didn’t open. ' + shot.text : 'no share menu'); history.back(); },
  noscan() { save('scan', false, 'it wouldn’t read the sticker'); history.back(); },
  noinstall() { save('install', false, 'couldn’t add it'); history.back(); },
  nonotify() { save('notify', false, 'nothing arrived'); history.back(); },
  nooffline() { save('offline', false, 'wouldn’t open with no signal'); history.back(); },
  rescan() { note = ''; },
  async copy() { const ok = await phone.copy(report()), b = $('[data-do=copy]'); b.textContent = ok ? 'Copied' : 'Hold the text below to copy it'; if (!ok) $('#out').select(); return true; },
  clear() { done = {}; ['done', 'arrived', 'shooting'].forEach(k => kv.set(k, null)); history.back(); },
};
app.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  if ('back' in b.dataset) return history.back();
  if (b.dataset.open) return show(b.dataset.open, true);
  if (b.dataset.do) { const was = at, r = await DO[b.dataset.do](); if (at === was && !r) draw(); }
});

/* ---------- starting up ---------- */
function tapped(real) { save('notify', true, (real ? 'a real one' : 'one from the phone') + ' arrived, and tapping it opened the app'); if (at) history.back(); else show('', false); }
async function start() {
  document.head.append(Object.assign(document.createElement('link'), { rel: 'manifest', href: iphone ? 'iphone.webmanifest' : 'app.webmanifest' }));
  arrived();
  id();
  history.replaceState({ at: '' }, '', new URL('./', location.href));
  if (new Date(kv.get('shooting') || 0) > Date.now() - 6e5) { save('photo', false, 'the phone closed the page while the camera was open'); kv.set('shooting', null); }
  addEventListener('beforeinstallprompt', () => setTimeout(() => at === 'install' && draw()));
  navigator.serviceWorker?.addEventListener('message', e => { if (e.data.tapped) tapped(e.data.real); if (e.data.arrived) kv.set('arrived', 'arrived ' + new Date().toISOString()); });
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  const q = new URLSearchParams(first).get('tapped');
  if (q) tapped(q === 'real'); else show('', false);
  const reg = await navigator.serviceWorker?.getRegistration();
  sub = (await reg?.pushManager?.getSubscription().catch(() => null))?.toJSON() || null;
  const got = await (await caches.open('test-log')).match('arrived'); if (got) kv.set('arrived', 'arrived ' + await got.text());
  // HEAD goes past the saved copies, so this really asks the internet
  const online = await fetch('icon-192.png', { method: 'HEAD', cache: 'no-store' }).then(r => r.ok, () => false);
  if (!online) { $('#net').hidden = false; if (home) { save('offline', true, 'opened with no signal'); if (!at) draw(); } }
}
const first = location.search;
addEventListener('online', () => { $('#net').hidden = true; });
start().catch(e => { app.insertAdjacentHTML('beforeend', '<p class="none">Something went wrong: ' + esc(e.message) + '</p>'); });
if (location.hostname === 'localhost') window.test = { get done() { return done; }, get at() { return at; }, report, id };
