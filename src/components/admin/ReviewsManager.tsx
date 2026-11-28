import { useState, useEffect, useCallback } from 'react';
import { Star, Trash2, Eye, EyeOff, Plus, AlertCircle } from 'lucide-react';
import type { CustomerReview } from '../../types/restaurant';
import { apiRequest } from '../../lib/api';

interface ReviewsManagerProps {
  onDataChanged: () => void;
}

export function ReviewsManager({ onDataChanged }: ReviewsManagerProps) {
  const [reviews, setReviews] = useState<CustomerReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  const [customerName, setCustomerName] = useState('');
  const [context, setContext] = useState('Dine-In Guest · Dehradun');
  const [dishOrdered, setDishOrdered] = useState('');
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [saving, setSaving] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<{ reviews: CustomerReview[] }>('/api/admin/reviews', {
        requireAuth: true,
      });
      setReviews(data.reviews);
    } catch (err: any) {
      setError(err.message || 'Failed to load reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const handleTogglePublish = async (review: CustomerReview) => {
    try {
      await apiRequest(`/api/admin/reviews/${review.id}`, {
        method: 'PATCH',
        requireAuth: true,
        body: { isPublished: !review.isPublished },
      });
      await loadReviews();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not update review.');
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await apiRequest(`/api/admin/reviews/${id}`, {
        method: 'DELETE',
        requireAuth: true,
      });
      await loadReviews();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Could not delete review.');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/api/admin/reviews', {
        method: 'POST',
        requireAuth: true,
        body: {
          customerName: customerName.trim(),
          context: context.trim() || 'Dine-In Guest · Dehradun',
          dishOrdered: dishOrdered.trim(),
          rating,
          quote: quote.trim(),
          isPublished: true,
        },
      });
      setCustomerName('');
      setDishOrdered('');
      setQuote('');
      setRating(5);
      setShowAdd(false);
      await loadReviews();
      onDataChanged();
    } catch (err: any) {
      setError(err.message || 'Failed to add review.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-lg font-semibold text-[#1C120C]">
            Customer Ratings &amp; Reviews ({reviews.length})
          </h3>
          <p className="text-xs text-[#594132]">
            Publish, hide, add, or remove guest testimonials displayed on the storefront.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAdd((p) => !p)}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] rounded-lg cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{showAdd ? 'Close Form' : 'Add Review'}</span>
        </button>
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

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="bg-white border border-[#E6D8C6] rounded-xl p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#1C120C] mb-1">
                Guest Name *
              </label>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C120C] mb-1">
                Context
              </label>
              <input
                type="text"
                value={context}
                onChange={(e) => setContext(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#1C120C] mb-1">
                Dish Ordered *
              </label>
              <input
                type="text"
                required
                value={dishOrdered}
                onChange={(e) => setDishOrdered(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-[#1C120C]">Rating:</span>
            {[1, 2, 3, 4, 5].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRating(r)}
                className="p-1 cursor-pointer"
                aria-label={`${r} stars`}
              >
                <Star
                  className={`w-4 h-4 ${
                    r <= rating ? 'fill-[#D45719] text-[#D45719]' : 'text-[#D4C0A7]'
                  }`}
                />
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#1C120C] mb-1">
              Review Quote *
            </label>
            <textarea
              required
              rows={2}
              value={quote}
              onChange={(e) => setQuote(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#FAF5EE] border border-[#E6D8C6] rounded-lg resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold text-[#FAF5EE] bg-[#1C120C] hover:bg-[#2B1C14] rounded-lg cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Review'}
          </button>
        </form>
      )}

      {loading ? (
        <div className="h-40 bg-white border border-[#E6D8C6] rounded-xl animate-pulse" />
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="bg-white border border-[#E6D8C6] rounded-xl p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="w-3.5 h-3.5 fill-[#D45719] text-[#D45719]"
                      />
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-[#1C120C]">
                    {rev.customerName}
                  </span>
                  <span className="text-xs text-[#594132]">· {rev.context}</span>
                </div>
                <p className="text-sm text-[#2B1C14]">&ldquo;{rev.quote}&rdquo;</p>
                <p className="text-xs text-[#D45719]">Dish: {rev.dishOrdered}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleTogglePublish(rev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer ${
                    rev.isPublished
                      ? 'bg-[#EEF7F2] text-[#2D6A4F] border-[#2D6A4F]/30'
                      : 'bg-[#FAF5EE] text-[#594132] border-[#E6D8C6]'
                  }`}
                >
                  {rev.isPublished ? (
                    <>
                      <Eye className="w-3.5 h-3.5" />
                      <span>Published</span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>Hidden</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(rev.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#9B2226] hover:bg-[#FFF5F5] rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
