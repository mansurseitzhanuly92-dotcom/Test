/* Расчётное ядро симулятора ICP-OES. Без DOM: работает и в браузере, и в Node.
 *
 * Это учебная полуколичественная модель, а не заводская характеристика прибора:
 *  - баланс атом/ион считается по Саха, заселённость уровней по Больцману;
 *  - чувствительности, пределы обнаружения, вклады наложений и коэффициенты
 *    матричных эффектов заданы по порядку величины (таблицы LINES и K ниже).
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Model = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const KB = 8.617e-5; // эВ/К

  // ip: потенциал ионизации, эВ; m: атомная масса
  const ELEMENTS = {
    Al: [5.99, 27], As: [9.79, 74.9], B: [8.30, 10.8], Ba: [5.21, 137.3], Ca: [6.11, 40.1],
    Cd: [8.99, 112.4], Co: [7.88, 58.9], Cr: [6.77, 52], Cu: [7.73, 63.5], Fe: [7.90, 55.8],
    K: [4.34, 39.1], Li: [5.39, 6.9], Mg: [7.65, 24.3], Mn: [7.43, 54.9], Mo: [7.09, 95.9],
    Na: [5.14, 23], Ni: [7.64, 58.7], P: [10.49, 31], Pb: [7.42, 207.2], S: [10.36, 32.1],
    Se: [9.75, 79], Ti: [6.83, 47.9], Zn: [9.39, 65.4], Y: [6.22, 88.9], Sc: [6.56, 45]
  };

  // [элемент, λ нм, форма, Eвозб эВ, ПО мкг/л (аксиально), линейность мг/л (аксиально), верхний стандарт мг/л, соседи]
  // соседи: [элемент, смещение пм, высота пика в эквиваленте мг/л аналита на 1 мг/л помехи]
  const RAW = [
    ['Al', 167.019, 'II', 7.42, 0.3, 5, 1, []],
    ['Al', 308.215, 'I', 4.02, 5, 300, 100, []],
    ['Al', 396.152, 'I', 3.14, 0.8, 50, 10, []],
    ['As', 188.980, 'I', 6.56, 2, 100, 1, []],
    ['As', 193.696, 'I', 6.40, 3, 100, 1, [['Fe', -33, 2e-4]]],
    ['B', 208.956, 'I', 5.93, 1.5, 100, 1, [['Mo', -4, 0.04]]],
    ['B', 249.772, 'I', 4.96, 0.5, 50, 1, [['Fe', 10, 1.5e-3]]],
    ['Ba', 455.403, 'II', 2.72, 0.04, 5, 1, []],
    ['Ca', 317.933, 'II', 7.05, 1.5, 150, 100, []],
    ['Ca', 396.847, 'II', 3.12, 0.02, 3, 100, []],
    ['Cd', 214.439, 'II', 5.78, 0.15, 20, 1, [['Fe', 6, 2e-5]]],
    ['Cd', 226.502, 'II', 5.47, 0.2, 20, 1, [['Fe', 3, 3e-5]]],
    ['Cd', 228.802, 'I', 5.42, 0.2, 20, 1, [['As', 10, 0.033]]],
    ['Co', 228.615, 'II', 5.84, 0.4, 50, 1, [['Ti', 3, 2e-3]]],
    ['Cr', 205.560, 'II', 6.03, 0.3, 50, 1, []],
    ['Cr', 267.716, 'II', 6.18, 0.3, 50, 1, []],
    ['Cu', 324.754, 'I', 3.82, 0.4, 40, 1, []],
    ['Cu', 327.395, 'I', 3.79, 0.6, 50, 1, []],
    ['Fe', 238.204, 'II', 5.20, 0.3, 50, 10, []],
    ['Fe', 259.940, 'II', 4.77, 0.3, 50, 10, []],
    ['Fe', 273.955, 'II', 5.51, 1, 500, 100, []],
    ['K', 766.491, 'I', 1.62, 5, 80, 10, []],
    ['Li', 670.783, 'I', 1.85, 0.1, 5, 1, []],
    ['Mg', 279.553, 'II', 4.43, 0.02, 3, 10, []],
    ['Mg', 285.213, 'I', 4.35, 0.1, 60, 10, []],
    ['Mn', 257.610, 'II', 4.81, 0.05, 20, 1, []],
    ['Mo', 202.032, 'II', 6.13, 0.5, 50, 1, []],
    ['Na', 568.820, 'I', 4.28, 40, 2000, 500, []],
    ['Na', 589.592, 'I', 2.10, 0.5, 40, 10, []],
    ['Ni', 231.604, 'II', 6.39, 0.6, 50, 1, []],
    ['P', 177.434, 'I', 6.99, 4, 300, 10, [['Cu', -7, 0.3]]],
    ['P', 178.222, 'I', 6.95, 5, 300, 10, []],
    ['P', 213.618, 'I', 7.21, 4, 300, 10, [['Cu', -20, 6]]],
    ['Pb', 220.353, 'II', 7.37, 1, 100, 1, [['Fe', -7, 3e-5], ['Al', 114, 2e-3]]],
    ['S', 181.972, 'I', 6.86, 5, 300, 50, []],
    ['Se', 196.026, 'I', 6.32, 3, 100, 1, [['Fe', 35, 1e-3]]],
    ['Ti', 334.941, 'II', 3.75, 0.2, 30, 1, []],
    ['Zn', 202.548, 'II', 6.12, 0.2, 30, 1, [['Cu', 0, 1e-3], ['Mg', 34, 0.08]]],
    ['Zn', 206.200, 'II', 6.01, 0.4, 50, 1, [['Cr', -42, 0.05]]],
    ['Zn', 213.857, 'I', 5.80, 0.15, 10, 1, [['Ni', 1, 5e-3], ['Cu', -4, 2e-3]]],
    ['Sc', 361.383, 'II', 3.45, 0.1, 50, 1, []],
    ['Y', 371.029, 'II', 3.52, 0.1, 50, 1, []]
  ];
  const LINES = {};
  for (const [el, wl, st, exc, dl, lin, top, near] of RAW) {
    const id = el + ' ' + wl.toFixed(3);
    LINES[id] = { id, el, wl, st, exc, dl, lin, top, near, sens: 22 / (dl / 1000), fwhm: 0.035 * wl };
  }
  const IS_LINES = { none: null, Y: 'Y 371.029', Sc: 'Sc 361.383' };

  // Составы: мг/л в растворе, который попал бы в прибор без разбавления
  const MATRICES = {
    water: {
      name: 'Питьевая вода', acid: 2, extra: 0.25, organic: 0, hf: false,
      c: { Ca: 60, Mg: 15, Na: 20, K: 3, S: 20, Fe: 0.1, Al: 0.05, Mn: 0.05, Cu: 0.1, Zn: 0.2, Pb: 0.02, Cd: 0.01, As: 0.05, B: 0.3, Ba: 0.05, P: 0.2, Li: 0.02, Se: 0.05, Ni: 0.02, Cr: 0.02 }
    },
    mineral: {
      name: 'Минеральная вода (натриевая)', acid: 2, extra: 4, organic: 0, hf: false,
      c: { Na: 1500, Ca: 120, Mg: 60, K: 8, S: 100, Fe: 0.2, Li: 0.5, B: 2, Ba: 0.1, Mn: 0.05, Zn: 0.05, Cu: 0.05, P: 0.2 }
    },
    soil: {
      name: 'Почва, кислотное разложение', acid: 5, extra: 2, organic: 0, hf: false,
      c: { Al: 400, Fe: 300, Ca: 150, Mg: 80, K: 60, Na: 10, Ti: 30, Mn: 6, P: 8, S: 5, Zn: 0.8, Cu: 0.3, Pb: 0.2, Cd: 0.02, As: 0.1, Cr: 0.5, Ni: 0.4, Co: 0.1, B: 0.2, Ba: 2, Mo: 0.05 }
    },
    sea: {
      name: 'Морская вода с добавкой металлов', acid: 2, extra: 17, organic: 0, hf: false,
      c: { Na: 10800, Mg: 1290, Ca: 410, K: 390, S: 900, B: 4.5, Li: 0.2, Mn: 0.5, Cu: 0.5, Zn: 0.5, Pb: 0.5, Cd: 0.5, Ni: 0.5, Cr: 0.5, Co: 0.5, Fe: 0.5, As: 0.5 }
    },
    steel: {
      name: 'Легированная сталь, раствор', acid: 5, extra: 6, organic: 0, hf: true,
      c: { Fe: 5000, Cr: 900, Ni: 500, Mn: 75, Mo: 100, Cu: 10, Co: 5, P: 1.5, S: 0.8, Ti: 1, Al: 2, B: 0.1, As: 0.5 }
    },
    copper: {
      name: 'Медный сплав, раствор', acid: 5, extra: 5, organic: 0, hf: false,
      c: { Cu: 2000, Zn: 200, P: 4, Fe: 30, Ni: 50, Pb: 10, As: 5, Cd: 0.5, Mn: 1, Al: 5 }
    },
    oil: {
      name: 'Масло, разбавленное ксилолом', acid: 0, extra: 0, organic: 1, hf: false,
      c: { Ca: 30, Zn: 12, P: 10, Mg: 5, S: 80, Fe: 2, Cu: 0.5, Al: 0.5, Pb: 0.5, Cr: 0.2, Na: 1, B: 1, Ba: 0.2, Ni: 0.2, Mo: 1 }
    }
  };

  const DEFAULTS = {
    matrix: 'soil', conc: null, dilution: 1, acidStd: 5,
    pump: 12, fastPump: true, neb: 'concentric', chamber: 'double', inert: false, clog: 0,
    rf: 1200, plasmaFlow: 12, auxFlow: 1.0, nebFlow: 0.7, height: 8, view: 'svdv',
    line: 'Pb 220.353', bg: 'fitted', bgL: -30, bgR: 30, corr: 'none',
    calTop: {}, fit: 'linear', is: 'none', cs: 0, match: false, blank: 0,
    uptake: 20, stab: 15, read: 10, reps: 3, rinse: 30, prev: 0,
    warmup: 30, purge: 240
  };
  const SVDV_SPLIT = 500; // нм: граница раздела светового потока, принятая в модели

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function baseConc(p) { return p.conc || MATRICES[p.matrix].c; }

  /* ---------- Растворы ---------- */
  function eieMillimolar(c) {
    let x = 0;
    for (const [el, w] of [['Na', 1], ['K', 1], ['Li', 1], ['Ca', 0.5], ['Ba', 0.5], ['Al', 0.2], ['Mg', 0.2]]) x += w * (c[el] || 0) / ELEMENTS[el][1];
    return x;
  }
  function sampleSolution(p) {
    const m = MATRICES[p.matrix], c = {}, src = baseConc(p);
    let sum = 0;
    for (const el in src) { c[el] = src[el] / p.dilution; sum += c[el]; }
    return {
      c, tds: sum * 1.3 / 1000 + m.extra / p.dilution,
      acid: p.acidStd + (m.acid - p.acidStd) / p.dilution,
      // органику разбавляют тем же растворителем, поэтому доля органики не падает
      organic: m.organic, eie: eieMillimolar(c)
    };
  }
  function standardSolution(p, el, conc) {
    const s = sampleSolution(p);
    if (p.match) return { c: { [el]: conc }, tds: s.tds, acid: s.acid, organic: s.organic, eie: s.eie };
    return { c: { [el]: conc }, tds: conc * 1.3 / 1000, acid: p.acidStd, organic: s.organic, eie: eieMillimolar({ [el]: conc }) };
  }

  /* ---------- Ввод пробы ---------- */
  const uptakeRate = p => 0.08 * p.pump;                 // мл/мин
  const deadVolume = 0.9;                                 // мл, линия от пробы до распылителя
  const deliveryTime = p => 60 * deadVolume / (p.fastPump ? Math.max(4, uptakeRate(p)) : uptakeRate(p));
  const tauWash = (p, el) => (p.chamber === 'double' ? 4 : 2.8) * (el === 'B' || el === 'Mo' ? 2 : 1);

  function transport(sol, p, fix) {
    const q = uptakeRate(p);
    const load = Math.pow(q / 0.96, 0.35);
    const neb = Math.pow(p.nebFlow / 0.7, 0.9) / (1 + Math.max(0, p.nebFlow - 0.9) * 1.2);
    const type = p.neb === 'vgroove' ? 0.8 : 1;
    const cham = p.chamber === 'single' ? 1.35 : 1;
    const visc = fix.phys ? 1 : Math.exp(-0.008 * sol.tds - 0.014 * (sol.acid - 2));
    return load * neb * type * cham * visc * (1 + 0.5 * sol.organic);
  }

  /* ---------- Плазма ---------- */
  function plasma(sol, p, fix) {
    const kw = p.rf / 1000, q = uptakeRate(p), wet = p.chamber === 'single' ? 1.35 : 1;
    const tds = fix.phys ? 0 : sol.tds;
    const Tpk = 6800 + 1800 * (kw - 1.2) - 1300 * (p.nebFlow - 0.7) - 6 * tds - 500 * sol.organic - 70 * (q * wet - 0.96);
    const hpk = clamp(8 + 10 * (p.nebFlow - 0.7) - 7 * (kw - 1.2), 3, 16);
    return { Tpk, hpk, eie: fix.eie ? 0 : sol.eie };
  }
  const tempAt = (pl, h) => pl.Tpk * (1 - (h < pl.hpk ? 0.0022 : 0.0007) * (h - pl.hpk) ** 2);

  function emissivity(line, T, neMul) {
    const ip = ELEMENTS[line.el][0], Ti = T + 700;
    const ne = 1e15 * Math.exp((T - 6800) / 2500) * neMul;
    const r = 4.83e15 * Math.pow(Ti, 1.5) / ne * Math.exp(-ip / (KB * Ti));
    return (line.st === 'II' ? r / (1 + r) : 1 / (1 + r)) * Math.exp(-line.exc / (KB * T));
  }
  // Щелочные металлы и буфер Cs насыщают плазму электронами; эффект сильнее в аксиальном обзоре
  const neBoost = (pl, p, axial) => { const x = pl.eie + p.cs / 132.9; return 1 + (axial ? 0.25 : 0.05) * x / (x + 10); };
  const density = (h, p) => Math.exp(-h / 14) * Math.pow(0.7 / p.nebFlow, 0.5);

  function zoneSignal(line, pl, p, axial, height) {
    const nm = neBoost(pl, p, axial);
    if (!axial) return density(height, p) * emissivity(line, tempAt(pl, height), nm);
    let s = 0; // хвост плазмы срезан охлаждаемым конусом, поэтому интеграл до 18 мм
    for (let h = 6; h <= 18; h += 2) s += density(h, p) * emissivity(line, tempAt(pl, h), nm);
    return s;
  }
  const NOM = { nebFlow: 0.7, cs: 0 }, NOMPL = { Tpk: 6800, hpk: 8, eie: 0 }, nomCache = {};
  function relSignal(line, pl, p, axial, height) {
    const k = line.id + axial;
    nomCache[k] = nomCache[k] || zoneSignal(line, NOMPL, NOM, axial, 8);
    return zoneSignal(line, pl, p, axial, height) / nomCache[k] * (axial ? 1 : 0.12);
  }
  function isAxial(line, p) {
    if (p.view === 'axial') return true;
    if (p.view === 'radial') return false;
    return line.wl < SVDV_SPLIT;
  }

  /* ---------- Дрейф: прогрев и продувка ---------- */
  const ELAPSED = 30; // мин между градуировкой и пробой
  function gain(line, p, late, fix) {
    const dt = late && !fix.drift ? ELAPSED : 0;
    let g = 1 - 0.12 * Math.exp(-(p.warmup + dt) / 12);
    if (line.wl < 190) g *= 1 - 0.9 * Math.exp(-(p.purge + dt) / 45) * clamp((195 - line.wl) / 15, 0.3, 1);
    return g;
  }

  /* ---------- Спектр ---------- */
  // псевдо-Фойгт: 94 % Гаусс + 6 % Лоренц
  function shape(d, w) { const u = (d / w) ** 2; return 0.94 * Math.exp(-2.7726 * u) + 0.06 / (1 + 4 * u); }

  function optics(line, sol, p, late, fix) {
    const axial = isAxial(line, p), pl = plasma(sol, p, fix);
    const clogF = late && !fix.phys ? 1 - p.clog / 100 : 1;
    const g = gain(line, p, late, fix) * transport(sol, p, fix) * clogF;
    return { axial, pl, g, rel: relSignal(line, pl, p, axial, p.height) };
  }
  // Составляющие сигнала, имп/с. c: концентрации с учётом неполной подачи и памяти
  function components(line, sol, c, p, late, fix) {
    const o = optics(line, sol, p, late, fix);
    const satur = line.lin * 15 * (o.axial ? 1 : 10);
    const x = c[line.el] || 0;
    const analyte = line.sens * o.rel * o.g * (fix.lin ? x : x / (1 + x / satur));
    const near = fix.spec ? [] : line.near.filter(n => c[n[0]] > 0)
      .map(n => ({ el: n[0], d: n[1], h: line.sens * n[2] * c[n[0]] * o.rel * o.g }));
    const contF = o.axial ? 1 : 0.15;
    const plasmaBg = 400 * contF * Math.exp((o.pl.Tpk - 6800) / 1200);
    // рекомбинационный континуум Al ниже 230 нм, рассеянный свет Ca возле 396 нм, общий солевой фон
    let cont = plasmaBg, slope = 0;
    if (line.wl < 230) { const a = 1.2 * (c.Al || 0) * o.g * contF; cont += a; slope += a * 0.006; }
    if (Math.abs(line.wl - 396.15) < 0.3) { const a = 2.5 * (c.Ca || 0) * o.g * contF; cont += a; slope += a * 0.004; }
    cont += 6 * sol.tds * o.g * contF;
    return { analyte, near, cont, slope, axial: o.axial, pl: o.pl };
  }
  const specAt = (k, line, d) => k.cont + k.slope * d + k.analyte * shape(d, line.fwhm) + k.near.reduce((s, n) => s + n.h * shape(d - n.d, line.fwhm), 0);

  function bgEstimate(k, line, p, fix) {
    const mode = fix.bg ? 'fitted' : p.bg;
    if (mode === 'none') return 0;
    if (mode === 'fitted') return k.cont;
    const L = specAt(k, line, p.bgL), R = specAt(k, line, p.bgR);
    if (mode === 'left') return L;
    if (mode === 'right') return R;
    return L + (R - L) * (0 - p.bgL) / (p.bgR - p.bgL);
  }
  function net(k, line, p, fix) {
    const left = p.corr === 'fact' ? 0.02 : p.corr === 'iec' ? 0.04 : 1;
    const kk = left === 1 ? k : { ...k, near: k.near.map(n => ({ ...n, h: n.h * left })) };
    let near = kk.near;
    // подгонка фона разделяет только те соседние линии, что видны отдельно от аналита
    if ((fix.bg ? 'fitted' : p.bg) === 'fitted') near = near.map(n => Math.abs(n.d) > 1.2 * line.fwhm ? { ...n, h: n.h * 0.05 } : n);
    return specAt({ ...kk, near }, line, 0) - bgEstimate(kk, line, p, fix);
  }

  /* ---------- Время ---------- */
  // доля новой пробы и остатка предыдущей в плазме в момент t (с) от начала подачи
  function mixAt(p, el, t) {
    const tau = tauWash(p, el), td = deliveryTime(p), a = t - td;
    const tail = x => x <= 0 ? 1 : 0.985 * Math.exp(-x / tau) + 0.015 * Math.exp(-x / 25);
    return { fresh: a <= 0 ? 0 : 1 - tail(a), old: tail(p.rinse + a) };
  }
  function meanMix(p, el) {
    const t0 = p.uptake + p.stab, T = p.read * p.reps; let f = 0, o = 0;
    for (let i = 0; i < 12; i++) { const m = mixAt(p, el, t0 + T * (i + 0.5) / 12); f += m.fresh / 12; o += m.old / 12; }
    return { fresh: f, old: o };
  }

  /* ---------- Измерение ---------- */
  function calTopFor(p, line) { return p.calTop[line.id] || line.top; }

  function readNet(line, p, sol, prev, late, fix, mixes) {
    const c = {};
    for (const el of new Set([...Object.keys(sol.c), ...Object.keys(prev)])) {
      const m = mixes[el] || (mixes[el] = meanMix(p, el));
      c[el] = (sol.c[el] || 0) * m.fresh + (fix.carry ? 0 : (prev[el] || 0) * m.old);
    }
    const k = components(line, sol, c, p, late, fix);
    let y = net(k, line, p, fix), ratio = 1;
    const isId = IS_LINES[p.is];
    if (isId && line.id !== isId) {
      const il = LINES[isId], o = optics(il, sol, p, late, fix), m = mixes[il.el] || (mixes[il.el] = meanMix(p, il.el));
      ratio = o.rel * o.g * m.fresh;
      y = ratio > 1e-4 ? y / ratio : 0;
    }
    return { y, k, ratio };
  }

  function measure(p, lineId, fix) {
    fix = fix || {};
    const line = LINES[lineId || p.line], top = calTopFor(p, line), mixes = {};
    const pts = [];
    let prev = {};
    const dirty = fix.blank ? 0 : p.blank;
    for (const f of [0, 0.1, 0.5, 1]) {
      const conc = f === 0 ? dirty : f * top, s = standardSolution(p, line.el, conc);
      if (f === 0) { s.tds = p.match ? s.tds : 0; }
      const r = readNet(line, p, s, prev, false, fix, mixes);
      pts.push({ c: f * top, raw: r.y });
      prev = s.c;
    }
    const y0 = pts[0].raw;
    pts.forEach(q => { q.y = q.raw - y0; });
    const std = pts.slice(1);
    let S, k2 = 0;
    if (p.fit === 'rational' && std.every(q => q.y > 0)) {
      // c/y = 1/S + (k/S)·c
      const n = std.length, sx = std.reduce((a, q) => a + q.c, 0), sy = std.reduce((a, q) => a + q.c / q.y, 0);
      const sxx = std.reduce((a, q) => a + q.c * q.c, 0), sxy = std.reduce((a, q) => a + q.c * q.c / q.y, 0);
      const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
      S = 1 / a; k2 = b / a;
    } else S = std.reduce((a, q) => a + q.c * q.y, 0) / std.reduce((a, q) => a + q.c * q.c, 0);

    const sol = sampleSolution(p), src = baseConc(p);
    const prevS = p.prev > 0 ? { [line.el]: p.prev } : {};
    const r = readNet(line, p, sol, prevS, true, fix, mixes);
    const y = r.y - y0;
    const den = S - k2 * y;
    const inst = S > 0 && den > 0 ? y / den : NaN;
    const found = inst * p.dilution, truth = src[line.el] || 0;

    // шум: дробовой, мерцание плазмы, пульсации насоса, нестабильность во время считывания
    const gross = specAt(r.k, line, 0), sens = line.sens * optics(line, sol, p, true, fix).rel * optics(line, sol, p, true, fix).g;
    const pulse = 0.004 + 0.01 * Math.max(0, (8 - p.pump) / 8) + (sol.organic ? 0.004 : 0);
    const bgNow = r.k.cont, repSd = I => Math.sqrt(I / p.read + (pulse * I) ** 2);
    const m1 = mixAt(p, line.el, p.uptake + p.stab + p.read / 2), mN = mixAt(p, line.el, p.uptake + p.stab + p.read * (p.reps - 0.5));
    const ramp = mN.fresh > 0 ? Math.abs(mN.fresh - m1.fresh) / Math.max(mN.fresh, 0.01) / 2 : 1;
    const netCps = Math.max(Math.abs(gross - bgNow), 1e-9);
    const rsd = 100 * Math.sqrt((repSd(gross) / netCps) ** 2 + ramp ** 2);
    const lod = sens > 0 ? 3 * repSd(bgNow) / sens * p.dilution : Infinity;
    return {
      line, top, points: pts, S, k2, y, inst, found, truth, spectrum: r.k, isRatio: r.ratio,
      err: truth > 0 ? 100 * (found - truth) / truth : NaN, rsd, ramp, lod, loq: lod / 0.3, sol,
      fresh: (mixes[line.el] || meanMix(p, line.el)).fresh
    };
  }

  /* ---------- Диагностика ---------- */
  const CAUSES = [
    ['spec', 'Спектральное наложение'],
    ['bg', 'Коррекция фона'],
    ['eie', 'Легкоионизуемые элементы'],
    ['phys', 'Вязкость, соли, засорение'],
    ['lin', 'Нелинейность'],
    ['carry', 'Память от предыдущей пробы'],
    ['drift', 'Прогрев и продувка'],
    ['blank', 'Загрязнённая холостая']
  ];
  function diagnose(p) {
    const base = measure(p);
    return CAUSES.map(([id, name]) => {
      const m = measure(p, p.line, { [id]: true });
      return { id, name, delta: base.truth > 0 ? base.err - m.err : NaN };
    });
  }

  function mgRatio(p) {
    const pl = plasma(sampleSolution(p), p, {}), ax = p.view !== 'radial';
    const ii = LINES['Mg 279.553'], i = LINES['Mg 285.213'];
    return 10 * relSignal(ii, pl, p, ax, p.height) / relSignal(i, pl, p, ax, p.height);
  }

  // Состояние плазмы и предупреждения. level: stop, warn
  function alarms(p, m) {
    const out = [], s = sampleSolution(p), line = LINES[p.line];
    const add = (level, text, group) => out.push({ level, text, group });
    if (p.plasmaFlow < 9) add('stop', 'Плазменный поток ниже 9 л/мин: плазма не удерживается, горелка перегревается.', 'plasma');
    else if (p.plasmaFlow < 11 || (p.rf > 1350 && p.plasmaFlow < 12)) add('warn', 'Плазменный поток мал для этой мощности: горелка быстрее изнашивается.', 'plasma');
    if (s.organic && (p.rf < 1300 || p.nebFlow > 0.65)) add('stop', 'Органический растворитель гасит плазму: нужна мощность от 1300 Вт и распылительный поток не выше 0,65 л/мин.', 'plasma');
    if (s.organic && p.auxFlow < 1.2) add('warn', 'Мало вспомогательного газа для органики: на инжекторе и горелке оседает углерод.', 'plasma');
    if (s.organic && uptakeRate(p) > 1) add('warn', 'Для органики снизьте скорость насоса: паров растворителя слишком много.', 'intro');
    if (plasma(s, p, {}).Tpk < 6000) add('stop', 'Плазма перегружена аэрозолем и гаснет: поднимите мощность или снизьте распылительный поток.', 'plasma');
    if (p.auxFlow < 0.4) add('warn', 'Вспомогательный поток почти выключен: плазма садится на инжектор.', 'plasma');
    if (MATRICES[p.matrix].hf && !p.inert) add('warn', 'В растворе есть HF: стеклянный распылитель, камера и кварцевая горелка травятся. Нужна инертная система ввода.', 'intro');
    if (s.tds > 15 && p.neb === 'concentric') add('warn', `Солей ${s.tds.toFixed(0)} г/л: концентрический распылитель будет засоряться. Разбавьте пробу или поставьте V-образный.`, 'intro');
    if (line.wl < 190 && p.purge < 120) add('warn', `Линия ${line.wl.toFixed(0)} нм поглощается кислородом: продуйте полихроматор дольше, иначе сигнал будет расти.`, 'optics');
    if (p.warmup < 20) add('warn', 'Плазма не прогрета: чувствительность ещё растёт после градуировки.', 'plasma');
    if (m) {
      if (m.fresh < 0.02) add('stop', 'Считывание начато до того, как проба дошла до плазмы.', 'time');
      else if (m.ramp > 0.01) add('warn', 'Сигнал ещё не вышел на плато: реплики растут одна за другой.', 'time');
      if (m.inst > m.top * 1.05) add('warn', 'Проба выше верхнего стандарта: результат получен экстраполяцией.', 'cal');
      if (m.truth > 0 && m.truth < m.loq) add('warn', 'Содержание ниже предела определения: разброс больше самого результата.', 'line');
    }
    return out;
  }

  function argonPerSample(p) {
    const passes = p.view === 'vdv' ? 2 : 1;
    const sec = p.uptake + p.stab * passes + p.read * p.reps * passes + p.rinse;
    return { sec, litres: sec / 60 * (p.plasmaFlow + p.auxFlow + p.nebFlow + 1) };
  }

  /* ---------- Данные для графиков ---------- */
  function spectrumCurve(m, span, n) {
    const out = [];
    for (let i = 0; i <= n; i++) {
      const d = -span + 2 * span * i / n;
      out.push({ d, total: specAt(m.spectrum, m.line, d), analyte: m.spectrum.cont + m.spectrum.slope * d + m.spectrum.analyte * shape(d, m.line.fwhm) });
    }
    return out;
  }
  function plasmaState(p) { const pl = plasma(sampleSolution(p), p, {}); return { T: pl.Tpk, h: pl.hpk }; }
  const merge = o => ({ ...DEFAULTS, calTop: {}, ...o });

  return {
    ELEMENTS, LINES, MATRICES, DEFAULTS, IS_LINES, CAUSES, SVDV_SPLIT, merge, measure, diagnose, alarms, mgRatio, mixAt,
    deliveryTime, uptakeRate, sampleSolution, baseConc, isAxial, calTopFor, bgEstimate, spectrumCurve,
    argonPerSample, plasmaState, specAt
  };
});
