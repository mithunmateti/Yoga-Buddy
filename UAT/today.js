// =============================================================
// today.js — the top of the Home screen (a classic script, after home.js).
//
//   1. Streak banner: after 6 pm, if today's goal isn't met yet and you
//      have a streak, a short "your streak ends at midnight" note.
//   2. Today's Flow: ONE big Start button, picked for you (see pickToday).
//   3. Two small cards for low-energy days: Just 2 minutes, Desk reset.
//   4. The 7-day starter: "Day 3 of 7" with 7 dots.
//   5. After your first week: a week summary card you can share.
//   6. Your progress: a score line, how well you know each pose, badges.
//
// It only reads other files' functions (progress.js, rewards.js,
// safety.js, settings.js, flows.js) after checking they exist, so Home
// still works if one of them is missing. Everything stays on this
// device (localStorage).
// =============================================================

const PROGRAM_KEY = "yogaBuddyProgram";            // { id: "starter7", startDate, doneDays: [1, 2], baseAttempts }
const WEEK_RECAP_KEY = "yogaBuddyWeekRecapHidden";  // "yes" once the week card is hidden
const STARTER_DAY_COUNT = 7;

// ----- Small safe helpers -----
function todayCall(fn, fallback) {
  try {
    const value = fn();
    return value === undefined ? fallback : value;
  } catch (error) {
    return fallback;
  }
}

function todaySetting(name, fallback) {
  return todayCall(function () {
    return typeof getSetting === "function" ? getSetting(name) : fallback;
  }, fallback);
}

