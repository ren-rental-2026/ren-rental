/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useRef, useState } from "react";

export default function AdminRecordsSortPicker({
  options,
  value,
  onChange,
  label = "Sort reservations",
  menuLabel = "Sort reservation records",
  placeholder = "Sort records",
  icon = "swap_vert",
  disabled = false,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const pickerRef = useRef(null);
  const selectedOption = options.find((option) => option.value === value);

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

  return (
    <div className="admin-records-sort-picker" ref={pickerRef}>
      <button
        aria-expanded={isOpen}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-label={label}
        className={`admin-records-sort-picker-trigger${isOpen ? " is-active" : ""}`}
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        <span>{selectedOption?.label || placeholder}</span>
        <span className="material-symbols-outlined" aria-hidden="true">
          {icon}
        </span>
      </button>
      {isOpen && (
        <div
          aria-label={menuLabel}
          className="admin-records-sort-picker-menu"
          role="listbox"
        >
          {options.map((option) => (
            <button
              aria-selected={value === option.value}
              className={`admin-records-sort-picker-option${value === option.value ? " is-selected" : ""}`}
              key={option.value}
              onClick={() => {
                onChange(option.value);
                setIsOpen(false);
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
  );
}
