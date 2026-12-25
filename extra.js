/* ---------- AWS helper ---------- */
async function api(body, query) {
  if (!window.SAHELI_API) throw new Error('AWS set nahi hai');
  const r = await fetch(window.SAHELI_API + (query || ''), body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), keepalive: true } : undefined);
  if (!r.ok) throw new Error(r.status === 403 ? 'Pehra code galat hai' : 'AWS error ' + r.status);
  return r.json();
}

/* ---------- AWS Pehra ---------- */
const pehraCode = () => store.get('pcode', '');
async function pehra(slot, kind, inSec) {
  if (practice || !pehraCode()) return;
  const ids = store.get('pehra', {});
  ids[slot] ||= hex(16); store.set('pehra', ids);
  try {
    await api({ action: 'pehra', code: pehraCode(), id: ids[slot], kind, inSec, lat: last?.lat, lng: last?.lng, seen: last && Math.floor(last.t / 1000) });
    status('🛡️ AWS Pehra chalu'); return true;
  } catch (e) { status('⚠️ Pehra FAIL: ' + e.message + '. SMS bhejein.'); }
}
async function pehraSafe(slot) {
  const ids = store.get('pehra', {}); if (!ids[slot]) return;
  try {
    await api({ action: 'pehra', code: pehraCode(), id: ids[slot], kind: 'trip', safe: true });
    delete ids[slot]; store.set('pehra', ids);
  } catch { toast('Pehra band NAHI hua. Family ko khud bata dein ki aap safe hain.'); }
}
// trip/SOS ke dauran aakhri location AWS ko dete raho
setInterval(() => {
  if (sos.active) pehra('sos', sos.duress ? 'duress' : 'sos', 0);
  if (trip) pehra('trip', 'trip', Math.max(0, Math.round((trip.end - Date.now()) / 1000)));
}, 60000);
$('#savePcode').onclick = () => { store.set('pcode', $('#pcode').value.trim()); $('#pcode').value = ''; toast('Pehra code save ho gaya'); };

const newPehra = slot => { const i = store.get('pehra', {}); delete i[slot]; store.set('pehra', i); };

/* ---------- Evidence vault + Saboot Muhar ---------- */
const fileHash = async blob => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await blob.arrayBuffer()))].map(x => x.toString(16).padStart(2, '0')).join('');
const saveEvidence = blob => tx('readwrite', s => s.put({ t: Date.now(), blob })).then(drawRecs);
const when = s => new Date(s * 1000).toLocaleString('en-IN');
$('#addProof').onchange = e => { [...e.target.files].forEach((f, i) => setTimeout(() => saveEvidence(f), i * 5)); e.target.value = ''; };
async function sealItem(blob, out) {
  out.textContent = 'Muhar lag rahi hai…';
  try { const hash = await fileHash(blob); const { at } = await api({ action: 'seal', hash }); out.textContent = `✅ AWS Muhar: ${when(at)} · ${hash.slice(0, 16)}…`; }
  catch (e) { out.textContent = 'Muhar nahi lagi: ' + e.message; }
}
$('#verify').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  try { const { at } = await api(null, '?seal=' + await fileHash(f)); $('#verifyOut').textContent = `✅ Yahi file ${when(at)} ko AWS par darj hui thi.`; }
  catch { $('#verifyOut').textContent = 'Is file ki muhar nahi mili (file badli ho sakti hai, muhar na lagi ho, ya network nahi).'; }
};

/* ---------- Snatcher photo ---------- */
async function snap() {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.srcObject = stream; await v.play();
    await new Promise(r => setTimeout(r, 800));
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob(b => b && saveEvidence(b), 'image/jpeg', .85);
  } catch { /* camera na mile to SOS chalta rahe */ }
  finally { stream?.getTracks().forEach(t => t.stop()); }
}
$('#perms').onclick = async () => {
  try { (await navigator.mediaDevices.getUserMedia({ audio: true, video: true })).getTracks().forEach(t => t.stop()); await getPos(); toast('Permissions ho gayi'); }
  catch { toast('Camera/mic permission nahi mili'); }
};