function todayKey(date) {
  if (typeof dayKey === "function") {
    return dayKey(date);
  }
  const d = date || new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

function daysAgoKey(days) {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return todayKey(date);
}

function todayEscape(text) {
  return String(text === null || text === undefined ? "" : text)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function findPose(id) {
  return typeof POSES === "undefined" ? null : POSES.find(function (p) { return p.id === id; }) || null;
}

function cautionFor(pose) {
  return todayCall(function () {
    return pose && typeof poseCaution === "function" ? poseCaution(pose) : null;
  }, null);
}

function isAvoided(pose) {
  const caution = cautionFor(pose);
  return !!caution && caution.level === "avoid";
}

function statsFor(id) {
  return todayCall(function () {
    return typeof poseStats === "function" ? poseStats(id) : null;
  }, null);
}

function doneToday(id) {
  const stats = statsFor(id);
  return !!stats && stats.lastPractised === todayKey();
}

// About how long a flow takes, in minutes: each position is about 7
// seconds to move into, plus its words, plus its hold
function flowMinutes(flow, rounds) {
  if (!flow || !flow.positions) {
    return 0;
  }
  let seconds = 0;
  for (const position of flow.positions) {
    const words = String(position.say || "").split(/\s+/).length;
    seconds += 7 + Math.round(words / 2.5) + (position.hold || 0);
  }
  return Math.max(1, Math.round(seconds * (rounds || 1) / 60));
}

function practiceLink(id, rounds) {
  return "practice.html?pose=" + encodeURIComponent(id) + "&rounds=" + (rounds || 1);
}

// A small "Go gently" or "Better to skip" tag, or ""
function cautionTagHTML(pose) {
  const caution = cautionFor(pose);
  if (!caution) {
    return "";
  }
  return `<span class="caution-tag ${caution.level}" title="${todayEscape(caution.text)}">${caution.level === "avoid" ? "Better to skip" : "Go gently"}</span>`;
}


// =============================================================
// The 7-day starter: which days are done
// =============================================================
// A day counts as done when its flow was FINISHED: coach.js saves a
// result (recordPoseResult, progress.js) only at the end of a flow. So
// when Home opens, we look at each starter day's saved results. The
// program remembers how many tries each day had when it started
// (baseAttempts), so older tries (an earlier run of the starter) don't count.

function loadProgram() {
  const program = todayCall(function () { return JSON.parse(localStorage.getItem(PROGRAM_KEY)); }, null);
  if (!program || typeof program !== "object" || program.id !== "starter7") {
    return null;
  }
  program.doneDays = Array.isArray(program.doneDays) ? program.doneDays.filter(function (d) {
    return Number.isInteger(d) && d >= 1 && d <= STARTER_DAY_COUNT;
  }) : [];
  return program;
}

function saveProgram(program) {
  try {
    localStorage.setItem(PROGRAM_KEY, JSON.stringify(program));
  } catch (error) {
    // storage blocked: the program works for this visit only
  }
}

function attemptsFor(id) {
  const stats = statsFor(id);
  return stats ? stats.attempts || 0 : 0;
}

function startProgram() {
  const base = {};
  for (let day = 1; day <= STARTER_DAY_COUNT; day++) {
    base[day] = attemptsFor("starterday" + day);
  }
  const program = { id: "starter7", startDate: todayKey(), doneDays: [], baseAttempts: base };
  saveProgram(program);
  return program;
}

// Look for starter days finished since last time, and save them
function syncProgram() {
  const program = loadProgram();
  if (!program) {
    return null;
  }
  const base = program.baseAttempts && typeof program.baseAttempts === "object" ? program.baseAttempts : null;
  let changed = false;
  for (let day = 1; day <= STARTER_DAY_COUNT; day++) {
    if (program.doneDays.indexOf(day) !== -1) {
      continue;
    }
    const stats = statsFor("starterday" + day);
    if (!stats || !stats.attempts) {
      continue;
    }
    const finished = base
      ? stats.attempts > (Number(base[day]) || 0)
      : !!stats.lastPractised && stats.lastPractised >= (program.startDate || "");
    if (finished) {
      program.doneDays.push(day);
      changed = true;
    }
  }
  if (changed) {
    program.doneDays.sort(function (a, b) { return a - b; });
    saveProgram(program);
    // The "7 day program" badge (rewards.js) reads doneDays
    todayCall(function () { return typeof checkBadges === "function" ? checkBadges() : []; }, []);
  }
  return program;
}

// { program, done, next (the next day to do, or null when all are done), doneToday }
function programState() {
  const program = syncProgram();
  if (!program) {
    return { program: null, done: 0, next: null, doneToday: false };
  }
  let next = null;
  for (let day = 1; day <= STARTER_DAY_COUNT; day++) {
    if (program.doneDays.indexOf(day) === -1) {
      next = day;
      break;
    }
  }
  const finishedToday = program.doneDays.some(function (day) { return doneToday("starterday" + day); });
  return { program: program, done: program.doneDays.length, next: next, doneToday: finishedToday };
}


// =============================================================
// Today's Flow: what to do today
// =============================================================
// In this order:
//   1. the next day of the 7-day starter (if you started it and haven't
//      done a day today)
//   2. focus "desk" in Settings: the Desk reset
//   3. before 11 am: the Morning Flow; after 8 pm: the Bedtime Stretch
//      (if they suit your focus and you haven't done them today)
//   4. otherwise a mix of single poses for your focus and session length,
//      favouring poses you haven't done this week. Poses that are "better
//      to skip" for your body (safety.js) are left out.

const FOCUS_LABELS = {
  back: "Back care", hips: "Hips", balance: "Balance", calm: "Calm", strength: "Strength", desk: "Desk"
};

// Poses that suit each focus (ids from the pose files)
const FOCUS_POSES = {
  back: ["tadasana", "bhujangasana", "ardhabhujangasana", "setubandhasana", "salabhasana", "vajrasana",
         "chairraisedarms", "dandasana", "sukhasana", "utkatasana", "virabhadrasana1", "phalakasana"],
  hips: ["virabhadrasana2", "virabhadrasana1", "utkatakonasana", "upavesasana", "trikonasana",
         "utthitaparsvakonasana", "sukhasana", "janusirsasana", "setubandhasana", "parsvottanasana"],
  balance: ["tadasana", "vrikshasana", "garudasana", "virabhadrasana3", "ardhachandrasana",
            "utthitahastapadangusthasana", "natarajasana", "virabhadrasana2"],
  calm: ["sukhasana", "vajrasana", "dandasana", "paschimottanasana", "janusirsasana", "setubandhasana",
         "chairforwardbend", "uttanasana", "tadasana"],
  strength: ["utkatasana", "phalakasana", "navasana", "virabhadrasana1", "virabhadrasana2",
             "utkatakonasana", "salabhasana", "virabhadrasana3", "vasisthasana", "chaturanga"],
  desk: ["chairraisedarms", "chairforwardbend", "tadasana", "utkatasana"]
};

// How many poses, and how long to hold each, for each session length
const MIX_SIZE = {
  2: { count: 3, hold: 20 },
  5: { count: 4, hold: 40 },
  10: { count: 7, hold: 55 },
  20: { count: 12, hold: 70 }
};

// Standing first, lying down last (a calm way to finish)
const GROUP_ORDER = ["standing", "kneeling", "sitting", "armsupport", "prone", "supine"];

function sessionMinutesSetting() {
  const minutes = Number(todaySetting("sessionMinutes", 10));
  return MIX_SIZE[minutes] ? minutes : 10;
}

// A number from 0 to 1 that is the same all day for this pose, so the
// pick doesn't jump around each time Home opens, but changes tomorrow
function dailyJitter(text) {
  let hash = 0;
  const s = text + todayKey();
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) % 1000003;
  }
  return (hash % 1000) / 1000;
}

