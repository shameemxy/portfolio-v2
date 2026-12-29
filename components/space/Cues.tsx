import s from "./Cues.module.css";

/** A far-off ring station and the limb of a horizon. Both stay quiet and sit behind the figure. */
export function Cues() {
  return (
    <div className={s.cues} aria-hidden="true">
      <svg className={s.ring} viewBox="0 0 120 84">
        <defs>
          <linearGradient id="ring-light" x1="0.1" y1="0" x2="0.8" y2="1">
            <stop offset="0" stopColor="#b9c2c6" />
            <stop offset="0.45" stopColor="#5b666d" />
            <stop offset="1" stopColor="#14191e" />
          </linearGradient>
        </defs>
        <g transform="rotate(-13 60 42)" fill="none" stroke="url(#ring-light)">
          <ellipse cx="60" cy="47" rx="49" ry="27" strokeWidth="7" opacity="0.35" strokeDasharray="9 2.2" />
          <ellipse cx="60" cy="42" rx="49" ry="27" strokeWidth="8.5" strokeDasharray="10.5 1.8" />
          <ellipse cx="60" cy="42" rx="42" ry="22" strokeWidth="0.8" opacity="0.7" />
          <path d="M60 20V64M18 42H102M29 26L91 58M91 26L29 58" strokeWidth="0.8" opacity="0.5" />
          <ellipse cx="60" cy="42" rx="9" ry="6" strokeWidth="2.4" />
        </g>
      </svg>
      <svg className={s.horizon} viewBox="0 0 1000 300" preserveAspectRatio="none">
        <defs>
          <linearGradient id="horizon-gold" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0">
            <stop offset="0" stopColor="#c8923f" stopOpacity="0" />
            <stop offset="0.22" stopColor="#e3ad55" />
            <stop offset="0.45" stopColor="#ffd995" />
            <stop offset="0.75" stopColor="#b9843a" stopOpacity="0.7" />
            <stop offset="1" stopColor="#8a5f26" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[s.haze, s.bloom, s.edge].map((layer) => (
          <path key={layer} className={layer} d="M-20 262 C 190 176, 430 112, 660 104 S 930 122, 1020 142" />
        ))}
      </svg>
    </div>
  );
}
