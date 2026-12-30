import { it, expect } from "vitest";
import { render, fireEvent, within } from "@testing-library/react";
import { ExpandCopy } from "../../src/components/public/expand-copy";
it.each([20, 60])(
  "keeps %i words before expanding and preserves the full original text",
  (limit) => {
    const words = Array.from({ length: limit }, (_, i) => "word" + i).join("  ");
    const { container, rerender, unmount } = render(<ExpandCopy text={words} limit={limit} />);
    const scope = within(container);
    expect(scope.queryByRole("button")).toBeNull();
    const full = words + "\nlast";
    rerender(<ExpandCopy text={full} limit={limit} />);
    expect(container.querySelector("span").textContent).toBe(words + "…");
    fireEvent.click(scope.getByRole("button", { name: "See more" }));
    expect(container.querySelector("span").textContent).toBe(full);
    fireEvent.click(scope.getByRole("button", { name: "See less" }));
    expect(container.textContent).not.toContain("last");
    unmount();
  },
);
