// 做捏捏的界面：6 步做一颗（面团 → 拌料 → 挤馅 → 刷蜡壳 → 装饰 → 冻一下·装袋）→ 确认配方（每样用料标价、有合计）→ 开捏
// 配方、价钱、画壳都在 diy.js；这里只管界面。付钱、进捏捏台、存档交给 app.js（init 时传进来）
(function(){
const D = window.CP_DIY, { T, find } = D, { FILL, BAGS, CORE, Stage, Dough, drawThumb, forgetThumb, forget, Snd } = window.CP;
let API = null, M = null, pvT = 0, lastFocus = null, LV = null;   // LV = 预览里那颗真的能按的面团（引擎的舞台，只建一次，每步换位置）
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clone = R => JSON.parse(JSON.stringify(R));
const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
const CHEV_R = '<svg class="cr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
const STEPS = [
  ['选面团', '先选颜色，再选手感'],
  ['拌料', '最多两样，壳裂开了才露出来'],
  ['挤馅', '选一种馅，挤得越多，爆得越猛'],
  ['刷蜡壳', '层数越多越脆，也越难按下去'],
  ['装饰', '趁蜡没干撒上去，最多两样'],
  ['冻一下，装袋', '最后一步，起个名字就能捏']
];
const ROW_STEP = [0, 0, 1, 2, 2, 3, 3, 3, 4, 5, 5];   // 确认页每一行点进去回到哪一步
const waxText = n => n <= 6 ? '很薄：指尖一碰就碎成细渣，几乎不顶手' : n <= 14 ? '偏薄：一按就裂，碎成小片，声音轻' : n <= 22 ? '适中：先顶一下手，再裂成中块，咔嚓声最清楚' : '很厚：要用力顶，不容易裂，裂开就是大块厚板，声音最响（黄油脆皮）';
const toggle = (a, v) => a.includes(v) ? a.filter(x => x !== v) : a.length >= 2 ? [a[1], v] : a.concat(v);
const nameOf = R => D.cleanName(R.name) || D.autoName(R, M ? M.nk : 0);
const withName = R => Object.assign(clone(R), { name: nameOf(R) });

// 和馅撞色的两个颜色：跟馅的颜色离得最远的
function recColors(R){ const f = D.fillRGB(R).split(',').map(Number);
  return T.color.map(c => { const q = D.rgbOf(c[2]); return [c[0], (f[0] - q[0]) ** 2 + (f[1] - q[1]) ** 2 + (f[2] - q[2]) ** 2]; }).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]); }

function bagLook(b){ return { none: ['0', 'none'], clear: ['1.5px solid rgba(150,150,165,.55)', 'linear-gradient(135deg,rgba(255,255,255,.6),rgba(255,255,255,.05) 40%,rgba(255,255,255,.3))'], frost: ['1.5px solid rgba(150,150,165,.5)', 'rgba(255,255,255,.66)'],
  bubble: ['1.5px solid rgba(150,150,165,.55)', 'radial-gradient(circle,rgba(255,255,255,.85) 0 3px,rgba(255,255,255,0) 4px) 0 0/16px 16px'], holo: ['1.5px solid rgba(190,150,255,.7)', 'linear-gradient(120deg,rgba(255,150,200,.28),rgba(150,220,255,.28),rgba(200,255,170,.28))'],
  gold: ['1.5px solid rgba(214,170,60,.8)', 'linear-gradient(120deg,rgba(255,226,140,.34),rgba(255,248,210,.2),rgba(236,190,80,.34))'] }[b] || ['0', 'none']; }

const opt = (k, on, name, pr, feel) => `<button type="button" class="mk-opt" data-f="${k}" data-act="pick" data-k="${k}" aria-pressed="${on}"><span class="r1"><b>${name}</b><span class="pr">${pr} 币</span></span><small>${feel}</small></button>`;
const feelCard = R => `<div class="mk-feel" id="mkFeel" role="group" aria-label="这颗的手感">${D.feel(R).map(b => `<div class="fl"><span class="k">${b.k}</span><i class="bar"><b style="width:${Math.round(8 + b.v * 92)}%"></b></i><span class="w">${b.w}</span></div>`).join('')}</div>`;
const coinTotal = n => `<i class="coin"></i><span id="mkTot">${n}</span>`;

