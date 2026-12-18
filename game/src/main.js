// NINE LIVES, ONE ROOF — every card is a cat that will only sit where it wants.
// 72 cat cards, 12 demands, 9 rooftops, 36 ledges, 8 pigeon flocks, 6 nights.
// Place cats on ledges that meet their demands. A cat whose demands are all
// ignored knocks a flowerpot off the roof. The rival tomcat claims a ledge
// after every two of yours — his intent is always shown. Survive 6 nights.

const W = 1280, H = 860;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') || 20261219) >>> 0;
const SHOT = params.get('shot') || '';

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rng = mulberry(SEED);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- counted systems ----------
const NAMES = ['Miso','Biscuit','Pepper','Noodle','Mochi','Pickle','Sardine','Waffle','Clover','Basil','Tofu','Marmalade','Pretzel','Socks','Dumpling','Olive','Gnocchi','Pudding','Sesame','Brioche','Kipper','Figaro','Muffin','Wasabi'];
const COATS = [
  { body:'#f2a65a', dark:'#c97b35', belly:'#ffe3c2', name:'ginger' },
  { body:'#4a4e69', dark:'#2e3148', belly:'#9a8c98', name:'slate' },
  { body:'#f4f1de', dark:'#d8cfb8', belly:'#ffffff', name:'cream' },
  { body:'#22223b', dark:'#12121f', belly:'#4a4e69', name:'midnight' },
  { body:'#c9ada7', dark:'#9a7b74', belly:'#f2e9e4', name:'rose' },
  { body:'#81b29a', dark:'#5d8a73', belly:'#e8f3ec', name:'sage' },
];
const DEMANDS = [
  { id:'warm',   label:'WARM',   icon:'♨', hint:'chimney tile' },
  { id:'high',   label:'HIGH',   icon:'▲', hint:'top rows' },
  { id:'moon',   label:'MOON',   icon:'☾', hint:'moonbeam tile' },
  { id:'fish',   label:'FISH',   icon:'🐟', hint:'fishbone tile' },
  { id:'alone',  label:'ALONE',  icon:'○', hint:'no cat beside' },
  { id:'friend', label:'FRIEND', icon:'♥', hint:'cat beside' },
  { id:'pigeon', label:'PIGEON', icon:'🕊', hint:'pigeon tile' },
  { id:'pot',    label:'POT',    icon:'🪴', hint:'flowerpot tile' },
  { id:'edge',   label:'EDGE',   icon:'▦', hint:'roof edge' },
  { id:'low',    label:'LOW',    icon:'▼', hint:'bottom rows' },
  { id:'quiet',  label:'QUIET',  icon:'✦', hint:'no pigeon beside' },
  { id:'pair',   label:'TWINS',  icon:'⚥', hint:'same coat beside' },
];
const ROOFTOPS = ['Baker’s Roof','Clocktower Ledge','Fish Market Roof','Library Gables','Tram Depot Roof','Chimney Row','Observatory Dome','Bakery Annex','The Old Hotel Roof'];
const TREATS = [
  { id:'pot',   title:'New Flowerpot', text:'+1 pot on the roof edge. One more mistake forgiven.' },
  { id:'milk',  title:'Warm Milk',     text:'+25 points now. Every cat approves.' },
  { id:'yarn',  title:'Ball of Yarn',  text:'Redraw your whole hand with fresh cats.' },
  { id:'bell',  title:'Brass Bell',    text:'The rival skips his next claim.' },
  { id:'fish2', title:'Market Fish',   text:'+15 points and draw a FISH-loving cat.' },
  { id:'blanket',title:'Roof Blanket', text:'+10 points per WARM cat already seated.' },
];

function buildDeck() {
  const deck = [];
  for (let i = 0; i < 72; i++) {
    const d1 = DEMANDS[i % 12];
    let d2 = DEMANDS[(i * 5 + 3) % 12];
    if (d2.id === d1.id) d2 = DEMANDS[(i + 4) % 12];
    deck.push({
      id: i,
      name: NAMES[i % 24] + (i >= 24 ? ' ' + ['II','III','the Elder'][Math.floor(i / 24) - 1] : ''),
      coat: COATS[i % 6],
      demands: [d1, d2],
      points: 6 + (i % 5) * 2,
      stripes: i % 3,
    });
  }
  return shuffle(deck);
}

