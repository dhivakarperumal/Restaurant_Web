import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Armchair,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Eye,
  LayoutGrid,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  UserCheck,
  UserRound,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import api, { BACKEND_BASE_URL } from "../api";
import AssignTableModal from "./AssignTableModal";
import EmployeeDocument from "./EmployeeDocument";

const ManageServers = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [servers, setServers] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tablesLoading, setTablesLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [actionSuccess, setActionSuccess] = useState("");

  // Filters & display
  const [search, setSearch] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("All Status");
  const [selectedAssignment, setSelectedAssignment] = useState("All Assignments");
  const [sortBy, setSortBy] = useState("latest");
  const [viewMode, setViewMode] = useState("table");

  // Modals
  const [assignModalServer, setAssignModalServer] = useState(null);
  const [selectedServerDetails, setSelectedServerDetails] = useState(null);
  const [deletingId, setDeletingId] = useState("");
  const [togglingStatusId, setTogglingStatusId] = useState("");

  // Auto-open modal if navigated from Add Server
  useEffect(() => {
    if (location.state?.assignServer) {
      setAssignModalServer(location.state.assignServer);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const [empRes, tableRes] = await Promise.all([
        api.get("/employees?type=Server"),
        api.get("/server-tables"),
      ]);

      const allEmps = empRes.data?.employees || [];
      // Filter servers in case backend returned all
      const serverList = allEmps.filter((e) => e.employee_type === "Server");
      setServers(serverList);

      if (tableRes.data?.success) {
        setTables(tableRes.data.tables || []);
      }
    } catch (err) {
      console.error("Failed to load servers/tables:", err);
      setError(err.response?.data?.message || "Failed to load servers data.");
    } finally {
      setLoading(false);
      setTablesLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Map tables by server employee_id and user_id
  const serverTablesMap = useMemo(() => {
    const map = {};
    tables.forEach((t) => {
      if (t.assigned_server_id) {
        if (!map[t.assigned_server_id]) {
          map[t.assigned_server_id] = [];
        }
        map[t.assigned_server_id].push(t);
      }
    });
    return map;
  }, [tables]);

  const getServerTables = (server) => {
    if (!server) return [];
    const fromEmpId = serverTablesMap[server.employee_id] || [];
    const fromUserId = server.user_id ? serverTablesMap[server.user_id] || [] : [];
    // merge unique tables
    const tableIds = new Set();
    const result = [];
    [...fromEmpId, ...fromUserId].forEach((t) => {
      const id = t.table_id || t.id;
      if (!tableIds.has(id)) {
        tableIds.add(id);
        result.push(t);
      }
    });
    return result;
  };

  const deleteServer = async (server) => {
    if (
      !window.confirm(
        `Are you sure you want to delete server "${server.full_name}" (${server.employee_id})? This will also unassign any dining tables.`
      )
    )
      return;

    setActionError("");
    setActionSuccess("");
    setDeletingId(server.employee_id);
    try {
      await api.delete(`/employees/${encodeURIComponent(server.employee_id)}`);
      setActionSuccess(`Server "${server.full_name}" deleted successfully.`);
      setServers((prev) => prev.filter((s) => s.employee_id !== server.employee_id));
      if (selectedServerDetails?.employee_id === server.employee_id) {
        setSelectedServerDetails(null);
      }
      // Reload tables to reflect unassignment
      const tableRes = await api.get("/server-tables");
      if (tableRes.data?.success) setTables(tableRes.data.tables || []);
    } catch (err) {
      setActionError(err.response?.data?.message || "Could not delete server.");
    } finally {
      setDeletingId("");
    }
  };

  const toggleStatus = async (server) => {
    const newStatus = server.status === "Active" ? "Inactive" : "Active";
    setActionError("");
    setTogglingStatusId(server.employee_id);
    try {
      await api.patch(`/employees/${encodeURIComponent(server.employee_id)}/status`, {
        status: newStatus,
      });
      setServers((prev) =>
        prev.map((s) => (s.employee_id === server.employee_id ? { ...s, status: newStatus } : s))
      );
      if (selectedServerDetails?.employee_id === server.employee_id) {
        setSelectedServerDetails((prev) => ({ ...prev, status: newStatus }));
      }
      setActionSuccess(`Status for ${server.full_name} updated to ${newStatus}.`);
      setTimeout(() => setActionSuccess(""), 3500);
    } catch (err) {
      // Fallback: try PUT status or report error
      try {
        await api.put(`/employees/${encodeURIComponent(server.employee_id)}/status`, {
          status: newStatus,
        });
        setServers((prev) =>
          prev.map((s) => (s.employee_id === server.employee_id ? { ...s, status: newStatus } : s))
        );
        setActionSuccess(`Status updated to ${newStatus}.`);
      } catch (fallbackErr) {
        setActionError(err.response?.data?.message || "Failed to update status.");
      }
    } finally {
      setTogglingStatusId("");
    }
  };

  // Filtered & sorted servers
  const normalizedSearch = search.trim().toLowerCase();

  const visibleServers = useMemo(() => {
    return servers
      .filter((server) => {
        const serverTablesList = getServerTables(server);
        const tableNumbers = serverTablesList.map((t) => String(t.table_number || "")).join(" ");

        const matchesSearch = [
          server.id,
          server.full_name,
          server.employee_id,
          server.email,
          server.phone_number,
          tableNumbers,
        ].some((val) => String(val || "").toLowerCase().includes(normalizedSearch));

        const matchesStatus =
          selectedStatus === "All Status" || server.status === selectedStatus;

        const hasTables = serverTablesList.length > 0;
        const matchesAssignment =
          selectedAssignment === "All Assignments"
            ? true
            : selectedAssignment === "Assigned Tables"
            ? hasTables
            : !hasTables;

        return matchesSearch && matchesStatus && matchesAssignment;
      })
      .sort((a, b) => {
        if (sortBy === "name") {
          return String(a.full_name || "").localeCompare(String(b.full_name || ""));
        }
        if (sortBy === "most-tables") {
          return getServerTables(b).length - getServerTables(a).length;
        }
        if (sortBy === "fewest-tables") {
          return getServerTables(a).length - getServerTables(b).length;
        }
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      });
  }, [servers, search, selectedStatus, selectedAssignment, sortBy, serverTablesMap]);

  // Statistics
  const activeCount = servers.filter((s) => s.status === "Active").length;
  const totalAssignedTablesCount = tables.filter((t) => Boolean(t.assigned_server_id)).length;
  const unassignedServersCount = servers.filter(
    (s) => getServerTables(s).length === 0
  ).length;

  const statCards = [
    {
      title: "Total Servers",
      value: servers.length,
      icon: UtensilsCrossed,
      badge: "Staff",
      cardBg: "linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)",
      glowColor: "rgba(147, 197, 253, 0.28)",
      shadowColor: "rgba(30, 58, 138, 0.36)",
      hint: "Registered waitstaff",
    },
    {
      title: "Active Servers",
      value: activeCount,
      icon: UserCheck,
      badge: "Active",
      cardBg: "linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)",
      glowColor: "rgba(110, 231, 183, 0.28)",
      shadowColor: "rgba(6, 78, 59, 0.36)",
      hint: "Currently on duty",
    },
    {
      title: "Tables Assigned",
      value: totalAssignedTablesCount,
      icon: Table2,
      badge: "Tables",
      cardBg: "linear-gradient(135deg, #0F766E 0%, #115E59 52%, #134E4A 100%)",
      glowColor: "rgba(94, 234, 212, 0.28)",
      shadowColor: "rgba(17, 94, 89, 0.36)",
      hint: `Across ${tables.length} total tables`,
    },
    {
      title: "Unassigned Servers",
      value: unassignedServersCount,
      icon: Armchair,
      badge: "Pending",
      cardBg: "linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)",
      glowColor: "rgba(252, 211, 77, 0.28)",
      shadowColor: "rgba(146, 64, 14, 0.34)",
      hint: "Servers without tables",
    },
  ];

  return (
    <main className="w-full p-1 sm:p-2">
      <div className="mx-auto max-w-[1500px] space-y-6">
        {/* Action alerts */}
        {actionSuccess && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{actionSuccess}</span>
          </div>
        )}
        {actionError && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>{actionError}</span>
          </div>
        )}

        {/* Stat Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {statCards.map(({ title, value, icon: Icon, badge, cardBg, glowColor, shadowColor, hint }) => (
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
                  <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2.5 py-0.5 text-[11px] font-bold text-white/95 backdrop-blur-sm">{badge}</span>
                  <span className="truncate font-medium text-white/85">{hint}</span>
                </div>
                <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" />
              </div>
            </article>
          ))}
        </div>

        {/* Controls Bar */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] lg:flex-row lg:items-center">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <label className="relative w-full max-w-[340px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by server name, ID, phone..."
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
              />
            </label>

            <div className="flex w-full flex-wrap gap-2.5 lg:ml-auto lg:w-auto">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="h-11 min-w-36 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white"
              >
                <option value="All Status">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>

              <select
                value={selectedAssignment}
                onChange={(e) => setSelectedAssignment(e.target.value)}
                className="h-11 min-w-40 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white"
              >
                <option value="All Assignments">All Assignments</option>
                <option value="Assigned Tables">Has Assigned Tables</option>
                <option value="Unassigned">No Tables Assigned</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white"
            >
              <option value="latest">Sort: Latest</option>
              <option value="name">Name: A to Z</option>
              <option value="most-tables">Most Tables</option>
              <option value="fewest-tables">Fewest Tables</option>
            </select>

            <div className="flex h-11 items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] transition ${
                  viewMode === "table" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Table2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                aria-label="Card view"
                aria-pressed={viewMode === "card"}
                className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] transition ${
                  viewMode === "card" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
            <Link
              to="/admin/employees/add/server"
              className="admin-primary-button inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition"
            >
              <Plus className="h-4 w-4" /> Add Server
            </Link>
          </div>
        </div>

        {/* Table View */}
        {viewMode === "table" ? (
          <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0 text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-3.5">S No</th>
                    <th className="px-4 py-3.5">Server</th>
                    <th className="px-4 py-3.5">Phone</th>
                    <th className="px-4 py-3.5">Assigned Tables</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Today's Attendance</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-14 text-center text-sm text-slate-500">
                        <div className="flex items-center justify-center gap-2">
                          <RefreshCw className="h-4 w-4 animate-spin text-[#0A4731]" />
                          <span>Loading servers...</span>
                        </div>
                      </td>
                    </tr>
                  ) : error ? (
                    <tr>
                      <td colSpan={7} className="px-5 py-12 text-center text-sm text-rose-700">
                        {error}
                      </td>
                    </tr>
                  ) : visibleServers.length > 0 ? (
                    visibleServers.map((server, index) => {
                      const assignedTables = getServerTables(server);
                      const isToggling = togglingStatusId === server.employee_id;

                      return (
                        <tr
                          key={server.employee_id}
                          className="border-t border-slate-100 align-middle text-sm text-slate-700 transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-4 py-3.5 text-xs font-medium text-slate-500">{index + 1}</td>
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A4731]/10 text-sm font-bold text-[#0A4731]">
                                {server.full_name?.charAt(0)?.toUpperCase() || "S"}
                              </div>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900">{server.full_name}</div>
                                <div className="truncate text-xs text-slate-500">{server.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 text-slate-700">
                            {server.phone_number || "—"}
                          </td>
                          <td className="px-4 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {assignedTables.length > 0 ? (
                                <>
                                  {assignedTables.slice(0, 3).map((tbl) => (
                                    <span
                                      key={tbl.table_id || tbl.id}
                                      className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-800"
                                    >
                                      <Armchair className="h-3 w-3 text-emerald-600" />
                                      Table {tbl.table_number}
                                      <span className="text-[10px] text-emerald-700">
                                        ({tbl.no_of_seats}s)
                                      </span>
                                    </span>
                                  ))}
                                  {assignedTables.length > 3 && (
                                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
                                      +{assignedTables.length - 3} more
                                    </span>
                                  )}
                                  <span className="ml-1 inline-flex items-center rounded-full bg-[#0A4731] px-2 py-0.5 text-[10px] font-bold text-white">
                                    {assignedTables.length} total
                                  </span>
                                </>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs italic text-slate-500">
                                  No tables assigned
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-4 py-3.5">
                            <button
                              type="button"
                              onClick={() => toggleStatus(server)}
                              disabled={isToggling}
                              title="Click to toggle status"
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition ${
                                server.status === "Active"
                                  ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20 hover:bg-emerald-100"
                                  : "bg-slate-100 text-slate-600 ring-slate-300/60 hover:bg-slate-200"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  server.status === "Active" ? "bg-emerald-600" : "bg-slate-400"
                                }`}
                              />
                              {isToggling ? "Updating..." : server.status}
                            </button>
                          </td>
                          <td className="px-4 py-3.5">
                            {server.today_check_in ? (
                              <div className="flex flex-col gap-0.5">
                                <span className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${
                                  server.today_check_out
                                    ? "border border-blue-200 bg-blue-50 text-blue-800"
                                    : "border border-emerald-200 bg-emerald-50 text-emerald-800"
                                }`}>
                                  <span className={`h-1.5 w-1.5 rounded-full ${server.today_check_out ? "bg-blue-600" : "animate-ping bg-emerald-600"}`} />
                                  {server.today_check_out ? "Shift Done" : "Clocked In"}
                                </span>
                                <span className="font-mono text-[10px] text-slate-500">
                                  {new Date(server.today_check_in).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  {server.today_check_out ? ` - ${new Date(server.today_check_out).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}
                                </span>
                              </div>
                            ) : (
                              <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                                <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                                Not Clocked In
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setAssignModalServer(server)}
                                title="Assign / Reassign Dining Tables"
                                className="admin-primary-button flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold text-white shadow-sm transition"
                              >
                                <UtensilsCrossed className="h-3.5 w-3.5 text-amber-300" />
                                <span>Assign Tables</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => setSelectedServerDetails(server)}
                                title="View Server Details"
                                className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200 transition hover:bg-sky-100"
                              >
                                <Eye className="h-4 w-4" />
                              </button>

                              <Link
                                to={`/admin/employees/${encodeURIComponent(server.employee_id)}/edit`}
                                title="Edit Server"
                                className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-200"
                              >
                                <Pencil className="h-4 w-4" />
                              </Link>

                              <button
                                type="button"
                                onClick={() => deleteServer(server)}
                                disabled={deletingId === server.employee_id}
                                title="Delete Server"
                                className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100 disabled:opacity-50"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={7} className="px-5 py-16 text-center">
                        <div className="mb-3 flex justify-center text-slate-400">
                          <UtensilsCrossed className="h-10 w-10" />
                        </div>
                        <p className="text-base font-bold text-slate-900">
                          {normalizedSearch || selectedStatus !== "All Status" || selectedAssignment !== "All Assignments"
                            ? "No matching servers found"
                            : "No servers added yet"}
                        </p>
                        <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
                          {normalizedSearch || selectedStatus !== "All Status" || selectedAssignment !== "All Assignments"
                            ? "Try adjusting your search keywords or filter options."
                            : "Register waitstaff to start assigning them dining tables."}
                        </p>
                        {!normalizedSearch &&
                          selectedStatus === "All Status" &&
                          selectedAssignment === "All Assignments" && (
                            <Link
                              to="/admin/employees/add/server"
                              className="admin-primary-button mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white shadow-sm"
                            >
                              <Plus className="h-4 w-4" /> Add Your First Server
                            </Link>
                          )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
              <div>Showing {visibleServers.length} of {servers.length} servers</div>
              <div className="text-xs text-slate-400">
                Tip: Click "Assign Tables" on any server to quickly allocate dining tables.
              </div>
            </div>
          </section>
        ) : (
          /* Card View */
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {loading ? (
                <div className="col-span-full rounded-2xl border border-slate-200/90 bg-white py-14 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                  Loading servers...
                </div>
              ) : visibleServers.length > 0 ? (
                visibleServers.map((server) => {
                  const assignedTables = getServerTables(server);
                  const isToggling = togglingStatusId === server.employee_id;

                  return (
                    <article
                      key={server.employee_id}
                      className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)]"
                    >
                      <div className={`h-1.5 w-full bg-gradient-to-r ${server.status === "Active" ? "from-emerald-500 to-teal-500" : "from-slate-400 to-slate-500"}`} />
                      <div className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0A4731]/10 text-base font-black text-[#0A4731]">
                              {server.full_name?.charAt(0)?.toUpperCase() || "S"}
                            </div>
                            <div className="min-w-0">
                              <h3 className="truncate text-base font-bold text-slate-900">
                                {server.full_name}
                              </h3>
                              <p className="truncate text-xs text-slate-500">{server.email}</p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleStatus(server)}
                            disabled={isToggling}
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset transition ${
                              server.status === "Active"
                                ? "bg-emerald-50 text-emerald-700 ring-emerald-600/20"
                                : "bg-slate-100 text-slate-600 ring-slate-300/60"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                server.status === "Active" ? "bg-emerald-600" : "bg-slate-400"
                              }`}
                            />
                            {server.status}
                          </button>
                        </div>

                        {/* Details Grid */}
                        <div className="mt-4 space-y-2.5 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5 text-sm">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">Server ID</span>
                            <span className="font-mono font-bold text-[#0A4731]">
                              {server.employee_id}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">Phone Number</span>
                            <span className="font-semibold text-slate-700">
                              {server.phone_number || "—"}
                            </span>
                          </div>
                          <div className="flex flex-col gap-1.5 border-t border-slate-200/70 pt-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">Assigned Tables</span>
                              <span className="font-bold text-[#0A4731]">
                                {assignedTables.length} Tables
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {assignedTables.length > 0 ? (
                                assignedTables.map((tbl) => (
                                  <span
                                    key={tbl.table_id || tbl.id}
                                    className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-bold text-emerald-800"
                                  >
                                    <Armchair className="h-3 w-3 text-emerald-600" />
                                    Table {tbl.table_number} ({tbl.no_of_seats}s)
                                  </span>
                                ))
                              ) : (
                                <span className="text-xs italic text-slate-400">
                                  No dining tables assigned yet.
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Card Actions */}
                      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                        <button
                          type="button"
                          onClick={() => setAssignModalServer(server)}
                          className="admin-primary-button inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white shadow-sm transition"
                        >
                          <UtensilsCrossed className="h-3.5 w-3.5 text-amber-300" />
                          <span>Assign Tables</span>
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedServerDetails(server)}
                            title="View Server Details"
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200 transition hover:bg-sky-100"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <Link
                            to={`/admin/employees/${encodeURIComponent(server.employee_id)}/edit`}
                            title="Edit Server"
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-200"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => deleteServer(server)}
                            disabled={deletingId === server.employee_id}
                            title="Delete Server"
                            className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              ) : (
                <div className="col-span-full rounded-2xl border border-slate-200/90 bg-white py-16 text-center shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                  <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                    <UtensilsCrossed className="h-7 w-7" />
                  </div>
                  <p className="text-base font-bold text-slate-900">No matching servers found</p>
                  <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
                    Try changing your search terms or filters.
                  </p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
              <div>Showing {visibleServers.length} of {servers.length} servers</div>
              <div className="text-xs text-slate-400">
                Tip: Click "Assign Tables" on any server to quickly allocate dining tables.
              </div>
            </div>
          </>
        )}
      </div>

      {/* Assign Tables Modal */}
      <AssignTableModal
        isOpen={Boolean(assignModalServer)}
        onClose={() => setAssignModalServer(null)}
        server={assignModalServer}
        onSuccess={() => {
          loadData();
          setAssignModalServer(null);
          setActionSuccess("Dining table assignments updated successfully.");
          setTimeout(() => setActionSuccess(""), 3500);
        }}
      />

      {/* Server Details Modal */}
      {selectedServerDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-fadeIn"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedServerDetails(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl p-6">
            <div className="flex items-start justify-between border-b border-[#edf0ec] pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1a3c36] text-xl font-bold text-[#d4a843] shadow-md">
                  {selectedServerDetails.full_name?.charAt(0)?.toUpperCase() || "S"}
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-900 font-serif">
                    {selectedServerDetails.full_name}
                  </h2>
                  <p className="text-xs font-mono text-[#1a3c36] font-semibold">
                    {selectedServerDetails.employee_id} • Server
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedServerDetails(null)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-5 text-sm">
              {/* Status and Action banner */}
              <div className="flex items-center justify-between rounded-xl bg-[#f5f8f5] p-3.5 border border-[#dce8dd]">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-gray-600">Current Status:</span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      selectedServerDetails.status === "Active"
                        ? "bg-[#edf7f1] text-[#2d7b5a]"
                        : "bg-[#f1f2f0] text-[#727a73]"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        selectedServerDetails.status === "Active" ? "bg-[#2d7b5a]" : "bg-[#929892]"
                      }`}
                    />
                    {selectedServerDetails.status}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const server = selectedServerDetails;
                    setSelectedServerDetails(null);
                    setAssignModalServer(server);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1a3c36] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#25524a]"
                >
                  <UtensilsCrossed className="h-3.5 w-3.5 text-[#d4a843]" />
                  <span>Assign Tables</span>
                </button>
              </div>

              {/* Assigned Tables Detailed List */}
              <div className="rounded-xl border border-gray-200 p-4 bg-white">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Table2 className="h-4 w-4 text-[#1a3c36]" />
                    <h3 className="font-bold text-gray-800 text-sm">Assigned Dining Tables</h3>
                  </div>
                  <span className="rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-0.5 text-xs font-bold">
                    {getServerTables(selectedServerDetails).length} Assigned
                  </span>
                </div>

                {getServerTables(selectedServerDetails).length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {getServerTables(selectedServerDetails).map((tbl) => (
                      <div
                        key={tbl.table_id || tbl.id}
                        className="rounded-lg border border-[#cbe4d3] bg-[#f2f8f4] p-3 text-center"
                      >
                        <p className="text-xs font-bold text-[#1a3c36]">Table {tbl.table_number}</p>
                        <p className="mt-1 text-[11px] text-gray-600">
                          {tbl.no_of_seats} Seats • {tbl.status || "Available"}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-500 italic py-2">
                    This server currently has no dining tables assigned.
                  </p>
                )}
              </div>

              {/* Contact & Personal details */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-gray-200 p-4 space-y-2">
                  <h3 className="font-bold text-gray-800 text-xs uppercase tracking-wider text-[#849087]">
                    Contact Information
                  </h3>
                  <div className="flex items-center gap-2 text-gray-700">
                    <Phone className="h-4 w-4 text-gray-400" />
                    <span>{selectedServerDetails.phone_number || "—"}</span>
                  </div>
                  <div className="flex items-center gap-2 text-gray-700">
                    <Mail className="h-4 w-4 text-gray-400" />
                    <span className="truncate">{selectedServerDetails.email || "—"}</span>
                  </div>
                  {selectedServerDetails.gender && (
                    <div className="flex items-center gap-2 text-gray-700">
                      <UserRound className="h-4 w-4 text-gray-400" />
                      <span>{selectedServerDetails.gender}</span>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-gray-200 p-4 space-y-2">
                  <h3 className="font-bold text-gray-800 text-xs uppercase tracking-wider text-[#849087]">
                    Address Details
                  </h3>
                  <div className="flex items-start gap-2 text-gray-700 text-xs">
                    <MapPin className="h-4 w-4 text-gray-400 shrink-0 mt-0.5" />
                    <div>
                      <p>{selectedServerDetails.address || "—"}</p>
                      <p className="text-gray-500">
                        {[
                          selectedServerDetails.area_locality,
                          selectedServerDetails.city,
                          selectedServerDetails.state,
                          selectedServerDetails.pincode,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bank & Salary details if available */}
              {(selectedServerDetails.bank_name || selectedServerDetails.basic_salary) && (
                <div className="rounded-xl border border-gray-200 p-4">
                  <h3 className="font-bold text-gray-800 text-xs uppercase tracking-wider text-[#849087] mb-2 flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5" /> Payroll & Bank Information
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    {selectedServerDetails.basic_salary && (
                      <div>
                        <span className="text-gray-500">Basic Salary:</span>{" "}
                        <span className="font-semibold text-gray-800">
                          ₹{Number(selectedServerDetails.basic_salary).toLocaleString("en-IN")}
                        </span>
                      </div>
                    )}
                    {selectedServerDetails.bank_name && (
                      <div>
                        <span className="text-gray-500">Bank Name:</span>{" "}
                        <span className="font-semibold text-gray-800">
                          {selectedServerDetails.bank_name}
                        </span>
                      </div>
                    )}
                    {selectedServerDetails.account_number && (
                      <div>
                        <span className="text-gray-500">Account No:</span>{" "}
                        <span className="font-mono font-semibold text-gray-800">
                          {selectedServerDetails.account_number}
                        </span>
                      </div>
                    )}
                    {selectedServerDetails.ifsc_code && (
                      <div>
                        <span className="text-gray-500">IFSC:</span>{" "}
                        <span className="font-mono font-semibold text-gray-800">
                          {selectedServerDetails.ifsc_code}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-gray-100 pt-4">
              <Link
                to={`/admin/employees/${encodeURIComponent(selectedServerDetails.employee_id)}/edit`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                <Pencil className="h-3.5 w-3.5" /> Full Edit
              </Link>
              <button
                type="button"
                onClick={() => setSelectedServerDetails(null)}
                className="rounded-xl bg-gray-100 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

export default ManageServers;
