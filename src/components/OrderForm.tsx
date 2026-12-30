"use client";
import { Minus, Plus, ScanBarcode, Search, Trash2, Truck, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import type { ActionState, OrderPayload } from "@/app/(app)/actions";
import { indexOf, search } from "@/lib/search";
import { CarrierForm, QuickPartyForm, QuickProductForm } from "./EntityForms";
import FundSelect, { type FundOpt } from "./FundSelect";
import { useI18n } from "./I18nProvider";
import MoneyInput from "./MoneyInput";
import { ProductThumb } from "./ProductImage";

export type ProductOpt = { id: string; sku: string; barcode: string | null; name: string; unit: string; price: number; cost: number; stock: number; imageUrl: string | null };
export type PartyOpt = { id: string; code: string; name: string; phone: string; debt: number };
export type CarrierOpt = { id: string; name: string; code: string };

/** price: null khi chưa gõ giá, lúc đó lấy giá đã lưu của sản phẩm (hiện mờ trong ô) */
type Line = { key: number; productId: string; quantity: number; price: number | null };

/** Nội dung điền sẵn. preOrder: đang chuyển đơn đặt này thành đơn bán, deposit là tiền khách đã cọc. */
export type OrderStart = { lines: Omit<Line, "key">[]; partyId?: string; guestName?: string; discount?: number; note?: string; preOrder?: { id: string; code: string; deposit: number } };

function merge<T extends { id: string }>(saved: T[], added: T[]) {
  const known = new Set(saved.map((x) => x.id));
  return [...saved, ...added.filter((x) => !known.has(x.id))];
}

export default function OrderForm({
  mode,
  products: savedProducts,
  parties: savedParties,
  carriers: savedCarriers,
  accounts,
  categories,
  isAdmin,
  allowNegativeStock,
  uploads,
  today,
  submit,
  start: initial,
}: {
  /** preorder: đơn đặt trước, giống đơn bán nhưng không trừ kho; "Khách trả" là tiền cọc */
  mode: "sale" | "purchase" | "preorder";
  products: ProductOpt[];
  parties: PartyOpt[];
  carriers: CarrierOpt[];
  accounts: FundOpt[];
  categories: string[];
  isAdmin: boolean;
  allowNegativeStock: boolean;
  /** Đã bật kho lưu ảnh */
  uploads: boolean;
  today: string;
  submit: (p: OrderPayload) => Promise<ActionState>;
  start?: OrderStart;
}) {
  const { t, tr, money } = useI18n();
  const isPre = mode === "preorder";
  const isSale = mode !== "purchase";
  const formMode = isSale ? "sale" : "purchase";
  const deposit = initial?.preOrder?.deposit ?? 0;
  // Vừa tạo ngay trên màn hình này; gộp vào để dùng được liền, không phải chờ danh sách từ máy chủ
  const [newProducts, setNewProducts] = useState<ProductOpt[]>([]);
  const [newParties, setNewParties] = useState<PartyOpt[]>([]);
  const [newCarriers, setNewCarriers] = useState<CarrierOpt[]>([]);
  const products = useMemo(() => merge(savedProducts, newProducts), [savedProducts, newProducts]);
  const parties = useMemo(() => merge(savedParties, newParties), [savedParties, newParties]);
  const carriers = useMemo(() => merge(savedCarriers, newCarriers), [savedCarriers, newCarriers]);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [lines, setLines] = useState<Line[]>(() => (initial?.lines ?? []).map((l, i) => ({ ...l, key: -1 - i })));
  const [shipments, setShipments] = useState<{ key: number; carrierId: string; fee: number | null; /** Quỹ trả phí; "" là chưa trả */ fund: string }[]>([]);
  const [query, setQuery] = useState("");
  const [showList, setShowList] = useState(false);
  const [partyId, setPartyId] = useState(initial?.partyId ?? "");
  const [partyQuery, setPartyQuery] = useState("");
  const [guestName, setGuestName] = useState(initial?.guestName ?? "");
  const [date, setDate] = useState(today);
  const [discount, setDiscount] = useState(initial?.discount ?? 0);
  const [paid, setPaid] = useState<number | null>(null);
  const [method, setMethod] = useState("CASH");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState(initial?.note ?? "");
  const [updateCost, setUpdateCost] = useState(true);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const keyRef = useRef(1);
  const searchRef = useRef<HTMLInputElement>(null);
  const newProductRef = useRef<HTMLButtonElement>(null);
  const newPartyRef = useRef<HTMLButtonElement>(null);

  // Trên máy tính, để sẵn con trỏ ở ô tìm kiếm cho máy quét; trên điện thoại thì không, tránh bật bàn phím
  useEffect(() => {
    if (matchMedia("(pointer: fine)").matches) searchRef.current?.focus();
  }, []);

  const savedPrice = (l: Line) => { const p = byId.get(l.productId); return (isSale ? p?.price : p?.cost) ?? 0; };
  const priceOf = (l: Line) => l.price ?? savedPrice(l);
  const subtotal = lines.reduce((s, l) => s + l.quantity * priceOf(l), 0);
  const disc = isSale ? Math.min(Math.max(discount, 0), subtotal) : 0;
  const total = subtotal - disc;
  const shippingTotal = shipments.reduce((s, x) => s + (x.fee ?? 0), 0);
  /** Còn phải trả sau khi trừ tiền đã cọc */
  const due = Math.max(total - deposit, 0);
  const paidValue = paid ?? (isPre ? 0 : due);
  const remaining = due - paidValue;
  const party = parties.find((p) => p.id === partyId);

  const productIndex = useMemo(() => indexOf(products, (p) => ({ name: p.name, codes: [p.sku, p.barcode] })), [products]);
  const partyIndex = useMemo(() => indexOf(parties, (p) => ({ name: p.name, codes: [p.code, p.phone] })), [parties]);
  const found = useMemo(() => search(productIndex, query), [query, productIndex]);
  const foundParties = useMemo(() => search(partyIndex, partyQuery), [partyQuery, partyIndex]);
  const results = found.items.slice(0, 30);
  const partyResults = foundParties.items.slice(0, 20);

  function addProduct(p: ProductOpt, price: number | null = null) {
    setLines((ls) => {
      const found = ls.find((l) => l.productId === p.id);
      if (found) return ls.map((l) => (l === found ? { ...l, quantity: l.quantity + 1 } : l));
      return [...ls, { key: keyRef.current++, productId: p.id, quantity: 1, price }];
    });
    setQuery("");
    if (matchMedia("(pointer: fine)").matches) searchRef.current?.focus();
    setShowList(false);
  }

  function onSearchKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = query.trim();
    // Máy quét mã vạch gõ mã rồi nhấn Enter: khớp đúng mã vạch/SKU thì thêm ngay
    const exact = products.find((p) => p.barcode === q || p.sku.toLowerCase() === q.toLowerCase());
    if (exact) return addProduct(exact);
    // Kết quả gần đúng thì người dùng phải tự bấm chọn
    if (results.length === 1 && !found.fuzzy) addProduct(results[0]);
  }

  function update(key: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function addShipment(carrierId = "") {
    const key = keyRef.current++;
    setShipments((xs) => {
      // Vừa tạo đối tác mới thì điền vào dòng còn trống, nếu có
      const blank = carrierId ? xs.find((x) => !x.carrierId) : undefined;
      return blank ? xs.map((x) => (x === blank ? { ...x, carrierId } : x)) : [...xs, { key, carrierId, fee: null, fund: "" }];
    });
  }
  const updateShipment = (key: number, patch: { carrierId?: string; fee?: number | null; fund?: string }) => setShipments((xs) => xs.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  function save() {
    setError("");
    if (!lines.length) return setError(t("Chưa có sản phẩm nào."));
    // Không có giá để gợi ý thì phải gõ giá; hàng tặng thì gõ số 0
    const unpriced = lines.find((l) => l.price === null && !savedPrice(l));
    if (unpriced) return setError(t(isSale ? "Chưa nhập đơn giá cho {name}. Hàng tặng thì gõ 0." : "Chưa nhập giá nhập cho {name}. Hàng tặng thì gõ 0.", { name: byId.get(unpriced.productId)?.name ?? "" }));
    if (isPre && !partyId && !guestName.trim()) return setError(tr("Hãy chọn khách hàng hoặc nhập tên người đặt."));
    const used = shipments.filter((x) => x.carrierId || x.fee);
    if (used.some((x) => !x.carrierId)) return setError(tr("Hãy chọn đối tác vận chuyển."));
    if (used.some((x) => !((x.fee ?? 0) > 0))) return setError(tr("Phí vận chuyển phải lớn hơn 0."));
    start(async () => {
      const res = await submit({
        date,
        partyId,
        guestName,
        items: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, price: priceOf(l) })),
        discount: disc,
        paid: paidValue,
        method,
        dueDate,
        note,
        updateCost,
        preOrderId: initial?.preOrder?.id,
        shipments: used.map((x) => ({ carrierId: x.carrierId, fee: x.fee ?? 0, fund: x.fund })),
      });
      if (res?.error) setError(tr(res.error));
      if (res?.goto) {
        // Mở hẳn trang hóa đơn: redirect() trong server action đôi khi làm màn hình kẹt ở "Đang lưu…" dù đơn đã lưu.
        // replace: bấm Back không quay lại đơn vừa lưu, tránh lưu trùng.
        location.replace(res.goto);
        await new Promise(() => {}); // giữ nút lưu bị khóa tới khi trang mới mở
      }
    });
  }

  const saveButton = (
    <button type="button" className="btn btn-primary min-h-12 flex-1 text-base sm:min-h-12 lg:w-full" disabled={pending} onClick={save}>
      {pending ? t("Đang lưu…") : t(isPre ? "Lưu đơn đặt" : isSale ? "Lưu đơn bán" : "Lưu đơn mua")}
    </button>
  );
  const popup = "absolute inset-x-0 top-full z-20 mt-2 overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface shadow-xl";

  return (
    <div className="grid grid-cols-1 gap-4 pb-24 lg:grid-cols-[minmax(0,1fr)_360px] lg:pb-0">
      <div className="card self-start">
        <div className="flex flex-wrap gap-2 border-b border-line p-3 sm:flex-nowrap sm:gap-3 sm:p-4">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
            <input
              ref={searchRef}
              className="input min-h-12 px-11 sm:min-h-12"
              placeholder={t("Tìm hoặc quét sản phẩm")}
              aria-label={t("Tìm hoặc quét sản phẩm")}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setShowList(true); }}
              onFocus={() => setShowList(true)}
              onBlur={() => setTimeout(() => { if (document.activeElement !== searchRef.current) setShowList(false); }, 150)}
              onKeyDown={onSearchKey}
            />
            <ScanBarcode className="pointer-events-none absolute right-3.5 top-1/2 size-5 -translate-y-1/2 text-muted" />
            {showList && (
              <div className={`${popup} max-h-80`}>
                {(results.length === 0 || found.fuzzy) && (
                  <div className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-muted">
                    {t(found.fuzzy ? "Không có kết quả khớp hẳn. Gần giống:" : "Không tìm thấy sản phẩm.")}
                    <button type="button" className="link cursor-pointer" onMouseDown={(e) => e.preventDefault()} onClick={() => newProductRef.current?.click()}>{t("Tạo sản phẩm mới")}</button>
                  </div>
                )}
                {results.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => addProduct(p)}
                    className="flex w-full cursor-pointer items-center justify-between gap-3 border-b border-line px-4 py-3 text-left text-sm last:border-0 hover:bg-raised"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <ProductThumb src={p.imageUrl} name={p.name} className="size-10" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{p.name}</span>
                        <span className="block truncate text-xs text-muted">{p.sku}{p.barcode ? `, ${p.barcode}` : ""}</span>
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-medium tabular-nums">{money(isSale ? p.price : p.cost)}</span>
                      <span className={`text-xs ${p.stock <= 0 ? "text-bad" : "text-muted"}`}>{t("Tồn {n}", { n: `${p.stock} ${p.unit}` })}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <QuickProductForm
            mode={formMode}
            isAdmin={isAdmin}
            query={query}
            categories={categories}
            allowNegativeStock={allowNegativeStock}
            uploads={uploads}
            triggerClass="btn w-full sm:min-h-12 sm:w-auto"
            triggerRef={newProductRef}
            onCreated={({ product }) => {
              if (!product) return;
              setNewProducts((ps) => [...ps, product]);
              // Giữ giá vừa gõ: giá vốn do nhân viên nhập không được lưu vào sản phẩm
              addProduct(product, (isSale ? product.price : product.cost) || null);
            }}
          />
        </div>

        {lines.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-16 text-center text-sm text-muted">
            <ScanBarcode className="size-9 opacity-60" strokeWidth={1.5} />
            {t("Chọn sản phẩm ở ô tìm kiếm để thêm vào đơn.")}
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {lines.map((l) => {
              const p = byId.get(l.productId)!;
              const low = isSale && !isPre && l.quantity > p.stock;
              return (
                <li key={l.key} className="rise grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto_8.5rem_8rem_auto]">
                  <div className="col-span-2 flex min-w-0 items-center gap-3 sm:col-span-1">
                    <ProductThumb src={p.imageUrl} name={p.name} />
                    <div className="min-w-0">
                    <div className="font-medium">{p.name}</div>
                    <div className={`text-xs ${low ? "text-bad" : "text-muted"}`}>{p.sku}, {t("Tồn {n}", { n: `${p.stock} ${p.unit}` })}{low ? ` (${t("không đủ hàng")})` : ""}</div>
                    </div>
                  </div>
                  <button type="button" className="icon-btn justify-self-end text-muted hover:bg-bad-soft hover:text-bad sm:order-last" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label={t("Xóa {name}", { name: p.name })}><Trash2 /></button>
                  <div className="flex items-center rounded-xl border border-line">
                    <button type="button" className="icon-btn hover:bg-raised disabled:opacity-40" disabled={l.quantity <= 1} onClick={() => update(l.key, { quantity: l.quantity - 1 })} aria-label={t("Giảm số lượng")}><Minus /></button>
                    <input type="number" inputMode="decimal" min={0} step="any" aria-label={t("Số lượng")} className="no-spin h-10 w-12 bg-transparent text-center font-medium tabular-nums outline-none" value={l.quantity} onFocus={(e) => e.currentTarget.select()} onChange={(e) => update(l.key, { quantity: Number(e.target.value) })} />
                    <button type="button" className="icon-btn hover:bg-raised" onClick={() => update(l.key, { quantity: l.quantity + 1 })} aria-label={t("Tăng số lượng")}><Plus /></button>
                  </div>
                  <MoneyInput aria-label={t(isSale ? "Đơn giá" : "Giá nhập")} className="input col-span-2 sm:col-span-1" value={l.price} hint={savedPrice(l)} onChange={(price) => update(l.key, { price })} />
                  <div className="col-span-3 flex justify-between font-medium tabular-nums sm:col-span-1 sm:justify-end"><span className="text-sm font-normal text-muted sm:hidden">{t("Thành tiền")}</span>{money(l.quantity * priceOf(l))}</div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="card card-pad space-y-4 self-start lg:sticky lg:top-32">
        <div className="relative">
          <span className="label">{t(isSale ? "Khách hàng" : "Nhà cung cấp")}</span>
          {party ? (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-accent-soft py-2 pl-3.5 pr-1.5 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-medium">{party.name}</span>
                <span className="block text-xs text-muted">{party.phone || party.code}, {t("nợ hiện tại {money}", { money: money(party.debt) })}</span>
              </span>
              <button type="button" className="icon-btn text-muted hover:text-text" onClick={() => setPartyId("")} aria-label={t("Bỏ chọn")}><X /></button>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <input className="input min-w-0 flex-1" aria-label={t(isSale ? "Khách hàng" : "Nhà cung cấp")} placeholder={t(isSale ? "Tìm tên, số điện thoại" : "Tìm nhà cung cấp")} value={partyQuery} onChange={(e) => setPartyQuery(e.target.value)} />
                <QuickPartyForm
                  mode={formMode}
                  isAdmin={isAdmin}
                  query={partyQuery || guestName}
                  triggerClass="btn shrink-0 px-3"
                  triggerRef={newPartyRef}
                  onCreated={({ party }) => {
                    if (!party) return;
                    setNewParties((ps) => [...ps, party]);
                    setPartyId(party.id);
                    setPartyQuery("");
                    setGuestName("");
                  }}
                />
              </div>
              {partyQuery && (
                <div className={`${popup} max-h-60`}>
                  {(partyResults.length === 0 || foundParties.fuzzy) && (
                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-muted">
                      {t(foundParties.fuzzy ? "Không có kết quả khớp hẳn. Gần giống:" : "Không tìm thấy.")}
                      <button type="button" className="link cursor-pointer" onClick={() => newPartyRef.current?.click()}>{t(isSale ? "Tạo khách hàng mới" : "Tạo nhà cung cấp mới")}</button>
                    </div>
                  )}
                  {partyResults.map((p) => (
                    <button type="button" key={p.id} onClick={() => { setPartyId(p.id); setPartyQuery(""); }} className="block w-full cursor-pointer border-b border-line px-4 py-3 text-left text-sm last:border-0 hover:bg-raised">
                      <span className="font-medium">{p.name}</span> <span className="text-xs text-muted">{p.code} {p.phone}</span>
                    </button>
                  ))}
                </div>
              )}
              {isSale && !partyQuery && (
                <input className="input mt-2" aria-label={t(isPre ? "Tên người đặt" : "Tên khách lẻ (không bắt buộc)")} placeholder={t(isPre ? "Hoặc nhập tên người đặt" : "Hoặc tên khách lẻ (không bắt buộc)")} value={guestName} onChange={(e) => setGuestName(e.target.value)} />
              )}
            </>
          )}
        </div>

        <div className="space-y-2.5 border-t border-line pt-4 text-sm">
          <div className="flex justify-between"><span className="text-muted">{t("Tổng tiền hàng")}</span><span className="tabular-nums">{money(subtotal)}</span></div>
          {isSale && (
            <label className="flex items-center justify-between gap-2">
              <span className="text-muted">{t("Chiết khấu")}</span>
              <MoneyInput className="input max-w-36" value={discount} onChange={(v) => setDiscount(v ?? 0)} />
            </label>
          )}
          {deposit > 0 && (
            <>
              <div className="flex justify-between"><span className="text-muted">{t("Tổng cộng")}</span><span className="tabular-nums">{money(total)}</span></div>
              <div className="flex justify-between text-good"><span>{t("Đã cọc")}</span><span className="tabular-nums">−{money(deposit)}</span></div>
            </>
          )}
          <div className="flex items-baseline justify-between"><span className="font-medium">{t(isPre ? "Tổng cộng" : "Cần thanh toán")}</span><span className="text-2xl font-bold tabular-nums">{money(due)}</span></div>
          {deposit > total && <p className="rounded-xl bg-bad-soft px-3.5 py-2.5 text-bad">{tr("Tiền khách đã cọc lớn hơn tổng đơn. Hãy kiểm tra lại số lượng và giá.")}</p>}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className="label">{t(isPre ? "Khách đặt cọc" : isSale ? "Khách trả" : "Đã trả NCC")}</span>
            <MoneyInput className="input" value={isPre ? paid : paidValue} onChange={(v) => setPaid(v ?? 0)} />
          </label>
          <label>
            <span className="label">{t(isSale ? "Thu vào" : "Chi từ")}</span>
            <FundSelect accounts={accounts} value={method} onChange={(e) => setMethod(e.target.value)} />
          </label>
          <label>
            <span className="label">{t("Ngày")}</span>
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
          <label>
            <span className="label">{t(isPre ? "Dự kiến hàng về" : "Hạn thanh toán")}</span>
            <input type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={!isPre && remaining <= 0} />
          </label>
        </div>
        {isPre && lines.length > 0 && <p className="flex justify-between gap-3 rounded-xl bg-accent-soft px-3.5 py-2.5 text-sm"><span>{t("Còn lại khi giao hàng")}</span><b className="tabular-nums">{money(remaining)}</b></p>}
        {!isPre && remaining > 0 && (
          <p className="rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm text-warn">{t("Còn nợ")}: <b>{money(remaining)}</b>. {party ? "" : t(isSale ? "Hãy chọn khách hàng để ghi nợ." : "Hãy chọn nhà cung cấp.")}</p>
        )}
        {!isPre && <fieldset className="space-y-2.5 border-t border-line pt-4">
          <legend className="sr-only">{t("Chi phí vận chuyển")}</legend>
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-2 font-semibold" aria-hidden><Truck className="size-4 text-accent-text" />{t("Chi phí vận chuyển")}</span>
            {shipments.length > 0
              ? <span className="font-semibold tabular-nums">{money(shippingTotal)}</span>
              : carriers.length > 0 && <button type="button" className="btn btn-sm" onClick={() => addShipment()}><Plus />{t("Chọn đối tác")}</button>}
          </div>
          {shipments.map((x) => (
            <div key={x.key} className="rise flex flex-wrap items-center gap-2">
              <select className="input min-w-0 flex-1" aria-label={t("Đối tác vận chuyển")} value={x.carrierId} onChange={(e) => updateShipment(x.key, { carrierId: e.target.value })}>
                <option value="">{t("— Chọn đối tác —")}</option>
                {carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <MoneyInput className="input max-w-28" aria-label={t("Phí vận chuyển")} placeholder={t("Phí")} value={x.fee} onChange={(fee) => updateShipment(x.key, { fee })} />
              <button type="button" className="icon-btn -mx-1.5 text-muted hover:bg-bad-soft hover:text-bad" onClick={() => setShipments((xs) => xs.filter((y) => y.key !== x.key))} aria-label={t("Bỏ đối tác này")}><Trash2 /></button>
              <label className="flex w-full items-center gap-2 text-sm">
                <span className="shrink-0 text-muted">{t("Trả phí từ")}</span>
                <FundSelect className="input min-w-0 flex-1" accounts={accounts} none={t("Chưa trả, ghi nợ đối tác")} value={x.fund} onChange={(e) => updateShipment(x.key, { fund: e.target.value })} />
              </label>
            </div>
          ))}
          {/* Chưa dùng tới thì chỉ chiếm một dòng, để nút lưu đơn không bị đẩy khỏi màn hình */}
          {(shipments.length > 0 || carriers.length === 0) && (
            <>
              <div className="flex flex-wrap gap-2">
                {shipments.length > 0 && <button type="button" className="btn btn-sm" onClick={() => addShipment()}><Plus />{t("Chọn đối tác")}</button>}
                {isAdmin && (
                  <CarrierForm
                    triggerClass="btn btn-sm"
                    onCreated={({ carrier }) => {
                      if (!carrier) return;
                      setNewCarriers((cs) => [...cs, carrier]);
                      addShipment(carrier.id);
                    }}
                  />
                )}
              </div>
              <p className="text-xs text-muted">
                {carriers.length === 0 && !isAdmin ? t("Chưa có đối tác vận chuyển. Nhờ quản trị viên thêm trước.") : t(isSale ? "Là chi phí của cửa hàng, không cộng vào tiền khách trả." : "Là chi phí của cửa hàng, không cộng vào tiền trả NCC.")}
              </p>
            </>
          )}
        </fieldset>}
        {!isSale && (
          <label className="flex items-center gap-2.5 text-sm">
            <input type="checkbox" className="size-5 accent-accent" checked={updateCost} onChange={(e) => setUpdateCost(e.target.checked)} />
            {t("Cập nhật giá vốn (bình quân)")}
          </label>
        )}
        <label className="block">
          <span className="label">{t("Ghi chú")}</span>
          <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        {error && <p role="alert" className="hidden rounded-xl bg-bad-soft px-3.5 py-2.5 text-sm text-bad lg:block">{error}</p>}
        <div className="hidden lg:block">{saveButton}</div>
      </div>

      {/* Thanh thanh toán luôn hiện ở đáy trên điện thoại */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 lg:hidden">
        {error && <p role="alert" className="mb-2 text-sm text-bad">{error}</p>}
        <div className="flex items-center gap-4">
          <div>
            <div className="text-xs text-muted">{t("{n} mặt hàng", { n: lines.length })}</div>
            <div className="text-lg font-bold tabular-nums">{money(due)}</div>
          </div>
          {saveButton}
        </div>
      </div>
    </div>
  );
}
