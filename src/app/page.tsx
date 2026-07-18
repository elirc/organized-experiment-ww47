import { redirect } from "next/navigation";
import { getPageSession } from "@/lib/auth/session";

export default async function Home() {
  const session = await getPageSession();

  redirect(session ? "/dashboard" : "/login");
}
