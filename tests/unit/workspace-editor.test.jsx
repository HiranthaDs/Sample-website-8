import { afterEach, it, expect, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { EditorForm } from "../../src/features/editorial/editor-form";
import { getEditorConfig } from "../../src/features/editorial/config";
import { OverviewCards } from "../../src/components/admin/overview-cards";
const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("../../src/features/editorial/update-price", () => ({ updateRegularPrice: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
const item = {
  id: "b0000000-0000-4000-8000-000000000021",
  name: "Fixture product",
  publication_status: "published",
};
function editor(section, extra = {}) {
  return (
    <EditorForm
      config={getEditorConfig("cosmetics", section)}
      business="cosmetics"
      section={section}
      recordId={item.id}
      initialValues={{}}
      initialImages={[]}
      categories={[]}
      access={{ write: true, publish: true }}
      baseHref={"/admin/cosmetics/" + section}
      imagesAvailable
      offerTargets={{ items: [item], rooms: [], categories: [] }}
      {...extra}
    />
  );
}
it("shows saved categories in one dropdown and confirms a successful save before navigation", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: item.id }) }),
  );
  render(
    editor("products", {
      categories: [
        { id: "first", name: "Eyes", publication_status: "published" },
        { id: "second", name: "Lips", publication_status: "draft" },
      ],
    }),
  );
  const select = screen.getByRole("combobox", { name: "Category" });
  expect(within(select).getAllByRole("option")).toHaveLength(4);
  fireEvent.change(select, { target: { value: "second" } });
  expect(within(select).getByRole("option", { name: "Add new category" })).toBeDefined();
  fireEvent.submit(select.closest("form"));
  const popup = await screen.findByRole("dialog", { name: "Draft saved" });
  const body = JSON.parse(fetch.mock.calls[0][1].body.get("record"));
  expect(body.fields.category_id).toBe("second");
  expect(router.push).not.toHaveBeenCalled();
  fireEvent.click(within(popup).getByRole("button", { name: "Back to Overview" }));
  expect(router.push).toHaveBeenCalledWith("/admin/cosmetics");
});
it("opens offer details only after selecting a product and preserves typed details on reselection", () => {
  render(editor("offers"));
  expect(screen.queryByRole("textbox", { name: "Offer title *" })).toBeNull();
  fireEvent.click(screen.getByRole("radio"));
  expect(screen.getByText("Schedule and terms")).not.toBeVisible();
  fireEvent.click(screen.getByRole("checkbox", { name: "Limited time offer" }));
  expect(screen.getByText("Schedule and terms")).toBeVisible();
  const title = screen.getByLabelText(/Offer title/);
  fireEvent.change(title, { target: { value: "Fixture offer" } });
  fireEvent.click(screen.getByRole("button", { name: "Change selection" }));
  fireEvent.change(screen.getByLabelText("Applies to"), { target: { value: "all" } });
  expect(title).toHaveValue("Fixture offer");
});
it("opens actions for the selected record on the overview", () => {
  render(<OverviewCards business="cosmetics" section="products" items={[item]} canEdit canOffer />);
  fireEvent.click(screen.getByRole("button", { name: /Fixture product/ }));
  const popup = screen.getByRole("dialog", { name: item.name });
  expect(within(popup).getByRole("link", { name: "Add offer" })).toHaveAttribute(
    "href",
    "/admin/cosmetics/offers?new=1&target=" + item.id,
  );
  expect(within(popup).getByRole("link", { name: "Edit details" })).toHaveAttribute(
    "href",
    "/admin/cosmetics/products?edit=" + item.id,
  );
});
