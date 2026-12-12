"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { Header } from "./Header";
import { MobileNavigation } from "./MobileNavigation";
import { Sidebar } from "./Sidebar";
import { SuscripcionPagoBanner } from "./SuscripcionPagoBanner";
import { useAuthMe } from "@/lib/hooks/use-auth-me";
import { useSidebarCollapsed } from "@/lib/hooks/use-sidebar-collapse";
import { ApiClientError } from "@/lib/query/api-client";

const LazyNegocioAppointmentModal = dynamic(
  () =>
    import("./NegocioAppointmentModal").then((m) => m.NegocioAppointmentModal),
  { ssr: false },
);

export interface NegocioShellProps {
  children: React.ReactNode;
  initialCollapsed?: boolean;
}

export function NegocioShell({
  children,
  initialCollapsed = false,
}: NegocioShellProps) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);

  const { isCollapsed, toggleCollapse } = useSidebarCollapsed(initialCollapsed);
  const { data: authData, error: authError } = useAuthMe();
  const isOnboarding =
    pathname === "/onboarding" || pathname.startsWith("/onboarding/");
  const role = authData?.access?.role;
  const canLoadCatalog = Boolean(authData?.user) && !isOnboarding;

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const toggleSidebar = useCallback(() => setSidebarOpen((prev) => !prev), []);
  const openAppointmentModal = useCallback(
    () => setIsAppointmentModalOpen(true),
    [],
  );
  const closeAppointmentModal = useCallback(
    () => setIsAppointmentModalOpen(false),
    [],
  );

  useEffect(() => {
    if (authError instanceof ApiClientError && authError.status === 401) {
      if (typeof router.replace === "function") router.replace("/login");
      else router.push("/login");
    }
  }, [authError, router]);

  useEffect(() => {
    window.addEventListener("agendur:open-new-appointment", openAppointmentModal);
    return () =>
      window.removeEventListener(
        "agendur:open-new-appointment",
        openAppointmentModal,
      );
  }, [openAppointmentModal]);

  return (
    <div className="min-h-screen flex bg-background text-text-primary transition-colors duration-200">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
        isCollapsed={isCollapsed}
        onToggleCollapse={toggleCollapse}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          onMenuToggle={toggleSidebar}
          isSidebarCollapsed={isCollapsed}
          onToggleCollapse={toggleCollapse}
          role={role}
        />
        <SuscripcionPagoBanner enabled={canLoadCatalog} />
        <main className="p-4 sm:p-6 lg:p-8 flex-1 pb-24 sm:pb-6">{children}</main>
      </div>
      <MobileNavigation
        onMenuToggle={toggleSidebar}
        onNewAppointment={openAppointmentModal}
        role={role}
      />
      {canLoadCatalog && isAppointmentModalOpen && (
        <LazyNegocioAppointmentModal
          isOpen={isAppointmentModalOpen}
          onClose={closeAppointmentModal}
        />
      )}
    </div>
  );
}
