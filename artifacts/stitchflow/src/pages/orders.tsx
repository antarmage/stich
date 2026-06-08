import { useEffect, useState } from "react";
import { useGetOrdersKanban, useUpdateOrderStatus, useCreateOrder, useListCustomers, useListStaff, useListMeasurements } from "@workspace/api-client-react";
import type { Order, KanbanColumn } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Plus, AlertTriangle, Clock, User2, Palette, CheckCircle2, Sparkles, Ruler } from "lucide-react";
import { useLocation } from "wouter";
import { format, parseISO } from "date-fns";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { getGetOrdersKanbanQueryKey } from "@workspace/api-client-react";

const PRIORITY_COLORS: Record<string, string> = {
  urgent: "bg-red-100 text-red-700 border-red-200",
  high: "bg-orange-100 text-orange-700 border-orange-200",
  normal: "bg-blue-100 text-blue-700 border-blue-200",
  low: "bg-gray-100 text-gray-600 border-gray-200",
};

const STATUS_COLORS: Record<string, string> = {
  received: "bg-slate-100 text-slate-700",
  cutting: "bg-amber-100 text-amber-700",
  stitching: "bg-blue-100 text-blue-700",
  finishing: "bg-purple-100 text-purple-700",
  quality_check: "bg-indigo-100 text-indigo-700",
  ready: "bg-green-100 text-green-700",
  delivered: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-red-100 text-red-700",
};

// ─── Design templates per garment type ────────────────────────────────────────

interface DesignTemplate {
  name: string;
  tag: string;
  emoji: string;
  fabricType?: string;
  fabricColor?: string;
  styleNotes?: string;
  embellishments?: string;
  liningDetails?: string;
  colorPalette?: string;
  designNotes?: string;
}

