import { useState, useRef, useCallback } from "react";
import { useListInventory, useCreateInventoryItem, useUpdateInventoryItem, useCreateInventoryTransaction, useListProducts, useCreateProduct, useBulkCreateInventoryItems } from "@workspace/api-client-react";
import type { InventoryItem, Product, InventoryItemInput } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Package, AlertTriangle, ArrowUpDown, ShoppingBag, Upload, Download, CheckCircle2, XCircle, FileSpreadsheet } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListInventoryQueryKey, getListProductsQueryKey } from "@workspace/api-client-react";

const ITEM_TYPES = ["fabric", "thread", "button", "zipper", "lace", "lining", "interfacing", "accessory", "other"];
const UNITS = ["meters", "yards", "pieces", "rolls", "kgs", "grams", "packets", "dozens"];

const CSV_TEMPLATE = `name,type,unit,quantity,reorderLevel,costPerUnit,supplier
Silk fabric,fabric,meters,50,10,450,Ravi Textiles
Cotton thread,thread,rolls,200,30,12,Singh Traders
Pearl buttons,button,pieces,500,100,2,`;

interface ParsedRow {
  name: string;
  type: string;
  unit: string;
  quantity: number;
  reorderLevel?: number;
  costPerUnit?: number;
  supplier?: string;
  _errors: string[];
  _rowNum: number;
}

function parseCsv(text: string): ParsedRow[] {
  const lines = text.trim().split("\n").filter(l => l.trim());
  if (lines.length < 2) return [];
  const header = lines[0].toLowerCase().split(",").map(h => h.trim());
  const col = (name: string) => header.indexOf(name);

  return lines.slice(1).map((line, i) => {
    const vals = line.split(",").map(v => v.trim());
    const get = (name: string) => vals[col(name)] ?? "";
    const errors: string[] = [];
    const name = get("name");
    const type = get("type");
    const unit = get("unit");
    const qtyStr = get("quantity");
    const qty = parseFloat(qtyStr);

    if (!name) errors.push("name required");
    if (!type) errors.push("type required");
    if (!unit) errors.push("unit required");
    if (!qtyStr || isNaN(qty)) errors.push("quantity must be a number");

    return {
      name, type, unit,
      quantity: isNaN(qty) ? 0 : qty,
      reorderLevel: get("reorderlevel") ? parseFloat(get("reorderlevel")) : undefined,
      costPerUnit: get("costperunit") ? parseFloat(get("costperunit")) : undefined,
      supplier: get("supplier") || undefined,
      _errors: errors,
      _rowNum: i + 2,
    };
  });
}