const dcolBlock = R => `<div class="mk-blk mk-dc"><div class="mk-h"><b>面团的颜色</b><span>原色免费，换色 +1 币</span></div>
  <div class="mk-fcols" role="group" aria-label="面团的颜色">${T.dcol.map(([hex, n]) => `<button type="button" data-f="dcol:${hex || 'x'}" data-act="pick" data-k="dcol:${hex || 'x'}" aria-pressed="${R.dcol === hex}" aria-label="${n}${hex ? '，1 币' : '，免费'}"><i class="sw" style="background:radial-gradient(circle at 36% 30%,rgba(255,255,255,.6),${D.doughHex({ dcol: hex })} 62%)"></i><small>${n}</small></button>`).join('')}</div></div>`;

// ---- 6 个步骤 ----
function stepBody(s, R){
  if (s === 0) return `<div class="mk-opts">${T.core.map(([k, n, f, p]) => opt('core:' + k, R.core === k, n, p, f)).join('')}</div>`;
  if (s === 1) return `<div class="mk-opts">${T.mix.map(([k, n, f, p]) => opt('mix:' + k, R.mix.includes(k), n, p, f)).join('')}${opt('mix:none', !R.mix.length, '不加', 0, '纯面团，手感最干净')}</div>`;
  if (s === 2) return `<div class="mk-seg" role="group" aria-label="馅量">${T.amt.map(([n, p], i) => `<button type="button" data-f="amt:${i}" data-act="pick" data-k="amt:${i}" aria-pressed="${R.amt === i}"><b>${n}</b><small>+${p} 币</small></button>`).join('')}</div>
    <p class="mk-note">${T.amt[R.amt][3]}</p>
    <div class="mk-fills" role="group" aria-label="馅">${T.fill.map(([k, n, p]) => `<button type="button" data-f="fill:${k}" data-act="pick" data-k="fill:${k}" aria-pressed="${R.fill === k}" aria-label="${n}，${p} 币"><i class="sw" style="background:radial-gradient(circle at 36% 30%,rgba(255,255,255,.6),rgb(${R.fill === k ? D.fillRGB(R) : FILL[k].col}) 60%)"></i><span>${n}</span><small>${p} 币</small></button>`).join('')}</div>`;
  if (s === 3){ const rec = recColors(R);
    return `<div class="mk-blk"><div class="mk-h"><label for="mkLayers"><b>层数</b></label><span>每 6 层 1 币 · 现在 <em id="mkLp">${D.layerPrice(R.layers)}</em> 币</span></div>
      <div class="mk-range"><input id="mkLayers" type="range" min="1" max="30" value="${R.layers}" aria-valuetext="${R.layers} 层"><output id="mkLn" class="num">${R.layers} 层</output></div>
      <div class="mk-sec"><div id="mkSec">${secView(R)}</div><p class="mk-note" id="mkWax">${waxText(R.layers)}</p></div></div>
      <div class="mk-blk"><div class="mk-h"><b>颜色</b><span>带粉点的是和馅撞色的推荐</span></div>
      <div class="mk-colors" role="group" aria-label="颜色">${T.color.map(([k, n, hex, p]) => `<button type="button" data-f="color:${k}" data-act="pick" data-k="color:${k}" aria-pressed="${R.color === k}" aria-label="${n}，${p} 币${rec.includes(k) ? '，和馅撞色的推荐' : ''}"><i class="sw" style="background:radial-gradient(circle at 36% 30%,rgba(255,255,255,.55),${hex} 62%)"></i>${rec.includes(k) ? '<i class="rec"></i>' : ''}<small>${p} 币</small></button>`).join('')}</div></div>
      <div class="mk-blk"><div class="mk-h"><b>壳的手感</b></div>
      <div class="mk-seg four" role="group" aria-label="壳的手感">${T.shell.map(([k, n, f, p]) => `<button type="button" data-f="shell:${k}" data-act="pick" data-k="shell:${k}" aria-pressed="${R.shell === k}"><b>${n}</b><small>${p} 币</small></button>`).join('')}</div>
      <p class="mk-note">${find(T.shell, R.shell)[2]}</p></div>`; }
  if (s === 4) return `<div class="mk-opts">${T.deco.map(([k, n, f, p]) => opt('deco:' + k, R.deco.includes(k), n, p, f)).join('')}</div>`;
  const bags = Object.keys(T.bag).map(k => { const lk = API.bagLocked(k), on = R.bag === k;
    return `<button type="button" class="mk-opt" data-f="bag:${k}" data-act="pick" data-k="bag:${k}" aria-pressed="${on}"${lk ? ' aria-disabled="true"' : ''}><b>${BAGS[k].label}</b><small>${lk ? `${T.bag[k][0]} 币 · Lv.${BAGS[k].lv}` : `${T.bag[k][0]} 币`}</small></button>`; }).join('');
  return `<div class="mk-frz"><div><b>冻一下 <span class="pr">${T.freeze} 币</span></b><small>更脆、裂声更响、会冒冷气，约 90 秒回温</small></div>
      <button type="button" class="mk-sw" role="switch" aria-checked="${!!R.frz}" aria-label="冻一下，${T.freeze} 币" data-f="frz:1" data-act="pick" data-k="frz:1"><i></i></button></div>
    <div class="mk-blk"><div class="mk-h"><b>袋子</b><span>决定声音</span></div><div class="mk-bags">${bags}</div><p class="mk-note">${T.bag[R.bag][1]}</p></div>
    <div class="mk-blk"><div class="mk-h"><label for="mkName"><b>给它起个名字</b></label></div>
      <div class="mk-name"><input id="mkName" type="text" maxlength="10" autocomplete="off" spellcheck="false" value="${esc(nameOf(R))}"><button type="button" class="ghost" data-act="rename">换一个</button></div></div>`;
}
// 预览是一颗用同一个引擎画的面团（不能按，只用来看）：前三步是光面团（面团色、拌的料、馅），后面是带壳的整颗
const liveSlot = (cls = '') => `<div class="mk-stage${cls}"><div class="mk-live" data-live></div></div>`;
// 壳的横切面：一圈壳、里面是面团和馅。层数越多，圈越厚
function secView(R){ const t = (R.layers - 1) / 29, w = 1.2 + 11 * t, rx = 36, ry = 27, fc = D.fillRGB(R), fa = [7, 10, 13][R.amt], shell = find(T.color, R.color)[2];
  return `<svg viewBox="0 0 80 64" width="84" height="67" role="img" aria-label="壳的横切面：${R.layers} 层，壳${w < 4 ? '很薄' : w < 8 ? '厚度适中' : '很厚'}"><ellipse cx="40" cy="34" rx="${rx}" ry="${ry}" fill="${shell}"/><ellipse cx="40" cy="34" rx="${rx - w}" ry="${ry - w}" fill="${D.doughHex(R)}"/><ellipse cx="40" cy="35" rx="${fa}" ry="${fa * 0.7}" fill="rgb(${fc})"/><ellipse cx="40" cy="34" rx="${rx}" ry="${ry}" fill="none" stroke="rgba(0,0,0,.14)"/></svg>`; }

