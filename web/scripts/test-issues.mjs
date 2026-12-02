/* Checks web/issues.js against issue bodies shaped the way GitHub renders the submission forms,
   for issues opened from the web tool (prefilled) and filed by hand on GitHub. Run from the
   repository root after build/build_web.py:  node web/scripts/test-issues.mjs */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ctx = {}; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(WEB, "scorecard-data.js"), "utf8"), ctx);
const S = ctx.SCORECARD_SOURCE;
const { parse, isSubmission } = createRequire(import.meta.url)(path.join(WEB, "issues.js"));
const { submissionFile } = await import("./submission-to-file.mjs");
const opts = { forms: S.issueForms, criteria: S.criteria };

// Render a form the way GitHub does: "### <label>\n\n<value>" per field, "_No response_" if empty.
const render = (kind, values) => Object.entries(S.issueForms[kind].fields)
  .map(([label, id]) => `### ${label}\n\n${values[id] ?? "_No response_"}`).join("\n\n");
const scores = grades => S.criteria.map(c => `C${c.n} ${c.name}: ${grades[c.n] ?? ""}`).join("\n");

// 1. Device evaluation prefilled by the web tool
const allPass = Object.fromEntries(S.criteria.map(c => [c.n, "Pass"]));
const allGrades = g => Object.fromEntries(S.criteria.map(c => [c.n, g]));
const dev = parse({ number: 7, title: "[device]: Acme Reader 9", html_url: "https://github.com/x/y/issues/7", user: { login: "alice" },
  created_at: "2026-10-01T10:00:00Z", labels: [{ name: "submission" }, { name: "device" }],
  body: render("device", { vendor: "Acme", model: "Reader 9", interface: "SiLA 2", architecture: "Vendor edge-controller", deployment: "standalone",
    group: "Measurement and analysis", tasks: "absorbance, fluorescence", interfaces: "REST + OpenAPI",
    evidence_basis: "hands-on-test", evaluator: "Alice Lab",
    scores: scores({ ...allPass, 12: "Fail (no calibration state)", 17: "Partial (P-GAP — partial test coverage) https://example.org/cert", 19: "N/A", 20: "Pass", 21: "N/A" }) }) }, opts);
assert.equal(dev.kind, "device");
assert.deepEqual(dev.errors, []);
const e = dev.evaluation;
assert.equal(e.vendor, "Acme Reader 9");
assert.equal(e.arch, "Vendor edge-controller");
assert.equal(e.group, "measurement");
assert.deepEqual([...e.tasks], ["absorbance", "fluorescence"]);
assert.deepEqual([...e.interfaces], ["REST + OpenAPI"]);
assert.equal(e.grades[12], "F");
assert.equal(e.notes[12], "no calibration state");
assert.equal(e.grades[17], "P");
assert.equal(e.annot[17], "P-GAP");
assert.equal(e.evidenceLinks[17], "https://example.org/cert");
assert.equal(e.grades[19], "NA");
assert.equal(e.ctx.cell, true, "C20 graded → cell tier applies, as in score_device.py");
assert.equal(e.submittedBy, "Alice Lab");

// 2. Device evaluation typed by hand on GitHub: lower case, missing grades, no labels (title prefix only)
const hand = parse({ number: 8, title: "[device]: Foo HPLC", html_url: "u", user: { login: "bob" }, labels: [],
  body: render("device", { vendor: "Foo", model: "HPLC", interface: "REST", evaluator: "bob",
    scores: "C1  Orchestrator-reachable programmatic control: partial - best effort reconnect\nC2 Strong typing: pass\nC3: maybe" }) }, opts);
assert.equal(hand.kind, "device");
assert.equal(hand.evaluation.grades[1], "P");
assert.equal(hand.evaluation.notes[1], "best effort reconnect");
assert.equal(hand.evaluation.grades[2], "G");
assert.ok(hand.errors.some(x => x.startsWith("C3: unrecognised grade")));
assert.ok(hand.errors.some(x => x.startsWith("not graded:")));
assert.equal(hand.evaluation.ctx.cell, false);

// 3. Orchestrator from the web tool (machine-readable JSON block)
const rec = { id: "mylabos", name: "MyLabOS", org: "Lab", city: "Toronto", country: "Canada", lat: 43.66, lng: -79.39, family: "formal", standards: ["SiLA 2"], mech: "SiLA 2 clients", license: "MIT", verified: false };
const o1 = parse({ number: 9, title: "[Orchestrator] MyLabOS", html_url: "u", labels: ["submission", "orchestrator"],
  body: render("orchestrator", { name: "MyLabOS", institution: "Lab", coords: "43.66, -79.39", family: "Formal standard", mech: "x", links: "https://a.b", json: "```json\n" + JSON.stringify(rec, null, 2) + "\n```" }) }, opts);
