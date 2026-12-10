// 店铺流程：按手感挑货 → 装篮子 → 开捏（可以套不同的手作袋）→ 捏酥了返捏币
// 裂变：邀请链接 · 回礼 · 送好友一颗 · 发起挑战 · 晒战绩海报。没有服务器，账都记在这台手机的浏览器里
(function(){
const ITEMS = window.CP_ITEMS.filter(d => !d.bb), BB = window.CP_ITEMS.filter(d => d.bb), {   // bb = 盲盒限定款：不上货架，只有开盲盒才有
   Stage, Snd, drawThumb: drawNow, thumb, MAT, GEST, CORE, MAT_CORE, FILL, BAGS, mixOf, hash, LV } = window.CP;
const coreOf = d => CORE[d.core || MAT_CORE[d.mat]], fillOf = d => d.fill ? (d.fill.label ? Object.assign({}, FILL[d.fill.kind], { label: d.fill.label }) : FILL[d.fill.kind]) : null;
// 缩略图要现场渲染，一帧只画一张，免得一打开页面卡住
const thumbQ = []; let thumbBusy = false;
// first = 弹窗里正看着的，插队先画
function drawThumb(cv, def, first){ thumbQ[first ? 'unshift' : 'push']([cv, def]); if (!thumbBusy){ thumbBusy = true; requestAnimationFrame(pumpThumbs); } }
function pumpThumbs(){ const t0 = performance.now(); while (thumbQ.length && performance.now() - t0 < 12){ const [cv, def] = thumbQ.shift(); if (cv.isConnected) drawNow(cv, def); }
  if (thumbQ.length) requestAnimationFrame(pumpThumbs); else thumbBusy = false; }
const $ = id => document.getElementById(id);
const DIY = window.CP_DIY, MAKER = window.CP_MAKER;
const baseById = Object.fromEntries(window.CP_ITEMS.map(d => [d.id, d]));
// 自己做的捏捏 id 就是配方（dy_…），不在货架上；用到的时候现场做成一颗货品，别的流程（队列、托盘、送礼、挑战）都不用改
const byId = new Proxy(baseById, { get: (t, k) => typeof k !== 'string' ? t[k] : (k in t ? t[k] : (k.slice(0, 3) === 'dy_' ? DIY.def(k) : undefined)) });
for (const [o, n] of Object.entries(window.CP_ALIAS || {})) if (!baseById[o] && baseById[n]) baseById[o] = baseById[n]; // 下架的旧款换成新款（老链接、老篮子还能用）
const MIN_PRICE = Math.min(...ITEMS.map(d => d.price));
const MC = { dough:'#ffb547', mochi:'#ff9ec4', cloud:'#6cc0ff', crust:'#c27a3e', frost:'#2fd3ae', slime:'#8f6bff' };
const GI = {
  poke:'<circle cx="12" cy="12" r="3.4" fill="currentColor"/><circle cx="12" cy="12" r="7.6" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".45"/>',
  press:'<path d="M12 2.5v5.5M9.5 5.5L12 8l2.5-2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="12" cy="16" rx="8.5" ry="4.3" fill="currentColor"/>',
  pinch:'<circle cx="4.5" cy="12" r="2.6" fill="currentColor"/><circle cx="19.5" cy="12" r="2.6" fill="currentColor"/><path d="M8.3 12h2.6M9.6 10l1.8 2-1.8 2M15.7 12h-2.6M14.4 10l-1.8 2 1.8 2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  pull:'<circle cx="6.5" cy="12" r="3.1" fill="currentColor"/><path d="M11 12h9M17 9l3 3-3 3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  knead:'<path d="M18.5 12a6.5 6.5 0 1 1-1.9-4.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M17.2 3.6v4h-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
};
let gest = 'poke';
const KEY = 'cpnn-v2';
let S = { coins: 120, fan: 0, basket: {}, queue: [], qi: 0, bag: 'clear',
  bx: {}, bbDay: '', bbPity: 5, bbTk: 0, flow: { p: 0, boxDay: '', day: '', used: 0 }, wax: null, me: null, from: null, thanked: false, friends: [], used: [], share: { day: '', n: 0 }, giftDay: '', unlocked: [], played: 0, best: 0, ad: { day: '', n: 0 }, adLock: {}, sign: { c: 0, last: '' }, recipes: [], diyDay: '' };
let stage = null, run = { n: 0, coins: 0 }, gift = '', filter = 'all', inbox = null, lastRun = null, pv = null;

// ---- 小工具 ----
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clip = s => String(s || '').replace(/[<>&"'`\\\s]/g, '').slice(0, 8);
const rid = n => Array.from({ length: n }, () => '23456789abcdefghijkmnpqrstuvwxyz'[(Math.random() * 32) | 0]).join('');
const today = () => { const t = new Date(); return `${t.getFullYear()}-${t.getMonth() + 1}-${t.getDate()}`; };
const shareLeft = () => S.share.day === today() ? Math.max(0, 3 - S.share.n) : 3;
const giftFree = () => S.giftDay !== today();
// 每日签到：累计 7 天一轮，断了不清零（和小游戏同一张表，第 7 天网页版送 150）
const SIGN = [20, 30, 40, 50, 60, 80, 150];
// 脆友福利：一次性送币，没有任何条件（不用分享、不用关注）。数额改这里；改成 0 就关掉
const FAN = 1000;
const fanOpen = () => !!FAN && !S.fan;
const signed = () => S.sign.last === today();
const coarse = () => matchMedia('(pointer:coarse)').matches;
const locked = d => !!d.lock && !S.unlocked.includes(d.id) && S.friends.length < d.lock.friends;
// 捏捏等级
const lvNow = () => LV.of(S.xp).lv;
const lvLocked = d => !!d.lv && lvNow() < d.lv;
const bagLocked = k => (BAGS[k].lv || 0) > lvNow();
const rewardText = r => [r.title ? `称号「${r.title}」` : '', r.items.length ? `解锁${r.items.map(d => `「${d.name}」`).join('')}` : '', ...r.perks.map(p => p[2]), `+${r.coins} 捏币`].filter(Boolean).join(' · ');
let toastT = 0;
// 用过了：捏过一下就算（只要按到过这一颗），完全捏碎也算
function gone(q){ return !!(q && (q.used || q.done)); }
function toast(msg){ const t = $('toast'); t.textContent = msg; t.hidden = false; t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => { t.classList.remove('show'); setTimeout(() => { t.hidden = true; }, 300); }, 2600); }

function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e){} }
function clean(){
  if (typeof S.coins !== 'number' || !isFinite(S.coins)) S.coins = 120;
  S.fan = S.fan ? 1 : 0;
  { const bx = {}; if (S.bx && typeof S.bx === 'object') for (const k in S.bx) if (byId[k] && !byId[k].diy && S.bx[k] > 0) bx[byId[k].id] = Math.min(99, (bx[byId[k].id] | 0) + (S.bx[k] | 0)); S.bx = bx; if (typeof S.bbDay !== 'string') S.bbDay = ''; }
  S.bbPity = typeof S.bbPity === 'number' && S.bbPity >= 0 ? Math.min(S.bbPity | 0, BB_PITY - 1) : 5; S.bbTk = Math.max(0, S.bbTk | 0);   // 保底进度、连着捏掉下来还没开的盲盒
  if (!S.flow || typeof S.flow !== 'object') S.flow = {}; S.flow = { p: Math.max(0, Math.min(FLOW_EVERY - 1, S.flow.p | 0)), boxDay: typeof S.flow.boxDay === 'string' ? S.flow.boxDay : '', day: typeof S.flow.day === 'string' ? S.flow.day : '', used: Math.max(0, S.flow.used | 0) };   // 连着捏：离下一个盲盒捏了几颗、今天用掉几颗免费的
  S.wax = S.wax && typeof S.wax === 'object' && byId[S.wax.id] && !byId[S.wax.id].bb && !byId[S.wax.id].diy ? { id: byId[S.wax.id].id, rare: !!S.wax.rare } : null;   // 付了钱还没拆开的那颗蜡壳
  if (!S.sign || typeof S.sign !== 'object' || !(S.sign.c >= 0)) S.sign = { c: 0, last: '' };
  const b = {}; for (const k in S.basket || {}) if (byId[k] && S.basket[k] > 0) b[byId[k].id] = Math.min(9, (b[byId[k].id] || 0) + (S.basket[k] | 0)); S.basket = b;
  S.queue = Array.isArray(S.queue) ? S.queue.filter(q => q && byId[q.id]) : []; S.qi = Math.max(0, Math.min(S.qi | 0, S.queue.length - 1));
  if (S.queue.length && S.queue.every(gone)){ S.queue = []; S.qi = 0; }
  if (!BAGS[S.bag]) S.bag = 'clear';
  if (!S.me || !/^[0-9a-z]{6}$/.test(S.me.id || '')) S.me = { id: rid(6), name: '捏友' + (1000 + ((Math.random() * 9000) | 0)) };
  S.me.name = clip(S.me.name) || '捏友';
  if (!S.from || typeof S.from.id !== 'string') S.from = null; else S.from.name = clip(S.from.name) || '好友';
  S.friends = Array.isArray(S.friends) ? S.friends.filter(f => f && typeof f.id === 'string').map(f => ({ id: f.id, name: clip(f.name) || '好友' })).slice(-60) : [];
  S.used = Array.isArray(S.used) ? S.used.filter(u => typeof u === 'string').slice(-200) : [];
  if (!S.share || typeof S.share !== 'object') S.share = { day: '', n: 0 };
  S.unlocked = Array.isArray(S.unlocked) ? S.unlocked.filter(id => byId[id]).map(id => byId[id].id) : [];
  if (!S.ad || typeof S.ad !== 'object' || typeof S.ad.day !== 'string') S.ad = { day: '', n: 0 }; S.ad.n = S.ad.n | 0;
  const al = {}; if (S.adLock && typeof S.adLock === 'object') for (const k in S.adLock) if (byId[k] && byId[k].lock) al[byId[k].id] = S.adLock[k] | 0; S.adLock = al;
  S.met = Array.isArray(S.met) ? S.met.filter(id => byId[id]).map(id => byId[id].id).slice(-300) : [];
  S.recipes = Array.isArray(S.recipes) ? S.recipes.filter(id => typeof id === 'string' && DIY.parse(id)).slice(0, 12) : []; if (typeof S.diyDay !== 'string') S.diyDay = '';
  S.played = S.played | 0; LV.init(S); if ((BAGS[S.bag].lv || 0) > LV.of(S.xp).lv) S.bag = 'clear'; S.best = S.best | 0; S.thanked = !!S.thanked; if (typeof S.giftDay !== 'string') S.giftDay = ''; }
const cost = () => Object.entries(S.basket).reduce((s, [k, n]) => s + byId[k].price * n, 0);
const count = () => Object.values(S.basket).reduce((s, n) => s + n, 0);
const left = () => S.queue.filter(q => !gone(q)).length;
const bars = n => [1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('');
const matTag = d => `<span class="mtag"><i class="mdot" style="--mc:${MC[d.mat]}"></i>${MAT[d.mat].label}</span>`;

function coinsUI(){ bbUI(); $('coinChip').textContent = S.coins; $('coinBtn').classList.toggle('dot', !signed() || fanOpen()); $('fanCard').hidden = !fanOpen(); $('fanBlk').hidden = !fanOpen(); }
function lvUI(){ const o = LV.of(S.xp);
  $('lvNum').innerHTML = `<small>Lv</small>${o.lv}`; $('lvTitle').textContent = LV.title(o.lv); $('lvXp').textContent = `${o.cur} / ${o.need} 经验`;
  $('lvFill').style.width = (o.pct * 100).toFixed(1) + '%'; $('lvNext').textContent = `升到 Lv.${o.lv + 1}：${rewardText(LV.rewards(o.lv + 1, ITEMS))}`; }
function openLv(){ const o = LV.of(S.xp), l0 = Math.max(2, o.lv - 1), l1 = Math.max(l0 + 7, 10), rows = [];
  for (let l = l0; l <= l1; l++) rows.push(`<li class="${o.lv >= l ? 'got' : ''}${l === o.lv + 1 ? ' next' : ''}"><span class="lvn num">Lv.${l}</span><span>${esc(rewardText(LV.rewards(l, ITEMS)))}</span>${o.lv >= l ? CHECK_I : ''}</li>`);
  $('lvHead').textContent = `Lv.${o.lv} ${LV.title(o.lv)} · ${o.cur} / ${o.need} 经验`; $('lvRoad').innerHTML = rows.join(''); openModal('lvM'); }
const CHECK_I = '<svg class="ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// ---- 裂变链接：邀请 / 回礼 / 送一颗 / 挑战。带个短签名，手改链接里的数字就不认 ----
const SALT = 'cpnn·捏一下';
const sig = (...a) => hash(SALT + a.join('.')).toString(36).slice(-5);
const PUBLIC = 'https://wwj0701.github.io/cuipi-nienie/';
// 放在自己的网址上（github.io、国内托管、自己买的域名）链接就指向当前网址；嵌在 Claude 预览窗口里（iframe）或本地文件打开时指向公开网址
const OWN_SITE = /^https?:$/.test(location.protocol) && (/github\.io$|^localhost$|^127\.0\.0\.1$/.test(location.hostname) || window.top === window.self);
const BASE = OWN_SITE ? location.origin + location.pathname : PUBLIC;
const link = (k, parts) => `${BASE}?${k}=${parts.map(encodeURIComponent).join('.')}&n=${encodeURIComponent(S.me.name)}`;
const L = {
  invite: () => link('i', [S.me.id]),
  thank: () => link('t', [S.from.id, S.me.id, sig('t', S.from.id, S.me.id)]),
  gift: id => { const nc = rid(4); return link('g', [id, S.me.id, nc, sig('g', id, S.me.id, nc)]); },
  stock: id => { const nc = rid(4); return link('s', [id, S.me.id, nc, sig('s', id, S.me.id, nc)]); },
  recipe: id => { const s = sig('r', id, S.me.id); return link('r', [id, S.me.id, s]); },
  dare: (id, c, s) => link('c', [id, S.me.id, c, s, sig('c', id, S.me.id, c, s)])
};
// 别人发来的链接：新朋友送 60，记下是谁邀请的；礼物和挑战直接放进待捏
function readLink(fresh){
  let q; try { q = new URLSearchParams(location.search); } catch (e){ return; }
  const key = ['i', 't', 'g', 'c', 'r', 's'].find(k => q.has(k)); if (!key) return;
  try { history.replaceState(null, '', location.pathname + location.hash); } catch (e){}
  const nm = clip(q.get('n')) || '一位捏友', p = String(q.get(key)).split('.');
  const welcome = id => { if (!fresh || S.from || !id || id === S.me.id) return false; S.from = { id, name: nm }; S.coins += 60; return true; };
  const hi = w => w ? '，新朋友先送你 60 捏币' : '';
  let m = null;
  if (key === 'i'){ const [id] = p;
    if (id === S.me.id) m = { t: '这是你自己的邀请链接，发给好友吧。', act: '去邀请', go: 'earn' };
    else { const w = welcome(id); m = { t: `${nm} 邀请你来捏脆皮${hi(w)}！`, act: '去挑一颗', go: 'shop', coin: w }; } }
  else if (key === 't'){ const [a, b, s] = p;
    if (s !== sig('t', a, b)) m = { t: '这条回礼链接不完整，让好友重新发一次吧。' };
    else if (a === S.me.id){
      if (S.friends.some(f => f.id === b)) m = { t: `${nm} 的回礼你已经领过啦。`, act: '再邀一位', go: 'earn' };
      else { const was = ITEMS.filter(locked); S.friends.push({ id: b, name: nm }); S.coins += 40; const opened = was.filter(d => !locked(d));
        m = { t: `${nm} 来捏过啦，回礼 +40 捏币${opened.length ? `，还解锁了隐藏款「${opened.map(d => d.name).join('」「')}」` : ''}！`, act: opened.length ? '去捏隐藏款' : '再邀一位', go: opened.length ? 'shop' : 'earn', coin: true }; } }
    else if (b === S.me.id) m = { t: '这是你发出去的回礼链接，要邀请你的那位好友点开才算。' };
    else { const w = welcome(b); m = w ? { t: `${nm} 邀请你来捏脆皮${hi(w)}！`, act: '去挑一颗', go: 'shop', coin: true }
                                   : { t: `这是 ${nm} 发来的回礼。要在你当初发邀请的那个浏览器里打开才能领到（换了手机或浏览器就认不出你）。` }; } }
  else if (key === 'g'){ const [id, from, nc, s] = p, d = byId[id];
    if (!d || s !== sig('g', id, from, nc)) m = { t: '这份礼物的链接不完整，让好友重新发一次吧。' };
    else if (from === S.me.id) m = { t: '这是你送出去的礼物，发给好友才能拆。' };
    else if (S.used.includes('g' + nc)) m = { t: `${nm} 送的「${d.name}」已经拆过啦。` };
    else { S.used.push('g' + nc); const w = welcome(from); S.queue.push({ id, done: false, gift: nm });
      m = { t: `${nm} 送你一颗「${d.name}」${hi(w)}！`, act: '现在捏', go: S.queue.length - 1, coin: w }; } }
  else if (key === 's'){ const [id, from, nc, s] = p, d = byId[id];   // 好友从收纳盒里送来的：收下就放进我的收纳盒
    if (!d || d.diy || s !== sig('s', id, from, nc)) m = { t: '这份礼物的链接不完整，让好友重新发一次吧。' };
    else if (from === S.me.id) m = { t: '这是你送出去的礼物，发给好友才能拆。' };
    else if (S.used.includes('s' + nc)) m = { t: `${nm} 送的「${d.name}」已经收过啦。` };
    else if (stockLeft() < 1) m = { t: '收纳盒满了，先捏几颗再来点开这条链接。' };
    else { S.used.push('s' + nc); const w = welcome(from); stockAdd(d.id, 1); if (d.bb && !S.unlocked.includes(d.id)) S.unlocked.push(d.id);
      m = { t: `${nm} 送你一颗「${d.name}」，已经放进你的收纳盒${hi(w)}！`, act: '去收纳盒', go: 'stock', coin: w }; } }
  else if (key === 'r'){ const [id, from, s] = p, R = DIY.parse(id);
    if (!R || s !== sig('r', id, from)) m = { t: '这份配方的链接不完整，让好友重新发一次吧。' };
    else if (from === S.me.id) m = { t: '这是你分享出去的配方，发给好友，Ta 点开就能买同款。' };
    else { const w = welcome(from), d = DIY.def(id); m = { t: `${nm} 分享了一颗「${d.name}」（${d.price} 币）${hi(w)}，要买一颗同款吗？`, act: '买同款', go: 'recipe', recipe: id, nm, coin: w }; } }
  else if (key === 'c'){ const [id, from, c, sec, s] = p, d = byId[id];
    if (!d || s !== sig('c', id, from, c, sec)) m = { t: '这条挑战链接不完整，让好友重新发一次吧。' };
    else if (from === S.me.id) m = { t: '这是你发起的挑战，发给好友试试。' };
    else if (S.used.includes('c' + s)) m = { t: `${nm} 的这个挑战你已经接过了。` };
    else { S.used.push('c' + s); const w = welcome(from); S.queue.push({ id, done: false, ch: { n: nm, c: c | 0, s: sec | 0 } });
      m = { t: `${nm} 捏「${d.name}」打出了连击 ×${c | 0}${hi(w)}。你能超过 Ta 吗？`, act: '接受挑战', go: S.queue.length - 1, coin: w }; } }
  inbox = m; }
function renderInbox(){ const b = $('inbox'); if (!inbox){ b.hidden = true; return; }
  b.hidden = false; $('inboxText').textContent = inbox.t; const k = $('inboxBtn'); k.hidden = !inbox.act; k.textContent = inbox.act || ''; }
function inboxGo(){ const m = inbox; inbox = null; renderInbox(); if (!m) return; Snd.init();
  if (typeof m.go === 'number') openStage(m.go); else if (m.go === 'recipe'){ const R = DIY.parse(m.recipe); if (R) MAKER.open({ R, view: 'confirm', edit: true, shared: m.nm || '好友' }); } else if (m.go === 'earn') openEarn(); else if (m.go === 'stock') openStock(); else $('seg').scrollIntoView({ behavior: 'smooth', block: 'start' }); }

// ---- 分享：能调系统分享就调，不能就复制链接 ----
function legacyCopy(s){ const t = document.createElement('textarea'); t.value = s; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e){} t.remove(); return ok; }
function copyText(s){ if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(s).then(() => true, () => legacyCopy(s)); return Promise.resolve(legacyCopy(s)); }
function sendLink(text, url, done){
  const copy = () => copyText(`${text}${url}`).then(ok => { if (ok) toast('链接已复制，去微信粘贴发给好友'); else showLink(text + url); done(true); });
  if (navigator.share && coarse()){ navigator.share({ title: '脆皮捏捏铺', text, url }).then(() => done(true), e => { if (e && e.name === 'AbortError') done(false); else copy(); }); return; }
  copy(); }
function showLink(text){ $('linkTa').value = text; openModal('linkM'); setTimeout(() => { try { $('linkTa').select(); } catch (e){} }, 60); }

// ---- 海报：捏完的样子 + 战绩 + 二维码，扫码就能来 ----
function rr(g, x, y, w, h, r){ g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// 中文断行：标点不放行首，「（ 不留行尾
const NO_START = '，。！？、；：」』）”’…', NO_END = '「『（“‘';
function wrap(g, s, w){ const out = []; let line = '';
  for (const ch of s){ if (g.measureText(line + ch).width > w && line){
      if (line.length > 1 && (NO_START.includes(ch) || NO_END.includes(line.slice(-1)))){ out.push(line.slice(0, -1)); line = line.slice(-1) + ch; }
      else { out.push(line); line = ch; } }
    else line += ch; }
  if (line) out.push(line); return out; }
function poster({ d, st, img, imgs, url, head, sub, tags }){
  const W = 1080, H = 1440, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const F = '"Noto Sans SC","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif', NUM = `"Nunito",${F}`, tint = d ? d.tint : '#ffe3ea';
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, tint); bg.addColorStop(1, '#fff4f7'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  rr(g, 48, 48, W - 96, H - 96, 56); g.fillStyle = '#fff'; g.fill();
  g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillStyle = '#ff4f7b'; g.font = `900 34px ${F}`; g.fillText('脆皮捏捏铺', 104, 134);
  g.textAlign = 'right'; g.fillStyle = '#6e6e73'; g.font = `500 28px ${F}`; g.fillText(`Lv.${lvNow()} ${LV.title(lvNow())} · ${S.me.name}`, W - 104, 134);
  // 标题自带断行（\n），太长就把字缩小，最多两行
  g.textAlign = 'left'; g.fillStyle = '#1d1d1f'; let fs = 64, lines;
  do { g.font = `900 ${fs}px ${F}`; lines = head.split('\n').flatMap(seg => wrap(g, seg, W - 208)); fs -= 4; } while (lines.length > 2 && fs >= 44);
  lines = lines.slice(0, 2);
  lines.forEach((l, i) => g.fillText(l, 104, 226 + i * 78));
  const box = 600, top = 226 + lines.length * 78 - 18 + (lines.length < 2 ? 30 : 0), bx = (W - box) / 2;
  const glow = g.createRadialGradient(W / 2, top + box / 2, 20, W / 2, top + box / 2, box * 0.5); glow.addColorStop(0, '#ffffff'); glow.addColorStop(1, tint);
  g.fillStyle = glow; g.beginPath(); g.arc(W / 2, top + box / 2, box * 0.47, 0, Math.PI * 2); g.fill();
  if (img){ // 边缘柔化：袋子的直边、画面四角都淡出去
    const t = document.createElement('canvas'); t.width = t.height = box; const tg = t.getContext('2d'); tg.drawImage(img, 0, 0, box, box);
    const fade = tg.createRadialGradient(box / 2, box / 2, box * 0.4, box / 2, box / 2, box * 0.5); fade.addColorStop(0, '#000'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    tg.globalCompositeOperation = 'destination-in'; tg.fillStyle = fade; tg.fillRect(0, 0, box, box); g.drawImage(t, bx, top); }
  else if (imgs) imgs.slice(0, 4).forEach((m, i) => { const s = box * 0.52; g.drawImage(m, bx + (i % 2) * (box - s), top + ((i / 2) | 0) * (box - s), s, s); });
  const chips = st ? [`${st.cracks} 道裂纹`, `连击 ×${st.combo}`, st.popped && st.fill ? `爆出${st.fill}` : null, st.beads ? `蹦出 ${st.beads} 颗` : null, `${st.secs} 秒`].filter(Boolean) : tags;
  if (chips && chips.length){
    g.font = `800 30px ${NUM}`; const pad = 22, gap = 14, ws = chips.map(t => g.measureText(t).width + pad * 2), tw = ws.reduce((a, b) => a + b, 0) + gap * (chips.length - 1);
    let x = (W - Math.min(tw, W - 160)) / 2; const y = top + box + 26, sc = Math.min(1, (W - 160) / tw);
    g.save(); g.translate(x, y); g.scale(sc, sc); x = 0;
    const hi = st ? 1 : 0; chips.forEach((t, i) => { rr(g, x, 0, ws[i], 58, 29); g.fillStyle = i === hi ? '#ff4f7b' : '#f2f2f5'; g.fill(); g.fillStyle = i === hi ? '#fff' : '#1d1d1f'; g.textAlign = 'center'; g.fillText(t, x + ws[i] / 2, 40); x += ws[i] + gap; });
    g.restore(); }
  const qs = 236, qy = H - 48 - 64 - qs; window.QR && QR.draw(g, url, 104, qy, qs);
  g.textAlign = 'left'; g.fillStyle = '#1d1d1f'; g.font = `900 54px ${F}`; g.fillText('扫码来捏', 380, qy + 74);
  g.fillStyle = '#ff4f7b'; g.font = `800 34px ${F}`; wrap(g, sub, W - 380 - 104).slice(0, 2).forEach((l, i) => g.fillText(l, 380, qy + 132 + i * 44));
  g.fillStyle = '#6e6e73'; g.font = `500 26px ${F}`; g.fillText('微信里长按识别 · 不用下载', 380, qy + qs - 12);
  return c; }
function dataFile(data){ const [h, b] = data.split(','), bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new File([u], '脆皮捏捏.jpg', { type: h.slice(5, h.indexOf(';')) }); }
function showPoster(cv, url, text, note){
  const data = cv.toDataURL('image/jpeg', 0.9); pv = { url, text, data };
  $('pvImg').src = data; $('pvSave').href = data; $('pvNote').textContent = note || '手机上长按图片，可以保存或者直接发给好友';
  $('pvShare').hidden = !(navigator.share && coarse()); $('pvSave').hidden = !OWN_SITE; openModal('poster'); }
function posterShare(){ if (!pv) return; let file = null; try { file = dataFile(pv.data); } catch (e){}
  const p = file && navigator.canShare && navigator.canShare({ files: [file] }) ? navigator.share({ files: [file], title: '脆皮捏捏铺', text: pv.text + pv.url }) : navigator.share({ title: '脆皮捏捏铺', text: pv.text, url: pv.url });
  p.catch(e => { if (!e || e.name !== 'AbortError') copyText(pv.text + pv.url).then(ok => ok && toast('链接已复制，去微信粘贴发给好友')); }); }
function shareBonus(){ if (!shareLeft()) return 0; const n = S.share.day === today() ? S.share.n : 0; S.share = { day: today(), n: n + 1 }; S.coins += 10; save(); coinsUI(); setTimeout(() => Snd.coin(), 200); return 10; }
function postRun(kind){ if (!lastRun) return; const { d, st } = lastRun, dare = kind === 'dare';
  const img = stage && stage.snapshot ? stage.snapshot(760) : null, url = dare ? L.dare(d.id, st.combo, st.secs) : L.invite();
  const head = dare ? `我捏「${d.name}」连击 ×${st.combo}\n你敢来挑战吗？` : `我把「${d.name}」\n捏得酥到掉渣！`;
  const cv = poster({ d, st, img: img || thumb(d), url, head, sub: dare ? '接受挑战 · 新朋友送 60 捏币' : '新朋友第一次来，送 60 捏币' });
  const bonus = shareBonus();
  showPoster(cv, url, dare ? `我捏「${d.name}」打出连击 ×${st.combo}，你来试试能不能超过我：` : `我在脆皮捏捏铺捏碎了一颗「${d.name}」，咔嚓声好上头！点开送你 60 捏币：`,
    bonus ? `晒图奖励 +10 捏币，今天还能领 ${shareLeft()} 次。手机上长按图片可以保存或发给好友` : ''); }
function invitePoster(){ const pick = [...ITEMS.filter(d => d.lock), ...ITEMS.filter(d => d.fill && !d.lock).sort(() => Math.random() - 0.5)].slice(0, 4);
  const cv = poster({ d: null, imgs: pick.map(thumb), url: L.invite(), head: '来捏脆皮！\n按下去，听它咔嚓。', sub: '新朋友第一次来，送 60 捏币',
    tags: [`${ITEMS.length} 款`, '会爆浆', '珍珠夹心', '闪粉', '珍珠岩'] });
  showPoster(cv, L.invite(), `${S.me.name} 请你来捏脆皮捏捏，咔嚓一声超解压！第一次来送 60 捏币：`, ''); }

// ---- 弹层 ----
let lastFocus = null;
function openModal(id){ lastFocus = document.activeElement; const m = $(id); m.hidden = false; const f = m.querySelector('[data-close]'); f && f.focus({ preventScroll: true }); }
function closeModal(id){ $(id).hidden = true; lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true }); if (MAKER.isOpen()) MAKER.refresh(); }
const openModals = () => [...document.querySelectorAll('.modal')].filter(m => !m.hidden);

// ---- 赚捏币面板 ----
function openEarn(){ renderEarn(); openModal('earn'); }
function renderEarn(){
  $('meName').value = S.me.name; $('earnCoins').textContent = S.coins;
  $('fanAmt').textContent = FAN; $('fanAmt2').textContent = FAN;
  { const on = signed(), v = SIGN[S.sign.c % 7];
    $('signNote').innerHTML = on ? `今天签过了，已经累计 <b>${S.sign.c}</b> 天。明天送 <b>${v}</b> 捏币。` : `今天是这一轮第 <b>${S.sign.c % 7 + 1}</b> 天，送 <b>${v}</b> 捏币。累计签满 7 天一轮，断了也不清零。`;
    $('signBtn').disabled = on; $('signBtn').textContent = on ? '明天再来' : `签到 +${v} 捏币`; }
  $('friendNote').innerHTML = S.friends.length ? `已经有 <b>${S.friends.length}</b> 位好友来捏过：${S.friends.slice(-8).map(f => `<span class="chip">${esc(f.name)}</span>`).join('')}`
    : '还没有好友来捏过。发个链接或者海报到群里试试。';
  $('adBlk').hidden = !AD.on;
  if (AD.on){ const n = adLeft(); $('adNote').innerHTML = `看完一段广告送 <b>${AD.coins}</b> 捏币。今天还能看 <b>${n}</b> 次${AD.demo ? '（现在是测试广告，不是真广告）' : ''}。`; $('adBtn').disabled = !n; $('adBtn').textContent = n ? `看广告 +${AD.coins} 捏币` : '明天再来'; }
  const lk = $('lockList'); lk.innerHTML = ITEMS.filter(d => d.lock).map(d => { const l = locked(d), have = Math.min(S.friends.length, d.lock.friends), na = adNeed(d), seen = Math.min(na, S.adLock[d.id] || 0);
    const how = `邀 ${d.lock.friends} 位好友（${have}/${d.lock.friends}）${na ? `、看 ${na} 次广告（${seen}/${na}）` : ''}，或者花 ${d.lock.coins} 捏币`;
    const pct = Math.max(have / d.lock.friends, na ? seen / na : 0) * 100;
    return `<div class="lk"><canvas></canvas><div class="lt"><b>${d.name}</b><small>${l ? how : '已解锁，货架上能买'}</small>
      ${l ? `<span class="bar"><i style="width:${pct}%"></i></span>` : ''}</div>
      ${l ? `<span class="lkb">${na ? `<button type="button" class="primary sm" data-ad="${d.id}" ${adLeft() ? '' : 'disabled'}>看广告 ${seen}/${na}</button>` : ''}<button type="button" class="ghost sm" data-buy="${d.id}" ${S.coins < d.lock.coins ? 'disabled' : ''}>${d.lock.coins} 币解锁</button></span>` : '<span class="okmark" aria-label="已解锁">✓</span>'}</div>`; }).join('');
  lk.querySelectorAll('canvas').forEach((cv, i) => drawThumb(cv, ITEMS.filter(d => d.lock)[i]));
  $('shareLeft').textContent = shareLeft(); $('giftNote').textContent = giftFree() ? '今天还能免费送 1 颗。' : '今天的免费名额用过了，再送要花那颗的价钱。'; }
// ---- 看广告：领捏币 / 攒隐藏款解锁次数（没配广告位就整块不出现）----
const AD = window.CPAds || { on: false };
const adLeft = () => AD.on ? Math.max(0, AD.daily - (S.ad.day === today() ? S.ad.n : 0)) : 0;
const adNeed = d => AD.on && d.lock && d.lock.ads ? d.lock.ads : 0;
let adBusy = false;
function watchAd(id){ if (!AD.on || adBusy) return; if (!adLeft()){ toast('今天的广告次数用完了，明天再来'); return; }
  const d = id ? byId[id] : null; if (d && !locked(d)) return; Snd.init(); Snd.click(); adBusy = true;
  AD.show(d ? `离解锁「${d.name}」近一步` : `领 ${AD.coins} 捏币`, (ok, msg) => { adBusy = false;
    if (!ok){ if (msg) toast(msg); return; }
    S.ad = { day: today(), n: (S.ad.day === today() ? S.ad.n : 0) + 1 };
    if (d){ const n = (S.adLock[d.id] || 0) + 1; S.adLock[d.id] = n;
      if (n >= adNeed(d)){ S.unlocked.push(d.id); toast(`「${d.name}」解锁了，去货架上找它`); } else toast(`再看 ${adNeed(d) - n} 次就解锁「${d.name}」`); }
    else { S.coins += AD.coins; toast(`+${AD.coins} 捏币`); }
    save(); coinsUI(); renderEarn(); renderShop(); Snd.coin(); }); }
function claimFan(){ if (!fanOpen()) return; S.fan = 1; S.coins += FAN; gift = '';
  save(); coinsUI(); renderEarn(); renderShop(); Snd.init(); Snd.coin(); toast(`脆友福利 +${FAN} 捏币`); }
function doSign(){ if (signed()) return; const v = SIGN[S.sign.c % 7]; S.sign = { c: S.sign.c + 1, last: today() }; S.coins += v; gift = '';
  save(); coinsUI(); renderEarn(); renderShop(); Snd.init(); Snd.coin(); toast(`签到 +${v} 捏币`); }
function buyUnlock(id){ const d = byId[id]; if (!d || !locked(d) || S.coins < d.lock.coins) return;
  S.coins -= d.lock.coins; S.unlocked.push(id); save(); coinsUI(); renderEarn(); renderShop(); Snd.init(); Snd.coin(); toast(`「${d.name}」解锁了，去货架上找它`); }

// ---- 货架 ----
// ---- 盲盒捏捏：花捏币开盲盒（一次最多 10 个），开到的存进收纳盒，想捏时取出来，也能送好友 ----
// 隐藏款（bb）只有盲盒开得到：买不到、解锁不了、不上货架。开盲盒 1% 概率开到；其余是货架上的款，没捏过的更容易开到
const BB_COST = 25, BB_MAX = 10, STOCK_MAX = 99, BB_HID = 0.01;
const BB_PITY = 50;   // 保底：连着 50 个里必出 1 个隐藏款（开到隐藏款就从头数）
const FLOW_EVERY = 10, FLOW_RARE = 1 / 30;   // 连着捏：每捏裂 10 颗掉 1 个盲盒（每天最多 1 个）；偶尔混进一颗平时锁着的稀有款
const FLOW_FREE = 5, FLOW_PRICE = 10;        // 连着捏：每天免费 5 颗，之后每颗 10 币
const WAX_COST = 20, WAX_RARE = 1 / 20, WAX_BACK = Math.round(WAX_COST * 0.6);   // 拆蜡壳：20 币一颗，捏完返六成；偶尔拆出平时锁着的稀有款
const bbFreeN = () => (bbFree() ? 1 : 0) + (S.bbTk | 0);
const pityLeft = () => Math.max(1, BB_PITY - S.bbPity);
const bbFree = () => S.bbDay !== today();
const stockN = () => Object.values(S.bx).reduce((a, n) => a + n, 0);
const stockLeft = () => Math.max(0, STOCK_MAX - stockN());
const bbCost = n => Math.max(0, n - bbFreeN()) * BB_COST;
const bbMax = () => Math.max(0, Math.min(BB_MAX, stockLeft()));
const hasBB = d => S.unlocked.includes(d.id);
const shortName = d => d.name.replace(/^(红宝石|银河夜光|帝王绿)/, '');
let bbN = 1;
function stockAdd(id, k){ const d = byId[id]; if (!d) return; const n = Math.max(0, Math.min(STOCK_MAX, (S.bx[d.id] | 0) + k)); if (n) S.bx[d.id] = n; else delete S.bx[d.id]; }
function bbUI(){ const f = $('bbFree'); if (f){ const n = bbFreeN(); f.textContent = n ? `现在能免费开 ${n} 个` : `再开 ${pityLeft()} 个，必出隐藏款`; }
  tilesUI(); }
function bbDraw(sure){   // sure = 保底到了，这个一定是隐藏款
  if (BB.length && (sure || Math.random() < BB_HID)){ const nw = BB.filter(d => !hasBB(d)), from = nw.length ? nw : BB, d = from[(Math.random() * from.length) | 0]; return { d, hidden: true, dup: hasBB(d) }; }
  const pool = ITEMS.filter(d => !locked(d) && !lvLocked(d)), w = pool.map(d => S.met.includes(d.id) ? 1 : 3); let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++){ r -= w[i]; if (r < 0) return { d: pool[i], hidden: false, fresh: !S.met.includes(pool[i].id) }; }
  const d = pool[pool.length - 1]; return { d, hidden: false, fresh: !S.met.includes(d.id) }; }