// ---------- state ----------
const COLS = 6, ROWS = 4;
let S;
function newGame() {
  rng = mulberry(SEED);
  S = {
    mode: 'play', night: 1, score: 0, nightScore: 0, pots: 3, placed: 0, rivalPlaced: 0,
    deck: buildDeck(), hand: [], rivalHand: [], board: [], selected: 0,
    log: 'Pick a cat, then a ledge. Meet its demands!',
    intent: null, bellSkip: false, draft: [], cursor: { x: 0, y: 0 },
    totalSeated: 0, perfect: 0,
  };
  startNight();
}
function drawCard() { if (!S.deck.length) S.deck = buildDeck(); return S.deck.pop(); }
function target() { return 118 + S.night * 18; }
function startNight() {
  S.placed = 0; S.rivalPlaced = 0; S.nightScore = 0;
  const feats = ['warm','moon','fish','pigeon','pot','plain','plain','warm','moon','pot','fish','plain',
                 'plain','pigeon','warm','plain','pot','moon','fish','plain','plain','warm','pigeon','plain'];
  const order = shuffle(feats);
  S.board = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    S.board.push({ x, y, feat: order[y * COLS + x], cat: null, owner: null, potGone: false });
  }
  while (S.hand.length < 5) S.hand.push(drawCard());
  S.rivalHand = [drawCard(), drawCard(), drawCard()];
  planIntent();
  S.log = `Night ${S.night} on ${ROOFTOPS[S.night - 1]}. Seat 8 cats, reach ${target()} pts.`;
}
function tileAt(x, y) { return S.board[y * COLS + x]; }
function neighbours(t) {
  const out = [];
  for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const nx = t.x + dx, ny = t.y + dy;
    if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS) out.push(tileAt(nx, ny));
  }
  return out;
}
function demandMet(d, cat, t) {
  const nb = neighbours(t);
  switch (d.id) {
    case 'warm': return t.feat === 'warm';
    case 'moon': return t.feat === 'moon';
    case 'fish': return t.feat === 'fish';
    case 'pigeon': return t.feat === 'pigeon';
    case 'pot': return t.feat === 'pot' && !t.potGone;
    case 'high': return t.y <= 1;
    case 'low': return t.y >= 2;
    case 'edge': return t.x === 0 || t.x === COLS - 1 || t.y === 0 || t.y === ROWS - 1;
    case 'alone': return nb.every(n => !n.cat);
    case 'friend': return nb.some(n => n.cat);
    case 'quiet': return nb.every(n => n.feat !== 'pigeon');
    case 'pair': return nb.some(n => n.cat && n.cat.coat.name === cat.coat.name);
    default: return false;
  }
}
function scorePlacement(cat, t) {
  const met = cat.demands.filter(d => demandMet(d, cat, t));
  let pts = cat.points + met.length * 9;
  if (met.length === 2) pts += 16;
  return { pts, met };
}
function planIntent() {
  const empty = S.board.filter(t => !t.cat);
  if (!empty.length || !S.rivalHand.length) { S.intent = null; return; }
  let best = null;
  for (const cat of S.rivalHand) for (const t of empty) {
    const v = scorePlacement(cat, t).pts;
    if (!best || v > best.v) best = { cat, tile: t, v };
  }
  S.intent = best;
}
function placeSelected(t) {
  if (S.mode !== 'play' || t.cat || !S.hand.length) return;
  const cat = S.hand[S.selected];
  const { pts, met } = scorePlacement(cat, t);
  t.cat = cat; t.owner = 'you';
  S.hand.splice(S.selected, 1);
  S.hand.push(drawCard());
  S.selected = Math.min(S.selected, S.hand.length - 1);
  S.score += pts; S.nightScore += pts; S.placed++; S.totalSeated++;
  if (met.length === 2) { S.perfect++; S.log = `${cat.name} is perfectly seated! +${pts} pts.`; }
  else if (met.length === 1) S.log = `${cat.name} tolerates it. +${pts} pts.`;
  else {
    S.pots--; t.potGone = true;
    S.log = `${cat.name} wanted ${cat.demands.map(d => d.label).join(' + ')} — a pot falls! +${pts} pts.`;
    if (S.pots <= 0) { S.mode = 'lose'; S.log = 'The last flowerpot shattered. The roof is his.'; return; }
  }
  if (S.placed % 3 === 0) movePigeons();
  if (S.placed % 2 === 0 && S.placed < 8) rivalClaim();
  planIntent();
  if (S.placed >= 8) endNight();
}
function movePigeons() {
  const birds = S.board.filter(t => t.feat === 'pigeon' && !t.cat);
  const empty = shuffle(S.board.filter(t => t.feat === 'plain' && !t.cat));
  birds.forEach((b, i) => { if (empty[i]) { b.feat = 'plain'; empty[i].feat = 'pigeon'; } });
  S.log += ' Pigeons shuffle ledges.';
}
function rivalClaim() {
  if (S.bellSkip) { S.bellSkip = false; S.log += ' The brass bell startles the rival — he skips!'; return; }
  planIntent();
  if (!S.intent) return;
  const { cat, tile } = S.intent;
  tile.cat = cat; tile.owner = 'rival';
  S.rivalHand = S.rivalHand.filter(c => c !== cat);
  S.rivalHand.push(drawCard());
  S.rivalPlaced++;
  S.log += ` Rival seats ${cat.name} on his marked ledge.`;
}
function endNight() {
  if (S.nightScore < target()) {
    S.mode = 'lose';
    S.log = `Dawn breaks at ${S.nightScore}/${target()} pts this night. The tomcat keeps the roof.`;
    return;
  }
  if (S.night >= 6) { S.mode = 'win'; S.log = 'Six nights, one roof — every cat seated. The roof is yours.'; return; }
  S.mode = 'draft';
  S.draft = shuffle(TREATS).slice(0, 3);
  S.log = `Night ${S.night} won! Choose a treat before dawn.`;
}
function chooseTreat(tr) {
  if (tr.id === 'pot') S.pots = Math.min(5, S.pots + 1);
  if (tr.id === 'milk') S.score += 25;
  if (tr.id === 'yarn') { S.hand = []; while (S.hand.length < 5) S.hand.push(drawCard()); }
  if (tr.id === 'bell') S.bellSkip = true;
  if (tr.id === 'fish2') { S.score += 15; const f = S.deck.find(c => c.demands.some(d => d.id === 'fish')); if (f) { S.deck = S.deck.filter(c => c !== f); S.hand[0] = f; } }
  if (tr.id === 'blanket') S.score += 10 * S.board.filter(t => t.owner === 'you' && t.cat.demands.some(d => d.id === 'warm')).length;
  S.night++; S.mode = 'play'; startNight();
}

