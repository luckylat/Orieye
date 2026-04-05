// test-runner.js - ミニマルテストフレームワーク（ブラウザ用）

const EPS = 1e-6;

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;
let currentSuite = '';
const results = [];

export function describe(name, fn) {
  currentSuite = name;
  const group = { name, tests: [] };
  results.push(group);
  fn();
  currentSuite = '';
}

export function it(name, fn) {
  totalTests++;
  try {
    fn();
    passedTests++;
    results[results.length - 1].tests.push({ name, passed: true });
  } catch (e) {
    failedTests++;
    results[results.length - 1].tests.push({ name, passed: false, error: e.message });
  }
}

export const assert = {
  ok(val, msg) {
    if (!val) throw new Error(msg || `Expected truthy, got ${val}`);
  },
  equal(a, b, msg) {
    if (a !== b) throw new Error(msg || `Expected ${b}, got ${a}`);
  },
  near(a, b, msg, eps = EPS) {
    if (Math.abs(a - b) > eps) throw new Error(msg || `Expected ~${b}, got ${a} (diff=${Math.abs(a - b)})`);
  },
  notNull(val, msg) {
    if (val === null || val === undefined) throw new Error(msg || `Expected non-null`);
  },
  isNull(val, msg) {
    if (val !== null && val !== undefined) throw new Error(msg || `Expected null, got ${val}`);
  },
  isTrue(val, msg) {
    if (val !== true) throw new Error(msg || `Expected true, got ${val}`);
  },
  isFalse(val, msg) {
    if (val !== false) throw new Error(msg || `Expected false, got ${val}`);
  },
  throws(fn, msg) {
    try { fn(); } catch (e) { return; }
    throw new Error(msg || 'Expected function to throw');
  }
};

export function renderResults(container) {
  container.innerHTML = '';

  const summary = document.createElement('div');
  summary.className = 'test-summary ' + (failedTests === 0 ? 'all-pass' : 'has-fail');
  summary.textContent = `${passedTests}/${totalTests} passed` +
    (failedTests > 0 ? ` (${failedTests} failed)` : ' — All tests passed!');
  container.appendChild(summary);

  for (const group of results) {
    const section = document.createElement('div');
    section.className = 'test-group';

    const title = document.createElement('h3');
    title.textContent = group.name;
    section.appendChild(title);

    for (const test of group.tests) {
      const row = document.createElement('div');
      row.className = 'test-row ' + (test.passed ? 'pass' : 'fail');
      row.innerHTML = `<span class="test-icon">${test.passed ? '\u2713' : '\u2717'}</span>
        <span class="test-name">${test.name}</span>
        ${test.error ? `<span class="test-error">${test.error}</span>` : ''}`;
      section.appendChild(row);
    }

    container.appendChild(section);
  }
}

export function getSummary() {
  return { total: totalTests, passed: passedTests, failed: failedTests };
}
