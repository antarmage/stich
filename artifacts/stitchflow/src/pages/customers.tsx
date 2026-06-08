import { useState, useRef, useCallback } from "react";
import {
  useListCustomers, useCreateCustomer, useGetCustomer, useListMeasurements, useCreateMeasurement,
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
import { Plus, Search, User2, Phone, Mail, Ruler, ChevronRight, BookOpen, Shirt, Upload, Trash2, ImageIcon, Loader2, X } from "lucide-react";
import { format, parseISO } from "date-fns";
import { useQueryClient } from "@tanstack/react-query";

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

// ─── Measurement guides ───────────────────────────────────────────────────────

const MEASUREMENT_GUIDES: Record<string, { tip: string }> = {
  "Chest":            { tip: "Around the fullest part of bust, tape parallel to floor. Do not pull tight." },
  "Waist":            { tip: "Around the natural waistline — the narrowest point, ~1\" above the navel." },
  "Hip":              { tip: "Around the fullest part of hips, roughly 7–9\" below the waist." },
  "Shoulder Width":   { tip: "Across the back from one shoulder point to the other, at the base of neck." },
  "Sleeve Length":    { tip: "From shoulder point down to the wrist, with arm slightly bent at elbow." },
  "Blouse Length":    { tip: "From the nape of neck vertically down to desired blouse hem length." },
  "Blouse Chest":     { tip: "Around the fullest part of bust, tape parallel to floor." },
  "Blouse Waist":     { tip: "Around the natural waistline — narrowest point." },
  "Neck Depth Front": { tip: "From shoulder seam down to the desired front neckline depth." },
  "Neck Depth Back":  { tip: "From shoulder seam to desired back neckline depth (usually shallower)." },
  "Kameez Length":    { tip: "From nape of neck to desired kameez hem (knee, mid-calf, etc.)." },
  "Salwar Length":    { tip: "From waist to ankle (or desired length). Include waistband if applicable." },
  "Lehenga Length":   { tip: "From waist to desired hem. Floor-length = waist to floor minus heel height." },
  "Kurta Length":     { tip: "From nape of neck to desired kurta hem. Common: knee, mid-thigh." },
  "Blazer Length":    { tip: "From nape of neck to desired back hem (usually wrist-level at sides)." },
  "Shirt Length":     { tip: "From nape of neck to hem. Dress shirt: mid-fly. Casual: hip bone." },
  "Dress Length":     { tip: "From highest shoulder point to desired hem (mini / knee / midi / maxi)." },
  "Back Width":       { tip: "Across the back between underarm seams, taken 1\" below armhole." },
  "Calf":             { tip: "Around the widest part of the calf muscle, leg kept straight." },
  "Inseam":           { tip: "From crotch seam to hem along the inner leg." },
  "Thigh":            { tip: "Around the widest part of the thigh, just below the crotch." },
  "Knee":             { tip: "Around the knee at its widest point, leg slightly bent." },
  "Bottom Width":     { tip: "Desired finished trouser opening (measured flat × 2 = circumference)." },
  "Rise":             { tip: "From crotch seam to top of waistband, sitting down for accurate measure." },
  "Neck":             { tip: "Around the base of neck where collar sits. Add ½\" ease for comfort." },
};

// ─── Standard size reference tables ──────────────────────────────────────────

interface SizeRef { size: string; chest: string; waist: string; hip: string; }

const SIZE_REFS: Record<string, SizeRef[]> = {
  "Blouse":        [{ size:"XS",chest:"32\"",waist:"26\"",hip:"35\""},{ size:"S",chest:"34\"",waist:"28\"",hip:"37\""},{ size:"M",chest:"36\"",waist:"30\"",hip:"39\""},{ size:"L",chest:"38\"",waist:"32\"",hip:"41\""},{ size:"XL",chest:"40\"",waist:"34\"",hip:"43\""},{ size:"XXL",chest:"42\"",waist:"36\"",hip:"45\""}],
  "Salwar Kameez": [{ size:"XS",chest:"32\"",waist:"26\"",hip:"34\""},{ size:"S",chest:"34\"",waist:"28\"",hip:"36\""},{ size:"M",chest:"36\"",waist:"30\"",hip:"38\""},{ size:"L",chest:"38\"",waist:"32\"",hip:"40\""},{ size:"XL",chest:"40\"",waist:"34\"",hip:"42\""},{ size:"XXL",chest:"42\"",waist:"36\"",hip:"44\""}],
  "Lehenga":       [{ size:"XS",chest:"32\"",waist:"25\"",hip:"35\""},{ size:"S",chest:"34\"",waist:"27\"",hip:"37\""},{ size:"M",chest:"36\"",waist:"29\"",hip:"39\""},{ size:"L",chest:"38\"",waist:"31\"",hip:"41\""},{ size:"XL",chest:"40\"",waist:"33\"",hip:"43\""},{ size:"XXL",chest:"42\"",waist:"35\"",hip:"45\""}],
  "Trousers":      [{ size:"26W",chest:"—",waist:"26\"",hip:"34\""},{ size:"28W",chest:"—",waist:"28\"",hip:"36\""},{ size:"30W",chest:"—",waist:"30\"",hip:"38\""},{ size:"32W",chest:"—",waist:"32\"",hip:"40\""},{ size:"34W",chest:"—",waist:"34\"",hip:"42\""},{ size:"36W",chest:"—",waist:"36\"",hip:"44\""}],
  "Shirt":         [{ size:"38",chest:"38\"",waist:"34\"",hip:"—"},{ size:"40",chest:"40\"",waist:"36\"",hip:"—"},{ size:"42",chest:"42\"",waist:"38\"",hip:"—"},{ size:"44",chest:"44\"",waist:"40\"",hip:"—"},{ size:"46",chest:"46\"",waist:"42\"",hip:"—"}],
};

// ─── Design style illustrations (SVG paths) ───────────────────────────────────

interface GarmentStyle {
  name: string;
  tag: string;
  viewBox: string;
  paths: string[];
}

// Shared viewBox constants
const NB = "-12 0 88 62"; // neckline / blouse-type (accommodates sleeve stubs)
const SK = "0 0 64 70";   // skirt / lehenga silhouettes
const FL = "-12 0 88 78"; // full-length silhouettes (dress, trousers)

// Sleeve stub add-on paths for NB garments
const SL = [
  "M 0,26 L -10,28 L -9,42 L 1,41",
  "M 64,26 L 74,28 L 73,42 L 63,41",
];

const GARMENT_DESIGN_STYLES: Record<string, GarmentStyle[]> = {
  "Blouse": [
    { name: "Round Neck",   tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Boat Neck",    tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 6,16 Q 32,20 58,16 L 64,26 L 64,58 Z", ...SL] },
    { name: "V-Neck",       tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 32,38 L 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Deep V-Neck",  tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 32,50 L 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Square Neck",  tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 12,30 Q 12,34 16,34 L 48,34 Q 52,34 52,30 L 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Sweetheart",   tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 16,12 18,22 Q 24,34 32,32 Q 40,34 46,22 Q 48,12 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Halter Neck",  tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,38 L 22,20 Q 32,14 42,20 L 64,38 L 64,58 Z"] },
    { name: "Off-Shoulder", tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,32 Q 32,38 64,32 L 64,58 Z", "M 0,32 L -8,22", "M 64,32 L 72,22"] },
  ],

  "Salwar Kameez": [
    { name: "Round Neck",   tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "V-Neck",       tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 32,36 L 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Square Neck",  tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 12,30 Q 12,34 16,34 L 48,34 Q 52,34 52,30 L 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Mandarin",     tag: "Collar",   viewBox: NB, paths: ["M 0,58 L 0,26 L 24,14 Q 32,12 40,14 L 64,26 L 64,58 Z", "M 24,14 Q 32,13 40,14 Q 40,8 32,7 Q 24,8 24,14", ...SL] },
    { name: "Angrakha",     tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 12,32 L 44,20 L 52,14 L 64,26 L 64,58 Z", "M 12,32 L 44,20", ...SL] },
  ],

  "Lehenga": [
    { name: "Bell / Flared",  tag: "Silhouette", viewBox: SK, paths: ["M 18,6 Q 32,8 46,6 L 62,64 L 2,64 Z", "M 18,6 L 46,6"] },
    { name: "Mermaid",        tag: "Silhouette", viewBox: SK, paths: ["M 22,6 Q 32,8 42,6 L 46,44 Q 56,54 60,64 L 4,64 Q 8,54 18,44 Z"] },
    { name: "A-Line",         tag: "Silhouette", viewBox: SK, paths: ["M 20,6 Q 32,8 44,6 L 58,64 L 6,64 Z"] },
    { name: "Straight Cut",   tag: "Silhouette", viewBox: SK, paths: ["M 22,6 Q 32,8 42,6 L 42,64 L 22,64 Z"] },
  ],

  "Saree": [
    { name: "Round Neck",   tag: "Blouse", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Boat Neck",    tag: "Blouse", viewBox: NB, paths: ["M 0,58 L 0,26 L 6,16 Q 32,20 58,16 L 64,26 L 64,58 Z", ...SL] },
    { name: "Deep Back",    tag: "Blouse", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL, "M 22,42 Q 32,48 42,42"] },
    { name: "Halter Neck",  tag: "Blouse", viewBox: NB, paths: ["M 0,58 L 0,38 L 22,20 Q 32,14 42,20 L 64,38 L 64,58 Z"] },
  ],

  "Kurta": [
    { name: "Round Neck",   tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "V-Neck",       tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 32,36 L 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Mandarin",     tag: "Collar",   viewBox: NB, paths: ["M 0,58 L 0,26 L 24,14 Q 32,12 40,14 L 64,26 L 64,58 Z", "M 24,14 Q 32,13 40,14 Q 40,8 32,7 Q 24,8 24,14", ...SL] },
    { name: "Angrakha",     tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 12,32 L 44,20 L 52,14 L 64,26 L 64,58 Z", "M 12,32 L 44,20", ...SL] },
    { name: "Keyhole",      tag: "Neckline", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL, "M 30,28 L 28,34 Q 28,37 31,37 Q 34,37 34,34 L 32,28"] },
  ],

  "Shirt": [
    { name: "Spread Collar",  tag: "Collar", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,24 52,14 L 64,26 L 64,58 Z", ...SL, "M 12,14 L 4,4 L 24,16", "M 52,14 L 60,4 L 40,16", "M 32,24 L 32,58"] },
    { name: "Classic Collar", tag: "Collar", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,24 52,14 L 64,26 L 64,58 Z", ...SL, "M 12,14 L 8,6 L 20,14", "M 52,14 L 56,6 L 44,14", "M 32,24 L 32,58"] },
    { name: "Mandarin",       tag: "Collar", viewBox: NB, paths: ["M 0,58 L 0,26 L 24,14 Q 32,12 40,14 L 64,26 L 64,58 Z", "M 24,14 Q 32,13 40,14 Q 40,8 32,7 Q 24,8 24,14", ...SL, "M 32,14 L 32,58"] },
  ],

  "Blazer": [
    { name: "Single Breasted", tag: "Style", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 28,24 L 32,18 L 36,24 L 52,14 L 64,26 L 64,58 Z", ...SL, "M 28,24 L 28,58", "M 36,24 L 36,58"] },
    { name: "Double Breasted", tag: "Style", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 24,26 L 32,16 L 40,26 L 52,14 L 64,26 L 64,58 Z", ...SL, "M 24,26 L 22,58", "M 40,26 L 42,58", "M 26,38 A 2,2 0 1 0 30,38", "M 34,38 A 2,2 0 1 0 38,38"] },
    { name: "Collarless",      tag: "Style", viewBox: NB, paths: ["M 0,58 L 0,26 L 22,14 L 32,14 L 42,14 L 64,26 L 64,58 Z", ...SL, "M 32,14 L 32,58"] },
  ],

  "Dress": [
    { name: "A-Line",     tag: "Silhouette", viewBox: FL, paths: ["M 0,38 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,38 L 56,72 L 8,72 Z", ...SL, "M 0,38 L 64,38"] },
    { name: "Bodycon",    tag: "Silhouette", viewBox: FL, paths: ["M 0,72 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,72 Z", ...SL, "M 4,44 Q 32,40 60,44"] },
    { name: "Wrap",       tag: "Silhouette", viewBox: FL, paths: ["M 0,72 L 0,26 L 24,14 L 44,28 L 52,14 L 64,26 L 64,72 Z", ...SL] },
    { name: "Shift Dress", tag: "Silhouette", viewBox: FL, paths: ["M 2,72 L 0,26 L 12,14 Q 32,24 52,14 L 64,26 L 62,72 Z", ...SL] },
  ],

  "Trousers": [
    { name: "Straight Cut", tag: "Fit", viewBox: FL, paths: ["M 10,4 L 7,72 L 27,72 L 30,42 L 34,42 L 37,72 L 57,72 L 54,4 Z", "M 30,42 Q 32,36 34,42"] },
    { name: "Slim Fit",     tag: "Fit", viewBox: FL, paths: ["M 12,4 L 10,72 L 28,72 L 30,42 L 34,42 L 36,72 L 52,72 L 50,4 Z", "M 30,42 Q 32,36 34,42"] },
    { name: "Wide Leg",     tag: "Fit", viewBox: FL, paths: ["M 10,4 L 2,72 L 28,72 L 30,42 L 34,42 L 36,72 L 62,72 L 54,4 Z", "M 30,42 Q 32,36 34,42"] },
    { name: "Flared",       tag: "Fit", viewBox: FL, paths: ["M 12,4 L 6,60 L 2,72 L 28,72 L 30,42 L 34,42 L 36,72 L 62,72 L 58,60 L 52,4 Z", "M 30,42 Q 32,36 34,42"] },
  ],
};

// ─── Design + Guide right panel ───────────────────────────────────────────────

function MeasurementGuidePanel({
  fields,
  garmentType,
  onStyleSelect,
  customerId,
}: {
  fields: string[];
  garmentType: string;
  onStyleSelect: (name: string) => void;
  customerId: number;
}) {
  const qc = useQueryClient();
  const [activeStyle, setActiveStyle] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const quickUploadRef = useRef<HTMLInputElement>(null);

  const { data: designs } = useListCustomerDesigns(customerId);
  const { mutate: saveDesign } = useCreateCustomerDesign();
  const { uploadFile } = useUpload({
    onSuccess: ({ objectPath, metadata }) => {
      const title = metadata.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
      saveDesign(
        { customerId, data: { objectPath, title, tag: "Reference" } },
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

  const handleQuickUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";
    setUploading(true);
    await uploadFile(file);
  }, [uploadFile]);

  const sizeRef = SIZE_REFS[garmentType];
  const styles = GARMENT_DESIGN_STYLES[garmentType] ?? [];

  const handleStyle = (name: string) => {
    setActiveStyle(name);
    onStyleSelect(name);
  };

  return (
    <div className="space-y-5 border-l border-border pl-5 overflow-y-auto max-h-[520px] pr-1">
      {/* Lightbox — fixed so it covers the full viewport regardless of scroll */}
      {lightboxSrc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm"
          onClick={() => setLightboxSrc(null)}
        >
          <div className="relative max-w-2xl max-h-[85vh] p-2">
            <img src={lightboxSrc} className="max-w-full max-h-full rounded-xl object-contain shadow-2xl" />
            <button
              className="absolute top-3 right-3 bg-black/60 text-white rounded-full p-1.5 hover:bg-black/80"
              onClick={(e) => { e.stopPropagation(); setLightboxSrc(null); }}
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* ── Customer References ── */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <ImageIcon size={12} className="text-accent" />
            <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">
              Customer References
            </h3>
          </div>
          <button
            onClick={() => quickUploadRef.current?.click()}
            disabled={uploading}
            className="flex items-center gap-1 text-[10px] text-accent hover:text-accent/80 disabled:opacity-50 font-medium"
          >
            {uploading ? <Loader2 size={11} className="animate-spin" /> : <Upload size={11} />}
            {uploading ? "Saving…" : "Add"}
          </button>
        </div>
        <input ref={quickUploadRef} type="file" accept="image/*" className="hidden" onChange={handleQuickUpload} />

        {!designs || designs.length === 0 ? (
          <button
            onClick={() => quickUploadRef.current?.click()}
            disabled={uploading}
            className="w-full flex flex-col items-center justify-center gap-1.5 py-4 rounded-lg border-2 border-dashed border-border/60 text-muted-foreground hover:border-accent/40 hover:text-accent transition-colors"
          >
            <Upload size={16} className="opacity-50" />
            <span className="text-[10px]">Upload a reference image</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-1.5">
            {designs.slice(0, 6).map(d => (
              <button
                key={d.id}
                onClick={() => setLightboxSrc(`/api/storage/objects/${d.objectPath}`)}
                className="relative group rounded-lg overflow-hidden border border-border/60 bg-muted aspect-square hover:border-accent/50 transition-colors"
              >
                <img
                  src={`/api/storage/objects/${d.objectPath}`}
                  alt={d.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  loading="lazy"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-1.5 py-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <p className="text-[9px] text-white truncate leading-tight">{d.title}</p>
                </div>
              </button>
            ))}
            {designs.length > 6 && (
              <div className="rounded-lg border border-border/60 bg-muted aspect-square flex items-center justify-center">
                <span className="text-[10px] text-muted-foreground">+{designs.length - 6} more</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-border" />

      {/* ── Design styles ── */}
      {styles.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <Shirt size={13} className="text-accent" />
            <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">Design Styles</h3>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {styles.map(style => {
              const isActive = activeStyle === style.name;
              return (
                <button
                  key={style.name}
                  onClick={() => handleStyle(style.name)}
                  className={`rounded-lg border p-1.5 text-left transition-all hover:shadow-sm ${
                    isActive
                      ? "border-accent bg-accent/8 shadow-sm"
                      : "border-border/60 bg-muted/40 hover:border-accent/40"
                  }`}
                >
                  <svg
                    viewBox={style.viewBox}
                    className="w-full h-[44px]"
                    fill="none"
                    stroke={isActive ? "hsl(var(--accent))" : "hsl(var(--foreground))"}
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={isActive ? 1 : 0.65}
                  >
                    {style.paths.map((d, i) => (
                      <path key={i} d={d} />
                    ))}
                  </svg>
                  <p className={`text-[10px] font-medium mt-0.5 leading-tight ${isActive ? "text-accent" : "text-foreground"}`}>
                    {style.name}
                  </p>
                  <span className={`text-[9px] ${isActive ? "text-accent/70" : "text-muted-foreground"}`}>
                    {style.tag}
                  </span>
                </button>
              );
            })}
          </div>
          {activeStyle && (
            <p className="text-[10px] text-accent bg-accent/8 border border-accent/20 rounded px-2 py-1">
              ✓ {activeStyle} added to notes
            </p>
          )}
        </div>
      )}

      <div className="border-t border-border" />

      {/* ── Measurement guide ── */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5">
          <BookOpen size={13} className="text-accent" />
          <h3 className="text-xs font-semibold text-foreground uppercase tracking-wide">Measurement Guide</h3>
        </div>
        <div className="space-y-2">
          {fields.map(f => {
            const guide = MEASUREMENT_GUIDES[f];
            return (
              <div key={f} className="p-2 rounded-lg bg-muted/60 border border-border/50">
                <p className="text-[11px] font-semibold text-foreground mb-0.5">📐 {f}</p>
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  {guide?.tip ?? "Measure as appropriate for this garment."}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Standard size reference ── */}
      {sizeRef && (
        <>
          <div className="border-t border-border" />
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground uppercase tracking-wide">Standard Sizes</p>
            <div className="overflow-hidden rounded-lg border border-border text-[10px]">
              <table className="w-full">
                <thead>
                  <tr className="bg-muted/80">
                    <th className="text-left px-2 py-1.5 text-muted-foreground font-medium">Size</th>
                    <th className="text-center px-1 py-1.5 text-muted-foreground font-medium">Chest</th>
                    <th className="text-center px-1 py-1.5 text-muted-foreground font-medium">Waist</th>
                    <th className="text-center px-1 py-1.5 text-muted-foreground font-medium">Hip</th>
                  </tr>
                </thead>
                <tbody>
                  {sizeRef.map((row, i) => (
                    <tr key={row.size} className={i % 2 === 0 ? "bg-background" : "bg-muted/30"}>
                      <td className="px-2 py-1.5 font-semibold text-foreground">{row.size}</td>
                      <td className="px-1 py-1.5 text-center text-muted-foreground">{row.chest}</td>
                      <td className="px-1 py-1.5 text-center text-muted-foreground">{row.waist}</td>
                      <td className="px-1 py-1.5 text-center text-muted-foreground">{row.hip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[9px] text-muted-foreground/70">All measurements in inches</p>
          </div>
        </>
      )}
    </div>
  );
}

// ─── Body Persona SVG ────────────────────────────────────────────────────────

interface BodyMeasurements { chest?: number; waist?: number; hip?: number; }

function BodyPersonaSvg({ measurements }: { measurements: BodyMeasurements }) {
  const { chest, waist, hip } = measurements;
  const hasAny = chest || waist || hip;
  return (
    <div className="flex flex-col items-center gap-2">
      <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">Body Persona</p>
      <div className="relative">
        <svg width="140" height="260" viewBox="0 0 140 260" fill="none" xmlns="http://www.w3.org/2000/svg" className="drop-shadow-sm">
          {/* Head */}
          <ellipse cx="70" cy="22" rx="16" ry="18" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>
          {/* Neck */}
          <rect x="63" y="38" width="14" height="12" rx="2" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>
          {/* Shoulders */}
          <path d="M 28,60 Q 30,48 63,50 L 77,50 Q 110,48 112,60 L 108,75 Q 90,70 70,70 Q 50,70 32,75 Z" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>
          {/* Arms */}
          <path d="M 30,72 Q 20,90 22,115 Q 24,125 30,128" stroke="#1C2B4A" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
          <path d="M 110,72 Q 120,90 118,115 Q 116,125 110,128" stroke="#1C2B4A" strokeWidth="1.5" strokeLinecap="round" fill="none"/>
          {/* Torso */}
          <path d="M 32,75 Q 28,90 30,105 Q 32,115 38,125 Q 46,135 52,140 L 52,185 L 88,185 L 88,140 Q 94,135 102,125 Q 108,115 110,105 Q 112,90 108,75 Q 90,70 70,70 Q 50,70 32,75 Z" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>
          {/* Legs */}
          <path d="M 52,185 L 48,255 Q 56,258 64,255 L 68,195 L 72,255 Q 80,258 88,255 L 88,185 Q 70,190 52,185 Z" fill="#F0EDE8" stroke="#1C2B4A" strokeWidth="1.5"/>

          {/* Chest measurement line */}
          <line x1="22" y1="85" x2="38" y2="85" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="102" y1="85" x2="118" y2="85" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="22" y1="82" x2="22" y2="88" stroke="#C8963E" strokeWidth="1"/>
          <line x1="118" y1="82" x2="118" y2="88" stroke="#C8963E" strokeWidth="1"/>

          {/* Waist measurement line */}
          <line x1="22" y1="118" x2="32" y2="118" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="108" y1="118" x2="118" y2="118" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="22" y1="115" x2="22" y2="121" stroke="#C8963E" strokeWidth="1"/>
          <line x1="118" y1="115" x2="118" y2="121" stroke="#C8963E" strokeWidth="1"/>

          {/* Hip measurement line */}
          <line x1="16" y1="155" x2="32" y2="155" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="108" y1="155" x2="124" y2="155" stroke="#C8963E" strokeWidth="1" strokeDasharray="2,2"/>
          <line x1="16" y1="152" x2="16" y2="158" stroke="#C8963E" strokeWidth="1"/>
          <line x1="124" y1="152" x2="124" y2="158" stroke="#C8963E" strokeWidth="1"/>

          {/* Labels left */}
          <text x="19" y="82" textAnchor="end" fontSize="7" fill="#C8963E" fontFamily="sans-serif">Chest</text>
          <text x="19" y="115" textAnchor="end" fontSize="7" fill="#C8963E" fontFamily="sans-serif">Waist</text>
          <text x="13" y="149" textAnchor="end" fontSize="7" fill="#C8963E" fontFamily="sans-serif">Hip</text>

          {/* Values right */}
          {chest && <text x="121" y="89" fontSize="7.5" fill="#1C2B4A" fontFamily="sans-serif" fontWeight="600">{chest}"</text>}
          {waist && <text x="121" y="122" fontSize="7.5" fill="#1C2B4A" fontFamily="sans-serif" fontWeight="600">{waist}"</text>}
          {hip && <text x="127" y="159" fontSize="7.5" fill="#1C2B4A" fontFamily="sans-serif" fontWeight="600">{hip}"</text>}
        </svg>
        {!hasAny && (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-[9px] text-center text-muted-foreground/60 leading-tight px-2">Record<br/>measurements<br/>to see values</p>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Design Board Tab ─────────────────────────────────────────────────────────

function DesignBoardTab({ customerId, measurements }: { customerId: number; measurements: BodyMeasurements }) {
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
      {/* Body Persona + Upload */}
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
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />

          {/* Design grid */}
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
  const { data: customer } = useGetCustomer(id);
  const { data: measurements } = useListMeasurements(id);
  const { mutate: createMeasurement, isPending } = useCreateMeasurement();
  const qc = useQueryClient();

  const [showMeasure, setShowMeasure] = useState(false);
  const [garmentType, setGarmentType] = useState("Blouse");
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState("");

  const fields = DEFAULT_MEASUREMENTS[garmentType] ?? ["Chest", "Waist", "Hip", "Length"];

  const handleStyleSelect = (styleName: string) => {
    setNotes(prev => {
      const tag = `Style: ${styleName}`;
      if (prev.includes(tag)) return prev;
      return prev ? `${prev}\n${tag}` : tag;
    });
  };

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
          <TabsTrigger value="designs">Design Board</TabsTrigger>
        </TabsList>
        <TabsContent value="designs" className="mt-3">
          <DesignBoardTab
            customerId={id}
            measurements={(() => {
              const latest = measurements?.[0];
              if (!latest) return {};
              const v = latest.values as Record<string, number>;
              return { chest: v["Chest"] ?? v["Blouse Chest"], waist: v["Waist"], hip: v["Hip"] };
            })()}
          />
        </TabsContent>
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

      {/* ── Record Measurement Dialog ── */}
      <Dialog open={showMeasure} onOpenChange={setShowMeasure}>
        <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Ruler size={16} className="text-accent" />
              Record Measurement — {customer.name}
            </DialogTitle>
          </DialogHeader>

          <div className="grid grid-cols-[1fr_248px] gap-0 flex-1 overflow-hidden">
            {/* Left: form */}
            <div className="space-y-4 pr-5 overflow-y-auto">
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
                    <Label className="text-xs text-foreground">
                      {f} <span className="text-muted-foreground font-normal">(inches)</span>
                    </Label>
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
                  rows={3}
                />
              </div>
            </div>

            {/* Right: design + guide panel */}
            <MeasurementGuidePanel
              fields={fields}
              garmentType={garmentType}
              onStyleSelect={handleStyleSelect}
              customerId={id}
            />
          </div>

          <DialogFooter className="pt-2 border-t border-border mt-2">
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
