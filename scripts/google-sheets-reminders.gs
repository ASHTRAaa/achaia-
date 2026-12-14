/**
 * Achaia Labs — Google Sheets Automated Threaded Meeting Reminders
 *
 * Reads `meeting_booked` rows from the "Leads" tab (columns A:K written by
 * worker/src/services/google-sheets.ts), sends an initial confirmation email,
 * and sends trailing reminder replies inside the SAME Gmail thread so both
 * the attendee and the Achaia Labs team stay on one conversation thread.
 *
 * Tracking columns managed automatically by this script:
 *   - Column L (12): EmailThreadId
 *   - Column M (13): RemindersSent (comma-separated: confirm,24h,1h,15m)
 *
 * Setup:
 *   1. Open your "Leads" Google Sheet -> Extensions -> Apps Script.
 *   2. Paste this entire file into Code.gs, update TEAM_EMAILS if needed, and Save.
 *   3. Select `installReminderTrigger` in the top dropdown and click Run
 *      (approve Gmail + Google Sheets permissions once).
 *      That automatically sets `processMeetingReminders` to run every 10 minutes.
 */

const REMINDER_CONFIG = {
  // Leave blank if script is bound to the Sheet (Extensions -> Apps Script).
  // If using a standalone project at script.google.com, paste your Leads Sheet ID here:
  SPREADSHEET_ID: "",
  SHEET_NAME: "Leads",
  SENDER_NAME: "Achaia Labs",
  // Automatically used as From: if verified under Gmail "Send mail as" aliases
  PREFERRED_FROM_ALIAS: "contact@achaialabs.tech",
  // Team emails CC'd on every confirmation & trailing reminder reply
  TEAM_EMAILS: ["contact@achaialabs.tech"],
  TEAM_TIMEZONE: "Asia/Kolkata",
  FALLBACK_PHONE: "+91 6202589421",
  WEBSITE_URL: "https://www.achaialabs.tech",
};

// 1-based column indices matching Leads!A:M
const COLS = {
  EVENT_TYPE: 3, // C
  NAME: 5, // E
  EMAIL: 6, // F
  COMPANY: 7, // G
  PHONE: 8, // H
  SERVICE: 9, // I
  SUMMARY: 10, // J
  NOTES: 11, // K
  THREAD_ID: 12, // L
  SENT_STAGES: 13, // M
};

/**
 * Run once from the Apps Script editor to install a 10-minute timer trigger.
 */
function installReminderTrigger() {
  const existing = ScriptApp.getProjectTriggers();
  for (let i = 0; i < existing.length; i++) {
    if (existing[i].getHandlerFunction() === "processMeetingReminders") {
      ScriptApp.deleteTrigger(existing[i]);
    }
  }

  ScriptApp.newTrigger("processMeetingReminders")
    .timeBased()
    .everyMinutes(10)
    .create();

  Logger.log("Installed 10-minute trigger for processMeetingReminders.");
}

/**
 * Main scheduled job — safe against overlapping runs and skips past bookings.
 */
