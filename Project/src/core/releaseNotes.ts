import demoEditorDiffUrl from "../assets/demos/05-editor-diff-and-settings.gif";
import demoWorkspaceManagerUrl from "../assets/demos/04-workspace-manager-resize.gif";
import notesEnRaw from "../assets/release-notes/v1.1.0.en-US.md?raw";
import notesZhRaw from "../assets/release-notes/v1.1.0.zh-CN.md?raw";
import type { AppLocale } from "./i18n";

export const RELEASE_NOTES_VERSION = "1.1.0";

function compareSemverTriple(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .trim()
      .replace(/^v/i, "")
      .split(".")
      .slice(0, 3)
      .map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < 3; i += 1) {
    if ((pa[i] ?? 0) !== (pb[i] ?? 0)) {
      return (pa[i] ?? 0) - (pb[i] ?? 0);
    }
  }
  return 0;
}

/**
 * Show the bundled Release Notes automatically on first launch after an upgrade
 * (when lastSeenVersion < currentVersion, or upgrading from a pre-v1.1.0 install
 * that has existing persisted settings/workspace markers).
 */
export function shouldShowReleaseNotesOnStartup(
  currentVersion: string,
  lastSeenVersion: string | null,
  hasLegacyInstall: boolean
): boolean {
  if (lastSeenVersion) {
    return compareSemverTriple(lastSeenVersion, currentVersion) < 0;
  }
  return hasLegacyInstall;
}

export function getBundledReleaseNotes(locale: AppLocale): {
  title: string;
  content: string;
} {
  const raw = locale === "en-US" ? notesEnRaw : notesZhRaw;
  const content = raw
    .replace(/__DEMO_WORKSPACE_MANAGER__/g, demoWorkspaceManagerUrl)
    .replace(/__DEMO_EDITOR_DIFF__/g, demoEditorDiffUrl);

  return {
    title:
      locale === "en-US"
        ? `What's New in v${RELEASE_NOTES_VERSION}`
        : `更新说明 v${RELEASE_NOTES_VERSION}`,
    content,
  };
}
