// Read-only semantic routing. Never forward user text as a generated command.
import { guide, validStudy, type Study, type Guide } from "./studyGuide";

type Event = {
	timestamp: number;
	duration: number;
	occurredAt?: number;
	deletedAt?: number | null;
};
type Window = "今天" | "昨天" | "本周" | "上周" | "近七天";
type Decision =
	| { kind: "answer"; answer: Guide }
	| { kind: "time"; windows: Window[] }
	| { kind: "agenda" }
	| { kind: "budget"; minutes: number };
const DAY = 86400000;
export function report(rows: Event[], windows: Window[], now: number) {
	const day = Math.floor((now + 28800000) / DAY);
	const start = day * DAY - 28800000;
	const monday = start - ((day + 3) % 7) * DAY;
	const spans: Record<Window, [number, number]> = {
		今天: [start, now + 1],
		昨天: [start - DAY, start],
		本周: [monday, now + 1],
		上周: [monday - 7 * DAY, monday],
		近七天: [start - 6 * DAY, now + 1],
	};
	return (
		windows
			.map((w) => {
				const [a, b] = spans[w];
				let minutes = 0,
					count = 0;
				for (const item of rows) {
					const t = item.occurredAt ?? item.timestamp;
					if (
						item.deletedAt == null &&
						Number.isFinite(t) &&
						t >= 0 &&
						t >= a &&
						t < b &&
						Number.isFinite(item.duration) &&
						item.duration > 0
					) {
						minutes += item.duration;
						count++;
					}
				}
				return count
					? w + "学了 " + minutes + " 分钟（" + count + " 次）"
					: w + "还没有已保存的学习记录";
			})
			.join("，") + "。按北京时间统计，进行中的计时未计入。"
	);
}
const periods: [Window, RegExp][] = [
	["今天", /今儿|今天|今日|今个|今早到现在/],
	["昨天", /昨日|昨天|昨儿/],
	["上周", /上(?:一|个)?(?:周|星期|礼拜)/],
	["本周", /本周|这周|这一周内|本星期|这(?:个)?(?:星期|礼拜)/],
	["近七天", /(?:最近|过去|近|这)(?:的)?(?:一周|7天|七天)/],
];
const topics: [string, RegExp][] = [
	["英语", /英语|英文|English/i],
	["六级", /六级|CET6/i],
	["四级", /四级|CET4/i],
	["高数", /高数|高等数学|微积分/],
	["数学", /数学/],
	["概率论", /概率|随机变量/],
	["数据结构", /数据结构/],
	["计算机网络", /计网|计算机网络/],
	["操作系统", /操作系统/],
	["计组", /计组|组成原理/],
	["Python", /python/i],
	["SQL", /sql|数据库/i],
	["政治", /政治/],
	["物理", /物理/],
	["语文", /语文/],
	["考研408", /408/],
];
const skills: [string, RegExp][] = [
	["听力", /听写|精听|听力|听不清|听不懂|听英语|磨耳朵/],
	["单词", /词汇|背词|单词|记词|词表/],
	["口语", /口语|跟读|开口说/],
	["写作", /写作|作文/],
	["阅读", /阅读|读文章|精读|读短文/],
	["错题", /错题/],
];
const identify = (q: string, table: [string, RegExp][]) =>
	table.find(([, pattern]) => pattern.test(q))?.[0];
function numeral(s: string) {
	if (/^\d+$/.test(s)) return Number(s);
	const digits = "零一二三四五六七八九";
	const [a, b] = s.replace(/两/g, "二").split("十");
	return b === undefined
		? digits.indexOf(a)
		: (a ? digits.indexOf(a) : 1) * 10 + (b ? digits.indexOf(b) : 0);
}
const lengthPattern =
	/半个?小时|(?:\d+|[一二两三四五六七八九]?十[一二三四五六七八九]?|[一二两三四五六七八九])(?:个半小时|个?小时|分钟|刻钟|min(?:ute)?s?)/gi;
