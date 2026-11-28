"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { offlineAnswer, pageHint, pawsContext, pawsFacts, quip, type Hint } from "@/lib/paws";
import { useStore } from "@/lib/store";
import { ProfessorPaws, WalkingPaws, type Pose } from "./Mascot";

interface Msg {
  role: "user" | "assistant";
  content: string;
  offline?: boolean;
}

const TIP_KEY = (path: string) => `weakspot:v2:paws-tip:${path}`;
const seenTip = (path: string) => {
  try {
    return localStorage.getItem(TIP_KEY(path)) === "1";
  } catch {
    return false;
  }
};
const markTip = (path: string) => {
  try {
    localStorage.setItem(TIP_KEY(path), "1");
  } catch {}
};

/** Professor Paws: corner button, one tip per page, and a chat panel. */
export function Assistant() {
  const s = useStore();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [tip, setTip] = useState<{ path: string; hint: Hint } | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const facts = useMemo(() => (s ? pawsFacts(s.db, s.account === "demo", s.today) : null), [s]);
  const hint = facts ? pageHint(path, facts) : null;

  // One tip per page, shortly after arriving; remembered once dismissed or opened.
  useEffect(() => {
    if (!hint || seenTip(path)) return;
    const t = setTimeout(() => setTip({ path, hint }), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, hint?.text]);

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [msgs, busy]);

  useEffect(() => {
    if (!open) return;
    input.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!s || !facts) return null;
  const showTip = Boolean(tip && tip.path === path && !open);

  const dismissTip = () => {
    markTip(path);
    setTip(null);
  };

  const openChat = (seed?: Hint) => {
    markTip(path);
    setTip(null);
    if (seed && !msgs.length) setMsgs([{ role: "assistant", content: seed.text }]);
    setOpen(true);
  };

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content: question }];
    setMsgs(next);
    setText("");
    setBusy(true);
    let reply: Msg;
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })), context: pawsContext(facts, path) }),
        signal: AbortSignal.timeout(25000),
      });
      const body = await res.json();
      reply = res.ok && body.reply ? { role: "assistant", content: body.reply } : { role: "assistant", content: offlineAnswer(question, facts), offline: true };
    } catch {
      reply = { role: "assistant", content: offlineAnswer(question, facts), offline: true };
    }
    setMsgs([...next, reply]);
    setBusy(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void send(text);
  };

  const weakest = facts.subjects.flatMap((x) => x.weakest)[0];
  const suggestions = !facts.setUp
    ? ["How does WeakSpot work?", "What is the diagnostic?", "Explain Newton's second law"]
    : ["What should I study today?", "What are my weak topics?", "How is my grade predicted?", ...(weakest ? [`Explain ${weakest.name}`] : [])];

  return (
    <>
    <div className="pointer-events-none fixed bottom-[92px] right-3 z-40 flex flex-col items-end gap-3 sm:right-5">
      {open && (
        <section
          role="dialog"
          aria-label="Professor Paws, your AI study buddy"
          className="animate-pop pointer-events-auto flex h-[min(540px,calc(100dvh-9rem))] w-[min(380px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-2xl"
        >
          <header className="flex items-center gap-3 border-b border-line bg-paper px-4 py-3">
            <ProfessorPaws size={44} mood={busy ? "thinking" : "happy"} />
            <div className="min-w-0">
              <p className="font-semibold leading-tight">Professor Paws</p>
              <p className="text-xs text-muted">Your AI study buddy</p>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close" className="ml-auto grid h-9 w-9 place-items-center rounded-lg text-xl leading-none text-muted hover:bg-wash hover:text-ink">
              ×
            </button>
          </header>

          <div ref={scroller} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            {!msgs.length && (
              <Bubble>
                Hi! I&apos;m Professor Paws. Ask me to explain any O Level topic, how WeakSpot works, or what you should study next. I can see your progress{facts.demo ? " (this is the demo student's)" : ""}.
              </Bubble>
            )}
            {msgs.map((m, i) =>
              m.role === "user" ? (
                <p key={i} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-ink px-3.5 py-2.5 text-[14px] leading-relaxed text-white">
                  {m.content}
                </p>
              ) : (
                <Bubble key={i} note={m.offline ? "Offline answer: my AI brain is unavailable right now." : undefined}>
                  {m.content}
                </Bubble>
              ),
            )}
            {busy && (
              <p className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md bg-wash px-3.5 py-3" role="status" aria-label="Professor Paws is thinking">
                {[0, 150, 300].map((d) => (
                  <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />
                ))}
              </p>
            )}
            {!msgs.length && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {suggestions.map((q) => (
                  <button key={q} onClick={() => void send(q)} className="rounded-full border border-line bg-card px-3 py-1.5 text-left text-xs font-medium text-ink hover:border-ink/40">
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>

          <form onSubmit={submit} className="flex gap-2 border-t border-line bg-card p-3">
            <label htmlFor="paws-q" className="sr-only">
              Ask Professor Paws
            </label>
            <input
              id="paws-q"
              ref={input}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ask me anything…"
              autoComplete="off"
              maxLength={500}
              className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-paper px-3 text-[14px] outline-none placeholder:text-faint focus:border-ink"
            />
            <button type="submit" disabled={!text.trim() || busy} className="h-10 shrink-0 rounded-xl bg-pen px-3.5 text-sm font-semibold text-white disabled:opacity-40">
              Ask
            </button>
          </form>
        </section>
      )}

      {showTip && tip && (
        <div className="animate-pop pointer-events-auto relative w-[min(300px,calc(100vw-2rem))] rounded-2xl border border-line bg-card p-4 pr-9 text-sm leading-relaxed shadow-xl">
          <p>{tip.hint.text}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {tip.hint.action && (
              <Link href={tip.hint.action.href} onClick={dismissTip} className="rounded-lg bg-ink px-3 py-1.5 text-xs font-semibold text-white hover:bg-black">
                {tip.hint.action.label} →
              </Link>
            )}
            <button onClick={() => openChat(tip.hint)} className="rounded-lg px-2 py-1.5 text-xs font-semibold text-pen hover:bg-pen-wash">
              Ask me something
            </button>
          </div>
          <button onClick={dismissTip} aria-label="Dismiss tip" className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-md text-lg leading-none text-faint hover:bg-wash hover:text-ink">
            ×
          </button>
          <span aria-hidden className="absolute -bottom-2 right-7 h-4 w-4 rotate-45 border-b border-r border-line bg-card" />
        </div>
      )}

    </div>

    <CatWalker
      nextLine={() => quip(facts, path)}
      goHome={open || showTip}
      greet={showTip}
      label={open ? "Close Professor Paws" : "Open Professor Paws, your AI study buddy"}
      expanded={open}
      onClick={() => (open ? setOpen(false) : openChat())}
    />
    </>
  );
}

/* ---------- the cat who walks along the bottom of the page ---------- */

const CAT_W = 88;
const SPEED = 75; // px per second

function CatWalker({ nextLine, goHome, greet, label, expanded, onClick }: { nextLine: () => string; goHome: boolean; greet: boolean; label: string; expanded: boolean; onClick: () => void }) {
  const homeX = () => Math.max(8, window.innerWidth - CAT_W - 12);
  // Mounted on the client only (the store is empty during server render), so window is available here.
  const [pos, setPos] = useState(() => ({ x: homeX(), dur: 0 }));
  const [pose, setPose] = useState<Pose>("sit");
  const [facing, setFacing] = useState<"left" | "right">("left");
  const at = useRef(pos.x);
  const timers = useRef<number[]>([]);
  // Something to say between walks (roasts, nudges, cat thoughts). Latest line-maker kept in a ref so the
  // behaviour loop below doesn't restart on every render.
  const [say, setSay] = useState<string | null>(null);
  const lineMaker = useRef(nextLine);
  const lastSaid = useRef(0);
  useEffect(() => {
    lineMaker.current = nextLine;
  });

  useEffect(() => {
    const clear = () => {
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
    const later = (ms: number, fn: () => void) => {
      timers.current.push(window.setTimeout(fn, ms));
    };
    const walkTo = (x: number, then: () => void) => {
      const dist = Math.abs(x - at.current);
      if (dist < 4) return then();
      const dur = Math.max(0.6, dist / SPEED);
      setSay(null);
      setFacing(x > at.current ? "right" : "left");
      setPose("walk");
      at.current = x;
      setPos({ x, dur });
      later(dur * 1000, then);
    };
    const wander = () => {
      const max = Math.max(16, window.innerWidth - CAT_W - 16);
      walkTo(16 + Math.random() * (max - 16), () => {
        setPose("sit");
        // Pipe up about half the time, but not more than every ~12 s.
        const talk = Math.random() < 0.6 && Date.now() - lastSaid.current > 12000;
        if (talk) {
          lastSaid.current = Date.now();
          setSay(lineMaker.current());
          later(5200, () => setSay(null));
        }
        later((talk ? 5600 : 2500) + Math.random() * 3000, () => {
          const r = Math.random();
          const gesture: Pose | null = r < 0.3 ? "wave" : r < 0.5 ? "stretch" : r < 0.65 ? "hop" : null;
          if (!gesture) return wander();
          setPose(gesture);
          later(gesture === "hop" ? 700 : 1700, () => {
            setPose("sit");
            later(1200, wander);
          });
        });
      });
    };

    clear();
    later(0, () => setSay(null));
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return clear; // stays sitting in the corner
    if (goHome) later(0, () => walkTo(homeX(), () => setPose(greet ? "wave" : "sit")));
    else later(1500, wander);
    return clear;
     
  }, [goHome, greet]);

  // Keep the cat on screen if the window shrinks.
  useEffect(() => {
    const onResize = () => {
      if (at.current > window.innerWidth - CAT_W - 8) {
        at.current = homeX();
        setPos({ x: at.current, dur: 0 });
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
     
  }, []);

  // Keep the bubble on screen: hug the left/right edge when the cat is near it.
  const vw = typeof window === "undefined" ? 1200 : window.innerWidth;
  const align = pos.x < 110 ? "left-0" : pos.x > vw - CAT_W - 130 ? "right-0" : "left-1/2 -translate-x-1/2";
  const tail = pos.x < 110 ? "left-8" : pos.x > vw - CAT_W - 130 ? "right-8" : "left-1/2 -translate-x-1/2";

  return (
    <div
      className="paws-walker pointer-events-none fixed bottom-0 left-0 z-40"
      style={{ transform: `translateX(${pos.x}px)`, transition: `transform ${pos.dur}s linear` }}
    >
      {say && !goHome && (
        <p aria-hidden className={`animate-pop absolute bottom-full mb-1 w-max max-w-[min(230px,calc(100vw-2rem))] rounded-2xl border border-line bg-card px-3 py-2 text-[13px] font-medium leading-snug shadow-lg ${align}`}>
          {say}
          <span className={`absolute -bottom-[7px] h-3 w-3 rotate-45 border-b border-r border-line bg-card ${tail}`} />
        </p>
      )}
      <button
        onClick={onClick}
        aria-label={label}
        aria-expanded={expanded}
        title="Professor Paws, your AI study buddy"
        className="pointer-events-auto block rounded-2xl outline-none focus-visible:ring-4 focus-visible:ring-pen/40"
      >
        <WalkingPaws pose={pose} facing={facing} size={CAT_W} />
      </button>
    </div>
  );
}

function Bubble({ children, note }: { children: React.ReactNode; note?: string }) {
  return (
    <div className="flex items-end gap-2">
      <div className="max-w-[88%] rounded-2xl rounded-bl-md bg-wash px-3.5 py-2.5 text-[14px] leading-relaxed">
        <p className="whitespace-pre-wrap">{children}</p>
        {note && <p className="mt-1.5 text-[11px] text-muted">{note}</p>}
      </div>
    </div>
  );
}