function openBB(){ renderBBBuy(); openModal('bbM'); }
function renderBBBuy(){
  $('bbBuy').hidden = false; $('bbOut').hidden = true; $('bbCoins').textContent = S.coins; $('bbPct').textContent = `每个盲盒 ${Math.round(BB_HID * 1000) / 10}%`;
  const hid = $('bbHid'); hid.innerHTML = BB.map(d => `<div class="h"><canvas></canvas><b>${esc(shortName(d))}</b>${hasBB(d) || S.bx[d.id] ? `<em>${S.bx[d.id] ? '×' + S.bx[d.id] : '已有'}</em>` : ''}</div>`).join('');
  hid.querySelectorAll('canvas').forEach((cv, i) => drawThumb(cv, BB[i], true));
  $('bbPity').innerHTML = `<p><b>再开 ${pityLeft()} 个，必出隐藏款</b><span class="num">${S.bbPity} / ${BB_PITY}</span></p><i class="fbar"><u style="width:${S.bbPity / BB_PITY * 100}%"></u></i>`;
  const max = bbMax(); bbN = Math.max(1, Math.min(bbN, max || 1));
  $('bbN').innerHTML = [1, 3, 5, 10].map(v => `<button type="button" data-n="${v}" aria-pressed="${v === bbN}" ${v > max ? 'disabled' : ''}>${v} 个</button>`).join('');
  const c = bbCost(bbN), short = c > S.coins, full = max < 1;
  const fr = Math.min(bbN, bbFreeN()); $('bbPrice').innerHTML = `<b>${c ? c + ' 捏币' : '免费'}</b>${fr ? ` · 含免费 ${fr} 个，省 ${fr * BB_COST} 币` : ''}　余额 ${S.coins}`;
  const go = $('bbGo'); go.textContent = full ? '收纳盒满了' : short ? `还差 ${c - S.coins} 捏币` : c ? `开 ${bbN} 个 · ${c} 币` : `免费开 ${bbN} 个`; go.disabled = full || short;
  $('bbNote').textContent = '其余是货架上的款，没捏过的更容易开到。'; $('bbStockLink').textContent = `收纳盒 ${stockN()} / ${STOCK_MAX}　·　去看看`; }
