import { createRequire } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";

const require = createRequire(import.meta.url);
const read = path => fs.readFileSync(new URL("../src/" + path, import.meta.url), "utf8");

function load(path, mocks = {}) {
  const { outputText } = ts.transpileModule(read(path), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
    },
  });
  const exports = {};
  new Function("require", "exports", outputText)(key => mocks[key] ?? require(key), exports);
  return exports;
}

test("both editions of offline notes keep their GIFs and strong text", () => {
  // Exercise the real markdown-it pipeline before DOMPurify (no DOM under node).
  const { renderMarkdownDocument } = load("core/markdown/renderer.ts", {
    dompurify: { sanitize: html => html },
    "./mathPlugin": load("core/markdown/mathPlugin.ts"),
  });
  for (const prefix of ["/assets/", "/src/assets/demos/"]) {
    const mocks = {};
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
      "v1.1.3/workspace-fold.gif",
    ]) {
      mocks["../assets/demos/" + file] = prefix + file;
    }
    for (const locale of ["zh-CN", "en-US"]) {
      for (const version of ["1.1.0", "1.1.1", "1.1.2", "1.1.3"]) {
        const path = "assets/release-notes/v" + version + "." + locale + ".md";
        mocks["../" + path + "?raw"] = read(path);
      }
    }
    const { getBundledReleaseNotes } = load("core/releaseNotes.ts", mocks);
    for (const locale of ["zh-CN", "en-US"]) {
      for (const version of ["1.1.0", "1.1.1"]) {
        const { content } = getBundledReleaseNotes(locale, version);
        const { html } = renderMarkdownDocument(content);
        const imgs = html.match(/<img\b[^>]+>/g);
        assert.equal(imgs.length, 2);
        assert.ok(imgs.every(img => img.includes('src="' + prefix) && !img.includes("data-raw-src")));
        assert.doesNotMatch(html, /\*\*/);
      }
    }
  }
  assert.match(renderMarkdownDocument("![local](../a.gif)").html, /data-raw-src="\.\.\/a.gif"/);
});

const { indexLines, tokenize, mapViewport, dragRatio, paintLine } = load("core/editor/minimapRenderer.ts");

test("minimap preserves spaces, Markdown spans, fences and code colors", () => {
  const text = "#  Hello **bold** *test* [label](url) `code`";
  const tokens = tokenize(text);
  assert.equal(tokens.map(t => t.text).join(""), text);
  for (const ink of ["marker", "heading", "strong", "emphasis", "link", "url", "string"])
    assert.ok(tokens.some(t => t.ink === ink), ink);
  const lines = indexLines('~~~js\n  const x = {"key": "value", n: 42}; // hello\n~~~\nend');
  assert.equal(lines[3].code, false);
  const code = tokenize(lines[1].line, lines[1].code);
  for (const ink of ["keyword", "property", "string", "number", "comment"])
    assert.ok(code.some(t => t.ink === ink), ink);
  const glyphs = [];
  paintLine({ canvas: { width: 200 }, fillText: (c, x) => glyphs.push([c, x]) },
    0, 2, tokenize("中 A\tB"), { text: "black" }, 4);
  assert.deepEqual(glyphs, [["中", 8], ["A", 19], ["B", 38]]);
});

test("minimap tracks short and long documents without compressing rows", () => {
  assert.equal(mapViewport(20, 400, 2, 6).y, 8);
  const mid = mapViewport(10000, 400, 4990, 5010);
  assert.equal(mid.first, 4950);
  assert.equal(mid.y, 160);
  assert.equal(mid.size, 80);
  assert.equal(mapViewport(10000, 400, 9980, 10000).first, 9900);
  assert.equal(dragRatio(mid.ratio, 160, mid.track, mid.size), 1);
  assert.equal(dragRatio(mid.ratio, -500, mid.track, mid.size), 0);
});

test("migrate once, preserve aliases, append, refocus, replace and remove independently", async () => {
  const legacy = "mdreader.workspaces.saved.v1";
  const current = "mdreader.workspaces.saved.v2";
  const data = new Map([[legacy, JSON.stringify([
    { id: "group", name: "Both", folders: [{ path: "C:/A" }, { path: "C:/B" }] },
    { id: "one", name: "My A", folders: [{ path: "c:\\A\\" }] },
  ])]]);
  globalThis.localStorage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
  const { useWorkspaceStore: { getState: get } } = load("stores/workspaceStore.ts", {
    "../core/layout/treeCollapse": load("core/layout/treeCollapse.ts"),
    "../core/platform/ipc": {
      getPathInfo: async path => ({ exists: path !== "missing", isDir: true, path, name: path }),
      readDirectoryEntries: async () => [], broadcastPrefsChanged: async () => {},
    },
  });
  assert.equal(JSON.parse(data.get(current)).length, 2);
  const [a, b] = get().savedWorkspaces;
  assert.equal(a.name, "My A");
  assert.equal(b.name, "B");
  await Promise.all([get().openSavedWorkspace(a.id), get().openSavedWorkspace(b.id)]);
  assert.equal(get().folders.length, 2);
  await get().toggleDirExpanded(a.path);
  await get().openSavedWorkspace(a.id);
  assert.equal(get().selectedPath, a.path);
  assert.ok(get().expandedDirs[a.path]);
  assert.equal(get().folders.length, 2);
  get().saveWorkspaceFolder("C:/A", "Alias");
  assert.equal(get().savedWorkspaces.length, 2);
  assert.equal(get().savedWorkspaces[0].name, "Alias");
  get().saveWorkspaceFolder("missing");
  await get().openSavedWorkspace(get().savedWorkspaces[0].id, "replace");
  assert.equal(get().folders.length, 2);
  await get().openSavedWorkspace(b.id, "replace");
  assert.equal(get().folders.length, 1);
  assert.ok(get().isWorkspaceOpen("c:/b/"));
  get().removeFolderFromWorkspace(b.path);
  assert.ok(get().isFolderSaved(b.path));
  for (const w of get().savedWorkspaces) get().deleteSavedWorkspace(w.id);
  get().reloadSavedWorkspaces();
  assert.deepEqual(get().savedWorkspaces, []);
  delete globalThis.localStorage;
});

test("window zoom is bounded independently of document font", () => {
  const { clampUiFontScale, UI_ZOOM_STEP } = load("core/layout/fontScale.ts");
  assert.deepEqual([0, 1 + UI_ZOOM_STEP, 3, NaN].map(clampUiFontScale), [0.6, 1.1, 2, 1]);
  assert.doesNotMatch(read("styles/workbench.css"), /--mdr-ui-font-scale/);
});
