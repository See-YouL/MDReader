import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  Code2,
  FolderKanban,
  GitBranch,
  Globe,
  Languages,
  Palette,
  RefreshCw,
  Settings,
  Sparkles,
} from "lucide-react";
import type { ThemeSwitchMode } from "../core/theme/themeEngine";
import type { ResolvedAppearance } from "../core/theme/vscodeThemeAdapter";

export type SettingsSectionId =
  | "general"
  | "appearance"
  | "tabs"
  | "vscode"
  | "proxy"
  | "git"
  | "updates";

export type AppLocale = "zh-CN" | "en-US";

interface SettingsMenuPopoverProps {
  open: boolean;
  locale: AppLocale;
  themeMode: ThemeSwitchMode;
  appearance: ResolvedAppearance;
  labels: {
    allSettings: string;
    appearance: string;
    followSystem: string;
    lightMode: string;
    darkMode: string;
    scheduleMode: string;
    openAppearanceSettings: string;
    language: string;
    tabGrouping: string;
    vscodeIntegration: string;
    networkProxy: string;
    gitSettings: string;
    whatsNew: string;
    checkUpdates: string;
  };
  onClose: () => void;
  onOpenSettingsSection: (section: SettingsSectionId) => void;
  onSelectThemeMode: (mode: ThemeSwitchMode) => void;
  onSelectQuickAppearance: (appearance: ResolvedAppearance) => void;
  onSelectLocale: (locale: AppLocale) => void;
  onOpenReleaseNotes: () => void;
  onCheckUpdates: () => void;
}

