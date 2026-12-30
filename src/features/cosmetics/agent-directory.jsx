"use client";
import { SwipeShelf } from "@/components/public/swipe-shelf";

import { useRef, useState } from "react";
import { Globe2 } from "lucide-react";
import { countryCode } from "@/lib/countries";

function Flag({ country }) {
  const code = countryCode(country);
  return code ? (
    <span className={"fi fi-" + code.toLowerCase()} aria-hidden="true" />
  ) : (
    <Globe2 size={20} aria-hidden="true" />
  );
}

export function AgentDirectory({ agents }) {
  const [country, setCountry] = useState("");
  const selector = useRef(null);
  const countries = [...new Set(agents.map((agent) => agent.country))].sort((a, b) =>
    a.localeCompare(b, "en"),
  );
  const visible = country ? agents.filter((agent) => agent.country === country) : agents;

  return (
    <>
      <div className="beauty-agent-toolbar">
        <span>Choose a country</span>
        <details className="beauty-agent-selector" ref={selector}>
          <summary>
            <Flag country={country} /> {country || "All countries"}
          </summary>
          <div className="beauty-agent-options" role="group" aria-label="Filter agents by country">
            {["", ...countries].map((name) => (
              <button
                key={name || "all"}
                type="button"
                aria-pressed={country === name}
                onClick={() => {
                  setCountry(name);
                  selector.current.open = false;
                }}
              >
                <Flag country={name} /> {name || "All countries"}
              </button>
            ))}
          </div>
        </details>
      </div>
      <SwipeShelf key={country} label="country agents" count={visible.length}>
        {visible.map((agent) => (
          <article key={agent.id}>
            <p className="beauty-agent-country">
              <Flag country={agent.country} /> {agent.country}
            </p>
            <h3>{agent.name}</h3>
            {agent.description && <p className="beauty-agent-description">{agent.description}</p>}
            <div className="beauty-agent-actions">
              <a
                className="business-action"
                href={"https://wa.me/" + agent.whatsapp.replace(/[^0-9]/g, "")}
              >
                WhatsApp
              </a>
              <a className="item-return" href={"tel:" + agent.phone}>
                Call {agent.phone}
              </a>
            </div>
          </article>
        ))}
      </SwipeShelf>
    </>
  );
}
