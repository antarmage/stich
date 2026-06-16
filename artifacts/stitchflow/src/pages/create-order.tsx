import { useState, useRef, useCallback, useEffect } from "react";
import { useLocation } from "wouter";
import {
  useListCustomers, useListStaff, useCreateOrder, useListMeasurements, useListPricingRules, useListInventory,
} from "@workspace/api-client-react";
import type { Customer, Order } from "@workspace/api-client-react";
import { PrintTag } from "@/components/PrintTag";
import { useQueryClient } from "@tanstack/react-query";
import { getGetOrdersKanbanQueryKey } from "@workspace/api-client-react";
import { format, addDays } from "date-fns";
import {
  Search, Plus, Check, ChevronRight, Upload, MoreVertical, ArrowRight,
  FileText, Pencil, Scissors, Ruler, Calendar, UserCog, CreditCard,
  X, AlertCircle, Sparkles, Zap, Clock, Image, ChevronDown, PackageOpen,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// ─── Constants ────────────────────────────────────────────────────────────────

const STEPS = [
  { id: 1, label: "Customer",     sublabel: "Select customer"   },
  { id: 2, label: "Design",       sublabel: "Choose design"      },
  { id: 3, label: "Measurement",  sublabel: "Add measurements"   },
  { id: 4, label: "Delivery",     sublabel: "Delivery & assign"  },
  { id: 5, label: "Payment",      sublabel: "Payment details"    },
  { id: 6, label: "Confirm",      sublabel: "Review & create"    },
];

const GARMENT_TYPES = ["Saree Blouse", "Lehenga", "Kurti", "Gown", "Shirt", "Other"];
const DESIGN_TABS   = ["Front Neck", "Back Neck", "Sleeve Style", "Embellishment", "Other Details"];

// "Lace:3,Hooks:8" ↔ [{name:"Lace",qty:"3"},{name:"Hooks",qty:"8"}]
// Old format "Lace,Hooks" is backward-compatible (qty defaults to "1")
const parseOtherDetails = (s: string): { name: string; qty: string }[] =>
  s.split(",").map(p => p.trim()).filter(Boolean).map(p => {
    const idx = p.lastIndexOf(":");
    if (idx < 1) return { name: p, qty: "1" };
    return { name: p.slice(0, idx).trim(), qty: p.slice(idx + 1).trim() || "1" };
  });
const serializeOtherDetails = (items: { name: string; qty: string }[]) =>
  items.map(i => `${i.name}:${i.qty}`).join(",");

const STYLE_OPTIONS: Record<string, string[]> = {
  "Front Neck":    ["Boat Neck","Round Neck","Sweetheart","Square Neck","V Neck","Deep V Neck","U Neck","High Neck"],
  "Back Neck":     ["Deep U","Deep V","Round","Square","Keyhole","Halter","Backless","Boat"],
  "Sleeve Style":  ["Sleeveless","Cap Sleeve","Short","Elbow Sleeve","3/4 Sleeve","Full Sleeve","Puff","Cold Shoulder"],
  "Embellishment": ["None","Zari Work","Sequins","Mirror Work","Beads Piping","Thread Work","Lace Border","Smocking"],
  "Other Details": ["Lining","Padding","Hooks","Zip","Cord","Buttons","Pleats","Pintucks"],
};

const MEASUREMENT_FIELDS = ["Bust","Waist","Hip","Shoulder","Armhole","Sleeve Length","Blouse Length"];

const PAYMENT_MODES = ["Cash","UPI","Card","Bank Transfer","Other"];

// ─── Draft ────────────────────────────────────────────────────────────────────

interface AdditionalCharge { type: string; amount: string }
interface CostItem { name: string; qty: string; unitPrice: string; }

interface Draft {
  customerId: number | null; customerName: string; customerPhone: string;
  customerEmail: string; customerAddress: string; customerAltPhone: string; customerNotes: string;
  garmentType: string; designTab: string;
  frontNeck: string; backNeck: string; sleeveStyle: string; embellishment: string; otherDetails: string;
  useExistingMeasurements: boolean; measurements: Record<string, string>;
  measurementNotes: string;
  deliveryOption: "standard"|"safe"|"rush"|"custom";
  deliveryDate: string; priority: string; orderType: string;
  assignedStaffId: string; assignedStaffName: string; staffNotes: string;
  totalAmount: string; advanceAmount: string; paymentMode: string;
  additionalCharges: AdditionalCharge[];
  fabricItems: CostItem[];
  accessoryItems: CostItem[];
  overheadPct: string;
  laborCostOverride: string;
}

const emptyMeasurements = Object.fromEntries(MEASUREMENT_FIELDS.map(f => [f, ""]));
const emptyDraft: Draft = {
  customerId: null, customerName: "", customerPhone: "", customerEmail: "",
  customerAddress: "", customerAltPhone: "", customerNotes: "",
  garmentType: "", designTab: "Front Neck",
  frontNeck: "", backNeck: "", sleeveStyle: "", embellishment: "", otherDetails: "",
  useExistingMeasurements: true, measurements: emptyMeasurements, measurementNotes: "",
  deliveryOption: "safe", deliveryDate: format(addDays(new Date(), 8), "yyyy-MM-dd"),
  priority: "normal", orderType: "with_material",
  assignedStaffId: "", assignedStaffName: "", staffNotes: "",
  totalAmount: "", advanceAmount: "", paymentMode: "Cash",
  additionalCharges: [],
  fabricItems: [],
  accessoryItems: [],
  overheadPct: "20",
  laborCostOverride: "",
};

// ─── Shared helpers ───────────────────────────────────────────────────────────

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const colors = ["#6366F1","#8B5CF6","#EC4899","#F59E0B","#10B981","#3B82F6","#EF4444","#14B8A6"];
  const color  = colors[(name.charCodeAt(0) || 0) % colors.length];
  const initials = name.split(" ").map(n => n[0]).join("").toUpperCase().slice(0,2);
  return (
    <div className="rounded-full flex items-center justify-center text-white font-bold shrink-0"
      style={{ width: size, height: size, background: color, fontSize: size * 0.35 }}>
      {initials}
    </div>
  );
}

function NavBtn({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button onClick={onClick}
      className="px-4 py-2 border border-gray-200 rounded-lg text-[13px] text-gray-600 hover:bg-gray-50 transition-colors">
      ← {label}
    </button>
  );
}

function NextBtn({ onClick, label, disabled = false }: { onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled}
      className="flex items-center gap-2 px-5 py-2.5 bg-[#1C2B4A] text-white rounded-lg text-[13px] font-semibold hover:bg-[#243659] transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
      {label} <ArrowRight size={14} />
    </button>
  );
}

// ─── Step bar ─────────────────────────────────────────────────────────────────