function downloadTemplate() {
  const blob = new Blob([CSV_TEMPLATE], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "inventory_template.csv"; a.click();
  URL.revokeObjectURL(url);
}

function BulkUploadModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { mutate: bulkCreate, isPending } = useBulkCreateInventoryItems();
  const fileRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<ParsedRow[]>([]);
  const [step, setStep] = useState<"upload" | "preview" | "done">("upload");
  const [result, setResult] = useState<{ inserted: number } | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [parseError, setParseError] = useState("");

  const handleClose = () => {
    setRows([]); setStep("upload"); setResult(null); setParseError(""); onClose();
  };

  const loadFile = (file: File) => {
    setParseError("");
    if (!file.name.endsWith(".csv") && file.type !== "text/csv") {
      setParseError("Please upload a .csv file"); return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const parsed = parseCsv(text);
      if (parsed.length === 0) { setParseError("No data rows found. Check the file format."); return; }
      setRows(parsed);
      setStep("preview");
    };
    reader.readAsText(file);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) loadFile(file);
  }, []);

  const validRows = rows.filter(r => r._errors.length === 0);
  const errorRows = rows.filter(r => r._errors.length > 0);

  const handleUpload = () => {
    if (validRows.length === 0) return;
    const items: InventoryItemInput[] = validRows.map(r => ({
      name: r.name, type: r.type, unit: r.unit, quantity: r.quantity,
      reorderLevel: r.reorderLevel, costPerUnit: r.costPerUnit, supplier: r.supplier,
    }));
    bulkCreate(
      { data: items } as Parameters<typeof bulkCreate>[0],
      {
        onSuccess: (res) => {
          qc.invalidateQueries({ queryKey: getListInventoryQueryKey() });
          setResult({ inserted: res.inserted });
          setStep("done");
        },
      }
    );
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[680px] overflow-hidden flex flex-col max-h-[90vh]">

        {/* Header */}
        <div className="bg-[#1C2B4A] px-6 py-4 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <FileSpreadsheet size={18} className="text-[#C8963E]" />
            <div>
              <p className="text-[16px] font-bold text-white">Bulk Upload — Raw Materials</p>
              <p className="text-[11px] text-white/50 mt-0.5">Import many items at once from a CSV file</p>
            </div>
          </div>
          <button onClick={handleClose} className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors text-white">
            <XCircle size={15} />
          </button>
        </div>

        {/* Step: Upload */}
        {step === "upload" && (
          <div className="p-6 flex flex-col gap-5">
            {/* Template download */}
            <div className="flex items-center justify-between bg-[#F8F6F3] rounded-xl px-4 py-3">
              <div>
                <p className="text-[13px] font-semibold text-[#1C2B4A]">1. Download the template</p>
                <p className="text-[11px] text-gray-400 mt-0.5">Columns: name, type, unit, quantity, reorderLevel, costPerUnit, supplier</p>
              </div>
              <button
                onClick={downloadTemplate}
                className="flex items-center gap-1.5 px-3 py-2 bg-white border border-gray-200 rounded-lg text-[12px] font-semibold text-[#1C2B4A] hover:bg-gray-50 transition-colors shadow-sm"
              >
                <Download size={13} /> Template CSV
              </button>
            </div>

            {/* Drop zone */}
            <div>
              <p className="text-[13px] font-semibold text-[#1C2B4A] mb-2">2. Upload your filled CSV</p>
              <div
                className={`border-2 border-dashed rounded-xl p-10 text-center transition-colors cursor-pointer ${dragOver ? "border-[#C8963E] bg-[#C8963E]/5" : "border-gray-200 hover:border-[#C8963E]/50"}`}
                onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
              >
                <Upload size={28} className="text-gray-300 mx-auto mb-3" />
                <p className="text-[14px] font-semibold text-gray-500">Drop CSV here or click to browse</p>
                <p className="text-[11px] text-gray-400 mt-1">.csv files only</p>
                <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden"
                  onChange={e => { const f = e.target.files?.[0]; if (f) loadFile(f); }} />
              </div>
              {parseError && (
                <p className="mt-2 text-[12px] text-red-500 flex items-center gap-1"><XCircle size={12} /> {parseError}</p>
              )}
            </div>
          </div>
        )}

        {/* Step: Preview */}
        {step === "preview" && (
          <div className="flex flex-col flex-1 min-h-0">
            {/* Summary bar */}
            <div className="flex items-center gap-4 px-6 py-3 border-b border-gray-100 bg-gray-50 shrink-0">
              <span className="flex items-center gap-1.5 text-[12px] font-semibold text-green-700">
                <CheckCircle2 size={14} className="text-green-500" /> {validRows.length} valid
              </span>
              {errorRows.length > 0 && (
                <span className="flex items-center gap-1.5 text-[12px] font-semibold text-red-600">
                  <XCircle size={14} className="text-red-400" /> {errorRows.length} with errors (will be skipped)
                </span>
              )}
              <button onClick={() => setStep("upload")} className="ml-auto text-[11px] text-gray-400 hover:text-gray-600 underline">
                Upload different file
              </button>
            </div>

            {/* Table */}
            <div className="overflow-auto flex-1 px-6 py-4">
              <table className="w-full text-[12px] border-collapse">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-gray-400 border-b border-gray-100">
                    <th className="py-2 pr-3 font-semibold">#</th>
                    <th className="py-2 pr-3 font-semibold">Name</th>
                    <th className="py-2 pr-3 font-semibold">Type</th>
                    <th className="py-2 pr-3 font-semibold">Unit</th>
                    <th className="py-2 pr-3 font-semibold text-right">Qty</th>
                    <th className="py-2 pr-3 font-semibold text-right">Reorder</th>
                    <th className="py-2 pr-3 font-semibold text-right">Cost/unit</th>
                    <th className="py-2 font-semibold">Supplier</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(r => (
                    <tr key={r._rowNum} className={`border-b border-gray-50 ${r._errors.length > 0 ? "bg-red-50" : ""}`}>
                      <td className="py-2 pr-3 text-gray-400">{r._rowNum}</td>
                      <td className="py-2 pr-3 font-medium text-[#1C2B4A] max-w-[120px] truncate">{r.name || <span className="text-red-400 italic">missing</span>}</td>
                      <td className="py-2 pr-3 text-gray-600 capitalize">{r.type || <span className="text-red-400 italic">missing</span>}</td>
                      <td className="py-2 pr-3 text-gray-600">{r.unit || <span className="text-red-400 italic">missing</span>}</td>
                      <td className="py-2 pr-3 text-right font-mono">{r.quantity}</td>
                      <td className="py-2 pr-3 text-right font-mono text-gray-400">{r.reorderLevel ?? "—"}</td>
                      <td className="py-2 pr-3 text-right font-mono text-gray-400">{r.costPerUnit != null ? `₹${r.costPerUnit}` : "—"}</td>
                      <td className="py-2 text-gray-400 max-w-[100px] truncate">{r.supplier ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="flex items-center gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button
                className="bg-[#1C2B4A] hover:bg-[#243659] text-white ml-auto gap-2"
                onClick={handleUpload}
                disabled={isPending || validRows.length === 0}
              >
                {isPending
                  ? <><Upload size={14} className="animate-bounce" /> Uploading…</>
                  : <><Upload size={14} /> Import {validRows.length} item{validRows.length !== 1 ? "s" : ""}</>
                }
              </Button>
            </div>
          </div>
        )}

        {/* Step: Done */}
        {step === "done" && (
          <div className="flex flex-col items-center justify-center p-12 text-center gap-4">
            <div className="w-16 h-16 rounded-full bg-green-50 flex items-center justify-center">
              <CheckCircle2 size={32} className="text-green-500" />
            </div>
            <div>
              <p className="text-[20px] font-black text-[#1C2B4A]">{result?.inserted} items added!</p>
              <p className="text-[13px] text-gray-400 mt-1">Your inventory has been updated successfully.</p>
            </div>
            <Button className="bg-[#1C2B4A] hover:bg-[#243659] text-white mt-2" onClick={handleClose}>
              Done
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

function InventoryItemRow({ item, onTransaction }: { item: InventoryItem; onTransaction: (item: InventoryItem) => void }) {
  const isLow = item.reorderLevel != null && item.quantity <= item.reorderLevel;

  return (
    <div className={`flex items-center justify-between p-3.5 rounded-lg border transition-colors ${isLow ? "border-amber-200 bg-amber-50" : "border-card-border bg-card"}`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-foreground">{item.name}</p>
          {isLow && <AlertTriangle size={13} className="text-amber-500 shrink-0" />}
        </div>
        <div className="flex items-center gap-3 mt-0.5 text-xs text-muted-foreground">
          <span className="capitalize">{item.type}</span>
          {item.supplier && <span>· {item.supplier}</span>}
          {item.costPerUnit != null && <span>· ₹{item.costPerUnit}/{item.unit}</span>}
        </div>
      </div>
      <div className="text-right mr-3">
        <p className={`text-sm font-semibold ${isLow ? "text-amber-700" : "text-foreground"}`}>
          {item.quantity} {item.unit}
        </p>
        {item.reorderLevel != null && (
          <p className="text-xs text-muted-foreground">Min: {item.reorderLevel}</p>
        )}
      </div>
      <Button variant="outline" size="sm" onClick={() => onTransaction(item)} className="gap-1 shrink-0">
        <ArrowUpDown size={12} /> Adjust
      </Button>
    </div>
  );
}

function ProductRow({ product }: { product: Product }) {
  const isLow = product.reorderLevel != null && product.stockQuantity <= product.reorderLevel;

  return (
    <div className={`flex items-center justify-between p-3.5 rounded-lg border ${isLow ? "border-amber-200 bg-amber-50" : "border-card-border bg-card"}`}>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="text-sm font-medium text-foreground">{product.name}</p>
          {isLow && <AlertTriangle size={13} className="text-amber-500 shrink-0" />}
        </div>
        <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
          <span>{product.sku}</span>
          <span>·</span>
          <span className="capitalize">{product.category}</span>
          {product.brand && <><span>·</span><span>{product.brand}</span></>}
        </div>
      </div>
      <div className="text-right mr-3">
        <p className="text-sm font-semibold">₹{product.sellingPrice.toLocaleString()}</p>
        <p className={`text-xs ${isLow ? "text-amber-700 font-medium" : "text-muted-foreground"}`}>
          {product.stockQuantity} in stock
        </p>
      </div>
    </div>
  );
}

export default function InventoryPage() {
  const qc = useQueryClient();
  const [typeFilter, setTypeFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [transactionItem, setTransactionItem] = useState<InventoryItem | null>(null);
  const [showNewItem, setShowNewItem] = useState(false);
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);

  const { data: inventory, isLoading: loadingInv } = useListInventory({ type: typeFilter || undefined, lowStock: lowStockOnly || undefined });
  const { data: products, isLoading: loadingProducts } = useListProducts({ limit: 200 });

  const { mutate: createItem, isPending: creatingItem } = useCreateInventoryItem();
  const { mutate: createTransaction, isPending: creatingTxn } = useCreateInventoryTransaction();
  const { mutate: createProduct, isPending: creatingProduct } = useCreateProduct();

  const [newItem, setNewItem] = useState({ name: "", type: "fabric", unit: "meters", quantity: "", reorderLevel: "", costPerUnit: "", supplier: "" });
  const [txn, setTxn] = useState({ transactionType: "in", quantity: "", notes: "" });
  const [newProduct, setNewProduct] = useState({ name: "", category: "", sku: "", brand: "", color: "", size: "", mrp: "", sellingPrice: "", stockQuantity: "", reorderLevel: "" });

  const lowCount = (inventory ?? []).filter(i => i.reorderLevel != null && i.quantity <= i.reorderLevel).length;

  const handleCreateItem = () => {
    if (!newItem.name || !newItem.quantity) return;
    createItem(
      {
        data: {
          name: newItem.name,
          type: newItem.type,
          unit: newItem.unit,
          quantity: parseFloat(newItem.quantity),
          reorderLevel: newItem.reorderLevel ? parseFloat(newItem.reorderLevel) : undefined,
          costPerUnit: newItem.costPerUnit ? parseFloat(newItem.costPerUnit) : undefined,
          supplier: newItem.supplier || undefined,
        },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListInventoryQueryKey() });
          setShowNewItem(false);
          setNewItem({ name: "", type: "fabric", unit: "meters", quantity: "", reorderLevel: "", costPerUnit: "", supplier: "" });
        },
      }
    );
  };

  const handleTransaction = () => {
    if (!transactionItem || !txn.quantity) return;
    createTransaction(
      {
        data: {
          inventoryItemId: transactionItem.id,
          transactionType: txn.transactionType,
          quantity: parseFloat(txn.quantity),
          notes: txn.notes || undefined,
        },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListInventoryQueryKey() });
          setTransactionItem(null);
          setTxn({ transactionType: "in", quantity: "", notes: "" });
        },
      }
    );
  };

  const handleCreateProduct = () => {
    if (!newProduct.name || !newProduct.category || !newProduct.sku || !newProduct.sellingPrice) return;
    createProduct(
      {
        data: {
          name: newProduct.name,
          category: newProduct.category,
          sku: newProduct.sku,
          brand: newProduct.brand || undefined,
          color: newProduct.color || undefined,
          size: newProduct.size || undefined,
          mrp: parseFloat(newProduct.mrp) || parseFloat(newProduct.sellingPrice),
          sellingPrice: parseFloat(newProduct.sellingPrice),
          stockQuantity: parseInt(newProduct.stockQuantity) || 0,
          reorderLevel: newProduct.reorderLevel ? parseInt(newProduct.reorderLevel) : undefined,
        },
      },
      {
        onSuccess: () => {
          qc.invalidateQueries({ queryKey: getListProductsQueryKey() });
          setShowNewProduct(false);
          setNewProduct({ name: "", category: "", sku: "", brand: "", color: "", size: "", mrp: "", sellingPrice: "", stockQuantity: "", reorderLevel: "" });
        },
      }
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Inventory</h1>
          <p className="text-muted-foreground text-sm mt-0.5">
            {(inventory ?? []).length} raw materials · {products?.total ?? 0} ready-made products
            {lowCount > 0 && <span className="ml-2 text-amber-600 font-medium">· {lowCount} low stock</span>}
          </p>
        </div>
      </div>

      <Tabs defaultValue="materials">
        <TabsList className="mb-4">
          <TabsTrigger value="materials">Raw Materials</TabsTrigger>
          <TabsTrigger value="products">Ready-made Products</TabsTrigger>
        </TabsList>

        <TabsContent value="materials">
          <div className="flex items-center gap-3 mb-4 flex-wrap">
            <Select value={typeFilter || "all"} onValueChange={v => setTypeFilter(v === "all" ? "" : v)}>
              <SelectTrigger className="w-40"><SelectValue placeholder="All types" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {ITEM_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
              </SelectContent>
            </Select>
            <button
              onClick={() => setLowStockOnly(p => !p)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${lowStockOnly ? "bg-amber-100 text-amber-700" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
            >
              <AlertTriangle size={12} /> Low stock only
            </button>
            <div className="flex-1" />
            <Button variant="outline" onClick={() => setShowBulkUpload(true)} className="gap-2">
              <Upload size={15} /> Bulk Upload
            </Button>
            <Button onClick={() => setShowNewItem(true)} className="gap-2">
              <Plus size={16} /> Add Material
            </Button>
          </div>

          {loadingInv ? <p className="text-sm text-muted-foreground">Loading…</p> :
            (inventory ?? []).length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
                <Package size={32} className="opacity-30" />
                <p className="text-sm">No materials yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {(inventory ?? []).map(item => (
                  <InventoryItemRow key={item.id} item={item} onTransaction={setTransactionItem} />
                ))}
              </div>
            )
          }
        </TabsContent>

        <TabsContent value="products">
          <div className="flex justify-end mb-4">
            <Button onClick={() => setShowNewProduct(true)} className="gap-2">
              <Plus size={16} /> Add Product
            </Button>
          </div>

          {loadingProducts ? <p className="text-sm text-muted-foreground">Loading…</p> :
            (products?.data ?? []).length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-2">
                <ShoppingBag size={32} className="opacity-30" />
                <p className="text-sm">No products yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {(products?.data ?? []).map(p => (
                  <ProductRow key={p.id} product={p} />
                ))}
              </div>
            )
          }
        </TabsContent>
      </Tabs>

      <BulkUploadModal open={showBulkUpload} onClose={() => setShowBulkUpload(false)} />

      {/* Inventory Transaction Dialog */}
      <Dialog open={!!transactionItem} onOpenChange={() => setTransactionItem(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Adjust Stock — {transactionItem?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="bg-muted rounded-lg px-3 py-2 text-sm">
              Current stock: <strong>{transactionItem?.quantity} {transactionItem?.unit}</strong>
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={txn.transactionType} onValueChange={v => setTxn(p => ({ ...p, transactionType: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="in">Stock In (received)</SelectItem>
                  <SelectItem value="out">Stock Out (used)</SelectItem>
                  <SelectItem value="adjustment">Adjustment</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Quantity ({transactionItem?.unit})</Label>
              <Input type="number" step="0.5" placeholder="0" value={txn.quantity} onChange={e => setTxn(p => ({ ...p, quantity: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={2} placeholder="Reason, source, etc." value={txn.notes} onChange={e => setTxn(p => ({ ...p, notes: e.target.value }))} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransactionItem(null)}>Cancel</Button>
            <Button onClick={handleTransaction} disabled={creatingTxn || !txn.quantity}>
              {creatingTxn ? "Saving…" : "Update Stock"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Material Dialog */}
      <Dialog open={showNewItem} onOpenChange={setShowNewItem}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add Raw Material</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input placeholder="Silk fabric" value={newItem.name} onChange={e => setNewItem(p => ({ ...p, name: e.target.value }))} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Select value={newItem.type} onValueChange={v => setNewItem(p => ({ ...p, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{ITEM_TYPES.map(t => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Unit</Label>
                <Select value={newItem.unit} onValueChange={v => setNewItem(p => ({ ...p, unit: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Opening stock *</Label>
                <Input type="number" placeholder="0" value={newItem.quantity} onChange={e => setNewItem(p => ({ ...p, quantity: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Reorder level</Label>
                <Input type="number" placeholder="Optional" value={newItem.reorderLevel} onChange={e => setNewItem(p => ({ ...p, reorderLevel: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Cost per unit (₹)</Label>
                <Input type="number" placeholder="0" value={newItem.costPerUnit} onChange={e => setNewItem(p => ({ ...p, costPerUnit: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Supplier</Label>
                <Input placeholder="Supplier name" value={newItem.supplier} onChange={e => setNewItem(p => ({ ...p, supplier: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewItem(false)}>Cancel</Button>
            <Button onClick={handleCreateItem} disabled={creatingItem || !newItem.name || !newItem.quantity}>
              {creatingItem ? "Adding…" : "Add Material"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New Product Dialog */}
      <Dialog open={showNewProduct} onOpenChange={setShowNewProduct}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Add Ready-made Product</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Product name *</Label>
                <Input placeholder="Ready-made Kurta" value={newProduct.name} onChange={e => setNewProduct(p => ({ ...p, name: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Category *</Label>
                <Input placeholder="Kurta, Blouse, etc." value={newProduct.category} onChange={e => setNewProduct(p => ({ ...p, category: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>SKU *</Label>
                <Input placeholder="KRT-001" value={newProduct.sku} onChange={e => setNewProduct(p => ({ ...p, sku: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Brand</Label>
                <Input placeholder="Brand" value={newProduct.brand} onChange={e => setNewProduct(p => ({ ...p, brand: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Size</Label>
                <Input placeholder="S, M, L, XL…" value={newProduct.size} onChange={e => setNewProduct(p => ({ ...p, size: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>MRP (₹)</Label>
                <Input type="number" placeholder="0" value={newProduct.mrp} onChange={e => setNewProduct(p => ({ ...p, mrp: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Selling price (₹) *</Label>
                <Input type="number" placeholder="0" value={newProduct.sellingPrice} onChange={e => setNewProduct(p => ({ ...p, sellingPrice: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Stock quantity</Label>
                <Input type="number" placeholder="0" value={newProduct.stockQuantity} onChange={e => setNewProduct(p => ({ ...p, stockQuantity: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Reorder level</Label>
                <Input type="number" placeholder="Optional" value={newProduct.reorderLevel} onChange={e => setNewProduct(p => ({ ...p, reorderLevel: e.target.value }))} />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewProduct(false)}>Cancel</Button>
            <Button onClick={handleCreateProduct} disabled={creatingProduct || !newProduct.name || !newProduct.sellingPrice}>
              {creatingProduct ? "Adding…" : "Add Product"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
