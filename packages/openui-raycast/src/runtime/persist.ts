/**
 * State that is safe to keep between runs (spec 5: initialState restores it).
 *
 * The runtime's state holds `$variables` and each form's fields as `{ value, componentType }`.
 * Password fields are dropped, so a secret the user typed is never written to storage.
 */
const SECRET_COMPONENTS = new Set(["PasswordField"]);

const isField = (v: unknown): v is { value: unknown; componentType?: string } =>
  !!v && typeof v === "object" && !Array.isArray(v) && "value" in v && "componentType" in v;

export function persistableState(state: Record<string, unknown> | null | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, v] of Object.entries(state ?? {})) {
    if (isField(v)) {
      if (!SECRET_COMPONENTS.has(String(v.componentType))) out[key] = v;
    } else if (v && typeof v === "object" && !Array.isArray(v) && !key.startsWith("$")) {
      const form = persistableState(v as Record<string, unknown>);
      if (Object.keys(form).length) out[key] = form;
    } else {
      out[key] = v;
    }
  }
  return out;
}
