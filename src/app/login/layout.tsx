import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth";

export default async function LoginLayout({ children }: { children: React.ReactNode }) {
  if (await getUser()) redirect("/");
  return children;
}
