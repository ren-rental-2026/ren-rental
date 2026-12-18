/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import CalendarDatePicker from "../../../src/components/CalendarDatePicker/CalendarDatePicker.jsx";
import LoadingScreen from "../../../src/components/LoadingScreen/LoadingScreen.jsx";
import {
  InstagramIcon,
  WhatsAppIcon,
} from "../../../src/components/SocialIcons/SocialIcons.jsx";
import AdminRecordsMonthPicker from "../../../src/pages/admin/shared/records/AdminRecordsMonthPicker";
import AdminRecordsSortPicker from "../../../src/pages/admin/shared/records/AdminRecordsSortPicker";
import AdminSidebar from "../../../src/pages/admin/layout/AdminSidebar";
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
import AdminHeader from "../../../src/pages/admin/layout/AdminHeader.jsx";
import usePdfTitle from "../../../src/pages/admin/shared/use-pdf-title";
import {
  DateTimeField,
  DropdownField,
  Field,
  InvoiceCard,
  InvoiceField,
  InvoiceRow,
  InvoiceSectionTitle,
  MoneyField,
  SectionCard,
  SectionHeader,
  SummaryRow,
} from "../../../src/pages/admin/shared/AdminFormComponents";
import ReservationGreeting from "../../../src/pages/admin/reservations/ReservationGreeting";
import ReservationPdfDocument from "../../../src/pages/admin/reservations/ReservationPdfDocument.jsx";
import { reservationToForm } from "../../../src/pages/admin/reservations/reservation-form-mapper.js";
import reservationDetails from "../../../src/data/admin/fixtures/reservation-details.json";
import {
  AdminRecordActions,
  AdminRecordsFilters,
  AdminRecordsHeader,
  AdminRecordsSummary,
  AdminRecordsTable,
  AdminRecordStatus,
} from "../../../src/pages/admin/shared/records/AdminRecordsComponents";

function PdfTitleProbe({ open, date }) {
  usePdfTitle(open, "Reservation", date);
  return null;
}

