import type { WorkspaceMarkdownFile } from "../platform/ipc";
import type { TabGroup, TabItem } from "../../stores/tabStore";

export interface WorkspaceDisplayInfo {
  name: string;
  path: string | null;
}

export interface QuickOpenCandidate {
  id: string;
  kind: "tab" | "workspace-file";
  title: string;
  subtitle: string;
  badge: string;
  tabId?: string;
  filePath?: string;
  workspaceName: string;
  score: number;
}

export function extractBaseName(targetPath: string): string {
  const segments = targetPath.split(/[\\/]+/).filter(Boolean);
  return segments[segments.length - 1] ?? targetPath;
}

export function extractParentDir(targetPath: string): string | null {
  const cleaned = targetPath.replace(/[\\/]+$/, "");
  const lastSlash = Math.max(cleaned.lastIndexOf("/"), cleaned.lastIndexOf("\\"));
  if (lastSlash <= 0) return null;
  const parent = cleaned.slice(0, lastSlash);
  if (/^[a-zA-Z]:$/.test(parent)) {
    return `${parent}\\`;
  }
  return parent;
}

function normalizeForPrefixCompare(p: string): string {
  return p.replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase();
}

export function isPathInsideDir(filePath: string, dirPath: string): boolean {
  const normFile = normalizeForPrefixCompare(filePath);
  const normDir = normalizeForPrefixCompare(dirPath);
  if (!normFile || !normDir) return false;
  return normFile === normDir || normFile.startsWith(`${normDir}\\`);
}

export function resolveActiveWorkspaceDisplay(params: {
  activeTab: Pick<TabItem, "filePath" | "groupId" | "title"> | null;
  groups: Array<Pick<TabGroup, "id" | "name" | "projectRoot">>;
  workspaceRoot: string | null;
  workspaceName: string | null;
}): WorkspaceDisplayInfo {
  const { activeTab, groups, workspaceRoot, workspaceName } = params;
  const resolvedRootName =
    workspaceName?.trim() || (workspaceRoot ? extractBaseName(workspaceRoot) : null);

  if (activeTab?.filePath) {
    if (workspaceRoot && isPathInsideDir(activeTab.filePath, workspaceRoot) && resolvedRootName) {
      return { name: resolvedRootName, path: workspaceRoot };
    }

    if (activeTab.groupId) {
      const grp = groups.find((g) => g.id === activeTab.groupId);
      if (grp?.projectRoot) {
        return {
          name: extractBaseName(grp.projectRoot) || grp.name,
          path: grp.projectRoot,
        };
      }
    }

    const parent = extractParentDir(activeTab.filePath);
    if (parent) {
      return { name: extractBaseName(parent), path: parent };
    }
  }

  if (workspaceRoot && resolvedRootName) {
    return { name: resolvedRootName, path: workspaceRoot };
  }

  return { name: "MDReader", path: null };
}

function scoreMatch(
  tokens: string[],
  titleLower: string,
  workspaceLower: string,
  haystackLower: string,
  isOpenTab: boolean
): number {
  if (tokens.length === 0) {
    return isOpenTab ? 120 : 60;
  }

  let score = isOpenTab ? 30 : 0;
  for (const token of tokens) {
    if (!haystackLower.includes(token)) {
      return -1;
    }
    if (titleLower === token) {
      score += 100;
    } else if (titleLower.startsWith(token)) {
      score += 70;
    } else if (titleLower.includes(token)) {
      score += 45;
    } else if (workspaceLower.includes(token)) {
      score += 32;
    } else {
      score += 18;
    }
  }
  return score;
}

export function buildQuickOpenCandidates(params: {
  query: string;
  tabs: Array<
    Pick<TabItem, "id" | "kind" | "title" | "customTitle" | "filePath" | "normalizedKey" | "groupId">
  >;
  groups: Array<Pick<TabGroup, "id" | "name" | "projectRoot">>;
  workspaceFiles: WorkspaceMarkdownFile[];
  workspaceRoot: string | null;
  workspaceName: string | null;
  limit?: number;
}): QuickOpenCandidate[] {
  const {
    query,
    tabs,
    groups,
    workspaceFiles,
    workspaceRoot,
    workspaceName,
    limit = 40,
  } = params;

  const tokens = query
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  const resolvedWsName =
    workspaceName?.trim() || (workspaceRoot ? extractBaseName(workspaceRoot) : "");

  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const openKeys = new Set<string>();
  const results: QuickOpenCandidate[] = [];

  for (const tab of tabs) {
    if (tab.normalizedKey) {
      openKeys.add(tab.normalizedKey);
    }
    if (tab.kind !== "markdown" && tokens.length === 0) {
      continue;
    }

    const displayTitle = tab.customTitle?.trim() || tab.title;
    const grp = tab.groupId ? groupMap.get(tab.groupId) : undefined;
    let tabWsName = "";
    if (tab.filePath && workspaceRoot && isPathInsideDir(tab.filePath, workspaceRoot)) {
      tabWsName = resolvedWsName;
    } else if (grp?.projectRoot) {
      tabWsName = extractBaseName(grp.projectRoot);
    } else if (grp?.name) {
      tabWsName = grp.name;
    } else if (tab.filePath) {
      const parent = extractParentDir(tab.filePath);
      tabWsName = parent ? extractBaseName(parent) : "";
    }

    const subtitleParts: string[] = [];
    if (tabWsName) subtitleParts.push(tabWsName);
    if (tab.filePath) {
      subtitleParts.push(tab.filePath);
    } else if (tab.kind === "markdown") {
      subtitleParts.push("未保存的新文档");
    }
    const subtitle = subtitleParts.join(" · ");

    const haystack = `${displayTitle} ${tab.title} ${tabWsName} ${tab.filePath ?? ""}`.toLowerCase();
    const score = scoreMatch(
      tokens,
      displayTitle.toLowerCase(),
      tabWsName.toLowerCase(),
      haystack,
      true
    );
    if (score >= 0) {
      results.push({
        id: `tab:${tab.id}`,
        kind: "tab",
        title: displayTitle,
        subtitle,
        badge: "已打开",
        tabId: tab.id,
        filePath: tab.filePath ?? undefined,
        workspaceName: tabWsName,
        score,
      });
    }
  }

  for (const file of workspaceFiles) {
    if (openKeys.has(file.normalizedKey)) {
      continue;
    }
    const subtitle = resolvedWsName
      ? `${resolvedWsName} · ${file.relativePath}`
      : file.relativePath;
    const haystack = `${file.name} ${file.relativePath} ${resolvedWsName} ${file.path}`.toLowerCase();
    const score = scoreMatch(
      tokens,
      file.name.toLowerCase(),
      resolvedWsName.toLowerCase(),
      haystack,
      false
    );
    if (score >= 0) {
      results.push({
        id: `ws:${file.normalizedKey}`,
        kind: "workspace-file",
        title: file.name,
        subtitle,
        badge: resolvedWsName || "工作区",
        filePath: file.path,
        workspaceName: resolvedWsName,
        score,
      });
    }
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.title.localeCompare(b.title, "zh-CN");
  });

  return results.slice(0, limit);
}
