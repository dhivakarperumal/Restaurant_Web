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
        { title: "Total Banners", value: totalBanners, hint: "All uploaded banners", icon: FiImage, accent: "#f97316", iconBg: "bg-orange-500" },
        { title: "Offer Banners", value: offerBanners, hint: "Promotional sections", icon: FiFileText, accent: "#10b981", iconBg: "bg-emerald-500" },
        { title: "Hero Section", value: heroBanners, hint: "Primary page banners", icon: FiLink, accent: "#3b82f6", iconBg: "bg-blue-500" },
        { title: "Active Banners", value: activeBanners, hint: "Currently published", icon: FiGrid, accent: "#ec4899", iconBg: "bg-pink-500" },
    ];

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 min-h-[600px]">
            {/* Stat Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {bannerStats.map((stat) => {
                    const Icon = stat.icon;
                    return (
                        <article key={stat.title} className="relative flex min-h-[194px] min-w-0 flex-col justify-between overflow-hidden rounded-[20px] border border-slate-200/90 bg-white p-5 shadow-[0_4px_16px_-5px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-7px_rgba(15,23,42,0.12)] sm:p-6" style={{ background: `linear-gradient(135deg, #ffffff 48%, ${stat.accent}12 100%)` }}>
                            <div className="relative z-10 flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1 pt-1">
                                    <h3 className="truncate text-[12px] font-bold uppercase tracking-[0.08em] text-slate-500">{stat.title}</h3>
                                    <div className="mt-4 truncate text-[30px] font-black leading-none tracking-tight text-slate-900 sm:text-[34px]">{stat.value}</div>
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
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                <div className="relative w-full xl:max-w-md">
                    <FiSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search banners by title..."
                        className="w-full pl-12 pr-4 py-2.5 bg-gray-50 border border-gray-100 rounded-lg outline-none focus:bg-white focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00] transition-all text-sm font-bold"
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                    />
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="relative">
                        <FiFilter className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={15} />
                        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="appearance-none pl-9 pr-8 py-2.5 w-full sm:w-32 bg-white border border-gray-200 rounded-lg text-sm font-medium outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]">
                            <option value="all">All Types</option>
                            <option value="hero">Hero</option>
                            <option value="offer">Offers</option>
                        </select>
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 text-[10px] pointer-events-none">▼</span>
                    </div>
                    <select value={activeFilter} onChange={(e) => setActiveFilter(e.target.value)} className="appearance-none px-4 py-2.5 w-full sm:w-32 bg-white border border-gray-200 rounded-lg text-sm font-medium outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]">
                        <option value="all">All Status</option>
                        <option value="active">Published</option>
                        <option value="inactive">Draft</option>
                    </select>
                    <div className="flex items-center gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1">
                        <button type="button" onClick={() => setViewMode("table")} className={`p-2 rounded-md transition-colors ${viewMode === "table" ? "bg-white text-[#FF5A00] shadow-sm" : "text-gray-500 hover:text-[#FF5A00]"}`} aria-label="Table mode" title="Table mode"><FiList size={16} /></button>
                        <button type="button" onClick={() => setViewMode("card")} className={`p-2 rounded-md transition-colors ${viewMode === "card" ? "bg-white text-[#FF5A00] shadow-sm" : "text-gray-500 hover:text-[#FF5A00]"}`} aria-label="Card mode" title="Card mode"><FiGrid size={16} /></button>
                    </div>
                    <button onClick={() => handleOpenModal()} className="inline-flex h-[46px] items-center gap-2 rounded-xl bg-[#FF5A00] px-4 text-[15px] font-semibold text-white shadow-[0_6px_14px_rgba(255,90,0,0.18)] transition hover:bg-[#E94B00]"><FiPlus /> New Promotion</button>
                </div>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center py-20 bg-white rounded-3xl border border-gray-100 shadow-sm text-slate-800">
                    <div className="w-12 h-12 border-4 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin mb-4"></div>
                    <p className="text-gray-500 font-bold">Synchronizing studio assets...</p>
                </div>
            ) : (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden text-slate-800">
                    {viewMode === "table" ? <div className="overflow-x-auto hide-scrollbar">
                        <table className="w-full text-left border-collapse block md:table">
                            <thead className="hidden md:table-header-group">
                                 <tr className="border-b border-white/15 text-left text-sm font-semibold text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
                                    <th className="px-4 py-4 text-xs font-black   text-center">S No</th>
                                    <th className="px-6 py-4 text-xs font-black  ">Visual Assets</th>
                                    <th className="px-6 py-4 text-xs font-black  ">Promotion Details</th>
                                    <th className="px-6 py-4 text-xs font-black  ">Configuration</th>
                                    <th className="px-6 py-4 text-xs font-black   text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="block md:table-row-group divide-y divide-gray-50 text-slate-800 px-3 py-4 md:p-0">
                                {filteredBanners.map((banner, index) => (
                                        <tr key={banner.id} className="hover:bg-indigo-50/30 transition-colors group block md:table-row bg-white md:bg-transparent border border-gray-100 md:border-0 rounded-2xl md:rounded-none mb-4 md:mb-0 shadow-sm md:shadow-none">
                                            <td className="px-3 py-4 md:px-4 md:py-4 block md:table-cell border-b border-gray-50 md:border-b-0 text-center"><span className="md:hidden text-[10px] font-black text-gray-400 uppercase tracking-widest mr-3">S No</span><span className="text-sm font-bold text-gray-400">{index + 1}</span></td>
                                            <td className="px-3 py-4 md:px-6 md:py-4 block md:table-cell border-b border-gray-50 md:border-b-0">
                                                <div className="flex md:block items-center justify-between w-full">
                                                    <span className="md:hidden text-[10px] font-black text-gray-400 uppercase tracking-widest">Visual Assets</span>
                                                    <div className="flex items-center gap-3 justify-end md:justify-start">
                                                        <div className="relative w-20 h-10 rounded-lg overflow-hidden border border-gray-100 bg-gray-100 shadow-sm">
                                                            <img src={resolveAssetUrl(banner.image)} className="w-full h-full object-cover" alt="" />
                                                            <div className="absolute top-0.5 right-0.5 bg-white/90 text-[7px] px-1 rounded font-black uppercase tracking-tighter shadow-sm border border-gray-100">D</div>
                                                        </div>
                                                        {banner.mobile_image && (
                                                            <div className="relative w-8 h-12 rounded-lg overflow-hidden border border-gray-100 bg-gray-100 shadow-sm">
                                                                <img src={resolveAssetUrl(banner.mobile_image)} className="w-full h-full object-cover" alt="" />
                                                                <div className="absolute top-0.5 right-0.5 bg-white/90 text-[7px] px-1 rounded font-black uppercase tracking-tighter shadow-sm border border-gray-100">M</div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-4 md:px-6 md:py-4 block md:table-cell border-b border-gray-50 md:border-b-0">
                                                <div className="flex md:block items-center justify-between w-full">
                                                    <span className="md:hidden text-[10px] font-black text-gray-400 uppercase tracking-widest">Promotion Details</span>
                                                    <div className="flex flex-col gap-0.5 text-right md:text-left">
                                                        <p className="text-sm font-black text-slate-800 truncate max-w-[200px]">{banner.title}</p>
                                                        <p className="text-[10px] text-gray-400 font-bold truncate max-w-[180px]">{banner.subtitle}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-4 md:px-6 md:py-4 block md:table-cell border-b border-gray-50 md:border-b-0">
                                                <div className="flex md:block items-center justify-between w-full">
                                                    <span className="md:hidden text-[10px] font-black text-gray-400 uppercase tracking-widest">Configuration</span>
                                                    <div className="flex flex-col gap-1 items-end md:items-start">
                                                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest inline-block w-fit ${banner.type === 'hero' ? 'bg-amber-50 text-amber-600' : 'bg-rose-50 text-rose-600'}`}>
                                                            {banner.type} Section
                                                        </span>
                                                        <div className="flex items-center gap-1.5 md:ml-1 mt-1 md:mt-0">
                                                            <div className={`w-1.5 h-1.5 rounded-full ${banner.active ? 'bg-emerald-500' : 'bg-gray-300'}`}></div>
                                                            <span className="text-[9px] font-bold text-gray-400 uppercase tracking-tighter">{banner.active ? 'Published' : 'Draft'}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-3 py-4 md:px-6 md:py-4 block md:table-cell text-right md:text-right">
                                                <div className="flex md:block items-center justify-between w-full">
                                                    <span className="md:hidden text-[10px] font-black text-gray-400 uppercase tracking-widest">Actions</span>
                                                    <div className="flex items-center justify-end gap-2">
                                                        <button
                                                            onClick={() => handleOpenModal(banner)}
                                                            className="p-2 border border-orange-200 bg-white text-[#FF5A00] rounded-lg hover:bg-orange-50 transition-all shadow-sm md:shadow-none"
                                                            title="Edit"
                                                        >
                                                            <FiEdit2 size={16} />
                                                        </button>
                                                        <button
                                                            onClick={() => handleDelete(banner.id)}
                                                            className="p-2 border border-rose-200 bg-white text-rose-600 rounded-lg hover:bg-rose-50 transition-all shadow-sm md:shadow-none"
                                                            title="Delete"
                                                        >
                                                            <FiTrash2 size={16} />
                                                        </button>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                            </tbody>
                        </table>
                        {filteredBanners.length === 0 && (
                            <div className="text-center py-20">
                                <FiImage className="mx-auto text-gray-200 mb-4" size={48} />
                                <p className="text-gray-400 font-bold tracking-tight">No creative banners discovered.</p>
                            </div>
                        )}
                    </div> : <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 p-4">
                        {filteredBanners.length === 0 ? <div className="col-span-full text-center py-16 text-gray-400 font-bold">No creative banners discovered.</div> : filteredBanners.map((banner, index) => (
                            <article key={banner.id} className="border border-gray-100 rounded-xl overflow-hidden bg-white shadow-sm hover:shadow-md transition-shadow">
                                <div className="h-36 bg-gray-100 relative"><img src={resolveAssetUrl(banner.image)} alt={banner.title || "Banner"} className="w-full h-full object-cover" /><span className="absolute top-3 left-3 bg-white/90 text-[10px] px-2 py-1 rounded font-black text-[#1a3c36]">S No. {index + 1}</span></div>
                                <div className="p-4 space-y-3"><div><h3 className="font-black text-slate-800 truncate">{banner.title || "Untitled Banner"}</h3><p className="text-xs text-gray-400 truncate">{banner.subtitle || "No subtitle"}</p></div><div className="flex items-center justify-between"><span className="px-2 py-1 rounded-full text-[9px] font-black uppercase bg-amber-50 text-amber-600">{banner.type} section</span><span className="text-[10px] font-bold text-gray-500">{banner.active ? "Published" : "Draft"}</span></div><div className="flex gap-2"><button onClick={() => handleOpenModal(banner)} className="flex-1 py-2 rounded-lg bg-[#FF5A00] text-white text-xs font-bold transition hover:bg-[#E94B00]"><FiEdit2 className="inline mr-1" />Edit</button><button onClick={() => handleDelete(banner.id)} className="flex-1 py-2 rounded-lg bg-rose-600 text-white text-xs font-bold transition hover:bg-rose-700"><FiTrash2 className="inline mr-1" />Delete</button></div></div>
                            </article>
                        ))}
                    </div>}
                </div>
            )}

            {/* Modal */}
            {isModalOpen && (
                createPortal(
                <div className="fixed inset-0 z-[1000] flex h-screen w-screen items-center justify-center bg-slate-900/60 px-4 backdrop-blur-md animate-in fade-in duration-300">
                    <div
                        className="bg-white w-full max-w-2xl rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 max-h-[95vh] overflow-y-auto hide-scrollbar"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header className="p-8 border-b border-white/10 flex items-center justify-between text-white sticky top-0 z-10" style={{ background: 'var(--admin-sidebar-bg, linear-gradient(168deg, #0C3F2E 0%, #07271D 52%, #041611 100%))' }}>
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-white shadow-inner">
                                    <FiImage size={24} />
                                </div>
                                <div>
                                    <h3 className="font-black text-white text-xl uppercase tracking-tighter leading-none">
                                        {isEditing ? "Refine Creation" : "New Promotion"}
                                    </h3>
                                    <p className="text-[10px] text-white/75 font-bold uppercase tracking-widest mt-1.5 leading-none">Banner Studio</p>
                                </div>
                            </div>
                            <button
                                onClick={() => setIsModalOpen(false)}
                                className="p-3 border border-white/25 bg-white/10 rounded-2xl transition-all text-white/85 hover:bg-white/20 hover:text-white"
                            >
                                <FiX size={20} />
                            </button>
                        </header>

                        <form onSubmit={handleSubmit} className="p-8 space-y-8">
                            {/* Visual Asset Section */}
                            <div className="space-y-4">
                                <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Media Assets</label>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    {/* Desktop Asset */}
                                    <div                                     className="relative border-2 border-dashed rounded-[2rem] p-4 transition-all group border-gray-200 hover:border-orange-400 bg-gray-50/30 overflow-hidden min-h-[160px] flex flex-col items-center justify-center text-center">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => handleImageUpload(e, false)}
                                            required={!isEditing}
                                            className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                        />
                                        {currentBanner.image ? (
                                            <div className="absolute inset-0">
                                                <img src={resolveAssetUrl(currentBanner.image)} className="w-full h-full object-cover" alt="Desktop Preview" />
                                                <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                                    <FiUploadCloud size={24} />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center space-y-2">
                                                <FiUploadCloud size={24} className="text-gray-300" />
                                                <p className="text-[10px] font-black text-slate-800 uppercase tracking-tighter">Desktop Visual</p>
                                            </div>
                                        )}
                                        {uploading && <div className="absolute inset-0 bg-white/80 flex items-center justify-center"><div className="w-6 h-6 border-2 border-[#FF5A00] border-t-transparent rounded-full animate-spin"></div></div>}
                                        <div className="absolute top-3 left-3 bg-white/90 text-[8px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest shadow-sm border border-gray-100">Desktop</div>
                                    </div>

                                    {/* Mobile Asset */}
                                    <div                                     className="relative border-2 border-dashed rounded-[2rem] p-4 transition-all group border-gray-200 hover:border-orange-400 bg-gray-50/30 overflow-hidden min-h-[160px] flex flex-col items-center justify-center text-center">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={(e) => handleImageUpload(e, true)}
                                            className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                        />
                                        {currentBanner.mobile_image ? (
                                            <div className="absolute inset-0">
                                                <img src={resolveAssetUrl(currentBanner.mobile_image)} className="w-full h-full object-cover" alt="Mobile Preview" />
                                                <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                                                    <FiUploadCloud size={24} />
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center space-y-2">
                                                <FiUploadCloud size={24} className="text-gray-300" />
                                                <p className="text-[10px] font-black text-slate-800 uppercase tracking-tighter">Mobile Visual</p>
                                            </div>
                                        )}
                                        {mobileUploading && <div className="absolute inset-0 bg-white/80 flex items-center justify-center"><div className="w-6 h-6 border-2 border-[#FF5A00] border-t-transparent rounded-full animate-spin"></div></div>}
                                        <div className="absolute top-3 left-3 bg-white/90 text-[8px] px-2 py-0.5 rounded-full font-black uppercase tracking-widest shadow-sm border border-gray-100">Mobile</div>
                                    </div>
                                </div>
                            </div>

                            {/* Content Section */}
                            <div className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Headline</label>
                                        <input
                                            type="text"
                                            className="w-full px-6 py-4 bg-gray-50/50 border-2 border-transparent rounded-2xl outline-none focus:bg-white focus:border-[#FF5A00]/30 focus:ring-4 focus:ring-orange-500/10 transition-all text-slate-800 font-bold shadow-inner text-sm"
                                            placeholder="Catchy main title"
                                            value={currentBanner.title}
                                            onChange={(e) => setCurrentBanner({ ...currentBanner, title: e.target.value })}
                                        />
                                    </div>
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Captivating Subtitle</label>
                                        <input
                                            type="text"
                                            className="w-full px-6 py-4 bg-gray-50/50 border-2 border-transparent rounded-2xl outline-none focus:bg-white focus:border-[#FF5A00]/30 focus:ring-4 focus:ring-orange-500/10 transition-all text-slate-800 font-bold shadow-inner text-sm"
                                            placeholder="Supporting tag line"
                                            value={currentBanner.subtitle}
                                            onChange={(e) => setCurrentBanner({ ...currentBanner, subtitle: e.target.value })}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Detailed Description</label>
                                    <div className="relative">
                                        <FiFileText className="absolute left-6 top-5 text-gray-400" />
                                        <textarea
                                            rows="3"
                                            className="w-full pl-14 pr-6 py-4 bg-gray-50/50 border-2 border-transparent rounded-2xl outline-none focus:bg-white focus:border-[#FF5A00]/30 focus:ring-4 focus:ring-orange-500/10 transition-all text-slate-800 font-bold shadow-inner text-sm resize-none hide-scrollbar"
                                            placeholder="Describe the offer or collection details..."
                                            value={currentBanner.description}
                                            onChange={(e) => setCurrentBanner({ ...currentBanner, description: e.target.value })}
                                        ></textarea>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Action Destination (Link)</label>
                                    <div className="relative">
                                        <FiLink className="absolute left-6 top-1/2 -translate-y-1/2 text-gray-400" />
                                        <input
                                            type="text"
                                            className="w-full pl-14 pr-6 py-4 bg-gray-50/50 border-2 border-transparent rounded-2xl outline-none focus:bg-white focus:border-[#FF5A00]/30 focus:ring-4 focus:ring-orange-500/10 transition-all text-slate-800 font-bold shadow-inner text-sm"
                                            placeholder="e.g. /shop or https://..."
                                            value={currentBanner.link}
                                            onChange={(e) => setCurrentBanner({ ...currentBanner, link: e.target.value })}
                                        />
                                    </div>
                                </div>

                                {/* Configuration Section */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Target Section</label>
                                        <div className="grid grid-cols-2 gap-3 p-1.5 bg-gray-50 rounded-2xl border border-gray-100">
                                            <button
                                                type="button"
                                                onClick={() => setCurrentBanner({ ...currentBanner, type: 'hero' })}
                                                className={`py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${currentBanner.type === 'hero' ? 'bg-white text-[#FF5A00] shadow-sm' : 'text-gray-400 hover:bg-white/50'}`}
                                            >
                                                Hero Sec
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => setCurrentBanner({ ...currentBanner, type: 'offer' })}
                                                className={`py-3 rounded-xl text-xs font-black uppercase tracking-widest transition-all ${currentBanner.type === 'offer' ? 'bg-white text-[#FF5A00] shadow-sm' : 'text-gray-400 hover:bg-white/50'}`}
                                            >
                                                Offers
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-3">
                                        <label className="text-[10px] font-black text-gray-400 uppercase tracking-[0.2em] ml-2">Visibility</label>
                                        <button
                                            type="button"
                                            onClick={() => setCurrentBanner({ ...currentBanner, active: !currentBanner.active })}
                                            className={`w-full py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all border-2 flex items-center justify-center gap-3 ${currentBanner.active ? 'bg-orange-50 text-[#FF5A00] border-orange-100' : 'bg-gray-50 text-gray-400 border-transparent'}`}
                                        >
                                            <div className={`w-2 h-2 rounded-full ${currentBanner.active ? 'bg-[#FF5A00] animate-pulse' : 'bg-gray-300'}`}></div>
                                            {currentBanner.active ? 'Published on Website' : 'Held as Draft'}
                                        </button>
                                    </div>
                                </div>
                            </div>

                            <footer className="-mx-8 -mb-8 sticky bottom-0 flex flex-col md:flex-row gap-4 border-t border-white/10 px-8 py-4" style={{ background: 'var(--admin-sidebar-bg, linear-gradient(168deg, #0C3F2E 0%, #07271D 52%, #041611 100%))' }}>
                                {!isEditing && (
                                    <button
                                        type="button"
                                        disabled={uploading || mobileUploading || !currentBanner.image}
                                        onClick={(e) => handleSubmit(e, true)}
                                        className={`flex-1 py-4 rounded-[1.5rem] font-black text-[10px] uppercase tracking-[0.2em] transition-all border active:scale-[0.98] ${uploading || mobileUploading || !currentBanner.image ? 'bg-white/5 text-white/40 border-white/10 cursor-not-allowed' : 'bg-white/10 text-white border-white/25 hover:bg-white/20'}`}
                                    >
                                        Save & Add Another
                                    </button>
                                )}
                                <button
                                    type="submit"
                                    disabled={uploading || mobileUploading || !currentBanner.image}
                                className={`flex-[1.5] py-4 rounded-[1.5rem] font-black text-[10px] uppercase tracking-[0.2em] transition-all shadow-2xl active:scale-[0.98] ${uploading || mobileUploading || !currentBanner.image ? 'bg-white/10 text-white/50 cursor-not-allowed' : 'bg-[#FF5A00] hover:bg-[#E94B00] text-white shadow-orange-200'}`}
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
