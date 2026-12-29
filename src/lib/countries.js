import { getCountries } from "libphonenumber-js/min";

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });

export const countryOptions = getCountries()
  .map((code) => ({ code, name: countryNames.of(code) || code }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

export function countryCode(country) {
  const normalized = String(country || "")
    .trim()
    .toLocaleLowerCase("en");
  return countryOptions.find(
    (entry) => entry.code.toLowerCase() === normalized || entry.name.toLowerCase() === normalized,
  )?.code;
}

export function countryFlag(country) {
  const code = countryCode(country);
  if (!code) return "🌐";
  return String.fromCodePoint(...[...code].map((letter) => 127397 + letter.charCodeAt(0)));
}
