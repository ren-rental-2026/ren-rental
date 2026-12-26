/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useId, useRef, useState } from "react";
import CalendarDatePicker from "../../../components/CalendarDatePicker/CalendarDatePicker.jsx";
import "./AdminFormComponents.scss";
import { useAdminContent } from "./admin-content-context.js";
import {
  formatContentMessage,
  formatSelectedTime,
  toTimeParts,
} from "./admin-form-utils.js";

export function SectionCard({ children, className = "gap-4" }) {
  return (
    <section
      className={`bg-surface-container-low p-5 rounded-DEFAULT shadow-sm flex flex-col ${className}`}
      style={{
        background:
          "linear-gradient(145deg, color-mix(in srgb, var(--admin-surface-container-low, #181818) 75%, transparent) 0%, color-mix(in srgb, var(--admin-surface-container-lowest, #0e0e0e) 95%, transparent) 100%)",
        backdropFilter: "blur(20px)",
        border:
          "1px solid color-mix(in srgb, var(--admin-primary-container, #d4af37) 20%, transparent)",
        boxShadow:
          "0 14px 35px -8px rgba(0, 0, 0, 0.85), inset 0 1px 0 color-mix(in srgb, var(--admin-on-surface, #ffffff) 4%, transparent)",
      }}
    >
      {children}
    </section>
  );
}

export function SectionHeader({ icon, number, title, trailing }) {
  const { sectionPrefix } = useAdminContent().shared.formControls;
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2.5">
        <span className="material-symbols-outlined text-primary text-[20px]">
          {icon}
        </span>
        <div className="flex flex-col">
          {number && (
            <span className="font-label-caps text-[10px] text-primary tracking-widest uppercase">
              {sectionPrefix} {number}
            </span>
          )}
          <h2 className="text-[16px] font-semibold text-on-surface tracking-wide">
            {title}
          </h2>
        </div>
      </div>
      {trailing}
    </div>
  );
}

export function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
  min,
  max,
  step,
  required = false,
  readOnly = false,
  className = "",
  inputClassName = "",
  name,
}) {
  return (
    <label className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
        {label}
      </span>
      <input
        className={`billing-input w-full bg-surface-container-lowest text-on-surface px-3 py-2 text-[13px] focus:outline-none focus:ring-1 focus:ring-primary ${inputClassName}`}
        max={max}
        maxLength={
          name === "customerPhone" || name === "emergencyContact"
            ? 10
            : undefined
        }
        pattern={
          name === "customerPhone" || name === "emergencyContact"
            ? "[6-9][0-9]{9}"
            : undefined
        }
        min={min}
        name={name}
        onChange={onChange}
        inputMode={
          name === "customerPhone" || name === "emergencyContact"
            ? "numeric"
            : inputMode
        }
        placeholder={placeholder}
        readOnly={readOnly}
        required={required}
        step={step}
        type={type}
        value={value}
        style={{ borderRadius: "5px" }}
      />
    </label>
  );
}

