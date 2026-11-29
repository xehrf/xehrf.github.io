(function () {
  'use strict';

  const P = window.OptimaPractice;
  const EPS = 1e-9;
  const integerDefaults = { c1: 3, c2: 5, b1: 10, b2: 26 };
  const dynamicDefaults = {
    budget: 5,
    profits: [[0, 4, 7, 9, 11, 12], [0, 3, 6, 10, 12, 13], [0, 5, 8, 10, 11, 12]]
  };

  function finiteNumber(value, label, min, max, integer) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (integer && !Number.isInteger(value))) {
      throw new Error(label + ': введи ' + (integer ? 'целое число' : 'число') + ' от ' + min + ' до ' + max + '.');
    }
    return value;
  }

  function readNumber(input, label, min, max, integer) {
    if (input.value.trim() === '') throw new Error(label + ': поле не должно быть пустым.');
    return finiteNumber(Number(input.value), label, min, max, integer);
  }

  function solveInteger(input) {
    const c1 = finiteNumber(input.c1, 'Прибыль c₁', 0, 1000, false);
    const c2 = finiteNumber(input.c2, 'Прибыль c₂', 0, 1000, false);
    const b1 = finiteNumber(input.b1, 'Первый ресурс b₁', 0, 100, true);
    const b2 = finiteNumber(input.b2, 'Второй ресурс b₂', 0, 100, true);
    const maxX2 = Math.min(b1, Math.floor(b2 / 4));
    const rows = [];
    let best = null;
    let checked = 0;
    let optimalCount = 0;

    // Every feasible integer pair is inspected; the bounded model has at most 2,601 pairs.
    for (let x2 = 0; x2 <= maxX2; x2++) {
      const maxX1 = Math.floor(Math.min(b1 - x2, b2 - 4 * x2));
      let row = null;
      for (let x1 = 0; x1 <= maxX1; x1++) {
        const z = c1 * x1 + c2 * x2;
        checked++;
        if (!row || z > row.z + EPS) row = { x1, x2, z, maxX1 };
        if (!best || z > best.z + EPS) {
          best = { x1, x2, z };
          optimalCount = 1;
        } else if (Math.abs(z - best.z) <= EPS) {
          optimalCount++;
        }
      }
      rows.push(row);
    }

    // The bounded linear relaxation reaches its optimum at a vertex.
    const lines = [[1, 1, b1], [1, 4, b2], [1, 0, 0], [0, 1, 0]];
    const vertices = [];
    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) {
        const [a, b, c] = lines[i];
        const [d, e, f] = lines[j];
        const det = a * e - b * d;
        if (Math.abs(det) < EPS) continue;
        const x1 = (c * e - b * f) / det;
        const x2 = (a * f - c * d) / det;
        if (x1 < -EPS || x2 < -EPS || x1 + x2 > b1 + EPS || x1 + 4 * x2 > b2 + EPS) continue;
        if (vertices.some(v => Math.abs(v.x1 - x1) < EPS && Math.abs(v.x2 - x2) < EPS)) continue;
        vertices.push({ x1: Math.max(0, x1), x2: Math.max(0, x2), z: c1 * x1 + c2 * x2 });
      }
    }
    const relaxation = vertices.reduce((acc, v) => !acc || v.z > acc.z + EPS ? v : acc, null);
    const rounded = { x1: Math.floor(relaxation.x1 + EPS), x2: Math.floor(relaxation.x2 + EPS) };
    rounded.z = c1 * rounded.x1 + c2 * rounded.x2;
    return {
      input: { c1, c2, b1, b2 }, best, relaxation, rounded, vertices, rows,
      checked, optimalCount, maxX2, integralityGap: Math.max(0, relaxation.z - best.z)
    };
  }

  function mountInteger(ctx) {
    const { root, nf, esc, recordRun } = ctx;
    const field = (key, label, max, step) => `<label class="practice-field" for="int-${key}"><span>${label}</span><input id="int-${key}" name="${key}" type="number" min="0" max="${max}" step="${step}" value="${integerDefaults[key]}" required aria-label="${label}"></label>`;
    root.innerHTML = `<div class="practice-grid">
      <section class="practice-panel"><div class="eyebrow">ЛЕКЦИЯ 11 / ЦЕЛЫЕ РЕШЕНИЯ</div><h3>Производственный план</h3>
        <p>Изделия нельзя делить. Сравни точный целый план с решением без требования целочисленности и с простым округлением.</p>
        <div class="formula-block">Z = c₁x₁ + c₂x₂ → max<br>x₁ + x₂ ≤ b₁; x₁ + 4x₂ ≤ b₂<br>x₁, x₂ — целые, неотрицательные</div>
        <form id="integer-form" novalidate><div class="practice-fields">
          ${field('c1', 'Прибыль за изделие 1 · c₁', 1000, '0.1')}${field('c2', 'Прибыль за изделие 2 · c₂', 1000, '0.1')}
          ${field('b1', 'Первый ресурс · b₁', 100, 1)}${field('b2', 'Второй ресурс · b₂', 100, 1)}
        </div><p class="practice-note">Запасы: целые числа от 0 до 100. Прибыль: от 0 до 1000. Проверяются все допустимые целые пары.</p>
        <div class="practice-actions"><button class="btn btn-primary" type="submit">Рассчитать</button><button class="btn btn-ghost" type="reset">Пример из лекции</button></div></form>
        <p class="practice-error" id="integer-error" role="alert" hidden></p>
      </section>
      <section class="practice-panel practice-result" id="integer-result" aria-live="polite" aria-label="Результат целочисленной задачи"></section>
    </div>`;
    const form = root.querySelector('#integer-form');
    const output = root.querySelector('#integer-result');
    const error = root.querySelector('#integer-error');
    function calculate(record) {
      try {
        const r = solveInteger({
          c1: readNumber(form.elements.c1, 'Прибыль c₁', 0, 1000, false),
          c2: readNumber(form.elements.c2, 'Прибыль c₂', 0, 1000, false),
          b1: readNumber(form.elements.b1, 'Первый ресурс b₁', 0, 100, true),
          b2: readNumber(form.elements.b2, 'Второй ресурс b₂', 0, 100, true)
        });
        error.hidden = true;
        error.textContent = '';
        output.hidden = false;
        const b = r.best, lp = r.relaxation, down = r.rounded, x = r.input;
        const roundingText = b.z > down.z + EPS
          ? `Округление теряет ${nf(b.z - down.z, 4)} ед. прибыли относительно лучшего целого плана.`
          : 'Для этих данных округление достигает целого оптимума. В другой задаче это не гарантируется.';
        output.innerHTML = `<div class="eyebrow">ТОЧНЫЙ ЦЕЛЫЙ ОПТИМУМ</div>
          <div class="practice-summary"><strong>Z = ${nf(b.z, 4)}</strong><p>x₁ = ${nf(b.x1)}, x₂ = ${nf(b.x2)}</p></div>
          <p class="practice-note">${r.optimalCount > 1 ? `Равноценных оптимальных целых планов: ${nf(r.optimalCount)}. Показан один из них.` : 'Оптимальный целый план единственный.'}</p>
          <div class="practice-table-wrap"><table class="practice-table"><caption>Целое решение, релаксация и округление</caption><thead><tr><th scope="col">Вариант</th><th scope="col">x₁</th><th scope="col">x₂</th><th scope="col">Z</th></tr></thead><tbody>
            <tr><th scope="row">Без целочисленности</th><td>${nf(lp.x1, 4)}</td><td>${nf(lp.x2, 4)}</td><td>${nf(lp.z, 4)}</td></tr>
            <tr><th scope="row">Округление вниз</th><td>${nf(down.x1)}</td><td>${nf(down.x2)}</td><td>${nf(down.z, 4)}</td></tr>
            <tr><th scope="row">Лучший целый план</th><td>${nf(b.x1)}</td><td>${nf(b.x2)}</td><td>${nf(b.z, 4)}</td></tr>
          </tbody></table></div>
          <h4>Решение по шагам</h4><ol class="practice-steps">
            <li><strong>Снимаем требование целочисленности.</strong> Проверяем ${r.vertices.length} ${r.vertices.length === 1 ? 'вершину' : 'вершин'} допустимой области. Лучший непрерывный план: (${nf(lp.x1, 4)}; ${nf(lp.x2, 4)}), Z = ${nf(lp.z, 4)}. Это верхняя оценка для целых решений.</li>
            <li><strong>Перебираем целые планы.</strong> x₂ меняется от 0 до ${r.maxX2}. Для каждого x₂ проверяем x₁ от 0 до ⌊min(b₁ − x₂; b₂ − 4x₂)⌋. Всего проверено ${nf(r.checked)} допустимых пар.</li>
            <li><strong>Выбираем наибольшую прибыль.</strong> ${nf(x.c1, 4)} · ${b.x1} + ${nf(x.c2, 4)} · ${b.x2} = ${nf(b.z, 4)}. ${roundingText}</li>
            <li><strong>Проверяем ограничения.</strong> ${b.x1} + ${b.x2} = ${b.x1 + b.x2} ≤ ${x.b1}; ${b.x1} + 4 · ${b.x2} = ${b.x1 + 4 * b.x2} ≤ ${x.b2}. Отрыв от непрерывного оптимума: ${nf(r.integralityGap, 4)}.</li>
          </ol>
          <details><summary>Лучший целый план для каждого x₂</summary><div class="practice-table-wrap"><table class="practice-table"><caption>Результаты полного перебора</caption><thead><tr><th scope="col">x₂</th><th scope="col">Допустимый x₁</th><th scope="col">Лучший x₁</th><th scope="col">Прибыль Z</th></tr></thead><tbody>${r.rows.map(row => `<tr${Math.abs(row.z - b.z) <= EPS ? ' class="practice-best"' : ''}><th scope="row">${row.x2}</th><td>0…${row.maxX1}</td><td>${row.x1}</td><td>${nf(row.z, 4)}</td></tr>`).join('')}</tbody></table></div></details>
          <p class="practice-note">Учебная задача решена полным перебором. Для больших моделей в лекции рассматриваются ветви и границы и отсечения Гомори.</p>`;
        if (record && recordRun) recordRun('integer', b.z);
        return r;
      } catch (e) {
        output.hidden = true;
        output.textContent = '';
        error.hidden = false;
        error.textContent = e.message;
        return null;
      }
    }
    form.addEventListener('submit', e => { e.preventDefault(); calculate(true); });
    form.addEventListener('input', () => calculate(false));
    form.addEventListener('reset', e => {
      e.preventDefault();
      Object.keys(integerDefaults).forEach(key => { form.elements[key].value = integerDefaults[key]; });
      calculate(false);
    });
    calculate(false);
  }

  function solveDynamic(input) {
    const budget = finiteNumber(input.budget, 'Бюджет', 0, 5, true);
    if (!Array.isArray(input.profits) || input.profits.length !== 3 || input.profits.some(row => !Array.isArray(row) || row.length !== 6)) {
      throw new Error('Нужны три строки прибылей для вложений от 0 до 5 млн.');
    }
    const profits = input.profits.map((row, i) => row.map((v, j) => finiteNumber(v, `Прибыль предприятия ${i + 1} при вложении ${j} млн`, 0, 1000, false)));
    if (profits.some(row => row[0] !== 0)) throw new Error('В этой модели прирост прибыли при нулевых вложениях равен 0.');
    const values = Array.from({ length: 3 }, () => Array(budget + 1).fill(0));
    const choices = Array.from({ length: 3 }, () => Array.from({ length: budget + 1 }, () => []));
    const candidates = Array.from({ length: 3 }, () => Array.from({ length: budget + 1 }, () => []));
    for (let s = 0; s <= budget; s++) {
      values[2][s] = profits[2][s];
      choices[2][s] = [s];
      candidates[2][s] = [{ investment: s, own: profits[2][s], future: 0, total: profits[2][s] }];
    }
    for (let i = 1; i >= 0; i--) {
      for (let s = 0; s <= budget; s++) {
        let best = -Infinity;
        for (let allocation = 0; allocation <= s; allocation++) {
          const total = profits[i][allocation] + values[i + 1][s - allocation];
          candidates[i][s].push({ investment: allocation, own: profits[i][allocation], future: values[i + 1][s - allocation], total });
          if (total > best + EPS) { best = total; choices[i][s] = [allocation]; }
          else if (Math.abs(total - best) <= EPS) choices[i][s].push(allocation);
        }
        values[i][s] = best;
      }
    }
    const allocation = [];
    const path = [];
    let remaining = budget;
    for (let i = 0; i < 3; i++) {
      const investment = choices[i][remaining][0];
      path.push({ enterprise: i + 1, before: remaining, investment, after: remaining - investment, profit: profits[i][investment] });
      allocation.push(investment);
      remaining -= investment;
    }
    let optimumCount = 0;
    function countTies(i, s) {
      if (i === 2) { optimumCount++; return; }
      choices[i][s].forEach(x => countTies(i + 1, s - x));
    }
    countTies(0, budget);
    return { budget, profits, values, choices, candidates, allocation, path, total: values[0][budget], optimumCount };
  }

  function mountDynamic(ctx) {
    const { root, nf, esc, recordRun } = ctx;
    root.innerHTML = `<div class="practice-grid">
      <section class="practice-panel"><div class="eyebrow">ЛЕКЦИЯ 12 / ПРИНЦИП БЕЛЛМАНА</div><h3>Распределение инвестиций</h3>
        <p>Распредели бюджет между тремя предприятиями. В таблице указан прирост прибыли при каждом объёме вложений. Меняй доходы и сравнивай стратегии.</p>
        <form id="dynamic-form" novalidate><label class="practice-field" for="dp-budget"><span>Общий бюджет, млн ден. ед.</span><select id="dp-budget" name="budget" aria-label="Общий бюджет, млн ден. ед.">${[0, 1, 2, 3, 4, 5].map(v => `<option value="${v}"${v === 5 ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
        <div class="practice-table-wrap"><table class="practice-table"><caption>Прирост прибыли, млн ден. ед.</caption><thead><tr><th scope="col">Вложения x</th><th scope="col">Предприятие 1</th><th scope="col">Предприятие 2</th><th scope="col">Предприятие 3</th></tr></thead><tbody>
          ${[0, 1, 2, 3, 4, 5].map(j => `<tr><th scope="row">${j} млн</th>${[0, 1, 2].map(i => `<td>${j === 0 ? '<span aria-label="Прибыль при нулевых вложениях">0</span>' : `<input type="number" name="p${i}-${j}" min="0" max="1000" step="0.1" value="${dynamicDefaults.profits[i][j]}" required aria-label="Прибыль предприятия ${i + 1} при вложении ${j} млн">`}</td>`).join('')}</tr>`).join('')}
        </tbody></table></div>
        <p class="practice-note">Бюджет распределяется полностью, шаг вложений — 1 млн. При нулевых вложениях прирост прибыли равен 0. Остальные значения можно менять от 0 до 1000; строки сверх бюджета в расчёте не участвуют.</p>
        <div class="practice-actions"><button class="btn btn-primary" type="submit">Рассчитать</button><button class="btn btn-ghost" type="reset">Пример из лекции</button></div></form>
        <p class="practice-error" id="dynamic-error" role="alert" hidden></p>
      </section>
      <section class="practice-panel practice-result" id="dynamic-result" aria-live="polite" aria-label="Результат распределения ресурсов"></section>
    </div>`;
    const form = root.querySelector('#dynamic-form');
    const output = root.querySelector('#dynamic-result');
    const error = root.querySelector('#dynamic-error');
    function calculate(record) {
      try {
        const profits = [0, 1, 2].map(i => [0, ...[1, 2, 3, 4, 5].map(j => readNumber(form.elements[`p${i}-${j}`], `Прибыль предприятия ${i + 1}, вложение ${j} млн`, 0, 1000, false))]);
        const r = solveDynamic({ budget: readNumber(form.elements.budget, 'Бюджет', 0, 5, true), profits });
        error.hidden = true;
        error.textContent = '';
        output.hidden = false;
        const allocationText = r.allocation.map(x => nf(x)).join('; ');
        output.innerHTML = `<div class="eyebrow">ОПТИМАЛЬНОЕ РАСПРЕДЕЛЕНИЕ</div><div class="practice-summary"><strong>${nf(r.total, 4)} млн</strong><p>Максимальный прирост прибыли</p><p>Вложения: (${allocationText}) млн</p></div>
          <p class="practice-note">${r.optimumCount === 1 ? 'Оптимальная стратегия единственная.' : `Оптимальных стратегий: ${r.optimumCount}. Показана одна из равноценных.`}</p>
          <h4>Решение по шагам</h4><ol class="practice-steps">
            <li><strong>Начинаем с третьего предприятия.</strong> Ему передаётся весь остаток s, поэтому F₃(s) = f₃(s). Для остатка ${r.budget} млн: F₃(${r.budget}) = ${nf(r.values[2][r.budget], 4)}.</li>
            <li><strong>Подключаем второе предприятие.</strong> Для каждого остатка s проверяем x₂ = 0…s: F₂(s) = max[f₂(x₂) + F₃(s − x₂)]. Например, F₂(${r.budget}) = ${nf(r.values[1][r.budget], 4)} при x₂ = ${r.choices[1][r.budget].join(' или ')}.</li>
            <li><strong>Выбираем вложение в первое.</strong> F₁(${r.budget}) = max[f₁(x₁) + F₂(${r.budget} − x₁)] = ${nf(r.total, 4)}. Берём x₁ = ${r.allocation[0]} млн, затем по сохранённым решениям восстанавливаем остальные вложения.</li>
            <li><strong>Проверяем результат.</strong> Бюджет: ${r.allocation.join(' + ')} = ${r.budget} млн. Прибыль: ${r.path.map(p => nf(p.profit, 4)).join(' + ')} = ${nf(r.total, 4)} млн.</li>
          </ol>
          <div class="practice-table-wrap"><table class="practice-table"><caption>Обратный ход: лучшие доходы для каждого остатка</caption><thead><tr><th scope="col">Остаток s</th><th scope="col">F₃(s)</th><th scope="col">F₂(s)</th><th scope="col">F₁(s)</th></tr></thead><tbody>${Array.from({ length: r.budget + 1 }, (_, s) => `<tr><th scope="row">${s} млн</th><td>${nf(r.values[2][s], 4)}</td><td>${nf(r.values[1][s], 4)}</td><td>${nf(r.values[0][s], 4)}</td></tr>`).join('')}</tbody></table></div>
          <p class="practice-note">Fₖ(s) — лучшая суммарная прибыль предприятий с k-го по 3-е при общем остатке s.</p>
          <div class="practice-table-wrap"><table class="practice-table"><caption>Прямой ход: восстановление стратегии</caption><thead><tr><th scope="col">Предприятие</th><th scope="col">Остаток до</th><th scope="col">Вложение</th><th scope="col">Прибыль</th></tr></thead><tbody>${r.path.map(p => `<tr><th scope="row">${p.enterprise}</th><td>${p.before}</td><td>${p.investment}</td><td>${nf(p.profit, 4)}</td></tr>`).join('')}</tbody></table></div>
          <details><summary>Все варианты первого шага для бюджета ${r.budget} млн</summary><div class="practice-table-wrap"><table class="practice-table"><caption>Сравнение f₁(x₁) + F₂(S − x₁)</caption><thead><tr><th scope="col">x₁</th><th scope="col">f₁(x₁)</th><th scope="col">F₂(S − x₁)</th><th scope="col">Сумма</th></tr></thead><tbody>${r.candidates[0][r.budget].map(c => `<tr${Math.abs(c.total - r.total) <= EPS ? ' class="practice-best"' : ''}><th scope="row">${c.investment}</th><td>${nf(c.own, 4)}</td><td>${nf(c.future, 4)}</td><td>${nf(c.total, 4)}</td></tr>`).join('')}</tbody></table></div></details>`;
        if (record && recordRun) recordRun('dynamic', r.total);
        return r;
      } catch (e) {
        output.hidden = true;
        output.textContent = '';
        error.hidden = false;
        error.textContent = e.message;
        return null;
      }
    }
    form.addEventListener('submit', e => { e.preventDefault(); calculate(true); });
    form.addEventListener('input', () => calculate(false));
    form.addEventListener('change', () => calculate(false));
    form.addEventListener('reset', e => {
      e.preventDefault();
      form.elements.budget.value = dynamicDefaults.budget;
      for (let i = 0; i < 3; i++) for (let j = 1; j <= 5; j++) form.elements[`p${i}-${j}`].value = dynamicDefaults.profits[i][j];
      calculate(false);
    });
    calculate(false);
  }

  P.register({
    id: 'integer', title: 'Целочисленная задача', lecture: '11',
    description: 'Целый производственный план, непрерывная релаксация и проверка округления.',
    mount: mountInteger, solve: solveInteger, defaults: integerDefaults
  });
  P.register({
    id: 'dynamic', title: 'Распределение ресурсов', lecture: '12',
    description: 'Три предприятия, таблицы Беллмана и восстановление лучшей стратегии.',
    mount: mountDynamic, solve: solveDynamic, defaults: dynamicDefaults
  });
})();
