/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import "./EnquiryPopup.scss";

export default function EnquiryPopup({
  content,
  onClose,
  onWhatsAppClick,
  open,
}) {
  if (!open || !content?.enquiryPopup) return null;

  return (
    <div className="ed-popup-overlay" onClick={onClose}>
      <div
        className="ed-popup-content"
        onClick={(event) => event.stopPropagation()}
      >
        <button className="ed-popup-close" onClick={onClose}>
          ×
        </button>
        <h2 className="ed-popup-title">{content.enquiryPopup.title}</h2>
        <p className="ed-popup-subtitle">
          {content.enquiryPopup.description.replaceAll(
            "{vehicleName}",
            content.hero.vehicleName,
          )}
        </p>
        <div className="ed-popup-buttons">
          <button
            className="ed-popup-btn ed-popup-btn-call"
            onClick={() =>
              window.open(
                `tel:${content.contact.countryCallingCode}${content.contact.phoneNumber}`,
              )
            }
          >
            <span className="material-symbols-outlined">call</span>
            {content.enquiryPopup.callButtonLabel} {content.contact.phoneNumber}
          </button>
          <button
            className="ed-popup-btn ed-popup-btn-whatsapp"
            onClick={onWhatsAppClick}
          >
            <span className="material-symbols-outlined">chat</span>
            {content.enquiryPopup.whatsappButtonLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
