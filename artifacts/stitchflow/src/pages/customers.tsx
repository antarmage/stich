import { useState } from "react";
import { useListCustomers, useCreateCustomer, useGetCustomer, useListMeasurements, useCreateMeasurement } from "@workspace/api-client-react";
import type { Customer } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, User2, Phone, Mail, Ruler, ChevronRight, BookOpen } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { getListCustomersQueryKey, getListMeasurementsQueryKey } from "@workspace/api-client-react";

const GARMENT_TYPES = ["Blouse", "Salwar Kameez", "Lehenga", "Saree", "Kurta", "Blazer", "Shirt", "Trousers", "Dress"];

// ─── Measurement fields per garment type ──────────────────────────────────────

const DEFAULT_MEASUREMENTS: Record<string, string[]> = {
  "Blouse":        ["Chest", "Waist", "Hip", "Shoulder Width", "Sleeve Length", "Blouse Length", "Neck Depth Front", "Neck Depth Back"],
  "Salwar Kameez": ["Chest", "Waist", "Hip", "Shoulder Width", "Sleeve Length", "Kameez Length", "Salwar Length", "Calf"],
  "Lehenga":       ["Waist", "Hip", "Lehenga Length", "Blouse Chest", "Blouse Length", "Shoulder Width", "Sleeve Length"],
  "Saree":         ["Blouse Chest", "Blouse Waist", "Blouse Length", "Shoulder Width", "Sleeve Length", "Neck Depth Front", "Neck Depth Back"],
  "Kurta":         ["Chest", "Waist", "Hip", "Shoulder Width", "Sleeve Length", "Kurta Length"],
  "Blazer":        ["Chest", "Waist", "Hip", "Shoulder Width", "Sleeve Length", "Blazer Length", "Back Width"],
  "Shirt":         ["Chest", "Waist", "Shoulder Width", "Sleeve Length", "Shirt Length", "Neck"],
  "Trousers":      ["Waist", "Hip", "Inseam", "Thigh", "Knee", "Bottom Width", "Rise"],
  "Dress":         ["Chest", "Waist", "Hip", "Shoulder Width", "Sleeve Length", "Dress Length", "Back Width"],
};

// ─── Measurement guides — where & how to take each measurement ────────────────

const MEASUREMENT_GUIDES: Record<string, { emoji: string; tip: string }> = {
  "Chest":           { emoji: "📐", tip: "Around the fullest part of bust, tape parallel to floor. Do not pull tight." },
  "Waist":           { emoji: "📐", tip: "Around the natural waistline — the narrowest point, ~1\" above the navel." },
  "Hip":             { emoji: "📐", tip: "Around the fullest part of hips, roughly 7–9\" below the waist." },
  "Shoulder Width":  { emoji: "📐", tip: "Across the back from one shoulder point to the other, at the base of neck." },
  "Sleeve Length":   { emoji: "📐", tip: "From shoulder point down to the wrist, with arm slightly bent at elbow." },
  "Blouse Length":   { emoji: "📐", tip: "From the nape of neck vertically down to desired blouse hem length." },
  "Blouse Chest":    { emoji: "📐", tip: "Around the fullest part of bust, tape parallel to floor." },
  "Blouse Waist":    { emoji: "📐", tip: "Around the natural waistline — narrowest point." },
  "Neck Depth Front":{ emoji: "📐", tip: "From shoulder seam down to the desired front neckline depth." },
  "Neck Depth Back": { emoji: "📐", tip: "From shoulder seam to desired back neckline depth (usually shallower than front)." },
  "Kameez Length":   { emoji: "📐", tip: "From nape of neck to desired kameez hem (knee, mid-calf, etc.)." },
  "Salwar Length":   { emoji: "📐", tip: "From waist to ankle (or desired length). Include waistband if applicable." },
  "Lehenga Length":  { emoji: "📐", tip: "From waist to desired hem. Floor-length = waist to floor minus shoe heel." },
  "Kurta Length":    { emoji: "📐", tip: "From nape of neck to desired kurta hem. Common: knee, mid-thigh." },
  "Blazer Length":   { emoji: "📐", tip: "From nape of neck to desired back hem (usually wrist-level at sides)." },
  "Shirt Length":    { emoji: "📐", tip: "From nape of neck to hem. Dress shirt: mid-fly. Casual: hip bone." },
  "Dress Length":    { emoji: "📐", tip: "From highest shoulder point to desired hem (mini / knee / midi / maxi)." },
  "Back Width":      { emoji: "📐", tip: "Across the back between underarm seams, taken 1\" below armhole." },
  "Calf":            { emoji: "📐", tip: "Around the widest part of the calf muscle, kept straight." },
  "Inseam":          { emoji: "📐", tip: "From crotch seam to hem along the inner leg." },
  "Thigh":           { emoji: "📐", tip: "Around the widest part of the thigh, just below the crotch." },
  "Knee":            { emoji: "📐", tip: "Around the knee at its widest point, leg slightly bent." },
  "Bottom Width":    { emoji: "📐", tip: "The desired finished trouser opening (measured flat × 2 = circumference)." },
  "Rise":            { emoji: "📐", tip: "From crotch seam to top of waistband, sitting down for accurate measure." },
  "Neck":            { emoji: "📐", tip: "Around the base of neck where collar sits. Add ½\" for comfort." },
};

