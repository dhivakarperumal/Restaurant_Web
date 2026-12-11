import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Armchair,
  ArrowRight,
  Banknote,
  Bell,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Edit2,
  FileText,
  Flame,
  Layers,
  LayoutGrid,
  Loader2,
  List,
  Merge,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Search,
  Table2,
  Tag,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { QRCodeSVG } from "qrcode.react";
import api from "../../api";
import { useAuth } from "../../PrivateRouter/AuthContext";

const escapeHtmlForPrint = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

const statusConfig = {
  Available: {
    bg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    badge: "bg-emerald-500",
    label: "Available",
  },
  Occupied: {
    bg: "bg-red-50 text-red-700 border-red-200",
    badge: "bg-red-500",
    label: "Occupied",
  },
  Reserved: {
    bg: "bg-orange-50 text-orange-700 border-orange-200",
    badge: "bg-orange-500",
    label: "Reserved",
  },
  Maintenance: {
    bg: "bg-gray-100 text-gray-700 border-gray-300",
    badge: "bg-gray-500",
    label: "Maintenance",
  },
};

const formatReservationTime = (value) => {
  if (!value) return "";
  const [hour, minute] = String(value).slice(0, 5).split(":").map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
};

const formatReservationDate = (value) => {
  if (!value) return "";
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? String(value).slice(0, 10)
    : date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
};

