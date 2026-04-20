// test-runner.js - ブラウザ用ミニマルテストフレームワーク

const suites = [];
let currentSuite = null;

export function describe(name, fn) {
  currentSuite = { name, tests: [] };
  suites.push(currentSuite);
  fn();
  currentSuite = null;
}

export function it(name, fn) {
  if (!currentSuite) throw new Error('it() must be called inside describe()');
  currentSuite.tests.push({ name, fn });
}

function formatValue(v) {
  if (typeof v === 'number') return String(v);
  try {
    return JSON.stringify(v);
  } catch {
    return String(v);
  }
}

export const assert = {
  ok(cond, msg) {
    if (!cond) throw new Error(msg || `expected truthy, got ${formatValue(cond)}`);
  },
  equal(a, b, msg) {
    if (a !== b) throw new Error(msg || `expected ${formatValue(a)} === ${formatValue(b)}`);
  },
  near(a, b, eps = 1e-6, msg) {
    if (Math.abs(a - b) > eps) throw new Error(msg || `expected ${a} ≈ ${b} (eps=${eps})`);
  },
  notNull(v, msg) {
    if (v === null || v === undefined) throw new Error(msg || `expected not null, got ${formatValue(v)}`);
  },
  isNull(v, msg) {
    if (v !== null && v !== undefined) throw new Error(msg || `expected null/undefined, got ${formatValue(v)}`);
  },
  isTrue(v, msg) {
    if (v !== true) throw new Error(msg || `expected true, got ${formatValue(v)}`);
  },
  isFalse(v, msg) {
    if (v !== false) throw new Error(msg || `expected false, got ${formatValue(v)}`);
  },
  throws(fn, msg) {
    let threw = false;
    try { fn(); } catch { threw = true; }
    if (!threw) throw new Error(msg || 'expected function to throw');
  }
};

let summary = { pass: 0, fail: 0 };

function runSuites() {
  summary = { pass: 0, fail: 0 };
  const results = [];
  for (const suite of suites) {
    const suiteResult = { name: suite.name, tests: [] };
    for (const t of suite.tests) {
      try {
        t.fn();
        suiteResult.tests.push({ name: t.name, pass: true });
        summary.pass++;
      } catch (e) {
        suiteResult.tests.push({ name: t.name, pass: false, error: e.message });
        summary.fail++;
      }
    }
    results.push(suiteResult);
  }
  return results;
}

export function renderResults(container) {
  const results = runSuites();
  container.innerHTML = '';
  for (const suite of results) {
    const s = document.createElement('div');
    s.className = 'suite';
    const h = document.createElement('h3');
    h.textContent = suite.name;
    s.appendChild(h);
    for (const t of suite.tests) {
      const row = document.createElement('div');
      row.className = t.pass ? 'test pass' : 'test fail';
      row.innerHTML = (t.pass ? '<span class="mark">✓</span> ' : '<span class="mark">✗</span> ') +
        `<span>${t.name}</span>` + (t.pass ? '' : `<pre>${t.error}</pre>`);
      s.appendChild(row);
    }
    container.appendChild(s);
  }
}

export function getSummary() {
  const total = summary.pass + summary.fail;
  return summary.fail === 0
    ? `${summary.pass}/${total} passed — All tests passed!`
    : `${summary.pass}/${total} passed (${summary.fail} failed)`;
}
