import "server-only";
import { notFound, redirect } from "next/navigation";
import { backendRequest, BackendRequestError } from "@/lib/api/backend";
import { getAccessToken } from "@/lib/auth/session";
import { isRecord } from "./config";
import { buildAdminOverview } from "./overview";

function page(value: unknown) {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.meta)) throw new Error("Invalid record page");
  const { total, totalPages, page: current } = value.meta;
  if (!Number.isSafeInteger(total) || (total as number) < 0 || !Number.isSafeInteger(totalPages) || (totalPages as number) < 0 || !Number.isSafeInteger(current)) throw new Error("Invalid pagination");
  return { data: value.data as unknown[], total: total as number, pages: totalPages as number, current: current as number };
}
export async function getAdminOverview() {
  const token = await getAccessToken();
  if (!token) redirect("/auth/login?next=/admin");
  const headers = { Authorization: "Bearer " + token };
  const request = (path: string) => backendRequest<unknown>(path, { headers });
  async function allRows(path: string) {
    const first = page(await request(path + "?limit=100&page=1"));
    if (first.current !== 1 || first.pages !== Math.ceil(first.total / 100) || first.pages > 20) throw new Error("Overview record limit exceeded");
    const rest = await Promise.all(Array.from({ length: Math.max(0, first.pages - 1) }, async (_, index) => {
      const next = page(await request(path + "?limit=100&page=" + (index + 2)));
      if (next.current !== index + 2 || next.total !== first.total || next.pages !== first.pages) throw new Error("Records changed during loading");
      return next.data;
    }));
    const data = [...first.data, ...rest.flat()];
    if (data.length !== first.total) throw new Error("Incomplete overview records");
    return data;
  }
  const results = await Promise.allSettled([
    request("admin/staff?employmentStatus=ACTIVE&accountStatus=ACTIVE&limit=1&page=1").then(value => page(value).total),
    allRows("staff/vehicles"),
    allRows("staff/drivers"),
    request("staff/tour-packages"),
    request("admin/vehicle-types"),
    request("admin/pricing-configurations"),
  ]);
  for (const result of results) {
    if (result.status === "rejected" && result.reason instanceof BackendRequestError) {
      if (result.reason.status === 401) redirect("/auth/login?next=/admin");
      if (result.reason.status === 403) notFound();
    }
  }
  const values = results.map(result => result.status === "fulfilled" ? result.value : null);
  return buildAdminOverview({ staff: values[0], vehicles: values[1], drivers: values[2], packages: values[3], categories: values[4], pricing: values[5] });
}
