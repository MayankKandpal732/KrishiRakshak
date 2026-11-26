import React, { useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  Truck,
  CheckCircle2,
  Loader2,
  ArrowRight,
  ShoppingBag,
} from 'lucide-react';
import { api } from '../../services/api';

export function CartDrawer({
  isOpen,
  onClose,
  cart,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
}) {
  const [checkingOut, setCheckingOut] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  // Checkout Form State
  const [formData, setFormData] = useState({
    customer_name: '',
    customer_phone: '',
    customer_email: '',
    delivery_address: '',
    city_district: '',
    state: 'Uttar Pradesh',
    pin_code: '',
    delivery_mode: 'Standard Rural/Urban Delivery',
  });
  const [formError, setFormError] = useState('');

  if (!isOpen) return null;

  const subtotal = cart.reduce((sum, item) => sum + item.variant.price_inr * item.quantity, 0);
  const freeDeliveryThreshold = 499;
  const isFreeDelivery = subtotal >= freeDeliveryThreshold;
  const deliveryFee = isFreeDelivery || subtotal === 0 ? 0 : 49;
  const grandTotal = subtotal + deliveryFee;

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.customer_name.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!/^\d{10}$/.test(formData.customer_phone.replace(/\D/g, ''))) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!formData.delivery_address.trim()) {
      setFormError('Please provide your complete village/street address.');
      return;
    }
    if (!formData.city_district.trim()) {
      setFormError('Please provide your town or district.');
      return;
    }
    if (!/^\d{6}$/.test(formData.pin_code.trim())) {
      setFormError('Please enter a valid 6-digit postal PIN code.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        customer_name: formData.customer_name.trim(),
        customer_phone: formData.customer_phone.trim(),
        customer_email: formData.customer_email.trim(),
        delivery_address: formData.delivery_address.trim(),
        city_district: formData.city_district.trim(),
        state: formData.state.trim(),
        pin_code: formData.pin_code.trim(),
        delivery_mode: formData.delivery_mode,
        items: cart.map((item) => ({
          product_id: item.product.id,
          variant_label: item.variant.label,
          quantity: item.quantity,
        })),
      };

      const res = await api.createShopOrder(payload);
      if (res?.status === 'success') {
        setConfirmedOrder(res);
        onClearCart();
      }
    } catch (err) {
      setFormError(err.message || 'Failed to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setConfirmedOrder(null);
    setCheckingOut(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-black/60 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-md bg-surface h-full shadow-field-lg flex flex-col justify-between border-l border-borderline animate-in slide-in-from-right duration-300">
        
        {/* Drawer Header */}
        <div className="p-4 sm:p-5 border-b border-borderline flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShoppingBag className="w-4 h-4 text-forest" />
            <h2 className="font-display text-base font-bold text-main">
              {confirmedOrder ? 'Order Confirmed' : checkingOut ? 'Delivery Checkout' : 'Agricultural Supplies Cart'}
            </h2>
          </div>
          <button
            type="button"
            onClick={confirmedOrder ? handleReset : onClose}
            className="p-1 rounded-lg text-charcoal-muted hover:text-main hover:bg-surface-alt transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {confirmedOrder ? (
            /* Order Confirmation View */
            <div className="space-y-4 text-center py-4">
              <div className="w-12 h-12 rounded-lg bg-forest/10 border border-forest/30 text-forest mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6 text-forest" />
              </div>

              <div>
                <span className="text-[10px] font-mono uppercase tracking-widest text-forest font-semibold">
                  Payment on Delivery (COD)
                </span>
                <h3 className="font-display text-lg font-bold text-main mt-1">
                  Order Successfully Placed
                </h3>
                <p className="text-xs text-charcoal-muted mt-1 font-mono">
                  Receipt Ref: <span className="font-bold text-main">{confirmedOrder.order_id}</span>
                </p>
              </div>

              <div className="bg-surface-alt p-4 rounded-lg border border-borderline text-left text-xs space-y-2">
                <div className="flex justify-between border-b border-borderline pb-2">
                  <span className="text-charcoal-muted">Items Ordered:</span>
                  <span className="font-mono font-medium text-main">{confirmedOrder.summary.item_count} items</span>
                </div>
                <div className="flex justify-between border-b border-borderline pb-2">
                  <span className="text-charcoal-muted">Order Total:</span>
                  <span className="font-mono font-bold text-forest">₹{confirmedOrder.summary.total_inr}</span>
                </div>
                <div className="flex justify-between border-b border-borderline pb-2">
                  <span className="text-charcoal-muted">Payment Mode:</span>
                  <span className="text-main font-medium">{confirmedOrder.summary.payment_method}</span>
                </div>
                <div className="pt-1">
                  <span className="text-charcoal-muted block text-[11px]">Delivering to:</span>
                  <p className="text-main font-medium text-xs mt-0.5">{confirmedOrder.summary.delivery_address}</p>
                </div>
              </div>

              <p className="text-[11px] text-charcoal-muted leading-relaxed">
                Our farm logistics partner will verify shipment via SMS. Delivery estimated within 3 to 5 business days.
              </p>
            </div>
          ) : checkingOut ? (
            /* Checkout Form View */
            <form id="checkout-form" onSubmit={handlePlaceOrder} className="space-y-3.5">
              {formError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-400">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-mono font-semibold text-charcoal-muted uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  name="customer_name"
                  value={formData.customer_name}
                  onChange={handleInputChange}
                  placeholder="e.g. Ramesh Chandra Verma"
                  required
                  className="w-full text-xs rounded-lg border border-borderline bg-surface-alt text-main px-3 py-2 focus:outline-none focus:border-forest"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold text-charcoal-muted uppercase tracking-wider mb-1">
                  Mobile Number (10 Digits) *
                </label>
                <input
                  type="tel"
                  name="customer_phone"
                  value={formData.customer_phone}
                  onChange={handleInputChange}
                  placeholder="e.g. 9876543210"
                  required
                  className="w-full text-xs rounded-lg border border-borderline bg-surface-alt text-main px-3 py-2 focus:outline-none focus:border-forest font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold text-charcoal-muted uppercase tracking-wider mb-1">
                  Village / Street Address *
                </label>
                <textarea
                  name="delivery_address"
                  rows={2}
                  value={formData.delivery_address}
                  onChange={handleInputChange}
                  placeholder="House/Plot no., Village, Post Office or Landmark"
                  required
                  className="w-full text-xs rounded-lg border border-borderline bg-surface-alt text-main px-3 py-2 focus:outline-none focus:border-forest resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono font-semibold text-charcoal-muted uppercase tracking-wider mb-1">
                    District / City *
                  </label>
                  <input
                    type="text"
                    name="city_district"
                    value={formData.city_district}
                    onChange={handleInputChange}
                    placeholder="e.g. Varanasi"
                    required
                    className="w-full text-xs rounded-lg border border-borderline bg-surface-alt text-main px-3 py-2 focus:outline-none focus:border-forest"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-mono font-semibold text-charcoal-muted uppercase tracking-wider mb-1">
                    PIN Code *
                  </label>
                  <input
                    type="text"
                    name="pin_code"
                    maxLength={6}
                    value={formData.pin_code}
                    onChange={handleInputChange}
                    placeholder="e.g. 221001"
                    required
                    className="w-full text-xs rounded-lg border border-borderline bg-surface-alt text-main px-3 py-2 focus:outline-none focus:border-forest font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold text-charcoal-muted uppercase tracking-wider mb-1">
                  State *
                </label>
                <input
                  type="text"
                  name="state"
                  value={formData.state}
                  onChange={handleInputChange}
                  placeholder="e.g. Uttar Pradesh"
                  required
                  className="w-full text-xs rounded-lg border border-borderline bg-surface-alt text-main px-3 py-2 focus:outline-none focus:border-forest"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold text-charcoal-muted uppercase tracking-wider mb-1">
                  Delivery Mode
                </label>
                <select
                  name="delivery_mode"
                  value={formData.delivery_mode}
                  onChange={handleInputChange}
                  className="w-full text-xs rounded-lg border border-borderline bg-surface-alt text-main px-3 py-2 focus:outline-none focus:border-forest"
                >
                  <option value="Standard Rural/Urban Delivery">Standard Postal / Rural Delivery</option>
                  <option value="Farm Direct Express">Farm Direct Express (Priority Dispatch)</option>
                </select>
              </div>
            </form>
          ) : cart.length === 0 ? (
            /* Empty Cart View */
            <div className="text-center py-12 space-y-3">
              <ShoppingBag className="w-8 h-8 text-charcoal-muted mx-auto" />
              <p className="text-sm font-semibold text-main">Your cart is empty</p>
              <p className="text-xs text-charcoal-muted max-w-xs mx-auto">
                Explore our catalog of organic fertilizers, nursery grow bags, and hand tools.
              </p>
            </div>
          ) : (
            /* Items List View */
            <div className="space-y-3.5">
              {/* Free delivery bar */}
              <div className="p-3 rounded-lg bg-surface-alt border border-borderline text-xs">
                {isFreeDelivery ? (
                  <div className="flex items-center space-x-2 text-forest font-semibold">
                    <Truck className="w-4 h-4 text-forest shrink-0" />
                    <span>Eligible for Free Agricultural Delivery!</span>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-main">
                      <span>Add ₹{freeDeliveryThreshold - subtotal} more for Free Delivery</span>
                      <span className="font-mono text-charcoal-muted">₹{subtotal} / ₹{freeDeliveryThreshold}</span>
                    </div>
                    <div className="w-full bg-surface h-1.5 rounded-full overflow-hidden border border-borderline">
                      <div
                        className="bg-forest h-full rounded-full transition-all"
                        style={{ width: `${Math.min(100, (subtotal / freeDeliveryThreshold) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Cart Items */}
              <div className="divide-y divide-borderline">
                {cart.map((item) => (
                  <div key={`${item.product.id}-${item.variant.label}`} className="py-3 flex space-x-3 items-center">
                    <img
                      src={item.product.image_url}
                      alt={item.product.name}
                      className="w-14 h-14 object-cover rounded-lg border border-borderline shrink-0 bg-surface-alt"
                    />

                    <div className="flex-1 min-w-0">
                      <h4 className="font-display text-xs font-bold text-main truncate">
                        {item.product.name}
                      </h4>
                      <p className="text-[11px] font-mono text-charcoal-muted">
                        {item.variant.label} &bull; ₹{item.variant.price_inr}
                      </p>

                      <div className="flex items-center space-x-2 mt-1.5">
                        <div className="inline-flex items-center border border-borderline rounded-md bg-surface-alt">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.product.id, item.variant.label, item.quantity - 1)}
                            className="p-1 hover:bg-surface text-charcoal-muted hover:text-main transition-colors"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 font-mono text-xs text-main font-bold">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.product.id, item.variant.label, item.quantity + 1)}
                            className="p-1 hover:bg-surface text-charcoal-muted hover:text-main transition-colors"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.product.id, item.variant.label)}
                          className="text-charcoal-muted hover:text-terracotta p-1 transition-colors"
                          title="Remove item"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="font-mono text-xs font-bold text-main text-right">
                      ₹{item.variant.price_inr * item.quantity}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Drawer Footer / Checkout Action */}
        {cart.length > 0 && !confirmedOrder && (
          <div className="p-4 sm:p-5 border-t border-borderline bg-surface-alt/50 space-y-3">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-charcoal-muted">
                <span>Subtotal</span>
                <span className="font-mono text-main">₹{subtotal}</span>
              </div>
              <div className="flex justify-between text-charcoal-muted">
                <span>Delivery Charge</span>
                <span className="font-mono text-main">
                  {deliveryFee === 0 ? <strong className="text-forest uppercase text-[10px]">Free</strong> : `₹${deliveryFee}`}
                </span>
              </div>
              <div className="flex justify-between text-sm font-bold text-main pt-1.5 border-t border-borderline">
                <span>Total Amount</span>
                <span className="font-mono text-forest">₹{grandTotal}</span>
              </div>
            </div>

            {checkingOut ? (
              <div className="flex space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setCheckingOut(false)}
                  className="w-1/3 py-2.5 px-3 rounded-lg border border-borderline bg-surface text-main text-xs font-semibold hover:bg-surface-alt transition-colors"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-form"
                  disabled={submitting}
                  className="w-2/3 py-2.5 px-3 rounded-lg bg-forest hover:bg-forest-hover text-white text-xs font-semibold uppercase tracking-wide transition-colors flex items-center justify-center space-x-2 shadow-xs disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Confirming...</span>
                    </>
                  ) : (
                    <span>Confirm Order</span>
                  )}
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setCheckingOut(true)}
                className="w-full py-2.5 px-4 rounded-lg bg-forest hover:bg-forest-hover text-white text-xs font-semibold uppercase tracking-wide transition-all flex items-center justify-center space-x-2 shadow-xs"
              >
                <span>Proceed to Delivery Address</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {confirmedOrder && (
          <div className="p-4 sm:p-5 border-t border-borderline bg-surface-alt/50">
            <button
              type="button"
              onClick={handleReset}
              className="w-full py-2.5 px-4 rounded-lg bg-forest hover:bg-forest-hover text-white text-xs font-semibold transition-colors"
            >
              Continue Browsing Supplies
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
