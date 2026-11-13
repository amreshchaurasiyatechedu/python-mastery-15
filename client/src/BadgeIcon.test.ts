import { describe, expect, it } from "vitest";
import { getBadgeIconCode } from "./BadgeIcon";

describe("badge icon mapping", () => {
  it("maps known badge codes to their SVG icons", () => {
    expect(getBadgeIconCode("first_section")).toBe("first_section");
    expect(getBadgeIconCode("day_15_halfway")).toBe("day_15_halfway");
    expect(getBadgeIconCode("day_29_complete")).toBe("day_29_complete");
    expect(getBadgeIconCode("exam_passed")).toBe("exam_passed");
    for (let week = 1; week <= 6; week += 1) {
      expect(getBadgeIconCode(`week_${week}_complete`)).toBe(`week_${week}_complete`);
    }
    expect(getBadgeIconCode("course_finisher")).toBe("course_finisher");
  });

  it("uses a lock for locked badges and a safe default for unknown codes", () => {
    expect(getBadgeIconCode("first_section", true)).toBe("locked");
    expect(getBadgeIconCode("unrecognized-badge")).toBe("default");
  });
});
