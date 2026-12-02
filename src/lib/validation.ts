// Client-side checks that mirror the database insert policies on
// contact_messages, distributor_applications and career_applications
// (drizzle/migrations/0007_fix_application_email_validation.sql).
// Keep the two in step: a form that passes here but fails the policy
// shows the visitor a vague error instead of telling them what to fix.

/** Same pattern as the policies: `^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$`, case-insensitive. */
const EMAIL_RE = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+[.][A-Z]{2,}$/i;

export const isValidEmail = (email: string) => {
  const e = email.trim();
  return e.length >= 5 && e.length <= 254 && EMAIL_RE.test(e);
};

/** Length of the trimmed value, as the policies measure it (char_length(btrim(x))). */
export const trimmedLength = (value: string | null | undefined) => (value ?? "").trim().length;
