import React from 'react';
import { Star } from 'lucide-react';

export function StarRating({
  rating,
  count,
  size = 'sm',
}: {
  rating: number;
  count?: number;
  size?: 'sm' | 'md';
}) {
  const iconSize = size === 'md' ? 'h-4 w-4' : 'h-3.5 w-3.5';
  const rounded = Math.round(rating);

  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="flex items-center gap-0.5" aria-label={`Note ${rating} sur 5`}>
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            strokeWidth={1.5}
            className={`${iconSize} ${
              star <= rounded ? 'fill-caramel text-caramel' : 'fill-border/40 text-border'
            }`}
          />
        ))}
      </div>
      {typeof count === 'number' && (
        <span className="text-xs text-brown/75">({count} avis)</span>
      )}
    </div>
  );
}
