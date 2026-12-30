"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Users,
  Search,
  MoreHorizontal,
  Mail,
  Shield,
  Building2,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { formatDate, getInitials } from "@/lib/utils";
import type { UserRole } from "@/lib/types";
import { toast } from "@/hooks/use-toast";

interface AdminUserRow {
  id: string;
  email: string;
  full_name: string | null;
  role: UserRole;
  company_id: string | null;
  company_name: string | null;
  membership_id: string | null;
  last_sign_in_at: string | null;
  created_at: string;
}

const roleConfig: Record<
  UserRole,
  { label: string; variant: "default" | "success" | "warning" | "info" | "destructive" }
> = {
  admin: { label: "Admin", variant: "destructive" },
  manager: { label: "Manager", variant: "warning" },
  sales_rep: { label: "Ventas", variant: "info" },
  buyer: { label: "Comprador", variant: "success" },
  viewer: { label: "Visor", variant: "default" },
};

export function UsersTable() {
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/users");
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudieron cargar los usuarios");
      }
      setUsers(result.data || []);
    } catch (err) {
      const message = err instanceof Error ? err.message : "No se pudieron cargar los usuarios";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(fetchUsers);
  }, [fetchUsers]);

  const handleRoleChange = async (membershipId: string, newRole: UserRole) => {
    try {
      const response = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ membership_id: membershipId, role: newRole }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "No se pudo cambiar el rol");
      }
      toast({
        title: "Rol actualizado",
        description: `Se cambió el rol a ${roleConfig[newRole].label}.`,
        variant: "success",
      });
      await fetchUsers();
    } catch (err) {
      toast({
        title: "Error",
        description: err instanceof Error ? err.message : "No se pudo cambiar el rol",
        variant: "destructive",
      });
    }
  };

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const term = search.trim().toLowerCase();
    return (
      u.email.toLowerCase().includes(term) ||
      (u.full_name?.toLowerCase().includes(term) ?? false) ||
      (u.company_name?.toLowerCase().includes(term) ?? false)
    );
  });

  if (loading) {
    return (
      <Card>
        <CardContent>
          <Table>
            <TableBody>
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8">
                  <div className="animate-pulse flex items-center justify-center gap-2">
                    <div className="h-4 w-8 bg-muted rounded" />
                    <div className="h-4 w-12 bg-muted rounded" />
                    <div className="h-4 w-10 bg-muted rounded" />
                  </div>
                </TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center gap-4">
          <Input
            placeholder="Buscar usuarios..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <div className="flex flex-col items-center gap-3 py-10 text-center" role="alert">
            <AlertCircle className="h-10 w-10 text-destructive" />
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={fetchUsers}>
              Reintentar
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuario</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Rol</TableHead>
                  <TableHead className="hidden md:table-cell">Último Acceso</TableHead>
                  <TableHead className="hidden lg:table-cell">Creado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                      <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No se encontraron usuarios</p>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => {
                    const roleInfo = roleConfig[user.role] || roleConfig.buyer;
                    return (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                              <span className="text-primary font-medium">
                                {getInitials(user.full_name || user.email || "U")}
                              </span>
                            </div>
                            <div>
                              <p className="font-medium">{user.full_name || "Sin nombre"}</p>
                              {user.company_name && (
                                <p className="text-xs text-muted-foreground flex items-center gap-1">
                                  <Building2 className="h-3 w-3" /> {user.company_name}
                                </p>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Mail className="mr-2 h-4 w-4 text-muted-foreground inline" />
                          {user.email}
                        </TableCell>
                        <TableCell>
                          <Badge variant={roleInfo.variant}>{roleInfo.label}</Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell text-sm text-muted-foreground">
                          {user.last_sign_in_at ? formatDate(user.last_sign_in_at) : "Nunca"}
                        </TableCell>
                        <TableCell className="hidden lg:table-cell text-sm text-muted-foreground">
                          {formatDate(user.created_at)}
                        </TableCell>
                        <TableCell className="text-right">
                          {user.membership_id ? (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <MoreHorizontal className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                {(["admin", "manager", "sales_rep", "buyer", "viewer"] as const).map(
                                  (targetRole) => (
                                    <DropdownMenuItem
                                      key={targetRole}
                                      disabled={user.role === targetRole}
                                      onClick={() =>
                                        handleRoleChange(user.membership_id!, targetRole)
                                      }
                                    >
                                      <Shield className="mr-2 h-3 w-3" />
                                      Cambiar a {roleConfig[targetRole].label}
                                    </DropdownMenuItem>
                                  )
                                )}
                              </DropdownMenuContent>
                            </DropdownMenu>
                          ) : (
                            <span className="text-xs text-muted-foreground">Sin empresa</span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
