import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface Goal {
    owner: Principal;
    dailyMinutes: bigint;
}
export interface Session {
    id: SessionId;
    duration: bigint;
    owner: Principal;
    subjectId: SubjectId;
    notes?: string;
    timestamp: Time;
}
export type Time = bigint;
export type SessionId = bigint;
export type SubjectId = bigint;
export interface UserProfile {
    name: string;
}
export interface Subject {
    id: SubjectId;
    dailyGoal?: bigint;
    owner: Principal;
    name: string;
    color: string;
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    addSession(subjectId: SubjectId, duration: bigint, notes: string | null): Promise<SessionId>;
    addSubject(name: string, color: string, dailyGoal: bigint | null): Promise<SubjectId>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    deleteSession(sessionId: SessionId): Promise<void>;
    deleteSubject(subjectId: SubjectId): Promise<void>;
    getCallerUserProfile(): Promise<UserProfile | null>;
    getCallerUserRole(): Promise<UserRole>;
    getCurrentStats(): Promise<{
        streak: bigint;
        totalToday: bigint;
        totalWeek: bigint;
    }>;
    getGoal(): Promise<Goal | null>;
    getSessions(): Promise<Array<Session>>;
    getSubjects(): Promise<Array<Subject>>;
    getUserProfile(user: Principal): Promise<UserProfile | null>;
    isCallerAdmin(): Promise<boolean>;
    saveCallerUserProfile(profile: UserProfile): Promise<void>;
    setGoal(dailyMinutes: bigint): Promise<void>;
}
