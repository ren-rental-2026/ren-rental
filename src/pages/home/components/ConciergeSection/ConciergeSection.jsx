/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import "./ConciergeSection.scss";

export default function ConciergeSection({
  content,
  onDownloadBrochure,
  onEnquireClick,
  sectionRef,
}) {
  return (
    <section className="ed-concierge-section" ref={sectionRef}>
      <div className="ed-concierge-card ed-glass-panel">
        <div className="ed-concierge-img">
          <img
            src={content?.conciergeSection?.imageUrl}
            alt={content?.conciergeSection?.imageAlt}
          />
        </div>
        <div className="ed-concierge-info">
          <span className="ed-bento-tag">
            {content?.conciergeSection?.eyebrow}
          </span>
          <h2>{content?.conciergeSection?.title}</h2>
          <p className="ed-hero-desc" style={{ maxWidth: "100%" }}>
            {content?.conciergeSection?.description}
          </p>
          <div className="ed-contact-box">
            {content?.conciergeSection?.contacts.map((contactItem) => (
              <div className="ed-contact-item" key={contactItem.id}>
                <div className="ed-icon-wrapper">
                  <span className="material-symbols-outlined">
                    {contactItem.icon}
                  </span>
                </div>
                <div>
                  <p className="ed-contact-label">{contactItem.label}</p>
                  <p
                    className={
                      contactItem.kind === "address"
                        ? "ed-contact-address"
                        : "ed-contact-value"
                    }
                  >
                    {content.contact[contactItem.valueKey]}
                  </p>
                </div>
              </div>
            ))}
          </div>
          <div className="ed-concierge-btns">
            {content?.conciergeSection?.actions.map((action) => (
              <button
                className={
                  action.action === "enquire"
                    ? "ed-btn-primary ed-metallic-gradient"
                    : "ed-btn-outline"
                }
                key={action.id}
                onClick={
                  action.action === "enquire"
                    ? onEnquireClick
                    : onDownloadBrochure
                }
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
