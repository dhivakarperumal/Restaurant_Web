import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Plus, X, ClipboardList, Clock3, CheckCircle2, AlertCircle, ChevronLeft, ChevronRight } from "lucide-react";
import toast from "react-hot-toast";
import api from "../api";
import { useAuth } from "../PrivateRouter/AuthContext";
import InventoryUnitField from "../CommonComponents/InventoryUnitField";

const newRequestForm = (requester) => ({
  request_number: `KR-${Date.now()}`,
  requested_by: requester || "Chef",
  department: "Kitchen",
  request_date: new Date().toISOString().slice(0, 10),
  start_date: "",
  end_date: "",
  priority: "Normal",
  notes: "",
  items: [{ product_id: "", product_name: "", quantity: "1", unit: "pcs" }],
});

const fieldClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none focus:border-emerald-700";
const formatRequestDate = (value) => value instanceof Date
  ? value.toISOString().slice(0, 10)
  : String(value || "").slice(0, 10);
const formatRequestPeriod = (request) => {
  const startDate = formatRequestDate(request.start_date);
  const endDate = formatRequestDate(request.end_date);
  return startDate || endDate
    ? `${startDate || "—"} – ${endDate || "—"}`
    : formatRequestDate(request.request_date) || "-";
};

const ChefInventoryRequests = () => {
  const { profileName, role } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const requester = profileName || role || "Chef";
  const [requests, setRequests] = useState([]);
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(() => newRequestForm(requester));
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [page, setPage] = useState(1);

  const loadPageData = async () => {
    try {
      const [requestResponse, productResponse] = await Promise.all([
        api.get("/inventory/kitchen-requests"),
        api.get("/inventory/products/options"),
      ]);
      setRequests(requestResponse.data?.data || []);
      setProducts(productResponse.data?.data || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to load kitchen requests.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPageData();
  }, []);

  useEffect(() => {
    const requestedProduct = location.state?.requestProduct;
    if (!requestedProduct?.id || !requestedProduct?.name) return;

    setForm((current) => ({
      ...current,
      items: [{
        product_id: String(requestedProduct.id),
        product_name: requestedProduct.name,
        quantity: "1",
        unit: "pcs",
      }],
    }));
    setIsModalOpen(true);
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, navigate]);

  const updateItem = (index, field, value) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        if (field !== "product_name") return { ...item, [field]: value };
        const matchedProduct = products.find(
          (product) => product.product_name.toLowerCase() === value.trim().toLowerCase()
        );
        return { ...item, product_name: value, product_id: matchedProduct?.id || "" };
      }),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (form.start_date && form.end_date && form.end_date < form.start_date) {
      toast.error("End date cannot be before the start date.");
      return;
    }
    const items = form.items
      .filter((item) => item.product_name.trim() && Number(item.quantity) > 0)
      .map((item) => ({
        ...item,
        product_id: item.product_id ? Number(item.product_id) : null,
        product_name: item.product_name.trim(),
        quantity: Number(item.quantity),
        unit: item.unit.trim() || "pcs",
      }));

    if (!items.length) {
      toast.error("Enter an item name and quantity before sending the request.");
      return;
    }

    setIsSaving(true);
    try {
      await api.post("/inventory/kitchen-requests", {
        ...form,
        requested_by: form.requested_by || requester,
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        items,
      });
      toast.success("Kitchen request created.");
      setIsModalOpen(false);
      setForm(newRequestForm(requester));
      await loadPageData();
    } catch (error) {
      toast.error(error?.response?.data?.message || "Unable to create kitchen request.");
    } finally {
      setIsSaving(false);
    }
  };

  const pendingCount = useMemo(() => requests.filter((r) => String(r.status || "Pending").toLowerCase() === "pending").length, [requests]);
  const approvedCount = useMemo(() => requests.filter((r) => String(r.status || "").toLowerCase() === "approved").length, [requests]);
  const completedCount = useMemo(() => requests.filter((r) => String(r.status || "").toLowerCase() === "completed").length, [requests]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(requests.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageOffset = (currentPage - 1) * pageSize;
  const paginatedRequests = requests.slice(pageOffset, pageOffset + pageSize);

  const statCards = [
    {
      title: "Total Requests",
      value: requests.length,
      hint: "All kitchen stock tickets",
      badge: "All",
      icon: ClipboardList,
      gradient: "linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)",
      glow: "#60A5FA",
    },
    {
      title: "Pending",
      value: pendingCount,
      hint: "Awaiting store review",
      badge: "Queue",
      icon: Clock3,
      gradient: "linear-gradient(135deg, #B45309 0%, #78350F 100%)",
      glow: "#FBBF24",
    },
    {
      title: "Approved",
      value: approvedCount,
      hint: "Stock being allocated",
      badge: "Active",
      icon: AlertCircle,
      gradient: "linear-gradient(135deg, #6D28D9 0%, #4C1D95 100%)",
      glow: "#A78BFA",
    },
    {
      title: "Completed",
      value: completedCount,
      hint: "Issued to kitchen",
      badge: "Done",
      icon: CheckCircle2,
      gradient: "linear-gradient(135deg, #047857 0%, #064E3B 100%)",
      glow: "#34D399",
    },
  ];

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Chef workspace</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900">Inventory Requests</h1>
          <p className="mt-1 text-sm text-slate-500">Track kitchen stock requests and their current status.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm(newRequestForm(requester));
            setIsModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 self-start rounded-xl bg-[#0A4731] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#083A28] sm:self-auto"
        >
          <Plus size={17} />
          Add New Request
        </button>
      </header>

      {/* ── Stats Overview ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <article
              key={stat.title}
              className="relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-5 text-white shadow-[0_12px_26px_-10px_rgba(15,23,42,0.42)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-10px_rgba(15,23,42,0.5)]"
              style={{ background: stat.gradient }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-35 blur-2xl"
                style={{ backgroundColor: stat.glow }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-10 left-6 h-24 w-24 rounded-full opacity-20 blur-2xl"
                style={{ backgroundColor: stat.glow }}
              />
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[11px] font-bold uppercase tracking-[0.1em] text-white/80">{stat.title}</h3>
                  <div className="mt-2.5 truncate text-3xl font-black leading-none tracking-tight text-white">
                    {isLoading ? "..." : stat.value}
                  </div>
                </div>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm">
                  <Icon size={22} strokeWidth={2.2} />
                </span>
              </div>
              <div className="relative z-10 mt-4 flex items-center gap-2 rounded-xl border border-white/20 bg-black/20 px-3 py-1.5 text-xs backdrop-blur-sm">
                <span className="inline-flex shrink-0 items-center rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  {stat.badge}
                </span>
                <span className="truncate font-medium text-white/85">{stat.hint}</span>
              </div>
            </article>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-4 py-4 font-semibold">Request No.</th>
                <th className="px-4 py-4 font-semibold">Items</th>
                <th className="px-4 py-4 font-semibold">Period</th>
                <th className="px-4 py-4 font-semibold">Priority</th>
                <th className="px-4 py-4 font-semibold">Status</th>
                <th className="px-4 py-4 font-semibold">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr><td colSpan="6" className="px-4 py-10 text-center text-slate-500">Loading requests...</td></tr>
              ) : requests.length ? paginatedRequests.map((request) => (
                <tr key={request.id}>
                  <td className="whitespace-nowrap px-4 py-4 font-semibold text-slate-800">{request.request_number}</td>
                  <td className="min-w-48 px-4 py-4 text-slate-700">
                    {request.items?.length
                      ? request.items.map((item) => `${item.item_name || item.product_name || "Item"} (${item.quantity} ${item.unit || "pcs"})`).join(", ")
                      : "No items"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-4 text-slate-600">{formatRequestPeriod(request)}</td>
                  <td className="px-4 py-4 text-slate-600">{request.priority || "Normal"}</td>
                  <td className="px-4 py-4">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${request.status === "Approved" || request.status === "Completed" ? "bg-emerald-100 text-emerald-800" : request.status === "Rejected" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>
                      {request.status || "Pending"}
                    </span>
                  </td>
                  <td className="max-w-xs px-4 py-4 text-slate-600">{request.notes || "-"}</td>
                </tr>
              )) : (
                <tr><td colSpan="6" className="px-4 py-12 text-center text-slate-500">No kitchen requests yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {!isLoading && requests.length > 0 && (
        <nav aria-label="Kitchen request pages" className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-600">
            Showing {pageOffset + 1}-{Math.min(pageOffset + pageSize, requests.length)} of {requests.length} requests
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <ChevronLeft size={16} /> Previous
            </button>
            <span className="min-w-20 text-center text-sm font-medium text-slate-700">
              {currentPage} / {pageCount}
            </span>
            <button
              type="button"
              onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
              disabled={currentPage === pageCount}
              className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </nav>
      )}

      {isModalOpen && (
        <div className="admin-theme fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md" onMouseDown={(event) => event.target === event.currentTarget && setIsModalOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby="new-chef-request-title" className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#e7e0d8] bg-white shadow-2xl">
            <header className="flex shrink-0 items-center justify-between gap-4 px-5 py-4 text-white md:px-6" style={{ background: "var(--admin-sidebar-bg)" }}>
              <div>
                <h2 id="new-chef-request-title" className="text-lg font-bold text-white">Add New Request</h2>
                <p className="mt-1 text-sm text-white/70">Add kitchen items and quantities.</p>
              </div>
              <button type="button" onClick={() => setIsModalOpen(false)} aria-label="Close dialog" className="rounded-full border border-white/25 bg-white/10 p-2 text-white/85 transition hover:bg-white/20 hover:text-white"><X size={18} /></button>
            </header>

            <form id="chef-request-form" onSubmit={handleSubmit} className="hide-scrollbar min-h-0 flex-1 space-y-5 overflow-y-auto p-4 md:p-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:col-span-2">Priority
                  <select className={fieldClass} value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
                    <option>Low</option><option>Normal</option><option>High</option><option>Urgent</option>
                  </select>
                </label>
                <label className="space-y-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Start date
                  <input className={fieldClass} type="date" value={form.start_date} max={form.end_date || undefined} onChange={(event) => setForm({ ...form, start_date: event.target.value })} />
                </label>
                <label className="space-y-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">End date
                  <input className={fieldClass} type="date" value={form.end_date} min={form.start_date || undefined} onChange={(event) => setForm({ ...form, end_date: event.target.value })} />
                </label>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-800">Items</h3>
                  <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { product_id: "", product_name: "", quantity: "1", unit: "pcs" }] })} className="rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700">Add item</button>
                </div>
                {form.items.map((item, index) => (
                  <div key={`request-item-${index}`} className="grid gap-3 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1.5fr_0.7fr_0.7fr_auto]">
                    <label className="space-y-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Item name
                      <input className={fieldClass} list="chef-request-products" value={item.product_name} onChange={(event) => updateItem(index, "product_name", event.target.value)} placeholder="Enter item name" required />
                    </label>
                    <label className="space-y-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Quantity
                      <input className={fieldClass} type="number" min="0.01" step="0.01" value={item.quantity} onChange={(event) => updateItem(index, "quantity", event.target.value)} required />
                    </label>
                    <label className="space-y-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Unit
                      <InventoryUnitField
                        className={fieldClass}
                        value={item.unit}
                        onChange={(value) => updateItem(index, "unit", value)}
                      />
                    </label>
                    <button type="button" onClick={() => setForm({ ...form, items: form.items.length > 1 ? form.items.filter((_, itemIndex) => itemIndex !== index) : form.items })} className="self-end rounded-md border border-rose-200 px-3 py-2.5 text-xs font-semibold text-rose-700">Remove</button>
                  </div>
                ))}
                <datalist id="chef-request-products">
                  {products.map((product) => <option key={product.id} value={product.product_name} />)}
                </datalist>
              </div>

              <label className="block space-y-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Notes
                <textarea className={fieldClass} rows="3" value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })} placeholder="Optional request notes" />
              </label>

            </form>
            <footer className="flex shrink-0 justify-end gap-3 border-t border-white/10 px-4 py-4" style={{ background: "var(--admin-sidebar-bg)" }}>
              <button type="button" onClick={() => setIsModalOpen(false)} className="rounded-lg border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20">Cancel</button>
              <button form="chef-request-form" type="submit" disabled={isSaving} className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#0C3F2E] transition hover:bg-emerald-50 disabled:opacity-60">{isSaving ? "Saving..." : "Send Request"}</button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
};

export default ChefInventoryRequests;