function todaySinglePoses() {
  if (typeof POSES === "undefined") {
    return [];
  }
  return POSES.filter(function (p) {
    return !p.positions && !p.program && !p.hiddenFromList && Array.isArray(p.steps) && Array.isArray(p.checks);
  });
}

function pickMix(focus, minutes) {
  const size = MIX_SIZE[minutes] || MIX_SIZE[10];
  const allStats = todayCall(function () { return typeof allPoseStats === "function" ? allPoseStats() : {}; }, {}) || {};
  const weekAgo = daysAgoKey(6);
  function tried(p) {
    const st = allStats[p.id];
    return !!st && st.attempts > 0;
  }
  // Never "better to skip" poses; Hard poses only once you have tried them
  const allowed = todaySinglePoses().filter(function (p) {
    return !isAvoided(p) && (p.level !== "Hard" || tried(p));
  });
  function isFresh(p) {
    const st = allStats[p.id];
    return !st || !st.lastPractised || st.lastPractised < weekAgo;
  }
  function rank(list) {
    return list.map(function (p) {
      let score = 0;
      if (isFresh(p)) score += 3;
      if (!tried(p) && p.level === "Medium") score -= 1;
      if (p.level === "Easy") score += 0.5;
      const level = todayCall(function () { return typeof masteryLevel === "function" ? masteryLevel(p.id) : "new"; }, "new");
      if (level === "mastered") score -= 1;
      if (level === "learning") score += 0.5;
      score += dailyJitter(p.id) * 1.5;
      return { pose: p, score: score };
    }).sort(function (a, b) { return b.score - a.score; }).map(function (item) { return item.pose; });
  }
  // Poses for your focus first, then (only if more are needed) other poses
  const focusIds = FOCUS_POSES[focus] || [];
  const inFocus = rank(allowed.filter(function (p) { return focusIds.indexOf(p.id) !== -1; }));
  const others = rank(allowed.filter(function (p) { return focusIds.indexOf(p.id) === -1; }));
  const ordered = inFocus.length >= 2 ? inFocus.concat(others) : rank(allowed);
  if (!ordered.length) {
    return null;
  }
  // Keep to one way of facing the camera where possible, so you don't have
  // to turn around. If there aren't enough, the rest come after, so you
  // turn only once.
  const view = ordered[0].view;
  const sameView = ordered.filter(function (p) { return p.view === view; });
  const otherView = ordered.filter(function (p) { return p.view !== view; });
  const chosen = sameView.slice(0, size.count);
  const extra = otherView.slice(0, size.count - chosen.length);
  let hold = size.hold;
  const total = chosen.length + extra.length;
  if (total < size.count) {
    hold = Math.min(90, Math.round(size.hold * size.count / total));
  }
  // Standing first, lying down last, within each way of facing
  function byGroup(a, b) {
    const ga = GROUP_ORDER.indexOf(a.group);
    const gb = GROUP_ORDER.indexOf(b.group);
    return (ga === -1 ? 99 : ga) - (gb === -1 ? 99 : gb);
  }
  const list = chosen.sort(byGroup).concat(extra.sort(byGroup));
  return { ids: list.map(function (p) { return p.id; }), secs: hold, fresh: list.filter(isFresh).length };
}

