// =============================================================
// home.js — builds the Home screen.
// "Welcome, Asha", one big "Today's pose" card, then a card for
// each pose in the POSES list (from poses.js). Clicking a card
// opens that pose's guide.
// =============================================================

// A line icon from icons.js, or nothing if that file is missing
function homeIcon(name, label) {
  return typeof ybIcon === "function" ? ybIcon(name, label) : "";
}

// "Sunday 6 December" and "Good evening, Asha" at the top, and Asha's initial in the corner
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function showHello() {
  const now = new Date();
  const hour = now.getHours();
  document.getElementById("greet-time").textContent =
    DAY_NAMES[now.getDay()] + " " + now.getDate() + " " + MONTH_NAMES[now.getMonth()];

  const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const name = window.yogaProfile ? window.yogaProfile.name : "";
  document.getElementById("hello").textContent = name ? greeting + ", " + name + "." : greeting + ".";
  const avatar = document.getElementById("avatar");
  if (name) {
    avatar.textContent = name[0].toUpperCase();
  } else {
    avatar.innerHTML = homeIcon("settings");
  }
}
showHello();
document.addEventListener("profilechange", showHello);

// ----- Your week: the streak, today's minutes, and Monday to Sunday -----
// A day counts when you practised for your daily goal (progress.js). A ⭐ day
// is one where you held all 5 poses. Until a goal is chosen, the card asks
// for one, with the recommended goal marked.
let pickingGoal = false;   // the "Change" button opened the goal choices

function goalPicker() {
  const recommended = recommendedMinutes();
  const value = chosenGoal() || recommended;
  const markAt = (recommended - GOAL_MIN) / (GOAL_MAX - GOAL_MIN);   // 0 to 1 along the bar
  return `
    <div class="goal-picker">
      <p class="goal-title">${chosenGoal() ? "Change your daily goal" : "Choose your daily goal"}</p>
      <p class="goal-hint">Practise this long each day to keep your streak. We suggest <b>${goalText(recommended)}</b>. ${recommendedReason()}</p>
      <p class="goal-value" id="goal-value">${goalText(value)}</p>
      <div class="goal-slider-wrap">
        <input id="goal-slider" class="goal-slider" type="range" min="${GOAL_MIN}" max="${GOAL_MAX}" step="${GOAL_STEP}" value="${value}" aria-label="Daily goal in minutes">
        <span class="goal-mark" style="left: calc(14px + (100% - 28px) * ${markAt})" title="Suggested"><span class="visually-hidden">Suggested</span></span>
      </div>
      <div class="goal-scale"><span>${GOAL_MIN} min</span><span>45 min</span><span>1 h 30</span></div>
      <div class="goal-actions">
        <button type="button" class="button small-button secondary-button goal-use-best">Use ${goalText(recommended)}</button>
        <button type="button" class="button small-button goal-save">Set goal</button>
      </div>
    </div>`;
}

function showStreak() {
  const progress = loadProgress();
  const STREAK_MINUTES = dailyGoal();
  const askGoal = !chosenGoal() || pickingGoal;
  const streak = currentStreak(progress);
  const minutesToday = Math.floor(((progress[dayKey()] || {}).seconds || 0) / 60);
  const week = thisWeek(progress);
  const allFiveDays = week.filter(function (day) { return day.allFive; }).length;

  const days = week.map(function (day) {
    const classes = ["week-day"];
    if (day.practised) classes.push("done");
    if (day.allFive) classes.push("all-five");
    if (day.isToday) classes.push("today");
    if (day.isFuture) classes.push("future");
    const mark = day.allFive ? homeIcon("star") : day.practised ? homeIcon("check") : "";
    const said = day.allFive ? ", all five basics" : day.practised ? ", done" : "";
    return `<li class="${classes.join(" ")}"><span class="week-dot">${mark}</span><span class="week-letter">${day.letter}</span><span class="visually-hidden">${said}</span></li>`;
  }).join("");

  // Settings → "Show my streak": when it is off, the big number is hidden
  let streakShown = true;
  try {
    streakShown = typeof getSetting !== "function" || getSetting("showStreak") !== false;
  } catch (error) {
    streakShown = true;
  }

  document.getElementById("streak").innerHTML = `
    <div class="streak-top">
      <div class="streak-count"${streakShown ? "" : " hidden"}>
        <p class="streak-number">${streak}</p>
        <p class="streak-label">${homeIcon("flame")}day${streak === 1 ? "" : "s"} in a row</p>
      </div>
      <div class="streak-today">
        <p class="streak-label">Today</p>
        <p class="streak-minutes"><b>${Math.min(minutesToday, STREAK_MINUTES)}</b> of ${STREAK_MINUTES} min</p>
        <div class="streak-bar"><span style="width: ${Math.min(100, minutesToday / STREAK_MINUTES * 100)}%"></span></div>
      </div>
    </div>
    <ol class="week">${days}</ol>
    <p class="streak-note">${homeIcon("star")}${allFiveDays} day${allFiveDays === 1 ? "" : "s"} with all five basics this week</p>
    ${askGoal ? goalPicker() : `<p class="goal-line">Daily goal <b>${goalText(STREAK_MINUTES)}</b> <button type="button" class="goal-change">Change</button></p>`}
  `;
}

