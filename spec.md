# Study Tracker

## Current State
Full-stack study tracker with dashboard, subjects, log session, history, goals, pomodoro timer, and reminders pages. Cat aesthetic with cute UI.

## Requested Changes (Diff)

### Add
- Study Tips Chat page: a panel where the user can pick a personality style (Friendly, Gen Z, Casual, Motivational) and get curated study tips / motivational messages in that style. Has a chat-like UI where the user can click topics or ask for tips and get a response in the chosen style.

### Modify
- Layout: add "Study Tips" nav item (chat bubble icon)
- App.tsx: add StudyTipsPage to router

### Remove
- Nothing

## Implementation Plan
1. Create `src/frontend/src/pages/StudyTipsPage.tsx` with style selector and chat-like tips panel
2. Update Layout.tsx to add nav item for study tips
3. Update App.tsx to add the new page
