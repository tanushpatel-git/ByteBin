const test = require("node:test");
const assert = require("node:assert/strict");
const { welcomeEmail } = require("./welcome");

test("welcomeEmail uses the first name in the subject and the full name in the body", () => {
  const content = welcomeEmail({ name: "Ada Lovelace", appUrl: "https://bytebin.test" });

  assert.equal(content.subject, "Welcome to ByteBin, Ada");
  assert.match(content.html, /Welcome to ByteBin, Ada\./);
  assert.match(content.html, /Ada Lovelace/);
  assert.match(content.text, /Welcome to ByteBin, Ada\./);
});

test("welcomeEmail points the call to action at the dashboard and trims trailing slashes", () => {
  const content = welcomeEmail({ name: "Ada", appUrl: "https://bytebin.test/" });

  assert.match(content.html, /https:\/\/bytebin\.test\/dashboard/);
  assert.match(content.text, /https:\/\/bytebin\.test\/dashboard/);
});

test("welcomeEmail escapes names before putting them in HTML", () => {
  const content = welcomeEmail({ name: '<script>alert("x")</script>', appUrl: "https://bytebin.test" });

  assert.doesNotMatch(content.html, /<script>/);
  assert.match(content.html, /&lt;script&gt;/);
});

test("welcomeEmail falls back to a friendly greeting when the name is blank", () => {
  const content = welcomeEmail({ name: "   ", appUrl: "https://bytebin.test" });

  assert.equal(content.subject, "Welcome to ByteBin, there");
  assert.match(content.html, /Welcome to ByteBin, there\./);
});
