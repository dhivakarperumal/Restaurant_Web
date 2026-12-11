import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, ArrowRight, ArrowUpRight, CalendarDays, Flame, Layers, Plus, Receipt,
  ChefHat, CircleDollarSign, Clock3, CreditCard, CookingPot, Package,
  PackageCheck, ShoppingBag, Sparkles, Table2,
  TrendingUp, Users, UtensilsCrossed,
} from 'lucide-react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import api, { BACKEND_BASE_URL } from '../api';
import { useAuth } from '../PrivateRouter/AuthContext';

const PERIODS = [
  ['today', 'Today'], ['yesterday', 'Yesterday'], ['week', 'This Week'],
  ['lastWeek', 'Last Week'], ['month', 'This Month'], ['lastMonth', 'Last Month'],
  ['year', 'This Year'], ['lastYear', 'Last Year'], ['all', 'All Dates'], ['custom', 'Custom Range'],
];
const PERIOD_API = { 'this-week': 'week', 'last-week': 'lastWeek', 'this-month': 'month', 'last-month': 'lastMonth', 'last-year': 'lastYear', 'this-year': 'year' };
const STATUS_COLORS = {
  delivered: '#36b65c', served: '#36b65c', preparing: '#1681e8', ready: '#1681e8',
  'ready to serve': '#1681e8', pending: '#f3a900', placed: '#f3a900',
  cancelled: '#f24747', canceled: '#f24747', confirmed: '#8055e8',
  'out for delivery': '#8055e8', out_for_delivery: '#8055e8',
};
const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const getDateKey = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const formatDate = (value, options = { day: '2-digit', month: 'short' }) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : new Intl.DateTimeFormat('en-IN', options).format(date);
};
const formatDateTime = (value) => formatDate(value, { hour: '2-digit', minute: '2-digit' });
const parseImages = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [value];
  } catch {
    return [value];
  }
};
const imageUrl = (value) => {
  if (!value) return '';
  if (/^(https?:\/\/|data:|blob:)/i.test(value)) return value;
  return `${BACKEND_BASE_URL}${value.startsWith('/') ? value : `/${value}`}`;
};
const errorText = (error) => error?.response?.data?.message || 'Some dashboard data could not be loaded.';
const customerRole = (role) => ['user', 'customer'].includes(String(role || '').trim().toLowerCase());
const completedTicket = (status) => ['served', 'delivered'].includes(String(status || '').trim().toLowerCase());
const terminalOrder = (status) => ['delivered', 'completed', 'cancelled', 'canceled'].includes(String(status || '').trim().toLowerCase());

const rangeBounds = (range, from, to) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const shift = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  let start;
  let end;
  switch (range) {
    case 'today': start = today; end = shift(today, 1); break;
    case 'yesterday': start = shift(today, -1); end = today; break;
    case 'this-week': start = shift(today, -((today.getDay() + 6) % 7)); end = shift(today, 1); break;
    case 'last-week': end = shift(today, -((today.getDay() + 6) % 7)); start = shift(end, -7); break;
    case 'this-month': start = new Date(today.getFullYear(), today.getMonth(), 1); end = shift(today, 1); break;
    case 'last-month': start = new Date(today.getFullYear(), today.getMonth() - 1, 1); end = new Date(today.getFullYear(), today.getMonth(), 1); break;
    case 'this-year': start = new Date(today.getFullYear(), 0, 1); end = shift(today, 1); break;
    case 'last-year': start = new Date(today.getFullYear() - 1, 0, 1); end = new Date(today.getFullYear(), 0, 1); break;
    case 'custom':
      if (!from || !to) return null;
      start = new Date(`${from}T00:00:00`);
      end = shift(new Date(`${to}T00:00:00`), 1);
      break;
    default: return null;
  }
  return { start, end };
};
const inRange = (dateValue, range, from, to) => {
  if (range === 'all') return true;
  const bounds = rangeBounds(range, from, to);
  const date = new Date(dateValue);
  return Boolean(bounds && !Number.isNaN(date.getTime()) && date >= bounds.start && date < bounds.end);
};
const normalizeStatus = (status) => {
  const raw = String(status || 'Pending').trim();
  const key = raw.toLowerCase();
  if (['placed', 'pending'].includes(key)) return 'Pending';
  if (key === 'delivered' || key === 'completed' || key === 'served') return 'Delivered';
  if (['preparing', 'processing'].includes(key)) return 'Preparing';
  if (['ready', 'ready to serve'].includes(key)) return 'Ready';
  if (['out_for_delivery', 'out for delivery'].includes(key)) return 'Out for Delivery';
  if (['cancelled', 'canceled'].includes(key)) return 'Cancelled';
  return raw;
};

function MetricCard({ title, value, icon: Icon, cardGradient, borderColor, hint, glowColor, percent, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ background: cardGradient, borderColor }}
      className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left text-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.35)] transition-all duration-250 hover:-translate-y-1 hover:shadow-[0_18px_36px_-10px_rgba(15,23,42,0.45)] sm:p-5"
    >
      {/* Decorative soft ambient orb & corner sheen */}
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30 blur-2xl transition-transform duration-300 group-hover:scale-125 group-hover:opacity-45"
        style={{ backgroundColor: glowColor || '#ffffff' }}
      />
      <div
        className="pointer-events-none absolute -bottom-10 -left-10 h-24 w-24 rounded-full bg-white/10 blur-2xl"
      />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-white/85" />
            <p className="truncate text-[11px] font-bold tracking-wider text-white/85 uppercase">
              {title}
            </p>
          </div>
          <div className="mt-3 truncate text-2xl font-extrabold tracking-tight text-white tabular-nums sm:text-[27px]">
            {value}
          </div>
        </div>

        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-xs transition-transform duration-250 group-hover:scale-105 group-hover:bg-white/25">
          <Icon size={22} strokeWidth={2.2} />
        </div>
      </div>

      <div className="relative z-10 mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-xs backdrop-blur-xs">
        <div className="flex min-w-0 items-center gap-1.5">
          {percent && (
            <span className="inline-flex shrink-0 items-center rounded-md border border-white/20 bg-white/15 px-1.5 py-0.5 text-[11px] font-bold text-white">
              {percent}
            </span>
          )}
          <span className="truncate text-[11px] font-medium text-white/85">{hint}</span>
        </div>

        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white transition-all duration-200 group-hover:bg-white group-hover:text-slate-900">
          <ArrowUpRight size={13} strokeWidth={2.3} />
        </span>
      </div>
    </button>
  );
}

