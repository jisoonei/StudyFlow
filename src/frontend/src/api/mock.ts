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

import { previewBooks } from "../lib/homePreview";
import { accountScopedKey, getActiveAccount } from "../lib/account";

const MOCK_USERNAME = "studyflow:mock:username";
const STORAGE_BASE_KEY = "studyflow:mock:v2";
const LEGACY_KEY = "studyflow:mock:v1";

/** Mock 数据按登录账号分区；预览模式沿用固定示例键。 */
function storageKey(): string | null {
  if (previewBooks !== null) return `studyflow:f1:books:${previewBooks}`;
  return accountScopedKey(STORAGE_BASE_KEY);
}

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

function normalize(parsed: Partial<MockState>): MockState {
  const seeded = createSeedState();
  const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : seeded.tasks;
  const collections = Array.isArray(parsed.collections)
    ? parsed.collections
    : seeded.collections;
  return {
    subjects: Array.isArray(parsed.subjects) ? parsed.subjects : seeded.subjects,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    goal: parsed.goal ?? null,
    profile: parsed.profile ?? null,
    collections,
    tasks,
    nextTaskId:
      parsed.nextTaskId ??
      (tasks.length ? Math.max(...tasks.map((t) => t.id)) + 1 : 1),
    nextCollectionId:
      parsed.nextCollectionId ??
      (collections.length ? Math.max(...collections.map((c) => c.id)) + 1 : 1),
    sessionClientIds: parsed.sessionClientIds ?? {},
  };
}

// v1 -> v2：把已完成任务迁移成学习事件，之后历史与统计只读事件表
function migrateLegacy(parsed: Partial<MockState>): Partial<MockState> {
  const tasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];
  const sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
  let nextId = sessions.length ? Math.max(...sessions.map((s) => s.id)) + 1 : 0;
  const events = [...sessions];
  for (const t of tasks) {
    if (t.status === "done" && t.completedAt != null && t.actualMinutes != null) {
      events.push({
        id: nextId++,
        taskId: t.id,
        title: t.title,
        duration: t.actualMinutes,
        notes: t.description ?? undefined,
        timestamp: t.completedAt,
      });
    }
  }
  return { ...parsed, sessions: events };
}

function homeSample(count: number): MockState {
  const sample = createSeedState();
  sample.profile = { name: "小满", avatar: "🦦" };
  sample.sessions = [];
  if (!count) {
    sample.tasks = [];
    sample.collections = [];
    return sample;
  }
  const now = Date.now();
  const start = Math.floor((now + 28800000) / 86400000) * 86400000 - 28800000;
  for (let i = 1; i < count; i++) {
    sample.sessions.push({
      id: i, timestamp: start - i * 86400000 + (9 + 2 * i) * 3600000, duration: 15 + i * 5,
      subjectId: i % 3, notes: ["整理积分错题", "精听与跟读", "练习二分查找"][i % 3],
    });
  }
  if (count >= 4) {
    for (const days of [10, 15, 25, 32, 38, 66]) {
      sample.sessions.push({ id: 20 + days, timestamp: start - days * 86400000 + 43200000,
        duration: days + 15, subjectId: days % 3 });
    }
  }
  const doneAt = start + Math.floor((now - start) * 0.75);
  sample.tasks.push({
    id: 4, title: "整理课堂笔记", plannedMinutes: 20, actualMinutes: 20,
    status: "done", createdAt: start, completedAt: doneAt, collectionId: 1,
  });
  sample.nextTaskId = 5;
  sample.sessions.push(
    { id: 10, timestamp: start + Math.floor((now - start) / 2), notes: "背诵：六级词组", duration: 15 },
    { id: 11, timestamp: doneAt, taskId: 4, title: "整理课堂笔记", duration: 20 },
    { id: 12, timestamp: now, notes: "背诵：六级词组", duration: 10 },
  );
  return sample;
}

function loadStateFor(owner: string | null): MockState {
  if (typeof window === "undefined" || !owner) return createSeedState();
  const key = storageKey();
  if (!key) return createSeedState();
  try {
    const raw = window.localStorage.getItem(key);
    if (raw) return normalize(JSON.parse(raw));
    if (previewBooks !== null) {
      const sample = homeSample(previewBooks);
      saveState(sample);
      return sample;
    }
    // 旧单键数据只有明确记录的最后登录账号与当前账号一致时才迁移；
    // 无归属或归属不明的数据保留原键，不分配给当前账号。
    const recorded = window.localStorage.getItem(MOCK_USERNAME);
    if (recorded === owner) {
      for (const legacyKey of [STORAGE_BASE_KEY, LEGACY_KEY]) {
        const legacy = window.localStorage.getItem(legacyKey);
        if (legacy) {
          const migrated = legacyKey === LEGACY_KEY
            ? normalize(migrateLegacy(JSON.parse(legacy)))
            : normalize(JSON.parse(legacy));
          saveState(migrated);
          return migrated;
        }
      }
    }
  } catch (err) {
    // 数据损坏或不可用时回退到种子数据
    console.warn("[mock] 读取本地数据失败，使用初始数据", err);
  }
  return previewBooks === null ? createSeedState() : homeSample(previewBooks);
}

let cachedState: MockState | null = null;
let cachedOwner: string | null | undefined = undefined;