/* ---------- Safe map, reports, safer route ---------- */
let map, layer, reps = [], me;
async function loadMap() {
  me = await getPos(); if (!me) return toast('Location permission dein');
  if (window.SAHELI_API) reps = await api(null, `?reports=${me.lat},${me.lng}`).then(r => { store.set('reps', r.list); return r.list; }).catch(() => store.get('reps', []));
  $('#repList').textContent = `Aas-paas: ${reps.filter(r => r.type === 'dark').length} andhera, ${reps.filter(r => r.type === 'safe').length} safe jagah. ${reps.filter(r => r.verified).length} pakki (3+ login users), baaki verify nahi.`;
  if (!window.L) return toast('Map offline hai, sirf list dikhegi');
  show('#map');
  if (!map) {
    map = L.map('map');
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap', maxZoom: 19 }).addTo(map);
    layer = L.layerGroup().addTo(map);
    map.on('click', e => route({ lat: e.latlng.lat, lng: e.latlng.lng }));
  }
  map.invalidateSize(); map.setView([me.lat, me.lng], 15); drawMap();
}
function drawMap() {
  layer.clearLayers();
  L.circleMarker([me.lat, me.lng], { radius: 8, color: '#2563eb' }).bindTooltip('Aap').addTo(layer);
  reps.forEach(r => L.circle([r.lat, r.lng], { radius: 60, color: r.type === 'dark' ? '#d6204f' : '#16a36a' }).addTo(layer));
  const icons = { '👮': 'P', '🏥': 'H', '🛍️': 'B' };
  store.get('places', []).forEach(p => L.marker([p.lat, p.lng]).bindTooltip(`${icons[p.icon] || ''} ${esc(p.name)}`).addTo(layer));
}
async function route(to) {
  drawMap(); $('#routeOut').textContent = 'Raaste dekh rahi hoon…';
  try {
    const r = await (await fetch(`https://router.project-osrm.org/route/v1/driving/${me.lng},${me.lat};${to.lng},${to.lat}?alternatives=3&overview=full&geometries=geojson`)).json();
    const scored = r.routes.map(x => {
      const pts = x.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }));
      const near = type => reps.filter(q => q.type === type && pts.some(p => km(p, q) < 0.1)).length;
      return { pts, dist: x.distance / 1000, dark: near('dark'), safe: near('safe') };
    }).sort((a, b) => (a.dark - a.safe) - (b.dark - b.safe) || a.dist - b.dist);
    scored.slice().reverse().forEach(s => L.polyline(s.pts.map(p => [p.lat, p.lng]), { color: s === scored[0] ? '#16a36a' : '#888', weight: 5 }).addTo(layer));
    const b = scored[0];
    $('#routeOut').textContent = `Hara raasta: ${b.dist.toFixed(1)} km, ${b.dark} andhera report, ${b.safe} safe report. ${scored.length > 1 ? '' : 'Doosra raasta nahi mila. '}Ye gaadi ka raasta aur sirf andaza hai, safety ki guarantee nahi.`;
  } catch { $('#routeOut').textContent = 'Raasta nahi mila. Network check karein.'; }
}
$('#showMap').onclick = loadMap;
async function sendReport(type) {
  const p = await getPos(); if (!p) return toast('Location permission dein');
  if (practice) return toast('Practice mode: report nahi bheji');
  try { await api({ action: 'report', lat: p.lat, lng: p.lng, type, token: authToken() }); toast('Report jud gayi. Shukriya!'); if (map) loadMap(); }
  catch (e) { toast('Report nahi gayi: ' + e.message); }
}
$('#repDark').onclick = () => sendReport('dark');
$('#repSafe').onclick = () => sendReport('safe');

/* ---------- network kamzor ---------- */
navigator.connection?.addEventListener('change', () => {
  if (/2g/.test(navigator.connection.effectiveType)) toast(trip ? 'Network kamzor hai. Location abhi bhej dein.' : 'Network kamzor hai. "Safar" tab se Safar shuru karein.');
});

