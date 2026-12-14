const dateTimeInputPattern = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

function partsInTimeZone(date: Date, timeZone: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date).reduce<Record<string, string>>((parts, part) => {
    if (part.type !== "literal") parts[part.type] = part.value;
    return parts;
  }, {});
}

function offsetMinutesAt(date: Date, timeZone: string) {
  const parts = partsInTimeZone(date, timeZone);
  const localAsUtc = Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour), Number(parts.minute), Number(parts.second),
  );
  return Math.round((localAsUtc - date.getTime()) / 60_000);
}

export function localDateTimeToIso(value: string, timeZoneValue: FormDataEntryValue | string | null | undefined) {
  const timeZone = String(timeZoneValue || "Asia/Kolkata");
  const match = dateTimeInputPattern.exec(value);
  if (!match) throw new Error("Enter a valid date and time");
  const [, year, month, day, hour, minute, second = "0"] = match;
  const components = [Number(year), Number(month), Number(day), Number(hour), Number(minute), Number(second)];
  const [y, m, d, h, min, sec] = components;
  const localAsUtc = Date.UTC(y, m - 1, d, h, min, sec);
  const check = new Date(localAsUtc);
  if (check.getUTCFullYear() !== y || check.getUTCMonth() + 1 !== m || check.getUTCDate() !== d || check.getUTCHours() !== h || check.getUTCMinutes() !== min) {
    throw new Error("Enter a valid date and time");
  }

  // Resolve the workspace wall-clock time to UTC, then re-check the offset for DST transitions.
  const firstOffset = offsetMinutesAt(new Date(localAsUtc), timeZone);
  let timestamp = localAsUtc - firstOffset * 60_000;
  const secondOffset = offsetMinutesAt(new Date(timestamp), timeZone);
  timestamp = localAsUtc - secondOffset * 60_000;
  const resolved = new Date(timestamp);
  const resolvedParts = partsInTimeZone(resolved, timeZone);
  if (
    Number(resolvedParts.year) !== y || Number(resolvedParts.month) !== m || Number(resolvedParts.day) !== d ||
    Number(resolvedParts.hour) !== h || Number(resolvedParts.minute) !== min
  ) throw new Error("This local time does not exist in the workspace time zone");
  return resolved.toISOString();
}

export function formatWorkspaceDateTime(value: string | null | undefined, timeZone = "Asia/Kolkata") {
  if (!value) return "Not recorded";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en-IN", { timeZone, dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function getWorkspaceDayRange(now: Date, timeZone = "Asia/Kolkata") {
  const parts = partsInTimeZone(now, timeZone);
  const year = Number(parts.year), month = Number(parts.month), day = Number(parts.day);
  const localMidnightAsUtc = Date.UTC(year, month - 1, day);
  const nextMidnightAsUtc = Date.UTC(year, month - 1, day + 1);
  const startOffset = offsetMinutesAt(new Date(localMidnightAsUtc), timeZone);
  const endOffset = offsetMinutesAt(new Date(nextMidnightAsUtc), timeZone);
  return {
    start: new Date(localMidnightAsUtc - startOffset * 60_000).toISOString(),
    end: new Date(nextMidnightAsUtc - endOffset * 60_000).toISOString(),
  };
}

export function formatWorkspaceDateTimeInput(value: string, timeZone = "Asia/Kolkata") {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = partsInTimeZone(date, timeZone);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}
