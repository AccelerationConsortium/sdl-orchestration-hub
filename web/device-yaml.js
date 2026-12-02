/* Writes a device evaluation as a devices/<vendor>-<model>.yml file (schema:
   schema/device.schema.json). One implementation shared by the web app's "Download YAML" button
   (window.SDLDeviceYAML, via app.js) and web/scripts/submission-to-file.mjs (Node), which turns
   submission issues into pull requests. No DOM access.

   Values may come from an issue, so they are untrusted: strings are written as JSON strings
   (valid double-quoted YAML), and bare words only where they match a safe pattern. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.SDLDeviceYAML = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";
  const GL = { G: "Pass", P: "Partial", F: "Fail", NA: "N/A" };
  const slugify = t => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const yq = v => v == null || v === "" ? "null" : JSON.stringify(String(v));
  const yl = a => a && a.length ? `[${a.map(v => JSON.stringify(String(v))).join(", ")}]` : "null";
  const bare = (v, re) => re.test(String(v)) ? String(v) : yq(v);   // unquoted only when safe
  const uniq = a => [...new Set(a)].sort((x, y) => x.localeCompare(y));
  const today = () => new Date().toISOString().slice(0, 10);

  // Grades for the file. Standalone evaluations grade the cell tier N/A where the criterion
  // allows it; anything still missing, or not permitted for its criterion, is flagged.
  // criteria: [{ n, tier }]; naOk: Set of criterion numbers that permit N/A.
  function deviceGrades(e, { criteria, naOk }) {
    const todo = [], out = {};
    for (const c of criteria) {
      let g = e.grades[c.n];
      if (!g && c.tier === "X" && !e.ctx.cell && naOk.has(c.n)) g = "NA";
      if (!g) todo.push(`C${c.n} not graded${c.tier === "X" && !naOk.has(c.n) ? " (N/A is not permitted for this criterion)" : ""}`);
      else if (!GL[g] || (g === "NA" && !naOk.has(c.n))) { todo.push(`C${c.n}: ${GL[g] || g} is not permitted for this criterion`); g = undefined; }
      out[c.n] = g;
    }
    return { out, todo };
  }

  // e: an evaluation as the web app stores it ({ vendor, model, grades, notes, annot, ctx, ... }).
  // header(name) returns the comment lines that open the file.
  // Returns { name, text, todo }; todo lists what must be fixed before the file is valid.
  function deviceYAML(e, { criteria, naOk, version, header = () => [] }) {
    const { out, todo } = deviceGrades(e, { criteria, naOk });
    if (!e.vendor) todo.push("vendor is empty");
    if (!e.model) todo.push("model is empty");
    if (!e.evaluator) todo.push("evaluator is empty");
    if (e.grades[17] === "P" && !e.annot[17]) todo.push("C17 Partial needs a reason code (P-OLD, P-GAP or P-UNDOC)");
    const name = `${slugify(e.vendor)}-${slugify(e.model || "model")}.yml`;
    const pad = n => `C${n}:`.padEnd(4);
    const note = n => [e.grades[n] === "P" && n === 17 && e.annot[17] ? e.annot[17] : "", e.notes[n] || ""].filter(Boolean).join(" — ");
    const evidence = n => (e.evidenceLinks || {})[n];
    const lines = [
      ...header(name),
      ...(todo.length ? ["# TODO before submitting:", ...todo.map(t => `#   - ${t}`)] : []),
      "", "device:",
      `  vendor: ${yq(e.vendor || "TODO")}`, `  model: ${yq(e.model || "TODO")}`, `  category: ${yq(e.instrumentClass)}`,
      `  group: ${e.group ? bare(e.group, /^[a-z-]+$/) : "null"}`, `  tasks: ${yl(e.tasks)}`,
      `  interface: ${yq(e.endpoint)}`, `  interfaces: ${yl(uniq([e.endpoint, ...(e.interfaces || [])].filter(Boolean)))}`,
      `  architecture: ${yq(e.arch)}`, `  firmware_version: ${yq(e.firmware)}`, `  product_url: ${yq(e.productUrl)}`,
      "", "evaluation:",
      `  evaluator: ${yq(e.evaluator || "TODO")}`, `  date: ${bare(e.date || today(), /^\d{4}-\d{2}-\d{2}$/)}`,
      `  scorecard_version: ${bare(e.scorecardVersion || version || "1.0.0", /^[0-9A-Za-z.+-]+$/)}`,
      `  deployment: ${e.ctx.cell ? "cell-integrated" : "standalone"}`, `  evidence_basis: ${bare(e.evidenceBasis || "vendor-docs", /^[a-z-]+$/)}`,
      "", "scores:",
      ...criteria.map(c => `  ${pad(c.n)} { grade: ${out[c.n] ? yq(GL[out[c.n]]) : '"Fail"  # TODO not graded'}${note(c.n) ? `, note: ${yq(note(c.n))}` : ""}${evidence(c.n) ? `, evidence: ${yq(evidence(c.n))}` : ""} }`)
    ];
    return { name, text: lines.join("\n") + "\n", todo };
  }

  return { deviceGrades, deviceYAML, slugify, GL };
});
