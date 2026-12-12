/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import {
  formatSelectedDate,
  toDateString,
  toLocalDate,
  WEEKDAYS,
} from "../../utils/date-time.js";

export default function CalendarDatePicker({
  label,
  date,
  onDateChange,
  isOpen,
  onOpenChange,
  minDate = "",
  maxDate = "",
  id,
  describedBy,
  portal = false,
  formatDate = formatSelectedDate,
  calendarIcon = "calendar_month",
  labels = {},
}) {
  const pickerRef = useRef(null);
  const popoverRef = useRef(null);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const selectedDate = toLocalDate(date);
    const initialDate = selectedDate || new Date();
    return new Date(initialDate.getFullYear(), initialDate.getMonth(), 1);
  });

  useEffect(() => {
    if (!isOpen) return undefined;

    const closeOnOutsideClick = (event) => {
      if (
        !pickerRef.current?.contains(event.target) &&
        !popoverRef.current?.contains(event.target)
      ) {
        onOpenChange(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onOpenChange(false);
    };

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen, onOpenChange]);

  useLayoutEffect(() => {
    if (!isOpen || !portal) return undefined;

    const positionPopover = () => {
      const trigger = pickerRef.current?.querySelector("button");
      const popover = popoverRef.current;
      const triggerRect = trigger.getBoundingClientRect();
      const popoverRect = popover.getBoundingClientRect();
      const bottomClearance = 16;
      const maxTop = window.innerHeight - bottomClearance - popoverRect.height;
      const top = Math.max(12, Math.min(triggerRect.bottom + 10, maxTop));
      const left = Math.max(
        12,
        Math.min(triggerRect.left, window.innerWidth - popoverRect.width - 12),
      );

      popover.style.top = `${top}px`;
      popover.style.left = `${left}px`;
    };

    positionPopover();
    window.addEventListener("resize", positionPopover);
    window.addEventListener("scroll", positionPopover, true);
    return () => {
      window.removeEventListener("resize", positionPopover);
      window.removeEventListener("scroll", positionPopover, true);
    };
  }, [date, isOpen, portal, visibleMonth]);

  const changeMonth = (offset) => {
    setVisibleMonth(
      (month) => new Date(month.getFullYear(), month.getMonth() + offset, 1),
    );
  };

  const selectDate = (selectedDate) => {
    onDateChange(toDateString(selectedDate));
    setVisibleMonth(
      new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
    );
    onOpenChange(false);
  };

  const toggleCalendar = () => {
    if (!isOpen) {
      const selectedDate = toLocalDate(date) || new Date();
      setVisibleMonth(
        new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1),
      );
    }
    onOpenChange(!isOpen);
  };

  const monthLabel = new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
  }).format(visibleMonth);
  const copy = {
    eyebrow: labels.eyebrow ?? "SELECT DATE",
    previousMonth: labels.previousMonth ?? "Previous month",
    nextMonth: labels.nextMonth ?? "Next month",
    today: labels.today ?? "Today",
    clear: labels.clear ?? "Clear",
    chooseDatePrefix: labels.chooseDatePrefix ?? "Choose",
    chooseDateSuffix: labels.chooseDateSuffix ?? "date",
    dialogSuffix: labels.dialogSuffix ?? "calendar",
  };
  const calendarStart = new Date(
    visibleMonth.getFullYear(),
    visibleMonth.getMonth(),
    1 - visibleMonth.getDay(),
  );
  const today = toDateString(new Date());
  const calendarDays = Array.from({ length: 42 }, (_, index) => {
    const calendarDate = new Date(
      calendarStart.getFullYear(),
      calendarStart.getMonth(),
      calendarStart.getDate() + index,
    );
    return {
      date: calendarDate,
      dateString: toDateString(calendarDate),
      isCurrentMonth: calendarDate.getMonth() === visibleMonth.getMonth(),
    };
  });

  const popover = (
    <div
      aria-label={`${label} ${copy.dialogSuffix}`}
      className={`billing-picker-popover billing-calendar-popover${portal ? " rr-concierge-widget__calendar-popover" : ""}`}
      ref={popoverRef}
      role="dialog"
    >
      <div className="billing-calendar-heading">
        <div>
          <span className="billing-picker-eyebrow">{copy.eyebrow}</span>
          <h3>{monthLabel}</h3>
        </div>
        <div className="billing-calendar-navigation">
          <button
            aria-label={copy.previousMonth}
            className="billing-calendar-nav"
            onClick={() => changeMonth(-1)}
            type="button"
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <button
            aria-label={copy.nextMonth}
            className="billing-calendar-nav"
            onClick={() => changeMonth(1)}
            type="button"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>
      </div>
      <div className="billing-calendar-grid billing-calendar-weekdays">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <div className="billing-calendar-grid">
        {calendarDays.map(
          ({ date: calendarDate, dateString, isCurrentMonth }) => {
            const isOutsideDateRange =
              (minDate && dateString < minDate) ||
              (maxDate && dateString > maxDate);
            return (
              <button
                aria-label={new Intl.DateTimeFormat("en-IN", {
                  dateStyle: "full",
                }).format(calendarDate)}
                aria-pressed={date === dateString}
                className={[
                  "billing-calendar-day",
                  isCurrentMonth ? "" : "is-outside-month",
                  date === dateString ? "is-selected" : "",
                  today === dateString ? "is-today" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                disabled={isOutsideDateRange}
                key={dateString}
                onClick={() => selectDate(calendarDate)}
                type="button"
              >
                {calendarDate.getDate()}
              </button>
            );
          },
        )}
      </div>
      <div className="billing-calendar-footer">
        <button
          className="billing-picker-text-button"
          disabled={Boolean(
            (minDate && today < minDate) || (maxDate && today > maxDate),
          )}
          onClick={() => selectDate(new Date())}
          type="button"
        >
          {copy.today}
        </button>
        {date && (
          <button
            className="billing-picker-text-button"
            onClick={() => {
              onDateChange("");
              onOpenChange(false);
            }}
            type="button"
          >
            {copy.clear}
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="billing-date-picker" ref={pickerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={`${copy.chooseDatePrefix} ${label.toLowerCase()} ${copy.chooseDateSuffix}`}
        aria-required={Boolean(minDate)}
        className={`billing-datetime-trigger billing-date-trigger${isOpen ? " is-active" : ""}`}
        id={id}
        onClick={toggleCalendar}
        aria-describedby={describedBy}
        type="button"
      >
        <span className="material-symbols-outlined">{calendarIcon}</span>
        <span className={date ? "" : "is-placeholder"}>
          {formatDate(date, labels.placeholder)}
        </span>
        <span className="material-symbols-outlined billing-picker-chevron">
          expand_more
        </span>
      </button>

      {isOpen && (portal ? createPortal(popover, document.body) : popover)}
    </div>
  );
}