function processMeetingReminders() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    Logger.log("Another reminder run is currently active; skipping.");
    return;
  }

  try {
    const ss = REMINDER_CONFIG.SPREADSHEET_ID
      ? SpreadsheetApp.openById(REMINDER_CONFIG.SPREADSHEET_ID.trim())
      : SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      throw new Error(
        "No active spreadsheet found. Set REMINDER_CONFIG.SPREADSHEET_ID when running standalone."
      );
    }
    const sheet = ss.getSheetByName(REMINDER_CONFIG.SHEET_NAME);
    if (!sheet) {
      throw new Error('Worksheet "' + REMINDER_CONFIG.SHEET_NAME + '" not found.');
    }

    ensureTrackingHeaders_(sheet);

    const lastRow = sheet.getLastRow();
    if (lastRow < 2) return;

    const data = sheet.getRange(2, 1, lastRow - 1, COLS.SENT_STAGES).getValues();
    const nowMs = Date.now();

    for (let i = 0; i < data.length; i++) {
      const rowNum = i + 2;
      const row = data[i];

      const eventType = String(row[COLS.EVENT_TYPE - 1] || "").trim();
      if (eventType !== "meeting_booked") continue;

      const email = String(row[COLS.EMAIL - 1] || "").trim();
      if (!email || email.indexOf("@") === -1) continue;

      const notes = String(row[COLS.NOTES - 1] || "");
      const bookingInfo = parseBookingNotes_(notes);
      if (!bookingInfo) continue;

      const startMs = bookingInfo.startDate.getTime();
      const minutesLeft = (startMs - nowMs) / 60000;

      // Never email historical / already-passed bookings
      if (minutesLeft <= 0) continue;

      let threadId = String(row[COLS.THREAD_ID - 1] || "").trim();
      const sentRaw = String(row[COLS.SENT_STAGES - 1] || "").trim();
      const sentStages = sentRaw
        ? sentRaw
            .split(",")
            .map(function (s) {
              return s.trim();
            })
            .filter(Boolean)
        : [];

      const nextStage = pickNextReminderStage_(minutesLeft, sentStages);
      if (!nextStage) continue;

      const leadContext = {
        name: String(row[COLS.NAME - 1] || "there").trim(),
        email: email,
        company: String(row[COLS.COMPANY - 1] || "").trim(),
        phone: String(row[COLS.PHONE - 1] || "").trim(),
        service: String(row[COLS.SERVICE - 1] || "").trim(),
        summary: String(row[COLS.SUMMARY - 1] || "").trim(),
        booking: bookingInfo,
        minutesLeft: minutesLeft,
      };

      // Safety fallback if threadId was lost even though confirm ran
      if (!threadId && sentStages.indexOf("confirm") !== -1) {
        const found = GmailApp.search(
          'subject:"[Ref #' + bookingInfo.bookingId + ']"',
          0,
          1
        );
        if (found.length > 0) {
          threadId = found[0].getId();
          sheet.getRange(rowNum, COLS.THREAD_ID).setValue(threadId);
        }
      }

      if (!threadId) {
        threadId = sendInitialThreadEmail_(leadContext);
        sheet.getRange(rowNum, COLS.THREAD_ID).setValue(threadId);
        sentStages.push("confirm");
        // If booked less than ~2h ahead, avoid immediately sending 24h reminder later
        if (minutesLeft <= 120 && sentStages.indexOf("24h") === -1) {
          sentStages.push("24h");
        }
        sheet.getRange(rowNum, COLS.SENT_STAGES).setValue(sentStages.join(","));
      } else {
        const sentOk = sendThreadReplyReminder_(threadId, nextStage, leadContext);
        if (sentOk) {
          sentStages.push(nextStage);
          sheet.getRange(rowNum, COLS.SENT_STAGES).setValue(sentStages.join(","));
        }
      }
    }
  } finally {
    lock.releaseLock();
  }
}

function ensureTrackingHeaders_(sheet) {
  const l1 = String(sheet.getRange(1, COLS.THREAD_ID).getValue() || "").trim();
  const m1 = String(sheet.getRange(1, COLS.SENT_STAGES).getValue() || "").trim();
  if (!l1) sheet.getRange(1, COLS.THREAD_ID).setValue("EmailThreadId");
  if (!m1) sheet.getRange(1, COLS.SENT_STAGES).setValue("RemindersSent");
}

function parseBookingNotes_(notes) {
  const match = notes.match(
    /Booked:\s*([^\s|]+)\s*\(([^)]+)\)\s*\[([^\]]+)\]/
  );
  if (!match) return null;

  const startDate = new Date(match[1]);
  if (isNaN(startDate.getTime())) return null;

  const linkMatch = notes.match(/Link:\s*(https?:\/\/\S+)/);

  return {
    startIso: match[1],
    startDate: startDate,
    timeZone: match[2].trim() || REMINDER_CONFIG.TEAM_TIMEZONE,
    bookingId: match[3].trim(),
    meetingUrl: linkMatch ? linkMatch[1].trim() : "",
  };
}

