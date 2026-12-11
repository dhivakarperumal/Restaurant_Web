import { useState, useEffect, useMemo, useRef } from 'react';
import Select from 'react-select';
import { useNavigate } from 'react-router-dom';
import {
  FileText, Save, RefreshCw, ArrowLeft, Loader2,
  AlertCircle, CheckCircle, DollarSign, Users, Briefcase,
  History, Printer, X, Edit, Trash2, Search, Plus,
  LayoutGrid, List, Eye
} from 'lucide-react';
import api from '../../api';
import { useAuth } from '../../PrivateRouter/AuthContext';
import { useReactToPrint } from "react-to-print";
import ModalPortal from '../../CommonComponents/ModalPortal';

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#0A4731] focus:bg-white transition placeholder:text-slate-400';
const sectionClass = 'rounded-2xl border border-slate-200/90 bg-white p-5 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]';
const readOnlyFieldClass = 'w-full rounded-xl border border-slate-200 bg-slate-100/80 px-3 py-2.5 text-sm text-slate-600 outline-none cursor-not-allowed';
const getEmployeeName = (employee) =>
  String(employee?.full_name || `${employee?.first_name || ''} ${employee?.last_name || ''}`.trim() || employee?.employee_id || 'Unnamed Employee').trim();
const getEmployeeCode = (employee) => employee?.employee_code || employee?.employee_id || 'No code';

