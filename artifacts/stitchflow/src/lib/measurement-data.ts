export const GARMENT_TYPES = [
  "Blouse", "Salwar Kameez", "Lehenga", "Saree", "Kurta",
  "Blazer", "Shirt", "Trousers", "Dress",
];

export const DEFAULT_MEASUREMENTS: Record<string, string[]> = {
  "Blouse":        ["Neck", "Shoulder Width", "Chest", "Waist", "Hip", "Blouse Length", "Sleeve Length", "Armhole", "Front Neck Depth", "Back Neck Depth", "Waist to Hip"],
  "Salwar Kameez": ["Chest", "Waist", "Hip", "Shoulder Width", "Sleeve Length", "Kameez Length", "Salwar Length", "Calf"],
  "Lehenga":       ["Waist", "Hip", "Lehenga Length", "Blouse Chest", "Blouse Length", "Shoulder Width", "Sleeve Length"],
  "Saree":         ["Blouse Chest", "Blouse Waist", "Blouse Length", "Shoulder Width", "Sleeve Length", "Front Neck Depth", "Back Neck Depth"],
  "Kurta":         ["Chest", "Waist", "Hip", "Shoulder Width", "Sleeve Length", "Kurta Length"],
  "Blazer":        ["Chest", "Waist", "Hip", "Shoulder Width", "Sleeve Length", "Blazer Length", "Back Width"],
  "Shirt":         ["Chest", "Waist", "Shoulder Width", "Sleeve Length", "Shirt Length", "Neck"],
  "Trousers":      ["Waist", "Hip", "Inseam", "Thigh", "Knee", "Bottom Width", "Rise"],
  "Dress":         ["Chest", "Waist", "Hip", "Shoulder Width", "Sleeve Length", "Dress Length", "Back Width"],
};

