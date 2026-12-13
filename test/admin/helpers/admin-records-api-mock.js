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
  const records = pathname.endsWith("/invoices")
    ? invoices.map(toApiInvoice)
    : reservationId
      ? toApiReservation(
          reservations.find(
            (reservation) =>
              reservation.reservationId === decodeURIComponent(reservationId) ||
              `db-${reservation.reservationId}` ===
                decodeURIComponent(reservationId),
          ),
        )
      : reservations.map(toApiReservation);
  const pageSize = 100;

  return {
    ok: true,
    status: 200,
    json: async () => ({
      data: records,
      pagination: {
        page: 1,
        pageSize,
        total: records.length,
        totalPages: Math.ceil(records.length / pageSize),
      },
    }),
  };
}