export function DropdownField({
  label,
  hideLabel = false,
  value,
  onChange,
  placeholder,
  options,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const menuId = useId();
  const selectedOption = options.find((option) => option.value === value);

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!dropdownRef.current.contains(event.target)) setIsOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const selectedIndex = options.findIndex(
      (option) => option.value === value && !option.disabled,
    );
    const firstEnabled = options.findIndex((option) => !option.disabled);
    const index = selectedIndex >= 0 ? selectedIndex : firstEnabled;
    if (index >= 0) optionRefs.current[index]?.focus();
  }, [isOpen, options, value]);

  const focusOption = (index) => {
    const option = optionRefs.current[index];
    if (option && !option.disabled) option.focus();
  };

  const handleTriggerKeyDown = (event) => {
    if (["ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault();
      setIsOpen(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
    }
  };

  const handleOptionKeyDown = (event, index) => {
    const enabledIndexes = options
      .map((option, optionIndex) => (option.disabled ? -1 : optionIndex))
      .filter((optionIndex) => optionIndex >= 0);
    const currentPosition = enabledIndexes.indexOf(index);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusOption(
        enabledIndexes[(currentPosition + 1) % enabledIndexes.length],
      );
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusOption(
        enabledIndexes[
          (currentPosition - 1 + enabledIndexes.length) % enabledIndexes.length
        ],
      );
    } else if (event.key === "Home") {
      event.preventDefault();
      focusOption(enabledIndexes[0]);
    } else if (event.key === "End") {
      event.preventDefault();
      focusOption(enabledIndexes.at(-1));
    } else if (event.key === "Escape") {
      event.preventDefault();
      setIsOpen(false);
      triggerRef.current?.focus();
    }
  };

  return (
    <div className="flex min-w-0 flex-col gap-1">
      {!hideLabel && (
        <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
          {label}
        </span>
      )}
      <div className="admin-dropdown-field" ref={dropdownRef}>
        <button
          aria-controls={menuId}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-label={label}
          className={`admin-dropdown-trigger${isOpen ? " is-active" : ""}`}
          onClick={() => setIsOpen((current) => !current)}
          onKeyDown={handleTriggerKeyDown}
          ref={triggerRef}
          type="button"
        >
          <span className={selectedOption ? "" : "is-placeholder"}>
            {selectedOption?.label ?? placeholder}
          </span>
          <span className="material-symbols-outlined date-time-picker-chevron">
            expand_more
          </span>
        </button>
        {isOpen && (
          <div
            id={menuId}
            aria-label={label}
            className="admin-dropdown-menu"
            role="listbox"
          >
            {options.map((option, index) => (
              <button
                aria-selected={value === option.value}
                disabled={option.disabled}
                className={`admin-dropdown-option${value === option.value ? " is-selected" : ""}`}
                key={option.value}
                onKeyDown={(event) => handleOptionKeyDown(event, index)}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                ref={(element) => {
                  optionRefs.current[index] = element;
                }}
                role="option"
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function MoneyField({ label, value, onChange, placeholder, ...props }) {
  const { moneyPlaceholder } = useAdminContent().shared.formControls;
  return (
    <Field
      label={label}
      min="0"
      inputMode="numeric"
      onChange={onChange}
      placeholder={placeholder ?? moneyPlaceholder}
      step="1"
      type="text"
      value={value}
      {...props}
    />
  );
}

const HOURS = Array.from({ length: 12 }, (_, index) => index + 1);
const MINUTES = [0, 15, 30, 45];

export function DateTimeField({
  label,
  date,
  time,
  onDateChange,
  onTimeChange,
  minDate = "",
}) {
  const { formControls } = useAdminContent().shared;
  const pickerRef = useRef(null);
  const [activePicker, setActivePicker] = useState(null);
  const [draftTime, setDraftTime] = useState(() =>
    toTimeParts(time || "00:00"),
  );

  useEffect(() => {
    if (!activePicker) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!pickerRef.current?.contains(event.target)) setActivePicker(null);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setActivePicker(null);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [activePicker]);

  const openTimePicker = () => {
    if (activePicker === "time") {
      setActivePicker(null);
      return;
    }

    const parts = toTimeParts(time || "00:00");
    setDraftTime({ ...parts, minute: Math.floor(parts.minute / 15) * 15 });
    setActivePicker("time");
  };

  const selectTime = () => {
    const hour24 = (draftTime.hour % 12) + (draftTime.period === "PM" ? 12 : 0);
    onTimeChange(
      `${String(hour24).padStart(2, "0")}:${String(draftTime.minute).padStart(2, "0")}`,
    );
    setActivePicker(null);
  };

  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="font-label-caps text-[10px] uppercase text-on-surface-variant">
        {label}
      </span>
      <div
        className={`date-time-field${activePicker ? " has-open-picker" : ""}`}
        ref={pickerRef}
      >
        <CalendarDatePicker
          date={date}
          isOpen={activePicker === "date"}
          label={label}
          labels={formControls.datePicker}
          onDateChange={onDateChange}
          onOpenChange={(isOpen) => setActivePicker(isOpen ? "date" : null)}
          minDate={minDate}
        />
        <span className="date-time-divider" aria-hidden="true" />
        <button
          aria-expanded={activePicker === "time"}
          aria-haspopup="dialog"
          aria-label={formatContentMessage(
            formControls.timePicker.triggerLabel,
            {
              field: label.toLowerCase(),
            },
          )}
          className={`date-time-trigger time-picker-trigger${activePicker === "time" ? " is-active" : ""}`}
          onClick={openTimePicker}
          type="button"
        >
          <span className="material-symbols-outlined">schedule</span>
          <span className={time ? "" : "is-placeholder"}>
            {formatSelectedTime(time, formControls.timePicker.placeholder)}
          </span>
          <span className="material-symbols-outlined date-time-picker-chevron">
            expand_more
          </span>
        </button>

        {activePicker === "time" && (
          <div
            aria-label={formatContentMessage(
              formControls.timePicker.dialogLabel,
              {
                field: label,
              },
            )}
            className="date-time-picker-popover time-picker-popover"
            role="dialog"
          >
            <div className="time-picker-heading">
              <div>
                <span className="date-time-picker-eyebrow">
                  {formControls.timePicker.eyebrow}
                </span>
                <h3>
                  {formatSelectedTime(
                    `${String(
                      (draftTime.hour % 12) +
                        (draftTime.period === "PM" ? 12 : 0),
                    ).padStart(
                      2,
                      "0",
                    )}:${String(draftTime.minute).padStart(2, "0")}`,
                  )}
                </h3>
              </div>
              <span className="material-symbols-outlined">schedule</span>
            </div>
            <div className="time-picker-columns">
              <div
                aria-label={formControls.timePicker.hourLabel}
                className="time-picker-column"
              >
                <span className="time-picker-column-label">
                  {formControls.timePicker.hourHeading}
                </span>
                <div className="time-picker-options">
                  {HOURS.map((hour) => (
                    <button
                      aria-pressed={draftTime.hour === hour}
                      className={`time-picker-option${draftTime.hour === hour ? " is-selected" : ""}`}
                      key={hour}
                      onClick={() =>
                        setDraftTime((current) => ({ ...current, hour }))
                      }
                      type="button"
                    >
                      {String(hour).padStart(2, "0")}
                    </button>
                  ))}
                </div>
              </div>
              <div
                aria-label={formControls.timePicker.minuteLabel}
                className="time-picker-column"
              >
                <span className="time-picker-column-label">
                  {formControls.timePicker.minuteHeading}
                </span>
                <div className="time-picker-options">
                  {MINUTES.map((minute) => (
                    <button
                      aria-pressed={draftTime.minute === minute}
                      className={`time-picker-option${draftTime.minute === minute ? " is-selected" : ""}`}
                      key={minute}
                      onClick={() =>
                        setDraftTime((current) => ({ ...current, minute }))
                      }
                      type="button"
                    >
                      {String(minute).padStart(2, "0")}
                    </button>
                  ))}
                </div>
              </div>
              <div
                aria-label={formControls.timePicker.periodLabel}
                className="time-picker-column"
              >
                <span className="time-picker-column-label">
                  {formControls.timePicker.periodHeading}
                </span>
                <div className="time-picker-periods">
                  {["AM", "PM"].map((period) => (
                    <button
                      aria-pressed={draftTime.period === period}
                      className={`time-picker-option${draftTime.period === period ? " is-selected" : ""}`}
                      key={period}
                      onClick={() =>
                        setDraftTime((current) => ({ ...current, period }))
                      }
                      type="button"
                    >
                      {period}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="time-picker-footer">
              <button
                className="date-time-picker-text-button"
                onClick={() => setActivePicker(null)}
                type="button"
              >
                {formControls.timePicker.cancel}
              </button>
              <button
                className="time-picker-done"
                onClick={selectTime}
                type="button"
              >
                {formControls.timePicker.done}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function SummaryRow({
  label,
  amount,
  className = "",
  amountClass = "",
}) {
  return (
    <div className={`flex items-center justify-between gap-3 ${className}`}>
      <span>{label}</span>
      <span className={`shrink-0 ${amountClass}`}>{amount}</span>
    </div>
  );
}

export function InvoiceCard({ children, className = "" }) {
  return (
    <section className={`billing-invoice-card ${className}`}>
      {children}
    </section>
  );
}

export function InvoiceSectionTitle({ icon, title }) {
  return (
    <h2 className="billing-invoice-section-title">
      <span className="material-symbols-outlined">{icon}</span>
      {title}
    </h2>
  );
}

export function InvoiceField({ label, value }) {
  const { emptyValue } = useAdminContent().shared.formControls;
  return (
    <div className="billing-invoice-field">
      <span>{label}</span>
      <strong>{value || emptyValue}</strong>
    </div>
  );
}

export function InvoiceRow({ label, value, emphasis = false }) {
  return (
    <div className={`billing-invoice-row${emphasis ? " is-emphasis" : ""}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
