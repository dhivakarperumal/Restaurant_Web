import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { FiPlus, FiEdit, FiTrash2, FiSearch, FiRefreshCw, FiTag, FiCheckCircle, FiXCircle, FiList, FiGrid } from "react-icons/fi";
import { toast } from "react-hot-toast";
import api from "../../api";
import Loader from "../../CommonComponents/Loader";

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
};

const Coupons = () => {
  const [coupons, setCoupons] = useState([]);
  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentCoupon, setCurrentCoupon] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [viewMode, setViewMode] = useState("table");

  const [formData, setFormData] = useState({
    code: "",
    name: "",
    description: "",
    discount_type: "percentage",
    discount_value: "",
    min_order_value: "0",
    start_date: "",
    expiry_date: "",
    usage_limit_global: "",
    usage_limit_per_customer: "1",
    status: "active",
    coupon_scope: "all",
    applicable_product_ids: [],
    applicable_category_ids: [],
    applicable_subcategory_ids: []
  });

  const fetchCoupons = async () => {
    try {
      setLoading(true);
      const { data } = await api.get('/coupons');
      if (data.success) {
        setCoupons(Array.isArray(data.coupons) ? data.coupons : []);
      }
    } catch (err) {
      toast.error('Failed to fetch coupons');
    } finally {
      setLoading(false);
    }
  };

  const fetchOptions = async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        api.get('/foods').catch(() => ({ data: { data: [] } })),
        api.get('/categories').catch(() => ({ data: { data: [] } }))
      ]);

      const allFoods = Array.isArray(prodRes.data?.data) ? prodRes.data.data : [];
      const foodList = allFoods.map((food) => ({
        value: String(food.food_id || food.id),
        label: food.food_name || `Food ${food.food_id || food.id}`,
      }));
      setFoods(foodList);

      const allCategories = Array.isArray(catRes.data?.data) ? catRes.data.data : [];
      const catList = allCategories.map((c) => ({
        value: c.category_id || c.id,
        label: c.category_name || c.name || `Category ${c.category_id || c.id}`,
      }));
      setCategories(catList);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchCoupons();
    fetchOptions();
  }, []);

  const handleOpenModal = (coupon = null) => {
    if (coupon) {
      setCurrentCoupon(coupon);
      setFormData({
        ...coupon,
        start_date: new Date(coupon.start_date).toISOString().slice(0, 16),
        expiry_date: new Date(coupon.expiry_date).toISOString().slice(0, 16),
      });
    } else {
      setCurrentCoupon(null);
      setFormData({
        code: "",
        name: "",
        description: "",
        discount_type: "percentage",
        discount_value: "",
        min_order_value: "0",
        start_date: "",
        expiry_date: "",
        usage_limit_global: "",
        usage_limit_per_customer: "1",
        status: "active",
        coupon_scope: "all",
        applicable_product_ids: [],
        applicable_category_ids: [],
        applicable_subcategory_ids: []
      });
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setCurrentCoupon(null);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSelectChange = (event, field) => {
    const values = Array.from(event.target.selectedOptions || []).map((option) => option.value);
    setFormData(prev => ({
      ...prev,
      [field]: values,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        start_date: formData.start_date.replace('T', ' ') + ':00',
        expiry_date: formData.expiry_date.replace('T', ' ') + ':00',
      };

      if (currentCoupon) {
        const { data } = await api.put(`/coupons/${currentCoupon.id}`, payload);
        if (data.success) toast.success('Coupon updated successfully');
      } else {
        const { data } = await api.post('/coupons', payload);
        if (data.success) toast.success('Coupon created successfully');
      }
      fetchCoupons();
      handleCloseModal();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this coupon?")) {
      try {
        const { data } = await api.delete(`/coupons/${id}`);
        if (data.success) {
          toast.success("Coupon deleted successfully");
          fetchCoupons();
        }
      } catch (err) {
        toast.error("Failed to delete coupon");
      }
    }
  };

  const filteredCoupons = coupons.filter(c => {
    const q = String(searchTerm || "").toLowerCase();
    const code = String(c?.code || "").toLowerCase();
    const name = String(c?.name || "").toLowerCase();
    const matchesSearch = code.includes(q) || name.includes(q);
    const matchesStatus = statusFilter === "all" || c?.status === statusFilter;
    return matchesSearch && matchesStatus;
  });



  const totalCount = coupons.length;
  const activeCount = coupons.filter(c => c.status === 'active').length;
  const inactiveCount = coupons.filter(c => c.status === 'inactive').length;
  const percentageCount = coupons.filter(c => c.discount_type === 'percentage').length;

  const couponStats = [
    {
      title: 'Total Coupons',
      value: totalCount,
      hint: 'All discount codes',
      badge: 'All',
      icon: FiTag,
      gradient: 'linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)',
      glow: '#60A5FA',
    },
    {
      title: 'Active Coupons',
      value: activeCount,
      hint: 'Currently available',
      badge: 'Live',
      icon: FiCheckCircle,
      gradient: 'linear-gradient(135deg, #047857 0%, #064E3B 100%)',
      glow: '#34D399',
    },
    {
      title: 'Inactive Coupons',
      value: inactiveCount,
      hint: 'Currently disabled',
      badge: 'Paused',
      icon: FiXCircle,
      gradient: 'linear-gradient(135deg, #B45309 0%, #78350F 100%)',
      glow: '#FBBF24',
    },
    {
      title: 'Percentage Off',
      value: percentageCount,
      hint: 'Percentage discount coupons',
      badge: 'Rate',
      icon: FiGrid,
      gradient: 'linear-gradient(135deg, #6D28D9 0%, #4C1D95 100%)',
      glow: '#A78BFA',
    },
  ];

  return (
    <div className="space-y-6 pb-10 font-sans text-slate-900">
      {/* Header Section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-[1.75rem]">
            Coupons Management
          </h1>
          <p className="mt-1 max-w-2xl text-xs font-medium text-slate-500">
            Manage promotional discount codes, validity windows, and customer usage limits.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleOpenModal()}
          className="admin-primary-button inline-flex items-center justify-center gap-2 self-start rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-sm transition active:scale-95 sm:self-auto"
        >
          <FiPlus className="h-4 w-4" /> Add New Coupon
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {couponStats.map((stat) => {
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
                  <h3 className="truncate text-[11px] font-bold uppercase tracking-[0.1em] text-white/80">
                    {stat.title}
                  </h3>
                  <div className="mt-2.5 truncate text-3xl font-black leading-none tracking-tight text-white">
                    {stat.value}
                  </div>
                </div>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm">
                  <Icon size={22} />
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

      {/* Toolbar: Search and Filters */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] xl:flex-row xl:items-center">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative w-full xl:max-w-[420px]">
            <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search coupons by code or name..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white focus:ring-2 focus:ring-[#0A4731]/15"
            />
          </div>
          <span className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
            {filteredCoupons.length} of {coupons.length} coupons
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter coupons by status"
            className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700 outline-none transition-all focus:border-[#0A4731] focus:bg-white focus:ring-2 focus:ring-[#0A4731]/15"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setViewMode("table")}
              className={`rounded-lg p-2 transition-all ${
                viewMode === "table"
                  ? "bg-[#0A4731] text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
              title="Table View"
              aria-label="Table View"
            >
              <FiList className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("card")}
              className={`rounded-lg p-2 transition-all ${
                viewMode === "card"
                  ? "bg-[#0A4731] text-white shadow-sm"
                  : "text-slate-500 hover:text-slate-800"
              }`}
              title="Card View"
              aria-label="Card View"
            >
              <FiGrid className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content View */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white py-20 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <Loader />
          <p className="mt-3 text-sm font-semibold text-slate-500">Loading coupons...</p>
        </div>
      ) : viewMode === "table" ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] animate-in fade-in duration-200">
          <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3.5">S No</th>
                  <th className="px-4 py-3.5">Code</th>
                  <th className="px-4 py-3.5">Name</th>
                  <th className="px-4 py-3.5">Discount</th>
                  <th className="px-4 py-3.5">Validity</th>
                  <th className="px-4 py-3.5">Usage</th>
                  <th className="px-4 py-3.5">Created</th>
                  <th className="px-4 py-3.5">Scope</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCoupons.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="px-4 py-14 text-center">
                      <FiTag className="mx-auto mb-2.5 h-8 w-8 text-slate-300" />
                      <p className="text-sm font-bold text-slate-500">
                        No coupons found. Create one to get started.
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredCoupons.map((coupon, index) => (
                    <tr key={coupon.id} className="transition-colors hover:bg-slate-50/80">
                      <td className="px-4 py-4 text-xs font-bold text-slate-500">
                        <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg bg-slate-100 px-2 text-slate-600">
                          {index + 1}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex rounded-lg border border-slate-200 bg-slate-100 px-3 py-1 font-mono text-xs font-bold text-slate-800">
                          {coupon.code}
                        </span>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-sm font-bold text-slate-900">{coupon.name}</div>
                        <div className="mt-0.5 max-w-[200px] truncate text-xs font-medium text-slate-400">
                          {coupon.description || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span className="inline-flex rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-black text-[#0A4731]">
                          {coupon.discount_type === 'percentage' ? `${coupon.discount_value}%` : `₹${coupon.discount_value}`}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-xs">
                        <div className="font-semibold text-slate-700">
                          Start: {new Date(coupon.start_date).toLocaleDateString()}
                        </div>
                        <div className="mt-0.5 font-medium text-slate-500">
                          End: {new Date(coupon.expiry_date).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-xs font-bold text-slate-700">
                          {coupon.usage_count} {coupon.usage_limit_global ? `/ ${coupon.usage_limit_global}` : 'used'}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-xs font-medium text-slate-600">
                        {formatDateTime(coupon.created_at)}
                      </td>
                      <td className="px-4 py-4">
                        <span className="text-xs font-semibold capitalize text-slate-700">
                          {coupon.coupon_scope ? coupon.coupon_scope.replace(/_/g, ' ') : 'All'}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-center">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                            coupon.status === 'active'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-rose-200 bg-rose-50 text-rose-700'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              coupon.status === 'active' ? 'bg-emerald-600' : 'bg-rose-600'
                            }`}
                          />
                          {coupon.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleOpenModal(coupon)}
                            aria-label="Edit coupon"
                            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-100"
                          >
                            <FiEdit className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(coupon.id)}
                            aria-label="Delete coupon"
                            className="rounded-xl border border-rose-200 bg-rose-50/70 p-2 text-rose-600 transition hover:bg-rose-100"
                          >
                            <FiTrash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 animate-in fade-in duration-200">
          {filteredCoupons.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-slate-200/90 bg-white py-16 text-center shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
              <FiTag className="mx-auto mb-2.5 h-8 w-8 text-slate-300" />
              <p className="text-sm font-bold text-slate-500">
                No coupons found. Create one to get started.
              </p>
            </div>
          ) : (
            filteredCoupons.map((coupon) => (
              <article
                key={coupon.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-10px_rgba(15,23,42,0.14)]"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="mb-2.5 flex flex-wrap items-center gap-2">
                        <span className="inline-flex rounded-lg border border-slate-200 bg-slate-100 px-3 py-1 font-mono text-xs font-bold text-slate-800">
                          {coupon.code}
                        </span>
                        <span className="inline-flex rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-black text-[#0A4731]">
                          {coupon.discount_type === 'percentage' ? `${coupon.discount_value}% OFF` : `₹${coupon.discount_value} OFF`}
                        </span>
                      </div>
                      <h3 className="truncate text-base font-bold text-slate-900">
                        {coupon.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 min-h-[34px] text-xs font-medium text-slate-500">
                        {coupon.description || "No description provided."}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                        coupon.status === 'active'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-rose-200 bg-rose-50 text-rose-700'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          coupon.status === 'active' ? 'bg-emerald-600' : 'bg-rose-600'
                        }`}
                      />
                      {coupon.status}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Scope
                      </p>
                      <div className="mt-0.5 truncate text-xs font-bold capitalize text-slate-800">
                        {coupon.coupon_scope ? coupon.coupon_scope.replace(/_/g, ' ') : 'All'}
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Usage
                      </p>
                      <div className="mt-0.5 text-xs font-bold text-slate-800">
                        {coupon.usage_count} {coupon.usage_limit_global ? `/ ${coupon.usage_limit_global}` : 'used'}
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Valid Until
                      </p>
                      <div className="mt-0.5 text-xs font-semibold text-slate-700">
                        {new Date(coupon.expiry_date).toLocaleDateString()}
                      </div>
                    </div>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Created
                      </p>
                      <div className="mt-0.5 truncate text-xs font-semibold text-slate-700">
                        {formatDateTime(coupon.created_at)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 border-t border-slate-100 pt-3">
                  <button
                    type="button"
                    onClick={() => handleOpenModal(coupon)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                  >
                    <FiEdit className="h-3.5 w-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(coupon.id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 py-2 text-xs font-bold text-rose-600 transition hover:bg-rose-100"
                  >
                    <FiTrash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {isModalOpen && createPortal(
        <div
          className="admin-theme fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
          onClick={(event) => event.target === event.currentTarget && handleCloseModal()}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="coupon-dialog-title"
            className="flex max-h-[90vh] w-full max-w-[900px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            <header className="flex shrink-0 items-start justify-between gap-4 px-6 py-4 text-white" style={{ background: "var(--admin-sidebar-bg)" }}>
              <div>
                <h2 id="coupon-dialog-title" className="text-xl font-bold tracking-tight">
                  {currentCoupon ? 'Edit Coupon' : 'Create New Coupon'}
                </h2>
                <p className="mt-1 text-sm text-white/75">Manage discount settings and limits</p>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                aria-label="Close coupon dialog"
                className="rounded-full border border-white/25 bg-white/10 p-2 text-white/85 transition hover:bg-white/20 hover:text-white"
              >
                &times;
              </button>
            </header>

            <div className="scrollbar-hide min-h-0 flex-1 overflow-y-auto bg-white p-4 md:p-6">
              <form id="couponForm" onSubmit={handleSubmit} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Coupon Code *</label>
                    <input required type="text" name="code" value={formData.code} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm" placeholder="e.g. SUMMER50" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Coupon Name *</label>
                    <input required type="text" name="name" value={formData.name} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm" placeholder="e.g. Summer Special Sale" />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Description</label>
                    <textarea name="description" value={formData.description} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-medium text-slate-900 text-sm resize-none" rows="2" placeholder="Brief description of the coupon..."></textarea>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Discount Type *</label>
                    <select required name="discount_type" value={formData.discount_type} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm">
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (₹)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Discount Value *</label>
                    <input required type="number" step="0.01" name="discount_value" value={formData.discount_value} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm" placeholder="e.g. 50" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Min Order Value (₹)</label>
                    <input type="number" step="0.01" name="min_order_value" value={formData.min_order_value} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Start Date & Time *</label>
                    <input required type="datetime-local" name="start_date" value={formData.start_date} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Expiry Date & Time *</label>
                    <input required type="datetime-local" name="expiry_date" value={formData.expiry_date} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Total Usage Limit (Global)</label>
                    <input type="number" name="usage_limit_global" value={formData.usage_limit_global} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm" placeholder="Leave blank for unlimited" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Usage Limit Per Customer</label>
                    <input type="number" name="usage_limit_per_customer" value={formData.usage_limit_per_customer} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm" min="1" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1">Status</label>
                    <select name="status" value={formData.status} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm">
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 p-5 border border-emerald-200/80 rounded-2xl bg-emerald-50/40 shadow-sm">
                    <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1 mb-2 block">Coupon Applies To *</label>
                    <select name="coupon_scope" value={formData.coupon_scope} onChange={handleChange} className="w-full bg-white border border-slate-200 rounded-xl px-4 py-3 outline-none focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all font-semibold text-slate-900 text-sm mb-4 shadow-sm">
                      <option value="all">All Products (Global)</option>
                      <option value="first_order_only">First Order Only</option>
                      <option value="new_customers_only">New Customers Only</option>
                      <option value="specific_products">Specific Food(s)</option>
                      <option value="specific_categories">Specific Category(s)</option>
                    </select>

                    {formData.coupon_scope === 'specific_products' && (
                      <div className="mb-2 animate-in fade-in zoom-in-95 duration-300">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1 mb-2 block">Select Foods</label>
                        <select
                          multiple
                          size={Math.min(foods.length || 4, 8)}
                          value={formData.applicable_product_ids}
                          onChange={(event) => handleSelectChange(event, 'applicable_product_ids')}
                          className="w-full min-h-[120px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15"
                        >
                          {foods.length ? (
                            foods.map((food) => (
                              <option key={food.value} value={food.value}>
                                {food.label}
                              </option>
                            ))
                          ) : (
                            <option value="">No products available</option>
                          )}
                        </select>
                      </div>
                    )}

                    {formData.coupon_scope === 'specific_categories' && (
                      <div className="mb-2 animate-in fade-in zoom-in-95 duration-300">
                        <label className="text-[11px] font-bold text-slate-700 uppercase tracking-wider ml-1 mb-2 block">Select Categories</label>
                        <select
                          multiple
                          size={Math.min(categories.length || 4, 8)}
                          value={formData.applicable_category_ids}
                          onChange={(event) => handleSelectChange(event, 'applicable_category_ids')}
                          className="w-full min-h-[120px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15"
                        >
                          {categories.length ? (
                            categories.map((category) => (
                              <option key={category.value} value={category.value}>
                                {category.label}
                              </option>
                            ))
                          ) : (
                            <option value="">No categories available</option>
                          )}
                        </select>
                      </div>
                    )}
                  </div>
                </div>
              </form>
            </div>

            <footer className="flex shrink-0 justify-end gap-3 border-t border-white/10 px-6 py-4" style={{ background: "var(--admin-sidebar-bg)" }}>
              <button
                type="button"
                onClick={handleCloseModal}
                className="rounded-xl border border-white/25 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Cancel
              </button>
              <button
                form="couponForm"
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-2.5 text-sm font-bold text-[#0C3F2E] transition hover:bg-emerald-50"
              >
                Save Coupon
              </button>
            </footer>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default Coupons;
