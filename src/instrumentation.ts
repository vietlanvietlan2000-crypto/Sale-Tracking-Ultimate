/** Chạy một lần khi máy chủ khởi động */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { bootTunnel } = await import("./lib/tunnel");
    bootTunnel();
  }
}
