import React, { useState } from 'react';
import { Sprout, BookOpen, Layers } from 'lucide-react';
import { PlantRecommender } from './PlantRecommender';
import { LifecycleGuide } from './LifecycleGuide';
import { MyGarden } from './MyGarden';

export function GardeningPage() {
  const [activeTab, setActiveTab] = useState('recommender'); // 'recommender' | 'lifecycle' | 'my-garden'
  const [selectedPlantIdForGuide, setSelectedPlantIdForGuide] = useState('tomato');
  const [gardenRefreshKey, setGardenRefreshKey] = useState(0);

  const handleSelectPlantForLifecycle = (plantId) => {
    setSelectedPlantIdForGuide(plantId);
    setActiveTab('lifecycle');
  };

  const handlePlantAddedToGarden = () => {
    setGardenRefreshKey((k) => k + 1);
  };

  return (
    <div className="space-y-8">
      {/* Editorial Page Header */}
      <div className="border-b border-borderline pb-6">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-widest text-forest mb-2">
          <Sprout className="w-4 h-4 text-forest" />
          <span>Household Agronomy &bull; 45 Indian Native &amp; Kitchen Varieties</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-main tracking-tight">
          Household <span className="text-[#14533C] dark:text-[#D4F077]">Gardening</span> &amp; Plant Lifecycle
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-charcoal-muted max-w-3xl leading-relaxed">
          Residential cultivation guide for Indian homes. Discover optimal crops for
          balconies, terraces, and window sills, track stage-by-stage growth, and manage watering schedules
          with organic practices.
        </p>

        {/* Segmented Pill Navigation Tabs */}
        <div className="flex items-center p-1 rounded-full bg-surface-alt/80 border border-borderline w-fit mt-6 shadow-inner">
          {[
            { id: 'recommender', label: 'Plant Recommender', icon: Sprout },
            { id: 'lifecycle', label: 'Lifecycle & Care', icon: BookOpen },
            { id: 'my-garden', label: 'My Garden Tracker', icon: Layers },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 px-5 py-2 rounded-full text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-forest text-white shadow-xs'
                    : 'text-charcoal-muted hover:text-main'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-limeaccent' : 'text-charcoal-muted'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tab View */}
      <div>
        {activeTab === 'recommender' && (
          <PlantRecommender
            onSelectPlantForLifecycle={handleSelectPlantForLifecycle}
            onPlantAddedToGarden={handlePlantAddedToGarden}
          />
        )}
        {activeTab === 'lifecycle' && (
          <LifecycleGuide
            initialPlantId={selectedPlantIdForGuide}
            onPlantAddedToGarden={handlePlantAddedToGarden}
          />
        )}
        {activeTab === 'my-garden' && (
          <MyGarden
            key={gardenRefreshKey}
            onNavigateToRecommender={() => setActiveTab('recommender')}
          />
        )}
      </div>
    </div>
  );
}
