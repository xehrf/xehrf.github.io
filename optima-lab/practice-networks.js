/* Interactive examples from lectures 14 and 15. No network requests or dependencies. */
(function () {
  'use strict';
  const P = window.OptimaPractice;
  const labels = ['1', '2', '3', '4', '5', '6'];
  const positions = [[32, 145], [113, 35], [139, 145], [252, 35], [325, 174], [179, 267]];
  const graphDefaults = {
    source: '1', target: '5',
    edges: [
      { from: '1', to: '2', weight: 7, enabled: true },
      { from: '1', to: '3', weight: 9, enabled: true },
      { from: '1', to: '6', weight: 14, enabled: true },
      { from: '2', to: '3', weight: 10, enabled: true },
      { from: '2', to: '4', weight: 15, enabled: true },
      { from: '3', to: '4', weight: 11, enabled: true },
      { from: '3', to: '6', weight: 2, enabled: true },
      { from: '4', to: '5', weight: 6, enabled: true },
      { from: '6', to: '5', weight: 9, enabled: true }
    ]
  };

  function finiteNumber(value, name, min, max) {
    if (value === null || value === undefined || typeof value === 'boolean' || String(value).trim() === '') {
      throw new Error('Заполни поле «' + name + '».');
    }
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) {
      throw new Error('«' + name + '»: нужно число от ' + min + ' до ' + max + '.');
    }
    return number;
  }

  function solveGraph(input) {
    const source = String(input.source), target = String(input.target);
    if (!labels.includes(source) || !labels.includes(target)) throw new Error('Выбери вершины от 1 до 6.');
    if (!Array.isArray(input.edges) || input.edges.length !== graphDefaults.edges.length) throw new Error('Нужны все девять дорог учебной сети.');
    const edges = input.edges.map(function (edge, i) {
      const expected = graphDefaults.edges[i];
      if (String(edge.from) !== expected.from || String(edge.to) !== expected.to) throw new Error('Порядок и вершины дорог должны соответствовать схеме.');
      const enabled = edge.enabled !== false;
      const weight = enabled ? finiteNumber(edge.weight, 'Дорога ' + edge.from + '–' + edge.to, 0, 999) : 0;
      return { from: expected.from, to: expected.to, weight: weight, enabled: enabled, index: i };
    });
    const dist = Array(6).fill(Infinity), previous = Array(6).fill(-1), previousEdge = Array(6).fill(-1), settled = Array(6).fill(false);
    dist[labels.indexOf(source)] = 0;
    const steps = [{ selected: null, distances: dist.slice(), settled: settled.slice(), updates: [] }];
    for (let k = 0; k < labels.length; k++) {
      let u = -1;
      for (let i = 0; i < labels.length; i++) {
        if (!settled[i] && Number.isFinite(dist[i]) && (u < 0 || dist[i] < dist[u])) u = i;
      }
      if (u < 0) break;
      settled[u] = true;
      const updates = [];
      edges.forEach(function (edge) {
        if (!edge.enabled) return;
        let v = -1;
        if (edge.from === labels[u]) v = labels.indexOf(edge.to);
        else if (edge.to === labels[u]) v = labels.indexOf(edge.from);
        if (v < 0 || settled[v]) return;
        const next = dist[u] + edge.weight;
        if (next < dist[v]) {
          updates.push({ from: labels[u], to: labels[v], before: dist[v], after: next, weight: edge.weight });
          dist[v] = next; previous[v] = u; previousEdge[v] = edge.index;
        }
      });
      steps.push({ selected: labels[u], distances: dist.slice(), settled: settled.slice(), updates: updates });
    }
    const targetIndex = labels.indexOf(target), reachable = Number.isFinite(dist[targetIndex]);
    const path = [], pathEdges = [], pathWeights = [];
    if (reachable) {
      let at = targetIndex;
      for (let k = 0; k <= labels.length; k++) {
        path.push(labels[at]);
        if (labels[at] === source) break;
        if (previous[at] < 0 || k === labels.length) throw new Error('Не удалось восстановить маршрут.');
        pathEdges.push(previousEdge[at]); pathWeights.push(edges[previousEdge[at]].weight);
        at = previous[at];
      }
      path.reverse(); pathEdges.reverse(); pathWeights.reverse();
    }
    return { source: source, target: target, edges: edges, reachable: reachable, distance: dist[targetIndex], distances: dist, path: path, pathEdges: pathEdges, pathWeights: pathWeights, steps: steps };
  }

  function graphSvg(result, nf, esc) {
    const offsets = [[-12, -7], [0, -13], [-16, 7], [15, -4], [0, -13], [-8, -12], [13, 1], [13, -2], [8, 15]];
    const route = result.reachable ? result.path.join(' → ') + ', ' + nf(result.distance, 2) + ' км.' : 'Между выбранными вершинами нет открытого маршрута.';
    let svg = '<svg viewBox="0 0 360 310" style="display:block;width:100%;height:auto;max-width:620px;margin:auto" role="img" aria-labelledby="practice-graph-title practice-graph-description"><title id="practice-graph-title">Дорожная сеть: кратчайший путь</title><desc id="practice-graph-description">' + esc(route) + ' Линии обозначают двусторонние дороги. Зелёным выделен найденный маршрут, пунктиром — закрытые дороги.</desc>';
    result.edges.forEach(function (edge, i) {
      const a = positions[labels.indexOf(edge.from)], b = positions[labels.indexOf(edge.to)], chosen = result.pathEdges.includes(i);
      const color = chosen ? '#c8fb7e' : edge.enabled ? '#719d9f' : '#5b696d';
      svg += '<line x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '" stroke="' + color + '" stroke-width="' + (chosen ? 4 : 2) + '"' + (edge.enabled ? '' : ' stroke-dasharray="5 5" opacity=".55"') + '/>';
      const tx = (a[0] + b[0]) / 2 + offsets[i][0], ty = (a[1] + b[1]) / 2 + offsets[i][1];
      svg += '<text x="' + tx + '" y="' + ty + '" fill="' + (chosen ? '#d5ff9d' : '#d9e7e5') + '" font-size="17" text-anchor="middle" paint-order="stroke" stroke="#101d23" stroke-width="6" stroke-linejoin="round">' + (edge.enabled ? esc(nf(edge.weight, 2)) : '×') + '</text>';
    });
    labels.forEach(function (label, i) {
      const point = positions[i], chosen = result.path.includes(label), endpoint = label === result.source || label === result.target;
      svg += '<circle cx="' + point[0] + '" cy="' + point[1] + '" r="19" fill="' + (chosen ? '#304b35' : '#162a31') + '" stroke="' + (chosen ? '#c8fb7e' : '#7bb6bd') + '" stroke-width="' + (endpoint ? 3 : 2) + '"/><text x="' + point[0] + '" y="' + (point[1] + 6) + '" font-size="18" font-weight="700" text-anchor="middle" fill="#eff9f2">' + label + '</text>';
    });
    return svg + '</svg>';
  }

  function mountGraph(ctx) {
    const root = ctx.root, nf = ctx.nf, esc = ctx.esc;
    root.innerHTML = '<div class="practice-grid"><section class="practice-panel"><div class="eyebrow">ЛЕКЦИЯ 14 / АЛГОРИТМ ДЕЙКСТРЫ</div><h3>Кратчайший маршрут</h3><p>Дорожная сеть из лекции. Все дороги двусторонние: меняй расстояния или закрывай участки, чтобы найти новый путь.</p><form id="practice-graph-form" novalidate><div class="practice-fields"><label class="practice-field">Начальная вершина<select name="source" aria-label="Начальная вершина">' + labels.map(function (x) { return '<option value="' + x + '"' + (x === '1' ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label><label class="practice-field">Конечная вершина<select name="target" aria-label="Конечная вершина">' + labels.map(function (x) { return '<option value="' + x + '"' + (x === '5' ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label></div><div class="practice-table-wrap"><table class="practice-table"><caption>Расстояния: от 0 до 999 км</caption><thead><tr><th scope="col">Дорога</th><th scope="col">Длина, км</th><th scope="col">Открыта</th></tr></thead><tbody>' + graphDefaults.edges.map(function (e, i) { return '<tr><th scope="row">' + e.from + '–' + e.to + '</th><td><input name="weight-' + i + '" type="number" min="0" max="999" step="any" value="' + e.weight + '" aria-label="Длина дороги ' + e.from + '–' + e.to + ', км"></td><td><input name="enabled-' + i + '" type="checkbox" checked aria-label="Дорога ' + e.from + '–' + e.to + ' открыта" style="width:20px;height:20px;accent-color:#c8fb7e"></td></tr>'; }).join('') + '</tbody></table></div><div class="practice-actions"><button class="btn btn-primary" type="submit">Найти маршрут</button><button class="btn btn-ghost" type="button" id="practice-graph-reset">Сброс</button></div><p class="practice-note">Нулевой вес допустим. Закрытая дорога исключается из расчёта. Дейкстра применяется к неотрицательным весам.</p></form><p class="practice-error" role="alert" hidden></p></section><section class="practice-panel practice-result" aria-live="polite" aria-label="Результат поиска маршрута"></section></div>';
    const form = root.querySelector('form'), output = root.querySelector('.practice-result'), error = root.querySelector('.practice-error');
    function field(name) { return form.elements.namedItem(name); }
    function calculate(record) {
      try {
        const edges = graphDefaults.edges.map(function (e, i) {
          const enabled = field('enabled-' + i).checked;
          field('weight-' + i).disabled = !enabled;
          return { from: e.from, to: e.to, weight: field('weight-' + i).value, enabled: enabled };
        });
        const r = solveGraph({ source: field('source').value, target: field('target').value, edges: edges });
        error.hidden = true; error.textContent = '';
        const pathText = r.path.join(' → ');
        const finalText = r.reachable ? (r.pathWeights.length ? r.pathWeights.map(function (v) { return nf(v, 2); }).join(' + ') : '0') + ' = ' + nf(r.distance, 2) + ' км' : 'Открытого маршрута нет';
        const initial = r.source === r.target ? 'Начальная и конечная вершины совпадают: путь не содержит дорог, длина равна 0.' : r.reachable ? 'По сохранённым предшественникам восстанавливаем маршрут ' + pathText + '.' : 'Вершина ' + r.target + ' осталась с меткой ∞: из ' + r.source + ' она недостижима.';
        output.innerHTML = '<div class="eyebrow">РЕЗУЛЬТАТ</div><h3>' + (r.reachable ? esc(nf(r.distance, 2)) + ' км' : 'Путь не найден') + '</h3><p class="practice-summary">' + esc(r.reachable ? pathText : 'Проверь закрытые участки сети.') + '</p>' + graphSvg(r, nf, esc) + '<p class="practice-note">Зелёные линии — найденный путь. Пунктир — закрытая дорога.</p><h4>Как получен ответ</h4><ol class="practice-steps"><li>В начальной вершине ' + esc(r.source) + ' расстояние равно 0; в остальных — ∞.</li><li>На каждом шаге выбираем непосещённую вершину с наименьшей меткой и проверяем пути через неё: d(v) = min(d(v), d(u) + вес дороги).</li><li>' + esc(initial) + '</li><li><strong>' + esc(finalText) + '</strong></li></ol><h4>Шаги алгоритма</h4><div class="practice-table-wrap"><table class="practice-table"><caption>Метки после обработки выбранной вершины. Жирным — окончательные расстояния.</caption><thead><tr><th scope="col">Шаг</th><th scope="col">Выбрана</th>' + labels.map(function (x) { return '<th scope="col">d(' + x + ')</th>'; }).join('') + '</tr></thead><tbody>' + r.steps.map(function (step, i) { return '<tr><th scope="row">' + (i || 'Старт') + '</th><td>' + (step.selected || '—') + '</td>' + step.distances.map(function (d, j) { const text = Number.isFinite(d) ? esc(nf(d, 2)) : '∞'; return '<td>' + (step.settled[j] ? '<strong>' + text + '</strong>' : text) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table></div><details><summary>Пересчёт расстояний по дорогам</summary><ol class="practice-steps">' + r.steps.slice(1).map(function (step) { return '<li>Выбрана вершина ' + step.selected + ': ' + (step.updates.length ? step.updates.map(function (u) { return 'd(' + u.to + '): ' + (Number.isFinite(u.before) ? nf(u.before, 2) : '∞') + ' → ' + nf(u.after, 2) + ' через ' + u.from; }).map(esc).join('; ') : 'более короткие пути не найдены') + '.</li>'; }).join('') + '</ol></details>';
        if (record && r.reachable && ctx.recordRun) ctx.recordRun('graph', r.distance);
      } catch (e) {
        output.innerHTML = ''; error.textContent = e.message; error.hidden = false;
      }
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); calculate(true); });
    form.addEventListener('input', function () { calculate(false); });
    root.querySelector('#practice-graph-reset').addEventListener('click', function () { form.reset(); calculate(false); });
    calculate(false);
  }

  const paretoDefaults = {
    riskLimit: 6,
    projects: [
      { name: 'A', income: 12, risk: 6 }, { name: 'B', income: 9, risk: 3 },
      { name: 'C', income: 15, risk: 9 }, { name: 'D', income: 10, risk: 5 },
      { name: 'E', income: 7, risk: 2 }, { name: 'F', income: 13, risk: 8 },
      { name: 'G', income: 11, risk: 7 }, { name: 'H', income: 8, risk: 4 }
    ]
  };

  function dominates(a, b) {
    return a.income >= b.income && a.risk <= b.risk && (a.income > b.income || a.risk < b.risk);
  }

  function solvePareto(input) {
    const riskLimit = finiteNumber(input.riskLimit, 'Предельный риск', 0, 1000);
    if (!Array.isArray(input.projects) || input.projects.length < 1 || input.projects.length > 30) throw new Error('Укажи от 1 до 30 проектов.');
    const names = new Set();
    const projects = input.projects.map(function (project) {
      const name = String(project.name);
      if (!/^[A-Z][A-Z0-9]{0,5}$/.test(name) || names.has(name)) throw new Error('Имена проектов должны быть уникальными латинскими обозначениями.');
      names.add(name);
      return { name: name, income: finiteNumber(project.income, 'Доходность ' + name, -100, 1000), risk: finiteNumber(project.risk, 'Риск ' + name, 0, 1000) };
    });
    const analysis = projects.map(function (project) {
      return { project: project, by: projects.filter(function (other) { return dominates(other, project); }) };
    });
    const front = analysis.filter(function (row) { return !row.by.length; }).map(function (row) { return row.project; }).sort(function (a, b) { return a.risk - b.risk || a.income - b.income || a.name.localeCompare(b.name); });
    const dominated = analysis.filter(function (row) { return row.by.length; });
    const eligible = projects.filter(function (project) { return project.risk <= riskLimit; });
    const maxIncome = eligible.length ? Math.max.apply(null, eligible.map(function (p) { return p.income; })) : null;
    const highest = eligible.filter(function (project) { return project.income === maxIncome; });
    const leastRisk = highest.length ? Math.min.apply(null, highest.map(function (p) { return p.risk; })) : null;
    const best = highest.filter(function (project) { return project.risk === leastRisk; });
    return { projects: projects, riskLimit: riskLimit, front: front, dominated: dominated, eligible: eligible, maxIncome: maxIncome, best: best, analysis: analysis };
  }

  function paretoSvg(result, nf, esc) {
    const width = 380, height = 320, left = 49, top = 32, chartWidth = 303, chartHeight = 235;
    const maxRisk = Math.max(1, result.riskLimit, ...result.projects.map(function (p) { return p.risk; })) * 1.1;
    const minIncome = Math.min(0, ...result.projects.map(function (p) { return p.income; }));
    const maxIncome = Math.max(1, ...result.projects.map(function (p) { return p.income; }));
    const span = Math.max(1, maxIncome - minIncome), yMin = minIncome - span * .07, yMax = maxIncome + span * .12;
    const X = function (x) { return left + x / maxRisk * chartWidth; }, Y = function (y) { return top + (yMax - y) / (yMax - yMin) * chartHeight; };
    const frontNames = result.front.map(function (p) { return p.name; }), bestNames = result.best.map(function (p) { return p.name; });
    let svg = '<svg viewBox="0 0 ' + width + ' ' + height + '" style="display:block;width:100%;height:auto;max-width:640px;margin:auto" role="img" aria-labelledby="practice-pareto-title practice-pareto-description"><title id="practice-pareto-title">Проекты и фронт Парето</title><desc id="practice-pareto-description">По горизонтали риск, по вертикали доходность. Парето-проекты: ' + esc(frontNames.join(', ')) + '. Ограничение риска: ' + esc(nf(result.riskLimit, 2)) + ' процентов.</desc>';
    svg += '<rect x="' + left + '" y="' + top + '" width="' + Math.max(0, X(result.riskLimit) - left) + '" height="' + chartHeight + '" fill="#c8fb7e" opacity=".035"/>';
    for (let i = 0; i <= 4; i++) {
      const x = maxRisk * i / 4, y = yMin + (yMax - yMin) * i / 4;
      svg += '<line x1="' + X(x) + '" y1="' + top + '" x2="' + X(x) + '" y2="' + (top + chartHeight) + '" stroke="#4b6972" opacity=".35"/><text x="' + X(x) + '" y="' + (top + chartHeight + 22) + '" fill="#a8c1c3" font-size="14" text-anchor="middle">' + esc(nf(x, 1)) + '</text>';
      svg += '<line x1="' + left + '" y1="' + Y(y) + '" x2="' + (left + chartWidth) + '" y2="' + Y(y) + '" stroke="#4b6972" opacity=".35"/><text x="' + (left - 7) + '" y="' + (Y(y) + 4) + '" fill="#a8c1c3" font-size="14" text-anchor="end">' + esc(nf(y, 1)) + '</text>';
    }
    svg += '<text x="' + left + '" y="17" fill="#dbe9e6" font-size="15">Доходность, %</text><text x="' + (left + chartWidth) + '" y="313" fill="#dbe9e6" font-size="15" text-anchor="end">Риск, %</text>';
    svg += '<line x1="' + X(result.riskLimit) + '" y1="' + top + '" x2="' + X(result.riskLimit) + '" y2="' + (top + chartHeight) + '" stroke="#83d9e4" stroke-width="1.5" stroke-dasharray="5 4"/>';
    svg += '<polyline points="' + result.front.map(function (p) { return X(p.risk) + ',' + Y(p.income); }).join(' ') + '" fill="none" stroke="#c8fb7e" stroke-width="2" stroke-dasharray="4 4" opacity=".8"/>';
    const groups = new Map();
    result.projects.forEach(function (p) {
      const key = p.risk + ':' + p.income;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    });
    groups.forEach(function (points) {
      const p = points[0], isFront = frontNames.includes(p.name), isBest = points.some(function (point) { return bestNames.includes(point.name); });
      const x = X(p.risk), y = Y(p.income), name = points.map(function (point) { return point.name; }).join(', ');
      if (isBest) svg += '<circle cx="' + x + '" cy="' + y + '" r="12" fill="none" stroke="#83d9e4" stroke-width="2"/>';
      svg += '<circle cx="' + x + '" cy="' + y + '" r="5.5" fill="' + (isFront ? '#c8fb7e' : '#9aabb0') + '"/><text x="' + (x + (x > left + chartWidth * .9 ? -10 : 9)) + '" y="' + (y - 10) + '" text-anchor="' + (x > left + chartWidth * .9 ? 'end' : 'start') + '" fill="' + (isFront ? '#dcffae' : '#c0d0d3') + '" font-size="17" font-weight="600" paint-order="stroke" stroke="#101d23" stroke-width="4">' + esc(name) + '</text>';
    });
    return svg + '</svg>';
  }

  function mountPareto(ctx) {
    const root = ctx.root, nf = ctx.nf, esc = ctx.esc;
    root.innerHTML = '<div class="practice-grid"><section class="practice-panel"><div class="eyebrow">ЛЕКЦИЯ 15 / МНОГОКРИТЕРИАЛЬНЫЙ ВЫБОР</div><h3>Доходность и риск</h3><p>Восемь учебных проектов из лекции. Доходность повышаем, риск уменьшаем. Меняй показатели и посмотри, какие варианты остаются на фронте Парето.</p><form id="practice-pareto-form" novalidate><div class="practice-table-wrap"><table class="practice-table"><caption>Исходные данные проектов</caption><thead><tr><th scope="col">Проект</th><th scope="col">Доходность, %</th><th scope="col">Риск, %</th></tr></thead><tbody>' + paretoDefaults.projects.map(function (p, i) { return '<tr><th scope="row">' + p.name + '</th><td><input name="income-' + i + '" type="number" min="-100" max="1000" step="any" value="' + p.income + '" aria-label="Доходность проекта ' + p.name + ', процентов"></td><td><input name="risk-' + i + '" type="number" min="0" max="1000" step="any" value="' + p.risk + '" aria-label="Риск проекта ' + p.name + ', процентов"></td></tr>'; }).join('') + '</tbody></table></div><label class="practice-field">Предельный риск, %<input name="riskLimit" type="number" min="0" max="1000" step="any" value="6" aria-label="Предельный риск, процентов"></label><div class="practice-actions"><button class="btn btn-primary" type="submit">Сравнить проекты</button><button class="btn btn-ghost" type="button" id="practice-pareto-reset">Сброс</button></div><p class="practice-note">Из допустимых проектов выбираем максимальную доходность; при равенстве — меньший риск. Это учебный пример многокритериальной оптимизации.</p></form><p class="practice-error" role="alert" hidden></p></section><section class="practice-panel practice-result" aria-live="polite" aria-label="Результат сравнения проектов"></section></div>';
    const form = root.querySelector('form'), output = root.querySelector('.practice-result'), error = root.querySelector('.practice-error');
    function field(name) { return form.elements.namedItem(name); }
    function calculate(record) {
      try {
        const projects = paretoDefaults.projects.map(function (p, i) { return { name: p.name, income: field('income-' + i).value, risk: field('risk-' + i).value }; });
        const r = solvePareto({ projects: projects, riskLimit: field('riskLimit').value });
        error.hidden = true; error.textContent = '';
        const bestNames = r.best.map(function (p) { return p.name; }).join(', '), frontNames = r.front.map(function (p) { return p.name; }).join(', ');
        const recommendation = r.best.length ? 'Доходность ' + nf(r.best[0].income, 2) + '%, риск ' + nf(r.best[0].risk, 2) + '%.' : 'Ни один проект не укладывается в заданный предел риска.';
        const decision = r.best.length ? 'Из допустимых выбираем ' + bestNames + ': доходность ' + nf(r.best[0].income, 2) + '%. При одинаковой доходности предпочитаем меньший риск.' : 'Допустимых проектов нет: увеличь предельный риск или измени исходные данные.';
        output.innerHTML = '<div class="eyebrow">РЕЗУЛЬТАТ ПРИ РИСКЕ ≤ ' + esc(nf(r.riskLimit, 2)) + '%</div><h3>' + (r.best.length ? 'Проект' + (r.best.length > 1 ? 'ы ' : ' ') + esc(bestNames) : 'Нет допустимого проекта') + '</h3><p class="practice-summary">' + esc(recommendation) + '</p>' + paretoSvg(r, nf, esc) + '<p class="practice-note">Зелёные точки — Парето-проекты, голубая окружность — выбранный проект, вертикальная линия — предел риска. Точки обозначают отдельные проекты.</p><h4>Как получен ответ</h4><ol class="practice-steps"><li>Сравниваем каждую пару: проект доминирует другой, если доходность не ниже, риск не выше и хотя бы одно неравенство строгое.</li><li>Оставляем недоминируемые проекты: <strong>' + esc(frontNames) + '</strong>. Совпадающие по обоим показателям проекты не доминируют друг друга.</li><li>При риске не выше ' + esc(nf(r.riskLimit, 2)) + '% допустимы: ' + esc(r.eligible.length ? r.eligible.map(function (p) { return p.name; }).join(', ') : 'нет проектов') + '.</li><li>' + esc(decision) + '</li></ol><h4>Проверка каждого проекта</h4><div class="practice-table-wrap"><table class="practice-table"><thead><tr><th scope="col">Проект</th><th scope="col">Доходность</th><th scope="col">Риск</th><th scope="col">Сравнение</th></tr></thead><tbody>' + r.analysis.map(function (row) { const p = row.project; return '<tr><th scope="row">' + esc(p.name) + '</th><td>' + esc(nf(p.income, 2)) + '%</td><td>' + esc(nf(p.risk, 2)) + '%</td><td>' + (row.by.length ? 'Доминируется: ' + esc(row.by.map(function (q) { return q.name; }).join(', ')) : '<strong>Парето</strong>') + '</td></tr>'; }).join('') + '</tbody></table></div>' + (r.dominated.length ? '<h4>Почему исключены эти варианты</h4><ul class="practice-steps">' + r.dominated.map(function (row) { const a = row.by[0], b = row.project; return '<li>' + esc(a.name + ' доминирует ' + b.name + ': доходность ' + nf(a.income, 2) + '% ≥ ' + nf(b.income, 2) + '%, риск ' + nf(a.risk, 2) + '% ≤ ' + nf(b.risk, 2) + '%. Хотя бы одно преимущество строгое.') + '</li>'; }).join('') + '</ul>' : '<p class="practice-note">Все проекты лежат на фронте Парето: улучшение одного критерия не даёт преимущества сразу по обоим.</p>');
        if (record && r.best.length && ctx.recordRun) ctx.recordRun('pareto', r.best[0].income);
      } catch (e) {
        output.innerHTML = ''; error.textContent = e.message; error.hidden = false;
      }
    }
    form.addEventListener('submit', function (e) { e.preventDefault(); calculate(true); });
    form.addEventListener('input', function () { calculate(false); });
    root.querySelector('#practice-pareto-reset').addEventListener('click', function () { form.reset(); calculate(false); });
    calculate(false);
  }

  P.register({ id: 'graph', title: 'Кратчайший путь', lecture: '14', description: 'Дейкстра: дороги, расстояния, маршрут и таблица шагов.', mount: mountGraph, solve: solveGraph, defaults: graphDefaults });
  P.register({ id: 'pareto', title: 'Фронт Парето', lecture: '15', description: 'Сравнение проектов по доходности и риску с выбором допустимого решения.', mount: mountPareto, solve: solvePareto, defaults: paretoDefaults });
}());
