/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import customersFixture from "../../../src/data/admin/fixtures/customers.json";
import vehiclesFixture from "../../../src/data/admin/fixtures/vehicles.json";

const entities = {
  get customers() {
    return customersFixture.customers;
  },
  get vehicles() {
    return vehiclesFixture.vehicles;
  },
};

const RESERVATION_STATUSES = new Set(["CONFIRMED", "COMPLETED", "CANCELLED"]);
const INVOICE_STATUSES = new Set(["PAID", "PENDING", "OVERDUE"]);
const ISO_UTC_TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

function fail(path, message) {
  throw new Error(`Invalid data at ${path}: ${message}`);
}

function objectValue(value, path) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(path, "expected an object");
  }
  return value;
}

function stringValue(value, path) {
  if (typeof value !== "string" || value.trim() === "") {
    fail(path, "expected a non-empty string");
  }
  return value;
}

function integerValue(value, path) {
  if (!Number.isInteger(value) || value < 0) {
    fail(path, "expected a non-negative integer");
  }
  return value;
}

function enumValue(value, allowedValues, path) {
  if (!allowedValues.has(value)) {
    fail(path, `unsupported value ${JSON.stringify(value)}`);
  }
}

function uniqueValues(records, key, path) {
  const seen = new Set();
  records.forEach((record, index) => {
    const value = stringValue(record?.[key], `${path}[${index}].${key}`);
    if (seen.has(value))
      fail(`${path}[${index}].${key}`, `duplicate value ${value}`);
    seen.add(value);
  });
}

function utcTimestampValue(value, path) {
  stringValue(value, path);
  if (
    !ISO_UTC_TIMESTAMP.test(value) ||
    Number.isNaN(Date.parse(value)) ||
    new Date(value).toISOString() !== value
  ) {
    fail(path, "expected a valid UTC timestamp ending in Z");
  }
}

function validateEntities() {
  objectValue(entities, "entities");
  if (customersFixture.schemaVersion !== 1)
    fail("customers.schemaVersion", "unsupported schema version");
  if (vehiclesFixture.schemaVersion !== 1)
    fail("vehicles.schemaVersion", "unsupported schema version");
  if (!Array.isArray(entities.customers))
    fail("entities.customers", "expected an array");
  if (!Array.isArray(entities.vehicles))
    fail("entities.vehicles", "expected an array");
  uniqueValues(entities.customers, "customerId", "entities.customers");
  uniqueValues(entities.vehicles, "vehicleId", "entities.vehicles");

  for (const [index, customer] of entities.customers.entries()) {
    objectValue(customer, `entities.customers[${index}]`);
    stringValue(customer.customerId, `entities.customers[${index}].customerId`);
    stringValue(customer.fullName, `entities.customers[${index}].fullName`);
    stringValue(
      customer.phoneNumber,
      `entities.customers[${index}].phoneNumber`,
    );
    stringValue(customer.email, `entities.customers[${index}].email`);
  }

  for (const [index, vehicle] of entities.vehicles.entries()) {
    objectValue(vehicle, `entities.vehicles[${index}]`);
    stringValue(vehicle.vehicleId, `entities.vehicles[${index}].vehicleId`);
    stringValue(vehicle.make, `entities.vehicles[${index}].make`);
    stringValue(vehicle.model, `entities.vehicles[${index}].model`);
    stringValue(
      vehicle.registrationNumber,
      `entities.vehicles[${index}].registrationNumber`,
    );
    integerValue(
      vehicle.seatingCapacity,
      `entities.vehicles[${index}].seatingCapacity`,
    );
  }
}

function validateMoney(amountInRupees, currency, path) {
  integerValue(amountInRupees, `${path}.amountInRupees`);
  if (currency !== "INR") fail(`${path}.currency`, "expected INR");
}

