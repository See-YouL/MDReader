/**
 * Pure helpers for per-workspace subtree collapse in the resource explorer.
 *
 * Paths arrive from multiple sources (Tauri IPC, drag & drop, persisted sessions),
 * so every comparison normalizes separators and letter case and appends a trailing
 * separator when testing prefixes: `D:/Docs` must never match `D:/DocsArchive`, and
 * `A/src` must never match `A/lib/src`.
 */

/** Normalize a path for comparison: trim trailing separators, unify `/`, lowercase. */
export function normalizeTreePath(path: string): string {
  return path.replace(/[\\/]+$/, "").replace(/\\/g, "/").toLowerCase();
}

/** Return the comparison key used for prefix tests, or null for an empty path. */
function subtreePrefix(rootPath: string): string | null {
  const normalized = normalizeTreePath(rootPath);
  if (!normalized) return null;
  return normalized + "/";
}

/** True when `path` is `rootPath` itself or one of its descendants. */
export function isInSubtree(rootPath: string, path: string): boolean {
  const root = normalizeTreePath(rootPath);
  if (!root) return false;
  const key = normalizeTreePath(path);
  return key === root || key.startsWith(root + "/");
}

/**
 * Expanded directory keys that belong to `rootPath` (the root itself included).
 * Keys are returned verbatim so callers can delete them without re-normalizing.
 */
export function subtreeKeysOf(
  rootPath: string,
  expandedDirs: Record<string, boolean> = {}
): string[] {
  const prefix = subtreePrefix(rootPath);
  if (!prefix) return [];
  return Object.keys(expandedDirs).filter((key) =>
    (normalizeTreePath(key) + "/").startsWith(prefix)
  );
}

/**
 * Collapse `rootPath` and every expanded descendant. Entries are removed rather
 * than set to `false`, matching `refreshDirectory`'s `Object.keys(expandedDirs)
 * .filter(d => expandedDirs[d])` semantics. Other workspaces are untouched.
 */
export function collapseSubtree(
  expandedDirs: Record<string, boolean>,
  rootPath: string
): Record<string, boolean> {
  const keys = subtreeKeysOf(rootPath, expandedDirs);
  if (keys.length === 0) return { ...expandedDirs };
  const next: Record<string, boolean> = { ...expandedDirs };
  for (const key of keys) delete next[key];
  return next;
}

/**
 * Expand `rootPath` plus its direct child directories, keeping deeper folders
 * collapsed so a large repository is still readable in one glance. `dirs` is the
 * currently loaded child listing (may be undefined or stale); when unknown the
 * caller should rely on a directory reload after mounting.
 */
export function expandTopLevel(
  rootPath: string,
  dirs: readonly string[] = []
): Record<string, boolean> {
  const result: Record<string, boolean> = {};
  if (!rootPath) return result;
  result[rootPath] = true;
  const prefix = subtreePrefix(rootPath);
  if (!prefix) return result;
  for (const dir of dirs) {
    if (!dir) continue;
    const key = normalizeTreePath(dir);
    if (!key.startsWith(prefix)) continue;
    // Direct child only: no separator after the prefix.
    if (key.slice(prefix.length).includes("/")) continue;
    result[dir] = true;
  }
  return result;
}

/**
 * Whether a root row should show the "expand" affordance: the root is closed or
 * none of its descendants remain expanded.
 */
export function isSubtreeCollapsed(
  rootPath: string,
  expandedDirs: Record<string, boolean> = {}
): boolean {
  if (!Boolean(expandedDirs[rootPath])) return true;
  return !subtreeKeysOf(rootPath, expandedDirs).some(
    (key) => key !== rootPath && Boolean(expandedDirs[key])
  );
}