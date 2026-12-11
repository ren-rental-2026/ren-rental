import "./HomeFooter.scss";

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
      <path d="M7 2C4.243 2 2 4.243 2 7v10c0 2.757 2.243 5 5 5h10c2.757 0 5-2.243 5-5V7c0-2.757-2.243-5-5-5H7zm10 2c1.654 0 3 1.346 3 3v10c0 1.654-1.346 3-3 3H7c-1.654 0-3-1.346-3-3V7c0-1.654 1.346-3 3-3h10zm-5 3a5 5 0 100 10 5 5 0 000-10zm0 2a3 3 0 110 6 3 3 0 010-6zm4.5-.5a1 1 0 11-2 0 1 1 0 012 0z" />
    </svg>
  );
}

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
          <InstagramIcon />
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
