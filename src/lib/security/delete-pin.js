import "server-only";
export function correctPin(pin) {
  return typeof pin === "string" && /^\d{4}$/.test(pin) && pin === process.env.ADMIN_DELETE_PIN;
}
