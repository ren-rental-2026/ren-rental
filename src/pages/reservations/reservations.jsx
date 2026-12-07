/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import ApiErrorScreen from "../../components/ApiErrorScreen";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import usePdfTitle from "../admin/usePdfTitle";
import ReservationGreeting from "./ReservationGreeting";
import { useAdminContent } from "../admin/admin-content-context.js";
import AdminBreadcrumbs from "../admin/AdminBreadcrumbs";
import { paymentMethodLabel } from "../../data/payment-methods";
import allReservationData from "../../data/all-reservation-data.json";
import { getDefaultIntakeVehicle } from "../../data/admin-content/admin-content-bundle.js";
import entities from "../../data/entities.json";
import {
  formatSelectedDate,
  toDateString,
  toIndiaFormDateTime,
  toIndiaTimestamp,
} from "../../components/calendarDateUtils";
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
} from "../admin/admin-form-components";
import {
  displayReservationReference,
  formatContentMessage,
  formatMoney,
  formatSelectedTime,
  toAmount,
} from "../admin/admin-form-utils";
import { isLocalMockAdminRecords } from "../../services/admin-records-mode.js";
import { createReservationInApi } from "../../services/submitAdminIntake.js";

const customersById = new Map(
  entities.customers.map((customer) => [customer.customerId, customer]),
);
const vehiclesById = new Map(
  entities.vehicles.map((vehicle) => [vehicle.vehicleId, vehicle]),
);
let fallbackReservationSequence = 0;

function createReservationId(pickupDate) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const formatDate = (date) => {
    const [year, month, day] = (date || today).split("-");
    return `${day}${month}${year}`;
  };
  const bookingDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
    .format(new Date())
    .replaceAll("/", "");
  const tripDate = formatDate(pickupDate);
  const sequenceKey = `${bookingDate}_${tripDate}`;
  let nextNumber;
  try {
    const storedSequences = JSON.parse(
      window.localStorage.getItem("ren-rental-reservation-sequences") || "{}",
    );
    nextNumber = (Number(storedSequences[sequenceKey]) || 0) + 1;
    storedSequences[sequenceKey] = nextNumber;
    window.localStorage.setItem(
      "ren-rental-reservation-sequences",
      JSON.stringify(storedSequences),
    );
  } catch {
    fallbackReservationSequence += 1;
    nextNumber = fallbackReservationSequence;
  }
  return `${sequenceKey}_${String(nextNumber).padStart(2, "0")}`;
}

