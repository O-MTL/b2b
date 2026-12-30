"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { Product } from "@/lib/types";
import { toast } from "@/hooks/use-toast";

interface CartItem {
  product: Product & { effective_price?: number };
  quantity: number;
  variantId?: string;
}

const CART_STORAGE_KEY = "b2b_cart";
const EMPTY_CART = "[]";
const cartListeners = new Set<() => void>();

function getCartSnapshot(): string {
  if (typeof window === "undefined") return EMPTY_CART;
  try {
    return window.localStorage.getItem(CART_STORAGE_KEY) || EMPTY_CART;
  } catch (error) {
    console.error("Could not read the saved cart:", error);
    return EMPTY_CART;
  }
}

function subscribeToCart(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  cartListeners.add(listener);
  const handleStorageChange = (event: StorageEvent) => {
    if (event.key === CART_STORAGE_KEY || event.key === null) listener();
  };
  window.addEventListener("storage", handleStorageChange);
  return () => {
    cartListeners.delete(listener);
    window.removeEventListener("storage", handleStorageChange);
  };
}

function parseCart(snapshot: string): CartItem[] {
  try {
    const parsed: unknown = JSON.parse(snapshot);
    return Array.isArray(parsed) ? parsed as CartItem[] : [];
  } catch {
    return [];
  }
}

function updateCartItems(updater: (items: CartItem[]) => CartItem[]) {
  const updatedItems = updater(parseCart(getCartSnapshot()));
  try {
    if (updatedItems.length === 0) {
      window.localStorage.removeItem(CART_STORAGE_KEY);
    } else {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(updatedItems));
    }
  } catch (error) {
    console.error("Could not save the cart:", error);
    throw error;
  }
  cartListeners.forEach((listener) => listener());
}

function getServerCartSnapshot(): string {
  return EMPTY_CART;
}

function getStockLimit(product: Product, variantId?: string): number | undefined {
  if (!product.track_inventory) return undefined;
  const variant = product.variants?.find((option) => option.id === variantId);
  if (variant?.allow_backorder ?? product.allow_backorder) return undefined;
  return variant?.stock_quantity ?? product.stock_quantity;
}