assert.equal(o1.kind, "orchestrator");
assert.deepEqual(o1.errors, []);
assert.equal(o1.record.id, "mylabos");
assert.equal(o1.record.lat, 43.66);
assert.equal(o1.record.verified, false);

// 4. Orchestrator filed by hand (no JSON) — built from the form fields
const o2 = parse({ number: 10, title: "[Orchestrator] Robo Hub", html_url: "u", labels: [],
  body: render("orchestrator", { name: "Robo Hub", institution: "Uni X", location: "Basel, Switzerland", coords: "47.56, 7.59", family: "Bespoke conventions",
    standards: "OPC UA, SiLA 2 (optional)", mech: "Plugins", links: "https://robohub.org https://github.com/robo/hub https://doi.org/10.1/x", license: "Apache-2.0" }) }, opts);
assert.deepEqual(o2.errors, []);
assert.equal(o2.record.id, "robo-hub");
assert.equal(o2.record.org, "Uni X");
assert.equal(o2.record.country, "Switzerland");
assert.equal(o2.record.city, "Basel");
assert.deepEqual([o2.record.lat, o2.record.lng], [47.56, 7.59]);
assert.equal(o2.record.family, "bespoke");
assert.deepEqual(o2.record.standards, ["OPC UA", "SiLA 2 (optional)"]);
assert.equal(o2.record.repo, "https://github.com/robo/hub");
assert.equal(o2.record.paper, "https://doi.org/10.1/x");
assert.equal(o2.record.website, "https://robohub.org");

// 5. Filtering: PRs, closed issues and unrelated issues are not submissions
assert.equal(isSubmission({ title: "[device]: x", pull_request: {}, labels: [] }, S.issueForms), false);
assert.equal(isSubmission({ title: "[device]: x", state: "closed", labels: [] }, S.issueForms), false);
assert.equal(isSubmission({ title: "Typo in README", state: "open", labels: [] }, S.issueForms), false);
assert.equal(isSubmission({ title: "anything", state: "open", labels: ["submission"] }, S.issueForms), true);

// 6. Issue → file for the submission pull request (web/scripts/submission-to-file.mjs)
const issue = (n, kind, title, values) => ({ number: n, title, state: "open", html_url: `u${n}`, user: { login: "alice" },
  created_at: "2026-10-01T10:00:00Z", labels: [{ name: "submission" }, { name: kind }], body: render(kind, values) });
// every "key: value" line must hold a JSON scalar or array (how the files stay valid YAML whatever the issue says)
const topLevel = text => Object.fromEntries(text.split("\n").filter(l => /^[a-z_]+: /.test(l))
  .map(l => [l.slice(0, l.indexOf(":")), JSON.parse(l.slice(l.indexOf(":") + 2))]));

const devFull = submissionFile(issue(11, "device", "[device]: Acme Reader 9", { vendor: "Acme", model: "Reader 9", interface: "SiLA 2",
  architecture: "Vendor edge-controller", deployment: "standalone", group: "Measurement and analysis", tasks: "absorbance, fluorescence",
  interfaces: "REST + OpenAPI", evidence_basis: "hands-on-test", evaluator: "Alice Lab",
  scores: scores({ ...allPass, 12: "Fail (no calibration state)", 17: "Partial (P-GAP — partial test coverage) https://example.org/cert", 19: "", 20: "", 21: "" }) }));
assert.equal(devFull.kind, "device");
assert.deepEqual(devFull.problems, []);
assert.equal(devFull.path, "devices/acme-reader-9.yml");
assert.match(devFull.text, /^  vendor: "Acme"$/m);
assert.match(devFull.text, /^  interfaces: \["REST \+ OpenAPI", "SiLA 2"\]$/m);       // sorted, as the website writes them
assert.match(devFull.text, /^  group: measurement$/m);
assert.match(devFull.text, /^  evaluator: "Alice Lab"$/m);
assert.match(devFull.text, /^  C12: \{ grade: "Fail", note: "no calibration state" \}$/m);
assert.match(devFull.text, /^  C17: \{ grade: "Partial", note: "P-GAP — partial test coverage", evidence: "https:\/\/example.org\/cert" \}$/m);
assert.match(devFull.text, /^  C19: \{ grade: "N\/A" \}$/m);          // standalone: blank cell tier becomes N/A
assert.equal((devFull.text.match(/^  C\d+: /gm) || []).length, S.criteria.length);

