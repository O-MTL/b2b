"use client";

import { useEffect, useState } from "react";
import { AdminLayout } from "@/components/layout/admin-layout";
import { DashboardStats } from "@/components/admin/dashboard-stats";
import { RecentOrders } from "@/components/admin/recent-orders";
import { RecentRFQs } from "@/components/admin/recent-rfqs";
import { LowStockProducts } from "@/components/admin/low-stock-products";
import { RevenueChart } from "@/components/admin/revenue-chart";

export default function AdminDashboardPage() {
  return (
    <AdminLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground">Resumen de tu negocio B2B</p>
          </div>
        </div>

        <DashboardStats />

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
          <div className="col-span-2 lg:col-span-4">
            <RevenueChart />
          </div>
          <div className="col-span-2 lg:col-span-3 space-y-6">
            <LowStockProducts />
          </div>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <RecentOrders />
          <RecentRFQs />
        </div>
      </div>
    </AdminLayout>
  );
}