function bbOpen(){ const n = Math.min(bbN, bbMax()); if (n < 1) return; const c = bbCost(n); if (c > S.coins){ toast(`还差 ${c - S.coins} 捏币`); return; } Snd.init();
  S.coins -= c; { let k = n; if (bbFree()){ S.bbDay = today(); k--; } S.bbTk -= Math.min(S.bbTk, Math.max(0, k)); }   // 先用今天免费的，再用掉下来的
  const res = []; for (let i = 0; i < n; i++){ const r = bbDraw(S.bbPity + 1 >= BB_PITY); S.bbPity = r.hidden ? 0 : S.bbPity + 1; stockAdd(r.d.id, 1); if (r.hidden && !hasBB(r.d)) S.unlocked.push(r.d.id); res.push(r); }
  save(); coinsUI();
  $('bbOutPity').textContent = `再开 ${pityLeft()} 个，必出隐藏款`; $('bbCoins').textContent = S.coins; $('bbStockLink').textContent = `收纳盒 ${stockN()} / ${STOCK_MAX}　·　去看看`;
  const hid = res.filter(r => r.hidden), nw = res.filter(r => !r.hidden && r.fresh).length;
  $('bbBuy').hidden = true; $('bbOut').hidden = false; $('bbOutT').textContent = hid.length ? '开出隐藏款！' : n > 1 ? `开出 ${n} 个` : '开出来了';
  const box = $('bbRes'); box.innerHTML = res.map(r => `<div class="r${r.hidden ? ' hid' : ''}${!r.hidden && r.fresh ? ' nw' : ''}"><canvas></canvas><b>${esc(r.hidden ? shortName(r.d) : r.d.name)}</b>${r.hidden ? `<em>${r.dup ? '隐藏款 +1' : '隐藏款'}</em>` : r.fresh ? '<em>没捏过</em>' : ''}</div>`).join('');
  box.querySelectorAll('canvas').forEach((cv, i) => drawThumb(cv, res[i].d, true));
  $('bbAgain').textContent = bbMax() < 1 ? '收纳盒满了' : bbFreeN() ? '再开一次（有免费的）' : '再开一次'; $('bbAgain').disabled = bbMax() < 1;
  setTimeout(() => Snd.coin(), 120); if (hid.length) setTimeout(() => Snd.chime(4), 520);
  toast(hid.length ? `开到隐藏款「${hid[0].d.name}」！已放进收纳盒` : `${n} 个都放进收纳盒了${nw ? '，' + nw + ' 个是没捏过的' : ''}`); }
