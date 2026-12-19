"use client";
import { ClipboardCheck, PackagePlus, Pencil, Plus, Truck, UserPlus } from "lucide-react";
import FormDialog, { Field } from "./FormDialog";
import { useI18n } from "./I18nProvider";
import { ImageField } from "./ProductImage";
import { addShipment, adjustStock, saveCarrier, saveCustomer, saveProduct, saveSupplier, type Created } from "@/app/(app)/actions";

export type ProductRow = { id: string; sku: string; barcode: string | null; name: string; category: string; unit: string; cost: number; price: number; stock: number; minStock: number; imageUrl: string | null; active: boolean };

export function ProductForm({ p, categories, isAdmin, uploads }: { p?: ProductRow; categories: string[]; isAdmin: boolean; uploads: boolean }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={p ? <><Pencil />{t("Sửa")}</> : <><Plus />{t("Thêm sản phẩm")}</>} triggerClass={p ? "btn btn-sm" : "btn btn-primary"} title={p ? t("Sửa: {name}", { name: p.name }) : t("Thêm sản phẩm")} action={saveProduct}>
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Tên sản phẩm *")} className="col-span-2"><input name="name" defaultValue={p?.name} className="input" required /></Field>
        <Field label={t("Mã sản phẩm (SKU)")}><input name="sku" defaultValue={p?.sku} className="input" placeholder={t("Để trống để tự sinh")} /></Field>
        <Field label={t("Mã vạch")}><input name="barcode" defaultValue={p?.barcode ?? ""} className="input" /></Field>
        <Field label={t("Nhóm hàng")}>
          <input name="category" defaultValue={p?.category} className="input" list="product-categories" />
          <datalist id="product-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        <Field label={t("Đơn vị tính")}><input name="unit" defaultValue={p?.unit ?? "cái"} className="input" /></Field>
        {isAdmin && <Field label={t("Giá vốn")}><input type="number" inputMode="decimal" min={0} step="any" name="cost" defaultValue={p?.cost ?? 0} className="input text-right" /></Field>}
        <Field label={t("Giá bán")}><input type="number" inputMode="decimal" min={0} step="any" name="price" defaultValue={p?.price ?? 0} disabled={!!p && !isAdmin} className="input text-right" /></Field>
        {!p && isAdmin && <Field label={t("Tồn kho ban đầu")}><input type="number" inputMode="decimal" step="any" name="stock" defaultValue={0} className="input text-right" /></Field>}
        <Field label={t("Tồn tối thiểu (cảnh báo)")}><input type="number" inputMode="decimal" min={0} step="any" name="minStock" defaultValue={p?.minStock ?? 0} className="input text-right" /></Field>
        <ImageField initial={p?.imageUrl ?? ""} uploads={uploads} isAdmin={isAdmin} />
        <Field label={t("Trạng thái")}>
          <select name="active" defaultValue={String(p?.active ?? true)} className="input"><option value="true">{t("Đang bán")}</option><option value="false">{t("Ngừng bán")}</option></select>
        </Field>
      </div>
    </FormDialog>
  );
}

export function StockAdjustForm({ p }: { p: ProductRow }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={<><ClipboardCheck />{t("Kiểm kê")}</>} triggerClass="btn btn-sm" title={t("Kiểm kê: {name}", { name: p.name })} action={adjustStock} submitLabel={t("Cập nhật")}>
      <input type="hidden" name="id" value={p.id} />
      <p className="text-sm text-muted">{t("Tồn trên hệ thống:")} <b className="text-text">{p.stock} {p.unit}</b>. {t("Nhập số lượng thực tế đếm được.")}</p>
      <Field label={t("Tồn thực tế")}><input type="number" inputMode="decimal" step="any" name="stock" defaultValue={p.stock} className="input text-right" required /></Field>
    </FormDialog>
  );
}

export type CustomerRow = { id: string; code: string; name: string; phone: string; address: string; creditLimit: number; openingDebt: number; note: string; active: boolean };

