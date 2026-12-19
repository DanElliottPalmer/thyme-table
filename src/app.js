(function () {
  const STORE = 'food-prep-schedule.plan';
  const NAME_WIDTH = 148;
  const MIN_HOUR = 104;
  const $ = (id) => document.getElementById(id);
  const editor = $('plan-text');
  const stage = $('stage');

  let plan;

  function save() {
    try {
      localStorage.setItem(STORE, editor.value);
      $('save-state').textContent = 'Saved in this browser';
    } catch {
      $('save-state').textContent = 'Not saved: this browser is blocking storage';
    }
  }

  function showErrors() {
    $('errors').replaceChildren(...plan.errors.map((e) => Timeline.el('li', '', `Line ${e.line}: ${e.message}`)));
  }

  function render() {
    plan = Plan.parsePlan(editor.value);
    document.title = plan.title || 'Dinner plan';
    $('title').textContent = plan.title || 'Dinner plan';
    showErrors();
    const span = Plan.timeWindow(plan, 30);
    const width = Math.max(stage.clientWidth, NAME_WIDTH + ((span.to - span.from) / 60) * MIN_HOUR);
    Timeline.draw(stage, plan, { width, nameWidth: NAME_WIDTH, span });
  }

  function load() {
    try { return localStorage.getItem(STORE); } catch { return null; }
  }

  editor.value = load() ?? window.SAMPLE_PLAN;
  editor.addEventListener('input', () => { render(); save(); });
  new ResizeObserver(() => render()).observe(stage);
  render();
})();
