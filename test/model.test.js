const test = require('node:test'), assert = require('node:assert');
const M = require('../js/model.js'), CASES = require('../js/cases.js');
const solved = (p, g) => {
  const m = M.measure(p);
  return !M.alarms(p, m).some(a => a.level === 'stop') && Math.abs(m.err) <= g.err && m.rsd <= g.rsd;
};
const run = o => M.measure(M.merge(o));

for (const c of CASES) test('случай ' + c.id, () => {
  const p = M.merge(c.set), q = { ...p, ...c.fix };
  const a = M.measure(p), b = M.measure(q);
  console.log(c.id, a.err.toFixed(1), a.rsd.toFixed(1), '→', b.err.toFixed(1), b.rsd.toFixed(1));
  assert(!solved(p, c.goal), 'исходно не должен быть решён');
  assert(solved(q, c.goal), 'решение должно работать');
});
test('без источников ошибок результат равен истинному', () => {
  const all = Object.fromEntries(M.CAUSES.map(c => [c[0], true]));
  for (const line in M.LINES) {
    if (!(M.LINES[line].el in M.MATRICES.soil.c)) continue;
    const m = M.measure(M.merge({ line }), line, all);
    assert(Math.abs(m.err) < 1, line + ' ' + m.err);
  }
});
test('разбавление не устраняет наложение, но снижает матричный эффект', () => {
  const spec = d => run({ matrix: 'copper', line: 'P 177.434', match: true, dilution: d }).err;
  assert(spec(10) > 100);
  const mat = d => Math.abs(run({ matrix: 'sea', line: 'Mn 257.610', acidStd: 2, dilution: d }).err);
  assert(mat(10) < mat(1) / 3);
});
test('IEC и FACT убирают наложение', () => {
  for (const corr of ['iec', 'fact']) assert(Math.abs(run({ matrix: 'copper', line: 'P 177.434', match: true, corr }).err) < 25);
});
test('радиальный обзор слабее подвержен влиянию натрия', () => {
  const e = view => M.diagnose(M.merge({ matrix: 'mineral', line: 'K 766.491', view })).find(x => x.id === 'eie').delta;
  assert(e('radial') < e('axial') / 2);
});
test('рациональная градуировка исправляет кривизну', () => {
  const o = { matrix: 'water', line: 'Ca 396.847', match: true };
  assert(Math.abs(run({ ...o, fit: 'rational' }).err) < 3 && Math.abs(run(o).err) > 10);
});
test('рост мощности повышает робастность, рост распылительного потока снижает', () => {
  const r = o => M.mgRatio(M.merge({ matrix: 'water', ...o }));
  assert(r({ rf: 1400 }) > r({}) && r({ nebFlow: 0.9 }) < r({}));
});
test('все сочетания дают конечные числа', () => {
  for (const matrix in M.MATRICES) for (const line in M.LINES) for (const view of ['axial', 'radial', 'svdv', 'vdv'])
    for (const bg of ['none', 'left', 'both', 'fitted']) {
      const p = M.merge({ matrix, line, view, bg }), m = M.measure(p);
      assert(Number.isFinite(m.found), [matrix, line, view, bg].join());
      M.alarms(p, m); assert(Number.isFinite(M.mgRatio(p)));
    }
});
