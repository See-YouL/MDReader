import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  FileDown,
  FolderOpen,
  X,
} from "lucide-react";
import {
  exportDocumentPdf,
  setWindowZoom,
  openLocalPath,
  pickSavePdfPath,
  revealInFileManager,
} from "../core/platform/ipc";
import {
  themeEngine,
  WCAG_LIGHT_THEME_ID,
} from "../core/theme/themeEngine";
import { applyThemeToDocument } from "../core/theme/vscodeThemeAdapter";
import { useSettingsStore } from "../stores/settingsStore";

interface PdfExportModalProps {
  open: boolean;
  documentTitle: string;
  onBeforeExportPrepare: () => Promise<() => void>;
  onClose: () => void;
}

function waitAnimationFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    let remaining = count;
    const step = () => {
      remaining -= 1;
      if (remaining <= 0) resolve();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

async function waitForPrintAssetsReady(): Promise<void> {
  const deadline = performance.now() + 4000;

  while (performance.now() < deadline) {
    const loadingMermaid = document.querySelector(".mdr-mermaid-loading");
    const images = Array.from(
      document.querySelectorAll<HTMLImageElement>(".mdr-markdown-body img")
    );
    const pendingImages = images.some(
      (img) => img.src && !img.complete && !img.classList.contains("mdr-img-missing")
    );
    if (!loadingMermaid && !pendingImages) {
      break;
    }
    await new Promise((r) => window.setTimeout(r, 120));
  }

  if (document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness errors
    }
  }
  await waitAnimationFrames(3);
}

