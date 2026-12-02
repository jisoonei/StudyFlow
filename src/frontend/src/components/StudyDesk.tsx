import { useState, useRef, type CSSProperties } from "react";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "@/components/ui/dialog";
import { useGetSessions, useGetSubjects } from "../hooks/useQueries";
import type { Session } from "../api/types";
import "./StudyDesk.css";

const art = (name: string) => `${import.meta.env.BASE_URL}desk/${name}.webp`;
const poses = ["idle", "peek", "offer", "hold", "release"] as const;
type Pose = (typeof poses)[number];
const covers = [
	"#af99bd",
	"#a4b398",
	"#cca18f",
	"#d6ba81",
	"#9bb7bf",
	"#c59ea8",
	"#b3a89b",
];
function recentBooks(events: Session[]) {
	const today = new Date();
	const books: Array<{
		start: number;
		day: Date;
		pages: Session[];
		label: string;
		total: number;
		style: CSSProperties;
	}> = [];
	for (let offset = 6; offset >= 0; offset--) {
		const day = new Date(today);
		day.setDate(day.getDate() - offset);
		day.setHours(0, 0, 0, 0);
		const end = new Date(day);
		end.setDate(day.getDate() + 1);
		const start = day.getTime();
		const pages = events
			.filter((e) => e.timestamp >= start && e.timestamp < end.getTime())
			.sort((a, b) => a.timestamp - b.timestamp);
		if (!pages.length) continue;
		const variant = day.getDay();
		books.push({
			start,
			day,
			pages,
			label: day.getMonth() + 1 + "月" + day.getDate() + "日",
			total: pages.reduce((n, e) => n + e.duration, 0),
			style: {
				"--cover": covers[variant],
				"--height": [13, 14, 12, 15, 13, 14, 12][variant],
				"--angle": [-5, 0, 3, 0, -2, 4, 2][variant] + "deg",
			} as CSSProperties,
		});
	}
	return books;
}

