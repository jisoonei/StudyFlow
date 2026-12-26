import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, getWebSummary, webSummaryEnabled } from "../api/client";
import { getToken } from "../lib/authToken";
import { getActiveAccount } from "../lib/account";
import type {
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
} from "../api/types";

// 缓存键带账号作用域：旧账号的延迟响应只会落到旧键，不会喂给新账号。
function scopeKey() {
  return getActiveAccount() ?? "anonymous";
}

// ---- 学习计划：任务 ----
export function useGetTasks(status?: TaskStatus) {
  return useQuery<Task[]>({
    queryKey: [scopeKey(), "tasks", status ?? "all"],
    queryFn: () => api.getTasks(status),
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: TaskInput) => api.createTask(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: [scopeKey(), "tasks"] }),
  });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ taskId, patch }: { taskId: number; patch: TaskPatch }) =>
      api.updateTask(taskId, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: [scopeKey(), "tasks"] }),
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: number) => api.deleteTask(taskId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [scopeKey(), "tasks"] });
      qc.invalidateQueries({ queryKey: [scopeKey(), "stats"] });
    },
  });
}

export function useCompleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      taskId,
      actualSeconds,
    }: {
      taskId: number;
      actualSeconds: number;
    }) => api.completeTask(taskId, actualSeconds),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [scopeKey(), "sessions"] });
      qc.invalidateQueries({ queryKey: [scopeKey(), "tasks"] });
      qc.invalidateQueries({ queryKey: [scopeKey(), "stats"] });
    },
  });
}

// ---- 学习计划：集合 ----
export function useGetCollections() {
  return useQuery<TaskCollection[]>({
    queryKey: [scopeKey(), "collections"],
    queryFn: () => api.listCollections(),
  });
}

export function useCreateCollection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => api.createCollection(name),
    onSuccess: () => qc.invalidateQueries({ queryKey: [scopeKey(), "collections"] }),
  });
}

export function useRenameCollection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ collectionId, name }: { collectionId: number; name: string }) => api.renameCollection(collectionId, name),
    onSuccess: () => qc.invalidateQueries({ queryKey: [scopeKey(), "collections"] }),
  });
}

export function useDeleteCollection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (collectionId: number) =>
      api.deleteCollection(collectionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [scopeKey(), "collections"] });
      qc.invalidateQueries({ queryKey: [scopeKey(), "tasks"] });
    },
  });
}

// ---- 学习记录 ----
export function useDashboardRecords(day: string) {
  const projection = useQuery({
    queryKey: [scopeKey(), "sessions", "dashboard", day],
    queryFn: ({signal}) => getWebSummary(signal),
    enabled: webSummaryEnabled,
    retry: false,
  });
  const legacy = !webSummaryEnabled || projection.data === null;
  const sessions = useGetSessions(legacy);
  return {
    query: legacy ? sessions : projection,
    sessions: legacy ? sessions.data : undefined,
    summary: legacy ? undefined : projection.data ?? undefined,
  };
}

export function useGetSessions(enabled = true) {
  return useQuery<Session[]>({
    queryKey: [scopeKey(), "sessions"],
    queryFn: () => api.getSessions(),
    enabled,
  });
}

export function useAddSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      subjectId,
      duration,
      notes,
      clientId,
    }: {
      subjectId: number | null;
      duration: number;
      notes: string | null;
      clientId?: string;
    }) => api.addSession(subjectId, duration, notes, clientId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [scopeKey(), "sessions"] });
      qc.invalidateQueries({ queryKey: [scopeKey(), "stats"] });
    },
  });
}

export function useDeleteSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: number) => api.deleteSession(sessionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [scopeKey(), "sessions"] });
      qc.invalidateQueries({ queryKey: [scopeKey(), "stats"] });
    },
  });
}

export function useUpdateSessionDuration() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      sessionId,
      minutes,
    }: {
      sessionId: number;
      minutes: number;
    }) => api.updateSessionDuration(sessionId, minutes),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: [scopeKey(), "sessions"] });
      qc.invalidateQueries({ queryKey: [scopeKey(), "stats"] });
      qc.invalidateQueries({ queryKey: [scopeKey(), "tasks"] });
    },
  });
}

// ---- 旧科目（过渡期保留） ----
export function useGetSubjects() {
  return useQuery<Subject[]>({
    queryKey: [scopeKey(), "subjects"],
    queryFn: () => api.getSubjects(),
  });
}

export function useUpdateSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (item:Subject) => api.updateSubject(item),
    onSuccess: () => qc.invalidateQueries({ queryKey: [scopeKey(), "subjects"] }),
  });
}

export function useAddSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      name,
      color,
      dailyGoal,
    }: {
      name: string;
      color: string;
      dailyGoal: number | null;
    }) => api.addSubject(name, color, dailyGoal),
    onSuccess: () => qc.invalidateQueries({ queryKey: [scopeKey(), "subjects"] }),
  });
}

export function useDeleteSubject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (subjectId: number) => api.deleteSubject(subjectId),
    onSuccess: () => qc.invalidateQueries({ queryKey: [scopeKey(), "subjects"] }),
  });
}

// ---- 目标（页面已移除，接口过渡期保留） ----
export function useGetGoal() {
  return useQuery<Goal | null>({
    queryKey: [scopeKey(), "goal"],
    queryFn: () => api.getGoal(),
  });
}

export function useSetGoal() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dailyMinutes: number) => api.setGoal(dailyMinutes),
    onSuccess: () => qc.invalidateQueries({ queryKey: [scopeKey(), "goal"] }),
  });
}

// ---- 统计 / 资料 ----
export function useGetCurrentStats() {
  return useQuery<Stats>({
    queryKey: [scopeKey(), "stats"],
    queryFn: () => api.getStats(),
  });
}

export function useGetCallerUserProfile() {
  return useQuery<UserProfile | null>({
    queryKey: [scopeKey(), "currentUserProfile"],
    queryFn: () => api.getProfile(),
    enabled: !!getToken() && !!getActiveAccount(),
    retry: false,
  });
}

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      name: string;
      signature: string | null;
      avatar: string | null;
    }) => api.saveProfile(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: [scopeKey(), "currentUserProfile"] }),
  });
}
