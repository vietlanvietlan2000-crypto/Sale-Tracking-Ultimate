"use client";
import { useMemo, useRef, useState, useTransition } from "react";
import type { ActionState, OrderPayload } from "@/app/(app)/actions";

export type ProductOpt = { id: string; sku: string; barcode: string | null; name: string; unit: string; price: number; cost: number; stock: number };
export type PartyOpt = { id: string; code: string; name: string; phone: string; debt: number };

type Line = { key: number; productId: string; quantity: number; price: number };

const fmt = (v: number) => new Intl.NumberFormat("vi-VN").format(Math.round(v));
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase();

export default function OrderForm({
  mode,
  products,
  parties,
  today,
  submit,
}: {
  mode: "sale" | "purchase";
  products: ProductOpt[];
  parties: PartyOpt[];
  today: string;
  submit: (p: OrderPayload) => Promise<ActionState>;
}) {
  const isSale = mode === "sale";
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const [lines, setLines] = useState<Line[]>([]);
  const [query, setQuery] = useState("");
  const [showList, setShowList] = useState(false);
  const [partyId, setPartyId] = useState("");
  const [partyQuery, setPartyQuery] = useState("");
  const [guestName, setGuestName] = useState("");
  const [date, setDate] = useState(today);
  const [discount, setDiscount] = useState(0);
  const [paid, setPaid] = useState<number | null>(null);
  const [method, setMethod] = useState<"CASH" | "BANK">("CASH");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [updateCost, setUpdateCost] = useState(true);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const keyRef = useRef(1);
  const searchRef = useRef<HTMLInputElement>(null);

  const subtotal = lines.reduce((s, l) => s + l.quantity * l.price, 0);
  const disc = isSale ? Math.min(Math.max(discount, 0), subtotal) : 0;
  const total = subtotal - disc;
  const paidValue = paid ?? total;
  const remaining = total - paidValue;
  const party = parties.find((p) => p.id === partyId);

  const results = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return products.slice(0, 30);
    return products.filter((p) => norm(`${p.name} ${p.sku} ${p.barcode ?? ""}`).includes(q)).slice(0, 30);
  }, [query, products]);

  const partyResults = useMemo(() => {
    const q = norm(partyQuery.trim());
    return parties.filter((p) => !q || norm(`${p.name} ${p.code} ${p.phone}`).includes(q)).slice(0, 20);
  }, [partyQuery, parties]);

  function addProduct(p: ProductOpt) {
    setLines((ls) => {
      const found = ls.find((l) => l.productId === p.id);
      if (found) return ls.map((l) => (l === found ? { ...l, quantity: l.quantity + 1 } : l));
      return [...ls, { key: keyRef.current++, productId: p.id, quantity: 1, price: isSale ? p.price : p.cost }];
    });
    setQuery("");
    setShowList(false);
    searchRef.current?.focus();
  }

  function onSearchKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const q = query.trim();
    // Máy quét mã vạch gõ mã rồi nhấn Enter: khớp đúng mã vạch/SKU thì thêm ngay
    const exact = products.find((p) => p.barcode === q || p.sku.toLowerCase() === q.toLowerCase());
    if (exact) return addProduct(exact);
    if (results.length === 1) addProduct(results[0]);
  }

  function update(key: number, patch: Partial<Line>) {
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  }

  function save() {
    setError("");
    if (!lines.length) return setError("Chưa có sản phẩm nào.");
    start(async () => {
      const res = await submit({
        date,
        partyId,
        guestName,
        items: lines.map(({ productId, quantity, price }) => ({ productId, quantity, price })),
        discount: disc,
        paid: paidValue,
        method,
        dueDate,
        note,
        updateCost,
      });
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="card">
        <div className="relative border-b border-slate-100 p-3">
          <input
            ref={searchRef}
            className="input"
            placeholder="🔍 Tìm sản phẩm theo tên, mã, hoặc quét mã vạch rồi Enter…"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setShowList(true); }}
            onFocus={() => setShowList(true)}
            onBlur={() => setTimeout(() => setShowList(false), 150)}
            onKeyDown={onSearchKey}
            autoFocus
          />
          {showList && (
            <div className="absolute inset-x-3 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
              {results.length === 0 && <div className="p-3 text-sm text-slate-500">Không tìm thấy sản phẩm.</div>}
              {results.map((p) => (
                <button
                  type="button"
                  key={p.id}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => addProduct(p)}
                  className="flex w-full items-center justify-between gap-3 border-b border-slate-50 px-3 py-2 text-left text-sm hover:bg-brand-50"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.name}</span>
                    <span className="text-xs text-slate-500">{p.sku}{p.barcode ? ` · ${p.barcode}` : ""}</span>
                  </span>
                  <span className="shrink-0 text-right text-xs">
                    <span className="block font-medium">{fmt(isSale ? p.price : p.cost)} ₫</span>
                    <span className={p.stock <= 0 ? "text-red-600" : "text-slate-500"}>Tồn: {p.stock} {p.unit}</span>
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Sản phẩm</th>
                <th className="num w-28">Số lượng</th>
                <th className="num w-36">{isSale ? "Đơn giá" : "Giá nhập"}</th>
                <th className="num">Thành tiền</th>
                <th className="w-8"></th>
              </tr>
            </thead>
            <tbody>
              {lines.length === 0 && (
                <tr><td colSpan={5} className="py-10 text-center text-slate-500">Tìm và chọn sản phẩm ở ô phía trên.</td></tr>
              )}
              {lines.map((l) => {
                const p = byId.get(l.productId)!;
                const low = isSale && l.quantity > p.stock;
                return (
                  <tr key={l.key}>
                    <td>
                      <div className="font-medium">{p.name}</div>
                      <div className={`text-xs ${low ? "text-red-600" : "text-slate-500"}`}>{p.sku} · Tồn {p.stock} {p.unit}{low ? " — không đủ hàng" : ""}</div>
                    </td>
                    <td><input type="number" min={0} step="any" className="input text-right" value={l.quantity} onChange={(e) => update(l.key, { quantity: Number(e.target.value) })} /></td>
                    <td><input type="number" min={0} step="any" className="input text-right" value={l.price} onChange={(e) => update(l.key, { price: Number(e.target.value) })} /></td>
                    <td className="num font-medium">{fmt(l.quantity * l.price)}</td>
                    <td><button type="button" className="text-lg text-slate-400 hover:text-red-600" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} aria-label="Xóa dòng">×</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card card-pad space-y-3 self-start lg:sticky lg:top-4">
        <div>
          <label className="label">Ngày</label>
          <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="relative">
          <label className="label">{isSale ? "Khách hàng" : "Nhà cung cấp"}</label>
          {party ? (
            <div className="flex items-center justify-between rounded-lg border border-brand-100 bg-brand-50 px-3 py-2 text-sm">
              <span>
                <span className="font-medium">{party.name}</span>
                <span className="block text-xs text-slate-500">{party.code}{party.phone ? ` · ${party.phone}` : ""} · Nợ hiện tại: {fmt(party.debt)} ₫</span>
              </span>
              <button type="button" className="text-slate-400 hover:text-slate-700" onClick={() => setPartyId("")}>×</button>
            </div>
          ) : (
            <>
              <input className="input" placeholder={isSale ? "Tìm khách (để trống = khách lẻ)" : "Tìm nhà cung cấp"} value={partyQuery} onChange={(e) => setPartyQuery(e.target.value)} />
              {partyQuery && (
                <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                  {partyResults.length === 0 && <div className="p-3 text-sm text-slate-500">Không tìm thấy.</div>}
                  {partyResults.map((p) => (
                    <button type="button" key={p.id} onClick={() => { setPartyId(p.id); setPartyQuery(""); }} className="block w-full border-b border-slate-50 px-3 py-2 text-left text-sm hover:bg-brand-50">
                      <span className="font-medium">{p.name}</span> <span className="text-xs text-slate-500">{p.code} {p.phone}</span>
                    </button>
                  ))}
                </div>
              )}
              {isSale && !partyQuery && (
                <input className="input mt-2" placeholder="Tên khách lẻ (không bắt buộc)" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
              )}
            </>
          )}
        </div>

        <div className="space-y-1.5 border-t border-slate-100 pt-3 text-sm">
          <div className="flex justify-between"><span className="text-slate-500">Tổng tiền hàng</span><span className="tabular-nums">{fmt(subtotal)} ₫</span></div>
          {isSale && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-500">Chiết khấu</span>
              <input type="number" min={0} className="input w-36 text-right" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} />
            </div>
          )}
          <div className="flex justify-between text-base font-semibold"><span>Cần thanh toán</span><span className="tabular-nums text-brand-700">{fmt(total)} ₫</span></div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="col-span-2">
            <label className="label">{isSale ? "Khách trả" : "Đã trả NCC"}</label>
            <input type="number" min={0} className="input text-right" value={paidValue} onChange={(e) => setPaid(Number(e.target.value))} />
          </div>
          <div>
            <label className="label">Hình thức</label>
            <select className="input" value={method} onChange={(e) => setMethod(e.target.value as "CASH" | "BANK")}>
              <option value="CASH">Tiền mặt</option>
              <option value="BANK">Chuyển khoản</option>
            </select>
          </div>
          <div>
            <label className="label">Hạn thanh toán</label>
            <input type="date" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={remaining <= 0} />
          </div>
        </div>
        {remaining > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">Còn nợ: <b>{fmt(remaining)} ₫</b>{party ? "" : isSale ? " — hãy chọn khách hàng để ghi nợ." : " — hãy chọn nhà cung cấp."}</p>
        )}
        {!isSale && (
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={updateCost} onChange={(e) => setUpdateCost(e.target.checked)} />
            Cập nhật giá vốn (bình quân)
          </label>
        )}
        <div>
          <label className="label">Ghi chú</label>
          <textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="button" className="btn btn-primary w-full py-2.5" disabled={pending} onClick={save}>
          {pending ? "Đang lưu…" : isSale ? "Lưu đơn bán" : "Lưu đơn mua"}
        </button>
      </div>
    </div>
  );
}
