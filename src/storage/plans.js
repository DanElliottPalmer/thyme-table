const DATABASE = 'food-prep-schedule';
const PLANS = 'plans';

function settle(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function openDatabase() {
  const request = indexedDB.open(DATABASE, 1);
  request.onupgradeneeded = () => request.result.createObjectStore(PLANS, { keyPath: 'id' });
  return settle(request);
}

let database = null;

async function plansStore(mode) {
  database ??= openDatabase();
  return (await database).transaction(PLANS, mode).objectStore(PLANS);
}

export function createPlanId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export async function readPlans() {
  const plans = await settle((await plansStore('readonly')).getAll());
  return plans.sort((left, right) => right.changedAt - left.changedAt);
}

export async function writePlan(plan) {
  await settle((await plansStore('readwrite')).put(plan));
}

export async function deletePlan(id) {
  await settle((await plansStore('readwrite')).delete(id));
}
