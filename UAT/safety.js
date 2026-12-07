// =============================================================
// safety.js — "Look after my body".
//
// The person picks the things to be careful about (Settings page).
// Each pose has a list of care notes: cautions: [{limit, level, text}].
//   level "avoid": better to skip this pose
//   level "care":  fine, but go gently and follow the tip
//
// This is general guidance, not medical advice.
// =============================================================

const LIMITATIONS = [
  { id: "back",          label: "Back",           note: "Go easy on deep back bends and deep forward folds." },
  { id: "knee",          label: "Knees",          note: "Take care in deep kneeling, lunges and squats." },
  { id: "wrist",         label: "Wrists",         note: "Take care in poses where your hands hold your weight." },
  { id: "shoulder",      label: "Shoulders",      note: "Keep your arms low and skip poses that load your shoulders." },
  { id: "neck",          label: "Neck",           note: "Keep your head still and look forward or down." },
  { id: "pregnancy",     label: "Pregnancy",      note: "Skip lying on your tummy and deep twists. Ask your doctor first." },
  { id: "balance",       label: "Balance",        note: "Stand next to a wall for poses on one leg." },
  { id: "bloodpressure", label: "Blood pressure", note: "Skip poses with your head below your heart. Come up slowly." }
];

// The ids the person picked, e.g. ["knee", "wrist"]
function myLimits() {
  let chosen = [];
  try {
    chosen = getSetting("limits");
  } catch (error) {
    chosen = [];
  }
  if (!Array.isArray(chosen)) {
    return [];
  }
  return chosen.filter(function (id) {
    return LIMITATIONS.some(function (item) { return item.id === id; });
  });
}

// null if this pose is fine for me, or {level: "avoid" | "care", text}
// ("avoid" wins over "care" when several of my limits apply).
function poseCaution(pose) {
  if (!pose || !Array.isArray(pose.cautions)) {
    return null;
  }
  const mine = myLimits();
  if (!mine.length) {
    return null;
  }
  const matches = pose.cautions.filter(function (caution) {
    return caution && mine.indexOf(caution.limit) !== -1;
  });
  if (!matches.length) {
    return null;
  }
  const worst = matches.find(function (caution) { return caution.level === "avoid"; }) || matches[0];
  return {
    level: worst.level === "avoid" ? "avoid" : "care",
    text: worst.text || ""
  };
}
