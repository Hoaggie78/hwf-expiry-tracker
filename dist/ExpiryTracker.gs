/**
 * @OnlyCurrentDoc
 * Expiry Tracker 0.1.0: a free Hoagie Work Force tool. https://github.com/Hoaggie78/hwf-expiry-tracker
 * Paste this whole file into Extensions > Apps Script (replacing what is there), save, then reload the sheet.
 * Generated from src/ by tools/bundle.js. Edit src/, not this file.
 */
// ===== Core.js =====
/**
 * Expiry Tracker: insurance certificates, contractor licenses, business licenses, permits, food handler cards,
 * vehicle registrations… anything that expires. Works out what's expired or coming up and plans the reminder
 * emails (to the holder 30 and 14 days before, to you on the day), each sent once. Pure functions, unit-tested.
 */

var DOC_HEADERS = ['Who', 'What', 'Number', 'Expires', 'Their email', 'Coverage or notes', 'Document link', 'Remind them?'];
var STATUS_HEADERS = ['Who', 'What', 'Number', 'Expires', 'Days left', 'Status', 'Their email', 'Document link'];
var TYPES = ['General liability insurance', 'Workers\' comp insurance', 'Auto insurance', 'Contractor license (CSLB)', 'Business license', 'Health permit', 'Food handler card', 'Alcohol license', 'Vehicle registration', 'Certification', 'Lease', 'Contract', 'Other'];

function pad(n) { return ('0' + n).slice(-2); }

function normalizeDate(value) {
  if (Object.prototype.toString.call(value) === '[object Date]') return value.getFullYear() + '-' + pad(value.getMonth() + 1) + '-' + pad(value.getDate());
  var s = String(value || '').trim();
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
  m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (m) return (m[3].length === 2 ? '20' + m[3] : m[3]) + '-' + pad(m[1]) + '-' + pad(m[2]);
  return '';
}

function daysBetween(a, b) {
  var p = a.split('-').map(Number), q = b.split('-').map(Number);
  return Math.round((Date.UTC(q[0], q[1] - 1, q[2]) - Date.UTC(p[0], p[1] - 1, p[2])) / 86400000);
}

function no(v) { return /^(n|no|false|0)$/i.test(String(v === undefined || v === null ? '' : v).trim()); }

function readDocs(rows) {
  var docs = [], problems = [];
  (rows || []).forEach(function (r, i) {
    if (!String(r[0] || '').trim() && !String(r[1] || '').trim()) return;
    var exp = normalizeDate(r[3]);
    if (!exp) { problems.push('Documents row ' + (i + 2) + ' (' + (r[0] || '?') + ', ' + (r[1] || '?') + '): no expiry date, or one the sheet can\'t read.'); return; }
    docs.push({ who: String(r[0] || '').trim(), what: String(r[1] || '').trim(), number: String(r[2] || '').trim(), expires: exp, email: String(r[4] || '').trim(), notes: String(r[5] || '').trim(), link: String(r[6] || '').trim(), remind: !no(r[7]), row: i + 2 });
  });
  return { docs: docs, problems: problems };
}

function statusFor(daysLeft, warn) {
  if (daysLeft < 0) return 'EXPIRED';
  if (daysLeft === 0) return 'Expires today';
  if (daysLeft <= warn[1]) return 'Expires in ' + daysLeft + ' day' + (daysLeft === 1 ? '' : 's');
  if (daysLeft <= warn[0]) return 'Coming up (' + daysLeft + ' days)';
  return 'OK';
}

/** Everything, soonest first. warn: [first, second] reminder days, default [30, 14]. */
function statusList(docRows, today, warn) {
  warn = warn || [30, 14];
  var res = readDocs(docRows);
  var list = res.docs.map(function (d) {
    var left = daysBetween(today, d.expires);
    return { who: d.who, what: d.what, number: d.number, expires: d.expires, daysLeft: left, status: statusFor(left, warn), email: d.email, link: d.link };
  }).sort(function (a, b) { return a.daysLeft - b.daysLeft || (a.who < b.who ? -1 : 1); });
  return { list: list, problems: res.problems };
}

function statusRows(list) {
  return list.map(function (s) { return [s.who, s.what, s.number, s.expires, s.daysLeft, s.status, s.email, s.link]; });
}

