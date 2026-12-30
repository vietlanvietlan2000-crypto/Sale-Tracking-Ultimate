# Sale Tracking Ultimate

Phần mềm quản lý bán hàng chạy trên giao diện web: nhập **đơn bán**, **đơn mua (nhập hàng)**, **sổ quỹ thu/chi**, theo dõi **tồn kho** và **công nợ** khách hàng / nhà cung cấp. Dữ liệu lưu trong database PostgreSQL (khuyên dùng Supabase, miễn phí) nên nhiều máy, nhiều nhân viên dùng chung được và không mất khi đổi máy.

Đây là bản nâng cấp của app [Sale-Tracking](https://github.com/vietlanvietlan2000-crypto/Sale-Tracking) (một trang HTML lưu dữ liệu trong trình duyệt). Dữ liệu cũ chuyển sang được, xem phần **Chuyển dữ liệu từ app cũ** bên dưới.

## Tính năng

| Màn hình | Làm được gì |
|---|---|
| Tổng quan | Doanh thu hôm nay / tháng, lợi nhuận, tiền mặt & ngân hàng, công nợ, biểu đồ 14 ngày, hàng sắp hết |
| Đơn bán | Tìm sản phẩm không cần gõ dấu, quét mã vạch (máy quét USB), chiết khấu, khách trả một phần → tự ghi nợ, in hóa đơn |
| Đặt trước | Khách đặt hàng chưa về hoặc đã hết: ngày dự kiến hàng về, tiền cọc, tiền còn lại, in phiếu đặt. Hàng về thì chuyển thành đơn bán, chọn đối tác vận chuyển và thu phần còn lại |
| Đơn mua | Nhập hàng từ nhà cung cấp, tự cộng kho, tự tính lại giá vốn bình quân, ghi nợ NCC |
| Sổ quỹ | Phiếu thu / phiếu chi theo quỹ tiền mặt và từng tài khoản ngân hàng, chuyển tiền giữa các quỹ, tồn đầu kỳ – cuối kỳ. Tiền bán hàng, nhập hàng tự vào sổ |
| Tính giá order | Giá USD của hàng mua ở Mỹ + thuế California → giá vốn tiền Việt; cộng phí vận chuyển theo kg → giá bán tham khảo; đính kèm ảnh món hàng. Món đã lưu tự có trong Sản phẩm & kho |
| Sản phẩm & kho | Giá vốn, giá bán, tồn kho, cảnh báo sắp hết, kiểm kê điều chỉnh tồn |
| Khách hàng / NCC | Công nợ hiện tại, hạn mức, sổ chi tiết công nợ từng người, thu nợ / trả nợ một chạm |
| Báo cáo | Doanh thu, giá vốn, lợi nhuận gộp, chi phí theo loại, lợi nhuận ròng, sản phẩm bán chạy |
| Cài đặt | Thông tin cửa hàng, tài khoản nhân viên (quyền Quản trị / Nhân viên), đổi mật khẩu, nhập dữ liệu app cũ |

Giao diện có tiếng Việt / tiếng Anh và chế độ sáng / tối, nền động có thể tắt (các nút ở đầu trang), bố cục riêng cho điện thoại. Câu chữ tiếng Anh nằm ở `src/lib/en.ts`.

Nhân viên được bán hàng, nhập hàng, lập phiếu thu chi, thêm sản phẩm / khách hàng / nhà cung cấp. Chỉ Quản trị được xem báo cáo và lợi nhuận, thêm / sửa đối tác vận chuyển, sửa giá vốn, giá bán, nợ đầu kỳ, hạn mức nợ, hủy đơn, xóa phiếu, kiểm kê kho, sửa cài đặt. Khóa tài khoản hoặc đổi quyền có hiệu lực ngay ở lượt thao tác kế tiếp.

## Cách tính

- **Công nợ khách** = nợ đầu kỳ + tổng đơn bán − tiền đã thu của khách (+ tiền trả lại khách).
- **Công nợ NCC** = nợ đầu kỳ + tổng đơn mua − tiền đã trả NCC (+ tiền NCC hoàn lại).
- **Công nợ vận chuyển** = nợ đầu kỳ + phí vận chuyển của các đơn chưa hủy − tiền đã trả đối tác (+ tiền đối tác hoàn lại).
- **Phí vận chuyển** ghi trên đơn bán / đơn mua (một đơn có thể có nhiều đối tác) là chi phí kinh doanh vào ngày của đơn, dù đã trả đối tác hay chưa. Không cộng vào tiền khách trả, nợ NCC hay giá vốn. Khi ghi phí có thể chọn quỹ (tiền mặt hoặc tài khoản ngân hàng) để trả luôn: app tự lập phiếu chi "Trả phí vận chuyển"; không chọn thì phí nằm trong công nợ đối tác.
- **Thanh toán của đơn**: thu tiền ngay trên đơn thì trừ đúng đơn đó; thu nợ chung ở trang khách hàng / sổ quỹ thì trừ nợ đầu kỳ trước, rồi tới đơn cũ nhất. Đơn mua với NCC tính tương tự. Đơn chỉ "Hoàn thành" khi đã trả đủ.
- **Hủy đơn** trả hàng về kho (hoặc trừ lại kho với đơn mua) và xóa các phiếu thu/chi gắn với đơn đó. Phí vận chuyển của đơn hủy không còn tính vào chi phí và công nợ; phiếu chi đã trả phí đó cũng bị xóa.
- **Lợi nhuận ròng** = doanh thu − giá vốn lúc bán − chi phí. Phiếu chi loại "Nhập hàng", "Trả nợ NCC", "Trả phí vận chuyển", "Trả lại khách" không tính là chi phí.

- **Đơn đặt trước** không trừ kho, chưa tính doanh thu. Tiền cọc vào sổ quỹ ngay lúc thu nhưng chưa trừ vào công nợ của khách; khi chuyển thành đơn bán thì cọc được trừ vào đúng đơn đó. Hủy đơn bán đã chuyển thì đơn đặt mở lại và giữ nguyên cọc. Hủy đơn đặt (quản trị) thì chọn số tiền trả lại khách: phần trả lại là phiếu chi "Hoàn tiền cọc", không tính là chi phí; phần giữ lại nằm trong quỹ, không tính vào lợi nhuận trên báo cáo.
- **Hàng order trong kho**: lưu bảng tính giá thì món đó thành sản phẩm nhóm "Hàng order", tồn kho 0, giá vốn và giá bán theo bảng tính. Trùng tên với sản phẩm đang bán thì dùng luôn sản phẩm đó, không đổi giá. Hàng về thì lập đơn mua để cộng kho. Xóa bảng tính giá thì sản phẩm cũng bị xóa nếu chưa có tồn kho và chưa có đơn nào.
- **Giá hàng order** (tính tham khảo, không cộng tồn kho hay ghi sổ quỹ): giá vốn = (giá USD + thuế) × tỷ giá; giá bán = giá vốn + cân nặng × phí mỗi kg, cộng thêm % lời nếu quản trị có đặt. Thuế để sẵn 7,25% (mức chung của bang California), sửa được theo từng món. Tỷ giá tự lấy giá bán ra của Vietcombank mỗi giờ, hoặc do quản trị đặt cố định.

## Cài đặt trên máy tính (Windows / macOS)

### 1. Cài phần mềm cần thiết
- [Node.js](https://nodejs.org) bản **LTS** (20 trở lên).
- [Git](https://git-scm.com) để tải mã nguồn.

### 2. Tạo database miễn phí trên Supabase
1. Đăng ký tại [supabase.com](https://supabase.com) → **New project**. Chọn vùng **Southeast Asia (Singapore)** cho nhanh, ghi nhớ mật khẩu database.
2. Bấm nút **Connect** ở đầu trang dự án, chọn tab **ORM → Prisma**. Supabase sẽ hiện sẵn hai dòng `DATABASE_URL` và `DIRECT_URL`.

### 3. Tải mã nguồn
```bash
git clone https://github.com/vietlanvietlan2000-crypto/Sale-Tracking-Ultimate.git
```
Hoặc trên GitHub bấm **Code → Download ZIP** rồi giải nén.

### 4. Cài đặt và chạy (Windows)
1. Bấm đúp **`cai-dat.bat`**. File này hỏi thông tin Supabase và mật khẩu quản trị để tạo `.env`, cài thư viện, tạo bảng, đóng gói app, rồi hỏi có tự chạy khi đăng nhập Windows không.
2. Bấm đúp **`khoi-dong.bat`**. Cửa sổ hiện địa chỉ cho máy này và cho các máy con. Giữ cửa sổ đó mở khi dùng app.

Khi có bản mới: đóng app, chạy `git pull`, rồi chạy lại `cai-dat.bat` và giữ nguyên `.env`.

Chuyển sang máy chủ khác: cài như trên và nhập đúng thông tin Supabase cũ, dữ liệu và tài khoản vẫn còn nguyên.

Máy chủ cần bật và không ở chế độ ngủ (Sleep) thì máy con mới dùng được.

### Cài bằng tay (macOS, Linux)
Sao chép `.env.example` thành `.env` và điền:
- `DATABASE_URL`, `DIRECT_URL`: dán từ Supabase, thay cả cụm `[YOUR-PASSWORD]` (kể cả dấu ngoặc vuông) bằng mật khẩu database.
- `AUTH_SECRET`: một chuỗi ngẫu nhiên dài.
- `ADMIN_PASSWORD`: mật khẩu cho tài khoản `admin`.

```bash
npm run setup
```
```bash
npm start
```
Mở trình duyệt vào **http://localhost:3000**, đăng nhập `admin` với mật khẩu đã đặt.

### Dùng từ điện thoại hoặc máy khác trong cùng Wi-Fi
Khi app đang chạy trên máy chủ, mở địa chỉ "Trên máy con" mà `khoi-dong.bat` hiện ra (dạng `http://<địa chỉ IP máy chủ>:3000`). Nên đặt IP cố định cho máy chủ trên router để địa chỉ không đổi. Có thể "Thêm vào màn hình chính" để dùng như app.

### Ảnh sản phẩm (Supabase Storage)
Trên supabase.com vào **Settings → API Keys**, chép khóa ở phần **Secret keys** (`sb_secret_…`) rồi dán khi `cai-dat.bat` hỏi, hoặc điền `SUPABASE_SECRET_KEY` trong `.env`. App tự tạo kho `product-images` khi tải ảnh đầu tiên. Ảnh món hàng ở trang Tính giá order cũng nằm trong kho này; xóa bảng giá thì ảnh bị xóa theo.
- Ảnh được thu nhỏ còn tối đa 800 px ngay trên máy người dùng, chỉ tải lên khi bấm Lưu. Thay hoặc bỏ ảnh thì ảnh cũ bị xóa khỏi kho.
- Kho ở chế độ công khai: ai có đúng link thì xem được ảnh. Khóa bí mật chỉ nằm trên máy chủ.
- Không khai báo khóa thì app vẫn chạy, chỉ nhận link ảnh có sẵn.

### Cho chi nhánh khác dùng qua internet (Cloudflare Tunnel)
Trên máy chủ, mở `http://localhost:3000`, đăng nhập quản trị, vào **Cài đặt → Truy cập qua internet**. Không cần mở cổng trên modem. Nếu máy chưa có `cloudflared`, app tự tải bản chính thức từ GitHub của Cloudflare và kiểm tra mã SHA-256.
- **Link tạm**: `https://….trycloudflare.com`, không cần tài khoản, đổi mỗi lần bật lại. Hợp để dùng thử.
- **Tên miền riêng**: trên dash.cloudflare.com → Networking → Tunnels tạo tunnel, chép dòng lệnh có token dán vào app; ở Routes → Published application trỏ tên miền tới `http://localhost:3000`. Địa chỉ cố định.
- **Tự bật khi mở app**: nên chọn cùng với tự chạy app khi đăng nhập Windows.

Cấu hình (có token) lưu ở `tunnel.json` trên máy chủ, không đưa lên GitHub.

Bảo vệ đăng nhập: sai 5 lần thì chờ 15 phút; mật khẩu tối thiểu 8 ký tự và không quá dễ đoán; tài khoản có mật khẩu yếu không đăng nhập được từ internet; đổi mật khẩu thì các máy khác bị đăng xuất.

### Muốn truy cập từ mọi nơi (không cần bật máy tính)
Đưa mã nguồn lên [Vercel](https://vercel.com) (miễn phí): Import repo GitHub này, thêm các biến trong `.env` vào **Environment Variables**, bấm Deploy. Database vẫn là Supabase nên dữ liệu không đổi.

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
