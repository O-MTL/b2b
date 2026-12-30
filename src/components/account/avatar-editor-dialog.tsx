"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Loader2,
  Move,
  RotateCcw,
  RotateCw,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { createClient } from "@/lib/supabase/client";

const VIEWPORT_SIZE = 240;
const OUTPUT_SIZE = 512;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ACCEPTED_TYPES = "image/jpeg,image/png,image/webp,image/gif,image/avif";

interface AvatarEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentAvatarUrl?: string | null;
  initialFile?: File | null;
  onAvatarUpdated: (newUrl: string | null) => void;
}

export function AvatarEditorDialog({
  open,
  onOpenChange,
  currentAvatarUrl,
  initialFile,
  onAvatarUpdated,
}: AvatarEditorDialogProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);

  const [imageSrc, setImageSrc] = useState<string>("");
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isLocalFile, setIsLocalFile] = useState(false);

  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; originX: number; originY: number } | null>(
    null
  );
  const [fileDropActive, setFileDropActive] = useState(false);

  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  const revokeObjectUrl = useCallback(() => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
  }, []);

  const resetTransform = useCallback(() => {
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
  }, []);

  const loadLocalFile = useCallback(
    (file: File) => {
      if (!file.type.startsWith("image/")) {
        toast({
          title: "Archivo inválido",
          description: "Selecciona una imagen válida (JPG, PNG, WebP, GIF o AVIF).",
          variant: "destructive",
        });
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        toast({
          title: "Imagen demasiado grande",
          description: "El tamaño máximo permitido es 5 MB.",
          variant: "destructive",
        });
        return;
      }
      revokeObjectUrl();
      const url = URL.createObjectURL(file);
      objectUrlRef.current = url;
      setIsLocalFile(true);
      setImageError(null);
      setNaturalSize(null);
      resetTransform();
      setImageSrc(url);
    },
    [resetTransform, revokeObjectUrl]
  );

  useEffect(() => {
    if (!open) return;

    void Promise.resolve().then(() => {
      if (initialFile) {
        loadLocalFile(initialFile);
      } else if (currentAvatarUrl) {
        revokeObjectUrl();
        setIsLocalFile(false);
        setImageError(null);
        setNaturalSize(null);
        resetTransform();
        setImageSrc(currentAvatarUrl);
      } else {
        revokeObjectUrl();
        setIsLocalFile(false);
        setImageError(null);
        setNaturalSize(null);
        resetTransform();
        setImageSrc("");
      }
    });
  }, [open, initialFile, currentAvatarUrl, loadLocalFile, resetTransform, revokeObjectUrl]);

  useEffect(() => {
    return () => {
      revokeObjectUrl();
    };
  }, [revokeObjectUrl]);

  // Load image into an offscreen HTMLImageElement to read dimensions and draw to canvas
  useEffect(() => {
    if (!imageSrc) {
      loadedImageRef.current = null;
      return;
    }

    let cancelled = false;
    const img = new Image();
    if (!isLocalFile) {
      img.crossOrigin = "anonymous";
    }

    img.onload = () => {
      if (cancelled) return;
      loadedImageRef.current = img;
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
      setImageError(null);
    };

    img.onerror = () => {
      if (cancelled) return;
      loadedImageRef.current = null;
      setNaturalSize(null);
      setImageError(
        "No se pudo cargar la foto actual para editarla. Sube una imagen nueva desde tu equipo."
      );
    };

    img.src = imageSrc;
    return () => {
      cancelled = true;
    };
  }, [imageSrc, isLocalFile]);

  const baseScale = naturalSize
    ? Math.max(VIEWPORT_SIZE / naturalSize.width, VIEWPORT_SIZE / naturalSize.height)
    : 1;

  const clampOffset = useCallback(
    (nextX: number, nextY: number, currentZoom: number, currentRotation: number) => {
      if (!naturalSize) return { x: 0, y: 0 };
      const isSwapped = Math.abs(currentRotation) % 180 === 90;
      const effW = (isSwapped ? naturalSize.height : naturalSize.width) * baseScale * currentZoom;
      const effH = (isSwapped ? naturalSize.width : naturalSize.height) * baseScale * currentZoom;
      const maxX = Math.max(0, (effW - VIEWPORT_SIZE) / 2);
      const maxY = Math.max(0, (effH - VIEWPORT_SIZE) / 2);
      return {
        x: Math.min(maxX, Math.max(-maxX, nextX)),
        y: Math.min(maxY, Math.max(-maxY, nextY)),
      };
    },
    [naturalSize, baseScale]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!naturalSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setOffset(
      clampOffset(
        dragStartRef.current.originX + dx,
        dragStartRef.current.originY + dy,
        zoom,
        rotation
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragging(false);
      dragStartRef.current = null;
    }
  };

  const handleZoomChange = (nextZoom: number) => {
    const clampedZoom = Math.min(3, Math.max(1, nextZoom));
    setZoom(clampedZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, clampedZoom, rotation));
  };

  const handleRotate = () => {
    const nextRotation = (rotation + 90) % 360;
    setRotation(nextRotation);
    setOffset((prev) => clampOffset(prev.x, prev.y, zoom, nextRotation));
  };

  const handleDropFile = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setFileDropActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) loadLocalFile(file);
  };

  const renderCroppedBlob = async (): Promise<Blob> => {
    const img = loadedImageRef.current;
    if (!img || !naturalSize) {
      throw new Error("Primero selecciona una imagen.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Tu navegador no soporta la edición de imágenes.");
    }

    const ratio = OUTPUT_SIZE / VIEWPORT_SIZE;
    const drawScale = baseScale * zoom * ratio;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    ctx.save();
    ctx.translate(OUTPUT_SIZE / 2 + offset.x * ratio, OUTPUT_SIZE / 2 + offset.y * ratio);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(drawScale, drawScale);
    ctx.drawImage(img, -naturalSize.width / 2, -naturalSize.height / 2);
    ctx.restore();

    return new Promise<Blob>((resolve, reject) => {
      try {
        canvas.toBlob(
          (blob) => {
            if (blob) {
              resolve(blob);
            } else {
              reject(new Error("No se pudo procesar la imagen editada."));
            }
          },
          "image/webp",
          0.92
        );
      } catch {
        reject(
          new Error(
            "El origen de la foto actual no permite editarla directamente. Sube una imagen desde tu equipo."
          )
        );
      }
    });
  };

  const handleSave = async () => {
    if (!naturalSize) {
      toast({
        title: "Selecciona una imagen",
        description: "Sube una foto desde tu dispositivo para guardar.",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);
    try {
      const blob = await renderCroppedBlob();
      const extension = blob.type === "image/webp" ? "webp" : "jpg";
      const file = new File([blob], `avatar.${extension}`, {
        type: blob.type || "image/webp",
      });

      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/account/avatar", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as { url?: string; error?: string };

      if (!response.ok || !result.url) {
        throw new Error(result.error || "No se pudo guardar la foto de perfil.");
      }

      const supabase = createClient();
      await supabase.auth.refreshSession();

      onAvatarUpdated(result.url);
      onOpenChange(false);
      toast({
        title: "Foto de perfil actualizada",
        description: "Tu nueva imagen se guardó correctamente.",
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Error al guardar foto",
        description:
          error instanceof Error ? error.message : "No se pudo guardar la foto de perfil.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRemovePhoto = async () => {
    setRemoving(true);
    try {
      const response = await fetch("/api/account/avatar", { method: "DELETE" });
      const result = (await response.json()) as { success?: boolean; error?: string };
      if (!response.ok) {
        throw new Error(result.error || "No se pudo eliminar la foto.");
      }

      const supabase = createClient();
      await supabase.auth.refreshSession();

      onAvatarUpdated(null);
      onOpenChange(false);
      toast({
        title: "Foto eliminada",
        description: "Se quitó tu foto de perfil.",
      });
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "No se pudo eliminar la foto de perfil.",
        variant: "destructive",
      });
    } finally {
      setRemoving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Foto de Perfil</DialogTitle>
          <DialogDescription>
            Sube una imagen nueva o ajusta el encuadre, zoom y rotación de tu foto.
          </DialogDescription>
        </DialogHeader>

        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) loadLocalFile(file);
            e.target.value = "";
          }}
        />

        <div className="space-y-4">
          {imageSrc && naturalSize ? (
            <div className="flex flex-col items-center gap-4">
              <div
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onDragOver={(e) => {
                  e.preventDefault();
                  setFileDropActive(true);
                }}
                onDragLeave={() => setFileDropActive(false)}
                onDrop={handleDropFile}
                style={{ width: VIEWPORT_SIZE, height: VIEWPORT_SIZE }}
                className={`relative overflow-hidden rounded-full border-2 bg-muted select-none touch-none ${
                  dragging ? "cursor-grabbing" : "cursor-grab"
                } ${fileDropActive ? "border-primary ring-4 ring-primary/20" : "border-border"}`}
                aria-label="Vista previa recortable de foto de perfil"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageSrc}
                  alt="Vista previa de perfil"
                  draggable={false}
                  style={{
                    width: naturalSize.width * baseScale,
                    height: naturalSize.height * baseScale,
                    maxWidth: "none",
                    maxHeight: "none",
                    position: "absolute",
                    left: "50%",
                    top: "50%",
                    transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${zoom})`,
                    transformOrigin: "center center",
                  }}
                />
              </div>

              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Move className="h-3.5 w-3.5" />
                Arrastra la imagen para acomodarla
              </p>

              <div className="w-full space-y-3">
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => handleZoomChange(zoom - 0.15)}
                    disabled={zoom <= 1}
                    aria-label="Alejar"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                  <input
                    type="range"
                    min={1}
                    max={3}
                    step={0.05}
                    value={zoom}
                    onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                    className="w-full accent-primary cursor-pointer"
                    aria-label="Nivel de zoom"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="h-8 w-8 shrink-0"
                    onClick={() => handleZoomChange(zoom + 0.15)}
                    disabled={zoom >= 3}
                    aria-label="Acercar"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={handleRotate}>
                    <RotateCw className="mr-1.5 h-3.5 w-3.5" />
                    Rotar 90°
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={resetTransform}>
                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                    Restablecer
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="mr-1.5 h-3.5 w-3.5" />
                    Otra imagen
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setFileDropActive(true);
              }}
              onDragLeave={() => setFileDropActive(false)}
              onDrop={handleDropFile}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
                fileDropActive
                  ? "border-primary bg-primary/5"
                  : "border-muted-foreground/25 hover:border-primary/60 hover:bg-muted/40"
              }`}
            >
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Camera className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium">Haz clic o arrastra una imagen aquí</p>
                <p className="text-xs text-muted-foreground">
                  JPG, PNG, WebP, GIF o AVIF (máx. 5 MB)
                </p>
              </div>
              {imageError && <p className="text-xs text-destructive mt-1">{imageError}</p>}
            </div>
          )}
        </div>

        <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-2">
          <div>
            {currentAvatarUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                onClick={handleRemovePhoto}
                disabled={saving || removing}
              >
                {removing ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="mr-1.5 h-4 w-4" />
                )}
                Quitar foto
              </Button>
            )}
          </div>
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving || removing}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleSave}
              disabled={!naturalSize || saving || removing}
              loading={saving}
            >
              Guardar Foto
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
