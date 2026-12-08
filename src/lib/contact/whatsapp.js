// Temporary owner-provided destination for saved booking and order requests.
export const requestWhatsAppNumber = "94766934960";

export function requestWhatsAppUrl(message) {
  return `https://wa.me/${requestWhatsAppNumber}?text=${encodeURIComponent(message)}`;
}