/** 当前账号的 Mock 状态；账号切换时重新装载，未登录不暴露任何账号数据。 */
function db(): MockState {
  const owner = previewBooks !== null ? `preview:${previewBooks}` : getActiveAccount();
  if (!owner) return createSeedState();
  if (!cachedState || cachedOwner !== owner) {
    cachedOwner = owner;
    cachedState = loadStateFor(owner);
  }
  return cachedState;
}

function saveState(s: MockState) {
  if (typeof window === "undefined") return;
  const key = storageKey();
  if (!key) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(s));
  } catch (err) {
    // 配额不足等写入失败不影响当前会话内使用
    console.warn("[mock] 写入本地数据失败", err);
  }
}

function persist() {
  saveState(db());
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function computeStats(): Stats {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayStartMs = startOfToday.getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  // 统计只读事件表：专注记录与任务完成都写入 sessions，不再单独累加任务
  const events: Array<[number, number]> = db().sessions.map(
    (s) => [s.timestamp, s.duration] as [number, number],
  );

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

function nextSessionId(): number {
  return db().sessions.length
    ? Math.max(...db().sessions.map((s) => s.id)) + 1
    : 0;
}

export const mockApi: Api = {
  // ---- 学习计划 ----
  async getTasks(status?: TaskStatus) {
    const list = status
      ? db().tasks.filter((t) => t.status === status)
      : db().tasks;
    return [...list];
  },

  async createTask(input: TaskInput) {
    const id = db().nextTaskId++;
    db().tasks.push({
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
    const t = db().tasks.find((x) => x.id === taskId);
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
    const i = db().tasks.findIndex((x) => x.id === taskId);
    if (i >= 0) db().tasks.splice(i, 1);
    persist();
  },

  async completeTask(taskId, actualSeconds) {
    const t = db().tasks.find((x) => x.id === taskId);
    if (!t) throw new Error("task not found");
    if (t.status === "done") throw new Error("任务已完成");
    t.status = "done";
    t.actualMinutes = Math.max(1, Math.round(actualSeconds / 60));
    t.completedAt = Date.now();
    // 任务完成写入同一条事件表，历史与统计只读事件
    db().sessions.push({
      id: nextSessionId(),
      taskId: t.id,
      title: t.title,
      duration: t.actualMinutes,
      notes: t.description ?? undefined,
      timestamp: t.completedAt,
    });
    persist();
    return { ...t };
  },

  async listCollections() {
    return [...db().collections];
  },

  async createCollection(name) {
    const id = db().nextCollectionId++;
    db().collections.push({ id, name, createdAt: Date.now() });
    persist();
    return id;
  },

  async renameCollection(collectionId, name) {
    const c = db().collections.find((x) => x.id === collectionId);
    if (!c) throw new Error("collection not found");
    c.name = name;
    persist();
    return { ...c };
  },

  async deleteCollection(collectionId) {
    for (const t of db().tasks) {
      if (t.collectionId === collectionId) t.collectionId = null;
    }
    const i = db().collections.findIndex((x) => x.id === collectionId);
    if (i >= 0) db().collections.splice(i, 1);
    persist();
  },

  // ---- 学习记录 ----
  async addSession(subjectId, duration, notes, clientId) {
    // 幂等：同一 clientId 重复提交只保留第一条
    if (clientId) {
      const existing = db().sessionClientIds[clientId];
      if (existing !== undefined) return existing;
    }
    const id = nextSessionId();
    db().sessions.push({
      id,
      subjectId: subjectId ?? null,
      duration,
      notes: notes ?? undefined,
      timestamp: Date.now(),
    });
    if (clientId) db().sessionClientIds[clientId] = id;
    persist();
    return id;
  },

  async getSessions() {
    return [...db().sessions];
  },

  async deleteSession(sessionId) {
    const i = db().sessions.findIndex((s) => s.id === sessionId);
    if (i >= 0) db().sessions.splice(i, 1);
    persist();
  },

  async updateSessionDuration(sessionId, minutes) {
    const s = db().sessions.find((x) => x.id === sessionId);
    if (!s) throw new Error("session not found");
    s.duration = Math.max(1, Math.round(minutes));
    // 若该事件来自任务完成，同步任务的实耗时长
    if (s.taskId != null) {
      const t = db().tasks.find((x) => x.id === s.taskId);
      if (t) t.actualMinutes = s.duration;
    }
    persist();
  },

  // ---- 旧接口（过渡期保留） ----
  async addSubject(name, color, dailyGoal) {
    const id = db().subjects.length
      ? Math.max(...db().subjects.map((s) => s.id)) + 1
      : 0;
    db().subjects.push({ id, name, color, dailyGoal: dailyGoal ?? null });
    persist();
    return id;
  },

  async getSubjects() {
    return [...db().subjects];
  },

  async deleteSubject(subjectId) {
    const i = db().subjects.findIndex((s) => s.id === subjectId);
    if (i >= 0) db().subjects.splice(i, 1);
    persist();
  },

  async setGoal(dailyMinutes) {
    db().goal = { dailyMinutes };
    persist();
  },

  async getGoal() {
    return db().goal;
  },

  async getProfile() {
    return db().profile;
  },

  async saveProfile(input) {
    db().profile = {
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
    localStorage.setItem(MOCK_USERNAME, username);
    return { token: "mock-token", username };
  },

  async register(username) {
    localStorage.setItem(MOCK_USERNAME, username);
    return { token: "mock-token", username };
  },

  async me() {
    if (previewBooks !== null) return { username: `f1-sample-${previewBooks}` };
    return { username: localStorage.getItem(MOCK_USERNAME) ?? db().profile?.name ?? "学习喵" };
  },
};
