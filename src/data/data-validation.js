import entities from "./entities.json";

const RESERVATION_STATUSES = new Set([
  "ACTIVE",
  "CONFIRMED",
  "COMPLETED",
  "CANCELLED",
]);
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

function utcTimestampValue(value, path) {
  stringValue(value, path);
  if (!ISO_UTC_TIMESTAMP.test(value) || Number.isNaN(Date.parse(value))) {
    fail(path, "expected a valid UTC timestamp ending in Z");
  }
}

function validateEntities() {
  objectValue(entities, "entities");
  if (!Array.isArray(entities.customers))
    fail("entities.customers", "expected an array");
  if (!Array.isArray(entities.vehicles))
    fail("entities.vehicles", "expected an array");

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

function validateMoney(amountInPaise, currency, path) {
  integerValue(amountInPaise, `${path}.amountInPaise`);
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
    pricing.totalAmountInPaise,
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
  stringValue(payment.mode, `${path}.payment.mode`);
  validateMoney(
    payment.advancePaidInPaise,
    pricing.currency,
    `${path}.payment.advancePaid`,
  );
  validateMoney(
    payment.securityDepositInPaise,
    pricing.currency,
    `${path}.payment.securityDeposit`,
  );
  validateMoney(
    payment.balanceDueInPaise,
    pricing.currency,
    `${path}.payment.balanceDue`,
  );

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
  validateMoney(invoice.totalAmountInPaise, invoice.currency, path);
}

export function validateReservationsPayload(payload) {
  validateEntities();
  objectValue(payload, "reservations payload");
  if (!Array.isArray(payload.reservations))
    fail("reservations", "expected an array");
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

export function validateBillingPayload(payload) {
  validateEntities();
  objectValue(payload, "billing payload");
  if (!Array.isArray(payload.invoices)) fail("invoices", "expected an array");
  const customerIds = new Set(
    entities.customers.map((customer) => customer.customerId),
  );
  payload.invoices.forEach((invoice, index) =>
    validateInvoice(invoice, index, customerIds),
  );
  return payload;
}
