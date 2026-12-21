"use client";
import { useI18n } from "./I18nProvider";

export type FundOpt = { id: string; name: string };

/** Chọn tiền mặt hoặc một tài khoản ngân hàng. Giá trị: "CASH" hoặc mã tài khoản; "BANK" khi chưa khai báo tài khoản nào. */
export default function FundSelect({ accounts, blank, none, ...select }: { accounts: FundOpt[]; /** Thêm lựa chọn không dùng quỹ nào, giá trị "" */ none?: string; /** Bắt người dùng tự chọn, không chọn sẵn */ blank?: boolean } & React.ComponentProps<"select">) {
  const { t } = useI18n();
  return (
    <select className="input" {...select}>
      {blank && <option value="">{t("— Chọn quỹ —")}</option>}
      {none && <option value="">{none}</option>}
      <option value="CASH">{t("Tiền mặt")}</option>
      {accounts.length === 0
        ? <option value="BANK">{t("Chuyển khoản")}</option>
        : <optgroup label={t("Tài khoản ngân hàng")}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</optgroup>}
    </select>
  );
}
