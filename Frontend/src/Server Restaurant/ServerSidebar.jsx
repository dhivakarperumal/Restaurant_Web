import { useState, useEffect, useRef } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  FolderKanban,
  CheckSquare,
  GraduationCap,
  BookOpen,
  Receipt,
  DollarSign,
  CalendarOff,
  ClipboardCheck,
  BarChart3,
  CalendarDays,
  CalendarClock,
  CalendarCheck,
  X,
  ChevronDown,
  ChevronLeft,
  Home,
  Briefcase,
  UserCog,
  FileText,
  TrendingUp,
  Clock,
  Handshake,
  UserRoundPlus,
  List,
  FolderPlus,
  ClipboardList,
  Image,
  Server,
  Globe,
  PlusSquare,
  Edit3,
  UserCheck,
  Layers,
  AlertCircle,
  XCircle,
  Package,
  Printer,
  Gift,
  Album,
  ShoppingCart,
  Star,
  Zap,
  Tag,
  Lock,
  Settings,
  MessageSquare,
  UtensilsCrossed,
} from "lucide-react";

import { useAuth } from "../PrivateRouter/AuthContext";
const Logo = "/images/adminlogo.png";

/* ================= NAV ITEMS ================= */
const navItems = [
  {
    path: "/server",
    label: "Dashboard",
    icon: LayoutDashboard,
    exact: true,
  },
  {
    path: "/server/tables",
    label: "Server Tables",
    icon: UtensilsCrossed,
  },
  {
    path: "/server/orders",
    label: "Orders",
    icon: ClipboardList,
  },

  /* ---- FOODS ---- */
  {
    path: "/server/foods",
    label: "Foods",
    icon: Package,
  },
  /* ---- ATTENDANCE ---- */
  {
    path: "/server/attendance",
    label: "Attendance",
    icon: CalendarCheck,
  },
    {
    path: "/server/supplies",
    label: "Serving Supplies",
    icon: Package,
  },

];

