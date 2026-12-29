// =============================================================
// gemini-key.js — where the AI buddy gets its Google Gemini key.
//
// This file has NO key, so it is safe to put on GitHub. Without a key
// the AI buddy is simply off (the coach still works with the angles).
//
// To turn the AI buddy on on YOUR computer: make a file called
// gemini-key.local.js next to this one, containing:
//     export const GEMINI_KEY = "your key here";
// That file is in .gitignore, so it never goes to GitHub.
//
// Never put a key on a public website: anyone can read a website's code.
// =============================================================

// The key is only used on your own computer. On a public website it is never
// loaded, so nobody can copy it and no camera photos are sent to Google.
const onMyComputer = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

let key = "";
if (onMyComputer) {
  try {
    key = (await import("./gemini-key.local.js")).GEMINI_KEY;
  } catch (error) {
    // no local file: no key
  }
}

export const GEMINI_KEY = key;
