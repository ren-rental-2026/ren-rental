/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import reservationsFixture from "../../../src/data/admin/fixtures/reservation-details.json";
import invoicesFixture from "../../../src/data/admin/fixtures/invoices.json";
import customersFixture from "../../../src/data/admin/fixtures/customers.json";
import vehiclesFixture from "../../../src/data/admin/fixtures/vehicles.json";

const entities = {
  customers: customersFixture.customers,
  vehicles: vehiclesFixture.vehicles,
};

const customers = new Map(
  entities.customers.map((customer) => [customer.customerId, customer]),
);
const vehicles = new Map(
  entities.vehicles.map((vehicle) => [vehicle.vehicleId, vehicle]),
);
const reservationFixtures = new Map(
  reservationsFixture.reservations.map((reservation) => [
    reservation.reservationId,
    reservation,
  ]),
);

function toApiReservation(record) {
  const vehicle = vehicles.get(record.vehicleId);
  const activeInvoice =
    record.activeInvoice !== undefined
      ? record.activeInvoice
      : (() => {
          const invoice = invoicesFixture.invoices.find(
            (item) =>
              item.reservationId === record.reservationId &&
              item.status !== "VOID",
          );
          return invoice
            ? {
                id: `db-${invoice.invoiceId}`,
                reference: invoice.invoiceId,
                status: invoice.status,
              }
            : null;
        })();
  return {
    id: `db-${record.reservationId}`,
    reference: record.reservationId,
    displayReference: record.reservationId,
    intakeRequestId: record.intakeRequestId,
    customerId: record.customerId,
    vehicleId: record.vehicleId,
    vehicleName: vehicle
      ? [vehicle.make, vehicle.model, vehicle.variant, `(${vehicle.modelYear})`]
          .filter(Boolean)
          .join(" ")
      : undefined,
    vehicleRegistrationNumber: vehicle?.registrationNumber,
    customerSnapshot: {
      fullName: customers.get(record.customerId)?.fullName,
      phoneNumber: customers.get(record.customerId)?.phoneNumber,
      email: customers.get(record.customerId)?.email,
      governmentId: record.driver.governmentId,
      emergencyPhone: record.driver.emergencyContact,
    },
    status: record.status,
    activeInvoice,
    createdBy: record.createdBy,
    referredBy: record.referredBy,
    takenBy: record.takenBy,
    selfDrive: record.selfDrive,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    dispatchChecks: record.dispatchChecks,
    pickupAt: record.pickupAt,
    returnAt: record.returnAt,
    pickupLocation: record.itinerary.pickupLocation,
    destination: record.itinerary.destination,
    terrain: record.itinerary.terrain,
    plannedDistanceKm: record.itinerary.plannedDistanceKm,
    billingScheme: record.pricing.billingScheme.toUpperCase(),
    currency: record.pricing.currency,
    dailyRateRupees: record.pricing.dailyRateInRupees || 0,
    extraHourRateRupees: record.pricing.extraHourRateInRupees || 0,
    perKmRateRupees: record.pricing.perKmRateInRupees || 0,
    packageAmountRupees: record.pricing.packageAmountInRupees || 0,
    totalAmountRupees: record.pricing.totalAmountInRupees,
    advancePaidRupees: record.payment.advancePaidInRupees,
    securityDepositRupees: record.payment.securityDepositInRupees,
    paymentMethod: record.payment.method.toUpperCase(),
    paymentCollection: record.payment.collectionPlan,
    cancellationReason: record.cancellationReason,
    customer: {
      id: record.customerId,
      ...customers.get(record.customerId),
      governmentId: record.driver.governmentId,
      emergencyPhone: record.driver.emergencyContact,
    },
    vehicle: { id: record.vehicleId, ...vehicle },
  };
}

function toApiInvoice(record) {
  const relatedReservation = reservationFixtures.get(record.reservationId);
  const reservation = toApiReservation(relatedReservation);

  return {
    id: `db-${record.invoiceId}`,
    reference: record.invoiceId,
    reservationId: reservation.id,
    status: record.status,
    issuedAt: record.issuedAt,
    dueAt: record.dueAt,
    currency: record.currency,
    totalRupees: record.totalAmountInRupees,
    subtotalRupees: record.subtotalInRupees,
    taxRupees: record.taxAmountInRupees,
    discountRupees: record.discountAmountInRupees,
    reservation,
    lineItems: record.lineItems.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitAmountRupees: item.unitAmountInRupees ?? item.amountInRupees,
    })),
    payments:
      record.status === "PAID"
        ? [{ amountRupees: record.totalAmountInRupees }]
        : [],
  };
}