// The mix stays the same all day (unless your settings change)
function todaysMix(focus, minutes) {
  const signature = [focus, minutes, (todaySetting("limits", []) || []).join("+")].join("|");
  const saved = todayCall(function () {
    return typeof TODAY_FLOW_NAME === "string" ? JSON.parse(localStorage.getItem(TODAY_FLOW_NAME)) : null;
  }, null);
  if (saved && saved.date === todayKey() && saved.signature === signature && Array.isArray(saved.ids) &&
      saved.ids.length && saved.ids.every(function (id) { const p = findPose(id); return p && !isAvoided(p); })) {
    return saved;
  }
  const mix = pickMix(focus, minutes);
  if (!mix) {
    return null;
  }
  mix.date = todayKey();
  mix.signature = signature;
  mix.label = focus && FOCUS_LABELS[focus] ? FOCUS_LABELS[focus] + " focus" : "Picked for you";
  try {
    localStorage.setItem(typeof TODAY_FLOW_NAME === "string" ? TODAY_FLOW_NAME : "yogaBuddyTodayFlow", JSON.stringify(mix));
  } catch (error) {
    // storage blocked: the web address still carries the mix
  }
  return mix;
}

// What Today's Flow card shows: { title, why, names, href, guideHref, minutes, done }
function pickToday() {
  const hour = new Date().getHours();
  const focus = String(todaySetting("focus", "") || "");
  const minutes = sessionMinutesSetting();
  const focusWords = FOCUS_LABELS[focus] ? FOCUS_LABELS[focus] + " focus" : "";

  function fromFlow(flow, rounds, why) {
    return {
      title: flow.sanskrit,
      subtitle: rounds > 1 ? flow.english + " \u00b7 " + rounds + " rounds" : flow.english,
      why: why,
      names: flow.positions.map(function (p) { return p.english || p.sanskrit; }),
      href: practiceLink(flow.id, rounds),
      guideHref: "guide.html?pose=" + encodeURIComponent(flow.id),
      done: doneToday(flow.id),
      minutes: flowMinutes(flow, rounds),
      figures: flow.positions.map(function (p) { return p.figure; }).filter(Boolean),
      images: []
    };
  }

  // 1. The 7-day starter
  const state = programState();
  if (state.program && state.next && !state.doneToday) {
    const flow = findPose("starterday" + state.next);
    if (flow) {
      return fromFlow(flow, 1, "Day " + state.next + " of your 7-day starter, about " + flowMinutes(flow, 1) + " min");
    }
  }

  // 2. Desk focus
  const desk = findPose("deskreset");
  if (focus === "desk" && desk && !isAvoided(desk)) {
    const rounds = { 2: 1, 5: 2, 10: 3, 20: 4 }[minutes] || 1;
    return fromFlow(desk, rounds, "Desk focus, about " + flowMinutes(desk, rounds) + " min on a chair");
  }

  // 3. Morning and bedtime
  const morning = findPose("morningflow");
  if (hour < 11 && ["", "balance", "strength"].indexOf(focus) !== -1 && morning && !isAvoided(morning) && !doneToday("morningflow")) {
    if (minutes <= 2) {
      const quick = findPose("just2");
      if (quick && !isAvoided(quick)) {
        return fromFlow(quick, 1, "A quick morning stretch, about " + flowMinutes(quick, 1) + " min");
      }
    } else {
      // as many whole rounds as fit in the time you chose
      const rounds = Math.max(1, Math.min(4, Math.floor(minutes / flowMinutes(morning, 1))));
      return fromFlow(morning, rounds, [focusWords, "a gentle wake-up", "about " + flowMinutes(morning, rounds) + " min"].filter(Boolean).join(", "));
    }
  }
  const bedtime = findPose("bedtimeflow");
  if (hour >= 20 && minutes >= 5 && ["", "calm", "back", "hips"].indexOf(focus) !== -1 && bedtime && !isAvoided(bedtime) && !doneToday("bedtimeflow")) {
    const rounds = minutes >= 20 ? 2 : 1;
    return fromFlow(bedtime, rounds, [focusWords, "calm before sleep", "about " + flowMinutes(bedtime, rounds) + " min"].filter(Boolean).join(", "));
  }

  // 4. A mix of single poses
  const mix = todaysMix(focus, minutes);
  if (!mix || typeof buildMixFlow !== "function") {
    return null;
  }
  const flow = buildMixFlow(mix.ids, mix.secs, mix.label);
  if (!flow) {
    return null;
  }
  const query = "&mix=" + encodeURIComponent(mix.ids.join(",")) + "&secs=" + mix.secs + "&label=" + encodeURIComponent(mix.label);
  const fresh = Number(mix.fresh) || 0;
  const why = [
    focusWords,
    "about " + flowMinutes(flow, 1) + " min",
    fresh ? fresh + (fresh === 1 ? " pose you haven't done this week" : " poses you haven't done this week") : "poses you know"
  ].filter(Boolean).join(", ");
  return {
    title: "Today's Flow",
    subtitle: flow.positions.length + (flow.positions.length === 1 ? " pose" : " poses") + ", " + mix.secs + " seconds each",
    why: why,
    names: flow.positions.map(function (p) { return p.english; }),
    href: "practice.html?pose=todayflow&rounds=1" + query,
    guideHref: "guide.html?pose=todayflow" + query,
    done: doneToday("todayflow"),
    minutes: flowMinutes(flow, 1),
    figures: [],
    images: mix.ids.map(function (id) { const pose = findPose(id); return pose && pose.image; }).filter(Boolean)
  };
}