// Tapping a goal saves it; "Change" opens the choices again
document.getElementById("streak").addEventListener("click", function (event) {
  if (event.target.closest(".goal-save")) {
    setDailyGoal(Number(document.getElementById("goal-slider").value));
    pickingGoal = false;
    showStreak();
  } else if (event.target.closest(".goal-use-best")) {
    document.getElementById("goal-slider").value = recommendedMinutes();
    document.getElementById("goal-value").textContent = goalText(recommendedMinutes());
  } else if (event.target.closest(".goal-change")) {
    pickingGoal = true;
    showStreak();
  }
});
// Moving the slider shows the time above it
document.getElementById("streak").addEventListener("input", function (event) {
  if (event.target.id === "goal-slider") {
    document.getElementById("goal-value").textContent = goalText(Number(event.target.value));
  }
});
// The recommendation depends on the age, which may be asked after the page opens
document.addEventListener("profilechange", showStreak);
showStreak();
// Coming back to this page (e.g. with the Back button) shows the newest numbers
window.addEventListener("pageshow", showStreak);

// The little labels on a card as one quiet line: "Easy · Balance · Front view"
function metaFor(pose, extra) {
  const words = [pose.level, pose.focus, pose.view === "side" ? "Side view" : "Front view"];
  if (extra) {
    words.push(extra);
  }
  return words.filter(Boolean).join(" \u00B7 ");
}

// ----- Which tab a pose is on -----
// The tabs sort the poses by the position of your body, like the chapters
// of the book Yoga Anatomy (Kaminoff). Each pose says its "group" in the
// pose files: "standing", "sitting", "kneeling", "supine" (lying on your
// back), "prone" (lying on your tummy) or "armsupport" (on your hands).
// The 5 Basic Asanas (basic: true) are on the "basic" tab too, and every
// flow (Surya Namaskar and the flows in flows.js) is on "flows".
function isOnTab(pose, name) {
  // The 7-day starter days and Today's Flow are started from the top of
  // the home page (today.js), not from a tab
  if (pose.program || pose.hiddenFromList) {
    return false;
  }
  if (pose.positions) {
    return name === "flows";
  }
  if (name === "basic") {
    return !!pose.basic;
  }
  return pose.group === name;
}

// ----- Today's pose: a different Basic Asana each day -----
const day = Math.floor(Date.now() / 86400000);   // days since 1970
const singlePoses = POSES.filter(function (pose) { return isOnTab(pose, "basic"); });
const today = singlePoses[day % singlePoses.length];
const hero = document.getElementById("hero");
hero.href = "guide.html?pose=" + today.id;
hero.innerHTML = `
  <div class="hero-text">
    <span id="hero-kicker" class="hero-kicker"></span>
    <h3>${today.sanskrit}</h3>
    <p>${today.english} pose</p>
    <p class="pose-meta">${metaFor(today)}</p>
    <span class="hero-button">See how ${homeIcon("arrow")}</span>
  </div>
  <img class="hero-photo" src="${today.image}" alt="${today.sanskrit} pose" onerror="this.remove()">
`;

