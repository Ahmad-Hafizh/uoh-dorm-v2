"use client";

type P = { className?: string };
const base = "mx-auto block h-auto w-full max-w-[236px] select-none";

function PinShape({ x, y, s, fill, ring }: { x: number; y: number; s: number; fill: string; ring: string }) {
  const top = y - s * 2.7;
  return (
    <g>
      <path
        d={`M${x} ${y} C ${x - s * 0.35} ${y - s * 0.9} ${x - s} ${y - s * 1.35} ${x - s} ${top + s}
            A ${s} ${s} 0 1 1 ${x + s} ${top + s}
            C ${x + s} ${y - s * 1.35} ${x + s * 0.35} ${y - s * 0.9} ${x} ${y} Z`}
        fill={fill}
      />
      <circle cx={x} cy={top + s} r={s * 0.5} fill={ring} />
      <circle cx={x} cy={top + s} r={s * 0.36} fill="#fff" />
    </g>
  );
}

/** Blue pin over a route on a white disc ("Allow your location"). */
export function AllowLocationArt({ className = "" }: P) {
  return (
    <svg viewBox="0 0 300 300" className={`${base} ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id="al-pin" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#5b9bff" />
          <stop offset="1" stopColor="#0a56e0" />
        </linearGradient>
        <radialGradient id="al-shadow">
          <stop offset="0" stopColor="#0a2a6b" stopOpacity=".28" />
          <stop offset="1" stopColor="#0a2a6b" stopOpacity="0" />
        </radialGradient>
        <clipPath id="al-disc">
          <circle cx="150" cy="150" r="128" />
        </clipPath>
      </defs>
      <circle cx="150" cy="150" r="128" fill="#fff" />
      <g clipPath="url(#al-disc)" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 196 L84 196 L112 232 L180 236 L238 300" stroke="#e7e8ec" strokeWidth="14" />
        <path d="M150 120 L205 205 L300 222" stroke="#eeeff2" strokeWidth="10" />
        <path d="M60 280 C 96 224 132 252 168 224 S 236 196 290 190" stroke="#6fd18f" strokeWidth="11" />
      </g>
      <ellipse cx="150" cy="206" rx="46" ry="10" fill="url(#al-shadow)" />
      <g className="motion-safe:animate-[float_3.2s_ease-in-out_infinite]">
        <PinShape x={150} y={202} s={44} fill="url(#al-pin)" ring="#2f6fe6" />
      </g>
    </svg>
  );
}

/** Two phones: a declined prompt (X) and an allowed one (Check) — "Let's try again". */
export function PermissionArt({ className = "" }: P) {
  const phone = (x: number, allowed: boolean) => (
    <g>
      <rect x={x} y="22" width="118" height="214" rx="18" fill={allowed ? "#e9eef7" : "#8d8f96"} />
      {allowed && (
        <g fill="none" stroke="#d3dbea" strokeWidth="6" strokeLinecap="round">
          <path d={`M${x + 8} 70 L${x + 60} 110 L${x + 110} 92`} />
          <path d={`M${x + 30} 236 L${x + 52} 160 L${x + 112} 190`} />
        </g>
      )}
      <rect x={x + 10} y="84" width="98" height="78" rx="10" fill="#fff" />
      <rect x={x + 26} y="96" width="66" height="7" rx="3.5" fill="#2a2a2e" />
      <rect x={x + 34} y="109" width="50" height="7" rx="3.5" fill="#2a2a2e" />
      <rect x={x + 22} y="122" width="74" height="5" rx="2.5" fill="#b9bbc2" />
      <path d={`M${x + 10} 136 H${x + 108}`} stroke="#e4e5e9" strokeWidth="1.5" />
      <path d={`M${x + 59} 136 V162`} stroke="#e4e5e9" strokeWidth="1.5" />
      <rect x={x + 18} y="145" width="32" height="7" rx="3.5" fill={allowed ? "#c7d8f8" : "#3d82f6"} />
      <rect x={x + 68} y="145" width="32" height="7" rx="3.5" fill={allowed ? "#3d82f6" : "#c7d8f8"} />
      <circle cx={x + 59} cy="252" r="20" fill={allowed ? "#43b86b" : "#e5575f"} stroke="#fff" strokeWidth="4" />
      {allowed ? (
        <path d={`M${x + 50} 252 l6 6 l12 -13`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d={`M${x + 52} 245 l14 14 M${x + 66} 245 l-14 14`} stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      )}
    </g>
  );
  return (
    <svg viewBox="0 0 300 280" className={`${base} ${className}`} aria-hidden="true">
      {phone(24, false)}
      {phone(158, true)}
    </svg>
  );
}

/** A tilted map with a grey pin, an orange arrow and a big blue pin — "You are too far". */
export function TooFarArt({ className = "" }: P) {
  return (
    <svg viewBox="0 0 300 260" className={`${base} ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id="tf-blue" x1="0" y1="0" x2="0.5" y2="1">
          <stop offset="0" stopColor="#4fa0ff" />
          <stop offset="1" stopColor="#0b57e3" />
        </linearGradient>
        <linearGradient id="tf-grey" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0" stopColor="#d9dbe0" />
          <stop offset="1" stopColor="#8e939c" />
        </linearGradient>
        <linearGradient id="tf-arrow" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ff8a3d" />
          <stop offset="1" stopColor="#f2541b" />
        </linearGradient>
        <clipPath id="tf-tile">
          <path d="M40 150 Q30 128 52 118 L188 70 Q210 63 230 76 L276 110 Q292 124 272 138 L134 218 Q112 230 92 216 Z" />
        </clipPath>
      </defs>
      <path d="M40 150 L40 160 Q48 182 92 226 Q112 240 134 228 L272 148 L272 138 L134 218 Q112 230 92 216 Z" fill="#c9d2e3" />
      <g clipPath="url(#tf-tile)">
        <rect width="300" height="260" fill="#e9edf3" />
        <path d="M0 140 L120 80 L170 140 L80 240 L0 240 Z" fill="#7bd36b" />
        <path d="M150 40 L260 40 L250 100 L190 110 Z" fill="#ffd84d" />
        <path d="M180 150 L300 90 L300 260 L130 260 Z" fill="#7fc8f2" />
        <path d="M30 200 L150 120 L300 70" fill="none" stroke="#fff" strokeWidth="16" strokeLinecap="round" />
      </g>
      <PinShape x={92} y={150} s={24} fill="url(#tf-grey)" ring="#a2a6ae" />
      <path d="M96 170 C 120 196 160 196 186 172" fill="none" stroke="url(#tf-arrow)" strokeWidth="14" strokeLinecap="round" />
      <path d="M180 156 L204 166 L188 186 Z" fill="#f2541b" />
      <ellipse cx="214" cy="164" rx="34" ry="8" fill="#0a2a6b" opacity=".18" />
      <g className="motion-safe:animate-[float_3.2s_ease-in-out_infinite]">
        <PinShape x={214} y={160} s={42} fill="url(#tf-blue)" ring="#2a6fe8" />
      </g>
    </svg>
  );
}

/** Blue check badge with confetti — "Congratulations!! Form Submitted!". */
export function SuccessArt({ className = "" }: P) {
  const bits: [number, number, number, string, "r" | "c" | "s"][] = [
    [52, 70, 20, "#0864fc", "r"], [96, 40, -30, "#7fb2ff", "c"], [236, 52, 40, "#003b9e", "r"],
    [262, 118, 0, "#ffc83d", "c"], [40, 150, 60, "#ffc83d", "s"], [70, 226, -20, "#003b9e", "c"],
    [248, 210, 25, "#0864fc", "s"], [196, 30, 0, "#ffc83d", "r"], [118, 262, 35, "#7fb2ff", "r"],
    [222, 258, 0, "#003b9e", "c"], [28, 104, 0, "#7fb2ff", "c"], [276, 168, -45, "#7fb2ff", "r"],
  ];
  return (
    <svg viewBox="0 0 300 300" className={`${base} ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id="ok-badge" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0" stopColor="#3d8bff" />
          <stop offset="1" stopColor="#0450d6" />
        </linearGradient>
      </defs>
      <rect x="20" y="20" width="260" height="260" rx="40" fill="#fff" />
      {bits.map(([x, y, r, c, k], i) =>
        k === "c" ? (
          <circle key={i} cx={x} cy={y} r="5" fill={c} />
        ) : k === "r" ? (
          <rect key={i} x={x - 7} y={y - 3} width="14" height="6" rx="3" fill={c} transform={`rotate(${r} ${x} ${y})`} />
        ) : (
          <path key={i} d={`M${x - 10} ${y} q5 -8 10 0 t10 0`} fill="none" stroke={c} strokeWidth="3.5" strokeLinecap="round" transform={`rotate(${r} ${x} ${y})`} />
        ),
      )}
      <circle cx="150" cy="150" r="64" fill="#0864fc" opacity=".12" className="motion-safe:animate-pulse" />
      <circle cx="150" cy="150" r="50" fill="url(#ok-badge)" />
      <path d="M128 151 l15 15 l30 -32" fill="none" stroke="#fff" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Calendar with a clock — closed, not open yet, or unpublished forms. */
export function CalendarArt({ className = "" }: P) {
  return (
    <svg viewBox="0 0 300 260" className={`${base} ${className}`} aria-hidden="true">
      <rect x="54" y="40" width="172" height="176" rx="24" fill="#fff" />
      <path d="M54 64 a24 24 0 0 1 24 -24 h124 a24 24 0 0 1 24 24 v26 H54 Z" fill="#0864fc" />
      <rect x="92" y="26" width="12" height="30" rx="6" fill="#003b9e" />
      <rect x="176" y="26" width="12" height="30" rx="6" fill="#003b9e" />
      {[0, 1, 2, 3].map((r) =>
        [0, 1, 2, 3, 4].map((c) => (
          <rect key={`${r}${c}`} x={74 + c * 28} y={106 + r * 26} width="16" height="12" rx="4" fill={r === 1 && c === 2 ? "#0864fc" : "#e6e9f0"} />
        )),
      )}
      <circle cx="222" cy="194" r="44" fill="#ffc83d" stroke="#f7f7f7" strokeWidth="8" />
      <path d="M222 170 v26 l16 10" fill="none" stroke="#7a5600" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
