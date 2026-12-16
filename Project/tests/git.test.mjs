// Run with node --test tests/git.test.mjs
import { createRequire } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const require = createRequire(import.meta.url);

function loadTs(relPath, mocks = {}) {
  const fullUrl = new URL(relPath, import.meta.url);
  const code = fs.readFileSync(fullUrl, "utf8");
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const exports = {};
  new Function("require", "exports", outputText)(
    (key) => mocks[key] ?? require(new URL(key, fullUrl).pathname),
    exports
  );
  return exports;
}

test("resolvePrimaryGitAction implements VS Code unified commit / sync / publish states", () => {
  const { resolvePrimaryGitAction } = loadTs("../src/core/git/commitActionState.ts");

  // Unstaged changes only: commit button stays enabled (smart commit) instead of disabled
  const unstaged = resolvePrimaryGitAction(
    {
      branch: "main",
      hasUpstream: true,
      ahead: 0,
      behind: 0,
      stagedCount: 0,
      changesCount: 2,
      untrackedCount: 1,
    },
    "",
    null
  );
  assert.equal(unstaged.kind, "commit");
  assert.equal(unstaged.label, "提交");
  assert.equal(unstaged.disabled, false);
  assert.equal(unstaged.willAutoStageAll, true);

  // Clean repo with ahead/behind switches primary button to Sync Changes
  const syncState = resolvePrimaryGitAction(
    {
      branch: "main",
      hasUpstream: true,
      ahead: 2,
      behind: 1,
      stagedCount: 0,
      changesCount: 0,
      untrackedCount: 0,
    },
    "",
    null
  );
  assert.equal(syncState.kind, "sync");
  assert.equal(syncState.label, "同步更改 1↓ 2↑");
  assert.equal(syncState.disabled, false);

  // Clean repo on unpublished branch switches primary button to Publish Branch
  const publishState = resolvePrimaryGitAction(
    {
      branch: "feat/git-ui",
      hasUpstream: false,
      ahead: 0,
      behind: 0,
      stagedCount: 0,
      changesCount: 0,
      untrackedCount: 0,
    },
    "",
    null
  );
  assert.equal(publishState.kind, "publish");
  assert.equal(publishState.label, "发布分支");
  assert.equal(publishState.disabled, false);

  // Clean & fully synced repo disables Commit
  const idleState = resolvePrimaryGitAction(
    {
      branch: "main",
      hasUpstream: true,
      ahead: 0,
      behind: 0,
      stagedCount: 0,
      changesCount: 0,
      untrackedCount: 0,
    },
    "",
    null
  );
  assert.equal(idleState.kind, "commit");
  assert.equal(idleState.disabled, true);
});

test("resolveSmartCommitStep distinguishes staged, ask-auto-stage, and always-auto-stage", () => {
  const { resolveSmartCommitStep } = loadTs("../src/core/git/commitActionState.ts");

  const unstagedStatus = {
    branch: "main",
    hasUpstream: true,
    ahead: 0,
    behind: 0,
    stagedCount: 0,
    changesCount: 2,
    untrackedCount: 0,
  };

  assert.equal(resolveSmartCommitStep(unstagedStatus, "   ", "ask"), "need-message");
  assert.equal(resolveSmartCommitStep(unstagedStatus, "fix: diff", "ask"), "ask-auto-stage");
  assert.equal(
    resolveSmartCommitStep(unstagedStatus, "fix: diff", "always"),
    "auto-stage-and-commit"
  );

  const stagedStatus = { ...unstagedStatus, stagedCount: 1 };
  assert.equal(resolveSmartCommitStep(stagedStatus, "fix: diff", "ask"), "commit-staged");
});