// ---------- drawing ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, color, align = 'left', weight = '700') {
  ctx.fillStyle = color; ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(str, x, y);
}
function drawCat(cx, cy, s, cat, happy = true) {
  const c = cat.coat;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  // tail
  ctx.strokeStyle = c.dark; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(26, 22); ctx.quadraticCurveTo(48, 18, 44, -14); ctx.stroke();
  // body (sitting loaf)
  ctx.fillStyle = c.body;
  ctx.beginPath(); ctx.ellipse(0, 16, 34, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = c.belly;
  ctx.beginPath(); ctx.ellipse(0, 24, 18, 15, 0, 0, Math.PI * 2); ctx.fill();
  if (cat.stripes) {
    ctx.strokeStyle = c.dark; ctx.lineWidth = 4;
    for (let i = 0; i < cat.stripes + 1; i++) {
      ctx.beginPath(); ctx.moveTo(-24 + i * 14, -2); ctx.lineTo(-20 + i * 14, 12); ctx.stroke();
    }
  }
  // ears + head
  ctx.fillStyle = c.body;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(dir * 20, -28); ctx.lineTo(dir * 26, -52); ctx.lineTo(dir * 4, -40);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7c8c8';
    ctx.beginPath();
    ctx.moveTo(dir * 17, -33); ctx.lineTo(dir * 21, -46); ctx.lineTo(dir * 9, -39);
    ctx.closePath(); ctx.fill(); ctx.fillStyle = c.body;
  }
  ctx.beginPath(); ctx.arc(0, -22, 27, 0, Math.PI * 2); ctx.fill();
  // face
  ctx.strokeStyle = '#22223b'; ctx.lineWidth = 3;
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    if (happy) ctx.arc(dir * 10, -24, 5, Math.PI * 1.1, Math.PI * 1.9);
    else { ctx.moveTo(dir * 10 - 4, -26); ctx.lineTo(dir * 10 + 4, -22); }
    ctx.stroke();
  }
  ctx.fillStyle = '#e88ca0';
  ctx.beginPath(); ctx.moveTo(-3, -16); ctx.lineTo(3, -16); ctx.lineTo(0, -12); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(34,34,59,.55)'; ctx.lineWidth = 1.6;
  for (const dir of [-1, 1]) for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(dir * 14, -14 + i * 4); ctx.lineTo(dir * 34, -18 + i * 6); ctx.stroke();
  }
  // paws
  ctx.fillStyle = c.body;
  for (const dir of [-1, 1]) { ctx.beginPath(); ctx.ellipse(dir * 16, 40, 11, 6, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}
const FEAT = {
  warm:   { bg:'#5b3a4a', label:'♨ WARM',   col:'#ffb4a2' },
  moon:   { bg:'#3d4a7a', label:'☾ MOON',   col:'#ffe9a8' },
  fish:   { bg:'#2f5d62', label:'🐟 FISH',  col:'#b8f1e0' },
  pigeon: { bg:'#4a4e69', label:'🕊 PIGEON',col:'#cfd2e8' },
  pot:    { bg:'#5d4a3a', label:'🪴 POT',   col:'#ffd6a5' },
  plain:  { bg:'#33395e', label:'ledge',    col:'#8d93b8' },
};
const BX = 36, BY = 92, TW = 132, TH = 112, GAP = 8;
function tileRect(t) { return { x: BX + t.x * (TW + GAP), y: BY + t.y * (TH + GAP), w: TW, h: TH }; }

function draw() {
  // sky
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#141b36'); g.addColorStop(0.6, '#27315e'); g.addColorStop(1, '#3d3a63');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const starRng = mulberry(99);
  ctx.fillStyle = 'rgba(255,244,214,.85)';
  for (let i = 0; i < 110; i++) { const x = starRng() * W, y = starRng() * 560, r = starRng() * 1.8 + 0.4; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  // moon + beam
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(1188, 74, 40, 0, 7); ctx.fill();
  ctx.fillStyle = '#27315e'; ctx.beginPath(); ctx.arc(1206, 62, 34, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,233,168,.10)';
  ctx.beginPath(); ctx.moveTo(1150, 96); ctx.lineTo(1216, 96); ctx.lineTo(900, 580); ctx.lineTo(560, 580); ctx.closePath(); ctx.fill();
  // skyline silhouette
  ctx.fillStyle = '#10142a';
  const sky = [0,120,210,300,430,540,650,760,880,990,1100,1200];
  sky.forEach((x, i) => { const h = 60 + ((i * 47) % 90); ctx.fillRect(x, 584 - h, 118, h); });
  ctx.fillStyle = 'rgba(255,214,165,.8)';
  const winRng = mulberry(7);
  for (let i = 0; i < 60; i++) ctx.fillRect(winRng() * W, 470 + winRng() * 100, 5, 7);

  // HUD
  text('NINE LIVES, ONE ROOF', 36, 34, 30, '#ffe9a8');
  text('every card is a cat that will only sit where it wants', 38, 62, 15, '#cfd2e8', 'left', '400');
  const hud = `Night ${S.night}/6 · ${ROOFTOPS[S.night - 1]}   Night score ${S.nightScore}/${target()} · Total ${S.score}   Pots ${'🪴'.repeat(Math.max(0, S.pots))}   Seated ${S.placed}/8`;
  rr(560, 14, 560, 40, 12); ctx.fillStyle = 'rgba(16,20,42,.82)'; ctx.fill();
  text(hud, 840, 35, 17, '#f4f1de', 'center');

  // board
  for (const t of S.board) {
    const r = tileRect(t), f = FEAT[t.feat];
    rr(r.x, r.y, r.w, r.h, 14); ctx.fillStyle = f.bg; ctx.fill();
    ctx.strokeStyle = 'rgba(244,241,222,.22)'; ctx.lineWidth = 2; ctx.stroke();
    // roof shingles
    ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(r.x + 6, r.y + i * 26); ctx.lineTo(r.x + r.w - 6, r.y + i * 26); ctx.stroke(); }
    if (t.feat === 'warm') { ctx.fillStyle = '#7a4a3a'; ctx.fillRect(r.x + r.w - 34, r.y + 8, 22, 34); ctx.fillStyle = 'rgba(255,180,162,.75)'; ctx.beginPath(); ctx.arc(r.x + r.w - 23, r.y + 2, 7, 0, 7); ctx.fill(); }
    if (t.feat === 'pot' && !t.potGone) text('🪴', r.x + r.w - 20, r.y + 22, 24, '#fff', 'center');
    if (t.feat === 'pigeon' && !t.cat) text('🕊', r.x + r.w / 2, r.y + 46, 34, '#fff', 'center');
    if (t.feat === 'fish') text('🐟', r.x + r.w - 20, r.y + 22, 20, '#fff', 'center');
    text(f.label, r.x + 10, r.y + 16, 12, f.col);
    if (S.intent && S.intent.tile === t && !t.cat && S.mode === 'play') {
      ctx.strokeStyle = '#e88ca0'; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
      rr(r.x + 3, r.y + 3, r.w - 6, r.h - 6, 12); ctx.stroke(); ctx.setLineDash([]);
      text('RIVAL WANTS THIS', r.x + r.w / 2, r.y + r.h - 14, 11, '#ffb4c8', 'center');
    }
    if (t.cat) {
      drawCat(r.x + r.w / 2, r.y + 58, 0.78, t.cat, t.owner === 'you');
      text(t.cat.name, r.x + r.w / 2, r.y + r.h - 12, 12, t.owner === 'you' ? '#ffe9a8' : '#ffb4c8', 'center');
    }
  }
  // cursor
  if (S.mode === 'play') {
    const r = tileRect(tileAt(S.cursor.x, S.cursor.y));
    ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 3; rr(r.x - 3, r.y - 3, r.w + 6, r.h + 6, 16); ctx.stroke();
  }

  // rival panel
  const px = 896, py = 92, pw = 348, ph = 472;
  rr(px, py, pw, ph, 18); ctx.fillStyle = 'rgba(16,20,42,.88)'; ctx.fill();
  ctx.strokeStyle = 'rgba(232,140,160,.5)'; ctx.lineWidth = 2; ctx.stroke();
  text('THE RIVAL TOMCAT', px + pw / 2, py + 30, 20, '#ffb4c8', 'center');
  ctx.fillStyle = 'rgba(255,233,168,.16)'; ctx.beginPath(); ctx.arc(px + pw / 2, py + 104, 62, 0, 7); ctx.fill();
  if (S.rivalHand[0]) drawCat(px + pw / 2, py + 108, 1.05, S.rivalHand[0], false);
  text(S.intent ? `He will seat ${S.intent.cat.name} on the marked ledge.` : 'He is watching.', px + pw / 2, py + 178, 15, '#f4f1de', 'center', '400');
  text('His hand (face up):', px + 24, py + 212, 14, '#cfd2e8');
  S.rivalHand.forEach((cat, i) => {
    const x = px + 24 + i * 104;
    rr(x, py + 228, 96, 118, 12); ctx.fillStyle = '#2a2140'; ctx.fill();
    ctx.strokeStyle = S.intent && S.intent.cat === cat ? '#e88ca0' : 'rgba(244,241,222,.25)';
    ctx.lineWidth = S.intent && S.intent.cat === cat ? 3 : 1.5; ctx.stroke();
    drawCat(x + 48, py + 278, 0.52, cat, false);
    text(cat.name, x + 48, py + 316, 12, '#f4f1de', 'center');
    text(cat.demands.map(d => d.label).join('+'), x + 48, py + 334, 10, '#ffb4c8', 'center');
  });
  text('HOW TO PLAY', px + 24, py + 372, 15, '#ffe9a8');
  const rules = ['1. Click a cat card, then a ledge.', '2. Meet BOTH demands: +16 bonus.', '3. Meet NONE: a flowerpot falls.', '4. Rival claims after every 2 cats.', '5. Seat 8 cats, hit the score target.'];
  rules.forEach((s, i) => text(s, px + 24, py + 396 + i * 17, 13.5, '#cfd2e8', 'left', '400'));

  // log line
  rr(36, 584, 1208, 34, 10); ctx.fillStyle = 'rgba(16,20,42,.85)'; ctx.fill();
  text(S.log, 640, 602, 16, '#ffe9a8', 'center', '400');
  statusEl.textContent = S.log;

  // hand
  S.hand.forEach((cat, i) => {
    const x = 96 + i * 228, y = 634, w = 204, h = 204;
    const sel = i === S.selected && S.mode === 'play';
    rr(x, y - (sel ? 14 : 0), w, h, 18);
    ctx.fillStyle = sel ? '#fff3d6' : '#f4f1de'; ctx.fill();
    ctx.strokeStyle = sel ? '#f2a65a' : '#9a8c98'; ctx.lineWidth = sel ? 5 : 2; ctx.stroke();
    text(`${i + 1}`, x + 18, y + 20 - (sel ? 14 : 0), 15, '#9a7b74', 'center');
    text(`${cat.points} pts`, x + w - 34, y + 20 - (sel ? 14 : 0), 14, '#5d4a3a', 'center');
    drawCat(x + w / 2, y + 82 - (sel ? 14 : 0), 0.92, cat, true);
    text(cat.name.toUpperCase(), x + w / 2, y + 140 - (sel ? 14 : 0), 17, '#22223b', 'center');
    cat.demands.forEach((d, j) => {
      const dx = x + 18 + j * 92;
      rr(dx, y + 156 - (sel ? 14 : 0), 84, 34, 9); ctx.fillStyle = '#27315e'; ctx.fill();
      text(`${d.icon} ${d.label}`, dx + 42, y + 173 - (sel ? 14 : 0), 12.5, '#ffe9a8', 'center');
    });
  });
  text('72 cats · 12 demands · 9 rooftops · 36 ledges · 8 pigeon flocks · 6 nights', 640, 848, 13, 'rgba(207,210,232,.75)', 'center', '400');

  if (S.mode === 'draft') drawDraft();
  if (S.mode === 'win' || S.mode === 'lose') drawEnd();
}
function drawDraft() {
  ctx.fillStyle = 'rgba(10,12,28,.78)'; ctx.fillRect(0, 0, W, H);
  text(`NIGHT ${S.night} WON — CHOOSE A TREAT`, 640, 190, 38, '#ffe9a8', 'center');
  S.draft.forEach((tr, i) => {
    const x = 190 + i * 310, y = 270, w = 280, h = 300;
    rr(x, y, w, h, 20); ctx.fillStyle = '#f4f1de'; ctx.fill();
    ctx.strokeStyle = '#f2a65a'; ctx.lineWidth = 4; ctx.stroke();
    text(['🪴','🥛','🧶','🔔','🐟','🧣'][TREATS.indexOf(tr)], x + w / 2, y + 74, 56, '#22223b', 'center');
    text(tr.title.toUpperCase(), x + w / 2, y + 150, 21, '#22223b', 'center');
    wrap(tr.text, x + w / 2, y + 196, 230, 16, '#4a4e69');
    text(`press ${i + 1}`, x + w / 2, y + h - 30, 14, '#9a7b74', 'center', '400');
  });
}
function wrap(str, cx, y, maxW, size, color) {
  ctx.font = `400 ${size}px Georgia, serif`;
  const words = str.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW) { text(line, cx, yy, size, color, 'center', '400'); yy += size + 6; line = ''; }
    line += w + ' ';
  }
  text(line.trim(), cx, yy, size, color, 'center', '400');
}
function drawEnd() {
  ctx.fillStyle = 'rgba(10,12,28,.72)'; ctx.fillRect(0, 0, W, H);
  const win = S.mode === 'win';
  text(win ? 'THE ROOF IS YOURS' : 'THE TOMCAT KEEPS THE ROOF', 640, 250, 46, win ? '#ffe9a8' : '#ffb4c8', 'center');
  const hero = S.hand.find(c => c.coat.name === 'ginger' || c.coat.name === 'cream') || S.hand[0];
  if (hero) drawCat(640, 390, 1.7, hero, win);
  text(`Final score ${S.score} · cats seated ${S.totalSeated} · perfect seats ${S.perfect} · pots left ${Math.max(0, S.pots)}`, 640, 520, 21, '#f4f1de', 'center', '400');
  wrap(S.log, 640, 562, 760, 18, '#cfd2e8');
  text('Click or press R to play again', 640, 640, 17, '#ffe9a8', 'center', '400');
}

