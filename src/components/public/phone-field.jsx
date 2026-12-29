"use client";

import { useMemo, useRef, useState } from "react";
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from "libphonenumber-js/min";
import { ChevronDown, Search, X } from "lucide-react";

const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
const countries = getCountries()
  .map((code) => ({
    code,
    name: countryNames.of(code) || code,
    dial: getCountryCallingCode(code),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, "en"));

function flagFor(code) {
  return String.fromCodePoint(
    ...code
      .toUpperCase()
      .split("")
      .map((letter) => 127397 + letter.charCodeAt(0)),
  );
}

export function normalizePhone(raw, country) {
  try {
    const parsed = parsePhoneNumberFromString(raw, country);
    return parsed?.isPossible() ? parsed.number : "";
  } catch {
    return "";
  }
}

export function PhoneField({
  name = "phone",
  label = "Phone number",
  id = "contact-phone",
  required = true,
}) {
  const dialogRef = useRef(null);
  const triggerRef = useRef(null);
  const [country, setCountry] = useState("LK");
  const [number, setNumber] = useState("");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const selected = countries.find((entry) => entry.code === country);
  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term
      ? countries.filter((entry) =>
          `${entry.name} ${entry.code} +${entry.dial}`.toLowerCase().includes(term),
        )
      : countries;
  }, [query]);
  const normalized = normalizePhone(number, country);
  return (
    <div className="international-phone-field">
      <label htmlFor={id}>{label}</label>
      <div className="international-phone-control">
        <button
          type="button"
          ref={triggerRef}
          aria-label={`Choose country calling code, currently ${selected?.name}`}
          onClick={() => {
            setOpen(true);
            dialogRef.current?.showModal();
            requestAnimationFrame(() =>
              dialogRef.current?.querySelector("input[type=search]")?.focus(),
            );
          }}
        >
          <span aria-hidden="true">{flagFor(country)}</span> +{selected?.dial}
          <ChevronDown size={14} aria-hidden="true" />
        </button>
        <input
          id={id}
          name={name + "raw"}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          value={number}
          onChange={(event) => setNumber(event.target.value)}
          placeholder="Your mobile number"
          required={required}
          aria-describedby={`${id}-hint`}
        />
      </div>
      <input type="hidden" name={name} value={normalized} />
      <small id={`${id}-hint`}>
        Choose a country and enter your number. We’ll save it with the country code.
      </small>
      <dialog
        ref={dialogRef}
        className="phone-country-dialog"
        aria-label="Choose phone country"
        onClose={() => {
          setOpen(false);
          setQuery("");
          triggerRef.current?.focus();
        }}
      >
        <div className="phone-country-dialog-heading">
          <h2>Choose a country</h2>
          <button
            type="button"
            aria-label="Close country search"
            onClick={() => dialogRef.current?.close()}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <label className="phone-country-search">
          <Search size={17} aria-hidden="true" />
          <span className="sr-only">Search countries</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search country or code"
          />
        </label>
        <div className="phone-country-results">
          {open &&
            filtered.map((entry) => (
              <button
                type="button"
                key={entry.code}
                onClick={() => {
                  setCountry(entry.code);
                  setQuery("");
                  dialogRef.current?.close();
                }}
              >
                <span aria-hidden="true">{flagFor(entry.code)}</span>
                <span>{entry.name}</span>
                <small>+{entry.dial}</small>
              </button>
            ))}
          {open && !filtered.length && <p>No countries found.</p>}
        </div>
      </dialog>
    </div>
  );
}
