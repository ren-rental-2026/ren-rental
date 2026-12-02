import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import usePdfTitle from "../admin/usePdfTitle";
import ReservationGreeting from "./ReservationGreeting";
import billingContent from "../../data/billing-content.json";
import reservationContent from "../../data/reservation-content.json";
import { paymentMethodLabel } from "../../data/payment-methods";
import allReservationData from "../../data/all-reservation-data.json";
import entities from "../../data/entities.json";
import {
  formatSelectedDate,
  toDateString,
  toIndiaFormDateTime,
  toIndiaTimestamp,
} from "../../components/calendarDateUtils";
import {
  DateTimeField,
  Field,
  InvoiceCard,
  InvoiceField,
  InvoiceRow,
  InvoiceSectionTitle,
  MoneyField,
  SectionCard,
  SectionHeader,
  SummaryRow,
} from "../admin/admin-form-components";
import {
  formatMoney,
  formatSelectedTime,
  toAmount,
} from "../admin/admin-form-utils";

const { content: billingConfig } = billingContent;
const { billingSchemes } = billingConfig;
const {
  vehicle: defaultVehicle,
  reservation: reservationConfig,
  pricing: defaultRates,
  terrainProfiles,
  paymentModes,
  dispatchChecks: reservationDispatchChecks,
} = reservationContent.content;
const reservationIdPrefix = reservationConfig.referencePrefix;
const customersById = new Map(
  entities.customers.map((customer) => [customer.customerId, customer]),
);
const vehiclesById = new Map(
  entities.vehicles.map((vehicle) => [vehicle.vehicleId, vehicle]),
);

function createReservationId() {
  const suffix = crypto
    .randomUUID()
    .replace(/-/g, "")
    .slice(0, 8)
    .toUpperCase();
  return `${reservationIdPrefix}-${new Date().getFullYear()}-${suffix}`;
}

const INITIAL_RESERVATION_FORM = {
  customerName: "",
  customerPhone: "",
  governmentId: "",
  emergencyContact: "",
  customerEmail: "",
  pickupDate: "",
  pickupTime: "",
  returnDate: "",
  returnTime: "",
  pickupLocation: "",
  destination: "",
  terrain: "highway",
  vehicleName: defaultVehicle.name,
  vehicleRegistration: defaultVehicle.registrationNumber,
  billingScheme: "day",
  dailyRate: defaultRates.dailyRate ?? "",
  extraHourRate: defaultRates.extraHourRate ?? "",
  plannedDistance: "",
  perKmRate: defaultRates.perKmRate ?? "",
  packageAmount: "",
  advancePaid: "",
  securityDeposit: "",
  paymentMode: "",
  reservationId: "",
};

function toRupeeInput(amountInRupees) {
  return amountInRupees == null ? "" : String(amountInRupees);
}

function displayVehicleName(vehicle) {
  return [
    vehicle.make,
    vehicle.model,
    vehicle.variant,
    `(${vehicle.modelYear})`,
  ]
    .filter(Boolean)
    .join(" ");
}

function reservationToForm(reservation) {
  const customer = customersById.get(reservation.customerId);
  const vehicle = vehiclesById.get(reservation.vehicleId);
  const pickup = toIndiaFormDateTime(reservation.pickupAt);
  const returnTrip = toIndiaFormDateTime(reservation.returnAt);

  return {
    ...INITIAL_RESERVATION_FORM,
    customerName: customer?.fullName || "",
    customerPhone: customer?.phoneNumber?.replace(/\D/g, "").slice(-10) || "",
    customerEmail: customer?.email || "",
    governmentId: reservation.driver?.governmentId || "",
    emergencyContact: reservation.driver?.emergencyContact || "",
    pickupDate: pickup.date,
    pickupTime: pickup.time,
    returnDate: returnTrip.date,
    returnTime: returnTrip.time,
    pickupLocation: reservation.itinerary?.pickupLocation || "",
    destination: reservation.itinerary?.destination || "",
    terrain: reservation.itinerary?.terrain || "highway",
    vehicleName: vehicle ? displayVehicleName(vehicle) : defaultVehicle.name,
    vehicleRegistration:
      vehicle?.registrationNumber || defaultVehicle.registrationNumber,
    billingScheme: reservation.pricing?.billingScheme || "day",
    perKmRate: toRupeeInput(reservation.pricing?.perKmRateInRupees),
    plannedDistance: String(reservation.itinerary?.plannedDistanceKm || ""),
    packageAmount: toRupeeInput(reservation.pricing?.packageAmountInRupees),
    advancePaid: toRupeeInput(reservation.payment?.advancePaidInRupees),
    securityDeposit: toRupeeInput(reservation.payment?.securityDepositInRupees),
    paymentMode: reservation.payment?.method || "",
    reservationId: reservation.reservationId,
  };
}

function getSavedReservation(reservationId) {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem("ren-rental-reservations") || "[]",
    );
    return Array.isArray(saved)
      ? saved.find((item) => item.reservationId === reservationId)
      : null;
  } catch {
    return null;
  }
}

