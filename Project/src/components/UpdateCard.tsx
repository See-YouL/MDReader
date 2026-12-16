import { version } from "../../package.json";
import { openExternalUrl } from "../core/platform/ipc";
import { useSettingsStore } from "../stores/settingsStore";
import { runCheck, useUpdateStore } from "../stores/updateStore";

function dismiss() {
  useUpdateStore.setState({ notify: false });
}

export function UpdateNotice({ onShow }: { onShow: () => void }) {
  const { notify, result } = useUpdateStore();
  if (!notify || !result) return null;
  return (
    <aside role="status" className="mdr-update-notice">
      <strong>发现新版本 v{result.latestVersion}</strong>
      <button className="mdr-btn-primary" onClick={() => {
        dismiss();
        onShow();
        requestAnimationFrame(() => document.getElementById("mdr-updates")?.scrollIntoView());
      }}>查看详情</button>
      <button className="mdr-btn-secondary" onClick={dismiss}>稍后</button>
    </aside>
  );
}

function openRelease(url: string) {
  void openExternalUrl(url).catch(() =>
    useUpdateStore.setState({ error: "无法打开链接，请检查默认浏览器设置。" })
  );
}

export function UpdateCard() {
  const { autoCheckUpdates, ignoredUpdateVersion, lastUpdateCheckAt, saveUpdateSettings } = useSettingsStore();
  const { checking, result, error } = useUpdateStore();
  const ignored = result?.latestVersion === ignoredUpdateVersion;
  return (
    <section className="mdr-card mdr-updates" id="mdr-updates">
      <div className="mdr-card-header">
        <h2 className="mdr-card-title">关于与更新 · MDReader v{version}</h2>
        <button className="mdr-btn-primary" disabled={checking} onClick={() => void runCheck()}>
          {checking ? "正在检查…" : "检查更新"}
        </button>
      </div>
      <label className="mdr-checkbox-row">
        <input type="checkbox" checked={autoCheckUpdates}
          onChange={e => saveUpdateSettings({ autoCheckUpdates: e.target.checked })} />
        每次启动时检查更新
      </label>
      <div className="mdr-update-status" role="status">
        上次成功检查：{lastUpdateCheckAt ? new Date(lastUpdateCheckAt).toLocaleString() : "尚未检查"}
        {result && !result.hasUpdate && " · 已是最新版本"}
        {error && <div className="mdr-update-error">{error}</div>}
      </div>
      {result?.hasUpdate && (
        <div className="mdr-update-details">
          <strong>发现新版本 v{result.latestVersion}</strong>
          <div>发布于 {new Date(result.publishedAt).toLocaleDateString()} · 当前安装类型：
            {{ nsis: "EXE (NSIS)", msi: "MSI", unknown: "未知" }[result.installerType]} · {result.arch}
          </div>
          <div className="mdr-update-notes">{result.releaseNotes || "请前往发布页查看更新说明。"}</div>
          {!result.recommendedDownloadUrl && <div>无法唯一匹配安装包，请前往发布页选择原安装格式。</div>}
          <div>请保存文档并退出 MDReader，再运行与原安装格式相同的新版安装包，按提示升级，无需提前卸载。</div>
          <div className="mdr-update-actions">
            {result.recommendedDownloadUrl && (
              <button className="mdr-btn-primary" onClick={() => openRelease(result.recommendedDownloadUrl!)}>
                下载 {result.installerType === "msi" ? "MSI" : "EXE"} 安装包
              </button>
            )}
            <button className={result.recommendedDownloadUrl ? "mdr-btn-secondary" : "mdr-btn-primary"}
              onClick={() => openRelease(result.releaseUrl)}>查看 GitHub 发布页</button>
            <button className="mdr-btn-secondary" onClick={() => {
              saveUpdateSettings({ ignoredUpdateVersion: ignored ? null : result.latestVersion });
              dismiss();
            }}>{ignored ? "恢复此版本提醒" : "忽略此版本"}</button>
          </div>
        </div>
      )}
    </section>
  );
}
