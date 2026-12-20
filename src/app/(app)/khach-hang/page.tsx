import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { indexOf, search } from "@/lib/search";
import { customerDebts } from "@/lib/services";
import { CustomerForm } from "@/components/EntityForms";
import Filters from "@/components/Filters";
import { Empty, PageHeader, Stat } from "@/components/ui";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const isAdmin = (await requireUser()).role === "ADMIN";
  const { t, money } = await getI18n();
  const { q = "", filter = "" } = await searchParams;
  const [raw, debts] = await Promise.all([
    prisma.customer.findMany({ orderBy: { name: "asc" } }),
    customerDebts(),
  ]);
  const { items: found, fuzzy } = search(indexOf(raw, (c) => ({ name: c.name, codes: [c.code, c.phone] })), q);
  let rows = found.map((c) => ({ ...c, creditLimit: num(c.creditLimit), openingDebt: num(c.openingDebt), debt: debts.get(c.id) ?? 0 }));
  if (filter === "debt") rows = rows.filter((c) => c.debt > 0).sort((a, b) => b.debt - a.debt);
  const totalDebt = [...debts.values()].reduce((s, d) => s + Math.max(d, 0), 0);
  const debtors = [...debts.values()].filter((d) => d > 0).length;
  return (
    <>
      <PageHeader title={t("Khách hàng & công nợ")} subtitle={t("{n} khách hàng", { n: rows.length })}>
        <CustomerForm isAdmin={isAdmin} />
      </PageHeader>
      <Filters q={q} placeholder={t("Tên, mã, số điện thoại")}>
        <div className="col-span-2"><label className="label">{t("Hiển thị")}</label><select name="filter" defaultValue={filter} className="input"><option value="">{t("Tất cả")}</option><option value="debt">{t("Đang nợ")}</option></select></div>
      </Filters>
      {fuzzy && <p className="mb-4 rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm text-warn">{t("Không có kết quả khớp hẳn. Gần giống:")}</p>}
      <div className="stats">
        <Stat label={t("Tổng phải thu")} value={money(totalDebt)} tone={totalDebt ? "warn" : "default"} />
        <Stat label={t("Khách đang nợ")} value={String(debtors)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? <Empty>{t("Chưa có khách hàng.")}</Empty> : (
          <table className="table stack table-hover">
            <thead><tr><th>{t("Mã")}</th><th>{t("Khách hàng")}</th><th>{t("Điện thoại")}</th><th className="num">{t("Công nợ")}</th><th className="num">{t("Hạn mức")}</th><th></th></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id} className={c.active ? "" : "opacity-50"}>
                  <td data-label={t("Mã")} className="text-muted">{c.code}</td>
                  <td className="wide max-sm:order-first max-sm:text-base"><Link href={`/khach-hang/${c.id}`} className="link">{c.name}</Link></td>
                  <td data-label={t("Điện thoại")}>{c.phone}</td>
                  <td data-label={t("Công nợ")} className={`num font-medium ${c.debt > 0 ? (c.creditLimit > 0 && c.debt > c.creditLimit ? "text-bad" : "text-warn") : ""}`}>{money(c.debt)}</td>
                  <td data-label={t("Hạn mức")} className="num text-muted">{c.creditLimit ? money(c.creditLimit) : "—"}</td>
                  <td className="wide text-right"><CustomerForm c={c} isAdmin={isAdmin} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
