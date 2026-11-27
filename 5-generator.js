// RoadMap - deterministic, template-based roadmap generator.
// No AI service: plans are built from local data and clear rules,
// so the same answers always produce the same plan.

import { LANGUAGES } from "./languages.js";

const LANG_BY_ID = Object.fromEntries(LANGUAGES.map((l) => [l.id, l]));

export const GOALS = {
  web: "Build websites and web apps",
  mobile: "Build mobile apps",
  games: "Make games",
  data: "Work with data and AI",
  automation: "Automate tasks and scripts",
  systems: "Systems and low-level programming",
  blockchain: "Blockchain and smart contracts",
  general: "General programming skills",
};

export const EXPERIENCE = {
  none: "New to programming",
  basics: "I know some basics",
  intermediate: "I can build small programs",
  advanced: "I am an experienced programmer",
};

export const WEEKLY_HOURS = {
  "2": "Under 3 hours",
  "4": "3 to 5 hours",
  "8": "6 to 10 hours",
  "12": "More than 10 hours",
};

export const PACE = {
  relaxed: "Relaxed, no deadline",
  steady: "Steady progress",
  fast: "Fast track, I want to push",
};

export const FORMAT = {
  balanced: "Balanced mix",
  projects: "Mostly projects",
  exercises: "Mostly guided exercises",
};

const LEVEL_FACTOR = { "great-first": 0.9, approachable: 1.0, moderate: 1.15, steep: 1.35 };
const EXP_FACTOR = { none: 1.0, basics: 0.85, intermediate: 0.6, advanced: 0.4 };
const PACE_FACTOR = { relaxed: 1.2, steady: 1.0, fast: 0.85 };

// Goal tracks: topics, ecosystem hints for popular languages, project ideas.
const GOAL_TRACKS = {
  web: {
    topics: [
      "How the web works: HTTP, browsers, servers and APIs",
      "Reading and producing JSON",
      "Building a small web server or frontend with {ecosystem}",
      "Working with a database and SQL basics",
      "Deploying a simple app so others can use it",
    ],
    eco: {
      python: "Flask or FastAPI", javascript: "Node.js/Express or vanilla JS + HTML/CSS", typescript: "Node.js with Express or a framework like Next.js",
      php: "plain PHP or Laravel", ruby: "Ruby on Rails", go: "the net/http standard library", csharp: "ASP.NET Core",
      java: "Spring Boot", kotlin: "Ktor", elixir: "Phoenix", rust: "Axum or Actix Web", dart: "Flutter web or a Dart server",
    },
    projects: ["A personal portfolio site", "A small CRUD app (notes, tasks or bookmarks) with a real database"],
  },
  mobile: {
    topics: [
      "How mobile apps are structured: screens, navigation and state",
      "Building layouts and handling user input with {ecosystem}",
      "Fetching data from an API and caching it",
      "Local storage and offline behavior",
      "Testing on a real device and release basics",
    ],
    eco: {
      kotlin: "Android Studio and Jetpack Compose", swift: "Xcode and SwiftUI", dart: "Flutter",
      javascript: "React Native or Expo", typescript: "React Native or Expo", csharp: ".NET MAUI", java: "Android Studio",
    },
    projects: ["A two-screen app (list + detail) with live data", "A habit tracker or expense logger saved on device"],
  },
  games: {
    topics: [
      "Game loops, input handling and frame timing",
      "Sprites, collision and simple physics with {ecosystem}",
      "Scenes, menus and game state",
      "Sound, polish and difficulty balancing",
      "Packaging and sharing a playable build",
    ],
    eco: {
      csharp: "Unity", gdscript: "the Godot engine", lua: "LÖVE or Roblox Studio", cpp: "Unreal Engine or SFML",
      javascript: "HTML5 canvas or Phaser", python: "Pygame", gml: "GameMaker", rust: "Bevy", haxe: "Heaps or OpenFL",
    },
    projects: ["A clone of a classic arcade game", "A small original game with a menu, scoring and a game-over screen"],
  },
  data: {
    topics: [
      "Loading, cleaning and exploring tabular data with {ecosystem}",
      "Statistics fundamentals: distributions, correlation, sampling",
      "Visualizing data and communicating findings",
      "Intro to machine learning: train/test split and a first model",
      "Reproducible notebooks and project structure",
    ],
    eco: {
      python: "pandas, NumPy and scikit-learn", r: "tidyverse and ggplot2", julia: "DataFrames.jl",
      sql: "a real database such as PostgreSQL", matlab: "MATLAB toolboxes", scala: "Apache Spark",
    },
    projects: ["An analysis notebook answering a question with a public dataset", "A small end-to-end model with honest evaluation"],
  },
  automation: {
    topics: [
      "Reading and writing files, folders and archives",
      "Calling web APIs and parsing responses",
      "Scheduling and running scripts unattended",
      "Command-line interfaces and helpful flags",
      "Logging, error recovery and idempotent scripts",
    ],
    eco: {
      python: "requests, pathlib and argparse", bash: "coreutils, cron and pipes", powershell: "cmdlets and scheduled tasks",
      javascript: "Node.js scripts", go: "small CLI tools", autohotkey: "hotkeys and macros", jq: "JSON pipelines",
    },
    projects: ["A script that organizes or renames a messy folder", "A CLI tool that fetches data from an API and emails or saves a report"],
  },
  systems: {
    topics: [
      "Memory, pointers or ownership, and how data lives in RAM",
      "Concurrency: threads, async or message passing",
      "Interfacing with the operating system: files, sockets, processes",
      "Performance profiling and benchmarking",
      "Interoperating with C libraries",
    ],
    eco: {
      rust: "Cargo and the ownership model", c: "gcc/clang and make", cpp: "CMake and modern C++",
      zig: "the Zig build system", go: "goroutines and channels", assembly: "an assembler and debugger",
    },
    projects: ["A small CLI tool that outperforms a naive version", "A toy server or shell written from scratch"],
  },
  blockchain: {
    topics: [
      "How blockchains, wallets, gas and transactions work",
      "Writing, testing and reading smart contracts with {ecosystem}",
      "Common vulnerabilities and secure patterns (reentrancy, access control)",
      "Deploying to a public testnet",
      "Reading contract state from a small frontend",
    ],
    eco: {
      solidity: "Hardhat or Foundry", vyper: "Ape or Titanoboa", move: "the Move CLI on a testnet", cairo: "Starknet tooling",
    },
    projects: ["A simple token or escrow contract with tests", "A testnet dApp that reads and writes contract state"],
  },
  general: {
    topics: [
      "Problem solving: breaking problems into steps",
      "Reading other people's code and documentation",
      "Debugging systematically instead of guessing",
      "Writing maintainable code: naming, structure, comments",
      "Version control with Git and sharing code",
    ],
    eco: {},
    projects: ["A small utility that solves a problem you actually have", "A reference cheatsheet project you keep updating"],
  },
};

