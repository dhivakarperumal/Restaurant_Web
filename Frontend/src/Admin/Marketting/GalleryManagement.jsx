import { useState, useEffect, useMemo } from "react";
import {
  Search,
  ChevronDown,
  Filter,
  Download,
  Upload,
  Plus,
  Image as ImageIcon,
  MonitorPlay,
  Users,
  Star,
  Package,
  List,
  LayoutGrid,
  Eye,
  Pencil,
  Trash2,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Loader2
} from "lucide-react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import api, { API_URL } from "../../api";
import toast from "react-hot-toast";

const GalleryManagement = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("albums");
  const [viewMode, setViewMode] = useState("table");
  
  const [albums, setAlbums] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All Categories");
  const [statusFilter, setStatusFilter] = useState("All Status");

  const fetchAlbums = async () => {
    try {
      setLoading(true);
      const { data } = await api.get("/gallery");
      if (data.success) {
        setAlbums(data.data || []);
      }
    } catch (error) {
      console.error("Error fetching gallery albums:", error);
      toast.error("Failed to load gallery albums");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAlbums();
  }, []);

  // Filter Albums
  const filteredAlbums = useMemo(() => {
    return albums.filter(album => {
      const matchSearch = !search || album.title?.toLowerCase().includes(search.toLowerCase());
      const matchCategory = categoryFilter === "All Categories" || album.category === categoryFilter;
      const matchStatus = statusFilter === "All Status" || album.status === statusFilter;
      return matchSearch && matchCategory && matchStatus;
    });
  }, [albums, search, categoryFilter, statusFilter]);

  // Derived Stats
  const totalAlbums = albums.length;
  const totalPhotos = albums.reduce((acc, curr) => acc + (curr.photo_count || 0), 0);
  const activeAlbums = albums.filter(a => a.status === 'Active').length;
  const inactiveAlbums = albums.filter(a => a.status === 'Inactive').length;

  const statCards = [
    {
      title: "Total Albums",
      value: totalAlbums,
      subtext: "All gallery albums",
      badge: "All",
      icon: Package,
      gradient: "linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)",
      glow: "#60A5FA",
    },
    {
      title: "Total Photos",
      value: totalPhotos,
      subtext: "Across all albums",
      badge: "Media",
      icon: ImageIcon,
      gradient: "linear-gradient(135deg, #047857 0%, #064E3B 100%)",
      glow: "#34D399",
    },
    {
      title: "Total Views",
      value: "0", // Views not tracked yet
      subtext: "Album & photo views",
      badge: "Views",
      icon: MonitorPlay,
      gradient: "linear-gradient(135deg, #0F766E 0%, #134E4A 100%)",
      glow: "#2DD4BF",
    },
    {
      title: "Active Albums",
      value: activeAlbums,
      subtext: "Currently visible",
      badge: "Live",
      icon: Users,
      gradient: "linear-gradient(135deg, #6D28D9 0%, #4C1D95 100%)",
      glow: "#A78BFA",
    },
    {
      title: "Inactive Albums",
      value: inactiveAlbums,
      subtext: "Currently hidden",
      badge: "Hidden",
      icon: Star,
      gradient: "linear-gradient(135deg, #B45309 0%, #78350F 100%)",
      glow: "#FBBF24",
    },
  ];

  const getImageUrl = (path) => {
    if (!path) return "linear-gradient(135deg, #f3f4f6, #e5e7eb)";
    if (path.startsWith("http") || path.startsWith("data:")) return `url(${path})`;
    const baseUrl = API_URL.replace("/api", "");
    return `url(${baseUrl}${path})`;
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return { date: "—", time: "—" };
    const d = new Date(dateStr);
    return {
      date: d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
      time: d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })
    };
  };

  const handleDelete = async (album_id) => {
    if (!window.confirm("Are you sure you want to delete this album?")) return;
    try {
      await api.delete(`/gallery/${album_id}`);
      setAlbums((previousAlbums) => previousAlbums.filter((album) => album.album_id !== album_id));
      toast.success("Gallery album deleted successfully");
    } catch (error) {
      console.error("Error deleting gallery album:", error);
      toast.error(error?.response?.data?.message || "Failed to delete gallery album");
    }
  };

  const handleEdit = (albumId) => navigate(`/admin/gallery/add?edit=${albumId}`);
  const handleView = (albumId) => navigate(`/admin/gallery/${albumId}`);

  return (
    <div className="space-y-6 pb-8">
      <div className="mx-auto max-w-[1500px] space-y-6">
        {/* ── HEADER ── */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-slate-900 sm:text-[1.75rem]">
              Gallery Management
            </h1>
            <p className="mt-1 text-xs font-medium text-slate-500">
              Dashboard <span className="mx-1.5 text-slate-400">&gt;</span>
              <span className="font-semibold text-slate-700">Gallery Management</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              className="inline-flex h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Download className="h-4 w-4" />
              Export
            </button>
            <button
              type="button"
              className="inline-flex h-[40px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              <Upload className="h-4 w-4" />
              Import
            </button>
            <Link
              to="/admin/gallery/add"
              className="admin-primary-button inline-flex h-[40px] items-center gap-2 rounded-xl px-4 text-xs font-bold text-white shadow-sm transition active:scale-95"
            >
              <Plus className="h-4 w-4" />
              Add New Album
            </Link>
          </div>
        </div>

        {/* ── STAT CARDS ── */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="relative flex min-h-[144px] flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-5 text-white shadow-[0_12px_26px_-10px_rgba(15,23,42,0.42)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-10px_rgba(15,23,42,0.5)]"
                style={{ background: card.gradient }}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-35 blur-2xl"
                  style={{ backgroundColor: card.glow }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-10 left-6 h-24 w-24 rounded-full opacity-20 blur-2xl"
                  style={{ backgroundColor: card.glow }}
                />
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[11px] font-bold uppercase tracking-[0.1em] text-white/80">
                      {card.title}
                    </p>
                    <p className="mt-2.5 truncate text-3xl font-black leading-none tracking-tight text-white">
                      {card.value}
                    </p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm">
                    <Icon className="h-5 w-5" />
                  </span>
                </div>
                <div className="relative z-10 mt-4 flex items-center gap-2 rounded-xl border border-white/20 bg-black/20 px-3 py-1.5 text-xs backdrop-blur-sm">
                  <span className="inline-flex shrink-0 items-center rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                    {card.badge}
                  </span>
                  <span className="truncate font-medium text-white/85">{card.subtext}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* ── TOOLBAR ── */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] lg:flex-row lg:items-center">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative w-full sm:max-w-[300px]">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search albums..."
                className="h-[40px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white focus:ring-2 focus:ring-[#0A4731]/15"
              />
            </div>
            <span className="inline-flex shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
              {filteredAlbums.length} of {albums.length} albums
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="h-[40px] cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-3.5 pr-9 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white focus:ring-2 focus:ring-[#0A4731]/15"
              >
                <option value="All Categories">All Categories</option>
                <option value="Photo Frames">Photo Frames</option>
                <option value="Collage Frames">Collage Frames</option>
                <option value="Photo Prints">Photo Prints</option>
                <option value="Canvas Prints">Canvas Prints</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            <div className="relative">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-[40px] cursor-pointer appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-3.5 pr-9 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white focus:ring-2 focus:ring-[#0A4731]/15"
              >
                <option value="All Status">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            </div>

            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
              <button
                type="button"
                onClick={() => setViewMode("table")}
                aria-label="Table View"
                title="Table View"
                className={`rounded-lg p-2 transition-all ${
                  viewMode === "table"
                    ? "bg-[#0A4731] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <List className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("card")}
                aria-label="Card View"
                title="Card View"
                className={`rounded-lg p-2 transition-all ${
                  viewMode === "card"
                    ? "bg-[#0A4731] text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* ── MAIN CONTENT AREA ── */}
        {viewMode === "card" ? (
          loading ? (
            <div className="flex min-h-[240px] flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
              <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#0A4731]" />
              <p className="text-sm font-semibold text-slate-500">Loading albums...</p>
            </div>
          ) : filteredAlbums.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/90 bg-white py-16 text-center shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
              <ImageIcon className="mx-auto mb-2.5 h-8 w-8 text-slate-300" />
              <p className="text-sm font-bold text-slate-500">No albums found.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredAlbums.map((album) => {
                const isActive = album.status === "Active";
                return (
                  <article
                    key={album.album_id}
                    className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-10px_rgba(15,23,42,0.14)]"
                  >
                    <div
                      className="relative h-48 w-full bg-slate-100 bg-cover bg-center"
                      style={{ backgroundImage: getImageUrl(album.cover_image) }}
                    >
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-slate-950/35" />
                      <span className="absolute left-3 top-3 rounded-lg bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-800 shadow-sm backdrop-blur-sm">
                        {album.category || "Uncategorized"}
                      </span>
                      <span
                        className={`absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-sm backdrop-blur-sm ${
                          isActive
                            ? "border-emerald-200/80 bg-emerald-600/90 text-white"
                            : "border-rose-200/80 bg-rose-600/90 text-white"
                        }`}
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-white" />
                        {album.status}
                      </span>
                      <div className="absolute inset-x-3.5 bottom-3">
                        <h2 className="truncate text-base font-bold text-white drop-shadow-sm">
                          {album.title}
                        </h2>
                        <p className="mt-0.5 truncate text-[11px] font-medium text-white/75">
                          ID: {album.album_id}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between gap-4 p-4">
                      <div className="space-y-3">
                        <p className="line-clamp-2 min-h-[40px] text-xs font-medium leading-relaxed text-slate-600">
                          {album.short_description || "No description available."}
                        </p>
                        <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2 text-xs">
                          <span className="flex items-center gap-1.5 font-semibold text-slate-700">
                            <ImageIcon className="h-3.5 w-3.5 text-[#0A4731]" />
                            {album.photo_count || 0} photos
                          </span>
                          <span className="font-medium text-slate-400">
                            {formatDate(album.created_at).date}
                          </span>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleEdit(album.album_id)}
                          aria-label="Edit gallery album"
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleView(album.album_id)}
                          aria-label="View gallery album"
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" /> View
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(album.album_id)}
                          aria-label="Delete gallery album"
                          className="flex items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <div className="overflow-x-auto">
              <table className="min-w-full border-separate border-spacing-0">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/90 text-left text-[11px] font-bold uppercase tracking-wider text-slate-600">
                    <th className="whitespace-nowrap px-4 py-3.5">S.No</th>
                    <th className="whitespace-nowrap px-4 py-3.5">Album</th>
                    <th className="whitespace-nowrap px-4 py-3.5">Category</th>
                    <th className="whitespace-nowrap px-4 py-3.5">Photos</th>
                    <th className="whitespace-nowrap px-4 py-3.5">Status</th>
                    <th className="whitespace-nowrap px-4 py-3.5">Created At</th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="px-4 py-14 text-center">
                        <Loader2 className="mx-auto mb-2.5 h-7 w-7 animate-spin text-[#0A4731]" />
                        <p className="text-sm font-semibold text-slate-500">Loading albums...</p>
                      </td>
                    </tr>
                  ) : filteredAlbums.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="px-4 py-14 text-center">
                        <ImageIcon className="mx-auto mb-2.5 h-8 w-8 text-slate-300" />
                        <p className="text-sm font-bold text-slate-500">No albums found.</p>
                      </td>
                    </tr>
                  ) : (
                    filteredAlbums.map((album, index) => {
                      const isActive = album.status === "Active";
                      const { date, time } = formatDate(album.created_at);
                      return (
                        <tr
                          key={album.album_id}
                          className="align-middle transition-colors hover:bg-slate-50/80"
                        >
                          <td className="border-t border-slate-100 px-4 py-3.5 text-xs font-bold text-slate-500">
                            <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg bg-slate-100 px-2 text-slate-600">
                              {index + 1}
                            </span>
                          </td>

                          {/* Album Info */}
                          <td className="border-t border-slate-100 px-4 py-3.5">
                            <div className="flex items-center gap-3">
                              <div
                                className="h-12 w-[72px] shrink-0 rounded-xl border border-slate-200/90 bg-slate-100 bg-cover bg-center shadow-sm"
                                style={{ backgroundImage: getImageUrl(album.cover_image) }}
                              />
                              <div>
                                <div className="text-sm font-bold text-slate-900">
                                  {album.title}
                                </div>
                                <div className="line-clamp-1 max-w-[220px] text-xs font-medium text-slate-500">
                                  {album.short_description || "—"}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Category */}
                          <td className="border-t border-slate-100 px-4 py-3.5 text-xs font-semibold text-slate-700">
                            {album.category || "—"}
                          </td>

                          {/* Photos */}
                          <td className="border-t border-slate-100 px-4 py-3.5 text-xs font-semibold text-slate-700">
                            <div className="flex items-center gap-1.5">
                              <ImageIcon className="h-4 w-4 text-slate-400" />
                              {album.photo_count || 0}
                            </div>
                          </td>

                          {/* Status */}
                          <td className="border-t border-slate-100 px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
                                isActive
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                  : "border-rose-200 bg-rose-50 text-rose-700"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  isActive ? "bg-emerald-600" : "bg-rose-600"
                                }`}
                              />
                              {album.status}
                            </span>
                          </td>

                          {/* Created At */}
                          <td className="border-t border-slate-100 px-4 py-3.5 text-xs">
                            <div className="font-semibold text-slate-700">{date}</div>
                            <div className="text-slate-400">{time}</div>
                          </td>

                          {/* Actions */}
                          <td className="border-t border-slate-100 px-4 py-3.5 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleEdit(album.album_id)}
                                aria-label="Edit gallery album"
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleView(album.album_id)}
                                aria-label="View gallery album"
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-700 transition hover:bg-slate-100"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(album.album_id)}
                                aria-label="Delete gallery album"
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50/70 text-rose-600 transition hover:bg-rose-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* PAGINATION */}
            <div className="flex flex-col gap-3 border-t border-slate-100 px-5 py-3.5 text-xs font-medium text-slate-500 md:flex-row md:items-center md:justify-between">
              <span>
                Showing {filteredAlbums.length > 0 ? 1 : 0} to {filteredAlbums.length} of {albums.length} albums
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous page"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#0A4731] text-xs font-bold text-white shadow-sm"
                >
                  1
                </button>

                <button
                  type="button"
                  aria-label="Next page"
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 transition hover:bg-slate-50"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
      <Outlet />
    </div>
  );
};

export default GalleryManagement;
