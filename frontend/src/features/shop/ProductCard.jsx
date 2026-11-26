import React, { useState } from 'react';
import { ShoppingCart, Star, Check, Package } from 'lucide-react';

export function ProductCard({ product, onAddToCart, cartItemCount = 0 }) {
  const variants = product.variants || [];
  const [selectedVariantIndex, setSelectedVariantIndex] = useState(0);
  const [addedRecently, setAddedRecently] = useState(false);
  const [imageError, setImageError] = useState(false);

  const currentVariant = variants[selectedVariantIndex] || variants[0] || {
    label: 'Standard',
    price_inr: 0,
    mrp_inr: 0,
    stock: 0,
  };

  const discountPercent =
    currentVariant.mrp_inr > currentVariant.price_inr
      ? Math.round(
          ((currentVariant.mrp_inr - currentVariant.price_inr) / currentVariant.mrp_inr) * 100
        )
      : 0;

  const handleAdd = () => {
    onAddToCart(product, currentVariant);
    setAddedRecently(true);
    setTimeout(() => setAddedRecently(false), 1200);
  };

  return (
    <div className="bg-surface rounded-2xl border border-borderline overflow-hidden flex flex-col justify-between hover:border-forest/50 hover:shadow-eco-lg transition-all shadow-eco group">
      <div>
        {/* Product Image Frame */}
        <div className="relative aspect-[4/3] w-full bg-surface-alt overflow-hidden border-b border-borderline flex items-center justify-center">
          {!imageError ? (
            <img
              src={product.image_url}
              alt={product.name}
              onError={() => setImageError(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              loading="lazy"
            />
          ) : (
            <div className="flex flex-col items-center justify-center text-charcoal-muted p-6 space-y-2">
              <Package className="w-10 h-10 stroke-[1.5] text-forest" />
              <span className="text-[10px] font-mono tracking-wider uppercase text-charcoal-muted">
                {product.category}
              </span>
            </div>
          )}

          {/* Audience & Category Badges */}
          <div className="absolute top-3 left-3 flex items-center space-x-1.5">
            <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wide bg-surface/95 dark:bg-surface/90 backdrop-blur-xs text-main border border-borderline shadow-xs">
              {product.audience === 'Both' ? 'Farm & Home' : product.audience}
            </span>
            <span className="px-3 py-1 rounded-full text-[10px] font-mono font-bold tracking-wide bg-forest text-limeaccent">
              {product.category}
            </span>
          </div>

          {/* Rating */}
          <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-surface/95 dark:bg-surface/90 backdrop-blur-xs border border-borderline text-[11px] font-bold flex items-center space-x-1 text-main shadow-xs">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            <span className="font-mono">{product.rating}</span>
          </div>
        </div>

        {/* Content Details */}
        <div className="p-5 space-y-3.5">
          <div>
            <h3 className="font-display text-base font-bold text-main leading-snug">
              {product.name}
            </h3>
            <p className="text-xs text-charcoal-muted mt-1 leading-relaxed line-clamp-2">
              {product.short_description}
            </p>
          </div>

          {/* Variant Selector */}
          {variants.length > 1 && (
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-semibold text-charcoal-muted uppercase tracking-wider block">
                Option / Pack
              </span>
              <div className="flex flex-wrap gap-1.5">
                {variants.map((v, idx) => {
                  const isSelected = idx === selectedVariantIndex;
                  return (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setSelectedVariantIndex(idx)}
                      className={`text-[11px] px-3 py-1 rounded-full border transition-all ${
                        isSelected
                          ? 'border-forest bg-forest text-white font-bold shadow-xs'
                          : 'border-borderline bg-surface-alt text-main hover:bg-surface'
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Pricing Row */}
          <div className="pt-2 border-t border-borderline flex items-baseline justify-between">
            <div className="flex items-baseline space-x-2">
              <span className="font-mono text-xl font-extrabold text-main">
                ₹{currentVariant.price_inr}
              </span>
              {currentVariant.mrp_inr > currentVariant.price_inr && (
                <span className="font-mono text-xs text-charcoal-muted line-through">
                  ₹{currentVariant.mrp_inr}
                </span>
              )}
            </div>

            {discountPercent > 0 && (
              <span className="text-[10px] font-mono font-bold text-forest bg-limeaccent px-2 py-0.5 rounded-full border border-limeaccent">
                Save {discountPercent}%
              </span>
            )}
          </div>

          {/* Agronomic Usage Tip */}
          <div className="text-[11px] text-charcoal-muted bg-surface-alt p-3 rounded-xl border border-borderline leading-relaxed">
            <strong className="text-forest font-bold">Agronomic Tip: </strong>
            {product.usage_tip}
          </div>
        </div>
      </div>

      {/* Card Action Footer */}
      <div className="p-5 pt-0">
        <button
          type="button"
          onClick={handleAdd}
          className={`w-full py-3 px-4 rounded-full text-xs font-semibold uppercase tracking-wider transition-all flex items-center justify-center space-x-2 shadow-xs ${
            addedRecently
              ? 'bg-limeaccent text-forest border border-limeaccent font-bold'
              : 'bg-forest hover:bg-forest-dark text-white'
          }`}
        >
          {addedRecently ? (
            <>
              <Check className="w-4 h-4 text-forest" />
              <span>Added to Cart</span>
            </>
          ) : (
            <>
              <ShoppingCart className="w-4 h-4" />
              <span>
                {cartItemCount > 0 ? `Add More (${cartItemCount})` : 'Add to Cart'}
              </span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
