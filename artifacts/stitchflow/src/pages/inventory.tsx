import { useState } from "react";
import { useListInventory, useCreateInventoryItem, useUpdateInventoryItem, useCreateInventoryTransaction, useListProducts, useCreateProduct } from "@workspace/api-client-react";
import type { InventoryItem, Product } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Package, AlertTriangle, ArrowUpDown, ShoppingBag } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListInventoryQueryKey, getListProductsQueryKey } from "@workspace/api-client-react";

const ITEM_TYPES = ["fabric", "thread", "button", "zipper", "lace", "lining", "interfacing", "accessory", "other"];
const UNITS = ["meters", "yards", "pieces", "rolls", "kgs", "grams", "packets", "dozens"];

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