// Today's hold time depends on the age, so it changes after the questions
function showTodayHold() {
  document.getElementById("hero-kicker").textContent = "Hold for " + holdFor(today.id) + " seconds";
}
showTodayHold();
window.addEventListener("pageshow", showTodayHold);   // it may have changed on the guide

// ----- The pose cards -----
// One card for every pose, in the tab(s) it belongs to (see isOnTab).
function makePoseCard(pose) {
  // Each card is a link, e.g. guide.html?pose=tadasana
  const card = document.createElement("a");
  card.className = "pose-card";
  card.href = "guide.html?pose=" + pose.id;

  // What goes inside the card: picture, Sanskrit name, English name and labels.
  // If the picture is missing, the image removes itself and
  // "Picture coming soon" shows instead.
  card.innerHTML = `
    <div class="pose-picture">
      <span class="picture-missing">Picture coming soon</span>
      <img src="${pose.image}" alt="${pose.sanskrit} pose" onerror="this.remove()">
    </div>
    <div class="pose-card-text">
      <h3>${pose.sanskrit}</h3>
      <p>${pose.english}</p>
      <p class="pose-meta">${metaFor(pose, pose.positions ? pose.positions.length + " poses" : "")}</p>
      <div class="chips"></div>
    </div>
  `;
  card.dataset.poseId = pose.id;
  addCardTags(card, pose);
  return card;
}

// Two small tags on a card: a care note for your body (safety.js, from
// the "Look after my body" setting) and your best score (progress.js).
// Both are left out if those files are missing.
function addCardTags(card, pose) {
  for (const old of card.querySelectorAll(".card-tag")) {
    old.remove();
  }
  const chips = card.querySelector(".chips");
  let caution = null;
  try {
    caution = typeof poseCaution === "function" ? poseCaution(pose) : null;
  } catch (error) {
    caution = null;
  }
  if (caution) {
    const tag = document.createElement("span");
    tag.className = "chip card-tag caution-tag " + caution.level;
    tag.textContent = caution.level === "avoid" ? "Better to skip" : "Go gently";
    tag.title = caution.text;
    chips.prepend(tag);
  }
  let stats = null;
  try {
    stats = typeof poseStats === "function" ? poseStats(pose.id) : null;
  } catch (error) {
    stats = null;
  }
  if (stats && typeof stats.bestScore === "number") {
    const tag = document.createElement("span");
    tag.className = "chip card-tag best-tag";
    tag.textContent = "Best " + stats.bestScore;
    chips.appendChild(tag);
  }
}

// Coming back from Settings or a pose: the tags may have changed
function refreshCardTags() {
  for (const card of document.querySelectorAll(".pose-card[data-pose-id]")) {
    const pose = POSES.find(function (p) { return p.id === card.dataset.poseId; });
    if (pose) {
      addCardTags(card, pose);
    }
  }
}
window.addEventListener("pageshow", function (event) {
  if (event.persisted) {
    refreshCardTags();
  }
});

const TABS = ["basic", "standing", "sitting", "kneeling", "supine", "prone", "armsupport", "flows"];

// In book order: poses with a bookPage first (by page), then the rest as
// they are in the pose files
function bookOrder(list) {
  return list.map(function (pose, i) { return { pose: pose, i: i }; }).sort(function (a, b) {
    const pa = a.pose.bookPage || Infinity;
    const pb = b.pose.bookPage || Infinity;
    return pa !== pb ? pa - pb : a.i - b.i;
  }).map(function (item) { return item.pose; });
}

const inTab = {};
for (const name of TABS) {
  inTab[name] = POSES.filter(function (pose) { return isOnTab(pose, name); });
  if (name !== "basic" && name !== "flows") {
    inTab[name] = bookOrder(inTab[name]);
  }
  const grid = document.getElementById("grid-" + name);
  for (const pose of inTab[name]) {
    grid.appendChild(makePoseCard(pose));
  }
  // "6 poses" or "4 flows" under the tab's name
  const count = inTab[name].length;
  document.getElementById("tab-" + name + "-count").textContent =
    count + (name === "flows" ? (count === 1 ? " flow" : " flows") : (count === 1 ? " pose" : " poses"));
}