function validateReservation(reservation, index, customerIds, vehicleIds) {
  const path = `reservations[${index}]`;
  objectValue(reservation, path);
  stringValue(reservation.reservationId, `${path}.reservationId`);
  enumValue(reservation.status, RESERVATION_STATUSES, `${path}.status`);
  stringValue(reservation.customerId, `${path}.customerId`);
  stringValue(reservation.vehicleId, `${path}.vehicleId`);
  if (!customerIds.has(reservation.customerId))
    fail(`${path}.customerId`, "does not reference a known customer");
  if (!vehicleIds.has(reservation.vehicleId))
    fail(`${path}.vehicleId`, "does not reference a known vehicle");
  utcTimestampValue(reservation.pickupAt, `${path}.pickupAt`);
  utcTimestampValue(reservation.returnAt, `${path}.returnAt`);
  if (Date.parse(reservation.returnAt) <= Date.parse(reservation.pickupAt)) {
    fail(`${path}.returnAt`, "must be after pickupAt");
  }

  const pricing = objectValue(reservation.pricing, `${path}.pricing`);
  validateMoney(
    pricing.totalAmountInRupees,
    pricing.currency,
    `${path}.pricing`,
  );

  const itinerary = objectValue(reservation.itinerary, `${path}.itinerary`);
  stringValue(itinerary.pickupLocation, `${path}.itinerary.pickupLocation`);
  stringValue(itinerary.destination, `${path}.itinerary.destination`);
  stringValue(itinerary.terrain, `${path}.itinerary.terrain`);
  integerValue(
    itinerary.plannedDistanceKm,
    `${path}.itinerary.plannedDistanceKm`,
  );

  const driver = objectValue(reservation.driver, `${path}.driver`);
  stringValue(driver.governmentId, `${path}.driver.governmentId`);
  stringValue(driver.emergencyContact, `${path}.driver.emergencyContact`);

  const payment = objectValue(reservation.payment, `${path}.payment`);
  enumValue(payment.method, new Set(["cash", "upi"]), `${path}.payment.method`);
  validateMoney(
    payment.advancePaidInRupees,
    pricing.currency,
    `${path}.payment.advancePaid`,
  );
  validateMoney(
    payment.securityDepositInRupees,
    pricing.currency,
    `${path}.payment.securityDeposit`,
  );
  validateMoney(
    payment.balanceDueInRupees,
    pricing.currency,
    `${path}.payment.balanceDue`,
  );
  if (
    payment.advancePaidInRupees + payment.balanceDueInRupees !==
    pricing.totalAmountInRupees
  ) {
    fail(
      `${path}.payment`,
      "advance paid plus balance due must equal the rental total",
    );
  }

  const operations = objectValue(reservation.operations, `${path}.operations`);
  integerValue(
    operations.fuelLevelPercent,
    `${path}.operations.fuelLevelPercent`,
  );
  if (operations.fuelLevelPercent > 100)
    fail(`${path}.operations.fuelLevelPercent`, "cannot exceed 100");
}

