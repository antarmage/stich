import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useListCustomers, useListStaff, useCreateOrder, useCreateCustomer } from "@workspace/api-client-react";
import type { Customer } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getGetOrdersKanbanQueryKey } from "@workspace/api-client-react";
import { format } from "date-fns";
import {
  Search, Plus, ChevronRight, Upload, Check,
  User, Palette, Ruler, Truck, CreditCard, ClipboardCheck,
  Scissors, Calendar, UserCog, MoreVertical, ArrowRight,
  FileText, Image,
} from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// ─── Constants ────────────────────────────────────────────────────────────────

const STEPS = [
  { id: 1, label: "Customer",    sublabel: "Select customer",  Icon: User },
  { id: 2, label: "Design",      sublabel: "Choose design",    Icon: Palette },
  { id: 3, label: "Measurement", sublabel: "Add measurements", Icon: Ruler },
  { id: 4, label: "Delivery",    sublabel: "Delivery & assign",Icon: Truck },
  { id: 5, label: "Payment",     sublabel: "Payment details",  Icon: CreditCard },
  { id: 6, label: "Confirm",     sublabel: "Review & create",  Icon: ClipboardCheck },
];

const GARMENT_TYPES = ["Blouse", "Salwar Kameez", "Lehenga", "Saree", "Kurta", "Blazer", "Shirt", "Trousers", "Dress", "Other"];

