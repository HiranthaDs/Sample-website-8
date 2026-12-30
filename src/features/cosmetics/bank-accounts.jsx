export function BankAccounts() {
  return (
    <section className="transfer-accounts">
      <h3>Bank transfer</h3>
      <p>
        Account holder <strong>M.G.N.A. Priyadarshani</strong>
      </p>
      <dl>
        {[
          ["People's Bank", "Town Hall Branch, Colombo 10", "167-2-002-6-0073132"],
          ["Commercial Bank", "Negambo Branch", "8027549120"],
          ["BOC", "Polonnaruwa", "74215848"],
        ].map(([name, branch, number]) => (
          <div key={name}>
            <dt>
              <strong>{name}</strong>
              <small>{branch}</small>
            </dt>
            <dd>{number}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
