// =============================================================
// rewards.js — badges, how well you know each pose, and progress cards.
//
// A classic script (like progress.js, which must load first). Everything
// is worked out from what progress.js saved, on this device only.
//
//   BADGES            the list of badges you can earn
//   earnedBadges()    the badges you have, with the day you got each one
//   checkBadges()     looks for new badges, saves them, gives back the new ones
//   masteryLevel(id)  "new", "learning", "steady" or "mastered" for one pose
//   balanceInsight()  a sentence about your left and right sides, or null
//   weekSummary()     the last 7 days in numbers (for the week card)
//   makeProgressCard() draws a picture (PNG) of your progress to share
// =============================================================

const BADGES_NAME = "yogaBuddyBadges";       // { firstHold: "2026-11-02", … }
const PROGRAM_NAME = "yogaBuddyProgram";     // the 7-day program (written by the home page)

// Read a saved JSON value safely (storage can be blocked)
function readRewardsValue(name, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(name));
    return value === null || value === undefined ? fallback : value;
  } catch (error) {
    return fallback;
  }
}

function writeRewardsValue(name, value) {
  try {
    localStorage.setItem(name, JSON.stringify(value));
  } catch (error) {
    // storage blocked: the badge shows now but isn't remembered
  }
}

// Everything the badge tests need, read once
function badgeFacts() {
  const progress = typeof loadProgress === "function" ? loadProgress() : {};
  const days = Object.keys(progress).map(function (key) { return progress[key] || {}; });
  const stats = typeof allPoseStats === "function" ? allPoseStats() : {};
  const statList = Object.keys(stats).map(function (id) { return stats[id]; });
  const log = typeof sessionLog === "function" ? sessionLog() : [];
  const program = readRewardsValue(PROGRAM_NAME, null);
  return {
    days: days,
    progress: progress,
    stats: stats,
    statList: statList,
    log: log,
    bestStreak: typeof bestStreak === "function" ? bestStreak() : 0,
    programDays: program && Array.isArray(program.doneDays) ? program.doneDays.length : 0
  };
}

// Is this pose one of the desk resets? (an id or a flag with "desk" in it)
function isDeskPose(poseId) {
  if (/desk/i.test(String(poseId))) {
    return true;
  }
  const list = typeof POSES !== "undefined" ? POSES : [];
  const pose = list.find(function (p) { return p.id === poseId; });
  return !!pose && (pose.desk === true || pose.group === "desk" || /desk/i.test(String(pose.focus || "")));
}

// The badges. Each test looks at the facts and says yes or no.
const BADGES = [
  { id: "firstHold", title: "First hold", text: "You held a pose for the full time.",
    test: function (f) { return f.days.some(function (d) { return Array.isArray(d.poses) && d.poses.length > 0; }); } },
  { id: "streak3", title: "3 days in a row", text: "You reached your goal 3 days running.",
    test: function (f) { return f.bestStreak >= 3; } },
  { id: "streak7", title: "One full week", text: "7 days in a row. That is a real habit.",
    test: function (f) { return f.bestStreak >= 7; } },
  { id: "streak30", title: "30 day streak", text: "A whole month, every single day.",
    test: function (f) { return f.bestStreak >= 30; } },
  { id: "sessions10", title: "10 sessions", text: "You finished 10 practice sessions.",
    test: function (f) { return f.log.length >= 10; } },
  { id: "sessions50", title: "50 sessions", text: "50 sessions. You keep showing up.",
    test: function (f) { return f.log.length >= 50; } },
  { id: "score90", title: "Score of 90", text: "You scored 90 or more in a pose.",
    test: function (f) { return f.statList.some(function (s) { return s && s.bestScore >= 90; }); } },
  { id: "allFive", title: "All five basics", text: "You held all 5 Basic Asanas in one day.",
    test: function (f) { return typeof allPosesDay === "function" && f.days.some(allPosesDay); } },
  { id: "firstDesk", title: "Desk reset", text: "You did your first desk reset.",
    test: function (f) {
      return f.log.some(function (s) { return (s.poses || []).some(isDeskPose); }) ||
             Object.keys(f.stats).some(isDeskPose);
    } },
  { id: "program7", title: "7 day program", text: "You finished a whole 7 day program.",
    test: function (f) { return f.programDays >= 7; } },
  { id: "firstBest", title: "Personal best", text: "You beat your own best score.",
    test: function (f) { return f.statList.some(function (s) { return s && s.bests > 0; }); } },
  { id: "earlyBird", title: "Early bird", text: "You practised before 8 in the morning.",
    test: function (f) { return f.log.some(function (s) { return typeof s.hour === "number" && s.hour < 8; }); } },
  { id: "hold60", title: "One minute hold", text: "You held a pose for 60 seconds.",
    test: function (f) { return f.statList.some(function (s) { return s && s.bestHold >= 60; }); } }
];