function StepBar({ current, completed }: { current: number; completed: number[] }) {
  return (
    <div className="bg-white border-b border-gray-200 px-6 py-3 shrink-0">
      <div className="flex items-center">
        {STEPS.map((step, i) => {
          const isActive = step.id === current;
          const isDone   = completed.includes(step.id);
          return (
            <div key={step.id} className="flex items-center flex-1 min-w-0">
              <div className="flex items-center gap-2 shrink-0">
                <div className={`w-7 h-7 rounded-full flex items-center justify-center text-[12px] font-bold transition-colors ${
                  isDone   ? "bg-green-500 text-white" :
                  isActive ? "bg-[#1C2B4A] text-white" :
                             "bg-gray-100 text-gray-400 border border-gray-200"
                }`}>
                  {isDone ? <Check size={13} /> : step.id}
                </div>
                <div className="hidden md:block">
                  <p className={`text-[12px] font-semibold leading-none ${isActive ? "text-[#1C2B4A]" : isDone ? "text-green-600" : "text-gray-400"}`}>
                    {step.label}
                  </p>
                  <p className="text-[10px] text-gray-400 mt-0.5 whitespace-nowrap">{step.sublabel}</p>
                </div>
              </div>
              {i < STEPS.length - 1 && (
                <div className={`flex-1 h-px mx-3 min-w-[12px] ${isDone ? "bg-green-400" : "bg-gray-200"}`} />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── Right sidebar (Step 1 only) ──────────────────────────────────────────────

function OrderSidebar({ draft, photos, onPhotoDrop, onPhotoInput }: {
  draft: Draft; photos: File[];
  onPhotoDrop: (f: FileList) => void;
  onPhotoInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const fileRef   = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const total   = parseFloat(draft.totalAmount)   || 0;
  const advance = parseFloat(draft.advanceAmount) || 0;

  const details = [
    { label: "Garment Type",  val: draft.garmentType        || null, Icon: Scissors },
    { label: "Front Neck",    val: draft.frontNeck           || null, Icon: Ruler },
    { label: "Back Neck",     val: draft.backNeck            || null, Icon: Ruler },
    { label: "Sleeve Style",  val: draft.sleeveStyle         || null, Icon: Scissors },
    { label: "Measurements",  val: Object.values(draft.measurements).some(Boolean) ? "Added" : null, Icon: Ruler },
    { label: "Delivery Date", val: draft.deliveryDate ? format(new Date(draft.deliveryDate), "d MMM yyyy") : null, Icon: Calendar },
    { label: "Assigned To",   val: draft.assignedStaffName   || null, Icon: UserCog },
  ];

  return (
    <div className="w-[260px] shrink-0 flex flex-col gap-3">
      {/* Upload */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
        <div
          className={`border-2 border-dashed rounded-xl p-4 flex flex-col items-center gap-1.5 cursor-pointer transition-colors ${drag ? "border-[#C8963E] bg-[#FEF9EF]" : "border-gray-200 hover:border-gray-300"}`}
          onDragOver={e=>{e.preventDefault();setDrag(true);}}
          onDragLeave={()=>setDrag(false)}
          onDrop={e=>{e.preventDefault();setDrag(false);onPhotoDrop(e.dataTransfer.files);}}
          onClick={()=>fileRef.current?.click()}
        >
          <div className="w-9 h-9 rounded-full bg-blue-50 flex items-center justify-center">
            <Upload size={16} className="text-blue-500" />
          </div>
          <p className="text-[11px] font-semibold text-[#1C2B4A] text-center">Upload Inspiration Photos</p>
          <p className="text-[10px] text-gray-400 text-center">Drag & drop or click to upload<br />JPG, PNG up to 5MB</p>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={onPhotoInput} />
        </div>
        {photos.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {photos.map((_, i) => (
              <div key={i} className="w-11 h-11 rounded-lg bg-gray-100 flex items-center justify-center border border-gray-200">
                <Image size={14} className="text-gray-400" />
              </div>
            ))}
          </div>
        )}
      </div>
      {/* Selected Details */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
        <p className="text-[12px] font-bold text-[#1C2B4A] mb-3">Selected Details</p>
        <div className="space-y-2">
          {details.map(({ label, val, Icon }) => (
            <div key={label} className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-gray-400"><Icon size={12}/><span className="text-[11px]">{label}</span></div>
              <span className={`text-[11px] font-medium ${val ? "text-[#1C2B4A]" : "text-gray-300"}`}>
                {val ?? (label === "Measurements" ? "Not added" : label === "Assigned To" ? "Not assigned" : "Not selected")}
              </span>
            </div>
          ))}
        </div>
      </div>
      {/* Order Preview */}
      <div className="bg-white rounded-xl border border-gray-100 p-4 shadow-sm">
        <p className="text-[12px] font-bold text-[#1C2B4A] mb-3">Order Preview</p>
        <div className="space-y-2">
          {[["Total Amount",`₹${total.toLocaleString("en-IN")}`,"text-[#1C2B4A]"],["Advance Paid",`₹${advance.toLocaleString("en-IN")}`,"text-[#1C2B4A]"]].map(([l,v,cls])=>(
            <div key={l} className="flex justify-between text-[12px]">
              <span className="text-gray-500">{l}</span><span className={`font-semibold ${cls}`}>{v}</span>
            </div>
          ))}
          <div className="border-t border-gray-100 pt-2 flex justify-between text-[12px]">
            <span className="font-semibold text-[#C8963E]">Remaining</span>
            <span className="font-bold text-[#C8963E]">₹{Math.max(0,total-advance).toLocaleString("en-IN")}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Step 1: Customer ─────────────────────────────────────────────────────────

function CustomerStep({ draft, setDraft, customers, onNext, photos, onPhotoDrop, onPhotoInput }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  customers: Customer[]; onNext: () => void;
  photos: File[]; onPhotoDrop: (f: FileList) => void; onPhotoInput: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  const recent = search.trim()
    ? customers.filter(c => c.name.toLowerCase().includes(search.toLowerCase()) || c.phone.includes(search)).slice(0,4)
    : customers.slice(0,4);

  const pick = (c: Customer) => {
    setDraft(d=>({...d, customerId:c.id, customerName:c.name, customerPhone:c.phone,
      customerEmail:c.email??"", customerAddress:c.address??"", customerAltPhone:c.whatsapp??"", customerNotes:c.notes??""}));
    setShowForm(true);
  };

  const f = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement|HTMLTextAreaElement>) =>
    setDraft(d=>({...d,[k]:e.target.value}));

  return (
    <div className="flex gap-4 flex-1">
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
          <div>
            <p className="text-[15px] font-bold text-[#1C2B4A]">Customer Details</p>
            <p className="text-[12px] text-gray-400 mt-0.5">Search or select an existing customer</p>
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none"/>
              <input className="w-full pl-9 pr-3 py-2 text-[13px] border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#1C2B4A]/30 placeholder:text-gray-400"
                placeholder="Search by name, phone number..." value={search} onChange={e=>setSearch(e.target.value)}/>
            </div>
            <button onClick={()=>{setShowForm(true);setDraft(d=>({...d,customerId:null,customerName:"",customerPhone:"",customerEmail:"",customerAddress:"",customerAltPhone:"",customerNotes:""}));}}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-[#1C2B4A] text-white rounded-lg text-[12px] font-semibold hover:bg-[#243659] transition-colors shrink-0">
              <Plus size={13}/> New Customer
            </button>
          </div>

          {recent.length > 0 && (
            <div>
              <p className="text-[12px] font-semibold text-[#1C2B4A] mb-3">Recent Customers</p>
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                {recent.map(c=>(
                  <button key={c.id} onClick={()=>pick(c)}
                    className={`text-left p-3 rounded-xl border-2 transition-all hover:shadow-md ${draft.customerId===c.id?"border-[#1C2B4A] bg-[#1C2B4A]/5":"border-gray-100 hover:border-gray-200 bg-white"}`}>
                    <div className="flex items-start justify-between mb-2">
                      <Avatar name={c.name} size={44}/>
                      <button onClick={e=>e.stopPropagation()} className="text-gray-300 hover:text-gray-500 p-0.5"><MoreVertical size={13}/></button>
                    </div>
                    <p className="text-[13px] font-bold text-[#1C2B4A] leading-tight">{c.name}</p>
                    <p className="text-[11px] text-gray-400 mt-0.5">{c.phone}</p>
                    <div className="mt-2 pt-2 border-t border-gray-100">
                      <p className="text-[10px] text-gray-400">Last Order</p>
                      <p className="text-[11px] font-medium text-[#1C2B4A] mt-0.5">{c.totalOrders ? `${c.totalOrders} orders` : "New customer"}</p>
                      <p className="text-[10px] text-gray-400 mt-0.5">{format(new Date(c.createdAt),"d MMM yyyy")}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {showForm && (
            <div>
              <p className="text-[13px] font-semibold text-[#1C2B4A] mb-3">Customer Information</p>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-[12px]">Full Name <span className="text-red-400">*</span></Label><Input className="text-[13px]" placeholder="Ananya Reddy" value={draft.customerName} onChange={f("customerName")}/></div>
                  <div className="space-y-1.5"><Label className="text-[12px]">Phone Number <span className="text-red-400">*</span></Label><Input className="text-[13px]" placeholder="9876543210" value={draft.customerPhone} onChange={f("customerPhone")}/></div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5"><Label className="text-[12px]">Email</Label><Input type="email" className="text-[13px]" placeholder="email@example.com" value={draft.customerEmail} onChange={f("customerEmail")}/></div>
                  <div className="space-y-1.5"><Label className="text-[12px]">Alternate Phone</Label><Input className="text-[13px]" placeholder="9123456780" value={draft.customerAltPhone} onChange={f("customerAltPhone")}/></div>
                </div>
                <div className="space-y-1.5"><Label className="text-[12px]">Address</Label><Input className="text-[13px]" placeholder="City, State..." value={draft.customerAddress} onChange={f("customerAddress")}/></div>
                <div className="space-y-1.5"><Label className="text-[12px]">Notes <span className="text-gray-400 font-normal">(Optional)</span></Label><Input className="text-[13px]" placeholder="Prefers designer styles..." value={draft.customerNotes} onChange={f("customerNotes")}/></div>
              </div>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <NextBtn onClick={onNext} label="Next: Design" disabled={!(draft.customerName && draft.customerPhone)}/>
          </div>
        </div>
      </div>
      <OrderSidebar draft={draft} photos={photos} onPhotoDrop={onPhotoDrop} onPhotoInput={onPhotoInput}/>
    </div>
  );
}

// ─── Step 2: Design ───────────────────────────────────────────────────────────

function DesignStep({ draft, setDraft, onNext, onBack, photos, setPhotos }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  onNext: () => void; onBack: () => void;
  photos: File[]; setPhotos: React.Dispatch<React.SetStateAction<File[]>>;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

  const tabKey: Record<string,keyof Draft> = {
    "Front Neck":"frontNeck","Back Neck":"backNeck","Sleeve Style":"sleeveStyle",
    "Embellishment":"embellishment","Other Details":"otherDetails",
  };

  const currentKey  = tabKey[draft.designTab] as keyof Draft;
  const currentVal  = draft[currentKey] as string;
  const options     = STYLE_OPTIONS[draft.designTab] ?? [];

  const isOtherTab    = draft.designTab === "Other Details";
  const selectedOther = parseOtherDetails(draft.otherDetails ?? "");
  const selectedOtherNames = new Set(selectedOther.map(x => x.name));

  const setOption = (v: string) => {
    if (isOtherTab) {
      const next = selectedOtherNames.has(v)
        ? selectedOther.filter(x => x.name !== v)
        : [...selectedOther, { name: v, qty: "1" }];
      setDraft(d => ({ ...d, otherDetails: serializeOtherDetails(next) }));
    } else {
      setDraft(d => ({ ...d, [currentKey]: d[currentKey] === v ? "" : v }));
    }
  };

  const setOtherQty = (name: string, qty: string) => {
    const next = selectedOther.map(x => x.name === name ? { ...x, qty } : x);
    setDraft(d => ({ ...d, otherDetails: serializeOtherDetails(next) }));
  };

  const selectedSummary = [
    draft.frontNeck     && `Front Neck: ${draft.frontNeck}`,
    draft.backNeck      && `Back Neck: ${draft.backNeck}`,
    draft.sleeveStyle   && `Sleeve: ${draft.sleeveStyle}`,
    draft.embellishment && `Embellishment: ${draft.embellishment}`,
    selectedOther.length > 0 && `Other: ${selectedOther.map(x => x.qty !== "1" ? `${x.name}×${x.qty}` : x.name).join(", ")}`,
  ].filter(Boolean) as string[];

  const addPhoto = (files: FileList) => setPhotos(p=>[...p,...Array.from(files)].slice(0,8));

  return (
    <div className="flex gap-4 flex-1">
      {/* Left */}
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
          {/* Garment type */}
          <div>
            <p className="text-[14px] font-bold text-[#1C2B4A] mb-3">Select Garment Type</p>
            <div className="flex flex-wrap gap-2">
              {GARMENT_TYPES.map(g=>(
                <button key={g} onClick={()=>setDraft(d=>({...d,garmentType:d.garmentType===g?"":g}))}
                  className={`px-4 py-2 rounded-xl border-2 text-[13px] font-medium transition-all ${
                    draft.garmentType===g
                      ? "border-[#1C2B4A] bg-[#1C2B4A]/5 text-[#1C2B4A]"
                      : "border-gray-200 text-gray-600 hover:border-gray-300"
                  }`}>
                  {g}
                </button>
              ))}
            </div>
          </div>

          {/* Tabs */}
          <div>
            <div className="flex border-b border-gray-200 mb-4">
              {DESIGN_TABS.map(tab=>(
                <button key={tab}
                  onClick={()=>setDraft(d=>({...d,designTab:tab}))}
                  className={`px-3.5 py-2 text-[12px] font-semibold border-b-2 transition-colors whitespace-nowrap ${
                    draft.designTab===tab
                      ? "border-[#1C2B4A] text-[#1C2B4A]"
                      : "border-transparent text-gray-400 hover:text-gray-600"
                  }`}>{tab}</button>
              ))}
            </div>
            {isOtherTab && (
              <p className="text-[11px] text-gray-400 mb-2">Select all that apply, then set quantities below</p>
            )}
            <div className="grid grid-cols-4 gap-2">
              {options.map(opt => {
                const active = isOtherTab ? selectedOtherNames.has(opt) : currentVal === opt;
                return (
                  <button key={opt} onClick={() => setOption(opt)}
                    className={`py-4 rounded-xl border-2 text-[12px] font-medium transition-all text-center relative ${
                      active
                        ? "border-[#1C2B4A] bg-[#1C2B4A]/5 text-[#1C2B4A]"
                        : "border-gray-200 text-gray-600 hover:border-gray-300"
                    }`}>
                    {active && <Check size={12} className="absolute top-1.5 right-1.5 text-[#1C2B4A]"/>}
                    {opt}
                  </button>
                );
              })}
            </div>
            {isOtherTab && selectedOther.length > 0 && (
              <div className="mt-3 flex flex-col gap-2">
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Quantities</p>
                <div className="grid grid-cols-2 gap-2">
                  {selectedOther.map(({ name, qty }) => (
                    <div key={name} className="flex items-center justify-between bg-[#1C2B4A]/5 border border-[#1C2B4A]/20 rounded-lg px-3 py-2">
                      <span className="text-[12px] font-medium text-[#1C2B4A]">{name}</span>
                      <div className="flex items-center gap-1">
                        <button onClick={() => setOtherQty(name, String(Math.max(1, (parseInt(qty) || 1) - 1)))}
                          className="w-6 h-6 rounded-md bg-white border border-gray-200 text-gray-600 flex items-center justify-center text-[13px] hover:border-gray-400 transition-colors">−</button>
                        <input
                          type="number" min="1" value={qty}
                          onChange={e => setOtherQty(name, e.target.value)}
                          className="w-10 text-center text-[12px] font-semibold text-[#1C2B4A] border-0 bg-transparent outline-none"
                        />
                        <button onClick={() => setOtherQty(name, String((parseInt(qty) || 1) + 1))}
                          className="w-6 h-6 rounded-md bg-white border border-gray-200 text-gray-600 flex items-center justify-center text-[13px] hover:border-gray-400 transition-colors">+</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Inspiration photos */}
          <div>
            <p className="text-[13px] font-semibold text-[#1C2B4A] mb-2">Inspiration Photos <span className="text-gray-400 font-normal text-[11px]">(Optional)</span></p>
            <div className="flex items-center gap-2 flex-wrap">
              {photos.map((_, i)=>(
                <div key={i} className="w-14 h-14 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center relative group">
                  <Image size={16} className="text-gray-400"/>
                  <button onClick={()=>setPhotos(p=>p.filter((_,j)=>j!==i))}
                    className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-red-500 text-white hidden group-hover:flex items-center justify-center">
                    <X size={9}/>
                  </button>
                </div>
              ))}
              <button
                className={`w-14 h-14 rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${drag?"border-[#C8963E] bg-[#FEF9EF]":"border-gray-200 hover:border-gray-300"}`}
                onDragOver={e=>{e.preventDefault();setDrag(true);}}
                onDragLeave={()=>setDrag(false)}
                onDrop={e=>{e.preventDefault();setDrag(false);addPhoto(e.dataTransfer.files);}}
                onClick={()=>fileRef.current?.click()}
              >
                <Upload size={14} className="text-gray-400"/>
                <span className="text-[9px] text-gray-400">Upload</span>
                <input ref={fileRef} type="file" accept="image/*" multiple className="hidden"
                  onChange={e=>{ if(e.target.files) addPhoto(e.target.files); }}/>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <NavBtn onClick={onBack} label="Back"/>
          <NextBtn onClick={onNext} label="Next: Measurement" disabled={!draft.garmentType}/>
        </div>
      </div>

      {/* Right: Selected Design */}
      <div className="w-[220px] shrink-0">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 sticky top-4">
          <p className="text-[13px] font-bold text-[#1C2B4A] mb-3">Selected Design</p>
          {selectedSummary.length === 0 ? (
            <p className="text-[11px] text-gray-400">No selections yet</p>
          ) : (
            <div className="space-y-2">
              {selectedSummary.map(s=>(
                <div key={s} className="flex items-start gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-[#1C2B4A] mt-1.5 shrink-0"/>
                  <p className="text-[11px] text-[#1C2B4A]">{s}</p>
                </div>
              ))}
            </div>
          )}
          {draft.garmentType && (
            <div className="mt-3 pt-3 border-t border-gray-100">
              <div className="flex items-center gap-2">
                <Scissors size={12} className="text-gray-400"/>
                <span className="text-[11px] text-gray-500">Garment: <strong className="text-[#1C2B4A]">{draft.garmentType}</strong></span>
              </div>
            </div>
          )}
          <button onClick={()=>setDraft(d=>({...d,frontNeck:"",backNeck:"",sleeveStyle:"",embellishment:"",otherDetails:"",garmentType:""}))}
            className="mt-4 w-full py-1.5 text-[11px] text-gray-500 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
            Change Design
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Step 3: Measurement ──────────────────────────────────────────────────────

function MeasurementStep({ draft, setDraft, onNext, onBack }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; onNext: () => void; onBack: () => void;
}) {
  const { data: existingList } = useListMeasurements(draft.customerId ?? 0);

  // Prefer measurements recorded for the same garment type being ordered
  const existing = existingList?.find(m => m.garmentType === draft.garmentType) ?? existingList?.[0];
  const existingMatchesGarment = existing?.garmentType === draft.garmentType;
  const existingDate = existing ? format(new Date(existing.createdAt),"d MMM yyyy") : null;

  const useExisting = () => {
    if (!existing) return;
    const mapped: Record<string,string> = {};
    MEASUREMENT_FIELDS.forEach(f => {
      const key = f.toLowerCase().replace(/\s+/g,"");
      const altKey = f.toLowerCase().replace(/\s+/g,"_");
      const val = existing.values[key] ?? existing.values[altKey] ?? existing.values[f] ?? "";
      mapped[f] = val ? String(val) : "";
    });
    setDraft(d => ({ ...d, useExistingMeasurements: true, measurements: { ...emptyMeasurements, ...mapped } }));
  };

  const setMeasure = (field: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft(d => ({ ...d, measurements: { ...d.measurements, [field]: e.target.value } }));

  return (
    <div className="flex gap-4 flex-1">
      {/* Left */}
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
          <div>
            <p className="text-[15px] font-bold text-[#1C2B4A]">Choose Measurements</p>
          </div>
          {/* Choice cards */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={useExisting}
              disabled={!existing}
              className={`text-left p-4 rounded-xl border-2 transition-all ${
                draft.useExistingMeasurements && existing
                  ? "border-[#6366F1] bg-[#6366F1]/5"
                  : "border-gray-200 hover:border-gray-300"
              } disabled:opacity-50`}>
              <div className="flex items-center gap-2 mb-1.5">
                <div className={`w-3 h-3 rounded-full border-2 flex items-center justify-center ${draft.useExistingMeasurements && existing ? "border-[#6366F1]" : "border-gray-300"}`}>
                  {draft.useExistingMeasurements && existing && <div className="w-1.5 h-1.5 rounded-full bg-[#6366F1]"/>}
                </div>
                <p className="text-[13px] font-bold text-[#1C2B4A]">Use Existing Measurements</p>
              </div>
              {existingDate
                ? <p className="text-[11px] text-gray-400 ml-5">
                    {existingMatchesGarment
                      ? <>{existing!.garmentType} · {existingDate}</>
                      : <>Other garment · {existingDate}</>}
                  </p>
                : <p className="text-[11px] text-gray-400 ml-5">No measurements on file</p>}
            </button>
            <button
              onClick={()=>setDraft(d=>({...d,useExistingMeasurements:false,measurements:{...emptyMeasurements}}))}
              className={`text-left p-4 rounded-xl border-2 transition-all ${
                !draft.useExistingMeasurements ? "border-[#1C2B4A] bg-[#1C2B4A]/5" : "border-gray-200 hover:border-gray-300"
              }`}>
              <div className="flex items-center gap-2 mb-1.5">
                <div className={`w-3 h-3 rounded-full border-2 flex items-center justify-center ${!draft.useExistingMeasurements ? "border-[#1C2B4A]" : "border-gray-300"}`}>
                  {!draft.useExistingMeasurements && <div className="w-1.5 h-1.5 rounded-full bg-[#1C2B4A]"/>}
                </div>
                <p className="text-[13px] font-bold text-[#1C2B4A]">Take New Measurements</p>
              </div>
              <p className="text-[11px] text-gray-400 ml-5">Add fresh measurements</p>
            </button>
          </div>

          {/* Body diagram placeholder */}
          <div className="flex items-center gap-2 text-gray-300">
            <div className="flex-1 h-px bg-gray-100"/>
            <span className="text-[11px]">Measurement details</span>
            <div className="flex-1 h-px bg-gray-100"/>
          </div>

          {/* Notes */}
          <div className="space-y-1.5">
            <Label className="text-[12px]">Notes <span className="text-gray-400 font-normal">(Optional)</span></Label>
            <Textarea className="text-[13px]" rows={2} placeholder="Any fitting preferences or special notes…"
              value={draft.measurementNotes} onChange={e=>setDraft(d=>({...d,measurementNotes:e.target.value}))}/>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <NavBtn onClick={onBack} label="Back"/>
          <NextBtn onClick={onNext} label="Next: Delivery"/>
        </div>
      </div>

      {/* Right: Measurement table */}
      <div className="w-[260px] shrink-0">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[13px] font-bold text-[#1C2B4A]">Measurement</p>
            <div className="flex gap-4">
              <p className="text-[11px] text-gray-400">Value (inches)</p>
              <p className="text-[11px] text-gray-400">Edit</p>
            </div>
          </div>
          <div className="divide-y divide-gray-50">
            {MEASUREMENT_FIELDS.map(field=>(
              <div key={field} className="flex items-center justify-between py-2.5 gap-2">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <Ruler size={12} className="text-gray-400 shrink-0"/>
                  <span className="text-[12px] text-[#1C2B4A] truncate">{field}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[13px] font-semibold text-[#1C2B4A] w-8 text-right">
                    {draft.measurements[field] || "—"}
                  </span>
                  <div className="relative">
                    <Pencil size={12} className="text-gray-300"/>
                    <input type="number" min="0" step="0.5"
                      className="absolute inset-0 opacity-0 w-full h-full cursor-pointer"
                      value={draft.measurements[field]}
                      onChange={setMeasure(field)}
                      title={`Edit ${field}`}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-gray-400 mt-3">Click the pencil icon to edit values</p>
        </div>
      </div>
    </div>
  );
}

// ─── Step 4: Delivery & Assign ────────────────────────────────────────────────

type DeliveryOpt = "standard"|"safe"|"rush"|"custom";

function DeliveryStep({ draft, setDraft, onNext, onBack }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; onNext: () => void; onBack: () => void;
}) {
  const { data: staff } = useListStaff();
  const today = new Date();

  const deliveryOptions: { id: DeliveryOpt; label: string; days: number; Icon: React.ComponentType<{size?:number;className?:string}> }[] = [
    { id:"standard", label:"Standard", days:6, Icon:Clock },
    { id:"safe",     label:"Safe",     days:8, Icon:Sparkles },
    { id:"rush",     label:"Rush",     days:3, Icon:Zap },
  ];

  const pickDelivery = (opt: DeliveryOpt, days: number) => {
    setDraft(d=>({...d, deliveryOption:opt, deliveryDate: format(addDays(today,days),"yyyy-MM-dd")}));
  };

  // pseudo availability based on staff id (no API field)
  const availability = (id: number) => [65,40,25,70,55,80,30][id % 7];

  return (
    <div className="flex gap-4 flex-1">
      {/* Left */}
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
          {/* AI recommended */}
          <div>
            <div className="flex items-center gap-1.5 mb-3">
              <p className="text-[14px] font-bold text-[#1C2B4A]">AI Recommended Delivery</p>
              <AlertCircle size={13} className="text-gray-400"/>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {deliveryOptions.map(({id,label,days,Icon})=>{
                const date = addDays(today,days);
                const active = draft.deliveryOption===id;
                return (
                  <button key={id} onClick={()=>pickDelivery(id,days)}
                    className={`p-3 rounded-xl border-2 text-left transition-all ${
                      id==="rush"?"border-red-200 hover:border-red-300":"border-gray-200 hover:border-gray-300"
                    } ${active?(id==="rush"?"border-red-400 bg-red-50":"border-[#1C2B4A] bg-[#1C2B4A]/5"):"bg-white"}`}>
                    <div className="flex items-center gap-1.5 mb-1.5">
                      <Icon size={12} className={id==="rush"?"text-red-500":"text-gray-400"}/>
                      <span className={`text-[12px] font-bold ${id==="rush"?"text-red-600":"text-[#1C2B4A]"}`}>{label}</span>
                    </div>
                    <p className={`text-[12px] font-semibold ${id==="rush"?"text-red-500":"text-[#1C2B4A]"}`}>
                      {format(date,"d MMM yyyy")}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{days} days</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Promise date */}
          <div className="space-y-1.5">
            <Label className="text-[12px]">Final Promise Date <span className="text-red-400">*</span></Label>
            <Input type="date" className="text-[13px] max-w-[200px]"
              value={draft.deliveryDate}
              onChange={e=>setDraft(d=>({...d,deliveryDate:e.target.value,deliveryOption:"custom"}))}/>
          </div>

          {/* Priority */}
          <div className="space-y-2">
            <p className="text-[13px] font-semibold text-[#1C2B4A]">Order Priority</p>
            <div className="flex flex-col gap-2">
              {[{v:"normal",l:"Normal"},{v:"urgent",l:"Urgent"},{v:"high",l:"High (Bridal)"}].map(({v,l})=>(
                <label key={v} className="flex items-center gap-2 cursor-pointer">
                  <div onClick={()=>setDraft(d=>({...d,priority:v}))}
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${draft.priority===v?"border-[#1C2B4A]":"border-gray-300"}`}>
                    {draft.priority===v && <div className="w-2 h-2 rounded-full bg-[#1C2B4A]"/>}
                  </div>
                  <span className="text-[13px] text-[#1C2B4A]">{l}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Order type */}
          <div className="space-y-2">
            <p className="text-[13px] font-semibold text-[#1C2B4A]">Order Type</p>
            <div className="flex gap-3">
              {[
                { v: "with_material",  l: "With Material",  sub: "Boutique provides fabric" },
                { v: "stitching_only", l: "Stitching Only",  sub: "Customer brings fabric"   },
              ].map(({v,l,sub}) => (
                <button key={v} onClick={() => setDraft(d => ({...d, orderType: v}))}
                  className={`flex-1 px-4 py-3 rounded-xl border-2 text-left transition-all ${draft.orderType===v?"border-[#1C2B4A] bg-[#1C2B4A]/5":"border-gray-200 hover:border-gray-300"}`}>
                  <div className="flex items-center gap-2 mb-0.5">
                    <div className={`w-3.5 h-3.5 rounded-full border-2 flex items-center justify-center ${draft.orderType===v?"border-[#1C2B4A]":"border-gray-300"}`}>
                      {draft.orderType===v && <div className="w-1.5 h-1.5 rounded-full bg-[#1C2B4A]"/>}
                    </div>
                    <span className="text-[13px] font-semibold text-[#1C2B4A]">{l}</span>
                  </div>
                  <p className="text-[11px] text-gray-400 pl-[22px]">{sub}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <NavBtn onClick={onBack} label="Back"/>
          <NextBtn onClick={onNext} label="Next: Payment"/>
        </div>
      </div>

      {/* Right: Assign To + Notes */}
      <div className="w-[280px] shrink-0 flex flex-col gap-3">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-[13px] font-bold text-[#1C2B4A] mb-3">Assign To</p>
          <div className="space-y-2">
            <button onClick={()=>setDraft(d=>({...d,assignedStaffId:"",assignedStaffName:""}))}
              className={`w-full p-2.5 rounded-xl border-2 text-left flex items-center gap-2 transition-all ${!draft.assignedStaffId?"border-[#1C2B4A] bg-[#1C2B4A]/5":"border-gray-100 hover:border-gray-200"}`}>
              <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center shrink-0">
                <UserCog size={12} className="text-gray-400"/>
              </div>
              <span className="text-[12px] text-gray-500 font-medium">Unassigned</span>
            </button>
            {(staff ?? []).map(s=>{
              const avail = availability(s.id);
              const selected = draft.assignedStaffId===String(s.id);
              const avColor = avail>60?"bg-green-500":avail>35?"bg-yellow-400":"bg-red-400";
              return (
                <button key={s.id} onClick={()=>setDraft(d=>({...d,assignedStaffId:String(s.id),assignedStaffName:s.name}))}
                  className={`w-full p-2.5 rounded-xl border-2 text-left flex items-center gap-2 transition-all ${selected?"border-[#1C2B4A] bg-[#1C2B4A]/5":"border-gray-100 hover:border-gray-200"}`}>
                  <Avatar name={s.name} size={28}/>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <p className="text-[12px] font-semibold text-[#1C2B4A] truncate">{s.name}</p>
                      <span className="text-[10px] text-gray-400">{avail}% available</span>
                    </div>
                    <p className="text-[10px] text-gray-400">{s.role}</p>
                    <div className="mt-1 h-1 bg-gray-100 rounded-full overflow-hidden">
                      <div className={`h-full ${avColor} rounded-full`} style={{width:`${avail}%`}}/>
                    </div>
                  </div>
                  {selected && <Check size={12} className="text-[#1C2B4A] shrink-0"/>}
                </button>
              );
            })}
          </div>
          <button className="mt-2 w-full py-1.5 text-[11px] text-[#1C2B4A] font-medium flex items-center justify-center gap-1 hover:bg-gray-50 rounded-lg transition-colors">
            <Plus size={11}/> Assign to other staff
          </button>
        </div>

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-[13px] font-bold text-[#1C2B4A] mb-2">Notes for Staff <span className="text-gray-400 font-normal text-[11px]">(Optional)</span></p>
          <Textarea className="text-[13px]" rows={3} placeholder="Enter special instructions…"
            value={draft.staffNotes} onChange={e=>setDraft(d=>({...d,staffNotes:e.target.value}))}/>
        </div>
      </div>
    </div>
  );
}

// ─── Step 5: Payment ──────────────────────────────────────────────────────────

// ── Cost Sheet ────────────────────────────────────────────────────────────────

// Remembered default prices per accessory name (persisted across orders)
const ACC_DEFAULTS_KEY = "sf_accessory_defaults";
function getAccDefaults(): Record<string, { qty: string; unitPrice: string }> {
  try { return JSON.parse(localStorage.getItem(ACC_DEFAULTS_KEY) ?? "{}"); } catch { return {}; }
}
function saveAccDefault(name: string, qty: string, unitPrice: string) {
  if (!name.trim() || !unitPrice) return;
  const d = getAccDefaults();
  d[name.trim().toLowerCase()] = { qty, unitPrice };
  localStorage.setItem(ACC_DEFAULTS_KEY, JSON.stringify(d));
}

const COMMON_FABRICS = ["Cotton", "Silk", "Georgette", "Chiffon", "Net", "Satin", "Velvet", "Crepe", "Linen"];
const COMMON_ACCESSORIES = ["Thread", "Buttons", "Zipper", "Lining", "Interlining", "Elastic", "Lace", "Embroidery", "Hook & Eye", "Labels", "Beads", "Padding"];

function CostSheetCard({
  draft, setDraft, laborCost, totalHours, avgRate,
}: {
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  laborCost: number;
  totalHours: number;
  avgRate: number;
}) {
  const [open, setOpen] = useState(!draft.totalAmount);
  const fabricItems    = draft.fabricItems    ?? [];
  const accessoryItems = draft.accessoryItems ?? [];

  const { data: inventory } = useListInventory();

  // Resolve unit price for a named item: inventory costPerUnit → localStorage → ""
  const resolvePrice = (name: string): { qty: string; unitPrice: string } => {
    const key = name.trim().toLowerCase();
    const invItem = (inventory ?? []).find(it => it.name.toLowerCase() === key || it.name.toLowerCase().includes(key) || key.includes(it.name.toLowerCase()));
    if (invItem?.costPerUnit) return { qty: "1", unitPrice: String(invItem.costPerUnit) };
    const def = getAccDefaults()[key];
    return { qty: def?.qty ?? "1", unitPrice: def?.unitPrice ?? "" };
  };

  // Auto-seed accessory rows from design selections; re-runs when inventory loads to fill blank prices
  useEffect(() => {
    const fromOther = parseOtherDetails(draft.otherDetails ?? "");
    const fromEmb   = draft.embellishment && draft.embellishment !== "None"
      ? [{ name: draft.embellishment, qty: "1" }] : [];
    const candidates = [...fromOther, ...fromEmb];
    if (candidates.length === 0) return;
    setDraft(d => {
      const existing = d.accessoryItems ?? [];
      const existingNames = new Set(existing.map(it => it.name.toLowerCase()));
      const toAdd = candidates.filter(c => !existingNames.has(c.name.toLowerCase()));
      // Backfill prices for already-seeded rows with no price; also sync qty if design qty changed
      const updated = existing.map(it => {
        const designEntry = fromOther.find(x => x.name.toLowerCase() === it.name.toLowerCase());
        const priceUpdate = it.unitPrice ? {} : (() => { const r = resolvePrice(it.name); return r.unitPrice ? r : {}; })();
        const qtyUpdate   = designEntry && it.qty !== designEntry.qty ? { qty: designEntry.qty } : {};
        return (Object.keys(priceUpdate).length || Object.keys(qtyUpdate).length) ? { ...it, ...priceUpdate, ...qtyUpdate } : it;
      });
      if (toAdd.length === 0 && updated.every((it, i) => it === existing[i])) return d;
      return {
        ...d,
        accessoryItems: [
          ...updated,
          ...toAdd.map(({ name, qty: seedQty }) => {
            const { unitPrice } = resolvePrice(name);
            return { name, qty: seedQty, unitPrice };
          }),
        ],
      };
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.otherDetails, draft.embellishment, inventory]);

  const addFabric = (name = "") => {
    const invItem = (inventory ?? []).find(it => it.name.toLowerCase() === name.toLowerCase());
    const unitPrice = invItem?.costPerUnit ? String(invItem.costPerUnit) : "";
    setDraft(d => ({ ...d, fabricItems: [...(d.fabricItems ?? []), { name, qty: "1", unitPrice }] }));
  };
  const setFabric     = (i: number, k: keyof CostItem, v: string) =>
    setDraft(d => ({ ...d, fabricItems:    (d.fabricItems    ?? []).map((it, j) => j === i ? { ...it, [k]: v } : it) }));
  const removeFabric  = (i: number) => setDraft(d => ({ ...d, fabricItems:    (d.fabricItems    ?? []).filter((_, j) => j !== i) }));

  const addAccessory = (name = "") => {
    setDraft(d => ({ ...d, accessoryItems: [...(d.accessoryItems ?? []), { name, ...resolvePrice(name) }] }));
  };
  const setAccessory = (i: number, k: keyof CostItem, v: string) =>
    setDraft(d => {
      const updated = (d.accessoryItems ?? []).map((it, j) => j === i ? { ...it, [k]: v } : it);
      // Silently remember the price for this accessory name for future orders
      if (k === "unitPrice" && v) {
        const item = updated[i];
        if (item?.name) saveAccDefault(item.name, item.qty, v);
      }
      return { ...d, accessoryItems: updated };
    });
  const removeAccessory = (i: number) => setDraft(d => ({ ...d, accessoryItems: (d.accessoryItems ?? []).filter((_, j) => j !== i) }));

  const fabricTotal      = fabricItems.reduce((s, it) => s + (parseFloat(it.qty) || 0) * (parseFloat(it.unitPrice) || 0), 0);
  const accessoriesTotal = accessoryItems.reduce((s, it) => s + (parseFloat(it.qty) || 0) * (parseFloat(it.unitPrice) || 0), 0);
  const effectiveLabor   = parseFloat(draft.laborCostOverride) > 0 ? parseFloat(draft.laborCostOverride) : laborCost;
  const overheadPct  = parseFloat(draft.overheadPct ?? "20") || 0;
  const overheadAmt  = Math.round((fabricTotal + accessoriesTotal + effectiveLabor) * overheadPct / 100);
  const grandTotal   = Math.round(fabricTotal + accessoriesTotal + effectiveLabor + overheadAmt);

  const rowCost = (it: CostItem) => Math.round((parseFloat(it.qty) || 0) * (parseFloat(it.unitPrice) || 0));

  const ChipBtn = ({ label, onClick }: { label: string; onClick: () => void }) => (
    <button onClick={onClick}
      className="text-[10px] border border-dashed border-gray-300 rounded px-1.5 py-0.5 text-gray-500 hover:border-[#C8963E] hover:text-[#C8963E] transition-colors">
      + {label}
    </button>
  );

  const ColHdr = ({ label }: { label: string }) => (
    <p className="text-[9px] uppercase tracking-wide text-gray-400 font-medium">{label}</p>
  );

  return (
    <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
      {/* Header toggle */}
      <button
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-2">
          <PackageOpen size={14} className="text-[#C8963E]" />
          <span className="text-[13px] font-bold text-[#1C2B4A]">Cost Sheet</span>
          {grandTotal > 0 && (
            <span className="text-[11px] bg-[#1C2B4A]/10 text-[#1C2B4A] rounded-full px-2 py-0.5 font-semibold">
              ₹{grandTotal.toLocaleString("en-IN")} total cost
            </span>
          )}
        </div>
        <ChevronDown size={14} className={`text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="px-4 pb-4 space-y-4 border-t border-gray-100">

          {/* ── Fabric ── */}
          <div className="pt-3">
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-bold text-[#1C2B4A] uppercase tracking-wide">Fabric / Material</p>
              {fabricTotal > 0 && <span className="text-[11px] font-semibold text-[#1C2B4A]">₹{Math.round(fabricTotal).toLocaleString("en-IN")}</span>}
            </div>
            {fabricItems.length > 0 && (
              <div className="grid grid-cols-[1fr_52px_68px_52px_18px] gap-x-1 mb-1.5">
                {["Material","Meters","₹/metre","Cost",""].map(h => <ColHdr key={h} label={h} />)}
              </div>
            )}
            <div className="space-y-1">
              {fabricItems.map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr_52px_68px_52px_18px] gap-x-1 items-center">
                  <Input className="h-7 text-[11px] px-2" placeholder="e.g. Cotton" value={it.name} onChange={e => setFabric(i, "name", e.target.value)} />
                  <Input className="h-7 text-[11px] px-2 text-center" type="number" min="0" step="0.5" placeholder="m" value={it.qty} onChange={e => setFabric(i, "qty", e.target.value)} />
                  <Input className="h-7 text-[11px] px-2" type="number" min="0" placeholder="₹/m" value={it.unitPrice} onChange={e => setFabric(i, "unitPrice", e.target.value)} />
                  <p className="text-[11px] font-semibold text-right text-gray-700">{rowCost(it) > 0 ? `₹${rowCost(it).toLocaleString("en-IN")}` : "—"}</p>
                  <button onClick={() => removeFabric(i)} className="text-gray-300 hover:text-red-400 flex justify-center"><X size={11} /></button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1 mt-2">
              {COMMON_FABRICS.map(f => <ChipBtn key={f} label={f} onClick={() => addFabric(f)} />)}
              <ChipBtn label="Other" onClick={() => addFabric()} />
            </div>
          </div>

          {/* ── Accessories ── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-[11px] font-bold text-[#1C2B4A] uppercase tracking-wide">Accessories & Trims</p>
              {accessoriesTotal > 0 && <span className="text-[11px] font-semibold text-[#1C2B4A]">₹{Math.round(accessoriesTotal).toLocaleString("en-IN")}</span>}
            </div>
            {accessoryItems.length > 0 && (
              <div className="grid grid-cols-[1fr_52px_68px_52px_18px] gap-x-1 mb-1.5">
                {["Item","Qty","₹/unit","Cost",""].map(h => <ColHdr key={h} label={h} />)}
              </div>
            )}
            <div className="space-y-1">
              {accessoryItems.map((it, i) => (
                <div key={i} className="grid grid-cols-[1fr_52px_68px_52px_18px] gap-x-1 items-center">
                  <Input className="h-7 text-[11px] px-2" placeholder="e.g. Buttons" value={it.name} onChange={e => setAccessory(i, "name", e.target.value)} />
                  <Input className="h-7 text-[11px] px-2 text-center" type="number" min="0" placeholder="qty" value={it.qty} onChange={e => setAccessory(i, "qty", e.target.value)} />
                  <Input className="h-7 text-[11px] px-2" type="number" min="0" placeholder="₹/unit" value={it.unitPrice} onChange={e => setAccessory(i, "unitPrice", e.target.value)} />
                  <p className="text-[11px] font-semibold text-right text-gray-700">{rowCost(it) > 0 ? `₹${rowCost(it).toLocaleString("en-IN")}` : "—"}</p>
                  <button onClick={() => removeAccessory(i)} className="text-gray-300 hover:text-red-400 flex justify-center"><X size={11} /></button>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1 mt-2">
              {COMMON_ACCESSORIES.map(a => <ChipBtn key={a} label={a} onClick={() => addAccessory(a)} />)}
            </div>
          </div>

          {/* ── Summary totals ── */}
          <div className="bg-gray-50 rounded-lg p-3 space-y-1.5 border border-gray-100">
            {fabricTotal > 0 && (
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-500">Fabric / Material</span>
                <span className="font-medium text-gray-700">₹{Math.round(fabricTotal).toLocaleString("en-IN")}</span>
              </div>
            )}
            {accessoriesTotal > 0 && (
              <div className="flex justify-between text-[11px]">
                <span className="text-gray-500">Accessories & Trims</span>
                <span className="font-medium text-gray-700">₹{Math.round(accessoriesTotal).toLocaleString("en-IN")}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-gray-500">
                Labour{avgRate > 0 ? ` (${totalHours}h × ₹${Math.round(avgRate)}/hr)` : ""}
              </span>
              <input
                type="number" min="0"
                value={draft.laborCostOverride}
                placeholder={laborCost > 0 ? String(laborCost) : "0"}
                onChange={e => setDraft(d => ({ ...d, laborCostOverride: e.target.value }))}
                className="w-20 h-5 border border-gray-200 rounded text-[10px] text-right px-1.5 bg-white focus:outline-none focus:ring-1 focus:ring-[#C8963E]"
              />
            </div>
            <div className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5">
                <span className="text-gray-500">Overhead / Margin</span>
                <div className="flex items-center gap-0.5">
                  <input
                    type="number" min="0" max="200" step="5"
                    value={draft.overheadPct ?? "20"}
                    onChange={e => setDraft(d => ({ ...d, overheadPct: e.target.value }))}
                    className="w-10 h-5 border border-gray-200 rounded text-[10px] text-center bg-white focus:outline-none focus:ring-1 focus:ring-[#C8963E]"
                  />
                  <span className="text-gray-400 text-[10px]">%</span>
                </div>
              </div>
              <span className="font-medium text-gray-700">₹{overheadAmt.toLocaleString("en-IN")}</span>
            </div>
            <div className="border-t border-gray-200 pt-2 flex items-center justify-between">
              <span className="text-[12px] font-bold text-[#1C2B4A]">Total Cost</span>
              <span className="text-[15px] font-black text-[#1C2B4A]">₹{grandTotal.toLocaleString("en-IN")}</span>
            </div>
          </div>

          {grandTotal > 0 && (
            <button
              onClick={() => setDraft(d => ({ ...d, totalAmount: String(grandTotal) }))}
              className="w-full text-[12px] font-semibold bg-[#1C2B4A] text-white rounded-lg py-2.5 hover:bg-[#243558] transition-colors"
            >
              Use ₹{grandTotal.toLocaleString("en-IN")} as quoted price
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Standard total worker-hours per garment type (boutique estimates)
const GARMENT_TOTAL_HOURS: Record<string, number> = {
  "Saree Blouse": 6.5,
  "Lehenga": 19,
  "Kurti": 5.5,
  "Gown": 14,
  "Shirt": 5.5,
  "Other": 9,
};

function PaymentStep({ draft, setDraft, onNext, onBack }: {
  draft: Draft; setDraft: React.Dispatch<React.SetStateAction<Draft>>; onNext: () => void; onBack: () => void;
}) {
  const total   = parseFloat(draft.totalAmount)   || 0;
  const advance = parseFloat(draft.advanceAmount) || 0;
  const balance = Math.max(0, total - advance);
  const pct     = total > 0 ? Math.round((advance / total) * 100) : 0;

  const { data: pricingRules } = useListPricingRules();
  const { data: staffList } = useListStaff();
  const activeStaffWithRate = (staffList ?? []).filter(
    s => (s.isActive ?? true) && ((s.monthlySalary ?? 0) > 0 || (s.hourlyRate ?? 0) > 0)
  );
  const avgRate = activeStaffWithRate.length > 0
    ? activeStaffWithRate.reduce((sum, s) => {
        const rate = (s.monthlySalary ?? 0) > 0 ? (s.monthlySalary ?? 0) / 208 : (s.hourlyRate ?? 0);
        return sum + rate;
      }, 0) / activeStaffWithRate.length
    : 0;
  const avgMonthlySalary = activeStaffWithRate.length > 0
    ? activeStaffWithRate.reduce((sum, s) => sum + (s.monthlySalary ?? 0), 0) / activeStaffWithRate.length
    : 0;
  const totalHours = GARMENT_TOTAL_HOURS[draft.garmentType] ?? 9;
  const estimatedFloor = avgRate > 0 ? Math.round(totalHours * avgRate) : 0;

  // Full cost sheet floor (materials + labour + overhead)
  const _fabricTotal      = (draft.fabricItems    ?? []).reduce((s, it) => s + (parseFloat(it.qty)||0)*(parseFloat(it.unitPrice)||0), 0);
  const _accessoriesTotal = (draft.accessoryItems ?? []).reduce((s, it) => s + (parseFloat(it.qty)||0)*(parseFloat(it.unitPrice)||0), 0);
  const _effectiveLabor   = parseFloat(draft.laborCostOverride) > 0 ? parseFloat(draft.laborCostOverride) : estimatedFloor;
  const _overheadPct      = parseFloat(draft.overheadPct ?? "20") || 0;
  const _overheadAmt      = Math.round((_fabricTotal + _accessoriesTotal + _effectiveLabor) * _overheadPct / 100);
  const grandTotal        = Math.round(_fabricTotal + _accessoriesTotal + _effectiveLabor + _overheadAmt);
  const effectiveFloor    = grandTotal > 0 ? grandTotal : estimatedFloor;
  const isBelowFloor      = effectiveFloor > 0 && total > 0 && total < effectiveFloor;
  const suggestedPrice = pricingRules?.find(
    r => r.garmentType === draft.garmentType && r.orderType === draft.orderType && r.basePrice > 0
  )?.basePrice ?? null;

  const addCharge = () => setDraft(d=>({...d,additionalCharges:[...d.additionalCharges,{type:"",amount:""}]}));
  const setCharge = (i:number, key:keyof AdditionalCharge, val:string) =>
    setDraft(d=>({...d,additionalCharges:d.additionalCharges.map((c,j)=>j===i?{...c,[key]:val}:c)}));
  const removeCharge = (i:number) =>
    setDraft(d=>({...d,additionalCharges:d.additionalCharges.filter((_,j)=>j!==i)}));

  const extraTotal = draft.additionalCharges.reduce((s,c)=>s+(parseFloat(c.amount)||0),0);

  const inputF = (k: keyof Draft) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft(d=>({...d,[k]:e.target.value}));

  return (
    <div className="flex gap-4 flex-1">
      {/* Left */}
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6 flex flex-col gap-5">
          {/* Rate card suggestion */}
          {suggestedPrice !== null && !draft.totalAmount && (
            <div className="flex items-center justify-between bg-[#1C2B4A]/5 border border-[#1C2B4A]/20 rounded-xl px-4 py-3">
              <div>
                <p className="text-[12px] font-semibold text-[#1C2B4A]">Rate card suggests ₹{suggestedPrice.toLocaleString("en-IN")}</p>
                <p className="text-[11px] text-gray-400 mt-0.5">{draft.garmentType} · {draft.orderType === "stitching_only" ? "Stitching Only" : "With Material"}</p>
              </div>
              <button
                onClick={() => setDraft(d => ({...d, totalAmount: String(suggestedPrice)}))}
                className="px-3 py-1.5 bg-[#1C2B4A] text-white text-[11px] font-semibold rounded-lg hover:bg-[#243659] transition-colors"
              >
                Apply
              </button>
            </div>
          )}
          {suggestedPrice !== null && draft.totalAmount && parseFloat(draft.totalAmount) !== suggestedPrice && (
            <div className="flex items-center gap-2 text-[11px] text-gray-400 px-1">
              <span>Rate card: ₹{suggestedPrice.toLocaleString("en-IN")}</span>
              <button onClick={() => setDraft(d => ({...d, totalAmount: String(suggestedPrice)}))}
                className="text-[#1C2B4A] underline font-medium">Apply</button>
            </div>
          )}

          {/* Order Amount big numbers */}
          <div>
            <p className="text-[14px] font-bold text-[#1C2B4A] mb-3">Order Amount</p>
            <div className="grid grid-cols-3 gap-4 mb-3">
              {[
                {label:"Total Amount (₹)",  k:"totalAmount"  as const, val:total,   hint:"Enter total"},
                {label:"Advance Paid (₹)",  k:"advanceAmount"as const, val:advance, hint:"Amount received"},
                {label:"Balance (₹)",       k:null,                    val:balance,  hint:null},
              ].map(({label,k,val,hint})=>(
                <div key={label} className="text-center">
                  <p className="text-[11px] text-gray-500 mb-1">{label}</p>
                  {k ? (
                    <input type="number" min="0" placeholder="0"
                      className="text-[28px] font-bold text-[#1C2B4A] w-full text-center border-0 border-b-2 border-gray-200 focus:outline-none focus:border-[#1C2B4A] bg-transparent"
                      value={draft[k]} onChange={inputF(k)}/>
                  ) : (
                    <p className="text-[28px] font-bold text-[#C8963E]">{val.toLocaleString("en-IN")}</p>
                  )}
                </div>
              ))}
            </div>
            <div className="relative h-2 bg-gray-100 rounded-full overflow-hidden">
              <div className="h-full bg-green-500 rounded-full transition-all" style={{width:`${Math.min(pct,100)}%`}}/>
            </div>
            <p className="text-[10px] text-gray-400 mt-1">{pct}% paid</p>
          </div>

          {/* Payment mode */}
          <div>
            <p className="text-[13px] font-semibold text-[#1C2B4A] mb-2">Payment Mode</p>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_MODES.map(m=>(
                <button key={m} onClick={()=>setDraft(d=>({...d,paymentMode:m}))}
                  className={`px-3.5 py-1.5 rounded-lg border-2 text-[12px] font-medium transition-colors flex items-center gap-1.5 ${
                    draft.paymentMode===m?"border-[#1C2B4A] bg-[#1C2B4A]/5 text-[#1C2B4A]":"border-gray-200 text-gray-600 hover:border-gray-300"
                  }`}>
                  {m==="Cash"&&<span>💵</span>}
                  {m==="UPI"&&<span>📱</span>}
                  {m==="Card"&&<CreditCard size={11}/>}
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Additional charges */}
          <div>
            <p className="text-[13px] font-semibold text-[#1C2B4A] mb-2">Additional Charges <span className="text-gray-400 font-normal text-[11px]">(Optional)</span></p>
            {draft.additionalCharges.map((c,i)=>(
              <div key={i} className="flex gap-2 mb-2 items-center">
                <Select value={c.type} onValueChange={v=>setCharge(i,"type",v)}>
                  <SelectTrigger className="text-[12px] flex-1"><SelectValue placeholder="Charges Type"/></SelectTrigger>
                  <SelectContent>
                    {["Cutting Fee","Embroidery","Lining","Urgent Fee","Alteration"].map(t=><SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
                <Input type="number" min="0" placeholder="0" className="text-[12px] w-24"
                  value={c.amount} onChange={e=>setCharge(i,"amount",e.target.value)}/>
                <button onClick={()=>removeCharge(i)} className="text-gray-400 hover:text-red-500 transition-colors"><X size={14}/></button>
              </div>
            ))}
            <button onClick={addCharge}
              className="flex items-center gap-1.5 text-[12px] text-[#1C2B4A] font-medium hover:underline">
              <Plus size={12}/> Add More
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <NavBtn onClick={onBack} label="Back"/>
          <NextBtn onClick={onNext} label="Next: Confirm"/>
        </div>
      </div>

      {/* Right: Payment Summary */}
      <div className="w-[260px] shrink-0 flex flex-col gap-3">
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-[13px] font-bold text-[#1C2B4A] mb-3">Payment Summary</p>
          <div className="space-y-2.5">
            {[
              ["Total Amount",       `₹${total.toLocaleString("en-IN")}`,        "text-[#1C2B4A]"],
              ["Advance Paid",       `₹${advance.toLocaleString("en-IN")}`,      "text-[#1C2B4A]"],
              ["Discount",          "₹0",                                         "text-[#1C2B4A]"],
              ["Additional Charges",`₹${extraTotal.toLocaleString("en-IN")}`,    "text-[#1C2B4A]"],
            ].map(([l,v,cls])=>(
              <div key={l} className="flex justify-between text-[12px]">
                <span className="text-gray-500">{l}</span>
                <span className={`font-semibold ${cls}`}>{v}</span>
              </div>
            ))}
            <div className="border-t border-gray-100 pt-2.5 flex justify-between text-[13px]">
              <span className="font-bold text-[#C8963E]">Remaining Balance</span>
              <span className="font-bold text-[#C8963E]">₹{(balance + extraTotal).toLocaleString("en-IN")}</span>
            </div>
          </div>
        </div>

        {/* Cost Sheet */}
        <CostSheetCard
          draft={draft}
          setDraft={setDraft}
          laborCost={estimatedFloor}
          totalHours={totalHours}
          avgRate={avgRate}
        />

        {/* Below-cost warning */}
        {isBelowFloor && (
          <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 flex items-start gap-2">
            <AlertCircle size={14} className="text-red-500 mt-0.5 shrink-0" />
            <div>
              <p className="text-[12px] font-bold text-red-700">Quoted price is below cost floor</p>
              <p className="text-[11px] text-red-600 mt-0.5">
                Your total cost is ₹{effectiveFloor.toLocaleString("en-IN")} — you'll be at a loss at ₹{total.toLocaleString("en-IN")}.
              </p>
            </div>
          </div>
        )}

        {/* Labour-only nudge when no staff rates and no cost sheet */}
        {avgRate === 0 && draft.garmentType && (draft.fabricItems ?? []).length === 0 && (
          <p className="text-[11px] text-gray-400 text-center">
            Add staff monthly salaries to see the labour cost floor.
          </p>
        )}

        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-[13px] font-bold text-[#1C2B4A] mb-3">Payment History</p>
          {advance > 0 ? (
            <div className="flex items-center justify-between text-[12px]">
              <div>
                <p className="text-gray-500">{format(new Date(),"d MMM yyyy")}</p>
                <p className="text-[11px] text-gray-400">{draft.paymentMode}</p>
              </div>
              <span className="font-semibold text-green-600">₹{advance.toLocaleString("en-IN")}</span>
            </div>
          ) : (
            <p className="text-[11px] text-gray-400">No payments recorded yet</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Step 6: Confirm ──────────────────────────────────────────────────────────

function ConfirmStep({ draft, photos, onBack, onCreate, creating }: {
  draft: Draft; photos: File[]; onBack: () => void; onCreate: () => void; creating: boolean;
}) {
  const total   = parseFloat(draft.totalAmount)   || 0;
  const advance = parseFloat(draft.advanceAmount) || 0;
  const balance = Math.max(0, total - advance);

  const _parsedOther = parseOtherDetails(draft.otherDetails ?? "");
  const designLines = [
    draft.frontNeck    && `Front Neck: ${draft.frontNeck}`,
    draft.backNeck     && `Back Neck: ${draft.backNeck}`,
    draft.sleeveStyle  && `Sleeve: ${draft.sleeveStyle}`,
    draft.embellishment && `Embellishment: ${draft.embellishment}`,
    _parsedOther.length > 0 && `Other: ${_parsedOther.map(x => x.qty !== "1" ? `${x.name}×${x.qty}` : x.name).join(", ")}`,
  ].filter(Boolean) as string[];

  const measEntries = MEASUREMENT_FIELDS.filter(f=>draft.measurements[f]);

  return (
    <div className="flex flex-col gap-4 flex-1">
      {/* Sections grid */}
      <div className="grid grid-cols-3 gap-4">
        {/* Customer */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <UserCog size={13} className="text-gray-400"/>
            <p className="text-[12px] font-bold text-gray-500">Customer</p>
          </div>
          <div className="flex items-center gap-2">
            <Avatar name={draft.customerName || "?"} size={36}/>
            <div>
              <p className="text-[13px] font-bold text-[#1C2B4A]">{draft.customerName}</p>
              <p className="text-[11px] text-gray-400">{draft.customerPhone}</p>
              {draft.customerAddress && <p className="text-[10px] text-gray-400 mt-0.5">{draft.customerAddress}</p>}
            </div>
          </div>
        </div>

        {/* Design */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <Scissors size={13} className="text-gray-400"/>
            <p className="text-[12px] font-bold text-gray-500">Design</p>
          </div>
          <p className="text-[13px] font-bold text-[#1C2B4A] mb-1.5">{draft.garmentType || "—"}</p>
          <div className="space-y-0.5">
            {designLines.map(l=><p key={l} className="text-[11px] text-gray-500">• {l}</p>)}
            {designLines.length===0 && <p className="text-[11px] text-gray-300">No design details</p>}
          </div>
        </div>

        {/* Delivery & Assign */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <Calendar size={13} className="text-gray-400"/>
            <p className="text-[12px] font-bold text-gray-500">Delivery & Assign</p>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-[12px]">
              <span className="text-gray-400">Promise Date</span>
              <span className="font-semibold text-[#1C2B4A]">{draft.deliveryDate ? format(new Date(draft.deliveryDate),"d MMM yyyy") : "—"}</span>
            </div>
            <div className="flex justify-between text-[12px]">
              <span className="text-gray-400">Priority</span>
              <span className="font-semibold text-[#1C2B4A] capitalize">{draft.priority}</span>
            </div>
            <div className="flex justify-between text-[12px]">
              <span className="text-gray-400">Assigned To</span>
              <span className="font-semibold text-[#1C2B4A]">{draft.assignedStaffName || "Unassigned"}</span>
            </div>
          </div>
        </div>

        {/* Measurements */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <Ruler size={13} className="text-gray-400"/>
            <p className="text-[12px] font-bold text-gray-500">Measurements</p>
          </div>
          {measEntries.length > 0 ? (
            <div className="space-y-1">
              {measEntries.slice(0,3).map(f=>(
                <div key={f} className="flex justify-between text-[11px]">
                  <span className="text-gray-400">{f}</span>
                  <span className="font-semibold text-[#1C2B4A]">{draft.measurements[f]}"</span>
                </div>
              ))}
              {measEntries.length > 3 && <p className="text-[10px] text-gray-400">+{measEntries.length-3} more measurements</p>}
            </div>
          ) : (
            <p className="text-[11px] text-gray-300">No measurements added</p>
          )}
        </div>

        {/* Inspiration Photos */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <Image size={13} className="text-gray-400"/>
            <p className="text-[12px] font-bold text-gray-500">Inspiration Photos</p>
          </div>
          {photos.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {photos.slice(0,3).map((_,i)=>(
                <div key={i} className="w-12 h-12 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center">
                  <Image size={16} className="text-gray-300"/>
                </div>
              ))}
              {photos.length>3 && (
                <div className="w-12 h-12 rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center">
                  <span className="text-[10px] text-gray-400">+{photos.length-3}</span>
                </div>
              )}
            </div>
          ) : (
            <p className="text-[11px] text-gray-300">No photos uploaded</p>
          )}
        </div>

        {/* Payment */}
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <div className="flex items-center gap-1.5 mb-3">
            <CreditCard size={13} className="text-gray-400"/>
            <p className="text-[12px] font-bold text-gray-500">Payment</p>
          </div>
          <div className="space-y-2">
            {[["Total Amount",`₹${total.toLocaleString("en-IN")}`],["Advance Paid",`₹${advance.toLocaleString("en-IN")}`],["Remaining",`₹${balance.toLocaleString("en-IN")}`]].map(([l,v],i)=>(
              <div key={l} className={`flex justify-between text-[12px] ${i===2?"border-t border-gray-100 pt-2 font-bold text-[#C8963E]":""}`}>
                <span className={i===2?"text-[#C8963E]":"text-gray-400"}>{l}</span>
                <span className={i===2?"text-[#C8963E]":"font-semibold text-[#1C2B4A]"}>{v}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Notes */}
      {(draft.staffNotes || draft.measurementNotes) && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
          <p className="text-[12px] font-bold text-gray-500 mb-1.5">Notes for Staff</p>
          <p className="text-[13px] text-[#1C2B4A]">{draft.staffNotes || draft.measurementNotes}</p>
        </div>
      )}

      {/* Validation banner */}
      <div className="bg-green-50 border border-green-200 rounded-xl p-3 flex items-center gap-2">
        <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center shrink-0">
          <Check size={12} className="text-white"/>
        </div>
        <p className="text-[13px] text-green-700 font-medium">Looks good! Click 'Create Order' to save this order.</p>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-between">
        <NavBtn onClick={onBack} label="Back"/>
        <button onClick={onCreate} disabled={creating}
          className="flex items-center gap-2 px-6 py-2.5 bg-[#1C2B4A] text-white rounded-lg text-[13px] font-bold hover:bg-[#243659] transition-colors disabled:opacity-60">
          <Check size={14}/>{creating?"Creating…":"Create Order"}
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

  const [newOrderTag, setNewOrderTag] = useState<Order | null>(null);
  const [step, setStep]           = useState(1);
  const [completed, setCompleted] = useState<number[]>([]);
  const [draft, setDraft]         = useState<Draft>(emptyDraft);
  const [photos, setPhotos]       = useState<File[]>([]);

  const customers = customersData?.data ?? [];

  const advance = (n: number) => {
    setCompleted(c => [...new Set([...c, step])]);
    setStep(n);
  };

  const handlePhotoDrop = useCallback((files: FileList) => {
    setPhotos(p => [...p, ...Array.from(files)].slice(0, 8));
  }, []);
  const handlePhotoInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) handlePhotoDrop(e.target.files);
  }, [handlePhotoDrop]);

  const handleCreate = () => {
    if (!draft.customerName || !draft.garmentType || !draft.customerId) return;
    createOrder(
      {
        data: {
          customerId: draft.customerId,
          garmentType: draft.garmentType,
          priority: draft.priority,
          assignedStaffId: draft.assignedStaffId ? parseInt(draft.assignedStaffId) : undefined,
          promisedDeliveryDate: draft.deliveryDate || undefined,
          advanceAmount: parseFloat(draft.advanceAmount) || undefined,
          totalAmount: parseFloat(draft.totalAmount) || undefined,
          notes: [draft.staffNotes, draft.measurementNotes, draft.customerNotes].filter(Boolean).join("\n") || undefined,
        },
      },
      {
        onSuccess: (created) => {
          qc.invalidateQueries({ queryKey: getGetOrdersKanbanQueryKey() });
          setNewOrderTag(created);
        },
      }
    );
  };

  const stepLabel = ["Design","Measurement","Delivery","Payment","Confirm"][step - 1] ?? "";

  return (
    <>
    <div className="min-h-full bg-[#F8F6F3] flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-3.5 flex items-center justify-between gap-4 shrink-0">
        <div>
          <div className="flex items-center gap-1.5 text-[11px] text-gray-400 mb-0.5">
            <span className="hover:text-[#1C2B4A] cursor-pointer" onClick={()=>navigate("/orders")}>Orders</span>
            <ChevronRight size={10}/>
            <span className="text-[#1C2B4A] font-medium">New Order</span>
          </div>
          <h1 className="text-[17px] font-bold text-[#1C2B4A] leading-none">Create New Order</h1>
          <p className="text-[12px] text-gray-400 mt-0.5">Fill in the details to create a new order</p>
        </div>
        <div className="flex items-center gap-2">
          <button className="flex items-center gap-1.5 px-4 py-2 border border-gray-200 bg-white rounded-lg text-[12px] font-semibold text-gray-700 hover:bg-gray-50 transition-colors">
            <FileText size={13}/> Save Draft
          </button>
          <button onClick={step===6?handleCreate:()=>advance(step+1)} disabled={creating}
            className="flex items-center gap-1.5 px-4 py-2 bg-[#1C2B4A] text-white rounded-lg text-[12px] font-semibold hover:bg-[#243659] transition-colors disabled:opacity-60">
            <Check size={13}/>
            {step===6 ? (creating?"Creating…":"Create Order") : `Next: ${stepLabel}`}
          </button>
        </div>
      </header>

      {/* Step bar */}
      <StepBar current={step} completed={completed}/>

      {/* Content */}
      <div className="flex flex-col gap-0 p-5 flex-1 overflow-y-auto">
        {step===1 && <CustomerStep    draft={draft} setDraft={setDraft} customers={customers} onNext={()=>advance(2)} photos={photos} onPhotoDrop={handlePhotoDrop} onPhotoInput={handlePhotoInput}/>}
        {step===2 && <DesignStep      draft={draft} setDraft={setDraft} onNext={()=>advance(3)} onBack={()=>setStep(1)} photos={photos} setPhotos={setPhotos}/>}
        {step===3 && <MeasurementStep draft={draft} setDraft={setDraft} onNext={()=>advance(4)} onBack={()=>setStep(2)}/>}
        {step===4 && <DeliveryStep    draft={draft} setDraft={setDraft} onNext={()=>advance(5)} onBack={()=>setStep(3)}/>}
        {step===5 && <PaymentStep     draft={draft} setDraft={setDraft} onNext={()=>advance(6)} onBack={()=>setStep(4)}/>}
        {step===6 && <ConfirmStep     draft={draft} photos={photos} onBack={()=>setStep(5)} onCreate={handleCreate} creating={creating}/>}
      </div>
    </div>

    {/* Print tag modal — auto-shown after order is created */}
    {newOrderTag && (
      <PrintTag
        order={newOrderTag}
        onClose={() => { setNewOrderTag(null); navigate("/production"); }}
      />
    )}
    </>
  );
}
