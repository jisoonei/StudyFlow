import type {
  backendInterface,
  Goal,
  Session,
  Subject,
  UserProfile,
  UserRole,
} from "../backend.d";

/**
 * In-memory mock backend.
 *
 * Activated by VITE_USE_MOCK=true (see maybeLoadMockBackend() in src/config.ts).
 * It lets the whole frontend run without the ICP/Motoko stack.
 *
 * The method signatures below ARE the API contract that the future
 * Python + FastAPI + SQL Server backend must implement.
 *
 * NOTE on units: the Motoko backend uses nanosecond timestamps and bigint
 * numbers. The HTTP/JSON backend will use milliseconds and plain numbers;
 * the conversion will happen in the API client layer.
 */

const MOCK_PRINCIPAL = "mock-user-principal" as unknown as Subject["owner"];

const NANOS_PER_MS = 1_000_000n;

function nowNs(): bigint {
  return BigInt(Date.now()) * NANOS_PER_MS;
}

function nsHoursAgo(hours: number): bigint {
  return BigInt(Date.now() - hours * 3_600_000) * NANOS_PER_MS;
}

function nsAtDaysAgo(daysAgo: number, hour: number, minute = 0): bigint {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return BigInt(d.getTime()) * NANOS_PER_MS;
}

// ---- Seed state -----------------------------------------------------------

let nextSubjectId = 3n;
let nextSessionId = 10n;

const subjects: Subject[] = [
  {
    id: 0n,
    name: "数学",
    color: "#6366f1",
    dailyGoal: 60n,
    owner: MOCK_PRINCIPAL,
  },
  {
    id: 1n,
    name: "英语",
    color: "#ec4899",
    dailyGoal: 45n,
    owner: MOCK_PRINCIPAL,
  },
  {
    id: 2n,
    name: "编程",
    color: "#10b981",
    dailyGoal: 90n,
    owner: MOCK_PRINCIPAL,
  },
];

const sessions: Session[] = [
  // today
  {
    id: 0n,
    subjectId: 2n,
    duration: 50n,
    notes: "完成了 FastAPI 路由章节",
    timestamp: nsHoursAgo(2),
    owner: MOCK_PRINCIPAL,
  },
  {
    id: 1n,
    subjectId: 0n,
    duration: 35n,
    notes: undefined,
    timestamp: nsHoursAgo(6),
    owner: MOCK_PRINCIPAL,
  },
  // yesterday
  {
    id: 2n,
    subjectId: 0n,
    duration: 60n,
    notes: "微积分练习题",
    timestamp: nsAtDaysAgo(1, 10),
    owner: MOCK_PRINCIPAL,
  },
  {
    id: 3n,
    subjectId: 1n,
    duration: 30n,
    notes: undefined,
    timestamp: nsAtDaysAgo(1, 15),
    owner: MOCK_PRINCIPAL,
  },
  // 2 days ago
  {
    id: 4n,
    subjectId: 2n,
    duration: 90n,
    notes: "搭建了 react-query 的 mutation hooks",
    timestamp: nsAtDaysAgo(2, 9),
    owner: MOCK_PRINCIPAL,
  },
  // 3 days ago
  {
    id: 5n,
    subjectId: 1n,
    duration: 45n,
    notes: "作文写作练习",
    timestamp: nsAtDaysAgo(3, 11),
    owner: MOCK_PRINCIPAL,
  },
  {
    id: 6n,
    subjectId: 0n,
    duration: 25n,
    notes: undefined,
    timestamp: nsAtDaysAgo(3, 16),
    owner: MOCK_PRINCIPAL,
  },
  // 4 days ago
  {
    id: 7n,
    subjectId: 2n,
    duration: 40n,
    notes: undefined,
    timestamp: nsAtDaysAgo(4, 14),
    owner: MOCK_PRINCIPAL,
  },
  // 5 days ago
  {
    id: 8n,
    subjectId: 0n,
    duration: 70n,
    notes: "线性代数复习",
    timestamp: nsAtDaysAgo(5, 10),
    owner: MOCK_PRINCIPAL,
  },
  // 6 days ago
  {
    id: 9n,
    subjectId: 1n,
    duration: 40n,
    notes: "词汇 + 听力训练",
    timestamp: nsAtDaysAgo(6, 20),
    owner: MOCK_PRINCIPAL,
  },
];

let goal: Goal | null = { dailyMinutes: 120n, owner: MOCK_PRINCIPAL };
let profile: UserProfile | null = { name: "学习喵" };

// ---- Stats (mirrors backend getCurrentStats, with a real streak) ----------

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function computeStats(): {
  streak: bigint;
  totalToday: bigint;
  totalWeek: bigint;
} {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayStartNs = BigInt(startOfToday.getTime()) * NANOS_PER_MS;
  const dayNs = 24n * 60n * 60n * 1000n * NANOS_PER_MS;

  let totalToday = 0n;
  let totalWeek = 0n;
  const studyDays = new Set<string>();

  for (const s of sessions) {
    if (s.timestamp >= todayStartNs) {
      totalToday += s.duration;
    }
    if (s.timestamp >= todayStartNs - 6n * dayNs) {
      totalWeek += s.duration;
    }
    studyDays.add(dayKey(new Date(Number(s.timestamp / NANOS_PER_MS))));
  }

  let streak = 0n;
  const cursor = new Date();
  while (studyDays.has(dayKey(cursor))) {
    streak += 1n;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { streak, totalToday, totalWeek };
}

// ---- Mock implementation --------------------------------------------------

export const mockBackend: backendInterface & {
  _initializeAccessControlWithSecret: (secret: string) => Promise<void>;
} = {
  // Subjects
  async addSubject(name, color, dailyGoal) {
    const id = nextSubjectId;
    nextSubjectId += 1n;
    subjects.push({
      id,
      name,
      color,
      dailyGoal: dailyGoal ?? undefined,
      owner: MOCK_PRINCIPAL,
    });
    return id;
  },

  async getSubjects() {
    return subjects;
  },

  async deleteSubject(subjectId) {
    const index = subjects.findIndex((s) => s.id === subjectId);
    if (index >= 0) subjects.splice(index, 1);
  },

  // Sessions
  async addSession(subjectId, duration, notes) {
    const id = nextSessionId;
    nextSessionId += 1n;
    sessions.push({
      id,
      subjectId,
      duration,
      notes: notes ?? undefined,
      timestamp: nowNs(),
      owner: MOCK_PRINCIPAL,
    });
    return id;
  },

  async getSessions() {
    return sessions;
  },

  async deleteSession(sessionId) {
    const index = sessions.findIndex((s) => s.id === sessionId);
    if (index >= 0) sessions.splice(index, 1);
  },

  // Goal
  async setGoal(dailyMinutes) {
    goal = { dailyMinutes, owner: MOCK_PRINCIPAL };
  },

  async getGoal() {
    return goal;
  },

  // Profile
  async getCallerUserProfile() {
    return profile;
  },

  async saveCallerUserProfile(newProfile) {
    profile = newProfile;
  },

  async getUserProfile() {
    return profile;
  },

  // Stats
  async getCurrentStats() {
    return computeStats();
  },

  // Authorization (not used in single-user mock mode)
  async getCallerUserRole() {
    return "user" as UserRole;
  },

  async isCallerAdmin() {
    return false;
  },

  async assignCallerUserRole() {
    // no-op
  },

  async _initializeAccessControlWithSecret() {
    // no-op
  },
};