export function CustomerForm({ c, isAdmin }: { c?: CustomerRow; isAdmin: boolean }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={c ? <><Pencil />{t("Sửa")}</> : <><Plus />{t("Thêm khách hàng")}</>} triggerClass={c ? "btn btn-sm" : "btn btn-primary"} title={c ? t("Sửa: {name}", { name: c.name }) : t("Thêm khách hàng")} action={saveCustomer}>
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Tên khách hàng *")} className="col-span-2"><input name="name" defaultValue={c?.name} className="input" required /></Field>
        <Field label={t("Mã khách hàng")}><input name="code" defaultValue={c?.code} className="input" placeholder={t("Để trống để tự sinh")} /></Field>
        <Field label={t("Số điện thoại")}><input name="phone" defaultValue={c?.phone} className="input" /></Field>
        <Field label={t("Địa chỉ")} className="col-span-2"><input name="address" defaultValue={c?.address} className="input" /></Field>
        {isAdmin && <Field label={t("Nợ đầu kỳ")}><input type="number" inputMode="decimal" step="any" name="openingDebt" defaultValue={c?.openingDebt ?? 0} className="input text-right" /></Field>}
        {isAdmin && <Field label={t("Hạn mức nợ")}><input type="number" inputMode="decimal" min={0} step="any" name="creditLimit" defaultValue={c?.creditLimit ?? 0} className="input text-right" /></Field>}
        <Field label={t("Ghi chú")} className="col-span-2"><input name="note" defaultValue={c?.note} className="input" /></Field>
        <Field label={t("Trạng thái")}>
          <select name="active" defaultValue={String(c?.active ?? true)} className="input"><option value="true">{t("Đang giao dịch")}</option><option value="false">{t("Ngừng")}</option></select>
        </Field>
      </div>
    </FormDialog>
  );
}

export type SupplierRow = { id: string; code: string; name: string; phone: string; address: string; taxCode: string; openingDebt: number; note: string; active: boolean };

export function SupplierForm({ s, isAdmin }: { s?: SupplierRow; isAdmin: boolean }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={s ? <><Pencil />{t("Sửa")}</> : <><Plus />{t("Thêm nhà cung cấp")}</>} triggerClass={s ? "btn btn-sm" : "btn btn-primary"} title={s ? t("Sửa: {name}", { name: s.name }) : t("Thêm nhà cung cấp")} action={saveSupplier}>
      <input type="hidden" name="id" value={s?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Tên nhà cung cấp *")} className="col-span-2"><input name="name" defaultValue={s?.name} className="input" required /></Field>
        <Field label={t("Mã NCC")}><input name="code" defaultValue={s?.code} className="input" placeholder={t("Để trống để tự sinh")} /></Field>
        <Field label={t("Số điện thoại")}><input name="phone" defaultValue={s?.phone} className="input" /></Field>
        <Field label={t("Địa chỉ")} className="col-span-2"><input name="address" defaultValue={s?.address} className="input" /></Field>
        <Field label={t("Mã số thuế")}><input name="taxCode" defaultValue={s?.taxCode} className="input" /></Field>
        {isAdmin && <Field label={t("Nợ đầu kỳ (mình nợ NCC)")}><input type="number" inputMode="decimal" step="any" name="openingDebt" defaultValue={s?.openingDebt ?? 0} className="input text-right" /></Field>}
        <Field label={t("Ghi chú")} className="col-span-2"><input name="note" defaultValue={s?.note} className="input" /></Field>
        <Field label={t("Trạng thái")}>
          <select name="active" defaultValue={String(s?.active ?? true)} className="input"><option value="true">{t("Đang giao dịch")}</option><option value="false">{t("Ngừng")}</option></select>
        </Field>
      </div>
    </FormDialog>
  );
}

export type CarrierRow = { id: string; code: string; name: string; contact: string; phone: string; address: string; openingDebt: number; note: string; active: boolean };

