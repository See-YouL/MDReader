import { create } from "zustand";
import {
  ENABLE_MARKETPLACE_UI,
  ENABLE_SIDEBAR_SEARCH_UI,
} from "../core/config/featureFlags";
import type { PingResponse, RuntimeInfo } from "../core/platform/ipc";

export type ActivityViewId = "workspaces" | "explorer" | "search" | "git" | "marketplace";

function normalizeActivityView(view: ActivityViewId): ActivityViewId {
  if (view === "marketplace" && !ENABLE_MARKETPLACE_UI) return "explorer";
  if (view === "search" && !ENABLE_SIDEBAR_SEARCH_UI) return "explorer";
  return view;
}

export const SIDEBAR_MIN_WIDTH = 200;
export const SIDEBAR_MAX_WIDTH = 520;
export const SIDEBAR_DEFAULT_WIDTH = 276;

interface WorkbenchState {
  activeView: ActivityViewId;
  sidebarVisible: boolean;
  sidebarWidth: number;
  runtimeInfo: RuntimeInfo | null;
  lastPing: PingResponse | null;
  ipcError: string | null;
  ipcLoading: boolean;

  selectActivityView: (view: ActivityViewId) => void;
  toggleSidebar: () => void;
  setSidebarVisible: (visible: boolean) => void;
  setSidebarWidth: (width: number) => void;
  setIpcLoading: (loading: boolean) => void;
  setRuntimeInfo: (info: RuntimeInfo | null) => void;
  setLastPing: (ping: PingResponse | null) => void;
  setIpcError: (error: string | null) => void;
}

export const useWorkbenchStore = create<WorkbenchState>((set) => ({
  activeView: "explorer",
  sidebarVisible: true,
  sidebarWidth: SIDEBAR_DEFAULT_WIDTH,
  runtimeInfo: null,
  lastPing: null,
  ipcError: null,
  ipcLoading: false,

  selectActivityView: (view) =>
    set((state) => {
      const normalized = normalizeActivityView(view);
      if (state.activeView === normalized && state.sidebarVisible) {
        return { sidebarVisible: false };
      }
      return { activeView: normalized, sidebarVisible: true };
    }),

  toggleSidebar: () =>
    set((state) => ({ sidebarVisible: !state.sidebarVisible })),

  setSidebarVisible: (visible) => set({ sidebarVisible: visible }),

  setSidebarWidth: (width) =>
    set({
      sidebarWidth: Math.min(
        SIDEBAR_MAX_WIDTH,
        Math.max(SIDEBAR_MIN_WIDTH, Math.round(width))
      ),
    }),

  setIpcLoading: (ipcLoading) => set({ ipcLoading }),
  setRuntimeInfo: (runtimeInfo) => set({ runtimeInfo }),
  setLastPing: (lastPing) => set({ lastPing }),
  setIpcError: (ipcError) => set({ ipcError }),
}));
