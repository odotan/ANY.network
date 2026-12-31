// Sums and units, worked out by our own small reader (never by running text as code).
// Used by search, the calculator and the terminal.
const FN = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, ln: Math.log, log: Math.log10, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, exp: Math.exp };
const NUM = { pi: Math.PI, 'π': Math.PI, e: Math.E, tau: Math.PI * 2 };

export function calc(text, { degrees = false } = {}) {
  const s = text.toLowerCase().replace(/(\d),(?=\d{3}\b)/g, '$1').replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/√/g, 'sqrt').replace(/²/g, '^2').replace(/³/g, '^3');
  const tok = s.match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-zπ]+|\*\*|[-+*/^%()!]/g) || [];
  if (tok.join('') !== s.replace(/\s+/g, '')) throw new Error('I can’t read that');
  let i = 0;
  const peek = () => tok[i], eat = t => tok[i] === t && ++i;
  const sum = () => { let v = term(); for (;;) { if (eat('+')) v = pct(v, 1); else if (eat('-')) v = pct(v, -1); else return v; } };
  // 200 + 10% means 220, the way people say it
  const pct = (v, sign) => { const from = i, r = term(); return tok[i - 1] === '%' && i - from === 2 ? v + sign * v * r : v + sign * r; };
  const term = () => { let v = unary(); for (;;) { if (eat('*')) v *= unary(); else if (eat('/')) v /= unary(); else if (peek() && /^[(a-zπ]/.test(peek()) ) v *= unary(); else return v; } };
  const unary = () => eat('-') ? -unary() : eat('+') ? unary() : power();
  const power = () => { const v = post(); return eat('^') || eat('**') ? v ** unary() : v; };
  const post = () => { let v = atom(); for (;;) { if (peek() === '%' && !/^[\d(a-zπ]/.test(tok[i + 1] || '')) { i++; v /= 100; } else if (eat('%')) v %= unary(); else if (eat('!')) { let f = 1; for (let n = 2; n <= Math.min(v, 170); n++) f *= n; v = f; } else return v; } };
  const atom = () => {
    const t = tok[i++];
    if (t === '(') { const v = sum(); if (!eat(')') && i < tok.length) throw new Error('A bracket is missing'); return v; }
    if (t in FN) { const arg = peek() === '(' ? atom() : unary(); return FN[t](degrees && /^(sin|cos|tan)$/.test(t) ? arg * Math.PI / 180 : arg) * (degrees && /^a(sin|cos|tan)$/.test(t) ? 180 / Math.PI : 1); }
    if (t in NUM) return NUM[t];
    const n = Number(t); if (!t || Number.isNaN(n)) throw new Error('Something is missing'); return n;
  };
  const v = sum(); if (i < tok.length) throw new Error('I can’t read that'); return v;
}
export function show(n) {
  if (!Number.isFinite(n)) return Number.isNaN(n) ? 'Not a number' : n > 0 ? '∞' : '-∞';
  const r = Number(n.toPrecision(12)); return Math.abs(r) >= 1e15 || (r && Math.abs(r) < 1e-9) ? r.toExponential(6).replace(/\.?0+e/, 'e') : r.toLocaleString('en', { maximumFractionDigits: 10 });
}
const UNITS = [
  { mm: .001, cm: .01, m: 1, km: 1000, in: .0254, inch: .0254, inches: .0254, ft: .3048, feet: .3048, foot: .3048, yd: .9144, yards: .9144, mi: 1609.344, mile: 1609.344, miles: 1609.344 },
  { mg: 1e-6, g: .001, gram: .001, grams: .001, kg: 1, t: 1000, oz: .028349523125, lb: .45359237, lbs: .45359237, pounds: .45359237 },
  { ml: .001, cl: .01, dl: .1, l: 1, liter: 1, liters: 1, tsp: .00492892159, tbsp: .0147867648, cup: .2365882365, cups: .2365882365, pint: .473176473, gal: 3.785411784, gallons: 3.785411784 },
  { sec: 1, s: 1, min: 60, minutes: 60, h: 3600, hour: 3600, hours: 3600, day: 86400, days: 86400, week: 604800, weeks: 604800 },
  { b: 1, kb: 1e3, mb: 1e6, gb: 1e9, tb: 1e12 },
  { kmh: 1, 'km/h': 1, mph: 1.609344, knots: 1.852 },
];
/** '5 km in miles' gives '3.1069 miles'. */
export function convert(text) {
  const m = /^\s*(-?[\d.,]+)\s*°?\s*([a-z/]+)\s+(?:in|to|as|=)\s+°?\s*([a-z/]+)\s*$/i.exec(text); if (!m) return null;
  const n = Number(m[1].replace(/,/g, '')), a = m[2].toLowerCase(), b = m[3].toLowerCase();
  const T = { c: x => x, celsius: x => x, f: x => (x - 32) / 1.8, fahrenheit: x => (x - 32) / 1.8, k: x => x - 273.15 }, B = { c: x => x, celsius: x => x, f: x => x * 1.8 + 32, fahrenheit: x => x * 1.8 + 32, k: x => x + 273.15 };
  if (a in T && b in B) return `${show(+B[b](T[a](n)).toFixed(2))} °${b[0].toUpperCase()}`;
  const u = UNITS.find(t => a in t && b in t); return u ? `${show(+(n * u[a] / u[b]).toPrecision(6))} ${b}` : null;
}
/** A sum or a unit question gives its answer; anything else gives null. */
export function answer(text) {
  const u = convert(text); if (u) return u;
  if (!/\d/.test(text) || !/[-+*/^%×÷!²³√]|sqrt|sin|cos|tan|log|ln/i.test(text)) return null;
  try { const v = calc(text.replace(/=\s*$/, '')); return Number.isFinite(v) ? show(v) : null; } catch { return null; }
}
