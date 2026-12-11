/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
import admin from "./admin-shell-content.json";
import reservation from "./reservation-content.json";
import billing from "./billing-content.json";
import reservationHistory from "./reservation-history-content.json";
import billingHistory from "./billing-history-content.json";
import vehicles from "./vehicles-content.json";
import finance from "./finance-content.json";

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
