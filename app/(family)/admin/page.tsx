import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AdminPanel } from "./AdminPanel";

export const metadata = { title: "Manage · Family Tree" };

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: isAdmin } = await supabase.rpc("is_admin");
  // The database enforces every admin action as well; this only keeps the page out of sight.
  if (!isAdmin) redirect("/tree");
  return <AdminPanel />;
}
