import type { ReactNode } from "react";

const badgeGlyphs: Record<string, ReactNode> = {
  first_section: <><path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Z" /><path d="m19 14 .9 2.1L22 17l-2.1.9L19 20l-.9-2.1L16 17l2.1-.9L19 14Z" /></>,
  first_code: <><path d="m8 5-6 7 6 7M16 5l6 7-6 7M14 4l-4 16" /></>,
  streak_3: <><path d="M12 22c4 0 7-2.8 7-6.8 0-3.2-1.8-5.4-4.2-8.2-.2 2.2-1.1 3.6-2.3 4.3C12 8.1 10.4 5.3 8 3 8 7 5 10.2 5 15.2 5 19.2 8 22 12 22Z" /><path d="M12 22c-1.8-1-2.6-2.2-2.6-3.8 0-1.3.8-2.4 2-3.6.1 1.2.6 2 1.4 2.5.8-1 1.1-1.8 1.2-2.8 1.1 1.2 1.6 2.3 1.6 3.8 0 1.7-1.3 3.2-3.6 3.9Z" /></>,
  streak_7: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" />,
  streak_14: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" /></>,
  loop_master: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9A7 7 0 0 1 18 6l2 1M4 17l2 1a7 7 0 0 0 12.4-3" /></>,
  perfect_quiz: <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>,
  no_hint_solver: <><path d="M9 18h6m-5 4h4m-5-7.5a7 7 0 1 1 6 0c-.8.5-1 1.1-1 1.5h-4c0-.4-.2-1-1-1.5Z" /><path d="M10 10a2 2 0 0 1 4 0" /></>,
  bug_hunter: <><path d="M8 8 6 6m10 2 2-2M5 13H3m18 0h-2M5 18l2-1m10 0 2 1" /><rect x="7" y="7" width="10" height="14" rx="5" /><path d="M12 7V4m-3 0h6M12 10v8" /></>,
  day_7_halfway: <><path d="M5 21V4m1 1h12l-2.5 4L18 13H6" /></>,
  day_15_halfway: <><path d="M5 21V4m1 1h12l-2.5 4L18 13H6" /><path d="m9 10 2 2 4-4" /></>,
  three_solutions: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="m3 6 1 1 2-2m-3 7 1 1 2-2m-3 7 1 1 2-2" /></>,
  quiz_trio: <><path d="M9 6h11M9 12h11M9 18h11" /><path d="m3 6 1 1 2-2m-3 7 1 1 2-2m-3 7 1 1 2-2" /></>,
  day_14_complete: <><path d="M8 21h8m-4-4v4m-6-18h12v5a6 6 0 0 1-12 0V3Z" /><path d="M6 5H3v2a4 4 0 0 0 4 4m11-6h3v2a4 4 0 0 1-4 4" /></>,
  day_29_complete: <><path d="M8 21h8m-4-4v4m-6-18h12v5a6 6 0 0 1-12 0V3Z" /><path d="M6 5H3v2a4 4 0 0 0 4 4m11-6h3v2a4 4 0 0 1-4 4" /></>,
  exam_passed: <><circle cx="12" cy="9" r="6" /><path d="m8.2 14-1.4 8L12 19l5.2 3-1.4-8" /><path d="m10 9 1.3 1.3L14 7.5" /></>,
  week_1_complete: <><path d="m5 12 4 4L19 6" /><circle cx="12" cy="12" r="9" /></>,
  week_2_complete: <><path d="M7 3h10v5H7zM4 10h10v5H4zM10 17h10v4H10z" /></>,
  week_3_complete: <><path d="M5 20V11m7 9V5m7 15v-7" /><path d="M3 20h18" /></>,
  week_4_complete: <><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9A7 7 0 0 1 18 6l2 1M4 17l2 1a7 7 0 0 0 12.4-3" /></>,
  week_5_complete: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m16 16 5 5M8 10.5h5m-2.5-2.5v5" /></>,
  week_6_complete: <><path d="M8 21h8m-4-4v4m-6-18h12v5a6 6 0 0 1-12 0V3Z" /><path d="M6 5H3v2a4 4 0 0 0 4 4m11-6h3v2a4 4 0 0 1-4 4" /></>,
  course_finisher: <><path d="m12 3 2.4 5 5.5.8-4 3.9.9 5.5-4.8-2.6-4.8 2.6.9-5.5-4-3.9 5.5-.8L12 3Z" /><path d="m8 17-1 5 5-2.5 5 2.5-1-5" /></>,
};

export function getBadgeIconCode(code: string, locked = false): string {
  if (locked) return "locked";
  return Object.prototype.hasOwnProperty.call(badgeGlyphs, code) ? code : "default";
}

export default function BadgeIcon({ code, locked = false }: { code: string; locked?: boolean }) {
  const iconCode = getBadgeIconCode(code, locked);
  return (
    <svg
      className="badge-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {iconCode === "locked"
        ? <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v3" /></>
        : iconCode === "default"
          ? <><circle cx="12" cy="12" r="9" /><path d="m8 12 2.5 2.5L16 9" /></>
          : badgeGlyphs[iconCode]}
    </svg>
  );
}
