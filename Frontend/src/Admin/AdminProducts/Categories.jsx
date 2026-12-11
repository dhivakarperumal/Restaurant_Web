import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  ImageIcon,
  Layers,
  LayoutGrid,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  Table2,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import api from '../../api';

const normalizeImageUrl = (value) => {
  if (!value) return '';
  if (value.startsWith('http://') || value.startsWith('https://')) return value;
  
  const rawApiUrl = import.meta.env.VITE_API_URL || '/api';
  const baseUrl = rawApiUrl.replace(/\/api\/?$/, ''); // Remove trailing /api
  const relativePath = value.startsWith('/') ? value : `/${value}`;
  return `${baseUrl}${relativePath}`;
};

const AdminCategories = () => {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [productLoadError, setProductLoadError] = useState('');
  const [viewMode, setViewMode] = useState('card');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('All Status');
  const [sortBy, setSortBy] = useState('latest');
  const [currentPage, setCurrentPage] = useState(1);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isSavingCategory, setIsSavingCategory] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isGeneratingCategoryId, setIsGeneratingCategoryId] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState('');
  const [newSubcategory, setNewSubcategory] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [categoryForm, setCategoryForm] = useState({
    categoryId: '',
    categoryName: '',
    description: '',
    subcategories: [],
    image: '',
    status: 'Active',
  });
  const [modalError, setModalError] = useState('');

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const [categoryResult, foodResult] = await Promise.allSettled([
        api.get('/categories'),
        api.get('/foods'),
      ]);
      if (categoryResult.status === 'rejected') throw categoryResult.reason;
      const items = Array.isArray(categoryResult.value?.data?.data) ? categoryResult.value.data.data : [];
      const productItems = foodResult.status === 'fulfilled' && Array.isArray(foodResult.value?.data?.data)
        ? foodResult.value.data.data
        : [];
      setCategories(items);
      setProducts(productItems);
      setProductLoadError(foodResult.status === 'rejected' ? 'Food counts could not be loaded.' : '');
      setError('');
    } catch (err) {
      console.error('Failed to fetch categories:', err);
      setError(err?.response?.data?.message || 'Unable to load categories right now.');
      setCategories([]);
      setProducts([]);
      setProductLoadError('');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    if (!isAddOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSavingCategory && !isUploadingImage) {
        setIsAddOpen(false);
        setImagePreview('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAddOpen, isSavingCategory, isUploadingImage]);

  useEffect(() => () => {
    if (imagePreview.startsWith('blob:')) URL.revokeObjectURL(imagePreview);
  }, [imagePreview]);

  const openAddCategory = async () => {
    setModalError('');
    setEditingCategoryId('');
    setCategoryForm({ categoryId: '', categoryName: '', description: '', subcategories: [], image: '', status: 'Active' });
    setNewSubcategory('');
    setImagePreview('');
    setIsAddOpen(true);
    setIsGeneratingCategoryId(true);
    try {
      const response = await api.get('/categories/next-id');
      setCategoryForm((current) => ({ ...current, categoryId: response?.data?.data || '' }));
    } catch (err) {
      setModalError(err?.response?.data?.message || 'Could not generate a category ID. It will be assigned when saved.');
    } finally {
      setIsGeneratingCategoryId(false);
    }
  };

  const openEditCategory = async (categoryId) => {
    setError('');
    setModalError('');
    try {
      const response = await api.get(`/categories/${categoryId}`);
      const category = response?.data?.data;
      if (!category) throw new Error('Category not found.');
      setEditingCategoryId(categoryId);
      setCategoryForm({
        categoryId: category.category_id || categoryId,
        categoryName: category.category_name || '',
        description: category.description || '',
        subcategories: Array.isArray(category.sub_categories) ? category.sub_categories : [],
        image: category.category_image || '',
        status: category.status === 'Inactive' ? 'Inactive' : 'Active',
      });
      setNewSubcategory('');
      setImagePreview(normalizeImageUrl(category.category_image || ''));
      setIsAddOpen(true);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Unable to load category details.');
    }
  };

  const handleAddSubcategory = () => {
    const value = newSubcategory.trim();
    if (!value) return;
    setCategoryForm((current) => (
      current.subcategories.some((item) => item.toLowerCase() === value.toLowerCase())
        ? current
        : { ...current, subcategories: [...current.subcategories, value] }
    ));
    setNewSubcategory('');
  };

  const handleImageSelection = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setModalError('Choose a JPG, PNG, or WEBP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setModalError('Image size must be 5 MB or less.');
      return;
    }

    setModalError('');
    setImagePreview(URL.createObjectURL(file));
    setIsUploadingImage(true);
    const uploadData = new FormData();
    uploadData.append('folder', 'categories');
    uploadData.append('file', file);

    try {
      const response = await api.post('/upload', uploadData);
      const imageUrl = response?.data?.url || response?.data?.urls?.[0] || '';
      if (!imageUrl) throw new Error('The upload did not return an image URL.');
      setCategoryForm((current) => ({ ...current, image: imageUrl }));
    } catch (err) {
      setImagePreview('');
      setModalError(err?.response?.data?.message || err.message || 'Image upload failed. Please try again.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSaveCategory = async (event) => {
    event.preventDefault();
    setIsSavingCategory(true);
    setModalError('');

    try {
      const categoryData = {
        categoryId: categoryForm.categoryId,
        categoryName: categoryForm.categoryName.trim(),
        description: categoryForm.description.trim(),
        subcategories: categoryForm.subcategories,
        image: categoryForm.image,
        status: categoryForm.status,
      };
      if (editingCategoryId) {
        await api.put(`/categories/${editingCategoryId}`, categoryData);
      } else {
        await api.post('/categories', categoryData);
      }
      await fetchCategories();
      setIsAddOpen(false);
      setImagePreview('');
    } catch (err) {
      setModalError(err?.response?.data?.message || 'Unable to create category. Please try again.');
    } finally {
      setIsSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (categoryId) => {
    if (!categoryId) return;
    if (!window.confirm('Are you sure you want to delete this category?')) return;

    try {
      await api.delete(`/categories/${categoryId}`);
      await fetchCategories();
    } catch (err) {
      console.error('Failed to delete category:', err);
      alert(err?.response?.data?.message || 'Failed to delete category.');
    }
  };

  const listData = useMemo(() => {
    const productCounts = products.reduce((counts, product) => {
      const categoryId = String(product.category_id || '').trim();
      const categoryName = String(product.category_name || product.category || '').trim().toLowerCase();
      if (categoryId) counts.set(`id:${categoryId}`, (counts.get(`id:${categoryId}`) || 0) + 1);
      if (categoryName) counts.set(`name:${categoryName}`, (counts.get(`name:${categoryName}`) || 0) + 1);
      return counts;
    }, new Map());

    return categories.map((item, index) => ({
        id: item.category_id || `CAT${index + 1}`,
        name: item.category_name || 'Untitled Category',
        subCategories: Array.isArray(item.sub_categories) ? item.sub_categories : [],
        products: productCounts.get(`id:${item.category_id}`) ??
          productCounts.get(`name:${String(item.category_name || '').trim().toLowerCase()}`) ?? 0,
        status: item.status === 'Inactive' ? 'Inactive' : 'Active',
        parentCategory: item.parent_category || item.parent_category_name || '',
        sortOrder: item.sort_order || index + 1,
        createdAtTimestamp: item.created_at ? new Date(item.created_at).getTime() : 0,
        createdAt: item.created_at ? new Date(item.created_at).toLocaleString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }) : '—',
        updatedAt: item.updated_at ? new Date(item.updated_at).toLocaleString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }) : '—',
        image: normalizeImageUrl(item.category_image || ''),
      }));
  }, [categories, products]);

  const activeCount = listData.filter((item) => item.status === 'Active').length;
  const filteredCategories = listData
    .filter((item) => {
      const searchValue = searchTerm.toLowerCase();
      const matchesSearch = [item.name, ...item.subCategories].some((value) =>
        String(value).toLowerCase().includes(searchValue)
      );
      const matchesStatus = selectedStatus === 'All Status' || item.status === selectedStatus;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      if (sortBy === 'products-high') return b.products - a.products;
      if (sortBy === 'products-low') return a.products - b.products;
      return b.createdAtTimestamp - a.createdAtTimestamp || a.sortOrder - b.sortOrder;
    });
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(filteredCategories.length / pageSize));
  const displayPage = Math.min(currentPage, pageCount);
  const paginatedCategories = filteredCategories.slice((displayPage - 1) * pageSize, displayPage * pageSize);
  const productCount = listData.reduce((sum, item) => sum + Number(item.products || 0), 0);

  return (
    <div className="min-h-screen p-1 sm:p-2">
      <div className="mx-auto max-w-[1500px]">
        

        {/* ================= STAT CARDS ================= */}
        {(() => {
          const subCategoryCount = listData.reduce((sum, item) => sum + (item.subCategories?.length || 0), 0);
          const statCards = [
            { title: 'Total Categories', value: String(listData.length), inc: '18.6%', icon: <Layers />, cardGradient: 'linear-gradient(135deg, #C2410C 0%, #7C2D12 100%)', borderColor: 'rgba(251, 146, 60, 0.35)', glowColor: '#FB923C' },
            { title: 'Active Categories', value: String(activeCount), inc: '12.4%', icon: <PackageCheck />, cardGradient: 'linear-gradient(135deg, #047857 0%, #064E3B 100%)', borderColor: 'rgba(52, 211, 153, 0.35)', glowColor: '#34D399' },
            { title: 'Total Products', value: String(productCount), inc: '15.3%', icon: <Package />, cardGradient: 'linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)', borderColor: 'rgba(96, 165, 250, 0.35)', glowColor: '#60A5FA' },
            { title: 'Subcategories', value: String(subCategoryCount), inc: '10.7%', icon: <TrendingUp />, cardGradient: 'linear-gradient(135deg, #BE123C 0%, #881337 100%)', borderColor: 'rgba(251, 113, 133, 0.35)', glowColor: '#FB7185' },
          ];
          return (
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {statCards.map((stat) => (
                <article
                  key={stat.title}
                  style={{ background: stat.cardGradient, borderColor: stat.borderColor }}
                  className="group relative flex min-h-[168px] min-w-0 flex-col justify-between overflow-hidden rounded-2xl border p-5 text-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.35)] transition-all duration-250 hover:-translate-y-1 hover:shadow-[0_18px_36px_-10px_rgba(15,23,42,0.45)]"
                >
                  <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30 blur-2xl transition-transform duration-300 group-hover:scale-125 group-hover:opacity-45" style={{ backgroundColor: stat.glowColor }} />
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 shrink-0 rounded-full bg-white/85" />
                        <h3 className="truncate text-[11px] font-bold uppercase tracking-[0.08em] text-white/85">{stat.title}</h3>
                      </div>
                      <div className="mt-3 truncate text-[30px] font-extrabold leading-none tracking-tight text-white tabular-nums">{stat.value}</div>
                    </div>
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-xs transition-transform duration-250 group-hover:scale-105">
                      {React.cloneElement(stat.icon, { size: 23, strokeWidth: 2.2, className: 'text-white' })}
                    </div>
                  </div>
                  <div className="relative z-10 mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-xs backdrop-blur-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="inline-flex shrink-0 items-center rounded-md border border-white/20 bg-white/15 px-1.5 py-0.5 text-[11px] font-bold text-white">
                        ↑ {stat.inc}
                      </span>
                      <span className="truncate text-[11px] font-medium text-white/85">vs last week</span>
                    </div>
                    <span className="h-2 w-2 shrink-0 rounded-full bg-white/80" aria-hidden="true" />
                  </div>
                </article>
              ))}
            </div>
          );
        })()}

        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)] sm:p-5">
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex flex-1 flex-wrap items-center gap-3">
              <div className="relative w-full max-w-[340px]">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a7a7a]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(event) => { setSearchTerm(event.target.value); setCurrentPage(1); }}
                  placeholder="Search categories..."
                  className="h-[46px] w-full rounded-xl border border-[#dfe2e5] bg-[#faf9f8] pl-10 pr-3 text-[14px] text-[#2d2d2d] outline-none placeholder:text-[#8a8a8a] focus:border-[#FF5A00]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3 lg:ml-auto">
              <select
                value={selectedStatus}
                onChange={(event) => { setSelectedStatus(event.target.value); setCurrentPage(1); }}
                className="h-[46px] rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-3 text-[14px] font-medium text-[#2d2d2d] outline-none focus:border-[#FF5A00]"
              >
                <option>All Status</option>
                <option>Active</option>
                <option>Inactive</option>
              </select>

             
              </div>
            </div>

            <div className="flex items-center gap-3 lg:shrink-0">
              <select
                value={sortBy}
                onChange={(event) => { setSortBy(event.target.value); setCurrentPage(1); }}
                className="h-[46px] rounded-xl border border-[#dfe2e5] bg-[#faf9f8] px-3 text-[14px] font-medium text-[#2d2d2d] outline-none focus:border-[#FF5A00]"
              >
                <option value="latest">Sort by: Latest</option>
                <option value="name">Name: A to Z</option>
                <option value="products-high">Products: High to Low</option>
                <option value="products-low">Products: Low to High</option>
              </select>

              <div className="flex overflow-hidden rounded-xl border border-[#dfe2e5] bg-[#faf9f8]">
                <button
                  type="button"
                  onClick={() => { setViewMode('table'); setCurrentPage(1); }}
                  aria-pressed={viewMode === 'table'}
                  className={`flex h-[46px] w-[46px] items-center justify-center border-r border-[#dfe2e5] transition ${
                    viewMode === 'table' ? 'bg-[#FF5A00] text-white' : 'text-[#4d4d4d] hover:bg-orange-50 hover:text-[#FF5A00]'
                  }`}
                  aria-label="Table view"
                >
                  <Table2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => { setViewMode('card'); setCurrentPage(1); }}
                  aria-pressed={viewMode === 'card'}
                  className={`flex h-[46px] w-[46px] items-center justify-center transition ${
                    viewMode === 'card' ? 'bg-[#FF5A00] text-white' : 'text-[#4d4d4d] hover:bg-orange-50 hover:text-[#FF5A00]'
                  }`}
                  aria-label="Card view"
                >
                  <LayoutGrid className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={openAddCategory}
                className="admin-primary-button inline-flex h-[46px] items-center gap-2 rounded-xl px-4 text-[15px] font-semibold text-white shadow-md transition"
              >
                <Plus className="h-4 w-4" />
                Add New Category
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f2d7d7] bg-[#fff5f5] px-4 py-3 text-sm text-[#a23939]">
              {error}
              <button type="button" onClick={fetchCategories} disabled={loading} className="font-semibold text-[#FF5A00] underline disabled:opacity-50">Retry</button>
            </div>
          )}
          {productLoadError && <p role="status" className="mb-4 text-sm text-amber-800">{productLoadError}</p>}

          {loading ? (
            <div role="status" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
              ))}
            </div>
          ) : !error && !listData.length ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-12 text-center text-slate-600">
              No categories found yet.
            </div>
          ) : !error && !filteredCategories.length ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-12 text-center text-slate-600">
              No categories match these filters. Try changing the search or status.
            </div>
          ) : !error ? (
            <>
              {viewMode === 'card' ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {paginatedCategories.map((category) => {
                    const isActiveStatus = category.status === 'Active';
                    const visibleSubs = category.subCategories.slice(0, 3);
                    const extraSubCount = Math.max(0, category.subCategories.length - visibleSubs.length);

                    return (
                      <article
                        key={category.id}
                        className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300/80 hover:shadow-[0_18px_36px_-12px_rgba(10,71,49,0.18)]"
                      >
                        {/* Category Hero Image */}
                        <div className="relative h-44 w-full overflow-hidden bg-gradient-to-br from-[#0A4731] to-[#062D22]">
                          {category.image ? (
                            <img
                              src={category.image}
                              alt={category.name}
                              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <ImageIcon className="h-10 w-10 text-white/35" />
                            </div>
                          )}

                          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/15" />

                          {/* Top Status & Quick Action Buttons */}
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
                              {category.status}
                            </span>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditCategory(category.id)}
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/40 bg-white/90 text-emerald-700 shadow-sm backdrop-blur-sm transition hover:bg-emerald-600 hover:text-white"
                                aria-label={`Edit ${category.name}`}
                                title="Edit category"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(category.id)}
                                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/40 bg-white/90 text-rose-600 shadow-sm backdrop-blur-sm transition hover:bg-rose-600 hover:text-white"
                                aria-label={`Delete ${category.name}`}
                                title="Delete category"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Bottom Title & Product Count */}
                          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                            <h3 className="truncate text-base font-extrabold tracking-tight text-white drop-shadow-xs">
                              {category.name}
                            </h3>
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/25 bg-white/20 px-2.5 py-0.5 text-[11px] font-bold text-white backdrop-blur-md tabular-nums">
                              {category.products} {category.products === 1 ? 'item' : 'items'}
                            </span>
                          </div>
                        </div>

                        {/* Subcategories & Footer */}
                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Subcategories
                            </p>
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {visibleSubs.length ? (
                                <>
                                  {visibleSubs.map((sub) => (
                                    <span
                                      key={sub}
                                      className="inline-flex max-w-[140px] truncate rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700"
                                    >
                                      {sub}
                                    </span>
                                  ))}
                                  {extraSubCount > 0 && (
                                    <span className="inline-flex rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-700">
                                      +{extraSubCount} more
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span className="text-xs italic text-slate-400">No subcategories</span>
                              )}
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs">
                            <span className="font-semibold text-slate-600">
                              <strong className="font-extrabold text-slate-900 tabular-nums">{category.products}</strong> Products
                            </span>
                            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                              {category.subCategories.length} {category.subCategories.length === 1 ? 'subcategory' : 'subcategories'}
                            </span>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-0 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white">
                  <table className="w-full min-w-[760px] border-collapse bg-white text-left">
                    <thead className="bg-orange-50 text-left text-sm font-semibold text-orange-700 border-b border-orange-100">
                      <tr>
                        <th className="px-4 py-4">S.No</th>
                        <th className="px-4 py-4">Category</th>
                        <th className="px-4 py-4">Subcategories</th>
                        <th className="px-4 py-4">Created At</th>
                        <th className="px-4 py-4">Updated At</th>
                        <th className="px-4 py-4">Products</th>
                        <th className="px-4 py-4">Status</th>
                        <th className="px-4 py-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedCategories.map((item, idx) => (
                        <tr key={item.id} className="border-t border-slate-100 text-[13px] text-slate-700 transition hover:bg-slate-50/80">
                          <td className="px-4 py-4 font-semibold text-slate-800">{(displayPage - 1) * pageSize + idx + 1}</td>
                          <td className="px-4 py-4">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-100 text-slate-500">
                                {item.image ? (
                                  <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
                                ) : (
                                  <ImageIcon className="h-4 w-4" />
                                )}
                              </div>
                              <span className="font-semibold text-slate-900">{item.name}</span>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-slate-500">
                            {item.subCategories.length ? item.subCategories.join(', ') : 'No subcategories'}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4">{item.createdAt}</td>
                          <td className="whitespace-nowrap px-4 py-4">{item.updatedAt}</td>
                          <td className="px-4 py-4 font-semibold text-slate-900 tabular-nums">{item.products}</td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${item.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                              <span className={`mr-1.5 h-2 w-2 rounded-full ${item.status === 'Active' ? 'bg-emerald-600' : 'bg-rose-500'}`} />
                              {item.status}
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => openEditCategory(item.id)}
                                className="rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
                                aria-label={`Edit ${item.name}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(item.id)}
                                className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 transition hover:bg-rose-600 hover:text-white"
                                aria-label={`Delete ${item.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 text-xs text-slate-500">
                <span>Showing {(displayPage - 1) * pageSize + 1}-{Math.min(displayPage * pageSize, filteredCategories.length)} of {filteredCategories.length} categories</span>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={() => setCurrentPage((page) => Math.max(1, Math.min(page, pageCount) - 1))} disabled={displayPage === 1} aria-label="Previous page" className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">&lt;</button>
                  {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                    <button key={page} type="button" onClick={() => setCurrentPage(page)} aria-current={displayPage === page ? 'page' : undefined} aria-label={`Page ${page}`} className={`flex h-8 min-w-8 items-center justify-center rounded-xl px-2.5 font-semibold transition ${displayPage === page ? 'bg-[#0A4731] text-white' : 'border border-slate-200 bg-white text-slate-600 hover:border-emerald-300 hover:text-emerald-800'}`}>{page}</button>
                  ))}
                  <button type="button" onClick={() => setCurrentPage((page) => Math.min(pageCount, Math.min(page, pageCount) + 1))} disabled={displayPage === pageCount} aria-label="Next page" className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">&gt;</button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {isAddOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSavingCategory && !isUploadingImage) {
              setIsAddOpen(false);
              setImagePreview('');
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="category-modal-title"
            className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
          >
            <form onSubmit={handleSaveCategory}>
              <header
                className="flex items-center justify-between border-b border-white/10 px-5 py-4 text-white sm:px-6"
                style={{ background: 'var(--admin-sidebar-bg)' }}
              >
                <div>
                  <h2 id="category-modal-title" className="text-xl font-semibold text-white">{editingCategoryId ? 'Edit category' : 'Add category'}</h2>
                  <p className="mt-1 text-sm text-white/75">{editingCategoryId ? 'Update category details and subcategories.' : 'Create a category and its subcategories.'}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsAddOpen(false);
                    setImagePreview('');
                  }}
                  disabled={isSavingCategory || isUploadingImage}
                  className="rounded-md p-2 text-white/75 transition hover:bg-white/15 hover:text-white disabled:opacity-50"
                  aria-label="Close category dialog"
                >
                  <X className="h-5 w-5" />
                </button>
              </header>

              <div className="grid gap-4 px-5 py-5 sm:grid-cols-2 sm:px-6">
                <label className="space-y-1.5 text-sm font-medium text-gray-700">
                  Category ID
                  <input value={categoryForm.categoryId} readOnly placeholder="Assigned on save" className="h-10 w-full rounded-md border border-gray-300 bg-gray-50 px-3 text-gray-500" />
                </label>
                <label className="space-y-1.5 text-sm font-medium text-gray-700">
                  Category name
                  <input
                    autoFocus
                    required
                    maxLength={150}
                    value={categoryForm.categoryName}
                    onChange={(event) => setCategoryForm((current) => ({ ...current, categoryName: event.target.value }))}
                    placeholder="e.g. Biryani"
                    className="h-10 w-full rounded-md border border-gray-300 px-3 outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium text-gray-700 sm:col-span-2">
                  Description
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={categoryForm.description}
                    onChange={(event) => setCategoryForm((current) => ({ ...current, description: event.target.value }))}
                    placeholder="Describe this category"
                    className="w-full resize-y rounded-md border border-gray-300 px-3 py-2 outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                  />
                </label>
                <div className="space-y-2 text-sm font-medium text-gray-700 sm:col-span-2">
                  <label htmlFor="category-subcategory-input">Subcategories</label>
                  <div className="flex gap-2">
                    <input
                      id="category-subcategory-input"
                      value={newSubcategory}
                      onChange={(event) => setNewSubcategory(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault();
                          handleAddSubcategory();
                        }
                      }}
                      placeholder="e.g. Chicken Biryani"
                      className="h-10 min-w-0 flex-1 rounded-md border border-gray-300 px-3 outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                    />
                    <button
                      type="button"
                      onClick={handleAddSubcategory}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#FF5A00] text-white transition hover:bg-[#E94B00]"
                      aria-label="Add subcategory"
                      title="Add subcategory"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {categoryForm.subcategories.map((subcategory) => (
                      <span key={subcategory} className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2.5 py-1 text-xs text-emerald-900">
                        {subcategory}
                        <button
                          type="button"
                          onClick={() => setCategoryForm((current) => ({
                            ...current,
                            subcategories: current.subcategories.filter((item) => item !== subcategory),
                          }))}
                          className="rounded p-0.5 hover:bg-emerald-100"
                          aria-label={`Remove ${subcategory}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="space-y-2 text-sm font-medium text-gray-700">
                  <label htmlFor="category-image-input">Category image</label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      id="category-image-input"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp"
                      onChange={handleImageSelection}
                      disabled={isUploadingImage}
                      className="block w-full max-w-md text-sm file:mr-3 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium file:text-gray-700 hover:file:bg-gray-200"
                    />
                    {isUploadingImage && <span className="text-xs text-gray-500">Uploading...</span>}
                  </div>
                  {imagePreview && (
                    <div className="flex items-center gap-3">
                      <img src={imagePreview} alt="Category preview" className="h-16 w-16 rounded-md border border-gray-200 object-cover" />
                      <span className="text-xs font-normal text-gray-500">{categoryForm.image ? 'Image uploaded' : 'Preparing image...'}</span>
                    </div>
                  )}
                </div>
                <label className="space-y-1.5 text-sm font-medium text-gray-700">
                  Status
                  <select
                    value={categoryForm.status}
                    onChange={(event) => setCategoryForm((current) => ({ ...current, status: event.target.value }))}
                    className="h-10 w-full rounded-md border border-gray-300 bg-white px-3 outline-none focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]"
                  >
                    <option>Active</option>
                    <option>Inactive</option>
                  </select>
                </label>
                {modalError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{modalError}</p>}
              </div>

              <footer
                className="flex justify-end gap-2 border-t border-white/10 px-5 py-4 sm:px-6"
                style={{ background: 'var(--admin-sidebar-bg)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setIsAddOpen(false);
                    setImagePreview('');
                  }}
                  disabled={isSavingCategory || isUploadingImage}
                  className="h-10 rounded-md border border-white/25 bg-white/10 px-4 text-sm font-medium text-white transition hover:bg-white/20 disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingCategory || isUploadingImage || isGeneratingCategoryId}
                  className="inline-flex h-10 items-center gap-2 rounded-md bg-[#FF5A00] px-4 text-sm font-semibold text-white transition hover:bg-[#E94B00] disabled:cursor-wait disabled:opacity-60"
                >
                  {editingCategoryId ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {isUploadingImage ? 'Uploading image...' : isSavingCategory ? 'Saving...' : editingCategoryId ? 'Update category' : 'Save category'}
                </button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default AdminCategories;
