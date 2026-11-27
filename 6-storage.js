// RoadMap - local persistence.
// Saved roadmaps live only in this browser's localStorage. Clearing browser
// data deletes them. The UI states this limitation plainly.

const KEY = "roadmap.app.v1";

function emptyState() {
  return { version: 1, roadmaps: [] };
}

export function loadState() {
  let raw;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return { state: emptyState(), warning: "Browser storage is unavailable, so progress will not be saved after you close this tab." };
  }
  if (raw === null) return { state: emptyState(), warning: null };
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.roadmaps)) {
      return { state: emptyState(), warning: "Saved data was unreadable, so a fresh workspace was started. Your old data was left untouched." };
    }
    return { state: parsed, warning: null };
  } catch {
    return { state: emptyState(), warning: "Saved data was corrupted, so a fresh workspace was started. Your old data was left untouched." };
  }
}

export function saveState(state) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function makeProgress(plan) {
  const items = {};
  for (const phase of plan.phases) {
    for (const t of phase.topics) items[t.id] = "not-started";
    for (const x of phase.exercises) items[x.id] = "not-started";
  }
  return { items, notes: {}, phaseDone: {}, customItems: {}, removed: [], order: {} };
}

export function summarizeProgress(plan, progress) {
  let done = 0;
  let total = 0;
  const perPhase = plan.phases.map((ph) => {
    const ids = currentItemIds(ph, progress);
    const d = ids.filter((id) => progress.items[id] === "complete").length;
    done += d;
    total += ids.length;
    return { phaseId: ph.id, done: d, total: ids.length };
  });
  return { done, total, perPhase, pct: total === 0 ? 0 : Math.round((done / total) * 100) };
}

// Items a phase currently shows: generated (minus removed) plus custom, ordered.
export function currentItems(phase, progress) {
  const generated = [
    ...phase.topics.map((t) => ({ ...t, kind: "topic" })),
    ...phase.exercises.map((x) => ({ ...x, kind: "exercise" })),
  ].filter((it) => !(progress.removed || []).includes(it.id));
  const custom = (progress.customItems?.[phase.id] || []).map((c) => ({ ...c, kind: "custom" }));
  let all = [...generated, ...custom];
  const order = progress.order?.[phase.id];
  if (Array.isArray(order)) {
    const pos = new Map(order.map((id, i) => [id, i]));
    all.sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9));
  }
  return all;
}

function currentItemIds(phase, progress) {
  return currentItems(phase, progress).map((i) => i.id);
}
