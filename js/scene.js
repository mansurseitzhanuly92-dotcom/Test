/* Анимированная схема прибора (SVG). Scene.update: статичное состояние, Scene.frame: кадр анимации. */
const Scene = (() => {
  const $ = id => document.getElementById(id);
  const TX = 540, yOf = h => 205 - h * 6;             // высота обзора, мм → координата
  const FLOW = 'M88 372 V300 H190 M240 300 H436 C486 300 460 414 540 414 V262';
  let path, dots = [], len = 0, st = null;

  const node = (id, x, y, w, h, label, body) =>
    `<g class="node" data-g="${id}" tabindex="0" role="button" aria-label="${label}">${body}<rect class="hit" x="${x}" y="${y}" width="${w}" height="${h}" rx="8"/></g>`;

  function build(svg, pick) {
    const vials = [0, 1, 2].map(i => `<path d="M${48 + i * 32} 356h20v50a10 10 0 0 1-20 0z" fill="#d8eceb" fill-opacity=".16" stroke="#cfe5e3"/><path id="liq${i}" d="M${50 + i * 32} 374h16v31a8 8 0 0 1-16 0z" fill="${i === 1 ? '#7fc4d6' : '#5b8f98'}"/>`).join('');
    svg.innerHTML = `
<defs>
  <radialGradient id="gPl"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#cfe2ff"/><stop offset="1" stop-color="#6c9cf0" stop-opacity="0"/></radialGradient>
  <linearGradient id="gGl" x1="0" x2="1"><stop offset="0" stop-color="#e9f7f6" stop-opacity=".5"/><stop offset=".3" stop-color="#e9f7f6" stop-opacity=".08"/><stop offset="1" stop-color="#e9f7f6" stop-opacity=".3"/></linearGradient>
  <linearGradient id="gCu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f0b48c"/><stop offset="1" stop-color="#a4582f"/></linearGradient>
  <linearGradient id="gMe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfe8e8"/><stop offset="1" stop-color="#8ba1a3"/></linearGradient>
  <linearGradient id="gFan" x1="0" x2="1"><stop offset="0" stop-color="#8a7bff"/><stop offset=".35" stop-color="#46b4ff"/><stop offset=".6" stop-color="#5fe08a"/><stop offset=".8" stop-color="#ffd84d"/><stop offset="1" stop-color="#ff5a4a"/></linearGradient>
</defs>
<path d="M88 372V300H190M240 300H290" fill="none" stroke="#7fa3a5" stroke-width="5" stroke-linejoin="round"/>
<path d="M434 300C486 300 460 414 540 414V392" fill="none" stroke="#7fa3a5" stroke-width="9" stroke-opacity=".6"/>
<path id="flow" d="${FLOW}" fill="none"/>
${node('sample', 26, 262, 136, 190, 'Проба', `
  <rect x="36" y="394" width="118" height="30" rx="4" fill="url(#gMe)"/>${vials}
  <text x="94" y="444" text-anchor="middle" id="tSample">Проба</text>`)}
${node('intro', 172, 240, 290, 212, 'Насос, распылитель и камера', `
  <circle cx="215" cy="300" r="34" fill="url(#gMe)"/><g id="rotor"><circle cx="215" cy="300" r="23" fill="#234e52"/>${[0, 60, 120, 180, 240, 300].map(a => `<circle cx="${215 + 23 * Math.cos(a * Math.PI / 180)}" cy="${300 + 23 * Math.sin(a * Math.PI / 180)}" r="6" fill="#e6efef"/>`).join('')}</g>
  <path d="M282 290h60l22 7v6l-22 7h-60z" fill="url(#gGl)" stroke="#d6ebe9"/><path d="M306 290v-26" stroke="#d6ebe9" stroke-width="5"/>
  <path d="M360 300c0-30 18-34 38-34s42 8 42 40-20 40-34 48v24h-12v-24c-18-8-34-20-34-54z" fill="url(#gGl)" stroke="#d6ebe9" stroke-width="1.5"/>
  <path id="clogMark" d="M344 291l12 5v8l-12 5z" fill="#ff7568" opacity="0"/>
  <text x="215" y="354" text-anchor="middle">Насос</text><text class="sm" x="215" y="372" text-anchor="middle" id="tPump"></text>
  <text x="318" y="334" text-anchor="middle">Распылитель</text>
  <text x="400" y="396" text-anchor="middle">Камера</text><text class="sm" x="400" y="414" text-anchor="middle">слив вниз</text>`)}
${node('plasma', 372, 62, 262, 170, 'Плазма и генератор', `
  <rect x="384" y="160" width="106" height="62" rx="5" fill="#2b6166" stroke="#5f9296"/><text x="437" y="185" text-anchor="middle">Генератор</text><text class="sm" x="437" y="205" text-anchor="middle" id="tRf"></text>
  <path d="M490 214H508" stroke="#b9c9ca" stroke-width="5"/>
  <g id="plasma"><ellipse id="plOut" cx="${TX}" cy="180" rx="34" ry="92" fill="url(#gPl)"/><ellipse id="plCore" cx="${TX}" cy="214" rx="15" ry="26" fill="#fff"/><path id="plume" fill="#fff" opacity=".7"/></g>
  <path d="M514 392V206M566 392V206M524 392V236M556 392V236" stroke="#d6ebe9" stroke-width="2"/><rect x="514" y="206" width="52" height="186" fill="url(#gGl)"/>
  <path d="M536 392V262h8v130" fill="none" stroke="#d6ebe9" stroke-width="1.5"/>
  ${[214, 226, 238].map(y => `<rect x="504" y="${y - 4}" width="72" height="8" rx="4" fill="url(#gCu)"/>`).join('')}
  <path d="M500 66h28l6 18h12l6-18h28v14h-22l-8 16h-20l-8-16h-22z" fill="url(#gMe)"/>
  <text id="tOff" x="${TX}" y="150" text-anchor="middle" style="fill:#ff9489;font-weight:700"></text>
  <text x="488" y="112" text-anchor="end" id="tT"></text><text class="sm" x="488" y="130" text-anchor="end">в аналитической зоне</text>`)}
<text class="sm" x="592" y="78">Охлаждаемый конус</text>
<g><path d="M604 290H574M604 326H574M604 362H574" stroke="#a5c3c3" stroke-width="2"/><path d="M582 285l-8 5 8 5M582 321l-8 5 8 5M582 357l-8 5 8 5" fill="none" stroke="#a5c3c3" stroke-width="2"/>
<text x="612" y="295" id="tG1"></text><text x="612" y="331" id="tG2"></text><text x="612" y="367" id="tG3"></text><text class="sm" x="612" y="396">Горелка, вид сбоку</text></g>
${node('view', 650, 8, 214, 236, 'Обзор плазмы', `
  <path d="M526 14l30 24" stroke="#e8f0f0" stroke-width="5"/><path d="M786 14l30 24" stroke="#e8f0f0" stroke-width="5"/>
  <path id="bAx" d="M${TX} 88V26H800V150" fill="none" stroke="#9fc8ff" stroke-width="3" stroke-linejoin="round"/>
  <path id="bRad" fill="none" stroke="#ffc46b" stroke-width="3" stroke-linejoin="round"/><path id="mRad" stroke="#e8f0f0" stroke-width="5"/>
  <path d="M783 167l34-34" stroke="#b9f0e4" stroke-width="6"/><path id="bOut" d="M800 150H884" stroke="#fff" stroke-width="3"/>
  <text x="664" y="50">Аксиальный</text><text x="664" y="186" id="tRad">Радиальный</text>
  <text x="800" y="212" text-anchor="middle">Сумматор DSC</text><text class="sm" x="800" y="231" text-anchor="middle" id="tView"></text>`)}
${node('optics', 880, 40, 340, 236, 'Полихроматор', `
  <rect x="884" y="44" width="332" height="396" rx="10" fill="#0a2629" stroke="#5f9296" stroke-width="2"/><path d="M884 138v24" stroke="#fff" stroke-width="4"/>
  <path id="bIn" d="M886 150L1184 112L936 212" fill="none" stroke="#fff" stroke-width="2" opacity=".75"/>
  <path id="fan" d="M936 212L1186 226V262Z M1186 226V262L1094 420L906 312Z" fill="url(#gFan)" opacity=".28"/>
  <path d="M1188 88q10 24 0 48" fill="none" stroke="url(#gMe)" stroke-width="8"/><path d="M1190 218q10 26 0 52" fill="none" stroke="#dfe8e8" stroke-width="8"/>
  <path d="M924 190l24 40" stroke="#dfe8e8" stroke-width="9"/><path d="M930 188l24 40" stroke="#6f8b8d" stroke-width="2" stroke-dasharray="3 3"/>
  <text x="900" y="72">Полихроматор</text><text class="sm" x="900" y="254">Решётка эшелле</text><text class="sm" x="1090" y="72" id="tPurge"></text>`)}
${node('line', 896, 282, 312, 152, 'Детектор и линии', `
  <rect x="906" y="298" width="188" height="122" rx="4" fill="#030f10" stroke="#8fb3b5"/><g id="chip"></g>
  <text x="1104" y="350">Детектор</text><text class="sm" x="1104" y="370" id="tLine"></text><text class="sm" x="1104" y="390" id="tLnm"></text>`)}`;
    path = $('flow'); len = path.getTotalLength();
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    svg.insertBefore(g, svg.querySelector('[data-g=plasma]'));
    for (let i = 0; i < 46; i++) { const c = document.createElementNS(g.namespaceURI, 'circle'); c.setAttribute('r', i % 3 ? 2 : 3); g.append(c); dots.push(c); }
    svg.querySelectorAll('.node').forEach(n => {
      n.addEventListener('click', () => pick(n.dataset.g));
      n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(n.dataset.g); } });
    });
  }

  const FLAME = { Na: '#ffb01f', K: '#c79bff', Li: '#ff4a5a', Ca: '#ff7a3c', Ba: '#a8f07a', Cu: '#5fe0a8', B: '#7df07d' };
  // место линии на эшеллеграмме: порядок по вертикали, положение внутри порядка по горизонтали
  function chipXY(wl) { const o = 32000 / wl, m = Math.round(o); return [1000 + (o - m) * 170, 306 + 106 * (m - 40) / 152]; }

  function update(s) {
    st = s; const p = s.p, f = s.fmt;
    $('tSample').textContent = p.dilution > 1 ? `Разбавлено ×${f(p.dilution)}` : 'Проба';
    $('tPump').textContent = `${f(s.uptake)} мл/мин`;
    $('tRf').textContent = `${f(p.rf)} Вт`;
    $('tT').textContent = s.off ? '' : `≈ ${f(Math.round(s.T / 50) * 50)} К`;
    $('tOff').textContent = s.off ? 'Плазма погасла' : '';
    $('tG1').textContent = `Плазменный ${f(p.plasmaFlow)} л/мин`; $('tG2').textContent = `Вспомогательный ${f(p.auxFlow)} л/мин`; $('tG3').textContent = `Распылительный ${f(p.nebFlow)} л/мин`;
    $('tPurge').textContent = p.purge < 120 ? 'продувка идёт' : 'продут';
    $('tPurge').style.fill = p.purge < 120 ? '#ff9489' : '';
    $('tView').textContent = { svdv: 'SVDV: оба сразу', vdv: 'VDV: по очереди', axial: 'только аксиальный', radial: 'только радиальный' }[p.view];
    $('tLine').textContent = s.line.el; $('tLnm').textContent = f(s.line.wl, 3) + ' нм';
    $('clogMark').setAttribute('opacity', p.clog > 5 ? 1 : 0);
    const y = yOf(p.height);
    $('bRad').setAttribute('d', `M${TX + 12} ${y}H690L800 150`);
    $('mRad').setAttribute('d', `M680 ${y - 13}L700 ${y + 13}`);
    $('tRad').setAttribute('y', Math.max(y + 30, 172));
    $('bAx').setAttribute('opacity', s.off ? 0 : p.view === 'radial' ? 0.12 : s.axial ? 1 : 0.5);
    $('bRad').setAttribute('opacity', s.off ? 0 : p.view === 'axial' ? 0.12 : s.axial ? 0.5 : 1);
    for (const id of ['plasma', 'bOut', 'bIn']) $(id).setAttribute('opacity', s.off ? 0 : 1);
    const k = (s.T - 6800) / 1800;
    $('plOut').setAttribute('rx', 33 + 8 * k); $('plOut').setAttribute('ry', 92 + 22 * k);
    $('plume').setAttribute('fill', FLAME[s.line.el] || '#8fb7ff');
    const max = Math.max(...s.lines.map(l => l.v), 1e-9);
    $('chip').innerHTML = s.off ? '' : s.lines.map(l => {
      const [x, yy] = chipXY(l.wl), b = Math.max(0.15, 1 + Math.log10(l.v / max + 1e-6) / 5), on = l.id === s.line.id;
      return `<circle cx="${x.toFixed(1)}" cy="${yy.toFixed(1)}" r="${(1.2 + 2.2 * b).toFixed(1)}" fill="#fff" opacity="${b.toFixed(2)}"/>` + (on ? `<circle cx="${x}" cy="${yy}" r="8" fill="none" stroke="#ff7568" stroke-width="2"/>` : '');
    }).join('');
  }

  // conc: доля новой пробы в плазме 0..1; feed: 'sample' или 'rinse'; now: мс
  function frame(now, conc, feed) {
    if (!st) return;
    const v = now / 1000;
    $('rotor').setAttribute('transform', `rotate(${(v * st.p.pump * 6) % 360} 215 300)`);
    const n = Math.round(dots.length * Math.min(1, 0.35 + st.uptake / 3));
    dots.forEach((d, i) => {
      if (i >= n) { d.setAttribute('opacity', 0); return; }
      const u = (i / n + v * 0.09) % 1, q = path.getPointAtLength(u * len), mist = u > 0.5 ? 1 : 0;
      d.setAttribute('cx', q.x + mist * 7 * Math.sin(i * 7.3 + v * 3) * (q.y < 380 && q.x > 520 ? 0.25 : 1));
      d.setAttribute('cy', q.y + mist * 5 * Math.cos(i * 4.1 + v * 2));
      d.setAttribute('fill', feed === 'sample' ? '#9be3f2' : '#dfeaea'); d.setAttribute('opacity', mist ? 0.75 : 0.95);
    });
    const w = 1 + 0.03 * Math.sin(v * 9), top = 205 - 118 * w;
    $('plume').setAttribute('d', `M534 256C530 210 531 170 540 ${top}C549 170 550 210 546 256Z`);
    $('plume').setAttribute('opacity', st.off ? 0 : (0.1 + 0.85 * conc).toFixed(2));
    $('chip').setAttribute('opacity', (0.12 + 0.88 * conc).toFixed(2)); $('fan').setAttribute('opacity', st.off ? 0 : (0.1 + 0.22 * conc).toFixed(2));
  }
  const focus = g => document.querySelectorAll('#scene .node').forEach(n => n.classList.toggle('on', n.dataset.g === g));
  return { build, update, frame, focus };
})();
