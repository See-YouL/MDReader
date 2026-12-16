// Run with node --test tests/titlebar.test.mjs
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

test("resolveActiveWorkspaceDisplay follows workspace, group projectRoot, parent dir, and MDReader fallback", () => {
  const { resolveActiveWorkspaceDisplay } = loadTs("../src/core/titlebar/quickOpen.ts");

  assert.deepEqual(
    resolveActiveWorkspaceDisplay({
      activeTab: {
        filePath: "C:\\Work\\MDReader\\Docs\\guide.md",
        groupId: null,
        title: "guide.md",
      },
      groups: [],
      workspaceRoot: "C:\\Work\\MDReader",
      workspaceName: "MDReader",
    }),
    { name: "MDReader", path: "C:\\Work\\MDReader" }
  );

  assert.deepEqual(
    resolveActiveWorkspaceDisplay({
      activeTab: {
        filePath: "D:\\Projects\\Firmware\\src\\README.md",
        groupId: "g1",
        title: "README.md",
      },
      groups: [{ id: "g1", name: "Firmware", projectRoot: "D:\\Projects\\Firmware" }],
      workspaceRoot: "C:\\Work\\MDReader",
      workspaceName: "MDReader",
    }),
    { name: "Firmware", path: "D:\\Projects\\Firmware" }
  );

  assert.deepEqual(
    resolveActiveWorkspaceDisplay({
      activeTab: {
        filePath: "E:\\Notes\\2026\\memo.md",
        groupId: null,
        title: "memo.md",
      },
      groups: [],
      workspaceRoot: null,
      workspaceName: null,
    }),
    { name: "2026", path: "E:\\Notes\\2026" }
  );

  assert.deepEqual(
    resolveActiveWorkspaceDisplay({
      activeTab: null,
      groups: [],
      workspaceRoot: null,
      workspaceName: null,
    }),
    { name: "MDReader", path: null }
  );
});

test("buildQuickOpenCandidates matches document name, path, and workspace name without duplicating open tabs", () => {
  const { buildQuickOpenCandidates } = loadTs("../src/core/titlebar/quickOpen.ts");

  const tabs = [
    {
      id: "t1",
      kind: "markdown",
      title: "README.md",
      customTitle: null,
      filePath: "C:\\Work\\MDReader\\README.md",
      normalizedKey: "c:\\work\\mdreader\\readme.md",
      groupId: null,
    },
    {
      id: "t2",
      kind: "markdown",
      title: "design.md",
      customTitle: "架构草稿",
      filePath: "D:\\OtherProj\\design.md",
      normalizedKey: "d:\\otherproj\\design.md",
      groupId: "g-other",
    },
  ];
  const groups = [{ id: "g-other", name: "OtherProj", projectRoot: "D:\\OtherProj" }];
  const workspaceFiles = [
    {
      name: "README.md",
      path: "C:\\Work\\MDReader\\README.md",
      relativePath: "README.md",
      normalizedKey: "c:\\work\\mdreader\\readme.md",
    },
    {
      name: "07-plan.md",
      path: "C:\\Work\\MDReader\\Plan\\07-plan.md",
      relativePath: "Plan/07-plan.md",
      normalizedKey: "c:\\work\\mdreader\\plan\\07-plan.md",
    },
  ];

  const all = buildQuickOpenCandidates({
    query: "",
    tabs,
    groups,
    workspaceFiles,
    workspaceRoot: "C:\\Work\\MDReader",
    workspaceName: "MDReader",
  });
  // README.md is open so it should not appear twice
  assert.equal(all.length, 3);
  assert.equal(all[0].kind, "tab");

  const byWorkspace = buildQuickOpenCandidates({
    query: "otherproj",
    tabs,
    groups,
    workspaceFiles,
    workspaceRoot: "C:\\Work\\MDReader",
    workspaceName: "MDReader",
  });
  assert.equal(byWorkspace.length, 1);
  assert.equal(byWorkspace[0].tabId, "t2");

  const byDoc = buildQuickOpenCandidates({
    query: "07-plan",
    tabs,
    groups,
    workspaceFiles,
    workspaceRoot: "C:\\Work\\MDReader",
    workspaceName: "MDReader",
  });
  assert.equal(byDoc.length, 1);
  assert.equal(byDoc[0].kind, "workspace-file");
  assert.equal(byDoc[0].filePath, "C:\\Work\\MDReader\\Plan\\07-plan.md");
});

test("adaptVSCodeThemeToCssVars unifies titlebar colors for builtin and third-party VSIX themes", () => {
  const wcagDark = require("../src/core/theme/builtins/wcag-dark.json");
  const wcagLight = require("../src/core/theme/builtins/wcag-light.json");
  const { adaptVSCodeThemeToCssVars } = loadTs("../src/core/theme/vscodeThemeAdapter.ts", {
    "./builtins/wcag-dark.json": { default: wcagDark },
    "./builtins/wcag-light.json": { default: wcagLight },
  });

  const darkVars = adaptVSCodeThemeToCssVars(wcagDark).cssVars;
  assert.equal(darkVars["--mdr-ui-titlebar-bg"], darkVars["--mdr-ui-activity-bg"]);
  assert.equal(darkVars["--mdr-ui-titlebar-bg"], darkVars["--mdr-ui-tabbar-bg"]);

  const lightVars = adaptVSCodeThemeToCssVars(wcagLight).cssVars;
  assert.equal(lightVars["--mdr-ui-titlebar-bg"], lightVars["--mdr-ui-activity-bg"]);
  assert.equal(lightVars["--mdr-ui-titlebar-bg"], lightVars["--mdr-ui-tabbar-bg"]);

  // Third-party pure-black VSIX theme without explicit titleBar.activeBackground falls back to its own activityBar.background
  const thirdParty = adaptVSCodeThemeToCssVars({
    name: "Pure Black",
    type: "dark",
    colors: {
      "editor.background": "#000000",
      "activityBar.background": "#050505",
      "editorGroupHeader.tabsBackground": "#050505",
    },
  }).cssVars;
  assert.equal(thirdParty["--mdr-ui-titlebar-bg"], "#050505");
  assert.equal(thirdParty["--mdr-ui-titlebar-inactive-bg"], "#050505");
});
