import { TerminalPanel } from "./TerminalPanel";
import s from "./terminal.module.css";

export function Terminal() {
  return (
    <section id="terminal" className={s.section} aria-labelledby="terminal-title">
      <div className="wrap">
        <div className={s.head}>
          <h2 id="terminal-title" className="section-title">
            Ask the terminal
          </h2>
          <p>
            Look around with a command, or pick a prompt and send a brief in three answers.{" "}
            <span className={s.shortcut}>
              It opens anywhere with <kbd>Ctrl</kbd> or <kbd>Cmd</kbd> and <kbd>K</kbd>.
            </span>
          </p>
        </div>
        <TerminalPanel className={s.onPage} aside={<span>Tab completes, arrows recall</span>} />
      </div>
    </section>
  );
}
