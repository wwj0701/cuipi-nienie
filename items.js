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
    const prof = o.thick * Math.pow(1 - t * t, t < 0 ? 0.78 : 0.42) * (1 + 0.05 * Math.sin(t * 7 + o.sd) + 0.014 * Math.sin(t * 12 + o.sd * 2.3));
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
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(x - r * 0.36, y - r * 0.4, r * 0.22, r * 0.14, -0.6, 0, TAU); c.fill(); },
  // 裹一身碎屑（蛋糕屑、坚果碎）：一粒粒不规则的小块，右下带一点投影，像红丝绒爆浆球外面那层
  crumbs(c, R, r, n, cols, o = {}){ const cy = o.cy ?? 0.04, rad = o.r ?? 0.97, s0 = o.s0 ?? 0.012, s1 = o.s1 ?? 0.03, sh = o.sh || 'rgba(40,0,6,.25)';
    for (let i = 0; i < n; i++){ const a = r() * TAU, q = Math.sqrt(r()) * rad, x = Math.cos(a) * q * R, y = (cy + Math.sin(a) * q) * R, s = (s0 + r() * (s1 - s0)) * R;
      c.fillStyle = sh; c.beginPath(); c.arc(x + s * 0.25, y + s * 0.3, s * 0.9, 0, TAU); c.fill();
      c.fillStyle = cols[(r() * cols.length) | 0]; c.beginPath(); for (let j = 0; j < 6; j++){ const b = j / 6 * TAU, qq = s * (0.6 + r() * 0.5); j ? c.lineTo(x + Math.cos(b) * qq, y + Math.sin(b) * qq) : c.moveTo(x + Math.cos(b) * qq, y + Math.sin(b) * qq); } c.closePath(); c.fill(); } }
};

const W = '252,250,246';
// 红丝绒爆浆球的手感（用户最喜欢的那种脆皮）：糖霜壳一捏酥酥地塌、碎屑簌簌掉，芯是超软的棉花；第 19 批新品都用这一套
const RV = { mat:'frost', wax:0.6, crack:0.8, core:'cloud' };
// 鸡蛋仔：一颗颗圆泡错开排成一片（轮廓和高低起伏都按这些泡来）
const EGGB = []; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++){ const x = i * 0.34 + (j & 1 ? 0.17 : 0), y = j * 0.295 + 0.03; if ((x / 0.86) ** 2 + ((y - 0.03) / 0.74) ** 2 < 1) EGGB.push([x, y]); }
// 玛德琳：上宽下窄的贝壳
const MADE = eggIn(0, 0.02, 0.74, 0.92, Math.PI, 0.24);
// 蓝眼泪夜光捏捏：圆饼上凸起的星星和弯月（实物是嵌进去的奶黄色夜光块）
const TEAR_ST = [[0.2, -0.36, 0.2, 0.25], [0.46, 0.06, 0.17, -0.2], [0.14, 0.36, 0.22, 0.55]], TEAR_MOON = [-0.36, -0.04, 0.34, 0.13, -0.07, 0.28];
function starQ(x, y, cx, cy, R0, rot){ const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy); if (d > R0 * 1.05) return 9; const b = Math.PI / 5;
  let a = ((Math.atan2(dy, dx) - rot) % (2 * b) + 4 * b) % (2 * b); if (a > b) a = 2 * b - a; const ri = R0 * 0.46, Ax = R0, Ay = 0, Bx = ri * Math.cos(b) - Ax, By = ri * Math.sin(b) - Ay;
  const t = (Ax * By - Ay * Bx) / (Math.cos(a) * By - Math.sin(a) * Bx); return d / t; }
function tearShape(x, y){ let v = 0; for (const [cx, cy, r0, rot] of TEAR_ST){ const q = starQ(x, y, cx, cy, r0, rot); v = Math.max(v, 1 - Math.min(1, Math.max(0, (q - 0.8) / 0.22))); }
  const [mx, my, mr, ox, oy, ir] = TEAR_MOON, d1 = Math.hypot(x - mx, y - my) / mr, d2 = Math.hypot(x - mx - ox, y - my - oy) / ir;
  const m = (1 - Math.min(1, Math.max(0, (d1 - 0.82) / 0.2))) * Math.min(1, Math.max(0, (d2 - 0.95) / 0.15)); return Math.max(v, m); }
// 吐司片：下面方、上面两边鼓出来的“蘑菇头”
const TOAST = (x, y) => rrect(x, y, -0.7, -0.32, 0.7, 0.8, 0.14) || ell(x, y, 0, -0.34, 0.86, 0.5);
// 黄油小面包顶上那道开口（微微弯）
const ROLL_SL = x => -0.02 + 0.05 * Math.sin(x * 2), ROLL_W = x => 0.075 * Math.pow(Math.max(0, 1 - (x / 0.62) ** 2), 0.6);
// 桃桃麻薯团：四颗圆团子挤在一起
const PEACHB = [[-0.36, -0.32, 0.46], [0.38, -0.34, 0.44], [-0.38, 0.38, 0.44], [0.36, 0.36, 0.46]];
// 草莓奶油蛋糕：顶上两颗切半的草莓、一圈裱花
const CAKE_ST = [[-0.2, -0.1, 0.27, 0.21, -0.5], [0.24, 0.02, 0.26, 0.2, 0.6]], CAKE_RS = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2 + 0.2; return [Math.cos(a) * 0.62, Math.sin(a) * 0.6]; });
function tearPaths(c, R){ c.beginPath(); for (const [cx, cy, r0, rot] of TEAR_ST){ for (let i = 0; i <= 10; i++){ const a = rot + i * Math.PI / 5, rr = (i % 2 ? 0.46 : 1) * r0 * 0.98; const X = (cx + Math.cos(a) * rr) * R, Y = (cy + Math.sin(a) * rr) * R; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.closePath(); }
  // 弯月：大圆的外弧 + 偏开的小圆的内弧
  const [mx, my, mr, ox, oy, ir] = TEAR_MOON, th = Math.atan2(oy, ox), d = Math.hypot(ox, oy), a = (d * d + mr * mr - ir * ir) / (2 * d), hh = Math.sqrt(mr * mr - a * a), ph = Math.atan2(hh, a), ps = Math.atan2(hh, a - d);
  c.moveTo((mx + Math.cos(th + ph) * mr) * R, (my + Math.sin(th + ph) * mr) * R); c.arc(mx * R, my * R, mr * R * 0.98, th + ph, th + TAU - ph); c.arc((mx + ox) * R, (my + oy) * R, ir * R * 1.02, th - ps, th + ps, true); c.closePath(); }
// 判断点在不在多边形里（琥珀糖那种切面宝石形状用）
const inPoly = (x, y, P) => { let o = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++){ const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) o = !o; } return o; };
const KOHA = [[-0.6, -0.62], [0.16, -0.84], [0.78, -0.4], [0.76, 0.5], [0.08, 0.9], [-0.68, 0.54], [-0.88, -0.08]];
const ITEMS = [
// ---------- 第 20 批新品：还是红丝绒爆浆球那种酥皮手感；后两款要升到 Lv.12、Lv.15 才解锁 ----------
{ id:'tiramisu', name:'提拉米苏球', nu:1, ...RV, pitch:3100, price:24, soft:5, crisp:4, tint:'#f3e8df', dough:'120,84,62', fill:{ kind:'mascarpone', amount:0.15 }, sheen:0.02, bump:0.55,
  desc:'提拉米苏揉成一颗球，外面厚厚一层可可粉，底下透出浸过咖啡的手指饼干碎。一捏可可粉扑簌簌地散、整颗酥酥地塌，再捏爆出一大坨雪白的马斯卡彭奶酪。',
  inside:(x, y) => circ(x, y, 0, 0.04, 0.88),
  paint(c, R, r){ H.base(c, R, ['#96644a', '#6a4230', '#362016'], -0.3, -0.3, 1.4);
    // 底下的手指饼干碎：浸了咖啡的棕色小块
    H.crumbs(c, R, r, 700, ['#7a4e34', '#86583c', '#6a4028', '#5a321e'], { sh: 'rgba(20,6,0,.3)', s0: 0.014, s1: 0.034 });
    // 几块没被可可粉盖住的饼干碎，露出浅色的切面
    for (let i = 0; i < 9; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.8, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, s = (0.03 + r() * 0.03) * R;
      c.save(); c.translate(x, y); c.rotate(r() * TAU);
      const pg = []; for (let j = 0; j < 6; j++){ const b = j / 6 * TAU, qq = s * (0.6 + r() * 0.5); pg.push([Math.cos(b) * qq * 1.3, Math.sin(b) * qq * 0.8]); }
      const pth = (dx, dy) => { c.beginPath(); pg.forEach(([px, py], j) => j ? c.lineTo(px + dx, py + dy) : c.moveTo(px + dx, py + dy)); c.closePath(); };
      c.fillStyle = 'rgba(20,6,0,.3)'; pth(s * 0.15, s * 0.2); c.fill();
      const g = c.createLinearGradient(-s, -s, s, s); g.addColorStop(0, '#b8946c'); g.addColorStop(0.6, '#94684a'); g.addColorStop(1, '#6a4430'); c.fillStyle = g; pth(0, 0); c.fill(); c.restore(); }
    // 可可粉：极细的粉一层层撒上去，哑光、没有亮点，越往边上越厚越暗
    for (let k = 0; k < 2; k++) H.grain(c, R, r, 5200, ['#4a2a1a', '#5a3422', '#3a2012', '#6a4030'], 0.003, 0.008, 1.0, 0.35, 0.8);
    H.grain(c, R, r, 1400, ['#7a5238', '#80583e'], 0.002, 0.005, 0.7, 0.15, 0.4);
    H.soft(c, 0.4 * R, 0.52 * R, 0.62 * R, '16,4,0', 0.42);
    H.soft(c, -0.32 * R, -0.34 * R, 0.42 * R, '190,150,120', 0.14); } },

{ id:'friedice', name:'炸冰淇淋球', nu:1, ...RV, pitch:3500, price:24, soft:5, crisp:4, tint:'#fbeedd', dough:'236,190,120', fill:{ kind:'icecream', amount:0.16 }, sheen:0.08, bump:0.7,
  desc:'冰淇淋球裹一层玉米片碎下锅一炸，外面金黄焦脆，里面还是冰的草莓冰淇淋；顶上淋一道巧克力酱、撒点糖粉。一捏脆壳咔嚓咔嚓碎，再捏爆出一大坨粉红的冰淇淋。',
  inside:(x, y) => circ(x, y, 0, 0.04, 0.88),
  paint(c, R, r){ H.base(c, R, ['#f2c070', '#d89640', '#9a5a1c'], -0.3, -0.3, 1.4);
    H.crumbs(c, R, r, 900, ['#e8b05a', '#d4963e', '#f2c878', '#c07e2c', '#b06c22'], { sh: 'rgba(80,30,0,.3)', s0: 0.016, s1: 0.04 });
    // 玉米片：一片片薄而卷的金黄碎片，边上炸得更深，正面带一点油光
    for (let i = 0; i < 64; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.86, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, s = (0.04 + r() * 0.04) * R;
      c.save(); c.translate(x, y); c.rotate(r() * TAU);
      const pg = []; for (let j = 0; j < 7; j++){ const b = j / 7 * TAU, qq = s * (0.55 + r() * 0.55); pg.push([Math.cos(b) * qq * 1.2, Math.sin(b) * qq * 0.75]); }
      const pth = (dx, dy) => { c.beginPath(); pg.forEach(([px, py], j) => j ? c.lineTo(px + dx, py + dy) : c.moveTo(px + dx, py + dy)); c.closePath(); };
      c.fillStyle = 'rgba(70,24,0,.3)'; pth(s * 0.16, s * 0.22); c.fill();
      const g = c.createRadialGradient(-s * 0.3, -s * 0.3, 0, 0, 0, s * 1.2); g.addColorStop(0, '#ffe2a0'); g.addColorStop(0.5, '#eab060'); g.addColorStop(1, '#b8701e'); c.fillStyle = g; pth(0, 0); c.fill();
      c.fillStyle = 'rgba(255,250,220,.45)'; c.beginPath(); c.ellipse(-s * 0.3, -s * 0.22, s * 0.32, s * 0.12, -0.4, 0, TAU); c.fill(); c.restore(); }
    // 巧克力酱：一道弯弯折折地淋过顶上，亮亮的
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (let k = 0; k < 3; k++){ const y0 = -0.46 + k * 0.17, ph = r() * TAU, wv = 0.04 + r() * 0.03, drz = [];
      for (let i = 0; i <= 24; i++){ const t = i / 24; drz.push([(-0.72 + t * 1.44) * R, (y0 + Math.sin(t * 6.5 + ph) * wv + t * 0.12) * R]); }
      const line = (dx, dy, w, col) => { c.strokeStyle = col; c.lineWidth = w * R; c.beginPath(); drz.forEach(([px, py], i) => i ? c.lineTo(px + dx, py + dy) : c.moveTo(px + dx, py + dy)); c.stroke(); };
      const w = 0.026 + r() * 0.012; line(0.01 * R, 0.014 * R, w + 0.006, 'rgba(60,20,0,.3)'); line(0, 0, w, '#3a1a0c'); line(-0.004 * R, -0.006 * R, w * 0.3, 'rgba(210,150,110,.5)'); }
    // 糖粉：顶上薄薄一层
    for (let i = 0; i < 900; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.6, x = Math.cos(a) * q * R, y = (-0.18 + Math.sin(a) * q * 0.8) * R;
      c.globalAlpha = 0.35 + r() * 0.5; H.dot(c, x, y, (0.002 + r() * 0.005) * R, '#ffffff'); } c.globalAlpha = 1;
    H.soft(c, 0.42 * R, 0.52 * R, 0.62 * R, '80,30,0', 0.3);
    H.glint(c, R, -0.34, -0.36, 0.26, 0.1, -0.6, 0.25); } },

{ id:'matchabean', name:'抹茶红豆麻薯', nu:1, ...RV, pitch:3300, price:22, soft:5, crisp:4, tint:'#eef3e0', dough:'170,196,120', fill:{ kind:'redbean', amount:0.15 }, sheen:0.06, bump:0.5,
  desc:'刚出炉的抹茶麻薯球，表面一层脆壳烤裂了几道口子，嵌着一粒粒蜜红豆。一捏外壳酥酥地裂、碎屑簌簌掉，再捏爆出一大坨深红的蜜红豆沙。',
  inside:(x, y) => circ(x, y, 0, 0.04, 0.88),
  paint(c, R, r){ H.base(c, R, ['#b2cc78', '#88a84c', '#56742a'], -0.3, -0.3, 1.4);
    H.mottle(c, R, r, 40, ['196,214,140', '150,180,90', '120,150,60'], 0.08, 0.2, 0.35, 0.9);
    // 烤过的脆壳：顶上颜色浅一点、有一点点焦
    H.soft(c, -0.08 * R, -0.28 * R, 0.5 * R, '214,226,160', 0.35);
    H.mottle(c, R, r, 16, ['150,140,70'], 0.05, 0.12, 0.25, 0.5);
    // 蜜红豆：一粒粒深红、亮亮的，侧面一道小白线
    for (let i = 0; i < 22; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.82, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, s = (0.044 + r() * 0.016) * R, rot = r() * TAU;
      c.fillStyle = 'rgba(200,220,150,.5)'; c.beginPath(); c.ellipse(x - s * 0.1, y - s * 0.12, s * 1.38, s * 1.08, rot, 0, TAU); c.fill();
      c.fillStyle = 'rgba(40,40,10,.32)'; c.beginPath(); c.ellipse(x + s * 0.2, y + s * 0.26, s * 1.25, s * 0.95, rot, 0, TAU); c.fill();
      const g = c.createRadialGradient(x - s * 0.35, y - s * 0.4, 0, x, y, s * 1.25); g.addColorStop(0, '#b84a52'); g.addColorStop(0.5, '#7a1e28'); g.addColorStop(1, '#3e0a12');
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, s * 1.2, s * 0.9, rot, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,248,236,.7)'; c.lineWidth = 0.006 * R; c.beginPath(); c.ellipse(x, y, s * 0.9, s * 0.6, rot, -0.4, 0.4); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(x - s * 0.35, y - s * 0.32, s * 0.3, s * 0.14, rot - 0.5, 0, TAU); c.fill(); }
    H.grain(c, R, r, 1600, ['#6e8c36', '#c6d890', '#5a7428'], 0.002, 0.005, 1.0, 0.2, 0.5);
    H.soft(c, 0.42 * R, 0.52 * R, 0.62 * R, '30,44,6', 0.32);
    H.soft(c, -0.34 * R, -0.34 * R, 0.4 * R, '250,255,220', 0.18); } },

{ id:'passion', name:'百香果', nu:1, ...RV, pitch:3000, price:22, soft:5, crisp:4, tint:'#f1e6f0', dough:'110,50,90', fill:{ kind:'passion', amount:0.16 }, sheen:0.16, bump:0.45,
  desc:'熟透了的紫皮百香果，皮皱巴巴的，带一点点浅色小斑。一捏果皮脆脆地裂开，再捏爆出一大坨金黄的果肉，黑籽一粒一粒的。',
  inside:(x, y) => ell(x, y, 0, 0.04, 0.86, 0.84),
  paint(c, R, r){ H.base(c, R, ['#84406e', '#541e48', '#260a20'], -0.3, -0.3, 1.4);
    H.mottle(c, R, r, 50, ['130,64,112', '70,24,60', '160,90,130'], 0.08, 0.2, 0.4, 0.9);
    // 熟了的皱皮：一道道浅浅的弯褶，一边暗一边亮
    c.lineCap = 'round';
    for (let i = 0; i < 110; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.8, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, s = (0.04 + r() * 0.06) * R;
      H.soft(c, x + s * 0.22, y + s * 0.28, s, '20,0,16', 0.22); H.soft(c, x - s * 0.3, y - s * 0.34, s * 0.7, '200,140,190', 0.12); }
    // 皮上的浅色小斑点
    for (let i = 0; i < 320; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.84; c.globalAlpha = 0.25 + r() * 0.4; H.dot(c, Math.cos(a) * q * R, (0.04 + Math.sin(a) * q) * R, (0.003 + r() * 0.006) * R, r() < 0.7 ? '#d8b8d0' : '#f0dcea'); } c.globalAlpha = 1;
    // 顶上的果蒂
    { const x = 0.06 * R, y = -0.74 * R; H.soft(c, x, y, 0.12 * R, '30,10,20', 0.5); H.dot(c, x, y, 0.045 * R, '#5a5a2a'); H.dot(c, x - 0.01 * R, y - 0.012 * R, 0.022 * R, '#8a8a48'); }
    H.soft(c, 0.42 * R, 0.52 * R, 0.62 * R, '16,0,12', 0.4);
    H.glint(c, R, -0.34, -0.34, 0.3, 0.12, -0.6, 0.35); } },

{ id:'pavlova', name:'莓果蛋白霜', nu:1, lv:12, ...RV, pitch:4000, price:28, soft:5, crisp:5, tint:'#f8eef0', dough:'255,250,244', fill:{ kind:'jam', amount:0.15 }, sheen:0.1, bump:0.6,
  desc:'烤得外脆里软的蛋白霜（帕夫洛娃），挤花的一道道棱上带一点烤过的米黄，中间堆着奶油、覆盆子、蓝莓和一片薄荷叶。一捏蛋白霜咔嚓碎成雪片，再捏爆出一大坨鲜红的草莓酱。',
  inside:(x, y) => { const dy = y - 0.04; return Math.hypot(x, dy) < 0.84 * (1 + 0.045 * Math.cos(Math.atan2(dy, x) * 14)); },
  paint(c, R, r){ H.base(c, R, ['#fffdf8', '#f6eee2', '#e0d2c0'], -0.3, -0.35, 1.5);
    // 挤花的棱：14 道从边上往中间转的弧，一边烤成米黄、一边亮白
    c.lineCap = 'round';
    for (let k = 0; k < 14; k++){ const a0 = k / 14 * TAU, pts = []; for (let j = 0; j <= 8; j++){ const t = j / 8, q = 0.88 - t * 0.5, a = a0 + t * 0.7; pts.push([Math.cos(a) * q * R, (0.04 + Math.sin(a) * q) * R]); }
      const st = (w, col, dx = 0, dy = 0) => { c.strokeStyle = col; c.lineWidth = w * R; c.beginPath(); pts.forEach(([px, py], j) => j ? c.lineTo(px + dx, py + dy) : c.moveTo(px + dx, py + dy)); c.stroke(); };
      st(0.07, 'rgba(196,150,96,.28)', 0.014 * R, 0.016 * R); st(0.05, '#f4e4cc'); st(0.022, '#ffffff', -0.008 * R, -0.01 * R); }
    for (let i = 0; i < 26; i++){ const a = r() * TAU, q = 0.68 + r() * 0.18; H.soft(c, Math.cos(a) * q * R, (0.04 + Math.sin(a) * q) * R, (0.05 + r() * 0.06) * R, '214,170,110', 0.3); }
    // 中间一团奶油
    { const g = c.createRadialGradient(-0.08 * R, -0.08 * R, 0, 0, 0.02 * R, 0.44 * R); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#fbf6ee'); g.addColorStop(1, '#e8dccb');
      c.fillStyle = 'rgba(150,110,70,.22)'; c.beginPath(); c.arc(0.03 * R, 0.07 * R, 0.43 * R, 0, TAU); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(0, 0.02 * R, 0.42 * R, 0, TAU); c.fill(); }
    // 覆盆子：一小粒一小粒鼓起来的红果粒攒成一颗
    for (const [bx, by, br] of [[-0.14, -0.06, 0.13], [0.16, 0.12, 0.12], [-0.02, 0.22, 0.11]]){ const X = bx * R, Y = by * R, s = br * R;
      c.fillStyle = 'rgba(90,10,20,.35)'; c.beginPath(); c.arc(X + s * 0.15, Y + s * 0.2, s, 0, TAU); c.fill();
      for (let j = 0; j < 22; j++){ const a = r() * TAU, q = Math.sqrt(r()) * s * 0.78, x = X + Math.cos(a) * q, y = Y + Math.sin(a) * q, d = s * 0.26;
        const g = c.createRadialGradient(x - d * 0.35, y - d * 0.4, 0, x, y, d); g.addColorStop(0, '#ff8a9c'); g.addColorStop(0.5, '#d42a48'); g.addColorStop(1, '#7a0a20'); c.fillStyle = g; c.beginPath(); c.arc(x, y, d, 0, TAU); c.fill(); } }
    // 蓝莓：深蓝、一层白霜，顶上一个小星星口
    for (const [bx, by] of [[0.12, -0.16], [-0.2, 0.16]]){ const X = bx * R, Y = by * R, s = 0.085 * R;
      c.fillStyle = 'rgba(20,10,40,.35)'; c.beginPath(); c.arc(X + s * 0.15, Y + s * 0.2, s, 0, TAU); c.fill();
      const g = c.createRadialGradient(X - s * 0.35, Y - s * 0.4, 0, X, Y, s); g.addColorStop(0, '#8a94c8'); g.addColorStop(0.5, '#3c3a78'); g.addColorStop(1, '#1a1636'); c.fillStyle = g; c.beginPath(); c.arc(X, Y, s, 0, TAU); c.fill();
      H.dot(c, X + s * 0.1, Y - s * 0.05, s * 0.22, '#221c40'); H.soft(c, X - s * 0.3, Y - s * 0.3, s * 0.6, '220,226,255', 0.35); }
    // 一片薄荷叶
    { c.save(); c.translate(0.05 * R, -0.3 * R); c.rotate(-0.5); const l = 0.15 * R;
      const g = c.createLinearGradient(-l, 0, l, 0); g.addColorStop(0, '#6ab04c'); g.addColorStop(1, '#3a7a2a'); c.fillStyle = g;
      c.beginPath(); c.moveTo(-l, 0); c.quadraticCurveTo(0, -l * 0.6, l, 0); c.quadraticCurveTo(0, l * 0.6, -l, 0); c.fill();
      c.strokeStyle = 'rgba(220,255,200,.5)'; c.lineWidth = 0.008 * R; c.beginPath(); c.moveTo(-l * 0.9, 0); c.lineTo(l * 0.9, 0); c.stroke(); c.restore(); }
    H.grain(c, R, r, 500, ['#ffffff'], 0.002, 0.005, 1.0, 0.3, 0.7);
    H.soft(c, 0.44 * R, 0.56 * R, 0.6 * R, '120,80,40', 0.2); } },

{ id:'kohaku', name:'极光琥珀糖', nu:1, lv:15, ...RV, pitch:4200, price:30, soft:5, crisp:5, tint:'#eeeaf8', dough:'200,180,240', fill:{ kind:'jelly', amount:0.15 }, sheen:0.35, bump:0.3,
  desc:'日式琥珀糖：一块切成宝石样子的糖，紫、蓝、青、粉一层层晕开，外面结了一层磨砂的糖壳，里面还是软软的晶冻。一捏糖壳咔嚓碎成冰碴，再捏爆出一大坨亮晶晶的粉色晶冻。',
  inside:(x, y) => inPoly(x, y, KOHA),
  paint(c, R, r){ // 先铺一层极光渐变：左上紫、中间蓝青、右下粉
    { const g = c.createLinearGradient(-0.9 * R, -0.9 * R, 0.9 * R, 0.9 * R); g.addColorStop(0, '#8a5ae0'); g.addColorStop(0.35, '#4a7ef0'); g.addColorStop(0.6, '#3ec8d8'); g.addColorStop(1, '#f08ac8');
      c.fillStyle = g; c.fillRect(-1.2 * R, -1.2 * R, 2.4 * R, 2.4 * R); }
    // 切面：外圈一块块斜面，明暗不一样；中间一块平的台面
    const n = KOHA.length, tb = KOHA.map(([x, y]) => [-0.04 + x * 0.48, -0.02 + y * 0.48]);
    for (let i = 0; i < n; i++){ const j = (i + 1) % n, P = [KOHA[i], KOHA[j], tb[j], tb[i]], lit = Math.cos(Math.atan2((KOHA[i][1] + KOHA[j][1]) / 2, (KOHA[i][0] + KOHA[j][0]) / 2) + 2.3);
      c.beginPath(); P.forEach(([x, y], k) => k ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R)); c.closePath();
      c.fillStyle = lit > 0 ? `rgba(255,255,255,${0.08 + lit * 0.22})` : `rgba(30,10,70,${0.06 - lit * 0.26})`; c.fill(); }
    { c.beginPath(); tb.forEach(([x, y], k) => k ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R)); c.closePath(); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill(); }
    // 里面透光：一团团亮的晕开
    H.soft(c, -0.1 * R, -0.08 * R, 0.5 * R, '220,240,255', 0.35);
    H.soft(c, 0.3 * R, 0.34 * R, 0.36 * R, '255,200,236', 0.3);
    H.soft(c, -0.36 * R, 0.24 * R, 0.3 * R, '170,140,255', 0.3);
    // 棱线：亮的细线
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.01 * R;
    for (let i = 0; i < n; i++){ c.beginPath(); c.moveTo(KOHA[i][0] * R, KOHA[i][1] * R); c.lineTo(tb[i][0] * R, tb[i][1] * R); c.stroke(); }
    c.beginPath(); tb.forEach(([x, y], k) => k ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R)); c.closePath(); c.stroke();
    // 磨砂糖壳：满满一层极细的白点
    H.grain(c, R, r, 7000, ['#ffffff', '#f4f0ff'], 0.002, 0.005, 1.0, 0.12, 0.45);
    for (let i = 0; i < 16; i++){ const x = (r() - 0.5) * 1.1, y = (r() - 0.5) * 1.1; if (inPoly(x, y, KOHA)) H.sparkle(c, x * R, y * R, (0.03 + r() * 0.04) * R, 0.7); } } },

