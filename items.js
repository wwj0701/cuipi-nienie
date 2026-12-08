// 货品：每颗捏捏 = 轮廓 + 彩色蜡壳图案(paint) + 材质(mat) + 壳的硬度(wax)/碎块大小(crack)/音高(pitch) + 里面面团的颜色(dough)
(function(){
const TAU = Math.PI * 2;
const circ = (x, y, cx, cy, r) => (x - cx) ** 2 + (y - cy) ** 2 < r * r;
const ell = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
const tri = (x, y, a, b, c) => { const s = (p, q, r) => (p[0] - r[0]) * (q[1] - r[1]) - (q[0] - r[0]) * (p[1] - r[1]);
  const d1 = s([x, y], a, b), d2 = s([x, y], b, c), d3 = s([x, y], c, a); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
const rrect = (x, y, x0, y0, x1, y1, r) => { const cx = Math.max(x0 + r, Math.min(x, x1 - r)), cy = Math.max(y0 + r, Math.min(y, y1 - r));
  return x >= x0 && x <= x1 && y >= y0 && y <= y1 && (x - cx) ** 2 + (y - cy) ** 2 <= r * r; };
const starR = a => 0.5 + 0.5 * Math.pow(0.5 + 0.5 * Math.cos(5 * (a + Math.PI / 2)), 1.4);
const inStar = (x, y, cx, cy, s) => { const dx = x - cx, dy = y - cy; return Math.hypot(dx, dy) < starR(Math.atan2(dy, dx)) * s; };

// 红薯：两头尖、中间鼓的一根，有点弯，表面疙疙瘩瘩；一头钝一头尖（尖的那头带根须）
const YAM = (len, thick, bend, rot, sd) => ({ len, thick, bend, rot, sd });
const yamIn = o => { const ca = Math.cos(o.rot), sa = Math.sin(o.rot);
  return (x, y) => { const u = x * ca + y * sa, v = -x * sa + y * ca, t = u / o.len; if (t <= -1 || t >= 1) return false;
    const prof = o.thick * Math.pow(1 - t * t, t < 0 ? 0.78 : 0.42) * (1 + 0.05 * Math.sin(t * 7 + o.sd) + 0.035 * Math.sin(t * 16 + o.sd * 2.3));
    return Math.abs(v - o.bend * (t * t - 0.3)) < prof; }; };

// 蛋形：上窄下宽（tp 越大越尖）
const eggIn = (cx, cy, rx, ry, rot = 0, tp = 0.14) => { const ca = Math.cos(rot), sa = Math.sin(rot);
  return (x, y) => { const u = (x - cx) * ca + (y - cy) * sa, v = -(x - cx) * sa + (y - cy) * ca, k = rx * (1 + tp * v / ry); return (u / k) ** 2 + (v / ry) ** 2 < 1; }; };
// 不规则的一坨（石头、煎蛋、泥块）：圆的边上叠几层起伏
const blobIn = (cx, cy, r0, a, sd, sx = 1, sy = 1) => (x, y) => { const dx = (x - cx) / sx, dy = (y - cy) / sy, t = Math.atan2(dy, dx);
  return Math.hypot(dx, dy) < r0 * (1 + a * (0.5 * Math.sin(3 * t + sd) + 0.3 * Math.sin(5 * t + sd * 1.7) + 0.2 * Math.sin(8 * t + sd * 2.3))); };
// 月牙（可颂）：沿一段圆弧的“脊”，中间粗两头尖
const crescentIn = (cx, cy, rr, a0, a1, w0) => (x, y) => { const a = Math.atan2(y - cy, x - cx); if (a < a0 || a > a1) return false; const s = (a - a0) / (a1 - a0);
  return Math.abs(Math.hypot(x - cx, y - cy) - rr) < w0 * Math.pow(1 - (2 * s - 1) ** 2, 0.7) + 0.05; };
// 一根小棍（签子、雪糕棍）：到线段的距离
const seg = (x, y, x0, y0, x1, y1, w) => { const dx = x1 - x0, dy = y1 - y0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - x0 - dx * t, y - y0 - dy * t) < w; };

// 沿着轮廓描一圈（从中心往外二分找边）：给画切面、果皮一圈用
const outline = (inside, cx, cy, n = 120) => { const pts = []; for (let i = 0; i < n; i++){ const a = i / n * TAU, ca = Math.cos(a), sa = Math.sin(a); let lo = 0, hi = 1.5;
  for (let k = 0; k < 18; k++){ const m = (lo + hi) / 2; if (inside(cx + ca * m, cy + sa * m)) lo = m; else hi = m; } pts.push([ca, sa, lo]); } return pts; };
const shapePath = (c, R, pts, cx, cy, inset = 0) => { c.beginPath(); pts.forEach(([ca, sa, q], i) => { const x = (cx + ca * (q - inset)) * R, y = (cy + sa * (q - inset)) * R; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); };
// 一角奶酪（扇形）的有向距离：里面是负的
const SEC = { ax: -0.86, ay: 0.66, r: 1.66, a0: -0.98, a1: -0.1 };
const sectorD = (x, y) => { const dx = x - SEC.ax, dy = y - SEC.ay, q = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
  const sd = b => { const ex = Math.cos(b), ey = Math.sin(b), t = Math.max(0, Math.min(SEC.r, dx * ex + dy * ey)); return Math.hypot(dx - ex * t, dy - ey * t); }, de = Math.min(sd(SEC.a0), sd(SEC.a1));
  if (a >= SEC.a0 && a <= SEC.a1) return q <= SEC.r ? -Math.min(de, SEC.r - q) : q - SEC.r; return de; };

const H = {
  base(c, R, stops, ox = -0.3, oy = -0.4, rr = 1.6){ const g = c.createRadialGradient(ox * R, oy * R, 0, 0, 0, rr * R);
    stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s)); c.fillStyle = g; c.fillRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R); },
  dot(c, x, y, r, col){ c.fillStyle = col; c.beginPath(); c.arc(x, y, Math.max(0.3, r), 0, TAU); c.fill(); },
  el(c, R, x, y, rx, ry, col, rot = 0){ c.fillStyle = col; c.beginPath(); c.ellipse(x * R, y * R, rx * R, ry * R, rot, 0, TAU); c.fill(); },
  soft(c, x, y, rad, rgb, a){ const g = c.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill(); },
  eyes(c, R, y, gap, r = 0.07){ if (H.noFace) return; for (const s of [-1, 1]){ H.dot(c, s * gap * R, y * R, r * R, '#2b1f1f'); H.dot(c, (s * gap - r * 0.3) * R, (y - r * 0.35) * R, r * 0.36 * R, '#fff'); } },
  ovalEyes(c, R, y, gap, rx = 0.07, ry = 0.095){ if (H.noFace) return; for (const s of [-1, 1]){ H.el(c, R, s * gap, y, rx, ry, '#2b1f1f'); H.el(c, R, s * gap - rx * 0.3, y - ry * 0.4, rx * 0.4, ry * 0.32, '#fff'); } },
  cheeks(c, R, y, gap, col = '255,120,140', a = 0.5){ if (H.noFace) return; for (const s of [-1, 1]) H.soft(c, s * gap * R, y * R, 0.15 * R, col, a); },
  mouth(c, R, y, w = 0.08, col = '#5a3434'){ if (H.noFace) return; c.strokeStyle = col; c.lineWidth = 0.024 * R; c.lineCap = 'round'; c.beginPath();
    c.arc(-w / 2 * R, y * R, w / 2 * R, 0.1, Math.PI - 0.1); c.arc(w / 2 * R, y * R, w / 2 * R, 0.1, Math.PI - 0.1); c.stroke(); },
  smile(c, R, y, w = 0.14, col = '#5a3434'){ if (H.noFace) return; c.strokeStyle = col; c.lineWidth = 0.026 * R; c.lineCap = 'round'; c.beginPath(); c.arc(0, (y - w * 0.6) * R, w * R, 0.35, Math.PI - 0.35); c.stroke(); },
  star(c, x, y, r, col){ c.fillStyle = col; c.beginPath(); for (let i = 0; i < 10; i++){ const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.45 : r;
    i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); },
  speck(c, R, r, n, cols, s0, s1, sp = 1.1){ for (let i = 0; i < n; i++) H.dot(c, (r() * 2 - 1) * sp * R, (r() * 2 - 1) * sp * R, (s0 + r() * (s1 - s0)) * R, cols[(r() * cols.length) | 0]); },
  sprinkles(c, R, r, n, cols, sp = 0.8){ for (let i = 0; i < n; i++){ c.save(); c.translate((r() * 2 - 1) * sp * R, (r() * 2 - 1) * sp * R); c.rotate(r() * TAU); c.fillStyle = cols[(r() * cols.length) | 0];
    c.beginPath(); c.roundRect(-0.04 * R, -0.012 * R, 0.08 * R, 0.024 * R, 0.012 * R); c.fill(); c.restore(); } },
  poly(c, R, pts, col){ c.fillStyle = col; c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R)); c.closePath(); c.fill(); },
  // 薯皮：顺着长的方向有一道道细纹和斑驳，横着有一个个小芽眼，两头颜色深，沾一点土
  // k = { light, mid, dark, deep, blot:[...], dust, char, syrup }
  yamSkin(c, R, r, o, k){ const L = o.len * R, T = o.thick * R, mid = (u) => o.bend * ((u / o.len) ** 2 - 0.3) * R;
    c.save(); c.rotate(o.rot); c.fillStyle = k.mid; c.fillRect(-1.6 * R, -1.6 * R, 3.2 * R, 3.2 * R);
    const g = c.createLinearGradient(0, -T * 1.1, 0, T * 1.1); g.addColorStop(0, k.dark); g.addColorStop(0.28, k.light); g.addColorStop(0.6, k.mid); g.addColorStop(1, k.deep);
    c.globalAlpha = 0.7; c.fillStyle = g; c.fillRect(-1.6 * R, -1.6 * R, 3.2 * R, 3.2 * R); c.globalAlpha = 1;
    // 大块斑驳：拉长的椭圆，颜色深浅不一
    for (let i = 0; i < 70; i++){ const u = (r() * 2 - 1) * L, v = mid(u / R) + (r() * 2 - 1) * T * 0.9; c.fillStyle = k.blot[(r() * k.blot.length) | 0];
      c.globalAlpha = 0.08 + r() * 0.16; c.beginPath(); c.ellipse(u, v, (0.06 + r() * 0.2) * R, (0.02 + r() * 0.06) * R, (r() - 0.5) * 0.25, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    // 两头：颜色更深，尖的那头还有几根须
    for (const s of [-1, 1]){ const u = s * L * 0.9; H.soft(c, u, mid(u / R), (s < 0 ? 0.32 : 0.26) * R, k.tip || '52,14,22', 0.6); }
    c.lineCap = 'round'; c.strokeStyle = 'rgba(70,30,30,.55)'; c.lineWidth = 0.008 * R;
    for (let i = 0; i < 4; i++){ const u0 = -L * (0.93 + r() * 0.04), v0 = mid(u0 / R) + (r() - 0.5) * 0.04 * R; c.beginPath(); c.moveTo(u0, v0); c.quadraticCurveTo(u0 - 0.06 * R, v0 + (r() - 0.5) * 0.1 * R, u0 - (0.08 + r() * 0.08) * R, v0 + (r() - 0.5) * 0.16 * R); c.stroke(); }
    // 顺长方向的细纹（深一道浅一道）
    for (let i = 0; i < 46; i++){ const u0 = (r() * 2 - 1) * L * 0.9, l = (0.15 + r() * 0.5) * R, v0 = (r() * 2 - 1) * T * 0.85, dk = r() < 0.6;
      c.strokeStyle = dk ? 'rgba(45,10,18,.13)' : 'rgba(255,190,190,.08)'; c.lineWidth = (0.004 + r() * 0.006) * R; c.beginPath();
      for (let j = 0; j <= 8; j++){ const u = u0 + l * j / 8, v = mid(u / R) + v0 * (1 - 0.3 * (u / L) ** 2) + Math.sin(j + i) * 0.006 * R; j ? c.lineTo(u, v) : c.moveTo(u, v); } c.stroke(); }
    // 芽眼：零零散散的一小道弯弯的凹痕，方向不齐
    for (let i = 0; i < 24; i++){ const u = (r() * 2 - 1) * L * 0.85, v = mid(u / R) + (r() * 2 - 1) * T * 0.75, l = (0.012 + r() * 0.022) * R, a = (r() - 0.5) * 0.9, ca = Math.sin(a) * l, sa = Math.cos(a) * l, bw = (r() - 0.5) * 0.02 * R;
      c.strokeStyle = `rgba(40,10,16,${0.18 + r() * 0.16})`; c.lineWidth = (0.005 + r() * 0.004) * R; c.beginPath(); c.moveTo(u - ca, v - sa); c.quadraticCurveTo(u + bw, v, u + ca, v + sa); c.stroke(); }
    // 一点土
    for (let i = 0; i < 160; i++){ const u = (r() * 2 - 1) * L, v = mid(u / R) + (r() * 2 - 1) * T; H.dot(c, u, v, (0.002 + r() * 0.006) * R, k.dust || 'rgba(200,160,120,.28)'); }
    // 烤过的：一块块焦斑
    if (k.char) for (let i = 0; i < k.char; i++){ const u = (r() * 2 - 1) * L * 0.8, v = mid(u / R) + (r() * 2 - 1) * T * 0.6, rr = (0.04 + r() * 0.09) * R;
      H.soft(c, u, v, rr * 1.7, '40,16,10', 0.3); for (let j = 0; j < 5; j++) H.soft(c, u + (r() - 0.5) * rr * 1.4, v + (r() - 0.5) * rr * 0.8, rr * (0.35 + r() * 0.4), '28,10,6', 0.45); }
    // 流糖：皮上渗出来的一滩滩焦糖，亮亮的
    if (k.syrup) for (let i = 0; i < k.syrup; i++){ const u = (r() * 2 - 1) * L * 0.75, v = mid(u / R) + (r() * 2 - 1) * T * 0.55, rr = (0.035 + r() * 0.07) * R;
      const blob = (k2) => { c.beginPath(); for (let j = 0; j <= 14; j++){ const a = j / 14 * TAU, q = rr * k2 * (1 + 0.28 * Math.sin(a * 3 + i) + 0.12 * Math.sin(a * 5 + i * 2)); const x = u + Math.cos(a) * q * 1.6, y = v + Math.sin(a) * q * 0.75 + Math.max(0, Math.sin(a)) * q * 0.5; j ? c.lineTo(x, y) : c.moveTo(x, y); } c.closePath(); };
      c.fillStyle = 'rgba(90,34,8,.35)'; blob(1.12); c.fill();
      const gg = c.createLinearGradient(u, v - rr, u, v + rr * 1.2); gg.addColorStop(0, 'rgba(240,160,60,.8)'); gg.addColorStop(0.5, 'rgba(206,108,22,.78)'); gg.addColorStop(1, 'rgba(160,66,10,.8)'); c.fillStyle = gg; blob(1); c.fill();
      c.strokeStyle = 'rgba(255,236,200,.7)'; c.lineWidth = 0.008 * R; c.beginPath(); c.moveTo(u - rr * 0.9, v - rr * 0.25); c.quadraticCurveTo(u - rr * 0.3, v - rr * 0.6, u + rr * 0.4, v - rr * 0.45); c.stroke(); }
    c.restore(); },
  // 细密的颗粒：带随机透明度的小点（石头、面包皮、糖粒、蛋壳上的小斑点）
  grain(c, R, r, n, cols, s0, s1, sp = 1.1, a0 = 0.15, a1 = 0.5){ for (let i = 0; i < n; i++){ c.globalAlpha = a0 + r() * (a1 - a0); H.dot(c, (r() * 2 - 1) * sp * R, (r() * 2 - 1) * sp * R, (s0 + r() * (s1 - s0)) * R, cols[(r() * cols.length) | 0]); } c.globalAlpha = 1; },
  // 大片斑驳：一堆柔边色块，颜色深浅不匀才像真东西
  mottle(c, R, r, n, cols, s0, s1, a, sp = 1.1){ for (let i = 0; i < n; i++) H.soft(c, (r() * 2 - 1) * sp * R, (r() * 2 - 1) * sp * R, (s0 + r() * (s1 - s0)) * R, cols[(r() * cols.length) | 0], a * (0.4 + r() * 0.6)); },
  // 糖壳/湿亮表面上的一道反光
  glint(c, R, x, y, rx, ry, rot, a = 0.8){ c.save(); c.translate(x * R, y * R); c.rotate(rot); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx * R);
    g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(0.45, `rgba(255,255,255,${a * 0.55})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx * R, 0, TAU); c.fill(); c.restore(); },
  // 一点闪光：中间一个亮点，横竖两道细细的光芒（真的反光，不是画星星）
  sparkle(c, x, y, s, a = 0.9){ H.soft(c, x, y, s * 0.6, '255,255,255', a); c.strokeStyle = `rgba(255,255,255,${a * 0.7})`; c.lineWidth = s * 0.12; c.lineCap = 'round';
    c.beginPath(); c.moveTo(x - s, y); c.lineTo(x + s, y); c.moveTo(x, y - s); c.lineTo(x, y + s); c.stroke(); },
  // 压出来的花纹：右下一道暗、左上一道亮
  emboss(c, R, path, w = 0.018, dark = 'rgba(90,44,10,.5)', light = 'rgba(255,232,180,.55)'){ c.lineWidth = w * R; c.lineCap = 'round'; c.lineJoin = 'round';
    c.save(); c.translate(0.008 * R, 0.01 * R); c.strokeStyle = dark; path(); c.stroke(); c.restore(); c.save(); c.translate(-0.006 * R, -0.008 * R); c.strokeStyle = light; path(); c.stroke(); c.restore(); },
  // 一颗亮亮的珠子（画在壳上做装饰）
  pearl(c, x, y, r, col){ const dk = col.split(',').map(v => Math.round(v * 0.72)).join(',');
    c.fillStyle = 'rgba(60,40,40,.15)'; c.beginPath(); c.arc(x + r * 0.12, y + r * 0.2, r, 0, TAU); c.fill();
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.42, `rgb(${col})`); g.addColorStop(1, `rgb(${dk})`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(x - r * 0.36, y - r * 0.4, r * 0.22, r * 0.14, -0.6, 0, TAU); c.fill(); }
};

const W = '252,250,246';
const ITEMS = [
// ---------- 红薯：这两年最火的那种，紫红的薯皮一捏裂成一块块，橙红的流心从缝里挤出来 ----------
{ id:'yam', name:'流心烤红薯', yam:1, mat:'slime', wax:0.78, crack:1.35, pitch:2600, price:20, soft:5, crisp:5, tint:'#ffe7d9', dough:'255,140,44', core:'paste', fill:{ kind:'yam', amount:0.14 }, sheen:0.2, bump:0.5,
  desc:'这两年最火的那款。紫红色的烤红薯皮，一按“咔”地裂成一大块一大块，橙红的流心从裂缝里鼓出来；一直捏，整根爆浆。',
  inside:yamIn(YAM(1.12, 0.5, 0.09, -0.42, 1.3)),
  paint(c, R, r){ H.yamSkin(c, R, r, YAM(1.12, 0.5, 0.09, -0.42, 1.3), { light:'#b4505c', mid:'#93303f', dark:'#6e2232', deep:'#4f1526', blot:['#5c1a2b', '#a8424c', '#7a3a34', '#c0606a'] }); } },

{ id:'chestnut', name:'板栗黄心薯', yam:1, mat:'dough', wax:0.82, crack:1.25, pitch:2400, price:22, soft:4, crisp:5, tint:'#fff1d8', dough:'255,206,96', core:'clay', fill:{ kind:'chestnut', amount:0.12 }, sheen:0.16, bump:0.55,
  desc:'土黄里透粉的薯皮，里面是金黄的板栗薯泥，泥感芯绵密不粘手；壳碎开一块块黄心，最后挤出一大坨薯泥。',
  inside:yamIn(YAM(1.05, 0.54, -0.07, -0.3, 4.1)),
  paint(c, R, r){ H.yamSkin(c, R, r, YAM(1.05, 0.54, -0.07, -0.3, 4.1), { light:'#d49a82', mid:'#b97a64', dark:'#946050', deep:'#6e4234', blot:['#8a5444', '#d8a890', '#a8705a', '#7a4a3c'], tip:'90,50,36', dust:'rgba(214,180,140,.35)' }); } },

{ id:'ube', name:'紫薯流心', yam:1, mat:'slime', wax:0.72, crack:1.3, pitch:2800, price:22, soft:5, crisp:4, tint:'#efe0f6', dough:'138,62,178', core:'water', fill:{ kind:'ube', amount:0.13 }, sheen:0.22, bump:0.45,
  desc:'紫黑色的薯皮，裂开是亮紫色的水感芯，软到化开；捏到最后爆出一坨紫薯泥，颜色正得发光。',
  inside:yamIn(YAM(1.1, 0.48, 0.1, -0.55, 2.2)),
  paint(c, R, r){ H.yamSkin(c, R, r, YAM(1.1, 0.48, 0.1, -0.55, 2.2), { light:'#7a4a6a', mid:'#55304a', dark:'#3e2036', deep:'#2a1424', blot:['#2e1828', '#8a5a7a', '#5a3a40', '#6e3a5c'], tip:'30,12,24', dust:'rgba(190,160,150,.25)' }); } },

{ id:'candied', name:'糖心烤红薯', yam:1, mat:'crust', wax:0.88, crack:1.4, pitch:2300, price:24, soft:4, crisp:5, tint:'#ffe4cc', dough:'255,126,30', core:'malt', fill:{ kind:'syrup', amount:0.13 }, sheen:0.26, bump:0.5,
  desc:'烤到流糖的那种：皮上一块块焦斑，亮亮的糖蜜渗出来；壳厚，“咔”一声塌下去，芯是麦芽糖一样拉丝，最后爆出一滩焦糖蜜。',
  inside:yamIn(YAM(1.14, 0.5, 0.08, -0.36, 5.7)),
  paint(c, R, r){ H.yamSkin(c, R, r, YAM(1.14, 0.5, 0.08, -0.36, 5.7), { light:'#a24a46', mid:'#80303a', dark:'#5e2028', deep:'#40121c', blot:['#4a1620', '#9a4a40', '#6a3a28', '#b0584e'], char:10, syrup:5 }); } },

// ---------- 新款：小红书上正火的——水果切面、街头小吃、能剥的、萌萌的肉垫（全照真东西做，圆鼓鼓的） ----------
{ id:'lychee', name:'剥壳荔枝', nu:1, mat:'crust', mt:{ peel:0.95, drop:0.6 }, wax:0.9, crack:0.8, pitch:3300, price:22, soft:4, crisp:5, tint:'#ffe4e6', dough:'250,248,240', core:'water', fill:{ kind:'lychee', amount:0.12 }, sheen:0.2, bump:0.7,
  desc:'红红的荔枝壳上全是小鳞片，一按“咔”地裂开，顺着裂口一剥，露出白嫩透亮的果肉；再捏，清甜的果汁一下涌出来。',
  inside:eggIn(0, 0.04, 0.84, 0.9, Math.PI, 0.1),
  paint(c, R, r){ H.base(c, R, ['#d63e4c', '#ac2234', '#701020'], -0.25, -0.35, 1.45);
    H.mottle(c, R, r, 14, ['150,40,30', '200,60,70', '120,70,40'], 0.12, 0.3, 0.35, 0.9);
    // 鳞片：大小不一、挤在一起的小多边形凸起，中间鼓、正中一个小尖；缝里是深红褐色
    const pts = []; for (let t = 0; t < 9000 && pts.length < 900; t++){ const x = (r() * 2 - 1), y = (r() * 2 - 1), s = 0.045 + r() * 0.028; if (pts.some(([px, py, ps]) => (px - x) ** 2 + (py - y) ** 2 < ((ps + s) * 0.6) ** 2)) continue; pts.push([x, y, s]); } pts.sort((a, b) => a[1] - b[1]);
    for (const [x, y, s] of pts){ const tone = r(), hi = tone > 0.97 ? '196,120,90' : tone > 0.55 ? '222,80,90' : '204,58,72', lo = tone > 0.97 ? '140,60,46' : '140,26,42';
      const g = c.createRadialGradient((x - s * 0.25) * R, (y - s * 0.3) * R, 0, x * R, y * R, s * R); g.addColorStop(0, `rgb(${hi})`); g.addColorStop(0.7, `rgb(${lo})`); g.addColorStop(1, 'rgb(96,14,26)'); c.fillStyle = g;
      c.beginPath(); const k = 5 + ((r() * 3) | 0), a0 = r() * TAU; for (let i = 0; i < k; i++){ const a = a0 + (i + (r() - 0.5) * 0.4) / k * TAU, q = s * (0.82 + r() * 0.25) * R; i ? c.lineTo(x * R + Math.cos(a) * q, y * R + Math.sin(a) * q) : c.moveTo(x * R + Math.cos(a) * q, y * R + Math.sin(a) * q); } c.closePath(); c.fill();
      c.fillStyle = 'rgba(56,8,16,.7)'; c.beginPath(); c.moveTo(x * R, (y - s * 0.24) * R); c.lineTo((x + s * 0.11) * R, (y + s * 0.07) * R); c.lineTo((x - s * 0.11) * R, (y + s * 0.07) * R); c.closePath(); c.fill(); }
    H.mottle(c, R, r, 8, ['110,90,40'], 0.15, 0.3, 0.18, 0.8);
    H.soft(c, 0.02 * R, -0.84 * R, 0.16 * R, '70,40,20', 0.7); H.el(c, R, 0.02, -0.86, 0.045, 0.035, '#5a3a1c');
    H.glint(c, R, -0.32, -0.36, 0.28, 0.12, -0.6, 0.25); } },

{ id:'noodle', name:'火鸡面溏心蛋', nu:1, mat:'mochi', wax:0.72, crack:1.0, pitch:2900, price:26, soft:5, crisp:4, tint:'#ffe0d0', dough:'255,226,196', core:'mochi', fill:{ kind:'yolk', amount:0.12 }, sheen:0.34, bump:0.6,
  desc:'刷屏的那一碗：一坨裹着红油的卷卷面，上面卧一颗溏心蛋，火腿片、鱼板、玉米粒堆在边上。面壳一捏咔咔碎，最后溏心蛋黄“噗”地流出来。',
  inside:blobIn(0, 0.03, 0.9, 0.05, 1.7),
  paint(c, R, r){ H.base(c, R, ['#e0642a', '#bf3e18', '#86220e'], -0.25, -0.35, 1.5);
    c.lineCap = 'round'; c.lineJoin = 'round';
    const curl = (x0, y0, a, L, col, w) => { c.strokeStyle = col; c.lineWidth = w * R; c.beginPath(); const n = Math.ceil(L * 160);
      for (let i = 0; i <= n; i++){ const t = i / n, s = t * L, wv = Math.sin(s * 72 + x0 * 9) * 0.02; const x = x0 + Math.cos(a) * s - Math.sin(a) * wv, y = y0 + Math.sin(a) * s + Math.cos(a) * wv; i ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R); } c.stroke(); };
    // 卷卷面：一根根细密的波浪，从下到上三层，越上面越亮
    const lay = [['#8a2410', '#a3301a'], ['#c8481c', '#d65a24'], ['#e8783a', '#f29452']];
    for (let L = 0; L < 3; L++) for (let i = 0; i < 64; i++){ const a0 = r() * TAU, q = Math.sqrt(r()) * 0.86, x0 = Math.cos(a0) * q, y0 = Math.sin(a0) * q, a = a0 + Math.PI / 2 + (r() - 0.5) * 1.3, l = 0.22 + r() * 0.36;
      curl(x0 - Math.cos(a) * l / 2, y0 - Math.sin(a) * l / 2, a, l, lay[L][(r() * 2) | 0], 0.032 - L * 0.005); }
    for (let i = 0; i < 90; i++) H.soft(c, (r() * 1.7 - 0.85) * R, (r() * 1.7 - 0.85) * R, (0.008 + r() * 0.018) * R, '255,214,170', 0.55);
    for (let i = 0; i < 70; i++) H.dot(c, (r() * 1.6 - 0.8) * R, (r() * 1.6 - 0.8) * R, (0.004 + r() * 0.006) * R, 'rgba(150,20,10,.6)');
    c.save(); c.filter = `blur(${(0.0025 * R).toFixed(1)}px)`;
    const shade = (x, y, rx, ry, rot) => { c.save(); c.globalAlpha = 0.35; H.el(c, R, x + 0.02, y + 0.03, rx * 1.05, ry * 1.05, '#4a1206', rot); c.restore(); };
    // 火腿片
    for (const [x, y, rot] of [[0.42, -0.28, 0.5], [0.55, -0.02, 0.2]]){ shade(x, y, 0.17, 0.12, rot); H.el(c, R, x, y, 0.17, 0.12, '#d84a52', rot); H.el(c, R, x, y, 0.15, 0.1, '#ee8a88', rot);
      for (let i = 0; i < 9; i++) H.el(c, R, x + (r() - 0.5) * 0.18, y + (r() - 0.5) * 0.12, 0.012, 0.008, 'rgba(255,235,225,.8)', r() * 3); H.glint(c, R, x - 0.05, y - 0.04, 0.06, 0.02, rot - 0.4, 0.6); }
    // 鱼板：白的一片，边上一圈波浪，里面一道粉的旋
    for (const [x, y] of [[-0.5, 0.36], [-0.25, 0.56]]){ shade(x, y, 0.13, 0.12, 0); c.fillStyle = '#fbf6f0'; c.beginPath(); for (let i = 0; i <= 48; i++){ const a = i / 48 * TAU, q = (0.13 + 0.008 * Math.sin(a * 12)) * R; i ? c.lineTo(x * R + Math.cos(a) * q, y * R + Math.sin(a) * q * 0.94) : c.moveTo(x * R + Math.cos(a) * q, y * R + Math.sin(a) * q * 0.94); } c.closePath(); c.fill();
      c.strokeStyle = '#f07a96'; c.lineWidth = 0.022 * R; c.beginPath(); for (let i = 0; i <= 50; i++){ const t = i / 50, a = t * TAU * 2.1 + x * 5, q = (0.012 + 0.085 * t) * R; i ? c.lineTo(x * R + Math.cos(a) * q, y * R + Math.sin(a) * q) : c.moveTo(x * R + Math.cos(a) * q, y * R + Math.sin(a) * q); } c.stroke(); }
    // 玉米粒
    for (let i = 0; i < 18; i++){ const x = 0.3 + (r() - 0.5) * 0.36, y = 0.42 + (r() - 0.5) * 0.3; c.save(); c.translate(x * R, y * R); c.rotate(r() * TAU);
      c.fillStyle = 'rgba(90,30,10,.35)'; c.beginPath(); c.roundRect(-0.028 * R, -0.02 * R, 0.06 * R, 0.048 * R, 0.016 * R); c.fill();
      const g = c.createRadialGradient(-0.01 * R, -0.01 * R, 0, 0, 0, 0.04 * R); g.addColorStop(0, '#fff2a0'); g.addColorStop(1, '#f0b820'); c.fillStyle = g; c.beginPath(); c.roundRect(-0.03 * R, -0.024 * R, 0.056 * R, 0.046 * R, 0.016 * R); c.fill(); c.restore(); }
    // 溏心蛋：对半切，蛋白一圈，中间橙红的溏心
    const ex = -0.1, ey = -0.18; shade(ex, ey, 0.33, 0.27, -0.3); H.el(c, R, ex, ey, 0.33, 0.27, '#f8f4ec', -0.3); H.el(c, R, ex + 0.01, ey + 0.01, 0.3, 0.24, '#fffdf8', -0.3);
    const yg = c.createRadialGradient((ex - 0.05) * R, (ey - 0.05) * R, 0, ex * R, ey * R, 0.18 * R); yg.addColorStop(0, '#ffb43a'); yg.addColorStop(0.6, '#ff8a12'); yg.addColorStop(0.85, '#f07410'); yg.addColorStop(1, '#ffc86a');
    c.fillStyle = yg; c.beginPath(); c.ellipse(ex * R, ey * R, 0.17 * R, 0.15 * R, -0.3, 0, TAU); c.fill(); H.glint(c, R, ex - 0.06, ey - 0.06, 0.07, 0.03, -0.6, 0.85);
    c.restore();
    // 葱花、芝麻
    for (let i = 0; i < 16; i++){ const x = (r() - 0.5) * 1.3, y = (r() - 0.5) * 1.3; c.strokeStyle = r() > 0.4 ? '#3f8a2a' : '#7ab83a'; c.lineWidth = 0.012 * R; c.beginPath(); c.arc(x * R, y * R, (0.018 + r() * 0.01) * R, 0, TAU); c.stroke(); }
    for (let i = 0; i < 40; i++){ c.save(); c.translate((r() - 0.5) * 1.5 * R, (r() - 0.5) * 1.5 * R); c.rotate(r() * TAU); H.el(c, R, 0, 0, 0.014, 0.007, '#fff6e0'); c.restore(); } } },

{ id:'corn', name:'可剥甜玉米', nu:1, mat:'dough', mt:{ peel:0.95, drop:0.7 }, wax:0.86, crack:0.6, pitch:3500, price:22, soft:4, crisp:5, tint:'#fff3c8', dough:'255,244,206', core:'clay', sheen:0.24, bump:0.55,
  desc:'真的可以剥的那根：一粒粒饱满的玉米粒排得整整齐齐，按一下咔咔碎成一小粒一小粒，顺着裂口一剥，一排排掉下来。',
  inside:(x, y) => { const ca = Math.cos(-0.5), sa = Math.sin(-0.5), u = x * ca + y * sa, v = -x * sa + y * ca, t = u / 1.1; if (t <= -1 || t >= 1) return false;
    return Math.abs(v) < 0.45 * Math.pow(1 - Math.pow(Math.abs(t), 3.2), 0.42) * (1 - 0.2 * (t + 1) / 2); },
  paint(c, R, r){ c.save(); c.rotate(-0.5); c.fillStyle = '#b8801a'; c.fillRect(-1.6 * R, -1.6 * R, 3.2 * R, 3.2 * R);
    const w = t => 0.45 * Math.pow(1 - Math.pow(Math.abs(t), 3.2), 0.42) * (1 - 0.2 * (t + 1) / 2), rows = 10, du = 0.088;
    for (let j = 0; j < rows; j++){ const th = -1.42 + j * 2.84 / (rows - 1); for (let u = -1.08 + (j % 2) * du / 2; u < 1.08; u += du){ const t = u / 1.1, W = w(t); if (W < 0.06) continue;
      const v = W * Math.sin(th), hv = W * Math.cos(th) * 2.84 / (rows - 1) * 0.86, hu = du * 0.84 * (0.75 + 0.25 * Math.cos(th)); if (hv < 0.008) continue;
      const pale = r() < 0.06, col = pale ? ['#fff6d0', '#f2dc90'] : r() < 0.3 ? ['#ffe680', '#f0b416'] : ['#fff0a0', '#f5c428'];
      const g = c.createRadialGradient((u - hu * 0.2) * R, (v - hv * 0.25) * R, 0, u * R, v * R, Math.max(hu, hv) * 0.7 * R); g.addColorStop(0, col[0]); g.addColorStop(1, col[1]); c.fillStyle = g;
      c.beginPath(); c.roundRect((u - hu / 2) * R, (v - hv / 2) * R, hu * R, hv * R, Math.min(hu, hv) * 0.42 * R); c.fill();
      if (hv > 0.03) H.el(c, R, u - hu * 0.18, v - hv * 0.2, hu * 0.16, hv * 0.12, 'rgba(255,255,240,.55)'); } }
    // 根部一截梗
    H.soft(c, -1.08 * R, 0, 0.16 * R, '120,110,50', 0.6); H.el(c, R, -1.1, 0, 0.05, 0.09, '#a8a868');
    c.restore(); } },

{ id:'orange', name:'爆汁橙子', nu:1, mat:'slime', wax:0.68, crack:0.9, pitch:3400, price:22, soft:5, crisp:4, tint:'#ffeccc', dough:'255,176,64', core:'water', fill:{ kind:'juice', amount:0.13 }, sheen:0.42, bump:0.45,
  desc:'一刀切开的半个橙子：一瓣瓣亮晶晶的果肉、一圈白白的瓤、外面是橙皮。按下去果肉一块块裂开，再捏橙汁“滋”地爆出来。',
  inside:(x, y) => circ(x, y, 0, 0.03, 0.9),
  paint(c, R, r){ H.base(c, R, ['#ffa63a', '#ee7a10', '#c45a06']); c.save(); c.translate(0, 0.03 * R);
    // 橙皮：一层细细的油胞
    for (let i = 0; i < 600; i++){ const a = r() * TAU, q = (0.84 + r() * 0.08) * R; H.dot(c, Math.cos(a) * q, Math.sin(a) * q, (0.003 + r() * 0.005) * R, r() > 0.5 ? 'rgba(200,90,0,.4)' : 'rgba(255,206,130,.35)'); }
    // 白瓤：薄薄一圈，不太匀
    c.fillStyle = '#fbe8c8'; c.beginPath(); for (let i = 0; i <= 90; i++){ const a = i / 90 * TAU, q = (0.836 + 0.008 * Math.sin(a * 7 + 1)) * R; i ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill();
    c.fillStyle = '#fcc27a'; c.beginPath(); c.arc(0, 0, 0.8 * R, 0, TAU); c.fill();
    // 一瓣一瓣：宽窄不一；瓣和瓣之间是半透明的薄隔膜
    const n = 10, cuts = []; let acc = 0; for (let i = 0; i < n; i++){ cuts.push(acc); acc += 0.82 + r() * 0.36; } for (let i = 0; i < n; i++) cuts[i] = 0.2 + cuts[i] / acc * TAU;
    for (let i = 0; i < n; i++){ const a0 = cuts[i], a1 = i < n - 1 ? cuts[i + 1] : cuts[0] + TAU, gap = 0.006 + r() * 0.004, ro = (0.775 + r() * 0.012) * R;
      const wedge = () => { c.beginPath(); c.moveTo(Math.cos((a0 + a1) / 2) * 0.1 * R, Math.sin((a0 + a1) / 2) * 0.1 * R); c.arc(0, 0, ro, a0 + gap * 1.6, a1 - gap * 1.6); c.closePath(); };
      const g = c.createRadialGradient(0, 0, 0.08 * R, 0, 0, 0.78 * R); g.addColorStop(0, '#ffc66c'); g.addColorStop(0.3, '#ffa02a'); g.addColorStop(0.8, '#fa8810'); g.addColorStop(1, '#ffa848');
      c.save(); c.filter = `blur(${(0.003 * R).toFixed(1)}px)`; c.fillStyle = g; wedge(); c.fill(); c.restore();
      // 汁胞：一粒粒细长的小水滴挤在一起，边上深、里面透亮，有的顶着一个小亮点
      c.save(); wedge(); c.clip();
      for (let j = 0; j < 95; j++){ const q = 0.12 + Math.sqrt(r()) * 0.65, a = a0 + r() * (a1 - a0), L = (0.026 + r() * 0.034) * R, W = (0.009 + r() * 0.006) * R;
        c.save(); c.translate(Math.cos(a) * q * R, Math.sin(a) * q * R); c.rotate(a + (r() - 0.5) * 0.3);
        c.fillStyle = 'rgba(206,90,0,.32)'; c.beginPath(); c.ellipse(0, 0, L, W * 1.25, 0, 0, TAU); c.fill();
        c.fillStyle = `rgba(255,${(178 + r() * 44) | 0},${(66 + r() * 56) | 0},.55)`; c.beginPath(); c.ellipse(-L * 0.1, -W * 0.15, L * 0.8, W * 0.82, 0, 0, TAU); c.fill();
        if (r() < 0.3) H.dot(c, -L * 0.35, -W * 0.3, W * 0.42, 'rgba(255,255,240,.85)'); c.restore(); }
      c.restore(); }
    // 中间一小块不规则的白芯
    c.fillStyle = '#fff1dc'; c.beginPath(); for (let i = 0; i <= 20; i++){ const a = i / 20 * TAU, q = (0.045 + r() * 0.04) * R; i ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill();
    c.restore(); for (let i = 0; i < 50; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.72; H.dot(c, Math.cos(a) * q * R, (0.03 + Math.sin(a) * q) * R, (0.003 + r() * 0.006) * R, 'rgba(255,255,250,.8)'); } } },

{ id:'avocado', name:'牛油果', nu:1, mat:'cloud', wax:0.55, crack:1.0, pitch:3000, price:22, soft:5, crisp:4, tint:'#eef3d6', dough:'214,224,130', core:'cream', fill:{ kind:'avocado', amount:0.12 }, sheen:0.24, bump:0.35,
  desc:'对半切开的牛油果：深绿的皮一圈，果肉从翠绿过渡到奶黄，中间卧着一颗亮亮的果核。捏下去丝滑细腻，最后挤出一坨牛油果泥。',
  inside:eggIn(0, 0.02, 0.72, 0.94, 0, 0.3),
  paint(c, R, r){ const IN = eggIn(0, 0.02, 0.72, 0.94, 0, 0.3); c.fillStyle = '#2a3c14'; c.fillRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R);
    const pts = outline(IN, 0, 0.02); const g = c.createRadialGradient(0, 0.24 * R, 0.2 * R, 0, 0.18 * R, 0.95 * R); g.addColorStop(0, '#f2ec9a'); g.addColorStop(0.35, '#e2e488'); g.addColorStop(0.7, '#b4d256'); g.addColorStop(1, '#6e9e26');
    shapePath(c, R, pts, 0, 0.02, 0.04); c.fillStyle = g; c.fill();
    c.save(); shapePath(c, R, pts, 0, 0.02, 0.04); c.clip(); H.mottle(c, R, r, 16, ['250,246,190', '150,190,60'], 0.08, 0.2, 0.18, 0.8);
    c.strokeStyle = 'rgba(130,160,40,.12)'; c.lineWidth = 0.006 * R; for (let i = 0; i < 40; i++){ const a = r() * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 0.36 * R, 0.24 * R + Math.sin(a) * 0.36 * R); c.lineTo(Math.cos(a) * 0.9 * R, 0.24 * R + Math.sin(a) * 0.9 * R); c.stroke(); } c.restore();
    H.soft(c, 0, 0.26 * R, 0.46 * R, '255,250,200', 0.5); H.soft(c, 0.03 * R, 0.31 * R, 0.38 * R, '60,30,10', 0.4);
    const pg = c.createRadialGradient(-0.1 * R, 0.14 * R, 0.02 * R, 0, 0.26 * R, 0.34 * R); pg.addColorStop(0, '#c08454'); pg.addColorStop(0.5, '#8a5028'); pg.addColorStop(1, '#4e2a12');
    c.fillStyle = pg; c.beginPath(); c.ellipse(0, 0.26 * R, 0.31 * R, 0.33 * R, 0, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(60,30,10,.25)'; c.lineWidth = 0.006 * R; for (let i = 0; i < 10; i++){ c.beginPath(); const a = r() * TAU, q = r() * 0.22; c.moveTo(Math.cos(a) * q * R, (0.26 + Math.sin(a) * q) * R); c.quadraticCurveTo((r() - 0.5) * 0.4 * R, (0.26 + (r() - 0.5) * 0.4) * R, (r() - 0.5) * 0.44 * R, (0.26 + (r() - 0.5) * 0.44) * R); c.stroke(); }
    H.glint(c, R, -0.1, 0.12, 0.12, 0.05, -0.6, 0.75); } },

{ id:'potato', name:'新疆小土豆', nu:1, mat:'dough', wax:0.8, crack:1.15, pitch:2500, price:18, soft:4, crisp:5, tint:'#f6ead2', dough:'255,234,168', core:'clay', fill:{ kind:'mash', amount:0.11 }, sheen:0.1, bump:0.6,
  desc:'刚从地里刨出来的黄心小土豆：皮上一个个小芽眼、沾着点土。按下去“咔”地塌一块，里面是绵绵的黄心，最后挤出一坨土豆泥。',
  inside:blobIn(0, 0.03, 0.82, 0.07, 2.4, 1.16, 0.84),
  paint(c, R, r){ H.base(c, R, ['#e8cc96', '#d2ac70', '#a8804a']);
    H.mottle(c, R, r, 26, ['170,128,74', '238,214,168', '150,110,60'], 0.06, 0.22, 0.3, 0.95);
    H.grain(c, R, r, 260, ['#8a6438', '#a07a48', '#6e4e2a'], 0.003, 0.007, 1.0, 0.2, 0.55);
    for (let i = 0; i < 7; i++){ const a = r() * TAU, q = 0.2 + r() * 0.5, x = Math.cos(a) * q * 1.1, y = Math.sin(a) * q * 0.75;
      H.soft(c, x * R, y * R, 0.06 * R, '110,74,36', 0.55); c.strokeStyle = 'rgba(90,56,24,.7)'; c.lineWidth = 0.01 * R; c.beginPath(); c.arc(x * R, y * R, 0.025 * R, a + 0.5, a + 2.6); c.stroke();
      c.strokeStyle = 'rgba(250,232,196,.6)'; c.lineWidth = 0.007 * R; c.beginPath(); c.arc(x * R, y * R, 0.035 * R, a + 3.3, a + 5.4); c.stroke(); }
    c.strokeStyle = 'rgba(120,84,44,.25)'; c.lineWidth = 0.004 * R; for (let i = 0; i < 14; i++){ const x = (r() - 0.5) * 1.4, y = (r() - 0.5) * 1; c.beginPath(); c.moveTo(x * R, y * R); c.lineTo((x + (r() - 0.5) * 0.14) * R, (y + (r() - 0.5) * 0.06) * R); c.stroke(); }
    H.mottle(c, R, r, 10, ['120,90,50'], 0.05, 0.14, 0.25, 0.9); } },

{ id:'cheese', name:'拉丝芝士块', nu:1, mat:'mochi', wax:0.6, crack:1.0, pitch:2900, price:22, soft:5, crisp:4, tint:'#fff3c2', dough:'255,222,110', core:'mochi', fill:{ kind:'cheese', amount:0.12 }, sheen:0.22, bump:0.4,
  desc:'一角奶酪，上面一个个大小不一的气孔。壳碎开以后能扯出长长的芝士丝，捏到最后流出一大坨热芝士。',
  inside:(x, y) => sectorD(x, y) < 0.08,
  paint(c, R, r){ H.base(c, R, ['#ffe684', '#fcd252', '#eab42c']);
    c.strokeStyle = 'rgba(214,150,30,.55)'; c.lineWidth = 0.1 * R; c.beginPath(); c.arc(SEC.ax * R, SEC.ay * R, (SEC.r + 0.08) * R, SEC.a0 - 0.05, SEC.a1 + 0.03); c.stroke();
    H.mottle(c, R, r, 14, ['255,240,170', '230,170,40'], 0.08, 0.2, 0.25, 0.9);
    const holes = [[-0.22, 0.28, 0.14], [0.26, -0.22, 0.1], [0.48, 0.3, 0.08], [-0.46, 0.5, 0.06], [0.08, 0.46, 0.07], [0.0, -0.02, 0.06], [0.34, 0.06, 0.04], [-0.58, 0.32, 0.04], [0.12, -0.5, 0.045], [0.58, -0.02, 0.035], [-0.1, 0.12, 0.03], [0.3, 0.5, 0.03]];
    c.save(); c.filter = `blur(${(0.004 * R).toFixed(1)}px)`;
    for (const [x, y, s] of holes){ if (sectorD(x, y) > -s) continue; c.fillStyle = '#e8a824'; c.beginPath(); c.ellipse(x * R, y * R, s * R, s * 0.9 * R, 0, 0, TAU); c.fill();
      const g = c.createRadialGradient((x + s * 0.25) * R, (y + s * 0.3) * R, 0, x * R, y * R, s * R); g.addColorStop(0, '#ffe07a'); g.addColorStop(0.7, '#f2bc38'); g.addColorStop(1, 'rgba(176,110,10,.9)');
      c.fillStyle = g; c.beginPath(); c.ellipse(x * R, y * R, s * 0.92 * R, s * 0.82 * R, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,250,215,.7)'; c.lineWidth = 0.008 * R; c.beginPath(); c.ellipse(x * R, y * R, s * R, s * 0.9 * R, 0, 0.2, 1.9); c.stroke(); } c.restore();
    H.grain(c, R, r, 120, ['#fff4c0', '#e0a830'], 0.002, 0.005, 1, 0.2, 0.5); } },

{ id:'kiwi', name:'猕猴桃切片', nu:1, mat:'slime', wax:0.62, crack:0.95, pitch:3500, price:20, soft:5, crisp:4, tint:'#eef6d6', dough:'186,220,90', core:'water', sheen:0.42, bump:0.35,
  desc:'横着切开的猕猴桃：翠绿的果肉、一圈黑黑的籽、中间白白的芯，外面一圈毛茸茸的皮。水感芯一捏就化开。',
  inside:(x, y) => ell(x, y, 0, 0.03, 0.92, 0.84),
  paint(c, R, r){ c.fillStyle = '#7a5a30'; c.fillRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R); H.grain(c, R, r, 300, ['#9a7a48', '#5a4020'], 0.003, 0.007, 1.0, 0.3, 0.7);
    c.save(); c.translate(0, 0.03 * R); c.scale(1, 0.913); const g = c.createRadialGradient(0, 0, 0.05 * R, 0, 0, 0.88 * R); g.addColorStop(0, '#f6f2c8'); g.addColorStop(0.22, '#d6e88a'); g.addColorStop(0.45, '#9ccc3a'); g.addColorStop(0.9, '#7ab626'); g.addColorStop(1, '#a6c84a');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.87 * R, 0, TAU); c.fill();
    c.lineCap = 'round'; for (let i = 0; i < 70; i++){ const a = i / 70 * TAU + r() * 0.05; c.strokeStyle = `rgba(236,248,190,${0.05 + r() * 0.1})`; c.lineWidth = (0.004 + r() * 0.006) * R; c.beginPath(); c.moveTo(Math.cos(a) * 0.2 * R, Math.sin(a) * 0.2 * R); c.lineTo(Math.cos(a) * (0.6 + r() * 0.2) * R, Math.sin(a) * (0.6 + r() * 0.2) * R); c.stroke(); }
    for (let i = 0; i < 64; i++){ const a = i / 64 * TAU + (r() - 0.5) * 0.06, q = (0.27 + r() * 0.1) * R; c.save(); c.translate(Math.cos(a) * q, Math.sin(a) * q); c.rotate(a);
      c.fillStyle = 'rgba(40,40,10,.25)'; c.beginPath(); c.ellipse(0.004 * R, 0.003 * R, 0.026 * R, 0.013 * R, 0, 0, TAU); c.fill(); c.fillStyle = '#1e1810'; c.beginPath(); c.ellipse(0, 0, 0.022 * R, 0.011 * R, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(-0.006 * R, -0.004 * R, 0.003 * R, 0, TAU); c.fill(); c.restore(); }
    H.soft(c, 0, 0, 0.22 * R, '255,252,236', 0.85); c.fillStyle = 'rgba(255,252,236,.85)'; c.beginPath(); c.ellipse(0, 0, 0.17 * R, 0.11 * R, 0.3, 0, TAU); c.fill(); c.restore();
    for (let i = 0; i < 5; i++) H.sparkle(c, (r() - 0.5) * 1.1 * R, (r() - 0.5) * 1.0 * R, (0.012 + r() * 0.018) * R, 0.7); H.glint(c, R, -0.32, -0.32, 0.24, 0.1, -0.6, 0.4); } },

{ id:'quail', name:'鹌鹑蛋', nu:1, mat:'crust', wax:0.96, crack:0.55, pitch:4600, price:18, soft:3, crisp:5, tint:'#f4eee2', dough:'252,250,244', core:'cream', sheen:0.18, bump:0.3,
  desc:'奶白底上一块块咖啡色斑的小鹌鹑蛋，壳最薄最脆：一按“咔咔咔”碎成一小片一小片，碎得最细最密的一颗。',
  inside:eggIn(0, 0.03, 0.66, 0.86, 0.3, 0.16),
  paint(c, R, r){ H.base(c, R, ['#f8f0e0', '#ecdcc0', '#cdb690']);
    H.mottle(c, R, r, 12, ['150,160,160', '200,180,140'], 0.1, 0.24, 0.2, 0.8);
    const blob = (x, y, s, col) => { c.fillStyle = col; const k = 8, pp = []; for (let i = 0; i < k; i++){ const a = i / k * TAU, q = s * (0.55 + r() * 0.75) * R; pp.push([x * R + Math.cos(a) * q, y * R + Math.sin(a) * q * (0.8 + r() * 0.4)]); }
      c.beginPath(); for (let i = 0; i <= k; i++){ const [x0, y0] = pp[i % k], [x1, y1] = pp[(i + 1) % k], mx = (x0 + x1) / 2, my = (y0 + y1) / 2; i ? c.quadraticCurveTo(x0, y0, mx, my) : c.moveTo(mx, my); } c.closePath(); c.fill(); };
    c.save(); c.filter = `blur(${(0.004 * R).toFixed(1)}px)`;
    for (let i = 0; i < 26; i++){ const x = (r() - 0.5) * 1.4, y = (r() - 0.5) * 1.8, s = 0.03 + r() * 0.1; blob(x, y, s * 1.15, 'rgba(120,90,60,.25)'); blob(x, y, s, r() > 0.3 ? 'rgba(62,40,24,.92)' : 'rgba(96,66,40,.85)'); }
    for (let i = 0; i < 60; i++) blob((r() - 0.5) * 1.4, (r() - 0.5) * 1.8, 0.008 + r() * 0.02, 'rgba(70,46,28,.8)'); c.restore();
    H.glint(c, R, -0.22, -0.34, 0.2, 0.08, -0.7, 0.35); } },

{ id:'strawberry', name:'大草莓', nu:1, mat:'slime', wax:0.7, crack:0.9, pitch:3400, price:22, soft:5, crisp:4, tint:'#ffe1e4', dough:'255,222,224', core:'water', fill:{ kind:'jam', amount:0.12 }, sheen:0.4, bump:0.55,
  desc:'红透了的大草莓：一粒粒小籽陷在果皮里，顶上一圈绿叶。壳一捏就碎，露出粉白的果肉，再捏爆出草莓果酱。',
  inside:eggIn(0, 0.06, 0.8, 0.92, Math.PI, 0.34),
  paint(c, R, r){ const IN = eggIn(0, 0.06, 0.8, 0.92, Math.PI, 0.34); H.base(c, R, ['#ff4a48', '#d6142a', '#8a0a18'], -0.25, -0.3, 1.5);
    H.mottle(c, R, r, 26, ['255,90,90', '150,0,20', '220,30,40'], 0.08, 0.22, 0.35, 0.9);
    H.soft(c, 0, -0.76 * R, 0.42 * R, '255,160,140', 0.55); H.soft(c, 0.1 * R, -0.84 * R, 0.24 * R, '255,226,196', 0.4); H.soft(c, 0, 0.8 * R, 0.3 * R, '110,0,14', 0.35);
    // 籽：不规则地散着，每颗陷在一个小坑里（坑上沿暗、下沿亮），颜色深浅不一
    const pts = []; for (let t = 0; t < 1500 && pts.length < 160; t++){ const x = (r() * 2 - 1) * 0.86, y = -0.7 + r() * 1.64; if (!IN(x * 1.08, (y - 0.06) * 1.05 + 0.06)) continue; if (pts.some(([px, py]) => (px - x) ** 2 + (py - y) ** 2 < 0.0082)) continue; pts.push([x, y]); }
    for (const [sx, sy] of pts){ c.save(); c.translate(sx * R, sy * R); c.rotate(Math.atan2(0.98 - sy, -sx * 0.6) - Math.PI / 2 + (r() - 0.5) * 0.5);
      c.fillStyle = 'rgba(96,0,12,.42)'; c.beginPath(); c.ellipse(0, -0.004 * R, 0.022 * R, 0.03 * R, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,150,150,.28)'; c.beginPath(); c.ellipse(0, 0.013 * R, 0.018 * R, 0.011 * R, 0, 0, TAU); c.fill();
      const yc = r(); c.fillStyle = yc > 0.7 ? '#e6cc6c' : yc > 0.35 ? '#d4aa3e' : '#b8822c'; c.beginPath(); c.ellipse(0, 0, 0.009 * R, 0.016 * R, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,250,220,.7)'; c.beginPath(); c.arc(-0.003 * R, -0.006 * R, 0.0035 * R, 0, TAU); c.fill(); c.restore(); }
    // 萼片：一圈参差的尖叶，深绿、叶尖有点干黄
    for (let i = 0; i < 9; i++){ const a = Math.PI / 2 + (i / 9 - 0.5) * 3.1 + (r() - 0.5) * 0.25, L = (0.2 + r() * 0.16) * R, wd = 0.16 + r() * 0.1; c.save(); c.translate((r() - 0.5) * 0.04 * R, -0.86 * R); c.rotate(a);
      c.fillStyle = 'rgba(50,10,6,.35)'; c.beginPath(); c.moveTo(0, 0.012 * R); c.quadraticCurveTo(L * 0.5, -L * wd + 0.012 * R, L * 1.02, 0.016 * R); c.quadraticCurveTo(L * 0.5, L * wd + 0.02 * R, 0, 0.012 * R); c.fill();
      const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0, '#22501a'); g.addColorStop(0.7, '#4a882c'); g.addColorStop(1, '#94a650'); c.fillStyle = g;
      c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.5, -L * wd, L, (r() - 0.5) * 0.02 * R); c.quadraticCurveTo(L * 0.5, L * wd, 0, 0); c.fill();
      c.strokeStyle = 'rgba(190,220,150,.35)'; c.lineWidth = 0.005 * R; c.beginPath(); c.moveTo(0, 0); c.lineTo(L * 0.8, 0); c.stroke(); c.restore(); }
    c.fillStyle = '#3b6820'; c.beginPath(); c.ellipse(0, -0.9 * R, 0.035 * R, 0.06 * R, 0.2, 0, TAU); c.fill(); H.dot(c, -0.008 * R, -0.93 * R, 0.012 * R, 'rgba(180,210,140,.5)');
    for (let i = 0; i < 30; i++) H.dot(c, (r() - 0.5) * 1.4 * R, (r() - 0.4) * 1.4 * R, (0.003 + r() * 0.005) * R, 'rgba(255,240,240,.5)'); } },

{ id:'mango', name:'爆浆芒果', nu:1, mat:'slime', wax:0.64, crack:1.0, pitch:3100, price:22, soft:5, crisp:4, tint:'#fff0c8', dough:'255,196,64', core:'water', fill:{ kind:'mango', amount:0.13 }, sheen:0.3, bump:0.3,
  desc:'熟透了的大芒果：从青黄过渡到橙红，皮上一层细细的小点。一按就软软地塌下去，最后爆出一大坨金黄的芒果泥。',
  inside:(x, y) => { const ca = Math.cos(-0.4), sa = Math.sin(-0.4), u = x * ca + y * sa, v = -x * sa + y * ca - 0.12 * (u * u - 0.3), k = 1 + 0.12 * u; return (u / 0.98) ** 2 + (v / (0.64 * k)) ** 2 < 1; },
  paint(c, R, r){ c.save(); c.rotate(-0.4); const g = c.createLinearGradient(-1 * R, -0.4 * R, 1 * R, 0.4 * R); g.addColorStop(0, '#b6c23a'); g.addColorStop(0.3, '#f6c42a'); g.addColorStop(0.7, '#ffa424'); g.addColorStop(1, '#ff7a30');
    c.fillStyle = g; c.fillRect(-1.6 * R, -1.6 * R, 3.2 * R, 3.2 * R); H.soft(c, 0.45 * R, -0.25 * R, 0.6 * R, '255,90,50', 0.45); H.soft(c, -0.85 * R, 0, 0.4 * R, '140,170,40', 0.5);
    H.mottle(c, R, r, 14, ['255,214,90', '240,140,30'], 0.1, 0.24, 0.25, 0.9); H.grain(c, R, r, 260, ['#fff2c0', '#c08030'], 0.002, 0.005, 1.0, 0.2, 0.55);
    H.soft(c, -0.97 * R, -0.05 * R, 0.06 * R, '70,50,20', 0.7); H.el(c, R, -0.99, -0.05, 0.03, 0.03, '#5a4020'); c.restore(); H.glint(c, R, -0.25, -0.3, 0.3, 0.1, -0.5, 0.4); } },

{ id:'persimmon', name:'柿柿如意', nu:1, mat:'slime', wax:0.6, crack:1.0, pitch:3000, price:22, soft:5, crisp:4, tint:'#ffe6cc', dough:'255,168,60', core:'paste', fill:{ kind:'persimmon', amount:0.13 }, sheen:0.36, bump:0.25,
  desc:'圆鼓鼓的橙红柿子，顶上四片萼叶，图个“事事如意”。软糯流心一按就陷下去，捏破了流出一大滩橙红的柿子泥。',
  inside:(x, y) => Math.abs(x / 0.92) ** 2.5 + Math.abs((y - 0.05) / 0.84) ** 2.5 < 1,
  paint(c, R, r){ H.base(c, R, ['#ffb040', '#ff8216', '#d45806']);
    c.lineCap = 'round'; for (let i = 0; i < 4; i++){ const a = i * Math.PI / 2 + Math.PI / 4; for (let k = 0; k < 4; k++){ c.strokeStyle = `rgba(190,70,0,${0.06})`; c.lineWidth = (0.03 + k * 0.03) * R; c.beginPath(); c.moveTo(Math.cos(a) * 0.2 * R, Math.sin(a) * 0.2 * R); c.quadraticCurveTo(Math.cos(a + 0.1) * 0.5 * R, Math.sin(a + 0.1) * 0.5 * R, Math.cos(a) * 0.82 * R, Math.sin(a) * 0.82 * R); c.stroke(); } }
    H.mottle(c, R, r, 10, ['255,190,80', '220,90,10'], 0.1, 0.25, 0.2, 0.9);
    // 萼片：四片宽宽的、像皮革一样的叶，边缘起伏、有点卷，叶尖发干发褐，带叶脉
    c.save(); c.filter = `blur(${(0.025 * R).toFixed(1)}px)`; c.fillStyle = 'rgba(90,40,0,.45)'; c.beginPath(); c.arc(0.025 * R, 0.035 * R, 0.3 * R, 0, TAU); c.fill(); c.restore();
    for (let i = 0; i < 4; i++){ const a = i * Math.PI / 2 + 0.35 + (r() - 0.5) * 0.2, L = 0.28 + r() * 0.04, Wd = 0.17 + r() * 0.03, ph = r() * 6; c.save(); c.rotate(a);
      const leaf = () => { c.beginPath(); for (let j = 0; j <= 24; j++){ const t = j / 24, w = Wd * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02)), 0.75) * (1 - 0.2 * t) + 0.012 * Math.sin(t * 14 + ph); j ? c.lineTo(t * L * R, -w * R) : c.moveTo(0, 0); }
        for (let j = 24; j >= 0; j--){ const t = j / 24, w = Wd * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02)), 0.75) * (1 - 0.2 * t) + 0.012 * Math.sin(t * 11 + ph + 2); c.lineTo(t * L * R, w * R); } c.closePath(); };
      const g = c.createLinearGradient(0, 0, L * R, 0); g.addColorStop(0, '#2e3414'); g.addColorStop(0.55, '#525624'); g.addColorStop(0.9, '#6e6230'); g.addColorStop(1, '#8a6a38'); c.fillStyle = g; leaf(); c.fill();
      c.save(); leaf(); c.clip(); H.mottle(c, R, r, 6, ['110,90,40', '30,36,12'], 0.04, 0.1, 0.35, 0.2); c.restore();
      c.strokeStyle = 'rgba(150,120,70,.45)'; c.lineWidth = 0.008 * R; leaf(); c.stroke();
      c.strokeStyle = 'rgba(24,24,8,.45)'; c.lineWidth = 0.007 * R; c.beginPath(); c.moveTo(0.02 * R, 0); c.lineTo(L * 0.9 * R, 0); c.stroke();
      c.lineWidth = 0.004 * R; for (let k = 1; k <= 3; k++){ const x = L * k / 4.2 * R; for (const sg of [-1, 1]){ c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 0.04 * R, sg * 0.05 * R, x + 0.07 * R, sg * Wd * 0.7 * R); c.stroke(); } }
      H.glint(c, R, L * 0.45, -0.03, 0.08, 0.02, 0, 0.22); c.restore(); }
    H.dot(c, 0.01 * R, 0.015 * R, 0.07 * R, 'rgba(40,20,5,.45)'); H.dot(c, 0, 0, 0.058 * R, '#3a2810'); H.dot(c, 0, 0, 0.04 * R, '#5a4220'); H.dot(c, -0.012 * R, -0.014 * R, 0.018 * R, 'rgba(170,140,90,.6)'); H.glint(c, R, -0.36, -0.36, 0.26, 0.11, -0.7, 0.5); } },

{ id:'xlb', name:'流汤小笼包', nu:1, mat:'mochi', wax:0.42, crack:0.85, pitch:3100, price:24, soft:5, crisp:3, tint:'#f8f2e8', dough:'255,248,236', core:'mochi', fill:{ kind:'soup', amount:0.13 }, sheen:0.3, bump:0.35,
  desc:'薄皮透着汤的小笼包，顶上十八道褶。皮软软黏黏的能扯出丝，咬口处一破，热汤“哗”地流一桌。',
  inside:(x, y) => Math.hypot(x, y - 0.04) < 0.9 + 0.014 * Math.sin(18 * Math.atan2(y - 0.04, x)),
  paint(c, R, r){ H.base(c, R, ['#fffbf4', '#f6ecdc', '#e2d0b4'], -0.2, -0.3, 1.4); H.soft(c, 0.1 * R, 0.42 * R, 0.5 * R, '236,196,130', 0.3); H.soft(c, -0.3 * R, 0.3 * R, 0.25 * R, '230,190,120', 0.18);
    c.save(); c.filter = `blur(${(0.006 * R).toFixed(1)}px)`; c.lineCap = 'round'; const n = 18, cy = -0.02;
    for (let i = 0; i < n; i++){ const a0 = i / n * TAU; const path = (o) => { c.beginPath(); for (let k = 0; k <= 24; k++){ const t = k / 24, q = 0.1 + 0.62 * (1 - t), a = a0 + 0.55 * t * t + o; const x = Math.cos(a) * q, y = cy + Math.sin(a) * q * 0.96; k ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R); } };
      c.strokeStyle = 'rgba(160,126,90,.28)'; c.lineWidth = 0.03 * R; path(0.04); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.02 * R; path(0); c.stroke(); } c.restore();
    H.soft(c, 0, cy * R, 0.16 * R, '200,170,130', 0.35); c.fillStyle = '#fbf4e8'; c.beginPath(); for (let k = 0; k <= 20; k++){ const a = k / 20 * TAU, q = (0.06 + 0.015 * Math.sin(a * 5)) * R; k ? c.lineTo(Math.cos(a) * q, cy * R + Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, cy * R + Math.sin(a) * q); } c.closePath(); c.fill();
    H.dot(c, -0.012 * R, (cy - 0.015) * R, 0.02 * R, 'rgba(255,255,255,.8)'); H.grain(c, R, r, 120, ['rgba(255,255,255,.8)', 'rgba(220,200,170,.6)'], 0.002, 0.005, 0.9, 0.2, 0.5); } },

{ id:'catpaw', name:'猫猫肉垫', nu:1, mat:'cloud', wax:0.36, crack:0.9, pitch:3800, price:26, soft:5, crisp:3, tint:'#fff0f2', dough:'255,236,240', core:'cloud', sheen:0.16, bump:0.25, lock:{ friends:3, coins:360 },
  desc:'隐藏款。毛茸茸的小白猫爪，四颗粉嫩的小肉垫加一块大掌垫。壳最薄最软，按下去像按在真的猫爪上，软到没骨头。',
  inside:(x, y) => ell(x, y, 0, 0.18, 0.78, 0.64) || circ(x, y, -0.62, -0.26, 0.24) || circ(x, y, -0.23, -0.56, 0.26) || circ(x, y, 0.23, -0.56, 0.26) || circ(x, y, 0.62, -0.26, 0.24) || ell(x, y, 0, -0.18, 0.6, 0.42),
  paint(c, R, r){ H.base(c, R, ['#ffffff', '#f4efea', '#d8cdc2'], -0.2, -0.35, 1.4);
    // 毛：一根根细毛顺着往外长，白里夹一点灰
    c.lineCap = 'round'; for (let i = 0; i < 2600; i++){ const x = (r() - 0.5) * 2.0, y = (r() - 0.5) * 2.0, a = Math.atan2(y - 0.1, x) + (r() - 0.5) * 0.9, L = (0.025 + r() * 0.04) * R;
      c.strokeStyle = r() > 0.38 ? `rgba(255,255,255,${0.3 + r() * 0.45})` : `rgba(160,146,134,${0.12 + r() * 0.18})`; c.lineWidth = (0.003 + r() * 0.004) * R; c.beginPath(); c.moveTo(x * R, y * R); c.quadraticCurveTo(x * R + Math.cos(a) * L * 0.5 + (r() - 0.5) * 0.01 * R, y * R + Math.sin(a) * L * 0.5, x * R + Math.cos(a) * L, y * R + Math.sin(a) * L); c.stroke(); }
    // 趾缝：毛往里收，有点暗
    for (const x of [-0.43, 0, 0.43]){ for (let k = 0; k < 3; k++){ c.strokeStyle = 'rgba(140,120,110,.08)'; c.lineWidth = (0.03 + k * 0.03) * R; c.beginPath(); c.moveTo(x * R, -0.34 * R); c.lineTo(x * 1.2 * R, -0.72 * R); c.stroke(); } }
    // 肉垫：陷在毛里（周围一圈暗），粉里带一点灰紫，表面细细的颗粒和几道褶
    const pad = (path, cx, cy, sz) => { c.save(); c.filter = `blur(${(0.02 * R).toFixed(1)}px)`; c.fillStyle = 'rgba(120,90,90,.35)'; path(1.12, 0.01, 0.02); c.fill(); c.restore();
      const g = c.createRadialGradient((cx - sz * 0.3) * R, (cy - sz * 0.35) * R, 0, cx * R, cy * R, sz * 1.15 * R); g.addColorStop(0, '#f8c4c8'); g.addColorStop(0.55, '#eba0aa'); g.addColorStop(1, '#c87886');
      c.fillStyle = g; path(1, 0, 0); c.fill(); c.save(); path(1, 0, 0); c.clip();
      for (let i = 0; i < 6; i++) H.soft(c, (cx + (r() - 0.5) * sz * 1.4) * R, (cy + (r() - 0.5) * sz * 1.4) * R, sz * (0.3 + r() * 0.4) * R, r() > 0.5 ? '210,120,140' : '255,214,214', 0.3); for (let i = 0; i < 90; i++) H.dot(c, (cx + (r() - 0.5) * sz * 2) * R, (cy + (r() - 0.5) * sz * 2) * R, (0.002 + r() * 0.003) * R, r() > 0.5 ? 'rgba(190,100,120,.35)' : 'rgba(255,230,230,.4)');
      c.strokeStyle = 'rgba(170,90,110,.25)'; c.lineWidth = 0.004 * R; for (let i = 0; i < 4; i++){ const y = cy + (r() - 0.3) * sz; c.beginPath(); c.moveTo((cx - sz * 0.6) * R, y * R); c.quadraticCurveTo(cx * R, (y + 0.02) * R, (cx + sz * 0.6) * R, (y - 0.01) * R); c.stroke(); }
      c.restore(); H.glint(c, R, cx - sz * 0.3, cy - sz * 0.38, sz * 0.4, sz * 0.15, -0.5, 0.45); };
    for (const [x, y, rx, ry, rot] of [[-0.6, -0.2, 0.13, 0.15, -0.5], [-0.22, -0.5, 0.13, 0.16, -0.15], [0.22, -0.5, 0.13, 0.16, 0.15], [0.6, -0.2, 0.13, 0.15, 0.5]])
      pad((k, ox, oy) => { c.beginPath(); c.ellipse((x + ox) * R, (y + oy) * R, rx * k * R, ry * k * R, rot, 0, TAU); }, x, y, 0.15);
    pad((k, ox, oy) => { c.beginPath(); for (let j = 0; j <= 60; j++){ const a = j / 60 * TAU, q = (0.32 + 0.05 * Math.cos(3 * a + Math.PI / 2) * (Math.sin(a) < 0 ? 1 : 0.3)) * k; const X = (Math.cos(a) * q * 1.18 + ox) * R, Y = (0.28 + Math.sin(a) * q * 0.86 + oy) * R; j ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.closePath(); }, 0, 0.28, 0.36); } },

// ---------- 网上卖爆的：蛋、糖壳、点心 ----------
{ id:'saltegg', name:'流油咸鸭蛋', mat:'crust', wax:0.92, crack:0.72, pitch:3900, price:18, soft:4, crisp:5, tint:'#eef5f0', dough:'252,250,242', core:'cream', fill:{ kind:'yolk', amount:0.12 }, sheen:0.16, bump:0.35,
  desc:'店里卖得最好的一款。青白色的鸭蛋壳，一捏“咔咔”碎成一小片一小片，露出白白的蛋白；接着捏，橙红流油的咸蛋黄一下子涌出来。',
  inside: eggIn(0, 0.02, 0.66, 0.9, -0.32),
  paint(c, R, r){ H.base(c, R, ['#f1f8f3','#d7e9e0','#b5d0c4'], -0.25, -0.42, 1.5);
    H.mottle(c, R, r, 26, ['170,200,188', '238,247,242', '200,190,160'], 0.08, 0.26, 0.26);
    H.grain(c, R, r, 900, ['#9db6ab', '#f8fcf9', '#b9a98b'], 0.002, 0.007, 1.0, 0.12, 0.4);
    H.mottle(c, R, r, 6, ['178,162,118'], 0.1, 0.2, 0.2, 0.6);
    H.glint(c, R, -0.24, -0.44, 0.26, 0.09, -0.75, 0.32); } },

{ id:'friedegg', name:'溏心煎蛋', mat:'cloud', wax:0.6, crack:1.0, pitch:3300, price:18, soft:5, crisp:4, tint:'#fff6e4', dough:'255,253,246', core:'cloud', fill:{ kind:'yolk', amount:0.11 }, sheen:0.2, bump:0.4,
  desc:'刚出锅的煎蛋：边上一圈煎得焦脆的蕾丝边，中间一颗溏心蛋黄；脆边一按就碎，戳破蛋黄，金黄的蛋液淌一桌。',
  inside: blobIn(0, 0.02, 0.86, 0.12, 2.1, 1.08, 0.92),
  paint(c, R, r){ H.base(c, R, ['#fffefa','#fbf6ea','#efe4cc'], -0.2, -0.3, 1.5);
    const edge = t => 0.86 * (1 + 0.12 * (0.5 * Math.sin(3 * t + 2.1) + 0.3 * Math.sin(5 * t + 3.57) + 0.2 * Math.sin(8 * t + 4.83)));
    // 焦脆的蕾丝边：越靠外越焦
    for (let i = 0; i < 520; i++){ const t = r() * TAU, q = edge(t) * (0.78 + 0.24 * Math.pow(r(), 0.6)), x = Math.cos(t) * q * 1.08, y = 0.02 + Math.sin(t) * q * 0.92, k = (q / edge(t) - 0.78) / 0.24;
      H.soft(c, x * R, y * R, (0.02 + r() * 0.05) * R, k > 0.75 ? '150,82,30' : '214,150,70', 0.12 + 0.3 * k); }
    for (let i = 0; i < 160; i++){ const t = r() * TAU, q = edge(t) * (0.9 + 0.1 * r()); H.dot(c, Math.cos(t) * q * 1.08 * R, (0.02 + Math.sin(t) * q * 0.92) * R, (0.004 + r() * 0.01) * R, 'rgba(120,60,20,.5)'); }
    H.mottle(c, R, r, 14, ['255,255,255'], 0.08, 0.2, 0.5, 0.6);
    // 蛋黄：一层薄薄的膜，中间亮橙
    const yx = 0.08 * R, yy = -0.06 * R, yr = 0.34 * R; H.soft(c, yx + 0.02 * R, yy + 0.04 * R, yr * 1.35, '200,140,60', 0.3);
    const g = c.createRadialGradient(yx - yr * 0.3, yy - yr * 0.35, yr * 0.05, yx, yy, yr); g.addColorStop(0, '#ffd25a'); g.addColorStop(0.55, '#ffad12'); g.addColorStop(0.92, '#f39000'); g.addColorStop(1, 'rgba(240,150,20,0.6)');
    c.fillStyle = g; c.beginPath(); c.arc(yx, yy, yr, 0, TAU); c.fill(); H.soft(c, yx, yy, yr * 1.1, '255,250,235', 0.18);
    H.glint(c, R, 0.0, -0.18, 0.12, 0.05, -0.6, 0.85); H.glint(c, R, -0.35, -0.4, 0.3, 0.1, -0.5, 0.25); } },

{ id:'yolkpastry', name:'蛋黄酥', mat:'crust', wax:0.75, crack:0.95, pitch:3200, price:22, soft:4, crisp:5, tint:'#fbead2', dough:'140,62,52', core:'clay', fill:{ kind:'yolk', amount:0.1 }, mt:{ peel:0.85, drop:0.65 }, sheen:0.22, bump:0.45,
  desc:'刷了蛋液的金棕色酥皮，顶上撒黑芝麻；一层层酥皮“沙沙”往下掉，里面是红豆沙，捏到最后咸蛋黄爆出来。',
  inside:(x, y) => circ(x, y, 0, 0.04, 0.86),
  paint(c, R, r){ H.base(c, R, ['#f6d08a','#dc9a44','#a8621f'], -0.1, -0.2, 1.3);
    H.soft(c, 0, 0.0, 0.6 * R, '170,88,26', 0.45); H.soft(c, -0.1 * R, -0.12 * R, 0.3 * R, '230,150,60', 0.4);
    // 侧面一圈圈起酥的层
    c.lineWidth = 0.008 * R; for (let i = 0; i < 9; i++){ const q = (0.7 + i * 0.022) * R; c.strokeStyle = i % 2 ? 'rgba(255,236,190,.35)' : 'rgba(150,80,24,.25)'; c.beginPath(); c.ellipse(0, 0.04 * R, q, q * 0.98, 0, 0, TAU); c.stroke(); }
    H.grain(c, R, r, 500, ['#fff0c8', '#8a4a14'], 0.003, 0.008, 0.95, 0.15, 0.4);
    for (let i = 0; i < 70; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.36 * R; c.save(); c.translate(Math.cos(a) * q, -0.02 * R + Math.sin(a) * q); c.rotate(r() * TAU);
      c.fillStyle = r() > 0.15 ? '#1e1512' : '#f3ead6'; c.beginPath(); c.ellipse(0, 0, 0.026 * R, 0.012 * R, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(-0.006 * R, -0.004 * R, 0.01 * R, 0.004 * R, 0, 0, TAU); c.fill(); c.restore(); }
    H.glint(c, R, -0.3, -0.38, 0.3, 0.12, -0.6, 0.4); } },

{ id:'brulee', name:'焦糖布蕾', mat:'frost', glassy:1, wax:0.98, crack:0.9, pitch:4300, price:24, soft:4, crisp:5, tint:'#fbe7c4', dough:'255,230,160', core:'cream', fill:{ kind:'custard', amount:0.12 }, sheen:0.55, bump:0.1,
  desc:'喷枪烧过的一层焦糖玻璃，“叮”一声裂开像敲碎冰面；底下是嫩嫩的卡仕达，捏到最后整碗涌出来。',
  inside:(x, y) => circ(x, y, 0, 0.02, 0.9),
  paint(c, R, r){ H.base(c, R, ['#efb055','#c97c22','#93500f'], -0.2, -0.3, 1.4);
    H.mottle(c, R, r, 40, ['96,42,10', '70,28,6'], 0.03, 0.12, 0.55, 0.8);
    H.mottle(c, R, r, 18, ['252,196,100'], 0.06, 0.16, 0.4, 0.75);
    for (let i = 0; i < 70; i++){ const x = (r() * 1.6 - 0.8) * R, y = (r() * 1.6 - 0.78) * R, rr = (0.006 + r() * 0.016) * R; c.strokeStyle = 'rgba(255,220,150,.5)'; c.lineWidth = 0.004 * R; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.stroke(); H.dot(c, x + rr * 0.3, y + rr * 0.3, rr * 0.6, 'rgba(80,30,6,.35)'); }
    c.strokeStyle = 'rgba(255,226,160,.8)'; c.lineWidth = 0.06 * R; c.beginPath(); c.arc(0, 0.02 * R, 0.88 * R, 0, TAU); c.stroke();
    H.glint(c, R, -0.32, -0.36, 0.34, 0.06, -0.65, 0.75); H.glint(c, R, 0.38, 0.42, 0.18, 0.03, -0.65, 0.4); } },

{ id:'tanghulu', name:'冰糖葫芦', mat:'frost', glassy:1, wax:0.95, crack:0.7, pitch:4800, price:20, soft:3, crisp:5, tint:'#ffe2e0', dough:'255,214,170', core:'clay', sheen:0.6, bump:0.08,
  desc:'一串红山楂裹着亮晶晶的冰糖壳，一咬…一捏“咔嚓”糖壳碎成玻璃渣，露出里面黄白的山楂肉。',
  inside:(x, y) => [[0.5, -0.62], [0.2, -0.27], [-0.1, 0.08], [-0.4, 0.43]].some(([cx, cy]) => circ(x, y, cx, cy, 0.31)) || seg(x, y, -0.4, 0.43, -0.82, 0.92, 0.05),
  paint(c, R, r){ c.fillStyle = '#d8c3a0'; c.fillRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R);
    c.strokeStyle = 'rgba(120,90,50,.35)'; c.lineWidth = 0.006 * R; for (let i = 0; i < 6; i++){ c.beginPath(); c.moveTo((-0.4 + (r() - 0.5) * 0.04) * R, 0.45 * R); c.lineTo((-0.82 + (r() - 0.5) * 0.04) * R, 0.92 * R); c.stroke(); }
    [[0.5, -0.62], [0.2, -0.27], [-0.1, 0.08], [-0.4, 0.43]].forEach(([x, y], i) => { const X = x * R, Y = y * R, rr = 0.31 * R;
      const g = c.createRadialGradient(X - rr * 0.35, Y - rr * 0.4, rr * 0.05, X, Y, rr * 1.05); g.addColorStop(0, '#f2404a'); g.addColorStop(0.5, '#c4121e'); g.addColorStop(1, '#6e050c');
      c.fillStyle = g; c.beginPath(); c.arc(X, Y, rr * 1.02, 0, TAU); c.fill();
      for (let k = 0; k < 26; k++){ const a = r() * TAU, q = Math.sqrt(r()) * rr * 0.9; H.dot(c, X + Math.cos(a) * q, Y + Math.sin(a) * q, (0.003 + r() * 0.004) * R, 'rgba(255,210,170,.6)'); }
      H.soft(c, X + rr * 0.15, Y - rr * 0.1, rr * 0.18, '60,10,10', 0.5);
      c.fillStyle = 'rgba(255,235,190,.35)'; c.beginPath(); c.ellipse(X + rr * 0.55, Y + rr * 0.7, rr * 0.5, rr * 0.16, -0.7, 0, TAU); c.fill();
      H.glint(c, R, x - 0.11, y - 0.13, 0.12, 0.035, -0.7, 0.95); H.glint(c, R, x + 0.15, y + 0.1, 0.06, 0.02, -0.7, 0.6); }); } },

{ id:'candyapple', name:'圣诞苹果糖', mat:'frost', glassy:1, wax:0.94, crack:0.85, pitch:4400, price:24, soft:4, crisp:5, tint:'#ffe0e0', dough:'255,244,214', core:'cream', fill:{ kind:'jam', amount:0.1 }, sheen:0.6, bump:0.08,
  desc:'整颗苹果裹一层红亮的硬糖，像玻璃一样反光；一捏“咔啦”碎成糖片，露出奶白的果肉，再捏挤出果酱。',
  inside:(x, y) => circ(x, y, -0.25, 0.12, 0.64) || circ(x, y, 0.25, 0.12, 0.64) || circ(x, y, 0, 0.34, 0.6) || seg(x, y, 0, -0.4, 0.06, -1.05, 0.045),
  paint(c, R, r){ H.base(c, R, ['#f0444c','#b80f1e','#5e0410'], -0.25, -0.2, 1.3);
    c.fillStyle = '#d9c09a'; c.fillRect(-0.06 * R, -1.2 * R, 0.16 * R, 0.68 * R);
    H.soft(c, 0, -0.38 * R, 0.16 * R, '70,8,12', 0.6);
    H.mottle(c, R, r, 10, ['255,90,90'], 0.08, 0.2, 0.25, 0.6);
    c.fillStyle = 'rgba(255,150,140,.35)'; c.beginPath(); c.ellipse(0.1 * R, 0.86 * R, 0.5 * R, 0.08 * R, 0, 0, TAU); c.fill();
    H.glint(c, R, -0.36, -0.12, 0.24, 0.07, -0.9, 0.95); H.glint(c, R, 0.42, -0.1, 0.1, 0.03, 0.9, 0.7); H.glint(c, R, 0.05, 0.62, 0.26, 0.03, 0, 0.35); } },

{ id:'takoyaki', name:'章鱼小丸子', mat:'dough', wax:0.6, crack:1.0, pitch:3000, price:20, soft:5, crisp:4, tint:'#fbe8cc', dough:'255,232,190', core:'water', sheen:0.18, bump:0.5,
  desc:'金黄的小丸子淋着亮亮的酱汁、挤上蛋黄酱，撒海苔粉和木鱼花；外皮一捏就破，里面是软到化开的水感芯。',
  inside:(x, y) => circ(x, y, 0, 0.03, 0.88),
  paint(c, R, r){ H.base(c, R, ['#efb868','#c27a32','#7a3e14'], -0.25, -0.35, 1.4);
    H.mottle(c, R, r, 30, ['120,58,18', '240,190,110'], 0.04, 0.12, 0.35, 0.85);
    const sauce = (k) => { c.beginPath(); for (let i = 0; i <= 72; i++){ const t = i / 72 * TAU, q = (0.57 + 0.05 * Math.sin(3 * t + 1) + 0.035 * Math.sin(7 * t + 2) + 0.09 * Math.max(0, Math.sin(t)) ** 10 * (1 + Math.sin(t * 9))) * k * R; const X = Math.cos(t) * q, Y = -0.04 * R + Math.sin(t) * q * 0.92; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.closePath(); };
    c.save(); c.filter = `blur(${(0.02 * R).toFixed(1)}px)`; c.fillStyle = 'rgba(70,30,8,.5)'; sauce(1.05); c.fill(); c.restore();
    { const sg = c.createRadialGradient(-0.15 * R, -0.2 * R, 0, 0, -0.04 * R, 0.62 * R); sg.addColorStop(0, '#6e3416'); sg.addColorStop(0.7, '#4a200a'); sg.addColorStop(1, '#3a1806');
      c.save(); c.filter = `blur(${(0.006 * R).toFixed(1)}px)`; c.fillStyle = sg; sauce(1); c.fill(); c.restore(); c.save(); sauce(0.98); c.clip(); H.mottle(c, R, r, 10, ['130,64,22'], 0.05, 0.15, 0.4, 0.6); c.restore(); }
    H.soft(c, -0.1 * R, -0.16 * R, 0.4 * R, '120,58,22', 0.5);
    c.lineCap = 'round'; c.lineJoin = 'round';
    // 蛋黄酱：来回挤两遍的细线，转弯是圆的，粗细不太匀
    const drz = (pts) => { for (const [col, w, o] of [['rgba(110,60,20,.25)', 0.02, 0.006], ['rgba(255,246,222,.92)', 0.013, 0], ['rgba(255,255,255,.6)', 0.004, -0.003]]){ c.strokeStyle = col; c.lineWidth = w * R; c.beginPath();
      pts.forEach(([x, y], i) => { if (!i) c.moveTo((x + o) * R, (y + o) * R); else { const [px, py] = pts[i - 1]; c.quadraticCurveTo((px + o) * R, (py + o) * R, ((px + x) / 2 + o) * R, ((py + y) / 2 + o) * R); } }); c.stroke(); } };
    for (const sw of [0, 1]){ const pts = []; for (let k = 0; k <= 8; k++){ const u = -0.5 + k * 0.125 + (r() - 0.5) * 0.05, h = Math.sqrt(Math.max(0, 0.29 - u * u)) * (0.7 + r() * 0.3) * (k % 2 ? 1 : -1); pts.push(sw ? [h * 0.9 + 0.05, u * 0.9 - 0.06] : [u + h * 0.2, h - 0.04]); } drz(pts); }
    for (let i = 0; i < 120; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.6 * R; H.dot(c, Math.cos(a) * q, Math.sin(a) * q, (0.004 + r() * 0.008) * R, r() > 0.3 ? '#3f7a1e' : '#6aa33a'); }
    // 木鱼花：薄薄卷起来的一片片，半透明的粉褐色，上面有细纹
    for (let i = 0; i < 11; i++){ c.save(); c.translate((r() - 0.5) * 0.8 * R, (r() - 0.6) * 0.7 * R); c.rotate(r() * TAU); const L = (0.11 + r() * 0.08) * R, W = L * (0.4 + r() * 0.2);
      c.fillStyle = `rgba(${(214 + r() * 26) | 0},${(156 + r() * 30) | 0},${(124 + r() * 20) | 0},.62)`; c.beginPath(); c.moveTo(-L, 0); c.bezierCurveTo(-L * 0.3, -W * 1.4, L * 0.4, -W * 0.6, L, -W * 0.2); c.bezierCurveTo(L * 0.4, W * 0.5, -L * 0.3, W * 0.6, -L, 0); c.fill();
      c.strokeStyle = 'rgba(120,70,50,.3)'; c.lineWidth = 0.003 * R; for (let k = 0; k < 3; k++){ c.beginPath(); c.moveTo(-L * 0.8, (k - 1) * W * 0.25); c.quadraticCurveTo(0, (k - 1.4) * W * 0.4, L * 0.8, (k - 1) * W * 0.2 - W * 0.2); c.stroke(); }
      c.fillStyle = 'rgba(255,240,230,.3)'; c.beginPath(); c.ellipse(-L * 0.2, -W * 0.3, L * 0.4, W * 0.15, 0, 0, TAU); c.fill(); c.restore(); }
    H.glint(c, R, -0.2, -0.3, 0.2, 0.05, -0.5, 0.7); H.glint(c, R, 0.25, 0.05, 0.1, 0.03, -0.5, 0.5); } },

{ id:'mooncake', name:'广式月饼', mat:'crust', wax:0.8, crack:1.05, pitch:2700, price:22, soft:4, crisp:4, tint:'#f8e2c2', dough:'214,160,96', core:'clay', fill:{ kind:'yolk', amount:0.1 }, sheen:0.24, bump:0.4,
  desc:'刷得油亮的饼皮压着花纹，一圈花边；壳裂开是绵密的莲蓉，正中间藏着一颗流油蛋黄。',
  inside:(x, y) => Math.hypot(x, y - 0.02) < 0.86 + 0.045 * Math.cos(12 * Math.atan2(y - 0.02, x)),
  paint(c, R, r){ H.base(c, R, ['#e8b064','#bd7a32','#874a18'], -0.2, -0.3, 1.4); H.soft(c, 0, 0, 0.5 * R, '150,80,24', 0.35);
    const ring = q => () => { c.beginPath(); c.arc(0, 0.02 * R, q * R, 0, TAU); };
    H.emboss(c, R, ring(0.74)); H.emboss(c, R, ring(0.58));
    for (let i = 0; i < 16; i++){ const a = i / 16 * TAU; H.emboss(c, R, () => { c.beginPath(); c.arc(Math.cos(a) * 0.66 * R, 0.02 * R + Math.sin(a) * 0.66 * R, 0.028 * R, 0, TAU); }, 0.014); }
    for (let i = 0; i < 8; i++){ const a = i / 8 * TAU + 0.2; H.emboss(c, R, () => { c.beginPath(); c.ellipse(Math.cos(a) * 0.3 * R, 0.02 * R + Math.sin(a) * 0.3 * R, 0.17 * R, 0.07 * R, a, 0, TAU); }); }
    H.emboss(c, R, () => { c.beginPath(); c.arc(0, 0.02 * R, 0.09 * R, 0, TAU); });
    H.grain(c, R, r, 400, ['#fff0c8', '#6a3410'], 0.002, 0.006, 0.95, 0.1, 0.3); H.glint(c, R, -0.3, -0.4, 0.3, 0.1, -0.6, 0.35); } },

{ id:'chocobar', name:'脆皮巧克力雪糕', mat:'crust', wax:0.85, crack:1.25, pitch:2400, price:22, soft:4, crisp:5, tint:'#efe2d6', dough:'255,246,224', core:'cream', sheen:0.32, bump:0.25,
  desc:'裹着碎杏仁的黑巧克力脆皮，一按“咔”裂成一大块一大块，露出里面奶白的香草雪糕。',
  inside:(x, y) => rrect(x, y, -0.46, -0.92, 0.46, 0.6, 0.3) || rrect(x, y, -0.08, 0.5, 0.08, 1.12, 0.06),
  paint(c, R, r){ H.base(c, R, ['#6a3a22','#43200f','#26100a'], -0.3, -0.4, 1.4);
    c.fillStyle = '#d8c09a'; c.fillRect(-0.1 * R, 0.6 * R, 0.2 * R, 0.6 * R); c.strokeStyle = 'rgba(150,110,60,.4)'; c.lineWidth = 0.005 * R; for (let i = 0; i < 4; i++){ c.beginPath(); c.moveTo((-0.06 + i * 0.04) * R, 0.62 * R); c.lineTo((-0.06 + i * 0.04) * R, 1.1 * R); c.stroke(); }
    c.strokeStyle = 'rgba(20,6,2,.35)'; c.lineWidth = 0.012 * R; for (let k = 0; k < 7; k++){ c.beginPath(); const y0 = (-0.75 + k * 0.2) * R; c.moveTo(-0.5 * R, y0); for (let i = 1; i <= 8; i++) c.lineTo((-0.5 + i * 0.125) * R, y0 + Math.sin(i * 1.3 + k) * 0.025 * R); c.stroke(); }
    for (let i = 0; i < 90; i++){ const x = (r() * 0.86 - 0.43) * R, y = (r() * 1.45 - 0.88) * R, s = (0.012 + r() * 0.026) * R; c.save(); c.translate(x, y); c.rotate(r() * TAU);
      c.fillStyle = r() > 0.5 ? '#e8c999' : '#c99a62'; c.beginPath(); for (let k = 0; k < 5; k++){ const a = k / 5 * TAU, q = s * (0.6 + r() * 0.6); k ? c.lineTo(Math.cos(a) * q, Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); c.restore(); }
    H.glint(c, R, -0.26, -0.55, 0.22, 0.05, -1.2, 0.5); H.glint(c, R, 0.28, -0.1, 0.18, 0.03, -1.3, 0.3); } },

{ id:'croissant', name:'黄油可颂', mat:'crust', wax:0.7, crack:0.9, pitch:3500, price:22, soft:4, crisp:5, tint:'#fbe6c4', dough:'255,236,196', core:'cloud', mt:{ peel:0.92, drop:0.75 }, sheen:0.24, bump:0.5,
  desc:'刷了蛋液的金棕色可颂，一节一节的起酥层；一捏，酥皮“簌簌”一片片往下掉，里面是蓬松的黄油芯。',
  inside: crescentIn(0, 0.42, 0.72, -3.0, -0.14, 0.3),
  paint(c, R, r){ H.base(c, R, ['#f2c476', '#d08a36', '#8a4a16'], -0.1, -0.4, 1.4); const cx = 0, cy = 0.42 * R, rr = 0.72 * R, a0 = -3.0, a1 = -0.14, N = 7;
    const wAt = s => (0.3 * Math.pow(Math.max(0, 1 - (2 * s - 1) ** 2), 0.7) + 0.05) * R * 1.2;
    const P = (a, d) => [cx + Math.cos(a) * (rr + d), cy + Math.sin(a) * (rr + d)];
    // 一节一节的起酥层：每节中间鼓起、金黄发亮，压在下一节上面，接缝处是烤得更深的褐色
    for (let i = 0; i < N; i++){ const s0 = i / N, s1 = (i + 1) / N, b0 = a0 + (a1 - a0) * s0, b1 = a0 + (a1 - a0) * s1, bm = (b0 + b1) / 2, w = wAt((s0 + s1) / 2), lean = (i - (N - 1) / 2) * 0.04;
      const band = (k) => { c.beginPath(); for (let j = 0; j <= 12; j++){ const t = j / 12, d = (t * 2 - 1) * w, [x, y] = P(b0 - k + lean * (1 - (t * 2 - 1) ** 2), d); j ? c.lineTo(x, y) : c.moveTo(x, y); }
        for (let j = 12; j >= 0; j--){ const t = j / 12, d = (t * 2 - 1) * w, [x, y] = P(b1 + k + lean * (1 - (t * 2 - 1) ** 2), d); c.lineTo(x, y); } c.closePath(); };
      c.save(); c.filter = `blur(${(0.01 * R).toFixed(1)}px)`; c.fillStyle = 'rgba(110,50,12,.45)'; band(0.012); c.fill(); c.restore();
      const [mx, my] = P(bm, 0), g = c.createRadialGradient(mx - 0.05 * R, my - 0.06 * R, 0, mx, my, w * 1.1);
      g.addColorStop(0, '#fcd890'); g.addColorStop(0.5, '#eaac54'); g.addColorStop(0.88, '#c8822e'); g.addColorStop(1, '#a8601e');
      c.fillStyle = g; band(-0.012); c.fill();
      // 层层的细纹：顺着这一节横过去，一道亮一道暗
      c.save(); band(-0.012); c.clip(); c.lineCap = 'round';
      for (let k = 0; k < 5; k++){ const f = (k + 0.5) / 5, ba = b0 + (b1 - b0) * f; c.strokeStyle = k % 2 ? 'rgba(255,232,180,.12)' : 'rgba(120,60,16,.08)'; c.lineWidth = (0.008 + r() * 0.008) * R; c.beginPath();
        for (let j = 0; j <= 10; j++){ const t = j / 10, d = (t * 2 - 1) * w * 0.95, [x, y] = P(ba + lean * (1 - (t * 2 - 1) ** 2) + Math.sin(t * 6 + k) * 0.01, d); j ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      c.restore(); }
    // 烤得焦一点的两头和边，表面零星的酥皮屑
    for (const a of [a0, a1]) H.soft(c, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, 0.22 * R, '104,46,10', 0.6);
    for (let i = 0; i < 160; i++){ const a = a0 + r() * (a1 - a0), d = (r() * 2 - 1) * 0.3 * R, [x, y] = P(a, d); c.save(); c.translate(x, y); c.rotate(r() * TAU); c.fillStyle = r() > 0.5 ? 'rgba(255,230,170,.4)' : 'rgba(110,52,14,.3)'; c.fillRect(0, 0, (0.01 + r() * 0.02) * R, (0.004 + r() * 0.005) * R); c.restore(); }
    H.glint(c, R, -0.18, -0.32, 0.26, 0.06, -0.2, 0.35); } },

{ id:'lizi', name:'糖炒栗子', mat:'crust', wax:0.9, crack:1.0, pitch:2900, price:18, soft:4, crisp:5, tint:'#f3e0cc', dough:'255,212,118', core:'clay', sheen:0.34, bump:0.25,
  desc:'油亮的深棕栗子壳，底下一块毛毛的浅色；壳又硬又脆，“咔”一声裂开，里面是金黄绵密的栗子肉。',
  inside:(x, y) => eggIn(0, 0.06, 0.8, 0.82, 0, 0.36)(x, y) && y < 0.72,
  paint(c, R, r){ H.base(c, R, ['#9a5530','#622e14','#371406'], -0.25, -0.4, 1.4);
    c.lineCap = 'round'; for (let i = 0; i < 40; i++){ const x0 = (r() * 1.4 - 0.7) * R; c.strokeStyle = r() > 0.5 ? 'rgba(30,8,2,.3)' : 'rgba(200,120,70,.18)'; c.lineWidth = (0.004 + r() * 0.006) * R; c.beginPath(); c.moveTo(x0 * 0.3, -0.78 * R); c.quadraticCurveTo(x0 * 1.1, 0, x0, 0.6 * R); c.stroke(); }
    const g = c.createLinearGradient(0, 0.36 * R, 0, 0.72 * R); g.addColorStop(0, 'rgba(206,170,120,0)'); g.addColorStop(0.3, 'rgba(206,170,120,.95)'); g.addColorStop(1, '#b08a5c'); c.fillStyle = g; c.fillRect(-R, 0.36 * R, 2 * R, 0.5 * R);
    c.save(); c.beginPath(); c.rect(-R, 0.42 * R, 2 * R, 0.5 * R); c.clip(); H.grain(c, R, r, 600, ['#8a6a44', '#e8d0a8'], 0.003, 0.008, 0.9, 0.2, 0.5); c.restore(); // 颗粒只撒在下面那块毛毛的浅色上
    c.strokeStyle = 'rgba(230,210,180,.8)'; c.lineWidth = 0.008 * R; for (let i = 0; i < 6; i++){ c.beginPath(); c.moveTo(0, -0.74 * R); c.lineTo((r() - 0.5) * 0.12 * R, (-0.86 - r() * 0.06) * R); c.stroke(); }
    H.glint(c, R, -0.28, -0.3, 0.3, 0.08, -1.1, 0.6); H.glint(c, R, 0.32, -0.1, 0.14, 0.03, 1.1, 0.35); } },

// ---------- 创意款：不是吃的，但摸起来、听起来都像真的 ----------
{ id:'geode', name:'紫晶洞原石', idea:1, mat:'crust', wax:1, crack:1.15, pitch:1700, price:28, soft:3, crisp:5, tint:'#ece6f2', dough:'112,52,168', core:'clay', mix:[{ kind:'glitter', n:2200 }], sheen:0.05, bump:0.9,
  desc:'一块灰扑扑的石头，按下去“咔”地裂开，里面是一窝亮紫色的晶洞，碎晶一闪一闪；越掰开越多。',
  inside: blobIn(0, 0.02, 0.84, 0.16, 3.3, 1.08, 0.9),
  paint(c, R, r){ H.base(c, R, ['#aaa196','#878075','#5d564d'], -0.25, -0.35, 1.4);
    H.mottle(c, R, r, 40, ['80,72,62', '190,182,170', '150,110,80'], 0.06, 0.2, 0.3, 1.0);
    H.grain(c, R, r, 2600, ['#2a2622', '#f2eee6', '#9a6a48', '#6a625a'], 0.002, 0.008, 1.0, 0.2, 0.7);
    c.lineCap = 'round'; for (let i = 0; i < 4; i++){ let x = (r() - 0.5) * 1.6 * R, y = (r() - 0.5) * 1.6 * R, a = r() * TAU; c.strokeStyle = 'rgba(235,230,220,.45)'; c.lineWidth = (0.006 + r() * 0.008) * R; c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 8; k++){ a += (r() - 0.5) * 0.7; x += Math.cos(a) * 0.1 * R; y += Math.sin(a) * 0.1 * R; c.lineTo(x, y); } c.stroke(); } } },

{ id:'ice', name:'冰川冰块', idea:1, mat:'frost', glassy:1, wax:0.95, crack:0.8, pitch:5200, price:24, soft:3, crisp:5, tint:'#e6f4fb', dough:'204,232,252', core:'water', sheen:0.6, bump:0.06,
  desc:'一块透着蓝的老冰，里面冻着细细的裂纹和小气泡；一捏“咔啦咔啦”像踩碎冰面，芯是凉凉的水感泥。',
  inside:(x, y) => { const ca = Math.cos(0.22), sa = Math.sin(0.22), u = x * ca + y * sa, v = -x * sa + y * ca; return rrect(u, v, -0.72, -0.66, 0.72, 0.66, 0.24); },
  paint(c, R, r){ H.base(c, R, ['#f6fcff','#d2ebf8','#a6cfe8'], -0.3, -0.35, 1.4);
    H.mottle(c, R, r, 16, ['255,255,255'], 0.1, 0.3, 0.35, 0.8); H.mottle(c, R, r, 10, ['140,190,225'], 0.1, 0.25, 0.25, 0.7);
    for (let i = 0; i < 10; i++){ const a = r() * TAU, x = (r() - 0.5) * 1.2 * R, y = (r() - 0.5) * 1.2 * R, L = (0.2 + r() * 0.5) * R;
      c.fillStyle = 'rgba(255,255,255,.12)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.lineTo(x + Math.cos(a + 0.4) * L * 0.6, y + Math.sin(a + 0.4) * L * 0.6); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 0.006 * R; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); c.stroke(); }
    for (let i = 0; i < 50; i++){ const x = (r() - 0.5) * 1.3 * R, y = (r() - 0.5) * 1.3 * R, rr = (0.004 + r() * 0.014) * R; c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 0.003 * R; c.beginPath(); c.arc(x, y, rr, 0, TAU); c.stroke(); H.dot(c, x - rr * 0.3, y - rr * 0.3, rr * 0.3, 'rgba(255,255,255,.9)'); }
    H.glint(c, R, -0.35, -0.42, 0.34, 0.05, -0.45, 0.85); H.glint(c, R, 0.4, 0.3, 0.2, 0.03, -0.45, 0.45); } },

{ id:'lavarock', name:'熔岩火山石', idea:1, mat:'crust', wax:1, crack:1.1, pitch:1500, price:28, soft:4, crisp:5, tint:'#f1e2da', dough:'255,104,24', core:'malt', fill:{ kind:'magma', amount:0.12 }, sheen:0.05, bump:1,
  desc:'黑乎乎、满是气孔的火山石，缝里透着橙红的光；一捏裂开，里面是滚烫颜色的熔岩芯，最后爆出一滩岩浆。',
  inside: blobIn(0, 0, 0.86, 0.2, 5.2, 1.05, 0.92),
  paint(c, R, r){ H.base(c, R, ['#4c4240','#2c2624','#161211'], -0.25, -0.35, 1.4);
    H.mottle(c, R, r, 22, ['110,46,28', '80,70,66'], 0.08, 0.22, 0.35, 0.9);
    for (let i = 0; i < 520; i++){ const x = (r() * 2 - 1) * R, y = (r() * 2 - 1) * R, rr = (0.004 + Math.pow(r(), 2) * 0.03) * R; H.dot(c, x + rr * 0.25, y + rr * 0.3, rr, 'rgba(120,108,100,.35)'); H.dot(c, x, y, rr, 'rgba(8,6,6,.85)'); }
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < 5; i++){ let x = (r() - 0.5) * 1.2 * R, y = (r() - 0.5) * 1.2 * R, a = r() * TAU; const pts = [[x, y]]; for (let k = 0; k < 7; k++){ a += (r() - 0.5) * 1.2; x += Math.cos(a) * 0.09 * R; y += Math.sin(a) * 0.09 * R; pts.push([x, y]); }
      for (const [w, col] of [[0.05, 'rgba(255,90,20,.18)'], [0.016, 'rgba(255,120,30,.8)'], [0.006, 'rgba(255,220,120,.9)']]){ c.strokeStyle = col; c.lineWidth = w * R; c.beginPath(); pts.forEach(([px, py], k) => k ? c.lineTo(px, py) : c.moveTo(px, py)); c.stroke(); } } } },

{ id:'mud', name:'龟裂泥块', idea:1, mat:'dough', wax:0.7, crack:1.25, pitch:2100, price:22, soft:4, crisp:5, tint:'#f1e4d2', dough:'116,80,56', core:'clay', mix:['perlite'], sheen:0.04, bump:0.85,
  desc:'晒干的河床泥巴，表面一块块龟裂；一按“咔嚓”整块塌开，里面是湿润的深色泥，拌了珍珠岩，越捏越像踩雪一样沙沙响。',
  inside: blobIn(0, 0.02, 0.86, 0.12, 1.7, 1.12, 0.86),
  paint(c, R, r){ H.base(c, R, ['#dcc19a','#bf9f74','#977751'], -0.25, -0.35, 1.4);
    H.mottle(c, R, r, 30, ['150,118,80', '236,216,186'], 0.08, 0.22, 0.35, 1.0);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < 26; i++){ let x = (r() - 0.5) * 1.9 * R, y = (r() - 0.5) * 1.7 * R, a = r() * TAU; c.strokeStyle = 'rgba(90,62,36,.4)'; c.lineWidth = (0.006 + r() * 0.01) * R; c.beginPath(); c.moveTo(x, y);
      for (let k = 0; k < 5; k++){ a += (r() - 0.5) * 1.3; x += Math.cos(a) * 0.08 * R; y += Math.sin(a) * 0.08 * R; c.lineTo(x, y); } c.stroke(); }
    H.grain(c, R, r, 1400, ['#7a5a3a', '#f4e6cc'], 0.002, 0.007, 1.0, 0.15, 0.45); } },

{ id:'butter', name:'千层黄油脆皮', idea:1, mat:'crust', wax:1, crack:0.7, pitch:3700, price:26, soft:4, crisp:5, tint:'#fff5d6', dough:'255,246,206', core:'cream', mt:{ peel:0.95, drop:0.8 }, sheen:0.3, bump:0.2,
  desc:'手作圈说的“黄油脆皮”：一块黄油外面刷了三十层蜡，壳最厚最脆；每按一下都“咔嚓咔嚓”掉一大把碎皮。',
  inside:(x, y) => { const ca = Math.cos(-0.16), sa = Math.sin(-0.16), u = x * ca + y * sa, v = -x * sa + y * ca; return rrect(u, v, -0.74, -0.48, 0.74, 0.48, 0.1); },
  paint(c, R, r){ H.base(c, R, ['#fff8d8','#f8e8a8','#ecd486'], -0.3, -0.35, 1.4); H.mottle(c, R, r, 12, ['255,252,232', '236,214,140'], 0.1, 0.3, 0.3, 0.9);
    c.save(); c.rotate(-0.16); for (let i = 0; i < 3; i++){ const y = (-0.3 + i * 0.27 + (r() - 0.5) * 0.12) * R; c.strokeStyle = 'rgba(200,160,60,.28)'; c.lineWidth = 0.012 * R; c.beginPath(); c.moveTo(-0.8 * R, y); c.bezierCurveTo(-0.3 * R, y + 0.03 * R, 0.3 * R, y - 0.03 * R, 0.8 * R, y + 0.01 * R); c.stroke();
      c.strokeStyle = 'rgba(255,252,230,.4)'; c.lineWidth = 0.008 * R; c.beginPath(); c.moveTo(-0.8 * R, y - 0.014 * R); c.bezierCurveTo(-0.3 * R, y + 0.016 * R, 0.3 * R, y - 0.044 * R, 0.8 * R, y - 0.004 * R); c.stroke(); }
    c.strokeStyle = 'rgba(210,170,80,.25)'; c.lineWidth = 0.05 * R; c.beginPath(); c.roundRect(-0.74 * R, -0.48 * R, 1.48 * R, 0.96 * R, 0.1 * R); c.stroke(); c.restore();
    H.glint(c, R, -0.3, -0.3, 0.4, 0.08, -0.16, 0.45); } },

// ---------- 面团：按哪儿留哪儿 ----------
// ---------- 麻薯：一扯就拉长 ----------
{ id:'daifuku', name:'草莓大福', mat:'mochi', wax:0.3, crack:0.85, pitch:2600, price:20, soft:5, crisp:3, tint:'#fff0f3', dough:'255,250,250', fill:{ kind:'cream' }, sheen:0.08, bump:0.2,
  desc:'雪白的糯米皮扑着一层薄粉，隐约透出里面那颗红草莓；糯米皮最软最黏，拖一下能拉出丝，多捏几下奶油会“噗”地爆出来。',
  inside:(x, y) => ell(x, y, 0, 0.06, 0.96, 0.9),
  paint(c, R, r){ H.base(c, R, ['#ffffff', '#fbf7f6', '#e9dfdd']);
    H.soft(c, 0.06 * R, 0.02 * R, 0.5 * R, '255,130,150', 0.2); H.soft(c, 0.08 * R, 0.05 * R, 0.28 * R, '236,70,100', 0.14);
    H.mottle(c, R, r, 30, ['255,255,255'], 0.08, 0.2, 0.5, 0.9);
    H.grain(c, R, r, 900, ['#ffffff', '#f2ecec'], 0.003, 0.008, 0.95, 0.4, 0.9);
    c.strokeStyle = 'rgba(190,170,170,.16)'; c.lineWidth = 0.012 * R; for (let i = 0; i < 5; i++){ c.beginPath(); c.arc(0, 0.06 * R, (0.8 + i * 0.022) * R, 0.9 + i * 0.1, 1.5 + i * 0.12); c.stroke(); } } },

// ---------- 厚壳：先顶手再塌 ----------
{ id:'bolo', name:'菠萝包', mat:'crust', wax:1, crack:1.25, pitch:2200, price:20, soft:3, crisp:5, tint:'#ffefcf', dough:'255,244,214',
  desc:'酥皮最厚，第一下按不动，再用点力，“咔”一声整块塌下去。',
  inside:(x, y) => ell(x, y, 0, 0.06, 0.98, 0.86),
  paint(c, R, r){ H.base(c, R, ['#ffeaa6','#f8c560','#e39b38']);
    c.strokeStyle = 'rgba(175,100,25,.55)'; c.lineWidth = 0.03 * R;
    for (let k = -8; k <= 8; k++){ c.beginPath(); c.moveTo((k * 0.22 - 1.2) * R, -1.2 * R); c.lineTo((k * 0.22 + 1.2) * R, 1.2 * R); c.stroke();
      c.beginPath(); c.moveTo((k * 0.22 + 1.2) * R, -1.2 * R); c.lineTo((k * 0.22 - 1.2) * R, 1.2 * R); c.stroke(); }
    for (let i = 0; i < 70; i++) H.soft(c, (r() * 2 - 1) * R, (r() * 2 - 1) * R, (0.04 + r() * 0.06) * R, '255,248,210', 0.45); } },

// ---------- 糖霜：沙沙掉渣 ----------
// ---------- 流心：一压就摊开 ----------
{ id:'peach', name:'水蜜桃流心', mat:'slime', wax:0.6, crack:0.9, pitch:3600, price:22, soft:5, crisp:4, tint:'#ffe3dc', dough:'255,226,206', fill:{ kind:'peach' }, sheen:0.08, bump:0.22,
  desc:'熟透的水蜜桃：奶黄底上晕开一大片桃红，表面一层细细的绒毛，中间一道浅浅的缝。里面是能拉丝的软芯，再捏会爆出亮晶晶的桃桃酱。',
  inside:(x, y) => circ(x, y, -0.28, 0.08, 0.74) || circ(x, y, 0.28, 0.08, 0.74) || circ(x, y, 0, 0.3, 0.7),
  paint(c, R, r){ H.base(c, R, ['#ffeccc', '#ffc6a6', '#f28a8a'], -0.3, -0.35, 1.5);
    H.soft(c, 0.35 * R, 0.2 * R, 0.75 * R, '236,70,96', 0.5); H.soft(c, 0.2 * R, 0.38 * R, 0.4 * R, '206,40,70', 0.3); H.soft(c, -0.45 * R, -0.3 * R, 0.5 * R, '255,240,190', 0.55);
    H.grain(c, R, r, 260, ['#d83a5a', '#ff8a8a'], 0.002, 0.005, 1, 0.2, 0.5);
    const seam = (o, col, w) => { c.strokeStyle = col; c.lineWidth = w * R; c.lineCap = 'round'; c.beginPath(); c.moveTo(o * R, -0.6 * R); c.bezierCurveTo((0.14 + o) * R, -0.1 * R, (-0.1 + o) * R, 0.4 * R, (0.04 + o) * R, 0.86 * R); c.stroke(); };
    for (let k = 0; k < 3; k++) seam(0.012, 'rgba(190,60,80,.08)', 0.04 + k * 0.035); seam(0, 'rgba(180,50,70,.22)', 0.012); seam(-0.035, 'rgba(255,232,220,.22)', 0.03);
    H.soft(c, 0.01 * R, -0.6 * R, 0.1 * R, '150,70,50', 0.4);
    for (let i = 0; i < 1600; i++) H.dot(c, (r() - 0.5) * 2 * R, (r() - 0.5) * 2 * R, (0.002 + r() * 0.003) * R, 'rgba(255,255,255,.22)'); } },

// ---------- 爆浆：憋着劲捏，捏到壳一破，里面的馅“噗”地涌出一大坨 ----------
{ id:'canele', name:'可露丽', mat:'crust', wax:0.95, crack:1.2, pitch:2300, price:26, soft:3, crisp:5, tint:'#f6e2d2', dough:'255,236,196', fill:{ kind:'cream' },
  desc:'焦糖色的硬壳带一圈圈棱，“咔”一声塌下去，奶油泥芯里挤出一大坨白奶油。',
  inside:(x, y) => Math.hypot(x, y) < 0.86 + 0.06 * Math.cos(10 * (Math.atan2(y, x) - 0.31)),
  paint(c, R, r){ H.base(c, R, ['#c8702f','#8c3c15','#5a2108'], -0.2, -0.3, 1.5); c.lineCap = 'round';
    for (let i = 0; i < 10; i++){ const a = i / 10 * TAU + 0.31 + Math.PI / 10; c.strokeStyle = 'rgba(55,16,4,.55)'; c.lineWidth = 0.05 * R; c.beginPath(); c.moveTo(Math.cos(a) * 0.32 * R, Math.sin(a) * 0.32 * R); c.lineTo(Math.cos(a) * 0.98 * R, Math.sin(a) * 0.98 * R); c.stroke();
      const b = a - 0.17; c.strokeStyle = 'rgba(245,160,90,.35)'; c.lineWidth = 0.026 * R; c.beginPath(); c.moveTo(Math.cos(b) * 0.34 * R, Math.sin(b) * 0.34 * R); c.lineTo(Math.cos(b) * 0.9 * R, Math.sin(b) * 0.9 * R); c.stroke(); }
    H.el(c, R, 0, 0, 0.3, 0.3, '#4a1906'); H.soft(c, -0.08 * R, -0.1 * R, 0.26 * R, '205,115,55', 0.65); H.soft(c, -0.4 * R, -0.42 * R, 0.32 * R, '255,205,150', 0.35);
    H.speck(c, R, r, 60, ['rgba(255,190,120,.35)', 'rgba(60,20,5,.3)'], 0.006, 0.016, 0.9); } },

{ id:'puff', name:'爆浆泡芙', mat:'crust', wax:0.7, crack:1.05, pitch:2900, price:24, soft:4, crisp:5, tint:'#fff1d6', dough:'255,246,226', fill:{ kind:'custard' },
  desc:'金黄的脆皮泡芙，皮上一块块酥粒；捏扁了，黄澄澄的卡仕达酱从裂口一涌而出。',
  inside:(x, y) => circ(x, y, 0, 0.05, 0.78) || circ(x, y, -0.46, -0.28, 0.42) || circ(x, y, 0.46, -0.28, 0.42) || circ(x, y, -0.5, 0.36, 0.4) || circ(x, y, 0.5, 0.38, 0.4) || circ(x, y, 0, -0.58, 0.38) || circ(x, y, 0, 0.66, 0.34),
  paint(c, R, r){ H.base(c, R, ['#ffdb8e','#eaa94c','#c47a26']);
    for (let i = 0; i < 110; i++){ const x = (r() * 2.2 - 1.1) * R, y = (r() * 2.2 - 1.1) * R, n = 6, rr = (0.07 + r() * 0.06) * R; c.beginPath();
      for (let k = 0; k < n; k++){ const a = k / n * TAU + r() * 0.5, q = rr * (0.7 + r() * 0.4); k ? c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      c.closePath(); c.fillStyle = `rgba(255,${222 + (r() * 20) | 0},150,.5)`; c.fill(); c.strokeStyle = 'rgba(150,80,20,.3)'; c.lineWidth = 0.012 * R; c.stroke(); }
    H.speck(c, R, r, 260, ['rgba(255,255,255,.85)'], 0.004, 0.011, 1.0); H.eyes(c, R, 0.06, 0.24, 0.06); H.mouth(c, R, 0.17, 0.09, '#6a3a14'); H.cheeks(c, R, 0.16, 0.42, '255,110,90', 0.45); } },

{ id:'macaron', name:'草莓马卡龙', mat:'frost', wax:0.6, crack:0.8, pitch:4400, price:24, soft:4, crisp:5, tint:'#ffe6ee', dough:'255,236,240', core:'cream', fill:{ kind:'jam' },
  desc:'粉色糖壳一捏沙沙碎，裙边一圈小褶；里面夹着草莓酱，挤着挤着就爆出来。',
  inside:(x, y) => Math.hypot(x, y - 0.02) < 0.9 + 0.025 * Math.sin(48 * Math.atan2(y - 0.02, x)),
  paint(c, R, r){ H.base(c, R, ['#ffe0ea','#ffbcd1','#f59ab8']);
    for (let i = 0; i < 140; i++){ const a = r() * TAU, q = (0.82 + r() * 0.12) * R; H.dot(c, Math.cos(a) * q, 0.02 * R + Math.sin(a) * q, (0.02 + r() * 0.025) * R, r() > 0.5 ? '#ffd2e0' : '#ea8fae'); }
    H.soft(c, -0.25 * R, -0.3 * R, 0.5 * R, '255,240,245', 0.55); H.eyes(c, R, 0.05, 0.26, 0.06); H.mouth(c, R, 0.17, 0.09); H.cheeks(c, R, 0.17, 0.44, '255,90,130', 0.5); } },

{ id:'donut', name:'草莓甜甜圈', mat:'dough', wax:0.55, crack:1, pitch:3000, price:22, soft:4, crisp:4, tint:'#ffe8ee', dough:'255,244,226', core:'cloud', fill:{ kind:'jam' }, sheen:0.3,
  desc:'炸得金黄的甜甜圈，侧面一圈浅浅的白线；淋着粉色草莓糖霜、撒着冻干草莓碎和白巧克力丝。围着圈捏，草莓酱会从裂口爆出来。',
  inside:(x, y) => { const d = Math.hypot(x, y - 0.03); return d < 0.95 && d > 0.3; }, hole:[0, 0.03, 0.3],
  paint(c, R, r){ H.base(c, R, ['#f2c482', '#d8944a', '#a8642a']);
    c.strokeStyle = 'rgba(255,238,206,.7)'; c.lineWidth = 0.05 * R; c.beginPath(); c.arc(0, 0.03 * R, 0.91 * R, 0, TAU); c.stroke();
    H.mottle(c, R, r, 20, ['160,90,30', '250,210,150'], 0.05, 0.14, 0.3, 0.95);
    const gp = () => { c.beginPath(); for (let i = 0; i <= 160; i++){ const a = i / 160 * TAU, q = (0.78 + 0.045 * Math.sin(5 * a + 1) + 0.03 * Math.sin(11 * a + 2) + 0.07 * Math.max(0, Math.sin(3 * a + 0.5)) ** 8) * R;
      i ? c.lineTo(Math.cos(a) * q, 0.03 * R + Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, 0.03 * R + Math.sin(a) * q); } c.closePath(); };
    c.fillStyle = 'rgba(120,50,20,.25)'; c.save(); c.translate(0.012 * R, 0.02 * R); gp(); c.fill(); c.restore();
    const gl = c.createRadialGradient(-0.3 * R, -0.3 * R, 0.1 * R, 0, 0.03 * R, 0.85 * R); gl.addColorStop(0, '#ffc6d4'); gl.addColorStop(0.6, '#f59cb4'); gl.addColorStop(1, '#de7c98'); c.fillStyle = gl; gp(); c.fill();
    c.save(); gp(); c.clip(); H.mottle(c, R, r, 10, ['255,222,232'], 0.08, 0.2, 0.4, 0.8);
    for (let i = 0; i < 26; i++){ const a = r() * TAU, q = 0.4 + r() * 0.34; c.save(); c.translate(Math.cos(a) * q * R, (0.03 + Math.sin(a) * q) * R); c.rotate(r() * TAU); const s = (0.018 + r() * 0.022) * R;
      c.fillStyle = '#c4263c'; c.beginPath(); for (let k = 0; k < 6; k++){ const b = k / 6 * TAU, qq = s * (0.6 + r() * 0.5); k ? c.lineTo(Math.cos(b) * qq, Math.sin(b) * qq) : c.moveTo(Math.cos(b) * qq, Math.sin(b) * qq); } c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,196,206,.85)'; c.beginPath(); c.arc(0, 0, s * 0.3, 0, TAU); c.fill(); c.restore(); }
    c.lineCap = 'round'; c.lineJoin = 'round'; const zz = []; for (let k = 0; k <= 11; k++){ const x = -0.82 + k * 0.15 + (r() - 0.5) * 0.04, h = Math.sqrt(Math.max(0, 0.72 - x * x)); zz.push([x, 0.03 + (k % 2 ? 1 : -1) * h * (0.85 + r() * 0.1)]); }
    for (const [col, w, o] of [['rgba(140,60,40,.25)', 0.02, 0.006], ['#fffaf0', 0.013, 0]]){ c.strokeStyle = col; c.lineWidth = w * R; c.beginPath(); zz.forEach(([x, y], k) => k ? c.lineTo((x + o) * R, (y + o) * R) : c.moveTo((x + o) * R, (y + o) * R)); c.stroke(); }
    c.restore(); H.glint(c, R, -0.42, -0.4, 0.22, 0.07, -0.75, 0.5); } },

{ id:'tangyuan', name:'黑芝麻冰汤圆', mat:'mochi', wax:0.3, crack:0.8, pitch:3500, price:22, soft:5, crisp:3, tint:'#f1f1f3', dough:'255,255,255', core:'mochi', fill:{ kind:'sesame' },
  desc:'雪白的糯米团子，软糯能拉丝；捏到皮一破，黑芝麻馅流出来一大坨。',
  inside:(x, y) => ell(x, y, 0, 0.06, 0.96, 0.9),
  paint(c, R, r){ H.base(c, R, ['#ffffff','#f6f6f6','#e4e4e6']);
    H.speck(c, R, r, 220, ['rgba(255,255,255,.95)', 'rgba(230,232,240,.8)'], 0.004, 0.012); H.soft(c, 0.1 * R, 0.2 * R, 0.5 * R, '120,120,130', 0.08);
    H.eyes(c, R, 0.02, 0.24, 0.055); H.mouth(c, R, 0.13, 0.08); H.cheeks(c, R, 0.12, 0.4, '255,140,160', 0.4); } },

{ id:'mantou', name:'炼乳小馒头', mat:'cloud', wax:0.4, crack:0.85, pitch:3700, price:22, soft:5, crisp:4, tint:'#fff3d8', dough:'255,250,238', fill:{ kind:'milk' },
  desc:'炸得金黄的小馒头，里面是蓬松的云朵泥；一挤，炼乳顺着裂口淌下来。',
  inside:(x, y) => rrect(x, y, -0.95, -0.72, 0.95, 0.86, 0.45),
  paint(c, R, r){ H.base(c, R, ['#fff3cf','#f7d590','#e5b25e']);
    for (let i = 0; i < 26; i++) H.soft(c, (r() * 1.7 - 0.85) * R, (r() * 1.4 - 0.65) * R, (0.06 + r() * 0.1) * R, '190,120,40', 0.25);
    c.strokeStyle = 'rgba(200,140,60,.35)'; c.lineWidth = 0.02 * R; for (const x of [-0.45, 0, 0.45]){ c.beginPath(); c.moveTo(x * R, -0.66 * R); c.quadraticCurveTo((x + 0.06) * R, 0.1 * R, x * R, 0.8 * R); c.stroke(); }
    H.eyes(c, R, 0.06, 0.28, 0.06); H.mouth(c, R, 0.18, 0.09, '#6a3a14'); H.cheeks(c, R, 0.18, 0.48, '255,120,90', 0.45); } },

// ---------- 夹心料：芯里拌了珍珠、闪粉、珍珠岩、泡沫粒……壳裂开才看得见，捏着捏着珠子会“啵”地挤出来 ----------
{ id:'brownmilk', name:'黑糖珍珠牛奶砖', mat:'dough', wax:0.5, crack:1, pitch:3200, price:22, soft:4, crisp:4, tint:'#f7ede3', dough:'255,250,242', core:'clay', mix:['boba'], sheen:0.2,
  desc:'奶白的牛奶砖，顶上淌下一道道黑糖虎纹；面团里藏着黑糖珍珠，壳裂开一捏，珍珠“啵”地挤出来。',
  inside:(x, y) => rrect(x, y, -0.84, -0.84, 0.84, 0.92, 0.3),
  paint(c, R, r){ H.base(c, R, ['#fffaf2', '#f6ecdc', '#e6d2b8']);
    // 黑糖纹：像黑糖在奶里化开，一道道晕开的大理石纹，外面一圈浅褐、中间深
    const swirl = (pts, w, col, bl) => { c.save(); c.filter = `blur(${(bl * R).toFixed(1)}px)`; c.strokeStyle = col; c.lineWidth = w * R; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
      pts.forEach(([x, y], i) => { if (!i) c.moveTo(x * R, y * R); else { const [px, py] = pts[i - 1]; c.quadraticCurveTo(px * R, py * R, (px + x) / 2 * R, (py + y) / 2 * R); } }); c.stroke(); c.restore(); };
    for (let i = 0; i < 5; i++){ const pts = []; let x = -1.0 + r() * 0.2, y = -0.8 + i * 0.4 + (r() - 0.5) * 0.12, a = (r() - 0.5) * 0.5; for (let k = 0; k < 10; k++){ pts.push([x, y]); a += (r() - 0.5) * 1.1; a = Math.max(-0.9, Math.min(0.9, a)); x += Math.cos(a) * 0.24; y += Math.sin(a) * 0.14; }
      swirl(pts, 0.17 + r() * 0.1, 'rgba(178,112,58,.26)', 0.035); swirl(pts, 0.07 + r() * 0.04, 'rgba(142,78,34,.4)', 0.012); swirl(pts, 0.018 + r() * 0.012, 'rgba(98,48,16,.5)', 0.004); }
    H.soft(c, -0.3 * R, -0.4 * R, 0.5 * R, '255,255,255', 0.3); } },

{ id:'snowball', name:'沙沙雪球', mat:'frost', wax:0.5, crack:0.8, pitch:4600, price:20, soft:4, crisp:5, tint:'#eef7ff', dough:'248,251,255', core:'cloud', mix:['perlite'],
  desc:'冰蓝色的小雪球，芯里拌了珍珠岩；一捏“沙沙沙”，越捏越细，最后碎成一层白粉就没声了。',
  inside:(x, y) => Math.hypot(x, y - 0.04) < 0.9 + 0.03 * Math.sin(7 * Math.atan2(y - 0.04, x)),
  paint(c, R, r){ H.base(c, R, ['#ffffff','#e3f2ff','#bcdcf5']);
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.018 * R; c.lineCap = 'round';
    for (let i = 0; i < 7; i++){ const x = (r() * 1.3 - 0.65) * R, y = (r() * 1.3 - 0.6) * R, s = (0.06 + r() * 0.05) * R; for (let k = 0; k < 3; k++){ const a = k * Math.PI / 3; c.beginPath(); c.moveTo(x - Math.cos(a) * s, y - Math.sin(a) * s); c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); c.stroke(); } }
    H.speck(c, R, r, 120, ['rgba(255,255,255,.95)'], 0.006, 0.014, 0.85); H.eyes(c, R, 0.06, 0.26, 0.06); H.mouth(c, R, 0.18, 0.08, '#4a5a7a'); H.cheeks(c, R, 0.18, 0.44, '255,150,180', 0.5); } },

{ id:'ricebar', name:'米花糖方块', mat:'crust', wax:0.6, crack:1.1, pitch:2800, price:18, soft:3, crisp:5, tint:'#fff1d6', dough:'255,244,220', core:'clay', mix:['perlite', { kind:'foam', n:40, cols:['255,214,120', '255,186,120', '255,240,200'] }],
  desc:'金黄的米花糖，厚壳一掰咔嚓响；芯里是珍珠岩和小泡沫粒，捏着沙沙、按着咔咔。',
  inside:(x, y) => rrect(x, y, -0.96, -0.62, 0.96, 0.7, 0.22),
  paint(c, R, r){ H.base(c, R, ['#fff0c8','#f6d48a','#e2ae58']);
    for (let i = 0; i < 260; i++){ const x = (r() * 2 - 1) * 0.95, y = -0.6 + r() * 1.28; H.el(c, R, x, y, 0.03 + r() * 0.03, 0.018 + r() * 0.015, r() > 0.6 ? 'rgba(255,250,235,.9)' : r() > 0.5 ? 'rgba(236,180,90,.8)' : 'rgba(250,224,160,.9)', r() * TAU); }
    H.soft(c, -0.4 * R, -0.3 * R, 0.5 * R, '255,250,230', 0.5); H.eyes(c, R, 0.02, 0.3, 0.065); H.mouth(c, R, 0.16, 0.09, '#6a3a14'); H.cheeks(c, R, 0.16, 0.5, '255,120,90', 0.45); } },

// ---------- 隐藏款：邀请好友解锁（也能用捏币换） ----------
{ id:'pearlshell', name:'人鱼珍珠贝', mat:'dough', wax:0.5, crack:0.95, pitch:3600, price:26, soft:4, crisp:4, tint:'#eef0ff', dough:'255,246,250', core:'cream', mix:['pearl', { kind:'glitter', n:900 }], lock:{ friends:1, coins:200 },
  desc:'隐藏款。镭射色的扇贝壳，奶油泥芯里藏着一颗颗珍珠；壳裂开再捏，珍珠“啵”地挤出来，在桌上一戳“叮嗒”滚开。',
  inside:(x, y) => { const dy = 0.72 - y, a = Math.atan2(x, dy), q = Math.hypot(x, dy); return (dy > 0 && Math.abs(a) < 1.15 && q < 1.2 + 0.05 * Math.cos(a * 18)) || rrect(x, y, -0.36, 0.48, 0.36, 0.86, 0.1); },
  paint(c, R, r){ const g = c.createLinearGradient(-R, -R, R, R); g.addColorStop(0, '#ffd6ec'); g.addColorStop(0.35, '#e6d9ff'); g.addColorStop(0.65, '#cdf3ff'); g.addColorStop(1, '#d8ffe9'); c.fillStyle = g; c.fillRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R);
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.035 * R; c.lineCap = 'round'; for (let i = -4; i <= 4; i++){ const a = i * 0.26; c.beginPath(); c.moveTo(0, 0.7 * R); c.lineTo(Math.sin(a) * 1.15 * R, (0.72 - Math.cos(a) * 1.15) * R); c.stroke(); }
    H.soft(c, -0.3 * R, -0.3 * R, 0.6 * R, '255,255,255', 0.5); H.pearl(c, 0, 0.62 * R, 0.13 * R, '255,250,246');
    H.eyes(c, R, -0.05, 0.28, 0.06); H.mouth(c, R, 0.08, 0.08); H.cheeks(c, R, 0.08, 0.46, '255,130,180', 0.5); } },

];

// 一律不画脸：所有捏捏都照着真东西做
for (const d of ITEMS){ const p = d.paint; d.paint = (c, R, r) => { H.noFace = true; try { p(c, R, r); } finally { H.noFace = false; } }; }
// 下架的旧款：老链接、老篮子里的会换成对应的新款
const ALIAS = { cat:'croissant', frog:'candyapple', duck:'saltegg', puppy:'lizi', penguin:'friedegg', carrot:'tanghulu', matcha:'mooncake', bear:'yolkpastry', bunny:'brulee', elephant:'ice',
  dream:'geode', sheep:'mud', girl:'chocobar', snowman:'butter', unicorn:'lavarock', star:'takoyaki', fishball:'takoyaki',
  toast:'cheese', cupcake:'strawberry', cake:'strawberry', ornament:'persimmon', lava:'chocobar', chocoball:'chocobar', icepop:'kiwi', bobacup:'brownmilk', galaxy:'catpaw', snow:'snowball', taro:'ube' };
// 货架顺序：红薯 → 吃的（新款在前）→ 创意款 → 隐藏款
const rank = d => d.yam ? 0 : d.lock ? 4 : d.nu ? 1 : d.idea ? 3 : 2; ITEMS.sort((a, b) => rank(a) - rank(b));

window.CP_ITEMS = ITEMS; window.CP_ALIAS = ALIAS; window.CP_H = H;
})();
