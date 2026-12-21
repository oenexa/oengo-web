"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import MerchantPortalPage from "@/components/portals/MerchantPortal";

export default function RestaurantDashboardPage() {
  const [role] = useState<string | null>(() =>
    typeof window !== "undefined" ? localStorage.getItem("oengo_user_role") : null
  );
  const router = useRouter();

  useEffect(() => {
    if (!role) {
      router.push("/login");
    } else if (role !== "RESTAURANT" && role !== "ADMIN") {
      router.push("/dashboard");
    }
  }, [role, router]);

  if (!role) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-400 font-bold text-sm">Loading Kitchen Display System (KDS)...</p>
      </div>
    );
  }

  return <MerchantPortalPage />;
}
