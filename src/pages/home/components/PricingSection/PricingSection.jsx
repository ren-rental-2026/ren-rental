/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import "./PricingSection.scss";

export default function PricingSection({ content, onBookClick, sectionRef }) {
  return (
    <section className="ed-investment" ref={sectionRef}>
      <div className="ed-section-header">
        <span
          className="ed-bento-tag"
          style={{ display: "block", marginBottom: 8 }}
        >
          {content?.plansSection?.eyebrow}
        </span>
        <h2>{content?.plansSection?.title}</h2>
      </div>
      <div className="ed-pricing-grid">
        {content?.plans.map((plan) => (
          <div
            key={plan.id}
            className={`ed-pricing-card${plan.isFeatured ? " ed-pricing-card--featured" : " ed-glass-panel"}`}
          >
            {plan.badge && (
              <div className="ed-featured-badge">{plan.badge}</div>
            )}
            <h4 className="ed-card-type">{plan.name}</h4>
            <p
              className={`ed-card-subtitle${plan.isFeatured ? " ed-card-subtitle--featured" : ""}`}
            >
              {plan.description}
            </p>
            <div className="ed-price-row">
              <span className="ed-price-val">₹{plan.pricing.amount}</span>
              <span className="ed-price-unit">
                / {plan.pricing.unit.toUpperCase()}
              </span>
            </div>
            <ul className="ed-feature-list">
              {plan.features.map((feature) => (
                <li key={feature} className="ed-feature-item">
                  <span className="material-symbols-outlined">{plan.icon}</span>
                  {feature}
                </li>
              ))}
            </ul>
            <button
              className={
                plan.isFeatured
                  ? "ed-btn-reserve ed-metallic-gradient"
                  : "ed-btn-select"
              }
              onClick={onBookClick}
            >
              {content?.plansSection?.reserveButtonLabel}
            </button>
          </div>
        ))}
      </div>

      <div className="ed-policy-notes-container">
        {content?.policyNotes.map((note) => (
          <div key={note.id} className="ed-policy-note">
            <p className="ed-policy-note-text">
              <span className="ed-policy-note-asterisk">*</span>
              <span className="material-symbols-outlined ed-policy-note-icon">
                {note.icon}
              </span>
              {note.text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
