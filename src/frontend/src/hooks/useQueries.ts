import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Goal, Session, Subject, UserProfile } from "../backend.d";
import { useActor } from "./useActor";

export function useGetSubjects() {
  const { actor, isFetching } = useActor();
  return useQuery<Subject[]>({
    queryKey: ["subjects"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getSubjects();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useGetSessions() {
  const { actor, isFetching } = useActor();
  return useQuery<Session[]>({
    queryKey: ["sessions"],
    queryFn: async () => {
      if (!actor) return [];
      return actor.getSessions();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useGetCurrentStats() {
  const { actor, isFetching } = useActor();
  return useQuery<{ streak: bigint; totalToday: bigint; totalWeek: bigint }>({
    queryKey: ["stats"],
    queryFn: async () => {
      if (!actor) return { streak: 0n, totalToday: 0n, totalWeek: 0n };
      return actor.getCurrentStats();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useGetGoal() {
  const { actor, isFetching } = useActor();
  return useQuery<Goal | null>({
    queryKey: ["goal"],
    queryFn: async () => {
      if (!actor) return null;
      return actor.getGoal();
    },
    enabled: !!actor && !isFetching,
  });
}

export function useGetCallerUserProfile() {
  const { actor, isFetching: actorFetching } = useActor();
  const query = useQuery<UserProfile | null>({
    queryKey: ["currentUserProfile"],
    queryFn: async () => {
      if (!actor) throw new Error("Actor not available");
      return actor.getCallerUserProfile();
    },
    enabled: !!actor && !actorFetching,
    retry: false,
  });
  return {
    ...query,
    isLoading: actorFetching || query.isLoading,
    isFetched: !!actor && query.isFetched,
  };
}

export function useAddSubject() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      name,
      color,
      dailyGoal,
    }: { name: string; color: string; dailyGoal: bigint | null }) => {
      if (!actor) throw new Error("Not connected");
      return actor.addSubject(name, color, dailyGoal);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subjects"] }),
  });
}

export function useDeleteSubject() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (subjectId: bigint) => {
      if (!actor) throw new Error("Not connected");
      return actor.deleteSubject(subjectId);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["subjects"] }),
  });
}

export function useAddSession() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      subjectId,
      duration,
      notes,
    }: { subjectId: bigint; duration: bigint; notes: string | null }) => {
      if (!actor) throw new Error("Not connected");
      return actor.addSession(subjectId, duration, notes);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["stats"] });
    },
  });
}

export function useDeleteSession() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: bigint) => {
      if (!actor) throw new Error("Not connected");
      return actor.deleteSession(sessionId);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions"] });
      qc.invalidateQueries({ queryKey: ["stats"] });
    },
  });
}

export function useSetGoal() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dailyMinutes: bigint) => {
      if (!actor) throw new Error("Not connected");
      return actor.setGoal(dailyMinutes);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["goal"] }),
  });
}

export function useSaveProfile() {
  const { actor } = useActor();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) => {
      if (!actor) throw new Error("Not connected");
      return actor.saveCallerUserProfile({ name });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["currentUserProfile"] }),
  });
}
