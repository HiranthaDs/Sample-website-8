import { BankAccounts } from "@/features/cosmetics/bank-accounts";
import { invoiceModel, money } from "./document-model";
import "./invoice.css";

export function BrandedInvoice({ invoice, business }) {
  const model = invoiceModel(invoice, business);
  return (
    <article
      className={`yg-invoice invoice-${business}`}
      aria-label={`${model.businessLabel} invoice`}
    >
      <header className="yg-invoice-header">
        <div>
          <p className="yg-invoice-wordmark">
            Yellow Girl<span>{model.businessLabel}</span>
          </p>
          <div className="yg-invoice-seller">
            {[
              model.seller.name !== model.businessLabel && model.seller.name,
              model.seller.address,
              model.seller.phone,
              model.seller.email,
            ]
              .filter(Boolean)
              .map((part) => (
                <p key={part}>{part}</p>
              ))}
          </div>
        </div>
        <div className="yg-invoice-heading">
          <p className="yg-invoice-eyebrow">{model.isEstimate ? "ESTIMATE" : "BILLING DOCUMENT"}</p>
          <h1>{model.title}</h1>
          <p className="yg-invoice-number">{model.number}</p>
        </div>
      </header>
      <section className="yg-invoice-parties">
        <div>
          <h2>Bill to</h2>
          {model.customer.map((part, index) => (
            <p className={index === 0 ? "yg-invoice-customer" : ""} key={index}>
              {part}
            </p>
          ))}
        </div>
        <dl>
          <div>
            <dt>Issue date</dt>
            <dd>{model.date}</dd>
          </div>
          <div>
            <dt>{business === "villa" ? "Stay reference" : "Order reference"}</dt>
            <dd>{model.reference}</dd>
          </div>
          <div>
            <dt>Service</dt>
            <dd className="capitalize">{model.fulfillment}</dd>
          </div>
        </dl>
      </section>
      {model.deliveryAddress && (
        <div className="yg-invoice-delivery">
          <h2>Deliver to</h2>
          <p>{model.deliveryAddress}</p>
        </div>
      )}
      <table className="yg-invoice-items">
        <caption className="sr-only">Saved invoice items and amounts in LKR</caption>
        <colgroup>
          <col className="yg-col-description" />
          <col className="yg-col-qty" />
          <col className="yg-col-rate" />
          <col className="yg-col-amount" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">Description</th>
            <th scope="col">Qty</th>
            <th scope="col">{business === "villa" ? "Stay amount" : "Unit price"}</th>
            <th scope="col">Amount</th>
          </tr>
        </thead>
        <tbody>
          {model.lines.map((line) => (
            <tr key={line.id}>
              <td>
                <strong>{line.name}</strong>
                {line.detail && <span>{line.detail}</span>}
              </td>
              <td>{line.quantity}</td>
              <td>{money(line.rate)}</td>
              <td>{money(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <section className="yg-invoice-settlement">
        <div className="yg-invoice-notice">
          <h2>{model.isEstimate ? "About this estimate" : "For your records"}</h2>
          <p>{model.notice}</p>
          {model.transfer && <BankAccounts />}
        </div>
        <dl className="yg-invoice-totals">
          <div>
            <dt>Subtotal</dt>
            <dd>{money(model.subtotal)}</dd>
          </div>
          {model.discount > 0 && (
            <div>
              <dt>Discount</dt>
              <dd>−{money(model.discount)}</dd>
            </div>
          )}
          {model.adjustment !== 0 && (
            <div>
              <dt>Agreed adjustment</dt>
              <dd>
                {model.adjustment > 0 ? "+" : "−"}
                {money(Math.abs(model.adjustment))}
              </dd>
            </div>
          )}
          <div className="yg-invoice-grand-total">
            <dt>
              {model.isEstimate ? "Estimated total" : "Total"}
              <small>LKR</small>
            </dt>
            <dd>{money(model.total)}</dd>
          </div>
        </dl>
      </section>
      <footer className="yg-invoice-footer">
        <span>Yellow Girl / {model.businessLabel}</span>
        <span>
          {model.isEstimate ? "PRO FORMA" : "INVOICE"} · {model.reference}
        </span>
      </footer>
    </article>
  );
}
