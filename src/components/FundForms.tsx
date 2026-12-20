"use client";
import { ArrowLeftRight, Pencil, Plus } from "lucide-react";
import { moveCashEntry, saveBankAccount, submitTransfer } from "@/app/(app)/actions";
import FormDialog, { Field } from "./FormDialog";
import FundSelect, { type FundOpt } from "./FundSelect";
import { useI18n } from "./I18nProvider";
import MoneyInput from "./MoneyInput";

const BANKS = ["Vietcombank", "VietinBank", "BIDV", "Agribank", "Techcombank", "MB Bank", "ACB", "VPBank", "TPBank", "Sacombank", "HDBank", "VIB", "SHB", "SeABank", "MSB", "OCB", "Eximbank", "LPBank", "Nam A Bank", "Bac A Bank", "ABBANK", "PVcomBank", "VietBank", "Cake", "Timo"];

export type BankAccountRow = { id: string; name: string; bankName: string; accountNumber: string; holder: string; openingBalance: number; note: string; active: boolean };

/** Chỉ quản trị dùng */
export function BankAccountForm({ a }: { a?: BankAccountRow }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={a ? <><Pencil />{t("Sửa")}</> : <><Plus />{t("Thêm tài khoản ngân hàng")}</>} triggerClass="btn btn-sm" title={a ? t("Sửa: {name}", { name: a.name }) : t("Thêm tài khoản ngân hàng")} action={saveBankAccount}>
      <input type="hidden" name="id" value={a?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Ngân hàng *")}>
          <input name="bankName" defaultValue={a?.bankName} className="input" list="bank-names" required autoFocus autoComplete="off" placeholder={t("vd: Vietcombank")} />
          <datalist id="bank-names">{BANKS.map((b) => <option key={b} value={b} />)}</datalist>
        </Field>
        <Field label={t("Số tài khoản *")}><input name="accountNumber" defaultValue={a?.accountNumber} className="input tabular-nums" required autoComplete="off" /></Field>
        <Field label={t("Chủ tài khoản")}><input name="holder" defaultValue={a?.holder} className="input" autoComplete="off" /></Field>
        <Field label={t("Tên gọi trong app")}><input name="name" defaultValue={a?.name} className="input" autoComplete="off" placeholder={t("Để trống để tự đặt")} /></Field>
        <Field label={t("Số dư ban đầu")} className="col-span-2"><MoneyInput name="openingBalance" defaultValue={a?.openingBalance} negative className="input" /></Field>
        <p className="col-span-2 text-xs text-muted">{t("Số tiền có sẵn trong tài khoản trước khi ghi các phiếu thu chi trên app.")}</p>
        <Field label={t("Ghi chú")} className={a ? "" : "col-span-2"}><input name="note" defaultValue={a?.note} className="input" autoComplete="off" /></Field>
        {a && (
          <Field label={t("Trạng thái")}>
            <select name="active" defaultValue={String(a.active)} className="input"><option value="true">{t("Đang dùng")}</option><option value="false">{t("Ngừng dùng")}</option></select>
          </Field>
        )}
      </div>
    </FormDialog>
  );
}

/** Nộp tiền mặt vào ngân hàng, rút tiền, hoặc chuyển giữa hai tài khoản */
export function TransferForm({ accounts, today }: { accounts: FundOpt[]; today: string }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={<><ArrowLeftRight />{t("Chuyển quỹ")}</>} triggerClass="btn" title={t("Chuyển tiền giữa các quỹ")} action={submitTransfer} submitLabel={t("Chuyển")}>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Từ quỹ")}><FundSelect name="from" accounts={accounts} /></Field>
        <Field label={t("Sang quỹ")}><FundSelect name="to" accounts={accounts} defaultValue={accounts[0]?.id} /></Field>
        <Field label={t("Số tiền")}><MoneyInput name="amount" min={1} required className="input" /></Field>
        <Field label={t("Ngày")}><input type="date" name="date" defaultValue={today} className="input" required /></Field>
        <Field label={t("Ghi chú")} className="col-span-2"><input name="note" className="input" autoComplete="off" /></Field>
      </div>
      <p className="text-sm text-muted">{t("Dùng khi nộp tiền mặt vào ngân hàng, rút tiền hoặc chuyển giữa hai tài khoản. Không tính vào doanh thu hay chi phí.")}</p>
    </FormDialog>
  );
}

/** Sửa lại quỹ của một phiếu đã lập, khi chọn nhầm hoặc phiếu cũ chưa gắn tài khoản */
export function MoveFundForm({ entry, accounts }: { entry: { id: string; code: string }; accounts: FundOpt[] }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={t("Đổi quỹ")} triggerClass="btn btn-sm" title={t("Đổi quỹ của phiếu {code}", { code: entry.code })} action={moveCashEntry}>
      <input type="hidden" name="id" value={entry.id} />
      <Field label={t("Quỹ đúng của phiếu")}><FundSelect name="method" accounts={accounts} blank required autoFocus /></Field>
    </FormDialog>
  );
}
