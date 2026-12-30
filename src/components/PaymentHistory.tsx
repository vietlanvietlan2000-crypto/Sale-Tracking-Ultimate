import { dateVN, methodLabel, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import type { OrderPayment } from "@/lib/services";

/** Lịch sử các lần thanh toán, in kèm trên hóa đơn */
export default async function PaymentHistory({ payments, title }: { payments: OrderPayment[]; title?: string }) {
  const { t, tr, money } = await getI18n();
  if (payments.length === 0) return null;
  return (
    <div className="mt-6">
      <div className="card-title mb-1">{title ?? t("Lịch sử thanh toán ({n} lần)", { n: payments.length })}</div>
      <div className="-mx-4">
        <table className="table stack">
          <thead><tr><th>{t("Lần")}</th><th>{t("Ngày")}</th><th>{t("Phiếu")}</th><th>{t("Hình thức")}</th><th className="num">{t("Số tiền")}</th></tr></thead>
          <tbody>
            {payments.map(({ entry, amount }, i) => (
              <tr key={entry?.id ?? "opening"}>
                <td className="hide-sm">{i + 1}</td>
                <td data-label={t("Ngày")}>{entry ? dateVN(entry.date) : "—"}</td>
                <td data-label={t("Phiếu")}>
                  {entry ? entry.code : t("Trả trước đầu kỳ")}
                  {entry && num(entry.amount) > amount && <div className="text-xs text-muted">{t("Trích từ phiếu {money}", { money: money(entry.amount) })}</div>}
                </td>
                <td data-label={t("Hình thức")}>{entry ? tr(methodLabel[entry.method]) : "—"}{entry?.bankAccount && <div className="no-print text-xs text-muted">{entry.bankAccount.name}</div>}</td>
                <td className="num font-medium" data-label={t("Số tiền")}>{money(amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
