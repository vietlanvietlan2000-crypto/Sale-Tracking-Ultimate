import { Plus } from "lucide-react";
import Link from "next/link";
import Filters from "@/components/Filters";
import { Empty, PageHeader, Pager, PreOrderBadge, Stat } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { dateVN, daysUntil, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { indexOf, search } from "@/lib/search";

const PER = 50;

export default async function PreOrdersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser();
  const { t, money, qty } = await getI18n();
  const { q = "", status = "", page: pageText } = await searchParams;
  const raw = await prisma.preOrder.findMany({
    where: status === "all" ? {} : { status: status === "DONE" || status === "CANCELLED" ? status : "OPEN" },
    include: { customer: { select: { name: true, phone: true } }, items: { include: { product: { select: { name: true, unit: true, stock: true } } } }, cashEntries: { select: { type: true, amount: true } } },
    orderBy: [{ date: "desc" }, { code: "desc" }],
  });
  // Đơn đang chờ: hàng sắp về trước, chưa rõ ngày thì xuống cuối
  if (!status) raw.sort((a, b) => (a.expectedAt?.getTime() ?? Infinity) - (b.expectedAt?.getTime() ?? Infinity) || 0);
  const found = search(indexOf(raw, (r) => ({ name: [r.customer?.name ?? r.guestName, ...r.items.map((i) => i.product.name)].join(" "), codes: [r.code, r.customer?.phone] })), q, { guess: false }).items.map((r) => {
    const deposit = r.cashEntries.reduce((s, e) => s + (e.type === "IN" ? 1 : -1) * num(e.amount), 0);
    return { ...r, deposit, remaining: num(r.total) - deposit };
  });
  const open = found.filter((r) => r.status === "OPEN");
  const pages = Math.ceil(found.length / PER);
  const page = Math.min(Math.max(1, pages), Math.max(1, Math.floor(Number(pageText)) || 1));
  const rows = found.slice((page - 1) * PER, page * PER);
  return (
    <>
      <PageHeader title={t("Đơn đặt trước")} subtitle={t("{n} đơn", { n: found.length })}>
        <Link href="/dat-hang/moi" className="btn btn-primary"><Plus />{t("Tạo đơn đặt trước")}</Link>
      </PageHeader>
      <Filters q={q} placeholder={t("Mã đơn, khách hoặc sản phẩm")}>
        <div>
          <label className="label" htmlFor="status">{t("Trạng thái")}</label>
          <select id="status" name="status" defaultValue={status} className="input">
            <option value="">{t("Đang chờ hàng")}</option>
            <option value="DONE">{t("Đã giao")}</option>
            <option value="CANCELLED">{t("Đã hủy")}</option>
            <option value="all">{t("Tất cả")}</option>
          </select>
        </div>
      </Filters>
      <div className="stats lg:grid-cols-3">
        <Stat label={t("Đơn đang chờ")} value={String(open.length)} />
        <Stat label={t("Tiền cọc đang giữ")} value={money(open.reduce((s, r) => s + r.deposit, 0))} />
        <Stat label={t("Còn phải thu khi giao")} value={money(open.reduce((s, r) => s + r.remaining, 0))} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? <Empty>{t("Không có đơn đặt trước nào.")}</Empty> : (
          <table className="table stack table-hover">
            <thead><tr><th>{t("Mã đơn")}</th><th>{t("Khách hàng")}</th><th>{t("Hàng đặt")}</th><th>{t("Dự kiến hàng về")}</th><th className="num">{t("Tổng tiền")}</th><th className="num">{t("Đã cọc")}</th><th className="num">{t("Còn lại")}</th><th>{t("Trạng thái")}</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label={t("Mã đơn")} className="whitespace-nowrap"><div><Link href={`/dat-hang/${r.id}`} className="link">{r.code}</Link><div className="text-xs text-muted">{dateVN(r.date)}</div></div></td>
                  <td data-label={t("Khách hàng")}><div>{r.customer?.name ?? r.guestName}{r.customer?.phone && <div className="text-xs text-muted">{r.customer.phone}</div>}</div></td>
                  <td className="wide max-w-72 text-sm">
                    {r.items.slice(0, 2).map((i) => <div key={i.id}>{i.product.name} <span className="text-muted">× {qty(i.quantity)}</span></div>)}
                    {r.items.length > 2 && <div className="text-xs text-muted">{t("và {n} món khác", { n: r.items.length - 2 })}</div>}
                  </td>
                  <td data-label={t("Dự kiến hàng về")} className={r.status === "OPEN" && r.expectedAt && daysUntil(r.expectedAt) < 0 ? "text-bad" : ""}>{r.expectedAt ? dateVN(r.expectedAt) : <span className="text-muted">{t("Chưa rõ")}</span>}</td>
                  <td data-label={t("Tổng tiền")} className="num font-medium">{money(r.total)}</td>
                  <td data-label={t("Đã cọc")} className="num">{r.status === "CANCELLED" ? "—" : money(r.deposit)}</td>
                  <td data-label={t("Còn lại")} className="num font-medium">{r.status === "OPEN" ? money(r.remaining) : "—"}</td>
                  <td data-label={t("Trạng thái")}><PreOrderBadge order={r} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} pages={pages} base="/dat-hang" params={{ q, status }} />
      </div>
    </>
  );
}