// ---------- 第 19 批：都用红丝绒爆浆球那种手感（糖霜壳 + 超软芯：一捏酥酥地塌、碎屑簌簌掉，再捏整颗爆浆）；有几款要升级才解锁 ----------
{ id:'blackforest', name:'黑森林蛋糕球', ...RV, pitch:3200, price:22, soft:5, crisp:4, tint:'#f1e4de', dough:'84,46,34', fill:{ kind:'cherry', amount:0.14 }, sheen:0.1, bump:0.6,
  desc:'黑森林蛋糕揉成的球，外面滚满巧克力碎屑和刨花，顶上一朵奶油、一颗樱桃。一捏酥酥地塌下去、碎屑簌簌掉，再捏爆出深红的酒渍樱桃酱。',
  inside:(x, y) => circ(x, y, 0, 0.04, 0.88),
  paint(c, R, r){ H.base(c, R, ['#5e3424', '#3c1d12', '#1e0c06'], -0.3, -0.3, 1.4);
    H.crumbs(c, R, r, 950, ['#4a2618', '#5c3020', '#6e3c28', '#2e140a', '#85523a'], { sh: 'rgba(10,2,0,.35)' });
    // 巧克力刨花：一片片卷起来的薄片，比蛋糕屑浅一点、亮一点
    for (let i = 0; i < 42; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.86, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, l = (0.05 + r() * 0.06) * R;
      c.save(); c.translate(x, y); c.rotate(r() * TAU);
      c.fillStyle = 'rgba(16,4,0,.38)'; c.beginPath(); c.ellipse(l * 0.12, l * 0.16, l, l * 0.34, 0, 0, TAU); c.fill();
      const g = c.createLinearGradient(0, -l * 0.3, 0, l * 0.3); g.addColorStop(0, '#a06a4c'); g.addColorStop(0.5, '#6c3c26'); g.addColorStop(1, '#3e1e10'); c.fillStyle = g;
      c.beginPath(); c.ellipse(0, 0, l, l * 0.3, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,222,196,.3)'; c.lineWidth = 0.006 * R; c.beginPath(); c.ellipse(0, -l * 0.04, l * 0.8, l * 0.15, 0, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.restore(); }
    H.soft(c, 0.4 * R, 0.52 * R, 0.62 * R, '10,2,0', 0.38);
    // 顶上一朵裱花奶油：一圈小花瓣围着中间一团
    const cx = 0.04 * R, cy = -0.2 * R, cr = 0.29 * R;
    c.fillStyle = 'rgba(16,4,0,.42)'; c.beginPath(); c.ellipse(cx + 0.03 * R, cy + 0.07 * R, cr * 1.08, cr * 0.92, 0, 0, TAU); c.fill();
    for (let k = 0; k < 9; k++){ const a = k / 9 * TAU + 0.2, px = cx + Math.cos(a) * cr * 0.62, py = cy + Math.sin(a) * cr * 0.56;
      const g = c.createRadialGradient(px - cr * 0.14, py - cr * 0.16, 0, px, py, cr * 0.46); g.addColorStop(0, '#ffffff'); g.addColorStop(0.65, '#f5efe6'); g.addColorStop(1, '#cdbfae');
      c.fillStyle = g; c.beginPath(); c.arc(px, py, cr * 0.44, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(170,150,130,.35)'; c.lineWidth = 0.008 * R; c.beginPath(); c.arc(px, py, cr * 0.26, a + 2, a + 4.2); c.stroke(); }
    { const g = c.createRadialGradient(cx - cr * 0.2, cy - cr * 0.25, 0, cx, cy, cr * 0.62); g.addColorStop(0, '#ffffff'); g.addColorStop(0.7, '#f3ece2'); g.addColorStop(1, '#d6c8b6');
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, cr * 0.6, 0, TAU); c.fill(); }
    // 樱桃：深红、亮亮的，带一根梗
    const kx = cx + 0.03 * R, ky = cy - 0.02 * R, kr = 0.15 * R;
    c.fillStyle = 'rgba(60,0,10,.4)'; c.beginPath(); c.arc(kx + kr * 0.15, ky + kr * 0.25, kr, 0, TAU); c.fill();
    { const g = c.createRadialGradient(kx - kr * 0.35, ky - kr * 0.4, kr * 0.05, kx, ky, kr); g.addColorStop(0, '#ff6a7c'); g.addColorStop(0.4, '#c4102c'); g.addColorStop(1, '#5a0010');
      c.fillStyle = g; c.beginPath(); c.arc(kx, ky, kr, 0, TAU); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.ellipse(kx - kr * 0.38, ky - kr * 0.42, kr * 0.24, kr * 0.13, -0.6, 0, TAU); c.fill();
    c.strokeStyle = '#4a3a1c'; c.lineWidth = 0.018 * R; c.lineCap = 'round'; c.beginPath(); c.moveTo(kx + kr * 0.1, ky - kr * 0.85); c.quadraticCurveTo(kx + kr * 0.6, ky - kr * 2.2, kx + kr * 1.8, ky - kr * 2.5); c.stroke();
    H.grain(c, R, r, 260, ['#d8a888'], 0.002, 0.005, 0.9, 0.15, 0.4); } },

{ id:'cocomango', name:'椰蓉芒果球', ...RV, pitch:3600, price:22, soft:5, crisp:4, tint:'#fff6e0', dough:'255,248,236', fill:{ kind:'mango', amount:0.15 }, sheen:0.08, bump:0.65,
  desc:'港式甜品店的椰蓉芒果球：雪白一颗，滚满椰蓉，椰丝一根根翘着。一捏酥酥地塌下去、椰蓉簌簌往下掉，再捏爆出一大坨金黄的芒果泥。',
  inside:(x, y) => circ(x, y, 0, 0.04, 0.88),
  paint(c, R, r){ H.base(c, R, ['#ffffff', '#f8f2e8', '#ddd0bc'], -0.3, -0.35, 1.45);
    // 椰蓉：一根根弯弯的细丝，朝哪儿翘的都有，底下一道淡影子
    c.lineCap = 'round';
    for (let i = 0; i < 2600; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.98, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, l = (0.014 + r() * 0.03) * R, b = r() * TAU, dx = Math.cos(b) * l, dy = Math.sin(b) * l;
      c.strokeStyle = `rgba(130,104,74,${0.14 + Math.max(0, q - 0.6) * 0.5})`; c.lineWidth = 0.008 * R; c.beginPath(); c.moveTo(x - dx + 0.004 * R, y - dy + 0.006 * R); c.lineTo(x + dx + 0.004 * R, y + dy + 0.006 * R); c.stroke();
      const k = r(); c.strokeStyle = k < 0.05 ? '#f0d6a2' : k < 0.5 ? '#ffffff' : k < 0.85 ? '#fbf6ec' : '#eee4d2'; c.lineWidth = (0.006 + r() * 0.004) * R;
      c.beginPath(); c.moveTo(x - dx, y - dy); c.quadraticCurveTo(x + dy * 0.3, y - dx * 0.3, x + dx, y + dy); c.stroke(); }
    // 滚得不匀的地方透出一点芒果黄
    for (let i = 0; i < 5; i++){ const a = r() * TAU, q = 0.2 + r() * 0.55; H.soft(c, Math.cos(a) * q * R, (0.04 + Math.sin(a) * q) * R, (0.035 + r() * 0.04) * R, '255,190,50', 0.22); }
    H.soft(c, 0.42 * R, 0.54 * R, 0.62 * R, '120,92,56', 0.24);
    H.soft(c, -0.3 * R, -0.32 * R, 0.42 * R, '255,255,255', 0.4); } },

{ id:'pistachio', name:'开心果爆浆球', lv:3, ...RV, pitch:3300, price:24, soft:5, crisp:4, tint:'#eef3dc', dough:'196,212,138', fill:{ kind:'choco', amount:0.15 }, sheen:0.1, bump:0.62,
  desc:'最近很火的迪拜风开心果球：外面滚一层开心果碎，绿里带一点紫红的果衣。一捏沙沙地酥掉，再捏爆出一大坨热乎乎的黑巧克力酱。',
  inside:(x, y) => circ(x, y, 0, 0.04, 0.88),
  paint(c, R, r){ H.base(c, R, ['#cad98e', '#a0b85e', '#6a8232'], -0.3, -0.3, 1.4);
    H.crumbs(c, R, r, 900, ['#aac262', '#96b050', '#bed07a', '#82a03e', '#d4de9a'], { sh: 'rgba(40,52,10,.3)' });
    // 开心果碎：一块块绿色果仁，一边带着紫红的果衣
    for (let i = 0; i < 70; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.88, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, s = (0.028 + r() * 0.034) * R;
      c.save(); c.translate(x, y); c.rotate(r() * TAU);
      const pg = []; for (let j = 0; j < 7; j++){ const b = j / 7 * TAU, qq = s * (0.65 + r() * 0.45); pg.push([Math.cos(b) * qq * 1.25, Math.sin(b) * qq * 0.85]); }
      const pth = (dx, dy) => { c.beginPath(); pg.forEach(([px, py], j) => j ? c.lineTo(px + dx, py + dy) : c.moveTo(px + dx, py + dy)); c.closePath(); };
      c.fillStyle = 'rgba(30,40,6,.32)'; pth(s * 0.18, s * 0.24); c.fill();
      const g = c.createLinearGradient(-s, -s, s, s); g.addColorStop(0, '#c8e07a'); g.addColorStop(0.55, '#8cbc3a'); g.addColorStop(1, '#5e8a22'); c.fillStyle = g; pth(0, 0); c.fill();
      c.save(); pth(0, 0); c.clip(); c.fillStyle = r() < 0.5 ? 'rgba(150,50,72,.75)' : 'rgba(176,84,96,.7)'; c.beginPath(); c.ellipse(s * 0.9, s * 0.2, s * 0.7, s * 1.2, 0.3, 0, TAU); c.fill(); c.restore();
      c.fillStyle = 'rgba(240,255,200,.55)'; c.beginPath(); c.ellipse(-s * 0.35, -s * 0.25, s * 0.3, s * 0.14, -0.5, 0, TAU); c.fill(); c.restore(); }
    H.soft(c, 0.42 * R, 0.52 * R, 0.62 * R, '30,44,6', 0.3);
    H.soft(c, -0.34 * R, -0.34 * R, 0.4 * R, '250,255,220', 0.2); } },

{ id:'marshmallow', name:'炙烤棉花糖', lv:3, ...RV, pitch:3000, price:24, soft:5, crisp:4, tint:'#fbf0e2', dough:'255,252,246', fill:{ kind:'marsh', amount:0.16 }, sheen:0.14, bump:0.4,
  desc:'露营时火枪燎过的大方块棉花糖：表面烤得金黄焦脆、起了一层小泡，边上还是雪白的糖粉。一捏焦壳咔嚓裂开，再捏爆出一大坨雪白黏糊的棉花糖芯。',
  inside:(x, y) => rrect(x, y, -0.84, -0.78, 0.84, 0.86, 0.34),
  paint(c, R, r){ H.base(c, R, ['#fffdf8', '#f6efe4', '#e2d6c6'], -0.3, -0.35, 1.5);
    // 火枪燎过：中间金黄、往外一圈焦糖色，边上还是白的
    H.mottle(c, R, r, 44, ['236,172,88', '218,146,64', '246,200,124'], 0.14, 0.3, 0.6, 0.58);
    H.mottle(c, R, r, 28, ['170,90,34', '140,70,24'], 0.06, 0.15, 0.55, 0.48);
    for (let i = 0; i < 14; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.45; H.soft(c, Math.cos(a) * q * R, (0.04 + Math.sin(a) * q) * R, (0.03 + r() * 0.05) * R, '64,26,8', 0.5); }
    // 烤起来的小泡：一边亮一边暗
    for (let i = 0; i < 110; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.62, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, s = (0.012 + r() * 0.026) * R;
      c.fillStyle = 'rgba(96,42,10,.26)'; c.beginPath(); c.arc(x + s * 0.22, y + s * 0.28, s, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,232,182,.6)'; c.beginPath(); c.arc(x - s * 0.25, y - s * 0.3, s * 0.45, 0, TAU); c.fill(); }
    // 四边没烤到的地方：一层白白的糖粉
    for (let i = 0; i < 1700; i++){ const x = r() * 1.9 - 0.95, y = r() * 1.9 - 0.92; if (Math.max(Math.abs(x), Math.abs(y - 0.04)) < 0.6) continue;
      c.globalAlpha = 0.3 + r() * 0.5; H.dot(c, x * R, y * R, (0.002 + r() * 0.005) * R, r() < 0.6 ? '#ffffff' : '#efe6d8'); } c.globalAlpha = 1;
    H.glint(c, R, -0.32, -0.36, 0.28, 0.1, -0.6, 0.3); } },

{ id:'honeycomb', name:'蜂巢蜜', lv:5, ...RV, pitch:3800, price:26, soft:5, crisp:4, tint:'#fff3d2', dough:'250,226,160', fill:{ kind:'honey', amount:0.15 }, sheen:0.3, bump:0.45,
  desc:'一整块带蜡盖的蜂巢蜜，一格格六边形都封着蜂蜡。一捏蜡盖咔嚓碎开、格子一塌一塌，再捏爆出一大股琥珀色的蜂蜜。',
  inside:(x, y) => rrect(x, y, -0.94, -0.72, 0.94, 0.78, 0.1),
  paint(c, R, r){ H.base(c, R, ['#fff0bc', '#f2cf76', '#d4a03a'], -0.3, -0.3, 1.6);
    const s = 0.105, hx = s * Math.sqrt(3), hy = s * 1.5;
    const hex = (X, Y, q) => { c.beginPath(); for (let k = 0; k < 6; k++){ const a = -Math.PI / 2 + k * Math.PI / 3; k ? c.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q) : c.moveTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } c.closePath(); };
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++){ const x = i * hx + (j & 1 ? hx / 2 : 0), y = j * hy + 0.03; if (Math.abs(x) > 1.06 || Math.abs(y) > 0.9) continue;
      const X = x * R, Y = y * R, open = r() < 0.12;
      hex(X, Y, s * 0.98 * R); c.fillStyle = '#c08a2a'; c.fill();
      hex(X, Y, s * 0.84 * R);
      if (open){ const g = c.createRadialGradient(X - s * 0.3 * R, Y - s * 0.3 * R, 0, X, Y, s * R); g.addColorStop(0, '#ffc94a'); g.addColorStop(0.5, '#e8961a'); g.addColorStop(1, '#a85a08'); c.fillStyle = g; c.fill();
        c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(X - s * 0.3 * R, Y - s * 0.32 * R, s * 0.22 * R, s * 0.1 * R, -0.6, 0, TAU); c.fill(); }
      else { const g = c.createRadialGradient(X - s * 0.25 * R, Y - s * 0.3 * R, 0, X, Y, s * 0.9 * R), w = r() * 0.12;
        g.addColorStop(0, `rgb(255,${248 - w * 60 | 0},${222 - w * 120 | 0})`); g.addColorStop(0.6, '#f6da92'); g.addColorStop(1, '#dcae52'); c.fillStyle = g; c.fill();
        H.dot(c, X - s * 0.3 * R, Y - s * 0.34 * R, s * 0.12 * R, 'rgba(255,255,255,.6)'); } }
    H.soft(c, 0.5 * R, 0.6 * R, 0.72 * R, '120,70,10', 0.22);
    H.grain(c, R, r, 400, ['#fff8e0'], 0.002, 0.005, 1.05, 0.15, 0.45); } },

{ id:'bathbomb', name:'玫瑰泡澡球', lv:5, idea:1, ...RV, pitch:2900, price:26, soft:5, crisp:4, tint:'#f6e6f0', dough:'248,226,236', fill:{ kind:'fizz', amount:0.15 }, sheen:0.04, bump:0.5,
  desc:'泡澡球：粉蓝两色压成一颗，表面干干的、一层细粉，顶上撒了干玫瑰花瓣。一捏就酥成一捧粉、沙沙往下掉，再捏爆出一大坨亮晶晶的紫色泡泡。',
  inside:(x, y) => circ(x, y, 0, 0.03, 0.9),
  paint(c, R, r){ // 上半粉、下半蓝，中间一道压模留下的缝
    const seam = x => 0.06 + 0.02 * Math.sin(x * 5 + 1);
    c.fillStyle = '#f5b9cc'; c.fillRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R);
    c.fillStyle = '#b6d9f0'; c.beginPath(); c.moveTo(-1.4 * R, 1.4 * R); for (let i = 0; i <= 28; i++){ const x = -1.4 + i * 0.1; c.lineTo(x * R, seam(x) * R); } c.lineTo(1.4 * R, 1.4 * R); c.closePath(); c.fill();
    H.mottle(c, R, r, 30, ['255,255,255', '236,170,196', '160,204,236'], 0.08, 0.2, 0.3, 1);
    c.lineWidth = 0.014 * R; c.strokeStyle = 'rgba(120,90,110,.35)'; c.beginPath(); for (let i = 0; i <= 28; i++){ const x = -1.4 + i * 0.1; i ? c.lineTo(x * R, (seam(x) + 0.008) * R) : c.moveTo(x * R, (seam(x) + 0.008) * R); } c.stroke();
    c.lineWidth = 0.01 * R; c.strokeStyle = 'rgba(255,255,255,.7)'; c.beginPath(); for (let i = 0; i <= 28; i++){ const x = -1.4 + i * 0.1; i ? c.lineTo(x * R, (seam(x) - 0.012) * R) : c.moveTo(x * R, (seam(x) - 0.012) * R); } c.stroke();
    // 粉质表面：很密的细点，还有几个小坑
    H.grain(c, R, r, 5200, ['#ffffff', '#e8d8e2', '#c8b2c0'], 0.002, 0.006, 1, 0.2, 0.6);
    for (let i = 0; i < 40; i++){ const x = (r() * 1.6 - 0.8) * R, y = (r() * 1.6 - 0.78) * R, s = (0.006 + r() * 0.012) * R; H.dot(c, x + s * 0.3, y + s * 0.3, s, 'rgba(255,255,255,.6)'); H.dot(c, x, y, s, 'rgba(110,80,100,.28)'); }
    // 干玫瑰花瓣：皱皱的深粉红小片
    for (let i = 0; i < 14; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.42, x = Math.cos(a) * q * R, y = (-0.32 + Math.sin(a) * q * 0.6) * R, s = (0.04 + r() * 0.035) * R;
      c.save(); c.translate(x, y); c.rotate(r() * TAU);
      c.fillStyle = 'rgba(80,10,30,.3)'; c.beginPath(); c.ellipse(s * 0.15, s * 0.2, s, s * 0.62, 0, 0, TAU); c.fill();
      const g = c.createLinearGradient(-s, 0, s, 0); g.addColorStop(0, '#9a1840'); g.addColorStop(0.5, '#c8325e'); g.addColorStop(1, '#7c1030'); c.fillStyle = g;
      c.beginPath(); c.moveTo(-s, 0); c.quadraticCurveTo(-s * 0.2, -s * 0.8, s, -s * 0.1); c.quadraticCurveTo(s * 0.3, s * 0.7, -s, 0); c.fill();
      c.strokeStyle = 'rgba(255,190,210,.35)'; c.lineWidth = 0.005 * R; c.beginPath(); c.moveTo(-s * 0.7, 0); c.lineTo(s * 0.6, -s * 0.1); c.stroke(); c.restore(); }
    // 一点点闪粉
    for (let i = 0; i < 18; i++) H.sparkle(c, (r() * 1.4 - 0.7) * R, (r() * 1.4 - 0.68) * R, (0.012 + r() * 0.012) * R, 0.7);
    H.soft(c, 0.42 * R, 0.52 * R, 0.66 * R, '90,60,90', 0.2);
    H.soft(c, -0.34 * R, -0.36 * R, 0.42 * R, '255,255,255', 0.3); } },

{ id:'kinetic', name:'彩虹太空沙', lv:7, idea:1, ...RV, mt:{ peel:0.8, drop:0.85 }, pitch:2600, price:26, soft:5, crisp:4, tint:'#eef0fa', dough:'246,214,226', mix:[{ kind:'perlite', label:'彩虹沙', cols:['246,182,200', '251,224,142', '174,230,196', '168,212,246', '205,182,242'] }], sheen:0.02, bump:0.4,
  desc:'解压视频里切了又切的太空沙，五种颜色压成一块方糕，刀切过的地方留着两道细缝。一捏沙沙地塌下去、碎成一捧彩虹沙，越捏越细，停不下来。',
  inside:(x, y) => rrect(x, y, -0.86, -0.8, 0.86, 0.86, 0.1),
  paint(c, R, r){ // 五种颜色的沙斜着一层层，边界弯弯的不齐
    const cols = ['#f6b6c8', '#fbe08e', '#aee6c4', '#a8d4f6', '#cdb6f2'], bw = 0.36 * R;
    c.save(); c.rotate(-0.55); c.fillStyle = cols[0]; c.fillRect(-2 * R, -2 * R, 4 * R, 4 * R);
    for (let i = -7; i <= 7; i++){ c.fillStyle = cols[((i % 5) + 5) % 5]; const y0 = i * bw, ph = r() * TAU;
      c.beginPath(); c.moveTo(-2 * R, y0 + 3 * bw); for (let k = 0; k <= 40; k++){ const x = -2 + k * 0.1; c.lineTo(x * R, y0 + (0.03 * Math.sin(x * 6 + ph) + 0.015 * Math.sin(x * 15 + ph * 2)) * R); } c.lineTo(2 * R, y0 + 3 * bw); c.closePath(); c.fill(); }
    c.restore();
    // 沙粒：非常密的细点，亮一点暗一点
    H.grain(c, R, r, 9000, ['#ffffff', '#ffffff', '#8a7c92'], 0.0018, 0.005, 1, 0.1, 0.32);
    H.mottle(c, R, r, 20, ['255,255,255', '120,100,130'], 0.08, 0.2, 0.12, 0.95);
    // 刀切过的两道缝：一边暗一边亮
    c.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [[-0.3, -0.82, -0.27, 0.88], [-0.88, 0.22, 0.88, 0.18]]){ c.strokeStyle = 'rgba(90,70,100,.4)'; c.lineWidth = 0.016 * R; c.beginPath(); c.moveTo(x0 * R, y0 * R); c.lineTo(x1 * R, y1 * R); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 0.008 * R; c.beginPath(); c.moveTo((x0 - 0.014) * R, (y0 - 0.012) * R); c.lineTo((x1 - 0.014) * R, (y1 - 0.012) * R); c.stroke(); }
    H.soft(c, 0.5 * R, 0.56 * R, 0.7 * R, '80,60,90', 0.16); } },

{ id:'truffle', name:'金箔松露巧克力', lv:10, ...RV, pitch:3400, price:30, soft:5, crisp:4, tint:'#f3e9df', dough:'92,54,40', fill:{ kind:'caramel', amount:0.15 }, sheen:0.06, bump:0.55,
  desc:'大师款。一颗手工松露巧克力，滚满可可粉，顶上贴一片金箔。一捏可可粉扑地扬起、巧克力壳酥酥碎开，再捏爆出一大坨流心海盐焦糖。',
  inside: blobIn(0, 0.03, 0.84, 0.05, 1.7),
  paint(c, R, r){ H.base(c, R, ['#6c4434', '#4a2a1e', '#2a140c'], -0.3, -0.3, 1.4);
    // 可可粉：厚厚一层哑光的粉，深浅不匀
    H.mottle(c, R, r, 44, ['128,84,62', '92,58,42', '150,104,80'], 0.08, 0.22, 0.5, 0.95);
    H.grain(c, R, r, 6500, ['#8c5c44', '#aa765a', '#5a3424', '#c4947a'], 0.002, 0.007, 0.95, 0.25, 0.7);
    // 金箔：一片皱巴巴的薄片，折痕亮一道暗一道
    c.save(); c.translate(0.06 * R, -0.24 * R); c.rotate(0.3);
    const pg = []; for (let k = 0; k < 13; k++){ const a = k / 13 * TAU, q = (0.17 + r() * 0.1) * R; pg.push([Math.cos(a) * q * 1.25, Math.sin(a) * q]); }
    const pth = (dx, dy) => { c.beginPath(); pg.forEach(([px, py], j) => j ? c.lineTo(px + dx, py + dy) : c.moveTo(px + dx, py + dy)); c.closePath(); };
    c.fillStyle = 'rgba(30,12,4,.35)'; pth(0.012 * R, 0.016 * R); c.fill();
    const g = c.createLinearGradient(-0.2 * R, -0.15 * R, 0.2 * R, 0.15 * R); g.addColorStop(0, '#fff4b8'); g.addColorStop(0.3, '#ecc040'); g.addColorStop(0.55, '#b8821a'); g.addColorStop(0.8, '#f6d460'); g.addColorStop(1, '#c8901e');
    c.fillStyle = g; pth(0, 0); c.fill(); c.save(); pth(0, 0); c.clip(); c.lineCap = 'round';
    for (let i = 0; i < 20; i++){ const x = (r() - 0.5) * 0.5 * R, y = (r() - 0.5) * 0.36 * R, l = (0.03 + r() * 0.07) * R, a = r() * TAU;
      c.strokeStyle = r() < 0.5 ? 'rgba(120,76,6,.5)' : 'rgba(255,250,214,.75)'; c.lineWidth = (0.004 + r() * 0.005) * R; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    c.restore(); H.sparkle(c, -0.06 * R, -0.04 * R, 0.05 * R, 0.85); c.restore();
    H.soft(c, 0.42 * R, 0.52 * R, 0.62 * R, '16,6,2', 0.35); } },

// ---------- 红薯：这两年最火的那种，紫红的薯皮一捏裂成一块块，橙红的流心从缝里挤出来 ----------
{ id:'yam', name:'流心烤红薯', yam:1, mat:'slime', wax:0.78, crack:1.35, pitch:2600, price:20, soft:5, crisp:5, tint:'#ffe7d9', dough:'255,140,44', core:'paste', fill:{ kind:'milk', amount:0.14 }, sheen:0.2, bump:0.5,
  desc:'这两年最火的那款。紫红色的烤红薯皮，一按“咔”地裂成一大块一大块，露出橙红的薯心；一直捏，奶白的炼乳流心整根爆出来。',
  inside:yamIn(YAM(1.12, 0.5, 0.09, -0.42, 1.3)),
  paint(c, R, r){ H.yamSkin(c, R, r, YAM(1.12, 0.5, 0.09, -0.42, 1.3), { light:'#b4505c', mid:'#93303f', dark:'#6e2232', deep:'#4f1526', blot:['#5c1a2b', '#a8424c', '#7a3a34', '#c0606a'] }); } },

{ id:'chestnut', name:'板栗黄心薯', yam:1, mat:'dough', wax:0.82, crack:1.25, pitch:2400, price:22, soft:4, crisp:5, tint:'#fff1d8', dough:'255,206,96', core:'clay', fill:{ kind:'matcha', amount:0.12 }, sheen:0.16, bump:0.55,
  desc:'土黄里透粉的薯皮，里面是金黄的板栗薯泥，泥感芯绵密不粘手；壳碎开一块块黄心，最后挤出一大坨翠绿的抹茶流心。',
  inside:yamIn(YAM(1.05, 0.54, -0.07, -0.3, 4.1)),
  paint(c, R, r){ H.yamSkin(c, R, r, YAM(1.05, 0.54, -0.07, -0.3, 4.1), { light:'#d49a82', mid:'#b97a64', dark:'#946050', deep:'#6e4234', blot:['#8a5444', '#d8a890', '#a8705a', '#7a4a3c'], tip:'90,50,36', dust:'rgba(214,180,140,.35)' }); } },

{ id:'ube', name:'紫薯流心', yam:1, mat:'slime', wax:0.72, crack:1.3, pitch:2800, price:22, soft:5, crisp:4, tint:'#efe0f6', dough:'138,62,178', core:'water', fill:{ kind:'yolk', amount:0.13 }, sheen:0.22, bump:0.45,
  desc:'紫黑色的薯皮，裂开是亮紫色的水感芯，软到化开；捏到最后爆出金黄流油的咸蛋黄，紫配黄特别显色。',
  inside:yamIn(YAM(1.1, 0.48, 0.1, -0.55, 2.2)),
  paint(c, R, r){ H.yamSkin(c, R, r, YAM(1.1, 0.48, 0.1, -0.55, 2.2), { light:'#7a4a6a', mid:'#55304a', dark:'#3e2036', deep:'#2a1424', blot:['#2e1828', '#8a5a7a', '#5a3a40', '#6e3a5c'], tip:'30,12,24', dust:'rgba(190,160,150,.25)' }); } },

{ id:'candied', name:'糖心烤红薯', yam:1, mat:'crust', wax:0.88, crack:1.4, pitch:2300, price:24, soft:4, crisp:5, tint:'#ffe4cc', dough:'255,126,30', core:'malt', fill:{ kind:'heitang', amount:0.13 }, sheen:0.26, bump:0.5,
  desc:'烤到流糖的那种：皮上一块块焦斑，亮亮的糖蜜渗出来；壳厚，“咔”一声塌下去，芯是麦芽糖一样拉丝，最后爆出一滩深褐色的黑糖浆。',
  inside:yamIn(YAM(1.14, 0.5, 0.08, -0.36, 5.7)),
  paint(c, R, r){ H.yamSkin(c, R, r, YAM(1.14, 0.5, 0.08, -0.36, 5.7), { light:'#a24a46', mid:'#80303a', dark:'#5e2028', deep:'#40121c', blot:['#4a1620', '#9a4a40', '#6a3a28', '#b0584e'], char:10, syrup:5 }); } },

// ---------- 第 16 版新款：抖音上正火的夜光捏捏（必须装在袋子里捏）、液态玻璃、脆皮吐司、黄油小面包 ----------
{ id:'bluetears', name:'蓝眼泪夜光捏捏', bag:'clear', glow:'70,160,255', mat:'slime', glassy:1, wax:0.6, crack:0.9, pitch:4100, price:26, soft:5, crisp:4, tint:'#e2f1ff', dough:'226,242,255', core:'water', fill:{ kind:'bluetears', amount:0.12 }, sheen:0.5, bump:0.06, z:0.74, plump:1.1,
  desc:'抖音上最近很火的会发光的捏捏，只装在袋子里卖。白天是一块淡蓝、半透明的圆饼，上面嵌着三颗奶黄色的星星和一弯月亮；点“关灯”，整颗在黑暗里泛蓝光、星星月亮发黄绿色的光，越捏越亮，捏到爆开涌出一大坨发光的蓝色水浆。',
  inside:(x, y) => { const a = Math.atan2(y, x); return Math.hypot(x, y * 1.02) < 0.9 * (1 + 0.012 * Math.sin(6 * a + 0.7) + 0.008 * Math.sin(11 * a + 2)); },
  hmap:(x, y) => 1 + 0.24 * tearShape(x, y),
  paint(c, R, r){ H.base(c, R, ['#f6fcff', '#dcf0fd', '#bfe2f8', '#a2d4f3'], -0.32, -0.38, 1.45);
    // 半透明的胶体：里面一团团奶白的雾和更深一点的蓝
    H.mottle(c, R, r, 18, ['255,255,255', '235,246,255'], 0.1, 0.26, 0.4, 0.85);
    H.mottle(c, R, r, 10, ['130,196,240', '110,184,238'], 0.12, 0.3, 0.16, 0.8);
    // 胶里冻住的小气泡
    for (let i = 0; i < 26; i++){ const a = r() * TAU, d = Math.sqrt(r()) * 0.8, x = Math.cos(a) * d * R, y = Math.sin(a) * d * R, b = (0.008 + r() * 0.022) * R;
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = Math.max(0.6, b * 0.28); c.beginPath(); c.arc(x, y, b, 0, TAU); c.stroke();
      H.dot(c, x - b * 0.35, y - b * 0.35, b * 0.3, 'rgba(255,255,255,.8)'); }
    // 星星和月亮：奶黄色的夜光块，嵌在胶里，边上一圈淡淡的蓝影
    c.save(); c.translate(0.012 * R, 0.016 * R); tearPaths(c, R); c.fillStyle = 'rgba(60,130,200,.26)'; c.fill(); c.restore();
    c.save(); tearPaths(c, R); c.clip();
    const g = c.createLinearGradient(-0.6 * R, -0.6 * R, 0.6 * R, 0.6 * R); g.addColorStop(0, '#fffbe2'); g.addColorStop(0.5, '#f6eec2'); g.addColorStop(1, '#e4d79e');
    c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R);
    H.mottle(c, R, r, 14, ['255,255,240', '230,214,150'], 0.03, 0.08, 0.45, 0.8);
    c.restore();
    c.save(); tearPaths(c, R); c.lineJoin = 'round'; c.lineWidth = 0.012 * R; c.strokeStyle = 'rgba(210,190,120,.55)'; c.stroke(); c.restore();
    c.save(); c.translate(-0.006 * R, -0.008 * R); tearPaths(c, R); c.lineJoin = 'round'; c.lineWidth = 0.008 * R; c.strokeStyle = 'rgba(255,255,248,.7)'; c.stroke(); c.restore();
    // 表面的水光
    H.glint(c, R, -0.42, -0.5, 0.3, 0.09, -0.6, 0.75); H.glint(c, R, 0.5, 0.42, 0.12, 0.04, -0.6, 0.4);
    H.sparkle(c, -0.3 * R, -0.58 * R, 0.05 * R, 0.8); } },

