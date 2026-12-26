/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import ApiErrorScreen from "../../../components/ApiErrorScreen/ApiErrorScreen.jsx";
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { AdminThemeContext } from "../shared/admin-theme-context.js";
import { useDialogFocus } from "../shared/use-dialog-focus.js";
import { createPortal } from "react-dom";
import usePdfTitle from "../shared/use-pdf-title.js";
import { useAdminContent } from "../shared/admin-content-context.js";
import { getDefaultIntakeVehicle } from "../../../data/admin/content/admin-content-bundle.js";
import AdminHeader from "../layout/AdminHeader.jsx";
import {
  formatSelectedDate,
  toIndiaTimestamp,
} from "../../../utils/date-time.js";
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
} from "../shared/AdminFormComponents.jsx";
import {
  formatContentMessage,
  formatMoney,
  formatSelectedTime,
  toAmount,
} from "../shared/admin-form-utils.js";
import { isLocalMockAdminRecords } from "../../../services/admin/records-mode.js";
import {
  getAdminInvoiceById,
  getAdminReservationById,
  getAdminInvoicesForReservation,
  getBillingReservationOptions,
} from "../../../services/admin/records.js";
import {
  createInvoiceInApi,
  recordInvoicePaymentInApi,
} from "../../../services/admin/intake.js";
import { mapInvoiceRecord } from "../../../services/admin/invoice-record-mapper.js";
import {
  ADMIN_PATHS,
  getInvoicePath,
  getInvoiceReference,
} from "../admin-routes.js";
import {
  createBillingForm,
  getBillingValidationNotice,
  getInvoicePaymentIdentifier,
  getPaymentCaptureMethod,
  getPreviewPaymentStatus,
  mergeInvoicePaymentResult,
  reservationBillingForm,
  savedInvoiceBillingData,
} from "./billing-form-mappers.js";
import ReservationPickerModal from "./components/ReservationPickerModal/ReservationPickerModal.jsx";
import ReservationGreeting from "../reservations/ReservationGreeting.jsx";
import "./BillIntake.scss";
import usePendingSubmission from "../shared/use-pending-submission.js";
import { rentalFormError, textError } from "../../../utils/input-validation.js";
import PendingSubmission from "../shared/PendingSubmission.jsx";
import { readIntakeDraft, saveIntakeDraft } from "../shared/intake-drafts.js";
import "../shared/AdminDocumentPreview.scss";
import "../shared/AdminIntakeActions.scss";