const AdminDashboardOverview = () => {
  const navigate = useNavigate();
  const { userProfile, profileName } = useAuth();
  const [period, setPeriod] = useState('year');
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [snapshot, setSnapshot] = useState({ orders: [], bills: [], kitchenOrders: [], users: [], foods: [], categories: [], inventory: {}, kitchenRequests: [] });
  const [report, setReport] = useState({ summary: null, trend: [], statuses: [] });
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(true);
  const [error, setError] = useState('');
  const [kitchenRequestsLoaded, setKitchenRequestsLoaded] = useState(false);
  const [bannerNow] = useState(() => new Date());

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    Promise.allSettled([
      api.get('/orders/management', { signal: controller.signal }),
      api.get('/table-bills', { signal: controller.signal }),
      api.get('/kitchen-orders', { signal: controller.signal }),
      api.get('/users', { signal: controller.signal }),
      api.get('/foods', { signal: controller.signal }),
      api.get('/inventory/dashboard', { signal: controller.signal }),
      api.get('/inventory/kitchen-requests', { signal: controller.signal }),
      api.get('/categories', { signal: controller.signal }),
    ]).then((results) => {
      if (controller.signal.aborted) return;
      const value = (index, path, fallback) => {
        const response = results[index]?.status === 'fulfilled' ? results[index].value : null;
        return path.reduce((current, key) => current?.[key], response) ?? fallback;
      };
      setSnapshot({
        orders: value(0, ['data', 'data'], []),
        bills: value(1, ['data', 'bills'], []),
        kitchenOrders: value(2, ['data', 'orders'], []),
        users: value(3, ['data', 'data'], []),
        foods: value(4, ['data', 'data'], []),
        inventory: value(5, ['data', 'data'], {}),
        kitchenRequests: value(6, ['data', 'data'], []),
        categories: value(7, ['data', 'data'], []),
      });
      setKitchenRequestsLoaded(results[6]?.status === 'fulfilled');
      const failures = results.filter((result) => result.status === 'rejected');
      setError(failures.length ? 'Some dashboard sections are temporarily unavailable.' : '');
      setLoading(false);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    let active = true;
    const refreshKitchenRequests = async () => {
      try {
        const { data } = await api.get('/inventory/kitchen-requests');
        if (!active || !Array.isArray(data?.data)) return;
        setSnapshot((current) => ({ ...current, kitchenRequests: data.data }));
        setKitchenRequestsLoaded(true);
      } catch {
        // Keep the current list and summary fallback when refresh is unavailable.
      }
    };
    const interval = window.setInterval(refreshKitchenRequests, 15000);
    window.addEventListener('focus', refreshKitchenRequests);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshKitchenRequests);
    };
  }, []);

  const apiRange = PERIOD_API[period] || period;
  useEffect(() => {
    if (period === 'custom' && (!customFrom || !customTo)) {
      setReportLoading(false);
      return undefined;
    }
    const controller = new AbortController();
    const params = {
      range: apiRange,
      ...(period === 'custom' ? { startDate: customFrom, endDate: customTo } : {}),
    };
    setReportLoading(true);
    Promise.all([
      api.get('/revenue/summary', { params, signal: controller.signal }),
      api.get('/revenue/trend', { params: { ...params, trend: ['year', 'lastYear', 'this-year', 'last-year'].includes(period) ? 'year' : 'month', dateBasis: 'delivered' }, signal: controller.signal }),
      api.get('/revenue/status', { params, signal: controller.signal }),
    ]).then(([summaryResponse, trendResponse, statusResponse]) => {
      setReport({ summary: summaryResponse.data.data, trend: trendResponse.data.data, statuses: statusResponse.data.data });
    }).catch((requestError) => {
      if (requestError.name !== 'CanceledError' && requestError.code !== 'ERR_CANCELED') setError(errorText(requestError));
    }).finally(() => {
      if (!controller.signal.aborted) setReportLoading(false);
    });
    return () => controller.abort();
  }, [apiRange, customFrom, customTo, period]);

  const dateRangeOrders = snapshot.orders.filter((order) => inRange(order.created_at || order.order_date, period, customFrom, customTo));
  const dateRangeBills = snapshot.bills.filter((bill) => inRange(bill.created_at, period, customFrom, customTo));
  const activeDeliveryCount = dateRangeOrders.filter((order) => order.order_type === 'home_delivery' && !terminalOrder(order.order_status)).length;
  const customerCount = snapshot.users.filter((user) => customerRole(user.role)).length;
  const statusTotal = report.statuses.reduce((sum, item) => sum + Number(item.count || 0), 0);
  const pendingOrderCount = report.statuses.reduce((count, item) => (
    ['pending', 'placed', 'preparing', 'ready'].includes(String(item.status).toLowerCase())
      ? count + Number(item.count || 0)
      : count
  ), 0);
  const completedOrderCount = report.statuses.reduce((count, item) => (
    ['delivered', 'served', 'completed'].includes(String(item.status).toLowerCase())
      ? count + Number(item.count || 0)
      : count
  ), 0);
  const todayKey = getDateKey(new Date());
  const todayOrders = snapshot.orders.filter((order) => getDateKey(order.created_at || order.order_date) === todayKey);
  const todayBills = snapshot.bills.filter((bill) => getDateKey(bill.created_at) === todayKey);
  const todayOrderCount = todayOrders.length + todayBills.length;
  const todayRevenue = todayOrders
    .filter((order) => ['delivered', 'completed', 'served'].includes(String(order.order_status).toLowerCase()))
    .reduce((sum, order) => sum + Number(order.total_amount || 0), 0)
    + todayBills
      .filter((bill) => String(bill.status).toLowerCase() === 'paid')
      .reduce((sum, bill) => sum + Number(bill.grand_total || 0), 0);

  const ticketGroups = new Map();
  snapshot.kitchenOrders.forEach((ticket) => {
    if (!ticket.bill_id) return;
    const items = ticketGroups.get(ticket.bill_id) || [];
    items.push(ticket);
    ticketGroups.set(ticket.bill_id, items);
  });
  const completedBillIds = new Set(dateRangeBills.filter((bill) => {
    const tickets = ticketGroups.get(bill.bill_id) || [];
    return String(bill.status).toLowerCase() === 'paid' && tickets.length > 0 && tickets.every((ticket) => completedTicket(ticket.status));
  }).map((bill) => bill.bill_id));

  const foodById = new Map(snapshot.foods.map((food) => [String(food.food_id), food]));
  const topItems = new Map();
  const addTopItem = (item, quantity, lineRevenue, saleId) => {
    const id = String(item.food_id || item.product_name || item.food_name || 'item');
    const food = foodById.get(id);
    const name = item.food_name || item.product_name || food?.food_name || 'Menu item';
    const entry = topItems.get(id) || {
      id,
      name,
      quantity: 0,
      revenue: 0,
      orderIds: new Set(),
      image: item.product_image || parseImages(food?.food_images)[0] || '',
    };
    entry.quantity += Number(quantity || 0);
    entry.revenue += Number(lineRevenue || 0);
    entry.orderIds.add(String(saleId));
    topItems.set(id, entry);
  };
  dateRangeOrders.filter((order) => String(order.order_status).toLowerCase() === 'delivered').forEach((order, index) => {
    const saleId = order.order_id || order.order_number || `order-${index}`;
    (order.items || []).forEach((item) => addTopItem(item, item.quantity, item.total_price, saleId));
  });
  dateRangeBills.filter((bill) => completedBillIds.has(bill.bill_id)).forEach((bill) => {
    (ticketGroups.get(bill.bill_id) || []).forEach((ticket) => (ticket.items || []).forEach((item) => {
      addTopItem(item, item.quantity, Number(item.quantity) * Number(item.unit_price), `bill-${bill.bill_id}`);
    }));
  });
  const topSellingItems = [...topItems.values()]
    .map(({ orderIds, ...item }) => ({ ...item, orders: orderIds.size }))
    .sort((a, b) => b.orders - a.orders || b.quantity - a.quantity)
    .slice(0, 5);
  const maxTopItemOrders = topSellingItems[0]?.orders || 1;
  const visibleFoods = snapshot.foods.filter((food) => (
    food.is_menu_visible && String(food.status || '').toLowerCase() === 'active'
  ));
  const categoryTiles = snapshot.categories
    .filter((category) => String(category.status || 'Active').toLowerCase() === 'active')
    .map((category) => {
      const categoryFoods = visibleFoods.filter((food) => (
        (category.category_id && String(food.category_id) === String(category.category_id))
        || String(food.category_name || '').trim().toLowerCase() === String(category.category_name || '').trim().toLowerCase()
      ));
      return {
        name: category.category_name || 'Category',
        count: categoryFoods.length,
        image: category.category_image || categoryFoods.map((food) => parseImages(food.food_images)[0]).find(Boolean) || '',
      };
    })
    .filter((category) => category.count > 0)
    .slice(0, 6);

  const recentOrders = [
    ...dateRangeOrders.map((order) => ({
      id: order.order_number,
      customer: order.customer_name || 'Customer',
      items: `${(order.items || []).reduce((sum, item) => sum + Number(item.quantity || 0), 0)} items`,
      type: order.order_type === 'home_delivery' ? 'Home Delivery' : 'Take Away',
      amount: Number(order.total_amount || 0),
      status: normalizeStatus(order.order_status),
      time: order.created_at,
      path: `/admin/orders`,
    })),
    ...dateRangeBills.map((bill) => ({
      id: bill.bill_number,
      customer: bill.server_name || `Table ${bill.table_number}`,
      items: `${(ticketGroups.get(bill.bill_id) || []).reduce((sum, ticket) => sum + (ticket.items || []).reduce((count, item) => count + Number(item.quantity || 0), 0), 0)} items`,
      type: 'Dine In',
      amount: Number(bill.grand_total || 0),
      status: completedBillIds.has(bill.bill_id) ? 'Delivered' : normalizeStatus(bill.status),
      time: bill.created_at,
      path: '/admin/billing/history',
    })),
  ].sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0)).slice(0, 5);

  const statusData = report.statuses.filter((item) => Number(item.count) > 0).map((item) => ({
    ...item,
    color: STATUS_COLORS[String(item.status).toLowerCase()] || '#8a9690',
  }));
  const orderCountsByBucket = new Map();
  const addOrderCount = (dateValue) => {
    const dateKey = getDateKey(dateValue);
    if (!dateKey) return;
    const bucket = ['year', 'lastYear'].includes(period) ? dateKey.slice(0, 7) : dateKey;
    orderCountsByBucket.set(bucket, (orderCountsByBucket.get(bucket) || 0) + 1);
  };
  snapshot.orders.forEach((order) => addOrderCount(order.created_at || order.order_date));
  snapshot.bills.forEach((bill) => addOrderCount(bill.created_at));
  const rawChartData = period === 'year'
    ? Array.from({ length: 12 }, (_, monthIndex) => {
      const monthDate = new Date(new Date().getFullYear(), monthIndex, 1);
      const monthKey = `${monthDate.getFullYear()}-${String(monthIndex + 1).padStart(2, '0')}`;
      const entry = report.trend.find((item) => String(item.date).slice(0, 7) === monthKey);
      return {
        date: monthKey,
        revenue: Number(entry?.revenue || 0),
        label: formatDate(monthDate, { month: 'short' }),
      };
    })
    : ['week', 'lastWeek'].includes(period)
      ? Array.from({ length: 7 }, (_, dayIndex) => {
        const weekStart = new Date();
        weekStart.setHours(0, 0, 0, 0);
        weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7) - (period === 'lastWeek' ? 7 : 0));
        const date = new Date(weekStart);
        date.setDate(date.getDate() + dayIndex);
        const dateKey = getDateKey(date);
        const entry = report.trend.find((item) => String(item.date).slice(0, 10) === dateKey);
        return {
          date: dateKey,
          revenue: Number(entry?.revenue || 0),
          label: formatDate(date, { weekday: 'short' }),
        };
      })
      : report.trend.map((entry) => ({
      ...entry,
      label: formatDate(entry.date, ['lastYear', 'this-year', 'last-year'].includes(period) ? { month: 'short', year: '2-digit' } : { day: '2-digit', month: 'short' }),
    }));
  const chartData = rawChartData.map((entry) => {
    const bucketLength = ['year', 'lastYear'].includes(period) ? 7 : 10;
    const bucket = String(entry.date).slice(0, bucketLength);
    return { ...entry, orders: orderCountsByBucket.get(bucket) || 0 };
  });
  const chartOrderTotal = chartData.reduce((sum, entry) => sum + Number(entry.orders || 0), 0);
  const peakOrderEntry = chartData.reduce(
    (best, entry) => (Number(entry.orders || 0) > Number(best?.orders || 0) ? entry : best),
    chartData[0] || { label: '—', orders: 0 }
  );
  const avgOrdersPerBucket = chartData.length ? Math.round((chartOrderTotal / chartData.length) * 10) / 10 : 0;
  const chartRevenueTotal = chartData.reduce((sum, entry) => sum + Number(entry.revenue || 0), 0);
  const peakRevenueEntry = chartData.reduce(
    (best, entry) => (Number(entry.revenue || 0) > Number(best?.revenue || 0) ? entry : best),
    chartData[0] || { label: '—', revenue: 0 }
  );
  const quickActions = [
    { label: 'Add Food Item', subtitle: 'Create menu dish', icon: CookingPot, path: '/admin/products/add', tileHover: 'hover:border-emerald-300 hover:bg-emerald-50/40', iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-emerald-600/25' },
    { label: 'New Order', subtitle: 'Open POS billing', icon: ShoppingBag, path: '/admin/billing/new', tileHover: 'hover:border-sky-300 hover:bg-sky-50/40', iconBg: 'bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-blue-600/25' },
    { label: 'Manage Menu', subtitle: 'Dishes & pricing', icon: UtensilsCrossed, path: '/admin/products', tileHover: 'hover:border-amber-300 hover:bg-amber-50/40', iconBg: 'bg-gradient-to-br from-amber-500 to-yellow-600 text-white shadow-amber-500/25' },
    { label: 'View Reports', subtitle: 'Inventory & sales', icon: TrendingUp, path: '/admin/inventory/reports', tileHover: 'hover:border-violet-300 hover:bg-violet-50/40', iconBg: 'bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-purple-600/25' },
    { label: 'Manage Users', subtitle: 'Customer accounts', icon: Users, path: '/admin/customers', tileHover: 'hover:border-rose-300 hover:bg-rose-50/40', iconBg: 'bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-rose-500/25' },
    { label: 'Inventory', subtitle: 'Monitor stock', icon: Package, path: '/admin/inventory/products', tileHover: 'hover:border-teal-300 hover:bg-teal-50/40', iconBg: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-teal-600/25' },
    { label: 'Categories', subtitle: 'Organize menu', icon: Layers, path: '/admin/products/categories', tileHover: 'hover:border-indigo-300 hover:bg-indigo-50/40', iconBg: 'bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-indigo-600/25' },
    { label: 'Expenses', subtitle: 'Track spending', icon: Receipt, path: '/admin/expenses', tileHover: 'hover:border-[#FDBA74] hover:bg-[#FFF7ED]/60', iconBg: 'bg-gradient-to-br from-[#F97316] to-[#EA580C] text-white shadow-[#EA580C]/25' },
  ];
  const listedPendingKitchenCount = snapshot.kitchenRequests.filter(
    (request) => ['pending', 'approved'].includes(String(request.status || '').trim().toLowerCase())
  ).length;
  const pendingKitchenCount = kitchenRequestsLoaded
    ? listedPendingKitchenCount
    : Number(snapshot.inventory.pendingKitchenRequests || 0);
  const openBillsCount = snapshot.bills.filter((bill) => String(bill.status).toLowerCase() === 'active').length;
  const stats = [
    { title: 'Total Orders', value: reportLoading ? '—' : statusTotal.toLocaleString('en-IN'), hint: 'in selected period', icon: ShoppingBag, cardGradient: 'linear-gradient(135deg, #C2410C 0%, #7C2D12 100%)', borderColor: 'rgba(251, 146, 60, 0.35)', glowColor: '#FB923C', percent: '↑ 12%', path: '/admin/orders' },
    { title: 'Total Revenue', value: reportLoading ? '—' : money(report.summary?.totalRevenue), hint: 'in selected period', icon: CircleDollarSign, cardGradient: 'linear-gradient(135deg, #047857 0%, #064E3B 100%)', borderColor: 'rgba(52, 211, 153, 0.35)', glowColor: '#34D399', percent: '↑ 18%', path: '/admin/revenue' },
    { title: 'Total Customers', value: loading ? '—' : customerCount.toLocaleString('en-IN'), hint: 'registered diners', icon: Users, cardGradient: 'linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)', borderColor: 'rgba(96, 165, 250, 0.35)', glowColor: '#60A5FA', percent: '↑ 10%', path: '/admin/customers' },
    { title: 'Total Menu Items', value: loading ? '—' : snapshot.foods.length.toLocaleString('en-IN'), hint: 'active catalog', icon: ChefHat, cardGradient: 'linear-gradient(135deg, #BE123C 0%, #881337 100%)', borderColor: 'rgba(251, 113, 133, 0.35)', glowColor: '#FB7185', percent: '↑ 5%', path: '/admin/products' },
    { title: 'Pending Orders', value: reportLoading ? '—' : pendingOrderCount.toLocaleString('en-IN'), hint: 'awaiting completion', icon: Clock3, cardGradient: 'linear-gradient(135deg, #B45309 0%, #78350F 100%)', borderColor: 'rgba(251, 191, 36, 0.35)', glowColor: '#FBBF24', path: '/admin/orders' },
    { title: 'Completed Orders', value: reportLoading ? '—' : completedOrderCount.toLocaleString('en-IN'), hint: 'served & delivered', icon: PackageCheck, cardGradient: 'linear-gradient(135deg, #6D28D9 0%, #4C1D95 100%)', borderColor: 'rgba(167, 139, 250, 0.35)', glowColor: '#A78BFA', path: '/admin/orders/delivery' },
    { title: "Today's Revenue", value: loading ? '—' : money(todayRevenue), hint: 'from completed orders', icon: CreditCard, cardGradient: 'linear-gradient(135deg, #0F766E 0%, #134E4A 100%)', borderColor: 'rgba(45, 212, 191, 0.35)', glowColor: '#2DD4BF', path: '/admin/revenue' },
    { title: "Today's Orders", value: loading ? '—' : todayOrderCount.toLocaleString('en-IN'), hint: 'across all channels', icon: ShoppingBag, cardGradient: 'linear-gradient(135deg, #4338CA 0%, #312E81 100%)', borderColor: 'rgba(129, 140, 248, 0.35)', glowColor: '#818CF8', path: '/admin/orders' },
  ];
  const rangeUnfinished = period === 'custom' && (!customFrom || !customTo);
  const currentHour = bannerNow.getHours();
  const timeGreeting = currentHour < 12 ? 'Good Morning' : currentHour < 17 ? 'Good Afternoon' : 'Good Evening';
  const adminName = userProfile?.displayName || profileName || 'Admin';
  const todayLabel = formatDate(bannerNow, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <main className="min-h-screen space-y-4 pb-8 text-[#17231b] sm:space-y-5">
      <section
        aria-label="Admin welcome banner"
        className="relative overflow-hidden rounded-2xl border border-emerald-900/20 bg-gradient-to-br from-[#0A4731] via-[#0E593E] to-[#062D22] p-5 text-white shadow-[0_14px_34px_-12px_rgba(10,71,49,0.45)] sm:p-6"
      >
        <div className="pointer-events-none absolute -right-12 -top-14 h-52 w-52 rounded-full bg-emerald-400/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-amber-300/10 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-white/10 px-3 py-1 text-emerald-100 backdrop-blur-sm">
                <Sparkles size={12} className="text-amber-300" />
                {timeGreeting}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/15 px-3 py-1 text-white/85">
                <CalendarDays size={12} className="text-emerald-300" />
                {todayLabel}
              </span>
            </div>

            <h1 className="mt-3 text-xl font-extrabold tracking-tight text-white sm:text-2xl">
              Welcome back, {adminName}!
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-emerald-100/85 sm:text-sm">
              Here’s what’s happening across your restaurant’s dining, delivery, and kitchen operations today.
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 text-xs">
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-300" />
                <span className="text-emerald-100/85">Today’s Orders:</span>
                <strong className="font-bold text-white">{loading ? '—' : todayOrderCount.toLocaleString('en-IN')}</strong>
              </div>
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-amber-300" />
                <span className="text-emerald-100/85">Open Bills:</span>
                <strong className="font-bold text-white">{loading ? '—' : openBillsCount.toLocaleString('en-IN')}</strong>
              </div>
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 backdrop-blur-sm">
                <span className="h-2 w-2 rounded-full bg-sky-300" />
                <span className="text-emerald-100/85">Active Deliveries:</span>
                <strong className="font-bold text-white">{loading ? '—' : activeDeliveryCount.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center lg:flex-col lg:items-end">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/admin/billing/new')}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#0A4731] shadow-md transition hover:-translate-y-0.5 hover:bg-emerald-50"
              >
                <Plus size={15} strokeWidth={2.5} />
                New Order
              </button>
              <button
                type="button"
                onClick={() => navigate('/admin/orders')}
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition hover:bg-white/20"
              >
                View All Orders
                <ArrowRight size={14} />
              </button>
            </div>

            {period === 'custom' && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/15 bg-black/15 p-1.5 backdrop-blur-sm">
                <input type="date" aria-label="Start date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} className="h-8 rounded-lg border border-white/20 bg-white px-2 text-xs text-slate-800" />
                <input type="date" aria-label="End date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} className="h-8 rounded-lg border border-white/20 bg-white px-2 text-xs text-slate-800" />
              </div>
            )}
          </div>
        </div>
      </section>

      {error && <div role="status" className="border border-[#efd7bd] bg-[#fff8ed] px-4 py-2 text-xs text-[#88602a]">{error}</div>}
      {rangeUnfinished && <div role="status" className="text-xs text-[#88602a]">Select a start and end date to load the custom range.</div>}

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ title, value, hint, icon: Icon, cardGradient, borderColor, glowColor, percent, path }) => (
          <MetricCard
            key={title}
            title={title}
            value={value}
            hint={hint}
            icon={Icon}
            cardGradient={cardGradient}
            borderColor={borderColor}
            glowColor={glowColor}
            percent={percent}
            onClick={() => path && navigate(path)}
          />
        ))}
      </section>

      <section aria-label="Menu categories">
        <div className="mb-2.5 flex items-center justify-between px-0.5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-600" />
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">Menu Categories</h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('/admin/products')}
            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 transition hover:text-emerald-900"
          >
            View Menu
            <ArrowRight size={13} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {loading ? [0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white shadow-sm" />
          )) : categoryTiles.length ? categoryTiles.map((category) => (
            <button
              type="button"
              key={category.name}
              onClick={() => navigate('/admin/products')}
              className="group relative flex h-36 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/80 bg-gradient-to-br from-[#0A4731] to-[#062D22] p-3.5 text-left shadow-[0_8px_22px_-8px_rgba(15,23,42,0.28)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_32px_-10px_rgba(10,71,49,0.35)]"
            >
              <UtensilsCrossed size={28} className="pointer-events-none absolute inset-0 m-auto text-white/20" />
              {category.image && (
                <img
                  src={imageUrl(category.image)}
                  alt={category.name}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                  onError={(event) => { event.currentTarget.style.display = 'none'; }}
                />
              )}

              {/* Dark gradient scrim for crisp readability */}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-slate-950/15 transition-opacity duration-300 group-hover:from-slate-950/95" />

              {/* Top-right action badge */}
              <div className="relative z-10 flex justify-end">
                <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-white/20 text-white backdrop-blur-md transition-all duration-200 group-hover:bg-white group-hover:text-slate-900">
                  <ArrowUpRight size={13} strokeWidth={2.4} />
                </span>
              </div>

              {/* Bottom title & count */}
              <div className="relative z-10 min-w-0">
                <h4 className="truncate text-sm font-extrabold tracking-tight text-white drop-shadow-xs">
                  {category.name}
                </h4>
                <div className="mt-1.5 flex items-center">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
                    <span>{category.count}</span>
                    <span className="font-medium text-white/85">{category.count === 1 ? 'item' : 'items'}</span>
                  </span>
                </div>
              </div>
            </button>
          )) : (
            <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-8 text-center text-xs font-medium text-slate-500">
              No visible food categories found.
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <article className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.10)] sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF3EB] text-[#EA580C] ring-1 ring-inset ring-[#FED7AA]/80">
                <ShoppingBag size={18} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">Order Overview</h2>
                <p className="truncate text-[11px] text-slate-500">Order volume across selected timeline</p>
              </div>
            </div>
            <label className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white">
              <CalendarDays size={13} className="text-[#EA580C]" />
              <span className="sr-only">Order overview date range</span>
              <select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Order overview date range" className="max-w-[120px] bg-transparent outline-none">
                {PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>

          <div className="mb-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-200/70 bg-slate-50/75 p-2.5 text-xs">
            <div className="min-w-0">
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">In Range</span>
              <strong className="mt-0.5 block truncate text-sm font-extrabold text-slate-900 tabular-nums">{chartOrderTotal.toLocaleString('en-IN')}</strong>
            </div>
            <div className="min-w-0 border-x border-slate-200/70 px-2">
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">Peak</span>
              <strong className="mt-0.5 block truncate text-sm font-extrabold text-[#EA580C] tabular-nums">
                {peakOrderEntry?.orders ? `${peakOrderEntry.label} · ${peakOrderEntry.orders}` : '—'}
              </strong>
            </div>
            <div className="min-w-0 pl-1">
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">Avg / Period</span>
              <strong className="mt-0.5 block truncate text-sm font-extrabold text-slate-900 tabular-nums">{avgOrdersPerBucket}</strong>
            </div>
          </div>

          <div className="h-[210px] sm:h-[230px]">
            {reportLoading ? <div className="h-full animate-pulse rounded-xl bg-slate-100" /> : chartData.length ? <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="orderOverviewBarGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#EA580C" stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#FB923C" stopOpacity={0.65} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 500 }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  cursor={{ fill: 'rgba(249, 115, 22, 0.08)', radius: 8 }}
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.15)', fontSize: '12px', fontWeight: 600 }}
                  formatter={(value) => [Number(value).toLocaleString('en-IN'), 'Orders']}
                />
                <Bar dataKey="orders" name="Orders" fill="url(#orderOverviewBarGradient)" maxBarSize={28} radius={[8, 8, 2, 2]} />
              </BarChart>
            </ResponsiveContainer> : <div className="grid h-full place-items-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">No order data available for this range.</div>}
          </div>
        </article>

        <article className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.10)] sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80">
                <CircleDollarSign size={18} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">Revenue Overview</h2>
                <p className="truncate text-[11px] text-slate-500">Earnings trend across selected timeline</p>
              </div>
            </div>
            <label className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-[11px] font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white">
              <CalendarDays size={13} className="text-emerald-600" />
              <span className="sr-only">Revenue overview date range</span>
              <select value={period} onChange={(event) => setPeriod(event.target.value)} aria-label="Revenue overview date range" className="max-w-[120px] bg-transparent outline-none">
                {PERIODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-200/70 bg-slate-50/75 p-2.5 text-xs">
            <div className="min-w-0">
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">Period Revenue</span>
              <strong className="mt-0.5 block truncate text-sm font-extrabold text-slate-900 tabular-nums">{money(chartRevenueTotal)}</strong>
            </div>
            <div className="min-w-0 border-l border-slate-200/70 pl-3">
              <span className="block truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">Best Period</span>
              <strong className="mt-0.5 block truncate text-sm font-extrabold text-emerald-700 tabular-nums">
                {peakRevenueEntry?.revenue ? `${peakRevenueEntry.label} · ${money(peakRevenueEntry.revenue)}` : '—'}
              </strong>
            </div>
          </div>

          <div className="h-[210px] sm:h-[230px]">
            {reportLoading ? <div className="h-full animate-pulse rounded-xl bg-slate-100" /> : chartData.length ? <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="revenueOverviewGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#64748b', fontWeight: 500 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: '#64748b' }} tickFormatter={(value) => value >= 1000 ? `${Math.round(value / 1000)}K` : value} />
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.15)', fontSize: '12px', fontWeight: 600 }}
                  formatter={(value) => [money(value), 'Revenue']}
                />
                <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#059669" strokeWidth={2.5} fill="url(#revenueOverviewGradient)" dot={{ r: 3, fill: '#059669', strokeWidth: 0 }} activeDot={{ r: 5, fill: '#0A4731', stroke: '#ffffff', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer> : <div className="grid h-full place-items-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">No revenue data available for this range.</div>}
          </div>
        </article>

        <article className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.10)] sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200/80">
                <PackageCheck size={18} strokeWidth={2.2} />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">Order Status</h2>
                <p className="truncate text-[11px] text-slate-500">Breakdown across selected period</p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700 tabular-nums">
              {statusTotal.toLocaleString('en-IN')} Total
            </span>
          </div>
          <div className="relative h-[220px] sm:h-[240px]">
            {reportLoading ? <div className="h-full animate-pulse rounded-xl bg-slate-100" /> : statusData.length ? <>
              <ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={statusData} dataKey="count" nameKey="status" cx="50%" cy="50%" innerRadius={64} outerRadius={92} paddingAngle={3} stroke="none">{statusData.map((entry) => <Cell key={entry.status} fill={entry.color} />)}</Pie><Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 10px 25px -5px rgba(15, 23, 42, 0.15)', fontSize: '12px', fontWeight: 600 }} /></PieChart></ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><strong className="text-2xl font-extrabold text-slate-900 tabular-nums">{statusTotal.toLocaleString('en-IN')}</strong><span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Orders</span></div>
            </> : <div className="grid h-full place-items-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400">No order status data.</div>}
          </div>
          <ul className="grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2">
            {statusData.slice(0, 6).map((status) => (
              <li key={status.status} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50/80 px-2.5 py-1.5 text-[11px]">
                <span className="flex min-w-0 items-center gap-2 font-medium text-slate-600">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: status.color }} />
                  <span className="truncate">{status.status}</span>
                </span>
                <strong className="font-bold text-slate-900 tabular-nums">{status.count}</strong>
              </li>
            ))}
          </ul>
        </article>

        <article className="relative isolate flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.10)] sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">Quick Access</h2>
              <p className="mt-0.5 text-[11px] text-slate-500">Jump straight to common restaurant workflows</p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200/80">
              <Sparkles size={11} />
              {quickActions.length} Shortcuts
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {quickActions.map(({ label, subtitle, icon: Icon, path, tileHover, iconBg }) => (
              <button
                type="button"
                key={label}
                onClick={() => navigate(path)}
                className={`group flex items-center gap-3 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-left transition-all duration-200 hover:-translate-y-0.5 hover:bg-white hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${tileHover}`}
              >
                <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl shadow-sm transition-transform duration-200 group-hover:scale-105 ${iconBg}`}>
                  <Icon size={18} strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold text-slate-800 group-hover:text-slate-950">{label}</div>
                  <div className="truncate text-[11px] font-medium text-slate-500">{subtitle}</div>
                </div>
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white text-slate-400 shadow-2xs ring-1 ring-slate-200/70 transition-all duration-200 group-hover:bg-slate-900 group-hover:text-white group-hover:ring-slate-900">
                  <ArrowUpRight size={13} strokeWidth={2.2} />
                </span>
              </button>
            ))}
          </div>
        </article>
      </section>

      <section className="grid gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(270px,0.85fr)]">
        <article className="min-w-0 border border-slate-200/80 bg-white shadow-[0_2px_12px_-3px_rgba(0,0,0,0.04)] rounded-xl border-slate-200/90 p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-bold text-slate-800 sm:text-base">Recent Orders</h2><button type="button" onClick={() => navigate('/admin/orders')} className="border border-[#e4e9e5] px-2.5 py-1 text-[10px] font-medium text-[#5d6c62] hover:bg-[#f6f8f6]">View All</button></div>
          <div className="overflow-hidden rounded-xl border border-slate-200/80">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-[11px]">
              <thead className="text-xs font-bold uppercase tracking-wide text-white" style={{ background: "var(--admin-sidebar-bg)" }}><tr>{['S No', 'Order ID', 'Customer', 'Items', 'Type', 'Amount', 'Status', 'Time', ''].map((heading) => <th key={heading} className="whitespace-nowrap px-4 py-4">{heading}</th>)}</tr></thead>
              <tbody className="divide-y divide-[#edf1ed]">
                {loading ? [0, 1, 2, 3].map((row) => <tr key={row}>{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((cell) => <td key={cell} className="px-2.5 py-3"><span className="block h-3 animate-pulse bg-[#f0f3f0]" /></td>)}</tr>) : recentOrders.length ? recentOrders.map((order, index) => {
                  const tone = order.status === 'Delivered' ? 'bg-[#e6f8e9] text-[#259346]' : order.status === 'Cancelled' ? 'bg-[#fff0ee] text-[#db5549]' : order.status === 'Preparing' || order.status === 'Out for Delivery' ? 'bg-[#f1eaff] text-[#7652c6]' : order.status === 'Ready' ? 'bg-[#eaf2ff] text-[#3979d8]' : 'bg-[#fff5df] text-[#d58400]';
                  return <tr key={`${order.id}-${index}`} className="hover:bg-[#fafcfa]"><td className="whitespace-nowrap px-2.5 py-3 font-semibold text-[#4f5f54]">{index + 1}</td><td className="whitespace-nowrap px-2.5 py-3 font-mono text-[#3d4b41]">{order.id || '—'}</td><td className="max-w-36 truncate px-2.5 py-3 text-[#3d4b41]">{order.customer}</td><td className="whitespace-nowrap px-2.5 py-3 text-[#68766d]">{order.items}</td><td className="whitespace-nowrap px-2.5 py-3 text-[#68766d]">{order.type}</td><td className="whitespace-nowrap px-2.5 py-3 font-semibold">{money(order.amount)}</td><td className="px-2.5 py-3"><span className={`whitespace-nowrap px-2 py-1 text-[10px] font-semibold ${tone}`}>{order.status}</span></td><td className="whitespace-nowrap px-2.5 py-3 text-slate-400">{formatDateTime(order.time)}</td><td className="px-2.5 py-3"><button type="button" onClick={() => navigate(order.path)} aria-label={`Open ${order.id}`} className="text-slate-500 hover:text-[#1c7c39]">•••</button></td></tr>;
                }) : <tr><td colSpan="9" className="px-3 py-8 text-center text-xs text-[#819087]">No orders for this period.</td></tr>}
              </tbody>
              </table>
            </div>
          </div>
        </article>

        <article className="min-w-0 border border-slate-200/80 bg-white shadow-[0_2px_12px_-3px_rgba(0,0,0,0.04)] rounded-xl border-slate-200/90 p-4 sm:p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 sm:text-base">Trending Food Items</h2>
            <button type="button" onClick={() => navigate('/admin/products')} className="rounded-md px-2 py-1 text-[11px] font-semibold text-blue-600 transition-colors hover:bg-blue-50 hover:text-blue-700">View All</button>
          </div>
          <div>
            {loading ? [0, 1, 2, 3, 4].map((row) => (
              <div key={row} className="flex items-center gap-3 py-2">
                <div className="h-7 w-7 shrink-0 animate-pulse rounded-full bg-slate-100" />
                <div className="h-14 w-14 shrink-0 animate-pulse rounded-xl bg-slate-100" />
                <div className="min-w-0 flex-1">
                  <div className="h-3 w-32 max-w-full animate-pulse rounded bg-slate-100" />
                  <div className="mt-2 h-2 w-full animate-pulse rounded-full bg-slate-100" />
                </div>
              </div>
            )) : topSellingItems.length ? topSellingItems.map((item, index) => (
              <div key={item.id} className="flex items-center gap-3 py-2">
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold ${
                  index === 0 ? 'bg-amber-100 text-amber-800'
                    : index === 2 ? 'bg-orange-100 text-orange-800'
                      : 'bg-slate-100 text-slate-700'
                }`}>{index + 1}</span>
                <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-orange-50 shadow-sm ring-1 ring-black/5">
                  <UtensilsCrossed size={20} className="absolute inset-0 m-auto text-orange-300" />
                  {item.image && <img src={imageUrl(item.image)} alt={item.name} className="relative z-10 h-full w-full object-cover" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-slate-900">{item.name}</p>
                    <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-red-600">
                      <Flame size={14} fill="currentColor" /> Trending
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500">{item.orders.toLocaleString('en-IN')} orders</p>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-gradient-to-r from-orange-500 to-orange-400" style={{ width: `${Math.max(8, (item.orders / maxTopItemOrders) * 100)}%` }} />
                  </div>
                </div>
              </div>
            )) : <div className="py-10 text-center text-xs text-[#819087]">No completed item sales in this period.</div>}
          </div>
        </article>
      </section>

      <section className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            title: 'Total Foods',
            value: loading ? '—' : snapshot.foods.length.toLocaleString('en-IN'),
            detail: 'Items in menu',
            icon: CookingPot,
            cardGradient: 'linear-gradient(135deg, #047857 0%, #064E3B 100%)',
            borderColor: 'rgba(52, 211, 153, 0.35)',
            glowColor: '#34D399',
            path: '/admin/products',
          },
          {
            title: 'Low Stock Items',
            value: loading ? '—' : Number(snapshot.inventory.lowStock || 0).toLocaleString('en-IN'),
            detail: 'Needs restocking',
            icon: AlertTriangle,
            cardGradient: 'linear-gradient(135deg, #B45309 0%, #78350F 100%)',
            borderColor: 'rgba(251, 191, 36, 0.35)',
            glowColor: '#FBBF24',
            path: '/admin/inventory/products',
          },
          {
            title: 'Open Table Bills',
            value: loading ? '—' : openBillsCount.toLocaleString('en-IN'),
            detail: 'Awaiting settlement',
            icon: Table2,
            cardGradient: 'linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)',
            borderColor: 'rgba(96, 165, 250, 0.35)',
            glowColor: '#60A5FA',
            path: '/admin/billing/history',
          },
          {
            title: 'Kitchen Requests',
            value: loading ? '—' : pendingKitchenCount.toLocaleString('en-IN'),
            detail: 'Pending or approved',
            icon: ChefHat,
            cardGradient: 'linear-gradient(135deg, #6D28D9 0%, #4C1D95 100%)',
            borderColor: 'rgba(167, 139, 250, 0.35)',
            glowColor: '#A78BFA',
            path: '/admin/inventory/kitchen-requests',
          },
        ].map(({ title, value, detail, icon: Icon, cardGradient, borderColor, glowColor, path }) => (
          <button
            type="button"
            key={title}
            onClick={() => navigate(path)}
            style={{ background: cardGradient, borderColor }}
            className="group relative flex min-h-[146px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-4 text-left text-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.35)] transition-all duration-250 hover:-translate-y-1 hover:shadow-[0_18px_36px_-10px_rgba(15,23,42,0.45)] sm:p-5"
          >
            <div
              className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30 blur-2xl transition-transform duration-300 group-hover:scale-125 group-hover:opacity-45"
              style={{ backgroundColor: glowColor }}
            />

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-[11px] font-bold tracking-wider text-white/85 uppercase">{title}</h3>
                <div className="mt-2.5 text-[27px] font-extrabold leading-none tracking-tight text-white tabular-nums">{value}</div>
              </div>
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-xs transition-transform duration-250 group-hover:scale-105 group-hover:bg-white/25">
                <Icon size={22} strokeWidth={2.2} />
              </div>
            </div>

            <div className="relative z-10 mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2 backdrop-blur-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-white/20 bg-white/15 px-2 py-0.5 text-[11px] font-bold text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" />
                  Live
                </span>
                <span className="truncate text-[11px] font-medium text-white/85">{detail}</span>
              </div>

              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-white/15 text-white transition-all duration-200 group-hover:bg-white group-hover:text-slate-900">
                <ArrowUpRight size={13} strokeWidth={2.3} />
              </span>
            </div>
          </button>
        ))}
      </section>
    </main>
  );
};

export default AdminDashboardOverview;