export const MEASUREMENT_GUIDES: Record<string, { tip: string }> = {
  "Chest":            { tip: "Around the fullest part of bust, tape parallel to floor. Do not pull tight." },
  "Waist":            { tip: "Around the natural waistline — the narrowest point, ~1\" above the navel." },
  "Hip":              { tip: "Around the fullest part of hips, roughly 7–9\" below the waist." },
  "Shoulder Width":   { tip: "Across the back from one shoulder point to the other, at the base of neck." },
  "Sleeve Length":    { tip: "From shoulder point down to the wrist, with arm slightly bent at elbow." },
  "Blouse Length":    { tip: "From the nape of neck vertically down to desired blouse hem length." },
  "Blouse Chest":     { tip: "Around the fullest part of bust, tape parallel to floor." },
  "Blouse Waist":     { tip: "Around the natural waistline — narrowest point." },
  "Front Neck Depth": { tip: "From shoulder seam down to the desired front neckline depth." },
  "Back Neck Depth":  { tip: "From shoulder seam to desired back neckline depth (usually shallower)." },
  "Neck Depth Front": { tip: "From shoulder seam down to the desired front neckline depth." },
  "Neck Depth Back":  { tip: "From shoulder seam to desired back neckline depth (usually shallower)." },
  "Armhole":          { tip: "Around the armhole opening — from shoulder seam around underarm and back." },
  "Waist to Hip":     { tip: "From natural waist straight down to the fullest part of the hip (typically 7–9 inches)." },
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

export interface SizeRef { size: string; chest: string; waist: string; hip: string; }

export const SIZE_REFS: Record<string, SizeRef[]> = {
  "Blouse":        [{ size:"XS",chest:"32\"",waist:"26\"",hip:"35\""},{ size:"S",chest:"34\"",waist:"28\"",hip:"37\""},{ size:"M",chest:"36\"",waist:"30\"",hip:"39\""},{ size:"L",chest:"38\"",waist:"32\"",hip:"41\""},{ size:"XL",chest:"40\"",waist:"34\"",hip:"43\""},{ size:"XXL",chest:"42\"",waist:"36\"",hip:"45\""}],
  "Salwar Kameez": [{ size:"XS",chest:"32\"",waist:"26\"",hip:"34\""},{ size:"S",chest:"34\"",waist:"28\"",hip:"36\""},{ size:"M",chest:"36\"",waist:"30\"",hip:"38\""},{ size:"L",chest:"38\"",waist:"32\"",hip:"40\""},{ size:"XL",chest:"40\"",waist:"34\"",hip:"42\""},{ size:"XXL",chest:"42\"",waist:"36\"",hip:"44\""}],
  "Lehenga":       [{ size:"XS",chest:"32\"",waist:"25\"",hip:"35\""},{ size:"S",chest:"34\"",waist:"27\"",hip:"37\""},{ size:"M",chest:"36\"",waist:"29\"",hip:"39\""},{ size:"L",chest:"38\"",waist:"31\"",hip:"41\""},{ size:"XL",chest:"40\"",waist:"33\"",hip:"43\""},{ size:"XXL",chest:"42\"",waist:"35\"",hip:"45\""}],
  "Trousers":      [{ size:"26W",chest:"—",waist:"26\"",hip:"34\""},{ size:"28W",chest:"—",waist:"28\"",hip:"36\""},{ size:"30W",chest:"—",waist:"30\"",hip:"38\""},{ size:"32W",chest:"—",waist:"32\"",hip:"40\""},{ size:"34W",chest:"—",waist:"34\"",hip:"42\""},{ size:"36W",chest:"—",waist:"36\"",hip:"44\""}],
  "Shirt":         [{ size:"38",chest:"38\"",waist:"34\"",hip:"—"},{ size:"40",chest:"40\"",waist:"36\"",hip:"—"},{ size:"42",chest:"42\"",waist:"38\"",hip:"—"},{ size:"44",chest:"44\"",waist:"40\"",hip:"—"},{ size:"46",chest:"46\"",waist:"42\"",hip:"—"}],
};

export interface GarmentStyle {
  name: string;
  tag: string;
  viewBox: string;
  paths: string[];
}

const NB = "-12 0 88 62";
const SK = "0 0 64 70";
const FL = "-12 0 88 78";
const SL = [
  "M 0,26 L -10,28 L -9,42 L 1,41",
  "M 64,26 L 74,28 L 73,42 L 63,41",
];
const SL3 = [
  "M 0,26 L -12,28 L -10,52 L 2,50",
  "M 64,26 L 76,28 L 74,52 L 62,50",
];
const SLF = [
  "M 0,26 L -14,28 L -12,58 L 2,56",
  "M 64,26 L 78,28 L 76,58 L 62,56",
];

export const GARMENT_DESIGN_STYLES: Record<string, GarmentStyle[]> = {
  "Blouse": [
    // Neck styles
    { name: "Round Neck",      tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Boat Neck",       tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 6,16 Q 32,20 58,16 L 64,26 L 64,58 Z", ...SL] },
    { name: "V-Neck",          tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 32,38 L 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Deep V-Neck",     tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 32,50 L 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Square Neck",     tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 L 12,30 Q 12,34 16,34 L 48,34 Q 52,34 52,30 L 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Sweetheart",      tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 16,12 18,22 Q 24,34 32,32 Q 40,34 46,22 Q 48,12 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "High Neck",       tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 20,18 Q 32,14 44,18 L 64,26 L 64,58 Z", "M 20,18 Q 32,14 44,18 Q 44,8 32,6 Q 20,8 20,18", ...SL] },
    { name: "Halter Neck",     tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,38 L 22,20 Q 32,14 42,20 L 64,38 L 64,58 Z"] },
    { name: "Collar Neck",     tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,24 52,14 L 64,26 L 64,58 Z", ...SL, "M 12,14 L 8,6 L 24,16", "M 52,14 L 56,6 L 40,16"] },
    { name: "Off-Shoulder",    tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,32 Q 32,38 64,32 L 64,58 Z", "M 0,32 L -8,22", "M 64,32 L 72,22"] },
    { name: "One-Shoulder",    tag: "Neck", viewBox: NB, paths: ["M 0,58 L 0,32 L 14,14 Q 32,26 52,14 L 64,26 L 64,58 Z"] },
    // Back Neck styles
    { name: "Round Back",      tag: "Back Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,26 52,14 L 64,26 L 64,58 Z", "M 16,26 Q 32,36 48,26", ...SL] },
    { name: "U Back",          tag: "Back Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,26 52,14 L 64,26 L 64,58 Z", "M 14,22 Q 32,46 50,22", ...SL] },
    { name: "Deep U Back",     tag: "Back Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,26 52,14 L 64,26 L 64,58 Z", "M 12,18 Q 32,56 52,18", ...SL] },
    { name: "Princess Back",   tag: "Back Neck", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,26 52,14 L 64,26 L 64,58 Z", "M 20,20 L 32,46 L 44,20", ...SL] },
    // Sleeve styles
    { name: "Sleeveless",      tag: "Sleeve", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z"] },
    { name: "Short Sleeve",    tag: "Sleeve", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "3/4 Sleeve",      tag: "Sleeve", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL3] },
    { name: "Full Sleeve",     tag: "Sleeve", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SLF] },
    { name: "Puff Sleeve",     tag: "Sleeve", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", "M 0,26 Q -10,18 -8,32 Q -8,40 0,42", "M 64,26 Q 74,18 72,32 Q 72,40 64,42"] },
    { name: "Bell Sleeve",     tag: "Sleeve", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", "M 0,26 L -8,28 L -14,44 L -4,46", "M 64,26 L 72,28 L 78,44 L 68,46"] },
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
    { name: "Round Neck",   tag: "Blouse Style", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL] },
    { name: "Boat Neck",    tag: "Blouse Style", viewBox: NB, paths: ["M 0,58 L 0,26 L 6,16 Q 32,20 58,16 L 64,26 L 64,58 Z", ...SL] },
    { name: "Deep Back",    tag: "Blouse Style", viewBox: NB, paths: ["M 0,58 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,58 Z", ...SL, "M 22,42 Q 32,48 42,42"] },
    { name: "Halter Neck",  tag: "Blouse Style", viewBox: NB, paths: ["M 0,58 L 0,38 L 22,20 Q 32,14 42,20 L 64,38 L 64,58 Z"] },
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
    { name: "A-Line",      tag: "Silhouette", viewBox: FL, paths: ["M 0,38 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,38 L 56,72 L 8,72 Z", ...SL, "M 0,38 L 64,38"] },
    { name: "Bodycon",     tag: "Silhouette", viewBox: FL, paths: ["M 0,72 L 0,26 L 12,14 Q 32,28 52,14 L 64,26 L 64,72 Z", ...SL, "M 4,44 Q 32,40 60,44"] },
    { name: "Wrap",        tag: "Silhouette", viewBox: FL, paths: ["M 0,72 L 0,26 L 24,14 L 44,28 L 52,14 L 64,26 L 64,72 Z", ...SL] },
    { name: "Shift Dress", tag: "Silhouette", viewBox: FL, paths: ["M 2,72 L 0,26 L 12,14 Q 32,24 52,14 L 64,26 L 62,72 Z", ...SL] },
  ],
  "Trousers": [
    { name: "Straight Cut", tag: "Fit", viewBox: FL, paths: ["M 10,4 L 7,72 L 27,72 L 30,42 L 34,42 L 37,72 L 57,72 L 54,4 Z", "M 30,42 Q 32,36 34,42"] },
    { name: "Slim Fit",     tag: "Fit", viewBox: FL, paths: ["M 12,4 L 10,72 L 28,72 L 30,42 L 34,42 L 36,72 L 52,72 L 50,4 Z", "M 30,42 Q 32,36 34,42"] },
    { name: "Wide Leg",     tag: "Fit", viewBox: FL, paths: ["M 10,4 L 2,72 L 28,72 L 30,42 L 34,42 L 36,72 L 62,72 L 54,4 Z", "M 30,42 Q 32,36 34,42"] },
    { name: "Flared",       tag: "Fit", viewBox: FL, paths: ["M 12,4 L 6,60 L 2,72 L 28,72 L 30,42 L 34,42 L 36,72 L 62,72 L 58,60 L 52,4 Z", "M 30,42 Q 32,36 34,42"] },
  ],
};