function duration(v?: string) {
	if (!v) return;
	if (v.startsWith("半")) return 30;
	const n = numeral(v.replace(/个半小时|个?小时|分钟|刻钟|min(?:ute)?s?/i, ""));
	return v.endsWith("刻钟")
		? n * 15
		: v.endsWith("小时")
			? n * 60 + (v.includes("半") ? 30 : 0)
			: n;
}
const answer = (text: string, prompts?: string[], state?: Study): Decision => ({
	kind: "answer",
	answer: { text, state, prompts },
});
const change =
	/换(?:一?个|一种|个别的|种|别的)|还有别的|其他方法|这个不适合|不想这样|太难|简单点|具体点|展开说|举个例子|详细点|第一步怎么/;
function alternative(title: string, n: number | undefined, turn: number) {
	const short = n ? Math.min(n, 5) : 5;
	const options: [RegExp, string, string][] = [
		[
			/听力/,
			"先别听整段。截取一句，按暂停，写下你听到的几个词。再看原文，找出第一个漏掉的词。",
			"换成跟读。选一句能看懂的话，听完停下来模仿语气，录下自己读的版本，比较哪一处停顿不同。",
		],
		[
			/单词|词汇/,
			"只挑三个总记混的词，遮住英文，看中文拼写。拼错的部分单独圈出来，再试一次。",
			"换个方向。给每个词想一个你今天真的会用到的场景，用它说一句话，明天再凭场景回忆。",
		],
		[
			/阅读|英语|六级|四级/,
			"先看一道题，圈出题干里的关键词，再回原文找同义表达。只读定位句和前后各一句。",
			"挑一段短文，只看每句的主语和动词，读完用中文说出作者最想表达的一句话。",
		],
		[
			/SQL/i,
			"拿一张成绩表 scores，先写出你想看到的结果，再试着按科目分组求平均分。",
			"先只查一列。试试 SELECT score FROM scores WHERE score >= 60，想想刚好 60 分会不会出现。",
		],
		[
			/数学|概率|高数/,
			"把一道例题的答案盖住，只做一件事：写出题目给了什么、要求什么，再选一个能连起两者的公式。",
			"从答案倒推。看最后一步用了哪个条件，然后往前追一行，找到自己没理解的那一步。",
		],
		[
			/Python|编程/i,
			"写下 print(list(range(1, 5)))，先猜输出，再运行。把 5 改成 1，看看发生什么。",
			"挑一段跑通的代码，改动一个输入，用纸笔逐行写出变量的值，再和实际输出对照。",
		],
	];
	const row = options.find(([p]) => p.test(title));
	const step = row
		? row[turn % 2 ? 1 : 2]
		: turn % 2
			? "先从目录选一个小标题，把它改写成问题。合上书，试着回答一句。"
			: "找一个最小的例子，照着做一遍，再把其中一个条件换掉，看看结果怎么变。";
	return (
		(n && n > short
			? "保留「" +
				title +
				"」的 " +
				n +
				" 分钟，前 " +
				short +
				" 分钟换个做法。"
			: "「" + title + "」先试 " + short + " 分钟。") + step
	);
}
function cleaned(raw: string) {
	return raw
		.trim()
		.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 65248))
		.replace(/\s+/g, "")
		.replace(/[。！!？?呀啊呢嘛吧啦哦哈～~]+$/, "");
}
export function interpret(
	raw: string,
	owner: string,
	now: number,
	prior?: Study,
): Decision | undefined {
	const q = cleaned(raw).replace(/分别/g, "各").replace(/钟头/g, "小时");
	const s = validStudy(prior, owner, now);
	if (!owner || !q) return;
	if (/^(?:算了|取消|放弃|不用了|暂停|结束|不学了|先不学)$/.test(q)) return;
	if (
		/(?:^|请|帮我|给我|立即|现在|直接|继续)(?:开始|启动|暂停|恢复|结束)|我要开始|计时器|创建|设定|加一条|帮我加|打个卡/.test(
			q,
		)
	)
		return;
	if (
		/如果我说|假如|例如|比如说|[“”「」"'‘’]|删除|新建|新增|添加|创建|设为|加入计划|设置|打卡|帮我记|启动|开启计时|结束计时|暂停计时|开始专注|开始计时/.test(
			q,
		)
	)
		return;
	if (
		/(?:第[一二三四五六七八九十\d]+题|这道题|这题|这篇|选项|答案|选[A-D])/i.test(
			q,
		) &&
		/为什么|为啥|怎么解|怎么做|哪里错|怎么看|解释|凭什么|依据|理由|讲讲|选哪个|选什么/.test(
			q,
		)
	)
		return answer(
			"我还看不到完整题目。请把题干、选项和相关原文贴出来，尤其是你拿不准的那两项。仅凭题号没法判断答案。",
		);
	const correction = q.match(
		/(?:不想|别|不要|不练|不是|不学)(.+?)(?:了?[，,]|改成|改练|换成|而是)(.+)/,
	);
	if (
		/别|不要|不用|不想|不学|不练|不查|不看|不是|不需要|取消/.test(q) &&
		!correction &&
		!change.test(q)
	)
		return;
	if (
		/别|不要|不练|不想|取消|不查|不用|不需要/.test(q) &&
		correction &&
		/查|提醒|任务|待办|计时|统计|专注/.test(q)
	)
		return;
	if (
		/提醒|闹钟/.test(q) &&
		/下(?:一|次|个|条|回)|几时|何时|几点|什么时候|多久|有没有|有没|哪天|啥时|还有什么|有哪些|啥时候|最先.*响|哪[个条].*响/.test(
			q,
		) &&
		!/提醒我(?:去|要|学|背|做|看)|\d点|[一二三四五六七八九十]点|叫我|加个|定个|设个/.test(
			q,
		)
	)
		return { kind: "agenda" };
	if (/提醒|闹钟|倒数日|倒计时|按时/.test(q)) return;
	const windows = periods.filter(([, p]) => p.test(q)).map(([w]) => w);
	const relevant = /学|专注|用时|花了|投入|时长|计时|刷了|读了/.test(q);
	const measure =
		/多久|几分|几小时|几个小时|多少|多长|时长|用时|多会儿|时间有|合计|总计|一共|总共|加起来|多少时间|对比|比较|差多少|比.*多|比.*少/.test(
			q,
		);
	if (
		/今早|上午|下午|今晚|昨晚|晚自习|早上|这两天|前天|上个月|上上周|本月|这个月/.test(
			q,
		) &&
		measure &&
		relevant
	)
		return answer("我现在能按整天、自然周或最近七天统计。想看哪个时间段？", [
			"今天学了多久",
			"本周学了多久",
			"最近七天学了多久",
		]);
	if (
		windows.length &&
		!/任务|待办|还能|还要|打算|准备|想学|能学|要学|计划|安排|还剩|应该|目标|建议|可以学|需要|明天/.test(
			q,
		) &&
		((measure && relevant) ||
			/^(?:那|再看|看看|换成|查下)?(?:上周|这周|本周|今天|昨天|近七天|最近七天)$/.test(
				q,
			))
	) {
		if (identify(q, topics) || identify(q, skills))
			return answer(
				"你问的是单科时长。目前这里能查所有科目的合计，单科请到学习记录里核对。",
				["今天学了多久", "本周学了多久"],
			);
		if (/多少次|多少个任务|多少项|几次|多少天|几个任务|多少道/.test(q)) return;
		return { kind: "time", windows };
	}
	if (
		!windows.length &&
		/(学了|专注了|学习了|学习时长|累计学习|学习时间)/.test(q) &&
		measure &&
		!/本次|这次|刚才|任务|今天还要/.test(q)
	)
		return answer("你想看哪段时间的学习记录？", [
			"今天学了多久",
			"本周学了多久",
			"最近七天学了多久",
		]);
	if (
		/任务|待办|作业|先(?:干|做)(?:点)?(?:啥|什么)|做点啥|干点啥|能干嘛|安排一下|干什么|做什么好|来得及|做点什么|能学点啥|学点什么|能做什么|能做啥|够做啥|先做啥|干点什么|学点啥|做啥|怎么利用|够干啥|能干点什么/.test(
			q,
		) &&
		!/优先|跳过|排除|不想|不要|别|启动|开始|新建|加个|完成了|定个|设个|帮我建|提醒|改成|两项|[二三四五\d]项/.test(
			q,
		)
	) {
		const times = q.match(lengthPattern) || [];
		if (
			times.length &&
			!identify(q, topics) &&
			!identify(q, skills) &&
			/哪些|什么|哪[些个项]|能做|能干|安排|来得及|推荐|先干|够|挑|怎么利用|啥|有空|做得完|干完/.test(
				q,
			)
		) {
			const n = duration(times[0]);
			if (
				times.length !== 1 ||
				!n ||
				n > 180 ||
				/[.负\-到至~]\d|\d\s+\d/.test(raw)
			)
				return answer(
					"你现在一共能用多少分钟？给我一个确定的时长，我再筛待办。",
				);
			return { kind: "budget", minutes: n };
		}
	}
	if (
		/待办|任务|作业|明天|下周|昨天|刚才学|记录|复盘|计时|学了|必须|我说|假设|然后开始|帮我写|代写/.test(
			q,
		)
	)
		return;
	if (
		/学不进去|提不起劲|静不下心|没心思|不在状态|脑子.*(?:乱|转不动)|完全没动力|好烦|好焦虑|压力好大|越学越焦虑/.test(
			q,
		)
	) {
		if (/累|困|睡|转不动/.test(q))
			return answer(
				"听起来你已经很累了。先离开屏幕，喝点水，缓一会儿。回来时只选一个能轻松收尾的小任务。",
				["挑个短待办", "我有10分钟帮我安排一项"],
			);
		return answer(
			"先把今天要做的事放一放。现在最难的是不知道从哪里开始，还是卡在某一科？你可以告诉我科目，或者我帮你挑一件十分钟以内的事。",
			["我有10分钟帮我安排一项", "学英语"],
		);
	}
	const source = correction ? correction[2] : q;
	const spans = source.match(lengthPattern) || [];
	const minutes = duration(spans[0]);
	if (/\d\s+\d|[负.\-]\s*\d|\d到\d|\d至\d|大约|左右|分钟半|小时半/.test(raw))
		return;
	const topicsIn = source
		.split(/和|跟|以及|还有|再学|然后|接着|、|[，,]/)
		.map((x) => ({
			title: identify(x, topics) || identify(x, skills),
			minutes: duration(x.match(lengthPattern)?.[0]),
		}))
		.filter((x) => x.title);
	if (topicsIn.length > 1 && new Set(topicsIn.map((x) => x.title)).size > 1) {
		if (/还是|或者|各自选/.test(source)) return;
		const each = /各|每(?:个|门|科|项)/.test(source) && spans.length === 1;
		// A trailing list can be paired only when every subject and duration has one position.
		const paired =
			/各/.test(source) &&
			spans.length === topicsIn.length &&
			new Set(topicsIn.map((x) => x.title)).size === topicsIn.length &&
			!topicsIn.slice(0, -1).some((x) => x.minutes !== undefined) &&
			source.indexOf("各") < source.search(lengthPattern) &&
			!/总共|一共|总计|合计|还是|或|到|至|[~～]/.test(source);
		const choices = topicsIn.map((x, i) => ({
			title: x.title!,
			minutes: each ? minutes : paired ? duration(spans[i]) : x.minutes,
		}));
		if (
			(!each && spans.length !== topicsIn.length) ||
			choices.some((x) => !x.minutes || x.minutes > 180)
		)
			return answer(
				"你提到了" +
					choices.map((x) => x.title).join("和") +
					"。每一项各留多久？也可以先选一项。",
				choices.map((x) => x.title),
			);
		const labels = choices.map((x) => x.title + " " + x.minutes + " 分钟");
		return answer(
			labels.join("，") +
				"，一共 " +
				choices.reduce((sum, x) => sum + x.minutes!, 0) +
				" 分钟。先拆哪一项？还没有建任务或开始计时。",
			choices.map((x) => "先学" + x.title),
			{ owner, at: now, turns: 0, title: "待选学习内容", choices },
		);
	}
	if (s?.choices) {
		if (s.turns >= 5) return answer("这轮建议已结束，请重新说明科目和时长。");
		if (minutes !== undefined && (!minutes || minutes > 180))
			return answer("请给这一项留 1 到 180 分钟。");
		const pos = /^(?:先|选|就)?第?[一1]个?$/.test(q)
			? 0
			: /^(?:先|选|就)?第?[二2]个?$/.test(q)
				? 1
				: -1;
		const choice = s.choices.find((x) => q.includes(x.title)) ?? s.choices[pos];
		if (!choice && (identify(q, topics) || identify(q, skills))) return;
		if (!choice)
			return answer(
				"想先学哪一项？可以直接说科目。",
				s.choices.map((x) => x.title),
				{ ...s, turns: s.turns + 1 },
			);
		const selected = guide(
			"学" + choice.title + (minutes || choice.minutes) + "分钟",
			owner,
			now,
		);
		if (selected?.state)
			return {
				kind: "answer",
				answer: {
					...selected,
					state: { ...selected.state, at: s.at, turns: s.turns + 1 },
				},
			};
	}
	if (
		spans.length > 1 ||
		(/如果|别|不要|不学|不想|不练|取消/.test(source) && !change.test(source))
	)
		return;
	if (
		s &&
		change.test(source) &&
		!identify(source, topics) &&
		!identify(source, skills)
	) {
		if (s.turns >= 5)
			return answer("这轮建议已结束，想继续的话请告诉我科目和时间。");
		return answer(alternative(s.title, s.minutes, s.turns + 1), ["再换一种"], {
			...s,
			turns: s.turns + 1,
		});
	}
	const skill = identify(source, skills),
		subject = identify(source, topics);
	const continuing =
		s &&
		!subject &&
		(!skill ||
			/英语|英语听力|英文|四级|六级|单词|口语|听力|阅读|写作/.test(s.title));
	if (
		!skill &&
		!subject &&
		s &&
		/忘|背不|记不|记了|混淆|记混|跟不上|太快|听不|漏掉|听漏|抓不住|看得懂|不会做|没思路|无从下手|下不了手|做不来|不会写|看不懂|不会用|没听清|开不了口|不敢说/.test(
			source,
		)
	) {
		if (s.turns >= 5) return answer("这轮建议已结束，请重新说一下科目和卡点。");
		const follow = interpret(s.title + "，" + source, owner, now);
		if (follow?.kind === "answer" && !follow.answer.state)
			return answer(follow.answer.text, follow.answer.prompts, {
				...s,
				turns: s.turns + 1,
			});
		return answer(alternative(s.title, s.minutes, s.turns + 1), ["再换一种"], {
			...s,
			turns: s.turns + 1,
		});
	}
	if (!skill && !subject) {
		if (s && /太长了|时间不够|能短点|短一点|缩短点/.test(source) && !minutes)
			return answer(
				"那就把「" + s.title + "」缩短一点。你现在能留几分钟？",
				["5分钟", "10分钟"],
				{ ...s, turns: s.turns + 1 },
			);
		if (
			s &&
			minutes &&
			/缩短|压到|太长|只剩|就剩|只能|^(?:只|就)(?:学|练|背|读)|改|换|只有|行吗|可以吗|够吗|最多/.test(
				source,
			)
		) {
			const adjusted = guide("改成" + minutes + "分钟", owner, now, s);
			if (adjusted) return { kind: "answer", answer: adjusted };
		}
		return;
	}
	if (skill === "口语" && /不敢|紧张|说不出|开不了口/.test(source))
		return answer(
			"不用先做完整演讲。选一句你今天真的想说的话，先小声读，再录一遍。只检查一个地方，比如单词重音。",
			["练口语10分钟"],
		);
	if (subject === "SQL" && /不会写|无从下手|看得懂|没思路|不会用/.test(source))
		return answer(
			"先别写整段 SQL。把题目翻成三句话：结果一行代表什么、数据在哪张表、要保留哪些行？比如查及格成绩，先写 FROM scores，再补 WHERE score >= 60，最后选出要看的列。",
			["学SQL15分钟"],
		);
	if (/单词|词汇|背词/.test(source) && /忘|记不|背不|记了|老是混/.test(source))
		return answer(
			"先别加新词。挑 5 个刚忘的词，遮住英文，试着从中文回忆。把没想起来的词放进自己的例句，明早只复测这 5 个。",
			["背单词10分钟"],
		);
	if (
		skill === "听力" &&
		/跟不上|太快|听不|漏掉|听漏|完全没|一句都|抓不住/.test(source)
	)
		return answer(
			"挑一句没听懂的音频，先看原文。看得懂就对照音频标出连读，再关掉字幕跟读。看不懂就先拆句子，别急着反复播放。",
			["练听力15分钟"],
		);
	if (
		/(?:数学|高数|概率|线代|物理|代数)/.test(source) &&
		/看得懂|不会做|没思路|无从下手|下不了手|做不来|不会写/.test(source)
	)
		return answer(
			"先拿一道看懂答案却做不出的题。只露出第一行，写下这一步用了哪个已知条件。盖住答案重做，卡住时只看下一行提示。",
			["复习" + subject + "15分钟"],
		);
	if (
		/为什么|什么意思|怎么回事|是什么|怎么写|怎么求|哪个|区别|证明|解释|报错|翻译|答案|算出|具体哪|怎么办|题目|如何实现/.test(
			source,
		)
	)
		return answer(
			"你想弄懂" +
				(subject || skill) +
				"里的具体问题。这里能拆学习步骤，还不能可靠解题。把卡住的步骤说具体些，或先选一个练习方向。",
			["学习" + (subject || skill)],
		);
	if (
		/还是|或者|先别|不如|想问|听说|喜欢|考了|考多少|过了|结束|完成|多久没|多长时间|能不能过/.test(
			source,
		)
	)
		return;
	const plain = guide(source, owner, now, s);
	if (
		!correction &&
		plain?.state &&
		!change.test(source) &&
		!/留给我|帮我规划|帮我安排|给我安排/.test(plain.state.title) &&
		!/(来点|搞|整点|弄|啃|补一|巩固|加强|提升|抽空|来一轮|想把|打算把|冲刺|学点|有没有|复习下|想练练|来练)/.test(
			source,
		)
	) {
		if (
			!s ||
			plain.state.title !== s.title ||
			plain.state.minutes !== s.minutes
		)
			return;
		return answer(
			alternative(s.title, s.minutes, s.turns + 1),
			["再换一种"],
			plain.state,
		);
	}
	if (
		!correction &&
		!s &&
		!minutes &&
		!/学|练|补|刷|搞|来|看看|复习|加强|巩固|备考|准备|开始|提升|提高|入门|下手|怎么|如何|从哪|安排|记|背|复盘|冲刺|啃|读|攻克|复习|预习/.test(
			source,
		)
	)
		return;
	const base =
		subject ||
		(continuing ? s?.title.match(/英语|英文|四级|六级/)?.[0] : "") ||
		"";
	const title = base + (skill || "");
	const n =
		minutes ??
		(continuing || correction || change.test(source) ? s?.minutes : undefined);
	const result = guide(
		"学" + title + (n !== undefined ? n + "分钟" : ""),
		owner,
		now,
	);
	if (!result) return;
	if (
		result.state &&
		s &&
		(continuing || correction || identify(s.title, topics) === subject)
	) {
		if (s.turns >= 5) return answer("这轮建议已结束，请重新告诉我科目和时间。");
		result.state.at = s.at;
		result.state.turns = s.turns + 1;
		if (
			(change.test(source) || result.state.title === s.title) &&
			n === s.minutes
		)
			result.text = alternative(title, n, result.state.turns);
	}
	return { kind: "answer", answer: result };
}