function pickNextReminderStage_(minutesLeft, sentStages) {
  if (sentStages.indexOf("confirm") === -1) {
    return "confirm";
  }
  if (
    sentStages.indexOf("24h") === -1 &&
    minutesLeft <= 24 * 60 + 15 &&
    minutesLeft > 120
  ) {
    return "24h";
  }
  if (
    sentStages.indexOf("1h") === -1 &&
    minutesLeft <= 75 &&
    minutesLeft > 25
  ) {
    return "1h";
  }
  if (
    sentStages.indexOf("15m") === -1 &&
    minutesLeft <= 25 &&
    minutesLeft > 0
  ) {
    return "15m";
  }
  return null;
}

function formatDateInZone_(date, timeZone) {
  return Utilities.formatDate(date, timeZone, "EEE, MMM d, yyyy 'at' h:mm a z");
}

function buildMeetingDetailsBlock_(ctx) {
  const guestTime = formatDateInZone_(ctx.booking.startDate, ctx.booking.timeZone);
  const istTime = formatDateInZone_(ctx.booking.startDate, REMINDER_CONFIG.TEAM_TIMEZONE);
  const sameTz = ctx.booking.timeZone === REMINDER_CONFIG.TEAM_TIMEZONE;

  const lines = [
    "When: " + guestTime + (sameTz ? "" : " (" + istTime + ")"),
    "Attendee: " + ctx.name + " (" + ctx.email + ")",
  ];
  if (ctx.phone) lines.push("Phone: " + ctx.phone);
  if (ctx.company) lines.push("Company: " + ctx.company);
  if (ctx.service) lines.push("Area: " + ctx.service);
  if (ctx.summary) lines.push("Topic: " + ctx.summary);
  if (ctx.booking.meetingUrl) lines.push("Meeting Link: " + ctx.booking.meetingUrl);

  return {
    guestTime: guestTime,
    istTime: istTime,
    sameTz: sameTz,
    plain: lines.join("\n"),
  };
}

