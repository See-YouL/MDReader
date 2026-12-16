"use strict";

const vscode = require("vscode");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const VIEW_TYPE = "mdreader.externalOpener";

function getConfig() {
  const cfg = vscode.workspace.getConfiguration("mdreader");
  return {
    executablePath: (cfg.get("executablePath") || "").trim(),
    autoClosePlaceholderTab: cfg.get("autoClosePlaceholderTab", true),
  };
}

function launchMDReader(filePath, onError) {
  const { executablePath } = getConfig();
  if (!executablePath) {
    const msg =
      "未配置 MDReader.exe 路径。请打开 MDReader 设置页点击「一键设为 VS Code 默认打开方式」。";
    if (onError) onError(msg);
    return { ok: false, error: msg, executablePath: "" };
  }

  if (!fs.existsSync(executablePath)) {
    const msg = `找不到 MDReader 可执行文件：${executablePath}。请在 MDReader 设置页点击「更新路径」。`;
    if (onError) onError(msg);
    return { ok: false, error: msg, executablePath };
  }

  try {
    const child = spawn(executablePath, [filePath], {
      detached: true,
      stdio: "ignore",
      windowsHide: false,
    });
    child.on("error", (err) => {
      const msg = `启动 MDReader 失败：${err && err.message ? err.message : String(err)}`;
      if (onError) onError(msg);
    });
    child.unref();
    return { ok: true, error: null, executablePath };
  } catch (err) {
    const msg = `启动 MDReader 失败：${err && err.message ? err.message : String(err)}`;
    if (onError) onError(msg);
    return { ok: false, error: msg, executablePath };
  }
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function renderWebviewHtml(filePath, statusText, isError) {
  const nonce = crypto.randomBytes(16).toString("hex");
  const fileName = path.basename(filePath);
  const badgeColor = isError
    ? "var(--vscode-errorForeground, #f48771)"
    : "var(--vscode-charts-green, #4ec9b0)";

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}';" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>MDReader</title>
  <style>
    body {
      font-family: var(--vscode-font-family, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif);
      color: var(--vscode-foreground);
      background: var(--vscode-editor-background);
      margin: 0;
      padding: 32px 24px;
      display: flex;
      justify-content: center;
      align-items: flex-start;
    }
    .card {
      max-width: 560px;
      width: 100%;
      border: 1px solid var(--vscode-panel-border, rgba(128, 128, 128, 0.35));
      border-radius: 10px;
      padding: 20px 24px;
      background: var(--vscode-sideBar-background, rgba(128, 128, 128, 0.06));
    }
    h2 {
      margin: 0 0 8px 0;
      font-size: 16px;
      font-weight: 600;
    }
    .status {
      font-size: 13px;
      color: ${badgeColor};
      margin: 0 0 12px 0;
      line-height: 1.5;
    }
    .path {
      font-family: var(--vscode-editor-font-family, monospace);
      font-size: 12px;
      padding: 8px 10px;
      border-radius: 6px;
      background: var(--vscode-textCodeBlock-background, rgba(128, 128, 128, 0.14));
      word-break: break-all;
      margin-bottom: 16px;
    }
    .actions {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    button {
      border: none;
      border-radius: 5px;
      padding: 7px 14px;
      font-size: 13px;
      cursor: pointer;
    }
    .primary {
      background: var(--vscode-button-background);
      color: var(--vscode-button-foreground);
    }
    .primary:hover {
      background: var(--vscode-button-hoverBackground);
    }
    .secondary {
      background: var(--vscode-button-secondaryBackground);
      color: var(--vscode-button-secondaryForeground);
    }
    .secondary:hover {
      background: var(--vscode-button-secondaryHoverBackground);
    }
  </style>
</head>
<body>
  <div class="card">
    <h2>${escapeHtml(fileName)}</h2>
    <p class="status">${escapeHtml(statusText)}</p>
    <div class="path">${escapeHtml(filePath)}</div>
    <div class="actions">
      <button class="primary" id="btn-reopen">在 MDReader 中打开</button>
      <button class="secondary" id="btn-text">改用 VS Code 文本编辑器打开</button>
    </div>
  </div>
  <script nonce="${nonce}">
    const vscode = acquireVsCodeApi();
    document.getElementById("btn-reopen").addEventListener("click", () => {
      vscode.postMessage({ type: "reopen" });
    });
    document.getElementById("btn-text").addEventListener("click", () => {
      vscode.postMessage({ type: "openTextEditor" });
    });
  </script>
</body>
</html>`;
}

class MDReaderCustomEditorProvider {
  openCustomDocument(uri) {
    return {
      uri,
      dispose() {},
    };
  }

  resolveCustomEditor(document, webviewPanel) {
    const filePath = document.uri.fsPath;
    const { autoClosePlaceholderTab } = getConfig();
    webviewPanel.webview.options = { enableScripts: true };

    let disposed = false;
    let closeTimer = null;

    webviewPanel.onDidDispose(() => {
      disposed = true;
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
    });

    const handleAsyncError = (errorMsg) => {
      if (closeTimer) {
        clearTimeout(closeTimer);
        closeTimer = null;
      }
      if (!disposed) {
        webviewPanel.webview.html = renderWebviewHtml(filePath, errorMsg, true);
      }
      vscode.window.showErrorMessage(errorMsg);
    };

    const result = launchMDReader(filePath, handleAsyncError);
    if (result.ok) {
      webviewPanel.webview.html = renderWebviewHtml(
        filePath,
        "已发送至 MDReader 打开。",
        false
      );
      if (autoClosePlaceholderTab) {
        closeTimer = setTimeout(() => {
          if (!disposed) {
            webviewPanel.dispose();
          }
        }, 80);
      }
    } else {
      webviewPanel.webview.html = renderWebviewHtml(
        filePath,
        result.error || "无法启动 MDReader。",
        true
      );
    }

    webviewPanel.webview.onDidReceiveMessage(async (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.type === "reopen") {
        const retry = launchMDReader(filePath, handleAsyncError);
        if (retry.ok && !disposed) {
          webviewPanel.webview.html = renderWebviewHtml(
            filePath,
            "已重新发送至 MDReader 打开。",
            false
          );
        }
      } else if (msg.type === "openTextEditor") {
        await vscode.commands.executeCommand(
          "vscode.openWith",
          document.uri,
          "default"
        );
        if (!disposed) {
          webviewPanel.dispose();
        }
      }
    });
  }
}

function activate(context) {
  const provider = new MDReaderCustomEditorProvider();
  context.subscriptions.push(
    vscode.window.registerCustomEditorProvider(VIEW_TYPE, provider, {
      supportsMultipleEditorsPerDocument: false,
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand("mdreader.openInMDReader", (uri) => {
      const targetUri =
        uri ||
        (vscode.window.activeTextEditor &&
          vscode.window.activeTextEditor.document &&
          vscode.window.activeTextEditor.document.uri);

      if (!targetUri || targetUri.scheme !== "file") {
        vscode.window.showWarningMessage("当前没有可发送到 MDReader 的本地文件。");
        return;
      }

      launchMDReader(targetUri.fsPath, (errMsg) => {
        vscode.window.showErrorMessage(errMsg);
      });
    })
  );
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
};
