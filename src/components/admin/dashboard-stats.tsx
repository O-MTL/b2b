"use client";

import { useEffect, useState } from "react";
import { Package, ShoppingCart, FileText, Building2, TrendingUp, TrendingDown } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatCurrency } from "@/lib/utils";

interface DashboardStatsData {
  totalOrders: number;
  totalRevenue: number;
  pendingOrders: number;
  pendingRFQs: number;
  totalCompanies: number;
  activeCompanies: number;
  lowStockProducts: number;
}

const stats: Array<{
  name: string;
  key: keyof DashboardStatsData;
  icon: typeof ShoppingCart;
  color: string;
  bgColor: string;
  format?: "currency";
}> = [
  {
    name: "Pedidos Totales",
    key: "totalOrders",
    icon: ShoppingCart,
    color: "text-primary",
    bgColor: "bg-primary/10",
  },
  {
    name: "Ingresos Totales",
    key: "totalRevenue",
    icon: TrendingUp,
    color: "text-success",
    bgColor: "bg-success/10",
    format: "currency",
  },
  {
    name: "Pedidos Pendientes",
    key: "pendingOrders",
    icon: FileText,
    color: "text-warning",
    bgColor: "bg-warning/10",
  },
  {
    name: "RFQs Pendientes",
    key: "pendingRFQs",
    icon: Package,
    color: "text-info",
    bgColor: "bg-info/10",
  },
  {
    name: "Empresas Totales",
    key: "totalCompanies",
    icon: Building2,
    color: "text-purple-600",
    bgColor: "bg-purple-100",
  },
  {
    name: "Empresas Activas",
    key: "activeCompanies",
    icon: Building2,
    color: "text-green-600",
    bgColor: "bg-green-100",
  },
  {
    name: "Productos Stock Bajo",
    key: "lowStockProducts",
    icon: TrendingDown,
    color: "text-destructive",
    bgColor: "bg-destructive/10",
  },
];

export function DashboardStats() {
  const [data, setData] = useState<DashboardStatsData>({
    totalOrders: 0,
    totalRevenue: 0,
    pendingOrders: 0,
    pendingRFQs: 0,
    totalCompanies: 0,
    activeCompanies: 0,
    lowStockProducts: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const res = await fetch("/api/admin/stats");
      if (res.ok) {
        const json = await res.json();
        setData(json);
      }
    } catch (error) {
      console.error("Error fetching stats:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.key}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{stat.name}</CardTitle>
              <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="animate-pulse h-8 bg-muted rounded w-1/2" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {stats.map((stat) => {
        const value = data[stat.key];
        return (
          <Card key={stat.key}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.name}
              </CardTitle>
              <div className={`p-2 rounded-lg ${stat.bgColor}`}>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {stat.format === "currency"
                  ? formatCurrency(value)
                  : value.toLocaleString()}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}