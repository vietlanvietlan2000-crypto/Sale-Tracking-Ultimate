import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/services";
import { PageHeader } from "@/components/ui";
import { LegacyImport, PasswordForm, ShopSettingsForm, UserForm } from "@/components/SettingsForms";

export default async function SettingsPage() {
  const user = await requireUser();
  const isAdmin = user.role === "ADMIN";
  const [settings, users] = await Promise.all([getSettings(), isAdmin ? prisma.user.findMany({ orderBy: { createdAt: "asc" } }) : []]);
  return (
    <>
      <PageHeader title="Cài đặt" />
      <div className="space-y-4">
        <section className="card card-pad">
          <h2 className="mb-3 font-semibold">Thông tin cửa hàng</h2>
          <ShopSettingsForm s={settings} disabled={!isAdmin} />
        </section>
        {isAdmin && (
          <section className="card card-pad">
            <h2 className="mb-3 font-semibold">Tài khoản nhân viên</h2>
            <table className="table mb-4">
              <thead><tr><th>Tên đăng nhập</th><th>Họ tên</th><th>Quyền</th><th>Trạng thái</th></tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}><td>{u.username}</td><td>{u.name}</td><td>{u.role === "ADMIN" ? "Quản trị" : "Nhân viên"}</td><td>{u.active ? "Hoạt động" : "Đã khóa"}</td></tr>
                ))}
              </tbody>
            </table>
            <UserForm />
          </section>
        )}
        <section className="card card-pad">
          <h2 className="mb-3 font-semibold">Đổi mật khẩu của bạn</h2>
          <PasswordForm />
        </section>
        {isAdmin && (
          <section className="card card-pad">
            <h2 className="mb-1 font-semibold">Chuyển dữ liệu từ app Sale-Tracking cũ</h2>
            <p className="mb-3 text-sm text-slate-600">
              Trong app cũ, vào <b>Cài đặt dữ liệu → Sao lưu trên thiết bị</b> để tải file <code>so-kho-….json</code>, rồi chọn file đó ở đây.
              Sản phẩm, khách hàng, nhà cung cấp, đơn bán, đơn mua, chi phí và lịch sử thu/trả nợ sẽ được chuyển sang.
            </p>
            <LegacyImport />
          </section>
        )}
      </div>
    </>
  );
}
