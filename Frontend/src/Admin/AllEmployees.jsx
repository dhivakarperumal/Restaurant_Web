import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Bike, BriefcaseBusiness, Eye, LayoutGrid, Pencil, Search, Table2, Trash2, UserCheck, UserRound, UserRoundPlus, Users, UtensilsCrossed, X } from "lucide-react";
import api from "../api";
import EmployeeDocument from "./EmployeeDocument";
import AssignTableModal from "./AssignTableModal";
import ViewEmployeeModal from "./ViewEmployeeModal";

const AllEmployees = () => {
  const location = useLocation();
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState("");
  const [deletingEmployeeId, setDeletingEmployeeId] = useState("");
  const [actionError, setActionError] = useState("");
  const [selectedEmployeeType, setSelectedEmployeeType] = useState("All Types");
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [sortBy, setSortBy] = useState("latest");
  const [viewMode, setViewMode] = useState("table");

  // State for Assign Tables modal
  const [assignModalServer, setAssignModalServer] = useState(null);
  const [serverTableCounts, setServerTableCounts] = useState({});

  const fetchServerTableCounts = async () => {
    try {
      const res = await api.get("/server-tables");
      if (res.data?.success) {
        const counts = {};
        (res.data.tables || []).forEach((t) => {
          if (t.assigned_server_id) {
            counts[t.assigned_server_id] = (counts[t.assigned_server_id] || 0) + 1;
          }
        });
        setServerTableCounts(counts);
      }
    } catch (tableErr) {
      console.error("Could not load table assignments count:", tableErr);
    }
  };

  useEffect(() => {
    fetchServerTableCounts();
  }, []);

  // Auto-open modal if navigated from Add Server with state
  useEffect(() => {
    if (location.state?.assignServer) {
      setAssignModalServer(location.state.assignServer);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  useEffect(() => {
    let isMounted = true;
    api.get("/employees")
      .then((response) => {
        if (isMounted) setEmployees(response.data?.employees || []);
      })
      .catch((requestError) => {
        if (isMounted) setError(requestError.response?.data?.message || "Employees could not be loaded.");
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => { isMounted = false; };
  }, []);

  const viewEmployee = async (employeeId) => {
    setSelectedEmployee(null);
    setDetailsError("");
    setDetailsLoading(true);
    try {
      const response = await api.get(`/employees/${encodeURIComponent(employeeId)}`);
      setSelectedEmployee(response.data?.employee || null);
    } catch (requestError) {
      setDetailsError(requestError.response?.data?.message || "Employee details could not be loaded.");
    } finally {
      setDetailsLoading(false);
    }
  };

  const deleteEmployee = async (employee) => {
    if (!window.confirm(`Delete ${employee.full_name}'s employee record? This also removes their account.`)) return;
    setActionError("");
    setDeletingEmployeeId(employee.employee_id);
    try {
      await api.delete(`/employees/${encodeURIComponent(employee.employee_id)}`);
      setEmployees((currentEmployees) => currentEmployees.filter(
        (item) => item.employee_id !== employee.employee_id,
      ));
      if (selectedEmployee?.employee_id === employee.employee_id) setSelectedEmployee(null);
    } catch (requestError) {
      setActionError(requestError.response?.data?.message || "Employee could not be deleted.");
    } finally {
      setDeletingEmployeeId("");
    }
  };

  const normalizedSearch = search.trim().toLowerCase();
  const employeeTypes = [...new Set(employees.map((employee) => employee.employee_type).filter(Boolean))].sort();
  const activeEmployeeCount = employees.filter((employee) => employee.status === "Active").length;
  const inactiveEmployeeCount = employees.length - activeEmployeeCount;
  const visibleEmployees = employees
    .filter((employee) => {
      const matchesSearch = [
        employee.id,
        employee.full_name,
        employee.employee_id,
        employee.employee_type,
        employee.email,
        employee.phone_number,
      ].some((value) => String(value || "").toLowerCase().includes(normalizedSearch));
      const matchesType = selectedEmployeeType === "All Types" || employee.employee_type === selectedEmployeeType;
      const matchesStatus = selectedStatus === "All Status" || employee.status === selectedStatus;
      return matchesSearch && matchesType && matchesStatus;
    })
    .sort((first, second) => {
      if (sortBy === "name") return String(first.full_name || "").localeCompare(String(second.full_name || ""));
      if (sortBy === "id") return Number(first.id || 0) - Number(second.id || 0);
      return new Date(second.created_at || 0) - new Date(first.created_at || 0);
    });

  const statCards = [
    {
      title: "Total Employees",
      value: employees.length,
      icon: Users,
      hint: "All employee records",
      badge: "Staff",
      cardBg: "linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)",
      glowColor: "rgba(147, 197, 253, 0.28)",
      shadowColor: "rgba(30, 58, 138, 0.36)",
    },
    {
      title: "Active Employees",
      value: activeEmployeeCount,
      icon: UserCheck,
      hint: "Currently active",
      badge: "Active",
      cardBg: "linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)",
      glowColor: "rgba(110, 231, 183, 0.28)",
      shadowColor: "rgba(6, 78, 59, 0.36)",
    },
    {
      title: "Inactive Employees",
      value: inactiveEmployeeCount,
      icon: UserRound,
      hint: "Not currently active",
      badge: "Paused",
      cardBg: "linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)",
      glowColor: "rgba(252, 211, 77, 0.28)",
      shadowColor: "rgba(146, 64, 14, 0.34)",
    },
    {
      title: "Employee Types",
      value: employeeTypes.length,
      icon: BriefcaseBusiness,
      hint: "Roles represented",
      badge: "Roles",
      cardBg: "linear-gradient(135deg, #6D28D9 0%, #5B21B6 52%, #4C1D95 100%)",
      glowColor: "rgba(196, 181, 253, 0.28)",
      shadowColor: "rgba(91, 33, 182, 0.34)",
    },
  ];

  const serverCount = employees.filter((e) => e.employee_type === "Server").length;
  const deliveryCount = employees.filter((e) => e.employee_type === "Delivery Partner").length;

  return (
  <main className="w-full p-1 sm:p-2">
    <div className="mx-auto max-w-[1500px] space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map(({ title, value, icon: Icon, hint, badge, cardBg, glowColor, shadowColor }) => (
          <article
            key={title}
            className="group relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-4 text-white transition-all duration-300 hover:-translate-y-1 sm:p-5"
            style={{ background: cardBg, boxShadow: `0 12px 26px -10px ${shadowColor}` }}
          >
            <div className="pointer-events-none absolute -right-7 -top-7 h-32 w-32 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: glowColor }} />
            <div className="pointer-events-none absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-[11px] font-bold uppercase tracking-wider text-white/80">{title}</h3>
                <div className="mt-2.5 truncate text-[26px] font-black leading-none tracking-tight text-white drop-shadow-sm sm:text-[30px]">{value}</div>
              </div>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
                <Icon size={23} strokeWidth={2.2} />
              </span>
            </div>
            <div className="relative z-10 mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2.5 py-0.5 text-[11px] font-bold text-white/95 backdrop-blur-sm">
                  {badge}
                </span>
                <span className="truncate font-medium text-white/85">{hint}</span>
              </div>
              <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" />
            </div>
          </article>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block w-full sm:max-w-[340px] sm:flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search employees by name or ID..."
            className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
          />
        </label>
        <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
          <select aria-label="Filter by employee type" value={selectedEmployeeType} onChange={(event) => setSelectedEmployeeType(event.target.value)} className="h-11 min-w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white">
            <option value="All Types">All Types</option>
            {employeeTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </select>
          <select aria-label="Filter by employee status" value={selectedStatus} onChange={(event) => setSelectedStatus(event.target.value)} className="h-11 min-w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white">
            <option value="All Status">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
          <select aria-label="Sort employees" value={sortBy} onChange={(event) => setSortBy(event.target.value)} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white">
            <option value="latest">Sort by: Latest</option>
            <option value="name">Name: A to Z</option>
            <option value="id">ID: Low to High</option>
          </select>
          <div className="flex h-11 items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("card")}
              aria-label="Card view"
              aria-pressed={viewMode === "card"}
              title="Card view"
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] transition ${viewMode === "card" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table view"
              aria-pressed={viewMode === "table"}
              title="Table view"
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] transition ${viewMode === "table" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              <Table2 className="h-4 w-4" />
            </button>
          </div>
          <Link to="/admin/employees/add" className="admin-primary-button inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition">
            <UserRoundPlus className="h-4 w-4" /> Add Employee
          </Link>
        </div>
      </div>

      {actionError && <p role="alert" className="rounded-2xl border border-rose-200 bg-white px-4 py-3 text-sm text-rose-700 shadow-sm">{actionError}</p>}

      {viewMode === "table" ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-0 text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="px-4 py-3.5">S No</th>
                  <th className="px-4 py-3.5">Employee</th>
                  <th className="px-4 py-3.5">Employee Type</th>
                  <th className="px-4 py-3.5">Phone Number</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Today's Attendance</th>
                  <th className="px-4 py-3.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={7} className="px-5 py-12 text-center text-sm text-slate-500">Loading employees...</td></tr>
                ) : error ? (
                  <tr><td colSpan={7} role="alert" className="px-5 py-12 text-center text-sm text-rose-700">{error}</td></tr>
                ) : visibleEmployees.length > 0 ? visibleEmployees.map((employee, index) => (
                  <tr key={employee.employee_id} className="border-t border-slate-100 align-middle text-sm text-slate-700 transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 text-xs font-medium text-slate-500">{index + 1}</td>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-900">{employee.full_name}</div>
                      <div className="text-xs text-slate-500">{employee.email}</div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-700">{employee.employee_type}</span>
                        {employee.employee_type === "Server" && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              (serverTableCounts[employee.employee_id] || 0) > 0
                                ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            <Table2 className="h-3 w-3" />
                            {serverTableCounts[employee.employee_id] || 0} Tables
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{employee.phone_number}</td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${employee.status === "Active" ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20" : "bg-slate-100 text-slate-600 ring-slate-300/60"}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${employee.status === "Active" ? "bg-emerald-600" : "bg-slate-400"}`} />
                        {employee.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      {employee.today_check_in ? (
                        <div className="flex flex-col gap-0.5">
                          <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            employee.today_check_out
                              ? "border border-blue-200 bg-blue-50 text-blue-800"
                              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${employee.today_check_out ? "bg-blue-600" : "bg-emerald-600 animate-ping"}`} />
                            {employee.today_check_out ? "Completed Shift" : "Clocked In"}
                          </span>
                          <span className="font-mono text-[10px] text-slate-500">
                            {new Date(employee.today_check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            {employee.today_check_out ? ` - ${new Date(employee.today_check_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                          </span>
                        </div>
                      ) : (
                        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                          <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                          Not Clocked In
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-1.5">
                        {employee.employee_type === "Server" && (
                          <button
                            type="button"
                            onClick={() => setAssignModalServer(employee)}
                            title="Assign Dining Tables"
                            aria-label={`Assign tables to ${employee.full_name}`}
                            className="admin-primary-button flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-white shadow-sm transition"
                          >
                            <UtensilsCrossed className="h-3.5 w-3.5 text-amber-300" />
                            <span>Assign Table</span>
                          </button>
                        )}
                        <button type="button" onClick={() => viewEmployee(employee.employee_id)} title="View employee" aria-label={`View ${employee.full_name}`} className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200 transition hover:bg-sky-100"><Eye className="h-4 w-4" /></button>
                        <Link to={`/admin/employees/${encodeURIComponent(employee.employee_id)}/edit`} title="Edit employee" aria-label={`Edit ${employee.full_name}`} className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-200"><Pencil className="h-4 w-4" /></Link>
                        <button type="button" onClick={() => deleteEmployee(employee)} disabled={deletingEmployeeId === employee.employee_id} title="Delete employee" aria-label={`Delete ${employee.full_name}`} className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100 disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={7} className="px-5 py-16 text-center">
                      <div className="mb-3 flex justify-center text-slate-400"><Users className="h-10 w-10" /></div>
                      <p className="text-base font-bold text-slate-900">{normalizedSearch || selectedStatus !== "All Status" || selectedEmployeeType !== "All Types" ? "No matching employees" : "No employee records yet"}</p>
                      <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">{normalizedSearch || selectedStatus !== "All Status" || selectedEmployeeType !== "All Types" ? "Try another search or adjust the selected filters." : "Add an employee to start building your directory."}</p>
                      {!normalizedSearch && selectedStatus === "All Status" && selectedEmployeeType === "All Types" && <Link to="/admin/employees/add" className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#0A4731] hover:underline"><UserRoundPlus className="h-4 w-4" /> Add your first employee</Link>}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
            Showing {visibleEmployees.length} of {employees.length} employees
          </div>
        </section>
      ) : loading ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white py-16 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">Loading employees...</div>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-white py-16 text-center text-sm text-rose-700 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">{error}</div>
      ) : visibleEmployees.length > 0 ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visibleEmployees.map((employee) => (
              <article key={employee.employee_id} className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)]">
                <div className={`h-1.5 w-full bg-gradient-to-r ${employee.status === "Active" ? "from-emerald-500 to-teal-500" : "from-slate-400 to-slate-500"}`} />
                <div className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-[#0A4731]/10 text-sm font-black text-[#0A4731]">
                        {(employee.full_name || "E").charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <h3 className="truncate text-base font-bold text-slate-900">{employee.full_name}</h3>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{employee.email}</p>
                      </div>
                    </div>
                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${employee.status === "Active" ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20" : "bg-slate-100 text-slate-600 ring-slate-300/60"}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${employee.status === "Active" ? "bg-emerald-600" : "bg-slate-400"}`} />
                      {employee.status}
                    </span>
                  </div>
                  <div className="mt-4 space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-500">Employee ID</span>
                      <span className="truncate font-mono text-xs font-bold text-slate-800">{employee.employee_id}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-500">Type</span>
                      <span className="flex items-center gap-1.5 text-right text-xs font-bold text-slate-800">
                        {employee.employee_type}
                        {employee.employee_type === "Server" && (
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              (serverTableCounts[employee.employee_id] || 0) > 0
                                ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                                : "bg-white text-slate-500 ring-1 ring-slate-200"
                            }`}
                          >
                            <Table2 className="h-3 w-3" />
                            {serverTableCounts[employee.employee_id] || 0} Tables
                          </span>
                        )}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-500">Phone</span>
                      <span className="text-right text-xs font-semibold text-slate-700">{employee.phone_number}</span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xs font-medium text-slate-500">Today's Attendance</span>
                      <span className="text-right text-xs">
                        {employee.today_check_in ? (
                          <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            employee.today_check_out
                              ? "border border-blue-200 bg-blue-50 text-blue-800"
                              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                          }`}>
                            <span className={`h-1.5 w-1.5 rounded-full ${employee.today_check_out ? "bg-blue-600" : "bg-emerald-600 animate-ping"}`} />
                            {employee.today_check_out ? "Done" : "In"} ({new Date(employee.today_check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400">Not Clocked In</span>
                        )}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-1.5 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                  {employee.employee_type === "Server" && (
                    <button
                      type="button"
                      onClick={() => setAssignModalServer(employee)}
                      title="Assign Dining Tables"
                      aria-label={`Assign tables to ${employee.full_name}`}
                      className="admin-primary-button mr-auto flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white shadow-sm transition"
                    >
                      <UtensilsCrossed className="h-3.5 w-3.5 text-amber-300" />
                      <span>Assign Table</span>
                    </button>
                  )}
                  <button type="button" onClick={() => viewEmployee(employee.employee_id)} title="View employee" aria-label={`View ${employee.full_name}`} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200 transition hover:bg-sky-100"><Eye className="h-4 w-4" /></button>
                  <Link to={`/admin/employees/${encodeURIComponent(employee.employee_id)}/edit`} title="Edit employee" aria-label={`Edit ${employee.full_name}`} className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-200"><Pencil className="h-4 w-4" /></Link>
                  <button type="button" onClick={() => deleteEmployee(employee)} disabled={deletingEmployeeId === employee.employee_id} title="Delete employee" aria-label={`Delete ${employee.full_name}`} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100 disabled:cursor-wait disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
                </div>
              </article>
            ))}
          </div>
          <div className="rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            Showing {visibleEmployees.length} of {employees.length} employees
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-slate-200/90 bg-white py-16 text-center shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400"><Users className="h-7 w-7" /></div>
          <p className="text-base font-bold text-slate-900">{normalizedSearch || selectedStatus !== "All Status" || selectedEmployeeType !== "All Types" ? "No matching employees" : "No employee records yet"}</p>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">{normalizedSearch || selectedStatus !== "All Status" || selectedEmployeeType !== "All Types" ? "Try another search or adjust the selected filters." : "Add an employee to start building your directory."}</p>
          {!normalizedSearch && selectedStatus === "All Status" && selectedEmployeeType === "All Types" && <Link to="/admin/employees/add" className="mt-4 inline-flex items-center gap-2 text-xs font-bold text-[#0A4731] hover:underline"><UserRoundPlus className="h-4 w-4" /> Add your first employee</Link>}
        </div>
      )}
    </div>
    <ViewEmployeeModal
      isOpen={Boolean(detailsLoading || selectedEmployee || detailsError)}
      loading={detailsLoading}
      error={detailsError}
      employee={selectedEmployee}
      serverTableCount={selectedEmployee?.employee_id ? serverTableCounts[selectedEmployee.employee_id] || 0 : 0}
      onClose={() => {
        setSelectedEmployee(null);
        setDetailsError("");
      }}
      onAssignTable={(emp) => {
        setSelectedEmployee(null);
        setAssignModalServer(emp);
      }}
    />

    {assignModalServer && (
      <AssignTableModal
        isOpen={Boolean(assignModalServer)}
        server={assignModalServer}
        onClose={() => setAssignModalServer(null)}
        onSuccess={() => {
          fetchServerTableCounts();
        }}
      />
    )}
  </main>
  );
};

export default AllEmployees;