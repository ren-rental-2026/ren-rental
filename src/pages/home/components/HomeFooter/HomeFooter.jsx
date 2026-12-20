/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { InstagramIcon } from "../../../../components/SocialIcons/SocialIcons.jsx";
import "./HomeFooter.scss";

export default function HomeFooter({
  onInstagramClick,
  onMailClick,
  onWhatsAppClick,
}) {
  return (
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
          onClick={onInstagramClick}
          style={{ cursor: "pointer" }}
        >
          <InstagramIcon size={24} />
        </div>
        <div
          className="ed-social-btn"
          onClick={onWhatsAppClick}
          style={{ cursor: "pointer" }}
        >
          <span className="material-symbols-outlined">chat</span>
        </div>
        <div
          className="ed-social-btn"
          onClick={onMailClick}
          style={{ cursor: "pointer" }}
        >
          <span className="material-symbols-outlined">mail</span>
        </div>
      </div>
    </footer>
  );
}
