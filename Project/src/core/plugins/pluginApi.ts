import type MarkdownIt from "markdown-it";
import type { RegisteredTheme } from "../theme/vscodeThemeAdapter";

export type MarkdownItPluginFn = (md: MarkdownIt) => void;

export interface RegisteredCommand {
  id: string;
  title: string;
  handler: () => void | Promise<void>;
}

export interface MDReaderPluginAPI {
  registerMarkdownPlugin: (id: string, plugin: MarkdownItPluginFn) => void;
  unregisterMarkdownPlugin: (id: string) => void;
  registerCommand: (cmd: RegisteredCommand) => void;
  unregisterCommand: (id: string) => void;
  registerTheme: (theme: RegisteredTheme) => void;
  registerPreviewStyle: (id: string, css: string) => void;
  unregisterPreviewStyle: (id: string) => void;
}
