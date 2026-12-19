"use server";
import { requireAdmin } from "@/lib/auth";
import { requestInfo } from "@/lib/request";
import { saveTunnelConfig, startTunnel, stopTunnel, tunnelView, type TunnelMode, type TunnelView } from "@/lib/tunnel";

export type TunnelReply = { view: TunnelView; error?: string };

export async function tunnelStatus(): Promise<TunnelReply> {
  await requireAdmin();
  return { view: tunnelView() };
}

/**
 * Chỉ chỉnh được khi ngồi tại máy chủ: ai đặt được token thì có thể trỏ đường hầm vào chương trình khác trên máy này,
 * nên lộ tài khoản quản trị cũng không được phép làm từ xa.
 */
export async function controlTunnel(input: { on: boolean; mode: TunnelMode; auto: boolean; token: string; publicUrl: string }): Promise<TunnelReply> {
  await requireAdmin();
  if (!(await requestInfo()).onServer) return { view: tunnelView(), error: "Chỉ bật, tắt hoặc chỉnh được khi mở app ngay trên máy chủ, tại địa chỉ http://localhost:3000." };
  const error = saveTunnelConfig({
    mode: input.mode === "token" ? "token" : "quick",
    auto: Boolean(input.auto),
    token: String(input.token).trim(),
    publicUrl: String(input.publicUrl).trim(),
  });
  if (error) return { view: tunnelView(), error };
  stopTunnel();
  if (input.on) startTunnel();
  return { view: tunnelView() };
}
