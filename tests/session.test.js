import test from 'node:test';
import assert from 'node:assert/strict';
import { createSession } from '../src/session.js';

// A browser's storage and address, kept in memory.
function createBrowser({ isBlocked = false, isDamaged = false, lastId = null, plans = [], shared = null } = {}) {
  const kept = new Map(plans.map((plan) => [plan.id, plan]));
  const browser = { lastId, shared, sharedTicks: [], status: null };
  const adapters = {
    plans: {
      createPlanId: () => `plan-${kept.size + 1}`,
      deletePlan: async (id) => { kept.delete(id); },
      readPlans: async () => {
        if (isBlocked) throw new Error('blocked');
        return [...kept.values()].sort((left, right) => right.changedAt - left.changedAt);
      },
      writePlan: async (plan) => {
        if (isBlocked) throw new Error('blocked');
        kept.set(plan.id, plan);
      },
    },
    saved: {
      readOpenPlanId: () => browser.lastId,
      readSharedTicks: () => browser.sharedTicks,
      writeOpenPlanId: (id) => { browser.lastId = id; },
      writeSharedTicks: (text, ticks) => { browser.sharedTicks = ticks; },
    },
    sharing: {
      forgetSharedPlan: () => { browser.shared = null; },
      readSharedPlan: async () => {
        if (isDamaged) throw new Error('damaged');
        return browser.shared;
      },
    },
  };
  const session = createSession(adapters, { onStatus: (status) => { browser.status = status; }, sample: 'Sample' });
  return { browser, kept, session };
}

const SOUP = { changedAt: 1, id: 'soup', text: 'Soup', ticks: ['a'] };
const STEW = { changedAt: 2, id: 'stew', text: 'Stew', ticks: [] };

test('a first visit opens and keeps the sample', async () => {
  const { browser, kept, session } = createBrowser();
  const { opensInPreview, plan } = await session.start();
  assert.equal(plan.text, 'Sample');
  assert.equal(opensInPreview, false);
  assert.deepEqual([...kept.keys()], [browser.lastId]);
});

test('the last plan open comes back, or else the one changed last', async () => {
  const last = createBrowser({ lastId: 'soup', plans: [SOUP, STEW] });
  assert.equal((await last.session.start()).plan, SOUP);
  assert.ok(last.session.isOpen('soup'));
  const gone = createBrowser({ lastId: 'pie', plans: [SOUP, STEW] });
  assert.equal((await gone.session.start()).plan, STEW);
});

test('a shared plan opens in the preview and is only kept on purpose', async () => {
  const { browser, kept, session } = createBrowser({ lastId: 'soup', plans: [SOUP], shared: 'Pie' });
  assert.deepEqual(await session.start(), { opensInPreview: true, plan: { text: 'Pie', ticks: [] } });
  assert.equal(browser.status, 'shared');
  assert.equal(browser.shared, 'Pie');
  assert.equal(session.isSaved(), false);
  assert.equal(kept.size, 1);

  await session.keep({ text: 'Pie', ticks: new Set(['b']) });
  assert.equal(browser.status, null);
  assert.equal(browser.shared, null);
  assert.deepEqual(kept.get(browser.lastId).ticks, ['b']);
});

test('ticks on a shared plan come back without keeping it', async () => {
  const { browser, kept, session } = createBrowser({ plans: [SOUP], shared: 'Pie' });
  await session.start();
  await session.keepTicks({ text: 'Pie', ticks: new Set(['b']) });
  assert.equal(browser.status, 'shared');
  assert.equal(kept.size, 1);
  assert.deepEqual((await session.start()).plan, { text: 'Pie', ticks: ['b'] });
});

test('ticks on your own plan are kept with it', async () => {
  const { kept, session } = createBrowser({ plans: [SOUP] });
  await session.start();
  await session.keepTicks({ text: 'Soup', ticks: new Set(['a', 'b']) });
  assert.deepEqual(kept.get('soup').ticks, ['a', 'b']);
});

test('a shared plan you already have opens your own', async () => {
  const { browser, session } = createBrowser({ plans: [SOUP], shared: 'Soup' });
  assert.deepEqual(await session.start(), { opensInPreview: true, plan: SOUP });
  assert.equal(browser.status, null);
  assert.ok(session.isOpen('soup'));
});

test('a damaged link opens your own plan and says so', async () => {
  const { browser, session } = createBrowser({ isDamaged: true, plans: [SOUP] });
  assert.deepEqual(await session.start(), { opensInPreview: false, plan: SOUP });
  assert.equal(browser.status, 'damagedLink');
});

test('blocked storage still opens a plan, and says it is not saved', async () => {
  const { browser, session } = createBrowser({ isBlocked: true });
  assert.equal((await session.start()).plan.text, 'Sample');
  assert.equal(browser.status, 'notSaved');
});

test('a new plan is stored once there is something to keep', async () => {
  const { kept, session } = createBrowser({ plans: [SOUP] });
  await session.start();
  session.startNew();
  assert.equal(session.isSaved(), false);
  assert.equal(kept.size, 1);
  await session.keep({ text: 'Pie', ticks: [] });
  assert.equal(kept.size, 2);
  assert.equal(kept.get('soup'), SOUP);
});

test('deleting the open plan opens the next, then a new one', async () => {
  const { session } = createBrowser({ lastId: 'stew', plans: [SOUP, STEW] });
  await session.start();
  assert.equal(await session.deleteOpen(), SOUP);
  assert.ok(session.isOpen('soup'));
  assert.equal(await session.deleteOpen(), null);
  assert.equal(session.isSaved(), false);
});
