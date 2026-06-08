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
import { Check, ChevronLeft, ChevronRight, Loader2, Ruler } from "lucide-react";
import { format, parseISO } from "date-fns";
import {
  GARMENT_TYPES, DEFAULT_MEASUREMENTS, FIELD_ZONES, ZONE_ORDER,
} from "@/lib/measurement-data";
import { BodyPersonaSvg, MeasurementGuidePanel } from "@/components/MeasurementGuidePanel";

// ─── Types ────────────────────────────────────────────────────────────────────

type WizardStep = { zone: string; fields: string[] };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitialGarmentType(): string {
  const param = new URLSearchParams(window.location.search).get("garment") ?? "";
  return GARMENT_TYPES.includes(param) ? param : "Blouse";
}

function buildSteps(garmentType: string): WizardStep[] {
  const fields = DEFAULT_MEASUREMENTS[garmentType] ?? [];
  const zoneSteps = ZONE_ORDER
    .map(zone => ({ zone, fields: fields.filter(f => FIELD_ZONES[f] === zone) }))
    .filter(z => z.fields.length > 0);
  const other = fields.filter(f => !FIELD_ZONES[f]);
  if (other.length > 0) zoneSteps.push({ zone: "Other", fields: other });
  return [...zoneSteps, { zone: "Review", fields: [] }];
}

const ZONE_DESCRIPTIONS: Record<string, string> = {
  "Above Waist": "Chest, waist, shoulders, neck and upper back — take these with the customer standing relaxed.",
  "Arms":        "Sleeve and arm length — measure with the arm slightly bent at the elbow.",
  "Below Waist": "Hip, thigh, knee, calf and leg measurements.",
  "Lengths":     "Garment length from shoulder or waist down to the desired hem.",
  "Other":       "Additional measurements for this garment type.",
};

// ─── Measurement Page (Wizard) ────────────────────────────────────────────────

