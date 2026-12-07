// =============================================================
// progress.js — remembers how much you practise each day.
//
// For every day it saves (on this device only, in localStorage):
//   seconds: how long you practised (only while the camera can see you)
//   poses:   which poses you held for the full time you chose
//
//   goal:    the daily goal (minutes) that day
//
// A day counts for your streak when you practised for your daily goal.
// You choose the goal (5 minutes to 1.5 hours, on a slider) and the app recommends one for your
// age. The home screen (home.js) shows the streak and this week's days.
// =============================================================

const PROGRESS_NAME = "yogaBuddyProgress";
const GOAL_NAME = "yogaBuddyGoal";           // the daily goal you chose, in minutes
const GOAL_MIN = 5;              // the slider goes from 5 minutes…
const GOAL_MAX = 90;             // …to 1.5 hours
const GOAL_STEP = 5;
const OLD_STREAK_MINUTES = 10;   // days saved before you could choose counted at 10 minutes

// The goal we recommend, from your age (profile.js). Short enough to do
// every day: doing a little each day builds the habit better than a lot
// once a week.
//   under 13: 10 min · 13–17: 15 min · 18–59: 20 min · 60 and over: 15 min
function recommendedMinutes() {
  const profile = (typeof getProfile === "function" ? getProfile() : null) || window.yogaProfile || {};
  const age = Number(profile.age);
  if (!age) return 10;
  if (age < 13) return 10;
  if (age < 18) return 15;
  if (age < 60) return 20;
  return 15;
}

// Why we recommend it (shown under the choices)
function recommendedReason() {
  const profile = (typeof getProfile === "function" ? getProfile() : null) || window.yogaProfile || {};
  const age = Number(profile.age);
  if (!age) return "A good start for anyone.";
  if (age < 13) return "Just right for kids: short and fun every day.";
  if (age < 18) return "Fits around school, and enough to build strength and focus.";
  if (age < 60) return "Enough to feel stronger and calmer, without taking over your day.";
  return "Gentle and steady every day.";
}

// The goal you chose, or null if you haven't chosen yet
function chosenGoal() {
  try {
    const minutes = Number(localStorage.getItem(GOAL_NAME));
    return minutes >= GOAL_MIN && minutes <= GOAL_MAX ? minutes : null;
  } catch (error) {
    return null;
  }
}

// The goal in use now: your choice, or the recommended one until you choose
function dailyGoal() {
  return chosenGoal() || recommendedMinutes();
}

function setDailyGoal(minutes) {
  try {
    localStorage.setItem(GOAL_NAME, String(minutes));
  } catch (error) {
    // storage blocked: the goal works for this visit only
  }
  // Today counts with the new goal
  const progress = loadProgress();
  todayIn(progress).goal = minutes;
  saveProgress(progress);
}

// "25 min", "1 h", "1 h 30 min"
function goalText(minutes) {
  if (minutes < 60) return minutes + " min";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h + " h" + (m ? " " + m + " min" : "");
}

// The goal for one day: the goal that day, or for older days the old 10 minutes
function goalFor(day, isToday) {
  if (isToday) return dailyGoal();
  return (day && day.goal) || OLD_STREAK_MINUTES;
}

// Today's date as "2026-10-28" (in the person's own time zone)
function dayKey(date) {
  const d = date || new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" +
         String(d.getDate()).padStart(2, "0");
}

// Every day saved so far: { "2026-10-28": { seconds: 412, poses: ["tadasana"] }, … }
function loadProgress() {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS_NAME)) || {};
  } catch (error) {
    return {};
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_NAME, JSON.stringify(progress));
  } catch (error) {
    // storage blocked: today's practice is not remembered
  }
}

function todayIn(progress) {
  const key = dayKey();
  if (!progress[key]) {
    progress[key] = { seconds: 0, poses: [] };
  }
  return progress[key];
}

// Add some practice time to today (practice.js calls this every few seconds)
function addPracticeTime(seconds) {
  const progress = loadProgress();
  const day = todayIn(progress);
  day.seconds += seconds;
  day.goal = dailyGoal();   // remember today's goal, so changing it later doesn't change old days
  saveProgress(progress);
}

// Remember that a pose was held for the full time today (coach.js)
function recordPose(poseId) {
  const progress = loadProgress();
  const day = todayIn(progress);
  if (!day.poses.includes(poseId)) {
    day.poses.push(poseId);
  }
  saveProgress(progress);
}

