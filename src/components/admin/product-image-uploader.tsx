"use client";

import { useRef, useState } from "react";
import { ImagePlus, Loader2, Star, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import type { ProductImage } from "@/lib/types";

interface ProductImageUploaderProps {
  images: ProductImage[];
  productName?: string;
  onChange: (images: ProductImage[]) => void;
}

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024;

function extractStoragePath(url: string): string | null {
  const marker = "/storage/v1/object/public/product-images/";
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  return decodeURIComponent(url.slice(idx + marker.length));
}

export function ProductImageUploader({
  images,
  productName = "Producto",
  onChange,
}: ProductImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const uploadFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploading(true);
    const uploaded: ProductImage[] = [];

    try {
      for (const file of files) {
        if (!ACCEPTED_TYPES.includes(file.type)) {
          toast({
            title: "Formato no soportado",
            description: `${file.name}: usa JPG, PNG, WebP, GIF o AVIF.`,
            variant: "destructive",
          });
          continue;
        }
        if (file.size > MAX_SIZE_BYTES) {
          toast({
            title: "Imagen demasiado grande",
            description: `${file.name} supera el límite de 5 MB.`,
            variant: "destructive",
          });
          continue;
        }

        const formData = new FormData();
        formData.append("file", file);

        const response = await fetch("/api/admin/upload", {
          method: "POST",
          body: formData,
        });
        const result = await response.json();

        if (!response.ok) {
          toast({
            title: "Error al subir imagen",
            description: result.error || `No se pudo subir ${file.name}`,
            variant: "destructive",
          });
          continue;
        }

        uploaded.push({
          url: result.url,
          alt: productName || file.name,
          sort_order: images.length + uploaded.length,
        });
      }

      if (uploaded.length > 0) {
        const nextImages = [...images, ...uploaded].map((img, idx) => ({
          ...img,
          sort_order: idx,
        }));
        onChange(nextImages);
        toast({
          title: uploaded.length === 1 ? "Imagen subida" : `${uploaded.length} imágenes subidas`,
          description: "Las imágenes ya están listas para guardarse con el producto.",
          variant: "success",
        });
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void uploadFiles(e.dataTransfer.files);
    }
  };

  const handleSetPrimary = (index: number) => {
    if (index === 0) return;
    const target = images[index];
    const rest = images.filter((_, i) => i !== index);
    onChange([target, ...rest].map((img, i) => ({ ...img, sort_order: i })));
  };

  const handleRemove = async (index: number) => {
    const target = images[index];
    const nextImages = images
      .filter((_, i) => i !== index)
      .map((img, i) => ({ ...img, sort_order: i }));
    onChange(nextImages);

    const storagePath = extractStoragePath(target.url);
    if (storagePath) {
      void fetch("/api/admin/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path: storagePath }),
      }).catch(() => {});
    }
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        onClick={() => !uploading && fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !uploading) {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
          dragActive
            ? "border-primary bg-primary/5"
            : "border-muted-foreground/25 hover:border-primary/60 hover:bg-muted/30"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES.join(",")}
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files) void uploadFiles(e.target.files);
          }}
        />
        {uploading ? (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-2" />
            <p className="text-sm font-medium">Subiendo imágenes...</p>
          </>
        ) : (
          <>
            <UploadCloud className="h-8 w-8 text-muted-foreground mb-2" />
            <p className="text-sm font-medium">
              Arrastra tus imágenes aquí o haz clic para seleccionar
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              JPG, PNG, WebP, GIF o AVIF · Máximo 5 MB por archivo
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
            >
              <ImagePlus className="mr-2 h-4 w-4" />
              Seleccionar imágenes
            </Button>
          </>
        )}
      </div>

      {images.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {images.map((image, index) => (
            <div
              key={`${image.url}-${index}`}
              className="group relative aspect-square rounded-lg border overflow-hidden bg-muted"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.alt || `${productName} ${index + 1}`}
                className="h-full w-full object-cover"
              />
              {index === 0 && (
                <Badge className="absolute top-2 left-2 text-[10px]">Principal</Badge>
              )}
              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-black/65 p-1.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                {index !== 0 ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    className="h-7 px-2 text-xs"
                    onClick={() => handleSetPrimary(index)}
                  >
                    <Star className="mr-1 h-3 w-3" />
                    Principal
                  </Button>
                ) : (
                  <span className="text-[11px] text-white/90 px-1">Portada</span>
                )}
                <Button
                  type="button"
                  size="icon"
                  variant="destructive"
                  className="h-7 w-7"
                  onClick={() => handleRemove(index)}
                  aria-label="Eliminar imagen"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
