/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import ApiErrorScreen from "../../components/ApiErrorScreen";
import { useState } from "react";
import VehicleCard from "../../components/VehicleCard";
import { getAdminVehicles } from "../../services/getAdminRecords.js";
import {
  AdminRecordsCreateButton,
  AdminRecordsFilters,
} from "../admin-records/admin-records-components";
import useAdminRecordsData from "../admin-records/use-admin-records-data";
import { useAdminContent } from "../admin/admin-content-context.js";
import AdminBreadcrumbs from "../admin/AdminBreadcrumbs";
import { formatContentMessage, formatMoney } from "../admin/admin-form-utils";
import VehicleDetailsDialog from "./VehicleDetailsDialog";
import "./vehicles.scss";

function vehicleTitle({ make, model, variant, modelYear }) {
  return [make, model, variant, `(${modelYear})`].filter(Boolean).join(" ");
}

function vehicleImage({ imageUrl, make, model }, modelImageUrls) {
  const modelKey = `${make.trim()} ${model.trim()}`.toLowerCase();
  return imageUrl || modelImageUrls[modelKey];
}

function vehicleMatchesSearch(vehicle, search) {
  const text = `${vehicleTitle(vehicle)} ${vehicle.registrationNumber}`;
  const normalized = text.toLowerCase().replace(/\s/g, "");
  return normalized.includes(search.toLowerCase().replace(/\s/g, ""));
}

function vehiclePresentation(vehicle, copy, emptyValue) {
  const hasRate = Number.isFinite(vehicle.dailyRateRupees);
  return {
    title: vehicleTitle(vehicle),
    availabilityLabel:
      copy.statusLabels[vehicle.availability] ?? copy.statusLabels.UNKNOWN,
    specifications: copy.card.fields.map(({ key, label }) => ({
      key,
      label,
      value: vehicle[key] ?? emptyValue,
    })),
    pricing: {
      label: copy.card.dailyRateLabel,
      amount: hasRate
        ? formatMoney(vehicle.dailyRateRupees)
        : copy.card.rateUnavailable,
      unit: hasRate && copy.card.dailyRateUnit,
      note: hasRate && copy.card.rateNote,
    },
  };
}

export default function Vehicles() {
  const { screens, shared } = useAdminContent();
  const copy = screens.vehicles;
  const emptyValue = shared.formControls.emptyValue;
  const {
    content: vehicles,
    error,
    retry,
  } = useAdminRecordsData(getAdminVehicles);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const matching = (vehicles ?? []).filter((vehicle) =>
    vehicleMatchesSearch(vehicle, search),
  );
  const counts = new Map();
  for (const { availability } of matching) {
    counts.set(availability, (counts.get(availability) ?? 0) + 1);
  }
  const tabs = copy.filters.map((filter) => ({
    ...filter,
    count:
      filter.value === "ALL"
        ? matching.length
        : (counts.get(filter.value) ?? 0),
  }));
  const visible =
    status === "ALL"
      ? matching
      : matching.filter((vehicle) => vehicle.availability === status);
  const selected =
    selectedVehicle && vehiclePresentation(selectedVehicle, copy, emptyValue);

  return (
    <section className="admin-records-page admin-vehicles">
      <header className="flex flex-col items-start gap-4 border-b border-outline-variant/20 py-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <AdminBreadcrumbs trail="vehicles" />
          <h1 className="font-headline-md text-headline-md font-semibold tracking-tight text-on-surface">
            {copy.heading}
          </h1>
          <p className="text-sm text-on-surface-variant">{copy.description}</p>
        </div>
        <AdminRecordsCreateButton
          label={copy.addVehicleButton.label}
          icon={copy.addVehicleButton.icon}
        />
      </header>
      {error ? (
        <ApiErrorScreen error={error} onRetry={retry} />
      ) : vehicles ? (
        <>
          <AdminRecordsFilters
            search={copy.search}
            query={search}
            setSearch={setSearch}
            tabs={tabs}
            status={status}
            setStatus={setStatus}
            wrapTabs
          />
          {visible.length ? (
            <div className="admin-vehicles__grid mt-6">
              {visible.map((vehicle) => (
                <VehicleCard
                  key={vehicle.id}
                  {...vehiclePresentation(vehicle, copy, emptyValue)}
                  registrationNumber={vehicle.registrationNumber}
                  imageUrl={vehicleImage(vehicle, copy.card.modelImageUrls)}
                  categoryLabel={formatContentMessage(copy.card.seatingBadge, {
                    count: vehicle.seatCount,
                  })}
                  availability={vehicle.availability}
                  detailsLabel={copy.card.viewDetails}
                  onViewDetails={() => setSelectedVehicle(vehicle)}
                />
              ))}
            </div>
          ) : (
            <p className="mt-6 text-on-surface-variant" role="status">
              {vehicles.length ? copy.messages.noMatches : copy.messages.empty}
            </p>
          )}
        </>
      ) : (
        <p className="mt-6" role="status">
          {copy.messages.loading}
        </p>
      )}
      {selected && (
        <VehicleDetailsDialog
          vehicle={selectedVehicle}
          title={selected.title}
          imageUrl={vehicleImage(selectedVehicle, copy.card.modelImageUrls)}
          availabilityLabel={selected.availabilityLabel}
          pricing={selected.pricing}
          copy={copy.details}
          onClose={() => setSelectedVehicle(null)}
        />
      )}
    </section>
  );
}
