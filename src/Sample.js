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
