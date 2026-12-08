// 店铺流程：按手感挑货 → 装篮子 → 开捏（可以套不同的手作袋）→ 捏酥了返捏币
(function(){
const ITEMS = window.CP_ITEMS, { Stage, Snd, drawThumb: drawNow, MAT, GEST, CORE, MAT_CORE, FILL, BAGS } = window.CP;
const coreOf = d => CORE[d.core || MAT_CORE[d.mat]], fillOf = d => d.fill ? FILL[d.fill.kind] : null;
// 缩略图要现场渲染，一帧只画一张，免得一打开页面卡住
const thumbQ = []; let thumbBusy = false;
function drawThumb(cv, def){ thumbQ.push([cv, def]); if (!thumbBusy){ thumbBusy = true; requestAnimationFrame(pumpThumbs); } }
function pumpThumbs(){ const t0 = performance.now(); while (thumbQ.length && performance.now() - t0 < 12){ const [cv, def] = thumbQ.shift(); if (cv.isConnected) drawNow(cv, def); }
  if (thumbQ.length) requestAnimationFrame(pumpThumbs); else thumbBusy = false; }
const $ = id => document.getElementById(id);
const byId = Object.fromEntries(ITEMS.map(d => [d.id, d]));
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
let S = { coins: 120, basket: {}, queue: [], qi: 0, bag: 'clear' };
let stage = null, run = { n: 0, coins: 0 }, gift = '', filter = 'all';

function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e){} }
function clean(){
  if (typeof S.coins !== 'number' || !isFinite(S.coins)) S.coins = 120;
  const b = {}; for (const k in S.basket || {}) if (byId[k] && S.basket[k] > 0) b[k] = Math.min(9, S.basket[k] | 0); S.basket = b;
  S.queue = Array.isArray(S.queue) ? S.queue.filter(q => q && byId[q.id]) : []; S.qi = Math.max(0, Math.min(S.qi | 0, S.queue.length - 1));
  if (S.queue.length && S.queue.every(q => q.done)){ S.queue = []; S.qi = 0; }
  if (!BAGS[S.bag]) S.bag = 'clear'; }
const cost = () => Object.entries(S.basket).reduce((s, [k, n]) => s + byId[k].price * n, 0);
const count = () => Object.values(S.basket).reduce((s, n) => s + n, 0);
const left = () => S.queue.filter(q => !q.done).length;
const bars = n => [1, 2, 3, 4, 5].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('');
const matTag = d => `<span class="mtag"><i class="mdot" style="--mc:${MC[d.mat]}"></i>${MAT[d.mat].label}</span>`;

function coinsUI(){ $('coinChip').textContent = S.coins; }

// ---- 货架 ----
function buildShop(){
  const mats = [...new Set(ITEMS.map(d => d.mat))];
  $('seg').innerHTML = [['all', '全部'], ['fill', '💥 爆浆'], ...mats.map(m => [m, MAT[m].label])].map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === filter}">${l}</button>`).join('');
  $('seg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; filter = b.dataset.k; applyFilter(); });
  const grid = $('grid');
  grid.innerHTML = ITEMS.map(d => `<article class="card" data-id="${d.id}" data-mat="${d.mat}" data-fill="${d.fill ? 1 : ''}" style="--tint:${d.tint}">
    <button class="pick" type="button" aria-label="把一颗${d.name}装进篮子"><canvas></canvas><span class="badge num" hidden></span></button>
    <div class="meta">
      <div class="row1"><h3>${d.name}</h3><span class="price num">${d.price}<small>币</small></span></div>
      <p class="matline"><i class="mdot" style="--mc:${MC[d.mat]}"></i>${MAT[d.mat].label}<span>${MAT[d.mat].feel}</span></p>
      <p class="tags"><span class="tg">芯 · ${coreOf(d).label}</span>${fillOf(d) ? `<span class="tg boom">爆浆 · ${fillOf(d).label}</span>` : ''}${coreOf(d).string > 0.5 ? '<span class="tg">拉丝</span>' : ''}</p>
      <p class="desc">${d.desc}</p>
      <div class="row2">
        <div class="meters"><span class="meter">脆 ${bars(d.crisp)}</span><span class="meter">软 ${bars(d.soft)}</span></div>
        <div class="qty"><button type="button" class="sub" aria-label="${d.name}少一颗">−</button><b class="num">0</b><button type="button" class="add" aria-label="${d.name}多一颗">+</button></div>
      </div>
    </div>
  </article>`).join('');
  grid.addEventListener('click', e => { const card = e.target.closest('.card'); if (!card) return; const id = card.dataset.id;
    if (e.target.closest('.sub')) change(id, -1); else if (e.target.closest('.add') || e.target.closest('.pick')) change(id, 1); });
  const paint = () => grid.querySelectorAll('.card').forEach(c => { if (c.offsetParent) drawThumb(c.querySelector('canvas'), byId[c.dataset.id]); });
  let t = 0, lastW = 0; new ResizeObserver(() => { const w = grid.clientWidth; if (w === lastW) return; lastW = w; clearTimeout(t); t = setTimeout(paint, 80); }).observe(grid);
  applyFilter(); }

