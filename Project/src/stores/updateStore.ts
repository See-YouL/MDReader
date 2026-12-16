import { create } from "zustand";
import { checkForUpdates, claimUpdateStartup, type UpdateCheckResult } from "../core/platform/ipc";
import { useSettingsStore } from "./settingsStore";
import { usePluginStore } from "./pluginStore";

interface UpdateState {
  checking: boolean;
  result: UpdateCheckResult | null;
  error: string | null;
  notify: boolean;
}

export const useUpdateStore = create<UpdateState>(() => ({
  checking: false, result: null, error: null, notify: false,
}));

let scheduled = false;
let cancelled = false;
let timer: ReturnType<typeof setTimeout> | undefined;
let pending: Promise<void> | undefined;
let manual = false;

function cancelStartup() {
  cancelled = true;
  clearTimeout(timer);
  useUpdateStore.setState({ notify: false });
}

// The timer belongs to the webview, independent of React StrictMode remounts.
export function scheduleUpdates() {
  if (scheduled) return;
  scheduled = true;
  useSettingsStore.subscribe((state, prev) => {
    if (prev.autoCheckUpdates && !state.autoCheckUpdates) cancelStartup();
  });
  if (!useSettingsStore.getState().autoCheckUpdates) cancelStartup();
  void claimUpdateStartup().then((first) => {
    if (!first || cancelled) return;
    timer = setTimeout(() => {
      if (!cancelled && useSettingsStore.getState().autoCheckUpdates) void runCheck(false);
    }, 4000);
  }).catch(() => {});
}

export function runCheck(fromUser = true): Promise<void> {
  if (fromUser) {
    cancelStartup();
    manual = true;
  }
  if (pending) return pending;
  useUpdateStore.setState({ checking: true, error: null, result: null, notify: false });
  pending = checkForUpdates(usePluginStore.getState().proxyUrl)
    .then((result) => {
      const prefs = useSettingsStore.getState();
      prefs.saveUpdateSettings({ lastUpdateCheckAt: Date.now() });
      useUpdateStore.setState({
        result,
        notify: !manual && !cancelled && prefs.autoCheckUpdates && result.hasUpdate
          && result.latestVersion !== prefs.ignoredUpdateVersion,
      });
    })
    .catch((error) => {
      if (manual) useUpdateStore.setState({ error: String(error) });
    })
    .finally(() => {
      manual = false;
      pending = undefined;
      useUpdateStore.setState({ checking: false });
    });
  return pending;
}
