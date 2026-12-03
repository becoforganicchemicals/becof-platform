// Escape a value before putting it inside an HTML email.
// Every value that came from a visitor, a form or the database goes through
// this, so nobody can inject links, images or markup into emails we send
// under the Becof name.
export const escapeHtml = (value: unknown): string =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Subject lines are plain text, but keep them on one line and short.
export const plainSubject = (value: string): string =>
  value.replace(/[\r\n]+/g, " ").slice(0, 200);