/** Chỉ quản trị dùng. `onCreated`: khi tạo ngay trong màn hình tạo đơn. */
export function CarrierForm({ c, triggerClass, onCreated }: { c?: CarrierRow; triggerClass?: string; onCreated?: (c: Created) => void }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={c ? <><Pencil />{t("Sửa")}</> : <><Plus />{t(onCreated ? "Đối tác mới" : "Thêm đối tác vận chuyển")}</>} triggerClass={triggerClass ?? (c ? "btn btn-sm" : "btn btn-primary")} title={c ? t("Sửa: {name}", { name: c.name }) : t("Thêm đối tác vận chuyển")} action={saveCarrier} submitLabel={onCreated && t("Lưu và chọn")} onCreated={onCreated}>
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Tên đối tác vận chuyển *")} className="col-span-2"><input name="name" defaultValue={c?.name} className="input" required autoFocus autoComplete="off" placeholder={t("vd: Giao Hàng Nhanh, xe anh Tuấn")} /></Field>
        <Field label={t("Người liên hệ")}><input name="contact" defaultValue={c?.contact} className="input" autoComplete="off" /></Field>
        <Field label={t("Số điện thoại")}><input name="phone" type="tel" defaultValue={c?.phone} className="input" autoComplete="off" /></Field>
        <Field label={t("Địa chỉ")} className="col-span-2"><input name="address" defaultValue={c?.address} className="input" autoComplete="off" /></Field>
        <Field label={t("Mã đối tác")}><input name="code" defaultValue={c?.code} className="input" placeholder={t("Để trống để tự sinh")} autoComplete="off" /></Field>
        <Field label={t("Nợ đầu kỳ (mình nợ)")}><input type="number" inputMode="decimal" step="any" name="openingDebt" defaultValue={c?.openingDebt ?? 0} className="input text-right" /></Field>
        <Field label={t("Ghi chú")} className="col-span-2"><input name="note" defaultValue={c?.note} className="input" autoComplete="off" /></Field>
        {c && (
          <Field label={t("Trạng thái")}>
            <select name="active" defaultValue={String(c.active)} className="input"><option value="true">{t("Đang giao dịch")}</option><option value="false">{t("Ngừng")}</option></select>
          </Field>
        )}
      </div>
    </FormDialog>
  );
}

