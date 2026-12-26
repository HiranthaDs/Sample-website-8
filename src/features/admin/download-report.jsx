"use client";

export function DownloadReport({ rows, name }) {
  function download() {
    const columns = ["created_at", "action", "entity_type", "entity_id", "actor_id"];
    const quote = (value) =>
      '"' +
      String(value ?? "")
        .replace(/^[=+@-]/, "'$&")
        .replaceAll('"', '""') +
      '"';
    const csv = [columns, ...rows.map((row) => columns.map((column) => row[column]))]
      .map((row) => row.map(quote).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${name}.csv`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <button className="reception-button" disabled={!rows.length} onClick={download}>
      Save this report page (CSV)
    </button>
  );
}
