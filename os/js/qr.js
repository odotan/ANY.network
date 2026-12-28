// A code that a phone's camera reads: up to 106 letters, middle strength, in the smallest size that fits.
// After ISO/IEC 18004. qr(text) gives the squares as rows of true and false.
const SIZES = [[4, 32, 18, 2], [5, 43, 24, 2], [6, 27, 16, 4]];      // version, letters in a block, letters that mend it, blocks
const EXP = [], LOG = []; for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x << 1 ^ (x > 127 ? 285 : 0); }
const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
/** The letters that let a camera read past a smudge. */
function mend(data, n) {
  let by = [1]; for (let i = 0; i < n; i++) by = [...by, 0].map((v, k) => v ^ mul(by[k - 1] || 0, EXP[i]));
  const rest = [...data, ...Array(n).fill(0)]; for (let i = 0; i < data.length; i++) { const f = rest[i]; for (let k = 0; k <= n; k++) rest[i + k] ^= mul(by[k], f); } return rest.slice(-n);
}
const MASKS = [(r, c) => (r + c) % 2, r => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => r * c % 2 + r * c % 3, (r, c) => (r * c % 2 + r * c % 3) % 2, (r, c) => ((r + c) % 2 + r * c % 3) % 2];
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)], size = SIZES.find(([, d, , b]) => bytes.length + 2 <= d * b); if (!size) throw new Error('too long for a code');
  const [version, len, fix, blocks] = size, n = version * 4 + 17, room = len * blocks, bits = [], put = (v, k) => { for (let i = k - 1; i >= 0; i--) bits.push(v >> i & 1); };
  put(4, 4); put(bytes.length, 8); for (const b of bytes) put(b, 8); put(0, Math.min(4, room * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2)); for (let i = 0; data.length < room; i++) data.push(i % 2 ? 17 : 236);
  const parts = Array.from({ length: blocks }, (_, b) => data.slice(b * len, (b + 1) * len)), mends = parts.map(p => mend(p, fix)), all = [];
  for (let i = 0; i < len; i++) for (const p of parts) all.push(p[i]); for (let i = 0; i < fix; i++) for (const m of mends) all.push(m[i]);

  const cells = Array.from({ length: n }, () => Array(n).fill(null)), set = (r, c, v) => { if (r >= 0 && c >= 0 && r < n && c < n) cells[r][c] = !!v; };
  const corner = (r, c) => { for (let y = -1; y < 8; y++) for (let x = -1; x < 8; x++) { const far = Math.max(Math.abs(y - 3), Math.abs(x - 3)); set(r + y, c + x, far !== 2 && far < 4); } }; corner(0, 0); corner(0, n - 7); corner(n - 7, 0);
  for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) set(n - 7 + y, n - 7 + x, Math.max(Math.abs(y), Math.abs(x)) !== 1);
  for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  const about = (at, mask) => { let v = mask << 10; for (let i = 14; i >= 10; i--) if (v >> i & 1) v ^= 1335 << i - 10; v = (mask << 10 | v) ^ 21522;      // middle strength is 00
    for (let i = 0; i < 15; i++) { const on = v >> i & 1; at(i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, 8, on); at(8, i < 8 ? n - 1 - i : i < 9 ? 7 : 14 - i, on); } at(n - 8, 8, 1); }; about(set, 0);
  const free = cells.map(row => row.map(v => v === null)); let k = 0;
  for (let c = n - 1, up = true; c > 0; c -= 2, up = !up) { if (c === 6) c--; for (let i = 0; i < n; i++) for (const x of [c, c - 1]) { const r = up ? n - 1 - i : i; if (free[r][x]) { cells[r][x] = !!(all[k >> 3] >> 7 - k % 8 & 1); k++; } } }
  // Of the eight patterns that can lie over it, the one with the fewest lumps
  const lumps = m => { let bad = 0; for (const rows of [m, m[0].map((_, c) => m.map(r => r[c]))]) for (const row of rows) { const s = row.map(Number).join(''); for (const run of s.match(/0{5,}|1{5,}/g) || []) bad += run.length - 2; for (let i = 0; (i = s.indexOf('1011101', i)) >= 0; i++) if (/^0{4}/.test(s.slice(i + 7) + '0000') || /0{4}$/.test('0000' + s.slice(0, i))) bad += 40; }
    for (let r = 1; r < n; r++) for (let c = 1; c < n; c++) if (m[r][c] === m[r - 1][c] && m[r][c] === m[r][c - 1] && m[r][c] === m[r - 1][c - 1]) bad += 3; return bad + Math.floor(Math.abs(m.flat().filter(Boolean).length / n / n * 20 - 10)) * 10; };
  return MASKS.map((mask, i) => { const m = cells.map((row, r) => row.map((v, c) => free[r][c] && !mask(r, c) ? !v : v)); about((r, c, v) => { m[r][c] = !!v; }, i); return [lumps(m), m]; }).sort((a, b) => a[0] - b[0])[0][1];
}
/** The code as a drawing in the color of the words around it. */
export function qrPath(text) { const m = qr(text); let d = ''; m.forEach((row, r) => { for (let c = 0; c < m.length; c++) if (row[c]) { let w = 1; while (row[c + w]) w++; d += `M${c} ${r}h${w}v1h-${w}z`; c += w; } }); return { size: m.length, d }; }
