export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function formatCurrency(value) {
  return `${Math.round(value)} cesterse`;
}

export function formatSignedCurrency(value) {
  const rounded = Math.round(value);
  return `${rounded > 0 ? "+" : ""}${rounded} cesterse`;
}

export function formatDateTime(value) {
  const date = new Date(value);
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatPercent(value) {
  return `${Math.round(Number(value || 0))}%`;
}
