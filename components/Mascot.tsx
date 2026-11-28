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
