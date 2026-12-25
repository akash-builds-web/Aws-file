const $ = s => document.querySelector(s);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('s_' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('s_' + k, JSON.stringify(v)); } catch { toast('Save nahi hua'); } }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let toastT;
function toast(m) { if (!$('#calc').classList.contains('hide')) return; const t = $('#toast'); t.textContent = m; t.classList.remove('hide'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hide'), 4000); }
const show = (el, on = true) => $(el).classList.toggle('hide', !on);

/* ---------- PIN + calculator ---------- */
async function hash(p) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('saheli:' + p));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function openApp() { show('#calc', false); show('#app'); document.title = 'Saheli AI'; if (sos.active) show('#alertBox'); }
function lockApp() { show('#toast', false); show('#app', false); show('#calc'); expr = ''; $('#disp').textContent = '0'; document.title = 'Calculator'; }

$('#savePins').onclick = async () => {
  const a = $('#pin1').value, b = $('#pin2').value;
  if (!/^\d{4,8}$/.test(a) || !/^\d{4,8}$/.test(b) || a === b) return toast('Dono PIN 4-8 ank ke aur alag hone chahiye');
  store.set('pin', await hash(a)); store.set('duress', await hash(b));
  show('#setup', false); openApp(); toast('Ab "Aur" tab me contacts jodein');
};

let expr = '', fresh = false;
function calculate(s) {
  const neg = s.startsWith('-'); if (neg) s = s.slice(1);
  const t = s.match(/\d+\.?\d*|[+\-×÷]/g) || [];
  const nums = [(neg ? -1 : 1) * (Number(t[0]) || 0)], ops = [];
  for (let i = 1; i < t.length - 1; i += 2) {
    const n = Number(t[i + 1]);
    if (t[i] === '×') nums[nums.length - 1] *= n;
    else if (t[i] === '÷') nums[nums.length - 1] /= n;
    else { ops.push(t[i]); nums.push(n); }
  }
  return ops.reduce((r, o, i) => o === '+' ? r + nums[i + 1] : r - nums[i + 1], nums[0]);
}
['C','⌫','.','÷','7','8','9','×','4','5','6','-','1','2','3','+','00','0','='].forEach(k => {
  const b = document.createElement('button'); b.textContent = k;
  if (k === '=') b.style.gridColumn = 'span 2';
  b.onclick = async () => {
    if (fresh && /^[0-9.]+$/.test(k)) expr = '';
    fresh = false;
    if (k === 'C') expr = '';
    else if (k === '⌫') expr = expr.slice(0, -1);
    else if (k === '=') {
      if (!store.get('pin') && expr === '1234') { expr = ''; show('#calc', false); show('#setup'); return; }
      if (/^\d{4,8}$/.test(expr)) {
        const h = await hash(expr);
        if (h === store.get('pin')) return openApp();
        if (h === store.get('duress')) { if (sos.active) { sos.duress = true; push(true); pehra('sos', 'duress', 0); } else startSOS(true); expr = ''; $('#disp').textContent = '0'; return; }
      }
      const v = expr ? calculate(expr) : 0;
      expr = Number.isFinite(v) ? String(+v.toFixed(6)) : ''; fresh = true;
      $('#disp').textContent = Number.isFinite(v) ? expr || '0' : 'Error'; return;
    } else expr += k;
    $('#disp').textContent = expr || '0';
  };
  $('#keys').append(b);
});
$('#lock').onclick = lockApp;

document.querySelectorAll('nav button').forEach(b => b.onclick = () => {
  document.querySelectorAll('nav button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('section').forEach(s => s.classList.toggle('hide', s.dataset.tab !== b.dataset.go));
  scrollTo(0, 0);
});

/* ---------- contacts ---------- */
function drawContacts() {
  const c = store.get('contacts', []);
  $('#contacts').innerHTML = c.map((x, i) => `<p>${esc(x.name)}: ${esc(x.num)} <button class="alt" data-del="${i}">Hatayein</button></p>`).join('');
}
$('#contacts').onclick = e => {
  if (e.target.dataset.del === undefined) return;
  const c = store.get('contacts', []); c.splice(+e.target.dataset.del, 1); store.set('contacts', c); drawContacts();
};
$('#addCo').onclick = () => {
  const c = store.get('contacts', []), name = $('#coName').value.trim(), num = $('#coNum').value.trim();
  if (c.length >= 3) return toast('Max 3 contacts');
  if (!$('#consent').checked) return toast('Pehle contact ki sehmati lein');
  if (!name || !/^[6-9]\d{9}$/.test(num)) return toast('Naam aur sahi 10 digit number daalein');
  store.set('contacts', [...c, { name, num }]); $('#coName').value = $('#coNum').value = ''; $('#consent').checked = false; drawContacts();
};
$('#saveCode').onclick = () => { store.set('code', $('#code').value); $('#code').value = ''; toast('Code word save ho gaya'); };

function sendButtons(box, text) {
  const c = store.get('contacts', []);
  const sep = /iPhone|iPad/.test(navigator.userAgent) ? '&' : '?';
  const q = encodeURIComponent(text);
  if (practice) { $(box).innerHTML = '<p>Practice mode: asli alert nahi jayega. Asli SOS me yahan SMS aur WhatsApp button aate hain.</p>'; return; }
  $(box).innerHTML = c.length
    ? `<a class="btn red" href="sms:${c.map(x => x.num).join(',')}${sep}body=${q}">SMS sabko</a>` +
      c.map(x => `<a class="btn green" target="_blank" rel="noopener" href="https://wa.me/91${x.num}?text=${q}">WhatsApp ${esc(x.name)}</a>`).join('')
    : `<p>Contacts nahi jode. <a class="btn" href="https://wa.me/?text=${q}" target="_blank" rel="noopener">WhatsApp se bhejein</a></p>`;
}

['#sendLinks', '#tripLinks'].forEach(id => $(id).addEventListener('click', e => {
  if (e.target.tagName === 'A') status('Message app khola. Wahan SEND dabaya tabhi alert jayega. Na jaye to 112 call karein.');
}));

/* ---------- location + AWS live link ---------- */
let last = store.get('lastLoc', null);
const mapLink = p => p ? `https://maps.google.com/?q=${p.lat},${p.lng}` : '(location nahi mili)';
const getPos = () => new Promise(res => {
  if (!navigator.geolocation) return res(last);
  navigator.geolocation.getCurrentPosition(p => res(setPos(p)), () => res(last), { enableHighAccuracy: true, timeout: 8000 });
});
function setPos(p) {
  last = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), t: Date.now() };
  store.set('lastLoc', last); return last;
}
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(x => x.toString(16).padStart(2, '0')).join('');
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');

