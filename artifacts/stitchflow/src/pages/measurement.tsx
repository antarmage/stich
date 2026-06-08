import { useState } from "react";
import {
  useGetCustomer, useListMeasurements, useCreateMeasurement,
  getListMeasurementsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Check, ChevronLeft, Loader2, Ruler } from "lucide-react";
import { format, parseISO } from "date-fns";
import {
  GARMENT_TYPES, DEFAULT_MEASUREMENTS, FIELD_ZONES, ZONE_ORDER,
} from "@/lib/measurement-data";
import { BodyPersonaSvg, MeasurementGuidePanel } from "@/components/MeasurementGuidePanel";

// ─── Measurement Page ─────────────────────────────────────────────────────────

function getInitialGarmentType(): string {
  const param = new URLSearchParams(window.location.search).get("garment") ?? "";
  return GARMENT_TYPES.includes(param) ? param : "Blouse";
}

export default function MeasurementPage({ id }: { id: number }) {
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: customer } = useGetCustomer(id);
  const { data: measurements } = useListMeasurements(id);
  const { mutate: createMeasurement, isPending } = useCreateMeasurement();

  const [garmentType, setGarmentType] = useState(getInitialGarmentType);
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");

  const fields = DEFAULT_MEASUREMENTS[garmentType] ?? [];

  const prevMeasurement = measurements?.find(m => m.garmentType === garmentType);
  const prevValues = (prevMeasurement?.values ?? {}) as Record<string, number>;

  const fieldsByZone = ZONE_ORDER
    .map(zone => ({ zone, fields: fields.filter(f => FIELD_ZONES[f] === zone) }))
    .filter(z => z.fields.length > 0);
  const ungroupedFields = fields.filter(f => !FIELD_ZONES[f]);

  const handleStyleSelect = (name: string) => {
    const tag = `Style: ${name}`;
    setNotes(p => p.includes(tag) ? p : p ? `${p}\n${tag}` : tag);
  };

  // Navigate back to the customer list with this customer pre-selected
  const goBack = () => navigate(`/customers?selected=${id}`);

  const handleSave = () => {
    const numericValues: Record<string, number> = {};
    for (const f of fields) {
      const v = parseFloat(values[f] ?? "");
      if (!isNaN(v) && v > 0) numericValues[f] = v;
    }
    createMeasurement(
      { customerId: id, data: { garmentType, values: numericValues, notes: notes || undefined } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListMeasurementsQueryKey(id) });
          goBack();
        },
      }
    );
  };

  // Numeric values for the live body diagram annotations
  const bodyValues = {
    chest: parseFloat(values["Chest"] ?? values["Blouse Chest"] ?? "") || undefined,
    waist: parseFloat(values["Waist"] ?? values["Blouse Waist"] ?? "") || undefined,
    hip: parseFloat(values["Hip"] ?? "") || undefined,
  };

  if (!customer) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 64px)" }}>

      {/* ── Header breadcrumb ── */}
      <div className="border-b border-border bg-background px-6 py-3 shrink-0">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 min-w-0 flex-wrap">
            <button
              onClick={goBack}
              className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors shrink-0"
            >
              <ChevronLeft size={15} /> Customers
            </button>
            <span className="text-muted-foreground/40 text-sm">/</span>
            <span className="text-sm font-medium text-foreground truncate">{customer.name}</span>
            <span className="text-muted-foreground/40 text-sm">/</span>
            <span className="flex items-center gap-1.5 text-sm text-muted-foreground shrink-0">
              <Ruler size={13} className="text-accent" />
              Record Measurement
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {prevMeasurement && (
              <span className="text-[11px] text-muted-foreground hidden sm:block">
                Last {garmentType}: {format(parseISO(prevMeasurement.createdAt), "MMM d, yyyy")}
              </span>
            )}
            <select
              className="border border-input rounded-md px-3 py-1.5 text-sm bg-background font-medium focus:outline-none focus:ring-1 focus:ring-accent"
              value={garmentType}
              onChange={e => {
                setGarmentType(e.target.value);
                setValues({});
                setNotes("");
              }}
            >
              {GARMENT_TYPES.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>

        {prevMeasurement && (
          <p className="text-[11px] text-amber-600/80 bg-amber-50 border border-amber-200/60 rounded px-2.5 py-1 mt-2 w-fit">
            Previous {garmentType} measurements shown as placeholders — enter new values to record an updated session
          </p>
        )}
      </div>

      {/* ── Two-column content ── */}
      <div className="flex-1 grid grid-cols-[1fr_296px] overflow-hidden">

        {/* Left: annotated body diagram + zone-grouped form */}
        <div className="overflow-y-auto p-6">
          <div className="max-w-2xl space-y-6">

            {/* Annotated body diagram with garment-specific callouts */}
            <div className="flex justify-center py-2">
              <BodyPersonaSvg
                measurements={bodyValues}
                width={280}
                fields={fields}
              />
            </div>

            {/* Zone-grouped measurement fields */}
            {fieldsByZone.map(({ zone, fields: zFields }) => (
              <ZoneSection
                key={zone}
                zone={zone}
                fields={zFields}
                values={values}
                prevValues={prevValues}
                onChange={(f, v) => setValues(p => ({ ...p, [f]: v }))}
              />
            ))}

            {/* Catch-all for any field not in a defined zone */}
            {ungroupedFields.length > 0 && (
              <ZoneSection
                zone="Other"
                fields={ungroupedFields}
                values={values}
                prevValues={prevValues}
                onChange={(f, v) => setValues(p => ({ ...p, [f]: v }))}
              />
            )}

            {/* Fitting notes */}
            <div className="space-y-3">
              <SectionDivider label="Notes" />
              <Textarea
                placeholder="Special fitting notes, posture details, style preferences, alterations…"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                rows={3}
              />
            </div>

            {/* Save / Cancel */}
            <div className="flex gap-3 pb-8">
              <Button variant="outline" onClick={goBack}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={isPending} className="gap-1.5">
                {isPending
                  ? <Loader2 size={14} className="animate-spin" />
                  : <Check size={14} />}
                {isPending ? "Saving…" : "Save Measurements"}
              </Button>
            </div>

          </div>
        </div>

        {/* Right: reference images, design styles, measurement guide */}
        <div className="overflow-hidden border-l border-border">
          <div className="p-4 h-full">
            <MeasurementGuidePanel
              fields={fields}
              garmentType={garmentType}
              onStyleSelect={handleStyleSelect}
              customerId={id}
              fullHeight
            />
          </div>
        </div>

      </div>
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function SectionDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground whitespace-nowrap">
        {label}
      </span>
      <div className="flex-1 border-t border-border" />
    </div>
  );
}

function ZoneSection({
  zone,
  fields,
  values,
  prevValues,
  onChange,
}: {
  zone: string;
  fields: string[];
  values: Record<string, string>;
  prevValues: Record<string, number>;
  onChange: (field: string, value: string) => void;
}) {
  return (
    <div className="space-y-3">
      <SectionDivider label={zone} />
      <div className="grid grid-cols-3 gap-3">
        {fields.map(f => (
          <div key={f} className="space-y-1">
            <Label className="text-xs text-foreground leading-tight">
              {f}
              <span className="text-muted-foreground font-normal text-[10px] ml-1">in</span>
            </Label>
            <Input
              type="number"
              step="0.25"
              min="0"
              placeholder={prevValues[f] != null ? String(prevValues[f]) : "0.00"}
              value={values[f] ?? ""}
              onChange={e => onChange(f, e.target.value)}
              className={prevValues[f] != null && !values[f]
                ? "placeholder:text-amber-500/60 placeholder:text-xs"
                : ""}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