function openStock(){ renderStock(); openModal('stockM'); }
const descOf = d => { const f = fillOf(d), mx = mixOf(d); return `${MAT[d.mat].label} · ${f ? '爆浆 · ' + f.label : mx.length ? '内含 · ' + mx.map(m => m.label).join('、') : '芯 · ' + coreOf(d).label}`; };
function renderStock(){
  const ids = Object.keys(S.bx).sort((a, b) => (byId[b].bb ? 1 : 0) - (byId[a].bb ? 1 : 0)), box = $('stkList');
  $('stkCnt').textContent = `${stockN()} / ${STOCK_MAX}`;
  box.innerHTML = ids.length ? ids.map(id => { const d = byId[id];
    return `<div class="s" data-id="${id}"><canvas></canvas><div class="st"><b>${esc(d.name)}</b><small>×${S.bx[id]} · ${esc(descOf(d))}</small>${d.bb ? '<span class="tgc">盲盒限定</span>' : ''}</div><div class="ab"><button type="button" class="primary" data-act="play">捏一颗</button><button type="button" class="ghost" data-act="gift">送好友</button></div></div>`; }).join('')
    : '<div class="empty">收纳盒是空的<br>去开几个盲盒吧</div>';
  box.querySelectorAll('canvas').forEach((cv, i) => drawThumb(cv, byId[ids[i]], true)); }
function playStock(id){ const d = byId[id]; if (!d || (S.bx[id] | 0) < 1) return; Snd.init();
  stockAdd(d.id, -1); S.queue = [...S.queue.filter(q => !gone(q)), { id: d.id, done: false, blind: true }]; S.qi = S.queue.length - 1; run = { n: 0, coins: 0 }; gift = ''; save(); closeModal('stockM'); openStage(S.qi); }
function giftStock(id){ const d = byId[id]; if (!d || (S.bx[id] | 0) < 1) return; Snd.init();
  sendLink(`送你一颗盲盒捏捏「${d.name}」，点开就收进收纳盒，想捏的时候再取出来。最好只发给一个人：`, L.stock(d.id), ok => { if (!ok || (S.bx[id] | 0) < 1) return;
    stockAdd(d.id, -1); save(); renderStock(); bbUI(); toast(`送出去啦，你的收纳盒少了 1 颗${d.name}`); }); }
