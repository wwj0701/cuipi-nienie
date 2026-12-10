// 捏捏引擎 v6：彩色薄壳 + 软芯（6 种芯：粘土/糯米/云朵/水感/奶油/麦芽糖），捏哪儿留哪儿、不回弹，新捏出的陡坡当场塌成软坡；
// 壳沿形变裂开、碎皮掉落或揉进面团；爆浆款憋足劲后“噗”地涌出一大坨馅；可以套 5 种手作袋捏（声音、样子不同，馅会糊在袋子上）。
(function(){
'use strict';
const TAU = Math.PI * 2, EXT = 1.35, TS = 1024, DS = 1024, CS = 512, N = (typeof window !== 'undefined' && window.CP_N) || 60, N1 = N + 1, V = N1 * N1, HH = 2 * EXT / N, HA = HH * HH;
const _shd = {}; const shadeOf = c => _shd[c] || (_shd[c] = String(c).split(',').map((v, i) => Math.round(v * (i === 2 ? 0.76 : 0.74))).join(','));   // 浆的暗边颜色（同色调暗一点）
// 斜着拍（像实拍产品照）：桌面方向压扁成 FSH，高处在画面上往上挪 TILT×高度；HC 是“不动”的那个高度（让东西大致还在原来的位置）
const BURSTX = 2.6; // 超级爆浆：馅量是每款写的 amount 的这么多倍
const FSH = 0.8, TILT = 0.62, HC = 0.22, tiltY = (y, h) => y * FSH - TILT * (h - HC);
function dilate(M, r){ const o = new Uint8Array(V); for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++){ if (!M[j * N1 + i]) continue;
  for (let b = Math.max(0, j - r); b <= Math.min(N, j + r); b++) o.fill(1, b * N1 + Math.max(0, i - r), b * N1 + Math.min(N, i + r) + 1); } return o; }
let edgeW = null; const EDGEW = () => { if (edgeW) return edgeW; edgeW = new Float32Array(V); for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++) edgeW[j * N1 + i] = Math.min(1, Math.min(i, j, N - i, N - j) / 5); return edgeW; };
const PX = TS / (2 * EXT), DPX = DS / (2 * EXT), CPX = CS / (2 * EXT), IS = 1024, IPX = IS / (2 * EXT);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// 画布能力：抖音小游戏的画布不支持 clip，可能也不支持 filter 模糊。不支持就换成“先画到临时画布、再按形状裁掉”的画法；网页上照旧
const CAN = (() => { const r = { clip: true, blur: true }; try { const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d');
  x.save(); x.beginPath(); x.rect(0, 0, 4, 8); x.clip(); x.fillStyle = '#000'; x.fillRect(0, 0, 8, 8); x.restore(); r.clip = x.getImageData(6, 4, 1, 1).data[3] === 0;
  x.clearRect(0, 0, 8, 8); x.filter = 'blur(2px)'; x.fillRect(3, 3, 2, 2); x.filter = 'none'; r.blur = x.getImageData(0, 4, 1, 1).data[3] > 0; } catch (e){ r.clip = false; r.blur = false; }
  return Object.assign(r, window.CP_FORCE || {}); })();
const scratchC = {};
function scratch(k, w, h){ let c = scratchC[k]; if (!c) c = scratchC[k] = document.createElement('canvas'); if (c.width !== w || c.height !== h){ c.width = w; c.height = h; }
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, w, h); return c; }
// 只在 pathFn 画出的形状里面画 drawFn（m 是当时的变换）
function inPath(g, W, H, m, pathFn, drawFn){ if (CAN.clip){ g.save(); g.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); pathFn(g); g.clip(); drawFn(g); g.restore(); return; }
  const t = scratch('clip', W, H), x = t.getContext('2d'); x.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); drawFn(x);
  x.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.fillStyle = '#000'; pathFn(x); x.fill();
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(t, 0, 0); g.restore(); }
// 模糊着画一张图：不支持 filter 就先缩小再放大（效果接近）
function blurDraw(g, img, px, W, H){ if (CAN.blur){ g.filter = `blur(${px}px)`; g.drawImage(img, 0, 0); g.filter = 'none'; return; }
  if (px < 0.8){ g.drawImage(img, 0, 0); return; }
  const f = Math.min(16, px * 2.2), w = Math.max(1, Math.round(W / f)), h = Math.max(1, Math.round(H / f)); let src = img, sw = W, sh = H;
  if (f > 4){ const m = scratch('blur1', Math.max(1, Math.round(W / 2)), Math.max(1, Math.round(H / 2))); m.getContext('2d').drawImage(img, 0, 0, m.width, m.height); src = m; sw = m.width; sh = m.height; }
  const t = scratch('blur2', w, h); t.getContext('2d').drawImage(src, 0, 0, sw, sh, 0, 0, w, h); g.drawImage(t, 0, 0, w, h, 0, 0, W, H); }

