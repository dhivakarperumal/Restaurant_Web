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
    { title: 'Total Coupons', value: totalCount, hint: 'All discount codes', icon: FiTag, accent: '#f97316', iconBg: 'bg-orange-500' },
    { title: 'Active Coupons', value: activeCount, hint: 'Currently available', icon: FiCheckCircle, accent: '#10b981', iconBg: 'bg-emerald-500' },
    { title: 'Inactive Coupons', value: inactiveCount, hint: 'Currently disabled', icon: FiXCircle, accent: '#3b82f6', iconBg: 'bg-blue-500' },
    { title: 'Percentage Off', value: percentageCount, hint: 'Percentage discount coupons', icon: FiGrid, accent: '#ec4899', iconBg: 'bg-pink-500' },
  ];

  return (
    <div className="space-y-6 pb-10 font-sans text-gray-900">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6 mb-8">
        <div className="flex items-center gap-5">
          <div>
            <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">Coupons Management</h1>
            <p className="max-w-2xl text-sm text-gray-500 mt-0.5">Premium dashboard for managing discount codes, validity, and usage limits.</p>
          </div>
        </div>

        <button
          onClick={() => handleOpenModal()}
          className="inline-flex items-center justify-center gap-2 bg-[#FF5A00] hover:bg-[#E94B00] text-white px-5 py-2.5 rounded-md font-bold text-sm shadow-sm transition active:scale-95 self-start sm:self-auto"
        >
          <FiPlus className="w-6 h-6" /> Add New Coupon
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {couponStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <article key={stat.title} className="relative flex min-h-[194px] min-w-0 flex-col justify-between overflow-hidden rounded-[20px] border border-slate-200/90 bg-white p-5 shadow-[0_4px_16px_-5px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-7px_rgba(15,23,42,0.12)] sm:p-6" style={{ background: `linear-gradient(135deg, #ffffff 48%, ${stat.accent}12 100%)` }}>
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 pt-1">
                  <h3 className="truncate text-[12px] font-bold uppercase tracking-[0.08em] text-slate-500">{stat.title}</h3>
                  <div className="mt-4 truncate text-[30px] font-black leading-none tracking-tight text-slate-900">{stat.value}</div>
                </div>
                <span className={`flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[18px] text-white shadow-[0_5px_12px_-4px_rgba(15,23,42,0.25)] ${stat.iconBg}`}><Icon size={27} /></span>
              </div>
              <div className="relative z-10 mt-5 flex items-center gap-2 border-t border-slate-100/90 pt-3.5 text-xs">
                <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-200/80 bg-emerald-50/90 px-2 py-0.5 text-[11px] font-bold text-emerald-600">↑ 12%</span>
                <span className="truncate font-medium text-slate-500">{stat.hint}</span>
                <span className="ml-auto h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: stat.accent }} />
              </div>
              <span aria-hidden="true" className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-20 blur-2xl" style={{ backgroundColor: stat.accent }} />
            </article>
          );
        })}
      </div>

      {/* Toolbar: Search and Refresh */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-white border border-gray-200 p-4 rounded-2xl shadow-sm mb-6">
        <div className="relative flex-1 max-w-xl w-full">
          <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search coupons by code or name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-1/2 pl-11 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl outline-none font-medium text-gray-900 text-sm focus:bg-white focus:border-[#FF5A00] focus:ring-2 focus:ring-[#FF5A00]/20 transition-all placeholder:text-gray-400"
          />
        </div>

        <div className="flex items-center gap-3 self-end xl:self-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter coupons by status"
            className="bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-gray-700 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-2 focus:ring-[#FF5A00]/20 transition-all"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <div className="flex bg-gray-100 border border-gray-200 p-1 rounded-xl">
            <button
              onClick={() => setViewMode("table")}
              className={`p-2.5 rounded-lg transition ${viewMode === "table" ? "bg-white text-[#FF5A00] shadow-sm font-bold" : "text-gray-500 hover:text-[#FF5A00]"}`}
              title="Table View"
            >
              <FiList className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("card")}
              className={`p-2.5 rounded-lg transition ${viewMode === "card" ? "bg-white text-[#FF5A00] shadow-sm font-bold" : "text-gray-500 hover:text-[#FF5A00]"}`}
              title="Card View"
            >
              <FiGrid className="w-4 h-4" />
            </button>
          </div>
         
        </div>
      </div>

      {/* Main Content View */}
      {viewMode === "table" ? (
      <div className="bg-white rounded-2xl overflow-hidden shadow-sm animate-in fade-in duration-200">
        <div className="overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-orange-50 text-left text-sm font-semibold text-orange-700 border-b border-orange-100">
                <th className="px-4 py-4 text-xs font-bold">S No</th>
                <th className="px-4 py-4 text-xs font-bold ">Code</th>
                <th className="px-4 py-4 text-xs font-bold ">Name</th>
                <th className="px-4 py-4 text-xs font-bold ">Discount</th>
                <th className="px-4 py-4 text-xs font-bold ">Validity</th>
                <th className="px-4 py-4 text-xs font-bold ">Usage</th>
                <th className="px-4 py-4 text-xs font-bold ">Created</th>
                <th className="px-4 py-4 text-xs font-bold ">Scope</th>
                <th className="px-4 py-4 text-xs font-bold  text-center">Status</th>
                <th className="px-4 py-4 text-xs font-bold  text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCoupons.length === 0 ? (
                <tr>
                  <td colSpan="10" className="p-8 text-center text-slate-500 font-semibold">
                    No coupons found. Create one to get started.
                  </td>
                </tr>
              ) : (
                filteredCoupons.map((coupon, index) => (
                  <tr key={coupon.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4 text-sm font-bold text-slate-600">{index + 1}</td>
                    <td className="px-6 py-4">
                      <span className="inline-flex px-3 py-1 bg-gray-100 text-gray-800 font-bold text-xs rounded-lg border border-gray-200">
                        {coupon.code}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{coupon.name}</div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1 max-w-[200px] truncate">{coupon.description}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-black text-[#FF5A00] text-sm">
                        {coupon.discount_type === 'percentage' ? `${coupon.discount_value}%` : `₹${coupon.discount_value}`}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-semibold text-slate-600">Start: {new Date(coupon.start_date).toLocaleDateString()}</div>
                      <div className="text-xs font-semibold text-slate-600 mt-1">End: {new Date(coupon.expiry_date).toLocaleDateString()}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold text-slate-700">{coupon.usage_count} {coupon.usage_limit_global ? `/ ${coupon.usage_limit_global}` : 'used'}</div>
                    </td>
                    <td className="px-6 py-4 text-xs font-semibold text-slate-600">{formatDateTime(coupon.created_at)}</td>
                    <td className="px-6 py-4">
                      <div className="text-xs font-bold text-slate-700 capitalize">
                        {coupon.coupon_scope ? coupon.coupon_scope.replace(/_/g, ' ') : 'All'}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg border ${coupon.status === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-rose-50 text-rose-600 border-rose-200'}`}>
                        {coupon.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => handleOpenModal(coupon)} className="p-2 text-[#FF5A00] hover:bg-orange-50 rounded-xl transition mr-2">
                        <FiEdit className="w-4 h-4" />
                      </button>
                      <button onClick={() => handleDelete(coupon.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition">
                        <FiTrash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 animate-in fade-in duration-200">
          {filteredCoupons.length === 0 ? (
            <div className="col-span-full p-8 bg-white rounded-2xl text-center text-slate-500 font-semibold shadow-sm border border-slate-100">
              No coupons found. Create one to get started.
            </div>
          ) : (
            filteredCoupons.map((coupon) => (
              <div key={coupon.id} className="bg-white p-6 rounded-2xl shadow-sm hover:shadow-md transition border border-slate-100 flex flex-col gap-4">
                <div className="flex justify-between items-start gap-4">
                  <div>
                    <span className="inline-flex px-3 py-1 bg-gray-100 text-gray-800 font-bold text-xs rounded-lg border border-gray-200 mb-3">
                      {coupon.code}
                    </span>
                    <h3 className="font-black text-slate-800 text-lg leading-tight">{coupon.name}</h3>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-1 line-clamp-2">{coupon.description}</p>
                  </div>
                  <span className={`px-3 py-1 text-[10px] font-black uppercase tracking-widest rounded-lg border flex-shrink-0 ${coupon.status === 'active' ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-rose-50 text-rose-600 border-rose-200'}`}>
                    {coupon.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100 mt-2">
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Discount</p>
                    <div className="font-black text-[#FF5A00]">
                      {coupon.discount_type === 'percentage' ? `${coupon.discount_value}%` : `₹${coupon.discount_value}`}
                    </div>
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Scope</p>
                    <div className="font-bold text-slate-700 text-sm capitalize">{coupon.coupon_scope ? coupon.coupon_scope.replace(/_/g, ' ') : 'All'}</div>
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Usage</p>
                    <div className="font-bold text-slate-700 text-sm">{coupon.usage_count} {coupon.usage_limit_global ? `/ ${coupon.usage_limit_global}` : ''}</div>
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Valid Until</p>
                    <div className="font-bold text-slate-700 text-sm">{new Date(coupon.expiry_date).toLocaleDateString()}</div>
                  </div>
                  <div className="col-span-2 border-t border-slate-200 pt-3">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Created</p>
                    <div className="font-bold text-slate-700 text-sm">{formatDateTime(coupon.created_at)}</div>
                  </div>
                </div>

                <div className="flex justify-end gap-2 mt-auto pt-2">
                  <button onClick={() => handleOpenModal(coupon)} className="p-2 text-[#FF5A00] hover:bg-orange-50 rounded-xl transition">
                    <FiEdit className="w-4 h-4" />
                  </button>
                  <button onClick={() => handleDelete(coupon.id)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-xl transition">
                    <FiTrash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Coupon Code *</label>
                    <input required type="text" name="code" value={formData.code} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm" placeholder="e.g. SUMMER50" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Coupon Name *</label>
                    <input required type="text" name="name" value={formData.name} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm" placeholder="e.g. Summer Special Sale" />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Description</label>
                    <textarea name="description" value={formData.description} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm resize-none" rows="2" placeholder="Brief description of the coupon..."></textarea>
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Discount Type *</label>
                    <select required name="discount_type" value={formData.discount_type} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm">
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed Amount (₹)</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Discount Value *</label>
                    <input required type="number" step="0.01" name="discount_value" value={formData.discount_value} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm" placeholder="e.g. 50" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Min Order Value (₹)</label>
                    <input type="number" step="0.01" name="min_order_value" value={formData.min_order_value} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Start Date & Time *</label>
                    <input required type="datetime-local" name="start_date" value={formData.start_date} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Expiry Date & Time *</label>
                    <input required type="datetime-local" name="expiry_date" value={formData.expiry_date} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm" />
                  </div>

                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Total Usage Limit (Global)</label>
                    <input type="number" name="usage_limit_global" value={formData.usage_limit_global} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm" placeholder="Leave blank for unlimited" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Usage Limit Per Customer</label>
                    <input type="number" name="usage_limit_per_customer" value={formData.usage_limit_per_customer} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm" min="1" />
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1">Status</label>
                    <select name="status" value={formData.status} onChange={handleChange} className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm">
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                  </div>

                  <div className="md:col-span-2 p-6 border-2 border-dashed border-orange-100 rounded-[2rem] bg-orange-50/30 shadow-sm">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1 mb-2 block">Coupon Applies To *</label>
                    <select name="coupon_scope" value={formData.coupon_scope} onChange={handleChange} className="w-full bg-white border border-slate-200 rounded-2xl px-5 py-3.5 outline-none focus:border-[#FF5A00] focus:ring-4 focus:ring-orange-500/10 transition-all font-black text-black text-sm mb-4 shadow-sm">
                      <option value="all">All Products (Global)</option>
                      <option value="first_order_only">First Order Only</option>
                      <option value="new_customers_only">New Customers Only</option>
                      <option value="specific_products">Specific Food(s)</option>
                      <option value="specific_categories">Specific Category(s)</option>
                    </select>

                    {formData.coupon_scope === 'specific_products' && (
                      <div className="mb-4 animate-in fade-in zoom-in-95 duration-300">
                        <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1 mb-2 block">Select Foods</label>
                        <select
                          multiple
                          size={Math.min(foods.length || 4, 8)}
                          value={formData.applicable_product_ids}
                          onChange={(event) => handleSelectChange(event, 'applicable_product_ids')}
                          className="w-full min-h-[120px] rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-black outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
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
                      <div className="mb-4 animate-in fade-in zoom-in-95 duration-300">
                        <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest ml-1 mb-2 block">Select Categories</label>
                        <select
                          multiple
                          size={Math.min(categories.length || 4, 8)}
                          value={formData.applicable_category_ids}
                          onChange={(event) => handleSelectChange(event, 'applicable_category_ids')}
                          className="w-full min-h-[120px] rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-black outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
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
            
            <footer className="flex shrink-0 justify-end gap-3 border-t border-white/10 px-4 py-4" style={{ background: "var(--admin-sidebar-bg)" }}>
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
