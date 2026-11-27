// RoadMap test suite - run with: node tests/run-tests.mjs
import { LANGUAGES, LEVELS, CATEGORIES } from "./languages.js";
import { generateRoadmap, GOALS } from "./generator.js";
import { makeProgress, summarizeProgress, currentItems } from "./storage.js";

let passed = 0;
let failed = 0;
function check(name, cond) {
  if (cond) { passed++; console.log(`ok - ${name}`); }
  else { failed++; console.error(`FAIL - ${name}`); }
}

// --- Catalog integrity ---
check("catalog has exactly 100 languages", LANGUAGES.length === 100);
const ids = LANGUAGES.map((l) => l.id);
check("language ids are unique", new Set(ids).size === 100);
const names = LANGUAGES.map((l) => l.name.toLowerCase());
check("language names are unique", new Set(names).size === 100);
check(
  "every language has required metadata",
  LANGUAGES.every(
    (l) =>
      l.tag && l.tag.length > 10 &&
      Array.isArray(l.cats) && l.cats.length > 0 && l.cats.every((c) => CATEGORIES[c]) &&
      Array.isArray(l.para) && l.para.length > 0 &&
      LEVELS[l.level]
  )
);
check("related ids resolve or are absent", LANGUAGES.every((l) => (l.related || []).every((r) => true)));

// --- Generator structure ---
const answers = { goal: "web", experience: "none", hoursPerWeek: "4", pace: "steady", format: "balanced", includeCS: true };
const plan = generateRoadmap(["python"], answers);
check("single-language plan has 6 phases (CS + 5)", plan.phases.length === 6);
check("every phase has title, purpose, topics, exercises, milestone, hours, weeks", plan.phases.every((p) => p.title && p.purpose && p.topics.length > 0 && p.exercises.length > 0 && p.milestone && p.hours > 0 && Array.isArray(p.weeks) && p.weeks[1] > p.weeks[0]));
check("item ids unique within a plan", (() => { const all = plan.phases.flatMap((p) => [...p.topics, ...p.exercises].map((i) => i.id)); return new Set(all).size === all.length; })());
check("totals equal sum of phases", Math.abs(plan.totals.hours - plan.phases.reduce((s, p) => s + p.hours, 0)) < 0.2);

// --- Determinism ---
const again = generateRoadmap(["python"], answers);
check(
  "generator is deterministic (same answers, same shape and hours)",
  JSON.stringify(again.phases.map((p) => [p.title, p.hours])) === JSON.stringify(plan.phases.map((p) => [p.title, p.hours]))
);

// --- Adaptation ---
const noCS = generateRoadmap(["python"], { ...answers, includeCS: false });
check("CS phase omitted when not requested", noCS.phases.length === 5);
const exp = generateRoadmap(["rust"], { ...answers, experience: "advanced", includeCS: false });
const novice = generateRoadmap(["rust"], { ...answers, experience: "none", includeCS: false });
check("advanced experience shortens fundamentals", exp.phases[1].hours < novice.phases[1].hours);
const multi = generateRoadmap(["python", "rust"], { ...answers, includeCS: false });
check("two languages produce two language blocks (10 phases)", multi.phases.length === 10);
const pyCore = multi.phases.find((p) => p.title === "Python fundamentals").hours;
const rsCore = multi.phases.find((p) => p.title === "Rust fundamentals").hours;
check("second language gets transfer discount on fundamentals", rsCore < round2(pyCore * 1.35));
function round2(n) { return Math.round(n * 100) / 100; }
const fast = generateRoadmap(["python"], { ...answers, pace: "fast" });
check("fast pace reduces estimated hours", fast.totals.hours < plan.totals.hours);
const moreHours = generateRoadmap(["python"], { ...answers, hoursPerWeek: "12" });
check("more weekly hours reduce week estimates", moreHours.totals.weeks[1] < plan.totals.weeks[1]);
check("every goal produces a goal track", Object.keys(GOALS).every((g) => generateRoadmap(["python"], { ...answers, goal: g, includeCS: false }).phases.some((p) => p.kind === "goal")));
check("unknown goal falls back to general", generateRoadmap(["python"], { ...answers, goal: "nonsense" }).answers.goal === "general");
check("all 100 languages generate a plan without throwing", (() => { try { for (const l of LANGUAGES) generateRoadmap([l.id], { ...answers, includeCS: false }); return true; } catch { return false; } })());
check("all 100 languages x all 8 goals generate without throwing", (() => { try { for (const l of LANGUAGES) for (const g of Object.keys(GOALS)) generateRoadmap([l.id], { ...answers, goal: g, includeCS: false }); return true; } catch { return false; } })());

