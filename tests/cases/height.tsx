import { useState, type CSSProperties } from "react";
import { TruncatedList } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";
import "./cases.css";

type Props = {
  width: number;
  count?: number;
  maxRows?: number | null;
  // On the list, or on the box around it.
  style?: CSSProperties;
  box?: CSSProperties;
  className?: string;
  expandable?: boolean;
};

// Items are 80 by 20 pixels and 8 apart, so 400 pixels hold four in a row and two rows are 48 high.
export default function Height({ width, count = 20, maxRows, style, box, className, expandable }: Props) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div data-case-list style={{ width, ...box }}>
      <TruncatedList
        maxRows={maxRows}
        expanded={expanded}
        className={className}
        style={expanded ? { ...style, height: "auto", maxHeight: "none" } : style}
        renderTruncator={({ hiddenItemsCount }) =>
          expandable ? (
            <button data-case-more className="case-block" onClick={() => setExpanded(!expanded)}>
              {expanded ? "less" : `+${hiddenItemsCount}`}
            </button>
          ) : (
            <span data-case-more className="case-block">
              +{hiddenItemsCount}
            </span>
          )
        }
      >
        {Array.from({ length: count }, (_, i) => (
          <span key={i} data-case-item className="case-block">
            {i + 1}
          </span>
        ))}
      </TruncatedList>
    </div>
  );
}