const NECK_OPTIONS  = ["Round", "V-Neck", "Square", "Boat", "Sweetheart", "High Neck", "Halter", "Off-shoulder", "Keyhole", "None"];
const SLEEVE_OPTIONS = ["Sleeveless", "Cap Sleeve", "Short", "3/4 Sleeve", "Full Sleeve", "Cold Shoulder", "Puff Sleeve", "Bishop"];
const PRIORITY_OPTIONS = [
  { value: "low",    label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high",   label: "High" },
  { value: "urgent", label: "Urgent" },
];

// ─── Draft state ──────────────────────────────────────────────────────────────

interface Draft {
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  customerAddress: string;
  customerAltPhone: string;
  customerNotes: string;
  garmentType: string;
  frontNeck: string;
  backNeck: string;
  sleeveStyle: string;
  embellishments: string;
  styleNotes: string;
  measurementNotes: string;
  deliveryDate: string;
  assignedStaffId: string;
  assignedStaffName: string;
  priority: string;
  totalAmount: string;
  advanceAmount: string;
}

const emptyDraft: Draft = {
  customerId: null, customerName: "", customerPhone: "", customerEmail: "",
  customerAddress: "", customerAltPhone: "", customerNotes: "",
  garmentType: "", frontNeck: "", backNeck: "", sleeveStyle: "",
  embellishments: "", styleNotes: "", measurementNotes: "",
  deliveryDate: "", assignedStaffId: "", assignedStaffName: "",
  priority: "normal", totalAmount: "", advanceAmount: "",
};

// ─── Step indicator ───────────────────────────────────────────────────────────

function StepBar({ current, completed }: { current: number; completed: number[] }) {
  return (
    <div className="bg-white border-b border-gray-200 px-6 py-3 shrink-0">
      <div className="flex items-center gap-0">
        {STEPS.map((step, i) => {
          const isActive = step.id === current;
          const isDone   = completed.includes(step.id);
          const isLast   = i === STEPS.length - 1;
          return (
            <div key={step.id} className="flex items-center flex-1 min-w-0">
              <div className="flex items-center gap-2.5 shrink-0">
                {/* Circle */}
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold shrink-0 transition-colors ${
                  isDone  ? "bg-green-500 text-white" :
                  isActive? "bg-[#1C2B4A] text-white" :
                            "bg-gray-100 text-gray-400 border border-gray-200"
                }`}>
                  {isDone ? <Check size={13} /> : step.id}
                </div>
                {/* Labels */}
                <div className="hidden sm:block">
                  <p className={`text-[12px] font-semibold leading-none ${isActive ? "text-[#1C2B4A]" : isDone ? "text-green-600" : "text-gray-400"}`}>
                    {step.label}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5">{step.sublabel}</p>
                </div>
              </div>
              {!isLast && (
                <div className={`flex-1 h-px mx-3 ${isDone ? "bg-green-400" : "bg-gray-200"}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Customer avatar ──────────────────────────────────────────────────────────

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2);
  const colors = ["#6366F1","#8B5CF6","#EC4899","#F59E0B","#10B981","#3B82F6","#EF4444","#14B8A6"];
  const color = colors[name.charCodeAt(0) % colors.length];
  return (
    <div
      className="rounded-full flex items-center justify-center text-white font-bold shrink-0"
      style={{ width: size, height: size, background: color, fontSize: size * 0.36 }}
    >
      {initials}
    </div>
  );
}

// ─── Order summary sidebar ────────────────────────────────────────────────────

function OrderSidebar({ draft, photos, onPhotoDrop, onPhotoInput }: {
  draft: Draft;
  photos: File[];
  onPhotoDrop: (files: FileList) => void;
  onPhotoInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const total   = parseFloat(draft.totalAmount)   || 0;
  const advance = parseFloat(draft.advanceAmount) || 0;

  const details = [
    { label: "Garment Type",  value: draft.garmentType   || null, Icon: Scissors },
    { label: "Front Neck",    value: draft.frontNeck     || null, Icon: Palette },
    { label: "Back Neck",     value: draft.backNeck      || null, Icon: Palette },
    { label: "Sleeve Style",  value: draft.sleeveStyle   || null, Icon: Ruler },
    { label: "Measurements",  value: draft.measurementNotes ? "Added" : null, Icon: Ruler },
    { label: "Delivery Date", value: draft.deliveryDate ? format(new Date(draft.deliveryDate), "d MMM yyyy") : null, Icon: Calendar },
    { label: "Assigned To",   value: draft.assignedStaffName || null, Icon: UserCog },
  ];

  return (
    <div className="w-[268px] shrink-0 flex flex-col gap-3">
      {/* Upload inspiration */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
        <div
          className={`border-2 border-dashed rounded-xl p-5 flex flex-col items-center gap-2 cursor-pointer transition-colors ${
            dragOver ? "border-[#C8963E] bg-[#FEF9EF]" : "border-gray-200 hover:border-gray-300"
          }`}
          onDragOver={e => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={e => { e.preventDefault(); setDragOver(false); onPhotoDrop(e.dataTransfer.files); }}
          onClick={() => fileRef.current?.click()}
        >
          <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center">
            <Upload size={18} className="text-blue-500" />
          </div>
          <p className="text-[12px] font-semibold text-[#1C2B4A] text-center">Upload Inspiration Photos</p>
          <p className="text-[10px] text-gray-400 text-center">Drag & drop or click to upload<br />JPG, PNG up to 5MB</p>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onPhotoInput} />
        </div>
        {photos.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {photos.map((f, i) => (
              <div key={i} className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center overflow-hidden border border-gray-200">
                <Image size={18} className="text-gray-400" />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Selected details */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
        <p className="text-[12px] font-bold text-[#1C2B4A] mb-3">Selected Details</p>
        <div className="space-y-2.5">
          {details.map(({ label, value, Icon }) => (
            <div key={label} className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-gray-500">
                <Icon size={13} />
                <span className="text-[11px]">{label}</span>
              </div>
              <span className={`text-[11px] font-medium ${value ? "text-[#1C2B4A]" : "text-gray-300"}`}>
                {value ?? (label === "Measurements" ? "Not added" : label === "Assigned To" ? "Not assigned" : "Not selected")}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Order preview */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
        <p className="text-[12px] font-bold text-[#1C2B4A] mb-3">Order Preview</p>
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-gray-500">Total Amount</span>
            <span className="font-semibold text-[#1C2B4A]">₹{total.toLocaleString("en-IN")}</span>
          </div>
          <div className="flex items-center justify-between text-[12px]">
            <span className="text-gray-500">Advance Paid</span>
            <span className="font-semibold text-[#1C2B4A]">₹{advance.toLocaleString("en-IN")}</span>
          </div>
          <div className="border-t border-gray-100 pt-2 flex items-center justify-between text-[12px]">
            <span className="font-semibold text-[#C8963E]">Remaining</span>
            <span className="font-bold text-[#C8963E]">₹{Math.max(0, total - advance).toLocaleString("en-IN")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Step 1: Customer ─────────────────────────────────────────────────────────

function CustomerStep({ draft, setDraft, customers, onNext }: {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  customers: Customer[];
  onNext: () => void;
}) {
  const [search, setSearch] = useState("");
  const [showNew, setShowNew] = useState(false);

  const filtered = search.trim()
    ? customers.filter(c =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.phone.includes(search)
      )
    : customers;

  const recent = filtered.slice(0, 4);

  const selectCustomer = (c: Customer) => {
    setDraft(d => ({
      ...d,
      customerId: c.id,
      customerName: c.name,
      customerPhone: c.phone,
      customerEmail: c.email ?? "",
      customerAddress: c.address ?? "",
      customerAltPhone: c.whatsapp ?? "",
      customerNotes: c.notes ?? "",
    }));
  };

  const set = (f: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setDraft(d => ({ ...d, [f]: e.target.value }));

  const canNext = !!(draft.customerName && draft.customerPhone);

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
      {/* Header */}
      <div>
        <p className="text-[15px] font-bold text-[#1C2B4A]">Customer Details</p>
        <p className="text-[12px] text-gray-400 mt-0.5">Search or select an existing customer</p>
      </div>

      {/* Search + New Customer */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
          <input
            className="w-full pl-9 pr-3 py-2 text-[13px] border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1C2B4A]/30 placeholder:text-gray-400"
            placeholder="Search by name, phone number..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <button
          onClick={() => setShowNew(v => !v)}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1C2B4A] text-white rounded-lg text-[12px] font-semibold hover:bg-[#243659] transition-colors shrink-0"
        >
          <Plus size={13} /> New Customer
        </button>
      </div>

      {/* Recent customers */}
      {recent.length > 0 && (
        <div>
          <p className="text-[12px] font-semibold text-[#1C2B4A] mb-3">Recent Customers</p>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {recent.map(c => (
              <button
                key={c.id}
                onClick={() => selectCustomer(c)}
                className={`text-left p-3 rounded-xl border-2 transition-all hover:shadow-md ${
                  draft.customerId === c.id
                    ? "border-[#1C2B4A] bg-[#1C2B4A]/5"
                    : "border-gray-100 hover:border-gray-200 bg-white"
                }`}
              >
                <div className="flex items-start justify-between mb-2">
                  <Avatar name={c.name} size={44} />
                  <button onClick={e => e.stopPropagation()} className="text-gray-300 hover:text-gray-500 p-0.5">
                    <MoreVertical size={14} />
                  </button>
                </div>
                <p className="text-[13px] font-bold text-[#1C2B4A] leading-tight">{c.name}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">{c.phone}</p>
                <div className="mt-2 pt-2 border-t border-gray-100">
                  <p className="text-[10px] text-gray-400">Last Order</p>
                  <p className="text-[11px] text-[#1C2B4A] font-medium mt-0.5">
                    {c.totalOrders ? `${c.totalOrders} order${c.totalOrders !== 1 ? "s" : ""}` : "New customer"}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {format(new Date(c.createdAt), "d MMM yyyy")}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Customer information form */}
      {(draft.customerId !== null || showNew) && (
        <div>
          <p className="text-[13px] font-semibold text-[#1C2B4A] mb-3">Customer Information</p>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[12px]">Full Name <span className="text-red-400">*</span></Label>
                <Input className="text-[13px]" placeholder="e.g. Ananya Reddy" value={draft.customerName} onChange={set("customerName")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px]">Phone Number <span className="text-red-400">*</span></Label>
                <Input className="text-[13px]" placeholder="e.g. 9876543210" value={draft.customerPhone} onChange={set("customerPhone")} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-[12px]">Email</Label>
                <Input className="text-[13px]" type="email" placeholder="e.g. ananya@email.com" value={draft.customerEmail} onChange={set("customerEmail")} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-[12px]">Alternate Phone</Label>
                <Input className="text-[13px]" placeholder="e.g. 9123456780" value={draft.customerAltPhone} onChange={set("customerAltPhone")} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">Address</Label>
              <Input className="text-[13px]" placeholder="City, State..." value={draft.customerAddress} onChange={set("customerAddress")} />
            </div>
            <div className="space-y-1.5">
              <Label className="text-[12px]">Notes <span className="text-gray-400 font-normal">(Optional)</span></Label>
              <Input className="text-[13px]" placeholder="e.g. Regular customer. Prefers designer styles." value={draft.customerNotes} onChange={set("customerNotes")} />
            </div>
          </div>
        </div>
      )}

      {/* Next button */}
      <div className="flex justify-end pt-2">
        <button
          onClick={onNext}
          disabled={!canNext}
          className="flex items-center gap-2 px-5 py-2.5 bg-[#1C2B4A] text-white rounded-lg text-[13px] font-semibold hover:bg-[#243659] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Next: Design <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

// ─── Step 2: Design ───────────────────────────────────────────────────────────

function ChipSelect({ label, options, value, onChange }: {
  label: string; options: string[]; value: string; onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label className="text-[12px]">{label}</Label>
      <div className="flex flex-wrap gap-2">
        {options.map(o => (
          <button
            key={o}
            type="button"
            onClick={() => onChange(value === o ? "" : o)}
            className={`px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
              value === o
                ? "bg-[#1C2B4A] text-white border-[#1C2B4A]"
                : "border-gray-200 text-gray-600 hover:border-[#1C2B4A]/40 hover:text-[#1C2B4A]"
            }`}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

function DesignStep({ draft, setDraft, onNext, onBack }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; onNext: () => void; onBack: () => void;
}) {
  const set = (f: keyof Draft) => (v: string) => setDraft(d => ({ ...d, [f]: v }));
  const setE = (f: keyof Draft) => (e: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>) =>
    setDraft(d => ({ ...d, [f]: e.target.value }));

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
      <div>
        <p className="text-[15px] font-bold text-[#1C2B4A]">Design Details</p>
        <p className="text-[12px] text-gray-400 mt-0.5">Choose garment type and design specifications</p>
      </div>

      <ChipSelect label="Garment Type *" options={GARMENT_TYPES} value={draft.garmentType} onChange={set("garmentType")} />
      <ChipSelect label="Front Neck" options={NECK_OPTIONS} value={draft.frontNeck} onChange={set("frontNeck")} />
      <ChipSelect label="Back Neck" options={NECK_OPTIONS} value={draft.backNeck} onChange={set("backNeck")} />
      <ChipSelect label="Sleeve Style" options={SLEEVE_OPTIONS} value={draft.sleeveStyle} onChange={set("sleeveStyle")} />

      <div className="space-y-1.5">
        <Label className="text-[12px]">Embellishments</Label>
        <Input className="text-[13px]" placeholder="Zari work, sequins, mirror work…" value={draft.embellishments} onChange={setE("embellishments")} />
      </div>
      <div className="space-y-1.5">
        <Label className="text-[12px]">Style Notes</Label>
        <Textarea className="text-[13px]" rows={2} placeholder="Any special style requirements…" value={draft.styleNotes} onChange={setE("styleNotes")} />
      </div>

      <div className="flex items-center justify-between pt-2">
        <button onClick={onBack} className="px-4 py-2 border border-gray-200 rounded-lg text-[13px] text-gray-600 hover:bg-gray-50 transition-colors">
          ← Back
        </button>
        <button
          onClick={onNext}
          disabled={!draft.garmentType}
          className="flex items-center gap-2 px-5 py-2.5 bg-[#1C2B4A] text-white rounded-lg text-[13px] font-semibold hover:bg-[#243659] transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Next: Measurement <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

// ─── Step 3: Measurement ──────────────────────────────────────────────────────

function MeasurementStep({ draft, setDraft, onNext, onBack }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; onNext: () => void; onBack: () => void;
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
      <div>
        <p className="text-[15px] font-bold text-[#1C2B4A]">Measurements</p>
        <p className="text-[12px] text-gray-400 mt-0.5">Add measurement details for {draft.garmentType || "the garment"}</p>
      </div>

      <div className="bg-[#F8F6F3] rounded-xl p-4 flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#1C2B4A]/10 flex items-center justify-center shrink-0">
          <Ruler size={18} className="text-[#1C2B4A]" />
        </div>
        <div>
          <p className="text-[13px] font-semibold text-[#1C2B4A]">Measurements will be recorded separately</p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {draft.customerId
              ? "Existing measurements on file will be linked automatically. You can add or update measurements from the customer profile."
              : "After creating the order, you can record measurements from the customer profile page."}
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-[12px]">Measurement Notes <span className="text-gray-400 font-normal">(Optional)</span></Label>
        <Textarea
          className="text-[13px]"
          rows={3}
          placeholder="Any specific measurement notes or fitting preferences…"
          value={draft.measurementNotes}
          onChange={e => setDraft(d => ({ ...d, measurementNotes: e.target.value }))}
        />
      </div>

      <div className="flex items-center justify-between pt-2">
        <button onClick={onBack} className="px-4 py-2 border border-gray-200 rounded-lg text-[13px] text-gray-600 hover:bg-gray-50 transition-colors">
          ← Back
        </button>
        <button
          onClick={onNext}
          className="flex items-center gap-2 px-5 py-2.5 bg-[#1C2B4A] text-white rounded-lg text-[13px] font-semibold hover:bg-[#243659] transition-colors"
        >
          Next: Delivery <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

// ─── Step 4: Delivery ─────────────────────────────────────────────────────────

function DeliveryStep({ draft, setDraft, onNext, onBack }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; onNext: () => void; onBack: () => void;
}) {
  const { data: staff } = useListStaff();
  const setD = (f: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft(d => ({ ...d, [f]: e.target.value }));

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
      <div>
        <p className="text-[15px] font-bold text-[#1C2B4A]">Delivery & Assignment</p>
        <p className="text-[12px] text-gray-400 mt-0.5">Set delivery date and assign to a staff member</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-[12px]">Delivery Date</Label>
          <Input type="date" className="text-[13px]" value={draft.deliveryDate} onChange={setD("deliveryDate")} />
        </div>
        <div className="space-y-1.5">
          <Label className="text-[12px]">Priority</Label>
          <Select value={draft.priority} onValueChange={v => setDraft(d => ({ ...d, priority: v }))}>
            <SelectTrigger className="text-[13px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PRIORITY_OPTIONS.map(p => <SelectItem key={p.value} value={p.value}>{p.label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-[12px]">Assign to Staff</Label>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => setDraft(d => ({ ...d, assignedStaffId: "", assignedStaffName: "" }))}
            className={`p-3 rounded-xl border-2 text-left transition-all ${
              !draft.assignedStaffId ? "border-[#1C2B4A] bg-[#1C2B4A]/5" : "border-gray-100 hover:border-gray-200"
            }`}
          >
            <div className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center mb-1.5">
              <UserCog size={14} className="text-gray-400" />
            </div>
            <p className="text-[12px] font-medium text-gray-500">Unassigned</p>
          </button>
          {(staff ?? []).map(s => {
            const initials = s.name.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2);
            const selected = draft.assignedStaffId === String(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setDraft(d => ({ ...d, assignedStaffId: String(s.id), assignedStaffName: s.name }))}
                className={`p-3 rounded-xl border-2 text-left transition-all ${
                  selected ? "border-[#1C2B4A] bg-[#1C2B4A]/5" : "border-gray-100 hover:border-gray-200"
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-[#1C2B4A]/10 flex items-center justify-center mb-1.5 text-[11px] font-bold text-[#1C2B4A]">
                  {initials}
                </div>
                <p className="text-[12px] font-semibold text-[#1C2B4A] leading-tight">{s.name}</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{s.role}</p>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center justify-between pt-2">
        <button onClick={onBack} className="px-4 py-2 border border-gray-200 rounded-lg text-[13px] text-gray-600 hover:bg-gray-50 transition-colors">
          ← Back
        </button>
        <button
          onClick={onNext}
          className="flex items-center gap-2 px-5 py-2.5 bg-[#1C2B4A] text-white rounded-lg text-[13px] font-semibold hover:bg-[#243659] transition-colors"
        >
          Next: Payment <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

// ─── Step 5: Payment ──────────────────────────────────────────────────────────

function PaymentStep({ draft, setDraft, onNext, onBack }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; onNext: () => void; onBack: () => void;
}) {
  const total   = parseFloat(draft.totalAmount)   || 0;
  const advance = parseFloat(draft.advanceAmount) || 0;
  const pct = total > 0 ? Math.round((advance / total) * 100) : 0;

  const setE = (f: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft(d => ({ ...d, [f]: e.target.value }));

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
      <div>
        <p className="text-[15px] font-bold text-[#1C2B4A]">Payment Details</p>
        <p className="text-[12px] text-gray-400 mt-0.5">Set the total amount and advance payment received</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-[12px]">Total Amount (₹)</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[13px]">₹</span>
            <Input type="number" min="0" className="text-[13px] pl-7" placeholder="0" value={draft.totalAmount} onChange={setE("totalAmount")} />
          </div>
        </div>
        <div className="space-y-1.5">
          <Label className="text-[12px]">Advance Paid (₹)</Label>
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-[13px]">₹</span>
            <Input type="number" min="0" className="text-[13px] pl-7" placeholder="0" value={draft.advanceAmount} onChange={setE("advanceAmount")} />
          </div>
        </div>
      </div>

      {total > 0 && (
        <div className="bg-[#F8F6F3] rounded-xl p-4 space-y-2.5">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-gray-500">Total Amount</span>
            <span className="font-semibold text-[#1C2B4A]">₹{total.toLocaleString("en-IN")}</span>
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-gray-500">Advance Paid</span>
            <span className="font-semibold text-green-600">₹{advance.toLocaleString("en-IN")}</span>
          </div>
          <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div className="h-full bg-green-500 rounded-full transition-all" style={{ width: `${Math.min(pct, 100)}%` }} />
          </div>
          <div className="flex items-center justify-between text-[13px]">
            <span className="font-semibold text-[#C8963E]">Remaining</span>
            <span className="font-bold text-[#C8963E]">₹{Math.max(0, total - advance).toLocaleString("en-IN")}</span>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button onClick={onBack} className="px-4 py-2 border border-gray-200 rounded-lg text-[13px] text-gray-600 hover:bg-gray-50 transition-colors">
          ← Back
        </button>
        <button
          onClick={onNext}
          className="flex items-center gap-2 px-5 py-2.5 bg-[#1C2B4A] text-white rounded-lg text-[13px] font-semibold hover:bg-[#243659] transition-colors"
        >
          Review Order <ArrowRight size={14} />
        </button>
      </div>
    </div>
  );
}

// ─── Step 6: Confirm ──────────────────────────────────────────────────────────

function ConfirmStep({ draft, onBack, onCreate, creating }: {
  draft: Draft; onBack: () => void; onCreate: () => void; creating: boolean;
}) {
  const total   = parseFloat(draft.totalAmount)   || 0;
  const advance = parseFloat(draft.advanceAmount) || 0;

  const rows = [
    { label: "Customer",      value: draft.customerName },
    { label: "Phone",         value: draft.customerPhone },
    { label: "Garment Type",  value: draft.garmentType },
    { label: "Front Neck",    value: draft.frontNeck    || "—" },
    { label: "Back Neck",     value: draft.backNeck     || "—" },
    { label: "Sleeve Style",  value: draft.sleeveStyle  || "—" },
    { label: "Embellishments",value: draft.embellishments || "—" },
    { label: "Delivery Date", value: draft.deliveryDate ? format(new Date(draft.deliveryDate), "d MMM yyyy") : "—" },
    { label: "Assigned To",   value: draft.assignedStaffName || "Unassigned" },
    { label: "Priority",      value: draft.priority },
    { label: "Total Amount",  value: `₹${total.toLocaleString("en-IN")}` },
    { label: "Advance Paid",  value: `₹${advance.toLocaleString("en-IN")}` },
    { label: "Remaining",     value: `₹${Math.max(0, total - advance).toLocaleString("en-IN")}` },
  ];

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
      <div>
        <p className="text-[15px] font-bold text-[#1C2B4A]">Review & Confirm</p>
        <p className="text-[12px] text-gray-400 mt-0.5">Double-check the details before creating the order</p>
      </div>

      <div className="grid grid-cols-2 gap-x-8 gap-y-2.5">
        {rows.map(({ label, value }) => (
          <div key={label} className="flex items-center justify-between border-b border-gray-50 pb-2">
            <span className="text-[12px] text-gray-500">{label}</span>
            <span className={`text-[12px] font-semibold ${
              label === "Remaining" ? "text-[#C8963E]" :
              label === "Total Amount" ? "text-[#1C2B4A]" :
              label === "Advance Paid" ? "text-green-600" : "text-[#1C2B4A]"
            }`}>{value}</span>
          </div>
        ))}
      </div>

      {draft.styleNotes && (
        <div className="bg-[#F8F6F3] rounded-xl p-3">
          <p className="text-[11px] font-semibold text-gray-500 mb-1">Style Notes</p>
          <p className="text-[12px] text-[#1C2B4A]">{draft.styleNotes}</p>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        <button onClick={onBack} className="px-4 py-2 border border-gray-200 rounded-lg text-[13px] text-gray-600 hover:bg-gray-50 transition-colors">
          ← Back
        </button>
        <button
          onClick={onCreate}
          disabled={creating}
          className="flex items-center gap-2 px-6 py-2.5 bg-[#1C2B4A] text-white rounded-lg text-[13px] font-bold hover:bg-[#243659] transition-colors disabled:opacity-60"
        >
          <Check size={14} />
          {creating ? "Creating…" : "Create Order"}
        </button>
      </div>
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function CreateOrderPage() {
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  const { data: customersData } = useListCustomers({ limit: 100 } as Parameters<typeof useListCustomers>[0]);
  const { mutate: createOrder, isPending: creating } = useCreateOrder();

  const [step, setStep]           = useState(1);
  const [completed, setCompleted] = useState<number[]>([]);
  const [draft, setDraft]         = useState<Draft>(emptyDraft);
  const [photos, setPhotos]       = useState<File[]>([]);

  const customers = customersData?.data ?? [];

  const advance = (n: number) => {
    setCompleted(c => [...new Set([...c, step])]);
    setStep(n);
  };

  const handlePhotoDrop = (files: FileList) => {
    setPhotos(p => [...p, ...Array.from(files).slice(0, 5 - p.length)]);
  };
  const handlePhotoInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) handlePhotoDrop(e.target.files);
  };

  const handleCreate = () => {
    if (!draft.customerName || !draft.garmentType) return;
    const customerId = draft.customerId;
    if (!customerId) return;

    createOrder(
      {
        data: {
          customerId,
          garmentType: draft.garmentType,
          priority: draft.priority,
          assignedStaffId: draft.assignedStaffId ? parseInt(draft.assignedStaffId) : undefined,
          promisedDeliveryDate: draft.deliveryDate || undefined,
          advanceAmount: parseFloat(draft.advanceAmount) || undefined,
          totalAmount: parseFloat(draft.totalAmount) || undefined,
          notes: [draft.styleNotes, draft.measurementNotes, draft.customerNotes].filter(Boolean).join("\n") || undefined,
        },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetOrdersKanbanQueryKey() });
          navigate("/production");
        },
      }
    );
  };

  return (
    <div className="min-h-full bg-[#F8F6F3] flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3.5 flex items-center justify-between gap-4 shrink-0">
        <div>
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-[11px] text-gray-400 mb-1">
            <button onClick={() => navigate("/orders")} className="hover:text-[#1C2B4A] transition-colors">Orders</button>
            <ChevronRight size={11} />
            <span className="text-[#1C2B4A] font-medium">New Order</span>
          </div>
          <h1 className="text-[17px] font-bold text-[#1C2B4A] leading-none">Create New Order</h1>
          <p className="text-[12px] text-gray-500 mt-0.5">Fill in the details to create a new order</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 bg-white rounded-lg text-[12px] font-semibold text-gray-700 hover:bg-gray-50 transition-colors">
            <FileText size={13} />
            Save Draft
          </button>
          <button
            onClick={step === 6 ? handleCreate : undefined}
            disabled={creating}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#1C2B4A] text-white rounded-lg text-[12px] font-semibold hover:bg-[#243659] transition-colors disabled:opacity-60"
          >
            <Check size={13} />
            Create Order
          </button>
        </div>
      </header>

      {/* Step bar */}
      <StepBar current={step} completed={completed} />

      {/* Content */}
      <div className="flex gap-4 p-5 flex-1 min-h-0 overflow-y-auto">
        {/* Main step content */}
        <div className="flex-1 min-w-0">
          {step === 1 && <CustomerStep    draft={draft} setDraft={setDraft} customers={customers} onNext={() => advance(2)} />}
          {step === 2 && <DesignStep      draft={draft} setDraft={setDraft} onNext={() => advance(3)} onBack={() => setStep(1)} />}
          {step === 3 && <MeasurementStep draft={draft} setDraft={setDraft} onNext={() => advance(4)} onBack={() => setStep(2)} />}
          {step === 4 && <DeliveryStep    draft={draft} setDraft={setDraft} onNext={() => advance(5)} onBack={() => setStep(3)} />}
          {step === 5 && <PaymentStep     draft={draft} setDraft={setDraft} onNext={() => advance(6)} onBack={() => setStep(4)} />}
          {step === 6 && <ConfirmStep     draft={draft} onBack={() => setStep(5)} onCreate={handleCreate} creating={creating} />}
        </div>

        {/* Order summary sidebar */}
        <OrderSidebar draft={draft} photos={photos} onPhotoDrop={handlePhotoDrop} onPhotoInput={handlePhotoInput} />
      </div>
    </div>
  );
}
