/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { useEffect, useId, useRef, useState } from "react";
import { InstagramIcon, WhatsAppIcon } from "../SocialIcons/SocialIcons.jsx";
import { contact } from "../../data/home/content/contact.json";
import { getApiErrorDescription } from "./api-error-messages.js";
import "./ApiErrorScreen.scss";

function statusOf(error) {
  const status = Number(error?.status ?? error?.statusCode);
  return Number.isInteger(status) && status >= 400 ? status : null;
}

function EmailIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M3 5h18v14H3zM3 6l9 7 9-7" />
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
  const [now, setNow] = useState(Date.now);
  const retryUntil = Number(error?.status) === 429 ? (error.retryAt ?? 0) : 0;
  const open = Boolean(error && (blocking || dismissedError !== error));

  useEffect(() => {
    if (!open || retryUntil <= Date.now()) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, retryUntil]);

  useEffect(() => {
    if (!open) return;
    const element = dialog.current;
    const previousFocus = document.activeElement;
    if (typeof element.showModal === "function") {
      element.showModal();
      return () => {
        element.close();
        previousFocus?.focus();
      };
    }
    element.setAttribute("open", "");
    return () => {
      element.removeAttribute("open");
      previousFocus?.focus();
    };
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
    if (Date.now() < retryUntil) return;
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
                <EmailIcon />
              </a>
              <a
                aria-label="WhatsApp Ren Rental"
                href={whatsappUrl}
                rel="noreferrer"
                target="_blank"
                title="WhatsApp"
              >
                <WhatsAppIcon size={19} />
              </a>
              <a
                aria-label="Ren Rental on Instagram"
                href="https://www.instagram.com/ren.rental"
                rel="noreferrer"
                target="_blank"
                title="Instagram"
              >
                <InstagramIcon size={19} />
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
              disabled={retrying || now < retryUntil}
              onClick={retry}
              type="button"
            >
              {retrying
                ? "Reconnecting…"
                : now < retryUntil
                  ? `Try again in ${Math.ceil((retryUntil - now) / 1000)}s`
                  : "Try again"}
            </button>
          )}
        </div>
      </footer>
    </dialog>
  );
}
