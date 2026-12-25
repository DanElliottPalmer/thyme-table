// Which plan is open in this tab, whether it is saved or shared, and its
// status. What the plan says and its ticks belong to the page, which hands them
// over to be kept.
//
// The status is null when all is well, or else 'shared', 'damagedLink' or
// 'notSaved'.
export function createSession({ plans, saved, sharing }, { onStatus, sample }) {
  let openId = null;

  // A refresh should bring back the plan that is open, not the link it came from.
  function remember(id) {
    openId = id;
    saved.writeOpenPlanId(id);
    sharing.forgetSharedPlan();
  }

  async function list() {
    try {
      return await plans.readPlans();
    } catch {
      return [];
    }
  }

  function open({ id }) {
    remember(id);
    onStatus(null);
  }

  // Nothing is stored until something is typed, so this leaves no empty plans.
  function startNew() {
    openId = null;
    sharing.forgetSharedPlan();
    onStatus(null);
  }

  async function keep({ text, ticks }) {
    remember(openId ?? plans.createPlanId());
    try {
      await plans.writePlan({ changedAt: Date.now(), id: openId, text, ticks: [...ticks] });
      onStatus(null);
    } catch {
      onStatus('notSaved');
    }
  }

  // Ticking isn't changing the plan, so a shared one isn't kept for it. Its
  // ticks last until the tab is closed.
  async function keepTicks({ text, ticks }) {
    if (openId === null) saved.writeSharedTicks(text, [...ticks]);
    else await keep({ text, ticks });
  }

  async function openLast(ownPlans) {
    const lastId = saved.readOpenPlanId();
    const last = ownPlans.find(({ id }) => id === lastId) ?? ownPlans[0];
    if (last) {
      open(last);
      return last;
    }
    const example = { text: sample, ticks: [] };
    await keep(example);
    return example;
  }

  // Stored only once it is changed or kept, so that a look at someone's plan
  // doesn't add it to your own.
  function openShared(text, ownPlans) {
    const samePlan = ownPlans.find((plan) => plan.text === text);
    if (samePlan) {
      open(samePlan);
      return samePlan;
    }
    onStatus('shared');
    return { text, ticks: saved.readSharedTicks(text) };
  }

  // The plan to show when the page opens. One from a link is there to be read,
  // so it opens in the preview.
  async function start() {
    const ownPlans = await list();
    let shared = null;
    let isDamaged = false;
    try {
      shared = await sharing.readSharedPlan();
    } catch {
      isDamaged = true;
    }
    if (shared !== null) return { opensInPreview: true, plan: openShared(shared, ownPlans) };
    const plan = await openLast(ownPlans);
    if (isDamaged) onStatus('damagedLink');
    return { opensInPreview: false, plan };
  }

  // Opens the plan changed last of those left, or a new one, and returns it.
  async function deleteOpen() {
    await plans.deletePlan(openId);
    const [latest = null] = await list();
    if (latest) open(latest);
    else startNew();
    return latest;
  }

  return {
    deleteOpen,
    isOpen: (id) => id === openId,
    isSaved: () => openId !== null,
    keep,
    keepTicks,
    list,
    open,
    start,
    startNew,
  };
}
