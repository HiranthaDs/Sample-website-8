import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { receptionBookingSchema } from "../../src/features/villa/reception-validation";
import { ReceptionBookingForm } from "../../src/features/villa/reception-booking-form";
import { ReceptionDisplay } from "../../src/features/villa/reception-display";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
const unit = "b0000000-0000-4000-8000-000000000021";
const request = {
  action: "create",
  key: crypto.randomUUID(),
  name: "Test Guest",
  phone: "+94770000000",
  email: "",
  country: "",
  check_in: "2027-01-10",
  check_out: "2027-01-12",
  requests: "",
  rooms: [{ unit, adults: 2, children: 0, agreed_total: "180.25" }],
};
const rooms = [
  { id: "room", name: "Test room type", max_adults: 2, max_children: 1, max_guests: 3 },
];
const units = [
  { id: unit, room_type_id: "room", name: "Test unit", code: "TEST-1", status: "active" },
];
afterEach(cleanup);
describe("Reception booking validation", () => {
  it("accepts multi-room requests and decimal strings without floating point conversion", () => {
    expect(receptionBookingSchema.parse(request).rooms[0].agreed_total).toBe("180.25");
  });
  it("rejects duplicate units, invalid dates, excessive stays and unexpected fields", () => {
    for (const patch of [
      { rooms: [...request.rooms, ...request.rooms] },
      { check_out: request.check_in },
      { check_out: "2029-01-01" },
      { check_in: "2027-02-30" },
      { business_id: "foreign" },
    ])
      expect(receptionBookingSchema.safeParse({ ...request, ...patch }).success).toBe(false);
  });
  it("shows guest allocation after selecting a physical room", () => {
    render(<ReceptionBookingForm rooms={rooms} units={units} />);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByLabelText("Adults")).toHaveAttribute("max", "2");
    expect(screen.getByLabelText("Children")).toHaveAttribute("max", "1");
    expect(screen.getByRole("button", { name: "Save and confirm booking" })).toBeEnabled();
  });
  it("keeps cancelled stays available and displays reservation details on selection", () => {
    const booking = {
      id: "booking",
      inquiry_id: "inquiry",
      reference: "TEST",
      inventory_unit_id: unit,
      check_in: "2027-01-10",
      check_out: "2027-01-12",
      status: "confirmed",
      customer_name_snapshot: "Test Guest",
      adults: 2,
      children: 0,
    };
    const { rerender } = render(
      <ReceptionDisplay
        month="2027-01"
        rooms={rooms}
        units={units}
        blocks={[]}
        bookings={[
          booking,
          {
            ...booking,
            id: "cancelled",
            check_in: "2027-01-15",
            check_out: "2027-01-16",
            status: "cancelled",
            customer_name_snapshot: "Cancelled Guest",
          },
        ]}
      />,
    );
    expect(within(screen.getByRole("table")).queryByText("Cancelled Guest")).toBeNull();
    fireEvent.click(screen.getAllByRole("button", { name: /Test Guest, confirmed/ })[0]);
    expect(screen.getByRole("region", { name: "Selected stay details" })).toHaveTextContent(
      "2027-01-12",
    );
    expect(screen.getByRole("link", { name: "Invoice" })).toHaveAttribute(
      "href",
      "/admin/villa/invoices?inquiry=inquiry",
    );
    rerender(
      <ReceptionDisplay
        month="2027-01"
        rooms={rooms}
        units={units}
        blocks={[]}
        bookings={[
          {
            ...booking,
            customer_name_snapshot: "Updated Guest",
            expected_arrival_time: "16:30:00",
          },
        ]}
      />,
    );
    expect(screen.getByRole("region", { name: "Selected stay details" })).toHaveTextContent(
      "Updated Guest",
    );
    expect(screen.getByRole("region", { name: "Selected stay details" })).toHaveTextContent(
      "16:30:00",
    );
  });
});
