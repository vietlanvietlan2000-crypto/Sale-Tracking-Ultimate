"use client";
import { CalendarClock, HandCoins } from "lucide-react";
import { cancelPreOrderAction, savePreOrder, submitDeposit } from "@/app/(app)/actions";
import FormDialog, { Field } from "./FormDialog";
import FundSelect, { type FundOpt } from "./FundSelect";
import { useI18n } from "./I18nProvider";
import MoneyInput from "./MoneyInput";

/** Sửa ngày dự kiến hàng về và ghi chú */
export function PreOrderEditForm({ id, expectedAt, note }: { id: string; expectedAt: string; note: string }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={<><CalendarClock />{t("Sửa ngày về")}</>} triggerClass="btn" title={t("Sửa ngày về")} action={savePreOrder}>
      <input type="hidden" name="id" value={id} />
      <Field label={t("Dự kiến hàng về")}><input type="date" name="expectedAt" defaultValue={expectedAt} className="input" /></Field>
      <Field label={t("Ghi chú")}><textarea name="note" rows={2} defaultValue={note} className="input" /></Field>
    </FormDialog>
  );
}

export function DepositForm({ id, max, today, accounts }: { id: string; max: number; today: string; accounts: FundOpt[] }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={<><HandCoins />{t("Thu cọc")}</>} triggerClass="btn" title={t("Thu cọc")} action={submitDeposit}>
      <input type="hidden" name="id" value={id} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Số tiền")}><MoneyInput name="amount" min={1} max={max} required className="input" /></Field>
        <Field label={t("Thu vào")}><FundSelect name="method" accounts={accounts} /></Field>
        <Field label={t("Ngày")}><input type="date" name="date" defaultValue={today} required className="input" /></Field>
      </div>
    </FormDialog>
  );
}

/** `deposit`: tiền cọc đang giữ */
export function CancelPreOrderForm({ id, deposit, accounts }: { id: string; deposit: number; accounts: FundOpt[] }) {
  const { t, money } = useI18n();
  return (
    <FormDialog trigger={t("Hủy đơn đặt")} triggerClass="btn btn-danger" title={t("Hủy đơn đặt")} submitLabel={t("Hủy đơn đặt")} action={cancelPreOrderAction}>
      <input type="hidden" name="id" value={id} />
      {deposit > 0 ? (
        <>
          <p className="text-sm">{t("Khách đã cọc {money}. Nhập số tiền trả lại khách; phần còn lại cửa hàng giữ.", { money: money(deposit) })}</p>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("Trả lại khách")}><MoneyInput name="refund" max={deposit} defaultValue={deposit} className="input" /></Field>
            <Field label={t("Chi từ")}><FundSelect name="method" accounts={accounts} /></Field>
          </div>
        </>
      ) : <p className="text-sm">{t("Đơn này chưa nhận cọc. Hủy rồi thì không mở lại được.")}</p>}
    </FormDialog>
  );
}
