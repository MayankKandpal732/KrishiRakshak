import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import { AppShell } from './components/layout/AppShell';
import { RecommendPage } from './features/crop-recommend/RecommendPage';
import { GardeningPage } from './features/gardening/GardeningPage';
import { ShopPage } from './features/shop/ShopPage';
import { SchemesPage } from './features/agri-info/SchemesPage';
import { NewsPage } from './features/agri-info/NewsPage';

export default function App() {
  return (
    <Routes>
      {/* Editorial Landing Hero */}
      <Route path="/" element={<LandingPage />} />

      {/* App Workspace with AppShell */}
      <Route element={<AppShell />}>
        <Route path="/recommend" element={<RecommendPage />} />
        <Route path="/gardening" element={<GardeningPage />} />
        <Route path="/shop" element={<ShopPage />} />
        <Route path="/schemes" element={<SchemesPage />} />
        <Route path="/news" element={<NewsPage />} />
      </Route>

      {/* Fallback route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
