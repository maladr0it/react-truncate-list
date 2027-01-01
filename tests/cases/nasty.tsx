import { useState } from "react";
import { TruncatedList } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";
import "./cases.css";

const words = "api billing blog cdn checkout docs eu internal legacy marketing prod search".split(" ");

// 100 rows of 0 to 30 tags. Row 0 is empty and row 2 has a tag wider than any column.
const sites = Array.from({ length: 100 }, (_, site) =>
  Array.from({ length: (site * 7) % 31 }, (_, i) =>
    site === 2 && i === 3 ? "a-very-long-tag-".repeat(6) : `${words[(site + i * 5) % words.length]}-${i + 1}`,
  ),
);

function Tags({ tags }: { tags: string[] }) {
  const [open, setOpen] = useState(false);

  return (
    <TruncatedList
      maxRows={1}
      renderTruncator={({ hiddenItemsCount }) => (
        <div>
          <button data-case-more className="case-chip" dir="ltr" onClick={() => setOpen(!open)}>
            {hiddenItemsCount} more
          </button>
          {open && <div className="case-menu">{tags.slice(tags.length - hiddenItemsCount).join(", ")}</div>}
        </div>
      )}
    >
      {tags.map((tag) => (
        <span key={tag} data-case-item className="case-chip">{tag}</span>
      ))}
    </TruncatedList>
  );
}

type Props = { width: number; filter?: string; dir?: "ltr" | "rtl" };

export default function Nasty({ width, filter = "", dir = "ltr" }: Props) {
  return (
    <table className="case-table" dir={dir} style={{ width }}>
      <tbody>
        {sites.map((tags, site) => (
          <tr key={site}>
            <td data-case-list>
              <Tags tags={tags.filter((tag) => tag.includes(filter))} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