export default function Billing({
  onNavigate,
  onReturn,
  portalRoot,
  invoiceId = "",
  invoiceReservationId = "",
  reservationReference = "",
}) {
  const theme = useContext(AdminThemeContext);
  const paymentDefaults =
    theme?.settings?.values.payments ?? theme?.preferences?.payments;
  const adminContent = useAdminContent();
  const staffId =
    adminContent.contextPreferences?.staffId ??
    (isLocalMockAdminRecords() ? "local-mock" : null);
  const [draftAvailable, setDraftAvailable] = useState(() =>
    Boolean(readIntakeDraft(staffId, "billing")),
  );
  const permissions = adminContent.contextPreferences?.permissions;
  const canWriteBilling = !permissions || permissions.includes("billing:write");
  const defaultVehicle = getDefaultIntakeVehicle(adminContent);
  const { billing, reservation } = adminContent.screens;
  const { intake } = adminContent.shared;
  const {
    displayText,
    chargeTypes,
    dispatchChecks: dispatchCheckItems,
    billingSchemes,
    invoiceSocialLinks,
  } = billing;
  const paymentModes = reservation.paymentModes.filter(
    (mode) => mode.id !== "not-paid",
  );
  const [form, setForm] = useState(() => createBillingForm(defaultVehicle));
  const initialReservationReference = useRef(reservationReference);
  const initialInvoiceId = useRef(invoiceId);
  const initialInvoiceReservationId = useRef(invoiceReservationId);
  const [reservationContext, setReservationContext] = useState({
    status: "loading",
    reservations: [],
    error: null,
  });
  const [reservationContextRetry, setReservationContextRetry] = useState(0);
  const [isReservationPickerOpen, setIsReservationPickerOpen] = useState(true);
  const [selectedReservation, setSelectedReservation] = useState(null);
  const [isLoadingReservationDetails, setIsLoadingReservationDetails] =
    useState(false);
  const [reservationPickerNotice, setReservationPickerNotice] = useState("");
  const [existingBillPath, setExistingBillPath] = useState("");
  const [customCharges, setCustomCharges] = useState([]);
  const [dispatchChecks, setDispatchChecks] = useState([]);
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionFailure, setSubmissionFailure] = useState(null);
  const [invoicePreviewError, setInvoicePreviewError] = useState(null);
  const [invoicePreviewStatus, setInvoicePreviewStatus] = useState(
    invoiceId || invoiceReservationId ? "loading" : "idle",
  );
  const [savedInvoice, setSavedInvoice] = useState(null);
  const [invoiceReference, setInvoiceReference] = useState("");
  const [markPaidOnCreate, setMarkPaidOnCreate] = useState(false);
  const [isPaymentCaptureOpen, setIsPaymentCaptureOpen] = useState(false);
  const [paymentMethodForCapture, setPaymentMethodForCapture] = useState("");
  const [paymentCollectionForCapture, setPaymentCollectionForCapture] =
    useState("AFTER_RETURN");
  const [paymentReferenceForCapture, setPaymentReferenceForCapture] =
    useState("");
  const [isRecordingPayment, setIsRecordingPayment] = useState(false);
  const [paymentNotice, setPaymentNotice] = useState("");
  const invoiceSubmission = usePendingSubmission("invoice");
  const paymentSubmission = usePendingSubmission("invoice-payment");
  const [isBillPreviewOpen, setIsBillPreviewOpen] = useState(false);
  const [printAfterPreview, setPrintAfterPreview] = useState(false);
  usePdfTitle(isBillPreviewOpen, displayText.preview.pdfTitle, form.pickupDate);

  useEffect(() => {
    const controller = new AbortController();
    async function loadReservationContext() {
      try {
        const requestedInvoiceId = initialInvoiceId.current;
        if (requestedInvoiceId) {
          const invoice = await getAdminInvoiceById(
            requestedInvoiceId,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          let reservationDetails = invoice.reservationSnapshot;
          if (!reservationDetails && invoice.reservationId) {
            reservationDetails = await getAdminReservationById(
              invoice.reservationId,
              controller.signal,
              permissions,
            );
          }
          if (controller.signal.aborted) return;
          if (!reservationDetails) {
            throw new Error("The invoice is missing its reservation details.");
          }

          const savedData = savedInvoiceBillingData(
            invoice,
            reservationDetails,
            defaultVehicle,
          );
          setReservationContext({
            status: "loaded",
            reservations: [],
            error: null,
          });
          setSelectedReservation(reservationDetails);
          setSavedInvoice(invoice);
          setInvoiceReference(invoice.invoiceId);
          setForm(savedData.form);
          setCustomCharges(savedData.customCharges);
          setDispatchChecks(savedData.dispatchChecks);
          setIsReservationPickerOpen(false);
          setIsBillPreviewOpen(true);
          setPrintAfterPreview(Boolean(window.history.state?.printOnOpen));
          setInvoicePreviewError(null);
          setInvoicePreviewStatus("loaded");
          return;
        }

        const invoiceReservationReference = initialInvoiceReservationId.current;
        if (invoiceReservationReference) {
          const invoices = await getAdminInvoicesForReservation(
            invoiceReservationReference,
            controller.signal,
          );
          if (controller.signal.aborted) return;
          const invoice = invoices.find(
            (item) => item.reservationId === invoiceReservationReference,
          );
          if (!invoice) {
            throw new Error(
              `No active bill was found for ${invoiceReservationReference}.`,
            );
          }
          onNavigate?.(getInvoicePath(invoice.invoiceId), { replace: true });
          setInvoicePreviewError(null);
          return;
        }

        const local = isLocalMockAdminRecords();
        const reservationResult = local
          ? await getBillingReservationOptions(controller.signal, permissions)
          : [];
        const reservations = Array.isArray(reservationResult)
          ? reservationResult
          : reservationResult.reservations;
        if (controller.signal.aborted) return;
        setReservationContext({
          status: "loaded",
          reservations,
          error: null,
        });

        if (!initialReservationReference.current) return;
        const found = local
          ? reservations.find(
              (item) =>
                item.reference === initialReservationReference.current ||
                item.displayReference === initialReservationReference.current,
            )
          : await getAdminReservationById(
              initialReservationReference.current,
              controller.signal,
              permissions,
            ).catch((error) => {
              if (error.status === 404) return null;
              throw error;
            });
        if (controller.signal.aborted) return;
        if (!found) {
          setReservationPickerNotice(
            "That reservation could not be found. Select a completed reservation below.",
          );
          setExistingBillPath("");
          setIsReservationPickerOpen(true);
          return;
        }

        const existingInvoice = found.activeInvoice;
        if (existingInvoice) {
          setReservationPickerNotice(
            `${found.reference} already has an active bill. Open it or choose another reservation.`,
          );
          const invoiceReference = getInvoiceReference(existingInvoice);
          setExistingBillPath(
            invoiceReference
              ? getInvoicePath(invoiceReference)
              : `${ADMIN_PATHS.invoices}/reservation/${encodeURIComponent(found.reference)}`,
          );
          setIsReservationPickerOpen(true);
          return;
        }
        if (found.status !== "COMPLETED") {
          setReservationPickerNotice(
            "A bill can be created after the trip is marked completed. Choose a completed reservation below.",
          );
          setExistingBillPath("");
          setIsReservationPickerOpen(true);
          return;
        }

        const reservationDetails = local
          ? await getAdminReservationById(
              found.apiId || found.reservationId,
              controller.signal,
              permissions,
            )
          : found;
        if (controller.signal.aborted) return;
        setSelectedReservation(reservationDetails);
        setForm(reservationBillingForm(reservationDetails, defaultVehicle));
        setCustomCharges([]);
        setDispatchChecks([]);
        setReservationPickerNotice("");
        setExistingBillPath("");
        setIsReservationPickerOpen(false);
      } catch (error) {
        if (controller.signal.aborted) return;
        if (initialInvoiceId.current || initialInvoiceReservationId.current) {
          setInvoicePreviewError(error);
          setInvoicePreviewStatus("error");
        } else {
          setReservationContext({
            status: "error",
            reservations: [],
            error,
          });
        }
      }
    }

    void loadReservationContext();
    return () => controller.abort();
  }, [permissions, defaultVehicle, onNavigate, reservationContextRetry]);

  const eligibleReservations = useMemo(
    () =>
      reservationContext.reservations.filter(
        (reservation) =>
          reservation.status === "COMPLETED" && !reservation.activeInvoice,
      ),
    [reservationContext.reservations],
  );

  const isReservationPickerVisible =
    !invoiceId &&
    !invoiceReservationId &&
    !invoiceSubmission.pending &&
    (isReservationPickerOpen ||
      (reservationReference &&
        reservationReference !== selectedReservation?.reference) ||
      (!reservationReference && Boolean(selectedReservation)));

  useEffect(() => {
    if (!isBillPreviewOpen) return undefined;

    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousBodyOverflow;
    };
  }, [isBillPreviewOpen]);

  useEffect(() => {
    if (!isBillPreviewOpen || !printAfterPreview) return undefined;

    const printTimeout = window.setTimeout(() => {
      window.print();
      setPrintAfterPreview(false);
    }, 0);

    return () => window.clearTimeout(printTimeout);
  }, [isBillPreviewOpen, printAfterPreview]);

  const updateField = (event) => {
    const { name, value } = event.target;
    const nextValue =
      name === "customerPhone" ? value.replace(/\D/g, "").slice(0, 10) : value;
    setForm((current) => ({ ...current, [name]: nextValue }));
    setNotice("");
  };

  const updateDropdownField = (name, value) => {
    setForm((current) => ({ ...current, [name]: value }));
    setNotice("");
  };

  const updateCustomCharge = (id, field, value) => {
    setCustomCharges((current) =>
      current.map((charge) =>
        charge.id === id ? { ...charge, [field]: value } : charge,
      ),
    );
  };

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
    const totalHours = (end.getTime() - start.getTime()) / 3_600_000;

    if (!Number.isFinite(totalHours) || totalHours <= 0) {
      return { totalHours: 0, days: 0, extraHours: 0, valid: false };
    }

    const roundedHours = Math.ceil(totalHours);
    return {
      totalHours: roundedHours,
      days: Math.floor(roundedHours / 24),
      extraHours: roundedHours % 24,
      valid: true,
    };
  }, [form.pickupDate, form.pickupTime, form.returnDate, form.returnTime]);

  const totals = useMemo(() => {
    const distance = Math.max(
      0,
      toAmount(form.odometerReturn) - toAmount(form.odometerStart),
    );
    const extraDistance = Math.max(
      0,
      distance - toAmount(form.includedDistance),
    );
    const baseAmount =
      form.billingScheme === "package"
        ? toAmount(form.packageAmount)
        : form.billingScheme === "km"
          ? extraDistance * toAmount(form.perKmRate)
          : duration.days * toAmount(form.dailyRate) +
            duration.extraHours * toAmount(form.extraHourRate);
    const additionalCharges =
      chargeTypes.reduce(
        (sum, charge) => sum + toAmount(form[charge.amountField]),
        0,
      ) +
      customCharges.reduce((sum, charge) => sum + toAmount(charge.amount), 0);
    const subtotal = baseAmount + additionalCharges;
    const discount = Math.min(toAmount(form.discount), subtotal);
    const taxableBase = subtotal - discount;
    const gst = Math.round(taxableBase * (toAmount(form.gstRate) / 100));
    const grossTotal = taxableBase + gst;
    const advancePaid = toAmount(form.advancePaid);
    const returnPaid = toAmount(form.returnPaid);
    const totalPaid = advancePaid + returnPaid;

    return {
      distance,
      extraDistance,
      baseAmount,
      additionalCharges,
      subtotal,
      discount,
      taxableBase,
      gst,
      grossTotal,
      advancePaid,
      returnPaid,
      totalPaid,
      balanceDue: Math.max(0, grossTotal - totalPaid),
    };
  }, [chargeTypes, customCharges, duration, form]);
  const paymentOnCreateTotals = useMemo(() => {
    if (!markPaidOnCreate) return totals;
    const returnPaid = totals.returnPaid + totals.balanceDue;
    return {
      ...totals,
      returnPaid,
      totalPaid: totals.advancePaid + returnPaid,
      balanceDue: 0,
    };
  }, [markPaidOnCreate, totals]);
  const previewTotals = useMemo(() => {
    if (!savedInvoice) return paymentOnCreateTotals;
    const hasSnapshot = Boolean(savedInvoice.intakeSnapshot);
    const subtotal = savedInvoice.subtotalInRupees;
    const discount = savedInvoice.discountAmountInRupees;
    const grossTotal = savedInvoice.totalAmountInRupees;
    const gst = savedInvoice.taxAmountInRupees;
    const totalPaid = savedInvoice.paidAmountInRupees;

    return {
      ...totals,
      baseAmount: hasSnapshot ? totals.baseAmount : subtotal,
      additionalCharges: hasSnapshot ? totals.additionalCharges : 0,
      subtotal,
      discount,
      taxableBase: subtotal - discount,
      gst,
      grossTotal,
      advancePaid: hasSnapshot
        ? totals.advancePaid
        : Math.min(totals.advancePaid, totalPaid),
      returnPaid: hasSnapshot
        ? totals.returnPaid
        : Math.max(0, totalPaid - totals.advancePaid),
      totalPaid,
      balanceDue: Math.max(0, grossTotal - totalPaid),
    };
  }, [paymentOnCreateTotals, savedInvoice, totals]);
  const previewDiscountPercentage =
    previewTotals.subtotal > 0
      ? (previewTotals.discount / previewTotals.subtotal) * 100
      : 0;
  const previewPaymentStatus = getPreviewPaymentStatus({
    savedInvoice,
    markPaidOnCreate,
    invoiceReference,
    balanceDue: previewTotals.balanceDue,
  });
  const discountPercentage =
    totals.subtotal > 0 ? (totals.discount / totals.subtotal) * 100 : 0;

  const handleSchemeChange = (billingScheme) => {
    setForm((current) => ({ ...current, billingScheme }));
  };

  const handleReset = () => {
    setForm(
      selectedReservation
        ? reservationBillingForm(selectedReservation, defaultVehicle)
        : createBillingForm(defaultVehicle),
    );
    setCustomCharges([]);
    setDispatchChecks([]);
    setMarkPaidOnCreate(false);
    setNotice("");
  };

  const handleSaveDraft = () => {
    try {
      saveIntakeDraft(staffId, "billing", form);
      setDraftAvailable(true);
      setNotice(
        "Limited draft saved for this session for 30 minutes. Customer details and custom charges are excluded.",
      );
    } catch {
      setNotice(displayText.messages.draftSaveFailed);
    }
  };

  const restoreDraft = () => {
    const draft = readIntakeDraft(staffId, "billing");
    setDraftAvailable(Boolean(draft));
    if (!draft) return;
    setForm({
      ...reservationBillingForm(selectedReservation, defaultVehicle),
      ...draft.form,
    });
    setCustomCharges([]);
    setDispatchChecks([]);
    setNotice(
      "Draft restored. Verify the reservation and re-enter excluded details and custom charges.",
    );
  };

  const handlePrint = () => {
    setPrintAfterPreview(false);
    setIsBillPreviewOpen(true);
  };

  const handleGenerateBill = async () => {
    if (savedInvoice && !isLocalMockAdminRecords()) {
      setIsBillPreviewOpen(true);
      return;
    }
    if (!selectedReservation) {
      setIsReservationPickerOpen(true);
      return;
    }
    const submissionForm = markPaidOnCreate
      ? {
          ...form,
          returnPaid: String(toAmount(form.returnPaid) + totals.balanceDue),
        }
      : form;
    const validationNotice = getBillingValidationNotice(
      submissionForm,
      intake,
      displayText,
    );
    if (validationNotice) {
      setNotice(validationNotice);
      return;
    }
    const securityError = rentalFormError(submissionForm, customCharges);
    if (securityError) {
      setNotice(securityError);
      return;
    }
    if (isLocalMockAdminRecords()) {
      setPrintAfterPreview(true);
      setIsBillPreviewOpen(true);
      return;
    }

    const requestId = crypto.randomUUID();
    await saveInvoice({
      form: submissionForm,
      reservationId: selectedReservation.apiId,
      customCharges,
      dispatchChecks,
      requestId,
    });
  };

  const saveInvoice = async (submission) => {
    if (invoiceSubmission.busy.current) return;
    setIsSubmitting(true);
    setNotice("");
    try {
      const { result: invoice, submission: original } =
        await invoiceSubmission.run(submission, createInvoiceInApi);
      setSubmissionFailure(null);
      setInvoiceReference(invoice.reference);
      setSavedInvoice(mapInvoiceRecord(invoice));
      setForm(original.form);
      setCustomCharges(original.customCharges);
      setDispatchChecks(original.dispatchChecks);
      setIsReservationPickerOpen(false);
      setPrintAfterPreview(true);
      setIsBillPreviewOpen(true);
    } catch (error) {
      setSubmissionFailure({ error });
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeBillPreview = () => {
    setPrintAfterPreview(false);
    setIsBillPreviewOpen(false);
    if (invoiceId || invoiceReservationId) {
      if (onReturn) onReturn(ADMIN_PATHS.invoices);
      else onNavigate?.(ADMIN_PATHS.invoices);
    }
  };

  const invoiceDialogRef = useDialogFocus(
    isBillPreviewOpen && Boolean(portalRoot),
    closeBillPreview,
  );
  const paymentDialogRef = useDialogFocus(
    isPaymentCaptureOpen && Boolean(portalRoot),
    () => {
      if (!isRecordingPayment) setIsPaymentCaptureOpen(false);
    },
  );

  const openPaymentCapture = () => {
    setPaymentMethodForCapture(
      paymentDefaults?.method || getPaymentCaptureMethod(savedInvoice, form),
    );
    setPaymentCollectionForCapture(
      paymentDefaults?.collection ?? "AFTER_RETURN",
    );
    setPaymentReferenceForCapture("");
    setPaymentNotice("");
    setIsPaymentCaptureOpen(true);
  };

  const handleMarkInvoicePaid = async () => {
    if (paymentSubmission.pending) {
      if (paymentSubmission.hasPayload)
        await savePayment(paymentSubmission.original);
      else await paymentSubmission.check();
      return;
    }
    if (!savedInvoice || !paymentMethodForCapture) {
      setPaymentNotice(displayText.messages.paymentMethodRequired);
      return;
    }
    const amountRupees = previewTotals.balanceDue;
    if (amountRupees <= 0) {
      setPaymentNotice(displayText.messages.invoiceAlreadyPaid);
      return;
    }

    const referenceError = textError(
      paymentReferenceForCapture,
      "Payment reference",
      100,
    );
    if (referenceError) {
      setPaymentNotice(referenceError);
      return;
    }
    await savePayment({
      invoiceId: getInvoicePaymentIdentifier(savedInvoice),
      method: paymentMethodForCapture,
      collection: paymentCollectionForCapture,
      amountRupees,
      externalReference: paymentReferenceForCapture,
      requestId: crypto.randomUUID(),
    });
  };

  const savePayment = async (submission) => {
    if (paymentSubmission.busy.current) return;
    setIsRecordingPayment(true);
    setPaymentNotice("");
    try {
      const { result, submission: original } = await paymentSubmission.run(
        submission,
        recordInvoicePaymentInApi,
      );
      const recordedPayment = result.payment || {
        method: original.method.toUpperCase(),
        collection: original.collection,
        amountRupees: original.amountRupees,
        paidAt: new Date().toISOString(),
        externalReference: original.externalReference || null,
      };
      if (
        savedInvoice &&
        getInvoicePaymentIdentifier(savedInvoice) === original.invoiceId
      ) {
        setSavedInvoice((current) =>
          mergeInvoicePaymentResult(
            current,
            result,
            original.amountRupees,
            recordedPayment,
          ),
        );
      } else {
        onNavigate?.(
          getInvoicePath(result.invoice?.reference || original.invoiceId),
        );
      }
      setIsPaymentCaptureOpen(false);
      setPaymentNotice(displayText.messages.paymentRecorded);
    } catch (error) {
      setPaymentNotice(error.message || displayText.messages.paymentFailed);
    } finally {
      setIsRecordingPayment(false);
    }
  };

  const handlePreviewPrint = () => {
    window.print();
  };

  const toggleDispatchCheck = (check) => {
    setDispatchChecks((current) =>
      current.includes(check)
        ? current.filter((item) => item !== check)
        : [...current, check],
    );
  };

  const addCustomCharge = () => {
    setCustomCharges((current) => [
      ...current,
      { id: crypto.randomUUID(), label: "", amount: "" },
    ]);
  };

  const handleReservationContinue = async (selected) => {
    // c8 ignore next -- The picker disables Continue until a row is selected.
    if (!selected) return;
    setIsLoadingReservationDetails(true);
    setReservationPickerNotice("");
    try {
      const details = await getAdminReservationById(
        selected.apiId || selected.reservationId,
        undefined,
        permissions,
      );
      if (details.status !== "COMPLETED")
        throw new Error("Only completed reservations can be billed.");
      if (details.activeInvoice) {
        const invoiceReference = getInvoiceReference(details.activeInvoice);
        setExistingBillPath(
          invoiceReference
            ? getInvoicePath(invoiceReference)
            : `${ADMIN_PATHS.invoices}/reservation/${encodeURIComponent(details.reference)}`,
        );
        throw new Error(`${details.reference} already has an active bill.`);
      }
      setSelectedReservation(details);
      setSavedInvoice(null);
      setForm(reservationBillingForm(details, defaultVehicle));
      setCustomCharges([]);
      setDispatchChecks([]);
      setExistingBillPath("");
      setIsReservationPickerOpen(false);
      onNavigate?.(
        `${ADMIN_PATHS.newInvoice}?reservation=${encodeURIComponent(details.reference)}`,
      );
    } catch (error) {
      setReservationPickerNotice(error.message);
    } finally {
      setIsLoadingReservationDetails(false);
    }
  };

  const closeReservationPicker = (path) => {
    onNavigate?.(path || ADMIN_PATHS.invoices);
  };

  const retryReservationContext = () => {
    setInvoicePreviewError(null);
    setInvoicePreviewStatus(
      invoiceId || invoiceReservationId ? "loading" : "idle",
    );
    setIsBillPreviewOpen(false);
    setReservationContext({
      status: "loading",
      reservations: [],
      error: null,
    });
    setReservationContextRetry((count) => count + 1);
  };

  return (
    <>
      {(invoiceId || invoiceReservationId) &&
        invoicePreviewStatus === "loading" &&
        !invoicePreviewError && (
          <AdminContentLoading label="Loading invoice…" />
        )}
      {invoicePreviewError && (
        <ApiErrorScreen
          blocking
          error={invoicePreviewError}
          onBack={() => closeBillPreview()}
          onRetry={retryReservationContext}
        />
      )}
      {isReservationPickerVisible &&
        portalRoot &&
        createPortal(
          <ReservationPickerModal
            error={
              reservationContext.status === "error"
                ? reservationContext.error?.message ||
                  "Reservations could not be loaded. Check your connection and try again."
                : ""
            }
            existingBillPath={existingBillPath}
            isLoading={reservationContext.status === "loading"}
            isContinuing={isLoadingReservationDetails}
            notice={reservationPickerNotice}
            onCancel={closeReservationPicker}
            onContinue={handleReservationContinue}
            onRetry={retryReservationContext}
            reservations={eligibleReservations}
            serverPaging={!isLocalMockAdminRecords()}
          />,
          document.body,
        )}
      {!invoiceId && canWriteBilling && (
        <PendingSubmission
          label="Invoice"
          recovery={invoiceSubmission}
          busy={isSubmitting}
          onRetry={() => saveInvoice(invoiceSubmission.original)}
        />
      )}
      {canWriteBilling && !isBillPreviewOpen && (
        <PendingSubmission
          label="Invoice payment"
          recovery={paymentSubmission}
          busy={isRecordingPayment}
          onRetry={() => savePayment(paymentSubmission.original)}
        />
      )}
      {paymentNotice && !isBillPreviewOpen && (
        <p role="status" className="text-sm text-primary">
          {paymentNotice}
        </p>
      )}
      {submissionFailure && (
        <ApiErrorScreen
          error={submissionFailure.error}
          message="Retry the original invoice to recover its result."
          onRetry={
            invoiceSubmission.hasPayload
              ? () => saveInvoice(invoiceSubmission.original)
              : undefined
          }
          onClose={() => setSubmissionFailure(null)}
        />
      )}
      <div
        className={`billing-form-layout flex w-full flex-col${invoiceId || invoiceReservationId ? " hidden" : ""}`}
      >
        <AdminHeader
          breadcrumbTrail="billing"
          showBadge={false}
          strongDivider
          header={{
            title: displayText.page.title,
            description: displayText.page.description,
          }}
          trailingContent={
            <div
              className="admin-page-status flex items-center gap-2 self-start rounded-DEFAULT border border-primary/30 bg-surface-container-low px-4 py-2 shadow-sm md:self-auto"
              style={{
                borderRadius: 2,
                width: 152,
                height: 44,
                boxSizing: "border-box",
              }}
            >
              <span className="material-symbols-outlined text-primary">
                verified
              </span>
              <span className="font-label-caps text-[10px] uppercase tracking-wider text-primary">
                {displayText.page.headerStatus}
              </span>
            </div>
          }
        />

        {selectedReservation && (
          <section className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-DEFAULT border border-primary/25 bg-surface-container-low px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="material-symbols-outlined text-[20px] text-primary">
                link
              </span>
              <div className="min-w-0">
                <p className="font-label-caps text-[9px] uppercase tracking-widest text-on-surface-variant">
                  Linked reservation
                </p>
                <p className="truncate text-[12px] font-semibold text-on-surface">
                  {selectedReservation.reference} · {form.customerName} ·{" "}
                  {form.vehicle}
                </p>
              </div>
            </div>
            <button
              className="shrink-0 rounded-DEFAULT border border-primary/30 px-3 py-2 font-label-caps text-[10px] font-bold uppercase tracking-wider text-primary transition-colors hover:bg-primary/10"
              onClick={() => {
                setReservationPickerNotice("");
                setExistingBillPath("");
                setIsReservationPickerOpen(true);
              }}
              type="button"
            >
              Change reservation
            </button>
          </section>
        )}

        <div className="mt-6 grid grid-cols-1 items-start gap-gutter lg:grid-cols-12">
          <div className="flex flex-col gap-gutter lg:col-span-8">
            <SectionCard className="relative gap-5">
              <SectionHeader
                icon="directions_car"
                number="01"
                title={displayText.sections.rentalInformation}
                trailing={
                  <span className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] text-primary">
                    {displayText.page.requiredFieldsStatus}
                  </span>
                }
              />
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <DropdownField
                  label={intake.billCreatedByLabel}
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
                  label={intake.billResponsiblePartyLabel}
                  onChange={(value) => updateDropdownField("billTo", value)}
                  options={intake.responsiblePartyOptions}
                  placeholder={intake.responsiblePartyPlaceholder}
                  value={form.billTo}
                />
                <Field
                  label={displayText.fields.customerName.label}
                  name="customerName"
                  onChange={updateField}
                  placeholder={displayText.fields.customerName.placeholder}
                  readOnly={Boolean(selectedReservation)}
                  required
                  value={form.customerName}
                />
                <Field
                  label={displayText.fields.customerPhone.label}
                  name="customerPhone"
                  onChange={updateField}
                  placeholder={displayText.fields.customerPhone.placeholder}
                  readOnly={Boolean(selectedReservation)}
                  required
                  type="tel"
                  value={form.customerPhone}
                />
                <Field
                  label={displayText.fields.bookingId.label}
                  name="bookingId"
                  onChange={updateField}
                  placeholder={displayText.fields.bookingId.placeholder}
                  readOnly={Boolean(selectedReservation)}
                  required
                  value={form.bookingId}
                />
                <Field
                  label={displayText.fields.vehicle.label}
                  name="vehicle"
                  onChange={updateField}
                  placeholder={displayText.fields.vehicle.placeholder}
                  readOnly={Boolean(selectedReservation)}
                  required
                  value={form.vehicle}
                />
                <div className="flex flex-col gap-1 md:col-span-2">
                  <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
                    {displayText.fields.billingScheme.label}
                  </span>
                  <div className="grid grid-cols-1 gap-2 rounded-DEFAULT bg-surface-container-lowest p-1 sm:grid-cols-3">
                    {billingSchemes.map(({ id, icon, label }) => (
                      <button
                        aria-pressed={form.billingScheme === id}
                        className={`flex items-center justify-center gap-2 rounded-DEFAULT px-3 py-2 font-label-caps text-[11px] font-bold uppercase transition-all ${
                          form.billingScheme === id
                            ? "bg-primary text-on-primary shadow-[0_0_15px_color-mix(in_srgb,_var(--admin-primary,_#f2ca50)_20%,_transparent)]"
                            : "text-on-surface-variant hover:text-on-surface"
                        }`}
                        key={id}
                        onClick={() => handleSchemeChange(id)}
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
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="history_toggle_off"
                number="02"
                title={displayText.sections.duration}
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
                  onDateChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      pickupDate: value,
                    }))
                  }
                  onTimeChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      pickupTime: value,
                    }))
                  }
                  time={form.pickupTime}
                />
                <DateTimeField
                  date={form.returnDate}
                  label={displayText.fields.returnDateTime.label}
                  onDateChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      returnDate: value,
                    }))
                  }
                  onTimeChange={(value) =>
                    setForm((current) => ({
                      ...current,
                      returnTime: value,
                    }))
                  }
                  time={form.returnTime}
                />
              </div>
              <div className="flex flex-wrap items-center gap-3 rounded-DEFAULT bg-surface-container-lowest p-3">
                <span className="font-label-caps text-[10px] uppercase tracking-wider text-on-surface-variant">
                  {displayText.summary.computedDuration}
                </span>
                <span className="rounded-full bg-primary/10 px-3 py-1 font-label-caps text-[10px] uppercase tracking-wider text-primary">
                  {duration.valid
                    ? formatContentMessage(displayText.summary.duration, {
                        days: duration.days,
                        hours: duration.extraHours,
                      })
                    : displayText.messages.selectSchedule}
                </span>
                <span className="rounded-full bg-surface-container-high px-3 py-1 font-label-caps text-[10px] uppercase tracking-wider text-on-surface">
                  {duration.valid
                    ? formatContentMessage(displayText.summary.totalHours, {
                        hours: duration.totalHours,
                      })
                    : displayText.messages.durationUnavailable}
                </span>
                {!duration.valid && form.pickupDate && form.returnDate && (
                  <span className="text-[11px] text-error">
                    {displayText.messages.returnBeforePickup}
                  </span>
                )}
              </div>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="account_balance_wallet"
                number="03"
                title={displayText.sections.baseRental}
                trailing={
                  <span className="font-label-caps text-[10px] uppercase tracking-wider text-on-surface-variant">
                    {displayText.messages.automaticCalculation}
                  </span>
                }
              />
              {form.billingScheme === "day" && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <MoneyField
                      label={displayText.fields.dailyRate.label}
                      name="dailyRate"
                      onChange={updateField}
                      placeholder={displayText.fields.dailyRate.placeholder}
                      required
                      value={form.dailyRate}
                    />
                    <MoneyField
                      label={displayText.fields.extraHourRate.label}
                      name="extraHourRate"
                      onChange={updateField}
                      placeholder={displayText.fields.extraHourRate.placeholder}
                      required
                      value={form.extraHourRate}
                    />
                  </div>
                  <div className="rounded-DEFAULT bg-surface-container-lowest p-3">
                    <SummaryRow
                      amount={formatMoney(totals.baseAmount)}
                      className="font-semibold text-primary"
                      label={formatContentMessage(
                        displayText.summary.dayRental,
                        {
                          days: duration.days,
                          hours: duration.extraHours,
                        },
                      )}
                    />
                  </div>
                </>
              )}
              {form.billingScheme === "km" && (
                <>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <Field
                      label={displayText.fields.odometerStart.label}
                      name="odometerStart"
                      onChange={updateField}
                      placeholder={displayText.fields.odometerStart.placeholder}
                      inputMode="numeric"
                      required
                      type="text"
                      value={form.odometerStart}
                    />
                    <Field
                      label={displayText.fields.odometerReturn.label}
                      name="odometerReturn"
                      onChange={updateField}
                      placeholder={
                        displayText.fields.odometerReturn.placeholder
                      }
                      inputMode="numeric"
                      required
                      type="text"
                      value={form.odometerReturn}
                    />
                    <Field
                      label={displayText.fields.includedDistance.label}
                      name="includedDistance"
                      onChange={updateField}
                      placeholder={
                        displayText.fields.includedDistance.placeholder
                      }
                      inputMode="numeric"
                      required
                      type="text"
                      value={form.includedDistance}
                    />
                    <MoneyField
                      label={displayText.fields.extraDistanceRate.label}
                      name="perKmRate"
                      onChange={updateField}
                      placeholder={
                        displayText.fields.extraDistanceRate.placeholder
                      }
                      required
                      value={form.perKmRate}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-3 rounded-DEFAULT bg-surface-container-lowest p-3 sm:grid-cols-3">
                    <SummaryRow
                      amount={formatContentMessage(
                        displayText.summary.distance,
                        {
                          distance: totals.distance,
                        },
                      )}
                      className="text-[12px] text-on-surface-variant"
                      label={displayText.summary.totalDistance}
                    />
                    <SummaryRow
                      amount={formatContentMessage(
                        displayText.summary.distance,
                        {
                          distance: totals.extraDistance,
                        },
                      )}
                      className="text-[12px] text-on-surface-variant"
                      label={displayText.summary.chargeableDistance}
                    />
                    <SummaryRow
                      amount={formatMoney(totals.baseAmount)}
                      className="font-semibold text-primary"
                      label={displayText.summary.distanceCharge}
                    />
                  </div>
                </>
              )}
              {form.billingScheme === "package" && (
                <>
                  <MoneyField
                    label={displayText.fields.packagePrice.label}
                    name="packageAmount"
                    onChange={updateField}
                    placeholder={displayText.fields.packagePrice.placeholder}
                    required
                    value={form.packageAmount}
                  />
                  <div className="rounded-DEFAULT bg-surface-container-lowest p-3">
                    <SummaryRow
                      amount={formatMoney(totals.baseAmount)}
                      className="font-semibold text-primary"
                      label={displayText.summary.packageAmount}
                    />
                  </div>
                </>
              )}
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="receipt"
                number="04"
                title={displayText.sections.additionalCharges}
                trailing={
                  <span className="rounded-full border border-primary/20 bg-surface-container-lowest px-3 py-1 font-label-caps text-[10px] uppercase tracking-wider text-primary">
                    {displayText.charges.heading}{" "}
                    {formatMoney(totals.additionalCharges)}
                  </span>
                }
              />
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {chargeTypes.map(
                  ({ id, icon, label, description, amountField }) => (
                    <div
                      className="flex items-center gap-2 bg-surface-container-lowest p-2.5"
                      key={id}
                    >
                      <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                        {icon}
                      </span>
                      <label className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="text-[12px] text-on-surface">
                          {label}
                        </span>
                        <span className="font-label-caps text-[9px] text-secondary">
                          {description}
                        </span>
                      </label>
                      <input
                        aria-label={formatContentMessage(
                          displayText.charges.amountLabel,
                          { label },
                        )}
                        className="billing-input w-20 bg-surface-container px-2 py-2 text-[13px] text-on-surface focus:outline-none focus:ring-1 focus:ring-primary"
                        inputMode="numeric"
                        name={amountField}
                        onChange={(event) => {
                          event.target.value = event.target.value.replace(
                            /\D/g,
                            "",
                          );
                          updateField(event);
                        }}
                        placeholder={displayText.charges.amountPlaceholder}
                        type="text"
                        value={form[amountField]}
                        style={{ borderRadius: "5px" }}
                      />
                    </div>
                  ),
                )}
              </div>
              <div className="flex flex-col gap-3">
                {customCharges.map((charge) => (
                  <div
                    className="grid grid-cols-1 items-end gap-2 rounded-DEFAULT bg-surface-container-lowest p-2.5 sm:grid-cols-[1fr_180px_auto]"
                    key={charge.id}
                  >
                    <Field
                      label={displayText.fields.customChargeDescription.label}
                      onChange={(event) =>
                        updateCustomCharge(
                          charge.id,
                          "label",
                          event.target.value,
                        )
                      }
                      placeholder={
                        displayText.fields.customChargeDescription.placeholder
                      }
                      value={charge.label}
                    />
                    <MoneyField
                      label={displayText.fields.customChargeAmount.label}
                      onChange={(event) =>
                        updateCustomCharge(
                          charge.id,
                          "amount",
                          event.target.value,
                        )
                      }
                      placeholder={
                        displayText.fields.customChargeAmount.placeholder
                      }
                      value={charge.amount}
                    />
                    <button
                      aria-label={displayText.actions.removeCustomCharge}
                      className="flex h-10 items-center justify-center rounded-DEFAULT px-3 text-error hover:bg-surface-container"
                      onClick={() =>
                        setCustomCharges((current) =>
                          current.filter((item) => item.id !== charge.id),
                        )
                      }
                      type="button"
                    >
                      <span className="material-symbols-outlined">delete</span>
                    </button>
                  </div>
                ))}
              </div>
              <button
                className="flex w-full items-center justify-center gap-1.5 rounded-DEFAULT bg-surface-container py-2 font-label-caps text-[11px] uppercase tracking-wider text-primary transition-colors hover:bg-surface-container-high"
                onClick={addCustomCharge}
                type="button"
              >
                <span className="material-symbols-outlined text-[16px]">
                  add_circle
                </span>
                {displayText.actions.addCustomCharge}
              </button>
            </SectionCard>

            <SectionCard>
              <SectionHeader
                icon="payments"
                number="05"
                title={displayText.sections.depositsAndDiscounts}
                trailing={
                  <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
                    security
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
                  label={displayText.fields.returnPayment.label}
                  name="returnPaid"
                  onChange={updateField}
                  placeholder={displayText.fields.returnPayment.placeholder}
                  value={form.returnPaid}
                />
                <MoneyField
                  label={displayText.fields.securityDeposit.label}
                  name="securityDeposit"
                  onChange={updateField}
                  placeholder={displayText.fields.securityDeposit.placeholder}
                  value={form.securityDeposit}
                />
                <DropdownField
                  label={displayText.fields.paymentMethod.label}
                  onChange={(value) =>
                    updateDropdownField("paymentMode", value)
                  }
                  options={paymentModes.map((mode) => ({
                    value: mode.id,
                    label: mode.label,
                  }))}
                  placeholder={displayText.fields.paymentMethod.placeholder}
                  value={form.paymentMode}
                />
                <MoneyField
                  label={displayText.fields.discount.label}
                  name="discount"
                  onChange={updateField}
                  placeholder={displayText.fields.discount.placeholder}
                  value={form.discount}
                />
                <Field
                  label={displayText.fields.gstRate.label}
                  name="gstRate"
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  onChange={updateField}
                  placeholder={displayText.fields.gstRate.placeholder}
                  value={form.gstRate}
                />
              </div>
              <div className="mt-4 flex flex-col gap-2">
                <label className="flex min-h-12 cursor-pointer items-center gap-3 rounded-DEFAULT border border-primary/30 bg-primary/5 px-3 py-2 text-[13px] font-semibold text-on-surface">
                  <span className="mr-auto">
                    {displayText.fields.paymentReceivedInFull.label}
                  </span>
                  <span
                    aria-hidden="true"
                    className={
                      markPaidOnCreate
                        ? "text-primary"
                        : "text-on-surface-variant"
                    }
                  >
                    {markPaidOnCreate
                      ? displayText.fields.paymentReceivedInFull.yes
                      : displayText.fields.paymentReceivedInFull.no}
                  </span>
                  <input
                    aria-label={displayText.fields.paymentReceivedInFull.label}
                    checked={markPaidOnCreate}
                    className="peer sr-only"
                    onChange={(event) =>
                      setMarkPaidOnCreate(event.target.checked)
                    }
                    role="switch"
                    type="checkbox"
                  />
                  <span
                    aria-hidden="true"
                    className="relative h-[25px] w-[45px] shrink-0 rounded-full border border-white/30 bg-surface-container-high after:absolute after:top-1/2 after:left-[3px] after:size-[17.5px] after:-translate-y-1/2 after:rounded-full after:bg-on-surface after:transition-transform peer-checked:bg-primary peer-checked:after:translate-x-5 peer-checked:after:bg-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary"
                  />
                </label>
                <p className="px-3 text-[11px] text-on-surface-variant">
                  {markPaidOnCreate
                    ? formatContentMessage(
                        displayText.fields.paymentReceivedInFull.enabled,
                        { amount: formatMoney(totals.balanceDue) },
                      )
                    : displayText.fields.paymentReceivedInFull.help}
                </p>
              </div>
            </SectionCard>
          </div>

          <aside className="sticky top-24 flex flex-col gap-gutter lg:col-span-4">
            <SectionCard>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-primary">
                    receipt_long
                  </span>
                  <div>
                    <span className="block font-label-caps text-[14px] uppercase tracking-widest text-primary">
                      {displayText.sections.total}
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2 text-[13px] text-on-surface-variant">
                <SummaryRow
                  amount={formatMoney(totals.baseAmount)}
                  label={displayText.summary.baseRental}
                />
                <SummaryRow
                  amount={formatMoney(totals.additionalCharges)}
                  label={displayText.summary.additionalCharges}
                />
                <div className="my-0.5 h-px w-full bg-surface-container-high" />
                <SummaryRow
                  amount={formatMoney(totals.subtotal)}
                  className="font-semibold text-on-surface"
                  label={displayText.summary.subtotal}
                />
                <SummaryRow
                  amount={`-${formatMoney(totals.discount)}`}
                  label={displayText.summary.discount}
                />
                <div className="my-0.5 h-px w-full bg-surface-container-high" />
                <SummaryRow
                  amount={formatMoney(totals.grossTotal)}
                  className="text-[14px] font-semibold text-on-surface"
                  amountClass="text-[18px] font-bold text-primary"
                  label={displayText.summary.grossTotal}
                />
              </div>
              <div className="flex flex-col gap-2 rounded-DEFAULT bg-surface-container-low p-3.5 text-[12px]">
                <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
                  {displayText.summary.paymentSummary}
                </span>
                <SummaryRow
                  amount={`-${formatMoney(paymentOnCreateTotals.advancePaid)}`}
                  label={displayText.summary.advancePaid}
                />
                <SummaryRow
                  amount={`-${formatMoney(paymentOnCreateTotals.returnPaid)}`}
                  label={displayText.summary.returnPaid}
                />
                <SummaryRow
                  amount={formatMoney(paymentOnCreateTotals.totalPaid)}
                  className="border-t border-surface-container pt-2 font-semibold text-on-surface"
                  label={displayText.summary.totalPaid}
                />
                <SummaryRow
                  amount={formatMoney(paymentOnCreateTotals.balanceDue)}
                  className="font-semibold text-primary"
                  label={displayText.summary.balanceDue}
                />
              </div>
              <div
                className="flex flex-col gap-1 rounded-DEFAULT p-4 shadow-lg"
                style={{
                  background:
                    "linear-gradient(135deg, var(--admin-primary, #e4be4a) 0%, var(--admin-primary-container, #d4af37) 45%, var(--admin-primary, #b58d22) 100%)",
                  color: "var(--admin-on-primary, #1a1500)",
                  border:
                    "1px solid color-mix(in srgb, var(--admin-primary, #fff0a0) 40%, transparent)",
                  boxShadow:
                    "0 10px 25px color-mix(in srgb, var(--admin-primary-container, #d4af37) 30%, transparent), inset 0 1px 2px color-mix(in srgb, var(--admin-on-surface, #ffffff) 60%, transparent)",
                }}
              >
                <span className="font-label-caps text-[10px] font-bold uppercase tracking-widest">
                  {displayText.summary.totalBill}
                </span>
                <span className="text-[28px] font-bold tracking-tight">
                  {formatMoney(totals.grossTotal)}
                </span>
              </div>
            </SectionCard>

            <div
              className="relative my-1 overflow-hidden rounded-DEFAULT p-4 shadow-xl"
              style={{
                background:
                  "radial-gradient(circle at 100% 0%, color-mix(in srgb, var(--admin-primary, #f2ca50) 22%, transparent) 0%, transparent 60%), linear-gradient(135deg, color-mix(in srgb, var(--admin-surface-container, #262114) 95%, transparent) 0%, color-mix(in srgb, var(--admin-surface-container-lowest, #14120e) 98%, transparent) 100%)",
                border:
                  "1.5px solid color-mix(in srgb, var(--admin-primary, #f2ca50) 45%, transparent)",
                boxShadow:
                  "0 12px 35px -8px rgba(0, 0, 0, 0.8), 0 0 25px color-mix(in srgb, var(--admin-primary-container, #d4af37) 18%, transparent), inset 0 1px 1px color-mix(in srgb, var(--admin-primary, #ffeba0) 30%, transparent)",
              }}
            >
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-primary">
                  <span className="material-symbols-outlined text-[16px]">
                    military_tech
                  </span>
                  <span className="font-label-caps text-[10px] font-bold uppercase tracking-wider">
                    {totals.discount > 0
                      ? displayText.discount.appliedTitle
                      : displayText.discount.summaryTitle}
                  </span>
                  <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary shadow-sm">
                    <span className="material-symbols-outlined text-[14px]">
                      verified
                    </span>
                  </div>
                </div>
                <span className="rounded-full bg-primary px-2 py-0.5 font-label-caps text-[9px] font-bold uppercase tracking-wider text-on-primary shadow-sm">
                  {discountPercentage.toFixed(1)}
                  {displayText.discount.savedSuffix}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex flex-col">
                  <span className="font-label-caps text-[10px] uppercase tracking-widest text-secondary">
                    {displayText.discount.total}
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span
                      className="text-[26px] font-bold leading-none tracking-tight text-primary"
                      style={{
                        textShadow:
                          "0 0 18px color-mix(in srgb, var(--admin-primary, #f2ca50) 40%, transparent)",
                      }}
                    >
                      {formatMoney(totals.discount)}
                    </span>
                    <span className="font-label-caps text-[11px] font-semibold text-primary">
                      {totals.discount > 0
                        ? displayText.discount.flatSavings
                        : displayText.discount.savings}
                    </span>
                  </div>
                </div>
                {/* <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary shadow-sm">
                      <span className="material-symbols-outlined text-[20px]">
                        verified
                      </span>
                    </div> */}
              </div>
              <div className="mt-2 flex flex-col gap-0.5 border-t border-primary/20 pt-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-on-surface">
                    {formatContentMessage(displayText.discount.applied, {
                      percentage: discountPercentage.toFixed(1),
                    })}
                  </span>
                  <span className="font-semibold text-primary">
                    -{formatMoney(totals.discount)}
                  </span>
                </div>
                <span className="font-label-caps text-[9px] text-secondary">
                  {displayText.discount.explanation}
                </span>
              </div>
            </div>

            <SectionCard>
              <span className="font-label-caps text-label-caps uppercase tracking-widest text-primary">
                {displayText.sections.checklistHeading}
              </span>
              {dispatchCheckItems.map((check) => (
                <label
                  className="flex cursor-pointer items-center justify-between gap-3 text-[13px] text-on-surface"
                  key={check.id}
                >
                  <span>{check.label}</span>
                  <input
                    checked={dispatchChecks.includes(check.id)}
                    className="h-4 w-4 accent-[var(--admin-primary,_#f2ca50)]"
                    onChange={() => toggleDispatchCheck(check.id)}
                    type="checkbox"
                  />
                </label>
              ))}
            </SectionCard>
          </aside>
        </div>

        <div className="billing-actions sticky bottom-0 z-30 mt-6 flex flex-col items-center justify-between gap-3 rounded-DEFAULT border border-primary/20 px-4 py-3 shadow-2xl backdrop-blur-xl sm:flex-row sm:px-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="flex items-center gap-1.5 rounded-DEFAULT border border-white/10 px-3 py-2 font-label-caps text-[10px] uppercase tracking-wider text-on-surface-variant transition-colors hover:text-on-surface"
              onClick={handleReset}
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">
                restart_alt
              </span>
              {displayText.actions.resetForm}
            </button>
            <button
              className="flex items-center gap-1.5 rounded-DEFAULT border border-primary/20 bg-surface-container px-3 py-2 font-label-caps text-[10px] uppercase tracking-wider text-on-surface transition-colors hover:bg-surface-container-high"
              onClick={handleSaveDraft}
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">
                save
              </span>
              {displayText.actions.saveDraft}
            </button>
            {draftAvailable &&
              selectedReservation &&
              !invoiceId &&
              !invoiceSubmission.pending && (
                <button
                  type="button"
                  onClick={restoreDraft}
                  className="text-sm text-primary"
                >
                  Restore draft
                </button>
              )}
            {notice && (
              <span aria-live="polite" className="text-[10px] text-primary">
                {notice}
              </span>
            )}
          </div>
          <div className="flex w-full flex-wrap justify-end gap-2 sm:w-auto">
            <button
              className="flex items-center gap-1.5 rounded-DEFAULT border border-primary/30 bg-surface-container px-3 py-2 font-label-caps text-[10px] uppercase tracking-wider text-primary transition-colors hover:bg-surface-container-high"
              onClick={handlePrint}
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">
                visibility
              </span>
              {displayText.actions.preview}
            </button>
            <button
              className="flex items-center gap-2 rounded-DEFAULT border border-primary/50 bg-primary px-4 py-2 text-[10px] font-bold uppercase tracking-wider text-on-primary shadow-[0_0_20px_color-mix(in_srgb,_var(--admin-primary,_#f2ca50)_20%,_transparent)] transition-all hover:bg-primary-fixed sm:px-5"
              disabled={isSubmitting || Boolean(invoiceSubmission.pending)}
              onClick={handleGenerateBill}
              type="button"
            >
              <span className="material-symbols-outlined text-[16px]">
                picture_as_pdf
              </span>
              {isSubmitting ? "Saving…" : displayText.actions.createBill}
            </button>
          </div>
        </div>
      </div>
      {isBillPreviewOpen &&
        portalRoot &&
        createPortal(
          <>
            <div className="billing-page billing-invoice-overlay">
              <div
                aria-labelledby="billing-invoice-title"
                aria-modal="true"
                className="billing-invoice-dialog"
                ref={invoiceDialogRef}
                tabIndex={-1}
                role="dialog"
              >
                <div className="billing-invoice-toolbar">
                  <div>
                    <span className="billing-invoice-toolbar-eyebrow">
                      {displayText.preview.eyebrow}
                    </span>
                    <h1 id="billing-invoice-title">
                      {displayText.preview.title}
                    </h1>
                    <p>{displayText.preview.description}</p>
                  </div>
                  <div className="billing-invoice-toolbar-actions">
                    {canWriteBilling && (
                      <PendingSubmission
                        label="Invoice payment"
                        recovery={paymentSubmission}
                        busy={isRecordingPayment}
                        onRetry={() => savePayment(paymentSubmission.original)}
                      />
                    )}
                    {savedInvoice?.status === "PENDING" && canWriteBilling ? (
                      <button
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-DEFAULT border border-emerald-500/40 bg-emerald-500/10 px-3 text-[11px] font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
                        onClick={openPaymentCapture}
                        disabled={Boolean(paymentSubmission.pending)}
                        type="button"
                      >
                        <span className="material-symbols-outlined billing-mark-paid-icon">
                          currency_rupee
                        </span>
                        {displayText.actions.markAsPaid}
                      </button>
                    ) : savedInvoice?.status === "PAID" ? (
                      <span
                        aria-label="Invoice payment status: Paid"
                        className="reservation-completed-badge"
                        role="status"
                      >
                        <span
                          aria-hidden="true"
                          className="material-symbols-outlined text-[17px]"
                        >
                          verified
                        </span>
                        {displayText.preview.paymentStatusLabels.PAID}
                      </span>
                    ) : savedInvoice?.status === "VOID" ? (
                      <span
                        aria-label="Invoice status: Voided"
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-3 text-[11px] font-semibold text-rose-300"
                        role="status"
                      >
                        <span
                          aria-hidden="true"
                          className="material-symbols-outlined text-[16px]"
                        >
                          block
                        </span>
                        {displayText.preview.paymentStatusLabels.VOID}
                      </span>
                    ) : null}
                    <button
                      className="billing-invoice-print"
                      onClick={handlePreviewPrint}
                      type="button"
                    >
                      <span className="material-symbols-outlined">
                        download
                      </span>
                      {displayText.actions.printPdf}
                    </button>
                    <button
                      aria-label={displayText.actions.closePreview}
                      className="inline-flex h-[38px] w-[38px] items-center justify-center text-outline transition-colors hover:bg-surface-container hover:text-on-surface"
                      onClick={closeBillPreview}
                      title={displayText.actions.closePreview}
                      type="button"
                    >
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined text-[18px]"
                      >
                        close
                      </span>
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
                        {invoiceReference ||
                          form.bookingId ||
                          displayText.preview.defaultInvoiceReference}
                      </strong>
                      <small>
                        {new Intl.DateTimeFormat("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        }).format(
                          savedInvoice?.issuedAt
                            ? new Date(savedInvoice.issuedAt)
                            : new Date(),
                        )}
                      </small>
                    </div>
                  </header>

                  <ReservationGreeting
                    form={form}
                    confirmed
                    variant="billing"
                    invoiceReference={invoiceReference}
                    paymentStatus={previewPaymentStatus}
                    pdfMode={printAfterPreview}
                  />

                  <div className="billing-invoice-layout">
                    <div className="billing-invoice-main-column">
                      <InvoiceCard>
                        <InvoiceSectionTitle
                          icon="directions_car"
                          title={displayText.sections.rentalInformation}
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
                            label={intake.billResponsiblePartyLabel}
                            value={
                              intake.responsiblePartyOptions.find(
                                (option) => option.value === form.billTo,
                              )?.label || displayText.preview.emptyValue
                            }
                          />
                          <InvoiceField
                            label={intake.billCreatedByLabel}
                            value={
                              intake.createdByOptions.find(
                                (option) => option.value === form.createdBy,
                              )?.label || displayText.preview.emptyValue
                            }
                          />
                          <InvoiceField
                            label={displayText.preview.fields.customerEmail}
                            value={form.customerEmail}
                          />
                          <InvoiceField
                            label={displayText.fields.bookingId.label}
                            value={form.bookingId}
                          />
                          <InvoiceField
                            label={displayText.fields.vehicle.label}
                            value={form.vehicle}
                          />
                          <InvoiceField
                            label={displayText.preview.fields.billingScheme}
                            value={
                              form.billingScheme === "day"
                                ? displayText.preview.billingSchemeLabels.day
                                : form.billingScheme === "km"
                                  ? displayText.preview.billingSchemeLabels.km
                                  : displayText.preview.billingSchemeLabels
                                      .package
                            }
                          />
                        </div>
                      </InvoiceCard>

                      <InvoiceCard>
                        <InvoiceSectionTitle
                          icon="history_toggle_off"
                          title={displayText.sections.duration}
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
                        </div>
                      </InvoiceCard>

                      <InvoiceCard>
                        <InvoiceSectionTitle
                          icon="account_balance_wallet"
                          title={displayText.sections.baseRental}
                        />
                        <div className="billing-invoice-fields">
                          {form.billingScheme === "day" && (
                            <>
                              <InvoiceField
                                label={displayText.preview.fields.dailyRate}
                                value={formatContentMessage(
                                  displayText.preview.dailyRate,
                                  {
                                    amount: form.dailyRate
                                      ? formatMoney(toAmount(form.dailyRate))
                                      : displayText.preview.emptyValue,
                                  },
                                )}
                              />
                              <InvoiceField
                                label={displayText.preview.fields.extraHourRate}
                                value={formatContentMessage(
                                  displayText.preview.hourlyRate,
                                  {
                                    amount: form.extraHourRate
                                      ? formatMoney(
                                          toAmount(form.extraHourRate),
                                        )
                                      : displayText.preview.emptyValue,
                                  },
                                )}
                              />
                              <InvoiceField
                                label={
                                  displayText.preview.summary.durationCharge
                                }
                                value={formatMoney(previewTotals.baseAmount)}
                              />
                            </>
                          )}
                          {form.billingScheme === "km" && (
                            <>
                              <InvoiceField
                                label={displayText.preview.fields.odometerStart}
                                value={formatContentMessage(
                                  displayText.summary.distance,
                                  {
                                    distance:
                                      form.odometerStart ||
                                      displayText.preview.emptyValue,
                                  },
                                )}
                              />
                              <InvoiceField
                                label={
                                  displayText.preview.fields.odometerReturn
                                }
                                value={formatContentMessage(
                                  displayText.summary.distance,
                                  {
                                    distance:
                                      form.odometerReturn ||
                                      displayText.preview.emptyValue,
                                  },
                                )}
                              />
                              <InvoiceField
                                label={displayText.preview.fields.distance}
                                value={formatContentMessage(
                                  displayText.preview.distance,
                                  {
                                    distance: previewTotals.distance,
                                    chargeableDistance:
                                      previewTotals.extraDistance,
                                  },
                                )}
                              />
                              <InvoiceField
                                label={
                                  displayText.preview.summary.distanceCharge
                                }
                                value={formatMoney(previewTotals.baseAmount)}
                              />
                            </>
                          )}
                          {form.billingScheme === "package" && (
                            <>
                              <InvoiceField
                                label={displayText.preview.fields.packagePrice}
                                value={
                                  form.packageAmount
                                    ? formatMoney(toAmount(form.packageAmount))
                                    : displayText.preview.emptyValue
                                }
                              />
                              <InvoiceField
                                label={
                                  displayText.preview.summary.packageCharge
                                }
                                value={formatMoney(previewTotals.baseAmount)}
                              />
                            </>
                          )}
                        </div>
                      </InvoiceCard>

                      <InvoiceCard>
                        <InvoiceSectionTitle
                          icon="receipt"
                          title={displayText.sections.additionalCharges}
                        />
                        <div className="billing-invoice-lines">
                          {chargeTypes.map(({ amountField, label, id }) => (
                            <InvoiceRow
                              key={id}
                              label={label}
                              value={formatMoney(toAmount(form[amountField]))}
                            />
                          ))}
                          {customCharges.map((charge) => (
                            <InvoiceRow
                              key={charge.id}
                              label={
                                charge.label ||
                                displayText.charges.defaultDescription
                              }
                              value={formatMoney(toAmount(charge.amount))}
                            />
                          ))}
                        </div>
                      </InvoiceCard>

                      <InvoiceCard>
                        <InvoiceSectionTitle
                          icon="payments"
                          title={displayText.sections.depositsAndDiscounts}
                        />
                        <div className="billing-invoice-fields">
                          <InvoiceField
                            label={displayText.preview.fields.advancePayment}
                            value={formatMoney(previewTotals.advancePaid)}
                          />
                          <InvoiceField
                            label={displayText.summary.returnPaid}
                            value={formatMoney(previewTotals.returnPaid)}
                          />
                          <InvoiceField
                            label={displayText.preview.fields.securityDeposit}
                            value={formatMoney(toAmount(form.securityDeposit))}
                          />
                        </div>
                      </InvoiceCard>
                    </div>

                    <aside className="billing-invoice-side-column">
                      <InvoiceCard>
                        <InvoiceSectionTitle
                          icon="receipt_long"
                          title={displayText.sections.total}
                        />
                        <div className="billing-invoice-lines">
                          <InvoiceRow
                            label={displayText.summary.baseRental}
                            value={formatMoney(previewTotals.baseAmount)}
                          />
                          <InvoiceRow
                            label={displayText.summary.additionalCharges}
                            value={formatMoney(previewTotals.additionalCharges)}
                          />
                          <InvoiceRow
                            label={displayText.summary.subtotal}
                            value={formatMoney(previewTotals.subtotal)}
                            emphasis
                          />
                          <InvoiceRow
                            label={displayText.summary.discount}
                            value={`-${formatMoney(previewTotals.discount)}`}
                          />
                          {previewTotals.gst > 0 && (
                            <InvoiceRow
                              label={formatContentMessage(
                                displayText.summary.gst,
                                {
                                  rate: toAmount(form.gstRate),
                                },
                              )}
                              value={formatMoney(previewTotals.gst)}
                            />
                          )}
                          <InvoiceRow
                            label={displayText.summary.grossTotal}
                            value={formatMoney(previewTotals.grossTotal)}
                            emphasis
                          />
                        </div>
                        <div className="billing-invoice-payment-summary">
                          <span>
                            {displayText.preview.summary.paymentSummary}
                          </span>
                          <InvoiceRow
                            label={displayText.summary.advancePaid}
                            value={`-${formatMoney(previewTotals.advancePaid)}`}
                          />
                          <InvoiceRow
                            label={displayText.summary.returnPaid}
                            value={`-${formatMoney(previewTotals.returnPaid)}`}
                          />
                          <InvoiceRow
                            label={displayText.summary.totalPaid}
                            value={formatMoney(previewTotals.totalPaid)}
                            emphasis
                          />
                          <InvoiceRow
                            label={displayText.summary.balanceDue}
                            value={formatMoney(previewTotals.balanceDue)}
                            emphasis
                          />
                        </div>
                        <div className="billing-invoice-total">
                          <span>{displayText.summary.totalBill}</span>
                          <strong>
                            {formatMoney(previewTotals.grossTotal)}
                          </strong>
                        </div>
                      </InvoiceCard>

                      <InvoiceCard className="billing-invoice-discount-card">
                        <InvoiceSectionTitle
                          icon="military_tech"
                          title={displayText.preview.sections.discount}
                        />
                        <div className="billing-invoice-discount-total">
                          <strong>{formatMoney(previewTotals.discount)}</strong>
                          <span>
                            {previewDiscountPercentage.toFixed(1)}
                            {displayText.discount.savedSuffix}
                          </span>
                        </div>
                        <InvoiceRow
                          label={formatContentMessage(
                            displayText.discount.applied,
                            {
                              percentage: previewDiscountPercentage.toFixed(1),
                            },
                          )}
                          value={`-${formatMoney(previewTotals.discount)}`}
                        />
                      </InvoiceCard>

                      <InvoiceCard>
                        <InvoiceSectionTitle
                          icon="fact_check"
                          title={displayText.preview.sections.checklist}
                        />
                        <div className="billing-invoice-lines">
                          {dispatchCheckItems.map((check) => (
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
                    </aside>
                  </div>
                  <footer className="billing-invoice-footer">
                    <span>{displayText.preview.footer}</span>
                    <nav
                      aria-label={displayText.preview.contactLinksLabel}
                      className="billing-invoice-social-links"
                    >
                      {invoiceSocialLinks.map(({ id, label, url, icon }) => (
                        <a
                          aria-label={label}
                          className="billing-invoice-social-link"
                          href={url}
                          key={id}
                          rel={
                            url.startsWith("http") ? "noreferrer" : undefined
                          }
                          target={url.startsWith("http") ? "_blank" : undefined}
                          title={label}
                        >
                          <span className="material-symbols-outlined">
                            {icon}
                          </span>
                          <span>{label}</span>
                        </a>
                      ))}
                    </nav>
                  </footer>
                </article>
              </div>
            </div>
            {isPaymentCaptureOpen && (
              <div className="billing-payment-overlay">
                <section
                  aria-labelledby="billing-payment-capture-title"
                  aria-modal="true"
                  className="billing-payment-dialog"
                  ref={paymentDialogRef}
                  tabIndex={-1}
                  role="dialog"
                >
                  <header className="billing-payment-dialog-header">
                    <div>
                      <span className="billing-payment-dialog-eyebrow">
                        {displayText.preview.eyebrow}
                      </span>
                      <h2 id="billing-payment-capture-title">
                        {displayText.preview.markPaidTitle}
                      </h2>
                      <p>
                        {displayText.preview.markPaidDescription}{" "}
                        {formatMoney(previewTotals.balanceDue)}
                      </p>
                    </div>
                    <button
                      aria-label={displayText.actions.cancelPayment}
                      className="billing-payment-dialog-close"
                      disabled={isRecordingPayment}
                      onClick={() => setIsPaymentCaptureOpen(false)}
                      type="button"
                    >
                      <span
                        aria-hidden="true"
                        className="material-symbols-outlined"
                      >
                        close
                      </span>
                    </button>
                  </header>
                  <div className="billing-payment-dialog-fields">
                    <DropdownField
                      label={displayText.fields.paymentMethod.label}
                      onChange={setPaymentMethodForCapture}
                      options={paymentModes.map((mode) => ({
                        value: mode.id,
                        label: mode.label,
                      }))}
                      placeholder={displayText.fields.paymentMethod.placeholder}
                      value={paymentMethodForCapture}
                    />
                    <DropdownField
                      label={displayText.fields.paymentCollection.label}
                      onChange={setPaymentCollectionForCapture}
                      options={[
                        {
                          value: "AT_RETURN",
                          label: displayText.fields.paymentCollection.atReturn,
                        },
                        {
                          value: "AFTER_RETURN",
                          label:
                            displayText.fields.paymentCollection.afterReturn,
                        },
                      ]}
                      placeholder={displayText.fields.paymentCollection.label}
                      value={paymentCollectionForCapture}
                    />
                    <Field
                      label={displayText.fields.paymentReference.label}
                      name="paymentReference"
                      onChange={(event) =>
                        setPaymentReferenceForCapture(event.target.value)
                      }
                      placeholder={
                        displayText.fields.paymentReference.placeholder
                      }
                      value={paymentReferenceForCapture}
                    />
                  </div>
                  {paymentNotice && (
                    <p className="billing-payment-dialog-error" role="alert">
                      {paymentNotice}
                    </p>
                  )}
                  <footer className="billing-payment-dialog-actions">
                    <button
                      className="billing-payment-cancel"
                      disabled={isRecordingPayment}
                      onClick={() => setIsPaymentCaptureOpen(false)}
                      type="button"
                    >
                      {displayText.actions.cancelPayment}
                    </button>
                    <button
                      className="billing-payment-confirm"
                      disabled={isRecordingPayment || !paymentMethodForCapture}
                      onClick={handleMarkInvoicePaid}
                      type="button"
                    >
                      {isRecordingPayment
                        ? displayText.actions.recordingPayment
                        : displayText.actions.confirmPayment}
                    </button>
                  </footer>
                </section>
              </div>
            )}
          </>,
          portalRoot,
        )}
    </>
  );
}