const DESIGN_TEMPLATES: Record<string, DesignTemplate[]> = {
  Blouse: [
    {
      name: "Classic Silk Blouse",
      tag: "Traditional",
      emoji: "🪢",
      fabricType: "Kanjivaram Silk",
      styleNotes: "Round neck, short sleeves (elbow), back hook closure",
      embellishments: "Zari border along hem and sleeve edges",
      liningDetails: "Full cotton lining",
    },
    {
      name: "Peplum Blouse",
      tag: "Contemporary",
      emoji: "🌸",
      fabricType: "Brocade",
      styleNotes: "Deep V-neck, peplum flare at waist, 3/4 sleeves",
      embellishments: "Sequin work on bodice, contrast piping",
      liningDetails: "Partial lining at bodice",
    },
    {
      name: "Cold Shoulder",
      tag: "Modern",
      emoji: "✨",
      fabricType: "Georgette",
      styleNotes: "Cold shoulder cutouts, boat neck, full-length sleeves",
      embellishments: "Minimal — contrast trim at cutouts",
      liningDetails: "No lining",
    },
    {
      name: "Bridal Heavy Blouse",
      tag: "Bridal",
      emoji: "👑",
      fabricType: "Raw Silk",
      styleNotes: "Sweetheart neckline, full sleeves, back zipper",
      embellishments: "Heavy kundan, stone work, zardozi embroidery throughout",
      liningDetails: "Full satin lining",
    },
    {
      name: "Halter Neck",
      tag: "Party Wear",
      emoji: "💫",
      fabricType: "Net / Velvet",
      styleNotes: "Halter neck, backless, tie-up at nape",
      embellishments: "Crystal border, scattered sequins",
      liningDetails: "Bust lining only",
    },
    {
      name: "Princess Cut",
      tag: "Fitted",
      emoji: "🎀",
      fabricType: "Silk / Cotton Silk",
      styleNotes: "Princess seam, high neck, elbow sleeves",
      embellishments: "Temple work border at hem",
      liningDetails: "Full lining",
    },
  ],
  "Salwar Kameez": [
    {
      name: "Anarkali Suit",
      tag: "Festive",
      emoji: "🌺",
      fabricType: "Georgette",
      styleNotes: "Floor-length anarkali flare, V-neck, full sleeves, dupatta",
      embellishments: "Resham embroidery on bodice, gota border on dupatta",
      liningDetails: "Full flared skirt lining",
    },
    {
      name: "Straight Cut Suit",
      tag: "Formal",
      emoji: "📐",
      fabricType: "Cotton / Linen",
      styleNotes: "Straight cut kameez (knee length), narrow churidar bottom",
      embellishments: "Minimal — contrast collar buttons",
      liningDetails: "No lining",
    },
    {
      name: "A-line Palazzo Suit",
      tag: "Casual",
      emoji: "🌿",
      fabricType: "Chiffon / Crepe",
      styleNotes: "A-line kameez below knee, flared palazzo pants, side slits",
      embellishments: "Printed or block print pattern",
      liningDetails: "Partial lining at bodice",
    },
    {
      name: "Patiala Suit",
      tag: "Traditional",
      emoji: "🪔",
      fabricType: "Silk / Phulkari",
      styleNotes: "Short kameez, gathered patiala salwar, heavy phulkari dupatta",
      embellishments: "Phulkari embroidery, mirror work",
      liningDetails: "No lining",
    },
    {
      name: "Princess Cut Suit",
      tag: "Semi-formal",
      emoji: "💎",
      fabricType: "Organza / Silk Blend",
      styleNotes: "Princess seam kameez, tapered trouser, inner slip",
      embellishments: "Stone work border, tasselled dupatta",
      liningDetails: "Bodice fully lined",
    },
  ],
  Lehenga: [
    {
      name: "Bridal Lehenga",
      tag: "Bridal",
      emoji: "👑",
      fabricType: "Benarasi Silk / Velvet",
      styleNotes: "Heavy 7-panel flared skirt, crop blouse, dupatta with border",
      embellishments: "Zardozi, kundan, sequin work throughout",
      liningDetails: "Full satin lining, petticoat attached",
    },
    {
      name: "Reception Lehenga",
      tag: "Reception",
      emoji: "🌟",
      fabricType: "Net over Silk",
      styleNotes: "Flared 5-panel skirt, off-shoulder blouse",
      embellishments: "Stone work, cut-dana, scattered sequence",
      liningDetails: "Full lining",
    },
    {
      name: "Chaniya Choli",
      tag: "Garba / Navratri",
      emoji: "🎊",
      fabricType: "Bandhani / Ghagra fabric",
      styleNotes: "Circular chaniya with umbrella flare, short choli",
      embellishments: "Mirror work, dabka, gota patti border",
      liningDetails: "Partial lining",
    },
    {
      name: "Contemporary Lehenga",
      tag: "Party Wear",
      emoji: "✨",
      fabricType: "Organza / Tulle",
      styleNotes: "Cape-style blouse, asymmetric skirt with slit",
      embellishments: "Hand-painted florals or minimal prints",
      liningDetails: "Sheer overlay, full inner lining",
    },
    {
      name: "Sharara Set",
      tag: "Festive",
      emoji: "🌸",
      fabricType: "Georgette / Silk",
      styleNotes: "Flared sharara pants, short kameez, dupatta",
      embellishments: "Resham thread work, zari border",
      liningDetails: "Churidar lining inside sharara",
    },
  ],
  Saree: [
    {
      name: "Plain with Border",
      tag: "Everyday",
      emoji: "🪢",
      fabricType: "Cotton / Chiffon",
      styleNotes: "Draping as per customer preference, fall and pico",
      embellishments: "Contrast border only",
      liningDetails: "No lining — fall stitching only",
    },
    {
      name: "Silk Festive Saree",
      tag: "Festive",
      emoji: "🌺",
      fabricType: "Kanjivaram / Banarasi Silk",
      styleNotes: "Pre-woven design, fall and pico, blouse stitching included",
      embellishments: "Woven zari motifs, butta work on pallu",
      liningDetails: "No lining — fall stitching only",
    },
    {
      name: "Embroidered Net Saree",
      tag: "Party Wear",
      emoji: "💫",
      fabricType: "Net / Chiffon",
      styleNotes: "Sequence or embroidery work throughout, sheer pallu",
      embellishments: "All-over sequence or cut-dana work",
      liningDetails: "Silk lining at petticoat area",
    },
    {
      name: "Pre-Stitched Saree",
      tag: "Ready-Wear",
      emoji: "⚡",
      fabricType: "Any fabric — customer supplied",
      styleNotes: "Convert to pre-stitched format with inner skirt and pallu pin",
      embellishments: "As per existing saree",
      liningDetails: "Attached inner skirt",
    },
  ],
  Kurta: [
    {
      name: "Straight Long Kurta",
      tag: "Casual",
      emoji: "🌿",
      fabricType: "Linen / Cotton",
      styleNotes: "Knee-length straight cut, mandarin collar, side slits, quarter sleeves",
      embellishments: "Minimal — contrast buttons",
      liningDetails: "No lining",
    },
    {
      name: "Anarkali Kurta",
      tag: "Semi-formal",
      emoji: "🌸",
      fabricType: "Georgette / Crepe",
      styleNotes: "Flared below waist, V-neck or keyhole, 3/4 sleeves",
      embellishments: "Printed or light embroidery at hem and neckline",
      liningDetails: "Partial lining at bodice",
    },
    {
      name: "Pathani Kurta",
      tag: "Traditional",
      emoji: "🪔",
      fabricType: "Khadi / Handloom",
      styleNotes: "Long straight cut, mandarin collar, full sleeves, placket buttons",
      embellishments: "Contrast collar and cuff trim",
      liningDetails: "No lining",
    },
    {
      name: "Asymmetric Kurta",
      tag: "Contemporary",
      emoji: "✂️",
      fabricType: "Chanderi / Silk Blend",
      styleNotes: "High-low hem, side slits, cold shoulder or cape overlay",
      embellishments: "Digital print or block print",
      liningDetails: "Bodice lining",
    },
  ],
  Dress: [
    {
      name: "A-line Day Dress",
      tag: "Casual",
      emoji: "🌸",
      fabricType: "Cotton / Linen",
      styleNotes: "A-line silhouette, knee length, round neck, cap sleeves",
      embellishments: "Pocket detail, fabric buttons",
      liningDetails: "No lining",
    },
    {
      name: "Evening Bodycon",
      tag: "Formal",
      emoji: "💎",
      fabricType: "Stretch Crepe / Satin",
      styleNotes: "Fitted silhouette, midi length, off-shoulder or strapless",
      embellishments: "Back slit, invisible zipper",
      liningDetails: "Full stretch lining",
    },
    {
      name: "Boho Maxi Dress",
      tag: "Boho",
      emoji: "🌊",
      fabricType: "Chiffon / Rayon",
      styleNotes: "Flowy maxi, V-neck, tiered hem, flutter sleeves",
      embellishments: "Printed pattern or tie-dye",
      liningDetails: "Slip lining at bodice",
    },
    {
      name: "Shirt Dress",
      tag: "Smart Casual",
      emoji: "👔",
      fabricType: "Oxford Cotton / Chambray",
      styleNotes: "Button-down front, collar, belted waist, knee length",
      embellishments: "Contrast buttons, rolled cuffs",
      liningDetails: "No lining",
    },
  ],
  Blazer: [
    {
      name: "Classic Blazer",
      tag: "Formal",
      emoji: "🎩",
      fabricType: "Wool Blend / Suiting Fabric",
      styleNotes: "Single-breasted, notch lapel, two-button, centre back vent",
      embellishments: "Contrast lapels optional",
      liningDetails: "Full satin lining",
    },
    {
      name: "Indo-Western Blazer",
      tag: "Ethnic Fusion",
      emoji: "✨",
      fabricType: "Brocade / Silk Blend",
      styleNotes: "Mandarin collar, one-button closure, straight cut",
      embellishments: "Embroidered cuffs and collar trim",
      liningDetails: "Full lining",
    },
    {
      name: "Oversized Blazer",
      tag: "Street Style",
      emoji: "🔥",
      fabricType: "Tweed / Check fabric",
      styleNotes: "Relaxed fit, double-breasted, wide lapels, drop shoulder",
      embellishments: "Patch pockets, contrast stitching",
      liningDetails: "Half lining",
    },
  ],
  Shirt: [
    {
      name: "Classic Formal Shirt",
      tag: "Formal",
      emoji: "👔",
      fabricType: "Egyptian Cotton / Poplin",
      styleNotes: "Classic collar, single cuff, straight hem, slim fit",
      embellishments: "Mother-of-pearl buttons",
      liningDetails: "No lining",
    },
    {
      name: "Casual Linen Shirt",
      tag: "Casual",
      emoji: "🌿",
      fabricType: "Linen",
      styleNotes: "Band collar, curved hem, patch pocket, relaxed fit",
      embellishments: "Wooden buttons",
      liningDetails: "No lining",
    },
  ],
  Trousers: [
    {
      name: "Formal Trousers",
      tag: "Formal",
      emoji: "📐",
      fabricType: "Wool Blend / Suiting",
      styleNotes: "Slim or straight fit, centre crease, side pockets, invisible zip",
      embellishments: "Contrast lining inside waistband",
      liningDetails: "Knee lining",
    },
    {
      name: "Wide Leg Trousers",
      tag: "Trendy",
      emoji: "✨",
      fabricType: "Crepe / Palazzo fabric",
      styleNotes: "High waist, wide leg, elasticated back waistband",
      embellishments: "Minimal — contrast waistband",
      liningDetails: "No lining",
    },
  ],
};

