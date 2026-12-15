import type { ResolvedAppearance } from "./vscodeThemeAdapter";

export interface ScheduleResolution {
  appearance: ResolvedAppearance;
  nextSwitchAt: Date;
  delayMs: number;
}

/**
 * Parse "HH:MM" (24h) into minutes from midnight [0, 1439].
 */
export function parseTimeToMinutes(value: string, fallbackMinutes: number): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return fallbackMinutes;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  ) {
    return fallbackMinutes;
  }
  return hours * 60 + minutes;
}

function buildDateAtMinutes(base: Date, totalMinutes: number, dayOffset: number): Date {
  const next = new Date(base.getTime());
  next.setDate(next.getDate() + dayOffset);
  next.setHours(Math.floor(totalMinutes / 60), totalMinutes % 60, 0, 0);
  return next;
}

/**
 * Determine whether `now` falls in the light or dark interval and compute
 * the exact next boundary Date (handles both normal and midnight-crossing ranges).
 */
export function resolveScheduledAppearance(
  now: Date,
  lightStartStr: string,
  darkStartStr: string
): ScheduleResolution {
  const lightStart = parseTimeToMinutes(lightStartStr, 7 * 60);
  const darkStart = parseTimeToMinutes(darkStartStr, 19 * 60);

  if (lightStart === darkStart) {
    const tomorrow = buildDateAtMinutes(now, lightStart, 1);
    return {
      appearance: "light",
      nextSwitchAt: tomorrow,
      delayMs: Math.max(1000, tomorrow.getTime() - now.getTime()),
    };
  }

  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  let appearance: ResolvedAppearance;
  let nextSwitchAt: Date;

  if (lightStart < darkStart) {
    // Standard daytime light: [lightStart, darkStart) -> light; otherwise dark
    if (nowMinutes >= lightStart && nowMinutes < darkStart) {
      appearance = "light";
      nextSwitchAt = buildDateAtMinutes(now, darkStart, 0);
    } else if (nowMinutes < lightStart) {
      appearance = "dark";
      nextSwitchAt = buildDateAtMinutes(now, lightStart, 0);
    } else {
      appearance = "dark";
      nextSwitchAt = buildDateAtMinutes(now, lightStart, 1);
    }
  } else {
    // Midnight-crossing light: [darkStart, lightStart) -> dark; otherwise light
    if (nowMinutes >= darkStart && nowMinutes < lightStart) {
      appearance = "dark";
      nextSwitchAt = buildDateAtMinutes(now, lightStart, 0);
    } else if (nowMinutes < darkStart) {
      appearance = "light";
      nextSwitchAt = buildDateAtMinutes(now, darkStart, 0);
    } else {
      appearance = "light";
      nextSwitchAt = buildDateAtMinutes(now, darkStart, 1);
    }
  }

  // Add small 250ms buffer so wall clock is strictly past the minute boundary when firing
  const delayMs = Math.max(1000, nextSwitchAt.getTime() - now.getTime() + 250);
  return { appearance, nextSwitchAt, delayMs };
}
