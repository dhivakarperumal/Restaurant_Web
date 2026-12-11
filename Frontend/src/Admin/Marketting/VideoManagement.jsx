import React, { useState, useEffect, useContext } from "react";
import { createPortal } from "react-dom";
import { useAdmin } from "../../PrivateRouter/AdminContext";
import api, { BACKEND_BASE_URL } from "../../api";
import {
    FiPlus,
    FiSearch,
    FiEdit2,
    FiTrash2,
    FiVideo,
    FiX,
    FiPlay,
    FiUploadCloud,
    FiGrid,
    FiList,
    FiCheck,
    FiSlash
} from "react-icons/fi";
import { toast } from "react-hot-toast";
import { useAuth } from "../../PrivateRouter/AuthContext";

const getYoutubeId = (value) => {
    if (!value) return "";
    try {
        const url = new URL(value);
        if (url.hostname === "youtu.be") return url.pathname.slice(1).split("/")[0];
        if (url.searchParams.get("v")) return url.searchParams.get("v");
        const parts = url.pathname.split("/").filter(Boolean);
        return parts[0] === "shorts" || parts[0] === "embed" ? parts[1] : value;
    } catch {
        return value.trim();
    }
};

const resolveMediaUrl = (url) => {
    if (!url || /^(https?:|data:|blob:)/i.test(url)) return url;
    const backendUrl = (BACKEND_BASE_URL || window.location.origin).replace(/\/$/, "");
    return `${backendUrl}${url.startsWith("/") ? url : `/${url}`}`;
};

