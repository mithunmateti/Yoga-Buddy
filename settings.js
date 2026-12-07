// =============================================================
// settings.js — the choices on the Settings page.
//
//   voice: is the voice coach on? (the words are always shown too)
//   speed: how fast the voice talks: "slow", "normal" or "fast"
//   focus, limits, sessionMinutes, reminderTime, showStreak,
//   celebrations, aiBuddy: read with getSetting(name), saved with
//   setSetting(name, value).
//
// Saved in this browser (localStorage), like the profile.
// The other pages read them with voiceIsOn() and voiceRate().
// =============================================================

const SETTINGS_NAME = "yogaBuddySettings";
const DEFAULT_SETTINGS = {
  voice: true,
  speed: "normal",
  focus: "",             // "", "back", "hips", "balance", "calm", "strength" or "desk"
  limits: [],            // "back", "knee", "wrist", "shoulder", "neck", "pregnancy", "balance", "bloodpressure"
  sessionMinutes: 10,    // 2, 5, 10 or 20
  reminderTime: "",      // "HH:MM" (24 hours), or "" for none
  showStreak: true,
  celebrations: true,    // personal-best banners and badges
  aiBuddy: false         // the optional photo coach: OFF unless the person turns it on
};
const VOICE_SPEEDS = { slow: 0.8, normal: 0.95, fast: 1.1 };   // for speechSynthesis

function loadSettings() {
  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(SETTINGS_NAME)) || {};
  } catch (error) {
    // storage blocked: the defaults are used
  }
  return Object.assign({}, DEFAULT_SETTINGS, saved);
}

function saveSettings(settings) {
  try {
    localStorage.setItem(SETTINGS_NAME, JSON.stringify(settings));
  } catch (error) {
    // storage blocked: only used on this page
  }
}

function voiceIsOn() {
  return loadSettings().voice !== false;
}

function voiceRate() {
  return VOICE_SPEEDS[loadSettings().speed] || VOICE_SPEEDS.normal;
}

// Any setting by name: getSetting("limits"), getSetting("sessionMinutes")…
function getSetting(name) {
  const value = loadSettings()[name];
  if (value === undefined || value === null) {
    const fallback = DEFAULT_SETTINGS[name];
    return Array.isArray(fallback) ? fallback.slice() : fallback;
  }
  if (Array.isArray(DEFAULT_SETTINGS[name]) && !Array.isArray(value)) {
    return [];
  }
  return value;
}

function setSetting(name, value) {
  const settings = loadSettings();
  settings[name] = value;
  saveSettings(settings);
  return value;
}
