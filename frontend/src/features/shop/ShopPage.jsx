import React, { useState, useEffect } from 'react';
import {
  ShoppingBag,
  Search,
  Filter,
  ArrowUpDown,
  Loader2,
  Truck,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../../services/api';
import { ProductCard } from './ProductCard';
import { useCart } from '../../context/CartContext';

export function ShopPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAudience, setSelectedAudience] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState('featured');

  // Shared Cart Context
  const {
    cart,
    addToCart,
    setIsCartOpen,
    totalCartCount,
    totalCartValue,
  } = useCart();

  // Fetch Products
  const fetchProducts = async () => {
    setLoading(true);
    try {
      const res = await api.getShopProducts({
        category: selectedCategory,
        audience: selectedAudience,
        q: searchQuery,
        sort: sortBy,
      });
      if (res?.products) {
        setProducts(res.products);
      }
    } catch (err) {
      console.error('Error fetching shop products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchProducts();
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery, selectedAudience, selectedCategory, sortBy]);

  const categories = [
    'All',
    'Fertilizers & Soil',
    'Gardening Tools',
    'Farm Tools',
    'Seeds & Pots',
  ];

  const audiences = [
    { id: 'All', label: 'All Supplies' },
    { id: 'Farmer', label: 'Field Farmers' },
    { id: 'Home Gardener', label: 'Home Gardeners' },
  ];

  return (
    <div className="space-y-8">
      {/* Editorial Page Header */}
      <div className="border-b border-borderline pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-widest text-forest mb-2">
            <ShoppingBag className="w-4 h-4 text-forest" />
            <span>Agronomic Marketplace &bull; Certified Indian Supplies</span>
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-main tracking-tight">
            Agricultural <span className="text-[#14533C] dark:text-[#D4F077]">Supplies</span> &amp; Equipment
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-charcoal-muted max-w-2xl leading-relaxed">
            Essential bio-fertilizers, high-carbon forged tools, drip irrigation kits, and certified seeds
            curated for Indian farming plots and residential terraces.
          </p>
        </div>

        {/* Floating Cart Pill Button */}
        <button
          type="button"
          onClick={() => setIsCartOpen(true)}
          className="inline-flex items-center space-x-2 px-6 py-3 rounded-full bg-forest hover:bg-forest-dark text-white text-xs font-semibold transition-all shadow-eco self-start md:self-auto shrink-0"
        >
          <ShoppingBag className="w-4 h-4 text-limeaccent" />
          <span>Cart ({totalCartCount})</span>
          {totalCartValue > 0 && (
            <span className="pl-2 border-l border-white/30 font-mono text-limeaccent">
              ₹{totalCartValue}
            </span>
          )}
        </button>
      </div>

      {/* Trust & Guarantee Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs bg-surface rounded-2xl border border-borderline p-5 shadow-eco">
        <div className="flex items-center space-x-2.5 text-charcoal-muted">
          <Truck className="w-4 h-4 text-forest shrink-0" />
          <span>Free delivery on orders above ₹499 across all Indian PIN codes</span>
        </div>
        <div className="flex items-center space-x-2.5 text-charcoal-muted">
          <ShieldCheck className="w-4 h-4 text-forest shrink-0" />
          <span>Cash on Delivery &amp; UPI supported</span>
        </div>
        <div className="flex items-center space-x-2.5 text-charcoal-muted">
          <CheckCircle2 className="w-4 h-4 text-forest shrink-0" />
          <span>100% genuine ICAR-standard agricultural grades</span>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="bg-surface rounded-2xl border border-borderline p-5 space-y-4 shadow-eco">
        {/* Top Control Line: Search & Audience */}
        <div className="flex flex-col md:flex-row gap-3.5 items-center justify-between">
          {/* Audience Filter Pills */}
          <div className="inline-flex rounded-full border border-borderline bg-surface-alt/80 p-1 text-xs font-semibold w-full md:w-auto shadow-inner">
            {audiences.map((aud) => (
              <button
                key={aud.id}
                type="button"
                onClick={() => setSelectedAudience(aud.id)}
                className={`flex-1 md:flex-initial px-5 py-2 rounded-full transition-all ${
                  selectedAudience === aud.id
                    ? 'bg-forest text-white shadow-xs'
                    : 'text-charcoal-muted hover:text-main'
                }`}
              >
                {aud.label}
              </button>
            ))}
          </div>

          {/* Search Box & Sort */}
          <div className="flex items-center space-x-2.5 w-full md:w-auto">
            <div className="relative flex-1 md:w-64">
              <Search className="w-3.5 h-3.5 text-charcoal-muted absolute left-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search neem, tools, seeds..."
                className="w-full text-xs pl-9 pr-3.5 py-2 rounded-full border border-borderline bg-surface-alt text-main placeholder:text-charcoal-muted focus:outline-none focus:border-forest"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="text-xs px-3.5 py-2 rounded-full border border-borderline bg-surface-alt text-main focus:outline-none focus:border-forest font-semibold"
            >
              <option value="featured">Featured First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="rating">Top Rated</option>
            </select>
          </div>
        </div>

        {/* Bottom Category Filter Pills */}
        <div className="flex flex-wrap gap-2 pt-3 border-t border-borderline">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedCategory === cat
                  ? 'bg-limeaccent text-forest border border-limeaccent shadow-xs'
                  : 'bg-surface-alt text-charcoal-muted hover:text-main border border-borderline'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Product Catalog Grid */}
      {loading ? (
        <div className="bg-surface rounded-2xl border border-borderline p-20 text-center flex flex-col items-center justify-center space-y-3 shadow-eco">
          <Loader2 className="w-7 h-7 animate-spin text-forest" />
          <p className="text-xs text-charcoal-muted">Retrieving verified agricultural inventory...</p>
        </div>
      ) : products.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-borderline p-14 text-center space-y-3 shadow-eco">
          <p className="text-base font-bold text-main">No supplies found matching your criteria</p>
          <p className="text-xs text-charcoal-muted">
            Try adjusting your search terms or clearing the category filter.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {products.map((product) => {
            const cartItemsForProduct = cart.filter((item) => item.product.id === product.id);
            const countInCart = cartItemsForProduct.reduce((sum, item) => sum + item.quantity, 0);

            return (
              <ProductCard
                key={product.id}
                product={product}
                onAddToCart={addToCart}
                cartItemCount={countInCart}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
