// 持久化 Mock 后端（常规类型版）。
// 由 VITE_USE_MOCK=true 启用，供不启动 FastAPI 时离线体验。
// 数据写入 localStorage：刷新页面、重开浏览器后不再清零。
import type {
  Api,
  Goal,
  Session,
  Stats,
  Subject,
  Task,
  TaskCollection,
  TaskInput,
  TaskPatch,
  TaskStatus,
  UserProfile,
} from "./types";

const STORAGE_KEY = "studyflow:mock:v1";

interface MockState {
  subjects: Subject[];
  sessions: Session[];
  goal: Goal | null;
  profile: UserProfile | null;
  collections: TaskCollection[];
  tasks: Task[];
  nextTaskId: number;
  nextCollectionId: number;
  // 幂等：clientId -> 已写入的 session id，重复提交不会多记一条
  sessionClientIds: Record<string, number>;
}

function msHoursAgo(hours: number): number {
  return Date.now() - hours * 3_600_000;
}

function msAtDaysAgo(daysAgo: number, hour: number, minute = 0): number {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

function createSeedState(): MockState {
  const subjects: Subject[] = [
    { id: 0, name: "数学", color: "#6366f1", dailyGoal: 60 },
    { id: 1, name: "英语", color: "#ec4899", dailyGoal: 45 },
    { id: 2, name: "编程", color: "#10b981", dailyGoal: 90 },
  ];

  const sessions: Session[] = [
    { id: 0, subjectId: 2, duration: 50, notes: "完成了 FastAPI 路由章节", timestamp: msHoursAgo(2) },
    { id: 1, subjectId: 0, duration: 35, notes: undefined, timestamp: msHoursAgo(6) },
    { id: 2, subjectId: 0, duration: 60, notes: "微积分练习题", timestamp: msAtDaysAgo(1, 10) },
    { id: 3, subjectId: 1, duration: 30, notes: undefined, timestamp: msAtDaysAgo(1, 15) },
    { id: 4, subjectId: 2, duration: 90, notes: "搭建了 react-query 的 mutation hooks", timestamp: msAtDaysAgo(2, 9) },
    { id: 5, subjectId: 1, duration: 45, notes: "作文写作练习", timestamp: msAtDaysAgo(3, 11) },
    { id: 6, subjectId: 0, duration: 25, notes: undefined, timestamp: msAtDaysAgo(3, 16) },
    { id: 7, subjectId: 2, duration: 40, notes: undefined, timestamp: msAtDaysAgo(4, 14) },
    { id: 8, subjectId: 0, duration: 70, notes: "线性代数复习", timestamp: msAtDaysAgo(5, 10) },
    { id: 9, subjectId: 1, duration: 40, notes: "词汇 + 听力训练", timestamp: msAtDaysAgo(6, 20) },
  ];

  const collections: TaskCollection[] = [
    { id: 1, name: "期末冲刺", createdAt: msAtDaysAgo(3, 9) },
  ];

  const tasks: Task[] = [
    { id: 1, title: "操作系统", description: "完成第三章学习", plannedMinutes: 45, actualMinutes: null, status: "todo", collectionId: 1, createdAt: msAtDaysAgo(2, 10), completedAt: null },
    { id: 2, title: "英语真题", description: "一套完整真题 + 对答案", plannedMinutes: 120, actualMinutes: null, status: "todo", collectionId: 1, createdAt: msAtDaysAgo(1, 14), completedAt: null },
    { id: 3, title: "高数错题重做", description: null, plannedMinutes: 30, actualMinutes: null, status: "todo", collectionId: null, createdAt: msHoursAgo(5), completedAt: null },
  ];

  return {
    subjects,
    sessions,
    goal: { dailyMinutes: 120 },
    profile: { name: "学习喵" },
    collections,
    tasks,
    nextTaskId: 4,
    nextCollectionId: 2,
    sessionClientIds: {},
  };
}

function loadState(): MockState {
  if (typeof window === "undefined") return createSeedState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MockState>;
      if (Array.isArray(parsed.tasks) && Array.isArray(parsed.sessions)) {
        const seeded = createSeedState();
        return {
          subjects: Array.isArray(parsed.subjects) ? parsed.subjects : seeded.subjects,
          sessions: parsed.sessions,
          goal: parsed.goal ?? null,
          profile: parsed.profile ?? null,
          collections: Array.isArray(parsed.collections) ? parsed.collections : seeded.collections,
          tasks: parsed.tasks,
          nextTaskId:
            parsed.nextTaskId ??
            (parsed.tasks.length ? Math.max(...parsed.tasks.map((t) => t.id)) + 1 : 1),
          nextCollectionId:
            parsed.nextCollectionId ??
            (Array.isArray(parsed.collections) && parsed.collections.length
              ? Math.max(...parsed.collections.map((c) => c.id)) + 1
              : 1),
          sessionClientIds: parsed.sessionClientIds ?? {},
        };
      }
    }
  } catch (err) {
    // 数据损坏或不可用时回退到种子数据
    console.warn("[mock] 读取本地数据失败，使用初始数据", err);
  }
  return createSeedState();
}

