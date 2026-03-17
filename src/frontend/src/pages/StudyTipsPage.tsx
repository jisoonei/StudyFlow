import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";

type Style = "friendly" | "genz" | "casual" | "motivational";

const styleConfig: Record<
  Style,
  { label: string; emoji: string; color: string }
> = {
  friendly: {
    label: "Friendly",
    emoji: "🌸",
    color: "bg-pink-100 text-pink-700 border-pink-300",
  },
  genz: {
    label: "Gen Z",
    emoji: "💅",
    color: "bg-purple-100 text-purple-700 border-purple-300",
  },
  casual: {
    label: "Casual",
    emoji: "😎",
    color: "bg-blue-100 text-blue-700 border-blue-300",
  },
  motivational: {
    label: "Motivational",
    emoji: "🔥",
    color: "bg-orange-100 text-orange-700 border-orange-300",
  },
};

const topics = [
  "Focus Tips",
  "Memory Hacks",
  "Beat Procrastination",
  "Exam Prep",
  "Note-Taking",
  "Study Breaks",
  "Math Tips",
  "Reading Speed",
];

type TipSet = Record<Style, string[]>;
type Tips = Record<string, TipSet>;

const tips: Tips = {
  "Focus Tips": {
    friendly: [
      "Purr-fect focus starts with removing distractions! Put your phone in another room and let your study time shine 🐱",
      "Try the 2-minute rule — if it takes less than 2 minutes, do it now! Your future self will give you the biggest kitty hug 🌸",
      "Background music helps a lot of students! Try lo-fi beats or nature sounds to keep your mind cozy and focused ✨",
      "Remember to blink! Seriously — we forget when we're deep in focus mode. Your eyes deserve love too 🐾",
      "Set a tiny, specific goal before each session. Not 'study math' but 'finish 5 practice problems.' You've got this! 💕",
      "The Pomodoro technique is your best friend — 25 minutes on, 5 minutes off. Even cats take naps between hunts! 😸",
    ],
    genz: [
      "bestie the phone goes AWAY no cap. put it face down across the room and watch ur focus SLAY 💅",
      "ngl the 2-min rule is lowkey elite — if it's quick just do it periodt 🙌",
      "lo-fi study playlists are literally giving academic weapon vibes rn, try it fr 🎵",
      "ur eyes need a break bestie, 20-20-20 rule: every 20 mins look 20 feet away for 20 secs. it's giving eye care 👀",
      "specific goals > vague goals no cap. 'finish 5 problems' not 'do math' — big difference fr fr ✨",
      "pomodoro method is so underrated it's giving productivity queen energy 🍅💅",
    ],
    casual: [
      "just put the phone away man, it's the one thing that actually works lol",
      "the 2-min rule is kinda goated honestly — quick task? just do it now",
      "lo-fi music in the background is chill for studying, worth trying",
      "also remember to look away from the screen sometimes, your eyes thank you",
      "be specific with your goals, not just 'study' but like what exactly you wanna finish",
      "pomodoro is legit, short focused bursts work way better than marathon sessions",
    ],
    motivational: [
      "ELIMINATE THE DISTRACTIONS — phone goes AWAY! Every second of focused study is an INVESTMENT in your future! 💪",
      "The 2-minute rule is POWERFUL! If it's quick, DO IT NOW! Stop procrastinating on tiny tasks! 🚀",
      "Champions use lo-fi music to enter THE ZONE! Find your focus soundtrack and OWN your study session! 🎯",
      "PROTECT YOUR EYES! Use the 20-20-20 rule! A healthy athlete performs BETTER! 👁️",
      "SET SPECIFIC GOALS! Not 'study' — CONQUER '5 problems'! Precision leads to VICTORY! 🏆",
      "POMODORO IS YOUR WEAPON! 25 minutes of PURE FOCUS! You are capable of MORE than you know! 🔥",
    ],
  },
  "Memory Hacks": {
    friendly: [
      "Spaced repetition is like giving your brain little treats — review material after 1 day, 3 days, a week, and it sticks like cat hair on a sweater! 🐱",
      "Make silly mnemonics! The weirder, the better — your brain loves novelty. ROYGBIV never forgets rainbows! 🌈",
      "Teaching someone else (or even a stuffed cat!) is one of the best ways to truly learn something 🌸",
      "Connect new info to something you already know. Your brain is a cozy web of memories! ✨",
      "Write it by hand! The physical act of writing helps encode information differently than typing 🖊️",
      "Get enough sleep! Memories consolidate while you snooze — beauty sleep is also brain sleep! 😴",
    ],
    genz: [
      "spaced repetition is literally the memory hack no one talks about enough, use anki bestie it slaps 🃏",
      "make the WEIRDEST mnemonic you can, the more unhinged the better, it's giving memory queen 🧠",
      "explain it to your pet or your mirror honestly, teaching = learning, this is not a drill 💅",
      "connect new stuff to stuff you already know, brain goes brrr when it makes connections fr",
      "handwriting notes > typing no cap, studies show it actually helps you remember more ✍️",
      "SLEEP. ur brain literally processes stuff while you sleep. staying up all night is not the vibe 😴",
    ],
    casual: [
      "spaced repetition actually works, anki is free and worth it",
      "make dumb mnemonics, the stupider the better tbh",
      "explain stuff out loud to yourself or whoever will listen",
      "connect new stuff to things you already know, makes it way easier to remember",
      "write by hand sometimes, it helps more than you'd think",
      "sleep is genuinely important for memory, don't skip it",
    ],
    motivational: [
      "SPACED REPETITION is the SECRET WEAPON of top performers! Use Anki, DOMINATE your memory! 🧠",
      "Create WILD mnemonics! The crazier, the more it STICKS! Your memory is a MUSCLE — TRAIN IT! 💪",
      "TEACH what you learn! Feynman technique — if you can't explain it simply, you don't know it YET! 🎯",
      "CONNECT the dots! Every new concept linked to old ones BUILDS your knowledge fortress! 🏰",
      "WRITE BY HAND! Research PROVES it encodes deeper! Go analog, get RESULTS! ✍️",
      "SLEEP IS NOT OPTIONAL! It's when your brain CEMENTS your learning! Sleep = GAINS! 🔥",
    ],
  },
  "Beat Procrastination": {
    friendly: [
      "Start with just 5 minutes! You can do ANYTHING for 5 minutes, and usually you'll keep going once you start 🌸",
      "Break big tasks into tiny kittens... I mean pieces! 'Write essay' becomes 'write one sentence' 🐱",
      "Temptation bundling works like magic — only listen to your fav playlist while studying 🎵",
      "Be kind to yourself when you slip up. Everyone procrastinates sometimes. It's okay to start fresh! 💕",
      "Try 'eat the frog' — do the hardest task first and everything else feels easy after ✨",
      "Make your study space inviting! A cozy spot with good lighting makes starting so much easier 🕯️",
    ],
    genz: [
      "the 5 min rule is giving NO EXCUSES energy — just start for 5 mins bestie, you'll keep going 🙌",
      "big task? CHOP IT UP. 'write essay' is scary. 'write one sentence' is doable fr",
      "temptation bundling is lowkey genius — fav podcast only when doing boring tasks 🎧",
      "stop being mean to yourself when you slip, self-compassion slayyy and actually helps you do better 💅",
      "eat the frog bestie — hardest task FIRST, it's giving productivity energy and the rest of the day is a vibe",
      "aesthetic study setup > boring study setup, make your desk a vibe and watch you actually wanna be there ✨",
    ],
    casual: [
      "just start for 5 mins, seriously that's it, you almost always keep going",
      "break stuff into smaller chunks, 'study chapter 5' is way less scary as 'read 2 pages'",
      "only play your fav music while studying — makes you actually want to do it",
      "don't be too hard on yourself when you procrastinate, everyone does it",
      "hard task first thing is kinda genius actually, gets it out of the way",
      "make your study spot comfortable, it genuinely helps",
    ],
    motivational: [
      "JUST START! Five minutes — NO EXCUSES! Action creates motivation, not the other way around! 🔥",
      "BREAK IT DOWN! Giant tasks are LIES your brain tells you. Make it tiny. ATTACK! 💪",
      "Temptation bundling is ELITE! Reserve your BEST rewards for your study sessions! You EARN it! 🏆",
      "Stop the self-blame spiral! Reset, REFOCUS, and COME BACK STRONGER! Every champion stumbles! 🚀",
      "EAT THE FROG! Hardest task FIRST! When it's done, the rest is DOWNHILL! DO IT! 💥",
      "BUILD YOUR ARENA! Your study space should SCREAM success! Set the scene, WIN the day! 🎯",
    ],
  },
  "Exam Prep": {
    friendly: [
      "Start studying at least a week before — cramming is so stressful and your brain deserves better! 🌸",
      "Past papers are your secret weapon! They show you exactly what to expect 🐱",
      "Make a study schedule and stick to it — small daily sessions beat marathon cramming! ✨",
      "Quiz yourself instead of just re-reading notes — active recall is SO much more effective 💕",
      "Get a good night's sleep before the exam. Your rested brain will thank you! 😴",
      "Eat a good breakfast on exam day — your brain needs fuel to do its best work! 🍳",
    ],
    genz: [
      "START EARLY bestie, last minute cramming is not the vibe and your anxiety doesn't deserve that fr 📅",
      "past papers are literally so underrated?? they tell you exactly what's coming no cap 📝",
      "small study sessions every day > one massive panic session the night before, it's giving smart student 🧠",
      "quiz yourself!! active recall is elite compared to just reading notes, the science is there bestie 💅",
      "sleep before the exam is NOT optional, your brain literally needs it to retrieve memories fr 😴",
      "eat breakfast!!! hungry brain = sad performance, fuel up and slay that exam 🍳",
    ],
    casual: [
      "start studying early, cramming the night before is rough",
      "practice papers are so useful, wish i knew this sooner",
      "daily sessions work way better than marathon cramming",
      "quiz yourself instead of re-reading, actually works better",
      "sleep before the exam, your brain needs it",
      "eat breakfast on exam day, sounds simple but it helps",
    ],
    motivational: [
      "START NOW! Every day you delay is a day of ADVANTAGE given to your competitors! Begin TODAY! 📅",
      "PAST PAPERS ARE GOLD! Treat them like treasure maps to your PERFECT SCORE! 🗺️",
      "CONSISTENT DAILY STUDY! Small actions compounded = MASSIVE RESULTS! Trust the process! 💪",
      "ACTIVE RECALL! Test yourself RELENTLESSLY! That's how champions are made! 🏆",
      "SLEEP IS PREPARATION! Your brain solidifies knowledge while you rest! SLEEP IS TRAINING! 💤",
      "FUEL YOUR BRAIN! Eat well, hydrate, and show up to that exam as your BEST SELF! 🔥",
    ],
  },
  "Note-Taking": {
    friendly: [
      "The Cornell method is like having a conversation with your notes — questions on the left, notes on the right, summary at the bottom 🌸",
      "Use colors and drawings! Visual notes are easier to remember and so much more fun 🎨",
      "Don't write everything — capture key ideas in your own words. Your brain loves this! 🐱",
      "Review your notes within 24 hours of taking them — this dramatically improves retention! ✨",
      "Mind maps are wonderful for connecting related ideas together 💕",
      "Leave white space in your notes! It makes them easier to read and add to later 📝",
    ],
    genz: [
      "cornell method is lowkey elite, questions + notes + summary = academic weapon notes no cap 📒",
      "color code EVERYTHING bestie, your notes should be an aesthetic masterpiece and also make sense 🎨",
      "write in your own words not verbatim, it's giving actual understanding not just copying fr",
      "review notes within 24 hours, retention goes CRAZY up, this is not a drill 📈",
      "mind maps are genuinely so good for connecting ideas, it's giving organized brain energy 🧠",
      "leave white space!!! cramped notes are a crime, make them breathe bestie 📝",
    ],
    casual: [
      "cornell method is pretty solid, worth trying if you haven't",
      "colors and visuals make notes way easier to review later",
      "write in your own words, helps you actually understand stuff",
      "review notes soon after writing them, makes a big difference",
      "mind maps work well when there's lots of connected information",
      "don't cram too much on one page, leave some breathing room",
    ],
    motivational: [
      "MASTER THE CORNELL METHOD! Structure your notes like a PROFESSIONAL! Organized notes = EXAM DOMINANCE! 📒",
      "USE COLOR AND VISUALS! Engage your WHOLE BRAIN! Make your notes IMPOSSIBLE to forget! 🎨",
      "YOUR WORDS = YOUR UNDERSTANDING! Paraphrase everything! This is HOW you truly learn! 💡",
      "REVIEW WITHIN 24 HOURS! This single habit SEPARATES top students from the rest! DO IT! ⏰",
      "MIND MAPS UNLOCK CONNECTIONS! See the BIG PICTURE! Connect every concept! 🗺️",
      "WHITE SPACE IS POWER! Clean, readable notes are BETTER notes! Quality over quantity! 💪",
    ],
  },
  "Study Breaks": {
    friendly: [
      "Take a real break — not just checking social media! Stand up, stretch, have some water 🌸",
      "The 52/17 rule (52 min work, 17 min break) is what highly productive people swear by! ✨",
      "Move your body on breaks! Even a short walk resets your brain so nicely 🐱",
      "Avoid doom-scrolling on breaks — it's more tiring than resting. Try stretching instead! 💕",
      "Have a healthy snack during your break — your brain needs glucose to keep working! 🍓",
      "Spend break time in nature or near a window — natural light is mood-boosting magic! 🌿",
    ],
    genz: [
      "a REAL break not just tiktok bestie, stand up, stretch, drink water, it's giving self care 💧",
      "52/17 rule is kinda elite — 52 mins work 17 mins break, the research checked out no cap ⏱️",
      "move ur body on breaks fr, short walk = brain reset, the science is there 🚶",
      "doom scrolling on breaks is NOT a break it's more tiring, we been knew but do we listen 😭",
      "healthy snack during breaks is giving fuel to slay more content 🍓",
      "go outside or near a window omg, natural light is a free mood booster and it's giving LIFE ☀️",
    ],
    casual: [
      "actually step away from your desk, don't just scroll your phone",
      "52/17 method works well if pomodoro feels too short",
      "get up and move around a bit, even just to the kitchen and back",
      "social media breaks aren't really restful tbh, try something else",
      "grab a snack, your brain needs energy",
      "look out the window or go outside briefly if you can",
    ],
    motivational: [
      "REAL BREAKS are STRATEGIC REST! Step away FULLY — this is when your brain CONSOLIDATES! 💪",
      "THE 52/17 RULE! This is how PEAK PERFORMERS operate! Work hard, rest SMART! ⏱️",
      "MOVE YOUR BODY! Exercise oxygenates your brain! Every break is a chance to LEVEL UP! 🏃",
      "AVOID MINDLESS SCROLLING! Protect your REST! Your brain needs GENUINE recovery! 🧠",
      "FUEL UP! Nutrition during breaks = SUSTAINED PERFORMANCE! Treat your body like an ATHLETE! 🍎",
      "NATURAL LIGHT AND FRESH AIR! Step outside! Champions reset in NATURE! 🌿",
    ],
  },
  "Math Tips": {
    friendly: [
      "Practice problems every day beats massive sessions — even just 10 problems keeps skills sharp! 🐱",
      "Always show your work! It helps you catch mistakes and learn from them 🌸",
      "Understand the WHY behind formulas, not just memorize them. It makes everything click! ✨",
      "Khan Academy is free and absolutely wonderful for filling in gaps 💕",
      "Don't skip steps even when you think you can do them in your head — it's where errors hide! 🎯",
      "Wrong answers are great teachers! Analyze your mistakes lovingly and learn from them 🐾",
    ],
    genz: [
      "daily math practice > cramming no cap, even 10 problems a day is giving consistent gains 📐",
      "SHOW YOUR WORK bestie, it's not just for the teacher it literally helps you catch errors fr",
      "understand WHY the formula works, memorizing without understanding is not the vibe 🧮",
      "khan academy is free and it SLAPS for filling gaps, use it bestie it's giving free tutor 💅",
      "don't skip steps even if it seems obvious, that's where mistakes hide no cap ✍️",
      "wrong answers are LEARNING bestie, analyze them and grow, it's giving glow up energy 📈",
    ],
    casual: [
      "do a few problems every day rather than a ton all at once",
      "show your work, helps you find where you went wrong",
      "try to understand why formulas work, not just memorize them",
      "khan academy is genuinely great and free",
      "don't rush through steps, that's where mistakes happen",
      "learn from wrong answers, that's actually how you improve",
    ],
    motivational: [
      "DAILY PRACTICE! Even 10 problems a day COMPOUNDS into MASTERY over time! START! 💪",
      "SHOW EVERY STEP! This is how champions eliminate errors! PRECISION wins! 🎯",
      "UNDERSTAND THE WHY! Formulas are TOOLS — understand them and they'll NEVER fail you! 🔧",
      "KHAN ACADEMY IS FREE! No excuses for knowledge gaps! Resources are EVERYWHERE! 📚",
      "NEVER SKIP STEPS! Sloppiness is the enemy of excellence! Be THOROUGH! ✍️",
      "EMBRACE WRONG ANSWERS! Every mistake is a LESSON! Analyze, adapt, CONQUER! 🏆",
    ],
  },
  "Reading Speed": {
    friendly: [
      "Try using a finger or pencil as a pointer while reading — it helps your eyes track more consistently! 🌸",
      "Reduce subvocalization (the inner voice reading each word) to read faster while still comprehending 🐱",
      "Read the first and last sentence of each paragraph first to preview content — so helpful! ✨",
      "Building vocabulary makes reading faster naturally — learn a new word each day! 💕",
      "Read regularly! Speed comes from practice, like any other skill 🐾",
      "Remove distractions while reading — your focus pace is always faster than your distracted pace 📖",
    ],
    genz: [
      "use ur finger as a pointer while reading, ur eyes track better and speed goes up no cap 👆",
      "subvocalization is what slows you down bestie — try to reduce that inner voice fr fr",
      "read first + last sentence of each paragraph first, it's giving preview mode and it WORKS 👀",
      "better vocab = faster reading lowkey, it adds up over time, learn words daily bestie 📚",
      "reading speed is literally just a skill, practice = gains, there's no shortcut no cap ✨",
      "distraction-free reading is giving 2x speed bestie, focus mode ON 📵",
    ],
    casual: [
      "use your finger as a guide while reading, actually helps more than you'd think",
      "try not to 'say' every word in your head, it slows you down",
      "skim the first and last sentences to preview each paragraph",
      "better vocabulary = faster reading over time",
      "just read more, speed comes with practice like anything",
      "remove distractions when you need to read fast",
    ],
    motivational: [
      "USE THE POINTER TECHNIQUE! Guide your eyes with PURPOSE! Speed is a SKILL you build! 👆",
      "SILENCE THE INNER VOICE! Reduce subvocalization and UNLOCK reading SUPERPOWER! 🚀",
      "PREVIEW FIRST AND LAST SENTENCES! Read like a STRATEGIST, not just a student! 🎯",
      "BUILD YOUR VOCABULARY! Every new word is AMMUNITION for faster, deeper reading! 📚",
      "PRACTICE DAILY! Reading speed is a MUSCLE! The more you train it, the FASTER you become! 💪",
      "FOCUS MODE ONLY! Distracted reading is WASTED TIME! Eliminate all interruptions! 🔥",
    ],
  },
};

