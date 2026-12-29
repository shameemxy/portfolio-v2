import { SoundToggle } from "@/components/sound/SoundToggle";
import { Cues } from "@/components/space/Cues";
import { site } from "@/lib/site";
import { Figure } from "./Figure";
import s from "./Hero.module.css";

export function Hero() {
  return (
    <section id="top" className={s.hero} aria-labelledby="hero-name" data-hero>
      <Cues />
      <div className={`wrap ${s.inner}`}>
        <div className={s.copy}>
          <h1 id="hero-name">
            <span>Shameem </span>
            <span>Muhammed</span>
          </h1>
          <p className={s.role}>{site.role}</p>
          <p className={s.line}>
            I build web apps and the AI features inside them, from the database rule to the button people press.
          </p>
          <div className={s.actions}>
            <a href="#work" className="btn btn-primary">
              Explore Work
            </a>
            <a href={site.resume} className="btn btn-chrome" download>
              Download Resume (PDF)
            </a>
          </div>
          <div className={s.quiet}>
            <button type="button" data-open-terminal className={s.terminal}>
              Open Terminal <kbd>Ctrl K</kbd>
            </button>
            <SoundToggle className={s.sound} />
          </div>
        </div>
      </div>
      <Figure />
    </section>
  );
}
