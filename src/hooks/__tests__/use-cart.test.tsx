import { renderHook, act } from "@testing-library/react";
import { useCart } from "@/hooks/use-cart";
import type { Product, ProductVariant } from "@/lib/types";

const mockProduct = {
  id: "prod-1",
  sku: "SKU-001",
  name: "Taladro Industrial",
  slug: "taladro-industrial",
  base_price: 189.99,
  cost_price: 100,
  effective_price: 179.99,
  stock_quantity: 50,
  low_stock_threshold: 5,
  allow_backorder: false,
  moq: 1,
  moq_unit: "unidades",
  packaging_qty: 1,
  has_variants: false,
  variant_options: [],
  videos: [],
  documents: [],
  track_inventory: true,
  images: [],
  is_active: true,
  is_featured: false,
  visibility: "public",
  metadata: {},
  created_at: "",
  updated_at: "",
} satisfies Product & { effective_price: number };

describe("useCart", () => {
  beforeEach(() => {
    localStorage.removeItem("b2b_cart");
  });

  it("should start with empty cart", () => {
    const { result } = renderHook(() => useCart());
    expect(result.current.cartItems).toEqual([]);
    expect(result.current.isEmpty).toBe(true);
    expect(result.current.getItemCount()).toBe(0);
    expect(result.current.getSubtotal()).toBe(0);
  });

  it("should add product to cart", () => {
    const { result } = renderHook(() => useCart());

    act(() => {
      result.current.addToCart(mockProduct, 2);
    });

    expect(result.current.cartItems.length).toBe(1);
    expect(result.current.cartItems[0].quantity).toBe(2);
    expect(result.current.getItemCount()).toBe(2);
    expect(result.current.getSubtotal()).toBe(179.99 * 2);
  });

  it("should not add more than stock available", () => {
    const { result } = renderHook(() => useCart());

    act(() => {
      result.current.addToCart({ ...mockProduct, stock_quantity: 1 }, 5);
    });

    // Stock is 1, should not add
    expect(result.current.cartItems.length).toBe(0);
  });

  it("should validate stock for the selected variant", () => {
    const variant: ProductVariant = {
      id: "variant-1",
      product_id: mockProduct.id,
      sku: "SKU-001-A",
      name: "Small",
      attributes: {},
      base_price: 150,
      cost_price: 100,
      stock_quantity: 2,
      low_stock_threshold: 1,
      allow_backorder: false,
      images: [],
      is_active: true,
      sort_order: 0,
      metadata: {},
      created_at: "",
      updated_at: "",
    };
    const productWithVariant = { ...mockProduct, has_variants: true, variants: [variant] };
    const { result } = renderHook(() => useCart());

    act(() => {
      result.current.addToCart(productWithVariant, 3, "variant-1");
    });
    expect(result.current.cartItems).toHaveLength(0);

    act(() => {
      result.current.addToCart(productWithVariant, 2, "variant-1");
    });
    expect(result.current.getSubtotal()).toBe(300);
  });

  it("should update quantity", () => {
    const { result } = renderHook(() => useCart());

    act(() => {
      result.current.addToCart(mockProduct, 2);
    });

    act(() => {
      result.current.updateQuantity(mockProduct.id, undefined, 1);
    });

    expect(result.current.cartItems[0].quantity).toBe(3);
  });

  it("should remove item", () => {
    const { result } = renderHook(() => useCart());

    act(() => {
      result.current.addToCart(mockProduct, 2);
    });

    act(() => {
      result.current.removeItem(mockProduct.id, undefined);
    });

    expect(result.current.cartItems.length).toBe(0);
  });

  it("should clear cart", () => {
    const { result } = renderHook(() => useCart());

    act(() => {
      result.current.addToCart(mockProduct, 2);
    });

    act(() => {
      result.current.clearCart();
    });

    expect(result.current.cartItems.length).toBe(0);
    expect(localStorage.getItem("b2b_cart")).toBeNull();
  });

  it("should persist to localStorage", () => {
    const { result } = renderHook(() => useCart());

    act(() => {
      result.current.addToCart(mockProduct, 2);
    });

    const saved = localStorage.getItem("b2b_cart");
    expect(saved).not.toBeNull();
    expect(JSON.parse(saved!).length).toBe(1);
  });

  it("should load from localStorage", () => {
    localStorage.setItem(
      "b2b_cart",
      JSON.stringify([{ product: mockProduct, quantity: 3 }])
    );

    const { result } = renderHook(() => useCart());
    expect(result.current.isLoaded).toBe(true);
    expect(result.current.cartItems[0].quantity).toBe(3);
  });
});