export function useCart() {
  const cartSnapshot = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot
  );
  const cartItems = useMemo(() => parseCart(cartSnapshot), [cartSnapshot]);
  const isLoaded = typeof window !== "undefined";

  const addToCart = useCallback(
    (product: Product & { effective_price?: number }, quantity = 1, variantId?: string) => {
      updateCartItems((prev) => {
        const existingIndex = prev.findIndex(
          (item) => item.product.id === product.id && item.variantId === variantId
        );

        if (existingIndex >= 0) {
          const newQty = prev[existingIndex].quantity + quantity;
          const minQty = product.moq || 1;
          const maxQty = getStockLimit(product, variantId);

          if (newQty < minQty) {
            toast({
              title: "Cantidad mínima",
              description: `El mínimo es ${minQty} ${product.moq_unit}`,
              variant: "destructive",
            });
            return prev;
          }
          if (maxQty !== undefined && newQty > maxQty) {
            toast({
              title: "Stock insuficiente",
              description: `Solo hay ${maxQty} unidades disponibles`,
              variant: "destructive",
            });
            return prev;
          }

          const updated = [...prev];
          updated[existingIndex] = { ...updated[existingIndex], quantity: newQty };
          toast({
            title: "Carrito actualizado",
            description: `${product.name} - Cantidad: ${newQty}`,
          });
          return updated;
        }

        const minQty = product.moq || 1;
        const maxQty = getStockLimit(product, variantId);
        if (quantity < minQty) {
          toast({
            title: "Cantidad mínima",
            description: `El mínimo es ${minQty} ${product.moq_unit}`,
            variant: "destructive",
          });
          return prev;
        }
        if (maxQty !== undefined && quantity > maxQty) {
          toast({
            title: "Stock insuficiente",
            description: `Solo hay ${maxQty} unidades disponibles`,
            variant: "destructive",
          });
          return prev;
        }

        toast({
          title: "Agregado al carrito",
          description: `${product.name} (${quantity} ${product.moq_unit})`,
        });
        return [...prev, { product, quantity, variantId }];
      });
    },
    []
  );

  const updateQuantity = useCallback(
    (productId: string, variantId: string | undefined, delta: number) => {
      updateCartItems((prev) =>
        prev.map((item) => {
          if (item.product.id === productId && item.variantId === variantId) {
            const newQty = item.quantity + delta;
            const minQty = item.product.moq || 1;
            const maxQty = getStockLimit(item.product, variantId);
            if (newQty >= minQty && (maxQty === undefined || newQty <= maxQty)) {
              return { ...item, quantity: newQty };
            }
            if (newQty < minQty) {
              toast({
                title: "Cantidad mínima",
                description: `El mínimo es ${minQty} ${item.product.moq_unit}`,
                variant: "destructive",
              });
            }
            if (maxQty !== undefined && newQty > maxQty) {
              toast({
                title: "Stock insuficiente",
                description: `Solo hay ${maxQty} unidades disponibles`,
                variant: "destructive",
              });
            }
          }
          return item;
        })
      );
    },
    []
  );

  const setQuantity = useCallback(
    (productId: string, variantId: string | undefined, quantity: number) => {
      updateCartItems((prev) =>
        prev.map((item) => {
          if (item.product.id === productId && item.variantId === variantId) {
            const minQty = item.product.moq || 1;
            const maxQty = getStockLimit(item.product, variantId);
            if (quantity >= minQty && (maxQty === undefined || quantity <= maxQty)) {
              return { ...item, quantity };
            }
            if (quantity < minQty) {
              toast({
                title: "Cantidad mínima",
                description: `El mínimo es ${minQty} ${item.product.moq_unit}`,
                variant: "destructive",
              });
            }
            if (maxQty !== undefined && quantity > maxQty) {
              toast({
                title: "Stock insuficiente",
                description: `Solo hay ${maxQty} unidades disponibles`,
                variant: "destructive",
              });
            }
          }
          return item;
        })
      );
    },
    []
  );

  const removeItem = useCallback((productId: string, variantId: string | undefined) => {
    updateCartItems((prev) =>
      prev.filter((item) => !(item.product.id === productId && item.variantId === variantId))
    );
    toast({
      title: "Producto eliminado",
      description: "Se quitó del carrito",
    });
  }, []);

  const clearCart = useCallback(() => {
    updateCartItems(() => []);
    toast({
      title: "Carrito vaciado",
      description: "Se eliminaron todos los productos",
    });
  }, []);

  const addMultiple = useCallback(
    (items: Array<{ product: Product & { effective_price?: number }; quantity: number; variantId?: string }>) => {
      updateCartItems((prev) => {
        const newItems = [...prev];
        let addedCount = 0;

        for (const { product, quantity, variantId } of items) {
          const minQty = product.moq || 1;
          const maxQty = getStockLimit(product, variantId);
          if (quantity < minQty || (maxQty !== undefined && quantity > maxQty)) continue;

          const existingIndex = newItems.findIndex(
            (item) => item.product.id === product.id && item.variantId === variantId
          );

          if (existingIndex >= 0) {
            const newQty = newItems[existingIndex].quantity + quantity;
            if (maxQty === undefined || newQty <= maxQty) {
              newItems[existingIndex] = { ...newItems[existingIndex], quantity: newQty };
              addedCount++;
            }
          } else {
            newItems.push({ product, quantity, variantId });
            addedCount++;
          }
        }

        if (addedCount > 0) {
          toast({
            title: "Productos agregados",
            description: `${addedCount} productos añadidos al carrito`,
          });
        }

        return newItems;
      });
    },
    []
  );

  const getItemCount = useCallback(() => {
    return cartItems.reduce((sum, item) => sum + item.quantity, 0);
  }, [cartItems]);

  const getSubtotal = useCallback(() => {
    return cartItems.reduce((sum, item) => {
      const variant = item.product.variants?.find((option) => option.id === item.variantId);
      const price = variant?.base_price ?? item.product.effective_price ?? item.product.base_price;
      return sum + price * item.quantity;
    }, 0);
  }, [cartItems]);

  const isEmpty = cartItems.length === 0;

  return {
    cartItems,
    isLoaded,
    isEmpty,
    addToCart,
    updateQuantity,
    setQuantity,
    removeItem,
    clearCart,
    addMultiple,
    getItemCount,
    getSubtotal,
  };
}