let live = null; // one live session shared by SOS and trip
async function startLive() {
  if (!window.SAHELI_API || practice) return null;
  if (live) return live.link;
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const id = hex(16);
  const s = { id, token: hex(16), key, link: `${location.origin}/track.html#${id}.${b64(await crypto.subtle.exportKey('raw', key))}` };
  s.watch = navigator.geolocation?.watchPosition(p => { setPos(p); push(); }, () => {}, { enableHighAccuracy: true });
  s.beat = setInterval(push, 15000);
  live = s; push(); return s.link;
}
let lastPush = 0;
async function push(force) {
  const s = live; if (!s) return;
  if (!force && Date.now() - lastPush < 8000) return;
  lastPush = Date.now();
  const data = { ...last, mode: sos.active ? 'sos' : trip ? (trip.missed ? 'missed' : 'trip') : 'safe', duress: sos.duress };
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const enc = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, s.key, new TextEncoder().encode(JSON.stringify(data)));
  try {
    const r = await fetch(window.SAHELI_API, { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: s.id, token: s.token, data: b64(iv) + '.' + b64(enc) }) });
    if (!r.ok) throw 0;
    status('Live location AWS par update hui ' + new Date().toLocaleTimeString());
  } catch { status('⚠️ Live location update FAIL. SMS bhejein ya 112 call karein.'); }
}
async function endLive() {
  if (!live || sos.active || trip) return;
  await push(true);
  clearInterval(live.beat); navigator.geolocation?.clearWatch(live.watch); live = null;
}
function status(m) { if (!sos.duress) { $('#status').textContent = m; } }

/* ---------- SOS ---------- */
const sos = { active: false, duress: false };
let practice = false, countdown, wake;
$('#practice').onclick = () => {
  if (sos.active || trip) return toast('Pehle SOS / safar band karein');
  practice = !practice; $('#practice').textContent = 'Practice: ' + (practice ? 'ON' : 'OFF');
};
function ov(html) { $('#overlay').innerHTML = html; show('#overlay', !!html); }

