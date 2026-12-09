// Pool notification simulation — verifies that automatic updates and alerts
// are actually sent to pool participants, by driving the real /api/pool
// handler with mock req/res and capturing sendMail's dry-run output.
//
// Covers:
//  - Reservation sends a confirmation email to the client (mentioning
//    automatic updates) AND a registrar copy.
//  - Broadcast (action:"notify") emails EVERY stored participant.
//  - Broadcast kinds (promo / earlyBird / termOpen / update) each fire.
//  - Empty pool, unauthorized broadcast, and validation errors.

process.env.EMAIL_DRY_RUN = "true"; // ensure dry-run (logs, no real send)
process.env.POOL_NOTIFY_SECRET = "test-secret-xyz";

import handler, { _poolForTest } from "../api/pool.js";

let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => {
  if (cond) { pass++; console.log("✓ " + name); }
  else { fail++; console.log("✗ " + name + (extra ? "  → " + extra : "")); }
};

// Capture console.log so we can inspect sendMail dry-run output.
const logs = [];
const origLog = console.log;
console.log = (...a) => { logs.push(a.join(" ")); };

function mockRes() {
  let statusCode = 200;
  let payload = null;
  return {
    status(c) { statusCode = c; return this; },
    json(p) { payload = p; return this; },
    get code() { return statusCode; },
    get body() { return payload; },
  };
}
function mockReq(method, body) {
  return { method, body: JSON.stringify(body) };
}
async function call(method, body) {
  const res = mockRes();
  await handler(mockReq(method, body), res);
  return res;
}
function emailLogCount(to) {
  return logs.filter((l) => l.includes("[email:dry-run") && l.includes(`to=${to}`)).length;
}

// ---- 1. Reservation: client confirmation + registrar copy ----
logs.length = 0;
let r = await call("POST", {
  name: "Juan Dela Cruz",
  contact: "09171234567",
  email: "juan@example.com",
  term: "Term 1",
  reserve: true,
});
ok("reserve: returns ok:true", r.body && r.body.ok === true, JSON.stringify(r.body));
ok("reserve: status 200", r.code === 200, "code=" + r.code);
ok("reserve: client confirmation email sent", emailLogCount("juan@example.com") === 1, "count=" + emailLogCount("juan@example.com"));
ok("reserve: registrar copy sent to school inbox", emailLogCount("horizonenrollments.csda@gmail.com") === 1, "count=" + emailLogCount("horizonenrollments.csda@gmail.com"));
const juanLog = logs.join("\n");
ok("reserve: client email mentions automatic updates", /automatic/i.test(juanLog) && /notification list/i.test(juanLog));
ok("reserve: client email mentions promos / early-bird / term opening", /promo/i.test(juanLog) && /early bird/i.test(juanLog) && /next term opens/i.test(juanLog));
ok("reserve: response message mentions automatic updates", /automatic updates/i.test(r.body.message || ""));

// ---- 2. Add more participants so the broadcast has a real audience ----
await call("POST", { name: "Ana Reyes", contact: "09182223344", email: "ana@example.com", term: "Term 2", reserve: false });
await call("POST", { name: "Marco Santos", contact: "09194445566", email: "marco@example.com", term: "Term 2", reserve: true });
ok("pool: 3 participants stored", _poolForTest().length === 3, "count=" + _poolForTest().length);

// ---- 3. Broadcast a promo to ALL participants ----
logs.length = 0;
r = await call("POST", {
  action: "notify",
  secret: "test-secret-xyz",
  kind: "promo",
  title: "15% Early Bird now live",
  message: "Our 15% Early Bird promo for Term 1 is now live — enroll by Dec 15, 2026.",
  term: "Term 1",
});
ok("broadcast promo: returns ok:true", r.body && r.body.ok === true, JSON.stringify(r.body));
ok("broadcast promo: notified all 3 participants", r.body && r.body.notified === 3, "notified=" + (r.body && r.body.notified));
ok("broadcast promo: emails sent to every participant",
  emailLogCount("juan@example.com") === 1 &&
  emailLogCount("ana@example.com") === 1 &&
  emailLogCount("marco@example.com") === 1,
  "j=" + emailLogCount("juan@example.com") + " a=" + emailLogCount("ana@example.com") + " m=" + emailLogCount("marco@example.com"));
