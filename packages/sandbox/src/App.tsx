import { useEffect, useRef, useState, type ReactNode } from "react";
import { TruncatedList } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";

import "./App.css";

const SKILLS = [
  "UX",
  "JavaScript",
  "TypeScript",
  "React",
  "Redux",
  "GraphQL",
  "Webpack",
  "Node.js",
  "CSS",
  "D3",
  "Git",
];
const PEOPLE = [
  "Ada Lovelace",
  "Grace Hopper",
  "Alan Turing",
  "Katherine Johnson",
  "Linus Torvalds",
  "Margaret Hamilton",
];
const CITIES = [
  "القاهرة",
  "دبي",
  "بيروت",
  "عمّان",
  "الرباط",
  "تونس",
  "الدوحة",
  "مسقط",
  "الكويت",
  "بغداد",
  "الجزائر",
  "دمشق",
];
const SITES = {
  "docs.example.com": ["docs", "public", "cdn", "search", "english", "german", "japanese", "versioned"],
  "shop.example.com": ["checkout", "billing", "prod", "eu", "us", "api", "mobile"],
  "blog.example.com": ["blog"],
};

const chips = (items: string[]) =>
  items.map((item) => (
    <span key={item} className="chip">
      {item}
    </span>
  ));

const plusChip = ({ hiddenItemsCount }: { hiddenItemsCount: number }) => (
  <span className="chip">+{hiddenItemsCount}</span>
);

const Expandable = () => {
  const [expanded, setExpanded] = useState(false);

  return (
    <TruncatedList
      maxRows={2}
      expanded={expanded}
      renderTruncator={({ hiddenItemsCount }) => (
        <button className="link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show less" : `+${hiddenItemsCount} more`}
        </button>
      )}
    >
      {chips(SKILLS)}
    </TruncatedList>
  );
};

const TagsWithMenu = ({ tags }: { tags: string[] }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        ref.current?.querySelector<HTMLElement>("li:not([hidden]) button")?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  return (
    <div ref={ref}>
      <TruncatedList
        maxRows={1}
        renderTruncator={({ hiddenItemsCount }) => (
          <div>
            <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>
              {hiddenItemsCount} more
            </button>
            {open && <div className="menu">{chips(tags.slice(tags.length - hiddenItemsCount))}</div>}
          </div>
        )}
      >
        {chips(tags)}
      </TruncatedList>
    </div>
  );
};

type ExampleProps = { title: string; prop: string; className?: string; children: ReactNode };

const Example = ({ title, prop, className = "box", children }: ExampleProps) => (
  <section>
    <h2>
      {title} <code>{prop}</code>
    </h2>
    <div className={className}>{children}</div>
  </section>
);

export const App = () => (
  <main>
    <h1>react-truncate-list</h1>
    <p>Drag the bottom right corner of a box to resize it.</p>

    <Example title="One row" prop="maxRows={1}">
      <TruncatedList maxRows={1} renderTruncator={plusChip}>
        {chips(SKILLS)}
      </TruncatedList>
    </Example>

    <Example title="Two rows" prop="maxRows={2}">
      <h3>Skills</h3>
      <TruncatedList maxRows={2} renderTruncator={plusChip}>
        {chips(SKILLS)}
      </TruncatedList>
    </Example>

    <Example title="As tall as its box" prop="style={{ height: '100%' }}" className="box tall">
      <TruncatedList style={{ height: "100%" }} renderTruncator={plusChip}>
        {chips([...SKILLS, ...PEOPLE, "Docker", "Figma", "Rust", "Python", "SQL", "Swift", "Kotlin", "Go"])}
      </TruncatedList>
    </Example>

    <Example title="Expand and collapse" prop="maxRows={2} expanded={expanded}">
      <Expandable />
    </Example>

    <Example title="A menu of the hidden items" prop="maxRows={1}, renderTruncator">
      <table>
        <tbody>
          {Object.entries(SITES).map(([site, tags]) => (
            <tr key={site}>
              <th>{site}</th>
              <td>
                <TagsWithMenu tags={tags} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Example>

    <Example title="Beside other things" prop="maxRows={1}, no extra CSS">
      <div className="recipients">
        To:
        <TruncatedList maxRows={1} renderTruncator={plusChip}>
          {chips(PEOPLE)}
        </TruncatedList>
        <button>Reply all</button>
      </div>
    </Example>

    <Example title="Your own spacing" prop="maxRows={1} style={{ gap: 2, justifyContent: 'center' }}">
      <TruncatedList maxRows={1} style={{ gap: 2, justifyContent: "center" }} renderTruncator={plusChip}>
        {chips(SKILLS)}
      </TruncatedList>
    </Example>

    <Example title="Right to left" prop='maxRows={1}, dir="rtl" on a parent'>
      <div dir="rtl">
        <TruncatedList
          maxRows={1}
          renderTruncator={({ hiddenItemsCount }) => <span className="chip">{hiddenItemsCount} أخرى</span>}
        >
          {chips(CITIES)}
        </TruncatedList>
      </div>
    </Example>
  </main>
);

export default App;