// Did this day count for the streak? (practised for that day's goal)
function streakDay(day, isToday) {
  return !!day && day.seconds >= goalFor(day, isToday) * 60;
}

// Did you hold all 5 Basic Asanas that day?
function allPosesDay(day) {
  // Only the 5 Basic Asanas count (basic: true in poses.js)
  return !!day && POSES.filter(function (pose) { return pose.basic; })
    .every(function (pose) { return day.poses.includes(pose.id); });
}

// How many days in a row you reached your daily goal. Today counts once
// it is done; until then the streak from yesterday still stands.
function currentStreak(progress) {
  const date = new Date();
  const today = dayKey(date);
  if (!streakDay(progress[today], true)) {
    date.setDate(date.getDate() - 1);
  }
  let days = 0;
  while (streakDay(progress[dayKey(date)], dayKey(date) === today)) {
    days++;
    date.setDate(date.getDate() - 1);
  }
  return days;
}

// This week, Monday to Sunday: one entry per day
function thisWeek(progress) {
  const monday = new Date();
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));   // back to Monday
  const week = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const day = progress[dayKey(date)];
    week.push({
      letter: "MTWTFSS"[i],
      isToday: dayKey(date) === dayKey(),
      isFuture: date > new Date() && dayKey(date) !== dayKey(),
      practised: streakDay(day, dayKey(date) === dayKey()),
      allFive: allPosesDay(day)
    });
  }
  return week;
}


// =============================================================
// Per-pose results, the session log, the best streak and the first day.
// Everything stays on this device (localStorage). Older saved data is
// never changed: these are NEW keys next to it.
//
//   yogaBuddyPoseStats: { tadasana: { attempts, bestScore, lastScore, bestHold,
//                         lastPractised, bests, peak, name, sides }, … }
//   yogaBuddySessions:  [ { date, hour, seconds, avgScore, poses: ["tadasana"] }, … ]
//   yogaBuddyBestStreak: the longest streak ever (a number)
//   yogaBuddyFirstOpen:  the first day the app was opened ("2026-10-28")
// =============================================================

const POSE_STATS_NAME = "yogaBuddyPoseStats";
const SESSIONS_NAME = "yogaBuddySessions";
const BEST_STREAK_NAME = "yogaBuddyBestStreak";
const FIRST_OPEN_NAME = "yogaBuddyFirstOpen";
const MAX_SESSIONS = 500;   // keep the log small: only the newest 500

// Read and write a saved JSON value safely (storage can be blocked)
function readProgressValue(name, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(name));
    return value === null || value === undefined ? fallback : value;
  } catch (error) {
    return fallback;
  }
}

function writeProgressValue(name, value) {
  try {
    localStorage.setItem(name, JSON.stringify(value));
  } catch (error) {
    // storage blocked or full: only this visit knows
  }
}

// A score must be a number from 0 to 100, or null
function tidyScore(value) {
  const n = Number(value);
  return value === null || value === undefined || value === "" || isNaN(n) ? null
    : Math.max(0, Math.min(100, Math.round(n)));
}

function loadPoseStats() {
  const stats = readProgressValue(POSE_STATS_NAME, {});
  return stats && typeof stats === "object" ? stats : {};
}