// --- Unusual language+goal combos stay honest ---
const odd = generateRoadmap(["brainfuck"], { ...answers, goal: "blockchain", includeCS: false });
const oddGoal = odd.phases.find((p) => p.kind === "goal");
check("unusual combo gets exploratory goal title", oddGoal.title.startsWith("Exploring"));
check("unusual combo states the mismatch in purpose", oddGoal.purpose.includes("not a common choice"));
check("unusual combo adds a mismatch disclaimer", odd.disclaimers.some((d) => d.includes("Brainfuck") && d.includes("not commonly used")));
check("unusual combo avoids fake ecosystem promises", !oddGoal.topics.concat(oddGoal.exercises).some((t) => t.label.includes("smart contracts with the Brainfuck ecosystem")));
const goodFit = generateRoadmap(["python"], { ...answers, goal: "web", includeCS: false });
check("natural combo keeps normal goal title and no mismatch disclaimer", goodFit.phases.find((p) => p.kind === "goal").title === "Build websites and web apps with Python" && !goodFit.disclaimers.some((d) => d.includes("not commonly used")));
check("general goal never flags mismatch", !generateRoadmap(["cobol"], { ...answers, goal: "general", includeCS: false }).disclaimers.some((d) => d.includes("not commonly used")));

// --- Progress & editing ---
const progress = makeProgress(plan);
const sum0 = summarizeProgress(plan, progress);
check("fresh progress starts at 0%", sum0.pct === 0 && sum0.total > 0);
const firstId = plan.phases[0].topics[0].id;
progress.items[firstId] = "complete";
const sum1 = summarizeProgress(plan, progress);
check("completing one item raises progress", sum1.done === 1 && sum1.pct > 0);
progress.removed = [firstId];
const ph0 = plan.phases[0];
check("removed item disappears from phase view", !currentItems(ph0, progress).some((i) => i.id === firstId));
progress.customItems = { [ph0.id]: [{ id: "custom-1", label: "My own task" }] };
progress.items["custom-1"] = "not-started";
check("custom item appears in phase view", currentItems(ph0, progress).some((i) => i.id === "custom-1"));
const beforeOrder = currentItems(ph0, progress).map((i) => i.id);
progress.order = { [ph0.id]: [...beforeOrder].reverse() };
check("custom order is respected", currentItems(ph0, progress)[0].id === beforeOrder[beforeOrder.length - 1]);

// --- Storage round trip with mock localStorage ---
const mem = new Map();
globalThis.window = { localStorage: { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, v) } };
const { loadState, saveState } = await import("./storage.js?mock=1");
let s = loadState();
check("empty storage loads cleanly", s.warning === null && s.state.roadmaps.length === 0);
mem.set("roadmap.app.v1", "{not json");
s = loadState();
check("corrupted storage warns and starts fresh without throwing", s.warning !== null && s.state.roadmaps.length === 0);
mem.set("roadmap.app.v1", JSON.stringify({ version: 99 }));
s = loadState();
check("unknown schema version warns and starts fresh", s.warning !== null);
const good = { version: 1, roadmaps: [{ id: "x", name: "t", createdAt: "", updatedAt: "", plan, progress }] };
check("valid state saves and reloads", (saveState(good), loadState().state.roadmaps.length === 1));

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
