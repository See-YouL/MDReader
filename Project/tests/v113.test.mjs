import { createRequire } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import { create } from "zustand";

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

const tree = () => loadTs("core/layout/treeCollapse.ts");

test("subtree prefix matching normalizes case and separators without false positives", () => {
  const { subtreeKeysOf, isInSubtree } = tree();
  const expandedDirs = {
    "D:/Docs": true,
    "D:\\Docs\\A": true,
    "d:/docs/a/src": true,
    "D:/DocsArchive": true,
    "D:/Docs2/lib": true,
    "D:/Other": true,
  };

  assert.deepEqual(
    subtreeKeysOf("d:\\docs\\", expandedDirs).sort(),
    ["D:/Docs", "D:\\Docs\\A", "d:/docs/a/src"].sort()
  );
  assert.equal(isInSubtree("D:/Docs", "d:/docs/A/src"), true);
  assert.equal(isInSubtree("D:/Docs", "D:/DocsArchive"), false);
  assert.equal(isInSubtree("D:/Docs", "D:/Docs2/lib"), false);
  assert.equal(isInSubtree("D:/Docs", "D:/Doc"), false);
  assert.deepEqual(subtreeKeysOf("", expandedDirs), []);

  // Same directory name under a different parent must not be matched.
  assert.equal(isInSubtree("A/src", "A/lib/src"), false);
  assert.equal(isInSubtree("A/lib/src", "A/lib/src/deep"), true);
});

test("collapseSubtree only removes the target subtree and keeps siblings", () => {
  const { collapseSubtree } = tree();
  const expandedDirs = {
    "D:/Docs": true,
    "D:/Docs/Guide": true,
    "D:/Docs/Guide/Deep": true,
    "D:/Code": true,
    "D:/Code/src": true,
  };

  const collapsed = collapseSubtree(expandedDirs, "D:/Docs");
  assert.deepEqual(collapsed, { "D:/Code": true, "D:/Code/src": true });
  // Input is never mutated
  assert.equal(expandedDirs["D:/Docs"], true);
  // Keys are removed rather than set to false, matching refreshDirectory semantics
  assert.equal("D:/Docs/Guide" in collapsed, false);

  // Unknown root leaves state untouched
  assert.deepEqual(collapseSubtree(expandedDirs, "D:/Missing"), expandedDirs);
});

test("expandTopLevel expands the root and its direct children only", () => {
  const { expandTopLevel } = tree();
  const dirs = [
    "D:/Docs/Guide",
    "D:/Docs/Reference",
    "D:/Docs/Guide/Deep",
    "D:/DocsArchive/Old",
  ];

  assert.deepEqual(expandTopLevel("D:/Docs", dirs), {
    "D:/Docs": true,
    "D:/Docs/Guide": true,
    "D:/Docs/Reference": true,
  });
  // Nested directory name under another parent is ignored
  assert.deepEqual(expandTopLevel("A/src", ["A/lib/src", "A/src/app"]), {
    "A/src": true,
    "A/src/app": true,
  });
  assert.deepEqual(expandTopLevel(""), {});
});

test("isSubtreeCollapsed detects closed roots and fully folded subtrees", () => {
  const { isSubtreeCollapsed } = tree();
  assert.equal(isSubtreeCollapsed("D:/Docs", {}), true);
  assert.equal(isSubtreeCollapsed("D:/Docs", { "D:/Docs": false }), true);
  assert.equal(isSubtreeCollapsed("D:/Docs", { "D:/Docs": true }), true);
  assert.equal(
    isSubtreeCollapsed("D:/Docs", { "D:/Docs": true, "D:/Docs/Guide": true }),
    false
  );
  assert.equal(
    isSubtreeCollapsed("D:/Docs", { "D:/Docs": true, "D:/DocsArchive": true }),
    true
  );
});

