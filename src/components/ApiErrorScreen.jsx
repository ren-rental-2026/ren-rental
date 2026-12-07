/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useId, useRef, useState } from "react";
import { contact } from "../data/home-content/contact.json";
import { getApiErrorDescription } from "../config/api-error-messages.js";
import "./api-error-screen.css";

function statusOf(error) {
  const status = Number(error?.status ?? error?.statusCode);
  return Number.isInteger(status) && status >= 400 ? status : null;
}

function ContactIcon({ type }) {
  if (type === "email")
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d="M3 5h18v14H3zM3 6l9 7 9-7" />
      </svg>
    );
  if (type === "whatsapp")
    return (
      <svg aria-hidden="true" viewBox="0 0 24 24">
        <path d="M20.4 3.6A11.8 11.8 0 0 0 12 0C5.4 0 .1 5.3.1 11.9c0 2.1.6 4.2 1.6 6L0 24l6.3-1.7a12 12 0 0 0 5.7 1.5h.1c6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.3-6.1-3.6-8.3ZM12.1 21.7a9.8 9.8 0 0 1-5-1.4l-.4-.2-3.7 1 1-3.6-.3-.4a9.8 9.8 0 1 1 8.4 4.6Zm5.4-7.3c-.3-.2-1.8-.9-2.1-1s-.5-.2-.7.2-.8 1-.9 1.2-.4.2-.7.1a8.2 8.2 0 0 1-2.5-1.5 9.4 9.4 0 0 1-1.7-2.1c-.2-.3 0-.5.1-.7l.5-.5.2-.4c.1-.2 0-.4 0-.5l-1-2.3c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4s-1 1-1 2.4 1 2.8 1.2 3 2 3.1 5 4.4c.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4s-.3-.2-.6-.4Z" />
      </svg>
    );
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle className="api-error-icon-fill" cx="18" cy="6" r="1" />
    </svg>
  );
}

export default function ApiErrorScreen({
  error,
  onRetry,
  onBack,
  onClose,
  message,
  customerFacing = false,
  blocking = false,
}) {
  const dialog = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const [dismissedError, setDismissedError] = useState(null);
  const [retrying, setRetrying] = useState(false);
  const open = Boolean(error && (blocking || dismissedError !== error));

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    if (typeof element.showModal === "function") {
      element.showModal();
      return () => element.close();
    }
    element.setAttribute("open", "");
    return () => element.removeAttribute("open");
  }, [open]);

  if (!error) return null;
  const status = statusOf(error);
  const supportNumber = `${contact.countryCallingCode}${contact.phoneNumber}`;
  const reference = error.requestId;
  const audience = customerFacing ? "customer" : "admin";
  const description = getApiErrorDescription(error, audience);
  const additionalMessage = message;
  const whatsappUrl = `https://wa.me/${contact.whatsappCountryCode}${contact.phoneNumber}`;
  const dismiss = () => {
    if (blocking || retrying) return;
    setDismissedError(error);
    onClose?.();
  };

  const retry = async () => {
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };

  if (!open)
    return (
      <div className="api-error-inline" role="status">
        {description}{" "}
        <button type="button" onClick={() => setDismissedError(null)}>
          Show error details
        </button>
      </div>
    );

  return (
    <dialog
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      className={`api-error-panel${blocking ? " is-blocking" : ""}`}
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      ref={dialog}
    >
      <div className="api-error-accent" />
      {!blocking && (
        <button
          aria-label="Close error"
          className="api-error-close"
          onClick={dismiss}
          disabled={retrying}
          type="button"
        >
          ×
        </button>
      )}
      <div className="api-error-hero">
        <div>
          <p className="api-error-eyebrow">A quick pit stop</p>
          <h1 id={titleId}>We couldn’t complete that request.</h1>
          <p id={descriptionId} className="api-error-description">
            {description}
          </p>
          {additionalMessage && (
            <p className="api-error-guidance">{additionalMessage}</p>
          )}
        </div>
        <span aria-hidden="true" className="api-error-code">
          {status ?? "!"}
        </span>
      </div>
      <div className="api-error-details">
        <div>
          <span>Connection</span>
          <strong>
            {retrying && <i className="api-error-pulse" aria-hidden="true" />}
            {retrying
              ? "Reconnecting…"
              : onRetry
                ? "Needs another try"
                : "Check before resubmitting"}
          </strong>
        </div>
        <div>
          <span>Request</span>
          <strong>{status ? `HTTP ${status}` : "Response unavailable"}</strong>
        </div>
        <div>
          <span>Ren Rental support</span>
          <a href={`tel:${supportNumber}`}>{supportNumber}</a>
        </div>
      </div>
      <footer className="api-error-actions">
        <div className="api-error-footer-start">
          {onBack && (
            <button
              className="api-error-secondary api-error-back"
              onClick={onBack}
              type="button"
            >
              ← Back to public site
            </button>
          )}
          {customerFacing && (
            <nav
              aria-label="Contact Ren Rental"
              className="api-error-contact-links"
            >
              <a
                aria-label="Email Ren Rental"
                href="mailto:ren.rental.2026@gmail.com"
                title="Email"
              >
                <ContactIcon type="email" />
              </a>
              <a
                aria-label="WhatsApp Ren Rental"
                href={whatsappUrl}
                rel="noreferrer"
                target="_blank"
                title="WhatsApp"
              >
                <ContactIcon type="whatsapp" />
              </a>
              <a
                aria-label="Ren Rental on Instagram"
                href="https://www.instagram.com/ren.rental"
                rel="noreferrer"
                target="_blank"
                title="Instagram"
              >
                <ContactIcon type="instagram" />
              </a>
            </nav>
          )}
          {reference && (
            <p className="api-error-reference">Reference: {reference}</p>
          )}
        </div>
        <div className="api-error-footer-end">
          <a className="api-error-secondary" href={`tel:${supportNumber}`}>
            Contact Concierge
          </a>
          {onRetry && (
            <button
              className="api-error-primary"
              disabled={retrying}
              onClick={retry}
              type="button"
            >
              {retrying ? "Reconnecting…" : "Try again"}
            </button>
          )}
        </div>
      </footer>
    </dialog>
  );
}
