import { useEffect, useState } from "react";
import {
  Activity, ArrowDownToLine, CalendarDays, ChevronLeft, ChevronRight,
  CircleDollarSign, Clock3, CreditCard, PackageCheck, Search, ShoppingBag,
  TrendingUp, X,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Pie,
  PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import api, { BACKEND_BASE_URL } from "../api";

const PERIODS = [
  ["today", "Today"], ["yesterday", "Yesterday"], ["week", "This Week"],
  ["lastWeek", "Last Week"], ["month", "This Month"], ["lastMonth", "Last Month"],
  ["year", "This Year"], ["lastYear", "Last Year"], ["custom", "Custom Range"], ["all", "All Time"],
];
const CHART_PERIODS = [["today", "Today"], ["week", "This Week"], ["month", "This Month"], ["year", "This Year"]];
const STATUS_ORDER = ["Pending", "Confirmed", "Preparing", "Ready", "Out for Delivery", "Delivered", "Cancelled"];
const STATUS_COLORS = ["#9aa79d", "#668c6e", "#d39833", "#5781a5", "#805db1", "#278453", "#c36464"];
const SOURCE_COLORS = ["#237a4b", "#d5a43a", "#5587a4", "#8e70ad"];
const currency = (value) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2,
}).format(Number(value || 0));
const dateTime = (value) => value
  ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  : "Not recorded";
const dateOnly = (value) => value
  ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date(value))
  : "Not recorded";
const getErrorMessage = (error) => error.response?.data?.message || "Revenue data could not be loaded. Please try again.";
const paramsFor = ({ range, startDate, endDate, type, paymentMethod }) => ({
  range,
  ...(range === "custom" ? { startDate, endDate } : {}),
  type,
  ...(paymentMethod ? { paymentMethod } : {}),
});
const orderStatusLabel = (status) => {
  const normalized = String(status || "").toLowerCase();
  if (["placed", "pending"].includes(normalized)) return "Pending";
  if (normalized === "confirmed") return "Confirmed";
  if (normalized === "preparing") return "Preparing";
  if (["ready", "ready to serve"].includes(normalized)) return "Ready";
  if (["out for delivery", "out_for_delivery"].includes(normalized)) return "Out for Delivery";
  if (normalized === "delivered") return "Delivered";
  if (["cancelled", "canceled"].includes(normalized)) return "Cancelled";
  return status || "Unknown";
};
const itemImage = (value) => {
  if (!value) return "";
  let image = value;
  if (typeof value === "string" && value.startsWith("[")) {
    try { image = JSON.parse(value)[0]; } catch { image = value; }
  }
  if (!image) return "";
  return /^https?:\/\//i.test(image) ? image : `${BACKEND_BASE_URL}${image.startsWith("/") ? image : `/${image}`}`;
};

const CARD_THEMES = [
  {
    badge: "Period",
    cardBg: "linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)",
    glowColor: "rgba(110, 231, 183, 0.28)",
    shadowColor: "rgba(6, 78, 59, 0.36)",
  },
  {
    badge: "Today",
    cardBg: "linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)",
    glowColor: "rgba(147, 197, 253, 0.28)",
    shadowColor: "rgba(30, 58, 138, 0.36)",
  },
  {
    badge: "Orders",
    cardBg: "linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)",
    glowColor: "rgba(252, 211, 77, 0.28)",
    shadowColor: "rgba(146, 64, 14, 0.34)",
  },
  {
    badge: "Average",
    cardBg: "linear-gradient(135deg, #6D28D9 0%, #5B21B6 52%, #4C1D95 100%)",
    glowColor: "rgba(196, 181, 253, 0.28)",
    shadowColor: "rgba(91, 33, 182, 0.34)",
  },
];

const Card = ({ label, value, detail, icon: Icon, loading, index = 0 }) => {
  const theme = CARD_THEMES[index % CARD_THEMES.length];
  return (
    <article
      className="group relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-4 text-white transition-all duration-300 hover:-translate-y-1 sm:p-5"
      style={{ background: theme.cardBg, boxShadow: `0 12px 26px -10px ${theme.shadowColor}` }}
    >
      <div className="pointer-events-none absolute -right-7 -top-7 h-32 w-32 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: theme.glowColor }} />
      <div className="pointer-events-none absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[11px] font-bold uppercase tracking-wider text-white/80">{label}</h3>
          {loading
            ? <div className="mt-2.5 h-8 w-28 animate-pulse rounded-lg bg-white/20" />
            : <p className="mt-2.5 truncate text-[24px] font-black leading-none tracking-tight text-white drop-shadow-sm sm:text-[28px]">{value}</p>}
        </div>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
          <Icon size={23} strokeWidth={2.2} />
        </span>
      </div>
      <div className="relative z-10 mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2.5 py-0.5 text-[11px] font-bold text-white/95 backdrop-blur-sm">
            {theme.badge}
          </span>
          {detail && <span className="truncate font-medium text-white/85">{detail}</span>}
        </div>
        <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" />
      </div>
    </article>
  );
};

