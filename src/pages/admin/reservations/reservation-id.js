/*
 * @author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
 * GitHub: sathiskumar-c
 */
let fallbackReservationSequence = 0;

export function createReservationId(pickupDate) {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const formatDate = (date) => {
    const [year, month, day] = (date || today).split("-");
    return `${day}${month}${year}`;
  };
  const bookingDate = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
    .format(new Date())
    .replaceAll("/", "");
  const tripDate = formatDate(pickupDate);
  const sequenceKey = `${bookingDate}-${tripDate}`;
  let nextNumber;
  try {
    const storedSequences = JSON.parse(
      window.localStorage.getItem("ren-rental-reservation-sequences") || "{}",
    );
    nextNumber = (Number(storedSequences[sequenceKey]) || 0) + 1;
    storedSequences[sequenceKey] = nextNumber;
    window.localStorage.setItem(
      "ren-rental-reservation-sequences",
      JSON.stringify(storedSequences),
    );
  } catch {
    fallbackReservationSequence += 1;
    nextNumber = fallbackReservationSequence;
  }
  return `RES-${sequenceKey}-${String(nextNumber).padStart(2, "0")}`;
}