// The badges you have earned, in the order of the list above
function earnedBadges() {
  const saved = readRewardsValue(BADGES_NAME, {});
  return BADGES.filter(function (badge) { return saved && saved[badge.id]; }).map(function (badge) {
    return { id: badge.id, title: badge.title, text: badge.text, earnedOn: saved[badge.id] };
  });
}

// Look for badges earned since last time. Saves them and gives back only the new ones.
function checkBadges() {
  const saved = readRewardsValue(BADGES_NAME, {});
  const have = saved && typeof saved === "object" ? saved : {};
  const facts = badgeFacts();
  const today = typeof dayKey === "function" ? dayKey() : new Date().toISOString().slice(0, 10);
  const fresh = [];
  for (const badge of BADGES) {
    if (have[badge.id]) {
      continue;
    }
    let earned = false;
    try {
      earned = badge.test(facts);
    } catch (error) {
      earned = false;   // a broken test never stops the others
    }
    if (earned) {
      have[badge.id] = today;
      fresh.push({ id: badge.id, title: badge.title, text: badge.text, earnedOn: today });
    }
  }
  if (fresh.length) {
    writeRewardsValue(BADGES_NAME, have);
  }
  return fresh;
}

// How well you know a pose, from your saved results:
//   new:      never tried
//   learning: fewer than 3 tries, or best score under 60
//   steady:   in between
//   mastered: 5 or more tries, best 85+, and last time 80+
function masteryLevel(poseId) {
  const s = typeof poseStats === "function" ? poseStats(poseId) : null;
  if (!s || !s.attempts) {
    return "new";
  }
  if (s.attempts < 3 || s.bestScore === null || s.bestScore < 60) {
    return "learning";
  }
  if (s.attempts >= 5 && s.bestScore >= 85 && s.lastScore !== null && s.lastScore >= 80) {
    return "mastered";
  }
  return "steady";
}

// A plain sentence about your left and right sides, e.g.
// "Your left side scored 8 points lower than your right in Tree pose."
// sessionPoses: one or more { poseName, leftScore, rightScore }.
// Small differences (under 5 points) are normal, so they give null.
function balanceInsight(sessionPoses) {
  const list = Array.isArray(sessionPoses) ? sessionPoses : [sessionPoses];
  let biggest = null;
  for (const item of list) {
    if (!item || typeof item.leftScore !== "number" || typeof item.rightScore !== "number") {
      continue;
    }
    const gap = Math.round(Math.abs(item.leftScore - item.rightScore));
    if (gap >= 5 && (!biggest || gap > biggest.gap)) {
      biggest = { gap: gap, item: item };
    }
  }
  if (!biggest) {
    return null;
  }
  const lower = biggest.item.leftScore < biggest.item.rightScore ? "left" : "right";
  const higher = lower === "left" ? "right" : "left";
  const name = biggest.item.poseName ? " in " + biggest.item.poseName : "";
  return "Your " + lower + " side scored " + biggest.gap + (biggest.gap === 1 ? " point" : " points") +
         " lower than your " + higher + name + ". Give your " + lower + " side a little extra practice.";
}

// The last 7 days (today and the 6 before) in numbers
function weekSummary() {
  const progress = typeof loadProgress === "function" ? loadProgress() : {};
  const keys = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    keys.push(typeof dayKey === "function" ? dayKey(date) : date.toISOString().slice(0, 10));
  }
  let days = 0;
  let seconds = 0;
  for (const key of keys) {
    const day = progress[key];
    if (day && (day.seconds > 0 || (day.poses && day.poses.length))) {
      days++;
      seconds += day.seconds || 0;
    }
  }
  const sessions = (typeof sessionLog === "function" ? sessionLog() : []).filter(function (s) {
    return keys.indexOf(s.date) !== -1;
  });
  const scores = sessions.map(function (s) { return s.avgScore; }).filter(function (n) { return typeof n === "number"; });
  return {
    days: days,
    minutes: Math.round(seconds / 60),
    poses: sessions.length,
    bestStreak: typeof bestStreak === "function" ? bestStreak() : 0,
    avgScore: scores.length ? Math.round(scores.reduce(function (a, b) { return a + b; }, 0) / scores.length) : null
  };
}

// Your best pose so far: { name, score } or null
function bestPoseSoFar() {
  const stats = typeof allPoseStats === "function" ? allPoseStats() : {};
  let best = null;
  for (const id of Object.keys(stats)) {
    const s = stats[id];
    if (s && typeof s.bestScore === "number" && (!best || s.bestScore > best.score)) {
      best = { name: s.name || id, score: s.bestScore };
    }
  }
  return best;
}