const SectionHeading = ({ title, caption, action }) => (
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div><h2 className="text-base font-bold text-slate-900">{title}</h2>{caption && <p className="mt-0.5 text-xs text-slate-500">{caption}</p>}</div>
    {action}
  </div>
);

const RevenuePage = () => {
  const [filters, setFilters] = useState({ range: "month", startDate: "", endDate: "", type: "all", paymentMethod: "" });
  const [trendRange, setTrendRange] = useState("month");
  const [summary, setSummary] = useState(null);
  const [trend, setTrend] = useState([]);
  const [statuses, setStatuses] = useState([]);
  const [pageData, setPageData] = useState({ rows: [], total: 0, page: 1, pageSize: 10 });
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [error, setError] = useState("");
  const [ordersError, setOrdersError] = useState("");
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderDetails, setOrderDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const filterKey = JSON.stringify(filters);
  const customRangeIncomplete = filters.range === "custom" && (!filters.startDate || !filters.endDate);
  useEffect(() => {
    if (customRangeIncomplete) {
      setLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    const currentFilters = paramsFor(filters);
    setLoading(true);
    setError("");
    Promise.all([
      api.get("/revenue/summary", { params: currentFilters, signal: controller.signal }),
      api.get("/revenue/trend", { params: { ...currentFilters, trend: trendRange }, signal: controller.signal }),
      api.get("/revenue/status", { params: currentFilters, signal: controller.signal }),
    ]).then(([summaryResponse, trendResponse, statusResponse]) => {
      setSummary(summaryResponse.data.data);
      setTrend(trendResponse.data.data);
      setStatuses(statusResponse.data.data);
    }).catch((requestError) => {
      if (requestError.name !== "CanceledError" && requestError.code !== "ERR_CANCELED") setError(getErrorMessage(requestError));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [filterKey, trendRange, customRangeIncomplete, reloadKey]);

  useEffect(() => {
    if (customRangeIncomplete) {
      setOrdersLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    setOrdersLoading(true);
    setOrdersError("");
    api.get("/revenue/orders", {
      params: { ...paramsFor(filters), page, pageSize: 10, search },
      signal: controller.signal,
    }).then((response) => setPageData(response.data.data))
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.code !== "ERR_CANCELED") setOrdersError(getErrorMessage(requestError));
      }).finally(() => {
        if (!controller.signal.aborted) setOrdersLoading(false);
      });
    return () => controller.abort();
  }, [filterKey, page, search, customRangeIncomplete, reloadKey]);

  useEffect(() => {
    if (!selectedOrder) return undefined;
    const controller = new AbortController();
    setDetailsLoading(true);
    setDetailsError("");
    setOrderDetails(null);
    const [source, id] = String(selectedOrder.record_id).split(":");
    api.get(`/revenue/order/${encodeURIComponent(source)}/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((response) => setOrderDetails(response.data.data))
      .catch((requestError) => {
        if (requestError.name !== "CanceledError" && requestError.code !== "ERR_CANCELED") setDetailsError(getErrorMessage(requestError));
      }).finally(() => {
        if (!controller.signal.aborted) setDetailsLoading(false);
      });
    return () => controller.abort();
  }, [selectedOrder]);

  const updateFilter = (key, value) => {
    setPage(1);
    setFilters((previous) => ({ ...previous, [key]: value }));
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const response = await api.get("/revenue/export", { params: paramsFor(filters), responseType: "blob" });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = "delivered-revenue.csv";
      link.click();
      URL.revokeObjectURL(url);
    } catch (exportError) {
      setError(getErrorMessage(exportError));
    } finally {
      setExporting(false);
    }
  };

  const chartStatuses = STATUS_ORDER.map((status) => ({
    status,
    count: Number(statuses.find((entry) => entry.status === status)?.count || 0),
  }));
  const filteredRangeText = PERIODS.find(([value]) => value === filters.range)?.[1] || "Selected range";
  const totalPages = Math.max(1, Math.ceil(pageData.total / pageData.pageSize));

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 pb-8 text-slate-800">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0A4731]">Admin / Finance</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900">Revenue</h1>
          <p className="mt-1 text-sm text-slate-500">Completed revenue and delivered order records</p>
        </div>
        <button type="button" onClick={exportCsv} disabled={exporting || customRangeIncomplete} className="admin-primary-button inline-flex h-11 items-center justify-center gap-2 self-start rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50 sm:self-auto">
          <ArrowDownToLine size={16} />{exporting ? "Preparing…" : "Export CSV"}
        </button>
      </header>

      <section aria-label="Revenue filters" className="grid gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] md:grid-cols-2 xl:grid-cols-[minmax(190px,1fr)_minmax(190px,1fr)_minmax(160px,0.8fr)_minmax(160px,0.8fr)_auto] xl:items-end">
        <label className="text-xs font-bold text-slate-600">Date range
          <span className="relative mt-1.5 block"><CalendarDays size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#0A4731]" />
            <select value={filters.range} onChange={(event) => updateFilter("range", event.target.value)} className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm font-medium text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white">
              {PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </span>
        </label>
        <label className="text-xs font-bold text-slate-600">Order source
          <select value={filters.type} onChange={(event) => updateFilter("type", event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white">
            <option value="all">All order types</option><option value="dining">Dining orders</option><option value="delivery">Delivery orders</option>
          </select>
        </label>
        <label className="text-xs font-bold text-slate-600">Payment method
          <select value={filters.paymentMethod} onChange={(event) => updateFilter("paymentMethod", event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white">
            <option value="">All methods</option><option value="cod">Cash on delivery</option><option value="online">Online</option><option value="cash">Cash</option><option value="card">Card</option>
          </select>
        </label>
        {filters.range === "custom" ? <div className="grid grid-cols-2 gap-2 xl:col-span-2">
          <label className="text-xs font-bold text-slate-600">From<input type="date" value={filters.startDate} onChange={(event) => updateFilter("startDate", event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-800 outline-none focus:border-[#0A4731] focus:bg-white" /></label>
          <label className="text-xs font-bold text-slate-600">To<input type="date" value={filters.endDate} onChange={(event) => updateFilter("endDate", event.target.value)} className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-800 outline-none focus:border-[#0A4731] focus:bg-white" /></label>
        </div> : <span className="inline-flex h-11 items-center rounded-full bg-slate-100 px-3.5 text-xs font-semibold text-slate-600 xl:justify-self-end">Showing {filteredRangeText.toLowerCase()}</span>}
      </section>

      {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-white px-4 py-3 text-sm text-rose-700 shadow-sm"><span>{error}</span><button type="button" onClick={() => setReloadKey((previous) => previous + 1)} className="font-semibold underline">Retry</button></div>}
      {customRangeIncomplete && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-800">Choose both dates to load a custom range.</p>}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card index={0} label="Total Revenue" value={currency(summary?.totalRevenue)} detail={filteredRangeText} icon={CircleDollarSign} loading={loading} />
        <Card index={1} label="Today Revenue" value={currency(summary?.todayRevenue)} detail="Delivered orders today" icon={CalendarDays} loading={loading} />
        <Card index={2} label="Delivered Orders" value={Number(summary?.deliveredOrders || 0).toLocaleString("en-IN")} detail="Exact Delivered status" icon={PackageCheck} loading={loading} />
        <Card index={3} label="Average Order Value" value={currency(summary?.averageOrderValue)} detail="Delivered revenue / orders" icon={ShoppingBag} loading={loading} />
      </section>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.75fr)_minmax(300px,1fr)]">
        <article className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <SectionHeading title="Revenue Trend" caption="Final payable from delivered orders" action={
            <div className="flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1" role="group" aria-label="Revenue trend period">
              {CHART_PERIODS.map(([value, label]) => <button key={value} type="button" aria-pressed={trendRange === value} onClick={() => { setTrendRange(value); updateFilter("range", value); }} className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${trendRange === value ? "bg-[#0A4731] text-white shadow-xs" : "text-slate-600 hover:bg-white hover:text-slate-900"}`}>{label}</button>)}
            </div>
          } />
          <div className="mt-5 h-64 w-full">
            {loading ? <div className="h-full animate-pulse rounded-xl bg-slate-100" /> : trend.length ? <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 8, bottom: 0, left: 4 }}>
                <defs><linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#047857" stopOpacity={0.22} /><stop offset="95%" stopColor="#047857" stopOpacity={0.01} /></linearGradient></defs>
                <CartesianGrid stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} tickFormatter={(value) => `₹${Number(value).toLocaleString("en-IN")}`} width={72} />
                <Tooltip formatter={(value) => currency(value)} labelFormatter={(label) => dateOnly(label)} />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#047857" strokeWidth={2.5} fill="url(#revenueFill)" activeDot={{ r: 5 }} />
              </AreaChart>
            </ResponsiveContainer> : <div className="grid h-full place-items-center text-center text-sm text-slate-400">No delivered revenue for this range.</div>}
          </div>
        </article>

        <article className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <SectionHeading title="Order Status" caption="Current orders in the selected period" />
          <div className="mt-5 h-64 w-full">
            {loading ? <div className="h-full animate-pulse rounded-xl bg-slate-100" /> : statuses.length ? <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartStatuses} layout="vertical" margin={{ top: 2, right: 16, bottom: 2, left: 0 }}>
                <CartesianGrid stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#64748b" }} />
                <YAxis type="category" dataKey="status" width={112} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: "#475569" }} />
                <Tooltip />
                <Bar dataKey="count" name="Orders" radius={[0, 4, 4, 0]} barSize={16}>
                  {chartStatuses.map((entry) => <Cell key={entry.status} fill={STATUS_COLORS[STATUS_ORDER.indexOf(entry.status)] || "#64748b"} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer> : <div className="grid h-full place-items-center text-sm text-slate-400">No orders in this range.</div>}
          </div>
          {statuses.some((entry) => !STATUS_ORDER.includes(entry.status)) && <p className="mt-2 border-t border-slate-100 pt-2 text-[11px] text-slate-500">Other stored statuses: {statuses.filter((entry) => !STATUS_ORDER.includes(entry.status)).map((entry) => `${entry.status} (${entry.count})`).join(", ")}</p>}
        </article>
      </section>

      <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
        <SectionHeading title="Revenue by Source" caption="Delivered revenue only" />
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)] md:items-center">
          <div className="h-60 min-w-0">
            {loading ? <div className="h-full animate-pulse rounded-xl bg-slate-100" /> : summary?.sources?.length ? <ResponsiveContainer width="100%" height="100%">
              <PieChart><Pie data={summary.sources} dataKey="revenue" nameKey="name" cx="50%" cy="50%" innerRadius={58} outerRadius={90} paddingAngle={3}>
                {summary.sources.map((source, index) => <Cell key={source.name} fill={SOURCE_COLORS[index % SOURCE_COLORS.length]} />)}
              </Pie><Tooltip formatter={(value) => currency(value)} /><Legend verticalAlign="bottom" height={28} /></PieChart>
            </ResponsiveContainer> : <div className="grid h-full place-items-center text-center text-sm text-slate-400">No delivered source revenue for this range.</div>}
          </div>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/60 p-4">
            {(summary?.sources || []).map((source, index) => <div key={source.name} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <span className="flex min-w-0 items-center gap-2.5 text-sm font-medium text-slate-700"><span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: SOURCE_COLORS[index % SOURCE_COLORS.length] }} />{source.name}</span>
              <span className="shrink-0 text-right"><strong className="block font-mono text-sm font-bold text-slate-900">{currency(source.revenue)}</strong><span className="text-xs text-slate-500">{source.orders} orders</span></span>
            </div>)}
          </div>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div><h2 className="text-base font-bold text-slate-900">Delivered Orders</h2><p className="mt-0.5 text-xs text-slate-500">Delivery orders require Delivered; dining bills require Paid and all kitchen tickets Served</p></div>
          <label className="relative block w-full sm:max-w-xs"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" /><input type="search" value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Search order, customer, phone" className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white" /></label>
        </div>
        {ordersError ? <div role="alert" className="p-6 text-sm text-rose-700">{ordersError}</div> : ordersLoading ? <div className="space-y-3 p-5"><div className="h-8 animate-pulse rounded-lg bg-slate-100" /><div className="h-12 animate-pulse rounded-lg bg-slate-50" /><div className="h-12 animate-pulse rounded-lg bg-slate-50" /></div> : pageData.rows.length === 0 ? <div className="px-5 py-14 text-center"><span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-slate-100 text-[#0A4731]"><PackageCheck size={24} /></span><h3 className="mt-4 text-sm font-bold text-slate-900">No delivered orders found</h3><p className="mx-auto mt-1 max-w-md text-sm text-slate-500">Orders will appear here after their status is set to Delivered. Pending, cancelled, paid-but-unserved, and incomplete records are excluded.</p></div> : <>
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full min-w-[1840px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-[11px] uppercase tracking-wider text-slate-600 shadow-[0_1px_0_#e2e8f0]">
                <tr>{["S No", "Order ID", "Order Date", "Customer", "Phone", "Type", "Items", "Qty", "Subtotal", "Discount", "Delivery", "Tax", "Total", "Payment", "Payment Status", "Delivery Partner", "Delivered At", "Status", ""].map((label) => <th key={label} className="whitespace-nowrap px-4 py-3.5 font-bold">{label}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageData.rows.map((order, index) => <tr key={order.record_id} className="transition-colors hover:bg-slate-50/70">
                  <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium text-slate-500">{(pageData.page - 1) * pageData.pageSize + index + 1}</td>
                  <td className="whitespace-nowrap px-4 py-3.5"><span className="inline-flex rounded-lg bg-[#0A4731]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#0A4731]">{order.order_id}</span></td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{dateTime(order.order_date)}</td>
                  <td className="max-w-40 truncate px-4 py-3.5 font-semibold text-slate-900">{order.customer_name || "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{order.customer_phone || "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">{order.order_type}</td>
                  <td className="max-w-56 truncate px-4 py-3.5 text-slate-600" title={order.items}>{order.items || "—"}</td>
                  <td className="px-4 py-3.5 font-semibold text-slate-800">{Number(order.quantity || 0)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">{currency(order.subtotal)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{order.discount === null ? "—" : currency(order.discount)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{order.delivery_charge === null ? "—" : currency(order.delivery_charge)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{order.tax === null ? "—" : currency(order.tax)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-bold text-slate-900">{currency(order.total_amount)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{order.payment_method || "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{order.payment_status || "—"}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{order.delivery_partner || "Not recorded"}</td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">{dateTime(order.delivered_at)}</td>
                  <td className="whitespace-nowrap px-4 py-3.5"><span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20"><span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />{orderStatusLabel(order.status)}</span></td>
                  <td className="whitespace-nowrap px-4 py-3.5"><button type="button" onClick={() => setSelectedOrder(order)} className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-[#0A4731] transition hover:border-slate-300 hover:bg-slate-50">View Details</button></td>
                </tr>)}
              </tbody>
            </table>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 sm:px-5">
            <span>Showing {(page - 1) * pageData.pageSize + 1}–{Math.min(page * pageData.pageSize, pageData.total)} of {pageData.total}</span>
            <div className="flex items-center gap-2"><button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"><ChevronLeft size={16} /></button><span className="font-semibold text-slate-700">Page {page} of {totalPages}</span><button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:opacity-40"><ChevronRight size={16} /></button></div>
          </div>
        </>}
      </section>

      {selectedOrder && <div className="fixed inset-0 z-[80] grid place-items-center bg-slate-950/55 p-0 backdrop-blur-[2px] sm:p-5" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedOrder(null); }}>
        <section role="dialog" aria-modal="true" aria-labelledby="revenue-order-title" className="flex max-h-[100dvh] w-full flex-col overflow-hidden bg-white shadow-2xl sm:max-h-[94vh] sm:max-w-5xl sm:rounded-3xl">
          <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-7">
            <div><p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[#0A4731]">Delivered order details</p><h2 id="revenue-order-title" className="mt-1 font-mono text-lg font-black text-slate-900">{selectedOrder.order_id}</h2></div>
            <button type="button" onClick={() => setSelectedOrder(null)} aria-label="Close order details" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"><X size={18} /></button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-7">
            {detailsLoading ? <div className="space-y-4"><div className="h-24 animate-pulse rounded-xl bg-slate-100" /><div className="h-48 animate-pulse rounded-xl bg-slate-100" /></div>
              : detailsError ? <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">{detailsError}</div>
                : orderDetails && <div className="space-y-6">
                  <div className="grid gap-6 md:grid-cols-2">
                    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"><h3 className="mb-3 border-b border-slate-200/80 pb-2 text-sm font-bold text-slate-900">Customer Details</h3><dl className="space-y-2 text-sm"><div className="flex justify-between gap-3"><dt className="text-slate-500">Name</dt><dd className="text-right font-semibold text-slate-900">{orderDetails.customer_name || "Not recorded"}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">Phone</dt><dd className="text-right font-semibold text-slate-900">{orderDetails.customer_phone || "Not recorded"}</dd></div><div><dt className="text-slate-500">Address</dt><dd className="mt-1 font-medium text-slate-800">{orderDetails.delivery_address || "Not recorded"}</dd></div></dl></div>
                    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"><h3 className="mb-3 border-b border-slate-200/80 pb-2 text-sm font-bold text-slate-900">Order Details</h3><dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm"><dt className="text-slate-500">Order ID</dt><dd className="text-right font-mono font-semibold text-slate-900">{orderDetails.order_id}</dd><dt className="text-slate-500">Order date</dt><dd className="text-right font-medium text-slate-800">{dateTime(orderDetails.order_date)}</dd><dt className="text-slate-500">Order type</dt><dd className="text-right font-medium text-slate-800">{orderDetails.order_type}</dd><dt className="text-slate-500">Current status</dt><dd className="text-right font-semibold text-[#0A4731]">{orderStatusLabel(orderDetails.status)}</dd><dt className="text-slate-500">Payment method</dt><dd className="text-right font-medium text-slate-800">{orderDetails.payment_method || "Not recorded"}</dd><dt className="text-slate-500">Payment status</dt><dd className="text-right font-medium text-slate-800">{orderDetails.payment_status || "Not recorded"}</dd></dl></div>
                  </div>
                  <div className="rounded-2xl border border-slate-200/80 bg-white p-4"><h3 className="mb-3 border-b border-slate-100 pb-2 text-sm font-bold text-slate-900">Food Items</h3>{orderDetails.items?.length ? <div className="divide-y divide-slate-100">{orderDetails.items.map((item, index) => <div key={`${item.food_id}-${index}`} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"><div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-slate-400"><img src={itemImage(item.product_image)} alt="" className="h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = "none"; }} />{!item.product_image && <ShoppingBag size={18} />}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-900">{item.food_name}</p><p className="mt-1 text-xs text-slate-500">Qty {item.quantity} · {currency(item.price)} each · Discount {item.discount === null ? "Not recorded" : currency(item.discount)}</p></div><strong className="shrink-0 font-mono text-sm text-slate-900">{currency(item.item_total)}</strong></div>)}</div> : <p className="py-3 text-sm text-slate-500">No item details recorded.</p>}</div>
                  <div className="grid gap-6 md:grid-cols-2">
                    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"><h3 className="mb-3 border-b border-slate-200/80 pb-2 text-sm font-bold text-slate-900">Price Summary</h3><dl className="space-y-2 text-sm"><div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd>{currency(orderDetails.subtotal)}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Discount</dt><dd>{orderDetails.discount === null ? "Not recorded" : currency(orderDetails.discount)}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Tax</dt><dd>{orderDetails.tax === null ? "Not recorded" : currency(orderDetails.tax)}</dd></div><div className="flex justify-between"><dt className="text-slate-500">Delivery charge</dt><dd>{orderDetails.delivery_charge === null ? "Not recorded" : currency(orderDetails.delivery_charge)}</dd></div><div className="flex justify-between border-t border-slate-200 pt-2 font-black text-[#0A4731]"><dt>Final total</dt><dd className="font-mono">{currency(orderDetails.total_amount)}</dd></div></dl></div>
                    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4"><h3 className="mb-3 border-b border-slate-200/80 pb-2 text-sm font-bold text-slate-900">{orderDetails.source === "dining" ? "Dining Details" : "Delivery Details"}</h3><dl className="space-y-2 text-sm">{orderDetails.source !== "dining" && <div className="flex justify-between gap-3"><dt className="text-slate-500">Delivery partner</dt><dd className="text-right font-medium text-slate-800">{orderDetails.delivery_partner || "Not recorded"}</dd></div>}<div><dt className="text-slate-500">{orderDetails.source === "dining" ? "Table" : "Delivery address"}</dt><dd className="mt-1 font-medium text-slate-800">{orderDetails.delivery_address || "Not recorded"}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">{orderDetails.source === "dining" ? "Service status" : "Delivery status"}</dt><dd className="text-right font-medium text-slate-800">{orderStatusLabel(orderDetails.status)}</dd></div><div className="flex justify-between gap-3"><dt className="text-slate-500">{orderDetails.source === "dining" ? "Served date/time" : "Delivered date/time"}</dt><dd className="text-right font-medium text-slate-800">{dateTime(orderDetails.delivered_at)}</dd></div></dl></div>
                  </div>
                </div>}
          </div>
        </section>
      </div>}
    </div>
  );
};

export default RevenuePage;
