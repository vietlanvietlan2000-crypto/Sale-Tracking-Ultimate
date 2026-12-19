"use client";
export default function PrintButton({ label = "🖨️ In" }: { label?: string }) {
  return <button type="button" className="btn" onClick={() => window.print()}>{label}</button>;
}
