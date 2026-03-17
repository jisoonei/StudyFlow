import Map "mo:core/Map";
import List "mo:core/List";
import Array "mo:core/Array";
import Iter "mo:core/Iter";
import Time "mo:core/Time";
import Order "mo:core/Order";
import Runtime "mo:core/Runtime";
import Principal "mo:core/Principal";
import MixinAuthorization "authorization/MixinAuthorization";
import AccessControl "authorization/access-control";

actor {
  // Authorization
  let accessControlState = AccessControl.initState();
  include MixinAuthorization(accessControlState);

  type SubjectId = Nat;
  type SessionId = Nat;

  public type Subject = {
    id : SubjectId;
    name : Text;
    color : Text;
    dailyGoal : ?Nat; // minutes
    owner : Principal;
  };

  public type Session = {
    id : SessionId;
    subjectId : SubjectId;
    duration : Nat; // minutes
    notes : ?Text;
    timestamp : Time.Time;
    owner : Principal;
  };

  public type Goal = {
    dailyMinutes : Nat;
    owner : Principal;
  };

  public type UserProfile = {
    name : Text;
  };

  module Session {
    public func compareByTime(session1 : Session, session2 : Session) : Order.Order {
      if (session1.timestamp < session2.timestamp) { return #less };
      if (session1.timestamp > session2.timestamp) { return #greater };
      #equal;
    };
  };

  type Subjects = Map.Map<SubjectId, Subject>;
  type Sessions = Map.Map<SessionId, Session>;
  type Goals = Map.Map<Principal, Goal>;

  var nextSubjectId : SubjectId = 0;
  var nextSessionId : SessionId = 0;

  let subjects = Map.empty<Principal, Subjects>();
  let sessions = Map.empty<Principal, Sessions>();
  let goals : Goals = Map.empty<Principal, Goal>();
  let userProfiles = Map.empty<Principal, UserProfile>();

  // User Profile Management
  public query ({ caller }) func getCallerUserProfile() : async ?UserProfile {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can view profiles");
    };
    userProfiles.get(caller);
  };

  public query ({ caller }) func getUserProfile(user : Principal) : async ?UserProfile {
    if (caller != user and not AccessControl.isAdmin(accessControlState, caller)) {
      Runtime.trap("Unauthorized: Can only view your own profile");
    };
    userProfiles.get(user);
  };

  public shared ({ caller }) func saveCallerUserProfile(profile : UserProfile) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can save profiles");
    };
    userProfiles.add(caller, profile);
  };

  // Subject Management
  public shared ({ caller }) func addSubject(name : Text, color : Text, dailyGoal : ?Nat) : async SubjectId {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can add subjects");
    };
    let subject : Subject = {
      id = nextSubjectId;
      name;
      color;
      dailyGoal;
      owner = caller;
    };

    let userSubjects = switch (subjects.get(caller)) {
      case (null) {
        let newMap = Map.empty<SubjectId, Subject>();
        newMap.add(subject.id, subject);
        newMap;
      };
      case (?existingMap) {
        existingMap.add(subject.id, subject);
        existingMap;
      };
    };

    subjects.add(caller, userSubjects);
    nextSubjectId += 1;
    subject.id;
  };

  public query ({ caller }) func getSubjects() : async [Subject] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can view subjects");
    };
    switch (subjects.get(caller)) {
      case (null) { [] };
      case (?userSubjects) {
        userSubjects.values().toArray();
      };
    };
  };

  public shared ({ caller }) func deleteSubject(subjectId : SubjectId) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can delete subjects");
    };
    switch (subjects.get(caller)) {
      case (null) { Runtime.trap("Subject not found") };
      case (?userSubjects) {
        switch (userSubjects.get(subjectId)) {
          case (null) { Runtime.trap("Subject not found") };
          case (_) {
            userSubjects.remove(subjectId);
          };
        };
      };
    };
  };

  // Session Management
  public shared ({ caller }) func addSession(subjectId : SubjectId, duration : Nat, notes : ?Text) : async SessionId {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can add sessions");
    };
    let session : Session = {
      id = nextSessionId;
      subjectId;
      duration;
      notes;
      timestamp = Time.now();
      owner = caller;
    };

    let userSessions = switch (sessions.get(caller)) {
      case (null) {
        let newMap = Map.empty<SessionId, Session>();
        newMap.add(session.id, session);
        newMap;
      };
      case (?existingMap) {
        existingMap.add(session.id, session);
        existingMap;
      };
    };

    sessions.add(caller, userSessions);
    nextSessionId += 1;
    session.id;
  };

  public query ({ caller }) func getSessions() : async [Session] {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can view sessions");
    };
    switch (sessions.get(caller)) {
      case (null) { [] };
      case (?userSessions) {
        userSessions.values().toArray();
      };
    };
  };

  public shared ({ caller }) func deleteSession(sessionId : SessionId) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can delete sessions");
    };
    switch (sessions.get(caller)) {
      case (null) { Runtime.trap("Session not found") };
      case (?userSessions) {
        switch (userSessions.get(sessionId)) {
          case (null) { Runtime.trap("Session not found") };
          case (_) {
            userSessions.remove(sessionId);
          };
        };
      };
    };
  };

  // Goal Management
  public shared ({ caller }) func setGoal(dailyMinutes : Nat) : async () {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can set goals");
    };
    let goal : Goal = {
      dailyMinutes;
      owner = caller;
    };
    goals.add(caller, goal);
  };

  public query ({ caller }) func getGoal() : async ?Goal {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can view goals");
    };
    goals.get(caller);
  };

  // Statistics
  public query ({ caller }) func getCurrentStats() : async {
    totalToday : Nat;
    totalWeek : Nat;
    streak : Nat;
  } {
    if (not (AccessControl.hasPermission(accessControlState, caller, #user))) {
      Runtime.trap("Unauthorized: Only users can view stats");
    };
    let dayInNanos : Int = 24 * 60 * 60 * 1_000_000_000;
    let now = Time.now();
    let todayStart = now - (now % dayInNanos : Int);

    var totalToday = 0;
    var totalWeek = 0;
    var currentStreak = 0;
    var hasSessionToday = false;

    switch (sessions.get(caller)) {
      case (null) {};
      case (?userSessions) {
        userSessions.values().toArray().forEach(
          func(session) {
            if (session.timestamp >= todayStart) {
              totalToday += session.duration;
              hasSessionToday := true;
            };
            if (session.timestamp >= todayStart - 6 * dayInNanos) {
              totalWeek += session.duration;
            };
          }
        );
      };
    };

    if (hasSessionToday) {
      currentStreak += 1;
    };

    { totalToday; totalWeek; streak = currentStreak };
  };
};