export function PdfExportModal({
  open,
  documentTitle,
  onBeforeExportPrepare,
  onClose,
}: PdfExportModalProps) {
  const [paperSize, setPaperSize] = useState<"a4" | "letter">("a4");
  const [landscape, setLandscape] = useState(false);
  const [marginMm, setMarginMm] = useState(16);
  const [printTheme, setPrintTheme] = useState<"wcag-light" | "current">(
    "wcag-light"
  );
  const [printBackground, setPrintBackground] = useState(true);
  const [displayHeaderFooter, setDisplayHeaderFooter] = useState(false);

  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportedPath, setExportedPath] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setExportedPath(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !exporting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, exporting, onClose]);

  if (!open) return null;

  const handleExport = async () => {
    setError(null);
    setExportedPath(null);

    const outputPath = await pickSavePdfPath(documentTitle);
    if (!outputPath) return;

    setExporting(true);
    let restoreView: (() => void) | null = null;
    const resetZoom = useSettingsStore.getState().uiFontScale !== 1;
    const prevApplied = useSettingsStore.getState().appliedTheme;
    const switchedToLight =
      printTheme === "wcag-light" && prevApplied.appearance !== "light";

    try {
      if (resetZoom) await setWindowZoom(1);
      restoreView = await onBeforeExportPrepare();

      if (switchedToLight) {
        const lightTheme = themeEngine.getTheme(WCAG_LIGHT_THEME_ID);
        if (lightTheme) {
          applyThemeToDocument(lightTheme);
          useSettingsStore.setState({
            appliedTheme: {
              ...prevApplied,
              theme: lightTheme,
              appearance: "light",
            },
          });
        }
      }

      document.body.classList.add("mdr-printing");
      await waitForPrintAssetsReady();

      const saved = await exportDocumentPdf({
        outputPath,
        paperSize,
        landscape,
        marginMm,
        printBackground,
        displayHeaderFooter,
      });

      setExportedPath(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      document.body.classList.remove("mdr-printing");
      if (switchedToLight) {
        useSettingsStore.getState().syncAppliedTheme();
      }
      if (resetZoom) await setWindowZoom(useSettingsStore.getState().uiFontScale).catch(console.error);
      restoreView?.();
      setExporting(false);
    }
  };

  return (
    <div
      className="mdr-modal-backdrop mdr-no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mdr-pdf-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !exporting) onClose();
      }}
    >
      <div className="mdr-modal mdr-pdf-modal">
        <div className="mdr-modal-header mdr-pdf-modal-header">
          <div className="mdr-pdf-title-group">
            <FileDown size={18} className="mdr-text-accent" />
            <h3 id="mdr-pdf-title">导出原生矢量 PDF</h3>
          </div>
          <button
            type="button"
            className="mdr-mini-btn"
            disabled={exporting}
            onClick={onClose}
            aria-label="关闭"
          >
            <X size={15} />
          </button>
        </div>

        <div className="mdr-pdf-form">
          <div className="mdr-form-row">
            <label className="mdr-field">
              <span>纸张尺寸</span>
              <select
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value as "a4" | "letter")}
                disabled={exporting}
              >
                <option value="a4">A4 (210 × 297 mm)</option>
                <option value="letter">Letter (8.5 × 11 in)</option>
              </select>
            </label>

            <label className="mdr-field">
              <span>页面方向</span>
              <select
                value={landscape ? "landscape" : "portrait"}
                onChange={(e) => setLandscape(e.target.value === "landscape")}
                disabled={exporting}
              >
                <option value="portrait">纵向（Portrait）</option>
                <option value="landscape">横向（Landscape）</option>
              </select>
            </label>
          </div>

          <div className="mdr-form-row">
            <label className="mdr-field">
              <span>页边距</span>
              <select
                value={String(marginMm)}
                onChange={(e) => setMarginMm(Number(e.target.value))}
                disabled={exporting}
              >
                <option value="10">窄边距（10 mm）</option>
                <option value="16">标准边距（16 mm）</option>
                <option value="22">宽边距（22 mm）</option>
              </select>
            </label>

            <label className="mdr-field">
              <span>打印主题</span>
              <select
                value={printTheme}
                onChange={(e) =>
                  setPrintTheme(e.target.value as "wcag-light" | "current")
                }
                disabled={exporting}
              >
                <option value="wcag-light">WCAG Light 浅色打印（推荐）</option>
                <option value="current">跟随当前工作台主题</option>
              </select>
            </label>
          </div>

          <div className="mdr-pdf-checkboxes">
            <label className="mdr-checkbox-label">
              <input
                type="checkbox"
                checked={printBackground}
                onChange={(e) => setPrintBackground(e.target.checked)}
                disabled={exporting}
              />
              <span>保留代码块、表格表头与引用底色</span>
            </label>

            <label className="mdr-checkbox-label">
              <input
                type="checkbox"
                checked={displayHeaderFooter}
                onChange={(e) => setDisplayHeaderFooter(e.target.checked)}
                disabled={exporting}
              />
              <span>显示默认页眉与页脚页码</span>
            </label>
          </div>
        </div>

        {error && <div className="mdr-inline-error">{error}</div>}

        {exportedPath && (
          <div className="mdr-pdf-success">
            <div className="mdr-pdf-success-row">
              <CheckCircle2 size={15} />
              <span>PDF 导出成功：{exportedPath}</span>
            </div>
            <div className="mdr-pdf-success-actions">
              <button
                type="button"
                className="mdr-btn-primary mdr-btn-compact"
                onClick={() => void openLocalPath(exportedPath)}
              >
                <ExternalLink size={12} />
                <span>打开 PDF</span>
              </button>
              <button
                type="button"
                className="mdr-btn-secondary mdr-btn-compact"
                onClick={() => void revealInFileManager(exportedPath)}
              >
                <FolderOpen size={12} />
                <span>在文件夹中显示</span>
              </button>
            </div>
          </div>
        )}

        <div className="mdr-modal-actions">
          <button
            type="button"
            className="mdr-btn-secondary"
            disabled={exporting}
            onClick={onClose}
          >
            关闭
          </button>
          <button
            type="button"
            className="mdr-btn-primary"
            disabled={exporting}
            onClick={() => void handleExport()}
          >
            <FileDown size={14} />
            <span>{exporting ? "正在渲染并导出..." : "选择位置并导出 PDF"}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