export default function ServerTables() {
  const { userProfile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isAdminTablesPage = location.pathname.startsWith("/admin/tables");
  const serverLookupId = userProfile?.employee_id || userProfile?.employeeId || userProfile?.user_id || userProfile?.id || userProfile?.uuid;
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tableLoadError, setTableLoadError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [assignmentFilter, setAssignmentFilter] = useState("all");
  const [viewMode, setViewMode] = useState(() => isAdminTablesPage ? "table" : "grid");
  const [sortOrder, setSortOrder] = useState("latest");
  const [kitchenOrders, setKitchenOrders] = useState([]);
  const [updatingOrderId, setUpdatingOrderId] = useState("");
  const [activeBills, setActiveBills] = useState([]);
  const [viewingBill, setViewingBill] = useState(null);
  const [mergeTablesOpen, setMergeTablesOpen] = useState(false);
  const [mergeConfirmationOpen, setMergeConfirmationOpen] = useState(false);
  const [mergePrimaryTableId, setMergePrimaryTableId] = useState("");
  const [mergeSecondaryTableIds, setMergeSecondaryTableIds] = useState([]);
  const [loadingMergeTables, setLoadingMergeTables] = useState(false);
  const [mergingTables, setMergingTables] = useState(false);
  const [loadingBillDetails, setLoadingBillDetails] = useState(false);
  const [settlingBill, setSettlingBill] = useState(false);
  const settleLock = useRef(false);
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [settleDiscount, setSettleDiscount] = useState(0);
  const orderLock = useRef(false);
  const billItems = useMemo(() => {
    if (!viewingBill) return [];
    const roundItems = Array.isArray(viewingBill.rounds)
      ? viewingBill.rounds.flatMap((round) => round.items || [])
      : [];
    const sourceItems = roundItems.length
      ? roundItems
      : viewingBill.consolidated_items || viewingBill.items || [];
    const itemsByFood = new Map();
    sourceItems.forEach((item) => {
      const selectedAddons = item.selected_addons || [];
      const selectedCustomizations = item.selected_customizations || {};
      const key = `${item.food_id || item.food_name}:${item.unit_price}:${JSON.stringify([selectedAddons, selectedCustomizations])}`;
      const existing = itemsByFood.get(key);
      const quantity = Number(item.quantity || 0);
      const totalPrice = Number(item.total_price ?? Number(item.unit_price || 0) * quantity);
      if (existing) {
        existing.quantity += quantity;
        existing.total_price += totalPrice;
      } else {
        itemsByFood.set(key, {
          food_id: key,
          food_name: item.food_name,
          quantity,
          total_price: totalPrice,
          unit_price: Number(item.unit_price || 0),
          selected_addons: selectedAddons,
          selected_customizations: selectedCustomizations,
        });
      }
    });
    return Array.from(itemsByFood.values());
  }, [viewingBill]);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [qrCodesOpen, setQrCodesOpen] = useState(false);
  const [qrTable, setQrTable] = useState(null);
  const qrPrintRef = useRef(null);

  // Form input state
  const [formData, setFormData] = useState({
    table_number: "",
    no_of_seats: "",
    status: "Available",
    image_url: "",
  });
  const [tableImageFile, setTableImageFile] = useState(null);

  const fetchActiveBills = async () => {
    try {
      const res = await api.get("/table-bills?status=Active");
      if (res.data?.bills) {
        setActiveBills(res.data.bills);
      }
    } catch {
      // non-blocking
    }
  };

  const fetchKitchenOrders = async () => {
    try {
      const res = await api.get("/kitchen-orders");
      if (res.data?.orders) {
        setKitchenOrders(res.data.orders);
      }
    } catch {
      // non-blocking
    }
  };

  const fetchTables = async ({ quiet = false } = {}) => {
    try {
      if (!quiet) setLoading(true);
      setTableLoadError("");
      if (!isAdminTablesPage && !serverLookupId) {
        throw new Error("Your server employee ID is missing. Please sign in again.");
      }
      const res = isAdminTablesPage
        ? await api.get("/server-tables")
        : await api.get(`/server-tables/server/${encodeURIComponent(serverLookupId)}`);
      if (!res.data?.success || !Array.isArray(res.data.tables)) {
        throw new Error(res.data?.message || "Table data was invalid.");
      }
      setTables(res.data.tables);
      await Promise.all([fetchKitchenOrders(), fetchActiveBills()]);
    } catch (error) {
      console.error("Error loading server tables:", error);
      const message = error.response?.data?.message || error.message || "Failed to load server tables";
      setTableLoadError(message);
      toast.error(message);
    } finally {
      if (!quiet) setLoading(false);
    }
  };

  useEffect(() => {
    fetchTables();
    const interval = window.setInterval(() => {
      fetchTables({ quiet: true });
    }, 10000);
    return () => window.clearInterval(interval);
  }, []);

  const handleOpenAddModal = () => {
    setFormData({
      table_number: "",
      no_of_seats: "",
      status: "Available",
      image_url: "",
    });
    setTableImageFile(null);
    setEditingTable(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEditModal = (table) => {
    setFormData({
      table_number: table.table_number || "",
      no_of_seats: table.no_of_seats || "",
      status: table.status || "Available",
      image_url: table.image_url || "",
    });
    setTableImageFile(null);
    setEditingTable(table);
    setIsAddModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const tableNumber = String(formData.table_number || "").trim();
    const seats = Number(formData.no_of_seats);

    if (!tableNumber) {
      toast.error("Please enter a valid table number");
      return;
    }

    if (!formData.no_of_seats || Number.isNaN(seats) || seats <= 0 || !Number.isInteger(seats)) {
      toast.error("Number of seats must be a positive whole number");
      return;
    }

    try {
      setSubmitting(true);
      let imageUrl = formData.image_url;
      if (tableImageFile) {
        const uploadData = new FormData();
        uploadData.append("folder", "tables");
        uploadData.append("file", tableImageFile);
        const uploadResponse = await api.post("/upload", uploadData);
        imageUrl = uploadResponse.data?.url;
        if (!imageUrl) throw new Error("The image upload did not return an image URL.");
      }

      if (editingTable) {
        const idToUpdate = editingTable.table_id || editingTable.id;
        const res = await api.put(`/server-tables/${idToUpdate}`, {
          table_number: tableNumber,
          no_of_seats: seats,
          image_url: imageUrl || null,
          status: formData.status,
          user_id: userProfile?.user_id,
        });
        if (res.data?.success) {
          toast.success("Table updated successfully!");
          setIsAddModalOpen(false);
          fetchTables();
        }
      } else {
        const res = await api.post("/server-tables", {
          table_number: tableNumber,
          no_of_seats: seats,
          image_url: imageUrl || null,
          status: formData.status,
          user_id: userProfile?.user_id,
        });
        if (res.data?.success) {
          toast.success(`Table "${tableNumber}" added successfully!`);
          setIsAddModalOpen(false);
          fetchTables();
        }
      }
    } catch (error) {
      console.error("Save table error:", error);
      toast.error(error.response?.data?.message || "Operation failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (table) => {
    const tableIdentifier = table.table_id || table.id;
    if (!window.confirm(`Are you sure you want to delete table "${table.table_number}"?`)) {
      return;
    }

    try {
      const res = await api.delete(`/server-tables/${tableIdentifier}`);
      if (res.data?.success) {
        toast.success(`Table "${table.table_number}" deleted successfully`);
        fetchTables();
      }
    } catch (error) {
      console.error("Delete table error:", error);
      toast.error(error.response?.data?.message || "Failed to delete table");
    }
  };

  const handleQuickStatusChange = async (table, newStatus) => {
    if (table.status === newStatus) return;
    const tableIdentifier = table.table_id || table.id;
    try {
      const res = await api.put(`/server-tables/${tableIdentifier}`, {
        status: newStatus,
        user_id: userProfile?.user_id,
      });
      if (res.data?.success) {
        toast.success(`Table ${table.table_number} marked as ${newStatus}`);
        setTables((prev) =>
          prev.map((t) => (t.id === table.id ? { ...t, status: newStatus } : t))
        );
      }
    } catch (error) {
      console.error("Status change error:", error);
      toast.error("Failed to update status");
    }
  };

  const handleUnassignTable = async (table) => {
    if (!table.assigned_server_id) return;
    if (
      !window.confirm(
        `Are you sure you want to unassign Table "${table.table_number}" from ${table.assigned_server_name || "the server"}?`
      )
    ) {
      return;
    }

    try {
      const res = await api.post("/server-tables/unassign", {
        table_id: table.table_id || table.id,
        user_id: userProfile?.user_id,
      });
      if (res.data?.success) {
        toast.success(`Table "${table.table_number}" unassigned successfully`);
        fetchTables();
      }
    } catch (error) {
      console.error("Unassign table error:", error);
      toast.error(error.response?.data?.message || "Failed to unassign table");
    }
  };

  const handleMarkServed = async (orderId, tableNumber) => {
    if (!orderId) return;
    setUpdatingOrderId(orderId);
    try {
      const res = await api.patch(`/kitchen-orders/${encodeURIComponent(orderId)}/status`, {
        status: "Served",
      });
      if (res.data?.success) {
        toast.success(`Table ${tableNumber ? `"${tableNumber}"` : ""} order marked as Served!`);
        setKitchenOrders((prev) =>
          prev.map((o) =>
            (o.kitchen_order_id === orderId || o.order_id === orderId)
              ? { ...o, status: "Served" }
              : o
          )
        );
      }
    } catch (err) {
      console.error("Failed to mark order as served:", err);
      toast.error(err.response?.data?.message || "Failed to mark order as served");
    } finally {
      setUpdatingOrderId("");
    }
  };

  const getTableActiveOrder = (table) => {
    if (!kitchenOrders || kitchenOrders.length === 0) return null;
    const tId = table.table_id || table.id;
    const tNum = String(table.table_number || "").trim().toLowerCase();
    return kitchenOrders.find((order) => {
      const isCurrentTable =
        (order.table_id && (String(order.table_id) === String(tId) || String(order.table_id) === String(table.id))) ||
        (order.table_number && String(order.table_number).trim().toLowerCase() === tNum);
      const isNotCompleted = order.status !== "Served" && order.status !== "Cancelled";
      return isCurrentTable && isNotCompleted;
    });
  };

  const readyToServeOrders = useMemo(() => {
    if (!kitchenOrders) return [];
    return kitchenOrders.filter((o) => o.status === "Ready to Serve");
  }, [kitchenOrders]);

  const getTableActiveBill = (table) => {
    if (!activeBills || activeBills.length === 0) return null;
    const tId = table.table_id || table.id;
    const tNum = String(table.table_number || "").trim().toLowerCase();
    return activeBills.find((b) =>
      (b.table_id && (String(b.table_id) === String(tId) || String(b.table_id) === String(table.id))) ||
      (b.table_number && String(b.table_number).trim().toLowerCase() === tNum)
    );
  };

  const handleOpenBillModal = async (tableOrBill) => {
    try {
      setLoadingBillDetails(true);
      let billId = tableOrBill.bill_id;
      if (!billId) {
        const found = getTableActiveBill(tableOrBill);
        billId = found?.bill_id;
      }
      if (!billId) {
        const tId = tableOrBill.table_id || tableOrBill.id;
        const res = await api.get(`/table-bills/active/${tId}`);
        if (res.data?.bill) {
          setViewingBill(res.data.bill);
          setSettleDiscount(res.data.bill.discount || 0);
          setPaymentMethod(res.data.bill.payment_method || "Cash");
          return;
        }
        toast.error("No active bill found for this table");
        return;
      }

      const res = await api.get(`/table-bills/${billId}`);
      if (res.data?.bill) {
        setViewingBill(res.data.bill);
        setSettleDiscount(res.data.bill.discount || 0);
        setPaymentMethod(res.data.bill.payment_method || "Cash");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Could not load bill details");
    } finally {
      setLoadingBillDetails(false);
    }
  };

  useEffect(() => {
    const billId = location.state?.openBillId;
    if (!billId || loading) return;
    handleOpenBillModal({ bill_id: billId });
    navigate(location.pathname, { replace: true, state: null });
  }, [location.pathname, location.state, loading, navigate]);

  const handleSettleBill = async () => {
    if (!viewingBill || settleLock.current) return;
    settleLock.current = true;
    try {
      setSettlingBill(true);
      const res = await api.post(`/table-bills/${viewingBill.bill_id}/settle`, {
        payment_method: paymentMethod,
        discount: Number(settleDiscount) || 0,
      });
      if (res.data?.success) {
        toast.success(`Bill #${viewingBill.bill_number} settled for Table ${viewingBill.table_number}. Table is now Available!`);
        setViewingBill(null);
        fetchTables();
        fetchActiveBills();
        fetchKitchenOrders();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to settle bill");
    } finally {
      settleLock.current = false;
      setSettlingBill(false);
    }
  };

  const copyBillNumber = (billNumber, event) => {
    event?.stopPropagation();
    if (!billNumber) return;
    navigator.clipboard?.writeText(billNumber);
    toast.success(`Copied #${billNumber}`);
  };

  const handlePrintReceipt = () => {
    if (!viewingBill) return;
    const printWindow = window.open("", "_blank", "width=420,height=650");
    if (!printWindow) {
      window.print();
      return;
    }
    const grandTotal = Math.max(0, Number(viewingBill.subtotal || 0) + Number(viewingBill.tax_amount || 0) - (Number(settleDiscount) || 0));
    const tableDisplay = Array.isArray(viewingBill.merged_table_numbers) && viewingBill.merged_table_numbers.length > 1
      ? viewingBill.merged_table_numbers.map((n) => `Table ${n}`).join(" + ")
      : `Table ${viewingBill.table_number}`;

    const itemsHtml = billItems.map((item) => {
      const customizations = Object.entries(item.selected_customizations || {}).flatMap(([group, selection]) => {
        const options = Array.isArray(selection) ? selection : [selection];
        return options.filter(Boolean).map((option) => `${group === "__custom_request__" ? "Custom" : group}: ${option}`);
      });
      const itemOptions = [
        ...(Array.isArray(item.selected_addons) ? item.selected_addons : []),
        ...customizations,
      ];
      return `
        <tr>
          <td style="padding: 6px 0; text-align: left; vertical-align: top;">
            <div style="font-weight: 700; color: #111;">${item.food_name}</div>
            ${itemOptions.length ? `<div style="font-size: 10px; color: #666; margin-top: 1px;">${itemOptions.join(" · ")}</div>` : ''}
            <div style="font-size: 11px; color: #555; margin-top: 2px;">₹${Number(item.unit_price).toFixed(2)} × ${item.quantity}</div>
          </td>
          <td style="padding: 6px 0; text-align: right; font-weight: 700; font-family: monospace; font-size: 12px; vertical-align: top;">
            ₹${Number(item.total_price).toFixed(2)}
          </td>
        </tr>
      `;
    }).join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Receipt - Bill #${viewingBill.bill_number}</title>
          <style>
            @page { size: auto; margin: 5mm; }
            * { box-sizing: border-box; }
            body {
              font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
              margin: 0;
              padding: 16px;
              color: #111;
              font-size: 12px;
              line-height: 1.4;
              max-width: 320px;
              margin: 0 auto;
            }
            .center { text-align: center; }
            .divider { border-top: 1px dashed #aaa; margin: 10px 0; }
            .double-divider { border-top: 2px solid #222; margin: 10px 0; }
            table { width: 100%; border-collapse: collapse; }
            .totals-table td { padding: 3px 0; }
            .grand-total td { font-size: 15px; font-weight: 900; padding-top: 6px; }
            @media print {
              body { padding: 0; max-width: 100%; }
              .no-print { display: none; }
            }
          </style>
        </head>
        <body>
          <div class="center">
            <h2 style="margin: 0 0 2px 0; font-size: 18px; font-weight: 900; letter-spacing: -0.5px;">BUY FOODS RESTAURANT</h2>
            <p style="margin: 0; font-size: 11px; color: #555; text-transform: uppercase; letter-spacing: 1px;">Fresh Food Welcome</p>
            <div class="divider"></div>
            <p style="margin: 2px 0; font-size: 12px; font-weight: 800; letter-spacing: 0.5px;">TABLE DINING RECEIPT</p>
            <p style="margin: 2px 0; font-size: 11px; font-family: monospace; color: #444;">#${viewingBill.bill_number}</p>
          </div>
          <div class="divider"></div>
          <table style="font-size: 11px;">
            <tr>
              <td style="color: #666;">Table:</td>
              <td style="text-align: right; font-weight: 800; color: #111;">${tableDisplay}</td>
            </tr>
            <tr>
              <td style="color: #666;">Server:</td>
              <td style="text-align: right; font-weight: 600;">${viewingBill.server_name || "Assigned Server"}</td>
            </tr>
            <tr>
              <td style="color: #666;">Date:</td>
              <td style="text-align: right;">${new Date(viewingBill.created_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</td>
            </tr>
            <tr>
              <td style="color: #666;">Payment:</td>
              <td style="text-align: right; font-weight: 700;">${paymentMethod}</td>
            </tr>
          </table>
          <div class="divider"></div>
          <table>
            <thead>
              <tr style="border-bottom: 1px solid #ddd; font-size: 10px; color: #666; text-transform: uppercase;">
                <th style="text-align: left; padding-bottom: 4px;">Item Description</th>
                <th style="text-align: right; padding-bottom: 4px;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHtml}
            </tbody>
          </table>
          <div class="double-divider"></div>
          <table class="totals-table">
            <tr>
              <td style="color: #555;">Subtotal (${viewingBill.total_items_count || billItems.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0)} items):</td>
              <td style="text-align: right; font-family: monospace; font-weight: 600;">₹${Number(viewingBill.subtotal || 0).toFixed(2)}</td>
            </tr>
            <tr>
              <td style="color: #555;">GST (${Number(viewingBill.tax_rate ?? 5).toFixed(2)}%):</td>
              <td style="text-align: right; font-family: monospace; font-weight: 600;">₹${Number(viewingBill.tax_amount || 0).toFixed(2)}</td>
            </tr>
            ${Number(settleDiscount) > 0 ? `
              <tr>
                <td style="color: #b91c1c;">Discount Applied:</td>
                <td style="text-align: right; font-family: monospace; font-weight: 700; color: #b91c1c;">-₹${Number(settleDiscount).toFixed(2)}</td>
              </tr>
            ` : ''}
            <tr class="grand-total">
              <td style="border-top: 1px dashed #999;">Grand Total:</td>
              <td style="text-align: right; border-top: 1px dashed #999; font-family: monospace;">₹${grandTotal.toFixed(2)}</td>
            </tr>
          </table>
          <div class="divider"></div>
          <div class="center" style="margin-top: 12px; font-size: 11px; color: #666;">
            <p style="margin: 0; font-weight: 600;">Thank you for dining with us!</p>
            <p style="margin: 2px 0 0 0;">Hope to see you again soon.</p>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  const currentUserName = userProfile?.name || userProfile?.displayName || userProfile?.full_name || userProfile?.username;
  const getDisplayStatus = (table) => {
    const storedStatus = String(table.status || "Available").trim().toLowerCase();
    if (getTableActiveBill(table) || storedStatus === "occupied") return "Occupied";
    if (Number(table.reservation_is_active) === 1) return "Reserved";
    if (storedStatus === "reserved") return "Available";
    return table.status || "Available";
  };
  const getReservationSchedule = (table) => {
    if (!table.next_reservation_date) return null;
    return {
      date: formatReservationDate(table.next_reservation_date),
      start: formatReservationTime(table.next_reservation_start_time),
      end: formatReservationTime(table.next_reservation_end_time),
    };
  };

  const selectTableForOrder = async (table) => {
    if (orderLock.current) return;
    const tableStatus = getDisplayStatus(table);
    if (tableStatus === "Occupied" || getTableActiveBill(table)) {
      await handleOpenBillModal(table);
      return;
    }
    if (tableStatus !== "Available") {
      toast.error(`Table ${table.table_number} is ${tableStatus.toLowerCase()} and cannot be selected.`);
      return;
    }
    if (!table.table_id) {
      toast.error("This table is missing its ID and cannot be checked for an active bill.");
      return;
    }
    orderLock.current = true;
    try {
      const activeBillResponse = await api.get(`/table-bills/active/${encodeURIComponent(table.table_id)}`);
      if (activeBillResponse.data?.bill) {
        setActiveBills((previous) => [
          activeBillResponse.data.bill,
          ...previous.filter((bill) => bill.bill_id !== activeBillResponse.data.bill.bill_id),
        ]);
        await handleOpenBillModal({ bill_id: activeBillResponse.data.bill.bill_id });
        return;
      }
      navigate("/server/foods", {
        state: {
          returnPath: isAdminTablesPage ? "/admin/billing" : "/server",
          selectedTable: {
            id: table.id ?? null,
            table_id: table.table_id,
            table_number: table.table_number,
            no_of_seats: table.no_of_seats,
          },
        },
      });
    } catch (error) {
      console.error("Could not verify table bill before starting an order:", error);
      toast.error(error.response?.data?.message || "Could not verify this table's active bill. Please try again.");
    } finally {
      orderLock.current = false;
    }
  };

  const handleAddItemsToActiveBill = (table) => {
    const tableId = table.table_id || table.id;
    if (getDisplayStatus(table) !== "Occupied" || !getTableActiveBill(table)) {
      toast.error("This table does not have an active bill for additional items.");
      return;
    }
    if (!tableId) {
      toast.error("This table is missing its ID and cannot be selected.");
      return;
    }
    navigate("/server/foods", {
      state: {
        returnPath: "/server",
        selectedTable: {
          id: table.id ?? null,
          table_id: tableId,
          table_number: table.table_number,
          no_of_seats: table.no_of_seats,
        },
      },
    });
  };

  const openMergeTables = async () => {
    setMergePrimaryTableId("");
    setMergeSecondaryTableIds([]);
    setMergeConfirmationOpen(false);
    setMergeTablesOpen(true);
    setLoadingMergeTables(true);
    try {
      await fetchTables({ quiet: true });
    } finally {
      setLoadingMergeTables(false);
    }
  };

  const toggleMergeTable = (table) => {
    const tableId = String(table.table_id || "");
    if (getDisplayStatus(table) !== "Occupied" || !getTableActiveBill(table)) return;

    if (tableId === mergePrimaryTableId) {
      setMergePrimaryTableId(mergeSecondaryTableIds[0] || "");
      setMergeSecondaryTableIds((ids) => ids.slice(1));
      return;
    }
    if (mergeSecondaryTableIds.includes(tableId)) {
      setMergeSecondaryTableIds((ids) => ids.filter((id) => id !== tableId));
      return;
    }
    if (!mergePrimaryTableId) {
      setMergePrimaryTableId(tableId);
      return;
    }
    setMergeSecondaryTableIds((ids) => [...ids, tableId]);
  };

  const makeMergeTablePrimary = (tableId) => {
    if (tableId === mergePrimaryTableId) return;
    setMergeSecondaryTableIds((ids) => [
      mergePrimaryTableId,
      ...ids.filter((id) => id !== tableId),
    ]);
    setMergePrimaryTableId(tableId);
  };

  const confirmTableMerge = async () => {
    if (mergingTables || !mergePrimaryTableId || !mergeSecondaryTableIds.length) return;
    setMergingTables(true);
    try {
      const response = await api.post("/table-bills/merge", {
        primary_table_id: mergePrimaryTableId,
        merge_table_ids: mergeSecondaryTableIds,
      });
      if (!response.data?.success || !response.data.bill) {
        throw new Error(response.data?.message || "The tables could not be merged.");
      }

      toast.success(response.data.message || "Tables merged successfully.");
      setMergeTablesOpen(false);
      setMergeConfirmationOpen(false);
      setMergePrimaryTableId("");
      setMergeSecondaryTableIds([]);
      setViewingBill(response.data.bill);
      setSettleDiscount(response.data.bill.discount || 0);
      await fetchTables({ quiet: true });
    } catch (error) {
      console.error("Could not merge table bills:", error);
      toast.error(error.response?.data?.message || error.message || "Could not merge tables. Please refresh and try again.");
    } finally {
      setMergingTables(false);
    }
  };

  const baseTables = tables;

  // Filtered tables
  const filteredTables = useMemo(() => {
    return baseTables.filter((table) => {
      const activeOrder = getTableActiveOrder(table);
      const activeBill = getTableActiveBill(table);
      const searchableValues = [
        table.table_number,
        table.table_id,
        table.assigned_server_name,
        table.created_by,
        activeOrder?.order_id,
        activeOrder?.kitchen_order_id,
        activeBill?.bill_number,
        activeBill?.bill_id,
        ...(activeOrder?.items || []).flatMap((item) => [item.food_name, item.name]),
        ...(activeBill?.items || []).flatMap((item) => [item.food_name, item.name]),
      ];
      const normalizedSearchQuery = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !normalizedSearchQuery ||
        searchableValues.some((value) =>
          String(value || "").toLowerCase().includes(normalizedSearchQuery)
        );

      const matchesStatus = !isAdminTablesPage ||
        statusFilter === "all" ||
        String(getDisplayStatus(table) || "").toLowerCase() === statusFilter.toLowerCase();

      const userEmpId = userProfile?.employee_id || userProfile?.employeeId;
      const matchesAssignment =
        !isAdminTablesPage ||
        assignmentFilter === "all" ||
        (assignmentFilter === "assigned" && Boolean(table.assigned_server_id)) ||
        (assignmentFilter === "unassigned" && !table.assigned_server_id) ||
        (assignmentFilter === "my-tables" && table.assigned_server_id === userEmpId);

      return matchesSearch && matchesStatus && matchesAssignment;
    });
  }, [baseTables, searchQuery, statusFilter, assignmentFilter, isAdminTablesPage, kitchenOrders, activeBills]);

  const sortedTables = useMemo(() => {
    if (isAdminTablesPage) return filteredTables;

    const getSortValue = (table) => {
      const activeOrder = getTableActiveOrder(table);
      const activeBill = getTableActiveBill(table);
      const timestamp = Date.parse(
        activeOrder?.created_at ||
        activeBill?.created_at ||
        table.created_at ||
        ""
      );
      return Number.isFinite(timestamp)
        ? timestamp
        : Number(table.id || table.table_id) || 0;
    };

    return [...filteredTables].sort((a, b) => {
      const difference = getSortValue(a) - getSortValue(b);
      return sortOrder === "latest" ? -difference : difference;
    });
  }, [filteredTables, sortOrder, kitchenOrders, activeBills, isAdminTablesPage]);

  const getTableMenuUrl = (table) => {
    const menuUrl = new URL(window.location.href);
    const tableNumber = String(table.table_number || table.table_id || table.id || "");
    menuUrl.hash = `/menu?${new URLSearchParams({ table: tableNumber }).toString()}`;
    return menuUrl.toString();
  };

  const openTableQr = (table) => {
    setQrTable(table);
    setQrCodesOpen(true);
  };

  const handlePrintTableQrs = () => {
    const tablesToPrint = qrTable ? [qrTable] : baseTables;
    const qrCodes = qrPrintRef.current?.querySelectorAll("svg");
    if (!qrCodes || qrCodes.length !== tablesToPrint.length) {
      toast.error("Table QR codes are not ready to print. Please try again.");
      return;
    }

    const printWindow = window.open("", "_blank", "width=900,height=700");
    if (!printWindow) {
      toast.error("Allow pop-ups to print the table QR codes.");
      return;
    }

    const qrCards = tablesToPrint.map((table, index) => {
      const tableNumber = escapeHtmlForPrint(table.table_number || table.table_id || table.id || "");
      return `
        <article class="qr-card">
          ${qrCodes[index].outerHTML}
          <h2>Table ${tableNumber}</h2>
          <p>Scan to view our menu</p>
        </article>
      `;
    }).join("");

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Restaurant Table QR Codes</title>
          <style>
            * { box-sizing: border-box; }
            body { margin: 0; padding: 20px; font-family: Arial, sans-serif; color: #1f3228; }
            h1 { margin: 0 0 18px; text-align: center; font-size: 22px; }
            .qr-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
            .qr-card { display: flex; min-height: 230px; flex-direction: column; align-items: center; justify-content: center; border: 1px solid #d5ddd7; border-radius: 12px; padding: 16px; text-align: center; break-inside: avoid; }
            .qr-card svg { width: 140px; height: 140px; }
            .qr-card h2 { margin: 10px 0 3px; font-size: 17px; }
            .qr-card p { margin: 0; color: #66736a; font-size: 12px; }
            @page { margin: 12mm; }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <h1>Scan to View Our Menu</h1>
          <main class="qr-grid">${qrCards}</main>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 250);
  };

  // Statistics
  const stats = useMemo(() => {
    const total = baseTables.length;
    const available = baseTables.filter((t) => getDisplayStatus(t) === "Available").length;
    const occupied = baseTables.filter((t) => getDisplayStatus(t) === "Occupied").length;
    const reserved = baseTables.filter((t) => getDisplayStatus(t) === "Reserved").length;
    const assigned = baseTables.filter((t) => Boolean(t.assigned_server_id)).length;
    const unassigned = baseTables.length - assigned;
    const totalSeats = baseTables.reduce((sum, t) => sum + Number(t.no_of_seats || 0), 0);
    return { total, available, occupied, reserved, assigned, unassigned, totalSeats };
  }, [baseTables]);

  return (
    <div className={isAdminTablesPage ? "min-h-screen bg-[#f2f3f0] p-4 md:p-6" : "space-y-6"}>
      <div className={isAdminTablesPage ? "mx-auto max-w-[1500px] space-y-6" : "space-y-6"}>
      {isAdminTablesPage && (
      <div className="mb-5 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            {!isAdminTablesPage && <div className="p-2 rounded-xl bg-[#1f3228] text-[#d4a843]">
              <UtensilsCrossed className="w-5 h-5" />
            </div>}
            <div>
              <h1 className={isAdminTablesPage ? "text-[2.1rem] font-bold tracking-[-0.05em] text-[#1f1d1b]" : "text-xl sm:text-2xl font-bold text-gray-900 font-serif"}>
                {isAdminTablesPage ? "Tables" : "My Assigned Tables"}
              </h1>
              {isAdminTablesPage && (
                <p className="mt-2 text-[13px] text-[#646464]">
                  Dashboard <span className="mx-2 text-[#9a9a9a]">&gt;</span> <span className="font-medium text-[#2a2a2a]">Tables</span>
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          {isAdminTablesPage && (
            <>
              <button
                type="button"
                onClick={() => {
                  setQrTable(null);
                  setQrCodesOpen(true);
                }}
                disabled={loading || baseTables.length === 0}
                title="Generate QR codes for all tables"
                className="inline-flex h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#dfe2e5] bg-white px-3 text-sm font-semibold text-[#1a3c36] transition hover:bg-[#faf9f8] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <QrCode className="h-4 w-4" />
                <span>Table QR Codes</span>
              </button>
              <button
                type="button"
                onClick={fetchTables}
                title="Refresh tables"
                className="flex h-[46px] w-[46px] cursor-pointer items-center justify-center rounded-xl border border-[#dfe2e5] bg-white text-gray-600 transition hover:bg-[#faf9f8]"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
              </button>
            </>
          )}
        </div>
      </div>
      )}

      {/* Ready to Serve Alert Banner for Servers */}
      {!isAdminTablesPage && readyToServeOrders.length > 0 && (
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white p-4 rounded-2xl shadow-md border border-emerald-400/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/20 backdrop-blur-md rounded-xl text-white">
              <Bell className="w-5 h-5 animate-bounce" />
            </div>
            <div>
              <h4 className="font-bold text-sm sm:text-base flex items-center gap-2">
                Order Ready for Pickup! 🔔
                <span className="bg-white text-emerald-800 text-xs font-bold px-2 py-0.5 rounded-full">
                  {readyToServeOrders.length} {readyToServeOrders.length === 1 ? "Order" : "Orders"}
                </span>
              </h4>
              <p className="text-xs text-emerald-100 mt-0.5">
                The kitchen has finished cooking for Table(s):{" "}
                <span className="font-bold text-white underline">
                  {readyToServeOrders
                    .map((o) => o.table_number || "Order #" + (o.order_id || o.kitchen_order_id))
                    .join(", ")}
                </span>
                . Please collect from the chef and serve to guests.
              </p>
            </div>
          </div>
        </div>
      )}

      {!isAdminTablesPage && tableLoadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <span>{tableLoadError}</span>
          <button type="button" onClick={fetchTables} className="font-bold underline">Try again</button>
        </div>
      )}

      {/* Stats Cards */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: isAdminTablesPage ? "Total Tables" : "My Assigned Tables",
            value: stats.total,
            icon: Layers,
            bg: "bg-[#22c55e]",
            tone: "bg-gradient-to-tr from-orange-500 to-amber-400 text-white shadow-orange-500/25",
            accentColor: "#f97316",
            glowColor: "#fb923c",
            hint: isAdminTablesPage ? "Dining tables" : "Assigned to station",
          },
          {
            title: "Available",
            value: stats.available,
            icon: CheckCircle2,
            bg: "bg-[#3b82f6]",
            tone: "bg-gradient-to-tr from-emerald-600 to-teal-400 text-white shadow-emerald-500/25",
            accentColor: "#10b981",
            glowColor: "#34d399",
            hint: "Ready for guests",
          },
          {
            title: "Occupied",
            value: stats.occupied,
            icon: Clock,
            bg: "bg-[#f59e0b]",
            tone: "bg-gradient-to-tr from-blue-600 to-cyan-400 text-white shadow-blue-500/25",
            accentColor: "#3b82f6",
            glowColor: "#60a5fa",
            hint: "Currently in use",
          },
          {
            title: "Total Seats",
            value: stats.totalSeats,
            icon: Armchair,
            bg: "bg-[#8b5cf6]",
            tone: "bg-gradient-to-tr from-violet-600 to-purple-400 text-white shadow-purple-500/25",
            accentColor: "#8b5cf6",
            glowColor: "#a78bfa",
            hint: "Dining capacity",
          },
        ].map(({ title, value, icon: Icon, bg, tone, accentColor, glowColor, hint }) => (
          <article
            key={title}
            className={isAdminTablesPage
              ? `relative flex min-h-[140px] min-w-0 flex-col justify-between overflow-hidden rounded-xl border border-transparent ${bg} p-4 text-white shadow-[0_2px_10px_rgba(20,56,34,0.08)] sm:p-5`
              : "group relative flex min-h-[140px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_4px_20px_-4px_rgba(0,0,0,0.05)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_12px_24px_-6px_rgba(0,0,0,0.1)] sm:p-5"}
          >
            {!isAdminTablesPage && (
              <div
                className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 rounded-full opacity-20 blur-2xl transition-all duration-500 group-hover:scale-150 group-hover:opacity-35"
                style={{ backgroundColor: glowColor }}
              />
            )}
            <div className={`relative z-10 flex items-start ${isAdminTablesPage ? "gap-3" : "justify-between gap-3"}`}>
              {isAdminTablesPage && (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-white/20 shadow-sm">
                  <Icon size={24} strokeWidth={2.2} className="text-white" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h3 className={isAdminTablesPage ? "mb-1 truncate text-[12px] font-semibold opacity-90" : "truncate text-[11px] font-bold uppercase tracking-wider text-slate-500"}>{title}</h3>
                <div className={isAdminTablesPage ? "text-[26px] font-extrabold leading-none tracking-tight" : "mt-2.5 truncate text-[23px] font-black tracking-tight text-slate-800 sm:text-[27px]"}>{value}</div>
              </div>
              {!isAdminTablesPage && (
                <div className={`relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-sm transition-transform duration-300 group-hover:scale-110 ${tone}`}>
                  <Icon size={24} strokeWidth={2.3} />
                </div>
              )}
            </div>
            <div className={isAdminTablesPage ? "relative z-10 mt-5 flex items-center gap-2" : "relative z-10 mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs"}>
              <div className={isAdminTablesPage ? "contents" : "flex min-w-0 items-center gap-1.5"}>
                <span className={isAdminTablesPage ? "inline-flex items-center gap-1 rounded-md bg-white/25 px-1.5 py-0.5 text-[11px] font-bold" : "inline-flex shrink-0 items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-600 ring-1 ring-inset ring-emerald-500/20"}>
                  Live
                </span>
                <span className={isAdminTablesPage ? "truncate text-[11px] font-medium opacity-75" : "truncate font-medium text-slate-500"}>{hint}</span>
              </div>
              {!isAdminTablesPage && <span className="h-2 w-2 shrink-0 rounded-full shadow-sm" style={{ backgroundColor: accentColor }} />}
            </div>
            {!isAdminTablesPage && (
              <div
                className="absolute bottom-0 left-0 h-[3px] w-0 transition-all duration-300 group-hover:w-full"
                style={{ backgroundColor: accentColor }}
              />
            )}
          </article>
        ))}
      </div>

      {/* Filter and Search Bar */}
      <div className={isAdminTablesPage ? "flex flex-col gap-3 rounded-[18px] border border-[#e7e0d8] bg-white p-4 shadow-[0_1px_0_rgba(16,24,40,0.02)] lg:flex-row lg:items-center lg:justify-between" : "flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-gray-100 shadow-sm"}>
        <div className={isAdminTablesPage ? "flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center" : "contents"}>
          <div className={`relative flex-1 ${isAdminTablesPage ? "max-w-md" : "min-w-0 sm:max-w-[480px]"}`}>
            <Search className={`absolute top-1/2 -translate-y-1/2 text-gray-400 ${isAdminTablesPage ? "left-3 w-4 h-4" : "left-4 w-5 h-5"}`} />
            <input
              type="text"
              placeholder={isAdminTablesPage ? "Search by table number or server..." : "Search table, ticket, food..."}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={isAdminTablesPage ? "h-[46px] w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] pl-10 pr-3 text-[14px] text-[#2d2d2d] outline-none placeholder:text-[#8a8a8a] focus:border-[#d2bc8a]" : "h-[58px] w-full rounded-2xl border border-[#dfe2e5] bg-[#faf9f8] pl-12 pr-4 text-[15px] text-[#2d2d2d] outline-none placeholder:text-[#8a8a8a] focus:border-[#FF5A00]"}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
          {!isAdminTablesPage && (
            <span className="mr-2 whitespace-nowrap text-sm font-medium text-[#51605c]" aria-live="polite">
              {filteredTables.length} of {baseTables.length}
            </span>
          )}
          {/* Status filter tabs */}
          {isAdminTablesPage && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-[46px] rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-3 text-[14px] font-medium text-[#2d2d2d] outline-none focus:border-[#d2bc8a]"
            >
              <option value="all">All Statuses ({baseTables.length})</option>
              <option value="Available">Available ({stats.available})</option>
              <option value="Occupied">Occupied ({stats.occupied})</option>
              <option value="Reserved">Reserved ({stats.reserved})</option>
              <option value="Maintenance">Maintenance</option>
            </select>
          )}

          {/* Assignment filter (Admin only) */}
          {isAdminTablesPage && (
            <select
              value={assignmentFilter}
              onChange={(e) => setAssignmentFilter(e.target.value)}
              className="h-[46px] rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-3 text-[14px] font-medium text-[#2d2d2d] outline-none focus:border-[#d2bc8a]"
            >
              <option value="all">All Assignments ({tables.length})</option>
              <option value="assigned">Assigned ({stats.assigned || 0})</option>
              <option value="unassigned">Unassigned ({stats.unassigned || 0})</option>
            </select>
          )}

          {!isAdminTablesPage && (
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value)}
              className="h-[58px] min-w-[170px] rounded-2xl border border-[#dfe2e5] bg-white px-4 text-[15px] font-medium text-[#2d2d2d] outline-none focus:border-[#d2bc8a]"
              aria-label="Sort tables"
            >
              <option value="latest">Sort by: Latest</option>
              <option value="oldest">Sort by: Oldest</option>
            </select>
          )}

          {!isAdminTablesPage && (
            <button
              type="button"
              onClick={openMergeTables}
              className="inline-flex h-[58px] items-center justify-center gap-2 rounded-2xl border border-orange-200 bg-orange-50 px-4 text-sm font-bold text-orange-800 transition hover:bg-orange-100"
            >
              <Merge className="h-4 w-4" />
              Merge Tables
            </button>
          )}

          {/* Server view mode toggle */}
          {!isAdminTablesPage && <div className="flex h-[58px] items-center overflow-hidden rounded-2xl border border-[#dfe2e5] bg-white">
            <button
              type="button"
              onClick={() => setViewMode(isAdminTablesPage ? "grid" : "table")}
              className={isAdminTablesPage
                ? `flex h-[46px] w-[46px] cursor-pointer items-center justify-center transition ${viewMode === "grid" ? "bg-[#1a3c36] text-white" : "text-[#4d4d4d] hover:bg-white"}`
                : `h-full w-[54px] cursor-pointer transition ${viewMode === "table" ? "bg-[#FF5A00] text-white" : "text-[#4d4d4d] hover:bg-orange-50"}`}
              aria-label={isAdminTablesPage ? "Card view" : "List view"}
              aria-pressed={isAdminTablesPage ? viewMode === "grid" : viewMode === "table"}
              title={isAdminTablesPage ? "Card view" : "List view"}
            >
              {isAdminTablesPage ? <LayoutGrid className="w-4 h-4" /> : <List className="mx-auto w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setViewMode(isAdminTablesPage ? "table" : "grid")}
              className={isAdminTablesPage
                ? `flex h-[46px] w-[46px] cursor-pointer items-center justify-center border-l border-[#dfe2e5] transition ${viewMode === "table" ? "bg-[#1a3c36] text-white" : "text-[#4d4d4d] hover:bg-white"}`
                : `h-full w-[54px] border-l border-[#dfe2e5] cursor-pointer transition ${viewMode === "grid" ? "bg-[#FF5A00] text-white" : "text-[#4d4d4d] hover:bg-orange-50"}`}
              aria-label={isAdminTablesPage ? "Table view" : "Grid view"}
              aria-pressed={isAdminTablesPage ? viewMode === "table" : viewMode === "grid"}
              title={isAdminTablesPage ? "Table view" : "Grid view"}
            >
              {isAdminTablesPage ? <Table2 className="w-4 h-4" /> : <LayoutGrid className="mx-auto w-5 h-5" />}
            </button>
          </div>}
          </div>
        </div>

        {isAdminTablesPage && (
          <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
            <button
              type="button"
              onClick={handleOpenAddModal}
              className="inline-flex h-[46px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1a3c36] px-4 text-[15px] font-semibold text-white shadow-[0_6px_14px_rgba(26,60,54,0.18)] transition hover:bg-[#214a42]"
            >
              <Plus className="h-4 w-4" />
              <span>Add Table</span>
            </button>
            <div className="flex h-[46px] items-center overflow-hidden rounded-xl border border-[#dfe2e5] bg-[#faf9f8]">
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`flex h-[46px] w-[46px] cursor-pointer items-center justify-center transition ${viewMode === "grid" ? "bg-[#1a3c36] text-white" : "text-[#4d4d4d] hover:bg-white"}`}
                aria-label="Card view"
                aria-pressed={viewMode === "grid"}
                title="Card view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("table")}
                className={`flex h-[46px] w-[46px] cursor-pointer items-center justify-center border-l border-[#dfe2e5] transition ${viewMode === "table" ? "bg-[#1a3c36] text-white" : "text-[#4d4d4d] hover:bg-white"}`}
                aria-label="Table view"
                aria-pressed={viewMode === "table"}
                title="Table view"
              >
                <Table2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Content: Grid or List */}
      {loading ? (
        <div className={isAdminTablesPage ? "flex flex-col items-center justify-center gap-3 rounded-[18px] border border-[#e7e0d8] bg-white p-12" : "bg-white p-12 rounded-2xl border border-gray-100 flex flex-col items-center justify-center gap-3"}>
          <Loader2 className="w-8 h-8 animate-spin text-[#d4a843]" />
          <p className="text-sm text-gray-500 font-medium">Loading server tables...</p>
        </div>
      ) : filteredTables.length === 0 ? (
        <div className={isAdminTablesPage ? "space-y-4 rounded-[18px] border border-[#e7e0d8] bg-white p-12 text-center" : "bg-white p-12 rounded-2xl border border-gray-100 text-center space-y-4"}>
          <div className="w-16 h-16 rounded-full bg-[#1f3228]/10 text-[#1f3228] flex items-center justify-center mx-auto">
            <UtensilsCrossed className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-800">
              {isAdminTablesPage ? "No tables found" : "No tables assigned to you"}
            </h3>
            <p className="text-sm text-gray-500 max-w-sm mx-auto mt-1">
              {isAdminTablesPage
                ? (searchQuery || statusFilter !== "all"
                    ? "No server tables match your filter criteria. Try clearing search."
                    : "No server tables have been added yet. Click 'Add Table' to create your first dining table.")
                : (searchQuery
                    ? "No assigned tables match your filter criteria. Try clearing search or status filter."
                    : "You do not have any dining tables assigned to your station yet. Your restaurant administrator will assign tables to you.")}
            </p>
          </div>
          {isAdminTablesPage && !searchQuery && statusFilter === "all" && (
            <button
              onClick={handleOpenAddModal}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1a3c36] px-4 py-2 text-sm font-semibold text-white shadow transition hover:bg-[#214a42]"
            >
              <Plus className="w-4 h-4" />
              Add First Table
            </button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        /* GRID VIEW */
        <div className={`grid grid-cols-1 gap-4 sm:grid-cols-2 ${isAdminTablesPage ? "rounded-[18px] lg:grid-cols-3 xl:grid-cols-4" : ""}`}>
          {sortedTables.map((table) => {
            const displayStatus = getDisplayStatus(table);
            const config = statusConfig[displayStatus] || statusConfig.Available;
            const reservationSchedule = getReservationSchedule(table);
            const activeOrder = getTableActiveOrder(table);
            const activeBill = getTableActiveBill(table);
            const isReady = activeOrder?.status === "Ready to Serve";
            return (
              <div
                key={table.table_id || table.id}
                className={
                  isAdminTablesPage
                    ? "relative flex flex-col justify-between rounded-xl border border-[#e7e0d8] bg-white p-5 shadow-sm transition hover:shadow-md"
                    : `bg-white rounded-2xl border shadow-sm hover:shadow-md transition p-5 flex flex-col justify-between relative group ${
                        isReady
                          ? "border-emerald-400 ring-2 ring-emerald-500/40 bg-emerald-50/20"
                          : "border-gray-100"
                      }`
                }
              >
                <div>
                  {/* Top Bar: Table Number & Status */}
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        {table.image_url && isAdminTablesPage ? (
                          <img
                            src={table.image_url}
                            alt={`${table.table_number} table`}
                            className="h-10 w-10 rounded-xl object-cover"
                          />
                        ) : (
                          <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                            isAdminTablesPage
                              ? "bg-[#1f3228] text-[#d4a843]"
                              : displayStatus === "Occupied"
                                ? "bg-orange-100 text-orange-700"
                                : displayStatus === "Reserved"
                                  ? "bg-blue-100 text-blue-700"
                                  : "bg-emerald-100 text-emerald-800"
                          }`}>
                            {isAdminTablesPage ? (
                              <span className="font-serif text-base font-bold">{table.table_number.length <= 4 ? table.table_number : "#"}</span>
                            ) : (
                              <Table2 className="h-5 w-5" />
                            )}
                          </div>
                        )}
                      <div>
                        <h4 className="font-bold text-gray-900 text-base leading-tight">
                          {table.table_number}
                        </h4>
                        {isAdminTablesPage ? (
                          <span className="text-[11px] text-gray-400 font-mono">
                            ID: #{table.id}
                          </span>
                        ) : (
                          <span className="text-[11px] text-gray-400 font-medium">
                            Assigned Table
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {!isAdminTablesPage && (
                        <button
                          type="button"
                          onClick={() => openTableQr(table)}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-emerald-200 text-emerald-800 transition hover:bg-emerald-50"
                          title={`Show QR code for Table ${table.table_number}`}
                          aria-label={`Show QR code for Table ${table.table_number}`}
                        >
                          <QrCode className="h-4 w-4" />
                        </button>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${config.bg}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${config.badge}`} />
                        {displayStatus}
                      </span>
                    </div>
                  </div>

                  {reservationSchedule && (
                    <div className={`mb-3 rounded-xl border px-3 py-2 text-xs ${Number(table.reservation_is_active) === 1 ? "border-orange-200 bg-orange-50 text-orange-900" : "border-slate-200 bg-slate-50 text-slate-700"}`}>
                      <p className="font-semibold">
                        {Number(table.reservation_is_active) === 1 ? "Reserved now" : "Next reservation"}
                        {" · "}{reservationSchedule.date}
                      </p>
                      <p className="mt-1">
                        {reservationSchedule.start}–{reservationSchedule.end}
                        {table.next_reservation_guests ? ` · ${table.next_reservation_guests} guests` : ""}
                        {table.next_reservation_customer_name ? ` · ${table.next_reservation_customer_name}` : ""}
                      </p>
                      <p className="mt-1 font-medium">{table.next_reservation_status}</p>
                    </div>
                  )}

                  {/* Seat count & Details */}
                  <div className="space-y-2 py-3 border-y border-gray-100 my-3">
                    <div className="flex items-center justify-between text-xs text-gray-600">
                      <span className="flex items-center gap-1.5 text-gray-500 font-medium">
                        <Users className="w-3.5 h-3.5 text-gray-400" />
                        Capacity:
                      </span>
                      <span className="font-bold text-gray-800 bg-gray-100 px-2 py-0.5 rounded-md">
                        {table.no_of_seats} Seats
                      </span>
                    </div>

                    {isAdminTablesPage ? (
                      <div className="flex items-center justify-between text-xs text-gray-600">
                        <span className="flex items-center gap-1.5 text-gray-500 font-medium">
                          <UtensilsCrossed className="w-3.5 h-3.5 text-gray-400" />
                          Server:
                        </span>
                        {table.assigned_server_id ? (
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px]">
                              {table.assigned_server_name || "Assigned"}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleUnassignTable(table)}
                              title="Unassign this server from table"
                              className="text-gray-400 hover:text-red-600 p-0.5 rounded transition cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-gray-400 italic text-[11px]">Unassigned</span>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center justify-between text-xs text-gray-600">
                        <span className="flex items-center gap-1.5 text-gray-500 font-medium">
                          <UtensilsCrossed className="w-3.5 h-3.5 text-[#d4a843]" />
                          Station:
                        </span>
                        <span className="font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded text-[11px]">
                          Assigned to {table.assigned_server_name || currentUserName || "you"}
                        </span>
                      </div>
                    )}
                    {!isAdminTablesPage && displayStatus === "Occupied" && (
                    <div className="flex items-center justify-between text-xs text-gray-600">
                      <span className="flex items-center gap-1.5 text-gray-500 font-medium">
                        <FileText className="h-3.5 w-3.5 text-orange-600" />
                        Active bill:
                      </span>
                      <span className="font-semibold text-orange-800">
                        {activeBill ? `#${activeBill.bill_number}` : "No active bill found"}
                      </span>
                    </div>
                    )}
                  </div>

                  {/* Active Kitchen Order Status (Server View) */}
                  {!isAdminTablesPage && activeOrder && (
                    <div
                      className={`mb-3 p-3 rounded-xl border text-xs flex flex-col gap-1.5 transition-all ${
                        activeOrder.status === "Ready to Serve"
                          ? "bg-emerald-50 border-emerald-300 text-emerald-900 shadow-sm"
                          : activeOrder.status === "Preparing"
                          ? "bg-blue-50 border-blue-200 text-blue-900"
                          : "bg-amber-50 border-amber-200 text-amber-900"
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold">
                        <span className="flex items-center gap-1.5">
                          {activeOrder.status === "Ready to Serve" && (
                            <Bell className="w-3.5 h-3.5 text-emerald-600 animate-bounce" />
                          )}
                          {activeOrder.status === "Preparing" && (
                            <Flame className="w-3.5 h-3.5 text-blue-600 animate-pulse" />
                          )}
                          {activeOrder.status === "Pending" && (
                            <Clock className="w-3.5 h-3.5 text-amber-600" />
                          )}
                          Kitchen:
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            activeOrder.status === "Ready to Serve"
                              ? "bg-emerald-600 text-white animate-pulse"
                              : activeOrder.status === "Preparing"
                              ? "bg-blue-600 text-white"
                              : "bg-amber-500 text-white"
                          }`}
                        >
                          {activeOrder.status}
                        </span>
                      </div>

                      {activeOrder.items && activeOrder.items.length > 0 && (
                        <div className="text-[11px] text-gray-600 line-clamp-1">
                          {activeOrder.items
                            .map((it) => `${it.food_name || it.name || "Item"} × ${it.quantity || 1}`)
                            .join(", ")}
                        </div>
                      )}

                      {activeOrder.status === "Ready to Serve" && (
                        <button
                          type="button"
                          disabled={
                            updatingOrderId ===
                            (activeOrder.kitchen_order_id || activeOrder.order_id)
                          }
                          onClick={() =>
                            handleMarkServed(
                              activeOrder.kitchen_order_id || activeOrder.order_id,
                              table.table_number
                            )
                          }
                          className="mt-1 w-full py-2 px-3 rounded-lg bg-[#FF5A00] hover:bg-[#E94B00] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow transition cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          {updatingOrderId ===
                          (activeOrder.kitchen_order_id || activeOrder.order_id)
                            ? "Marking as Served..."
                            : "Mark as Served ✓"}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Status Quick Switch & Actions */}
                <div className="pt-2 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-1 text-[11px]">
                    <span className="text-gray-400">Quick Status:</span>
                    <div className="flex gap-1">
                      {["Available", "Occupied", "Reserved"].map((st) => (
                        <button
                          key={st}
                          onClick={() => handleQuickStatusChange(table, st)}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium transition cursor-pointer ${
                            table.status === st
                              ? `${isAdminTablesPage ? "bg-[#1f3228]" : "bg-[#FF5A00]"} text-white shadow-sm`
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>

                  {isAdminTablesPage && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                      <button
                        type="button"
                        onClick={() => openTableQr(table)}
                        className="rounded-lg border border-emerald-200 p-1.5 text-emerald-800 transition hover:bg-emerald-50"
                        title={`Show QR code for Table ${table.table_number}`}
                        aria-label={`Show QR code for Table ${table.table_number}`}
                      >
                        <QrCode className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(table)}
                        className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition cursor-pointer"
                        title="Edit Table"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDelete(table)}
                        className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 transition cursor-pointer"
                        title="Delete Table"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  {!isAdminTablesPage && (
                    <div className="mt-2 flex flex-col gap-2">
                      {displayStatus === "Occupied" && activeBill ? (
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleAddItemsToActiveBill(table)}
                            title={`Add items to bill #${activeBill.bill_number}`}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FF5A00] px-3 py-2.5 text-sm font-semibold text-white transition hover:bg-[#E94B00]"
                          >
                            <Plus className="h-4 w-4" />
                            Add Items
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenBillModal(table)}
                            title="View the existing active bill"
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-orange-100 px-3 py-2.5 text-sm font-semibold text-orange-800 transition hover:bg-orange-200"
                          >
                            <FileText className="h-4 w-4" />
                            View Bill
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={displayStatus !== "Available"}
                          onClick={() => selectTableForOrder(table)}
                          title={displayStatus === "Available" ? "Select table and create an order" : `Table is ${displayStatus.toLowerCase()}`}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A00] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#E94B00] enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {displayStatus === "Available" ? "Select Table & Order" : displayStatus}
                          {displayStatus === "Available" && <ArrowRight className="h-4 w-4" />}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* TABLE LIST VIEW */
        <div className={isAdminTablesPage ? "overflow-hidden rounded-md border border-[#e8e4df] bg-white" : "bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className={isAdminTablesPage ? "border-b border-orange-100 bg-orange-50 text-left text-sm font-semibold text-orange-700" : "bg-orange-50 border-b border-orange-100 text-xs text-orange-700 uppercase tracking-wider font-semibold"}>
                <tr>
                  {isAdminTablesPage && <th className="py-3.5 px-4"># ID</th>}
                  <th className="py-3.5 px-4">Table Number</th>
                  <th className="py-3.5 px-4">Seats</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Reservation</th>
                  {isAdminTablesPage ? (
                    <>
                      <th className="py-3.5 px-4">Assigned Server</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </>
                  ) : (
                    <>
                      <th className="py-3.5 px-4">Assignment</th>
                      <th className="py-3.5 px-4">Kitchen Order</th>
                      <th className="py-3.5 px-4 text-right">Quick Status Update</th>
                      <th className="py-3.5 px-4 text-right">Menu</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {sortedTables.map((table) => {
                  const displayStatus = getDisplayStatus(table);
                  const config = statusConfig[displayStatus] || statusConfig.Available;
                  const reservationSchedule = getReservationSchedule(table);
                  return (
                    <tr
                      key={table.table_id || table.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      {isAdminTablesPage && (
                        <td className="py-3 px-4 font-mono font-bold text-xs text-gray-700">
                          #{table.id}
                        </td>
                      )}
                      <td className="py-3 px-4 font-semibold text-gray-900">
                        <div className="flex items-center gap-2">
                          {table.image_url ? (
                            <img
                              src={table.image_url}
                              alt={`${table.table_number} table`}
                              className="h-8 w-8 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-lg bg-[#1f3228] text-[#d4a843] flex items-center justify-center font-bold text-xs font-serif">
                              {table.table_number.length <= 4 ? table.table_number : "#"}
                            </div>
                          )}
                          <span>{table.table_number}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 font-medium text-gray-700 bg-gray-100 px-2 py-0.5 rounded-md text-xs">
                          <Users className="w-3 h-3 text-gray-500" />
                          {table.no_of_seats} Seats
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.bg}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${config.badge}`} />
                          {displayStatus}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-600">
                        {reservationSchedule ? (
                          <div>
                            <span className="font-semibold text-gray-800">
                              {Number(table.reservation_is_active) === 1 ? "Reserved now" : reservationSchedule.date}
                            </span>
                            <span className="mt-0.5 block">
                              {reservationSchedule.start}–{reservationSchedule.end}
                              {table.next_reservation_guests ? ` · ${table.next_reservation_guests} guests` : ""}
                            </span>
                            <span className="mt-0.5 block">
                              {table.next_reservation_customer_name || ""}{table.next_reservation_customer_name && table.next_reservation_status ? " · " : ""}{table.next_reservation_status || ""}
                            </span>
                          </div>
                        ) : (
                          <span className="text-gray-400">No upcoming reservations</span>
                        )}
                      </td>
                      {isAdminTablesPage ? (
                        <>
                          <td className="py-3 px-4">
                            {table.assigned_server_id ? (
                              <div className="flex items-center gap-1.5">
                                <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs">
                                  <UtensilsCrossed className="w-3 h-3 text-[#d4a843]" />
                                  {table.assigned_server_name || "Assigned"}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleUnassignTable(table)}
                                  title="Unassign server"
                                  className="text-gray-400 hover:text-red-600 p-0.5 rounded transition cursor-pointer"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <span className="text-gray-400 italic text-xs">
                                Unassigned
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setQrTable(table);
                                  setQrCodesOpen(true);
                                }}
                                className="rounded-lg border border-emerald-200 p-1.5 text-emerald-800 transition hover:bg-emerald-50"
                                title={`Show QR code for Table ${table.table_number}`}
                                aria-label={`Show QR code for Table ${table.table_number}`}
                              >
                                <QrCode className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEditModal(table)}
                                className="p-1.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 transition cursor-pointer"
                                title="Edit Table"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDelete(table)}
                                className="p-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 transition cursor-pointer"
                                title="Delete Table"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs">
                              <UtensilsCrossed className="w-3 h-3 text-[#d4a843]" />
                              Assigned to {table.assigned_server_name || currentUserName || "you"}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            {(() => {
                              const activeOrder = getTableActiveOrder(table);
                              if (!activeOrder) {
                                return <span className="text-gray-400 text-xs italic">No active order</span>;
                              }
                              return (
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                      activeOrder.status === "Ready to Serve"
                                        ? "bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold animate-pulse"
                                        : activeOrder.status === "Preparing"
                                        ? "bg-blue-100 text-blue-800 border border-blue-200"
                                        : "bg-amber-100 text-amber-800 border border-amber-200"
                                    }`}
                                  >
                                    {activeOrder.status === "Ready to Serve" && <Bell className="w-3 h-3 text-emerald-600" />}
                                    {activeOrder.status === "Preparing" && <Flame className="w-3 h-3 text-blue-600" />}
                                    {activeOrder.status === "Pending" && <Clock className="w-3 h-3 text-amber-600" />}
                                    {activeOrder.status}
                                  </span>
                                  {activeOrder.status === "Ready to Serve" && (
                                    <button
                                      type="button"
                                      disabled={updatingOrderId === (activeOrder.kitchen_order_id || activeOrder.order_id)}
                                      onClick={() => handleMarkServed(activeOrder.kitchen_order_id || activeOrder.order_id, table.table_number)}
                                      className="px-2 py-1 rounded bg-[#FF5A00] hover:bg-[#E94B00] text-white text-xs font-bold transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                    >
                                      <Check className="w-3 h-3" /> Mark Served
                                    </button>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {["Available", "Occupied", "Reserved"].map((st) => (
                                <button
                                  key={st}
                                  onClick={() => handleQuickStatusChange(table, st)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                    table.status === st
                                      ? `${isAdminTablesPage ? "bg-[#1f3228]" : "bg-[#FF5A00]"} text-white shadow-sm`
                                      : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                                  }`}
                                >
                                  {st}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openTableQr(table)}
                                className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 px-2 py-1.5 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50"
                                title={`Show QR code for Table ${table.table_number}`}
                                aria-label={`Show QR code for Table ${table.table_number}`}
                              >
                                <QrCode className="h-3.5 w-3.5" />
                                QR
                              </button>
                              {(() => {
                                const activeBill = getTableActiveBill(table);
                                const displayStatus = getDisplayStatus(table);
                                return (
                                  <>
                                    {displayStatus === "Occupied" && activeBill && (
                                      <button
                                        type="button"
                                        onClick={() => handleAddItemsToActiveBill(table)}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#FF5A00] px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-[#E94B00]"
                                      >
                                        <Plus className="h-3.5 w-3.5" /> Add Items
                                      </button>
                                    )}
                                    {displayStatus === "Occupied" && activeBill && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenBillModal(table)}
                                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-orange-200 bg-orange-50 px-2.5 py-1.5 text-xs font-bold text-orange-800 transition hover:bg-orange-100"
                                      >
                                        <FileText className="h-3.5 w-3.5" /> Bill #{activeBill.bill_number} (₹{Number(activeBill.grand_total || 0).toFixed(0)})
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      disabled={!["Available", "Occupied"].includes(displayStatus)}
                                      onClick={() => displayStatus === "Occupied" ? handleOpenBillModal(table) : selectTableForOrder(table)}
                                      title={displayStatus === "Occupied" ? "View the existing active bill" : displayStatus === "Available" ? "Select table and create an order" : `Table is ${displayStatus.toLowerCase()}`}
                                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white transition enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                                        displayStatus === "Occupied" ? "bg-orange-600 hover:bg-orange-700" : "bg-[#FF5A00] hover:bg-[#E94B00]"
                                      }`}
                                    >
                                      {displayStatus === "Occupied" ? "View Active Bill" : displayStatus === "Available" ? "Select Table" : displayStatus}
                                      {displayStatus !== "Reserved" && <ArrowRight className="h-3.5 w-3.5" />}
                                    </button>
                                  </>
                                );
                              })()}
                            </div>
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Table Modal (Admin only) */}
      {isAdminTablesPage && isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-h-[90vh] max-w-md w-full overflow-y-auto p-6 shadow-2xl border border-gray-100 relative">
            <button
              onClick={() => !submitting && setIsAddModalOpen(false)}
              className="absolute right-4 top-4 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="p-2.5 rounded-xl bg-[#1f3228] text-[#d4a843]">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-gray-900 font-serif">
                  {editingTable ? "Edit Server Table" : "Add New Server Table"}
                </h3>
                <p className="text-xs text-gray-500">
                  {editingTable
                    ? `Update configuration for Table ${editingTable.table_number}`
                    : "Add table number and seating capacity to the restaurant"}
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Table Number Input Field */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Table Number <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-mono text-xs">
                    #
                  </span>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Table 1, T-01, VIP-2"
                    value={formData.table_number}
                    onChange={(e) =>
                      setFormData({ ...formData, table_number: e.target.value })
                    }
                    className="w-full pl-8 pr-3 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-[#d4a843] focus:ring-2 focus:ring-[#d4a843]/20 transition"
                  />
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  A unique identifier or display number for the table.
                </p>
              </div>

              {/* No of Seats Input Field */}
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Number of Seats <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Users className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="number"
                    required
                    min="1"
                    max="100"
                    placeholder="e.g. 2, 4, 6"
                    value={formData.no_of_seats}
                    onChange={(e) =>
                      setFormData({ ...formData, no_of_seats: e.target.value })
                    }
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-gray-200 focus:outline-none focus:border-[#d4a843] focus:ring-2 focus:ring-[#d4a843]/20 transition"
                  />
                </div>
                <p className="text-[11px] text-gray-400 mt-1">
                  Total maximum guest capacity for this table.
                </p>
              </div>

              <div>
                <label htmlFor="server-table-image" className="block text-xs font-semibold text-gray-700 mb-1">
                  Table Image
                </label>
                {formData.image_url && (
                  <div className="mb-2 flex items-center gap-3">
                    <img
                      src={formData.image_url}
                      alt="Current table"
                      className="h-14 w-14 rounded-lg border border-gray-200 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setFormData((current) => ({ ...current, image_url: "" }));
                        setTableImageFile(null);
                      }}
                      className="text-xs font-medium text-red-600 hover:text-red-700"
                    >
                      Remove image
                    </button>
                  </div>
                )}
                <input
                  id="server-table-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    if (!file) return;
                    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                      toast.error("Choose a JPG, PNG, or WEBP image.");
                      event.target.value = "";
                      return;
                    }
                    if (file.size > 5 * 1024 * 1024) {
                      toast.error("Image size must be 5 MB or less.");
                      event.target.value = "";
                      return;
                    }
                    setTableImageFile(file);
                  }}
                  className="w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-gray-700 hover:file:bg-gray-200"
                />
                <p className="mt-1 text-[11px] text-gray-400">
                  Optional. JPG, PNG, or WEBP, up to 5 MB.
                  {tableImageFile ? ` Selected: ${tableImageFile.name}` : ""}
                </p>
              </div>

              {/* Status Select Field */}
              {/* <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Table Status
                </label>
                <select
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({ ...formData, status: e.target.value })
                  }
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-gray-200 bg-white focus:outline-none focus:border-[#d4a843] focus:ring-2 focus:ring-[#d4a843]/20 transition"
                >
                  <option value="Available">Available (Ready for guests)</option>
                  <option value="Occupied">Occupied (Currently dining)</option>
                  <option value="Reserved">Reserved (Booked)</option>
                  <option value="Maintenance">Maintenance (Out of service)</option>
                </select>
              </div> */}

              {editingTable && (
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100 text-xs space-y-1 text-gray-500">
                  <p>
                    <span className="font-semibold text-gray-700">Table ID:</span>{" "}
                    #{editingTable.id}
                  </p>
                </div>
              )}

              {/* Form Buttons */}
              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 text-sm text-gray-600 hover:bg-gray-100 rounded-xl transition font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex items-center gap-2 px-5 py-2 text-sm font-semibold rounded-xl bg-[#1f3228] hover:bg-[#162420] text-[#d4a843] shadow-md transition disabled:opacity-50"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{editingTable ? "Save Changes" : "Create Table"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {mergeTablesOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm">
          <button
            type="button"
            aria-label="Close merge tables dialog"
            disabled={mergingTables}
            onClick={() => {
              setMergeTablesOpen(false);
              setMergeConfirmationOpen(false);
            }}
            className="absolute inset-0 h-full w-full cursor-default"
          />
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="merge-tables-heading"
            className="relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 sm:p-6">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-orange-700">Table management</p>
                <h2 id="merge-tables-heading" className="mt-1 text-xl font-extrabold text-slate-900">
                  {mergeConfirmationOpen ? "Confirm table merge" : "Merge occupied tables"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {mergeConfirmationOpen
                    ? "Orders and charges will be moved to the primary table."
                    : "Choose the primary table first, then choose one or more occupied tables to merge."}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close merge tables dialog"
                disabled={mergingTables}
                onClick={() => {
                  setMergeTablesOpen(false);
                  setMergeConfirmationOpen(false);
                }}
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200 disabled:opacity-50"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            {mergeConfirmationOpen ? (
              <div className="space-y-4 overflow-y-auto p-5 sm:p-6">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">Primary Table</p>
                  <p className="mt-1 text-lg font-extrabold text-slate-900">
                    Table {baseTables.find((table) => String(table.table_id) === mergePrimaryTableId)?.table_number || "—"}
                  </p>
                </div>
                <div className="rounded-xl border border-orange-200 bg-orange-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-orange-800">Merge Table{mergeSecondaryTableIds.length === 1 ? "" : "s"}</p>
                  <p className="mt-1 text-sm font-bold text-slate-900">
                    {mergeSecondaryTableIds.map((id) => {
                      const table = baseTables.find((entry) => String(entry.table_id) === id);
                      return table ? `Table ${table.table_number}` : null;
                    }).filter(Boolean).join(", ")}
                  </p>
                </div>
                <p className="rounded-xl bg-slate-50 p-4 text-sm font-semibold text-slate-700">
                  Total Selected Tables: {mergeSecondaryTableIds.length + 1}
                </p>
                <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    disabled={mergingTables}
                    onClick={() => setMergeConfirmationOpen(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={mergingTables || !mergePrimaryTableId || !mergeSecondaryTableIds.length}
                    onClick={confirmTableMerge}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {mergingTables && <Loader2 className="h-4 w-4 animate-spin" />}
                    {mergingTables ? "Merging…" : "Confirm Merge"}
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="overflow-y-auto p-5 sm:p-6">
                  {loadingMergeTables ? (
                    <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-slate-500">
                      <Loader2 className="h-4 w-4 animate-spin" /> Refreshing assigned tables and bills…
                    </div>
                  ) : tableLoadError ? (
                    <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
                      {tableLoadError}
                    </div>
                  ) : (
                    <div className="grid max-h-[55vh] gap-3 overflow-y-auto sm:grid-cols-2">
                      {baseTables.map((table) => {
                        const tableId = String(table.table_id || "");
                        const status = getDisplayStatus(table) || "Available";
                        const activeBill = getTableActiveBill(table);
                        const canMerge = status === "Occupied" && Boolean(activeBill);
                        const isPrimary = tableId === mergePrimaryTableId;
                        const isSecondary = mergeSecondaryTableIds.includes(tableId);
                        return (
                          <article
                            key={tableId || table.id}
                            className={`rounded-xl border p-4 transition ${
                              isPrimary ? "border-emerald-300 bg-emerald-50/50" :
                                isSecondary ? "border-orange-300 bg-orange-50/50" :
                                  "border-slate-200 bg-white"
                            } ${canMerge ? "hover:border-slate-300" : "opacity-60"}`}
                          >
                            <button
                              type="button"
                              disabled={!canMerge || loadingMergeTables}
                              onClick={() => toggleMergeTable(table)}
                              className="flex w-full items-center gap-3 text-left disabled:cursor-not-allowed"
                            >
                              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${
                                status === "Occupied" ? "bg-orange-100 text-orange-700" :
                                  status === "Reserved" ? "bg-blue-100 text-blue-700" :
                                    "bg-emerald-100 text-emerald-800"
                              }`}>
                                <Table2 className="h-5 w-5" />
                              </span>
                              <span className="min-w-0 flex-1">
                                <strong className="block truncate text-sm text-slate-900">Table {table.table_number}</strong>
                                <span className="mt-1 block text-xs text-slate-500">
                                  {table.no_of_seats ? `${table.no_of_seats} seats · ` : ""}{status}
                                  {activeBill ? ` · Bill #${activeBill.bill_number}` : ""}
                                </span>
                              </span>
                              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border ${
                                isPrimary ? "border-emerald-700 bg-emerald-700 text-white" :
                                  isSecondary ? "border-orange-600 bg-orange-600 text-white" :
                                    "border-slate-300 text-transparent"
                              }`}>
                                {(isPrimary || isSecondary) && <Check className="h-4 w-4" />}
                              </span>
                            </button>
                            {(isPrimary || isSecondary) && (
                              <div className="mt-3 flex items-center justify-between border-t border-slate-200/70 pt-2">
                                <span className={`text-xs font-bold ${isPrimary ? "text-emerald-800" : "text-orange-800"}`}>
                                  {isPrimary ? "Primary table" : "Merge table"}
                                </span>
                                {isSecondary && (
                                  <button
                                    type="button"
                                    onClick={() => makeMergeTablePrimary(tableId)}
                                    className="text-xs font-semibold text-slate-600 underline hover:text-slate-900"
                                  >
                                    Make primary
                                  </button>
                                )}
                              </div>
                            )}
                          </article>
                        );
                      })}
                      {!baseTables.length && (
                        <div className="col-span-full rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
                          No assigned tables are available.
                        </div>
                      )}
                    </div>
                  )}
                  <p className="mt-3 text-xs text-slate-500">
                    Only occupied tables with active bills can be merged. The first selection is primary; select any chosen table to remove it.
                  </p>
                </div>
                <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
                  <span className="text-sm font-semibold text-slate-600">
                    Selected: {mergePrimaryTableId ? mergeSecondaryTableIds.length + 1 : 0}
                  </span>
                  <div className="flex flex-col-reverse gap-2 sm:flex-row">
                    <button
                      type="button"
                      disabled={mergingTables}
                      onClick={() => setMergeTablesOpen(false)}
                      className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={loadingMergeTables || !mergePrimaryTableId || !mergeSecondaryTableIds.length}
                      onClick={() => setMergeConfirmationOpen(true)}
                      className="rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      Review Merge
                    </button>
                  </div>
                </footer>
              </>
            )}
          </section>
        </div>
      )}

      {/* Table Bill & Settlement Modal */}
      {viewingBill && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-fade-in overflow-y-auto">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-lg sm:max-w-xl w-full p-4 sm:p-5 shadow-2xl border border-slate-200/90 relative my-auto max-h-[94vh] flex flex-col text-slate-900 transition-all">
            
            {/* Top Close Button */}
            <button
              type="button"
              onClick={() => !settlingBill && setViewingBill(null)}
              aria-label="Close billing popup"
              className="absolute right-3.5 top-3.5 grid h-8 w-8 place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>

            {/* Bill Header */}
            <div className="border-b border-slate-100 pb-2.5 mb-2.5 pr-8 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-100">
                  <UtensilsCrossed className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight leading-tight">
                    Table Dining Bill
                  </h3>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                    <span>Bill #{viewingBill.bill_number}</span>
                    <button
                      type="button"
                      onClick={(e) => copyBillNumber(viewingBill.bill_number, e)}
                      title="Copy bill number"
                      className="text-slate-400 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <Copy size={11} />
                    </button>
                  </div>
                </div>
              </div>

              {/* Table Metadata Grid (Compact) */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 p-2.5 bg-slate-50 rounded-xl border border-slate-200/70 text-[11px]">
                <div>
                  <span className="text-slate-400 block text-[9px] font-bold uppercase tracking-wider">
                    {Array.isArray(viewingBill.merged_table_numbers) && viewingBill.merged_table_numbers.length > 1 ? "Tables" : "Table"}
                  </span>
                  {Array.isArray(viewingBill.merged_table_numbers) && viewingBill.merged_table_numbers.length > 1 ? (
                    <div className="flex flex-wrap items-center gap-1 mt-0.5">
                      {viewingBill.merged_table_numbers.map((num) => (
                        <span key={num} className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.2 text-[10px] font-black text-emerald-950 border border-emerald-200">
                          T{num}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <strong className="text-slate-900 text-xs font-black block">
                      Table {viewingBill.table_number}
                    </strong>
                  )}
                </div>

                <div>
                  <span className="text-slate-400 block text-[9px] font-bold uppercase tracking-wider">Server</span>
                  <strong className="text-slate-900 text-xs font-bold block truncate">
                    {viewingBill.server_name || "Assigned Server"}
                  </strong>
                </div>

                <div>
                  <span className="text-slate-400 block text-[9px] font-bold uppercase tracking-wider">Date & Time</span>
                  <span className="font-semibold text-slate-700 text-[11px] block truncate">
                    {new Date(viewingBill.created_at).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block text-[9px] font-bold uppercase tracking-wider">Status</span>
                  <div className="mt-0.5">
                    {viewingBill.status === 'Paid' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.2 text-[10px] font-bold text-emerald-900 border border-emerald-200">
                        <CheckCircle2 size={10} className="text-emerald-700" /> PAID
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.2 text-[10px] font-bold text-emerald-800 border border-emerald-200/80">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-600" />
                        </span>
                        ACTIVE
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Scrollable Center Body */}
            <div className="overflow-y-auto pr-1 flex-1 min-h-0 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] space-y-2.5">
              {/* Consolidated bill items */}
              <div>
                <div className="flex items-center justify-between mb-1 px-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Ordered Items ({billItems.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0)})
                  </span>
                  <span className="text-[10px] font-medium text-slate-400">
                    Unit Price × Qty
                  </span>
                </div>

                <div className="max-h-36 sm:max-h-40 overflow-y-auto space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/60 p-2 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent]">
                  {billItems.length > 0 ? (
                    billItems.map((item) => {
                      const customizations = Object.entries(item.selected_customizations || {}).flatMap(([group, selection]) => {
                        const options = Array.isArray(selection) ? selection : [selection];
                        return options.filter(Boolean).map((option) => `${group === "__custom_request__" ? "Custom" : group}: ${option}`);
                      });
                      const itemOptions = [
                        ...(Array.isArray(item.selected_addons) ? item.selected_addons : []),
                        ...customizations,
                      ];
                      return (
                        <div
                          key={item.food_id || item.food_name}
                          className="flex items-center justify-between gap-2.5 rounded-lg bg-white px-2.5 py-1.5 border border-slate-200/70 shadow-2xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900 text-xs truncate">
                                {item.food_name}
                              </span>
                              <span className="inline-flex items-center rounded bg-slate-100 px-1 py-0.2 text-[10px] font-black text-slate-700 border border-slate-200">
                                ×{item.quantity}
                              </span>
                            </div>
                            {itemOptions.length > 0 && (
                              <div className="mt-0.5 flex flex-wrap gap-1">
                                {itemOptions.map((opt, i) => (
                                  <span
                                    key={i}
                                    className="rounded bg-slate-100 px-1 py-0.2 text-[9px] font-medium text-slate-600"
                                  >
                                    {opt}
                                  </span>
                                ))}
                              </div>
                            )}
                            <span className="block text-[10px] font-medium text-slate-400">
                              ₹${Number(item.unit_price).toFixed(2)} each
                            </span>
                          </div>
                          <span className="shrink-0 font-mono font-bold text-slate-900 text-xs">
                            ₹${Number(item.total_price).toFixed(2)}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="text-center py-4 text-xs text-slate-400">
                      No items on this bill yet.
                    </div>
                  )}
                </div>
              </div>

              {/* Calculations Breakdown (Compact) */}
              <div className="space-y-1.5 rounded-xl border border-slate-200/80 bg-slate-50/70 p-2.5 text-xs text-slate-600">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-medium">Subtotal ({viewingBill.total_items_count || billItems.reduce((acc, i) => acc + (Number(i.quantity) || 0), 0)} items):</span>
                  <span className="font-mono font-bold text-slate-800">₹${Number(viewingBill.subtotal || 0).toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-medium">GST ({Number(viewingBill.tax_rate ?? 5).toFixed(2)}%):</span>
                  <span className="font-mono font-bold text-slate-800">₹${Number(viewingBill.tax_amount || 0).toFixed(2)}</span>
                </div>
                {viewingBill.status !== 'Paid' && (
                  <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[11px]">
                    <span className="flex items-center gap-1 font-semibold text-slate-700">
                      <Tag size={12} className="text-slate-400" />
                      <span>Discount</span>
                    </span>
                    <div className="relative">
                      <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">₹</span>
                      <input
                        type="number"
                        min="0"
                        max={viewingBill.subtotal}
                        value={settleDiscount}
                        onChange={(e) => setSettleDiscount(e.target.value)}
                        placeholder="0"
                        className="w-20 rounded-lg border border-slate-200 bg-white pl-5 pr-2 py-0.5 text-right text-xs font-bold text-slate-800 outline-none transition focus:border-emerald-600 focus:ring-1 focus:ring-emerald-500/20"
                      />
                    </div>
                  </div>
                )}
                {Number(settleDiscount) > 0 && (
                  <div className="flex items-center justify-between text-rose-700 font-semibold text-[11px]">
                    <span>Discount Applied:</span>
                    <span className="font-mono">-₹${Number(settleDiscount).toFixed(2)}</span>
                  </div>
                )}
              </div>

              {/* Grand Total Banner (Compact) */}
              <div className="rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-emerald-100/40 to-emerald-50 px-3.5 py-2.5 flex items-center justify-between shadow-xs">
                <div>
                  <span className="block text-[10px] font-black uppercase tracking-wider text-emerald-900">
                    Grand Total
                  </span>
                  <span className="text-[10px] text-emerald-700 font-medium">
                    Net payable amount
                  </span>
                </div>
                <span className="font-mono text-xl sm:text-2xl font-black text-emerald-950">
                  ₹${Math.max(0, Number(viewingBill.subtotal || 0) + Number(viewingBill.tax_amount || 0) - (Number(settleDiscount) || 0)).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Bottom Payment & Actions */}
            <div className="shrink-0 pt-2.5 border-t border-slate-100 mt-2">
              {viewingBill.status !== 'Paid' ? (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 shrink-0">
                      Payment
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 flex-1">
                      {[
                        { id: "Cash", label: "Cash", Icon: Banknote },
                        { id: "UPI", label: "UPI / QR", Icon: QrCode },
                        { id: "Card", label: "Card", Icon: CreditCard },
                      ].map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setPaymentMethod(id)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 px-2 text-xs font-bold transition-all border cursor-pointer ${
                            paymentMethod === id
                              ? "bg-[#0A4731] text-white border-[#0A4731] shadow-xs"
                              : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-950 hover:border-slate-300"
                          }`}
                        >
                          <Icon size={13} />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handlePrintReceipt}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:border-slate-300 hover:text-slate-950 active:scale-95 cursor-pointer"
                    >
                      <Printer size={14} />
                      <span>Print Receipt</span>
                    </button>

                    <button
                      type="button"
                      disabled={settlingBill}
                      onClick={handleSettleBill}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A4731] py-2.5 px-3 text-xs font-black uppercase tracking-wider text-white shadow-md shadow-emerald-950/20 transition hover:bg-[#062D22] active:scale-95 disabled:opacity-50 cursor-pointer"
                    >
                      {settlingBill ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <CheckCircle2 size={15} />
                      )}
                      <span>Settle & Free Table</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-center text-xs text-emerald-900 font-bold flex items-center justify-center gap-1.5">
                    <CheckCircle2 size={15} className="text-emerald-700" />
                    <span>Bill Settled & Paid via {viewingBill.payment_method || "Cash"}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handlePrintReceipt}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2.5 px-3 text-xs font-bold text-slate-700 shadow-xs transition hover:bg-slate-50 hover:text-slate-950 cursor-pointer"
                  >
                    <Printer size={14} />
                    <span>Print Receipt</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
      {qrCodesOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setQrCodesOpen(false);
              setQrTable(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="table-qr-title"
            className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ${qrTable ? "max-w-xl" : "max-w-3xl"}`}
          >
            <header className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="table-qr-title" className="text-lg font-bold text-[#1f3228]">
                  {qrTable ? `Table ${qrTable.table_number} QR Code` : "Table QR Codes"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {qrTable ? "Scan this code to open the restaurant menu for this table." : "Scan a code to open the restaurant menu for that table."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setQrCodesOpen(false);
                  setQrTable(null);
                }}
                aria-label="Close table QR codes"
                className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" />
              </button>
            </header>
            <div
              ref={qrPrintRef}
              className={qrTable
                ? "flex flex-1 items-center justify-center overflow-y-auto p-5"
                : "grid flex-1 grid-cols-2 gap-4 overflow-y-auto p-5 sm:grid-cols-3 lg:grid-cols-4"}
            >
              {(qrTable ? [qrTable] : baseTables).map((table) => {
                const tableNumber = table.table_number || table.table_id || table.id;
                return (
                  <article
                    key={table.table_id || table.id}
                    className={`flex flex-col items-center rounded-xl border border-slate-200 p-4 text-center ${qrTable ? "w-full max-w-3xl" : ""}`}
                  >
                    <QRCodeSVG value={getTableMenuUrl(table)} size={qrTable ? 192 : 152} level="M" includeMargin />
                    <h3 className="mt-3 font-bold text-[#1f3228]">Table {tableNumber}</h3>
                    <p className="mt-1 text-xs text-slate-500">Scan to view menu</p>
                  </article>
                );
              })}
            </div>
            <footer className="flex justify-end border-t border-slate-200 px-5 py-4">
              <button
                type="button"
                onClick={handlePrintTableQrs}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#1a3c36] px-4 text-sm font-semibold text-white transition hover:bg-[#214a42]"
              >
                <Printer className="h-4 w-4" />
                {qrTable ? "Print This QR Code" : "Print All QR Codes"}
              </button>
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
