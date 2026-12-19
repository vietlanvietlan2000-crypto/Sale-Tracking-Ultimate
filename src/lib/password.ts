export const MIN_PASSWORD = 8;

const COMMON = ["password", "matkhau", "admin", "nhanvien", "banhang", "qwerty", "iloveyou", "anhyeuem", "emyeuanh", "asdfgh", "abc"];

/** Trả về lý do mật khẩu quá yếu, hoặc null nếu dùng được */
export function passwordProblem(password: string, username = ""): string | null {
  if (password.length < MIN_PASSWORD) return "Mật khẩu tối thiểu 8 ký tự.";
  const p = password.toLowerCase();
  const letters = p.replace(/[^a-z]/g, "");
  const repeated = new Set(p).size < 4;
  const sequence = "01234567890123456789".includes(p) || "98765432109876543210".includes(p);
  // Từ quen thuộc (hoặc tên đăng nhập) chỉ ghép thêm số và ký hiệu, ví dụ admin123@
  const common = COMMON.includes(letters) || (username.length >= 3 && p.replace(/[^a-z0-9]/g, "").replace(/\d+$/, "") === username.toLowerCase().replace(/[^a-z0-9]/g, "").replace(/\d+$/, ""));
  return repeated || sequence || common ? "Mật khẩu này quá dễ đoán, hãy chọn mật khẩu khác." : null;
}