// ----- The tabs: Basic Asanas | Standing | Sitting | Strength | Flows -----
// The chosen tab is kept in the web address (e.g. #sitting). So when you
// refresh, or come back from a pose with the Back button, you are still on
// the same tab. (replaceState changes the address without adding a history
// step or jumping the page.)
const tabButtons = {};
const tabPanels = {};
for (const name of TABS) {
  tabButtons[name] = document.getElementById("tab-" + name);
  tabPanels[name] = document.getElementById("panel-" + name);
}

// A screen reader says "vertical" or "horizontal" to match the layout (style.css)
const wideScreen = window.matchMedia("(min-width: 820px)");
function setTabOrientation() {
  document.querySelector(".side-tabs").setAttribute("aria-orientation", wideScreen.matches ? "vertical" : "horizontal");
}
setTabOrientation();
if (wideScreen.addEventListener) {
  wideScreen.addEventListener("change", setTabOrientation);
}

function tabFromAddress() {
  let name = location.hash.replace("#", "");
  // Old addresses of tabs that have moved
  if (name === "surya") {
    name = "flows";
  } else if (name === "strength") {
    name = "armsupport";
  }
  return TABS.includes(name) ? name : "basic";
}

function showTab(name, focusIt) {
  for (const other of TABS) {
    const on = other === name;
    tabPanels[other].hidden = !on;
    tabButtons[other].setAttribute("aria-selected", on ? "true" : "false");
    tabButtons[other].tabIndex = on ? 0 : -1;   // one tab stop; arrow keys move between them
  }
  if (focusIt) {
    tabButtons[name].focus();
  }
  // On a phone the tabs are a row you can swipe: show the chosen one
  // (only sideways, so the page itself doesn't jump)
  if (!wideScreen.matches) {
    const row = tabButtons[name].parentElement;
    const button = tabButtons[name];
    if (button.offsetLeft < row.scrollLeft || button.offsetLeft + button.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = button.offsetLeft - 16;
    }
  }
}

for (const name of TABS) {
  tabButtons[name].addEventListener("click", function () {
    showTab(name, false);
    history.replaceState(null, "", location.pathname + location.search + "#" + name);
  });
}

// ----- The sidebar: big (icons and names) or small (just the icons) -----
// Only on a laptop or a sideways iPad (on a phone the tabs are a row).
// The choice is remembered on this device (a head script in index.html
// puts it back before the page is drawn, so the page doesn't jump).
const SIDE_BAR_NAME = "yogaBuddySideBar";
const sideBarToggle = document.getElementById("side-bar-toggle");

function showSideBarSize() {
  const small = document.documentElement.classList.contains("side-bar-small");
  sideBarToggle.setAttribute("aria-expanded", small ? "false" : "true");
  sideBarToggle.setAttribute("aria-label", small ? "Make the menu big" : "Make the menu small");
  sideBarToggle.title = small ? "Show the menu" : "Hide the menu";
  sideBarToggle.querySelector(".side-bar-arrow").textContent = small ? "»" : "«";
  // When it is small, hovering an icon shows the tab's name
  for (const name of TABS) {
    const button = tabButtons[name];
    button.title = small ? button.querySelector(".tab-long").textContent : "";
  }
}

sideBarToggle.addEventListener("click", function () {
  const small = document.documentElement.classList.toggle("side-bar-small");
  try {
    localStorage.setItem(SIDE_BAR_NAME, small ? "small" : "big");
  } catch (error) {
    // storage blocked: it just isn't remembered
  }
  showSideBarSize();
});
showSideBarSize();

// Arrow keys move between the tabs (Home and End jump to the first and last)
document.querySelector(".side-tabs").addEventListener("keydown", function (event) {
  const now = TABS.indexOf(tabFromAddress());
  let next = now;
  if (event.key === "ArrowDown" || event.key === "ArrowRight") {
    next = (now + 1) % TABS.length;
  } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
    next = (now + TABS.length - 1) % TABS.length;
  } else if (event.key === "Home") {
    next = 0;
  } else if (event.key === "End") {
    next = TABS.length - 1;
  } else {
    return;
  }
  event.preventDefault();
  history.replaceState(null, "", location.pathname + location.search + "#" + TABS[next]);
  showTab(TABS[next], true);
});

window.addEventListener("hashchange", function () {
  showTab(tabFromAddress(), false);
});
showTab(tabFromAddress(), false);