describe("shared UI components", () => {
  it("renders and operates the custom dropdown with all dismissal paths", () => {
    const onChange = vi.fn();
    const options = [
      { value: "ajith", label: "Ajith S" },
      { value: "web", label: "Booked from web" },
    ];
    render(
      <DropdownField
        label="Referred By"
        value="ajith"
        onChange={onChange}
        placeholder="Choose referral"
        options={options}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Referred By" });
    expect(trigger).toHaveTextContent("Ajith S");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("option", { name: "Ajith S" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByRole("option", { name: "Booked from web" }),
    ).toHaveAttribute("aria-selected", "false");

    fireEvent.pointerDown(trigger);
    expect(screen.getByRole("listbox", { name: "Referred By" })).toBeVisible();
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Enter" });
    expect(screen.getByRole("listbox", { name: "Referred By" })).toBeVisible();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("option", { name: "Booked from web" }));
    expect(onChange).toHaveBeenCalledWith("web");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("shows the placeholder and toggles an open dropdown closed from its trigger", () => {
    render(
      <DropdownField
        label="Reservation Created By"
        value=""
        onChange={() => {}}
        placeholder="Select founder"
        options={[{ value: "ajith", label: "Ajith S" }]}
      />,
    );
    const trigger = screen.getByRole("button", {
      name: "Reservation Created By",
    });
    expect(trigger).toHaveTextContent("Select founder");
    fireEvent.click(trigger);
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("renders icons, loading states, and small form primitives", () => {
    const { rerender } = render(
      <>
        <InstagramIcon size={12} className="test-icon" />
        <WhatsAppIcon size={13} />
        <LoadingScreen active />
        <LoadingScreen active={false} />
        <SectionCard>Card content</SectionCard>
        <SectionHeader
          icon="event"
          number="01"
          title="Details"
          trailing={<span>more</span>}
        />
        <Field
          label="Name"
          name="customerName"
          value="A"
          onChange={() => {}}
          placeholder="Name"
          required
        />
        <MoneyField label="Amount" value="12" onChange={() => {}} />
        <SummaryRow label="Subtotal" amount="₹12" />
        <InvoiceCard>Invoice</InvoiceCard>
        <InvoiceSectionTitle icon="receipt" title="Charges" />
        <InvoiceField label="Empty" value="" />
        <InvoiceRow label="Total" value="₹12" emphasis />
      </>,
    );
    const loading = screen.getByRole("status");
    expect(loading).toBeVisible();
    expect(screen.getByDisplayValue("A")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    rerender(<LoadingScreen active={false} />);
    expect(screen.getByRole("status", { hidden: true })).not.toBeVisible();
  });

  it("selects dates, supports month navigation, minimum dates, clear, and portal mode", () => {
    const onDateChange = vi.fn();
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <CalendarDatePicker
        label="Pickup"
        date="2026-12-01"
        isOpen
        onDateChange={onDateChange}
        onOpenChange={onOpenChange}
        minDate="2026-12-01"
        portal
      />,
    );
    expect(
      screen.getByRole("dialog", { name: "Pickup calendar" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Friday, 1 January 2027/i }),
    );
    expect(onDateChange).toHaveBeenCalled();
    expect(onOpenChange).toHaveBeenCalledWith(false);
    rerender(
      <CalendarDatePicker
        label="Pickup"
        date="2026-12-01"
        isOpen
        onDateChange={onDateChange}
        onOpenChange={onOpenChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onDateChange).toHaveBeenCalledWith("");
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.pointerDown(document.body);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("opens and completes the custom time picker", () => {
    const onTimeChange = vi.fn();
    render(
      <DateTimeField
        label="Pickup"
        date="2026-12-01"
        time="09:15"
        onDateChange={() => {}}
        onTimeChange={onTimeChange}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Choose pickup time" }));
    fireEvent.click(screen.getByRole("button", { name: "12", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: "30", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: "PM", exact: true }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onTimeChange).toHaveBeenCalledWith("12:30");
    fireEvent.click(screen.getByRole("button", { name: "Choose pickup time" }));
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.pointerDown(document.body);
  });

  it("handles sort and month picker selections and dismissal", () => {
    const onSort = vi.fn();
    render(
      <AdminRecordsSortPicker
        options={[
          { value: "recent", label: "Recent First" },
          { value: "amount", label: "Amount" },
        ]}
        value="recent"
        onChange={onSort}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Sort reservations" }));
    fireEvent.click(screen.getByRole("option", { name: "Amount" }));
    expect(onSort).toHaveBeenCalledWith("amount");
    fireEvent.click(screen.getByRole("button", { name: "Sort reservations" }));
    fireEvent.keyDown(document, { key: "Escape" });

    const onMonth = vi.fn();
    render(
      <AdminRecordsMonthPicker
        title="Billing month"
        value="ALL"
        onChange={onMonth}
        options={[
          { value: "ALL", label: "All Months" },
          { value: "2025-01", label: "January 2025" },
          { value: "2026-12", label: "December 2026" },
        ]}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Choose billing month" }),
    );
    expect(
      screen.getByRole("dialog", { name: "Billing month month picker" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Previous year" }));
    fireEvent.click(screen.getByRole("option", { name: "January 2025" }));
    expect(onMonth).toHaveBeenCalledWith("2025-01");
    fireEvent.click(
      screen.getByRole("button", { name: "Choose billing month" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "All Months" }));
    expect(onMonth).toHaveBeenCalledWith("ALL");
  });

  it("renders admin record building blocks and invokes their handlers", () => {
    const exportLedger = vi.fn();
    const navigate = vi.fn();
    const setSearch = vi.fn();
    const setStatus = vi.fn();
    const handlers = { view: vi.fn(), cancel: vi.fn() };
    const pagination = {
      rangeStart: 1,
      rangeEnd: 1,
      total: 1,
      pageSizeOptions: [1, 5],
      pageSize: 1,
      currentPage: 1,
      pageCount: 2,
      setPageSize: vi.fn(),
      setPage: vi.fn(),
    };
    render(
      <>
        <AdminRecordsHeader
          breadcrumbTrail="reservationHistory"
          header={{
            title: ["Reservations", "Manifests"],
            badge: "Live",
            badgeTone: "emerald",
            exportLabel: "Export",
            createLabel: "Create",
            createIcon: "add",
            createPath: "/new",
          }}
          exportLedger={exportLedger}
          onNavigate={navigate}
        />
        <AdminRecordsSummary
          cards={[
            {
              label: "One",
              value: "1",
              icon: "one",
              left: "Left",
              right: "Right",
              tone: "primary",
              currency: "₹",
            },
            {
              label: "Two",
              value: "2",
              icon: "two",
              left: "Left",
              right: "Right",
              dot: true,
              tone: "emerald",
            },
          ]}
        />
        <AdminRecordsSummary columns={5} cards={[]} />
        <AdminRecordsFilters
          search={{ id: "search", placeholder: "Search" }}
          query=""
          setSearch={setSearch}
          tabs={[{ value: "ALL", label: "All", count: 1 }]}
          status="ALL"
          setStatus={setStatus}
          wrapTabs
        >
          <span>extra</span>
        </AdminRecordsFilters>
        <AdminRecordsTable
          table={{ id: "records", columns: ["A", "B"] }}
          visibleRows={[]}
          renderRow={() => null}
          pagination={pagination}
        />
        <AdminRecordStatus status="PAID" color="green" dot="dot" />
        <AdminRecordActions
          actions={[
            {
              id: "view",
              icon: "visibility",
              title: "View",
              ariaLabel: "View",
            },
            null,
            { id: "cancel", icon: "delete", title: "Cancel" },
          ]}
          recordId="REN-1"
          handlers={handlers}
        />
      </>,
    );
    fireEvent.click(screen.getByText("Export").closest("button"));
    fireEvent.click(screen.getByText("Create").closest("button"));
    fireEvent.change(screen.getByPlaceholderText("Search"), {
      target: { value: "x" },
    });
    fireEvent.click(screen.getByRole("button", { name: /All \(1\)/ }));
    fireEvent.click(screen.getByRole("button", { name: "View REN-1" }));
    fireEvent.click(screen.getByTitle("Cancel"));
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    expect(exportLedger).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith("/new");
    expect(setSearch).toHaveBeenCalled();
    expect(setStatus).toHaveBeenCalledWith("ALL");
    expect(handlers.view).toHaveBeenCalledWith("REN-1");
    expect(handlers.cancel).toHaveBeenCalledWith("REN-1");
  });

  it("renders configurable admin header actions with their selected styles", () => {
    const secondaryAction = vi.fn();
    const primaryAction = vi.fn();
    render(
      <AdminHeader
        breadcrumbTrail="finance"
        header={{ title: "Finance" }}
        actions={[
          {
            label: "Secondary action",
            variant: "secondary",
            className: "custom-secondary-action",
            onClick: secondaryAction,
          },
          {
            id: "primary",
            label: "Primary action",
            variant: "primary",
            className: "custom-primary-action",
            onClick: primaryAction,
          },
        ]}
      />,
    );

    const secondaryButton = screen.getByRole("button", {
      name: "Secondary action",
    });
    const primaryButton = screen.getByRole("button", {
      name: "Primary action",
    });
    expect(secondaryButton).toHaveClass("custom-secondary-action");
    expect(primaryButton).toHaveClass("custom-primary-action");
    fireEvent.click(secondaryButton);
    fireEvent.click(primaryButton);
    expect(secondaryAction).toHaveBeenCalledOnce();
    expect(primaryAction).toHaveBeenCalledOnce();
  });

  it("renders sidebar, greeting, and updates PDF title", async () => {
    window.history.replaceState({}, "", "/admin/billing-history");
    const onNavigate = vi.fn();
    render(<AdminSidebar menuOpen onNavigate={onNavigate} />);
    expect(screen.getAllByText("Ren Rental").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("link", { name: "Reservation History" }));
    expect(onNavigate).toHaveBeenCalledWith("/admin/reservations");
    fireEvent.click(screen.getByRole("link", { name: /Billing History/i }), {
      ctrlKey: true,
    });
    expect(onNavigate).toHaveBeenCalledTimes(1);

    render(
      <ReservationGreeting
        form={{
          reservationId: "REN-1",
          pickupDate: "2026-12-01",
          returnDate: "2026-12-02",
          pickupTime: "09:00",
          returnTime: "18:00",
          customerName: "A",
          vehicleName: "Renault Triber",
        }}
        confirmed
      />,
    );
    expect(screen.getAllByText(/Reservation confirmed/i)).toHaveLength(3);
    render(
      <ReservationGreeting
        form={{
          reservationId: "REN-1",
          pickupDate: "2026-12-01",
          returnDate: "2026-12-02",
          pickupTime: "09:00",
          returnTime: "18:00",
          customerName: "A",
          vehicleName: "Renault Triber",
          vehicle: "Renault Triber",
        }}
        confirmed
        paymentStatus="PAID"
        variant="billing"
      />,
    );
    expect(screen.getAllByText("verified")).toHaveLength(2);
    expect(screen.getAllByText("verified")[0]).toHaveClass(
      "material-symbols-outlined",
    );
    expect(
      screen.getByText(/PAYMENT STATUS: Paid in full/i),
    ).toBeInTheDocument();
    render(<PdfTitleProbe open date="bad" />);
    await waitFor(() => expect(document.title).toContain("Date not selected"));
  });

  it("shows reservation status labels in both pass locations", () => {
    const form = {
      reservationId: "REN-1",
      pickupDate: "2026-12-01",
      returnDate: "2026-12-02",
      pickupTime: "09:00",
      returnTime: "18:00",
      customerName: "A",
      vehicleName: "Renault Triber",
    };
    const { rerender } = render(
      <ReservationGreeting
        form={form}
        confirmed
        reservationStatus="COMPLETED"
      />,
    );
    expect(screen.getAllByText("Trip completed")).toHaveLength(2);

    rerender(
      <ReservationGreeting
        form={form}
        confirmed
        reservationStatus="CANCELLED"
      />,
    );
    expect(screen.getAllByText("Reservation cancelled")).toHaveLength(3);
  });

  it("falls back to the generic copy for an unknown reservation and payment status", () => {
    const form = {
      reservationId: "REN-1",
      pickupDate: "",
      returnDate: "",
      pickupTime: "",
      returnTime: "",
      customerName: "A",
      vehicleName: "Renault Triber",
    };
    const { rerender } = render(<ReservationGreeting form={form} />);
    expect(screen.getAllByText(/Review booking/i).length).toBeGreaterThan(0);

    rerender(
      <ReservationGreeting
        form={form}
        confirmed
        reservationStatus="UNRECOGNIZED"
      />,
    );
    expect(
      screen.getAllByText(/Reservation confirmed/i).length,
    ).toBeGreaterThan(0);

    rerender(
      <ReservationGreeting form={form} reservationStatus="UNRECOGNIZED" />,
    );
    expect(screen.getAllByText(/Review booking/i).length).toBeGreaterThan(0);

    rerender(
      <ReservationGreeting
        form={form}
        confirmed
        paymentStatus="UNRECOGNIZED"
        variant="billing"
      />,
    );
    expect(screen.getAllByText(/UNRECOGNIZED/i).length).toBeGreaterThan(0);
  });

  it("renders a reservation PDF document with its default draft status", () => {
    const form = reservationToForm(reservationDetails.reservations[0]);
    render(<ReservationPdfDocument form={form} />);
    expect(screen.getAllByText(/Review booking/i).length).toBeGreaterThan(0);

    render(<ReservationPdfDocument confirmed form={form} />);
    expect(
      screen.getAllByText(/Reservation confirmed/i).length,
    ).toBeGreaterThan(0);
  });

  it("renders Finance navigation from shared admin content", () => {
    render(<AdminSidebar menuOpen onNavigate={vi.fn()} />);
    expect(
      document.querySelectorAll('#admin-sidebar a[href="/admin/finance"]'),
    ).toHaveLength(1);
  });

  it("uses custom sidebar paths and highlights nested routes except new intake", () => {
    const content = structuredClone(localAdminContent.content);
    content.navigationItems.push({
      id: "custom",
      path: "/admin/custom",
      sortOrder: 99,
      section: "custom",
      sectionLabel: "Custom",
      label: "Custom page",
      icon: "more_horiz",
    });
    window.history.replaceState({}, "", "/admin/reservations/REN-1");
    const { rerender } = render(
      <AdminContentContext.Provider value={content}>
        <AdminSidebar menuOpen onNavigate={vi.fn()} />
      </AdminContentContext.Provider>,
    );
    expect(
      screen.getByRole("link", { name: "Reservation History" }),
    ).toHaveAttribute("aria-current", "page");
    const customLink = document.querySelector('a[href="/admin/custom"]');
    expect(customLink).toBeInTheDocument();

    window.history.replaceState({}, "", "/admin/custom");
    rerender(
      <AdminContentContext.Provider value={content}>
        <AdminSidebar menuOpen onNavigate={vi.fn()} />
      </AdminContentContext.Provider>,
    );
    expect(customLink).toHaveAttribute("aria-current", "page");

    window.history.replaceState({}, "", "/admin/reservations/new");
    rerender(
      <AdminContentContext.Provider value={content}>
        <AdminSidebar menuOpen onNavigate={vi.fn()} />
      </AdminContentContext.Provider>,
    );
    expect(
      screen.getByRole("link", { name: "Reservation History" }),
    ).not.toHaveAttribute("aria-current");
  });

  it("renders the compact records header layout", () => {
    const onCreate = vi.fn();
    const { container } = render(
      <AdminRecordsHeader
        breadcrumbTrail="finance"
        compact
        header={{
          title: "Finance",
          description: "Monthly ledger",
          createLabel: "Register",
        }}
        onCreate={onCreate}
        showBadge={false}
        showExport={false}
      />,
    );
    expect(screen.getByText("Monthly ledger")).toBeVisible();
    expect(
      container.querySelector('[class*="lg:items-center"]'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Register" }));
    expect(onCreate).toHaveBeenCalledOnce();
  });
});