function bindBB(){
  $('bbCard').addEventListener('click', () => { Snd.init(); Snd.click(); openBB(); });
  $('bbN').addEventListener('click', e => { const b = e.target.closest('button[data-n]'); if (!b || b.disabled) return; Snd.init(); Snd.click(); bbN = +b.dataset.n; renderBBBuy(); });
  $('bbGo').addEventListener('click', bbOpen);
  $('bbAgain').addEventListener('click', () => { Snd.init(); Snd.click(); renderBBBuy(); });
  $('bbToStock').addEventListener('click', () => { Snd.init(); Snd.click(); closeModal('bbM'); openStock(); });
  $('bbStockLink').addEventListener('click', () => { Snd.init(); Snd.click(); closeModal('bbM'); openStock(); });
  $('stkBuy').addEventListener('click', () => { Snd.init(); Snd.click(); closeModal('stockM'); openBB(); });
  $('stkList').addEventListener('click', e => { const b = e.target.closest('button[data-act]'), row = e.target.closest('.s'); if (!b || !row) return; const id = row.dataset.id; if (b.dataset.act === 'play') playStock(id); else giftStock(id); });
  bbUI(); }

function buildShop(){
  $('seg').innerHTML = [['all', '全部'], ['nu', '新品'], ['fill', '爆浆'], ['sweet', '甜点'], ['fruit', '水果'], ['snack', '小吃'], ['idea', '创意']].map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === filter}">${l}</button>`).join('');
  $('seg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.k; applyFilter(); });
  const grid = $('grid');
  grid.innerHTML = ITEMS.map(d => { const mx = mixOf(d);
    return `<article class="card" data-id="${d.id}" data-mat="${d.mat}" data-fill="${d.fill ? 1 : ''}" data-mix="${mx.length ? 1 : ''}" data-cat="${d.cat}" data-nu="${d.nu ? 1 : ''}" style="--tint:${d.tint}">
    <button class="pick" type="button" aria-label="把一颗${d.name}装进篮子"><canvas></canvas><span class="badge num" hidden></span>${d.lock ? '<span class="lockcap">隐藏款</span>' : d.nu ? '<span class="lockcap newcap">新品</span>' : ''}${d.lv ? `<span class="lockcap lvcap" hidden>Lv.${d.lv} 解锁</span>` : ''}</button>
    <div class="meta">
      <div class="row1"><h3>${d.name}</h3><span class="price num">${d.price}<small>币</small></span></div>
      <p class="matline"><i class="mdot" style="--mc:${MC[d.mat]}"></i>${MAT[d.mat].label}<span>${MAT[d.mat].feel}</span></p>
      <p class="tags"><span class="tg">芯 · ${coreOf(d).label}</span>${fillOf(d) ? `<span class="tg boom">爆浆 · ${fillOf(d).label}</span>` : ''}${mx.length ? `<span class="tg mix">内含 · ${mx.map(m => m.label).join('、')}</span>` : ''}${coreOf(d).string > 0.5 ? '<span class="tg">拉丝</span>' : ''}</p>
      <p class="desc">${d.desc}</p>
      ${d.lock ? `<p class="lockline">邀 ${d.lock.friends} 位好友来捏${adNeed(d) ? `、看 ${adNeed(d)} 次广告` : ''}就解锁，或者花 ${d.lock.coins} 捏币</p>` : ''}
      <div class="row2">
        <div class="meters"><span class="meter">脆 ${bars(d.crisp)}</span><span class="meter">软 ${bars(d.soft)}</span></div>
        <div class="qty"><button type="button" class="sub" aria-label="${d.name}少一颗">−</button><b class="num">0</b><button type="button" class="add" aria-label="${d.name}多一颗">+</button></div>
        ${d.lock ? '<button type="button" class="unlock">去解锁</button>' : ''}${d.lv ? `<button type="button" class="lvline">升到 Lv.${d.lv} 解锁</button>` : ''}
      </div>
    </div>
  </article>`; }).join('');
  grid.addEventListener('click', e => { const card = e.target.closest('.card'); if (!card) return; const id = card.dataset.id;
    if (locked(byId[id])){ if (e.target.closest('button')){ Snd.init(); Snd.click(); openEarn(); } return; }
    if (lvLocked(byId[id])){ if (e.target.closest('button')){ Snd.init(); Snd.click(); openLv(); } return; }
    if (e.target.closest('.sub')) change(id, -1); else if (e.target.closest('.add') || e.target.closest('.pick')) change(id, 1); });
  const paint = () => grid.querySelectorAll('.card').forEach(c => { if (c.offsetParent) drawThumb(c.querySelector('canvas'), byId[c.dataset.id]); });
  let t = 0, lastW = 0; new ResizeObserver(() => { const w = grid.clientWidth; if (w === lastW) return; lastW = w; clearTimeout(t); t = setTimeout(paint, 80); }).observe(grid);
  const fills = ITEMS.filter(d => d.fill).length, mixes = ITEMS.filter(d => mixOf(d).length).length;
  $('eyebrow').innerHTML = `<b>上新</b>${ITEMS.filter(d => d.nu).length} 款新品 · 共 ${ITEMS.length} 款`;
  applyFilter(); }