function createReservationForm(defaultVehicle, defaultRates) {
  return {
    customerName: "",
    customerPhone: "",
    governmentId: "",
    emergencyContact: "",
    selfDrive: true,
    customerEmail: "",
    createdBy: "",
    referredBy: "",
    takenBy: "",
    requestId: crypto.randomUUID(),
    pickupDate: "",
    pickupTime: "",
    returnDate: "",
    returnTime: "",
    pickupLocation: "Kumarpalayam",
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
}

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

function reservationToForm(reservation, initialForm) {
  const customer = customersById.get(reservation.customerId);
  const vehicle = vehiclesById.get(reservation.vehicleId);
  const pickup = toIndiaFormDateTime(reservation.pickupAt);
  const returnTrip = toIndiaFormDateTime(reservation.returnAt);

  return {
    ...initialForm,
    customerName: customer?.fullName || "",
    customerPhone: customer?.phoneNumber?.replace(/\D/g, "").slice(-10) || "",
    customerEmail: customer?.email || "",
    createdBy: reservation.createdBy || "",
    referredBy: reservation.referredBy || "",
    takenBy: reservation.takenBy || "CUSTOMER",
    governmentId: reservation.driver?.governmentId || "",
    emergencyContact: reservation.driver?.emergencyContact || "",
    selfDrive: reservation.selfDrive ?? true,
    pickupDate: pickup.date,
    pickupTime: pickup.time,
    returnDate: returnTrip.date,
    returnTime: returnTrip.time,
    pickupLocation:
      reservation.itinerary?.pickupLocation || initialForm.pickupLocation,
    destination: reservation.itinerary?.destination || "",
    terrain: reservation.itinerary?.terrain || "highway",
    vehicleName: vehicle
      ? displayVehicleName(vehicle)
      : initialForm.vehicleName,
    vehicleRegistration:
      vehicle?.registrationNumber || initialForm.vehicleRegistration,
    billingScheme: reservation.pricing?.billingScheme || "day",
    perKmRate: toRupeeInput(reservation.pricing?.perKmRateInRupees),
    plannedDistance: String(reservation.itinerary?.plannedDistanceKm || ""),
    packageAmount: toRupeeInput(reservation.pricing?.packageAmountInRupees),
    advancePaid: toRupeeInput(reservation.payment?.advancePaidInRupees),
    securityDeposit: toRupeeInput(reservation.payment?.securityDepositInRupees),
    paymentMode:
      reservation.payment?.method?.toLowerCase() ||
      (reservation.payment?.collectionPlan === "AT_PICKUP" ? "not-paid" : ""),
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

function getInitialReservationForm(reservationId, initialForm) {
  if (!reservationId) return { ...initialForm };

  const savedReservation = getSavedReservation(reservationId);
  if (savedReservation)
    return {
      ...initialForm,
      ...savedReservation,
      pickupLocation:
        savedReservation.pickupLocation || initialForm.pickupLocation,
    };

  const reservation = allReservationData.reservations.find(
    (item) => item.reservationId === reservationId,
  );
  return reservation
    ? reservationToForm(reservation, initialForm)
    : { ...initialForm };
}

function SelfRentalControl({ content, checked, onChange }) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-DEFAULT border border-primary/30 bg-primary/5 px-3 py-2 text-[15px] font-semibold text-on-surface">
      <span className="mr-auto">{content.label}</span>
      <span
        aria-hidden="true"
        className={checked ? "text-primary" : "text-on-surface-variant"}
      >
        {checked ? content.yes : content.no}
      </span>
      <input
        aria-label={content.label}
        checked={checked}
        className="peer sr-only"
        onChange={(event) => onChange(event.target.checked)}
        role="switch"
        type="checkbox"
      />
      <span
        aria-hidden="true"
        className="relative h-[25px] w-[45px] shrink-0 rounded-full border border-white/30 bg-surface-container-high after:absolute after:top-1/2 after:left-[3px] after:size-[17.5px] after:-translate-y-1/2 after:rounded-full after:bg-on-surface after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-5 peer-checked:after:bg-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary"
      />
    </label>
  );
}

export default function Reservations({ onNavigate, reservationId }) {
  const adminContent = useAdminContent();
  const defaultVehicle = getDefaultIntakeVehicle(adminContent);
  const { reservation, billing } = adminContent.screens;
  const { intake } = adminContent.shared;
  const {
    displayText,
    pricing: defaultRates,
    terrainProfiles,
    paymentModes,
    dispatchChecks: reservationDispatchChecks,
  } = reservation;
  const { billingSchemes } = billing;
  const initialForm = createReservationForm(defaultVehicle, defaultRates);
  const isEditMode = Boolean(reservationId);
  const [form, setForm] = useState(() =>
    getInitialReservationForm(reservationId, initialForm),
  );
  const [dispatchChecks, setDispatchChecks] = useState([]);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [confirmedSnapshot, setConfirmedSnapshot] = useState(null);
  const [printAfterPreview, setPrintAfterPreview] = useState(false);
  const [pdfMode, setPdfMode] = useState(false);
  usePdfTitle(isPreviewOpen, displayText.preview.pdfTitle, form.pickupDate);
  const today = toDateString(new Date());
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionFailure, setSubmissionFailure] = useState(null);
  const [vehicleEditOpen, setVehicleEditOpen] = useState(false);
  const [paymentMenuOpen, setPaymentMenuOpen] = useState(false);
  const paymentMenuRef = useRef(null);
  const isConfirmed = confirmedSnapshot === JSON.stringify(form);
  const { selfRental } = displayText;

  const requiredFields = [
    form.customerName.trim(),
    /^\d{10}$/.test(form.customerPhone),
    form.pickupLocation.trim(),
    form.destination.trim(),
    form.pickupDate,
    form.pickupTime,
    form.returnDate,
    form.returnTime,
    form.takenBy,
    form.createdBy,
    form.referredBy,
    form.paymentMode,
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
  }, [duration, form, terrainProfiles]);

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
      name === "customerPhone" || name === "emergencyContact"
        ? value.replace(/\D/g, "").slice(0, 10)
        : value;
    setForm((current) => ({ ...current, [name]: nextValue }));
    setNotice("");
  };

  const updateDropdownField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setNotice("");
  };

  const updateSelfRental = (checked) =>
    updateDropdownField("selfDrive", checked);

  const updateDate = (field, value) => {
    if (value && value < toDateString(new Date())) {
      setNotice(displayText.messages.pastDate);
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
      ...initialForm,
    });
    setDispatchChecks([]);
    setNotice("");
    setVehicleEditOpen(false);
  };

  const saveDraft = () => {
    try {
      const updatedForm = form.reservationId
        ? form
        : { ...form, reservationId: createReservationId(form.pickupDate) };
      if (updatedForm !== form) setForm(updatedForm);
      window.localStorage.setItem(
        "ren-rental-reservation-draft",
        JSON.stringify({ form: updatedForm, dispatchChecks }),
      );
      setNotice(displayText.messages.draftSaved);
    } catch {
      setNotice(displayText.messages.draftSaveFailed);
    }
  };

  const openPreview = () => {
    if (!form.reservationId) {
      const reservationId = createReservationId(form.pickupDate);
      setForm((current) =>
        current.reservationId ? current : { ...current, reservationId },
      );
    }
    setPrintAfterPreview(false);
    setIsPreviewOpen(true);
  };

  const saveReservation = async (reservationForm, checks) => {
    setIsSubmitting(true);
    try {
      const savedReservation = await createReservationInApi(
        reservationForm,
        checks,
      );
      const savedForm = {
        ...reservationForm,
        reservationId: savedReservation.data.reference,
        vehicleName:
          savedReservation.data.vehicleName ?? reservationForm.vehicleName,
        vehicleRegistration:
          savedReservation.data.vehicleRegistrationNumber ??
          reservationForm.vehicleRegistration,
        requestId: crypto.randomUUID(),
      };
      setForm(savedForm);
      setSubmissionFailure(null);
      setConfirmedSnapshot(JSON.stringify(savedForm));
      setPrintAfterPreview(true);
      setIsPreviewOpen(true);
    } catch (error) {
      setSubmissionFailure({ error });
    } finally {
      setIsSubmitting(false);
    }
  };

  const createReservation = async (event) => {
    event.preventDefault();
    if (form.pickupDate && form.pickupDate < toDateString(new Date())) {
      setNotice(displayText.messages.pastPickupDate);
      return;
    }
    if (!duration.valid) {
      setNotice(displayText.messages.invalidSchedule);
      return;
    }

    if (!form.takenBy) {
      setNotice(intake.responsiblePartyRequired);
      return;
    }
    if (form.emergencyContact && !/^[6-9]\d{9}$/.test(form.emergencyContact)) {
      setNotice(displayText.messages.invalidEmergencyContact);
      return;
    }
    if (!form.createdBy || !form.referredBy) {
      setNotice(intake.reservationAttributionRequired);
      return;
    }
    if (!form.paymentMode) {
      setNotice(displayText.messages.paymentMethodRequired);
      return;
    }
    const amountCollected =
      Number(form.advancePaid) + Number(form.securityDeposit);
    if (form.paymentMode === "not-paid" && amountCollected > 0) {
      setNotice(displayText.messages.unpaidAmountNotAllowed);
      return;
    }
    if (form.paymentMode !== "not-paid" && amountCollected === 0) {
      setNotice(displayText.messages.paymentAmountRequired);
      return;
    }
    const localMock = isLocalMockAdminRecords();
    const reservationForm =
      form.reservationId || !localMock
        ? form
        : { ...form, reservationId: createReservationId(form.pickupDate) };
    if (reservationForm !== form) setForm(reservationForm);

    if (!localMock) {
      if (isEditMode) {
        setNotice("Reservation editing is not connected to the API yet.");
        return;
      }
      await saveReservation(reservationForm, [...dispatchChecks]);
      return;
    }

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
      setNotice(displayText.messages.reservationSaveFailed);
      return;
    }
    if (isEditMode) {
      onNavigate?.("/admin/all-reservations");
      return;
    }

    setNotice(displayText.messages.reservationSaved);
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
    displayText.preview.defaultBillingScheme;

  return (
    <>
      {submissionFailure && (
        <ApiErrorScreen
          error={submissionFailure.error}
          message="Before creating another reservation, check All Reservations. The request may have reached us even though we couldn’t confirm it."
          onClose={() => setSubmissionFailure(null)}
        />
      )}
      <form className="flex w-full flex-col" onSubmit={createReservation}>
        <div className="admin-page-intro mb-6 flex flex-col justify-between gap-4 rounded-DEFAULT border border-primary/20 bg-surface-container-lowest/40 p-5 shadow-sm md:flex-row md:items-center">
          <div className="flex flex-col gap-1.5">
            <AdminBreadcrumbs
              trail={isEditMode ? "editReservation" : "newReservation"}
            />
            <div className="admin-page-title-row mt-0.5 flex items-center gap-2.5">
              <div className="h-5 w-1.5 rounded-full bg-primary" />
              <h1 className="text-[22px] font-semibold tracking-wide text-on-surface">
                {isEditMode
                  ? displayText.page.editTitle
                  : displayText.page.createTitle}
              </h1>
            </div>
            <p className="max-w-2xl text-[13px] text-on-surface-variant">
              {displayText.page.description}
            </p>
          </div>
          <span className="admin-page-status flex items-center gap-2 self-start rounded-DEFAULT border border-primary/30 bg-surface-container-low px-4 py-2 font-label-caps text-[10px] uppercase tracking-wider text-primary md:self-auto">
            <span className="material-symbols-outlined text-[18px]">
              verified_user
            </span>
            <span className="reservation-status-label">
              {isEditMode
                ? displayText.page.editStatus
                : displayText.page.createStatus}
            </span>
          </span>
        </div>

        <div className="grid grid-cols-1 items-start gap-gutter lg:grid-cols-12">
          <div className="flex flex-col gap-gutter lg:col-span-8">
            <SectionCard className="gap-5">
              <SectionHeader
                icon="badge"
                number="01"
                title={displayText.sections.guestContact}
                trailing={
                  <span className="reservation-required-hint rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                    <span
                      className="material-symbols-outlined reservation-required-icon"
                      aria-hidden="true"
                    >
                      checklist
                    </span>
                    {missingRequiredFields === 0
                      ? displayText.messages.requiredFieldsComplete
                      : formatContentMessage(
                          missingRequiredFields === 1
                            ? displayText.messages.oneRequiredFieldRemaining
                            : displayText.messages.requiredFieldsRemaining,
                          { count: missingRequiredFields },
                        )}
                  </span>
                }
              />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <DropdownField
                  label={intake.reservationCreatedByLabel}
                  onChange={(value) => updateDropdownField("createdBy", value)}
                  options={intake.createdByOptions}
                  placeholder={intake.createdByPlaceholder}
                  value={form.createdBy}
                />
                <DropdownField
                  label={intake.referredByLabel}
                  onChange={(value) => updateDropdownField("referredBy", value)}
                  options={intake.referredByOptions}
                  placeholder={intake.referredByPlaceholder}
                  value={form.referredBy}
                />
                <DropdownField
                  label={intake.reservationTakenByLabel}
                  onChange={(value) => updateDropdownField("takenBy", value)}
                  options={intake.responsiblePartyOptions}
                  placeholder={intake.responsiblePartyPlaceholder}
                  value={form.takenBy}
                />
                <Field
                  label={displayText.fields.customerName.label}
                  name="customerName"
                  onChange={updateField}
                  placeholder={displayText.fields.customerName.placeholder}
                  required
                  value={form.customerName}
                />
                <Field
                  label={displayText.fields.customerPhone.label}
                  name="customerPhone"
                  onChange={updateField}
                  placeholder={displayText.fields.customerPhone.placeholder}
                  required
                  type="tel"
                  value={form.customerPhone}
                />
                <Field
                  label={displayText.fields.governmentId.label}
                  name="governmentId"
                  onChange={updateField}
                  placeholder={displayText.fields.governmentId.placeholder}
                  value={form.governmentId}
                />
                <Field
                  label={displayText.fields.emergencyContact.label}
                  name="emergencyContact"
                  onChange={updateField}
                  placeholder={displayText.fields.emergencyContact.placeholder}
                  type="tel"
                  value={form.emergencyContact}
                />
                <label className="flex min-w-0 flex-col gap-1">
                  <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
                    {displayText.fields.bookingId.label}
                  </span>
                  <div className="relative">
                    <input
                      className="billing-input w-full cursor-not-allowed rounded-[5px] bg-surface-container-lowest px-3 py-2 pr-14 text-[13px] font-bold text-primary"
                      readOnly
                      value={
                        displayReservationReference(form.reservationId) ||
                        displayText.fields.bookingId.placeholder
                      }
                    />
                    <span className="absolute right-3 top-2.5 rounded bg-black/60 px-1.5 py-0.5 font-label-caps text-[9px] uppercase text-on-surface-variant">
                      {displayText.fields.bookingId.badge}
                    </span>
                  </div>
                </label>
                <Field
                  label={displayText.fields.customerEmail.label}
                  name="customerEmail"
                  onChange={updateField}
                  placeholder={displayText.fields.customerEmail.placeholder}
                  type="email"
                  value={form.customerEmail}
                />
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="history_toggle_off"
                number="02"
                title={displayText.sections.itinerary}
                trailing={
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                    timer
                  </span>
                }
              />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <DateTimeField
                  date={form.pickupDate}
                  label={displayText.fields.pickupDateTime.label}
                  minDate={today}
                  onDateChange={(value) => updateDate("pickupDate", value)}
                  onTimeChange={(value) => updateTime("pickupTime", value)}
                  time={form.pickupTime}
                />
                <DateTimeField
                  date={form.returnDate}
                  label={displayText.fields.returnDateTime.label}
                  minDate={form.pickupDate > today ? form.pickupDate : today}
                  onDateChange={(value) => updateDate("returnDate", value)}
                  onTimeChange={(value) => updateTime("returnTime", value)}
                  time={form.returnTime}
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-DEFAULT bg-surface-container-lowest p-3">
                <span className="font-label-caps text-[10px] uppercase tracking-wider text-on-surface-variant">
                  {displayText.summary.computedDuration}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-surface-container-high px-3 py-1 font-label-caps text-[10px] uppercase tracking-wider text-on-surface">
                    {duration.valid
                      ? formatContentMessage(displayText.summary.duration, {
                          days: duration.days,
                          hours: duration.extraHours,
                        })
                      : displayText.messages.selectSchedule}
                  </span>
                  <span className="rounded-full bg-primary px-2.5 py-1 font-label-caps text-[9px] font-bold uppercase tracking-wider text-on-primary">
                    {duration.valid
                      ? formatContentMessage(displayText.summary.totalHours, {
                          hours: duration.totalHours,
                        })
                      : displayText.status.pending}
                  </span>
                </div>
                {!duration.valid && form.pickupDate && form.returnDate && (
                  <span className="w-full text-[11px] text-error">
                    {displayText.messages.returnBeforePickup}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <Field
                  label={displayText.fields.pickupLocation.label}
                  name="pickupLocation"
                  onChange={updateField}
                  placeholder={displayText.fields.pickupLocation.placeholder}
                  required
                  value={form.pickupLocation}
                />
                <Field
                  label={displayText.fields.destination.label}
                  name="destination"
                  onChange={updateField}
                  placeholder={displayText.fields.destination.placeholder}
                  required
                  value={form.destination}
                />
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="terrain"
                number="03"
                title={displayText.sections.terrain}
                trailing={
                  <span className="font-label-caps text-[9px] uppercase tracking-wider text-on-surface-variant">
                    {displayText.terrain.safetyBadge}
                  </span>
                }
              />
              <p className="text-[12px] text-on-surface-variant">
                {displayText.terrain.instructions}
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
                title={displayText.sections.vehicleAllocation}
                trailing={
                  <span className="flex items-center gap-1.5 font-label-caps text-[9px] uppercase tracking-wider text-primary">
                    <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                    {displayText.vehicle.readyBadge}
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
                      {displayText.vehicle.registrationPrefix}{" "}
                      {form.vehicleRegistration}
                    </span>
                    <span className="mt-1 block text-[10px] text-secondary">
                      {[
                        defaultVehicle.engine,
                        defaultVehicle.transmission,
                        defaultVehicle.airConditioning,
                        defaultVehicle.power,
                      ].join(" · ")}
                    </span>
                  </div>
                </div>
                <button
                  className="self-start px-2 py-1 text-[11px] font-semibold text-primary hover:underline sm:self-center"
                  onClick={() => setVehicleEditOpen((open) => !open)}
                  type="button"
                >
                  {vehicleEditOpen
                    ? displayText.actions.finishVehicleEdit
                    : displayText.actions.changeVehicle}
                </button>
              </div>
              {vehicleEditOpen && (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Field
                    label={displayText.fields.vehicleName.label}
                    name="vehicleName"
                    onChange={updateField}
                    value={form.vehicleName}
                  />
                  <Field
                    label={displayText.fields.vehicleRegistration.label}
                    name="vehicleRegistration"
                    onChange={updateField}
                    value={form.vehicleRegistration}
                  />
                </div>
              )}
              <div className="flex flex-col gap-2">
                <SelfRentalControl
                  checked={form.selfDrive}
                  content={selfRental}
                  onChange={updateSelfRental}
                />
                {!form.selfDrive && (
                  <p className="px-3 text-[12px] text-on-surface-variant">
                    {selfRental.driverFeeNote}
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
                  {displayText.fields.billingScheme.label}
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
                    label={displayText.fields.dailyRate.label}
                    name="dailyRate"
                    onChange={updateField}
                    value={form.dailyRate}
                  />
                  <MoneyField
                    label={displayText.fields.extraHourRate.label}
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
                    label={displayText.fields.plannedDistance.label}
                    name="plannedDistance"
                    onChange={updateField}
                    placeholder={displayText.fields.plannedDistance.placeholder}
                    value={form.plannedDistance}
                  />
                  <MoneyField
                    label={displayText.fields.perKmRate.label}
                    name="perKmRate"
                    onChange={updateField}
                    value={form.perKmRate}
                  />
                </div>
              )}
              {form.billingScheme === "package" && (
                <MoneyField
                  label={displayText.fields.packagePrice.label}
                  name="packageAmount"
                  onChange={updateField}
                  placeholder={displayText.fields.packagePrice.placeholder}
                  value={form.packageAmount}
                />
              )}
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="payments"
                number="05"
                title={displayText.sections.deposits}
                trailing={
                  <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                    <span className="material-symbols-outlined text-[16px]">
                      shield
                    </span>
                    {displayText.deposits.escrowBadge}
                  </span>
                }
              />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <MoneyField
                  label={displayText.fields.advancePayment.label}
                  name="advancePaid"
                  onChange={updateField}
                  placeholder={displayText.fields.advancePayment.placeholder}
                  value={form.advancePaid}
                />
                <MoneyField
                  label={displayText.fields.securityDeposit.label}
                  name="securityDeposit"
                  onChange={updateField}
                  placeholder={displayText.fields.securityDeposit.placeholder}
                  value={form.securityDeposit}
                />
                <div
                  className="relative flex min-w-0 flex-col gap-1"
                  ref={paymentMenuRef}
                >
                  <span
                    id="reservation-payment-method-label"
                    className="font-label-caps text-[10px] uppercase text-on-surface-variant"
                  >
                    {displayText.fields.paymentMethod.label}
                  </span>
                  <button
                    aria-expanded={paymentMenuOpen}
                    aria-describedby="reservation-payment-method-label"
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
                        ? paymentMethodLabel(form.paymentMode, paymentModes)
                        : displayText.fields.paymentMethod.placeholder}
                    </span>
                    <span
                      className={`material-symbols-outlined text-[18px] transition-transform ${paymentMenuOpen ? "rotate-180" : ""}`}
                      aria-hidden="true"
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
                        {displayText.fields.paymentMethod.placeholder}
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
              <SectionHeader
                icon="calculate"
                title={displayText.sections.estimate}
              />
              <div className="flex flex-col gap-2 border-b border-surface-container-high py-3 text-[12px] text-on-surface-variant">
                <SummaryRow
                  amount={formatMoney(totals.baseRental)}
                  label={
                    form.billingScheme === "day"
                      ? formatContentMessage(displayText.summary.dayRental, {
                          days: duration.days,
                          hours: duration.extraHours,
                        })
                      : form.billingScheme === "km"
                        ? formatContentMessage(
                            displayText.summary.distanceRental,
                            {
                              distance: toAmount(form.plannedDistance),
                            },
                          )
                        : displayText.summary.packageRental
                  }
                />
                {totals.terrainSurcharge > 0 && (
                  <SummaryRow
                    amount={formatMoney(totals.terrainSurcharge)}
                    label={formatContentMessage(
                      displayText.summary.terrainFee,
                      {
                        terrain: selectedTerrain?.name,
                      },
                    )}
                  />
                )}
                <SummaryRow
                  amount={formatMoney(totals.securityDeposit)}
                  label={displayText.summary.refundableDeposit}
                />
              </div>
              <div className="flex flex-col gap-2 border-b border-surface-container-high py-3 text-[12px] text-on-surface-variant">
                <SummaryRow
                  amount={formatMoney(totals.subtotal)}
                  label={displayText.summary.subtotal}
                />
                <SummaryRow
                  amount={formatMoney(totals.grossTotal)}
                  className="font-semibold text-on-surface"
                  amountClass="text-[16px] font-bold text-primary"
                  label={displayText.summary.grossTotal}
                />
              </div>
              <div className="flex flex-col gap-2 py-3 text-[12px] text-on-surface-variant">
                <span className="font-label-caps text-[10px] uppercase tracking-wider">
                  {displayText.summary.paymentAllocation}
                </span>
                <SummaryRow
                  amount={`-${formatMoney(totals.advancePaid)}`}
                  label={displayText.summary.advancePaid}
                />
                <SummaryRow
                  amount={formatMoney(totals.balanceDue)}
                  className="font-semibold text-primary"
                  label={displayText.summary.balanceDueAtPickup}
                />
              </div>
              <div className="flex flex-col gap-1 rounded-DEFAULT bg-primary p-4 text-on-primary shadow-lg">
                <span className="font-label-caps text-[10px] font-bold uppercase tracking-widest">
                  {displayText.summary.balanceAtPickup}
                </span>
                <strong className="text-[28px] font-bold tracking-tight">
                  {formatMoney(totals.balanceDue)}
                </strong>
              </div>
            </SectionCard>

            <SectionCard>
              <span className="border-b border-surface-container-high pb-3 font-label-caps text-[11px] font-bold uppercase tracking-wider text-on-surface">
                {displayText.sections.pickupChecklist}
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
                {displayText.actions.backToReservations}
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
              {displayText.actions.resetForm}
            </button>
            <button
              className="flex items-center gap-1.5 rounded-DEFAULT border border-primary/20 bg-surface-container px-3 py-2 font-label-caps text-[10px] uppercase tracking-wider text-on-surface transition-colors hover:bg-surface-container-high"
              onClick={saveDraft}
              type="button"
            >
              <span className="material-symbols-outlined text-[15px]">
                save
              </span>
              {displayText.actions.saveDraft}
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
              {displayText.actions.preview}
            </button>
            <button
              className="flex items-center gap-2 rounded-DEFAULT border border-primary/50 bg-primary px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-on-primary shadow-[0_0_20px_rgba(242,202,80,0.2)] transition-all hover:bg-primary-fixed sm:px-5"
              disabled={isSubmitting}
              type="submit"
            >
              <span className="material-symbols-outlined text-[16px]">
                description
              </span>
              {isSubmitting
                ? "Saving…"
                : isEditMode
                  ? displayText.actions.saveChanges
                  : displayText.page.createTitle}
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
                    {displayText.preview.eyebrow}
                  </span>
                  <h1 id="reservation-preview-title">
                    {displayText.preview.title}
                  </h1>
                  <p>{displayText.preview.description}</p>
                </div>
                <div className="billing-invoice-toolbar-actions">
                  <button
                    className="billing-invoice-close"
                    onClick={closePreview}
                    type="button"
                  >
                    {displayText.actions.closePreview}
                  </button>
                  <button
                    className="billing-invoice-print"
                    onClick={printPreview}
                    type="button"
                  >
                    <span className="material-symbols-outlined">
                      picture_as_pdf
                    </span>
                    {displayText.actions.printPdf}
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
                      <strong>{displayText.preview.brandName}</strong>
                      <span className="billing-invoice-brand-divider">|</span>
                      <span className="billing-invoice-tagline">
                        {displayText.preview.tagline}
                      </span>
                    </div>
                  </div>
                  <div className="billing-invoice-meta">
                    <span>{displayText.preview.documentTitle}</span>
                    <strong>
                      {displayReservationReference(form.reservationId)}
                    </strong>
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
                  confirmed={isConfirmed}
                  pdfMode={pdfMode || printAfterPreview}
                />
                <div className="billing-invoice-layout">
                  <div className="billing-invoice-main-column">
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="badge"
                        title={displayText.sections.guestContact}
                      />
                      <div className="billing-invoice-fields">
                        <InvoiceField
                          label={displayText.fields.customerName.label}
                          value={form.customerName}
                        />
                        <InvoiceField
                          label={displayText.fields.customerPhone.label}
                          value={form.customerPhone}
                        />
                        <InvoiceField
                          label={displayText.preview.fields.governmentId}
                          value={form.governmentId}
                        />
                        <InvoiceField
                          label={displayText.preview.fields.emergencyContact}
                          value={form.emergencyContact}
                        />
                        <InvoiceField
                          label={displayText.preview.fields.customerEmail}
                          value={form.customerEmail}
                        />
                        <InvoiceField
                          label={intake.reservationTakenByLabel}
                          value={
                            intake.responsiblePartyOptions.find(
                              (option) => option.value === form.takenBy,
                            )?.label || displayText.preview.emptyValue
                          }
                        />
                        <InvoiceField
                          label={intake.reservationCreatedByLabel}
                          value={
                            intake.createdByOptions.find(
                              (option) => option.value === form.createdBy,
                            )?.label || displayText.preview.emptyValue
                          }
                        />
                        <InvoiceField
                          label={intake.referredByLabel}
                          value={
                            intake.referredByOptions.find(
                              (option) => option.value === form.referredBy,
                            )?.label || displayText.preview.emptyValue
                          }
                        />
                        <InvoiceField
                          label={displayText.preview.fields.reservationId}
                          value={displayReservationReference(
                            form.reservationId,
                          )}
                        />
                      </div>
                    </InvoiceCard>
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="route"
                        title={displayText.preview.sections.itinerary}
                      />
                      <div className="billing-invoice-fields">
                        <InvoiceField
                          label={displayText.fields.pickupDateTime.label}
                          value={`${form.pickupDate ? formatSelectedDate(form.pickupDate) : displayText.preview.emptyValue} · ${form.pickupTime ? formatSelectedTime(form.pickupTime) : displayText.preview.emptyValue}`}
                        />
                        <InvoiceField
                          label={displayText.fields.returnDateTime.label}
                          value={`${form.returnDate ? formatSelectedDate(form.returnDate) : displayText.preview.emptyValue} · ${form.returnTime ? formatSelectedTime(form.returnTime) : displayText.preview.emptyValue}`}
                        />
                        <InvoiceField
                          label={displayText.summary.computedDuration}
                          value={
                            duration.valid
                              ? formatContentMessage(
                                  displayText.preview.duration,
                                  {
                                    days: duration.days,
                                    hours: duration.extraHours,
                                    totalHours: duration.totalHours,
                                  },
                                )
                              : displayText.preview.durationUnavailable
                          }
                        />
                        <InvoiceField
                          label={displayText.preview.fields.pickupLocation}
                          value={form.pickupLocation}
                        />
                        <InvoiceField
                          label={displayText.preview.fields.destination}
                          value={form.destination}
                        />
                      </div>
                    </InvoiceCard>
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="directions_car"
                        title={displayText.preview.sections.vehicle}
                      />
                      <div className="billing-invoice-fields">
                        <InvoiceField
                          label={displayText.fields.vehicleName.label}
                          value={form.vehicleName}
                        />
                        <InvoiceField
                          label={displayText.preview.fields.vehicleRegistration}
                          value={form.vehicleRegistration}
                        />
                        <InvoiceField
                          label={displayText.preview.fields.billingScheme}
                          value={billingSchemeLabel}
                        />
                        <InvoiceField
                          label={displayText.preview.fields.terrain}
                          value={selectedTerrain?.name}
                        />
                        <InvoiceField
                          label={selfRental.label}
                          value={
                            form.selfDrive ? selfRental.yes : selfRental.no
                          }
                        />
                      </div>
                      {!form.selfDrive && (
                        <p className="text-[12px] text-on-surface-variant">
                          {selfRental.driverFeeNote}
                        </p>
                      )}
                    </InvoiceCard>
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="payments"
                        title={displayText.sections.deposits}
                      />
                      <div className="billing-invoice-fields">
                        <InvoiceField
                          label={displayText.preview.fields.advancePaid}
                          value={formatMoney(totals.advancePaid)}
                        />
                        <InvoiceField
                          label={displayText.preview.fields.securityDeposit}
                          value={formatMoney(totals.securityDeposit)}
                        />
                        <InvoiceField
                          label={displayText.preview.fields.paymentMethod}
                          value={paymentMethodLabel(
                            form.paymentMode,
                            paymentModes,
                          )}
                        />
                      </div>
                    </InvoiceCard>
                  </div>
                  <aside className="billing-invoice-side-column">
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="calculate"
                        title={displayText.sections.estimate}
                      />
                      <div className="billing-invoice-lines">
                        <InvoiceRow
                          label={displayText.preview.summary.baseRental}
                          value={formatMoney(totals.baseRental)}
                        />
                        <InvoiceRow
                          label={displayText.preview.summary.terrainFee}
                          value={formatMoney(totals.terrainSurcharge)}
                        />
                        <InvoiceRow
                          label={displayText.preview.fields.securityDeposit}
                          value={formatMoney(totals.securityDeposit)}
                        />
                        <InvoiceRow
                          label={displayText.summary.subtotal}
                          value={formatMoney(totals.subtotal)}
                          emphasis
                        />
                        <InvoiceRow
                          label={displayText.summary.grossTotal}
                          value={formatMoney(totals.grossTotal)}
                          emphasis
                        />
                      </div>
                      <div className="billing-invoice-payment-summary">
                        <span>
                          {displayText.preview.summary.paymentAllocation}
                        </span>
                        <InvoiceRow
                          label={displayText.summary.advancePaid}
                          value={`-${formatMoney(totals.advancePaid)}`}
                        />
                        <InvoiceRow
                          label={displayText.summary.balanceDueAtPickup}
                          value={formatMoney(totals.balanceDue)}
                          emphasis
                        />
                      </div>
                    </InvoiceCard>
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="fact_check"
                        title={displayText.sections.pickupChecklist}
                      />
                      <div className="billing-invoice-lines">
                        {reservationDispatchChecks.map((check) => (
                          <InvoiceRow
                            key={check.id}
                            label={check.label}
                            value={
                              dispatchChecks.includes(check.id)
                                ? displayText.status.verified
                                : displayText.status.pending
                            }
                          />
                        ))}
                      </div>
                    </InvoiceCard>
                    <InvoiceCard>
                      <InvoiceSectionTitle
                        icon="policy"
                        title={displayText.policies.title}
                      />
                      <ul className="list-disc space-y-1.5 pl-4 text-[12px] text-on-surface-variant">
                        {displayText.policies.items.map((policy) => (
                          <li key={policy}>{policy}</li>
                        ))}
                      </ul>
                    </InvoiceCard>
                  </aside>
                </div>
                <footer className="billing-invoice-footer">
                  <span>{displayText.preview.footer}</span>
                </footer>
              </article>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