// ---------- input ----------
function toGame(ev) {
  const r = canvas.getBoundingClientRect();
  return { x: (ev.clientX - r.left) * W / r.width, y: (ev.clientY - r.top) * H / r.height };
}
canvas.addEventListener('pointerdown', (ev) => {
  const p = toGame(ev);
  if (S.mode === 'win' || S.mode === 'lose') { newGame(); draw(); return; }
  if (S.mode === 'draft') {
    S.draft.forEach((tr, i) => {
      const x = 190 + i * 310;
      if (p.x > x && p.x < x + 280 && p.y > 270 && p.y < 570) chooseTreat(tr);
    });
    draw(); return;
  }
  for (let i = 0; i < S.hand.length; i++) {
    const x = 96 + i * 228;
    if (p.x > x && p.x < x + 204 && p.y > 620 && p.y < 845) { S.selected = i; draw(); return; }
  }
  for (const t of S.board) {
    const r = tileRect(t);
    if (p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h) {
      S.cursor = { x: t.x, y: t.y }; placeSelected(t); draw(); return;
    }
  }
});
addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (k === 'r' && (S.mode === 'win' || S.mode === 'lose')) newGame();
  else if (S.mode === 'draft' && ['1','2','3'].includes(k)) chooseTreat(S.draft[Number(k) - 1]);
  else if (S.mode === 'play') {
    if (['1','2','3','4','5'].includes(k)) S.selected = Math.min(Number(k) - 1, S.hand.length - 1);
    if (k === 'arrowleft') S.cursor.x = Math.max(0, S.cursor.x - 1);
    if (k === 'arrowright') S.cursor.x = Math.min(COLS - 1, S.cursor.x + 1);
    if (k === 'arrowup') S.cursor.y = Math.max(0, S.cursor.y - 1);
    if (k === 'arrowdown') S.cursor.y = Math.min(ROWS - 1, S.cursor.y + 1);
    if (k === 'enter' || k === ' ') placeSelected(tileAt(S.cursor.x, S.cursor.y));
  }
  draw();
});
function resize() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.width = Math.round(W * scale * devicePixelRatio);
  canvas.height = Math.round(H * scale * devicePixelRatio);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  draw();
}
addEventListener('resize', resize);