{ id:'liquidglass', name:'液态玻璃蛋黄', mat:'slime', glassy:1, wax:0.64, crack:0.85, pitch:4700, price:24, soft:5, crisp:5, tint:'#e8f6f5', dough:'232,246,244', core:'water', fill:{ kind:'yolk', amount:0.13 }, sheen:0.65, bump:0.04, z:0.92, plump:1.22,
  desc:'抖音上正火的“液态玻璃”：整颗透明得像一滴玻璃，正中间悬着一颗溏心蛋黄。壳脆得像糖玻璃，一按“咔”地爬满裂纹；捏到最后蛋黄一破，橙黄的蛋液涌出来。',
  inside:(x, y) => x * x + (y - 0.02) ** 2 < 0.84 * 0.84,
  hmap:(x, y) => 1 + 0.06 * Math.exp(-(x * x + (y - 0.06) ** 2) / 0.09),
  paint(c, R, r){ H.base(c, R, ['#f6fcfb', '#dcf2f0', '#bfe4e2', '#9fd2cf'], -0.32, -0.4, 1.35);
    // 玻璃的边像一颗透镜：一圈折射出来的灰，最外面一道亮边
    { const g = c.createRadialGradient(0, 0.02 * R, 0.56 * R, 0, 0.02 * R, 0.86 * R); g.addColorStop(0, 'rgba(120,150,160,0)'); g.addColorStop(0.45, 'rgba(255,255,255,.28)'); g.addColorStop(0.62, 'rgba(90,160,160,.16)'); g.addColorStop(0.86, 'rgba(30,104,108,.5)'); g.addColorStop(0.95, 'rgba(255,255,255,.65)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); }
    // 透明的玻璃里折射出来的暗边（左上亮、右下暗），光穿过蛋黄在下面打出一片橙色的光斑
    H.soft(c, 0.3 * R, 0.36 * R, 0.5 * R, '40,120,122', 0.22); H.soft(c, -0.3 * R, -0.3 * R, 0.4 * R, '255,255,255', 0.35);
    H.soft(c, 0.14 * R, 0.36 * R, 0.4 * R, '255,180,50', 0.38);
    // 悬在正中间的蛋黄
    { const x0 = 0.02 * R, y0 = 0.08 * R, rr = 0.32 * R; H.soft(c, x0 + 0.05 * R, y0 + 0.07 * R, rr * 1.25, '150,70,0', 0.28); const g = c.createRadialGradient(x0 - 0.12 * R, y0 - 0.12 * R, 0.02 * R, x0, y0, rr);
      g.addColorStop(0, '#ffe08a'); g.addColorStop(0.35, '#ffb52e'); g.addColorStop(0.78, '#ee8410'); g.addColorStop(0.93, '#c86206'); g.addColorStop(1, 'rgba(200,98,6,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x0, y0, rr, 0, TAU); c.fill(); H.soft(c, x0 - 0.1 * R, y0 - 0.12 * R, 0.1 * R, '255,250,220', 0.75); }
    // 玻璃里冻住的小气泡
    for (let i = 0; i < 18; i++){ const a = r() * TAU, d = 0.42 + r() * 0.36, x = Math.cos(a) * d * R, y = Math.sin(a) * d * R, b = (0.008 + r() * 0.018) * R;
      c.strokeStyle = 'rgba(150,175,182,.5)'; c.lineWidth = Math.max(0.6, b * 0.25); c.beginPath(); c.arc(x, y, b, 0, TAU); c.stroke(); H.dot(c, x - b * 0.35, y - b * 0.35, b * 0.3, 'rgba(255,255,255,.9)'); }
    H.glint(c, R, -0.36, -0.46, 0.32, 0.1, -0.7, 0.9); H.glint(c, R, 0.46, 0.4, 0.14, 0.04, -0.7, 0.5); H.sparkle(c, -0.26 * R, -0.56 * R, 0.06 * R, 0.9); } },

{ id:'ambertoast', name:'琥珀脆皮吐司', mat:'crust', glassy:1, wax:0.9, crack:0.8, pitch:4300, price:22, soft:4, crisp:5, tint:'#fbe8c8', dough:'255,248,232', core:'cloud', fill:{ kind:'jam', amount:0.12 }, sheen:0.55, bump:0.1, z:0.64, plump:1.05,
  desc:'最近火起来的“脆皮吐司”：吐司片上烤出一层琥珀色的焦糖脆壳，亮得能照出人影。一按“咔嚓”裂成一片片糖玻璃，下面是雪白松软的吐司芯；捏到最后，红红的草莓酱挤出来。',
  inside:TOAST,
  paint(c, R, r){ H.base(c, R, ['#c88a46', '#a1612a', '#70401a'], -0.2, -0.4, 1.5); const pts = outline(TOAST, 0, 0.1);
    // 烤得金棕的吐司边
    H.grain(c, R, r, 500, ['#7a4418', '#d29a58', '#5e3412'], 0.003, 0.008, 1.1, 0.15, 0.4);
    // 琥珀色的焦糖脆壳，下面隐约透出吐司的气孔
    c.save(); shapePath(c, R, pts, 0, 0.1, 0.09); c.clip();
    { const g = c.createLinearGradient(-0.6 * R, -0.7 * R, 0.6 * R, 0.8 * R); g.addColorStop(0, '#fbd27e'); g.addColorStop(0.45, '#eea640'); g.addColorStop(1, '#cf7a1e'); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); }
    for (let i = 0; i < 120; i++){ const x = (r() * 2 - 1) * 0.8 * R, y = (r() * 1.9 - 0.85) * R, rr = (0.008 + r() * 0.022) * R; c.fillStyle = `rgba(150,80,16,${0.12 + r() * 0.18})`; c.beginPath(); c.ellipse(x, y, rr * 1.3, rr, r() * 3, 0, TAU); c.fill(); }
    H.mottle(c, R, r, 14, ['200,110,20', '255,214,130'], 0.08, 0.22, 0.3, 0.8);
    // 边上糖浆积得厚，颜色深一点
    c.lineWidth = 0.05 * R; c.strokeStyle = 'rgba(170,86,14,.35)'; shapePath(c, R, pts, 0, 0.1, 0.09); c.stroke(); c.restore();
    H.emboss(c, R, () => shapePath(c, R, pts, 0, 0.1, 0.09), 0.014, 'rgba(80,36,8,.45)', 'rgba(255,226,160,.5)');
    H.glint(c, R, -0.3, -0.42, 0.34, 0.08, -0.5, 0.85); H.glint(c, R, 0.24, 0.3, 0.2, 0.05, -0.5, 0.5); H.sparkle(c, -0.42 * R, -0.46 * R, 0.06 * R, 0.85); } },

{ id:'butterroll', name:'海盐黄油小面包', mat:'cloud', wax:0.5, crack:0.85, pitch:3200, price:18, soft:5, crisp:4, tint:'#fdecd0', dough:'255,244,214', core:'cloud', fill:{ kind:'milk', amount:0.13 }, sheen:0.4, bump:0.18, z:0.9,
  desc:'最近很火的黄油小面包：刷了蛋液烤得油亮金黄，顶上一道开口淌着化开的黄油，撒着几粒海盐。软软一捏就扁下去，表皮“嚓”地裂开，最后挤出一大坨雪白的炼乳。',
  inside:eggIn(0, 0.04, 0.6, 0.92, Math.PI / 2, 0.06),
  hmap:(x, y) => 1 - 0.2 * Math.exp(-((y - ROLL_SL(x)) ** 2) / 0.003) * Math.max(0, 1 - (x / 0.62) ** 2),
  paint(c, R, r){ H.base(c, R, ['#f3c06a', '#d98c30', '#a85a1a', '#8a4612'], -0.15, -0.35, 1.25);
    // 底边烤得浅：一圈淡金色
    { const g = c.createRadialGradient(0, 0.04 * R, 0.5 * R, 0, 0.04 * R, 0.95 * R); g.addColorStop(0, 'rgba(250,206,130,0)'); g.addColorStop(0.75, 'rgba(250,206,130,0)'); g.addColorStop(1, 'rgba(250,210,140,.55)'); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); }
    H.mottle(c, R, r, 16, ['150,70,16', '250,190,100'], 0.08, 0.22, 0.28, 0.85);
    H.grain(c, R, r, 400, ['#8a4612', '#f6c878'], 0.003, 0.007, 0.95, 0.1, 0.3);
    // 顶上的开口：露出浅色的面包芯，淌着化开的黄油
    const slit = () => { c.beginPath(); for (let i = 0; i <= 40; i++){ const x = -0.62 + 1.24 * i / 40; c.lineTo(x * R, (ROLL_SL(x) - ROLL_W(x)) * R); }
      for (let i = 40; i >= 0; i--){ const x = -0.62 + 1.24 * i / 40; c.lineTo(x * R, (ROLL_SL(x) + ROLL_W(x)) * R); } c.closePath(); };
    c.save(); c.translate(0, 0.012 * R); slit(); c.fillStyle = 'rgba(110,50,10,.4)'; c.fill(); c.restore();
    c.save(); slit(); c.fillStyle = '#f9e2b0'; c.fill(); c.clip(); H.mottle(c, R, r, 10, ['255,226,110', '255,240,190'], 0.04, 0.1, 0.6, 0.7); c.restore();
    c.strokeStyle = 'rgba(255,214,80,.8)'; c.lineWidth = 0.032 * R; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i <= 30; i++){ const x = -0.45 + 0.9 * i / 30; c.lineTo(x * R, (ROLL_SL(x) + 0.008) * R); } c.stroke();
    c.strokeStyle = 'rgba(255,250,220,.7)'; c.lineWidth = 0.01 * R; c.beginPath(); for (let i = 0; i <= 30; i++){ const x = -0.4 + 0.8 * i / 30; c.lineTo(x * R, (ROLL_SL(x) - 0.004) * R); } c.stroke();
    // 海盐粒
    for (let i = 0; i < 22; i++){ const x = (r() * 2 - 1) * 0.6, y = ROLL_SL(x) + (r() * 2 - 1) * 0.18; c.save(); c.translate(x * R, y * R); c.rotate(r() * 3); const sz = (0.008 + r() * 0.012) * R;
      c.fillStyle = 'rgba(120,70,30,.25)'; c.fillRect(-sz + 1, -sz * 0.7 + 1, sz * 2, sz * 1.4); c.fillStyle = 'rgba(255,255,255,.95)'; c.fillRect(-sz, -sz * 0.7, sz * 2, sz * 1.4); c.restore(); }
    H.glint(c, R, -0.32, -0.32, 0.3, 0.08, -0.35, 0.7); H.glint(c, R, 0.42, -0.24, 0.14, 0.04, -0.35, 0.45); } },

// ---------- 第 16 版新款（二）：抖音博主吐司椰椰点赞最高的恐龙蛋，和小萌萌哥测评里几家店的招牌款 ----------
{ id:'dinoegg', name:'爆浆恐龙蛋', mat:'crust', wax:0.86, crack:1.2, pitch:3500, price:26, soft:5, crisp:5, tint:'#fbefe6', dough:'255,250,244', core:'cream', fill:{ kind:'dinogoo', amount:0.18 }, sheen:0.3, bump:0.22, z:1.05, plump:1.3,
  desc:'抖音博主吐司椰椰最近点赞最高的一条：一只巨大的恐龙蛋，奶白的蛋壳上晕着水彩一样的蜜桃粉和湖蓝。壳薄而脆，一捏裂成一大片一大片白色的壳；里面憋着满满一大坨亮橙色的浆，捏破的一瞬间整颗涌出来。',
  inside:eggIn(0, 0.04, 0.66, 0.94, -0.22, 0.16),
  paint(c, R, r){ H.base(c, R, ['#fdf8f0', '#f1e6d8', '#dccdb9'], -0.3, -0.4, 1.5);
    // 水彩一样晕开的蜜桃粉和湖蓝：几大块、边缘很软，互相叠在一起（照视频里那颗大蛋）
    const wash = (x, y, rx, ry, rot, col, a) => { c.save(); c.translate(x * R, y * R); c.rotate(rot); c.scale(1, ry / rx); const g = c.createRadialGradient(0, 0, 0, 0, 0, rx * R);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.55, `rgba(${col},${a * 0.75})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx * R, 0, TAU); c.fill(); c.restore(); };
    wash(-0.28, -0.42, 0.5, 0.36, -0.4, '244,160,118', 0.75); wash(0.3, 0.1, 0.46, 0.3, 0.5, '238,150,110', 0.6); wash(-0.2, 0.46, 0.44, 0.3, 0.2, '246,176,136', 0.55);
    wash(0.18, -0.36, 0.36, 0.26, 0.8, '140,204,200', 0.5); wash(-0.36, 0.12, 0.34, 0.24, -0.6, '150,210,204', 0.45); wash(0.34, 0.6, 0.3, 0.2, 0.1, '140,200,198', 0.38);
    wash(0.02, -0.04, 0.3, 0.22, 0.3, '253,247,238', 0.7); wash(0.4, -0.66, 0.22, 0.16, 0.3, '253,247,238', 0.6);
    H.mottle(c, R, r, 16, ['250,214,190', '190,226,222', '255,250,244'], 0.06, 0.16, 0.3, 0.85);
    H.grain(c, R, r, 500, ['#c9b8a2', '#fffaf2', '#e8a888'], 0.002, 0.006, 1.0, 0.1, 0.35);
    H.glint(c, R, -0.26, -0.46, 0.26, 0.1, -0.7, 0.45); } },

{ id:'flossbun', name:'咸蛋黄肉松小贝', mat:'cloud', wax:0.55, crack:0.9, pitch:3000, price:22, soft:5, crisp:4, tint:'#fff1d2', dough:'255,248,226', core:'cloud', fill:{ kind:'cream', amount:0.13 }, sheen:0.3, bump:0.45, z:0.92,
  desc:'捏捏店豆思思的招牌款：圆圆一颗小贝，顶上刷得油亮的咸蛋黄，四周滚满金黄蓬松的肉松。一捏肉松簌簌往下掉、蛋黄壳裂开，挤到最后涌出一大坨雪白的沙拉奶油。',
  inside:(x, y) => x * x + (y - 0.02) ** 2 < 0.82 * 0.82,
  hmap:(x, y) => { const d = Math.hypot(x, y - 0.02); return 1 + 0.05 * Math.sin(d * 40 + Math.atan2(y, x) * 7) * Math.min(1, Math.max(0, (d - 0.42) / 0.1)); },
  paint(c, R, r){ H.base(c, R, ['#f8d987', '#ebbb58', '#cc902e'], -0.25, -0.35, 1.4);
    // 顶上一块油亮的咸蛋黄
    { const g = c.createRadialGradient(-0.08 * R, -0.12 * R, 0.02 * R, 0, -0.02 * R, 0.48 * R); g.addColorStop(0, '#ffc860'); g.addColorStop(0.55, '#f6a232'); g.addColorStop(0.9, '#e48a1c'); g.addColorStop(1, 'rgba(228,138,28,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, -0.02 * R, 0.48 * R, 0, TAU); c.fill(); H.mottle(c, R, r, 8, ['255,214,120', '214,120,20'], 0.04, 0.1, 0.35, 0.35); }
    // 一圈蓬松的肉松：一根根细丝，外圈最密，有几根搭到蛋黄上
    c.lineCap = 'round'; const cols = ['#f7d774', '#efc458', '#e2ab3e', '#fbe7a0', '#d99a34'];
    for (let i = 0; i < 1400; i++){ const a = r() * TAU, d = 0.36 + Math.pow(r(), 0.6) * 0.5, x = Math.cos(a) * d, y = 0.02 + Math.sin(a) * d, l = (0.025 + r() * 0.05) * R, b = r() * TAU;
      c.strokeStyle = cols[(r() * cols.length) | 0]; c.globalAlpha = 0.55 + r() * 0.45; c.lineWidth = (0.004 + r() * 0.006) * R; c.beginPath(); c.moveTo(x * R, y * R);
      c.quadraticCurveTo(x * R + Math.cos(b + 1) * l * 0.6, y * R + Math.sin(b + 1) * l * 0.6, x * R + Math.cos(b) * l, y * R + Math.sin(b) * l); c.stroke(); }
    c.globalAlpha = 1; H.glint(c, R, -0.14, -0.2, 0.16, 0.06, -0.6, 0.7); } },

{ id:'strawcake', name:'草莓奶油蛋糕', mat:'cloud', wax:0.45, crack:0.85, pitch:3400, price:24, soft:5, crisp:4, tint:'#fff0f2', dough:'255,232,186', core:'cloud', fill:{ kind:'jam', amount:0.13 }, sheen:0.28, bump:0.2, z:0.86, plump:1.12,
  desc:'捏捏店有点甜捏的招牌：一只圆圆的草莓奶油小蛋糕，雪白的鲜奶油上裱了一圈花，顶上两颗切半的草莓。奶油壳一按就碎，露出金黄的蛋糕胚；一直捏，红红的草莓酱整坨挤出来。',
  inside:(x, y) => x * x + (y - 0.02) ** 2 < 0.86 * 0.86,
  hmap:(x, y) => { let v = 0; for (const [cx, cy, rx, ry, a] of CAKE_ST){ const ca = Math.cos(a), sa = Math.sin(a), u = ((x - cx) * ca + (y - cy) * sa) / rx, w = (-(x - cx) * sa + (y - cy) * ca) / ry; v = Math.max(v, Math.sqrt(Math.max(0, 1 - u * u - w * w))); }
    let rs = 0; for (const [px, py] of CAKE_RS){ const d = Math.hypot(x - px, y - py); rs = Math.max(rs, Math.max(0, 1 - d / 0.11)); } return 1 + 0.26 * v + 0.14 * rs; },
  paint(c, R, r){ H.base(c, R, ['#fffefb', '#fbf3ee', '#ecdcd4'], -0.3, -0.38, 1.5);
    // 抹面的奶油：一道道刮刀纹
    for (let i = 0; i < 14; i++){ const y0 = (r() * 2 - 1) * 0.8; c.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '220,204,196'},${0.25 + r() * 0.2})`; c.lineWidth = (0.01 + r() * 0.02) * R;
      c.beginPath(); c.moveTo(-0.9 * R, y0 * R); c.quadraticCurveTo(0, (y0 + (r() - 0.5) * 0.3) * R, 0.9 * R, (y0 + (r() - 0.5) * 0.2) * R); c.stroke(); }
    // 一圈裱花：每朵是一圈圈旋进去的奶油
    for (const [px, py] of CAKE_RS){ for (let k = 0; k < 4; k++){ const rr = (0.1 - k * 0.022) * R, ox = px * R + k * 0.004 * R, oy = py * R - k * 0.006 * R;
        c.fillStyle = k % 2 ? '#fffdfa' : '#f1e4de'; c.beginPath(); c.arc(ox, oy, rr, 0, TAU); c.fill(); }
      H.soft(c, (px - 0.03) * R, (py - 0.04) * R, 0.05 * R, '255,255,255', 0.8); }
    // 两颗切半的草莓：切面朝上，白芯带粉红的纹，外面一圈深红
    for (const [cx, cy, rx, ry, a] of CAKE_ST){ c.save(); c.translate(cx * R, cy * R); c.rotate(a); c.scale(rx * R, ry * R);
      c.fillStyle = 'rgba(120,40,40,.25)'; c.beginPath(); c.arc(0.06, 0.1, 1, 0, TAU); c.fill();
      let g = c.createRadialGradient(-0.2, -0.25, 0.05, 0, 0, 1); g.addColorStop(0, '#ff5a62'); g.addColorStop(0.6, '#d9202e'); g.addColorStop(1, '#a8101e'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, TAU); c.fill();
      g = c.createRadialGradient(0, 0, 0.05, 0, 0, 0.82); g.addColorStop(0, '#fff6f4'); g.addColorStop(0.4, '#ffd2d4'); g.addColorStop(0.78, '#f66a76'); g.addColorStop(1, 'rgba(244,90,104,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, 0.8, 0.72, 0, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,240,240,.6)'; c.lineWidth = 0.04; for (let k = 0; k < 7; k++){ const b = k / 7 * TAU; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(b) * 0.6, Math.sin(b) * 0.55); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.ellipse(-0.35, -0.42, 0.3, 0.12, -0.5, 0, TAU); c.fill(); c.restore(); }
    H.speck(c, R, r, 120, ['rgba(255,255,255,.7)'], 0.003, 0.007, 0.8); } },

{ id:'peachmochi', name:'桃桃麻薯团', mat:'mochi', wax:0.5, crack:0.85, pitch:3300, price:22, soft:5, crisp:4, tint:'#ffe9ee', dough:'255,248,244', core:'mochi', fill:{ kind:'custard', amount:0.13 }, sheen:0.3, bump:0.18, z:0.9,
  desc:'捏捏店桃小里里的招牌：四颗挤在一起的蜜桃麻薯团，顶上是一抹桃红，往下渐渐变成奶白，像熟透的桃子。糯叽叽一捏就拉开，粉色的壳裂成小片，最后挤出金黄的卡仕达。',
  inside:(x, y) => PEACHB.some(([cx, cy, rr]) => (x - cx) ** 2 + (y - cy) ** 2 < rr * rr),
  hmap:(x, y) => { let m = 0; for (const [cx, cy, rr] of PEACHB){ const d = ((x - cx) ** 2 + (y - cy) ** 2) / (rr * rr); if (d < 1) m = Math.max(m, Math.sqrt(1 - d)); } return 0.5 + 0.5 * m; },
  paint(c, R, r){ H.base(c, R, ['#fffaf8', '#fbe9ea', '#f0d2d6'], -0.3, -0.35, 1.5);
    // 每颗团子：左上桃红，往右下渐渐白
    for (const [cx, cy, rr] of PEACHB){ const g = c.createRadialGradient((cx - rr * 0.45) * R, (cy - rr * 0.5) * R, 0, cx * R, cy * R, rr * 1.15 * R);
      g.addColorStop(0, 'rgba(232,64,96,.95)'); g.addColorStop(0.35, 'rgba(242,120,146,.8)'); g.addColorStop(0.7, 'rgba(252,206,214,.45)'); g.addColorStop(1, 'rgba(255,250,250,0)');
      c.fillStyle = g; c.beginPath(); c.arc(cx * R, cy * R, rr * R, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(190,120,130,.25)'; c.lineWidth = 0.012 * R; c.beginPath(); c.arc(cx * R, cy * R, rr * 0.99 * R, 0, TAU); c.stroke();
      H.soft(c, (cx - rr * 0.3) * R, (cy - rr * 0.38) * R, rr * 0.3 * R, '255,255,255', 0.55); }
    // 薄薄一层防粘的粉
    H.grain(c, R, r, 700, ['#ffffff', '#fbe4e8'], 0.002, 0.006, 0.9, 0.2, 0.5); } },

{ id:'chocobomb', name:'黑巧爆浆球', mat:'crust', wax:0.96, crack:1.25, pitch:3900, price:24, soft:4, crisp:5, tint:'#f3e6dc', dough:'252,249,245', core:'cloud', fill:{ kind:'milk', amount:0.14 }, sheen:0.62, bump:0.08, z:1.0, plump:1.25,
  desc:'捏捏店 O椰耶的开箱第一颗：一整颗亮得反光的黑巧克力球，表面几个小气孔。壳硬，一按“咔”地裂成几大块，露出雪白的棉花糖芯；接着捏，一大坨奶白的炼乳从缝里涌出来。',
  inside:(x, y) => x * x + (y - 0.02) ** 2 < 0.86 * 0.86,
  paint(c, R, r){ H.base(c, R, ['#7a452a', '#552a17', '#341a0d', '#241008'], -0.3, -0.4, 1.4);
    H.mottle(c, R, r, 10, ['120,70,40', '40,18,8'], 0.1, 0.3, 0.25, 0.8);
    // 巧克力表面的小气孔：一个个小坑，下沿一点亮边
    for (let i = 0; i < 14; i++){ const a = r() * TAU, d = Math.sqrt(r()) * 0.72, x = Math.cos(a) * d * R, y = Math.sin(a) * d * R, b = (0.012 + r() * 0.022) * R;
      H.dot(c, x, y, b, 'rgba(20,8,2,.6)'); c.strokeStyle = 'rgba(190,140,110,.4)'; c.lineWidth = b * 0.3; c.beginPath(); c.arc(x, y, b * 0.9, 0.3, Math.PI - 0.3); c.stroke(); }
    // 镜面一样的反光：一大片窗光 + 边上一道
    H.glint(c, R, -0.32, -0.44, 0.34, 0.1, -0.7, 0.9); H.glint(c, R, -0.12, -0.6, 0.12, 0.03, -0.7, 0.6); H.glint(c, R, 0.48, 0.38, 0.16, 0.04, -0.7, 0.4); } },

// ---------- 新款：小红书上正火的——水果切面、街头小吃、能剥的、萌萌的肉垫（全照真东西做，圆鼓鼓的） ----------
// ---------- 第 14 版新款：照真东西画，爆出来的馅和外皮是不一样的颜色 ----------
// ---------- 第 15 版新款：照小红书 2026 年 12 月正火的样子做（早茶、冬天街头小吃、圣诞季、网红零食）----------
{ id:'liusha', name:'流沙奶黄包', mat:'cloud', wax:0.4, crack:0.85, pitch:3600, price:22, soft:5, crisp:4, tint:'#fff3dc', dough:'255,251,242', core:'cloud', fill:{ kind:'liusha', amount:0.14 }, sheen:0.3, bump:0.12,
  desc:'早茶里的流沙包：雪白松软，皮薄得透出一点金黄。一按软软地陷下去，捏破的一瞬间，咸蛋黄流沙“噗”地涌出来，沙沙的一大坨。',
  inside:(x, y) => Math.abs(x / 0.95) ** 2.3 + Math.abs((y - 0.05) / 0.9) ** 2.3 < 1,
  paint(c, R, r){ H.base(c, R, ['#fffdf7', '#f9efdc', '#e9d3ac'], -0.3, -0.35, 1.5);
    H.soft(c, 0.04 * R, 0.06 * R, 0.5 * R, '255,196,96', 0.24);
    H.mottle(c, R, r, 16, ['255,255,255', '236,222,200'], 0.08, 0.22, 0.35, 0.9);
    H.grain(c, R, r, 900, ['#ffffff', '#efe4d2', '#e6d6bc'], 0.002, 0.006, 0.95, 0.2, 0.55);
    c.lineCap = 'round'; for (let i = 0; i < 14; i++){ const a = i / 14 * TAU + (r() - 0.5) * 0.2, l = 0.12 + r() * 0.12;
      c.strokeStyle = 'rgba(190,160,120,.16)'; c.lineWidth = (0.012 + r() * 0.01) * R; c.beginPath(); c.moveTo(Math.cos(a) * 0.04 * R, Math.sin(a) * 0.04 * R);
      c.quadraticCurveTo(Math.cos(a + 0.25) * l * 0.6 * R, Math.sin(a + 0.25) * l * 0.6 * R, Math.cos(a + 0.35) * l * R, Math.sin(a + 0.35) * l * R); c.stroke(); }
    H.soft(c, 0, 0, 0.05 * R, '200,170,130', 0.3);
    H.soft(c, 0.3 * R, 0.55 * R, 0.5 * R, '150,120,90', 0.12); H.glint(c, R, -0.38, -0.4, 0.3, 0.12, -0.7, 0.22); } },

{ id:'haw', name:'糖雪球山楂', mat:'frost', wax:0.7, crack:0.75, pitch:4500, price:20, soft:4, crisp:5, tint:'#ffe6e6', dough:'246,214,160', core:'clay', fill:{ kind:'haw', amount:0.12 }, mix:['perlite'], sheen:0.2, bump:0.4,
  desc:'冬天街头的糖雪球：红红的大山楂滚满一层厚厚的白砂糖霜。一捏“沙沙”像踩雪，糖壳簌簌往下掉，露出淡黄的山楂肉，再捏爆出一大坨深红的山楂酱。',
  inside: blobIn(0, 0.04, 0.88, 0.035, 1.3),
  paint(c, R, r){ H.base(c, R, ['#e8484a', '#b8161e', '#6a0810'], -0.3, -0.3, 1.4);
    H.mottle(c, R, r, 16, ['230,60,50', '120,10,20', '250,120,90'], 0.08, 0.2, 0.4, 0.9);
    // 一整层厚厚的糖霜：几乎全白，红色只从糖薄的地方隐隐透出粉红
    c.fillStyle = 'rgba(255,250,248,.8)'; c.fillRect(-1.3 * R, -1.3 * R, 2.6 * R, 2.6 * R);
    for (let i = 0; i < 26; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.85; H.soft(c, Math.cos(a) * q * R, (0.04 + Math.sin(a) * q) * R, (0.06 + r() * 0.12) * R, '214,60,66', 0.18 + r() * 0.2); }
    for (let i = 0; i < 90; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.95; H.soft(c, Math.cos(a) * q * R, (0.04 + Math.sin(a) * q) * R, (0.05 + r() * 0.1) * R, '255,255,255', 0.35 + r() * 0.4); }
    H.grain(c, R, r, 5200, ['#ffffff', '#f6f0f0', '#ebe2e2', '#ffffff', '#f2d6d6'], 0.003, 0.012, 0.95, 0.4, 0.95);
    for (let i = 0; i < 22; i++) H.sparkle(c, (r() * 1.7 - 0.85) * R, (r() * 1.7 - 0.8) * R, (0.008 + r() * 0.01) * R, 0.45 + r() * 0.35);
    H.soft(c, 0.3 * R, 0.6 * R, 0.36 * R, '190,30,40', 0.28); H.soft(c, -0.6 * R, 0.3 * R, 0.2 * R, '200,40,46', 0.22);
    H.soft(c, 0.02 * R, -0.04 * R, 0.1 * R, '120,60,40', 0.45); c.lineCap = 'round';
    for (let i = 0; i < 5; i++){ const a = i / 5 * TAU + r() * 0.3; c.strokeStyle = 'rgba(90,40,24,.6)'; c.lineWidth = 0.014 * R;
      c.beginPath(); c.moveTo(0.02 * R, -0.04 * R); c.lineTo((0.02 + Math.cos(a) * 0.05) * R, (-0.04 + Math.sin(a) * 0.05) * R); c.stroke(); } } },

{ id:'xmasapple', name:'平安果奶油苹果', mat:'dough', wax:0.78, crack:0.95, pitch:3500, price:24, soft:4, crisp:5, tint:'#ffe3e0', dough:'255,246,220', core:'clay', fill:{ kind:'syrup', amount:0.12 }, sheen:0.5, bump:0.12,
  desc:'平安夜送的平安果：红亮的大苹果，顶上淋了一圈奶油，顺着果皮往下挂。“咔”一声裂开是奶白的果肉，再捏涌出琥珀色的焦糖。',
  hmap:(x, y) => 1 - 0.22 * Math.exp(-(x * x + (y + 0.4) ** 2) / 0.02),
  inside:(x, y) => { const yy = y - 0.08, w = 0.93 - 0.14 * Math.max(0, yy); return (x / w) ** 2 + (yy / 0.84) ** 2 < 1 || seg(x, y, 0.02, -0.4, 0.12, -0.8, 0.04); },
  paint(c, R, r){ H.base(c, R, ['#ff5a4c', '#d01a22', '#6e0612'], -0.3, -0.25, 1.35);
    c.lineCap = 'round'; for (let i = 0; i < 40; i++){ const x0 = r() * 1.7 - 0.85; c.strokeStyle = r() < 0.5 ? 'rgba(255,170,90,.12)' : 'rgba(110,0,20,.14)'; c.lineWidth = (0.01 + r() * 0.03) * R;
      c.beginPath(); c.moveTo(x0 * 0.4 * R, -0.42 * R); c.quadraticCurveTo(x0 * 1.1 * R, 0.1 * R, x0 * 0.7 * R, 0.9 * R); c.stroke(); }
    H.soft(c, 0.45 * R, 0.45 * R, 0.4 * R, '255,190,80', 0.2);
    H.grain(c, R, r, 160, ['#ffd9a0'], 0.003, 0.006, 0.85, 0.3, 0.6);
    // 奶油：从顶上淋下来，边上挂下来几道，长短不一
    const drips = []; for (let i = 0; i < 9; i++) drips.push([-0.78 + i * 0.195 + (r() - 0.5) * 0.06, 0.06 + r() * 0.3, 0.05 + r() * 0.03]);
    const edge = x => { let y = -0.2 + 0.04 * Math.sin(7 * x + 1) + 0.18 * x * x; for (const [dx, L, w] of drips){ const t = (x - dx) / w; if (Math.abs(t) < 1) y += L * Math.sqrt(1 - t * t); } return y; };
    const cream = (o = 0) => { c.beginPath(); c.moveTo(-1.3 * R, -1.3 * R); c.lineTo(1.3 * R, -1.3 * R); for (let i = 0; i <= 260; i++){ const x = 1.3 - i / 260 * 2.6; c.lineTo(x * R, (edge(x) + o) * R); } c.closePath(); };
    c.fillStyle = 'rgba(80,0,10,.3)'; cream(0.035); c.fill();
    const cg = c.createLinearGradient(-0.4 * R, -0.8 * R, 0.4 * R, 0.4 * R); cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.6, '#fbf4ec'); cg.addColorStop(1, '#e8dccc'); c.fillStyle = cg; cream(); c.fill();
    c.save(); cream(); c.clip(); H.mottle(c, R, r, 12, ['255,255,255', '230,218,200'], 0.06, 0.16, 0.4, 0.9);
    for (const [dx, L] of drips) H.glint(c, R, dx - 0.015, -0.12 + L * 0.7, 0.025, 0.05, 0, 0.7); H.glint(c, R, -0.3, -0.42, 0.25, 0.07, -0.3, 0.6); c.restore();
    H.soft(c, 0.02 * R, -0.42 * R, 0.12 * R, '170,150,130', 0.45);
    c.strokeStyle = '#5a3a1e'; c.lineWidth = 0.05 * R; c.beginPath(); c.moveTo(0.02 * R, -0.4 * R); c.quadraticCurveTo(0.05 * R, -0.62 * R, 0.12 * R, -0.8 * R); c.stroke();
    c.strokeStyle = 'rgba(200,160,110,.5)'; c.lineWidth = 0.012 * R; c.beginPath(); c.moveTo(0.005 * R, -0.44 * R); c.quadraticCurveTo(0.035 * R, -0.62 * R, 0.1 * R, -0.78 * R); c.stroke();
    c.save(); c.translate(0.08 * R, -0.62 * R); c.rotate(-0.5); const L = 0.42 * R;
    const lf = () => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.45, -0.17 * R, L, -0.02 * R); c.quadraticCurveTo(L * 0.5, 0.13 * R, 0, 0); c.closePath(); };
    c.fillStyle = 'rgba(40,20,0,.3)'; c.save(); c.translate(0.012 * R, 0.02 * R); lf(); c.fill(); c.restore();
    const lg = c.createLinearGradient(0, -0.1 * R, 0, 0.1 * R); lg.addColorStop(0, '#5f9a34'); lg.addColorStop(1, '#2e6418'); c.fillStyle = lg; lf(); c.fill();
    c.strokeStyle = 'rgba(200,230,150,.5)'; c.lineWidth = 0.008 * R; c.beginPath(); c.moveTo(0.02 * R, 0); c.quadraticCurveTo(L * 0.5, -0.03 * R, L * 0.92, -0.02 * R); c.stroke(); c.restore();
    H.glint(c, R, -0.5, 0.25, 0.16, 0.06, -1.2, 0.7); H.glint(c, R, 0.55, 0.15, 0.08, 0.025, 1.1, 0.5); } },

