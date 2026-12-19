-- Tăng số này thì mọi phiên đăng nhập cũ của tài khoản hết hiệu lực (đổi mật khẩu)
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;

-- Đếm số lần nhập sai mật khẩu để tạm chặn dò mật khẩu
CREATE TABLE "LoginAttempt" (
    "key" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,
    "resetAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("key")
);
ALTER TABLE "LoginAttempt" ENABLE ROW LEVEL SECURITY;
