import React from 'react';
import { useEffect, useMemo, useState } from 'react';
import { ChefHat, ImagePlus, LayoutGrid, Pencil, Plus, Search, Star, Table2, Trash2, TrendingUp, Utensils, X } from 'lucide-react';
import api from '../../api';
import { useAuth } from '../../PrivateRouter/AuthContext';

const imageUrl = (value) => {
  if (!value || /^https?:\/\//i.test(value)) return value || '';
  const apiUrl = import.meta.env.VITE_API_URL || '/api';
  const baseUrl = apiUrl.replace(/\/api\/?$/, '');
  return `${baseUrl}${value.startsWith('/') ? value : `/${value}`}`;
};

const formatDate = (value) => value
  ? new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
  : '—';

const blankCuisine = () => ({
  cuisineId: '',
  cuisineName: '',
  description: '',
  image: '',
  status: 'Active',
  featured: false,
});

const Cuisines = () => {
  const { profileName } = useAuth();
  const [cuisines, setCuisines] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All statuses');
  const [sortBy, setSortBy] = useState('latest');
  const [viewMode, setViewMode] = useState('card');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState(blankCuisine);
  const [modalError, setModalError] = useState('');
  const [preview, setPreview] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const fetchCuisines = async () => {
    try {
      setLoading(true);
      const response = await api.get('/cuisines');
      setCuisines(Array.isArray(response?.data?.data) ? response.data.data : []);
      setError('');
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to load cuisines.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCuisines();
  }, []);

  useEffect(() => () => {
    if (preview.startsWith('blob:')) URL.revokeObjectURL(preview);
  }, [preview]);

  const visibleCuisines = useMemo(() => {
    const query = search.trim().toLowerCase();
    return cuisines.filter((cuisine) => [cuisine.cuisine_id, cuisine.cuisine_name, cuisine.description]
      .some((value) => String(value || '').toLowerCase().includes(query))
      && (statusFilter === 'All statuses' || cuisine.status === statusFilter))
      .sort((first, second) => {
        if (sortBy === 'name') return String(first.cuisine_name || '').localeCompare(String(second.cuisine_name || ''));
        return new Date(second.created_at || 0).getTime() - new Date(first.created_at || 0).getTime();
      });
  }, [cuisines, search, statusFilter, sortBy]);

  const activeCount = cuisines.filter((cuisine) => cuisine.status === 'Active').length;
  const featuredCount = cuisines.filter((cuisine) => cuisine.featured).length;

  const openCreate = async () => {
    setEditingId('');
    setForm({ ...blankCuisine(), createdBy: profileName });
    setPreview('');
    setModalError('');
    setModalOpen(true);
    try {
      const response = await api.get('/cuisines/next-id');
      setForm((current) => ({ ...current, cuisineId: response?.data?.data || '' }));
    } catch (requestError) {
      setModalError(requestError?.response?.data?.message || 'ID will be assigned when the cuisine is saved.');
    }
  };

  const openEdit = async (cuisineId) => {
    setModalError('');
    setEditingId(cuisineId);
    setModalOpen(true);
    try {
      const response = await api.get(`/cuisines/${cuisineId}`);
      const cuisine = response?.data?.data;
      if (!cuisine) throw new Error('Cuisine not found.');
      setForm({
        cuisineId: cuisine.cuisine_id,
        cuisineName: cuisine.cuisine_name || '',
        description: cuisine.description || '',
        image: cuisine.image || '',
        status: cuisine.status || 'Active',
        featured: Boolean(cuisine.featured),
        createdBy: cuisine.created_by || profileName,
        updatedBy: profileName,
      });
      setPreview(imageUrl(cuisine.image));
    } catch (requestError) {
      setModalError(requestError?.response?.data?.message || requestError.message || 'Unable to load cuisine.');
    }
  };

  const handleImageUpload = async (event) => {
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
    setPreview(URL.createObjectURL(file));
    setUploading(true);
    const uploadData = new FormData();
    uploadData.append('folder', 'cuisines');
    uploadData.append('file', file);
    try {
      const response = await api.post('/upload', uploadData);
      const uploadedUrl = response?.data?.url || '';
      if (!uploadedUrl) throw new Error('Image upload returned no URL.');
      setForm((current) => ({ ...current, image: uploadedUrl }));
    } catch (requestError) {
      setPreview('');
      setModalError(requestError?.response?.data?.message || requestError.message || 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setModalError('');
    const payload = {
      cuisine_id: form.cuisineId,
      cuisine_name: form.cuisineName.trim(),
      description: form.description.trim(),
      image: form.image,
      status: form.status,
      featured: form.featured,
      created_by: form.createdBy || profileName,
      updated_by: profileName,
    };
    try {
      if (editingId) await api.put(`/cuisines/${editingId}`, payload);
      else await api.post('/cuisines', payload);
      await fetchCuisines();
      setModalOpen(false);
      setPreview('');
    } catch (requestError) {
      setModalError(requestError?.response?.data?.message || 'Unable to save cuisine.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cuisineId) => {
    if (!window.confirm('Delete this cuisine?')) return;
    try {
      await api.delete(`/cuisines/${cuisineId}`);
      await fetchCuisines();
    } catch (requestError) {
      setError(requestError?.response?.data?.message || 'Unable to delete cuisine.');
    }
  };

  return (
    <div className="min-h-screen p-1 sm:p-2">
      <div className="mx-auto max-w-[1500px]">
        

        {/* ================= STAT CARDS ================= */}
        {(() => {
          const inactiveCount = cuisines.length - activeCount;
          const statCards = [
            { title: 'Total Cuisines', value: String(cuisines.length), inc: '18.6%', icon: ChefHat, cardGradient: 'linear-gradient(135deg, #C2410C 0%, #7C2D12 100%)', borderColor: 'rgba(251, 146, 60, 0.35)', glowColor: '#FB923C' },
            { title: 'Active Cuisines', value: String(activeCount), inc: '12.4%', icon: Utensils, cardGradient: 'linear-gradient(135deg, #047857 0%, #064E3B 100%)', borderColor: 'rgba(52, 211, 153, 0.35)', glowColor: '#34D399' },
            { title: 'Featured Cuisines', value: String(featuredCount), inc: '10.7%', icon: Star, cardGradient: 'linear-gradient(135deg, #1D4ED8 0%, #1E3A8A 100%)', borderColor: 'rgba(96, 165, 250, 0.35)', glowColor: '#60A5FA' },
            { title: 'Inactive Cuisines', value: String(inactiveCount), inc: '—', icon: TrendingUp, cardGradient: 'linear-gradient(135deg, #BE123C 0%, #881337 100%)', borderColor: 'rgba(251, 113, 133, 0.35)', glowColor: '#FB7185' },
          ];
          return (
            <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {statCards.map((stat, index) => {
                const Icon = stat.icon;
                return (
                  <article
                    key={index}
                    style={{ background: stat.cardGradient, borderColor: stat.borderColor }}
                    className="group relative flex min-h-[168px] flex-col justify-between overflow-hidden rounded-2xl border p-5 text-white shadow-[0_12px_28px_-10px_rgba(15,23,42,0.35)] transition-all duration-250 hover:-translate-y-1 hover:shadow-[0_18px_36px_-10px_rgba(15,23,42,0.45)]"
                  >
                    <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full opacity-30 blur-2xl transition-transform duration-300 group-hover:scale-125 group-hover:opacity-45" style={{ backgroundColor: stat.glowColor }} />
                    <div className="relative z-10 flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-white/85" />
                          <p className="truncate text-[11px] font-bold text-white/85 tracking-[0.08em] uppercase">{stat.title}</p>
                        </div>
                        <div className="mt-3 text-[30px] font-extrabold leading-none tracking-tight text-white tabular-nums">{stat.value}</div>
                      </div>
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 text-white shadow-inner backdrop-blur-xs transition-transform duration-250 group-hover:scale-105">
                        <Icon size={23} strokeWidth={2.2} />
                      </div>
                    </div>
                    <div className="relative z-10 mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/20 px-3 py-2 text-xs backdrop-blur-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        {stat.inc !== '—' && (
                          <span className="inline-flex shrink-0 items-center rounded-md border border-white/20 bg-white/15 px-1.5 py-0.5 text-[11px] font-bold text-white">
                            ↑ {stat.inc}
                          </span>
                        )}
                        <span className="truncate text-[11px] font-medium text-white/85">from last month</span>
                      </div>
                      <span className="h-2 w-2 rounded-full shrink-0 bg-white/80" />
                    </div>
                  </article>
                );
              })}
            </div>
          );
        })()}

        <section className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_22px_-8px_rgba(15,23,42,0.08)]">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-md lg:flex-1">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search cuisines..." className="h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-11 pr-3 text-sm text-slate-800 outline-none transition focus:border-[#0A4731] focus:bg-white" />
            </div>
            <div className="flex flex-wrap items-center gap-2 lg:justify-end">
              <span className="mr-1 text-xs font-medium text-slate-500">{visibleCuisines.length} of {cuisines.length}</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter cuisines by status" className="h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none focus:border-[#0A4731] focus:bg-white">
                <option>All statuses</option>
                <option>Active</option>
                <option>Inactive</option>
              </select>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)} aria-label="Sort cuisines" className="h-[46px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-700 outline-none focus:border-[#0A4731] focus:bg-white">
                <option value="latest">Sort by: Latest</option>
                <option value="name">Name: A to Z</option>
              </select>
              <div className="flex h-[46px] overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                <button type="button" onClick={() => setViewMode('table')} aria-label="Table view" aria-pressed={viewMode === 'table'} className={`flex w-11 items-center justify-center border-r border-slate-200 transition-colors ${viewMode === 'table' ? 'bg-[#0A4731] text-white' : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'}`}><Table2 className="h-4 w-4" /></button>
                <button type="button" onClick={() => setViewMode('card')} aria-label="Card view" aria-pressed={viewMode === 'card'} className={`flex w-11 items-center justify-center transition-colors ${viewMode === 'card' ? 'bg-[#0A4731] text-white' : 'text-slate-600 hover:bg-emerald-50 hover:text-emerald-800'}`}><LayoutGrid className="h-4 w-4" /></button>
              </div>
              <button type="button" onClick={openCreate} className="admin-primary-button inline-flex h-[46px] items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-md transition">
                <Plus className="h-4 w-4" /> Add New Cuisine
              </button>
            </div>
          </div>
          {error && <p role="alert" className="m-4 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {loading ? (
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3 xl:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="h-72 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
              ))}
            </div>
          ) : !visibleCuisines.length ? (
            <div className="flex min-h-56 flex-col items-center justify-center px-5 py-12 text-center">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800"><Utensils className="h-5 w-5" /></span>
              <p className="font-semibold text-slate-900">{search || statusFilter !== 'All statuses' ? 'No matching cuisines' : 'No cuisines yet'}</p>
              <p className="mt-1 max-w-sm text-sm text-slate-500">{search || statusFilter !== 'All statuses' ? 'Try another search or status filter.' : 'Add your first cuisine to start organizing menu items.'}</p>
              {!search && statusFilter === 'All statuses' && <button type="button" onClick={openCreate} className="admin-primary-button mt-4 inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold text-white transition"><Plus className="h-4 w-4" /> Add cuisine</button>}
            </div>
          ) : viewMode === 'card' ? (
            <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-3 xl:grid-cols-4">
              {visibleCuisines.map((cuisine) => {
                const isActiveStatus = cuisine.status === 'Active';
                return (
                  <article
                    key={cuisine.cuisine_id}
                    className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_6px_20px_-8px_rgba(15,23,42,0.12)] transition-all duration-300 hover:-translate-y-1 hover:border-emerald-300/80 hover:shadow-[0_18px_36px_-12px_rgba(10,71,49,0.18)]"
                  >
                    {/* Cuisine Hero Image */}
                    <div className="relative h-44 w-full overflow-hidden bg-gradient-to-br from-[#0A4731] to-[#062D22]">
                      {cuisine.image ? (
                        <img
                          src={imageUrl(cuisine.image)}
                          alt={cuisine.cuisine_name}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <Utensils className="h-10 w-10 text-white/35" />
                        </div>
                      )}

                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/15" />

                      {/* Top Badges & Action Buttons */}
                      <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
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
                            {cuisine.status}
                          </span>
                          {cuisine.featured && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/95 px-2.5 py-1 text-[10px] font-extrabold text-slate-950 shadow-sm backdrop-blur-md">
                              <Star className="h-3 w-3 fill-current" />
                              Featured
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(cuisine.cuisine_id)}
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/40 bg-white/90 text-emerald-700 shadow-sm backdrop-blur-sm transition hover:bg-emerald-600 hover:text-white"
                            aria-label={`Edit ${cuisine.cuisine_name}`}
                            title="Edit cuisine"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(cuisine.cuisine_id)}
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/40 bg-white/90 text-rose-600 shadow-sm backdrop-blur-sm transition hover:bg-rose-600 hover:text-white"
                            aria-label={`Delete ${cuisine.cuisine_name}`}
                            title="Delete cuisine"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Bottom Title & Code */}
                      <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
                        <h3 className="truncate text-base font-extrabold tracking-tight text-white drop-shadow-xs">
                          {cuisine.cuisine_name}
                        </h3>
                        <span className="inline-flex shrink-0 items-center rounded-full border border-white/25 bg-white/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-white backdrop-blur-md">
                          {cuisine.cuisine_id}
                        </span>
                      </div>
                    </div>

                    {/* Card Details */}
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Description
                        </p>
                        <p className={`mt-1.5 line-clamp-2 min-h-[36px] text-xs leading-relaxed ${cuisine.description ? 'text-slate-600' : 'italic text-slate-400'}`}>
                          {cuisine.description || 'No description added yet'}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-[11px]">
                        <span className="truncate font-medium text-slate-500">
                          {formatDate(cuisine.updated_at || cuisine.created_at)}
                        </span>
                        <span className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 font-semibold ${cuisine.featured ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>
                          {cuisine.featured ? 'Featured' : 'Standard'}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="m-4 overflow-x-auto rounded-2xl border border-slate-200/90 sm:m-5">
              <table className="w-full min-w-[980px] bg-white text-left text-sm">
                <thead className="border-b border-orange-100 bg-orange-50 text-xs uppercase text-orange-700">
                  <tr>
                    <th className="px-4 py-4">S No</th>
                    <th className="px-4 py-4">Cuisine</th>
                    <th className="px-4 py-4">Description</th>
                    <th className="px-4 py-4">Featured</th>
                    <th className="px-4 py-4">Status</th>
                    <th className="px-4 py-4">Created</th>
                    <th className="px-4 py-4">Updated</th>
                    <th className="px-4 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleCuisines.map((cuisine, index) => (
                    <tr key={cuisine.cuisine_id} className="border-b border-slate-100 text-slate-700 transition hover:bg-slate-50/80 last:border-0">
                      <td className="px-4 py-4 font-semibold text-slate-800">{index + 1}</td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          {cuisine.image ? <img src={imageUrl(cuisine.image)} alt="" className="h-10 w-10 rounded-xl border border-slate-200 object-cover" /> : <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-800"><Utensils className="h-4 w-4" /></span>}
                          <span><span className="block font-semibold text-slate-900">{cuisine.cuisine_name}</span><span className="font-mono text-xs text-slate-400">{cuisine.cuisine_id}</span></span>
                        </div>
                      </td>
                      <td className="max-w-xs truncate px-4 py-4 text-slate-500" title={cuisine.description || ''}>{cuisine.description || '—'}</td>
                      <td className="px-4 py-4">{cuisine.featured ? <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-label="Featured" /> : '—'}</td>
                      <td className="px-4 py-4"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${cuisine.status === 'Active' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}><span className={`h-1.5 w-1.5 rounded-full ${cuisine.status === 'Active' ? 'bg-emerald-600' : 'bg-rose-500'}`} />{cuisine.status}</span></td>
                      <td className="whitespace-nowrap px-4 py-4">{formatDate(cuisine.created_at)}</td>
                      <td className="whitespace-nowrap px-4 py-4">{formatDate(cuisine.updated_at)}</td>
                      <td className="px-4 py-4">
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => openEdit(cuisine.cuisine_id)} className="rounded-xl border border-emerald-200 bg-emerald-50 p-2 text-emerald-700 transition hover:bg-emerald-600 hover:text-white" aria-label={`Edit ${cuisine.cuisine_name}`}><Pencil className="h-4 w-4" /></button>
                          <button type="button" onClick={() => handleDelete(cuisine.cuisine_id)} className="rounded-xl border border-rose-200 bg-rose-50 p-2 text-rose-600 transition hover:bg-rose-600 hover:text-white" aria-label={`Delete ${cuisine.cuisine_name}`}><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-md" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving && !uploading) { setModalOpen(false); setPreview(''); } }}>
          <section role="dialog" aria-modal="true" aria-labelledby="cuisine-modal-title" className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white">
            <form onSubmit={handleSave}>
              <header className="flex items-center justify-between border-b border-white/10 px-5 py-4 text-white" style={{ background: 'var(--admin-sidebar-bg)' }}>
                <div><h2 id="cuisine-modal-title" className="text-xl font-semibold text-white">{editingId ? 'Edit cuisine' : 'Add cuisine'}</h2></div>
                <button type="button" onClick={() => { setModalOpen(false); setPreview(''); }} disabled={saving || uploading} className="rounded-md p-2 text-white/75 transition hover:bg-white/15 hover:text-white disabled:opacity-50" aria-label="Close cuisine dialog"><X className="h-5 w-5" /></button>
              </header>
              <div className="grid gap-4 px-5 py-5 sm:grid-cols-2">

                <label className="space-y-1.5 text-sm font-medium text-gray-700">Cuisine ID
                  <input
                    readOnly
                    value={form.cuisineId}
                    placeholder="Auto-generated"
                    className="h-10 w-full rounded-md border border-gray-300 bg-gray-50 px-3 text-gray-600"
                  />
                </label>
                <label className="space-y-1.5 text-sm font-medium text-gray-700">Cuisine name
                  <input required maxLength={150} value={form.cuisineName} onChange={(event) => setForm((current) => ({ ...current, cuisineName: event.target.value }))} placeholder="e.g. Indian, Italian, Thai" className="h-10 w-full rounded-md border border-gray-300 px-3 outline-none placeholder:text-gray-400 focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]" />
                </label>
                <label className="space-y-1.5 text-sm font-medium text-gray-700 sm:col-span-2">Description
                  <textarea rows={3} maxLength={1000} value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} placeholder="Describe this cuisine" className="w-full rounded-md border border-gray-300 px-3 py-2 outline-none placeholder:text-gray-400 focus:border-[#FF5A00] focus:ring-1 focus:ring-[#FF5A00]" />
                </label>
                <div className="space-y-2 text-sm font-medium text-gray-700 sm:col-span-2">
                  <label htmlFor="cuisine-image-input">Cuisine image</label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input id="cuisine-image-input" type="file" accept=".jpg,.jpeg,.png,.webp" onChange={handleImageUpload} disabled={uploading} className="block w-full max-w-md text-sm file:mr-3 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:font-medium" />
                    {uploading && <span className="text-xs text-gray-500">Uploading...</span>}
                    {preview && <img src={preview} alt="Cuisine preview" className="h-16 w-16 rounded-md border border-gray-200 object-cover" />}
                    {form.image && !preview && <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><ImagePlus className="h-4 w-4" /> Image saved</span>}
                  </div>
                </div>
                {/* <label className="flex items-center gap-2 text-sm text-gray-700"><input type="checkbox" checked={form.featured} onChange={(event) => setForm((current) => ({ ...current, featured: event.target.checked }))} className="h-4 w-4 accent-emerald-800" /> Featured cuisine</label> */}
                <label className="space-y-1.5 text-sm font-medium text-gray-700">Status
                  <select value={form.status} onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))} className="h-10 w-full rounded-md border border-gray-300 px-3"><option>Active</option><option>Inactive</option></select>
                </label>
                {modalError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{modalError}</p>}
              </div>
              <footer className="flex justify-end gap-2 border-t border-white/10 px-5 py-4" style={{ background: 'var(--admin-sidebar-bg)' }}>
                <button type="button" onClick={() => { setModalOpen(false); setPreview(''); }} disabled={saving || uploading} className="h-10 rounded-md border border-white/25 bg-white/10 px-4 text-sm font-medium text-white transition hover:bg-white/20 disabled:opacity-50">Cancel</button>
                <button type="submit" disabled={saving || uploading} className="inline-flex h-10 items-center gap-2 rounded-md bg-[#FF5A00] px-4 text-sm font-semibold text-white transition hover:bg-[#E94B00] disabled:opacity-60"><Plus className="h-4 w-4" />{saving ? 'Saving...' : 'Save cuisine'}</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default Cuisines;