function createWorkspaceStore({ readDirectoryEntries } = {}) {
  const ipc = {
    broadcastPrefsChanged: async () => {},
    createDirectoryEntry: async () => ({}),
    createFileEntry: async () => ({}),
    deleteFsEntryToTrash: async () => {},
    getPathInfo: async (path) => ({ path, name: path, exists: true, isDir: true }),
    readDirectoryEntries:
      readDirectoryEntries ?? (async () => []),
    renameFsEntry: async (path, name) => ({ path, name }),
  };
  const storage = {
    getItem: () => null,
    setItem: () => {},
    removeItem: () => {},
  };
  const code = readSrc("stores/workspaceStore.ts");
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  });
  const exports = {};
  new Function(
    "require",
    "exports",
    "localStorage",
    "window",
    "crypto",
    outputText
  )(
    (key) => {
      if (key === "zustand") return { create };
      if (key === "../core/platform/ipc") return ipc;
      const layout = tree();
      return new Proxy(layout, {
        get: (target, prop) =>
          prop === "collapseSubtree" || prop === "expandTopLevel"
            ? target[prop]
            : target[prop],
      });
    },
    exports,
    storage,
    undefined,
    { randomUUID: () => "uuid" }
  );
  const store = exports.useWorkspaceStore;
  store.setState({
    folders: [
      { id: "f1", path: "D:/Docs", name: "Docs" },
      { id: "f2", path: "D:/Code", name: "Code" },
    ],
    entriesByDir: {
      "D:/Docs": [
        { path: "D:/Docs/Guide", name: "Guide", isDir: true },
        { path: "D:/Docs/README.md", name: "README.md", isDir: false },
      ],
      "D:/Code": [{ path: "D:/Code/src", name: "src", isDir: true }],
    },
    expandedDirs: {
      "D:/Docs": true,
      "D:/Docs/Guide": true,
      "D:/Docs/Guide/Deep": true,
      "D:/Code": true,
      "D:/Code/src": true,
    },
    selectedPath: "D:/Docs/Guide/Deep",
    error: null,
  });
  return store;
}

test("store collapseWorkspaceSubtree keeps sibling workspaces and the selection", () => {
  const store = createWorkspaceStore();
  store.getState().collapseWorkspaceSubtree("D:/Docs");

  const state = store.getState();
  assert.deepEqual(state.expandedDirs, { "D:/Code": true, "D:/Code/src": true });
  assert.equal(state.selectedPath, "D:/Docs/Guide/Deep");
  // Cached listings survive so re-expanding needs no disk read
  assert.ok(state.entriesByDir["D:/Docs"]);
  assert.ok(state.entriesByDir["D:/Code"]);
});

test("store expandWorkspaceTopLevel restores one level without reopening siblings", async () => {
  const calls = [];
  const store = createWorkspaceStore({
    readDirectoryEntries: async (path) => {
      calls.push(path);
      return [
        { path: `${path}/Guide`, name: "Guide", isDir: true },
        { path: `${path}/Guide/Deep`, name: "Deep", isDir: true },
        { path: `${path}/README.md`, name: "README.md", isDir: false },
      ];
    },
  });
  store.setState({ expandedDirs: { "D:/Code": true } });
  await store.getState().expandWorkspaceTopLevel("D:/Docs");

  assert.deepEqual(store.getState().expandedDirs, {
    "D:/Code": true,
    "D:/Docs": true,
    "D:/Docs/Guide": true,
  });
  assert.deepEqual(calls, []);

  // A root without a cached listing is read from disk once.
  store.setState({ entriesByDir: {}, expandedDirs: { "D:/Code": true } });
  await store.getState().expandWorkspaceTopLevel("D:/Docs");
  assert.deepEqual(calls, ["D:/Docs"]);
  assert.equal(store.getState().entriesByDir["D:/Docs"].length, 3);
});

test("store expandWorkspaceTopLevel reports unreadable roots through error", async () => {
  const store = createWorkspaceStore({
    readDirectoryEntries: async () => {
      throw new Error("拒绝访问");
    },
  });
  store.setState({ entriesByDir: {}, expandedDirs: {} });
  await store.getState().expandWorkspaceTopLevel("D:/Docs");
  assert.equal(store.getState().error, "拒绝访问");
  assert.deepEqual(store.getState().expandedDirs, { "D:/Docs": true });
});

test("store collapseAllWorkspaces clears every workspace and the selection", () => {
  const store = createWorkspaceStore();
  store.getState().collapseAllWorkspaces();
  assert.deepEqual(store.getState().expandedDirs, {});
  assert.equal(store.getState().selectedPath, null);
  // Listings are retained for fast re-expansion
  assert.ok(store.getState().entriesByDir["D:/Docs"]);
});

test("i18n bundles expose the three new workspace fold keys in both locales", () => {
  const { zhCN } = loadTs("core/i18n/zh-CN.ts");
  const { enUS } = loadTs("core/i18n/en-US.ts");
  assert.equal(zhCN.explorer.collapseWorkspace, "折叠此工作区");
  assert.equal(zhCN.explorer.expandWorkspace, "展开此工作区");
  assert.equal(zhCN.explorer.collapseAllHint, "折叠所有工作区");
  assert.equal(enUS.explorer.collapseWorkspace, "Collapse This Workspace");
  assert.equal(enUS.explorer.expandWorkspace, "Expand This Workspace");
  assert.equal(enUS.explorer.collapseAllHint, "Collapse All Workspaces");
});

