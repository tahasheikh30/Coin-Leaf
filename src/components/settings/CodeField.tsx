import { Field } from "@/components/form";
import { cleanCode } from "@/lib/mfa";

// The 6 digit code, asked for only when two-step sign-in is on.
export default function CodeField({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <Field label="Authentication code">
      <input inputMode="numeric" autoComplete="one-time-code" required value={value} onChange={(e) => onChange(cleanCode(e.target.value))} />
    </Field>
  );
}
