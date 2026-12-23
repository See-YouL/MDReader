// Run with node --test tests/v110.test.mjs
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
    (key) => mocks[key] ?? require(key.startsWith(".") ? new URL(key, fullUrl).pathname : key),
    exports
  );
  return exports;
}

test("paneSizing allocates full container height and clamps adjacent pane dragging", () => {
  const { computePaneHeights, resizeAdjacentPaneWeights } = loadTs(
    "../src/core/layout/paneSizing.ts"
  );

  const panes = [
    { id: "ws", expanded: true, weight: 1, minHeight: 80 },
    { id: "open", expanded: false, weight: 1, minHeight: 80 },
    { id: "tree", expanded: true, weight: 2, minHeight: 100 },
  ];

  const heights = computePaneHeights(panes, 500, 28);
  assert.equal(heights.open, 28);
  assert.equal(heights.ws + heights.open + heights.tree, 500);
  assert.ok(heights.tree > heights.ws);

  const resized = resizeAdjacentPaneWeights(panes, heights, "ws", "tree", 60, 28);
  assert.ok(resized.ws > panes[0].weight);
  assert.ok(resized.tree < panes[2].weight);
});

test("fontScale clamps document font size and UI font scale safely", () => {
  const {
    clampDocFontSize,
    clampUiFontScale,
    resolveEditorFontSize,
  } = loadTs("../src/core/layout/fontScale.ts");

  assert.equal(clampDocFontSize(5), 11);
  assert.equal(clampDocFontSize(40), 28);
  assert.equal(clampDocFontSize(16.4), 16);
  assert.equal(resolveEditorFontSize(15), 14);

  assert.equal(clampUiFontScale(0.2), 0.6);
  assert.equal(clampUiFontScale(2.5), 2);
  assert.equal(clampUiFontScale(1.15), 1.15);
});

test("indentRainbow computes leading space and TAB levels accurately", () => {
  const { computeIndentSpans } = loadTs("../src/core/editor/indentRainbow.ts");

  assert.deepEqual(computeIndentSpans("no indent", 2), []);
  assert.deepEqual(computeIndentSpans("    hello", 2), [
    { from: 0, to: 2, level: 0 },
    { from: 2, to: 4, level: 1 },
  ]);
  assert.deepEqual(computeIndentSpans("\t\t  mixed", 2), [
    { from: 0, to: 1, level: 0 },
    { from: 1, to: 2, level: 1 },
    { from: 2, to: 4, level: 2 },
  ]);
  assert.deepEqual(computeIndentSpans("        four", 4), [
    { from: 0, to: 4, level: 0 },
    { from: 4, to: 8, level: 1 },
  ]);
});

test("renderedDiff computes markdown chunk line spans and matches rendered blocks", () => {
  const diffOverview = loadTs("../src/core/git/diffOverview.ts");
  const {
    isMarkdownDiffPath,
    computeRenderedDiffChunks,
    findMatchingChunkForLineSpan,
  } = loadTs("../src/core/git/renderedDiff.ts", {
    "./diffOverview": diffOverview,
  });

  assert.equal(isMarkdownDiffPath("README.md"), true);
  assert.equal(isMarkdownDiffPath("docs/spec.MARKDOWN"), true);
  assert.equal(isMarkdownDiffPath("src/main.rs"), false);

  const chunks = computeRenderedDiffChunks(
    "# Title\n\nOld line\n\nSame footer",
    "# Title\n\nNew line\nExtra line\n\nSame footer"
  );
  assert.equal(chunks.length, 1);
  assert.equal(chunks[0].kind, "modified");
  assert.equal(chunks[0].startLineA, 2);
  assert.equal(chunks[0].startLineB, 2);
  assert.equal(chunks[0].endLineB, 3);

  assert.ok(findMatchingChunkForLineSpan(2, 2, chunks, "a"));
  assert.ok(findMatchingChunkForLineSpan(3, 3, chunks, "b"));
  assert.equal(findMatchingChunkForLineSpan(0, 0, chunks, "b"), null);
});

