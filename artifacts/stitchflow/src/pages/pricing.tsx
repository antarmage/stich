import { useState, useEffect } from "react";
import { useListPricingRules, useUpsertPricingRules } from "@workspace/api-client-react";
import type { PricingRuleInput } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListPricingRulesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tag, Save, Info, Scissors, Shirt } from "lucide-react";

const GARMENT_TYPES = ["Saree Blouse", "Lehenga", "Kurti", "Gown", "Shirt", "Other"];

const ORDER_TYPES = [
  { key: "stitching_only", label: "Stitching Only", desc: "Customer brings own fabric", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { key: "with_material",  label: "With Material",  desc: "Boutique provides fabric",   color: "bg-amber-50 text-amber-700 border-amber-200" },
];

type Grid = Record<string, Record<string, string>>;

function buildGrid(rules: Array<{ garmentType: string; orderType: string; basePrice: number }>): Grid {
  const g: Grid = {};
  for (const gt of GARMENT_TYPES) {
    g[gt] = {};
    for (const ot of ORDER_TYPES) {
      g[gt][ot.key] = "";
    }
  }
  for (const r of rules) {
    if (!g[r.garmentType]) g[r.garmentType] = {};
    g[r.garmentType][r.orderType] = r.basePrice > 0 ? String(r.basePrice) : "";
  }
  return g;
}

export default function PricingPage() {
  const qc = useQueryClient();
  const { data: rules, isLoading } = useListPricingRules();
  const { mutate: upsert, isPending } = useUpsertPricingRules();

  const [grid, setGrid] = useState<Grid>(() => buildGrid([]));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (rules) setGrid(buildGrid(rules));
  }, [rules]);

  const setCell = (gt: string, ot: string, val: string) =>
    setGrid(g => ({ ...g, [gt]: { ...g[gt], [ot]: val } }));

  const handleSave = () => {
    const items: PricingRuleInput[] = [];
    for (const gt of GARMENT_TYPES) {
      for (const ot of ORDER_TYPES) {
        const raw = grid[gt]?.[ot.key] ?? "";
        const price = parseFloat(raw);
        items.push({ garmentType: gt, orderType: ot.key, basePrice: isNaN(price) ? 0 : price });
      }
    }
    upsert(
      { data: items } as Parameters<typeof upsert>[0],
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListPricingRulesQueryKey() });
          setSaved(true);
          setTimeout(() => setSaved(false), 2500);
        },
      }
    );
  };

  return (
    <div className="flex flex-col gap-6 p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <div className="w-8 h-8 rounded-lg bg-[#1C2B4A] flex items-center justify-center">
              <Tag size={15} className="text-[#C8963E]" />
            </div>
            <h1 className="text-[22px] font-black text-[#1C2B4A]">Pricing Rate Card</h1>
          </div>
          <p className="text-[13px] text-gray-400">
            Set base prices per garment type. These auto-fill the total when creating an order.
          </p>
        </div>
        <Button
          onClick={handleSave}
          disabled={isPending}
          className="bg-[#1C2B4A] hover:bg-[#243659] text-white gap-2"
        >
          {saved ? <><Save size={14} className="text-green-400" /> Saved!</> : <><Save size={14} /> Save Rates</>}
        </Button>
      </div>

      {/* Info banner */}
      <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
        <Info size={15} className="text-blue-400 mt-0.5 shrink-0" />
        <div className="text-[12px] text-blue-700">
          <strong>Two order types:</strong>{" "}
          <span className="font-semibold">Stitching Only</span> — customer brings her own fabric, you charge only for labor.{" "}
          <span className="font-semibold">With Material</span> — your boutique provides the fabric, higher price applies.
        </div>
      </div>

      {/* Rate card table */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-[15px] text-[#1C2B4A]">Base Prices (₹)</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-sm text-gray-400">Loading…</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr>
                    <th className="text-left text-[11px] uppercase tracking-wider text-gray-400 font-semibold pb-3 pr-6 w-40">
                      Garment
                    </th>
                    {ORDER_TYPES.map(ot => (
                      <th key={ot.key} className="pb-3 px-2 text-center">
                        <div className={`inline-flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg border ${ot.color}`}>
                          <div className="flex items-center gap-1.5">
                            {ot.key === "stitching_only" ? <Scissors size={11} /> : <Shirt size={11} />}
                            <span className="text-[11px] font-bold uppercase tracking-wide">{ot.label}</span>
                          </div>
                          <span className="text-[10px] font-normal opacity-70">{ot.desc}</span>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {GARMENT_TYPES.map((gt, i) => (
                    <tr key={gt} className={i % 2 === 0 ? "bg-gray-50/50" : ""}>
                      <td className="py-3 pr-6 text-[13px] font-semibold text-[#1C2B4A]">{gt}</td>
                      {ORDER_TYPES.map(ot => (
                        <td key={ot.key} className="py-3 px-2">
                          <div className="relative flex items-center">
                            <span className="absolute left-3 text-[12px] text-gray-400 font-medium">₹</span>
                            <input
                              type="number"
                              min="0"
                              placeholder="0"
                              value={grid[gt]?.[ot.key] ?? ""}
                              onChange={e => setCell(gt, ot.key, e.target.value)}
                              className="w-full pl-7 pr-3 py-2 text-[13px] font-semibold text-[#1C2B4A] border border-gray-200 rounded-lg focus:outline-none focus:border-[#1C2B4A] bg-white text-right"
                            />
                          </div>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="flex items-center gap-6 text-[12px] text-gray-400">
        <span>Leave <strong>0</strong> or blank to show no suggested price for that combination.</span>
        <span className="ml-auto">Changes take effect immediately on new orders.</span>
      </div>
    </div>
  );
}
