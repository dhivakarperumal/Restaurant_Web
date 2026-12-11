import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Clock3,
  Flame,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  Loader2,
  List,
  MoreVertical,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  UtensilsCrossed,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../api";

const STATUS_CONFIG = {
  Pending: {
    label: "Pending",
    badgeBg: "bg-amber-50 text-amber-800 border-amber-200",
    dotBg: "bg-amber-500",
    barBg: "from-amber-500 to-orange-500",
    icon: Clock3,
    nextAction: "Accept & Start Cooking",
    nextStatus: "Preparing",
    nextBtnStyle: "bg-blue-600 hover:bg-blue-700 text-white shadow-sm",
  },
  Preparing: {
    label: "Preparing",
    badgeBg: "bg-blue-50 text-blue-800 border-blue-200",
    dotBg: "bg-blue-500 animate-pulse",
    barBg: "from-blue-600 to-indigo-500",
    icon: Flame,
    nextAction: "Mark Ready to Serve",
    nextStatus: "Ready to Serve",
    nextBtnStyle: "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm ring-2 ring-emerald-500/20",
  },
  "Ready to Serve": {
    label: "Ready to Serve",
    badgeBg: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotBg: "bg-emerald-500 animate-ping",
    barBg: "from-emerald-500 to-teal-500",
    icon: Bell,
    nextAction: "Mark as Served",
    nextStatus: "Served",
    nextBtnStyle: "bg-[#0A4731] hover:bg-[#083826] text-white shadow-sm",
  },
  Served: {
    label: "Served",
    badgeBg: "bg-slate-100 text-slate-700 border-slate-200",
    dotBg: "bg-slate-400",
    barBg: "from-slate-400 to-slate-500",
    icon: CheckCircle2,
    nextAction: null,
    nextStatus: null,
  },
  Cancelled: {
    label: "Cancelled",
    badgeBg: "bg-rose-50 text-rose-700 border-rose-200",
    dotBg: "bg-rose-500",
    barBg: "from-rose-500 to-pink-500",
    icon: XCircle,
    nextAction: null,
    nextStatus: null,
  },
};

const formatTimeAgo = (dateValue) => {
  if (!dateValue) return "";
  const diffMs = Date.now() - new Date(dateValue).getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins === 1) return "1 min ago";
  if (diffMins < 60) return `${diffMins} mins ago`;
  const diffHours = Math.floor(diffMins / 60);
  return `${diffHours}h ${diffMins % 60}m ago`;
};

const formatKotNumber = (order) => {
  const ticketId = String(order.kot_number || order.order_id || "").trim().toUpperCase();
  const kotMatch = ticketId.match(/^(?:KOT-?)+(\d+)$/);
  if (kotMatch) return `KOT${kotMatch[1].padStart(3, "0")}`;
  if (order.id !== null && order.id !== undefined && order.id !== "" && Number.isFinite(Number(order.id))) {
    return `KOT${String(order.id).padStart(3, "0")}`;
  }
  if (ticketId.startsWith("KOT-")) return ticketId;
  return `KOT-${ticketId.slice(0, 8)}`;
};

const getOrderTypeLabel = (orderType) => ({
  "dine-in": "Dine-In",
  home_delivery: "Home Delivery",
  pickup: "Pick Up",
}[orderType] || "Dine-In");