/**
 * Today's emails. To the holder at the first and second warning (if Remind them? isn't "no" and there's an email);
 * to you on the day it expires and once after if it's still expired. `sent` holds keys already sent, so a missed
 * day still sends late but nothing is sent twice; a new expiry date starts fresh.
 * Returns [{key, to, toOwner, subject, body}]
 */
function noticePlan(docRows, today, warn, sent, owner) {
  warn = warn || [30, 14];
  sent = sent || {};
  owner = owner || {};
  var out = [];
  readDocs(docRows).docs.forEach(function (d) {
    var left = daysBetween(today, d.expires);
    var label = d.what + (d.number ? ' #' + d.number : '');
    var nice = niceDate(d.expires);
    var ask = owner.formLink ? 'You can send the new one here: ' + owner.formLink : 'Please email the new one to ' + (owner.email || 'us') + '.';
    [warn[0], warn[1]].forEach(function (w, idx) {
      var key = d.row + '|' + d.expires + '|' + w;
      // Send the 30-day notice only before the 14-day point, so a late start doesn't send both at once.
      var inWindow = left <= w && left >= 0 && (idx === 1 || left > warn[1]);
      if (!d.remind || !d.email || sent[key] || !inWindow) return;
      out.push({ key: key, to: d.email, toOwner: false,
        subject: 'Your ' + d.what.toLowerCase() + ' expires ' + nice,
        body: 'Hi ' + (d.who.split(/\s+/)[0] || 'there') + ',\n\nOur records show your ' + label + ' expires on ' + nice + ' (' + left + ' day' + (left === 1 ? '' : 's') + ' from now). ' + ask + '\n\nThank you!\n' + (owner.name || '') });
    });
    var dayKey = d.row + '|' + d.expires + '|due';
    if (left <= 0 && !sent[dayKey]) {
      out.push({ key: dayKey, to: owner.email || '', toOwner: true,
        subject: (left === 0 ? 'Expires today: ' : 'EXPIRED: ') + d.who + ', ' + d.what,
        body: d.who + '\'s ' + label + (left === 0 ? ' expires today' : ' expired on ' + nice + ' (' + (-left) + ' days ago)') + '.\n' + (d.link ? 'Document: ' + d.link + '\n' : '') + (d.notes ? 'Notes: ' + d.notes + '\n' : '') + '\nCheck you have a current one before they work or the document is needed.' });
    }
  });
  return out;
}

/* ---- Certificate import (from a certificate of insurance read by the AI helper or the office AI box) ---- */
var COI_HEADERS = ['Insured', 'Policy type', 'Insurer', 'Policy number', 'Effective', 'Expires', 'Each occurrence', 'Aggregate', 'Other limits', 'Additional insured', 'Certificate holder', 'Source page', 'Document link'];

/** Policy type as written on a certificate → one of TYPES. */
function coiType(t) {
  var s = String(t || '').toLowerCase();
  if (/general liab|\bcgl\b|commercial general/.test(s)) return 'General liability insurance';
  if (/workers|work comp|\bwc\b/.test(s)) return 'Workers\' comp insurance';
  if (/auto/.test(s)) return 'Auto insurance';
  return 'Other';
}

function money(v) {
  var n = String(v || '').replace(/[^0-9.]/g, '');
  if (!n) return '';
  return '$' + Number(n).toLocaleString('en-US');
}

/**
 * Turns certificate rows (COI_HEADERS order) into Documents rows and merges them with the existing list.
 * A policy already on the list (same policy number, or same insured + type) is updated with the new dates and limits;
 * its email, link and "Remind them?" are kept. Returns { rows, added, updated, problems }.
 */
