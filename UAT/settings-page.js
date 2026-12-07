// =============================================================
// settings-page.js — the Settings page (settings.html).
//
// Change your details or the voice, reset your streak, or switch
// to someone else.
// =============================================================

import { sayFresh, unlockSound, chooseVoice } from "./voice.js?v=20261207a";

chooseVoice("");   // the same voice as the practice screen
let settings = loadSettings();

// ----- The card at the top: "A", "Asha", "Age 12 · Female" -----
function showProfile() {
  const profile = window.yogaProfile;
  if (!profile) {
    return;   // the questions are showing (profile.js)
  }
  document.getElementById("settings-avatar").textContent = profile.name[0].toUpperCase();
  document.getElementById("settings-name").textContent = profile.name;
  document.getElementById("settings-details").textContent =
    [profile.age ? "Age " + profile.age : "", profile.gender].filter(Boolean).join(" · ");

  document.getElementById("edit-name").value = profile.name;
  document.getElementById("edit-age").value = profile.age || "";
  const gender = document.querySelector('input[name=edit-gender][value="' + profile.gender + '"]');
  if (gender) {
    gender.checked = true;
  }
}
showProfile();
document.addEventListener("profilechange", showProfile);

// ----- 1. Your details -----
const detailsMessage = document.getElementById("details-message");
document.getElementById("details-form").addEventListener("submit", function (event) {
  event.preventDefault();   // don't reload the page
  const name = document.getElementById("edit-name").value.trim();
  const age = Number(document.getElementById("edit-age").value);
  const gender = document.querySelector("input[name=edit-gender]:checked");
  detailsMessage.classList.remove("good");
  if (!name) {
    detailsMessage.textContent = "Please type your name.";
    return;
  }
  if (!(age >= 4 && age <= 110)) {
    detailsMessage.textContent = "Please type an age from 4 to 110.";
    return;
  }
  saveProfile({ name: name, age: age, gender: gender ? gender.value : "" });
  showProfile();
  detailsMessage.textContent = "Saved.";
  detailsMessage.classList.add("good");
});

// ----- 2. The voice coach -----
const voiceSwitch = document.getElementById("voice-switch");
voiceSwitch.checked = settings.voice !== false;
voiceSwitch.addEventListener("change", function () {
  settings.voice = voiceSwitch.checked;
  saveSettings(settings);
});

for (const option of document.querySelectorAll("input[name=speed]")) {
  option.checked = option.value === settings.speed;
  option.addEventListener("change", function () {
    settings.speed = option.value;
    saveSettings(settings);
  });
}

document.getElementById("test-voice").addEventListener("click", function () {
  unlockSound();   // phones only play sound after a tap
  if (!voiceIsOn()) {
    alertVoiceOff();
    return;
  }
  const name = window.yogaProfile ? window.yogaProfile.name : "";
  sayFresh("Hi" + (name ? " " + name : "") + "! This is how I will sound when I coach you.");
});

// A short note under the Test button when the voice is off
function alertVoiceOff() {
  const label = document.getElementById("test-voice-label");
  label.textContent = "Turn the voice on first";
  setTimeout(function () { label.textContent = "Test the voice"; }, 2000);
}

// ----- 3. Your progress -----
function showStreakSummary() {
  const progress = loadProgress();
  const streak = currentStreak(progress);
  const minutes = Math.floor(((progress[dayKey()] || {}).seconds || 0) / 60);
  document.getElementById("streak-summary").textContent =
    streak + " day" + (streak === 1 ? "" : "s") + " in a row · " + minutes + " of " + dailyGoal() + " min today";
}
showStreakSummary();

// The daily goal: a slider from 5 minutes to 1.5 hours, a turmeric dot at the recommended one
const goalSlider = document.getElementById("goal-slider");
function showGoalChoices() {
  const recommended = recommendedMinutes();
  goalSlider.value = dailyGoal();
  document.getElementById("goal-value").textContent = goalText(dailyGoal());
  document.getElementById("goal-mark").style.left =
    "calc(14px + (100% - 28px) * " + ((recommended - GOAL_MIN) / (GOAL_MAX - GOAL_MIN)) + ")";
  document.getElementById("goal-hint").textContent =
    "Practise this long each day to keep your streak. The yellow dot on the bar is our tip: " + goalText(recommended) + ". " + recommendedReason();
}
showGoalChoices();
goalSlider.addEventListener("input", function () {
  document.getElementById("goal-value").textContent = goalText(Number(goalSlider.value));
});
goalSlider.addEventListener("change", function () {
  setDailyGoal(Number(goalSlider.value));
  showStreakSummary();
});
document.addEventListener("profilechange", showGoalChoices);   // the age decides the recommendation