test("shouldShowReleaseNotesOnStartup triggers on upgrade and stays quiet on clean install", () => {
  const { shouldShowReleaseNotesOnStartup } = loadTs("../src/core/releaseNotes.ts", {
    "../assets/demos/05-editor-diff-and-settings.gif": { default: "demo5.gif" },
    "../assets/demos/04-workspace-manager-resize.gif": { default: "demo4.gif" },
    "../assets/demos/v1.1.2/tasklist-table-before-after.png": { default: "task.png" },
    "../assets/demos/v1.1.2/reader-width-toggle.gif": { default: "width.gif" },
    "../assets/demos/v1.1.2/activity-bar-panels-reorder.gif": { default: "bar.gif" },
    "../assets/demos/v1.1.2/diff-dual-overview.gif": { default: "diff.gif" },
    "../assets/demos/v1.1.2/minimap-wheel-sync.gif": { default: "mm.gif" },
    "../assets/demos/v1.1.2/git-commit-before-after.png": { default: "git.png" },
    "../assets/demos/v1.1.2/readme-preview.png": { default: "readme.png" },
    "../assets/demos/v1.1.3/workspace-fold.gif": { default: "fold.gif" },
    "../assets/release-notes/v1.1.0.en-US.md?raw": { default: "# EN" },
    "../assets/release-notes/v1.1.0.zh-CN.md?raw": { default: "# ZH" },
    "../assets/release-notes/v1.1.1.en-US.md?raw": { default: "# EN" },
    "../assets/release-notes/v1.1.1.zh-CN.md?raw": { default: "# ZH" },
    "../assets/release-notes/v1.1.2.en-US.md?raw": { default: "# EN" },
    "../assets/release-notes/v1.1.2.zh-CN.md?raw": { default: "# ZH" },
    "../assets/release-notes/v1.1.3.en-US.md?raw": { default: "# EN" },
    "../assets/release-notes/v1.1.3.zh-CN.md?raw": { default: "# ZH" },
  });

  assert.equal(shouldShowReleaseNotesOnStartup("1.1.0", "1.0.3", false), true);
  assert.equal(shouldShowReleaseNotesOnStartup("1.1.0", "1.1.0", true), false);
  assert.equal(shouldShowReleaseNotesOnStartup("1.1.0", null, true), true);
  assert.equal(shouldShowReleaseNotesOnStartup("1.1.0", null, false), false);
});

test("i18n zh-CN and en-US bundles have 100% key parity", () => {
  const { zhCN } = loadTs("../src/core/i18n/zh-CN.ts");
  const { enUS } = loadTs("../src/core/i18n/en-US.ts");

  function collectKeys(obj, prefix = "") {
    const out = [];
    for (const [k, v] of Object.entries(obj)) {
      const full = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === "object") {
        out.push(...collectKeys(v, full));
      } else {
        out.push(full);
      }
    }
    return out.sort();
  }

  assert.deepEqual(collectKeys(zhCN), collectKeys(enUS));
});

test("workbench.css uses no undefined --mdr-ui-* CSS custom properties", () => {
  const tokensCss = fs.readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
  const workbenchCss = fs.readFileSync(
    new URL("../src/styles/workbench.css", import.meta.url),
    "utf8"
  );

  const defined = new Set();
  for (const m of tokensCss.matchAll(/(--mdr-[a-z0-9-]+)\s*:/gi)) {
    defined.add(m[1]);
  }
  for (const m of workbenchCss.matchAll(/(--mdr-[a-z0-9-]+)\s*:/gi)) {
    defined.add(m[1]);
  }
  // Dynamic inline variables set by components & plugins
  defined.add("--mdr-group-color");
  defined.add("--mdr-callout-color");

  const used = new Set();
  for (const m of workbenchCss.matchAll(/var\(\s*(--mdr-[a-z0-9-]+)/gi)) {
    used.add(m[1]);
  }

  const undefinedVars = [...used].filter((v) => !defined.has(v));
  assert.deepEqual(undefinedVars, []);
});