// ─── Zone grouping for measurement form ───────────────────────────────────────

export const FIELD_ZONES: Record<string, string> = {
  "Chest":            "Above Waist",
  "Blouse Chest":     "Above Waist",
  "Blouse Waist":     "Above Waist",
  "Waist":            "Above Waist",
  "Hip":              "Above Waist",
  "Shoulder Width":   "Above Waist",
  "Back Width":       "Above Waist",
  "Neck":             "Above Waist",
  "Front Neck Depth": "Above Waist",
  "Back Neck Depth":  "Above Waist",
  "Neck Depth Front": "Above Waist",
  "Neck Depth Back":  "Above Waist",
  "Armhole":          "Above Waist",
  "Waist to Hip":     "Above Waist",
  "Sleeve Length":    "Arms",
  "Thigh":            "Below Waist",
  "Knee":             "Below Waist",
  "Calf":             "Below Waist",
  "Bottom Width":     "Below Waist",
  "Rise":             "Below Waist",
  "Inseam":           "Below Waist",
  "Blouse Length":    "Lengths",
  "Kameez Length":    "Lengths",
  "Salwar Length":    "Lengths",
  "Lehenga Length":   "Lengths",
  "Kurta Length":     "Lengths",
  "Blazer Length":    "Lengths",
  "Shirt Length":     "Lengths",
  "Dress Length":     "Lengths",
};

export const ZONE_ORDER = ["Above Waist", "Arms", "Below Waist", "Lengths"];
