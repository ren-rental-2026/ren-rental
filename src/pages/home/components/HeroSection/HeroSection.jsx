/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { Fragment } from "react";
import "./HeroSection.scss";

export default function HeroSection({
  content,
  onBookClick,
  onExperienceClick,
  sectionRef,
}) {
  return (
    <section className="ed-hero" ref={sectionRef}>
      <div className="ed-hero-bg">
        {content && <img src={content.imageUrl} alt={content.imageAlt} />}
        <div className="ed-hero-overlay" />
      </div>
      <div className="ed-hero-content">
        <div className="ed-badge">
          <span>{content?.badge}</span>
        </div>
        <h1 className="ed-hero-title">
          {content?.titleLine} <br />
          <span className="ed-text-glow">{content?.titleHighlight}</span>
        </h1>
        <p className="ed-hero-desc">{content?.description}</p>
        <div className="ed-hero-btns">
          {content?.actions.map((action) => (
            <button
              className={
                action.action === "book" ? "ed-btn-primary" : "ed-btn-outline"
              }
              key={action.id}
              onClick={
                action.action === "book" ? onBookClick : onExperienceClick
              }
            >
              {action.label}
            </button>
          ))}
        </div>
      </div>
      <div className="ed-hero-stats">
        {content?.stats.map((stat, index) => (
          <Fragment key={stat.id}>
            {index > 0 && <div className="ed-stat-divider" />}
            <div className="ed-stat-item">
              <span className="ed-stat-label">{stat.label}</span>
              <span className="ed-stat-value">{stat.value}</span>
            </div>
          </Fragment>
        ))}
      </div>
    </section>
  );
}