const PHASE_BASE_HOURS = { setup: 6, core: 30, everyday: 26, goal: 34, capstone: 24, cs: 20 };

// Which catalog category each goal maps to; used to flag unusual combos honestly.
const GOAL_CATEGORY = {
  web: "web", mobile: "mobile", games: "games", data: "data",
  automation: "automation", systems: "systems", blockchain: "blockchain", general: null,
};

function round1(n) {
  return Math.round(n * 10) / 10;
}

function hoursToWeeks(hours, hoursPerWeek) {
  const low = Math.max(1, Math.floor(hours / hoursPerWeek));
  const high = Math.max(low + 1, Math.ceil((hours * 1.25) / hoursPerWeek));
  return [low, high];
}

let uidCounter = 0;
function uid(prefix) {
  uidCounter += 1;
  return `${prefix}-${uidCounter.toString(36)}`;
}

function langPhaseTemplates(lang, answers, isAdditional) {
  const name = lang.name;
  const ecoMap = GOAL_TRACKS[answers.goal].eco || {};
  const eco = ecoMap[lang.id] || `the ${name} ecosystem`;
  const expFactor = EXP_FACTOR[answers.experience] ?? 1.0;
  const lvlFactor = LEVEL_FACTOR[lang.level] ?? 1.0;
  const paceFactor = PACE_FACTOR[answers.pace] ?? 1.0;
  const transfer = isAdditional ? 0.7 : 1.0;
  const scale = (base, expSensitive = true) =>
    round1(base * lvlFactor * paceFactor * transfer * (expSensitive ? expFactor : 1));

  const setupTopics = [
    `Install ${name} and set up your editor`,
    "Run your first program and understand what happened",
    `A guided tour of ${name} syntax`,
    `Where to find ${name} documentation and help`,
  ];
  const coreTopics = [
    "Variables, types and basic operators",
    "Control flow: conditions and loops",
    "Functions and organizing code",
    "Core data structures (lists, maps, strings)",
    "Handling errors without crashing",
    isAdditional ? `Map concepts you know onto ${name}: same ideas, new syntax` : `Modules and splitting code into files`,
  ];
  const everydayTopics = [
    `Idiomatic ${name}: how experienced developers write it`,
    "Using the standard library and popular packages",
    "Reading documentation and navigating unfamiliar code",
    "Testing your code and fixing bugs systematically",
    `A deeper look at ${name}'s paradigm (${lang.para[0]})`,
  ];
  const drillOrBuild = (drill, build) =>
    answers.format === "exercises" ? drill : answers.format === "projects" ? build : `${drill} Then ${build.charAt(0).toLowerCase()}${build.slice(1)}`;

  const goalCat = GOAL_CATEGORY[answers.goal];
  const unusualFit = Boolean(goalCat) && !lang.cats.includes(goalCat);
  const goalTopics = unusualFit
    ? [
        `What ${GOALS[answers.goal].toLowerCase()} actually involves, in plain terms`,
        `How far ${name} can take you toward this goal, and what practitioners usually reach for instead`,
        `A small project in this space, scoped to what ${name} does well`,
        "Reading real-world code from this space to see how it is structured",
      ]
    : GOAL_TRACKS[answers.goal].topics.map((t) => t.replace("{ecosystem}", eco));
  const goalExercise = unusualFit
    ? "Build the smallest possible project in this space, even a toy version."
    : drillOrBuild("Follow one guided tutorial in this track, then rebuild it from memory.", `${GOAL_TRACKS[answers.goal].projects[0]}.`);
  const capstoneProject = unusualFit ? GOAL_TRACKS.general.projects[1] : GOAL_TRACKS[answers.goal].projects[1];
  const capstoneTopics = [
    "Scope a project you can finish in a few weeks",
    "Plan milestones and build the smallest working version",
    "Iterate: add features, handle edge cases, refactor",
    "Write a README and share your project",
  ];

  return [
    {
      id: uid("ph"),
      kind: "setup",
      title: isAdditional ? `Get comfortable with ${name}` : `Set up and take your first steps in ${name}`,
      purpose: isAdditional
        ? `Install the tooling and see how ${name} differs from what you already know.`
        : `Get a working setup and demystify how ${name} programs run.`,
      topics: setupTopics,
      exercises: [
        drillOrBuild(`Complete 10 short ${name} syntax drills.`, `Build a tiny program that greets the user and does a calculation.`),
        "Customize your editor with formatting and linting so mistakes are caught early.",
      ],
      milestone: `You can write, run and explain a small ${name} program without following a tutorial.`,
      hours: scale(PHASE_BASE_HOURS.setup),
      prereq: isAdditional ? `Basic familiarity with ${answers.primaryName}.` : "None.",
    },
    {
      id: uid("ph"),
      kind: "core",
      title: `${name} fundamentals`,
      purpose: `Build a solid base: the ${name} concepts everything else depends on.`,
      topics: coreTopics,
      exercises: [
        drillOrBuild(`Solve 20 small problems (FizzBuzz, palindromes, list transforms).`, `Build a number-guessing game and a contact list in memory.`),
        "Rewrite one exercise three ways and compare the trade-offs.",
      ],
      milestone: `You can solve new small problems in ${name} without copying code.`,
      hours: scale(PHASE_BASE_HOURS.core),
      prereq: isAdditional ? `Finish the ${name} setup phase.` : "Finish the setup phase.",
    },
    {
      id: uid("ph"),
      kind: "everyday",
      title: `Everyday ${name}`,
      purpose: `Move from exercises to real, maintainable ${name} code.`,
      topics: everydayTopics,
      exercises: [
        drillOrBuild(`Do 5 katas focused on ${name} idioms.`, `Build a small tool you will actually use, with tests.`),
        "Read a small open-source project and summarize how it is structured.",
      ],
      milestone: "Your code has tests, handles bad input, and someone else could read it.",
      hours: scale(PHASE_BASE_HOURS.everyday),
      prereq: `Comfortable with ${name} fundamentals.`,
    },
    {
      id: uid("ph"),
      kind: "goal",
      title: unusualFit ? `Exploring ${GOALS[answers.goal].toLowerCase()} with ${name}` : `${GOALS[answers.goal]} with ${name}`,
      purpose: unusualFit
        ? `${name} is not a common choice for this goal, so this track stays small and transferable instead of pretending otherwise.`
        : `Apply ${name} to the kind of work you actually want to do.`,
      topics: goalTopics,
      exercises: [goalExercise, "Keep a short log of what blocked you and how you unblocked it."],
      milestone: unusualFit
        ? "You can explain how this space works and have built something small in it."
        : `You have a working project in this track that you built yourself.`,
      hours: scale(PHASE_BASE_HOURS.goal),
      prereq: `Everyday ${name} skills.`,
    },
    {
      id: uid("ph"),
      kind: "capstone",
      title: `Capstone: your own ${name} project`,
      purpose: "Prove to yourself that you can take an idea from blank file to finished project.",
      topics: capstoneTopics,
      exercises: [capstoneProject + ".", "Ask someone (or a community) to try it and note what confused them."],
      milestone: "A finished, documented project you can show others.",
      hours: scale(PHASE_BASE_HOURS.capstone, false),
      prereq: `The ${name} goal track.`,
    },
  ];
}

