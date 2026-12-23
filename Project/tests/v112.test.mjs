import { createRequire } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const require = createRequire(import.meta.url);
const readSrc = (path) =>
  fs.readFileSync(new URL("../src/" + path, import.meta.url), "utf8");

function loadTs(path, mocks = {}) {
  const { outputText } = ts.transpileModule(readSrc(path), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const exports = {};
  new Function("require", "exports", outputText)(
    (key) => mocks[key] ?? require(key),
    exports
  );
  return exports;
}

test("task lists render inline formatting once with accessible names and no raw markdown leakage", () => {
  const { renderMarkdownDocument } = loadTs("core/markdown/renderer.ts", {
    dompurify: { sanitize: (html) => html },
    "./mathPlugin": loadTs("core/markdown/mathPlugin.ts"),
  });

  const sample = [
    "- [ ] **更新说明动图修复**：打开 `v1.1.0` / `v1.1.1`，检查行内代码 `**`。",
    "- [x] **独立工作区管理器**：切换面板后，返回[验收清单](#check)。",
    "",
    "- [ ] 松散任务首段",
    "",
    "  松散任务第二段包含 `code` 与 **加粗**。",
    "",
    "  - [x] 嵌套子任务项",
  ].join("\n");

  const { html } = renderMarkdownDocument(sample);

  // Each item appears once, never duplicated by labelAfter
  assert.equal((html.match(/更新说明动图修复/g) ?? []).length, 2); // once in aria-label, once in visible <strong>
  assert.equal((html.match(/<strong>更新说明动图修复<\/strong>/g) ?? []).length, 1);
  assert.equal((html.match(/<strong>独立工作区管理器<\/strong>/g) ?? []).length, 1);
  assert.match(html, /<a href="#check">验收清单<\/a>/);
  assert.match(html, /<code>\*\*<\/code>/);

  // Strip <code>...</code> and aria-label="..." and verify no leaked raw ** syntax
  const withoutCodeAndAria = html
    .replace(/<code>[\s\S]*?<\/code>/g, "")
    .replace(/aria-label="[^"]*"/g, "");
  assert.doesNotMatch(withoutCodeAndAria, /\*\*/);
  assert.doesNotMatch(html, /class="task-list-item-label"/);

  // Checkboxes remain read-only with checked state and accessible aria-label
  assert.match(html, /<input class="task-list-item-checkbox" disabled="" type="checkbox" aria-label="[^"]*更新说明动图修复[^"]*">/);
  assert.match(html, /<input class="task-list-item-checkbox" checked="" disabled="" type="checkbox" aria-label="[^"]*独立工作区管理器[^"]*">/);
});

test("tables are wrapped in horizontal scroll container with short header & ID nowrap classes", () => {
  const { renderMarkdownDocument } = loadTs("core/markdown/renderer.ts", {
    dompurify: { sanitize: (html) => html },
    "./mathPlugin": loadTs("core/markdown/mathPlugin.ts"),
  });

  const tableMd = [
    "| 编号 | 需求模块 | 核心交付与已核对决策 |",
    "| :---: | :--- | :--- |",
    "| **#01** | **修复更新说明动图** | 这是一段非常长的核心交付描述文本，用于在窄窗口下自然换行而不是把编号列压成竖排。 |",
  ].join("\n");

  const { html } = renderMarkdownDocument(tableMd);
  assert.match(html, /<div class="mdr-table-wrap" data-source-line="0"><table>/);
  assert.match(html, /<\/table>\s*<\/div>/);
  assert.match(html, /<th[^>]*class="mdr-cell-nowrap"[^>]*>编号<\/th>/);
  assert.match(html, /<td[^>]*class="mdr-cell-nowrap"[^>]*><strong>#01<\/strong><\/td>/);
  // Long description cell must NOT get nowrap
  assert.doesNotMatch(html, /<td[^>]*class="mdr-cell-nowrap"[^>]*>这是一段非常长/);
});

test("activity bar order reconciles upgrades, deduplicates, filters flags, and reorders cleanly", () => {
  const { reconcileActivityBarOrder, reorderActivityBarIds } = loadTs(
    "core/layout/activityBarOrder.ts"
  );

  const enabled = ["explorer", "openDocuments", "outline", "workspaces", "git"];

  // Upgrade from older persisted order with duplicates, invalid & disabled entries
  const migrated = reconcileActivityBarOrder(
    ["git", "unknown", "marketplace", "explorer", "git", "workspaces"],
    enabled
  );
  assert.deepEqual(migrated, [
    "git",
    "explorer",
    "workspaces",
    "openDocuments",
    "outline",
  ]);

  // Forward drag: move index 0 ("explorer") to slot 3 (between outline and workspaces)
  assert.deepEqual(reorderActivityBarIds(enabled, "explorer", 3), [
    "openDocuments",
    "outline",
    "explorer",
    "workspaces",
    "git",
  ]);

  // Backward drag: move last ("git") to slot 0 (top)
  assert.deepEqual(reorderActivityBarIds(enabled, "git", 0), [
    "git",
    "explorer",
    "openDocuments",
    "outline",
    "workspaces",
  ]);

  // No-op drag to adjacent slot before/after self
  assert.deepEqual(reorderActivityBarIds(enabled, "outline", 2), enabled);
  assert.deepEqual(reorderActivityBarIds(enabled, "outline", 3), enabled);
});

test("dual-column diff overview isolates left red and right green spans accurately", () => {
  const { buildDiffOverviewMarkers } = loadTs("core/git/diffOverview.ts");

  const markers = buildDiffOverviewMarkers(
    [
      // Pure deletion at top
      {
        chunkIndex: 0,
        chunk: { fromA: 0, toA: 40, fromB: 0, toB: 0 },
        topPx: 0,
        heightPx: 60,
        leftSpan: { topPx: 0, heightPx: 60 },
        rightSpan: null,
        startLineA: 1,
        endLineA: 3,
        startLineB: 1,
        endLineB: 1,
      },
      // Pure addition in middle
      {
        chunkIndex: 1,
        chunk: { fromA: 100, toA: 100, fromB: 60, toB: 140 },
        topPx: 300,
        heightPx: 80,
        leftSpan: null,
        rightSpan: { topPx: 300, heightPx: 80 },
        startLineA: 10,
        endLineA: 10,
        startLineB: 10,
        endLineB: 14,
      },
      // Unequal replacement: short 1-line original replaced by long 10-line block
      {
        chunkIndex: 2,
        chunk: { fromA: 200, toA: 220, fromB: 200, toB: 450 },
        topPx: 600,
        heightPx: 200,
        leftSpan: { topPx: 600, heightPx: 20 },
        rightSpan: { topPx: 600, heightPx: 200 },
        startLineA: 25,
        endLineA: 25,
        startLineB: 28,
        endLineB: 37,
      },
    ],
    1000
  );

  // Pure deletion -> left only
  assert.ok(markers[0].leftRange);
  assert.equal(markers[0].rightRange, null);
  assert.equal(markers[0].leftRange.topPercent, 0);
  assert.equal(markers[0].leftRange.heightPercent, 6);

  // Pure addition -> right only
  assert.equal(markers[1].leftRange, null);
  assert.ok(markers[1].rightRange);
  assert.equal(markers[1].rightRange.topPercent, 30);
  assert.equal(markers[1].rightRange.heightPercent, 8);

  // Unequal replace -> left shorter (2%) than right (20%), both aligned at 60%
  assert.ok(markers[2].leftRange);
  assert.ok(markers[2].rightRange);
  assert.equal(markers[2].leftRange.topPercent, 60);
  assert.equal(markers[2].leftRange.heightPercent, 2);
  assert.equal(markers[2].rightRange.topPercent, 60);
  assert.equal(markers[2].rightRange.heightPercent, 20);
});

test("minimap wheel conversion handles pixel/line/page modes, boundaries, and direction changes", () => {
  const { normalizeWheelDeltaPx, computeMinimapWheelStep } = loadTs(
    "core/editor/minimapWheel.ts"
  );

  assert.equal(
    normalizeWheelDeltaPx({ deltaY: 120, deltaMode: 0, lineHeight: 22, pageHeight: 500 }),
    120
  );
  assert.equal(
    normalizeWheelDeltaPx({ deltaY: 3, deltaMode: 1, lineHeight: 22, pageHeight: 500 }),
    66
  );
  assert.equal(
    normalizeWheelDeltaPx({ deltaY: -1, deltaMode: 2, lineHeight: 22, pageHeight: 500 }),
    -500
  );

  // Short document: never consumed
  assert.equal(computeMinimapWheelStep(0, 0, 100, 0).consumed, false);

  // Top boundary scrolling up: not consumed; scrolling down: consumed
  assert.equal(computeMinimapWheelStep(0, 1000, -40, 0).consumed, false);
  const down = computeMinimapWheelStep(0, 1000, 40.5, 0);
  assert.equal(down.consumed, true);
  assert.equal(down.nextScrollTop, 40.5);

  // Preserves sub-pixel remainder in same direction, drops stale remainder on reversal
  const sameDir = computeMinimapWheelStep(40, 1000, 0.4, 0.5);
  assert.equal(sameDir.nextScrollTop, 40.9);
  const reverse = computeMinimapWheelStep(40, 1000, -10, 0.5);
  assert.equal(reverse.nextScrollTop, 30);

  // Bottom boundary scrolling down: not consumed
  assert.equal(computeMinimapWheelStep(1000, 1000, 40, 0).consumed, false);
});

test("CSS rules enforce hanging task-list indent, dual diff width clamp, and Git input inheritance", () => {
  const css = readSrc("styles/workbench.css");
  const printCss = readSrc("styles/print.css");

  // Task list item must be block with hanging indent, not flex column
  const taskMatch = css.match(/\.mdr-markdown-body \.task-list-item\s*\{[^}]+\}/);
  assert.ok(taskMatch, "task-list-item rule must exist");
  assert.doesNotMatch(taskMatch[0], /display:\s*flex/);
  assert.match(taskMatch[0], /padding-left:/);

  // Dual diff overview ruler width formula
  assert.match(css, /\.mdr-diff-overview-ruler\.is-dual\s*\{[^}]*clamp\(32px,\s*2\.65%,\s*66px\)/);

  // Git commit input inherits font from panel body
  const inputMatch = css.match(/\.mdr-git-commit-input\s*\{[^}]+\}/);
  assert.ok(inputMatch, "git-commit-input rule must exist");
  assert.match(inputMatch[0], /font-family:\s*inherit/);
  assert.match(inputMatch[0], /font-size:\s*inherit/);
  assert.match(inputMatch[0], /font-weight:\s*inherit/);
  assert.match(inputMatch[0], /line-height:\s*inherit/);

  // Print CSS allows table cell wrapping to prevent right-side clipping
  assert.match(printCss, /\.mdr-markdown-body \.mdr-table-wrap/);
  assert.match(printCss, /white-space:\s*normal\s*!important/);
});

