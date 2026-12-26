import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeft,
  Coffee,
  CheckCircle2,
  PackageX,
} from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import { Skeleton } from "@/components/ui/skeleton";
import AdminProductCard from "@/components/admin-product-card";

async function ProductManagement() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    redirect("/admin");
  }

  const { data: products, error } = await supabase
    .from("products")
    .select(`
      id,
      name,
      price_in_sen,
      is_available
    `)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true });

  if (error || !products) {
    return (
      <main className="mx-auto max-w-6xl px-5 py-8">
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to dashboard
        </Link>

        <p
          role="alert"
          className="mt-6 rounded-xl border border-border p-5"
        >
          Unable to retrieve products.
        </p>
      </main>
    );
  }

  const totalProducts = products.length;

  const availableProducts = products.filter(
    (product) => product.is_available
  ).length;

  const soldOutProducts =
    totalProducts - availableProducts;

  return (
    <main className="mx-auto min-h-svh max-w-6xl px-5 py-8">
      <Link
        href="/admin"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to dashboard
      </Link>

      <h1 className="mt-6 font-serif text-3xl font-semibold">
        Manage products
      </h1>

      <p className="mt-2 text-sm text-muted-foreground">
        Control which drinks customers can order.
      </p>

      <section className="mt-6 grid grid-cols-3 gap-2 sm:gap-4">
        <div className="rounded-xl border border-border bg-card p-3 sm:p-5">
          <Coffee className="h-5 w-5 text-primary" />

          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {totalProducts}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            Products
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3 sm:p-5">
          <CheckCircle2 className="h-5 w-5 text-green-600" />

          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {availableProducts}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            Available
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-3 sm:p-5">
          <PackageX className="h-5 w-5 text-destructive" />

          <p className="mt-3 text-2xl font-semibold tabular-nums">
            {soldOutProducts}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            Sold out
          </p>
        </div>
      </section>

      {products.length === 0 ? (
        <p className="mt-8 text-center text-sm text-muted-foreground">
          No products found.
        </p>
      ) : (
        <section className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => (
            <AdminProductCard
              key={product.id}
              id={product.id}
              name={product.name}
              priceInSen={product.price_in_sen}
              available={product.is_available}
            />
          ))}
        </section>
      )}
    </main>
  );
}

function ProductsSkeleton() {
  return (
    <main className="mx-auto max-w-6xl space-y-6 px-5 py-8">
      <Skeleton className="h-8 w-48" />

      <div className="grid grid-cols-3 gap-3">
        {[1, 2, 3].map((item) => (
          <Skeleton
            key={item}
            className="h-28 rounded-xl"
          />
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {[1, 2, 3].map((item) => (
          <Skeleton
            key={item}
            className="h-40 rounded-xl"
          />
        ))}
      </div>
    </main>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<ProductsSkeleton />}>
      <ProductManagement />
    </Suspense>
  );
}