/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
export function isPlainText(value) {
  const candidate = value
    .normalize("NFKC")
    .replace(/%25/gi, "%")
    .replace(/%3c|&lt;|&#0*60;?|&#x0*3c;?/gi, "<")
    .replace(/%3e|&gt;|&#0*62;?|&#x0*3e;?/gi, ">");
  return (
    // eslint-disable-next-line no-control-regex -- Explicitly reject unsafe control characters.
    !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value) &&
    !/<\s*(?:\/?\s*[a-z][\w:-]*(?=[\s/>]|$)|[!?])/i.test(candidate)
  );
}

export function textError(value, label, max = 200, min = 0) {
  const text = String(value ?? "").trim();
  if (text.length < min || text.length > max)
    return label + " must contain " + min + "–" + max + " characters.";
  if (!isPlainText(text))
    return label + " cannot contain HTML tags or unsafe control characters.";
  return "";
}

export function safeHttpUrl(value) {
  if (typeof value !== "string" || value.length > 2048 || !URL.canParse(value))
    return false;
  const url = new URL(value);
  return (
    ["https:", "http:"].includes(url.protocol) && !url.username && !url.password
  );
}

export function safeAssetUrl(value) {
  return (
    safeHttpUrl(value) ||
    (typeof value === "string" && /^\/(?![/\\])[^\\\s<>]*$/.test(value))
  );
}

export function validatePayload(value, field = "Request") {
  if (typeof value === "string") return textError(value, field, 2048);
  if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      if (["__proto__", "prototype", "constructor"].includes(key))
        return "Unexpected request property.";
      const error = validatePayload(item, key);
      if (error) return error;
    }
  }
  return "";
}

export function settingsError(values) {
  const error = validatePayload(values);
  if (error) return error;
  const { business, billing, reservations } = values;
  for (const [value, label, max] of [
    [business?.company, "Company name", 200],
    [business?.tagline, "Tagline", 200],
    [business?.hub, "Location", 200],
  ]) {
    const issue = textError(value, label, max);
    if (issue) return issue;
  }
  if (
    business?.phone &&
    !/^(?:\+91[ -]?)?[6-9]\d{9}$/.test(business.phone.trim())
  )
    return "Enter a valid Indian contact phone number.";
  if (
    business?.email &&
    (business.email.length > 254 ||
      !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(business.email))
  )
    return "Enter a valid contact email address.";
  if (
    business?.gstin &&
    !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(
      business.gstin.trim(),
    )
  )
    return "Enter a valid GSTIN.";
  for (const prefix of [billing?.invoicePrefix, billing?.reservationPrefix]) {
    if (prefix && !/^[\p{L}\p{N}_-]{1,40}$/u.test(prefix.trim()))
      return "Prefixes may contain up to 40 letters, digits, hyphens or underscores.";
  }
  for (const deposit of [billing?.deposit, reservations?.deposit]) {
    if (
      deposit &&
      (!/^\d{1,10}$/.test(deposit.trim()) || Number(deposit) > 2_000_000_000)
    )
      return "Enter a valid whole rupee deposit.";
  }
  return "";
}

export function csvCell(value) {
  const text = String(value ?? "");
  const safe =
    /^[\s\uFEFF]*[=+\-@]/u.test(text.normalize("NFKC")) ||
    /^[\t\r\n]/.test(text)
      ? "'" + text
      : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}
export function wholeAmountError(value, label, max = 2_000_000_000) {
  if (value === "" || value == null) return "";
  return /^\d+$/.test(String(value)) && Number(value) <= max
    ? ""
    : label + " must be a whole number between 0 and " + max + ".";
}

export function rentalFormError(form, charges = []) {
  const error = validatePayload(form) || validatePayload(charges);
  if (error) return error;
  for (const [key, label, max] of [
    ["customerName", "Customer name", 160],
    ["governmentId", "Government ID", 80],
    ["pickupLocation", "Pickup location", 200],
    ["destination", "Destination", 200],
  ]) {
    const issue = textError(form[key], label, max);
    if (issue) return issue;
  }
  if (
    form.customerEmail &&
    (form.customerEmail.length > 254 ||
      !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(form.customerEmail.trim()))
  )
    return "Enter a valid customer email address.";
  for (const [key, value] of Object.entries(form)) {
    if (
      /^(dailyRate|extraHourRate|perKmRate|packageAmount|advancePaid|securityDeposit|returnPaid|tollCharges|fuelCharges|driverCharges|cleaningCharges|lateReturnCharges|damageCharges|discount)$/.test(
        key,
      )
    ) {
      const issue = wholeAmountError(value, key);
      if (issue) return issue;
    }
    if (
      /^(plannedDistance|includedDistance|odometerStart|odometerReturn)$/.test(
        key,
      )
    ) {
      const issue = wholeAmountError(
        value,
        key,
        key.startsWith("odometer") ? 10_000_000 : 1_000_000,
      );
      if (issue) return issue;
    }
  }
  if (
    form.gstRate &&
    (!Number.isFinite(Number(form.gstRate)) ||
      Number(form.gstRate) < 0 ||
      Number(form.gstRate) > 100)
  )
    return "GST rate must be between 0 and 100.";
  if (charges.length > 50) return "A maximum of 50 custom charges is allowed.";
  for (const charge of charges) {
    const issue =
      textError(charge.label, "Custom charge description", 200) ||
      wholeAmountError(charge.amount, "Custom charge");
    if (issue) return issue;
  }
  return "";
}

export function isCalendarDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}
