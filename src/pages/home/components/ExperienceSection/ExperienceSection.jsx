/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import "./ExperienceSection.scss";

export default function ExperienceSection({ content, sectionRef }) {
  return (
    <section className="ed-experience" ref={sectionRef}>
      <div className="ed-section-header">
        <h2>{content?.experienceSection?.title}</h2>
        <p>{content?.experienceSection?.description}</p>
      </div>
      <div className="ed-bento-grid">
        {content?.featureCards.map((card) => (
          <div
            key={card.id}
            className={`ed-bento-card ed-bento-card--${card.layout}`}
          >
            <img src={card.imageUrl} alt={card.altText} />
            <div className="ed-bento-content">
              {card.eyebrow && (
                <span className="ed-bento-tag">{card.eyebrow}</span>
              )}
              <h3 className="ed-bento-title">{card.title}</h3>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
