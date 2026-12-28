import { EditorSheet, Field, options } from "@/components/form";
import { today } from "@/lib/format";
import type { Asset, AssetKind } from "@/lib/types";
import { optionalNumber, textOf, type Editor } from "@/lib/useEditor";

export const KIND_LABEL: Record<AssetKind, string> = { cash: "Cash and bank", gold: "Gold", certificate: "Savings certificate", mutual_fund: "Mutual fund", other: "Other asset", liability: "Debt or loan" };
const NAME_HINT: Partial<Record<AssetKind, string>> = { gold: "e.g. Wedding set", certificate: "e.g. Behbood certificate", mutual_fund: "e.g. Meezan Islamic Fund" };
const AMOUNT_LABEL: Partial<Record<AssetKind, string>> = { certificate: "Amount invested", liability: "Amount owed", mutual_fund: "Current value of your units" };
const KARATS = [24, 22, 21, 18];

export const blankAsset = () => ({ kind: "cash" as AssetKind, name: "", amount: "", grams: "", karat: "22", rate: "", annual: "", minPay: "", start: today(), maturity: "", payout: "at_maturity" as NonNullable<Asset["payout"]> });
type AssetValues = ReturnType<typeof blankAsset>;

export const assetValues = (a: Asset): AssetValues => ({
  kind: a.kind,
  name: a.name,
  amount: textOf(a.amount),
  grams: textOf(a.grams),
  karat: textOf(a.karat) || "22",
  rate: textOf(a.rate_per_tola),
  annual: textOf(a.annual_rate),
  minPay: textOf(a.min_payment),
  start: a.start_date ?? today(),
  maturity: textOf(a.maturity_date),
  payout: a.payout ?? "at_maturity",
});

// What to send: only the fields that belong to the kind.
export function assetBody(v: AssetValues) {
  const amount = Number(v.amount);
  switch (v.kind) {
    case "gold":
      return { name: v.name, grams: Number(v.grams), karat: Number(v.karat), rate_per_tola: optionalNumber(v.rate) };
    case "certificate":
      return { name: v.name, amount, annual_rate: Number(v.annual), start_date: v.start, maturity_date: v.maturity || null, payout: v.payout };
    case "liability":
      return { name: v.name, amount, annual_rate: optionalNumber(v.annual), min_payment: optionalNumber(v.minPay) };
    default:
      return { name: v.name, amount };
  }
}

export default function AssetForm({ form, onSubmit }: { form: Editor<AssetValues>; onSubmit: () => unknown }) {
  const { kind, start } = form.values;
  return (
    <EditorSheet
      open={form.open}
      editing={!!form.id}
      title={form.id ? "Edit item" : "Add to your net worth"}
      submit="Add"
      onSubmit={onSubmit}
      onClose={form.close}
      before={<p className="muted fs-sm mt-0">Cash in the bank, gold, savings certificates, mutual funds and debts. Your PSX stocks are included automatically from the Stocks page.</p>}
    >
      <Field label="Type">
        <select disabled={!!form.id} {...form.bind("kind")}>
          {options(KIND_LABEL)}
        </select>
      </Field>
      <Field label="Name">
        <input required maxLength={60} {...form.bind("name")} placeholder={NAME_HINT[kind] ?? "e.g. Meezan savings"} />
      </Field>
      {kind === "gold" ? (
        <>
          <Field label="Weight in grams">
            <input type="number" required min="0.001" step="any" {...form.bind("grams")} />
          </Field>
          <Field label="Karat">
            <select {...form.bind("karat")}>
              {KARATS.map((k) => (
                <option key={k} value={k}>
                  {k}k
                </option>
              ))}
            </select>
          </Field>
          <Field label="Your own 24k rate per tola (optional)">
            <input type="number" min="1" step="any" {...form.bind("rate")} placeholder="Leave empty for the market rate" />
          </Field>
        </>
      ) : (
        <Field label={AMOUNT_LABEL[kind] ?? "Value"}>
          <input type="number" required min="0" step="0.01" {...form.bind("amount")} />
        </Field>
      )}
      {kind === "certificate" && (
        <>
          <Field label="Profit rate % per year">
            <input type="number" required min="0" max="100" step="0.01" {...form.bind("annual")} />
          </Field>
          <Field label="Started">
            <input type="date" required {...form.bind("start")} />
          </Field>
          <Field label="Matures (optional)">
            <input type="date" min={start} {...form.bind("maturity")} />
          </Field>
          <Field label="Profit is paid">
            <select {...form.bind("payout")}>
              <option value="at_maturity">At the end (grows)</option>
              <option value="periodic">Every month (principal stays)</option>
            </select>
          </Field>
        </>
      )}
      {kind === "liability" && (
        <>
          <Field label="Interest rate % per year (optional)">
            <input type="number" min="0" max="100" step="0.01" {...form.bind("annual")} />
          </Field>
          <Field label="Minimum monthly payment (optional)">
            <input type="number" min="0" step="0.01" {...form.bind("minPay")} />
          </Field>
        </>
      )}
    </EditorSheet>
  );
}