{ id:'blueberry', name:'爆浆大蓝莓', mat:'slime', wax:0.66, crack:0.9, pitch:3600, price:22, soft:5, crisp:4, tint:'#e4e7f6', dough:'176,150,206', core:'water', fill:{ kind:'yogurt', amount:0.13 }, sheen:0.15, bump:0.1,
  desc:'比拳头还大的蓝莓，表面一层白白的果霜，顶上一个小皇冠。一捏果霜被抹开、露出深紫色，再捏爆出一大坨雪白的酸奶。',
  hmap:(x, y) => 1 - 0.3 * Math.exp(-(x * x + (y + 0.05) ** 2) / 0.018),
  inside:(x, y) => ell(x, y, 0, 0.04, 0.93, 0.87),
  paint(c, R, r){ H.base(c, R, ['#5a6aa8', '#2e3470', '#14163a'], -0.3, -0.3, 1.4);
    H.mottle(c, R, r, 22, ['70,80,150', '30,30,80', '90,70,140'], 0.1, 0.25, 0.35, 0.95);
    H.mottle(c, R, r, 40, ['200,210,235', '180,190,220'], 0.08, 0.22, 0.28, 0.95);
    H.grain(c, R, r, 1800, ['#cfd6ee', '#b8c2e2'], 0.002, 0.006, 0.95, 0.15, 0.45);
    H.soft(c, 0.38 * R, -0.28 * R, 0.24 * R, '40,40,90', 0.4); H.glint(c, R, 0.36, -0.3, 0.12, 0.05, -0.5, 0.3);
    c.save(); c.translate(0, -0.05 * R);
    H.soft(c, 0, 0, 0.22 * R, '10,10,30', 0.7); H.dot(c, 0, 0, 0.1 * R, '#1c1a30');
    for (let i = 0; i < 5; i++){ const a = i / 5 * TAU - Math.PI / 2 + (r() - 0.5) * 0.3, L = (0.13 + r() * 0.04) * R; c.save(); c.rotate(a);
      c.fillStyle = '#3a3452'; c.beginPath(); c.moveTo(-0.045 * R, 0); c.quadraticCurveTo(L * 0.4, -0.05 * R, L, (r() - 0.5) * 0.02 * R); c.quadraticCurveTo(L * 0.4, 0.05 * R, -0.045 * R, 0); c.fill();
      c.strokeStyle = 'rgba(170,160,200,.5)'; c.lineWidth = 0.008 * R; c.beginPath(); c.moveTo(0.03 * R, -0.015 * R); c.lineTo(L * 0.85, -0.008 * R); c.stroke(); c.restore(); }
    H.dot(c, 0, 0, 0.05 * R, '#120f20'); c.restore();
    H.glint(c, R, -0.42, -0.38, 0.22, 0.07, -0.8, 0.25); } },

{ id:'grape', name:'青提芝士', mat:'slime', wax:0.62, crack:0.9, pitch:3700, price:22, soft:5, crisp:4, tint:'#eef7d8', dough:'214,236,150', core:'water', fill:{ kind:'cheesefoam', amount:0.13 }, sheen:0.55, bump:0.06,
  desc:'阳光玫瑰那样的大青提：通透的黄绿色，隐约看得见里面的果肉纹路。一捏汁水感十足，再捏爆出一大坨咸甜的芝士奶盖。',
  inside:(x, y) => ell(x, y, 0, 0.1, 0.78, 0.9) || seg(x, y, 0, -0.74, 0.04, -1.02, 0.035),
  paint(c, R, r){ H.base(c, R, ['#eef9b0', '#c2e068', '#7fa92c'], -0.25, -0.2, 1.3);
    H.soft(c, 0.05 * R, 0.45 * R, 0.55 * R, '240,255,170', 0.45);
    c.lineCap = 'round'; for (let i = 0; i < 11; i++){ const x0 = (i / 10 - 0.5) * 1.1; c.strokeStyle = 'rgba(120,160,40,.14)'; c.lineWidth = 0.012 * R; c.beginPath(); c.moveTo(x0 * 0.2 * R, -0.7 * R); c.quadraticCurveTo(x0 * 1.05 * R, 0.1 * R, x0 * 0.35 * R, 0.92 * R); c.stroke(); }
    H.mottle(c, R, r, 14, ['220,240,140', '140,180,60'], 0.1, 0.25, 0.25, 0.85);
    H.grain(c, R, r, 120, ['#f4ffd0'], 0.003, 0.006, 0.8, 0.3, 0.6);
    H.mottle(c, R, r, 10, ['235,240,225'], 0.1, 0.2, 0.15, 0.85);
    H.soft(c, 0, -0.74 * R, 0.1 * R, '90,110,30', 0.5); H.el(c, R, 0, -0.77, 0.075, 0.04, '#6a7a2a');
    c.strokeStyle = '#6e6a2e'; c.lineWidth = 0.05 * R; c.beginPath(); c.moveTo(0, -0.77 * R); c.lineTo(0.03 * R, -1.0 * R); c.stroke();
    c.strokeStyle = 'rgba(200,210,150,.4)'; c.lineWidth = 0.012 * R; c.beginPath(); c.moveTo(-0.01 * R, -0.79 * R); c.lineTo(0.015 * R, -0.98 * R); c.stroke();
    H.glint(c, R, -0.3, -0.25, 0.22, 0.09, -1.1, 0.75); H.glint(c, R, -0.34, -0.3, 0.07, 0.03, -1.1, 0.9); H.sparkle(c, 0.28 * R, -0.35 * R, 0.02 * R, 0.5); } },

{ id:'tomato', name:'番茄炒蛋', mat:'slime', wax:0.68, crack:0.95, pitch:3300, price:22, soft:5, crisp:4, tint:'#ffe2da', dough:'236,64,44', core:'water', fill:{ kind:'egg', amount:0.14 }, sheen:0.6, bump:0.08,
  desc:'红得发亮的大番茄，顶上几片细长的绿萼。捏开是红红的果肉，再一使劲——爆出来的居然是一大坨嫩黄的炒蛋，番茄炒蛋本蛋。',
  hmap:(x, y) => 1 - 0.18 * Math.exp(-(x * x + (y + 0.02) ** 2) / 0.03),
  inside:(x, y) => { const dx = x, dy = y - 0.04, a = Math.atan2(dy, dx); return Math.hypot(dx / 0.95, dy / 0.86) < 1 + 0.035 * Math.cos(5 * a + 0.4); },
  paint(c, R, r){ H.base(c, R, ['#ff6a4a', '#e2281c', '#8a0c08'], -0.3, -0.3, 1.35);
    c.lineCap = 'round'; for (let i = 0; i < 5; i++){ const a = i / 5 * TAU + 0.4; c.strokeStyle = 'rgba(140,10,10,.14)'; c.lineWidth = 0.05 * R; c.beginPath(); c.moveTo(Math.cos(a) * 0.12 * R, Math.sin(a) * 0.12 * R); c.quadraticCurveTo(Math.cos(a + 0.2) * 0.5 * R, Math.sin(a + 0.2) * 0.5 * R, Math.cos(a + 0.1) * 0.9 * R, Math.sin(a + 0.1) * 0.85 * R); c.stroke(); }
    H.mottle(c, R, r, 16, ['255,110,70', '170,20,10', '255,150,60'], 0.08, 0.22, 0.3, 0.9);
    H.soft(c, 0, 0, 0.3 * R, '255,170,60', 0.18);
    for (let i = 0; i < 6; i++){ const a = i / 6 * TAU + r() * 0.4, L = (0.26 + r() * 0.1) * R, bend = (r() - 0.5) * 0.6; c.save(); c.rotate(a);
      c.fillStyle = 'rgba(70,10,6,.35)'; c.beginPath(); c.moveTo(0, 0.02 * R); c.quadraticCurveTo(L * 0.5, 0.06 * R, L * 1.02, (bend * 0.1 + 0.02) * R); c.quadraticCurveTo(L * 0.5, 0, 0, 0.02 * R); c.fill();
      const g = c.createLinearGradient(0, 0, L, 0); g.addColorStop(0, '#2a5418'); g.addColorStop(0.6, '#3f7a24'); g.addColorStop(1, '#7a9a44'); c.fillStyle = g;
      c.beginPath(); c.moveTo(0, -0.03 * R); c.quadraticCurveTo(L * 0.45, -0.045 * R, L, bend * 0.1 * R); c.quadraticCurveTo(L * 0.45, 0.04 * R, 0, 0.03 * R); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(190,220,150,.3)'; c.lineWidth = 0.005 * R; c.beginPath(); c.moveTo(0.02 * R, 0); c.lineTo(L * 0.8, bend * 0.08 * R); c.stroke(); c.restore(); }
    H.dot(c, 0, 0, 0.07 * R, '#3a6420'); H.dot(c, -0.015 * R, -0.015 * R, 0.035 * R, '#6a9a3c');
    H.glint(c, R, -0.42, -0.38, 0.26, 0.1, -0.75, 0.8); H.glint(c, R, -0.46, -0.42, 0.08, 0.03, -0.75, 0.95); H.glint(c, R, 0.5, 0.3, 0.12, 0.03, 0.9, 0.4); } },

{ id:'eggette', name:'港式鸡蛋仔', mat:'crust', wax:0.82, crack:0.9, pitch:3000, price:22, soft:4, crisp:5, tint:'#fff0c8', dough:'255,236,176', core:'cloud', fill:{ kind:'choco', amount:0.12 }, sheen:0.35, bump:0.1,
  desc:'街边现烤的港式鸡蛋仔：一颗颗圆泡连成一片，外脆里松。一个泡一个泡地戳，“咔、咔、咔”连着响，捏到中间爆出热乎乎的巧克力酱。',
  hmap:(x, y) => { let m = 0; for (const [bx, by] of EGGB){ const d = (x - bx) ** 2 + (y - by) ** 2; if (d < 0.04) m = Math.max(m, Math.sqrt(1 - d / 0.04)); } return 0.45 + 0.55 * m; },
  inside:(x, y) => EGGB.some(([bx, by]) => (x - bx) ** 2 + (y - by) ** 2 < 0.04),
  paint(c, R, r){ H.base(c, R, ['#f7c766', '#d9952e', '#9a5a14'], -0.3, -0.3, 1.5);
    H.mottle(c, R, r, 20, ['170,100,30', '240,190,90'], 0.06, 0.16, 0.3, 1);
    for (const [bx, by] of EGGB) H.soft(c, (bx + 0.02) * R, (by + 0.03) * R, 0.23 * R, '110,60,10', 0.3);
    for (const [bx, by] of EGGB){ const x = bx * R, y = by * R, rr = 0.19 * R;
      const g = c.createRadialGradient(x - rr * 0.35, y - rr * 0.4, rr * 0.05, x, y, rr); g.addColorStop(0, '#ffe7a8'); g.addColorStop(0.55, '#f0b450'); g.addColorStop(1, '#c47a22');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, rr * 0.94, 0, TAU); c.fill();
      H.soft(c, x + rr * (r() - 0.5) * 0.7, y + rr * (r() - 0.5) * 0.7, rr * 0.55, '160,90,20', 0.28);
      H.glint(c, R, bx - 0.07, by - 0.08, 0.06, 0.025, -0.7, 0.45); }
    H.grain(c, R, r, 500, ['#8a4a10', '#fff0c0'], 0.002, 0.006, 1, 0.1, 0.35); } },

{ id:'madeleine', name:'抹茶流心玛德琳', mat:'crust', wax:0.75, crack:1.0, pitch:3100, price:22, soft:4, crisp:4, tint:'#fff0d2', dough:'255,228,156', core:'cream', fill:{ kind:'matcha', amount:0.12 }, sheen:0.35, bump:0.35,
  desc:'贝壳形的玛德琳，边上烤得焦褐，背面一道道贝壳纹。一捏酥皮簌簌往下掉，再捏爆出绿油油的抹茶流心。',
  inside:(x, y) => { const a = Math.atan2(0.86 - y, x), k = 1 + 0.028 * Math.cos(a * 18); return MADE(x / k, 0.86 - (0.86 - y) / k); },
  paint(c, R, r){ H.base(c, R, ['#f8d488', '#e0a246', '#9c5a18'], -0.1, -0.2, 1.3);
    H.soft(c, 0, -0.1 * R, 0.6 * R, '255,226,150', 0.35);
    const pts = outline(MADE, 0, 0.02, 90); c.save(); shapePath(c, R, pts, 0, 0.02); c.lineWidth = 0.22 * R; c.strokeStyle = 'rgba(130,64,14,.4)'; c.filter = `blur(${(0.05 * R).toFixed(1)}px)`; c.stroke(); c.restore();
    for (let i = 0; i < 15; i++){ const t = i / 14 * 2 - 1, ex = t * 0.68, ey = -0.62 - 0.22 * (1 - t * t);
      H.emboss(c, R, () => { c.beginPath(); c.moveTo(t * 0.06 * R, 0.78 * R); c.quadraticCurveTo(ex * 0.75 * R, 0.1 * R, ex * R, ey * R); }, 0.03, 'rgba(120,60,10,.45)', 'rgba(255,236,180,.5)'); }
    H.mottle(c, R, r, 16, ['200,120,40', '255,220,150'], 0.06, 0.18, 0.25, 0.9);
    H.grain(c, R, r, 400, ['#fff2c8', '#a86420'], 0.002, 0.005, 0.95, 0.2, 0.5);
    H.glint(c, R, -0.3, -0.35, 0.25, 0.08, -0.6, 0.25); } },

{ id:'pear', name:'冰糖雪梨', mat:'slime', wax:0.66, crack:0.95, pitch:3500, price:22, soft:5, crisp:4, tint:'#fff6da', dough:'255,251,236', core:'water', fill:{ kind:'osmanthus', amount:0.12 }, sheen:0.45, bump:0.15,
  desc:'冬天炖冰糖雪梨的那种大雪梨：淡黄的果皮上撒满小褐点。“咔嚓”裂开是雪白多汁的果肉，再捏淌出金黄的桂花冰糖浆。',
  inside:(x, y) => circ(x, y, 0, 0.22, 0.76) || circ(x, y, 0, -0.32, 0.5) || seg(x, y, 0.02, -0.78, 0.1, -1.04, 0.035),
  paint(c, R, r){ H.base(c, R, ['#fdf6cc', '#ead98c', '#b99c46'], -0.3, -0.2, 1.4);
    H.mottle(c, R, r, 18, ['250,240,190', '200,180,90', '214,206,120'], 0.1, 0.25, 0.3, 0.95);
    H.soft(c, 0.02 * R, -0.75 * R, 0.25 * R, '150,110,50', 0.45);
    for (let i = 0; i < 520; i++){ const x = (r() * 2 - 1) * 0.85, y = -0.85 + r() * 1.85, s = (0.004 + r() * 0.009) * R; c.globalAlpha = 0.35 + r() * 0.45; H.dot(c, x * R, y * R, s, r() < 0.7 ? '#9a7038' : '#7a5428'); H.dot(c, x * R - s * 0.3, y * R - s * 0.3, s * 0.4, 'rgba(255,240,200,.8)'); }
    c.globalAlpha = 1;
    c.strokeStyle = '#6a4a26'; c.lineWidth = 0.045 * R; c.lineCap = 'round'; c.beginPath(); c.moveTo(0.02 * R, -0.78 * R); c.quadraticCurveTo(0.04 * R, -0.92 * R, 0.1 * R, -1.04 * R); c.stroke();
    H.dot(c, 0.1 * R, -1.04 * R, 0.025 * R, '#4a3218');
    H.glint(c, R, -0.32, 0.05, 0.22, 0.1, -1.0, 0.55); H.glint(c, R, -0.18, -0.4, 0.08, 0.04, -1, 0.5); } },

{ id:'redvelvet', name:'红丝绒爆浆球', mat:'frost', wax:0.6, crack:0.8, pitch:3400, price:22, soft:5, crisp:4, tint:'#ffe0e0', dough:'176,34,44', core:'cloud', fill:{ kind:'cream', amount:0.14 }, sheen:0.1, bump:0.6,
  desc:'圣诞季的红丝绒蛋糕球，外面滚满一层红丝绒蛋糕屑。一捏酥酥地塌下去、蛋糕屑簌簌往下掉，再捏爆出一大坨雪白的奶油奶酪。',
  inside:(x, y) => circ(x, y, 0, 0.04, 0.88),
  paint(c, R, r){ H.base(c, R, ['#c8303c', '#96121e', '#4e040c'], -0.3, -0.3, 1.4);
    for (let i = 0; i < 900; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.97, x = Math.cos(a) * q * R, y = (0.04 + Math.sin(a) * q) * R, s = (0.012 + r() * 0.03) * R;
      c.fillStyle = 'rgba(40,0,6,.25)'; c.beginPath(); c.arc(x + s * 0.25, y + s * 0.3, s * 0.9, 0, TAU); c.fill();
      const k = r(); c.fillStyle = k < 0.3 ? '#b81e2c' : k < 0.6 ? '#a0141f' : k < 0.85 ? '#cf3a44' : '#e0525a';
      c.beginPath(); for (let j = 0; j < 6; j++){ const b = j / 6 * TAU, qq = s * (0.6 + r() * 0.5); j ? c.lineTo(x + Math.cos(b) * qq, y + Math.sin(b) * qq) : c.moveTo(x + Math.cos(b) * qq, y + Math.sin(b) * qq); } c.closePath(); c.fill(); }
    H.soft(c, 0.4 * R, 0.5 * R, 0.6 * R, '30,0,6', 0.35);
    H.soft(c, -0.35 * R, -0.35 * R, 0.4 * R, '255,140,140', 0.15);
    H.grain(c, R, r, 300, ['#fff2f0'], 0.002, 0.005, 0.9, 0.2, 0.5); } },

