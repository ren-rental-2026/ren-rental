/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import admin from "./admin-content.json";
import reservation from "./reservation-content.json";
import billing from "./billing-content.json";
import reservationHistory from "./all-reservation-ui.json";
import billingHistory from "./billing-history-ui.json";
import vehicles from "./vehicles-ui.json";
import finance from "./finance-ui.json";

export function getDefaultIntakeVehicle(content) {
  const { defaultVehicleId } = content.screens.reservation;
  return content.vehicles.find(
    ({ vehicleId }) => vehicleId === defaultVehicleId,
  );
}

export const localAdminContent = {
  schemaVersion: admin.schemaVersion,
  content: {
    ...admin.content,
    screens: {
      reservation: reservation.content,
      billing: billing.content,
      reservationHistory: reservationHistory.ui,
      billingHistory: billingHistory.ui,
      vehicles: vehicles.ui,
      finance: finance.ui,
    },
  },
};
