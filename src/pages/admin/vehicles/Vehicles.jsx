/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import { safeAssetUrl } from "../../../utils/input-validation.js";
import AdminContentLoading from "../shared/AdminContentLoading.jsx";
import ApiErrorScreen from "../../../components/ApiErrorScreen/ApiErrorScreen.jsx";
import { useState } from "react";
import VehicleCard from "./components/VehicleCard/VehicleCard.jsx";
import { getAdminVehicles } from "../../../services/admin/records.js";
import {
  AdminRecordsCreateButton,
  AdminRecordsFilters,
} from "../shared/records/AdminRecordsComponents.jsx";
import useAdminRecordsData from "../shared/records/use-admin-records-data.js";
import { useAdminContent } from "../shared/admin-content-context.js";
import AdminHeader from "../layout/AdminHeader.jsx";
import {
  formatContentMessage,
  formatMoney,
} from "../shared/admin-form-utils.js";
import VehicleDetailsDialog from "./VehicleDetailsDialog.jsx";
import { ADMIN_PATHS, getVehicleEditPath } from "../admin-routes.js";
import { apiRequest } from "../../../services/api-client.js";
import { PAGES_FUNCTION_ENDPOINTS } from "../../../../config/api-endpoints.js";
import { isLocalMockAdminRecords } from "../../../services/admin/records-mode.js";
import "./Vehicles.scss";

function vehicleTitle({ make, model, variant, modelYear }) {
  return [make, model, variant, `(${modelYear})`].filter(Boolean).join(" ");
}

function vehicleImage({ imageUrl, make, model }, modelImageUrls) {
  const modelKey = `${make.trim()} ${model.trim()}`.toLowerCase();
  return safeAssetUrl(imageUrl) ? imageUrl : modelImageUrls[modelKey];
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

export default function Vehicles({ onNavigate }) {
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
      <AdminHeader
        breadcrumbTrail="vehicles"
        header={{ title: copy.heading, description: copy.description }}
        actions={[]}
        showBadge={false}
        trailingContent={
          <AdminRecordsCreateButton
            label={copy.addVehicleButton.label}
            icon={copy.addVehicleButton.icon}
            onClick={() => onNavigate(ADMIN_PATHS.newVehicle)}
          />
        }
      />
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
        <AdminContentLoading label={copy.messages.loading} />
      )}
      {selected && (
        <VehicleDetailsDialog
          vehicle={selectedVehicle}
          title={selected.title}
          imageUrl={vehicleImage(selectedVehicle, copy.card.modelImageUrls)}
          availabilityLabel={selected.availabilityLabel}
          pricing={selected.pricing}
          copy={copy.details}
          onEdit={() => {
            setSelectedVehicle(null);
            onNavigate(getVehicleEditPath(selectedVehicle.id));
          }}
          onDelete={async () => {
            if (isLocalMockAdminRecords()) {
              const { deleteLocalMockVehicle } =
                await import("../../../services/admin/records-mock.js");
              deleteLocalMockVehicle(selectedVehicle.id);
            } else {
              await apiRequest(
                PAGES_FUNCTION_ENDPOINTS.vehicles +
                  "/" +
                  encodeURIComponent(selectedVehicle.id),
                { method: "DELETE" },
              );
            }
            setSelectedVehicle(null);
            retry();
          }}
          onClose={() => setSelectedVehicle(null)}
        />
      )}
    </section>
  );
}
