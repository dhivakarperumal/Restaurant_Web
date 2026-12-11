import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Edit3,
  Eye,
  List,
  LayoutGrid,
  Package,
  Printer,
  Search,
  ShoppingBag,
  Users,
  Wallet,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import api from "../../api";

const emptyOrder = {
  id: "",
  customer: "-",
  phone: "-",
  items: 0,
  date: "-",
  time: "-",
  amount: 0,
  status: "Pending",
  orderItems: [],
};
const products = [];

const formatCurrency = (value) =>
  `₹ ${Number(value).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

const toDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const statusClass = {
  Confirmed: "bg-[#e6f7ed] text-[#18794e]",
  Preparing: "bg-[#e9f1ff] text-[#3069c5]",
  Ready: "bg-[#f0e9ff] text-[#6c3bc0]",
  Completed: "bg-[#e6f7ed] text-[#18794e]",
  Cancelled: "bg-[#ffe9e9] text-[#cf4545]",
};

const Billing = () => {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [viewMode, setViewMode] = useState("table");
  const [receivedAmount, setReceivedAmount] = useState("");
  const [datePreset, setDatePreset] = useState("all");
  const [customStartDate, setCustomStartDate] = useState("");
  const [customEndDate, setCustomEndDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const ordersPerPage = 10;

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const response = await api.get("/orders", {
          params: { billing_type: "Shop Billing" },
        });
        const savedOrders = Array.isArray(response.data?.data)
          ? response.data.data
          : [];
        const mappedOrders = savedOrders.map((order) => ({
          id: order.order_id,
          customer:
            order.customer_name || order.address?.customer_name || order.customer_id || "Customer",
          phone: order.customer_phone || order.address?.mobile_number || "",
          items: Number(order.total_items || order.item_count || order.items?.length || 0),
          date: (order.order_date || order.created_at)
            ? new Date(order.order_date || order.created_at).toLocaleDateString("en-GB")
            : "-",
          time: order.created_at
            ? new Date(order.created_at).toLocaleTimeString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
              })
            : "-",
          amount: Number(order.total_amount || 0),
          status: order.order_status || "Pending",
          paymentStatus: order.payment_status || "Pending",
          orderDate: (order.order_date || order.created_at)
            ? new Date(order.order_date || order.created_at).toISOString().slice(0, 10)
            : "",
          createdDate: order.created_at
            ? new Date(order.created_at).toISOString().slice(0, 10)
            : "",
          email: order.customer_email || order.address?.email || "",
          address: order.address || {
            customer_name: order.customer_name,
            mobile_number: order.customer_phone,
            address_line1: order.shipping_address,
            city: order.city,
            state: order.state,
            pincode: order.pincode,
          },
          orderItems: order.items || [],
        }));
        setOrders(mappedOrders);
        setSelectedOrder(null);
      } catch (error) {
        console.error("Failed to load billing orders:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchOrders();
  }, []);

  const filteredOrders = useMemo(
    () => {
      const today = new Date();
      let rangeStart = "";
      let rangeEnd = "";

      if (datePreset === "today") {
        rangeStart = rangeEnd = toDateKey(today);
      } else if (datePreset === "yesterday") {
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        rangeStart = rangeEnd = toDateKey(yesterday);
      } else if (datePreset === "thisWeek") {
        const weekStart = new Date(today);
        const day = weekStart.getDay();
        weekStart.setDate(weekStart.getDate() - (day === 0 ? 6 : day - 1));
        rangeStart = toDateKey(weekStart);
        rangeEnd = toDateKey(today);
      } else if (datePreset === "thisMonth") {
        rangeStart = toDateKey(new Date(today.getFullYear(), today.getMonth(), 1));
        rangeEnd = toDateKey(today);
      } else if (datePreset === "lastMonth") {
        rangeStart = toDateKey(new Date(today.getFullYear(), today.getMonth() - 1, 1));
        rangeEnd = toDateKey(new Date(today.getFullYear(), today.getMonth(), 0));
      } else if (datePreset === "custom") {
        rangeStart = customStartDate;
        rangeEnd = customEndDate;
      }

      return orders.filter((order) => {
        const query = search.toLowerCase();
        const matchesSearch =
          !query ||
          `${order.id} ${order.customer} ${order.phone}`
            .toLowerCase()
            .includes(query);
        const matchesDate =
          (!rangeStart || order.orderDate >= rangeStart) &&
          (!rangeEnd || order.orderDate <= rangeEnd);
        return matchesSearch && matchesDate;
      });
    },
    [orders, search, datePreset, customStartDate, customEndDate],
  );

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ordersPerPage));
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * ordersPerPage,
    currentPage * ordersPerPage,
  );

  const selectedOrderItems = selectedOrder?.orderItems || [];

  const subtotal = products.reduce(
    (sum, product) => sum + product.price * product.quantity,
    0,
  );
  const discount = 598;
  const total = Math.max(subtotal - discount, 0);
  const change = Math.max(Number(receivedAmount || 0) - total, 0);

  const totalRevenue = orders.reduce(
    (sum, order) => sum + Number(order.amount || 0),
    0,
  );
  const totalCustomers = new Set(
    orders.map((order) => order.customer).filter(Boolean),
  ).size;
  const totalProducts = orders.reduce(
    (sum, order) => sum + Number(order.items || 0),
    0,
  );
  const today = new Date().toISOString().slice(0, 10);
  const todayOrders = orders.filter(
    (order) => order.createdDate === today || order.orderDate === today,
  );
  const todayAmount = todayOrders.reduce(
    (sum, order) => sum + Number(order.amount || 0),
    0,
  );
  const summaryCards = [
    {
      title: "Today's Order",
      value: todayOrders.length.toLocaleString(),
      badge: "Today",
      hint: "Billed orders today",
      icon: ShoppingBag,
      cardBg: "linear-gradient(135deg, #0F766E 0%, #115E59 52%, #134E4A 100%)",
      glowColor: "rgba(94, 234, 212, 0.28)",
      shadowColor: "rgba(17, 94, 89, 0.36)",
    },
    {
      title: "Today's Total Amount",
      value: formatCurrency(todayAmount),
      badge: "Revenue",
      hint: "Collected today",
      icon: Wallet,
      cardBg: "linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)",
      glowColor: "rgba(252, 211, 77, 0.28)",
      shadowColor: "rgba(146, 64, 14, 0.34)",
    },
    {
      title: "Total Orders",
      value: orders.length.toLocaleString(),
      badge: "Orders",
      hint: "All billing records",
      icon: ShoppingBag,
      cardBg: "linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)",
      glowColor: "rgba(147, 197, 253, 0.28)",
      shadowColor: "rgba(30, 58, 138, 0.36)",
    },
    {
      title: "Total Amount",
      value: formatCurrency(totalRevenue),
      badge: "Total",
      hint: "Cumulative billing",
      icon: Wallet,
      cardBg: "linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)",
      glowColor: "rgba(110, 231, 183, 0.28)",
      shadowColor: "rgba(6, 78, 59, 0.36)",
    },
    {
      title: "Total Customers",
      value: totalCustomers.toLocaleString(),
      badge: "Guests",
      hint: "Unique customers",
      icon: Users,
      cardBg: "linear-gradient(135deg, #6D28D9 0%, #5B21B6 52%, #4C1D95 100%)",
      glowColor: "rgba(196, 181, 253, 0.28)",
      shadowColor: "rgba(91, 33, 182, 0.34)",
    },
    {
      title: "Total Products",
      value: totalProducts.toLocaleString(),
      badge: "Items",
      hint: "Items billed",
      icon: Package,
      cardBg: "linear-gradient(135deg, #C2410C 0%, #9A3412 52%, #7C2D12 100%)",
      glowColor: "rgba(253, 186, 116, 0.28)",
      shadowColor: "rgba(154, 52, 18, 0.34)",
    },
    {
      title: "Total Views",
      value: "0",
      badge: "Views",
      hint: "Counter views",
      icon: Eye,
      cardBg: "linear-gradient(135deg, #BE123C 0%, #9F1239 52%, #881337 100%)",
      glowColor: "rgba(253, 164, 175, 0.28)",
      shadowColor: "rgba(136, 19, 55, 0.36)",
    },
  ];

  return (
    <div className="billing-page w-full p-1 text-slate-800 sm:p-2">
      <div className="mx-auto max-w-[1500px] space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {summaryCards
            .filter(
              (card) => !["Total Products", "Total Views"].includes(card.title),
            )
            .map((card) => {
              const Icon = card.icon;
              return (
                <article
                  key={card.title}
                  className="group relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-4 text-white transition-all duration-300 hover:-translate-y-1 sm:p-5"
                  style={{ background: card.cardBg, boxShadow: `0 12px 26px -10px ${card.shadowColor}` }}
                >
                  <div className="pointer-events-none absolute -right-7 -top-7 h-28 w-28 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: card.glowColor }} />
                  <div className="pointer-events-none absolute -bottom-8 -left-8 h-20 w-20 rounded-full bg-white/10 blur-2xl" />
                  <div className="relative z-10 flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10px] font-bold uppercase tracking-wider text-white/80">
                        {card.title}
                      </p>
                      <p className="mt-2.5 truncate text-[23px] font-black leading-none tracking-tight text-white drop-shadow-sm sm:text-[26px]">
                        {card.value}
                      </p>
                    </div>
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
                      <Icon className="h-5 w-5" strokeWidth={2.2} />
                    </div>
                  </div>
                  <div className="relative z-10 mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-[11px]">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2 py-0.5 text-[10px] font-bold text-white/95 backdrop-blur-sm">
                        {card.badge}
                      </span>
                      <span className="truncate font-medium text-white/85">{card.hint}</span>
                    </div>
                    <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" />
                  </div>
                </article>
              );
            })}
        </div>

        {/* Controls Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] md:flex-row md:items-center">
          <div className="flex flex-1 flex-col gap-2.5 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Search by Order ID / Customer / Mobile..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
              />
            </div>
            <select
              value={datePreset}
              onChange={(event) => {
                setDatePreset(event.target.value);
                setCurrentPage(1);
              }}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white md:w-44"
            >
              <option value="all">All Dates</option>
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="thisWeek">This Week</option>
              <option value="thisMonth">This Month</option>
              <option value="lastMonth">Last Month</option>
              <option value="custom">Custom Range</option>
            </select>
            {datePreset === "custom" && (
              <div className="flex w-full gap-2 md:w-auto">
                <input
                  type="date"
                  value={customStartDate}
                  onChange={(event) => {
                    setCustomStartDate(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-11 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white"
                  aria-label="Start date"
                />
                <input
                  type="date"
                  value={customEndDate}
                  onChange={(event) => {
                    setCustomEndDate(event.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-11 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white"
                  aria-label="End date"
                />
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex h-11 items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                className={`flex h-10 w-10 items-center justify-center rounded-[10px] transition ${viewMode === "table" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                aria-label="Card view"
                aria-pressed={viewMode === "card"}
                className={`flex h-10 w-10 items-center justify-center rounded-[10px] transition ${viewMode === "card" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate("/admin/billing/new")}
              className="admin-primary-button inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition"
            >
              <span className="text-lg leading-none">+</span> New Billing
            </button>
          </div>
        </div>

        {/* Orders Content */}
        {loading ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-14 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            Loading billing orders...
          </div>
        ) : viewMode === "table" ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3.5">S.No</th>
                    <th className="px-4 py-3.5">Order ID</th>
                    <th className="px-4 py-3.5">Customer</th>
                    <th className="px-4 py-3.5">Items</th>
                    <th className="px-4 py-3.5">Order Date</th>
                    <th className="px-4 py-3.5">Amount</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedOrders.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-500">
                        No billing orders found.
                      </td>
                    </tr>
                  ) : paginatedOrders.map((order, index) => (
                    <tr
                      key={order.id}
                      className={`transition-colors hover:bg-slate-50/70 ${selectedOrder?.id === order.id ? "bg-emerald-50/40" : ""}`}
                    >
                      <td className="px-4 py-3.5 font-medium text-slate-500">{(currentPage - 1) * ordersPerPage + index + 1}</td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-lg bg-[#0A4731]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#0A4731]">
                          {order.id}
                        </span>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                          #{order.id.slice(-3)}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-900">{order.customer}</div>
                        <div className="text-[11px] text-slate-500">{order.phone}</div>
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-700">{order.items} Items</td>
                      <td className="px-4 py-3.5">
                        <div className="font-medium text-slate-800">{order.date}</div>
                        <div className="text-[11px] text-slate-500">{order.time}</div>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-sm font-bold text-slate-900">
                        {formatCurrency(order.amount)}
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClass[order.status] || "bg-amber-50 text-amber-800"}`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/billing/${order.id}`)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0A4731] transition hover:border-slate-300 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5" /> Show
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-2 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between">
              <span>
                Showing {filteredOrders.length ? (currentPage - 1) * ordersPerPage + 1 : 0} to {Math.min(currentPage * ordersPerPage, filteredOrders.length)} of {filteredOrders.length} orders
              </span>
              {filteredOrders.length > 0 && (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1} className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
                  <span className="font-semibold text-slate-700">Page {currentPage} of {totalPages}</span>
                  <button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages} className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
                </div>
              )}
            </div>
          </section>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {paginatedOrders.length === 0 ? (
                <div className="col-span-full rounded-2xl border border-slate-200/90 bg-white py-14 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                  No orders found.
                </div>
              ) : paginatedOrders.map((order) => (
                <article
                  key={order.id}
                  className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)]"
                >
                  <div className="h-1.5 w-full bg-gradient-to-r from-[#0A4731] to-emerald-500" />
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="inline-flex rounded-lg bg-[#0A4731] px-2.5 py-0.5 font-mono text-xs font-bold text-white shadow-sm">
                          {order.id}
                        </span>
                        <p className="mt-2 text-xs font-medium text-slate-500">
                          {order.date} · {order.time}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold ${statusClass[order.status] || "bg-amber-50 text-amber-800"}`}
                      >
                        {order.status}
                      </span>
                    </div>

                    <div className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Customer</span>
                        <span className="truncate font-bold text-slate-900">{order.customer}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Phone</span>
                        <span className="font-medium text-slate-700">{order.phone || "-"}</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500">Items</span>
                        <span className="font-semibold text-slate-800">{order.items} items</span>
                      </div>
                      <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2">
                        <span className="font-bold uppercase tracking-wider text-slate-500">Total Amount</span>
                        <span className="font-mono text-base font-black text-[#0A4731]">{formatCurrency(order.amount)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                    <button
                      type="button"
                      onClick={() => navigate(`/admin/billing/${order.id}`)}
                      className="admin-primary-button inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold text-white shadow-sm transition"
                    >
                      <Eye className="h-3.5 w-3.5" /> View Details
                    </button>
                  </div>
                </article>
              ))}
            </div>
            <div className="flex flex-col gap-2 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-xs text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between">
              <span>
                Showing {filteredOrders.length ? (currentPage - 1) * ordersPerPage + 1 : 0} to {Math.min(currentPage * ordersPerPage, filteredOrders.length)} of {filteredOrders.length} orders
              </span>
              {filteredOrders.length > 0 && (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, page - 1))} disabled={currentPage === 1} className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Previous</button>
                  <span className="font-semibold text-slate-700">Page {currentPage} of {totalPages}</span>
                  <button type="button" onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))} disabled={currentPage === totalPages} className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next</button>
                </div>
              )}
            </div>
          </>
        )}

        {selectedOrder && (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div><h2 className="text-sm font-bold text-slate-900">Order Details</h2><p className="mt-0.5 font-mono text-xs font-bold text-[#0A4731]">{selectedOrder.id}</p></div>
              <button type="button" onClick={() => setSelectedOrder(null)} className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100">Close</button>
            </div>
            <div className="mt-3 grid gap-3 text-xs sm:grid-cols-4"><div><p className="font-semibold text-slate-500">Customer</p><p className="mt-1 font-semibold text-slate-900">{selectedOrder.customer}</p></div><div><p className="font-semibold text-slate-500">Phone</p><p className="mt-1 text-slate-700">{selectedOrder.phone || "-"}</p></div><div><p className="font-semibold text-slate-500">Order Status</p><p className="mt-1 font-semibold text-slate-800">{selectedOrder.status}</p></div><div><p className="font-semibold text-slate-500">Payment Status</p><p className="mt-1 font-semibold text-slate-800">{selectedOrder.paymentStatus || "-"}</p></div></div>
            <div className="mt-4 overflow-x-auto"><table className="min-w-full text-left text-xs"><thead><tr className="border-b border-slate-200 text-slate-500"><th className="px-2 py-2">Product</th><th className="px-2 py-2">Qty</th><th className="px-2 py-2">Unit Price</th><th className="px-2 py-2 text-right">Total</th></tr></thead><tbody>{selectedOrderItems.map((item) => <tr key={item.item_id || item.id} className="border-b border-slate-100"><td className="px-2 py-2 font-medium text-slate-900">{item.product_name}<div className="text-[10px] text-slate-400">{item.product_code || "-"}</div></td><td className="px-2 py-2">{item.quantity}</td><td className="px-2 py-2">{formatCurrency(item.unit_price)}</td><td className="px-2 py-2 text-right font-semibold">{formatCurrency(item.total_price)}</td></tr>)}</tbody></table></div>
            <div className="mt-3 flex justify-end text-sm font-bold text-slate-900">Total Amount: <span className="ml-2 font-mono text-[#0A4731]">{formatCurrency(selectedOrder.amount)}</span></div>
            {selectedOrder.address && <p className="mt-2 text-xs text-slate-500">Billing Address: {selectedOrder.address.address_line1 || "-"}{selectedOrder.address.city ? `, ${selectedOrder.address.city}` : ""}{selectedOrder.address.state ? `, ${selectedOrder.address.state}` : ""}</p>}
          </div>
        )}
      </div>
    </div>
  );
};

export default Billing;
