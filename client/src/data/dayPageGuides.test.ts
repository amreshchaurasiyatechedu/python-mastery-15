import { describe, expect, it } from "vitest";
import { EXAM_DAY, LEARNING_DAYS } from "@python-mastery/contracts";
import { dayPageGuides } from "./dayPageGuides";

describe("learning day guides", () => {
  it("provides a two-hour estimate and a goal for every learning day", () => {
    for (let day = 1; day < EXAM_DAY; day += 1) {
      expect(day).toBeLessThanOrEqual(LEARNING_DAYS);
      expect(dayPageGuides[day]?.estimatedMinutes).toBe(120);
      expect(dayPageGuides[day]?.goal).toBeTruthy();
      expect(dayPageGuides[day]?.build).toBeTruthy();
    }
  });
});
