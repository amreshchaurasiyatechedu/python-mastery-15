export interface LearningSessionRecord {
  session_id: string;
  day_number: number | null;
  started_at: string;
  ended_at: string | null;
  last_heartbeat_at: string;
  active_seconds: number;
}

export interface StudyWindow {
  studyMinutesByDate: Array<{ date: string; minutes: number }>;
  studySessions: Array<{
    sessionId: string;
    dayNumber: number | null;
    startedAt: string;
    endedAt: string | null;
    lastHeartbeatAt: string;
    activeMinutes: number;
    active: boolean;
  }>;
  studyHeatmap: Array<{ weekday: string; hour: number; sessionsStarted: number }>;
}

const weekdayNames = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekdayIndex = new Map(weekdayNames.map((day, index) => [day, index]));

function localDateKey(value: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function localHourAndWeekday(value: string, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const weekday = parts.find((part) => part.type === "weekday")?.value ?? "";
  const hour = Number(parts.find((part) => part.type === "hour")?.value);
  return { weekdayIndex: weekdayIndex.get(weekday), hour };
}

function dateKeys(from: string, to: string) {
  const start = new Date(`${from}T00:00:00.000Z`);
  const end = new Date(`${to}T00:00:00.000Z`);
  const values: string[] = [];
  for (let cursor = start; cursor <= end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    values.push(cursor.toISOString().slice(0, 10));
  }
  return values;
}

export function buildStudyWindow(
  sessions: LearningSessionRecord[],
  from: string,
  to: string,
  timeZone: string,
): StudyWindow {
  const minutesByDate = new Map(dateKeys(from, to).map((date) => [date, 0]));
  const heatmap = weekdayNames.flatMap((weekday) => (
    Array.from({ length: 24 }, (_, hour) => ({ weekday, hour, sessionsStarted: 0 }))
  ));
  const heatmapIndex = new Map(heatmap.map((cell, index) => [`${cell.weekday}:${cell.hour}`, index]));
  const studySessions = sessions.flatMap((session) => {
    const date = localDateKey(session.started_at, timeZone);
    if (date < from || date > to) return [];
    minutesByDate.set(date, (minutesByDate.get(date) ?? 0) + session.active_seconds / 60);
    const localTime = localHourAndWeekday(session.started_at, timeZone);
    if (localTime.weekdayIndex !== undefined && Number.isInteger(localTime.hour) && localTime.hour >= 0 && localTime.hour < 24) {
      const index = heatmapIndex.get(`${weekdayNames[localTime.weekdayIndex]}:${localTime.hour}`);
      if (index !== undefined) heatmap[index]!.sessionsStarted += 1;
    }
    return [{
      sessionId: session.session_id,
      dayNumber: session.day_number,
      startedAt: session.started_at,
      endedAt: session.ended_at,
      lastHeartbeatAt: session.last_heartbeat_at,
      activeMinutes: Math.round(session.active_seconds / 60),
      active: session.ended_at === null,
    }];
  });

  return {
    studyMinutesByDate: [...minutesByDate].map(([date, minutes]) => ({ date, minutes: Math.round(minutes) })),
    studySessions,
    studyHeatmap: heatmap,
  };
}
