const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/Core.js');
const S = require('../src/Sample.js');

const TODAY = '2026-12-03';
const docs = S.sampleDocs(TODAY);

test('status list: expired first, then by days left, with plain statuses', () => {
  const { list, problems } = C.statusList(docs, TODAY, [30, 14]);
  assert.deepEqual(problems, []);
  assert.deepEqual(list.map((x) => [x.who.replace(' (sample)', ''), x.daysLeft, x.status]), [
    ['Coast Plumbing', -6, 'EXPIRED'],
    ['Our company', 0, 'Expires today'],
    ['Redwood Electric', 14, 'Expires in 14 days'],
    ['Redwood Electric', 29, 'Coming up (29 days)'],
    ['Our company', 41, 'OK'],
    ['North Coast Drywall', 95, 'OK'],
    ['Coast Plumbing', 212, 'OK'],
  ]);
});

test('today\'s reminders: holders at 30 and 14 days, you on the day and once after it expired', () => {
  const plan = C.noticePlan(docs, TODAY, [30, 14], {}, { name: 'Sample Builders', email: 'me@example.com' });
  assert.deepEqual(plan.map((n) => [n.toOwner ? 'me' : n.to, n.subject]), [
    ['me', 'EXPIRED: Coast Plumbing (sample), General liability insurance'],
    ['admin@redwoodelectric.example', 'Your workers\' comp insurance expires December 17, 2026'],
    ['admin@redwoodelectric.example', 'Your general liability insurance expires January 1, 2027'],
    ['me', 'Expires today: Our company, Vehicle registration'],
  ]);
  assert.match(plan[1].body, /^Hi Redwood,\n\nOur records show your Workers' comp insurance #WC-88812 expires on December 17, 2026 \(14 days from now\)\. Please email the new one to me@example\.com\./);
  assert.match(plan[1].body, /Sample Builders$/);
});

test('each reminder goes once; a missed day still sends, but not both reminders at once', () => {
  const first = C.noticePlan(docs, TODAY, [30, 14], {}, {});
  const sent = Object.fromEntries(first.map((n) => [n.key, TODAY]));
  assert.deepEqual(C.noticePlan(docs, TODAY, [30, 14], sent, {}), [], 'nothing twice');
  const lateStart = C.noticePlan([['Sub', 'General liability insurance', '', '2026-12-13', 'a@example.com', '', '', '']], TODAY, [30, 14], {}, {});
  assert.equal(lateStart.length, 1, 'started 10 days out: only the 14-day reminder, not the 30-day one too');
  assert.match(lateStart[0].key, /\|14$/);
});

test('a renewed document (new expiry date) starts fresh', () => {
  const sent = { '3|2026-12-17|14': TODAY };
  const renewed = docs.map((r) => r.slice());
  renewed[2][3] = '2027-12-17';
  assert.equal(C.noticePlan(renewed, '2027-11-17', [30, 14], sent, {}).filter((n) => n.key.startsWith('4|')).length, 1);
});

test('no reminders to holders marked "no", or with no email; form link used when set', () => {
  const plan = C.noticePlan([['Our company', 'Business license', '', '2026-12-17', 'x@example.com', '', '', 'no'], ['Sub', 'Auto insurance', '', '2026-12-17', '', '', '', '']], TODAY, [30, 14], {}, {});
  assert.equal(plan.length, 0);
  const withForm = C.noticePlan([['Sub B', 'Auto insurance', '', '2026-12-17', 'b@example.com', '', '', '']], TODAY, [30, 14], {}, { formLink: 'https://forms.example/upload' });
  assert.match(withForm[0].body, /You can send the new one here: https:\/\/forms\.example\/upload/);
});

test('rows without a readable date are reported, not crashed on', () => {
  const r = C.statusList([['A', 'Permit', '', 'soon', '', '', '', ''], ['', '', '', '', '', '', '', '']], TODAY);
  assert.deepEqual(r.list, []);
  assert.match(r.problems[0], /Documents row 2 \(A, Permit\): no expiry date/);
  assert.equal(C.normalizeDate('12/31/26'), '2026-12-31');
});

test('certificate import: one row per policy, plain notes, renewals update instead of duplicating', () => {
  const coi = [
    ['Redwood Electric', 'Commercial General Liability', 'Example Mutual', 'GL-77001', '01/01/2026', '01/01/2027', '1000000', '2000000', '', 'Yes, Sample Builders', 'Sample Builders', '1', ''],
    ['Redwood Electric', "Workers' Compensation", 'State Fund (example)', 'WC-90001', '2026-03-01', '2027-03-01', '', '', 'E.L. each accident $1,000,000', 'No', '', '1', 'https://drive.example/coi'],
    ['Redwood Electric', 'Automobile Liability', 'Example Auto', 'AU-5', '2026-02-01', '', '', '', '', '', '', '1', ''],
  ];
  const existing = [['Redwood Electric (sample)', 'General liability insurance', 'GL-77001', '2026-01-01', 'admin@redwood.example', 'old notes', '', 'yes']];
  const r = C.importCertificate(coi, existing);
  assert.deepEqual([r.added, r.updated], [1, 1]);
  assert.equal(r.rows[0][3], '2027-01-01', 'renewal updates the expiry date');
  assert.equal(r.rows[0][4], 'admin@redwood.example', 'keeps the email already on file');
  assert.equal(r.rows[0][5], 'Insurer: Example Mutual. Each occurrence $1,000,000, Aggregate $2,000,000. Additional insured: Yes, Sample Builders. Effective 2026-01-01. From the certificate, page 1');
  assert.deepEqual(r.rows[1].slice(0, 4), ['Redwood Electric', "Workers' comp insurance", 'WC-90001', '2027-03-01']);
  assert.equal(r.rows[1][6], 'https://drive.example/coi');
  assert.match(r.problems[0], /AU-5|Redwood Electric.*expiry date is missing/);
  assert.equal(C.coiType('Umbrella / excess'), 'Other');
});
