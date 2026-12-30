"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { SITE_ORIGIN } from "@/lib/business";
import { hasAdminAccess } from "@/lib/roles";

/**
 * Where admin.wakaman.xyz sends a signed-in account that isn't an admin (see
 * src/proxy.ts). Admins who land here are forwarded to the dashboard.
 */
export default function NoAccessPage() {
  const router = useRouter();
  const { user, loading, signOut, refreshUserProfile } = useAuth();
  const [status, setStatus] = useState<"checking" | "denied" | "failed">("checking");

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login?redirect=/admin");
      return;
    }

    let cancelled = false;
    refreshUserProfile()
      .then((profile) => {
        if (cancelled) return;
        if (hasAdminAccess(profile?.role)) router.replace("/admin");
        else setStatus("denied");
      })
      .catch((err) => {
        console.error("Failed to check admin access:", err);
        if (!cancelled) setStatus("failed");
      });

    return () => {
      cancelled = true;
    };
  }, [loading, user, router, refreshUserProfile]);

  if (loading || !user || status === "checking") {
    return (
      <main className="min-h-screen bg-[#141019] flex items-center justify-center">
        <p className="text-sm text-white/40 animate-pulse">Checking access...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#141019] text-white flex items-center justify-center px-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white/5 p-8 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/mark-white.png" alt="" className="mx-auto h-10 w-auto" />
        <h1 className="mt-6 text-2xl font-extrabold tracking-tight">
          {status === "failed" ? "We couldn't check your access" : "This account isn't an admin"}
        </h1>
        <p className="mt-3 text-sm text-white/60">
          {status === "failed"
            ? "Check your connection and reload the page."
            : "Ask an admin to add your email, or sign in with a different account."}
        </p>
        <p className="mt-4 text-sm font-semibold break-words">{user.email}</p>
        <button
          type="button"
          onClick={() => signOut()}
          className="mt-6 w-full rounded-xl bg-accent px-6 py-3.5 font-semibold text-[#141019] hover:bg-accent/90 transition-colors cursor-pointer"
        >
          Use a different account
        </button>
        <a
          href={SITE_ORIGIN}
          className="mt-4 inline-block text-sm font-semibold text-white/60 hover:text-white transition-colors"
        >
          Go to the main site
        </a>
      </div>
    </main>
  );
}
