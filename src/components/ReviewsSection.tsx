import { useState } from 'react';
import { motion } from 'motion/react';
import { Star, Send, CheckCircle2 } from 'lucide-react';
import type { CustomerReview } from '../types/restaurant';
import { apiRequest } from '../lib/api';

interface ReviewsSectionProps {
  reviews: CustomerReview[];
  onReviewAdded: (review: CustomerReview) => void;
}

export function ReviewsSection({ reviews, onReviewAdded }: ReviewsSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [dishOrdered, setDishOrdered] = useState('');
  const [rating, setRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '5.0';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ review: CustomerReview }>('/api/public/reviews', {
        method: 'POST',
        body: {
          customerName,
          dishOrdered,
          rating,
          quote,
        },
      });
      onReviewAdded(res.review);
      setCustomerName('');
      setDishOrdered('');
      setRating(5);
      setQuote('');
      setSubmitted(true);
      setShowForm(false);
    } catch (err: any) {
      setError(err.message || 'Could not submit your review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="reviews"
      className="bg-[#F3EADF] text-[#1C120C] py-20 sm:py-28 border-y border-[#E6D8C6]"
    >
      <div className="max-w-7xl mx-auto px-5 sm:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 sm:mb-14">
          <div className="max-w-xl">
            <p className="text-sm font-semibold text-[#D45719] tracking-wide mb-3">
              Guest Stories · <span className="tabular-nums">{avgRating} / 5.0</span> ({reviews.length} reviews)
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-[#1C120C]"
              style={{ textWrap: 'balance' }}
            >
              Loved Across Dehradun&apos;s Evenings
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowForm((prev) => !prev);
              setSubmitted(false);
            }}
            className="self-start md:self-auto px-5 py-2.5 text-sm font-semibold text-[#1C120C] bg-[#FAF5EE] hover:bg-[#1C120C] hover:text-[#FAF5EE] border border-[#D4C0A7] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {showForm ? 'Close Review Form' : 'Write a Review'}
          </button>
        </div>

        {submitted && (
          <div className="mb-8 bg-[#FAF5EE] border border-[#2D6A4F]/40 rounded-xl p-4 flex items-center gap-3 text-sm text-[#1C120C]">
            <CheckCircle2 className="w-5 h-5 text-[#2D6A4F] shrink-0" aria-hidden="true" />
            <span>Thank you for rating SAAM CAFE! Your review is now live below.</span>
          </div>
        )}

        {/* Inline Customer Review Submission Form */}
        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="mb-10 bg-[#FAF5EE] border border-[#E6D8C6] rounded-xl p-6 sm:p-8 max-w-2xl"
          >
            <h3 className="font-display text-xl font-semibold text-[#1C120C]">
              Share Your Table Experience
            </h3>

            {error && (
              <p className="mt-3 text-sm text-[#9B2226] font-medium" role="alert">
                {error}
              </p>
            )}

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="review-name"
                  className="block text-xs font-semibold text-[#2B1C14] mb-1.5"
                >
                  Your Name
                </label>
                <input
                  id="review-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Priya Negi"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6D8C6] rounded-lg focus:outline-none focus:border-[#D45719]"
                />
              </div>

              <div>
                <label
                  htmlFor="review-dish"
                  className="block text-xs font-semibold text-[#2B1C14] mb-1.5"
                >
                  Dish Ordered
                </label>
                <input
                  id="review-dish"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={dishOrdered}
                  onChange={(e) => setDishOrdered(e.target.value)}
                  placeholder="e.g. Kulhad Masala Chai & Pizza"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6D8C6] rounded-lg focus:outline-none focus:border-[#D45719]"
                />
              </div>
            </div>

            <div className="mt-4">
              <span className="block text-xs font-semibold text-[#2B1C14] mb-1.5">
                Rating
              </span>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setRating(star)}
                    aria-label={`Rate ${star} out of 5 stars`}
                    className="p-1.5 rounded-md hover:bg-[#F3EADF] cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= rating
                          ? 'fill-[#D45719] text-[#D45719]'
                          : 'text-[#D4C0A7]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4">
              <label
                htmlFor="review-quote"
                className="block text-xs font-semibold text-[#2B1C14] mb-1.5"
              >
                Your Review
              </label>
              <textarea
                id="review-quote"
                required
                minLength={10}
                maxLength={500}
                rows={3}
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                placeholder="Tell us what you enjoyed about the food, chai, or ambiance..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E6D8C6] rounded-lg resize-none focus:outline-none focus:border-[#D45719]"
              />
            </div>

            <div className="mt-5 flex items-center gap-3">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[#FAF5EE] bg-[#D45719] hover:bg-[#B3430D] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{submitting ? 'Submitting...' : 'Post Review'}</span>
              </button>
            </div>
          </form>
        )}

        {/* 3-Column Editorial Testimonial Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {reviews.map((review, idx) => (
            <motion.figure
              key={review.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{
                duration: 0.45,
                delay: idx * 0.07,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="flex flex-col justify-between bg-[#FAF5EE] border border-[#E6D8C6] rounded-xl p-6 sm:p-7"
            >
              <div>
                <div
                  className="flex items-center gap-1 text-[#D45719]"
                  aria-label={`${review.rating} out of 5 stars`}
                >
                  {Array.from({ length: review.rating }).map((_, starIdx) => (
                    <Star
                      key={starIdx}
                      className="w-4 h-4 fill-[#D45719] text-[#D45719]"
                      aria-hidden="true"
                    />
                  ))}
                </div>

                <blockquote className="mt-5 text-sm sm:text-base leading-relaxed text-[#2B1C14]">
                  &ldquo;{review.quote}&rdquo;
                </blockquote>
              </div>

              <figcaption className="mt-6 pt-5 border-t border-[#E6D8C6]">
                <p className="font-display text-base font-semibold text-[#1C120C]">
                  {review.customerName}
                </p>
                <p className="mt-0.5 text-xs text-[#594132]">{review.context}</p>
                <p className="mt-2 text-xs font-medium text-[#D45719]">
                  Ordered: {review.dishOrdered}
                </p>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </div>
    </section>
  );
}
