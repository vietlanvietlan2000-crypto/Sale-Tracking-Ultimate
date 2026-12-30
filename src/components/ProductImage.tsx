"use client";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "./I18nProvider";

/** Ảnh nhỏ của sản phẩm; chưa có ảnh hoặc link ảnh hỏng thì hiện chữ cái đầu */
export function ProductThumb({ src, name, className = "size-11" }: { src: string | null; name: string; className?: string }) {
  const [broken, setBroken] = useState("");
  const ref = useRef<HTMLImageElement>(null);
  // Ảnh có thể đã hỏng từ trước khi trang chạy xong, lúc đó không còn báo lỗi nữa
  useEffect(() => {
    const img = ref.current;
    if (src && img?.complete && img.naturalWidth === 0 && img.currentSrc) setBroken(src);
  }, [src]);
  if (src && broken !== src) return <img ref={ref} src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(src)} className={`${className} shrink-0 rounded-xl bg-white object-cover`} />;
  return <div className={`${className} flex shrink-0 items-center justify-center rounded-xl bg-raised font-semibold uppercase text-muted`} aria-hidden>{[...name.normalize("NFKC")][0]}</div>;
}

const MAX_SIDE = 800;

/** Thu nhỏ và nén ảnh ngay trên máy người dùng. Việc vẽ lại cũng xóa vị trí chụp và thông tin máy ảnh kèm trong file. */
async function shrink(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const cx = canvas.getContext("2d")!;
  cx.fillStyle = "#fff"; // JPEG không có nền trong suốt
  cx.fillRect(0, 0, canvas.width, canvas.height);
  cx.imageSmoothingQuality = "high";
  cx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.8));
  if (!blob) throw new Error("toBlob");
  return new File([blob], "image.jpg", { type: "image/jpeg" });
}

/**
 * Ô ảnh trong form sản phẩm và bảng tính giá order: chọn file, chụp, kéo thả hoặc dán. Gửi kèm form ở hai ô `image` (ảnh mới) và `imageUrl` (link đang dùng).
 * Ảnh chỉ được tải lên kho khi bấm Lưu, nên bỏ ngang không để lại file thừa.
 */
export function ImageField({ initial = "", uploads, isAdmin, allowLink = true, label }: { initial?: string; uploads: boolean; isAdmin: boolean; allowLink?: boolean; label?: string }) {
  const { t } = useI18n();
  const [url, setUrl] = useState(initial);
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const output = useRef<HTMLInputElement>(null);
  const turn = useRef(0);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const put = useCallback((file: File | null) => {
    const list = new DataTransfer();
    if (file) list.items.add(file);
    if (output.current) output.current.files = list.files;
    setPreview(file ? URL.createObjectURL(file) : "");
  }, []);

  const take = useCallback(async (file: File | undefined) => {
    if (!file) return;
    const mine = ++turn.current;
    setError("");
    setBusy(true);
    // Đang xử lý thì chưa cho gửi form, để không lưu thiếu ảnh
    picker.current?.setCustomValidity(t("Đang xử lý ảnh, chờ một chút."));
    try {
      const small = await shrink(file);
      if (mine === turn.current) put(small);
    } catch {
      if (mine === turn.current) setError(t("Không đọc được ảnh này. Hãy chọn ảnh JPG, PNG hoặc WebP."));
    } finally {
      if (mine === turn.current) {
        picker.current?.setCustomValidity("");
        setBusy(false);
      }
    }
  }, [put, t]);

  // Dán ảnh được ở bất kỳ ô nào trong hộp thoại, hoặc bất kỳ đâu trên trang nếu form không nằm trong hộp thoại
  useEffect(() => {
    if (!uploads) return;
    const area: HTMLElement = box.current?.closest("dialog") ?? document.body;
    const onPaste = (e: ClipboardEvent) => {
      if (area === document.body && document.querySelector("dialog[open]")) return;
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (!file) return;
      e.preventDefault();
      void take(file);
    };
    area.addEventListener("paste", onPaste);
    return () => area.removeEventListener("paste", onPaste);
  }, [uploads, take]);

  const shown = preview || url;
  return (
    <div ref={box} className="col-span-2">
      <span className="label">{label ?? t("Ảnh sản phẩm")}</span>
      <input ref={output} type="file" name="image" hidden tabIndex={-1} />
      <div
        className={`flex items-center gap-3 rounded-xl border border-dashed p-2.5 transition-colors ${over ? "border-accent bg-accent-soft" : "border-line"}`}
        onDragOver={(e) => { if (uploads) { e.preventDefault(); setOver(true); } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { if (uploads) { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]); } }}
      >
        {shown
          ? <ProductThumb src={shown} name="?" className={`size-20 ${busy ? "animate-pulse" : ""}`} />
          : <div className={`flex size-20 shrink-0 items-center justify-center rounded-xl bg-raised text-muted ${busy ? "animate-pulse" : ""}`} aria-hidden><ImagePlus className="size-7" strokeWidth={1.5} /></div>}
        <div className="min-w-0 flex-1 space-y-2">
          {uploads && (
            <div className="flex flex-wrap gap-2">
              <label className="btn btn-sm relative has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
                <Camera />{busy ? t("Đang xử lý…") : t(shown ? "Đổi ảnh" : "Chọn hoặc chụp ảnh")}
                <input ref={picker} type="file" accept="image/*" className="absolute inset-0 size-full cursor-pointer opacity-0" aria-label={t("Chọn hoặc chụp ảnh")} onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              {shown && <button type="button" className="btn btn-sm" onClick={() => { turn.current++; picker.current?.setCustomValidity(""); setBusy(false); setError(""); if (preview) put(null); else setUrl(""); }}><Trash2 />{t("Bỏ ảnh")}</button>}
            </div>
          )}
          {allowLink && !preview
            ? <input name="imageUrl" value={url} onChange={(e) => setUrl(e.target.value)} className="input" inputMode="url" autoComplete="off" aria-label={t("Link ảnh")} placeholder={t(uploads ? "Hoặc dán link ảnh" : "Link ảnh")} />
            : <input type="hidden" name="imageUrl" value={url} />}
          {uploads && <p className="text-xs text-muted max-sm:hidden">{t("Có thể kéo thả ảnh vào đây, hoặc dán bằng Ctrl+V.")}</p>}
          {!uploads && isAdmin && <p className="text-xs text-muted">{t("Muốn tải ảnh từ máy, hãy chạy lại cai-dat.bat và dán khóa Supabase.")}</p>}
        </div>
      </div>
      {error && <p role="alert" className="mt-1.5 text-sm text-bad">{error}</p>}
    </div>
  );
}