/** Thêm phí vận chuyển cho đơn đã lưu */
export function ShipmentForm({ order, carriers }: { order: { saleId: string } | { purchaseId: string }; carriers: { id: string; name: string }[] }) {
  const { t } = useI18n();
  return (
    <FormDialog trigger={<><Truck />{t("Thêm phí vận chuyển")}</>} triggerClass="btn btn-sm" title={t("Thêm phí vận chuyển")} action={addShipment}>
      {Object.entries(order).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Đối tác vận chuyển")} className="max-sm:col-span-2">
          <select name="carrierId" className="input" required defaultValue=""><option value="">{t("— Chọn đối tác —")}</option>{carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        </Field>
        <Field label={t("Phí vận chuyển")} className="max-sm:col-span-2"><input type="number" inputMode="decimal" min={1} step="any" name="fee" className="input no-spin text-right tabular-nums" required /></Field>
      </div>
    </FormDialog>
  );
}

type QuickProps = { mode: "sale" | "purchase"; isAdmin: boolean; query: string; triggerClass: string; triggerRef?: React.Ref<HTMLButtonElement>; onCreated: (c: Created) => void };

/** Tạo sản phẩm ngay trong màn hình tạo đơn, chỉ hỏi các ô cần thiết. `query`: chữ hoặc mã vạch đang gõ ở ô tìm kiếm. */
export function QuickProductForm({ mode, isAdmin, query, categories, allowNegativeStock, uploads, ...dialog }: QuickProps & { categories: string[]; allowNegativeStock: boolean; uploads: boolean }) {
  const { t } = useI18n();
  const text = query.trim();
  const isBarcode = /^\d{6,}$/.test(text);
  const isSale = mode === "sale";
  const number = "input no-spin text-right tabular-nums";
  return (
    <FormDialog trigger={<><PackagePlus />{t("Sản phẩm mới")}</>} title={t("Tạo sản phẩm mới")} action={saveProduct} submitLabel={t("Lưu và thêm vào đơn")} {...dialog}>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("Tên sản phẩm *")} className="col-span-2"><input name="name" defaultValue={isBarcode ? "" : text} className="input" required autoFocus autoComplete="off" /></Field>
        {!isSale && <Field label={t("Giá nhập")}><input type="number" inputMode="decimal" min={0} step="any" name="cost" placeholder="0" className={number} /></Field>}
        <Field label={t("Giá bán")}><input type="number" inputMode="decimal" min={0} step="any" name="price" placeholder="0" className={number} /></Field>
        {isSale && isAdmin && <Field label={t("Tồn kho ban đầu")}><input type="number" inputMode="decimal" min={0} step="any" name="stock" placeholder="0" className={number} /></Field>}
        {isSale && isAdmin && <Field label={t("Giá vốn")}><input type="number" inputMode="decimal" min={0} step="any" name="cost" placeholder="0" className={number} /></Field>}
        <Field label={t("Đơn vị tính")}><input name="unit" defaultValue="cái" className="input" /></Field>
        <Field label={t("Mã sản phẩm (SKU)")}><input name="sku" className="input" placeholder={t("Để trống để tự sinh")} autoComplete="off" /></Field>
        <Field label={t("Mã vạch")}><input name="barcode" defaultValue={isBarcode ? text : ""} className="input" autoComplete="off" /></Field>
        <Field label={t("Nhóm hàng")}>
          <input name="category" className="input" list="quick-product-categories" />
          <datalist id="quick-product-categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
        </Field>
        {uploads && <ImageField uploads isAdmin={isAdmin} allowLink={false} />}
      </div>
      {!isSale && <p className="text-sm text-muted">{t("Nhập số lượng ở đơn mua. Tồn kho tự tăng khi lưu đơn.")}</p>}
      {isSale && !allowNegativeStock && (
        <p className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">
          {t(isAdmin ? "Nhập tồn kho ban đầu đủ số lượng bán, nếu không đơn sẽ báo thiếu hàng." : "Sản phẩm mới có tồn kho bằng 0. Cần tạo đơn mua để nhập hàng trước thì mới lưu được đơn bán.")}
        </p>
      )}
    </FormDialog>
  );
}

/** Tạo khách hàng (đơn bán) hoặc nhà cung cấp (đơn mua) ngay trong màn hình tạo đơn */
export function QuickPartyForm({ mode, isAdmin, query, ...dialog }: QuickProps) {
  const { t } = useI18n();
  const text = query.trim();
  const isPhone = /^\+?[\d\s.-]{8,}$/.test(text);
  const isSale = mode === "sale";
  return (
    <FormDialog trigger={<><UserPlus />{t(isSale ? "Khách mới" : "NCC mới")}</>} title={t(isSale ? "Tạo khách hàng mới" : "Tạo nhà cung cấp mới")} action={isSale ? saveCustomer : saveSupplier} submitLabel={t("Lưu và chọn")} {...dialog}>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t(isSale ? "Tên khách hàng *" : "Tên nhà cung cấp *")} className="col-span-2"><input name="name" defaultValue={isPhone ? "" : text} className="input" required autoFocus autoComplete="off" /></Field>
        <Field label={t("Số điện thoại")} className={isSale && !isAdmin ? "col-span-2" : ""}><input name="phone" type="tel" defaultValue={isPhone ? text : ""} className="input" autoComplete="off" /></Field>
        {isSale
          ? isAdmin && <Field label={t("Hạn mức nợ")}><input type="number" inputMode="decimal" min={0} step="any" name="creditLimit" placeholder="0" className="input no-spin text-right tabular-nums" /></Field>
          : <Field label={t("Mã số thuế")}><input name="taxCode" className="input" autoComplete="off" /></Field>}
        <Field label={t("Địa chỉ")} className="col-span-2"><input name="address" className="input" autoComplete="off" /></Field>
        <Field label={t("Ghi chú")} className="col-span-2"><input name="note" className="input" autoComplete="off" /></Field>
      </div>
    </FormDialog>
  );
}
