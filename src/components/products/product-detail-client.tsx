"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ShoppingCart, Package, AlertTriangle, Eye, Minus, Plus, Share2, Download, Truck, Shield, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { Product, ProductVariant } from "@/lib/types";
import { useCart } from "@/hooks/use-cart";

interface ProductDetailClientProps {
  product: Product & { effective_price?: number; category?: { name: string } };
  company: { id: string; name: string; trade_name?: string } | null;
  user: { id: string; email: string } | null;
}

export function ProductDetailClient({ product, company, user }: ProductDetailClientProps) {
  const router = useRouter();
  const { addToCart } = useCart();
  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(Math.max(product.moq, 1));
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null);
  const [showPrice, setShowPrice] = useState(!!company || product.visibility === "public");

  const effectivePrice =
    selectedVariant?.base_price ?? product.effective_price ?? product.base_price;
  const images = product.images?.length ? product.images : [{ url: "", alt: product.name }];
  const hasVariants = product.has_variants && product.variants && product.variants.length > 0;

  const handleQuantityChange = (delta: number) => {
    const newQty = quantity + delta;
    const minQty = product.moq || 1;
    const hasStockCap =
      product.track_inventory && !(selectedVariant?.allow_backorder ?? product.allow_backorder);
    const maxQty = hasStockCap
      ? (selectedVariant?.stock_quantity ?? product.stock_quantity ?? 0)
      : undefined;
    if (newQty >= minQty && (maxQty === undefined || newQty <= maxQty)) {
      setQuantity(newQty);
    }
  };

  const handleAddToCart = () => {
    addToCart(
      { ...product, effective_price: effectivePrice },
      quantity,
      selectedVariant?.id
    );
  };

  const handleRequestQuote = () => {
    if (!user) {
      router.push(`/auth/login?redirect=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    const query = new URLSearchParams({
      productId: product.id,
      quantity: String(quantity),
    });
    if (selectedVariant) query.set("variantId", selectedVariant.id);
    router.push(`/rfqs/new?${query.toString()}`);
  };

  const selectedStock = selectedVariant?.stock_quantity ?? product.stock_quantity ?? 0;
  const isOutOfStock = selectedStock <= 0 && product.track_inventory &&
    !(selectedVariant?.allow_backorder ?? product.allow_backorder);
  const isLowStock = (selectedVariant?.stock_quantity ?? product.stock_quantity ?? 0) <= 
    product.low_stock_threshold &&
    (selectedVariant?.stock_quantity ?? product.stock_quantity ?? 0) > 0 &&
    product.track_inventory;

  return (
    <div className="container mx-auto py-8 px-4">
      {/* Breadcrumb */}
      <nav className="mb-6 text-sm text-muted-foreground" aria-label="Breadcrumb">
        <ol className="flex items-center gap-2">
          <li><a href="/catalog" className="hover:underline">Catálogo</a></li>
          <li className="mx-2">/</li>
          {product.category && (
            <>
              <li><a href={`/catalog?category=${product.category?.name}`} className="hover:underline">{product.category.name}</a></li>
              <li className="mx-2">/</li>
            </>
          )}
          <li className="font-medium" aria-current="page">{product.name}</li>
        </ol>
      </nav>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Product Images */}
        <div className="space-y-4">
          <div className="aspect-square rounded-lg bg-muted overflow-hidden relative">
            {images[selectedImage]?.url ? (
              <img
                src={images[selectedImage].url}
                alt={images[selectedImage].alt || product.name}
                className="object-cover w-full h-full"
              />
            ) : (
              <Package className="h-24 w-24 text-muted-foreground/50 mx-auto my-auto" />
            )}
            {isOutOfStock && (
              <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                <Badge variant="destructive" className="text-lg px-4 py-2">Producto Agotado</Badge>
              </div>
            )}
            {isLowStock && !isOutOfStock && (
              <div className="absolute top-4 right-4">
                <Badge variant="warning"><AlertTriangle className="mr-1 h-3 w-3" />Stock Bajo</Badge>
              </div>
            )}
          </div>
          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-2">
              {images.map((image, index) => (
                <button
                  key={index}
                  onClick={() => setSelectedImage(index)}
                  className={`relative h-20 w-20 flex-shrink-0 rounded-lg overflow-hidden border-2 transition-colors ${
                    index === selectedImage ? "border-primary" : "border-transparent hover:border-muted-foreground/50"
                  }`}
                >
                  {image.url ? (
                    <img src={image.url} alt={image.alt || `${product.name} ${index + 1}`} className="object-cover w-full h-full" />
                  ) : (
                    <Package className="h-8 w-8 text-muted-foreground/50 mx-auto my-auto" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="space-y-6">
          <div>
            {product.category && (
              <Badge variant="secondary" className="mb-2">{product.category.name}</Badge>
            )}
            <h1 className="text-3xl font-bold tracking-tight mb-2">{product.name}</h1>
            <p className="text-muted-foreground text-sm">SKU: {product.sku} {product.moq > 1 && `· MOQ: ${product.moq} ${product.moq_unit}`}</p>
          </div>

          <Separator />

          {/* Price & Availability */}
          <div className="space-y-4">
            <div className="flex items-baseline gap-4 flex-wrap">
              {showPrice ? (
                <>
                  <span className="text-3xl font-bold">{formatCurrency(effectivePrice)}</span>
                  {product.compare_at_price && effectivePrice < product.compare_at_price && (
                    <span className="text-xl text-muted-foreground line-through">{formatCurrency(product.compare_at_price)}</span>
                  )}
                  {product.compare_at_price && effectivePrice < product.compare_at_price && (
                    <Badge variant="success">Ahorra {Math.round(((product.compare_at_price - effectivePrice) / product.compare_at_price) * 100)}%</Badge>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-3">
                  <span className="text-3xl font-bold text-muted-foreground">Inicia sesión para ver precios</span>
                  <Button variant="outline" onClick={() => setShowPrice(true)}>Ver Precio</Button>
                </div>
              )}
            </div>

            <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
              {product.track_inventory && (
                <>
                  {isOutOfStock ? (
                    <Badge variant="destructive"><AlertTriangle className="mr-1 h-3 w-3" />Agotado</Badge>
                  ) : isLowStock ? (
                    <Badge variant="warning"><AlertTriangle className="mr-1 h-3 w-3" />Quedan {product.stock_quantity} unidades</Badge>
                  ) : (
                    <Badge variant="success"><Package className="mr-1 h-3 w-3" />En Stock: {formatNumber(product.stock_quantity)}</Badge>
                  )}
                </>
              )}
              <span>Empaque: {product.packaging_qty} unidades por {product.moq_unit}</span>
              {product.weight && <span>Peso: {product.weight} kg</span>}
            </div>
          </div>

          <Separator />

          {/* Quantity Selector & Actions */}
          {showPrice && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <Label htmlFor="quantity" className="text-sm font-medium">Cantidad</Label>
                <div className="flex items-center border rounded-md">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleQuantityChange(-1)}
                    disabled={quantity <= (product.moq || 1)}
                    aria-label="Disminuir cantidad"
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    id="quantity"
                    type="number"
                    value={quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      const min = product.moq || 1;
                      const max = selectedVariant?.stock_quantity ?? product.stock_quantity ?? 999;
                      if (!isNaN(val) && val >= min && val <= max) setQuantity(val);
                    }}
                    className="w-20 text-center border-none focus:ring-0 bg-transparent"
                    min={product.moq || 1}
                    max={selectedVariant?.stock_quantity ?? product.stock_quantity ?? 999}
                  />
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => handleQuantityChange(1)}
                    disabled={product.track_inventory && !(selectedVariant?.allow_backorder ?? product.allow_backorder) && quantity >= (selectedVariant?.stock_quantity ?? product.stock_quantity)}
                    aria-label="Aumentar cantidad"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button className="flex-1 sm:flex-none" size="lg" onClick={handleAddToCart} disabled={isOutOfStock || !product.is_active}>
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  Agregar al Carrito
                </Button>
                <Button variant="outline" className="flex-1 sm:flex-none" size="lg" onClick={handleRequestQuote}>
                  <FileText className="mr-2 h-4 w-4" />
                  Solicitar Cotización
                </Button>
              </div>

              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <Button variant="ghost" size="sm"><Share2 className="mr-1 h-4 w-4" /> Compartir</Button>
                <Button variant="ghost" size="sm"><Download className="mr-1 h-4 w-4" /> Ficha Técnica</Button>
              </div>
            </div>
          )}

          {/* Variant Selector */}
          {hasVariants && product.variants && product.variants.length > 0 && (
            <div className="space-y-4">
              <h3 className="text-lg font-medium">Variantes Disponibles</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {product.variants.map((variant) => {
                  const variantPrice = product.effective_price ?? variant.base_price;
                  const variantOutOfStock = product.track_inventory && !variant.allow_backorder && variant.stock_quantity <= 0;
                  const variantLowStock = product.track_inventory && variant.stock_quantity <= product.low_stock_threshold && variant.stock_quantity > 0;
                  return (
                    <Card
                      key={variant.id}
                      className={`relative cursor-pointer transition-all ${selectedVariant?.id === variant.id ? "ring-2 ring-primary" : ""} ${variantOutOfStock ? "opacity-50" : ""}`}
                      onClick={() => setSelectedVariant(selectedVariant?.id === variant.id ? null : variant)}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div>
                            <p className="font-medium">{variant.name}</p>
                            <p className="text-sm text-muted-foreground">{Object.entries(variant.attributes).map(([k, v]) => `${k}: ${v}`).join(", ")}</p>
                            <p className="text-sm text-muted-foreground mt-1">SKU: {variant.sku}</p>
                          </div>
                          <div className="text-right">
                            {showPrice && <p className="text-lg font-bold">{formatCurrency(variantPrice)}</p>}
                            {variantOutOfStock && <Badge variant="destructive">Agotado</Badge>}
                            {variantLowStock && !variantOutOfStock && <Badge variant="warning">Stock Bajo</Badge>}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* Product Tabs */}
          <Tabs defaultValue="description" className="mt-8">
            <TabsList>
              <TabsTrigger value="description">Descripción</TabsTrigger>
              <TabsTrigger value="specs">Especificaciones</TabsTrigger>
              {product.documents && product.documents.length > 0 && <TabsTrigger value="docs">Documentos</TabsTrigger>}
            </TabsList>

            <TabsContent value="description" className="mt-4 prose max-w-none">
              <div className="whitespace-pre-wrap">{product.description || "Sin descripción disponible"}</div>
            </TabsContent>

            <TabsContent value="specs" className="mt-4">
              <dl className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><dt className="text-sm text-muted-foreground">SKU</dt><dd className="font-medium">{product.sku}</dd></div>
                <div><dt className="text-sm text-muted-foreground">Categoría</dt><dd className="font-medium">{product.category?.name}</dd></div>
                <div><dt className="text-sm text-muted-foreground">MOQ</dt><dd className="font-medium">{product.moq} {product.moq_unit}</dd></div>
                <div><dt className="text-sm text-muted-foreground">Empaque</dt><dd className="font-medium">{product.packaging_qty} por {product.moq_unit}</dd></div>
                {product.weight && <div><dt className="text-sm text-muted-foreground">Peso</dt><dd className="font-medium">{product.weight} kg</dd></div>}
                {product.dimensions && (
                  <div><dt className="text-sm text-muted-foreground">Dimensiones</dt>
                    <dd className="font-medium">{product.dimensions.length} x {product.dimensions.width} x {product.dimensions.height} cm</dd>
                  </div>
                )}
                <div><dt className="text-sm text-muted-foreground">Rastreo de Inventario</dt><dd className="font-medium">{product.track_inventory ? "Sí" : "No"}</dd></div>
                {product.track_inventory && <div><dt className="text-sm text-muted-foreground">Stock Actual</dt><dd className="font-medium">{formatNumber(product.stock_quantity)}</dd></div>}
              </dl>
            </TabsContent>

            {product.documents && product.documents.length > 0 && (
              <TabsContent value="docs" className="mt-4">
                <div className="space-y-2">
                  {product.documents.map((doc, i) => (
                    <a key={i} href={doc} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-primary hover:underline">
                      <Download className="h-4 w-4" />
                      <span>Documento {i + 1}</span>
                    </a>
                  ))}
                </div>
              </TabsContent>
            )}
          </Tabs>
        </div>
      </div>

      {/* Trust Badges */}
      <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
        <div className="p-4 rounded-lg border">
          <Truck className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
          <p className="font-medium">Envío Rápido</p>
          <p className="text-sm text-muted-foreground">24-48h en península</p>
        </div>
        <div className="p-4 rounded-lg border">
          <Shield className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
          <p className="font-medium">Garantía de Calidad</p>
          <p className="text-sm text-muted-foreground">Productos certificados</p>
        </div>
        <div className="p-4 rounded-lg border">
          <Package className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
          <p className="font-medium">Embalaje Seguro</p>
          <p className="text-sm text-muted-foreground">Protección garantizada</p>
        </div>
        <div className="p-4 rounded-lg border">
          <Eye className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
          <p className="font-medium">Soporte Técnico</p>
          <p className="text-sm text-muted-foreground">Asesoramiento experto</p>
        </div>
      </div>
    </div>
  );
}