export default function MeasurementPage({ id }: { id: number }) {
  const [, navigate] = useLocation();
  const qc = useQueryClient();

  const { data: customer } = useGetCustomer(id);
  const { data: measurements } = useListMeasurements(id);
  const { mutate: createMeasurement, isPending } = useCreateMeasurement();

  const [garmentType, setGarmentType] = useState(getInitialGarmentType);
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");
  const [stepIdx, setStepIdx] = useState(0);

  const allFields = DEFAULT_MEASUREMENTS[garmentType] ?? [];
  const steps = buildSteps(garmentType);
  const currentStep = steps[stepIdx];
  const isReview = currentStep.zone === "Review";

  const prevMeasurement = measurements?.find(m => m.garmentType === garmentType);
  const prevValues = (prevMeasurement?.values ?? {}) as Record<string, number>;

  const goBack = () => navigate(`/customers?selected=${id}`);

  const handleStyleSelect = (name: string) => {
    const tag = `Style: ${name}`;
    setNotes(p => (p.includes(tag) ? p : p ? `${p}\n${tag}` : tag));
  };

  const handleGarmentChange = (g: string) => {
    setGarmentType(g);
    setValues({});
    setNotes("");
    setStepIdx(0);
  };

  const handleSave = () => {
    const numericValues: Record<string, number> = {};
    for (const f of allFields) {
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

  const bodyValues = {
    chest: parseFloat(values["Chest"] ?? values["Blouse Chest"] ?? "") || undefined,
    waist: parseFloat(values["Waist"] ?? values["Blouse Waist"] ?? "") || undefined,
    hip:   parseFloat(values["Hip"] ?? "") || undefined,
  };

  const guideFields = isReview ? allFields : currentStep.fields;

  if (!customer) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground text-sm">
        Loading…
      </div>
    );
  }

  return (
    <div className="flex flex-col" style={{ height: "calc(100vh - 64px)" }}>

      {/* ── Header ── */}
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
              onChange={e => handleGarmentChange(e.target.value)}
            >
              {GARMENT_TYPES.map(g => <option key={g} value={g}>{g}</option>)}
            </select>
          </div>
        </div>

        {/* ── Step progress pills ── */}
        <div className="flex items-center gap-2 mt-3 flex-wrap">
          {steps.map((step, idx) => {
            const done   = idx < stepIdx;
            const active = idx === stepIdx;
            return (
              <button
                key={step.zone}
                onClick={() => setStepIdx(idx)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition-all ${
                  active
                    ? "bg-[#1C2B4A] text-white shadow-sm"
                    : done
                    ? "bg-accent/15 text-accent border border-accent/30 hover:bg-accent/20"
                    : "bg-muted text-muted-foreground border border-border hover:text-foreground"
                }`}
              >
                {done ? (
                  <Check size={10} />
                ) : (
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold ${
                      active ? "bg-white/20" : "bg-border"
                    }`}
                  >
                    {idx + 1}
                  </span>
                )}
                {step.zone}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Three-column content ── */}
      <div className="flex-1 grid grid-cols-[210px_1fr_280px] overflow-hidden">

        {/* Column 1: Body diagram with zone highlight */}
        <div className="border-r border-border flex flex-col items-center pt-6 px-3 bg-muted/20 overflow-y-auto gap-4">
          <BodyPersonaSvg
            measurements={bodyValues}
            width={178}
            highlightZone={isReview ? undefined : currentStep.zone}
          />
          {prevMeasurement && (
            <p className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200/70 rounded-lg px-2.5 py-2 text-center leading-relaxed">
              ✦ Previous {garmentType}<br />values shown as amber<br />placeholders
            </p>
          )}
          {/* Mini zone legend */}
          {!isReview && (
            <div className="w-full space-y-1 px-1">
              {steps.filter(s => s.zone !== "Review").map((s, idx) => (
                <button
                  key={s.zone}
                  onClick={() => setStepIdx(idx)}
                  className={`w-full text-left flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] transition-colors ${
                    s.zone === currentStep.zone
                      ? "bg-[#1C2B4A] text-white font-semibold"
                      : idx < stepIdx
                      ? "text-accent bg-accent/8 font-medium"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {idx < stepIdx ? (
                    <Check size={10} className="shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full bg-border/60 flex items-center justify-center text-[9px] font-bold shrink-0">{idx + 1}</span>
                  )}
                  {s.zone}
                  <span className="ml-auto text-[10px] opacity-60">{s.fields.length}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Column 2: Step fields or review */}
        <div className="overflow-y-auto p-7">
          {isReview ? (
            <ReviewStep
              steps={steps}
              values={values}
              prevValues={prevValues}
              allFields={allFields}
              notes={notes}
              onNotesChange={setNotes}
              garmentType={garmentType}
            />
          ) : (
            <ZoneStep
              step={currentStep}
              values={values}
              prevValues={prevValues}
              onChange={(f, v) => setValues(p => ({ ...p, [f]: v }))}
            />
          )}

          {/* Navigation */}
          <div className="flex items-center gap-3 mt-8 pt-5 border-t border-border">
            {stepIdx > 0 ? (
              <Button variant="outline" onClick={() => setStepIdx(s => s - 1)}>
                <ChevronLeft size={14} /> Back
              </Button>
            ) : (
              <Button variant="outline" onClick={goBack}>
                Cancel
              </Button>
            )}

            <div className="flex-1" />

            <span className="text-xs text-muted-foreground">
              {stepIdx + 1} / {steps.length}
            </span>

            {isReview ? (
              <Button onClick={handleSave} disabled={isPending} className="gap-1.5 min-w-[160px]">
                {isPending ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
                {isPending ? "Saving…" : "Save Measurements"}
              </Button>
            ) : (
              <Button onClick={() => setStepIdx(s => s + 1)} className="gap-1">
                Next <ChevronRight size={14} />
              </Button>
            )}
          </div>
        </div>

        {/* Column 3: Guide panel (scoped to current zone) */}
        <div className="overflow-hidden border-l border-border">
          <div className="p-4 h-full">
            <MeasurementGuidePanel
              fields={guideFields}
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

// ─── ZoneStep ─────────────────────────────────────────────────────────────────

function ZoneStep({
  step,
  values,
  prevValues,
  onChange,
}: {
  step: WizardStep;
  values: Record<string, string>;
  prevValues: Record<string, number>;
  onChange: (field: string, value: string) => void;
}) {
  return (
    <div className="space-y-6 max-w-md">
      <div>
        <h2 className="text-xl font-semibold text-foreground">{step.zone}</h2>
        <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
          {ZONE_DESCRIPTIONS[step.zone] ?? "Enter measurements for this zone."}
        </p>
      </div>

      <div className={`grid gap-5 ${step.fields.length <= 2 ? "grid-cols-2" : "grid-cols-2"}`}>
        {step.fields.map(f => {
          const hasPlaceholder = prevValues[f] != null && !(values[f] ?? "");
          return (
            <div key={f} className="space-y-1.5">
              <Label className="text-sm font-medium text-foreground">
                {f}
                <span className="text-muted-foreground font-normal text-xs ml-1.5">inches</span>
              </Label>
              <Input
                type="number"
                step="0.25"
                min="0"
                placeholder={prevValues[f] != null ? `${prevValues[f]} (prev)` : "0.00"}
                value={values[f] ?? ""}
                onChange={e => onChange(f, e.target.value)}
                className={`text-base h-11 ${
                  hasPlaceholder ? "placeholder:text-amber-500/70 placeholder:text-xs" : ""
                }`}
                autoFocus={step.fields.indexOf(f) === 0}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── ReviewStep ───────────────────────────────────────────────────────────────

function ReviewStep({
  steps,
  values,
  prevValues,
  allFields,
  notes,
  onNotesChange,
  garmentType,
}: {
  steps: WizardStep[];
  values: Record<string, string>;
  prevValues: Record<string, number>;
  allFields: string[];
  notes: string;
  onNotesChange: (v: string) => void;
  garmentType: string;
}) {
  const entered = allFields.filter(f => {
    const v = parseFloat(values[f] ?? "");
    return !isNaN(v) && v > 0;
  });
  const missing = allFields.filter(f => {
    const v = parseFloat(values[f] ?? "");
    return isNaN(v) || v <= 0;
  });

  return (
    <div className="space-y-6 max-w-lg">
      <div>
        <h2 className="text-xl font-semibold text-foreground">Review & Save</h2>
        <p className="text-sm text-muted-foreground mt-1">
          {garmentType} — {entered.length} of {allFields.length} fields entered
          {missing.length > 0 && (
            <span className="text-amber-600 ml-1">· {missing.length} blank</span>
          )}
        </p>
      </div>

      {steps
        .filter(s => s.zone !== "Review" && s.fields.length > 0)
        .map(s => (
          <div key={s.zone} className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              {s.zone}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {s.fields.map(f => {
                const raw = values[f];
                const num = parseFloat(raw ?? "");
                const hasValue = !isNaN(num) && num > 0;
                const prev = prevValues[f];
                return (
                  <div
                    key={f}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-lg border ${
                      hasValue
                        ? "bg-background border-border"
                        : "bg-muted/40 border-border/50"
                    }`}
                  >
                    <span className="text-xs text-muted-foreground">{f}</span>
                    <span
                      className={`text-sm font-semibold ${
                        hasValue ? "text-foreground" : "text-muted-foreground/50"
                      }`}
                    >
                      {hasValue ? `${num}"` : prev != null ? `(${prev}")` : "—"}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}

      <div className="space-y-2">
        <Label className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Fitting Notes
        </Label>
        <Textarea
          placeholder="Special fitting notes, posture details, style preferences, alterations…"
          value={notes}
          onChange={e => onNotesChange(e.target.value)}
          rows={3}
        />
      </div>

      {missing.length > 0 && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 leading-relaxed">
          These fields were left blank and will not be saved:{" "}
          <span className="font-medium">{missing.join(", ")}</span>
        </p>
      )}
    </div>
  );
}