// Load a picture (the small logo). Gives null if it can't be loaded.
function loadCardImage(src) {
  return new Promise(function (resolve) {
    const image = new Image();
    image.onload = function () { resolve(image); };
    image.onerror = function () { resolve(null); };
    image.src = src;
  });
}

// Draw a progress card to share, as a PNG picture (a Blob).
// options (all optional): name, streak, minutes, bestPose, bestScore, title.
// Anything not given is read from your saved progress.
async function makeProgressCard(options) {
  const o = options || {};
  const week = weekSummary();
  const best = bestPoseSoFar();
  const streak = typeof o.streak === "number" ? o.streak
    : (typeof currentStreak === "function" && typeof loadProgress === "function" ? currentStreak(loadProgress()) : 0);
  const minutes = typeof o.minutes === "number" ? o.minutes : week.minutes;
  const bestPose = o.bestPose || (best ? best.name : "");
  const bestScore = typeof o.bestScore === "number" ? o.bestScore : (best ? best.score : null);
  const title = o.title || "My yoga week";

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const pen = canvas.getContext("2d");
  const font = "'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif";

  // Warm cream page with a deep teal block at the top
  pen.fillStyle = "#FBF8F3";
  pen.fillRect(0, 0, W, H);
  pen.fillStyle = "#1F6F6B";
  cardRoundedBox(pen, 60, 60, W - 120, 700, 56);
  pen.fill();
  // A soft sun circle, peeking in from the corner
  pen.fillStyle = "rgba(232, 131, 58, 0.9)";
  pen.beginPath();
  pen.arc(W - 170, 210, 90, 0, Math.PI * 2);
  pen.fill();

  pen.fillStyle = "#FFFFFF";
  pen.textAlign = "left";
  pen.textBaseline = "alphabetic";
  pen.font = "700 44px " + font;
  pen.fillText(o.name ? o.name + "'s yoga" : title, 120, 180);

  // The streak, very big
  pen.font = "800 300px " + font;
  pen.fillText(String(streak), 110, 520);
  pen.font = "700 54px " + font;
  pen.fillText(streak === 1 ? "day in a row" : "days in a row", 124, 620);
  pen.fillStyle = "rgba(255, 255, 255, 0.75)";
  pen.font = "600 36px " + font;
  pen.fillText("Best ever: " + week.bestStreak + (week.bestStreak === 1 ? " day" : " days"), 124, 690);

  // Two number boxes: minutes and best pose
  drawCardStat(pen, font, 60, 800, 465, String(minutes), minutes === 1 ? "minute this week" : "minutes this week");
  drawCardStat(pen, font, 555, 800, 465, bestScore === null ? "-" : String(bestScore),
               bestPose ? "best: " + cardShortText(bestPose, 18) : "best score");

  // The logo and the name at the bottom
  const logo = await loadCardImage("images/icon-192.png");
  if (logo) {
    pen.drawImage(logo, 60, H - 190, 110, 110);
  }
  pen.fillStyle = "#1D2B2A";
  pen.font = "800 44px " + font;
  pen.fillText("Yoga Buddy", logo ? 196 : 60, H - 120);
  pen.fillStyle = "#51605E";
  pen.font = "500 32px " + font;
  pen.fillText(week.days + (week.days === 1 ? " day" : " days") + " of practice in the last 7", logo ? 196 : 60, H - 74);

  return new Promise(function (resolve, reject) {
    canvas.toBlob(function (blob) {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("could not make the picture"));
      }
    }, "image/png");
  });
}

// A white box with a big number and a small label (for the progress card)
function drawCardStat(pen, font, x, y, width, number, label) {
  pen.fillStyle = "#FFFFFF";
  cardRoundedBox(pen, x, y, width, 300, 44);
  pen.fill();
  pen.strokeStyle = "rgba(29, 43, 42, 0.08)";
  pen.lineWidth = 3;
  pen.stroke();
  pen.fillStyle = "#1F6F6B";
  pen.font = "800 130px " + font;
  pen.fillText(number, x + 44, y + 170);
  pen.fillStyle = "#51605E";
  pen.font = "600 34px " + font;
  pen.fillText(label, x + 48, y + 240);
}

// Cut long words short: "Virabhadrasana II" → "Virabhadrasana…"
function cardShortText(text, max) {
  const s = String(text);
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

// A rectangle with round corners (works on older iPhones without roundRect)
function cardRoundedBox(pen, x, y, w, h, r) {
  pen.beginPath();
  pen.moveTo(x + r, y);
  pen.arcTo(x + w, y, x + w, y + h, r);
  pen.arcTo(x + w, y + h, x, y + h, r);
  pen.arcTo(x, y + h, x, y, r);
  pen.arcTo(x, y, x + w, y, r);
  pen.closePath();
}
