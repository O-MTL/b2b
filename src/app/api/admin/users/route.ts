import { NextRequest, NextResponse } from "next/server";
import { getAdminApiContext } from "@/lib/admin-api";
import type { UserRole } from "@/lib/types";

const ALLOWED_ROLES = new Set<UserRole>(["admin", "manager", "sales_rep", "buyer", "viewer"]);

export async function GET() {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const [{ data: authData, error: usersError }, { data: memberships, error: membershipsError }] =
      await Promise.all([
        context.client.auth.admin.listUsers({ page: 1, perPage: 200 }),
        context.client
          .from("company_users")
          .select("id, user_id, company_id, role, active, company:companies(id, name, trade_name)")
          .eq("active", true),
      ]);

    if (usersError) throw usersError;
    if (membershipsError) throw membershipsError;

    const membershipByUser = new Map<
      string,
      {
        membership_id: string;
        company_id: string;
        role: UserRole;
        company_name: string | null;
      }
    >();

    for (const row of memberships || []) {
      const comp = Array.isArray(row.company) ? row.company[0] : row.company;
      membershipByUser.set(row.user_id, {
        membership_id: row.id,
        company_id: row.company_id,
        role: (row.role as UserRole) || "buyer",
        company_name: comp?.trade_name || comp?.name || null,
      });
    }

    const users = (authData.users || []).map((user) => {
      const membership = membershipByUser.get(user.id);
      return {
        id: user.id,
        email: user.email || "",
        full_name:
          typeof user.user_metadata?.full_name === "string"
            ? user.user_metadata.full_name
            : null,
        role: membership?.role || "buyer",
        company_id: membership?.company_id || null,
        company_name: membership?.company_name || null,
        membership_id: membership?.membership_id || null,
        last_sign_in_at: user.last_sign_in_at || null,
        created_at: user.created_at,
      };
    });

    return NextResponse.json({ data: users });
  } catch (error) {
    console.error("Error listing admin users:", error);
    return NextResponse.json(
      { error: "No se pudieron cargar los usuarios" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const context = await getAdminApiContext();
    if (context.response) return context.response;

    const body = (await request.json()) as {
      membership_id?: string;
      role?: UserRole;
    };

    if (!body.membership_id || !body.role || !ALLOWED_ROLES.has(body.role)) {
      return NextResponse.json(
        { error: "membership_id y rol válido son requeridos" },
        { status: 400 }
      );
    }

    const { error } = await context.client
      .from("company_users")
      .update({ role: body.role })
      .eq("id", body.membership_id);

    if (error) throw error;
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating user role:", error);
    return NextResponse.json(
      { error: "No se pudo actualizar el rol del usuario" },
      { status: 500 }
    );
  }
}
