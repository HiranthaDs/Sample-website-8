import "server-only";
// Owner-approved destination for saved Cosmetics orders.
export function cosmeticsWhatsAppUrl(message) {
  return `https://wa.me/94766934960?text=${encodeURIComponent(message)}`;
}