function applyFilter(){
  $('seg').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === filter));
  $('segNote').textContent = filter === 'all' ? '全都捏哪儿留哪儿、不回弹。芯有六种：超轻粘土綿密、糯米团拉丝、云朵泥蓬松、水感泥软到化开、奶油泥细腻、麦芽糖芯黏糊。' : filter === 'fill' ? '一直捏，越捏越鼓，壳一破里面的馅“噗”地爆出一大坨。套个袋子捏，馅会糊满袋子。' : `${MAT[filter].label}：${MAT[filter].feel}`;
  $('grid').querySelectorAll('.card').forEach(c => { const show = filter === 'all' || (filter === 'fill' ? !!c.dataset.fill : c.dataset.mat === filter); c.hidden = !show;
    const cv = c.querySelector('canvas'); if (show && !cv.dataset.p){ cv.dataset.p = 1; drawThumb(cv, byId[c.dataset.id]); } }); }

function change(id, k){ const n = Math.max(0, Math.min(9, (S.basket[id] || 0) + k));
  if (n) S.basket[id] = n; else delete S.basket[id];
  if (k > 0){ Snd.init(); Snd.add(); } renderShop(); save(); }

function renderShop(){
  if (S.coins < MIN_PRICE && !left() && !count()){ S.coins += 60; gift = '捏币用完了，店里送你 60 捏币。'; save(); }
  coinsUI();
  document.querySelectorAll('.card').forEach(c => { const n = S.basket[c.dataset.id] || 0; c.classList.toggle('on', n > 0);
    const b = c.querySelector('.badge'); b.hidden = !n; b.textContent = n; c.querySelector('.qty b').textContent = n; });
  const n = count(), total = cost(), th = $('thumbs'); th.innerHTML = '';
  Object.entries(S.basket).flatMap(([k, m]) => Array(m).fill(k)).slice(0, 6).forEach(k => { const cv = document.createElement('canvas'); th.appendChild(cv); drawThumb(cv, byId[k]); });
  $('sum').innerHTML = n ? `<b>${n}</b> 颗 · <b>${total}</b> 捏币${total > S.coins ? `<span class="warn">还差 ${total - S.coins} 捏币，少选几颗</span>` : ''}`
                         : '篮子还是空的。点卡片装一颗，或者让店员随机配。';
  $('goBtn').disabled = !n || total > S.coins; $('goBtn').textContent = n ? `开捏 ${n} 颗` : '开捏'; $('clearBtn').hidden = !n;
  const r = $('resume');
  if (left()){ r.hidden = false; $('resumeText').textContent = `上一篮还有 ${left()} 颗没捏完`; $('resumeBtn').hidden = false; }
  else if (gift){ r.hidden = false; $('resumeText').textContent = gift; $('resumeBtn').hidden = true; }
  else r.hidden = true; }

// 随机配一袋：尽量每种手感各来一颗
function randomPick(){ S.basket = {}; let budget = S.coins; const used = new Set();
  for (let i = 0; i < 5; i++){ let ok = ITEMS.filter(d => d.price <= budget && !used.has(d.mat)); if (!ok.length) ok = ITEMS.filter(d => d.price <= budget); if (!ok.length) break;
    const d = ok[(Math.random() * ok.length) | 0]; S.basket[d.id] = (S.basket[d.id] || 0) + 1; budget -= d.price; used.add(d.mat); }
  Snd.init(); Snd.add(); renderShop(); save(); }

function go(){ const total = cost(); if (!count() || total > S.coins) return; Snd.init();
  S.coins -= total; S.queue = [...S.queue.filter(q => !q.done), ...ITEMS.flatMap(d => Array(S.basket[d.id] || 0).fill(0).map(() => ({ id: d.id, done: false })))];
  S.qi = 0; S.basket = {}; run = { n: 0, coins: 0 }; gift = ''; save(); openStage(); }

