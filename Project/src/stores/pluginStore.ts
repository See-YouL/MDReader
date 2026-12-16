import { create } from "zustand";
import {
  type InstalledPlugin,
  type OpenVsxExtensionItem,
  pluginInstallLocal,
  pluginInstallOpenVsx,
  pluginListInstalled,
  pluginSearchOpenVsx,
  pluginSetEnabled,
  pluginUninstall,
} from "../core/platform/ipc";
import { pluginRuntime } from "../core/plugins/pluginRuntime";
import { useSettingsStore } from "./settingsStore";
import { useTabStore } from "./tabStore";

export type MarketplaceSubTab = "installed" | "themes" | "browse";

const MARKETPLACE_CONFIG_KEY = "mdreader.marketplace.config.v1";

interface MarketplaceConfig {
  registryUrl: string;
  proxyUrl: string;
  builtinCalloutEnabled: boolean;
}

const DEFAULT_CONFIG: MarketplaceConfig = {
  registryUrl: "https://open-vsx.org",
  proxyUrl: "",
  builtinCalloutEnabled: true,
};

function loadConfig(): MarketplaceConfig {
  try {
    const raw = localStorage.getItem(MARKETPLACE_CONFIG_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<MarketplaceConfig>;
    return {
      registryUrl: parsed.registryUrl || DEFAULT_CONFIG.registryUrl,
      proxyUrl: parsed.proxyUrl || "",
      builtinCalloutEnabled:
        typeof parsed.builtinCalloutEnabled === "boolean"
          ? parsed.builtinCalloutEnabled
          : true,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

function saveConfig(cfg: MarketplaceConfig): void {
  try {
    localStorage.setItem(MARKETPLACE_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage errors
  }
}

interface PluginStoreState {
  installed: InstalledPlugin[];
  builtinCalloutEnabled: boolean;
  registryUrl: string;
  proxyUrl: string;

  activeSubTab: MarketplaceSubTab;
  searchQuery: string;
  categoryFilter: string;
  remoteResults: OpenVsxExtensionItem[];
  remoteTotal: number;

  loadingInstalled: boolean;
  searchingRemote: boolean;
  installingId: string | null;
  error: string | null;
  notice: string | null;
  themeCatalogVersion: number;

  setActiveSubTab: (tab: MarketplaceSubTab) => void;
  setSearchQuery: (query: string) => void;
  setCategoryFilter: (category: string) => void;
  setRegistryConfig: (registryUrl: string, proxyUrl: string) => void;
  clearMessages: () => void;

  loadInstalled: () => Promise<void>;
  searchRemote: (overrideQuery?: string) => Promise<void>;
  installLocalFile: (filePath: string) => Promise<InstalledPlugin | null>;
  installRemoteExtension: (item: OpenVsxExtensionItem) => Promise<InstalledPlugin | null>;
  togglePluginEnabled: (pluginId: string, enabled: boolean) => Promise<void>;
  uninstallPlugin: (pluginId: string) => Promise<void>;
  toggleBuiltinCallout: (enabled: boolean) => void;
}

const initialConfig = loadConfig();
pluginRuntime.setBuiltinCalloutEnabled(initialConfig.builtinCalloutEnabled, []);

export const usePluginStore = create<PluginStoreState>((set, get) => {
  const applyRuntimeSync = (nextInstalled: InstalledPlugin[]) => {
    pluginRuntime.setBuiltinCalloutEnabled(
      get().builtinCalloutEnabled,
      nextInstalled
    );
    set((s) => ({
      installed: nextInstalled,
      themeCatalogVersion: s.themeCatalogVersion + 1,
    }));
    useSettingsStore.getState().syncAppliedTheme();
    useTabStore.getState().rerenderAllMarkdownTabs();
  };

  return {
    installed: [],
    builtinCalloutEnabled: initialConfig.builtinCalloutEnabled,
    registryUrl: initialConfig.registryUrl,
    proxyUrl: initialConfig.proxyUrl,

    activeSubTab: "installed",
    searchQuery: "",
    categoryFilter: "Themes",
    remoteResults: [],
    remoteTotal: 0,

    loadingInstalled: false,
    searchingRemote: false,
    installingId: null,
    error: null,
    notice: null,
    themeCatalogVersion: 0,

    setActiveSubTab: (activeSubTab) => {
      const nextCategory = activeSubTab === "themes" ? "Themes" : "";
      set({ activeSubTab, categoryFilter: nextCategory, error: null });
    },

    setSearchQuery: (searchQuery) => set({ searchQuery }),
    setCategoryFilter: (categoryFilter) => set({ categoryFilter }),

    setRegistryConfig: (registryUrl, proxyUrl) => {
      const cleaned = {
        registryUrl: registryUrl.trim() || DEFAULT_CONFIG.registryUrl,
        proxyUrl: proxyUrl.trim(),
        builtinCalloutEnabled: get().builtinCalloutEnabled,
      };
      saveConfig(cleaned);
      set({
        registryUrl: cleaned.registryUrl,
        proxyUrl: cleaned.proxyUrl,
        notice: "插件市场源与代理配置已保存",
      });
    },

    clearMessages: () => set({ error: null, notice: null }),

    loadInstalled: async () => {
      set({ loadingInstalled: true });
      try {
        const list = await pluginListInstalled();
        applyRuntimeSync(list);
      } catch (err) {
        set({ error: err instanceof Error ? err.message : String(err) });
      } finally {
        set({ loadingInstalled: false });
      }
    },

    searchRemote: async (overrideQuery) => {
      const state = get();
      const query = overrideQuery !== undefined ? overrideQuery : state.searchQuery;
      if (overrideQuery !== undefined) {
        set({ searchQuery: overrideQuery });
      }
      set({ searchingRemote: true, error: null });
      try {
        const category =
          state.activeSubTab === "themes"
            ? "Themes"
            : state.categoryFilter || undefined;
        const res = await pluginSearchOpenVsx({
          query,
          category,
          size: 24,
          registryUrl: state.registryUrl,
          proxyUrl: state.proxyUrl,
        });
        set({
          remoteResults: res.extensions,
          remoteTotal: res.totalSize,
          searchingRemote: false,
        });
      } catch (err) {
        set({
          searchingRemote: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    },

    installLocalFile: async (filePath) => {
      set({ installingId: "local", error: null, notice: null });
      try {
        const installed = await pluginInstallLocal(filePath);
        const list = await pluginListInstalled();
        applyRuntimeSync(list);

        // If the newly installed plugin contributes themes, immediately offer/apply first theme
        if (installed.themes.length > 0) {
          useSettingsStore.getState().setManualThemeId(installed.themes[0].id);
        }

        set({
          installingId: null,
          notice: `已安装「${installed.displayName}」v${installed.version}`,
        });
        return installed;
      } catch (err) {
        set({
          installingId: null,
          error: err instanceof Error ? err.message : String(err),
        });
        return null;
      }
    },

    installRemoteExtension: async (item) => {
      if (!item.downloadUrl) {
        set({ error: "该扩展未提供可下载的 .vsix 包地址" });
        return null;
      }
      set({ installingId: item.id, error: null, notice: null });
      try {
        const installed = await pluginInstallOpenVsx({
          downloadUrl: item.downloadUrl,
          proxyUrl: get().proxyUrl,
        });
        const list = await pluginListInstalled();
        applyRuntimeSync(list);

        if (installed.themes.length > 0) {
          useSettingsStore.getState().setManualThemeId(installed.themes[0].id);
        }

        set({
          installingId: null,
          notice: `已安装并启用「${installed.displayName}」v${installed.version}`,
        });
        return installed;
      } catch (err) {
        set({
          installingId: null,
          error: err instanceof Error ? err.message : String(err),
        });
        return null;
      }
    },

    togglePluginEnabled: async (pluginId, enabled) => {
      set({ error: null, notice: null });
      try {
        const updated = await pluginSetEnabled(pluginId, enabled);
        applyRuntimeSync(updated);
      } catch (err) {
        set({ error: err instanceof Error ? err.message : String(err) });
      }
    },

    uninstallPlugin: async (pluginId) => {
      set({ error: null, notice: null });
      try {
        const updated = await pluginUninstall(pluginId);
        applyRuntimeSync(updated);
        set({ notice: "插件已卸载" });
      } catch (err) {
        set({ error: err instanceof Error ? err.message : String(err) });
      }
    },

    toggleBuiltinCallout: (enabled) => {
      const cfg: MarketplaceConfig = {
        registryUrl: get().registryUrl,
        proxyUrl: get().proxyUrl,
        builtinCalloutEnabled: enabled,
      };
      saveConfig(cfg);
      set({ builtinCalloutEnabled: enabled });
      applyRuntimeSync(get().installed);
    },
  };
});