export default function StudyDesk({
	onStartPlan,
	onStartFocus,
}: { onStartPlan: () => void; onStartFocus: () => void }) {
	const events = useGetSessions();
	const { data: subjects } = useGetSubjects();
	const books = recentBooks(events.data ?? []);
	const [selected, select] = useState<number | null>(null);
	const [pose, setPose] = useState<Pose>("idle");
	const [open, setOpen] = useState(false);
	const drag = useRef<number[] | null>(null);
	const claimButton = useRef<HTMLButtonElement>(null);
	const book = books.find((b) => b.start === selected) ?? books.at(-1);
	const currentPose = book ? pose : "idle";
	const ticket = currentPose === "hold" || currentPose === "release";
	function pick(start: number, next: Pose) {
		select(start);
		setPose(next);
	}
	function offer() {
		const others = books.filter((b) => b.start !== selected);
		const choices = others.length ? others : books;
		const choice = choices[Math.floor(Math.random() * choices.length)];
		if (choice) pick(choice.start, "offer");
	}
	function receive() {
		if (book) {
			setPose("release");
			setOpen(true);
		}
	}
	const caption = events.isError
		? "手记暂时没取到。"
		: events.isLoading
			? "正在整理书架…"
			: !book
				? "桌子腾好了，等你的第一页。"
				: ticket
					? "票角我压住了，伸手拿吧。"
					: currentPose === "offer"
						? "这本我挑的。看看那天留下了什么？"
						: selected !== null
							? book.label +
								" · " +
								book.pages.length +
								" 笔学习，共 " +
								book.total +
								" 分钟"
							: "近七天的学习，一天收成一本。";
	return (
		<section className="study-desk" aria-label="我的书桌">
			<div className="desk-stage">
				<h2>我的书桌</h2>
				<div className="desk-shelf">
					{books.map((b) => (
						<button
							key={b.start}
							style={b.style}
							className={
								"desk-book " +
								(currentPose === "offer" && b.start === selected
									? "in-hand"
									: "")
							}
							aria-label={"翻开" + b.label + "的手记"}
							onPointerEnter={() => {
								if (pose === "idle") setPose("peek");
							}}
							onPointerLeave={() => {
								if (pose === "peek" && selected === null) setPose("idle");
							}}
							onClick={() => pick(b.start, "peek")}
						>
							{b.label}
						</button>
					))}
				</div>
				<div className="desk-actor">
					{poses.map((name) => (
						<img
							key={name}
							className="desk-animal"
							style={{
								visibility: name === currentPose ? "visible" : "hidden",
							}}
							src={art(name)}
							alt=""
						/>
					))}
					{currentPose === "offer" && book && (
						<button
							className="desk-book offered-book"
							style={book.style}
							onClick={() => pick(book.start, "hold")}
							aria-label="取出这本手记的小票"
						>
							{book.label}
						</button>
					)}
					{ticket && book && (
						<button
							className="desk-slip"
							aria-label="取走学习小票"
							onClick={receive}
							onPointerDown={(e) => {
								drag.current = [e.clientX, e.clientY];
								e.currentTarget.setPointerCapture(e.pointerId);
							}}
							onPointerMove={(e) => {
								if (
									drag.current &&
									Math.hypot(
										e.clientX - drag.current[0],
										e.clientY - drag.current[1],
									) > 22
								) {
									drag.current = null;
									receive();
								}
							}}
							onPointerUp={() => {
								drag.current = null;
							}}
							onPointerCancel={() => {
								drag.current = null;
							}}
						>
							<small>学习入账单</small>
							<strong>{book.total} 分钟</strong>
							{currentPose === "release" && (
								<img src={art("stamp")} alt="已盖印" />
							)}
						</button>
					)}
				</div>
			</div>
			<div className="desk-controls">
				<p aria-live="polite">
					{currentPose === "release"
						? "爪印签收。想再看看，票还在这儿。"
						: caption}
				</p>
				<div>
					{book && (
						<>
							<button onClick={offer}>让水獭挑一本</button>
							<button
								className="desk-primary"
								ref={claimButton}
								onClick={() => (ticket ? receive() : pick(book.start, "hold"))}
							>
								{currentPose === "release"
									? "查看小票"
									: ticket
										? "领取小票"
										: "取出学习小票"}
							</button>
						</>
					)}
					{events.isError && (
						<button onClick={() => events.refetch()}>重试</button>
					)}
					<button onClick={onStartFocus} data-ocid="dashboard.focus_button">
						开始专注
					</button>
					<button onClick={onStartPlan} data-ocid="dashboard.primary_button">
						去学习计划
					</button>
				</div>
			</div>
			<Dialog open={open && !!book} onOpenChange={setOpen}>
				{book && (
					<DialogContent
						className="desk-receipt"
						onCloseAutoFocus={(e) => {
							e.preventDefault();
							claimButton.current?.focus();
						}}
					>
						<div className="receipt-head">
							<small>StudyFlow · 小窝藏书室</small>
							<DialogTitle>学习入账单</DialogTitle>
							<DialogDescription>
								{book.day.toLocaleDateString("zh-CN", {
									year: "numeric",
									month: "long",
									day: "numeric",
								})}{" "}
								· 单日手记
							</DialogDescription>
						</div>
						<div className="receipt-total">
							<div>
								<strong>{book.total}</strong> 分钟
							</div>
							<img src={art("stamp")} alt="水獭签章" />
						</div>
						<ol>
							{book.pages.map((e) => (
								<li key={e.id}>
									<time>
										{new Date(e.timestamp).toLocaleTimeString("zh-CN", {
											hour: "2-digit",
											minute: "2-digit",
										})}
									</time>
									<div>
										<b>
											{e.taskId != null ? "✓ " : ""}
											{e.title ||
												subjects?.find((s) => s.id === e.subjectId)?.name ||
												"自由专注"}
										</b>
										{e.notes && <small>{e.notes}</small>}
									</div>
									<span>{e.duration} 分</span>
								</li>
							))}
						</ol>
						<div className="receipt-end">
							<span>{book.pages.length} 笔已入账</span>
							<span>值班员 · 小水獭</span>
						</div>
						<button className="desk-file" onClick={() => setOpen(false)}>
							收好小票
						</button>
					</DialogContent>
				)}
			</Dialog>
		</section>
	);
}
