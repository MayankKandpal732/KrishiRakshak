import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import {
  Sprout,
  Flower2,
  ShoppingBag,
  Landmark,
  Newspaper,
  Sun,
  Moon,
  Globe,
  Menu,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useCart } from '../../context/CartContext';
import { CartDrawer } from '../../features/shop/CartDrawer';
import { ChatWidget } from '../../features/chat/ChatWidget';
import { BrandLogo } from '../common/BrandLogo';

export const navConfig = [
  {
    id: 'recommend',
    translationKey: 'nav_crop_recommend',
    label: 'Crop Advisory',
    path: '/recommend',
    icon: Sprout,
  },
  {
    id: 'gardening',
    translationKey: 'nav_gardening',
    label: 'Home Gardening',
    path: '/gardening',
    icon: Flower2,
  },
  {
    id: 'shop',
    translationKey: 'nav_shop',
    label: 'Agri Supplies',
    path: '/shop',
    icon: ShoppingBag,
  },
  {
    id: 'schemes',
    translationKey: 'nav_schemes',
    label: 'MSP & Schemes',
    path: '/schemes',
    icon: Landmark,
  },
  {
    id: 'news',
    translationKey: 'nav_news',
    label: 'Agri News',
    path: '/news',
    icon: Newspaper,
  },
];

export function AppShell() {
  const [currentSeason, setCurrentSeason] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { language, setLanguage, languages, t } = useLanguage();
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    totalCartCount,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  useEffect(() => {
    api.getHealth()
      .then((data) => {
        if (data?.current_season) {
          setCurrentSeason(data.current_season);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-app text-main flex flex-col font-sans transition-colors duration-150">
      
      {/* ================= FIXED TOP ECOFARM COMMAND HEADER ================= */}
      <header className="sticky top-0 z-40 bg-surface/90 dark:bg-surface/85 backdrop-blur-md border-b border-borderline">
        <div className="max-w-7xl mx-auto h-16 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          
          {/* Brand Left */}
          <div className="flex items-center space-x-3 shrink-0">
            <Link to="/" className="group hover:opacity-95 transition-opacity">
              <BrandLogo size="md" subtitle="Precision Agronomy" />
            </Link>

            {currentSeason && (
              <span className="hidden xl:inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-surface-alt border border-borderline text-[11px] font-mono text-charcoal-muted">
                <span className="w-1.5 h-1.5 rounded-full bg-forest animate-pulse" />
                <span className="capitalize">{currentSeason} Season</span>
              </span>
            )}
          </div>

          {/* Centered Segmented Navigation Pills (Desktop) */}
          <nav className="hidden lg:flex items-center p-1 rounded-full bg-surface-alt/70 border border-borderline shadow-inner">
            {navConfig.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname.startsWith(item.path);
              const label = t(item.translationKey, item.label);
              return (
                <NavLink
                  key={item.id}
                  to={item.path}
                  className={`flex items-center space-x-2 px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-forest text-white shadow-xs'
                      : 'text-charcoal-muted hover:text-main hover:bg-surface/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-limeaccent' : 'text-charcoal-muted'}`} />
                  <span>{label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right Action Controls */}
          <div className="flex items-center space-x-2.5 shrink-0">
            {/* Language Selector Pill */}
            <div className="relative flex items-center">
              <Globe className="w-3.5 h-3.5 text-charcoal-muted absolute left-3 pointer-events-none" />
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="text-xs rounded-full border border-borderline bg-surface text-main py-1.5 pl-8 pr-3 hover:bg-surface-alt focus:outline-none focus:border-forest transition-colors cursor-pointer appearance-none font-semibold shadow-xs"
                title="Select language"
              >
                {languages.map((l) => (
                  <option key={l.code} value={l.code} className="bg-surface text-main">
                    {l.nativeName} ({l.code.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>

            {/* Dark Mode Toggle Pill */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full border border-borderline bg-surface hover:bg-surface-alt text-main transition-colors flex items-center justify-center shadow-xs"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-charcoal-muted" />
              )}
            </button>

            {/* Cart Button Pill */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative p-2 rounded-full border border-borderline bg-surface hover:bg-surface-alt text-main transition-colors flex items-center justify-center shadow-xs"
              title="Open cart drawer"
              aria-label="Shopping Cart"
            >
              <ShoppingBag className="w-4 h-4 text-main" />
              {totalCartCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-forest text-limeaccent text-[10px] font-mono font-bold flex items-center justify-center shadow-xs">
                  {totalCartCount}
                </span>
              )}
            </button>

            {/* Mobile Menu Hamburger */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-full border border-borderline bg-surface text-main"
              aria-label="Toggle mobile menu"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-surface border-b border-borderline px-4 py-3 space-y-2 shadow-eco-lg animate-in slide-in-from-top-2">
            <div className="grid grid-cols-2 gap-2 pb-2 border-b border-borderline">
              {navConfig.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname.startsWith(item.path);
                return (
                  <NavLink
                    key={item.id}
                    to={item.path}
                    className={`flex items-center space-x-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold border ${
                      isActive
                        ? 'bg-forest text-white border-forest'
                        : 'border-borderline bg-surface text-charcoal-muted hover:text-main'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{t(item.translationKey, item.label)}</span>
                  </NavLink>
                );
              })}
            </div>

            {currentSeason && (
              <div className="flex items-center justify-between text-xs text-charcoal-muted pt-1">
                <span>Active Season:</span>
                <span className="font-mono font-bold text-forest capitalize">{currentSeason}</span>
              </div>
            )}
          </div>
        )}
      </header>

      {/* ================= MAIN CONTENT VIEWPORT ================= */}
      <div className="flex-1 flex flex-col min-w-0">
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
          <Outlet />
        </main>

        {/* Deep Forest EcoFarm Style Footer */}
        <footer className="bg-[#0F382A] text-white py-10 px-4 sm:px-6 lg:px-8 border-t border-[#1C503D] mt-12">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-white/70">
            <div className="flex items-center space-x-3">
              <BrandLogo size="sm" variant="light" />
              <span>&bull;</span>
              <span>Empowering Farmers with Smarter Agriculture</span>
            </div>
            <div className="text-[11px] text-white/50 font-mono">
              CACP MSP 2024-25 &bull; Open-Meteo &bull; SoilGrids 2.0 &bull; 652 Districts
            </div>
          </div>
        </footer>
      </div>

      {/* Global Slide-Over Cart Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateQuantity={updateQuantity}
        onRemoveItem={removeItem}
        onClearCart={clearCart}
      />

      {/* Floating KrishiRakshak AI Assistant */}
      <ChatWidget />

    </div>
  );
}