const ChefKitchenOrders = ({ defaultViewMode = "table", orderTypeFilter = "", todayOnly = false, adminTheme: _adminTheme = false, lightSummaryCards: _lightSummaryCards = false, serverOnly = false, allowServing = true }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingOrderId, setUpdatingOrderId] = useState("");
  const [activeTab, setActiveTab] = useState("all");
  const [viewMode, setViewMode] = useState(defaultViewMode);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("latest");
  const [selectedOrderType, setSelectedOrderType] = useState(orderTypeFilter || "all");
  const [page, setPage] = useState(1);

  const fetchOrders = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const response = await api.get("/kitchen-orders", {
        params: {
          ...(selectedOrderType !== "all" ? { order_type: selectedOrderType } : {}),
          ...(serverOnly ? { scope: "mine" } : {}),
        },
      });
      const list = Array.isArray(response.data?.orders) ? response.data.orders : [];
      const visibleOrders = todayOnly
        ? list.filter((order) =>
          order.created_at &&
          new Date(order.created_at).toLocaleDateString() === new Date().toLocaleDateString()
        )
        : list;
      setOrders(visibleOrders);
      setError("");
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Kitchen orders could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [selectedOrderType, todayOnly, serverOnly]);

  useEffect(() => {
    fetchOrders(true);
    // Poll orders every 10 seconds for real-time kitchen updates
    const interval = window.setInterval(() => fetchOrders(false), 10000);
    return () => window.clearInterval(interval);
  }, [fetchOrders]);

  const updateOrderStatus = async (orderId, targetStatus) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await api.patch(`/kitchen-orders/${encodeURIComponent(orderId)}/status`, {
        status: targetStatus,
      });

      if (res.data?.success) {
        setOrders((prev) =>
          prev.map((o) => (o.order_id === orderId ? { ...o, status: targetStatus, updated_at: new Date() } : o))
        );
        toast.success(`Order status updated to ${targetStatus}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to update status to ${targetStatus}`);
    } finally {
      setUpdatingOrderId("");
    }
  };

  // Status counts for tabs
  const counts = useMemo(() => {
    const c = { all: orders.length, Pending: 0, Preparing: 0, "Ready to Serve": 0, Served: 0 };
    orders.forEach((o) => {
      const st = o.status || "Pending";
      if (c[st] !== undefined) c[st] += 1;
    });
    return c;
  }, [orders]);

  const filteredOrders = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus = activeTab === "all" || (order.status || "Pending") === activeTab;
      const searchableText = [
        order.order_id,
        order.table_number,
        order.customer_name,
        order.customer_phone,
        order.delivery_address,
        order.bill_number,
        ...(order.items || []).map((item) => item.food_name),
      ].join(" ").toLowerCase();
      return matchesStatus && (!query || searchableText.includes(query));
    }).sort((first, second) => {
      const firstTime = new Date(first.created_at || 0).getTime();
      const secondTime = new Date(second.created_at || 0).getTime();
      return sortBy === "latest" ? secondTime - firstTime : firstTime - secondTime;
    });
  }, [orders, activeTab, searchQuery, sortBy]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageOffset = (currentPage - 1) * pageSize;
  const paginatedOrders = filteredOrders.slice(pageOffset, pageOffset + pageSize);

  return (
    <main className="w-full p-1 sm:p-2">
      <div className="mx-auto max-w-[1500px] space-y-6">
        <section aria-label="Kitchen order status summaries" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            {
              status: "Pending",
              label: "Pending Orders",
              count: counts.Pending,
              caption: "Waiting to start",
              badge: "Queue",
              icon: Clock3,
              cardBg: "linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)",
              glowColor: "rgba(252, 211, 77, 0.28)",
              shadowColor: "rgba(146, 64, 14, 0.34)",
            },
            {
              status: "Preparing",
              label: "Preparing",
              count: counts.Preparing,
              caption: "Being prepared",
              badge: "Cooking",
              icon: Flame,
              cardBg: "linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)",
              glowColor: "rgba(147, 197, 253, 0.28)",
              shadowColor: "rgba(30, 58, 138, 0.36)",
            },
            {
              status: "Ready to Serve",
              label: "Ready to Serve",
              count: counts["Ready to Serve"],
              caption: "Ready for pickup",
              badge: "Pickup",
              icon: Bell,
              cardBg: "linear-gradient(135deg, #0F766E 0%, #115E59 52%, #134E4A 100%)",
              glowColor: "rgba(94, 234, 212, 0.28)",
              shadowColor: "rgba(17, 94, 89, 0.36)",
            },
            {
              status: "Served",
              label: "Served",
              count: counts.Served,
              caption: "Completed tickets",
              badge: "Done",
              icon: CheckCircle2,
              cardBg: "linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)",
              glowColor: "rgba(110, 231, 183, 0.28)",
              shadowColor: "rgba(6, 78, 59, 0.36)",
            },
          ].map(({ status, label, count, caption, badge, icon: Icon, cardBg, glowColor, shadowColor }) => {
            const isSelected = activeTab === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={isSelected}
                onClick={() => { setActiveTab(isSelected ? "all" : status); setSearchQuery(""); setPage(1); }}
                className={`group relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left text-white transition-all duration-300 hover:-translate-y-1 sm:p-5 ${
                  isSelected ? "border-white/70 ring-2 ring-[#0A4731] ring-offset-2" : "border-white/15"
                }`}
                style={{ background: cardBg, boxShadow: `0 12px 26px -10px ${shadowColor}` }}
              >
                <div className="pointer-events-none absolute -right-7 -top-7 h-32 w-32 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: glowColor }} />
                <div className="pointer-events-none absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
                <div className="relative z-10 flex w-full items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[11px] font-bold uppercase tracking-wider text-white/80">{label}</h3>
                    <div className="mt-2.5 truncate text-[26px] font-black leading-none tracking-tight text-white drop-shadow-sm sm:text-[30px]">{count}</div>
                  </div>
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
                    <Icon size={23} strokeWidth={2.2} />
                  </span>
                </div>
                <div className="relative z-10 mt-4 flex w-full items-center justify-between border-t border-white/15 pt-3 text-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2.5 py-0.5 text-[11px] font-bold text-white/95 backdrop-blur-sm">
                      {isSelected ? "Filtered" : badge}
                    </span>
                    <span className="truncate font-medium text-white/85">{caption}</span>
                  </div>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${isSelected ? "bg-white ring-2 ring-white/50" : "bg-white/80"}`} />
                </div>
              </button>
            );
          })}
        </section>

        {/* Search and filters */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block w-full sm:max-w-sm sm:flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => { setSearchQuery(event.target.value); setPage(1); }}
              placeholder="Search table, ticket, food..."
              aria-label="Search kitchen orders"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{filteredOrders.length} of {orders.length}</span>
            {!orderTypeFilter && (
              <select
                value={selectedOrderType}
                onChange={(event) => { setSelectedOrderType(event.target.value); setPage(1); }}
                aria-label="Filter kitchen orders by order type"
                className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white"
              >
                <option value="all">All Order Types</option>
                <option value="dine-in">Dine-In / Table</option>
                <option value="home_delivery">Home Delivery</option>
                <option value="pickup">Pick Up</option>
              </select>
            )}
            <select
              value={activeTab}
              onChange={(event) => { setActiveTab(event.target.value); setPage(1); }}
              aria-label="Filter kitchen orders by status"
              className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white"
            >
              <option value="all">All Status ({counts.all})</option>
              <option value="Pending">Pending ({counts.Pending})</option>
              <option value="Preparing">Preparing ({counts.Preparing})</option>
              <option value="Ready to Serve">Ready to Serve ({counts["Ready to Serve"]})</option>
              <option value="Served">Served / Completed ({counts.Served})</option>
            </select>
            <select
              value={sortBy}
              onChange={(event) => { setSortBy(event.target.value); setPage(1); }}
              aria-label="Sort kitchen orders"
              className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white"
            >
              <option value="latest">Sort by: Latest</option>
              <option value="oldest">Sort by: Oldest</option>
            </select>
            <div className="flex h-11 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Kitchen orders view">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                title="Table view"
                className={`grid w-11 place-items-center rounded-[10px] transition-colors ${viewMode === "table" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                <List size={17} />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                aria-label="Card view"
                aria-pressed={viewMode === "card"}
                title="Card view"
                className={`grid w-11 place-items-center rounded-[10px] transition-colors ${viewMode === "card" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                <LayoutGrid size={17} />
              </button>
            </div>
          </div>
        </div>

        {/* Content */}
        {error ? (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-white p-6 text-sm text-rose-700 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <p className="font-semibold">{error}</p>
            <button type="button" onClick={() => fetchOrders(true)} className="mt-2 text-xs font-bold underline">
              Try refreshing orders
            </button>
          </div>
        ) : loading && orders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-16 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <RefreshCw className="mx-auto mb-2.5 h-8 w-8 animate-spin text-[#0A4731]" />
            Loading kitchen tickets...
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white py-16 text-center shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <UtensilsCrossed className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">
              {activeTab === "all"
                ? (serverOnly ? "No kitchen orders for your account yet" : "No kitchen orders yet")
                : `No orders currently in ${activeTab}`}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {serverOnly
                ? "Kitchen tickets created by your server account appear here."
                : "Dine-in, home delivery, and pickup kitchen orders appear here as they are submitted."}
            </p>
          </div>
        ) : viewMode === "table" ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <table className="w-full min-w-[940px] border-collapse text-left text-sm">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50/90 text-[11px] uppercase tracking-wider text-slate-600">
                <tr>
                  {["S No", "Kitchen Order", "Order Type / Customer", "Round", "Items", "Amount", "Status", "Placed", "Action"].map((heading) => (
                    <th key={heading} className="whitespace-nowrap px-4 py-3.5 font-bold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedOrders.map((order, index) => {
                  const currentStatus = order.status || "Pending";
                  const cfg = STATUS_CONFIG[currentStatus] || STATUS_CONFIG.Pending;
                  const isUpdating = updatingOrderId === order.order_id;
                  const serverCanMarkServed = serverOnly && currentStatus === "Ready to Serve";
                  const totalItems = order.items.reduce((sum, item) => sum + Number(item.quantity || 1), 0);
                  const orderTotal = order.items.reduce((sum, item) => sum + Number(item.unit_price || 0) * Number(item.quantity || 1), 0);
                  const orderLabel = order.order_type === "dine-in"
                    ? `Table ${order.table_number}`
                    : `${getOrderTypeLabel(order.order_type)}${order.customer_name ? ` · ${order.customer_name}` : ""}`;
                  return (
                    <tr key={order.order_id} className="align-middle transition-colors hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-500">{pageOffset + index + 1}</td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="inline-flex rounded-lg bg-[#0A4731]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#0A4731]" title={order.order_id}>{formatKotNumber(order)}</span>
                        <span className="mt-1 block text-[11px] font-medium text-slate-400">{totalItems} item{totalItems === 1 ? "" : "s"}</span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="font-semibold text-slate-900">{orderLabel}</span>
                        {order.customer_phone && <span className="mt-0.5 block text-[11px] text-slate-500">{order.customer_phone}</span>}
                        {order.delivery_address && <span className="mt-0.5 block max-w-48 truncate text-[11px] text-slate-500" title={order.delivery_address}>{order.delivery_address}</span>}
                        {order.bill_number && <span className="mt-0.5 block font-mono text-[11px] text-slate-400">{order.bill_number}</span>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${order.round_number > 1 ? "bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200" : "bg-slate-100 text-slate-700"}`}>
                          {order.round_number > 1 ? `Round ${order.round_number} · Add-on` : "Round 1"}
                        </span>
                      </td>
                      <td className="max-w-[280px] px-4 py-3.5">
                        <div className="space-y-1">
                          {order.items.map((item) => (
                            <p key={`${order.order_id}-${item.food_id}`} className="truncate text-xs text-slate-700" title={`${item.quantity}× ${item.food_name}`}>
                              <strong className="font-bold text-[#0A4731]">{item.quantity}×</strong> {item.food_name}
                            </p>
                          ))}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-bold text-slate-900">₹{orderTotal.toFixed(2)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${cfg.badgeBg}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotBg}`} />
                          {currentStatus}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium text-slate-500">{formatTimeAgo(order.created_at)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {serverOnly ? (
                          serverCanMarkServed ? (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(order.order_id, "Served")}
                              disabled={isUpdating}
                              className="rounded-lg bg-[#0A4731] px-3 py-2 text-[11px] font-bold text-white shadow-sm transition hover:bg-[#083826] disabled:opacity-50"
                            >
                              {isUpdating ? "Updating…" : "Mark Served"}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">
                              {currentStatus === "Served" ? "Served" : currentStatus === "Cancelled" ? "Cancelled" : "Waiting for kitchen"}
                            </span>
                          )
                        ) : cfg.nextAction && (allowServing || cfg.nextStatus !== "Served") ? (
                          <button
                            type="button"
                            onClick={() => updateOrderStatus(order.order_id, cfg.nextStatus)}
                            disabled={isUpdating}
                            className={`rounded-lg px-3 py-2 text-[11px] font-bold transition disabled:opacity-50 ${cfg.nextBtnStyle}`}
                          >
                            {isUpdating ? "Updating…" : currentStatus === "Pending" ? "Start cooking" : currentStatus === "Preparing" ? "Mark ready" : "Mark served"}
                          </button>
                        ) : <span className="text-xs text-slate-400">No action</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {paginatedOrders.map((order) => {
              const currentStatus = order.status || "Pending";
              const cfg = STATUS_CONFIG[currentStatus] || STATUS_CONFIG.Pending;
              const StatusIcon = cfg.icon;
              const isUpdating = updatingOrderId === order.order_id;
              const serverCanMarkServed = serverOnly && currentStatus === "Ready to Serve";
              const totalItems = order.items.reduce((s, it) => s + Number(it.quantity || 1), 0);
              const orderTotal = order.items.reduce((s, it) => s + Number(it.unit_price || 0) * Number(it.quantity || 1), 0);

              return (
                <article
                  key={order.order_id}
                  className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)] ${
                    currentStatus === "Ready to Serve"
                      ? "border-emerald-300 ring-1 ring-emerald-500/20"
                      : currentStatus === "Served"
                        ? "border-slate-200/80 opacity-90"
                        : "border-slate-200/90 hover:border-slate-300"
                  }`}
                >
                  <div className={`h-1.5 w-full bg-gradient-to-r ${cfg.barBg}`} />
                  <div className="flex flex-1 flex-col p-5">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-lg bg-[#0A4731] px-2.5 py-1 text-xs font-bold text-white shadow-sm">
                            {order.order_type === "dine-in" ? `Table ${order.table_number}` : getOrderTypeLabel(order.order_type)}
                          </span>
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700" title={order.order_id}>
                            {formatKotNumber(order)}
                          </span>
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${
                              order.round_number > 1
                                ? "border-violet-200 bg-violet-50 text-violet-700"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700"
                            }`}
                          >
                            {order.round_number > 1 ? `Round ${order.round_number} (Add-on)` : "Round 1"}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                            Placed {formatTimeAgo(order.created_at)}
                          </span>
                          {order.customer_name && <span className="font-semibold text-slate-700">· {order.customer_name}</span>}
                          {order.bill_number && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                              {order.bill_number}
                            </span>
                          )}
                        </div>
                        {order.customer_phone && <p className="mt-1 text-xs text-slate-500">{order.customer_phone}</p>}
                        {order.delivery_address && <p className="mt-1 max-w-sm truncate text-xs text-slate-500" title={order.delivery_address}>{order.delivery_address}</p>}
                      </div>

                      {/* Status Badge */}
                      <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${cfg.badgeBg}`}>
                        <StatusIcon size={12} />
                        {currentStatus}
                      </span>
                    </div>

                    {/* Items List */}
                    <div className="mt-4 flex flex-1 flex-col justify-between space-y-3">
                      <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3">
                        <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Items Ordered ({totalItems})
                        </p>
                        <ul className="max-h-48 space-y-2 overflow-y-auto pr-1">
                          {order.items.map((item, itemIndex) => (
                            <li
                              key={`${order.order_id}-${item.food_id}-${itemIndex}`}
                              className="flex items-start justify-between gap-3 rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-slate-200/70"
                            >
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-800">
                                  <span className="inline-block min-w-5 font-mono font-bold text-[#0A4731]">
                                    {item.quantity}×
                                  </span>{" "}
                                  {item.food_name}
                                </p>
                                {item.selected_addons?.length > 0 && (
                                  <p className="mt-1 text-[11px] text-slate-500">
                                    Add-ons: {item.selected_addons.join(", ")}
                                  </p>
                                )}
                                {Object.entries(item.selected_customizations || {}).flatMap(([group, selection]) => {
                                  const options = Array.isArray(selection) ? selection : selection ? [selection] : [];
                                  return options.map((option) => (
                                    <p key={`${group}-${option}`} className="mt-1 text-[11px] text-slate-500">
                                      {group === "__custom_request__" ? "Custom request" : group}: {option}
                                    </p>
                                  ));
                                })}
                              </div>
                              <span className="shrink-0 font-mono font-semibold text-slate-700">
                                ₹{(Number(item.unit_price) * item.quantity).toFixed(2)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-2.5 text-xs">
                        <span className="font-semibold uppercase tracking-wider text-slate-500">Total Bill Value</span>
                        <span className="font-mono text-sm font-black text-slate-900">₹{orderTotal.toFixed(2)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-col gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">
                    {(serverOnly ? serverCanMarkServed : cfg.nextAction && (allowServing || cfg.nextStatus !== "Served")) && (
                      <button
                        type="button"
                        onClick={() => updateOrderStatus(order.order_id, serverOnly ? "Served" : cfg.nextStatus)}
                        disabled={isUpdating}
                        className={`flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-xl text-xs font-bold transition disabled:opacity-60 ${cfg.nextBtnStyle}`}
                      >
                        {isUpdating ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>Updating status...</span>
                          </>
                        ) : (
                          <>
                            {serverOnly ? <Check className="h-4 w-4" /> : currentStatus === "Pending" ? <Flame className="h-4 w-4" /> : currentStatus === "Preparing" ? <Bell className="h-4 w-4 animate-bounce" /> : <Check className="h-4 w-4" />}
                            <span>{serverOnly ? "Mark Served" : cfg.nextAction}</span>
                          </>
                        )}
                      </button>
                    )}

                    {!serverOnly && (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-slate-400">Change status:</span>
                        <div className="flex items-center gap-1.5">
                          {currentStatus !== "Pending" && currentStatus !== "Served" && (
                            <button
                              type="button"
                              onClick={() => updateOrderStatus(order.order_id, "Pending")}
                              disabled={isUpdating}
                              className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 transition hover:bg-amber-100"
                            >
                              Revert
                            </button>
                          )}

                          {currentStatus !== "Cancelled" && currentStatus !== "Served" && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Cancel order for Table ${order.table_number}?`)) {
                                  updateOrderStatus(order.order_id, "Cancelled");
                                }
                              }}
                              disabled={isUpdating}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 transition hover:bg-rose-100"
                            >
                              Cancel
                            </button>
                          )}

                          {currentStatus === "Served" && (
                            <span className="flex items-center gap-1 text-xs font-bold text-emerald-700">
                              <CheckCircle2 className="h-4 w-4" /> Served to table
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                    {serverOnly && currentStatus !== "Ready to Serve" && currentStatus !== "Served" && currentStatus !== "Cancelled" && (
                      <p className="text-center text-xs font-medium text-slate-500">Waiting for the kitchen to prepare this order.</p>
                    )}
                    {serverOnly && currentStatus === "Served" && (
                      <p className="flex items-center justify-center gap-1 text-xs font-bold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" /> Served to table
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
        {!loading && !error && filteredOrders.length > 0 && (
          <nav aria-label="Kitchen order pages" className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              Showing {pageOffset + 1}-{Math.min(pageOffset + pageSize, filteredOrders.length)} of {filteredOrders.length} orders
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft size={16} /> Previous
              </button>
              <span className="min-w-20 text-center text-sm font-semibold text-slate-700">
                {currentPage} / {pageCount}
              </span>
              <button
                type="button"
                onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
                disabled={currentPage === pageCount}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </nav>
        )}
      </div>
    </main>
  );
};

export default ChefKitchenOrders;