// ─── Standard size reference tables ──────────────────────────────────────────

interface SizeRef { size: string; chest: string; waist: string; hip: string; }

const SIZE_REFS: Record<string, SizeRef[]> = {
  "Blouse": [
    { size: "XS", chest: "32\"", waist: "26\"", hip: "35\"" },
    { size: "S",  chest: "34\"", waist: "28\"", hip: "37\"" },
    { size: "M",  chest: "36\"", waist: "30\"", hip: "39\"" },
    { size: "L",  chest: "38\"", waist: "32\"", hip: "41\"" },
    { size: "XL", chest: "40\"", waist: "34\"", hip: "43\"" },
    { size: "XXL",chest: "42\"", waist: "36\"", hip: "45\"" },
  ],
  "Salwar Kameez": [
    { size: "XS", chest: "32\"", waist: "26\"", hip: "34\"" },
    { size: "S",  chest: "34\"", waist: "28\"", hip: "36\"" },
    { size: "M",  chest: "36\"", waist: "30\"", hip: "38\"" },
    { size: "L",  chest: "38\"", waist: "32\"", hip: "40\"" },
    { size: "XL", chest: "40\"", waist: "34\"", hip: "42\"" },
    { size: "XXL",chest: "42\"", waist: "36\"", hip: "44\"" },
  ],
  "Lehenga": [
    { size: "XS", chest: "32\"", waist: "25\"", hip: "35\"" },
    { size: "S",  chest: "34\"", waist: "27\"", hip: "37\"" },
    { size: "M",  chest: "36\"", waist: "29\"", hip: "39\"" },
    { size: "L",  chest: "38\"", waist: "31\"", hip: "41\"" },
    { size: "XL", chest: "40\"", waist: "33\"", hip: "43\"" },
    { size: "XXL",chest: "42\"", waist: "35\"", hip: "45\"" },
  ],
  "Trousers": [
    { size: "26W", chest: "—",   waist: "26\"", hip: "34\"" },
    { size: "28W", chest: "—",   waist: "28\"", hip: "36\"" },
    { size: "30W", chest: "—",   waist: "30\"", hip: "38\"" },
    { size: "32W", chest: "—",   waist: "32\"", hip: "40\"" },
    { size: "34W", chest: "—",   waist: "34\"", hip: "42\"" },
    { size: "36W", chest: "—",   waist: "36\"", hip: "44\"" },
  ],
  "Shirt": [
    { size: "38",  chest: "38\"", waist: "34\"", hip: "—" },
    { size: "40",  chest: "40\"", waist: "36\"", hip: "—" },
    { size: "42",  chest: "42\"", waist: "38\"", hip: "—" },
    { size: "44",  chest: "44\"", waist: "40\"", hip: "—" },
    { size: "46",  chest: "46\"", waist: "42\"", hip: "—" },
  ],
};

// ─── Measurement guide right panel ───────────────────────────────────────────