// ─── API helper ───────────────────────────────────────────────────────────────

function apiFetch(path: string, options?: RequestInit) {
  const token = localStorage.getItem("sf_token");
  return fetch(path, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers as Record<string, string> ?? {}),
    },
  });
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface DesignAgreement {
  id: number;
  orderId: number;
  fabricType: string | null;
  fabricColor: string | null;
  styleNotes: string | null;
  embellishments: string | null;
  liningDetails: string | null;
  colorPalette: string | null;
  designNotes: string | null;
  status: "draft" | "boutique_approved" | "agreed" | "revision_requested";
  boutiqueSignedAt: string | null;
  boutiqueSignedBy: string | null;
  customerSignedAt: string | null;
  customerSignedByName: string | null;
  revisionNotes: string | null;
}

const DESIGN_STATUS_BADGE: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  boutique_approved: "bg-blue-100 text-blue-700",
  agreed: "bg-green-100 text-green-700",
  revision_requested: "bg-amber-100 text-amber-700",
};
const DESIGN_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  boutique_approved: "Boutique Approved",
  agreed: "✓ Agreed",
  revision_requested: "Revision Requested",
};

// ─── Design Agreement Dialog ──────────────────────────────────────────────────

function DesignAgreementDialog({
  orderId,
  orderNumber,
  garmentType,
  onClose,
}: {
  orderId: number;
  orderNumber: string;
  garmentType: string;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    fabricType: "", fabricColor: "", styleNotes: "", embellishments: "",
    liningDetails: "", colorPalette: "", designNotes: "",
  });
  const [editMode, setEditMode] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [revisionNotes, setRevisionNotes] = useState("");
  const [showRevisionInput, setShowRevisionInput] = useState(false);

  const templates = DESIGN_TEMPLATES[garmentType] ?? [];

  const { data: design, isLoading, refetch } = useQuery<DesignAgreement | null>({
    queryKey: ["design", orderId],
    queryFn: async () => {
      const r = await apiFetch(`/api/orders/${orderId}/design`);
      if (r.status === 404) return null;
      if (!r.ok) throw new Error("Failed to load design");
      return r.json() as Promise<DesignAgreement>;
    },
  });

  useEffect(() => {
    if (design) {
      setForm({
        fabricType: design.fabricType ?? "",
        fabricColor: design.fabricColor ?? "",
        styleNotes: design.styleNotes ?? "",
        embellishments: design.embellishments ?? "",
        liningDetails: design.liningDetails ?? "",
        colorPalette: design.colorPalette ?? "",
        designNotes: design.designNotes ?? "",
      });
    }
  }, [design]);

  const applyTemplate = (t: DesignTemplate) => {
    setSelectedTemplate(t.name);
    setForm(prev => ({
      ...prev,
      fabricType: t.fabricType ?? prev.fabricType,
      styleNotes: t.styleNotes ?? prev.styleNotes,
      embellishments: t.embellishments ?? prev.embellishments,
      liningDetails: t.liningDetails ?? prev.liningDetails,
      colorPalette: t.colorPalette ?? prev.colorPalette,
      designNotes: t.designNotes ?? prev.designNotes,
    }));
  };

  const apiAction = (path: string, method: string, body?: unknown) =>
    apiFetch(path, { method, body: body ? JSON.stringify(body) : undefined }).then(async (r) => {
      if (!r.ok) { const e = await r.json(); throw new Error((e as { error?: string }).error ?? "Request failed"); }
      return r.json() as Promise<DesignAgreement>;
    });

  const save = useMutation({
    mutationFn: () => apiAction(`/api/orders/${orderId}/design`, "PUT", form),
    onSuccess: () => { void refetch(); setEditMode(false); setSelectedTemplate(null); },
  });
  const boutiqueApprove = useMutation({
    mutationFn: () => apiAction(`/api/orders/${orderId}/design/boutique-approve`, "PATCH"),
    onSuccess: () => void refetch(),
  });
  const customerApprove = useMutation({
    mutationFn: () => apiAction(`/api/orders/${orderId}/design/customer-approve`, "PATCH", { customerName }),
    onSuccess: () => { void refetch(); setCustomerName(""); },
  });
  const requestRevision = useMutation({
    mutationFn: () => apiAction(`/api/orders/${orderId}/design/request-revision`, "PATCH", { revisionNotes }),
    onSuccess: () => { void refetch(); setRevisionNotes(""); setShowRevisionInput(false); },
  });

  const isLocked = design?.status === "agreed";
  const setF = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }));

  const showTemplates = (editMode || !design) && templates.length > 0;

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent className={`${showTemplates ? "sm:max-w-5xl" : "sm:max-w-2xl"} max-h-[90vh] overflow-y-auto transition-all`}>
        <DialogHeader>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <DialogTitle className="flex items-center gap-2">
              <Palette size={18} className="text-accent" />
              Design Agreement — {orderNumber}
              <span className="text-sm font-normal text-muted-foreground">({garmentType})</span>
            </DialogTitle>
            {design && (
              <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${DESIGN_STATUS_BADGE[design.status] ?? "bg-gray-100 text-gray-600"}`}>
                {DESIGN_STATUS_LABEL[design.status] ?? design.status}
              </span>
            )}
          </div>
        </DialogHeader>

        {isLoading ? (
          <div className="py-10 text-center text-muted-foreground text-sm">Loading…</div>
        ) : (
          <div className="space-y-6 py-2">
            {design?.status === "revision_requested" && design.revisionNotes && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-800">
                <span className="font-semibold">Revision requested: </span>{design.revisionNotes}
              </div>
            )}

            {/* ── Edit mode: two-panel (form + templates) ── */}
            {showTemplates ? (
              <div className="grid grid-cols-[1fr_260px] gap-6">
                {/* Left: form */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-foreground">Design Specification</h3>
                    {!design && <p className="text-xs text-muted-foreground">← Pick a style or fill in manually</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Fabric Type</Label>
                      <Input placeholder="e.g. Silk, Cotton, Chiffon" value={form.fabricType} onChange={setF("fabricType")} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Fabric Color</Label>
                      <Input placeholder="e.g. Royal Blue, Maroon" value={form.fabricColor} onChange={setF("fabricColor")} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Style Notes</Label>
                    <Textarea placeholder="Neck style, sleeve type, silhouette, fit…" value={form.styleNotes} onChange={setF("styleNotes")} rows={2} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label>Embellishments</Label>
                      <Input placeholder="Zari work, sequins, mirror work…" value={form.embellishments} onChange={setF("embellishments")} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Lining Details</Label>
                      <Input placeholder="Full lining, partial, none…" value={form.liningDetails} onChange={setF("liningDetails")} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Color Palette</Label>
                    <Input placeholder="Primary and accent colors" value={form.colorPalette} onChange={setF("colorPalette")} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Additional Notes</Label>
                    <Textarea placeholder="Reference images description, special requirements…" value={form.designNotes} onChange={setF("designNotes")} rows={2} />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button onClick={() => save.mutate()} disabled={save.isPending}>
                      {save.isPending ? "Saving…" : "Save Specification"}
                    </Button>
                    {design && (
                      <Button variant="outline" onClick={() => { setEditMode(false); setSelectedTemplate(null); }}>Cancel</Button>
                    )}
                  </div>
                  {save.error && (
                    <p className="text-xs text-destructive">{(save.error as Error).message}</p>
                  )}
                </div>

                {/* Right: design style templates */}
                <div className="space-y-3 border-l border-border pl-6">
                  <div className="flex items-center gap-1.5">
                    <Sparkles size={13} className="text-accent" />
                    <h3 className="text-sm font-semibold text-foreground">{garmentType} Styles</h3>
                  </div>
                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {templates.map(t => (
                      <button
                        key={t.name}
                        onClick={() => applyTemplate(t)}
                        className={`w-full text-left p-3 rounded-lg border transition-all ${
                          selectedTemplate === t.name
                            ? "border-accent bg-accent/10 ring-1 ring-accent"
                            : "border-border hover:border-accent/50 hover:bg-muted/60"
                        }`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-base">{t.emoji}</span>
                          <span className="text-sm font-medium text-foreground leading-tight">{t.name}</span>
                        </div>
                        <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${
                          selectedTemplate === t.name
                            ? "bg-accent/20 text-accent"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {t.tag}
                        </span>
                        {t.styleNotes && (
                          <p className="text-xs text-muted-foreground mt-1.5 leading-tight line-clamp-2">
                            {t.styleNotes}
                          </p>
                        )}
                        {t.embellishments && (
                          <p className="text-xs text-muted-foreground/80 mt-0.5 leading-tight line-clamp-1">
                            ✦ {t.embellishments}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                  {selectedTemplate && (
                    <p className="text-xs text-accent font-medium flex items-center gap-1">
                      <CheckCircle2 size={12} /> Applied — edit fields as needed
                    </p>
                  )}
                </div>
              </div>
            ) : (
              /* ── View / read-only mode ── */
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Design Specification</h3>
                  {!isLocked && design && (
                    <Button variant="ghost" size="sm" onClick={() => setEditMode(true)}>Edit</Button>
                  )}
                </div>

                {design ? (
                  <div className="grid grid-cols-2 gap-x-8 gap-y-2.5 text-sm">
                    {design.fabricType && (
                      <div><span className="text-muted-foreground">Fabric: </span><span className="font-medium">{design.fabricType}</span></div>
                    )}
                    {design.fabricColor && (
                      <div><span className="text-muted-foreground">Color: </span><span className="font-medium">{design.fabricColor}</span></div>
                    )}
                    {design.embellishments && (
                      <div><span className="text-muted-foreground">Embellishments: </span><span className="font-medium">{design.embellishments}</span></div>
                    )}
                    {design.liningDetails && (
                      <div><span className="text-muted-foreground">Lining: </span><span className="font-medium">{design.liningDetails}</span></div>
                    )}
                    {design.colorPalette && (
                      <div className="col-span-2"><span className="text-muted-foreground">Color palette: </span><span className="font-medium">{design.colorPalette}</span></div>
                    )}
                    {design.styleNotes && (
                      <div className="col-span-2"><span className="text-muted-foreground">Style: </span><span className="font-medium">{design.styleNotes}</span></div>
                    )}
                    {design.designNotes && (
                      <div className="col-span-2"><span className="text-muted-foreground">Notes: </span><span className="font-medium">{design.designNotes}</span></div>
                    )}
                    {!design.fabricType && !design.styleNotes && !design.designNotes && (
                      <p className="col-span-2 text-muted-foreground">No details recorded yet.</p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <p className="text-sm text-muted-foreground">
                      No design specification yet. Choose a style template or fill in manually.
                    </p>
                    <Button size="sm" variant="outline" onClick={() => setEditMode(true)} className="gap-1.5">
                      <Sparkles size={13} /> Choose Design Style
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* ── Approval section (always visible when design exists) ── */}
            {design && (
              <div className="space-y-4 border-t border-border pt-4">
                <h3 className="text-sm font-semibold text-foreground">Approval Status</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3 rounded-lg border border-border">
                    <div className="flex items-center gap-2 mb-1.5">
                      {design.boutiqueSignedAt
                        ? <CheckCircle2 size={15} className="text-green-500" />
                        : <div className="w-3.5 h-3.5 rounded-full border-2 border-muted-foreground" />}
                      <span className="text-sm font-medium">Boutique</span>
                    </div>
                    {design.boutiqueSignedAt ? (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Signed by <span className="font-medium text-foreground">{design.boutiqueSignedBy}</span>
                        <br />{new Date(design.boutiqueSignedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">Awaiting boutique approval</p>
                    )}
                  </div>

                  <div className="p-3 rounded-lg border border-border">
                    <div className="flex items-center gap-2 mb-1.5">
                      {design.customerSignedAt
                        ? <CheckCircle2 size={15} className="text-green-500" />
                        : <div className="w-3.5 h-3.5 rounded-full border-2 border-muted-foreground" />}
                      <span className="text-sm font-medium">Customer</span>
                    </div>
                    {design.customerSignedAt ? (
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        Signed by <span className="font-medium text-foreground">{design.customerSignedByName}</span>
                        <br />{new Date(design.customerSignedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                      </p>
                    ) : (
                      <p className="text-xs text-muted-foreground">Awaiting customer approval</p>
                    )}
                  </div>
                </div>

                {!isLocked && (
                  <div className="space-y-3">
                    {(design.status === "draft" || design.status === "revision_requested") && (
                      <Button onClick={() => boutiqueApprove.mutate()} disabled={boutiqueApprove.isPending} className="w-full">
                        {boutiqueApprove.isPending ? "Approving…" : "Boutique Approve Design"}
                      </Button>
                    )}

                    {design.status === "boutique_approved" && (
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">Enter the customer's name to confirm their approval:</p>
                        <Input
                          placeholder="Customer's full name"
                          value={customerName}
                          onChange={e => setCustomerName(e.target.value)}
                        />
                        <Button
                          onClick={() => customerApprove.mutate()}
                          disabled={customerApprove.isPending || !customerName.trim()}
                          className="w-full"
                          variant="outline"
                        >
                          {customerApprove.isPending ? "Confirming…" : "Customer Approves — Lock Design ✓"}
                        </Button>
                      </div>
                    )}

                    {design.status === "boutique_approved" && !showRevisionInput && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowRevisionInput(true)}
                        className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                      >
                        Customer Requests Revision
                      </Button>
                    )}

                    {showRevisionInput && (
                      <div className="space-y-2">
                        <Textarea
                          placeholder="Describe the changes the customer wants…"
                          value={revisionNotes}
                          onChange={e => setRevisionNotes(e.target.value)}
                          rows={2}
                        />
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            onClick={() => requestRevision.mutate()}
                            disabled={requestRevision.isPending || !revisionNotes.trim()}
                            className="flex-1 text-amber-600 border-amber-300 hover:bg-amber-50"
                          >
                            {requestRevision.isPending ? "Submitting…" : "Submit Revision Request"}
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => { setShowRevisionInput(false); setRevisionNotes(""); }}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {isLocked && (
                  <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-800 text-center font-medium">
                    ✓ Design agreed and locked — production can begin
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ─── Kanban components ────────────────────────────────────────────────────────

function OrderCard({
  order,
  onDragStart,
  onDesignClick,
}: {
  order: Order;
  onDragStart: (id: number) => void;
  onDesignClick: (order: Order) => void;
}) {
  const [, navigate] = useLocation();
  const isOverdue = order.promisedDeliveryDate && new Date(order.promisedDeliveryDate) < new Date() && order.status !== "delivered";

  const { data: measurements } = useListMeasurements(order.customerId);
  const garmentMeasurements = (measurements ?? []).filter(
    m => m.garmentType === order.garmentType
  );
  const latestMeasurement = garmentMeasurements.length > 0
    ? garmentMeasurements.reduce((a, b) => (a.createdAt > b.createdAt ? a : b))
    : null;

  return (
    <div
      draggable
      onDragStart={() => onDragStart(order.id)}
      className="bg-card rounded-lg border border-card-border p-3 shadow-xs cursor-grab active:cursor-grabbing hover:shadow-sm transition-shadow"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-xs font-mono text-muted-foreground">{order.orderNumber}</span>
        <span className={`text-xs px-1.5 py-0.5 rounded border font-medium ${PRIORITY_COLORS[order.priority] ?? PRIORITY_COLORS.normal}`}>
          {order.priority}
        </span>
      </div>

      <p className="text-sm font-medium text-foreground leading-tight">{order.customerName}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{order.garmentType}</p>

      <div className="mt-2.5 flex items-center justify-between">
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          {order.assignedStaffName && (
            <><User2 size={11} /> <span>{order.assignedStaffName}</span></>
          )}
        </div>
        {order.promisedDeliveryDate && (
          <div className={`flex items-center gap-1 text-xs ${isOverdue ? "text-destructive font-medium" : "text-muted-foreground"}`}>
            {isOverdue && <AlertTriangle size={11} />}
            <Clock size={11} />
            {format(parseISO(order.promisedDeliveryDate), "MMM d")}
          </div>
        )}
      </div>

      <div className="mt-2 border-t border-border pt-1.5 flex items-center justify-between">
        {order.totalAmount != null ? (
          <span className="text-xs text-muted-foreground">₹{order.totalAmount.toLocaleString()}</span>
        ) : <span />}
        <div className="flex items-center gap-2">
          {order.paidAmount != null && order.totalAmount != null && order.totalAmount > 0 && (
            <span className={`text-xs ${order.paidAmount >= order.totalAmount ? "text-green-600" : "text-amber-600"}`}>
              {Math.round((order.paidAmount / order.totalAmount) * 100)}% paid
            </span>
          )}
          <TooltipProvider delayDuration={200}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/customers/${order.customerId}/measure?garment=${encodeURIComponent(order.garmentType)}`);
                  }}
                  className="relative p-0.5 rounded hover:bg-accent/20 transition-colors text-muted-foreground hover:text-accent"
                >
                  <Ruler size={13} />
                  {latestMeasurement && (
                    <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-green-500 ring-1 ring-card" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">
                {latestMeasurement
                  ? `${order.garmentType} measurements on file — ${format(parseISO(latestMeasurement.createdAt), "MMM d, yyyy")}`
                  : "Record measurement"}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <button
            onClick={(e) => { e.stopPropagation(); onDesignClick(order); }}
            className="p-0.5 rounded hover:bg-accent/20 transition-colors text-muted-foreground hover:text-accent"
            title="Design Agreement"
          >
            <Palette size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

function KanbanCol({
  col, onDragStart, onDrop, onDragOver, onDesignClick,
}: {
  col: KanbanColumn;
  onDragStart: (id: number) => void;
  onDrop: (status: string) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDesignClick: (order: Order) => void;
}) {
  const [over, setOver] = useState(false);

  return (
    <div
      className={`flex flex-col w-64 shrink-0 rounded-xl border-2 transition-colors ${over ? "border-accent/60 bg-accent/5" : "border-transparent bg-muted/50"}`}
      onDragOver={e => { e.preventDefault(); setOver(true); onDragOver(e); }}
      onDragLeave={() => setOver(false)}
      onDrop={() => { setOver(false); onDrop(col.status); }}
    >
      <div className="flex items-center justify-between px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[col.status] ?? "bg-gray-100 text-gray-600"}`}>
            {col.label}
          </span>
          <span className="text-xs text-muted-foreground font-medium">{col.orders.length}</span>
        </div>
      </div>
      <div className="flex-1 px-2 pb-3 space-y-2 min-h-[80px] overflow-y-auto max-h-[calc(100vh-220px)]">
        {col.orders.map(o => (
          <OrderCard key={o.id} order={o} onDragStart={onDragStart} onDesignClick={onDesignClick} />
        ))}
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

const GARMENT_TYPES = ["Blouse", "Salwar Kameez", "Lehenga", "Saree", "Kurta", "Blazer", "Shirt", "Trousers", "Dress", "Other"];

export default function OrdersPage() {
  const qc = useQueryClient();
  const { data: kanban, isLoading } = useGetOrdersKanban();
  const { data: customers } = useListCustomers({ limit: 200 });
  const { data: staff } = useListStaff();
  const { mutate: updateStatus } = useUpdateOrderStatus();
  const { mutate: createOrder, isPending: creating } = useCreateOrder();

  const [draggedId, setDraggedId] = useState<number | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [designOrder, setDesignOrder] = useState<Order | null>(null);
  const [newOrder, setNewOrder] = useState({
    customerId: "", garmentType: "", priority: "normal",
    assignedStaffId: "", promisedDeliveryDate: "", advanceAmount: "", totalAmount: "", notes: "",
  });

  const handleDrop = (targetStatus: string) => {
    if (draggedId == null) return;
    updateStatus(
      { id: draggedId, data: { status: targetStatus } },
      { onSuccess: () => { qc.invalidateQueries({ queryKey: getGetOrdersKanbanQueryKey() }); } }
    );
    setDraggedId(null);
  };

  const handleCreate = () => {
    if (!newOrder.customerId || !newOrder.garmentType) return;
    createOrder(
      {
        data: {
          customerId: parseInt(newOrder.customerId),
          garmentType: newOrder.garmentType,
          priority: newOrder.priority,
          assignedStaffId: (newOrder.assignedStaffId && newOrder.assignedStaffId !== "none") ? parseInt(newOrder.assignedStaffId) : undefined,
          promisedDeliveryDate: newOrder.promisedDeliveryDate || undefined,
          advanceAmount: newOrder.advanceAmount ? parseFloat(newOrder.advanceAmount) : undefined,
          totalAmount: newOrder.totalAmount ? parseFloat(newOrder.totalAmount) : undefined,
          notes: newOrder.notes || undefined,
        },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getGetOrdersKanbanQueryKey() });
          setShowNew(false);
          setNewOrder({ customerId: "", garmentType: "", priority: "normal", assignedStaffId: "", promisedDeliveryDate: "", advanceAmount: "", totalAmount: "", notes: "" });
        },
      }
    );
  };

  const set = (f: keyof typeof newOrder) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setNewOrder(p => ({ ...p, [f]: e.target.value }));

  return (
    <div className="p-6 h-full flex flex-col">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Orders</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            Drag cards to update status · tap <Palette size={12} className="inline mb-0.5" /> to open Design Agreement
          </p>
        </div>
        <Button onClick={() => setShowNew(true)} className="gap-2">
          <Plus size={16} /> New Order
        </Button>
      </div>

      {isLoading ? (
        <div className="flex-1 flex items-center justify-center text-muted-foreground">Loading board…</div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4 flex-1">
          {(kanban?.columns ?? []).map(col => (
            <KanbanCol
              key={col.status}
              col={col}
              onDragStart={setDraggedId}
              onDrop={handleDrop}
              onDragOver={e => e.preventDefault()}
              onDesignClick={setDesignOrder}
            />
          ))}
        </div>
      )}

      {designOrder && (
        <DesignAgreementDialog
          orderId={designOrder.id}
          orderNumber={designOrder.orderNumber}
          garmentType={designOrder.garmentType}
          onClose={() => setDesignOrder(null)}
        />
      )}

      <Dialog open={showNew} onOpenChange={setShowNew}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>New Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Customer *</Label>
              <Select value={newOrder.customerId} onValueChange={v => setNewOrder(p => ({ ...p, customerId: v }))}>
                <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                <SelectContent>
                  {(customers?.data ?? []).map(c => (
                    <SelectItem key={c.id} value={String(c.id)}>{c.name} — {c.phone}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Garment type *</Label>
                <Select value={newOrder.garmentType} onValueChange={v => setNewOrder(p => ({ ...p, garmentType: v }))}>
                  <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
                  <SelectContent>
                    {GARMENT_TYPES.map(g => <SelectItem key={g} value={g}>{g}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Priority</Label>
                <Select value={newOrder.priority} onValueChange={v => setNewOrder(p => ({ ...p, priority: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="urgent">Urgent</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Assign to</Label>
                <Select value={newOrder.assignedStaffId} onValueChange={v => setNewOrder(p => ({ ...p, assignedStaffId: v }))}>
                  <SelectTrigger><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unassigned</SelectItem>
                    {(staff ?? []).map(s => (
                      <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Delivery date</Label>
                <Input type="date" value={newOrder.promisedDeliveryDate} onChange={set("promisedDeliveryDate")} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Total amount (₹)</Label>
                <Input type="number" placeholder="0" value={newOrder.totalAmount} onChange={set("totalAmount")} />
              </div>
              <div className="space-y-1.5">
                <Label>Advance paid (₹)</Label>
                <Input type="number" placeholder="0" value={newOrder.advanceAmount} onChange={set("advanceAmount")} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea placeholder="Fabric details, special instructions…" value={newOrder.notes} onChange={set("notes")} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNew(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={creating || !newOrder.customerId || !newOrder.garmentType}>
              {creating ? "Creating…" : "Create Order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
