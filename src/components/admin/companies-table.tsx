import { getCompanies } from "@/lib/api";
import { CompaniesTableClient } from "./companies-table-client";

export async function CompaniesTable() {
  let companies: Awaited<ReturnType<typeof getCompanies>>["data"] = [];
  try {
    const result = await getCompanies({ pageSize: 50 });
    companies = result.data || [];
  } catch (error) {
    console.error("Error loading companies:", error);
  }

  return <CompaniesTableClient companies={companies} />;
}
