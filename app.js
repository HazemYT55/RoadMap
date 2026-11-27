import { LANGUAGES, LEVELS, CATEGORIES } from "./languages.js";
import { generateRoadmap, GOALS, EXPERIENCE, WEEKLY_HOURS, PACE, FORMAT } from "./generator.js";
import { loadState, saveState, makeProgress, summarizeProgress, currentItems } from "./storage.js";

const app = document.getElementById("app");
const langById = Object.fromEntries(LANGUAGES.map((l) => [l.id, l]));

const { state: store, warning } = loadState();
let storageWarning = warning;
let selection = []; // language ids chosen in catalog (max 3)

function persist() {
  const ok = saveState(store);
  if (!ok && !storageWarning) {
    storageWarning = "Could not write to browser storage. Changes may not be saved.";
  }
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function nav(hash) {
  window.location.hash = hash;
}

function warningBanner() {
  return storageWarning ? `<div class="banner warn" role="alert">${esc(storageWarning)}</div>` : "";
}

function findRoadmap(id) {
  return store.roadmaps.find((r) => r.id === id) || null;
}

/* ---------------- Home ---------------- */

function viewHome() {
  const cards = store.roadmaps
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((r) => {
      const sum = summarizeProgress(r.plan, r.progress);
      const langs = r.plan.languages.map((id) => esc(langById[id]?.name || id)).join(" + ");
      return `
        <article class="card saved-card">
          <h3>${esc(r.name)}</h3>
          <p class="muted">${langs} · ${esc(GOALS[r.plan.answers.goal])}</p>
          <div class="progress"><div class="bar" style="width:${sum.pct}%"></div></div>
          <p class="muted">${sum.done}/${sum.total} items complete (${sum.pct}%)</p>
          <div class="row">
            <a class="btn small" href="#/plan/${esc(r.id)}">Open</a>
            <button class="btn small ghost" data-action="rename" data-id="${esc(r.id)}">Rename</button>
            <button class="btn small danger" data-action="delete-roadmap" data-id="${esc(r.id)}">Delete</button>
          </div>
        </article>`;
    })
    .join("");

  app.innerHTML = `
    ${warningBanner()}
    <section class="hero">
      <img class="hero-logo" src="logo.jpg" alt="RoadMap logo">
      <div>
        <h1>Build your programming roadmap</h1>
        <p class="lead">Pick from 100 programming languages, answer a few questions about your goals and time, and get a practical learning plan you can edit and track.</p>
        <p class="lead muted">No account, no AI service: plans are generated on your device from a structured catalog and saved only in this browser.</p>
        <div class="row">
          <a class="btn" href="#/catalog">Browse 100 languages</a>
          <a class="btn ghost" href="#/plan/demo">See a sample plan</a>
        </div>
      </div>
    </section>
    <section>
      <h2>Your saved roadmaps</h2>
      ${store.roadmaps.length === 0
        ? `<p class="empty">Nothing saved yet. <a href="#/catalog">Choose a language</a> to generate your first roadmap.</p>`
        : `<div class="grid">${cards}</div>`}
    </section>`;
}

/* ---------------- Catalog ---------------- */

const filters = { q: "", cat: "", level: "" };

function viewCatalog() {
  const catChips = Object.entries(CATEGORIES)
    .map(([key, label]) => `<button class="chip" data-action="filter-cat" data-cat="${key}" aria-pressed="${filters.cat === key}">${esc(label)}</button>`)
    .join("");
  const levelOpts = ['<option value="">Any experience fit</option>']
    .concat(Object.entries(LEVELS).map(([k, v]) => `<option value="${k}" ${filters.level === k ? "selected" : ""}>${esc(v)}</option>`))
    .join("");

  app.innerHTML = `
    ${warningBanner()}
    <h1>Language catalog <span class="muted">(100 languages)</span></h1>
    <p class="muted">Beginner-friendliness labels are rough guidance, not objective difficulty ratings.</p>
    <div class="toolbar">
      <label class="sr-only" for="q">Search languages</label>
      <input id="q" type="search" placeholder="Search by name, use case or paradigm…" value="${esc(filters.q)}">
      <label class="sr-only" for="level">Filter by beginner-friendliness</label>
      <select id="level">${levelOpts}</select>
    </div>
    <div class="chips" role="group" aria-label="Filter by category">${catChips}</div>
    <div id="results" aria-live="polite"></div>
    <div class="tray" id="tray" hidden>
      <span id="tray-text"></span>
      <button class="btn" data-action="to-quiz">Build my roadmap</button>
    </div>`;

  document.getElementById("q").addEventListener("input", (e) => {
    filters.q = e.target.value;
    renderResults();
  });
  document.getElementById("level").addEventListener("change", (e) => {
    filters.level = e.target.value;
    renderResults();
  });
  renderResults();
}

function renderResults() {
  const q = filters.q.trim().toLowerCase();
  const list = LANGUAGES.filter((l) => {
    if (filters.cat && !l.cats.includes(filters.cat)) return false;
    if (filters.level && l.level !== filters.level) return false;
    if (!q) return true;
    return [l.name, l.tag, l.para.join(" "), l.cats.map((c) => CATEGORIES[c]).join(" ")].join(" ").toLowerCase().includes(q);
  });

  const results = document.getElementById("results");
  if (list.length === 0) {
    results.innerHTML = `<p class="empty">No languages match. Try removing a filter or a shorter search term.</p>`;
  } else {
    results.innerHTML = `<p class="muted">${list.length} of 100 shown</p><div class="grid">${list.map(langCard).join("")}</div>`;
  }
  renderTray();
}

function langCard(l) {
  const selected = selection.includes(l.id);
  const cats = l.cats.map((c) => `<span class="tag">${esc(CATEGORIES[c])}</span>`).join("");
  return `
    <article class="card lang-card ${selected ? "selected" : ""}">
      <h3>${esc(l.name)}</h3>
      <p>${esc(l.tag)}</p>
      <p class="muted">Fit for beginners: <strong>${esc(LEVELS[l.level])}</strong></p>
      <div class="tags">${cats}</div>
      <div class="row">
        <button class="btn small" data-action="toggle-lang" data-id="${esc(l.id)}" aria-pressed="${selected}">${selected ? "Selected ✓" : "Select"}</button>
        <button class="btn small ghost" data-action="details" data-id="${esc(l.id)}">Details</button>
      </div>
    </article>`;
}

function renderTray() {
  const tray = document.getElementById("tray");
  if (!tray) return;
  tray.hidden = selection.length === 0;
  document.getElementById("tray-text").textContent =
    selection.length === 0 ? "" : `Selected: ${selection.map((id) => langById[id].name).join(" + ")} (up to 3)`;
}

function showDetails(id) {
  const l = langById[id];
  if (!l) return;
  const related = (l.related || [])
    .filter((r) => langById[r])
    .map((r) => `<button class="chip" data-action="goto-lang" data-id="${esc(r)}">${esc(langById[r].name)}</button>`)
    .join("");
  const overlay = document.createElement("div");
  overlay.className = "overlay";
  overlay.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-label="${esc(l.name)} details">
      <h2>${esc(l.name)}</h2>
      <p>${esc(l.tag)}</p>
      <p><strong>Common uses:</strong> ${l.cats.map((c) => esc(CATEGORIES[c])).join(", ")}</p>
      <p><strong>Beginner-friendliness (rough guidance):</strong> ${esc(LEVELS[l.level])}</p>
      <p><strong>Paradigms:</strong> ${l.para.map(esc).join(", ")}</p>
      ${related ? `<p><strong>Related:</strong></p><div class="chips">${related}</div>` : ""}
      <div class="row">
        <button class="btn" data-action="toggle-lang" data-id="${esc(l.id)}">${selection.includes(l.id) ? "Remove from selection" : "Select for roadmap"}</button>
        <button class="btn ghost" data-action="close-modal">Close</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  overlay.querySelector(".btn.ghost").focus();
}

/* ---------------- Quiz ---------------- */

const QUIZ_STEPS = [
  { key: "goal", title: "What do you want to build or achieve?", options: GOALS, required: true, affects: "Shapes the goal track and capstone project." },
  { key: "experience", title: "How much programming experience do you have?", options: EXPERIENCE, required: true, affects: "Changes phase depth and time estimates." },
  { key: "hoursPerWeek", title: "How many hours per week can you study?", options: WEEKLY_HOURS, required: true, affects: "Converts effort into week estimates." },
  { key: "pace", title: "What pace do you prefer?", options: PACE, required: false, def: "steady", affects: "Relaxed adds buffer, fast track compresses estimates." },
  { key: "format", title: "How do you like to learn?", options: FORMAT, required: false, def: "balanced", affects: "Chooses drills, projects, or a mix in each phase." },
  { key: "includeCS", title: "Include computer-science foundations?", options: { yes: "Yes, add a foundations phase", no: "No, jump straight into the language" }, required: false, def: "no", affects: "Adds a phase on how computers, algorithms and data structures work." },
];

let quiz = null; // {ids, step, answers}

function viewQuiz(idsParam) {
  const ids = (idsParam || "").split(",").filter((id) => langById[id]).slice(0, 3);
  if (ids.length === 0) return nav("#/catalog");
  if (!quiz || quiz.ids.join(",") !== ids.join(",")) {
    quiz = { ids, step: 0, answers: {} };
  }
  renderQuizStep();
}

function renderQuizStep() {
  const langs = quiz.ids.map((id) => langById[id].name).join(" + ");
  if (quiz.step >= QUIZ_STEPS.length) {
    app.innerHTML = `
      ${warningBanner()}
      <h1>Ready to generate</h1>
      <p>Roadmap for <strong>${esc(langs)}</strong>, based on:</p>
      <ul class="summary">
        ${QUIZ_STEPS.map((s) => {
          const v = quiz.answers[s.key] ?? s.def;
          const label = v === undefined ? "Skipped (default)" : s.options[v] || (s.key === "includeCS" ? s.options[v ? "yes" : "no"] : v);
          return `<li><strong>${esc(s.title)}</strong><br>${esc(String(label ?? "Skipped"))}</li>`;
        }).join("")}
      </ul>
      <p class="muted">The plan is generated locally from templates. No AI service is involved, and estimates are rough ranges, not promises.</p>
      <div class="row">
        <button class="btn" data-action="generate">Generate my roadmap</button>
        <button class="btn ghost" data-action="quiz-back">Back</button>
      </div>`;
    return;
  }
  const s = QUIZ_STEPS[quiz.step];
  const opts = Object.entries(s.options)
    .map(([v, label]) => {
      const current = quiz.answers[s.key];
      const checked = s.key === "includeCS" ? current === (v === "yes") : current === v;
      return `<button class="option ${checked ? "selected" : ""}" data-action="quiz-pick" data-value="${esc(v)}" aria-pressed="${checked}">${esc(label)}</button>`;
    })
    .join("");
  app.innerHTML = `
    ${warningBanner()}
    <p class="muted">Roadmap for <strong>${esc(langs)}</strong></p>
    <div class="stepbar" aria-label="Question ${quiz.step + 1} of ${QUIZ_STEPS.length}">
      ${QUIZ_STEPS.map((_, i) => `<span class="dot ${i < quiz.step ? "done" : i === quiz.step ? "now" : ""}"></span>`).join("")}
    </div>
    <h1>${esc(s.title)}</h1>
    <p class="muted">${esc(s.affects)}</p>
    <div class="options">${opts}</div>
    <div class="row">
      ${quiz.step > 0 ? `<button class="btn ghost" data-action="quiz-back">Back</button>` : `<a class="btn ghost" href="#/catalog">Change languages</a>`}
      <button class="btn" data-action="quiz-next">${s.required && quiz.answers[s.key] === undefined ? "Choose to continue" : quiz.step === QUIZ_STEPS.length - 1 ? "Review" : "Next"}</button>
      ${!s.required ? `<button class="btn ghost" data-action="quiz-skip">Skip (default: ${esc(s.options[s.def])})</button>` : ""}
    </div>`;
}

function generateFromQuiz(saveIt) {
  const answers = {
    goal: quiz.answers.goal ?? "general",
    experience: quiz.answers.experience ?? "none",
    hoursPerWeek: quiz.answers.hoursPerWeek ?? "4",
    pace: quiz.answers.pace ?? "steady",
    format: quiz.answers.format ?? "balanced",
    includeCS: quiz.answers.includeCS ?? false,
  };
  const plan = generateRoadmap(quiz.ids, answers);
  if (!saveIt) return plan;
  const rec = {
    id: `rm-${Date.now().toString(36)}`,
    name: `${quiz.ids.map((id) => langById[id].name).join(" + ")} roadmap`,
    createdAt: plan.createdAt,
    updatedAt: plan.createdAt,
    plan,
    progress: makeProgress(plan),
  };
  store.roadmaps.push(rec);
  persist();
  return rec;
}

/* ---------------- Plan view ---------------- */

const STATUS = ["not-started", "in-progress", "complete"];
const STATUS_LABEL = { "not-started": "Not started", "in-progress": "In progress", complete: "Complete" };
let editMode = false;

function viewPlan(idParam) {
  let rec = null;
  let demo = false;
  if (idParam === "demo") {
    demo = true;
    quiz = { ids: ["python"], answers: { goal: "web", experience: "none", hoursPerWeek: "4", includeCS: true }, step: 0 };
    const plan = generateFromQuiz(false);
    rec = { id: "demo", name: "Sample roadmap (not saved)", plan, progress: makeProgress(plan) };
  } else {
    rec = findRoadmap(idParam) || store.roadmaps[store.roadmaps.length - 1] || null;
  }
  if (!rec) {
    app.innerHTML = `<p class="empty">No roadmap yet. <a href="#/catalog">Choose a language</a> to create one.</p>`;
    return;
  }
  renderPlan(rec, demo);
}

function renderPlan(rec, demo) {
  const plan = rec.plan;
  const progress = rec.progress;
  const sum = summarizeProgress(plan, progress);
  const a = plan.answers;

  const phasesHtml = plan.phases
    .map((ph, i) => {
      const ps = sum.perPhase[i];
      const pct = ps.total === 0 ? 0 : Math.round((ps.done / ps.total) * 100);
      const items = currentItems(ph, progress)
        .map((it, idx, arr) => {
          const st = progress.items[it.id] || "not-started";
          const edit = editMode
            ? `<span class="edit-tools">
                 <button class="icon" data-action="move-up" data-phase="${ph.id}" data-id="${it.id}" ${idx === 0 ? "disabled" : ""} aria-label="Move up">↑</button>
                 <button class="icon" data-action="move-down" data-phase="${ph.id}" data-id="${it.id}" ${idx === arr.length - 1 ? "disabled" : ""} aria-label="Move down">↓</button>
                 <button class="icon danger" data-action="remove-item" data-phase="${ph.id}" data-id="${it.id}" aria-label="Remove">✕</button>
               </span>`
            : "";
          return `<li class="item ${st}">
              <button class="status" data-action="cycle-status" data-id="${it.id}" aria-label="Status: ${STATUS_LABEL[st]}. Activate to change.">${STATUS_LABEL[st]}</button>
              <span class="item-label">${esc(it.label)}${it.kind === "exercise" ? ' <span class="tag">exercise</span>' : ""}${it.kind === "custom" ? ' <span class="tag">yours</span>' : ""}</span>
              ${edit}
            </li>`;
        })
        .join("");
      const note = progress.notes?.[ph.id] || "";
      return `
      <details class="phase" ${i === firstOpenPhase(plan, progress) ? "open" : ""}>
        <summary>
          <span class="phase-num">${i + 1}</span>
          <span class="phase-head">
            <strong>${esc(ph.title)}</strong>
            <span class="muted">≈ ${ph.hours} h · about ${ph.weeks[0]}–${ph.weeks[1]} weeks at your pace · ${ps.done}/${ps.total} done</span>
          </span>
          <span class="progress mini"><span class="bar" style="width:${pct}%"></span></span>
        </summary>
        <div class="phase-body">
          <p>${esc(ph.purpose)}</p>
          <p class="muted">Prerequisites: ${esc(ph.prereq)}</p>
          <ul class="items">${items || '<li class="empty">All items were removed. Edit mode lets you add your own.</li>'}</ul>
          ${editMode ? `
            <form class="add-item" data-phase="${ph.id}">
              <label class="sr-only" for="add-${ph.id}">Add your own item</label>
              <input id="add-${ph.id}" name="label" maxlength="200" placeholder="Add your own topic or task…" required>
              <button class="btn small" type="submit">Add</button>
            </form>` : ""}
          <p class="milestone"><strong>Milestone:</strong> ${esc(ph.milestone)}</p>
          <label class="note-label" for="note-${ph.id}">Your notes for this phase</label>
          <textarea id="note-${ph.id}" class="note" data-phase="${ph.id}" rows="2" placeholder="Ideas, links, reminders…">${esc(note)}</textarea>
        </div>
      </details>`;
    })
    .join("");

  app.innerHTML = `
    ${warningBanner()}
    ${demo ? `<div class="banner">Sample plan shown for review. Generate your own from the <a href="#/catalog">catalog</a> to save and track it.</div>` : ""}
    <header class="plan-head">
      <h1>${esc(rec.name)}</h1>
      <p class="muted">
        ${plan.languages.map((id) => esc(langById[id]?.name || id)).join(" + ")} ·
        ${esc(GOALS[a.goal])} · ${esc(EXPERIENCE[a.experience])} ·
        ${esc(WEEKLY_HOURS[String(a.hoursPerWeek)])}/week · ${esc(PACE[a.pace])} · ${esc(FORMAT[a.format])}${a.includeCS ? " · with CS foundations" : ""}
      </p>
      <p class="muted">Estimated total: ≈ ${plan.totals.hours} hours, about ${plan.totals.weeks[0]}–${plan.totals.weeks[1]} weeks. ${plan.disclaimers.map(esc).join(" ")}</p>
      <div class="progress big"><div class="bar" style="width:${sum.pct}%"></div></div>
      <p><strong>${sum.pct}% complete</strong> (${sum.done} of ${sum.total} items)</p>
      <div class="row">
        ${demo ? "" : `<button class="btn small ghost" data-action="toggle-edit">${editMode ? "Done editing" : "Edit plan"}</button>
        <button class="btn small ghost" data-action="reset-progress">Reset progress</button>
        <button class="btn small danger" data-action="delete-roadmap" data-id="${esc(rec.id)}">Delete roadmap</button>`}
        <a class="btn small ghost" href="#/">Back home</a>
      </div>
    </header>
    ${phasesHtml}`;
}

function firstOpenPhase(plan, progress) {
  for (let i = 0; i < plan.phases.length; i++) {
    const ids = currentItems(plan.phases[i], progress).map((x) => x.id);
    if (ids.some((id) => progress.items[id] !== "complete")) return i;
  }
  return plan.phases.length - 1;
}

function mutateCurrent(mutator) {
  const parts = (window.location.hash || "").split("/");
  const id = parts[parts.length - 1];
  const rec = findRoadmap(id);
  if (!rec) return;
  mutator(rec);
  rec.updatedAt = new Date().toISOString();
  persist();
  renderPlan(rec, false);
}

/* ---------------- Router & events ---------------- */

function route() {
  const hash = window.location.hash || "#/";
  const [, page, param] = hash.split("/");
  editMode = false;
  if (page === "catalog") viewCatalog();
  else if (page === "quiz") viewQuiz(param);
  else if (page === "plan") viewPlan(param);
  else viewHome();
  window.scrollTo(0, 0);
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id;

  if (action === "toggle-lang") {
    if (selection.includes(id)) selection = selection.filter((x) => x !== id);
    else if (selection.length >= 3) { alert("You can compare up to 3 languages at once. Remove one first."); return; }
    else selection.push(id);
    document.querySelector(".overlay")?.remove();
    if ((window.location.hash || "").includes("catalog")) renderResults();
  }
  if (action === "details") showDetails(id);
  if (action === "goto-lang") {
    document.querySelector(".overlay")?.remove();
    filters.q = langById[id].name;
    viewCatalog();
    const q = document.getElementById("q");
    if (q) q.value = filters.q;
    renderResults();
  }
  if (action === "close-modal") document.querySelector(".overlay")?.remove();
  if (action === "filter-cat") {
    filters.cat = filters.cat === el.dataset.cat ? "" : el.dataset.cat;
    viewCatalog();
    document.getElementById("q").value = filters.q;
    document.getElementById("level").value = filters.level;
    renderResults();
  }
  if (action === "to-quiz" && selection.length) nav(`#/quiz/${selection.join(",")}`);
  if (action === "quiz-pick") {
    const step = QUIZ_STEPS[quiz.step];
    quiz.answers[step.key] = step.key === "includeCS" ? el.dataset.value === "yes" : el.dataset.value;
    renderQuizStep();
  }
  if (action === "quiz-next") {
    const step = QUIZ_STEPS[quiz.step];
    if (step.required && quiz.answers[step.key] === undefined) return;
    quiz.step += 1;
    renderQuizStep();
  }
  if (action === "quiz-skip") {
    delete quiz.answers[QUIZ_STEPS[quiz.step].key];
    quiz.step += 1;
    renderQuizStep();
  }
  if (action === "quiz-back") { quiz.step = Math.max(0, quiz.step - 1); renderQuizStep(); }
  if (action === "generate") {
    const rec = generateFromQuiz(true);
    quiz = null;
    selection = [];
    nav(`#/plan/${rec.id}`);
  }
  if (action === "cycle-status") {
    mutateCurrent((rec) => {
      const cur = rec.progress.items[id] || "not-started";
      rec.progress.items[id] = STATUS[(STATUS.indexOf(cur) + 1) % STATUS.length];
    });
  }
  if (action === "toggle-edit") {
    editMode = !editMode;
    const parts = window.location.hash.split("/");
    const rec = findRoadmap(parts[parts.length - 1]);
    if (rec) renderPlan(rec, false);
  }
  if (action === "remove-item") {
    if (!confirm("Remove this item from the plan?")) return;
    mutateCurrent((rec) => {
      rec.progress.removed = rec.progress.removed || [];
      rec.progress.removed.push(id);
      delete rec.progress.items[id];
    });
  }
  if (action === "move-up" || action === "move-down") {
    mutateCurrent((rec) => {
      const phase = rec.plan.phases.find((p) => p.id === el.dataset.phase);
      if (!phase) return;
      const items = currentItems(phase, rec.progress).map((x) => x.id);
      const i = items.indexOf(id);
      const j = action === "move-up" ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= items.length) return;
      [items[i], items[j]] = [items[j], items[i]];
      rec.progress.order = rec.progress.order || {};
      rec.progress.order[phase.id] = items;
    });
  }
  if (action === "reset-progress") {
    if (!confirm("Reset all progress on this roadmap? Notes and your own items are kept.")) return;
    mutateCurrent((rec) => {
      const notes = rec.progress.notes;
      const custom = rec.progress.customItems;
      rec.progress = makeProgress(rec.plan);
      rec.progress.notes = notes;
      rec.progress.customItems = custom;
    });
  }
  if (action === "delete-roadmap") {
    if (!confirm("Delete this roadmap permanently?")) return;
    store.roadmaps = store.roadmaps.filter((r) => r.id !== id);
    persist();
    nav("#/");
  }
  if (action === "rename") {
    const rec = findRoadmap(id);
    if (!rec) return;
    const name = prompt("Roadmap name:", rec.name);
    if (name && name.trim()) {
      rec.name = name.trim().slice(0, 80);
      rec.updatedAt = new Date().toISOString();
      persist();
      viewHome();
    }
  }
});

app.addEventListener("submit", (e) => {
  const form = e.target.closest("form.add-item");
  if (!form) return;
  e.preventDefault();
  const label = new FormData(form).get("label").toString().trim();
  if (!label) return;
  const phaseId = form.dataset.phase;
  mutateCurrent((rec) => {
    rec.progress.customItems = rec.progress.customItems || {};
    rec.progress.customItems[phaseId] = rec.progress.customItems[phaseId] || [];
    const cid = `custom-${Date.now().toString(36)}`;
    rec.progress.customItems[phaseId].push({ id: cid, label });
    rec.progress.items[cid] = "not-started";
  });
});

app.addEventListener("change", (e) => {
  const ta = e.target.closest("textarea.note");
  if (!ta) return;
  mutateCurrent((rec) => {
    rec.progress.notes = rec.progress.notes || {};
    rec.progress.notes[ta.dataset.phase] = ta.value;
  });
});

document.querySelector(".overlay")?.remove();
window.addEventListener("hashchange", route);
route();
