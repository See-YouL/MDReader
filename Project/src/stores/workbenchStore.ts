import { create } from "zustand";
import type { PingResponse, RuntimeInfo } from "../core/platform/ipc";

export type ActivityViewId = "explorer" | "search" | "git" | "marketplace";
export type ThemeAppearance = "wcag-light" | "wcag-dark";

export const SIDEBAR_MIN_WIDTH = 190;
export const SIDEBAR_MAX_WIDTH = 520;
export const SIDEBAR_DEFAULT_WIDTH = 264;

interface WorkbenchState {
  activeView: ActivityViewId;
  sidebarVisible: boolean;
  sidebarWidth: number;
  theme: ThemeAppearance;
  runtimeInfo: RuntimeInfo | null;
  lastPing: PingResponse | null;
  ipcError: string | null;
  ipcLoading: boolean;

  selectActivityView: (view: ActivityViewId) => void;
  toggleSidebar: () => void;
  setSidebarVisible: (visible: boolean) => void;
  setSidebarWidth: (width: number) => void;
  toggleTheme: () => void;
  setIpcLoading: (loading: boolean) => void;
  setRuntimeInfo: (info: RuntimeInfo | null) => void;
  setLastPing: (ping: PingResponse | null) => void;
  setIpcError: (error: string | null) => void;
}

export const useWorkbenchStore = create<WorkbenchState>((set) => ({
  activeView: "explorer",
  sidebarVisible: true,
  sidebarWidth: SIDEBAR_DEFAULT_WIDTH,
  theme: "wcag-light",
  runtimeInfo: null,
  lastPing: null,
  ipcError: null,
  ipcLoading: false,

  selectActivityView: (view) =>
    set((state) => {
      if (state.activeView === view && state.sidebarVisible) {
        return { sidebarVisible: false };
      }
      return { activeView: view, sidebarVisible: true };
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

  toggleTheme: () =>
    set((state) => ({
      theme: state.theme === "wcag-light" ? "wcag-dark" : "wcag-light",
    })),

  setIpcLoading: (ipcLoading) => set({ ipcLoading }),
  setRuntimeInfo: (runtimeInfo) => set({ runtimeInfo }),
  setLastPing: (lastPing) => set({ lastPing }),
  setIpcError: (ipcError) => set({ ipcError }),
}));