function viewStep(){
  const s = M.step, R = M.R, tot = D.price(R).total, free = API.diyFree(), last = s === 5;
  const sub = STEPS[s][1] + (s === 1 ? ` · 已选 ${R.mix.length}/2` : s === 4 ? ` · 已选 ${R.deco.length}/2` : '');
  const nextLabel = M.edit && !last ? '确认配方' : last ? '下一步：确认配方' : `下一步：${STEPS[s + 1][0]}`;
  const prog = STEPS.map((_, i) => `<i class="${i <= s ? 'f' : ''}"></i>`).join('');
  return `<header class="mk-top"><button type="button" class="mk-back" data-act="back" aria-label="${s ? '返回上一步' : '关闭'}">${CHEV}</button><div class="mk-prog" aria-hidden="true">${prog}</div><span class="mk-n num">${s + 1}/6</span></header>
  <div class="mk-body" id="mkBody"><div class="mk-title"><div><h2>${STEPS[s][0]}</h2><p class="sub">${sub}</p></div>${s === 1 || s === 4 ? '<button type="button" class="mk-skip" data-act="skip">跳过</button>' : ''}${s === 0 && API.recent().length ? `<button type="button" class="mk-skip" data-act="mine">我的配方 · ${API.recent().length}</button>` : ''}</div>
    ${liveSlot()}${s === 0 ? dcolBlock(R) : ''}${feelCard(R)}${stepBody(s, R)}</div>
  <footer class="mk-foot"><div class="mk-tot"><small>合计</small><b class="num">${coinTotal(tot)}</b>${free ? '<em>今日第 1 颗免费</em>' : ''}</div><button type="button" class="primary" data-act="${M.edit && !last ? 'confirm' : 'next'}">${nextLabel}</button></footer>`;
}

