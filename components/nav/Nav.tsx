import { SoundToggle } from "@/components/sound/SoundToggle";
import { site } from "@/lib/site";
import s from "./Nav.module.css";

export function Mark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <path d="M27 5 H11 L5 11 V13 L11 19 H20 L21 20 L20 21 H9 L4 26 V27 H22 L28 21 V18 L22 12 H13 L12 11.5 L13 11 H21 Z" fill="currentColor" />
    </svg>
  );
}

export function Nav({ home = true }: { home?: boolean }) {
  const to = (hash: string) => (home ? hash : `/${hash}`);
  return (
    <header className={s.bar}>
      <a href="#main" className={s.skip}>
        Skip to content
      </a>
      <div className={`wrap ${s.row}`}>
        <a href={to("#top")} className={s.name} aria-label={`${site.name}, top of page`}>
          <Mark className={s.mark} />
          <span>{site.name}</span>
        </a>
        <nav aria-label="Main">
          <ul className={s.links}>
            <li><a href={to("#work")}>Work</a></li>
            <li><a href={to("#achievements")}>Achievements</a></li>
            <li><a href={to("#contact")}>Contact</a></li>
            <li><a href={site.resume} download>Resume</a></li>
            <li className={s.sound}><SoundToggle /></li>
          </ul>
        </nav>
      </div>
    </header>
  );
}
