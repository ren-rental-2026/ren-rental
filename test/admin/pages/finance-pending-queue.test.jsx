/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import {
  fireEvent,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const pendingMocks = vi.hoisted(() => ({
  entries: [],
  nextListPromise: null,
  listError: null,
  createError: null,
  paidError: null,
  async list(filters) {
    if (this.listError) throw this.listError;
    if (this.nextListPromise) {
      const promise = this.nextListPromise;
      this.nextListPromise = null;
      return promise;
    }
    const period = this.entries.filter(
      (entry) => !filters.month || entry.pendingSince.startsWith(filters.month),
    );
    const pending = period.filter((entry) => entry.status === "Pending");
    const paid = period.filter((entry) => entry.status === "Paid");
    const filtered = period.filter(
      (entry) =>
        (!filters.partyType ||
          entry.partyType.toUpperCase() === filters.partyType) &&
        (!filters.status || entry.status.toUpperCase() === filters.status) &&
        (!filters.search ||
          `${entry.name} ${entry.details}`
            .toLowerCase()
            .includes(filters.search.toLowerCase())),
    );
    const sum = (rows) =>
      rows.reduce((total, entry) => total + entry.amount, 0);
    const customers = pending.filter((entry) => entry.partyType === "Customer");
    const owners = pending.filter((entry) => entry.partyType === "Owner");
    return {
      data: filtered,
      counts: {
        all: period.length,
        customer: period.filter((entry) => entry.partyType === "Customer")
          .length,
        owner: period.filter((entry) => entry.partyType === "Owner").length,
        pending: pending.length,
        paid: period.filter((entry) => entry.status === "Paid").length,
      },
      summary: {
        pendingAmount: sum(pending),
        pendingCount: pending.length,
        customerAmount: sum(customers),
        customerCount: customers.length,
        ownerAmount: sum(owners),
        ownerCount: owners.length,
        paidAmount: sum(paid),
        paidCount: paid.length,
      },
      months: [
        ...new Set(this.entries.map((entry) => entry.pendingSince.slice(0, 7))),
      ],
    };
  },
  async create(entry) {
    if (this.createError) throw this.createError;
    this.entries.unshift({ ...entry, id: "test-entry-id", status: "Pending" });
  },
  async paid(id) {
    if (this.paidError) throw this.paidError;
    const entry = this.entries.find((item) => item.id === id);
    if (entry) entry.status = "Paid";
  },
  async update(id, input) {
    Object.assign(
      this.entries.find((entry) => entry.id === id),
      input,
    );
  },
  async remove(id) {
    this.entries = this.entries.filter((entry) => entry.id !== id);
  },
}));
vi.mock("../../../src/services/admin/pending-money.js", () => ({
  listPendingMoneyEntries: (...args) => pendingMocks.list(...args),
  createPendingMoneyEntry: (...args) => pendingMocks.create(...args),
  markPendingMoneyEntryPaid: (...args) => pendingMocks.paid(...args),
  updatePendingMoneyEntry: (...args) => pendingMocks.update(...args),
  deletePendingMoneyEntry: (...args) => pendingMocks.remove(...args),
}));
import { AdminContentContext } from "../../../src/pages/admin/shared/admin-content-context.js";
import { localAdminContent } from "../../../src/data/admin/content/admin-content-bundle.js";
import FinancePendingQueue from "../../../src/pages/admin/finance/FinancePendingQueue.jsx";

vi.mock(
  "../../../src/components/CalendarDatePicker/CalendarDatePicker.jsx",
  () => ({
    default: ({ date, isOpen, onDateChange, onOpenChange }) => (
      <div>
        <button
          aria-label="Choose pending since date"
          onClick={() => onOpenChange(!isOpen)}
          type="button"
        >
          {date}
        </button>
        {isOpen && (
          <button
            onClick={() => {
              onDateChange("2026-12-15");
              onOpenChange(false);
            }}
            type="button"
          >
            Choose December 15, 2026
          </button>
        )}
      </div>
    ),
  }),
);

vi.mock("../../../src/pages/admin/layout/AdminHeader.jsx", () => ({
  default: ({ header, actions }) => (
    <header>
      <h1>{header.title}</h1>
      <p>{header.description}</p>
      {actions.map((action) => (
        <button key={action.id} onClick={action.onClick} type="button">
          {action.label}
        </button>
      ))}
    </header>
  ),
}));

vi.mock(
  "../../../src/pages/admin/shared/records/AdminRecordsComponents.jsx",
  () => ({
    AdminRecordsSummary: ({ cards }) => (
      <section aria-label="Summary">
        {cards.map((card) => (
          <div key={card.label}>
            <span>{card.label}</span>
            <span>
              {card.currency}
              {card.value}
            </span>
            <span>{card.right}</span>
          </div>
        ))}
      </section>
    ),
    AdminRecordsFilters: ({
      search,
      query,
      setSearch,
      tabs,
      status,
      setStatus,
      children,
    }) => (
      <section>
        <input
          aria-label={search.placeholder}
          onChange={(event) => setSearch(event.target.value)}
          value={query}
        />
        {tabs.map((tab) => (
          <button
            aria-pressed={status === tab.value}
            key={tab.value}
            onClick={() => setStatus(tab.value)}
            type="button"
          >
            {tab.label} ({tab.count})
          </button>
        ))}
        {children}
      </section>
    ),
    AdminRecordsTable: ({ table, visibleRows, renderRow, pagination }) => (
      <section>
        <table id={table.id}>
          <thead>
            <tr>
              {table.columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visibleRows.length ? (
              visibleRows.map(renderRow)
            ) : (
              <tr>
                <td>No matching records found.</td>
              </tr>
            )}
          </tbody>
        </table>
        <div role="group" aria-label="Records per page">
          {pagination.pageSizeOptions.map((size) => (
            <button
              key={size}
              onClick={() => pagination.setPageSize(size)}
              type="button"
            >
              {size}
            </button>
          ))}
        </div>
        <nav aria-label="Table pagination">
          <button
            disabled={pagination.currentPage === 1}
            onClick={() => pagination.setPage(1)}
            type="button"
          >
            First page
          </button>
          <button
            disabled={pagination.currentPage === 1}
            onClick={() => pagination.setPage(pagination.currentPage - 1)}
            type="button"
          >
            Previous page
          </button>
          <span>
            Page {pagination.currentPage} of {pagination.pageCount}
          </span>
          <button
            disabled={pagination.currentPage === pagination.pageCount}
            onClick={() => pagination.setPage(pagination.currentPage + 1)}
            type="button"
          >
            Next page
          </button>
          <button
            disabled={pagination.currentPage === pagination.pageCount}
            onClick={() => pagination.setPage(pagination.pageCount)}
            type="button"
          >
            Last page
          </button>
        </nav>
      </section>
    ),
  }),
);

vi.mock(
  "../../../src/pages/admin/shared/records/AdminRecordsMonthPicker.jsx",
  () => ({
    default: ({ options, value, onChange }) => (
      <select
        aria-label="Pending period"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    ),
  }),
);

async function renderQueue() {
  render(<FinancePendingQueue />);
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Pending Queue" }),
    ).toBeVisible(),
  );
}

