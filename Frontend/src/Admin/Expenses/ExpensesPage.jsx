import React, { useState, useEffect } from "react";
import Select from 'react-select';

const customSelectStyles = {
  control: (provided, state) => ({
    ...provided,
    backgroundColor: state.isFocused ? '#ffffff' : '#f8fafc',
    border: `1px solid ${state.isFocused ? '#0A4731' : '#e2e8f0'}`,
    boxShadow: state.isFocused ? '0 0 0 2px rgba(10, 71, 49, 0.14)' : 'none',
    outline: 'none',
    minHeight: '42px',
    height: '42px',
    borderRadius: '12px',

    '&:hover': {
      border: '1px solid #0A4731',
    },
  }),

  valueContainer: (provided) => ({
    ...provided,
    padding: '0 12px',
    fontSize: '13px',
  }),

  singleValue: (provided) => ({
    ...provided,
    color: '#0f172a',
    fontSize: '13px',
    fontWeight: '500',
  }),

  placeholder: (provided) => ({
    ...provided,
    color: '#94a3b8',
    fontSize: '13px',
  }),

  input: (provided) => ({
    ...provided,
    color: '#0f172a',
    fontSize: '13px',
    margin: 0,
    padding: 0,
  }),

  menu: (provided) => ({
    ...provided,
    background: '#ffffff',
    border: '1px solid #e2e8f0',
    borderRadius: '12px',
    overflow: 'hidden',
    boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.12)',
    zIndex: 99999,
  }),

  menuPortal: (provided) => ({
    ...provided,
    zIndex: 99999,
  }),

  menuList: (provided) => ({
    ...provided,
    padding: '4px',
    fontSize: '13px',
  }),

  option: (provided, state) => ({
    ...provided,
    fontSize: '13px',
    padding: '8px 12px',
    borderRadius: '8px',
    backgroundColor: state.isSelected
      ? '#0A4731'
      : state.isFocused
        ? 'rgba(10, 71, 49, 0.08)'
        : '#ffffff',
    color: state.isSelected ? '#ffffff' : '#0f172a',
    cursor: 'pointer',
    ':active': {
      backgroundColor: '#083A28',
    },
  }),

  indicatorSeparator: () => ({
    display: 'none',
  }),

  dropdownIndicator: (provided) => ({
    ...provided,
    color: '#64748b',
    padding: '6px',
  }),
};
import { toast, Toaster } from "react-hot-toast";
import { Receipt, DollarSign, PlusCircle, CheckCircle2, AlertCircle, Loader2, X, Download, Edit2, Trash2, List, LayoutGrid } from "lucide-react";
import api, { BACKEND_BASE_URL } from "../../api";
import ModalPortal from "../../CommonComponents/ModalPortal";

function Modal({ open, onClose, title, children, footer }) {
  if (!open) return null;
  return (
    <ModalPortal>
      <div
        className="admin-theme fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <div role="dialog" aria-modal="true" aria-labelledby="expense-modal-title" className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
          <header className="flex shrink-0 items-start justify-between gap-4 px-6 py-4 text-white" style={{ background: "var(--admin-sidebar-bg)" }}>
            <h2 id="expense-modal-title" className="text-xl font-semibold text-white">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="rounded-full border border-white/25 bg-white/10 p-2 text-white/85 transition hover:bg-white/20 hover:text-white"
            >
              <X size={20} />
            </button>
          </header>
          <div className="scrollbar-hide min-h-0 flex-1 overflow-y-auto p-4 md:p-6">{children}</div>
          {footer}
        </div>
      </div>
    </ModalPortal>
  );
}