function askSOS() {
  if (sos.active || countdown) return;
  let n = 5;
  const draw = () => { ov(`<p>SOS bhej rahe hain</p><p class="big">${n}</p><button class="alt" id="cancel">Cancel</button>`); $('#cancel').onclick = () => { clearInterval(countdown); countdown = null; ov(''); }; };
  draw(); navigator.vibrate?.(200);
  countdown = setInterval(() => { if (--n) return draw(); clearInterval(countdown); countdown = null; ov(''); startSOS(false); }, 1000);
}
$('#sos').onclick = askSOS;

async function startSOS(duress) {
  if (sos.active) return;
  sos.active = true; sos.duress = duress; newPehra('sos');
  if (!duress) { show('#alertBox'); sendButtons('#sendLinks', `${practice ? '[PRACTICE] ' : ''}SOS! Mujhe madad chahiye. Meri location: ${mapLink(last)}`); $('#alertStatus').textContent = 'Nayi location le rahe hain… tab tak bhi Send kar sakti hain.'; }
  if (!practice) record().then(snap);
  navigator.wakeLock?.request('screen').then(w => wake = w).catch(() => {});
  const pos = await getPos();
  if (!sos.active) return;
  pehra('sos', sos.duress ? 'duress' : 'sos', 0);
  const link = await startLive().catch(() => null);
  if (live) push(true);
  const text = `${practice ? '[PRACTICE] ' : ''}SOS! Mujhe madad chahiye. Meri location: ${mapLink(pos)}${link ? ' Live: ' + link : ''}`;
  sendButtons('#sendLinks', text);
  if (!duress) $('#alertStatus').textContent = practice ? 'Practice mode: kuch bhi automatic nahi bheja gaya.' : 'Alert ABHI NAHI gaya. Neeche button dabakar Send karein.';
}

function askPin(title, done) {
  ov(`<p>${title}</p><input id="ask" type="password" inputmode="numeric"><button id="ok">OK</button><button class="alt" id="no">Wapas</button>`);
  $('#no').onclick = () => ov('');
  $('#ok').onclick = async () => {
    const h = await hash($('#ask').value);
    if (h === store.get('pin')) { ov(''); done(false); }
    else if (h === store.get('duress')) { ov(''); done(true); }
    else toast('Galat PIN');
  };
}
$('#stop').onclick = () => askPin('SOS band karne ke liye PIN', duress => {
  show('#alertBox', false); stopSiren(); $('#status').textContent = '';
  if (duress) { sos.duress = true; push(true); pehra('sos', 'duress', 0); toast('Alert band'); return; }
  sos.active = sos.duress = false; pehraSafe('sos'); stopRecord(); wake?.release(); push(true).then(endLive);
  if (trip) { if (trip.end < Date.now()) { pehraSafe('trip'); endTrip(); } else runTrip(); }
  toast('SOS band. Contacts ko batayein ki aap safe hain.');
});

/* ---------- recording (IndexedDB, stays on phone) ---------- */
let rec;
const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open('saheli', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('rec', { keyPath: 't' });
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
const tx = async (mode, fn) => { const d = await idb(); return new Promise((res, rej) => { const q = fn(d.transaction('rec', mode).objectStore('rec')); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); };
async function record() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (!sos.active) return stream.getTracks().forEach(t => t.stop());
    const parts = [], t = Date.now();
    rec = new MediaRecorder(stream);
    // har 5 sec save, taaki app band ho to bhi recording bache
    rec.ondataavailable = e => { parts.push(e.data); tx('readwrite', s => s.put({ t, blob: new Blob(parts, { type: e.data.type }) })).then(drawRecs); };
    rec.onstop = () => stream.getTracks().forEach(x => x.stop());
    rec.start(5000);
  } catch { toast('Mic permission nahi mili'); }
}
function stopRecord() { if (rec?.state === 'recording') rec.stop(); }
async function drawRecs() {
  const all = await tx('readonly', s => s.getAll()).catch(() => []);
  const box = $('#recs'); box.innerHTML = all.length ? '' : 'Abhi kuch nahi.';
  all.reverse().forEach(r => {
    const url = URL.createObjectURL(r.blob), d = document.createElement('div');
    const type = r.blob.type;
    const view = type.startsWith('audio') || type.startsWith('video/webm') ? `<audio controls src="${url}"></audio>` : type.startsWith('image') ? `<img class="prev" src="${url}">` : '<p>📄 File</p>';
    d.innerHTML = `<p>${new Date(r.t).toLocaleString()}</p>${view}<div class="grid"><button class="seal">AWS Muhar</button><button class="share alt">Share</button></div><p class="out muted"></p><button class="del alt">Delete</button>`;
    d.querySelector('.del').onclick = () => tx('readwrite', s => s.delete(r.t)).then(drawRecs);
    d.querySelector('.seal').onclick = () => sealItem(r.blob, d.querySelector('.out'));
    d.querySelector('.share').onclick = () => { const file = new File([r.blob], 'saboot.' + (type.split('/')[1] || 'bin').split(';')[0], { type }); navigator.canShare?.({ files: [file] }) ? navigator.share({ files: [file] }).catch(() => {}) : toast('Is browser me share nahi hota'); };
    box.append(d);
  });
}

