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

function niceDate(d) {
  var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var p = d.split('-').map(Number);
  return months[p[1] - 1] + ' ' + p[2] + ', ' + p[0];
}

if (typeof module !== 'undefined') {
  module.exports = { DOC_HEADERS: DOC_HEADERS, STATUS_HEADERS: STATUS_HEADERS, TYPES: TYPES, statusList: statusList, statusRows: statusRows, noticePlan: noticePlan, normalizeDate: normalizeDate };
}
