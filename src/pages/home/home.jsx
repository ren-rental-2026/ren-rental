/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { Fragment, useEffect, useRef, useState } from "react";
import emailjs from "@emailjs/browser";
import "./home.scss";
import Founders from "./founders";
import { useHomeContent } from "./useHomeContent.js";
import ConciergeWidget from "../../components/ConciergeWidget";
import ApiErrorScreen from "../../components/ApiErrorScreen";
import LoadingScreen from "../../components/LoadingScreen";

const NAV_LINKS = ["Fleet", "Experience", "Packages", "Enquiry"];

const InstagramIcon = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
    <path d="M7 2C4.243 2 2 4.243 2 7v10c0 2.757 2.243 5 5 5h10c2.757 0 5-2.243 5-5V7c0-2.757-2.243-5-5-5H7zm10 2c1.654 0 3 1.346 3 3v10c0 1.654-1.346 3-3 3H7c-1.654 0-3-1.346-3-3V7c0-1.654 1.346-3 3-3h10zm-5 3a5 5 0 100 10 5 5 0 000-10zm0 2a3 3 0 110 6 3 3 0 010-6zm4.5-.5a1 1 0 11-2 0 1 1 0 012 0z" />
  </svg>
);

export default function Home({ onAdminOpen }) {
  const { content, error, retry } = useHomeContent();
  const [activeLink, setActiveLink] = useState("Fleet");
  const [scrolled, setScrolled] = useState(false);
  const [showEnquiryPopup, setShowEnquiryPopup] = useState(false);
  const logoTapsRef = useRef({ start: 0, count: 0 });

  // Create refs for each section
  const heroRef = useRef(null);
  const experienceRef = useRef(null);
  const investmentRef = useRef(null);
  const conciergeRef = useRef(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);

      // Update active link based on scroll position
      const sections = [
        { name: "Fleet", ref: heroRef },
        { name: "Experience", ref: experienceRef },
        { name: "Packages", ref: investmentRef },
        { name: "Enquiry", ref: conciergeRef },
      ];

      for (const section of sections) {
        const rect = section.ref.current?.getBoundingClientRect();
        if (!rect) continue;
        if (rect.top <= 150 && rect.bottom > 150) {
          setActiveLink(section.name);
          break;
        }
      }
    };

    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollToSection = (sectionName) => {
    const sectionMap = {
      Fleet: heroRef,
      Experience: experienceRef,
      Packages: investmentRef,
      Enquiry: conciergeRef,
    };

    const ref = sectionMap[sectionName];
    ref.current.scrollIntoView({ behavior: "smooth" });
    setActiveLink(sectionName);
  };

  const handleEnquireClick = () => {
    setShowEnquiryPopup(true);
  };

  const handleClosePopup = () => {
    setShowEnquiryPopup(false);
  };

  const handleLogoClick = () => {
    const now = performance.now();
    const taps = logoTapsRef.current;
    if (taps.count === 0 || now - taps.start > 10000) {
      taps.start = now;
      taps.count = 0;
    }

    taps.count += 1;
    if (taps.count === 5) {
      logoTapsRef.current = { start: 0, count: 0 };
      onAdminOpen?.();
    }
  };

  const handleDownloadBrochure = () => {
    // Download the brochure image from public folder instead of opening it in-browser
    const link = document.createElement("a");
    link.href = content.contact.brochureUrl;
    link.download = content.contact.brochureFileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleWhatsAppBookingClick = () => {
    window.open(
      `https://wa.me/${content.contact.whatsappCountryCode}${content.contact.phoneNumber}?text=${encodeURIComponent(content.contact.bookingWhatsAppMessage.replaceAll("{vehicleName}", content.hero.vehicleName))}`,
      "_blank",
    );
  };

  const handleCallbackRequest = async ({ travelDate, mobile, name, email }) => {
    const serviceId = import.meta.env.VITE_EMAILJS_SERVICE_ID;
    const templateId = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
    const publicKey = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

    if (!serviceId || !templateId || !publicKey) {
      throw new Error("EMAILJS_NOT_CONFIGURED");
    }

    const { contact, hero } = content;
    const messageCopy = contact.callbackMessage;
    const message = [
      messageCopy.introduction.replaceAll("{vehicleName}", hero.vehicleName),
      `${messageCopy.travelDatePrefix} ${travelDate}`,
      `${messageCopy.mobilePrefix} ${mobile}`,
      name && `${messageCopy.namePrefix} ${name}`,
      email && `${messageCopy.emailPrefix} ${email}`,
    ]
      .filter(Boolean)
      .join("\n");

    const whatsappUrl = `https://wa.me/${contact.whatsappCountryCode}${contact.phoneNumber}?text=${encodeURIComponent(message)}`;
    let whatsappPopupOpened = false;
    try {
      const whatsappWindow = window.open(whatsappUrl, "_blank");
      if (whatsappWindow) {
        whatsappWindow.opener = null;
        whatsappPopupOpened = true;
      }
    } catch (error) {
      console.error("Could not open WhatsApp:", error);
    }

    try {
      await emailjs.send(
        serviceId,
        templateId,
        {
          vehicle_name: hero.vehicleName,
          preferred_travel_date: travelDate,
          customer_mobile: mobile,
          customer_name: name || messageCopy.missingValue,
          customer_email: email || messageCopy.missingValue,
          message,
        },
        {
          publicKey,
          blockHeadless: true,
          limitRate: { id: "ren-rental-callback", throttle: 60000 },
        },
      );
    } catch (error) {
      console.error("EmailJS callback delivery failed:", error);
      return {
        emailSent: false,
        whatsappPopupOpened,
        whatsappUrl,
      };
    }

    return {
      emailSent: true,
      whatsappPopupOpened,
      whatsappUrl,
    };
  };

  const handleInstagramClick = () => {
    window.open("https://www.instagram.com/ren.rental", "_blank");
  };

  const handleMailClick = () => {
    window.location.href = "mailto:ren.rental.2026@gmail.com";
  };

  if (error)
    return (
      <ApiErrorScreen customerFacing error={error} onRetry={retry} blocking />
    );
  if (!content) return <LoadingScreen />;

  return (
    <div className="ed-root">
      {/* NAVBAR */}
      <nav className={`ed-navbar${scrolled ? " ed-navbar--scrolled" : ""}`}>
        <div
          className="ed-logo"
          onClick={handleLogoClick}
          style={{
            cursor: "pointer",
            userSelect: "none",
            touchAction: "manipulation",
          }}
        >
          Ren Rental
        </div>
        <div className="ed-nav-links">
          {NAV_LINKS.map((link) => (
            <a
              key={link}
              className={`ed-nav-link${activeLink === link ? " ed-nav-link--active" : ""}`}
              href="#"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection(link);
              }}
            >
              {link}
            </a>
          ))}
        </div>
        <div className="ed-nav-actions">
          <button className="ed-btn-enquiry" onClick={handleEnquireClick}>
            ENQUIRE NOW
          </button>
        </div>
      </nav>

      {/* HERO */}
      <section className="ed-hero" ref={heroRef}>
        <div className="ed-hero-bg">
          {content?.hero && (
            <img src={content.hero.imageUrl} alt={content.hero.imageAlt} />
          )}
          <div className="ed-hero-overlay" />
        </div>
        <div className="ed-hero-content">
          <div className="ed-badge">
            <span>{content?.hero?.badge}</span>
          </div>
          <h1 className="ed-hero-title">
            {content?.hero?.titleLine} <br />
            <span className="ed-text-glow">
              {content?.hero?.titleHighlight}
            </span>
          </h1>
          <p className="ed-hero-desc">{content?.hero?.description}</p>
          <div className="ed-hero-btns">
            {content?.hero?.actions.map((action) => (
              <button
                className={
                  action.action === "book" ? "ed-btn-primary" : "ed-btn-outline"
                }
                key={action.id}
                onClick={
                  action.action === "book"
                    ? handleWhatsAppBookingClick
                    : () => scrollToSection("Experience")
                }
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
        <div className="ed-hero-stats">
          {content?.hero?.stats.map((stat, index) => (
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

      {/* BENTO EXPERIENCE */}
      <section className="ed-experience" ref={experienceRef}>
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

      {/* PRICING */}
      <section className="ed-investment" ref={investmentRef}>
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
                {plan.features.map((f) => (
                  <li key={f} className="ed-feature-item">
                    <span className="material-symbols-outlined">
                      {plan.icon}
                    </span>
                    {f}
                  </li>
                ))}
              </ul>
              <button
                className={
                  plan.isFeatured
                    ? "ed-btn-reserve ed-metallic-gradient"
                    : "ed-btn-select"
                }
                onClick={handleWhatsAppBookingClick}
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

      {/* CONCIERGE */}
      <section className="ed-concierge-section" ref={conciergeRef}>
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
                      ? handleEnquireClick
                      : handleDownloadBrochure
                  }
                >
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FOUNDERS */}
      <Founders content={content?.founders} />

      {/* FOOTER */}
      <footer className="ed-footer">
        <div className="ed-footer-brand">
          <div className="ed-logo">Ren Rental</div>
          <p className="ed-copyright">
            © 2026 REN RENTAL. ALL RIGHTS RESERVED. PRECISION ENGINEERED RENTAL.
          </p>
        </div>
        <div className="ed-social-icons">
          <div
            className="ed-social-btn"
            onClick={handleInstagramClick}
            style={{ cursor: "pointer" }}
          >
            <InstagramIcon />
          </div>
          <div
            className="ed-social-btn"
            onClick={handleWhatsAppBookingClick}
            style={{ cursor: "pointer" }}
          >
            <span className="material-symbols-outlined">chat</span>
          </div>
          <div
            className="ed-social-btn"
            onClick={handleMailClick}
            style={{ cursor: "pointer" }}
          >
            <span className="material-symbols-outlined">mail</span>
          </div>
        </div>
      </footer>

      {/* ENQUIRY POPUP */}
      {showEnquiryPopup && content?.enquiryPopup && (
        <div className="ed-popup-overlay" onClick={handleClosePopup}>
          <div
            className="ed-popup-content"
            onClick={(e) => e.stopPropagation()}
          >
            <button className="ed-popup-close" onClick={handleClosePopup}>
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
                {content.enquiryPopup.callButtonLabel}{" "}
                {content.contact.phoneNumber}
              </button>
              <button
                className="ed-popup-btn ed-popup-btn-whatsapp"
                onClick={handleWhatsAppBookingClick}
              >
                <span className="material-symbols-outlined">chat</span>
                {content.enquiryPopup.whatsappButtonLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {content?.callbackWidget && (
        <ConciergeWidget
          carName={content.hero.vehicleName}
          copy={content.callbackWidget}
          countryCallingCode={content.contact.countryCallingCode}
          onSubmit={handleCallbackRequest}
        />
      )}
    </div>
  );
}