function MeasurementGuidePanel({ fields, garmentType }: { fields: string[]; garmentType: string }) {
  const sizeRef = SIZE_REFS[garmentType];

  return (
    <div className="space-y-4 border-l border-border pl-5">
      <div className="flex items-center gap-1.5">
        <BookOpen size={13} className="text-accent" />
        <h3 className="text-sm font-semibold text-foreground">Measurement Guide</h3>
      </div>

      <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
        {fields.map(f => {
          const guide = MEASUREMENT_GUIDES[f];
          return (
            <div key={f} className="p-2.5 rounded-lg bg-muted/60 border border-border/50">
              <p className="text-xs font-semibold text-foreground mb-0.5">{guide?.emoji ?? "📏"} {f}</p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {guide?.tip ?? "Measure as appropriate for this garment."}
              </p>
            </div>
          );
        })}
      </div>

      {sizeRef && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-foreground">Standard Size Reference</p>
          <div className="overflow-hidden rounded-lg border border-border text-xs">
            <table className="w-full">
              <thead>
                <tr className="bg-muted/80">
                  <th className="text-left px-2 py-1.5 text-muted-foreground font-medium">Size</th>
                  <th className="text-center px-2 py-1.5 text-muted-foreground font-medium">Chest</th>
                  <th className="text-center px-2 py-1.5 text-muted-foreground font-medium">Waist</th>
                  <th className="text-center px-2 py-1.5 text-muted-foreground font-medium">Hip</th>
                </tr>
              </thead>
              <tbody>
                {sizeRef.map((row, i) => (
                  <tr key={row.size} className={i % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                    <td className="px-2 py-1.5 font-semibold text-foreground">{row.size}</td>
                    <td className="px-2 py-1.5 text-center text-muted-foreground">{row.chest}</td>
                    <td className="px-2 py-1.5 text-center text-muted-foreground">{row.waist}</td>
                    <td className="px-2 py-1.5 text-center text-muted-foreground">{row.hip}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted-foreground/70">All measurements in inches</p>
        </div>
      )}
    </div>
  );
}

// ─── Customer Detail ──────────────────────────────────────────────────────────

function CustomerDetail({ id }: { id: number }) {
  const { data: customer } = useGetCustomer(id);
  const { data: measurements } = useListMeasurements(id);
  const { mutate: createMeasurement, isPending } = useCreateMeasurement();
  const qc = useQueryClient();

  const [showMeasure, setShowMeasure] = useState(false);
  const [garmentType, setGarmentType] = useState("Blouse");
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");

  const fields = DEFAULT_MEASUREMENTS[garmentType] ?? ["Chest", "Waist", "Hip", "Length"];

  const handleSaveMeasurement = () => {
    const numericValues: Record<string, number> = {};
    for (const f of fields) {
      const v = parseFloat(values[f] ?? "0");
      if (!isNaN(v)) numericValues[f] = v;
    }
    createMeasurement(
      { customerId: id, data: { garmentType, values: numericValues, notes: notes || undefined } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListMeasurementsQueryKey(id) });
          setShowMeasure(false);
          setValues({});
          setNotes("");
        },
      }
    );
  };

  if (!customer) return <div className="p-8 text-center text-muted-foreground">Loading…</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground">{customer.name}</h2>
          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1"><Phone size={13} />{customer.phone}</span>
            {customer.email && <span className="flex items-center gap-1"><Mail size={13} />{customer.email}</span>}
          </div>
        </div>
        <div className="text-right text-sm">
          {customer.totalOrders != null && <p className="font-medium">{customer.totalOrders} orders</p>}
          {customer.totalSpent != null && <p className="text-muted-foreground">₹{customer.totalSpent.toLocaleString()} spent</p>}
        </div>
      </div>

      {customer.notes && (
        <p className="text-sm text-muted-foreground bg-muted rounded-lg px-3 py-2">{customer.notes}</p>
      )}

      <Tabs defaultValue="measurements">
        <TabsList>
          <TabsTrigger value="measurements">Measurements</TabsTrigger>
        </TabsList>
        <TabsContent value="measurements" className="space-y-3 mt-3">
          <div className="flex justify-end">
            <Button size="sm" onClick={() => setShowMeasure(true)} className="gap-1.5">
              <Ruler size={14} /> Record Measurement
            </Button>
          </div>

          {(!measurements || measurements.length === 0) ? (
            <p className="text-sm text-muted-foreground py-4 text-center">No measurements recorded yet</p>
          ) : (
            measurements.map(m => (
              <Card key={m.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-3">
                    <Badge variant="secondary">{m.garmentType}</Badge>
                    <span className="text-xs text-muted-foreground">{format(parseISO(m.createdAt), "MMM d, yyyy")}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {Object.entries(m.values).map(([k, v]) => (
                      <div key={k} className="text-xs">
                        <span className="text-muted-foreground">{k}</span>
                        <span className="block font-medium text-foreground">{v}"</span>
                      </div>
                    ))}
                  </div>
                  {m.notes && <p className="text-xs text-muted-foreground mt-2 border-t pt-2">{m.notes}</p>}
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>
      </Tabs>

      {/* ── Record Measurement Dialog — two-panel layout ── */}
      <Dialog open={showMeasure} onOpenChange={setShowMeasure}>
        <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ruler size={16} className="text-accent" />
              Record Measurement — {customer.name}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-[1fr_240px] gap-0 py-2">
            {/* Left: form */}
            <div className="space-y-4 pr-5">
              <div className="space-y-1.5">
                <Label>Garment type</Label>
                <select
                  className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background"
                  value={garmentType}
                  onChange={e => { setGarmentType(e.target.value); setValues({}); }}
                >
                  {GARMENT_TYPES.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {fields.map(f => (
                  <div key={f} className="space-y-1">
                    <Label className="text-xs text-foreground">{f} <span className="text-muted-foreground font-normal">(inches)</span></Label>
                    <Input
                      type="number"
                      step="0.25"
                      placeholder="0.00"
                      value={values[f] ?? ""}
                      onChange={e => setValues(p => ({ ...p, [f]: e.target.value }))}
                    />
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <Label>Notes</Label>
                <Textarea
                  placeholder="Special fitting notes, posture details, alterations…"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  rows={2}
                />
              </div>
            </div>

            {/* Right: guide panel */}
            <MeasurementGuidePanel fields={fields} garmentType={garmentType} />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMeasure(false)}>Cancel</Button>
            <Button onClick={handleSaveMeasurement} disabled={isPending}>
              {isPending ? "Saving…" : "Save Measurements"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ─── Main Customers Page ──────────────────────────────────────────────────────

export default function CustomersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newCustomer, setNewCustomer] = useState({ name: "", phone: "", email: "", whatsapp: "", address: "", notes: "" });

  const { data, isLoading } = useListCustomers({ search: search || undefined, page, limit: 20 });
  const { mutate: createCustomer, isPending: creating } = useCreateCustomer();

  const set = (f: keyof typeof newCustomer) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setNewCustomer(p => ({ ...p, [f]: e.target.value }));

  const handleCreate = () => {
    if (!newCustomer.name || !newCustomer.phone) return;
    createCustomer(
      { data: { name: newCustomer.name, phone: newCustomer.phone, email: newCustomer.email || undefined, whatsapp: newCustomer.whatsapp || undefined, address: newCustomer.address || undefined, notes: newCustomer.notes || undefined } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListCustomersQueryKey() });
          setShowNew(false);
          setNewCustomer({ name: "", phone: "", email: "", whatsapp: "", address: "", notes: "" });
        },
      }
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Customers</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{data?.total ?? 0} total customers</p>
        </div>
        <Button onClick={() => setShowNew(true)} className="gap-2">
          <Plus size={16} /> Add Customer
        </Button>
      </div>

      <div className="relative mb-4">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name or phone…"
          className="pl-9"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-2">
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-4">Loading…</p>
          ) : (data?.data ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">No customers found</p>
          ) : (
            (data?.data ?? []).map((c: Customer) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left p-3.5 rounded-xl border transition-colors ${selectedId === c.id ? "border-primary bg-primary/5" : "border-card-border bg-card hover:border-muted-foreground/30"}`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
                      <User2 size={16} className="text-primary" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-foreground">{c.name}</p>
                      <p className="text-xs text-muted-foreground">{c.phone}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {c.totalOrders != null && <Badge variant="secondary" className="text-xs">{c.totalOrders} orders</Badge>}
                    <ChevronRight size={14} className="text-muted-foreground" />
                  </div>
                </div>
              </button>
            ))
          )}

          {data && data.total > 20 && (
            <div className="flex gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
              <Button variant="outline" size="sm" onClick={() => setPage(p => p + 1)} disabled={page * 20 >= data.total}>Next</Button>
            </div>
          )}
        </div>

        <div className="lg:col-span-3">
          {selectedId ? (
            <Card>
              <CardContent className="p-5">
                <CustomerDetail id={selectedId} />
              </CardContent>
            </Card>
          ) : (
            <div className="flex items-center justify-center h-64 rounded-xl border-2 border-dashed border-border text-muted-foreground text-sm">
              Select a customer to view details
            </div>
          )}
        </div>
      </div>

      {/* Add Customer Dialog */}
      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Customer</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Full name *</Label>
                <Input placeholder="Priya Sharma" value={newCustomer.name} onChange={set("name")} />
              </div>
              <div className="space-y-1.5">
                <Label>Phone *</Label>
                <Input type="tel" placeholder="+91 98765 43210" value={newCustomer.phone} onChange={set("phone")} />
              </div>
              <div className="space-y-1.5">
                <Label>WhatsApp</Label>
                <Input type="tel" placeholder="Same as phone" value={newCustomer.whatsapp} onChange={set("whatsapp")} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Email</Label>
                <Input type="email" placeholder="priya@example.com" value={newCustomer.email} onChange={set("email")} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Address</Label>
                <Input placeholder="City, area…" value={newCustomer.address} onChange={set("address")} />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Notes</Label>
                <Textarea placeholder="Preferences, allergies, style notes…" value={newCustomer.notes} onChange={set("notes")} rows={2} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={creating || !newCustomer.name || !newCustomer.phone}>
              {creating ? "Saving…" : "Add Customer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