/* ================= SIDEBAR ================= */
const ServerSidebar = ({ isOpen, onClose, collapsed, onToggleCollapse }) => {
  const { userProfile } = useAuth();
  const location = useLocation();
  const [openMenu, setOpenMenu] = useState(null);
  const [pendingCount, setPendingCount] = useState(0);
  const navRef = useRef(null);

  /* ===== PRESERVE SIDEBAR SCROLL POSITION ===== */
  useEffect(() => {
    const savedScroll = sessionStorage.getItem("admin_sidebar_scroll");
    if (savedScroll !== null && navRef.current) {
      navRef.current.scrollTop = Number(savedScroll);
    }
  }, [location.pathname]);

  const handleNavScroll = (e) => {
    sessionStorage.setItem("admin_sidebar_scroll", e.currentTarget.scrollTop);
  };

  /* ===== AUTO OPEN DROPDOWN WHEN CHILD ACTIVE ===== */
  useEffect(() => {
    navItems.forEach((item) => {
      if (item.children) {
        const isChildActive = item.children.some((child) =>
          isRouteActive(child.path, child.exact)
        );
        if (isChildActive) setOpenMenu(item.label);
      }
    });
  }, [location.pathname]);

  const isRouteActive = (path, exact = false) => {
    const current = (location.pathname || "").replace(/\/+$/, "") || "/";
    const target = (path || "").replace(/\/+$/, "") || "/";

    if (target === "/server" || target === "/" || exact) {
      return current === target;
    }
    return current === target || current.startsWith(target + "/");
  };

  const toggleMenu = (label) => setOpenMenu(openMenu === label ? null : label);

  return (
    <>
      {/* ========== MOBILE OVERLAY ========== */}
      <div
        onClick={onClose}
        className={`fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden transition-opacity ${isOpen ? "opacity-100 visible" : "opacity-0 invisible"
          }`}
      />

      {/* ========== SIDEBAR ========== */}
      <aside
        data-sidebar="admin-sidebar"
        data-collapsed={collapsed ? "true" : "false"}
        className={`
          fixed top-0 left-0 z-50 h-full flex flex-col
          bg-brand-bg
          border-r border-white/25
          
          transition-all duration-300
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0
          ${collapsed ? "w-[88px]" : "w-72"}
        `}
      >
        {/* ========== LOGO ========== */}
        <div className={`flex items-center gap-3 border-b border-white/10 bg-white/[0.03] shrink-0 ${collapsed ? "px-3 py-5 justify-center" : "px-5 py-5"}`}>
          <div className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 p-1 border border-white/50 bg-white shadow-sm">
            <img src={Logo} alt="Buy Foods restaurant logo" className="w-full h-full object-contain drop-shadow-lg" />
          </div>

          {!collapsed && (
            <div className="overflow-hidden flex-1">
              <h1 className="text-base font-bold text-white tracking-wide font-serif">Server</h1>
              <p className="text-[10px] text-white tracking-[0.2em] uppercase">
                Dining workspace
              </p>
            </div>
          )}

          <button
            onClick={onClose}
            className="ml-auto p-2 rounded-lg text-white/50 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* ========== NAVIGATION ========== */}
        <nav
          ref={navRef}
          onScroll={handleNavScroll}
          data-sidebar="admin-nav"
          className="flex-1 px-3 py-4 space-y-1 overflow-y-auto scrollbar-hide"
        >
          {navItems.map((item) => {
            const Icon = item.icon;

            /* ===== DROPDOWN ITEM ===== */
            if (item.children) {
              const isMenuOpen = openMenu === item.label;
              const isAnyChildActive = item.children.some((c) => isRouteActive(c.path, c.exact));

              return (
                <div key={item.label} className="space-y-1">
                  <button
                    onClick={() => toggleMenu(item.label)}
                    title={collapsed ? item.label : ""}
                    className={`
                      admin-sidebar-link group w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm
                      ${isAnyChildActive
                        ? "admin-sidebar-parent-active"
                        : "text-white"
                      }
                      ${collapsed ? "justify-center" : ""}
                    `}
                  >
                    <span className="admin-sidebar-icon-wrap flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 group-hover:bg-white/10">
                      <Icon className="w-[17px] h-[17px] text-white" />
                    </span>
                    {!collapsed && (
                      <>
                        <span className="flex-1 text-left font-semibold truncate text-white">{item.label}</span>
                        {isAnyChildActive && (
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]" />
                        )}
                        <ChevronDown
                          className={`w-3.5 h-3.5 transition-transform duration-200 ${isMenuOpen ? "rotate-180" : ""}`}
                        />
                      </>
                    )}
                  </button>

                  {/* ===== SUB MENU ===== */}
                  {!collapsed && (
                    <div
                      className={`ml-6 pl-3 mt-1.5 space-y-1 border-l border-white/15 overflow-hidden transition-all duration-200 ${isMenuOpen ? "max-h-72 opacity-100" : "max-h-0 opacity-0"
                        }`}
                    >
                      {item.children.map((sub) => {
                        const SubIcon = sub.icon;
                        const isActive =
                          isRouteActive(sub.path, sub.exact) &&
                          !item.children.some(
                            (other) =>
                              other.path !== sub.path &&
                              other.path.length > sub.path.length &&
                              isRouteActive(other.path, other.exact),
                          );


                        return (
                          <NavLink
                            key={sub.path}
                            to={sub.path}
                            onClick={() => isOpen && onClose()}
                            className={`
                              admin-sidebar-link flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold
                              ${isActive
                                ? "admin-sidebar-link-active font-bold"
                                : "text-white/85 hover:text-white"
                              }
                            `}
                            title={collapsed && sub.badge ? `${sub.label} (${pendingCount})` : ''}
                          >
                            <SubIcon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate flex-1">{sub.label}</span>
                            {isActive && <span className="admin-sidebar-active-dot" />}
                            {sub.badge === 'pending' && pendingCount > 0 && !collapsed && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 ml-2 shrink-0">
                                {pendingCount}
                              </span>
                            )}
                          </NavLink>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            /* ===== NORMAL ITEM ===== */
            const isActive = isRouteActive(item.path, item.exact);
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.exact}
                title={collapsed ? item.label : ""}
                onClick={() => isOpen && onClose()}
                className={`
                  admin-sidebar-link group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm
                  ${isActive
                    ? "admin-sidebar-link-active font-bold"
                    : "text-white font-semibold"
                  }
                  ${collapsed ? "justify-center" : ""}
                `}
              >
                <span className="admin-sidebar-icon-wrap flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 group-hover:bg-white/10">
                  <Icon className="w-[17px] h-[17px]" />
                </span>
                {!collapsed && <span className="font-semibold truncate flex-1">{item.label}</span>}
                {!collapsed && isActive && <span className="admin-sidebar-active-dot" />}
              </NavLink>
            );
          })}
        </nav>

        {/* ========== BACK HOME ========== */}
        <NavLink
          to="/"
          title={collapsed ? "Back Home" : ""}
          onClick={() => isOpen && onClose()}
          className={`
            admin-sidebar-link group mx-3 mb-3 flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm
            ${isRouteActive("/")
              ? "admin-sidebar-link-active font-bold"
              : "text-white font-semibold"
            }
            ${collapsed ? "justify-center" : ""}
          `}
        >
          <span className="admin-sidebar-icon-wrap flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors duration-200 group-hover:bg-white/10">
            <Home className="w-[17px] h-[17px]" />
          </span>
          {!collapsed && <span className="font-semibold truncate flex-1">Back Home</span>}
          {!collapsed && isRouteActive("/") && <span className="admin-sidebar-active-dot" />}
        </NavLink>

        {/* ========== COLLAPSE BUTTON ========== */}
        <button
          onClick={onToggleCollapse}
          className="admin-sidebar-collapse
            hidden lg:flex absolute -right-3 top-1/2 -translate-y-1/2
            w-7 h-7 rounded-full
            bg-white shadow-lg
            border border-white
            items-center justify-center
            hover:scale-105 transition-all duration-200
          "
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <ChevronLeft
            className={`w-4 h-4 transition-transform duration-200 ${collapsed ? "rotate-180" : ""}`}
          />
        </button>

        {/* ========== BOTTOM USER STRIP ========== */}
        {!collapsed && (
          <div className="px-3 py-4 border-t border-white/10 bg-black/10 shrink-0">
            <div className="flex items-center gap-3 px-3 py-3 rounded-xl bg-white/[0.07] backdrop-blur-sm border border-white/12 shadow-inner">
              <div className="w-9 h-9 rounded-lg bg-white flex items-center justify-center text-[#0A4731] text-sm font-bold shrink-0 shadow-sm">
                {(userProfile?.displayName?.[0] || "A").toUpperCase()}
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-semibold text-white truncate">
                  {userProfile?.displayName || "Administrator"}
                </p>
                <p className="text-[10px] text-emerald-100/75 truncate">
                  {userProfile?.role || "Super Admin"}
                </p>
              </div>
            </div>
          </div>
        )}
      </aside>
    </>
  );
};

export default ServerSidebar;
