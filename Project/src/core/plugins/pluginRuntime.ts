import {
  registerDynamicMarkdownPlugin,
  unregisterDynamicMarkdownPlugin,
} from "../markdown/renderer";
import type {
  InstalledPlugin,
  PluginCalloutDefinition,
} from "../platform/ipc";
import { themeEngine } from "../theme/themeEngine";
import {
  type RegisteredTheme,
  resolveThemeAppearance,
  type VSCodeThemeDefinition,
} from "../theme/vscodeThemeAdapter";
import {
  BUILTIN_CALLOUT_PLUGIN_ID,
  createCalloutMarkdownPlugin,
} from "./builtin/calloutPlugin";
import type { MDReaderPluginAPI, RegisteredCommand } from "./pluginApi";

const PREVIEW_STYLE_ELEMENT_ID = "mdr-plugin-preview-styles";

class PluginRuntimeManager {
  private commands = new Map<string, RegisteredCommand>();
  private previewStyles = new Map<string, string>();
  private builtinCalloutEnabled = true;

  readonly api: MDReaderPluginAPI = {
    registerMarkdownPlugin: (id, plugin) => {
      registerDynamicMarkdownPlugin(id, plugin);
    },
    unregisterMarkdownPlugin: (id) => {
      unregisterDynamicMarkdownPlugin(id);
    },
    registerCommand: (cmd) => {
      this.commands.set(cmd.id, cmd);
    },
    unregisterCommand: (id) => {
      this.commands.delete(id);
    },
    registerTheme: (theme) => {
      themeEngine.registerTheme(theme);
    },
    registerPreviewStyle: (id, css) => {
      this.previewStyles.set(id, css);
      this.flushPreviewStylesToDom();
    },
    unregisterPreviewStyle: (id) => {
      this.previewStyles.delete(id);
      this.flushPreviewStylesToDom();
    },
  };

  setBuiltinCalloutEnabled(enabled: boolean, installed: InstalledPlugin[]): void {
    this.builtinCalloutEnabled = enabled;
    this.syncInstalledPlugins(installed);
  }

  isBuiltinCalloutEnabled(): boolean {
    return this.builtinCalloutEnabled;
  }

  listCommands(): RegisteredCommand[] {
    return Array.from(this.commands.values());
  }

  /**
   * Synchronize all enabled external plugins (VS Code `.vsix` themes, preview CSS,
   * declarative `.zip` callouts) plus built-in Callout syntax plugin.
   */
  syncInstalledPlugins(installed: InstalledPlugin[]): void {
    const externalThemes: RegisteredTheme[] = [];
    const customCallouts: PluginCalloutDefinition[] = [];
    this.previewStyles.clear();

    for (const plugin of installed) {
      if (!plugin.enabled) continue;

      for (const theme of plugin.themes) {
        const def = theme.definition as VSCodeThemeDefinition;
        externalThemes.push({
          id: theme.id,
          label: `${theme.label}（${plugin.displayName}）`,
          appearance: resolveThemeAppearance(def.type),
          source: plugin.kind === "vsix" ? "vsix" : "plugin",
          definition: def,
        });
      }

      for (const style of plugin.previewStyles) {
        this.previewStyles.set(style.id, style.css);
      }

      for (const callout of plugin.callouts) {
        customCallouts.push(callout);
      }
    }

    themeEngine.replaceExternalThemes(externalThemes);
    this.flushPreviewStylesToDom();

    if (this.builtinCalloutEnabled || customCallouts.length > 0) {
      this.api.registerMarkdownPlugin(
        BUILTIN_CALLOUT_PLUGIN_ID,
        createCalloutMarkdownPlugin(customCallouts)
      );
    } else {
      this.api.unregisterMarkdownPlugin(BUILTIN_CALLOUT_PLUGIN_ID);
    }
  }

  private flushPreviewStylesToDom(): void {
    if (typeof document === "undefined") return;
    let styleEl = document.getElementById(
      PREVIEW_STYLE_ELEMENT_ID
    ) as HTMLStyleElement | null;
    const combined = Array.from(this.previewStyles.values()).join("\n\n");

    if (!combined.trim()) {
      styleEl?.remove();
      return;
    }

    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = PREVIEW_STYLE_ELEMENT_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = combined;
  }
}

export const pluginRuntime = new PluginRuntimeManager();

// Register built-in Callout plugin immediately on module load
pluginRuntime.syncInstalledPlugins([]);
