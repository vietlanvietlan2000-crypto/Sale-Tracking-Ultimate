"use client";
import { useEffect, useRef } from "react";

type Node = { x: number; y: number; vx: number; vy: number; r: number };
type Packet = { a: Node; b: Node; k: number };
type Stream = { x: number; y: number; v: number; len: number; s: string[] };

const GLYPHS = "0123456789₫%+-=#<>/";
const LINK = 150;
const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

/** Nền động kiểu AI Bench: mạng hạt nối nhau và dòng số rơi; giao diện LYN thì là các nét và chấm tròn trôi nhẹ. Đứng yên khi tắt hiệu ứng, trên điện thoại hoặc máy đặt giảm chuyển động. */
export default function Background() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const cx = cv?.getContext("2d");
    if (!cv || !cx) return;
    const root = document.documentElement;
    const still = matchMedia("(prefers-reduced-motion: reduce), (max-width: 1023px)");
    let W = 0, H = 0, raf = 0, last = 0, c1 = "", c2 = "", lyn = false;
    let nodes: Node[] = [], packets: Packet[] = [], streams: Stream[] = [];

    const newStream = (anywhere: boolean): Stream => ({
      x: Math.floor((Math.random() * W) / 18) * 18 + 6,
      y: anywhere ? Math.random() * H : -Math.random() * H * 0.5,
      v: 1.2 + Math.random() * 2.6,
      len: 8 + Math.floor(Math.random() * 16),
      s: Array.from({ length: 24 }, glyph),
    });

    const drift = (p: Node) => {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > W) p.vx *= -1;
      if (p.y < 0 || p.y > H) p.vy *= -1;
    };

    function draw(move: boolean) {
      if (!cx) return;
      cx.clearRect(0, 0, W, H);
      if (lyn) {
        cx.lineCap = "round";
        nodes.forEach((p, i) => {
          if (i % 2) return;
          if (move) drift(p);
          const size = p.r * 5, angle = i + p.x / 160;
          const dx = i % 4 ? 0 : Math.cos(angle) * size, dy = i % 4 ? 0 : Math.sin(angle) * size;
          cx.strokeStyle = `rgba(${i % 6 ? c1 : c2},${i % 6 ? 0.14 : 0.4})`;
          cx.lineWidth = size;
          cx.beginPath();
          cx.moveTo(p.x - dx, p.y - dy);
          cx.lineTo(p.x + dx, p.y + dy);
          cx.stroke();
        });
        return;
      }
      cx.font = "13px Consolas, monospace";
      streams.forEach((st, k) => {
        if (move) {
          st.y += st.v;
          if (Math.random() < 0.05) st.s[Math.floor(Math.random() * st.s.length)] = glyph();
        }
        for (let i = 0; i < st.len; i++) {
          const y = st.y - i * 16;
          if (y < -16 || y > H + 16) continue;
          cx.fillStyle = i === 0 ? `rgba(${c1},.75)` : `rgba(${i % 5 === 0 ? c2 : c1},${(0.32 * (1 - i / st.len)).toFixed(3)})`;
          cx.fillText(st.s[i % st.s.length], st.x, y);
        }
        if (st.y - st.len * 16 > H) streams[k] = newStream(false);
      });
      if (move) nodes.forEach(drift);
      cx.lineWidth = 1;
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d > LINK) continue;
        cx.strokeStyle = `rgba(${c1},${(0.5 * (1 - d / LINK)).toFixed(3)})`;
        cx.beginPath();
        cx.moveTo(a.x, a.y);
        cx.lineTo(b.x, b.y);
        cx.stroke();
        if (move && packets.length < 24 && Math.random() < 0.003) packets.push({ a, b, k: 0 });
      }
      const dot = (x: number, y: number, r: number, color: string) => {
        cx.fillStyle = color;
        cx.beginPath();
        cx.arc(x, y, r, 0, 6.283);
        cx.fill();
      };
      for (const p of nodes) dot(p.x, p.y, p.r, `rgba(${c1},.75)`);
      packets = packets.filter((p) => p.k <= 1);
      for (const p of packets) {
        if (move) p.k += 0.025;
        const x = p.a.x + (p.b.x - p.a.x) * p.k, y = p.a.y + (p.b.y - p.a.y) * p.k;
        dot(x, y, 7, `rgba(${c2},.22)`);
        dot(x, y, 2.4, `rgba(${c2},.95)`);
      }
    }

    // ~30 hình/giây cho nhẹ máy; trình duyệt tự dừng khi tab bị ẩn
    function loop(ts: number) {
      raf = requestAnimationFrame(loop);
      if (ts - last < 33) return;
      last = ts;
      draw(true);
    }

    function start() {
      cancelAnimationFrame(raf);
      const css = getComputedStyle(root);
      c1 = css.getPropertyValue("--fx").trim();
      c2 = css.getPropertyValue("--fx2").trim();
      lyn = root.dataset.theme === "lyn";
      if (root.dataset.fx === "off") cx?.clearRect(0, 0, W, H);
      else if (still.matches) draw(false);
      else raf = requestAnimationFrame(loop);
    }

    function resize() {
      if (!cv || !cx) return;
      // Thanh địa chỉ trên điện thoại ẩn/hiện chỉ đổi chiều cao: không cần vẽ lại
      if (innerWidth === W && Math.abs(innerHeight - H) < 120) return;
      const ratio = Math.min(devicePixelRatio || 1, 1.5);
      W = innerWidth;
      H = innerHeight;
      cv.width = W * ratio;
      cv.height = H * ratio;
      cx.setTransform(ratio, 0, 0, ratio, 0, 0);
      nodes = Array.from({ length: Math.min(90, Math.round((W * H) / 20000)) }, () => ({
        x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.6, r: 1 + Math.random() * 1.8,
      }));
      packets = [];
      streams = Array.from({ length: Math.round(W / 70) }, () => newStream(true));
      start();
    }

    resize();
    addEventListener("resize", resize);
    const watch = new MutationObserver(start);
    watch.observe(root, { attributes: true, attributeFilter: ["data-theme", "data-fx"] });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("resize", resize);
      watch.disconnect();
    };
  }, []);

  return (
    <div className="tech-bg" aria-hidden="true">
      <div className="orb a" />
      <div className="orb b" />
      <div className="floorwrap"><div className="floor" /></div>
      <div className="horizon" />
      <div className="scan" />
      <canvas ref={ref} />
    </div>
  );
}
