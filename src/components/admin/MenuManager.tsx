import { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Upload,
  Check,
  X,
  AlertCircle,
  Search,
} from 'lucide-react';
import type { DietaryType, FoodCategory, FoodItem } from '../../types/restaurant';
import { IMAGES } from '../../data/menuData';
import { apiRequest, uploadAdminImage } from '../../lib/api';
import { ResilientImage } from '../ResilientImage';

interface MenuManagerProps {
  onDataChanged: () => void;
}

const PRESET_IMAGES = [
  { label: 'Kulhad Masala Chai', url: IMAGES.kulhadChai },
  { label: 'Wood-Fired Pizza', url: IMAGES.tandooriPizza },
  { label: 'Gourmet Burger', url: IMAGES.gourmetBurger },
  { label: 'Royal Dum Biryani', url: IMAGES.dumBiryani },
  { label: 'Indian Cafe Spread', url: IMAGES.heroSpread },
];

export function MenuManager({ onDataChanged }: MenuManagerProps) {
  const [subTab, setSubTab] = useState<'items' | 'categories'>('items');
  const [categories, setCategories] = useState<FoodCategory[]>([]);
  const [items, setItems] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | number>('all');

  // Food Item Editor State
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [showItemForm, setShowItemForm] = useState(false);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [priceInr, setPriceInr] = useState('');
  const [dietary, setDietary] = useState<DietaryType>('Veg');
  const [prepTime, setPrepTime] = useState('15 mins');
  const [description, setDescription] = useState('');
  const [imageUrl, setImageUrl] = useState<string>(IMAGES.kulhadChai);
  const [isPopular, setIsPopular] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [highlightNote, setHighlightNote] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  // Category Form State
  const [newCatName, setNewCatName] = useState('');
  const [newCatSort, setNewCatSort] = useState('10');
  const [editingCatId, setEditingCatId] = useState<number | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ categories: FoodCategory[]; items: FoodItem[] }>(
        '/api/admin/items',
        { requireAuth: true }
      );
      setCategories(data.categories);
      setItems(data.items);
      if (data.categories.length > 0 && categoryId === 0) {
        setCategoryId(data.categories[0].id);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load menu.');
    } finally {
      setLoading(false);
    }
  }, [categoryId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateForm = () => {
    setEditingItem(null);
    setName('');
    setCategoryId(categories[0]?.id || 0);
    setPriceInr('');
    setDietary('Veg');
    setPrepTime('15 mins');
    setDescription('');
    setImageUrl(IMAGES.kulhadChai);
    setIsPopular(false);
    setIsAvailable(true);
    setHighlightNote('');
    setShowItemForm(true);
    setError(null);
  };

  const openEditForm = (item: FoodItem) => {
    setEditingItem(item);
    setName(item.name);
    setCategoryId(item.categoryId);
    setPriceInr(String(item.priceInr));
    setDietary(item.dietary);
    setPrepTime(item.prepTime);
    setDescription(item.description);
    setImageUrl(item.imageUrl);
    setIsPopular(item.isPopular);
    setIsAvailable(item.isAvailable);
    setHighlightNote(item.highlightNote || '');
    setShowItemForm(true);
    setError(null);
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const uploadedUrl = await uploadAdminImage(file);
      setImageUrl(uploadedUrl);
    } catch (err: any) {
      setError(err.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedPrice = Number(priceInr);
    if (!Number.isInteger(parsedPrice) || parsedPrice < 1) {
      setError('Please enter a valid whole-number price in ₹.');
      return;
    }

    setSavingItem(true);
    try {
      const payload = {
        categoryId: Number(categoryId),
        name: name.trim(),
        description: description.trim(),
        priceInr: parsedPrice,
        dietary,
        prepTime: prepTime.trim() || '15 mins',
        imageUrl: imageUrl.trim(),
        imageAlt: `${name.trim()} at SAAM CAFE`,
        isPopular,
        isAvailable,
        highlightNote: highlightNote.trim() || null,
      };

      if (editingItem) {
        await apiRequest(`/api/admin/items/${editingItem.id}`, {
          method: 'PATCH',
          requireAuth: true,
          body: payload,
        });
      } else {
        await apiRequest('/api/admin/items', {
          method: 'POST',
          requireAuth: true,
          body: payload,
        });
      }

      setShowItemForm(false);
      await loadData();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not save food item.');
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggleStock = async (item: FoodItem) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/items/${item.id}`, {
        method: 'PATCH',
        requireAuth: true,
        body: { isAvailable: !item.isAvailable },
      });
      await loadData();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not update availability.');
    }
  };

  const handleDeleteItem = async (id: number) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/items/${id}`, {
        method: 'DELETE',
        requireAuth: true,
      });
      setDeleteConfirmId(null);
      await loadData();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not delete food item.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setError(null);
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        requireAuth: true,
        body: {
          name: newCatName.trim(),
          sortOrder: Number(newCatSort) || 10,
        },
      });
      setNewCatName('');
      await loadData();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not create category.');
    }
  };

  const handleRenameCategory = async (id: number) => {
    if (!editingCatName.trim()) return;
    setError(null);
    try {
      await apiRequest(`/api/admin/categories/${id}`, {
        method: 'PATCH',
        requireAuth: true,
        body: { name: editingCatName.trim() },
      });
      setEditingCatId(null);
      await loadData();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not rename category.');
    }
  };

  const handleDeleteCategory = async (id: number) => {
    setError(null);
    try {
      await apiRequest(`/api/admin/categories/${id}`, {
        method: 'DELETE',
        requireAuth: true,
      });
      await loadData();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not delete category.');
    }
  };

  const visibleItems = items.filter((item) => {
    const matchesCat = catFilter === 'all' || item.categoryId === catFilter;
    const matchesQuery =
      !search.trim() ||
      item.name.toLowerCase().includes(search.toLowerCase()) ||
      item.description.toLowerCase().includes(search.toLowerCase());
    return matchesCat && matchesQuery;
  });

  return (
    <div className="space-y-6">
      {/* Sub-navigation + Primary Add Action */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center gap-1 p-1 bg-white border border-[#E6D8C6] rounded-lg">
          <button
            type="button"
            onClick={() => setSubTab('items')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              subTab === 'items'
                ? 'bg-[#1C120C] text-[#FAF5EE]'
                : 'text-[#594132] hover:text-[#1C120C]'
            }`}
          >
            Food Items ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('categories')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
              subTab === 'categories'
                ? 'bg-[#1C120C] text-[#FAF5EE]'
                : 'text-[#594132] hover:text-[#1C120C]'
            }`}
          >
            Categories ({categories.length})
          </button>
        </div>

        {subTab === 'items' && (
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] rounded-lg transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Food Item</span>
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 bg-[#FFF5F5] border border-[#9B2226]/35 rounded-xl flex items-start gap-2.5 text-sm text-[#9B2226]"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* FOOD ITEMS MANAGER */}
      {subTab === 'items' && (
        <>
          {showItemForm && (
            <form
              onSubmit={handleSaveItem}
              className="bg-white border border-[#D45719]/50 rounded-xl p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#E6D8C6]">
                <h3 className="font-display text-lg font-semibold text-[#1C120C]">
                  {editingItem ? `Edit "${editingItem.name}"` : 'Add New Menu Item'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowItemForm(false)}
                  className="p-1.5 text-[#594132] hover:text-[#1C120C] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
                    Dish Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Paneer Tikka Burger"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
                      Price (₹) *
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      max={50000}
                      value={priceInr}
                      onChange={(e) => setPriceInr(e.target.value)}
                      placeholder="180"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
                      Category *
                    </label>
                    <select
                      required
                      value={categoryId}
                      onChange={(e) => setCategoryId(Number(e.target.value))}
                      className="w-full px-3 py-2.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
                      Dietary
                    </label>
                    <select
                      value={dietary}
                      onChange={(e) => setDietary(e.target.value as DietaryType)}
                      className="w-full px-3 py-2.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
                    >
                      <option value="Veg">Veg</option>
                      <option value="Non-Veg">Non-Veg</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
                      Prep Time
                    </label>
                    <input
                      type="text"
                      value={prepTime}
                      onChange={(e) => setPrepTime(e.target.value)}
                      placeholder="15 mins"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
                    Highlight Note (Optional)
                  </label>
                  <input
                    type="text"
                    value={highlightNote}
                    onChange={(e) => setHighlightNote(e.target.value)}
                    placeholder="e.g. Chef Signature, Best Seller"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
                  Description *
                </label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe ingredients, spices, and serving style..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg resize-none"
                />
              </div>

              {/* Food Image Upload + Preset Picker */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start bg-[#FAF5EE] border border-[#E6D8C6] rounded-xl p-4">
                <div className="md:col-span-4 aspect-[4/3] rounded-lg overflow-hidden bg-[#2B1C14]">
                  <ResilientImage
                    src={imageUrl}
                    alt={name || 'Food item preview'}
                    className="w-full h-full object-cover"
                    fallbackLabel="Dish Preview"
                  />
                </div>
                <div className="md:col-span-8 space-y-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#FAF5EE] bg-[#1C120C] hover:bg-[#2B1C14] rounded-lg cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingImage ? 'Uploading...' : 'Upload New Photo'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handleImageFile}
                        disabled={uploadingImage}
                        className="sr-only"
                      />
                    </label>
                    <span className="text-[11px] text-[#594132]">
                      JPG, PNG, or WebP · Max 5 MB
                    </span>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#594132] mb-1">
                      Or paste image URL / pick a SAAM CAFE photo
                    </label>
                    <input
                      type="text"
                      required
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-[#E6D8C6] rounded-lg font-mono"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {PRESET_IMAGES.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setImageUrl(preset.url)}
                          className="px-2.5 py-1 text-[11px] font-medium bg-white border border-[#E6D8C6] hover:border-[#D45719] rounded-md cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 text-xs font-semibold text-[#1C120C]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    className="accent-[#D45719]"
                  />
                  <span>Available for Ordering</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPopular}
                    onChange={(e) => setIsPopular(e.target.checked)}
                    className="accent-[#D45719]"
                  />
                  <span>Feature in Popular Dishes</span>
                </label>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={savingItem || uploadingImage}
                  className="px-5 py-2.5 text-xs font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {savingItem
                    ? 'Saving...'
                    : editingItem
                      ? 'Save Changes'
                      : 'Create Dish'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowItemForm(false)}
                  className="px-4 py-2.5 text-xs font-semibold text-[#1C120C] bg-[#F3EADF] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Search & Category Filter */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#594132] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes by name or description..."
                className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E6D8C6] rounded-lg"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) =>
                setCatFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
              }
              className="px-3.5 py-2.5 text-sm bg-white border border-[#E6D8C6] rounded-lg"
            >
              <option value="all">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Items Table / Mobile Cards */}
          {loading ? (
            <div className="h-48 bg-white border border-[#E6D8C6] rounded-xl animate-pulse" />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white border border-[#E6D8C6] rounded-xl p-4 flex gap-4 items-start"
                >
                  <div className="w-20 h-20 rounded-lg overflow-hidden bg-[#2B1C14] shrink-0">
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.imageAlt}
                      className="w-full h-full object-cover"
                      fallbackLabel={item.name}
                    />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-medium text-[#594132]">
                          {item.categoryLabel} · {item.dietary}
                          {item.isPopular ? ' · Popular' : ''}
                        </p>
                        <h4 className="font-display text-base font-semibold text-[#1C120C] leading-snug">
                          {item.name}
                        </h4>
                      </div>
                      <span className="font-sans text-sm font-bold text-[#D45719] tabular-nums shrink-0">
                        ₹{item.priceInr}
                      </span>
                    </div>

                    <p className="mt-1 text-xs text-[#594132] line-clamp-2">
                      {item.description}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleStock(item)}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-md border cursor-pointer ${
                          item.isAvailable
                            ? 'bg-[#EEF7F2] text-[#2D6A4F] border-[#2D6A4F]/30'
                            : 'bg-[#FFF5F5] text-[#9B2226] border-[#9B2226]/30'
                        }`}
                      >
                        {item.isAvailable ? 'Available' : 'Out of Stock'}
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditForm(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1C120C] bg-[#F3EADF] hover:bg-[#E6D8C6] rounded-md cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        <span>Edit</span>
                      </button>

                      {deleteConfirmId === item.id ? (
                        <span className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[#9B2226] rounded-md cursor-pointer"
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(null)}
                            className="px-2 py-1 text-[11px] text-[#594132] cursor-pointer"
                          >
                            Cancel
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(item.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#9B2226] hover:bg-[#FFF5F5] rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* CATEGORIES MANAGER */}
      {subTab === 'categories' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCreateCategory}
            className="bg-white border border-[#E6D8C6] rounded-xl p-5 flex flex-col sm:flex-row gap-3 items-end"
          >
            <div className="flex-1 w-full">
              <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
                New Category Name
              </label>
              <input
                type="text"
                required
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="e.g. Cold Coffee & Shakes"
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
              />
            </div>
            <div className="w-full sm:w-28">
              <label className="block text-xs font-semibold text-[#1C120C] mb-1.5">
                Sort Order
              </label>
              <input
                type="number"
                value={newCatSort}
                onChange={(e) => setNewCatSort(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add Category</span>
            </button>
          </form>

          <div className="bg-white border border-[#E6D8C6] rounded-xl divide-y divide-[#E6D8C6]">
            {categories.map((cat) => {
              const countInCat = items.filter((i) => i.categoryId === cat.id).length;
              const isEditing = editingCatId === cat.id;

              return (
                <div
                  key={cat.id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  {isEditing ? (
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={editingCatName}
                        onChange={(e) => setEditingCatName(e.target.value)}
                        className="px-3 py-1.5 text-sm bg-[#FAF5EE] border border-[#D45719] rounded-lg flex-1 max-w-xs"
                      />
                      <button
                        type="button"
                        onClick={() => handleRenameCategory(cat.id)}
                        className="p-2 bg-[#2D6A4F] text-white rounded-lg cursor-pointer"
                        aria-label="Save category name"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCatId(null)}
                        className="p-2 bg-[#F3EADF] text-[#1C120C] rounded-lg cursor-pointer"
                        aria-label="Cancel rename"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <p className="font-display text-base font-semibold text-[#1C120C]">
                        {cat.name}
                      </p>
                      <p className="text-xs text-[#594132] tabular-nums">
                        {countInCat} {countInCat === 1 ? 'dish' : 'dishes'} · Order #{cat.sortOrder}
                      </p>
                    </div>
                  )}

                  {!isEditing && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditingCatName(cat.name);
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-[#1C120C] bg-[#F3EADF] hover:bg-[#E6D8C6] rounded-lg cursor-pointer"
                      >
                        Rename
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#9B2226] hover:bg-[#FFF5F5] rounded-lg cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