{ id:'yogurtcube', name:'冻干酸奶块', mat:'cloud', wax:0.42, crack:0.75, pitch:4000, price:20, soft:5, crisp:5, tint:'#fff0f2', dough:'255,248,248', core:'cloud', fill:{ kind:'jam', amount:0.12 }, sheen:0.15, bump:0.45,
  desc:'最近很火的冻干酸奶块：轻飘飘一块，白里透粉，嵌着一粒粒冻干草莓。一捏就“酥”地塌下去、碎成奶粉似的渣，再捏爆出一大坨草莓酱。',
  inside:(x, y) => rrect(x, y, -0.84, -0.8, 0.84, 0.86, 0.24),
  paint(c, R, r){ H.base(c, R, ['#ffffff', '#fbf1f1', '#e8d6d8'], -0.3, -0.35, 1.5);
    c.lineCap = 'round'; for (let i = 0; i < 7; i++){ const y0 = (-0.7 + i * 0.24 + (r() - 0.5) * 0.08) * R; c.strokeStyle = `rgba(250,170,190,${0.25 + r() * 0.2})`; c.lineWidth = (0.04 + r() * 0.05) * R; c.beginPath(); c.moveTo(-0.9 * R, y0);
      for (let k = 1; k <= 6; k++) c.quadraticCurveTo((-0.9 + (k - 0.5) * 0.3) * R, y0 + (r() - 0.5) * 0.18 * R, (-0.9 + k * 0.3) * R, y0 + (r() - 0.5) * 0.06 * R); c.stroke(); }
    H.mottle(c, R, r, 26, ['255,255,255', '250,220,228'], 0.08, 0.2, 0.45, 0.95);
    H.grain(c, R, r, 2200, ['#e0c8cc', '#f4e6e8', '#ffffff'], 0.002, 0.007, 0.95, 0.2, 0.6);
    for (let i = 0; i < 16; i++){ const x = (r() * 1.5 - 0.75) * R, y = (r() * 1.5 - 0.72) * R, s = (0.05 + r() * 0.06) * R; c.save(); c.translate(x, y); c.rotate(r() * TAU);
      c.fillStyle = 'rgba(120,40,50,.25)'; c.beginPath(); c.ellipse(s * 0.15, s * 0.2, s * 1.05, s * 0.8, 0, 0, TAU); c.fill();
      c.fillStyle = '#d8344e'; c.beginPath(); for (let j = 0; j < 7; j++){ const b = j / 7 * TAU, qq = s * (0.7 + r() * 0.45); j ? c.lineTo(Math.cos(b) * qq, Math.sin(b) * qq * 0.8) : c.moveTo(Math.cos(b) * qq, Math.sin(b) * qq * 0.8); } c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,200,210,.85)'; c.beginPath(); c.ellipse(0, 0, s * 0.4, s * 0.28, 0.3, 0, TAU); c.fill();
      for (let k = 0; k < 3; k++) H.dot(c, (r() - 0.5) * s, (r() - 0.5) * s * 0.6, s * 0.06, '#f2d070'); c.restore(); }
    H.glint(c, R, -0.4, -0.45, 0.3, 0.12, -0.6, 0.2); } },

{ id:'foam', name:'花泥方块', idea:1, mat:'dough', mt:{ peel:0.75, drop:0.8 }, wax:0.5, crack:0.5, pitch:2100, price:18, soft:5, crisp:5, tint:'#e2f4dc', dough:'58,150,66', core:'cloud', mix:[{ kind:'perlite', label:'花泥渣', cols:['80,170,84', '56,140,62', '120,196,110'] }], sheen:0.1, bump:0.5,
  desc:'花店插花用的绿色花泥：干燥、蓬松、一身小孔。手指戳下去“噗”地陷进去，按哪儿留哪儿；表层一碰就碎成一捧绿色细沙，沙沙响个不停。',
  inside:(x, y) => rrect(x, y, -0.95, -0.66, 0.95, 0.74, 0.14),
  paint(c, R, r){ H.base(c, R, ['#78d86c', '#44b04a', '#26843a'], -0.3, -0.3, 1.6);
    H.mottle(c, R, r, 30, ['90,200,90', '40,130,50', '110,210,100'], 0.06, 0.2, 0.3, 1.05);
    H.grain(c, R, r, 5000, ['#1e6a2a', '#2c7c34', '#9ae08e'], 0.002, 0.008, 1.05, 0.25, 0.75);
    c.lineCap = 'round'; for (let i = 0; i < 9; i++){ const y = (-0.6 + r() * 1.3) * R; c.strokeStyle = r() < 0.5 ? 'rgba(20,90,30,.16)' : 'rgba(180,240,170,.14)'; c.lineWidth = (0.006 + r() * 0.01) * R; c.beginPath(); c.moveTo(-1 * R, y); c.lineTo(1 * R, y + (r() - 0.5) * 0.06 * R); c.stroke(); }
    H.soft(c, 0.5 * R, 0.6 * R, 0.6 * R, '20,80,30', 0.2); } },

{ id:'watermelon', name:'冰镇西瓜角', mat:'slime', wax:0.66, crack:0.95, pitch:3300, price:20, soft:5, crisp:4, tint:'#ffe2e2', dough:'250,92,96', core:'water', fill:{ kind:'yogurt', amount:0.12 }, sheen:0.36, bump:0.4,
  desc:'切成三角的一块冰镇西瓜：深绿的瓜皮、一圈白白的瓤、沙沙的红瓤上散着黑籽。按下去“咔”地裂开，再捏，雪白的酸奶涌出来。',
  inside:(x, y) => { const dy = y + 0.86, q = Math.hypot(x, dy), a = Math.atan2(x, dy); return q < 1.64 && Math.abs(a) < 0.56; },
  paint(c, R, r){ const AY = -0.86, RR = 1.64, g = c.createRadialGradient(0, AY * R, 0, 0, AY * R, RR * R);
    [[0, '#ff7470'], [0.45, '#f23a4a'], [0.8, '#f04456'], [0.87, '#ff8a86'], [0.905, '#ffd4c0'], [0.925, '#f2f4d6'], [0.945, '#c4dc96'], [0.958, '#5e9a3a'], [0.975, '#2a5e1e'], [1, '#173c12']].forEach(([t, col]) => g.addColorStop(t, col));
    c.fillStyle = g; c.fillRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R);
    // 瓜皮上几道深浅的绿纹（顺着弧）
    c.lineCap = 'round'; for (let i = 0; i < 10; i++){ const q = (0.962 + r() * 0.034) * RR, a0 = (r() - 0.5) * 0.9, a1 = a0 + 0.1 + r() * 0.3; c.strokeStyle = r() < 0.5 ? 'rgba(10,40,8,.35)' : 'rgba(150,200,110,.25)'; c.lineWidth = (0.006 + r() * 0.01) * R;
      c.beginPath(); c.arc(0, AY * R, q * R, Math.PI / 2 - a1, Math.PI / 2 - a0); c.stroke(); }
    c.save(); c.beginPath(); c.arc(0, AY * R, 0.87 * RR * R, 0, TAU); c.clip();
    // 沙瓤：一粒粒亮晶晶的果肉颗粒，深浅不一；从尖往外几道淡淡的纤维
    H.mottle(c, R, r, 24, ['255,120,120', '210,20,44', '255,90,100'], 0.06, 0.16, 0.3, 1.0);
    H.grain(c, R, r, 1600, ['#ff9c9c', '#ffc4bc', '#d4102c', '#ff6070'], 0.003, 0.009, 1.0, 0.15, 0.45);
    for (let i = 0; i < 40; i++){ const a = (r() - 0.5) * 1.0, q0 = 0.1 + r() * 0.3, q1 = q0 + 0.3 + r() * 0.6; c.strokeStyle = `rgba(255,190,190,${0.04 + r() * 0.06})`; c.lineWidth = (0.006 + r() * 0.01) * R;
      c.beginPath(); c.moveTo(Math.sin(a) * q0 * R, (AY + Math.cos(a) * q0) * R); c.lineTo(Math.sin(a) * q1 * R, (AY + Math.cos(a) * q1) * R); c.stroke(); }
    // 黑籽：一圈排开、尖头朝瓜心，陷在小坑里，亮亮的；夹几颗没长成的白籽
    const pts = []; for (let t = 0; t < 400 && pts.length < 17; t++){ const q = (0.42 + r() * 0.3) * RR, a = (r() * 2 - 1) * 0.44, x = Math.sin(a) * q, y = AY + Math.cos(a) * q; if (pts.some(([px, py]) => (px - x) ** 2 + (py - y) ** 2 < 0.016)) continue; pts.push([x, y]); }
    pts.forEach(([x, y], k) => { const s = 0.04 + r() * 0.012, white = k % 6 === 5; c.save(); c.translate(x * R, y * R); c.rotate(Math.atan2(-x, -(AY - y)) + (r() - 0.5) * 0.4);
      const drop = (k2) => { c.beginPath(); c.moveTo(0, -s * k2 * R); c.bezierCurveTo(s * 0.72 * k2 * R, -s * 0.3 * k2 * R, s * 0.6 * k2 * R, s * k2 * R, 0, s * k2 * R); c.bezierCurveTo(-s * 0.6 * k2 * R, s * k2 * R, -s * 0.72 * k2 * R, -s * 0.3 * k2 * R, 0, -s * k2 * R); c.closePath(); };
      c.fillStyle = 'rgba(120,0,20,.4)'; c.save(); c.translate(0.006 * R, 0.01 * R); drop(1.25); c.fill(); c.restore();
      if (white){ c.fillStyle = 'rgba(250,236,214,.85)'; c.scale(0.7, 0.7); drop(1); c.fill(); }
      else { const sg = c.createLinearGradient(0, -s * R, 0, s * R); sg.addColorStop(0, '#3a2418'); sg.addColorStop(1, '#100806'); c.fillStyle = sg; drop(1); c.fill();
        c.strokeStyle = 'rgba(120,80,60,.6)'; c.lineWidth = 0.004 * R; drop(0.92); c.stroke(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-s * 0.2 * R, -s * 0.15 * R, s * 0.14 * R, s * 0.3 * R, 0.2, 0, TAU); c.fill(); }
      c.restore(); });
    c.restore();
    for (let i = 0; i < 7; i++) H.sparkle(c, (r() - 0.5) * 1.2 * R, (r() - 0.6) * 1.1 * R, (0.012 + r() * 0.018) * R, 0.7); H.glint(c, R, -0.2, -0.2, 0.24, 0.08, -0.4, 0.35); } },

{ id:'pitaya', name:'红心火龙果', mat:'slime', wax:0.64, crack:1.0, pitch:3200, price:22, soft:5, crisp:4, tint:'#ffe0f0', dough:'196,24,104', core:'water', fill:{ kind:'mango', amount:0.13 }, sheen:0.34, bump:0.4,
  desc:'对半切开的红心火龙果：一圈玫红的皮，紫红的果肉里密密麻麻全是小黑籽。按下去软软地裂开，最后爆出一大坨金黄的芒果泥。',
  inside:(x, y) => ell(x, y, 0, 0.02, 0.9, 0.84),
  paint(c, R, r){ c.fillStyle = '#d42a76'; c.fillRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R); c.save(); c.translate(0, 0.02 * R); c.scale(1, 0.84 / 0.9);
    const g = c.createRadialGradient(-0.05 * R, -0.05 * R, 0, 0, 0, 0.9 * R); [[0, '#b0125a'], [0.55, '#a00c50'], [0.84, '#bc1462'], [0.885, '#e44a8a'], [0.91, '#f27aa8'], [0.95, '#e0307c'], [1, '#b81e62']].forEach(([t, col]) => g.addColorStop(t, col));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.9 * R, 0, TAU); c.fill();
    c.save(); c.beginPath(); c.arc(0, 0, 0.84 * R, 0, TAU); c.clip();
    H.mottle(c, R, r, 22, ['200,30,110', '120,0,60', '230,80,150'], 0.08, 0.2, 0.25, 0.85);
    c.lineCap = 'round'; for (let i = 0; i < 90; i++){ const a = r() * TAU, q0 = 0.05 + r() * 0.3, q1 = q0 + 0.2 + r() * 0.4, b = a + (r() - 0.5) * 0.2; c.strokeStyle = `rgba(255,140,200,${0.04 + r() * 0.07})`; c.lineWidth = (0.006 + r() * 0.01) * R;
      c.beginPath(); c.moveTo(Math.cos(a) * q0 * R, Math.sin(a) * q0 * R); c.lineTo(Math.cos(b) * q1 * R, Math.sin(b) * q1 * R); c.stroke(); }
    // 籽：密密的小黑籽，每颗外面一圈半透明的胶
    const pts = []; for (let t = 0; t < 6000 && pts.length < 520; t++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.8, x = Math.cos(a) * q, y = Math.sin(a) * q; if (pts.some(([px, py]) => (px - x) ** 2 + (py - y) ** 2 < 0.0011)) continue; pts.push([x, y]); }
    for (const [x, y] of pts){ const s = 0.007 + r() * 0.005; c.fillStyle = 'rgba(255,160,210,.16)'; c.beginPath(); c.arc(x * R, y * R, s * 2.1 * R, 0, TAU); c.fill();
      c.fillStyle = r() < 0.85 ? '#140a0c' : '#3a1a20'; c.beginPath(); c.ellipse(x * R, y * R, s * 1.25 * R, s * R, r() * TAU, 0, TAU); c.fill();
      if (r() < 0.5){ c.fillStyle = 'rgba(255,255,255,.45)'; c.beginPath(); c.arc((x - s * 0.4) * R, (y - s * 0.4) * R, s * 0.35 * R, 0, TAU); c.fill(); } }
    c.restore(); c.restore();
    for (let i = 0; i < 6; i++) H.sparkle(c, (r() - 0.5) * 1.1 * R, (r() - 0.5) * 1.0 * R, (0.012 + r() * 0.018) * R, 0.65); H.glint(c, R, -0.3, -0.34, 0.26, 0.1, -0.6, 0.35); } },

{ id:'lemon', name:'爆汁黄柠檬', mat:'slime', wax:0.7, crack:0.9, pitch:3600, price:20, soft:4, crisp:5, tint:'#fff8c8', dough:'250,236,150', core:'water', fill:{ kind:'berry', amount:0.12 }, sheen:0.42, bump:0.55,
  desc:'整颗黄柠檬：两头尖尖的，皮上一个个细小的油胞凹坑，亮亮的。按下去“咔”地裂开，再捏，深紫的蓝莓酱爆出来。',
  inside:(x, y) => { const ca = Math.cos(-0.35), sa = Math.sin(-0.35), u = x * ca + y * sa, v = -x * sa + y * ca, au = Math.abs(u); if (au >= 0.98) return false;
    return Math.abs(v - 0.02 * u) < Math.max(0.64 * Math.sqrt(Math.max(0, 1 - (u / 0.84) ** 2)), 0.17 * Math.max(0, 1 - ((au - 0.66) / 0.32) ** 2)); },
  paint(c, R, r){ c.save(); c.rotate(-0.35); const g = c.createRadialGradient(-0.25 * R, -0.3 * R, 0.05 * R, 0, 0, 1.0 * R); g.addColorStop(0, '#fff6a0'); g.addColorStop(0.4, '#fbe02a'); g.addColorStop(0.75, '#ecc410'); g.addColorStop(1, '#b88a06');
    c.fillStyle = g; c.fillRect(-1.6 * R, -1.6 * R, 3.2 * R, 3.2 * R);
    for (const s of [-1, 1]) H.soft(c, s * 0.9 * R, 0, 0.26 * R, '160,160,30', 0.45);
    H.mottle(c, R, r, 16, ['255,240,120', '220,170,0'], 0.08, 0.2, 0.22, 0.9);
    // 油胞：密密的小凹坑（上沿暗、下沿亮）
    for (let i = 0; i < 1500; i++){ const x = (r() * 2 - 1) * 0.98, y = (r() * 2 - 1) * 0.66, s = (0.006 + r() * 0.008) * R; c.fillStyle = 'rgba(150,110,0,.22)'; c.beginPath(); c.arc(x * R, y * R - s * 0.3, s, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,210,.22)'; c.beginPath(); c.arc(x * R, y * R + s * 0.45, s * 0.75, 0, TAU); c.fill(); }
    // 尖头一点干褐的小凸起；另一头是果蒂留下的小疤
    H.soft(c, 0.95 * R, 0.02 * R, 0.05 * R, '120,90,20', 0.7); H.dot(c, 0.96 * R, 0.02 * R, 0.018 * R, '#8a7020');
    H.soft(c, -0.95 * R, -0.02 * R, 0.07 * R, '100,110,30', 0.6); for (let i = 0; i < 5; i++){ const a = i / 5 * TAU; H.dot(c, (-0.95 + Math.cos(a) * 0.02) * R, (-0.02 + Math.sin(a) * 0.02) * R, 0.01 * R, '#6a6a1a'); } H.dot(c, -0.95 * R, -0.02 * R, 0.012 * R, '#4a3a10');
    c.restore(); H.glint(c, R, -0.28, -0.3, 0.3, 0.1, -0.7, 0.55); for (let i = 0; i < 4; i++) H.sparkle(c, (r() - 0.55) * 0.9 * R, (r() - 0.6) * 0.7 * R, (0.01 + r() * 0.015) * R, 0.5); } },

{ id:'qingtuan', name:'流心青团', mat:'mochi', wax:0.38, crack:0.85, pitch:2800, price:20, soft:5, crisp:3, tint:'#e8f2d8', dough:'104,138,58', core:'mochi', fill:{ kind:'yolk', amount:0.12 }, sheen:0.22, bump:0.3,
  desc:'清明那口艾草青团：墨绿的糯米皮油润润的，能看到一丝丝艾草纤维。软糯到能拉丝，捏破了流出金黄的咸蛋黄流心。',
  inside:blobIn(0, 0.03, 0.86, 0.03, 1.3),
  paint(c, R, r){ H.base(c, R, ['#86a854', '#5a8030', '#34521c'], -0.28, -0.34, 1.5);
    H.mottle(c, R, r, 26, ['70,100,36', '120,150,70', '40,70,24'], 0.08, 0.22, 0.3, 0.95);
    c.lineCap = 'round'; for (let i = 0; i < 320; i++){ const x = (r() * 2 - 1) * 0.9 * R, y = (r() * 2 - 1) * 0.9 * R, l = (0.015 + r() * 0.05) * R, a = r() * TAU, b = (r() - 0.5) * 0.02 * R;
      c.strokeStyle = r() < 0.7 ? `rgba(24,44,12,${0.18 + r() * 0.25})` : `rgba(170,200,120,${0.1 + r() * 0.15})`; c.lineWidth = (0.0025 + r() * 0.004) * R;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + b, y + Math.sin(a) * l * 0.5 - b, x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    H.grain(c, R, r, 400, ['#2e4a1a', '#a8c47a'], 0.002, 0.005, 0.95, 0.15, 0.4);
    H.soft(c, 0, 0.6 * R, 0.5 * R, '20,36,10', 0.3); H.glint(c, R, -0.3, -0.36, 0.34, 0.14, -0.6, 0.28); H.glint(c, R, -0.36, -0.4, 0.12, 0.04, -0.6, 0.35); } },

{ id:'xuemei', name:'芒果雪媚娘', mat:'mochi', wax:0.3, crack:0.8, pitch:2700, price:22, soft:5, crisp:3, tint:'#fffaf2', dough:'255,252,246', core:'mochi', fill:{ kind:'mango', amount:0.13 }, sheen:0.08, bump:0.18,
  desc:'薄薄一层雪白的糯米皮，扑着手粉，隐约透出里面的芒果丁。皮软得一戳一个坑，捏破了金黄的芒果泥一下涌出来。',
  inside:(x, y) => Math.abs(x / 0.88) ** 2.3 + Math.abs((y - 0.03) / 0.84) ** 2.3 < 1,
  paint(c, R, r){ H.base(c, R, ['#ffffff', '#f6f2ec', '#ddd4ca'], -0.25, -0.3, 1.45);
    c.save(); c.filter = `blur(${(0.07 * R).toFixed(1)}px)`; for (let i = 0; i < 7; i++){ const x = (r() - 0.5) * 0.7, y = (r() - 0.45) * 0.6, s = 0.09 + r() * 0.07; c.fillStyle = `rgba(255,${(206 + r() * 20) | 0},${(70 + r() * 40) | 0},${0.1 + r() * 0.08})`;
      c.save(); c.translate(x * R, y * R); c.rotate(r()); c.fillRect(-s * R, -s * R, 2 * s * R, 2 * s * R); c.restore(); } c.restore();
    H.soft(c, 0, 0.05 * R, 0.6 * R, '255,255,255', 0.35);
    c.save(); c.filter = `blur(${(0.01 * R).toFixed(1)}px)`; c.lineCap = 'round'; for (let i = 0; i < 16; i++){ const a = i / 16 * TAU + r() * 0.2, q0 = 0.62 + r() * 0.1; c.strokeStyle = 'rgba(170,150,130,.18)'; c.lineWidth = (0.012 + r() * 0.012) * R;
      c.beginPath(); c.moveTo(Math.cos(a) * q0 * R, Math.sin(a) * q0 * R); c.lineTo(Math.cos(a) * 0.92 * R, Math.sin(a) * 0.92 * R); c.stroke(); } c.restore();
    H.mottle(c, R, r, 14, ['255,255,255'], 0.1, 0.25, 0.4, 0.8); H.grain(c, R, r, 900, ['#ffffff', '#f6f3ee', '#ebe5dd'], 0.002, 0.006, 1.0, 0.25, 0.7); H.glint(c, R, -0.3, -0.34, 0.3, 0.12, -0.6, 0.25); } },

{ id:'sausage', name:'芝士爆浆烤肠', mat:'crust', wax:0.72, crack:1.0, pitch:2900, price:18, soft:4, crisp:5, tint:'#ffe6dc', dough:'236,160,138', core:'clay', fill:{ kind:'cheese', amount:0.12 }, sheen:0.4, bump:0.45,
  desc:'夜市铁板上滋滋冒油的烤肠：表皮烤得红亮、一道道花刀翻开，签子还插着。“咔”地咬开脆皮，金黄的芝士一下爆出来。',
  inside:(x, y) => { const dx = x + 0.06, dy = y - 0.04, ca = Math.cos(-0.5), sa = Math.sin(-0.5), u = dx * ca + dy * sa, v = -dx * sa + dy * ca;
    return Math.hypot(Math.max(0, Math.abs(u) - 0.72), v) < 0.31 || (u > 0.7 && u < 1.22 && Math.abs(v) < 0.05); },
  paint(c, R, r){ c.save(); c.translate(-0.06 * R, 0.04 * R); c.rotate(-0.5);
    const sg = c.createLinearGradient(0, -0.05 * R, 0, 0.05 * R); sg.addColorStop(0, '#ecd8ac'); sg.addColorStop(0.5, '#d4b47a'); sg.addColorStop(1, '#a8844a'); c.fillStyle = sg; c.fillRect(0.6 * R, -0.06 * R, 0.7 * R, 0.12 * R);
    c.strokeStyle = 'rgba(120,90,40,.3)'; c.lineWidth = 0.003 * R; for (let i = 0; i < 4; i++){ const v = (r() - 0.5) * 0.07 * R; c.beginPath(); c.moveTo(0.9 * R, v); c.lineTo(1.25 * R, v + (r() - 0.5) * 0.01 * R); c.stroke(); }
    c.save(); c.beginPath(); c.roundRect(-1.03 * R, -0.31 * R, 2.06 * R, 0.62 * R, 0.31 * R); c.clip();
    const g = c.createLinearGradient(0, -0.31 * R, 0, 0.31 * R); [[0, '#7a2414'], [0.18, '#cc5c38'], [0.35, '#de7848'], [0.6, '#b4422a'], [0.88, '#782214'], [1, '#4a1208']].forEach(([t, col]) => g.addColorStop(t, col));
    c.fillStyle = g; c.fillRect(-1.1 * R, -0.35 * R, 2.2 * R, 0.7 * R);
    H.mottle(c, R, r, 18, ['200,80,40', '120,30,14', '230,120,70'], 0.05, 0.12, 0.3, 0.9);
    for (const s of [-1, 1]) H.soft(c, s * 0.98 * R, 0, 0.3 * R, '60,14,6', 0.5);
    c.save(); c.filter = `blur(${(0.012 * R).toFixed(1)}px)`; for (let i = 0; i < 5; i++){ const u = -0.78 + i * 0.36 + (r() - 0.5) * 0.06; c.fillStyle = 'rgba(50,12,4,.42)';
      c.beginPath(); c.moveTo((u - 0.03) * R, -0.35 * R); c.lineTo((u + 0.04) * R, -0.35 * R); c.lineTo((u + 0.12) * R, 0.35 * R); c.lineTo((u + 0.05) * R, 0.35 * R); c.closePath(); c.fill(); } c.restore();
    // 花刀：一道道斜切口翻开，露出粉红的肉
    for (let i = 0; i < 7; i++){ const u = -0.66 + i * 0.22, w = 0.045 + r() * 0.015; c.save(); c.translate(u * R, -0.02 * R); c.rotate(0.35);
      c.fillStyle = 'rgba(40,8,2,.5)'; c.beginPath(); c.ellipse(0.008 * R, 0.01 * R, w * 1.3 * R, 0.24 * R, 0, 0, TAU); c.fill();
      const mg = c.createLinearGradient(-w * R, 0, w * R, 0); mg.addColorStop(0, '#c06650'); mg.addColorStop(0.5, '#f2b2a0'); mg.addColorStop(1, '#d47e6c'); c.fillStyle = mg; c.beginPath(); c.ellipse(0, 0, w * R, 0.21 * R, 0, 0, TAU); c.fill();
      for (let k = 0; k < 6; k++) H.dot(c, (r() - 0.5) * w * R, (r() - 0.5) * 0.3 * R, 0.006 * R, 'rgba(255,230,220,.6)');
      c.strokeStyle = 'rgba(255,200,170,.5)'; c.lineWidth = 0.006 * R; c.beginPath(); c.ellipse(0, 0, w * R, 0.21 * R, 0, Math.PI * 0.9, Math.PI * 1.5); c.stroke(); c.restore(); }
    c.restore();
    H.glint(c, R, -0.15, -0.17, 0.7, 0.045, 0, 0.5); for (let i = 0; i < 8; i++) H.sparkle(c, (r() - 0.5) * 1.6 * R, (-0.2 + r() * 0.12) * R, (0.008 + r() * 0.012) * R, 0.7);
    c.restore(); } },

{ id:'eggtart', name:'葡式蛋挞', mat:'crust', mt:{ peel:0.9, drop:0.7 }, wax:0.8, crack:0.8, pitch:3400, price:22, soft:4, crisp:5, tint:'#fff0cc', dough:'255,222,128', core:'cream', fill:{ kind:'choco', amount:0.11 }, sheen:0.3, bump:0.45,
  desc:'刚出炉的葡式蛋挞：一圈层层起酥的金黄挞皮，中间嫩黄的蛋奶上烤出一块块焦斑。一按酥皮“咔咔”碎掉，最后挤出浓浓的巧克力酱。',
  inside:(x, y) => { const q = Math.hypot(x, y - 0.02), a = Math.atan2(y - 0.02, x); return q < 0.88 * (1 + 0.025 * Math.cos(a * 18)); },
  paint(c, R, r){ c.save(); c.translate(0, 0.02 * R);
    const g = c.createRadialGradient(0, 0, 0.6 * R, 0, 0, 0.92 * R); [[0, '#8a4a12'], [0.12, '#d8962e'], [0.5, '#eab04a'], [0.8, '#c87a24'], [1, '#8a4a14']].forEach(([t, col]) => g.addColorStop(t, col));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.95 * R, 0, TAU); c.fill();
    const ring = (q, amp, ph) => { c.beginPath(); for (let j = 0; j <= 144; j++){ const a = j / 144 * TAU, qq = q * (1 + amp * Math.cos(a * 18) + 0.004 * Math.sin(a * 7 + ph)); j ? c.lineTo(Math.cos(a) * qq * R, Math.sin(a) * qq * R) : c.moveTo(Math.cos(a) * qq * R, Math.sin(a) * qq * R); } };
    for (let i = 0; i < 26; i++){ const q = 0.67 + i * 0.0095 + (r() - 0.5) * 0.004; c.strokeStyle = i % 2 ? `rgba(255,226,150,${0.25 + r() * 0.25})` : `rgba(120,60,10,${0.2 + r() * 0.2})`; c.lineWidth = (0.003 + r() * 0.004) * R; ring(q, 0.025 * (q - 0.66) / 0.24, r() * TAU); c.stroke(); }
    for (let i = 0; i < 18; i++){ const a = i / 18 * TAU, lit = Math.cos(a + 2.2); H.soft(c, Math.cos(a) * 0.84 * R, Math.sin(a) * 0.84 * R, 0.1 * R, lit > 0 ? '255,230,160' : '90,40,6', 0.2 * Math.abs(lit)); }
    H.grain(c, R, r, 260, ['#fff0c0', '#8a4a10'], 0.002, 0.006, 0.95, 0.2, 0.5);
    // 蛋奶：嫩黄、中间鼓，上面一块块烤焦的“豹纹”
    const cg = c.createRadialGradient(-0.12 * R, -0.12 * R, 0, 0, 0, 0.68 * R); cg.addColorStop(0, '#ffe88a'); cg.addColorStop(0.6, '#ffd458'); cg.addColorStop(0.92, '#f0b438'); cg.addColorStop(1, '#a8661c');
    c.fillStyle = cg; ring(0.66, 0.006, 1); c.closePath(); c.fill(); c.save(); ring(0.66, 0.006, 1); c.closePath(); c.clip();
    const blob = (x, y, s, col) => { c.fillStyle = col; const k = 9, pp = []; for (let i = 0; i < k; i++){ const a = i / k * TAU, q = s * (0.55 + r() * 0.75) * R; pp.push([x * R + Math.cos(a) * q, y * R + Math.sin(a) * q]); }
      c.beginPath(); for (let i = 0; i <= k; i++){ const [x0, y0] = pp[i % k], [x1, y1] = pp[(i + 1) % k], mx = (x0 + x1) / 2, my = (y0 + y1) / 2; i ? c.quadraticCurveTo(x0, y0, mx, my) : c.moveTo(mx, my); } c.closePath(); c.fill(); };
    c.save(); c.filter = `blur(${(0.018 * R).toFixed(1)}px)`; for (let i = 0; i < 16; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.56, x = Math.cos(a) * q, y = Math.sin(a) * q, s = 0.05 + r() * 0.1;
      blob(x, y, s * 1.4, 'rgba(190,110,30,.45)'); blob(x, y, s, 'rgba(130,60,12,.65)'); if (r() < 0.6) blob(x + (r() - 0.5) * s, y + (r() - 0.5) * s, s * 0.5, 'rgba(70,28,6,.75)'); } c.restore();
    for (let i = 0; i < 26; i++){ const a = r() * TAU, q = Math.sqrt(r()) * 0.6, s = (0.008 + r() * 0.014) * R; c.strokeStyle = 'rgba(255,240,190,.35)'; c.lineWidth = 0.004 * R; c.beginPath(); c.arc(Math.cos(a) * q * R, Math.sin(a) * q * R, s, 0, TAU); c.stroke(); }
    c.restore(); c.restore();
    H.glint(c, R, -0.22, -0.24, 0.26, 0.09, -0.6, 0.45); for (let i = 0; i < 4; i++) H.sparkle(c, (r() - 0.5) * 0.8 * R, (r() - 0.5) * 0.8 * R, (0.01 + r() * 0.014) * R, 0.55); } },

{ id:'durian', name:'金枕榴莲', mat:'crust', wax:0.9, crack:1.15, pitch:2400, price:28, soft:3, crisp:5, tint:'#f4f0d0', dough:'250,214,110', core:'paste', fill:{ kind:'durian', amount:0.13 }, sheen:0.12, bump:0.95,
  desc:'整颗金枕榴莲：黄绿的硬壳上全是一个个尖刺，顶上一截粗梗。壳最硬，“咔”一声裂开，挤出一大坨金黄绵密的榴莲肉。',
  inside:(x, y) => { const dx = x / 0.84, dy = (y - 0.08) / 0.88, q = Math.hypot(dx, dy), a = Math.atan2(dy, dx); return q < 0.98 + 0.045 * Math.abs(Math.sin(a * 11)) || seg(x, y, 0.02, -0.7, -0.08, -1.1, 0.075); },
  paint(c, R, r){ // 果梗
    c.lineCap = 'round'; c.strokeStyle = '#5a5026'; c.lineWidth = 0.15 * R; c.beginPath(); c.moveTo(0.02 * R, -0.66 * R); c.lineTo(-0.08 * R, -1.12 * R); c.stroke();
    c.strokeStyle = '#7a6e36'; c.lineWidth = 0.08 * R; c.beginPath(); c.moveTo(0, -0.7 * R); c.lineTo(-0.1 * R, -1.1 * R); c.stroke();
    c.lineWidth = 0.004 * R; for (let i = 0; i < 10; i++){ const o = (r() - 0.5) * 0.11; c.strokeStyle = r() < 0.5 ? 'rgba(40,30,10,.4)' : 'rgba(200,190,130,.3)'; c.beginPath(); c.moveTo((0.02 + o) * R, -0.7 * R); c.lineTo((-0.08 + o) * R, -1.12 * R); c.stroke(); }
    H.dot(c, -0.08 * R, -1.12 * R, 0.07 * R, '#8a7a48'); H.dot(c, -0.08 * R, -1.12 * R, 0.045 * R, '#c4b27a');
    c.save(); c.beginPath(); c.ellipse(0, 0.08 * R, 0.9 * R, 0.95 * R, 0, 0, TAU); c.clip(); H.base(c, R, ['#b0ac56', '#848438', '#4a4e1e'], -0.25, -0.3, 1.5);
    H.mottle(c, R, r, 20, ['150,140,60', '90,100,40', '170,150,80'], 0.08, 0.2, 0.3, 0.9);
    // 刺：错开的网格上一个个小金字塔，朝左上的面亮、朝右下的面暗，刺尖发褐
    const sp = 0.15, pts = []; for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++){ const x = (i + (j & 1 ? 0.5 : 0)) * sp + (r() - 0.5) * 0.03, y = 0.08 + j * sp * 0.87 + (r() - 0.5) * 0.03; if ((x / 0.84) ** 2 + ((y - 0.08) / 0.88) ** 2 > 1.04) continue; pts.push([x, y]); }
    pts.sort((a, b) => a[1] - b[1]);
    for (const [x, y] of pts){ const s = sp * (0.56 + r() * 0.1), n = 5 + ((r() * 2) | 0), ph = r() * TAU, tx = x + x * 0.07, ty = y + (y - 0.08) * 0.07, vs = [], sh = 0.7 + 0.3 * (1 - Math.hypot(x / 0.84, (y - 0.08) / 0.88));
      for (let k = 0; k < n; k++){ const a = ph + k / n * TAU, q = s * (0.85 + r() * 0.3); vs.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); }
      c.fillStyle = 'rgba(30,32,8,.4)'; c.beginPath(); vs.forEach(([px, py], k) => k ? c.lineTo(px * R + 0.01 * R, py * R + 0.012 * R) : c.moveTo(px * R + 0.01 * R, py * R + 0.012 * R)); c.closePath(); c.fill();
      for (let k = 0; k < n; k++){ const [ax, ay] = vs[k], [bx, by] = vs[(k + 1) % n], mx = (ax + bx) / 2 - tx, my = (ay + by) / 2 - ty, ml = Math.hypot(mx, my) || 1, lit = -(mx / ml * 0.6 + my / ml * 0.8), v = (0.7 + 0.32 * lit) * sh;
        c.fillStyle = `rgb(${Math.round(176 * v)},${Math.round(166 * v)},${Math.round(76 * v)})`; c.beginPath(); c.moveTo(tx * R, ty * R); c.lineTo(ax * R, ay * R); c.lineTo(bx * R, by * R); c.closePath(); c.fill(); }
      H.dot(c, tx * R, ty * R, 0.013 * R, '#6a5422'); H.dot(c, (tx - 0.004) * R, (ty - 0.005) * R, 0.005 * R, 'rgba(255,240,190,.55)'); }
    H.soft(c, 0.3 * R, 0.6 * R, 0.6 * R, '20,20,4', 0.35); c.restore(); H.glint(c, R, -0.3, -0.3, 0.3, 0.12, -0.7, 0.18); } },

