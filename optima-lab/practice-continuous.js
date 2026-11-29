/* Additional continuous-optimization exercises for OPTIMA LAB. */
(function () {
  'use strict';

  const P = window.OptimaPractice;
  if (!P || typeof P.register !== 'function') return;
  const EPS = 1e-9;
  const sensitivityDefaults = Object.freeze({ b1: 20 });
  const quadraticDefaults = Object.freeze({ p: 10, q: 8, b1: 6, b2: 12 });

  function clean(value) { return Math.abs(value) < 1e-12 ? 0 : value; }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function numeric(value, label, min, max) {
    if (typeof value === 'string') {
      const text = value.trim();
      if (!text) throw new Error('Заполните поле «' + label + '».');
      if (!/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(text)) {
        throw new Error('В поле «' + label + '» нужно число. Дробную часть можно отделить точкой или запятой.');
      }
      value = Number(text.replace(',', '.'));
    }
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error('В поле «' + label + '» нужно конечное число.');
    }
    if (value < min || value > max) {
      throw new Error('Поле «' + label + '»: допустимы значения от ' + min + ' до ' + max + '.');
    }
    return value;
  }
  function feasible(point, constraints) {
    return constraints.every(c => c.a * point.x1 + c.b * point.x2 <= c.c + EPS);
  }
  function samePoint(a, b) {
    return Math.abs(a.x1 - b.x1) < EPS && Math.abs(a.x2 - b.x2) < EPS;
  }
  function verticesOf(constraints) {
    const vertices = [];
    for (let i = 0; i < constraints.length; i++) {
      for (let j = i + 1; j < constraints.length; j++) {
        const a = constraints[i], b = constraints[j];
        const determinant = a.a * b.b - b.a * a.b;
        if (Math.abs(determinant) < EPS) continue;
        const point = {
          x1: clean((a.c * b.b - b.c * a.b) / determinant),
          x2: clean((a.a * b.c - b.a * a.c) / determinant)
        };
        if (feasible(point, constraints) && !vertices.some(v => samePoint(v, point))) vertices.push(point);
      }
    }
    const cx = vertices.reduce((sum, p) => sum + p.x1, 0) / (vertices.length || 1);
    const cy = vertices.reduce((sum, p) => sum + p.x2, 0) / (vertices.length || 1);
    return vertices.sort((a, b) => Math.atan2(a.x2 - cy, a.x1 - cx) - Math.atan2(b.x2 - cy, b.x1 - cx));
  }
  function resourceSlacks(point, constraints) {
    return constraints.map(c => ({
      id: c.id, label: c.label, used: clean(c.a * point.x1 + c.b * point.x2),
      limit: c.c, slack: clean(c.c - c.a * point.x1 - c.b * point.x2),
      active: Math.abs(c.c - c.a * point.x1 - c.b * point.x2) < 1e-7
    }));
  }
  function solveSensitivity(input) {
    const b1 = numeric(input && input.b1, 'Новый запас S₁', 0, 100);
    const constraints = [
      { id: 's1', label: 'S₁: x₁ + 3x₂', a: 1, b: 3, c: b1 },
      { id: 's2', label: 'S₂: 2x₁ + x₂', a: 2, b: 1, c: 16 },
      { id: 's3', label: 'S₃: x₂', a: 0, b: 1, c: 5 },
      { id: 's4', label: 'S₄: 3x₁', a: 3, b: 0, c: 21 },
      { id: 'x1', label: 'x₁ ≥ 0', a: -1, b: 0, c: 0 },
      { id: 'x2', label: 'x₂ ≥ 0', a: 0, b: -1, c: 0 }
    ];
    const vertices = verticesOf(constraints).map(p => ({ ...p, value: clean(2 * p.x1 + 3 * p.x2) }));
    if (!vertices.length) throw new Error('Не удалось построить допустимую область. Проверьте запас S₁.');
    const best = vertices.reduce((a, b) => b.value > a.value ? b : a);
    const withinBaseInterval = b1 >= 13 && b1 <= 20.5;
    const deltaB = b1 - 18;
    return {
      b1, x1: best.x1, x2: best.x2, value: best.value,
      baseline: { b1: 18, x1: 6, x2: 4, value: 24 },
      deltaB, deltaValue: clean(best.value - 24),
      interval: [13, 20.5], withinBaseInterval,
      atIntervalBoundary: Math.abs(b1 - 13) < EPS || Math.abs(b1 - 20.5) < EPS,
      prediction: withinBaseInterval ? clean(24 + 0.8 * deltaB) : null,
      baselineShadowPrices: [0.8, 0.6, 0, 0],
      vertices, constraints, slacks: resourceSlacks(best, constraints.slice(0, 4))
    };
  }

  function objective(point, p, q) {
    return clean(p * point.x1 + q * point.x2 - point.x1 * point.x1 - point.x2 * point.x2);
  }
  // In two dimensions, at most two active normals are needed for a KKT certificate.
  function kktCertificate(point, gradient, constraints) {
    const active = constraints.map((c, index) => ({ ...c, index })).filter(c =>
      Math.abs(c.c - c.a * point.x1 - c.b * point.x2) < 1e-7);
    const tryWeights = weights => {
      if (weights.some(w => w < -1e-7)) return null;
      weights = weights.map(w => Math.max(0, clean(w)));
      const residual = [gradient[0], gradient[1]];
      constraints.forEach((c, i) => { residual[0] -= weights[i] * c.a; residual[1] -= weights[i] * c.b; });
      if (Math.hypot(...residual) > 1e-6) return null;
      return {
        multipliers: weights, resourceMultipliers: weights.slice(0, 2),
        lowerBoundMultipliers: weights.slice(2), residual: residual.map(clean),
        complementarity: constraints.map((c, i) => clean(weights[i] * (c.c - c.a * point.x1 - c.b * point.x2)))
      };
    };
    let result = tryWeights(constraints.map(() => 0));
    if (result) return result;
    for (const c of active) {
      const weights = constraints.map(() => 0);
      weights[c.index] = (gradient[0] * c.a + gradient[1] * c.b) / (c.a * c.a + c.b * c.b);
      result = tryWeights(weights);
      if (result) return result;
    }
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i], b = active[j], det = a.a * b.b - b.a * a.b;
        if (Math.abs(det) < EPS) continue;
        const weights = constraints.map(() => 0);
        weights[a.index] = (gradient[0] * b.b - b.a * gradient[1]) / det;
        weights[b.index] = (a.a * gradient[1] - gradient[0] * a.b) / det;
        result = tryWeights(weights);
        if (result) return result;
      }
    }
    return null;
  }
  function solveQuadratic(input) {
    const p = numeric(input && input.p, 'Коэффициент p', -100, 100);
    const q = numeric(input && input.q, 'Коэффициент q', -100, 100);
    const b1 = numeric(input && input.b1, 'Запас b₁', 0, 100);
    const b2 = numeric(input && input.b2, 'Запас b₂', 0, 100);
    const constraints = [
      { id: 's1', label: 'x₁ + x₂', a: 1, b: 1, c: b1 },
      { id: 's2', label: 'x₁ + 3x₂', a: 1, b: 3, c: b2 },
      { id: 'x1', label: 'x₁ = 0', a: -1, b: 0, c: 0 },
      { id: 'x2', label: 'x₂ = 0', a: 0, b: -1, c: 0 }
    ];
    const vertices = verticesOf(constraints);
    if (!vertices.length) throw new Error('Не удалось построить допустимую область. Проверьте ограничения.');
    const candidates = [];
    const add = (point, source) => {
      if (!feasible(point, constraints)) return;
      const found = candidates.find(c => samePoint(c, point));
      if (found) { if (!found.sources.includes(source)) found.sources.push(source); return; }
      candidates.push({ x1: clean(point.x1), x2: clean(point.x2), value: objective(point, p, q), sources: [source] });
    };
    vertices.forEach((point, i) => add(point, 'Вершина ' + (i + 1)));
    const unconstrained = { x1: p / 2, x2: q / 2 };
    unconstrained.value = objective(unconstrained, p, q);
    unconstrained.feasible = feasible(unconstrained, constraints);
    if (unconstrained.feasible) add(unconstrained, 'Безусловный максимум');
    const edges = [];
    constraints.forEach(c => {
      const endpoints = vertices.filter(v => Math.abs(c.a * v.x1 + c.b * v.x2 - c.c) < 1e-7);
      if (endpoints.length < 2) return;
      let start = endpoints[0], end = endpoints[1], length2 = -1;
      for (let i = 0; i < endpoints.length; i++) for (let j = i + 1; j < endpoints.length; j++) {
        const distance = (endpoints[i].x1 - endpoints[j].x1) ** 2 + (endpoints[i].x2 - endpoints[j].x2) ** 2;
        if (distance > length2) { start = endpoints[i]; end = endpoints[j]; length2 = distance; }
      }
      if (length2 <= 1e-20) return;
      const dx = end.x1 - start.x1, dy = end.x2 - start.x2;
      const linear = (p - 2 * start.x1) * dx + (q - 2 * start.x2) * dy;
      const tRaw = linear / (2 * length2);
      const t = clamp(tRaw, 0, 1);
      const point = { x1: clean(start.x1 + t * dx), x2: clean(start.x2 + t * dy) };
      const label = c.id === 'x1' || c.id === 'x2' ? c.label : c.label + ' = ' + c.c;
      edges.push({ id: c.id, label, start: { ...start }, end: { ...end }, dx, dy,
        length2, linear, tRaw, t, ...point, value: objective(point, p, q) });
      add(point, 'Максимум на ребре ' + label);
    });
    const best = candidates.reduce((a, b) => b.value > a.value ? b : a);
    const gradient = [clean(p - 2 * best.x1), clean(q - 2 * best.x2)];
    return {
      p, q, b1, b2, x1: best.x1, x2: best.x2, value: best.value,
      unconstrained, vertices, edges,
      candidates: candidates.slice().sort((a, b) => b.value - a.value),
      constraints, slacks: resourceSlacks(best, constraints.slice(0, 2)), gradient,
      kkt: kktCertificate(best, gradient, constraints), degenerate: vertices.length === 1
    };
  }

  function renderForm(ctx, config) {
    const root = ctx.root, esc = ctx.esc || P.escape;
    const nf = ctx.nf || P.format;
    const fmt = (value, digits = 3) => esc(String(nf(clean(value), digits)));
    const fieldId = key => 'practice-' + config.id + '-' + key;
    root.innerHTML = `<div class="practice-grid"><section class="practice-panel">
      <h3>${esc(config.formTitle)}</h3><p class="practice-note">${config.model}</p>
      <form novalidate><div class="practice-fields">${config.fields.map(field => `<div class="practice-field">
        <label for="${fieldId(field.key)}">${esc(field.label)}</label>
        <input id="${fieldId(field.key)}" name="${field.key}" type="text" inputmode="decimal" autocomplete="off"
          value="${esc(String(config.defaults[field.key]))}" aria-label="${esc(field.label)}"
          aria-describedby="${fieldId(field.key)}-hint practice-${config.id}-error">
        <small id="${fieldId(field.key)}-hint" class="practice-note">От ${field.min} до ${field.max}${field.hint ? '. ' + esc(field.hint) : ''}</small>
      </div>`).join('')}</div>
      <div class="practice-actions"><button class="btn btn-primary" type="submit">Рассчитать</button>
        <button class="btn btn-ghost" type="button" data-reset>Сбросить пример</button></div>
      <p class="practice-error" id="practice-${config.id}-error" role="alert" hidden></p>
      <p class="practice-note" data-pending aria-live="polite"></p></form>
      <p class="practice-note">${config.note}</p>
      </section><section class="practice-panel" aria-label="Как решается задача">
        <h3>${esc(config.explainerTitle)}</h3>${config.explainer}</section></div>
      <section class="practice-result" aria-live="polite" aria-atomic="false" data-result></section>`;
    const form = root.querySelector('form'), error = root.querySelector('.practice-error');
    const result = root.querySelector('[data-result]'), pending = root.querySelector('[data-pending]');
    function read() {
      const input = {}, problems = [];
      config.fields.forEach(field => {
        const element = form.elements.namedItem(field.key);
        element.removeAttribute('aria-invalid');
        try { input[field.key] = numeric(element.value, field.label, field.min, field.max); }
        catch (problem) { element.setAttribute('aria-invalid', 'true'); problems.push(problem.message); }
      });
      if (problems.length) throw new Error(problems.join(' '));
      return input;
    }
    function showError(problem) {
      result.hidden = true;
      result.innerHTML = '';
      error.textContent = problem.message || 'Проверьте введённые числа.';
      error.hidden = false;
      pending.textContent = '';
    }
    function calculate(record) {
      error.hidden = true; error.textContent = ''; pending.textContent = '';
      try {
        const answer = config.solve(read());
        result.innerHTML = config.render(answer, fmt, esc);
        result.hidden = false;
        if (record && typeof ctx.recordRun === 'function') ctx.recordRun(config.id, answer.value);
      } catch (problem) { showError(problem); }
    }
    form.addEventListener('submit', event => { event.preventDefault(); calculate(true); });
    form.addEventListener('input', () => {
      result.hidden = true; result.innerHTML = ''; error.hidden = true; error.textContent = '';
      try { read(); pending.textContent = 'Параметры изменены. Нажмите «Рассчитать».'; }
      catch (problem) { showError(problem); }
    });
    form.querySelector('[data-reset]').addEventListener('click', () => {
      config.fields.forEach(field => { form.elements.namedItem(field.key).value = String(config.defaults[field.key]); });
      calculate(false);
    });
    calculate(false);
  }

  function sensitivityChart(answer, fmt) {
    const width = 540, height = 290, left = 48, top = 24, plotW = 460, plotH = 210;
    const maxB = Math.max(24, answer.b1 * 1.12);
    const x = value => left + value / maxB * plotW;
    const y = value => top + plotH - value / 30 * plotH;
    const knots = [[0, 0], [7, 14], [13, 20], [20.5, 26], [maxB, 26]];
    const path = knots.map((point, i) => (i ? 'L' : 'M') + x(point[0]) + ',' + y(point[1])).join(' ');
    const yTicks = [0, 10, 20, 30].map(value => `<line x1="${left}" x2="${left + plotW}" y1="${y(value)}" y2="${y(value)}" stroke="var(--line,#324149)"/><text x="${left - 8}" y="${y(value) + 5}" text-anchor="end">${value}</text>`).join('');
    const xTicks = maxB > 40 ? [0, 20.5, maxB] : [0, 7, 13, 20.5, maxB];
    return `<div class="practice-table-wrap"><svg viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="practice-sensitivity-chart-title" style="display:block;width:100%;min-width:340px;font:14px var(--mono,monospace);color:var(--soft,#afc3c1)" fill="currentColor">
      <title id="practice-sensitivity-chart-title">Точный максимум выручки в зависимости от запаса S₁. Новый максимум ${fmt(answer.value)} при запасе ${fmt(answer.b1)}.</title>
      <rect x="${x(13)}" y="${top}" width="${x(20.5) - x(13)}" height="${plotH}" fill="var(--acid,#c8fb7e)" opacity=".09"/>
      ${yTicks}<path d="M${left},${top}V${top + plotH}H${left + plotW}" fill="none" stroke="var(--soft,#afc3c1)"/>
      ${xTicks.map(value => `<text x="${x(value)}" y="${top + plotH + 24}" text-anchor="middle">${fmt(value, 1)}</text>`).join('')}
      <path d="${path}" fill="none" stroke="var(--acid,#c8fb7e)" stroke-width="3"/>
      <circle cx="${x(18)}" cy="${y(24)}" r="5" fill="var(--cyan,#73d9e8)"/>
      <line x1="${x(answer.b1)}" x2="${x(answer.b1)}" y1="${top + plotH}" y2="${y(answer.value)}" stroke="var(--acid,#c8fb7e)" stroke-dasharray="4 5"/>
      <circle cx="${x(answer.b1)}" cy="${y(answer.value)}" r="6" fill="var(--acid,#c8fb7e)" stroke="var(--bg,#080d12)" stroke-width="2"/>
      <text x="${clamp(x(answer.b1), left + 38, left + plotW - 38)}" y="${y(answer.value) + 25}" text-anchor="middle" fill="var(--text,#eaf6ef)">Z = ${fmt(answer.value)}</text>
      <text x="${left - 22}" y="${top - 5}">Z*</text><text x="${left + plotW}" y="${height - 8}" text-anchor="end">Запас b₁</text>
      </svg></div><p class="practice-note">Зелёная точка — новый план, голубая — исходный. Выделен диапазон устойчивости [13; 20,5]. Ломаная показывает точный оптимум, включая смену активных ограничений.</p>`;
  }
  function renderSensitivity(answer, fmt, esc) {
    const signed = value => (value > 0 ? '+' : '') + fmt(value);
    const table = answer.vertices.slice().sort((a, b) => b.value - a.value).map(v => `<tr><td>(${fmt(v.x1)}; ${fmt(v.x2)})</td><td>${fmt(v.value)}</td><td>${samePoint(v, answer) ? 'Максимум' : 'Допустимая вершина'}</td></tr>`).join('');
    const intervalMessage = answer.withinBaseInterval
      ? `Запас ${fmt(answer.b1)} входит в [13; 20,5]. Оценка y₁ = 0,8 даёт точное изменение: ΔZ = 0,8 · (${signed(answer.deltaB)}) = ${signed(answer.deltaValue)}.`
      : `Запас ${fmt(answer.b1)} находится вне [13; 20,5]. Базовая цена 0,8 здесь не применяется: оптимум пересчитан по всем допустимым вершинам. Фактическое изменение ΔZ = ${signed(answer.deltaValue)}.`;
    return `<div class="practice-summary"><h3>Новый оптимальный план: (${fmt(answer.x1)}; ${fmt(answer.x2)})</h3><p>Максимальная выручка <strong>${fmt(answer.value)}</strong>. Изменение относительно исходной задачи: <strong>${signed(answer.deltaValue)}</strong>.</p></div>
      <div class="practice-grid"><section class="practice-panel"><h3>Исходный и новый план</h3>
      <div class="practice-table-wrap"><table class="practice-table"><thead><tr><th scope="col">Показатель</th><th scope="col">Исходный</th><th scope="col">Новый</th></tr></thead><tbody>
      <tr><th scope="row">Запас S₁</th><td>18</td><td>${fmt(answer.b1)}</td></tr><tr><th scope="row">Выпуск x₁</th><td>6</td><td>${fmt(answer.x1)}</td></tr><tr><th scope="row">Выпуск x₂</th><td>4</td><td>${fmt(answer.x2)}</td></tr><tr><th scope="row">Выручка Z</th><td>24</td><td>${fmt(answer.value)}</td></tr></tbody></table></div>
      <p class="practice-note">${intervalMessage}</p>${answer.atIntervalBoundary ? '<p class="practice-note">На конце интервала базис вырожден. Цена 0,8 сохраняется при движении внутрь этого интервала; за его пределами она меняется.</p>' : ''}
      </section><section class="practice-panel"><h3>Как меняется выручка</h3>${sensitivityChart(answer, fmt)}</section></div>
      <section class="practice-panel"><h3>Разбор по шагам</h3><ol class="practice-steps">
      <li><strong>Исходная задача.</strong> При b₁ = 18 активны ограничения S₁ и S₂. Из x₁ + 3x₂ = 18 и 2x₁ + x₂ = 16 получаем (6; 4), Z = 24. Остатки S₃ и S₄ равны 1 и 3.</li>
      <li><strong>Двойственные оценки.</strong> Для двух выпускаемых продуктов: y₁ + 2y₂ = 2 и 3y₁ + y₂ = 3. Поэтому y = (0,8; 0,6; 0; 0). В исходной задаче W = 18 · 0,8 + 16 · 0,6 = 24 = Z.</li>
      <li><strong>Диапазон того же базиса.</strong> Решение двух активных равенств при переменном b₁: x₁ = (48 − b₁) / 5; x₂ = (2b₁ − 16) / 5. Условие x₁ ≤ 7 даёт b₁ ≥ 13, а x₂ ≤ 5 — b₁ ≤ 20,5. Остальные ограничения на этом отрезке выполняются.</li>
      <li><strong>Изменённый запас.</strong> Δb₁ = ${fmt(answer.b1)} − 18 = ${signed(answer.deltaB)}. ${intervalMessage}</li>
      <li><strong>Проверка нового плана.</strong> Пересекаем граничные прямые, отбрасываем точки, нарушающие хотя бы одно ограничение, и сравниваем Z = 2x₁ + 3x₂. Получено ${answer.vertices.length} допустимых вершин; наибольшее значение — ${fmt(answer.value)}.</li></ol>
      <div class="practice-table-wrap"><table class="practice-table"><caption>Все допустимые вершины новой задачи</caption><thead><tr><th scope="col">План (x₁; x₂)</th><th scope="col">Z</th><th scope="col">Проверка</th></tr></thead><tbody>${table}</tbody></table></div>
      <div class="practice-table-wrap"><table class="practice-table"><caption>Использование ресурсов в новом плане</caption><thead><tr><th scope="col">Ресурс</th><th scope="col">Использовано</th><th scope="col">Запас</th><th scope="col">Остаток</th></tr></thead><tbody>${answer.slacks.map(row => `<tr><th scope="row">${esc(row.label)}</th><td>${fmt(row.used)}</td><td>${fmt(row.limit)}</td><td>${fmt(row.slack)}</td></tr>`).join('')}</tbody></table></div></section>`;
  }

  function quadraticChart(answer, fmt) {
    const left = 50, top = 24, w = 450, h = 240;
    const maxX = Math.max(1, ...answer.vertices.map(p => p.x1)) * 1.2;
    const maxY = Math.max(1, ...answer.vertices.map(p => p.x2)) * 1.2;
    const x = value => left + value / maxX * w, y = value => top + h - value / maxY * h;
    const center = answer.unconstrained;
    const radius = Math.hypot(answer.x1 - center.x1, answer.x2 - center.x2);
    const polygon = answer.vertices.map(p => x(p.x1) + ',' + y(p.x2)).join(' ');
    const levels = [radius, radius + Math.max(maxX, maxY) * .12, radius + Math.max(maxX, maxY) * .25].filter(r => r > 1e-8);
    const centerVisible = center.x1 >= 0 && center.x1 <= maxX && center.x2 >= 0 && center.x2 <= maxY;
    return `<div class="practice-table-wrap"><svg viewBox="0 0 540 320" role="img" aria-labelledby="practice-quadratic-chart-title" style="display:block;width:100%;min-width:340px;font:14px var(--mono,monospace);color:var(--soft,#afc3c1)" fill="currentColor">
      <title id="practice-quadratic-chart-title">Допустимая область и оптимум (${fmt(answer.x1)}; ${fmt(answer.x2)}). Линии уровня показаны пунктиром.</title>
      <defs><clipPath id="practice-quadratic-clip"><rect x="${left}" y="${top}" width="${w}" height="${h}"/></clipPath></defs>
      ${[0, .5, 1].map(t => `<line x1="${x(t * maxX)}" x2="${x(t * maxX)}" y1="${top}" y2="${top + h}" stroke="var(--line,#324149)"/><line x1="${left}" x2="${left + w}" y1="${y(t * maxY)}" y2="${y(t * maxY)}" stroke="var(--line,#324149)"/><text x="${x(t * maxX)}" y="${top + h + 23}" text-anchor="middle">${fmt(t * maxX, 1)}</text><text x="${left - 8}" y="${y(t * maxY) + 5}" text-anchor="end">${fmt(t * maxY, 1)}</text>`).join('')}
      <g clip-path="url(#practice-quadratic-clip)">${levels.map((r, i) => `<ellipse cx="${x(center.x1)}" cy="${y(center.x2)}" rx="${r / maxX * w}" ry="${r / maxY * h}" fill="none" stroke="var(--lilac,#b6a4f7)" stroke-width="${i === 0 ? 2 : 1}" stroke-dasharray="5 5" opacity="${i === 0 ? .9 : .4}"/>`).join('')}
      <polygon points="${polygon}" fill="var(--acid,#c8fb7e)" fill-opacity=".13" stroke="var(--acid,#c8fb7e)" stroke-width="2"/>
      ${answer.vertices.map(p => `<circle cx="${x(p.x1)}" cy="${y(p.x2)}" r="3" fill="var(--soft,#afc3c1)"/>`).join('')}</g>
      <path d="M${left},${top}V${top + h}H${left + w}" fill="none" stroke="var(--soft,#afc3c1)"/>
      ${centerVisible ? `<path d="M${x(center.x1) - 5},${y(center.x2) - 5}l10,10m0,-10l-10,10" stroke="var(--lilac,#b6a4f7)" stroke-width="2"/>` : ''}
      <circle cx="${x(answer.x1)}" cy="${y(answer.x2)}" r="6" fill="var(--acid,#c8fb7e)" stroke="var(--bg,#080d12)" stroke-width="2"/>
      <text x="${clamp(x(answer.x1), left + 72, left + w - 72)}" y="${clamp(y(answer.x2) - 13, top + 17, top + h - 15)}" text-anchor="middle" fill="var(--text,#eaf6ef)">(${fmt(answer.x1)}; ${fmt(answer.x2)})</text>
      <text x="${left + w}" y="307" text-anchor="end">x₁</text><text x="${left - 23}" y="${top - 5}">x₂</text>
      </svg></div><p class="practice-note">Зелёным показаны допустимая область и оптимум. Пунктир — линии уровня прибыли.${centerVisible ? ' Крестик — безусловный максимум.' : ' Безусловный максимум находится за пределами показанного участка.'}${answer.degenerate ? ' При этих запасах допустима только точка (0; 0).' : ''}</p>`;
  }
  function renderQuadratic(answer, fmt, esc) {
    const point = value => '(' + fmt(value.x1) + '; ' + fmt(value.x2) + ')';
    const candidateRows = answer.candidates.map(c => `<tr><td>${c.sources.map(esc).join('; ')}</td><td>${point(c)}</td><td>${fmt(c.value)}</td><td>${samePoint(c, answer) ? 'Оптимум' : 'Проверено'}</td></tr>`).join('');
    const edgeRows = answer.edges.map(e => `<tr><th scope="row">${esc(e.label)}</th><td>${point(e.start)} → ${point(e.end)}</td><td>${fmt(e.tRaw, 4)}</td><td>${fmt(e.t, 4)}</td><td>${point(e)}</td><td>${fmt(e.value)}</td></tr>`).join('');
    const multipliers = answer.kkt && answer.kkt.multipliers;
    const certificate = multipliers ? `<p>Один набор неотрицательных множителей: λ₁ = ${fmt(multipliers[0])}, λ₂ = ${fmt(multipliers[1])}, μ₁ = ${fmt(multipliers[2])}, μ₂ = ${fmt(multipliers[3])}. Здесь μ относятся к условиям x₁ ≥ 0 и x₂ ≥ 0.</p>
      <p class="practice-note">∇Z = λ₁(1; 1) + λ₂(1; 3) − (μ₁; μ₂). Невязка равна (${fmt(answer.kkt.residual[0], 7)}; ${fmt(answer.kkt.residual[1], 7)}), произведения множителей на остатки — нули.${answer.degenerate ? ' В вырожденной области множители могут быть неединственными; оптимальный план единственен.' : ''}</p>` : '<p class="practice-note">Оптимум проверен аналитическим сравнением всех кандидатов.</p>';
    return `<div class="practice-summary"><h3>Оптимальный план: ${point(answer)}</h3><p>Максимальная прибыль <strong>Z = ${fmt(answer.value)}</strong>. Решение найдено аналитически по внутренней точке и границам допустимой области.</p></div>
      <div class="practice-grid"><section class="practice-panel"><h3>Проверка ограничений</h3><div class="practice-table-wrap"><table class="practice-table"><thead><tr><th scope="col">Левая часть</th><th scope="col">Использовано</th><th scope="col">Запас</th><th scope="col">Остаток</th><th scope="col">Статус</th></tr></thead><tbody>${answer.slacks.map(row => `<tr><th scope="row">${esc(row.label)}</th><td>${fmt(row.used)}</td><td>${fmt(row.limit)}</td><td>${fmt(row.slack)}</td><td>${row.active ? 'Активно' : 'Есть запас'}</td></tr>`).join('')}</tbody></table></div>
      <p>Градиент в найденной точке: ∇Z = (${fmt(answer.gradient[0])}; ${fmt(answer.gradient[1])}).</p>${certificate}</section>
      <section class="practice-panel"><h3>Область и линии уровня</h3>${quadraticChart(answer, fmt)}</section></div>
      <section class="practice-panel"><h3>Разбор по шагам</h3><ol class="practice-steps">
      <li><strong>Вогнутость.</strong> H = diag(−2; −2). Оба собственных значения отрицательны, поэтому функция строго вогнута. Ограничения линейны, допустимая область выпукла; найденный максимум единственен.</li>
      <li><strong>Безусловный максимум.</strong> Из p − 2x₁ = 0 и q − 2x₂ = 0 получаем ${point(answer.unconstrained)}, Z = ${fmt(answer.unconstrained.value)}. ${answer.unconstrained.feasible ? 'Точка удовлетворяет всем ограничениям и включена в сравнение.' : 'Точка нарушает хотя бы одно ограничение и отбрасывается. Проверяем границу.'}</li>
      <li><strong>Вершины и рёбра.</strong> Пересечения граничных прямых дают ${answer.vertices.length} допустимых вершин. ${answer.degenerate ? 'Вся допустимая область — одна точка (0; 0), поэтому ненулевых рёбер нет.' : 'Для каждого ребра с концами A и B записываем X(t) = A + t(B − A), 0 ≤ t ≤ 1. Вдоль него Z(t) = Z(A) + [∇Z(A) · (B − A)]t − ‖B − A‖²t².'}</li>
      ${answer.degenerate ? '' : '<li><strong>Максимум на ребре.</strong> Стационарный параметр t₀ = [∇Z(A) · (B − A)] / [2‖B − A‖²]. Если t₀ выходит за [0; 1], берём ближайший конец отрезка: t* = min(1; max(0; t₀)). Это даёт точный максимум на каждом ребре.</li>'}
      <li><strong>Сравнение.</strong> Проверяем значения во всех полученных точках, включая вершины. Лучший допустимый план — ${point(answer)}, Z = ${fmt(answer.p)} · ${fmt(answer.x1)} + (${fmt(answer.q)}) · ${fmt(answer.x2)} − ${fmt(answer.x1)}² − ${fmt(answer.x2)}² = ${fmt(answer.value)}.</li>
      <li><strong>Условия ККТ.</strong> Остатки ресурсов неотрицательны, выпуск неотрицателен.${multipliers ? ' Множители неотрицательны, стационарность и дополняющая нежёсткость выполнены. Они подтверждают найденный максимум.' : ' Полнота перебора внутренней точки и максимумов на всех рёбрах подтверждает найденное решение.'}</li></ol>
      ${answer.edges.length ? `<div class="practice-table-wrap"><table class="practice-table"><caption>Аналитический расчёт на рёбрах</caption><thead><tr><th scope="col">Граница</th><th scope="col">A → B</th><th scope="col">t₀</th><th scope="col">t*</th><th scope="col">План</th><th scope="col">Z</th></tr></thead><tbody>${edgeRows}</tbody></table></div>` : ''}
      <div class="practice-table-wrap"><table class="practice-table"><caption>Сравнение допустимых кандидатов</caption><thead><tr><th scope="col">Как получена точка</th><th scope="col">(x₁; x₂)</th><th scope="col">Z</th><th scope="col">Результат</th></tr></thead><tbody>${candidateRows}</tbody></table></div></section>`;
  }

  P.register({
    id: 'sensitivity', title: 'Анализ чувствительности', lecture: 9,
    description: 'Изменяйте запас ресурса и проверяйте, когда сохраняется теневая цена.',
    defaults: sensitivityDefaults, solve: solveSensitivity,
    mount(ctx) {
      renderForm(ctx, {
        id: 'sensitivity', defaults: sensitivityDefaults, solve: solveSensitivity, render: renderSensitivity,
        formTitle: 'Изменение запаса первого ресурса',
        model: 'Z = 2x₁ + 3x₂ → max<br>x₁ + 3x₂ ≤ b₁; 2x₁ + x₂ ≤ 16;<br>x₂ ≤ 5; 3x₁ ≤ 21; x₁, x₂ ≥ 0.',
        fields: [{ key: 'b1', label: 'Новый запас S₁', min: 0, max: 100, hint: 'Исходный запас — 18' }],
        note: 'Меняется только первый запас. Цены продукции и остальные ограничения остаются заданными в модели лекции 9.',
        explainerTitle: 'Когда работает теневая цена',
        explainer: '<p>В исходном плане выпускают 6 единиц первого изделия и 4 второго. Выручка равна 24, а дополнительная единица S₁ даёт 0,8 выручки.</p><p>Эта оценка сохраняется только при b₁ от 13 до 20,5. За пределами диапазона меняются активные ограничения, и задачу нужно решить заново.</p><p class="practice-note">Попробуйте 20, затем 10 и 25. Сравните новый выпуск, остатки ресурсов и наклон графика выручки.</p>'
      });
    }
  });
  P.register({
    id: 'quadratic', title: 'Квадратичное программирование', lecture: 13,
    description: 'Найдите максимум вогнутой прибыли при двух ресурсных ограничениях.',
    defaults: quadraticDefaults, solve: solveQuadratic,
    mount(ctx) {
      renderForm(ctx, {
        id: 'quadratic', defaults: quadraticDefaults, solve: solveQuadratic, render: renderQuadratic,
        formTitle: 'Прибыль и ресурсы',
        model: 'Z = px₁ + qx₂ − x₁² − x₂² → max<br>x₁ + x₂ ≤ b₁; x₁ + 3x₂ ≤ b₂;<br>x₁, x₂ ≥ 0.',
        fields: [
          { key: 'p', label: 'Коэффициент p', min: -100, max: 100 },
          { key: 'q', label: 'Коэффициент q', min: -100, max: 100 },
          { key: 'b1', label: 'Запас b₁', min: 0, max: 100 },
          { key: 'b2', label: 'Запас b₂', min: 0, max: 100 }
        ],
        note: 'Пример лекции 13: p = 10, q = 8, b₁ = 6, b₂ = 12. В отличие от линейной задачи, оптимум может находиться внутри ребра.',
        explainerTitle: 'Аналитический поиск максимума',
        explainer: '<p>Сначала проверяем безусловный максимум (p/2; q/2). Затем находим вершины допустимой области и точный максимум на каждом её ребре.</p><p>Сравниваем все допустимые кандидаты. Строгая вогнутость функции гарантирует единственное решение; градиент и множители позволяют проверить условия ККТ.</p><p class="practice-note">Это аналитический расчёт по границам области. Симплексные таблицы метода Вулфа здесь не строятся.</p>'
      });
    }
  });
})();
