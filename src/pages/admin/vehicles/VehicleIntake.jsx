import { isPlainText, safeHttpUrl } from "../../../utils/input-validation.js";
import PendingSubmission from "../shared/PendingSubmission.jsx";
import usePendingSubmission from "../shared/use-pending-submission.js";
import { submitIdempotentRequest } from "../../../services/admin/idempotent-request.js";
/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useState } from "react";
import AdminHeader from "../layout/AdminHeader.jsx";
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
import ApiErrorScreen from "../../../components/ApiErrorScreen/ApiErrorScreen.jsx";
import { Field, DropdownField } from "../shared/AdminFormComponents.jsx";
import { useAdminContent } from "../shared/admin-content-context.js";
import { apiRequest } from "../../../services/api-client.js";
import { isLocalMockAdminRecords } from "../../../services/admin/records-mode.js";
import { getAdminVehicles } from "../../../services/admin/records.js";
import { PAGES_FUNCTION_ENDPOINTS } from "../../../../config/api-endpoints.js";
import { ADMIN_PATHS } from "../admin-routes.js";
import "../settings/AdminSettings.scss";
import "./VehicleIntake.scss";

export default function VehicleIntake({ onNavigate, vehicleId }) {
  const { pages } = useAdminContent();
  const header = pages[vehicleId ? "vehicle-edit" : "vehicle-intake"];
  const [content, setContent] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const [tabId, setTabId] = useState(null);
  const [values, setValues] = useState({});
  const [original, setOriginal] = useState({});
  const [recordLoaded, setRecordLoaded] = useState(!vehicleId);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const submission = usePendingSubmission("vehicle-create");

  useEffect(() => {
    const controller = new AbortController();
    apiRequest(PAGES_FUNCTION_ENDPOINTS.adminForms + "/vehicle", {
      signal: controller.signal,
    })
      .then(({ content: form }) => {
        if (
          !form?.tabs?.length ||
          !form.actions ||
          !form.messages ||
          !form.placeholders ||
          !form.tabs.every((tab) => tab.id && Array.isArray(tab.fields))
        ) {
          throw new Error("Invalid vehicle form response.");
        }
        setContent(form);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setLoadError(failure);
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (!vehicleId) return;
    const controller = new AbortController();
    const load = isLocalMockAdminRecords()
      ? getAdminVehicles(controller.signal).then((items) =>
          items.find((item) => item.id === vehicleId),
        )
      : apiRequest(
          PAGES_FUNCTION_ENDPOINTS.vehicles +
            "/" +
            encodeURIComponent(vehicleId),
          {
            signal: controller.signal,
          },
        ).then((response) => response.data);
    load
      .then((vehicle) => {
        if (!vehicle) throw new Error("Vehicle not found.");
        const initial = Object.fromEntries(
          Object.entries(vehicle)
            .filter(
              ([, value]) =>
                typeof value === "string" ||
                typeof value === "number" ||
                value == null,
            )
            .map(([key, value]) => [key, value == null ? "" : String(value)]),
        );
        if (/^(5[- ]speed )?manual$/i.test(initial.transmission))
          initial.transmission = "Manual";
        if (/^(\d+[- ]speed )?automatic$/i.test(initial.transmission))
          initial.transmission = "Automatic";
        setValues(initial);
        setOriginal(initial);
        setRecordLoaded(true);
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setLoadError(failure);
      });
    return () => controller.abort();
  }, [vehicleId, attempt]);

  const activeTab =
    content?.tabs.find((tab) => tab.id === tabId) ?? content?.tabs[0];
  const dirty =
    content &&
    content.tabs
      .flatMap((tab) => tab.fields)
      .some(
        (field) => (values[field.key] ?? "") !== (original[field.key] ?? ""),
      );
  function update(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
    setError("");
  }
  async function saveNewVehicle(original) {
    setSaving(true);
    setError("");
    try {
      await submission.run(original, async (item) => {
        const response = await submitIdempotentRequest(
          PAGES_FUNCTION_ENDPOINTS.vehicles,
          {
            method: "POST",
            expectedStatus: 201,
            headers: { "Idempotency-Key": item.requestId },
            body: JSON.stringify(item.payload),
          },
        );
        onNavigate(ADMIN_PATHS.vehicles);
        return response;
      });
    } catch (failure) {
      setError(failure.message || content.messages.saveError);
    } finally {
      setSaving(false);
    }
  }
  async function submit(event) {
    event.preventDefault();
    if (!content || saving) return;
    for (const tab of content.tabs) {
      const invalid = tab.fields.some((field) => {
        const value = values[field.key] ?? "";
        if (!value.trim()) return Boolean(field.required);
        if (!isPlainText(value)) return true;
        if (
          field.key === "registrationNumber" &&
          !/^[a-z0-9 -]{4,20}$/i.test(value.trim())
        )
          return true;
        if (field.type === "number") {
          const number = Number(value);
          return (
            !Number.isInteger(number) ||
            (field.min != null && number < field.min) ||
            (field.max != null && number > field.max)
          );
        }
        if (field.type === "url") {
          return !safeHttpUrl(value);
        }
        return (
          (field.maxLength != null && value.length > field.maxLength) ||
          (field.type === "select" && !field.options.includes(value))
        );
      });
      if (invalid) {
        setTabId(tab.id);
        setError(content.messages.invalid);
        return;
      }
    }
    setSaving(true);
    setError("");
    try {
      const payload = Object.fromEntries(
        content.tabs
          .flatMap((tab) => tab.fields)
          .map((field) => {
            const value = (values[field.key] ?? "").trim();
            return [
              field.key,
              value ? (field.type === "number" ? Number(value) : value) : null,
            ];
          }),
      );
      if (vehicleId) {
        for (const key of Object.keys(payload)) {
          if ((values[key] ?? "") === (original[key] ?? ""))
            delete payload[key];
        }
      }
      if (!vehicleId) {
        await saveNewVehicle({ requestId: crypto.randomUUID(), payload });
        return;
      }
      if (import.meta.env.DEV && isLocalMockAdminRecords()) {
        const { updateLocalMockVehicle } =
          await import("../../../services/admin/records-mock.js");
        updateLocalMockVehicle(vehicleId, payload);
      } else {
        await apiRequest(
          PAGES_FUNCTION_ENDPOINTS.vehicles +
            "/" +
            encodeURIComponent(vehicleId),
          {
            method: "PATCH",
            body: JSON.stringify(payload),
          },
        );
      }
      onNavigate(ADMIN_PATHS.vehicles);
    } catch (failure) {
      setError(failure.message || content.messages.saveError);
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-vehicles settings-page">
      <AdminHeader
        header={header}
        breadcrumbTrail={header.breadcrumbTrail}
        actions={[]}
        showBadge={false}
        trailingContent={
          content && recordLoaded ? (
            <div className="settings-theme-actions">
              <button
                type="button"
                className="settings-reset-button"
                disabled={saving}
                onClick={() => onNavigate(ADMIN_PATHS.vehicles)}
              >
                {content.actions.cancel}
              </button>
              <button
                type="submit"
                form="vehicle-intake-form"
                className="settings-save-button"
                disabled={
                  !dirty ||
                  saving ||
                  (!vehicleId && Boolean(submission.pending))
                }
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  save
                </span>
                {saving
                  ? content.actions.saving
                  : vehicleId
                    ? content.actions.update
                    : content.actions.save}
              </button>
            </div>
          ) : undefined
        }
      />
      {!vehicleId && (
        <PendingSubmission
          label="Vehicle"
          recovery={submission}
          busy={saving}
          onRetry={() => saveNewVehicle(submission.original)}
        />
      )}
      {loadError ? (
        <ApiErrorScreen
          error={loadError}
          onRetry={() => {
            setLoadError(false);
            setAttempt((n) => n + 1);
          }}
        />
      ) : !content || !recordLoaded ? (
        <AdminContentLoading />
      ) : (
        <form
          id="vehicle-intake-form"
          className="vehicle-intake"
          onSubmit={submit}
          noValidate
        >
          <div
            className="settings-tabs"
            role="tablist"
            aria-label={header.title}
          >
            {content.tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={"vehicle-tab-" + tab.id}
                aria-controls={"vehicle-panel-" + tab.id}
                aria-selected={activeTab.id === tab.id}
                onClick={() => setTabId(tab.id)}
                disabled={saving}
              >
                <span className="material-symbols-outlined" aria-hidden="true">
                  {tab.icon}
                </span>
                {tab.title}
              </button>
            ))}
          </div>
          {content.tabs.map((tab) => (
            <section
              key={tab.id}
              className="settings-panel"
              role="tabpanel"
              id={"vehicle-panel-" + tab.id}
              aria-labelledby={"vehicle-tab-" + tab.id}
              hidden={activeTab.id !== tab.id}
            >
              <div className="settings-panel-heading">
                <span className="material-symbols-outlined" aria-hidden="true">
                  {tab.icon}
                </span>
                <div>
                  <h2>{tab.title}</h2>
                  <p>{tab.description}</p>
                </div>
              </div>
              <div className="settings-fields">
                {tab.fields.map((field) =>
                  field.type === "select" ? (
                    <DropdownField
                      key={field.key}
                      label={field.label}
                      value={values[field.key] ?? ""}
                      placeholder={content.placeholders.select}
                      options={field.options.map((option) => ({
                        label: option,
                        value: option,
                      }))}
                      onChange={(value) => update(field.key, value)}
                    />
                  ) : (
                    <div key={field.key}>
                      <Field
                        label={field.label}
                        type={field.type}
                        name={field.key}
                        required={field.required}
                        min={field.min}
                        max={field.max}
                        value={values[field.key] ?? ""}
                        onChange={(event) =>
                          update(field.key, event.target.value)
                        }
                      />
                      {field.type === "url" &&
                        values[field.key] &&
                        safeHttpUrl(values[field.key]) && (
                          <img
                            className="vehicle-intake__preview"
                            src={values[field.key]}
                            alt={content.messages.preview}
                          />
                        )}
                    </div>
                  ),
                )}
              </div>
            </section>
          ))}
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </section>
  );
}