// ---- 确认配方：每样用料和价钱 + 合计 ----
function viewConfirm(){
  const R = M.R, pr = D.price(R), free = API.diyFree(), pay = free ? 0 : pr.total, coins = API.coins(), ok = pay <= coins, ret = Math.round(pay * 0.6);
  const rows = pr.rows.map((r, i) => `<button type="button" class="mk-row" data-act="jump" data-step="${ROW_STEP[i]}" aria-label="${r.k}：${esc(r.v)}，${r.p} 币，点一下去改"><span class="k">${r.k}</span><span class="v">${esc(r.v)}</span><span class="p num">${r.p}</span>${CHEV_R}</button>`).join('');
  return `<header class="mk-top"><button type="button" class="mk-back" data-act="back" aria-label="${M.shared ? '关闭' : '返回修改'}">${CHEV}</button><div class="mk-prog" aria-hidden="true">${STEPS.map(() => '<i class="f"></i>').join('')}</div><span class="mk-n"></span></header>
  <div class="mk-body" id="mkBody"><div class="mk-title"><div><h2>确认配方</h2><p class="sub">${M.shared ? esc(M.shared) + ' 分享的 · ' : ''}${esc(nameOf(R))} · 点一行可以回去改</p></div></div>
    ${liveSlot(' sm')}
    ${feelCard(R)}
    <div class="mk-card">${rows}
      <div class="mk-sum"><div><span>合计</span><span class="num${free ? ' strike' : ''}">${pr.total} 币</span></div>
        ${free ? `<div><span><i class="dot"></i>今日第 1 颗免费</span><span class="num">−${pr.total}</span></div>` : ''}
        <div class="big"><span>需要付</span><b class="num"><i class="coin"></i>${pay}</b></div></div></div>
    ${ok ? '' : `<p class="mk-warn">还差 ${pay - coins} 捏币 · <button type="button" data-act="earn">去赚捏币</button></p>`}</div>
  <footer class="mk-foot col"><button type="button" class="primary wide" data-act="go"${ok ? '' : ' disabled'}>${M.shared ? (pay ? `买同款 · ${pay} 币` : '今日免费 · 买这颗') : '开捏'}</button><button type="button" class="mk-share" data-act="share"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>分享配方<span>朋友点开能直接买同款</span></button><small>${free ? '今天免费的这颗不返捏币；第 2 颗起按合计付，捏完返 6 成' : `捏完返 6 成：${ret} 捏币`}</small></footer>`;
}

// ---- 我的配方：最近做过的 12 颗 ----
function viewMine(){
  const ids = API.recent().filter(id => D.parse(id));
  const rows = ids.map((id, i) => { const R = D.parse(id), d = D.def(id); return `<div class="mk-mrow"><button type="button" class="mk-mine" data-act="again" data-i="${i}"><canvas data-th="${i}" aria-hidden="true"></canvas><span class="t"><b>${esc(d.name)}</b><small>${find(T.core, R.core)[1]} · ${find(T.fill, R.fill)[1]} · ${R.layers} 层${find(T.color, R.color)[1]}壳</small></span><span class="pr num">${d.price} 币</span></button><button type="button" class="mk-mshare" data-act="shareMine" data-i="${i}" aria-label="分享「${esc(d.name)}」的配方，朋友点开能直接买同款"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4M8 8l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg></button></div>`; }).join('');
  return `<header class="mk-top"><button type="button" class="mk-back" data-act="back" aria-label="返回">${CHEV}</button><div class="mk-prog"></div><span class="mk-n"></span></header>
  <div class="mk-body" id="mkBody"><div class="mk-title"><div><h2>我的配方</h2><p class="sub">最近做过的 ${ids.length} 颗，点一颗再做，右边的按钮发给朋友</p></div></div>${rows || '<p class="mk-note">还没做过。先去做一颗吧。</p>'}</div>`;
}