// ---- 捏捏台 ----
function openStage(){ $('stage').hidden = false; document.body.style.overflow = 'hidden';
  if (!stage){ stage = new Stage({ gl: $('cvGL'), fx: $('cv') }, { onProgress, onDone, onTouch, onMilestone }); $('nogl').hidden = stage.ok; setGesture(gest, true); setBag(S.bag, true); }
  stage.resize(); coinsUI(); buildTray();
  const i = S.queue.findIndex(q => !q.done); S.qi = i < 0 ? 0 : i; loadCurrent(); stage.start(); $('cv').focus({ preventScroll: true }); }
function closeStage(){ if (stage) stage.stop(); $('stage').hidden = true; document.body.style.overflow = '';
  if (!left()){ S.queue = []; S.qi = 0; } save(); renderShop(); }
function loadCurrent(){ const q = S.queue[S.qi]; if (!q) return closeStage(); const d = byId[q.id];
  stage.load(d); $('stage').style.setProperty('--tint', d.tint);
  $('nowName').textContent = d.name;
  $('nowIdx').innerHTML = `${matTag(d)} · ${coreOf(d).label}${d.fill ? ' · 会爆浆' : ''} · 第 ${S.qi + 1}/${S.queue.length} 颗`;
  $('hint').innerHTML = d.fill ? `一直捏，捏到爆浆<small>里面是${fillOf(d).label} · 点下面的袋子按钮能换袋子</small>` : `按住，往下压<small>掉到桌上的碎片也能戳碎 · 下面换手势</small>`;
  $('sheet').hidden = true; $('hint').style.opacity = 1; markTray(); }
function buildTray(){ const t = $('tray'); t.innerHTML = '';
  S.queue.forEach((q, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'q'; b.setAttribute('aria-label', `换成第${i + 1}颗 ${byId[q.id].name}`);
    const cv = document.createElement('canvas'); b.appendChild(cv); t.appendChild(b); drawThumb(cv, byId[q.id]);
    b.addEventListener('click', () => { if (i === S.qi) return; S.qi = i; save(); loadCurrent(); }); }); }
function nextUndone(){ for (let s = 1; s < S.queue.length; s++){ const i = (S.qi + s) % S.queue.length; if (!S.queue[i].done) return i; } return -1; }
function markTray(){ [...$('tray').children].forEach((b, i) => { b.classList.toggle('cur', i === S.qi); b.classList.toggle('done', !!S.queue[i]?.done); });
  const cur = $('tray').children[S.qi]; cur && cur.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  const k = $('skipBtn'); if (!left()){ k.textContent = '回店里'; k.disabled = false; } else { k.textContent = '下一颗'; k.disabled = nextUndone() < 0; } }
function setGesture(id, quiet){ if (!GEST[id]) return; gest = id; stage && stage.setGesture(id);
  $('gest').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.g === id)); $('gtip').textContent = GEST[id].tip;
  if (!quiet){ Snd.init(); Snd.click(); } }
function buildGest(){ $('gest').innerHTML = Object.entries(GEST).map(([k, g], i) => `<button type="button" data-g="${k}" aria-pressed="${k === gest}" aria-label="${g.label}（按 ${i + 1}）"><svg viewBox="0 0 24 24" aria-hidden="true">${GI[k]}</svg>${g.label}</button>`).join('');
  $('gest').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setGesture(b.dataset.g); }); }
// 手作袋：套着袋子捏，声音和样子都不一样
function buildBags(){ $('bagPick').innerHTML = Object.entries(BAGS).map(([k, b]) => `<button type="button" role="menuitemradio" data-b="${k}" aria-checked="${k === S.bag}"><span class="bi">${b.icon}</span><span><b>${b.label}</b><small>${b.say}</small></span></button>`).join('');
  $('bagPick').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; setBag(b.dataset.b); $('bagPick').hidden = true; $('bagBtn').setAttribute('aria-expanded', false); });
  $('bagBtn').addEventListener('click', () => { const h = !$('bagPick').hidden; $('bagPick').hidden = h; $('bagBtn').setAttribute('aria-expanded', !h); }); }
