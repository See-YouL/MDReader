export type GitSmartCommitPreference = "ask" | "always";

export interface GitCommitStatusSnapshot {
  branch: string | null;
  hasUpstream: boolean;
  ahead: number;
  behind: number;
  stagedCount: number;
  changesCount: number;
  untrackedCount: number;
}

export type PrimaryActionKind = "commit" | "sync" | "publish";

export interface GitPrimaryActionDescriptor {
  kind: PrimaryActionKind;
  label: string;
  disabled: boolean;
  tooltip: string;
  willAutoStageAll: boolean;
}

export type SmartCommitResolution =
  | "nothing-to-commit"
  | "need-message"
  | "commit-staged"
  | "auto-stage-and-commit"
  | "ask-auto-stage";

export function resolvePrimaryGitAction(
  status: GitCommitStatusSnapshot | null,
  commitMessage: string,
  busyAction: string | null
): GitPrimaryActionDescriptor {
  const trimmed = commitMessage.trim();
  const stagedCount = status?.stagedCount ?? 0;
  const workingCount = (status?.changesCount ?? 0) + (status?.untrackedCount ?? 0);
  const totalChanges = stagedCount + workingCount;
  const branch = status?.branch || "main";
  const hasUpstream = Boolean(status?.hasUpstream);
  const ahead = status?.ahead ?? 0;
  const behind = status?.behind ?? 0;

  if (totalChanges === 0 && trimmed.length === 0) {
    if (status && !hasUpstream && status.branch && status.branch !== "HEAD (detached)") {
      return {
        kind: "publish",
        label: "发布分支",
        disabled: Boolean(busyAction),
        tooltip: `将本地分支「${branch}」推送并设置 origin 上游跟踪`,
        willAutoStageAll: false,
      };
    }
    if (ahead > 0 || behind > 0) {
      const parts: string[] = [];
      if (behind > 0) parts.push(`${behind}↓`);
      if (ahead > 0) parts.push(`${ahead}↑`);
      return {
        kind: "sync",
        label: `同步更改 ${parts.join(" ")}`,
        disabled: Boolean(busyAction),
        tooltip: `拉取并推送「${branch}」分支的远程变更`,
        willAutoStageAll: false,
      };
    }
    return {
      kind: "commit",
      label: "提交",
      disabled: true,
      tooltip: "当前工作区无待提交的更改",
      willAutoStageAll: false,
    };
  }

  const willAutoStageAll = stagedCount === 0 && workingCount > 0;
  return {
    kind: "commit",
    label: busyAction === "commit" ? "提交中..." : "提交",
    disabled: Boolean(busyAction),
    tooltip: willAutoStageAll
      ? `暂无已暂存更改；点击将自动暂存全部 ${workingCount} 项更改并提交至「${branch}」`
      : `将 ${stagedCount} 项已暂存更改提交至「${branch}」`,
    willAutoStageAll,
  };
}

export function resolveSmartCommitStep(
  status: GitCommitStatusSnapshot | null,
  commitMessage: string,
  preference: GitSmartCommitPreference
): SmartCommitResolution {
  const stagedCount = status?.stagedCount ?? 0;
  const workingCount = (status?.changesCount ?? 0) + (status?.untrackedCount ?? 0);

  if (stagedCount + workingCount === 0) {
    return "nothing-to-commit";
  }
  if (!commitMessage.trim()) {
    return "need-message";
  }
  if (stagedCount > 0) {
    return "commit-staged";
  }
  return preference === "always" ? "auto-stage-and-commit" : "ask-auto-stage";
}