// ---- 画 ----
// 预览用的那颗：只建一次舞台（一个 WebGL），每换一步就把它的两张画布搬进新的位置；选项一变就换一颗新面团
function liveEnsure(){ if (LV) return LV; const gl = document.createElement('canvas'), fx = document.createElement('canvas'); gl.className = 'mk-gl'; fx.className = 'mk-fx'; fx.setAttribute('aria-label', '预览'); fx.setAttribute('aria-hidden', 'true');
  const st = new Stage({ gl, fx, quiet: true, lite: true, dpr: 2, layout: (w, h) => ({ cx: w / 2, cy: h * 0.56, R: Math.min(w * 0.3, h * 0.38) }) }, {});
  LV = { st, gl, fx, key: '', id: '' }; return LV; }
function liveDetach(){ if (LV && LV.gl.parentNode){ LV.gl.remove(); LV.fx.remove(); } }
function liveKey(){ const s = M.view === 'confirm' ? 6 : M.step, R = clone(M.R); R.name = ''; if (s < 5) R.bag = 'none'; if (s < 5) R.frz = 0; return (s < 3 ? 'p' + s : 'f') + (s >= 5 ? 'b' : '') + '|' + D.enc(R); }
function liveLoad(force){ const slot = document.querySelector('#maker [data-live]'); if (!slot || !M){ if (LV) LV.st.stop(); return; }
  const L = liveEnsure(); if (L.gl.parentNode !== slot){ slot.prepend(L.fx); slot.prepend(L.gl); }
  L.st.resize(); const s = M.view === 'confirm' ? 6 : M.step, key = liveKey(); if (!force && key === L.key){ L.st.start(); return; }
  const R = clone(M.R); R.name = ''; const d = D.previewDef(R, Math.min(s, 3)); if (!d) return;
  if (L.id && L.id !== d.id){ forgetThumb(L.id); if (!D.parse(L.id)) forget(L.id); }
  L.key = key; L.id = d.id; L.st.stop(); L.st.load(d, d.bare ? new Dough(d, false) : undefined); L.st.userBag = 'none';
  const bag = s >= 5 ? R.bag : 'none'; L.st.bagId = bag; L.st.freshBag(); L.st.start();
  if (s >= 5 && R.frz) setTimeout(() => { if (LV && LV.key === key && !L.st.frozen()) L.st.freeze(); }, 350); }
function drawMine(){ document.querySelectorAll('#maker [data-th]').forEach(cv => { const id = API.recent().filter(x => D.parse(x))[+cv.dataset.th], d = id && D.def(id); if (d) drawThumb(cv, d); }); }

function render(focusKey){
  const root = $('maker'), old = root.querySelector('#mkBody'), top = old ? old.scrollTop : 0; liveDetach();
  root.innerHTML = M.view === 'confirm' ? viewConfirm() : M.view === 'mine' ? viewMine() : viewStep();
  const b = root.querySelector('#mkBody'); if (b) b.scrollTop = M.keepTop ? top : 0; M.keepTop = false;
  requestAnimationFrame(() => { if (!M) return; if (M.view === 'mine'){ liveDetach(); if (LV) LV.st.stop(); drawMine(); } else liveLoad(); });
  if (focusKey){ const el = root.querySelector(`[data-f="${focusKey}"]`); if (el) el.focus({ preventScroll: true }); } }

// ---- 操作 ----
function pick(k){ const R = M.R, [g, v] = k.split(':'); Snd.init(); Snd.click();
  if (g === 'core') R.core = v; else if (g === 'fill') R.fill = v; else if (g === 'amt') R.amt = +v; else if (g === 'shell') R.shell = v; else if (g === 'color') R.color = v; else if (g === 'dcol') R.dcol = v === 'x' ? '' : v;
  else if (g === 'mix') R.mix = v === 'none' ? [] : toggle(R.mix, v); else if (g === 'deco') R.deco = toggle(R.deco, v);
  else if (g === 'frz') R.frz = R.frz ? 0 : 1;
  else if (g === 'bag'){ if (API.bagLocked(v)){ API.toast(`${BAGS[v].label}要升到 Lv.${BAGS[v].lv} 才能用`); return; } R.bag = v; }
  if (!M.nameTouched) R.name = '';
  M.keepTop = true; render(k); }