// ----- Reset streak -----
// Sets the days back to 0. Name and settings stay. Other things kept in the
// progress (like pose scores) are left alone.
const streakWarning = document.getElementById("streak-warning");
const resetStreakButton = document.getElementById("reset-streak");
let resetStreakArmed = false;
resetStreakButton.addEventListener("click", function () {
  if (!resetStreakArmed) {
    resetStreakArmed = true;
    streakWarning.hidden = false;
    resetStreakButton.textContent = "Yes, reset my streak";
    resetStreakButton.classList.add("armed");
    return;
  }
  const progress = loadProgress();
  for (const key of Object.keys(progress)) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
      delete progress[key];
    }
  }
  saveProgress(progress);
  resetStreakArmed = false;
  streakWarning.hidden = true;
  resetStreakButton.textContent = "Reset streak";
  resetStreakButton.classList.remove("armed");
  showStreakSummary();
});

// ----- New: My practice -----
function readSetting(name) {
  return getSetting(name);
}

// My focus (one choice)
for (const option of document.querySelectorAll("input[name=focus]")) {
  option.checked = option.value === (readSetting("focus") || "");
  option.addEventListener("change", function () {
    if (option.checked) {
      setSetting("focus", option.value);
    }
  });
}

// Session length (one choice)
for (const option of document.querySelectorAll("input[name=sessionMinutes]")) {
  option.checked = Number(option.value) === Number(readSetting("sessionMinutes"));
  option.addEventListener("change", function () {
    if (option.checked) {
      setSetting("sessionMinutes", Number(option.value));
    }
  });
}

// Look after my body (many choices, built from safety.js)
function showLimits() {
  const list = document.getElementById("limits-list");
  const mine = myLimits();
  list.textContent = "";
  for (const item of LIMITATIONS) {
    const label = document.createElement("label");
    label.className = "limit-option";
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = item.id;
    box.checked = mine.indexOf(item.id) !== -1;
    const text = document.createElement("span");
    text.className = "limit-text";
    const name = document.createElement("b");
    name.textContent = item.label;
    const note = document.createElement("small");
    note.textContent = item.note;
    text.append(name, note);
    label.append(box, text);
    box.addEventListener("change", function () {
      const picked = Array.from(list.querySelectorAll("input:checked")).map(function (input) { return input.value; });
      setSetting("limits", picked);
    });
    list.appendChild(label);
  }
}
showLimits();

// Daily reminder
const reminderTime = document.getElementById("reminder-time");
const reminderMessage = document.getElementById("reminder-message");
reminderTime.value = readSetting("reminderTime") || "";
reminderTime.addEventListener("change", function () {
  setSetting("reminderTime", reminderTime.value || "");
  reminderMessage.textContent = "";
});
document.getElementById("reminder-clear").addEventListener("click", function () {
  reminderTime.value = "";
  setSetting("reminderTime", "");
  reminderMessage.classList.remove("good");
  reminderMessage.textContent = "Reminder time cleared. If you added it to your calendar, delete it there too.";
});
document.getElementById("reminder-add").addEventListener("click", async function () {
  reminderMessage.classList.remove("good");
  if (!reminderTime.value) {
    reminderMessage.textContent = "Please pick a time first.";
    return;
  }
  setSetting("reminderTime", reminderTime.value);
  const result = await addReminderToCalendar(reminderTime.value);
  if (result === "shared") {
    reminderMessage.textContent = "Choose Calendar to save your reminder.";
    reminderMessage.classList.add("good");
  } else if (result === "downloaded") {
    reminderMessage.textContent = "Saved. Open the file to add it to your calendar.";
    reminderMessage.classList.add("good");
  } else {
    reminderMessage.textContent = "That didn't work. Please try again.";
  }
});

// The three switches
function bindSwitch(id, name) {
  const box = document.getElementById(id);
  box.checked = readSetting(name) === true;
  box.addEventListener("change", function () {
    setSetting(name, box.checked);
  });
}
bindSwitch("show-streak-switch", "showStreak");
bindSwitch("celebrations-switch", "celebrations");
bindSwitch("ai-buddy-switch", "aiBuddy");

// ----- Switch person -----
// Removes everything saved about this person on this device, but keeps the
// look of the app (light or dark, side bar size).
const KEEP_KEYS = ["yogaBuddyTheme", "yogaBuddySideBar"];
const switchWarning = document.getElementById("switch-warning");
const switchButton = document.getElementById("switch-person");
let switchArmed = false;
switchButton.addEventListener("click", function () {
  if (!switchArmed) {
    switchArmed = true;
    switchWarning.hidden = false;
    switchButton.textContent = "Yes, switch person";
    switchButton.classList.add("armed");
    return;
  }
  try {
    const names = [];
    for (let i = 0; i < localStorage.length; i++) {
      names.push(localStorage.key(i));
    }
    for (const name of names) {
      if (name && name.indexOf("yogaBuddy") === 0 && KEEP_KEYS.indexOf(name) === -1) {
        localStorage.removeItem(name);   // profile, settings, progress, program, badges, hold times…
      }
    }
  } catch (error) {
    // storage blocked: nothing was saved anyway
  }
  try {
    sessionStorage.clear();
  } catch (error) {
    // fine
  }
  location.href = "index.html";
});
