import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  type CSSProperties,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { Session } from "../api/types";
import { useAuth } from "../hooks/useAuth";
import { useGetSessions, useGetSubjects } from "../hooks/useQueries";
import { passBook, reduceMotion } from "./studyDeskMotion";
import "./StudyDesk.css";

const art = (name: string) => `${import.meta.env.BASE_URL}desk/${name}.webp`;
const covers = [
  "#af99bd",
  "#a4b398",
  "#cca18f",
  "#d6ba81",
  "#9bb7bf",
  "#c59ea8",
  "#b3a89b",
];
const clock = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const time = (entry: Session) => clock.format(entry.timestamp);
const localDay = (day: Date) =>
  [day.getFullYear(), day.getMonth() + 1, day.getDate()].join("-");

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
        entry.subjectId != null ||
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
function recentBooks(events: Session[], today: number) {
  const books: Book[] = [];
  for (let offset = 6; offset >= 0; offset--) {
    const day = new Date(today);
    day.setDate(day.getDate() - offset);
    const start = day.getTime();
    const end = new Date(day);
    end.setDate(end.getDate() + 1);
    const pages = events
      .filter((e) => e.timestamp >= start && e.timestamp < end.getTime())
      .sort((a, b) => a.timestamp - b.timestamp);
    if (!pages.length) continue;
    const variant = day.getDay();
    books.push({
      start,
      day,
      pages,
      pair: returnPair(pages),
      label: `${day.getMonth() + 1}月${day.getDate()}日`,
      total: pages.reduce((n, e) => n + e.duration, 0),
      style: {
        "--cover": covers[variant],
        "--height": `${[68, 76, 65, 82, 73, 78, 70][variant]}px`,
        "--angle": `${[-4, 0, 2, 0, -2, 3, 2][variant]}deg`,
      } as CSSProperties,
    });
  }
  return books;
}
interface Book {
  start: number;
  day: Date;
  pages: Session[];
  pair: ReturnType<typeof returnPair>;
  label: string;
  total: number;
  style: CSSProperties;
}
function remark(book: Book) {
  const { pages, pair } = book;
  if (pair) {
    if (
      new Date(pair.first.timestamp).getHours() < 12 &&
      new Date(pair.second.timestamp).getHours() >= 18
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
function SpineDate({ day }: { day: Date }) {
  return (
    <span>
      <span>{day.getMonth() + 1}</span>月<span>{day.getDate()}</span>日
    </span>
  );
}
const temporaryStamps = new Map<string, number>();
function readStamp(key: string) {
  try {
    const saved = Number(localStorage.getItem(key));
    if (Number.isFinite(saved) && saved > 0 && saved <= 8640000000000000)
      return saved;
  } catch {
    /* Storage can be disabled. */
  }
  return temporaryStamps.get(key);
}
function midnight() {
  return new Date().setHours(0, 0, 0, 0);
}
type View = "reading" | "claim" | "stamping" | "receipt";

export default function StudyDesk({
  onStartPlan,
  onStartFocus,
}: { onStartPlan: () => void; onStartFocus: () => void }) {
  const events = useGetSessions();
  const { data: subjects } = useGetSubjects();
  const { username } = useAuth();
  const [today, setToday] = useState(midnight);
  useEffect(() => {
    const next = new Date(today);
    next.setDate(next.getDate() + 1);
    const refresh = () => setToday(midnight());
    const timer = setTimeout(
      refresh,
      Math.max(1, next.getTime() - Date.now() + 100),
    );
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [today]);
  const books = useMemo(
    () => recentBooks(events.data ?? [], today),
    [events.data, today],
  );
  const [selected, select] = useState<number | null>(null);
  const [offering, offer] = useState<number | null>(null);
  const [view, setView] = useState<View>("reading");
  const book = books.find((b) => b.start === selected) ?? books.at(-1);
  const offered = books.find((b) => b.start === offering);
  const key = book
    ? `studyflow:desk:stamp:v1:${encodeURIComponent(username ?? "local")}:${localDay(book.day)}`
    : "";
  const [, refreshStamp] = useState(0);
  const stamp = key ? readStamp(key) : undefined;
  const stub = useRef<HTMLButtonElement>(null);
  const slip = useRef<HTMLButtonElement>(null);
  const rack = useRef<HTMLDivElement>(null);
  const actor = useRef<HTMLDivElement>(null);
  const hand = useRef<HTMLButtonElement>(null);
  const journal = useRef<HTMLElement>(null);
  const desk = useRef<HTMLElement>(null);
  // A short screen may be scrolled to the controls when the stage changes.
  useLayoutEffect(() => {
    if (offering === null && view !== "claim") return;
    const frame = requestAnimationFrame(() => {
      const section = desk.current;
      if (!section) return;
      const rect = section.getBoundingClientRect();
      const top = window.innerWidth < 768 ? 64 : 0;
      if (
        rect.top < top ||
        (view === "claim" && rect.bottom > window.innerHeight)
      ) {
        section.scrollIntoView({ block: "start" });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [offering, view]);
  const drag = useRef<number[] | null>(null);
  const ticket = view === "claim" || view === "stamping";
  const pair = book?.pair;
  const hasTicket = !!(pair || stamp);
  const title = (e: Session) =>
    e.title || subjects?.find((s) => s.id === e.subjectId)?.name || "自由专注";
  const task = pair
    ? pair.first.title ||
      pair.first.notes?.split("：").slice(1).join("：") ||
      title(pair.first)
    : "";
  const route = pair ? `${time(pair.first)} → ${time(pair.second)}` : "";
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === key || e.key === null) refreshStamp((n) => n + 1);
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [key]);
  useEffect(() => {
    if (selected !== null && selected !== book?.start) {
      select(null);
      offer(null);
      setView("reading");
    }
    if (!hasTicket && view !== "reading") setView("reading");
  }, [book?.start, selected, hasTicket, view]);
  useEffect(() => {
    if (view !== "stamping") return;
    const timer = setTimeout(
      () => setView("receipt"),
      reduceMotion() ? 0 : 480,
    );
    return () => clearTimeout(timer);
  }, [view]);
  useLayoutEffect(() => {
    const look = actor.current;
    const shelf = rack.current;
    const copy = hand.current;
    if (!look || !shelf || !copy || !offered) return;
    const original = shelf.querySelector<HTMLElement>(".desk-in-hand");
    if (!original) return;
    passBook(look, shelf, original, copy);
    copy.focus({ preventScroll: true });

    return () => {
      for (const anim of look.getAnimations({ subtree: true })) anim.cancel();
    };
  }, [offered]);
  function pick() {
    if (offered && books.length === 1) {
      openBook(offered.start);
      return;
    }
    const other = books.filter(
      (b) => b.start !== offered?.start && b.start !== book?.start,
    );
    const choices = other.length
      ? other
      : books.filter((b) => b.start !== offered?.start);
    const choice = choices[Math.floor(Math.random() * choices.length)];
    if (choice) offer(choice.start);
  }
  function openBook(day: number) {
    const fromPaw = offering === day;
    offer(null);
    select(day);
    const spine = rack.current?.querySelector<HTMLElement>(
      `[data-day="${day}"]`,
    );
    if (fromPaw)
      requestAnimationFrame(() => spine?.focus({ preventScroll: true }));
    if (reduceMotion()) return;
    spine?.animate(
      [{ translate: "0 0" }, { translate: "0 -8px" }, { translate: "0 -3px" }],
      { duration: 320, easing: "ease-in-out" },
    );
    journal.current?.animate(
      [
        {
          opacity: 0.64,
          transform: fromPaw
            ? "perspective(850px) translateY(-14px) rotateX(-10deg) rotateY(-10deg) scale(.94)"
            : "perspective(850px) rotateY(-6deg)",
        },
        { opacity: 1, transform: "none" },
      ],
      { duration: fromPaw ? 440 : 260, easing: "cubic-bezier(.2,.75,.2,1)" },
    );
  }
  function returnToPage() {
    setView("reading");
    drag.current = null;
    requestAnimationFrame(() => stub.current?.focus({ preventScroll: true }));
  }
  function take() {
    if (view !== "claim" || !key) return;
    drag.current = null;
    if (readStamp(key)) {
      setView("receipt");
      return;
    }
    const now = Date.now();
    try {
      localStorage.setItem(key, String(now));
    } catch {
      temporaryStamps.set(key, now);
    }
    setView("stamping");
  }
  function records(b: Book) {
    return (
      <ol className="desk-rows">
        {b.pages.map((e) => (
          <li key={e.id}>
            <time>{time(e)}</time>
            <div>
              <b>{title(e)}</b>
              {e.notes && <small>{e.notes}</small>}
            </div>
            <span>{e.duration} 分</span>
          </li>
        ))}
      </ol>
    );
  }
  return (
    <section ref={desk} className="study-desk" aria-label="荣誉小屋">
      <header className="desk-heading">
        <h2>我的书桌</h2>
        <span aria-live="polite">
          {offered
            ? `点书接过${offered.label}的手记`
            : ticket
              ? "轻点或拖走小票"
              : "近七天 · 一天一本"}
        </span>
      </header>
      <div className="desk-stage">
        <div hidden={ticket}>
          <div className="desk-scene">
            <div className="desk-shelf" ref={rack}>
              {books.map((b) => (
                <button
                  type="button"
                  key={b.start}
                  data-day={b.start}
                  className={`desk-book${offered === b ? " desk-in-hand" : ""}`}
                  style={b.style}
                  aria-pressed={b === book}
                  aria-label={`翻开${b.label}的手记`}
                  onClick={() => openBook(b.start)}
                >
                  <SpineDate day={b.day} />
                </button>
              ))}
            </div>
            <div
              ref={actor}
              className={`desk-actor${offered ? " desk-presenting" : ""}`}
            >
              <img
                className="desk-peek"
                src={art(book ? "peek" : "idle")}
                alt=""
              />
              <img className="desk-reach" src={art("reach")} alt="" />
              <img className="desk-offer" src={art("offer")} alt="" />
              {offered && (
                <button
                  key={offered.start}
                  type="button"
                  ref={hand}
                  className="desk-book desk-offered"
                  style={offered.style}
                  onClick={() => openBook(offered.start)}
                  aria-label={`接过${offered.label}的手记`}
                >
                  <SpineDate day={offered.day} />
                </button>
              )}
            </div>
          </div>
          {book ? (
            <div className="desk-wood">
              <article className="desk-journal" ref={journal}>
                <div className="desk-pages">
                  <div className="desk-day">
                    <h3>{book.label}</h3>
                    <span>
                      {book.pages.length} 笔学习 · 共 {book.total} 分钟
                    </span>
                  </div>
                  <aside>
                    <small>学伴批注</small>
                    <p>「{remark(book)}」</p>
                    <span>—— 值班水獭</span>
                  </aside>
                  <div className="desk-entries" key={book.start}>
                    {records(book)}
                  </div>
                </div>
                {hasTicket && (
                  <button
                    type="button"
                    className={`desk-stub${stamp ? "" : " desk-unclaimed"}`}
                    ref={stub}
                    aria-label={stamp ? "查看已盖印的小票" : "抽出未盖印的票根"}
                    onClick={() => {
                      offer(null);
                      select(book.start);
                      setView(stamp ? "receipt" : "claim");
                      if (!stamp)
                        requestAnimationFrame(() =>
                          slip.current?.focus({ preventScroll: true }),
                        );
                    }}
                  >
                    {stamp ? (
                      <>
                        <img src={art("stamp")} alt="" />
                        已签收
                      </>
                    ) : (
                      <>票根 ↗</>
                    )}
                  </button>
                )}
              </article>
            </div>
          ) : (
            <p className="desk-empty">
              {events.isError
                ? "手记暂时没取到。"
                : events.isLoading
                  ? "正在整理书架…"
                  : "桌子腾好了，等你的第一页。"}
            </p>
          )}
        </div>
        {ticket && book && (
          <div className="desk-claim">
            <button
              type="button"
              className="desk-slip"
              ref={slip}
              onClick={take}
              aria-label="领取小票"
              onPointerDown={(e) => {
                drag.current = [e.clientX, e.clientY];
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                const start = drag.current;
                if (
                  start &&
                  Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 18
                )
                  take();
              }}
              onPointerUp={() => {
                drag.current = null;
              }}
              onPointerCancel={() => {
                drag.current = null;
              }}
            >
              <small>又回来啦</small>
              <b>{task}</b>
              <span>当天共 {book.total} 分钟</span>
              <time>{route}</time>
              {view === "stamping" && (
                <img className="desk-ink" src={art("stamp")} alt="水獭签章" />
              )}
            </button>
            <img
              className="desk-paw"
              src={art(view === "stamping" ? "release" : "hold")}
              alt=""
            />
          </div>
        )}
      </div>
      <div className="desk-controls">
        {ticket ? (
          <button
            type="button"
            disabled={view === "stamping"}
            onClick={returnToPage}
          >
            返回手记
          </button>
        ) : (
          book && (
            <button type="button" onClick={pick}>
              {offered
                ? books.length > 1
                  ? "换一本"
                  : "接过这本书"
                : "让水獭挑一本"}
            </button>
          )
        )}
        {events.isError && (
          <button type="button" onClick={() => events.refetch()}>
            重试
          </button>
        )}
        <button
          type="button"
          onClick={onStartFocus}
          className="desk-primary"
          data-ocid="dashboard.focus_button"
        >
          开始专注
        </button>
        <button
          type="button"
          onClick={onStartPlan}
          data-ocid="dashboard.primary_button"
        >
          去学习计划
        </button>
      </div>
      <Dialog
        open={view === "receipt" && !!book}
        onOpenChange={(v) => {
          if (!v) returnToPage();
        }}
      >
        {book && (
          <DialogContent
            className="desk-receipt"
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              stub.current?.focus({ preventScroll: true });
            }}
          >
            <small>StudyFlow · 荣誉小屋</small>
            <DialogTitle>又回来啦</DialogTitle>
            <DialogDescription>
              {book.label} · 当天共 {book.total} 分钟
            </DialogDescription>
            {pair && (
              <p className="desk-reason">
                {task} · {route}
              </p>
            )}
            {records(book)}
            <div className="desk-signed">
              <span>
                {stamp &&
                  `首次盖印 · ${new Date(stamp).toLocaleString("zh-CN", { hour12: false })}`}
                {temporaryStamps.has(key) && "（仅本次打开有效）"}
              </span>
              <img src={art("stamp")} alt="水獭签章" />
            </div>
            <button type="button" className="desk-file" onClick={returnToPage}>
              收好小票
            </button>
          </DialogContent>
        )}
      </Dialog>
    </section>
  );
}
