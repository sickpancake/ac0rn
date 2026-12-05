import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { CATEGORIES, fmtQty, toBaseQuantity, unitChoices } from "@/lib/categories";
import type { Category } from "@/lib/contracts";

/** Unit picker beside an amount field: the category's base unit, or the next unit up for bigger bills. */
export function UnitSelect({ id, category, unit, onChange }: { id: string; category: Category; unit: string; onChange: (unit: string) => void }) {
  return (
    <NativeSelect id={id} aria-label="Unit" className="shrink-0 tabular" value={unit} onChange={(e) => onChange(e.target.value)}>
      {unitChoices(category).map((u) => <NativeSelectOption key={u} value={u}>{u}</NativeSelectOption>)}
    </NativeSelect>
  );
}

/** "= 12,000 kWh" under the field when the amount was typed in the larger unit, so the saved figure is no surprise. */
export function BaseUnitHint({ category, quantity, unit }: { category: Category; quantity: string; unit: string }) {
  const base = CATEGORIES[category].unit;
  const q = quantity === "" ? null : toBaseQuantity(category, Number(quantity), unit);
  if (unit === base || q === null || !Number.isFinite(q)) return null;
  return <p className="tabular text-xs text-muted-foreground">= {fmtQty(q)} {base}</p>;
}
