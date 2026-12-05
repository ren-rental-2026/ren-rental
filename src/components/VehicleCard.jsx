/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import "./vehicle-card.css";

export default function VehicleCard({
  title,
  registrationNumber,
  imageUrl,
  categoryLabel,
  availability,
  availabilityLabel,
  specifications,
  pricing,
  detailsLabel,
  onViewDetails,
}) {
  return (
    <article className="vehicle-card">
      <div className="vehicle-card__media">
        {imageUrl ? (
          <img src={imageUrl} alt={title} loading="lazy" decoding="async" />
        ) : (
          <span className="material-symbols-outlined" aria-hidden="true">
            directions_car
          </span>
        )}
        <div className="vehicle-card__badges">
          <span className="vehicle-card__category">{categoryLabel}</span>
          <span
            className="vehicle-card__availability"
            data-availability={availability}
          >
            {availabilityLabel}
          </span>
        </div>
      </div>
      <div className="vehicle-card__body">
        <h2>{title}</h2>
        <p className="vehicle-card__registration">
          <span className="material-symbols-outlined" aria-hidden="true">
            sell
          </span>
          {registrationNumber}
        </p>
        <dl className="vehicle-card__specifications">
          {specifications.map(({ key, label, value }) => (
            <div key={key}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <footer className="vehicle-card__footer">
        <div>
          <p className="vehicle-card__rate-label">{pricing.label}</p>
          <p className="vehicle-card__rate">
            {pricing.amount}
            {pricing.unit && <span> {pricing.unit}</span>}
          </p>
        </div>
        <button
          className="vehicle-card__action"
          type="button"
          onClick={onViewDetails}
        >
          {detailsLabel}
        </button>
      </footer>
    </article>
  );
}
