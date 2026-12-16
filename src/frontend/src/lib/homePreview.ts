// Only the dedicated Pages preview and local mock builds may show fixtures.
const host = window.location.hostname;
const books = new URLSearchParams(window.location.search).get("books");
export const previewBooks =
  import.meta.env.VITE_USE_MOCK === "true" &&
  [
    "feat-f1-mobile-home.studyflow-bpt.pages.dev",
    "localhost",
    "127.0.0.1",
  ].includes(host) &&
  books !== null &&
  ["0", "1", "4", "7"].includes(books)
    ? Number(books)
    : null;
