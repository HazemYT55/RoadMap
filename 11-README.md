# RoadMap

An open source project that is responsible for making your roadmap my choosing your programming language.

**Live site:** https://hazemyt55.github.io/RoadMap/

RoadMap is a free web app that builds you a personalized programming-learning plan:

- Browse, search and filter a catalog of exactly **100 programming languages**, with categories (web, mobile, systems, data & AI, games, automation, functional, blockchain, education and more) and beginner-friendliness labels shown as rough guidance, not objective difficulty.
- Pick 1-3 languages and answer a short questionnaire: your goal, experience, weekly study time, pace, learning format, and whether to include computer-science foundations.
- Get a structured roadmap: ordered phases with topics, exercises, milestones and rough time estimates that adapt to your answers.
- Track progress (not started / in progress / complete), edit the plan (reorder, remove, add your own items), keep notes per phase, and save multiple roadmaps to reopen later.

## Honest limits

- **No AI service.** Plans are generated locally in your browser from curated templates and rules. The same answers always produce the same plan. If a language is an unusual choice for your goal, the plan says so and keeps that track small instead of faking expertise.
- **No account, no server.** Progress is stored in your browser's local storage only. Clearing browser data (or switching browser or device) loses it.
- **Estimates are rough ranges**, not promises or deadlines.
- **Built for PC.** The interface is designed for desktop screens; smaller screens get a basic stacked layout.

## Run it locally

It is a static site with no build step and no dependencies:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Project layout

```
index.html          single-page app shell
styles.css          styles (brand colors from the RoadMap logo)
languages.js        catalog of exactly 100 languages with metadata
generator.js        deterministic roadmap generator (local templates + rules)
storage.js          localStorage persistence with corruption handling
app.js              views, routing and interaction
run-tests.mjs       test suite (node run-tests.mjs)
logo.jpg            project logo
```

## Tests

```bash
node run-tests.mjs
```

Covers catalog integrity (100 unique languages, required metadata), generator structure, determinism and adaptation (experience, pace, weekly hours, multi-language transfer, goal tracks, unusual language+goal combos), progress tracking, editing operations, and storage round-trip including corrupted data.