/* ---------- low battery: family ko apne aap alert (Chrome, Android) ---------- */
let batterySent = false, batteryBusy = false;
async function batteryCheck(b) {
  if (b.charging || b.level > 0.15) { if (b.level > 0.2 || b.charging) batterySent = false; return; }
  if (batterySent || batteryBusy || practice || !store.get('pin')) return;
  batteryBusy = true;
  await getPos();
  if (!sos.duress) {
    show('#alertBox'); sendButtons('#sendLinks', `Meri phone battery kam hai. Aakhri location: ${mapLink(last)}`);
  }
  if (pehraCode()) {
    newPehra('battery');
    batterySent = await pehra('battery', 'battery', 0);
  } else { batterySent = true; }
  if (!sos.duress) toast(batterySent && pehraCode() ? 'Battery kam hai. Family ko email bhej diya.' : 'Battery kam hai. Location contacts ko bhej dein.');
  batteryBusy = false;
}
navigator.getBattery?.().then(b => {
  const run = () => batteryCheck(b).catch(() => { batteryBusy = false; });
  b.addEventListener('levelchange', run); b.addEventListener('chargingchange', run); window.addEventListener('online', run); run();
});

/* ---------- jaldi wale tools (offline bhi) ---------- */
$('#locSms').onclick = async () => sendButtons('#quick', `Meri location: ${mapLink(await getPos())}`);
$('#shout').onclick = () => {
  if (!window.speechSynthesis) return toast('Is phone me bolne wala alarm support nahi');
  speechSynthesis.cancel();
  for (let i = 0; i < 5; i++) { const u = new SpeechSynthesisUtterance('बचाओ! मुझे मदद चाहिए। पुलिस को एक सौ बारह पर कॉल करें।'); u.lang = 'hi-IN'; u.volume = 1; speechSynthesis.speak(u); }
  ov('<p class="big">📢</p><button class="red" id="hush">Alarm band</button>'); $('#hush').onclick = () => { speechSynthesis.cancel(); ov(''); };
};
$('#madad').onclick = () => {
  const c = store.get('contacts', [])[0];
  ov(`<h1 style="font-size:2.4rem">🆘 मुझे मदद चाहिए</h1><p style="font-size:1.4rem">कृपया 112 पर कॉल करें और मेरे साथ रहें।<br>Please help me. Call 112.</p>${c ? `<p style="font-size:1.4rem">मेरे अपने को कॉल करें:<br><b>${esc(c.name)} ${esc(c.num)}</b></p>` : ''}<button class="alt" id="hide">Band karein</button>`);
  $('#hide').onclick = () => ov('');
};
$('#vsms').onclick = async () => {
  const v = $('#vnum').value.trim().toUpperCase(); if (!v) return toast('Gaadi number daalein');
  sendButtons('#vehicleLinks', `Is gaadi me baith rahi hoon: ${v}. Location: ${mapLink(await getPos())}`);
};
$('#sentYes').onclick = () => { $('#alertStatus').textContent = '✅ Aapne bataya: message bhej diya. Jawab na aaye to 112 call karein.'; };
$('#sentNo').onclick = () => { $('#alertStatus').textContent = '❌ Alert nahi gaya. 112 par call karein, siren bajayein ya Madad card dikhayein.'; };
$('#photo').addEventListener('change', () => show('#photoHelp', !!$('#photo').files[0]));
$('#photoSave').onclick = () => saveEvidence($('#photo').files[0]).then(() => toast('Vault me save ho gaya'));
navigator.connection?.addEventListener('change', () => { if (trip && /2g/.test(navigator.connection.effectiveType)) push(true); });

/* ---------- AI Saheli (Amazon Bedrock + Translate) ---------- */
async function askAI(mode) {
  const text = $('#aiQ').value.trim(); if (!text) return toast('Pehle kuch likhein');
  $('#aiOut').textContent = 'Soch rahi hoon…';
  try { $('#aiOut').textContent = (await api({ action: 'ai', mode, text, lang: $('#aiLang').value })).answer; }
  catch { $('#aiOut').textContent = 'AI abhi nahi chal paya. Neeche Blackmail Help dekhein. Khatre me 112, cyber crime ke liye 1930.'; }
}
$('#aiAsk').onclick = () => askAI('ask');
$('#aiCheck').onclick = () => askAI('check');