function validateInvoice(invoice, index, customerIds) {
  const path = `invoices[${index}]`;
  objectValue(invoice, path);
  stringValue(invoice.invoiceId, `${path}.invoiceId`);
  stringValue(invoice.reservationId, `${path}.reservationId`);
  stringValue(invoice.customerId, `${path}.customerId`);
  if (!customerIds.has(invoice.customerId))
    fail(`${path}.customerId`, "does not reference a known customer");
  enumValue(invoice.status, INVOICE_STATUSES, `${path}.status`);
  utcTimestampValue(invoice.issuedAt, `${path}.issuedAt`);
  utcTimestampValue(invoice.dueAt, `${path}.dueAt`);
  validateMoney(invoice.totalAmountInRupees, invoice.currency, path);
  if (!Array.isArray(invoice.lineItems) || invoice.lineItems.length === 0)
    fail(`${path}.lineItems`, "expected at least one item");
  let lineTotal = 0;
  invoice.lineItems.forEach((item, itemIndex) => {
    const itemPath = `${path}.lineItems[${itemIndex}]`;
    objectValue(item, itemPath);
    stringValue(item.description, `${itemPath}.description`);
    integerValue(item.quantity, `${itemPath}.quantity`);
    if (item.quantity === 0)
      fail(`${itemPath}.quantity`, "must be greater than zero");
    integerValue(item.unitAmountInRupees, `${itemPath}.unitAmountInRupees`);
    integerValue(item.amountInRupees, `${itemPath}.amountInRupees`);
    if (item.quantity * item.unitAmountInRupees !== item.amountInRupees)
      fail(itemPath, "item amount does not match quantity and unit amount");
    lineTotal += item.amountInRupees;
  });
  integerValue(invoice.subtotalInRupees, `${path}.subtotalInRupees`);
  integerValue(invoice.taxAmountInRupees, `${path}.taxAmountInRupees`);
  integerValue(
    invoice.discountAmountInRupees,
    `${path}.discountAmountInRupees`,
  );
  if (
    lineTotal !== invoice.subtotalInRupees ||
    lineTotal + invoice.taxAmountInRupees - invoice.discountAmountInRupees !==
      invoice.totalAmountInRupees
  )
    fail(path, "invoice totals do not reconcile");
}

export function validateReservationsPayload(payload) {
  validateEntities();
  objectValue(payload, "reservations payload");
  if (payload.schemaVersion !== 1)
    fail("reservations schemaVersion", "unsupported schema version");
  if (!Array.isArray(payload.reservations))
    fail("reservations", "expected an array");
  uniqueValues(payload.reservations, "reservationId", "reservations");
  const customerIds = new Set(
    entities.customers.map((customer) => customer.customerId),
  );
  const vehicleIds = new Set(
    entities.vehicles.map((vehicle) => vehicle.vehicleId),
  );
  payload.reservations.forEach((reservation, index) =>
    validateReservation(reservation, index, customerIds, vehicleIds),
  );
  return payload;
}

export function validateBillingPayload(payload, relatedReservations) {
  validateEntities();
  objectValue(payload, "billing payload");
  if (payload.schemaVersion !== 1)
    fail("billing schemaVersion", "unsupported schema version");
  if (!Array.isArray(payload.invoices)) fail("invoices", "expected an array");
  uniqueValues(payload.invoices, "invoiceId", "invoices");
  const customerIds = new Set(
    entities.customers.map((customer) => customer.customerId),
  );
  payload.invoices.forEach((invoice, index) =>
    validateInvoice(invoice, index, customerIds),
  );
  if (relatedReservations) {
    objectValue(relatedReservations, "reservations payload");
    if (!Array.isArray(relatedReservations.reservations))
      fail("reservations", "expected an array");
    const reservationById = new Map(
      relatedReservations.reservations.map((row) => [row.reservationId, row]),
    );
    payload.invoices.forEach((invoice, index) => {
      const reservation = reservationById.get(invoice.reservationId);
      if (!reservation)
        fail(
          `invoices[${index}].reservationId`,
          "does not reference a known reservation",
        );
      if (reservation.customerId !== invoice.customerId)
        fail(
          `invoices[${index}].customerId`,
          "does not match the linked reservation customer",
        );
    });
  }
  return payload;
}

export function validateFinancePayload(payload) {
  objectValue(payload, "finance payload");
  if (payload.schemaVersion !== 1)
    fail("finance schemaVersion", "unsupported schema version");
  objectValue(payload.account, "finance.account");
  stringValue(payload.defaultMonth, "finance.defaultMonth");
  stringValue(payload.defaultTransactionDate, "finance.defaultTransactionDate");
  if (!Array.isArray(payload.months))
    fail("finance.months", "expected an array");
  if (!Array.isArray(payload.transactions))
    fail("finance.transactions", "expected an array");
  return payload;
}