function rng(seed){ return function(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash(s){ let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function clipHalf(P, nx, ny, c){ const out = [];
  for (let i = 0; i < P.length; i++){ const a = P[i], b = P[(i + 1) % P.length], da = nx * a[0] + ny * a[1] - c, db = nx * b[0] + ny * b[1] - c;
    if (da <= 0) out.push(a); if ((da <= 0) !== (db <= 0)){ const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
  return out; }
function areaC(P){ let a = 0, x = 0, y = 0;
  for (let i = 0; i < P.length; i++){ const p = P[i], q = P[(i + 1) % P.length], k = p[0] * q[1] - q[0] * p[1]; a += k; x += (p[0] + q[0]) * k; y += (p[1] + q[1]) * k; }
  a /= 2; return { a: Math.abs(a), cx: a ? x / (6 * a) : 0, cy: a ? y / (6 * a) : 0 }; }
function segD(px, py, a, b){ const vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * vx + (py - a[1]) * vy) / (vx * vx + vy * vy || 1)));
  return Math.hypot(px - a[0] - vx * t, py - a[1] - vy * t); }
function silhouette(def){ if (def._poly) return def._poly; const P = [], n = 180;
  for (let i = 0; i < n; i++){ const a = i / n * TAU, ca = Math.cos(a), sa = Math.sin(a); let r = 1.32;
    while (r > 0.02 && !def.inside(r * ca, r * sa)) r -= 0.01;
    let lo = r, hi = r + 0.01; for (let k = 0; k < 7; k++){ const m = (lo + hi) / 2; if (def.inside(m * ca, m * sa)) lo = m; else hi = m; }
    P.push([lo * ca, lo * sa]); }
  def._poly = P; return P; }
const rgb = s => (s || '252,249,242').split(',').map(v => +v / 255);

// 材质：全部是“捏哪儿留哪儿”的塑性体，区别在软硬、黏不黏、会不会塌、壳的厚薄和碎法
// soft=能按多深 resist=壳没裂时顶手的程度 drag=跟着手指走的程度 pull=“拉”时被扯动的程度 flow=会不会慢慢塌平
// spread=按下去的量有多少往外推 chip=碎壳大小 peel=碎壳翘起来的概率 drop=翘起的壳掉到桌上（而不是粘在面团上）的概率
const MAT = {
  dough: { label: '面团', feel: '按哪儿留哪儿', soft: 0.8, resist: 0.85, drag: 0.35, pull: 0.95, flow: 0.012, spread: 0.45, zmax: 0.56, gloss: 0.4, shin: 20, chip: 1, peel: 0.55, drop: 0.35, sy: 0.8 },
  mochi: { label: '麻薯', feel: '一扯就拉长', soft: 0.86, resist: 0.7, drag: 0.6, pull: 1.25, flow: 0.05, spread: 0.55, zmax: 0.5, gloss: 0.45, shin: 22, chip: 0.9, peel: 0.45, drop: 0.2, sy: 0.6 },
  cloud: { label: '棉花', feel: '软到没骨头', soft: 0.95, resist: 0.5, drag: 0.45, pull: 1.1, flow: 0.008, spread: 0.35, zmax: 0.62, gloss: 0.28, shin: 14, chip: 0.75, peel: 0.6, drop: 0.4, sy: 0.55 },
  crust: { label: '厚壳', feel: '先顶手再塌', soft: 0.8, resist: 1.0, drag: 0.3, pull: 0.85, flow: 0.008, spread: 0.45, zmax: 0.6, gloss: 0.55, shin: 30, chip: 1.45, peel: 0.5, drop: 0.55, sy: 0.95 },
  frost: { label: '糖霜', feel: '沙沙掉渣', soft: 0.82, resist: 0.75, drag: 0.35, pull: 0.95, flow: 0.012, spread: 0.45, zmax: 0.56, gloss: 0.62, shin: 40, chip: 0.62, peel: 0.85, drop: 0.7, sy: 0.8 },
  slime: { label: '流心', feel: '一压就摊开', soft: 0.92, resist: 0.8, drag: 0.55, pull: 1.15, flow: 0.1, spread: 0.7, zmax: 0.5, gloss: 0.7, shin: 40, chip: 1.1, peel: 0.4, drop: 0.25, sy: 0.42 }
};

// 手势：r0/r1=接触半径（随力度变大）depth=按多深 drag=带着面团走 grab=抓住面团一起动 flat=平底（手掌）load=给壳的压力 burst=一次能裂多少
const GEST = {
  poke:  { label: '戳', tip: '指尖戳下去，戳出一个个小坑', r0: 0.12, r1: 0.06, depth: 1.1, drag: 0.5, load: 1.0, burst: 1 },
  press: { label: '按', tip: '整个手掌压下去，一片一起碎', r0: 0.34, r1: 0.14, depth: 0.5, drag: 0.3, flat: 1, load: 1.3, burst: 2.6 },
  pinch: { label: '捏', tip: '两根手指往中间挤，挤出一道鼓包', r0: 0.12, r1: 0.04, depth: 0.55, drag: 0.6, grab: 1, load: 1.1, burst: 1.5, pinch: 1 },
  pull:  { label: '拉', tip: '按住往外扯，裂缝一下子张开', r0: 0.2, r1: 0.06, depth: 0.22, drag: 1, grab: 1, load: 0.8, burst: 1.6 },
  knead: { label: '揉', tip: '像揉面一样来回揉，碎壳会揉进面团，桌上的碎皮也能揉回来', r0: 0.24, r1: 0.08, depth: 0.2, drag: 1, load: 1.0, burst: 1.4, knead: 1 }
};

// 芯：里面的粘土是什么。看起来（透光、光泽、颗粒、绒感）和手感（多软、会不会塌、拉不拉丝）都不一样
// soft=按得多深 sy=坡度上限的倍数（越小越容易塌成缓坡） gloss=湿亮 sheen=绒面的柔光 sss=透光 grain=颗粒 string=拉丝
const CORE = {
  clay:  { label: '泥感', feel: '綿密不粘手', soft: 1, sy: 1, gloss: 0.02, sheen: 0.1, sss: 0.25, grain: 0.13, string: 0 },
  mochi: { label: '胶感', feel: '软糯拉丝', soft: 1.06, sy: 0.85, gloss: 0.1, sheen: 0.12, sss: 0.55, grain: 0.05, string: 0.75 },
  cloud: { label: '超软', feel: '蓬松没骨头', soft: 1.1, sy: 0.9, gloss: 0, sheen: 0.2, sss: 0.2, grain: 0.22, string: 0 },
  water: { label: '水感', feel: '软到化开', soft: 1.12, sy: 0.6, gloss: 0.32, sheen: 0.04, sss: 0.75, grain: 0.03, string: 0.3 },
  cream: { label: '丝滑', feel: '细腻顺滑', soft: 1.05, sy: 0.8, gloss: 0.14, sheen: 0.08, sss: 0.4, grain: 0.04, string: 0 },
  malt:  { label: '麦芽糖', feel: '黏糊拉丝', soft: 1.05, sy: 0.7, gloss: 0.45, sheen: 0.03, sss: 0.85, grain: 0.02, string: 1 },
  paste: { label: '流心', feel: '软糯流心', soft: 1.12, sy: 0.55, gloss: 0.5, sheen: 0.06, sss: 0.6, grain: 0.02, string: 0.25 }
};
const MAT_CORE = { dough: 'clay', mochi: 'mochi', cloud: 'cloud', crust: 'cream', frost: 'water', slime: 'malt' };

// 填充物：捏着捏着憋足了劲，壳一破就“噗”地爆出一大坨；之后再挤还会一点点冒出来
// yld=能堆多陡（奶油能堆成坨，果酱一下就淌开） flow=淌的快慢 gloss/shin=光泽 sss=透光 bits=里面混的碎粒
const FILL = {
  cream:   { label: '奶油', col: '255,251,244', yld: 0.62, flow: 0.8, gloss: 0.28, shin: 16, sss: 0.25 },
  custard: { label: '卡仕达', col: '255,222,128', yld: 0.5, flow: 0.9, gloss: 0.35, shin: 22, sss: 0.35 },
  choco:   { label: '巧克力酱', col: '88,48,30', yld: 0.22, flow: 1.2, gloss: 0.75, shin: 48, sss: 0.1 },
  jam:     { label: '草莓酱', col: '222,52,78', yld: 0.16, flow: 1.3, gloss: 0.85, shin: 60, sss: 0.6, bits: ['150,20,40', '255,120,140'] },
  sesame:  { label: '黑芝麻', col: '56,50,52', yld: 0.24, flow: 1.1, gloss: 0.6, shin: 36, sss: 0.05 },
  milk:    { label: '炼乳', col: '255,239,196', yld: 0.12, flow: 1.4, gloss: 0.8, shin: 56, sss: 0.4 },
  taro:    { label: '芋泥', col: '196,160,228', yld: 0.55, flow: 0.8, gloss: 0.2, shin: 14, sss: 0.3, bits: ['150,110,190'] },
  peach:   { label: '桃桃酱', col: '255,150,120', yld: 0.18, flow: 1.3, gloss: 0.8, shin: 56, sss: 0.55 },
  crunch:  { label: '脆脆奶油', col: '250,250,255', yld: 0.58, flow: 0.8, gloss: 0.3, shin: 18, sss: 0.25, bits: ['255,120,150', '120,200,255', '255,214,90', '150,220,140', '190,150,255'], crunch: 1 },
  boba:    { label: '黑糖珍珠奶茶', col: '206,160,112', yld: 0.3, flow: 1.1, gloss: 0.55, shin: 36, sss: 0.4, bits: ['40,22,16', '64,36,24'], pearls: 1 },
  yam:     { label: '红薯流心', col: '255,128,34', yld: 0.3, flow: 1.0, gloss: 0.8, shin: 44, sss: 0.55 },
  chestnut:{ label: '板栗薯泥', col: '255,200,86', yld: 0.5, flow: 0.85, gloss: 0.35, shin: 22, sss: 0.35 },
  ube:     { label: '紫薯泥', col: '132,56,170', yld: 0.36, flow: 1.0, gloss: 0.6, shin: 32, sss: 0.35 },
  syrup:   { label: '焦糖蜜', col: '214,116,24', yld: 0.12, flow: 1.4, gloss: 0.95, shin: 70, sss: 0.75 },
  yolk:    { label: '流油蛋黄', col: '255,146,26', yld: 0.24, flow: 1.1, gloss: 0.85, shin: 52, sss: 0.6 },
  magma:   { label: '岩浆', col: '255,92,18', yld: 0.18, flow: 1.25, gloss: 0.9, shin: 60, sss: 0.85 },
  juice:   { label: '橙汁', col: '255,156,30', yld: 0.08, flow: 1.5, gloss: 0.95, shin: 70, sss: 0.85 },
  lychee:  { label: '荔枝汁', col: '250,248,236', yld: 0.1, flow: 1.45, gloss: 0.95, shin: 70, sss: 0.9 },
  mango:   { label: '芒果泥', col: '255,178,28', yld: 0.26, flow: 1.05, gloss: 0.7, shin: 40, sss: 0.6 },
  persimmon:{ label: '柿子流心', col: '255,124,24', yld: 0.2, flow: 1.15, gloss: 0.85, shin: 52, sss: 0.75 },
  dinogoo: { label: '恐龙蛋橙浆', col: '255,112,22', yld: 0.14, flow: 1.3, gloss: 0.92, shin: 62, sss: 0.7 },
  cheese:  { label: '热芝士', col: '255,204,64', yld: 0.32, flow: 1.0, gloss: 0.7, shin: 40, sss: 0.45 },
  soup:    { label: '蟹黄汤汁', col: '255,132,24', yld: 0.06, flow: 1.6, gloss: 0.95, shin: 72, sss: 0.7 },
  mash:    { label: '土豆泥', col: '255,232,160', yld: 0.55, flow: 0.8, gloss: 0.22, shin: 14, sss: 0.3 },
  avocado: { label: '牛油果泥', col: '196,212,96', yld: 0.48, flow: 0.85, gloss: 0.35, shin: 20, sss: 0.35 },
  matcha:  { label: '抹茶流心', col: '126,152,64', yld: 0.34, flow: 1.0, gloss: 0.55, shin: 30, sss: 0.35 },
  berry:   { label: '蓝莓酱', col: '78,36,112', yld: 0.18, flow: 1.25, gloss: 0.88, shin: 60, sss: 0.6, bits: ['36,14,64', '128,84,176'] },
  ketchup: { label: '番茄酱', col: '206,34,24', yld: 0.3, flow: 1.05, gloss: 0.82, shin: 52, sss: 0.45 },
  durian:  { label: '榴莲肉', col: '250,214,96', yld: 0.5, flow: 0.85, gloss: 0.38, shin: 22, sss: 0.35 },
  mangosteen:{ label: '山竹果肉', col: '250,250,244', yld: 0.3, flow: 1.05, gloss: 0.7, shin: 40, sss: 0.55 },
  yogurt:  { label: '酸奶', col: '252,252,248', yld: 0.24, flow: 1.15, gloss: 0.62, shin: 36, sss: 0.35 },
  rose:    { label: '玫瑰酱', col: '216,36,98', yld: 0.16, flow: 1.3, gloss: 0.9, shin: 60, sss: 0.65, bits: ['132,8,52', '255,120,160'] },
  blackrice:{ label: '紫米露', col: '96,40,86', yld: 0.4, flow: 0.95, gloss: 0.62, shin: 34, sss: 0.3, bits: ['46,14,40', '150,86,136', '250,246,240'] },
  heitang: { label: '黑糖浆', col: '104,48,18', yld: 0.1, flow: 1.45, gloss: 0.95, shin: 72, sss: 0.7 },
  pepper:  { label: '黑椒汁', col: '86,50,28', yld: 0.26, flow: 1.1, gloss: 0.78, shin: 46, sss: 0.3, bits: ['24,18,14', '40,30,22'] },
  twinkle: { label: '闪粉奶油', col: '255,238,250', yld: 0.55, flow: 0.85, gloss: 0.35, shin: 20, sss: 0.3, glitter: 1 },
  bluetears:{ label: '蓝眼泪夜光浆', col: '96,184,255', yld: 0.18, flow: 1.15, gloss: 0.85, shin: 56, sss: 0.85, glow: 1 },
  liusha:  { label: '咸蛋黄流沙', col: '255,166,34', yld: 0.24, flow: 1.1, gloss: 0.72, shin: 42, sss: 0.55, bits: ['226,116,8', '255,204,96'] },
  haw:     { label: '山楂酱', col: '172,24,32', yld: 0.28, flow: 1.05, gloss: 0.82, shin: 52, sss: 0.55, bits: ['110,8,18', '214,70,64'] },
  cheesefoam:{ label: '芝士奶盖', col: '255,240,198', yld: 0.52, flow: 0.85, gloss: 0.3, shin: 18, sss: 0.3 },
  egg:     { label: '嫩炒蛋', col: '255,204,58', yld: 0.46, flow: 0.9, gloss: 0.45, shin: 26, sss: 0.3, bits: ['255,236,150', '236,160,30'] },
  osmanthus:{ label: '桂花冰糖浆', col: '234,148,28', yld: 0.1, flow: 1.4, gloss: 0.95, shin: 68, sss: 0.8, bits: ['255,198,60', '206,112,8'] },
  cherry:  { label: '酒渍樱桃酱', col: '196,16,48', yld: 0.18, flow: 1.25, gloss: 0.88, shin: 50, sss: 0.7, bits: ['110,4,22', '236,64,92'] },
  marsh:   { label: '拉丝棉花糖', col: '255,253,248', yld: 0.5, flow: 0.85, gloss: 0.42, shin: 24, sss: 0.45 },
  honey:   { label: '蜂蜜', col: '236,146,16', yld: 0.08, flow: 1.5, gloss: 0.96, shin: 70, sss: 0.9 },
  fizz:    { label: '紫色泡泡', col: '164,92,236', yld: 0.4, flow: 0.95, gloss: 0.5, shin: 30, sss: 0.4, glitter: 1 },
  caramel: { label: '海盐焦糖', col: '224,136,36', yld: 0.14, flow: 1.3, gloss: 0.92, shin: 60, sss: 0.75 },
  mascarpone:{ label: '马斯卡彭奶酪', col: '255,248,232', yld: 0.58, flow: 0.85, gloss: 0.3, shin: 18, sss: 0.3, bits: ['120,70,36'] },
  icecream:{ label: '草莓冰淇淋', col: '255,162,186', yld: 0.5, flow: 0.8, gloss: 0.25, shin: 16, sss: 0.4, bits: ['206,28,62', '255,232,238'] },
  redbean: { label: '蜜红豆沙', col: '112,28,36', yld: 0.4, flow: 1.0, gloss: 0.5, shin: 30, sss: 0.15, bits: ['66,8,16', '150,46,56'] },
  passion: { label: '百香果肉', col: '255,184,22', yld: 0.14, flow: 1.35, gloss: 0.88, shin: 60, sss: 0.6, bits: ['26,16,8', '50,32,12'] },
  jelly:   { label: '粉色晶冻', col: '255,104,176', yld: 0.3, flow: 1.0, gloss: 0.92, shin: 70, sss: 0.75, glitter: 1 },
  ruby:    { label: '石榴汁', col: '255,36,86', yld: 0.07, flow: 1.55, gloss: 0.98, shin: 74, sss: 0.92, bits: ['150,6,36', '255,110,130'] },
  nebula:  { label: '银河夜光浆', col: '150,112,255', yld: 0.2, flow: 1.15, gloss: 0.9, shin: 60, sss: 0.9, glow: 1, glitter: 1, bits: ['90,60,210', '120,220,255'] },
  jademel: { label: '桂花金蜜', col: '255,176,24', yld: 0.09, flow: 1.5, gloss: 0.97, shin: 72, sss: 0.9, bits: ['255,214,90', '206,112,8'] }
};

// 芯里拌的料：只有壳裂开、掉皮、揉开的地方才露出来（越捏越能发现里面藏着什么）
// beads=能从面团里挤出来、滚到桌上的珠子 glitter=一闪一闪 sand=捏着沙沙响、越捏越碎成粉
const MIX = {
  pearl:   { label: '珍珠', cols: ['255,252,246', '255,230,238', '244,236,255'], n: 36, r: [0.04, 0.056], beads: 'pearl' },
  boba:    { label: '黑糖珍珠', cols: ['44,24,18', '66,38,26'], n: 30, r: [0.045, 0.06], beads: 'boba' },
  foam:    { label: '泡沫粒', cols: ['255,140,170', '120,200,255', '255,214,90', '150,220,140', '190,150,255', '255,255,255'], n: 110, r: [0.022, 0.032], beads: 'foam' },
  glitter: { label: '闪粉', cols: ['255,214,120', '236,236,246', '255,170,214', '160,214,255'], n: 2400, r: [0.003, 0.0075], glitter: 1 },
  sequin:  { label: '星星亮片', cols: ['255,214,90', '255,170,214', '170,222,255'], n: 44, r: [0.026, 0.036], glitter: 0.5, star: 1 },
  aril:    { label: '石榴籽', cols: ['236,26,58', '214,16,48', '255,70,96'], n: 26, r: [0.05, 0.064], beads: 'aril' },
  perlite: { label: '珍珠岩', cols: ['255,255,255', '240,240,234'], n: 560, r: [0.008, 0.02], sand: 1 }
};
const mixOf = def => (def.mix || []).map(m => typeof m === 'string' ? Object.assign({ kind: m }, MIX[m]) : Object.assign({ kind: m.kind }, MIX[m.kind], m)).filter(m => m.label);
const tint = (rgb, k) => rgb.split(',').map(v => Math.round(k > 0 ? +v + (255 - v) * k : v * (1 + k))).join(',');
// 一颗珠子：珍珠是珠光、黑糖珍珠是湿亮的、泡沫粒是哑光的
function paintBead(X, x, y, r, col, kind){ X.save();
  X.fillStyle = 'rgba(60,40,40,.16)'; X.beginPath(); X.ellipse(x + r * 0.12, y + r * 0.2, r * 1.02, r * 0.96, 0, 0, TAU); X.fill();
  const g = X.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r);
  if (kind === 'foam'){ g.addColorStop(0, `rgb(${tint(col, 0.45)})`); g.addColorStop(0.55, `rgb(${col})`); g.addColorStop(1, `rgb(${tint(col, -0.14)})`); }
  else if (kind === 'aril'){ g.addColorStop(0, `rgb(${tint(col, 0.5)})`); g.addColorStop(0.45, `rgb(${col})`); g.addColorStop(1, `rgb(${tint(col, -0.5)})`); }
  else if (kind === 'boba'){ g.addColorStop(0, `rgb(${tint(col, 0.35)})`); g.addColorStop(0.5, `rgb(${col})`); g.addColorStop(1, `rgb(${tint(col, -0.4)})`); }
  else { g.addColorStop(0, '#fff'); g.addColorStop(0.35, `rgb(${col})`); g.addColorStop(0.82, `rgb(${tint(col, -0.1)})`); g.addColorStop(1, `rgb(${tint(col, -0.22)})`); }
  X.fillStyle = g; X.beginPath(); X.arc(x, y, r, 0, TAU); X.fill();
  X.fillStyle = kind === 'foam' ? 'rgba(255,255,255,.35)' : 'rgba(255,255,255,.92)'; X.beginPath(); X.ellipse(x - r * 0.36, y - r * 0.4, r * (kind === 'boba' ? 0.26 : 0.2), r * (kind === 'boba' ? 0.16 : 0.13), -0.6, 0, TAU); X.fill();
  if (kind === 'pearl'){ X.strokeStyle = 'rgba(255,200,230,.35)'; X.lineWidth = Math.max(0.6, r * 0.12); X.beginPath(); X.arc(x, y, r * 0.78, 0.4, 1.9); X.stroke(); }
  X.restore(); }
function paintStar(X, x, y, r, col, rot){ X.save(); X.translate(x, y); X.rotate(rot); X.beginPath();
  for (let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.45 : r; i ? X.lineTo(Math.cos(a) * q, Math.sin(a) * q) : X.moveTo(Math.cos(a) * q, Math.sin(a) * q); } X.closePath();
  const g = X.createLinearGradient(-r, -r, r, r); g.addColorStop(0, `rgb(${tint(col, 0.6)})`); g.addColorStop(0.5, `rgb(${col})`); g.addColorStop(1, `rgb(${tint(col, -0.25)})`);
  X.fillStyle = g; X.fill(); X.strokeStyle = 'rgba(255,255,255,.7)'; X.lineWidth = Math.max(0.6, r * 0.08); X.stroke(); X.restore(); }
function paintGranule(X, x, y, r, col){ X.save(); X.translate(x, y); X.rotate(Math.random() * TAU); X.beginPath(); const n = 5 + ((Math.random() * 3) | 0);
  for (let i = 0; i < n; i++){ const a = i / n * TAU, q = r * (0.6 + Math.random() * 0.5); i ? X.lineTo(Math.cos(a) * q, Math.sin(a) * q) : X.moveTo(Math.cos(a) * q, Math.sin(a) * q); } X.closePath();
  X.fillStyle = 'rgba(70,60,60,.14)'; X.save(); X.translate(r * 0.15, r * 0.2); X.fill(); X.restore();
  const g = X.createLinearGradient(-r, -r, r, r); g.addColorStop(0, `rgba(${col},1)`); g.addColorStop(1, `rgba(${tint(col, -0.12)},.95)`); X.fillStyle = g; X.fill(); X.restore(); }
// 珠子掉到桌上用的小图（按 PX 比例画，和碎皮一样能缩放）
const beadCache = new Map();
function beadSprite(kind, col, r){ const key = kind + col + Math.round(r * 200); let s = beadCache.get(key); if (s) return s;
  const rp = r * PX, pad = 4, w = Math.ceil(rp * 2.4) + pad * 2, cv = document.createElement('canvas'); cv.width = cv.height = w; paintBead(cv.getContext('2d'), w / 2, w / 2, rp, col, kind);
  s = { cv, clean: cv, w, h: w, cx: w / 2, cy: w / 2, r, mx: 0, my: 0, poly: null, col, bead: kind }; beadCache.set(key, s); return s; }

// hsl（色相 0–360，饱和度/亮度 0–100）转成 rgba 字符串，数值取整
function hsla2rgba(h, sat, lig, a){ h = ((h % 360) + 360) % 360; const s = sat / 100, l = lig / 100, k = s * Math.min(l, 1 - l), f = n => { const m = (n + h / 30) % 12; return Math.round(255 * (l - k * Math.max(-1, Math.min(m - 3, 9 - m, 1)))); };
  return `rgba(${f(0)},${f(8)},${f(4)},${a})`; }
// 手作袋：套着袋子捏，声音和样子都不一样；爆出来的馅会糊在袋子内壁上
const BAGS = {
  none:   { label: '不套袋', icon: '✋', say: '直接上手，馅会淌到桌上' },
  clear:  { label: 'PE 食品袋', icon: '🛍', say: '咔啦咔啦脆响，越捏褶子越多', film: 0.05, hi: 0.5, crease: 0.55 },
  frost:  { label: '肤感磨砂袋', icon: '☁', say: '沙沙的闷响，按住的地方变透明', film: 0.5, hi: 0.12, crease: 0.25, frosted: 1 },
  bubble: { label: '泡泡袋', icon: '🫧', say: '一按“啪”破一个泡泡', film: 0.05, hi: 0.35, crease: 0.2, bubbles: 1 },
  holo:   { label: '镭射袋', icon: '✨', say: '哗啦哗啦像锡纸，闪彩虹光', film: 0.07, hi: 0.6, crease: 0.5, holo: 1 },
  gold:   { label: '金箔袋', icon: '✨', say: '哗啦哗啦像锡纸，闪金光', film: 0.07, hi: 0.66, crease: 0.55, holo: 1, gold: 1, lv: 6 }
};

// 每款的“皮”是一张 1024×1024 的画布（4MB）。手机内存小：只留最近用到的几张，旧的清掉、用到再画。
// 以前全留着，货架一打开 92 款全画一遍，加上显卡里的贴图快 1GB，手机浏览器撑不住就把页面杀掉重开（看着像闪退回首页）
const bodyCache = new Map(), BODY_MAX = 6;
function bodyCanvas(def){ if (bodyCache.has(def.id)){ const cv = bodyCache.get(def.id); bodyCache.delete(def.id); bodyCache.set(def.id, cv); return cv; }
  const cv = document.createElement('canvas'); cv.width = cv.height = TS; const c = cv.getContext('2d'), P = silhouette(def), tex = window.CP_TEX && window.CP_TEX[def.id];
  const sil = g => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0] * PX, p[1] * PX) : g.moveTo(p[0] * PX, p[1] * PX)); g.closePath(); };
  c.translate(TS / 2, TS / 2);
  if (tex){ if (def.mask) def.mask(c, PX); else { sil(c); c.fillStyle = '#000'; c.fill(); } c.globalCompositeOperation = 'source-in'; c.drawImage(tex, -TS / 2, -TS / 2, TS, TS); c.globalCompositeOperation = 'source-over'; } // 预先画好的皮（小游戏用），按轮廓抠出来
  else if (CAN.clip){ sil(c); c.clip(); def.paint(c, PX, rng(hash(def.id))); handmade(cv, def); }
  else { // 画布不支持 clip（小游戏里的自制款走这里）：皮画在临时画布上，这边先填实心的形状，再用 source-in 盖上去（和上面预先画好的皮同一种做法，手机上验证过；destination-in 在有的手机上不起作用，会变成方块）
    const t = document.createElement('canvas'); t.width = t.height = TS; const tc = t.getContext('2d'); tc.translate(TS / 2, TS / 2); def.paint(tc, PX, rng(hash(def.id)));
    if (def.mask) def.mask(c, PX); else { sil(c); c.fillStyle = '#000'; c.fill(); } c.globalCompositeOperation = 'source-in'; c.drawImage(t, -TS / 2, -TS / 2, TS, TS); c.globalCompositeOperation = 'source-over'; t.width = t.height = 0; handmade(cv, def); }
  if (def.hole){ const [hx, hy, hr] = def.hole; c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.beginPath(); c.arc(hx * PX, hy * PX, hr * PX, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over'; }
  bodyCache.set(def.id, cv);
  while (bodyCache.size > BODY_MAX){ const k = bodyCache.keys().next().value, old = bodyCache.get(k); bodyCache.delete(k); old.width = old.height = 0; }   /* 宽高设成 0，手机上马上还内存 */
  return cv; }

function handmade(cv, def){ const S = TS, q = 4, sm = document.createElement('canvas'); sm.width = sm.height = S / q; const s = sm.getContext('2d'); s.imageSmoothingQuality = 'high'; s.drawImage(cv, 0, 0, S / q, S / q);
  const c = cv.getContext('2d'), r = rng(hash(def.id + 'hm')); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-atop';
  c.globalAlpha = def.soften ?? 0.32; c.imageSmoothingQuality = 'high'; c.drawImage(sm, 0, 0, S, S); c.globalAlpha = 1;
  const mot = def.mottle ?? 1;
  for (let i = 0; i < 46; i++){ const x = r() * S, y = r() * S, rad = (0.03 + r() * 0.13) * S, lt = r() < 0.5, a = (0.018 + r() * 0.032) * mot, g = c.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, lt ? `rgba(255,252,246,${a})` : `rgba(70,36,24,${a})`); g.addColorStop(1, lt ? 'rgba(255,252,246,0)' : 'rgba(70,36,24,0)'); c.fillStyle = g; c.fillRect(x - rad, y - rad, 2 * rad, 2 * rad); }
  for (let i = 0; i < 3200; i++){ const a = (0.025 + r() * 0.05) * mot; c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(50,26,16,${a})`; c.fillRect(r() * S, r() * S, 1 + r() * 1.6, 1 + r() * 1.6); }
  c.restore(); }

// ---------- 白蜡壳：捏开才知道里面是谁（gold = 里面是稀有款，缝里冒金光）----------
// veilDef(原款)：形状、手感、馅都和原款一样，只是外面一层纯白蜡壳；壳裂到哪，哪儿透出原款的颜色（US 大小的一张“透出层”）。裂够了整层壳掉光，变回原款
const US = 512;
function paintVeil(c, R){ const g = c.createRadialGradient(-0.3 * R, -0.42 * R, 0.05 * R, 0, 0, 1.45 * R); g.addColorStop(0, '#fffefb'); g.addColorStop(0.5, '#f7f2ec'); g.addColorStop(1, '#dcd3c9'); c.fillStyle = g; c.fillRect(-1.35 * R, -1.35 * R, 2.7 * R, 2.7 * R);
  const r = rng(77); for (let i = 0; i < 240; i++){ c.fillStyle = r() < 0.55 ? 'rgba(255,255,255,0.75)' : 'rgba(255,200,212,0.4)'; c.beginPath(); c.arc((r() * 2 - 1) * R, (r() * 2 - 1) * R, (0.004 + r() * 0.007) * R, 0, TAU); c.fill(); } }
function veilDef(def, gold){ return Object.assign({}, def, { id: 'veil~' + def.id, under: def, veilGold: !!gold, name: '神秘捏捏', paint: paintVeil, glow: null, bag: null, soften: 0, mottle: 0.4, tint: '#f1eef1' }); }

// 壳的龟裂网（材质坐标）：大裂 → 中裂 → 细碎
function inPoly(x, y, P){ let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++){ const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function edgeDist(x, y, P){ let m = 9; for (let i = 0, j = P.length - 1; i < P.length; j = i++){ const a = P[j], b = P[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-9, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / l2));
  m = Math.min(m, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t)); } return m; }
// 裂块：大块先裂，小裂纹只在大块里面再分（碰到大裂缝就停，是 T 字口），不会几层网交叉成一团
function buildCracks(def, seed){ const P = silhouette(def), r = rng(seed), all = [], sc = (def.crack || 1) * MAT[def.mat].chip, hard = def.hard ?? 0.8 + 0.45 * (def.wax ?? 0.5); let prev = null;
  [{ s: 0.46 * sc, th: [0.1, 0.12] }, { s: 0.2 * sc, th: [0.22, 0.12] }, { s: 0.095 * sc, th: [0.34, 0.16] }].forEach((L, lv) => {
    const seeds = [], grid = new Map(), n = Math.ceil(2 * EXT / L.s), m = L.s * 0.7, cur = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++){ const x = -EXT + (i + 0.1 + 0.8 * r()) * L.s, y = -EXT + (j + 0.1 + 0.8 * r()) * L.s;
      if (!(def.inside(x, y) || def.inside(x + m, y) || def.inside(x - m, y) || def.inside(x, y + m) || def.inside(x, y - m))) continue;
      if (def.hole && Math.hypot(x - def.hole[0], y - def.hole[1]) < def.hole[2]) continue; // 洞里不放裂块
      let par = -1; if (prev) for (let q = 0; q < prev.length; q++){ const c = prev[q]; if (x < c.x0 || x > c.x1 || y < c.y0 || y > c.y1) continue; if (inPoly(x, y, c.poly)){ par = q; break; } }
      if (prev && par < 0) continue;
      grid.set(i + ',' + j, seeds.length); seeds.push({ x, y, i, j, par }); }
    seeds.forEach(sd => { const pp = sd.par >= 0 ? prev[sd.par].poly : P; let poly = pp;
      for (let di = -2; di <= 2 && poly.length > 2; di++) for (let dj = -2; dj <= 2 && poly.length > 2; dj++){ if (!di && !dj) continue;
        const k = grid.get((sd.i + di) + ',' + (sd.j + dj)); if (k === undefined) continue; const b = seeds[k]; if (b.par !== sd.par) continue; const nx = b.x - sd.x, ny = b.y - sd.y;
        poly = clipHalf(poly, nx, ny, nx * (sd.x + b.x) / 2 + ny * (sd.y + b.y) / 2); }
      if (poly.length < 3) return; const mm = areaC(poly); if (mm.a < 1e-4) return;
      // 新裂开的边加一点抖动，裂纹才不像尺子画的；沿着大块原来的边就不动，免得出现两道挨着的线
      const pts = []; poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; pts.push(p); const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (len > 0.025 && (!prev || edgeDist((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, pp) > 0.004)){ const jt = (r() - 0.5) * 0.22 * len; pts.push([(p[0] + q[0]) / 2 - (q[1] - p[1]) / len * jt, (p[1] + q[1]) / 2 + (q[0] - p[0]) / len * jt]); } });
      const gi = Math.max(0, Math.min(N, Math.round((mm.cx + EXT) / HH))), gj = Math.max(0, Math.min(N, Math.round((mm.cy + EXT) / HH)));
      let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of pts){ x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      cur.push({ poly: pts, x0, x1, y0, y1 });
      all.push({ lv, poly: pts, cx: mm.cx, cy: mm.cy, a: mm.a, k: gj * N1 + gi, rk: Math.max(1, Math.round(Math.sqrt(mm.a) / HH * 0.7)),
        th: (L.th[0] + L.th[1] * r()) * hard, pth: 0.28 + 0.45 * r(), pr: r(), done: false, peeled: false }); });
    prev = cur; });
  return all; }

// 碎壳贴图：把这块壳原本的图案剪下来，带一点厚度阴影
function makeSprite(def, poly, cx, cy){ let x0 = 9, y0 = 9, x1 = -9, y1 = -9;
  for (const p of poly){ x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const pad = (def.thick ?? 1) > 1.2 ? 4 + Math.ceil(2.6 * def.thick) : 4, w = Math.ceil((x1 - x0) * PX) + pad * 2, h = Math.ceil((y1 - y0) * PX) + pad * 2, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d'), tx = (cx - x0) * PX, ty = (cy - y0) * PX;
  const pathOn = (g, dx, dy, s = 1) => { g.beginPath(); poly.forEach((p, i) => { const X = pad + tx + (p[0] - cx) * PX * s + dx, Y = pad + ty + (p[1] - cy) * PX * s + dy; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); }, path = (dx, dy, s) => pathOn(c, dx, dy, s), I1 = [1, 0, 0, 1, 0, 0];
  // clean：只有这块壳本身（揉进面团时用，不带阴影和白边）
  const cl = document.createElement('canvas'); cl.width = w; cl.height = h; const q = cl.getContext('2d');
  inPath(q, w, h, I1, g => pathOn(g, 0, 0), g => g.drawImage(bodyCanvas(def), -(TS / 2 + x0 * PX) + pad, -(TS / 2 + y0 * PX) + pad));
  const B0 = bodyData(def), o0 = (Math.max(0, Math.min(TS - 1, Math.round(TS / 2 + cy * PX))) * TS + Math.max(0, Math.min(TS - 1, Math.round(TS / 2 + cx * PX)))) * 4;
  const sc = B0[o0 + 3] > 100 ? [B0[o0], B0[o0 + 1], B0[o0 + 2]] : [245, 240, 235], lip = sc.map(v => Math.round(v + (255 - v) * 0.3)).join(','), dark = sc.map(v => Math.round(v * 0.5)).join(','), dc = (def.dough || '245,238,228').split(',').map(Number), side = dc.map((v, i) => Math.round((v * 0.6 + sc[i] * 0.4) * 0.78)).join(',');
  const tk = def.thick ?? 1 /* 做捏捏：壳越厚，碎片的侧边越厚 */; c.save(); c.shadowColor = 'rgba(50,30,24,.42)'; c.shadowBlur = 4 * Math.min(2, tk); c.shadowOffsetX = 1.4 * tk; c.shadowOffsetY = 3 * tk; path(0.9 * tk, 2.4 * tk); c.fillStyle = `rgb(${dark})`; c.fill(); c.restore();
  c.save(); path(0.45 * tk, 1.2 * tk); c.fillStyle = `rgb(${side})`; c.fill(); c.restore();
  inPath(c, w, h, I1, g => pathOn(g, 0, 0), g => { g.drawImage(bodyCanvas(def), -(TS / 2 + x0 * PX) + pad, -(TS / 2 + y0 * PX) + pad);
    const ang = Math.random() * TAU, gx = Math.cos(ang) * w * 0.5, gy = Math.sin(ang) * h * 0.5, gr = g.createLinearGradient(w / 2 - gx, h / 2 - gy, w / 2 + gx, h / 2 + gy);
    gr.addColorStop(0, 'rgba(255,255,255,.16)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(40,20,10,.14)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.lineWidth = 1.5; g.strokeStyle = `rgba(${lip},.5)`; pathOn(g, 0, 0); g.stroke(); g.lineWidth = 1; g.strokeStyle = `rgba(${dark},.35)`; pathOn(g, 0.6, 0.9); g.stroke(); });
  // 甜甜圈：碎皮落在洞上的那部分（连阴影和白边）挖掉，不然洞里会出现灰色的碎片
  if (def.hole){ const [hx, hy, hr] = def.hole, X = pad + tx + (hx - cx) * PX, Y = pad + ty + (hy - cy) * PX;
    for (const g of [c, q]){ g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.arc(X, Y, hr * PX, 0, TAU); g.fill(); g.restore(); } }
  const B = bodyData(def), bx = Math.max(0, Math.min(TS - 1, Math.round(TS / 2 + cx * PX))), by = Math.max(0, Math.min(TS - 1, Math.round(TS / 2 + cy * PX))), o = (by * TS + bx) * 4;
  return { cv, clean: cl, w, h, cx: pad + tx, cy: pad + ty, r: Math.max(x1 - x0, y1 - y0) / 2, mx: cx, my: cy, poly, col: B[o + 3] > 100 ? `${B[o]},${B[o + 1]},${B[o + 2]}` : (def.dough || '250,245,240') }; }
// 一片碎皮被戳碎：沿一两刀切成 2~4 小片（每片还是原来那块的图案）
function splitSprite(def, s){ const a = Math.random() * Math.PI, nx = Math.cos(a), ny = Math.sin(a), c0 = nx * s.mx + ny * s.my + (Math.random() - 0.5) * s.r * 0.3;
  let parts = [clipHalf(s.poly, nx, ny, c0), clipHalf(s.poly, -nx, -ny, -c0)];
  if (s.r > 0.07){ const b = a + Math.PI / 2 + (Math.random() - 0.5) * 0.6, mx = Math.cos(b), my = Math.sin(b), c1 = mx * s.mx + my * s.my;
    parts = parts.flatMap(p => p.length < 3 ? [] : [clipHalf(p, mx, my, c1), clipHalf(p, -mx, -my, -c1)]); }
  const out = []; for (const p of parts){ if (p.length < 3) continue; const m = areaC(p); if (m.a < 1.5e-4) continue; out.push(makeSprite(def, p, m.cx, m.cy)); } return out; }

// 壳原本的颜色（揉碎的渣从这里取色）
const bodyPix = new Map();
function bodyData(def){ let d = bodyPix.get(def.id); if (d) return d;
  d = bodyCanvas(def).getContext('2d').getImageData(0, 0, TS, TS).data; if (bodyPix.size > 2) bodyPix.delete(bodyPix.keys().next().value); bodyPix.set(def.id, d); return d; }
// 面团的细颗粒（像超轻粘土那样的哑光颗粒感），存在遮罩的蓝通道里
let grainCv = null;
function grainTex(){ if (grainCv) return grainCv; const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), im = x.createImageData(s, s), r = rng(7);
  for (let i = 0; i < s * s; i++){ im.data[4 * i + 2] = (40 + r() * 175) | 0; im.data[4 * i + 3] = 255; } x.putImageData(im, 0, 0); return grainCv = c; }
// 表面细纹：一张能平铺的多层噪声。RG=起伏的斜率（拿来抖法线，蜡壳有细细的橘皮纹、面团有颗粒），B=高度
let noiseCv = null;
function noiseTex(){ if (noiseCv) return noiseCv; const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), im = x.createImageData(S, S), r = rng(11);
  const L = [[8, 0.45], [16, 0.3], [32, 0.2], [64, 0.12], [128, 0.06]].map(([g, a]) => { const v = new Float32Array(g * g); for (let i = 0; i < v.length; i++) v[i] = r(); return [g, a, v]; });
  const Hh = new Float32Array(S * S); let mn = 9, mx = -9;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++){ let h = 0;
    for (const [g, a, v] of L){ const fx = i / S * g, fy = j / S * g, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), at = (p, q) => v[(q % g) * g + (p % g)];
      h += a * ((at(x0, y0) * (1 - sx) + at(x0 + 1, y0) * sx) * (1 - sy) + (at(x0, y0 + 1) * (1 - sx) + at(x0 + 1, y0 + 1) * sx) * sy); }
    Hh[j * S + i] = h; mn = Math.min(mn, h); mx = Math.max(mx, h); }
  const k8 = v => Math.max(0, Math.min(255, Math.round(v)));
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++){ const k = j * S + i, d = mx - mn;
    im.data[4 * k] = k8(128 + (Hh[j * S + (i + 1) % S] - Hh[j * S + (i + S - 1) % S]) / d * 700); im.data[4 * k + 1] = k8(128 + (Hh[((j + 1) % S) * S + i] - Hh[((j + S - 1) % S) * S + i]) / d * 700);
    im.data[4 * k + 2] = k8((Hh[k] - mn) / d * 255); im.data[4 * k + 3] = 255; }
  x.putImageData(im, 0, 0); return noiseCv = c; }
// 一粒碎渣：不规则的小多边形，揉得越快拉得越长
function fleck(X, x, y, s, ang, el, col, nv){ const c = Math.cos(ang), sn = Math.sin(ang), n = nv || 3 + ((Math.random() * 3) | 0);
  X.fillStyle = col; X.beginPath();
  for (let i = 0; i < n; i++){ const a = i / n * TAU + Math.random() * 0.9, rr = s * (0.5 + Math.random() * 0.6), px = Math.cos(a) * rr * el, py = Math.sin(a) * rr;
    const X1 = x + px * c - py * sn, Y1 = y + px * sn + py * c; i ? X.lineTo(X1, Y1) : X.moveTo(X1, Y1); }
  X.closePath(); X.fill(); }

// ---------- 面团 ----------
class Dough {
  constructor(def, withCracks){ this.def = def; const m = this.m = def.mt ? Object.assign({}, MAT[def.mat], def.mt) : MAT[def.mat]; const poly = silhouette(def), seg = poly.map((a, i) => [a, poly[(i + 1) % poly.length]]);
    const P = this.P = new Float32Array(V * 2), Z = this.Z = new Float32Array(V), M = this.M = new Uint8Array(V), zmax = this.zmax = m.zmax * (def.z || 1);
    for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++){ const k = j * N1 + i, x = -EXT + i * HH, y = -EXT + j * HH; P[2 * k] = x; P[2 * k + 1] = y;
      if (def.inside(x, y)){ M[k] = 1; let d = 9; for (const s of seg) d = Math.min(d, segD(x, y, s[0], s[1])); if (def.hole) d = Math.min(d, Math.hypot(x - def.hole[0], y - def.hole[1]) - def.hole[2]); Z[k] = d; } }
    // 饱满：不是平顶的枕头，而是一整颗圆鼓鼓的——边上圆角收得快，中间一直鼓到最高点（像真的面包、汤圆、鸡蛋）
    { let dm = 0.05; for (let k = 0; k < V; k++) if (M[k]) dm = Math.max(dm, Z[k]); const pf = def.plump ?? 1.28, rr = Math.min(0.3, dm * 0.7);
      for (let k = 0; k < V; k++) if (M[k]){ const d = Z[k], t1 = Math.min(1, d / rr), t2 = Math.min(1, d / dm); Z[k] = zmax * pf * (0.3 * Math.sqrt(t1 * (2 - t1)) + 0.7 * Math.sqrt(t2 * (2 - t2))); } }
    // 表面本身的起伏：鸡蛋仔一颗颗的泡、苹果顶上的窝、蓝莓的小皇冠
    if (def.hmap) for (let k = 0; k < V; k++) if (M[k]) Z[k] *= def.hmap(P[2 * k], P[2 * k + 1]);
    // 甜甜圈中间的洞：馅不往里流、不往里堆（不然会在洞里积成一颗红球）
    this.bar = null; if (def.hole){ this.bar = new Uint8Array(V); for (let k = 0; k < V; k++) if (!M[k] && Math.hypot(P[2 * k] - def.hole[0], P[2 * k + 1] - def.hole[1]) < def.hole[2] + 0.02) this.bar[k] = 1; }
    this.P0 = P.slice(); this.Z0 = Z.slice();
    // 手机上（尤其 iPhone 抖音里 JS 没有加速）每帧要省着算：先记下面团盖住的格子、外面的格子，热循环只扫这些
    { const mk = [], mi = [], ou = []; for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++){ const k = j * N1 + i, inn = i > 0 && j > 0 && i < N && j < N; if (M[k]){ mk.push(k); if (inn) mi.push(k); } else if (inn) ou.push(k); }
      this.MK = Int32Array.from(mk); this.MI = Int32Array.from(mi); this.inner = mk.length === mi.length;
      const dm = dilate(M, 6), ob = [], of = []; for (const k of ou) (dm[k] ? ob : of).push(k); this.OB = Int32Array.from(ob); this.OF = Int32Array.from(of);
      const RG = this.RG = dilate(M, 8), r0 = new Int16Array(N1), r1 = new Int16Array(N1); let jA = N1, jB = -1;
      for (let j = 0; j < N1; j++){ let a = N1, b = -1; for (let i = 0; i < N1; i++) if (RG[j * N1 + i]){ if (a > i) a = i; b = i; } r0[j] = a; r1[j] = b; if (b >= 0){ if (jA > j) jA = j; jB = j; } }
      let cA = N1, cB = -1; for (let j = 0; j < N1; j++) if (r1[j] >= 0){ if (r0[j] < cA) cA = r0[j]; if (r1[j] > cB) cB = r1[j]; } this.rows = { r0, r1, jA, jB, cA, cB }; }
    this.ST = new Float32Array(V); this.CD = new Float32Array(V); this.OP = new Float32Array(V); this.PE = new Float32Array(V);
    this.J = new Float32Array(V).fill(1); this.Jp = new Float32Array(V).fill(1); this.act = new Float32Array(V); this.lock = new Uint8Array(V); this.CR = new Float32Array(V).fill(1); this.G0 = new Float32Array(V).fill(1); this.list = new Int32Array(V);
    for (let k = 0; k < V; k++) if (M[k]){ const g = this.grad(k, Z); this.G0[k] = Math.sqrt(1 + g); }
    this.core = CORE[def.core || MAT_CORE[def.mat]] || CORE.clay; if (def.cr) this.core = Object.assign({}, this.core, def.cr) /* 做捏捏：每颗自己调的芯手感 */; this.FZ = new Float32Array(V);
    this.fill = def.fill ? Object.assign({}, FILL[def.fill.kind] || FILL.cream, def.fill) : null; this.pres = 0; this.popped = 0; this.emit = null; this.oozed = 0;
    this.vol0 = this.volume(); this.reform = 0; this.crazed = 0; this.cracks = 0; this.peels = 0; this.embeds = 0; this.flakes = [];
    if (withCracks){ this.cells = buildCracks(def, (Math.random() * 1e9) | 0); this.l2 = this.cells.filter(c => c.lv === 2).reduce((s, c) => s + c.a, 0);
      this.mcv = document.createElement('canvas'); this.mcv.width = this.mcv.height = DS; const X = this.mctx = this.mcv.getContext('2d'); X.fillStyle = '#000'; X.fillRect(0, 0, DS, DS);
      X.globalCompositeOperation = 'lighter'; const gt = grainTex(), gs = 512; for (let y = 0; y < DS; y += gs) for (let x = 0; x < DS; x += gs) X.drawImage(gt, x, y, gs, gs); X.globalCompositeOperation = 'source-over';
      this.ccv = document.createElement('canvas'); this.ccv.width = this.ccv.height = CS; this.cctx = this.ccv.getContext('2d'); this.dirtyD = this.dirtyC = true;
      this.dcol = def.dough || '252,249,242'; this.kneaded = 0; this.buildMix();
      if (def.under){ this.ucv = document.createElement('canvas'); this.ucv.width = this.ucv.height = US; this.uctx = this.ucv.getContext('2d'); this.dirtyU = true; bodyCanvas(def.under); } }
    if (this.fill){ this.fillLeft = this.vol0 * (this.fill.amount || 0.11) * BURSTX; this.need = this.fill.need || 1;
      // 一串（葡萄、蓝莓、豌豆荚…）：每一颗自己攒劲、自己爆、自己有一份馅，互不相干。lobes = [[x, y, 半径], …]
      if (def.lobes){ const rs = def.lobes.reduce((a, l) => a + l[2] * l[2], 0); this.need0 = this.need; this.lobes = def.lobes.map(([x, y, r], i) => ({ i, x, y, r, k: Math.max(0.35, Math.min(1, r / 0.55)) /* 小的一颗，攒的劲也少一点就够 */, pres: 0, popped: 0, emit: null, fillLeft: this.fillLeft * r * r / rs })); } } }
  grad(k, Z){ const M = this.M, i = k % N1, j = (k / N1) | 0, zl = i > 0 && M[k - 1] ? Z[k - 1] : 0, zr = i < N && M[k + 1] ? Z[k + 1] : 0,
      zu = j > 0 && M[k - N1] ? Z[k - N1] : 0, zd = j < N && M[k + N1] ? Z[k + N1] : 0, gx = (zr - zl) / (2 * HH), gy = (zd - zu) / (2 * HH); return gx * gx + gy * gy; }
  volume(){ const MK = this.MK, Z = this.Z, J = this.J; let v = 0; for (let q = 0; q < MK.length; q++){ const k = MK[q]; v += Z[k] * J[k]; } return v * HA; }
  computeJ(){ const P = this.P, J = this.J;
    if (this.inner){ const MK = this.MK, Q = N1 * 2; for (let q = 0; q < MK.length; q++){ const k = MK[q], x = 2 * k, ex = P[x + 2] - P[x], ey = P[x + 3] - P[x + 1], fx = P[x + Q] - P[x], fy = P[x + Q + 1] - P[x + 1]; J[k] = (ex * fy - ey * fx) / HA; } return; }
    for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++){ const k = j * N1 + i, sx = i < N ? 1 : -1, sy = j < N ? 1 : -1, kx = k + sx, ky = k + sy * N1;
      const ex = (P[2 * kx] - P[2 * k]) * sx, ey = (P[2 * kx + 1] - P[2 * k + 1]) * sx, fx = (P[2 * ky] - P[2 * k]) * sy, fy = (P[2 * ky + 1] - P[2 * k + 1]) * sy;
      J[k] = (ex * fy - ey * fx) / HA; } }

  step(dt, F, ev){ const m = this.m, P = this.P, Z = this.Z, M = this.M; this.clock = (this.clock || 0) + dt;
    if (this.reform > 0){ this.reform -= dt; const a = Math.min(1, dt * 8), P0 = this.P0, Z0 = this.Z0;
      for (let k = 0; k < V; k++){ P[2 * k] += (P0[2 * k] - P[2 * k]) * a; P[2 * k + 1] += (P0[2 * k + 1] - P[2 * k + 1]) * a; Z[k] += (Z0[k] - Z[k]) * a; } }
    // 回弹（做捏捏里的面团选的）：手指没按着的地方，慢慢（或很快）弹回原来的样子；rebound 越大回得越快，0 就是按哪儿留哪儿
    const rbk = this.core.rebound || 0; if (rbk > 0 && !(this.reform > 0)){ const a = Math.min(0.4, dt * rbk), P0 = this.P0, Z0 = this.Z0, act = this.act, MI = this.MI;
      for (let q = 0; q < MI.length; q++){ const k = MI[q]; if (act[k] > 0.02) continue; const x = 2 * k; P[x] += (P0[x] - P[x]) * a; P[x + 1] += (P0[x + 1] - P[x + 1]) * a; Z[k] += (Z0[k] - Z[k]) * a; } }
    // 1. 手指（面团是塑性的：被按下去、被带走的部分不会自己回来）
    this.act.fill(0); this.lock.fill(0); const ab = this.ab || (this.ab = new Int32Array(4)); ab[0] = ab[1] = N1; ab[2] = ab[3] = -1;
    for (const f of F) this.press(f, dt, ev);
    if (this.fill){ for (const f of F) this.fillPress(f, dt, ev); if (this.lobes){ for (const L of this.lobes) if (L.emit){ this.lobeIn(L); this.emitStep(dt, ev); this.lobeOut(L); } this.lobeAgg(); } else if (this.emit) this.emitStep(dt, ev); }
    // 2. 会塌的材质慢慢摊平一点：只在捏着和刚松手的一秒多里塌（放着不动的不会自己塌、自己裂、酥度自己涨）；网格保持顺滑
    this.idle = F.length ? 0 : (this.idle ?? 9) + dt;
    const kf = Math.min(0.4, m.flow * dt * 5) * Math.max(0, 1 - this.idle / 1.5), MI = this.MI, MK = this.MK;
    for (let q = 0; q < MI.length; q++){ const k = MI[q], x = 2 * k, y = x + 1, u = 2 * N1;
      const s = (M[k - 1] ? Z[k - 1] : 0) + (M[k + 1] ? Z[k + 1] : 0) + (M[k - N1] ? Z[k - N1] : 0) + (M[k + N1] ? Z[k + N1] : 0);
      Z[k] += (s * 0.25 - Z[k]) * kf;
      P[x] += ((P[x - 2] + P[x + 2] + P[x - u] + P[x + u]) * 0.25 - P[x]) * 0.002; P[y] += ((P[y - 2] + P[y + 2] + P[y - u] + P[y + u]) * 0.25 - P[y]) * 0.002; }
    for (let it = 0; it < 5; it++){ const OU = it < 4 ? this.OB : this.OF; for (let q = 0; q < OU.length; q++){ const k = OU[q], x = 2 * k, y = x + 1, u = 2 * N1;
      P[x] += ((P[x - 2] + P[x + 2] + P[x - u] + P[x + u]) * 0.25 - P[x]) * 0.8; P[y] += ((P[y - 2] + P[y + 2] + P[y - u] + P[y + u]) * 0.25 - P[y]) * 0.8; } }
    // 3. 体积：哪块被扯大了就变薄，被挤小了就变厚（面团不会凭空多出来或少掉）
    this.computeJ(); const J = this.J, Jp = this.Jp;
    // 保护：哪里被揉得快要翻折了（面积挤到接近 0），就把那几个点往周围摊一摊
    let bad = 0;
    for (let q0 = 0; q0 < MI.length; q0++){ const k = MI[q0]; if (J[k] > 0.3) continue; bad++;
      for (const q of [k, k + 1, k + N1, k + N1 + 1]){ const qi = q % N1, qj = (q / N1) | 0; if (qi < 1 || qj < 1 || qi >= N || qj >= N) continue; const x = 2 * q, y = x + 1, u = 2 * N1;
        P[x] += ((P[x - 2] + P[x + 2] + P[x - u] + P[x + u]) * 0.25 - P[x]) * 0.35; P[y] += ((P[y - 2] + P[y + 2] + P[y - u] + P[y + u]) * 0.25 - P[y]) * 0.35; } }
    if (bad) this.computeJ();
    for (let q = 0; q < MK.length; q++){ const k = MK[q], Jk = J[k] > 0.05 ? J[k] : 0.05;
      // 一帧最多变 15%~18%，没用完的部分记下来下一帧接着算，这样面团总量不会被“抻开又挤回”悄悄变多
      if (this.reform <= 0){ const want = Jp[k] / Jk, r = want > 1.18 ? 1.18 : want < 0.85 ? 0.85 : want, w2 = want / r; Z[k] *= r; Jp[k] = Jk * (w2 > 4 ? 4 : w2 < 0.25 ? 0.25 : w2); } else Jp[k] = Jk; }
    const vol = this.volume();
    if (vol < this.vol0 * 0.8){ const a = (this.vol0 * 0.8 - vol) / this.vol0 * Math.min(1, dt * 2), Z0 = this.Z0; for (let q = 0; q < MK.length; q++){ const k = MK[q]; Z[k] += Z0[k] * a; } }
    const cap = this.zmax * 1.35, kc = Math.min(1, dt * 3); for (let q = 0; q < MK.length; q++){ const k = MK[q]; if (Z[k] > cap) Z[k] -= (Z[k] - cap) * kc; }
    this.slump(dt); if (this.fill) this.fillStep(dt);
    // 4. 壳的受力：表面被撑大多少（横向拉伸 × 坡度）、被按下/鼓起多少；裂缝张开的宽度只增不减
    const zm = this.zmax, ST = this.ST, OP = this.OP, Z0 = this.Z0, G0 = this.G0;
    const H2 = 2 * HH, inr = this.inner;
    for (let q = 0; q < MK.length; q++){ const k = MK[q]; let gg;
      if (inr){ const zl = M[k - 1] ? Z[k - 1] : 0, zr = M[k + 1] ? Z[k + 1] : 0, zu = M[k - N1] ? Z[k - N1] : 0, zd = M[k + N1] ? Z[k + N1] : 0, gx = (zr - zl) / H2, gy = (zd - zu) / H2; gg = gx * gx + gy * gy; }
      else gg = this.grad(k, Z);
      const Jk = J[k], zk = Z[k], z0 = Z0[k], A = Jk * Math.sqrt(1 + gg) / G0[k], dn = (z0 > zk ? z0 - zk : 0) / zm;
      let lj = Math.log(Jk > 0.05 ? Jk : 0.05); if (lj < 0) lj = -lj; const s1 = lj * 1.2, s2 = (A - 1) * 1.6;
      const s = (s1 > s2 ? s1 : s2) + dn * 0.7 + (zk > z0 ? zk - z0 : 0) / zm * 0.5;
      if (s > ST[k]) ST[k] = s; let op = (A - 1) * 2.6 + dn * 0.45; op = op < 0 ? 0 : op > 1 ? 1 : op; if (op > OP[k]) OP[k] = op; }
    if (this.cells){ const b = ev.burst * (1 + 0.8 * (this.cold || 0)), budget = [2 * b, 6 * b, 18 * b], cnt = ev.c; let pb = Math.round(3 * b);
      for (const c of this.cells){
        if (!c.done){ if (ST[c.k] >= c.th && cnt[c.lv] < budget[c.lv]){ cnt[c.lv]++; this.crack(c, ev); } continue; }
        if (c.peeled || c.lv === 0 || pb <= 0 || ST[c.k] < c.th + c.pth) continue;
        c.peeled = true; if (c.pr < m.peel * (c.lv === 2 ? 1 : 0.5)){ pb--; this.peel(c, ev); } } }
    this.updateFlakes(dt, F, ev); }

  // 软：手指旁边新捏出来的陡坡当场塌成圆润的缓坡（原本的形状不算），所以不会有玻璃碗那样的直壁和尖棱；手一离开就停，不会回弹
  slump(dt){ const P = this.P, Z = this.Z, Z0 = this.Z0, M = this.M, J = this.J, act = this.act, lock = this.lock, sy = this.m.sy * (this.core.sy || 1), rate = dt * 16 < 0.5 ? dt * 16 : 0.5, sqrt = Math.sqrt;
    const ab = this.ab; if (!ab || ab[2] < 0) return; const i0 = Math.max(0, ab[0] - 1), j0 = Math.max(0, ab[1] - 1), i1 = Math.min(N, ab[2]), j1 = Math.min(N, ab[3]);
    for (let it = 0; it < 2; it++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++){ const k = j * N1 + i; if (!M[k] || lock[k]) continue;
      for (let e = 0; e < 2; e++){ const nb = e ? (j < N ? k + N1 : -1) : (i < N ? k + 1 : -1); if (nb < 0 || !M[nb] || lock[nb]) continue;
        const ak = act[k], an = act[nb], a = ak > an ? ak : an; if (a <= 0) continue;
        const dd = (Z[k] - Z0[k]) - (Z[nb] - Z0[nb]), ax = P[2 * nb] - P[2 * k], ay = P[2 * nb + 1] - P[2 * k + 1], ex = (dd < 0 ? -dd : dd) - sy * sqrt(ax * ax + ay * ay); if (ex <= 0) continue;
        const hi = dd > 0 ? k : nb, lo = dd > 0 ? nb : k, j1h = J[hi], j1l = J[lo], jh = j1h > 0.2 ? j1h : 0.2, jl = j1l > 0.2 ? j1l : 0.2, am = a * 1.6 < 1 ? a * 1.6 : 1, jm = jh < jl ? jh : jl, v1 = ex * 0.5 * rate * am * jm, v2 = Z[hi] * jh * 0.3;
        const v = v1 < v2 ? v1 : v2; Z[hi] -= v / jh; Z[lo] += v / jl; } } }

  press(f, dt, ev){ const m = this.m, g = f.g, def = this.def, P = this.P, Z = this.Z, M = this.M, ST = this.ST, list = this.list;
    let best = -1, bd = 1e9;
    const MK = this.MK; for (let q = 0; q < MK.length; q++){ const k = MK[q], dx = P[2 * k] - f.fx, dy = P[2 * k + 1] - f.fy, d2 = dx * dx + dy * dy; if (d2 < bd){ bd = d2; best = k; } }
    const rf = f.rf;
    if (!f.contact && best >= 0 && Math.sqrt(bd) < rf * 0.9){ f.contact = true; f.zc = Math.max(Z[best], 0.3 * this.zmax); f.df = 0; ev.touch = 1; f.hit = true; }
    const li = best >= 0 ? 1 - Math.min(1, this.CD[best]) : 0, ic = this.cold || 0;
    if (f.contact && f.li != null && f.li - li > 0.03 && f.p > 0.2) ev.snap = Math.max(ev.snap, (f.li - li) * (0.5 + f.p) * (g.flat ? 1.4 : 1));
    f.li = li; ev.burst = Math.max(ev.burst, g.burst);
    // 壳没裂的时候顶着手指；一裂开，手指一下子陷进去
    const tgt = Math.min(0.9, f.p * m.soft * this.core.soft * g.depth * (1 - Math.min(0.95, (def.wax ?? 0.5) * m.resist * (def.rs ?? 1) * li * 0.85)) * (1 - 0.5 * ic * li));
    if (f.contact) f.df += (tgt - f.df) * Math.min(1, dt * (tgt > f.df ? 16 : 3));
    const fz = f.contact ? Math.max(f.zc * (1 - f.df), this.zmax * 0.13) : 9, R3 = rf * 3.4, R3s = R3 * R3, pl = 1;
    let dvx = f.dvx, dvy = f.dvy, mv = Math.sqrt(dvx * dvx + dvy * dvy); const mvMax = dt > 1 / 60 ? 0.12 * dt * 60 : 0.12; if (mv > mvMax){ dvx *= mvMax / mv; dvy *= mvMax / mv; mv = mvMax; }
    const gr = g.knead ? rf * 1.7 : g.grab ? rf * 1.8 : rf * 1.5, kd = Math.min(0.45, 0.15 + m.drag * 0.8);
    let n = 0, removed = 0, rs = 0, rc = 0;
    const fx0 = f.fx, fy0 = f.fy, act = this.act, lock = this.lock, Jm = this.J, ab0 = this.ab, rmv = dt * 18 < 1 ? dt * 18 : 1, contact = f.contact, rf16 = rf * 1.6, rf24 = rf * 2.4, rf08 = rf * 0.8, sqrt = Math.sqrt;
    for (let q = 0; q < MK.length; q++){ const k = MK[q], dx = P[2 * k] - fx0, dy = P[2 * k + 1] - fy0, d2 = dx * dx + dy * dy; if (d2 > R3s) continue; list[n++] = k; const d = sqrt(d2);
      if (d > rf16 && d < rf24){ rs += Z[k]; rc++; }
      if (contact){ const aw = 1 - d / R3; if (aw > act[k]){ act[k] = aw; const ab = ab0, ai = k % N1, aj = (k / N1) | 0; if (ai < ab[0]) ab[0] = ai; if (aj < ab[1]) ab[1] = aj; if (ai > ab[2]) ab[2] = ai; if (aj > ab[3]) ab[3] = aj; } if (d < rf08) lock[k] = 1; }
      if (contact && d < rf){ const q = d / rf, al = fz + (g.flat ? rf * 0.5 * Math.pow(q, 5) : rf * 1.1 * (1 - sqrt(1 - q * q)));
        if (Z[k] > al){ const ex = (Z[k] - al) * rmv; Z[k] -= ex; const jk = Jm[k]; removed += ex * (jk > 0.2 ? jk : 0.2); } }
      // 揉：手掌底下那一大团面跟着手走（往前推、后面被抻开），不是只在原地按坑
      if (mv > 0 && d < gr){ const w = g.knead ? Math.pow(1 - d / gr, 1.3) * kd * (f.contact ? 1 : 0.4)
          : g.grab ? Math.pow(1 - d / gr, 1.2) * m.pull * (f.contact ? 1 : 0.4) : Math.pow(1 - d / gr, 1.5) * m.drag * g.drag * (f.contact ? 1 : 0.5);
        P[2 * k] += dvx * w; P[2 * k + 1] += dvy * w; ST[k] += mv * w * 1.4; }
      if (f.contact && d < rf * 2){ let ld = f.p * li * (1 - d / (rf * 2)) * 0.62 * g.load; if (f.hit && d < rf * 1.5){ const im = (0.62 + 0.3 * g.load) * (1 - d / (rf * 1.5)); if (im > ld) ld = im; } ld *= 1 + 0.4 * ic; if (ld > ST[k]) ST[k] = ld; } }
    // 拖着走的时候，手指跟着周围的表面高度走（按出一道沟），而不是把整片铲平
    if (f.contact && mv > 1e-4 && rc) f.zc += (Math.max(rs / rc, 0.3 * this.zmax) - f.zc) * Math.min(1, dt * 5);
    // 被挤开的面：一部分在手指旁边鼓起一圈（之后会塌成缓坡），一部分让整团面都胖一点、往外摊开一点——软东西按一处，别处跟着鼓
    if (removed > 0){ const vol = removed * HA, outF = Math.min(0.8, m.spread * (g.flat ? 1.6 : 1.1)) * (g.knead ? 0.3 : 1), out = vol * outF, rim = vol - out, za = 0.35 * this.zmax, zh = this.zmax * 1.2, ux = mv > 1e-4 ? dvx / mv : 0, uy = mv > 1e-4 ? dvy / mv : 0, J = this.J;
      const R2 = rf * 3, sin = Math.sin, PI = Math.PI, zmx = this.zmax, rf11 = rf * 1.1, rf015 = rf * 0.15, gk = (g.flat ? 1.5 : 0.9) * pl, DS = this.dsc || (this.dsc = new Float64Array(V));
      let sw = 0, sb = 0;
      for (let q = 0; q < n; q++){ const k = list[q], dx = P[2 * k] - fx0, dy = P[2 * k + 1] - fy0, d = sqrt(dx * dx + dy * dy); if (d > rf && d < R2){ const zz = 1 - Z[k] / zh; sw += sin(PI * (d - rf) / (R2 - rf)) * (zz > 0 ? zz : 0); } }
      for (let q = 0; q < MK.length; q++){ const k = MK[q], dx = P[2 * k] - fx0, dy = P[2 * k + 1] - fy0, d = sqrt(dx * dx + dy * dy); DS[q] = d; if (d > rf11){ const zk = Z[k], zz = 1 - zk / zh, jk = J[k]; sb += (0.35 + zk / zmx) * (zz > 0 ? zz : 0) / (0.25 + d) * (jk > 0.2 ? jk : 0.2); } }
      const swOn = sw > 1e-3, sbOn = sb > 1e-3;
      for (let q = 0; q < MK.length; q++){ const k = MK[q], dx = P[2 * k] - fx0, dy = P[2 * k + 1] - fy0, d = DS[q] || 1e-4;
        if (swOn && d > rf && d < R2){ const zz = 1 - Z[k] / zh; Z[k] += rim * (sin(PI * (d - rf) / (R2 - rf)) * (zz > 0 ? zz : 0)) / sw / HA; }
        if (sbOn && d > rf11){ const zk = Z[k], zz = 1 - zk / zh; Z[k] += out * (0.35 + zk / zmx) * (zz > 0 ? zz : 0) / (0.25 + d) / sb / HA; }
        if (d > rf015){ const push = out / (TAU * (d > rf ? d : rf) * za) * gk; P[2 * k] += dx / d * push; P[2 * k + 1] += dy / d * push; } } }
    // 揉面：手底下的面被抹平、边缘被揉圆，挤出来的面堆回手心那一团（总量不变）；抻开的地方往手这边收拢——越揉越光滑、越成一团
    if (g.knead && f.contact && mv > 1e-4){ const kk = Math.min(0.45, mv * 12), rs2 = rf * 2.4, J = this.J; let lost = 0, ws = 0;
      for (let q = 0; q < n; q++){ const k = list[q], hx = P[2 * k] - fx0, hy = P[2 * k + 1] - fy0, d = sqrt(hx * hx + hy * hy); if (d > rs2) continue;
        const s4 = (M[k - 1] ? Z[k - 1] : 0) + (M[k + 1] ? Z[k + 1] : 0) + (M[k - N1] ? Z[k - N1] : 0) + (M[k + N1] ? Z[k + N1] : 0), dz = (s4 * 0.25 - Z[k]) * kk * Math.min(1, 1.6 * (1 - d / rs2));
        Z[k] += dz; lost -= dz * J[k]; const w = 1 - (d / rs2) * (d / rs2); ws += w * J[k];
        const i = k % N1, j = (k / N1) | 0; if (i < 1 || j < 1 || i >= N || j >= N) continue; const x = 2 * k, y = x + 1, u = 2 * N1, kp = kk * 0.6 * Math.min(1, 1.6 * (1 - d / rs2));
        P[x] += ((P[x - 2] + P[x + 2] + P[x - u] + P[x + u]) * 0.25 - P[x]) * kp; P[y] += ((P[y - 2] + P[y + 2] + P[y - u] + P[y + u]) * 0.25 - P[y]) * kp; }
      if (ws > 0 && lost > 0) for (let q = 0; q < n; q++){ const k = list[q], hx = P[2 * k] - fx0, hy = P[2 * k + 1] - fy0, d = sqrt(hx * hx + hy * hy); if (d < rs2) Z[k] += lost * (1 - (d / rs2) * (d / rs2)) / ws; }
      if (best >= 0) this.kneadPaint(f, best, mv, dvx, dvy); }
    const work = removed * 0.6 + mv * 8 * (f.contact ? 1 : 0.3); ev.rate += work;
    // 碎壳的“沙沙”声有限：同一块地方越碾越碎，声音越来越细、越来越小，碾成粉就没声了
    if (f.contact){ const CR = this.CR, CD = this.CD, PE = this.PE; let cs = 0, ws = 0; const wear = (mv * 0.8 + dt * f.p * 0.1 + removed * 0.004) * (g.knead ? 1.8 : 1);
      for (let q = 0; q < n; q++){ const k = list[q], hx = P[2 * k] - fx0, hy = P[2 * k + 1] - fy0, d = sqrt(hx * hx + hy * hy); if (d > rf * 1.2) continue; const w = 1 - d / (rf * 1.2), cd = Math.min(1, CD[k] * 1.5) * (PE[k] > 0.5 ? 0.3 : 1);
        cs += CR[k] * cd * w; ws += w; if (cd > 0.1 && CR[k] > 0){ const before = CR[k]; CR[k] = Math.max(0, CR[k] - wear * w * cd);
          if ((before > 0.66 && CR[k] <= 0.66) || (before > 0.33 && CR[k] <= 0.33)){ this.microCrack(k); ev.grind++; } } }
      const crunch = ws ? cs / ws : 0; ev.crk += work * crunch * 1.3; ev.fine = Math.max(ev.fine, crunch); }
    // 珠子：捏到露出来的地方，会从面团里“啵”地挤出来滚到桌上；泡沫粒被按到会“咔”地压扁
    if (this.beads && f.contact){ const CD = this.CD, PE = this.PE, OP = this.OP, Z0 = this.Z0, now = this.clock || 0;
      for (const b of this.beads){ if (b.out) continue; const k = b.k, bx = P[2 * k] + b.ox, by = P[2 * k + 1] + b.oy, d = Math.hypot(bx - f.fx, by - f.fy); if (d > rf * 1.15) continue;
        let ex = Math.max(PE[k], Math.min(1, CD[k] * 1.4) * Math.min(1, 0.3 + OP[k] * 2)); if (g.knead) ex = Math.max(ex, 0.7);
        if (b.kind === 'foam' && !b.popped && f.p > 0.4 && ex > 0.15 && Math.random() < dt * 8 * (0.3 + ex)){ b.popped = true; this.squashBead(b); ev.foam++; continue; }
        const sq = Math.max(0, 1 - Z[k] / Math.max(1e-4, Z0[k]));
        if (ex > 0.3 && (sq > 0.18 || g.knead) && f.p > 0.45 && now - (this.lastOut ?? -9) > 0.08 && Math.random() < dt * (b.kind === 'foam' ? 1.6 : 3.5) * (0.5 + sq + (g.knead ? 0.5 : 0))){
          b.out = true; this.lastOut = now; this.eraseBead(b); ev.beads.push({ x: bx, y: by, r: b.r, col: b.col, kind: b.kind }); } } }
    // 珍珠岩：捏着沙沙响；同一块越捏越碎，碎成粉就不响了
    if (this.SB && f.contact){ const SB = this.SB, w0 = (mv * 1.4 + removed * 0.008 + dt * f.p * 0.22) * (g.knead ? 1.5 : 1); let sd = 0;
      for (let q = 0; q < n; q++){ const k = list[q]; if (SB[k] <= 0) continue; const d = Math.hypot(P[2 * k] - f.fx, P[2 * k + 1] - f.fy); if (d > rf * 1.2) continue;
        const w = 1 - d / (rf * 1.2), before = SB[k], a = Math.min(before, w0 * w); SB[k] = before - a; sd += a * (0.3 + before);
        if ((before > 0.6 && SB[k] <= 0.6) || (before > 0.25 && SB[k] <= 0.25)) this.crushSand(k, SB[k]); }
      ev.sand += sd; }
    if (this.fill && f.contact && best >= 0) this.squeezeFill(f, dt, ev, removed, n, best); }

  // 憋劲：越捏里面越鼓，快到了会从裂缝里渗出一点点，够了就“噗”地爆出一大坨；爆过以后再挤还会一股股冒出来
  // 一串里的每一颗：手指按在哪颗上，就把那颗自己的“劲 / 爆没爆 / 馅还剩多少”换进来算，算完再换回去
  lobeAt(x, y){ let b = null, bd = 0.14; for (const L of this.lobes){ const d = Math.hypot(x - L.x, y - L.y) - L.r; if (d < bd){ bd = d; b = L; } } return b; }
  lobeIn(L){ this.curLobe = L; this.need = this.need0 * L.k; this.pres = L.pres; this.popped = L.popped; this.emit = L.emit; this.fillLeft = L.fillLeft; }
  lobeOut(L){ this.need = this.need0; L.pres = this.pres; L.popped = this.popped; L.emit = this.emit; L.fillLeft = this.fillLeft; this.curLobe = null; }
  lobeAgg(){ const a = this.lobes; this.popped = a.filter(l => l.popped).length; this.pres = a.reduce((m, l) => l.popped ? m : Math.max(m, l.pres), 0); this.emit = (a.find(l => l.emit) || {}).emit || null; this.fillLeft = a.reduce((m, l) => m + l.fillLeft, 0); }
  squeezeFill(f, dt, ev, removed, n, best){ if (!this.lobes) return this.squeezeFill1(f, dt, ev, removed, n, best); const L = this.lobeAt(f.fx, f.fy); if (!L) return; this.lobeIn(L); this.squeezeFill1(f, dt, ev, removed, n, best); this.lobeOut(L); this.lobeAgg(); }
  squeezeFill1(f, dt, ev, removed, n, best){ const g = f.g, list = this.list, P = this.P, FZ = this.FZ, CD = this.CD, rf = f.rf;
    if (!this.popped){ this.pres += dt * f.p * g.load * (g.pinch ? 1.5 : g.flat ? 1.2 : 1) * 0.2 + removed * HA * 1.2;
      const pr = this.pres / this.need;
      if (pr > 0.55 && Math.random() < dt * 9 * pr){ // 渗出来的小珠子
        for (let tries = 0; tries < 6; tries++){ const k = list[(Math.random() * n) | 0], d = Math.hypot(P[2 * k] - f.fx, P[2 * k + 1] - f.fy);
          if (d < rf * 1.05 || d > rf * 2.4 || CD[k] < 0.25 || this.fillLeft < 0.01) continue; const v = 0.0007 + Math.random() * 0.0012; this.blob(P[2 * k], P[2 * k + 1], 0.035, v); this.fillLeft -= v; ev.seep++; break; } }
      if (pr >= 1 && f.p > 0.4) this.pop(f, ev); return; }
    if (this.fillLeft <= 0 || f.p < 0.3) return; // 爆过之后：继续挤，馅从手指旁边一股股冒出来
    const mv = Math.hypot(f.dvx, f.dvy), v = Math.min(this.fillLeft, dt * f.p * (0.035 + mv * 0.6 + removed * 0.4) * 1.9 * this.vol0);
    if (v <= 0) return; const a = Math.random() * TAU; this.blob(f.fx + Math.cos(a) * rf * 1.3, f.fy + Math.sin(a) * rf * 1.3, 0.06 + Math.random() * 0.05, v); this.fillLeft -= v; ev.ooze += v;
    if (this.fill.pearls && Math.random() < dt * 3) ev.beads.push({ x: f.fx + Math.cos(a) * rf * 1.3, y: f.fy + Math.sin(a) * rf * 1.3, r: 0.045 + Math.random() * 0.012, col: this.fill.bits[0], kind: 'boba' }); }
  // 在 (x,y) 附近堆一坨馅（体积 v，半径 r 的高斯形）
  blob(x, y, r, v){ const P = this.P, FZ = this.FZ, bar = this.bar, r2 = r * r * 4; let sw = 0; const L = this.list2 || (this.list2 = new Int32Array(V)), W = this.w2 || (this.w2 = new Float32Array(V)); let n = 0;
    for (let k = 0; k < V; k++){ if (bar && bar[k]) continue; const dx = P[2 * k] - x, dy = P[2 * k + 1] - y, d2 = dx * dx + dy * dy; if (d2 > r2) continue; const w = Math.exp(-d2 / (r * r)); L[n] = k; W[n++] = w; sw += w; }
    if (!sw){ let bk = 0, bd = 1e9; for (let k = 0; k < V; k++){ if (bar && bar[k]) continue; const d2 = (P[2 * k] - x) ** 2 + (P[2 * k + 1] - y) ** 2; if (d2 < bd){ bd = d2; bk = k; } } FZ[bk] += v / HA; return; }
    for (let q = 0; q < n; q++) FZ[L[q]] += v * W[q] / sw / HA; }
  pop(f, ev){ const P = this.P, M = this.M, LB = this.curLobe; let cx = 0, cy = 0, c = 0; if (LB){ cx = LB.x; cy = LB.y; c = 1; } else { for (let k = 0; k < V; k++) if (M[k]){ cx += P[2 * k]; cy += P[2 * k + 1]; c++; } cx /= c || 1; cy /= c || 1; }
    let ux = f.fx - cx, uy = f.fy - cy, ul = Math.hypot(ux, uy); if (ul < 0.05){ const a = Math.random() * TAU; ux = Math.cos(a); uy = Math.sin(a); } else { ux /= ul; uy /= ul; }
    let bx = f.fx + ux * Math.min(0.24, f.rf * 1.1), by = f.fy + uy * Math.min(0.24, f.rf * 1.1);
    if (this.def.hole){ const [hx, hy, hr] = this.def.hole; let rx = f.fx - hx, ry = f.fy - hy; const rl = Math.hypot(rx, ry) || 1; rx /= rl; ry /= rl;
      let ro = hr; while (ro < 1.3 && this.def.inside(hx + rx * ro, hy + ry * ro)) ro += 0.01; const rc = (hr + ro) / 2, sg = Math.random() < 0.5 ? 1 : -1;
      bx = hx + rx * rc; by = hy + ry * rc; ux = -ry * sg; uy = rx * sg; }
    { let bk = -1, bd = 1e9; const Z = this.Z; for (let k = 0; k < V; k++){ if (!M[k] || Z[k] < this.zmax * 0.4) continue; const d2 = (P[2 * k] - bx) ** 2 + (P[2 * k + 1] - by) ** 2; if (d2 < bd){ bd = d2; bk = k; } }
      if (bk >= 0){ bx = P[2 * bk]; by = P[2 * bk + 1]; } }
    this.popped = 1; this.emit = { x: bx, y: by, ux, uy, t: 0, dur: 1.15, total: this.fillLeft * 0.74, out: 0 };
    if (this.fill.pearls) for (let i = 0; i < 8; i++){ const a = Math.random() * TAU, q = Math.random() * 0.08; ev.beads.push({ x: bx + Math.cos(a) * q, y: by + Math.sin(a) * q, r: 0.042 + Math.random() * 0.016, col: this.fill.bits[(Math.random() * 2) | 0], kind: 'boba' }); }
    ev.pop = { x: bx, y: by, ux, uy }; ev.burst = Math.max(ev.burst, 4);
    // 爆开的地方壳全碎、翘起来
    const rr = LB ? Math.min(0.45, LB.r * 1.15) : 0.45; if (this.cells) for (const cl of this.cells){ const d = Math.hypot(this.P[2 * cl.k] - bx, this.P[2 * cl.k + 1] - by); if (d < rr) this.ST[cl.k] = Math.max(this.ST[cl.k], cl.th + cl.pth + 0.2 * (1 - d / rr)); } }
  // 爆浆的那 0.8 秒：馅一股一股往外涌，越涌越远；面团那块跟着瘪下去
  emitStep(dt, ev){ const e = this.emit, F = t => 1 - Math.exp(-t / 0.22), t0 = e.t; e.t = Math.min(e.dur, e.t + dt);
    const v = e.total * (F(e.t) - F(t0)) / F(e.dur); if (v > 0){ const g = Math.min(1, e.t / 0.55), r = 0.07 + 0.2 * g, vm = v * 0.78;
      this.blob(e.x + e.ux * 0.34 * g, e.y + e.uy * 0.34 * g, r, vm); this.fillLeft -= vm; ev.wet += v * 40;
      // 一路甩出去的浆：顺着喷的方向（左右散开一点）落成一坨坨，越到后面落得越远，有的直接甩到桌上
      { const vs = v - vm, nk = 2; for (let q = 0; q < nk; q++){ const a = Math.atan2(e.uy, e.ux) + (Math.random() - 0.5) * 1.5, dd = 0.22 + (0.35 + 0.75 * g) * Math.random();
        this.blob(e.x + Math.cos(a) * dd, e.y + Math.sin(a) * dd, 0.035 + Math.random() * 0.045, vs / nk); this.fillLeft -= vs / nk; } }
      const P = this.P, Z = this.Z, Z0 = this.Z0, M = this.M, cr = this.curLobe ? Math.min(0.6, this.curLobe.r * 1.5) : 0.6; let sw = 0; for (let k = 0; k < V; k++){ if (!M[k]) continue; const d = Math.hypot(P[2 * k] - e.x, P[2 * k + 1] - e.y); if (d < cr) sw += (1 - d / cr) * this.J[k]; }
      if (sw) for (let k = 0; k < V; k++){ if (!M[k]) continue; const d = Math.hypot(P[2 * k] - e.x, P[2 * k + 1] - e.y); if (d < cr) Z[k] = Math.max(Z0[k] * 0.2, Z[k] - v * 0.5 * (1 - d / cr) / sw / HA); } }
    if (e.t >= e.dur) this.emit = null; }
  // 馅会淌：坡比它“能堆的陡度”更陡就往低处流（奶油堆成坨，酱汁摊成一片）
  fillStep(dt){ const fl = this.fill, P = this.P, Z = this.Z, M = this.M, FZ = this.FZ, rate = Math.min(0.5, dt * 10 * fl.flow), yl = fl.yld, bar = this.bar, sqrt = Math.sqrt;
    const { r0, r1, jA, jB, cA, cB } = this.rows;
    // 馅还没流出来（爆浆之前）时整个跳过；流出来之后只算有馅的那一小块（往左、往上最多漫一两格，往右、往下多留几格）
    let bi0 = N1, bi1 = -1, bj0 = N1, bj1 = -1; const sj = jB + 1 < N ? jB + 1 : N, se = cB + 1 < N ? cB + 1 : N;
    for (let j = jA; j <= sj; j++) for (let k = j * N1 + cA, ke = j * N1 + se, i = cA; k <= ke; k++, i++) if (FZ[k] >= 1e-4){ if (i < bi0) bi0 = i; if (i > bi1) bi1 = i; if (j < bj0) bj0 = j; if (j > bj1) bj1 = j; }
    if (bi1 < 0) return;
    for (let it = 0; it < 2; it++){ const pd = it ? 2 : 1, ph = 5 + it, ja = Math.max(jA, bj0 - pd), jb = Math.min(jB, bj1 + ph);   // 一轮是从左上往右下扫的，馅会顺着扫描方向连着流好几格，右边、下边多留点余量
      for (let j = ja; j <= jb; j++){ const ia = Math.max(r0[j], bi0 - pd), ib = Math.min(r1[j], bi1 + ph);
        for (let i = ia; i <= ib; i++){ const k = j * N1 + i;
          for (let e = 0; e < 2; e++){ const nb = e ? (j < N ? k + N1 : -1) : (i < N ? k + 1 : -1); if (nb < 0 || (FZ[k] < 1e-4 && FZ[nb] < 1e-4)) continue;
            const ds = (M[k] ? Z[k] : 0) + FZ[k] - (M[nb] ? Z[nb] : 0) - FZ[nb], hi = ds > 0 ? k : nb, lo = ds > 0 ? nb : k; if (FZ[hi] < 1e-4 || (bar && bar[lo])) continue;
            const ax = P[2 * nb] - P[2 * k], ay = P[2 * nb + 1] - P[2 * k + 1], ex = (ds < 0 ? -ds : ds) - (M[hi] ? yl * 1.7 + 0.25 : M[lo] ? yl : yl * 2.5 + 0.12) * sqrt(ax * ax + ay * ay) - (M[hi] && !M[lo] ? 0.03 : 0); if (ex <= 0) continue;
            const v1 = ex * 0.5 * rate, v2 = FZ[hi] * 0.45, v = v1 < v2 ? v1 : v2; FZ[hi] -= v; FZ[lo] += v; } } } } }
  // 手指压到馅：压成薄薄一层，挤开的馅堆到手指旁边（往前推的时候堆在前面）
  fillPress(f, dt, ev){ if (f.fx == null || f.p < 0.08) return; const P = this.P, Z = this.Z, M = this.M, FZ = this.FZ, rf = f.rf, R3 = rf * 2.6, R3s = R3 * R3;
    const L = this.list2 || (this.list2 = new Int32Array(V)); let n = 0, got = 0; const R2 = Math.min(R3, rf + 0.3), thin = 0.006 + 0.045 * (1 - f.p), mv = Math.hypot(f.dvx || 0, f.dvy || 0), ux = mv > 1e-4 ? f.dvx / mv : 0, uy = mv > 1e-4 ? f.dvy / mv : 0;
    const { r0, r1, jA, jB } = this.rows;
    for (let j = jA; j <= jB; j++) for (let k = j * N1 + r0[j], ke = j * N1 + r1[j]; k <= ke; k++){ const dx = P[2 * k] - f.fx, dy = P[2 * k + 1] - f.fy, d2 = dx * dx + dy * dy; if (d2 > R3s) continue; L[n++] = k;
      if (d2 < rf * rf && FZ[k] > thin && (!M[k] || f.contact)){ const ex = (FZ[k] - thin) * Math.min(1, dt * 16); FZ[k] -= ex; got += ex; } }
    if (got <= 0) return; let sw = 0; const W = this.w2 || (this.w2 = new Float32Array(V));
    for (let q = 0; q < n; q++){ const k = L[q], dx = P[2 * k] - f.fx, dy = P[2 * k + 1] - f.fy, d = Math.hypot(dx, dy) || 1e-4; let w = 0;
      if (d > rf && d < R2 && !(this.bar && this.bar[k])) w = Math.sin(Math.PI * (d - rf) / (R2 - rf)) * Math.max(0.15, 1 + 1.6 * (dx * ux + dy * uy) / d) * (M[k] ? 1 : 0.06); W[q] = w; sw += w; } // 挤开的馅尽量留在面团上，只有一点被推到桌上
    if (sw > 0) for (let q = 0; q < n; q++) if (W[q] > 0) FZ[L[q]] += got * 0.8 * W[q] / sw; // 两成沾到手上了
    ev.wet += got * 6; }
  fillVol(){ let v = 0; for (let k = 0; k < V; k++) v += this.FZ[k]; return v * HA; }
  // 手指那一圈有多少馅（套着袋子时，这些馅会糊到袋子上）
  fillAround(x, y, r){ const P = this.P, FZ = this.FZ; let s = 0, c = 0; for (let k = 0; k < V; k++){ const d2 = (P[2 * k] - x) ** 2 + (P[2 * k + 1] - y) ** 2; if (d2 < r * r){ s += FZ[k]; c++; } } return c ? s / c : 0; }
  takeFill(x, y, r, frac){ const P = this.P, FZ = this.FZ; let got = 0; for (let k = 0; k < V; k++){ const d2 = (P[2 * k] - x) ** 2 + (P[2 * k + 1] - y) ** 2; if (d2 < r * r){ const t = FZ[k] * frac; FZ[k] -= t; got += t; } } return got * HA; }

  // 世界坐标 → 面团上的“材质坐标”（贴图坐标），揉进去的颜色要画在面团自己身上，跟着面团走
  matAt(wx, wy, k){ const P = this.P, P0 = this.P0;
    if (k == null){ let bd = 1e9; for (let q = 0; q < V; q++){ if (!this.M[q]) continue; const dx = P[2 * q] - wx, dy = P[2 * q + 1] - wy, d2 = dx * dx + dy * dy; if (d2 < bd){ bd = d2; k = q; } } }
    const sj = 1 / Math.sqrt(Math.max(0.25, this.J[k])); let ox = (wx - P[2 * k]) * sj, oy = (wy - P[2 * k + 1]) * sj; const ol = Math.hypot(ox, oy);
    if (ol > HH){ ox *= HH / ol; oy *= HH / ol; } return [P0[2 * k] + ox, P0[2 * k + 1] + oy, sj]; }
  // 揉面：面团一块块翻上来盖住壳，壳被揉成越来越小的渣嵌在面团里（都是清楚的小块，不是糊成一片）
  // 拌在芯里的料：画在一张跟着面团一起动的图上，只在露出面团的地方显示；珠子另外记住位置，捏到了能挤出来
  buildMix(){ const mix = mixOf(this.def); this.beads = null; this.glit = 0; this.mixCols = null; if (!mix.length) return;
    const def = this.def, cv = this.icv = document.createElement('canvas'); cv.width = cv.height = IS;
    const X = cv.getContext('2d'), o = IS / 2, r = rng(hash(def.id + 'mix') ^ ((Math.random() * 1e9) | 0)), hole = def.hole;
    const ok = (x, y, m) => def.inside(x, y) && def.inside(x + m, y) && def.inside(x - m, y) && def.inside(x, y + m) && def.inside(x, y - m) && !(hole && Math.hypot(x - hole[0], y - hole[1]) < hole[2] + m);
    const beads = []; this.mixCols = [];
    mix.sort((a, b) => a.r[1] - b.r[1]); // 细粉先画在下面，珠子最后画在上面
    for (const m of mix){ const placed = []; if (!m.beads) this.mixCols.push(...m.cols); if (m.glitter) this.glit = Math.max(this.glit, m.glitter);
      for (let i = 0, tries = 0; i < m.n && tries < m.n * 12; tries++){ const x = (r() * 2 - 1) * 1.25, y = (r() * 2 - 1) * 1.25, rad = m.r[0] + r() * (m.r[1] - m.r[0]);
        if (!ok(x, y, rad * 1.2)) continue; if (m.beads && placed.some(q => Math.hypot(q[0] - x, q[1] - y) < q[2] + rad + 0.012)) continue; i++;
        const col = m.cols[(r() * m.cols.length) | 0], X0 = o + x * IPX, Y0 = o + y * IPX, rp = rad * IPX;
        if (m.beads){ placed.push([x, y, rad]); paintBead(X, X0, Y0, rp, col, m.beads); beads.push(this.beadAt(x, y, rad, col, m.beads)); }
        else if (m.star) paintStar(X, X0, Y0, rp, col, r() * TAU);
        else if (m.sand) paintGranule(X, X0, Y0, rp, col);
        else { X.fillStyle = `rgba(${col},.95)`; X.beginPath(); X.arc(X0, Y0, Math.max(0.8, rp), 0, TAU); X.fill(); } }
      if (m.sand && !this.SB){ this.SB = new Float32Array(V); for (let k = 0; k < V; k++) this.SB[k] = this.M[k] ? 1 : 0; } }
    if (!this.mixCols.length) this.mixCols = null; this.beads = beads.length ? beads : null; this.dirtyI = true; }
  beadAt(x, y, rad, col, kind){ const i = Math.max(0, Math.min(N, Math.round((x + EXT) / HH))), j = Math.max(0, Math.min(N, Math.round((y + EXT) / HH))); let k = j * N1 + i;
    if (!this.M[k]){ let bd = 9; for (let q = 0; q < V; q++) if (this.M[q]){ const d = Math.hypot(this.P0[2 * q] - x, this.P0[2 * q + 1] - y); if (d < bd){ bd = d; k = q; } } }
    return { x, y, r: rad, col, kind, k, ox: x - this.P0[2 * k], oy: y - this.P0[2 * k + 1], out: false, popped: false }; }
  beadPx(b){ return [IS / 2 + b.x * IPX, IS / 2 + b.y * IPX, b.r * IPX]; }
  // 珠子被挤走：原地留一个小窝
  eraseBead(b){ const X = this.icv.getContext('2d'), [x, y, rp] = this.beadPx(b);
    X.save(); X.globalCompositeOperation = 'destination-out'; X.beginPath(); X.arc(x + rp * 0.06, y + rp * 0.1, rp * 1.16, 0, TAU); X.fill(); X.restore();
    const g = X.createRadialGradient(x - rp * 0.2, y - rp * 0.25, rp * 0.2, x, y, rp * 0.95); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.7, 'rgba(60,40,40,.06)'); g.addColorStop(1, 'rgba(60,40,40,.18)');
    X.fillStyle = g; X.beginPath(); X.arc(x, y, rp * 0.95, 0, TAU); X.fill(); this.dirtyI = true; }
  // 泡沫粒被按扁：变成扁扁的一片，带一道折痕
  squashBead(b){ const X = this.icv.getContext('2d'), [x, y, rp] = this.beadPx(b); X.save(); X.translate(x, y); X.rotate(Math.random() * TAU); X.scale(1.32, 0.78);
    X.fillStyle = `rgb(${tint(b.col, 0.22)})`; X.beginPath(); X.arc(0, 0, rp, 0, TAU); X.fill();
    X.strokeStyle = `rgba(${tint(b.col, -0.3)},.6)`; X.lineWidth = Math.max(0.7, rp * 0.14); X.beginPath(); X.moveTo(-rp * 0.6, 0); X.lineTo(rp * 0.1, -rp * 0.22); X.lineTo(rp * 0.62, rp * 0.15); X.stroke(); X.restore(); this.dirtyI = true; }
  // 珍珠岩被碾碎：颗粒变淡，换成一层白粉
  crushSand(k, left){ const X = this.icv.getContext('2d'), x = IS / 2 + this.P0[2 * k] * IPX, y = IS / 2 + this.P0[2 * k + 1] * IPX, rr = HH * IPX * 0.75;
    X.save(); X.globalCompositeOperation = 'destination-out'; X.globalAlpha = left < 0.3 ? 0.75 : 0.45; X.beginPath(); X.arc(x, y, rr, 0, TAU); X.fill(); X.restore();
    X.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 26; i++){ const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * rr; X.fillRect(x + Math.cos(a) * q, y + Math.sin(a) * q, 0.8 + Math.random() * 1.3, 0.8 + Math.random() * 1.3); }
    this.dirtyI = true; }
  kneadPaint(f, k, mv, dvx, dvy){ if (!this.cctx) return;
    const [mx, my, sj] = this.matAt(f.fx, f.fy, k), ux = CS / 2 + mx * CPX, uy = CS / 2 + my * CPX, rr = f.rf * sj * CPX, ang = Math.atan2(dvy, dvx);
    const sr = x => Math.floor(x) + (Math.random() < x % 1 ? 1 : 0), nd = sr(mv * 70), nc = sr(mv * 190);
    this.doughBits(ux, uy, rr, nd, mx, my, f.rf * 3); this.crumbs(ux, uy, rr, nc, mx, my, f.rf * 3, ang, 1 + Math.min(0.7, mv * 25)); this.kneaded += nd; this.dirtyC = true; }
  // 翻上来的面团：不规则的小团，颜色有一点点深浅（褶子），偶尔沾一点壳的颜色
  doughBits(ux, uy, rr, n, mx, my, sw){ const X = this.cctx, B = bodyData(this.def), dc = this.dcol.split(',').map(Number);
    for (let i = 0; i < n; i++){ const t = Math.random() * TAU, q = Math.sqrt(Math.random()) * rr, v = 1 + (Math.random() - 0.5) * 0.06; let r = dc[0] * v, g = dc[1] * v, b = dc[2] * v;
      if (Math.random() < 0.25){ const px = Math.round(TS / 2 + (mx + (Math.random() - 0.5) * sw) * PX), py = Math.round(TS / 2 + (my + (Math.random() - 0.5) * sw) * PX);
        if (px >= 0 && py >= 0 && px < TS && py < TS){ const o = (py * TS + px) * 4; if (B[o + 3] > 160){ r += (B[o] - r) * 0.14; g += (B[o + 1] - g) * 0.14; b += (B[o + 2] - b) * 0.14; } } }
      fleck(X, ux + Math.cos(t) * q, uy + Math.sin(t) * q, 1.6 + Math.random() * Math.random() * 5, Math.random() * TAU, 1 + Math.random() * 0.5, this.mixCols && Math.random() < 0.22 ? `rgb(${this.mixCols[(Math.random() * this.mixCols.length) | 0]})` : `rgb(${r | 0},${g | 0},${b | 0})`, 6 + ((Math.random() * 3) | 0)); } }
  // 壳的渣：颜色从旁边更大一圈里取，揉着揉着不同颜色就混到一起了
  crumbs(ux, uy, rr, n, mx, my, sw, ang, el){ const X = this.cctx, B = bodyData(this.def);
    for (let i = 0; i < n; i++){ const px = Math.round(TS / 2 + (mx + (Math.random() - 0.5) * sw) * PX), py = Math.round(TS / 2 + (my + (Math.random() - 0.5) * sw) * PX);
      if (px < 0 || py < 0 || px >= TS || py >= TS) continue; const o = (py * TS + px) * 4; if (B[o + 3] < 160) continue;
      if (B[o] + B[o + 1] + B[o + 2] < 180 && Math.random() < 0.6) continue; const t = Math.random() * TAU, q = Math.sqrt(Math.random()) * rr;
      fleck(X, ux + Math.cos(t) * q, uy + Math.sin(t) * q, 0.8 + Math.random() * Math.random() * 2.6, ang + (Math.random() - 0.5) * 1.2, el, `rgb(${B[o]},${B[o + 1]},${B[o + 2]})`); } }
  // 一片碎皮被按进/揉进面团：压扁、碎成几块渣，再被一薄层面团盖住一点
  stampFlake(s, mx, my){ const X = this.cctx, k = CPX / PX, ux = CS / 2 + mx * CPX, uy = CS / 2 + my * CPX, rr = s.r * CPX, B = bodyData(this.def);
    X.save(); X.translate(ux, uy); X.rotate(Math.random() * TAU); const sc = k * (0.45 + Math.random() * 0.2); X.scale(sc, sc * (0.65 + Math.random() * 0.3)); X.globalAlpha = 0.9;
    X.drawImage(s.clean, -s.cx, -s.cy); X.restore();
    this.doughBits(ux, uy, rr * 1.2, 4 + ((Math.random() * 5) | 0), s.mx, s.my, s.r * 2);
    this.crumbs(ux, uy, rr * 1.6, 6 + ((Math.random() * 8) | 0), s.mx, s.my, s.r * 2, Math.random() * TAU, 1.3); this.dirtyC = true; }
  embedAt(s, wx, wy, ev){ if (!this.cctx) return; const [mx, my] = this.matAt(wx, wy); this.stampFlake(s, mx, my); this.embeds++; ev.embed++; }

  // 白蜡壳：在 (x, y) 附近透出原款的颜色（软边的一团）
  unveilAt(x, y, r, a){ const X = this.uctx; if (!X) return; const x0 = Math.max(-EXT, x - r), y0 = Math.max(-EXT, y - r), x1 = Math.min(EXT, x + r), y1 = Math.min(EXT, y + r); if (x1 - x0 < 0.01 || y1 - y0 < 0.01) return;
    const S = 128, T = scratch('veil', S, S), t = T.getContext('2d'); t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, S, S);
    const g = t.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.55, `rgba(0,0,0,${a * 0.85})`); g.addColorStop(1, 'rgba(0,0,0,0)'); t.fillStyle = g; t.fillRect(0, 0, S, S);
    const k = S / (2 * r); t.globalCompositeOperation = 'source-in'; t.drawImage(bodyCanvas(this.def.under), TS / 2 + x0 * PX, TS / 2 + y0 * PX, (x1 - x0) * PX, (y1 - y0) * PX, (x0 - (x - r)) * k, (y0 - (y - r)) * k, (x1 - x0) * k, (y1 - y0) * k); t.globalCompositeOperation = 'source-over';
    const m = US / (2 * EXT); X.drawImage(T, US / 2 + (x - r) * m, US / 2 + (y - r) * m, 2 * r * m, 2 * r * m); this.dirtyU = true; }

  // 在遮罩上画裂缝：中间亮、两边暗的软线。渲染时按拉伸程度决定露出多宽
  crack(c, ev){ c.done = true; this.cracks++; const X = this.mctx, o = DS / 2, lv = c.lv, sc = [1.3, 1, 0.75][lv], vk = [1, 0.95, 0.87][lv];
    X.globalCompositeOperation = 'lighten'; X.lineJoin = 'round'; X.lineCap = 'round';
    for (const [w, v0] of [[13, 45], [8.5, 105], [5, 175], [2.2, 255]]){ const v = Math.round(v0 * vk); X.beginPath(); c.poly.forEach((p, i) => i ? X.lineTo(o + p[0] * DPX, o + p[1] * DPX) : X.moveTo(o + p[0] * DPX, o + p[1] * DPX));
      X.closePath(); X.lineWidth = w * sc; X.strokeStyle = `rgb(${v},0,0)`; X.stroke(); }
    X.globalCompositeOperation = 'source-over';
    this.dirtyD = true; if (lv === 2) this.crazed += c.a / this.l2;
    const ci = c.k % N1, cj = (c.k / N1) | 0, add = [0.28, 0.3, 0.42][lv];
    for (let dj = -c.rk; dj <= c.rk; dj++) for (let di = -c.rk; di <= c.rk; di++){ const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i > N || j > N) continue;
      const w = 1 - Math.hypot(di, dj) / (c.rk + 1); if (w > 0){ const k = j * N1 + i; this.CD[k] = Math.min(1, this.CD[k] + add * w); } }
    if (lv < 2) ev.flash.push(c);
    if (this.uctx) this.unveilAt(c.cx, c.cy, [0.27, 0.19, 0.13][lv], [0.5, 0.65, 0.85][lv]);
    const B = bodyData(this.def), bx = Math.max(0, Math.min(TS - 1, Math.round(TS / 2 + c.cx * PX))), by = Math.max(0, Math.min(TS - 1, Math.round(TS / 2 + c.cy * PX))), q = (by * TS + bx) * 4;
    ev.cp.push({ x: this.P[2 * c.k] + c.cx - this.P0[2 * c.k], y: this.P[2 * c.k + 1] + c.cy - this.P0[2 * c.k + 1], lv, col: B[q + 3] > 100 ? `${B[q]},${B[q + 1]},${B[q + 2]}` : this.dcol }); }
  // 碾碎：一块地方被碾到一定程度，壳上再多出几道更细的裂纹
  microCrack(k){ if (!this.mctx || !this.M[k]) return; const X = this.mctx, o = DS / 2, x0 = this.P0[2 * k], y0 = this.P0[2 * k + 1];
    X.globalCompositeOperation = 'lighter'; X.lineCap = 'round'; X.lineJoin = 'round';
    for (let n = 0; n < 3; n++){ let a = Math.random() * TAU, x = x0 + (Math.random() - 0.5) * HH, y = y0 + (Math.random() - 0.5) * HH; const pts = [[x, y]];
      for (let i = 0; i < 3; i++){ a += (Math.random() - 0.5) * 1.4; x += Math.cos(a) * HH * 0.5; y += Math.sin(a) * HH * 0.5; pts.push([x, y]); }
      for (const [w, v] of [[5, 30], [2.6, 50], [1.2, 74]]){ X.beginPath(); pts.forEach((p, i) => i ? X.lineTo(o + p[0] * DPX, o + p[1] * DPX) : X.moveTo(o + p[0] * DPX, o + p[1] * DPX)); X.lineWidth = w; X.strokeStyle = `rgb(${v},0,0)`; X.stroke(); } }
    X.globalCompositeOperation = 'source-over'; this.dirtyD = true; }

  // 一块壳翘起来：原位置露出白面团，壳变成一片碎皮粘在表面
  peel(c, ev){ if (this.PE[c.k] > 0.5) return; const X = this.mctx, o = DS / 2; this.peels++; ev.peel++;
    X.globalCompositeOperation = 'lighter'; X.beginPath(); c.poly.forEach((p, i) => i ? X.lineTo(o + p[0] * DPX, o + p[1] * DPX) : X.moveTo(o + p[0] * DPX, o + p[1] * DPX)); X.closePath();
    X.fillStyle = 'rgb(0,255,0)'; X.fill(); X.lineWidth = 6; X.strokeStyle = 'rgb(90,0,0)'; X.stroke(); X.globalCompositeOperation = 'source-over'; this.dirtyD = true;
    const ci = c.k % N1, cj = (c.k / N1) | 0;
    for (let dj = -c.rk; dj <= c.rk; dj++) for (let di = -c.rk; di <= c.rk; di++){ const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i > N || j > N) continue;
      if (Math.hypot(di, dj) <= c.rk * 0.8) this.PE[j * N1 + i] = 1; }
    const s = makeSprite(this.def, c.poly, c.cx, c.cy), r = Math.random();
    if (this.uctx){ let rr = 0; for (const p of c.poly) rr = Math.max(rr, Math.hypot(p[0] - c.cx, p[1] - c.cy)); this.unveilAt(c.cx, c.cy, Math.max(0.12, rr * 1.7), 1); }
    this.flakes.push({ s, k: c.k, ox: c.cx - this.P0[2 * c.k], oy: c.cy - this.P0[2 * c.k + 1], rot: (r - 0.5) * 0.5, t: 0,
      fall: Math.random() < this.m.drop ? 0.15 + Math.random() * 1.1 : -1 });
    if (this.flakes.length > 110) this.drop(0, ev); }

  hAt(x, y){ const gx = (x + EXT) / HH, gy = (y + EXT) / HH; if (!(gx >= 0 && gy >= 0 && gx < N && gy < N)) return 0; const i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, k = j * N1 + i, Z = this.Z, M = this.M, F = this.FZ;
    const hp = this.hp, h = hp ? q => hp[q] : q => (M[q] ? Z[q] : 0) + (F ? F[q] : 0); return (h(k) * (1 - fx) + h(k + 1) * fx) * (1 - fy) + (h(k + N1) * (1 - fx) + h(k + N1 + 1) * fx) * fy; }
  h0At(x, y){ if (!this.H0){ const a = new Float32Array(V), b = new Float32Array(V); for (let k = 0; k < V; k++) a[k] = this.M[k] ? this.Z0[k] : 0;
      for (let it = 0; it < 4; it++){ for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++){ const k = j * N1 + i; b[k] = a[k] * 0.4 + (a[i > 0 ? k - 1 : k] + a[i < N ? k + 1 : k] + a[j > 0 ? k - N1 : k] + a[j < N ? k + N1 : k]) * 0.15; } a.set(b); } this.H0 = a; }
    const gx = (x + EXT) / HH, gy = (y + EXT) / HH; if (!(gx >= 0 && gy >= 0 && gx < N && gy < N)) return 0; const i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, k = j * N1 + i, H0 = this.H0;
    return (H0[k] * (1 - fx) + H0[k + 1] * fx) * (1 - fy) + (H0[k + N1] * (1 - fx) + H0[k + N1 + 1] * fx) * fy; }
  flakePos(fl){ return [this.P[2 * fl.k] + fl.ox, this.P[2 * fl.k + 1] + fl.oy]; }
  updateFlakes(dt, F, ev){ const fl = this.flakes;
    for (let i = fl.length - 1; i >= 0; i--){ const f0 = fl[i]; f0.t += dt; const [x, y] = this.flakePos(f0); let done = false;
      for (const f of F){ if (!f.contact) continue; const d = Math.hypot(x - f.fx, y - f.fy); if (d > f.rf * (f.hit ? 1.35 : 1.15)) continue; const mv = Math.hypot(f.dvx, f.dvy), g = f.g;
        if (f.hit && !g.grab){ this.shatter(i, ev); done = true; break; }
        if (g.knead && Math.random() < dt * (mv > 0.002 ? 16 : 4)){ this.embed(i, ev); done = true; break; }
        if (g.grab && mv > 0.004 && Math.random() < dt * 5){ this.drop(i, ev); done = true; break; }
        if (!g.grab && !g.knead && (mv > 0.004 ? Math.random() < dt * 6 : (f.p > 0.75 && Math.random() < dt * 3))){ this.embed(i, ev); done = true; break; } }
      if (!done && f0.fall > 0 && f0.t > f0.fall) this.drop(i, ev); }
    for (const f of F) f.hit = false; }
  // 点一下翘起来的碎皮：“咔嚓”一下碎成渣，嵌进面团里
  shatter(i, ev){ const f0 = this.flakes[i], [x, y] = this.flakePos(f0); ev.shat.push({ x, y, r: f0.s.r, col: f0.s.col }); this.embed(i, ev); }
  // 碎皮被揉进面团：按它原来的样子印到“碎屑层”上，再撒两粒更小的
  embed(i, ev){ const f0 = this.flakes[i]; this.stampFlake(f0.s, this.P0[2 * f0.k] + f0.ox, this.P0[2 * f0.k + 1] + f0.oy);
    this.flakes.splice(i, 1); this.embeds++; ev.embed++; }
  drop(i, ev){ const f0 = this.flakes[i], [x, y] = this.flakePos(f0); ev.drops.push({ x, y, s: f0.s, rot: f0.rot }); this.flakes.splice(i, 1); }
  kneadAll(ev){ for (let i = this.flakes.length - 1; i >= 0; i--) this.embed(i, ev); }
}

// ---------- 渲染 ----------
const VS = 'attribute vec2 aP;attribute vec2 aT;attribute vec3 aN;attribute float aA;attribute float aS;attribute float aF;attribute vec2 aI;uniform vec2 uR;uniform vec2 uO;' +
  'varying vec2 vT;varying vec3 vN;varying float vA;varying float vS;varying float vF;varying vec2 vI;' +
  'void main(){vec2 c=(aP+uO)/uR*2.0-1.0;gl_Position=vec4(c.x,-c.y,0.0,1.0);vT=aT;vN=aN;vA=aA;vS=aS;vF=aF;vI=aI;}';
const FS = '#ifdef GL_FRAGMENT_PRECISION_HIGH\n#define HP highp\n#else\n#define HP mediump\n#endif\n' +
  'precision mediump float;uniform sampler2D uB;uniform sampler2D uD;uniform sampler2D uC;uniform sampler2D uX;uniform sampler2D uI;uniform sampler2D uN;uniform vec4 uMx;uniform vec4 uW;uniform float uM;uniform float uBias;uniform float uSh;' +
  'HP float hs(HP vec2 p){HP vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}' +
  'uniform sampler2D uU;uniform float uVe;uniform float uVg;uniform float uG;uniform float uS;uniform vec3 uDo;uniform vec4 uK;uniform vec3 uFc;uniform vec4 uFk;uniform vec4 uDk;uniform vec4 uFg;uniform float uGf;varying vec2 vT;varying vec3 vN;varying float vA;varying float vS;varying float vF;varying vec2 vI;' +
  'void main(){float fa=smoothstep(0.002,0.022,vF);if(uM>0.5){float a=max(texture2D(uB,vT,uBias).a,fa*0.9);gl_FragColor=mix(vec4(0.0,0.0,0.0,a*uSh),vec4(uDk.yzw*a*uSh*0.9,0.0),uDk.x);return;}' +
  'float stp=1.0-clamp(normalize(vN).z,0.0,1.0);stp=stp*stp;vec4 b=texture2D(uB,vT,stp*6.0);float ba=texture2D(uB,vT).a;vec4 m=texture2D(uD,vT);vec4 cr=texture2D(uC,vT);float al=max(ba,fa);if(al<0.002)discard;vec3 bc=b.rgb/max(b.a,0.002);' +
  // 裂缝：越被拉开露出越宽的面团；壳的断面是一圈浅色的厚度，缝里的面团靠近壳的地方有一点阴影（面团在壳下面一层）
  'float w=0.14+0.8*vS;float t0=1.0-w;float gap=smoothstep(t0,t0+0.1,m.r);' +
  'float lo=max(t0-0.12,0.03);float lip=smoothstep(lo,max(t0,lo+0.02),m.r)*(1.0-gap);float rim=smoothstep(max(t0-0.34,0.02),lo,m.r)*(1.0-lip)*(1.0-gap);' +
  'float bare=max(gap,m.g);float sink=m.g*smoothstep(0.04,0.33,m.r)*(1.0-gap)*0.25;' +
  // 缝越窄越黑（光照不进去），拉开了中间才看得清面团；壳的断口往缝里倒一个小斜面
  'float op=smoothstep(0.22,0.6,w);float deep=gap*(1.0-smoothstep(0.0,0.3,m.r-t0))*op;vec2 gm=vec2(texture2D(uD,vT+vec2(0.0016,0.0)).r,texture2D(uD,vT+vec2(0.0,0.0016)).r)-m.r;' +
  // 蜡壳裂开的地方会发白（应力发白）：刚裂的细缝是一道亮白线；被拉开了才看得到缝里的阴影
  'vec3 dough=uDo;vec3 shell=bc*(1.0-0.1*rim*(1.0-m.g));shell=mix(shell,mix(vec3(1.0),dough,0.45),lip*0.3*(1.0-m.g));' +
  // 盲盒白蜡壳：裂过的地方透出原款的颜色，缝里看到的也是原款
  'float va=0.0;if(uVe>0.5){vec4 u=texture2D(uU,vT);va=u.a;vec3 uc=u.rgb/max(u.a,0.002);shell=mix(shell,uc*(1.0-0.1*rim*(1.0-m.g)),va);dough=mix(dough,uc,smoothstep(0.03,0.35,va));}' +
  // 芯里拌的料（珍珠、闪粉、珍珠岩……）：只在露出面团的地方看得见
  // 芯里拌的料（珍珠、闪粉、珍珠岩……）：只在露出面团的地方看得见
  'vec3 base=mix(shell,dough,bare);vec4 ic=texture2D(uI,vT)*uMx.w;base=base*(1.0-ic.a*bare)+ic.rgb*bare;base=base*(1.0-cr.a)+cr.rgb;float soft=max(bare,cr.a);' +
  'base*=1.0+(m.b-0.5)*0.75*uK.w*soft;' +
  // 表面细纹：蜡壳是细细的橘皮纹，面团按芯的颗粒感起绒；馅是光滑的
  'vec4 n1=texture2D(uN,vT*5.0);vec4 n2=texture2D(uN,vT*16.0+vec2(0.37,0.71));vec4 n3=texture2D(uN,vT*44.0+vec2(0.61,0.13));vec2 rel=((n1.rg-0.5)*0.7+(n2.rg-0.5)+(n3.rg-0.5)*0.55*(1.0-soft))*(1.0-0.85*stp);' +
  'base*=1.0+(n1.b-0.5)*0.12*(1.0-soft);' +
  'float bs=uW.y*(1.0-soft)+(0.18+uK.w*1.8)*soft;vec3 n=normalize(normalize(vN)+vec3(rel*bs*(1.0-fa*0.92)*0.5+gm*7.0*(1.0-gap)*(1.0-m.g)*(1.0-fa),0.0));' +
  'vec3 L=normalize(vec3(-0.42,-0.62,0.66));float nl=dot(n,L);vec3 h=normalize(L+vec3(0.0,0.387,0.922));float nh=max(dot(n,h),0.0);vec3 Vv=vec3(0.0,0.387,0.922);float nv=dot(n,Vv);float gz=1.0-clamp(nv,0.0,1.0);' +
  // 棚拍的光：左上一块大柔光箱（反光是一大片柔的亮面，不是一个小白点），右下一点补光，边缘有一圈菲涅尔反光
  'vec3 rv=2.0*nv*n-Vv;float rs=dot(rv,normalize(vec3(-0.46,-0.58,0.67)));' +
  'float sb=mix(0.5,1.25,n3.b)*mix(0.82,1.12,n2.b);float box=smoothstep(0.78,0.97,rs)*mix(1.0,sb,1.0-soft);float hot=smoothstep(0.95,0.995,rs)*mix(1.0,sb*sb,1.0-soft);float fr=pow(gz,2.6);float kick=smoothstep(0.6,0.95,dot(rv,normalize(vec3(0.75,0.4,0.52))));' +
  // 蜡壳：暗面不是变灰而是更饱和（光在蜡里走了一段），亮面一层缎面的柔光
  'float ws=smoothstep(0.0,1.0,clamp((nl+0.32)/1.3,0.0,1.0));float tl=smoothstep(0.55,0.92,dot(base,vec3(0.3,0.59,0.11)));vec3 tnt=mix(vec3(1.0),base/(max(max(base.r,base.g),base.b)+0.03),0.55+0.3*tl);' +
  // 浅色的（白麻薯、奶黄包、果冻）暗面不发灰：光在里面透过来，暗面是带一点本色的暖光
  'vec3 litS=base*mix((tnt*(0.4+0.24*tl)+0.05)*vec3(1.0,0.93,0.88),vec3(1.0),ws)*(0.42+0.14*tl+(0.58-0.14*tl)*vA);litS+=base*vec3(1.0,0.96,0.9)*0.1*max(n.y,0.0)*(1.0-vA);' +
  'litS+=base*0.16*pow(gz,4.0)*(1.0-ws*0.6);litS+=(box*(0.07+0.2*uW.x)+hot*0.32*uW.x*uW.x+fr*(0.05+0.1*uW.x)+kick*0.04)*(0.7+0.3*vA)*(1.0-0.5*lip)*(1.0-0.25*tl*(1.0-uW.x));' +
  // 面团：奶白透光、暗部偏暖；湿的芯（流心）有大片湿亮反光
  'float dw=smoothstep(0.0,1.0,clamp((nl+0.45)/1.45,0.0,1.0));vec3 sss=mix(mix(vec3(0.86,0.79,0.77),vec3(0.95,0.87,0.83),uK.z),vec3(1.0),dw);' +
  'vec3 litD=base*(0.8+0.25*dw)*sss*(1.0-(1.0-vA)*0.7)+uK.y*fr*1.2+(box*0.45+hot*0.7)*uK.x*0.75+box*0.02;' +
  'vec3 col=mix(litS,litD,soft)*(1.0-0.22*sink*(1.0-cr.a))*mix(vec3(1.0),vec3(0.36,0.3,0.31),deep*0.75*(1.0-cr.a));' +
  // 闪粉：一粒粒的闪点，面一动（法线变了）就换一批亮，自己也会慢慢闪
  'if(uMx.x>0.0){HP vec2 gc=floor(vT*260.0);float gh=hs(gc);float tw=fract(gh*7.31+n.x*2.1+n.y*2.9+uMx.z*(0.25+0.5*gh));' +
  'col+=smoothstep(0.88,1.0,tw)*step(0.4,gh)*uMx.x*smoothstep(0.05,0.4,ic.a)*bare*mix(vec3(1.0),ic.rgb/max(ic.a,0.01),0.35)*1.7;}' +
  // 馅：奶油是缎面的柔光，果酱/流心是湿亮的，反光跟着表面的起伏走
  'vec3 fc=uFc;float th=smoothstep(0.015,0.17,vF);fc=mix(fc*1.03,fc*fc*1.12,th*(0.2+0.5*uFk.w));fc*=mix(1.0,0.9,smoothstep(0.78,0.98,dot(fc,vec3(0.333))));if(uFk.z>0.5){vec4 bt=texture2D(uX,vT*4.0);fc=mix(fc,bt.rgb,bt.a);}' +
  'float fw=clamp((nl+0.5)/1.5,0.0,1.0);vec3 litF=fc*(0.72+0.34*fw)*mix(vec3(1.0),vec3(0.93,0.86,0.84),(1.0-fw)*0.6)+fc*uFk.w*0.14*(1.0-fw);' +
  'litF*=1.0-0.16*(1.0-smoothstep(0.01,0.05,vF))*(1.0-0.6*uFk.w);litF+=(hot*0.9+box*0.32+fr*0.12)*uFk.x+pow(nh,uFk.y)*uFk.x*0.3+pow(nh,uFk.y*4.0)*uFk.x*uFk.x*0.35+box*0.03;' +
  'if(uMx.y>0.0){HP vec2 fc2=floor(vT*300.0+7.0);float fh=hs(fc2);float ft=fract(fh*5.7+n.x*1.7+n.y*2.3+uMx.z*(0.3+0.6*fh));litF+=smoothstep(0.86,1.0,ft)*step(0.45,fh)*uMx.y*vec3(1.0,0.95,1.0)*1.5;}' +
  'col=mix(col,litF,fa*mix(1.0,0.45+0.55*smoothstep(0.0,0.07,vF),uFk.w));' +
  // 冻过：一层哑光的白霜（一块块像冰花，裂开露出来的面团没有霜），细细的冰晶跟着闪；手指按化的地方是一片湿亮
  'if(vI.x+vI.y>0.004){float ic=vI.x;float fn=n2.g*0.55+n3.r*0.45;float cov=clamp((ic*1.35-(1.0-fn)*0.42)*2.4,0.0,1.0)*(1.0-0.7*bare)*(1.0-0.6*fa);' +
  'float wsf=smoothstep(0.0,1.0,clamp((dot(normalize(vN),L)+0.32)/1.3,0.0,1.0));vec3 fcol=mix(vec3(0.8,0.87,0.95),vec3(0.99,0.995,1.0),wsf)*(0.74+0.26*vA)+vec3(0.08,0.1,0.12)*fr;fcol=max(fcol,col*vec3(0.97,0.99,1.02));' +
  'HP vec2 gp0=floor(vT*720.0);float grn=0.7*smoothstep(0.35,0.95,hs(gp0+11.7))+0.3*smoothstep(0.3,0.75,n2.b);' +
  'col=mix(col*mix(vec3(1.0),vec3(0.95,0.98,1.03),min(1.0,ic*1.6)),mix(col,fcol,0.22+0.46*grn),cov);' +
  'HP vec2 gp=vT*560.0;HP vec2 gq=floor(gp);vec2 gf=fract(gp)-0.5-(vec2(hs(gq+1.7),hs(gq+9.1))-0.5)*0.5;float gh=hs(gq+5.3);float tw=fract(gh*8.3+uMx.z*(0.35+0.7*gh)+n.x*1.7);' +
  'col+=smoothstep(0.86,1.0,tw)*step(0.5,gh)*(1.0-smoothstep(0.1,0.24,length(gf)))*cov*vec3(0.92,0.97,1.0)*1.6;' +
  'float wt=vI.y*(1.0-cov);col=col*(1.0-0.1*wt)+(hot*0.55+box*0.22+fr*0.08)*wt;}' +
  'if(uDk.x>0.0){vec2 dq=vT-uFg.xy;float ag=uFg.z*exp(-dot(dq,dq)/0.004)+uFg.w*exp(-dot(dq,dq)/0.02);' +
  'float yel=clamp((bc.r-bc.b)*4.0,0.0,1.0)*(1.0-bare);vec3 gc=mix(uDk.yzw,vec3(0.78,1.0,0.55),yel);'+
  // 夜光的星星月亮（奶黄色的块）发黄绿色的光，胶体发蓝光
  'vec3 em=gc*(0.34+0.42*vA+0.75*bare+1.5*ag+0.35*yel)*(1.0-0.55*deep)+uDk.yzw*hot*0.25;' +
  'vec3 ef=mix(litF*0.07,uFc*(0.75+0.6*th)+uDk.yzw*ag*0.8,uGf);' +
  'vec3 cd=mix(col*0.05+em,ef,fa);col=mix(col,cd,uDk.x);}' +
  // 隐藏款：还没揭晓时缝里往外冒金光
  'if(uVg>0.0){float gw=clamp(gap*1.2+va*(1.0-va)*3.4,0.0,1.0)*uVg;col=mix(col,vec3(1.0,0.8,0.26),min(gw*0.9,0.62))+vec3(1.0,0.84,0.4)*(gap*0.5+gw*0.12)*uVg;}' +
  'gl_FragColor=vec4(col*al,al);}';

// 馅里的碎粒（脆脆、果肉）：一张能平铺的小图
const bitsCache = new Map();
function bitsTex(fl){ if (bitsCache.has(fl.label)) return bitsCache.get(fl.label); const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), r = rng(hash(fl.label));
  if (fl.pearls){ for (let i = 0; i < 13; i++){ const px = r() * S, py = r() * S, rr = 13 + r() * 5, col = fl.bits[(r() * fl.bits.length) | 0];
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) paintBead(x, px + ox, py + oy, rr, col, 'boba'); }
    bitsCache.set(fl.label, c); return c; }
  const n = fl.crunch ? 70 : 34;
  for (let i = 0; i < n; i++){ const px = r() * S, py = r() * S, col = fl.bits[(r() * fl.bits.length) | 0], sz = fl.crunch ? 4 + r() * 6 : 3 + r() * 7, rot = r() * TAU;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]){ x.save(); x.translate(px + ox, py + oy); x.rotate(rot); x.fillStyle = `rgba(${col},${fl.crunch ? 1 : 0.75})`; x.beginPath();
      if (fl.crunch) x.roundRect(-sz, -sz * 0.45, sz * 2, sz * 0.9, sz * 0.3); else x.ellipse(0, 0, sz, sz * 0.6, 0, 0, TAU); x.fill(); x.restore(); } }
  bitsCache.set(fl.label, c); return c; }

class GLView {
  constructor(canvas, keep){ this.cv = canvas; const gl = this.gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, preserveDrawingBuffer: !!keep });
    this.ok = false; if (!gl) return;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return; gl.useProgram(pr); this.pr = pr; this.ok = true;
    const U = n => gl.getUniformLocation(pr, n), A = n => gl.getAttribLocation(pr, n);
    this.u = { R: U('uR'), O: U('uO'), M: U('uM'), Bias: U('uBias'), Sh: U('uSh'), G: U('uG'), S: U('uS'), Do: U('uDo'), K: U('uK'), Fc: U('uFc'), Fk: U('uFk'), Mx: U('uMx'), W: U('uW'), Dk: U('uDk'), Fg: U('uFg'), Gf: U('uGf'), Ve: U('uVe'), Vg: U('uVg') };
    this.a = { P: A('aP'), T: A('aT'), N: A('aN'), A: A('aA'), S: A('aS'), F: A('aF'), I: A('aI') };
    gl.uniform1i(U('uB'), 0); gl.uniform1i(U('uD'), 1); gl.uniform1i(U('uC'), 2); gl.uniform1i(U('uX'), 3); gl.uniform1i(U('uI'), 4); gl.uniform1i(U('uN'), 5); gl.uniform1i(U('uU'), 6);
    const uv = new Float32Array(V * 2); for (let j = 0; j < N1; j++) for (let i = 0; i < N1; i++){ const k = j * N1 + i; uv[2 * k] = i / N; uv[2 * k + 1] = j / N; }
    const idx = new Uint16Array(N * N * 6); let q = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ const a = j * N1 + i, b = a + 1, c = a + N1, d = c + 1; idx.set([a, b, c, b, d, c], q); q += 6; }
    this.pos = new Float32Array(V * 2); this.nrm = new Float32Array(V * 3); this.ao = new Float32Array(V); this.op = new Float32Array(V); this.fz = new Float32Array(V); this.hz = new Float32Array(V); this.hs = new Float32Array(V);
    const buf = (type, data, usage) => { const b = gl.createBuffer(); gl.bindBuffer(type, b); gl.bufferData(type, data, usage); return b; };
    this.bP = buf(gl.ARRAY_BUFFER, this.pos, gl.DYNAMIC_DRAW); this.bT = buf(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW); this.bN = buf(gl.ARRAY_BUFFER, this.nrm, gl.DYNAMIC_DRAW);
    this.bA = buf(gl.ARRAY_BUFFER, this.ao, gl.DYNAMIC_DRAW); this.bS = buf(gl.ARRAY_BUFFER, this.op, gl.DYNAMIC_DRAW); this.bF = buf(gl.ARRAY_BUFFER, this.fz, gl.DYNAMIC_DRAW); this.bI = buf(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW); this.nI = idx.length;
    this.ic0 = new Float32Array(V * 2); this.bIc = buf(gl.ARRAY_BUFFER, this.ic0, gl.DYNAMIC_DRAW);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const blank = document.createElement('canvas'); blank.width = blank.height = 4; this.blank = blank;
    this.texB = new Map(); gl.activeTexture(gl.TEXTURE1); this.tD = this.tex(false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blank);
    gl.activeTexture(gl.TEXTURE2); this.tC = this.tex(false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blank);
    gl.activeTexture(gl.TEXTURE3); this.tX = this.tex(false); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blank); this.xFor = null;
    gl.activeTexture(gl.TEXTURE4); this.tI = this.tex(false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blank);
    gl.activeTexture(gl.TEXTURE5); this.tN = this.tex(true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, noiseTex()); gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE6); this.tU = this.tex(false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, blank);
    this.w = canvas.width; this.h = canvas.height; this.upD = 0; this.upC = 0; this.upI = 0; this.upU = 0; }
  tex(mip){ const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; }
  // 显卡里的皮也只留最近 3 张（一张带多级缩小图约 5.6MB）
  body(def){ let t = this.texB.get(def.id); if (t){ this.texB.delete(def.id); this.texB.set(def.id, t); return t; } const gl = this.gl; gl.activeTexture(gl.TEXTURE0); t = this.tex(true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bodyCanvas(def)); gl.generateMipmap(gl.TEXTURE_2D); this.texB.set(def.id, t);
    while (this.texB.size > 3){ const k = this.texB.keys().next().value; gl.deleteTexture(this.texB.get(k)); this.texB.delete(k); }
    return t; }
  render(d, cx, cy, R, F, reuse){ if (!this.ok) return; if (reuse && this.rgD === d) return this.paint(d, R, F, true); const gl = this.gl, P = d.P, Z = d.Z, M = d.M, FZ = d.FZ, pos = this.pos, nr = this.nrm, ao = this.ao, op = this.op, fz = this.fz, zm = d.zmax, hs = 1.6;
    // 先把高度（面团 + 上面的馅）抹匀一点再算法线：软的东西不会有锋利的棱
    const hz = this.hz, hb = this.hs, hp = this.hp || (this.hp = new Float32Array(V)), ht = this.ht || (this.ht = new Float32Array(V));
    // 只算面团附近：每一行记下从哪一列算到哪一列；三角形也只画这一片（外面全是透明的）
    if (this.rgD !== d){ this.rgD = d; const { r0, r1, jA, jB } = d.rows; this.r0 = r0; this.r1 = r1;
      this.jA = jA; this.jB = jB; hz.fill(0); hb.fill(0); hp.fill(0); ht.fill(0); this.fz.fill(0); this.nrm.fill(0); this.ao.fill(0); this.op.fill(0);
      const ix = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++){ if (i < r0[j] || i + 1 > r1[j] || i < r0[j + 1] || i + 1 > r1[j + 1]) continue; const a = j * N1 + i, b = a + 1, c = a + N1, e = c + 1; ix.push(a, b, c, b, e, c); }
      if (!this.bI2) this.bI2 = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bI2); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW); this.nI2 = ix.length; }
    const r0 = this.r0, r1 = this.r1, jA = this.jA, jB = this.jB;
    for (let j = jA; j <= jB; j++) for (let k = j * N1 + r0[j], ke = j * N1 + r1[j]; k <= ke; k++) hz[k] = (M[k] ? Z[k] : 0) + FZ[k];
    const EW = EDGEW();
    for (let j = jA; j <= jB; j++) for (let i = r0[j]; i <= r1[j]; i++){ const k = j * N1 + i, kl = i > 0 ? k - 1 : k, kr = i < N ? k + 1 : k, ku = j > 0 ? k - N1 : k, kd = j < N ? k + N1 : k;
      hb[k] = hz[k] * 0.5 + (hz[kl] + hz[kr] + hz[ku] + hz[kd]) * 0.125; const ew = EW[k]; fz[k] = ew > 0 ? (FZ[k] * 0.4 + (FZ[kl] + FZ[kr] + FZ[ku] + FZ[kd]) * 0.15) * ew : 0; }
    hp.set(hb);
    for (let it = 0; it < 3; it++){
      for (let j = jA; j <= jB; j++){ const i0 = r0[j], i1 = r1[j], r = j * N1;
        if (j > 0 && j < N && i0 > 0 && i1 < N){ for (let k = r + i0, ke = r + i1; k <= ke; k++) ht[k] = hp[k] * 0.4 + (hp[k - 1] + hp[k + 1] + hp[k - N1] + hp[k + N1]) * 0.15; continue; }
        for (let i = i0; i <= i1; i++){ const k = r + i; ht[k] = hp[k] * 0.4 + (hp[i > 0 ? k - 1 : k] + hp[i < N ? k + 1 : k] + hp[j > 0 ? k - N1 : k] + hp[j < N ? k + N1 : k]) * 0.15; } }
      hp.set(ht); }
    const FC = this.fc || (this.fc = []); FC.length = 0; for (let q = 0; q < F.length; q++){ const f = F[q]; if (f.contact) FC.push(f); } const nfc = FC.length, z55 = 0.55 * zm;
    d.hp = hp;
    for (let j = jA; j <= jB; j++) for (let i = r0[j]; i <= r1[j]; i++){ const k = j * N1 + i, kl = i > 0 ? k - 1 : k, kr = i < N ? k + 1 : k, ku = j > 0 ? k - N1 : k, kd = j < N ? k + N1 : k;
      pos[2 * k] = cx + P[2 * k] * R; pos[2 * k + 1] = cy + (P[2 * k + 1] * FSH - TILT * (hp[k] - HC)) * R;
      // 面团外面平平的桌面：法线朝上、明暗 0.5，不用再算（结果和细算的一样）
      if (!M[k] && hb[k] === 0 && hb[kl] === 0 && hb[kr] === 0 && hb[ku] === 0 && hb[kd] === 0){ nr[3 * k] = 0; nr[3 * k + 1] = 0; nr[3 * k + 2] = 1; let a = 0.5;
        for (let q = 0; q < nfc; q++){ const f = FC[q], dx = P[2 * k] - f.fx, dy = P[2 * k + 1] - f.fy, qq = (dx * dx + dy * dy) / (f.rf * f.rf); if (qq < 4) a *= 1 - 0.16 * f.p * Math.exp(-qq * 1.5); }
        ao[k] = a; op[k] = 0; continue; }
      const ax = P[2 * kr] - P[2 * kl], ay = P[2 * kr + 1] - P[2 * kl + 1], az = (hb[kr] - hb[kl]) * hs, bx = P[2 * kd] - P[2 * ku], by = P[2 * kd + 1] - P[2 * ku + 1], bz = (hb[kd] - hb[ku]) * hs;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; if (nz < 0){ nx = -nx; ny = -ny; nz = -nz; } const L = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
      nr[3 * k] = nx / L; nr[3 * k + 1] = ny / L; nr[3 * k + 2] = nz / L;
      // 凹下去的地方柔柔地暗一点（像软枕头的褶），不是一条黑线
      const cv = (hb[kl] + hb[kr] + hb[ku] + hb[kd]) * 0.25 - hb[k];
      const zr = M[k] ? Z[k] / z55 : 0, cr = cv > 0 ? cv * 18 : 0;
      let a = (M[k] ? 0.5 + 0.5 * (zr >= 1 ? 1 : Math.pow(zr, 0.6)) : 0.5) * (1 - (cr < 0.12 ? cr : 0.12));
      for (let q = 0; q < nfc; q++){ const f = FC[q], dx = P[2 * k] - f.fx, dy = P[2 * k + 1] - f.fy, qq = (dx * dx + dy * dy) / (f.rf * f.rf); if (qq < 4) a *= 1 - 0.16 * f.p * Math.exp(-qq * 1.5); }
      ao[k] = a; op[k] = M[k] ? d.OP[k] : 0; }
    this.paint(d, R, F, false); }
  paint(d, R, F, reuse){ const gl = this.gl, pos = this.pos, nr = this.nrm, ao = this.ao, op = this.op, fz = this.fz;
    gl.viewport(0, 0, this.cv.width, this.cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (this.under){ this.under(gl); gl.useProgram(this.pr); }
    const at = (b, loc, n, data) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); if (data && !reuse) gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(loc); };
    at(this.bP, this.a.P, 2, pos); at(this.bT, this.a.T, 2); at(this.bN, this.a.N, 3, nr); at(this.bA, this.a.A, 1, ao); at(this.bS, this.a.S, 1, op); at(this.bF, this.a.F, 1, fz);
    { const icd = d.ICE || (this.icOn ? this.ic0 : null); this.icOn = !!d.ICE; if (this.a.I >= 0){ gl.bindBuffer(gl.ARRAY_BUFFER, this.bIc); if (icd) gl.bufferSubData(gl.ARRAY_BUFFER, 0, icd); gl.vertexAttribPointer(this.a.I, 2, gl.FLOAT, false, 0, 0); gl.enableVertexAttribArray(this.a.I); } }
    const tb = this.body(d.def); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tb);
    const now = performance.now(), fresh = this.lastD !== d; this.lastD = d;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tD);
    if (fresh || (d.dirtyD && now - this.upD > 40)){ gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d.mcv || this.blank); d.dirtyD = false; this.upD = now; }
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.tC);
    if (fresh || (d.dirtyC && now - this.upC > 40)){ gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d.ccv || this.blank); d.dirtyC = false; this.upC = now; }
    const fl = d.fill; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tX);
    if (fl && fl.bits && this.xFor !== fl){ gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitsTex(fl)); this.xFor = fl; }
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.tI);
    if (fresh || (d.dirtyI && now - this.upI > 50)){ gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d.icv || this.blank); d.dirtyI = false; this.upI = now; }
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, this.tU);
    if (d.ucv && (fresh || (d.dirtyU && now - this.upU > 60))){ gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d.ucv); d.dirtyU = false; this.upU = now; }
    gl.uniform1f(this.u.Ve, d.ucv ? 1 : 0); gl.uniform1f(this.u.Vg, d.ucv && d.def.veilGold ? 0.72 + 0.18 * Math.sin(now / 140) : 0);
    gl.uniform4f(this.u.Mx, d.icv ? d.glit : 0, fl && fl.glitter ? 1 : 0, (now / 1000) % 600, d.icv ? 1 : 0);
    const m = d.m, dc = rgb(d.def.dough), K = d.core, fc = rgb(fl ? fl.col : '255,255,255'); gl.uniform2f(this.u.R, this.w, this.h); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bI2);
    gl.uniform4f(this.u.K, K.gloss, K.sheen, K.sss, K.grain); gl.uniform3f(this.u.Fc, fc[0], fc[1], fc[2]); gl.uniform4f(this.u.Fk, fl ? fl.gloss : 0, fl ? fl.shin : 10, fl && fl.bits ? 1 : 0, fl ? fl.sss : 0);
    { const gw = d.def.glow ? rgb(d.def.glow) : [0, 0, 0], dk = this.dark && d.def.glow ? 1 : 0; gl.uniform4f(this.u.Dk, dk, gw[0], gw[1], gw[2]);
      let fp = null; for (const f of F) if (f.contact && f.fx != null){ fp = f; break; } const ag = this.agit || (this.agit = { u: 0.5, v: 0.5, a: 0 });
      if (fp){ ag.u = (fp.fx + EXT) / (2 * EXT); ag.v = (fp.fy + EXT) / (2 * EXT); ag.a = Math.min(1, ag.a + 0.25); } else ag.a *= 0.93;
      gl.uniform4f(this.u.Fg, ag.u, ag.v, fp ? 0.6 + 0.4 * fp.p : 0, ag.a); gl.uniform1f(this.u.Gf, fl && fl.glow ? 1 : 0); }
    gl.uniform1f(this.u.M, 1);
    gl.uniform2f(this.u.O, R * 0.07, R * 0.17); gl.uniform1f(this.u.Bias, 5.5); gl.uniform1f(this.u.Sh, 0.3); gl.drawElements(gl.TRIANGLES, this.nI2, gl.UNSIGNED_SHORT, 0);
    gl.uniform2f(this.u.O, R * 0.01, R * 0.03); gl.uniform1f(this.u.Bias, 2.0); gl.uniform1f(this.u.Sh, 0.55); gl.drawElements(gl.TRIANGLES, this.nI2, gl.UNSIGNED_SHORT, 0);
    gl.uniform1f(this.u.M, 0); gl.uniform2f(this.u.O, 0, 0); gl.uniform1f(this.u.G, m.gloss); gl.uniform1f(this.u.S, m.shin);
    gl.uniform4f(this.u.W, d.def.sheen ?? 0.14 + 0.36 * m.gloss, d.def.bump ?? 0.3, 0, 0); gl.uniform3f(this.u.Do, dc[0], dc[1], dc[2]);
    gl.drawElements(gl.TRIANGLES, this.nI2, gl.UNSIGNED_SHORT, 0); }
}

// 货架用的成品图：离屏渲染一次后缓存
let thumbView = null; const thumbCache = new Map();
function thumb(def){ if (thumbCache.has(def.id)) return thumbCache.get(def.id); const S = 400;   /* 货架卡片上最大也就画到 400 像素左右，92 张缓存一共约 60MB */
  if (!thumbView){ const c = document.createElement('canvas'); c.width = c.height = S; thumbView = new GLView(c, true); }
  const out = document.createElement('canvas'); out.width = out.height = S;
  if (thumbView.ok){ thumbView.w = thumbView.h = S; thumbView.render(new Dough(def, false), S / 2, S * 0.49, S * 0.35, []); out.getContext('2d').drawImage(thumbView.cv, 0, 0); }
  else out.getContext('2d').drawImage(bodyCanvas(def), 0, 0, S, S);
  thumbCache.set(def.id, out); return out; }
function drawThumb(canvas, def){ const dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth || 60, h = canvas.clientHeight || 60;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); const c = canvas.getContext('2d'); c.imageSmoothingQuality = 'high';
  const s = Math.min(w, h) * dpr * 1.08; c.drawImage(thumb(def), (canvas.width - s) / 2, (canvas.height - s) / 2, s, s); }

// ---------- 声音 ----------
const Snd = { on: true, c: null, px: 0, pm: 1, asmr: 1,   // asmr：给喜欢 ASMR 的人加的那一层（近距离细碎的触发音、左右耳跟着手指走）；设成 0 就只剩原来的声音
  init(){ if (this.c){ if (this.c.state === 'suspended') this.c.resume().catch(() => {}); return; }
    try { const AC = window.AudioContext || window.webkitAudioContext; this.build(new AC()); if (this.c.state === 'suspended') this.c.resume().catch(() => {}); } catch (e){ this.c = null; } },
  // 把整条声音线路接到一个音频环境上（试听页拿离线的环境来渲染，所以单独拿出来）
  build(c){ this.c = c; const sr = c.sampleRate;
    try {
      const b = c.createBuffer(1, sr * 2, sr), d = b.getChannelData(0); let last = 0;
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = b;
      const bb = c.createBuffer(1, sr * 2, sr), e = bb.getChannelData(0); for (let i = 0; i < e.length; i++){ last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; e[i] = last * 3.5; }
      // 手机喇叭小：整体推大一点，再用压缩器压住，脆响更“顶”
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 8; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.14; comp.connect(c.destination);
      this.m = c.createGain(); this.m.gain.value = 1.45; this.m.connect(comp);
      const src = c.createBufferSource(); src.buffer = bb; src.loop = true; this.lf = c.createBiquadFilter(); this.lf.type = 'lowpass'; this.lf.frequency.value = 300; this.lf.Q.value = 6;
      this.lg = c.createGain(); this.lg.gain.value = 0; src.connect(this.lf); this.lf.connect(this.lg); if (c.createStereoPanner){ this.spn = c.createStereoPanner(); this.lg.connect(this.spn); this.spn.connect(this.m); } else this.lg.connect(this.m); src.start();
    } catch (e){ this.c = null; } },
  ok(){ return this.on && this.c && (this.c.state === 'running' || this.off); },   // off：试听页/检查时拿离线画布渲染
  // 声音跟着手指左右走（戴耳机能听出是哪边在碎）
  out(node, pan){ const c = this.c; if (c.createStereoPanner && (pan !== undefined || this.px)){ const pn = c.createStereoPanner(); pn.pan.value = Math.max(-1, Math.min(1, pan !== undefined ? pan : this.px + (Math.random() - 0.5) * 0.25)); node.connect(pn); pn.connect(this.m); } else node.connect(this.m); },
  // ADSR 包络：a 起音、dc 衰减到 s（峰值的几成）、保持到 d-r、再用 r 收尾；e.p 是左右位置。没给 e 就是原来的“起音+衰减”
  adsr(p, t, g, d, e){ const a = Math.max(0.0003, e.a ?? 0.001), r = Math.min(d * 0.85, e.r ?? d * 0.5), t1 = Math.min(t + a + Math.max(0.001, e.dc ?? 0.02), t + d - 0.001), t2 = Math.max(t1, t + d - r), sl = Math.max(0.0001, (e.s ?? 0) * g);
    p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(Math.max(0.0002, g), t + a); p.exponentialRampToValueAtTime(sl, t1); if (t2 > t1) p.setValueAtTime(sl, t2); p.exponentialRampToValueAtTime(0.0001, t + d); },
  grain(t, f, q, g, d, type = 'bandpass', e){ const c = this.c, s = c.createBufferSource(); s.buffer = this.nb;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = Math.min(15000, f); fl.Q.value = q;
    const gn = c.createGain(); if (e) this.adsr(gn.gain, t, g, d, e); else { gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), t + 0.001); gn.gain.exponentialRampToValueAtTime(0.0001, t + d); }
    s.connect(fl); fl.connect(gn); this.out(gn, e && e.p); s.start(t, Math.random() * 1.5, d + 0.02); },
  // 一段滤波器从高往低滑的噪声：湿乎乎的“咕叽”、水往外涌
  sweep(t, f0, f1, q, g, d, type = 'bandpass', e){ const c = this.c, s = c.createBufferSource(); s.buffer = this.nb; const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + d);
    const gn = c.createGain(); if (e) this.adsr(gn.gain, t, g, d, e); else { gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), t + Math.min(0.012, d * 0.2)); gn.gain.exponentialRampToValueAtTime(0.0001, t + d); }
    s.connect(fl); fl.connect(gn); this.out(gn, e && e.p); s.start(t, Math.random() * 1.5, d + 0.02); },
  tone(t, f0, f1, g, d, type = 'sine', e){ const c = this.c, o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
    const gn = c.createGain(); if (e) this.adsr(gn.gain, t, g, d, e); else { gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(g, t + 0.003); gn.gain.exponentialRampToValueAtTime(0.0001, t + d); }
    o.connect(gn); this.out(gn, e && e.p); o.start(t); o.stop(t + d + 0.03); },
  squish(rate, tone){ if (!this.c || !isFinite(rate)) return; const t = this.c.currentTime, g = this.on ? Math.min(0.36, rate * 0.3) : 0;
    this.lg.gain.setTargetAtTime(g, t, 0.04); this.lf.frequency.setTargetAtTime(150 + Math.min(1, rate) * 620 * tone, t, 0.05); if (this.spn && this.asmr) this.spn.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, this.px * 1.2)), t, 0.06); },
  crack(def, lv, n, fresh = 0.5){ if (!this.ok()) return; const t = this.c.currentTime;
    const C = [{ f: 0.55, g: 0.95, d0: 0.01, d1: 0.04, per: 7, sp: 0.05 }, { f: 0.85, g: 0.62, d0: 0.006, d1: 0.024, per: 4, sp: 0.045 }, { f: 1.3, g: 0.4, d0: 0.003, d1: 0.013, per: 2, sp: 0.04 }][lv];
    const hard = def.wax ?? 0.5, ice = this.ice || 0, k = Math.min(44, Math.round(n * C.per * (1 + 0.5 * ice))), sp = C.sp * Math.sqrt(Math.min(5, n));
    // 软的材质（棉花/麻薯/软面团）裂开更闷更轻，硬壳更亮：ASMR 版里按这款的“软垫感”把原来的脆响压暗一点
    const cu = this.asmr ? this.prof(def).cush : 0, dull = 1 - 0.38 * cu, cs = (0.7 + hard * 0.4) * (0.72 + 0.55 * fresh) * (1 + 0.5 * ice) * (1 - 0.22 * cu), pp = def.pitch * this.pm * (0.94 + 0.12 * fresh) * (1 + 0.22 * ice) * dull;
    // 冻过的壳：断得更脆更亮，夹着几声冰碴的“叮”
    if (ice > 0.15 && lv < 2) this.grain(t, 7200, 0.7, 0.4 * ice, 0.004, 'highpass');
    // 断开的那一瞬间：极短的一下“咔”（什么频率都有），硬壳的板子再“叮”地振一下
    if (lv < 2){ this.grain(t, (2200 + 1200 * hard) * dull, 0.5, (0.75 - lv * 0.25) * cs, 0.0025, 'highpass'); this.tone(t, 260 - lv * 60, 90, 0.14 - lv * 0.05, 0.05);
      if (hard > 0.6) this.grain(t + 0.001, pp * (0.85 + Math.random() * 0.3), 16, 0.22 * (hard - 0.4) * (1 - lv * 0.4), 0.035); }
    // 后面跟着一串细碎的裂响：越往后越稀、越轻（真的裂纹是一下子跑开、再零星补几声）
    for (let i = 0; i < k; i++){ const e = Math.pow(Math.random(), 1.8), tt = t + e * sp; this.grain(tt, pp * C.f * (0.55 + Math.random() * 1.1), 0.8 + Math.random() * 2.4, C.g * cs * (0.35 + 0.65 * Math.random()) * (1 - 0.55 * e), C.d0 + Math.random() * (C.d1 - C.d0));
      if ((def.glassy || def.mat === 'frost') && Math.random() < 0.1) this.tone(tt, def.pitch * (1 + Math.random()), def.pitch * (0.8 + Math.random()), 0.04, 0.05 + Math.random() * 0.06, 'triangle');
      if (ice > 0.15 && Math.random() < 0.12 * ice) this.tone(tt, 2400 + Math.random() * 3200, 1800 + Math.random() * 1600, 0.035 * ice, 0.05, 'triangle'); }
    if (this.asmr) this.crackA(def, lv, n, fresh); },
  snap(def, k){ if (!this.ok()) return; const t = this.c.currentTime; k = Math.min(1, k);
    this.grain(t, def.pitch * 1.8, 0.7, 0.9 * k + 0.2, 0.014, 'highpass'); this.crack(def, 0, 1 + 2 * k); this.tone(t, 150 + 60 * (def.wax ?? 0.5), 52, 0.3 + 0.25 * k, 0.13); if (this.asmr) this.crackA(def, 0, 2 + 2 * k, 0.9); },
  crinkle(def, n, left = 1){ if (!this.ok()) return; const t = this.c.currentTime, fine = 1 - left, p = def.pitch * this.pm * (1 + fine * 0.7);
    for (let i = 0; i < n; i++) this.grain(t + Math.random() * 0.03, p * (1.1 + Math.random() * 1.2), 1.5 + Math.random() * 2, (0.07 + Math.random() * 0.12) * (0.45 + 0.55 * left), (0.003 + Math.random() * 0.008) * (1 - fine * 0.5)); },
  // 戳碎一片：大片“咔”一声带点闷响，小片清脆的“嚓”，最后一下是一把沙沙的粉
  crush(def, r){ if (!this.ok()) return; const t = this.c.currentTime, p = def.pitch * this.pm, big = Math.min(1, r / 0.12);
    if (r <= 0.03){ for (let i = 0; i < 14; i++) this.grain(t + Math.random() * 0.06, p * (1.3 + Math.random()), 2, 0.1 + Math.random() * 0.1, 0.004 + Math.random() * 0.006); if (this.asmr) this.crackA(def, 2, 3, 0.5); return; }
    this.grain(t, p * (1.9 - big * 0.7), 0.8, 0.55 + big * 0.3, 0.012, 'highpass'); const n = 5 + big * 9;
    for (let i = 0; i < n; i++) this.grain(t + Math.random() * (0.02 + big * 0.05), p * (0.5 + Math.random()) * (1.25 - big * 0.45), 1 + Math.random() * 2, 0.28 + Math.random() * 0.35, 0.006 + Math.random() * 0.02);
    if (big > 0.35) this.tone(t, 230 - big * 90, 70, 0.2 * big, 0.07); if (this.asmr) this.crackA(def, big > 0.5 ? 1 : 2, 1 + big * 3, 0.6); },
  tick(def, fine){ if (!this.ok()) return; const t = this.c.currentTime; this.grain(t, def.pitch * this.pm * (1.5 + fine), 2.5, 0.12, 0.004); },
  // 连击/酥度到了一个坎：叮叮往上走
  chime(i){ if (!this.ok()) return; const t = this.c.currentTime, N = [1047, 1319, 1568, 2093, 2637]; for (let k = 0; k <= Math.min(4, i); k++) this.tone(t + k * 0.07, N[k], N[k], 0.09, 0.22, 'triangle'); },
  fanfare(){ if (!this.ok()) return; const t = this.c.currentTime; [523, 659, 784, 1047, 1319].forEach((f, k) => { this.tone(t + k * 0.08, f, f, 0.1, 0.3, 'triangle'); this.tone(t + k * 0.08, f * 2, f * 2, 0.03, 0.2); }); },
  peel(def, n){ if (!this.ok()) return; const t = this.c.currentTime;
    for (let i = 0; i < Math.min(5, n); i++){ const tt = t + Math.random() * 0.04; this.grain(tt, def.pitch * (1.2 + Math.random() * 0.8), 1.1, 0.3, 0.008, 'highpass'); this.grain(tt + 0.004, def.pitch * 0.55, 2.2, 0.14, 0.025); } },
  embed(def, n){ if (!this.ok()) return; const t = this.c.currentTime;
    for (let i = 0; i < Math.min(4, n); i++){ const tt = t + Math.random() * 0.05; this.grain(tt, 650 + Math.random() * 500, 0.9, 0.3, 0.045, 'lowpass'); this.grain(tt, def.pitch * 1.4, 2.5, 0.08, 0.006); } },
  land(def){ if (!this.ok()) return; const t = this.c.currentTime; this.grain(t, def.pitch * (0.9 + Math.random() * 0.6), 3, 0.07, 0.004); },
  tap(def){ if (!this.ok()) return; const t = this.c.currentTime; this.tone(t, 130, 80, 0.16, 0.09); this.grain(t, 500, 0.8, 0.12, 0.05, 'lowpass'); if (this.asmr && def) this.tapA(def); },
  click(){ if (!this.ok()) return; const t = this.c.currentTime; this.tone(t, 900, 700, 0.05, 0.04, 'triangle'); },
  coin(){ if (!this.ok()) return; const t = this.c.currentTime; this.tone(t, 1318, 1318, 0.1, 0.09, 'triangle'); this.tone(t + 0.08, 1760, 1760, 0.12, 0.25, 'triangle'); },
  add(){ if (!this.ok()) return; const t = this.c.currentTime; this.tone(t, 660, 990, 0.08, 0.07, 'sine'); },
  // 爆浆：闷闷的“噗”+ 湿乎乎往外涌的声音 + 几个小气泡“啵啵”
  burst(fl, def){ if (!this.ok()) return; const t = this.c.currentTime, thick = fl && fl.yld > 0.4, wet = fl ? fl.gloss : 0.5; if (this.asmr) this.burstA(fl, def, t);
    this.grain(t, 2600, 0.6, 0.7, 0.004, 'highpass'); // 壳最后被撑破的一下“咔”
    this.tone(t, 140, 40, 0.6, 0.32); this.grain(t, 700, 0.7, 0.55, 0.07, 'lowpass'); // 闷闷的“噗”
    // 馅往外涌：一道从高往低滑的水声，稠的更闷更慢
    this.sweep(t + 0.015, thick ? 1000 : 1500, thick ? 260 : 380, 3.2, 0.42, thick ? 0.4 : 0.32); this.sweep(t + 0.05, thick ? 1800 : 2600, thick ? 600 : 900, 5, 0.16 + 0.1 * wet, 0.22);
    // 黏黏的小气泡“啵啵”
    for (let i = 0; i < 8; i++){ const tt = t + 0.1 + Math.random() * 0.5, f = 280 + Math.random() * 480; this.tone(tt, f, f * 1.7, 0.08 + 0.05 * wet, 0.03); if (wet > 0.6 && Math.random() < 0.5) this.grain(tt, f * 3, 6, 0.05, 0.012); } },
  squelch(v, fl){ if (!this.ok()) return; const t = this.c.currentTime, g = Math.min(0.45, v * 1.6), f = fl && fl.yld > 0.4 ? 560 : 820, j = 0.8 + Math.random() * 0.5;
    this.sweep(t, f * j * 1.5, f * j * 0.6, 3.5, g, 0.07 + Math.random() * 0.06); if (Math.random() < 0.45) this.tone(t + 0.02, 220 + Math.random() * 200, 380 + Math.random() * 300, g * 0.3, 0.035); },
  seep(){ if (!this.ok()) return; const t = this.c.currentTime, f = 500 + Math.random() * 300; this.tone(t, f, f * 1.5, 0.05, 0.04); },
  // 袋子的声音：透明袋脆脆的“咔啦咔啦”，磨砂袋闷一点的“沙沙”，镭射袋金属一样“哗啦”，泡泡袋会“啪”
  bag(kind, n){ if (!this.ok() || kind === 'none') return; const t = this.c.currentTime; n = Math.min(14, n);
    for (let i = 0; i < n; i++){ const tt = t + Math.random() * 0.05;
      if (kind === 'frost') this.grain(tt, 900 + Math.random() * 1500, 1 + Math.random(), 0.07 + Math.random() * 0.08, 0.01 + Math.random() * 0.016, 'bandpass');
      else if (kind === 'holo' || kind === 'gold') this.grain(tt, 3800 + Math.random() * 5200, 9 + Math.random() * 14, 0.1 + Math.random() * 0.14, 0.006 + Math.random() * 0.01, 'bandpass');
      else this.grain(tt, 2400 + Math.random() * 4200, 0.7 + Math.random() * 2, (kind === 'bubble' ? 0.06 : 0.09) + Math.random() * 0.12, 0.002 + Math.random() * 0.006, 'highpass'); } },
  pop(){ if (!this.ok()) return; const t = this.c.currentTime; this.grain(t, 1600, 0.7, 0.5, 0.012, 'highpass'); this.tone(t, 900 + Math.random() * 300, 240, 0.22, 0.03); this.grain(t + 0.004, 420, 1, 0.25, 0.035, 'lowpass'); },
  // 珠子：挤出来“啵”、掉桌上“嗒”、在桌上弹“叮嗒”；泡沫粒按扁“咔”
  bead(kind, what){ if (!this.ok()) return; const t = this.c.currentTime, j = 0.88 + Math.random() * 0.24;
    if (what === 'out'){ if (kind === 'foam'){ this.grain(t, 2400 * j, 2, 0.35, 0.02); this.tone(t, 700 * j, 300, 0.12, 0.04); }
      else { this.tone(t, 640 * j, 210, 0.3, 0.075); this.grain(t, 1900 * j, 3, 0.2, 0.025); this.grain(t + 0.002, 380, 1, 0.22, 0.05, 'lowpass'); } }
    else if (what === 'land'){ if (kind === 'foam') this.grain(t, 3000 * j, 2, 0.08, 0.01); else { this.grain(t, 4200 * j, 6, 0.16, 0.012); this.tone(t, 2600 * j, 2500 * j, 0.05, 0.05, 'triangle'); } }
    else if (what === 'tap'){ this.grain(t, 4800 * j, 8, 0.22, 0.01); this.tone(t, 3100 * j, 2900 * j, 0.07, 0.06, 'triangle'); this.tone(t + 0.05, 3300 * j, 3200 * j, 0.03, 0.05, 'triangle'); }
    else { this.grain(t, 2600 * j, 1.6, 0.55, 0.018); this.grain(t + 0.003, 900 * j, 1, 0.25, 0.03); this.tone(t, 1100 * j, 500, 0.1, 0.03); } },
  // 珍珠岩：一把细细的“沙沙”，越碎越轻
  sand(n, fresh){ if (!this.ok()) return; const t = this.c.currentTime;
    for (let i = 0; i < n; i++) this.grain(t + Math.random() * 0.035, (4200 + Math.random() * 5200) * (0.85 + fresh * 0.3), 1.2, (0.05 + Math.random() * 0.07) * (0.45 + 0.55 * fresh), 0.004 + Math.random() * 0.011); },
  // 闪粉露出来：叮铃一下
  shimmer(){ if (!this.ok()) return; const t = this.c.currentTime; [5274, 6272, 7040].forEach((f, i) => this.tone(t + i * 0.045, f * (0.97 + Math.random() * 0.06), f, 0.022, 0.28)); },
  snapStr(){ if (!this.ok()) return; const t = this.c.currentTime; this.tone(t, 520, 230, 0.12, 0.06, 'triangle'); this.grain(t, 700, 2, 0.1, 0.03); },
  // 倒放的声音只用 grain / tone / sweep 三样拼（小游戏里只换了这三样）：
  // 按下倒带键“咔哒”；倒带时每一小段放一下“呜”，越转越快越尖；裂纹合上是一串由轻到响、一下收住的“咔咔咔”
  rwStart(){ if (!this.ok()) return; const t = this.c.currentTime; this.tone(t, 700, 380, 0.09, 0.035, 'triangle'); this.grain(t, 2400, 1, 0.22, 0.012, 'highpass'); this.tone(t + 0.05, 180, 120, 0.12, 0.06); },
  rwTick(sp){ if (!this.ok()) return; const t = this.c.currentTime, f = 140 + 520 * sp;
    this.tone(t, f, f * 1.05, 0.05 + 0.05 * sp, 0.1, 'triangle'); this.grain(t, 700 + 2600 * sp, 1.3, 0.05 + 0.07 * sp, 0.08); },
  rwStop(){},
  unCrack(def, n){ if (!this.ok()) return; const t = this.c.currentTime;
    for (let i = 0; i < n; i++){ const t0 = t + Math.random() * 0.04, f = def.pitch * (0.6 + Math.random() * 1.1), m = 3 + ((Math.random() * 3) | 0);
      for (let j = 0; j < m; j++) this.grain(t0 + j * 0.011, f * (0.9 + j * 0.08), 1.5, (0.04 + 0.2 * Math.pow((j + 1) / m, 2)) * (0.7 + Math.random() * 0.4), 0.006 + 0.004 * j); } },
  // 浆被“吸”回去：越来越响、越来越亮的几下“咻”，最后“啵”地收住
  unBurst(){ if (!this.ok()) return; const t = this.c.currentTime;
    for (let i = 0; i < 6; i++) this.sweep(t + i * 0.045, 240 + i * 320, 600 + i * 520, 3, 0.05 + 0.07 * i, 0.07, 'lowpass');
    this.tone(t + 0.27, 120, 420, 0.16, 0.08); this.grain(t + 0.29, 1800, 1, 0.3, 0.015, 'highpass'); },
  restore(){ if (!this.ok()) return; const t = this.c.currentTime; this.tone(t, 300, 900, 0.18, 0.1); this.grain(t, 1400, 1, 0.25, 0.03); [1047, 1568].forEach((f, i) => this.tone(t + 0.07 + i * 0.07, f, f, 0.09, 0.25, 'triangle')); },
  // 冻一下：冰箱门“嘭”一声，冷气“嘶”地冒出来，几声冰碴“叮”；霜一点点结上去是细细的“滋滋”
  freeze(){ if (!this.ok()) return; const t = this.c.currentTime; this.tone(t, 95, 48, 0.32, 0.22); this.grain(t, 300, 0.7, 0.3, 0.08, 'lowpass');
    this.sweep(t + 0.05, 7000, 2200, 0.8, 0.13, 0.7, 'highpass'); for (let i = 0; i < 4; i++) this.tone(t + 0.25 + i * 0.17 + Math.random() * 0.05, 3200 + Math.random() * 2600, 2600 + Math.random() * 1500, 0.035, 0.12, 'triangle'); },
  // ======== ASMR 层：近距离的细碎触发音；每款捏捏按自己的材质/手感出不同的声音；左右耳跟着手指走 ========
  // 声音档案：硬度、软垫感（起音慢、闷）、共鸣（玻璃叮/厚壳笃）、亮点（细碎的嘶啦）、湿度（咕啾/啵）、低音频率；算一次存在这款上
  prof(def){ if (def._sp) return def._sp; const c01 = v => Math.max(0, Math.min(1, v)), core = Object.assign({}, CORE[def.core] || CORE.clay, def.cr || {}), hard = def.wax ?? 0.5, soft = core.soft ?? 1;
    const M = { crust: [0.1, 0.85, 0.8, 0.15], frost: [0.15, 1, 1, 0.1], slime: [0.55, 0.25, 0.3, 0.85], dough: [0.6, 0.08, 0.2, 0.2], cloud: [0.9, 0, 0.15, 0.1], mochi: [0.75, 0, 0.1, 0.35] }[def.mat] || [0.5, 0.1, 0.2, 0.2];
    const cush = c01(M[0] + (soft - 1) * 0.35 - (hard - 0.5) * 0.3);
    return def._sp = { hard, cush, ring: c01(M[1] * (0.5 + hard) + (def.glassy ? 0.35 : 0)), spark: c01(M[2] * (0.55 + 0.45 * hard)), wet: c01(M[3] + (core.gloss || 0) * 0.6 + (core.string || 0) * 0.2 + (core.sss || 0) * 0.15 - 0.1), body: 85 + (1 - cush) * 120 + hard * 35 }; },
  // 裂开：材质的共鸣（糖霜/玻璃是细细的“叮—”，厚壳是短短的“笃”，软的没有）+ 软壳的“扑”+ 左右耳交替的细碎亮点 + 第一下大裂时呼出的一口气
  crackA(def, lv, n, fresh){ if (!this.c) return; const t = this.c.currentTime; if (lv > 0){ if (t - (this.caT || -9) < 0.05) return; this.caT = t; }   // 连着裂的时候，中、细的每 50 毫秒最多加一层，手机上省力
    const sp = this.prof(def), pk = (def.pitch || 3200) * this.pm, ice = this.ice || 0, big = lv === 0 ? 1 : lv === 1 ? 0.6 : 0.35, side = Math.random() < 0.5 ? -1 : 1;
    if (sp.ring > 0.12 && lv < 2) [[1, 1], [2.38, 0.5], [4.1, 0.28]].forEach(([k, a], i) => this.tone(t + 0.0008 * i, pk * k * (0.97 + Math.random() * 0.06), pk * k * 0.985, 0.05 * sp.ring * a * big * (0.6 + 0.4 * fresh), 0.09 + 0.2 * sp.ring, 'sine', { a: 0.0006, dc: 0.03, s: 0.14, r: 0.05 + 0.16 * sp.ring, p: side * (0.3 + 0.18 * i) }));
    if (sp.cush > 0.35 && lv < 2) this.tone(t, sp.body * 1.3, sp.body * 0.62, 0.1 * sp.cush * big, 0.16, 'sine', { a: 0.003 + 0.008 * sp.cush, dc: 0.04, s: 0.28, r: 0.09, p: this.px * 0.6 });
    const k = Math.min(10, Math.round((2 + n * 1.2) * sp.spark * (1 + ice)));
    for (let i = 0; i < k; i++) this.grain(t + Math.pow(Math.random(), 1.6) * (0.03 + 0.05 * big), 5200 + Math.random() * 5200, 3 + Math.random() * 6, (0.025 + Math.random() * 0.04) * (0.4 + sp.spark) * (0.7 + 0.3 * fresh), 0.008, 'bandpass', { a: 0.0002, dc: 0.002, s: 0, r: 0.004, p: (i % 2 ? 1 : -1) * (0.3 + Math.random() * 0.6) });
    if (lv === 0 && sp.cush > 0.2) this.sweep(t + 0.004, 2200, 520, 1, 0.06 * (0.4 + sp.cush), 0.3, 'lowpass', { a: 0.012, dc: 0.06, s: 0.25, r: 0.16, p: this.px * 0.5 }); },
  // 手指碰上去：硬壳是指甲轻敲的“嗒”，软的是指腹陷进去的“噗”
  tapA(def){ const sp = this.prof(def), t = this.c.currentTime, p = Math.max(-0.9, Math.min(0.9, this.px * 1.1));
    if (sp.hard > 0.55 && sp.cush < 0.35){ this.grain(t, 3600 + sp.hard * 1400 + Math.random() * 700, 5, 0.1, 0.03, 'bandpass', { a: 0.0003, dc: 0.005, s: 0.1, r: 0.014, p }); this.tone(t, (def.pitch || 3200) * 0.34, (def.pitch || 3200) * 0.3, 0.04, 0.05, 'sine', { a: 0.0005, dc: 0.012, s: 0.1, r: 0.02, p }); }
    else { this.tone(t, sp.body * 1.1, sp.body * 0.7, 0.13, 0.15, 'sine', { a: 0.004 + 0.008 * sp.cush, dc: 0.05, s: 0.3, r: 0.07, p }); this.grain(t, 800 + 500 * (1 - sp.cush), 1, 0.05, 0.12, 'lowpass', { a: 0.01, dc: 0.04, s: 0.2, r: 0.06, p }); } },
  // 揉、拉的时候一粒一粒的“咕啾”：湿的、黏的材质才有
  stick(def, spd){ if (!this.asmr || !this.ok()) return; const sp = this.prof(def); if (sp.wet < 0.3) return; const t = this.c.currentTime, f = 300 + Math.random() * 500 + (1 - sp.cush) * 100, p = Math.max(-0.9, Math.min(0.9, this.px * 1.2 + (Math.random() - 0.5) * 0.4));
    this.tone(t, f, f * (1.5 + Math.random() * 0.8), 0.045 * (0.5 + sp.wet) * (0.6 + 0.4 * Math.min(1, spd)), 0.05, 'sine', { a: 0.001, dc: 0.014, s: 0.05, r: 0.03, p });
    if (Math.random() < 0.5) this.grain(t, 2600 + Math.random() * 1800, 4, 0.025 * sp.wet, 0.012, 'bandpass', { a: 0.0003, dc: 0.003, s: 0, r: 0.006, p }); },
  // 爆浆之后的长尾巴：浆慢慢淌的“咕—”，再一滴一滴的“啵”落在左右耳（稠的低而慢，稀的高而脆）
  burstA(fl, def, t){ const sp = this.prof(def || {}), wet = fl ? fl.gloss : 0.5, thick = fl && fl.yld > 0.4, n = 5 + Math.round(8 * Math.min(1, wet * 0.8 + sp.wet * 0.4));
    this.sweep(t + 0.1, thick ? 420 : 700, thick ? 160 : 260, 2.2, 0.09 * (0.5 + wet), 0.8, 'lowpass', { a: 0.03, dc: 0.2, s: 0.35, r: 0.4 });
    for (let i = 0; i < n; i++){ const e = Math.pow(Math.random(), 0.8), tt = t + 0.18 + e * 1.0, f = (thick ? 170 : 260) + Math.random() * (thick ? 260 : 520);
      this.tone(tt, f, f * (1.6 + Math.random() * 0.6), (0.05 + 0.04 * wet) * (1 - 0.6 * e), 0.05 + Math.random() * 0.04, 'sine', { a: 0.0015, dc: 0.015, s: 0.08, r: 0.03, p: (Math.random() * 2 - 1) * 0.8 }); }
    for (let i = 0; i < Math.round(sp.spark * 6); i++) this.grain(t + Math.random() * 0.05, 5400 + Math.random() * 4800, 4, 0.03 + Math.random() * 0.03, 0.008, 'bandpass', { a: 0.0002, dc: 0.002, s: 0, r: 0.004, p: (i % 2 ? 1 : -1) * (0.3 + Math.random() * 0.6) }); },
  frost(n){ if (!this.ok()) return; const t = this.c.currentTime; for (let i = 0; i < n; i++) this.grain(t + Math.random() * 0.06, 4500 + Math.random() * 5000, 3 + Math.random() * 4, 0.05 + Math.random() * 0.06, 0.002 + Math.random() * 0.004); }
};
// 冷气：一团软软的白雾（画一次存起来，雾气都用它）；倒放时的录像带扫描线
let mistCv = null, scanCv = null;
function mistSprite(){ if (mistCv) return mistCv; const S = 64, c = mistCv = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(250,253,255,.95)'); g.addColorStop(0.45, 'rgba(238,246,255,.5)'); g.addColorStop(1, 'rgba(232,242,255,0)'); x.fillStyle = g; x.fillRect(0, 0, S, S); return c; }
function scanPat(x){ if (!scanCv){ scanCv = document.createElement('canvas'); scanCv.width = 4; scanCv.height = 3; const c = scanCv.getContext('2d'); c.fillStyle = 'rgba(0,10,30,.22)'; c.fillRect(0, 0, 4, 1); } return x.createPattern(scanCv, 'repeat'); }
let frostCv = null;
function frostPat(x){ if (!frostCv){ const S = 96, c = document.createElement('canvas'); c.width = c.height = S; const y = c.getContext('2d'), im = y.createImageData(S, S), r = rng(11);
    for (let i = 0; i < S * S; i++){ const v = r(); im.data[4 * i] = im.data[4 * i + 1] = im.data[4 * i + 2] = 255; im.data[4 * i + 3] = (v * v * 60) | 0; } y.putImageData(im, 0, 0); frostCv = c; }
  return x.createPattern(frostCv, 'repeat'); }
// 震动：安卓的短震动太弱，统一拉长一点；苹果手机浏览器没有震动接口，就用系统“开关”控件拨一下出一下触感（iOS 17.4 以上），
// 苹果只认手指正在点/划的那一刻，所以动画里要震的先记着，等下一次手指事件时补上
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
let hapT = 0, hapWant = 0;
function iosTap(){ try { const lab = document.createElement('label'), i = document.createElement('input'); lab.setAttribute('aria-hidden', 'true'); lab.style.display = 'none';
    i.type = 'checkbox'; i.setAttribute('switch', ''); lab.appendChild(i); document.head.appendChild(lab); lab.click(); document.head.removeChild(lab); } catch (e){} }
function flushHap(){ if (!IOS || !hapWant) return; const now = performance.now(); if (now - hapT < 45) return; hapT = now; const two = hapWant > 1; hapWant = 0; iosTap(); if (two) setTimeout(iosTap, 85); }
function buzz(ms){ try { const ua = navigator.userActivation; if (ua && !ua.hasBeenActive) return;
    if (navigator.vibrate){ navigator.vibrate(Array.isArray(ms) ? ms.map((v, i) => i % 2 ? v : Math.round(v * 1.6 + 8)) : Math.round(ms * 1.6 + 8)); return; }
    if (IOS){ hapWant = Math.max(hapWant, Array.isArray(ms) || ms >= 14 ? 2 : 1); flushHap(); } } catch (e){} }

// ---------- 捏捏台 ----------
class Stage {
  constructor(els, cb){ this.glc = els.gl; this.fx = els.fx; this.cb = cb; this.fxx = this.fx.getContext('2d'); this.view = new GLView(this.glc); this.ok = this.view.ok;
    window.CP.stage = this; this.fingers = new Map(); this.falling = []; this.table = []; this.absorb = []; this.flashes = []; this.texts = []; this.bagId = 'none'; this.perk = {}; this.bub = []; this.marks = []; this.snaps = []; this.lastWet = 0; this.lastBag = 0; this.parts = []; this.ripples = []; this.combo = 0; this.comboT = -9; this.cbig = 0; this.mile = 0; this.crushes = 0; this.t = 0; this.shake = 0; this.lastSay = -9; this.presses = 0; this.g = 'poke'; this.lastLand = 0; this.mists = [];
    this.lite = !!els.lite; this.hiN = 0; this.loN = 0; this.quiet = !!els.quiet; this.fxDpr = els.fxDpr || 0; this.fxNew = true; this.fxInk = true; this.dustRev = 0; this.dustInk = false; this.calmN = 0; this.lastTouch = -9;
    this.manual = !!els.manual; this.layoutFn = els.layout || null; this.dprMax = els.dpr || 2; if (this.manual){ this.resize(els.w, els.h); return; }
    const L = e => { const r = this.fx.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    this.fx.addEventListener('pointerdown', e => { if (this.fingers.size >= 2) return; Snd.init(); try { this.fx.setPointerCapture(e.pointerId); } catch (_){}
      const p = L(e); this.down(e.pointerId, p.x, p.y); hapWant = Math.max(hapWant, 1); flushHap(); });
    this.fx.addEventListener('pointermove', e => { flushHap(); const f = this.fingers.get(e.pointerId); if (!f) return; const p = L(e); f.x = p.x; f.y = p.y; });
    const up = e => { flushHap(); const f = this.fingers.get(e.pointerId); if (!f || f.gone) return; this.release(f); if (f.fresh) f.gone = true; else this.fingers.delete(e.pointerId); }; // 点得太快（同一帧里按下又松开）也要留一帧，让这一下能生效
    this.fx.addEventListener('pointerup', up); this.fx.addEventListener('pointercancel', up); this.fx.addEventListener('lostpointercapture', up);
    this.fx.addEventListener('contextmenu', e => e.preventDefault());
    new ResizeObserver(() => this.resize()).observe(this.fx); this.resize(); }
  setGesture(id){ if (GEST[id]) this.g = id; }
  release(f){ for (const q of f.sub || [f]) if (q.anc && q.anc.on) this.snapStr(q); }
  down(id, x, y){ if (this.rw){ this.rw.age = Math.max(this.rw.age, this.rw.T); return; } if (this.replay){ this.endReplay(); return; } const r = Math.random; this.fingers.set(id, { x, y, p: 0, g: GEST[this.g], contact: false, fx: null, fy: null, sub: null, fresh: true, lx: x, ly: y, wr: Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * TAU + r() * 0.5, l: 0.35 + r() * 0.65, b: (r() - 0.5) * 0.5 })) });
    if (this.bagId !== 'none' && this.inBag(x, y)){ Snd.bag(this.bagId, 9); }
    if (this.d){ this.presses++; if (!this.started) this.started = this.t; this.cb.onTouch && this.cb.onTouch(); if (this.presses === 1) this.ui(); } }
  ui(){ this.cb.onUi && this.cb.onUi(); }
  resize(W, H){ if (W){ this.mw = W; this.mh = H; } const r = this.mw ? { width: this.mw, height: this.mh } : this.fx.getBoundingClientRect(); const gd = Math.min(this.dprMax || 2, devicePixelRatio || 1); this.dpr = this.fxDpr ? Math.min(this.fxDpr, gd) : gd; this.w = r.width || 1; this.h = r.height || 1;
    this.glc.width = Math.round(this.w * gd); this.glc.height = Math.round(this.h * gd); this.fx.width = Math.round(this.w * this.dpr); this.fx.height = Math.round(this.h * this.dpr); this.fxNew = true;
    this.view.w = this.w; this.view.h = this.h; this.cx = this.w / 2; this.cy = this.h * 0.44; this.R = Math.max(70, Math.min(this.w * 0.33, this.h * 0.24, 230));
    if (this.layoutFn){ const o = this.layoutFn(this.w, this.h); this.cx = o.cx; this.cy = o.cy; this.R = o.R; } this.freshBag(); }
  load(def, dough){ this.def = def; this.d = dough || new Dough(def, true); this.rwUsed = !!dough; /* 倒放出来的那颗不能再倒放：每颗只能倒放一次 */ this.done = false; this.presses = 0; this.started = 0; this.replay = null; this.rec = null; this.rw = null; this.frz = null; this.hist = null; this.mists.length = 0; this.wasCold = false; this.veilT = null; Snd.ice = 0;
    this.bagId = def.bag || this.userBag || this.bagId; if (!def.glow){ this.dark = false; this.view.dark = false; }
    this.falling.length = 0; this.table.length = 0; this.absorb.length = 0; this.flashes.length = 0; this.texts.length = 0; this.lastPct = -1; this.saidFull = false;
    this.parts.length = 0; if (this.jets) this.jets.length = 0; this.ripples.length = 0; this.combo = 0; this.cbig = 0; this.mile = 0; this.crushes = 0; this.maxCombo = 0; this.beadsOut = 0; this.freshBag(); }
  reform(){ if (!this.d) return; const ev = this.ev0(); this.d.kneadAll(ev); this.d.reform = 0.55; Snd.init(); Snd.tap(); if (ev.embed) Snd.embed(this.def, ev.embed); }
  start(){ if (this.running) return; this.running = true; this.last = performance.now(); if (this.manual) return;
    const loop = now => { if (!this.running) return; requestAnimationFrame(loop); this.frame(now); };
    requestAnimationFrame(loop); }
  frame(now){ let dt = Math.min(0.033, (now - this.last) / 1000); if (!(dt > 0.0005)) return false; this.last = now;
    if (this.rw){ this.rewindFrame(dt); return true; }
    if (this.replay){ this.replayFrame(dt); return true; }
    if (this.lite && this.calm()){ this.calmDt = (this.calmDt || 0) + dt; if (++this.calmN % 4){ this.reuse = true; this.draw(); this.reuse = false; return true; } dt = Math.min(0.07, this.calmDt); }
    else this.calmN = 0;
    this.calmDt = 0;
    // 手机算不过来时（捏的时候每帧 update + draw 的耗时连着超出预算——iPhone 小游戏里 JS 没有加速就会这样）：面团和碎屑隔一帧才更新一次（按累计的时间算，快慢不变），
    // 中间那帧把上一帧的网格再画一遍。画面还是每帧都在出，只是面团形状一秒更新 30 次；算得过来的手机永远走不到这里。
    if (this.lite && this.slow){ this.skipDt = (this.skipDt || 0) + dt; if (this.skipOdd = !this.skipOdd){ this.reuse = true; this.draw(); this.reuse = false; return true; } dt = Math.min(0.07, this.skipDt); this.skipDt = 0; }
    const c0 = this.lite ? performance.now() : 0; this.t += dt; this.update(dt); this.draw(); this.recTick(dt); this.histTick(dt);
    if (this.lite && !this.slowLock) this.gauge(performance.now() - c0);
    return true; }
  // 量每一帧真算的那一次花了多少毫秒：连着超出预算就进“隔帧”模式，回到宽裕了再退出
  gauge(ms){ this.ms = this.ms == null ? ms : this.ms * 0.9 + ms * 0.1;
    if (!this.slow){ if (this.ms > 10){ if (++this.hiN > 12){ this.slow = true; this.hiN = 0; this.loN = 0; } } else this.hiN = 0; }
    else { if (this.ms < 6.5){ if (++this.loN > 40){ this.slow = false; this.loN = 0; this.hiN = 0; } } else this.loN = 0; } }
  calm(){ const d = this.d; if (!d) return false; if (this.fingers.size){ this.lastTouch = this.t; return false; }
    return this.t - this.lastTouch > 1 && !this.parts.length && !this.falling.length && !this.absorb.length && !this.flashes.length && !this.ripples.length && !this.texts.length && !this.mists.length && !this.snaps.length
      && this.shake < 0.05 && !this.frz && !d.emit && !(d.reform > 0) && !(this.rec && this.rec.post >= 0 && !this.rec.shown); }
  // ---------- 慢动作回放：快爆的时候开始一帧帧记下捏捏的形状和飞出去的浆点，爆完放一遍慢镜头 ----------
  recTick(dt){ const d = this.d; if (!d || !d.fill || d.lobes) return;
    if (!this.rec || this.rec.d !== d){ if (this.rec && this.rec.d !== d) this.rec = null; if (d.popped || d.pres / d.need < 0.4) return; this.rec = { d, buf: [], pool: [], t: 0, post: -1, popT: 0 }; }
    const r = this.rec; if (r.post < 0 && d.popped){ r.post = 0; r.popT = r.t; }
    const V2 = d.P.length, fr = r.pool.pop() || { P: new Float32Array(V2), Z: new Float32Array(d.Z.length), FZ: new Float32Array(d.Z.length), OP: new Float32Array(d.Z.length) };
    fr.P.set(d.P); fr.Z.set(d.Z); fr.FZ.set(d.FZ); fr.OP.set(d.OP); r.t += dt; fr.t = r.t; fr.shake = this.shake;
    fr.parts = this.parts.map(q => Object.assign({}, q)); fr.falling = this.falling.map(q => Object.assign({}, q)); fr.ripples = this.ripples.map(q => Object.assign({}, q)); fr.texts = this.texts.map(q => Object.assign({}, q));
    r.buf.push(fr); if (r.post < 0){ while (r.buf.length > 32) r.pool.push(r.buf.shift()); return; }
    if (++r.post >= 50 && !r.shown) this.startReplay(); }
  startReplay(){ const r = this.rec, d = this.d; if (!r || r.buf.length < 8) return; r.shown = true;
    const keep = { P: d.P.slice(), Z: d.Z.slice(), FZ: d.FZ.slice(), OP: d.OP.slice(), parts: this.parts, falling: this.falling, ripples: this.ripples, texts: this.texts, flashes: this.flashes, combo: this.combo, shake: this.shake };
    this.fingers.clear(); this.flashes = []; this.combo = 0;
    this.replay = { keep, clock: r.buf[0].t, t1: r.buf[r.buf.length - 1].t, popT: r.popT, i: 0, boom: false, age: 0 }; this.ui(); }
  endReplay(){ const R0 = this.replay, d = this.d; if (!R0) return; const k = R0.keep; this.replay = null;
    d.P.set(k.P); d.Z.set(k.Z); d.FZ.set(k.FZ); d.OP.set(k.OP); this.parts = k.parts; this.falling = k.falling; this.ripples = k.ripples; this.texts = k.texts; this.flashes = k.flashes; this.combo = k.combo; this.shake = 0;
    this.fingers.clear(); if (this.rec){ this.rec.buf.length = 0; this.rec.pool.length = 0; } this.ui(); }
  replayFrame(dt){ const R0 = this.replay, B = this.rec.buf, d = this.d; R0.age += dt;
    // 快到爆的时候正常速度，爆的一瞬间降到 0.25 倍，后面慢慢回到 0.5 倍
    const rel = R0.clock - R0.popT, sp = rel < -0.12 ? 1 : rel < 0.55 ? 0.25 : 0.25 + Math.min(0.3, (rel - 0.55) * 0.8); R0.clock += dt * sp;
    if (R0.clock >= R0.t1){ this.endReplay(); this.draw(); return; }
    let i = R0.i; while (i < B.length - 2 && B[i + 1].t <= R0.clock) i++; R0.i = i; const a = B[i], b = B[i + 1] || a, u = b.t > a.t ? Math.min(1, Math.max(0, (R0.clock - a.t) / (b.t - a.t))) : 0, v = 1 - u;
    for (const key of ['P', 'Z', 'FZ', 'OP']){ const A = a[key], Bk = b[key], D = d[key]; for (let k = 0; k < D.length; k++) D[k] = A[k] * v + Bk[k] * u; }
    const tau = Math.max(0, R0.clock - a.t);
    this.parts = a.parts.map(q => Object.assign({}, q, { x: q.x + q.vx * tau, y: q.y + q.vy * tau, z: q.z + q.vz * tau - 450 * tau * tau, life: q.life - tau, rot: q.rot + q.vr * tau }));
    this.falling = a.falling.map(f => Object.assign({}, f, { t: Math.min(0.999, f.t + tau / f.dur) })); this.ripples = a.ripples.map(q => Object.assign({}, q, { t: Math.min(0.999, q.t + tau / 0.35) }));
    this.texts = a.texts; this.shake = a.shake * v + b.shake * u;
    if (!R0.boom && R0.clock >= R0.popT){ R0.boom = true; Snd.burst(d.fill, this.def); buzz([30, 20, 60]); }
    this.draw(); this.drawReplayUI(); }
  drawReplayUI(){ const x = this.fxx, R0 = this.replay, w = this.w, h = this.h, cx = this.cx, R = this.R; x.save(); x.globalAlpha = Math.min(1, R0.age * 4);
    const g = x.createRadialGradient(cx, this.cy, R * 0.9, cx, this.cy, Math.max(w, h) * 0.8); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.42)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    const pill = (txt, y, sz, dot) => { x.font = `800 ${sz}px "Noto Sans SC","Nunito",sans-serif`; const tw = x.measureText(txt).width + (dot ? 18 : 0), pw = tw + 26, ph = sz + 14, px = cx - pw / 2;
      x.fillStyle = 'rgba(20,20,24,.72)'; x.beginPath(); x.roundRect ? x.roundRect(px, y - ph / 2, pw, ph, ph / 2) : x.rect(px, y - ph / 2, pw, ph); x.fill();
      if (dot){ x.fillStyle = (R0.age % 0.9) < 0.6 ? '#ff3d5a' : 'rgba(255,61,90,.25)'; x.beginPath(); x.arc(px + 19, y, 5, 0, TAU); x.fill(); }
      x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(txt, px + 13 + (dot ? 18 : 0), y + 1); };
    const rel = R0.clock - R0.popT; pill('慢动作回放 · ' + (rel < -0.12 ? '1×' : rel < 0.55 ? '0.25×' : '0.5×'), Math.max(54, this.cy - R * 1.42), 15, true);
    const by = Math.min(h - 40, this.cy + R * 1.32), bw = Math.min(w * 0.5, 220), b0 = R0.keep && this.rec.buf.length ? this.rec.buf[0].t : 0, pr = Math.min(1, (R0.clock - b0) / Math.max(0.01, R0.t1 - b0));
    x.fillStyle = this.dark ? 'rgba(220,236,255,.22)' : 'rgba(20,20,24,.18)'; x.fillRect(cx - bw / 2, by, bw, 3); x.fillStyle = '#ff3d5a'; x.fillRect(cx - bw / 2, by, bw * pr, 3);
    x.font = '700 12px "Noto Sans SC",sans-serif'; x.textAlign = 'center'; x.fillStyle = this.dark ? 'rgba(226,240,255,.7)' : 'rgba(29,29,31,.62)'; x.fillText('点一下跳过', cx, by + 18); x.restore(); }

  // ---------- 倒放复原：整局悄悄记几十张“关键帧”；点一下，整个过程倒着放——裂缝合上、浆缩回去、碎渣飞回来，变回刚端上来的那一颗 ----------
  histTick(dt){ const d = this.d; if (!d) return; let H = this.hist;
    if (!H || H.d !== d){ H = this.hist = { d, f: [], pool: H ? H.pool.concat(H.f) : [], iv: 0.08, acc: 0, t: 0 }; }
    H.t += dt; if (this.fingers.size || d.emit || d.reform > 0 || this.frz) this.lastAct = Math.max(this.lastAct || 0, this.t);
    if (this.t - (this.lastAct ?? -9) > 0.6 || (H.acc += dt) < H.iv) return; H.acc = 0;
    const fr = H.pool.pop() || { P: new Float32Array(2 * V), Z: new Float32Array(V), FZ: new Float32Array(V), OP: new Float32Array(V) };
    fr.P.set(d.P); fr.Z.set(d.Z); fr.FZ.set(d.FZ); fr.OP.set(d.OP); fr.cz = d.crazed; H.f.push(fr);
    // 记满了就隔一张扔一张、间隔翻倍：捏多久都只占几 MB，从头到尾都有
    if (H.f.length >= 48){ const keep = []; H.f.forEach((q, i) => (i % 2 ? H.pool : keep).push(q)); H.f = keep; H.iv *= 2; } }
  canRewind(){ return !!(this.d && this.presses && !this.rw && !this.rwUsed && !this.d.ucv); }
  // ---------- 盲盒揭晓 ----------
  veilPct(){ const d = this.d; return d && d.ucv ? Math.min(1, Math.max(d.crazed / 0.24, d.cracks / 85, this.presses / 18)) : 1; }   // 离揭晓还差多少（软的款裂得慢，所以捏够次数也算）
  unveil(){ const d = this.d; if (!d || !d.ucv || this.veilT != null) return false; this.veilT = 0; if (this.replay) this.endReplay();
    for (const fl of d.flakes){ const [x, y] = d.flakePos(fl), sx = this.cx + x * this.R, sy = this.sy(x, y), a = Math.atan2(y, x) + (Math.random() - 0.5) * 0.9, er = this.R * (1.25 + Math.random() * 0.55);   // 粘在上面的碎壳全崩开
      this.falling.push({ s: fl.s, x0: sx, y0: sy, x1: this.cx + Math.cos(a) * er, y1: this.cy + Math.sin(a) * er * 0.92 + 6, t: 0, dur: 0.34 + Math.random() * 0.3, h: 30 + Math.random() * 70, rot: fl.rot, vr: (Math.random() - 0.5) * 7 }); }
    d.flakes.length = 0; this.sparkle(this.cx, this.cy - this.R * 0.3, d.def.veilGold ? 110 : 55); this.shake = Math.max(this.shake, d.def.veilGold ? 9 : 5); this.lastTouch = this.t;
    Snd.restore(); if (d.def.veilGold) setTimeout(() => Snd.fanfare(), 260); buzz([20, 40, 40]); return true; }
  veilStep(dt){ this.veilT += dt; this.lastTouch = this.t; const d = this.d, X = d.uctx; X.globalAlpha = Math.min(1, dt * 8); X.drawImage(bodyCanvas(d.def.under), 0, 0, US, US); X.globalAlpha = 1; d.dirtyU = true;
    if (this.veilT < 0.55) return; const real = d.def.under; d.def = real; this.def = real; d.ucv = d.uctx = null; this.veilT = null; d.cctx.clearRect(0, 0, CS, CS); d.dirtyC = true; this.cb.onReveal && this.cb.onReveal(real); this.ui(); }
  rewind(){ const d = this.d; if (!this.canRewind()) return false; if (this.replay) this.endReplay();
    const H = this.hist && this.hist.d === d ? this.hist : null, fresh = new Dough(this.def, true), R = this.R;
    const seq = [{ P: d.P.slice(), Z: d.Z.slice(), FZ: d.FZ.slice(), OP: d.OP.slice(), cz: d.crazed }, ...(H ? H.f.slice().reverse() : []), { P: fresh.P, Z: fresh.Z, FZ: fresh.FZ, OP: fresh.OP, cz: 0 }];
    const snap = cv => { if (!cv) return null; const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; c.getContext('2d').drawImage(cv, 0, 0); return c; };
    // 爆过浆的：浆量掉到两成以下的那一刻，放一声“咻”地吸回去
    let unPop = -1; if (d.popped){ const fv = seq.map(f => { let v = 0; for (let k = 0; k < V; k += 3) v += f.FZ[k]; return v; }); for (let i = 1; i < seq.length; i++) if (fv[i] < fv[0] * 0.2){ unPop = i - 0.5; break; } }
    // 桌上的碎渣：最后掉下去的最先飞回来，落回面团上
    const spots = []; for (let k = 0; k < V; k++) if (fresh.M[k] && fresh.Z[k] > fresh.zmax * 0.45) spots.push(k);
    const tb = this.table.slice(-140), fly = tb.map((t, i) => { const k = spots[(Math.random() * spots.length) | 0] || 0, o = 1 - (i + 1) / tb.length;
      return { s: t.s, x0: t.x, y0: t.y, rot: t.rot, ux: fresh.P[2 * k], uy: fresh.P[2 * k + 1], t0: 0.04 + 0.6 * o + Math.random() * 0.06, dur: 0.16 + Math.random() * 0.1, h: R * (0.12 + Math.random() * 0.25), vr: (Math.random() - 0.5) * 6, done: false }; });
    const T = Math.min(2.8, 1.6 + seq.length * 0.025), span = Math.max(1, this.t - (this.started || this.t));
    this.table.length = 0; this.falling.length = 0; this.absorb.length = 0; this.parts.length = 0; if (this.jets) this.jets.length = 0; this.ripples.length = 0; this.texts.length = 0; this.flashes.length = 0;
    this.fingers.clear(); this.combo = 0; this.cbig = 0; this.frz = null; this.shake = 0; this.mists.length = 0; if (Snd.c) Snd.squish(0, 1);
    this.rw = { seq, fresh, T, span, age: 0, heal: 0, hd: -1, cz0: d.crazed, m0: snap(d.mcv), c0: snap(d.ccv), i0: snap(d.icv), fz: d.ICE ? d.ICE.slice() : null, fly, unPop, popped: false, keep: 1, sk: 0, ltk: 0 };
    Snd.init(); Snd.rwStart(); buzz(10); this.ui(); return true; }
  rewindFrame(dt){ const R0 = this.rw, d = this.d; R0.age += dt; const q = Math.min(1, R0.age / R0.T);
    if (q >= 1){ this.endRewind(); this.draw(); return; }
    // 先慢后快再慢：像倒带一样转起来，快到头了慢慢停住
    const u = q < 0.5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q), S = R0.seq, s = u * (S.length - 1), i = Math.min(S.length - 2, Math.floor(s)), w = s - i, v = 1 - w, a = S[i], b = S[i + 1];
    for (const key of ['P', 'Z', 'FZ', 'OP']){ const A = a[key], B = b[key], D = d[key]; for (let k = 0; k < D.length; k++) D[k] = A[k] * v + B[k] * w; }
    if (R0.fz && d.ICE){ const I = d.ICE, F0 = R0.fz, k2 = Math.max(0, 1 - u * 1.4); for (let k = 0; k < I.length; k++) I[k] = F0[k] * k2; }
    if (R0.unPop >= 0 && !R0.popped && s >= R0.unPop){ R0.popped = true; Snd.unBurst(); buzz(20); }
    if (R0.age - (R0.st || 0) > 0.07 && q < 0.97){ R0.st = R0.age; Snd.rwTick(q < 0.5 ? 2 * q : 2 * (1 - q)); }
    // 裂纹：缝先跟着形状一起收窄（张开的宽度是记下来的），再慢慢淡掉
    const cz = a.cz * v + b.cz * w, hz = R0.cz0 > 0.02 ? 1 - cz / R0.cz0 : u, heal = Math.min(1, Math.max(R0.heal, 0.5 * hz + 0.5 * u * u));
    R0.sk += (heal - R0.heal) * 70; R0.heal = heal; let nk = 0; while (R0.sk >= 1 && nk < 3){ R0.sk--; nk++; } if (nk) Snd.unCrack(this.def, nk);
    if (heal - R0.hd > 0.015 || (heal > 0.995 && R0.hd < 1)){ R0.hd = heal > 0.995 ? 1 : heal; const f = R0.fresh;
      const X = d.mctx; X.setTransform(1, 0, 0, 1, 0, 0); X.globalCompositeOperation = 'source-over'; X.globalAlpha = 1; X.drawImage(R0.m0, 0, 0); X.globalAlpha = R0.hd; X.drawImage(f.mcv, 0, 0); X.globalAlpha = 1; d.dirtyD = true;
      if (R0.c0){ const C = d.cctx; C.setTransform(1, 0, 0, 1, 0, 0); C.globalCompositeOperation = 'source-over'; C.clearRect(0, 0, d.ccv.width, d.ccv.height); C.globalAlpha = 1 - R0.hd; C.drawImage(R0.c0, 0, 0); C.globalAlpha = 1; d.dirtyC = true; }
      if (R0.i0 && f.icv){ const I = d.icv.getContext('2d'); I.setTransform(1, 0, 0, 1, 0, 0); I.globalCompositeOperation = 'source-over'; I.globalAlpha = 1; I.clearRect(0, 0, d.icv.width, d.icv.height); I.drawImage(R0.i0, 0, 0); I.globalAlpha = R0.hd; I.drawImage(f.icv, 0, 0); I.globalAlpha = 1; d.dirtyI = true; } }
    // 桌上的渣、袋子上的浆印慢慢淡掉
    const keep = 1 - Math.min(1, Math.max(0, (q - 0.1) / 0.75)), fa = R0.keep > 0.001 ? 1 - keep / R0.keep : 1; R0.keep = keep;
    if (fa > 0){ this.dustRev++; for (const n of ['dust', 'crv', 'cov', 'hov']){ const c = this[n]; if (!c) continue; const x2 = c.getContext('2d'); x2.save(); x2.setTransform(1, 0, 0, 1, 0, 0); x2.globalCompositeOperation = 'destination-out'; x2.globalAlpha = Math.min(1, fa); x2.fillRect(0, 0, c.width, c.height); x2.restore(); } this.smDirty = true; }
    this.shake = 0; this.draw(); this.drawFly(q); this.drawRewindUI(q, u); }
  drawFly(q){ const x = this.fxx, k = this.R / PX, R0 = this.rw;
    for (const p of R0.fly){ if (p.done) continue; const e = (q - p.t0) / p.dur;
      if (e >= 1){ p.done = true; if (R0.age - R0.ltk > 0.03){ Snd.tick(this.def, 0.3); R0.ltk = R0.age; } continue; }
      if (e <= 0){ this.sprite(p.x0, p.y0, p.s, p.rot, k, 1); continue; }
      const tx = this.cx + p.ux * this.R, ty = this.sy(p.ux, p.uy), ee = e * e;
      this.sprite(p.x0 + (tx - p.x0) * ee, p.y0 + (ty - p.y0) * ee - Math.sin(Math.PI * e) * p.h, p.s, p.rot + p.vr * e, k * (1 - 0.3 * e), 1 - Math.pow(e, 4) * 0.6); } }
  endRewind(){ const R0 = this.rw; if (!R0) return; this.rw = null; Snd.rwStop(); this.load(this.def, R0.fresh);
    Snd.restore(); buzz([10, 30, 16]); this.sparkle(this.cx, this.cy - this.R * 0.35, 22); this.texts.push({ text: '复原啦！再捏一遍', x: this.cx, y: this.cy - this.R * 1.1, size: 30, life: 1.4 });
    this.cb.onRewound && this.cb.onRewound(); this.ui(); }
  drawRewindUI(q, u){ const x = this.fxx, R0 = this.rw, w = this.w, h = this.h, cx = this.cx, R = this.R; x.save(); x.globalAlpha = Math.min(1, R0.age * 5);
    // 录像带倒带：四周压暗一点、细细的扫描线、几条往上跑的雪花条
    const g = x.createRadialGradient(cx, this.cy, R * 0.9, cx, this.cy, Math.max(w, h) * 0.8); g.addColorStop(0, 'rgba(10,20,44,0)'); g.addColorStop(1, 'rgba(10,20,44,.4)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = scanPat(x); x.fillRect(0, 0, w, h);
    for (let b = 0; b < 2; b++){ const by = (1 - ((R0.age * (0.7 + b * 0.45) + b * 0.47) % 1)) * (h + 60) - 30, bh = 8 + b * 10;
      x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(0, by, w, bh);
      for (let i = 0; i < 12; i++){ x.fillStyle = `rgba(255,255,255,${(0.12 + Math.random() * 0.3).toFixed(2)})`; x.fillRect(Math.random() * w, by + Math.random() * bh, 6 + Math.random() * 46, 1); } }
    const left = Math.round(R0.span * (1 - u)), tc = `${String((left / 60) | 0).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`, txt = '倒放  ' + tc, sz = 15, py = Math.max(140, this.cy - R * 1.25);
    x.font = `800 ${sz}px "Noto Sans SC","Nunito",sans-serif`; const tw = x.measureText(txt).width + 22, pw = tw + 26, ph = sz + 14, px = cx - pw / 2;
    x.fillStyle = 'rgba(20,24,40,.74)'; x.beginPath(); x.roundRect ? x.roundRect(px, py - ph / 2, pw, ph, ph / 2) : x.rect(px, py - ph / 2, pw, ph); x.fill();
    x.fillStyle = (R0.age % 0.8) < 0.55 ? '#7fd4ff' : 'rgba(127,212,255,.3)'; for (const o of [0, 9]){ x.beginPath(); x.moveTo(px + 14 + o, py); x.lineTo(px + 23 + o, py - 6); x.lineTo(px + 23 + o, py + 6); x.closePath(); x.fill(); }
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(txt, px + 13 + 22, py + 1);
    const by = Math.min(h - 40, this.cy + R * 1.32), bw = Math.min(w * 0.5, 220);
    x.fillStyle = this.dark ? 'rgba(220,236,255,.22)' : 'rgba(20,20,24,.18)'; x.fillRect(cx - bw / 2, by, bw, 3); x.fillStyle = '#4fb8ff'; x.fillRect(cx - bw / 2 + bw * u, by, bw * (1 - u), 3);
    x.font = '700 12px "Noto Sans SC",sans-serif'; x.textAlign = 'center'; x.fillStyle = this.dark ? 'rgba(226,240,255,.7)' : 'rgba(29,29,31,.62)'; x.fillText('点一下跳过', cx, by + 18); x.restore(); }

  // ---------- 冰箱冻一下：结一层霜，壳更硬更脆、裂得更响；手指按着的地方霜会化开，留下一片湿亮；刚拿出来还冒冷气 ----------
  frozen(){ return !!(this.frz || (this.d && (this.d.cold || 0) >= 0.08)); }
  freeze(){ const d = this.d; if (!d || this.rw || this.frz) return false; if (this.replay) this.endReplay();
    if (!d.ICE) d.ICE = new Float32Array(2 * V); const TH = d.ITH = new Float32Array(V), M = d.M, Z = d.Z, zm = d.zmax, r = Math.random;
    // 霜从边上、薄的地方先结，往鼓的地方长过去，带一点随机，像一朵朵冰花
    for (let k = 0; k < V; k++) if (M[k]) TH[k] = 0.06 + 0.6 * Math.min(1, Z[k] / (zm * 1.3)) + r() * 0.3;
    this.frz = { t: 0, dur: 1.25, tk: 0 }; this.wasCold = true; d.cold = 1; Snd.init(); Snd.freeze(); buzz([12, 40, 12]);
    for (let i = 0; i < 8; i++) this.mistPuff(true);
    this.ui(); return true; }
  iceTick(dt, F){ const d = this.d, I = d.ICE, M = d.M, P = d.P, fz = this.frz; let s = 0, c = 0; if (!fz) d.cold = Math.max(0, (d.cold || 0) - dt / 90);
    if (fz){ fz.t += dt; const g = fz.t / fz.dur, TH = d.ITH;
      for (let k = 0; k < V; k++){ if (!M[k]) continue; const v = Math.min(1, Math.max(0, (g * 1.3 - TH[k]) * 3.5)); if (v > I[2 * k]) I[2 * k] = v; }
      if (this.t - fz.tk > 0.07){ fz.tk = this.t; Snd.frost(3 + ((Math.random() * 4) | 0)); }
      if (g >= 1.05){ this.frz = null; if (!this.quiet) this.texts.push({ text: '冻硬了！', x: this.cx, y: this.cy - this.R * 1.05, size: 34, life: 1.2 }); buzz([8, 30, 8]); } }
    const melt = []; for (const f of F) if (f.contact && f.fx != null) melt.push(f);
    const MK = d.MK, nm = melt.length; for (let q = 0; q < MK.length; q++){ const k = MK[q]; let a = I[2 * k], w = I[2 * k + 1];
      if (a > 0){ let m = Math.max(0, a - d.cold * 1.15); for (let mi = 0; mi < nm; mi++){ const f = melt[mi], dx = P[2 * k] - f.fx, dy = P[2 * k + 1] - f.fy, q = (dx * dx + dy * dy) / (f.rf * f.rf * 1.7); if (q < 3) m += dt * (0.55 + 0.9 * f.p) * Math.exp(-q * 1.6); }
        m = Math.min(a, m); a -= m; w = Math.min(1, w + m * 1.6); }
      if (w > 0) w = Math.max(0, w - dt / 14); I[2 * k] = a; I[2 * k + 1] = w; s += a; c++; }
    d.iceAvg = c ? s / c : 0;
    if (this.wasCold && !fz && d.cold < 0.08){ this.wasCold = false; this.ui(); }
    const mr = (d.cold || 0) * (fz ? 16 : 4); if (mr > 0.3 && Math.random() < dt * mr) this.mistPuff(false); }
  mistPuff(big){ if (this.mists.length > 50) return; const R = this.R, a = Math.PI * (0.04 + Math.random() * 0.92), r = this.edgeR(Math.cos(a), Math.sin(a)) * R * (0.92 + Math.random() * 0.2);
    this.mists.push({ x: this.cx + Math.cos(a) * r, y: this.cy + Math.sin(a) * r * FSH * 0.9, vx: Math.cos(a) * (8 + Math.random() * 22) * (big ? 2.4 : 1), vy: (5 + Math.random() * 12) * (big ? 1.6 : 1),
      r: R * (0.1 + Math.random() * 0.1), g: R * (0.16 + Math.random() * 0.18), life: 0, max: 2 + Math.random() * 2.4, a: big ? 0.3 : 0.2 }); }
  mistStep(dt){ const M = this.mists; for (let i = M.length - 1; i >= 0; i--){ const m = M[i]; m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vx *= 1 - Math.min(1, dt * 0.5); m.r += m.g * dt; if (m.life >= m.max) M.splice(i, 1); } }
  drawMist(x){ const s = mistSprite(); x.save(); for (const m of this.mists){ const p = m.life / m.max, al = m.a * Math.min(1, p * 5) * (1 - p) * (this.dark ? 0.3 : 1); if (al <= 0.005) continue;
      x.globalAlpha = al; x.drawImage(s, m.x - m.r, m.y - m.r * 0.7, m.r * 2, m.r * 1.4); } x.restore(); }

  stop(){ this.running = false; this.fingers.clear(); if (Snd.c) Snd.squish(0, 1); Snd.rwStop(); }
  keyPress(on){ if (on && !this.fingers.has('key')){ Snd.init(); const a = Math.random() * TAU; this.down('key', this.cx + Math.cos(a) * this.R * 0.35, this.cy + Math.sin(a) * this.R * 0.35); }
    else if (!on) this.fingers.delete('key'); }
  ev0(){ return { touch: 0, snap: 0, rate: 0, crk: 0, c: [0, 0, 0], flash: [], drops: [], peel: 0, embed: 0, burst: 1, seep: 0, ooze: 0, wet: 0, pop: null, cp: [], shat: [], grind: 0, fine: 0, beads: [], sand: 0, foam: 0 }; }
  sy(x, y){ return this.cy + tiltY(y, this.d ? this.d.hAt(x, y) : 0) * this.R; }
  sy0(x, y){ return this.cy + tiltY(y, this.d ? this.d.h0At(x, y) : 0) * this.R; }
  // 手指按在屏幕上，找到画面上看得见的那个面团点（离镜头最近的那层）
  unTilt(x, ys){ const d = this.d; if (!d) return ys; const g = y => tiltY(y, d.h0At(x, y)); let hi = (ys + TILT * (d.zmax * 1.6 + 0.3)) / FSH + 0.05, lo = hi;
    while (lo > ys / FSH - 0.6 && g(lo) > ys) lo -= 0.025; if (g(lo) > ys) return ys / FSH; hi = lo + 0.025; for (let i = 0; i < 10; i++){ const m = (lo + hi) / 2; if (g(m) > ys) hi = m; else lo = m; } return (lo + hi) / 2; }
  edgeR(ux, uy){ const P = silhouette(this.def), a = Math.atan2(uy, ux), i = Math.round(((a + TAU) % TAU) / TAU * P.length) % P.length; return Math.hypot(P[i][0], P[i][1]); }
  update(dt){ const d = this.d; if (!d) return; const def = this.def, F = [];
    for (const f of this.fingers.values()){ const fx = (f.x - this.cx) / this.R, fy = this.unTilt(fx, (f.y - this.cy) / this.R), g = f.g;
      f.dvx = f.fx == null ? 0 : fx - f.fx; f.dvy = f.fy == null ? 0 : fy - f.fy; f.fx = fx; f.fy = fy; f.p = Math.min(1, f.p + dt * 4.5); f.rf = g.r0 + g.r1 * f.p;
      if (g.pinch){ const sep = 0.42 - 0.27 * f.p; if (!f.sub) f.sub = [{ g, contact: false, fx: null, fy: null }, { g, contact: false, fx: null, fy: null }];
        f.sub.forEach((s, i) => { const nx = fx + (i ? 1 : -1) * sep, ny = fy; s.dvx = s.fx == null ? 0 : nx - s.fx; s.dvy = s.fy == null ? 0 : ny - s.fy; s.fx = nx; s.fy = ny; s.p = f.p; s.rf = f.rf; F.push(s); });
        f.contact = f.sub[0].contact || f.sub[1].contact; }
      else F.push(f); }
    const ev = this.ev0(); const f0 = F[0]; if (f0 && f0.fx != null) Snd.px = Math.max(-0.7, Math.min(0.7, f0.fx * 0.55));
    Snd.pm = 1 + Math.min(0.3, this.combo * 0.006);
    if (d.ICE) this.iceTick(dt, F); Snd.ice = d.cold || 0; if (this.mists.length) this.mistStep(dt);
    d.step(dt, F, ev);
    Snd.squish(ev.rate / dt * 0.02, def.mat === 'slime' ? 0.7 : def.mat === 'cloud' ? 0.8 : 1);
    { const spd = ev.rate / dt * 0.02; if (F.length && spd > 0.06 && this.t - (this.lastStk || 0) > 0.17 - 0.11 * Math.min(1, spd)){ Snd.stick(def, spd); this.lastStk = this.t; } }   // 揉的时候一粒粒的“咕啾”（湿/黏的才有）
    if (ev.touch) Snd.tap(def);
    if (ev.snap > 0.03){ Snd.snap(def, ev.snap * 3); buzz(20); if (!reduced) this.shake = Math.min(6, 2 + ev.snap * 12);
      if (this.t - this.lastSay > 0.5) this.say(ev.snap > 0.12 ? '咔嚓！' : '咔', ev.snap > 0.12 ? 34 : 26); }
    const fresh = 1 - Math.min(1, d.crazed || 0); // 头几下壳最完整，裂得最响最脆
    for (let lv = 0; lv < 3; lv++) if (ev.c[lv]) Snd.crack(def, lv, ev.c[lv], fresh);
    if (ev.c[0]) buzz(Math.round(8 + 10 * fresh)); else if (ev.c[1] > 1) buzz(5); else if (ev.c[2] > 2) buzz(3);
    if (ev.peel){ Snd.peel(def, ev.peel); buzz(4); }
    if (ev.embed){ Snd.embed(def, ev.embed); buzz(6); }
    const n = Math.min(6, Math.floor(ev.crk / dt * 0.05 + Math.random())); if (n > 0 && F.length) Snd.crinkle(def, n, ev.fine);
    if (ev.grind && this.t - (this.lastTick || 0) > 0.04){ Snd.tick(def, 1 - ev.fine); this.lastTick = this.t; }
    // 夹心料：泡沫粒“咔”、珍珠岩“沙沙”、闪粉露出来“叮铃”
    if (ev.foam){ for (let i = 0; i < Math.min(3, ev.foam); i++) setTimeout(() => Snd.bead('foam', 'pop'), i * 28); buzz(8); }
    if (ev.sand > 0 && F.length){ const q = ev.sand / dt, n2 = Math.min(7, Math.floor(q * 0.09 + Math.random())); if (n2 > 0) Snd.sand(n2, Math.min(1, q * 0.05)); }
    if (d.glit && (ev.c[0] || ev.peel) && this.t - (this.lastShim || 0) > 0.35){ Snd.shimmer(); this.lastShim = this.t; }
    if (!reduced && ev.c[0]) this.shake = Math.max(this.shake, 3.2 + 3 * (d.cold || 0));
    this.juice(dt, ev);
    for (const [id, f] of this.fingers) if (f.gone) this.fingers.delete(id);
    // 爆浆 / 渗出 / 挤馅的声音
    const fl = d.fill;
    if (ev.pop){ this.lastAct = this.t + 2.5; Snd.burst(fl, def); buzz([40, 20, 70, 30, 40]); if (!reduced) this.shake = 15; this.say('爆浆！', 52);
      { const X = this.cx + ev.pop.x * this.R, Y = this.sy(ev.pop.x, ev.pop.y); const inBag = this.bagId !== 'none'; this.goo(X, Y, ev.pop.ux, ev.pop.uy, fl ? fl.col : '255,240,200', inBag ? 22 : 46, inBag ? 0.55 : 1); this.ripple(X, Y, this.R * 0.35); this.ripple(X, Y, this.R * 0.6); }
      if (this.bagId !== 'none') this.splat(this.cx + ev.pop.x * this.R, this.sy(ev.pop.x, ev.pop.y), ev.pop.ux, ev.pop.uy); }
    if (ev.seep && this.t - this.lastWet > 0.12){ Snd.seep(); this.lastWet = this.t; }
    if (d.emit && fl && Math.random() < dt * 30){ const e = d.emit; this.goo(this.cx + e.x * this.R, this.sy(e.x, e.y), e.ux, e.uy, fl.col, 3, this.bagId !== 'none' ? 0.55 : 1); }
    if (ev.ooze > 0 && fl && Math.random() < 0.35){ const f0 = F[0]; if (f0 && f0.fx != null) this.goo(this.cx + f0.fx * this.R, this.sy(f0.fx, f0.fy), Math.random() - 0.5, Math.random() - 0.5, fl.col, 2, 0.6); }
    if ((ev.wet > 0.01 || ev.ooze > 0) && this.t - this.lastWet > 0.07){ Snd.squelch(Math.min(1, ev.wet * 3 + ev.ooze * 200) * 0.4, fl); this.lastWet = this.t; if (fl && fl.crunch) Snd.crinkle(def, 3); }
    if (fl && !d.popped && !this.saidFull && d.pres / d.need > 0.62){ this.saidFull = true; this.say('鼓鼓的…再捏！', 24); }
    this.updateBag(dt, F);
    this.updateStrings(dt, F);
    for (const c of ev.flash) this.flashes.push({ c, life: 0.32 });
    for (let i = this.flashes.length - 1; i >= 0; i--){ this.flashes[i].life -= dt; if (this.flashes[i].life <= 0) this.flashes.splice(i, 1); }
    // 掉下来的碎皮：从面团上弹出去，落在桌上，越积越多
    for (const p of ev.drops){ const sx = this.cx + p.x * this.R, sy = this.sy(p.x, p.y), a = Math.atan2(p.y, p.x) + (Math.random() - 0.5) * 0.9;
      const er = this.edgeR(Math.cos(a), Math.sin(a)) * this.R * Math.sqrt(Math.max(1, this.area())) + 8 + Math.random() * 46;
      this.falling.push({ s: p.s, x0: sx, y0: sy, x1: this.cx + Math.cos(a) * er, y1: this.cy + Math.sin(a) * er * 0.92 + 6, t: 0, dur: 0.32 + Math.random() * 0.3,
        h: 14 + Math.random() * 26, rot: p.rot, vr: (Math.random() - 0.5) * 9 }); }
    // 挤出来的珠子：“啵”地弹出去，滚到桌上
    for (const b of ev.beads){ const sx = this.cx + b.x * this.R, sy = this.sy(b.x, b.y), a = Math.atan2(b.y, b.x) + (Math.random() - 0.5) * 1.3;
      const er = this.edgeR(Math.cos(a), Math.sin(a)) * this.R * Math.sqrt(Math.max(1, this.area())) + 12 + Math.random() * 60;
      this.falling.push({ s: beadSprite(b.kind, b.col, b.r), x0: sx, y0: sy, x1: this.cx + Math.cos(a) * er, y1: Math.min(this.h - 160, this.cy + Math.sin(a) * er * 0.92 + 6), t: 0, dur: 0.3 + Math.random() * 0.25, h: 22 + Math.random() * 34, rot: 0, vr: 0 });
      this.ripple(sx, sy, b.r * this.R * 1.5); this.beadsOut++; }
    if (ev.beads.length && this.t - (this.lastBead || 0) > 0.05){ Snd.bead(ev.beads[0].kind, 'out'); buzz(ev.beads[0].kind === 'foam' ? 8 : 16); this.lastBead = this.t; }
    for (let i = this.falling.length - 1; i >= 0; i--){ const f = this.falling[i]; f.t += dt / f.dur; f.rot += f.vr * dt;
      if (f.t >= 1){ this.falling.splice(i, 1); this.table.push({ s: f.s, x: f.x1, y: f.y1, rot: f.rot, a: 1, gen: f.gen || 0 }); if (this.t - this.lastLand > 0.03){ if (f.s.bead) Snd.bead(f.s.bead, 'land'); else Snd.land(def); this.lastLand = this.t; } } }
    if (this.table.length > 240) this.table.splice(0, this.table.length - 240);
    // 揉的时候，手边桌上的碎皮会被一起揉回面团里
    for (const f of this.fingers.values()){ if (!f.g.knead || f.fx == null) continue; const rr = f.rf * this.R * 1.8 + 26;
      for (let i = this.table.length - 1; i >= 0; i--){ const t = this.table[i]; if (Math.hypot(t.x - f.x, t.y - f.y) > rr) continue;
        this.table.splice(i, 1); this.absorb.push({ s: t.s, x0: t.x, y0: t.y, rot: t.rot, t: 0, f, dur: 0.16 + Math.random() * 0.14 }); } }
    let got = 0;
    for (let i = this.absorb.length - 1; i >= 0; i--){ const a = this.absorb[i]; a.t += dt / a.dur;
      if (a.t >= 1){ this.absorb.splice(i, 1); d.embedAt(a.s, a.f.fx ?? 0, a.f.fy ?? 0, ev); got++; } }
    if (got){ Snd.embed(def, got); buzz(5); }
    for (let i = this.texts.length - 1; i >= 0; i--){ const t = this.texts[i]; t.life -= dt * 1.5; t.y -= dt * 40; if (t.life <= 0) this.texts.splice(i, 1); }
    this.shake *= Math.pow(0.001, dt);
    const pct = Math.round((1 - Math.min(1, d.crazed)) * 100); if (pct !== this.lastPct){ this.lastPct = pct; this.cb.onProgress && this.cb.onProgress(pct); }
    if (d.ucv){ if (this.veilT != null) this.veilStep(dt); else if (this.veilPct() >= 1) this.unveil();
      else if (d.def.veilGold && d.cracks && Math.random() < dt * 5) this.sparkle(this.cx + (Math.random() - 0.5) * this.R * 1.1, this.cy + (Math.random() - 0.6) * this.R * 0.8, 1); }   // 隐藏款：时不时往外蹦金星
    if (!this.done && d.crazed >= 0.9){ this.done = true; buzz([20, 40, 30, 40, 50]); Snd.fanfare(); this.sparkle(this.cx, this.cy - this.R * 0.3, this.perk.big ? 90 : 40);
      this.cb.onDone && this.cb.onDone({ cracks: d.cracks, peels: d.peels, embeds: d.embeds, crushes: this.crushes, combo: this.maxCombo, beads: this.beadsOut, popped: d.popped, fill: d.fill && d.fill.label, presses: this.presses, secs: Math.max(1, Math.round(this.t - this.started)) }); } }
  // ---------- 爽感：戳碎桌上的碎片、碎屑飞溅、连击、里程碑 ----------
  juice(dt, ev){ const d = this.d, def = this.def, R = this.R; let hits = ev.c[0] + ev.c[1] + ev.c[2] + ev.beads.length + ev.foam;
    // 裂开的地方蹦出几粒碎屑
    const ice = d.cold || 0; let budget = 40; for (const c of ev.cp){ if (budget <= 0) break; const n = c.lv === 0 ? 7 : c.lv === 1 ? 4 : 2, X = this.cx + c.x * R, Y = this.sy(c.x, c.y); budget -= n; this.spray(X, Y, c.col, n, c.lv === 0 ? 1.3 : 1);
      if (ice > 0.12 && c.lv < 2) this.spray(X, Y, '236,246,255', Math.round(n * ice * 1.2), 1.5); }
    // 点碎粘在面团上的碎皮
    for (const sh of ev.shat){ const X = this.cx + sh.x * R, Y = this.sy(sh.x, sh.y); this.spray(X, Y, sh.col, 8, 1.1); this.ripple(X, Y, sh.r * R * 1.2); Snd.crush(def, Math.max(0.035, sh.r)); buzz(10); hits++; }
    // 桌上的碎片：戳一下碎成几小片，再戳碎成粉；拖着手指过去能一路碾碎
    for (const f of this.fingers.values()){ if (f.g.knead) { f.fresh = false; continue; } const moved = Math.hypot(f.x - f.lx, f.y - f.ly);
      if (!f.fresh && moved < 4) continue; f.lx = f.x; f.ly = f.y; const tap = f.fresh; f.fresh = false; const k = R / PX; let got = 0;
      const cand = []; for (let i = this.table.length - 1; i >= 0; i--){ const t = this.table[i], dd = Math.hypot(t.x - f.x, t.y - f.y); if (dd < t.s.r * R * 1.1 + (tap ? 18 : 12)) cand.push([dd, i]); }
      cand.sort((a, b) => a[0] - b[0]); const pick = cand.slice(0, tap ? 3 : 2).map(c => c[1]).sort((a, b) => b - a);
      for (const i of pick){ this.crushPiece(i, f.x, f.y); got++; } hits += got; }
    // 连击：一下接一下不停，就越来越“上头”
    if (hits){ this.combo = this.t - this.comboT < 0.75 ? this.combo + hits : hits; this.comboT = this.t; if (this.combo > this.maxCombo) this.maxCombo = this.combo; const fp = [...this.fingers.values()][0]; if (fp){ this.cx0 = fp.x; this.cy0 = fp.y; }
      const M = [[10, '好酥！'], [25, '停不下来！'], [50, '酥到掉渣！'], [100, '捏捏大师！'], [200, '解压满分！']];
      for (let i = M.length - 1; i >= 0; i--) if (this.combo >= M[i][0] && this.cbig < M[i][0]){ this.cbig = M[i][0]; const bg = this.perk.big, bx = this.cx0 ?? this.cx, by = (this.cy0 ?? this.cy) - 30; this.say(M[i][1], (30 + i * 4) * (bg ? 1.2 : 1)); Snd.chime(i + 1); buzz([12, 40, 18]); this.sparkle(bx, by, (14 + i * 6) * (bg ? 2.4 : 1));
        if (bg){ this.ripple(bx, by + 30, 70 + i * 26); this.ripple(bx, by + 30, 34 + i * 14); } break; } }
    if (this.t - this.comboT > 0.75){ this.combo = 0; this.cbig = 0; }
    // 酥度到 25% / 50% / 75%：叮一声，酥度圈跳一下
    const prog = Math.min(1, d.crazed / 0.9), mi = prog >= 0.75 ? 3 : prog >= 0.5 ? 2 : prog >= 0.25 ? 1 : 0;
    if (mi > this.mile){ this.mile = mi; Snd.chime(mi); this.cb.onMilestone && this.cb.onMilestone(mi); }
    if (this.jets) for (let i = this.jets.length - 1; i >= 0; i--){ const j = this.jets[i]; j.t += dt; if (j.t >= j.dur){ this.jets.splice(i, 1); continue; } const k = 1 - j.t / j.dur; j.acc += j.rate * dt * k; while (j.acc >= 1){ j.acc--; if (this.parts.length < 360) this.gooOne(j.x, j.y, j.a0, j.col, j.sp, 0.5 + 0.5 * k); } }
    for (let i = this.parts.length - 1; i >= 0; i--){ const q = this.parts[i]; q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vz -= 900 * dt; q.rot += q.vr * dt;
      if (q.z < 0 && q.vz < 0){ if (q.goo){ if (!this.onDough(q.x, q.y)) this.gooDot(q.x, q.y, q.s, q.col, q.vx, q.vy); } else if (q.stay && !this.onDough(q.x, q.y)) this.dustDot(q.x, q.y, q.s * 0.6, q.col); this.parts.splice(i, 1); } else if (q.life <= 0) this.parts.splice(i, 1); }
    for (let i = this.ripples.length - 1; i >= 0; i--){ this.ripples[i].t += dt / 0.35; if (this.ripples[i].t >= 1) this.ripples.splice(i, 1); } }
  // 升级解锁的特效：gold=碎渣里混着金色的 big=连击时炸开一大朵
  setPerks(p){ this.perk = Object.assign({}, p); }
  spray(x, y, col, n, sp = 1){ if (this.parts.length > 320) return; const gd = this.perk.gold; for (let i = 0; i < n; i++){ const a = Math.random() * TAU, v = (40 + Math.random() * 150) * sp;
    this.parts.push({ x, y, z: 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, vz: 120 + Math.random() * 200 * sp, life: 1.2, col: gd && Math.random() < 0.18 ? GOLDS[(Math.random() * 3) | 0] : col, s: 1.4 + Math.random() * 2.6, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 20, stay: Math.random() < 0.6 }); } }
  goo(x, y, ux, uy, col, n, sp = 1){ if (this.parts.length > 360) return; const a0 = Math.atan2(uy, ux);
    for (let i = 0; i < n; i++) this.gooOne(x, y, a0, col, sp, 1);
    if (n >= 20) (this.jets || (this.jets = [])).push({ x, y, a0, col, sp, t: 0, dur: 0.5, rate: n * 3, acc: 0 }); }   // 爆开的那一下之后，还会继续喷约半秒，越喷越弱
  // 一滴浆：大小多半很小、偶尔蹦出一大坨；小的飞得快飞得散，大的飞得慢落得近
  gooOne(x, y, a0, col, sp, k){ const fr = Math.pow(Math.random(), 2.8), s = (2.4 + 12 * fr) * (0.7 + 0.3 * sp), a = a0 + (Math.random() + Math.random() - 1) * 1.5, v = (30 + Math.pow(Math.random(), 1.7) * 300) * (1.15 - 0.55 * fr) * sp * k;   // 多数落在爆口附近，只有少数飞得远
    this.parts.push({ x: x + (Math.random() - 0.5) * 6, y: y + (Math.random() - 0.5) * 4, z: 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8, vz: (120 + Math.random() * 270 * sp) * (0.8 + 0.4 * k), life: 1.6, col, s, rot: 0, vr: 0, stay: true, goo: 1 }); }
  sparkle(x, y, n){ for (let i = 0; i < n; i++){ const a = Math.random() * TAU, v = 80 + Math.random() * 220; this.parts.push({ x, y, z: 4, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: 160 + Math.random() * 160, life: 0.9, col: Math.random() < 0.5 ? '255,214,71' : '255,255,255', s: 2.5 + Math.random() * 2.5, rot: 0, vr: 6, star: 1 }); } }
  ripple(x, y, r){ this.ripples.push({ x, y, r: Math.max(14, r), t: 0 }); }
  // 面团现在的轮廓（按角度分 48 份，记每份最远的面团点），碎屑落在面团上就不留在屏幕上了——不然揉面团时它们会停在原地
  onDough(X, Y){ const d = this.d, N = 48; if (!d) return false; let o = this._ol;
    if (this._olT !== this.t){ o = this._ol || (this._ol = new Float32Array(N)); o.fill(0); const P = d.P, Z = d.Z, M = d.M;
      for (let k = 0; k < M.length; k++){ if (!M[k] || Z[k] < 0.01) continue; const x = P[2 * k], y = P[2 * k + 1], r = Math.hypot(x, y), b = Math.floor(((Math.atan2(y, x) + TAU) % TAU) / TAU * N) % N; if (r > o[b]) o[b] = r; }
      this._olT = this.t; }
    const x = (X - this.cx) / this.R, y = (Y - this.cy) / this.R / FSH, b = Math.floor(((Math.atan2(y, x) + TAU) % TAU) / TAU * N) % N;
    return Math.hypot(x, y) < Math.max(o[b], o[(b + 1) % N], o[(b + N - 1) % N]) + 0.04; }
  gooDot(x, y, r, col, vx, vy){ if (r < 3.2 && Math.random() < 0.5) return;   /* 太小的点不留印子，免得桌上全是碎点 */ this.dustRev++; this.dustInk = true;
    const c = this.layer('dust').getContext('2d'), a = Math.atan2(vy, vx), st = 1 + Math.min(0.55, Math.hypot(vx, vy) / 520), rim = shadeOf(col);   // 落地基本是圆的一摊，只顺着来的方向稍微拉长一点 c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.save(); c.translate(x, y); c.rotate(a);
    c.fillStyle = 'rgba(70,45,45,.11)'; c.beginPath(); c.ellipse(r * 0.08, r * 0.2, r * 0.72 * st, r * 0.6, 0, 0, TAU); c.fill();   // 贴着桌面的一点影子
    // 一摊：大的椭圆旁边叠两个小的，边不是正圆；先画一圈暗边，再盖上浆本身的颜色
    const bl = [[0, 0, 0.62 * st, 0.56]]; if (r > 3.6) bl.push([-r * 0.3 * st, (Math.random() - 0.5) * r * 0.7, 0.36 * st, 0.34], [r * 0.34 * st, (Math.random() - 0.5) * r * 0.7, 0.32 * st, 0.3], [(Math.random() - 0.5) * r * 0.6, (Math.random() - 0.5) * r * 0.8, 0.3, 0.3]);
    c.fillStyle = `rgba(${rim},.5)`; for (const [bx, by, ax, ay] of bl){ c.beginPath(); c.ellipse(bx, by, r * ax + 0.8, r * ay + 0.8, 0, 0, TAU); c.fill(); }
    c.fillStyle = `rgba(${col},.98)`; for (const [bx, by, ax, ay] of bl){ c.beginPath(); c.ellipse(bx, by, r * ax, r * ay, 0, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(-r * 0.12, -r * 0.16, r * 0.2 * st, r * 0.11, 0, 0, TAU); c.fill();
    if (r > 4.2){ const k = Math.min(4, 1 + ((r / 3.6) | 0)); for (let i = 0; i < k; i++){ const t = (Math.random() - 0.5) * 2.2, d = r * (0.9 + Math.random() * 1.4) * st, rr = Math.max(0.8, r * (0.07 + Math.random() * 0.14)), px = Math.cos(t) * d, py = Math.sin(t) * d * 0.7;
        c.fillStyle = `rgba(${rim},.45)`; c.beginPath(); c.arc(px, py, rr + 0.6, 0, TAU); c.fill(); c.fillStyle = `rgba(${col},.97)`; c.beginPath(); c.arc(px, py, rr, 0, TAU); c.fill(); } }   // 大滴落地，往前溅出几粒小珠
    c.restore(); }
  dustDot(x, y, r, col){ this.dustRev++; this.dustInk = true; const c = this.layer('dust').getContext('2d'); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = `rgba(${col},.9)`; c.beginPath(); c.arc(x, y, Math.max(0.6, r), 0, TAU); c.fill(); }
  crushPiece(i, fx, fy){ const t = this.table[i], s = t.s, def = this.def, R = this.R;
    if (s.bead && s.bead !== 'foam'){ this.table.splice(i, 1); let dx = t.x - fx, dy = t.y - fy; const dl = Math.hypot(dx, dy); if (dl < 2){ const a = Math.random() * TAU; dx = Math.cos(a); dy = Math.sin(a); } else { dx /= dl; dy /= dl; }
      const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.7, L = 30 + Math.random() * 50, x1 = Math.max(10, Math.min(this.w - 10, t.x + Math.cos(a) * L)), y1 = Math.max(70, Math.min(this.h - 160, t.y + Math.sin(a) * L));
      this.falling.push({ s, x0: t.x, y0: t.y, x1, y1, t: 0, dur: 0.2 + Math.random() * 0.12, h: 8 + Math.random() * 14, rot: 0, vr: 0 });
      this.ripple(t.x, t.y, s.r * R * 1.4); Snd.bead(s.bead, 'tap'); buzz(6); return; }
    this.table.splice(i, 1); this.crushes++;
    this.ripple(t.x, t.y, s.r * R * 1.3); this.spray(t.x, t.y, s.col, s.r > 0.06 ? 6 : 4, 0.8);
    if (s.r <= 0.03 || !s.poly || (t.gen || 0) >= 2){ // 碾成粉：撒一小撮渣在桌上（大块戳两次变小块，第三下成粉）
      for (let k = 0; k < 10 + s.r * 500; k++){ const a = Math.random() * TAU, q = Math.random() * s.r * R * 1.6; this.dustDot(t.x + Math.cos(a) * q, t.y + Math.sin(a) * q, 0.5 + Math.random() * 1.3, s.col); }
      if (s.bead) Snd.bead('foam', 'pop'); else Snd.crush(def, 0); buzz(5); return; }
    Snd.crush(def, s.r); buzz(s.r > 0.06 ? 14 : 8);
    const subs = splitSprite(def, s), cr = Math.cos(t.rot), sr = Math.sin(t.rot);
    for (const u of subs){ const ox = (u.mx - s.mx) * R, oy = (u.my - s.my) * R, x0 = t.x + ox * cr - oy * sr, y0 = t.y + ox * sr + oy * cr;
      let dx = x0 - fx, dy = y0 - fy; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl; const a = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.8, L = 8 + Math.random() * 22;
      this.falling.push({ s: u, x0, y0, x1: x0 + Math.cos(a) * L, y1: y0 + Math.sin(a) * L, t: 0, dur: 0.16 + Math.random() * 0.14, h: 5 + Math.random() * 10, rot: t.rot, vr: (Math.random() - 0.5) * 8, gen: (t.gen || 0) + 1 }); } }

  // ---------- 手作袋 ----------
  setBag(id){ if (!BAGS[id]) return; this.userBag = id; this.bagId = this.def && this.def.bag ? this.def.bag : id; this.freshBag(); }
  setDark(on){ this.dark = !!(on && this.def && this.def.glow); this.view.dark = this.dark; Snd.init(); Snd.tap(); return this.dark; }
  bagRect(){ const R = this.R, x0 = Math.max(6, this.cx - 1.62 * R), x1 = Math.min(this.w - 6, this.cx + 1.62 * R), y0 = Math.max(Math.min(96, this.cy - R * 1.15), this.cy - 1.58 * R), y1 = Math.min(this.h - 150, this.cy + 1.62 * R);
    return { x0, y0, x1, y1, r: Math.min(26, R * 0.16) }; }
  inBag(x, y){ const b = this.bagRect(); return x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1; }
  layer(name){ const W = Math.max(1, Math.round(this.w * this.dpr)), H = Math.max(1, Math.round(this.h * this.dpr)); let c = this[name];
    if (!c){ c = this[name] = document.createElement('canvas'); } if (c.width !== W || c.height !== H){ c.width = W; c.height = H; } return c; }
  freshBag(){ if (!this.w) return; this.dustRev++; this.dustInk = false; for (const n of ['crv', 'cov', 'hov', 'dust']){ const c = this.layer(n), x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); }
    this.smDirty = true; this.hasSmear = false; this.marks.length = 0; this.bub = [];
    const B = BAGS[this.bagId]; if (B && B.bubbles){ const b = this.bagRect(), sp = Math.max(16, this.R * 0.19), br = sp * 0.4;
      for (let j = 0, y = b.y0 + 18 + br; y < b.y1 - 14 - br; j++, y += sp * 0.87) for (let x = b.x0 + br + 4 + (j % 2) * sp / 2; x < b.x1 - br - 4; x += sp) this.bub.push({ x, y, r: br * (0.9 + Math.random() * 0.15), p: 0, rot: Math.random() * TAU }); } }
  // 手指在袋子上：揉出褶子、发出袋子的声音、泡泡被按破、磨砂袋压住的地方变透明、手指沾到的馅糊到袋子上
  updateBag(dt, F){ const B = BAGS[this.bagId]; if (!B || this.bagId === 'none') return; const R = this.R, d = this.d;
    for (const f of F){ if (f.fx == null) continue; const X = this.cx + f.fx * R, Y = this.sy0(f.fx, f.fy); if (!this.inBag(X, Y)) continue;
      const sp = Math.hypot(f.dvx || 0, f.dvy || 0) * R / dt, n = Math.floor(sp * 0.012 + Math.random() * 0.6);
      if (n > 0 && this.t - this.lastBag > 0.03){ Snd.bag(this.bagId, n); this.lastBag = this.t; }
      if (Math.random() < Math.min(0.5, sp * 0.0016 + 0.01 * f.p)) this.crease(X, Y, f.rf * R);
      if (B.frosted && f.p > 0.2){ const m = this.marks.find(q => Math.hypot(q.x - X, q.y - Y) < 6); if (m) m.a = Math.min(1, m.a + dt * 4); else this.marks.push({ x: X, y: Y, r: f.rf * R * 1.1, a: 0.5 }); }
      if (B.bubbles && f.p > 0.4){ let n2 = 0; for (const b of this.bub) if (!b.p && Math.hypot(b.x - X, b.y - Y) < f.rf * R * 0.8 + b.r * 0.6){ b.p = 1; n2++; }
        if (n2){ for (let i = 0; i < Math.min(3, n2); i++) setTimeout(() => Snd.pop(), i * 35); buzz(8); } }
      if (d.fill && f.p > 0.2){ const a = d.fillAround(f.fx, f.fy, f.rf * 1.1); if (a > 0.01 && Math.random() < 0.5){ d.takeFill(f.fx, f.fy, f.rf, 0.04); this.smear(X, Y, Math.min(R * 0.3, f.rf * R * (0.4 + Math.min(0.4, a * 6))), f.dvx || 0, f.dvy || 0); } } }
    if (this.marks.length > 160) this.marks.splice(0, this.marks.length - 160);
    for (const m of this.marks) m.a = Math.max(0.25, m.a - dt * 0.08); }
  crease(X, Y, r){ const c = this.crv.getContext('2d'), B = BAGS[this.bagId], R = this.R; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.lineCap = 'round';
    const a0 = Math.random() * TAU, sx = X + Math.cos(a0) * r * (0.6 + Math.random()), sy = Y + Math.sin(a0) * r * (0.6 + Math.random()), pts = [[sx, sy]]; let a = a0 + (Math.random() - 0.5) * 1.2;
    for (let i = 0; i < 3; i++){ a += (Math.random() - 0.5) * 0.9; const l = R * (0.05 + Math.random() * 0.12), p = pts[pts.length - 1]; pts.push([p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l]); }
    for (const [ox, oy, col, w] of [[0.8, 0.8, 'rgba(60,50,60,.07)', 1.4], [0, 0, `rgba(255,255,255,${0.22 * B.crease + 0.06})`, 1]]){ c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0] + ox, p[1] + oy) : c.moveTo(p[0] + ox, p[1] + oy)); c.stroke(); } }
  smear(X, Y, r, vx, vy){ const c = this.cov.getContext('2d'), ang = Math.atan2(vy, vx), el = 1 + Math.min(1.2, Math.hypot(vx, vy) * 40); c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.fillStyle = 'rgba(255,255,255,.55)';
    for (let i = 0; i < 3; i++){ c.save(); c.translate(X + (Math.random() - 0.5) * r * 0.5, Y + (Math.random() - 0.5) * r * 0.5); c.rotate(ang); c.beginPath(); c.ellipse(0, 0, r * el * (0.6 + Math.random() * 0.4), r * (0.5 + Math.random() * 0.35), 0, 0, TAU); c.fill(); c.restore(); }
    this.smDirty = true; this.hasSmear = true; }
  // 爆浆糊到袋子上：一大坨压扁在袋子内壁上，往外甩出几道
  splat(X, Y, ux, uy){ const c = this.cov.getContext('2d'), h = this.layer('hov').getContext('2d'), R = this.R, r = Math.random, a0 = Math.atan2(uy, ux);
    for (const g of [c, h]){ g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; }
    // 主体：一大坨拍扁在袋壁上，边是软的不规则曲线，顺着喷出去的方向鼓出去
    const cx = X + ux * R * 0.12, cy = Y + uy * R * 0.12, rr = R * (0.17 + r() * 0.06), ph = [r() * TAU, r() * TAU, r() * TAU];
    c.beginPath(); for (let i = 0; i <= 72; i++){ const t = i / 72 * TAU, q = rr * (1 + 0.3 * Math.max(0, Math.cos(t - a0)) ** 2 + 0.12 * Math.sin(3 * t + ph[0]) + 0.06 * Math.sin(5 * t + ph[1]) + 0.035 * Math.sin(9 * t + ph[2]));
      i ? c.lineTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q) : c.moveTo(cx + Math.cos(t) * q, cy + Math.sin(t) * q); } c.closePath(); c.fill();
    h.globalAlpha = 0.8; h.beginPath(); h.ellipse(cx - rr * 0.32, cy - rr * 0.38, rr * 0.42, rr * 0.12, -0.55, 0, TAU); h.fill();
    h.globalAlpha = 0.9; h.beginPath(); h.arc(cx + rr * 0.28, cy - rr * 0.1, rr * 0.05, 0, TAU); h.fill();
    // 几道被甩出去的浆：根部粗、越往外越细，停住的地方鼓一颗小珠
    const nS = 2 + (r() * 3 | 0);
    for (let i = 0; i < nS; i++){ const a = a0 + (i / Math.max(1, nS - 1) - 0.5) * 2.6 + (r() - 0.5) * 0.5, L = R * (0.1 + r() * 0.22), w0 = R * (0.04 + r() * 0.04), bend = (r() - 0.5) * 0.6, bx = cx + Math.cos(a) * rr * 0.75, by = cy + Math.sin(a) * rr * 0.75, pts = [];
      for (let j = 0; j <= 14; j++){ const sv = j / 14, aa = a + bend * sv; pts.push([bx + Math.cos(aa) * L * sv, by + Math.sin(aa) * L * sv, w0 * (1 - sv * 0.6) * (1 + 0.14 * Math.sin(sv * 9 + i * 2)), aa]); }
      c.beginPath(); pts.forEach(([x, y, w, aa], j) => { const px = x - Math.sin(aa) * w, py = y + Math.cos(aa) * w; j ? c.lineTo(px, py) : c.moveTo(px, py); });
      for (let j = pts.length - 1; j >= 0; j--){ const [x, y, w, aa] = pts[j]; c.lineTo(x + Math.sin(aa) * w, y - Math.cos(aa) * w); } c.closePath(); c.fill();
      const [tx, ty, tw, ta] = pts[14]; c.beginPath(); c.arc(tx, ty, tw * 1.08, 0, TAU); c.fill();
      h.globalAlpha = 0.3; h.lineWidth = Math.max(1, w0 * 0.22); h.beginPath(); pts.slice(2, 11).forEach(([x, y, w, aa], j) => { const px = x + Math.sin(aa) * w * 0.35 - w * 0.2, py = y - Math.cos(aa) * w * 0.35 - w * 0.25; j ? h.lineTo(px, py) : h.moveTo(px, py); }); h.stroke();
      h.globalAlpha = 0.9; h.beginPath(); h.arc(tx - tw * 0.6, ty - tw * 0.7, Math.max(0.8, tw * 0.45), 0, TAU); h.fill();
      if (r() < 0.35){ const q = R * (0.04 + r() * 0.08), dr = Math.max(1.4, tw * (0.4 + r() * 0.5)), dx = tx + Math.cos(ta) * q, dy = ty + Math.sin(ta) * q; c.beginPath(); c.arc(dx, dy, dr, 0, TAU); c.fill(); h.beginPath(); h.arc(dx - dr * 0.35, dy - dr * 0.4, dr * 0.35, 0, TAU); h.fill(); } }
    for (let i = 0; i < 9; i++){ const a = a0 + (r() - 0.5) * 3.2, q = rr * (1.4 + r() * 1.5), dr = R * (0.005 + r() * 0.014), dx = cx + Math.cos(a) * q, dy = cy + Math.sin(a) * q; c.beginPath(); c.arc(dx, dy, dr, 0, TAU); c.fill(); }
    h.globalAlpha = 1; this.smDirty = true; this.hasSmear = true; }
  composeSmear(){ const d = this.d; if (!d || !d.fill) return; const cov = this.cov, o = this.layer('smr'), t = this.layer('tmp'), bd = this.layer('smb'), x = o.getContext('2d'), y = t.getContext('2d'), z = bd.getContext('2d'), W = o.width, H = o.height, k = this.dpr, fl = d.fill;
    for (const g of [x, y, z]){ g.setTransform(1, 0, 0, 1, 0, 0); g.filter = 'none'; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } x.clearRect(0, 0, W, H); z.clearRect(0, 0, W, H);
    // 只留形状的一条边：shift 往哪边推，就留下反方向那一边
    const edge = (dx, dy, col) => { y.globalCompositeOperation = 'source-over'; y.clearRect(0, 0, W, H); y.drawImage(cov, 0, 0); y.globalCompositeOperation = 'destination-out'; y.drawImage(cov, dx * k, dy * k);
      y.globalCompositeOperation = 'source-in'; y.fillStyle = col; y.fillRect(0, 0, W, H); y.globalCompositeOperation = 'source-over'; return t; };
    // 袋子外面看到的影子：往右下错一点
    y.clearRect(0, 0, W, H); y.drawImage(cov, 1.5 * k, 2.5 * k); y.globalCompositeOperation = 'destination-out'; y.drawImage(cov, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = 'rgba(70,50,40,.16)'; y.fillRect(0, 0, W, H);
    y.globalCompositeOperation = 'source-over'; blurDraw(x, t, 1.2 * k, W, H);
    // 浆本身：颜色 + 碎粒；右下边缘厚、发暗，左上边缘被光打亮，再加湿亮的高光
    z.drawImage(cov, 0, 0); z.globalCompositeOperation = 'source-in'; z.fillStyle = `rgb(${fl.col})`; z.fillRect(0, 0, W, H);
    if (fl.bits){ z.globalCompositeOperation = 'source-atop'; z.fillStyle = z.createPattern(bitsTex(fl), 'repeat'); z.fillRect(0, 0, W, H); }
    z.globalCompositeOperation = 'source-atop';
    blurDraw(z, edge(-6, -6, 'rgba(40,20,10,.26)'), 3 * k, W, H);
    blurDraw(z, edge(5, 5, 'rgba(255,255,255,.22)'), 2.5 * k, W, H);
    blurDraw(z, edge(1.6, 1.6, 'rgba(255,255,255,.55)'), 0.6 * k, W, H);
    if (this.hov){ z.globalAlpha = 0.85; blurDraw(z, this.hov, 0.8 * k, W, H); z.globalAlpha = 1; }
    z.filter = 'none'; z.globalCompositeOperation = 'source-over';
    x.globalAlpha = 0.93; x.drawImage(bd, 0, 0); x.globalAlpha = 1; this.smDirty = false; this.smT = this.t; }
  bagPath(x, b){ x.beginPath(); x.roundRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, b.r); }
  // 袋子画不出来（比如这台手机的画布不认某种写法）时不能让整帧中断——否则后面的界面（按钮）这一帧就画不出来（2026-12-09 微信上镭射袋出过：只剩捏捏、按钮全没）。
  // 第一次出错：先去掉闪光再试；还不行：这个袋子就不画了（捏照样能捏）
  safeBag(x, live){ if (this.bagBad === this.bagId) return;
    try { this.drawBag(x, live); } catch (e){
      try { this.fx.width = this.fx.width; } catch (_){} x.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);   // 画到一半出错，裁剪/变换可能没收回来，整个重置
      if (!this.bagPlain) this.bagPlain = true; else this.bagBad = this.bagId;
      if (this.onBagFail) try { this.onBagFail(this.bagId, e); } catch (_){} } }
  drawBag(x, live){ const B = BAGS[this.bagId]; if (!B || this.bagId === 'none' || !this.w) return; const b = this.bagRect(), R = this.R, bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    inPath(x, this.fx.width, this.fx.height, [this.dpr, 0, 0, this.dpr, 0, 0], g => this.bagPath(g, b), x => { if (this.dark) x.globalAlpha = 0.3; // 关了灯袋子只剩一点反光
    if (B.frosted){ // 磨砂：一层雾，手指压住的地方贴到捏捏上就透明了
      const fc = this.layer('frv'), y = fc.getContext('2d'); y.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); y.clearRect(0, 0, this.w, this.h); y.globalCompositeOperation = 'source-over';
      y.fillStyle = `rgba(250,250,252,${B.film})`; y.fillRect(b.x0, b.y0, bw, bh); y.fillStyle = frostPat(y); y.fillRect(b.x0, b.y0, bw, bh); y.globalCompositeOperation = 'destination-out';
      const hole = (X, Y, r, a) => { const g = y.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.6, `rgba(0,0,0,${a * 0.7})`); g.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = g; y.beginPath(); y.arc(X, Y, r, 0, TAU); y.fill(); };
      for (const m of this.marks) hole(m.x, m.y, m.r, m.a * 0.8); for (const f of live) if (f.fx != null && f.p > 0.1) hole(this.cx + f.fx * R, this.sy0(f.fx, f.fy), f.rf * R * 1.3, Math.min(1, f.p * 1.2));
      y.globalCompositeOperation = 'source-over'; x.drawImage(fc, 0, 0, this.w, this.h); }
    else { x.fillStyle = `rgba(255,255,255,${B.film})`; x.fillRect(b.x0, b.y0, bw, bh); }
    if (B.holo && !this.bagPlain){ const sh = (this.t * 40) % 360, g = x.createLinearGradient(b.x0, b.y0, b.x1, b.y1);
      // 颜色自己算成 rgba 再给画布：小游戏手机上的画布对“带小数的 hsla()”不一定认，别依赖它
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, B.gold ? hsla2rgba(40 + 10 * Math.sin((sh + i * 60) / 57), 92, 60 + 12 * Math.sin((sh + i * 90) / 40), 0.13) : hsla2rgba(sh + i * 60, 95, 72, 0.08)); x.fillStyle = g; x.fillRect(b.x0, b.y0, bw, bh); }
    if (this.hasSmear){ if (this.smDirty && this.t - (this.smT || 0) > 0.09) this.composeSmear(); if (this.smr) x.drawImage(this.smr, 0, 0, this.w, this.h); }
    x.drawImage(this.crv, 0, 0, this.w, this.h);
    // 手指按着的地方，袋子被拽出一圈放射状的褶
    x.lineCap = 'round';
    for (const f of live){ if (f.fx == null || f.p < 0.05 || !f.wr) continue; const X = this.cx + f.fx * R, Y = this.sy0(f.fx, f.fy), r0 = f.rf * R * 0.6;
      for (const w of f.wr){ const l = r0 + w.l * R * 0.5 * f.p, ca = Math.cos(w.a), sa = Math.sin(w.a), mx = X + ca * (r0 + l) / 2 - sa * w.b * l * 0.3, my = Y + sa * (r0 + l) / 2 + ca * w.b * l * 0.3;
        for (const [o, col, lw] of [[1, `rgba(60,50,60,${0.08 * f.p})`, 1.6], [0, `rgba(255,255,255,${(0.25 + 0.4 * B.crease) * f.p})`, 1.1]]){ x.strokeStyle = col; x.lineWidth = lw; x.beginPath(); x.moveTo(X + ca * r0 + o, Y + sa * r0 + o); x.quadraticCurveTo(mx + o, my + o, X + ca * l + o, Y + sa * l + o); x.stroke(); } } }
    if (B.bubbles) for (const u of this.bub){ x.save(); x.translate(u.x, u.y);
      if (u.p){ x.rotate(u.rot); x.fillStyle = 'rgba(255,255,255,.16)'; x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = 1; x.beginPath(); for (let i = 0; i < 7; i++){ const a = i / 7 * TAU, q = u.r * (i % 2 ? 0.45 : 0.85); i ? x.lineTo(Math.cos(a) * q, Math.sin(a) * q) : x.moveTo(Math.cos(a) * q, Math.sin(a) * q); } x.closePath(); x.fill(); x.stroke(); }
      else { x.fillStyle = 'rgba(255,255,255,.12)'; x.beginPath(); x.arc(0, 0, u.r, 0, TAU); x.fill(); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 1; x.stroke();
        x.strokeStyle = 'rgba(80,80,100,.12)'; x.beginPath(); x.arc(0.6, 0.8, u.r, 0.2, 1.9); x.stroke(); x.fillStyle = 'rgba(255,255,255,.85)'; x.beginPath(); x.ellipse(-u.r * 0.35, -u.r * 0.38, u.r * 0.22, u.r * 0.12, -0.7, 0, TAU); x.fill(); } x.restore(); }
    // 袋子的反光和封口
    x.save(); x.translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2); x.rotate(-0.55);
    for (const [o, wd, al] of [[-0.55, 0.32, 1], [0.2, 0.12, 0.7], [0.62, 0.22, 0.5]]){ const X0 = o * bw, g = x.createLinearGradient(X0 - wd * R, 0, X0 + wd * R, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${B.hi * 0.34 * al})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(X0 - wd * R, -bh * 1.2, wd * R * 2, bh * 2.4); }
    x.restore();
    for (const [y0, hh] of [[b.y0, 13], [b.y1 - 11, 11]]){ x.fillStyle = 'rgba(255,255,255,.34)'; x.fillRect(b.x0, y0, bw, hh); x.fillStyle = 'rgba(120,120,140,.1)'; for (let X = b.x0 + 2; X < b.x1; X += 3) x.fillRect(X, y0 + 1, 1, hh - 2); } });
    x.save(); if (this.dark) x.globalAlpha = 0.3; this.bagPath(x, b); x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.85)'; x.stroke(); x.lineWidth = 1; x.strokeStyle = 'rgba(40,40,60,.1)'; x.stroke();
    x.fillStyle = 'rgba(255,255,255,.9)'; x.beginPath(); x.roundRect((b.x0 + b.x1) / 2 - 15, b.y0 + 3, 30, 7, 3.5); x.fill(); x.restore(); }

  // ---------- 拉丝：黏的芯（糯米、麦芽糖）被手指拖开时，中间扯出几根丝，扯太长就“啵”地断开缩回去 ----------
  updateStrings(dt, F){ const d = this.d, S = d.core.string; for (let i = this.snaps.length - 1; i >= 0; i--){ this.snaps[i].t += dt / 0.22; if (this.snaps[i].t >= 1) this.snaps.splice(i, 1); }
    for (const f of F){ if (!S || !f.contact || f.g.knead || f.g.flat || f.fx == null){ if (f.anc && f.anc.on && !f.contact) this.snapStr(f); f.anc = null; continue; }
      if (!f.anc) f.anc = { x: f.fx, y: f.fy, on: false, sd: Array.from({ length: 4 }, () => [(Math.random() - 0.5) * 2, (Math.random() - 0.5) * 2, 0.6 + Math.random() * 0.8]) };
      const L = Math.hypot(f.fx - f.anc.x, f.fy - f.anc.y), maxL = 0.35 + S * 0.55; f.anc.on = L > f.rf * 1.1;
      if (L > maxL){ this.snapStr(f); f.anc = { x: f.fx - (f.fx - f.anc.x) / L * f.rf * 0.6, y: f.fy - (f.fy - f.anc.y) / L * f.rf * 0.6, on: false, sd: f.anc.sd }; } } }
  snapStr(f){ const a = f.anc; this.snaps.push({ ax: a.x, ay: a.y, fx: f.fx, fy: f.fy, rf: f.rf, sd: a.sd, t: 0 }); Snd.snapStr(); buzz(6); }
  drawStrings(x){ const d = this.d; if (!d || !d.core.string) return; const R = this.R, col = d.def.dough || '252,249,242', live = [];
    for (const f of this.fingers.values()){ if (f.sub) live.push(...f.sub); else live.push(f); }
    const dk = col.split(',').map(v => Math.round(+v * 0.93)).join(','), strand = (ax, ay, bx, by, rf, sd, th) => { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      for (const [o1, o2, w] of sd){ const sx = ax + nx * o1 * rf * 0.5, sy = ay + ny * o1 * rf * 0.5, ex = bx + nx * o2 * rf * 0.3, ey = by + ny * o2 * rf * 0.3, mx = (sx + ex) / 2 + nx * (o1 - o2) * rf * 0.25, my = (sy + ey) / 2 + ny * (o1 - o2) * rf * 0.25;
        const P = v => [this.cx + v[0] * R, this.sy(v[0], v[1])], [Sx, Sy] = P([sx, sy]), [Ex, Ey] = P([ex, ey]), [Mx, My] = P([mx, my]);
        x.strokeStyle = 'rgba(60,40,60,.16)'; x.lineWidth = Math.max(1, th * w * 1.25); x.beginPath(); x.moveTo(Sx + 2, Sy + 3); x.quadraticCurveTo(Mx + 2, My + 5, Ex + 2, Ey + 3); x.stroke();
        x.strokeStyle = `rgb(${dk})`; x.lineWidth = Math.max(0.9, th * w); x.beginPath(); x.moveTo(Sx, Sy); x.quadraticCurveTo(Mx, My, Ex, Ey); x.stroke();
        x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = Math.max(0.4, th * w * 0.35); x.beginPath(); x.moveTo(Sx - 0.6, Sy - 0.8); x.quadraticCurveTo(Mx - 0.6, My - 0.8, Ex - 0.6, Ey - 0.8); x.stroke(); } };
    x.save(); x.lineCap = 'round';
    for (const f of live){ const a = f.anc; if (!a || !a.on) continue; const L = Math.hypot(f.fx - a.x, f.fy - a.y), th = Math.max(1.2, 9 * Math.pow(Math.max(0, 1 - L / (0.35 + d.core.string * 0.55)), 0.8)) * (R / 160);
      strand(a.x, a.y, f.fx, f.fy, f.rf, a.sd, th); }
    for (const s of this.snaps){ const e = 1 - Math.pow(1 - s.t, 2), mx = (s.ax + s.fx) / 2, my = (s.ay + s.fy) / 2, th = (1 - s.t) * 2.4 * (R / 160);
      strand(s.ax, s.ay, s.ax + (mx - s.ax) * (1 - e), s.ay + (my - s.ay) * (1 - e), s.rf, s.sd, th); strand(s.fx + (mx - s.fx) * (1 - e), s.fy + (my - s.fy) * (1 - e), s.fx, s.fy, s.rf, s.sd, th); }
    x.restore(); }
  area(){ const d = this.d, MK = d.MK; let a = 0; for (let q = 0; q < MK.length; q++) a += d.J[MK[q]]; return MK.length ? a / MK.length : 1; }
  say(text, size){ if (this.quiet) return; const f = [...this.fingers.values()][0] || { x: this.cx, y: this.cy };
    this.texts.push({ text, x: f.x + (Math.random() - 0.5) * 30, y: f.y - 56, size, life: 1 }); this.lastSay = this.t; }
  // 截一张现在的样子做分享海报：画完马上读，不然 WebGL 画布会被清空
  snapshot(size = 720){ if (!this.d) return null; this.draw(); const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
    const crop = Math.min(this.w, this.h, this.R * 3.3), x0 = this.cx - crop / 2, y0 = Math.max(0, this.cy - crop / 2), sg = this.glc.width / this.w;
    g.drawImage(this.glc, x0 * sg, y0 * sg, crop * sg, crop * sg, 0, 0, size, size); g.drawImage(this.fx, x0 * this.dpr, y0 * this.dpr, crop * this.dpr, crop * this.dpr, 0, 0, size, size); return c; }
  sprite(x, y, s, rot, sc, alpha){ const c = this.fxx; c.save(); c.globalAlpha = alpha * (this.dark ? 0.32 : 1); c.translate(x, y); c.rotate(rot); c.scale(sc, sc); c.drawImage(s.cv, -s.cx, -s.cy); c.restore(); }
  draw(){ if (!this.d) return; const d = this.d, sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake, F = [...this.fingers.values()], R = this.R;
    const live = []; for (const f of F){ if (f.sub) live.push(...f.sub); else live.push(f); }
    this.view.render(d, this.cx + sx, this.cy + sy, R, live, this.reuse);
    const x = this.fxx, dpr = this.dpr, k = R / PX, dk = this.dark;
    if (this.reuse){ this.fxNew = false; return; }
    let ink = dk || this.rw || this.replay || this.table.length || d.flakes.length || this.mists.length || this.absorb.length || this.falling.length || this.flashes.length || this.parts.length || this.ripples.length || this.texts.length || this.snaps.length || this.combo >= 5 || this.bagId !== 'none' || (!this.lite && this.dust && this.dustInk);
    if (!ink) for (const f of live) if (!f.contact || f.g.pinch || (d.core.string && f.anc)){ ink = true; break; }
    if (!ink){ if (this.fxInk){ x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.fx.width, this.fx.height); this.fxInk = false; this.fxNew = true; } else this.fxNew = false; return; }
    this.fxInk = true; this.fxNew = true;
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, this.w, this.h);
    if (dk){ const gw = this.def.glow, cy = this.cy - R * 0.12, rg = x.createRadialGradient(this.cx, cy, R * 0.5, this.cx, cy, R * 1.9); rg.addColorStop(0, `rgba(${gw},.2)`); rg.addColorStop(0.5, `rgba(${gw},.07)`); rg.addColorStop(1, `rgba(${gw},0)`);
      x.save(); x.globalCompositeOperation = 'lighter'; x.fillStyle = rg; x.fillRect(0, 0, this.w, this.h); x.restore(); x.globalAlpha = 0.3; }
    if (this.dust && !this.lite && this.dustInk) x.drawImage(this.dust, 0, 0, this.w, this.h);
    for (const t of this.table) this.sprite(t.x, t.y, t.s, t.rot, k, 1);
    for (const fl of d.flakes){ const [ux, uy] = d.flakePos(fl), lift = Math.min(1, fl.t * 6);
      this.sprite(this.cx + sx + ux * R, this.sy(ux, uy) + sy - lift * 1.5, fl.s, fl.rot, k * (1 + 0.06 * lift), this.rw ? 1 - this.rw.heal : 1); }
    if (this.mists.length){ x.globalAlpha = 1; this.drawMist(x); if (dk) x.globalAlpha = 0.3; }
    for (const a of this.absorb){ const e = a.t * a.t, tx = a.f.x, ty = a.f.y; this.sprite(a.x0 + (tx - a.x0) * e, a.y0 + (ty - a.y0) * e, a.s, a.rot + a.t * 2, k * (1 - 0.45 * a.t), 1 - a.t * 0.6); }
    x.globalAlpha = 1;
    for (const f of this.falling){ const e = 1 - Math.pow(1 - f.t, 2), hx = f.x0 + (f.x1 - f.x0) * e, hy = f.y0 + (f.y1 - f.y0) * e - Math.sin(Math.PI * f.t) * f.h;
      this.sprite(hx, hy, f.s, f.rot, k * (1 + Math.sin(Math.PI * f.t) * 0.25), 1); }
    x.lineJoin = 'round';
    for (const fl of this.flashes){ const c = fl.c, ax = d.P[2 * c.k] - d.P0[2 * c.k], ay = d.P[2 * c.k + 1] - d.P0[2 * c.k + 1];
      x.globalAlpha = Math.min(1, fl.life / 0.32) * 0.9; x.strokeStyle = '#fff'; x.lineWidth = c.lv ? 1.4 : 2; x.beginPath();
      c.poly.forEach((p, i) => { const X = this.cx + sx + (p[0] + ax) * R, Y = this.sy(p[0] + ax, p[1] + ay) + sy; i ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath(); x.stroke(); }
    if (dk){ x.save(); x.globalCompositeOperation = 'lighter'; }
    for (const q of this.parts){ x.globalAlpha = Math.min(1, q.life * 3) * (dk && !q.goo ? 0.35 : 1); x.fillStyle = `rgb(${q.col})`; x.save(); x.translate(q.x, q.y - q.z); x.rotate(q.rot);
      if (q.goo){ const vx = q.vx, vy = q.vy - q.vz, sp = Math.hypot(vx, vy) + 1, r = q.s * 0.5, tl = Math.min(r * 4.5, r * (0.5 + sp / 150)); x.rotate(Math.atan2(vy, vx));
        x.beginPath(); x.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); x.quadraticCurveTo(-tl * 0.45, r * 0.55, -tl, 0); x.quadraticCurveTo(-tl * 0.45, -r * 0.55, 0, -r); x.closePath(); x.fill();   // 水滴：头是圆的，尾巴顺着飞行方向拖出去收成尖
        if (!dk && r > 1.3){ x.strokeStyle = `rgba(${shadeOf(q.col)},.4)`; x.lineWidth = 0.8; x.stroke(); }
        x.fillStyle = 'rgba(255,255,255,.75)'; x.beginPath(); x.ellipse(r * 0.28, -r * 0.34, r * 0.36, r * 0.19, 0, 0, TAU); x.fill(); }
      else if (q.star){ x.beginPath(); for (let i = 0; i < 8; i++){ const a = i / 8 * TAU, rr = i % 2 ? q.s * 0.4 : q.s; i ? x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : x.moveTo(rr, 0); } x.closePath(); x.fill(); }
      else x.fillRect(-q.s / 2, -q.s * 0.35, q.s, q.s * 0.7); x.restore(); }
    if (dk) x.restore();
    for (const r of this.ripples){ x.globalAlpha = (1 - r.t) * 0.55; x.strokeStyle = '#fff'; x.lineWidth = 2.5 * (1 - r.t) + 0.5; x.beginPath(); x.arc(r.x, r.y, r.r * (0.6 + r.t * 1.1), 0, TAU); x.stroke(); }
    x.globalAlpha = 1;
    this.drawStrings(x); this.safeBag(x, live);
    for (const f of live){ if (f.contact && !f.g.pinch) continue; const r = (f.rf || 0.2) * R, X = this.cx + f.fx * R, Y = this.sy0(f.fx, f.fy);
      x.strokeStyle = f.g.pinch ? 'rgba(29,29,31,.35)' : 'rgba(29,29,31,.25)'; x.lineWidth = 1.5; x.beginPath(); x.arc(X, Y, r, 0, TAU); x.stroke(); }
    if (this.combo >= 5 && this.cx0 != null && !this.quiet){ const age = this.t - this.comboT, al = Math.max(0, 1 - Math.max(0, age - 0.35) / 0.4), pop = 1 + Math.max(0, 0.18 - age) * 2.2, sz = 20 + Math.min(22, this.combo * 0.35);
      x.save(); x.globalAlpha = al; x.translate(Math.min(this.w - 50, Math.max(50, this.cx0 + 44)), Math.max(70, this.cy0 - 70)); x.scale(pop, pop); x.rotate(-0.08);
      x.font = `900 ${sz}px "Nunito","Noto Sans SC",sans-serif`; x.textAlign = 'center'; x.lineWidth = 5; x.strokeStyle = 'rgba(255,255,255,.95)'; x.strokeText('×' + this.combo, 0, 0);
      x.fillStyle = this.combo >= 50 ? '#ff3d71' : this.combo >= 25 ? '#ff8a00' : '#1d1d1f'; x.fillText('×' + this.combo, 0, 0); x.restore(); }
    for (const t of this.texts){ x.save(); x.globalAlpha = Math.min(1, t.life * 1.8); x.translate(t.x, t.y); const s = 1 + (1 - t.life) * 0.12; x.scale(s, s);
      x.font = `900 ${t.size}px "Nunito","Noto Sans SC",sans-serif`; x.textAlign = 'center'; x.shadowColor = 'rgba(255,255,255,.9)'; x.shadowBlur = 12;
      if (dk){ x.shadowColor = `rgba(${this.def.glow},.9)`; x.fillStyle = '#eaf4ff'; } else x.fillStyle = '#1d1d1f'; x.fillText(t.text, 0, 0); x.restore(); } }
}

// 换下一颗时把上一颗的大贴图扔掉（小游戏内存小）
function forget(id){ bodyCache.delete(id); bodyPix.delete(id); }
// 做捏捏的预览图换一次配方就是一个新 id：用完就把货架缩略图缓存里的这张扔掉，免得手机内存一点点涨
function forgetThumb(id){ thumbCache.delete(id); }
// 捏捏等级：捏完一颗攒经验，升级送捏币、解锁新款 / 袋子 / 特效、换称号（网页版和小游戏共用这一套）
const GOLDS = ['255,206,72', '255,226,128', '232,170,40'];
const LV = {
  need: n => 120 + 110 * (n - 1),   // 从 n 级升到 n+1 级要的经验：一颗大约 50 经验，捏 2～3 颗到 Lv.2，约 100 颗到 Lv.10
  of(xp){ xp = Math.max(0, xp | 0); let lv = 1; while (xp >= LV.need(lv) && lv < 99){ xp -= LV.need(lv); lv++; } return { lv, cur: xp, need: LV.need(lv), pct: xp / LV.need(lv) }; },
  TITLES: [[1, '捏捏新手'], [3, '捏捏学徒'], [5, '酥皮能手'], [7, '爆浆达人'], [10, '脆皮大师'], [15, '捏捏宗师']],
  title(lv){ let t = ''; for (const [k, s] of LV.TITLES) if (lv >= k) t = s; return t; },
  PERKS: [[3, 'gold', '金色碎屑', '捏碎的渣里混着金色的'], [6, 'bag', '金箔袋', '新袋子，哗啦哗啦闪金光'], [9, 'big', '连击烟花', '连击时炸开一大朵']],
  perks(lv){ const p = {}; for (const [k, id] of LV.PERKS) if (lv >= k) p[id] = true; return p; },
  coins: lv => Math.min(80, 10 + 5 * lv),   // 升到 lv 级送的捏币
  // 捏完一颗得的经验：捏完 20，爆浆 +10，捏碎的块数最多 +20，连击 25/50/100 各 +5/10/15，第一次捏这款 +10；倒放复原后重捏的减半
  gain(st, o = {}){ const x = 20 + (st.popped ? 10 : 0) + Math.min(20, ((st.crushes | 0) / 8) | 0) + (st.combo >= 100 ? 15 : st.combo >= 50 ? 10 : st.combo >= 25 ? 5 : 0) + (o.first ? 10 : 0);
    return o.again ? Math.round(x / 2) : x; },
  // 升到 lv 级拿到的东西
  rewards(lv, items){ const t = LV.TITLES.find(q => q[0] === lv); return { lv, coins: LV.coins(lv), items: (items || []).filter(d => d.lv === lv), perks: LV.PERKS.filter(p => p[0] === lv), title: t ? t[1] : '' }; },
  // 加经验：S.xp 加上，返回这次升了几级、一共拿到什么（没升级时 to === from）
  add(S, x, items){ const a = LV.of(S.xp).lv; S.xp = (S.xp | 0) + x; const b = LV.of(S.xp).lv, out = { x, from: a, to: b, coins: 0, items: [], perks: [], title: '' };
    for (let l = a + 1; l <= b; l++){ const r = LV.rewards(l, items); out.coins += r.coins; out.items.push(...r.items); out.perks.push(...r.perks); if (r.title) out.title = r.title; }
    return out; },
  // 老玩家第一次见到等级：按以前捏过的颗数补经验，不用从 1 级重来
  init(S){ if (typeof S.xp !== 'number' || !isFinite(S.xp) || S.xp < 0) S.xp = Math.min(1500, (S.played | 0) * 40); }
};

window.CP = { veilDef, LV, Stage, Dough, Snd, drawThumb, thumb, bodyCanvas, forget, forgetThumb, CAN, MAT, GEST, CORE, MAT_CORE, FILL, BAGS, MIX, mixOf, rng, hash, buzz };
})();