function csPhase(answers) {
  const paceFactor = PACE_FACTOR[answers.pace] ?? 1.0;
  return {
    id: uid("ph"),
    kind: "cs",
    title: "Computer science foundations",
    purpose: "The shared ideas underneath every language, so later phases make more sense.",
    topics: [
      "How computers store data: binary, memory, files",
      "Algorithms and what makes code fast or slow (big-O, informally)",
      "Data structures: arrays, maps, stacks, queues, trees (conceptually)",
      "How the internet and operating systems fit in",
    ],
    exercises: [
      "Trace three small programs by hand and predict their output.",
      "Implement a stack and a queue in your chosen language.",
    ],
    milestone: "You can explain, in your own words, what happens when a program runs.",
    hours: round1(PHASE_BASE_HOURS.cs * paceFactor * (EXP_FACTOR[answers.experience] ?? 1.0)),
    prereq: "None.",
  };
}

export function generateRoadmap(languageIds, answers) {
  if (!Array.isArray(languageIds) || languageIds.length === 0) {
    throw new Error("Choose at least one language.");
  }
  const langs = languageIds.map((id) => {
    const lang = LANG_BY_ID[id];
    if (!lang) throw new Error(`Unknown language: ${id}`);
    return lang;
  });
  const normalized = {
    goal: GOALS[answers.goal] ? answers.goal : "general",
    experience: EXPERIENCE[answers.experience] ? answers.experience : "none",
    hoursPerWeek: WEEKLY_HOURS[String(answers.hoursPerWeek)] ? Number(answers.hoursPerWeek) : 4,
    pace: PACE[answers.pace] ? answers.pace : "steady",
    format: FORMAT[answers.format] ? answers.format : "balanced",
    includeCS: Boolean(answers.includeCS),
    primaryName: langs[0].name,
  };

  const phases = [];
  if (normalized.includeCS) phases.push(csPhase(normalized));
  langs.forEach((lang, i) => {
    phases.push(...langPhaseTemplates(lang, normalized, i > 0));
  });

  phases.forEach((ph) => {
    ph.topics = ph.topics.map((label) => ({ id: uid("t"), label }));
    ph.exercises = ph.exercises.map((label) => ({ id: uid("x"), label }));
    ph.weeks = hoursToWeeks(ph.hours, normalized.hoursPerWeek);
  });

  const totalHours = round1(phases.reduce((s, p) => s + p.hours, 0));
  const totalWeeks = hoursToWeeks(totalHours, normalized.hoursPerWeek);

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    languages: langs.map((l) => l.id),
    answers: normalized,
    phases,
    totals: { hours: totalHours, weeks: totalWeeks },
    disclaimers: [
      "Estimates are rough ranges based on your answers, not promises.",
      "Generated locally from templates - no AI service was used.",
      ...(() => {
        const cat = GOAL_CATEGORY[normalized.goal];
        if (!cat) return [];
        const odd = langs.filter((l) => !l.cats.includes(cat)).map((l) => l.name);
        return odd.length
          ? [`${odd.join(" and ")} ${odd.length > 1 ? "are" : "is"} not commonly used for ${GOALS[normalized.goal].toLowerCase()}, so that track stays small and transferable.`]
          : [];
      })(),
    ],
  };
}
