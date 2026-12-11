import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Boxes, Check, ClipboardList, Eye, LayoutGrid, Package, Pencil, Plus, Search, Table2, Trash2, TrendingDown, TrendingUp, X, XCircle } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import api, { BACKEND_BASE_URL } from '../api';
import { useAuth } from '../PrivateRouter/AuthContext';

const PAGE_SIZE = 10;
const MATERIALS = ['Stainless Steel', 'Plastic', 'Ceramic', 'Glass', 'Melamine', 'Paper'];
const UNITS = ['Pieces', 'Sets', 'Packs', 'Boxes', 'Dozens'];
const EMPTY_FORM = {
  item_name: '',
  item_code: '',
  category: '',
  image_url: '',
  material: 'Stainless Steel',
  unit: 'Pieces',
  current_stock: '0',
  purchase_price: '0',
  description: '',
};

const getStatus = (item) => {
  const stock = Number(item.current_stock) || 0;
  if (stock <= 0) return 'Out of Stock';
  if (stock <= Number(item.minimum_stock || 0)) return 'Low Stock';
  return 'Available';
};

const formatCurrency = (value) => new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 2,
}).format(Number(value || 0));

const imageUrl = (value) => {
  if (!value) return '';
  return /^(https?:\/\/|data:|blob:)/i.test(value)
    ? value
    : `${BACKEND_BASE_URL}${value.startsWith('/') ? value : `/${value}`}`;
};

const emptyMovement = (type) => ({
  type,
  quantity: '',
  date: new Date().toISOString().slice(0, 10),
  remarks: '',
});

const getRequestItems = (request) => request.items?.length
  ? request.items
  : [{ item_id: request.item_id, item_name: request.item_name, unit: request.unit, quantity: request.requested_quantity }];

