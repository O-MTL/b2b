"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  CheckCheck,
  CheckCircle2,
  CreditCard,
  FileText,
  Package,
  Truck,
  X,
  XCircle,
} from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { es } from "date-fns/locale";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string | null;
  action_url: string | null;
  read_at: string | null;
  created_at: string;
}

function getNotificationIcon(type: string) {
  switch (type) {
    case "order_approved":
    case "order_delivered":
    case "quote_accepted":
      return <CheckCircle2 className="h-4 w-4 text-green-600 shrink-0 mt-0.5" />;
    case "order_cancelled":
    case "order_refunded":
      return <XCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />;
    case "order_shipped":
    case "order_processing":
      return <Truck className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />;
    case "order_paid":
      return <CreditCard className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />;
    case "low_stock":
      return <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />;
    case "rfq_received":
    case "quote_ready":
      return <FileText className="h-4 w-4 text-indigo-600 shrink-0 mt-0.5" />;
    default:
      return <Package className="h-4 w-4 text-primary shrink-0 mt-0.5" />;
  }
}

export function NotificationsBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const response = await fetch("/api/notifications", { cache: "no-store" });
      if (!response.ok) return;
      const result = await response.json();
      setNotifications(Array.isArray(result.notifications) ? result.notifications : []);
      setUnreadCount(typeof result.unreadCount === "number" ? result.unreadCount : 0);
    } catch {
      // Silently ignore transient polling errors
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadNotifications);
    const interval = setInterval(() => {
      void loadNotifications();
    }, 30000);
    const onFocus = () => {
      void loadNotifications();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [loadNotifications]);

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (nextOpen) {
      void loadNotifications();
    }
  };

  const handleMarkAsRead = async (item: NotificationItem) => {
    if (!item.read_at) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, read_at: new Date().toISOString() } : n))
      );
      setUnreadCount((count) => Math.max(0, count - 1));
      void fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: item.id }),
      }).catch(() => {});
    }

    setOpen(false);
    if (item.action_url) {
      router.push(item.action_url);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadCount === 0) return;
    setLoading(true);
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
      if (response.ok) {
        const now = new Date().toISOString();
        setNotifications((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: now })));
        setUnreadCount(0);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (e: React.MouseEvent, item: NotificationItem) => {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== item.id));
    if (!item.read_at) {
      setUnreadCount((count) => Math.max(0, count - 1));
    }
    void fetch(`/api/notifications?id=${encodeURIComponent(item.id)}`, {
      method: "DELETE",
    }).catch(() => {});
  };

  return (
    <DropdownMenu open={open} onOpenChange={handleOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={`Notificaciones (${unreadCount} sin leer)`}
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 px-1 items-center justify-center rounded-full bg-destructive text-[10px] font-semibold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 sm:w-96 p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold">Notificaciones</h3>
            {unreadCount > 0 && (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                {unreadCount} {unreadCount === 1 ? "nueva" : "nuevas"}
              </span>
            )}
          </div>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              disabled={loading}
              onClick={handleMarkAllRead}
            >
              <CheckCheck className="mr-1 h-3.5 w-3.5" />
              Leer todas
            </Button>
          )}
        </div>

        <div className="max-h-96 overflow-y-auto divide-y">
          {notifications.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <Bell className="h-8 w-8 mx-auto mb-2 text-muted-foreground/40" />
              <p className="text-sm font-medium text-muted-foreground">
                No tienes notificaciones
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Te avisaremos cuando haya novedades en pedidos, pagos o cotizaciones.
              </p>
            </div>
          ) : (
            notifications.map((item) => {
              const isUnread = !item.read_at;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleMarkAsRead(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      void handleMarkAsRead(item);
                    }
                  }}
                  className={cn(
                    "group flex items-start gap-3 px-4 py-3 text-left transition-colors cursor-pointer hover:bg-accent/60",
                    isUnread && "bg-primary/5"
                  )}
                >
                  {getNotificationIcon(item.type)}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={cn("text-sm leading-snug", isUnread ? "font-semibold" : "font-medium")}>
                        {item.title}
                      </p>
                      <button
                        type="button"
                        onClick={(e) => handleDelete(e, item)}
                        className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-foreground transition-opacity p-0.5"
                        aria-label="Descartar notificación"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {item.message && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {item.message}
                      </p>
                    )}
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="text-[11px] text-muted-foreground">
                        {formatDistanceToNow(new Date(item.created_at), {
                          addSuffix: true,
                          locale: es,
                        })}
                      </span>
                      {isUnread && <span className="h-2 w-2 rounded-full bg-primary" />}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
