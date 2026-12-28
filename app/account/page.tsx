import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import CustomerAccount from "@/components/customer-account";
import { Skeleton } from "@/components/ui/skeleton";

type AccountParams = Promise<{ next?: string | string[] }>;

async function AccountContent({ searchParams }: { searchParams: AccountParams }) {
  await connection();
  const checkout = (await searchParams).next === "/checkout";
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name,phone,role")
    .eq("id", user.id)
    .single();

  if (!error && profile?.role === "admin") redirect("/admin");

  return (
    <CustomerAccount
      checkout={checkout}
      email={user.email ?? ""}
      name={profile?.display_name ?? ""}
      phone={profile?.phone ?? ""}
      unavailable={!!error || profile?.role !== "customer"}
    />
  );
}

export default function AccountPage({ searchParams }: { searchParams: AccountParams }) {
  return (
    <Suspense fallback={
      <main className="mx-auto max-w-xl space-y-5 px-5 py-10">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </main>
    }>
      <AccountContent searchParams={searchParams} />
    </Suspense>
  );
}
