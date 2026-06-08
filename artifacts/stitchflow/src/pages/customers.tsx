import { useState, useRef, useCallback } from "react";
import {
  useListCustomers, useCreateCustomer, useGetCustomer, useListMeasurements,
  useListCustomerDesigns, useCreateCustomerDesign, useDeleteCustomerDesign,
  getListCustomersQueryKey, getListMeasurementsQueryKey, getListCustomerDesignsQueryKey,
} from "@workspace/api-client-react";
import type { Customer } from "@workspace/api-client-react";
import { useUpload } from "@workspace/object-storage-web";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Search, User2, Phone, Mail, Ruler, ChevronRight, Upload, Trash2, ImageIcon, Loader2 } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { BodyPersonaSvg } from "@/components/MeasurementGuidePanel";

// ─── Design Board Tab ─────────────────────────────────────────────────────────

function DesignBoardTab({ customerId, measurements }: { customerId: number; measurements: { chest?: number; waist?: number; hip?: number } }) {
  const qc = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: designs, isLoading } = useListCustomerDesigns(customerId);
  const { mutate: saveDesign, isPending: saving } = useCreateCustomerDesign();
  const { mutate: removeDesign } = useDeleteCustomerDesign();

  const [uploading, setUploading] = useState(false);

  const { uploadFile } = useUpload({
    onSuccess: ({ objectPath, metadata }) => {
      const title = metadata.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
      saveDesign(
        { customerId, data: { objectPath, title } },
        {
          onSuccess: () => {
            qc.invalidateQueries({ queryKey: getListCustomerDesignsQueryKey(customerId) });
            setUploading(false);
          },
          onError: () => setUploading(false),
        }
      );
    },
    onError: () => setUploading(false),
  });

  const handleFileChange = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploading(true);
    await uploadFile(file);
  }, [uploadFile]);

  const handleDelete = (designId: number) => {
    removeDesign(
      { customerId, designId },
      { onSuccess: () => qc.invalidateQueries({ queryKey: getListCustomerDesignsQueryKey(customerId) }) }
    );
  };

  const isBusy = uploading || saving;

  return (
    <div className="space-y-5">
      <div className="flex gap-5">
        <BodyPersonaSvg measurements={measurements} />

        <div className="flex-1 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground mb-0.5">Design Board</p>
              <p className="text-xs text-muted-foreground">Upload reference images for this customer</p>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isBusy}
              className="gap-1.5 text-xs"
            >
              {isBusy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
              {isBusy ? "Uploading…" : "Add Image"}
            </Button>
          </div>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />

          {isLoading ? (
            <div className="flex items-center justify-center h-24 text-muted-foreground text-xs">Loading…</div>
          ) : !designs || designs.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-24 rounded-xl border-2 border-dashed border-border text-muted-foreground gap-2">
              <ImageIcon size={20} className="opacity-40" />
              <p className="text-xs">No design references yet</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {designs.map(d => (
                <div key={d.id} className="group relative rounded-lg overflow-hidden border border-border bg-muted">
                  <img
                    src={`/api/storage/objects/${d.objectPath}`}
                    alt={d.title}
                    className="w-full h-28 object-cover"
                    loading="lazy"
                  />
                  <div className="px-2 py-1.5 bg-background/90 backdrop-blur-sm">
                    <p className="text-xs font-medium text-foreground truncate">{d.title}</p>
                    {d.tag && <Badge variant="secondary" className="text-[9px] mt-0.5">{d.tag}</Badge>}
                  </div>
                  <button
                    onClick={() => handleDelete(d.id)}
                    className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-destructive text-destructive-foreground rounded-full p-1"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Customer Detail ──────────────────────────────────────────────────────────

function CustomerDetail({ id }: { id: number }) {
  const [, navigate] = useLocation();
  const { data: customer } = useGetCustomer(id);
  const { data: measurements } = useListMeasurements(id);

  if (!customer) return <div className="p-8 text-center text-muted-foreground">Loading…</div>;

  const latestBodyValues = (() => {
    const latest = measurements?.[0];
    if (!latest) return {};
    const v = latest.values as Record<string, number>;
    return { chest: v["Chest"] ?? v["Blouse Chest"], waist: v["Waist"], hip: v["Hip"] };
  })();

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
          <TabsTrigger value="designs">Design Board</TabsTrigger>
        </TabsList>

        <TabsContent value="designs" className="mt-3">
          <DesignBoardTab customerId={id} measurements={latestBodyValues} />
        </TabsContent>

        <TabsContent value="measurements" className="space-y-3 mt-3">
          <div className="flex justify-end">
            <Button
              size="sm"
              className="gap-1.5"
              onClick={() => navigate(`/customers/${id}/measure`)}
            >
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
    </div>
  );
}

// ─── Main Customers Page ──────────────────────────────────────────────────────

export default function CustomersPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  // Restore selection when navigating back from the measurement page
  const [selectedId, setSelectedId] = useState<number | null>(() => {
    const raw = new URLSearchParams(window.location.search).get("selected");
    return raw ? parseInt(raw) : null;
  });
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