// =============================================================
// Drawing each part
// =============================================================

function showStreakRisk() {
  const box = document.getElementById("streak-risk");
  if (!box) {
    return;
  }
  box.hidden = true;
  if (new Date().getHours() < 18 || todaySetting("showStreak", true) === false) {
    return;
  }
  if (typeof loadProgress !== "function" || typeof currentStreak !== "function" || typeof streakDay !== "function") {
    return;
  }
  const progress = todayCall(loadProgress, {}) || {};
  const today = progress[todayKey()];
  if (todayCall(function () { return streakDay(today, true); }, true)) {
    return;   // today's goal is already met
  }
  const streak = todayCall(function () { return currentStreak(progress); }, 0);
  if (streak < 1) {
    return;
  }
  const goal = todayCall(function () { return typeof dailyGoal === "function" ? dailyGoal() : 10; }, 10);
  const left = Math.max(1, Math.ceil((goal * 60 - ((today && today.seconds) || 0)) / 60));
  // Honest words: 2 minutes only keeps the streak if 2 minutes is all that is left
  const keeps = left <= 2 ? "2 minutes keeps it." : left + " more minutes keeps it. Start with 2.";
  box.innerHTML = `
    <p class="streak-risk-text"><b>Your ${streak}-day streak ends at midnight.</b> ${keeps}</p>
    <a class="button small-button streak-risk-button" href="${practiceLink("just2", 1)}">Start Just 2 minutes</a>
  `;
  box.hidden = false;
}

function showTodayFlow() {
  const box = document.getElementById("today-flow");
  if (!box) {
    return;
  }
  const pick = todayCall(pickToday, null);
  if (!pick) {
    box.hidden = true;
    return;
  }
  const shown = pick.names.slice(0, 4);
  const more = pick.names.length - shown.length;
  // A strip of the poses: stick figures for a flow (figure.js), or the
  // pose photos for a mix of single poses. Only a picture, so hidden from
  // screen readers (the names are in the list below).
  let strip = "";
  const figures = (pick.figures || []).slice(0, 4);
  if (figures.length && typeof figureSVG === "function") {
    strip = `<div class="today-strip today-figures" aria-hidden="true">${figures.map(function (f) { return "<span>" + figureSVG(f) + "</span>"; }).join("")}</div>`;
  } else if ((pick.images || []).length) {
    strip = `<div class="today-strip today-photos" aria-hidden="true">${pick.images.slice(0, 5).map(function (src) { return `<span><img src="${todayEscape(src)}" alt="" onerror="this.parentNode.remove()"></span>`; }).join("")}</div>`;
  }
  const minutes = Number(pick.minutes) || 0;
  box.innerHTML = `
    ${strip}
    <p class="today-kicker">${pick.done ? "Today's flow · done" : "Today's flow"}</p>
    <h2 id="today-flow-title" class="today-title">${todayEscape(pick.title)}</h2>
    <p class="today-subtitle">${todayEscape(pick.subtitle)}</p>
    <p class="today-why">${todayEscape(pick.why)}</p>
    <ol class="today-poses">
      ${shown.map(function (name) { return "<li>" + todayEscape(name) + "</li>"; }).join("")}
      ${more > 0 ? `<li class="today-more">and ${more} more</li>` : ""}
    </ol>
    <a class="button today-start${pick.done ? " secondary-button" : ""}" href="${pick.href}"><span>${pick.done ? "Do it again" : "Begin"}</span>${minutes ? `<span class="today-start-time">${minutes} min</span>` : ""}</a>
    <a class="today-steps" href="${pick.guideHref}">See the poses first</a>
  `;
  box.hidden = false;
}

