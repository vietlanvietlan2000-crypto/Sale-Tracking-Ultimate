"use client";
import FormDialog, { Field } from "./FormDialog";
import { adjustStock, saveCustomer, saveProduct, saveSupplier } from "@/app/(app)/actions";

export type ProductRow = { id: string; sku: string; barcode: string | null; name: string; category: string; unit: string; cost: number; price: number; stock: number; minStock: number; imageUrl: string | null; active: boolean };

export function ProductForm({ p, categories, isAdmin }: { p?: ProductRow; categories: string[]; isAdmin: boolean }) {
  return (
    <FormDialog trigger={p ? "Sửa" : "+ Thêm sản phẩm"} triggerClass={p ? "btn btn-sm" : "btn btn-primary"} title={p ? `Sửa: ${p.name}` : "Thêm sản phẩm"} action={saveProduct}>
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tên sản phẩm *" className="col-span-2"><input name="name" defaultValue={p?.name} className="input" required /></Field>
        <Field label="Mã sản phẩm (SKU)"><input name="sku" defaultValue={p?.sku} className="input" placeholder="Để trống để tự sinh" /></Field>
        <Field label="Mã vạch"><input name="barcode" defaultValue={p?.barcode ?? ""} className="input" /></Field>
        <Field label="Nhóm hàng">
          <input name="category" defaultValue={p?.category} className="input" list="product-categories" />
          <datalist id="product-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label="Đơn vị tính"><input name="unit" defaultValue={p?.unit ?? "cái"} className="input" /></Field>
        {isAdmin && <Field label="Giá vốn"><input type="number" min={0} step="any" name="cost" defaultValue={p?.cost ?? 0} className="input text-right" /></Field>}
        <Field label="Giá bán"><input type="number" min={0} step="any" name="price" defaultValue={p?.price ?? 0} disabled={!!p && !isAdmin} className="input text-right" /></Field>
        {!p && isAdmin && <Field label="Tồn kho ban đầu"><input type="number" step="any" name="stock" defaultValue={0} className="input text-right" /></Field>}
        <Field label="Tồn tối thiểu (cảnh báo)"><input type="number" min={0} step="any" name="minStock" defaultValue={p?.minStock ?? 0} className="input text-right" /></Field>
        <Field label="Link ảnh" className="col-span-2"><input name="imageUrl" defaultValue={p?.imageUrl ?? ""} className="input" placeholder="https://…" /></Field>
        <Field label="Trạng thái">
          <select name="active" defaultValue={String(p?.active ?? true)} className="input"><option value="true">Đang bán</option><option value="false">Ngừng bán</option></select>
        </Field>
      </div>
    </FormDialog>
  );
}

export function StockAdjustForm({ p }: { p: ProductRow }) {
  return (
    <FormDialog trigger="Kiểm kê" triggerClass="btn btn-sm" title={`Kiểm kê: ${p.name}`} action={adjustStock} submitLabel="Cập nhật">
      <input type="hidden" name="id" value={p.id} />
      <p className="text-sm text-slate-600">Tồn trên hệ thống: <b>{p.stock} {p.unit}</b>. Nhập số lượng thực tế đếm được.</p>
      <Field label="Tồn thực tế"><input type="number" step="any" name="stock" defaultValue={p.stock} className="input text-right" required /></Field>
    </FormDialog>
  );
}

export type CustomerRow = { id: string; code: string; name: string; phone: string; address: string; creditLimit: number; openingDebt: number; note: string; active: boolean };

export function CustomerForm({ c, isAdmin }: { c?: CustomerRow; isAdmin: boolean }) {
  return (
    <FormDialog trigger={c ? "Sửa" : "+ Thêm khách hàng"} triggerClass={c ? "btn btn-sm" : "btn btn-primary"} title={c ? `Sửa: ${c.name}` : "Thêm khách hàng"} action={saveCustomer}>
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tên khách hàng *" className="col-span-2"><input name="name" defaultValue={c?.name} className="input" required /></Field>
        <Field label="Mã khách hàng"><input name="code" defaultValue={c?.code} className="input" placeholder="Để trống để tự sinh" /></Field>
        <Field label="Số điện thoại"><input name="phone" defaultValue={c?.phone} className="input" /></Field>
        <Field label="Địa chỉ" className="col-span-2"><input name="address" defaultValue={c?.address} className="input" /></Field>
        {isAdmin && <Field label="Nợ đầu kỳ"><input type="number" step="any" name="openingDebt" defaultValue={c?.openingDebt ?? 0} className="input text-right" /></Field>}
        {isAdmin && <Field label="Hạn mức nợ"><input type="number" min={0} step="any" name="creditLimit" defaultValue={c?.creditLimit ?? 0} className="input text-right" /></Field>}
        <Field label="Ghi chú" className="col-span-2"><input name="note" defaultValue={c?.note} className="input" /></Field>
        <Field label="Trạng thái">
          <select name="active" defaultValue={String(c?.active ?? true)} className="input"><option value="true">Đang giao dịch</option><option value="false">Ngừng</option></select>
        </Field>
      </div>
    </FormDialog>
  );
}

export type SupplierRow = { id: string; code: string; name: string; phone: string; address: string; taxCode: string; openingDebt: number; note: string; active: boolean };

export function SupplierForm({ s, isAdmin }: { s?: SupplierRow; isAdmin: boolean }) {
  return (
    <FormDialog trigger={s ? "Sửa" : "+ Thêm nhà cung cấp"} triggerClass={s ? "btn btn-sm" : "btn btn-primary"} title={s ? `Sửa: ${s.name}` : "Thêm nhà cung cấp"} action={saveSupplier}>
      <input type="hidden" name="id" value={s?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Tên nhà cung cấp *" className="col-span-2"><input name="name" defaultValue={s?.name} className="input" required /></Field>
        <Field label="Mã NCC"><input name="code" defaultValue={s?.code} className="input" placeholder="Để trống để tự sinh" /></Field>
        <Field label="Số điện thoại"><input name="phone" defaultValue={s?.phone} className="input" /></Field>
        <Field label="Địa chỉ" className="col-span-2"><input name="address" defaultValue={s?.address} className="input" /></Field>
        <Field label="Mã số thuế"><input name="taxCode" defaultValue={s?.taxCode} className="input" /></Field>
        {isAdmin && <Field label="Nợ đầu kỳ (mình nợ NCC)"><input type="number" step="any" name="openingDebt" defaultValue={s?.openingDebt ?? 0} className="input text-right" /></Field>}
        <Field label="Ghi chú" className="col-span-2"><input name="note" defaultValue={s?.note} className="input" /></Field>
        <Field label="Trạng thái">
          <select name="active" defaultValue={String(s?.active ?? true)} className="input"><option value="true">Đang giao dịch</option><option value="false">Ngừng</option></select>
        </Field>
      </div>
    </FormDialog>
  );
}
