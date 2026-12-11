import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useOutletContext } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  Filter,
  Flame,
  IndianRupee,
  Info,
  Layers,
  LayoutGrid,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Table2,
  Tag,
  Utensils,
  UtensilsCrossed,
  X,
  XCircle,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../../api";
import { getFoodAvailability, useFoodAvailabilityClock } from "../../CommonComponents/foodAvailability";

const resolveImageUrl = (img) => {
  if (!img || typeof img !== "string") return "";
  if (
    img.startsWith("http://") ||
    img.startsWith("https://") ||
    img.startsWith("data:")
  ) {
    return img;
  }
  const cleanPath = img.startsWith("/") ? img : `/${img}`;
  return `http://localhost:5000${cleanPath}`;
};

const isEnabled = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (!normalized) return fallback;
    return !["0", "false", "no", "inactive"].includes(normalized);
  }
  return fallback;
};

const isFoodAvailable = (food, orderType = "", currentTime) => {
  const availabilityField = orderType === "dine-in"
    ? "dining_available"
    : orderType === "pickup"
      ? "takeaway_available"
      : orderType === "home_delivery"
        ? "delivery_available"
        : null;
  return getFoodAvailability(food, currentTime).available
    && (!availabilityField || isEnabled(food[availabilityField], true));
};

