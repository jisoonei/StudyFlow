// 内存 Mock 后端（常规类型版）。
// 由 VITE_USE_MOCK=true 启用，供不启动 FastAPI 时离线体验。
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

// ---- 旧数据（科目 / 学习记录 / 目标 / 资料） ----
const subjects: Subject[] = [
  { id: 0, name: "数学", color: "#6366f1", dailyGoal: 60 },
  { id: 1, name: "英语", color: "#ec4899", dailyGoal: 45 },
  { id: 2, name: "编程", color: "#10b981", dailyGoal: 90 },
];

function msHoursAgo(hours: number): number {
  return Date.now() - hours * 3_600_000;
}

function msAtDaysAgo(daysAgo: number, hour: number, minute = 0): number {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.getTime();
}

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

let goal: Goal | null = { dailyMinutes: 120 };
let profile: UserProfile | null = { name: "学习喵" };

// ---- 学习计划 ----
let nextCollectionId = 2;
let nextTaskId = 4;

const collections: TaskCollection[] = [
  { id: 1, name: "期末冲刺", createdAt: msAtDaysAgo(3, 9) },
];

const tasks: Task[] = [
  { id: 1, title: "操作系统", description: "完成第三章学习", plannedMinutes: 45, actualMinutes: null, status: "todo", collectionId: 1, createdAt: msAtDaysAgo(2, 10), completedAt: null },
  { id: 2, title: "英语真题", description: "一套完整真题 + 对答案", plannedMinutes: 120, actualMinutes: null, status: "todo", collectionId: 1, createdAt: msAtDaysAgo(1, 14), completedAt: null },
  { id: 3, title: "高数错题重做", description: null, plannedMinutes: 30, actualMinutes: null, status: "todo", collectionId: null, createdAt: msHoursAgo(5), completedAt: null },
];

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function computeStats(): Stats {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayStartMs = startOfToday.getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  // 学习事件 = 旧学习记录 + 已完成任务（与后端口径一致）
  const events: Array<[number, number]> = sessions.map(
    (s) => [s.timestamp, s.duration] as [number, number],
  );
  for (const t of tasks) {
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
    const list = status ? tasks.filter((t) => t.status === status) : tasks;
    return [...list];
  },

  async createTask(input: TaskInput) {
    const id = nextTaskId++;
    tasks.push({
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
    return id;
  },

  async updateTask(taskId, patch) {
    const t = tasks.find((x) => x.id === taskId);
    if (!t) throw new Error("task not found");
    if (t.status === "done") throw new Error("已完成的任务不能修改");
    if (patch.title !== undefined) t.title = patch.title;
    if (patch.description !== undefined) t.description = patch.description;
    if (patch.plannedMinutes !== undefined) t.plannedMinutes = patch.plannedMinutes;
    if (patch.collectionId !== undefined) t.collectionId = patch.collectionId;
    return { ...t };
  },

  async deleteTask(taskId) {
    const i = tasks.findIndex((x) => x.id === taskId);
    if (i >= 0) tasks.splice(i, 1);
  },

  async completeTask(taskId, actualSeconds) {
    const t = tasks.find((x) => x.id === taskId);
    if (!t) throw new Error("task not found");
    if (t.status === "done") throw new Error("任务已完成");
    t.status = "done";
    t.actualMinutes = Math.max(1, Math.round(actualSeconds / 60));
    t.completedAt = Date.now();
    return { ...t };
  },

  async listCollections() {
    return [...collections];
  },

  async createCollection(name) {
    const id = nextCollectionId++;
    collections.push({ id, name, createdAt: Date.now() });
    return id;
  },

  async renameCollection(collectionId, name) {
    const c = collections.find((x) => x.id === collectionId);
    if (!c) throw new Error("collection not found");
    c.name = name;
    return { ...c };
  },

  async deleteCollection(collectionId) {
    for (const t of tasks) {
      if (t.collectionId === collectionId) t.collectionId = null;
    }
    const i = collections.findIndex((x) => x.id === collectionId);
    if (i >= 0) collections.splice(i, 1);
  },

  // ---- 学习记录 ----
  async addSession(subjectId, duration, notes) {
    const id = sessions.length
      ? Math.max(...sessions.map((s) => s.id)) + 1
      : 0;
    sessions.push({
      id,
      subjectId: subjectId ?? null,
      duration,
      notes: notes ?? undefined,
      timestamp: Date.now(),
    });
    return id;
  },

  async getSessions() {
    return [...sessions];
  },

  async deleteSession(sessionId) {
    const i = sessions.findIndex((s) => s.id === sessionId);
    if (i >= 0) sessions.splice(i, 1);
  },

  // ---- 旧接口（过渡期保留） ----
  async addSubject(name, color, dailyGoal) {
    const id = subjects.length ? Math.max(...subjects.map((s) => s.id)) + 1 : 0;
    subjects.push({ id, name, color, dailyGoal: dailyGoal ?? null });
    return id;
  },

  async getSubjects() {
    return [...subjects];
  },

  async deleteSubject(subjectId) {
    const i = subjects.findIndex((s) => s.id === subjectId);
    if (i >= 0) subjects.splice(i, 1);
  },

  async setGoal(dailyMinutes) {
    goal = { dailyMinutes };
  },

  async getGoal() {
    return goal;
  },

  async getProfile() {
    return profile;
  },

  async saveProfile(input) {
    profile = {
      name: input.name,
      signature: input.signature ?? null,
      avatar: input.avatar ?? null,
    };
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
    return { username: profile?.name ?? "学习喵" };
  },
};
