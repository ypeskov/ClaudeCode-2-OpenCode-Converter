import { test } from "node:test";
import assert from "node:assert/strict";
import { convert } from "../index.js";

test("basic read-only agent", () => {
  const agent = convert(
    { description: "Reviewer", tools: "Read, Grep", model: "sonnet" },
    "you are a reviewer",
  );
  assert.equal(agent.description, "Reviewer");
  assert.equal(agent.mode, "all");
  assert.equal(agent.prompt, "you are a reviewer");
  assert.equal(agent.model, "anthropic/claude-sonnet-4-6");
  assert.equal(agent.tools.read, true);
  assert.equal(agent.tools.grep, true);
  assert.equal(agent.tools.bash, false);
  assert.equal(agent.permission.edit, "deny");
  assert.equal(agent.permission.bash, "deny");
  assert.equal(agent.permission.webfetch, "deny");
});

test("agent with bash and webfetch", () => {
  const agent = convert(
    { tools: "Read, Bash, WebFetch", model: "opus" },
    "body",
  );
  assert.equal(agent.model, "anthropic/claude-opus-4-7");
  assert.equal(agent.tools.bash, true);
  assert.equal(agent.tools.webfetch, true);
  assert.equal(agent.permission.bash, "allow");
  assert.equal(agent.permission.webfetch, "allow");
});

test("write tool implies edit allow", () => {
  const agent = convert({ tools: "Write" }, "");
  assert.equal(agent.tools.write, true);
  assert.equal(agent.permission.edit, "allow");
});

test("edit tool without write", () => {
  const agent = convert({ tools: "Edit" }, "");
  assert.equal(agent.tools.edit, true);
  assert.equal(agent.tools.write, false);
  assert.equal(agent.permission.edit, "allow");
});

test("wildcard tools grants everything, no tools restriction", () => {
  const agent = convert({ tools: "*" }, "");
  assert.equal(agent.tools, undefined);
  assert.equal(agent.permission.edit, "allow");
  assert.equal(agent.permission.bash, "allow");
  assert.equal(agent.permission.webfetch, "allow");
});

test("missing tools means no tools/permission fields", () => {
  const agent = convert({ description: "x" }, "body");
  assert.equal(agent.tools, undefined);
  assert.equal(agent.permission, undefined);
});

test("model: inherit drops the field", () => {
  const agent = convert({ model: "inherit" }, "");
  assert.equal(agent.model, undefined);
});

test("explicit anthropic/ id passes through", () => {
  const agent = convert({ model: "anthropic/claude-haiku-4-5" }, "");
  assert.equal(agent.model, "anthropic/claude-haiku-4-5");
});

test("bare claude-* gets anthropic prefix", () => {
  const agent = convert({ model: "claude-haiku-4-5" }, "");
  assert.equal(agent.model, "anthropic/claude-haiku-4-5");
});

test("always sets mode all", () => {
  const agent = convert({}, "");
  assert.equal(agent.mode, "all");
});

test("body is trimmed and stored as prompt", () => {
  const agent = convert({}, "\n\n  hello world  \n\n");
  assert.equal(agent.prompt, "hello world");
});