export default function ServerSupplies() {
  const { role } = useAuth();
  const isAdmin = ['admin', 'super admin', 'superadmin'].includes(String(role || '').trim().toLowerCase());
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [requests, setRequests] = useState([]);
  const [requestSearch, setRequestSearch] = useState('');
  const [requestStatus, setRequestStatus] = useState('All');
  const [requesterFilter, setRequesterFilter] = useState('All');
  const [requestSort, setRequestSort] = useState('latest');
  const [requestView, setRequestView] = useState('table');
  const [inventoryView, setInventoryView] = useState('table');
  const [activeTab, setActiveTab] = useState('items');
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [page, setPage] = useState(1);
  const [formOpen, setFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [imageFile, setImageFile] = useState(null);
  const [imageInputKey, setImageInputKey] = useState(0);
  const [saving, setSaving] = useState(false);
  const [viewingItem, setViewingItem] = useState(null);
  const [movements, setMovements] = useState([]);
  const [movementItem, setMovementItem] = useState(null);
  const [movementForm, setMovementForm] = useState(emptyMovement('in'));
  const [savingMovement, setSavingMovement] = useState(false);
  const [requestFormOpen, setRequestFormOpen] = useState(false);
  const [requestItem, setRequestItem] = useState(null);
  const [requestForm, setRequestForm] = useState({ quantity: '', remarks: '' });
  const [requestLines, setRequestLines] = useState([]);
  const [requestCustomMode, setRequestCustomMode] = useState(false);
  const [requestCustomName, setRequestCustomName] = useState('');
  const [requestCustomUnit, setRequestCustomUnit] = useState(UNITS[0]);
  const [savingRequest, setSavingRequest] = useState(false);
  const [processingRequestId, setProcessingRequestId] = useState(null);

  const loadData = useCallback(async ({ showLoading = true } = {}) => {
    if (showLoading) setLoading(true);
    try {
      const [itemsResponse, categoriesResponse, requestsResponse] = await Promise.all([
        api.get('/server-supplies'),
        api.get('/server-supplies/categories'),
        api.get('/server-supplies/requests'),
      ]);
      setItems(itemsResponse.data?.data || []);
      setCategories(categoriesResponse.data?.data || []);
      setRequests(requestsResponse.data?.data || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Unable to load serving supplies.');
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const categoryName = (category) => category.category_name || category.name || String(category);
  const filteredItems = useMemo(() => items.filter((item) => {
    const query = search.trim().toLowerCase();
    const matchesSearch = !query || [item.item_name, item.item_code]
      .some((value) => String(value || '').toLowerCase().includes(query));
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesStatus = selectedStatus === 'All' || (item.status || getStatus(item)) === selectedStatus;
    return matchesSearch && matchesCategory && matchesStatus;
  }), [items, search, selectedCategory, selectedStatus]);

  const pageCount = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageItems = filteredItems.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const itemsByCategory = useMemo(() => {
    const groups = new Map();
    items.forEach((item) => {
      if (!groups.has(item.category)) groups.set(item.category, []);
      groups.get(item.category).push(item);
    });
    return [...groups.entries()];
  }, [items]);
  const requesters = [...new Set(requests.map((request) => request.requested_by).filter(Boolean))];
  const requestStatusCounts = useMemo(() => requests.reduce((counts, request) => {
    const status = String(request.status || '').trim().toLowerCase();
    if (status === 'approved') counts.approved += 1;
    if (status === 'pending') counts.pending += 1;
    if (status === 'rejected') counts.rejected += 1;
    return counts;
  }, { approved: 0, pending: 0, rejected: 0 }), [requests]);
  const filteredRequests = useMemo(() => {
    const query = requestSearch.trim().toLowerCase();
    return requests
      .filter((request) => {
        const matchesSearch = !query || [
          request.id,
          request.requested_by,
          request.remarks,
          ...getRequestItems(request).flatMap((item) => [item.item_name, item.item_code]),
        ].some((value) => String(value || '').toLowerCase().includes(query));
        const matchesStatus = requestStatus === 'All' || request.status === requestStatus.toLowerCase();
        const matchesRequester = requesterFilter === 'All' || request.requested_by === requesterFilter;
        return matchesSearch && matchesStatus && matchesRequester;
      })
      .sort((a, b) => {
        const difference = new Date(a.requested_at).getTime() - new Date(b.requested_at).getTime();
        return requestSort === 'latest' ? -difference : difference;
      });
  }, [requests, requestSearch, requestStatus, requesterFilter, requestSort]);
  const lowStockCount = items.filter((item) => getStatus(item) === 'Low Stock').length;
  const outOfStockCount = items.filter((item) => getStatus(item) === 'Out of Stock').length;
  const availableStock = items.reduce((total, item) => total + (Number(item.current_stock) || 0), 0);
  const categoryCounts = categories.map((category) => {
    const name = categoryName(category);
    return { name, count: items.filter((item) => item.category === name).length };
  });

  const openAddForm = () => {
    setEditingItem(null);
    setForm({ ...EMPTY_FORM, category: categoryName(categories[0] || { name: '' }) });
    setImageFile(null);
    setFormOpen(true);
  };

  const openEditForm = (item) => {
    setEditingItem(item);
    setForm({
      ...EMPTY_FORM,
      ...item,
      current_stock: String(item.current_stock ?? 0),
      purchase_price: String(item.purchase_price ?? 0),
    });
    setImageFile(null);
    setFormOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const addAnother = event.nativeEvent.submitter?.value === 'add-another' && !editingItem;
    const stock = Number(form.current_stock);
    const price = Number(form.purchase_price);
    if (![stock, price].every(Number.isFinite) || stock < 0 || price < 0) {
      toast.error('Stock and purchase price must be zero or greater.');
      return;
    }

    setSaving(true);
    try {
      let uploadedImage = form.image_url;
      if (imageFile) {
        const uploadData = new FormData();
        uploadData.append('folder', 'server_supplies');
        uploadData.append('file', imageFile);
        const uploadResponse = await api.post('/upload', uploadData);
        uploadedImage = uploadResponse.data?.url;
        if (!uploadedImage) throw new Error('Image upload did not return a file URL.');
      }
      const payload = {
        ...form,
        image_url: uploadedImage || null,
        current_stock: stock,
        purchase_price: price,
      };
      if (editingItem) {
        await api.put(`/server-supplies/${editingItem.id}`, payload);
        toast.success('Supply item updated.');
      } else {
        await api.post('/server-supplies', payload);
        toast.success('Supply item added.');
      }
      setImageFile(null);
      setImageInputKey((key) => key + 1);
      if (addAnother) {
        setForm({ ...EMPTY_FORM, category: form.category });
      } else {
        setFormOpen(false);
      }
      await loadData();
    } catch (error) {
      toast.error(error?.response?.data?.message || error.message || 'Unable to save supply item.');
    } finally {
      setSaving(false);
    }
  };

  const deleteItem = async (item) => {
    if (!window.confirm(`Delete "${item.item_name}"?`)) return;
    try {
      await api.delete(`/server-supplies/${item.id}`);
      toast.success('Supply item deleted.');
      await loadData();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Unable to delete supply item.');
    }
  };

  const openItemDetails = async (item) => {
    setViewingItem(item);
    setMovements([]);
    try {
      const response = await api.get(`/server-supplies/${item.id}/movements`);
      setMovements(response.data?.data || []);
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Unable to load stock movement history.');
    }
  };

  const saveMovement = async (event) => {
    event.preventDefault();
    const quantity = Number(movementForm.quantity);
    if (!movementItem || !Number.isFinite(quantity) || quantity <= 0) {
      toast.error('Enter a quantity greater than zero.');
      return;
    }
    setSavingMovement(true);
    try {
      await api.post(`/server-supplies/${movementItem.id}/stock-${movementForm.type}`, {
        quantity,
        date: movementForm.date,
        remarks: movementForm.remarks,
      });
      toast.success(movementForm.type === 'in' ? 'Stock received.' : 'Stock usage recorded.');
      setMovementItem(null);
      await loadData();
      if (viewingItem?.id === movementItem.id) await openItemDetails({ ...viewingItem });
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Unable to update supply stock.');
    } finally {
      setSavingMovement(false);
    }
  };

  const submitSupplyRequest = async (event) => {
    event.preventDefault();
    if (!requestLines.length) {
      toast.error('Add at least one supply item to the request.');
      return;
    }
    setSavingRequest(true);
    try {
      await api.post('/server-supplies/requests', {
        items: requestLines.map((line) => line.is_custom
          ? { is_custom: true, item_name: line.item_name, unit: line.unit, quantity: line.quantity }
          : { item_id: line.item.id, quantity: line.quantity }),
        remarks: requestForm.remarks,
      });
      toast.success('Request sent to Admin for approval.');
      setRequestFormOpen(false);
      setRequestItem(null);
      setRequestForm({ quantity: '', remarks: '' });
      setRequestLines([]);
      setRequestCustomMode(false);
      setRequestCustomName('');
      setRequestCustomUnit(UNITS[0]);
      await loadData();
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Unable to submit supply request.');
    } finally {
      setSavingRequest(false);
    }
  };

  const openRequestForm = (item = null) => {
    setRequestItem(item);
    setRequestForm({ quantity: '', remarks: '' });
    setRequestLines([]);
    setRequestCustomMode(false);
    setRequestCustomName('');
    setRequestCustomUnit(UNITS[0]);
    setRequestFormOpen(true);
  };

  const closeRequestForm = () => {
    setRequestFormOpen(false);
    setRequestItem(null);
    setRequestForm({ quantity: '', remarks: '' });
    setRequestLines([]);
    setRequestCustomMode(false);
    setRequestCustomName('');
    setRequestCustomUnit(UNITS[0]);
  };

  const addRequestLine = () => {
    const quantity = Number(requestForm.quantity);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast.error('Enter a quantity greater than zero.');
      return;
    }
    if (requestCustomMode) {
      const itemName = requestCustomName.trim();
      if (!itemName) {
        toast.error('Enter a name for the custom supply item.');
        return;
      }
      if (requestLines.some((line) => line.is_custom && line.item_name.toLowerCase() === itemName.toLowerCase())) {
        toast.error('This custom item is already in the request.');
        return;
      }
      setRequestLines((lines) => [...lines, {
        is_custom: true,
        item_name: itemName,
        unit: requestCustomUnit,
        quantity,
      }]);
      setRequestCustomMode(false);
      setRequestCustomName('');
      setRequestCustomUnit(UNITS[0]);
      setRequestItem(null);
      setRequestForm((formState) => ({ ...formState, quantity: '' }));
      return;
    }
    if (!requestItem) {
      toast.error('Select a supply item and enter a quantity greater than zero.');
      return;
    }
    if (requestLines.some((line) => !line.is_custom && line.item.id === requestItem.id)) {
      toast.error('This supply item is already in the request.');
      return;
    }
    setRequestLines((lines) => [...lines, {
      item: requestItem,
      item_name: requestItem.item_name,
      unit: requestItem.unit,
      quantity,
      is_custom: false,
    }]);
    setRequestItem(null);
    setRequestForm((formState) => ({ ...formState, quantity: '' }));
  };

  const decideRequest = async (request, decision) => {
    const approved = decision === 'approve';
    const reason = approved
      ? ''
      : window.prompt(`Enter a reason for rejecting the request for ${request.item_name}:`);
    if (!approved && (reason === null || !reason.trim())) {
      if (reason !== null) toast.error('A rejection reason is required.');
      return;
    }
    const requestItems = getRequestItems(request);
    const requestSummary = requestItems.map((item) => `${item.item_name}: ${item.quantity} ${item.unit}`).join(', ');
    const hasCustomItems = requestItems.some((item) => item.is_custom || item.item_id == null);
    const approvalMessage = hasCustomItems
      ? `Approve ${requestSummary}? Catalog stock will be updated for listed catalog items. Custom items will need manual procurement.`
      : `Approve ${requestSummary}? Stock will be updated.`;
    if (approved && !window.confirm(approvalMessage)) return;
    setProcessingRequestId(request.id);
    try {
      await api.patch(`/server-supplies/requests/${request.id}/${decision === 'approve' ? 'approve' : 'reject'}`, { reason });
      toast.success(approved && hasCustomItems
        ? 'Request approved. Custom items require manual procurement.'
        : approved ? 'Request approved and stock updated.' : 'Request rejected.');
      await loadData({ showLoading: false });
    } catch (error) {
      toast.error(error?.response?.data?.message || 'Unable to process supply request.');
    } finally {
      setProcessingRequestId(null);
    }
  };

  const statusClass = (status) => {
    if (status === 'Available') return 'bg-emerald-50 text-emerald-700';
    if (status === 'Low Stock') return 'bg-amber-50 text-amber-700';
    return 'bg-rose-50 text-rose-700';
  };

  const renderStatus = (item) => {
    const status = item.status || getStatus(item);
    return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(status)}`}>{status}</span>;
  };

  return (
    <div className="space-y-6">
      <Toaster position="top-right" />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/90">
      <div className="flex gap-2" role="tablist" aria-label="Serving supplies sections">
        {[
          { id: 'items', label: 'All Supply Items', count: items.length },
          { id: 'requests', label: 'Supply Requests', count: requests.length },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            id={`supplies-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`supplies-panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${activeTab === tab.id ? 'border-[#0A4731] text-[#0A4731]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            {tab.label}
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${activeTab === tab.id ? 'bg-[#0A4731]/10 text-[#0A4731]' : 'bg-slate-100 text-slate-500'}`}>{tab.count}</span>
          </button>
        ))}
      </div>
      {isAdmin && <button type="button" onClick={openAddForm} className="admin-primary-button mb-1 inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition-all">
        <Plus size={17} /> Add Supply Item
      </button>}
      {!isAdmin && <button type="button" onClick={() => openRequestForm()} className="admin-primary-button mb-1 inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-sm transition-all">
        <Plus size={18} /> Request Supplies
      </button>}
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] xl:flex-row xl:items-center">
        {activeTab === 'items' ? <>
          <label className="relative min-w-0 flex-1">
            <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search by item name or code..." aria-label="Search supply items" className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-3 text-sm text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white" />
          </label>
          <select aria-label="Filter by category" value={selectedCategory} onChange={(event) => { setSelectedCategory(event.target.value); setPage(1); }} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white">
            <option value="All">All Categories</option>
            {categories.map((category) => <option key={category.id || categoryName(category)} value={categoryName(category)}>{categoryName(category)}</option>)}
          </select>
          <select aria-label="Filter by stock status" value={selectedStatus} onChange={(event) => { setSelectedStatus(event.target.value); setPage(1); }} className="h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white">
            <option value="All">All Stock Status</option><option value="Available">Available</option><option value="Low Stock">Low Stock</option><option value="Out of Stock">Out of Stock</option>
          </select>
          <div className="flex h-11 shrink-0 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Supply item display mode">
            <button type="button" onClick={() => setInventoryView('grid')} aria-label="Card mode" title="Card mode" aria-pressed={inventoryView === 'grid'} className={`flex w-11 items-center justify-center rounded-[10px] transition-colors ${inventoryView === 'grid' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><LayoutGrid size={18} /></button>
            <button type="button" onClick={() => setInventoryView('table')} aria-label="Table mode" title="Table mode" aria-pressed={inventoryView === 'table'} className={`flex w-11 items-center justify-center rounded-[10px] transition-colors ${inventoryView === 'table' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><Table2 size={18} /></button>
          </div>
        </> : <>
          <label className="relative min-w-0 flex-1">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
            <input type="search" value={requestSearch} onChange={(event) => setRequestSearch(event.target.value)} placeholder="Search request number, item, requester, or remarks..." aria-label="Search supply requests" className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-3 text-sm text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white" />
          </label>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:flex">
            <select value={requesterFilter} onChange={(event) => setRequesterFilter(event.target.value)} aria-label="Filter by requester" className="h-11 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white xl:w-[170px]">
              <option value="All">All Requesters</option>
              {requesters.map((requester) => <option key={requester} value={requester}>{requester}</option>)}
            </select>
            <select value={requestStatus} onChange={(event) => setRequestStatus(event.target.value)} aria-label="Filter by request status" className="h-11 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white xl:w-[165px]">
              <option value="All">All Status</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
            <select value={requestSort} onChange={(event) => setRequestSort(event.target.value)} aria-label="Sort supply requests" className="col-span-2 h-11 min-w-0 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-medium text-slate-700 outline-none transition focus:border-[#0A4731] focus:bg-white sm:col-span-1 xl:w-[175px]">
              <option value="latest">Sort by: Latest</option>
              <option value="oldest">Sort by: Oldest</option>
            </select>
          </div>
          <div className="flex h-11 shrink-0 items-stretch overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Request display mode">
            <button type="button" onClick={() => setRequestView('grid')} aria-label="Grid view" aria-pressed={requestView === 'grid'} className={`flex w-11 items-center justify-center rounded-[10px] transition-colors ${requestView === 'grid' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><LayoutGrid size={18} /></button>
            <button type="button" onClick={() => setRequestView('table')} aria-label="Table view" aria-pressed={requestView === 'table'} className={`flex w-11 items-center justify-center rounded-[10px] transition-colors ${requestView === 'table' ? 'bg-[#0A4731] text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}><Table2 size={18} /></button>
          </div>
        </>}
      </div>

      {activeTab === 'items' && <div id="supplies-panel-items" role="tabpanel" aria-labelledby="supplies-tab-items" className="space-y-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Total Supply Items', value: items.length.toLocaleString('en-IN'), detail: 'in the supply catalog', badge: 'Items', icon: Boxes, cardBg: 'linear-gradient(135deg, #C2410C 0%, #9A3412 52%, #7C2D12 100%)', glowColor: 'rgba(253, 186, 116, 0.28)', shadowColor: 'rgba(154, 52, 18, 0.34)' },
          { label: 'Available Stock', value: availableStock.toLocaleString('en-IN'), detail: 'units currently available', badge: 'Units', icon: Package, cardBg: 'linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)', glowColor: 'rgba(110, 231, 183, 0.28)', shadowColor: 'rgba(6, 78, 59, 0.36)' },
          { label: 'Low Stock Items', value: lowStockCount.toLocaleString('en-IN'), detail: 'need attention', badge: 'Low', icon: AlertTriangle, cardBg: 'linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)', glowColor: 'rgba(252, 211, 77, 0.28)', shadowColor: 'rgba(146, 64, 14, 0.34)' },
          { label: 'Out of Stock Items', value: outOfStockCount.toLocaleString('en-IN'), detail: 'need restocking', badge: 'Empty', icon: TrendingDown, cardBg: 'linear-gradient(135deg, #6D28D9 0%, #5B21B6 52%, #4C1D95 100%)', glowColor: 'rgba(196, 181, 253, 0.28)', shadowColor: 'rgba(91, 33, 182, 0.34)' },
        ].map(({ label, value, detail, badge, icon: Icon, cardBg, glowColor, shadowColor }) => (
          <article key={label} className="group relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-4 text-white transition-all duration-300 hover:-translate-y-1 sm:p-5" style={{ background: cardBg, boxShadow: `0 12px 26px -10px ${shadowColor}` }}>
            <div className="pointer-events-none absolute -right-7 -top-7 h-32 w-32 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: glowColor }} />
            <div className="pointer-events-none absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[11px] font-bold uppercase tracking-wider text-white/80">{label}</h2>
                <p className="mt-2.5 truncate text-[24px] font-black tracking-tight text-white drop-shadow-sm sm:text-[28px]">{value}</p>
              </div>
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110"><Icon size={23} strokeWidth={2.2} /></div>
            </div>
            <div className="relative z-10 mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2.5 py-0.5 text-[11px] font-bold text-white/95 backdrop-blur-sm">{badge}</span>
                <span className="truncate font-medium text-white/85">{detail}</span>
              </div>
              <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" />
            </div>
          </article>
        ))}
      </section>

      </div>}

      {activeTab === 'requests' && <div id="supplies-panel-requests" role="tabpanel" aria-labelledby="supplies-tab-requests" className="space-y-6">
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Supply request summary">
        {[
          { label: 'Total Requests', value: requests.length, detail: 'all submitted requests', badge: 'All', icon: ClipboardList, cardBg: 'linear-gradient(135deg, #1D4ED8 0%, #1E40AF 52%, #1E3A8A 100%)', glowColor: 'rgba(147, 197, 253, 0.28)', shadowColor: 'rgba(30, 58, 138, 0.36)' },
          { label: 'Approved', value: requestStatusCounts.approved, detail: 'approved by Admin', badge: 'Done', icon: Check, cardBg: 'linear-gradient(135deg, #047857 0%, #065F46 52%, #064E3B 100%)', glowColor: 'rgba(110, 231, 183, 0.28)', shadowColor: 'rgba(6, 78, 59, 0.36)' },
          { label: 'Pending Approval', value: requestStatusCounts.pending, detail: 'awaiting Admin decision', badge: 'Queue', icon: AlertTriangle, cardBg: 'linear-gradient(135deg, #B45309 0%, #92400E 52%, #78350F 100%)', glowColor: 'rgba(252, 211, 77, 0.28)', shadowColor: 'rgba(146, 64, 14, 0.34)' },
          { label: 'Rejected', value: requestStatusCounts.rejected, detail: 'not approved', badge: 'Declined', icon: XCircle, cardBg: 'linear-gradient(135deg, #BE123C 0%, #9F1239 52%, #881337 100%)', glowColor: 'rgba(253, 164, 175, 0.28)', shadowColor: 'rgba(136, 19, 55, 0.36)' },
        ].map(({ label, value, detail, badge, icon: Icon, cardBg, glowColor, shadowColor }) => (
          <article key={label} className="group relative flex min-h-[144px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-4 text-white transition-all duration-300 hover:-translate-y-1 sm:p-5" style={{ background: cardBg, boxShadow: `0 12px 26px -10px ${shadowColor}` }}>
            <div className="pointer-events-none absolute -right-7 -top-7 h-32 w-32 rounded-full blur-2xl transition-all duration-500 group-hover:scale-125" style={{ backgroundColor: glowColor }} />
            <div className="pointer-events-none absolute -bottom-8 -left-8 h-24 w-24 rounded-full bg-white/10 blur-2xl" />
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-[11px] font-bold uppercase tracking-wider text-white/80">{label}</h2>
                <p className="mt-2.5 truncate text-[24px] font-black tracking-tight text-white drop-shadow-sm sm:text-[28px]">{value.toLocaleString('en-IN')}</p>
              </div>
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-sm transition-transform duration-300 group-hover:scale-110"><Icon size={23} strokeWidth={2.2} /></div>
            </div>
            <div className="relative z-10 mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span className="inline-flex shrink-0 items-center rounded-full border border-white/20 bg-black/20 px-2.5 py-0.5 text-[11px] font-bold text-white/95 backdrop-blur-sm">{badge}</span>
                <span className="truncate font-medium text-white/85">{detail}</span>
              </div>
              <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" />
            </div>
          </article>
        ))}
      </section>

      {requests.length === 0 || filteredRequests.length === 0 ? (
        <section className="rounded-2xl border border-slate-200/90 bg-white p-10 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          {requests.length === 0 ? (isAdmin ? 'There are no supply requests yet.' : 'You have not submitted any supply requests yet.') : 'No supply requests match these filters.'}
        </section>
      ) : requestView === 'table' ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="scrollbar-hide overflow-x-auto">
            <table className="min-w-[760px] w-full text-left text-sm">
              <thead className="border-b border-white/15 text-[11px] uppercase tracking-wider text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
                <tr>{['S No', 'Requested Items', ...(isAdmin ? ['Requested By'] : []), 'Remarks', 'Status', 'Date', ...(isAdmin ? ['Actions'] : ['Decision'])].map((heading) => <th key={heading} className="px-4 py-3.5 font-bold">{heading}</th>)}</tr>
              </thead>
              <tbody>
                {filteredRequests.map((request, index) => (
                  <tr key={request.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                    <td className="px-4 py-3.5 font-medium text-slate-500">{index + 1}</td>
                    <td className="px-4 py-3.5">
                      <div className="space-y-1">{getRequestItems(request).map((item, idx) => <p key={`${item.item_id || item.item_name}-${idx}`} className="font-semibold text-slate-900">{item.item_name} {(item.is_custom || item.item_id == null) && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">Other</span>} <span className="font-normal text-slate-600">· {item.unit} · Qty {item.quantity}</span></p>)}</div>
                    </td>
                    {isAdmin && <td className="px-4 py-3.5 font-medium text-slate-700">{request.requested_by}</td>}
                    <td className="max-w-56 truncate px-4 py-3.5 text-slate-600" title={request.remarks || ''}>{request.remarks || '—'}</td>
                    <td className="px-4 py-3.5"><span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${request.status === 'approved' ? 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' : request.status === 'rejected' ? 'bg-rose-50 text-rose-700 ring-rose-600/20' : 'bg-amber-50 text-amber-800 ring-amber-600/20'}`}>{request.status}</span></td>
                    <td className="px-4 py-3.5 text-slate-600">{String(request.requested_at || '').slice(0, 10)}</td>
                    {isAdmin ? (
                      <td className="px-4 py-3.5">
                        {request.status === 'pending' ? <div className="flex gap-1.5">
                          <button type="button" disabled={processingRequestId === request.id} onClick={() => decideRequest(request, 'approve')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 transition hover:bg-emerald-100 disabled:opacity-50"><Check size={14} /> Approve</button>
                          <button type="button" disabled={processingRequestId === request.id} onClick={() => decideRequest(request, 'reject')} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20 transition hover:bg-rose-100 disabled:opacity-50"><XCircle size={14} /> Reject</button>
                        </div> : <span className="text-xs text-slate-500">{request.decided_by || '—'}{request.decision_reason ? ` · ${request.decision_reason}` : ''}</span>}
                      </td>
                    ) : (
                      <td className="max-w-56 truncate px-4 py-3.5 text-slate-600" title={request.decision_reason || ''}>{request.decision_reason || (request.status === 'pending' ? 'Awaiting Admin approval' : '—')}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredRequests.map((request) => {
            const reqItems = getRequestItems(request);
            const statusAccent = request.status === 'approved'
              ? { bar: 'from-emerald-500 to-teal-500', pill: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' }
              : request.status === 'rejected'
                ? { bar: 'from-rose-500 to-pink-500', pill: 'bg-rose-50 text-rose-700 ring-rose-600/20' }
                : { bar: 'from-amber-500 to-orange-500', pill: 'bg-amber-50 text-amber-800 ring-amber-600/20' };
            return (
              <article key={request.id} className="group flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)]">
                <div className={`h-1.5 w-full bg-gradient-to-r ${statusAccent.bar}`} />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                        <ClipboardList size={18} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate font-bold text-slate-900">{reqItems.length} item{reqItems.length === 1 ? '' : 's'}</h3>
                        <p className="truncate text-xs text-slate-500">Request #{request.id}{isAdmin ? ` · ${request.requested_by}` : ''}</p>
                      </div>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ring-1 ring-inset ${statusAccent.pill}`}>{request.status}</span>
                  </div>

                  <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/90 p-3">
                    <ul className="space-y-1.5 text-sm text-slate-700">
                      {reqItems.map((item, idx) => (
                        <li key={`${item.item_id || item.item_name}-${idx}`} className="flex items-center justify-between gap-2">
                          <span className="min-w-0 truncate font-semibold text-slate-900">
                            {item.item_name} {(item.is_custom || item.item_id == null) && <span className="ml-1 rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">Other</span>}
                          </span>
                          <span className="shrink-0 rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200/80">
                            {item.quantity} {item.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-slate-600">{request.remarks || 'No remarks'}</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
                  <span className="text-xs font-medium text-slate-500">{String(request.requested_at || '').slice(0, 10) || '—'}</span>
                  {isAdmin && request.status === 'pending' ? (
                    <div className="flex gap-1.5">
                      <button type="button" disabled={processingRequestId === request.id} onClick={() => decideRequest(request, 'approve')} className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-600/20 transition hover:bg-emerald-100 disabled:opacity-50"><Check size={14} /> Approve</button>
                      <button type="button" disabled={processingRequestId === request.id} onClick={() => decideRequest(request, 'reject')} className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-inset ring-rose-600/20 transition hover:bg-rose-100 disabled:opacity-50"><XCircle size={14} /> Reject</button>
                    </div>
                  ) : isAdmin ? (
                    <p className="truncate text-xs text-slate-500">{request.decided_by || '—'}{request.decision_reason ? ` · ${request.decision_reason}` : ''}</p>
                  ) : (
                    <p className="truncate text-xs text-slate-500">{request.decision_reason || (request.status === 'pending' ? 'Awaiting Admin approval' : '—')}</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
      </div>}

      {activeTab === 'items' && <div className="space-y-5">
        {loading ? (
          <section className="rounded-2xl border border-slate-200/90 bg-white p-12 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">Loading supply inventory…</section>
        ) : filteredItems.length === 0 ? (
          <section className="rounded-2xl border border-slate-200/90 bg-white p-12 text-center text-sm text-slate-500 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">No supply items found.</section>
        ) : (
          <>
            {inventoryView === 'table' && (
              <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
                <div className="scrollbar-hide overflow-x-auto">
                  <table className="min-w-[1180px] w-full text-left text-sm">
                    <thead className="border-b border-white/15 text-[11px] uppercase tracking-wider text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
                      <tr>{['S No', 'Item Name', 'Item Code', 'Category', 'Material', 'Current Stock', 'Unit', 'Purchase Price', 'Stock Status', 'Actions'].map((heading) => <th key={heading} className="px-4 py-3.5 font-bold">{heading}</th>)}</tr>
                    </thead>
                    <tbody>
                      {pageItems.map((item, index) => (
                        <tr key={item.id} className="border-t border-slate-100 transition-colors hover:bg-slate-50/70">
                          <td className="px-4 py-3.5 font-medium text-slate-500">{(currentPage - 1) * PAGE_SIZE + index + 1}</td>
                          <td className="px-4 py-3.5 font-semibold text-slate-900">{item.item_name}</td><td className="px-4 py-3.5 font-mono text-slate-600">{item.item_code}</td><td className="px-4 py-3.5 text-slate-700">{item.category}</td><td className="px-4 py-3.5 text-slate-700">{item.material}</td><td className="px-4 py-3.5 font-bold text-slate-900">{item.current_stock}</td><td className="px-4 py-3.5 text-slate-600">{item.unit}</td><td className="px-4 py-3.5 font-semibold text-slate-800">{formatCurrency(item.purchase_price)}</td><td className="px-4 py-3.5">{renderStatus(item)}</td>
                          <td className="px-4 py-3.5"><div className="flex items-center gap-1">
                            {isAdmin ? <>
                              <button type="button" title="View and movement history" aria-label={`View ${item.item_name}`} onClick={() => openItemDetails(item)} className="rounded-lg p-2 text-sky-700 transition hover:bg-sky-50"><Eye size={16} /></button>
                              <button type="button" title="Stock in" aria-label={`Receive stock for ${item.item_name}`} onClick={() => { setMovementItem(item); setMovementForm(emptyMovement('in')); }} className="rounded-lg p-2 text-emerald-700 transition hover:bg-emerald-50"><TrendingUp size={16} /></button>
                              <button type="button" title="Stock out" aria-label={`Record usage for ${item.item_name}`} onClick={() => { setMovementItem(item); setMovementForm(emptyMovement('out')); }} className="rounded-lg p-2 text-amber-700 transition hover:bg-amber-50"><TrendingDown size={16} /></button>
                              <button type="button" title="Edit" aria-label={`Edit ${item.item_name}`} onClick={() => openEditForm(item)} className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100"><Pencil size={16} /></button>
                              <button type="button" title="Delete" aria-label={`Delete ${item.item_name}`} onClick={() => deleteItem(item)} className="rounded-lg p-2 text-rose-600 transition hover:bg-rose-50"><Trash2 size={16} /></button>
                            </> : <>
                              <button type="button" title="Request stock" aria-label={`Request stock for ${item.item_name}`} onClick={() => openRequestForm(item)} className="admin-primary-button inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-white transition"><Plus size={14} /> Request</button>
                              <button type="button" title="View item details" aria-label={`View ${item.item_name}`} onClick={() => openItemDetails(item)} className="rounded-lg p-2 text-sky-700 transition hover:bg-sky-50"><Eye size={16} /></button>
                            </>}
                          </div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-col gap-3 border-t border-white/10 px-4 py-3 text-sm text-white sm:flex-row sm:items-center sm:justify-between" style={{ background: 'var(--admin-sidebar-bg)' }}>
                  <span>Showing {filteredItems.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filteredItems.length)} of {filteredItems.length} items</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setPage(Math.max(1, currentPage - 1))} disabled={currentPage <= 1} className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 font-medium text-white transition hover:bg-white/20 disabled:opacity-40">Previous</button>
                    <span className="font-medium text-white/85">Page {currentPage} of {pageCount}</span>
                    <button type="button" onClick={() => setPage(Math.min(pageCount, currentPage + 1))} disabled={currentPage >= pageCount} className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 font-medium text-white transition hover:bg-white/20 disabled:opacity-40">Next</button>
                  </div>
                </div>
              </section>
            )}
            {inventoryView === 'grid' && (
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {pageItems.map((item) => (
                    <article key={item.id} className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.08)] transition-all duration-300 hover:-translate-y-1 hover:border-slate-300 hover:shadow-[0_18px_36px_-12px_rgba(15,23,42,0.14)]">
                      <div className="relative h-40 w-full overflow-hidden bg-slate-900">
                        {item.image_url ? (
                          <img src={imageUrl(item.image_url)} alt={item.item_name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-slate-950 text-white/30">
                            <Package size={36} strokeWidth={1.6} />
                          </div>
                        )}
                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15" />
                        <div className="absolute left-3.5 right-3.5 top-3 flex items-center justify-between gap-2">
                          <span className="truncate rounded-full border border-white/25 bg-black/45 px-2.5 py-0.5 text-[11px] font-semibold text-white backdrop-blur-md">
                            {item.category || 'Supply'}
                          </span>
                          {renderStatus(item)}
                        </div>
                        <div className="absolute bottom-3 left-3.5 right-3.5">
                          <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-white/75">{item.item_code}</p>
                          <h3 className="mt-0.5 truncate text-base font-bold text-white drop-shadow-sm">{item.item_name}</h3>
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col justify-between p-4">
                        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-slate-100 bg-slate-50/90 p-3">
                          <div className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Current Stock</span>
                            <span className="mt-0.5 block truncate text-sm font-extrabold text-slate-900">{item.current_stock} {item.unit}</span>
                          </div>
                          <div className="min-w-0">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Purchase Price</span>
                            <span className="mt-0.5 block truncate text-sm font-extrabold text-slate-900">{formatCurrency(item.purchase_price)}</span>
                          </div>
                          <div className="min-w-0 border-t border-slate-200/70 pt-2">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Material</span>
                            <span className="mt-0.5 block truncate text-xs font-semibold text-slate-700">{item.material || '—'}</span>
                          </div>
                          <div className="min-w-0 border-t border-slate-200/70 pt-2">
                            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">Category</span>
                            <span className="mt-0.5 block truncate text-xs font-semibold text-slate-700">{item.category || '—'}</span>
                          </div>
                        </div>

                        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                          {isAdmin ? <>
                            <button type="button" onClick={() => openItemDetails(item)} title="View and movement history" aria-label={`View ${item.item_name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200 transition hover:bg-sky-100"><Eye size={16} /></button>
                            <div className="flex items-center gap-1.5">
                              <button type="button" onClick={() => { setMovementItem(item); setMovementForm(emptyMovement('in')); }} title="Stock in" aria-label={`Receive stock for ${item.item_name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200 transition hover:bg-emerald-100"><TrendingUp size={16} /></button>
                              <button type="button" onClick={() => { setMovementItem(item); setMovementForm(emptyMovement('out')); }} title="Stock out" aria-label={`Record usage for ${item.item_name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200 transition hover:bg-amber-100"><TrendingDown size={16} /></button>
                              <button type="button" onClick={() => openEditForm(item)} title="Edit" aria-label={`Edit ${item.item_name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-200"><Pencil size={16} /></button>
                              <button type="button" onClick={() => deleteItem(item)} title="Delete" aria-label={`Delete ${item.item_name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600 ring-1 ring-inset ring-rose-200 transition hover:bg-rose-100"><Trash2 size={16} /></button>
                            </div>
                          </> : <>
                            <button type="button" onClick={() => openRequestForm(item)} title="Request stock" className="admin-primary-button inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-white transition"><Plus size={14} /> Request Stock</button>
                            <button type="button" onClick={() => openItemDetails(item)} title="View item details" aria-label={`View ${item.item_name}`} className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200 transition hover:bg-sky-100"><Eye size={16} /></button>
                          </>}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                <div className="flex flex-col gap-3 rounded-2xl border border-emerald-950/10 px-4 py-3 text-sm text-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:flex-row sm:items-center sm:justify-between" style={{ background: 'var(--admin-sidebar-bg)' }}>
                  <span>Showing {filteredItems.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–{Math.min(currentPage * PAGE_SIZE, filteredItems.length)} of {filteredItems.length} items</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => setPage(Math.max(1, currentPage - 1))} disabled={currentPage <= 1} className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 font-medium text-white transition hover:bg-white/20 disabled:opacity-40">Previous</button>
                    <span className="font-medium text-white/85">Page {currentPage} of {pageCount}</span>
                    <button type="button" onClick={() => setPage(Math.min(pageCount, currentPage + 1))} disabled={currentPage >= pageCount} className="rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 font-medium text-white transition hover:bg-white/20 disabled:opacity-40">Next</button>
                  </div>
                </div>
              </>
            )}
          </>
        )}
      </div>}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-md sm:p-5">
          <section className="scrollbar-hide max-h-[94vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <header className="mb-0 flex items-center justify-between px-5 py-4 text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
              <div><h2 className="text-xl font-bold text-white">{editingItem ? 'Edit Supply Item' : 'Add Supply Item'}</h2><p className="mt-1 text-sm text-white/75">Enter item details and stock levels.</p></div>
              <button type="button" onClick={() => setFormOpen(false)} aria-label="Close form" className="rounded-lg p-2 text-white/80 transition hover:bg-white/15 hover:text-white"><X size={18} /></button>
            </header>
            <form onSubmit={handleSubmit}>
              <div className="grid gap-4 p-5 sm:grid-cols-2">
              <label className="text-sm font-medium text-slate-700">Item Name<input required maxLength={200} value={form.item_name} onChange={(e) => setForm({ ...form, item_name: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <label className="text-sm font-medium text-slate-700">Category<select required value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select category</option>{categories.map((category) => <option key={category.id || categoryName(category)} value={categoryName(category)}>{categoryName(category)}</option>)}</select></label>
              <label className="text-sm font-medium text-slate-700">Material<select value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">{MATERIALS.map((material) => <option key={material}>{material}</option>)}</select></label>
              <label className="text-sm font-medium text-slate-700">Unit<select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">{UNITS.map((unit) => <option key={unit}>{unit}</option>)}</select></label>
              <label className="text-sm font-medium text-slate-700">Current Stock<input required type="number" min="0" step="any" value={form.current_stock} onChange={(e) => setForm({ ...form, current_stock: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <label className="text-sm font-medium text-slate-700">Purchase Price<input required type="number" min="0" step="any" value={form.purchase_price} onChange={(e) => setForm({ ...form, purchase_price: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <label className="text-sm font-medium text-slate-700">Item Image<input key={imageInputKey} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => { const file = e.target.files?.[0] || null; if (file && file.size > 5 * 1024 * 1024) { toast.error('Image size must be 5 MB or less.'); e.target.value = ''; return; } if (file && !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { toast.error('Choose a JPG, PNG, or WEBP image.'); e.target.value = ''; return; } setImageFile(file); }} className="mt-1.5 block w-full text-sm" /></label>
              <label className="text-sm font-medium text-slate-700">Status (automatic)<input readOnly value={getStatus({ ...form, current_stock: Number(form.current_stock), minimum_stock: editingItem?.minimum_stock ?? 1 })} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5" /></label>
              <label className="text-sm font-medium text-slate-700 sm:col-span-2">Description<textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              </div>
              <footer className="flex flex-wrap justify-end gap-2 border-t border-white/10 px-5 py-4" style={{ background: 'var(--admin-sidebar-bg)' }}>
                <button type="button" onClick={() => setFormOpen(false)} className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20">Cancel</button>
                {!editingItem && <button type="submit" value="add-another" disabled={saving} className="rounded-xl border border-white/30 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-60">{saving ? 'Saving…' : 'Save & Add Another'}</button>}
                <button type="submit" disabled={saving} className="rounded-xl bg-[#FF5A00] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E94B00] disabled:opacity-60">{saving ? 'Saving…' : editingItem ? 'Save Changes' : 'Add Item'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {requestFormOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-md">
          <section className="scrollbar-hide max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <header className="flex items-start justify-between px-5 py-4 text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
              <div><h2 className="text-xl font-bold text-white">Request Supply Stock</h2><p className="mt-1 text-sm text-white/75">Add one or more items with their type and quantity.</p></div>
              <button type="button" onClick={closeRequestForm} aria-label="Close request form" className="rounded-lg p-2 text-white/80 transition hover:bg-white/15 hover:text-white"><X size={18} /></button>
            </header>
            <form noValidate onSubmit={submitSupplyRequest}>
              <div className="space-y-4 p-5">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_150px_auto] sm:items-end">
                <label className="block text-sm font-medium text-slate-700">Supply Item / Type<select value={requestCustomMode ? 'other' : requestItem?.id || ''} onChange={(event) => { const isOther = event.target.value === 'other'; const selectedItem = items.find((item) => String(item.id) === event.target.value) || null; setRequestCustomMode(isOther); setRequestCustomName(''); setRequestItem(selectedItem); setRequestForm((formState) => ({ ...formState, quantity: '' })); }} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5"><option value="">Select supply item</option>{itemsByCategory.map(([category, categoryItems]) => <optgroup key={category} label={category}>{categoryItems.map((item) => <option key={item.id} value={item.id} disabled={requestLines.some((line) => !line.is_custom && line.item.id === item.id)}>{item.item_name} · {item.material || 'General'} · {item.unit} · {item.current_stock} available</option>)}</optgroup>)}<option value="other">Other — enter a custom item</option></select></label>
                <label className="block text-sm font-medium text-slate-700">Quantity<input autoFocus type="number" min="0.01" step="any" value={requestForm.quantity} onChange={(event) => setRequestForm((formState) => ({ ...formState, quantity: event.target.value }))} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
                <button type="button" onClick={addRequestLine} className="inline-flex h-[42px] items-center justify-center gap-2 rounded-xl border border-[#FF5A00] px-4 text-sm font-semibold text-[#FF5A00] transition-colors hover:bg-orange-50"><Plus size={16} /> Add Item</button>
              </div>
              {requestCustomMode && (
                <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
                  <label className="block text-sm font-medium text-slate-700">Custom Item Name<input maxLength={200} value={requestCustomName} onChange={(event) => setRequestCustomName(event.target.value)} placeholder="Enter item name" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
                  <label className="block text-sm font-medium text-slate-700">Type / Unit<select value={requestCustomUnit} onChange={(event) => setRequestCustomUnit(event.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5">{UNITS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}</select></label>
                </div>
              )}
              {requestLines.length > 0 && (
                <div className="overflow-hidden rounded-xl border border-slate-200">
                  <div className="grid grid-cols-[minmax(0,1fr)_90px_90px_40px] gap-2 bg-slate-50 px-3 py-2 text-xs font-semibold uppercase text-slate-500"><span>Name</span><span>Type</span><span>Quantity</span><span /></div>
                  {requestLines.map((line, index) => (
                    <div key={`${line.is_custom ? 'custom' : 'catalog'}-${line.item?.id || line.item_name}-${index}`} className="grid grid-cols-[minmax(0,1fr)_90px_90px_40px] items-center gap-2 border-t border-slate-100 px-3 py-2 text-sm">
                      <span className="truncate font-medium text-slate-800">{line.item_name}</span><span className="truncate text-slate-600">{line.unit}</span><span className="text-slate-700">{line.quantity}</span>
                      <button type="button" onClick={() => setRequestLines((lines) => lines.filter((existingLine) => existingLine !== line))} aria-label={`Remove ${line.item_name}`} className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"><X size={15} /></button>
                    </div>
                  ))}
                </div>
              )}
              <label className="block text-sm font-medium text-slate-700">Remarks<textarea rows={3} value={requestForm.remarks} onChange={(event) => setRequestForm({ ...requestForm, remarks: event.target.value })} placeholder="Reason or additional details" className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">This request will not change stock until an Admin approves it.</p>
              </div>
              <footer className="flex justify-end gap-2 border-t border-white/10 px-5 py-4" style={{ background: 'var(--admin-sidebar-bg)' }}>
                <button type="button" onClick={closeRequestForm} className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20">Cancel</button>
                <button type="submit" disabled={savingRequest || !requestLines.length} className="rounded-xl bg-[#FF5A00] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E94B00] disabled:opacity-60">{savingRequest ? 'Sending…' : 'Send Request'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {movementItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-md">
          <section className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <header className="flex items-start justify-between px-5 py-4 text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
              <div><h2 className="text-xl font-bold text-white">{movementForm.type === 'in' ? 'Receive Stock' : 'Record Stock Usage'}</h2><p className="mt-1 text-sm text-white/75">{movementItem.item_name} · Current: {movementItem.current_stock} {movementItem.unit}</p></div>
              <button type="button" onClick={() => setMovementItem(null)} aria-label="Close stock movement" className="rounded-lg p-2 text-white/80 transition hover:bg-white/15 hover:text-white"><X size={18} /></button>
            </header>
            <form onSubmit={saveMovement} className="space-y-4 p-5">
              <label className="block text-sm font-medium text-slate-700">Date<input required type="date" value={movementForm.date} onChange={(e) => setMovementForm({ ...movementForm, date: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <label className="block text-sm font-medium text-slate-700">Quantity<input required type="number" min="0.01" step="any" max={movementForm.type === 'out' ? movementItem.current_stock : undefined} value={movementForm.quantity} onChange={(e) => setMovementForm({ ...movementForm, quantity: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <label className="block text-sm font-medium text-slate-700">Remarks<textarea required rows={3} value={movementForm.remarks} onChange={(e) => setMovementForm({ ...movementForm, remarks: e.target.value })} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2.5" /></label>
              <footer className="flex justify-end gap-2 border-t border-white/10 px-5 py-4 -mx-5 -mb-5" style={{ background: 'var(--admin-sidebar-bg)' }}>
                <button type="button" onClick={() => setMovementItem(null)} className="rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20">Cancel</button>
                <button type="submit" disabled={savingMovement} className="rounded-xl bg-[#FF5A00] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#E94B00] disabled:opacity-60">{savingMovement ? 'Saving…' : 'Save Movement'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {viewingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-md" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setViewingItem(null); }}>
          <section className="scrollbar-hide max-h-[90vh] w-full max-w-2xl overflow-x-hidden overflow-y-auto rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="supply-details-title">
            <header className="flex items-center justify-between px-5 py-4 text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
              <div><h2 id="supply-details-title" className="text-xl font-bold text-white">Supply Details</h2><p className="mt-1 text-sm text-white/75">{viewingItem.item_name}</p></div>
              <button type="button" onClick={() => setViewingItem(null)} aria-label="Close details" className="rounded-lg p-2 text-white/80 transition hover:bg-white/15 hover:text-white"><X size={18} /></button>
            </header>
            <div className="p-5">
            <div className="flex flex-col gap-4 sm:flex-row">
              <div className="flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100">{viewingItem.image_url ? <img src={imageUrl(viewingItem.image_url)} alt={viewingItem.item_name} className="h-full w-full object-cover" /> : <Package size={32} className="text-slate-400" />}</div>
              <dl className="grid flex-1 grid-cols-2 gap-3 text-sm">
                {[['Item Name', viewingItem.item_name], ['Item Code', viewingItem.item_code], ['Category', viewingItem.category], ['Material', viewingItem.material], ['Current Stock', `${viewingItem.current_stock} ${viewingItem.unit}`], ['Purchase Price', formatCurrency(viewingItem.purchase_price)], ['Status', getStatus(viewingItem)]].map(([label, value]) => <div key={label}><dt className="text-slate-500">{label}</dt><dd className="mt-0.5 font-semibold text-slate-900">{value}</dd></div>)}
                <div className="col-span-2"><dt className="text-slate-500">Description</dt><dd className="mt-0.5 text-slate-800">{viewingItem.description || '—'}</dd></div>
              </dl>
            </div>
            <h3 className="mb-2 mt-6 font-semibold text-slate-900">Stock Movement History</h3>
            {movements.length ? <div className="overflow-x-auto rounded-xl border border-slate-200"><table className="min-w-full text-left text-sm"><thead className="border-b border-white/15 text-white" style={{ background: 'var(--admin-sidebar-bg)' }}><tr>{['Type', 'Date', 'Quantity', 'Remarks'].map((heading) => <th key={heading} className="px-3 py-2 font-semibold">{heading}</th>)}</tr></thead><tbody>{movements.map((movement) => <tr key={movement.id} className="border-t border-slate-100"><td className="px-3 py-2">{movement.movement_type === 'IN' ? 'Stock In' : 'Stock Out'}</td><td className="px-3 py-2">{String(movement.movement_date || '').slice(0, 10)}</td><td className="px-3 py-2">{movement.quantity} {viewingItem.unit}</td><td className="px-3 py-2">{movement.remarks || '—'}</td></tr>)}</tbody></table></div> : <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">No stock movements recorded yet.</p>}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
