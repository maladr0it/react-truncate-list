import { TruncatedList } from "react-truncate-list";
import "react-truncate-list/dist/styles.css";
import "./cases.css";

const skills = "UX JavaScript TypeScript React Redux GraphQL Webpack CSS Node.js Testing Accessibility".split(" ");

export default function Simple({ width }: { width: number }) {
  return (
    <div data-case-list style={{ width }}>
      <TruncatedList
        maxRows={2}
        renderTruncator={({ hiddenItemsCount }) => (
          <span data-case-more className="case-chip">+{hiddenItemsCount}</span>
        )}
      >
        {skills.map((skill) => (
          <span key={skill} data-case-item className="case-chip">{skill}</span>
        ))}
      </TruncatedList>
    </div>
  );
}