function showQuickRow() {
  const box = document.getElementById("quick-row");
  if (!box) {
    return;
  }
  const cards = [
    { id: "just2", where: "standing" },
    { id: "deskreset", where: "on a chair" }
  ].map(function (item) {
    const flow = findPose(item.id);
    if (!flow) {
      return "";
    }
    return `
      <a class="quick-card" href="${practiceLink(flow.id, 1)}">
        <span class="quick-title">${todayEscape(flow.id === "just2" ? "Just 2 minutes" : "Desk reset")}</span>
        <span class="quick-note">About ${flowMinutes(flow, 1)} min, ${item.where}</span>
        ${cautionTagHTML(flow)}
      </a>`;
  }).join("");
  box.innerHTML = cards ? `<h2 class="section-title">Low on energy?</h2><div class="quick-cards">${cards}</div>` : "";
  box.hidden = !cards;
}

function showStarterCard() {
  const box = document.getElementById("starter-card");
  if (!box) {
    return;
  }
  if (!findPose("starterday1")) {
    box.hidden = true;
    return;
  }
  const state = programState();
  if (!state.program) {
    box.innerHTML = `
      <h2 class="starter-title">Try the 7-day starter</h2>
      <p class="starter-note">Seven short standing flows. Day 1 takes about 2 minutes, and each day adds a little.</p>
      <button type="button" class="button small-button starter-begin">Start the 7-day starter</button>
    `;
    box.hidden = false;
    return;
  }
  const dots = [];
  for (let day = 1; day <= STARTER_DAY_COUNT; day++) {
    const done = state.program.doneDays.indexOf(day) !== -1;
    const isNext = day === state.next;
    dots.push(`<li class="starter-dot${done ? " done" : ""}${isNext ? " next" : ""}"><span class="visually-hidden">Day ${day}${done ? ", done" : ""}</span></li>`);
  }
  let words;
  let action = "";
  if (!state.next) {
    words = `<h2 class="starter-title">You finished the 7-day starter</h2>
      <p class="starter-note">Seven days of yoga. That is a real habit. Keep going with Today's flow.</p>`;
    action = `<button type="button" class="button small-button secondary-button starter-begin">Start it again</button>`;
  } else if (state.doneToday) {
    words = `<h2 class="starter-title">Day ${state.done} of 7 done</h2>
      <p class="starter-note">Nice work today. Day ${state.next} is ready tomorrow.</p>`;
    action = `<a class="starter-early" href="${practiceLink("starterday" + state.next, 1)}">Or do day ${state.next} now</a>`;
  } else {
    const flow = findPose("starterday" + state.next);
    words = `<h2 class="starter-title">Day ${state.next} of 7</h2>
      <p class="starter-note">${todayEscape(flow ? flow.english : "")}, about ${flowMinutes(flow, 1)} min.</p>`;
    action = `<a class="button small-button" href="${practiceLink("starterday" + state.next, 1)}">Start day ${state.next}</a>`;
  }
  box.innerHTML = `
    <p class="today-kicker">7-day starter</p>
    ${words}
    <ol class="starter-dots" aria-label="${state.done} of 7 days done">${dots.join("")}</ol>
    ${action}
  `;
  box.hidden = false;
}

// After 7 days with the app: the week in numbers, and a picture to share
function showWeekRecap() {
  const box = document.getElementById("week-recap");
  if (!box) {
    return;
  }
  box.hidden = true;
  if (typeof weekSummary !== "function" || typeof firstOpenDate !== "function") {
    return;
  }
  if (todayCall(function () { return localStorage.getItem(WEEK_RECAP_KEY) === "yes"; }, false)) {
    return;
  }
  const first = todayCall(firstOpenDate, "");
  if (!first || first > daysAgoKey(7) || first < daysAgoKey(14)) {
    return;   // not a week yet, or the first week was long ago
  }
  const week = todayCall(weekSummary, null);
  if (!week) {
    return;
  }
  const canShare = typeof makeProgressCard === "function";
  box.innerHTML = `
    <p class="today-kicker">Your first week</p>
    <h2 class="recap-title">Look what you did</h2>
    <dl class="recap-numbers">
      <div><dt>Days you practised</dt><dd>${week.days} of 7</dd></div>
      <div><dt>Minutes</dt><dd>${week.minutes}</dd></div>
      <div><dt>Poses and flows</dt><dd>${week.poses}</dd></div>
      <div><dt>Best streak</dt><dd>${week.bestStreak} ${week.bestStreak === 1 ? "day" : "days"}</dd></div>
      ${typeof week.avgScore === "number" ? `<div><dt>Average score</dt><dd>${week.avgScore}</dd></div>` : ""}
    </dl>
    <div class="recap-actions">
      ${canShare ? `<button type="button" class="button small-button share-progress">Share my week</button>` : ""}
      <button type="button" class="button small-button secondary-button recap-hide">Hide this</button>
    </div>
    <p class="share-status" role="status"></p>
  `;
  box.hidden = false;
}