function applyFilter(){
  $('seg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === filter));
  $('segNote').textContent = {
    all: '全都照着真东西做：捏哪儿留哪儿、不回弹，一直捏会整颗爆浆。',
    nu: '这一批都是红丝绒那种酥皮：一捏酥酥地塌、碎屑簌簌掉，再捏整颗爆浆。有几款要升级才能捏。',
    fill: '一直捏，越捏越鼓，壳一破，馅“噗”地爆出来。套个袋子捏，馅会糊满袋子。',
    sweet: '蛋糕、面包、点心和糖果。',
    fruit: '水果和糖葫芦：薄薄一层皮，一捏爆汁。',
    snack: '烤红薯、咸鸭蛋、小笼包这些咸口的。',
    idea: '不是吃的，但摸起来、听起来都像真东西：泡澡球、太空沙、晶洞石头、老冰块、火山石。' }[filter] || '';
  $('grid').querySelectorAll('.card').forEach(c => { const show = filter === 'all' || (filter === 'fill' ? !!c.dataset.fill : filter === 'nu' ? !!c.dataset.nu : c.dataset.cat === filter); c.hidden = !show;
    const cv = c.querySelector('canvas'); if (show && !cv.dataset.p){ cv.dataset.p = 1; drawThumb(cv, byId[c.dataset.id]); } }); }

function change(id, k){ if (k > 0 && (locked(byId[id]) || lvLocked(byId[id]))) return; const n = Math.max(0, Math.min(9, (S.basket[id] || 0) + k));
  if (n) S.basket[id] = n; else delete S.basket[id];
  if (k > 0){ Snd.init(); Snd.add(); } renderShop(); save(); }

function renderShop(){
  if (S.coins < MIN_PRICE && !left() && !count()) gift = '捏币不够了，点右上角的捏币去签到、晒战绩赚。';
  for (const id in S.basket) if (locked(byId[id]) || lvLocked(byId[id])) delete S.basket[id];
  coinsUI(); lvUI(); mkCardUI();
  document.querySelectorAll('.card').forEach(c => { const n = S.basket[c.dataset.id] || 0, d = byId[c.dataset.id], lk = lvLocked(d); c.classList.toggle('on', n > 0); c.classList.toggle('locked', locked(d)); c.classList.toggle('lvl', lk);
    if (d.lv){ c.querySelector('.lvcap').hidden = !lk; const nc = c.querySelector('.newcap'); if (nc) nc.hidden = lk; }
    const b = c.querySelector('.badge'); b.hidden = !n; b.textContent = n; c.querySelector('.qty b').textContent = n; });
  const n = count(), total = cost(), th = $('thumbs'); th.innerHTML = '';
  Object.entries(S.basket).flatMap(([k, m]) => Array(m).fill(k)).slice(0, 6).forEach(k => { const cv = document.createElement('canvas'); th.appendChild(cv); drawThumb(cv, byId[k]); });
  $('sum').innerHTML = n ? `<b>${n}</b> 颗 · <b>${total}</b> 捏币${total > S.coins ? `<span class="warn">还差 ${total - S.coins} 捏币，少选几颗，或者点右上角捏币去赚</span>` : ''}`
                         : '篮子还是空的。点卡片装一颗，或者让店员随机配。';
  $('goBtn').disabled = !n || total > S.coins; $('goBtn').textContent = n ? `开捏 ${n} 颗` : '开捏'; $('clearBtn').hidden = !n;
  const r = $('resume');
  if (inbox && typeof inbox.go === 'number') r.hidden = true;
  else if (left()){ r.hidden = false; $('resumeText').textContent = `还有 ${left()} 颗没捏完`; $('resumeBtn').hidden = false; }
  else if (gift){ r.hidden = false; $('resumeText').textContent = gift; $('resumeBtn').hidden = true; }
  else r.hidden = true;
  const lockedN = ITEMS.filter(locked), need = lockedN.length ? Math.min(...lockedN.map(d => d.lock.friends)) - S.friends.length : 0;
  $('inviteText').innerHTML = `<b>邀好友来捏，两个人都有捏币</b>好友第一次来送 Ta 60，Ta 捏完回礼你 40${lockedN.length ? `；再邀 ${need} 位就能解锁隐藏款` : ''}`;
  renderInbox(); }

// 随机配一袋：尽量每种手感各来一颗
function randomPick(){ S.basket = {}; let budget = S.coins; const used = new Set(), pool = ITEMS.filter(d => !locked(d) && !lvLocked(d));
  for (let i = 0; i < 5; i++){ let ok = pool.filter(d => d.price <= budget && !used.has(d.mat)); if (!ok.length) ok = pool.filter(d => d.price <= budget); if (!ok.length) break;
    const d = ok[(Math.random() * ok.length) | 0]; S.basket[d.id] = (S.basket[d.id] || 0) + 1; budget -= d.price; used.add(d.mat); }
  Snd.init(); Snd.add(); renderShop(); save(); }

function go(){ const total = cost(); if (!count() || total > S.coins) return; Snd.init();
  S.coins -= total; S.queue = [...S.queue.filter(q => !q.done), ...ITEMS.flatMap(d => Array(S.basket[d.id] || 0).fill(0).map(() => ({ id: d.id, done: false })))];
  S.qi = 0; S.basket = {}; run = { n: 0, coins: 0 }; gift = ''; save(); openStage(); }

// ---- 做捏捏：配好了 → 付钱 → 进捏捏台。每天第 1 颗免费（免费那颗不返捏币），之后按合计付，捏完返六成 ----
const diyFree = () => S.diyDay !== today();
function diyStart(id, pay, free){ if (!byId[id] || pay > S.coins) return;
  S.coins -= pay; if (free) S.diyDay = today();
  S.recipes = [id, ...S.recipes.filter(x => x !== id)].slice(0, 12);
  S.queue = [...S.queue.filter(q => !q.done), { id, done: false, diy: 1, paid: pay }]; S.qi = S.queue.length - 1;
  run = { n: 0, coins: 0 }; gift = ''; save(); coinsUI(); renderShop(); Snd.init(); openStage(S.qi); }
// 分享配方：朋友点开链接，直接进“确认配方”那一页，一键买同款（想改也能点行去改）
function shareRecipe(R){ const id = DIY.enc(R), d = DIY.def(id); if (!d) return;
  sendLink(`我做了一颗「${d.name}」（${d.price} 币），点开就能直接买同款：`, L.recipe(id), () => {}); }
function mkCardUI(){ $('mkFree').hidden = !diyFree(); }

// ---- 捏捏台 ----
function showStage(){ $('stage').hidden = false; document.body.style.overflow = 'hidden'; inbox = null; renderInbox();
  if (!stage){ stage = new Stage({ gl: $('cvGL'), fx: $('cv') }, { onProgress, onDone, onTouch, onMilestone, onUi: sideUI, onRewound, onReveal }); $('nogl').hidden = stage.ok; setGesture(gest, true); setBag(S.bag, true); }
  stage.setPerks(LV.perks(lvNow()));
  stage.resize(); coinsUI(); }
function openStage(at){ mode = null; soloUI(false); showStage(); buildTray();
  const i = typeof at === 'number' && S.queue[at] && !gone(S.queue[at]) ? at : S.queue.findIndex(q => !gone(q)); S.qi = i < 0 ? 0 : i; loadCurrent(); stage.start(); $('cv').focus({ preventScroll: true }); }
function closeStage(){ if (stage) stage.stop(); $('stage').hidden = true; document.body.style.overflow = '';
  if (mode && mode.kind === 'wax' && !mode.shown && mode.bought) setTimeout(() => toast('这颗给你留着，下次点“拆蜡壳”接着拆'), 30);
  mode = null; flowAnim = false; swipe = null; soloUI(false);
  if (!left()){ S.queue = []; S.qi = 0; } save(); renderShop(); bbUI(); }

// ---- 单颗模式（不走篮子）：连着捏、拆蜡壳 ----
// 连着捏：进去就是一颗随机的，在空白处往上一滑换下一颗。不返捏币、不进图鉴；每天免费 FLOW_FREE 颗，之后每颗 FLOW_PRICE 币。
// 拆蜡壳：端上一颗纯白蜡壳，裂缝里透出本来的颜色（稀有款冒金光），裂够了壳全崩开才知道是谁，捏完返六成。盲盒专属款不在里面。
// 两样都是第一次碰到那颗才扣钱；蜡壳扣了钱没拆开就退出，记在 S.wax 里，下次接着拆。
let mode = null, flowSeen = [], flowAnim = false, swipe = null;
function soloUI(on){ $('stage').classList.toggle('solo', on); $('soloBar').hidden = !on; if (on) $('bagPick').hidden = true; }
function openSolo(m){ mode = m; showStage(); soloUI(true); loadSolo(); stage.start(); $('cv').focus({ preventScroll: true }); }
function loadSolo(){ const d = mode.d; stage.load(d); $('stage').style.setProperty('--tint', d.tint); $('lightBtn').hidden = !d.glow; lightUI(); sideUI(); $('sheet').hidden = true; soloHead(); soloHint(); soloBar(); }
function soloHead(){ const m = mode, d = m.d; $('nowName').textContent = d.name;
  if (m.kind === 'wax' && !m.shown){ $('nowIdx').textContent = '拆蜡壳 · 捏开才知道里面是谁'; return; }
  $('nowIdx').innerHTML = `${m.kind === 'wax' ? '拆出来的' : m.rare ? '稀有款 · 试捏一次' : '连着捏'} · ${matTag(d)} · ${coreOf(d).label}${d.fill ? ' · 会爆浆' : ''}`; }
function flowHint(m){ if (m.bought) return '捏爽了就往上一滑<small>在捏捏外面的空白处上滑，换一颗新的</small>';
  const n = flowFreeLeft(); if (n) return `碰一下就开捏<small>今天还能免费 ${n} 颗 · 不想捏就上滑换一颗</small>`;
  return S.coins >= FLOW_PRICE ? `捏这颗花 ${FLOW_PRICE} 币<small>你有 ${S.coins} 币 · 不想捏就上滑换一颗</small>` : `今天免费的捏完了<small>一颗 ${FLOW_PRICE} 币，你有 ${S.coins} · 签到能领</small>`; }
function soloHint(){ const m = mode, h = $('hint');
  h.innerHTML = m.kind === 'flow' ? flowHint(m)
    : !m.shown ? `${m.bought ? '捏裂它，看看是谁' : `捏下去就开拆 · ${WAX_COST} 币`}<span class="vbar"><u></u></span>`
    : `<span class="vbig${m.rare ? ' hid' : ''}">${m.rare ? '拆出稀有款！' : m.fresh ? '拆出一款没捏过的' : '拆出来啦'}</span><small>${m.rare ? '平时锁着的款 · ' : ''}捏到 100% 返 ${WAX_BACK} 币</small>`;
  h.style.opacity = 1; }
function soloBar(){ const m = mode, b = $('soloBar'); if (!m) return;
  if (m.kind === 'flow'){ const got = S.flow.boxDay === today(), n = flowFreeLeft();
    b.innerHTML = `<div class="finfo${got ? ' got' : ''}"><p><b>${n ? `免费还剩 ${n} 颗` : `${FLOW_PRICE} 币一颗 · 有 ${S.coins}`}</b><span>${got ? '今天的盲盒拿到了' : `再捏 ${FLOW_EVERY - S.flow.p} 颗掉盲盒`}</span></p><i class="fbar"><u style="width:${got ? 100 : S.flow.p / FLOW_EVERY * 100}%"></u></i></div><button type="button" class="primary" data-solo="next">下一颗 ↑</button>`; }
  else b.innerHTML = (!m.shown ? `<button type="button" class="ghost grow" data-solo="reveal">直接揭晓${m.bought ? '' : ` · ${WAX_COST} 币`}</button>` : `<button type="button" class="primary grow" data-solo="again">再拆一颗 · ${WAX_COST} 币</button>`) + '<button type="button" class="ghost" data-solo="back">回店里</button>'; }
// 首页两个小卡片下面那行字
function tilesUI(){ const a = $('flowSub'), b = $('waxSub'), n = flowFreeLeft();
  if (a){ a.textContent = n ? `今天免费 ${n} 颗` : `${FLOW_PRICE} 币一颗`; a.classList.toggle('mute', !n); }
  if (b){ b.textContent = S.wax ? '有一颗还没拆完' : `${WAX_COST} 币 · 捏完返 ${WAX_BACK}`; b.classList.toggle('mute', !S.wax); } }
// 第一次碰到这颗才扣：连着捏先用今天免费的，用完了扣捏币；蜡壳直接扣。扣不起就不让捏
function soloPay(){ const m = mode; if (!m || m.bought) return true;
  if (m.kind === 'flow'){
    if (flowFreeLeft() > 0){ if (S.flow.day !== today()){ S.flow.day = today(); S.flow.used = 0; } S.flow.used++; }
    else if (S.coins >= FLOW_PRICE) S.coins -= FLOW_PRICE;
    else { toast(`今天免费的捏完了，这颗要 ${FLOW_PRICE} 币，签到能领`); return false; } }
  else { if (S.coins < WAX_COST){ toast(`拆一颗要 ${WAX_COST} 币，还差 ${WAX_COST - S.coins}`); return false; }
    S.coins -= WAX_COST; S.wax = { id: m.real.id, rare: m.rare }; }
  m.bought = true; save(); coinsUI(); soloBar(); if (m.kind === 'wax') soloHint(); return true; }

// 连着捏
const flowFreeLeft = () => Math.max(0, FLOW_FREE - (S.flow.day === today() ? S.flow.used : 0));
function flowPick(){ const rare = ITEMS.filter(d => locked(d) || lvLocked(d)), isRare = !!rare.length && Math.random() < FLOW_RARE;
  const pool = isRare ? rare : ITEMS.filter(d => !locked(d) && !lvLocked(d)), unseen = pool.filter(d => !flowSeen.includes(d.id)), from = unseen.length ? unseen : pool;
  const d = from[(Math.random() * from.length) | 0]; flowSeen.push(d.id); if (flowSeen.length > 24) flowSeen.shift(); return { kind: 'flow', d, rare: isRare, bought: false, counted: false, done: false }; }
function startFlow(){ Snd.init(); Snd.click(); if (!flowFreeLeft() && S.coins < FLOW_PRICE){ toast(`今天免费的捏完了，一颗 ${FLOW_PRICE} 币，签到能领`); return; } openSolo(flowPick()); }
// 换下一颗：旧的往上飞出去，新的从下面顶上来
function flowGo(){ if (!mode || mode.kind !== 'flow' || flowAnim || !stage) return; flowAnim = true; Snd.add(); stage.fingers.clear(); $('sheet').hidden = true;
  const y0 = stage.cy; let t0 = performance.now(), out = true;
  const step = now => { if (!flowAnim || !mode || mode.kind !== 'flow') return; stage.lastTouch = stage.t; const t = Math.max(0, now - t0) / 1000;
    if (out){ const k = Math.min(1, t / 0.17); stage.cy = y0 - k * k * (y0 + stage.R * 2.2); if (k >= 1){ mode = flowPick(); loadSolo(); stage.cy = y0 + stage.h * 0.6; out = false; t0 = now; } }
    else { const k = Math.min(1, t / 0.3), e = 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2); stage.cy = y0 + (1 - e) * stage.h * 0.6; if (k >= 1){ stage.cy = y0; flowAnim = false; Snd.tap(); return; } }
    requestAnimationFrame(step); };
  requestAnimationFrame(step); }
// 捏裂了一些才算进掉盲盒的进度
function flowCount(){ mode.counted = true;
  if (S.flow.boxDay !== today()){ S.flow.p++; if (S.flow.p >= FLOW_EVERY){ S.flow.p = 0; S.flow.boxDay = today(); S.bbTk++; setTimeout(() => Snd.chime(4), 150); toast('掉了一个盲盒！回首页免费开'); } save(); bbUI(); }
  soloBar(); }

// 拆蜡壳
function waxPick(){ const rare = ITEMS.filter(d => locked(d) || lvLocked(d)), isRare = !!rare.length && Math.random() < WAX_RARE;
  const pool = isRare ? rare : ITEMS.filter(d => !locked(d) && !lvLocked(d)), unplayed = pool.filter(d => !S.met.includes(d.id)), from = unplayed.length && Math.random() < 0.6 ? unplayed : pool;
  return { id: from[(Math.random() * from.length) | 0].id, rare: isRare }; }
function startWax(){ Snd.init(); Snd.click(); const kept = S.wax && byId[S.wax.id] ? S.wax : null;
  if (!kept && S.coins < WAX_COST){ toast(`拆一颗要 ${WAX_COST} 币，还差 ${WAX_COST - S.coins}，签到能领`); return; }
  const w = kept || waxPick(), real = byId[w.id];
  openSolo({ kind: 'wax', d: window.CP.veilDef(real, w.rare), real, rare: !!w.rare, fresh: !S.met.includes(real.id), bought: !!kept, shown: false, done: false }); }
function onReveal(real){ const m = mode; if (!m || m.kind !== 'wax' || m.shown) return; m.shown = true; m.d = real; $('stage').style.setProperty('--tint', real.tint); $('lightBtn').hidden = !real.glow; lightUI();
  S.wax = null; save(); bbUI(); setTimeout(() => Snd.chime(m.rare ? 6 : 3), 120); soloHead(); soloHint(); soloBar(); sideUI(); }