function escapeHtml_(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildHtmlCard_(heading, intro, ctx, details) {
  const linkHtml = ctx.booking.meetingUrl
    ? '<p style="margin:18px 0 0;"><a href="' +
      escapeHtml_(ctx.booking.meetingUrl) +
      '" style="display:inline-block;padding:10px 18px;border-radius:999px;background:#315EFB;color:#ffffff;text-decoration:none;font-weight:600;font-size:13px;">Join Discovery Call &rarr;</a></p>'
    : "";

  return (
    '<div style="font-family:Inter,Arial,sans-serif;max-width:560px;color:#18181b;line-height:1.55;font-size:14px;">' +
    '<p style="margin:0 0 12px;font-weight:600;color:#315EFB;">' +
    escapeHtml_(heading) +
    "</p>" +
    '<p style="margin:0 0 14px;">Hi ' +
    escapeHtml_(ctx.name) +
    ",</p>" +
    '<p style="margin:0 0 16px;">' +
    escapeHtml_(intro) +
    "</p>" +
    '<div style="background:#f4f4f5;border:1px solid #e4e4e7;border-radius:12px;padding:14px 16px;font-size:13px;">' +
    "<div><strong>When:</strong> " +
    escapeHtml_(details.guestTime) +
    (details.sameTz ? "" : " <span style='color:#52525b;'>(" + escapeHtml_(details.istTime) + ")</span>") +
    "</div>" +
    (ctx.phone ? "<div><strong>Phone:</strong> " + escapeHtml_(ctx.phone) + "</div>" : "") +
    (ctx.service ? "<div><strong>Focus:</strong> " + escapeHtml_(ctx.service) + "</div>" : "") +
    (ctx.summary ? "<div><strong>Topic:</strong> " + escapeHtml_(ctx.summary) + "</div>" : "") +
    linkHtml +
    "</div>" +
    '<p style="margin:18px 0 0;color:#52525b;font-size:12px;">' +
    "Need to reschedule or share files beforehand? Just reply to this email thread or call us at " +
    escapeHtml_(REMINDER_CONFIG.FALLBACK_PHONE) +
    ".<br>— Team Achaia Labs (" +
    escapeHtml_(REMINDER_CONFIG.WEBSITE_URL) +
    ")</p></div>"
  );
}

function sendInitialThreadEmail_(ctx) {
  const details = buildMeetingDetailsBlock_(ctx);
  const subject =
    "Achaia Labs Discovery Call Confirmed — " +
    details.guestTime +
    " [Ref #" +
    ctx.booking.bookingId +
    "]";

  const intro =
    "Your discovery call with Achaia Labs is confirmed. Keep this email thread handy — we'll send quick reminders right here before we meet.";

  const plainBody =
    "Hi " +
    ctx.name +
    ",\n\n" +
    intro +
    "\n\n" +
    details.plain +
    "\n\nNeed to adjust the time or share extra context? Just reply directly to this thread.\n\n— Team Achaia Labs";

  const htmlBody = buildHtmlCard_(
    "Discovery Call Confirmed",
    intro,
    ctx,
    details
  );

  const options = buildMailOptions_(ctx.email, htmlBody);

  // Creating & sending a draft synchronously returns GmailMessage -> exact threadId
  const draft = GmailApp.createDraft(ctx.email, subject, plainBody, options);
  const sentMsg = draft.send();
  return sentMsg.getThread().getId();
}

function sendThreadReplyReminder_(threadId, stage, ctx) {
  const thread = GmailApp.getThreadById(threadId);
  if (!thread) return false;

  const details = buildMeetingDetailsBlock_(ctx);
  let heading = "Discovery Call Reminder";
  let intro = "Quick reminder about your upcoming discovery call with Achaia Labs.";

  if (stage === "24h") {
    heading = "Reminder: Discovery Call Tomorrow";
    intro =
      "Friendly heads-up that our discovery call is coming up in about 24 hours. Reply here if you'd like to share any links or agenda notes ahead of time.";
  } else if (stage === "1h") {
    heading = "Starting in ~1 Hour";
    intro =
      "Just checking in — our discovery call starts in roughly an hour. Here are your call details again:";
  } else if (stage === "15m") {
    heading = "Starting in ~15 Minutes";
    intro =
      "We're looking forward to speaking with you shortly! Use the details below to hop on when ready:";
  }

  const plainBody =
    "Hi " +
    ctx.name +
    ",\n\n" +
    intro +
    "\n\n" +
    details.plain +
    "\n\n— Team Achaia Labs";

  const htmlBody = buildHtmlCard_(heading, intro, ctx, details);
  const options = buildMailOptions_(ctx.email, htmlBody);

  // Use createDraftReplyAll().send() so verified `from` aliases work on replies too
  const draft = thread.createDraftReplyAll(plainBody, options);
  draft.send();
  return true;
}

function buildMailOptions_(attendeeEmail, htmlBody) {
  const fromAlias = resolvePreferredFromAlias_();
  const ccList = getFilteredCcList_(attendeeEmail, fromAlias);
  const options = {
    htmlBody: htmlBody,
    name: REMINDER_CONFIG.SENDER_NAME,
  };
  if (fromAlias) {
    options.from = fromAlias;
    options.replyTo = fromAlias;
  } else if (REMINDER_CONFIG.PREFERRED_FROM_ALIAS) {
    options.replyTo = REMINDER_CONFIG.PREFERRED_FROM_ALIAS;
  }
  if (ccList.length > 0) {
    options.cc = ccList.join(",");
    if (!options.replyTo) {
      options.replyTo = ccList[0];
    }
  }
  return options;
}

function resolvePreferredFromAlias_() {
  const preferred = String(REMINDER_CONFIG.PREFERRED_FROM_ALIAS || "")
    .trim()
    .toLowerCase();
  if (!preferred) return "";

  const aliases = GmailApp.getAliases();
  for (let i = 0; i < aliases.length; i++) {
    if (String(aliases[i]).trim().toLowerCase() === preferred) {
      return String(aliases[i]).trim();
    }
  }
  return "";
}

function getFilteredCcList_(attendeeEmail, fromAlias) {
  const activeEmail = String(Session.getActiveUser().getEmail() || "").toLowerCase();
  const attendeeLower = attendeeEmail.toLowerCase();
  const fromLower = String(fromAlias || "").toLowerCase();
  return REMINDER_CONFIG.TEAM_EMAILS.filter(function (addr) {
    const lower = addr.trim().toLowerCase();
    return lower && lower !== attendeeLower && lower !== activeEmail && lower !== fromLower;
  });
}