// A small line chart of your average score, last 14 scored sessions
function scoreLineHTML() {
  const log = todayCall(function () { return typeof sessionLog === "function" ? sessionLog() : []; }, []) || [];
  const scores = log.filter(function (s) { return s && typeof s.avgScore === "number"; }).slice(-14).map(function (s) { return s.avgScore; });
  if (scores.length < 2) {
    return `<p class="progress-empty">Finish two poses with a score to see your score line here.</p>`;
  }
  const W = 300;
  const H = 100;
  const pad = 10;
  const step = (W - pad * 2) / (scores.length - 1);
  const points = scores.map(function (score, i) {
    return [Math.round(pad + i * step), Math.round(H - pad - (score / 100) * (H - pad * 2))];
  });
  const line = points.map(function (p) { return p.join(","); }).join(" ");
  const last = points[points.length - 1];
  const first = scores[0];
  const latest = scores[scores.length - 1];
  const label = "Your average score over your last " + scores.length + " sessions went from " + first + " to " + latest + ".";
  return `
    <figure class="score-line">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${todayEscape(label)}" preserveAspectRatio="none">
        <line class="score-line-grid" x1="${pad}" y1="${H / 2}" x2="${W - pad}" y2="${H / 2}"></line>
        <polyline class="score-line-path" points="${line}" fill="none"></polyline>
        <circle class="score-line-dot" cx="${last[0]}" cy="${last[1]}" r="4"></circle>
      </svg>
      <figcaption>Last ${scores.length} sessions. Latest score <b>${latest}</b>.</figcaption>
    </figure>`;
}

const MASTERY_WORDS = { new: "New", learning: "Learning", steady: "Steady", mastered: "Mastered" };
const MASTERY_RANK = { mastered: 0, steady: 1, learning: 2, new: 3 };

function masteryHTML() {
  if (typeof masteryLevel !== "function") {
    return "";
  }
  const tiles = todaySinglePoses().map(function (pose) {
    const level = todayCall(function () { return masteryLevel(pose.id); }, "new");
    return { pose: pose, level: MASTERY_WORDS[level] ? level : "new" };
  }).sort(function (a, b) { return MASTERY_RANK[a.level] - MASTERY_RANK[b.level]; });
  function tile(item) {
    const stats = statsFor(item.pose.id);
    const best = stats && typeof stats.bestScore === "number" ? " · best " + stats.bestScore : "";
    return `<li class="mastery-tile ${item.level}">
      <a href="guide.html?pose=${encodeURIComponent(item.pose.id)}">
        <span class="mastery-name">${todayEscape(item.pose.english)}</span>
        <span class="mastery-level">${MASTERY_WORDS[item.level]}${best}</span>
        <span class="mastery-meter" aria-hidden="true"><i></i><i></i><i></i></span>
      </a></li>`;
  }
  const tried = tiles.filter(function (t) { return t.level !== "new"; });
  const untried = tiles.filter(function (t) { return t.level === "new"; });
  return `
    <h3 class="progress-subtitle">How well you know each pose</h3>
    ${tried.length ? `<ul class="mastery-grid">${tried.map(tile).join("")}</ul>` : `<p class="progress-empty">Try a pose and it shows up here.</p>`}
    ${untried.length ? `<details class="mastery-more"><summary>${untried.length} poses still to try</summary><ul class="mastery-grid">${untried.map(tile).join("")}</ul></details>` : ""}`;
}

