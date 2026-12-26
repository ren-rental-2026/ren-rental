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
import "./CalendarDatePicker.scss";

export default function CalendarDatePicker({
  label,
  date,
  onDateChange,
  isOpen,
  onOpenChange,
  minDate = "",
  maxDate = "",
  todayDate,
  id,
  describedBy,
  portal = false,
  formatDate = formatSelectedDate,
  calendarIcon = "calendar_month",
  labels = {},
}) {
  const pickerRef = useRef(null);
  const popoverRef = useRef(null);
  const triggerRef = useRef(null);
  const focusDay = useRef(false);
  const [focusedDate, setFocusedDate] = useState("");
  const today = todayDate || toDateString(new Date());
  const anchor = date || today;
  const firstDate =
    minDate && anchor < minDate
      ? minDate
      : maxDate && anchor > maxDate
        ? maxDate
        : anchor;
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const initialDate = toLocalDate(firstDate);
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
      if (event.key === "Escape") {
        onOpenChange(false);
        if (popoverRef.current?.contains(document.activeElement))
          triggerRef.current?.focus();
      }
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
      const trigger = triggerRef.current;
      const popover = popoverRef.current;
      if (!trigger || !popover) return;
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
    triggerRef.current?.focus();
  };

  const toggleCalendar = () => {
    if (!isOpen) {
      const selectedDate = toLocalDate(firstDate);
      setFocusedDate(firstDate);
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

  const availableDates = calendarDays.filter(
    ({ dateString }) =>
      (!minDate || dateString >= minDate) &&
      (!maxDate || dateString <= maxDate),
  );
  const tabDate =
    availableDates.find(({ dateString }) => dateString === focusedDate)
      ?.dateString ??
    availableDates.find(({ dateString }) => dateString === firstDate)
      ?.dateString ??
    availableDates.find(({ isCurrentMonth }) => isCurrentMonth)?.dateString ??
    availableDates[0]?.dateString;

  useLayoutEffect(() => {
    if (!isOpen) return;
    const popover = popoverRef.current;
    (
      popover?.querySelector("[data-calendar-day][tabindex='0']") ??
      popover?.querySelector("button")
    )?.focus();
  }, [isOpen]);

  useLayoutEffect(() => {
    if (!isOpen || !focusDay.current) return;
    focusDay.current = false;
    popoverRef.current
      ?.querySelector("[data-calendar-day][tabindex='0']")
      ?.focus();
  }, [focusedDate, isOpen, visibleMonth]);

  function handleDayKey(event, currentDate) {
    const offsets = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
      Home: -currentDate.getDay(),
      End: 6 - currentDate.getDay(),
    };
    if (!Object.hasOwn(offsets, event.key)) return;
    event.preventDefault();
    const next = new Date(
      currentDate.getFullYear(),
      currentDate.getMonth(),
      currentDate.getDate() + offsets[event.key],
    );
    const value = toDateString(next);
    if (
      value === toDateString(currentDate) ||
      (minDate && value < minDate) ||
      (maxDate && value > maxDate)
    )
      return;
    focusDay.current = true;
    setFocusedDate(value);
    if (
      next.getMonth() !== visibleMonth.getMonth() ||
      next.getFullYear() !== visibleMonth.getFullYear()
    ) {
      setVisibleMonth(new Date(next.getFullYear(), next.getMonth(), 1));
    }
  }

  const popover = (
    <div
      aria-label={`${label} ${copy.dialogSuffix}`}
      className={`date-time-picker-popover calendar-picker-popover${portal ? " rr-concierge-widget__calendar-popover" : ""}`}
      ref={popoverRef}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onOpenChange(false);
        triggerRef.current?.focus();
      }}
      role="dialog"
    >
      <div className="calendar-picker-heading">
        <div>
          <span className="date-time-picker-eyebrow">{copy.eyebrow}</span>
          <h3>{monthLabel}</h3>
        </div>
        <div className="calendar-picker-navigation">
          <button
            aria-label={copy.previousMonth}
            className="calendar-picker-nav"
            onClick={() => changeMonth(-1)}
            type="button"
          >
            <span className="material-symbols-outlined">chevron_left</span>
          </button>
          <button
            aria-label={copy.nextMonth}
            className="calendar-picker-nav"
            onClick={() => changeMonth(1)}
            type="button"
          >
            <span className="material-symbols-outlined">chevron_right</span>
          </button>
        </div>
      </div>
      <div className="calendar-picker-grid calendar-picker-weekdays">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>
      <div className="calendar-picker-grid">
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
                  "calendar-picker-day",
                  isCurrentMonth ? "" : "is-outside-month",
                  date === dateString ? "is-selected" : "",
                  today === dateString ? "is-today" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                data-calendar-day
                disabled={Boolean(isOutsideDateRange)}
                tabIndex={dateString === tabDate ? 0 : -1}
                onKeyDown={(event) => handleDayKey(event, calendarDate)}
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
      <div className="calendar-picker-footer">
        <button
          className="date-time-picker-text-button"
          disabled={Boolean(
            (minDate && today < minDate) || (maxDate && today > maxDate),
          )}
          onClick={() => selectDate(toLocalDate(today))}
          type="button"
        >
          {copy.today}
        </button>
        {date && (
          <button
            className="date-time-picker-text-button"
            onClick={() => {
              onDateChange("");
              onOpenChange(false);
              triggerRef.current?.focus();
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
    <div className="date-picker" ref={pickerRef}>
      <button
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={`${copy.chooseDatePrefix} ${label.toLowerCase()} ${copy.chooseDateSuffix}`}
        aria-required={Boolean(minDate)}
        className={`date-time-trigger date-picker-trigger${isOpen ? " is-active" : ""}`}
        id={id}
        ref={triggerRef}
        onClick={toggleCalendar}
        aria-describedby={describedBy}
        type="button"
      >
        <span className="material-symbols-outlined">{calendarIcon}</span>
        <span className={date ? "" : "is-placeholder"}>
          {formatDate(date, labels.placeholder)}
        </span>
        <span className="material-symbols-outlined date-time-picker-chevron">
          expand_more
        </span>
      </button>

      {isOpen && (portal ? createPortal(popover, document.body) : popover)}
    </div>
  );
}
