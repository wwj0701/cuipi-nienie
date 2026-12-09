// 做捏捏：自己配一颗。
// 配方就是一串选项，直接编进这颗的 id 里：dy_面团_夹心料_馅_馅量_壳_颜色_层数_装饰_冻_袋子_名字。
// 所以存档、送好友、发链接都不用服务器：拿着 id 就能原样做出同一颗。
(function(){
const { CORE, FILL, MIX, MAT, BAGS, forget, forgetThumb } = window.CP, H = window.CP_H;
const TAU = Math.PI * 2;

// ---- 材料表：[key, 中文名, 一句手感, 价钱（捏币）] ----
const T = {
  core: [['clay', '泥感', '偏硬，按出印子就留着，不回弹', 3], ['mochi', '胶感', '软糯拉丝，慢慢回弹', 4], ['cloud', '超软', '一碰就陷，松手马上弹回', 4], ['water', '水感', '软得发颤，弹得快，还会摊开', 5], ['cream', '丝滑', '顺滑，不拉丝，回弹适中', 4], ['malt', '麦芽糖', '黏糊拉长丝，按下去不回弹', 6], ['paste', '流心', '一压就摊开，凹下去慢慢流平', 6]],
  mix: [['pearl', '珍珠', '能挤出来，滚到桌上', 2], ['boba', '黑糖珍珠', '湿亮，一颗颗挤出来', 2], ['foam', '泡沫粒', '彩色小粒，捏着沙沙响', 1], ['glitter', '闪粉', '一闪一闪，越揉越散开', 3], ['perlite', '珍珠岩', '踩雪声，越捏越碎成粉', 1]],
  fill: [['cream', '奶油', 2, '奶油'], ['custard', '卡仕达', 2, '卡仕达'], ['choco', '巧克力酱', 3, '巧克力'], ['jam', '草莓酱', 3, '草莓'], ['taro', '芋泥', 3, '芋泥'], ['milk', '炼乳', 2, '炼乳'],
    ['yolk', '流油蛋黄', 5, '蛋黄'], ['mango', '芒果泥', 3, '芒果'], ['berry', '蓝莓酱', 3, '蓝莓'], ['heitang', '黑糖浆', 3, '黑糖'], ['matcha', '抹茶流心', 4, '抹茶'], ['cheese', '热芝士', 4, '芝士']],
  // 面团的颜色：[十六进制（空=原来的米白）, 名字]；换色 +1 币
  dcol: [['', '原色'], ['ffe08a', '奶黄'], ['ffb3c8', '樱粉'], ['c9b3ff', '薰衣草'], ['b4dc7c', '抹茶'], ['8fe0c8', '薄荷'], ['9fd0ff', '天蓝'], ['ffbe85', '蜜橘'], ['c9946a', '焦糖'], ['7a5440', '可可']],
  amt: [['一点点', 0, 0.07, '捏得久一点才爆，馅慢慢冒出来'], ['刚好', 2, 0.12, '捏几下就爆，一大坨涌出来'], ['爆满', 4, 0.18, '一碰就爆，喷得最远，满桌都是']],
  shell: [['frost', '糖霜', '沙沙掉渣，一捏就掉粉', 2, '糖霜球', 3000], ['crust', '厚壳', '先顶一下手，再塌下去', 3, '脆壳球', 2300], ['dough', '面团', '按哪儿留哪儿，不回弹', 1, '面团球', 2700], ['mochi', '麻薯', '一扯就拉长，软糯', 3, '麻薯球', 2500]],
  color: [['milk', '奶白', '#f6efe4', 0, '奶白'], ['yellow', '奶黄', '#f3d98b', 1, '奶黄'], ['peach', '蜜桃粉', '#f4b6b0', 1, '蜜桃'], ['taro', '芋泥紫', '#b9a2dc', 1, '芋泥'],
    ['matcha', '抹茶绿', '#a7b86a', 2, '抹茶'], ['caramel', '焦糖棕', '#b8743a', 1, '焦糖'], ['cocoa', '可可', '#5a3a2a', 1, '可可'], ['sky', '天空蓝', '#a9cde8', 2, '天空']],
  deco: [['sugar', '糖粉', '像下了一层雪', 1], ['cocoa', '可可粉', '哑光，一捏就散', 1], ['coconut', '椰蓉', '毛茸茸，会掉丝', 2], ['pistachio', '开心果碎', '绿色小碎粒', 3],
    ['berry', '冻干草莓碎', '粉红脆片', 3], ['choc', '巧克力脆片', '深色，会掉下来', 2], ['gold', '金箔', '闪金光，一片片', 4]],
  bag: { none: [0, '直接上手，馅会淌到桌上'], clear: [1, '咔啦咔啦脆响，越捏褶子越多'], frost: [2, '沙沙的闷响，按住的地方变透明'], bubble: [2, '一按“啪”破一个泡泡'], holo: [3, '哗啦哗啦像锡纸，闪彩虹光'], gold: [5, '哗啦哗啦像锡纸，闪金光'] },
  freeze: 2
};
const find = (list, k) => list.find(x => x[0] === k);
const DEF = { core: 'mochi', dcol: '', mix: ['pearl'], fill: 'jam', amt: 1, shell: 'frost', color: 'matcha', layers: 12, deco: ['sugar'], frz: 0, bag: 'clear', name: '' };
const layerPrice = n => Math.ceil(n / 6);
const dcolPrice = R => R.dcol ? 1 : 0;
const cleanName = s => String(s || '').replace(/[^一-龥A-Za-z0-9]/g, '').slice(0, 10);

// ---- 价钱：每一项用料一行，最后合计 ----
function price(R){
  const rows = [], add = (k, v, p) => rows.push({ k, v, p });
  add('面团', find(T.core, R.core)[1], find(T.core, R.core)[3]);
  add('面团色', find(T.dcol, R.dcol)[1], dcolPrice(R));
  add('拌料', R.mix.length ? R.mix.map(m => find(T.mix, m)[1]).join('、') : '不加', R.mix.reduce((s, m) => s + find(T.mix, m)[3], 0));
  add('馅', find(T.fill, R.fill)[1], find(T.fill, R.fill)[2]);
  add('馅量', T.amt[R.amt][0], T.amt[R.amt][1]);
  add('壳', find(T.shell, R.shell)[1], find(T.shell, R.shell)[3]);
  add('颜色', find(T.color, R.color)[1], find(T.color, R.color)[3]);
  add('层数', R.layers + ' 层', layerPrice(R.layers));
  add('装饰', R.deco.length ? R.deco.map(m => find(T.deco, m)[1]).join('、') : '不加', R.deco.reduce((s, m) => s + find(T.deco, m)[3], 0));
  add('冻一下', R.frz ? '冻一下' : '不冻', R.frz ? T.freeze : 0);
  add('袋子', BAGS[R.bag].label, T.bag[R.bag][0]);
  return { rows, total: rows.reduce((s, r) => s + r.p, 0) };
}

// ---- 名字：按颜色、馅、壳自动起，可以换 ----
function autoName(R, k = 0){
  const c = find(T.color, R.color)[4], f = find(T.fill, R.fill)[3], tail = find(T.shell, R.shell)[4], f2 = f === c ? '双份' + f : f;
  return [c + f2 + tail, f2 + '夹心' + c + '球', c + '色' + f2 + '爆浆球'][((k % 3) + 3) % 3].slice(0, 10);
}

// ---- 配方 ⇄ id ----
const enc = R => ['dy', R.core + (R.dcol ? '-' + R.dcol : ''), R.mix.join('-') || 'x', R.fill, R.amt, R.shell, R.color, R.layers, R.deco.join('-') || 'x', R.frz ? 1 : 0, R.bag, cleanName(R.name)].join('_');
function parse(id){
  const p = String(id).split('_'); if (p.length < 12 || p[0] !== 'dy') return null; const fq = p[3].split('-'), cq = p[1].split('-');   // 老配方里带的“馅色”“造型”已经取消，读到就忽略（朋友以前发的链接还能打开）
  const list = (s, tab) => { if (s === 'x') return []; const a = s.split('-'); return a.length <= 2 && a.every(k => find(tab, k)) ? a : null; };
  const dc = cq.slice(1).find(x => /^[0-9a-f]{6}$/.test(x)) || '';
  const R = { core: cq[0], dcol: dc, mix: list(p[2], T.mix), fill: fq[0], amt: +p[4], shell: p[5], color: p[6], layers: +p[7], deco: list(p[8], T.deco), frz: p[9] === '1' ? 1 : 0, bag: p[10], name: cleanName(p.slice(11).join('')) };
  if (!find(T.core, R.core) || !find(T.dcol, R.dcol) || !R.mix || !find(T.fill, R.fill) || !(R.amt === 0 || R.amt === 1 || R.amt === 2) || !find(T.shell, R.shell) || !find(T.color, R.color)
    || !(R.layers >= 1 && R.layers <= 30 && R.layers === Math.round(R.layers)) || !R.deco || !T.bag[R.bag] || !BAGS[R.bag]) return null;
  return R;
}

// ---- 手感：每个选项真的改引擎里的参数，而且拉得很开 ----
// 面团：cr = 直接覆盖这颗的“芯”（软、坡度、光泽、透光、拉丝）；k = 在壳的材质上乘一个倍数（拉得动不动、跟不跟手、摊不摊平、壳顶不顶手）
const CFX = {
  clay:  { cr: { soft: 0.62, sy: 1.3, rebound: 0 },                                            k: { flow: 0.3, drag: 0.8, spread: 0.7 } },
  mochi: { cr: { soft: 0.95, string: 0.95, rebound: 0.5 },                                      k: { pull: 1.8, drag: 1.7, flow: 1.2 } },
  cloud: { cr: { soft: 1.9, sheen: 0.32, rebound: 5 },                                          k: { resist: 0.5, drag: 0.5, spread: 0.8, flow: 0.3 } },
  water: { cr: { soft: 1.35, sy: 0.35, gloss: 0.5, sss: 0.9, rebound: 1.5 },                    k: { flow: 8, spread: 1.6, drag: 0.7 } },
  cream: { cr: { soft: 1.1, sy: 0.7, gloss: 0.2, rebound: 1.1 },                                k: { flow: 3, spread: 1.15 } },
  malt:  { cr: { soft: 0.7, string: 1, gloss: 0.55, sy: 0.9, rebound: 0 },                      k: { pull: 3, drag: 2.4, flow: 2, spread: 0.7 } },
  paste: { cr: { soft: 1.6, sy: 0.25, gloss: 0.62, rebound: 0.4 },                                k: { flow: 12, spread: 2 } }
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const waxOf = n => 0.22 + 0.7 * (n - 1) / 29;
function eff(R, shell){ const base = MAT[shell || R.shell], cf = CFX[R.core], m = Object.assign({}, base), mt = {};
  for (const k in cf.k){ m[k] = clamp(base[k] * cf.k[k], 0, k === 'flow' ? 0.14 : 2); mt[k] = m[k]; }
  return { m, mt, core: Object.assign({}, CORE[R.core], cf.cr), wax: waxOf(R.layers) }; }
const AMT = [{ need: 1.8, fl: 0.8 }, { need: 1, fl: 1 }, { need: 0.55, fl: 1.3 }];
// 五条手感：好按 / 黏拉 / 摊平 / 脆 / 爆浆。全是用上面同一批数算出来的，选项变了条就变
function feel(R){ const { m, core, wax } = eff(R), ft = FILL[R.fill], ps = core.soft * m.soft * (1 - wax * m.resist * 0.85), a = T.amt[R.amt][2], nd = AMT[R.amt].need;
  const bars = [
    ['好按', clamp((ps - 0.12) / 0.95, 0, 1), ['很费劲', '偏硬', '适中', '偏软', '一按就陷'], '壳厚、面团硬就费劲'],
    ['黏拉', clamp((m.pull * m.drag * 0.55 + core.string * 0.9) / 2.6, 0, 1), ['不粘手', '微黏', '会拉', '拉丝', '黏糊拉丝'], '能不能拉出丝'],
    ['摊平', clamp(m.flow / 0.12, 0, 1), ['不塌', '慢慢塌', '会摊', '摊得快', '摊成一滩'], '放着不动会不会自己塌'],
    ['脆度', clamp((wax - 0.22) / 0.7 * 0.78 + (R.frz ? 0.22 : 0) + (R.shell === 'crust' ? 0.12 : 0), 0, 1), ['很闷', '偏闷', '清脆', '很脆', '脆到炸'], '裂声和碎块'],
    ['掉渣', clamp(m.peel * m.drop / 0.75, 0, 1), ['不掉', '偶尔掉', '会掉', '爱掉渣', '满桌渣'], '壳碎片会不会掉到桌上'],
    ['回弹', clamp((core.rebound || 0) / 4, 0, 1), ['不回弹', '慢慢回', '会回弹', '回得快', '马上弹回'], '按下去松手后会不会弹回来'],
    ['爆浆', clamp((a / 0.18) * 0.5 + (1.8 - nd) / 1.25 * 0.35 + clamp(ft.flow / 1.5, 0, 1) * 0.15, 0, 1), ['慢慢渗', '偶尔冒', '一捏就爆', '喷出来', '满桌喷'], '馅多不多、好不好爆']];
  return bars.map(([k, v, words, tip]) => ({ k, v, w: words[Math.min(4, Math.floor(v * 5))], tip })); }

// ---- 画壳：颜色 + 蜡的细纹 + 撒上去的装饰 ----
const fillRGB = R => FILL[R.fill].col;
const DOUGH0 = '#faf4e8', doughHex = R => R.dcol ? '#' + R.dcol : DOUGH0, doughRGB = R => rgbOf(doughHex(R)).join(',');
const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.substr(i, 2), 16));
const mixHex = (a, b, t) => { const x = rgbOf(a), y = rgbOf(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const DECO = {
  sugar(c, R, r){ for (let k = 0; k < 2; k++) H.grain(c, R, r, 3200, ['#ffffff', '#fbfbf8'], 0.003, 0.008, 1.0, 0.3, 0.8); H.soft(c, -0.1 * R, -0.1 * R, 0.85 * R, '255,255,255', 0.12); },
  cocoa(c, R, r){ for (let k = 0; k < 2; k++) H.grain(c, R, r, 5200, ['#4a2a1a', '#5a3422', '#3a2012', '#6a4030'], 0.003, 0.008, 1.0, 0.35, 0.8); H.grain(c, R, r, 1400, ['#7a5238', '#80583e'], 0.002, 0.005, 0.7, 0.15, 0.4); },
  coconut(c, R, r){ c.lineCap = 'round';
    for (let i = 0; i < 340; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.9, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, ang = r() * TAU, l = (0.03 + r() * 0.05) * R, bend = (r() - 0.5) * 0.03 * R,
        ex = x + Math.cos(ang) * l, ey = y + Math.sin(ang) * l, mx = (x + ex) / 2 + bend, my = (y + ey) / 2 + bend;
      c.strokeStyle = 'rgba(110,80,50,.28)'; c.lineWidth = 0.011 * R; c.beginPath(); c.moveTo(x + 0.004 * R, y + 0.006 * R); c.quadraticCurveTo(mx, my, ex + 0.004 * R, ey + 0.006 * R); c.stroke();
      c.strokeStyle = r() < 0.5 ? '#fffaf0' : '#f6efe2'; c.lineWidth = 0.008 * R; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(mx, my, ex, ey); c.stroke(); } },
  pistachio(c, R, r){ H.crumbs(c, R, r, 280, ['#7ea83c', '#93bb4c', '#6b9230', '#a3c75a', '#d8dca0'], { r: 0.86, s0: 0.012, s1: 0.028, sh: 'rgba(30,50,0,.3)' }); },
  berry(c, R, r){ H.crumbs(c, R, r, 150, ['#f08aa0', '#e56b86', '#f6a8b8', '#d95a78'], { r: 0.86, s0: 0.016, s1: 0.034, sh: 'rgba(80,10,30,.28)' }); },
  choc(c, R, r){ H.crumbs(c, R, r, 130, ['#4a2a1e', '#5e3826', '#3a1f16'], { r: 0.86, s0: 0.018, s1: 0.038, sh: 'rgba(20,6,0,.35)' }); },
  gold(c, R, r){ for (let i = 0; i < 110; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.86, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, s = (0.016 + r() * 0.034) * R;
      c.save(); c.translate(x, y); c.rotate(r() * TAU);
      const pg = []; for (let j = 0; j < 6; j++){ const b = j / 6 * TAU, qq = s * (0.55 + r() * 0.6); pg.push([Math.cos(b) * qq * 1.3, Math.sin(b) * qq * 0.85]); }
      const path = (dx, dy) => { c.beginPath(); pg.forEach(([px, py], j) => j ? c.lineTo(px + dx, py + dy) : c.moveTo(px + dx, py + dy)); c.closePath(); };
      c.fillStyle = 'rgba(60,30,0,.25)'; path(s * 0.12, s * 0.18); c.fill();
      const g = c.createLinearGradient(-s, -s, s, s); g.addColorStop(0, '#fff4b8'); g.addColorStop(0.45, '#e8bf4a'); g.addColorStop(1, '#b8861c');
      c.globalAlpha = 0.78 + r() * 0.2; c.fillStyle = g; path(0, 0); c.fill(); c.restore(); } }
};
function paintShell(Rc, c, R, r){
  // 选的颜色放在边缘（最深），中间提亮：引擎打光会压暗一截，这样看到的才是选的那个色
  const t = (Rc.layers - 1) / 29, col = mixHex(find(T.color, Rc.color)[2], doughHex(Rc), 0.34 * Math.pow(1 - t, 1.9)) /* 层数少，壳薄，透出里面面团的颜色 */, hi = mixHex(col, '#ffffff', 0.5), mid = mixHex(col, '#ffffff', 0.18), lo = mixHex(col, '#2a1800', 0.1), sh = mixHex(col, '#2a1800', 0.35);
  const rgbHi = rgbOf(hi).join(','), rgbSh = rgbOf(sh).join(',');
  H.base(c, R, [hi, mid, lo], -0.3, -0.3, 1.4);
  H.mottle(c, R, r, 14, [rgbHi, rgbSh], 0.14, 0.5, 0.1);
  if (Rc.shell === 'frost'){ H.grain(c, R, r, 3800, ['#ffffff', hi], 0.002, 0.007, 1.0, 0.14, 0.5); }                       // 糖霜：满壳白色细粉，哑光
  else if (Rc.shell === 'crust'){ H.grain(c, R, r, 900, [hi, lo], 0.002, 0.005, 1.0, 0.05, 0.14);                            // 厚壳：亮、有一圈圈的细裂纹
    c.lineCap = 'round'; for (let i = 0; i < 26; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.8, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, ang = r() * TAU, l = (0.06 + r() * 0.12) * R;
      c.strokeStyle = 'rgba(' + rgbSh + ',.3)'; c.lineWidth = 0.006 * R; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(ang) * l, y + Math.sin(ang) * l * 0.8); c.stroke(); }
    H.soft(c, -0.28 * R, -0.3 * R, 0.5 * R, '255,255,255', 0.2); }
  else if (Rc.shell === 'mochi'){ H.soft(c, -0.1 * R, -0.1 * R, 0.9 * R, '255,255,255', 0.14); H.grain(c, R, r, 1200, ['#ffffff'], 0.0015, 0.004, 1.0, 0.05, 0.22); } // 麻薯：软软的柔光，薄薄一层手粉
  else { H.mottle(c, R, r, 8, [rgbHi, rgbSh], 0.1, 0.4, 0.06); }                                                                // 面团：哑光，一块块淡淡的浅影
  for (const d of Rc.deco) DECO[d](c, R, r);
  H.soft(c, 0.4 * R, 0.52 * R, 0.62 * R, rgbSh, 0.16);
}

// ---- 一颗自己做的捏捏：配方变成和货架上一样的货品 ----
function build(Rc, id){
  const shell = find(T.shell, Rc.shell), col = find(T.color, Rc.color)[2], t = (Rc.layers - 1) / 29, wax = waxOf(Rc.layers), total = price(Rc).total, E = eff(Rc), A = AMT[Rc.amt], ft = FILL[Rc.fill];
  const name = Rc.name || autoName(Rc), sheen = { frost: 0.02, crust: 0.2, dough: 0.03, mochi: 0.1 }[Rc.shell] + 0.22 * t, bump = { frost: 0.95, crust: 0.5, dough: 0.3, mochi: 0.35 }[Rc.shell];
  const d = { id, name, diy: 1, recipe: Rc, cat: 'diy', price: total, mat: Rc.shell, core: Rc.core, cr: CFX[Rc.core].cr, mt: E.mt, wax,
    // 层数：薄壳一戳就碎成小渣，手指一下就陷进去，碎片薄；厚壳要使劲顶，不容易裂，一裂就是大块的厚板，侧边也厚
    crack: 0.4 + 1.7 * t, hard: 0.45 + 1.0 * t, rs: 0.8 + 0.75 * t, thick: 0.5 + 2.8 * t,
    fill: { kind: Rc.fill, amount: T.amt[Rc.amt][2], need: A.need, flow: ft.flow * A.fl, col: fillRGB(Rc) }, mix: Rc.mix.slice(), bag: Rc.bag, frozen: !!Rc.frz, tint: mixHex(col, '#ffffff', 0.82), dough: doughRGB(Rc), pitch: Math.round(shell[5] + wax * 900),
    soft: 3, crisp: Math.max(1, Math.min(5, Math.round(1 + wax * 4))), sheen, bump,
    desc: `你自己做的：${Rc.dcol ? find(T.dcol, Rc.dcol)[1] + '色' : ''}${find(T.core, Rc.core)[1]}面团，${find(T.fill, Rc.fill)[1]}${T.amt[Rc.amt][0]}，${Rc.layers} 层${find(T.color, Rc.color)[1]}${shell[1]}壳。`,
    inside: (x, y) => x * x + (y - 0.04) * (y - 0.04) < 0.88 * 0.88,
    paint(c, R, r){ paintShell(Rc, c, R, r); } };
  return d; }
// ---- 前三步还没有壳：画一颗光面团（面团色 + 拌进去的料 + 隐约透出来的馅），放到引擎里就能按 ----
function paintMix(c, R, r, mix){
  const dot = (x, y, s, cols, gl) => { const col = cols[(r() * cols.length) | 0]; c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(50,30,15,.3)'; c.beginPath(); c.arc(s * 0.12, s * 0.2, s, 0, TAU); c.fill();
    const g = c.createRadialGradient(-s * 0.3, -s * 0.35, 0, 0, 0, s); g.addColorStop(0, gl ? '#ffffff' : mixHex(col, '#ffffff', 0.55)); g.addColorStop(0.5, col); g.addColorStop(1, mixHex(col, '#2a1800', 0.28)); c.fillStyle = g; c.beginPath(); c.arc(0, 0, s, 0, TAU); c.fill(); c.restore(); };
  const spec = { pearl: [9, 0.075, ['#fffdf8', '#ffe6ee', '#efe9ff'], 1], boba: [9, 0.075, ['#4a2a1e', '#5e3826'], 1], foam: [26, 0.04, ['#ff8cab', '#7cc8ff', '#ffd65a', '#96dc8c', '#be96ff'], 0], glitter: [60, 0.02, ['#ffd678', '#ececf6', '#ffaad6', '#a0d6ff'], 1], perlite: [50, 0.03, ['#ffffff', '#f0f0ea'], 0] };
  for (const id of mix){ const [n, sz, cols, gl] = spec[id]; for (let i = 0; i < n; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.82, x = Math.cos(a) * q, y = 0.04 + Math.sin(a) * q;
      dot(x * R, y * R, sz * R * (0.8 + r() * 0.5), cols, gl); } } }
function paintDough(Rc, c, R, r, st){
  const dc = doughHex(Rc), hi = mixHex(dc, '#ffffff', 0.55), mid = mixHex(dc, '#ffffff', 0.12), lo = mixHex(dc, '#3a2200', 0.16), sh = mixHex(dc, '#2a1800', 0.4);
  H.base(c, R, [hi, mid, lo], -0.3, -0.3, 1.4);
  H.mottle(c, R, r, 10, [rgbOf(hi).join(','), rgbOf(sh).join(',')], 0.1, 0.45, 0.07);
  H.grain(c, R, r, 700, [hi, '#ffffff'], 0.002, 0.005, 1.0, 0.03, 0.1);
  if (st >= 2){ const a = T.amt[Rc.amt][2]; H.soft(c, 0, 0.06 * R, (0.3 + a * 1.6) * R, fillRGB(Rc), 0.42); }      // 馅：隐约透出一团颜色，按下去才会涌出来
  if (st >= 1) paintMix(c, R, r, Rc.mix);
  H.soft(c, 0.4 * R, 0.52 * R, 0.62 * R, rgbOf(sh).join(','), 0.16); }
// st = 0 面团 / 1 拌料 / 2 挤馅；3 起是带壳的整颗
function previewDef(R0, st){ const Rc = Object.assign({}, R0, { name: '' }), full = def(enc(Rc)); if (!full) return null; if (st >= 3) return full;
  const id = 'dp' + st + '_' + enc(Rc), E = eff(Rc, 'dough'), d = Object.assign({}, full, { id, name: '', bare: 1, mat: 'dough', mt: E.mt, wax: 0.12, hard: 0.5, rs: 0.8, thick: 0.6, crack: 1, sheen: 0.1, bump: 0.2, mix: [], fill: Rc.amt >= 0 && st >= 2 ? full.fill : null, bag: 'none', dough: doughRGB(Rc),
    paint(c, R, r){ paintDough(Rc, c, R, r, st); } }); return d; }
const cache = new Map();
function def(id){ let d = cache.get(id); if (d) return d; const Rc = parse(id); if (!Rc) return null; d = build(Rc, id); cache.set(id, d);
  if (cache.size > 40){ const k = cache.keys().next().value; cache.delete(k); forget(k); forgetThumb(k); } return d; }

// 小游戏里没有网页那套预览：把壳的皮画在一张小画布上，抠成圆，再打一层球面的明暗（只用 source-in / source-atop）
function preview(d, S){ const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), PX = S * 0.46, rng = window.CP.rng, hash = window.CP.hash;
  // 抠成圆：先把皮画在另一张画布上，这边先填一个实心圆，再用 source-in 把皮盖上去（和店里贴图同一种做法；有的手机上 destination-in 不起作用，缩略图就成了方块）
  const t = document.createElement('canvas'); t.width = t.height = S; const tc = t.getContext('2d'); tc.translate(S / 2, S / 2); d.paint(tc, PX, rng(hash(d.id)));
  c.beginPath(); c.arc(S / 2, S / 2 + 0.04 * PX, 0.88 * PX, 0, TAU); c.fillStyle = '#000'; c.fill(); c.globalCompositeOperation = 'source-in'; c.drawImage(t, 0, 0); t.width = t.height = 0;
  c.globalCompositeOperation = 'source-atop';
  const hl = c.createRadialGradient(S * 0.38, S * 0.34, 0, S * 0.38, S * 0.34, S * 0.5); hl.addColorStop(0, 'rgba(255,255,255,0.38)'); hl.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = hl; c.fillRect(0, 0, S, S);
  const sh = c.createRadialGradient(S * 0.5, S * 0.5, S * 0.28, S * 0.5, S * 0.5, S * 0.46); sh.addColorStop(0, 'rgba(60,30,10,0)'); sh.addColorStop(1, 'rgba(60,30,10,0.32)'); c.fillStyle = sh; c.fillRect(0, 0, S, S);
  c.globalCompositeOperation = 'source-over'; return cv; }

window.CP_DIY = { T, DEF, find, price, feel, fillRGB, doughRGB, doughHex, previewDef, eff,  layerPrice, autoName, cleanName, enc, parse, def, preview, mixHex, rgbOf, FILL, MIX, CORE };
})();
