import { redirect } from "next/navigation";
import { AddCardBanner } from "@/components/AddCardBanner";
import { AppHeader, MobileTabs } from "@/components/AppHeader";
import { FamilyProvider } from "@/components/FamilyProvider";
import { PersonDrawer } from "@/components/PersonDrawer";
import { loadFamily } from "@/lib/family";
import { createClient } from "@/lib/supabase/server";
import type { FamilyInfo } from "@/lib/types";

export default async function FamilyLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // RLS only returns the family row to members.
  const { data: family } = await supabase.from("family").select("name, join_code").maybeSingle<FamilyInfo>();
  if (!family) redirect("/");

  const { people, relationships } = await loadFamily(supabase);

  return (
    <FamilyProvider
      userId={user.id}
      email={user.email ?? null}
      family={family}
      initialPeople={people}
      initialRelationships={relationships}
    >
      <div className="flex h-dvh flex-col">
        <AppHeader />
        <AddCardBanner />
        <main className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</main>
        <MobileTabs />
      </div>
      <PersonDrawer />
    </FamilyProvider>
  );
}