export function createAdminRecordsResponse(
  url,
  {
    reservations = reservationsFixture.reservations,
    invoices = invoicesFixture.invoices,
  } = {},
) {
  const pathname = new URL(String(url), "http://localhost").pathname;
  const reservationId = pathname.match(/\/reservations\/([^/]+)$/)?.[1];
  const records = pathname.endsWith("/invoices/reservation-options")
    ? reservations
        .filter((item) => item.status === "COMPLETED")
        .map(toApiReservation)
    : pathname.endsWith("/invoices")
      ? invoices.map(toApiInvoice)
      : reservationId
        ? toApiReservation(
            reservations.find(
              (reservation) =>
                reservation.reservationId ===
                  decodeURIComponent(reservationId) ||
                `db-${reservation.reservationId}` ===
                  decodeURIComponent(reservationId),
            ),
          )
        : reservations.map(toApiReservation);
  const query = new URL(String(url), "http://localhost").searchParams;
  const localMonth = (value) => [
    String(new Date(value).getUTCFullYear()),
    String(new Date(value).getUTCMonth() + 1).padStart(2, "0"),
  ];
  const pageSize = Number(query.get("pageSize")) || 100;
  const page = Number(query.get("page")) || 1;
  let filtered = records;
  if (Array.isArray(records) && query.has("history")) {
    const status = query.get("status");
    const search = (query.get("search") || "").toLowerCase();
    const year = query.get("year");
    const month = query.get("month");
    filtered = records.filter(
      (r) =>
        (!status || r.status === status) &&
        (!query.has("excludeVoid") || r.status !== "VOID") &&
        (!search || JSON.stringify(r).toLowerCase().includes(search)) &&
        (!year ||
          Number(localMonth(r.issuedAt || r.pickupAt || r.createdAt)[0]) ===
            Number(year)) &&
        (!month ||
          Number(localMonth(r.issuedAt || r.pickupAt || r.createdAt)[1]) ===
            Number(month)),
    );
    if (query.get("sort")) {
      const field = query.get("sort");
      const direction = query.get("order") === "asc" ? 1 : -1;
      filtered = [...filtered].sort(
        (a, b) =>
          direction *
          (field === "totalAmountRupees"
            ? (a.totalAmountRupees || a.totalRupees || 0) -
              (b.totalAmountRupees || b.totalRupees || 0)
            : String(a.pickupAt).localeCompare(String(b.pickupAt))),
      );
    }
  }
  const counts = Array.isArray(records)
    ? records.reduce((out, r) => {
        out[r.status] = (out[r.status] || 0) + 1;
        return out;
      }, {})
    : {};
  const total = Array.isArray(filtered) ? filtered.length : 1;
  return {
    ok: true,
    status: 200,
    json: async () => ({
      data: Array.isArray(filtered)
        ? filtered.slice((page - 1) * pageSize, page * pageSize)
        : filtered,
      ...(pathname.endsWith("/reservations") &&
        Array.isArray(records) && {
          summary: (() => {
            const confirmed = records.filter((r) => r.status === "CONFIRMED");
            return {
              totalCount: records.length,
              vehicleCount: new Set(confirmed.map((r) => r.vehicleId)).size,
              confirmedCount: confirmed.length,
              depositsHeldInRupees: confirmed.reduce(
                (sum, r) => sum + (r.securityDepositRupees || 0),
                0,
              ),
              pickupLocations: [
                ...new Set(
                  confirmed.map((r) => r.pickupLocation).filter(Boolean),
                ),
              ],
            };
          })(),
        }),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
      history: {
        months: Array.isArray(records)
          ? [
              ...new Set(
                records
                  .map((r) =>
                    localMonth(r.issuedAt || r.pickupAt || r.createdAt).join(
                      "-",
                    ),
                  )
                  .filter(Boolean),
              ),
            ]
          : [],
        counts,
        stats: {},
      },
    }),
  };
}