const genericResponses: Record<Style, string> = {
  friendly:
    "That's a great question! 🐱 My best advice: break it down into small steps, stay consistent, and be kind to yourself along the way. You're doing amazing! 🌸",
  genz: "ok so bestie i don't have a super specific answer for that but like... break it down, stay consistent, and honestly just believe in yourself no cap 💅 you're literally built for this fr",
  casual:
    "not sure exactly but honestly just break it into smaller steps and be consistent about it. that works for most study stuff",
  motivational:
    "I HEAR YOU! Whatever challenge you're facing, the answer is CONSISTENT ACTION! Break it down! Take the first step! You have EVERYTHING it takes to SUCCEED! 🔥💪",
};

const keywordMap: Record<string, string> = {
  focus: "Focus Tips",
  distract: "Focus Tips",
  concentrate: "Focus Tips",
  memory: "Memory Hacks",
  remember: "Memory Hacks",
  forget: "Memory Hacks",
  procrastin: "Beat Procrastination",
  lazy: "Beat Procrastination",
  motivat: "Beat Procrastination",
  exam: "Exam Prep",
  test: "Exam Prep",
  quiz: "Exam Prep",
  note: "Note-Taking",
  notes: "Note-Taking",
  break: "Study Breaks",
  rest: "Study Breaks",
  tired: "Study Breaks",
  math: "Math Tips",
  calculus: "Math Tips",
  algebra: "Math Tips",
  read: "Reading Speed",
  speed: "Reading Speed",
};