const state: MockState = loadState();

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    // 配额不足等写入失败不影响当前会话内使用
    console.warn("[mock] 写入本地数据失败", err);
  }
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function computeStats(): Stats {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayStartMs = startOfToday.getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  // 学习事件 = 旧学习记录 + 已完成任务（与后端口径一致）
  const events: Array<[number, number]> = state.sessions.map(
    (s) => [s.timestamp, s.duration] as [number, number],
  );
  for (const t of state.tasks) {
    if (t.status === "done" && t.completedAt != null && t.actualMinutes != null) {
      events.push([t.completedAt, t.actualMinutes] as [number, number]);
    }
  }

  let totalToday = 0;
  let totalWeek = 0;
  const studyDays = new Set<string>();
  for (const [ts, minutes] of events) {
    if (ts >= todayStartMs) totalToday += minutes;
    if (ts >= todayStartMs - 6 * dayMs) totalWeek += minutes;
    studyDays.add(dayKey(new Date(ts)));
  }

  let streak = 0;
  const cursor = new Date();
  while (studyDays.has(dayKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { streak, totalToday, totalWeek };
}

export const mockApi: Api = {
  // ---- 学习计划 ----
  async getTasks(status?: TaskStatus) {
    const list = status
      ? state.tasks.filter((t) => t.status === status)
      : state.tasks;
    return [...list];
  },

  async createTask(input: TaskInput) {
    const id = state.nextTaskId++;
    state.tasks.push({
      id,
      title: input.title,
      description: input.description ?? null,
      plannedMinutes: input.plannedMinutes,
      actualMinutes: null,
      status: "todo",
      collectionId: input.collectionId ?? null,
      createdAt: Date.now(),
      completedAt: null,
    });
    persist();
    return id;
  },

  async updateTask(taskId, patch) {
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t) throw new Error("task not found");
    if (t.status === "done") throw new Error("已完成的任务不能修改");
    if (patch.title !== undefined) t.title = patch.title;
    if (patch.description !== undefined) t.description = patch.description;
    if (patch.plannedMinutes !== undefined) t.plannedMinutes = patch.plannedMinutes;
    if (patch.collectionId !== undefined) t.collectionId = patch.collectionId;
    persist();
    return { ...t };
  },

  async deleteTask(taskId) {
    const i = state.tasks.findIndex((x) => x.id === taskId);
    if (i >= 0) state.tasks.splice(i, 1);
    persist();
  },

  async completeTask(taskId, actualSeconds) {
    const t = state.tasks.find((x) => x.id === taskId);
    if (!t) throw new Error("task not found");
    if (t.status === "done") throw new Error("任务已完成");
    t.status = "done";
    t.actualMinutes = Math.max(1, Math.round(actualSeconds / 60));
    t.completedAt = Date.now();
    persist();
    return { ...t };
  },

  async listCollections() {
    return [...state.collections];
  },

  async createCollection(name) {
    const id = state.nextCollectionId++;
    state.collections.push({ id, name, createdAt: Date.now() });
    persist();
    return id;
  },

  async renameCollection(collectionId, name) {
    const c = state.collections.find((x) => x.id === collectionId);
    if (!c) throw new Error("collection not found");
    c.name = name;
    persist();
    return { ...c };
  },

  async deleteCollection(collectionId) {
    for (const t of state.tasks) {
      if (t.collectionId === collectionId) t.collectionId = null;
    }
    const i = state.collections.findIndex((x) => x.id === collectionId);
    if (i >= 0) state.collections.splice(i, 1);
    persist();
  },

  // ---- 学习记录 ----
  async addSession(subjectId, duration, notes, clientId) {
    // 幂等：同一 clientId 重复提交只保留第一条
    if (clientId) {
      const existing = state.sessionClientIds[clientId];
      if (existing !== undefined) return existing;
    }
    const id = state.sessions.length
      ? Math.max(...state.sessions.map((s) => s.id)) + 1
      : 0;
    state.sessions.push({
      id,
      subjectId: subjectId ?? null,
      duration,
      notes: notes ?? undefined,
      timestamp: Date.now(),
    });
    if (clientId) state.sessionClientIds[clientId] = id;
    persist();
    return id;
  },

  async getSessions() {
    return [...state.sessions];
  },

  async deleteSession(sessionId) {
    const i = state.sessions.findIndex((s) => s.id === sessionId);
    if (i >= 0) state.sessions.splice(i, 1);
    persist();
  },

  // ---- 旧接口（过渡期保留） ----
  async addSubject(name, color, dailyGoal) {
    const id = state.subjects.length
      ? Math.max(...state.subjects.map((s) => s.id)) + 1
      : 0;
    state.subjects.push({ id, name, color, dailyGoal: dailyGoal ?? null });
    persist();
    return id;
  },

  async getSubjects() {
    return [...state.subjects];
  },

  async deleteSubject(subjectId) {
    const i = state.subjects.findIndex((s) => s.id === subjectId);
    if (i >= 0) state.subjects.splice(i, 1);
    persist();
  },

  async setGoal(dailyMinutes) {
    state.goal = { dailyMinutes };
    persist();
  },

  async getGoal() {
    return state.goal;
  },

  async getProfile() {
    return state.profile;
  },

  async saveProfile(input) {
    state.profile = {
      name: input.name,
      signature: input.signature ?? null,
      avatar: input.avatar ?? null,
    };
    persist();
  },

  async getStats() {
    return computeStats();
  },

  // 认证（Mock：任意账号直接通过）
  async login(username) {
    return { token: "mock-token", username };
  },

  async register(username) {
    return { token: "mock-token", username };
  },

  async me() {
    return { username: state.profile?.name ?? "学习喵" };
  },
};