function rowFor(name) {
  return screen.getByText(name).closest("tr");
}

describe("Pending Queue screen", () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.spyOn(globalThis.crypto, "randomUUID").mockReturnValue("test-entry-id");
    pendingMocks.entries = [
      {
        id: "due-1",
        name: "Vikramaditya Singhania",
        partyType: "Customer",
        pendingSince: "2026-11-12",
        details: "Balance rent",
        amount: 8500,
        status: "Pending",
      },
      {
        id: "due-2",
        name: "Logapriyan",
        partyType: "Customer",
        pendingSince: "2026-10-04",
        details: "Toll and fuel adjustment",
        amount: 4000,
        status: "Pending",
      },
      {
        id: "due-3",
        name: "Sathis Kumar (Owner)",
        partyType: "Owner",
        pendingSince: "2026-10-28",
        details: "EMI share reimbursement",
        amount: 10000,
        status: "Pending",
      },
      {
        id: "due-4",
        name: "Gopi (Owner)",
        partyType: "Owner",
        pendingSince: "2026-09-19",
        details: "Insurance renewal co-pay",
        amount: 4000,
        status: "Pending",
      },
      {
        id: "due-5",
        name: "Ananya Sundaram",
        partyType: "Customer",
        pendingSince: "2026-11-02",
        details: "Damage assessment balance",
        amount: 11000,
        status: "Pending",
      },
      {
        id: "due-6",
        name: "Arjun Mehta",
        partyType: "Customer",
        pendingSince: "2026-11-15",
        details: "Late return fee",
        amount: 5000,
        status: "Pending",
      },
      {
        id: "due-7",
        name: "Karthik Rajan",
        partyType: "Customer",
        pendingSince: "2026-08-10",
        details: "Security deposit top-up",
        amount: 6500,
        status: "Paid",
      },
    ];
    pendingMocks.listError = null;
    pendingMocks.createError = null;
    pendingMocks.paidError = null;
    pendingMocks.nextListPromise = null;
  });

  afterEach(() => {
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it("edits pending entries and confirms deletion, keeping paid entries read-only", async () => {
    await renderQueue();
    expect(
      screen.queryByRole("button", { name: "Edit Karthik Rajan" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Edit Logapriyan" }));
    expect(
      screen.getByRole("heading", { name: "Edit Pending Entry" }),
    ).toBeVisible();
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Updated name" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() => expect(screen.getByText("Updated name")).toBeVisible());
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Updated name" }),
    );
    expect(screen.getByRole("alertdialog")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Updated name")).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: "Delete Updated name" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Delete Entry" }));
    await waitFor(() => expect(screen.queryByText("Updated name")).toBeNull());
  });

  it("reports edit failures and leaves the entry available", async () => {
    await renderQueue();
    const update = vi
      .spyOn(pendingMocks, "update")
      .mockRejectedValueOnce(new Error("Edit failed"));
    fireEvent.click(screen.getByRole("button", { name: "Edit Logapriyan" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Changes" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("Edit failed"),
    );
    update.mockRestore();
  });

  it("reports deletion failures and keeps the entry available for retry", async () => {
    await renderQueue();
    const remove = vi
      .spyOn(pendingMocks, "remove")
      .mockRejectedValueOnce(new Error(""));
    fireEvent.click(screen.getByRole("button", { name: "Delete Logapriyan" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete Entry" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Could not delete this entry.",
      ),
    );
    expect(screen.getByRole("alertdialog")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Delete Entry" }));
    await waitFor(() => expect(screen.queryByText("Logapriyan")).toBeNull());
    remove.mockRestore();
  });

  it("shows pending totals and filters entries by type, status, and search", async () => {
    await renderQueue();

    expect(
      screen.getByRole("heading", { name: "Pending Queue" }),
    ).toBeVisible();
    expect(screen.getByText("Total Pending (All periods)")).toBeVisible();
    expect(screen.getByText("₹42,500")).toBeVisible();
    const paidCard = screen.getByText("Total Paid").parentElement;
    expect(paidCard).toHaveTextContent("₹6,500");
    expect(screen.getByRole("table", { name: "" })).toHaveAttribute(
      "id",
      "pending-dues-table",
    );
    expect(screen.queryByText(/REN-/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Owners (2)" }));
    await waitFor(() =>
      expect(screen.queryByText("Logapriyan")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Sathis Kumar (Owner)")).toBeVisible();
    expect(screen.getByText("Gopi (Owner)")).toBeVisible();
    expect(screen.queryByText("Logapriyan")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Customers (5)" }));
    await waitFor(() =>
      expect(
        screen.queryByText("Sathis Kumar (Owner)"),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Logapriyan")).toBeVisible();
    expect(screen.queryByText("Sathis Kumar (Owner)")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Pending (6)" }));
    await waitFor(() =>
      expect(screen.queryByText("Karthik Rajan")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Ananya Sundaram")).toBeVisible();
    expect(screen.queryByText("Karthik Rajan")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Paid (1)" }));
    await waitFor(() =>
      expect(screen.queryByText("Ananya Sundaram")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Karthik Rajan")).toBeVisible();
    expect(screen.queryByText("Ananya Sundaram")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "All (7)" }));
    await waitFor(() => expect(screen.getByText("Logapriyan")).toBeVisible());
    fireEvent.change(screen.getByRole("textbox", { name: /search by name/i }), {
      target: { value: "Balance rent" },
    });
    await waitFor(() =>
      expect(screen.queryByText("Logapriyan")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Vikramaditya Singhania")).toBeVisible();

    fireEvent.change(screen.getByRole("textbox", { name: /search by name/i }), {
      target: { value: "does-not-exist" },
    });
    await waitFor(() =>
      expect(screen.getByText("No matching records found.")).toBeVisible(),
    );
  });

  it("filters by month and paginates the filtered table", async () => {
    await renderQueue();

    fireEvent.change(screen.getByRole("combobox", { name: "Pending period" }), {
      target: { value: "2026-10" },
    });
    await waitFor(() =>
      expect(screen.queryByText("Ananya Sundaram")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Total Pending (2026)")).toBeVisible();
    expect(screen.getByText("Logapriyan")).toBeVisible();
    expect(screen.getByText("Sathis Kumar (Owner)")).toBeVisible();
    expect(screen.queryByText("Ananya Sundaram")).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("combobox", { name: "Pending period" }), {
      target: { value: "ALL" },
    });
    fireEvent.click(screen.getByRole("button", { name: "5" }));
    await waitFor(() => expect(screen.getByText("Page 1 of 2")).toBeVisible());
    expect(screen.getByText("Page 1 of 2")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Next page" }));
    await waitFor(() => expect(screen.getByText("Page 2 of 2")).toBeVisible());
    expect(screen.getByText("Karthik Rajan")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Previous page" }));
    fireEvent.click(screen.getByRole("button", { name: "Last page" }));
    await waitFor(() => expect(screen.getByText("Page 2 of 2")).toBeVisible());
    fireEvent.click(screen.getByRole("button", { name: "First page" }));
    await waitFor(() => expect(screen.getByText("Page 1 of 2")).toBeVisible());
  });

  it("marks a pending entry paid and updates the outstanding total", async () => {
    await renderQueue();
    const row = rowFor("Vikramaditya Singhania");

    fireEvent.click(within(row).getByRole("button", { name: /Mark as paid/i }));

    await waitFor(() => expect(within(row).getByText("Paid")).toBeVisible());
    expect(within(row).getByText("✓ Paid")).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Entry marked as paid.",
      ),
    );
    expect(
      screen.getAllByRole("button", { name: /Mark as paid/i }),
    ).toHaveLength(5);
  });

  it("rejects malicious pending entry details and fractional amounts", async () => {
    await renderQueue();
    fireEvent.click(screen.getByRole("button", { name: "Add Pending Entry" }));
    const dialog = screen.getByRole("dialog", { name: "Add Pending Entry" });
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "Test" },
    });
    fireEvent.change(within(dialog).getByLabelText("Comments / Details"), {
      target: { value: "<script>" },
    });
    fireEvent.change(within(dialog).getByLabelText("Amount (₹)"), {
      target: { value: "10" },
    });
    fireEvent.submit(dialog.querySelector("form"));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("HTML");
    fireEvent.change(within(dialog).getByLabelText("Comments / Details"), {
      target: { value: "Test charge" },
    });
    fireEvent.change(within(dialog).getByLabelText("Amount (₹)"), {
      target: { value: "10.5" },
    });
    fireEvent.submit(dialog.querySelector("form"));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("whole rupee");
  });
  it("adds an owner entry, supports changing date, and resets filters after save", async () => {
    await renderQueue();
    fireEvent.click(screen.getByRole("button", { name: "Owners (2)" }));
    fireEvent.change(screen.getByRole("textbox", { name: /search by name/i }), {
      target: { value: "nothing" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add Pending Entry" }));

    const dialog = screen.getByRole("dialog", { name: "Add Pending Entry" });
    expect(within(dialog).getByLabelText("Name")).toBeRequired();
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "  New Owner  " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Owner" }));
    fireEvent.change(within(dialog).getByLabelText("Amount (₹)"), {
      target: { value: "1250" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Choose pending since date" }),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Choose December 15, 2026" }),
    );
    fireEvent.change(within(dialog).getByLabelText("Comments / Details"), {
      target: { value: "  Reimbursement  " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Entry" }));

    await waitFor(() => expect(screen.getByText("New Owner")).toBeVisible());
    const newRow = rowFor("New Owner");
    expect(within(newRow).getByText("Owner")).toBeVisible();
    expect(within(newRow).getByText("₹1,250")).toBeVisible();
    expect(within(newRow).getByText("Reimbursement")).toBeVisible();
    expect(
      screen.queryByRole("dialog", { name: "Add Pending Entry" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "All (8)" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("textbox", { name: /search by name/i }),
    ).toHaveValue("");
  });

  it("closes the add-entry modal from its controls and backdrop only", async () => {
    await renderQueue();
    fireEvent.click(screen.getByRole("button", { name: "Add Pending Entry" }));
    let dialog = screen.getByRole("dialog", { name: "Add Pending Entry" });
    const backdrop = dialog.parentElement;

    fireEvent.mouseDown(dialog);
    expect(
      screen.getByRole("dialog", { name: "Add Pending Entry" }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Close pending entry form" }),
    );
    expect(
      screen.queryByRole("dialog", { name: "Add Pending Entry" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add Pending Entry" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.queryByRole("dialog", { name: "Add Pending Entry" }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add Pending Entry" }));
    dialog = screen.getByRole("dialog", { name: "Add Pending Entry" });
    fireEvent.mouseDown(dialog.parentElement);
    expect(
      screen.queryByRole("dialog", { name: "Add Pending Entry" }),
    ).not.toBeInTheDocument();
    expect(backdrop).not.toBeNull();
  });

  it("shows a useful load error and recovers from a paid-update failure", async () => {
    pendingMocks.listError = new Error("");
    render(<FinancePendingQueue />);
    expect(screen.getByText("Loading pending entries…")).toBeVisible();
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Could not load pending entries.",
      ),
    );
    pendingMocks.listError = null;
    cleanup();
    await renderQueue();
    pendingMocks.paidError = new Error("Payment update failed.");
    const row = rowFor("Vikramaditya Singhania");
    fireEvent.click(within(row).getByRole("button", { name: /Mark as paid/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Payment update failed.",
      ),
    );
    pendingMocks.paidError = new Error("");
    fireEvent.click(within(row).getByRole("button", { name: /Mark as paid/i }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Could not update this entry.",
      ),
    );
  });

  it("offers recovery after an uncertain create failure", async () => {
    await renderQueue();
    pendingMocks.createError = new Error("");
    fireEvent.click(screen.getByRole("button", { name: "Add Pending Entry" }));
    const dialog = screen.getByRole("dialog", { name: "Add Pending Entry" });
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "A Name" },
    });
    fireEvent.change(within(dialog).getByLabelText("Amount (₹)"), {
      target: { value: "50" },
    });
    fireEvent.change(within(dialog).getByLabelText("Comments / Details"), {
      target: { value: "Details" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save Entry" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Could not save this entry.",
      ),
    );
    expect(
      screen.getByRole("button", { name: "Retry original submission" }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Add Pending Entry" }));
    expect(
      screen.queryByRole("dialog", { name: "Add Pending Entry" }),
    ).not.toBeInTheDocument();
    pendingMocks.createError = null;
    fireEvent.click(
      screen.getByRole("button", { name: "Retry original submission" }),
    );
    await screen.findByText("Pending entry saved.");
  });

  it("ignores a rejected request after its filter request was aborted", async () => {
    let rejectRequest;
    pendingMocks.nextListPromise = new Promise((_, reject) => {
      rejectRequest = reject;
    });
    render(<FinancePendingQueue />);
    fireEvent.change(screen.getByRole("textbox", { name: /search by name/i }), {
      target: { value: "Sathis" },
    });
    await waitFor(() =>
      expect(screen.getByText("Sathis Kumar (Owner)")).toBeVisible(),
    );
    rejectRequest(new Error("Stale request error"));
    await Promise.resolve();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
vi.mock("../../../src/services/admin/records-mode.js", () => ({
  isLocalMockAdminRecords: () => true,
}));
it("closes entry and delete dialogs with Escape", async () => {
  render(<FinancePendingQueue />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Add Pending Entry" }),
  );
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Delete Logapriyan" }));
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("alertdialog")).toBeNull();
});

it("hides mutation actions for read-only finance staff", async () => {
  const content = structuredClone(localAdminContent.content);
  content.contextPreferences = { permissions: ["finance:read"] };
  render(
    <AdminContentContext.Provider value={content}>
      <FinancePendingQueue />
    </AdminContentContext.Provider>,
  );
  await screen.findByText("Karthik Rajan");
  expect(
    screen.queryByRole("button", { name: "Add Pending Entry" }),
  ).toBeNull();
});
it("keeps the entry dialog open while saving", async () => {
  let finish;
  vi.spyOn(pendingMocks, "create").mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await renderQueue();
  fireEvent.click(screen.getByRole("button", { name: "Add Pending Entry" }));
  const dialog = screen.getByRole("dialog");
  fireEvent.change(within(dialog).getByLabelText("Name"), {
    target: { value: "Owner Name" },
  });
  fireEvent.change(within(dialog).getByLabelText("Amount (₹)"), {
    target: { value: "50" },
  });
  fireEvent.change(within(dialog).getByLabelText("Comments / Details"), {
    target: { value: "Details" },
  });
  fireEvent.click(within(dialog).getByRole("button", { name: "Save Entry" }));
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  fireEvent.keyDown(document, { key: "Escape" });
  expect(dialog).toBeVisible();
  const { act } = await import("@testing-library/react");
  await act(async () => finish());
});

it("keeps delete confirmation open during deletion", async () => {
  let finish;
  vi.spyOn(pendingMocks, "remove").mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  await renderQueue();
  fireEvent.click(
    await screen.findByRole("button", { name: "Delete Logapriyan" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Delete Entry" }));
  await waitFor(() => expect(finish).toBeTypeOf("function"));
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.getByRole("alertdialog")).toBeVisible();
  const { act } = await import("@testing-library/react");
  await act(async () => finish());
});