const promoLog = logs.join("\n");
ok("broadcast promo: subject tagged [CSDA Promo]", /CSDA Promo\]/.test(promoLog));
ok("broadcast promo: message body present", /Early Bird promo/i.test(promoLog));

// ---- 4. Broadcast an early-bird alert ----
logs.length = 0;
r = await call("POST", {
  action: "notify", secret: "test-secret-xyz", kind: "earlyBird",
  title: "Early Bird closes Dec 15",
  message: "Early Bird pricing closes on December 15, 2026 — enroll now to keep 15% off.",
});
ok("broadcast earlyBird: notified all 3", r.body && r.body.notified === 3, "notified=" + (r.body && r.body.notified));
ok("broadcast earlyBird: subject tagged [CSDA Early Bird]", /CSDA Early Bird\]/.test(logs.join("\n")));

// ---- 5. Broadcast a term-open alert ----
logs.length = 0;
r = await call("POST", {
  action: "notify", secret: "test-secret-xyz", kind: "termOpen",
  title: "Term 2 enrollment is open",
  message: "Term 2 enrollment is now open. Seats are limited — reserve yours today.",
  term: "Term 2",
});
ok("broadcast termOpen: notified all 3", r.body && r.body.notified === 3, "notified=" + (r.body && r.body.notified));
ok("broadcast termOpen: subject tagged [CSDA Enrollment Open]", /CSDA Enrollment Open\]/.test(logs.join("\n")));

// ---- 6. Broadcast a general update ----
logs.length = 0;
r = await call("POST", {
  action: "notify", secret: "test-secret-xyz", kind: "update",
  title: "New studio lab hours",
  message: "Our Upper Bonifacio Studio Lab now has extended off-peak hours for enrollees.",
});
ok("broadcast update: notified all 3", r.body && r.body.notified === 3, "notified=" + (r.body && r.body.notified));
ok("broadcast update: subject tagged [CSDA Update]", /CSDA Update\]/.test(logs.join("\n")));

// ---- 7. Unauthorized broadcast is rejected ----
logs.length = 0;
r = await call("POST", {
  action: "notify", secret: "wrong-secret", kind: "promo",
  title: "should not send", message: "This should be blocked.",
});
ok("broadcast unauthorized: 403", r.code === 403, "code=" + r.code);
ok("broadcast unauthorized: no emails sent", emailLogCount("juan@example.com") === 0);

// ---- 8. Broadcast with missing message is rejected ----
r = await call("POST", { action: "notify", secret: "test-secret-xyz", kind: "update", title: "x", message: "" });
ok("broadcast missing message: 400", r.code === 400, "code=" + r.code);

// ---- 9. Reservation validation ----
r = await call("POST", { name: "Juan", contact: "09171234567", email: "not-an-email", term: "Term 1", reserve: true });
ok("reserve invalid email: 400", r.code === 400 && /valid email/i.test(r.body.error || ""));
r = await call("POST", { name: "J", contact: "09171234567", email: "x@example.com", term: "Term 1", reserve: true });
ok("reserve missing name: 400", r.code === 400 && /name/i.test(r.body.error || ""));
r = await call("POST", { name: "Juan", contact: "12", email: "x@example.com", term: "Term 1", reserve: true });
ok("reserve bad contact: 400", r.code === 400 && /contact/i.test(r.body.error || ""));

// ---- 10. GET is rejected ----
r = await call("GET", {});
ok("GET: 405", r.code === 405, "code=" + r.code);

console.log = origLog;
console.log(`\n${pass}/${pass + fail} pool-notification simulation checks passed`);
process.exit(fail === 0 ? 0 : 1);
