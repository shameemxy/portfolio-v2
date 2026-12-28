import Image from "next/image";
import { projects, type Project, type Shot } from "@/lib/projects";
import { MeasuredData, Pipeline } from "./BearyFigures";
import s from "./Projects.module.css";

const layouts: Record<Project["slug"], string> = {
  dermaai: s.leadLeft,
  icelog: s.leadRight,
  pulsetrack: s.phones,
  civictrack: s.stacked,
  phishreflex: s.leadLeft,
  classtrack: s.leadRight,
  "beary-ai": s.figures,
};

const wide = "(min-width: 1400px) 860px, (min-width: 1024px) 62vw, 92vw";
const narrow = "(min-width: 1400px) 640px, (min-width: 1024px) 50vw, 92vw";

function Picture({ shot, project, sizes, eager }: { shot: Shot; project: Project; sizes: string; eager?: boolean }) {
  return (
    <a href={`#project-${project.slug}`} tabIndex={-1} aria-hidden="true" className={s.shot}>
      <Image src={shot.src} alt="" width={shot.width} height={shot.height} sizes={sizes} loading={eager ? "eager" : "lazy"} />
    </a>
  );
}

function Pair({ project, first }: { project: Project; first: boolean }) {
  if (project.slug === "beary-ai") {
    return (
      <>
        <Pipeline />
        <MeasuredData />
      </>
    );
  }
  const [a, b] = project.shots;
  const phones = project.slug === "pulsetrack";
  return (
    <>
      <Picture shot={a} project={project} sizes={phones ? "(min-width: 1024px) 500px, 92vw" : wide} eager={first} />
      <Picture shot={b} project={project} sizes={phones ? "(min-width: 1024px) 320px, 60vw" : narrow} eager={first} />
      {phones && (
        <p className={s.aside}>
          The phone reports a pending incident the moment the countdown starts. If it is destroyed, the server can still
          raise the alert.
        </p>
      )}
    </>
  );
}

export function ProjectList() {
  return (
    <div className={`wrap ${s.list}`}>
      {projects.map((project, i) => (
        <article key={project.slug} id={`project-${project.slug}`} className={s.project} aria-labelledby={`name-${project.slug}`}>
          <header className={s.head}>
            <h3 id={`name-${project.slug}`}>{project.name}</h3>
            <div className={s.words}>
              <p className={s.summary}>{project.summary}</p>
              <p className={s.stack}>{project.stack.join(", ")}</p>
            </div>
            <div className={s.links}>
              <a href={`#project-${project.slug}`} className="btn btn-line" data-explore={project.slug}>
                Explore Project
                <span className="sr-only">: {project.name}</span>
              </a>
              <span className={s.out}>
                {project.live && (
                  <a href={project.live} className="link" target="_blank" rel="noreferrer">
                    Live<span className="sr-only"> version of {project.name}, opens in a new tab</span>
                  </a>
                )}
                {project.code && (
                  <a href={project.code} className="link" target="_blank" rel="noreferrer">
                    Code<span className="sr-only"> for {project.name}, opens in a new tab</span>
                  </a>
                )}
                {project.site && (
                  <a href={project.site.href} className="link" target="_blank" rel="noreferrer">
                    {project.site.label}
                    <span className="sr-only">, opens in a new tab</span>
                  </a>
                )}
              </span>
            </div>
          </header>
          <div className={`${s.shots} ${layouts[project.slug]}`}>
            <Pair project={project} first={i === 0} />
          </div>
        </article>
      ))}
    </div>
  );
}