{ id:'mangosteen', name:'山竹', mat:'crust', wax:0.78, crack:1.05, pitch:2800, price:24, soft:4, crisp:4, tint:'#f2e4f0', dough:'252,250,244', core:'cream', fill:{ kind:'mangosteen', amount:0.12 }, sheen:0.3, bump:0.3,
  desc:'深紫发亮的山竹，顶上一圈厚厚的绿萼片。紫壳“咔”地掰开，露出雪白的果肉，再捏，白白的果肉汁涌出来。',
  inside:(x, y) => Math.hypot(x / 0.9, (y - 0.03) / 0.86) < 1,
  paint(c, R, r){ H.base(c, R, ['#8a3456', '#561234', '#2a0618'], -0.3, -0.35, 1.45);
    H.mottle(c, R, r, 22, ['110,30,60', '60,10,30', '120,60,60'], 0.08, 0.22, 0.3, 0.9);
    for (let i = 0; i < 22; i++){ const x = (r() - 0.5) * 1.6, y = (r() - 0.5) * 1.6; if (x * x + y * y > 0.62 || x * x + y * y < 0.12) continue; H.soft(c, x * R, y * R, (0.012 + r() * 0.025) * R, '210,170,60', 0.6); }
    H.grain(c, R, r, 300, ['#c08090', '#2a0614'], 0.002, 0.005, 0.95, 0.15, 0.45);
    c.save(); c.filter = `blur(${(0.03 * R).toFixed(1)}px)`; c.fillStyle = 'rgba(20,0,8,.55)'; c.beginPath(); c.arc(0.03 * R, 0.05 * R, 0.38 * R, 0, TAU); c.fill(); c.restore();
    for (let i = 0; i < 4; i++){ const a = i * Math.PI / 2 + 0.3 + (r() - 0.5) * 0.12, L = 0.36 + r() * 0.04, Wd = 0.17 + r() * 0.03; c.save(); c.rotate(a);
      const pet = () => { c.beginPath(); c.moveTo(0, -0.05 * R); c.bezierCurveTo(0.12 * R, -Wd * 1.25 * R, L * 1.02 * R, -Wd * 0.9 * R, L * R, 0); c.bezierCurveTo(L * 1.02 * R, Wd * 0.9 * R, 0.12 * R, Wd * 1.25 * R, 0, 0.05 * R); c.closePath(); };
      c.save(); c.translate(0.02 * R, 0.03 * R); c.fillStyle = 'rgba(20,0,8,.45)'; pet(); c.fill(); c.restore();
      const lit = Math.cos(a + 2.2), g = c.createLinearGradient(0, -Wd * R, 0, Wd * R); g.addColorStop(0, lit > 0 ? '#8a9650' : '#4a5426'); g.addColorStop(0.5, '#647032'); g.addColorStop(1, lit > 0 ? '#4e5828' : '#38401c');
      c.fillStyle = g; pet(); c.fill(); c.save(); pet(); c.clip(); const eg = c.createRadialGradient(0, 0, L * 0.45 * R, 0, 0, L * 1.05 * R); eg.addColorStop(0, 'rgba(90,40,50,0)'); eg.addColorStop(1, 'rgba(90,40,50,.75)'); c.fillStyle = eg; c.fillRect(-0.1 * R, -0.4 * R, 0.6 * R, 0.8 * R);
      c.translate(0.18 * R, 0); H.mottle(c, R, r, 8, ['130,140,70', '60,40,30', '90,100,40'], 0.03, 0.08, 0.35, 0.18); c.restore();
      c.strokeStyle = 'rgba(200,210,150,.3)'; c.lineWidth = 0.006 * R; c.beginPath(); c.moveTo(0.06 * R, -Wd * 0.55 * R); c.quadraticCurveTo(L * 0.6 * R, -Wd * 0.75 * R, L * 0.92 * R, -0.03 * R); c.stroke();
      c.strokeStyle = 'rgba(20,10,8,.45)'; c.lineWidth = 0.007 * R; pet(); c.stroke(); c.restore(); }
    H.dot(c, 0.015 * R, 0.02 * R, 0.085 * R, 'rgba(20,10,4,.55)'); H.dot(c, 0, 0, 0.07 * R, '#3e4a1e'); H.dot(c, -0.005 * R, -0.005 * R, 0.05 * R, '#5e6a30'); H.dot(c, -0.018 * R, -0.02 * R, 0.018 * R, 'rgba(200,220,150,.45)');
    H.glint(c, R, -0.5, -0.36, 0.2, 0.08, -0.8, 0.45); H.glint(c, R, 0.46, 0.5, 0.14, 0.04, -0.8, 0.18); } },

{ id:'cherry', name:'车厘子', mat:'slime', wax:0.72, crack:0.85, pitch:3700, price:22, soft:4, crisp:5, tint:'#ffe0e6', dough:'150,16,40', core:'water', fill:{ kind:'custard', amount:0.12 }, sheen:0.5, bump:0.2,
  desc:'深红到发黑的大车厘子，亮得能照出人影，顶上一根细长的果梗。“咔”一声裂开是暗红的果肉，最后爆出黄澄澄的卡仕达。',
  inside:(x, y) => { const dx = x, dy = y - 0.1, q = Math.hypot(dx / 0.88, dy / 0.82), a = Math.atan2(dy, dx); return q < 1 - 0.1 * Math.exp(-((a + Math.PI / 2) ** 2) / 0.06) || seg(x, y, 0.02, -0.6, 0.3, -1.12, 0.045); },
  paint(c, R, r){ H.base(c, R, ['#c41c3c', '#6e0618', '#2a0008'], -0.3, -0.3, 1.4);
    H.soft(c, 0.35 * R, 0.5 * R, 0.5 * R, '30,0,8', 0.5);
    H.mottle(c, R, r, 18, ['140,6,32', '60,0,14', '180,30,50'], 0.08, 0.2, 0.3, 0.85);
    c.lineCap = 'round';
    H.grain(c, R, r, 120, ['#ff9aaa'], 0.002, 0.004, 0.8, 0.2, 0.45);
    H.soft(c, 0.02 * R, -0.6 * R, 0.16 * R, '40,0,10', 0.6);
    const sg = c.createLinearGradient(0.02 * R, -0.6 * R, 0.3 * R, -1.12 * R); sg.addColorStop(0, '#5a6a28'); sg.addColorStop(0.7, '#7a8a3a'); sg.addColorStop(1, '#6a4a24');
    c.strokeStyle = 'rgba(40,20,10,.35)'; c.lineWidth = 0.07 * R; c.beginPath(); c.moveTo(0.03 * R, -0.58 * R); c.quadraticCurveTo(0.15 * R, -0.86 * R, 0.31 * R, -1.1 * R); c.stroke();
    c.strokeStyle = sg; c.lineWidth = 0.055 * R; c.beginPath(); c.moveTo(0.02 * R, -0.6 * R); c.quadraticCurveTo(0.14 * R, -0.87 * R, 0.3 * R, -1.12 * R); c.stroke();
    c.strokeStyle = 'rgba(200,215,150,.35)'; c.lineWidth = 0.014 * R; c.beginPath(); c.moveTo(0.01 * R, -0.66 * R); c.quadraticCurveTo(0.125 * R, -0.885 * R, 0.285 * R, -1.105 * R); c.stroke();
    H.dot(c, 0.3 * R, -1.12 * R, 0.032 * R, '#4a3018');
    H.glint(c, R, -0.32, -0.16, 0.26, 0.12, -0.9, 0.75); H.glint(c, R, -0.36, -0.2, 0.08, 0.04, -0.9, 0.9); H.sparkle(c, 0.25 * R, -0.3 * R, 0.02 * R, 0.6);
    c.save(); c.globalAlpha = 0.25; c.strokeStyle = '#ff8aa0'; c.lineWidth = 0.03 * R; c.beginPath(); c.ellipse(0, 0.1 * R, 0.78 * R, 0.72 * R, 0, 0.1, 1.4); c.stroke(); c.restore(); } },