const VideoManagement = () => {
    const { user } = useAuth();
    const { videosCache, setVideosCache } = useAdmin();
    const [videos, setVideos] = useState(videosCache || []);
    const [loading, setLoading] = useState(!videosCache);
    const [searchTerm, setSearchTerm] = useState("");
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [currentVideo, setCurrentVideo] = useState({ title: "", videoId: "", thumbnail: "", type: "youtube" });
    const [isEditing, setIsEditing] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [thumbUploading, setThumbUploading] = useState(false);
    const [viewMode, setViewMode] = useState("table");

    const fetchVideos = async () => {
        if (!videosCache) setLoading(true);
        try {
            const response = await api.get("/videos");
            const data = Array.isArray(response.data) ? response.data : [];
            setVideos(data);
            setVideosCache(data);
        } catch (error) {
            console.error("Error fetching videos:", error);
            toast.error("Failed to load videos");
            setVideos([]);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchVideos();
    }, []);

    const handleDelete = async (id) => {
        if (!window.confirm("Are you sure you want to delete this video?")) return;
        try {
            await api.delete(`/videos/${id}`);
            setVideos(videos.filter(v => v.id !== id));
            toast.success("Video deleted successfully");
        } catch (error) {
            console.error("Error deleting video:", error);
            toast.error("Failed to delete video");
        }
    };

    const handleOpenModal = (video = { title: "", videoId: "", thumbnail: "", type: "youtube" }) => {
        setCurrentVideo(video);
        setIsEditing(!!video.id);
        setIsModalOpen(true);
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 50 * 1024 * 1024) {
            toast.error("File is too large! Max 50MB.");
            return;
        }

        setUploading(true);
        try {
            const formData = new FormData();
            formData.append("video", file);
            const response = await api.post("/videos/upload", formData);
            setCurrentVideo(previous => ({ ...previous, videoId: response.data.url, type: "custom" }));
            toast.success("Video uploaded successfully!");
        } catch (error) {
            console.error("Video upload failed:", error);
            toast.error(error.response?.data?.message || "Video upload failed");
        } finally {
            setUploading(false);
        }
    };

    const handleThumbnailUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        if (file.size > 2 * 1024 * 1024) {
            toast.error("Thumbnail too large! Max 2MB.");
            return;
        }

        setThumbUploading(true);
        try {
            const formData = new FormData();
            formData.append("image", file);
            const response = await api.post("/videos/upload-thumbnail", formData);
            setCurrentVideo(previous => ({ ...previous, thumbnail: response.data.url }));
            toast.success("Thumbnail ready!");
        } catch (error) {
            console.error("Thumbnail upload failed:", error);
            toast.error(error.response?.data?.message || "Thumbnail upload failed");
        } finally {
            setThumbUploading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const videoPayload = {
                ...currentVideo,
                user_id: user?.user_id || currentVideo.user_id || null,
            };
            if (isEditing) {
                await api.put(`/videos/${currentVideo.id}`, videoPayload);
                toast.success("Video updated successfully");
            } else {
                await api.post("/videos", videoPayload);
                toast.success("Video added successfully");
            }
            fetchVideos();
            setIsModalOpen(false);
        } catch (error) {
            console.error("Error saving video:", error);
            toast.error("Failed to save video");
        }
    };

    const filteredVideos = videos.filter((video) =>
        (video.title || "").toLowerCase().includes(searchTerm.toLowerCase())
    );
    const totalVideos = videos.length;
    const activeVideos = videos.filter((video) => video.active !== false).length;
    const inactiveVideos = videos.filter((video) => video.active === false).length;
    const videoStats = [
        {
            title: "Total Videos",
            value: totalVideos,
            note: "All showcase items",
            badge: "All",
            icon: FiVideo,
            gradient: "linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)",
            glow: "#60A5FA",
        },
        {
            title: "Active Videos",
            value: activeVideos,
            note: "Available in showcase",
            badge: "Live",
            icon: FiCheck,
            gradient: "linear-gradient(135deg, #047857 0%, #064E3B 100%)",
            glow: "#34D399",
        },
        {
            title: "Inactive Videos",
            value: inactiveVideos,
            note: "Currently hidden",
            badge: "Hidden",
            icon: FiSlash,
            gradient: "linear-gradient(135deg, #B45309 0%, #78350F 100%)",
            glow: "#FBBF24",
        },
    ];

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700 min-h-[600px]">
            {/* Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {videoStats.map((stat) => {
                    const Icon = stat.icon;
                    return (
                        <div
                            key={stat.title}
                            className="relative flex min-h-[144px] flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-5 text-white shadow-[0_12px_26px_-10px_rgba(15,23,42,0.42)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_32px_-10px_rgba(15,23,42,0.5)]"
                            style={{ background: stat.gradient }}
                        >
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-35 blur-2xl"
                                style={{ backgroundColor: stat.glow }}
                            />
                            <span
                                aria-hidden="true"
                                className="pointer-events-none absolute -bottom-10 left-6 h-24 w-24 rounded-full opacity-20 blur-2xl"
                                style={{ backgroundColor: stat.glow }}
                            />
                            <div className="relative z-10 flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-[11px] font-bold uppercase tracking-[0.1em] text-white/80">
                                        {stat.title}
                                    </p>
                                    <p className="mt-2.5 truncate text-3xl font-black leading-none tracking-tight text-white">
                                        {stat.value.toLocaleString()}
                                    </p>
                                </div>
                                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm">
                                    <Icon size={22} />
                                </span>
                            </div>
                            <div className="relative z-10 mt-4 flex items-center gap-2 rounded-xl border border-white/20 bg-black/20 px-3 py-1.5 text-xs backdrop-blur-sm">
                                <span className="inline-flex shrink-0 items-center rounded-md bg-white/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                                    {stat.badge}
                                </span>
                                <span className="truncate font-medium text-white/85">{stat.note}</span>
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Search & Action Toolbar */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] xl:flex-row xl:items-center">
                <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative w-full xl:max-w-[420px]">
                        <FiSearch className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                        <input
                            type="text"
                            placeholder="Search videos by title..."
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-10 pr-4 text-sm font-medium text-slate-800 outline-none transition-all placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white focus:ring-2 focus:ring-[#0A4731]/15"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                        />
                    </div>
                    <span className="inline-flex w-fit shrink-0 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600">
                        {filteredVideos.length} of {videos.length} videos
                    </span>
                </div>
                <div className="flex flex-col justify-end gap-3 sm:flex-row sm:items-center">
                    <div className="flex w-fit items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1">
                        <button
                            type="button"
                            onClick={() => setViewMode("table")}
                            className={`rounded-lg p-2 transition-all ${
                                viewMode === "table"
                                    ? "bg-[#0A4731] text-white shadow-sm"
                                    : "text-slate-500 hover:text-slate-800"
                            }`}
                            aria-label="Table mode"
                            title="Table mode"
                        >
                            <FiList size={16} />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode("card")}
                            className={`rounded-lg p-2 transition-all ${
                                viewMode === "card"
                                    ? "bg-[#0A4731] text-white shadow-sm"
                                    : "text-slate-500 hover:text-slate-800"
                            }`}
                            aria-label="Card mode"
                            title="Card mode"
                        >
                            <FiGrid size={16} />
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={() => handleOpenModal()}
                        className="admin-primary-button flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-all active:scale-95"
                    >
                        <FiPlus size={16} /> Add New Video
                    </button>
                </div>
            </div>

            {loading ? (
                <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200/90 bg-white py-20 text-slate-800 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                    <div className="mb-4 h-11 w-11 animate-spin rounded-full border-4 border-emerald-500/20 border-t-[#0A4731]" />
                    <p className="text-sm font-semibold text-slate-500">Loading videos...</p>
                </div>
            ) : viewMode === "table" ? (
                <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white text-slate-800 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                    <div className="overflow-x-auto">
                        <table className="block w-full border-collapse text-left md:table">
                            <thead className="hidden md:table-header-group">
                                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                                    <th className="px-4 py-3.5 text-center">S No</th>
                                    <th className="px-6 py-3.5">Preview</th>
                                    <th className="px-6 py-3.5">Title</th>
                                    <th className="px-6 py-3.5">Source</th>
                                    <th className="px-6 py-3.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="block divide-y divide-slate-100 px-3 py-4 text-slate-800 md:table-row-group md:p-0">
                                {filteredVideos.map((video, index) => (
                                    <tr
                                        key={video.id}
                                        className="group mb-4 block rounded-2xl border border-slate-200/80 bg-white transition-colors hover:bg-slate-50/80 md:mb-0 md:table-row md:rounded-none md:border-0 md:bg-transparent"
                                    >
                                        <td className="block border-b border-slate-100 px-3 py-4 text-center md:table-cell md:border-b-0 md:px-4 md:py-4">
                                            <span className="mr-3 text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">S No</span>
                                            <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg bg-slate-100 px-2 text-xs font-bold text-slate-600">
                                                {index + 1}
                                            </span>
                                        </td>
                                        <td className="block border-b border-slate-100 px-3 py-4 md:table-cell md:border-b-0 md:px-6 md:py-4">
                                            <div className="flex w-full items-center justify-between md:block">
                                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">Preview</span>
                                                <div className="relative h-16 w-28 overflow-hidden rounded-xl border border-slate-200/90 bg-slate-100 shadow-sm transition-shadow group-hover:shadow">
                                                    {video.thumbnail ? (
                                                        <img src={resolveMediaUrl(video.thumbnail)} alt={video.title} className="h-full w-full object-cover" />
                                                    ) : video.type === "youtube" ? (
                                                        <img
                                                            src={`https://img.youtube.com/vi/${getYoutubeId(video.videoId)}/hqdefault.jpg`}
                                                            alt={video.title}
                                                            className="h-full w-full object-cover"
                                                        />
                                                    ) : (
                                                        <div className="flex h-full w-full items-center justify-center bg-slate-100">
                                                            <FiVideo className="text-slate-400" size={18} />
                                                        </div>
                                                    )}
                                                    <div className="absolute inset-0 flex items-center justify-center bg-slate-950/30">
                                                        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/25 text-white backdrop-blur-sm">
                                                            <FiPlay size={12} className="ml-0.5" />
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="block border-b border-slate-100 px-3 py-4 md:table-cell md:border-b-0 md:px-6 md:py-4">
                                            <div className="flex w-full items-center justify-between md:block">
                                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">Title</span>
                                                <p className="text-right text-sm font-bold text-slate-900 md:text-left">
                                                    {video.title || "Untitled Video"}
                                                </p>
                                            </div>
                                        </td>
                                        <td className="block border-b border-slate-100 px-3 py-4 md:table-cell md:border-b-0 md:px-6 md:py-4">
                                            <div className="flex w-full items-center justify-between md:block">
                                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">Source</span>
                                                <div className="flex flex-col items-end gap-1 md:items-start">
                                                    <span
                                                        className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                                            video.type === "youtube"
                                                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                                                : "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                        }`}
                                                    >
                                                        {video.type === "youtube" ? "YouTube" : "Uploaded"}
                                                    </span>
                                                    <span className="max-w-[180px] truncate text-right text-xs font-medium text-slate-500 md:text-left">
                                                        {video.type === "youtube" ? video.videoId : "Uploaded Video File"}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="block px-3 py-4 text-right md:table-cell md:px-6 md:py-4">
                                            <div className="flex w-full items-center justify-between md:block">
                                                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400 md:hidden">Actions</span>
                                                <div className="flex items-center justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleOpenModal(video)}
                                                        className="rounded-xl border border-slate-200 bg-white p-2 text-slate-700 transition-colors hover:bg-slate-100"
                                                        title="Edit"
                                                    >
                                                        <FiEdit2 size={15} />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDelete(video.id)}
                                                        className="rounded-xl border border-rose-200 bg-rose-50/70 p-2 text-rose-600 transition-colors hover:bg-rose-100"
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
                        {filteredVideos.length === 0 && (
                            <div className="py-16 text-center">
                                <FiVideo className="mx-auto mb-2.5 text-slate-300" size={30} />
                                <p className="text-sm font-bold text-slate-500">No videos found.</p>
                            </div>
                        )}
                    </div>
                </div>
            ) : filteredVideos.length === 0 ? (
                <div className="rounded-2xl border border-slate-200/90 bg-white py-16 text-center shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                    <FiVideo className="mx-auto mb-2.5 text-slate-300" size={30} />
                    <p className="text-sm font-bold text-slate-500">No videos found.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredVideos.map((video, index) => (
                        <article
                            key={video.id}
                            className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_14px_28px_-10px_rgba(15,23,42,0.14)]"
                        >
                            <div className="relative h-44 overflow-hidden bg-slate-100">
                                {video.thumbnail ? (
                                    <img
                                        src={resolveMediaUrl(video.thumbnail)}
                                        alt={video.title}
                                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                ) : video.type === "youtube" ? (
                                    <img
                                        src={`https://img.youtube.com/vi/${getYoutubeId(video.videoId)}/hqdefault.jpg`}
                                        alt={video.title}
                                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                ) : (
                                    <div className="flex h-full w-full items-center justify-center bg-slate-100 text-slate-400">
                                        <FiVideo size={34} />
                                    </div>
                                )}
                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-slate-950/35" />
                                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                                    <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-white/20 text-white shadow-lg backdrop-blur-md">
                                        <FiPlay size={18} className="ml-0.5" />
                                    </span>
                                </div>
                                <span className="absolute left-3 top-3 rounded-lg bg-white/95 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-800 shadow-sm backdrop-blur-sm">
                                    #{index + 1}
                                </span>
                                <span
                                    className={`absolute right-3 top-3 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shadow-sm backdrop-blur-sm ${
                                        video.type === "youtube"
                                            ? "border-rose-200/80 bg-rose-500/90 text-white"
                                            : "border-emerald-200/80 bg-emerald-600/90 text-white"
                                    }`}
                                >
                                    {video.type === "youtube" ? "YouTube" : "Uploaded"}
                                </span>
                                <div className="absolute inset-x-3.5 bottom-3">
                                    <h3 className="truncate text-base font-bold text-white drop-shadow-sm">
                                        {video.title || "Untitled Video"}
                                    </h3>
                                </div>
                            </div>
                            <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
                                <div className="rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5">
                                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                        {video.type === "youtube" ? "YouTube Video ID" : "Media Source"}
                                    </p>
                                    <p className="mt-0.5 truncate text-xs font-semibold text-slate-700">
                                        {video.type === "youtube" ? video.videoId : "Uploaded Video File"}
                                    </p>
                                </div>
                                <div className="flex gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleOpenModal(video)}
                                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-100"
                                    >
                                        <FiEdit2 size={13} /> Edit
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => handleDelete(video.id)}
                                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 py-2 text-xs font-bold text-rose-600 transition-colors hover:bg-rose-100"
                                    >
                                        <FiTrash2 size={13} /> Delete
                                    </button>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
            )}

            {/* Modal - Perfectly Centered */}
            {isModalOpen && (
                createPortal(
                <div className="fixed inset-0 z-[1000] flex h-screen w-screen items-center justify-center bg-slate-900/80 px-4 backdrop-blur-md animate-in fade-in duration-300">
                    <div
                        className="bg-white w-full max-w-lg rounded-[2rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300 max-h-[90vh] overflow-y-auto hide-scrollbar"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <header className="p-6 sm:p-7 border-b border-white/10 flex items-center justify-between text-white sticky top-0 z-10" style={{ background: 'var(--admin-sidebar-bg, linear-gradient(168deg, #0C3F2E 0%, #07271D 52%, #041611 100%))' }}>
                            <div className="flex items-center gap-4">
                                <div className="w-11 h-11 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center text-white shadow-inner">
                                    <FiVideo size={22} />
                                </div>
                                <div>
                                    <h3 className="font-black text-white text-lg sm:text-xl uppercase tracking-tight leading-none">
                                        {isEditing ? "Modify Creation" : "New Showcase Video"}
                                    </h3>
                                    <p className="text-[10px] text-white/75 font-bold uppercase tracking-widest mt-1.5 leading-none">Media Studio</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="p-2.5 border border-white/25 bg-white/10 rounded-xl transition-all text-white/85 hover:bg-white/20 hover:text-white"
                            >
                                <FiX size={18} />
                            </button>
                        </header>

                        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-6">
                            <div className="space-y-5">
                                {/* Title Input */}
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Video Title *</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all text-slate-800 font-semibold text-sm"
                                        placeholder="e.g. Signature Chef Special Showcase"
                                        value={currentVideo.title}
                                        onChange={(e) => setCurrentVideo({ ...currentVideo, title: e.target.value })}
                                    />
                                </div>

                                {/* Thumbnail Upload */}
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Cover Thumbnail (Optional)</label>
                                    <div className="relative group">
                                        <input
                                            type="file"
                                            accept="image/*"
                                            onChange={handleThumbnailUpload}
                                            className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                        />
                                        <div className={`p-4 rounded-2xl border-2 border-dashed transition-all flex items-center gap-4 ${currentVideo.thumbnail ? 'border-[#0A4731]/40 bg-emerald-50/40' : 'border-slate-200 bg-slate-50/70 group-hover:border-[#0A4731]/50'}`}>
                                            <div className="w-16 h-16 rounded-xl overflow-hidden bg-white shadow-sm flex-shrink-0 border border-slate-200">
                                                {currentVideo.thumbnail ? (
                                                    <img src={resolveMediaUrl(currentVideo.thumbnail)} className="w-full h-full object-cover" alt="Preview" />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-slate-400">
                                                        <FiUploadCloud size={24} />
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex-1">
                                                <p className="text-xs font-bold text-slate-800">{currentVideo.thumbnail ? "Replace Thumbnail" : "Upload Custom Cover"}</p>
                                                <p className="text-[10px] text-slate-400 font-semibold uppercase mt-1">PNG • JPG • WEBP (MAX 2MB)</p>
                                            </div>
                                            {thumbUploading && <div className="w-5 h-5 border-2 border-[#0A4731] border-t-transparent rounded-full animate-spin"></div>}
                                        </div>
                                    </div>
                                </div>

                                {/* Source Toggle */}
                                <div className="space-y-2">
                                    <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Video Source</label>
                                    <div className="grid grid-cols-2 gap-2 p-1.5 bg-slate-100 rounded-xl border border-slate-200/80">
                                        <button
                                            type="button"
                                            onClick={() => setCurrentVideo({ ...currentVideo, type: 'youtube', videoId: isEditing && currentVideo.type === 'youtube' ? currentVideo.videoId : '' })}
                                            className={`py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${currentVideo.type === 'youtube' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                                        >
                                            YouTube
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setCurrentVideo({ ...currentVideo, type: 'custom', videoId: isEditing && currentVideo.type === 'custom' ? currentVideo.videoId : '' })}
                                            className={`py-2.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${currentVideo.type === 'custom' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
                                        >
                                            Upload File
                                        </button>
                                    </div>
                                </div>

                                {/* Dynamic Input Based on Type */}
                                {currentVideo.type === 'youtube' ? (
                                    <div className="space-y-2 animate-in slide-in-from-top-2 duration-300">
                                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">YouTube Video ID</label>
                                        <div className="relative">
                                            <input
                                                type="text"
                                                required
                                                className="w-full px-4 py-3.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-[#0A4731] focus:ring-2 focus:ring-[#0A4731]/15 transition-all text-slate-800 font-semibold text-sm"
                                                placeholder="e.g. tgbNymZ7vqY"
                                                value={currentVideo.videoId}
                                                onChange={(e) => setCurrentVideo({ ...currentVideo, videoId: e.target.value })}
                                            />
                                            {currentVideo.videoId && !currentVideo.thumbnail && (
                                                <div className="mt-3 p-3 bg-emerald-50/70 rounded-xl border border-emerald-200/70 flex items-center gap-3">
                                                    <img src={`https://img.youtube.com/vi/${getYoutubeId(currentVideo.videoId)}/maxresdefault.jpg`} className="w-16 h-10 object-cover rounded-lg" onError={(e) => e.target.src = 'https://via.placeholder.com/160x90?text=Wait...'} />
                                                    <p className="text-[11px] text-[#0A4731] font-semibold leading-relaxed">Preview detected. We&apos;ll use the YouTube cover unless you upload a custom one.</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-4 animate-in slide-in-from-top-2 duration-300">
                                        <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider ml-1">Video File</label>
                                        <div className={`relative border-2 border-dashed rounded-2xl p-7 transition-all group ${currentVideo.videoId && currentVideo.type === 'custom' ? 'border-[#0A4731]/50 bg-emerald-50/40' : 'border-slate-200 hover:border-[#0A4731]/50 bg-slate-50/60'}`}>
                                            <input
                                                type="file"
                                                accept="video/*"
                                                onChange={handleFileUpload}
                                                className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                            />
                                            <div className="flex flex-col items-center justify-center text-center space-y-3">
                                                <div className={`w-14 h-14 rounded-full flex items-center justify-center transition-transform group-hover:scale-105 ${currentVideo.videoId && currentVideo.type === 'custom' ? 'bg-[#0A4731] text-white shadow-lg shadow-emerald-900/20' : 'bg-white text-slate-400 shadow-sm border border-slate-200'}`}>
                                                    {uploading ? <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div> : <FiUploadCloud size={26} />}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold text-slate-800">{currentVideo.videoId && currentVideo.type === 'custom' ? 'Change Selection' : 'Choose Video File'}</p>
                                                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mt-1">MP4 / MOV / WEBM (MAX 50MB)</p>
                                                </div>
                                            </div>
                                        </div>
                                        {currentVideo.videoId && currentVideo.type === 'custom' && (
                                            <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200/80 flex items-center gap-3">
                                                <div className="w-9 h-9 bg-[#0A4731] rounded-lg flex items-center justify-center text-white">
                                                    <FiPlay size={14} />
                                                </div>
                                                <div className="flex-1">
                                                    <p className="text-xs font-bold text-[#0A4731]">Video Encoded Successfully</p>
                                                    <p className="text-[10px] text-emerald-700/80 font-semibold uppercase">Ready for distribution</p>
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <footer className="-mx-6 sm:-mx-8 -mb-6 sm:-mb-8 sticky bottom-0 border-t border-white/10 px-6 sm:px-8 py-4" style={{ background: 'var(--admin-sidebar-bg, linear-gradient(168deg, #0C3F2E 0%, #07271D 52%, #041611 100%))' }}>
                                <button
                                    type="submit"
                                    disabled={uploading || thumbUploading || !currentVideo.videoId}
                                    className={`w-full py-3.5 rounded-xl font-black text-xs sm:text-sm uppercase tracking-[0.2em] transition-all active:scale-[0.98] ${uploading || thumbUploading || !currentVideo.videoId ? 'bg-white/15 text-white/50 cursor-not-allowed' : 'bg-white text-[#0A4731] hover:bg-emerald-50 shadow-lg'}`}
                                >
                                    {uploading || thumbUploading ? "Processing Media..." : isEditing ? "Save Refinements" : "Launch Showcase"}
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

export default VideoManagement;
