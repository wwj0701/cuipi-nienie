// 二维码：字节模式、M 级纠错、1–15 版，装一条邀请链接足够；海报上画出来让人扫
(function(){
const ECC = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24];
const BLK = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10];
function rawModules(v){ let r = (16 * v + 128) * v + 64; if (v >= 2){ const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; }
const dataCw = v => Math.floor(rawModules(v) / 8) - ECC[v] * BLK[v];
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
{ let x = 1; for (let i = 0; i < 255; i++){ EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
function rsGen(deg){ let g = [1]; for (let i = 0; i < deg; i++){ const n = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++){ n[j] ^= g[j]; n[j + 1] ^= mul(g[j], EXP[i]); } g = n; } return g; }
function rsRem(data, gen){ const deg = gen.length - 1, r = new Array(deg).fill(0);
  for (const b of data){ const f = b ^ r.shift(); r.push(0); for (let j = 0; j < deg; j++) r[j] ^= mul(gen[j + 1], f); } return r; }
function alignPos(v){ if (v === 1) return []; const n = Math.floor(v / 7) + 2, size = v * 4 + 17, step = Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, out = [6];
  for (let p = size - 7; out.length < n; p -= step) out.splice(1, 0, p); return out; }
const MASK = [(x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x, y) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x, y) => x * y % 2 + x * y % 3 === 0,
  (x, y) => (x * y % 2 + x * y % 3) % 2 === 0, (x, y) => ((x + y) % 2 + x * y % 3) % 2 === 0];

function make(text){
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1; for (; v <= 15; v++) if (4 + (v < 10 ? 8 : 16) + bytes.length * 8 <= dataCw(v) * 8) break;
  if (v > 15) return null;
  const bits = [], put = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(b => put(b, 8));
  const cap = dataCw(v) * 8; put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8){ let b = 0; for (let j = 0; j < 8; j++) b = b << 1 | bits[i + j]; data.push(b); }
  for (let p = 0xec; data.length < dataCw(v); p ^= 0xec ^ 0x11) data.push(p);
  // 分块加纠错码，再交错排好
  const nb = BLK[v], ec = ECC[v], raw = Math.floor(rawModules(v) / 8), nShort = nb - raw % nb, shortLen = Math.floor(raw / nb), gen = rsGen(ec), blocks = [];
  for (let i = 0, k = 0; i < nb; i++){ const len = shortLen - ec + (i < nShort ? 0 : 1), d = data.slice(k, k + len); k += len; blocks.push([d, rsRem(d, gen)]); }
  const cw = [], maxD = Math.max(...blocks.map(b => b[0].length));
  for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b[0].length) cw.push(b[0][i]);
  for (let i = 0; i < ec; i++) for (const b of blocks) cw.push(b[1][i]);
  // 画功能图形
  const n = v * 4 + 17, M = [...Array(n)].map(() => new Array(n).fill(0)), F = [...Array(n)].map(() => new Array(n).fill(false));
  const set = (x, y, on) => { M[y][x] = on ? 1 : 0; F[y][x] = true; };
  for (let i = 0; i < n; i++){ set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++){ const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= n || y >= n) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy)); set(x, y, d !== 2 && d !== 4); }
  const ap = alignPos(v), na = ap.length;
  for (let i = 0; i < na; i++) for (let j = 0; j < na; j++){ if ((i === 0 && j === 0) || (i === 0 && j === na - 1) || (i === na - 1 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ap[i] + dx, ap[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1); }
  const fmt = mask => { const d = (0 << 3) | mask; let r = d; for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537); const b = ((d << 10) | r) ^ 0x5412, bit = i => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i)); set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(i)); set(8, n - 8, 1); };
  fmt(0);
  if (v >= 7){ let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25); const b = (v << 12) | r;
    for (let i = 0; i < 18; i++){ const on = (b >>> i) & 1, a = n - 11 + i % 3, c = Math.floor(i / 3); set(a, c, on); set(c, a, on); } }
  // 放数据：从右下角两列一组蛇形往上走
  for (let i = 0, right = n - 1; right >= 1; right -= 2){ if (right === 6) right = 5;
    for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++){ const x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - vert : vert;
      if (!F[y][x] && i < cw.length * 8){ M[y][x] = (cw[i >>> 3] >>> (7 - (i & 7))) & 1; i++; } } }
  // 八种掩码挑罚分最低的
  let best = null, bestP = Infinity;
  for (let m = 0; m < 8; m++){ const T = M.map(r => r.slice());
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!F[y][x] && MASK[m](x, y)) T[y][x] ^= 1;
    const keep = M.slice(); for (let y = 0; y < n; y++) M[y] = T[y]; fmt(m); const p = penalty(M, n);
    if (p < bestP){ bestP = p; best = M.map(r => r.slice()); } for (let y = 0; y < n; y++) M[y] = keep[y]; }
  return { size: n, version: v, rows: best };
}
function penalty(M, n){ let p = 0, dark = 0;
  for (let pass = 0; pass < 2; pass++) for (let a = 0; a < n; a++){ let run = 1, s = '';
    for (let b = 0; b < n; b++){ const c = pass ? M[b][a] : M[a][b]; s += c; if (!pass) dark += c;
      if (b && c === (pass ? M[b - 1][a] : M[a][b - 1])){ run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; }
    for (const pat of ['10111010000', '00001011101']){ let i = -1; while ((i = s.indexOf(pat, i + 1)) >= 0) p += 40; } }
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++){ const c = M[y][x]; if (c === M[y][x + 1] && c === M[y + 1][x] && c === M[y + 1][x + 1]) p += 3; }
  return p + (Math.ceil(Math.abs(dark * 20 - n * n * 10) / (n * n)) - 1) * 10; }

// 画到 canvas 上：四周留 3 格白边
function draw(g, text, x, y, w, fg = '#1d1d1f', bg = '#ffffff'){
  const q = make(text); if (!q) return false; const pad = 3, s = w / (q.size + pad * 2);
  g.save(); g.fillStyle = bg; g.fillRect(x, y, w, w); g.fillStyle = fg;
  for (let r = 0; r < q.size; r++) for (let c = 0; c < q.size; c++) if (q.rows[r][c]) g.fillRect(Math.floor(x + (c + pad) * s), Math.floor(y + (r + pad) * s), Math.ceil(s), Math.ceil(s));
  g.restore(); return true; }

window.QR = { make, draw };
})();
