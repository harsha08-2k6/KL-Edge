import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import { readLocal, writeLocal, STORAGE_KEYS } from "../utils/storage.js";
import { CustomCursor } from "./CustomCursor.jsx";
import { GlassSidebar } from "./glass/GlassSidebar.jsx";
import { GlassNavbar } from "./glass/GlassNavbar.jsx";
import { GlassBottomNavigation } from "./glass/GlassBottomNavigation.jsx";

export function Layout({
  children,
  title,
  subtitle = "CAMPUS COMPANION",
  action,
  width = "default",
  backTo,
  showSearch = true,
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    readLocal("kl-edge.sidebarCollapsed", false)
  );

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      writeLocal("kl-edge.sidebarCollapsed", next);
      return next;
    });
  };

  const hasCredentials = useMemo(() => {
    const credentials = readLocal(STORAGE_KEYS.credentials, {});
    const syncOptions = readLocal(STORAGE_KEYS.syncOptions, {});
    return !!(
      credentials.erpId &&
      credentials.password &&
      syncOptions.academicYear &&
      syncOptions.semesterId
    );
  }, []);

  useEffect(() => {
    const allowedPaths = ["/settings", "/privacy", "/documentation"];
    if (!hasCredentials && !allowedPaths.includes(location.pathname)) {
      navigate("/settings", { replace: true });
    }
  }, [hasCredentials, location.pathname, navigate]);

  const rootPaths = ["/", "/subjects", "/timetable", "/faculty", "/more"];
  const isSubPage = !rootPaths.includes(location.pathname);

  const handleBack = () => {
    if (backTo) {
      navigate(backTo);
    } else if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/more");
    }
  };

  return (
    <div className="relative min-h-dvh w-full overflow-x-clip text-white">
      {/* Cinematic Dark Cloudy Atmosphere */}
      <div className="cinematic-bg" aria-hidden="true">
        <div className="cinematic-cloud cinematic-cloud-1" />
        <div className="cinematic-cloud cinematic-cloud-2" />
        <div className="cinematic-cloud cinematic-cloud-3" />
      </div>

      <CustomCursor />

      <div className="mx-auto flex w-full max-w-[1600px] gap-5 px-3 pt-3 sm:px-5 lg:px-6 lg:py-4">
        {/* Desktop & Laptop Left Glass Sidebar */}
        <GlassSidebar collapsed={sidebarCollapsed} onToggleCollapse={toggleSidebar} />

        {/* Main Content Column */}
        <main className="app-shell min-w-0 flex-1 flex flex-col pb-28 lg:pb-8">
          <GlassNavbar
            title={title}
            subtitle={subtitle}
            isSubPage={isSubPage}
            onBack={handleBack}
            action={action}
            showSearch={showSearch}
          />

          <div className="flex-1 animate-in fade-in duration-200">{children}</div>
        </main>
      </div>

      {/* Mobile & Tablet Floating Bottom Navigation */}
      <GlassBottomNavigation />
    </div>
  );
}
