import { Trash2 } from "lucide-react";
import Link from "next/link";
import { deleteShipment } from "@/app/(app)/actions";
import { fundText, num } from "@/lib/format";
import { getI18n } from "@/lib/i18n-server";
import { bankAccountOptions, carrierOptions } from "@/lib/options";
import ActionButton from "./ActionButton";
import { ShipmentForm } from "./EntityForms";

type Shipment = { id: string; carrierId: string; fee: Parameters<typeof num>[0]; carrier: { name: string }; payment: { code: string; method: string; bankAccount: { name: string } | null } | null };

/** Phí vận chuyển của đơn, chỉ xem nội bộ, không in lên hóa đơn */
export default async function OrderShipping({ shipments, order, editable, isAdmin }: { shipments: Shipment[]; order: { saleId: string } | { purchaseId: string }; editable: boolean; isAdmin: boolean }) {
  const { t, tr, money } = await getI18n();
  return (
    <div className="mb-3 border-b border-line pb-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">{t("Chi phí vận chuyển")}</span>
        {editable && <ShipmentForm order={order} carriers={await carrierOptions()} accounts={await bankAccountOptions()} />}
      </div>
      {shipments.length === 0 ? <p className="text-muted">{t("Đơn này chưa có phí vận chuyển.")}</p> : (
        <ul className="space-y-1.5">
          {shipments.map((s) => (
            <li key={s.id} className="flex min-h-9 items-center justify-between gap-3">
              <span className="min-w-0">
                <Link href={`/van-chuyen/${s.carrierId}`} className="link block truncate">{s.carrier.name}</Link>
                {s.payment ? <span className="block text-xs text-good">{t("Đã trả bằng {fund}, phiếu {code}", { fund: fundText(s.payment, tr), code: s.payment.code })}</span> : editable && <span className="block text-xs text-muted">{t("Ghi vào công nợ đối tác")}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-2 tabular-nums">
                {money(s.fee)}
                {editable && isAdmin && <ActionButton action={deleteShipment.bind(null, s.id)} confirm={t(s.payment ? "Xóa phí vận chuyển của {name}? Phiếu chi của phí này cũng bị xóa khỏi sổ quỹ." : "Xóa phí vận chuyển của {name}?", { name: s.carrier.name })}><Trash2 aria-label={t("Xóa")} /></ActionButton>}
              </span>
            </li>
          ))}
          {shipments.length > 1 && <li className="flex justify-between border-t border-line pt-2 font-semibold"><span>{t("Tổng phí vận chuyển")}</span><span className="tabular-nums">{money(shipments.reduce((sum, s) => sum + num(s.fee), 0))}</span></li>}
        </ul>
      )}
    </div>
  );
}