// Save one pose result. Gives back what changed, for the result screen:
//   isPersonalBest: better than every earlier score of this pose
//   previousBest:   the best score before this one (or null)
//   lastScore:      the score last time (or null)
//   newBadges:      badges earned just now (rewards.js)
// Optional extras: side ("left"/"right", for one-sided poses like Tree)
// and seconds (how long the whole try took).
function recordPoseResult(result) {
  const r = result || {};
  const stats = loadPoseStats();
  const old = stats[r.poseId] || { attempts: 0, bestScore: null, lastScore: null, bestHold: 0, bests: 0 };
  const avg = tidyScore(r.avgScore);
  const best = tidyScore(r.bestScore);
  const hold = Math.max(0, Math.round(Number(r.holdSeconds) || 0));

  const previousBest = old.bestScore === undefined ? null : old.bestScore;
  const lastScore = old.lastScore === undefined ? null : old.lastScore;
  // A personal best needs an earlier score to beat
  const isPersonalBest = avg !== null && previousBest !== null && avg > previousBest;

  const fresh = Object.assign({}, old);
  fresh.name = r.poseName || old.name || r.poseId;
  fresh.attempts = (old.attempts || 0) + 1;
  fresh.lastPractised = dayKey();
  fresh.bestHold = Math.max(old.bestHold || 0, hold);
  if (avg !== null) {
    fresh.lastScore = avg;
    // The best is the best AVERAGE, so it is fair to compare with next time
    fresh.bestScore = previousBest === null ? avg : Math.max(previousBest, avg);
  }
  if (best !== null) {
    fresh.peak = Math.max(old.peak || 0, best);   // the best single moment ever
  }
  if (isPersonalBest) {
    fresh.bests = (old.bests || 0) + 1;
  }
  // One-sided poses: remember the newest score for each side
  if (avg !== null && (r.side === "left" || r.side === "right")) {
    fresh.sides = Object.assign({}, old.sides);
    fresh.sides[r.side] = { score: avg, date: dayKey() };
  }
  stats[r.poseId] = fresh;
  writeProgressValue(POSE_STATS_NAME, stats);

  // The session log
  const log = sessionLog();
  log.push({
    date: dayKey(),
    hour: new Date().getHours(),
    seconds: Math.max(0, Math.round(Number(r.seconds) || hold)),
    avgScore: avg,
    poses: [r.poseId]
  });
  writeProgressValue(SESSIONS_NAME, log.slice(-MAX_SESSIONS));

  bestStreak();   // keep the best streak up to date
  const newBadges = typeof checkBadges === "function" ? checkBadges() : [];
  return { isPersonalBest: isPersonalBest, previousBest: previousBest, lastScore: lastScore, newBadges: newBadges };
}

// One pose's results, or null if it was never practised here
function poseStats(poseId) {
  const s = loadPoseStats()[poseId];
  if (!s) {
    return null;
  }
  return {
    attempts: s.attempts || 0,
    bestScore: s.bestScore === undefined ? null : s.bestScore,
    lastScore: s.lastScore === undefined ? null : s.lastScore,
    bestHold: s.bestHold || 0,
    lastPractised: s.lastPractised || null,
    bests: s.bests || 0,
    sides: s.sides || null,
    name: s.name || poseId
  };
}

// Every pose's results: { tadasana: {…}, … }
function allPoseStats() {
  const all = {};
  for (const id of Object.keys(loadPoseStats())) {
    all[id] = poseStats(id);
  }
  return all;
}

// Every session, oldest first, newest last
function sessionLog() {
  const log = readProgressValue(SESSIONS_NAME, []);
  return Array.isArray(log) ? log : [];
}

// The longest streak ever. It looks through every saved day (the same
// streak rule as currentStreak) and remembers the biggest number.
function bestStreak() {
  const progress = loadProgress();
  const today = dayKey();
  let best = 0;
  let run = 0;
  let previous = null;
  for (const key of Object.keys(progress).sort()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !streakDay(progress[key], key === today)) {
      run = 0;
      previous = null;
      continue;
    }
    run = previous && nextDayKey(previous) === key ? run + 1 : 1;
    previous = key;
    best = Math.max(best, run);
  }
  const saved = Number(readProgressValue(BEST_STREAK_NAME, 0)) || 0;
  best = Math.max(best, saved, currentStreak(progress));
  if (best !== saved) {
    writeProgressValue(BEST_STREAK_NAME, best);
  }
  return best;
}

// "2026-10-28" → "2026-10-29"
function nextDayKey(key) {
  const parts = key.split("-").map(Number);
  return dayKey(new Date(parts[0], parts[1] - 1, parts[2] + 1));
}

// The first day the app was opened on this device. For people who used it
// before this was saved: the oldest saved practice day.
function firstOpenDate() {
  let first = readProgressValue(FIRST_OPEN_NAME, "");
  if (typeof first === "string" && /^\d{4}-\d{2}-\d{2}$/.test(first)) {
    return first;
  }
  const days = Object.keys(loadProgress()).filter(function (key) {
    return /^\d{4}-\d{2}-\d{2}$/.test(key);
  }).sort();
  first = days.length ? days[0] : dayKey();
  writeProgressValue(FIRST_OPEN_NAME, first);
  return first;
}

firstOpenDate();   // remember the first day as soon as any page opens
