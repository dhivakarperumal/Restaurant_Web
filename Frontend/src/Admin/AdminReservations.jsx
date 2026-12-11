import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  CircleAlert,
  LayoutGrid,
  List,
  LoaderCircle,
  RefreshCw,
  Search,
  Trash2,
  Users,
} from "lucide-react";
import api from "../api";

const statusOptions = ["All", "Pending", "Confirmed", "Declined", "Cancelled"];

const statusStyles = {
  Pending: "border-amber-300 bg-amber-50 text-amber-800",
  Confirmed: "border-emerald-300 bg-emerald-50 text-emerald-800",
  Declined: "border-rose-200 bg-rose-50 text-rose-700",
  Cancelled: "border-slate-200 bg-slate-100 text-slate-600",
};

const formatDate = (value) => {
  if (!value) return "Date unavailable";
  const dateString = typeof value === "string" ? value.slice(0, 10) : new Date(value).toISOString().slice(0, 10);
  const date = new Date(`${dateString}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? dateString
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

const formatTime = (value) => {
  if (!value) return "Time unavailable";
  const [hour, minute] = String(value).slice(0, 5).split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
};

const getReservationDateTime = (reservation) => {
  const date = String(reservation.reservation_date || "").slice(0, 10);
  const time = String(reservation.start_time || "").slice(0, 8);
  return new Date(`${date}T${time}`).getTime() || 0;
};

const AdminReservations = () => {
  const [activeStatus, setActiveStatus] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("soonest");
  const [viewMode, setViewMode] = useState("table");
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const fetchReservations = useCallback(async (showLoading = false) => {
    if (showLoading) setLoading(true);
    try {
      const { data } = await api.get("/reservations", { params: { status: "All" } });
      setReservations(data.reservations || []);
      setErrorMessage("");
    } catch (error) {
      setErrorMessage(error.response?.data?.message || "Reservation requests could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReservations();
    const interval = window.setInterval(() => fetchReservations(), 10000);
    return () => window.clearInterval(interval);
  }, [fetchReservations]);

  const counts = useMemo(() => {
    const result = { All: reservations.length, Pending: 0, Confirmed: 0, Declined: 0, Cancelled: 0 };
    reservations.forEach((reservation) => {
      if (result[reservation.status] !== undefined) result[reservation.status] += 1;
    });
    return result;
  }, [reservations]);

  const filteredReservations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return reservations.filter((reservation) => {
      const matchesStatus = activeStatus === "All" || reservation.status === activeStatus;
      const searchableText = [
        reservation.reservation_id,
        reservation.customer_name,
        reservation.customer_email,
        reservation.customer_phone,
        reservation.table_number,
        reservation.notes,
      ].join(" ").toLowerCase();
      return matchesStatus && (!query || searchableText.includes(query));
    }).sort((first, second) => {
      const difference = getReservationDateTime(first) - getReservationDateTime(second);
      return sortBy === "soonest" ? difference : -difference;
    });
  }, [reservations, activeStatus, searchQuery, sortBy]);

  const handleStatusChange = async (reservationId, status) => {
    setUpdatingId(reservationId);
    setErrorMessage("");
    try {
      await api.patch(`/reservations/${reservationId}/status`, { status });
      await fetchReservations();
    } catch (error) {
      setErrorMessage(error.response?.data?.message || "Reservation status could not be updated.");
    } finally {
      setUpdatingId("");
    }
  };

  const renderStatus = (status) => (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-bold ${statusStyles[status] || statusStyles.Cancelled}`}>
      {status}
    </span>
  );

  const renderActions = (reservation) => {
    if (!["Pending", "Confirmed"].includes(reservation.status)) return <span className="text-xs text-slate-400">No actions</span>;
    const isUpdating = updatingId === reservation.reservation_id;
    return (
      <div className="flex flex-wrap items-center gap-2">
        {reservation.status === "Pending" && (
          <button
            type="button"
            disabled={Boolean(updatingId)}
            onClick={() => handleStatusChange(reservation.reservation_id, "Confirmed")}
            className="admin-primary-button inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-white shadow-sm transition disabled:opacity-50"
          >
            {isUpdating ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Confirm
          </button>
        )}
        <button
          type="button"
          disabled={Boolean(updatingId)}
          onClick={() => handleStatusChange(reservation.reservation_id, reservation.status === "Pending" ? "Declined" : "Cancelled")}
          aria-label={`${reservation.status === "Pending" ? "Decline" : "Cancel"} reservation`}
          title={`${reservation.status === "Pending" ? "Decline" : "Cancel"} reservation`}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    );
  };

  return (
    <main className="w-full p-1 sm:p-2">
      <div className="mx-auto max-w-[1500px] space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0A4731]">Front of house</p>
            <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-900 sm:text-3xl">Reservation requests</h1>
            <p className="mt-1 text-sm text-slate-500">Review customer table requests and confirm or decline them.</p>
          </div>
          <button
            type="button"
            onClick={() => fetchReservations(true)}
            disabled={loading}
            aria-label="Refresh reservations"
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 text-sm font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </header>

        <section aria-label="Reservation status summaries" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {[
            {
              status: "All",
              label: "All Reservations",
              caption: "Every booking",
              badge: "All",
              icon: CalendarDays,
              cardBg: "linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)",
              glowColor: "rgba(147, 197, 253, 0.28)",
              shadowColor: "rgba(30, 58, 138, 0.36)",
            },
            {
              status: "Pending",
              label: "Pending Requests",
              caption: "Waiting review",
              badge: "Review",
              icon: Clock3,
              cardBg: "linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)",
              glowColor: "rgba(252, 211, 77, 0.28)",
              shadowColor: "rgba(146, 64, 14, 0.34)",
            },
            {
              status: "Confirmed",
              label: "Confirmed",
              caption: "Tables booked",
              badge: "Booked",
              icon: CheckCircle2,
              cardBg: "linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)",
              glowColor: "rgba(110, 231, 183, 0.28)",
              shadowColor: "rgba(6, 78, 59, 0.36)",
            },
            {
              status: "Declined",
              label: "Declined",
              caption: "Not approved",
              badge: "Declined",
              icon: CircleAlert,
              cardBg: "linear-gradient(135deg, #BE123C 0%, #9F1239 52%, #881337 100%)",
              glowColor: "rgba(253, 164, 175, 0.28)",
              shadowColor: "rgba(136, 19, 55, 0.36)",
            },
            {
              status: "Cancelled",
              label: "Cancelled",
              caption: "Guest cancelled",
              badge: "Void",
              icon: CalendarDays,
              cardBg: "linear-gradient(135deg, #6D28D9 0%, #5B21B6 52%, #4C1D95 100%)",
              glowColor: "rgba(196, 181, 253, 0.28)",
              shadowColor: "rgba(91, 33, 182, 0.34)",
            },
          ].map(({ status, label, caption, badge, icon: Icon, cardBg, glowColor, shadowColor }) => {
            const isSelected = activeStatus === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setActiveStatus(status === "All" || activeStatus === status ? "All" : status)}
                className={`group relative flex min-h-[142px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left text-white transition-all duration-300 hover:-translate-y-1 ${
                  isSelected ? "border-white/70 ring-2 ring-[#0A4731] ring-offset-2" : "border-white/15"
                }`}
                style={{ background: cardBg, boxShadow: `0 12px 26px -10px ${shadowColor}` }}
              >
                <div className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: glowColor }} />
                <div className="pointer-events-none absolute -bottom-8 -left-8 h-20 w-20 rounded-full bg-white/10 blur-2xl" />
                <div className="relative z-10 flex w-full items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate text-[10px] font-bold uppercase tracking-wider text-white/80">{label}</h2>
                    <div className="mt-2.5 truncate text-[25px] font-black leading-none tracking-tight text-white drop-shadow-sm">{counts[status]}</div>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
                    <Icon size={21} strokeWidth={2.2} />
                  </span>
                </div>
                <div className="relative z-10 mt-3.5 flex w-full items-center justify-between border-t border-white/15 pt-2.5 text-[11px]">
                  <div className="flex min-w-0 items-center gap-1.5">
                    <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2 py-0.5 text-[10px] font-bold text-white/95 backdrop-blur-sm">
                      {isSelected ? "Active" : badge}
                    </span>
                    <span className="truncate font-medium text-white/85">{caption}</span>
                  </div>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${isSelected ? "bg-white ring-2 ring-white/50" : "bg-white/80"}`} />
                </div>
              </button>
            );
          })}
        </section>

        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between">
          <label className="relative block w-full sm:max-w-sm sm:flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search guest, table, phone, or reference..."
              aria-label="Search reservations"
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{filteredReservations.length} of {reservations.length}</span>
            <select
              value={activeStatus}
              onChange={(event) => setActiveStatus(event.target.value)}
              aria-label="Filter reservations by status"
              className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white"
            >
              {statusOptions.map((status) => <option key={status} value={status}>{status} ({counts[status]})</option>)}
            </select>
            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label="Sort reservations"
              className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white"
            >
              <option value="soonest">Sort by: Soonest</option>
              <option value="latest">Sort by: Latest</option>
            </select>
            <div className="flex h-11 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Reservation view">
              <button type="button" onClick={() => setViewMode("table")} aria-label="Table view" aria-pressed={viewMode === "table"} title="Table view" className={`grid w-11 place-items-center rounded-[10px] transition-colors ${viewMode === "table" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}><List size={17} /></button>
              <button type="button" onClick={() => setViewMode("card")} aria-label="Card view" aria-pressed={viewMode === "card"} title="Card view" className={`grid w-11 place-items-center rounded-[10px] transition-colors ${viewMode === "card" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}><LayoutGrid size={17} /></button>
            </div>
          </div>
        </div>

        {errorMessage && (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-white p-4 text-sm text-rose-700 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <p className="font-semibold">{errorMessage}</p>
            <button type="button" onClick={() => fetchReservations(true)} className="mt-2 text-xs font-bold underline">Try refreshing reservations</button>
          </div>
        )}

        {loading && reservations.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white p-16 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <RefreshCw className="mx-auto mb-2.5 h-8 w-8 animate-spin text-[#0A4731]" />
            Loading reservation requests...
          </div>
        ) : filteredReservations.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white py-16 text-center shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <CalendarDays className="h-7 w-7" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">
              {activeStatus === "All" ? "No reservation requests yet" : `No ${activeStatus.toLowerCase()} reservations`}
            </h2>
            <p className="mt-1 text-xs text-slate-500">Customer table requests will appear here.</p>
          </div>
        ) : viewMode === "table" ? (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <table className="w-full min-w-[1050px] border-collapse text-left text-sm">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50/90 text-[11px] uppercase tracking-wider text-slate-600">
                <tr>
                  {["#", "Guest", "Date & Time", "Table / Guests", "Requests / Reference", "Status", "Actions"].map((heading) => (
                    <th key={heading} className="whitespace-nowrap px-4 py-3.5 font-bold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredReservations.map((reservation, index) => (
                  <tr key={reservation.reservation_id} className="align-middle transition-colors hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-500">{index + 1}</td>
                    <td className="px-4 py-3.5">
                      <span className="font-semibold text-slate-900">{reservation.customer_name}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">{reservation.customer_email}</span>
                      <span className="block text-xs text-slate-400">{reservation.customer_phone}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="font-semibold text-slate-900">{formatDate(reservation.reservation_date)}</span>
                      <span className="mt-0.5 block text-xs text-slate-500">{formatTime(reservation.start_time)} – {formatTime(reservation.end_time)}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="inline-flex rounded-lg bg-[#0A4731]/10 px-2 py-0.5 text-xs font-bold text-[#0A4731]">Table {reservation.table_number}</span>
                      <span className="mt-1 block text-xs text-slate-500">{reservation.guests} guests</span>
                    </td>
                    <td className="max-w-[260px] px-4 py-3.5">
                      <span className="block truncate text-xs text-slate-600" title={reservation.notes || ""}>{reservation.notes || "No special requests"}</span>
                      <span className="mt-1 block font-mono text-[10px] text-slate-400" title={reservation.reservation_id}>{String(reservation.reservation_id).slice(0, 8).toUpperCase()}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">{renderStatus(reservation.status)}</td>
                    <td className="px-4 py-3.5">{renderActions(reservation)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filteredReservations.map((reservation) => {
              const barAccent = reservation.status === "Confirmed"
                ? "from-emerald-500 to-teal-500"
                : reservation.status === "Declined"
                  ? "from-rose-500 to-pink-500"
                  : reservation.status === "Cancelled"
                    ? "from-slate-400 to-slate-500"
                    : "from-amber-500 to-orange-500";
              return (
                <article key={reservation.reservation_id} className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)]">
                  <div className={`h-1.5 w-full bg-gradient-to-r ${barAccent}`} />
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <span className="inline-flex rounded-lg bg-[#0A4731] px-2.5 py-0.5 font-mono text-[11px] font-bold text-white shadow-sm">
                          Table {reservation.table_number}
                        </span>
                        <h2 className="mt-2 truncate text-lg font-bold text-slate-900">{reservation.customer_name}</h2>
                        <p className="mt-0.5 break-all text-xs text-slate-500">{reservation.customer_email}</p>
                        <p className="text-xs text-slate-400">{reservation.customer_phone}</p>
                      </div>
                      {renderStatus(reservation.status)}
                    </div>
                    <div className="mt-4 grid gap-2.5 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5 text-xs text-slate-700">
                      <p className="flex items-center gap-2 font-medium"><CalendarDays className="h-4 w-4 shrink-0 text-[#0A4731]" />{formatDate(reservation.reservation_date)}</p>
                      <p className="flex items-center gap-2"><Clock3 className="h-4 w-4 shrink-0 text-[#0A4731]" />{formatTime(reservation.start_time)} – {formatTime(reservation.end_time)}</p>
                      <p className="flex items-center gap-2"><Users className="h-4 w-4 shrink-0 text-[#0A4731]" />{reservation.guests} guests · Table {reservation.table_number}</p>
                    </div>
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600"><span className="font-semibold text-slate-700">Requests:</span> {reservation.notes || "None"}</p>
                    <p className="mt-2 break-all font-mono text-[10px] text-slate-400">Ref: {reservation.reservation_id}</p>
                  </div>
                  <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-3.5">{renderActions(reservation)}</div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
};

export default AdminReservations;
