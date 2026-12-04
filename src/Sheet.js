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