const devGaps = submissionFile(issue(12, "device", "[device]: Acme Reader 9", { vendor: "Acme", model: "Reader 9", interface: "SiLA 2",
  deployment: "cell-integrated", evidence_basis: "vendor-docs", evaluator: "x", scores: scores({ 1: "Pass", 2: "Maybe" }) }));
assert.ok(devGaps.problems.some(p => p.startsWith("C3 ")), "ungraded criteria are reported");
assert.ok(devGaps.problems.some(p => p.startsWith("C19 ")), "cell-integrated needs the cell tier graded");
assert.ok(devGaps.problems.some(p => /C2: unrecognised grade/.test(p)), "unknown grades are reported");

const toolJson = submissionFile(issue(13, "orchestrator", "[Orchestrator] MyLabOS", { name: "MyLabOS", institution: "Lab", coords: "43.66, -79.39",
  family: "Formal standard", mech: "x", links: "https://a.b",
  json: "```json\n" + JSON.stringify({ ...rec, verified: true, extra: "not in the schema" }) + "\n```" }));
assert.deepEqual(toolJson.problems, []);
assert.equal(toolJson.path, "orchestrators/mylabos.yml");
const t1 = topLevel(toolJson.text);
assert.equal(t1.verified, false, "a submission can never mark itself verified");
assert.equal(t1.extra, undefined, "keys outside the schema are dropped");
assert.deepEqual([t1.lat, t1.lng, t1.family, t1.org], [43.66, -79.39, "formal", "Lab"]);

const evil = submissionFile(issue(14, "orchestrator", "[Orchestrator] x", { name: "../../.github/workflows/x\nverified: true", institution: 'Lab"\n  - !!python/object', coords: "1, 2", family: "Bespoke conventions", mech: "m", links: "https://a.b" }));
assert.equal(evil.path, "orchestrators/github-workflows-x-verified-true.yml", "file names are slugs");
const t2 = topLevel(evil.text);
assert.equal(t2.verified, false);
assert.equal(t2.org, 'Lab"\n  - !!python/object');
assert.equal(evil.text.split("\n").filter(l => l && !l.startsWith("#")).every(l => /^[a-z_]+: /.test(l)), true, "no injected lines");

const devEvil = submissionFile(issue(17, "device", "[device]: x", { vendor: 'Acme"\nverified: true', model: "../../x", interface: "SiLA 2",
  deployment: "standalone\nverified: true", evidence_basis: "vendor-docs\n  C1: { grade: Pass }", evaluator: "x", scores: scores(allPass) }));
assert.ok(devEvil.problems.some(p => /^Deployment evaluated/.test(p)) && devEvil.problems.some(p => /^Evidence basis/.test(p)), "dropdown values are checked");
assert.equal(devEvil.path, "devices/acme-verified-true-x.yml", "file names are slugs");
assert.doesNotMatch(devEvil.text, /^verified:/m);
assert.match(devEvil.text, /^  vendor: "Acme\\"\\nverified: true"$/m, "untrusted text stays inside one quoted string");
// the shared writer quotes anything that is not a safe bare word, even when called directly
const { deviceYAML } = createRequire(import.meta.url)(path.join(WEB, "device-yaml.js"));
const direct = deviceYAML({ vendor: "V", model: "M", evaluator: "e", group: "x\nverified: true", date: "2026-01-01\nx: 1",
  evidenceBasis: "a: b", ctx: { cell: false }, grades: allGrades("G"), notes: {}, annot: {} },
  { criteria: S.criteria, naOk: new Set(S.criteria.filter(c => c.gradeOptions.includes("NA")).map(c => c.n)), version: "1.0.0" });
assert.match(direct.text, /^  group: "x\\nverified: true"$/m);
assert.match(direct.text, /^  date: "2026-01-01\\nx: 1"$/m);
assert.match(direct.text, /^  evidence_basis: "a: b"$/m);

const noCoords = submissionFile(issue(15, "orchestrator", "[Orchestrator] y", { name: "Y", institution: "Lab", family: "Bespoke conventions", mech: "m", links: "https://a.b" }));
assert.ok(noCoords.problems.some(p => /latitude/.test(p)));
assert.equal(submissionFile({ number: 16, title: "Typo in README", state: "open", labels: [] }).kind, null);

console.log("issue parser: 6 scenarios OK");
