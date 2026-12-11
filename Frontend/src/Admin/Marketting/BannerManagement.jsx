import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import api, { BACKEND_BASE_URL } from "../../api";
import {
    FiPlus,
    FiSearch,
    FiEdit2,
    FiTrash2,
    FiImage,
    FiX,
    FiUploadCloud,
    FiLink,
    FiFileText,
    FiGrid,
    FiList,
    FiFilter
} from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useAuth } from "../../PrivateRouter/AuthContext";

const BannerManagement = () => {
    const { user } = useAuth();
    const [banners, setBanners] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentBanner, setCurrentBanner] = useState({
        title: "",
        subtitle: "",
        description: "",
        image: "",
        mobile_image: "",
        link: "",
        type: "hero",
        active: true
    });
    const [isEditing, setIsEditing] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [mobileUploading, setMobileUploading] = useState(false);
    const [viewMode, setViewMode] = useState("table");
    const [typeFilter, setTypeFilter] = useState("all");
    const [activeFilter, setActiveFilter] = useState("all");

    const fetchBanners = async () => {
        setLoading(true);
        try {
            const response = await api.get("/banners");
            const rows = response.data?.data;
            setBanners(Array.isArray(rows) ? rows : Array.isArray(response.data) ? response.data : []);
        } catch (error) {
            console.error("Error fetching banners:", error);
            toast.error("Failed to load banners");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchBanners();
    }, []);

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure you want to delete this banner?")) return;
        try {
            await api.delete(`/banners/${id}`);
            setBanners(banners.filter(b => String(b.id) !== String(id)));
            toast.success("Banner deleted successfully");
        } catch (error) {
            console.error("Error deleting banner:", error);
            toast.error("Failed to delete banner");
        }
    };

    const handleOpenModal = (banner = { title: "", subtitle: "", description: "", image: "", mobile_image: "", link: "", type: "hero", active: true }) => {
        setCurrentBanner(banner);
        setIsEditing(!!banner.id);
        setIsModalOpen(true);
    };

    const resolveAssetUrl = (url) => {
        if (!url || /^(https?:|data:|blob:)/i.test(url)) return url;
        const backendUrl = (BACKEND_BASE_URL || window.location.origin).replace(/\/$/, "");
        return `${backendUrl}${url.startsWith("/") ? url : `/${url}`}`;
    };

    const handleImageUpload = async (e, isMobile = false) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 5 * 1024 * 1024) {
            toast.error("Image too large! Max 5MB.");
            return;
        }

        if (isMobile) setMobileUploading(true);
        else setUploading(true);

        try {
            const formData = new FormData();
            formData.append("folder", "banners");
            formData.append("file", file);

            const response = await api.post("/upload", formData);
            const imageUrl = response?.data?.url || response?.data?.urls?.[0] || "";

            if (isMobile) {
                setCurrentBanner(prev => ({ ...prev, mobile_image: imageUrl }));
            } else {
                setCurrentBanner(prev => ({ ...prev, image: imageUrl }));
            }
            toast.success(`${isMobile ? 'Mobile' : 'Desktop'} image ready!`);
        } catch (error) {
            console.error("Error uploading banner image:", error);
            toast.error(error?.response?.data?.message || "Image upload failed");
        } finally {
            if (isMobile) setMobileUploading(false);
            else setUploading(false);
        }
    };

    const handleSubmit = async (e, shouldContinue = false) => {
        e.preventDefault();
        try {
            const bannerPayload = {
                ...currentBanner,
                user_id: user?.user_id || currentBanner.user_id || null,
            };
            if (isEditing) {
                await api.put(`/banners/${currentBanner.id}`, bannerPayload);
                toast.success("Banner updated successfully");
            } else {
                await api.post("/banners", bannerPayload);
                toast.success("Banner added successfully");
            }
            fetchBanners();

            if (shouldContinue && !isEditing) {
                // Reset form for next entry
                setCurrentBanner({
                    title: "",
                    subtitle: "",
                    description: "",
                    image: "",
                    mobile_image: "",
                    link: "",
                    type: currentBanner.type, // Keep the same type for convenience
                    active: true
                });
                toast.success("Ready for next banner!");
            } else {
                setIsModalOpen(false);
            }
        } catch (error) {
            console.error("Error saving banner:", error);
            toast.error("Failed to save banner");
        }
    };

    const filteredBanners = banners.filter((banner) => {
        const matchesSearch = (banner.title || "").toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = typeFilter === "all" || banner.type === typeFilter;
        const matchesActive = activeFilter === "all" || (activeFilter === "active" ? banner.active : !banner.active);
        return matchesSearch && matchesType && matchesActive;
    });

    const totalBanners = banners.length;
    const offerBanners = banners.filter((banner) => banner.type === "offer").length;
    const heroBanners = banners.filter((banner) => banner.type === "hero").length;
    const activeBanners = banners.filter((banner) => banner.active).length;
    const bannerStats = [
        {
            title: "Total Banners",
            value: totalBanners,
            hint: "All uploaded banners",
            badge: "All",
            icon: FiImage,
            cardBg: "linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)",
            glowColor: "rgba(147, 197, 253, 0.28)",
            shadowColor: "rgba(30, 58, 138, 0.36)",
        },
        {
            title: "Offer Banners",
            value: offerBanners,
            hint: "Promotional sections",
            badge: "Offers",
            icon: FiFileText,
            cardBg: "linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)",
            glowColor: "rgba(252, 211, 77, 0.28)",
            shadowColor: "rgba(146, 64, 14, 0.34)",
        },
        {
            title: "Hero Section",
            value: heroBanners,
            hint: "Primary page banners",
            badge: "Hero",
            icon: FiLink,
            cardBg: "linear-gradient(135deg, #6D28D9 0%, #5B21B6 52%, #4C1D95 100%)",
            glowColor: "rgba(196, 181, 253, 0.28)",
            shadowColor: "rgba(91, 33, 182, 0.34)",
        },
        {
            title: "Active Banners",
            value: activeBanners,
            hint: "Currently published",
            badge: "Live",
            icon: FiGrid,
            cardBg: "linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)",
            glowColor: "rgba(110, 231, 183, 0.28)",
            shadowColor: "rgba(6, 78, 59, 0.36)",
        },
    ];

    return (
        <div className="mx-auto max-w-[1500px] space-y-6 p-1 sm:p-2">
            {/* Stat Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {bannerStats.map((stat) => {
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
                                    <div className="mt-2.5 truncate text-[26px] font-black leading-none tracking-tight text-white drop-shadow-sm sm:text-[30px]">{stat.value}</div>
                                </div>
                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110">
                                    <Icon size={23} />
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

            {/* Filter Toolbar */}
            <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] xl:flex-row xl:items-center">
                <div className="relative w-full xl:max-w-md">
                    <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                        type="text"
                        placeholder="Search banners by title..."
                        className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                        {filteredBanners.length} of {banners.length}
                    </span>
                    <div className="relative">
                        <FiFilter className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
                        <select
                            value={typeFilter}
                            onChange={(e) => setTypeFilter(e.target.value)}
                            className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white sm:w-36"
                        >
                            <option value="all">All Types</option>
                            <option value="hero">Hero</option>
                            <option value="offer">Offers</option>
                        </select>
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-400">▼</span>
                    </div>
                    <select
                        value={activeFilter}
                        onChange={(e) => setActiveFilter(e.target.value)}
                        className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white sm:w-36"
                    >
                        <option value="all">All Status</option>
                        <option value="active">Published</option>
                        <option value="inactive">Draft</option>
                    </select>
                    <div className="flex h-11 items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                        <button
                            type="button"
                            onClick={() => setViewMode("table")}
                            className={`grid h-10 w-10 place-items-center rounded-[10px] transition ${viewMode === "table" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                            aria-label="Table mode"
                            title="Table mode"
                        >
                            <FiList size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode("card")}
                            className={`grid h-10 w-10 place-items-center rounded-[10px] transition ${viewMode === "card" ? "bg-[#0A4731] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
                            aria-label="Card mode"
                            title="Card mode"
                        >
                            <FiGrid size={16} />
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleOpenModal()}
                        className="admin-primary-button inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition"
                    >
                        <FiPlus size={16} /> New Promotion
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white py-20 text-slate-800 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                    <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-[#0A4731]/20 border-t-[#0A4731]" />
                    <p className="text-sm font-semibold text-slate-500">Synchronizing studio assets...</p>
                </div>
            ) : viewMode === "table" ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-800 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                    <div className="overflow-x-auto">
                        <table className="block w-full border-collapse text-left md:table">
                            <thead className="hidden md:table-header-group">
                                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <th className="px-4 py-3.5 text-center">S No</th>
                                    <th className="px-6 py-3.5">Visual Assets</th>
                                    <th className="px-6 py-3.5">Promotion Details</th>
                                    <th className="px-6 py-3.5">Configuration</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="block divide-y divide-slate-100 px-3 py-4 text-slate-800 md:table-row-group md:p-0">
                                {filteredBanners.map((banner, index) => (
                                    <tr key={banner.id} className="group mb-4 block rounded-2xl border border-slate-200 bg-white shadow-xs transition-colors hover:bg-slate-50/70 md:mb-0 md:table-row md:rounded-none md:border-0 md:bg-transparent md:shadow-none">
                                        <td className="block border-b border-slate-100 px-3 py-3.5 text-center md:table-cell md:border-b-0 md:px-4">
                                            <span className="mr-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">S No</span>
                                            <span className="text-xs font-semibold text-slate-500">{index + 1}</span>
                                        </td>
                                        <td className="block border-b border-slate-100 px-3 py-3.5 md:table-cell md:border-b-0 md:px-6">
                                            <div className="flex w-full items-center justify-between md:block">
                                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">Visual Assets</span>
                                                <div className="flex items-center justify-end gap-2.5 md:justify-start">
                                                    <div className="relative h-12 w-24 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-xs">
                                                        {banner.image ? (
                                                            <img src={resolveAssetUrl(banner.image)} className="h-full w-full object-cover" alt={banner.title || "Desktop banner"} />
                                                        ) : (
                                                            <div className="flex h-full w-full items-center justify-center text-slate-300"><FiImage size={18} /></div>
                                                        )}
                                                        <div className="absolute right-1 top-1 rounded bg-white/95 px-1 text-[8px] font-black uppercase text-slate-700 shadow-xs">D</div>
                                                    </div>
                                                    {banner.mobile_image && (
                                                        <div className="relative h-12 w-9 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 shadow-xs">
                                                            <img src={resolveAssetUrl(banner.mobile_image)} className="h-full w-full object-cover" alt={banner.title || "Mobile banner"} />
                                                            <div className="absolute right-0.5 top-0.5 rounded bg-white/95 px-1 text-[7px] font-black uppercase text-slate-700 shadow-xs">M</div>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="block border-b border-slate-100 px-3 py-3.5 md:table-cell md:border-b-0 md:px-6">
                                            <div className="flex w-full items-center justify-between md:block">
                                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">Promotion Details</span>
                                                <div className="flex flex-col gap-0.5 text-right md:text-left">
                                                    <p className="max-w-[240px] truncate text-sm font-bold text-slate-900">{banner.title || "Untitled Banner"}</p>
                                                    <p className="max-w-[220px] truncate text-xs text-slate-500">{banner.subtitle || "No subtitle"}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="block border-b border-slate-100 px-3 py-3.5 md:table-cell md:border-b-0 md:px-6">
                                            <div className="flex w-full items-center justify-between md:block">
                                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">Configuration</span>
                                                <div className="flex flex-col items-end gap-1.5 md:items-start">
                                                    <span className={`inline-block w-fit rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ring-1 ring-inset ${
                                                        banner.type === "hero"
                                                            ? "bg-violet-50 text-violet-700 ring-violet-600/20"
                                                            : "bg-amber-50 text-amber-800 ring-amber-600/20"
                                                    }`}>
                                                        {banner.type} Section
                                                    </span>
                                                    <span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                                        banner.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"
                                                    }`}>
                                                        <span className={`h-1.5 w-1.5 rounded-full ${banner.active ? "bg-emerald-600" : "bg-slate-400"}`} />
                                                        {banner.active ? "Published" : "Draft"}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="block px-3 py-3.5 text-right md:table-cell md:px-6">
                                            <div className="flex w-full items-center justify-between md:block">
                                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">Actions</span>
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenModal(banner)}
                                                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-200"
                                                        title="Edit"
                                                    >
                                                        <FiEdit2 size={15} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(banner.id)}
                                                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100"
                                                        title="Delete"
                                                    >
                                                        <FiTrash2 size={15} />
                                                    </button>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        {filteredBanners.length === 0 && (
                            <div className="py-20 text-center">
                                <FiImage className="mx-auto mb-3 text-slate-300" size={44} />
                                <p className="text-sm font-bold text-slate-700">No creative banners discovered.</p>
                                <p className="mt-1 text-xs text-slate-400">Create a new promotion or clear your search filters.</p>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredBanners.length === 0 ? (
                        <div className="col-span-full rounded-2xl border border-slate-200/90 bg-white py-20 text-center shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                            <FiImage className="mx-auto mb-3 text-slate-300" size={44} />
                            <p className="text-sm font-bold text-slate-700">No creative banners discovered.</p>
                        </div>
                    ) : filteredBanners.map((banner, index) => (
                        <article
                            key={banner.id}
                            className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)]"
                        >
                            <div>
                                <div className="relative h-44 w-full overflow-hidden bg-slate-900">
                                    {banner.image ? (
                                        <img
                                            src={resolveAssetUrl(banner.image)}
                                            alt={banner.title || "Banner"}
                                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                        />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-950 text-white/30">
                                            <FiImage size={34} />
                                        </div>
                                    )}
                                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15" />
                                    <div className="absolute left-3.5 right-3.5 top-3 flex items-center justify-between gap-2">
                                        <span className="rounded-full border border-white/25 bg-black/45 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
                                            #{index + 1} · {banner.type === "hero" ? "Hero" : "Offers"}
                                        </span>
                                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-md ${
                                            banner.active
                                                ? "border-emerald-300/40 bg-emerald-500/85 text-white"
                                                : "border-white/25 bg-black/50 text-white/90"
                                        }`}>
                                            <span className={`h-1.5 w-1.5 rounded-full ${banner.active ? "bg-white" : "bg-white/60"}`} />
                                            {banner.active ? "Published" : "Draft"}
                                        </span>
                                    </div>
                                    <div className="absolute bottom-3 left-3.5 right-3.5">
                                        <h3 className="truncate text-base font-bold text-white drop-shadow-sm">{banner.title || "Untitled Banner"}</h3>
                                        <p className="mt-0.5 truncate text-xs text-white/80">{banner.subtitle || "No subtitle"}</p>
                                    </div>
                                </div>

                                <div className="p-4">
                                    <div className="space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/90 p-3 text-xs">
                                        <p className="line-clamp-2 text-slate-600">{banner.description || "No promotion description added."}</p>
                                        {banner.link && (
                                            <p className="flex items-center gap-1.5 truncate pt-1 font-mono text-[11px] font-semibold text-[#0A4731]">
                                                <FiLink size={12} className="shrink-0" />
                                                <span className="truncate">{banner.link}</span>
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 border-t border-slate-100 bg-slate-50/60 px-4 py-3">
                                <button
                                    type="button"
                                    onClick={() => handleOpenModal(banner)}
                                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100"
                                >
                                    <FiEdit2 size={13} /> Edit Banner
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(banner.id)}
                                    aria-label={`Delete ${banner.title || "banner"}`}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100"
                                >
                                    <FiTrash2 size={14} />
                                </button>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {/* Modal */}
            {isModalOpen && (
                createPortal(
                <div className="fixed inset-0 z-[1000] flex h-screen w-screen items-center justify-center bg-slate-950/60 px-4 backdrop-blur-md">
                    <div
                        className="hide-scrollbar max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white shadow-2xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-white/10 px-6 py-5 text-white sm:px-8" style={{ background: 'var(--admin-sidebar-bg, linear-gradient(168deg, #0C3F2E 0%, #07271D 52%, #041611 100%))' }}>
                            <div className="flex items-center gap-4">
                                <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-white/15 text-white shadow-inner">
                                    <FiImage size={22} />
                                </div>
                                <div>
                                    <h3 className="text-lg font-black uppercase tracking-tight text-white">
                                        {isEditing ? "Refine Promotion" : "New Promotion"}
                                    </h3>
                                    <p className="mt-0.5 text-[10px] font-bold uppercase tracking-widest text-white/75">Banner Studio</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="rounded-xl border border-white/25 bg-white/10 p-2.5 text-white/85 transition hover:bg-white/20 hover:text-white"
                            >
                                <FiX size={18} />
                            </button>
                        </header>

                        <form onSubmit={handleSubmit} className="space-y-6 p-6 sm:p-8">
                            {/* Visual Asset Section */}
                            <div className="space-y-3">
                                <label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Media Assets</label>
                                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                                    {/* Desktop Asset */}
                                    <div className="group relative flex min-h-[160px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-4 text-center transition-all hover:border-[#0A4731]">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => handleImageUpload(e, false)}
                                            required={!isEditing}
                                            className="absolute inset-0 z-10 cursor-pointer opacity-0"
                                        />
                                        {currentBanner.image ? (
                                            <div className="absolute inset-0">
                                                <img src={resolveAssetUrl(currentBanner.image)} className="h-full w-full object-cover" alt="Desktop Preview" />
                                                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                                                    <FiUploadCloud size={24} />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center space-y-2">
                                                <FiUploadCloud size={24} className="text-slate-400" />
                                                <p className="text-xs font-bold text-slate-700">Desktop Visual</p>
                                            </div>
                                        )}
                                        {uploading && <div className="absolute inset-0 flex items-center justify-center bg-white/80"><div className="h-6 w-6 animate-spin rounded-full border-2 border-[#0A4731] border-t-transparent" /></div>}
                                        <div className="absolute left-3 top-3 rounded-full border border-slate-200 bg-white/95 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-700 shadow-xs">Desktop</div>
                                    </div>

                                    {/* Mobile Asset */}
                                    <div className="group relative flex min-h-[160px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-4 text-center transition-all hover:border-[#0A4731]">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => handleImageUpload(e, true)}
                                            className="absolute inset-0 z-10 cursor-pointer opacity-0"
                                        />
                                        {currentBanner.mobile_image ? (
                                            <div className="absolute inset-0">
                                                <img src={resolveAssetUrl(currentBanner.mobile_image)} className="h-full w-full object-cover" alt="Mobile Preview" />
                                                <div className="absolute inset-0 flex items-center justify-center bg-slate-900/40 text-white opacity-0 backdrop-blur-sm transition-opacity group-hover:opacity-100">
                                                    <FiUploadCloud size={24} />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center space-y-2">
                                                <FiUploadCloud size={24} className="text-slate-400" />
                                                <p className="text-xs font-bold text-slate-700">Mobile Visual</p>
                                            </div>
                                        )}
                                        {mobileUploading && <div className="absolute inset-0 flex items-center justify-center bg-white/80"><div className="h-6 w-6 animate-spin rounded-full border-2 border-[#0A4731] border-t-transparent" /></div>}
                                        <div className="absolute left-3 top-3 rounded-full border border-slate-200 bg-white/95 px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-700 shadow-xs">Mobile</div>
                                    </div>
                                </div>
                            </div>

                            {/* Content Section */}
                            <div className="space-y-5">
                                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                                    <div className="space-y-2">
                                        <label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Headline</label>
                                        <input
                                            type="text"
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#0A4731] focus:bg-white"
                                            placeholder="Catchy main title"
                                            value={currentBanner.title}
                                            onChange={(e) => setCurrentBanner({ ...currentBanner, title: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Captivating Subtitle</label>
                                        <input
                                            type="text"
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-900 outline-none transition focus:border-[#0A4731] focus:bg-white"
                                            placeholder="Supporting tag line"
                                            value={currentBanner.subtitle}
                                            onChange={(e) => setCurrentBanner({ ...currentBanner, subtitle: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Detailed Description</label>
                                    <div className="relative">
                                        <FiFileText className="absolute left-4 top-3.5 text-slate-400" />
                                        <textarea
                                            rows="3"
                                            className="hide-scrollbar w-full resize-none rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white"
                                            placeholder="Describe the offer or collection details..."
                                            value={currentBanner.description}
                                            onChange={(e) => setCurrentBanner({ ...currentBanner, description: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Action Destination (Link)</label>
                                    <div className="relative">
                                        <FiLink className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                                        <input
                                            type="text"
                                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm font-medium text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white"
                                            placeholder="e.g. /shop or https://..."
                                            value={currentBanner.link}
                                            onChange={(e) => setCurrentBanner({ ...currentBanner, link: e.target.value })}
                                        />
                                    </div>
                                </div>

                                {/* Configuration Section */}
                                <div className="grid grid-cols-1 gap-5 pt-2 md:grid-cols-2">
                                    <div className="space-y-2">
                                        <label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Target Section</label>
                                        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1.5">
                                            <button
                                                type="button"
                                                onClick={() => setCurrentBanner({ ...currentBanner, type: 'hero' })}
                                                className={`rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition-all ${currentBanner.type === 'hero' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-500 hover:bg-white'}`}
                                            >
                                                Hero Sec
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setCurrentBanner({ ...currentBanner, type: 'offer' })}
                                                className={`rounded-xl py-2.5 text-xs font-bold uppercase tracking-wider transition-all ${currentBanner.type === 'offer' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-500 hover:bg-white'}`}
                                            >
                                                Offers
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="ml-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">Visibility</label>
                                        <button
                                            type="button"
                                            onClick={() => setCurrentBanner({ ...currentBanner, active: !currentBanner.active })}
                                            className={`flex w-full items-center justify-center gap-3 rounded-2xl border px-4 py-3.5 text-xs font-bold uppercase tracking-wider transition-all ${currentBanner.active ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-slate-50 text-slate-500'}`}
                                        >
                                            <span className={`h-2 w-2 rounded-full ${currentBanner.active ? 'animate-pulse bg-emerald-600' : 'bg-slate-400'}`} />
                                            {currentBanner.active ? 'Published on Website' : 'Held as Draft'}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <footer className="-mx-6 -mb-6 sticky bottom-0 flex flex-col gap-3 border-t border-white/10 px-6 py-4 sm:-mx-8 sm:-mb-8 sm:flex-row sm:px-8" style={{ background: 'var(--admin-sidebar-bg, linear-gradient(168deg, #0C3F2E 0%, #07271D 52%, #041611 100%))' }}>
                                {!isEditing && (
                                    <button
                                        type="button"
                                        disabled={uploading || mobileUploading || !currentBanner.image}
                                        onClick={(e) => handleSubmit(e, true)}
                                        className={`flex-1 rounded-xl border py-3 text-xs font-bold uppercase tracking-wider transition-all ${uploading || mobileUploading || !currentBanner.image ? 'cursor-not-allowed border-white/10 bg-white/5 text-white/40' : 'border-white/25 bg-white/10 text-white hover:bg-white/20'}`}
                                    >
                                        Save &amp; Add Another
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    disabled={uploading || mobileUploading || !currentBanner.image}
                                    className={`flex-[1.5] rounded-xl py-3 text-xs font-bold uppercase tracking-wider shadow-lg transition-all ${uploading || mobileUploading || !currentBanner.image ? 'cursor-not-allowed bg-white/10 text-white/50' : 'bg-white text-[#0A4731] hover:bg-emerald-50'}`}
                                >
                                    {uploading || mobileUploading ? "Processing..." : isEditing ? "Save Changes" : "Save & Close"}
                                </button>
                            </footer>
                        </form>
                    </div>
                </div>,
                document.body
                )
            )}
        </div>
    );
};

export default BannerManagement;
