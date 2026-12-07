// =============================================================
// reminders.js — a daily practice reminder, through the phone's own
// Calendar. A website can't ring your phone by itself, so we make a
// small calendar file (.ics) with a daily event and an alert.
// Nothing is sent anywhere: the file is made on this phone.
// =============================================================

const REMINDER_FILE_NAME = "yoga-buddy-reminder.ics";

// "07:30" -> {h: 7, m: 30}, or null if it isn't a time
function parseReminderTime(hhmm) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "").trim());
  if (!match) {
    return null;
  }
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h > 23 || m > 59) {
    return null;
  }
  return { h: h, m: m };
}

function icsTwo(n) {
  return String(n).padStart(2, "0");
}

// 20261207T073000 (local, "floating" time: no time zone)
function icsLocal(date) {
  return date.getFullYear() + icsTwo(date.getMonth() + 1) + icsTwo(date.getDate()) +
         "T" + icsTwo(date.getHours()) + icsTwo(date.getMinutes()) + "00";
}

// 20261206T120000Z (UTC)
function icsUtc(date) {
  return date.getUTCFullYear() + icsTwo(date.getUTCMonth() + 1) + icsTwo(date.getUTCDate()) +
         "T" + icsTwo(date.getUTCHours()) + icsTwo(date.getUTCMinutes()) + icsTwo(date.getUTCSeconds()) + "Z";
}

// The text of the calendar file (lines end with CRLF, as the standard asks)
function reminderText(hhmm) {
  const time = parseReminderTime(hhmm);
  if (!time) {
    throw new Error("Please choose a time.");
  }
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), time.h, time.m, 0);
  if (start.getTime() <= now.getTime()) {
    start.setDate(start.getDate() + 1);   // the next time it is hh:mm
  }
  const end = new Date(start.getTime() + 10 * 60 * 1000);   // 10 minutes
  const uid = "yoga-buddy-" + icsTwo(time.h) + icsTwo(time.m) + "-" + now.getTime() + "@yogabuddy.local";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Yoga Buddy//Reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    "UID:" + uid,
    "DTSTAMP:" + icsUtc(now),
    "DTSTART:" + icsLocal(start),
    "DTEND:" + icsLocal(end),
    "RRULE:FREQ=DAILY",
    "SUMMARY:Yoga Buddy practice",
    "DESCRIPTION:Time for a few minutes of yoga with Yoga Buddy.",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "DESCRIPTION:Yoga Buddy practice",
    "TRIGGER:PT0M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR"
  ];
  return lines.join("\r\n") + "\r\n";
}

// The calendar file, ready to share or save
function reminderFile(hhmm) {
  return new Blob([reminderText(hhmm)], { type: "text/calendar" });
}

// Share the file (an iPhone then offers Calendar) or download it.
// Gives back "shared", "downloaded" or "failed".
async function addReminderToCalendar(hhmm) {
  let blob;
  try {
    blob = reminderFile(hhmm);
  } catch (error) {
    return "failed";
  }
  // iPhone / iPad: the share sheet has no Calendar button for a file, but
  // Safari opens a calendar file itself and offers "Add to Calendar"
  const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
                (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (apple) {
    try {
      window.location.href = "data:text/calendar;charset=utf-8," + encodeURIComponent(reminderText(hhmm));
      return "shared";
    } catch (error) {
      // fall through to sharing or downloading
    }
  }
  try {
    if (typeof File === "function" && navigator.share && navigator.canShare) {
      const file = new File([blob], REMINDER_FILE_NAME, { type: "text/calendar" });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: "Yoga Buddy reminder" });
        return "shared";
      }
    }
  } catch (error) {
    if (error && error.name === "AbortError") {
      return "failed";   // the person closed the share sheet
    }
    // otherwise: fall through to a download
  }
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = REMINDER_FILE_NAME;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    return "downloaded";
  } catch (error) {
    return "failed";
  }
}
