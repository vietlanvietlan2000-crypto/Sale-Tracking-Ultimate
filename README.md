# Sale Tracking Ultimate

Phần mềm quản lý bán hàng chạy trên giao diện web: nhập **đơn bán**, **đơn mua (nhập hàng)**, **sổ quỹ thu/chi**, theo dõi **tồn kho** và **công nợ** khách hàng / nhà cung cấp. Dữ liệu lưu trong database PostgreSQL (khuyên dùng Supabase, miễn phí) nên nhiều máy, nhiều nhân viên dùng chung được và không mất khi đổi máy.

Đây là bản nâng cấp của app [Sale-Tracking](https://github.com/vietlanvietlan2000-crypto/Sale-Tracking) (một trang HTML lưu dữ liệu trong trình duyệt). Dữ liệu cũ chuyển sang được, xem phần **Chuyển dữ liệu từ app cũ** bên dưới.

## Tính năng

| Màn hình | Làm được gì |
|---|---|
| Tổng quan | Doanh thu hôm nay / tháng, lợi nhuận, tiền mặt & ngân hàng, công nợ, biểu đồ 14 ngày, hàng sắp hết |
| Đơn bán | Tìm sản phẩm không cần gõ dấu, quét mã vạch (máy quét USB), chiết khấu, khách trả một phần → tự ghi nợ, in hóa đơn |
| Đơn mua | Nhập hàng từ nhà cung cấp, tự cộng kho, tự tính lại giá vốn bình quân, ghi nợ NCC |
| Sổ quỹ | Phiếu thu / phiếu chi, tách quỹ tiền mặt và ngân hàng, tồn đầu kỳ – cuối kỳ. Tiền bán hàng, nhập hàng tự vào sổ |
| Sản phẩm & kho | Giá vốn, giá bán, tồn kho, cảnh báo sắp hết, kiểm kê điều chỉnh tồn |
| Khách hàng / NCC | Công nợ hiện tại, hạn mức, sổ chi tiết công nợ từng người, thu nợ / trả nợ một chạm |
| Báo cáo | Doanh thu, giá vốn, lợi nhuận gộp, chi phí theo loại, lợi nhuận ròng, sản phẩm bán chạy |
| Cài đặt | Thông tin cửa hàng, tài khoản nhân viên (quyền Quản trị / Nhân viên), đổi mật khẩu, nhập dữ liệu app cũ |

Nhân viên được bán hàng, nhập hàng, lập phiếu thu chi, thêm sản phẩm / khách hàng / nhà cung cấp. Chỉ Quản trị được xem báo cáo và lợi nhuận, sửa giá vốn, giá bán, nợ đầu kỳ, hạn mức nợ, hủy đơn, xóa phiếu, kiểm kê kho, sửa cài đặt. Khóa tài khoản hoặc đổi quyền có hiệu lực ngay ở lượt thao tác kế tiếp.

## Cách tính

- **Công nợ khách** = nợ đầu kỳ + tổng đơn bán − tiền đã thu của khách (+ tiền trả lại khách).
- **Công nợ NCC** = nợ đầu kỳ + tổng đơn mua − tiền đã trả NCC (+ tiền NCC hoàn lại).
- **Hủy đơn** trả hàng về kho (hoặc trừ lại kho với đơn mua) và xóa các phiếu thu/chi gắn với đơn đó.
- **Lợi nhuận ròng** = doanh thu − giá vốn lúc bán − chi phí. Phiếu chi loại "Nhập hàng", "Trả nợ NCC", "Trả lại khách" không tính là chi phí.

## Cài đặt trên máy tính (Windows / macOS)

### 1. Cài phần mềm cần thiết
- [Node.js](https://nodejs.org) bản **LTS** (20 trở lên).
- [Git](https://git-scm.com) để tải mã nguồn.

### 2. Tạo database miễn phí trên Supabase
1. Đăng ký tại [supabase.com](https://supabase.com) → **New project**. Chọn vùng **Southeast Asia (Singapore)** cho nhanh, ghi nhớ mật khẩu database.
2. Bấm nút **Connect** ở đầu trang dự án, chọn tab **ORM → Prisma**. Supabase sẽ hiện sẵn hai dòng `DATABASE_URL` và `DIRECT_URL`.

### 3. Tải mã nguồn và cấu hình
```bash
git clone https://github.com/vietlanvietlan2000-crypto/Sale-Tracking-Ultimate.git
```
```bash
cd Sale-Tracking-Ultimate
```
Sao chép file `.env.example` thành `.env`, mở bằng Notepad và điền:
- `DATABASE_URL`, `DIRECT_URL`: dán từ Supabase, thay `[YOUR-PASSWORD]` bằng mật khẩu database.
- `AUTH_SECRET`: một chuỗi ngẫu nhiên dài.
- `ADMIN_PASSWORD`: mật khẩu cho tài khoản `admin`.

### 4. Tạo bảng và chạy
```bash
npm run setup
```
```bash
npm start
```
Mở trình duyệt vào **http://localhost:3000**, đăng nhập `admin` với mật khẩu đã đặt.

### Dùng từ điện thoại hoặc máy khác trong cùng Wi-Fi
Khi `npm start` đang chạy trên máy tính, mở `http://<địa chỉ IP máy tính>:3000` trên điện thoại (xem IP bằng lệnh `ipconfig` trên Windows). Có thể "Thêm vào màn hình chính" để dùng như app.

### Muốn truy cập từ mọi nơi (không cần bật máy tính)
Đưa mã nguồn lên [Vercel](https://vercel.com) (miễn phí): Import repo GitHub này, thêm các biến trong `.env` vào **Environment Variables** (đặt `COOKIE_SECURE=true`), bấm Deploy. Database vẫn là Supabase nên dữ liệu không đổi.

## Chuyển dữ liệu từ app cũ
1. Mở app Sale-Tracking cũ → **Cài đặt dữ liệu → Sao lưu trên thiết bị** → tải file `so-kho-….json`.
2. Ở app mới: **Cài đặt → Chuyển dữ liệu từ app Sale-Tracking cũ** → chọn file đó.

Sản phẩm, khách hàng, nhà cung cấp, đơn bán, đơn mua, chi phí, lịch sử thu/trả nợ được chuyển sang. Tồn kho tính lại bằng tổng nhập − tổng bán như app cũ. Chỉ nhập được khi database chưa có đơn hàng, để tránh trùng.

## Dành cho người phát triển

- Next.js 15 (App Router, Server Actions), TypeScript, Tailwind CSS 4.
- Prisma 6 + PostgreSQL. Lược đồ ở `prisma/schema.prisma`.
- Nghiệp vụ (tạo / hủy đơn, công nợ, sổ quỹ): `src/lib/services.ts`. Báo cáo: `src/lib/reports.ts`.

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy chế độ phát triển |
| `npx prisma migrate dev --name <ten>` | Tạo migration sau khi sửa schema |
| `npm run db:migrate` | Áp migration lên database |
| `npm run db:studio` | Xem / sửa dữ liệu trực tiếp |
