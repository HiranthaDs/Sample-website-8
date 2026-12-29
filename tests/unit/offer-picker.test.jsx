import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("../../src/features/editorial/update-price", () => ({ updateRegularPrice: vi.fn() }));
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { OfferTargetFields } from "../../src/features/editorial/editor-form";

afterEach(cleanup);
describe("Offer catalogue selection", () => {
  for (const business of ["villa", "restaurant", "cosmetics"]) {
    it(`shows existing ${business} records immediately and preserves the selection during search`, () => {
      const targets = {
        categories: [],
        items: [{ id: "item", name: "Test item", publication_status: "published" }],
        rooms: [{ id: "room", name: "Test room", publication_status: "draft" }],
      };
      render(<OfferTargetFields initialType="all" targets={targets} business={business} />);
      const selection = screen.getByRole("radio");
      fireEvent.click(selection);
      expect(selection).toBeChecked();
      fireEvent.change(screen.getByLabelText("Search existing records"), {
        target: { value: "no match" },
      });
      expect(screen.queryByRole("radio")).toBeNull();
      fireEvent.change(screen.getByLabelText("Search existing records"), { target: { value: "" } });
      expect(screen.getByRole("radio")).toBeChecked();
      expect(screen.getByLabelText("Applies to")).toHaveValue(
        business === "villa" ? "room_type" : "catalog_item",
      );
    });
  }
  it("restores the stored target on edit and supports business-wide offers", () => {
    render(
      <OfferTargetFields
        initialType="catalog_item"
        initialId="item"
        isNew={false}
        business="restaurant"
        targets={{
          items: [{ id: "item", name: "Existing item", publication_status: "published" }],
        }}
      />,
    );
    expect(screen.getByRole("radio")).toBeChecked();
    fireEvent.change(screen.getByLabelText("Applies to"), { target: { value: "all" } });
    expect(screen.queryByRole("radio")).toBeNull();
  });
});