function importCertificate(coiRows, docRows) {
  var docs = (docRows || []).map(function (r) { return r.slice(); });
  var added = 0, updated = 0, problems = [];
  (coiRows || []).forEach(function (c, i) {
    var insured = String(c[0] || '').trim(), num = String(c[3] || '').trim(), exp = normalizeDate(c[5]);
    if (!insured && !num) return;
    if (!exp) { problems.push('Certificate row ' + (i + 2) + ' (' + (insured || num) + '): the expiry date is missing or unreadable. Check the certificate.'); return; }
    var type = coiType(c[1]);
    var limits = [c[6] ? 'Each occurrence ' + money(c[6]) : '', c[7] ? 'Aggregate ' + money(c[7]) : '', String(c[8] || '').trim()].filter(Boolean).join(', ');
    var ai = String(c[9] || '').trim();
    var notes = [String(c[2] || '').trim() ? 'Insurer: ' + String(c[2]).trim() : '', limits,
      ai ? 'Additional insured: ' + ai : '', normalizeDate(c[4]) ? 'Effective ' + normalizeDate(c[4]) : '',
      String(c[11] || '').trim() ? 'From the certificate, page ' + String(c[11]).trim() : 'From the certificate'].filter(Boolean).join('. ');
    var link = String(c[12] || '').trim();
    var at = -1;
    docs.forEach(function (d, j) {
      if (at >= 0) return;
      var sameNum = num && String(d[2] || '').trim().toLowerCase() === num.toLowerCase();
      var sameWhoType = String(d[0] || '').trim().toLowerCase() === insured.toLowerCase() && String(d[1] || '').trim() === type;
      if (sameNum || sameWhoType) at = j;
    });
    if (at >= 0) {
      var d = docs[at];
      d[2] = num || d[2]; d[3] = exp; d[5] = notes; if (link) d[6] = link;
      updated++;
    } else {
      docs.push([insured, type, num, exp, '', notes, link, 'yes']);
      added++;
    }
  });
  return { rows: docs, added: added, updated: updated, problems: problems };
}

function niceDate(d) {
  var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var p = d.split('-').map(Number);
  return months[p[1] - 1] + ' ' + p[2] + ', ' + p[0];
}

if (typeof module !== 'undefined') {
  module.exports = { COI_HEADERS: COI_HEADERS, importCertificate: importCertificate, coiType: coiType, DOC_HEADERS: DOC_HEADERS, STATUS_HEADERS: STATUS_HEADERS, TYPES: TYPES, statusList: statusList, statusRows: statusRows, noticePlan: noticePlan, normalizeDate: normalizeDate };
}

// ===== Sample.js =====
/**
 * Expiry Tracker: a made-up contractor's subs and documents, dated relative to today so the demo always
 * shows something expired, something coming up, and something fine. Not real businesses or policies.
 */

function sampleDocs(today) {
  var d = function (n) {
    var p = today.split('-').map(Number);
    var x = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n));
    return x.getUTCFullYear() + '-' + ('0' + (x.getUTCMonth() + 1)).slice(-2) + '-' + ('0' + x.getUTCDate()).slice(-2);
  };
  return [
    ['Coast Plumbing (sample)', 'General liability insurance', 'GL-55120', d(-6), 'office@coastplumbing.example', '$1M / $2M', '', 'yes'],
    ['Coast Plumbing (sample)', 'Contractor license (CSLB)', '1012345', d(212), 'office@coastplumbing.example', 'C-36', '', 'yes'],
    ['Redwood Electric (sample)', 'Workers\' comp insurance', 'WC-88812', d(14), 'admin@redwoodelectric.example', '', '', 'yes'],
    ['Redwood Electric (sample)', 'General liability insurance', 'GL-77001', d(29), 'admin@redwoodelectric.example', '$1M / $2M', '', 'yes'],
    ['North Coast Drywall (sample)', 'General liability insurance', 'GL-31337', d(95), 'jo@ncdrywall.example', '$1M / $2M', '', 'yes'],
    ['Our company', 'Business license', 'BL-2026-044', d(41), '', 'City of Arcata', '', 'no'],
    ['Our company', 'Vehicle registration', 'Truck 2', d(0), '', 'Ford F-250', '', 'no'],
  ];
}

if (typeof module !== 'undefined') module.exports = { sampleDocs: sampleDocs };

// ===== Sheet.js =====
/**
 * Expiry Tracker: the spreadsheet (Apps Script only).
 * Tabs: Settings, Documents (one row per thing that expires), Status (soonest first, colored).
 * Every morning at 7: reminders to the holder 30 and 14 days before, and a note to you on the day,
 * as Gmail drafts by default. Each reminder goes once.
 */

