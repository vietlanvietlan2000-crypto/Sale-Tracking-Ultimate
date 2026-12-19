"use client";
import { useState, useTransition } from "react";
import { useFormAction } from "./useFormAction";
import { changePassword, importLegacyAction, saveSettings, saveUser, type ActionState } from "@/app/(app)/actions";

function Msg({ s }: { s: ActionState }) {
  if (!s) return null;
  return s.error ? <p className="text-sm text-red-600">{s.error}</p> : <p className="text-sm text-emerald-700">{s.ok}</p>;
}

type Settings = { shopName: string; shopPhone: string; shopAddress: string; invoiceFooter: string; allowNegativeStock: boolean; expenseCategories: string[]; incomeCategories: string[] };

export function ShopSettingsForm({ s, disabled }: { s: Settings; disabled: boolean }) {
  const { state, onSubmit, pending } = useFormAction(saveSettings);
  return (
    <form method="post" onSubmit={onSubmit} className="space-y-3">
      <fieldset disabled={disabled} className="grid gap-3 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="label">Tên cửa hàng</label><input name="shopName" defaultValue={s.shopName} className="input" /></div>
        <div><label className="label">Số điện thoại</label><input name="shopPhone" defaultValue={s.shopPhone} className="input" /></div>
        <div><label className="label">Địa chỉ</label><input name="shopAddress" defaultValue={s.shopAddress} className="input" /></div>
        <div className="sm:col-span-2"><label className="label">Lời cảm ơn cuối hóa đơn</label><input name="invoiceFooter" defaultValue={s.invoiceFooter} className="input" /></div>
        <div className="sm:col-span-2"><label className="label">Các loại chi phí (cách nhau bằng dấu phẩy)</label><input name="expenseCategories" defaultValue={s.expenseCategories.join(", ")} className="input" /></div>
        <div className="sm:col-span-2"><label className="label">Các loại thu khác (cách nhau bằng dấu phẩy)</label><input name="incomeCategories" defaultValue={s.incomeCategories.join(", ")} className="input" /></div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="allowNegativeStock" defaultChecked={s.allowNegativeStock} /> Cho phép bán khi kho không đủ hàng (tồn âm)</label>
      </fieldset>
      <Msg s={state} />
      {!disabled && <button className="btn btn-primary" disabled={pending}>Lưu cài đặt</button>}
    </form>
  );
}

export function UserForm() {
  const { state, onSubmit, pending } = useFormAction(saveUser);
  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <div><label className="label">Tên đăng nhập</label><input name="username" className="input" required placeholder="vd: nhanvien1" /></div>
      <div><label className="label">Họ tên</label><input name="name" className="input" /></div>
      <div><label className="label">Mật khẩu (để trống nếu không đổi)</label><input name="password" type="password" className="input" autoComplete="new-password" /></div>
      <div>
        <label className="label">Quyền</label>
        <select name="role" className="input"><option value="STAFF">Nhân viên (bán, nhập, thu chi)</option><option value="ADMIN">Quản trị (thêm hủy đơn, xóa phiếu, cài đặt)</option></select>
      </div>
      <div>
        <label className="label">Trạng thái</label>
        <select name="active" className="input"><option value="true">Hoạt động</option><option value="false">Khóa</option></select>
      </div>
      <div className="flex items-end"><button className="btn btn-primary" disabled={pending}>Tạo / cập nhật tài khoản</button></div>
      <div className="sm:col-span-2"><Msg s={state} /></div>
    </form>
  );
}

export function PasswordForm() {
  const { state, onSubmit, pending } = useFormAction(changePassword);
  return (
    <form method="post" onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3">
      <div><label className="label">Mật khẩu hiện tại</label><input name="current" type="password" className="input" required autoComplete="current-password" /></div>
      <div><label className="label">Mật khẩu mới</label><input name="next" type="password" className="input" required autoComplete="new-password" /></div>
      <div className="flex items-end"><button className="btn" disabled={pending}>Đổi mật khẩu</button></div>
      <div className="sm:col-span-3"><Msg s={state} /></div>
    </form>
  );
}

export function LegacyImport() {
  const [state, setState] = useState<ActionState>();
  const [pending, start] = useTransition();
  return (
    <div className="space-y-2">
      <input
        type="file"
        accept="application/json,.json"
        className="block text-sm"
        disabled={pending}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          if (!confirm(`Nhập dữ liệu từ "${file.name}"? Chỉ làm được một lần, khi database chưa có đơn hàng.`)) return;
          start(async () => {
            setState(await importLegacyAction(await file.text()));
          });
          e.target.value = "";
        }}
      />
      {pending && <p className="text-sm text-slate-500">Đang nhập dữ liệu, vui lòng chờ…</p>}
      <Msg s={state} />
    </div>
  );
}
