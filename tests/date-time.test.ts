import { describe, expect, it } from "vitest";
import { formatWorkspaceDateTime, formatWorkspaceDateTimeInput, getWorkspaceDayRange, localDateTimeToIso } from "@/lib/date-time";

describe("workspace date and time handling", () => {
  it("converts an India-local form value to UTC", () => {
    expect(localDateTimeToIso("2026-12-01T15:30", "Asia/Kolkata")).toBe("2026-12-01T10:00:00.000Z");
  });

  it("formats timestamps and datetime-local values in the workspace zone", () => {
    expect(formatWorkspaceDateTime("2026-12-01T10:00:00.000Z", "Asia/Kolkata")).toContain("3:30 pm");
    expect(formatWorkspaceDateTimeInput("2026-12-01T10:00:00.000Z", "Asia/Kolkata")).toBe("2026-12-01T15:30");
  });

  it("calculates the local day boundary as a half-open UTC range", () => {
    expect(getWorkspaceDayRange(new Date("2026-12-01T10:00:00.000Z"), "Asia/Kolkata")).toEqual({
      start: "2026-11-30T18:30:00.000Z",
      end: "2026-12-01T18:30:00.000Z",
    });
  });

  it("rejects nonexistent wall-clock times during daylight-saving transitions", () => {
    expect(() => localDateTimeToIso("2026-03-08T02:30", "America/New_York")).toThrow();
  });
});