function badgesHTML() {
  if (todaySetting("celebrations", true) === false || typeof earnedBadges !== "function") {
    return "";
  }
  // badges you already earned before badges existed (streaks, holds) show up now
  todayCall(function () { return typeof checkBadges === "function" ? checkBadges() : []; }, []);
  const earned = todayCall(earnedBadges, []) || [];
  const all = typeof BADGES !== "undefined" && Array.isArray(BADGES) ? BADGES : earned;
  const have = {};
  for (const badge of earned) {
    have[badge.id] = badge.earnedOn;
  }
  const items = all.map(function (badge) {
    const got = !!have[badge.id];
    return `<li class="badge-item${got ? " earned" : " locked"}">
      <span class="badge-title">${todayEscape(badge.title)}</span>
      <span class="badge-text">${todayEscape(badge.text)}</span>
      ${got ? `<span class="badge-date">Earned ${todayEscape(have[badge.id])}</span>` : ""}
    </li>`;
  }).join("");
  return `
    <h3 class="progress-subtitle">Badges <span class="badge-count">${earned.length} of ${all.length}</span></h3>
    <ul class="badge-list">${items}</ul>`;
}

function showProgress() {
  const box = document.getElementById("progress");
  if (!box) {
    return;
  }
  const canShare = typeof makeProgressCard === "function";
  box.innerHTML = `
    <h2 class="section-title">Your progress</h2>
    <div class="progress-card">
      <h3 class="progress-subtitle">Your score</h3>
      ${scoreLineHTML()}
      ${masteryHTML()}
      ${badgesHTML()}
      ${canShare ? `<button type="button" class="button small-button share-progress">Share my progress</button><p class="share-status" role="status"></p>` : ""}
    </div>
  `;
}


// =============================================================
// Sharing a progress picture (rewards.js draws it)
// =============================================================
// iPhones only allow the share sheet straight after a tap, so the
// picture is made ahead of time, and the tap only shares it.
let progressFile = null;
let progressMaking = null;

function prepareProgressCard() {
  if (typeof makeProgressCard !== "function" || typeof File !== "function") {
    return Promise.resolve(null);
  }
  if (!progressMaking) {
    progressMaking = makeProgressCard({}).then(function (blob) {
      progressFile = new File([blob], "yoga-buddy-progress.png", { type: "image/png" });
      return progressFile;
    }).catch(function () {
      progressMaking = null;
      return null;
    });
  }
  return progressMaking;
}

function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
}

async function shareProgress(button) {
  const status = button.parentElement.querySelector(".share-status") ||
                 (button.closest("section") || document).querySelector(".share-status");
  function say(text) {
    if (status) {
      status.textContent = text;
    }
  }
  const file = progressFile || await prepareProgressCard();
  if (!file) {
    say("Sorry, the picture could not be made.");
    return;
  }
  try {
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: "My Yoga Buddy progress" });
      say("");
      return;
    }
  } catch (error) {
    if (error && error.name === "AbortError") {
      return;   // closed the share sheet
    }
    // otherwise: save it instead
  }
  try {
    downloadFile(file);
    say("The picture was saved to your downloads.");
  } catch (error) {
    say("Sorry, the picture could not be saved.");
  }
}


// =============================================================
// Buttons, and drawing everything
// =============================================================
document.addEventListener("click", function (event) {
  const begin = event.target.closest(".starter-begin");
  if (begin) {
    startProgram();
    location.href = practiceLink("starterday1", 1);
    return;
  }
  const share = event.target.closest(".share-progress");
  if (share) {
    shareProgress(share);
    return;
  }
  if (event.target.closest(".recap-hide")) {
    try {
      localStorage.setItem(WEEK_RECAP_KEY, "yes");
    } catch (error) {
      // storage blocked: it hides for now
    }
    const box = document.getElementById("week-recap");
    if (box) {
      box.hidden = true;
    }
  }
});

function showTodayParts() {
  for (const part of [showStreakRisk, showTodayFlow, showQuickRow, showStarterCard, showWeekRecap, showProgress]) {
    try {
      part();
    } catch (error) {
      console.warn("Home: a part could not be shown:", error);
    }
  }
  // Make the share picture a moment later (it reads the newest numbers)
  progressFile = null;
  progressMaking = null;
  setTimeout(prepareProgressCard, 1200);
}

showTodayParts();
// Coming back to Home with the Back button shows the newest numbers
window.addEventListener("pageshow", function (event) {
  if (event.persisted) {
    showTodayParts();
  }
});
