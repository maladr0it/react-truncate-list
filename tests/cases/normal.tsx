import { useState } from "react";
import { TruncatedList } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";
import "./cases.css";

const topics =
  "Anxiety Burnout Careers Depression Eating Family Grief Loneliness Motivation Panic Parenting Relationships Self-esteem Sleep Stress".split(" ");

export default function Normal({ width }: { width: number }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div data-case-list style={{ width }}>
      <TruncatedList
        maxRows={width < 640 ? 2 : 1}
        expanded={expanded}
        renderTruncator={({ hiddenItemsCount }) => (
          <button data-case-more className="case-chip" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Show less" : `+${hiddenItemsCount}`}
          </button>
        )}
      >
        {topics.map((topic) => (
          <span key={topic} data-case-item className="case-chip">{topic}</span>
        ))}
      </TruncatedList>
    </div>
  );
}