test("ExplorerPanel renders the per-workspace fold button wired to the store actions", () => {
  const source = readSrc("features/explorer/ExplorerPanel.tsx");
  assert.ok(source.length > 0);
  assert.match(source, /mdr-multiroot-fold/);
  assert.match(source, /ChevronsUpDown/);
  assert.match(source, /ChevronsDownUp/);
  assert.match(source, /collapseWorkspaceSubtree/);
  assert.match(source, /expandWorkspaceTopLevel/);
  assert.match(source, /collapseAllWorkspaces/);
  assert.match(source, /aria-expanded=\{!subtreeCollapsed\}/);
  assert.match(source, /e\.stopPropagation\(\)/);
  assert.match(source, /isSubtreeCollapsed\(/);
  // The row-level toggle must live inside a root row so it can stop propagation
  const rowStart = source.indexOf('"mdr-tree-row mdr-multiroot-header"');
  const foldButton = source.indexOf("className={`mdr-mini-btn mdr-multiroot-fold");
  assert.ok(rowStart > -1 && foldButton > rowStart);

  const css = fs.readFileSync(
    new URL("../src/styles/workbench.css", import.meta.url),
    "utf8"
  );
  assert.match(css, /\.mdr-multiroot-header:hover \.mdr-multiroot-fold/);
  assert.match(css, /\.mdr-multiroot-fold:focus-visible/);
  assert.match(css, /\.mdr-multiroot-fold\.is-folded/);
});

test("v1.1.3 bilingual release notes resolve the fold demo and READMEs mention per-workspace folding", () => {
  const { renderMarkdownDocument } = loadTs("core/markdown/renderer.ts", {
    dompurify: { sanitize: (html) => html },
    "./mathPlugin": loadTs("core/markdown/mathPlugin.ts"),
  });

  const demoPath = new URL("../src/assets/demos/v1.1.3/workspace-fold.gif", import.meta.url);
  assert.ok(fs.statSync(demoPath).size > 1024, "v1.1.3 fold demo must be non-empty");
  const mocks = { "../assets/demos/v1.1.3/workspace-fold.gif": "/assets/v1.1.3/workspace-fold.gif" };
  // Older versions keep importing their original demo media; stub them out.
  for (const file of [
    "04-workspace-manager-resize.gif",
    "05-editor-diff-and-settings.gif",
    "v1.1.2/tasklist-table-before-after.png",
    "v1.1.2/reader-width-toggle.gif",
    "v1.1.2/activity-bar-panels-reorder.gif",
    "v1.1.2/diff-dual-overview.gif",
    "v1.1.2/minimap-wheel-sync.gif",
    "v1.1.2/git-commit-before-after.png",
    "v1.1.2/readme-preview.png",
  ]) {
    mocks["../assets/demos/" + file] = "/assets/" + file;
  }
  for (const locale of ["zh-CN", "en-US"]) {
    for (const version of ["1.1.0", "1.1.1", "1.1.2", "1.1.3"]) {
      const p = `assets/release-notes/v${version}.${locale}.md`;
      mocks["../" + p + "?raw"] = readSrc(p);
    }
  }
  const { RELEASE_NOTES_VERSION, getBundledReleaseNotes } = loadTs("core/releaseNotes.ts", mocks);
  assert.equal(RELEASE_NOTES_VERSION, "1.1.3");

  for (const locale of ["zh-CN", "en-US"]) {
    const { title, content } = getBundledReleaseNotes(locale);
    assert.match(title, /1\.1\.3/);
    assert.doesNotMatch(content, /__V1\d\d_/);
    const { html } = renderMarkdownDocument(content);
    const imgs = html.match(/<img\b[^>]+>/g) ?? [];
    assert.ok(imgs.length >= 1);
    for (const img of imgs) {
      assert.match(img, /src="\/assets\/v1\.1\.3\/workspace-fold\.gif"/);
      assert.match(img, /alt="[^"]+"/);
    }
  }

  const readmeZh = fs.readFileSync(new URL("../../README.md", import.meta.url), "utf8");
  const readmeEn = fs.readFileSync(new URL("../../README.en.md", import.meta.url), "utf8");
  assert.match(readmeZh, /折叠此工作区/);
  assert.ok(readmeZh.includes("Assets/demos/06-workspace-fold.gif"));
  assert.match(readmeEn, /Collapse This Workspace/);
  assert.ok(readmeEn.includes("Assets/demos/06-workspace-fold.gif"));
  assert.ok(readmeZh.includes("https://github.com/See-YouL/MDReader/releases/latest"));
  assert.ok(readmeEn.includes("https://github.com/See-YouL/MDReader/releases/latest"));
});