// ----- The bottom tab bar: Today | Poses | Progress | Settings -----
// On Home, Today, Poses and Progress scroll to their part of this page
// (smoothly, unless the phone asks for less motion), and the tab for the
// part you are looking at is lit. Other pages link here with ?go=poses
// or ?go=progress. (Not a #hash: the hash already keeps the chosen kind
// of pose, see the tabs above.)
const GO_TARGETS = { today: "top", poses: "poses", progress: "progress" };
const goLinks = Array.prototype.slice.call(document.querySelectorAll(".tab-bar [data-go]"));
const lessMotion = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;

function markGo(name) {
  for (const link of goLinks) {
    if (link.dataset.go === name) {
      link.setAttribute("aria-current", "page");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

function goTo(name) {
  const target = document.getElementById(GO_TARGETS[name]);
  if (!target) {
    return;
  }
  const smooth = !(lessMotion && lessMotion.matches);
  if (name === "today") {
    window.scrollTo({ top: 0, behavior: smooth ? "smooth" : "auto" });
  } else {
    target.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" });
  }
  markGo(name);
}

for (const link of goLinks) {
  link.addEventListener("click", function (event) {
    event.preventDefault();
    goTo(link.dataset.go);
  });
}

// Light up the tab for the part of the page in view
function goFromScroll() {
  const line = window.innerHeight * 0.4;
  let current = "today";
  for (const name of ["poses", "progress"]) {
    const target = document.getElementById(GO_TARGETS[name]);
    if (target && target.getBoundingClientRect().top < line) {
      current = name;
    }
  }
  // At the very bottom of the page, the last part counts
  if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
    current = "progress";
  }
  markGo(current);
}
let goTicking = false;
window.addEventListener("scroll", function () {
  if (!goTicking) {
    goTicking = true;
    requestAnimationFrame(function () {
      goTicking = false;
      goFromScroll();
    });
  }
}, { passive: true });

// Came here from another page with ?go=poses or ?go=progress
(function () {
  let go = "";
  try {
    go = new URLSearchParams(location.search).get("go") || "";
  } catch (error) {
    go = "";
  }
  if (GO_TARGETS[go] && go !== "today") {
    // After today.js has filled in the cards above, so the place is right
    setTimeout(function () {
      const target = document.getElementById(GO_TARGETS[go]);
      if (target) {
        target.scrollIntoView({ block: "start" });
      }
      markGo(go);
    }, 60);
  }
})();


// ----- The opening animation -----
// When it has finished (or after 4 seconds, just in case), take it away.
const splash = document.getElementById("splash");
function removeSplash() {
  splash.remove();
}
splash.addEventListener("animationend", function (event) {
  if (event.target === splash) {
    removeSplash();
  }
});
setTimeout(function () {
  if (splash.isConnected) {
    removeSplash();
  }
}, 4000);


// ----- The intro screen -----
// Only for someone new: Get started → the questions → the home screen.
// Someone who has answered before goes straight to the home screen.
const START_NAME = "yogaBuddyStarted";
const startPage = document.getElementById("start-page");

function seenStart() {
  try {
    return sessionStorage.getItem(START_NAME) === "yes";
  } catch (error) {
    return false;
  }
}

function askIfNeeded() {
  if (!window.yogaProfile) {
    askProfile(function () {
      showHello();
      showTodayHold();
    });
  }
}

// Remember the app is open, so coming back from Settings or a pose
// shows the home screen, not the start page, again
function markStarted() {
  try {
    sessionStorage.setItem(START_NAME, "yes");
  } catch (error) {
    // storage blocked: the animation plays again next time
  }
}

if (seenStart() || window.yogaProfile) {
  markStarted();
  askIfNeeded();
} else {
  startPage.hidden = false;
  document.body.classList.add("no-scroll");
  document.getElementById("begin-button").addEventListener("click", function () {
    markStarted();
    startPage.classList.add("leaving");   // fades away (style.css)
    setTimeout(function () {
      startPage.hidden = true;
      if (!document.querySelector(".onboarding")) {   // the questions still need it
        document.body.classList.remove("no-scroll");
      }
      window.scrollTo(0, 0);
    }, 350);
    askIfNeeded();
  });
}

