"use client";

import { useCallback, useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Sidebar,
  Header,
  MobileNavigation,
  ModalNuevaCitaManual,
} from "@/components/negocio";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { useAuthMe, useSucursales, useServicios } from "@/lib/hooks";
import { useSidebarCollapsed } from "@/lib/hooks/use-sidebar-collapse";
import { ApiClientError } from "@/lib/query/api-client";

function NegocioAppointmentModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { data: sucursalesData } = useSucursales();
  const { data: serviciosData } = useServicios();
  return (
    <ModalNuevaCitaManual
      isOpen={isOpen}
      onClose={onClose}
      sucursales={sucursalesData?.sucursales ?? []}
      servicios={serviciosData?.servicios ?? []}
    />
  );
}

function NegocioShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isAppointmentModalOpen, setIsAppointmentModalOpen] = useState(false);

  const { isCollapsed, toggleCollapse } = useSidebarCollapsed();
  const { data: authData, error: authError } = useAuthMe();
  const isOnboarding =
    pathname === "/onboarding" || pathname.startsWith("/onboarding/");
  const canLoadCatalog = Boolean(authData?.user) && !isOnboarding;

  const closeSidebar = useCallback(() => setSidebarOpen(false), []);
  const toggleSidebar = useCallback(() => setSidebarOpen((prev) => !prev), []);

  useEffect(() => {
    if (authError instanceof ApiClientError && authError.status === 401) {
      if (typeof router.replace === "function") router.replace("/login");
      else router.push("/login");
    }
  }, [authError, router]);

  useEffect(() => {
    const handleOpenAppointment = () => setIsAppointmentModalOpen(true);
    window.addEventListener("agendur:open-new-appointment", handleOpenAppointment);
    return () => window.removeEventListener("agendur:open-new-appointment", handleOpenAppointment);
  }, []);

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
        />
        <main className="p-4 sm:p-6 lg:p-8 flex-1 pb-24 sm:pb-6">{children}</main>
      </div>
      <MobileNavigation
        onMenuToggle={toggleSidebar}
        onNewAppointment={() => setIsAppointmentModalOpen(true)}
      />
      {canLoadCatalog && (
        <NegocioAppointmentModal
          isOpen={isAppointmentModalOpen}
          onClose={() => setIsAppointmentModalOpen(false)}
        />
      )}
    </div>
  );
}

export default function NegocioLayout({ children }: LayoutProps<"/">) {
  return (
    <QueryProvider>
      <NegocioShell>{children}</NegocioShell>
    </QueryProvider>
  );
}