const customSelectStyles = {
  control: (provided, state) => ({
    ...provided,
    backgroundColor: state.isFocused ? '#ffffff' : '#f8fafc',
    border: `1px solid ${state.isFocused
      ? '#0A4731'
      : '#e2e8f0'
      }`,
    boxShadow: 'none',
    outline: 'none',
    minHeight: '44px',
    height: '44px',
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
    fontWeight: 500,
  }),

  placeholder: (provided) => ({
    ...provided,
    color: '#64748b',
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
    zIndex: 30,
  }),

  menuList: (provided) => ({
    ...provided,
    padding: 0,
    fontSize: '13px',
  }),

  option: (provided, state) => ({
    ...provided,
    fontSize: '13px',
    padding: '9px 14px',
    backgroundColor: state.isSelected
      ? '#0A4731'
      : state.isFocused
        ? 'rgba(10, 71, 49, 0.08)'
        : '#ffffff',
    color: state.isSelected ? '#ffffff' : '#0f172a',
    cursor: 'pointer',
    ':active': {
      backgroundColor: '#0A4731',
      color: '#ffffff',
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

const BLANK = {
  employee_id: '',
  month: new Date().getMonth() + 1,
  year: new Date().getFullYear(),
  basic_salary: '',
  present_days: 0,
  leave_days: 0,
  leave_deduction: 0,
  incentive_percentage: '',
  incentive_amount: 0,
  additional_deduction: '',
  total_salary: 0,
  bank_name: '',
  account_number: '',
  ifsc_code: '',
  upi_id: ''
};

function PayslipTemplate({ payslip }) {
  const currency = (value) => `₹${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  return (
    <div className="mx-auto my-6 max-w-2xl bg-white p-8 text-[#1f3228]">
      <div className="border-b border-[#e7e0d8] pb-5 text-center">
        <h2 className="text-xl font-bold">Restaurant Salary Slip</h2>
        <p className="mt-1 text-sm text-[#748078]">
          {new Date(0, Number(payslip.salary_month) - 1).toLocaleString('default', { month: 'long' })} {payslip.salary_year}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4 border-b border-[#e7e0d8] py-5 text-sm">
        <p><span className="text-[#748078]">Employee:</span> {payslip.first_name} {payslip.last_name}</p>
        <p><span className="text-[#748078]">Employee code:</span> {payslip.employee_code || '—'}</p>
        <p><span className="text-[#748078]">Present days:</span> {payslip.present_days ?? '—'}</p>
        <p><span className="text-[#748078]">Leave days:</span> {payslip.leave_days ?? '—'}</p>
      </div>
      <div className="space-y-3 py-5 text-sm">
        <div className="flex justify-between"><span>Basic salary</span><span>{currency(payslip.basic_salary)}</span></div>
        <div className="flex justify-between"><span>Incentive</span><span>{currency(payslip.incentive_amount)}</span></div>
        <div className="flex justify-between"><span>Leave deduction</span><span>- {currency(payslip.leave_deduction)}</span></div>
        <div className="flex justify-between"><span>Additional deduction</span><span>- {currency(payslip.additional_deduction)}</span></div>
      </div>
      <div className="flex justify-between border-t-2 border-[#1f3228] pt-4 text-base font-bold">
        <span>Net salary</span><span>{currency(payslip.total_salary)}</span>
      </div>
    </div>
  );
}

function Modal({ open, onClose, title, subtitle, children, footer }) {
  if (!open) return null;
  return (
    <ModalPortal>
      <div
        className="admin-theme fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
        onClick={(e) => e.target === e.currentTarget && onClose()}
      >
        <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#e7e0d8] bg-white shadow-2xl">
          <header className="flex shrink-0 items-start justify-between gap-4 px-6 py-4 text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
            <div>
              <h2 className="text-xl font-semibold text-white">{title}</h2>
              {subtitle && <p className="mt-1 text-sm text-white/75">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-white/25 bg-white/10 p-2 text-white/85 transition hover:bg-white/20 hover:text-white"
            >
              <X size={20} />
            </button>
          </header>
          <div className="scrollbar-hide min-h-0 flex-1 overflow-y-auto p-6">{children}</div>
          {footer}
        </div>
      </div>
    </ModalPortal>
  );
}

export default function EmployeeSalary() {
  const navigate = useNavigate();
  const { user } = useAuth();


  const [formData, setFormData] = useState(BLANK);
  const [employees, setEmployees] = useState([]);
  const [history, setHistory] = useState([]);
  const [employeeLoading, setEmployeeLoading] = useState(false);
  const [employeeLoadError, setEmployeeLoadError] = useState('');
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedSalaryEmployee, setSelectedSalaryEmployee] = useState(null);

  const [editId, setEditId] = useState(null);
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [historyMonthFilter, setHistoryMonthFilter] = useState('all');
  const [historyViewMode, setHistoryViewMode] = useState("table");
  const payslipRef = useRef();

  const handlePrint = useReactToPrint({
    contentRef: payslipRef,
    documentTitle: selectedPayslip
      ? `Payslip_${selectedPayslip.first_name}_${selectedPayslip.salary_month}_${selectedPayslip.salary_year}`
      : "Payslip",
  });

  // Fetch employees & history on mount
  useEffect(() => {
    (async () => {
      setEmployeeLoading(true);
      try {
        const { data } = await api.get('/employees');
        if (!Array.isArray(data?.employees)) {
          throw new Error(data?.message || 'Employee records were not returned by the server.');
        }
        setEmployees(data.employees);
        setEmployeeLoadError('');
      } catch (err) {
        setEmployeeLoadError(err?.response?.data?.message || err.message || 'Employees could not be loaded.');
      } finally {
        setEmployeeLoading(false);
      }
    })();
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    setHistoryLoading(true);
    try {
      const { data } = await api.get('/salary/history');
      if (data.success) {
        setHistory(data.data);
      }
    } catch (err) {
      console.warn("Failed to fetch salary history", err);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Fetch salary details when employee, month or year changes
  useEffect(() => {
    if (!formData.employee_id || !formData.month || !formData.year || editId) return; // skip if editing

    const fetchDetails = async () => {
      setDetailsLoading(true);
      setError('');
      try {
        const { data } = await api.get(`/salary/details?employee_id=${formData.employee_id}&month=${formData.month}&year=${formData.year}`);
        if (data.success) {
          const emp = data.data;

          const basic = parseFloat(emp.basic_salary) || 0;
          const leaveDays = parseInt(emp.leave_days) || 0;
          const presentDays = parseInt(emp.present_days) || 0;
          const alreadyPaid = emp.alreadyPaid || false;

          const daysInMonth = new Date(formData.year, formData.month, 0).getDate();

          let lDeduct = 0;
          if (basic > 0 && leaveDays > 0) {
            lDeduct = parseFloat(((basic / daysInMonth) * leaveDays).toFixed(2));
          }

          if (alreadyPaid) {
            setError(`Salary has already been paid for this employee for ${new Date(0, formData.month - 1).toLocaleString('default', { month: 'long' })} ${formData.year}.`);
          }

          setFormData(prev => ({
            ...prev,
            basic_salary: basic,
            leave_days: leaveDays,
            present_days: presentDays,
            leave_deduction: lDeduct,
            alreadyPaid: alreadyPaid,
            bank_name: emp.bank_name || '',
            account_number: emp.account_number || '',
            ifsc_code: emp.ifsc_code || '',
            upi_id: emp.upi_id || ''
          }));
        }
      } catch (err) {
        setError(err?.response?.data?.message || err.message || 'Error fetching employee details');
      } finally {
        setDetailsLoading(false);
      }
    };

    fetchDetails();
  }, [formData.employee_id, formData.month, formData.year, editId]);

  // Recalculate total salary whenever relevant fields change
  useEffect(() => {
    const basic = parseFloat(formData.basic_salary) || 0;
    const lDeduct = parseFloat(formData.leave_deduction) || 0;
    const pDays = parseInt(formData.present_days) || 0;
    const lDays = parseInt(formData.leave_days) || 0;

    const incPercent = parseFloat(formData.incentive_percentage) || 0;
    let incAmount = 0;
    if (incPercent > 0) {
      incAmount = parseFloat(((basic * incPercent) / 100).toFixed(2));
    }

    const addDeduct = parseFloat(formData.additional_deduction) || 0;

    const daysInMonth = new Date(formData.year, formData.month, 0).getDate();
    let earnedBasic = 0;
    if (basic > 0 && pDays > 0) {
      earnedBasic = parseFloat(((basic / daysInMonth) * pDays).toFixed(2));
    }

    // Total is calculated purely from earnedBasic (based on present days) + incentives - additional.
    // We ignore lDeduct here since leave days naturally deduct from the earned basic.
    const total = parseFloat((earnedBasic + incAmount - addDeduct).toFixed(2));

    setFormData(prev => ({
      ...prev,
      incentive_amount: incAmount,
      total_salary: total > 0 ? total : 0
    }));
  }, [formData.basic_salary, formData.present_days, formData.month, formData.year, formData.incentive_percentage, formData.additional_deduction]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.employee_id) { setError('Please select an employee'); return; }
    if (formData.total_salary <= 0) { setError('Total salary must be greater than 0'); return; }

    setLoading(true); setError(''); setSuccess('');
    try {
      const payload = {
        employee_id: formData.employee_id,
        month: parseInt(formData.month),
        year: parseInt(formData.year),
        basic_salary: parseFloat(formData.basic_salary) || 0,
        present_days: parseInt(formData.present_days) || 0,
        leave_days: parseInt(formData.leave_days) || 0,
        leave_deduction: parseFloat(formData.leave_deduction) || 0,
        incentive_percentage: parseFloat(formData.incentive_percentage) || 0,
        incentive_amount: parseFloat(formData.incentive_amount) || 0,
        additional_deduction: parseFloat(formData.additional_deduction) || 0,
        total_salary: parseFloat(formData.total_salary) || 0,
        updated_by: user?.user_id
      };

      let res;
      if (editId) {
        res = await api.put(`/salary/pay/${editId}`, payload);
      } else {
        res = await api.post('/salary/pay', payload);
      }

      if (!res.data.success) throw new Error(res.data.message || 'Payment failed');

      setSuccess(`Salary ${editId ? 'updated' : 'paid'} successfully!`);
      fetchHistory(); // refresh table
      resetForm();
      setShowForm(false);

      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to pay salary');
    } finally { setLoading(false); }
  };

  const handleEdit = (record) => {
    setEditId(record.id);
    setShowForm(true);
    setFormData({
      employee_id: record.employee_id,
      month: record.salary_month,
      year: record.salary_year,
      basic_salary: record.basic_salary,
      present_days: record.present_days,
      leave_days: record.leave_days,
      leave_deduction: record.leave_deduction,
      incentive_percentage: record.incentive_percentage,
      incentive_amount: record.incentive_amount,
      additional_deduction: record.additional_deduction,
      total_salary: record.total_salary,
      alreadyPaid: false
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (record) => {
    if (!window.confirm("Are you sure you want to delete this salary record? This will add the funds back to the company.")) return;
    try {
      const res = await api.delete(`/salary/pay/${record.id}`, { data: { updated_by: user?.user_id } });
      if (res.data.success) {
        setSuccess("Salary record deleted.");
        fetchHistory();
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(res.data.message || "Failed to delete");
      }
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Failed to delete");
    }
  };

  const resetForm = () => {
    setEditId(null);
    setShowForm(false);
    setFormData(BLANK);
    setError('');
  };

  const filteredHistory = useMemo(() => {
    return history.filter((record) => {
      const employeeName = `${record.first_name || ''} ${record.last_name || ''}`.toLowerCase();
      const employeeCode = (record.employee_code || '').toLowerCase();
      const search = employeeSearch.trim().toLowerCase();
      const matchesEmployee = !search || employeeName.includes(search) || employeeCode.includes(search);
      const matchesMonth = historyMonthFilter === 'all'
        || Number(record.salary_month) === Number(historyMonthFilter);
      return matchesEmployee && matchesMonth;
    });
  }, [history, employeeSearch, historyMonthFilter]);

  const selectedEmployeeSalaryHistory = useMemo(() => {
    if (!selectedSalaryEmployee) return [];
    return history.filter((record) => record.employee_id === selectedSalaryEmployee.employee_id);
  }, [history, selectedSalaryEmployee]);

  const selectedFormEmployee = employees.find((employee) => employee.employee_id === formData.employee_id);

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 pb-10 text-slate-800">
      <header className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] lg:flex-row lg:items-center lg:justify-between">
        {/* Left Side */}
        <div className="flex items-start gap-4">
          <button
            onClick={() => navigate("/admin/expenses")}
            aria-label="Back to expenses"
            className="mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 transition hover:border-slate-300 hover:bg-white hover:text-slate-900"
          >
            <ArrowLeft size={16} />
          </button>

          <div>
            <div className="mb-1.5 inline-flex items-center gap-2 rounded-full bg-[#0A4731]/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#0A4731]">
              <DollarSign size={11} />
              Salary Management
            </div>

            <h1 className="text-2xl font-black tracking-tight text-slate-900">
              Employee Salary
            </h1>

            <p className="mt-0.5 text-sm text-slate-500">
              Calculate, process monthly salaries, and print payslips.
            </p>
          </div>
        </div>

        {/* Right Side */}
        <button
          type="button"
          onClick={() => {
            if (showForm) {
              resetForm();
            } else {
              setShowForm(true);
              setError("");
              setSuccess("");
            }
          }}
          className="admin-primary-button inline-flex h-11 items-center gap-2 self-start rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition lg:self-auto"
        >
          <Plus size={16} />
          {showForm ? "Close Form" : "Record Payment"}
        </button>
      </header>

      {/* ── Top Level Stats Overview ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: "Total Payroll Paid",
            value: `₹${history.reduce((sum, r) => sum + parseFloat(r.total_salary || 0), 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
            hint: "Cumulative salary disbursed",
            badge: "Total",
            icon: DollarSign,
            cardBg: "linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)",
            glowColor: "rgba(110, 231, 183, 0.28)",
            shadowColor: "rgba(6, 78, 59, 0.36)",
          },
          {
            title: "Active Staff",
            value: employees.filter(e => (e.status || e.employment_status) === 'Active').length,
            hint: "On restaurant payroll",
            badge: "Active",
            icon: Users,
            cardBg: "linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)",
            glowColor: "rgba(147, 197, 253, 0.28)",
            shadowColor: "rgba(30, 58, 138, 0.36)",
          },
          {
            title: "Processed Slips",
            value: history.length,
            hint: "Total salary records",
            badge: "Slips",
            icon: FileText,
            cardBg: "linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)",
            glowColor: "rgba(252, 211, 77, 0.28)",
            shadowColor: "rgba(146, 64, 14, 0.34)",
          },
          {
            title: "Average Salary",
            value: history.length > 0 ? `₹${(history.reduce((sum, r) => sum + parseFloat(r.total_salary || 0), 0) / history.length).toLocaleString('en-IN', { maximumFractionDigits: 0 })}` : "₹0",
            hint: "Per processed payout",
            badge: "Average",
            icon: Briefcase,
            cardBg: "linear-gradient(135deg, #6D28D9 0%, #5B21B6 52%, #4C1D95 100%)",
            glowColor: "rgba(196, 181, 253, 0.28)",
            shadowColor: "rgba(91, 33, 182, 0.34)",
          },
        ].map((stat) => {
          const Icon = stat.icon;
          return (
            <article
              key={stat.title}
              className="group relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-4 text-white transition-all duration-300 hover:-translate-y-1 sm:p-5"
              style={{ background: stat.cardBg, boxShadow: `0 12px 26px -10px ${stat.shadowColor}` }}
            >
              <div className="pointer-events-none absolute -right-7 -top-7 h-32 w-32 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: stat.glowColor }} />
              <div className="pointer-events-none absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[11px] font-bold uppercase tracking-wider text-white/80">{stat.title}</h3>
                  <div className="mt-2.5 truncate text-[24px] font-black leading-tight tracking-tight text-white drop-shadow-sm sm:text-[28px]">
                    {stat.value}
                  </div>
                </div>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
                  <Icon size={23} strokeWidth={2.2} />
                </span>
              </div>
              <div className="relative z-10 mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2.5 py-0.5 text-[11px] font-bold text-white/95 backdrop-blur-sm">
                    {stat.badge}
                  </span>
                  <span className="truncate font-medium text-white/85">{stat.hint}</span>
                </div>
                <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" />
              </div>
            </article>
          );
        })}
      </div>

      <Modal
        open={showForm}
        onClose={resetForm}
        title={editId ? 'Edit Salary Payment' : 'Record Salary Payment'}
        subtitle="Review attendance and salary details before confirming payment."
        footer={
          <footer className="flex shrink-0 flex-wrap justify-end gap-3 border-t border-white/10 px-6 py-4" style={{ background: 'var(--admin-sidebar-bg)' }}>
            <button type="button" onClick={resetForm} disabled={loading}
              className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/20">
              {editId ? 'Cancel' : 'Reset'}
            </button>

            <button type="submit" form="salary-payment-form" disabled={loading || !formData.employee_id || formData.total_salary <= 0 || (formData.alreadyPaid && !editId)}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-8 py-3 text-sm font-bold text-[#0C3F2E] transition hover:bg-emerald-50 disabled:opacity-60">
              {loading ? <Loader2 size={15} className="animate-spin" /> : <DollarSign size={15} />}
              {loading ? 'Processing...' : (editId ? 'Update Salary' : 'Pay Salary')}
            </button>
          </footer>
        }
      >
        <form id="salary-payment-form" onSubmit={handleSave} className="space-y-6">
          <section className={sectionClass}>
            <div className="mb-5 flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#1f3228]/10 flex items-center justify-center"><Users size={15} className="text-[#28523c]" /></div>
              <h2 className="text-base font-bold text-[#1f3228]">{editId ? 'Edit Details' : 'Select Details'}</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <label className="text-sm text-[#56645b]">
                <span className="mb-1.5 block font-medium">Employee *</span>
                <Select
                  options={[
                    ...employees
                      .filter(emp => (emp.status || emp.employment_status) === 'Active' || emp.employee_id === formData.employee_id)
                      .map(emp => ({
                        value: emp.employee_id,
                        label: `${getEmployeeName(emp)} (${getEmployeeCode(emp)})`
                      }))
                  ]}
                  value={selectedFormEmployee
                    ? {
                      value: formData.employee_id,
                      label: `${getEmployeeName(selectedFormEmployee)} (${getEmployeeCode(selectedFormEmployee)})`,
                    }
                    : null}
                  onChange={(option) => handleChange({ target: { name: 'employee_id', value: option ? option.value : '' } })}
                  styles={customSelectStyles}
                  isDisabled={editId}
                  isLoading={employeeLoading}
                  noOptionsMessage={() => employeeLoadError || (employeeLoading ? 'Loading employees...' : 'No active employees found')}
                  placeholder={employeeLoading ? "Loading..." : "Select Employee"}
                  isSearchable={true}
                />
              </label>

              <label className="text-sm text-[#56645b]">
                <span className="mb-1.5 block font-medium">Month *</span>
                <Select
                  options={Array.from({ length: 12 }, (_, i) => i + 1).map(m => ({
                    value: m, label: new Date(0, m - 1).toLocaleString('default', { month: 'long' })
                  }))}
                  value={formData.month ? { value: formData.month, label: new Date(0, formData.month - 1).toLocaleString('default', { month: 'long' }) } : null}
                  onChange={(option) => handleChange({ target: { name: 'month', value: option ? option.value : '' } })}
                  styles={customSelectStyles}
                  isDisabled={editId}
                  isSearchable={false}
                />
              </label>

              <label className="text-sm text-[#56645b]">
                <span className="mb-1.5 block font-medium">Year *</span>
                <Select
                  options={Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i).map(y => ({
                    value: y, label: String(y)
                  }))}
                  value={formData.year ? { value: formData.year, label: String(formData.year) } : null}
                  onChange={(option) => handleChange({ target: { name: 'year', value: option ? option.value : '' } })}
                  styles={customSelectStyles}
                  isDisabled={editId}
                  isSearchable={false}
                />
              </label>
            </div>
            {detailsLoading && <p className="mt-4 text-xs text-[#a98026] animate-pulse">Loading employee salary details...</p>}
          </section>

          <section className={sectionClass}>
            <div className="mb-5 flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#d4a843]/15 flex items-center justify-center"><DollarSign size={15} className="text-[#a98026]" /></div>
              <h2 className="text-base font-bold text-[#1f3228]">Salary Calculation</h2>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm text-[#56645b]">
                <span className="mb-1.5 block font-medium">Basic Salary (₹)</span>
                <input className={readOnlyFieldClass} type="number" readOnly value={formData.basic_salary} />
              </label>

              <div className="grid gap-4 grid-cols-3">
                <label className="text-sm text-[#56645b]">
                  <span className="mb-1.5 block font-medium">Present Days</span>
                  <input className={readOnlyFieldClass} type="number" readOnly value={formData.present_days} />
                </label>

                <label className="text-sm text-[#56645b]">
                  <span className="mb-1.5 block font-medium">Leave Days</span>
                  <input className={readOnlyFieldClass} type="number" readOnly value={formData.leave_days} />
                </label>

                <label className="text-sm text-[#56645b]">
                  <span className="mb-1.5 block font-medium">Leave Deduct (₹)</span>
                  <input className={readOnlyFieldClass} type="number" readOnly value={formData.leave_deduction} />
                </label>
              </div>

              <div className="grid gap-4 grid-cols-2">
                <label className="text-sm text-[#56645b]">
                  <span className="mb-1.5 block font-medium">Incentive (%)</span>
                  <input className={fieldClass} type="number" name="incentive_percentage" min="0" max="100" step="0.01" placeholder="0" value={formData.incentive_percentage} onChange={handleChange} />
                </label>

                <label className="text-sm text-[#56645b]">
                  <span className="mb-1.5 block font-medium">Incentive Amount (₹)</span>
                  <input className={readOnlyFieldClass} type="number" readOnly value={formData.incentive_amount} />
                </label>
              </div>

              <label className="text-sm text-[#56645b]">
                <span className="mb-1.5 block font-medium">Additional Deduction (₹)</span>
                <input className={fieldClass} type="number" name="additional_deduction" min="0" step="0.01" placeholder="0" value={formData.additional_deduction} onChange={handleChange} />
              </label>

              <label className="text-sm text-[#1f3228] md:col-span-2">
                <span className="mb-1.5 block font-bold text-lg">Total Calculated Salary (₹)</span>
                <input className="w-full rounded-xl border border-[#1f3228]/30 bg-[#1f3228]/10 px-4 py-3 text-xl font-bold text-[#1f3228] outline-none" type="number" readOnly value={formData.total_salary} />
                {(formData.present_days === 0 && formData.leave_days === 0) && (
                  <p className="mt-2 text-xs text-rose-700">Warning: Attendance not marked for this month. Calculated salary is ₹0.</p>
                )}
              </label>
            </div>
          </section>

          {!editId && (
            <section className={sectionClass}>
              <div className="mb-5 flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#1f3228]/10 flex items-center justify-center"><Briefcase size={15} className="text-[#28523c]" /></div>
                <h2 className="text-base font-bold text-[#1f3228]">Bank Details</h2>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-sm text-[#56645b]">
                  <span className="mb-1.5 block font-medium">Bank Name</span>
                  <input className={readOnlyFieldClass} type="text" readOnly value={formData.bank_name || 'Not provided'} />
                </label>

                <label className="text-sm text-[#56645b]">
                  <span className="mb-1.5 block font-medium">Account Number</span>
                  <input className={readOnlyFieldClass} type="text" readOnly value={formData.account_number || 'Not provided'} />
                </label>

                <label className="text-sm text-[#56645b]">
                  <span className="mb-1.5 block font-medium">IFSC Code</span>
                  <input className={readOnlyFieldClass} type="text" readOnly value={formData.ifsc_code || 'Not provided'} />
                </label>

                <label className="text-sm text-[#56645b]">
                  <span className="mb-1.5 block font-medium">UPI ID</span>
                  <input className={readOnlyFieldClass} type="text" readOnly value={formData.upi_id || 'Not provided'} />
                </label>
              </div>
            </section>
          )}

        </form>
      </Modal>



      {success && (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3.5 text-sm font-medium text-emerald-800">
          <CheckCircle size={16} /> {success}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-3.5 text-sm font-medium text-rose-700">
          <AlertCircle size={16} /> {error}
        </div>
      )}

      {/* Salary History Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between">
        {/* Employee Search */}
        <div className="relative w-full sm:max-w-xs">
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />

          <input
            type="text"
            value={employeeSearch}
            onChange={(e) => setEmployeeSearch(e.target.value)}
            placeholder="Search employee..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
          />
        </div>

        {/* Filters + View */}
        <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
            {filteredHistory.length} of {history.length}
          </span>
          {/* Month Filter */}
          <Select
            options={[
              { value: 'all', label: 'All Months' },

              ...Array.from({ length: 12 }, (_, i) => ({
                value: i + 1,
                label: new Date(
                  0,
                  i
                ).toLocaleString('default', {
                  month: 'long'
                })
              }))
            ]}
            value={{
              value: historyMonthFilter,
              label:
                historyMonthFilter === 'all'
                  ? 'All Months'
                  : new Date(
                    0,
                    Number(historyMonthFilter) - 1
                  ).toLocaleString('default', {
                    month: 'long'
                  })
            }}
            onChange={(option) =>
              setHistoryMonthFilter(
                option ? option.value : 'all'
              )
            }
            styles={customSelectStyles}
            className="w-40"
            isSearchable={false}
          />

          {/* View Toggle */}
          <div className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setHistoryViewMode("table")}
              aria-pressed={historyViewMode === "table"}
              className={`grid h-10 w-10 place-items-center rounded-[10px] transition ${historyViewMode === "table"
                ? "bg-[#0A4731] text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
                }`}
              title="Table view"
            >
              <List size={16} />
            </button>

            <button
              type="button"
              onClick={() => setHistoryViewMode("card")}
              aria-pressed={historyViewMode === "card"}
              className={`grid h-10 w-10 place-items-center rounded-[10px] transition ${historyViewMode === "card"
                ? "bg-[#0A4731] text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
                }`}
              title="Card view"
            >
              <LayoutGrid size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Salary History Content */}
      {historyViewMode === "card" ? (
        historyLoading ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-12 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">Loading history...</div>
        ) : filteredHistory.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-12 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">No salary records found.</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredHistory.map((record) => {
              const fullName = `${record.first_name || ''} ${record.last_name || ''}`.trim() || 'Employee';
              return (
                <article key={record.id} className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)]">
                  <div className="h-1.5 w-full bg-gradient-to-r from-[#0A4731] to-emerald-500" />
                  <div className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0A4731]/10 text-sm font-black text-[#0A4731]">
                          {fullName.charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-base font-bold text-slate-900">{fullName}</p>
                          <p className="font-mono text-xs text-slate-500">{record.employee_code}</p>
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#0A4731]/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#0A4731]">
                        {new Date(0, record.salary_month - 1).toLocaleString('default', { month: 'short' })} {record.salary_year}
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5 text-sm">
                      <div>
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Net Salary</span>
                        <span className="mt-0.5 block font-mono text-base font-black text-slate-900">₹{parseFloat(record.total_salary).toLocaleString('en-IN')}</span>
                      </div>
                      <div className="text-right">
                        <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Paid On</span>
                        <span className="mt-0.5 block text-xs font-semibold text-slate-700">{new Date(record.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                    <button
                      onClick={() => setSelectedPayslip(record)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#0A4731] ring-1 ring-inset ring-emerald-200 transition hover:bg-emerald-100"
                    >
                      <Printer size={13} /> Payslip
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedSalaryEmployee(record)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200 transition hover:bg-sky-100"
                        title="View Employee Salary History"
                      >
                        <Eye size={14} />
                      </button>
                      <button
                        onClick={() => handleEdit(record)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-200"
                        title="Edit"
                      >
                        <Edit size={14} />
                      </button>
                      <button
                        onClick={() => handleDelete(record)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100"
                        title="Delete"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-700">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-5 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">Period</th>
                  <th className="px-4 py-3.5">Basic</th>
                  <th className="px-4 py-3.5">Net Salary</th>
                  <th className="px-4 py-3.5">Paid On</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {historyLoading ? (
                  <tr><td colSpan="6" className="px-4 py-12 text-center text-slate-500">Loading history...</td></tr>
                ) : filteredHistory.length === 0 ? (
                  <tr><td colSpan="6" className="px-4 py-12 text-center text-slate-500">No salary records found.</td></tr>
                ) : (
                  filteredHistory.map((record) => (
                    <tr key={record.id} className="transition-colors hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{record.first_name} {record.last_name}</div>
                        <div className="font-mono text-xs text-slate-500">{record.employee_code}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex rounded-full bg-[#0A4731]/10 px-2.5 py-0.5 text-xs font-bold text-[#0A4731]">
                          {new Date(0, record.salary_month - 1).toLocaleString('default', { month: 'short' })} {record.salary_year}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-600">₹{parseFloat(record.basic_salary).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-900">₹{parseFloat(record.total_salary).toLocaleString('en-IN')}</td>
                      <td className="px-4 py-3.5 text-slate-600">{new Date(record.created_at).toLocaleDateString()}</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedSalaryEmployee(record)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200 transition hover:bg-sky-100"
                            title="View Employee Salary History"
                          >
                            <Eye size={14} />
                          </button>

                          <button
                            onClick={() => handleEdit(record)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-200"
                            title="Edit"
                          >
                            <Edit size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(record)}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100"
                            title="Delete"
                          >
                            <Trash2 size={14} />
                          </button>
                          <button
                            onClick={() => setSelectedPayslip(record)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#0A4731] ring-1 ring-inset ring-emerald-200 transition hover:bg-emerald-100"
                            title="Payslip"
                          >
                            <Printer size={13} /> Payslip
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Employee Full Salary History Modal */}
      {selectedSalaryEmployee && (
        <Modal
          open={!!selectedSalaryEmployee}
          onClose={() => setSelectedSalaryEmployee(null)}
          title="Employee Salary History"
          subtitle="View salary payments and deductions for this employee."
          footer={
            <footer className="flex shrink-0 justify-end border-t border-slate-200 bg-white px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedSalaryEmployee(null)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-100"
              >
                Close
              </button>
            </footer>
          }
        >
          <div className="space-y-5">

            {/* Employee Header */}
            <div className="rounded-2xl border border-[#0A4731]/20 bg-[#0A4731]/5 p-5">
              <div className="flex items-center justify-between gap-4">

                <div>
                  <p className="text-lg font-bold text-slate-900">
                    {selectedSalaryEmployee.first_name}{' '}
                    {selectedSalaryEmployee.last_name}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Employee Code:{' '}
                    {selectedSalaryEmployee.employee_code || 'No Code'}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-right">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#0A4731]">
                    Total Pays
                  </p>

                  <p className="mt-1 text-lg font-black text-[#0A4731]">
                    {selectedEmployeeSalaryHistory.length}
                  </p>
                </div>

              </div>
            </div>

            {/* Total Salary Summary */}
            <div className="grid grid-cols-2 gap-3">

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">
                  Total Salary Paid
                </p>

                <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                  ₹
                  {selectedEmployeeSalaryHistory
                    .reduce(
                      (sum, record) =>
                        sum + parseFloat(record.total_salary || 0),
                      0
                    )
                    .toLocaleString('en-IN')}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-xs text-slate-500">
                  Salary Records
                </p>

                <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                  {selectedEmployeeSalaryHistory.length}
                </p>
              </div>

            </div>

            {/* Full Salary History */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">

              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <div className="flex items-center gap-2">

                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0A4731]/10">
                    <History
                      size={15}
                      className="text-[#0A4731]"
                    />
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Complete Salary History
                    </h3>

                    <p className="text-xs text-slate-500">
                      All months and years
                    </p>
                  </div>

                </div>
              </div>

              <div className="max-h-[420px] overflow-y-auto">

                {selectedEmployeeSalaryHistory.length === 0 ? (

                  <div className="p-8 text-center text-sm text-slate-500">
                    No salary history found for this employee.
                  </div>

                ) : (

                  <div className="divide-y divide-slate-100">

                    {selectedEmployeeSalaryHistory.map((record) => {

                      const monthName = new Date(
                        0,
                        Number(record.salary_month) - 1
                      ).toLocaleString('default', {
                        month: 'long'
                      });

                      return (
                        <div
                          key={record.id}
                          className="p-4 transition hover:bg-slate-50/50"
                        >

                          {/* Month Header */}
                          <div className="mb-4 flex items-center justify-between gap-3">

                            <div>
                              <p className="text-sm font-semibold text-slate-900">
                                {monthName} {record.salary_year}
                              </p>

                              <p className="mt-1 text-xs text-slate-500">
                                Paid on{' '}
                                {record.created_at
                                  ? new Date(
                                    record.created_at
                                  ).toLocaleDateString('en-IN')
                                  : '-'}
                              </p>
                            </div>

                            <div className="text-right">
                              <p className="text-[10px] uppercase tracking-wider text-slate-500">
                                Net Salary
                              </p>

                              <p className="font-mono text-base font-bold text-slate-900">
                                ₹
                                {parseFloat(
                                  record.total_salary || 0
                                ).toLocaleString('en-IN')}
                              </p>
                            </div>

                          </div>

                          {/* Salary Details */}
                          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">

                            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                              <p className="text-[10px] text-slate-500">
                                Basic
                              </p>

                              <p className="mt-1 font-mono text-sm font-semibold text-slate-900">
                                ₹
                                {parseFloat(
                                  record.basic_salary || 0
                                ).toLocaleString('en-IN')}
                              </p>
                            </div>

                            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                              <p className="text-[10px] text-slate-500">
                                Present
                              </p>

                              <p className="mt-1 text-sm font-semibold text-slate-900">
                                {record.present_days || 0}
                              </p>
                            </div>

                            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                              <p className="text-[10px] text-slate-500">
                                Leave
                              </p>

                              <p className="mt-1 text-sm font-semibold text-slate-900">
                                {record.leave_days || 0}
                              </p>
                            </div>

                            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                              <p className="text-[10px] text-slate-500">
                                Incentive
                              </p>

                              <p className="mt-1 font-mono text-sm font-semibold text-emerald-700">
                                ₹
                                {parseFloat(
                                  record.incentive_amount || 0
                                ).toLocaleString('en-IN')}
                              </p>
                            </div>

                          </div>

                          {/* Deductions */}
                          <div className="mt-3 flex flex-wrap gap-4 text-xs">

                            <span className="text-slate-500">
                              Leave Deduction:{' '}
                              <span className="font-semibold text-rose-700">
                                ₹
                                {parseFloat(
                                  record.leave_deduction || 0
                                ).toLocaleString('en-IN')}
                              </span>
                            </span>

                            <span className="text-slate-500">
                              Additional Deduction:{' '}
                              <span className="font-semibold text-rose-700">
                                ₹
                                {parseFloat(
                                  record.additional_deduction || 0
                                ).toLocaleString('en-IN')}
                              </span>
                            </span>

                            <span className="text-slate-500">
                              Incentive:{' '}
                              <span className="font-semibold text-emerald-700">
                                {record.incentive_percentage || 0}%
                              </span>
                            </span>

                          </div>

                        </div>
                      );
                    })}

                  </div>

                )}

              </div>

            </section>

          </div>
        </Modal>
      )}

      {/* Payslip Modal */}
      {selectedPayslip && (
        <ModalPortal>
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
            <div className="w-full max-w-4xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
              <header className="flex items-center justify-between p-4 text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
                <div>
                  <h3 className="font-bold text-white">Payslip Preview</h3>
                  <p className="mt-1 text-sm text-white/75">Review and print this salary slip.</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePrint}
                    className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 py-2 text-sm font-medium text-white transition shadow-sm hover:bg-white/20"
                  >
                    <Printer size={15} />
                    Print
                  </button>
                  <button onClick={() => setSelectedPayslip(null)} className="rounded-lg p-2 text-white/80 transition hover:bg-white/15 hover:text-white">
                    <X size={20} />
                  </button>
                </div>
              </header>

              {/* Printable Area */}
              <div className="scrollbar-hide bg-[#f8f7f4] overflow-y-auto" ref={payslipRef}>
                <PayslipTemplate payslip={selectedPayslip} />
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
    </div>
  );
}