export default function ServerFood() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    registerChangeBillingTable,
    registerBillingControls,
    registerFoodControls,
    registerChangeServerFoodTable,
  } = useOutletContext() || {};
  const selectedTable = location.state?.selectedTable;
  const orderType = selectedTable ? "dine-in" : location.state?.orderType || "";
  const orderReturnPath = location.state?.returnPath || "/server";
  const currentTime = useFoodAvailabilityClock();
  const [foods, setFoods] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showStatsSummary, setShowStatsSummary] = useState(false);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedType, setSelectedType] = useState("all"); // 'all' | 'veg' | 'non-veg'
  const [selectedStatus, setSelectedStatus] = useState("all"); // 'all' | 'available' | 'unavailable'
  const [sortBy, setSortBy] = useState("latest");
  const [viewMode, setViewMode] = useState("grid"); // 'grid' | 'table'
  const [cart, setCart] = useState(() => location.state?.orderDraft?.cart || {});
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [activeBill, setActiveBill] = useState(null);
  const [showBillPreview, setShowBillPreview] = useState(false);
  const [customer, setCustomer] = useState(() => (
    location.state?.orderDraft?.customer || { name: "", phone: "", address: "" }
  ));
  const submissionLock = useRef(false);
  const submissionRequest = useRef(null);

  // View Details Modal
  const [viewingFood, setViewingFood] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [selectedAddons, setSelectedAddons] = useState([]);
  const [selectedCustomizations, setSelectedCustomizations] = useState({});
  const [customAddonRequests, setCustomAddonRequests] = useState("");
  const [customizationRequest, setCustomizationRequest] = useState("");
  const [customizeQuantity, setCustomizeQuantity] = useState(1);
  const hasOrderContext = Boolean(orderType);
  const isAdminBillingOrderPage = location.pathname === "/admin/billing/order";
  const isServerFoodsPage = location.pathname === "/server/foods";
  const isCompactFoodPage = isAdminBillingOrderPage || isServerFoodsPage;

  const fetchActiveBill = async () => {
    if (!selectedTable?.table_id) return;
    try {
      const res = await api.get(`/table-bills/active/${selectedTable.table_id}`);
      if (res.data?.success) {
        setActiveBill(res.data.bill || null);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "The active table bill could not be verified. Sending a new order is still protected by the server.");
    }
  };

  useEffect(() => {
    fetchActiveBill();
  }, [selectedTable?.table_id]);

  useEffect(() => {
    if (!isAdminBillingOrderPage) return;
    setSearchQuery(new URLSearchParams(location.search).get("productSearch") || "");
  }, [isAdminBillingOrderPage, location.search]);

  const fetchFoodsAndCategories = async () => {
    try {
      setLoading(true);
      const [foodsRes, categoriesRes] = await Promise.allSettled([
        api.get("/foods", { params: { include_unavailable: true } }),
        api.get("/categories"),
      ]);

      if (foodsRes.status === "fulfilled" && foodsRes.value.data?.success) {
        setFoods(foodsRes.value.data.data || []);
      } else if (
        foodsRes.status === "fulfilled" &&
        Array.isArray(foodsRes.value.data)
      ) {
        setFoods(foodsRes.value.data);
      } else {
        setFoods([]);
      }

      if (
        categoriesRes.status === "fulfilled" &&
        categoriesRes.value.data?.data
      ) {
        const catList = Array.isArray(categoriesRes.value.data.data)
          ? categoriesRes.value.data.data
          : [];
        setCategories(catList);
      }
    } catch (error) {
      console.error("Error fetching foods:", error);
      toast.error("Failed to load restaurant food menu");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFoodsAndCategories();
  }, []);

  // Filtered & Sorted Foods
  const filteredFoods = useMemo(() => {
    const normalizedSearchQuery = searchQuery.trim().toLowerCase();
    return foods
      .filter((food) => {
        const searchableValues = [
          food.food_name,
          food.food_id,
          food.category_name,
          food.cuisine_name,
          food.subcategory_name,
          food.description,
        ];
        const nameMatch =
          !normalizedSearchQuery ||
          searchableValues.some((value) =>
            String(value || "").toLowerCase().includes(normalizedSearchQuery)
          );

        const categoryMatch =
          selectedCategory === "all" ||
          String(food.category_id || "") === selectedCategory ||
          String(food.category_name || "").toLowerCase() ===
            selectedCategory.toLowerCase();

        const typeMatch =
          selectedType === "all" ||
          (selectedType === "veg" &&
            String(food.food_type || "").trim().toLowerCase() === "veg") ||
          (selectedType === "non-veg" &&
            String(food.food_type || "").trim().toLowerCase().includes("non"));

        const isAvailable = isFoodAvailable(food, orderType, currentTime);

        const statusMatch = (hasOrderContext ? isAvailable : true) && (
          selectedStatus === "all" ||
          (selectedStatus === "available" && isAvailable) ||
          (selectedStatus === "unavailable" && !isAvailable)
        );

        return nameMatch && categoryMatch && typeMatch && statusMatch;
      })
      .sort((a, b) => {
        if (sortBy === "latest") {
          const dateA = Date.parse(a.created_at || "");
          const dateB = Date.parse(b.created_at || "");
          return (Number.isFinite(dateB) ? dateB : 0) -
            (Number.isFinite(dateA) ? dateA : 0);
        }
        if (sortBy === "price-low") {
          return Number(a.final_price || 0) - Number(b.final_price || 0);
        }
        if (sortBy === "price-high") {
          return Number(b.final_price || 0) - Number(a.final_price || 0);
        }
        if (sortBy === "prep-time") {
          return (
            Number(a.preparation_time || 0) - Number(b.preparation_time || 0)
          );
        }
        if (sortBy === "name") {
          return String(a.food_name || "").localeCompare(
            String(b.food_name || "")
          );
        }
        return 0;
      });
  }, [
    foods,
    searchQuery,
    selectedCategory,
    selectedType,
    selectedStatus,
    sortBy,
    orderType,
    currentTime,
    hasOrderContext,
  ]);

  // Statistics Summary
  const stats = useMemo(() => {
    const total = foods.length;
    const available = foods.filter((food) =>
      isFoodAvailable(food, orderType, currentTime)
    ).length;
    const vegCount = foods.filter(
      (f) => String(f.food_type || "").trim().toLowerCase() === "veg"
    ).length;
    const nonVegCount = foods.filter((f) =>
      String(f.food_type || "").trim().toLowerCase().includes("non")
    ).length;

    const uniqueCategories = new Set(
      foods.map((f) => f.category_name).filter(Boolean)
    ).size;

    return { total, available, vegCount, nonVegCount, uniqueCategories };
  }, [foods, orderType, currentTime]);

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedCategory !== "all" ||
    selectedType !== "all" ||
    selectedStatus !== "all";

  const clearFilters = () => {
    setSearchQuery("");
    setSelectedCategory("all");
    setSelectedType("all");
    setSelectedStatus("all");
  };

  const handleOpenDetails = (food) => {
    if (submissionLock.current) return;
    setViewingFood(food);
    setActiveImageIndex(0);
    setSelectedAddons([]);
    setSelectedCustomizations({});
    setCustomAddonRequests("");
    setCustomizationRequest("");
    setCustomizeQuantity(1);
  };

  const hasConfiguredOptions = (food) => (
    (food.addons || []).some((addon) => String(addon.status || "Active").toLowerCase() === "active")
    || (food.customizations || []).length > 0
  );

  const getDefaultCartKey = (food) => `${food.food_id || food.id}:default`;
  const getFoodQuantity = (food) => {
    const foodId = String(food.food_id || food.id);
    return Object.values(cart).reduce(
      (total, item) => total + (item.foodId === foodId ? item.quantity : 0),
      0,
    );
  };

  const updateCartQuantity = (food, quantity, cartKey = getDefaultCartKey(food)) => {
    if (submissionLock.current) return;
    const foodId = String(food.food_id || food.id);
    setCart((currentCart) => {
      const nextCart = { ...currentCart };
      if (quantity <= 0) {
        delete nextCart[cartKey];
      } else {
        const existingItem = currentCart[cartKey];
        nextCart[cartKey] = {
          food,
          foodId,
          quantity: Math.min(quantity, 99),
          selected_addons: existingItem?.selected_addons || [],
          selected_customizations: existingItem?.selected_customizations || {},
          unitPrice: existingItem?.unitPrice ?? Number(food.final_price || 0),
        };
      }
      return nextCart;
    });
  };

  const addFoodDirectly = (food) => {
    if (submissionLock.current || !isFoodAvailable(food, orderType, currentTime)) return;
    const defaultKey = getDefaultCartKey(food);
    const nextQuantity = (cart[defaultKey]?.quantity || 0) + 1;
    if (getFoodQuantity(food) >= 99) {
      toast.error("You can add up to 99 of this food.");
      return;
    }
    updateCartQuantity(food, nextQuantity, defaultKey);
    toast.success(`${food.food_name} added to this order.`);
  };

  const adjustFoodQuantity = (food, change) => {
    const defaultKey = getDefaultCartKey(food);
    const defaultQuantity = cart[defaultKey]?.quantity || 0;
    if (change > 0) {
      if (hasConfiguredOptions(food)) {
        handleOpenDetails(food);
      } else {
        updateCartQuantity(food, defaultQuantity + 1, defaultKey);
      }
      return;
    }
    if (defaultQuantity > 0) {
      updateCartQuantity(food, defaultQuantity - 1, defaultKey);
      return;
    }
    const foodId = String(food.food_id || food.id);
    const variant = Object.entries(cart).find(([, item]) => item.foodId === foodId);
    if (variant) updateCartQuantity(variant[1].food, variant[1].quantity - 1, variant[0]);
  };

  const getConfiguredUnitPrice = () => {
    if (!viewingFood) return 0;
    const addonPrice = (viewingFood.addons || [])
      .filter((addon) => selectedAddons.includes(addon.addon_name || addon.name))
      .reduce((total, addon) => total + Number(addon.price || 0), 0);
    const customizationPrice = (viewingFood.customizations || []).reduce((total, group) => {
      const selected = selectedCustomizations[group.name];
      const names = Array.isArray(selected) ? selected : selected ? [selected] : [];
      return total + names.reduce((groupTotal, name) => {
        const option = (group.options || []).find((candidate) => candidate.name === name);
        return groupTotal + Number(option?.price || 0);
      }, 0);
    }, 0);
    return Number((Number(viewingFood.final_price || 0) + addonPrice + customizationPrice).toFixed(2));
  };

  const addConfiguredFood = () => {
    if (!viewingFood || submissionLock.current) return;
    const customAddons = customAddonRequests.split(/\r?\n/).map((name) => name.trim()).filter(Boolean);
    if (customAddons.length > 50 || customAddons.some((name) => name.length > 180)) {
      toast.error("Enter up to 50 add-on requests, with no more than 180 characters each.");
      return;
    }
    const missingRequiredGroup = (viewingFood.customizations || []).find((group) => {
      const selection = selectedCustomizations[group.name];
      const isRequired = group.required === true || Number(group.required) === 1 || group.required === "true";
      return isRequired
        && (!selection || (Array.isArray(selection) && selection.length === 0));
    });
    if (missingRequiredGroup) {
      toast.error(`Choose ${missingRequiredGroup.name} before adding this item.`);
      return;
    }
    const foodId = String(viewingFood.food_id || viewingFood.id);
    const selectedAddonsCopy = [...new Set([...selectedAddons, ...customAddons])].sort();
    const selectedCustomizationsCopy = Object.fromEntries(
      Object.entries(selectedCustomizations)
        .map(([name, selection]) => [name, Array.isArray(selection) ? [...selection].sort() : selection])
        .sort(([first], [second]) => first.localeCompare(second)),
    );
    if (customizationRequest.trim()) {
      selectedCustomizationsCopy.__custom_request__ = customizationRequest.trim();
    }
    const cartKey = `${foodId}:${JSON.stringify([selectedAddonsCopy, selectedCustomizationsCopy])}`;
    setCart((currentCart) => {
      const currentQuantity = currentCart[cartKey]?.quantity || 0;
      return {
        ...currentCart,
        [cartKey]: {
          food: viewingFood,
          foodId,
          quantity: Math.min(currentQuantity + customizeQuantity, 99),
          selected_addons: selectedAddonsCopy,
          selected_customizations: selectedCustomizationsCopy,
          unitPrice: getConfiguredUnitPrice(),
        },
      };
    });
    toast.success(`${viewingFood.food_name} added to this order.`);
    setViewingFood(null);
  };

  const cartItems = Object.entries(cart);
  const cartQuantity = cartItems.reduce((total, [, item]) => total + item.quantity, 0);
  const cartTotal = cartItems.reduce(
    (total, [, item]) => total + item.unitPrice * item.quantity,
    0,
  );
  const billPreviewSubtotal = Number(activeBill?.subtotal || 0) + cartTotal;
  const billPreviewTaxRate = Number(activeBill?.tax_rate ?? 5);
  const billPreviewTax = Number((billPreviewSubtotal * billPreviewTaxRate / 100).toFixed(2));
  const billPreviewDiscount = Number(activeBill?.discount || 0);
  const billPreviewTotal = Math.max(0, billPreviewSubtotal + billPreviewTax - billPreviewDiscount);

  const submitOrder = async () => {
    if (submissionLock.current || cartItems.length === 0) return;
    if (orderType === "dine-in" && !selectedTable?.table_id) {
      toast.error("Choose a table before sending a dine-in order.");
      return;
    }
    if (orderType !== "dine-in") {
      if (!customer.name.trim() || !/^[+()\d\s-]{7,32}$/.test(customer.phone.trim())) {
        toast.error("Enter a valid customer name and phone number.");
        return;
      }
      if (orderType === "home_delivery" && !customer.address.trim()) {
        toast.error("Enter the delivery address before sending this order.");
        return;
      }
    }
    if (cartItems.some(([, item]) => (
      !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99
      || !Number.isFinite(item.unitPrice) || item.unitPrice < 0
    ))) {
      toast.error("Check the item quantities and prices before submitting.");
      return;
    }
    const requestBody = {
      order_type: orderType,
      ...(selectedTable ? { table_id: selectedTable.table_id } : {}),
      ...(orderType === "dine-in" ? {} : { customer }),
      items: cartItems.map(([, item]) => ({
        food_id: item.foodId,
        quantity: item.quantity,
        selected_addons: item.selected_addons,
        selected_customizations: item.selected_customizations,
      })),
    };
    const requestFingerprint = JSON.stringify(requestBody);
    if (!submissionRequest.current || submissionRequest.current.fingerprint !== requestFingerprint) {
      submissionRequest.current = {
        key: window.crypto.randomUUID(),
        fingerprint: requestFingerprint,
      };
    }
    submissionLock.current = true;
    try {
      setSubmittingOrder(true);
      const response = await api.post("/kitchen-orders", requestBody, {
        headers: { "Idempotency-Key": submissionRequest.current.key },
      });
      if (!response.data?.success || !response.data?.order) {
        throw new Error(response.data?.message || "The order response was invalid.");
      }
      setCart({});
      submissionRequest.current = null;
      const kotNumber = response.data?.order?.kot_number;
      const roundNum = response.data?.order?.round_number || (activeBill ? (activeBill.rounds?.length || 1) + 1 : 1);
      const billNum = response.data?.order?.bill_number || activeBill?.bill_number;
      if (orderType !== "dine-in") {
        toast.success(`${kotNumber ? `${kotNumber} · ` : ""}${orderType === "pickup" ? "Pickup" : "Home delivery"} order sent to kitchen.`);
      } else if (roundNum > 1) {
        toast.success(`${kotNumber ? `${kotNumber} · ` : ''}Round ${roundNum} (Add-on) sent to kitchen for Table ${selectedTable.table_number}! Bill ${billNum ? `#${billNum}` : ''}.`);
      } else {
        toast.success(`${kotNumber ? `${kotNumber} · ` : ''}Order sent to kitchen for Table ${selectedTable.table_number}! Bill ${billNum ? `#${billNum}` : ''} opened.`);
      }
      if (orderType === "dine-in") fetchActiveBill();
    } catch (error) {
      if (error.response?.status && error.response.status < 500) {
        submissionRequest.current = null;
      }
      toast.error(error.response?.data?.message || error.message || "Could not send this order to the kitchen. Retry the same order to avoid duplicates.");
    } finally {
      submissionLock.current = false;
      setSubmittingOrder(false);
    }
  };

  const changeSelectedTable = () => {
    if (orderReturnPath === "/admin/billing") {
      navigate("/admin/billing", {
        state: {
          openTableSelector: true,
          orderDraft: { selectedTable, cart, customer },
        },
      });
      return;
    }
    navigate("/server/tables", { state: { returnPath: orderReturnPath } });
  };

  useEffect(() => {
    if (!isAdminBillingOrderPage || !registerChangeBillingTable) return undefined;
    registerChangeBillingTable(() => changeSelectedTable);
    return () => registerChangeBillingTable(null);
  }, [isAdminBillingOrderPage, registerChangeBillingTable, selectedTable, cart, customer, orderReturnPath]);

  useEffect(() => {
    if (!isAdminBillingOrderPage || !registerBillingControls) return undefined;
    registerBillingControls({
      selectedType,
      setSelectedType,
      sortBy,
      setSortBy,
      viewMode,
      setViewMode,
      showStatsSummary,
      setShowStatsSummary,
      vegCount: stats.vegCount,
      nonVegCount: stats.nonVegCount,
    });
    return () => registerBillingControls(null);
  }, [
    isAdminBillingOrderPage,
    registerBillingControls,
    selectedType,
    sortBy,
    viewMode,
    showStatsSummary,
    stats.vegCount,
    stats.nonVegCount,
  ]);

  useEffect(() => {
    if (!isServerFoodsPage || !registerFoodControls) return undefined;
    registerFoodControls({
      searchQuery,
      setSearchQuery,
      selectedType,
      setSelectedType,
      sortBy,
      setSortBy,
      viewMode,
      setViewMode,
      selectedTable,
    });
    return () => registerFoodControls(null);
  }, [
    isServerFoodsPage,
    registerFoodControls,
    searchQuery,
    selectedType,
    sortBy,
    viewMode,
    selectedTable,
  ]);

  useEffect(() => {
    if (!isServerFoodsPage || !registerChangeServerFoodTable || !selectedTable) return undefined;
    registerChangeServerFoodTable(() => changeSelectedTable);
    return () => registerChangeServerFoodTable(null);
  }, [
    isServerFoodsPage,
    registerChangeServerFoodTable,
    selectedTable,
    cart,
    customer,
    orderReturnPath,
  ]);

  return (
    <div className={isAdminBillingOrderPage ? "flex h-full min-h-0 flex-col gap-3 overflow-hidden p-3" : isServerFoodsPage ? "flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-hidden p-2" : "space-y-6"}>
     
        

      {/* Stats Summary Cards */}
      {showStatsSummary && (
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-4">
        {[
          {
            title: "Total Dishes",
            value: stats.total,
            hint: "Configured by admin",
            icon: UtensilsCrossed,
            tone: "bg-gradient-to-tr from-orange-500 to-amber-400 text-white shadow-orange-500/25",
            accentColor: "#f97316",
            glowColor: "#fb923c",
          },
          {
            title: "Available Today",
            value: stats.available,
            hint: "Ready to serve",
            icon: CheckCircle2,
            tone: "bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-emerald-500/25",
            accentColor: "#10b981",
            glowColor: "#34d399",
          },
          {
            title: "Pure Veg Items",
            value: stats.vegCount,
            hint: "Vegetarian selections",
            icon: Sparkles,
            tone: "bg-gradient-to-tr from-green-600 to-lime-400 text-white shadow-green-500/25",
            accentColor: "#22c55e",
            glowColor: "#4ade80",
          },
          {
            title: "Non-Veg Dishes",
            value: stats.nonVegCount,
            hint: "Meat & poultry specialties",
            icon: Flame,
            tone: "bg-gradient-to-tr from-rose-600 to-pink-400 text-white shadow-rose-500/25",
            accentColor: "#f43f5e",
            glowColor: "#fb7185",
          },
        ].map(({ title, value, hint, icon: Icon, tone, accentColor, glowColor }) => (
          <article
            key={title}
            className="group relative flex min-h-[140px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_12px_24px_-6px_rgba(0,0,0,0.1)] sm:p-5"
          >
            <div
              className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-20 blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:opacity-35"
              style={{ backgroundColor: glowColor }}
            />
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</h3>
                <div className="mt-2.5 truncate text-[23px] font-black tracking-tight text-slate-800 sm:text-[27px]">{value}</div>
              </div>
              <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm transition-transform duration-300 group-hover:scale-110 ${tone}`}>
                <Icon size={24} strokeWidth={2.3} />
              </div>
            </div>
            <div className="relative z-10 mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="inline-flex shrink-0 items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-600 ring-1 ring-inset ring-emerald-500/20">
                  Live
                </span>
                <span className="truncate font-medium text-slate-500">{hint}</span>
              </div>
              <span className="h-2 w-2 shrink-0 rounded-full shadow-sm" style={{ backgroundColor: accentColor }} />
            </div>
            <div
              className="absolute bottom-0 left-0 h-[3px] w-0 transition-all duration-300 group-hover:w-full"
              style={{ backgroundColor: accentColor }}
            />
          </article>
        ))}
      </div>
      )}

      {hasOrderContext && !selectedTable && (
        <section className="rounded-2xl border border-orange-200 bg-white p-4 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-orange-700">New {orderType === "pickup" ? "Pick Up" : "Home Delivery"} order</p>
              <h2 className="mt-1 text-lg font-bold text-slate-900">Customer details</h2>
            </div>
            <button type="button" onClick={() => navigate(orderReturnPath)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">
              Cancel order
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Customer name *
              <input value={customer.name} onChange={(event) => setCustomer((current) => ({ ...current, name: event.target.value }))} disabled={submittingOrder} maxLength={150} autoComplete="name" placeholder="Enter customer name" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-500 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 disabled:bg-slate-100" />
            </label>
            <label className="text-xs font-semibold text-slate-700">
              Phone number *
              <input value={customer.phone} onChange={(event) => setCustomer((current) => ({ ...current, phone: event.target.value }))} disabled={submittingOrder} maxLength={32} inputMode="tel" autoComplete="tel" placeholder="Enter phone number" className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm text-slate-900 placeholder:text-slate-500 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 disabled:bg-slate-100" />
            </label>
            {orderType === "home_delivery" && (
              <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
                Delivery address *
                <textarea value={customer.address} onChange={(event) => setCustomer((current) => ({ ...current, address: event.target.value }))} disabled={submittingOrder} maxLength={1000} rows={2} autoComplete="street-address" placeholder="Enter delivery address" className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-500 outline-none focus:border-orange-400 focus:ring-2 focus:ring-orange-100 disabled:bg-slate-100" />
              </label>
            )}
          </div>
          <p className="mt-3 text-xs text-slate-500">The order will be sent to the kitchen as a {orderType === "pickup" ? "pickup" : "home delivery"} order.</p>
        </section>
      )}

      {/* Search and Filters Bar */}
      {!isCompactFoodPage && (
      <div className={`flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm ${selectedTable ? "xl:flex-row xl:items-center" : "md:flex-row md:items-center md:justify-between"}`}>
        {/* Search Input */}
        {!isAdminBillingOrderPage && (
        <div className={`relative w-full max-w-md ${selectedTable ? "xl:min-w-[180px] xl:flex-1" : "md:flex-1"}`}>
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search dishes by name, cuisine, category..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-gray-50 rounded-xl border border-gray-200 focus:outline-none focus:border-[#FF5A00] focus:bg-white transition"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        )}

        {/* Filter Dropdowns, View Mode, and Table Actions */}
        <div className={`flex flex-wrap items-center gap-2 ${selectedTable ? "xl:justify-end" : ""}`}>
            {/* Category Dropdown */}
            {!isCompactFoodPage && (
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-700 outline-none focus:border-[#FF5A00]"
              >
                <option value="all">All Categories ({foods.length})</option>
                {categories.map((cat) => (
                  <option
                    key={cat.category_id || cat.id}
                    value={cat.category_id || cat.name}
                  >
                    {cat.name || cat.category_name}
                  </option>
                ))}
              </select>
            )}

            {/* Type Dropdown (Veg/Non-Veg) */}
            {!isAdminBillingOrderPage && <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-700 outline-none focus:border-[#FF5A00]"
            >
              <option value="all">All Types</option>
              <option value="veg">🟢 Veg Only ({stats.vegCount})</option>
              <option value="non-veg">🔴 Non-Veg ({stats.nonVegCount})</option>
            </select>}

            {/* Order entry only shows items that can be added to the current order. */}
            {!hasOrderContext && (
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-700 outline-none focus:border-[#FF5A00]"
              >
                <option value="all">All Availability</option>
                <option value="available">Available ({stats.available})</option>
                <option value="unavailable">
                  Unavailable ({stats.total - stats.available})
                </option>
              </select>
            )}

            {/* Sort Dropdown */}
            {!isAdminBillingOrderPage && <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 text-xs sm:text-sm bg-gray-50 border border-gray-200 rounded-xl text-gray-700 outline-none focus:border-[#FF5A00]"
            >
              <option value="latest">Sort: Latest Added</option>
              <option value="price-low">Price: Low to High</option>
              <option value="price-high">Price: High to Low</option>
              <option value="prep-time">Prep Time: Quickest</option>
              <option value="name">Name: A to Z</option>
            </select>}

            {/* View Mode Switcher */}
            {!isAdminBillingOrderPage && <div className="flex items-center rounded-xl border border-gray-200 p-1 bg-gray-50">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`cursor-pointer rounded-lg p-1.5 text-xs transition ${viewMode === "grid" ? "bg-[#FF5A00] text-white shadow-sm" : "text-gray-500 hover:text-[#FF5A00]"}`}
                title="Grid view"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`cursor-pointer rounded-lg p-1.5 text-xs transition ${viewMode === "table" ? "bg-[#FF5A00] text-white shadow-sm" : "text-gray-500 hover:text-[#FF5A00]"}`}
                title="Table view"
              >
                <Table2 className="w-4 h-4" />
              </button>
            </div>}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-lg px-2.5 py-2 text-xs font-semibold text-[#FF5A00] hover:bg-orange-50"
              >
                Clear filters
              </button>
            )}
            {selectedTable && !isAdminBillingOrderPage && (
              <button
                type="button"
                onClick={changeSelectedTable}
                className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#FF5A00] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#E94B00]"
              >
                Change Table
              </button>
            )}
        </div>
      </div>
      )}

      <div className={isServerFoodsPage
        ? `grid min-h-0 min-w-0 flex-1 grid-rows-[minmax(0,1fr)] items-stretch gap-3 ${hasOrderContext ? "xl:grid-cols-[minmax(0,1fr)_380px]" : "grid-cols-1"}`
        : hasOrderContext
          ? `grid min-w-0 ${isAdminBillingOrderPage ? "min-h-0 flex-1 items-stretch gap-3 xl:grid-cols-[minmax(0,1fr)_380px]" : "items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]"}`
          : ""}>
      <div className={`${isAdminBillingOrderPage ? "grid h-full min-h-0 min-w-0 gap-3 xl:grid-cols-[160px_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]" : isServerFoodsPage ? "grid h-full min-h-0 min-w-0 flex-1 gap-3 xl:grid-cols-[160px_minmax(0,1fr)] xl:grid-rows-[minmax(0,1fr)]" : ""} ${hasOrderContext ? `min-w-0 ${isAdminBillingOrderPage ? "xl:min-h-0" : isServerFoodsPage ? "xl:max-h-none xl:min-h-0 xl:overflow-hidden" : "xl:max-h-[calc(100vh-12rem)] xl:overflow-y-auto xl:overscroll-contain xl:pr-2 scrollbar-hide"}` : "min-w-0"}`}>
      {isCompactFoodPage && (
        <aside aria-label="Filter dishes by category" className={`min-h-0 min-w-0 rounded-xl bg-slate-100 p-2 ${isCompactFoodPage ? "xl:h-full" : ""}`}>
          <div className={`flex gap-1.5 overflow-x-auto pb-1 xl:h-full xl:flex-col xl:overflow-y-auto xl:overflow-x-hidden xl:pb-0 ${isServerFoodsPage ? "scrollbar-hide" : ""}`}>
            <button
              type="button"
              onClick={() => setSelectedCategory("all")}
              aria-pressed={selectedCategory === "all"}
              className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold transition xl:w-full ${selectedCategory === "all" ? "bg-[#1a3c36] text-white shadow-sm" : "text-slate-700 hover:bg-white hover:text-[#1a3c36]"}`}
            >
              <span className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white/80">
                <Utensils className="h-4 w-4 text-[#1a3c36]" />
              </span>
              <span className="truncate">All Items</span>
            </button>
            {categories.map((category) => {
              const categoryValue = String(category.category_id || category.name || "");
              const categoryName = category.name || category.category_name || "Category";
              const isSelected = selectedCategory === categoryValue;
              return (
                <button
                  key={category.category_id || category.id || categoryName}
                  type="button"
                  onClick={() => setSelectedCategory(categoryValue)}
                  aria-pressed={isSelected}
                  className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition xl:w-full ${isSelected ? "bg-[#1a3c36] text-white shadow-sm" : "text-slate-700 hover:bg-white hover:text-[#1a3c36]"}`}
                >
                  <span className="relative flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-md bg-white/80">
                    <Utensils className="h-4 w-4 text-[#1a3c36]" />
                    {category.category_image && (
                      <img
                        src={resolveImageUrl(category.category_image)}
                        alt=""
                        className="absolute inset-0 h-full w-full object-cover"
                        onError={(event) => {
                          event.currentTarget.style.display = "none";
                        }}
                      />
                    )}
                  </span>
                  <span className="truncate">{categoryName}</span>
                </button>
              );
            })}
          </div>
        </aside>
      )}
      {/* Main Content Area */}
      <div className={`${isCompactFoodPage ? "h-full min-h-0 min-w-0 overflow-y-auto overscroll-contain pr-1" : ""} ${isServerFoodsPage ? "scrollbar-hide" : ""}`}>
      {loading ? (
        <div className="bg-white p-14 rounded-2xl border border-gray-100 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-8 h-8 animate-spin text-[#d4a843]" />
          <p className="text-sm text-gray-500 font-medium">
            Fetching restaurant foods from database...
          </p>
        </div>
      ) : filteredFoods.length === 0 ? (
        <div className="bg-white p-14 rounded-2xl border border-gray-100 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-[#1f3228]/10 text-[#1f3228] flex items-center justify-center mx-auto">
            <UtensilsCrossed className="w-8 h-8 text-[#d4a843]" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-800">No dishes found</h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto mt-1">
              {hasActiveFilters
                ? "No food items match your filter criteria. Try clearing search or filters."
                : "No dishes have been added by the administrator yet."}
            </p>
          </div>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FF5A00] hover:bg-[#E94B00] text-white rounded-xl text-xs font-semibold transition"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        /* GRID (CARD) VIEW */
        <div className={`grid gap-3 ${isCompactFoodPage ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6" : hasOrderContext ? "grid-cols-1 sm:grid-cols-1 md:grid-cols-2 lg:grid-cols-3" : "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4"}`}>
          {filteredFoods.map((food) => {
            const isVeg =
              String(food.food_type || "").trim().toLowerCase() === "veg";
            const isAvailable = isFoodAvailable(food, orderType, currentTime);
            const primaryImage =
              Array.isArray(food.food_images) && food.food_images.length > 0
                ? food.food_images[0]
                : "";

            return (
              <div
                key={food.food_id || food.id}
                className={`group flex flex-col justify-between overflow-hidden transition-all ${
                  isCompactFoodPage
                    ? "rounded-xl border border-[#e2e9e4] bg-white shadow-[0_2px_8px_rgba(26,60,54,0.06)] hover:-translate-y-0.5 hover:border-[#9db6a7] hover:shadow-[0_8px_18px_rgba(26,60,54,0.12)]"
                    : "rounded-2xl border border-gray-100 bg-white shadow-sm hover:shadow-md"
                }`}
              >
                <div>
                  {/* Card Image */}
                  <div className={`relative w-full overflow-hidden bg-gray-100 ${isCompactFoodPage ? "h-16 2xl:h-20" : "h-44"}`}>
                    {primaryImage ? (
                      <img
                        src={resolveImageUrl(primaryImage)}
                        alt={food.food_name}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        onError={(e) => {
                          e.target.style.display = "none";
                          if (e.target.nextSibling) {
                            e.target.nextSibling.style.display = "flex";
                          }
                        }}
                      />
                    ) : null}
                    <div
                      style={{ display: primaryImage ? "none" : "flex" }}
                      className="w-full h-full items-center justify-center bg-gradient-to-br from-[#1f3228]/5 to-[#1f3228]/15 text-[#1f3228]/40"
                    >
                      <UtensilsCrossed className={isCompactFoodPage ? "h-8 w-8" : "h-12 w-12"} />
                    </div>

                    {/* Top Badges */}
                    <div className={`absolute left-2.5 top-2.5 flex items-center gap-1.5 ${isCompactFoodPage ? "left-2 top-2" : ""}`}>
                      {/* Veg / Non-Veg Indicator */}
                      <span
                        className={`inline-flex items-center justify-center rounded bg-white shadow-sm border ${
                          isCompactFoodPage ? "h-4 w-4" : "h-5 w-5"
                        } ${
                          isVeg ? "border-green-600" : "border-rose-600"
                        }`}
                        title={isVeg ? "Vegetarian" : "Non-Vegetarian"}
                      >
                        <span
                          className={`rounded-full ${
                            isCompactFoodPage ? "h-2 w-2" : "h-2.5 w-2.5"
                          } ${
                            isVeg ? "bg-green-600" : "bg-rose-600"
                          }`}
                        />
                      </span>

                      {food.is_spicy ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-sm">
                          <Flame className="h-2.5 w-2.5" /> Spicy
                        </span>
                      ) : null}
                    </div>

                    {/* Availability status badge */}
                    {!isCompactFoodPage && <div className="absolute right-2.5 top-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold shadow-sm backdrop-blur-sm ${
                          isAvailable ? "bg-emerald-500/90 text-white" : "bg-gray-800/80 text-gray-200"
                        }`}
                      >
                        {isAvailable ? "Available" : "Unavailable"}
                      </span>
                    </div>}

                    {/* Preparation Time */}
                    {food.preparation_time ? (
                      <div className={`absolute bottom-2.5 right-2.5 flex items-center gap-1 rounded-md bg-black/60 font-medium text-white backdrop-blur-sm ${isCompactFoodPage ? "bottom-2 right-2 px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[11px]"}`}>
                        <Clock className="w-3 h-3" />
                        <span>{food.preparation_time}m</span>
                      </div>
                    ) : null}
                    {!isCompactFoodPage && Number(food.discount || 0) > 0 && (
                      <div className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[10px] font-bold leading-none text-white shadow-sm">
                        <Tag className="h-3 w-3 shrink-0" />
                        <span>{Number(food.discount)}% OFF</span>
                      </div>
                    )}
                  </div>

                  {/* Card Content */}
                  <div className={`${isCompactFoodPage ? "space-y-1 p-2" : "space-y-2.5 p-4"}`}>
                    <div>
                      {!isCompactFoodPage && (
                        <div className="flex items-center justify-between gap-1 text-[11px] text-gray-400">
                          <span className="font-mono font-medium">{food.food_id}</span>
                          <span className="max-w-[120px] truncate rounded bg-gray-100 px-2 py-0.5 text-[10px] font-medium text-gray-600">
                            {food.category_name || "General"}
                          </span>
                        </div>
                      )}
                      <h3
                        className={`mt-1 line-clamp-1 font-bold text-gray-900 transition-colors group-hover:text-[#1a3c36] ${isCompactFoodPage ? "text-[13px] leading-4" : "text-base"}`}
                        title={food.food_name}
                      >
                        {food.food_name}
                      </h3>
                      {!isCompactFoodPage && food.cuisine_name ? (
                        <p className="text-xs text-gray-500 line-clamp-1">
                          {food.cuisine_name} Cuisine
                        </p>
                      ) : null}
                    </div>

                    {/* Pricing */}
                    <div className={`flex items-baseline gap-2 border-t border-gray-100 ${isCompactFoodPage ? "pt-0.5" : "pt-1"}`}>
                      <span className={`${isCompactFoodPage ? "text-sm" : "text-lg"} font-bold text-gray-900`}>
                        ₹{Number(food.final_price || 0).toFixed(2)}
                      </span>
                      {!isCompactFoodPage && Number(food.mrp || 0) > Number(food.final_price || 0) && (
                        <span className="text-xs text-gray-400 line-through">
                          ₹{Number(food.mrp || 0).toFixed(2)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Card Footer: View Details Action */}
                <div className={`space-y-1 ${isCompactFoodPage ? "p-2 pt-0" : "p-3 pt-0"}`}>
                  {hasOrderContext && getFoodQuantity(food) > 0 && (
                    <div className={`flex items-center justify-between rounded-lg bg-[#f4f7f5] ${isCompactFoodPage ? "p-0.5" : "p-2"}`}>
                      <div className={`flex w-full items-center justify-between ${isCompactFoodPage ? "gap-1" : "gap-2"}`}>
                        <button type="button" onClick={() => adjustFoodQuantity(food, -1)} aria-label={`Decrease ${food.food_name} quantity`} disabled={!getFoodQuantity(food)} className={`flex cursor-pointer items-center justify-center rounded-md border border-orange-200 bg-white text-[#FF5A00] hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40 ${isCompactFoodPage ? "h-5 w-5" : "h-8 w-8"}`}>
                          <Minus className={isCompactFoodPage ? "h-3 w-3" : "h-4 w-4"} />
                        </button>
                        <span className={`${isCompactFoodPage ? "w-4 text-xs" : "w-5 text-sm"} text-center font-bold`}>{getFoodQuantity(food)}</span>
                        <button type="button" onClick={() => adjustFoodQuantity(food, 1)} aria-label={`Increase ${food.food_name} quantity`} disabled={!isAvailable || getFoodQuantity(food) >= 99} className={`flex cursor-pointer items-center justify-center rounded-md border border-orange-200 bg-white text-[#FF5A00] hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40 ${isCompactFoodPage ? "h-5 w-5" : "h-8 w-8"}`}>
                          <Plus className={isCompactFoodPage ? "h-3 w-3" : "h-4 w-4"} />
                        </button>
                      </div>
                    </div>
                  )}
                  {hasOrderContext ? (
                    <div className={`grid grid-cols-2 ${isCompactFoodPage ? "gap-1" : "gap-2"}`}>
                      <button
                        type="button"
                        onClick={() => addFoodDirectly(food)}
                        disabled={!isAvailable || getFoodQuantity(food) >= 99}
                        className={`inline-flex w-full items-center justify-center gap-1 border border-[#0b3f2f] bg-[#0b3f2f] font-semibold text-white transition hover:bg-[#14543f] disabled:cursor-not-allowed disabled:opacity-50 ${isCompactFoodPage ? "h-7 rounded-lg px-1 text-[10px]" : "rounded-xl px-2 py-2 text-xs"}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenDetails(food)}
                        disabled={!isAvailable}
                        className={`inline-flex w-full items-center justify-center gap-1 border border-[#0b3f2f] bg-[#e8f1ed] font-semibold text-[#0b3f2f] transition hover:bg-[#dcebe4] disabled:cursor-not-allowed disabled:opacity-50 ${isCompactFoodPage ? "h-7 rounded-lg px-1 text-[10px]" : "rounded-xl px-2 py-2 text-xs"}`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Customize</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenDetails(food)}
                      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#FF5A00] bg-[#FF5A00] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#E94B00]"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>View Food Details</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE (LIST) VIEW */
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className={`overflow-x-auto ${isServerFoodsPage ? "scrollbar-hide" : ""}`}>
            <table className="w-full text-left text-sm">
              <thead className="bg-orange-50 border-b border-orange-100 text-xs text-orange-700 uppercase tracking-wider font-semibold">
                <tr>
                  <th className="py-3.5 px-4">Dish Details</th>
                  <th className="py-3.5 px-4">Category & Cuisine</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4">Prep Time</th>
                  <th className="py-3.5 px-4">Price / MRP</th>
                  <th className="py-3.5 px-4">Availability</th>
                  <th className="py-3.5 px-4 text-right">{hasOrderContext ? "Order / Details" : "Details"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filteredFoods.map((food) => {
                  const isVeg =
                    String(food.food_type || "").toLowerCase() === "veg";
                  const isAvailable = isFoodAvailable(food, orderType, currentTime);
                  const primaryImage =
                    Array.isArray(food.food_images) &&
                    food.food_images.length > 0
                      ? food.food_images[0]
                      : "";

                  return (
                    <tr
                      key={food.food_id || food.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      {/* Dish Details */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-xl bg-gray-100 shrink-0 overflow-hidden border border-gray-200">
                            {primaryImage ? (
                              <img
                                src={resolveImageUrl(primaryImage)}
                                alt={food.food_name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.target.style.display = "none";
                                }}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-gray-400">
                                <Utensils className="w-5 h-5" />
                              </div>
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-bold text-gray-900 leading-tight">
                                {food.food_name}
                              </h4>
                              {food.is_spicy ? (
                                <Flame className="w-3.5 h-3.5 text-rose-500" />
                              ) : null}
                            </div>
                            <span className="text-xs text-gray-400 font-mono">
                              {food.food_id}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Category & Cuisine */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col">
                          <span className="font-medium text-gray-800 text-xs">
                            {food.category_name || "General"}
                          </span>
                          <span className="text-[11px] text-gray-400">
                            {food.cuisine_name || "Standard"}
                          </span>
                        </div>
                      </td>

                      {/* Type */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            isVeg
                              ? "bg-green-50 text-green-700 border border-green-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isVeg ? "bg-green-600" : "bg-rose-600"
                            }`}
                          />
                          {isVeg ? "Veg" : "Non-Veg"}
                        </span>
                      </td>

                      {/* Prep Time */}
                      <td className="py-3 px-4 text-xs text-gray-600">
                        {food.preparation_time ? (
                          <span className="inline-flex items-center gap-1 text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md font-medium">
                            <Clock className="w-3 h-3 text-gray-500" />
                            {food.preparation_time} min
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>

                      {/* Price */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col">
                          <span className="font-bold text-gray-900 text-sm">
                            ₹{Number(food.final_price || 0).toFixed(2)}
                          </span>
                          {Number(food.mrp || 0) >
                            Number(food.final_price || 0) && (
                            <span className="text-[11px] text-gray-400 line-through">
                              ₹{Number(food.mrp || 0).toFixed(2)}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Availability */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            isAvailable
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-gray-100 text-gray-600 border border-gray-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isAvailable ? "bg-emerald-500" : "bg-gray-400"
                            }`}
                          />
                          {isAvailable ? "Available" : "Unavailable"}
                        </span>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {hasOrderContext && (
                            <div className="flex items-center gap-1.5">
                              <button type="button" onClick={() => adjustFoodQuantity(food, -1)} aria-label={`Decrease ${food.food_name} quantity`} disabled={!getFoodQuantity(food)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-orange-200 text-[#FF5A00] hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40">
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-5 text-center text-xs font-bold">{getFoodQuantity(food)}</span>
                              <button type="button" onClick={() => adjustFoodQuantity(food, 1)} aria-label={`Increase ${food.food_name} quantity`} disabled={!isAvailable || getFoodQuantity(food) >= 99} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-orange-200 text-[#FF5A00] hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40">
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                          {hasOrderContext ? (
                            <>
                              <button
                                type="button"
                                onClick={() => addFoodDirectly(food)}
                                disabled={!isAvailable || getFoodQuantity(food) >= 99}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FF5A00] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#E94B00] disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Add</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenDetails(food)}
                                disabled={!isAvailable}
                                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-orange-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#C74700] transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Eye className="h-3.5 w-3.5" />
                                <span>Customize</span>
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleOpenDetails(food)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FF5A00] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#E94B00]"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              <span>View</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
      </div>
      </div>

      {hasOrderContext && (
        <section aria-label="Current order" className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border border-[#b8cbbd] bg-white shadow-[0_8px_28px_rgba(16,40,24,0.12)] ${isCompactFoodPage ? "h-full max-h-none" : "max-h-[70vh] xl:sticky xl:top-4 xl:h-[calc(100vh-12rem)] xl:max-h-none"}`}>
          <header className="shrink-0 border-b border-[#e8eee9] bg-gradient-to-br from-[#f7faf7] to-white p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1a3c36] text-white shadow-sm">
                <ShoppingCart className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-gray-900">{selectedTable ? `Table ${selectedTable.table_number}` : orderType === "pickup" ? "Pick Up" : "Home Delivery"}</h2>
                  {activeBill && isAdminBillingOrderPage && (
                    <span className="rounded-full border border-purple-200 bg-purple-50 px-2.5 py-1 text-[10px] font-bold text-purple-800">
                      Bill #{activeBill.bill_number} · Round {(activeBill.rounds?.length || 1) + 1}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  {cartQuantity} selected item{cartQuantity === 1 ? "" : "s"}
                  {activeBill ? ` · ${activeBill.total_items_count} already ordered` : ""}
                </p>
              </div>
            </div>
          </header>

          <div className="scrollbar-hide min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
            {cartItems.length ? (
              <div className="space-y-3">
                {cartItems.map(([cartKey, item]) => {
                  const image = Array.isArray(item.food.food_images) ? item.food.food_images[0] : "";
                  return (
                    <article key={cartKey} className="flex gap-3 rounded-xl border border-gray-100 bg-white p-2.5 shadow-sm">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-[#f1f4f1]">
                        {image ? (
                          <img src={resolveImageUrl(image)} alt={item.food.food_name} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[#78907d]">
                            <UtensilsCrossed className="h-6 w-6" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-gray-900">{item.food.food_name}</h3>
                          <span className="shrink-0 text-xs font-bold text-[#1a3c36]">₹{(item.unitPrice * item.quantity).toFixed(2)}</span>
                        </div>
                        {(item.selected_addons.length > 0 || Object.keys(item.selected_customizations).length > 0) && (
                          <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-gray-500">
                            {[
                              ...item.selected_addons,
                              ...Object.entries(item.selected_customizations).flatMap(([group, selection]) => {
                                const options = Array.isArray(selection) ? selection : [selection];
                                const label = group === "__custom_request__" ? "Custom request" : group;
                                return options.filter(Boolean).map((option) => `${label}: ${option}`);
                              }),
                            ].join(" · ")}
                          </p>
                        )}
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-gray-500">₹{item.unitPrice.toFixed(2)} each</span>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => updateCartQuantity(item.food, item.quantity - 1, cartKey)} aria-label={`Decrease ${item.food.food_name} quantity`} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-orange-200 text-[#FF5A00] hover:bg-orange-50">
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-5 text-center text-xs font-bold text-gray-800">{item.quantity}</span>
                            <button type="button" onClick={() => updateCartQuantity(item.food, item.quantity + 1, cartKey)} aria-label={`Increase ${item.food.food_name} quantity`} disabled={item.quantity >= 99} className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-orange-200 text-[#FF5A00] hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-50">
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-full min-h-32 flex-col items-center justify-center rounded-xl border border-dashed border-[#d9e3db] bg-[#fafcfa] px-4 text-center">
                <ShoppingCart className="h-7 w-7 text-[#91a797]" />
                <p className="mt-2 text-sm font-semibold text-gray-700">Your order is empty</p>
                <p className="mt-1 text-xs text-gray-500">Choose dishes from the menu to add them here.</p>
              </div>
            )}
          </div>

          <footer className="shrink-0 border-t border-[#e8eee9] bg-white p-4 sm:p-5">
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <p className="text-xs text-gray-500">{orderType === "dine-in" ? "This round" : "Order subtotal"}</p>
                {activeBill && (
                  <p className="mt-1 text-[10px] text-gray-500">
                    Est. total: ₹{(Number(activeBill.grand_total || 0) + cartTotal * 1.05).toFixed(2)}
                  </p>
                )}
              </div>
              <p className="text-xl font-extrabold tabular-nums text-[#FF5A00]">₹{cartTotal.toFixed(2)}</p>
            </div>
            <div className={selectedTable ? "grid grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-2" : ""}>
              {selectedTable && (
                <button
                  type="button"
                  onClick={() => setShowBillPreview(true)}
                  className="inline-flex min-h-10 min-w-0 w-full cursor-pointer items-center justify-center gap-1 rounded-xl border border-[#1a3c36] bg-white px-2 py-2 text-xs font-bold text-[#1a3c36] transition hover:bg-[#f3f7f3] sm:gap-2 sm:px-3 sm:text-sm"
                >
                  <Eye className="h-4 w-4 shrink-0" />
                  <span className="truncate">Bill Preview</span>
                </button>
              )}
              <button
                type="button"
                onClick={submitOrder}
                disabled={cartItems.length === 0 || submittingOrder}
                className={`inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#FF5A00] px-2 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#E94B00] disabled:cursor-not-allowed disabled:opacity-50 sm:gap-2 sm:px-3 sm:text-sm ${selectedTable ? "min-w-0" : "min-h-12 px-4 py-3"}`}
              >
                {submittingOrder ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <ShoppingCart className="h-4 w-4 shrink-0" />}
                <span className={selectedTable ? "truncate" : ""}>
                  {submittingOrder
                    ? "Sending to kitchen..."
                    : activeBill
                    ? `Add to Bill · Round ${(activeBill.rounds?.length || 1) + 1}`
                    : "Send Order to Kitchen"}
                </span>
              </button>
            </div>
          </footer>
        </section>
      )}
      </div>

      {showBillPreview && selectedTable && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowBillPreview(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="bill-preview-title"
            className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between border-b border-slate-100 p-5">
              <div>
                <h2 id="bill-preview-title" className="text-lg font-bold text-slate-900">Bill Preview</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Table {selectedTable.table_number}
                  {activeBill?.bill_number ? ` · Bill #${activeBill.bill_number}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBillPreview(false)}
                aria-label="Close bill preview"
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div className={`min-h-0 flex-1 space-y-5 overflow-y-auto p-5 ${isServerFoodsPage ? "scrollbar-hide" : ""}`}>
              {activeBill?.consolidated_items?.length > 0 && (
                <section>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Previously ordered</h3>
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-3">
                    {activeBill.consolidated_items.map((item, index) => (
                      <div key={`${item.food_id}-${index}`} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <span className="min-w-0 text-slate-700">{item.food_name} <span className="text-slate-500">× {item.quantity}</span></span>
                        <span className="shrink-0 font-semibold text-slate-800">₹{Number(item.total_price || 0).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">This round</h3>
                {cartItems.length ? (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 px-3">
                    {cartItems.map(([cartKey, item]) => (
                      <div key={cartKey} className="flex items-center justify-between gap-3 py-3 text-sm">
                        <span className="min-w-0 text-slate-700">{item.food.food_name} <span className="text-slate-500">× {item.quantity}</span></span>
                        <span className="shrink-0 font-semibold text-slate-800">₹{(item.unitPrice * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">No items selected for this round.</p>
                )}
              </section>
            </div>

            <footer className="space-y-2 border-t border-slate-100 bg-slate-50 p-5 text-sm">
              <div className="flex justify-between text-slate-600"><span>Subtotal</span><span>₹{billPreviewSubtotal.toFixed(2)}</span></div>
              <div className="flex justify-between text-slate-600"><span>Tax ({billPreviewTaxRate}%)</span><span>₹{billPreviewTax.toFixed(2)}</span></div>
              {billPreviewDiscount > 0 && (
                <div className="flex justify-between text-slate-600"><span>Discount</span><span>-₹{billPreviewDiscount.toFixed(2)}</span></div>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
                <span>Estimated total</span><span>₹{billPreviewTotal.toFixed(2)}</span>
              </div>
              {activeBill && (
                <button
                  type="button"
                  disabled={cartItems.length > 0}
                  onClick={() => {
                    setShowBillPreview(false);
                    navigate("/admin/billing", {
                      state: { openSettlementBillId: activeBill.bill_id },
                    });
                  }}
                  title={cartItems.length > 0 ? "Add this round to the bill before completing it." : "Complete and settle this bill"}
                  className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0b3f2f] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#14543f] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Bill Completed
                </button>
              )}
            </footer>
          </section>
        </div>
      )}

      {/* VIEW-ONLY FOOD DETAILS MODAL */}
      {viewingFood && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className={`bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-gray-100 relative ${isServerFoodsPage ? "scrollbar-hide" : ""}`}>
            {/* Close Button */}
            <button
              onClick={() => setViewingFood(null)}
              className="absolute right-4 top-4 p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition cursor-pointer"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="flex items-start gap-4 mb-5 pb-4 border-b border-gray-100">
              <div className="p-3 rounded-2xl bg-[#1f3228] text-[#d4a843] shadow-inner shrink-0">
                <Utensils className="w-6 h-6" />
              </div>
              <div className="pr-8">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-gray-500 bg-gray-100 px-2 py-0.5 rounded">
                    {viewingFood.food_id}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      String(viewingFood.food_type || "").toLowerCase() ===
                      "veg"
                        ? "bg-green-50 text-green-700 border border-green-200"
                        : "bg-rose-50 text-rose-700 border border-rose-200"
                    }`}
                  >
                    {String(viewingFood.food_type || "").toLowerCase() ===
                    "veg"
                      ? "Pure Veg"
                      : "Non-Veg"}
                  </span>
                  {viewingFood.is_spicy ? (
                    <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold">
                      <Flame className="w-3 h-3 text-rose-500" /> Spicy
                    </span>
                  ) : null}
                </div>
                <h2 className="text-xl font-bold text-gray-900 font-serif mt-1">
                  {viewingFood.food_name}
                </h2>
                <p className="text-xs text-gray-500">
                  {viewingFood.category_name} • {viewingFood.cuisine_name} Cuisine
                </p>
              </div>
            </div>

            {/* Images Carousel / Gallery */}
            {Array.isArray(viewingFood.food_images) &&
            viewingFood.food_images.length > 0 ? (
              <div className="mb-5 space-y-2">
                <div className="h-60 w-full rounded-xl bg-gray-100 overflow-hidden border border-gray-200 relative">
                  <img
                    src={resolveImageUrl(
                      viewingFood.food_images[activeImageIndex] ||
                        viewingFood.food_images[0]
                    )}
                    alt={viewingFood.food_name}
                    className="w-full h-full object-cover"
                  />
                </div>
                {viewingFood.food_images.length > 1 && (
                  <div className={`flex items-center gap-2 overflow-x-auto pb-1 ${isServerFoodsPage ? "scrollbar-hide" : ""}`}>
                    {viewingFood.food_images.map((img, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveImageIndex(idx)}
                        className={`w-14 h-14 rounded-lg overflow-hidden shrink-0 border-2 transition cursor-pointer ${
                          activeImageIndex === idx
                            ? "border-[#FF5A00] scale-105"
                            : "border-gray-200 opacity-60 hover:opacity-100"
                        }`}
                      >
                        <img
                          src={resolveImageUrl(img)}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : null}

            {/* Price & Summary Box */}
            <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 mb-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-xs text-gray-500 font-medium">
                  Price per item
                </span>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-bold text-gray-900">
                    ₹{Number(viewingFood.final_price || 0).toFixed(2)}
                  </span>
                  {Number(viewingFood.mrp || 0) >
                    Number(viewingFood.final_price || 0) && (
                    <span className="text-sm text-gray-400 line-through">
                      ₹{Number(viewingFood.mrp || 0).toFixed(2)}
                    </span>
                  )}
                  {Number(viewingFood.discount || 0) > 0 && (
                    <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                      {Number(viewingFood.discount)}% OFF
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                    isFoodAvailable(viewingFood, orderType, currentTime)
                      ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                      : "bg-gray-200 text-gray-700"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isFoodAvailable(viewingFood, orderType, currentTime)
                        ? "bg-emerald-500"
                        : "bg-gray-400"
                    }`}
                  />
                  {isFoodAvailable(viewingFood, orderType, currentTime)
                    ? "Available in Kitchen"
                    : "Currently Unavailable"}
                </span>
              </div>
            </div>

            {/* Detailed Properties Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-5 text-xs">
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 font-medium">Preparation Time</span>
                <p className="font-bold text-gray-800 text-sm mt-0.5 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-gray-500" />
                  {viewingFood.preparation_time
                    ? `${viewingFood.preparation_time} mins`
                    : "Instant"}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 font-medium">Portion / Serving</span>
                <p className="font-bold text-gray-800 text-sm mt-0.5">
                  {viewingFood.portion_size || viewingFood.serving_size || "1 Portion"}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 font-medium">Cuisine</span>
                <p className="font-bold text-gray-800 text-sm mt-0.5">
                  {viewingFood.cuisine_name || "Standard"}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 font-medium">Dining Option</span>
                <p className="font-bold text-emerald-700 text-sm mt-0.5">
                  {isEnabled(viewingFood.dining_available, true)
                    ? "✓ Dine-in Available"
                    : "✗ No Dine-in"}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 font-medium">Takeaway</span>
                <p className="font-bold text-blue-700 text-sm mt-0.5">
                  {isEnabled(viewingFood.takeaway_available, true)
                    ? "✓ Takeaway Allowed"
                    : "✗ No Takeaway"}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                <span className="text-gray-400 font-medium">Delivery</span>
                <p className="font-bold text-purple-700 text-sm mt-0.5">
                  {isEnabled(viewingFood.delivery_available, true)
                    ? "✓ Delivery Available"
                    : "✗ No Delivery"}
                </p>
              </div>
            </div>

            {/* Description */}
            {viewingFood.description ? (
              <div className="mb-5 space-y-1">
                <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
                  Description & Ingredients
                </h4>
                <p className="text-xs text-gray-600 leading-relaxed bg-gray-50 p-3 rounded-xl border border-gray-100">
                  {viewingFood.description}
                </p>
              </div>
            ) : null}

            {hasOrderContext && (
              <div className="mb-5 space-y-5">
                {!viewingFood.addons?.some((addon) => String(addon.status || "Active").toLowerCase() === "active")
                  && !viewingFood.customizations?.length && (
                    <p className="text-xs text-gray-500">No preset options for this food. Enter any add-on or customization requests below.</p>
                  )}
                {Array.isArray(viewingFood.addons) && viewingFood.addons.some((addon) => String(addon.status || "Active").toLowerCase() === "active") && (
                  <fieldset className="space-y-2">
                    <legend className="text-xs font-semibold uppercase tracking-wider text-gray-700">Add-ons</legend>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {viewingFood.addons
                        .filter((addon) => String(addon.status || "Active").toLowerCase() === "active")
                        .map((addon) => {
                          const name = addon.addon_name || addon.name;
                          return (
                            <label key={name} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
                              <span className="flex items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={selectedAddons.includes(name)}
                                  onChange={(event) => setSelectedAddons((current) => event.target.checked
                                    ? [...current, name]
                                    : current.filter((selected) => selected !== name))}
                                  className="h-4 w-4 accent-[#1f3228]"
                                />
                                <span className="font-medium text-gray-800">{name}</span>
                              </span>
                              <span className="text-xs font-semibold text-gray-600">+₹{Number(addon.price || 0).toFixed(2)}</span>
                            </label>
                          );
                        })}
                    </div>
                  </fieldset>
                )}

                {(viewingFood.customizations || []).map((group) => {
                  const isMultiple = String(group.selection_type || "Single").toLowerCase() === "multiple";
                  const selection = selectedCustomizations[group.name];
                  const selectedOptions = Array.isArray(selection) ? selection : selection ? [selection] : [];
                  return (
                    <fieldset key={group.name} className="space-y-2">
                      <legend className="text-xs font-semibold uppercase tracking-wider text-gray-700">
                        {group.name}{(group.required === true || Number(group.required) === 1 || group.required === "true") ? " *" : ""}{" "}
                        <span className="normal-case font-normal text-gray-500">
                          ({isMultiple ? "choose any" : "choose one"})
                        </span>
                      </legend>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {!(group.required === true || Number(group.required) === 1 || group.required === "true") && !isMultiple && (
                          <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm">
                            <input
                              type="radio"
                              name={`customization-${group.name}`}
                              checked={!selection}
                              onChange={() => setSelectedCustomizations((current) => {
                                const next = { ...current };
                                delete next[group.name];
                                return next;
                              })}
                              className="h-4 w-4 accent-[#1f3228]"
                            />
                            <span>No preference</span>
                          </label>
                        )}
                        {(group.options || []).map((option) => (
                          <label key={option.name} className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
                            <span className="flex items-center gap-2">
                              <input
                                type={isMultiple ? "checkbox" : "radio"}
                                name={`customization-${group.name}`}
                                checked={selectedOptions.includes(option.name)}
                                onChange={(event) => setSelectedCustomizations((current) => {
                                  if (isMultiple) {
                                    const nextOptions = event.target.checked
                                      ? [...selectedOptions, option.name]
                                      : selectedOptions.filter((name) => name !== option.name);
                                    return { ...current, [group.name]: nextOptions };
                                  }
                                  return { ...current, [group.name]: option.name };
                                })}
                                className="h-4 w-4 accent-[#1f3228]"
                              />
                              <span className="font-medium text-gray-800">{option.name}</span>
                            </span>
                            {Number(option.price || 0) > 0 && (
                              <span className="text-xs font-semibold text-gray-600">+₹{Number(option.price).toFixed(2)}</span>
                            )}
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  );
                })}

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-700">Additional add-ons</span>
                  <textarea
                    value={customAddonRequests}
                    onChange={(event) => setCustomAddonRequests(event.target.value.slice(0, 500))}
                    maxLength={500}
                    rows={2}
                    placeholder={"Type extra add-ons, one per line (e.g. Extra sauce)"}
                    className="w-full resize-y rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#FF5A00]"
                  />
                  <span className="block text-right text-[11px] text-gray-400">{customAddonRequests.length}/500 · typed requests do not change the price</span>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-gray-700">Additional customization</span>
                  <textarea
                    value={customizationRequest}
                    onChange={(event) => setCustomizationRequest(event.target.value.slice(0, 500))}
                    maxLength={500}
                    rows={2}
                    placeholder="Type a special customization (e.g. Make it less spicy)"
                    className="w-full resize-y rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-800 outline-none focus:border-[#FF5A00]"
                  />
                  <span className="block text-right text-[11px] text-gray-400">{customizationRequest.length}/500</span>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gray-50 p-3">
                  <div>
                    <p className="text-xs font-semibold text-gray-700">Quantity</p>
                    <div className="mt-1 flex items-center gap-2">
                      <button type="button" onClick={() => setCustomizeQuantity((quantity) => Math.max(1, quantity - 1))} aria-label="Decrease customized food quantity" className="flex h-8 w-8 items-center justify-center rounded-lg border border-orange-200 bg-white text-[#FF5A00] hover:bg-orange-50"><Minus className="h-4 w-4" /></button>
                      <span className="w-6 text-center text-sm font-bold">{customizeQuantity}</span>
                      <button type="button" onClick={() => setCustomizeQuantity((quantity) => Math.min(99, quantity + 1))} aria-label="Increase customized food quantity" disabled={customizeQuantity >= 99} className="flex h-8 w-8 items-center justify-center rounded-lg border border-orange-200 bg-white text-[#FF5A00] hover:bg-orange-50 disabled:opacity-50"><Plus className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <p className="text-sm font-bold text-gray-900">₹{getConfiguredUnitPrice().toFixed(2)} each</p>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-3">
              <button
                type="button"
                onClick={() => setViewingFood(null)}
                className="cursor-pointer rounded-xl bg-gray-100 px-5 py-2.5 text-sm font-semibold text-gray-800 transition hover:bg-gray-200"
              >
                {hasOrderContext ? "Cancel" : "Close Details"}
              </button>
              {hasOrderContext && (
                <button
                  type="button"
                  onClick={addConfiguredFood}
                  disabled={!isFoodAvailable(viewingFood, orderType, currentTime)}
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#FF5A00] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#E94B00]"
                >
                  <ShoppingCart className="h-4 w-4" />
                  Add to order · ₹{(getConfiguredUnitPrice() * customizeQuantity).toFixed(2)}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}