function setBag(id, quiet){ if (!BAGS[id]) return; S.bag = id; save(); stage && stage.setBag(id);
  $('bagBtn').innerHTML = `<span class="bi">${BAGS[id].icon}</span>${BAGS[id].label}`; $('bagPick').querySelectorAll('button').forEach(b => b.setAttribute('aria-checked', b.dataset.b === id));
  if (!quiet){ Snd.init(); Snd.bag(id, 10); } }
function next(){ if (!left()){ closeStage(); return; } const i = nextUndone(); if (i < 0) return; S.qi = i; save(); loadCurrent(); }

function onMilestone(i){ const r = $('ring'); r.classList.remove('pulse'); void r.offsetWidth; r.classList.add('pulse'); }
function onTouch(){ $('hint').style.opacity = 0; $('sheet').hidden = true; }
function onProgress(pct){ const v = Math.min(1, (1 - pct / 100) / 0.9);
  $('shellPct').textContent = Math.round(v * 100); $('ringArc').setAttribute('stroke-dashoffset', (157.1 * (1 - v)).toFixed(1));
  $('ringArc').setAttribute('stroke', v >= 1 ? '#ff4f7b' : '#1d1d1f'); }
function onDone(st){ const q = S.queue[S.qi], d = byId[q.id];
  const reward = Math.round(d.price * 0.6);
  S.coins += reward; q.done = true; run.n++; run.coins += reward; save(); coinsUI(); markTray();
  setTimeout(() => Snd.coin(), 350);
  const last = !left(), sh = $('sheet'); sh.hidden = false;
  sh.innerHTML = `<h3>${last ? '这一篮全捏酥了' : '捏酥了'}</h3>
    <div class="stats"><span><b>${st.cracks}</b>道裂纹</span><span><b>${st.peels}</b>片掉皮</span><span><b>${st.embeds}</b>片揉进去</span>${st.fill ? `<span><b>${st.popped ? '爆了' : '还没'}</b>${st.popped ? st.fill + '浆' : '爆浆'}</span>` : ''}<span><b>${st.secs}</b>秒</span></div>
    <div class="reward"><span class="pill num"><i class="coin"></i>+${reward}</span>${last ? `<span class="soft">这篮 ${run.n} 颗，共返 ${run.coins}</span>` : ''}
      <button class="primary" type="button" id="sheetNext">${last ? '回店里' : '下一颗'}</button></div>
    <p class="soft">${st.fill && !st.popped ? '还没爆浆！接着捏，憋足了劲就会爆。' : '还想捏就接着捏：桌上的碎片一戳就碎，换成“揉”能把碎皮揉进面团里。'}</p>`;
  $('sheetNext').addEventListener('click', next); }

// ---- 绑定 ----
function start(saved){
  try { const ls = JSON.parse(localStorage.getItem(KEY) || 'null'); if (ls) Object.assign(S, ls); } catch (e){}
  if (saved && typeof saved.coins === 'number') Object.assign(S, saved);
  clean(); buildShop(); renderShop(); buildGest(); setGesture(gest, true); buildBags(); setBag(S.bag, true);
  $('goBtn').addEventListener('click', go);
  $('clearBtn').addEventListener('click', () => { S.basket = {}; renderShop(); save(); });
  $('randBtn').addEventListener('click', randomPick);
  $('resumeBtn').addEventListener('click', openStage);
  $('backBtn').addEventListener('click', closeStage);
  $('reformBtn').addEventListener('click', () => stage && stage.reform());
  $('skipBtn').addEventListener('click', next);
  $('soundBtn').addEventListener('click', e => { Snd.on = !Snd.on; Snd.init(); const b = e.currentTarget;
    b.setAttribute('aria-pressed', Snd.on); b.setAttribute('aria-label', Snd.on ? '关掉声音' : '打开声音'); $('sndWave').style.opacity = Snd.on ? 1 : 0.15; });
  addEventListener('keydown', e => { if ($('stage').hidden || !stage) return;
    if (e.code === 'Space' && !e.repeat && !e.target.closest('button')){ e.preventDefault(); stage.keyPress(true); }
    else if (/^[1-5]$/.test(e.key)) setGesture(Object.keys(GEST)[+e.key - 1]);
    else if (e.key === 'Escape') closeStage(); });
  addEventListener('keyup', e => { if (e.code === 'Space' && stage) stage.keyPress(false); });
  window.claude?.hot?.snapshot?.(() => ({ coins: S.coins, basket: S.basket, queue: S.queue, qi: S.qi, bag: S.bag })); }

window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
})();