{ id:'lychee', name:'剥壳荔枝', mat:'crust', mt:{ peel:0.95, drop:0.6 }, wax:0.9, crack:0.8, pitch:3300, price:22, soft:4, crisp:5, tint:'#ffe4e6', dough:'250,248,240', core:'water', fill:{ kind:'rose', amount:0.12 }, sheen:0.2, bump:0.7,
  desc:'红红的荔枝壳上全是小鳞片，一按“咔”地裂开，顺着裂口一剥，露出白嫩透亮的果肉；再捏，玫红的玫瑰酱一下涌出来。',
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

{ id:'noodle', name:'火鸡面溏心蛋', mat:'mochi', wax:0.72, crack:1.0, pitch:2900, price:26, soft:5, crisp:4, tint:'#ffe0d0', dough:'255,226,196', core:'mochi', fill:{ kind:'yolk', amount:0.12 }, sheen:0.34, bump:0.6,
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

{ id:'corn', name:'可剥甜玉米', mat:'dough', mt:{ peel:0.95, drop:0.7 }, wax:0.86, crack:0.6, pitch:3500, price:22, soft:4, crisp:5, tint:'#fff3c8', dough:'255,244,206', core:'clay', sheen:0.24, bump:0.55,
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

{ id:'orange', name:'爆浆酸奶橙', mat:'slime', wax:0.68, crack:0.9, pitch:3400, price:22, soft:5, crisp:4, tint:'#ffeccc', dough:'255,176,64', core:'water', fill:{ kind:'yogurt', amount:0.13 }, sheen:0.42, bump:0.45,
  desc:'一刀切开的半个橙子：一瓣瓣亮晶晶的果肉、一圈白白的瓤、外面是橙皮。按下去果肉一块块裂开，再捏，雪白的酸奶“滋”地爆出来。',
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

{ id:'avocado', name:'牛油果', mat:'cloud', wax:0.55, crack:1.0, pitch:3000, price:22, soft:5, crisp:4, tint:'#eef3d6', dough:'214,224,130', core:'cream', fill:{ kind:'yolk', amount:0.12 }, sheen:0.24, bump:0.35,
  desc:'对半切开的牛油果：深绿的皮一圈，果肉从翠绿过渡到奶黄，中间卧着一颗亮亮的果核。捏下去丝滑细腻，最后爆出一摊金黄的溏心蛋黄。',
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

{ id:'potato', name:'新疆小土豆', mat:'dough', wax:0.8, crack:1.15, pitch:2500, price:18, soft:4, crisp:5, tint:'#f6ead2', dough:'255,234,168', core:'clay', fill:{ kind:'pepper', amount:0.11 }, sheen:0.1, bump:0.6,
  desc:'刚从地里刨出来的黄心小土豆：皮上一个个小芽眼、沾着点土。按下去“咔”地塌一块，里面是绵绵的黄心，最后淌出一摊浓浓的黑椒汁。',
  inside:blobIn(0, 0.03, 0.82, 0.07, 2.4, 1.16, 0.84),
  paint(c, R, r){ H.base(c, R, ['#e8cc96', '#d2ac70', '#a8804a']);
    H.mottle(c, R, r, 26, ['170,128,74', '238,214,168', '150,110,60'], 0.06, 0.22, 0.3, 0.95);
    H.grain(c, R, r, 260, ['#8a6438', '#a07a48', '#6e4e2a'], 0.003, 0.007, 1.0, 0.2, 0.55);
    for (let i = 0; i < 7; i++){ const a = r() * TAU, q = 0.2 + r() * 0.5, x = Math.cos(a) * q * 1.1, y = Math.sin(a) * q * 0.75;
      H.soft(c, x * R, y * R, 0.06 * R, '110,74,36', 0.55); c.strokeStyle = 'rgba(90,56,24,.7)'; c.lineWidth = 0.01 * R; c.beginPath(); c.arc(x * R, y * R, 0.025 * R, a + 0.5, a + 2.6); c.stroke();
      c.strokeStyle = 'rgba(250,232,196,.6)'; c.lineWidth = 0.007 * R; c.beginPath(); c.arc(x * R, y * R, 0.035 * R, a + 3.3, a + 5.4); c.stroke(); }
    c.strokeStyle = 'rgba(120,84,44,.25)'; c.lineWidth = 0.004 * R; for (let i = 0; i < 14; i++){ const x = (r() - 0.5) * 1.4, y = (r() - 0.5) * 1; c.beginPath(); c.moveTo(x * R, y * R); c.lineTo((x + (r() - 0.5) * 0.14) * R, (y + (r() - 0.5) * 0.06) * R); c.stroke(); }
    H.mottle(c, R, r, 10, ['120,90,50'], 0.05, 0.14, 0.25, 0.9); } },

{ id:'cheese', name:'拉丝芝士块', mat:'mochi', wax:0.6, crack:1.0, pitch:2900, price:22, soft:5, crisp:4, tint:'#fff3c2', dough:'255,222,110', core:'mochi', fill:{ kind:'ketchup', amount:0.12 }, sheen:0.22, bump:0.4,
  desc:'一角奶酪，上面一个个大小不一的气孔。壳碎开以后能扯出长长的芝士丝，捏到最后涌出一大摊红亮的番茄酱。',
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

{ id:'kiwi', name:'猕猴桃切片', mat:'slime', wax:0.62, crack:0.95, pitch:3500, price:20, soft:5, crisp:4, tint:'#eef6d6', dough:'186,220,90', core:'water', sheen:0.42, bump:0.35,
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

{ id:'quail', name:'鹌鹑蛋', mat:'crust', wax:0.96, crack:0.55, pitch:4600, price:18, soft:3, crisp:5, tint:'#f4eee2', dough:'252,250,244', core:'cream', sheen:0.18, bump:0.3,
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

{ id:'strawberry', name:'大草莓', mat:'slime', wax:0.7, crack:0.9, pitch:3400, price:22, soft:5, crisp:4, tint:'#ffe1e4', dough:'246,150,160', core:'water', fill:{ kind:'cream', amount:0.12 }, sheen:0.4, bump:0.55,
  desc:'红透了的大草莓：一粒粒小籽陷在果皮里，顶上一圈绿叶。壳一捏就碎，露出粉白的果肉，再捏爆出一大坨雪白的奶油。',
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

{ id:'mango', name:'爆浆芒果', mat:'slime', wax:0.64, crack:1.0, pitch:3100, price:22, soft:5, crisp:4, tint:'#fff0c8', dough:'255,196,64', core:'water', fill:{ kind:'blackrice', amount:0.13 }, sheen:0.3, bump:0.3,
  desc:'熟透了的大芒果：从青黄过渡到橙红，皮上一层细细的小点。一按就软软地塌下去，最后爆出一大坨深紫的紫米露。',
  inside:(x, y) => { const ca = Math.cos(-0.4), sa = Math.sin(-0.4), u = x * ca + y * sa, v = -x * sa + y * ca - 0.12 * (u * u - 0.3), k = 1 + 0.12 * u; return (u / 0.98) ** 2 + (v / (0.64 * k)) ** 2 < 1; },
  paint(c, R, r){ c.save(); c.rotate(-0.4); const g = c.createLinearGradient(-1 * R, -0.4 * R, 1 * R, 0.4 * R); g.addColorStop(0, '#b6c23a'); g.addColorStop(0.3, '#f6c42a'); g.addColorStop(0.7, '#ffa424'); g.addColorStop(1, '#ff7a30');
    c.fillStyle = g; c.fillRect(-1.6 * R, -1.6 * R, 3.2 * R, 3.2 * R); H.soft(c, 0.45 * R, -0.25 * R, 0.6 * R, '255,90,50', 0.45); H.soft(c, -0.85 * R, 0, 0.4 * R, '140,170,40', 0.5);
    H.mottle(c, R, r, 14, ['255,214,90', '240,140,30'], 0.1, 0.24, 0.25, 0.9); H.grain(c, R, r, 260, ['#fff2c0', '#c08030'], 0.002, 0.005, 1.0, 0.2, 0.55);
    H.soft(c, -0.97 * R, -0.05 * R, 0.06 * R, '70,50,20', 0.7); H.el(c, R, -0.99, -0.05, 0.03, 0.03, '#5a4020'); c.restore(); H.glint(c, R, -0.25, -0.3, 0.3, 0.1, -0.5, 0.4); } },

{ id:'persimmon', name:'柿柿如意', mat:'slime', wax:0.6, crack:1.0, pitch:3000, price:22, soft:5, crisp:4, tint:'#ffe6cc', dough:'255,168,60', core:'paste', fill:{ kind:'cream', amount:0.13 }, sheen:0.36, bump:0.25,
  desc:'圆鼓鼓的橙红柿子，顶上四片萼叶，图个“事事如意”。软糯流心一按就陷下去，捏破了涌出一大坨雪白的奶酪奶油。',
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

{ id:'xlb', name:'流汤小笼包', mat:'mochi', wax:0.42, crack:0.85, pitch:3100, price:24, soft:5, crisp:3, tint:'#f8f2e8', dough:'255,248,236', core:'mochi', fill:{ kind:'soup', amount:0.13 }, sheen:0.3, bump:0.35,
  desc:'薄皮透着汤的小笼包，顶上十八道褶。皮软软黏黏的能扯出丝，咬口处一破，橙黄的蟹黄汤“哗”地流一桌。',
  inside:(x, y) => Math.hypot(x, y - 0.04) < 0.9 + 0.014 * Math.sin(18 * Math.atan2(y - 0.04, x)),
  paint(c, R, r){ H.base(c, R, ['#fffbf4', '#f6ecdc', '#e2d0b4'], -0.2, -0.3, 1.4); H.soft(c, 0.1 * R, 0.42 * R, 0.5 * R, '236,196,130', 0.3); H.soft(c, -0.3 * R, 0.3 * R, 0.25 * R, '230,190,120', 0.18);
    c.save(); c.filter = `blur(${(0.006 * R).toFixed(1)}px)`; c.lineCap = 'round'; const n = 18, cy = -0.02;
    for (let i = 0; i < n; i++){ const a0 = i / n * TAU; const path = (o) => { c.beginPath(); for (let k = 0; k <= 24; k++){ const t = k / 24, q = 0.1 + 0.62 * (1 - t), a = a0 + 0.55 * t * t + o; const x = Math.cos(a) * q, y = cy + Math.sin(a) * q * 0.96; k ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R); } };
      c.strokeStyle = 'rgba(160,126,90,.28)'; c.lineWidth = 0.03 * R; path(0.04); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.02 * R; path(0); c.stroke(); } c.restore();
    H.soft(c, 0, cy * R, 0.16 * R, '200,170,130', 0.35); c.fillStyle = '#fbf4e8'; c.beginPath(); for (let k = 0; k <= 20; k++){ const a = k / 20 * TAU, q = (0.06 + 0.015 * Math.sin(a * 5)) * R; k ? c.lineTo(Math.cos(a) * q, cy * R + Math.sin(a) * q) : c.moveTo(Math.cos(a) * q, cy * R + Math.sin(a) * q); } c.closePath(); c.fill();
    H.dot(c, -0.012 * R, (cy - 0.015) * R, 0.02 * R, 'rgba(255,255,255,.8)'); H.grain(c, R, r, 120, ['rgba(255,255,255,.8)', 'rgba(220,200,170,.6)'], 0.002, 0.005, 0.9, 0.2, 0.5); } },

{ id:'catpaw', name:'猫猫肉垫', mat:'cloud', wax:0.36, crack:0.9, pitch:3800, price:26, soft:5, crisp:3, tint:'#fff0f2', dough:'255,236,240', core:'cloud', sheen:0.16, bump:0.25, lock:{ friends:3, coins:360, ads:4 },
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

{ id:'brulee', name:'焦糖布蕾', mat:'frost', glassy:1, wax:0.98, crack:0.9, pitch:4300, price:24, soft:4, crisp:5, tint:'#fbe7c4', dough:'255,230,160', core:'cream', fill:{ kind:'jam', amount:0.12 }, sheen:0.55, bump:0.1,
  desc:'喷枪烧过的一层焦糖玻璃，“叮”一声裂开像敲碎冰面；底下是嫩嫩的卡仕达，捏到最后涌出红亮的草莓酱。',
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

{ id:'candyapple', name:'圣诞苹果糖', mat:'frost', glassy:1, wax:0.94, crack:0.85, pitch:4400, price:24, soft:4, crisp:5, tint:'#ffe0e0', dough:'255,244,214', core:'cream', fill:{ kind:'custard', amount:0.1 }, sheen:0.6, bump:0.08,
  desc:'整颗苹果裹一层红亮的硬糖，像玻璃一样反光；一捏“咔啦”碎成糖片，露出奶白的果肉，再捏挤出黄澄澄的卡仕达。',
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

{ id:'lavarock', name:'熔岩火山石', idea:1, mat:'crust', wax:1, crack:1.1, pitch:1500, price:28, soft:4, crisp:5, tint:'#f1e2da', dough:'62,54,52', core:'malt', fill:{ kind:'magma', amount:0.12 }, sheen:0.05, bump:1,
  desc:'黑乎乎、满是气孔的火山石，缝里透着橙红的光；一捏裂开，里面是黑灰的石芯，最后爆出一滩滚烫的橙红岩浆。',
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
{ id:'daifuku', name:'草莓大福', mat:'mochi', wax:0.3, crack:0.85, pitch:2600, price:20, soft:5, crisp:3, tint:'#fff0f3', dough:'255,250,250', fill:{ kind:'jam' }, sheen:0.08, bump:0.2,
  desc:'雪白的糯米皮扑着一层薄粉，隐约透出里面那颗红草莓；糯米皮最软最黏，拖一下能拉出丝，多捏几下红红的草莓酱会“噗”地爆出来。',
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
{ id:'peach', name:'水蜜桃流心', mat:'slime', wax:0.6, crack:0.9, pitch:3600, price:22, soft:5, crisp:4, tint:'#ffe3dc', dough:'255,226,206', fill:{ kind:'berry' }, sheen:0.08, bump:0.22,
  desc:'熟透的水蜜桃：奶黄底上晕开一大片桃红，表面一层细细的绒毛，中间一道浅浅的缝。里面是能拉丝的软芯，再捏会爆出深紫的蓝莓酱。',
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

{ id:'puff', name:'爆浆泡芙', mat:'crust', wax:0.7, crack:1.05, pitch:2900, price:24, soft:4, crisp:5, tint:'#fff1d6', dough:'255,246,226', fill:{ kind:'matcha' },
  desc:'金黄的脆皮泡芙，皮上一块块酥粒；捏扁了，翠绿的抹茶流心从裂口一涌而出。',
  inside:(x, y) => circ(x, y, 0, 0.05, 0.78) || circ(x, y, -0.46, -0.28, 0.42) || circ(x, y, 0.46, -0.28, 0.42) || circ(x, y, -0.5, 0.36, 0.4) || circ(x, y, 0.5, 0.38, 0.4) || circ(x, y, 0, -0.58, 0.38) || circ(x, y, 0, 0.66, 0.34),
  paint(c, R, r){ H.base(c, R, ['#ffdb8e','#eaa94c','#c47a26']);
    for (let i = 0; i < 110; i++){ const x = (r() * 2.2 - 1.1) * R, y = (r() * 2.2 - 1.1) * R, n = 6, rr = (0.07 + r() * 0.06) * R; c.beginPath();
      for (let k = 0; k < n; k++){ const a = k / n * TAU + r() * 0.5, q = rr * (0.7 + r() * 0.4); k ? c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) : c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      c.closePath(); c.fillStyle = `rgba(255,${222 + (r() * 20) | 0},150,.5)`; c.fill(); c.strokeStyle = 'rgba(150,80,20,.3)'; c.lineWidth = 0.012 * R; c.stroke(); }
    H.speck(c, R, r, 260, ['rgba(255,255,255,.85)'], 0.004, 0.011, 1.0); H.eyes(c, R, 0.06, 0.24, 0.06); H.mouth(c, R, 0.17, 0.09, '#6a3a14'); H.cheeks(c, R, 0.16, 0.42, '255,110,90', 0.45); } },

{ id:'macaron', name:'草莓马卡龙', mat:'frost', wax:0.6, crack:0.8, pitch:4400, price:24, soft:4, crisp:5, tint:'#ffe6ee', dough:'255,236,240', core:'cream', fill:{ kind:'choco' },
  desc:'粉色糖壳一捏沙沙碎，裙边一圈小褶；里面夹着黑巧克力酱，挤着挤着就爆出来。',
  inside:(x, y) => Math.hypot(x, y - 0.02) < 0.9 + 0.025 * Math.sin(48 * Math.atan2(y - 0.02, x)),
  paint(c, R, r){ H.base(c, R, ['#ffe0ea','#ffbcd1','#f59ab8']);
    for (let i = 0; i < 140; i++){ const a = r() * TAU, q = (0.82 + r() * 0.12) * R; H.dot(c, Math.cos(a) * q, 0.02 * R + Math.sin(a) * q, (0.02 + r() * 0.025) * R, r() > 0.5 ? '#ffd2e0' : '#ea8fae'); }
    H.soft(c, -0.25 * R, -0.3 * R, 0.5 * R, '255,240,245', 0.55); H.eyes(c, R, 0.05, 0.26, 0.06); H.mouth(c, R, 0.17, 0.09); H.cheeks(c, R, 0.17, 0.44, '255,90,130', 0.5); } },

{ id:'donut', name:'草莓甜甜圈', mat:'dough', wax:0.55, crack:1, pitch:3000, price:22, soft:4, crisp:4, tint:'#ffe8ee', dough:'255,244,226', core:'cloud', fill:{ kind:'custard' }, sheen:0.3,
  desc:'炸得金黄的甜甜圈，侧面一圈浅浅的白线；淋着粉色草莓糖霜、撒着冻干草莓碎和白巧克力丝。围着圈捏，黄澄澄的卡仕达会从裂口爆出来。',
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

{ id:'mantou', name:'芋泥小馒头', mat:'cloud', wax:0.4, crack:0.85, pitch:3700, price:22, soft:5, crisp:4, tint:'#fff3d8', dough:'255,250,238', fill:{ kind:'taro' },
  desc:'炸得金黄的小馒头，里面是蓬松的云朵泥；一挤，淡紫色的芋泥顺着裂口涌出来。',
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
{ id:'pearlshell', name:'人鱼珍珠贝', mat:'dough', wax:0.5, crack:0.95, pitch:3600, price:26, soft:4, crisp:4, tint:'#eef0ff', dough:'255,246,250', core:'cream', mix:['pearl', { kind:'glitter', n:900 }], lock:{ friends:1, coins:200, ads:2 },
  desc:'隐藏款。镭射色的扇贝壳，奶油泥芯里藏着一颗颗珍珠；壳裂开再捏，珍珠“啵”地挤出来，在桌上一戳“叮嗒”滚开。',
  inside:(x, y) => { const dy = 0.72 - y, a = Math.atan2(x, dy), q = Math.hypot(x, dy); return (dy > 0 && Math.abs(a) < 1.15 && q < 1.2 + 0.05 * Math.cos(a * 18)) || rrect(x, y, -0.36, 0.48, 0.36, 0.86, 0.1); },
  paint(c, R, r){ const g = c.createLinearGradient(-R, -R, R, R); g.addColorStop(0, '#ffd6ec'); g.addColorStop(0.35, '#e6d9ff'); g.addColorStop(0.65, '#cdf3ff'); g.addColorStop(1, '#d8ffe9'); c.fillStyle = g; c.fillRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R);
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.035 * R; c.lineCap = 'round'; for (let i = -4; i <= 4; i++){ const a = i * 0.26; c.beginPath(); c.moveTo(0, 0.7 * R); c.lineTo(Math.sin(a) * 1.15 * R, (0.72 - Math.cos(a) * 1.15) * R); c.stroke(); }
    H.soft(c, -0.3 * R, -0.3 * R, 0.6 * R, '255,255,255', 0.5); H.pearl(c, 0, 0.62 * R, 0.13 * R, '255,250,246');
    H.eyes(c, R, -0.05, 0.28, 0.06); H.mouth(c, R, 0.08, 0.08); H.cheeks(c, R, 0.08, 0.46, '255,130,180', 0.5); } },

// 邀好友解锁的“裂变款”（vir:1）：好友真的点开来捏才算数；也能用捏币直接买。签到第 7 天的礼物不送它们
{ id:'rainbowcloud', name:'彩虹云朵糖', vir:1, mat:'cloud', wax:0.34, crack:0.9, pitch:3900, price:24, soft:5, crisp:3, tint:'#f5f1fb', dough:'250,246,255', core:'cloud', fill:{ kind:'marsh', amount:0.12 }, sheen:0.12, bump:0.3, lock:{ friends:2, coins:240, ads:2 },
  desc:'隐藏款。一朵软绵绵的白云，肚子上挂着一道粉彩彩虹。壳薄得像棉花糖纸，一按就陷下去，再捏会涌出一大团拉丝的棉花糖。',
  inside:(x, y) => ell(x, y, 0, 0.34, 0.98, 0.42) || circ(x, y, -0.55, 0.0, 0.38) || circ(x, y, -0.1, -0.3, 0.46) || circ(x, y, 0.36, -0.2, 0.4) || circ(x, y, 0.66, 0.1, 0.32),
  paint(c, R, r){ H.base(c, R, ['#ffffff', '#f7f4fc', '#ddd6ee'], -0.3, -0.42, 1.5);
    // 彩虹：六道粉彩弧，从云的左下弯到右下，边上软软的
    const cols = ['255,140,164', '255,200,126', '255,242,148', '148,226,178', '146,198,255', '188,158,255'];
    c.save(); c.lineCap = 'round'; cols.forEach((col, i) => { c.strokeStyle = `rgba(${col},.62)`; c.lineWidth = 0.09 * R; c.beginPath(); c.arc(0, 0.62 * R, (0.86 - i * 0.082) * R, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }); c.restore();
    // 云的蓬松：一团团白雾，加一点细绒
    H.mottle(c, R, r, 28, ['255,255,255'], 0.1, 0.26, 0.55, 0.9);
    H.grain(c, R, r, 1500, ['#ffffff', '#efe9f8', '#e4def2'], 0.003, 0.009, 0.95, 0.3, 0.8);
    H.soft(c, 0.42 * R, 0.5 * R, 0.6 * R, '150,138,190', 0.22); H.glint(c, R, -0.38, -0.4, 0.2, 0.1, -0.5, 0.75); } },

{ id:'galaxymochi', name:'银河糯米糍', vir:1, glow:'150,130,255', mat:'mochi', wax:0.34, crack:0.85, pitch:3300, price:28, soft:5, crisp:3, tint:'#e6e3f7', dough:'238,234,255', core:'mochi', fill:{ kind:'twinkle' }, sheen:0.3, bump:0.14, lock:{ friends:5, coins:420, ads:3 },
  desc:'隐藏款。深蓝紫色的糯米糍，像把一小片银河包了进去：表面撒着细碎的星光，一弯奶黄色的月亮挂在上头。关灯以后整颗泛着紫光，捏破涌出闪粉奶油。',
  inside:(x, y) => ell(x, y, 0, 0.06, 0.96, 0.9),
  paint(c, R, r){ H.base(c, R, ['#7b69de', '#46349a', '#20175a', '#120d3a'], -0.3, -0.38, 1.5);
    // 星云：粉的、青的雾一团团漂在深色里
    H.mottle(c, R, r, 20, ['255,120,196', '240,110,200'], 0.12, 0.3, 0.2, 0.85); H.mottle(c, R, r, 18, ['90,176,255', '120,200,255'], 0.1, 0.28, 0.18, 0.85);
    H.mottle(c, R, r, 12, ['20,12,70'], 0.12, 0.3, 0.3, 0.9);
    // 星星：大把细碎的白点，几颗特别亮
    H.grain(c, R, r, 1300, ['#ffffff', '#d8d2ff', '#ffe9b8'], 0.0015, 0.005, 0.92, 0.3, 0.95);
    for (let i = 0; i < 7; i++){ const a = r() * TAU, d = Math.sqrt(r()) * 0.78; H.sparkle(c, Math.cos(a) * d * R, (0.04 + Math.sin(a) * d * 0.9) * R, (0.04 + r() * 0.04) * R, 0.95); }
    // 一弯月亮：奶黄色，边上一圈淡影
    c.save(); c.translate(-0.3 * R, -0.34 * R); c.rotate(-0.5); c.fillStyle = 'rgba(20,10,70,.4)'; c.beginPath(); c.arc(0.012 * R, 0.016 * R, 0.19 * R, 0, TAU); c.fill();
    c.beginPath(); c.arc(0, 0, 0.18 * R, 0, TAU); c.clip(); c.beginPath(); c.rect(-R, -R, 2 * R, 2 * R); c.arc(0.09 * R, -0.04 * R, 0.16 * R, 0, TAU); c.clip('evenodd');
    const mg = c.createLinearGradient(-0.2 * R, -0.2 * R, 0.2 * R, 0.2 * R); mg.addColorStop(0, '#fffbe0'); mg.addColorStop(1, '#f0dc98'); c.fillStyle = mg; c.fillRect(-0.3 * R, -0.3 * R, 0.6 * R, 0.6 * R); c.restore();
    H.glint(c, R, -0.42, -0.5, 0.22, 0.1, -0.5, 0.5); } },

{ id:'koi', name:'好运锦鲤糕', vir:1, mat:'frost', wax:0.6, crack:0.8, pitch:3500, price:30, soft:5, crisp:4, tint:'#fdf0e4', dough:'255,244,226', core:'mochi', fill:{ kind:'custard', amount:0.16 }, sheen:0.55, bump:0.3, lock:{ friends:8, coins:560, ads:4 },
  desc:'隐藏款。一条从上往下看的红白锦鲤，身子微微弯着，鳞片一片叠一片，尾巴像一把展开的小扇子。壳亮亮的脆，捏开涌出金黄的流沙奶黄——据说捏过的人运气会变好。',
  inside:(x, y) => { const xb = x - 0.16 * Math.sin((y + 0.1) * 2.6);
    return ell(xb, y, 0, -0.08, 0.36, 0.6) || circ(xb, y, 0, -0.56, 0.3) || ell(xb, y, -0.17, 0.82, 0.2, 0.3) || ell(xb, y, 0.17, 0.82, 0.2, 0.3) || ell(xb, y, 0, 0.62, 0.14, 0.26)
      || ell(xb, y, -0.5, -0.3, 0.22, 0.09) || ell(xb, y, 0.5, -0.3, 0.22, 0.09) || ell(xb, y, -0.44, 0.22, 0.18, 0.08) || ell(xb, y, 0.44, 0.22, 0.18, 0.08); },
  paint(c, R, r){ const bx = y => 0.16 * Math.sin((y + 0.1) * 2.6);
    H.base(c, R, ['#fffaf2', '#fbefe0', '#e8d4bc'], -0.3, -0.4, 1.6);
    // 红斑：头顶一块、背上一大块、尾根一块，边上软软的
    const patch = (y, rx, ry, a) => { const x = bx(y); H.soft(c, x * R, y * R, Math.max(rx, ry) * 1.15 * R, '235,70,34', 0.22 * a); H.el(c, R, x, y, rx, ry, `rgba(232,64,28,${0.9 * a})`, (r() - 0.5) * 0.5); H.el(c, R, x + 0.03, y - 0.03, rx * 0.7, ry * 0.7, `rgba(250,110,52,${0.5 * a})`, 0); };
    patch(-0.58, 0.2, 0.15, 1); patch(-0.12, 0.3, 0.26, 1); patch(0.2, 0.2, 0.14, 0.9); patch(0.66, 0.13, 0.18, 0.85);
    // 几点黑斑
    for (const [y, dx] of [[-0.3, 0.1], [0.0, -0.12], [0.34, 0.06]]) H.el(c, R, bx(y) + dx, y, 0.05 + r() * 0.03, 0.035, 'rgba(36,20,20,.85)', r() * 3);
    // 鳞片：一片叠一片的小弧线
    c.lineWidth = 0.008 * R; for (let row = 0; row < 14; row++) for (let k = -5; k <= 5; k++){ const y = -0.5 + row * 0.085, x = bx(y) + k * 0.085 + (row % 2) * 0.042; if (Math.abs(k * 0.085) > 0.36) continue;
      c.strokeStyle = 'rgba(120,60,30,.22)'; c.beginPath(); c.arc(x * R, y * R, 0.045 * R, 0.2, Math.PI - 0.2); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(x * R, (y - 0.006) * R, 0.045 * R, 0.25, Math.PI - 0.25); c.stroke(); }
    // 尾巴、鱼鳍：半透明的橙白渐变，一道道细纹
    c.strokeStyle = 'rgba(232,110,70,.35)'; c.lineWidth = 0.007 * R; for (let k = -4; k <= 4; k++){ c.beginPath(); c.moveTo(bx(0.62) * R, 0.62 * R); c.lineTo((bx(1.05) + k * 0.05) * R, 1.08 * R); c.stroke(); }
    H.grain(c, R, r, 700, ['#ffe9a0', '#fff6d6'], 0.002, 0.005, 0.7, 0.2, 0.6);
    H.glint(c, R, -0.12, -0.4, 0.2, 0.08, -0.7, 0.8); H.soft(c, 0.3 * R, 0.5 * R, 0.5 * R, '120,50,20', 0.18); } },

];

// ---- 水果串：一串里每一颗都是单独的小球，各自攒劲、各自爆浆（引擎里 def.lobes）----
const lobeDome = L => (x, y) => { let m = 0; for (const [cx, cy, rr] of L){ const d = ((x - cx) ** 2 + (y - cy) ** 2) / (rr * rr); if (d < 1) m = Math.max(m, Math.sqrt(1 - d)); } return Math.max(0.06, Math.pow(m, 0.85)); };
// 画一颗球：底色渐变 + 边上压暗 + 高光；deco 画这种水果自己的纹路
const ballPaint = (c, R, L, cols, deco, rng) => { for (const [i, lb] of L.entries()){ const [x, y, rr] = lb, X = x * R, Y = y * R, q = rr * R;
    c.fillStyle = 'rgba(30,10,30,.28)'; c.beginPath(); c.arc(X + 0.025 * R, Y + 0.05 * R, q * 1.02, 0, TAU); c.fill();
    const g = c.createRadialGradient(X - q * 0.38, Y - q * 0.42, q * 0.08, X, Y, q * 1.05); cols.forEach((k, j) => g.addColorStop(j / (cols.length - 1), k)); c.fillStyle = g; c.beginPath(); c.arc(X, Y, q, 0, TAU); c.fill();
    if (deco) deco(c, R, lb, i, rng);
    c.strokeStyle = 'rgba(30,10,30,.3)'; c.lineWidth = 0.014 * R; c.beginPath(); c.arc(X, Y, q * 0.985, 0, TAU); c.stroke();
    H.soft(c, X - q * 0.32, Y - q * 0.38, q * 0.42, '255,255,255', 0.5); H.glint(c, R, x - rr * 0.36, y - rr * 0.42, rr * 0.3, rr * 0.12, -0.7, 0.9); } };
const stemPaint = (c, R, ST, col, w) => { c.lineCap = 'round'; for (const [x0, y0, x1, y1] of ST){ c.strokeStyle = 'rgba(30,20,0,.3)'; c.lineWidth = w * R + 0.01 * R; c.beginPath(); c.moveTo(x0 * R + 0.01 * R, y0 * R + 0.015 * R); c.lineTo(x1 * R + 0.01 * R, y1 * R + 0.015 * R); c.stroke();
    c.strokeStyle = col; c.lineWidth = w * R * 1.5; c.beginPath(); c.moveTo(x0 * R, y0 * R); c.lineTo(x1 * R, y1 * R); c.stroke(); } };
const exactPath = (c, R, L, ST) => { c.beginPath();   // 球和梗全放进同一条路径（方向一致），一次抠出来
  for (const [x, y, rr] of L){ c.moveTo((x + rr) * R, y * R); c.arc(x * R, y * R, rr * R, 0, TAU); }
  for (const t of ST){ const w = (t[4] || 0.035) * R, dx = t[2] - t[0], dy = t[3] - t[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * w, ny = dx / l * w, X0 = t[0] * R, Y0 = t[1] * R, X1 = t[2] * R, Y1 = t[3] * R;
    let q = [[X0 + nx, Y0 + ny], [X1 + nx, Y1 + ny], [X1 - nx, Y1 - ny], [X0 - nx, Y0 - ny]], ar = 0; for (let i = 0; i < 4; i++){ const u = q[i], v = q[(i + 1) % 4]; ar += u[0] * v[1] - v[0] * u[1]; } if (ar < 0) q = q.reverse();
    c.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) c.lineTo(q[i][0], q[i][1]); c.closePath();
    c.moveTo(X0 + w, Y0); c.arc(X0, Y0, w, 0, TAU); c.moveTo(X1 + w, Y1); c.arc(X1, Y1, w, 0, TAU); } };
const exactCut = (c, R, L, ST) => { c.save(); c.globalCompositeOperation = 'destination-in'; c.fillStyle = '#000'; exactPath(c, R, L, ST); c.fill(); c.restore(); };
const FRUIT = o => { const L = o.lobes, ST = o.stems || [];
  return Object.assign({ nu:1, mat:'slime', wax:0.55, crack:0.7, soft:5, crisp:4, z:0.85, sheen:0.5, bump:0.1, lobes:L, stems:ST,
    inside:(x, y) => L.some(([cx, cy, rr]) => (x - cx) ** 2 + (y - cy) ** 2 < rr * rr) || ST.some(t => seg(x, y, t[0], t[1], t[2], t[3], t[4] || 0.035)), hmap:lobeDome(L) }, o.def,
    { paint(c, R, r){ o.paint(c, R, r, L, ST); exactCut(c, R, L, ST); },
      mask(c, R){ c.fillStyle = '#000'; exactPath(c, R, L, ST); c.fill(); } }); };   // mask：小游戏用预先画好的皮时，按这条精确的形状抠（外圈轮廓会把梗和梗之间的空隙也算进去）
// 每一颗都是独立的个体：球和球之间留着缝，各有各的梗，各捏各的、各爆各的（lobes = 每一颗 [x, y, 半径]，stems = 每颗自己的梗 [x0, y0, x1, y1, 宽]，不连在一起）
const GRAPE_L = [[-0.7, -0.3, 0.3], [0, -0.34, 0.3], [0.7, -0.3, 0.3], [-0.35, 0.34, 0.3], [0.35, 0.34, 0.3]];
const GRAPE_ST = GRAPE_L.map(([x, y, r]) => [x, y - r * 0.8, x + 0.03, y - r * 1.24, 0.03]);
const BLUEB_L = [[-0.5, -0.42, 0.34], [0.46, -0.5, 0.34], [-0.3, 0.4, 0.34], [0.62, 0.28, 0.34]];
const CHERR_L = [[-0.52, 0.3, 0.4], [0.52, 0.3, 0.4]];
const CHERR_ST = [[-0.52, -0.06, -0.36, -0.7, 0.035], [0.52, -0.06, 0.36, -0.7, 0.035]];
const LYCHE_L = [[-0.45, 0.28, 0.4], [0.45, 0.28, 0.4], [0, -0.5, 0.4]];
const TOMAT_L = [[-0.99, 0.18, 0.26], [-0.33, 0.05, 0.26], [0.33, 0.05, 0.26], [0.99, 0.18, 0.26]];
ITEMS.push(
FRUIT({ lobes: GRAPE_L, stems: GRAPE_ST,
  def:{ id:'grapebunch', name:'葡萄串串爆', cat:'fruit', core:'water', pitch:3500, price:26, tint:'#efe4fa', dough:'222,238,160', fill:{ kind:'juice', col:'170,90,220', label:'葡萄汁', amount:0.15 },
    desc:'一整串葡萄，五颗各是各的：先捏第一颗，“啵”地爆出紫色的葡萄汁；再捏第二颗、第三颗……每一颗都有自己的汁，一颗一颗捏完才算一串。' },
  paint(c, R, r, L, ST){ c.clearRect(-1.4 * R, -1.4 * R, 2.8 * R, 2.8 * R); H.base(c, R, ['#9a62d8', '#6a30aa', '#3a1478'], -0.3, -0.3, 1.5); stemPaint(c, R, ST, '#6c8a3a', 0.05);
    ballPaint(c, R, L, ['#ead0fb', '#b680ec', '#8444c8', '#521e90'], (c, R, [x, y, rr]) => { H.grain(c, R, r, 0, ['#fff'], 0.002, 0.005); H.soft(c, x * R, (y + rr * 0.1) * R, rr * 0.8 * R, '255,255,255', 0.16); H.dot(c, x * R, (y + rr * 0.78) * R, 0.012 * R, 'rgba(40,10,60,.5)'); }, r); } }),
FRUIT({ lobes: BLUEB_L,
  def:{ id:'bluebunch', name:'蓝莓四连爆', cat:'fruit', core:'cloud', pitch:3600, price:24, tint:'#e8ecfa', dough:'240,236,252', fill:{ kind:'juice', col:'70,84,190', label:'蓝莓汁', amount:0.14 },
    desc:'四颗胖胖的蓝莓，各是各的，每颗头顶一个小皇冠。一颗一颗按，每颗都“噗”地爆出自己的蓝莓汁，先爆哪颗你说了算。' },
  paint(c, R, r, L){ H.base(c, R, ['#7c92e0', '#4a5cb8', '#27327c'], -0.3, -0.3, 1.5);
    ballPaint(c, R, L, ['#cbd6ff', '#869cec', '#4c60c6', '#28358c'], (c, R, [x, y, rr]) => { H.soft(c, x * R, y * R, rr * 0.9 * R, '230,236,255', 0.22);
      c.fillStyle = 'rgba(20,24,70,.7)'; c.beginPath(); for (let k = 0; k < 10; k++){ const a = -Math.PI / 2 + k * Math.PI / 5, q = (k % 2 ? 0.1 : 0.2) * rr * R; c.lineTo(x * R + Math.cos(a) * q, (y - rr * 0.1) * R + Math.sin(a) * q); } c.closePath(); c.fill(); }, r); } }),
FRUIT({ lobes: CHERR_L, stems: CHERR_ST,
  def:{ id:'cherrypair', name:'双生樱桃爆', cat:'fruit', core:'water', pitch:3800, price:22, tint:'#fbe4e6', dough:'255,226,226', fill:{ kind:'jam', label:'樱桃酱', amount:0.15 },
    desc:'一对双生樱桃，各有各的梗，红得发亮。左边一颗、右边一颗，各捏各的，每颗都能爆出酸酸甜甜的樱桃酱。' },
  paint(c, R, r, L, ST){ H.base(c, R, ['#e84a52', '#b81c2c', '#6a0a18'], -0.3, -0.3, 1.5); stemPaint(c, R, ST, '#5f8a34', 0.045);
    ballPaint(c, R, L, ['#ffb8aa', '#f2606a', '#c42440', '#7c0e20'], (c, R, [x, y, rr]) => { H.soft(c, x * R, (y + rr * 0.15) * R, rr * 0.9 * R, '255,120,110', 0.18); H.dot(c, x * R, (y - rr * 0.86) * R, 0.018 * R, 'rgba(60,10,10,.55)'); }, r); } }),
FRUIT({ lobes: LYCHE_L,
  def:{ id:'lychee3', name:'荔枝三兄弟', cat:'fruit', mat:'crust', wax:0.72, crack:1.0, core:'cloud', pitch:3300, price:24, tint:'#fdeaea', dough:'255,251,244', fill:{ kind:'lychee', amount:0.15 },
    desc:'三颗红彤彤的荔枝，壳上一粒粒小凸起。壳脆，一按“咔”地裂开，里面是雪白的荔枝肉，接着捏，清甜的荔枝汁一股股涌出来。每颗都能单独剥。' },
  paint(c, R, r, L){ H.base(c, R, ['#f08a82', '#c9423e', '#8a1c1e'], -0.3, -0.3, 1.5);
    ballPaint(c, R, L, ['#ffe2d2', '#fa9a90', '#d85a5c', '#862830'], (c, R, [x, y, rr], i, rg) => { for (let k = 0; k < 70; k++){ const a = rg() * TAU, q = Math.sqrt(rg()) * 0.92 * rr; const X = (x + Math.cos(a) * q) * R, Y = (y + Math.sin(a) * q) * R;
        c.fillStyle = 'rgba(255,200,180,.3)'; c.beginPath(); c.arc(X - 0.004 * R, Y - 0.006 * R, 0.017 * R, 0, TAU); c.fill(); c.fillStyle = 'rgba(80,10,14,.3)'; c.beginPath(); c.arc(X + 0.006 * R, Y + 0.008 * R, 0.014 * R, 0, TAU); c.fill(); } }, r); } }),
FRUIT({ lobes: TOMAT_L,
  def:{ id:'tomatotrio', name:'小番茄串串爆', cat:'fruit', core:'water', pitch:3600, price:22, tint:'#fde6dc', dough:'255,226,210', fill:{ kind:'jam', col:'236,70,50', label:'番茄汁', amount:0.14 },
    desc:'排成一排的四颗小番茄，圆滚滚红通通，每颗都是独立的。每颗都鼓着一包酸甜的番茄汁，捏一颗爆一颗，汁水溅得到处都是。' },
  paint(c, R, r, L, ST){ H.base(c, R, ['#f26a4a', '#d2381f', '#8a1a0e'], -0.3, -0.3, 1.5); stemPaint(c, R, ST, '#5a8a30', 0.04);
    ballPaint(c, R, L, ['#ffb496', '#ff6e48', '#da3e20', '#7c160a'], (c, R, [x, y, rr]) => { c.fillStyle = '#4f8a2c'; c.beginPath(); for (let k = 0; k < 10; k++){ const a = -Math.PI / 2 + k * Math.PI / 5, q = (k % 2 ? 0.1 : 0.26) * rr * R; c.lineTo(x * R + Math.cos(a) * q, (y - rr * 0.78) * R + Math.sin(a) * q * 0.55); } c.closePath(); c.fill(); }, r); } })
);


// 分类：按“它是什么”分，逛起来最顺手；没列出来的都算甜点
const CAT = { fruit: 'grapebunch bluebunch cherrypair lychee3 tomatotrio passion xmasapple blueberry grape pear watermelon pitaya lemon durian mangosteen cherry lychee orange avocado kiwi strawberry mango persimmon peach haw tanghulu candyapple',
  snack: 'friedice yam chestnut ube candied liquidglass tomato sausage noodle corn potato cheese quail xlb saltegg friedegg takoyaki lizi',
  idea: 'bluetears dinoegg foam catpaw snowball pearlshell' };
for (const d of ITEMS){ d.cat = d.idea ? 'idea' : 'sweet'; for (const k in CAT) if (CAT[k].split(' ').includes(d.id)) d.cat = k; }
// 一律不画脸：所有捏捏都照着真东西做
for (const d of ITEMS){ const p = d.paint; d.paint = (c, R, r) => { H.noFace = true; try { p(c, R, r); } finally { H.noFace = false; } }; }
// 下架的旧款：老链接、老篮子里的会换成对应的新款
const ALIAS = { cat:'croissant', frog:'candyapple', duck:'saltegg', puppy:'lizi', penguin:'friedegg', carrot:'tanghulu', matcha:'mooncake', bear:'yolkpastry', bunny:'brulee', elephant:'ice',
  dream:'geode', sheep:'mud', girl:'chocobar', snowman:'butter', unicorn:'lavarock', star:'takoyaki', fishball:'takoyaki',
  toast:'cheese', cupcake:'strawberry', cake:'strawberry', ornament:'persimmon', lava:'chocobar', chocoball:'chocobar', icepop:'kiwi', bobacup:'brownmilk', galaxy:'catpaw', snow:'snowball', taro:'ube' };

// ==BB-BEGIN==
// ---- 盲盒限定隐藏款（bb:1）：只有开盲盒才会开到，买不到、解锁不了。每一款都照真东西画，一眼就想捏爆 ----
ITEMS.push(
// 红宝石石榴：一刀切开的半个石榴，一粒粒红宝石一样的石榴籽挤得满满的，每粒都亮晶晶透着光
{ id:'garnet', name:'红宝石爆汁石榴', cat:'fruit', bb:1, vir:1, lock:{ bb:1 }, mat:'slime', wax:0.5, crack:1.15, core:'water', glassy:1, sheen:0.7, bump:0.05, pitch:4400, price:36, soft:5, crisp:3,
  tint:'#fde3e6', dough:'240,70,92', fill:{ kind:'ruby', amount:0.16 }, mix:[{ kind:'aril' }],
  desc:'盲盒限定隐藏款。一刀切开的红宝石石榴：一粒粒石榴籽像红宝石一样挤得满满当当，亮晶晶透着光。一按，石榴籽“啵啵”裂开，再捏，滚烫鲜红的石榴汁“滋”地喷出来，还有几粒籽被挤出来滚到桌上。',
  inside:(x, y) => circ(x, y, 0, 0.03, 0.9),
  paint(c, R, r){ const TWO = TAU;
    H.base(c, R, ['#e24c5a', '#a8202e', '#5a0a16'], -0.2, -0.3, 1.5); c.save(); c.translate(0, 0.03 * R);
    // 果皮：红里透粉，起一层细细的麻点
    H.grain(c, R, r, 900, ['#fff0d6', '#7a1420', '#f4907e', '#c43a46'], 0.002, 0.006, 0.9, 0.1, 0.4);
    // 白瓤：贴着果皮的薄薄一圈米黄色，边不太齐
    const ring = (q, k) => { c.beginPath(); for (let i = 0; i <= 120; i++){ const a = i / 120 * TWO, rr = (q + 0.01 * Math.sin(a * 9 + k) + 0.006 * Math.sin(a * 17 + k * 2)) * R; i ? c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.closePath(); };
    ring(0.9, 1); c.fillStyle = '#c4505a'; c.fill(); ring(0.884, 2); c.fillStyle = '#f2d8bc'; c.fill();
    // 里面的底色：深酒红（籽和籽的缝里是暗的）
    ring(0.872, 3); { const g = c.createRadialGradient(-0.2 * R, -0.25 * R, 0, 0, 0, 0.85 * R); g.addColorStop(0, '#e03450'); g.addColorStop(1, '#a01430'); c.fillStyle = g; c.fill(); }
    // 一格一格：隔膜把石榴分成宽窄不一的几个房间
    const n = 7, cut = []; let acc = 0; for (let i = 0; i < n; i++){ cut.push(acc); acc += 0.8 + r() * 0.45; } for (let i = 0; i < n; i++) cut[i] = 0.35 + cut[i] / acc * TWO;
    c.lineCap = 'round'; c.strokeStyle = '#f6e2c6'; c.lineWidth = 0.014 * R;
    for (const a of cut){ c.beginPath(); c.moveTo(Math.cos(a) * 0.1 * R, Math.sin(a) * 0.1 * R); let px = 0, py = 0; for (let k = 1; k <= 8; k++){ const d = 0.1 + k / 8 * 0.77, w = 0.008 * Math.sin(k * 1.9 + a * 5), tt = 0.87 * Math.sin(1.05 * d / 0.87) / Math.sin(1.05); px = Math.cos(a + w) * tt * R; py = Math.sin(a + w) * tt * R; c.lineTo(px, py); } c.stroke(); }
    // 籽：每个房间里一粒粒挤着，先画靠上的、再画靠下的（下面的盖在上面）
    const seeds = [];
    for (let i = 0; i < n; i++){ const a0 = cut[i], a1 = i < n - 1 ? cut[i + 1] : cut[0] + TWO, mine = [];
      for (let t = 0; t < 4200; t++){ const q = 0.064 + 0.022 * r(), lo = 0.16, hi = 0.87 - q * 0.9, rad = Math.sqrt(lo * lo + r() * (hi * hi - lo * lo)), ang = a0 + (a1 - a0) * r();
        if (rad * Math.abs(Math.sin(Math.min(ang - a0, a1 - ang))) < q * 0.9 && Math.min(ang - a0, a1 - ang) < 1.2) continue;
        const x = Math.cos(ang) * rad, y = Math.sin(ang) * rad; if (mine.some(m => Math.hypot(m[0] - x, m[1] - y) < (m[2] + q) * 0.82)) continue; mine.push([x, y, q, r() * TWO]); }
      seeds.push(...mine); }
    seeds.sort((u, v) => u[1] - v[1]);
    // 圆顶的侧面很陡，贴图会被拉长：先在平面上摆好，再按“球面上一样大”往外压一压——越靠边，籽在径向上画得越窄
    const WA = 1.05, WT = rho => 0.87 * Math.sin(WA * rho / 0.87) / Math.sin(WA), WD = rho => WA * Math.cos(WA * rho / 0.87) / Math.sin(WA);
    for (const [x0, y0, q, rot0] of seeds){ const rho = Math.hypot(x0, y0), ang = Math.atan2(y0, x0), tt = WT(rho), kr = WD(rho), kt = rho > 0.01 ? tt / rho : kr; const X = Math.cos(ang) * tt * R, Y = Math.sin(ang) * tt * R; let Q = q * R; const tone = r();
      c.save(); c.translate(X, Y); c.rotate(ang); c.scale(kr, kt); c.rotate(rot0 - ang);
      c.fillStyle = 'rgba(90,0,24,.5)'; c.beginPath(); c.arc(Q * 0.05, Q * 0.1, Q * 1.1, 0, TWO); c.fill(); Q = Q * 1.06;
      const g = c.createRadialGradient(-Q * 0.3, -Q * 0.34, Q * 0.04, 0, 0, Q); g.addColorStop(0, '#ffd2d6'); g.addColorStop(0.22, '#ff5a72'); g.addColorStop(0.6, '#f0264a'); g.addColorStop(1, '#a80f2c');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, Q, 0, TWO); c.fill();
      if (tone < 0.3){ c.fillStyle = `rgba(90,0,20,${0.08 + tone * 0.2})`; c.beginPath(); c.arc(0, 0, Q, 0, TWO); c.fill(); }
      // 透过红色能隐约看到里面一粒浅色的小籽
      c.fillStyle = 'rgba(255,196,170,.26)'; c.beginPath(); c.ellipse(Q * 0.1, Q * 0.08, Q * 0.3, Q * 0.5, 0.5, 0, TWO); c.fill();
      // 光穿过去，在背光那边亮起一弯
      c.strokeStyle = 'rgba(255,140,150,.6)'; c.lineWidth = Q * 0.12; c.beginPath(); c.arc(0, 0, Q * 0.8, 0.2, 1.2); c.stroke();
      c.restore();
      c.save(); c.translate(X, Y); c.rotate(ang); c.scale(kr, kt); c.rotate(-ang); c.translate(-Q * 0.36, -Q * 0.4); c.rotate(-0.6); c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.ellipse(0, 0, Q * 0.34, Q * 0.17, 0, 0, TWO); c.fill(); c.restore();
      c.save(); c.translate(X, Y); c.rotate(ang); c.scale(kr, kt); c.rotate(-ang); H.dot(c, Q * 0.38, Q * 0.3, Q * 0.07, 'rgba(255,255,255,.5)'); c.restore(); }
    // 正中间：一小团白色的瓤
    { const g = c.createRadialGradient(-0.02 * R, -0.02 * R, 0, 0, 0, 0.14 * R); g.addColorStop(0, '#fff3e0'); g.addColorStop(0.7, '#f0d4b0'); g.addColorStop(1, 'rgba(214,160,120,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.14 * R, 0, TWO); c.fill(); }
    // 果皮边上的暗角
    { const g = c.createRadialGradient(0, 0, 0.78 * R, 0, 0, 0.9 * R); g.addColorStop(0, 'rgba(40,0,10,0)'); g.addColorStop(1, 'rgba(60,0,14,.22)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.9 * R, 0, TWO); c.fill(); }
    c.restore(); } },

// 银河夜光星云冻：深蓝紫的透明果冻里，一团团紫、粉、青的星云慢慢晕开，撒满细碎的银色闪粉；关灯会整颗发光
{ id:'nebula', name:'银河夜光星云冻', cat:'idea', bb:1, vir:1, lock:{ bb:1 }, glow:'128,112,255', mat:'slime', wax:0.5, crack:0.9, core:'water', glassy:1, sheen:0.8, bump:0.05, pitch:4600, price:38, soft:5, crisp:3,
  tint:'#e4e0fa', dough:'112,92,226', fill:{ kind:'nebula', amount:0.16 }, mix:[{ kind:'glitter', cols:['255,255,255', '210,226,255', '255,224,170', '180,150,255'], n:2600 }],
  desc:'盲盒限定隐藏款。深蓝紫色的透明果冻里，一团团紫、粉、青的星云晕开，撒满细碎的银色闪粉，一晃就闪。关灯之后整颗都亮起幽幽的蓝紫色光。一按壳碎成冰碴，再捏，亮晶晶的夜光浆连着闪粉一起“滋”地涌出来。',
  inside:(x, y) => circ(x, y, 0, 0.03, 0.9),
  paint(c, R, r){ const TWO = TAU; c.save(); c.translate(0, 0.03 * R);
    { const g = c.createRadialGradient(0.1 * R, 0.14 * R, 0, 0, 0, 0.95 * R); g.addColorStop(0, '#4a32c8'); g.addColorStop(0.55, '#262094'); g.addColorStop(1, '#100f52'); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); }
    // 星云：沿着一条弯弯的带子，一团团软软的色块叠起来（紫 → 粉 → 青 → 蓝）
    const cols = ['120,64,255', '232,70,208', '46,206,255', '70,120,255', '170,90,255'];
    for (let i = 0; i < 26; i++){ const t = i / 25, a = -2.5 + t * 3.8, rr = 0.5 * (1 - 0.35 * Math.sin(t * Math.PI)), x = Math.cos(a) * rr * 0.9 + (r() - 0.5) * 0.28, y = Math.sin(a) * rr * 0.7 + (r() - 0.5) * 0.28;
      H.soft(c, x * R, y * R, (0.24 + r() * 0.3) * R, cols[(i * 2 + (r() * 2 | 0)) % cols.length], 0.45 + r() * 0.35); }
    for (let i = 0; i < 12; i++){ const t = r(), a = -2.5 + t * 3.8, rr = 0.5 * (1 - 0.35 * Math.sin(t * Math.PI)); H.soft(c, (Math.cos(a) * rr * 0.9 + (r() - 0.5) * 0.18) * R, (Math.sin(a) * rr * 0.7 + (r() - 0.5) * 0.18) * R, (0.07 + r() * 0.12) * R, '230,226,255', 0.32); }
    // 暗尘带：把星云切出层次
    for (let i = 0; i < 7; i++){ const a = r() * TWO, d = r() * 0.55; H.soft(c, Math.cos(a) * d * R, Math.sin(a) * d * R, (0.1 + r() * 0.14) * R, '4,4,40', 0.28); }
    // 远处的小亮点（不是画出来的星星，是星云里的光点）
    for (let i = 0; i < 90; i++){ const x = (r() * 2 - 1) * 0.86, y = (r() * 2 - 1) * 0.86; if (x * x + y * y > 0.74) continue; H.soft(c, x * R, y * R, (0.008 + r() * 0.018) * R, '255,255,255', 0.35 + r() * 0.5); }
    // 闪粉：一片片细小的碎片，朝向各异，有的亮有的暗
    const fl = (x, y, s, rot, col, a) => { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = `rgba(${col},${a})`; c.beginPath(); const n = 4 + (r() * 3 | 0); for (let k = 0; k < n; k++){ const aa = k / n * TWO, q = s * (0.55 + r() * 0.6); k ? c.lineTo(Math.cos(aa) * q, Math.sin(aa) * q) : c.moveTo(Math.cos(aa) * q, Math.sin(aa) * q); } c.closePath(); c.fill(); c.restore(); };
    const fc = ['255,255,255', '214,228,255', '255,226,176', '190,160,255', '150,226,255'];
    for (let i = 0; i < 1700; i++){ const x = (r() * 2 - 1) * 0.88, y = (r() * 2 - 1) * 0.88; if (x * x + y * y > 0.78) continue; fl(x * R, y * R, (0.004 + r() * r() * 0.012) * R, r() * TWO, fc[(r() * fc.length) | 0], 0.25 + r() * 0.7); }
    for (let i = 0; i < 26; i++){ const x = (r() * 2 - 1) * 0.8, y = (r() * 2 - 1) * 0.8; if (x * x + y * y > 0.66) continue; fl(x * R, y * R, (0.014 + r() * 0.01) * R, r() * TWO, '255,255,255', 0.95); H.soft(c, x * R, y * R, 0.035 * R, '255,255,255', 0.4); }
    // 果冻的边：靠边一圈颜色深一点、再亮起一圈蓝光
    { const g = c.createRadialGradient(0, 0, 0.62 * R, 0, 0, 0.9 * R); g.addColorStop(0, 'rgba(4,4,46,0)'); g.addColorStop(0.7, 'rgba(4,4,46,.35)'); g.addColorStop(1, 'rgba(90,130,255,.3)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.9 * R, 0, TWO); c.fill(); }
    // 玻璃面上的反光
    H.glint(c, R, -0.34, -0.46, 0.34, 0.1, -0.7, 0.8); H.glint(c, R, 0.5, 0.36, 0.16, 0.04, -0.7, 0.45); H.sparkle(c, -0.18 * R, -0.58 * R, 0.05 * R, 0.8);
    c.restore(); } },

// 樱花水信玄饼：透明得像一滴水的果冻里，封着一整朵盐渍樱花，淋一勺黑蜜
{ id:'sakura', name:'樱花水信玄饼', cat:'idea', bb:1, vir:1, lock:{ bb:1 }, mat:'slime', wax:0.4, crack:0.9, core:'water', glassy:1, sheen:0.9, bump:0.04, pitch:4200, price:36, soft:5, crisp:2,
  tint:'#fdeef3', dough:'255,226,236', fill:{ kind:'heitang', amount:0.16 },
  desc:'盲盒限定隐藏款。透明得像一滴水的信玄饼，里面封着一整朵盐渍樱花，花瓣一片片舒展开，边上还飘着几片。一按，水润的外皮微微陷下去，再捏，黑糖蜜“滋”地涌出来。',
  inside:(x, y) => circ(x, y, 0, 0.03, 0.9),
  paint(c, R, r){ const TWO = TAU; c.save(); c.translate(0, 0.03 * R);
    { const g = c.createRadialGradient(0.06 * R, 0.1 * R, 0, 0, 0, 0.95 * R); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#fff1f6'); g.addColorStop(0.85, '#fbd9e6'); g.addColorStop(1, '#eeb4c9'); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); }
    // 水滴的折射：下面透进来一块亮的、粉粉的光斑
    H.soft(c, 0.22 * R, 0.4 * R, 0.5 * R, '255,200,222', 0.55); H.soft(c, -0.3 * R, -0.3 * R, 0.4 * R, '255,255,255', 0.6);
    // 一瓣樱花：五个小心形，尖上缺一个口，根部深粉、边上渐渐变白，细细的脉络
    const petal = (len, wd) => { const l = len, w = wd; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-0.62 * w, -0.2 * l, -0.78 * w, -0.78 * l, -0.2 * w, -0.97 * l); c.quadraticCurveTo(0, -0.84 * l, 0.2 * w, -0.97 * l); c.bezierCurveTo(0.78 * w, -0.78 * l, 0.62 * w, -0.2 * l, 0, 0); c.closePath(); };
    const bloom = (X, Y, S, rot, open = 1, a = 1) => { c.save(); c.translate(X, Y); c.rotate(rot); c.globalAlpha = a;
      for (let k = 0; k < 5; k++){ c.save(); c.rotate(k * TWO / 5 + (r() - 0.5) * 0.1); const L = S * (0.92 + r() * 0.12) * open, Wd = S * 0.6;
        c.fillStyle = 'rgba(176,70,110,.2)'; c.save(); c.translate(S * 0.03, S * 0.05); petal(L, Wd); c.fill(); c.restore();
        const g = c.createLinearGradient(0, 0, 0, -L); g.addColorStop(0, '#f0608f'); g.addColorStop(0.38, '#ff9ebb'); g.addColorStop(0.8, '#ffd3e0'); g.addColorStop(1, '#fff0f5'); c.fillStyle = g; petal(L, Wd); c.fill();
        c.strokeStyle = 'rgba(214,70,110,.5)'; c.lineWidth = Math.max(0.6, S * 0.012); for (let v = -1; v <= 1; v++){ c.beginPath(); c.moveTo(0, -L * 0.06); c.quadraticCurveTo(v * Wd * 0.14, -L * 0.45, v * Wd * 0.3, -L * 0.8); c.stroke(); }
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = Math.max(0.6, S * 0.018); petal(L, Wd); c.stroke(); c.restore(); }
      H.soft(c, 0, 0, S * 0.2, '214,60,104', 0.75);
      for (let k = 0; k < 16; k++){ const a = r() * TWO, d = S * (0.22 + r() * 0.2); c.strokeStyle = 'rgba(232,96,138,.8)'; c.lineWidth = Math.max(0.5, S * 0.01); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * d, Math.sin(a) * d); c.stroke(); H.dot(c, Math.cos(a) * d, Math.sin(a) * d, S * 0.014, k % 3 ? '#e8b04a' : '#d4467a'); }
      c.restore(); };
    bloom(-0.4 * R, -0.28 * R, 0.19 * R, 0.5, 0.95, 0.92); bloom(0.42 * R, 0.28 * R, 0.18 * R, -0.4, 0.95, 0.92); bloom(0.38 * R, -0.34 * R, 0.13 * R, 1.2, 0.95, 0.9); bloom(-0.3 * R, 0.4 * R, 0.12 * R, 2.2, 0.95, 0.9); bloom(0.0 * R, 0.04 * R, 0.4 * R, 0.2);
    for (const [x, y, s, a] of [[0.46, -0.3, 0.09, 1.1], [-0.42, 0.34, 0.08, 4], [0.14, -0.5, 0.07, 2.4]]){ c.save(); c.translate(x * R, y * R); c.rotate(a); const L = s * R * 2; const g = c.createLinearGradient(0, 0, 0, -L); g.addColorStop(0, '#ff8ab0'); g.addColorStop(1, '#fff0f5'); c.fillStyle = g; petal(L, L * 0.62); c.fill(); c.restore(); }
    // 冻在里面的小气泡
    for (let i = 0; i < 24; i++){ const a = r() * TWO, d = 0.3 + r() * 0.52, x = Math.cos(a) * d * R, y = Math.sin(a) * d * R, b = (0.006 + r() * 0.016) * R; c.strokeStyle = 'rgba(150,180,200,.55)'; c.lineWidth = Math.max(0.6, b * 0.25); c.beginPath(); c.arc(x, y, b, 0, TWO); c.stroke(); H.dot(c, x - b * 0.35, y - b * 0.35, b * 0.3, 'rgba(255,255,255,.95)'); }
    // 水滴的边：一圈暗的折射、一圈亮的边
    { const g = c.createRadialGradient(0, 0, 0.68 * R, 0, 0, 0.9 * R); g.addColorStop(0, 'rgba(214,120,160,0)'); g.addColorStop(0.7, 'rgba(214,120,160,.2)'); g.addColorStop(1, 'rgba(255,255,255,.5)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.9 * R, 0, TWO); c.fill(); }
    H.glint(c, R, -0.34, -0.5, 0.36, 0.11, -0.7, 0.95); H.glint(c, R, 0.48, 0.42, 0.16, 0.045, -0.7, 0.55); H.sparkle(c, -0.22 * R, -0.62 * R, 0.05 * R, 0.9);
    c.restore(); } },

// 帝王绿翡翠：玻璃种的翡翠一样，通透、绿得发亮，里面飘着丝丝缕缕的白棉，一点点金花；里面是桂花金蜜
{ id:'jade', name:'帝王绿翡翠流心', cat:'idea', bb:1, vir:1, lock:{ bb:1 }, mat:'slime', wax:0.55, crack:0.9, core:'water', glassy:1, sheen:0.9, bump:0.04, pitch:4000, price:40, soft:5, crisp:3,
  tint:'#e0f5e9', dough:'70,196,138', fill:{ kind:'jademel', amount:0.16 },
  desc:'盲盒限定隐藏款。玻璃种的帝王绿翡翠：通透得像一汪水，绿得发亮，里面飘着丝丝缕缕的白棉和一点点金花。一按“咔”地裂开，再捏，金灿灿的桂花蜜从翡翠里涌出来，绿配金，特别好看。',
  inside:(x, y) => circ(x, y, 0, 0.03, 0.9),
  paint(c, R, r){ const TWO = TAU; c.save(); c.translate(0, 0.03 * R);
    { const g = c.createRadialGradient(0.1 * R, 0.14 * R, 0, 0, 0, 0.95 * R); g.addColorStop(0, '#c2ffe2'); g.addColorStop(0.3, '#46e8a2'); g.addColorStop(0.65, '#16b874'); g.addColorStop(1, '#067a4c'); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R); }
    // 白棉：几团圆圆软软的絮，不是一道道的丝
    for (let i = 0; i < 16; i++){ const a = r() * TWO, d = r() * 0.6; H.soft(c, Math.cos(a) * d * R, Math.sin(a) * d * R, (0.07 + r() * 0.13) * R, '226,255,240', 0.16 + r() * 0.22); }
    for (let i = 0; i < 6; i++){ const x = (r() * 2 - 1) * 0.55, y = (r() * 2 - 1) * 0.55, l = (0.16 + r() * 0.2) * R; c.save(); c.translate(x * R, y * R); c.rotate(r() * TWO); c.scale(1, 0.22); const g = c.createRadialGradient(0, 0, 0, 0, 0, l); g.addColorStop(0, 'rgba(236,255,246,.3)'); g.addColorStop(1, 'rgba(236,255,246,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, l, 0, TWO); c.fill(); c.restore(); }
    // 深绿的云团：让颜色有浓有淡
    for (let i = 0; i < 14; i++){ const a = r() * TWO, d = 0.2 + r() * 0.55; H.soft(c, Math.cos(a) * d * R, Math.sin(a) * d * R, (0.1 + r() * 0.18) * R, '1,60,38', 0.3); }
    // 金花：几点细碎的金色
    for (let i = 0; i < 46; i++){ const x = (r() * 2 - 1) * 0.74, y = (r() * 2 - 1) * 0.74; if (x * x + y * y > 0.5) continue; c.save(); c.translate(x * R, y * R); c.rotate(r() * TWO); c.fillStyle = `rgba(255,${200 + (r() * 40 | 0)},${90 + (r() * 60 | 0)},${0.55 + r() * 0.4})`; c.beginPath(); c.ellipse(0, 0, (0.004 + r() * 0.008) * R, (0.002 + r() * 0.003) * R, 0, 0, TWO); c.fill(); c.restore(); }
    // 一道细细的冰裂纹（玻璃种常见）
    c.strokeStyle = 'rgba(220,255,236,.28)'; c.lineWidth = 0.004 * R; c.beginPath(); c.moveTo(-0.5 * R, 0.3 * R); c.quadraticCurveTo(-0.1 * R, 0.1 * R, 0.3 * R, 0.34 * R); c.stroke();
    // 边上：一圈深色的折射、再亮起一圈边
    { const g = c.createRadialGradient(0, 0, 0.6 * R, 0, 0, 0.9 * R); g.addColorStop(0, 'rgba(2,50,34,0)'); g.addColorStop(0.75, 'rgba(2,50,34,.34)'); g.addColorStop(1, 'rgba(160,255,208,.3)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.9 * R, 0, TWO); c.fill(); }
    H.glint(c, R, -0.34, -0.48, 0.36, 0.11, -0.7, 0.9); H.glint(c, R, 0.5, 0.4, 0.17, 0.045, -0.7, 0.5); H.sparkle(c, -0.2 * R, -0.6 * R, 0.05 * R, 0.85);
    c.restore(); } },
);
// ==BB-END==

// 货架顺序：新品（按解锁等级）→ 红薯 → 吃的 → 创意款 → 隐藏款
const rank = d => d.nu ? 0 : d.yam ? 1 : d.lock ? 4 : d.idea ? 3 : 2; ITEMS.sort((a, b) => rank(a) - rank(b) || (a.nu && b.nu ? (a.lv || 1) - (b.lv || 1) : 0));

window.CP_ITEMS = ITEMS; window.CP_ALIAS = ALIAS; window.CP_H = H; 
})();
