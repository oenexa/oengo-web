"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AdminDashboardPage from "@/components/portals/AdminPortal";
import MerchantPortalPage from "@/components/portals/MerchantPortal";
import RiderPortalPage from "@/components/portals/RiderPortal";

export default function DashboardHub() {
  const [role] = useState<string | null>(() =>
    typeof window !== "undefined" ? localStorage.getItem("oengo_user_role") : null
  );
  const router = useRouter();

  useEffect(() => {
    if (!role) {
      router.push("/login");
    } else if (role === "RESTAURANT") {
      router.replace("/restaurant");
    } else if (role === "COURIER") {
      router.replace("/courier");
    } else if (role === "CUSTOMER") {
      router.replace("/");
    }
  }, [role, router]);

  if (!role) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white">
        <div className="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
        <p className="mt-4 text-slate-400 font-bold text-sm">Authenticating Secure Portal...</p>
      </div>
    );
  }

  // Fallback rendering
  switch (role) {
    case "ADMIN":
      return <AdminDashboardPage />;
    case "RESTAURANT":
      return <MerchantPortalPage />;
    case "COURIER":
      return <RiderPortalPage />;
    case "CUSTOMER":
      router.push("/");
      return null;
    default:
      router.push("/login");
      return null;
  }
}