/* ---------- AI photo (Bedrock) ---------- */
$('#aiPhoto').onclick = async () => {
  const f = $('#photo').files[0]; if (!f) return toast('Pehle photo chunein');
  const out = $('#aiPhotoOut'); out.textContent = 'Dekh rahi hoon…';
  try {
    const img = await createImageBitmap(f), k = Math.min(1, 1024 / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k; c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    out.textContent = (await api({ action: 'photo', image: c.toDataURL('image/jpeg', .85).split(',')[1] })).answer;
  } catch { out.textContent = 'AI se jaanch nahi ho payi. 1930 ya cybercrime.gov.in par report kar sakti hain.'; }
};
$('#photo').addEventListener('change', () => $('#aiPhotoOut').textContent = '');

/* ---------- app ki bhasha ---------- */
const originals = new Map();
function uiNodes() {
  const w = document.createTreeWalker($('#app'), NodeFilter.SHOW_TEXT), list = [];
  while (w.nextNode()) {
    const n = w.currentNode;
    if (!n.parentElement.closest('#uiLang,#aiLang,#aiOut,#aiPhotoOut,#contacts,#places,#recs,#sendLinks,#tripLinks,#quick,#vehicleLinks,#map') && /[A-Za-z]{2}/.test(originals.get(n) ?? n.textContent)) list.push(n);
  }
  return list;
}
async function setLang(lang) {
  const nodes = uiNodes(); nodes.forEach(n => { if (!originals.has(n)) originals.set(n, n.textContent); else n.textContent = originals.get(n); });
  if (!lang) return;
  const texts = nodes.map(n => originals.get(n)), cache = store.get('ui_' + lang, {}), need = [...new Set(texts.filter(t => !cache[t]))];
  try {
    for (let i = 0; i < need.length; i += 30) {
      const part = need.slice(i, i + 30), r = await api({ action: 'ui', lang, texts: part });
      part.forEach((t, j) => cache[t] = r.texts[j]); store.set('ui_' + lang, cache);
    }
  } catch { toast('Bhasha poori nahi badli. Network / AWS check karein.'); }
  nodes.forEach(n => { n.textContent = cache[originals.get(n)] || originals.get(n); });
}
$('#uiLang').onchange = e => { store.set('lang', e.target.value); setLang(e.target.value); };
if (store.get('lang', '')) { $('#uiLang').value = store.get('lang'); setLang(store.get('lang')); }

/* ---------- Cognito login + private backup ---------- */
async function cog(target, body) {
  const c = window.SAHELI_COGNITO || {}; if (!c.clientId) throw new Error('Login set nahi hai');
  const r = await fetch(`https://cognito-idp.${c.region}.amazonaws.com/`, { method: 'POST', headers: { 'content-type': 'application/x-amz-json-1.1', 'x-amz-target': 'AWSCognitoIdentityProviderService.' + target }, body: JSON.stringify({ ClientId: c.clientId, ...body }) });
  const j = await r.json(); if (!r.ok) throw new Error(j.message || 'Login error'); return j;
}
const authToken = () => { try { return sessionStorage.getItem('s_token'); } catch { return null; } };
const creds = () => ({ Username: $('#email').value.trim(), Password: $('#pass').value });
const run = (fn, ok) => async () => { try { await fn(); toast(ok); } catch (e) { toast(e.message); } };
$('#signup').onclick = run(() => cog('SignUp', { ...creds(), UserAttributes: [{ Name: 'email', Value: creds().Username }] }), 'Email me code bheja gaya');
$('#confirm').onclick = run(() => cog('ConfirmSignUp', { Username: creds().Username, ConfirmationCode: $('#otp').value.trim() }), 'Account ban gaya. Ab Login karein');
$('#login').onclick = run(async () => {
  const r = await cog('InitiateAuth', { AuthFlow: 'USER_PASSWORD_AUTH', AuthParameters: { USERNAME: creds().Username, PASSWORD: creds().Password } });
  sessionStorage.setItem('s_token', r.AuthenticationResult.AccessToken); $('#pass').value = '';
}, 'Login ho gaya');
$('#logout').onclick = () => { sessionStorage.removeItem('s_token'); toast('Logout ho gaya'); };
$('#backup').onclick = run(() => api({ action: 'save', token: authToken(), data: JSON.stringify(store.get('contacts', [])) }), 'Backup ho gaya');
$('#restore').onclick = run(async () => {
  const { data } = await api({ action: 'load', token: authToken() }); if (!data) throw new Error('Koi backup nahi mila');
  store.set('contacts', JSON.parse(data)); drawContacts();
}, 'Contacts wapas aa gaye');
