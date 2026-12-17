import { useRef, useState } from "react";
import { ArrowDownAZ, Check, Clock, ExternalLink, Folder, FolderPlus, Pencil, Replace,
  Search, Star, Trash2, X, type LucideIcon } from "lucide-react";
import { useI18n } from "../../core/i18n";
import { openNewWindow, pickWorkspaceFolder } from "../../core/platform/ipc";
import { useWorkspaceStore } from "../../stores/workspaceStore";
import { useWorkbenchStore } from "../../stores/workbenchStore";
import { ConfirmDialog } from "../../components/ConfirmDialog";

function action(Icon: LucideIcon, title: string, run: () => void, disabled = false) {
  return <button className="mdr-mini-btn" title={title} aria-label={title} disabled={disabled}
    onClick={run}><Icon size={14} /></button>;
}

export function WorkspacesPanel() {
  const { messages: { explorer: t, common } } = useI18n();
  const store = useWorkspaceStore();
  const [query, setQuery] = useState<string | null>(null);
  const [byName, setByName] = useState(false);
  const [editing, setEditing] = useState<{ path: string; name: string; id?: string }>();
  const [removing, setRemoving] = useState<string>();
  const openSection = useRef<HTMLHeadingElement>(null);
  const saved = store.savedWorkspaces.filter(w =>
    [w.name, w.path].some(value => value.toLowerCase().includes(query?.trim().toLowerCase() ?? ""))
  ).sort((a, b) => byName ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt);
  const unsaved = store.folders.filter(f => !store.isFolderSaved(f.path));
  const remove = store.savedWorkspaces.find(w => w.id === removing);

  async function open(id: string, mode: "append" | "replace" = "append") {
    await store.openSavedWorkspace(id, mode);
    if (!useWorkspaceStore.getState().error) {
      useWorkbenchStore.setState({ activeView: "explorer", sidebarVisible: true });
    }
  }

  return <div className="mdr-ws-manager">
    <div className="mdr-ws-tools">
      {action(Star, t.saveWorkspace, () => {
        if (unsaved.length === 1) setEditing({ name: unsaved[0].name, path: unsaved[0].path });
        else openSection.current?.scrollIntoView({ block: "nearest" });
      }, !unsaved.length)}
      {action(FolderPlus, t.choose, async () => {
        const path = await pickWorkspaceFolder();
        if (path) store.saveWorkspaceFolder(path);
      })}
      {action(byName ? Clock : ArrowDownAZ, byName ? t.recent : t.sortName, () => setByName(!byName))}
      {action(Search, t.filter, () => setQuery(query === null ? "" : null))}
    </div>
    {query !== null && <input autoFocus type="search" placeholder={t.filter} value={query}
      onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === "Escape") setQuery(null); }} />}
    {editing && <form className="mdr-ws-inline-form" onSubmit={e => {
      e.preventDefault();
      if (!editing.name.trim()) return;
      if (editing.id) store.renameSavedWorkspace(editing.id, editing.name);
      else store.saveWorkspaceFolder(editing.path, editing.name);
      setEditing(undefined);
    }}>
      <input autoFocus onFocus={e => e.target.select()} aria-label={editing.id ? t.renameWorkspace : t.saveWorkspace}
        value={editing.name} title={editing.path} onChange={e => setEditing({ ...editing, name: e.target.value })}
        onKeyDown={e => { if (e.key === "Escape") setEditing(undefined); }} />
      <button className="mdr-mini-btn" title={common.save}><Check size={14} /></button>
      <button type="button" className="mdr-mini-btn" title={common.cancel} onClick={() => setEditing(undefined)}><X size={14} /></button>
    </form>}
    {store.error && <p role="alert">{store.error}</p>}
    <h3>{t.saved} ({saved.length})</h3>
    {!store.savedWorkspaces.length && <p className="mdr-panel-hint">{t.noSavedWorkspaces}</p>}
    {saved.map(w => {
      const active = store.isWorkspaceOpen(w.path);
      return <div key={w.id} title={w.path} className={"mdr-ws-item" + (active ? " is-active" : "")}>
        <button className="mdr-ws-open" onClick={() => void open(w.id)}>
          <Folder size={14} /><span className="mdr-ws-item-name">{w.name}</span>
          {active && <Check className="mdr-ws-check" size={15} strokeWidth={3} aria-label={t.opened} />}
        </button>
        <div className="mdr-ws-item-actions">
          {action(ExternalLink, t.openNewWindow, () => void openNewWindow({ workspaceId: w.id }))}
          {action(Replace, t.replace, () => void open(w.id, "replace"))}
          {action(Pencil, t.renameWorkspace, () => setEditing(w))}
          {action(Trash2, t.deleteWorkspace, () => setRemoving(w.id))}
        </div>
      </div>;
    })}
    {!!store.folders.length && <h3 ref={openSection}>{t.opened} ({store.folders.length})</h3>}
    {store.folders.map(f => <div className="mdr-ws-item" key={f.id} title={f.path}>
      <Folder size={14} /><span className="mdr-ws-item-name">{f.name}</span>
      {!store.isFolderSaved(f.path) && action(Star, t.favorite, () => store.saveWorkspaceFolder(f.path))}
      {action(X, t.removeFolder, () => store.removeFolderFromWorkspace(f.path))}
    </div>)}
    <ConfirmDialog open={!!remove} title={t.deleteWorkspace} message={remove?.path ?? ""}
      confirmLabel={t.deleteWorkspace} cancelLabel={common.cancel} onCancel={() => setRemoving(undefined)}
      onConfirm={() => { if (remove) store.deleteSavedWorkspace(remove.id); setRemoving(undefined); }} />
  </div>;
}
