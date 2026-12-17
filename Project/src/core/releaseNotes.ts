import demoEditorDiffUrl from "../assets/demos/05-editor-diff-and-settings.gif";
import demoWorkspaceManagerUrl from "../assets/demos/04-workspace-manager-resize.gif";
import v112TasklistTableUrl from "../assets/demos/v1.1.2/tasklist-table-before-after.png";
import v112ReaderWidthUrl from "../assets/demos/v1.1.2/reader-width-toggle.gif";
import v112ActivityBarUrl from "../assets/demos/v1.1.2/activity-bar-panels-reorder.gif";
import v112DiffDualUrl from "../assets/demos/v1.1.2/diff-dual-overview.gif";
import v112MinimapWheelUrl from "../assets/demos/v1.1.2/minimap-wheel-sync.gif";
import v112GitCommitUrl from "../assets/demos/v1.1.2/git-commit-before-after.png";
import v112ReadmePreviewUrl from "../assets/demos/v1.1.2/readme-preview.png";
import v113WorkspaceFoldUrl from "../assets/demos/v1.1.3/workspace-fold.gif";
import v110En from "../assets/release-notes/v1.1.0.en-US.md?raw";
import v110Zh from "../assets/release-notes/v1.1.0.zh-CN.md?raw";
import v111En from "../assets/release-notes/v1.1.1.en-US.md?raw";
import v111Zh from "../assets/release-notes/v1.1.1.zh-CN.md?raw";
import v112En from "../assets/release-notes/v1.1.2.en-US.md?raw";
import v112Zh from "../assets/release-notes/v1.1.2.zh-CN.md?raw";
import v113En from "../assets/release-notes/v1.1.3.en-US.md?raw";
import v113Zh from "../assets/release-notes/v1.1.3.zh-CN.md?raw";
import type { AppLocale } from "./i18n";

export const RELEASE_NOTES_VERSION = "1.1.3" as const;
export type BundledReleaseNotesVersion =
  | "1.1.0"
  | "1.1.1"
  | "1.1.2"
  | typeof RELEASE_NOTES_VERSION;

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

export function getBundledReleaseNotes(
  locale: AppLocale,
  version: BundledReleaseNotesVersion = RELEASE_NOTES_VERSION
): {
  title: string;
  content: string;
} {
  let raw: string;
  if (version === "1.1.0") {
    raw = locale === "en-US" ? v110En : v110Zh;
  } else if (version === "1.1.1") {
    raw = locale === "en-US" ? v111En : v111Zh;
  } else if (version === "1.1.2") {
    raw = locale === "en-US" ? v112En : v112Zh;
  } else {
    raw = locale === "en-US" ? v113En : v113Zh;
  }

  const content = raw
    .replace(/__DEMO_WORKSPACE_MANAGER__/g, demoWorkspaceManagerUrl)
    .replace(/__DEMO_EDITOR_DIFF__/g, demoEditorDiffUrl)
    .replace(/__V112_TASKLIST_TABLE__/g, v112TasklistTableUrl)
    .replace(/__V112_READER_WIDTH__/g, v112ReaderWidthUrl)
    .replace(/__V112_ACTIVITY_BAR__/g, v112ActivityBarUrl)
    .replace(/__V112_DIFF_DUAL__/g, v112DiffDualUrl)
    .replace(/__V112_MINIMAP_WHEEL__/g, v112MinimapWheelUrl)
    .replace(/__V112_GIT_COMMIT__/g, v112GitCommitUrl)
    .replace(/__V112_README_PREVIEW__/g, v112ReadmePreviewUrl)
    .replace(/__V113_WORKSPACE_FOLD__/g, v113WorkspaceFoldUrl);

  return {
    title:
      locale === "en-US"
        ? `What's New in v${version}`
        : `更新说明 v${version}`,
    content,
  };
}