function soloDone(st){ const m = mode, d = m.d, wax = m.kind === 'wax', again = m.done || !!(stage && stage.rwUsed); m.done = true;
  const reward = wax && !again ? WAX_BACK : 0, first = wax && !S.met.includes(d.id); if (first) S.met.push(d.id);   // 连着捏的不进图鉴
  const lvr = LV.add(S, LV.gain(st, { first, again }), ITEMS); S.coins += lvr.coins + reward;
  if (lvr.to > lvr.from){ stage && stage.setPerks(LV.perks(lvr.to)); bagList(); setTimeout(() => Snd.chime(4), 1300); }
  if (!again) S.played++; S.best = Math.max(S.best, st.combo | 0); lastRun = { d, st }; save(); coinsUI();
  if (reward) setTimeout(() => Snd.coin(), 350);
  if (!wax){ soloBar(); setTimeout(() => { if (mode === m) toast(lvr.to > lvr.from ? `升到 Lv.${lvr.to} 了 +${lvr.coins} 捏币` : '捏酥了！往上滑，换下一颗'); }, 500); return; }   // 连着捏不弹结算
  $('hint').style.opacity = 0; renderSheet({ wax: true, done: true }, d, st, reward, lvr); }
// 连着捏时，手指在捏捏外面的空白处往上滑 = 换下一颗（在捏捏上滑还是照常捏）
const nearDough = (x, y) => { const dx = (x - stage.cx) / (stage.R * 1.12), dy = (y - stage.cy) / (stage.R * 0.98); return dx * dx + dy * dy < 1 || stage.onDough(x, y); };
function bindSolo(){
  $('flowCard').addEventListener('click', startFlow);
  $('waxCard').addEventListener('click', startWax);
  $('soloBar').addEventListener('click', e => { const b = e.target.closest('[data-solo]'); if (!b) return; const k = b.dataset.solo; Snd.init();
    if (k === 'next') flowGo(); else if (k === 'reveal'){ Snd.click(); if (stage && soloPay()) stage.unveil(); }
    else if (k === 'again'){ closeStage(); startWax(); } else closeStage(); });
  $('stage').addEventListener('pointerdown', e => { if (!mode || e.target !== $('cv') || !stage) return;
    if (flowAnim){ e.stopPropagation(); return; }
    const r = $('cv').getBoundingClientRect(), on = nearDough(e.clientX - r.left, e.clientY - r.top);
    if (mode.kind === 'flow' && !on){ e.stopPropagation(); Snd.init(); $('sheet').hidden = true; swipe = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
    if (!mode.bought){ Snd.init(); if (!on || !soloPay()) e.stopPropagation(); } }, true);
  addEventListener('pointermove', e => { if (!swipe || e.pointerId !== swipe.id) return; const up = swipe.y - e.clientY; if (up > 60 && Math.abs(e.clientX - swipe.x) < up){ swipe = null; flowGo(); } }, true);
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (swipe && e.pointerId === swipe.id) swipe = null; }, true); }

function loadCurrent(){ const q = S.queue[S.qi]; if (!q) return closeStage(); const d = byId[q.id];
  stage.load(d); $('stage').style.setProperty('--tint', d.tint); $('lightBtn').hidden = !d.glow; lightUI(); bagUI(); sideUI();
  $('nowName').textContent = d.name;
  $('nowIdx').innerHTML = `${matTag(d)} · ${coreOf(d).label}${d.fill ? ' · 会爆浆' : ''}${q.gift ? ` · ${esc(q.gift)} 送的` : ''}${q.ch ? ' · 挑战' : ''} · 第 ${S.qi + 1}/${S.queue.length} 颗`;
  const mx = mixOf(d);
  $('hint').innerHTML = q.ch ? `连击超过 ×${q.ch.c} 就赢 ${esc(q.ch.n)}<small>手别停，一下接一下戳，连击才会涨</small>`
    : d.glow ? `点右上角“关灯”，它会发光<small>越捏越亮 · 一直捏到爆浆，涌出来的浆也会发光</small>`
    : d.lobes && d.fill ? `一颗一颗捏，每颗都会爆浆<small>一共 ${d.lobes.length} 颗，每颗里面都是${fillOf(d).label} · ${d.bag ? (d.diy ? '袋子是做的时候选好的' : '这款原装的袋子换不了') : '点下面的袋子按钮能换袋子'}</small>`
    : d.fill ? `一直捏，捏到爆浆<small>里面是${fillOf(d).label} · ${d.bag ? (d.diy ? '袋子是做的时候选好的' : '这款原装的袋子换不了') : '点下面的袋子按钮能换袋子'}</small>`
    : mx.length ? `捏开壳，${mx.map(m => m.label).join('、')}就露出来了<small>换成“揉”使劲揉，珍珠会被挤出来蹦到桌上</small>`
    : `按住，往下压<small>掉到桌上的碎片也能戳碎 · 下面换手势</small>`;
  $('sheet').hidden = true; $('hint').style.opacity = 1; markTray();
  if (d.diy && d.frozen && !q.done && !q.used) setTimeout(() => { if (stage && S.queue[S.qi] === q && !q.used && !q.done && !stage.frozen()) stage.freeze(); }, 450); }
function buildTray(){ const t = $('tray'); t.innerHTML = '';
  S.queue.forEach((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'q'; b.setAttribute('aria-label', `换成第${i + 1}颗 ${byId[q.id].name}`);
    const cv = document.createElement('canvas'); b.appendChild(cv); t.appendChild(b); drawThumb(cv, byId[q.id]);
    b.addEventListener('click', () => { if (i === S.qi) return; if (gone(S.queue[i])){ toast('这颗已经捏过了，换一颗没捏过的吧'); return; } S.qi = i; save(); loadCurrent(); }); }); }
function nextUndone(){ for (let s = 1; s < S.queue.length; s++){ const i = (S.qi + s) % S.queue.length; if (!gone(S.queue[i])) return i; } return -1; }
function markTray(){ [...$('tray').children].forEach((b, i) => { b.classList.toggle('cur', i === S.qi); b.classList.toggle('done', !!S.queue[i]?.done || (i !== S.qi && !!S.queue[i]?.used)); });
  const cur = $('tray').children[S.qi]; cur && cur.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  const k = $('skipBtn'); if (!left()){ k.textContent = '回店里'; k.disabled = false; } else { k.textContent = '下一颗'; k.disabled = nextUndone() < 0; } }
function setGesture(id, quiet){ if (!GEST[id]) return; gest = id; stage && stage.setGesture(id);
  $('gest').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === id)); $('gtip').textContent = GEST[id].tip;
  if (!quiet){ Snd.init(); Snd.click(); } }
function buildGest(){ $('gest').innerHTML = Object.entries(GEST).map(([k, g], i) => `<button type="button" data-g="${k}" aria-pressed="${k === gest}" aria-label="${g.label}（按 ${i + 1}）"><svg viewBox="0 0 24 24" aria-hidden="true">${GI[k]}</svg>${g.label}</button>`).join('');
  $('gest').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setGesture(b.dataset.g); }); }
// 手作袋：套着袋子捏，声音和样子都不一样（有的款只装在袋子里卖，就固定用那个袋子）
function bagUI(){ const d = stage && stage.def, forced = d && d.bag, id = forced ? d.bag : S.bag, B = BAGS[id];
  $('bagBtn').innerHTML = `<i class="sw sw-${id}"></i>${B.label}${forced ? (d.diy ? ' · 做时选的' : ' · 原装') : ''}`; $('bagBtn').disabled = !!forced;
  $('bagBtn').title = forced ? (d.diy ? '做的时候就选好袋子了，换不了' : '这款只装在袋子里卖，袋子换不了') : ''; if (forced) $('bagPick').hidden = true;
  $('bagPick').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b.dataset.b === id)); }
// 冻一下 / 倒放复原：倒放、慢动作回放的时候先藏起来；冻着的时候不用再冻；捏过才有得倒放
function sideUI(){ if (!stage) return; const busy = !!(stage.rw || stage.replay); $('stage').classList.toggle('busy', busy);
  $('frzBtn').hidden = busy || stage.frozen() || !!(mode && mode.kind === 'wax' && !mode.shown); $('rwBtn').hidden = busy || !stage.canRewind(); }
function doRewind(){ if (!stage || !stage.rewind()) return; $('sheet').hidden = true; $('hint').style.opacity = 0; }
function onRewound(){ $('hint').innerHTML = `又是完整的一颗了<small>每颗只能倒放一次 · 这遍捏完不返捏币</small>`; $('hint').style.opacity = 1; }
// 关灯：夜光款在黑暗里发光，越捏越亮
function lightUI(){ const on = !!(stage && stage.dark); $('stage').classList.toggle('dark', on); const b = $('lightBtn');
  b.setAttribute('aria-pressed', on); b.innerHTML = on ? SUN_I + '开灯' : MOON_I + '关灯'; }
const MOON_I = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 13.6A8.6 8.6 0 1 1 10.4 3.5a6.9 6.9 0 0 0 10.1 10.1z" fill="currentColor"/></svg>', SUN_I = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="4.3" fill="currentColor" stroke="none"/><path d="M12 2.2v2.4M12 19.4v2.4M2.2 12h2.4M19.4 12h2.4M5.07 5.07l1.7 1.7M17.23 17.23l1.7 1.7M5.07 18.93l1.7-1.7M17.23 6.77l1.7-1.7"/></svg>', RW_I = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12l9-5.8v11.6zM3 12l9-5.8v11.6z" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/></svg>';
function bagList(){ $('bagPick').innerHTML = Object.entries(BAGS).map(([k, b]) => { const lk = bagLocked(k);
  return `<button type="button" role="menuitemradio" data-b="${k}" aria-checked="${k === S.bag}"${lk ? ' class="lk" aria-disabled="true"' : ''}><i class="sw sw-${k}"></i><span><b>${b.label}</b><small>${lk ? `升到 Lv.${b.lv} 解锁` : b.say}</small></span></button>`; }).join(''); }
function buildBags(){ bagList();
  $('bagPick').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (bagLocked(b.dataset.b)){ toast(`升到 Lv.${BAGS[b.dataset.b].lv} 解锁${BAGS[b.dataset.b].label}`); return; } setBag(b.dataset.b); $('bagPick').hidden = true; $('bagBtn').setAttribute('aria-expanded', false); });
  $('bagBtn').addEventListener('click', () => { const h = !$('bagPick').hidden; $('bagPick').hidden = h; $('bagBtn').setAttribute('aria-expanded', !h); }); }
function setBag(id, quiet){ if (!BAGS[id] || bagLocked(id)) return; S.bag = id; save(); stage && stage.setBag(id); bagUI();
  if (!quiet){ Snd.init(); Snd.bag(id, 10); } }
function next(){ if (!left()){ closeStage(); return; } const i = nextUndone(); if (i < 0) return; S.qi = i; save(); loadCurrent(); }

function onMilestone(i){ const r = $('ring'); r.classList.remove('pulse'); void r.offsetWidth; r.classList.add('pulse'); }
function onTouch(){ $('sheet').hidden = true; if (mode){ if (mode.kind === 'flow'){ $('hint').style.opacity = 0; if (!mode.counted && !flowAnim && stage.presses >= 10) flowCount(); } else veilBar(); return; } $('hint').style.opacity = 0; const q = S.queue[S.qi]; if (q && !q.used){ q.used = true; save(); } }
function onProgress(pct){ const v = Math.min(1, (1 - pct / 100) / 0.9);
  $('shellPct').textContent = Math.round(v * 100); $('ringArc').setAttribute('stroke-dashoffset', (157.1 * (1 - v)).toFixed(1));
  $('ringArc').setAttribute('stroke', v >= 1 ? '#ff4f7b' : '#1d1d1f');
  if (!mode) return;
  if (mode.kind === 'flow'){ if (!mode.counted && !flowAnim && pct <= 90) flowCount(); }
  else veilBar(); }
