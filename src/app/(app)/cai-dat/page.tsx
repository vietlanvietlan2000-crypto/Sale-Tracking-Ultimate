import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n-server";
import { getSettings } from "@/lib/services";
import { PageHeader } from "@/components/ui";
import TunnelCard from "@/components/TunnelCard";
import { requestInfo } from "@/lib/request";
import { tunnelView } from "@/lib/tunnel";
import { LegacyImport, PasswordForm, ShopSettingsForm, UserForm } from "@/components/SettingsForms";

export default async function SettingsPage() {
  const user = await requireUser();
  const { t } = await getI18n();
  const isAdmin = user.role === "ADMIN";
  const { onServer } = await requestInfo();
  const [settings, users] = await Promise.all([getSettings(), isAdmin ? prisma.user.findMany({ orderBy: { createdAt: "asc" } }) : []]);
  return (
    <>
      <PageHeader title={t("Cài đặt")} />
      <div className="space-y-4">
        <section className="card card-pad">
          <h2 className="card-title mb-3">{t("Thông tin cửa hàng")}</h2>
          <ShopSettingsForm s={settings} disabled={!isAdmin} />
        </section>
        {isAdmin && (
          <section className="card card-pad">
            <h2 className="card-title mb-3">{t("Tài khoản nhân viên")}</h2>
            <table className="table stack mb-5">
              <thead><tr><th>{t("Tên đăng nhập")}</th><th>{t("Họ tên")}</th><th>{t("Quyền")}</th><th>{t("Trạng thái")}</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}><td data-label={t("Tên đăng nhập")} className="font-medium">{u.username}</td><td data-label={t("Họ tên")}>{u.name}</td><td data-label={t("Quyền")}>{t(u.role === "ADMIN" ? "Quản trị" : "Nhân viên")}</td><td><span className={`badge ${u.active ? "badge-good" : "badge-mute"}`}>{t(u.active ? "Hoạt động" : "Đã khóa")}</span></td></tr>
                ))}
              </tbody>
            </table>
            <UserForm />
          </section>
        )}
        {isAdmin && (
          <section className="card card-pad">
            <h2 className="card-title mb-1">{t("Truy cập qua internet (Cloudflare Tunnel)")}</h2>
            <p className="mb-4 max-w-prose text-sm text-muted">{t("Nhân viên ở chi nhánh khác mở app bằng một địa chỉ https, không cần cài gì và không phải mở cổng trên modem. Máy chủ phải đang bật và có mạng.")}</p>
            <TunnelCard initial={tunnelView()} onServer={onServer} />
          </section>
        )}
        <section className="card card-pad">
          <h2 className="card-title mb-3">{t("Đổi mật khẩu của bạn")}</h2>
          <PasswordForm />
        </section>
        {isAdmin && (
          <section className="card card-pad">
            <h2 className="card-title mb-1">{t("Chuyển dữ liệu từ app Sale-Tracking cũ")}</h2>
            <p className="mb-3 max-w-prose text-sm text-muted">{t("Trong app cũ, vào Cài đặt dữ liệu, chọn Sao lưu trên thiết bị để tải file so-kho-….json, rồi chọn file đó ở đây. Sản phẩm, khách hàng, nhà cung cấp, đơn bán, đơn mua, chi phí và lịch sử thu/trả nợ sẽ được chuyển sang.")}</p>
            <LegacyImport />
          </section>
        )}
      </div>
    </>
  );
}
