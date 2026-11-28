/* ---------- Full-body Professor Paws who walks along the bottom of the page ---------- */

export type Pose = "walk" | "sit" | "wave" | "stretch" | "hop";

/**
 * Side-on, full-body Professor Paws (drawn facing right). The pose is driven by CSS in globals.css:
 * legs swing when walking, the tail swishes, eyes blink, a paw waves, the body stretches or hops.
 */
export function WalkingPaws({ pose, facing, size = 92 }: { pose: Pose; facing: "left" | "right"; size?: number }) {
  return (
    <svg
      width={size}
      height={size * 0.8}
      viewBox="0 0 100 80"
      className="paws overflow-visible"
      data-pose={pose}
      style={{ transform: facing === "left" ? "scaleX(-1)" : undefined }}
      aria-hidden
    >
      <g className="paws-body">
        {/* tail */}
        <path className="paws-tail" d="M22 50 C 8 46, 6 30, 14 22" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
        <path className="paws-tail" d="M22 50 C 8 46, 6 30, 14 22" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" />

        {/* back legs (pair A / B swing in opposite phase) */}
        <path className="paws-leg paws-leg-a" d="M30 56 v16" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <path className="paws-leg paws-leg-b" d="M38 57 v15" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <path className="paws-leg paws-leg-a" d="M30 56 v16" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        <path className="paws-leg paws-leg-b" d="M38 57 v15" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />

        {/* body */}
        <ellipse cx="44" cy="52" rx="24" ry="12.5" fill="#fff" stroke={INK} strokeWidth="2.5" />

        {/* front legs: B swings with the back A leg; the waving paw is separate */}
        <path className="paws-leg paws-leg-b" d="M56 57 v15" stroke={INK} strokeWidth="6" strokeLinecap="round" />
        <path className="paws-leg paws-leg-b" d="M56 57 v15" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />

        {/* head */}
        <g className="paws-head">
          <path d="M62 24 L63 9 L73 19 Z M86 24 L86 9 L76 19 Z" fill="#fff" stroke={INK} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M65 20 L65.5 13 L70 18 Z M83.5 20 L83.5 13 L79 18 Z" fill="#f7c9c1" />
          <circle cx="74" cy="32" r="15" fill="#fff" stroke={INK} strokeWidth="2.5" />
          {/* cap */}
          <path d="M60 15 L74 9.5 L88 15 L74 20.5 Z" fill={INK} />
          <path d="M67 17.5 v4 q7 3 14 0 v-4" fill={INK} />
          <path d="M88 15 v7" stroke={PEN} strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="88" cy="23" r="1.8" fill={PEN} />
          {/* glasses + eyes */}
          <circle cx="68" cy="31" r="5.2" fill="none" stroke={INK} strokeWidth="1.6" />
          <circle cx="80" cy="31" r="5.2" fill="none" stroke={INK} strokeWidth="1.6" />
          <path d="M73.2 30.5 q0.8 -1 1.6 0" fill="none" stroke={INK} strokeWidth="1.6" />
          <g className="paws-eyes" fill={INK}>
            <circle cx="68.5" cy="31" r="1.9" />
            <circle cx="80.5" cy="31" r="1.9" />
          </g>
          {/* nose, mouth, whiskers */}
          <path d="M72.5 37 h3 l-1.5 2 z" fill={PEN} />
          <path d="M71.5 40.5 q1.25 1.6 2.5 0 q1.25 1.6 2.5 0" fill="none" stroke={INK} strokeWidth="1.4" strokeLinecap="round" />
          <path d="M62 37 h-7 M62 40 l-6 2 M86 37 h7 M86 40 l6 2" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
        </g>

        {/* bow tie */}
        <path d="M68 46 l5 3 l-5 3 z M79 46 l-5 3 l5 3 z" fill={PEN} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
        <circle cx="73.5" cy="49" r="1.5" fill={INK} />

        {/* near front leg, drawn last so the waving paw shows in front of the chest */}
        <g className="paws-front">
          <path className="paws-leg paws-leg-a" d="M63 56 v16" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <path className="paws-leg paws-leg-a" d="M63 56 v16" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

/**
 * Professor Paws: WeakSpot's study-buddy cat. Original drawing, in the app's ink + red-pen style.
 * Moods change the eyes and mouth; "thinking" adds a little thought bubble.
 */
export type Mood = "idle" | "happy" | "thinking" | "wave";

const INK = "#1c1b19";
const PEN = "#d63c26";

export function ProfessorPaws({ mood = "idle", size = 56, className }: { mood?: Mood; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" role="img" aria-label="Professor Paws" className={className}>
      {/* waving paw */}
      {mood === "wave" && (
        <g className="origin-[66px_58px] animate-[paws-wave_1.2s_ease-in-out_2]">
          <path d="M60 62 q8 -4 10 -14" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <circle cx="70.5" cy="46" r="4.6" fill="#fff" stroke={INK} strokeWidth="2.5" />
        </g>
      )}

      {/* body + bow tie */}
      <path d="M22 78 q0 -16 18 -16 q18 0 18 16 z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M33 63 l7 4 l-7 4 z M47 63 l-7 4 l7 4 z" fill={PEN} stroke={INK} strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="40" cy="67" r="2" fill={INK} />

      {/* ears */}
      <path d="M17 30 L19 9 L34 22 Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M63 30 L61 9 L46 22 Z" fill="#fff" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M21 25 L22 15 L29 21 Z M59 25 L58 15 L51 21 Z" fill="#f7c9c1" />

      {/* head */}
      <ellipse cx="40" cy="38" rx="25" ry="22" fill="#fff" stroke={INK} strokeWidth="2.5" />

      {/* graduation cap */}
      <path d="M22 16 L40 9 L58 16 L40 23 Z" fill={INK} />
      <path d="M31 19.5 v5 q9 4 18 0 v-5" fill={INK} />
      <path d="M58 16 v9" stroke={PEN} strokeWidth="2" strokeLinecap="round" />
      <circle cx="58" cy="26.5" r="2.2" fill={PEN} />

      {/* glasses */}
      <circle cx="31" cy="38" r="7.5" fill="none" stroke={INK} strokeWidth="2" />
      <circle cx="49" cy="38" r="7.5" fill="none" stroke={INK} strokeWidth="2" />
      <path d="M38.5 37.5 q1.5 -1.5 3 0" fill="none" stroke={INK} strokeWidth="2" />

      {/* eyes */}
      {mood === "happy" || mood === "wave" ? (
        <g fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round">
          <path d="M27.5 39 q3.5 -4 7 0" />
          <path d="M45.5 39 q3.5 -4 7 0" />
        </g>
      ) : mood === "thinking" ? (
        <g fill={INK}>
          <circle cx="33" cy="35.5" r="2.4" />
          <circle cx="51" cy="35.5" r="2.4" />
        </g>
      ) : (
        <g fill={INK}>
          <circle cx="31" cy="38" r="2.6" />
          <circle cx="49" cy="38" r="2.6" />
          <circle cx="32" cy="37" r="0.8" fill="#fff" />
          <circle cx="50" cy="37" r="0.8" fill="#fff" />
        </g>
      )}

      {/* nose, mouth, whiskers */}
      <path d="M37.5 46 h5 l-2.5 3 z" fill={PEN} stroke={PEN} strokeWidth="1" strokeLinejoin="round" />
      {mood === "thinking" ? (
        <path d="M37 53 h6" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M35 51 q2.5 3 5 0 q2.5 3 5 0" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      )}
      <g stroke={INK} strokeWidth="1.6" strokeLinecap="round">
        <path d="M22 46 h-9 M22 50 l-8 3" />
        <path d="M58 46 h9 M58 50 l8 3" />
      </g>

      {/* thought bubble */}
      {mood === "thinking" && (
        <g fill="#fff" stroke={INK} strokeWidth="1.6">
          <circle cx="69" cy="8" r="5" />
          <circle cx="63" cy="17" r="2" />
          <circle cx="67" cy="8" r="0.8" fill={INK} stroke="none" className="animate-pulse" />
          <circle cx="69.5" cy="8" r="0.8" fill={INK} stroke="none" className="animate-pulse [animation-delay:150ms]" />
          <circle cx="72" cy="8" r="0.8" fill={INK} stroke="none" className="animate-pulse [animation-delay:300ms]" />
        </g>
      )}
    </svg>
  );
}
