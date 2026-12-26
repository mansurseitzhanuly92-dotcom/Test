{
  const M = Model, $ = id => document.getElementById(id), KEY = 'icp5900-v1';
  const nf = {};
  const F = (x, d) => (nf[d] = nf[d] || new Intl.NumberFormat('ru-RU', d === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: d, maximumFractionDigits: d })).format(x).replace('-', '−');
  const sig = x => !Number.isFinite(x) ? 'нет' : x === 0 ? '0' : new Intl.NumberFormat('ru-RU', { maximumSignificantDigits: Math.abs(x) >= 1000 ? 4 : 3 }).format(x).replace('-', '−');
  const pct = x => !Number.isFinite(x) ? '' : (x > 0 ? '+' : x < 0 ? '−' : '') + (Math.abs(x) >= 1000 ? 'более 1000' : F(Math.abs(x), 1)) + ' %';

  /* ---------- Описание панели управления ---------- */
  const R = (id, label, min, max, step, unit) => ({ t: 'r', id, label, min, max, step, unit });
  const S = (id, label, opts) => ({ t: 's', id, label, opts });
  const C = (id, label) => ({ t: 'c', id, label });
  const GROUPS = [
    { id: 'sample', name: 'Проба', risk: 'Состав матрицы решает, какие ошибки вас ждут. Соли и кислоты меняют подачу, основные элементы дают наложения.',
      items: [S('matrix', 'Матрица', Object.entries(M.MATRICES).map(([k, m]) => [k, m.name])), { t: 'comp' }, R('dilution', 'Разбавление', 1, 100, 1, 'раз'), R('prev', 'Предыдущая проба в очереди', 0, 500, 5, 'мг/л')] },
    { id: 'line', name: 'Линия и фон', risk: 'Соседняя линия или неверная точка фона дают ошибку, которой не видно по сходимости реплик.',
      items: [{ t: 'line' }, S('bg', 'Коррекция фона', [['fitted', 'Подгонка (Fitted)'], ['both', 'Две точки'], ['left', 'Точка слева'], ['right', 'Точка справа'], ['none', 'Выключена']]), R('bgL', 'Левая точка', -100, -5, 1, 'пм'), R('bgR', 'Правая точка', 5, 100, 1, 'пм'), S('corr', 'Поправка на наложение', [['none', 'Нет'], ['iec', 'IEC, межэлементная'], ['fact', 'FACT, разложение спектра']])] },
    { id: 'cal', name: 'Градуировка', risk: 'Стандарты должны вести себя в плазме так же, как проба.',
      items: [{ t: 'top' }, S('fit', 'Функция', [['linear', 'Линейная'], ['rational', 'Рациональная']]), S('is', 'Внутренний стандарт', [['none', 'Нет'], ['Y', 'Иттрий, Y 371,029'], ['Sc', 'Скандий, Sc 361,383']]), R('cs', 'Ионизационный буфер Cs', 0, 5000, 100, 'мг/л'), C('match', 'Стандарты на матрице пробы'), R('acidStd', 'Кислота в стандартах', 0, 10, 0.5, '%'), R('blank', 'Загрязнение холостой', 0, 0.5, 0.01, 'мг/л')] },
    { id: 'plasma', name: 'Плазма', risk: 'Холодная плазма слабо возбуждает ионные линии и сильнее откликается на матрицу.',
      items: [R('rf', 'Мощность', 700, 1500, 10, 'Вт'), R('nebFlow', 'Распылительный поток', 0.3, 1.3, 0.05, 'л/мин'), R('plasmaFlow', 'Плазменный поток', 8, 20, 0.5, 'л/мин'), R('auxFlow', 'Вспомогательный поток', 0, 2, 0.1, 'л/мин')] },
    { id: 'view', name: 'Обзор плазмы', risk: 'Аксиальный обзор чувствительнее, радиальный устойчивее к щелочным металлам и к большим содержаниям.',
      items: [S('view', 'Режим', [['svdv', 'SVDV, оба обзора сразу'], ['vdv', 'VDV, обзоры по очереди'], ['axial', 'Аксиальный'], ['radial', 'Радиальный']]), R('height', 'Высота радиального обзора', 0, 20, 1, 'мм')] },
    { id: 'intro', name: 'Ввод пробы', risk: 'Здесь теряется больше всего точности: вязкость, засорение, износ трубок.',
      items: [R('pump', 'Скорость насоса', 2, 40, 1, 'об/мин'), S('neb', 'Распылитель', [['concentric', 'Концентрический'], ['vgroove', 'V-образный, для солей']]), S('chamber', 'Распылительная камера', [['double', 'Двухпроходная'], ['single', 'Однопроходная']]), C('inert', 'Инертная система для HF'), R('clog', 'Засорение после градуировки', 0, 60, 5, '%')] },
    { id: 'time', name: 'Время измерения', risk: 'Считывать нужно на плато, а промывать до возврата к фону.',
      items: [C('fastPump', 'Быстрая подача и промывка'), R('uptake', 'Задержка подачи', 0, 90, 1, 'с'), R('stab', 'Стабилизация', 0, 60, 1, 'с'), R('read', 'Считывание реплики', 1, 30, 1, 'с'), R('reps', 'Реплики', 2, 5, 1, ''), R('rinse', 'Промывка', 0, 180, 5, 'с')] },
    { id: 'optics', name: 'Прогрев и продувка', risk: 'Ниже 190 нм кислород поглощает свет. Пока оптика продувается, чувствительность растёт.',
      items: [R('warmup', 'Плазма горит до градуировки', 0, 120, 5, 'мин'), R('purge', 'Продувка полихроматора', 0, 480, 5, 'мин')] }
  ];

  /* ---------- Состояние ---------- */
  let st = { p: M.merge({}), mode: 'free', shown: false, solved: [], open: ['sample', 'line'], sweep: 'nebFlow', metric: 'err' };
  let undo = [], paused = matchMedia('(prefers-reduced-motion: reduce)').matches, clock = 28, res = null;
  const theCase = () => CASES.find(c => c.id === st.mode);
  const snap = () => JSON.stringify({ p: st.p, mode: st.mode, shown: st.shown });
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* хранилище недоступно */ } }
  function remember() { undo.push(snap()); if (undo.length > 60) undo.shift(); $('undo').disabled = false; }
  function set(patch) { remember(); Object.assign(st.p, patch); refresh(); }

  /* ---------- Панель ---------- */
  const opts = o => o.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
  function item(i) {
    if (i.t === 'r') return `<label class="f"><span>${i.label}<output id="o-${i.id}"></output></span><input type="range" id="f-${i.id}" data-k="${i.id}" min="${i.min}" max="${i.max}" step="${i.step}"></label>`;
    if (i.t === 's') return `<label class="f"><span>${i.label}</span><select id="f-${i.id}" data-k="${i.id}">${opts(i.opts)}</select></label>`;
    if (i.t === 'c') return `<label class="c"><input type="checkbox" id="f-${i.id}" data-k="${i.id}">${i.label}</label>`;
    if (i.t === 'line') return `<label class="f"><span>Аналитическая линия</span><select id="f-line" data-k="line"></select></label>`;
    if (i.t === 'top') return `<label class="f"><span>Верхний стандарт, мг/л</span><input type="number" id="f-top" min="0.01" max="5000" step="any"></label>`;
    return `<div><h3>Состав раствора, мг/л</h3><div class="comp" id="comp"></div></div>`;
  }
  function buildControls() {
    $('controls').innerHTML = GROUPS.map(g => `<details class="grp" id="g-${g.id}"><summary>${g.name}</summary><div><p class="risk">${g.risk}</p>${g.items.map(item).join('')}</div></details>`).join('');
    $('controls').addEventListener('submit', e => e.preventDefault());
    GROUPS.forEach(g => {
      const d = $('g-' + g.id); d.open = st.open.includes(g.id);
      d.addEventListener('toggle', () => { st.open = GROUPS.map(x => x.id).filter(x => $('g-' + x).open); save(); });
    });
    let held = false; // одно перетаскивание ползунка = один шаг отмены
    $('controls').addEventListener('input', e => {
      const el = e.target, k = el.dataset.k;
      if (el.type === 'range') { if (!held) { remember(); held = true; } st.p[k] = +el.value; refresh(); }
    });
    $('controls').addEventListener('change', e => {
      const el = e.target, k = el.dataset.k;
      if (el.type === 'range') { held = false; return; }
      if (el.dataset.el) { const v = Math.max(0, +el.value || 0); set({ conc: { ...M.baseConc(st.p), [el.dataset.el]: v } }); return; }
      if (el.id === 'f-top') { const v = +el.value; if (v > 0) set({ calTop: { ...st.p.calTop, [st.p.line]: v } }); else refresh(); return; }
      if (k === 'matrix') {
        const c = M.MATRICES[el.value].c, el0 = M.LINES[st.p.line].el;
        set({ matrix: el.value, conc: null, line: el0 in c ? st.p.line : Object.values(M.LINES).find(l => l.el in c).id }); return;
      }
      set({ [k]: el.type === 'checkbox' ? el.checked : el.value });
    });
  }
  const units = {}; GROUPS.forEach(g => g.items.forEach(i => { if (i.t === 'r') units[i.id] = i; }));
  const lineName = l => `${l.el} ${l.st} ${F(l.wl, 3)}`;
  let compKey = '';
  function syncControls() {
    const p = st.p, inCase = !!theCase();
    const conc = M.baseConc(p), els = Object.keys(M.MATRICES[p.matrix].c);
    const key = p.matrix;
    if (key !== compKey) {
      compKey = key;
      $('comp').innerHTML = els.map(e => `<label>${e}<input type="number" min="0" step="any" data-el="${e}" id="c-${e}"></label>`).join('');
      $('f-line').innerHTML = els.map(e => { const ls = Object.values(M.LINES).filter(l => l.el === e); return ls.length ? `<optgroup label="${e}">${ls.map(l => `<option value="${l.id}">${lineName(l)} нм</option>`).join('')}</optgroup>` : ''; }).join('');
    }
    els.forEach(e => { const i = $('c-' + e); if (document.activeElement !== i || +i.value !== conc[e]) i.value = conc[e]; i.disabled = inCase; });
    $('f-matrix').disabled = inCase; $('f-prev').disabled = inCase;
    for (const g of GROUPS) for (const i of g.items) {
      const el = i.id && $('f-' + i.id); if (!el) continue;
      if (i.t === 'c') el.checked = p[i.id]; else el.value = p[i.id];
      if (i.t === 'r') $('o-' + i.id).textContent = F(p[i.id]) + (i.unit ? ' ' + i.unit : '');
    }
    $('f-line').value = p.line; $('f-top').value = M.calTopFor(p, M.LINES[p.line]);
    $('f-bgL').disabled = !['both', 'left'].includes(p.bg); $('f-bgR').disabled = !['both', 'right'].includes(p.bg);
    $('f-acidStd').disabled = p.match; $('f-height').disabled = p.view === 'axial';
  }
  function openGroup(g) {
    Scene.focus(g); const d = $('g-' + g); d.open = true;
    d.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  }

  /* ---------- Случаи ---------- */
  function syncMode() {
    $('mode').innerHTML = `<option value="free">Свободная работа</option><optgroup label="Найдите ошибку">${CASES.map(c => `<option value="${c.id}">${st.solved.includes(c.id) ? '✓ ' : ''}${c.title}</option>`).join('')}</optgroup>`;
    $('mode').value = st.mode;
  }
  function setMode(id, keep) {
    if (!keep) remember();
    st.mode = id; st.shown = false; const c = theCase();
    st.p = M.merge(c ? c.set : {}); refresh(); syncMode();
  }
  function renderCase(ok) {
    const c = theCase(), box = $('case'); box.hidden = !c; if (!c) return;
    const next = CASES[(CASES.indexOf(c) + 1) % CASES.length];
    box.innerHTML = `<h2>${c.title}</h2><p>${c.brief} Добейтесь ошибки не больше ${c.goal.err} % и СКО не больше ${c.goal.rsd} %.</p>
      ${ok ? `<p class="stat good">✓ Случай решён. Решено ${st.solved.length} из ${CASES.length}.</p>` : ''}
      ${ok || st.shown ? `<p><b>Причина.</b> ${c.why}</p><p><b>Что делать.</b> ${c.steps}</p>` : ''}
      <div class="act">${ok || st.shown ? '' : '<button type="button" data-a="show">Показать разбор</button>'}<button type="button" data-a="again">Начать заново</button><button type="button" data-a="next">Следующий: ${next.title}</button></div>`;
    box.querySelectorAll('button').forEach(b => b.onclick = () => {
      if (b.dataset.a === 'show') { st.shown = true; refresh(); } else setMode(b.dataset.a === 'again' ? c.id : next.id);
    });
  }

  /* ---------- Результат ---------- */
  function renderResult() {
    const p = st.p, m = res.m, c = theCase(), stop = res.alarms.some(a => a.level === 'stop'), goal = c ? c.goal : { err: 5, rsd: 3 };
    const good = !stop && Math.abs(m.err) <= goal.err && m.rsd <= goal.rsd, open = !c || good || st.shown;
    if (c && good && !st.solved.includes(c.id)) { st.solved.push(c.id); syncMode(); }
    renderCase(good);
    $('vtitle').textContent = `${lineName(m.line)} нм, ${m.spectrum.axial ? 'аксиальный' : 'радиальный'} обзор`;
    $('found').innerHTML = stop ? 'Измерения нет' : `${sig(m.found)} <small>мг/л найдено</small>`;
    const v = $('verdict'); v.className = 'stat ' + (good ? 'good' : 'bad');
    v.textContent = stop ? 'Сначала устраните причину остановки.' : !(m.truth > 0) ? 'Элемента в пробе нет: всё найденное является ошибкой.'
      : good ? `✓ Верно: истинное ${sig(m.truth)} мг/л, ошибка ${pct(m.err)}`
        : Math.abs(m.err) <= goal.err ? `Среднее верное (${pct(m.err)}), но реплики расходятся.` : `Ошибка ${pct(m.err)}: истинное содержание ${sig(m.truth)} мг/л`;
    const ar = M.argonPerSample(p);
    $('facts').innerHTML = [['СКО реплик', stop ? '–' : F(m.rsd, 1) + ' %'], ['Предел обнаружения', stop ? '–' : sig(m.lod * 1000) + ' мкг/л'],
      ['Mg II/Mg I', stop ? '–' : F(res.mg, 1)], ['Время на пробу', F(ar.sec, 0) + ' с'], ['Аргон на пробу', F(ar.litres, 0) + ' л']]
      .map(([a, b]) => `<div>${a}<b>${b}</b></div>`).join('');
    const list = res.alarms.filter(a => a.level === 'stop' || open).slice();
    if (!stop && open && res.mg < 7) list.push({ level: 'warn', text: `Отношение Mg II/Mg I ниже 7: плазма неустойчива к матрице. Поднимите мощность или снизьте распылительный поток.` });
    $('alarms').innerHTML = list.map(a => `<li><b>${a.level === 'stop' ? 'Стоп' : 'Внимание'}</b><span>${a.text}</span></li>`).join('');
    const D = $('diag');
    if (stop) { D.innerHTML = '<h2>Откуда ошибка</h2><p class="note">Разбор появится, когда прибор сможет измерить пробу.</p>'; return; }
    if (!open) { D.innerHTML = '<h2>Откуда ошибка</h2><p class="note">В учебном случае разбор скрыт. Посмотрите на спектр, градуировку и сигнал во времени ниже, сравните линии в таблице и измените метод слева.</p>'; return; }
    const d = res.diag, mx = Math.max(10, ...d.map(x => Math.abs(x.delta) || 0));
    D.innerHTML = `<h2>Откуда ошибка</h2><p class="note">Насколько изменится результат из-за каждой причины, если остальные оставить как есть. Вклады не складываются в точную сумму.</p>
      <div class="bars">${d.map(x => `<div class="bar"><span>${x.name}</span><div><i class="${x.delta >= 0 ? 'p' : 'n'}" style="width:${(49 * Math.abs(x.delta || 0) / mx).toFixed(2)}%"></i></div><span>${Math.abs(x.delta) < 0.05 ? '0 %' : Math.abs(x.delta) >= 1000 ? (x.delta > 0 ? '>' : '<−') + '1000 %' : pct(x.delta)}</span></div>`).join('')}</div>`;
  }

  /* ---------- Графики ---------- */
  const SWEEPS = ['nebFlow', 'rf', 'height', 'dilution', 'pump', 'stab', 'rinse', 'cs', 'purge', 'clog', 'bgR'];
  const METRICS = { err: ['Ошибка, %', m => m.err], sens: ['Сигнал, имп/с', m => Math.max(0, m.spectrum.analyte)], lod: ['Предел обнаружения, мкг/л', m => m.lod * 1000], rsd: ['СКО, %', m => m.rsd] };
  function buildCharts() {
    const fig = (id, title, extra) => `<div class="fig"><h2>${title}</h2>${extra || ''}<div class="key" id="k-${id}"></div><svg id="s-${id}" role="img" aria-label="${title}"></svg><p class="note" id="n-${id}"></p></div>`;
    $('charts').innerHTML = fig('spec', 'Спектр возле линии') + fig('time', 'Сигнал во времени') + fig('cal', 'Градуировка')
      + fig('sweep', 'Что будет, если изменить настройку', `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><select id="sweepK" aria-label="Настройка">${SWEEPS.map(k => `<option value="${k}">${units[k].label}</option>`).join('')}</select><select id="sweepM" aria-label="Показатель">${Object.entries(METRICS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select></div>`);
    $('sweepK').onchange = e => { st.sweep = e.target.value; refresh(); };
    $('sweepM').onchange = e => { st.metric = e.target.value; refresh(); };
  }
  function ticks(a, b, n) {
    const r = (b - a) / n, e = Math.pow(10, Math.floor(Math.log10(r))), s = [1, 2, 5, 10].map(x => x * e).find(x => x >= r), o = [];
    for (let v = Math.ceil(a / s - 1e-9) * s; v <= b + s * 1e-6; v += s) o.push(Math.abs(v) < s * 1e-6 ? 0 : v);
    return o;
  }
  const short = v => Math.abs(v) >= 1e6 ? F(v / 1e6) + ' млн' : Math.abs(v) >= 1e4 ? F(v / 1e3, 0) + ' тыс.' : sig(v);
  const HOV = {};
  function plot(id, o) {
    const svg = $('s-' + id), W = Math.max(280, svg.clientWidth), H = 240, L = 66, Rr = 14, T = 22, B = 36;
    let [x0, x1] = o.x, [y0, y1] = o.y; if (!(y1 > y0)) y1 = y0 + 1;
    const X = v => L + (v - x0) / (x1 - x0) * (W - L - Rr), Y = v => H - B - (v - y0) / (y1 - y0) * (H - T - B);
    const cy = v => Math.max(T - 4, Math.min(H - B, Y(v)));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const line = a => a.map((q, i) => (i ? 'L' : 'M') + X(q[0]).toFixed(1) + ' ' + cy(q[1]).toFixed(1)).join('');
    svg.innerHTML = ticks(y0, y1, 4).map(v => `<path class="grid" d="M${L} ${Y(v)}H${W - Rr}"/><text x="${L - 7}" y="${Y(v) + 4}" text-anchor="end">${short(v)}</text>`).join('')
      + ticks(x0, x1, W < 420 ? 4 : 6).map(v => `<text x="${X(v)}" y="${H - B + 17}" text-anchor="middle">${sig(v)}</text>`).join('')
      + `<text x="${W - Rr}" y="${H - 3}" text-anchor="end">${o.xl}</text><text x="4" y="12">${o.yl}</text>`
      + o.draw({ X, Y: cy, line, H, B, T, W, L, Rr }) + `<path class="cur" stroke="var(--ink)" stroke-width="1" visibility="hidden"/>`;
    HOV[id] = { X, inv: px => x0 + (px - L) / (W - L - Rr) * (x1 - x0), x0, x1, T, H, B, W, tip: o.tip };
  }
  function hover() {
    const tip = $('tip');
    for (const id of ['spec', 'time', 'cal', 'sweep']) {
      const svg = $('s-' + id);
      svg.addEventListener('pointermove', e => {
        const h = HOV[id]; if (!h) return; const r = svg.getBoundingClientRect(), v = h.inv((e.clientX - r.left) * h.W / r.width);
        const cur = svg.querySelector('.cur');
        if (v < h.x0 || v > h.x1) { tip.hidden = true; cur.setAttribute('visibility', 'hidden'); return; }
        cur.setAttribute('d', `M${h.X(v)} ${h.T}V${h.H - h.B}`); cur.setAttribute('visibility', 'visible');
        tip.textContent = h.tip(v); tip.hidden = false;
        tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14)) + 'px'; tip.style.top = Math.max(8, e.clientY - tip.offsetHeight - 12) + 'px';
      });
      svg.addEventListener('pointerleave', () => { tip.hidden = true; const c = svg.querySelector('.cur'); if (c) c.setAttribute('visibility', 'hidden'); });
    }
  }
  const key = a => a.map(([c, t]) => `<span><i style="background:var(${c})"></i>${t}</span>`).join('');
  const P = (d, c, w, x) => `<path d="${d}" fill="none" stroke="var(${c})" stroke-width="${w || 2}" stroke-linejoin="round" ${x || ''}/>`;
  const dot = (x, y, c) => `<circle cx="${x}" cy="${y}" r="5" fill="var(${c})" stroke="var(--bg)" stroke-width="2"/>`;

  function concAt(t) { // доля пробы в плазме в момент t цикла, с учётом начавшейся промывки
    const p = st.p, el = M.LINES[p.line].el, end = p.uptake + p.stab + p.read * p.reps, k = M.mixAt(p, el, Math.min(t, end));
    const wash = t > end ? M.mixAt({ ...p, rinse: 0 }, el, t - end).old : 1;
    return { fresh: (t > end ? M.mixAt(p, el, t).fresh : k.fresh) * wash, old: M.mixAt(p, el, t).old * wash, end };
  }
  function drawCharts() {
    const p = st.p, m = res.m, l = m.line;
    if (res.alarms.some(a => a.level === 'stop' && a.group === 'plasma')) {
      ['spec', 'time', 'cal', 'sweep'].forEach(i => { $('s-' + i).innerHTML = '<text x="12" y="40" class="k">Плазма не горит, сигнала нет</text>'; $('k-' + i).innerHTML = ''; $('n-' + i).textContent = ''; delete HOV[i]; }); return;
    }
    // Спектр
    const near = m.spectrum.near, span = Math.max(70, 4 * l.fwhm, ...near.map(n => Math.abs(n.d) + 15), p.bg === 'both' || p.bg === 'left' ? -p.bgL + 10 : 0, p.bg === 'both' || p.bg === 'right' ? p.bgR + 10 : 0);
    const cur = M.spectrumCurve(m, span, 400), bgv = M.bgEstimate(m.spectrum, l, p, {}), peak = Math.max(...cur.map(q => q.total)), mid = Math.max(...cur.filter(q => Math.abs(q.d) < l.fwhm / 2).map(q => q.analyte)), cut = peak > 6 * mid, mx = cut ? 5 * mid : peak;
    const pts = p.bg === 'both' ? [p.bgL, p.bgR] : p.bg === 'left' ? [p.bgL] : p.bg === 'right' ? [p.bgR] : [];
    const seen = near.filter(n => n.h > 0.02 * mx);
    plot('spec', {
      x: [-span, span], y: [0, mx * 1.18], xl: 'смещение от линии, пм', yl: 'имп/с',
      draw: g => P(g.line(cur.map(q => [q.d, q.analyte])), '--s2') + P(g.line(cur.map(q => [q.d, q.total])), '--s1')
        + (p.bg !== 'none' ? P(`M${g.X(pts.length ? Math.min(...pts, 0) : -span * 0.5)} ${g.Y(pts.length > 1 ? M.specAt(m.spectrum, l, pts[0]) : bgv)}L${g.X(pts.length ? Math.max(...pts, 0) : span * 0.5)} ${g.Y(pts.length > 1 ? M.specAt(m.spectrum, l, pts[1]) : bgv)}`, '--s3') : '')
        + pts.map(d => dot(g.X(d), g.Y(M.specAt(m.spectrum, l, d)), '--s3')).join('')
        + seen.map((n, i) => `<text class="k" x="${Math.max(g.L + 4, Math.min(g.W - 4, g.X(n.d + (n.d < 0 || n.d > span - 40 ? -1.4 : 1.4) * l.fwhm)))}" y="${g.T + 18 + 16 * i}" text-anchor="${g.X(n.d) > g.W - 110 ? 'end' : g.X(n.d) < g.L + 90 ? 'start' : n.d < 0 ? 'end' : 'start'}">${n.el} ${F(l.wl + n.d / 1000, 3)}</text>`).join(''),
      tip: v => { const a = M.specAt(m.spectrum, l, v); return `${F(l.wl + v / 1000, 3)} нм\nПроба: ${short(a)} имп/с`; }
    });
    $('k-spec').innerHTML = key([['--s1', 'Проба целиком'], ['--s2', `Только ${l.el}`], ...(p.bg !== 'none' ? [['--s3', 'Принятый фон']] : [])]);
    $('n-spec').textContent = (cut ? `Соседний пик срезан: его высота ${short(peak)} имп/с. ` : '') + (seen.length ? (p.corr === 'none' ? 'Рядом светит другой элемент. Разница между кривыми в центре войдёт в результат.' : 'Соседняя линия видна, но поправка вычитает её вклад.') : near.length ? 'Соседние линии есть, но на этом масштабе малы. Сравните кривые в центре.' : 'В модели у этой линии нет значимых соседей в данной матрице.');

    // Время
    const all = concAt(0).end + p.rinse, base = p.prev > 0 && m.truth > 0 ? p.prev * p.dilution / m.truth : 0, tt = [];
    for (let i = 0; i <= 240; i++) { const t = all * i / 240, c = concAt(t); tt.push([t, 100 * (c.fresh + base * c.old)]); }
    const t0 = p.uptake + p.stab, tm = Math.min(400, Math.max(110, ...tt.map(q => q[1]).filter(v => v < 400)));
    plot('time', {
      x: [0, all], y: [0, tm], xl: 'с от начала подачи', yl: '% от плато',
      draw: g => Array.from({ length: p.reps }, (_, i) => `<rect x="${g.X(t0 + i * p.read) + 1}" y="${g.T}" width="${Math.max(1, g.X(t0 + (i + 1) * p.read) - g.X(t0 + i * p.read) - 2)}" height="${g.H - g.B - g.T}" fill="var(--s3)" opacity=".2"/>`).join('')
        + P(g.line(tt), '--s1') + `<path id="tcur" stroke="var(--acc)" stroke-width="2" data-l="${g.X(0)}" data-r="${g.X(all)}" data-t="${g.T}" data-b="${g.H - g.B}"/>`,
      tip: v => { const c = concAt(v); return `${F(v, 0)} с\nСигнал: ${F(100 * (c.fresh + base * c.old), 0)} % от плато`; }
    });
    $('k-time').innerHTML = key([['--s1', 'Сигнал'], ['--s3', 'Окна считывания'], ['--acc', 'Сейчас']]);
    $('n-time').textContent = `Проба доходит до плазмы через ${F(M.deliveryTime(p), 0)} с.`;

    // Градуировка
    const fit = c => m.S * c / (1 + m.k2 * c), xm = Math.max(m.top, Math.min(m.inst > 0 ? m.inst : 0, m.top * 4)) * 1.08, ym = Math.max(...m.points.map(q => q.y), fit(xm)) * 1.05, yn = Math.min(0, Math.max(m.y, -ym * 0.3) * 1.1);
    const fl = Array.from({ length: 41 }, (_, i) => [xm * i / 40, fit(xm * i / 40)]), inX = m.inst > 0 && m.inst <= xm;
    plot('cal', {
      x: [0, xm], y: [yn, ym], xl: 'мг/л в растворе', yl: p.is !== 'none' ? 'сигнал к внутр. стандарту' : 'имп/с, без холостой',
      draw: g => P(g.line(fl), '--s1') + (inX ? P(`M${g.X(m.inst)} ${g.H - g.B}V${g.Y(m.y)}H${g.L}`, '--s2', 1.5) + dot(g.X(m.inst), g.Y(m.y), '--s2') : '') + m.points.map(q => dot(g.X(q.c), g.Y(q.y), '--s1')).join(''),
      tip: v => `${sig(v)} мг/л\nПо градуировке: ${short(fit(v))}`
    });
    $('k-cal').innerHTML = key([['--s1', 'Стандарты и функция'], ['--s2', 'Проба']]);
    const half = m.points[2], bend = 100 * (half.y / fit(half.c) - 1);
    $('n-cal').textContent = !inX ? (m.inst > 0 ? 'Проба далеко за верхним стандартом и не помещается на график.' : 'Сигнал пробы ниже холостой.') : Math.abs(bend) > 3 ? `Средний стандарт отклоняется от функции на ${pct(bend)}: зависимость изогнута.` : m.inst < m.top * 0.02 ? 'Проба у самого начала графика: верхний стандарт стоит приблизить к ней.' : 'Стандарты ложатся на функцию.';

    // Развёртка по параметру
    const u = units[st.sweep], met = METRICS[st.metric], sw = [], n = 48;
    for (let i = 0; i <= n; i++) {
      let v = u.min + (u.max - u.min) * i / n; v = Math.round(v / u.step) * u.step;
      if (sw.length && sw[sw.length - 1][0] === v) continue;
      const q = { ...p, [st.sweep]: v }, mm = M.measure(q), y = met[1](mm);
      if (Number.isFinite(y) && !M.alarms(q, mm).some(a => a.level === 'stop')) sw.push([v, y]);
    }
    const ys = sw.map(q => q[1]).sort((a, b) => a - b), lo = ys[0] ?? 0, hi = ys[Math.floor(ys.length * 0.97)] ?? 1, err = st.metric === 'err';
    const yr = err ? [Math.max(-105, Math.min(-12, lo * 1.1)), Math.max(12, hi * 1.1)] : [0, hi * 1.1], here = met[1](m);
    plot('sweep', {
      x: [u.min, u.max], y: yr, xl: `${u.label}${u.unit ? ', ' + u.unit : ''}`, yl: met[0],
      draw: g => (err ? `<rect x="${g.L}" y="${g.Y(5)}" width="${g.W - g.L - g.Rr}" height="${g.Y(-5) - g.Y(5)}" fill="var(--s3)" opacity=".2"/>` : '') + P(g.line(sw), '--s1') + (Number.isFinite(here) ? dot(g.X(p[st.sweep]), g.Y(here), '--s2') : ''),
      tip: v => { if (!sw.length) return 'Нет сигнала'; const q = sw.reduce((a, b) => Math.abs(b[0] - v) < Math.abs(a[0] - v) ? b : a); return `${F(q[0])} ${u.unit}\n${met[0]}: ${sig(q[1])}`; }
    });
    $('k-sweep').innerHTML = key([['--s1', met[0]], ['--s2', 'Сейчас'], ...(err ? [['--s3', 'Коридор ±5 %']] : [])]);
    $('n-sweep').textContent = 'Остальные настройки остаются прежними. Участки, где прибор не может измерять, пропущены.';
    $('sweepK').value = st.sweep; $('sweepM').value = st.metric;
  }

  /* ---------- Таблица ---------- */
  function renderTable() {
    if (res.alarms.some(a => a.level === 'stop')) { $('table').innerHTML = '<p class="note">Таблица появится, когда прибор сможет измерить пробу.</p>'; return; }
    $('table').innerHTML = `<table><thead><tr><th>Линия, нм</th><th>Ошибка</th><th>Найдено</th><th>Истинное, мг/л</th><th>СКО, %</th><th>ПО, мкг/л</th><th>Обзор</th></tr></thead><tbody>${res.all.map(m =>
      `<tr class="${m.line.id === st.p.line ? 'on' : ''}"><td><button type="button" data-l="${m.line.id}">${lineName(m.line)}</button></td><td class="${Math.abs(m.err) > 10 ? 'bad' : ''}">${pct(m.err)}</td><td>${sig(m.found)}</td><td>${sig(m.truth)}</td><td>${F(m.rsd, 1)}</td><td>${sig(m.lod * 1000)}</td><td>${m.spectrum.axial ? 'акс.' : 'рад.'}</td></tr>`).join('')}</tbody></table>`;
  }

  /* ---------- Обновление ---------- */
  let queued = false;
  function refresh() {
    if (queued) return; queued = true;
    requestAnimationFrame(() => {
      queued = false; const p = st.p, m = M.measure(p), src = M.baseConc(p);
      const all = Object.values(M.LINES).filter(l => src[l.el] > 0).map(l => M.measure(p, l.id));
      res = { m, all, alarms: M.alarms(p, m), diag: M.diagnose(p), mg: M.mgRatio(p) };
      syncControls(); renderResult(); renderPhases(); drawCharts(); renderTable();
      const pl = M.plasmaState(p);
      Scene.update({ p, T: pl.T, line: m.line, axial: m.spectrum.axial, uptake: M.uptakeRate(p), fmt: F, off: res.alarms.some(a => a.level === 'stop' && a.group === 'plasma'), lines: all.map(a => ({ id: a.line.id, wl: a.line.wl, v: a.spectrum.analyte })) });
      tick(performance.now(), true); save();
    });
  }
  let phases = [];
  function renderPhases() {
    const p = st.p; phases = [['Подача', p.uptake], ['Стабилизация', p.stab], [`Считывание ×${p.reps}`, p.read * p.reps], ['Промывка', p.rinse]].filter(x => x[1] > 0);
    $('phases').innerHTML = phases.map(x => `<span style="flex:${x[1]} 1 0" title="${x[0]}">${x[0]}</span>`).join('') + '<i></i>';
  }
  let last = 0, vis = 0;
  function tick(now, force) {
    const dt = Math.min(100, now - last); last = now;
    if (!paused) { clock += dt / 1000 * 5; vis += dt; } else if (!force) return;
    const total = phases.reduce((a, x) => a + x[1], 0) || 1; clock %= total;
    let acc = 0, spans = $('phases').children;
    phases.forEach((x, i) => { spans[i].classList.toggle('on', clock >= acc && clock < acc + x[1]); acc += x[1]; });
    spans[phases.length].style.left = 100 * clock / total + '%';
    $('clock').textContent = `${F(clock, 0)} с из ${F(total, 0)}, скорость ×5`;
    const c = concAt(clock); Scene.frame(vis, Math.min(1, c.fresh + (st.p.prev > 0 ? c.old : 0)), clock < c.end ? 'sample' : 'rinse');
    const k = $('tcur'); if (k) { const x = +k.dataset.l + (k.dataset.r - k.dataset.l) * clock / total; k.setAttribute('d', `M${x} ${k.dataset.t}V${k.dataset.b}`); }
  }
  function loop(now) { tick(now); requestAnimationFrame(loop); }

  /* ---------- Протокол ---------- */
  function protocol() {
    const p = st.p, m = res.m, out = ['Протокол симулятора ICP-OES (учебная модель, не результат измерения)', ''];
    for (const g of GROUPS) {
      out.push(g.name);
      for (const i of g.items) {
        if (i.t === 'r') out.push(`  ${i.label}: ${F(p[i.id])} ${i.unit}`);
        else if (i.t === 's') out.push(`  ${i.label}: ${i.opts.find(o => o[0] === p[i.id])[1]}`);
        else if (i.t === 'c') out.push(`  ${i.label}: ${p[i.id] ? 'да' : 'нет'}`);
        else if (i.t === 'line') out.push(`  Линия: ${lineName(m.line)} нм`);
        else if (i.t === 'top') out.push(`  Верхний стандарт: ${sig(m.top)} мг/л`);
      }
    }
    out.push('', $('verdict').textContent, ...res.alarms.map(a => '- ' + a.text), '', 'Линия\tНайдено, мг/л\tИстинное, мг/л\tОшибка');
    if (!res.alarms.some(a => a.level === 'stop')) out.push(...res.all.map(r => `${lineName(r.line)}\t${sig(r.found)}\t${sig(r.truth)}\t${pct(r.err)}`));
    return out.join('\n');
  }

  function start(prev) {
    let s = prev; if (!s) try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; }
    if (s && s.p && M.MATRICES[s.p.matrix] && M.LINES[s.p.line]) { st = { ...st, ...s, p: M.merge(s.p) }; if (st.mode !== 'free' && !theCase()) st.mode = 'free'; }
    Scene.build($('scene'), openGroup); buildControls(); buildCharts(); hover(); syncMode();
    $('mode').onchange = e => setMode(e.target.value);
    $('undo').disabled = true;
    $('undo').onclick = () => { const u = undo.pop(); if (u) { Object.assign(st, JSON.parse(u)); syncMode(); refresh(); } $('undo').disabled = !undo.length; };
    $('reset').onclick = () => setMode(st.mode);
    $('run').textContent = paused ? 'Пуск' : 'Пауза';
    $('run').onclick = () => { paused = !paused; $('run').textContent = paused ? 'Пуск' : 'Пауза'; };
    $('copy').onclick = async () => { let t = 'Скопировано'; try { await navigator.clipboard.writeText(protocol()); } catch (e) { t = 'Браузер не дал скопировать'; } $('copy').textContent = t; setTimeout(() => { $('copy').textContent = 'Копировать протокол'; }, 1800); };
    $('table').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { set({ line: b.dataset.l }); $('charts').scrollIntoView({ block: 'start' }); } });
    const ro = new ResizeObserver(() => { if (res) drawCharts(); }); ro.observe($('charts'));
    renderPhases(); refresh(); requestAnimationFrame(loop);
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => st);
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