var SETTINGS_ROWS = [
  ['Your name or business', 'Sample Builders', 'Signs the reminder emails.'],
  ['Your email', '', 'Gets the "expires today / EXPIRED" notes. Blank = your Google account\'s email.'],
  ['First reminder (days before)', 30, ''],
  ['Second reminder (days before)', 14, ''],
  ['Link where they send the new one', '', 'Optional: a Google Form or shared folder link. Blank = "please email the new one to" your email.'],
  ['Reminder emails', 'Draft', 'Draft = saved in your Gmail Drafts each morning for you to send. Send = sent automatically. Off = none.'],
];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Expiry tracker')
    .addItem('Set up (first time)', 'setUp')
    .addItem('Refresh status', 'refresh')
    .addItem('Make today\'s reminders now', 'sendNoticesNow')
    .addItem('Bring in certificate rows', 'importCertificates')
    .addSeparator()
    .addItem('Load sample documents (demo)', 'loadSampleData')
    .addItem('Turn off the morning run', 'turnOff')
    .addToUi();
}

function onEdit(e) {
  if (e && e.range && e.range.getSheet().getName() === 'Documents') { try { refresh_(); } catch (err) { /* menu shows problems */ } }
}

function setUp() {
  var s = header_('Settings', ['Setting', 'Value', 'What it means'], [260, 220, 560]);
  if (s.getLastRow() < 2) {
    s.getRange(2, 1, SETTINGS_ROWS.length, 3).setValues(SETTINGS_ROWS);
    s.getRange('B7').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Draft', 'Send', 'Off']).build());
  }
  var d = header_('Documents', DOC_HEADERS, [220, 210, 130, 110, 230, 200, 220, 120]);
  d.getRange('B2:B').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(TYPES).setAllowInvalid(true).build());
  d.getRange('H2:H').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['yes', 'no']).build());
  d.getRange('D2:D').setNumberFormat('yyyy-mm-dd');
  sheet_('Status');
  var ci = header_('Certificate import', COI_HEADERS, [200, 200, 160, 130, 100, 100, 120, 110, 200, 160, 160, 90, 220]);
  if (ci.getLastRow() < 2) ci.getRange(2, 1).setNote('Paste rows here from the Expiry Tracker helper in Claude or ChatGPT (one row per policy on a certificate), then Expiry tracker > Bring in certificate rows. Check every date and limit against the certificate.');
  var first = SpreadsheetApp.getActive().getSheetByName('Sheet1');
  if (first && first.getLastRow() < 1) SpreadsheetApp.getActive().deleteSheet(first);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'morningRun') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('morningRun').timeBased().everyDays(1).atHour(7).create();
  SpreadsheetApp.getActive().setActiveSheet(d);
  SpreadsheetApp.getUi().alert('Set up. Add one row per certificate, license or permit on Documents (who, what, expiry date, their email). The Status tab shows what\'s coming up; reminders are drafted in your Gmail each morning.');
}

function header_(name, headers, widths) {
  var s = sheet_(name);
  if (s.getLastRow() >= 1) return s;
  s.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
  s.setFrozenRows(1);
  widths.forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
  return s;
}

function rows_(name, width) {
  var s = sheet_(name);
  return s.getLastRow() < 2 ? [] : s.getRange(2, 1, s.getLastRow() - 1, width).getValues();
}

function setting_(name) {
  var r = rows_('Settings', 2).filter(function (x) { return x[0] === name; })[0];
  return r ? r[1] : '';
}

