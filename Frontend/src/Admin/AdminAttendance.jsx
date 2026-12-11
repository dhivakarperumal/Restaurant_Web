import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  Download,
  Edit3,
  Eye,
  Filter,
  LogOut,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  Timer,
  Trash2,
  UserCheck,
  UserRound,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import api, { BACKEND_BASE_URL } from "../api";

export default function AdminAttendance() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedRole, setSelectedRole] = useState("All");
  const [selectedStatus, setSelectedStatus] = useState("All");
  const [search, setSearch] = useState("");

  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [historyEmployee, setHistoryEmployee] = useState(null);
  const [historyRecords, setHistoryRecords] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  // Edit / Add modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [modalData, setModalData] = useState({
    attendance_record_id: null,
    employee_id: "",
    employee_name: "",
    date: todayStr,
    check_in: "",
    check_out: "",
    status: "Present",
    notes: "",
  });
  const [savingRecord, setSavingRecord] = useState(false);

  const fetchAttendance = async () => {
    try {
      setLoading(true);
      setError("");

      const [listRes, summaryRes] = await Promise.all([
        api.get("/attendance/admin/records", {
          params: {
            date: selectedDate,
            employeeType: selectedRole !== "All" ? selectedRole : undefined,
            status: selectedStatus !== "All" ? selectedStatus : undefined,
            search: search.trim() || undefined,
          },
        }),
        api.get("/attendance/admin/summary", {
          params: { date: selectedDate },
        }),
      ]);

      if (listRes.data?.success) {
        setRecords(listRes.data.data || []);
      }
      if (summaryRes.data?.success) {
        setSummary(summaryRes.data.data || null);
      }
    } catch (err) {
      console.error("Failed to load admin attendance:", err);
      setError(err.response?.data?.message || "Failed to load attendance records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAttendance();
  }, [selectedDate, selectedRole, selectedStatus]);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      fetchAttendance();
    }, 300);
    return () => clearTimeout(handler);
  }, [search]);

  const formatTimeStr = (isoString) => {
    if (!isoString) return "--:--";
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    } catch {
      return "--:--";
    }
  };

  const formatDuration = (totalSecs) => {
    const secs = Math.max(0, Math.floor(Number(totalSecs) || 0));
    const hours = Math.floor(secs / 3600);
    const minutes = Math.floor((secs % 3600) / 60);
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
  };

  const handleEditClick = (record) => {
    // Format check_in and check_out for datetime-local input
    const toInputFormat = (iso) => {
      if (!iso) return "";
      try {
        const d = new Date(iso);
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        return d.toISOString().slice(0, 16);
      } catch {
        return "";
      }
    };

    setModalData({
      attendance_record_id: record.attendance_record_id || null,
      employee_id: record.employee_id,
      employee_name: record.full_name,
      date: record.attendance_date || selectedDate,
      check_in: toInputFormat(record.check_in),
      check_out: toInputFormat(record.check_out),
      status: record.attendance_status || "Present",
      notes: record.notes || "",
    });
    setModalOpen(true);
  };

  const handleViewHistory = async (employee) => {
    setHistoryEmployee(employee);
    setHistoryRecords([]);
    setHistoryError("");
    setHistoryLoading(true);
    try {
      const response = await api.get(
        `/attendance/admin/employees/${encodeURIComponent(employee.employee_id)}/history`,
      );
      if (!response.data?.success) {
        throw new Error(response.data?.message || "Unable to retrieve attendance history.");
      }
      if (!Array.isArray(response.data.data)) {
        throw new Error("The attendance history response was invalid.");
      }
      setHistoryRecords(response.data.data);
    } catch (historyRequestError) {
      console.error("Failed to load employee attendance history:", historyRequestError);
      setHistoryError(
        historyRequestError.response?.data?.message
          || historyRequestError.message
          || "Unable to retrieve attendance history.",
      );
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleSaveModal = async (e) => {
    e.preventDefault();
    if (!modalData.employee_id) {
      toast.error("Employee is required.");
      return;
    }

    try {
      setSavingRecord(true);
      const payload = {
        employeeId: modalData.employee_id,
        date: modalData.date,
        checkIn: modalData.check_in ? new Date(modalData.check_in).toISOString() : null,
        checkOut: modalData.check_out ? new Date(modalData.check_out).toISOString() : null,
        status: modalData.status,
        notes: modalData.notes,
      };

      const res = modalData.attendance_record_id
        ? await api.put(`/attendance/admin/${modalData.attendance_record_id}`, payload)
        : await api.post("/attendance/admin/mark", payload);
      if (res.data?.success) {
        toast.success(res.data.message || "Attendance saved successfully.");
        setModalOpen(false);
        fetchAttendance();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to save attendance.");
    } finally {
      setSavingRecord(false);
    }
  };

  const handleDeleteRecord = async (record) => {
    if (!record.attendance_record_id) return;
    if (!window.confirm(`Delete attendance record for ${record.full_name}?`)) return;

    try {
      const res = await api.delete(`/attendance/admin/${record.attendance_record_id}`);
      if (res.data?.success) {
        toast.success("Attendance record removed.");
        fetchAttendance();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete record.");
    }
  };

  const handleExportCSV = () => {
    if (!records.length) {
      toast.error("No records available to export.");
      return;
    }

    const headers = [
      "Employee ID",
      "Full Name",
      "Department / Role",
      "Date",
      "Scheduled Shift",
      "Clock In",
      "Clock Out",
      "Total Hours",
      "Attendance Status",
      "Notes",
    ];

    const rows = records.map((r) => [
      `"${r.employee_id || ""}"`,
      `"${r.full_name || ""}"`,
      `"${r.employee_type || ""}"`,
      `"${r.attendance_date || ""}"`,
      `"${r.start_time || "--"} to ${r.end_time || "--"}"`,
      `"${r.check_in ? formatTimeStr(r.check_in) : "--"}"`,
      `"${r.check_out ? formatTimeStr(r.check_out) : r.check_in ? "Working" : "--"}"`,
      `"${r.total_hours || (r.duration_seconds ? (r.duration_seconds / 3600).toFixed(2) : "0")}"`,
      `"${r.attendance_status || "Absent"}"`,
      `"${r.notes || ""}"`,
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `staff_attendance_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const statCards = [
    {
      title: "Total Staff",
      value: summary?.total_active_staff ?? records.length,
      icon: Users,
      badge: "Staff",
      cardBg: "linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)",
      glowColor: "rgba(147, 197, 253, 0.28)",
      shadowColor: "rgba(30, 58, 138, 0.36)",
      hint: "Active employees registered",
    },
    {
      title: "Present Today",
      value: summary?.present_count ?? 0,
      icon: UserCheck,
      badge: "Present",
      cardBg: "linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)",
      glowColor: "rgba(110, 231, 183, 0.28)",
      shadowColor: "rgba(6, 78, 59, 0.36)",
      hint: "Clocked in today",
    },
    {
      title: "Active on Duty",
      value: summary?.working_now_count ?? 0,
      icon: Timer,
      badge: "Working",
      cardBg: "linear-gradient(135deg, #0F766E 0%, #115E59 52%, #134E4A 100%)",
      glowColor: "rgba(94, 234, 212, 0.28)",
      shadowColor: "rgba(17, 94, 89, 0.36)",
      hint: "Currently working shifts",
    },
    {
      title: "Completed Shift",
      value: summary?.completed_count ?? 0,
      icon: CheckCircle2,
      badge: "Done",
      cardBg: "linear-gradient(135deg, #4338CA 0%, #3730A3 52%, #312E81 100%)",
      glowColor: "rgba(165, 180, 252, 0.28)",
      shadowColor: "rgba(49, 46, 129, 0.36)",
      hint: "Clocked out today",
    },
    {
      title: "Late Arrivals",
      value: summary?.late_count ?? 0,
      icon: Clock,
      badge: "Late",
      cardBg: "linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)",
      glowColor: "rgba(252, 211, 77, 0.28)",
      shadowColor: "rgba(146, 64, 14, 0.34)",
      hint: "Arrived after start time",
    },
    {
      title: "Absent Today",
      value: summary?.absent_count ?? 0,
      icon: UserRound,
      badge: "Absent",
      cardBg: "linear-gradient(135deg, #BE123C 0%, #9F1239 52%, #881337 100%)",
      glowColor: "rgba(253, 164, 175, 0.28)",
      shadowColor: "rgba(136, 19, 55, 0.36)",
      hint: "Did not check in",
    },
  ];

  return (
    <main className="w-full p-1 sm:p-2">
      <div className="mx-auto max-w-[1500px] space-y-6">
        {/* Header */}
        <header className="flex flex-col gap-4 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#0A4731]/10 px-3 py-1 text-xs font-bold text-[#0A4731]">
              <CalendarCheck size={14} /> Staff Attendance System
            </div>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">
              Daily Attendance &amp; Shift Records
            </h1>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm">
              Live tracking for Chef, Server, Delivery Partner, and staff logins.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={fetchAttendance}
              disabled={loading}
              title="Refresh"
              aria-label="Refresh attendance"
              className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:border-slate-300 hover:bg-white disabled:opacity-50"
            >
              <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            </button>
            <button
              onClick={handleExportCSV}
              className="admin-primary-button inline-flex h-11 items-center gap-2 rounded-xl px-4 text-xs font-bold text-white shadow-sm transition"
            >
              <Download size={15} />
              Export CSV
            </button>
          </div>
        </header>

        {/* Top KPI Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="group relative flex min-h-[142px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-4 text-white transition-all duration-300 hover:-translate-y-1"
                style={{ background: card.cardBg, boxShadow: `0 12px 26px -10px ${card.shadowColor}` }}
              >
                <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: card.glowColor }} />
                <div className="pointer-events-none absolute -bottom-8 -left-8 h-20 w-20 rounded-full bg-white/10 blur-2xl" />
                <div className="relative z-10 flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <span className="block truncate text-[10px] font-bold uppercase tracking-wider text-white/80">{card.title}</span>
                    <div className="mt-2.5 truncate text-[25px] font-black leading-none tabular-nums text-white drop-shadow-sm">{loading ? "..." : card.value}</div>
                  </div>
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
                    <Icon size={21} strokeWidth={2.2} />
                  </div>
                </div>
                <div className="relative z-10 mt-3.5 flex items-center justify-between border-t border-white/15 pt-2.5 text-[11px]">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2 py-0.5 text-[10px] font-bold text-white/95 backdrop-blur-sm">{card.badge}</span>
                    <span className="truncate font-medium text-white/85">{card.hint}</span>
                  </div>
                  <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" />
                </div>
              </div>
            );
          })}
        </div>

        {/* Filter Controls Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] md:flex-row md:items-center md:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Date Picker */}
            <div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 transition focus-within:border-[#0A4731] focus-within:bg-white">
              <Calendar size={15} className="text-[#0A4731]" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="cursor-pointer bg-transparent font-semibold text-slate-900 outline-none"
              />
            </div>

            <button
              onClick={() => setSelectedDate(todayStr)}
              className={`h-11 rounded-xl px-4 text-xs font-bold transition ${
                selectedDate === todayStr
                  ? "bg-[#0A4731] text-white shadow-xs"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              Today
            </button>

            {/* Department / Role Filter */}
            <select
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value)}
              className="h-11 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white"
            >
              <option value="All">All Departments</option>
              <option value="Chef">Chefs</option>
              <option value="Server">Servers</option>
              <option value="Delivery Partner">Delivery Partners</option>
              <option value="Cashier">Cashiers</option>
              <option value="Manager">Managers</option>
              <option value="Cleaner">Cleaners</option>
            </select>

            {/* Status Filter */}
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="h-11 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white"
            >
              <option value="All">All Statuses</option>
              <option value="Present">Present</option>
              <option value="Working">Working Now</option>
              <option value="Completed">Completed Shift</option>
              <option value="Late">Late Arrival</option>
              <option value="Absent">Absent</option>
            </select>
          </div>

          {/* Search box */}
          <div className="relative min-w-[240px]">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Search by name, ID, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-8 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-white px-5 py-3 text-sm text-rose-700 shadow-sm">
            <span>{error}</span>
            <button type="button" onClick={fetchAttendance} className="text-xs font-bold underline">Retry</button>
          </div>
        )}

        {/* Attendance Records Table */}
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                <tr>
                  <th className="px-5 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">Department</th>
                  <th className="px-4 py-3.5">Scheduled Shift</th>
                  <th className="px-4 py-3.5">Clock In</th>
                  <th className="px-4 py-3.5">Clock Out</th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Notes</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <RefreshCw size={24} className="animate-spin text-[#0A4731]" />
                        <span>Loading attendance records...</span>
                      </div>
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center text-slate-400">
                      <div className="flex flex-col items-center justify-center gap-2">
                        <AlertCircle size={28} className="text-slate-300" />
                        <span className="font-semibold text-slate-700">
                          No attendance records found for this date.
                        </span>
                        <span className="text-xs text-slate-400">
                          Try changing filters or select a different date.
                        </span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  records.map((r) => {
                    const isWorking = Boolean(r.check_in && !r.check_out);
                    const isCompleted = Boolean(r.check_in && r.check_out);
                    const isAbsent = !r.check_in || r.attendance_status === "Absent";

                    return (
                      <tr
                        key={r.employee_id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        {/* Employee Details */}
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="relative">
                              {r.profile_photo ? (
                                <img
                                  src={
                                    r.profile_photo.startsWith("http")
                                      ? r.profile_photo
                                      : `${BACKEND_BASE_URL}/upload/employee_documents/${r.profile_photo}`
                                  }
                                  alt={r.full_name}
                                  className="h-10 w-10 rounded-full border border-slate-200 object-cover"
                                  onError={(e) => {
                                    e.target.style.display = "none";
                                  }}
                                />
                              ) : (
                                <div className="grid h-10 w-10 place-items-center rounded-full bg-[#0A4731]/10 font-bold text-[#0A4731]">
                                  {r.full_name?.charAt(0).toUpperCase()}
                                </div>
                              )}
                              <span
                                className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
                                  isWorking
                                    ? "animate-pulse bg-emerald-500"
                                    : isCompleted
                                    ? "bg-blue-500"
                                    : "bg-slate-300"
                                }`}
                              />
                            </div>
                            <div>
                              <p className="font-bold leading-tight text-slate-900">
                                {r.full_name}
                              </p>
                              <p className="font-mono text-[10px] text-slate-500">
                                {r.employee_id}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* Department / Role */}
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                              r.employee_type === "Chef"
                                ? "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-600/20"
                                : r.employee_type === "Server"
                                ? "bg-purple-50 text-purple-800 ring-1 ring-inset ring-purple-600/20"
                                : r.employee_type === "Delivery Partner"
                                ? "bg-sky-50 text-sky-800 ring-1 ring-inset ring-sky-600/20"
                                : "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {r.employee_type}
                          </span>
                        </td>

                        {/* Shift Times */}
                        <td className="px-4 py-3.5 text-slate-600">
                          {r.start_time ? (
                            <span>
                              {r.start_time.slice(0, 5)} - {r.end_time ? r.end_time.slice(0, 5) : "--"}
                            </span>
                          ) : (
                            <span className="text-slate-400">Regular</span>
                          )}
                        </td>

                        {/* Clock In */}
                        <td className="px-4 py-3.5">
                          {r.check_in ? (
                            <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                              <span>{formatTimeStr(r.check_in)}</span>
                              {r.attendance_status === "Late" && (
                                <span className="rounded bg-amber-100 px-1 py-0.2 text-[9px] font-extrabold text-amber-800">
                                  Late
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">--</span>
                          )}
                        </td>

                        {/* Clock Out */}
                        <td className="px-4 py-3.5">
                          {r.check_out ? (
                            <span className="font-semibold text-slate-800">
                              {formatTimeStr(r.check_out)}
                            </span>
                          ) : isWorking ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                              <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-600" />
                              Working
                            </span>
                          ) : (
                            <span className="text-slate-400">--</span>
                          )}
                        </td>

                        {/* Duration */}
                        <td className="px-4 py-3.5 font-mono font-bold text-slate-800">
                          {r.total_hours
                            ? `${r.total_hours} hrs`
                            : r.duration_seconds
                            ? formatDuration(r.duration_seconds)
                            : "--"}
                        </td>

                        {/* Status Badge */}
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                              r.attendance_status === "Late"
                                ? "border border-amber-300 bg-amber-50 text-amber-900"
                                : r.attendance_status === "Absent" || isAbsent
                                ? "border border-rose-200 bg-rose-50 text-rose-800"
                                : r.attendance_status === "Half Day"
                                ? "border border-indigo-200 bg-indigo-50 text-indigo-800"
                                : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                            }`}
                          >
                            {isAbsent ? "Absent" : r.attendance_status || "Present"}
                          </span>
                        </td>

                        {/* Notes */}
                        <td className="max-w-[140px] truncate px-4 py-3.5 text-slate-500">
                          {r.notes || "—"}
                        </td>

                        {/* Action buttons */}
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              onClick={() => handleViewHistory(r)}
                              title={`View attendance history for ${r.full_name}`}
                              aria-label={`View attendance history for ${r.full_name}`}
                              className="grid h-8 w-8 place-items-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200 transition hover:bg-sky-100"
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              onClick={() => handleEditClick(r)}
                              title="Edit Attendance"
                              className="grid h-8 w-8 place-items-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-200"
                            >
                              <Pencil size={14} />
                            </button>
                            {r.attendance_record_id && (
                              <button
                                onClick={() => handleDeleteRecord(r)}
                                title="Delete attendance entry"
                                className="grid h-8 w-8 place-items-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100"
                              >
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Edit / Mark Attendance Modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
            <div className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/90 px-6 py-4">
                <div className="flex items-center gap-2">
                  <CalendarCheck size={18} className="text-[#0A4731]" />
                  <h3 className="font-bold text-slate-900">
                    {modalData.attendance_record_id ? "Edit Attendance" : "Mark Attendance"}
                  </h3>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveModal} className="space-y-4 p-6">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                    Employee
                  </label>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-900">
                    {modalData.employee_name} ({modalData.employee_id})
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                      Date
                    </label>
                    <input
                      type="date"
                      value={modalData.date}
                      onChange={(e) =>
                        setModalData({ ...modalData, date: e.target.value })
                      }
                      required
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none focus:border-[#0A4731] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                      Status
                    </label>
                    <select
                      value={modalData.status}
                      onChange={(e) =>
                        setModalData({ ...modalData, status: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-[#0A4731] focus:bg-white"
                    >
                      <option value="Present">Present</option>
                      <option value="Late">Late</option>
                      <option value="Half Day">Half Day</option>
                      <option value="Absent">Absent</option>
                      <option value="On Leave">On Leave</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                      Clock In Time
                    </label>
                    <input
                      type="datetime-local"
                      value={modalData.check_in}
                      onChange={(e) =>
                        setModalData({ ...modalData, check_in: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none focus:border-[#0A4731] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                      Clock Out Time
                    </label>
                    <input
                      type="datetime-local"
                      value={modalData.check_out}
                      onChange={(e) =>
                        setModalData({ ...modalData, check_out: e.target.value })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium outline-none focus:border-[#0A4731] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-slate-500">
                    Notes / Remarks
                  </label>
                  <textarea
                    rows={2}
                    value={modalData.notes}
                    onChange={(e) =>
                      setModalData({ ...modalData, notes: e.target.value })
                    }
                    placeholder="e.g. Late approved by manager, sick leave..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs outline-none focus:border-[#0A4731] focus:bg-white"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingRecord}
                    className="admin-primary-button inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold text-white transition disabled:opacity-50"
                  >
                    {savingRecord ? "Saving..." : "Save Record"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {historyEmployee && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs">
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="attendance-history-title"
              className="relative flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/90 px-5 py-4 sm:px-6">
                <div className="flex items-center gap-3">
                  <CalendarCheck size={18} className="text-[#0A4731]" />
                  <div>
                    <h2 id="attendance-history-title" className="font-bold text-slate-900">
                      Attendance History
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {historyEmployee.full_name} · {historyEmployee.employee_id}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setHistoryEmployee(null)}
                  aria-label="Close attendance history"
                  className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="overflow-auto p-4 sm:p-6">
                {historyLoading ? (
                  <div className="flex items-center justify-center gap-2 py-14 text-sm text-gray-500">
                    <RefreshCw size={18} className="animate-spin text-[#1f4e42]" />
                    Loading full attendance history...
                  </div>
                ) : historyError ? (
                  <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
                    {historyError}
                  </div>
                ) : historyRecords.length === 0 ? (
                  <div className="py-14 text-center text-sm text-gray-500">
                    No attendance history found for this employee.
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-gray-200">
                    <table className="w-full min-w-[700px] text-left text-xs">
                      <thead className="border-b border-gray-200 bg-gray-50 text-[10px] font-bold uppercase tracking-wider text-gray-500">
                        <tr>
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3">Clock In</th>
                          <th className="px-4 py-3">Clock Out</th>
                          <th className="px-4 py-3">Duration</th>
                          <th className="px-4 py-3">Status</th>
                          <th className="px-4 py-3">Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {historyRecords.map((record) => {
                          const recordDate = String(record.attendance_date || record.date || "").slice(0, 10);
                          const displayDate = recordDate
                            ? new Date(`${recordDate}T00:00:00`).toLocaleDateString()
                            : "--";
                          const isAbsent = record.status === "Absent" || !record.check_in;
                          return (
                            <tr key={record.id || record.attendance_id} className="hover:bg-gray-50/70">
                              <td className="whitespace-nowrap px-4 py-3 font-semibold text-gray-800">{displayDate}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-gray-700">{formatTimeStr(record.check_in)}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                                {record.check_out ? formatTimeStr(record.check_out) : record.check_in ? "Working" : "--:--"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 font-mono text-gray-700">
                                {record.total_hours
                                  ? `${record.total_hours} hrs`
                                  : record.duration_seconds
                                    ? formatDuration(record.duration_seconds)
                                    : "--"}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3">
                                <span className={`rounded-full px-2 py-1 text-[10px] font-bold ${
                                  isAbsent
                                    ? "bg-rose-100 text-rose-800"
                                    : record.status === "Late"
                                      ? "bg-amber-100 text-amber-800"
                                      : "bg-emerald-100 text-emerald-800"
                                }`}>
                                  {isAbsent ? "Absent" : record.status || "Present"}
                                </span>
                              </td>
                              <td className="max-w-xs px-4 py-3 text-gray-500">{record.notes || "—"}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
