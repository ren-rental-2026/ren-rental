/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useRef, useState } from "react";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export default function AdminRecordsMonthPicker({
  options,
  value,
  onChange,
  title,
  allowAll = true,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const pickerRef = useRef(null);
  const selectedOption = options.find((option) => option.value === value);
  const monthOptions = options.filter((option) => option.value !== "ALL");
  const availableMonths = new Map(
    monthOptions.map((option) => [option.value, option]),
  );
  const availableYears = [
    ...new Set(monthOptions.map((option) => option.value.slice(0, 4))),
  ].sort();
  const selectedYear = value === "ALL" ? "" : value.slice(0, 4);
  const defaultYear = selectedYear || availableYears.at(-1) || "";
  const [visibleYear, setVisibleYear] = useState(defaultYear);

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (!pickerRef.current?.contains(event.target)) setIsOpen(false);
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

  const currentYearIndex = availableYears.indexOf(visibleYear);
  const canGoPrevious = currentYearIndex > 0;
  const canGoNext =
    currentYearIndex >= 0 && currentYearIndex < availableYears.length - 1;

  function togglePicker() {
    if (isOpen) {
      setIsOpen(false);
      return;
    }

    const triggerRect = pickerRef.current?.getBoundingClientRect();
    const popoverWidth = 288;
    setAlignRight(
      Boolean(
        triggerRect && triggerRect.left + popoverWidth > window.innerWidth - 12,
      ),
    );
    setIsOpen(true);
  }

  return (
    <div className="admin-records-month-picker" ref={pickerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={`Choose ${title.toLowerCase()}`}
        className={`admin-records-month-picker-trigger${isOpen ? " is-active" : ""}`}
        onClick={togglePicker}
        type="button"
      >
        <span className="material-symbols-outlined">calendar_month</span>
        <span>{selectedOption?.label || "All Months"}</span>
        <span className="material-symbols-outlined admin-records-month-picker-chevron">
          expand_more
        </span>
      </button>

      {isOpen && (
        <div
          aria-label={`${title} month picker`}
          className={`admin-records-month-picker-popover${alignRight ? " is-align-right" : ""}`}
          role="dialog"
        >
          <div className="admin-records-month-picker-heading">
            <div className="admin-records-month-picker-heading-copy">
              <span className="admin-records-month-picker-eyebrow">
                SELECT MONTH
              </span>
              <h3 aria-live="polite">{visibleYear}</h3>
            </div>
            <div className="admin-records-month-picker-navigation">
              <button
                aria-label="Previous year"
                className="admin-records-month-picker-nav"
                disabled={!canGoPrevious}
                onClick={() =>
                  setVisibleYear(availableYears[currentYearIndex - 1])
                }
                type="button"
              >
                <span className="material-symbols-outlined">chevron_left</span>
              </button>
              <button
                aria-label="Next year"
                className="admin-records-month-picker-nav"
                disabled={!canGoNext}
                onClick={() =>
                  setVisibleYear(availableYears[currentYearIndex + 1])
                }
                type="button"
              >
                <span className="material-symbols-outlined">chevron_right</span>
              </button>
            </div>
          </div>
          <div
            aria-label={`${title} month options`}
            className="admin-records-month-picker-grid"
            role="listbox"
          >
            {MONTH_NAMES.map((monthName, index) => {
              const monthValue = `${visibleYear}-${String(index + 1).padStart(2, "0")}`;
              const option = availableMonths.get(monthValue);
              return (
                <button
                  aria-label={`${monthName} ${visibleYear}`}
                  aria-pressed={value === monthValue}
                  className={`admin-records-month-picker-option${value === monthValue ? " is-selected" : ""}`}
                  disabled={!option}
                  key={monthValue}
                  onClick={() => {
                    onChange(monthValue);
                    setIsOpen(false);
                  }}
                  role="option"
                  type="button"
                >
                  {monthName.slice(0, 3)}
                </button>
              );
            })}
          </div>
          {allowAll && (
            <div className="admin-records-month-picker-footer">
              <button
                aria-pressed={value === "ALL"}
                className="admin-records-month-picker-all"
                onClick={() => {
                  onChange("ALL");
                  setIsOpen(false);
                }}
                type="button"
              >
                All Months
              </button>
              <span>Month-based records</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