function warn_() { return [Number(setting_('First reminder (days before)')) || 30, Number(setting_('Second reminder (days before)')) || 14]; }
function today_() { return Utilities.formatDate(new Date(), SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM-dd'); }

function refresh() {
  var res = refresh_();
  SpreadsheetApp.getActive().setActiveSheet(sheet_('Status'));
  var expired = res.list.filter(function (x) { return x.daysLeft < 0; }).length;
  var soon = res.list.filter(function (x) { return x.daysLeft >= 0 && x.daysLeft <= warn_()[0]; }).length;
  SpreadsheetApp.getUi().alert(expired + ' expired, ' + soon + ' coming up in the next ' + warn_()[0] + ' days.' + (res.problems.length ? '\n\nFix:\n' + res.problems.join('\n') : ''));
}

function refresh_() {
  var res = statusList(rows_('Documents', DOC_HEADERS.length), today_(), warn_());
  var s = sheet_('Status');
  s.clear();
  s.getRange(1, 1, 1, STATUS_HEADERS.length).setValues([STATUS_HEADERS]).setFontWeight('bold');
  s.setFrozenRows(1);
  var rows = statusRows(res.list);
  if (rows.length) {
    s.getRange(2, 1, rows.length, STATUS_HEADERS.length).setValues(rows);
    res.list.forEach(function (x, i) {
      var c = x.daysLeft < 0 ? '#f4c7c3' : x.daysLeft <= warn_()[1] ? '#fde2e1' : x.daysLeft <= warn_()[0] ? '#fff2cc' : null;
      if (c) s.getRange(i + 2, 1, 1, STATUS_HEADERS.length).setBackground(c);
    });
  }
  if (res.problems.length) s.getRange(rows.length + 3, 1).setValue('Fix: ' + res.problems.join(' | ')).setFontColor('#a33');
  [220, 210, 130, 110, 80, 190, 230, 220].forEach(function (w, i) { s.setColumnWidth(i + 1, w); });
  return res;
}

function notices_() {
  var mode = String(setting_('Reminder emails') || 'Draft');
  if (mode === 'Off') return [];
  var props = PropertiesService.getScriptProperties();
  var sent = JSON.parse(props.getProperty('SENT') || '{}');
  var me = String(setting_('Your email') || Session.getActiveUser().getEmail() || Session.getEffectiveUser().getEmail());
  var plan = noticePlan(rows_('Documents', DOC_HEADERS.length), today_(), warn_(), sent, { name: String(setting_('Your name or business') || ''), email: me, formLink: String(setting_('Link where they send the new one') || '') });
  var made = [];
  plan.forEach(function (n) {
    if (!n.to) return;
    if (mode === 'Send') GmailApp.sendEmail(n.to, n.subject, n.body); else GmailApp.createDraft(n.to, n.subject, n.body);
    sent[n.key] = today_();
    made.push((mode === 'Send' ? 'Sent: ' : 'Draft: ') + n.subject + ' → ' + n.to);
  });
  props.setProperty('SENT', JSON.stringify(sent));
  refresh_();
  return made;
}

function sendNoticesNow() {
  var made = notices_();
  SpreadsheetApp.getUi().alert(made.length ? made.join('\n') : 'Nothing to send today. Reminders go ' + warn_()[0] + ' and ' + warn_()[1] + ' days before, and you get a note on the day. Each goes once.');
}

function morningRun() {
  try { notices_(); } catch (e) { console.warn(e.message); refresh_(); }
}

function loadSampleData() {
  var ui = SpreadsheetApp.getUi();
  if (rows_('Documents', 1).length && ui.alert('Replace Documents with made-up sample documents?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  if (sheet_('Settings').getLastRow() < 2) setUp();
  var d = sheet_('Documents');
  if (d.getLastRow() > 1) d.getRange(2, 1, d.getLastRow() - 1, d.getLastColumn()).clearContent();
  var rows = sampleDocs(today_());
  d.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  refresh();
}

function turnOff() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'morningRun') ScriptApp.deleteTrigger(t); });
  SpreadsheetApp.getUi().alert('The morning run is off. Use Set up to turn it back on.');
}

function sheet_(name) {
  var ss = SpreadsheetApp.getActive();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

/** Certificate import tab → Documents: adds new policies, updates renewals, then clears the import rows. */
function importCertificates() {
  var ui = SpreadsheetApp.getUi();
  if (sheet_('Settings').getLastRow() < 2) setUp();
  var ci = sheet_('Certificate import');
  var coi = ci.getLastRow() < 2 ? [] : ci.getRange(2, 1, ci.getLastRow() - 1, COI_HEADERS.length).getValues();
  if (!coi.some(function (r) { return String(r[0] || r[3] || '').trim(); })) {
    ui.alert('The Certificate import tab is empty. Ask the Expiry Tracker helper in Claude or ChatGPT to read a certificate, paste its rows under the headings, then try again.');
    return;
  }
  var d = sheet_('Documents');
  var res = importCertificate(coi, rows_('Documents', DOC_HEADERS.length));
  if (d.getLastRow() > 1) d.getRange(2, 1, d.getLastRow() - 1, DOC_HEADERS.length).clearContent();
  if (res.rows.length) d.getRange(2, 1, res.rows.length, DOC_HEADERS.length).setValues(res.rows);
  if (!res.problems.length) ci.getRange(2, 1, ci.getLastRow() - 1, COI_HEADERS.length).clearContent();
  refresh_();
  ui.alert(res.added + ' new, ' + res.updated + ' updated on Documents.' +
    (res.problems.length ? '\n\nNot brought in (the rows stay on the import tab):\n' + res.problems.join('\n') : '') +
    '\n\nAdd each one\'s email on Documents if you want reminders sent to them.');
}