// ---------- shot presets (deterministic states for screenshots) ----------
function preset(kind) {
  newGame();
  const auto = (n) => {
    for (let i = 0; i < n && S.mode === 'play'; i++) {
      let best = null;
      S.hand.forEach((cat, hi) => S.board.filter(t => !t.cat).forEach(t => {
        const v = scorePlacement(cat, t).pts;
        if (!best || v > best.v) best = { hi, t, v };
      }));
      if (!best) break;
      S.selected = best.hi; placeSelected(best.t);
    }
  };
  if (kind === 'cover' || kind === 'play') { auto(6); S.log = 'Seat each cat where its two demands are met — the pink ledge is where the rival sits next.'; }
  if (kind === 'draft') { S.nightScore = target() + 30; S.score = S.nightScore; S.placed = 7; auto(1); if (S.mode === 'play') { S.placed = 8; endNight(); } }
  if (kind === 'win') { auto(6); S.night = 6; S.score = 812; S.totalSeated = 48; S.perfect = 19; S.mode = 'win'; S.log = 'Six nights, one roof — every cat seated where it wanted. The roof is yours.'; }
  if (kind === 'lose') { auto(5); S.pots = 0; S.mode = 'lose'; S.log = 'The last flowerpot shattered on the pavement below. The tomcat keeps the roof.'; }
}
if (SHOT) preset(SHOT); else newGame();
resize();

// Exposed for local deterministic validation only.
window.__nineLives = { get state() { return S; }, newGame, placeSelected, scorePlacement, chooseTreat };
