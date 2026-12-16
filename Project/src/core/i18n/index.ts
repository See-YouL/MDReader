import { useSettingsStore } from "../../stores/settingsStore";
import { enUS } from "./en-US";
import { zhCN, type I18nMessages } from "./zh-CN";

export type AppLocale = "zh-CN" | "en-US";

type DeepString<T> = {
  [K in keyof T]: T[K] extends string ? string : DeepString<T[K]>;
};

export type LocaleBundle = DeepString<I18nMessages>;

export const LOCALE_BUNDLES: Record<AppLocale, LocaleBundle> = {
  "zh-CN": zhCN,
  "en-US": enUS,
};

export function getMessages(locale: AppLocale): LocaleBundle {
  return LOCALE_BUNDLES[locale] ?? zhCN;
}

export function formatMessage(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    params[key] !== undefined ? String(params[key]) : `{${key}}`
  );
}

export function useI18n() {
  const locale = useSettingsStore((s) => s.locale);
  const setLocale = useSettingsStore((s) => s.setLocale);
  const messages = getMessages(locale);
  return {
    locale,
    setLocale,
    messages,
    format: formatMessage,
  };
}
