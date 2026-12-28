"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { getLenis, lockScroll, unlockScroll } from "@/components/scroll/lenis";
import { projectBySlug, type Project } from "@/lib/projects";
import { MeasuredData, Pipeline } from "./BearyFigures";
import s from "./Drawer.module.css";

const fromHash = () => projectBySlug(window.location.hash.replace("#project-", "")) ?? null;

/** One native dialog for all seven projects, kept in step with the #project-<slug> hash. */
export function ProjectDrawer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pushed = useRef(false);
  const [project, setProject] = useState<Project | null>(null);

  const sync = useCallback(() => {
    const next = fromHash();
    if (!next) pushed.current = false;
    setProject(next);
  }, []);

  useEffect(() => {
    sync();
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="#project-"], a[href^="/#project-"]');
      if (!link) return;
      const next = projectBySlug(link.hash.replace("#project-", ""));
      if (!next) return;
      e.preventDefault();
      window.history.pushState(null, "", link.hash);
      pushed.current = true;
      const article = document.getElementById(`project-${next.slug}`);
      if (article && !article.contains(link)) {
        const lenis = getLenis();
        if (lenis) lenis.scrollTo(article, { immediate: true, force: true });
        else article.scrollIntoView({ behavior: "instant" });
      }
      setProject(next);
    };
    document.addEventListener("click", onClick);
    window.addEventListener("hashchange", sync);
    window.addEventListener("popstate", sync);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("hashchange", sync);
      window.removeEventListener("popstate", sync);
    };
  }, [sync]);

  useEffect(() => {
    const el = dialog.current;
    if (!el || !project) return;
    if (!el.open) el.showModal();
    panel.current?.scrollTo(0, 0);
    lockScroll();
    return () => {
      unlockScroll();
      el.close();
      const active = document.activeElement;
      if (!active || active === document.body) {
        document.querySelector<HTMLElement>(`[data-explore="${project.slug}"]`)?.focus({ preventScroll: true });
      }
    };
  }, [project]);

  const close = () => {
    if (pushed.current) {
      window.history.back();
      return;
    }
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setProject(null);
  };

  const rest = project?.shots.slice(2) ?? [];
  return (
    <dialog
      ref={dialog}
      className={s.dialog}
      aria-labelledby="drawer-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
    >
      {project && (
        <div ref={panel} className={s.panel}>
          <div className={s.top}>
            <h2 id="drawer-title">{project.name}</h2>
            <button type="button" className={s.close} onClick={close}>
              Close
            </button>
          </div>
          <div className={s.body}>
            <p className={s.summary}>{project.summary}</p>
            <div className={s.links}>
              {project.live && (
                <a href={project.live} className="btn btn-primary" target="_blank" rel="noreferrer">
                  Open live site
                </a>
              )}
              {project.code && (
                <a href={project.code} className="btn btn-line" target="_blank" rel="noreferrer">
                  View code
                </a>
              )}
              {project.site && (
                <a href={project.site.href} className="btn btn-line" target="_blank" rel="noreferrer">
                  {project.site.label}
                </a>
              )}
            </div>
            <div className={s.facts}>
              <section>
                <h3>Decisions and proof</h3>
                <ul className={s.proof}>
                  {project.proof.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </section>
              <section>
                <h3>Stack</h3>
                <ul className={s.stack}>
                  {project.stack.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            </div>
            {rest.length > 0 && (
              <div className={s.shots}>
                {rest.map((shot) => {
                  const portrait = shot.height > shot.width;
                  return (
                    <figure key={shot.src} className={portrait ? s.portrait : undefined}>
                      <Image src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} sizes={portrait ? "320px" : "(min-width: 1024px) 860px, 92vw"} />
                      {shot.caption && <figcaption>{shot.caption}</figcaption>}
                    </figure>
                  );
                })}
              </div>
            )}
            {project.slug === "beary-ai" && (
              <div className={s.shots}>
                <Pipeline />
                <MeasuredData />
              </div>
            )}
            {project.slug === "civictrack" && (
              <p className={s.credit}>
                Street photographs are from Wikimedia Commons.{" "}
                <Link href="/credits" className="link">
                  See the photo credits
                </Link>
              </p>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