function getInitialReservationForm(reservationId) {
  if (!reservationId) return { ...INITIAL_RESERVATION_FORM };

  const savedReservation = getSavedReservation(reservationId);
  if (savedReservation)
    return { ...INITIAL_RESERVATION_FORM, ...savedReservation };

  const reservation = allReservationData.reservations.find(
    (item) => item.reservationId === reservationId,
  );
  return reservation
    ? reservationToForm(reservation)
    : { ...INITIAL_RESERVATION_FORM };
}

export default function Reservations({ onNavigate, reservationId }) {
  const isEditMode = Boolean(reservationId);
  const [form, setForm] = useState(() =>
    getInitialReservationForm(reservationId),
  );
  const [dispatchChecks, setDispatchChecks] = useState([]);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [confirmedSnapshot, setConfirmedSnapshot] = useState(null);
  const [printAfterPreview, setPrintAfterPreview] = useState(false);
  const [pdfMode, setPdfMode] = useState(false);
  usePdfTitle(isPreviewOpen, "Rental Booking Confirmation", form.pickupDate);
  const today = toDateString(new Date());
  const [notice, setNotice] = useState("");
  const [vehicleEditOpen, setVehicleEditOpen] = useState(false);
  const [paymentMenuOpen, setPaymentMenuOpen] = useState(false);
  const paymentMenuRef = useRef(null);

  const requiredFields = [
    form.customerName.trim(),
    /^\d{10}$/.test(form.customerPhone),
    form.pickupLocation.trim(),
    form.destination.trim(),
    form.pickupDate,
    form.pickupTime,
    form.returnDate,
    form.returnTime,
  ];
  const missingRequiredFields = requiredFields.filter((value) => !value).length;

  useEffect(() => {
    if (!paymentMenuOpen) return undefined;

    const closePaymentMenu = (event) => {
      if (!paymentMenuRef.current?.contains(event.target)) {
        setPaymentMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", closePaymentMenu);
    return () => document.removeEventListener("mousedown", closePaymentMenu);
  }, [paymentMenuOpen]);

  const duration = useMemo(() => {
    if (
      !form.pickupDate ||
      !form.pickupTime ||
      !form.returnDate ||
      !form.returnTime
    ) {
      return { totalHours: 0, days: 0, extraHours: 0, valid: false };
    }

    const start = new Date(toIndiaTimestamp(form.pickupDate, form.pickupTime));
    const end = new Date(toIndiaTimestamp(form.returnDate, form.returnTime));
    const hours = (end.getTime() - start.getTime()) / 3_600_000;

    if (!Number.isFinite(hours) || hours <= 0) {
      return { totalHours: 0, days: 0, extraHours: 0, valid: false };
    }

    const totalHours = Math.ceil(hours);
    return {
      totalHours,
      days: Math.floor(totalHours / 24),
      extraHours: totalHours % 24,
      valid: true,
    };
  }, [form.pickupDate, form.pickupTime, form.returnDate, form.returnTime]);

  const totals = useMemo(() => {
    const baseRental =
      form.billingScheme === "package"
        ? toAmount(form.packageAmount)
        : form.billingScheme === "km"
          ? toAmount(form.plannedDistance) * toAmount(form.perKmRate)
          : duration.days * toAmount(form.dailyRate) +
            duration.extraHours * toAmount(form.extraHourRate);
    const terrain = terrainProfiles.find(
      (profile) => profile.id === form.terrain,
    );
    const terrainSurcharge = terrain?.surchargeAmount ?? 0;
    const securityDeposit = toAmount(form.securityDeposit);
    const subtotal = baseRental + terrainSurcharge + securityDeposit;
    const grossTotal = subtotal;
    const advancePaid = toAmount(form.advancePaid);

    return {
      baseRental,
      terrainSurcharge,
      securityDeposit,
      subtotal,
      grossTotal,
      advancePaid,
      balanceDue: Math.max(0, grossTotal - advancePaid),
    };
  }, [duration, form]);

  const selectedTerrain = terrainProfiles.find(
    (profile) => profile.id === form.terrain,
  );

  useEffect(() => {
    if (!isPreviewOpen) return undefined;

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
    };
  }, [isPreviewOpen]);

  useEffect(() => {
    if (!isPreviewOpen || !printAfterPreview) return undefined;

    const printTimeout = window.setTimeout(() => {
      window.print();
      setPrintAfterPreview(false);
    }, 0);

    return () => window.clearTimeout(printTimeout);
  }, [isPreviewOpen, printAfterPreview]);

  const updateField = (event) => {
    const { name, value } = event.target;
    const nextValue =
      name === "customerPhone" ? value.replace(/\D/g, "").slice(0, 10) : value;
    setForm((current) => ({ ...current, [name]: nextValue }));
    setNotice("");
  };

  const updateDate = (field, value) => {
    if (value && value < toDateString(new Date())) {
      setNotice("Reservations must use today or a future date.");
      return;
    }
    setForm((current) => {
      const next = { ...current, [field]: value };
      if (
        field === "pickupDate" &&
        next.returnDate &&
        next.returnDate < value
      ) {
        next.returnDate = "";
      }
      return next;
    });
    setNotice("");
  };

  const updateTime = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setNotice("");
  };

  const toggleDispatchCheck = (check) => {
    setDispatchChecks((current) =>
      current.includes(check)
        ? current.filter((item) => item !== check)
        : [...current, check],
    );
  };

  const resetForm = () => {
    setForm({
      ...INITIAL_RESERVATION_FORM,
    });
    setDispatchChecks([]);
    setNotice("");
    setVehicleEditOpen(false);
  };

  const saveDraft = () => {
    const updatedForm = form.reservationId
      ? form
      : { ...form, reservationId: createReservationId() };
    if (updatedForm !== form) setForm(updatedForm);
    try {
      window.localStorage.setItem(
        "ren-rental-reservation-draft",
        JSON.stringify({ form: updatedForm, dispatchChecks }),
      );
      setNotice("Reservation draft saved on this device.");
    } catch {
      setNotice(
        "Could not save the draft in this browser. Check available storage.",
      );
    }
  };

  const openPreview = () => {
    if (!form.reservationId) {
      const reservationId = createReservationId();
      setForm((current) =>
        current.reservationId ? current : { ...current, reservationId },
      );
    }
    setPrintAfterPreview(false);
    setIsPreviewOpen(true);
  };

  const createReservation = (event) => {
    event.preventDefault();
    if (form.pickupDate && form.pickupDate < toDateString(new Date())) {
      setNotice(
        "Pickup date cannot be in the past. Choose today or a future date.",
      );
      return;
    }
    if (!duration.valid) {
      setNotice("Choose a valid pickup and return date and time first.");
      return;
    }

    const reservationForm = form.reservationId
      ? form
      : { ...form, reservationId: createReservationId() };
    if (reservationForm !== form) setForm(reservationForm);

    let storedReservations;
    try {
      storedReservations = JSON.parse(
        window.localStorage.getItem("ren-rental-reservations") || "[]",
      );
      if (!Array.isArray(storedReservations)) storedReservations = [];
      const existingIndex = storedReservations.findIndex(
        (reservation) =>
          reservation.reservationId === reservationForm.reservationId,
      );
      const savedReservation = {
        ...reservationForm,
        pickupAt: toIndiaTimestamp(
          reservationForm.pickupDate,
          reservationForm.pickupTime,
        ),
        returnAt: toIndiaTimestamp(
          reservationForm.returnDate,
          reservationForm.returnTime,
        ),
        dispatchChecks,
        totals,
        createdAt:
          existingIndex >= 0
            ? storedReservations[existingIndex].createdAt
            : new Date().toISOString(),
      };
      if (existingIndex >= 0) {
        storedReservations[existingIndex] = savedReservation;
      } else {
        storedReservations.push(savedReservation);
      }
      window.localStorage.setItem(
        "ren-rental-reservations",
        JSON.stringify(storedReservations),
      );
    } catch {
      setNotice(
        "Could not save this reservation in the browser. Check available storage.",
      );
      return;
    }
    if (isEditMode) {
      onNavigate?.("/admin/all-reservations");
      return;
    }

    setNotice("Reservation saved on this device. The trip pass is ready.");
    setConfirmedSnapshot(JSON.stringify(reservationForm));
    setPrintAfterPreview(true);
    setIsPreviewOpen(true);
  };

  const closePreview = () => {
    setPrintAfterPreview(false);
    setIsPreviewOpen(false);
  };

  const printPreview = () => {
    setPdfMode(true);
    window.setTimeout(() => {
      window.print();
      setPdfMode(false);
    }, 0);
  };

  const billingSchemeLabel =
    billingSchemes.find((scheme) => scheme.id === form.billingScheme)?.label ??
    "Day Basis";

  return (
    <>
      <form className="flex w-full flex-col" onSubmit={createReservation}>
        <div className="admin-page-intro mb-6 flex flex-col justify-between gap-4 rounded-DEFAULT border border-primary/20 bg-surface-container-lowest/40 p-5 shadow-sm md:flex-row md:items-center">
          <div className="flex flex-col gap-1.5">
            <nav className="flex items-center gap-2 font-label-caps text-[11px] uppercase tracking-wider text-on-surface-variant">
              <span>Dashboard</span>
              <span className="text-outline">/</span>
              <span>Reservations</span>
              <span className="text-outline">/</span>
              <span className="font-semibold text-primary">
                {isEditMode ? "Edit Reservation" : "New Reservation"}
              </span>
            </nav>
            <div className="admin-page-title-row mt-0.5 flex items-center gap-2.5">
              <div className="h-5 w-1.5 rounded-full bg-primary" />
              <h1 className="text-[22px] font-semibold tracking-wide text-on-surface">
                {isEditMode ? "Edit Reservation" : "Create Reservation"}
              </h1>
            </div>
            <p className="max-w-2xl text-[13px] text-on-surface-variant">
              Enter guest, itinerary, terrain, vehicle, and payment details for
              this reservation.
            </p>
          </div>
          <span className="admin-page-status flex items-center gap-2 self-start rounded-DEFAULT border border-primary/30 bg-surface-container-low px-4 py-2 font-label-caps text-[10px] uppercase tracking-wider text-primary md:self-auto">
            <span className="material-symbols-outlined text-[18px]">
              verified_user
            </span>
            <span className="reservation-status-label">
              {isEditMode ? "Edit reservation" : "Secure reservation"}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-1 items-start gap-gutter lg:grid-cols-12">
          <div className="flex flex-col gap-gutter lg:col-span-8">
            <SectionCard className="gap-5">
              <SectionHeader
                icon="badge"
                number="01"
                title="Guest & Contact Information"
                trailing={
                  <span className="reservation-required-hint rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                    <span
                      className="material-symbols-outlined reservation-required-icon"
                      aria-hidden="true"
                    >
                      checklist
                    </span>
                    {missingRequiredFields === 0
                      ? "All required fields complete"
                      : `${missingRequiredFields} required ${missingRequiredFields === 1 ? "field" : "fields"} remaining`}
                  </span>
                }
              />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field
                  label="Customer Name"
                  name="customerName"
                  onChange={updateField}
                  placeholder="Enter guest's full name"
                  required
                  value={form.customerName}
                />
                <Field
                  label="Customer Phone"
                  name="customerPhone"
                  onChange={updateField}
                  placeholder="+91 Enter mobile number"
                  required
                  type="tel"
                  value={form.customerPhone}
                />
                <Field
                  label="Government ID / DL Number"
                  name="governmentId"
                  onChange={updateField}
                  placeholder="Enter DL or government ID"
                  value={form.governmentId}
                />
                <Field
                  label="Emergency Contact (Optional)"
                  name="emergencyContact"
                  onChange={updateField}
                  placeholder="Enter contact number and relationship"
                  type="tel"
                  value={form.emergencyContact}
                />
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
                    Booking ID / Rental ID
                  </span>
                  <div className="relative">
                    <input
                      className="billing-input w-full cursor-not-allowed rounded-[5px] bg-surface-container-lowest px-3 py-2 pr-14 text-[13px] font-bold text-primary"
                      readOnly
                      value={form.reservationId || "GENERATED AUTOMATICALLY"}
                    />
                    <span className="absolute right-3 top-2.5 rounded bg-black/60 px-1.5 py-0.5 font-label-caps text-[9px] uppercase text-on-surface-variant">
                      Auto
                    </span>
                  </div>
                </label>
                <Field
                  className="md:col-span-2"
                  label="Email Address (Optional for E-Receipt)"
                  name="customerEmail"
                  onChange={updateField}
                  placeholder="guest@domain.com"
                  type="email"
                  value={form.customerEmail}
                />
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="history_toggle_off"
                number="02"
                title="Rental Duration & Itinerary Details"
                trailing={
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                    timer
                  </span>
                }
              />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <DateTimeField
                  date={form.pickupDate}
                  label="Pickup Details"
                  minDate={today}
                  onDateChange={(value) => updateDate("pickupDate", value)}
                  onTimeChange={(value) => updateTime("pickupTime", value)}
                  time={form.pickupTime}
                />
                <DateTimeField
                  date={form.returnDate}
                  label="Inspection / Return"
                  minDate={form.pickupDate > today ? form.pickupDate : today}
                  onDateChange={(value) => updateDate("returnDate", value)}
                  onTimeChange={(value) => updateTime("returnTime", value)}
                  time={form.returnTime}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-DEFAULT bg-surface-container-lowest p-3">
                <span className="font-label-caps text-[10px] uppercase tracking-wider text-on-surface-variant">
                  Computed Duration
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-surface-container-high px-3 py-1 font-label-caps text-[10px] uppercase tracking-wider text-on-surface">
                    {duration.valid
                      ? `${duration.days} days, ${duration.extraHours} hours`
                      : "Select pickup and return"}
                  </span>
                  <span className="rounded-full bg-primary px-2.5 py-1 font-label-caps text-[9px] font-bold uppercase tracking-wider text-on-primary">
                    {duration.valid
                      ? `${duration.totalHours} Hours`
                      : "Pending"}
                  </span>
                </div>
                {!duration.valid && form.pickupDate && form.returnDate && (
                  <span className="w-full text-[11px] text-error">
                    Return must be after pickup.
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field
                  label="Pickup Location Hub"
                  name="pickupLocation"
                  onChange={updateField}
                  placeholder="Enter pickup location"
                  required
                  value={form.pickupLocation}
                />
                <Field
                  label="Destination / Route Plan"
                  name="destination"
                  onChange={updateField}
                  placeholder="Enter destination or route"
                  required
                  value={form.destination}
                />
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="terrain"
                number="03"
                title="Terrain & Route Profile"
                trailing={
                  <span className="font-label-caps text-[9px] uppercase tracking-wider text-on-surface-variant">
                    Safety protocol
                  </span>
                }
              />
              <p className="text-[12px] text-on-surface-variant">
                Select the primary road condition. The route advisory and
                applicable surcharge update with your selection.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {terrainProfiles.map((profile) => (
                  <button
                    aria-pressed={form.terrain === profile.id}
                    className={`flex min-h-32 flex-col justify-between rounded-DEFAULT border p-3 text-left transition-colors ${
                      form.terrain === profile.id
                        ? "border-primary bg-primary/10"
                        : "border-surface-container-high bg-surface-container-lowest hover:border-outline"
                    }`}
                    key={profile.id}
                    onClick={() =>
                      setForm((current) => ({
                        ...current,
                        terrain: profile.id,
                      }))
                    }
                    type="button"
                  >
                    <span className="flex items-start justify-between">
                      <span className="material-symbols-outlined text-[22px] text-primary">
                        {profile.icon}
                      </span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          form.terrain === profile.id
                            ? "bg-primary"
                            : "bg-surface-container-highest"
                        }`}
                      />
                    </span>
                    <span className="mt-3 flex flex-col gap-1">
                      <strong className="text-[11px] text-on-surface">
                        {profile.name}
                      </strong>
                      <span className="text-[10px] text-primary">
                        {profile.rateLabel}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="directions_car"
                number="04"
                title="Vehicle Allocation & Scheme"
                trailing={
                  <span className="flex items-center gap-1.5 font-label-caps text-[9px] uppercase tracking-wider text-primary">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    Vehicle ready
                  </span>
                }
              />
              <div className="flex flex-col gap-3 rounded-DEFAULT bg-surface-container-lowest p-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-surface-container-high bg-surface-container text-primary">
                    <span className="material-symbols-outlined">
                      directions_car
                    </span>
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-[12px] text-on-surface">
                      {form.vehicleName}
                    </strong>
                    <span className="mt-1 block text-[10px] text-on-surface-variant">
                      REG: {form.vehicleRegistration}
                    </span>
                    <span className="mt-1 block text-[10px] text-secondary">
                      {defaultVehicle.specifications}
                    </span>
                  </div>
                </div>
                <button
                  className="self-start px-2 py-1 text-[11px] font-semibold text-primary hover:underline sm:self-center"
                  onClick={() => setVehicleEditOpen((open) => !open)}
                  type="button"
                >
                  {vehicleEditOpen ? "Done" : "Change"}
                </button>
              </div>
              {vehicleEditOpen && (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Field
                    label="Allocated Vehicle"
                    name="vehicleName"
                    onChange={updateField}
                    value={form.vehicleName}
                  />
                  <Field
                    label="Registration Number"
                    name="vehicleRegistration"
                    onChange={updateField}
                    value={form.vehicleRegistration}
                  />
                </div>
              )}
              <div className="flex flex-col gap-2">
                <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
                  Contractual Billing Scheme
                </span>
                <div className="grid grid-cols-1 gap-2 rounded-DEFAULT bg-surface-container-lowest p-1 sm:grid-cols-3">
                  {billingSchemes.map(({ id, icon, label }) => (
                    <button
                      aria-pressed={form.billingScheme === id}
                      className={`flex items-center justify-center gap-2 rounded-DEFAULT px-3 py-2 font-label-caps text-[10px] font-bold uppercase transition-all ${
                        form.billingScheme === id
                          ? "bg-primary text-on-primary shadow-[0_0_15px_rgba(242,202,80,0.2)]"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                      key={id}
                      onClick={() =>
                        setForm((current) => ({
                          ...current,
                          billingScheme: id,
                        }))
                      }
                      type="button"
                    >
                      <span className="material-symbols-outlined text-[16px]">
                        {icon}
                      </span>
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              {form.billingScheme === "day" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <MoneyField
                    label="Daily Rate (₹ / day)"
                    name="dailyRate"
                    onChange={updateField}
                    value={form.dailyRate}
                  />
                  <MoneyField
                    label="Extra Hour Rate (₹ / hour)"
                    name="extraHourRate"
                    onChange={updateField}
                    value={form.extraHourRate}
                  />
                </div>
              )}
              {form.billingScheme === "km" && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field
                    inputMode="numeric"
                    label="Planned Distance (km)"
                    name="plannedDistance"
                    onChange={updateField}
                    placeholder="Enter planned distance"
                    value={form.plannedDistance}
                  />
                  <MoneyField
                    label="Rate per Kilometer (₹ / km)"
                    name="perKmRate"
                    onChange={updateField}
                    value={form.perKmRate}
                  />
                </div>
              )}
              {form.billingScheme === "package" && (
                <MoneyField
                  label="Complete Package Price (₹)"
                  name="packageAmount"
                  onChange={updateField}
                  placeholder="Enter package amount"
                  value={form.packageAmount}
                />
              )}
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="payments"
                number="05"
                title="Deposit & Advance Payment"
                trailing={
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                    <span className="material-symbols-outlined text-[16px]">
                      shield
                    </span>
                    Secured escrow
                  </span>
                }
              />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <MoneyField
                  label="Advance Payment Received (₹)"
                  name="advancePaid"
                  onChange={updateField}
                  placeholder="Enter advance received"
                  value={form.advancePaid}
                />
                <MoneyField
                  label="Refundable Security Deposit (₹)"
                  name="securityDeposit"
                  onChange={updateField}
                  placeholder="Enter refundable deposit"
                  value={form.securityDeposit}
                />
                <div
                  className="relative flex min-w-0 flex-col gap-1"
                  ref={paymentMenuRef}
                >
                  <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
                    Transaction Gateway / Mode
                  </span>
                  <button
                    aria-expanded={paymentMenuOpen}
                    className="billing-input flex w-full items-center justify-between rounded-[5px] bg-surface-container-lowest px-3 py-2 text-left text-[13px] text-on-surface focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                    onClick={() => setPaymentMenuOpen((open) => !open)}
                    type="button"
                  >
                    <span
                      className={
                        form.paymentMode
                          ? "text-on-surface"
                          : "text-on-surface-variant"
                      }
                    >
                      {form.paymentMode
                        ? paymentMethodLabel(form.paymentMode)
                        : "Select payment method"}
                    </span>
                    <span
                      className={`material-symbols-outlined text-[18px] transition-transform ${paymentMenuOpen ? "rotate-180" : ""}`}
                    >
                      expand_more
                    </span>
                  </button>
                  {paymentMenuOpen && (
                    <div className="absolute bottom-[calc(100%+4px)] left-0 right-0 z-30 overflow-hidden rounded-[5px] border border-primary/50 bg-surface-container-lowest p-1 shadow-[0_-12px_30px_rgba(0,0,0,0.45)]">
                      <button
                        className="w-full rounded-[3px] px-3 py-2 text-left text-[13px] text-on-surface-variant hover:bg-primary/10 hover:text-primary"
                        onClick={() => {
                          setForm((current) => ({
                            ...current,
                            paymentMode: "",
                          }));
                          setPaymentMenuOpen(false);
                        }}
                        type="button"
                      >
                        Select payment method
                      </button>
                      {paymentModes.map((mode) => (
                        <button
                          className={`w-full rounded-[3px] px-3 py-2 text-left text-[13px] transition-colors hover:bg-primary/10 hover:text-primary ${form.paymentMode === mode.id ? "bg-primary/15 text-primary" : "text-on-surface"}`}
                          key={mode.id}
                          onClick={() => {
                            setForm((current) => ({
                              ...current,
                              paymentMode: mode.id,
                            }));
                            setPaymentMenuOpen(false);
                          }}
                          type="button"
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </SectionCard>
          </div>

          <aside className="sticky top-24 flex flex-col gap-gutter lg:col-span-4">
            <SectionCard>
              <SectionHeader icon="calculate" title="Reservation Estimate" />
              <div className="flex flex-col gap-2 border-b border-surface-container-high py-3 text-[12px] text-on-surface-variant">
                <SummaryRow
                  amount={formatMoney(totals.baseRental)}
                  label={
                    form.billingScheme === "day"
                      ? `Base rental (${duration.days} days + ${duration.extraHours} hours)`
                      : form.billingScheme === "km"
                        ? `Base rental (${toAmount(form.plannedDistance)} km)`
                        : "Complete package"
                  }
                />
                {totals.terrainSurcharge > 0 && (
                  <SummaryRow
                    amount={formatMoney(totals.terrainSurcharge)}
                    label={`${selectedTerrain?.name} Road Fee`}
                  />
                )}
                <SummaryRow
                  amount={formatMoney(totals.securityDeposit)}
                  label="Security Deposit (Refundable)"
                />
              </div>
              <div className="flex flex-col gap-2 border-b border-surface-container-high py-3 text-[12px] text-on-surface-variant">
                <SummaryRow
                  amount={formatMoney(totals.subtotal)}
                  label="Subtotal"
                />
                <SummaryRow
                  amount={formatMoney(totals.grossTotal)}
                  className="font-semibold text-on-surface"
                  amountClass="text-[16px] font-bold text-primary"
                  label="Gross Reservation Total"
                />
              </div>
              <div className="flex flex-col gap-2 py-3 text-[12px] text-on-surface-variant">
                <span className="font-label-caps text-[10px] uppercase tracking-wider">
                  Payment Allocation
                </span>
                <SummaryRow
                  amount={`-${formatMoney(totals.advancePaid)}`}
                  label="Advance Paid Now"
                />
                <SummaryRow
                  amount={formatMoney(totals.balanceDue)}
                  className="font-semibold text-primary"
                  label="Balance Due at Pickup"
                />
              </div>
              <div className="flex flex-col gap-1 rounded-DEFAULT bg-primary p-4 text-on-primary shadow-lg">
                <span className="font-label-caps text-[10px] font-bold uppercase tracking-widest">
                  Balance at Pickup
                </span>
                <strong className="text-[28px] font-bold tracking-tight">
                  {formatMoney(totals.balanceDue)}
                </strong>
              </div>
            </SectionCard>

            <SectionCard>
              <span className="border-b border-surface-container-high pb-3 font-label-caps text-[11px] font-bold uppercase tracking-wider text-on-surface">
                Pickup Checklist
              </span>
              <div className="flex flex-col gap-3 pt-1">
                {reservationDispatchChecks.map((check) => (
                  <label
                    className="flex cursor-pointer items-center justify-between gap-3 text-[11px] text-on-surface-variant"
                    key={check.id}
                  >
                    <span>{check.label}</span>
                    <input
                      checked={dispatchChecks.includes(check.id)}
                      className="h-4 w-4 accent-[#f2ca50]"
                      onChange={() => toggleDispatchCheck(check.id)}
                      type="checkbox"
                    />
                  </label>
                ))}
              </div>
            </SectionCard>
          </aside>
        </div>

        <div className="reservation-actions sticky bottom-0 z-30 mt-6 flex flex-col items-center justify-between gap-3 rounded-DEFAULT border border-primary/20 px-4 py-3 shadow-2xl backdrop-blur-xl sm:flex-row sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            {isEditMode && (
              <button
                className="flex items-center gap-1.5 rounded-DEFAULT border border-white/10 px-3 py-2 font-label-caps text-[10px] uppercase tracking-wider text-on-surface-variant transition-colors hover:text-on-surface"
                onClick={() => onNavigate?.("/admin/all-reservations")}
                type="button"
              >
                <span className="material-symbols-outlined text-[15px]">
                  arrow_back
                </span>
                Back to Reservations
              </button>
            )}
            <button
              className="flex items-center gap-1.5 rounded-DEFAULT border border-white/10 px-3 py-2 font-label-caps text-[10px] uppercase tracking-wider text-on-surface-variant transition-colors hover:text-on-surface"
              onClick={resetForm}
              type="button"
            >
              <span className="material-symbols-outlined text-[15px]">
                restart_alt
              </span>
              Reset Form
            </button>
            <button
              className="flex items-center gap-1.5 rounded-DEFAULT border border-primary/20 bg-surface-container px-3 py-2 font-label-caps text-[10px] uppercase tracking-wider text-on-surface transition-colors hover:bg-surface-container-high"
              onClick={saveDraft}
              type="button"
            >
              <span className="material-symbols-outlined text-[15px]">
                save
              </span>
              Save Draft
            </button>
            {notice && (
              <span
                aria-live="polite"
                className="text-[10px] text-primary"
                role="status"
              >
                {notice}
              </span>
            )}
          </div>
          <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
            <button
              className="flex items-center gap-1.5 rounded-DEFAULT border border-primary/30 bg-surface-container px-3 py-2 font-label-caps text-[10px] uppercase tracking-wider text-primary transition-colors hover:bg-surface-container-high"
              onClick={openPreview}
              type="button"
            >
              <span className="material-symbols-outlined text-[15px]">
                visibility
              </span>
              Preview Trip Sheet
            </button>
            <button
              className="flex items-center gap-2 rounded-DEFAULT border border-primary/50 bg-primary px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-on-primary shadow-[0_0_20px_rgba(242,202,80,0.2)] transition-all hover:bg-primary-fixed sm:px-5"
              type="submit"
            >
              <span className="material-symbols-outlined text-[16px]">
                description
              </span>
              {isEditMode ? "Save Changes" : "Create Reservation"}
            </button>
          </div>
        </div>
      </form>

      {isPreviewOpen &&
        createPortal(
          <div className="billing-page billing-invoice-overlay">
            <div
              aria-labelledby="reservation-preview-title"
              aria-modal="true"
              className="billing-invoice-dialog"
              role="dialog"
            >
              <div className="billing-invoice-toolbar">
                <div>
                  <span className="billing-invoice-toolbar-eyebrow">
                    REN RENTAL · RESERVATIONS
                  </span>
                  <h1 id="reservation-preview-title">Trip Pass Preview</h1>
                  <p>This trip sheet is read-only.</p>
                </div>
                <div className="billing-invoice-toolbar-actions">
                  <button
                    className="billing-invoice-close"
                    onClick={closePreview}
                    type="button"
                  >
                    Close
                  </button>
                  <button
                    className="billing-invoice-print"
                    onClick={printPreview}
                    type="button"
                  >
                    <span className="material-symbols-outlined">
                      picture_as_pdf
                    </span>
                    Print / Save PDF
                  </button>
                </div>
              </div>

              <article className="billing-invoice-sheet">
                <header className="billing-invoice-header">
                  <div className="billing-invoice-brand">
                    <span className="material-symbols-outlined">
                      directions_car
                    </span>
                    <div className="billing-invoice-brand-copy">
                      <strong>Ren Rental</strong>
                      <span className="billing-invoice-brand-divider">|</span>
                      <span className="billing-invoice-tagline">
                        PREMIUM SELF-DRIVE RENTALS
                      </span>
                    </div>
                  </div>
                  <div className="billing-invoice-meta">
                    <span>RESERVATION DISPATCH PASS</span>
                    <strong>{form.reservationId}</strong>
                    <small>
                      {new Intl.DateTimeFormat("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      }).format(new Date())}
                    </small>
                  </div>
                </header>
                <ReservationGreeting
                  form={form}
                  confirmed={confirmedSnapshot === JSON.stringify(form)}
                  pdfMode={pdfMode || printAfterPreview}
                />
                <div className="billing-invoice-layout">
                  <div className="billing-invoice-main-column">
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="badge"
                        title="Guest & Contact Information"
                      />
                      <div className="billing-invoice-fields">
                        <InvoiceField
                          label="Customer Name"
                          value={form.customerName}
                        />
                        <InvoiceField
                          label="Customer Phone"
                          value={form.customerPhone}
                        />
                        <InvoiceField
                          label="Government ID / DL"
                          value={form.governmentId}
                        />
                        <InvoiceField
                          label="Emergency Contact"
                          value={form.emergencyContact}
                        />
                        <InvoiceField
                          label="Email Address"
                          value={form.customerEmail}
                        />
                        <InvoiceField
                          label="Reservation ID"
                          value={form.reservationId}
                        />
                      </div>
                    </InvoiceCard>
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="route"
                        title="Rental Duration & Itinerary"
                      />
                      <div className="billing-invoice-fields">
                        <InvoiceField
                          label="Pickup Details"
                          value={`${form.pickupDate ? formatSelectedDate(form.pickupDate) : "—"} · ${form.pickupTime ? formatSelectedTime(form.pickupTime) : "—"}`}
                        />
                        <InvoiceField
                          label="Inspection / Return"
                          value={`${form.returnDate ? formatSelectedDate(form.returnDate) : "—"} · ${form.returnTime ? formatSelectedTime(form.returnTime) : "—"}`}
                        />
                        <InvoiceField
                          label="Computed Duration"
                          value={
                            duration.valid
                              ? `${duration.days} days, ${duration.extraHours} hours (${duration.totalHours} hours total)`
                              : "Not calculated"
                          }
                        />
                        <InvoiceField
                          label="Pickup Location"
                          value={form.pickupLocation}
                        />
                        <InvoiceField
                          label="Destination / Route"
                          value={form.destination}
                        />
                      </div>
                    </InvoiceCard>
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="directions_car"
                        title="Vehicle & Trip Profile"
                      />
                      <div className="billing-invoice-fields">
                        <InvoiceField
                          label="Allocated Vehicle"
                          value={form.vehicleName}
                        />
                        <InvoiceField
                          label="Registration"
                          value={form.vehicleRegistration}
                        />
                        <InvoiceField
                          label="Billing Scheme"
                          value={billingSchemeLabel}
                        />
                        <InvoiceField
                          label="Terrain Profile"
                          value={selectedTerrain?.name}
                        />
                      </div>
                    </InvoiceCard>
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="payments"
                        title="Deposit & Advance Payment"
                      />
                      <div className="billing-invoice-fields">
                        <InvoiceField
                          label="Advance Paid"
                          value={formatMoney(totals.advancePaid)}
                        />
                        <InvoiceField
                          label="Refundable Security Deposit"
                          value={formatMoney(totals.securityDeposit)}
                        />
                        <InvoiceField
                          label="Payment Method"
                          value={paymentMethodLabel(form.paymentMode)}
                        />
                      </div>
                    </InvoiceCard>
                  </div>
                  <aside className="billing-invoice-side-column">
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="calculate"
                        title="Reservation Estimate"
                      />
                      <div className="billing-invoice-lines">
                        <InvoiceRow
                          label="Base Rental"
                          value={formatMoney(totals.baseRental)}
                        />
                        <InvoiceRow
                          label="Road Condition Fee"
                          value={formatMoney(totals.terrainSurcharge)}
                        />
                        <InvoiceRow
                          label="Refundable Security Deposit"
                          value={formatMoney(totals.securityDeposit)}
                        />
                        <InvoiceRow
                          label="Subtotal"
                          value={formatMoney(totals.subtotal)}
                          emphasis
                        />
                        <InvoiceRow
                          label="Gross Reservation Total"
                          value={formatMoney(totals.grossTotal)}
                          emphasis
                        />
                      </div>
                      <div className="billing-invoice-payment-summary">
                        <span>PAYMENT ALLOCATION</span>
                        <InvoiceRow
                          label="Advance Paid Now"
                          value={`-${formatMoney(totals.advancePaid)}`}
                        />
                        <InvoiceRow
                          label="Balance Due at Pickup"
                          value={formatMoney(totals.balanceDue)}
                          emphasis
                        />
                      </div>
                    </InvoiceCard>
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="fact_check"
                        title="Pickup Checklist"
                      />
                      <div className="billing-invoice-lines">
                        {reservationDispatchChecks.map((check) => (
                          <InvoiceRow
                            key={check.id}
                            label={check.label}
                            value={
                              dispatchChecks.includes(check.id)
                                ? "Verified"
                                : "Pending"
                            }
                          />
                        ))}
                      </div>
                    </InvoiceCard>
                  </aside>
                </div>
                <footer className="billing-invoice-footer">
                  <span>REN RENTAL · Have a safe and enjoyable journey.</span>
                </footer>
              </article>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