test("diffOverview classifies added/deleted/modified chunks and computes ruler coordinates", () => {
  const {
    classifyDiffChunk,
    buildDiffOverviewMarkers,
    computeViewportMetrics,
    computeScrollTopFromRulerRatio,
  } = loadTs("../src/core/git/diffOverview.ts");

  assert.equal(classifyDiffChunk({ fromA: 10, toA: 10, fromB: 10, toB: 45 }), "added");
  assert.equal(classifyDiffChunk({ fromA: 10, toA: 30, fromB: 10, toB: 10 }), "deleted");
  assert.equal(classifyDiffChunk({ fromA: 10, toA: 25, fromB: 10, toB: 32 }), "modified");

  const markers = buildDiffOverviewMarkers(
    [
      {
        chunkIndex: 0,
        chunk: { fromA: 0, toA: 0, fromB: 0, toB: 50 },
        topPx: 100,
        heightPx: 50,
        startLineA: 1,
        endLineA: 1,
        startLineB: 5,
        endLineB: 8,
      },
      {
        chunkIndex: 1,
        chunk: { fromA: 60, toA: 90, fromB: 80, toB: 120 },
        topPx: 500,
        heightPx: 2,
        startLineA: 20,
        endLineA: 22,
        startLineB: 24,
        endLineB: 26,
      },
      {
        chunkIndex: 2,
        chunk: { fromA: 150, toA: 190, fromB: 160, toB: 160 },
        topPx: 980,
        heightPx: 40,
        startLineA: 40,
        endLineA: 44,
        startLineB: 44,
        endLineB: 44,
      },
    ],
    1000
  );

  assert.equal(markers.length, 3);
  assert.equal(markers[0].kind, "added");
  assert.equal(markers[0].topPercent, 10);
  assert.equal(markers[0].heightPercent, 5);
  assert.match(markers[0].tooltip, /新增/);

  // Tiny chunk enforces minimum visible height
  assert.equal(markers[1].kind, "modified");
  assert.ok(markers[1].heightPercent >= 0.9);
  assert.match(markers[1].tooltip, /修改/);

  // Bottom chunk stays clamped within [0, 100]
  assert.equal(markers[2].kind, "deleted");
  assert.ok(markers[2].topPercent + markers[2].heightPercent <= 100.001);
  assert.match(markers[2].tooltip, /删除/);

  const vp = computeViewportMetrics(400, 200, 1000);
  assert.equal(vp.heightPercent, 20);
  assert.equal(vp.topPercent, 40);

  assert.equal(computeScrollTopFromRulerRatio(0.5, 200, 1000), 400);
  assert.equal(computeScrollTopFromRulerRatio(0, 200, 1000), 0);
  assert.equal(computeScrollTopFromRulerRatio(1, 200, 1000), 800);
});

test("adaptVSCodeThemeToCssVars maps diffEditor shading and overview colors with alpha protection", () => {
  const wcagDark = require("../src/core/theme/builtins/wcag-dark.json");
  const wcagLight = require("../src/core/theme/builtins/wcag-light.json");
  const { adaptVSCodeThemeToCssVars } = loadTs("../src/core/theme/vscodeThemeAdapter.ts", {
    "./builtins/wcag-dark.json": { default: wcagDark },
    "./builtins/wcag-light.json": { default: wcagLight },
  });

  const darkVars = adaptVSCodeThemeToCssVars(wcagDark).cssVars;
  assert.ok(darkVars["--mdr-diff-inserted-line-bg"].includes("rgba("));
  assert.ok(darkVars["--mdr-diff-removed-line-bg"].includes("rgba("));
  assert.equal(darkVars["--mdr-diff-overview-added"], "#3fb950");
  assert.equal(darkVars["--mdr-diff-overview-deleted"], "#f85149");
  assert.equal(darkVars["--mdr-diff-overview-modified"], "#d29922");

  // Opaque hex in third-party VSIX theme gets converted to translucent rgba for readability
  const thirdParty = adaptVSCodeThemeToCssVars({
    name: "Opaque Diff Theme",
    type: "dark",
    colors: {
      "diffEditor.insertedLineBackground": "#2ea043",
      "diffEditor.removedLineBackground": "#f85149ff",
    },
  }).cssVars;
  assert.match(thirdParty["--mdr-diff-inserted-line-bg"], /^rgba\(46, 160, 67, 0\./);
  assert.match(thirdParty["--mdr-diff-removed-line-bg"], /^rgba\(248, 81, 73, 0\./);
});