/* ---------- siren, fake call, voice, shake ---------- */
let ac, osc, sw;
function stopSiren() { clearInterval(sw); osc?.stop(); osc = null; $('#siren').textContent = '🚨 Siren'; }
$('#siren').onclick = () => {
  if (osc) return stopSiren();
  ac ||= new AudioContext(); ac.resume();
  osc = ac.createOscillator(); osc.type = 'square'; osc.connect(ac.destination); osc.start();
  let hi; sw = setInterval(() => osc.frequency.value = (hi = !hi) ? 1400 : 700, 350);
  $('#siren').textContent = '⏹ Siren band';
};
$('#fake').onclick = () => {
  toast('5 second me call aayegi');
  setTimeout(() => {
    ac ||= new AudioContext(); ac.resume();
    const ring = setInterval(() => { const o = ac.createOscillator(); o.frequency.value = 480; o.connect(ac.destination); o.start(); o.stop(ac.currentTime + 1); navigator.vibrate?.(800); }, 2000);
    ov('<p class="big">👩</p><h1>Mummy</h1><p>Incoming call…</p><button class="green" id="ans">Answer</button><button class="red" id="dec">Decline</button>');
    const end = () => { clearInterval(ring); speechSynthesis?.cancel(); ov(''); };
    $('#dec').onclick = end;
    $('#ans').onclick = () => {
      clearInterval(ring);
      const u = new SpeechSynthesisUtterance('Beta, kahan ho? Papa gaadi lekar paanch minute me pahunch rahe hain. Phone par baat karti raho.');
      u.lang = 'hi-IN'; speechSynthesis?.speak(u);
      ov('<h1>Mummy</h1><p>Call chal rahi hai…</p><button class="red" id="dec">End call</button>'); $('#dec').onclick = end;
    };
  }, 5000);
};

let sr, listening = false;
$('#voice').onclick = () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return toast('Is browser me voice support nahi. Chrome use karein.');
  listening = !listening;
  $('#voice').textContent = listening ? '🔴 Sun rahi hoon…' : '🎙️ "Saheli bachao" suno';
  if (!listening) return sr.stop();
  sr = new SR(); sr.lang = 'hi-IN'; sr.continuous = true;
  sr.onresult = e => { const t = e.results[e.results.length - 1][0].transcript.toLowerCase(); if (/(saheli|सहेली).*(bachao|बचाओ)/.test(t)) askSOS(); };
  sr.onerror = e => { if (e.error !== 'no-speech') { listening = false; $('#voice').textContent = '🎙️ "Saheli bachao" suno'; toast('Voice band: ' + e.error); } };
  sr.onend = () => { if (listening) sr.start(); };
  sr.start();
};

let shaking = false, hits = [];
function onMotion(e) {
  const a = e.accelerationIncludingGravity; if (!a) return;
  if (Math.hypot(a.x || 0, a.y || 0, a.z || 0) < 25) return;
  const now = Date.now(); hits = hits.filter(t => now - t < 1500);
  if (!hits.length || now - hits.at(-1) > 200) hits.push(now);
  if (hits.length >= 3) { hits = []; askSOS(); }
}
$('#shake').onclick = async () => {
  if (typeof DeviceMotionEvent?.requestPermission === 'function' && await DeviceMotionEvent.requestPermission() !== 'granted') return;
  shaking = !shaking;
  window[shaking ? 'addEventListener' : 'removeEventListener']('devicemotion', onMotion);
  $('#shake').textContent = shaking ? '📳 Shake: ON' : '📳 Shake SOS';
};

