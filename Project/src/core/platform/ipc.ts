import { invoke } from "@tauri-apps/api/core";

export interface PingResponse {
  reply: string;
  serverTimestampMs: number;
}

export interface PlatformCapabilities {
  gitCli: boolean;
  nativePdfExport: boolean;
  singleInstance: boolean;
}

export interface RuntimeInfo {
  appName: string;
  appVersion: string;
  os: string;
  arch: string;
  debug: boolean;
  capabilities: PlatformCapabilities;
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export async function pingBackend(message?: string): Promise<PingResponse> {
  if (!isTauriRuntime()) {
    throw new Error("当前未运行在 Tauri 桌面运行时环境中");
  }
  return invoke<PingResponse>("ping_backend", { message });
}

export async function getRuntimeInfo(): Promise<RuntimeInfo> {
  if (!isTauriRuntime()) {
    throw new Error("当前未运行在 Tauri 桌面运行时环境中");
  }
  return invoke<RuntimeInfo>("get_runtime_info");
}
