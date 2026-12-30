import { Landmark, Wallet } from "lucide-react";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { CARRIER_PAY, CARRIER_REFUND, TRANSFER, dateVN, dayRange, isOrderEntry, isoDay, methodLabel, num, parseDay } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions, carrierOptions, rangeParams } from "@/lib/options";
import { indexOf, search } from "@/lib/search";
import { fundBalances, getSettings } from "@/lib/services";
import ActionButton from "@/components/ActionButton";
import CashForm from "@/components/CashForm";
import { BankAccountForm, MoveFundForm, TransferForm } from "@/components/FundForms";
import { DateFilter, Empty, PageHeader, Pager, Stat } from "@/components/ui";
import { deleteCashEntry } from "../actions";

const PER = 100;

export default async function CashBookPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { t, tr, money } = await getI18n();
  const sp = await searchParams;
  const { from, to, q, page, one } = rangeParams(sp);
  const method = one("method");
  const type = one("type");
  // Quỹ đang xem: tất cả, tiền mặt, mọi ngân hàng, một tài khoản, hoặc phiếu chuyển khoản chưa gắn tài khoản (NONE)
  const base: Prisma.CashEntryWhereInput = !method ? {} : method === "CASH" || method === "BANK" ? { method } : method === "NONE" ? { method: "BANK", bankAccountId: null } : { bankAccountId: method };
  // Xem mọi quỹ thì chuyển quỹ chỉ là tiền đổi chỗ, không cộng vào tổng thu và tổng chi
  const counted: Prisma.CashEntryWhereInput = method ? base : { category: { not: TRANSFER } };
  const scope: Prisma.CashEntryWhereInput = {
    ...base,
    date: dayRange(from, to),
    ...(type === "IN" || type === "OUT" ? { type } : {}),
  };
  const party = { select: { name: true } };
  const ids = q && search(
    indexOf(
      await prisma.cashEntry.findMany({ where: scope, select: { id: true, code: true, note: true, category: true, customer: party, supplier: party, carrier: party, preOrder: { select: { guestName: true, customer: party } } } }),
      (e) => ({ name: [e.customer?.name ?? e.preOrder?.customer?.name ?? e.preOrder?.guestName, e.supplier?.name, e.carrier?.name, e.category, e.note].filter(Boolean).join(" "), codes: [e.code] }),
    ),
    q,
    { guess: false },
  ).items.map((e) => e.id);
  const where: Prisma.CashEntryWhereInput = ids ? { ...scope, id: { in: ids } } : scope;
  const [rows, count, before, period, settings, customers, suppliers, carriers, user, accounts, funds] = await Promise.all([
    prisma.cashEntry.findMany({ where, include: { customer: true, supplier: true, carrier: true, bankAccount: { select: { name: true } }, sale: { select: { code: true } }, purchase: { select: { code: true } }, preOrder: { select: { code: true, status: true, guestName: true, customer: { select: { id: true, name: true } } } } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], skip: (page - 1) * PER, take: PER }),
    prisma.cashEntry.count({ where }),
    prisma.cashEntry.groupBy({ by: ["type"], where: { ...counted, date: { lt: parseDay(from) } }, _sum: { amount: true } }),
    prisma.cashEntry.groupBy({ by: ["type"], where: { ...counted, date: dayRange(from, to) }, _sum: { amount: true } }),
    getSettings(),
    prisma.customer.findMany({ where: { active: true }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where: { active: true }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    carrierOptions(),
    getUser(),
    bankAccountOptions(),
    fundBalances(),
  ]);
  const isAdmin = user?.role === "ADMIN";
  const sum = (g: typeof before, t: "IN" | "OUT") => num(g.find((x) => x.type === t)?._sum.amount);
  const startBalance = funds.accounts.filter((a) => !method || method === "BANK" || a.id === method).reduce((s, a) => s + a.openingBalance, 0);
  const opening = startBalance + sum(before, "IN") - sum(before, "OUT");
  const totalIn = sum(period, "IN");
  const totalOut = sum(period, "OUT");
  const today = isoDay();
  const cards = [
    { key: "CASH", name: t("Tiền mặt"), detail: "", balance: funds.cash, dim: false, account: null },
    ...funds.accounts.filter((a) => isAdmin || a.active || a.balance).map((a) => ({ key: a.id, name: a.name, detail: [a.bankName, a.accountNumber, a.holder].filter(Boolean).join(", "), balance: a.balance, dim: !a.active, account: a })),
    ...(funds.unassigned === null ? [] : [{ key: "NONE", name: t(funds.accounts.length ? "Chuyển khoản chưa gắn tài khoản" : "Ngân hàng"), detail: funds.accounts.length && isAdmin ? t("Bấm vào đây, rồi bấm Đổi quỹ ở từng phiếu.") : "", balance: funds.unassigned, dim: false, account: null }]),
  ];
  return (
    <>
      <PageHeader title={t("Sổ quỹ")} subtitle={t("Mọi khoản thu, chi: tiền bán hàng, thu nợ, nhập hàng, chi phí…")}>
        <CashForm accounts={accounts} type="IN" today={today} categories={["Thu nợ khách", "NCC hoàn tiền", CARRIER_REFUND, ...settings.incomeCategories]} customers={customers} suppliers={suppliers} carriers={carriers} />
        <CashForm accounts={accounts} type="OUT" today={today} categories={[...settings.expenseCategories, "Trả nợ NCC", CARRIER_PAY, "Trả lại khách"]} customers={customers} suppliers={suppliers} carriers={carriers} />
        {accounts.length > 0 && <TransferForm accounts={accounts} today={today} />}
      </PageHeader>
      <section className="card mb-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <h2 className="card-title">{t("Số dư hiện tại")}: <span className="tabular-nums">{money(funds.total)}</span></h2>
          {isAdmin && <BankAccountForm />}
        </div>
        <ul className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((c) => (
            <li key={c.key} className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 ${method === c.key ? "border-accent bg-accent-soft" : "border-line"} ${c.dim ? "opacity-60" : ""}`}>
              <a href={`/so-quy?${new URLSearchParams({ from, to, ...(method === c.key ? {} : { method: c.key }) })}`} className="min-w-0 flex-1" aria-current={method === c.key || undefined}>
                <span className="flex items-center gap-2 text-sm font-medium">{c.key === "CASH" ? <Wallet className="size-4 shrink-0 text-accent-text" /> : <Landmark className="size-4 shrink-0 text-accent-text" />}<span className="truncate">{c.name}</span></span>
                <span className={`mt-0.5 block text-lg font-bold tabular-nums ${c.balance < 0 ? "text-bad" : ""}`}>{money(c.balance)}</span>
                {(c.detail || c.dim) && <span className="block text-xs text-muted [overflow-wrap:anywhere]">{c.detail}{c.dim ? ` (${t("ngừng dùng")})` : ""}</span>}
              </a>
              {isAdmin && c.account && <BankAccountForm a={{ id: c.account.id, name: c.account.name, bankName: c.account.bankName, accountNumber: c.account.accountNumber, holder: c.account.holder, openingBalance: c.account.openingBalance, note: c.account.note, active: c.account.active }} />}
            </li>
          ))}
        </ul>
      </section>
      <DateFilter
        from={from}
        to={to}
        q={q}
        placeholder={t("Mã phiếu, nội dung, đối tượng")}
        extra={
          <>
            <div>
              <label className="label">{t("Quỹ")}</label>
              <select name="method" defaultValue={method} className="input">
                <option value="">{t("Tất cả")}</option><option value="CASH">{t("Tiền mặt")}</option><option value="BANK">{t(funds.accounts.length ? "Mọi tài khoản ngân hàng" : "Ngân hàng")}</option>{funds.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}{funds.accounts.length > 0 && funds.unassigned !== null && <option value="NONE">{t("Chưa gắn tài khoản")}</option>}
              </select>
            </div>
            <div>
              <label className="label">{t("Loại")}</label>
              <select name="type" defaultValue={type} className="input">
                <option value="">{t("Thu & chi")}</option><option value="IN">{t("Chỉ thu")}</option><option value="OUT">{t("Chỉ chi")}</option>
              </select>
            </div>
          </>
        }
      />
      <div className="stats lg:grid-cols-4">
        <Stat label={t("Tồn đầu kỳ")} value={money(opening)} />
        <Stat label={t("Tổng thu")} value={money(totalIn)} tone="good" />
        <Stat label={t("Tổng chi")} value={money(totalOut)} tone="bad" />
        <Stat label={t("Tồn cuối kỳ")} value={money(opening + totalIn - totalOut)} />
      </div>
      <div className="card overflow-x-auto">
        {rows.length === 0 ? (
          <Empty>{t("Chưa có phiếu thu/chi nào trong khoảng này.")}</Empty>
        ) : (
          <table className="table stack table-hover">
            <thead><tr><th>{t("Mã phiếu")}</th><th>{t("Ngày")}</th><th>{t("Loại")}</th><th>{t("Đối tượng")}</th><th>{t("Nội dung")}</th><th>{t("Quỹ")}</th><th className="num">{t("Thu")}</th><th className="num">{t("Chi")}</th><th></th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td data-label={t("Mã phiếu")} className="whitespace-nowrap font-medium">{r.code}</td>
                  <td data-label={t("Ngày")}>{dateVN(r.date)}</td>
                  <td data-label={t("Loại")}>{tr(r.category)}</td>
                  <td className="wide">
                    {r.customer && <Link className="link" href={`/khach-hang/${r.customer.id}`}>{r.customer.name}</Link>}
                    {!r.customer && r.preOrder && (r.preOrder.customer ? <Link className="link" href={`/khach-hang/${r.preOrder.customer.id}`}>{r.preOrder.customer.name}</Link> : r.preOrder.guestName)}
                    {r.supplier && <Link className="link" href={`/nha-cung-cap/${r.supplier.id}`}>{r.supplier.name}</Link>}
                    {r.carrier && <Link className="link" href={`/van-chuyen/${r.carrier.id}`}>{r.carrier.name}</Link>}
                  </td>
                  <td className="wide max-w-64">
                    {r.sale && <Link className="link" href={`/ban-hang/${r.saleId}`}>{r.sale.code}</Link>}
                    {r.purchase && <Link className="link" href={`/mua-hang/${r.purchaseId}`}>{r.purchase.code}</Link>}
                    {!r.sale && r.preOrder && <Link className="link" href={`/dat-hang/${r.preOrderId}`}>{r.preOrder.code}</Link>}
                    {!r.sale && !r.purchase && !r.preOrder && r.note}
                  </td>
                  <td data-label={t("Quỹ")}>{r.bankAccount?.name ?? tr(methodLabel[r.method])}</td>
                  <td data-label={t("Thu")} className="num font-medium text-good">{r.type === "IN" ? money(r.amount) : ""}</td>
                  <td data-label={t("Chi")} className="num font-medium text-bad">{r.type === "OUT" ? money(r.amount) : ""}</td>
                  <td className="wide">
                    <div className="flex justify-end gap-2">
                      {isAdmin && accounts.length > 0 && !r.transferId && <MoveFundForm entry={{ id: r.id, code: r.code }} accounts={accounts} />}
                      {isAdmin && !isOrderEntry(r) && (
                        <ActionButton action={deleteCashEntry.bind(null, r.id)} confirm={r.transferId ? t("Xóa lần chuyển quỹ này? Cả phiếu chi và phiếu thu của nó đều bị xóa.") : t("Xóa phiếu {code}?", { code: r.code })}>{t("Xóa")}</ActionButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager page={page} pages={Math.ceil(count / PER)} base="/so-quy" params={{ from, to, q, method, type }} />
      </div>
    </>
  );
}