test("v1.1.2 bilingual release notes resolve all offline real-app assets and READMEs match v1.1.2 rules", () => {
  const { renderMarkdownDocument } = loadTs("core/markdown/renderer.ts", {
    dompurify: { sanitize: (html) => html },
    "./mathPlugin": loadTs("core/markdown/mathPlugin.ts"),
  });

  const v112Files = [
    "v1.1.2/tasklist-table-before-after.png",
    "v1.1.2/reader-width-toggle.gif",
    "v1.1.2/activity-bar-panels-reorder.gif",
    "v1.1.2/diff-dual-overview.gif",
    "v1.1.2/minimap-wheel-sync.gif",
    "v1.1.2/git-commit-before-after.png",
    "v1.1.2/readme-preview.png",
  ];
  const mocks = {};
  for (const file of [
    "04-workspace-manager-resize.gif",
    "05-editor-diff-and-settings.gif",
    ...v112Files,
  ]) {
    const absPath = new URL("../src/assets/demos/" + file, import.meta.url);
    const stat = fs.statSync(absPath);
    assert.ok(stat.size > 1024, `Asset ${file} must be non-empty (${stat.size} bytes)`);
    mocks["../assets/demos/" + file] = "/assets/" + file;
  }
  mocks["../assets/demos/v1.1.3/workspace-fold.gif"] = "/assets/v1.1.3/workspace-fold.gif";
  for (const locale of ["zh-CN", "en-US"]) {
    for (const version of ["1.1.0", "1.1.1", "1.1.2", "1.1.3"]) {
      const p = `assets/release-notes/v${version}.${locale}.md`;
      mocks["../" + p + "?raw"] = readSrc(p);
    }
  }

  const { RELEASE_NOTES_VERSION, getBundledReleaseNotes } = loadTs(
    "core/releaseNotes.ts",
    mocks
  );
  // v1.1.3 superseded the default release-notes version; history stays bundled
  assert.equal(RELEASE_NOTES_VERSION, "1.1.3");

  for (const locale of ["zh-CN", "en-US"]) {
    const { title, content } = getBundledReleaseNotes(locale, "1.1.2");
    assert.match(title, /1\.1\.2/);
    assert.doesNotMatch(content, /__V112_/);
    const { html } = renderMarkdownDocument(content);
    const imgs = html.match(/<img\b[^>]+>/g) ?? [];
    assert.equal(imgs.length, v112Files.length);
    for (const img of imgs) {
      assert.match(img, /src="\/assets\/v1\.1\.2\//);
      assert.doesNotMatch(img, /data-raw-src=/);
      assert.match(img, /alt="[^"]+"/);
    }
  }

  // README.md and README.en.md checks (Section 6)
  const readmeZh = fs.readFileSync(new URL("../../README.md", import.meta.url), "utf8");
  const readmeEn = fs.readFileSync(new URL("../../README.en.md", import.meta.url), "utf8");

  const dynamicBadge =
    "https://img.shields.io/github/v/release/See-YouL/MDReader?label=version&color=005fb8&style=flat-square";
  assert.ok(readmeZh.includes(dynamicBadge), "README.md must use dynamic Latest Release badge");
  assert.ok(readmeEn.includes(dynamicBadge), "README.en.md must use dynamic Latest Release badge");
  assert.doesNotMatch(readmeZh, /\/releases\/tag\/v1\.1\.0/);
  assert.doesNotMatch(readmeEn, /\/releases\/tag\/v1\.1\.0/);
  assert.ok(readmeZh.includes("[立即下载](https://github.com/See-YouL/MDReader/releases/latest)"));
  assert.ok(readmeEn.includes("[Download](https://github.com/See-YouL/MDReader/releases/latest)"));
  assert.doesNotMatch(readmeZh, /常用快捷键/);
  assert.doesNotMatch(readmeEn, /Keyboard Shortcuts/);

  for (const asset of [
    "hero-workbench-dark-light.png",
    "01-cross-project-reading.gif",
    "02-auto-project-grouping.gif",
    "03-vscode-one-click.gif",
    "04-workspace-manager-resize.gif",
    "05-editor-diff-and-settings.gif",
  ]) {
    assert.ok(readmeZh.includes(`Assets/demos/${asset}`), `README.md missing ${asset}`);
    assert.ok(readmeEn.includes(`Assets/demos/${asset}`), `README.en.md missing ${asset}`);
    const stat = fs.statSync(new URL(`../../Assets/demos/${asset}`, import.meta.url));
    assert.ok(stat.size > 1024, `Assets/demos/${asset} must be non-empty`);
  }
});
