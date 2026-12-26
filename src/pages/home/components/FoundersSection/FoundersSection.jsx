/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import "./FoundersSection.scss";
import { InstagramIcon } from "../../../../components/SocialIcons/SocialIcons.jsx";

export default function Founders({ content }) {
  if (!content) return null;

  const { title, subtitle, founders, labels } = content;

  const handleCallDesk = (phone) => {
    const telLink = document.createElement("a");
    telLink.href = `tel:${phone}`;
    telLink.style.display = "none";
    document.body.appendChild(telLink);
    telLink.click();
    document.body.removeChild(telLink);
  };

  const handleWhatsApp = (phone) => {
    window.open(
      `https://wa.me/${phone.replace("+", "")}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const handleInstagram = (instagram) => {
    window.open(
      `https://instagram.com/${instagram}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const handleEmail = (email) => {
    window.location.href = `mailto:${email}`;
  };

  return (
    <section className="ed-founder-section">
      {/* SECTION HEADER */}
      <div className="ed-section-header">
        <div className="ed-tag-badge">
          <span className="material-symbols-outlined">
            {labels.sectionBadgeIcon}
          </span>
          <span>{labels.sectionBadge}</span>
        </div>
        <h2 className="ed-founders-title">{title}</h2>
        <p className="ed-founders-subtitle">{subtitle}</p>
      </div>

      {/* FOUNDERS GRID */}
      <div className="ed-founders-grid">
        {founders.map((founder) => (
          <div key={founder.id} className="ed-founder-card">
            {/* TOP GRADIENT BAR */}
            <div className="ed-card-top-bar"></div>

            {/* HEADER SECTION */}
            <div className="ed-founder-header">
              <div className="ed-founder-badge">
                <span className="material-symbols-outlined">
                  {labels.cardBadgeIcon}
                </span>
                <span>{labels.cardBadge}</span>
              </div>
              <div className="ed-founder-status">
                <span className="ed-status-dot"></span>
                <span>{labels.activeStatus}</span>
              </div>
            </div>

            {/* FOUNDER INFO */}
            <div className="ed-founder-info">
              <div className="ed-founder-avatar">
                {founder.imageUrl ? (
                  <img src={founder.imageUrl} alt={founder.name} />
                ) : (
                  <div className="ed-avatar-icon">
                    <span className="material-symbols-outlined">
                      {founder.icon}
                    </span>
                  </div>
                )}
              </div>
              <div className="ed-founder-details">
                <div className="ed-founder-role">{founder.role}</div>
                <h3 className="ed-founder-name">{founder.name}</h3>
                <p className="ed-founder-subtitle-text">{founder.subtitle}</p>
              </div>
            </div>

            {/* QUOTE SECTION */}
            <div className="ed-founder-quote">
              <p>"{founder.quote}"</p>
            </div>

            {/* ACTION BUTTONS */}
            <div className="ed-founder-actions">
              <button
                className="ed-btn-call"
                onClick={() => handleCallDesk(founder.contact.phone)}
              >
                <span className="material-symbols-outlined">call</span>
                <span className="ed-btn-label">{labels.call}</span>
              </button>
              <button
                className="ed-btn-social ed-btn-whatsapp"
                onClick={() => handleWhatsApp(founder.contact.whatsapp)}
              >
                <span className="material-symbols-outlined">chat</span>
                <span className="ed-btn-label">{labels.whatsapp}</span>
              </button>
              <button
                className="ed-btn-social ed-btn-instagram"
                onClick={() => handleInstagram(founder.contact.instagram)}
                title={labels.instagram}
              >
                <InstagramIcon size={18} className="ed-instagram-icon" />
              </button>
              <button
                className="ed-btn-social ed-btn-instagram"
                onClick={() => handleEmail(founder.contact.email)}
                title={labels.email}
              >
                <span className="material-symbols-outlined">mail</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