const ExpensesPage = () => {
  const [fund, setFund] = useState(0);
  const [expenses, setExpenses] = useState([]);
  const [showFundForm, setShowFundForm] = useState(false);
  const [showExpenseForm, setShowExpenseForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [employees, setEmployees] = useState([]);
  const [filters, setFilters] = useState({
    search: "",
    expenseType: "",
    paymentMethod: "",
    datePreset: "all",
    dateFrom: "",
    dateTo: "",
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [viewMode, setViewMode] = useState("table");
  const itemsPerPage = 10;

  // Add Form states
  const [fundAmount, setFundAmount] = useState("");
  const [expenseData, setExpenseData] = useState({
    expense_type: "",
    date_of_payment: "",
    amount: "",
    payment_type: "",
    paid_to: "",
    description: "",
    invoice_number: "",
  });
  const [customExpenseType, setCustomExpenseType] = useState("");
  const [billFile, setBillFile] = useState(null);

  // Edit Form states
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [editExpenseData, setEditExpenseData] = useState({
    expense_type: "",
    date_of_payment: "",
    amount: "",
    payment_type: "",
    paid_to: "",
    description: "",
    invoice_number: "",
  });
  const [editCustomExpenseType, setEditCustomExpenseType] = useState("");
  const [editBillFile, setEditBillFile] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchFund = async () => {
    try {
      const { data } = await api.get("/fund");
      if (data.success) {
        setFund(data.available_fund);
      }
    } catch (error) {
      console.error("Error fetching fund", error);
    }
  };

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const { data } = await api.get("/expenses");
      if (data.success) {
        setExpenses(data.expenses || []);
      }
    } catch (error) {
      console.error("Error fetching expenses", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployees = async () => {
    try {
      const { data } = await api.get("/employees");
      if (data?.data) {
        setEmployees(data.data);
      }
    } catch (error) {
      console.error("Error fetching employees", error);
    }
  };

  useEffect(() => {
    fetchFund();
    fetchExpenses();
    fetchEmployees();
  }, []);

  const handleUpdateFund = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post("/fund", { available_fund: parseFloat(fundAmount) });
      if (data.success) {
        toast.success("Fund updated successfully", {
          style: { background: '#10b981', color: '#fff' },
        });
        setFund(data.available_fund);
        setShowFundForm(false);
        setFundAmount("");
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Error updating fund", {
        style: { background: '#ef4444', color: '#fff' },
      });
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();

    const finalExpenseType = expenseData.expense_type === "Other"
      ? customExpenseType.trim()
      : expenseData.expense_type;

    if (!finalExpenseType) {
      toast.error("Please enter an expense type", {
        style: { background: '#ef4444', color: '#fff' },
      });
      return;
    }

    if (!expenseData.payment_type || !expenseData.payment_type.trim()) {
      toast.error("Please select a payment mode", {
        style: { background: '#ef4444', color: '#fff' },
      });
      return;
    }

    const formData = new FormData();
    formData.append("expense_type", finalExpenseType);
    formData.append("date_of_payment", expenseData.date_of_payment);
    formData.append("amount", expenseData.amount);
    formData.append("payment_type", expenseData.payment_type);
    formData.append("paid_to", expenseData.paid_to);
    formData.append("description", expenseData.description);
    formData.append("invoice_number", expenseData.invoice_number);
    if (billFile) {
      formData.append("upload_bill", billFile);
    }

    try {
      const { data } = await api.post("/expenses", formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      if (data.success) {
        toast.success("Expense added successfully", {
          style: { background: '#10b981', color: '#fff' },
        });
        setShowExpenseForm(false);
        setExpenseData({
          expense_type: "",
          date_of_payment: "",
          amount: "",
          payment_type: "",
          paid_to: "",
          description: "",
          invoice_number: "",
        });
        setCustomExpenseType("");
        setBillFile(null);
        fetchFund();
        fetchExpenses();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Error adding expense", {
        style: { background: '#ef4444', color: '#fff' },
      });
    }
  };

  const openEditModal = (exp) => {
    const isStandardType = expenseFormTypeOptions.includes(exp.expense_type);
    setEditingExpense(exp);
    setEditExpenseData({
      expense_type: isStandardType ? exp.expense_type : "Other",
      date_of_payment: exp.date_of_payment ? new Date(exp.date_of_payment).toISOString().slice(0, 10) : "",
      amount: exp.amount || "",
      payment_type: exp.payment_type || "",
      paid_to: exp.paid_to || "",
      description: exp.description || "",
      invoice_number: exp.invoice_number || "",
    });
    setEditCustomExpenseType(isStandardType ? "" : (exp.expense_type || ""));
    setEditBillFile(null);
    setShowEditModal(true);
  };

  const handleUpdateExpense = async (e) => {
    e.preventDefault();
    if (!editingExpense) return;

    const finalExpenseType = editExpenseData.expense_type === "Other"
      ? editCustomExpenseType.trim()
      : editExpenseData.expense_type;

    if (!finalExpenseType) {
      toast.error("Please enter an expense type");
      return;
    }

    if (!editExpenseData.payment_type || !editExpenseData.payment_type.trim()) {
      toast.error("Please select a payment mode", {
        style: { background: '#ef4444', color: '#fff' },
      });
      return;
    }

    const formData = new FormData();
    formData.append("expense_type", finalExpenseType);
    formData.append("date_of_payment", editExpenseData.date_of_payment);
    formData.append("amount", editExpenseData.amount);
    formData.append("payment_type", editExpenseData.payment_type);
    formData.append("paid_to", editExpenseData.paid_to);
    formData.append("description", editExpenseData.description);
    formData.append("invoice_number", editExpenseData.invoice_number);
    if (editBillFile) {
      formData.append("upload_bill", editBillFile);
    }

    setSavingEdit(true);
    try {
      const expenseId = editingExpense.expense_id || editingExpense.id;
      const { data } = await api.put(`/expenses/${expenseId}`, formData, {
        headers: { "Content-Type": "multipart/form-data" }
      });
      if (data.success) {
        toast.success("Expense updated successfully", {
          style: { background: '#10b981', color: '#fff' },
        });
        setShowEditModal(false);
        setEditingExpense(null);
        setEditBillFile(null);
        fetchFund();
        fetchExpenses();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Error updating expense", {
        style: { background: '#ef4444', color: '#fff' },
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteExpense = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const expenseId = deleteTarget.expense_id || deleteTarget.id;
      const { data } = await api.delete(`/expenses/${expenseId}`);
      if (data.success) {
        toast.success("Expense deleted successfully", {
          style: { background: '#10b981', color: '#fff' },
        });
        setDeleteTarget(null);
        fetchFund();
        fetchExpenses();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Error deleting expense", {
        style: { background: '#ef4444', color: '#fff' },
      });
    } finally {
      setDeleting(false);
    }
  };

  const expenseFormTypeOptions = [
    "Food & Ingredients",
    "Meat & Seafood",
    "Produce & Vegetables",
    "Dairy & Bakery",
    "Beverages",
    "Cooking Oil & Spices",
    "Packaging & Takeaway Supplies",
    "Kitchen Supplies",
    "Cleaning & Sanitation",
    "Kitchen Equipment",
    "Equipment Repair",
    "Kitchen Maintenance",
    "Dining Area Maintenance",
    "Restaurant Rent",
    "Kitchen Gas",
    "Electricity Bill",
    "Water Bill",
    "Internet & Phone",
    "Restaurant Supplies",
    "Staff Uniforms",
    "Staff Training",
    "Local Delivery & Transport",
    "Staff Wages",
    "Staff Meals & Welfare",
    "Delivery Platform Commission",
    "Pest Control",
    "Licenses & Permits",
    "Waste Management",
    "POS Software & Subscriptions",
    "Online Ordering & Website",
    "Marketing & Promotions",
    "Restaurant Furniture",
    "POS & Computer Equipment",
    "Taxes",
    "Insurance",
    "Miscellaneous Restaurant Expense",
    "Miscellaneous",
    "Other",
  ];
  const expenseFilterTypeOptions = [
    "Salary",
    "Staff Wages",
    "Project Payment",
    "Income",
    "Food & Ingredients",
    "Meat & Seafood",
    "Produce & Vegetables",
    "Dairy & Bakery",
    "Beverages",
    "Cooking Oil & Spices",
    "Packaging & Takeaway Supplies",
    "Kitchen Supplies",
    "Cleaning & Sanitation",
    "Kitchen Equipment",
    "Equipment Repair",
    "Kitchen Maintenance",
    "Dining Area Maintenance",
    "Restaurant Rent",
    "Gas & Fuel",
    "Kitchen Gas",
    "Internet & Phone",
    "Restaurant Supplies",
    "Staff Uniforms",
    "Staff Training",
    "Local Delivery & Transport",
    "POS Software & Subscriptions",
    "Online Ordering & Website",
    "Marketing & Promotions",
    "Restaurant Furniture",
    "POS & Computer Equipment",
    "Miscellaneous Restaurant Expense",
    "Office Rent",
    "Electricity Bill",
    "Water Bill",
    "Internet Bill",
    "Phone Bill",
    "Office Maintenance",
    "Office Supplies",
    "Stationery",
    "Snacks & Tea",
    "Travel Expense",
    "Fuel Expense",
    "Software Subscription",
    "Cloud Hosting",
    "Domain & SSL",
    "Marketing",
    "Advertising",
    "Courier & Shipping",
    "Furniture",
    "Computer & Accessories",
    "Employee Welfare",
    "Staff Meals & Welfare",
    "Delivery Platform Commission",
    "Pest Control",
    "Licenses & Permits",
    "Waste Management",
    "Transportation & Delivery",
    "Training",
    "Taxes",
    "Insurance",
    "Miscellaneous",
    "Other",
  ];
  const paymentMethodOptions = ["Cash", "Bank Transfer", "Credit Card", "UPI", "Cheque"];
  const datePresetOptions = [
    { value: "all", label: "All" },
    { value: "today", label: "Today" },
    { value: "yesterday", label: "Yesterday" },
    { value: "this_week", label: "This Week" },
    { value: "this_month", label: "This Month" },
    { value: "custom", label: "Custom Range" },
  ];
  const isOtherExpenseType = expenseData.expense_type === "Other";

  const isCreditEntry = (entry) => {
    const type = String(entry?.expense_type || "").trim().toLowerCase();
    return type === "income" || type === "project payment" || type === "internship payment";
  };

  const isEditableExpense = (entry) => {
    const type = String(entry?.expense_type || "").trim().toLowerCase();
    return (
      type !== "income" &&
      type !== "project payment" &&
      type !== "internship payment" &&
      type !== "salary" &&
      !isCreditEntry(entry)
    );
  };

  const filteredExpenses = expenses.filter((exp) => {
    if (filters.expenseType && exp.expense_type !== filters.expenseType) return false;
    if (filters.paymentMethod && exp.payment_type !== filters.paymentMethod) return false;

    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      const haystack = [
        exp.expense_type,
        exp.paid_to,
        exp.from_name,
        exp.payment_type,
        exp.invoice_number,
        exp.description,
        exp.amount ? String(exp.amount) : '',
      ].filter(Boolean).join(' ').toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (filters.datePreset === "all") return true;

    const expenseDate = exp.date_of_payment ? new Date(exp.date_of_payment) : null;
    if (!expenseDate || isNaN(expenseDate.getTime())) return false;

    const today = new Date();
    const startOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    const endOfToday = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 23, 59, 59, 999);

    let dateMatch = true;
    if (filters.datePreset === "today") {
      dateMatch = Boolean(expenseDate >= startOfToday && expenseDate <= endOfToday);
    } else if (filters.datePreset === "yesterday") {
      const yesterday = new Date(startOfToday);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayEnd = new Date(startOfToday);
      yesterdayEnd.setDate(yesterdayEnd.getDate() - 1);
      yesterdayEnd.setHours(23, 59, 59, 999);
      dateMatch = Boolean(expenseDate >= yesterday && expenseDate <= yesterdayEnd);
    } else if (filters.datePreset === "this_week") {
      const weekStart = new Date(startOfToday);
      weekStart.setDate(startOfToday.getDate() - startOfToday.getDay());
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      dateMatch = Boolean(expenseDate >= weekStart && expenseDate <= weekEnd);
    } else if (filters.datePreset === "this_month") {
      const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
      const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0, 23, 59, 59, 999);
      dateMatch = Boolean(expenseDate >= monthStart && expenseDate <= monthEnd);
    } else if (filters.datePreset === "custom") {
      const fromDate = filters.dateFrom ? new Date(filters.dateFrom) : null;
      const toDate = filters.dateTo ? new Date(filters.dateTo) : null;
      if (fromDate) fromDate.setHours(0, 0, 0, 0);
      if (toDate) toDate.setHours(23, 59, 59, 999);
      if (fromDate && expenseDate < fromDate) dateMatch = false;
      if (toDate && expenseDate > toDate) dateMatch = false;
    }

    return dateMatch;
  });

  const totalPages = Math.max(1, Math.ceil(filteredExpenses.length / itemsPerPage));
  const paginatedExpenses = filteredExpenses.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  React.useEffect(() => {
    setCurrentPage((prev) => Math.min(prev, totalPages));
  }, [totalPages]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [filters, expenses.length]);

  const filteredSpendEntries = filteredExpenses.filter((exp) => !isCreditEntry(exp));
  const totalSpent = filteredSpendEntries.reduce((acc, exp) => acc + parseFloat(exp.amount || 0), 0);
  const categoryBreakdown = Object.entries(
    filteredSpendEntries.reduce((acc, exp) => {
      const key = exp.expense_type || "Miscellaneous";
      acc[key] = (acc[key] || 0) + parseFloat(exp.amount || 0);
      return acc;
    }, {})
  )
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);

  const chartColors = ["#0A4731", "#1D4ED8", "#D97706", "#6D28D9", "#0F766E", "#E11D48"];
  const pieSegments = categoryBreakdown.length > 0
    ? categoryBreakdown.map((item, index) => {
      return `${chartColors[index % chartColors.length]} ${index === 0 ? 0 : categoryBreakdown.slice(0, index).reduce((sum, entry) => sum + (entry.value / totalSpent) * 100, 0)}% ${index === categoryBreakdown.length - 1 ? 100 : categoryBreakdown.slice(0, index + 1).reduce((sum, entry) => sum + (entry.value / totalSpent) * 100, 0)}%`;
    })
    : ["#1f3228 0% 100%"];

  const monthlyTrend = Array.from({ length: 12 }, (_, index) => {
    const monthName = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][index];
    const monthValue = filteredSpendEntries.reduce((sum, exp) => {
      const expenseDate = exp.date_of_payment ? new Date(exp.date_of_payment) : null;
      if (!expenseDate) return sum;
      return expenseDate.getMonth() === index ? sum + parseFloat(exp.amount || 0) : sum;
    }, 0);
    return { monthName, monthValue };
  });

  const maxMonthlyValue = Math.max(...monthlyTrend.map((item) => item.monthValue), 1);

  return (
    <div className="space-y-6 pb-10 text-slate-900">
      <Toaster position="top-right" />

      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-[#0A4731]">
            <Receipt size={21} />
          </div>
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900">All Expenses</h1>
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              Track restaurant spending, supplier payments, and operating costs
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowExpenseForm(!showExpenseForm)}
            className="admin-primary-button inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold text-white shadow-sm transition active:scale-95"
          >
            {showExpenseForm ? <X size={15} /> : <PlusCircle size={15} />}
            {showExpenseForm ? "Cancel" : "Add Expense"}
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Available Fund",
            value: parseFloat(fund) < 0 ? `- ₹${Math.abs(parseFloat(fund)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : `₹${parseFloat(fund).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            hint: "Current restaurant balance",
            badge: parseFloat(fund) < 0 ? "Low" : "Balance",
            icon: DollarSign,
            gradient: parseFloat(fund) < 0
              ? "linear-gradient(135deg, #BE123C 0%, #881337 100%)"
              : "linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)",
            glow: parseFloat(fund) < 0 ? "#FB7185" : "#60A5FA",
            isFund: true,
          },
          {
            title: "Total Spent",
            value: `₹${totalSpent.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            hint: "Total outflow recorded",
            badge: "Outflow",
            icon: Receipt,
            gradient: "linear-gradient(135deg, #B45309 0%, #78350F 100%)",
            glow: "#FBBF24",
          },
          {
            title: "Transactions",
            value: filteredExpenses.length,
            hint: `${expenses.length} total entries`,
            badge: "Logs",
            icon: CheckCircle2,
            gradient: "linear-gradient(135deg, #047857 0%, #064E3B 100%)",
            glow: "#34D399",
          },
          {
            title: "Expense Categories",
            value: categoryBreakdown.length,
            hint: "Active spending types",
            badge: "Types",
            icon: AlertCircle,
            gradient: "linear-gradient(135deg, #6D28D9 0%, #4C1D95 100%)",
            glow: "#A78BFA",
          },
        ].map((stat) => {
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
                  <div className="flex items-center justify-between gap-1.5">
                    <h3 className="truncate text-[11px] font-bold uppercase tracking-[0.1em] text-white/80">
                      {stat.title}
                    </h3>
                    {stat.isFund && !showFundForm && (
                      <button
                        type="button"
                        onClick={() => setShowFundForm(true)}
                        className="shrink-0 rounded-lg border border-white/25 bg-white/15 px-2.5 py-0.5 text-[10px] font-bold text-white transition hover:bg-white/25"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5 truncate text-2xl font-black leading-tight tracking-tight text-white sm:text-[28px]">
                    {stat.value}
                  </div>
                </div>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm">
                  <Icon size={22} strokeWidth={2.2} />
                </span>
              </div>

              {stat.isFund && showFundForm ? (
                <div className="relative z-20 mt-3">
                  <form onSubmit={handleUpdateFund} className="flex gap-1.5">
                    <input
                      type="number"
                      step="0.01"
                      value={fundAmount}
                      onChange={(e) => setFundAmount(e.target.value)}
                      className="w-full min-w-0 rounded-lg border border-white/30 bg-white/95 px-2.5 py-1.5 text-xs font-semibold text-slate-900 placeholder:text-slate-400 focus:outline-none"
                      placeholder="Amount"
                      required
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-white px-3 py-1 text-xs font-bold text-[#0A4731] transition hover:bg-emerald-50"
                    >
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowFundForm(false)}
                      className="rounded-lg border border-white/25 bg-white/15 px-2 py-1 text-xs text-white transition hover:bg-white/25"
                    >
                      ×
                    </button>
                  </form>
                </div>
              ) : (
                <div className="relative z-10 mt-4 flex items-center gap-2 rounded-xl border border-white/20 bg-black/20 px-3 py-1.5 text-xs backdrop-blur-sm">
                  <span className="inline-flex shrink-0 items-center rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    {stat.badge}
                  </span>
                  <span className="truncate font-medium text-white/85">{stat.hint}</span>
                </div>
              )}
            </article>
          );
        })}
      </div>

      <Modal
        open={showExpenseForm}
        onClose={() => setShowExpenseForm(false)}
        title="Record Restaurant Expense"
        footer={
          <footer className="flex shrink-0 justify-end gap-3 border-t border-white/10 px-4 py-4" style={{ background: "var(--admin-sidebar-bg)" }}>
            <button type="button" onClick={() => setShowExpenseForm(false)}
              className="rounded-xl border border-white/25 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20">
              Cancel
            </button>
            <button form="add-expense-form" type="submit"
              className="rounded-xl bg-white px-6 py-2.5 text-sm font-bold text-[#0C3F2E] transition hover:bg-emerald-50">
              Submit Expense
            </button>
          </footer>
        }
      >
        <form id="add-expense-form" onSubmit={handleAddExpense} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Restaurant Expense Category</label>
            <Select
              options={[
                ...expenseFormTypeOptions.map(option => ({ value: option, label: option }))
              ]}
              value={expenseData.expense_type ? { value: expenseData.expense_type, label: expenseData.expense_type } : null}
              onChange={(option) => {
                const value = option ? option.value : "";
                setExpenseData((prev) => ({
                  ...prev,
                  expense_type: value,
                  paid_to: value === "Salary" || value === "Staff Wages" ? prev.paid_to : "",
                }));
                if (value !== "Other") {
                  setCustomExpenseType("");
                }
              }}
              styles={customSelectStyles}
              menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
              placeholder="Choose a category, e.g. Food & Ingredients"
              isSearchable={true}
            />
            {isOtherExpenseType && (
              <div className="mt-2">
                <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Custom Restaurant Expense</label>
                <input
                  type="text"
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
                  placeholder="e.g. Refrigerator servicing"
                  value={customExpenseType}
                  onChange={(e) => setCustomExpenseType(e.target.value)}
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Supplier / Paid To</label>
            <input type="text" required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
              placeholder="e.g. Fresh produce supplier or gas distributor"
              value={expenseData.paid_to} onChange={(e) => setExpenseData({ ...expenseData, paid_to: e.target.value })} />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Business</label>
            <input type="text" disabled
              className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-500"
              value="Restaurant Operations" />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Payment Date</label>
            <input type="date" required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition scheme-light"
              value={expenseData.date_of_payment} onChange={(e) => setExpenseData({ ...expenseData, date_of_payment: e.target.value })} />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Expense Amount (₹)</label>
            <input type="number" step="0.01" required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
              placeholder="Enter amount in ₹"
              value={expenseData.amount} onChange={(e) => setExpenseData({ ...expenseData, amount: e.target.value })} />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">
              Payment Method <span className="text-rose-500 font-bold">*</span>
            </label>
            <Select
              options={[
                { value: 'Cash', label: 'Cash' },
                { value: 'Bank Transfer', label: 'Bank Transfer' },
                { value: 'Credit Card', label: 'Credit Card' },
                { value: 'UPI', label: 'UPI' },
                { value: 'Cheque', label: 'Cheque' }
              ]}
              value={expenseData.payment_type ? { value: expenseData.payment_type, label: expenseData.payment_type } : null}
              onChange={(option) => setExpenseData({ ...expenseData, payment_type: option ? option.value : "" })}
              styles={customSelectStyles}
              menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
              placeholder="Select how the restaurant paid"
              isSearchable={false}
              required
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Receipt / Invoice Number</label>
            <input type="text"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
              placeholder="Enter receipt or invoice number (optional)"
              value={expenseData.invoice_number} onChange={(e) => setExpenseData({ ...expenseData, invoice_number: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Expense Notes</label>
            <textarea rows="2"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
              placeholder="Add details such as items purchased, quantity, or the reason for this expense"
              value={expenseData.description} onChange={(e) => setExpenseData({ ...expenseData, description: e.target.value })}></textarea>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Upload Supplier Bill / Receipt (Optional)</label>
            <input type="file" accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-[#0A4731] hover:file:bg-emerald-100 transition cursor-pointer"
              onChange={(e) => setBillFile(e.target.files[0])} />
          </div>
        </form>
      </Modal>

      {/* Edit Expense Modal */}
      <Modal
        open={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Edit Restaurant Expense"
        footer={
          <footer className="flex shrink-0 justify-end gap-3 border-t border-white/10 px-4 py-4" style={{ background: "var(--admin-sidebar-bg)" }}>
            <button type="button" onClick={() => setShowEditModal(false)} disabled={savingEdit}
              className="rounded-xl border border-white/25 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-60">
              Cancel
            </button>
            <button form="edit-expense-form" type="submit" disabled={savingEdit}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-2.5 text-sm font-bold text-[#0C3F2E] transition hover:bg-emerald-50 disabled:opacity-60">
              {savingEdit ? <Loader2 size={15} className="animate-spin" /> : null}
              {savingEdit ? "Updating..." : "Update Expense"}
            </button>
          </footer>
        }
      >
        <form id="edit-expense-form" onSubmit={handleUpdateExpense} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Restaurant Expense Category</label>
            <Select
              options={[
                ...expenseFormTypeOptions.map(option => ({ value: option, label: option }))
              ]}
              value={editExpenseData.expense_type ? { value: editExpenseData.expense_type, label: editExpenseData.expense_type } : null}
              onChange={(option) => {
                const value = option ? option.value : "";
                setEditExpenseData((prev) => ({ ...prev, expense_type: value }));
                if (value !== "Other") {
                  setEditCustomExpenseType("");
                }
              }}
              styles={customSelectStyles}
              menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
              placeholder="Choose a restaurant expense category"
              isSearchable={true}
            />
            {editExpenseData.expense_type === "Other" && (
              <div className="mt-2">
                <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Custom Restaurant Expense</label>
                <input
                  type="text"
                  required
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
                  placeholder="e.g. Refrigerator servicing"
                  value={editCustomExpenseType}
                  onChange={(e) => setEditCustomExpenseType(e.target.value)}
                />
              </div>
            )}
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Supplier / Paid To</label>
            <input
              type="text"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
              placeholder="e.g. Fresh produce supplier or gas distributor"
              value={editExpenseData.paid_to}
              onChange={(e) => setEditExpenseData({ ...editExpenseData, paid_to: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Business</label>
            <input
              type="text"
              disabled
              className="w-full bg-slate-100 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-500"
              value={editingExpense?.from_name || "Restaurant Operations"}
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Payment Date</label>
            <input
              type="date"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition scheme-light"
              value={editExpenseData.date_of_payment}
              onChange={(e) => setEditExpenseData({ ...editExpenseData, date_of_payment: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Expense Amount (₹)</label>
            <input
              type="number"
              step="0.01"
              required
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
              placeholder="Enter amount in ₹"
              value={editExpenseData.amount}
              onChange={(e) => setEditExpenseData({ ...editExpenseData, amount: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">
              Payment Method <span className="text-rose-500 font-bold">*</span>
            </label>
            <Select
              options={[
                { value: 'Cash', label: 'Cash' },
                { value: 'Bank Transfer', label: 'Bank Transfer' },
                { value: 'Credit Card', label: 'Credit Card' },
                { value: 'UPI', label: 'UPI' },
                { value: 'Cheque', label: 'Cheque' }
              ]}
              value={editExpenseData.payment_type ? { value: editExpenseData.payment_type, label: editExpenseData.payment_type } : null}
              onChange={(option) => setEditExpenseData({ ...editExpenseData, payment_type: option ? option.value : "" })}
              styles={customSelectStyles}
              menuPortalTarget={typeof document !== 'undefined' ? document.body : null}
              placeholder="Select how the restaurant paid"
              isSearchable={false}
              required
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Receipt / Invoice Number</label>
            <input
              type="text"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
              placeholder="Enter receipt or invoice number (optional)"
              value={editExpenseData.invoice_number}
              onChange={(e) => setEditExpenseData({ ...editExpenseData, invoice_number: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">Expense Notes</label>
            <textarea
              rows="2"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
              placeholder="Add items purchased, quantity, or reason for this expense"
              value={editExpenseData.description}
              onChange={(e) => setEditExpenseData({ ...editExpenseData, description: e.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-[11px] text-slate-600 uppercase tracking-wider font-bold mb-1.5">
              Upload Updated Supplier Bill / Receipt (Optional)
            </label>
            {editingExpense?.upload_bill && (
              <div className="flex items-center gap-2 mb-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                <span className="text-slate-500">Current bill:</span>
                <a
                  href={`${BACKEND_BASE_URL}/uploads/expenses/${editingExpense.upload_bill}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#0A4731] hover:underline font-semibold truncate max-w-xs"
                >
                  {editingExpense.upload_bill}
                </a>
              </div>
            )}
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.pdf,.doc,.docx"
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-emerald-50 file:text-[#0A4731] hover:file:bg-emerald-100 transition cursor-pointer"
              onChange={(e) => setEditBillFile(e.target.files[0])}
            />
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <Modal
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          title="Delete Expense"
          footer={
            <footer className="flex shrink-0 justify-end gap-3 border-t border-white/10 px-4 py-4" style={{ background: "var(--admin-sidebar-bg)" }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="rounded-xl border border-white/25 bg-white/10 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteExpense}
                disabled={deleting}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                {deleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </footer>
          }
        >
          <div className="space-y-4">
            <p className="text-slate-700 text-sm">
              Are you sure you want to delete this expense of <span className="text-rose-700 font-bold">₹ {parseFloat(deleteTarget.amount || 0).toFixed(2)}</span> ({deleteTarget.expense_type})?
            </p>
            <p className="text-slate-500 text-xs">
              Deleting this expense will automatically restore the spent amount back to your Available Fund.
            </p>
          </div>
        </Modal>
      )}

      {/* Filter & View Toolbar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex w-full flex-wrap items-center gap-3 xl:w-auto">
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
              placeholder="Search category, supplier, receipt..."
              className="w-full xl:w-64 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
            />
            <span className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
              {filteredExpenses.length} of {expenses.length} entries
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-start gap-3 xl:justify-end">
            <div>
              <Select
                options={[
                  { value: '', label: 'All Types' },
                  ...expenseFilterTypeOptions.map(option => ({ value: option, label: option }))
                ]}
                value={{ value: filters.expenseType, label: filters.expenseType || 'All Types' }}
                onChange={(option) => setFilters((prev) => ({ ...prev, expenseType: option ? option.value : "" }))}
                styles={customSelectStyles}
                className="w-48"
                isSearchable={true}
              />
            </div>
            <div>
              <Select
                options={[
                  { value: '', label: 'All Methods' },
                  ...paymentMethodOptions.map(option => ({ value: option, label: option }))
                ]}
                value={{ value: filters.paymentMethod, label: filters.paymentMethod || 'All Methods' }}
                onChange={(option) => setFilters((prev) => ({ ...prev, paymentMethod: option ? option.value : "" }))}
                styles={customSelectStyles}
                className="w-48"
                isSearchable={false}
              />
            </div>
            <div>
              <select
                value={filters.datePreset}
                onChange={(e) => setFilters((prev) => ({ ...prev, datePreset: e.target.value }))}
                className="h-[42px] w-48 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-xs font-semibold text-slate-700 outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition"
              >
                {datePresetOptions.map((preset) => (
                  <option key={preset.value} value={preset.value}>{preset.label}</option>
                ))}
              </select>
            </div>
            {filters.datePreset === "custom" && (
              <div className="flex flex-wrap gap-2">
                <input
                  type="date"
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15"
                  value={filters.dateFrom}
                  onChange={(e) => setFilters((prev) => ({ ...prev, dateFrom: e.target.value }))}
                />
                <input
                  type="date"
                  className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800 focus:outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15"
                  value={filters.dateTo}
                  onChange={(e) => setFilters((prev) => ({ ...prev, dateTo: e.target.value }))}
                />
              </div>
            )}
            <div className="flex h-[42px] items-center rounded-xl border border-slate-200 bg-slate-50 p-1" role="group" aria-label="Expense view mode">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-pressed={viewMode === "table"}
                className={`flex h-full items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                  viewMode === "table" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <List size={14} />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                aria-pressed={viewMode === "card"}
                className={`flex h-full items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition ${
                  viewMode === "card" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid size={14} />
                Card
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main View: Loading / Empty / Table / Card */}
      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white py-20 gap-3 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <Loader2 size={30} className="animate-spin text-[#0A4731]" />
          <p className="text-sm font-semibold text-slate-500">Loading expenses…</p>
        </div>
      ) : expenses.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white py-20 text-slate-400 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-4">
            <Receipt size={30} className="text-slate-400" />
          </div>
          <p className="text-base font-bold text-slate-600">No expenses recorded</p>
          <p className="text-xs text-slate-400 mt-1">Add your first expense to track spending.</p>
        </div>
      ) : viewMode === "table" ? (
        <div className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-175 text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90">
                  <th className="px-5 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">S.No</th>
                  <th className="px-5 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">Date</th>
                  <th className="px-5 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">Expense Details</th>
                  <th className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">Payment Mode</th>
                  <th className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">Amount</th>
                  <th className="px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">Bill</th>
                  <th className="px-5 py-3.5 text-right text-[11px] font-bold uppercase tracking-wider text-slate-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedExpenses.map((exp, i) => (
                  <tr
                    key={exp.expense_id || exp.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      isEditableExpense(exp) ? "cursor-pointer" : ""
                    }`}
                    onDoubleClick={() => {
                      if (isEditableExpense(exp)) openEditModal(exp);
                    }}
                    title={isEditableExpense(exp) ? "Double click to edit expense" : undefined}
                  >
                    <td className="px-5 py-4">
                      <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg bg-slate-100 px-2 text-xs font-bold text-slate-600">
                        {(currentPage - 1) * itemsPerPage + i + 1}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-slate-700 font-semibold text-xs">
                        {new Date(exp.date_of_payment).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-slate-900 font-bold text-sm leading-tight">{exp.expense_type}</p>
                      <p className="text-slate-500 text-xs mt-1">
                        <span className="text-slate-400">Paid to:</span>{" "}
                        <span className="text-slate-700 font-medium">
                          {isCreditEntry(exp) ? "Restaurant Operations" : (exp.paid_to || "—")}
                        </span>
                      </p>
                      <p className="text-slate-500 text-xs mt-0.5">
                        <span className="text-slate-400">From:</span>{" "}
                        <span className="text-slate-700 font-medium">
                          {exp.from_name || (isCreditEntry(exp) ? (exp.expense_type === "Project Payment" ? "Client" : "Restaurant Income") : "Restaurant Operations")}
                        </span>
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {exp.payment_type}
                      </span>
                      {exp.invoice_number && (
                        <p className="text-[11px] text-slate-400 mt-1">Inv: {exp.invoice_number}</p>
                      )}
                    </td>
                    <td className="px-5 py-4">
                      <p className={`${isCreditEntry(exp) ? "text-emerald-700" : "text-rose-700"} font-bold text-sm`}>
                        {isCreditEntry(exp) ? "+" : "-"} ₹ {parseFloat(exp.amount).toFixed(2)}
                      </p>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mt-0.5">{isCreditEntry(exp) ? "Added" : "Spent"}</p>
                    </td>
                    <td className="px-4 py-4">
                      {exp.upload_bill ? (
                        <a
                          href={exp.upload_bill.startsWith("http") ? exp.upload_bill : `${BACKEND_BASE_URL}/uploads/expenses/${exp.upload_bill}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition text-xs font-semibold"
                          title="View Bill"
                        >
                          <Download size={13} /> Bill
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400 italic">No bill</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      {isEditableExpense(exp) ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(exp)}
                            className="w-8 h-8 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition"
                            title="Edit Expense"
                          >
                            <Edit2 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(exp)}
                            className="w-8 h-8 rounded-xl border border-rose-200 bg-rose-50/70 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition"
                            title="Delete Expense"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-400 text-xs">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3.5 bg-white border-t border-slate-100 text-slate-600 text-sm">
              <p className="text-xs font-medium text-slate-500">
                Showing {filteredExpenses.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} to{" "}
                {Math.min(currentPage * itemsPerPage, filteredExpenses.length)} of {filteredExpenses.length} entries (10 per page)
              </p>
              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage(1)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                      currentPage === 1
                        ? "border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed"
                        : "border-slate-200 text-slate-700 bg-white hover:bg-slate-50"
                    } transition`}
                    title="First Page"
                  >
                    First
                  </button>
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      currentPage === 1
                        ? "border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed"
                        : "border-slate-200 text-slate-700 bg-white hover:bg-slate-50"
                    } transition`}
                  >
                    Prev
                  </button>
                  <div className="flex items-center gap-1 mx-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1)
                      .filter((page) => {
                        return (
                          page === 1 ||
                          page === totalPages ||
                          (page >= currentPage - 1 && page <= currentPage + 1)
                        );
                      })
                      .map((page, idx, arr) => {
                        const showEllipsis = idx > 0 && page - arr[idx - 1] > 1;
                        return (
                          <React.Fragment key={page}>
                            {showEllipsis && <span className="px-1 text-slate-400 text-xs">...</span>}
                            <button
                              type="button"
                              onClick={() => setCurrentPage(page)}
                              className={`w-7 h-7 rounded-lg text-xs font-bold transition flex items-center justify-center ${
                                currentPage === page
                                  ? "bg-[#0A4731] text-white shadow-sm"
                                  : "bg-white text-slate-600 hover:bg-slate-50 border border-slate-200"
                              }`}
                            >
                              {page}
                            </button>
                          </React.Fragment>
                        );
                      })}
                  </div>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      currentPage === totalPages
                        ? "border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed"
                        : "border-slate-200 text-slate-700 bg-white hover:bg-slate-50"
                    } transition`}
                  >
                    Next
                  </button>
                  <button
                    type="button"
                    disabled={currentPage === totalPages}
                    onClick={() => setCurrentPage(totalPages)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                      currentPage === totalPages
                        ? "border-slate-200 text-slate-400 bg-slate-50 cursor-not-allowed"
                        : "border-slate-200 text-slate-700 bg-white hover:bg-slate-50"
                    } transition`}
                    title="Last Page"
                  >
                    Last
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {paginatedExpenses.map((exp) => (
              <article
                key={exp.expense_id || exp.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-10px_rgba(15,23,42,0.14)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{exp.expense_type}</p>
                    <p className="mt-1 text-xs font-medium text-slate-500">
                      {new Date(exp.date_of_payment).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                  <p className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-black ${isCreditEntry(exp) ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-rose-50 text-rose-700"}`}>
                    {isCreditEntry(exp) ? "+" : "-"} ₹ {parseFloat(exp.amount || 0).toFixed(2)}
                  </p>
                </div>
                <div className="mt-4 space-y-2 rounded-xl border border-slate-100 bg-slate-50/80 p-3.5 text-xs">
                  <p className="text-slate-600">
                    <span className="font-semibold text-slate-400">Paid to: </span>
                    <span className="font-semibold text-slate-800">{isCreditEntry(exp) ? "Restaurant Operations" : (exp.paid_to || "—")}</span>
                  </p>
                  <p className="text-slate-600">
                    <span className="font-semibold text-slate-400">Payment: </span>
                    <span className="font-semibold text-slate-800">{exp.payment_type}</span>
                  </p>
                  {exp.invoice_number && (
                    <p className="text-slate-600">
                      <span className="font-semibold text-slate-400">Receipt: </span>
                      <span className="font-semibold text-slate-800">{exp.invoice_number}</span>
                    </p>
                  )}
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  {exp.upload_bill ? (
                    <a
                      href={exp.upload_bill.startsWith("http") ? exp.upload_bill : `${BACKEND_BASE_URL}/uploads/expenses/${exp.upload_bill}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
                    >
                      <Download size={13} /> View Bill
                    </a>
                  ) : (
                    <span className="text-xs italic text-slate-400">No bill</span>
                  )}
                  {isEditableExpense(exp) && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(exp)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
                        title="Edit Expense"
                        aria-label="Edit expense"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(exp)}
                        className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 transition hover:bg-rose-100"
                        title="Delete Expense"
                        aria-label="Delete expense"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-5 py-3.5 text-sm text-slate-600 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row">
            <p className="text-xs font-medium text-slate-500">
              Showing {filteredExpenses.length === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1} to{" "}
              {Math.min(currentPage * itemsPerPage, filteredExpenses.length)} of {filteredExpenses.length} entries
            </p>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((page) => Math.max(page - 1, 1))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <span className="text-xs font-semibold text-slate-600">Page {currentPage} of {totalPages}</span>
                <button
                  type="button"
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((page) => Math.min(page + 1, totalPages))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Monthly Summary</h3>
              <p className="text-xs text-slate-500">Current view total and category breakdown.</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total</p>
              <p className="text-xl font-black text-rose-700">₹ {totalSpent.toFixed(2)}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Entries</p>
              <p className="text-lg font-bold text-slate-900">{filteredExpenses.length}</p>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Top Category</p>
              <p className="truncate text-lg font-bold text-slate-900">{categoryBreakdown[0]?.name || "None"}</p>
            </div>
          </div>
          <div className="mt-4 space-y-2">
            {categoryBreakdown.slice(0, 6).map((item) => (
              <div key={item.name} className="flex items-center justify-between rounded-lg bg-slate-50/60 px-3 py-1.5 text-sm text-slate-600">
                <span>{item.name}</span>
                <span className="font-bold text-slate-900">₹ {item.value.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">Expense Distribution</h3>
              <p className="text-xs text-slate-500">Category share by percentage.</p>
            </div>
          </div>
          <div className="flex flex-col md:flex-row gap-5 items-center">
            <div
              className="w-44 h-44 rounded-full shrink-0 shadow-inner"
              style={{ background: `conic-gradient(${pieSegments.join(", ")})` }}
            />
            <div className="flex-1 w-full space-y-2">
              {categoryBreakdown.length > 0 ? categoryBreakdown.map((item, index) => {
                const percent = totalSpent > 0 ? ((item.value / totalSpent) * 100).toFixed(1) : 0;
                return (
                  <div key={item.name} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/80 px-3 py-2 text-sm">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: chartColors[index % chartColors.length] }} />
                      <span className="font-medium text-slate-700">{item.name}</span>
                    </div>
                    <span className="font-bold text-slate-900">{percent}%</span>
                  </div>
                );
              }) : (
                <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-500">No expense data for the current filters.</div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Monthly Expense Trend</h3>
            <p className="text-xs text-slate-500">Full year comparison.</p>
          </div>
        </div>
        <div className="flex items-end gap-2 h-56 mt-3 overflow-x-auto">
          {monthlyTrend.map((item) => (
            <div key={item.monthName} className="min-w-11 flex-1 flex flex-col items-center gap-2">
              <div className="w-full flex items-end justify-center h-44 rounded-2xl bg-slate-50 p-2 border border-slate-100">
                <div
                  className="w-full rounded-xl bg-gradient-to-t from-[#0A4731] to-[#10B981]"
                  style={{ height: `${Math.max((item.monthValue / maxMonthlyValue) * 100, 6)}%` }}
                />
              </div>
              <div className="text-center">
                <p className="text-[11px] font-medium text-slate-500">{item.monthName}</p>
                <p className="text-xs font-bold text-slate-900">₹ {item.monthValue.toFixed(0)}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default ExpensesPage;
