import { useState } from "react";
import { useListStaff, useCreateStaff, useUpdateStaff, useGetStaffPerformance } from "@workspace/api-client-react";
import type { StaffMember } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Plus, UserCog, Phone, Mail, TrendingUp, CheckCircle, Star } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListStaffQueryKey } from "@workspace/api-client-react";

const ROLES = ["master_tailor", "tailor", "cutter", "helper", "embroiderer", "manager"];

function StaffCard({ member, onSelect, selected }: { member: StaffMember; onSelect: () => void; selected: boolean }) {
  return (
    <button
      onClick={onSelect}
      className={`w-full text-left p-4 rounded-xl border transition-colors ${selected ? "border-primary bg-primary/5" : "border-card-border bg-card hover:border-muted-foreground/30"}`}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <p className="text-sm font-medium text-foreground">{member.name}</p>
          <p className="text-xs text-muted-foreground capitalize">{member.role.replace(/_/g, " ")}</p>
        </div>
        <Badge className={`text-xs ${member.isActive ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}>
          {member.isActive ? "Active" : "Inactive"}
        </Badge>
      </div>
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1"><Phone size={11} />{member.phone}</span>
      </div>
      {member.assignedOrdersCount != null && (
        <div className="mt-2 flex gap-3 text-xs">
          <span className="text-primary font-medium">{member.assignedOrdersCount} assigned</span>
          {member.completedOrdersCount != null && (
            <span className="text-muted-foreground">{member.completedOrdersCount} completed</span>
          )}
        </div>
      )}
    </button>
  );
}

function StaffDetail({ member }: { member: StaffMember }) {
  const qc = useQueryClient();
  const { data: perf } = useGetStaffPerformance(member.id);
  const { mutate: update } = useUpdateStaff();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: member.name, role: member.role, phone: member.phone, email: member.email ?? "", isActive: member.isActive, monthlySalary: String(member.monthlySalary ?? "") });

  const handleSave = () => {
    const salary = parseFloat(form.monthlySalary) || 0;
    update(
      { id: member.id, data: { name: form.name, role: form.role, phone: form.phone, email: form.email || undefined, isActive: form.isActive, ...(salary > 0 ? { monthlySalary: salary } : {}) } },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListStaffQueryKey() });
          setEditing(false);
        },
      }
    );
  };

  const set = (f: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(p => ({ ...p, [f]: e.target.value }));

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-lg font-bold text-foreground">{member.name}</h2>
          <p className="text-sm text-muted-foreground capitalize">{member.role.replace(/_/g, " ")}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>Edit</Button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-muted rounded-lg p-3">
          <p className="text-xs text-muted-foreground">Assigned</p>
          <p className="text-xl font-bold text-foreground">{member.assignedOrdersCount ?? 0}</p>
        </div>
        <div className="bg-muted rounded-lg p-3">
          <p className="text-xs text-muted-foreground">Completed</p>
          <p className="text-xl font-bold text-foreground">{member.completedOrdersCount ?? 0}</p>
        </div>
        {(member.monthlySalary ?? 0) > 0 && (
          <div className="col-span-2 bg-amber-50 border border-amber-100 rounded-lg p-3">
            <p className="text-xs text-amber-700">Monthly Salary</p>
            <p className="text-xl font-bold text-amber-900">₹{(member.monthlySalary ?? 0).toLocaleString("en-IN")}</p>
            <p className="text-[11px] text-amber-600 mt-0.5">≈ ₹{Math.round((member.monthlySalary ?? 0) / 208)}/hr effective rate</p>
          </div>
        )}
      </div>

      {perf && (
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-1.5"><TrendingUp size={14} /> Performance</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">On-time rate</span>
              <span className="font-medium">{Math.round(perf.onTimeRate * 100)}%</span>
            </div>
            <Progress value={perf.onTimeRate * 100} className="h-1.5" />

            <div className="grid grid-cols-2 gap-3 text-sm pt-1">
              <div>
                <p className="text-muted-foreground text-xs">Avg completion</p>
                <p className="font-medium">{perf.avgCompletionDays.toFixed(1)} days</p>
              </div>
              <div>
                <p className="text-muted-foreground text-xs">Total completed</p>
                <p className="font-medium">{perf.totalCompleted}</p>
              </div>
              {perf.productivityScore != null && (
                <div>
                  <p className="text-muted-foreground text-xs">Productivity</p>
                  <p className="font-medium flex items-center gap-1"><Star size={12} className="text-accent" />{perf.productivityScore.toFixed(1)}</p>
                </div>
              )}
              <div>
                <p className="text-muted-foreground text-xs">Rework rate</p>
                <p className="font-medium">{Math.round(perf.reworkRate * 100)}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Edit Staff</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={form.name} onChange={set("name")} />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <select
                className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background capitalize"
                value={form.role}
                onChange={e => setForm(p => ({ ...p, role: e.target.value }))}
              >
                {ROLES.map(r => <option key={r} value={r}>{r.replace(/_/g, " ")}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input type="tel" value={form.phone} onChange={set("phone")} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={set("email")} />
            </div>
            <div className="space-y-1.5">
              <Label>Monthly Salary (₹)</Label>
              <div className="relative">
                <Input
                  type="number" min="0" placeholder="e.g. 20000"
                  value={form.monthlySalary}
                  onChange={e => setForm(p => ({ ...p, monthlySalary: e.target.value }))}
                />
                {parseFloat(form.monthlySalary) > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-1">
                    ≈ ₹{Math.round(parseFloat(form.monthlySalary) / 208)}/hr effective (26 days × 8 hrs)
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Switch
                checked={form.isActive}
                onCheckedChange={v => setForm(p => ({ ...p, isActive: v }))}
              />
              <Label>Active</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function StaffPage() {
  const qc = useQueryClient();
  const { data: staff, isLoading } = useListStaff();
  const { mutate: createStaff, isPending: creating } = useCreateStaff();
  const { mutate: update } = useUpdateStaff();
  const [selected, setSelected] = useState<StaffMember | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({ name: "", role: "tailor", phone: "", email: "", monthlySalary: "" });

  const set = (f: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(p => ({ ...p, [f]: e.target.value }));

  const handleCreate = () => {
    if (!form.name || !form.phone) return;
    createStaff(
      { data: { name: form.name, role: form.role, phone: form.phone, email: form.email || undefined } },
      {
        onSuccess: (s) => {
          qc.invalidateQueries({ queryKey: getListStaffQueryKey() });
          setShowNew(false);
          setSelected(s);
          const salary = parseFloat(form.monthlySalary) || 0;
          if (salary > 0) {
            update({ id: s.id, data: { monthlySalary: salary } }, { onSuccess: () => qc.invalidateQueries({ queryKey: getListStaffQueryKey() }) });
          }
          setForm({ name: "", role: "tailor", phone: "", email: "", monthlySalary: "" });
        },
      }
    );
  };

  const active = (staff ?? []).filter(s => s.isActive);
  const inactive = (staff ?? []).filter(s => !s.isActive);

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Staff</h1>
          <p className="text-muted-foreground text-sm mt-0.5">{active.length} active members</p>
        </div>
        <Button onClick={() => setShowNew(true)} className="gap-2">
          <Plus size={16} /> Add Staff
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {isLoading ? <p className="text-sm text-muted-foreground">Loading…</p> : (
            <>
              {active.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Active ({active.length})</p>
                  {active.map(s => (
                    <StaffCard key={s.id} member={s} onSelect={() => setSelected(s)} selected={selected?.id === s.id} />
                  ))}
                </div>
              )}
              {inactive.length > 0 && (
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Inactive ({inactive.length})</p>
                  {inactive.map(s => (
                    <StaffCard key={s.id} member={s} onSelect={() => setSelected(s)} selected={selected?.id === s.id} />
                  ))}
                </div>
              )}
              {(staff ?? []).length === 0 && (
                <div className="text-center py-12 text-muted-foreground">
                  <UserCog size={32} className="mx-auto mb-2 opacity-30" />
                  <p className="text-sm">No staff members yet</p>
                </div>
              )}
            </>
          )}
        </div>

        <div className="lg:col-span-3">
          {selected ? (
            <Card>
              <CardContent className="p-5">
                <StaffDetail key={selected.id} member={selected} />
              </CardContent>
            </Card>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 rounded-xl border-2 border-dashed border-border text-muted-foreground gap-2">
              <UserCog size={24} className="opacity-40" />
              <p className="text-sm">Select a staff member to view details</p>
            </div>
          )}
        </div>
      </div>

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader><DialogTitle>Add Staff Member</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input placeholder="Rajan Kumar" value={form.name} onChange={set("name")} />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <select
                className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background"
                value={form.role}
                onChange={e => setForm(p => ({ ...p, role: e.target.value }))}
              >
                {ROLES.map(r => <option key={r} value={r}>{r.replace(/_/g, " ")}</option>)}
              </select>
            </div>
            <div className="space-y-1.5">
              <Label>Phone *</Label>
              <Input type="tel" placeholder="+91 98765 43210" value={form.phone} onChange={set("phone")} />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" placeholder="rajan@shop.com" value={form.email} onChange={set("email")} />
            </div>
            <div className="space-y-1.5">
              <Label>Monthly Salary (₹)</Label>
              <Input type="number" min="0" placeholder="e.g. 20000" value={form.monthlySalary} onChange={set("monthlySalary")} />
              {parseFloat(form.monthlySalary) > 0 && (
                <p className="text-[11px] text-muted-foreground mt-1">≈ ₹{Math.round(parseFloat(form.monthlySalary) / 208)}/hr effective</p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={creating || !form.name || !form.phone}>
              {creating ? "Adding…" : "Add Staff"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