interface Message {
  id: number;
  type: "user" | "ai";
  text: string;
}

let msgId = 0;

function getResponse(topic: string, style: Style): string {
  const topicTips = tips[topic];
  if (!topicTips) return genericResponses[style];
  const list = topicTips[style];
  return list[Math.floor(Math.random() * list.length)];
}

function getResponseForInput(input: string, style: Style): string {
  const lower = input.toLowerCase();
  for (const [keyword, topic] of Object.entries(keywordMap)) {
    if (lower.includes(keyword)) {
      return getResponse(topic, style);
    }
  }
  return genericResponses[style];
}

export default function StudyTipsPage() {
  const [style, setStyle] = useState<Style>("friendly");
  const [messages, setMessages] = useState<Message[]>([
    {
      id: msgId++,
      type: "ai",
      text: "Meow! 🐱 I'm your study buddy! Pick a topic or ask me anything about studying. I'm here to help you purr-form your best! 🌸",
    },
  ]);
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  const sendMessage = (userText: string, aiResponse: string) => {
    const userMsg: Message = { id: msgId++, type: "user", text: userText };
    const aiMsg: Message = { id: msgId++, type: "ai", text: aiResponse };
    setMessages((prev) => [...prev, userMsg, aiMsg]);
  };

  const handleTopicClick = (topic: string) => {
    sendMessage(topic, getResponse(topic, style));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed) return;
    sendMessage(trimmed, getResponseForInput(trimmed, style));
    setInput("");
  };

  const handleStyleChange = (newStyle: Style) => {
    setStyle(newStyle);
    const greetings: Record<Style, string> = {
      friendly:
        "Switched to Friendly mode! 🌸 I'm your warm, encouraging study companion. Let's learn together! 🐱",
      genz: "ok bestie we're in gen z mode now 💅 i'm gonna give you the most unfiltered study advice no cap fr fr ✨",
      casual:
        "switched to casual mode, we're just vibing and studying now no pressure",
      motivational:
        "MOTIVATIONAL MODE ACTIVATED! I'm here to help you CRUSH your study goals! LET'S GO! 🔥💪",
    };
    const msg: Message = { id: msgId++, type: "ai", text: greetings[newStyle] };
    setMessages((prev) => [...prev, msg]);
  };

  return (
    <div className="h-screen flex flex-col" data-ocid="study_tips.page">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border bg-card">
        <div className="flex items-center gap-3 mb-4">
          <img
            src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
            alt="Study Cat"
            className="w-10 h-10 object-contain"
          />
          <div>
            <h1 className="text-xl font-extrabold text-foreground">
              Study Tips Chat
            </h1>
            <p className="text-xs text-muted-foreground">
              Ask your feline study buddy anything! 🐾
            </p>
          </div>
        </div>

        {/* Style selector */}
        <div className="flex flex-wrap gap-2" data-ocid="study_tips.style.tab">
          {(Object.keys(styleConfig) as Style[]).map((s) => {
            const cfg = styleConfig[s];
            return (
              <button
                key={s}
                type="button"
                onClick={() => handleStyleChange(s)}
                data-ocid={`study_tips.${s}.toggle`}
                className={cn(
                  "px-4 py-1.5 rounded-full text-sm font-semibold border transition-all",
                  style === s
                    ? `${cfg.color} shadow-sm scale-105`
                    : "bg-muted text-muted-foreground border-border hover:scale-105",
                )}
              >
                {cfg.emoji} {cfg.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Chat area */}
      <ScrollArea className="flex-1 px-4 py-4">
        <div className="max-w-2xl mx-auto space-y-4">
          <AnimatePresence initial={false}>
            {messages.map((msg) => (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className={cn(
                  "flex gap-3 items-end",
                  msg.type === "user" ? "flex-row-reverse" : "flex-row",
                )}
                data-ocid={`study_tips.${msg.type === "user" ? "user" : "ai"}.item.${msg.id}`}
              >
                {msg.type === "ai" && (
                  <Avatar className="w-8 h-8 shrink-0">
                    <AvatarImage
                      src="/assets/generated/study-cat-mascot-transparent.dim_400x400.png"
                      alt="Study Cat"
                    />
                    <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                      🐱
                    </AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={cn(
                    "max-w-xs md:max-w-sm lg:max-w-md px-4 py-3 rounded-2xl text-sm leading-relaxed",
                    msg.type === "user"
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : "bg-card border border-border text-foreground rounded-bl-sm shadow-sm",
                  )}
                >
                  {msg.text}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      {/* Topic chips */}
      <div className="px-4 py-3 border-t border-border bg-muted/40">
        <p className="text-xs text-muted-foreground mb-2 font-medium px-1">
          Quick topics:
        </p>
        <div className="flex flex-wrap gap-2">
          {topics.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => handleTopicClick(topic)}
              data-ocid={"study_tips.topic.button"}
              className="px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground text-xs font-semibold hover:bg-primary hover:text-primary-foreground transition-all hover:scale-105 border border-border"
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="px-4 py-3 border-t border-border bg-card flex gap-2"
        data-ocid="study_tips.input.panel"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={`Ask your ${styleConfig[style].emoji} study buddy anything...`}
          data-ocid="study_tips.input"
          className="flex-1 px-4 py-2.5 rounded-full bg-muted border border-input text-sm focus:outline-none focus:ring-2 focus:ring-ring placeholder:text-muted-foreground"
        />
        <Button
          type="submit"
          data-ocid="study_tips.submit_button"
          className="rounded-full px-5"
          disabled={!input.trim()}
        >
          Send 🐾
        </Button>
      </form>
    </div>
  );
}
