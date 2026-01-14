import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';

// IMPORTANT: `NEXT_PUBLIC_API_URL` should be the API host (e.g. http://localhost:5001)
// We'll ensure the axios baseURL always points to the /api namespace.
const BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const API_URL = BASE_URL.replace(/\/$/, '') + '/api';

// Create axios instance
export const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Helpers for token/header access
export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('token');
  } catch (e) {
    return null;
  }
}

export function getAuthHeaders(): Record<string, string> {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Request interceptor to add auth token
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Unauthorized - clear token and redirect to login
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// API functions
export const authApi = {
  register: (data: { name: string; email: string; password: string }) =>
    api.post('/auth/register', data),
  
  login: (data: { email: string; password: string }) =>
    api.post('/auth/login', data),
  
  logout: () => api.post('/auth/logout'),
};

export const analysisApi = {
  analyzePhotos: (formData: FormData) =>
    api.post('/analysis/analyze', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    }),
  
  getSession: (sessionId: string) =>
    api.get(`/analysis/session/${sessionId}`),
  
  deleteSession: (sessionId: string) =>
    api.delete(`/analysis/session/${sessionId}`),
};

export const recommendationsApi = {
  generate: (sessionId: string) =>
    api.post(`/recommendations/generate/${sessionId}`),
  
  getRecommendations: (sessionId: string) =>
    api.get(`/recommendations/${sessionId}`),
};

export const userApi = {
  getProfile: () => api.get('/user/profile'),

  updateProfile: (data: { name?: string; currentPassword?: string; newPassword?: string }) =>
    api.put('/user/profile', data),

  getSessions: () => api.get('/user/sessions'),

  getStats: () => api.get('/user/stats'),
};

export const nailsApi = {
  analyze: (formData: FormData) =>
    api.post('/nails/analyze', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    }),

  getDesign: (designId: string) =>
    api.get(`/nails/design/${designId}`),

  regenerateDesign: (designId: string, designIndex: number) =>
    api.post(`/nails/design/${designId}/regenerate`, { designIndex }),

  getProducts: (designId: string) =>
    api.get(`/nails/products/${designId}`),

  searchSalons: (location: { lat: number; lng: number; radius?: number }) =>
    api.post('/nails/salons/search', { location }),

  submitSalon: (data: {
    name: string;
    address: string;
    phone?: string;
    websiteUrl?: string;
    lat: number;
    lng: number;
    servicesOffered?: string[];
    instagramHandle?: string;
  }) =>
    api.post('/nails/salons/submit', data),

  shareDesign: (designId: string) =>
    api.post(`/nails/design/${designId}/share`),

  getSharedDesign: (sessionId: string) =>
    api.get(`/nails/share/${sessionId}`),
};

export default api;