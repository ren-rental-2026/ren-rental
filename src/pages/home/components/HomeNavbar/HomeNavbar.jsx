/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import "./HomeNavbar.scss";

export default function HomeNavbar({
  activeLink,
  navLinks,
  onEnquireClick,
  onLogoClick,
  onSectionSelect,
  scrolled,
}) {
  return (
    <nav className={`ed-navbar${scrolled ? " ed-navbar--scrolled" : ""}`}>
      <div
        className="ed-logo"
        onClick={onLogoClick}
        style={{
          cursor: "pointer",
          userSelect: "none",
          touchAction: "manipulation",
        }}
      >
        Ren Rental
      </div>
      <div className="ed-nav-links">
        {navLinks.map((link) => (
          <a
            key={link}
            className={`ed-nav-link${activeLink === link ? " ed-nav-link--active" : ""}`}
            href="#"
            onClick={(event) => {
              event.preventDefault();
              onSectionSelect(link);
            }}
          >
            {link}
          </a>
        ))}
      </div>
      <div className="ed-nav-actions">
        <button className="ed-btn-enquiry" onClick={onEnquireClick}>
          ENQUIRE NOW
        </button>
      </div>
    </nav>
  );
}
