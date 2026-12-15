// 前端数据契约（常规类型版）。
// 对应后端 FastAPI，去掉了 ICP 的 bigint / Principal：
// - id / duration / timestamp / plannedMinutes 用 number（timestamp 为毫秒）
// - 单用户应用，去掉 owner

export interface Subject {
  id: number;
  name: string;
  color: string;
  dailyGoal?: number | null;
}

// 学习事件 = 唯一的学习时长来源（专注记录 + 已完成任务），统计与历史都只读它
export interface Session {
  id: number;
  subjectId?: number | null; // null = 专注记录（不绑科目）
  taskId?: number | null; // 由任务完成产生时记录来源任务
  title?: string | null; // 标题快照：任务删除后历史仍可读
  duration: number; // 分钟
  notes?: string | null;
  timestamp: number; // 旧版 HTTP 与 Mock 的毫秒时间戳
  occurredAt?: number;
  deletedAt?: number | null;
}

// v1 HTTP 契约；B1 实现端点后再接入运行时。
export interface SessionInput {
  subjectId?: number | null;
  taskId?: number | null;
  title?: string | null;
  duration: number;
  notes?: string | null;
  clientId: string;
  occurredAt?: number;
}

// v1 返回 occurredAt；过渡期间界面和本地历史继续使用 Session.timestamp。
export type SessionResponse = Pick<Session, "id" | "duration"> & {
  subjectId: number | null;
  taskId: number | null;
  title: string | null;
  notes: string | null;
  occurredAt: number;
  deletedAt: number | null;
};

export interface SessionQuery {
  limit?: number;
  offset?: number;
  dateFrom?: number;
  dateTo?: number;
}

export interface Reminder {
  id: number;
  title: string;
  time: string;
  days: number[];
  message: string | null;
  enabled: boolean;
}

export interface Countdown {
  id: number;
  name: string;
  date: number;
}

export interface SummaryPreferences {
  categories: string[];
}

export interface Goal {
  dailyMinutes: number;
}

export interface UserProfile {
  name: string;
  signature?: string | null;
  avatar?: string | null;
}

export interface Stats {
  streak: number;
  totalToday: number;
  totalWeek: number;
}

export interface AuthResult {
  token: string;
  username: string;
}

// ---- 学习计划 ----

export interface TaskCollection {
  id: number;
  name: string;
  createdAt: number;
}

export type TaskStatus = "todo" | "done";

export interface Task {
  id: number;
  title: string;
  description?: string | null;
  plannedMinutes: number;
  actualMinutes?: number | null;
  status: TaskStatus;
  collectionId?: number | null;
  createdAt: number;
  completedAt?: number | null;
}

export interface TaskInput {
  title: string;
  description?: string | null;
  plannedMinutes: number;
  collectionId?: number | null;
}

export interface TaskPatch {
  title?: string;
  description?: string | null;
  plannedMinutes?: number;
  collectionId?: number | null;
}

export interface Api {
  // 学习计划
  getTasks(status?: TaskStatus): Promise<Task[]>;
  createTask(input: TaskInput): Promise<number>;
  updateTask(taskId: number, patch: TaskPatch): Promise<Task>;
  deleteTask(taskId: number): Promise<void>;
  completeTask(taskId: number, actualSeconds: number): Promise<Task>;

  listCollections(): Promise<TaskCollection[]>;
  createCollection(name: string): Promise<number>;
  renameCollection(collectionId: number, name: string): Promise<TaskCollection>;
  deleteCollection(collectionId: number): Promise<void>;

  // 学习记录（历史 = 已完成任务 + 专注记录）
  addSession(
    subjectId: number | null,
    duration: number,
    notes: string | null,
    clientId?: string,
  ): Promise<number>;
  getSessions(): Promise<Session[]>;
  deleteSession(sessionId: number): Promise<void>;
  updateSessionDuration(sessionId: number, minutes: number): Promise<void>;

  // 旧接口（过渡期保留：科目 / 目标）
  addSubject(name: string, color: string, dailyGoal: number | null): Promise<number>;
  getSubjects(): Promise<Subject[]>;
  deleteSubject(subjectId: number): Promise<void>;
  setGoal(dailyMinutes: number): Promise<void>;
  getGoal(): Promise<Goal | null>;

  getProfile(): Promise<UserProfile | null>;
  saveProfile(input: {
    name: string;
    signature?: string | null;
    avatar?: string | null;
  }): Promise<void>;
  getStats(): Promise<Stats>;

  // 认证
  login(username: string, password: string): Promise<AuthResult>;
  register(username: string, password: string): Promise<AuthResult>;
  me(): Promise<{ username: string }>;
}

// AI-02/03/04 隔离 Mock 契约。
export interface AssistantChatRequest {
  message: string;
  clientRequestId: string;
  contextMode?: "none" | "plan" | "recap";
  startConversation?: boolean;
  conversationId?: string;
}

export type AssistantContext =
  | { mode: "plan"; pending: number; asOf: number;
      tasks: { id: number; title: string; plannedMinutes: number; collectionName: string | null }[] }
  | { mode: "recap"; date: string; windowStart: string; todayMinutes: number;
      weekMinutes: number; completedToday: number; pending: number; asOf: number;
      subjects: { subjectId: number | null; name: string | null; minutes: number }[];
      otherMinutes: number };

export interface AssistantMockResponse {
  status: "mock";
  message: string;
  requestId: string;
  aiGenerated: false;
  context?: AssistantContext;
  conversation?: { id: string; turns: number; expiresAt: number };
}
