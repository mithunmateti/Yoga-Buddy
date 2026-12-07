// =============================================================
// icons.js — small line icons, drawn as inline SVG (a classic script).
//
//   ybIcon("check")            → '<svg class="icon" ...>...</svg>'
//   ybIcon("sun", "Morning")   → the same, read out as "Morning"
//
// Every icon is 24 x 24, stroke 1.75, and uses currentColor, so it takes
// the colour of the text around it. With no label the icon is hidden
// from screen readers (aria-hidden), because the words next to it say
// what it means. No emoji are used as icons anywhere in the app.
// =============================================================

var YB_ICON_PATHS = {
  today: '<path d="M3 17h18"/><path d="M7 17a5 5 0 0 1 10 0"/><path d="M12 6v2.5M5.6 9.6l1.8 1.8M18.4 9.6l-1.8 1.8M6 21h12"/>',
  poses: '<circle cx="12" cy="4.5" r="2"/><path d="M12 7.5v7M6 9.5l6 1.5 6-1.5M12 14.5l-3.5 6M12 14.5l3.5 6"/>',
  progress: '<path d="M4 19h16"/><path d="M5 15l4.5-4.5 3.5 3 6-6.5"/><path d="M15 7h4v4"/>',
  settings: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  flame: '<path d="M12 21c-3.6 0-6-2.4-6-5.6 0-3.4 2.6-5.2 3.6-8.4.4 1.8 1.4 2.8 2.4 3.2C12.6 7 13.4 4.6 15 3c.2 3.4 3 5.8 3 10.2C18 17.8 15.6 21 12 21z"/><path d="M12 21c-1.5 0-2.6-1-2.6-2.5 0-1.6 1.2-2.4 2.1-3.7.3 1 .9 1.4 1.4 1.6.2-.6.5-1.2 1-1.6.5 1.2.8 2.2.8 3.4 0 1.6-1.1 2.8-2.7 2.8z"/>',
  camera: '<path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  voice: '<path d="M5 10v4M9 7v10M13 4v16M17 8v8M21 11v2"/>',
  score: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="0.8"/>',
  chair: '<path d="M7 3v10h10M7 13v8M17 13v8M7 9h9"/>',
  leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14z"/><path d="M5 19l8-8"/>',
  share: '<path d="M12 15V3.5M7.5 8L12 3.5 16.5 8"/><path d="M5 12v8h14v-8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>'
};

function ybIcon(name, label) {
  var paths = YB_ICON_PATHS[name] || "";
  var a11y = label
    ? ' role="img" aria-label="' + String(label).replace(/"/g, "&quot;") + '"'
    : ' aria-hidden="true" focusable="false"';
  return '<svg class="icon icon-' + name + '" viewBox="0 0 24 24" width="24" height="24" fill="none" ' +
    'stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"' + a11y + '>' +
    paths + '</svg>';
}