/* ---------- trip + check-in ---------- */
let trip = store.get('trip', null), tick;
function runTrip() {
  show('#timer'); show('#safeTrip');
  clearInterval(tick);
  tick = setInterval(() => {
    const s = Math.max(0, Math.round((trip.end - Date.now()) / 1000));
    $('#timer').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!s) { clearInterval(tick); trip.missed = true; store.set('trip', trip); push(true); toast('Check-in nahi hua!'); askSOS(); }
  }, 1000);
}
function endTrip() {
  clearInterval(tick); trip = null; store.set('trip', null);
  show('#timer', false); show('#safeTrip', false); $('#tripLinks').innerHTML = '';
  endLive();
}
$('#startTrip').onclick = async () => {
  const m = +$('#mins').value; if (!(m > 0)) return toast('Minute daalein');
  trip = { end: Date.now() + m * 60000, dest: $('#dest').value || 'ghar' }; store.set('trip', trip); runTrip();
  const pos = await getPos(); pehraSafe('trip').then(() => (newPehra('trip'), pehra('trip', 'trip', m * 60))); const link = await startLive().catch(() => null);
  sendButtons('#tripLinks', `${practice ? '[PRACTICE] ' : ''}Safar shuru: ${trip.dest}, ${m} min me pahunchungi. Location: ${mapLink(pos)}${link ? ' Live: ' + link : ''}`);
};
$('#safeTrip').onclick = () => askPin('Safar khatam karne ke liye PIN', duress => {
  if (duress) { if (sos.active) { sos.duress = true; push(true); pehra('sos', 'duress', 0); } else startSOS(true); show('#safeTrip', false); show('#timer', false); clearInterval(tick); toast('Safar khatam ✅'); return; }
  pehraSafe('trip'); endTrip(); toast('Safar khatam ✅');
});

$('#shareVehicle').onclick = async () => {
  const f = $('#vehicle').files[0]; if (!f) return toast('Pehle photo lein');
  const d = { files: [f], text: `Is gaadi me baith rahi hoon. ${mapLink(await getPos())}` };
  if (navigator.canShare?.(d)) navigator.share(d).catch(() => {}); else toast('Is browser me photo share nahi hota');
};

/* ---------- nearby places ---------- */
const km = (a, b) => { const r = Math.PI / 180; const x = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const dirName = (a, b) => { const r = Math.PI / 180, y = Math.sin((b.lng - a.lng) * r) * Math.cos(b.lat * r), x = Math.cos(a.lat * r) * Math.sin(b.lat * r) - Math.sin(a.lat * r) * Math.cos(b.lat * r) * Math.cos((b.lng - a.lng) * r); return ['uttar','uttar-purab','purab','dakshin-purab','dakshin','dakshin-pashchim','pashchim','uttar-pashchim'][Math.round((Math.atan2(y, x) / r + 360) / 45) % 8]; };
function drawPlaces(list) {
  $('#places').innerHTML = list.map(p => `<a class="btn alt" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}">${p.icon} ${esc(p.name)} · ${p.d.toFixed(1)} km${last ? ' · ' + dirName(last, p) : ''}</a>`).join('');
}
$('#near').onclick = async () => {
  const me = await getPos(); if (!me) return toast('Location permission dein');
  $('#places').textContent = 'Dhundh rahe hain…';
  const a = `(around:3000,${me.lat},${me.lng})`;
  const q = `[out:json][timeout:20];(nwr[amenity=police]${a};);out center 5;(nwr[amenity=hospital]${a};);out center 5;(nwr[amenity~"^(marketplace|bus_station)$"]${a};);out center 5;`;
  try {
    const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: new URLSearchParams({ data: q }) });
    if (!r.ok) throw 0;
    const list = (await r.json()).elements.map(e => {
      const p = { lat: e.lat ?? e.center.lat, lng: e.lon ?? e.center.lon }, k = e.tags.amenity;
      return { ...p, name: e.tags.name || k, icon: k === 'police' ? '👮' : k === 'hospital' ? '🏥' : '🛍️', d: km(me, p) };
    }).sort((x, y) => x.d - y.d);
    store.set('places', list); drawPlaces(list);
    if (!list.length) $('#places').textContent = '3 km me map par kuch nahi mila. 112 call karein.';
  } catch {
    const old = store.get('places', []);
    if (old.length) { drawPlaces(old); toast('Offline: pehle save ki hui list'); } else $('#places').textContent = 'List nahi mili. 112 call karein.';
  }
};

