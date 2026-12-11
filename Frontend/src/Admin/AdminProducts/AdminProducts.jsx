import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowDownUp,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Eye,
  Frame,
  IndianRupee,
  Layers,
  LayoutGrid,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Star,
  Table2,
  TrendingUp,
  Trash2,
  X,
} from 'lucide-react';
import api from '../../api';
import toast from 'react-hot-toast';
import AddFood from './AddFood.jsx';

const AdminProducts = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { foodId: editingFoodId } = useParams();
  const [productsList, setProductsList] = useState([]);
  const [categoriesList, setCategoriesList] = useState([]);
  const [cuisinesList, setCuisinesList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState(
    location.pathname === '/admin/gifts' ? 'Gift' : 'All Categories'
  );
  const [selectedCuisine, setSelectedCuisine] = useState('All Cuisines');
  const [selectedStatus, setSelectedStatus] = useState('All Status');
  const [sortBy, setSortBy] = useState('latest');
  const [viewMode, setViewMode] = useState('card');
  const [selectedProductView, setSelectedProductView] = useState(null);
  const [addFoodOpen, setAddFoodOpen] = useState(false);
  const closeFoodEditor = () => {
    setAddFoodOpen(false);
    if (editingFoodId) navigate('/admin/products');
  };

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const res = await api.get('/foods');
      if (res.data?.data && Array.isArray(res.data.data)) {
        const mapped = res.data.data.map((food) => ({
          id: food.food_id,
          uuid: food.food_id,
          name: food.food_name,
          code: food.food_id,
          category: food.category_name,
          cuisine: food.cuisine_name || food.cuisine || '—',
          cuisineId: String(food.cuisine_id || ''),
          price: `₹${Number(food.final_price || 0).toFixed(2)}`,
          oldPrice: `₹${Number(food.mrp || 0).toFixed(2)}`,
          stock: Number(food.preparation_time) || 0,
          stockLabel: 'min',
          status: food.status || 'Active',
          views: 0,
          image: food.food_images?.[0] || '',
          rawData: food,
          isDbProduct: true,
        }));
        setProductsList(mapped);
      } else {
        setProductsList([]);
      }
    } catch (err) {
      console.warn('Could not fetch foods from database:', err);
      setProductsList([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const fetchFilterOptions = async () => {
      try {
        const [categoriesResponse, cuisinesResponse] = await Promise.all([
          api.get('/categories'),
          api.get('/cuisines'),
        ]);
        setCategoriesList(Array.isArray(categoriesResponse.data?.data) ? categoriesResponse.data.data : []);
        setCuisinesList(Array.isArray(cuisinesResponse.data?.data) ? cuisinesResponse.data.data : []);
      } catch (err) {
        console.warn('Could not fetch product filter options:', err);
      }
    };

    fetchFilterOptions();
    fetchProducts();
  }, []);

  const handleDeleteProduct = async (id) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;

    try {
      await api.delete(`/foods/${id}`);
      toast.success('Food deleted successfully');
      fetchProducts();
    } catch (err) {
      toast.error('Failed to delete product');
    }
  };

  const filteredProducts = productsList
    .filter((p) => {
      const matchesSearch =
        p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.category.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesCategory =
        selectedCategory === 'All Categories' ||
        (selectedCategory === 'Gift'
          ? p.category.toLowerCase().includes('gift')
          : p.category === selectedCategory);

      const matchesCuisine =
        selectedCuisine === 'All Cuisines' || p.cuisineId === selectedCuisine;

      const matchesStatus =
        selectedStatus === 'All Status' ||
        (selectedStatus === 'Active' && p.status === 'Active') ||
        (selectedStatus === 'Inactive' && p.status !== 'Active');

      return matchesSearch && matchesCategory && matchesCuisine && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'latest') {
        return new Date(b.rawData?.created_at || 0) - new Date(a.rawData?.created_at || 0);
      }

      if (sortBy === 'prep-time') {
        return (a.stock || 0) - (b.stock || 0);
      }

      if (sortBy === 'price-high') {
        return Number(b.rawData?.final_price || 0) - Number(a.rawData?.final_price || 0);
      }

      if (sortBy === 'price-low') {
        return Number(a.rawData?.final_price || 0) - Number(b.rawData?.final_price || 0);
      }

      return 0;
    });

  const activeProducts = productsList.filter((p) => (p.status || 'Active') === 'Active').length;
  const featuredFoodCount = productsList.filter((product) => product.rawData?.featured).length;
  const averageFoodPrice = productsList.length
    ? productsList.reduce((sum, product) => sum + Number(product.rawData?.final_price || 0), 0) / productsList.length
    : 0;

  const statCards = [
    {
      title: 'Foods',
      value: String(productsList.length || 0),
      inc: productsList.length > 0 ? '18.6%' : '0%',
      icon: <PackageCheck className="h-6 w-6" />,
      cardGradient: 'linear-gradient(135deg, #C2410C 0%, #7C2D12 100%)',
      borderColor: 'rgba(251, 146, 60, 0.35)',
      glowColor: '#FB923C',
    },
    {
      title: 'Active Foods',
      value: String(activeProducts),
      inc: productsList.length > 0 ? '12.4%' : '0%',
      icon: <ShoppingBag className="h-6 w-6" />,
      cardGradient: 'linear-gradient(135deg, #047857 0%, #064E3B 100%)',
      borderColor: 'rgba(52, 211, 153, 0.35)',
      glowColor: '#34D399',
    },
    {
      title: 'Featured Foods',
      value: String(featuredFoodCount),
      inc: productsList.length > 0 ? '15.3%' : '0%',
      icon: <Star className="h-6 w-6" />,
      cardGradient: 'linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)',
      borderColor: 'rgba(96, 165, 250, 0.35)',
      glowColor: '#60A5FA',
    },
    {
      title: 'Average Price',
      value: `₹${averageFoodPrice.toFixed(2)}`,
      inc: productsList.length > 0 ? '10.7%' : '0%',
      icon: <IndianRupee className="h-6 w-6" />,
      cardGradient: 'linear-gradient(135deg, #BE123C 0%, #881337 100%)',
      borderColor: 'rgba(251, 113, 133, 0.35)',
      glowColor: '#FB7185',
    },
  ];

  return (
    <div className="min-h-screen p-1 sm:p-2">
      <div className="mx-auto max-w-[1500px]">


        {/* ================= STAT CARDS ================= */}
        <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {statCards.map((stat) => {
            const isNegative = String(stat.inc).includes('↓') || String(stat.inc).includes('-');
            return (
              <article
                key={stat.title}
                style={{ background: stat.cardGradient, borderColor: stat.borderColor }}
                className="group relative flex min-h-[168px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-5 text-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.35)] transition-all duration-250 hover:-translate-y-1 hover:shadow-[0_18px_36px_-10px_rgba(15,23,42,0.45)]"
              >
                <div
                  className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30 blur-2xl transition-transform duration-300 group-hover:scale-125 group-hover:opacity-45"
                  style={{ backgroundColor: stat.glowColor }}
                />
                <div className="relative z-10 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-white/85" />
                      <h3 className="truncate text-[11px] font-bold uppercase tracking-[0.08em] text-white/85">{stat.title}</h3>
                    </div>
                    <div className="mt-3 truncate text-[30px] font-extrabold leading-none tracking-tight text-white tabular-nums">{stat.value}</div>
                  </div>
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-xs transition-transform duration-250 group-hover:scale-105">
                    {React.cloneElement(stat.icon, { size: 23, strokeWidth: 2.2, color: '#ffffff' })}
                  </div>
                </div>
                <div className="relative z-10 mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2 backdrop-blur-xs">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="inline-flex shrink-0 items-center rounded-md border border-white/20 bg-white/15 px-1.5 py-0.5 text-[11px] font-bold text-white">
                      {isNegative ? '↓' : '↑'} {stat.inc}
                    </span>
                    <span className="truncate text-[11px] font-medium text-white/85">vs last week</span>
                  </div>
                  <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" aria-hidden="true" />
                </div>
              </article>
            );
          })}
        </div>

        {/* ================= PRODUCT FILTERS AND CONTROLS ================= */}
        <div className="mb-4 flex flex-col gap-3 rounded-[18px] border border-[#e7e0d8] bg-white p-4 shadow-[0_1px_0_rgba(16,24,40,0.02)] xl:flex-row xl:flex-wrap xl:items-end">
          <div className="relative w-full min-w-[220px] xl:w-[260px] xl:min-w-0 xl:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a7a7a]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search products by name or code..."
              className="h-[46px] w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] pl-10 pr-3 text-[14px] text-[#2d2d2d] outline-none placeholder:text-[#8a8a8a] focus:border-[#FF5A00]"
            />
          </div>

          <div className="flex flex-wrap items-end gap-2 xl:ml-auto">
            <div className="min-w-[150px] flex-1 xl:flex-none">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="h-[42px] w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-3 text-sm font-medium text-[#2d2d2d] outline-none focus:border-[#FF5A00] xl:w-[150px]"
                aria-label="Filter by category"
              >
                <option value="All Categories">All Categories</option>
                <option value="Gift">Gifts</option>
                {categoriesList.map((cat) => (
                  <option key={cat.category_id || cat.id} value={cat.category_name}>
                    {cat.category_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-[150px] flex-1 xl:flex-none">
              <select
                value={selectedCuisine}
                onChange={(e) => setSelectedCuisine(e.target.value)}
                className="h-[42px] w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-3 text-sm font-medium text-[#2d2d2d] outline-none focus:border-[#FF5A00] xl:w-[150px]"
                aria-label="Filter by cuisine"
              >
                <option value="All Cuisines">All Cuisines</option>
                {[...cuisinesList]
                  .filter((cuisine) => cuisine.cuisine_name && (cuisine.cuisine_id || cuisine.id))
                  .sort((first, second) => first.cuisine_name.localeCompare(second.cuisine_name))
                  .map((cuisine) => (
                    <option key={cuisine.cuisine_id || cuisine.id} value={String(cuisine.cuisine_id || cuisine.id)}>
                      {cuisine.cuisine_name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="min-w-[130px] flex-1 xl:flex-none">
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="h-[42px] w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-3 text-sm font-medium text-[#2d2d2d] outline-none focus:border-[#FF5A00] xl:w-[130px]"
                aria-label="Filter by status"
              >
                <option value="All Status">All Status</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="h-[42px] min-w-[160px] flex-1 rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-3 text-sm font-medium text-[#2d2d2d] outline-none focus:border-[#FF5A00] xl:flex-none"
            >
              <option value="latest">Sort by: Latest</option>
              <option value="prep-time">Preparation: Shortest first</option>
              <option value="price-high">Price: High to Low</option>
              <option value="price-low">Price: Low to High</option>
            </select>

            <div className="flex shrink-0 overflow-hidden rounded-xl border border-[#dfe2e5] bg-[#faf9f8]">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-pressed={viewMode === 'table'}
                className={`flex h-[46px] w-[46px] items-center justify-center border-r border-[#dfe2e5] transition-colors xl:h-[42px] xl:w-[40px] ${viewMode === 'table' ? 'bg-[#FF5A00] text-white' : 'text-[#4d4d4d] hover:bg-orange-50 hover:text-[#FF5A00]'}`}
                aria-label="Table view"
                title="Table view"
              >
                <Table2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('card')}
                aria-pressed={viewMode === 'card'}
                className={`flex h-[46px] w-[46px] items-center justify-center transition-colors xl:h-[42px] xl:w-[40px] ${viewMode === 'card' ? 'bg-[#FF5A00] text-white' : 'text-[#4d4d4d] hover:bg-orange-50 hover:text-[#FF5A00]'}`}
                aria-label="Card view"
                title="Card view"
              >
                <LayoutGrid className="h-4 w-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setAddFoodOpen(true)}
              className="admin-primary-button inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl px-4 text-[15px] font-semibold text-white shadow-md transition xl:h-[42px] xl:gap-1.5 xl:px-2.5 xl:text-xs"
            >
              <Plus className="h-4 w-4" />
              Add Food
            </button>
          </div>
        </div>

        {/* ================= PRODUCT RESULTS ================= */}
        <div className="rounded-[18px] border border-[#e7e0d8] bg-white p-4 shadow-[0_1px_0_rgba(16,24,40,0.02)]">
          {loading ? (
            <div className="py-16 text-center text-sm text-[#777]">
              Loading foods...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-2xl border-2 border-dashed border-[#e6ddd1] bg-[#faf9f8] py-16 text-center">
              <div className="mb-3 text-5xl">📦</div>
              <h3 className="text-base font-bold text-[#333]">No Foods Found</h3>
              <p className="mx-auto mt-1 max-w-sm text-xs text-[#888]">
                {searchTerm
                  ? 'No products match your search keyword.'
                  : 'No foods are currently in your menu. Add your first food to get started.'}
              </p>
              <button
                type="button"
                onClick={() => setAddFoodOpen(true)}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FF5A00] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#E94B00]"
              >
                <Plus className="h-4 w-4" />
                Add Food
              </button>
            </div>
          ) : (
            <>
              {viewMode === 'card' ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {filteredProducts.map((product, index) => {
                    const isActiveStatus = String(product.status || 'Active').toLowerCase() === 'active';
                    const cuisineLabel =
                      product.cuisine && product.cuisine !== '—'
                        ? product.cuisine
                        : cuisinesList.find((c) => String(c.cuisine_id) === String(product.cuisineId))?.cuisine_name || '—';
                    const showOldPrice = Number(product.rawData?.mrp || 0) > Number(product.rawData?.final_price || 0);

                    return (
                      <article
                        key={product.id || index}
                        className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300/80 hover:shadow-[0_18px_36px_-12px_rgba(10,71,49,0.18)]"
                      >
                        {/* Food Image Hero */}
                        <div className="relative h-48 w-full overflow-hidden bg-slate-100">
                          {product.image && (product.image.startsWith('http') || product.image.startsWith('/')) ? (
                            <img
                              src={product.image}
                              alt={product.name}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div
                              className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200"
                              style={product.image ? { background: product.image } : undefined}
                            >
                              <Package className="h-10 w-10 text-slate-400" />
                            </div>
                          )}

                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/10 to-transparent" />

                          {/* Top Badges */}
                          <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur-md ${
                                isActiveStatus
                                  ? 'bg-emerald-600/90 text-white'
                                  : 'bg-slate-800/85 text-slate-200'
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  isActiveStatus ? 'animate-pulse bg-emerald-200' : 'bg-slate-400'
                                }`}
                              />
                              {product.status}
                            </span>

                            {product.rawData?.featured && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/95 px-2.5 py-1 text-[10px] font-extrabold text-slate-950 shadow-sm backdrop-blur-md">
                                <Star className="h-3 w-3 fill-current" />
                                Featured
                              </span>
                            )}
                          </div>

                          {/* Bottom Image Badges */}
                          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                            <span className="max-w-[60%] truncate rounded-lg bg-white/90 px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-xs backdrop-blur-sm">
                              {product.category || 'Menu Item'}
                            </span>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900/75 px-2 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                              <Clock className="h-3 w-3 text-emerald-300" />
                              {product.stock} min
                            </span>
                          </div>
                        </div>

                        {/* Card Details */}
                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="truncate text-[15px] font-bold text-slate-900 transition-colors group-hover:text-[#0A4731]">
                                {product.name}
                              </h3>
                            </div>
                            <div className="mt-1 flex items-center justify-between gap-2">
                              <span className="truncate font-mono text-[11px] text-slate-400">{product.code}</span>
                              <span className="inline-flex shrink-0 items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                {cuisineLabel}
                              </span>
                            </div>
                          </div>

                          {/* Price & Actions Footer */}
                          <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                            <div className="min-w-0">
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-lg font-extrabold tracking-tight text-slate-900 tabular-nums">
                                  {product.price}
                                </span>
                                {showOldPrice && (
                                  <span className="text-xs text-slate-400 line-through tabular-nums">
                                    {product.oldPrice}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => navigate(`/admin/products/edit/${product.id}`)}
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
                                aria-label="Edit product photos and details"
                                title="Edit product"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setSelectedProductView(product)}
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-700 transition hover:bg-sky-600 hover:text-white"
                                aria-label="View product"
                                title="Preview product"
                              >
                                <Eye className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(product.id)}
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 transition hover:bg-rose-600 hover:text-white"
                                aria-label="Delete product"
                                title="Delete product"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="overflow-hidden rounded-md border border-[#e8e4df]">
                  <div className="overflow-x-auto">
                    <table className="min-w-full border-separate border-spacing-0">
                      <thead style={{ background: 'var(--admin-sidebar-bg)' }}>
                        <tr className="border-b border-white/15 text-left text-sm font-semibold text-white">
                          <th className="px-4 py-4">S.No</th>
                          <th className="px-4 py-4">Product</th>
                          <th className="px-4 py-4">Category</th>
                          <th className="px-4 py-4">Cuisine</th>
                          <th className="px-4 py-4">Price</th>
                          <th className="px-4 py-4">Prep time</th>
                          <th className="px-4 py-4">Status</th>
                          {/* <th className="px-4 py-4">Views</th> */}
                          <th className="px-4 py-4">Actions</th>
                        </tr>
                      </thead>

                      <tbody>
                        {filteredProducts.map((product, index) => {
                          return (
                            <tr key={product.id || index} className="border-t border-[#f0ebe6] align-middle">
                              <td className="px-4 py-4">{index + 1}</td>
                              <td className="px-4 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border border-[#e7e0d8] bg-[#f5f1ec]">
                                    {product.image && (product.image.startsWith('http') || product.image.startsWith('/')) ? (
                                      <img
                                        src={product.image}
                                        alt={product.name}
                                        className="h-full w-full object-contain"
                                      />
                                    ) : (
                                      <div
                                        className="h-11 w-11 rounded-lg border border-[#d9c5a7] shadow-inner"
                                        style={{ background: product.image || '#eee' }}
                                      />
                                    )}
                                  </div>
                                  <div>
                                    <div className="text-lg font-semibold text-[#1f1f1f]">{product.name}</div>
                                    <div className="text-sm font-mono text-[#7a7a7a]">{product.code}</div>
                                  </div>
                                </div>
                              </td>

                              <td className="px-4 py-4 text-sm text-[#4d4d4d]">{product.category}</td>

                              <td className="px-4 py-4 text-sm text-[#4d4d4d]">
                                {product.cuisine && product.cuisine !== '—'
                                  ? product.cuisine
                                  : cuisinesList.find((c) => String(c.cuisine_id) === String(product.cuisineId))?.cuisine_name || '—'}
                              </td>

                              <td className="px-4 py-4">
                                <div className="text-lg font-bold text-[#1e1e1e]">{product.price}</div>
                                {product.oldPrice && (
                                  <div className="text-xs text-[#8a8a8a] line-through">{product.oldPrice}</div>
                                )}
                              </td>

                              <td className="px-4 py-4">
                                <div className="flex items-center gap-3">
                                  <div className="text-sm font-medium text-[#333]">{product.stock} min</div>
                                </div>
                              </td>

                              <td className="px-4 py-4">
                                <span className="inline-flex items-center gap-2 rounded-full bg-[#edf7f1] px-2.5 py-1 text-xs font-semibold text-[#2d7b5a]">
                                  <span className="h-2 w-2 rounded-full bg-[#2d7b5a]" />
                                  {product.status}
                                </span>
                              </td>

                              {/* <td className="px-4 py-4 text-sm font-medium text-[#313131]">{product.views}</td> */}

                              <td className="px-4 py-4">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/admin/products/edit/${product.id}`)}
                                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-orange-200 bg-white text-[#FF5A00] transition hover:bg-orange-50"
                                    aria-label="Edit product"
                                    title="Edit product"
                                  >
                                    <Pencil className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSelectedProductView(product)}
                                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-orange-200 bg-white text-[#FF5A00] transition hover:bg-orange-50"
                                    aria-label="View product"
                                    title="View product details & frame layout"
                                  >
                                    <Eye className="h-4 w-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteProduct(product.id)}
                                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#f3d7d7] bg-[#fff8f8] text-[#d04d4d] transition hover:bg-[#fff0f0]"
                                    aria-label="Delete product"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </button>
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

              <div
                className="mt-5 flex flex-col gap-3 rounded-xl border border-emerald-950/10 px-4 py-3 text-sm text-white shadow-sm md:flex-row md:items-center md:justify-between"
                style={{ background: 'var(--admin-sidebar-bg)' }}
              >
                <span>Showing {filteredProducts.length} of {productsList.length} products</span>

                <div className="flex items-center gap-2">
                  <button type="button" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white transition hover:bg-white/20">
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button type="button" className="flex h-9 w-9 items-center justify-center rounded-lg bg-white font-semibold text-[#0C3F2E] shadow-sm">
                    1
                  </button>
                  <button type="button" className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/25 bg-white/10 text-white transition hover:bg-white/20">
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* ================= PRODUCT PREVIEW MODAL ================= */}
        {selectedProductView && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[24px] border border-[#e8dfd2] bg-white p-6 shadow-2xl">
              <button
                type="button"
                onClick={() => setSelectedProductView(null)}
                className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-full bg-[#f4f0eb] text-[#444] hover:bg-[#e8e2d8]"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-3 border-b border-[#f0ebe3] pb-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e8f3ef] text-[#1a3c36]">
                  <Frame className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#202020]">
                    {selectedProductView.name}
                  </h2>
                  <p className="text-xs font-mono text-[#888]">
                    {selectedProductView.code} • {selectedProductView.category}
                    {selectedProductView.cuisine && selectedProductView.cuisine !== '—' ? ` • ${selectedProductView.cuisine}` : ''}
                  </p>
                </div>
              </div>

              {/* PRODUCT IMAGE & FRAME COMPOSITE */}
              <div className="my-5 flex items-center justify-center rounded-2xl border border-[#e8dfd2] bg-[#f7f4ee] p-4">
                {selectedProductView.image && (selectedProductView.image.startsWith('http') || selectedProductView.image.startsWith('/')) ? (
                  <img
                    src={selectedProductView.image}
                    alt={selectedProductView.name}
                    className="max-h-[340px] rounded-lg object-contain shadow-md"
                  />
                ) : (
                  <div className="h-48 w-48 rounded-xl" style={{ background: selectedProductView.image }} />
                )}
              </div>

              {/* SIZE VARIANTS */}
              {selectedProductView.rawData?.size_variants && (
                <div className="mb-4">
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#666]">
                    Available Sizes & Pricing
                  </h3>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {selectedProductView.rawData.size_variants.map((v, i) => (
                      <div key={i} className="rounded-xl border border-[#e8e2d8] bg-[#faf8f5] p-2.5 text-xs">
                        <p className="font-bold text-[#222]">{v.size}</p>
                        <p className="mt-1 font-bold text-[#1a3c36]">₹{v.offer_price} <span className="font-normal text-[#888] line-through">₹{v.mrp}</span></p>
                        <p className="text-[10px] text-[#666]">Stock: {v.stock}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedProductView(null)}
                  className="rounded-xl bg-[#FF5A00] px-6 py-2 text-xs font-bold text-white transition hover:bg-[#E94B00]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
        {(addFoodOpen || editingFoodId) && (
          <AddFood
            drawer
            foodId={editingFoodId}
            onClose={closeFoodEditor}
            onSaved={fetchProducts}
          />
        )}
      </div>
    </div>
  );
};

export default AdminProducts;