function veilBar(){ if (!mode || mode.kind !== 'wax' || mode.shown || !stage) return; const u = $('hint').querySelector('.vbar u'); if (u) u.style.width = (stage.veilPct() * 100).toFixed(0) + '%'; }
function onDone(st){ if (mode) return soloDone(st);
  const q = S.queue[S.qi], d = byId[q.id], ch = q.ch, win = !!ch && st.combo > ch.c, again = q.done || !!(stage && stage.rwUsed);
  // 挑战局是免费的：赢了给 30，输了也给 10；别的照旧返六成；倒放复原后再捏一遍的不返
  const reward = again || q.blind ? 0 : ch ? (win ? 30 : 10) : d.diy ? (typeof q.paid === 'number' ? Math.round(q.paid * 0.6) : Math.min(20, Math.round(d.price * 0.6))) : Math.round(d.price * 0.6);
  const first = !d.diy && !S.met.includes(d.id); if (first) S.met.push(d.id);
  const lvr = LV.add(S, LV.gain(st, { first, again }), ITEMS); S.coins += lvr.coins;
  if (lvr.to > lvr.from){ stage && stage.setPerks(LV.perks(lvr.to)); bagList(); setTimeout(() => Snd.chime(4), 1300); }
  S.coins += reward; q.done = true; if (!again) S.played++; S.best = Math.max(S.best, st.combo | 0); if (!again){ run.n++; run.coins += reward; } lastRun = { d, st }; save(); coinsUI(); markTray();
  if (reward) setTimeout(() => Snd.coin(), 350);
  renderSheet(q, d, st, reward, lvr); }
function renderSheet(q, d, st, reward, lvr){ const ch = q.ch, win = !!ch && st.combo > ch.c, last = !!q.wax || !left(), sh = $('sheet'); sh.hidden = false;
  const thank = S.from && !S.thanked;
  sh.innerHTML = `<h3>${ch ? (win ? `赢了 ${esc(ch.n)}！` : `差一点，没赢 ${esc(ch.n)}`) : last && !q.wax ? '这一篮全捏酥了' : '捏酥了'}</h3>
    ${ch ? `<p class="vs"><span>你<b class="num">×${st.combo}</b></span><i>VS</i><span>${esc(ch.n)}<b class="num">×${ch.c}</b></span></p>` : ''}
    <div class="stats"><span><b>${st.cracks}</b>道裂纹</span><span><b>×${st.combo}</b>最高连击</span><span><b>${st.peels}</b>片掉皮</span>${st.fill ? `<span><b>${st.popped ? '爆了' : '还没'}</b>${st.popped ? st.fill + '浆' : '爆浆'}</span>` : ''}${st.beads ? `<span><b>${st.beads}</b>颗蹦出来</span>` : ''}<span><b>${st.secs}</b>秒</span></div>
    ${lvr ? xpBlock(lvr) : ''}
    <div class="reward">${reward ? `<span class="pill num"><i class="coin"></i>+${reward}</span>` : `<span class="soft">${q.blind ? '收纳盒里取出来的，不返捏币' : '重捏的不返捏币'}</span>`}${!q.wax && last && run.n > 1 ? `<span class="soft">这篮 ${run.n} 颗，共返 ${run.coins}</span>` : ''}
      <button class="primary" type="button" data-sh="${q.wax ? 'again' : 'next'}">${q.wax ? `再拆一颗 · ${WAX_COST} 币` : last ? (q.blind ? '回收纳盒' : '回店里') : '下一颗'}</button></div>
    ${thank ? `<button class="primary pink wide" type="button" data-sh="thank">给 ${esc(S.from.name)} 回礼 · Ta 能领 40 捏币</button>` : ''}
    ${stage && stage.canRewind() ? '<button class="ghost wide rwbtn" type="button" data-sh="rw">' + RW_I + '倒放复原 · 变回完整一颗（每颗一次）</button>' : ''}
    <div class="share"><button type="button" class="ghost" data-sh="post">晒战绩${shareLeft() ? '<em>+10</em>' : ''}</button>${d.bb ? '' : `<button type="button" class="ghost" data-sh="dare">${ch ? '回敬挑战' : '发起挑战'}</button><button type="button" class="ghost" data-sh="gift">${d.diy ? '发给朋友捏爆它<em>免费</em>' : '送好友一颗' + (giftFree() ? '<em>免费</em>' : '')}</button>`}</div>
    ${d.diy ? '<button class="ghost wide" type="button" data-sh="remake">照这个改一改，再做一颗</button>' : ''}
    ${st.fill && !st.popped ? '<p class="soft">还没爆浆！接着捏，憋足了劲就会爆。</p>' : ''}`;
  sh.onclick = e => { const b = e.target.closest('[data-sh]'); if (!b) return; const k = b.dataset.sh; Snd.init();
    if (k === 'next'){ const back = !!q.blind && !left(); next(); if (back) setTimeout(openStock, 80); }
    else if (k === 'again'){ closeStage(); startWax(); }
    else if (k === 'rw') doRewind();
    else if (k === 'remake'){ const R = DIY.parse(d.id); closeStage(); if (R) MAKER.open({ R, view: 'confirm', edit: true }); }
    else if (k === 'post' || k === 'dare') postRun(k);
    else if (k === 'thank') sendLink(`谢谢你送的捏币！我捏完第一颗啦，点开领 40 捏币回礼：`, L.thank(), ok => { if (!ok) return; S.thanked = true; save(); b.remove(); });
    else if (k === 'gift'){ const c = d.diy || giftFree() ? 0 : d.price; if (c > S.coins){ toast(`再送一颗要 ${c} 捏币，不够啦`); return; }
      sendLink(d.diy ? `我亲手做了一颗「${d.name}」，发给你捏爆它，点开就能捏：` : `送你一颗「${d.name}」脆皮捏捏，点开就能捏，咔嚓一声超解压：`, L.gift(d.id), ok => { if (!ok) return; S.coins -= c; if (!c && !d.diy) S.giftDay = today(); save(); coinsUI();
        if (!c && !d.diy) b.innerHTML = '送好友一颗'; if (c) toast(`送出去啦，花了 ${c} 捏币`); }); } }; }

// 结算里的经验条；升级了上面再多一块写送了什么
function xpBlock(r){ const o = LV.of(S.xp);
  return (r.to > r.from ? `<div class="lvup"><b>升级啦 · Lv.${r.to} ${LV.title(r.to)}</b><span>${esc(rewardText(r))}</span></div>` : '')
    + `<div class="xp"><p><b>Lv.${o.lv} ${LV.title(o.lv)}</b><em class="num">+${r.x} 经验</em></p><span class="lvbar"><i style="width:${(o.pct * 100).toFixed(1)}%"></i></span></div>`; }

// ---- 绑定 ----
function start(saved){
  let fresh = true;
  try { const ls = JSON.parse(localStorage.getItem(KEY) || 'null'); if (ls){ Object.assign(S, ls); fresh = false; } } catch (e){}
  if (saved && typeof saved.coins === 'number'){ Object.assign(S, saved); fresh = false; }
  clean(); readLink(fresh); save();
  buildShop(); renderShop(); buildGest(); setGesture(gest, true); buildBags(); setBag(S.bag, true);
  if (inbox && inbox.coin) setTimeout(() => { const c = $('coinBtn'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }, 300);
  MAKER.init({ bagLocked, diyFree, coins: () => S.coins, recent: () => S.recipes, toast, earn: openEarn, start: diyStart, share: shareRecipe });
  $('mkCard').addEventListener('click', () => { Snd.init(); Snd.click(); MAKER.open(); });
  bindBB(); bindSolo();
  $('goBtn').addEventListener('click', go);
  $('clearBtn').addEventListener('click', () => { S.basket = {}; renderShop(); save(); });
  $('randBtn').addEventListener('click', randomPick);
  $('resumeBtn').addEventListener('click', () => openStage());
  $('inboxBtn').addEventListener('click', inboxGo);
  $('inviteBtn').addEventListener('click', () => { Snd.init(); Snd.click(); openEarn(); });
  $('coinBtn').addEventListener('click', () => { Snd.init(); Snd.click(); openEarn(); });
  $('lvCard').addEventListener('click', () => { Snd.init(); Snd.click(); openLv(); });
  $('backBtn').addEventListener('click', closeStage);
  $('reformBtn').addEventListener('click', () => stage && stage.reform());
  $('frzBtn').addEventListener('click', () => { if (stage && stage.freeze()){ $('hint').style.opacity = 0; $('sheet').hidden = true; } });
  $('rwBtn').addEventListener('click', doRewind);
  $('lightBtn').addEventListener('click', () => { if (!stage) return; stage.setDark(!stage.dark); lightUI(); });
  $('skipBtn').addEventListener('click', next);
  // 弹层
  document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(m.id); }));
  $('meName').addEventListener('change', e => { const v = clip(e.target.value); if (v){ S.me.name = v; save(); } e.target.value = S.me.name; });
  $('invPoster').addEventListener('click', () => { closeModal('earn'); invitePoster(); });
  $('invCopy').addEventListener('click', () => sendLink(`${S.me.name} 请你来捏脆皮捏捏，咔嚓一声超解压！第一次来送 60 捏币：`, L.invite(), () => {}));
  $('lockList').addEventListener('click', e => { const b = e.target.closest('[data-buy]'); if (b) buyUnlock(b.dataset.buy); const a = e.target.closest('[data-ad]'); if (a) watchAd(a.dataset.ad); });
  $('adBtn').addEventListener('click', () => watchAd(null));
  $('signBtn').addEventListener('click', doSign);
  $('fanBtn').addEventListener('click', claimFan); $('fanBtn2').addEventListener('click', claimFan);
  $('pvShare').addEventListener('click', posterShare);
  $('pvCopy').addEventListener('click', () => pv && copyText(pv.text + pv.url).then(ok => ok ? toast('链接已复制，去微信粘贴发给好友') : showLink(pv.text + pv.url)));
  $('soundBtn').addEventListener('click', e => { Snd.on = !Snd.on; Snd.init(); const b = e.currentTarget;
    b.setAttribute('aria-pressed', Snd.on); b.setAttribute('aria-label', Snd.on ? '关掉声音' : '打开声音'); $('sndWave').style.opacity = Snd.on ? 1 : 0.15; });
  addEventListener('keydown', e => {
    if (e.key === 'Escape' && openModals().length){ closeModal(openModals().pop().id); return; }
    if ($('stage').hidden || !stage || openModals().length) return;
    if (e.code === 'Space' && !e.repeat && !e.target.closest('button')){ e.preventDefault(); if (mode && !soloPay()) return; stage.keyPress(true); }
    else if (/^[1-5]$/.test(e.key)) setGesture(Object.keys(GEST)[+e.key - 1]);
    else if (e.key === 'ArrowUp' && mode && mode.kind === 'flow'){ e.preventDefault(); flowGo(); }
    else if (e.key === 'Escape') closeStage(); });
  addEventListener('keyup', e => { if (e.code === 'Space' && stage) stage.keyPress(false); });
  window.claude?.hot?.snapshot?.(() => S); }

window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
})();
