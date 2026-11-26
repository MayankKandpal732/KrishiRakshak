const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function request(endpoint, options = {}) {
  const url = `${BASE_URL}${endpoint}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  const response = await fetch(url, config);
  if (!response.ok) {
    let errorDetail = 'Network request failed';
    try {
      const errJson = await response.json();
      errorDetail = errJson.detail || errJson.message || errorDetail;
    } catch {
      // ignore
    }
    throw new Error(errorDetail);
  }
  return response.json();
}

export const api = {
  getHealth: () => request('/api/health'),
  getRegions: () => request('/api/regions'),
  reverseGeocode: (lat, lon) =>
    request('/api/geocode/reverse', {
      method: 'POST',
      body: JSON.stringify({ lat, lon }),
    }),
  forwardGeocode: (state, district) =>
    request('/api/geocode/forward', {
      method: 'POST',
      body: JSON.stringify({ state, district }),
    }),
  getRecommendations: ({ state, district, season, irrigation, lat, lon }) =>
    request('/api/recommend', {
      method: 'POST',
      body: JSON.stringify({ state, district, season, irrigation, lat, lon }),
    }),

  // Home Gardening Endpoints
  getGardeningPlants: (params = {}) => {
    const q = new URLSearchParams();
    if (params.category) q.append('category', params.category);
    if (params.difficulty) q.append('difficulty', params.difficulty);
    if (params.search) q.append('search', params.search);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return request(`/api/gardening/plants${qs}`);
  },
  getGardeningPlant: (id) => request(`/api/gardening/plants/${encodeURIComponent(id)}`),
  recommendGardeningPlants: (payload) =>
    request('/api/gardening/recommend', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getPlantLifecycle: (id, plantedDate) => {
    const qs = plantedDate ? `?planted_date=${encodeURIComponent(plantedDate)}` : '';
    return request(`/api/gardening/lifecycle/${encodeURIComponent(id)}${qs}`);
  },
  getMyGarden: () => request('/api/gardening/my-garden'),
  addToMyGarden: (payload) =>
    request('/api/gardening/my-garden', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateGardenPlant: (id, payload) =>
    request(`/api/gardening/my-garden/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteGardenPlant: (id) =>
    request(`/api/gardening/my-garden/${id}`, {
      method: 'DELETE',
    }),
  logGardenActivity: (id, payload) =>
    request(`/api/gardening/my-garden/${id}/log`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Marketplace / Shop Endpoints
  getShopProducts: (params = {}) => {
    const q = new URLSearchParams();
    if (params.category && params.category !== 'All') q.append('category', params.category);
    if (params.audience && params.audience !== 'All') q.append('audience', params.audience);
    if (params.q) q.append('q', params.q);
    if (params.sort) q.append('sort', params.sort);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return request(`/api/shop/products${qs}`);
  },
  getShopProduct: (id) => request(`/api/shop/products/${encodeURIComponent(id)}`),
  createShopOrder: (payload) =>
    request('/api/shop/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Agri Info: MSP, Schemes, News
  getMSP: (params = {}) => {
    const q = new URLSearchParams();
    if (params.season) q.append('season', params.season);
    if (params.q) q.append('q', params.q);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return request(`/api/agri-info/msp${qs}`);
  },
  getSchemes: (params = {}) => {
    const q = new URLSearchParams();
    if (params.category) q.append('category', params.category);
    const qs = q.toString() ? `?${q.toString()}` : '';
    return request(`/api/agri-info/schemes${qs}`);
  },
  getNews: () => request('/api/agri-info/news'),

  // Agri & App Assistant Chat
  sendChatMessage: ({ message, history = [], language = 'en', context = {} }) =>
    request('/api/chat', {
      method: 'POST',
      body: JSON.stringify({ message, history, language, context }),
    }),
};
