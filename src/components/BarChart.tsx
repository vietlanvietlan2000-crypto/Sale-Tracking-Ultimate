/** Biểu đồ cột đơn giản bằng SVG, không cần thư viện */
export default function BarChart({ data, height = 180 }: { data: { label: string; value: number; title: string }[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const w = 100 / Math.max(data.length, 1);
  return (
    <div>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" className="w-full" style={{ height }} role="img" aria-label="Biểu đồ doanh thu">
        {[0.25, 0.5, 0.75].map((g) => (
          <line key={g} x1="0" x2="100" y1={height * g} y2={height * g} stroke="#e2e8f0" strokeWidth="0.3" vectorEffect="non-scaling-stroke" />
        ))}
        {data.map((d, i) => {
          const h = (d.value / max) * (height - 4);
          return (
            <rect key={i} x={i * w + w * 0.15} width={w * 0.7} y={height - h} height={h} rx="0.6" fill="#2f6fed">
              <title>{d.title}</title>
            </rect>
          );
        })}
      </svg>
      <div className="mt-1 flex text-[10px] text-slate-500">
        {data.map((d, i) => (
          <div key={i} className="truncate text-center" style={{ width: `${w}%` }}>{data.length <= 16 || i % Math.ceil(data.length / 12) === 0 ? d.label : ""}</div>
        ))}
      </div>
    </div>
  );
}