/* ---------- cyber ---------- */
$('#checkMsg').onclick = () => {
  const t = $('#msg').value.toLowerCase(), found = [];
  [['Dhamki', /viral|leak|bhej dunga|bhej dungi|badnaam|maar |jaan se|वायरल|बदनाम/],
   ['Paise ki maang', /paise|rupay|rupees|₹|upi|payment|पैसे/],
   ['Photo/video ka zikr', /photo|video|pic\b|nude|फोटो|वीडियो/],
   ['OTP / KYC scam', /otp|kyc|lottery|prize|account (block|band)/],
   ['Shaq wala link', /http:\/\/|bit\.ly|tinyurl|https?:\/\/\d+\.\d+|xn--|https?:\/\/[^\/\s]*@/]
  ].forEach(([n, re]) => re.test(t) && found.push(n));
  $('#msgOut').textContent = found.length ? `⚠️ Mila: ${found.join(', ')}. Reply ya paise na dein, saboot rakhein, 1930 par report karein.` : 'Koi jaana-pehchana sanket nahi mila. Iska matlab safe hai, aisa nahi.';
};
$('#photo').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  const text = new TextDecoder('latin1').decode(await f.arrayBuffer());
  const soft = text.match(/Photoshop|GIMP|Snapseed|PicsArt|Canva|Midjourney|DALL-E|Stable Diffusion|FaceApp|Lightroom/i);
  $('#photoOut').textContent = soft ? `Zyada risk: file me "${soft[0]}" ka nishaan hai (editing/AI tool).`
    : /Exif\0/.test(text) ? 'Kam risk: camera details hain, editing software ka naam nahi mila.'
    : 'Madhyam: photo details nahi hain (WhatsApp/screenshot me aksar hat jaati hain).';
};
$('#draft').onclick = () => {
  $('#draftOut').value = `Seva me,\n${$('#cType').value === 'cyber' ? 'Prabhari, Cyber Crime Cell' : 'Thana Prabhari'}\n\nVishay: ${$('#cType').value === 'cyber' ? 'Cyber apradh ki shikayat' : 'Shikayat darj karne hetu'}\n\nMahoday,\nMera naam ${$('#cName').value || '________'} hai. Ghatna ${$('#cWhen').value || '________'} ko hui.\nAaropi: ${$('#cWho').value || 'agyaat'}\nVivaran: ${$('#cWhat').value || '________'}\n\nKripya meri shikayat darj karke karyavahi karein. Saboot mere paas surakshit hain.\n\nBhavdiya,\n${$('#cName').value || '________'}`;
  show('#draftOut'); show('#copyDraft');
};
$('#copyDraft').onclick = () => navigator.clipboard.writeText($('#draftOut').value).then(() => toast('Copy ho gaya'));

/* ---------- dead zone + low battery ---------- */
let warned = 0;
window.addEventListener('offline', () => {
  if (last) store.set('dead', [...store.get('dead', []).slice(-19), { lat: last.lat, lng: last.lng }]);
  status('📵 Internet nahi. SMS, siren aur fake call chalenge.');
});
window.addEventListener('online', () => { status('Internet wapas aa gaya'); push(true); });
setInterval(async () => {
  if (Date.now() - warned < 600000 || !store.get('dead', []).length) return;
  const me = await getPos();
  if (me && store.get('dead', []).some(z => km(me, z) < 0.5)) { warned = Date.now(); push(true); toast(trip ? 'Aage network kamzor ho sakta hai. Abhi message bhej dein.' : 'Yahan network kamzor rehta hai. Safar shuru karke message bhej dein.'); }
}, 30000);
/* ---------- start ---------- */
drawContacts(); drawRecs();
show('#calc');
if (trip) runTrip();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