function act(a, el){
  if (a === 'pick') return pick(el.dataset.k);
  Snd.init(); Snd.click();
  if (a === 'back'){ if (M.view === 'mine'){ M.view = M.from || 'step'; M.from = ''; render(); } else if (M.view === 'confirm' && M.shared){ close(); }   /* 好友分享来的：返回就关掉，不钻进步骤 */ else if (M.view === 'confirm' && M.viaMine){ M.view = 'mine'; M.from = M.viaMine; M.viaMine = ''; render(); }   /* 从“我的配方”点进来的：返回回到列表 */ else if (M.view === 'confirm'){ M.view = 'step'; M.step = 5; M.edit = false; render(); } else if (M.step > 0){ M.step--; render(); } else close(); }
  else if (a === 'next'){ if (M.step < 5){ M.step++; render(); } else { M.view = 'confirm'; M.edit = true; render(); } }
  else if (a === 'skip'){ if (M.step === 1) M.R.mix = []; else M.R.deco = []; M.step++; render(); }
  else if (a === 'confirm'){ M.view = 'confirm'; render(); }
  else if (a === 'share'){ API.share && API.share(clone(M.R)); }
  else if (a === 'shareMine'){ const id = API.recent().filter(x => D.parse(x))[+el.dataset.i], R = id && D.parse(id); if (R && API.share) API.share(clone(R)); }
  else if (a === 'jump'){ M.view = 'step'; M.step = +el.dataset.step; M.edit = true; M.viaMine = ''; M.shared = ''; render(); }
  else if (a === 'mine'){ M.from = 'step'; M.view = 'mine'; render(); }
  else if (a === 'again'){ const id = API.recent().filter(x => D.parse(x))[+el.dataset.i]; if (!id) return; M.R = clone(D.parse(id)); M.nameTouched = !!M.R.name; M.view = 'confirm'; M.edit = true; M.viaMine = M.from || 'step'; M.from = ''; render(); }
  else if (a === 'rename'){ M.nk = (M.nk || 0) + 1; M.R.name = ''; M.nameTouched = false; render('name'); const i = $('mkName'); if (i) i.value = D.autoName(M.R, M.nk); M.R.name = ''; }
  else if (a === 'earn'){ API.earn(); }
  else if (a === 'go') go(); }
function go(){ const R = withName(M.R), id = D.enc(R), d = D.def(id); if (!d) return; const free = API.diyFree(), pay = free ? 0 : d.price; if (pay > API.coins()) return;
  close(); API.start(id, pay, free); }

function open(o = {}){
  M = { step: 0, view: o.view || 'step', R: clone(o.R || D.DEF), edit: !!o.edit, from: '', nk: 0, nameTouched: !!(o.R && o.R.name), keepTop: false, shared: o.shared || '' };
  lastFocus = document.activeElement; const root = $('maker'); root.hidden = false; document.body.style.overflow = 'hidden'; render();
  const f = root.querySelector('.mk-opt,.mk-primary,.primary,.mk-back'); f && f.focus({ preventScroll: true }); }
function close(){ if (!M) return; clearTimeout(pvT); if (LV){ LV.st.stop(); liveDetach(); if (LV.id){ forgetThumb(LV.id); forget(LV.id); } LV.key = ''; LV.id = ''; } $('maker').hidden = true; $('maker').innerHTML = ''; M = null;
  document.body.style.overflow = $('stage').hidden ? '' : 'hidden'; lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true }); }

function init(api){ API = api; const root = $('maker');
  root.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && M) act(b.dataset.act, b); });
  root.addEventListener('input', e => { if (!M) return; const t = e.target;
    if (t.id === 'mkLayers'){ const n = +t.value; M.R.layers = n; t.setAttribute('aria-valuetext', n + ' 层'); $('mkLn').textContent = n + ' 层'; $('mkLp').textContent = D.layerPrice(n); $('mkWax').textContent = waxText(n); { const f = $('mkFeel'); if (f) f.outerHTML = feelCard(M.R); const sc = $('mkSec'); if (sc) sc.innerHTML = secView(M.R); } $('mkTot').textContent = D.price(M.R).total;
      clearTimeout(pvT); pvT = setTimeout(() => liveLoad(), 120); }
    else if (t.id === 'mkName'){ M.R.name = t.value; M.nameTouched = true; } });
  addEventListener('keydown', e => { if (e.key === 'Escape' && M && !document.querySelector('.modal:not([hidden])')){ e.preventDefault(); if (M.view !== 'step' || M.step) act('back', root); else close(); } }, true); }
function refresh(){ if (M){ M.keepTop = true; render(); } }
window.CP_MAKER = { init, open, close, refresh, isOpen: () => !!M };
})();
