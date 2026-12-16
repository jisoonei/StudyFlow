// StudyFlow uses Beijing civil dates. UTC arithmetic avoids browser DST offsets.
const dayMs = 86400000;
export function dateKey(timestamp: number) {
  return new Date(timestamp + 8 * 3600000).toISOString().slice(0, 10);
}
export function monthGrid(month: string) {
  const start = Date.parse(`${month}-01T00:00:00Z`);
  const first = new Date(start);
  const next = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1);
  return {
    offset: (first.getUTCDay() + 6) % 7,
    days: Array.from({ length: (next - start) / dayMs }, (_, i) =>
      new Date(start + i * dayMs).toISOString().slice(0, 10),
    ),
    previous: new Date(start - dayMs).toISOString().slice(0, 7),
    next: new Date(next).toISOString().slice(0, 7),
  };
}
