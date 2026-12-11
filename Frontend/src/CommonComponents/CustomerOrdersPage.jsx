import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock3, LayoutGrid, List, MapPin, PackageCheck, RefreshCw, Search, UserRound, UtensilsCrossed, X, XCircle } from 'lucide-react';
import { toast } from 'react-hot-toast';
import api, { BACKEND_BASE_URL } from '../api';
import PageHeader from './PageHeader';

const STATUS_OPTIONS = [
  { value: 'placed', label: 'Order Placed' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'ready', label: 'Ready' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'reached_pickup', label: 'Reached pickup' },
  { value: 'picked_up', label: 'Picked up' },
  { value: 'out_for_delivery', label: 'Out for delivery' },
  { value: 'reached_customer', label: 'Reached customer' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

const formatStatus = (status) => {
  const normalized = String(status || 'placed').toLowerCase();
  if (normalized === 'completed') return 'Delivered';
  return STATUS_OPTIONS.find((option) => option.value === normalized)?.label
    || normalized.replaceAll('_', ' ').replace(/\b\w/g, (character) => character.toUpperCase());
};

const HOME_DELIVERY_STATUS_FLOW = [
  'placed',
  'preparing',
  'ready',
  'assigned',
  'accepted',
  'reached_pickup',
  'picked_up',
  'out_for_delivery',
  'reached_customer',
  'delivered',
];

const getAvailableStatusOptions = (order) => {
  const current = String(order?.order_status || 'placed').toLowerCase();
  const normalized = current === 'completed' ? 'delivered' : current;

  if (normalized === 'cancelled') {
    return [{ value: 'cancelled', label: 'Cancelled' }];
  }

  if (normalized === 'delivered') {
    return [{ value: 'delivered', label: 'Delivered' }];
  }

  const isPickup = order?.order_type === 'pickup';
  const flow = isPickup
    ? ['placed', 'preparing', 'ready', 'delivered']
    : HOME_DELIVERY_STATUS_FLOW;

  const currentIndex = flow.indexOf(normalized);

  if (currentIndex === -1) {
    return STATUS_OPTIONS;
  }

  // Hide previous order statuses so only the current and subsequent statuses are selectable
  return STATUS_OPTIONS.filter((option) => {
    if (option.value === 'cancelled') return true;
    if (!flow.includes(option.value)) return false;
    const optionIndex = flow.indexOf(option.value);
    return optionIndex >= currentIndex;
  });
};

const FILTERS = {
  all: {},
  new: { status: 'placed' },
  delivery: { order_type: 'home_delivery' },
  pickup: { order_type: 'pickup' },
  delivered: { status: 'delivered' },
  cancelled: { status: 'cancelled' },
};

const imageUrl = (image) => {
  if (!image) return '';
  if (/^https?:\/\//i.test(image)) return image;
  return `${BACKEND_BASE_URL}${image.startsWith('/') ? image : `/${image}`}`;
};

const isPartnerAvailable = (partner) => (
  Boolean(partner.check_in && !partner.check_out)
  && String(partner.available_for_delivery || 'Yes').toLowerCase() !== 'no'
  && String(partner.current_status || 'Available').toLowerCase() === 'available'
);

const formatDate = (value) => {
  if (!value) return 'Date unavailable';
  return new Date(value).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
};

const isOrderFromToday = (order) => {
  if (!order.created_at) return false;
  const createdAt = new Date(order.created_at);
  const today = new Date();
  return !Number.isNaN(createdAt.getTime())
    && createdAt.getFullYear() === today.getFullYear()
    && createdAt.getMonth() === today.getMonth()
    && createdAt.getDate() === today.getDate();
};

const getOrdersForPage = (orders, todayOnly, excludeClosedHomeDelivery) => orders.filter((order) => (
  (!todayOnly || isOrderFromToday(order))
  && (
    !excludeClosedHomeDelivery
    || !['delivered', 'completed', 'cancelled'].includes(String(order.order_status || '').toLowerCase())
  )
));

const KITCHEN_STATUS_TO_ORDER_STATUS = {
  Pending: 'placed',
  Preparing: 'preparing',
  'Ready to Serve': 'ready',
  Served: 'delivered',
  Cancelled: 'cancelled',
};

const formatKotNumber = (order) => {
  const ticketId = String(order.kot_number || order.order_id || '').trim().toUpperCase();
  const kotMatch = ticketId.match(/^(?:KOT-?)+(\d+)$/);
  if (kotMatch) return `KOT${kotMatch[1].padStart(3, '0')}`;
  if (order.id !== null && order.id !== undefined && order.id !== '' && Number.isFinite(Number(order.id))) {
    return `KOT${String(order.id).padStart(3, '0')}`;
  }
  if (ticketId.startsWith('KOT-')) return ticketId;
  return `KOT-${ticketId.slice(0, 8)}`;
};

const normalizeKitchenOrder = (order) => ({
  order_number: formatKotNumber(order),
  kitchen_order_id: order.order_id,
  customer_name: `Table ${order.table_number}`,
  customer_phone: 'Dining order',
  customer_email: '',
  order_type: 'dine-in',
  order_status: KITCHEN_STATUS_TO_ORDER_STATUS[order.status] || 'placed',
  kitchen_status: order.status || 'Pending',
  is_kitchen_order: true,
  created_at: order.created_at,
  table_number: order.table_number,
  bill_number: order.bill_number,
  round_number: order.round_number || 1,
  payment_method: 'Table bill',
  payment_status: order.bill_status || 'Active',
  total_amount: (order.items || []).reduce(
    (total, item) => total + Number(item.unit_price || 0) * Number(item.quantity || 1),
    0
  ),
  items: (order.items || []).map((item) => ({
    food_id: item.food_id,
    product_name: item.food_name,
    quantity: Number(item.quantity || 1),
    unit_price: Number(item.unit_price || 0),
    total_price: Number(item.unit_price || 0) * Number(item.quantity || 1),
  })),
});

const fetchOrderLists = async ({ isCustomer, params, includeKitchenOrders }) => {
  const requests = [
    api.get(isCustomer ? '/orders/mine' : '/orders/management', {
      params: isCustomer ? undefined : params,
    }),
  ];
  if (includeKitchenOrders) {
    requests.push(api.get('/kitchen-orders', { params: { all: 1 } }));
  }

  const [customerResponse, kitchenResponse] = await Promise.all(requests);
  const customerOrders = Array.isArray(customerResponse.data?.data) ? customerResponse.data.data : [];
  const kitchenOrders = Array.isArray(kitchenResponse?.data?.orders)
    ? kitchenResponse.data.orders.map(normalizeKitchenOrder)
    : [];
  return [...customerOrders, ...kitchenOrders];
};

function CustomerOrdersPage({
  audience = 'admin',
  view = 'all',
  showOrderFilters = false,
  showOrderSummaryCards = false,
  todayOnly = false,
  includeKitchenOrders = false,
}) {
  const getInitialOrderType = (v) => (v === 'delivery' ? 'home_delivery' : v === 'pickup' ? 'pickup' : 'all');
  const getInitialStatus = (v) => (v === 'new' ? 'placed' : v === 'cancelled' ? 'cancelled' : v === 'delivered' ? 'delivered' : 'all');

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [updatingOrder, setUpdatingOrder] = useState('');
  const [deliveryPartners, setDeliveryPartners] = useState([]);
  const [loadingDeliveryPartners, setLoadingDeliveryPartners] = useState(false);
  const [deliveryPartnersError, setDeliveryPartnersError] = useState('');
  const [assignmentDrafts, setAssignmentDrafts] = useState({});
  const [assignmentModalOpen, setAssignmentModalOpen] = useState(false);
  const [assignmentModalOrder, setAssignmentModalOrder] = useState(null);
  const [assignmentOrderNumber, setAssignmentOrderNumber] = useState('');
  const [partnerSearch, setPartnerSearch] = useState('');
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [assignmentError, setAssignmentError] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState(getInitialOrderType(view));
  const [statusFilter, setStatusFilter] = useState(getInitialStatus(view));
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOrder, setSortOrder] = useState('latest');
  const [layout, setLayout] = useState('table');
  const [page, setPage] = useState(1);

  // Immediately synchronize filter state whenever audience or view prop changes
  const [prevViewKey, setPrevViewKey] = useState(`${audience}-${view}`);
  if (prevViewKey !== `${audience}-${view}`) {
    setPrevViewKey(`${audience}-${view}`);
    setOrderTypeFilter(getInitialOrderType(view));
    setStatusFilter(getInitialStatus(view));
    setSearchTerm('');
    setOrders([]);
    setLoading(true);
    setError('');
  }

  const isCustomer = audience === 'customer';
  const showChefDeliveryTable = audience === 'chef' && view === 'delivery';
  const isChefHomeDeliveryOrders = showChefDeliveryTable && todayOnly;
  const canAssignDelivery = !isChefHomeDeliveryOrders
    && (showChefDeliveryTable || (showOrderFilters && view === 'delivery'));
  const isAdminHomeDeliveryOrders = audience === 'admin' && view === 'delivery';
  const showDeliveryAssignmentModal = isAdminHomeDeliveryOrders || (showChefDeliveryTable && !isChefHomeDeliveryOrders);
  const showOrderSummary = audience === 'admin' || (audience === 'chef' && (showOrderFilters || showOrderSummaryCards));
  const title = isCustomer
    ? 'My Orders'
    : audience === 'chef' && view === 'delivery' ? 'Home Delivery Orders'
      : audience === 'chef' && view === 'new' ? 'New Customer Orders'
        : audience === 'chef' && view === 'pickup' ? 'Pickup Orders'
          : audience === 'chef' && view === 'cancelled' ? 'Cancelled Orders'
            : audience === 'chef' ? 'All Customer Orders'
      : view === 'new' ? 'New Orders'
        : view === 'pickup' ? 'Pickup Orders'
          : view === 'delivered' ? 'Delivered Orders'
          : view === 'cancelled' ? 'Cancelled Orders'
            : view === 'delivery' ? (showOrderFilters ? 'Home Delivery Orders' : 'Delivery Orders')
            : 'Customer Orders';
  const filterStatus = showOrderFilters && ['new', 'delivery', 'pickup', 'delivered', 'cancelled'].includes(view)
    ? (statusFilter === 'all' ? undefined : statusFilter)
    : FILTERS[view]?.status;
  const filterOrderType = FILTERS[view]?.order_type;
  const visibleOrders = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return orders
      .filter((order) => {
        if (orderTypeFilter !== 'all' && order.order_type && order.order_type !== orderTypeFilter) {
          return false;
        }
        return statusFilter === 'all' || order.order_status === statusFilter;
      })
      .filter((order) => {
        if (!query) return true;
        const text = [
          order.order_number,
          order.customer_name,
          order.customer_phone,
          order.customer_email,
          order.table_number,
          order.bill_number,
          ...(order.items || []).map((item) => item.product_name),
        ].join(' ').toLowerCase();
        return text.includes(query);
      })
      .sort((first, second) => {
        const difference = new Date(first.created_at || 0).getTime() - new Date(second.created_at || 0).getTime();
        return sortOrder === 'latest' ? -difference : difference;
      });
  }, [orders, orderTypeFilter, searchTerm, sortOrder, statusFilter]);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(visibleOrders.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageOffset = (currentPage - 1) * pageSize;
  const paginatedOrders = visibleOrders.slice(pageOffset, pageOffset + pageSize);
  const assignableHomeDeliveryOrders = visibleOrders.filter((order) => (
    !order.is_kitchen_order
    && order.order_type === 'home_delivery'
    && order.order_status === 'ready'
    && !order.assigned_delivery_partner_id
    && !['delivered', 'completed', 'cancelled'].includes(String(order.order_status || '').toLowerCase())
  ));
  const selectedAssignmentOrder = assignmentModalOrder
    || assignableHomeDeliveryOrders.find((order) => order.order_number === assignmentOrderNumber)
    || null;
  const assignmentOrders = selectedAssignmentOrder
    && !assignableHomeDeliveryOrders.some((order) => order.order_number === selectedAssignmentOrder.order_number)
    ? [selectedAssignmentOrder, ...assignableHomeDeliveryOrders]
    : assignableHomeDeliveryOrders;
  const statusCounts = useMemo(() => STATUS_OPTIONS.reduce((counts, status) => {
    counts[status.value] = orders.filter((order) => order.order_status === status.value).length;
    return counts;
  }, {}), [orders]);

  const fetchOrders = useCallback(async (showSpinner = false) => {
    if (showSpinner) setRefreshing(true);
    try {
      const activeOrderType = showOrderFilters
        ? (orderTypeFilter !== 'all' ? orderTypeFilter : undefined)
        : filterOrderType;
      const params = {
        ...(filterStatus ? { status: filterStatus } : {}),
        ...(activeOrderType ? { order_type: activeOrderType } : {}),
      };
      const fetchedOrders = await fetchOrderLists({ isCustomer, params, includeKitchenOrders });
      setOrders(getOrdersForPage(fetchedOrders, todayOnly, isAdminHomeDeliveryOrders));
      setError('');
    } catch (requestError) {
      const message = requestError.response?.data?.message || 'Customer orders could not be loaded.';
      setError(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filterStatus, filterOrderType, includeKitchenOrders, isAdminHomeDeliveryOrders, isCustomer, orderTypeFilter, showOrderFilters, todayOnly]);

  const fetchDeliveryPartners = useCallback(async () => {
    if (!canAssignDelivery) return;
    try {
      const { data } = await api.get('/delivery-partners', {
        params: isAdminHomeDeliveryOrders ? { all: 'true' } : undefined,
      });
      setDeliveryPartners(Array.isArray(data?.data) ? data.data : []);
      setDeliveryPartnersError('');
    } catch (requestError) {
      setDeliveryPartnersError(requestError.response?.data?.message || 'Delivery partners could not be loaded.');
      setDeliveryPartners([]);
    } finally {
      setLoadingDeliveryPartners(false);
    }
  }, [canAssignDelivery, isAdminHomeDeliveryOrders]);

  useEffect(() => {
    if (!canAssignDelivery) return undefined;
    setLoadingDeliveryPartners(true);
    fetchDeliveryPartners();
    const handleAttendanceUpdate = () => {
      fetchDeliveryPartners();
    };
    window.addEventListener('attendance-updated', handleAttendanceUpdate);
    return () => {
      window.removeEventListener('attendance-updated', handleAttendanceUpdate);
    };
  }, [canAssignDelivery, fetchDeliveryPartners]);

  useEffect(() => {
    let isCancelled = false;
    const executeFetch = async (showSpinner = false) => {
      if (showSpinner) setRefreshing(true);
      try {
        const activeOrderType = showOrderFilters
          ? (orderTypeFilter !== 'all' ? orderTypeFilter : undefined)
          : filterOrderType;
        const params = {
          ...(filterStatus ? { status: filterStatus } : {}),
          ...(activeOrderType ? { order_type: activeOrderType } : {}),
        };
        const fetchedOrders = await fetchOrderLists({ isCustomer, params, includeKitchenOrders });
        if (isCancelled) return;
        setOrders(getOrdersForPage(fetchedOrders, todayOnly, isAdminHomeDeliveryOrders));
        setError('');
        if (canAssignDelivery) {
          fetchDeliveryPartners();
        }
      } catch (requestError) {
        if (isCancelled) return;
        const message = requestError.response?.data?.message || 'Customer orders could not be loaded.';
        setError(message);
      } finally {
        if (!isCancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    executeFetch();
    const intervalId = window.setInterval(() => executeFetch(false), 15000);
    return () => {
      isCancelled = true;
      window.clearInterval(intervalId);
    };
  }, [canAssignDelivery, fetchDeliveryPartners, filterStatus, filterOrderType, includeKitchenOrders, isAdminHomeDeliveryOrders, isCustomer, orderTypeFilter, showOrderFilters, todayOnly]);

  const changeStatus = async (order, status, deliveryPartnerId = '') => {
    setUpdatingOrder(order.order_number);
    try {
      const { data } = await api.patch(
        `/orders/management/${encodeURIComponent(order.order_number)}/status`,
        { status, ...(status === 'assigned' ? { delivery_partner_id: deliveryPartnerId } : {}) }
      );
      if (!data?.success) throw new Error(data?.message || 'Order status could not be updated.');
      setOrders((current) => current.map((item) => (
        item.order_number === order.order_number
          ? {
            ...item,
            order_status: status,
            ...(status === 'assigned' ? {
              assigned_delivery_partner_id: data.data?.assigned_delivery_partner_id,
              assigned_partner_name: deliveryPartners.find((partner) => partner.employee_id === deliveryPartnerId)?.full_name
                || data.data?.assigned_partner_name,
              assigned_partner_phone: deliveryPartners.find((partner) => partner.employee_id === deliveryPartnerId)?.phone_number || '',
              assigned_partner_profile_photo: deliveryPartners.find((partner) => partner.employee_id === deliveryPartnerId)?.profile_photo || '',
            } : {}),
          }
          : item
      )));
      setAssignmentDrafts((current) => {
        const next = { ...current };
        delete next[order.order_number];
        return next;
      });
      toast.success(status === 'assigned' ? 'Delivery partner assigned.' : 'Customer order updated.');
      return true;
    } catch (requestError) {
      const message = requestError.response?.data?.message || requestError.message || 'Order status could not be updated.';
      if (status === 'assigned') setAssignmentError(message);
      toast.error(message);
      return false;
    } finally {
      setUpdatingOrder('');
    }
  };

  const openAssignmentModal = (order) => {
    setAssignmentModalOpen(true);
    setAssignmentModalOrder(order);
    setAssignmentOrderNumber(order?.order_number || '');
    setPartnerSearch('');
    setSelectedPartnerId(deliveryPartners.some((partner) => partner.employee_id === order?.assigned_delivery_partner_id && isPartnerAvailable(partner))
      ? order.assigned_delivery_partner_id
      : '');
    setAssignmentError('');
  };

  const closeAssignmentModal = useCallback(() => {
    if (updatingOrder) return;
    setAssignmentModalOpen(false);
    setAssignmentModalOrder(null);
    setAssignmentOrderNumber('');
    setAssignmentError('');
  }, [updatingOrder]);

  const assignSelectedPartner = async () => {
    if (!selectedAssignmentOrder || !selectedPartnerId || updatingOrder) return;
    const succeeded = await changeStatus(selectedAssignmentOrder, 'assigned', selectedPartnerId);
    if (succeeded) {
      setAssignmentModalOpen(false);
      setAssignmentModalOrder(null);
      setAssignmentOrderNumber('');
      setAssignmentError('');
    }
  };

  const selectAssignmentOrder = (orderNumber) => {
    setAssignmentModalOrder(null);
    setAssignmentOrderNumber(orderNumber);
    setPartnerSearch('');
    const order = assignableHomeDeliveryOrders.find((item) => item.order_number === orderNumber);
    setSelectedPartnerId(deliveryPartners.some((partner) => partner.employee_id === order?.assigned_delivery_partner_id && isPartnerAvailable(partner))
      ? order.assigned_delivery_partner_id
      : '');
    setAssignmentError('');
  };

  const selectOrderStatus = (order, status) => {
    if (canAssignDelivery && order.order_type === 'home_delivery' && status === 'assigned') {
      if (showDeliveryAssignmentModal) {
        openAssignmentModal(isAdminHomeDeliveryOrders ? null : order);
        return;
      }
      setAssignmentDrafts((current) => ({ ...current, [order.order_number]: '' }));
      return;
    }
    setAssignmentDrafts((current) => {
      const next = { ...current };
      delete next[order.order_number];
      return next;
    });
    changeStatus(order, status);
  };

  const renderOrderStatusControl = (order) => {
    const isChefHomeDeliveryOrder = audience === 'chef'
      && view === 'delivery'
      && order.order_type === 'home_delivery'
      && !order.is_kitchen_order;

    if (isChefHomeDeliveryOrder && ['placed', 'preparing'].includes(order.order_status)) {
      const isPreparing = order.order_status === 'preparing';
      return (
        <button
          type="button"
          onClick={() => changeStatus(order, isPreparing ? 'ready' : 'preparing')}
          disabled={updatingOrder === order.order_number || order.payment_status === 'failed'}
          className="whitespace-nowrap rounded-lg bg-[#1a3c36] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#25524a] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {updatingOrder === order.order_number
            ? (isPreparing ? 'Updating…' : 'Starting…')
            : (isPreparing ? 'Mark Ready' : 'Start Cooking')}
        </button>
      );
    }

    if (isChefHomeDeliveryOrder) {
      return (
        <span className="whitespace-nowrap rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
          {formatStatus(order.order_status)}
        </span>
      );
    }

    return (
      <select
        value={Object.prototype.hasOwnProperty.call(assignmentDrafts, order.order_number) ? 'assigned' : order.order_status}
        disabled={updatingOrder === order.order_number || order.payment_status === 'failed' || ['delivered', 'completed', 'cancelled'].includes(String(order.order_status || '').toLowerCase())}
        onChange={(event) => selectOrderStatus(order, event.target.value)}
        aria-label={`Update order ${order.order_number} status`}
        className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold capitalize text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white disabled:opacity-50"
      >
        {getAvailableStatusOptions(order).map((status) => (
          <option key={status.value} value={status.value}>{status.label}</option>
        ))}
      </select>
    );
  };

  const renderPartnerAssignment = (order) => {
    if (showDeliveryAssignmentModal && order.order_type === 'home_delivery') {
      return (
        <div className="min-w-40">
          <p className="truncate font-semibold text-slate-900">{order.assigned_partner_name || 'Not assigned'}</p>
          {order.assigned_partner_phone && <p className="mt-0.5 text-[11px] text-slate-500">{order.assigned_partner_phone}</p>}
        </div>
      );
    }
    const isSelectingPartner = Object.prototype.hasOwnProperty.call(assignmentDrafts, order.order_number);
    if (!canAssignDelivery || order.order_type !== 'home_delivery') return '—';
    if (!isSelectingPartner) return order.assigned_partner_name || 'Not assigned';

    return (
      <div className="flex min-w-64 flex-col gap-2">
        <select
          value={assignmentDrafts[order.order_number]}
          onChange={(event) => setAssignmentDrafts((current) => ({ ...current, [order.order_number]: event.target.value }))}
          disabled={loadingDeliveryPartners || updatingOrder === order.order_number}
          aria-label={`Choose delivery partner for order ${order.order_number}`}
          className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white disabled:opacity-50"
        >
          <option value="">
            {loadingDeliveryPartners
              ? 'Loading logged-in partners…'
              : deliveryPartners.length === 0
              ? 'No delivery partner logged in'
              : 'Choose delivery partner'}
          </option>
          {deliveryPartners.map((partner) => (
            <option key={partner.employee_id} value={partner.employee_id}>
              {partner.full_name}{partner.phone_number ? ` · ${partner.phone_number}` : ''}
            </option>
          ))}
        </select>
        {deliveryPartnersError && <span role="alert" className="text-xs text-rose-700">{deliveryPartnersError}</span>}
        {!loadingDeliveryPartners && !deliveryPartnersError && deliveryPartners.length === 0 && (
          <span className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800">
            No delivery partners are currently logged in.
          </span>
        )}
        <button
          type="button"
          onClick={() => changeStatus(order, 'assigned', assignmentDrafts[order.order_number])}
          disabled={!assignmentDrafts[order.order_number] || loadingDeliveryPartners || updatingOrder === order.order_number}
          className="rounded-xl bg-[#0A4731] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#083826] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {updatingOrder === order.order_number ? 'Assigning…' : 'Assign'}
        </button>
      </div>
    );
  };

  const matchingDeliveryPartners = deliveryPartners.filter((partner) => {
    const query = partnerSearch.trim().toLowerCase();
    if (!query) return true;
    return `${partner.full_name || ''} ${partner.phone_number || ''}`.toLowerCase().includes(query);
  });

  useEffect(() => {
    if (!assignmentModalOpen) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === 'Escape' && !updatingOrder) closeAssignmentModal();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [assignmentModalOpen, closeAssignmentModal, updatingOrder]);

  return (
    <>
      {isCustomer && <PageHeader title={title} />}
      <main className="w-full p-1 sm:p-2">
      <div className="mx-auto max-w-[1500px] space-y-6">
        {!isCustomer && showOrderSummary && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                title: 'Total Orders',
                value: orders.length,
                icon: UtensilsCrossed,
                hint: 'All orders in view',
                badge: 'All',
                cardBg: 'linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)',
                glowColor: 'rgba(147, 197, 253, 0.28)',
                shadowColor: 'rgba(30, 58, 138, 0.36)',
              },
              {
                title: 'Pending / Active',
                value: (statusCounts['placed'] || 0) + (statusCounts['preparing'] || 0),
                icon: Clock3,
                hint: 'Placed & preparing',
                badge: 'Active',
                cardBg: 'linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)',
                glowColor: 'rgba(252, 211, 77, 0.28)',
                shadowColor: 'rgba(146, 64, 14, 0.34)',
              },
              {
                title: 'Completed',
                value: (statusCounts['completed'] || 0) + (statusCounts['delivered'] || 0),
                icon: PackageCheck,
                hint: 'Delivered or done',
                badge: 'Done',
                cardBg: 'linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)',
                glowColor: 'rgba(110, 231, 183, 0.28)',
                shadowColor: 'rgba(6, 78, 59, 0.36)',
              },
              {
                title: 'Cancelled',
                value: statusCounts['cancelled'] || 0,
                icon: XCircle,
                hint: 'Cancelled orders',
                badge: 'Void',
                cardBg: 'linear-gradient(135deg, #BE123C 0%, #9F1239 52%, #881337 100%)',
                glowColor: 'rgba(253, 164, 175, 0.28)',
                shadowColor: 'rgba(136, 19, 55, 0.36)',
              },
            ].map(({ title: cardTitle, value, icon: Icon, hint, badge, cardBg, glowColor, shadowColor }) => (
              <article
                key={cardTitle}
                className="group relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-4 text-white transition-all duration-300 hover:-translate-y-1 sm:p-5"
                style={{ background: cardBg, boxShadow: `0 12px 26px -10px ${shadowColor}` }}
              >
                <div className="pointer-events-none absolute -right-7 -top-7 h-32 w-32 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: glowColor }} />
                <div className="pointer-events-none absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-[11px] font-bold uppercase tracking-wider text-white/80">{cardTitle}</h3>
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
        )}

        {showChefDeliveryTable && (
          <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-5 py-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0A4731]">Customer orders</p>
              <h1 className="mt-1 font-serif text-2xl font-bold text-slate-900">Home Delivery Orders</h1>
              <p className="mt-1 text-sm text-slate-500">Track and update home delivery order status.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700">
              {orders.length} {orders.length === 1 ? 'order' : 'orders'}
            </span>
          </div>
        )}

        {showOrderFilters && (
          <section aria-label="Filter orders" className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between">
            <label className="relative block w-full sm:max-w-sm sm:flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchTerm}
                onChange={(event) => { setSearchTerm(event.target.value); setPage(1); }}
                placeholder="Search order, customer, phone..."
                aria-label="Search orders"
                className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
              />
            </label>
            <div className="flex flex-wrap items-center gap-2.5 sm:justify-end">
              <span className="whitespace-nowrap rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{visibleOrders.length} of {orders.length}</span>
              <select value={orderTypeFilter} onChange={(event) => { setOrderTypeFilter(event.target.value); setPage(1); }} aria-label="Filter orders by type" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white">
                <option value="all">All Types</option>
                <option value="home_delivery">Home Delivery</option>
                <option value="pickup">Pickup</option>
                {includeKitchenOrders && <option value="dine-in">Dining</option>}
              </select>
              <select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} aria-label="Filter orders by status" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white">
                <option value="all">All Status ({orders.length})</option>
                {STATUS_OPTIONS
                  .filter((status) => !isAdminHomeDeliveryOrders || !['delivered', 'cancelled'].includes(status.value))
                  .map((status) => <option key={status.value} value={status.value}>{status.label} ({statusCounts[status.value]})</option>)}
              </select>
              <select value={sortOrder} onChange={(event) => { setSortOrder(event.target.value); setPage(1); }} aria-label="Sort orders" className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white">
                <option value="latest">Sort by: Latest</option>
                <option value="oldest">Sort by: Oldest</option>
              </select>
              <div className="flex h-11 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Orders view">
                <button type="button" onClick={() => setLayout('table')} aria-label="Table view" aria-pressed={layout === 'table'} title="Table view" className={`grid w-11 place-items-center rounded-[10px] transition-colors ${layout === 'table' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><List size={17} /></button>
                <button type="button" onClick={() => setLayout('card')} aria-label="Card view" aria-pressed={layout === 'card'} title="Card view" className={`grid w-11 place-items-center rounded-[10px] transition-colors ${layout === 'card' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><LayoutGrid size={17} /></button>
              </div>
              {showDeliveryAssignmentModal && (
                <button
                  type="button"
                  onClick={() => openAssignmentModal(null)}
                  disabled={!assignableHomeDeliveryOrders.length}
                  className="admin-primary-button inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Assign Delivery Partner
                </button>
              )}
            </div>
          </section>
        )}

        {error && (
          <div role="alert" className="rounded-2xl border border-rose-200 bg-white px-5 py-4 text-sm text-rose-700 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            {error}
            <button type="button" onClick={() => fetchOrders(true)} className="ml-3 font-bold underline">Retry</button>
          </div>
        )}

        {loading ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-16 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <RefreshCw className="mx-auto mb-2.5 h-7 w-7 animate-spin text-[#0A4731]" />
            Loading customer orders…
          </div>
        ) : visibleOrders.length === 0 ? (
          <div className="rounded-2xl border border-slate-200/90 bg-white px-6 py-16 text-center shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <PackageCheck className="h-7 w-7" />
            </div>
            <p className="mt-4 text-base font-bold text-slate-900">No orders to show</p>
            <p className="mt-1 text-sm text-slate-500">New customer orders will appear here automatically.</p>
          </div>
        ) : (showOrderFilters || showChefDeliveryTable) && layout === 'table' ? (
          <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] uppercase tracking-wider text-slate-600">
                  <tr>{['Order', 'Customer', 'Items', 'Type', 'Status', ...(canAssignDelivery ? ['Delivery Partner'] : []), 'Payment', 'Total', 'Placed'].map((heading) => <th key={heading} className="whitespace-nowrap px-4 py-3.5 font-bold">{heading}</th>)}</tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {paginatedOrders.map((order) => (
                    <tr key={`${order.is_kitchen_order ? 'kitchen' : 'customer'}-${order.order_number}`} className="transition-colors hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="inline-flex rounded-lg bg-[#0A4731]/10 px-2 py-0.5 font-mono text-xs font-bold text-[#0A4731]">{order.order_number}</span>
                      </td>
                      <td className="px-4 py-3.5"><p className="font-semibold text-slate-900">{order.customer_name}</p><p className="text-xs text-slate-500">{order.customer_phone}</p></td>
                      <td className="max-w-56 px-4 py-3.5 text-xs text-slate-600">{order.items.map((item) => `${item.product_name} ×${item.quantity}`).join(', ')}</td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          order.order_type === 'home_delivery'
                            ? 'bg-sky-50 text-sky-700 ring-sky-600/20'
                            : order.order_type === 'dine-in'
                              ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20'
                              : 'bg-amber-50 text-amber-800 ring-amber-600/20'
                        }`}>
                          {order.order_type === 'home_delivery' ? 'Home Delivery' : order.order_type === 'dine-in' ? 'Dining' : 'Pickup'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        {order.is_kitchen_order ? (
                          <span className="whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-600/20">{order.kitchen_status}</span>
                        ) : (
                          renderOrderStatusControl(order)
                        )}
                      </td>
                      {canAssignDelivery && <td className="px-4 py-3.5 text-xs text-slate-600">{renderPartnerAssignment(order)}</td>}
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs capitalize text-slate-600">{order.payment_method} · {order.payment_status}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-bold text-slate-900">₹{Number(order.total_amount).toFixed(2)}</td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">{formatDate(order.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className={`grid gap-5 ${showOrderFilters ? 'md:grid-cols-2' : 'xl:grid-cols-2'}`}>
            {paginatedOrders.map((order) => {
              const normalizedStatus = String(order.order_status || '').toLowerCase();
              const statusAccent = ['cancelled'].includes(normalizedStatus)
                ? { bar: 'from-rose-500 to-pink-500', pill: 'bg-rose-50 text-rose-700 ring-rose-600/20' }
                : ['completed', 'delivered'].includes(normalizedStatus)
                  ? { bar: 'from-emerald-500 to-teal-500', pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' }
                  : ['assigned', 'accepted', 'reached_pickup', 'picked_up', 'out_for_delivery', 'reached_customer', 'ready'].includes(normalizedStatus)
                    ? { bar: 'from-blue-600 to-indigo-500', pill: 'bg-blue-50 text-blue-700 ring-blue-600/20' }
                    : { bar: 'from-amber-500 to-orange-500', pill: 'bg-amber-50 text-amber-800 ring-amber-600/20' };
              const typeBadge = order.order_type === 'home_delivery'
                ? { label: 'Home Delivery', cls: 'bg-sky-50 text-sky-700 ring-sky-600/20' }
                : order.order_type === 'dine-in'
                  ? { label: 'Dining', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' }
                  : { label: 'Pickup', cls: 'bg-amber-50 text-amber-800 ring-amber-600/20' };
              return (
              <article key={`${order.is_kitchen_order ? 'kitchen' : 'customer'}-${order.order_number}`} className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)]">
                <div className={`h-1.5 w-full bg-gradient-to-r ${statusAccent.bar}`} />
                <div className="flex flex-1 flex-col">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 p-5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-lg bg-[#0A4731] px-2.5 py-1 font-mono text-xs font-bold text-white shadow-sm">{order.order_number}</span>
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${typeBadge.cls}`}>{typeBadge.label}</span>
                      </div>
                      <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                        <Clock3 size={13} className="text-slate-400" /> {formatDate(order.created_at)}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${statusAccent.pill}`}>
                        {order.is_kitchen_order ? order.kitchen_status : formatStatus(order.order_status)}
                      </span>
                    </div>
                  </div>

                  <div className="grid gap-3.5 p-5 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
                      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400"><UserRound size={13} /> Customer</p>
                      <p className="text-sm font-bold text-slate-900">{order.customer_name}</p>
                      <p className="mt-0.5 text-xs text-slate-600">{order.customer_phone}</p>
                      {order.customer_email && <p className="mt-0.5 break-all text-xs text-slate-500">{order.customer_email}</p>}
                    </div>
                    <div className="rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
                      <p className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        <MapPin size={13} /> {order.is_kitchen_order ? 'Dining table' : order.order_type === 'pickup' ? 'Pickup' : 'Home Delivery address'}
                      </p>
                      {order.is_kitchen_order ? (
                        <p className="text-xs leading-5 text-slate-700">
                          Table {order.table_number}{order.bill_number ? ` · Bill ${order.bill_number}` : ''} · Round {order.round_number}
                        </p>
                      ) : order.address ? (
                        <p className="text-xs leading-5 text-slate-700">
                          {[order.address.address_line, order.address.area_locality, order.address.landmark, order.address.city, order.address.state, order.address.pincode].filter(Boolean).join(', ')}
                        </p>
                      ) : (
                        <p className="text-xs font-medium text-slate-600">Customer pickup at counter</p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5 border-t border-slate-100 px-5 py-4">
                    <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-400"><UtensilsCrossed size={13} /> Items ({order.items.length})</p>
                    {order.items.map((item) => (
                      <div key={`${order.order_number}-${item.food_id}`} className="flex items-center gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-2.5">
                        {item.product_image ? (
                          <img src={imageUrl(item.product_image)} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover ring-1 ring-slate-200/70" />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white text-[#0A4731] ring-1 ring-slate-200/70"><UtensilsCrossed size={17} /></div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-slate-900">{item.product_name}</p>
                          <p className="text-xs text-slate-500">
                            {item.portion_size ? `${item.portion_size} · ` : ''}Qty {item.quantity}
                            {Array.isArray(item.selected_addons) && item.selected_addons.length > 0
                              ? ` · ${item.selected_addons.join(', ')}`
                              : ''}
                          </p>
                          {Object.entries(item.selected_customizations || {}).flatMap(([group, selection]) => {
                            const options = Array.isArray(selection) ? selection : selection ? [selection] : [];
                            return options.map((option) => (
                              <p key={`${group}-${option}`} className="mt-0.5 text-xs text-slate-500">
                                {group === '__custom_request__' ? 'Custom request' : group}: {option}
                              </p>
                            ));
                          })}
                          {item.cooking_notes && <p className="mt-0.5 text-xs italic text-slate-500">Note: {item.cooking_notes}</p>}
                        </div>
                        <p className="shrink-0 font-mono text-sm font-bold text-slate-900">₹{Number(item.total_price).toFixed(2)}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <footer className="flex flex-col gap-4 border-t border-slate-100 bg-slate-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {String(order.payment_method).toUpperCase()} · Payment {order.payment_status}
                    </p>
                    <p className="mt-1 font-mono text-lg font-black text-slate-900">₹{Number(order.total_amount).toFixed(2)}</p>
                  </div>
                  {!isCustomer && !order.is_kitchen_order && (
                    <div className="text-xs font-semibold text-slate-600">
                      <span className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Update order</span>
                      {renderOrderStatusControl(order)}
                      {canAssignDelivery && order.order_type === 'home_delivery' && (
                        <div className="mt-2 text-xs text-slate-600">
                          <span className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Delivery partner</span>
                          {renderPartnerAssignment(order)}
                        </div>
                      )}
                    </div>
                  )}
                </footer>
              </article>
              );
            })}
          </div>
        )}
        {!loading && !error && visibleOrders.length > 0 && (
          <nav aria-label="Order pages" className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-600">
              Showing {pageOffset + 1}-{Math.min(pageOffset + pageSize, visibleOrders.length)} of {visibleOrders.length} orders
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage(Math.max(1, currentPage - 1))}
                disabled={currentPage === 1}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ChevronLeft size={16} /> Previous
              </button>
              <span className="min-w-20 text-center text-sm font-semibold text-slate-700">
                {currentPage} / {pageCount}
              </span>
              <button
                type="button"
                onClick={() => setPage(Math.min(pageCount, currentPage + 1))}
                disabled={currentPage === pageCount}
                className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Next <ChevronRight size={16} />
              </button>
            </div>
          </nav>
        )}
      </div>
      </main>
      {showDeliveryAssignmentModal && assignmentModalOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-[2px] sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeAssignmentModal();
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-delivery-partner-title"
            className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-white shadow-[0_24px_80px_rgba(15,23,42,0.28)]"
          >
            <header className="flex items-start justify-between gap-4 border-b border-slate-100 px-5 py-4 sm:px-6">
              <div>
                <h2 id="assign-delivery-partner-title" className="text-lg font-extrabold text-slate-900 sm:text-xl">Assign Delivery Partner</h2>
                <p className="mt-1 text-sm text-slate-500">
                  {selectedAssignmentOrder
                    ? <>Order <span className="font-mono font-bold text-slate-700">{selectedAssignmentOrder.order_number}</span></>
                    : 'Choose an order and a delivery partner'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeAssignmentModal}
                disabled={Boolean(updatingOrder)}
                aria-label="Close assignment dialog"
                className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-50"
              >
                <X size={19} />
              </button>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 sm:px-6">
              <label className="mb-4 block text-xs font-bold text-slate-600">
                Home Delivery Order
                <select
                  value={selectedAssignmentOrder?.order_number || ''}
                  onChange={(event) => selectAssignmentOrder(event.target.value)}
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white"
                >
                  <option value="" disabled>Select an order</option>
                  {assignmentOrders.map((order) => (
                    <option key={order.order_number} value={order.order_number}>
                      {order.order_number} · {order.customer_name}
                    </option>
                  ))}
                </select>
              </label>
              {selectedAssignmentOrder?.assigned_delivery_partner_id && (
                <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-3">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#0A4731]">Currently assigned</p>
                  <p className="mt-1 font-semibold text-slate-800">{selectedAssignmentOrder.assigned_partner_name || 'Delivery partner'}</p>
                  {selectedAssignmentOrder.assigned_partner_phone && <p className="mt-0.5 text-sm text-slate-600">{selectedAssignmentOrder.assigned_partner_phone}</p>}
                </div>
              )}

              <label className="relative block">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={partnerSearch}
                  onChange={(event) => setPartnerSearch(event.target.value)}
                  placeholder="Search by name or phone number"
                  aria-label="Search delivery partners"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0A4731] focus:bg-white"
                />
              </label>

              {deliveryPartnersError && (
                <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                  <p>{deliveryPartnersError}</p>
                  <button type="button" onClick={() => { setLoadingDeliveryPartners(true); fetchDeliveryPartners(); }} className="mt-1 font-bold underline">Retry loading partners</button>
                </div>
              )}
              {loadingDeliveryPartners && selectedAssignmentOrder ? (
                <div className="flex items-center justify-center gap-2 py-12 text-sm font-medium text-slate-500">
                  <RefreshCw size={17} className="animate-spin" /> Loading available delivery partners…
                </div>
              ) : !selectedAssignmentOrder ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  {assignableHomeDeliveryOrders.length
                    ? 'Select an unassigned home delivery order to view partners.'
                    : 'There are no unassigned home delivery orders to assign.'}
                </p>
              ) : !deliveryPartnersError && matchingDeliveryPartners.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  {deliveryPartners.length ? 'No partners match your search.' : 'No active delivery partners found.'}
                </p>
              ) : (
                <div className="mt-3 space-y-2">
                  {matchingDeliveryPartners.map((partner) => {
                    const isSelected = selectedPartnerId === partner.employee_id;
                    const available = isPartnerAvailable(partner);
                    const availability = available
                      ? 'Available'
                      : !partner.check_in || partner.check_out
                        ? 'Off shift'
                        : String(partner.available_for_delivery || 'Yes').toLowerCase() === 'no'
                          ? 'Unavailable'
                          : partner.current_status || 'Unavailable';
                    return (
                      <label
                        key={partner.employee_id}
                        className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                          available ? 'cursor-pointer' : 'cursor-not-allowed opacity-65'
                        } ${
                          isSelected ? 'border-[#0A4731] bg-emerald-50/70 ring-1 ring-[#0A4731]/20' : 'border-slate-200'
                        } ${
                          available && !isSelected ? 'hover:border-slate-300 hover:bg-slate-50' : ''
                        }`}
                      >
                        <input
                          type="radio"
                          name="delivery-partner"
                          value={partner.employee_id}
                          checked={isSelected}
                          onChange={() => { setSelectedPartnerId(partner.employee_id); setAssignmentError(''); }}
                          disabled={!available}
                          className="h-4 w-4 accent-[#0A4731]"
                        />
                        {partner.profile_photo ? (
                          <img src={imageUrl(partner.profile_photo)} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
                        ) : (
                          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[#0A4731]/10 text-sm font-bold text-[#0A4731]">
                            {(partner.full_name || 'D').charAt(0).toUpperCase()}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-slate-800">{partner.full_name}</span>
                          <span className="mt-0.5 block text-xs text-slate-500">{partner.phone_number || 'Phone number unavailable'}</span>
                        </span>
                        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${
                          available ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                        }`}>
                          {availability.replaceAll('_', ' ')}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
              {assignmentError && <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{assignmentError}</p>}
            </div>

            <footer className="flex flex-col-reverse gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:justify-end sm:px-6">
              <button
                type="button"
                onClick={closeAssignmentModal}
                disabled={Boolean(updatingOrder)}
                className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={assignSelectedPartner}
                disabled={
                  !selectedAssignmentOrder
                  || !selectedPartnerId
                  || !deliveryPartners.some((partner) => partner.employee_id === selectedPartnerId && isPartnerAvailable(partner))
                  || loadingDeliveryPartners
                  || Boolean(updatingOrder)
                }
                className="admin-primary-button inline-flex h-10 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-50"
              >
                {updatingOrder === selectedAssignmentOrder?.order_number && <RefreshCw size={15} className="animate-spin" />}
                {updatingOrder === selectedAssignmentOrder?.order_number ? 'Assigning…' : 'Assign Delivery Partner'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
}

export default CustomerOrdersPage;
