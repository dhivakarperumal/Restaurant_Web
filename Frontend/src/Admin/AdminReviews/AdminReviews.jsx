import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Filter,
  IdCard,
  Image as ImageIcon,
  ImagePlus,
  LayoutGrid,
  List,
  MessageSquare,
  Package,
  Pencil,
  Plus,
  Search,
  Star,
  ThumbsUp,
  Trash2,
  TrendingUp,
  UploadCloud,
  User,
  X,
} from "lucide-react";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";
import toast from "react-hot-toast";

const generateUuid = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).substring(2, 10)}`;
};

const formatDate = (dateString) => {
  if (!dateString) return "-";
  try {
    const d = new Date(dateString);
    return new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(d);
  } catch (e) {
    return dateString;
  }
};

const getCatalogKey = (item) => {
  if (!item) return "";

  const type = item.type || "product";
  const id = item.id ?? item.product_id ?? item.gift_box_id ?? item.product_code ?? item.code ?? "";
  return `${type}:${String(id)}`;
};

const getCatalogLabel = (item) => {
  if (!item) return "Select food";

  const type = item.type || "product";
  const typeName = type === "food" ? "Food" : type === "album" ? "Album" : type === "giftbox" ? "Gift Box" : "Product";
  const name = item.product_name || item.name || item.productName || "Untitled item";
  const code = item.product_code || item.product_id || item.gift_box_id || item.code || item.productCode || "";

  if (type === "food") return code ? `${name} (${code})` : name;
  return `${name} (${typeName}${code ? ` - ${code}` : ""})`;
};

const getCatalogImage = (item) => {
  if (!item) return "";

  return (
    item.product_image ||
    item.image ||
    item.thumbnail_image ||
    item.product_images?.[0] ||
    item.images?.[0] ||
    item.frame_data?.frame_image ||
    ""
  );
};

const AdminReviews = () => {
  const { user, userProfile } = useAuth();
  const currentUserId =
    userProfile?.user_id ||
    userProfile?.id ||
    user?.user_id ||
    user?.id ||
    user?.username ||
    user?.name ||
    "Admin";

  // ==========================================
  // DATA STATE
  // ==========================================
  const [reviewsList, setReviewsList] = useState([]);
  const [productsList, setProductsList] = useState([]);
  const [selectedProductId, setSelectedProductId] = useState("all");
  const [stats, setStats] = useState({
    total_reviews: 0,
    avg_rating: 0,
    five_star_count: 0,
    photo_reviews_count: 0,
    published_count: 0,
  });
  const [loading, setLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState("");

  // Filters & Search
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRating, setFilterRating] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [viewMode, setViewMode] = useState("table");

  // Modal State (Add / Edit)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReview, setEditingReview] = useState(null);
  const [viewingReview, setViewingReview] = useState(null);
  const [viewingPhotoModal, setViewingPhotoModal] = useState(null);

  // Form State
  const [formUuid, setFormUuid] = useState(generateUuid);
  const [formReviewId, setFormReviewId] = useState("REV001");
  const [formProduct, setFormProduct] = useState(null);
  const [formReviewerName, setFormReviewerName] = useState("");
  const [formReviewerEmail, setFormReviewerEmail] = useState("");
  const [formRating, setFormRating] = useState(5);
  const [formHoverRating, setFormHoverRating] = useState(0);
  const [formTitle, setFormTitle] = useState("");
  const [formComment, setFormComment] = useState("");
  const [formPhoto, setFormPhoto] = useState(null); // { file, preview, url }
  const [formStatus, setFormStatus] = useState("Published");
  const [formCreatedBy, setFormCreatedBy] = useState(currentUserId);
  const [formUpdatedBy, setFormUpdatedBy] = useState(currentUserId);
  const [formCreatedAt, setFormCreatedAt] = useState(new Date().toISOString());
  const [formUpdatedAt, setFormUpdatedAt] = useState(new Date().toISOString());

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  // ==========================================
  // FETCH FOODS, USERS, REVIEWS & STATS
  // ==========================================
  const fetchProducts = async () => {
    try {
      const response = await api.get("/foods");
      const foods = Array.isArray(response.data?.data) ? response.data.data : [];
      setProductsList(foods.map((item) => ({
        ...item,
        type: "food",
        product_name: item.food_name || item.name,
        product_code: item.food_id || item.id,
        product_id: item.food_id || item.id,
        product_image: item.food_images?.[0] || item.image || "",
        id: item.id || item.food_id,
      })));
    } catch (err) {
      console.warn("Could not fetch foods for reviews:", err);
      setProductsList([]);
    }
  };

  const fetchReviewsAndStats = useCallback(async () => {
    try {
      setLoading(true);
      setReviewsError("");
      const url =
        selectedProductId === "all"
          ? "/reviews"
          : `/reviews?product_id=${selectedProductId}`;

      const [reviewsRes, statsRes] = await Promise.all([
        api.get(url),
        api.get("/reviews/stats"),
      ]);

      setReviewsList(Array.isArray(reviewsRes.data?.data) ? reviewsRes.data.data : []);
      if (statsRes.data?.data) {
        setStats(statsRes.data.data);
      }
    } catch (err) {
      console.error("Failed to load reviews:", err);
      setReviewsError(err.response?.data?.message || "Reviews could not be loaded. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [selectedProductId]);

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    fetchReviewsAndStats();
  }, [fetchReviewsAndStats]);

  // ==========================================
  // OPEN CREATE / EDIT MODAL
  // ==========================================
  const handleOpenCreateModal = async (defaultProd = null) => {
    setEditingReview(null);
    setFormUuid(generateUuid());

    // Fetch next review ID
    try {
      const idRes = await api.get("/reviews/next-id");
      if (idRes.data?.data) {
        setFormReviewId(idRes.data.data);
      }
    } catch (e) {
      setFormReviewId("REV001");
    }

    // Set product
    if (defaultProd) {
      setFormProduct(defaultProd);
    } else if (selectedProductId !== "all") {
      const p = productsList.find(
        (item) => String(item.id) === String(selectedProductId) || item.product_id === selectedProductId
      );
      setFormProduct(p || productsList[0] || null);
    } else {
      setFormProduct(productsList[0] || null);
    }

    setFormReviewerName("");
    setFormReviewerEmail("");
    setFormRating(5);
    setFormTitle("");
    setFormComment("");
    setFormPhoto(null);
    setFormStatus("Published");
    setFormCreatedBy(currentUserId);
    setFormUpdatedBy(currentUserId);
    setFormCreatedAt(new Date().toISOString());
    setFormUpdatedAt(new Date().toISOString());

    setIsModalOpen(true);
  };

  const handleOpenEditModal = (review) => {
    setEditingReview(review);
    setFormUuid(review.uuid || generateUuid());
    setFormReviewId(review.review_id || "");

    const matchedProd = productsList.find(
      (p) =>
        String(p.id) === String(review.product_id) ||
        p.product_code === review.product_code ||
        p.product_id === review.product_code ||
        p.gift_box_id === review.product_code ||
        getCatalogKey(p) === `${review.product_type || "product"}:${review.product_id}`
    );

    setFormProduct(
      matchedProd || {
        id: review.product_id,
        product_id: review.product_code,
        product_code: review.product_code,
        product_name: review.product_name,
        image: review.product_image,
        type: review.product_type || "product",
      }
    );

    setFormReviewerName(review.reviewer_name || "");
    setFormReviewerEmail(review.reviewer_email || "");
    setFormRating(review.rating || 5);
    setFormTitle(review.title || "");
    setFormComment(review.comment || "");

    if (review.review_photo) {
      setFormPhoto({
        file: null,
        preview: review.review_photo,
        url: review.review_photo,
      });
    } else {
      setFormPhoto(null);
    }

    setFormStatus(review.status || "Published");
    setFormCreatedBy(review.created_by || currentUserId);
    setFormUpdatedBy(currentUserId);
    setFormCreatedAt(review.created_at || new Date().toISOString());
    setFormUpdatedAt(new Date().toISOString());

    setIsModalOpen(true);
  };

  // ==========================================
  // PHOTO UPLOAD (STORED IN 'review' FOLDER)
  // ==========================================
  const handlePhotoUpload = async (file) => {
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Please upload an image file (JPG, PNG, WEBP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Review photos must be 5 MB or smaller.");
      return;
    }

    const preview = URL.createObjectURL(file);
    if (formPhoto?.preview?.startsWith("blob:")) URL.revokeObjectURL(formPhoto.preview);
    setFormPhoto({
      file,
      preview,
      url: "",
    });
    setIsUploadingPhoto(true);

    // Upload to server under separate folder 'review'
    const formData = new FormData();
    formData.append("folder", "review");
    formData.append("file", file);

    setIsUploadingPhoto(true);
    try {
      const response = await api.post("/upload", formData);
      const serverUrl = response?.data?.url || response?.data?.urls?.[0] || "";
      if (!serverUrl) throw new Error("Photo upload returned no image URL.");
      setFormPhoto((prev) => ({
        ...prev,
        url: serverUrl,
      }));
      toast.success("Review photo uploaded.");
    } catch (err) {
      console.error("Review photo upload error:", err);
      setFormPhoto((prev) => prev?.preview === preview ? { ...prev, url: "" } : prev);
      toast.error(err.response?.data?.message || err.message || "Photo upload failed. Please retry or remove the photo.");
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const removePhoto = () => {
    if (formPhoto?.preview?.startsWith("blob:")) {
      URL.revokeObjectURL(formPhoto.preview);
    }
    setFormPhoto(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // ==========================================
  // SUBMIT REVIEW (SAVE OR UPDATE)
  // ==========================================
  const handleSubmitReview = async (e) => {
    e.preventDefault();

    if (!formProduct) {
      toast.error("Please select a product for this review.");
      return;
    }

    if (!formReviewerName.trim()) {
      toast.error("Please enter the reviewer name.");
      return;
    }

    if (!formComment.trim()) {
      toast.error("Please enter the review comment.");
      return;
    }
    if (isUploadingPhoto) {
      toast.error("Wait for the review photo upload to finish.");
      return;
    }
    if (formPhoto && !formPhoto.url) {
      toast.error("The review photo was not uploaded. Please retry or remove it.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        uuid: formUuid,
        review_id: formReviewId,
        product_id: formProduct.id || null,
        product_code: formProduct.product_code || formProduct.product_id || formProduct.gift_box_id || formProduct.code || "IQF",
        product_name: formProduct.product_name || formProduct.name || "",
        product_image: getCatalogImage(formProduct),
        product_type: formProduct.type || "product",
        reviewer_name: formReviewerName.trim(),
        reviewer_email: formReviewerEmail.trim() || null,
        rating: Number(formRating),
        title: formTitle.trim() || null,
        comment: formComment.trim(),
        review_photo: formPhoto?.url || null,
        status: formStatus,
        created_by: formCreatedBy || currentUserId,
        updated_by: formUpdatedBy || currentUserId,
        created_at: formCreatedAt,
        updated_at: new Date().toISOString(),
      };

      let response;
      if (editingReview) {
        response = await api.put(`/reviews/${editingReview.id}`, payload);
      } else {
        response = await api.post("/reviews", payload);
      }

      if (response.data?.success) {
        toast.success(
          editingReview
            ? `Review ${formReviewId} updated successfully!`
            : `Review ${formReviewId} added successfully!`
        );
        setIsModalOpen(false);
        fetchReviewsAndStats();
      } else {
        toast.error(response.data?.message || "Failed to save review.");
      }
    } catch (err) {
      console.error("Save review error:", err);
      toast.error(err.response?.data?.message || "Failed to save review.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteReview = async (id, reviewId) => {
    if (!window.confirm(`Are you sure you want to delete review "${reviewId}"?`)) return;

    try {
      await api.delete(`/reviews/${id}`);
      toast.success("Review deleted successfully");
      fetchReviewsAndStats();
    } catch (err) {
      console.error("Delete review error:", err);
      toast.error("Failed to delete review");
    }
  };

  const copyToClipboard = (text, label = "User ID") => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard!`);
  };

  // Filtered reviews calculation
  const normalizedSearchTerm = searchTerm.trim().toLowerCase();
  const hasActiveFilters = Boolean(normalizedSearchTerm)
    || selectedProductId !== "all"
    || filterRating !== "all"
    || filterStatus !== "all";
  const filteredReviews = reviewsList.filter((r) => {
    const matchesSearch =
      String(r.reviewer_name || "").toLowerCase().includes(normalizedSearchTerm) ||
      String(r.product_name || "").toLowerCase().includes(normalizedSearchTerm) ||
      String(r.product_code || "").toLowerCase().includes(normalizedSearchTerm) ||
      String(r.comment || "").toLowerCase().includes(normalizedSearchTerm) ||
      String(r.created_by || "").toLowerCase().includes(normalizedSearchTerm) ||
      String(r.review_id || "").toLowerCase().includes(normalizedSearchTerm);

    const matchesRating =
      filterRating === "all" || String(r.rating) === String(filterRating);

    const matchesStatus =
      filterStatus === "all" || r.status === filterStatus;

    return matchesSearch && matchesRating && matchesStatus;
  });

  // Top Stats Cards Configuration
  const statCardsData = [
    { title: "Total Reviews", value: String(stats.total_reviews), inc: "18.6%", sub: "from last month", icon: MessageSquare, accent: "#f97316", iconBg: "bg-orange-500" },
    { title: "Average Rating", value: `${stats.avg_rating || "0.0"} / 5.0`, inc: "22.4%", sub: "positive score", icon: Star, accent: "#10b981", iconBg: "bg-emerald-500" },
    { title: "5 Star Reviews", value: String(stats.five_star_count), inc: stats.total_reviews > 0 ? `${Math.round((stats.five_star_count / stats.total_reviews) * 100)}%` : "0%", sub: "of total reviews", icon: ThumbsUp, accent: "#3b82f6", iconBg: "bg-blue-500" },
    { title: "Photo Reviews", value: String(stats.photo_reviews_count), inc: "10.7%", sub: "with customer photos", icon: Camera, accent: "#ec4899", iconBg: "bg-pink-500" },
    { title: "Published Reviews", value: String(stats.published_count), inc: "12.5%", sub: "live in storefront", icon: CheckCircle2, accent: "#8b5cf6", iconBg: "bg-violet-500" },
  ];

  return (
    <div className="min-h-screen bg-[#f3f4f6] p-3 md:p-2 text-gray-800 font-sans">
      <div className="mx-auto max-w-[1540px]">
     

        {/* ================= TOP STATS CARDS (DASHBOARD DESIGN WITH BOTTOM WAVES) ================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mb-6">
          {statCardsData.map(({ title, value, icon: Icon, accent, iconBg, sub, inc }) => (
            <article key={title} className="relative flex min-h-[194px] min-w-0 flex-col justify-between overflow-hidden rounded-[20px] border border-slate-200/90 bg-white p-5 shadow-[0_4px_16px_-5px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_10px_22px_-7px_rgba(15,23,42,0.12)] sm:p-6" style={{ background: `linear-gradient(135deg, #ffffff 48%, ${accent}12 100%)` }}>
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 pt-1">
                  <h3 className="truncate text-[12px] font-bold uppercase tracking-[0.08em] text-slate-500">{title}</h3>
                  <div className="mt-4 truncate text-[30px] font-black leading-none tracking-tight text-slate-900">{value}</div>
                </div>
                <span className={`flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-[18px] text-white shadow-[0_5px_12px_-4px_rgba(15,23,42,0.25)] ${iconBg}`}><Icon size={27} strokeWidth={2.2} /></span>
              </div>
              <div className="relative z-10 mt-5 flex items-center gap-2 border-t border-slate-100/90 pt-3.5 text-xs">
                <span className="inline-flex shrink-0 items-center rounded-full border border-emerald-200/80 bg-emerald-50/90 px-2 py-0.5 text-[11px] font-bold text-emerald-600">↑ {inc}</span>
                <span className="truncate font-medium text-slate-500">{sub}</span>
                <span className="ml-auto h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: accent }} />
              </div>
              <span aria-hidden="true" className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-20 blur-2xl" style={{ backgroundColor: accent }} />
            </article>
          ))}
        </div>

       

        {/* ================= STEP 2: REVIEWS TABLE & FILTER SECTION ================= */}
        <div className="rounded-[22px] border border-[#e7e0d8] bg-white p-4 shadow-sm md:p-5">
          {/* SEARCH AND FILTER BAR */}
          <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex w-full items-center lg:max-w-md lg:flex-1">
              {/* SEARCH */}
              <div className="relative w-full">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a7a7a]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search reviews by name, text, user ID or product..."
                  className="h-11 w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] pl-10 pr-3 text-xs text-[#2d2d2d] outline-none placeholder:text-[#8a8a8a] focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                />
              </div>

            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <div className="relative">
                <select
                  value={selectedProductId}
                  onChange={(event) => setSelectedProductId(event.target.value)}
                  aria-label="Filter reviews by food"
                  className="h-11 max-w-56 appearance-none rounded-xl border border-[#dfe2e5] bg-[#faf9f8] pl-3 pr-8 text-xs font-medium text-[#2d2d2d] outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                >
                  <option value="all">All Foods</option>
                  {productsList.map((product) => (
                    <option key={getCatalogKey(product)} value={String(product.id)}>
                      {getCatalogLabel(product)}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#777]" />
              </div>
              {/* RATING FILTER */}
              <div className="relative">
                <select
                  value={filterRating}
                  onChange={(e) => setFilterRating(e.target.value)}
                  className="h-11 appearance-none rounded-xl border border-[#dfe2e5] bg-[#faf9f8] pl-3 pr-8 text-xs font-medium text-[#2d2d2d] outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                >
                  <option value="all">All Ratings</option>
                  <option value="5">5 Stars ★★★★★</option>
                  <option value="4">4 Stars ★★★★</option>
                  <option value="3">3 Stars ★★★</option>
                  <option value="2">2 Stars ★★</option>
                  <option value="1">1 Star ★</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#777]" />
              </div>

              {/* STATUS FILTER */}
              <div className="relative">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="h-11 appearance-none rounded-xl border border-[#dfe2e5] bg-[#faf9f8] pl-3 pr-8 text-xs font-medium text-[#2d2d2d] outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                >
                  <option value="all">All Status</option>
                  <option value="Published">Published</option>
                  <option value="Pending">Pending</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#777]" />
              </div>

              <div className="flex overflow-hidden rounded-xl border border-[#dfe2e5] bg-[#faf9f8]">
                <button type="button" onClick={() => setViewMode("table")} title="Table view" aria-pressed={viewMode === "table"} className={`flex h-11 w-11 items-center justify-center border-r border-[#dfe2e5] ${viewMode === "table" ? "bg-[#FF5A00] text-white" : "text-[#666] transition hover:bg-orange-50 hover:text-[#FF5A00]"}`}><List className="h-4 w-4" /></button>
                <button type="button" onClick={() => setViewMode("card")} title="Card view" aria-pressed={viewMode === "card"} className={`flex h-11 w-11 items-center justify-center ${viewMode === "card" ? "bg-[#FF5A00] text-white" : "text-[#666] transition hover:bg-orange-50 hover:text-[#FF5A00]"}`}><LayoutGrid className="h-4 w-4" /></button>
              </div>

              <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleOpenCreateModal()}
              className="inline-flex items-center gap-2 rounded-md bg-[#FF5A00] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_6px_14px_rgba(255,90,0,0.18)] transition hover:bg-[#E94B00]"
            >
              <Plus className="h-6 w-6" />
              Add Review
            </button>
          </div>
            </div>
          </div>

          {/* REVIEWS TABLE */}
          {reviewsError ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800">
              <p>{reviewsError}</p>
              <button type="button" onClick={fetchReviewsAndStats} className="mt-3 font-semibold underline">Retry</button>
            </div>
          ) : loading ? (
            <div className="py-16 text-center text-sm text-[#777]">
              Loading product reviews...
            </div>
          ) : filteredReviews.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[#e6ddd1] bg-[#faf9f8] py-16 text-center">
              <div className="mb-3 text-5xl">💬</div>
              <h3 className="text-base font-bold text-[#333]">No Reviews Found</h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-[#888]">
                {hasActiveFilters
                  ? "No reviews match the selected filters. Adjust or clear the filters to see more reviews."
                  : "No product reviews exist yet. Click 'Add Review' to post customer feedback."}
              </p>
              {hasActiveFilters ? (
                <button type="button" onClick={() => { setSearchTerm(""); setSelectedProductId("all"); setFilterRating("all"); setFilterStatus("all"); }} className="mt-5 rounded-xl border border-[#dfe2e5] bg-white px-5 py-2.5 text-xs font-bold text-[#34443b] hover:bg-[#faf9f8]">
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleOpenCreateModal()}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FF5A00] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#E94B00]"
                >
                  <Plus className="h-4 w-4" />
                  Add Review
                </button>
              )}
            </div>
          ) : viewMode === "card" ? (
            <div className="grid gap-4 p-1 sm:grid-cols-2 xl:grid-cols-3">
              {filteredReviews.map((rev) => (
                <article key={rev.id} className="rounded-2xl border border-[#e7e0d8] bg-[#fffdfa] p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3"><div><p className="font-mono text-[10px] font-bold text-[#FF5A00]">{rev.review_id}</p><h3 className="mt-1 text-sm font-bold text-[#222]">{rev.product_name}</h3></div><span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${rev.status === "Published" ? "bg-[#eef5f1] text-[#2d7b5a]" : "bg-[#fff6e6] text-[#b87840]"}`}>{rev.status}</span></div>
                  <div className="mt-4 flex items-center gap-2"><div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF5A00] text-xs font-bold text-white">{(rev.reviewer_name?.[0] || "U").toUpperCase()}</div><div><p className="text-xs font-bold text-[#333]">{rev.reviewer_name}</p><div className="flex items-center">{[1, 2, 3, 4, 5].map((star) => <Star key={star} className={`h-3 w-3 ${star <= rev.rating ? "fill-amber-400 text-amber-400" : "text-gray-300"}`} />)}</div></div></div>
                  <p className="mt-4 line-clamp-3 text-xs leading-5 text-[#555]">{rev.comment}</p>
                  <div className="mt-4 flex items-center justify-end gap-2 border-t border-[#f0ebe6] pt-3"><button type="button" onClick={() => handleOpenEditModal(rev)} className="rounded-lg border border-orange-200 bg-white p-2 text-[#FF5A00] transition hover:bg-orange-50" title="Edit review"><Pencil className="h-3.5 w-3.5" /></button><button type="button" onClick={() => setViewingReview(rev)} className="rounded-lg border border-orange-200 bg-white p-2 text-[#FF5A00] transition hover:bg-orange-50" title="View details"><Eye className="h-3.5 w-3.5" /></button><button type="button" onClick={() => handleDeleteReview(rev.id, rev.review_id)} className="rounded-lg border border-[#f3d7d7] bg-[#fff8f8] p-2 text-[#d04d4d]" title="Delete review"><Trash2 className="h-3.5 w-3.5" /></button></div>
                </article>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#e8e4df]">
              <table className="min-w-full border-separate border-spacing-0">
                <thead className="bg-orange-50 text-orange-700 border-b border-orange-100">
                  <tr className="text-left text-xs font-bold capitalize tracking-wider">
                    <th className="rounded-tl-md px-4 py-4">S.No</th>
                    <th className="px-4 py-4">ID & Product</th>
                    <th className="px-4 py-4">Reviewer</th>
                    <th className="px-4 py-4">Rating</th>
                    <th className="px-4 py-4">Review Comment</th>
                    <th className="px-4 py-4">Customer Photo</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="rounded-tr-md px-4 py-4">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filteredReviews.map((rev, index) => {
                    return (
                      <tr
                        key={rev.id}
                        className="border-t border-[#f0ebe6] transition hover:bg-[#fffdfa]"
                      >
                        <td className="px-4 py-4 align-middle text-[#777]">{index + 1}</td>

                        {/* ID & PRODUCT */}
                        <td className="px-4 py-4 align-middle">
                          <div className="flex items-center gap-3">
                            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#e8dfd2] bg-white p-0.5 shadow-xs">
                              {rev.product_image ? (
                                <img
                                  src={rev.product_image}
                                  alt={rev.product_name}
                                  className="h-full w-full object-contain"
                                />
                              ) : (
                                <Package className="h-5 w-5 text-[#999]" />
                              )}
                            </div>
                            <div>
                              <span className="rounded bg-[#eef5f1] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#1a3c36]">
                                {rev.review_id}
                              </span>
                              <p className="mt-0.5 text-xs font-bold text-[#222]">
                                {rev.product_name}
                              </p>
                              <p className="font-mono text-[10px] text-[#777]">
                                {rev.product_code}
                              </p>
                            </div>
                          </div>
                        </td>

                        {/* REVIEWER */}
                        <td className="px-4 py-4 align-middle">
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FF5A00] text-xs font-bold text-white shadow-xs">
                              {(rev.reviewer_name?.[0] || "U").toUpperCase()}
                            </div>
                            <div>
                              <p className="text-xs font-bold text-[#222]">
                                {rev.reviewer_name}
                              </p>
                              {rev.reviewer_email && (
                                <p className="text-[10px] text-[#777]">
                                  {rev.reviewer_email}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* RATING */}
                        <td className="px-4 py-4 align-middle">
                          <div className="flex items-center gap-1">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <Star
                                key={star}
                                className={`h-3.5 w-3.5 ${
                                  star <= rev.rating
                                    ? "fill-amber-400 text-amber-400"
                                    : "text-gray-300"
                                }`}
                              />
                            ))}
                            <span className="ml-1 text-xs font-bold text-[#333]">
                              {rev.rating}.0
                            </span>
                          </div>
                        </td>

                        {/* COMMENT */}
                        <td className="px-4 py-4 align-middle max-w-xs">
                          {rev.title && (
                            <p className="text-xs font-bold text-[#1f1f1f]">
                              {rev.title}
                            </p>
                          )}
                          <p className="line-clamp-2 text-xs text-[#555]">
                            {rev.comment}
                          </p>
                        </td>

                        {/* CUSTOMER PHOTO */}
                        <td className="px-4 py-4 align-middle">
                          {rev.review_photo ? (
                            <button
                              type="button"
                              onClick={() => setViewingPhotoModal(rev.review_photo)}
                              className="group relative flex h-11 w-11 items-center justify-center overflow-hidden rounded-lg border border-[#e2dacd] shadow-xs"
                            >
                              <img
                                src={rev.review_photo}
                                alt="Customer review"
                                className="h-full w-full object-cover transition group-hover:scale-105"
                              />
                              <div className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 transition group-hover:opacity-100">
                                <Eye className="h-3.5 w-3.5 text-white" />
                              </div>
                            </button>
                          ) : (
                            <span className="text-[10px] text-[#aaa]">No photo</span>
                          )}
                        </td>

                        {/* STATUS */}
                        <td className="px-4 py-4 align-middle">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                              rev.status === "Published"
                                ? "bg-[#eaf7ee] text-[#2d7b5a]"
                                : "bg-[#fff6e6] text-[#b87840]"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                rev.status === "Published"
                                  ? "bg-[#2d7b5a]"
                                  : "bg-[#b87840]"
                              }`}
                            />
                            {rev.status}
                          </span>
                        </td>

                        {/* ACTIONS */}
                        <td className="px-4 py-4 align-middle">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(rev)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-orange-200 bg-white text-[#FF5A00] transition hover:bg-orange-50"
                              title="Edit review"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setViewingReview(rev)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-orange-200 bg-white text-[#FF5A00] transition hover:bg-orange-50"
                              title="View details"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteReview(rev.id, rev.review_id)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#f3d7d7] bg-[#fff8f8] text-[#d04d4d] transition hover:bg-[#fff0f0]"
                              title="Delete review"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ================= ADD / EDIT REVIEW MODAL ================= */}
        {isModalOpen && (
          <div className="admin-theme fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
            <section role="dialog" aria-modal="true" aria-labelledby="review-form-title" className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#e8dfd2] bg-white shadow-2xl">
              <header className="flex shrink-0 items-center justify-between gap-4 px-5 py-4 text-white md:px-6" style={{ background: "var(--admin-sidebar-bg)" }}>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                    <MessageSquare className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 id="review-form-title" className="text-lg font-bold text-white">
                      {editingReview
                        ? `Edit Review (${formReviewId})`
                        : "Add Customer Review & Rating"}
                    </h2>
                    <p className="text-xs text-white/70">
                      Review photos are stored in the dedicated 'review' uploads folder
                    </p>
                  </div>
                </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close dialog"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white/85 transition hover:bg-white/20 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
              </header>

              <div className="hide-scrollbar min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
              <form id="review-form" onSubmit={handleSubmitReview} className="space-y-4">
                {/* UNIQUE ID & PRODUCT SELECTOR */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#6b6b6b]">
                      Review Id
                    </label>
                    <input
                      type="email"
                      value={formReviewId}
                      readOnly
                      className="h-10 w-full rounded-xl border border-[#e8e1d9] bg-[#f8f7f5] px-3 font-mono text-xs font-bold text-[#1a3c36] outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#6b6b6b]">
                      Select Food <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={getCatalogKey(formProduct)}
                      onChange={(e) => {
                        const val = e.target.value;
                        const p = productsList.find((item) => getCatalogKey(item) === val);
                        setFormProduct(p || null);
                      }}
                      className="h-10 w-full rounded-xl border border-[#e8e1d9] bg-white px-3 text-xs text-[#222] shadow-xs outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                      required
                    >
                      {productsList.map((p) => (
                        <option key={getCatalogKey(p)} value={getCatalogKey(p)}>
                          {getCatalogLabel(p)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* REVIEWER NAME & EMAIL */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#6b6b6b]">
                      Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formReviewerName}
                      onChange={(e) => setFormReviewerName(e.target.value)}
                      placeholder="e.g. Priya Sundaram"
                      className="h-10 w-full rounded-xl border border-[#e8e1d9] bg-white px-3 text-xs text-[#222] shadow-xs outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#6b6b6b]">
                      Email
                    </label>
                    <input
                      type="email"
                      value={formReviewerEmail}
                      onChange={(e) => setFormReviewerEmail(e.target.value)}
                      placeholder="e.g. priya@example.com"
                      className="h-10 w-full rounded-xl border border-[#e8e1d9] bg-white px-3 text-xs text-[#222] shadow-xs outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                    />
                  </div>
                </div>

                {/* RATING + REVIEW DESCRIPTION (TWO COLUMN LAYOUT) */}
                <div className="grid gap-4 sm:grid-cols-2">
                  {/* STAR RATING PICKER */}
                  <div className="rounded-xl border border-[#e8e2d8] bg-[#faf8f5] p-3">
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#6b6b6b]">
                      Rating ({formRating} / 5 Stars) <span className="text-red-500">*</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[1, 2, 3, 4, 5].map((star) => {
                        const isFilled =
                          (formHoverRating || formRating) >= star;
                        return (
                          <button
                            key={star}
                            type="button"
                            onMouseEnter={() => setFormHoverRating(star)}
                            onMouseLeave={() => setFormHoverRating(0)}
                            onClick={() => setFormRating(star)}
                            className="p-1 transition hover:scale-110"
                          >
                            <Star
                              className={`h-7 w-7 ${
                                isFilled
                                  ? "fill-amber-400 text-amber-400"
                                  : "text-gray-300"
                              }`}
                            />
                          </button>
                        );
                      })}
                      <span className="ml-2 text-xs font-bold text-[#FF5A00]">
                        {formRating === 5
                          ? "5.0 - Excellent"
                          : formRating === 4
                          ? "4.0 - Very Good"
                          : formRating === 3
                          ? "3.0 - Good"
                          : formRating === 2
                          ? "2.0 - Fair"
                          : "1.0 - Poor"}
                      </span>
                    </div>
                  </div>

                  {/* REVIEW COMMENT */}
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#6b6b6b]">
                      Description <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      rows={4}
                      value={formComment}
                      onChange={(e) => setFormComment(e.target.value)}
                      placeholder="Write the customer's detailed review..."
                      className="h-full min-h-[150px] w-full rounded-xl border border-[#e8e1d9] bg-white p-3 text-xs text-[#222] shadow-xs outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                      required
                    />
                  </div>
                </div>

                {/* REVIEW PHOTO UPLOAD (FOLDER: 'review') */}
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wider text-[#6b6b6b]">
                      Upload Photo 
                    </label>
                    {formPhoto && (
                      <button
                        type="button"
                        onClick={removePhoto}
                        className="text-[11px] font-bold text-red-600 hover:underline"
                      >
                        Remove Photo
                      </button>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(e.target.files?.[0])}
                  />

                  {!formPhoto ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="flex cursor-pointer items-center justify-center gap-3 rounded-xl border-2 border-dashed border-orange-200 bg-[#faf8f6] p-4 text-center transition hover:border-[#FF5A00] hover:bg-orange-50"
                    >
                      <ImagePlus className="h-6 w-6 text-[#FF5A00]" />
                      <div className="text-left">
                        <p className="text-xs font-bold text-[#2d2d2d]">
                          Upload Customer Review Photo
                        </p>
                        <p className="text-[10px] text-[#888]">
                          Will be placed inside /uploads/review folder automatically
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 rounded-xl border border-[#e2dacd] bg-[#f8f6f2] p-2.5">
                      <img
                        src={formPhoto.preview}
                        alt="Preview"
                        className="h-16 w-16 rounded-lg object-cover shadow-xs"
                      />
                      <div className="flex-1">
                        <p className="text-xs font-bold text-[#222]">
                          {formPhoto.file?.name || "Customer photo loaded"}
                        </p>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="mt-1 text-xs font-semibold text-[#1a3c36] underline"
                        >
                          Change Photo
                        </button>
                        {isUploadingPhoto && (
                          <span className="ml-2 text-[10px] text-amber-600">Uploading to /review...</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* STATUS FIELD ONLY */}
                <div className="grid gap-4 sm:grid-cols-1">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-[#6b6b6b]">
                      Status
                    </label>
                    <select
                      value={formStatus}
                      onChange={(e) => setFormStatus(e.target.value)}
                      className="h-10 w-full rounded-xl border border-[#e8e1d9] bg-white px-3 text-xs text-[#222] shadow-xs outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                    >
                      <option value="Published">Published (Active)</option>
                      <option value="Pending">Pending Review</option>
                    </select>
                  </div>
                </div>

              </form>
              </div>
              <footer className="flex shrink-0 justify-end gap-3 border-t border-white/10 px-4 py-4" style={{ background: "var(--admin-sidebar-bg)" }}>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  Cancel
                </button>
                <button
                  form="review-form"
                  type="submit"
                  disabled={submitting || isUploadingPhoto || Boolean(formPhoto && !formPhoto.url)}
                  className="rounded-xl bg-white px-6 py-2.5 text-xs font-bold text-[#0C3F2E] transition hover:bg-emerald-50 disabled:opacity-60"
                >
                  {submitting
                    ? "Saving..."
                    : editingReview
                    ? "Update Review"
                    : "Save Review"}
                </button>
              </footer>
            </section>
          </div>
        )}

        {/* ================= VIEW REVIEW DETAIL MODAL ================= */}
        {viewingReview && (
          <div className="admin-theme fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
            <section role="dialog" aria-modal="true" aria-labelledby="review-detail-title" className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#e8dfd2] bg-white shadow-2xl">
              <header className="flex shrink-0 items-center justify-between gap-4 px-5 py-4 text-white" style={{ background: "var(--admin-sidebar-bg)" }}>
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                  <MessageSquare className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 id="review-detail-title" className="text-base font-bold text-white">
                      Review Details: {viewingReview.review_id}
                    </h2>
                    <p className="truncate text-xs text-white/70">{viewingReview.product_name}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setViewingReview(null)}
                  aria-label="Close dialog"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white/85 transition hover:bg-white/20 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </header>

              <div className="hide-scrollbar min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between rounded-xl bg-[#faf8f5] p-3">
                  <div>
                    <p className="font-bold text-[#222]">{viewingReview.reviewer_name}</p>
                    <p className="text-[10px] text-[#777]">{viewingReview.reviewer_email || "No email"}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-4 w-4 ${
                          s <= viewingReview.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-gray-300"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {viewingReview.title && (
                  <div>
                    <span className="font-bold text-[#444]">Title:</span>
                    <p className="mt-0.5 font-bold text-[#222]">{viewingReview.title}</p>
                  </div>
                )}

                <div>
                  <span className="font-bold text-[#444]">Review Feedback:</span>
                  <p className="mt-1 rounded-xl bg-[#fbf9f6] p-3 leading-relaxed text-[#333]">
                    {viewingReview.comment}
                  </p>
                </div>

                {viewingReview.review_photo && (
                  <div>
                    <span className="font-bold text-[#444]">Customer Uploaded Photo:</span>
                    <div className="mt-1.5 overflow-hidden rounded-xl border border-[#e6ddd1] p-1">
                      <img
                        src={viewingReview.review_photo}
                        alt="Review Attachment"
                        className="max-h-60 w-full object-contain rounded-lg"
                      />
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#eee] bg-[#faf8f5] p-3 text-[11px] text-[#666]">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#333]">Created Date:</span>
                    <span>{formatDate(viewingReview.created_at)}</span>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-[#333]">Created By (User ID):</span>
                    <div className="flex items-center justify-between rounded bg-white px-2 py-1 border border-[#e8e2d8] font-mono text-[10px] text-[#444]">
                      <span>{viewingReview.created_by || "system"}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(viewingReview.created_by, "Created By User ID")}
                        className="text-[#888] transition hover:text-[#FF5A00]"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#333]">Updated Date:</span>
                    <span>{formatDate(viewingReview.updated_at)}</span>
                  </div>

                  <div className="flex flex-col gap-0.5">
                    <span className="font-bold text-[#333]">Updated By (User ID):</span>
                    <div className="flex items-center justify-between rounded bg-white px-2 py-1 border border-[#e8e2d8] font-mono text-[10px] text-[#444]">
                      <span>{viewingReview.updated_by || viewingReview.created_by || "system"}</span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(viewingReview.updated_by, "Updated By User ID")}
                        className="text-[#888] transition hover:text-[#FF5A00]"
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              </div>
              <footer className="flex shrink-0 justify-end border-t border-white/10 px-4 py-4" style={{ background: "var(--admin-sidebar-bg)" }}>
                <button
                  type="button"
                  onClick={() => setViewingReview(null)}
                  className="rounded-xl bg-white px-6 py-2.5 text-xs font-bold text-[#0C3F2E] transition hover:bg-emerald-50"
                >
                  Close
                </button>
              </footer>
            </section>
          </div>
        )}

        {/* ================= FULL IMAGE ZOOM MODAL ================= */}
        {viewingPhotoModal && (
          <div
            onClick={() => setViewingPhotoModal(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <div className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl bg-white p-2">
              <button
                type="button"
                onClick={() => setViewingPhotoModal(null)}
                className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
              >
                <X className="h-4 w-4" />
              </button>
              <img
                src={viewingPhotoModal}
                alt="Enlarged review photo"
                className="max-h-[85vh] w-auto max-w-full rounded-xl object-contain"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminReviews;
