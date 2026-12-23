// Port of web StudyDesk (723e069). Keep Shanghai dates, spine colours and return-pair rule.
import type { Session } from '../api/types'
import { studyDay, studyTime, summarize } from './study'
export const time = (e: Session) => studyTime(e.timestamp).slice(-5)
const covers = [
  "#af99bd",
  "#a4b398",
  "#cca18f",
  "#d6ba81",
  "#9bb7bf",
  "#c59ea8",
  "#b3a89b",
];
// FocusPage stores a named focus as “mode：description”. A bare mode or a
// shared subject is not enough to identify a return to a particular task.
function returnPair(pages: Session[]) {
  const seen = new Map<string, Session>();
  for (const entry of pages) {
    let id: string;
    if (entry.taskId != null) id = `task:${entry.taskId}`;
    else {
      const notes = entry.notes?.trim();
      if (
        entry.collectionId != null ||
        !notes ||
        !/^(自由专注|背诵|刷题|真题模拟)：\S/.test(notes)
      )
        continue;
      id = `focus:${notes}`;
    }
    const first = seen.get(id);
    if (first && first.id !== entry.id) return { first, second: entry };
    seen.set(id, entry);
  }
  return null;
}
export function recentBooks(rows: Session[], now: number) {
  const today = studyDay(now)*86400000 - 28800000
  const events = summarize(rows.map(e=>({...e, occurredAt:e.timestamp})),now).rows
  const books: Book[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const start = today - offset * 86400000;
    const day = new Date(start + 28800000);
    const pages = events
      .filter((e) => e.timestamp >= start && e.timestamp < start + 86400000)
      .sort((a, b) => a.timestamp - b.timestamp);
    if (!pages.length) continue;
    const variant = day.getUTCDay();
    books.push({
      start,
      day,
      pages,
      pair: returnPair(pages),
      label: `${day.getUTCMonth() + 1}月${day.getUTCDate()}日`,
      total: pages.reduce((n, e) => n + e.duration, 0),
      style: {
        "--cover": covers[variant],
        "--height": `${[68, 76, 65, 82, 73, 78, 70][variant]}px`,
        "--angle": `${[-4, 0, 2, 0, -2, 3, 2][variant]}deg`,
      },
    });
  }
  return books;
}
export interface Book {
  start: number;
  day: Date;
  pages: Session[];
  pair: ReturnType<typeof returnPair>;
  label: string;
  total: number;
  style: Record<string, string>;
}
export function remark(book: Book) {
  const { pages, pair } = book;
  if (pair) {
    if (
      new Date(pair.first.timestamp + 28800000).getUTCHours() < 12 &&
      new Date(pair.second.timestamp + 28800000).getUTCHours() >= 18
    )
      return "上午夹的书签，晚上还真用上了。";
    return `${time(pair.first)} 夹的书签，${time(pair.second)} 又翻到了。`;
  }
  if (pages.length > 1)
    return `从 ${time(pages[0])} 到 ${time(pages[pages.length - 1])}，我替你夹好了 ${pages.length} 张书签。`;
  if (pages[0].taskId != null) return "这一项画上了勾。我负责把这一页收好。";
  if (pages[0].notes) return "你留下的那行字，我也一起夹进书里了。";
  return `这 ${book.total} 分钟，我在书架上给它留了个位置。`;
}