export function SettingsMenuPopover({
  open,
  locale,
  themeMode,
  appearance,
  labels,
  onClose,
  onOpenSettingsSection,
  onSelectThemeMode,
  onSelectQuickAppearance,
  onSelectLocale,
  onOpenReleaseNotes,
  onCheckUpdates,
}: SettingsMenuPopoverProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [submenu, setSubmenu] = useState<"theme" | "language" | null>(null);

  useEffect(() => {
    if (!open) {
      setSubmenu(null);
      return;
    }
    const onPointerDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-settings-gear="true"]')) return;
      if (menuRef.current && target && !menuRef.current.contains(target)) {
        onClose();
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const isManualLight = themeMode === "manual" && appearance === "light";
  const isManualDark = themeMode === "manual" && appearance === "dark";

  return (
    <div
      ref={menuRef}
      className="mdr-settings-popover"
      role="menu"
      aria-label={labels.allSettings}
    >
      <button
        type="button"
        className="mdr-settings-menu-item"
        role="menuitem"
        onMouseEnter={() => setSubmenu(null)}
        onClick={() => {
          onClose();
          onOpenSettingsSection("general");
        }}
      >
        <Settings size={14} />
        <span className="mdr-settings-menu-label">{labels.allSettings}</span>
        <span className="mdr-settings-menu-shortcut">Ctrl+,</span>
      </button>

      <div className="mdr-context-sep" />

      {/* Submenu: Appearance & Theme */}
      <div
        className="mdr-settings-submenu-wrap"
        onMouseEnter={() => setSubmenu("theme")}
      >
        <button
          type="button"
          className={`mdr-settings-menu-item ${submenu === "theme" ? "is-open" : ""}`}
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={submenu === "theme"}
          onClick={() => setSubmenu((cur) => (cur === "theme" ? null : "theme"))}
        >
          <Palette size={14} />
          <span className="mdr-settings-menu-label">{labels.appearance}</span>
          <ChevronRight size={13} className="mdr-settings-menu-arrow" />
        </button>

        {submenu === "theme" && (
          <div className="mdr-settings-submenu" role="menu">
            <button
              type="button"
              className="mdr-settings-menu-item"
              role="menuitem"
              onClick={() => {
                onSelectThemeMode("system");
                onClose();
              }}
            >
              <span className="mdr-settings-check">
                {themeMode === "system" && <Check size={13} />}
              </span>
              <span className="mdr-settings-menu-label">{labels.followSystem}</span>
            </button>
            <button
              type="button"
              className="mdr-settings-menu-item"
              role="menuitem"
              onClick={() => {
                onSelectQuickAppearance("light");
                onClose();
              }}
            >
              <span className="mdr-settings-check">
                {isManualLight && <Check size={13} />}
              </span>
              <span className="mdr-settings-menu-label">{labels.lightMode}</span>
            </button>
            <button
              type="button"
              className="mdr-settings-menu-item"
              role="menuitem"
              onClick={() => {
                onSelectQuickAppearance("dark");
                onClose();
              }}
            >
              <span className="mdr-settings-check">
                {isManualDark && <Check size={13} />}
              </span>
              <span className="mdr-settings-menu-label">{labels.darkMode}</span>
            </button>
            <button
              type="button"
              className="mdr-settings-menu-item"
              role="menuitem"
              onClick={() => {
                onSelectThemeMode("schedule");
                onClose();
              }}
            >
              <span className="mdr-settings-check">
                {themeMode === "schedule" && <Check size={13} />}
              </span>
              <span className="mdr-settings-menu-label">{labels.scheduleMode}</span>
            </button>
            <div className="mdr-context-sep" />
            <button
              type="button"
              className="mdr-settings-menu-item"
              role="menuitem"
              onClick={() => {
                onClose();
                onOpenSettingsSection("appearance");
              }}
            >
              <span className="mdr-settings-check" />
              <span className="mdr-settings-menu-label">
                {labels.openAppearanceSettings}
              </span>
            </button>
          </div>
        )}
      </div>

      {/* Submenu: Language */}
      <div
        className="mdr-settings-submenu-wrap"
        onMouseEnter={() => setSubmenu("language")}
      >
        <button
          type="button"
          className={`mdr-settings-menu-item ${submenu === "language" ? "is-open" : ""}`}
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={submenu === "language"}
          onClick={() =>
            setSubmenu((cur) => (cur === "language" ? null : "language"))
          }
        >
          <Languages size={14} />
          <span className="mdr-settings-menu-label">{labels.language}</span>
          <ChevronRight size={13} className="mdr-settings-menu-arrow" />
        </button>

        {submenu === "language" && (
          <div className="mdr-settings-submenu" role="menu">
            <button
              type="button"
              className="mdr-settings-menu-item"
              role="menuitem"
              onClick={() => {
                onSelectLocale("zh-CN");
                onClose();
              }}
            >
              <span className="mdr-settings-check">
                {locale === "zh-CN" && <Check size={13} />}
              </span>
              <span className="mdr-settings-menu-label">简体中文</span>
            </button>
            <button
              type="button"
              className="mdr-settings-menu-item"
              role="menuitem"
              onClick={() => {
                onSelectLocale("en-US");
                onClose();
              }}
            >
              <span className="mdr-settings-check">
                {locale === "en-US" && <Check size={13} />}
              </span>
              <span className="mdr-settings-menu-label">English</span>
            </button>
          </div>
        )}
      </div>

      <div className="mdr-context-sep" />

      <button
        type="button"
        className="mdr-settings-menu-item"
        role="menuitem"
        onMouseEnter={() => setSubmenu(null)}
        onClick={() => {
          onClose();
          onOpenSettingsSection("tabs");
        }}
      >
        <FolderKanban size={14} />
        <span className="mdr-settings-menu-label">{labels.tabGrouping}</span>
      </button>

      <button
        type="button"
        className="mdr-settings-menu-item"
        role="menuitem"
        onMouseEnter={() => setSubmenu(null)}
        onClick={() => {
          onClose();
          onOpenSettingsSection("vscode");
        }}
      >
        <Code2 size={14} />
        <span className="mdr-settings-menu-label">{labels.vscodeIntegration}</span>
      </button>

      <button
        type="button"
        className="mdr-settings-menu-item"
        role="menuitem"
        onMouseEnter={() => setSubmenu(null)}
        onClick={() => {
          onClose();
          onOpenSettingsSection("proxy");
        }}
      >
        <Globe size={14} />
        <span className="mdr-settings-menu-label">{labels.networkProxy}</span>
      </button>

      <button
        type="button"
        className="mdr-settings-menu-item"
        role="menuitem"
        onMouseEnter={() => setSubmenu(null)}
        onClick={() => {
          onClose();
          onOpenSettingsSection("git");
        }}
      >
        <GitBranch size={14} />
        <span className="mdr-settings-menu-label">{labels.gitSettings}</span>
      </button>

      <div className="mdr-context-sep" />

      <button
        type="button"
        className="mdr-settings-menu-item"
        role="menuitem"
        onMouseEnter={() => setSubmenu(null)}
        onClick={() => {
          onClose();
          onOpenReleaseNotes();
        }}
      >
        <Sparkles size={14} />
        <span className="mdr-settings-menu-label">{labels.whatsNew}</span>
      </button>

      <button
        type="button"
        className="mdr-settings-menu-item"
        role="menuitem"
        onMouseEnter={() => setSubmenu(null)}
        onClick={() => {
          onClose();
          onCheckUpdates();
        }}
      >
        <RefreshCw size={14} />
        <span className="mdr-settings-menu-label">{labels.checkUpdates}</span>
      </button>
    </div>
  );
}
