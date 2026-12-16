import { useState } from "react";
import {
  Check,
  ExternalLink,
  FolderKanban,
  Pencil,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { useI18n } from "../../core/i18n";
import { openNewWindow } from "../../core/platform/ipc";
import { useWorkspaceStore } from "../../stores/workspaceStore";

interface WorkspaceManagerSectionProps {
  creatingSave: boolean;
  onFinishCreatingSave: () => void;
}

export function WorkspaceManagerSection({
  creatingSave,
  onFinishCreatingSave,
}: WorkspaceManagerSectionProps) {
  const { messages, format } = useI18n();
  const {
    folders,
    activeWorkspaceId,
    savedWorkspaces,
    saveCurrentWorkspace,
    overwriteSavedWorkspace,
    renameSavedWorkspace,
    deleteSavedWorkspace,
    loadSavedWorkspace,
  } = useWorkspaceStore();

  const [saveDraft, setSaveDraft] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");

  const handleSaveSubmit = () => {
    const name =
      saveDraft.trim() ||
      (folders.length === 1
        ? folders[0].name
        : `${folders[0]?.name ?? "Workspace"} (${folders.length})`);
    if (folders.length > 0) {
      saveCurrentWorkspace(name);
    }
    setSaveDraft("");
    onFinishCreatingSave();
  };

  const handleRenameSubmit = (id: string) => {
    if (renameDraft.trim()) {
      renameSavedWorkspace(id, renameDraft.trim());
    }
    setRenamingId(null);
    setRenameDraft("");
  };

  return (
    <div className="mdr-ws-manager">
      {creatingSave && (
        <div className="mdr-ws-inline-form">
          <input
            type="text"
            className="mdr-tree-input"
            placeholder={
              folders.length > 0
                ? `${messages.explorer.saveWorkspace}…`
                : messages.explorer.noWorkspaceOpen
            }
            value={saveDraft}
            autoFocus
            disabled={folders.length === 0}
            onChange={(e) => setSaveDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleSaveSubmit();
              } else if (e.key === "Escape") {
                setSaveDraft("");
                onFinishCreatingSave();
              }
            }}
          />
          <button
            type="button"
            className="mdr-mini-btn"
            title={messages.common.save}
            disabled={folders.length === 0}
            onClick={handleSaveSubmit}
          >
            <Check size={12} />
          </button>
          <button
            type="button"
            className="mdr-mini-btn"
            title={messages.common.cancel}
            onClick={() => {
              setSaveDraft("");
              onFinishCreatingSave();
            }}
          >
            <X size={12} />
          </button>
        </div>
      )}

      {savedWorkspaces.length === 0 ? (
        <p className="mdr-empty-note">{messages.explorer.noSavedWorkspaces}</p>
      ) : (
        <div className="mdr-ws-list">
          {savedWorkspaces.map((ws) => {
            const isActive = ws.id === activeWorkspaceId;
            const isRenaming = renamingId === ws.id;

            if (isRenaming) {
              return (
                <div key={ws.id} className="mdr-ws-inline-form">
                  <input
                    type="text"
                    className="mdr-tree-input"
                    value={renameDraft}
                    autoFocus
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => handleRenameSubmit(ws.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleRenameSubmit(ws.id);
                      } else if (e.key === "Escape") {
                        setRenamingId(null);
                      }
                    }}
                  />
                </div>
              );
            }

            return (
              <div
                key={ws.id}
                className={`mdr-ws-item ${isActive ? "is-active" : ""}`}
                title={ws.folders.map((f) => f.path).join("\n")}
                onClick={() => void loadSavedWorkspace(ws.id)}
              >
                <FolderKanban size={13} className="mdr-tree-icon" />
                <span className="mdr-ws-item-name">{ws.name}</span>
                <span className="mdr-ws-item-count">
                  {format(messages.explorer.folderCount, {
                    count: ws.folders.length,
                  })}
                </span>
                <div
                  className="mdr-ws-item-actions"
                  onClick={(e) => e.stopPropagation()}
                >
                  {isActive && folders.length > 0 && (
                    <button
                      type="button"
                      className="mdr-mini-btn"
                      title={messages.explorer.overwriteWorkspace}
                      onClick={() => overwriteSavedWorkspace(ws.id)}
                    >
                      <Save size={11} />
                    </button>
                  )}
                  <button
                    type="button"
                    className="mdr-mini-btn"
                    title={messages.explorer.openNewWindow}
                    onClick={() => void openNewWindow({ workspaceId: ws.id })}
                  >
                    <ExternalLink size={11} />
                  </button>
                  <button
                    type="button"
                    className="mdr-mini-btn"
                    title={messages.explorer.renameWorkspace}
                    onClick={() => {
                      setRenamingId(ws.id);
                      setRenameDraft(ws.name);
                    }}
                  >
                    <Pencil size={11} />
                  </button>
                  <button
                    type="button"
                    className="mdr-mini-btn"
                    title={messages.explorer.deleteWorkspace}
                    onClick={() => deleteSavedWorkspace(ws.id)}
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
