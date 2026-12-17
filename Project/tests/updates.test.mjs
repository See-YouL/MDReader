// Run with node --test tests/updates.test.mjs. Use the production stores with a fake IPC boundary.
import { createRequire } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import { create } from "zustand";

function load(name, imports) {
  const code = fs.readFileSync(new URL("../src/stores/" + name + ".ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("require", "exports", "localStorage", outputText)(
    key => key === "zustand" ? { create } : imports[key], exports, imports.storage
  );
  return exports;
}

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const data = new Map();
  let claimed = false, calls = 0, resolve, reject;
  const boot = (restart = true) => {
    if (restart) claimed = false;
    const settings = load("settingsStore", {
      storage: { getItem: key => data.get(key), setItem: (k, v) => data.set(k, v) },
      "../core/theme/themeEngine": { themeEngine: { resolveTheme: () => ({}) } },
      "../core/platform/ipc": { setWindowZoom: async () => {} },
      "../core/layout/fontScale": {
        DOC_FONT_SIZE_DEFAULT: 15,
        DOC_FONT_SIZE_STEP: 1,
        UI_ZOOM_DEFAULT: 1,
        UI_ZOOM_STEP: 0.1,
        clampDocFontSize: n => n,
        clampUiFontScale: n => n,
        applyFontScaleToDocument: () => {},
      },
    });
    const updates = load("updateStore", {
      "./settingsStore": settings,
      "./pluginStore": { usePluginStore: { getState: () => ({}) } },
      "../core/platform/ipc": {
        claimUpdateStartup: async () => {
          const first = !claimed;
          claimed = true;
          return first;
        },
        checkForUpdates: () => {
          calls++;
          return new Promise((ok, fail) => { resolve = ok; reject = fail; });
        },
      },
    });
    updates.scheduleUpdates();
    updates.scheduleUpdates();
    return { ...updates, prefs: settings.useSettingsStore.getState, state: updates.useUpdateStore.getState };
  };
  return {
    boot, calls: () => calls,
    tick: async (ms = 4000) => { await Promise.resolve(); t.mock.timers.tick(ms); },
    finish: async (version = "1.0.2") => {
      if (version) resolve({ latestVersion: version, hasUpdate: true });
      else reject("无法连接 GitHub");
      await new Promise(done => setImmediate(done));
    },
  };
}

test("one check after four seconds per process, including same-day restarts", async t => {
  const f = setup(t);
  const app = f.boot();
  await f.tick(3999);
  assert.equal(f.calls(), 0);
  await f.tick(1);
  await f.finish();
  assert.equal(app.state().notify, true);
  app.prefs().saveUpdateSettings({ ignoredUpdateVersion: "1.0.2" });
  f.boot(false);
  await f.tick();
  assert.equal(f.calls(), 1);
  const next = f.boot();
  await f.tick();
  await f.finish();
  assert.equal(next.state().notify, false);
  assert.ok(next.prefs().lastUpdateCheckAt);
  const manual = next.runCheck();
  await f.finish();
  await manual;
  assert.equal(next.state().result.latestVersion, "1.0.2");
  const newer = f.boot();
  await f.tick();
  await f.finish("1.0.3");
  assert.equal(newer.state().notify, true);
});

test("manual checks cancel the timer and share active requests", async t => {
  const f = setup(t);
  const app = f.boot();
  await f.tick(50);
  const p = app.runCheck();
  await f.finish();
  await p;
  await f.tick();
  assert.equal(f.calls(), 1);
  const next = f.boot();
  await f.tick();
  const shared = next.runCheck();
  assert.equal(shared, next.runCheck());
  await f.finish();
  await shared;
  assert.equal(f.calls(), 2);
  assert.equal(next.state().notify, false);
  assert.ok(next.state().result);
});

test("disable suppresses pending reminders, persists, and allows manual errors", async t => {
  const f = setup(t);
  const app = f.boot();
  await f.tick();
  app.prefs().saveUpdateSettings({ autoCheckUpdates: false });
  await f.finish();
  assert.equal(app.state().notify, false);
  const next = f.boot();
  await f.tick();
  next.prefs().saveUpdateSettings({ autoCheckUpdates: true });
  await f.tick();
  assert.equal(f.calls(), 1);
  const last = next.prefs().lastUpdateCheckAt;
  const p = next.runCheck();
  await f.finish(null);
  await p;
  assert.equal(next.state().error, "无法连接 GitHub");
  assert.equal(next.prefs().lastUpdateCheckAt, last);
  const offline = f.boot();
  await f.tick();
  await f.finish(null);
  assert.equal(offline.state().error, null);
  assert.equal(offline.state().notify, false);
});

test("settings render the current version, escaped notes and only a verified download", () => {
  const code = fs.readFileSync(new URL("../src/components/UpdateCard.tsx", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(code, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  });
  const require = createRequire(import.meta.url);
  const exports = {};
  const result = {
    latestVersion: "1.0.2", hasUpdate: true, releaseNotes: "<b>Release</b>",
    publishedAt: "2026-12-17T00:00:00Z", arch: "x64",
  };
  const imports = {
    "../stores/updateStore": { useUpdateStore: () => ({ result }) },
    "../stores/settingsStore": { useSettingsStore: () => ({ autoCheckUpdates: true }) },
    "../core/platform/ipc": {},
    "../../package.json": require("../package.json"),
  };
  new Function("exports", "require", outputText)(exports, key => imports[key] ?? require(key));
  for (const [kind, label] of [["msi", "MSI"], ["nsis", "EXE"], ["unknown", null], ["msi", null]]) {
    result.installerType = kind;
    result.recommendedDownloadUrl = label ? "https://github.com/See-YouL/MDReader/releases/download/v1.0.2/test" : null;
    const html = renderToStaticMarkup(exports.UpdateCard());
    assert.ok(html.includes("MDReader v" + require("../package.json").version));
    assert.ok(html.includes("查看 GitHub 发布页"));
    assert.ok(html.includes("&lt;b&gt;Release&lt;/b&gt;"));
    if (label) assert.ok(html.includes("下载 " + label + " 安装包"));
    else assert.doesNotMatch(html, /下载 (EXE|MSI) 安装包/);
  }
});
