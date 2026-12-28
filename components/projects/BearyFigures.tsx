import s from "./Projects.module.css";

const steps = [
  { name: "Merge", note: "Two published lexical references become one lexicon." },
  { name: "Repair", note: "OCR errors left over from scanning are found and fixed." },
  { name: "Split", note: "Whole word families go to one side only, so nothing leaks." },
  { name: "Write", note: "The result is saved as separate training and validation files." },
];

const counts = [
  { value: 17246, shown: "17,246", label: "dictionary entries, approximately" },
  { value: 6909, shown: "6,909", label: "flashcard records" },
  { value: 562, shown: "562", label: "sentences" },
];

export function Pipeline() {
  return (
    <figure className={s.drawn}>
      <ol className={s.pipeline}>
        {steps.map((step) => (
          <li key={step.name}>
            <span className={s.node} aria-hidden="true" />
            <strong>{step.name}</strong>
            <span>{step.note}</span>
          </li>
        ))}
      </ol>
      <figcaption>How the data is prepared today. Training comes after this.</figcaption>
    </figure>
  );
}

export function MeasuredData() {
  return (
    <figure className={s.drawn}>
      <dl className={s.counts}>
        {counts.map((c) => (
          <div key={c.label}>
            <dt>{c.label}</dt>
            <dd>{c.shown}</dd>
            <span aria-hidden="true" className={s.bar} style={{ width: `${Math.max(1.5, (c.value / counts[0].value) * 100)}%` }} />
          </div>
        ))}
      </dl>
      <figcaption>What has been collected and counted so far.</figcaption>
    </figure>
  );
}
