import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from './config';

async function getAuthHeader(): Promise<Record<string, string>> {
  const token = await AsyncStorage.getItem('glimmr_token');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const authHeader = await getAuthHeader();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);

  const fullUrl = `${API_BASE_URL}${path}`;
  console.log('[API] →', options.method ?? 'GET', fullUrl);

  let res: Response;
  try {
    res = await fetch(fullUrl, {
      ...options,
      headers: {
        ...authHeader,
        ...(options.headers as Record<string, string>),
      },
      signal: controller.signal,
    });
  } catch (err: unknown) {
    clearTimeout(timer);
    console.error('[API] fetch error for', fullUrl, ':', err);
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiError('Request timed out', 408);
    }
    throw new ApiError('Could not reach server. Check your connection.', 0);
  }
  clearTimeout(timer);

  let json: { message?: string; data?: unknown; success?: boolean };
  try {
    json = await res.json();
  } catch {
    throw new ApiError(`Server error (${res.status})`, res.status);
  }

  if (!res.ok) {
    throw new ApiError(json.message ?? 'Request failed', res.status, json.data);
  }

  return json as T;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function analyzeOutfit(photoUri: string, occasion?: string): Promise<AnalyzeResponse> {
  const form = new FormData();

  form.append('photos', {
    uri: photoUri,
    name: 'photo.jpg',
    type: 'image/jpeg',
  } as unknown as Blob);

  if (occasion) form.append('occasion', occasion);

  const culturePref = await AsyncStorage.getItem('glimmr_culture_pref');
  if (culturePref) form.append('clothingPreference', culturePref);

  return request<AnalyzeResponse>('/api/analysis/analyze', {
    method: 'POST',
    body: form,
  });
}

export interface AnalyzeResponse {
  success: boolean;
  data: {
    sessionId?: string;
    analysis: StyleAnalysis;
    cached: boolean;
    guest: boolean;
    rateLimit?: { remaining: number; limit: number; resetAt: string };
  };
}

export interface StyleAnalysis {
  overallStyle?: string;
  colorPalette?: string[];
  styleProfile?: string;
  recommendations?: Recommendation[];
  confidence?: number;
  occasion?: string;
  culturalElements?: string[];
  [key: string]: unknown;
}

export interface Recommendation {
  type: string;
  title: string;
  description: string;
  items?: ProductItem[];
}

export interface ProductItem {
  name: string;
  description?: string;
  price?: string;
  link?: string;
  image?: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface AuthResponse {
  success: boolean;
  data: { token: string; user: AuthUser };
}

export async function login(email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
}

export async function register(name: string, email: string, password: string): Promise<AuthResponse> {
  return request<AuthResponse>('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
}

export interface OutfitRecommendation {
  id: string;
  name: string;
  description: string;
  items: string[];
  occasion: string;
  season: string;
  imageUrl?: string;
  colors: string[];
  styleNotes?: string;
  shopAllUrl?: string;
}

export interface RecommendationsResponse {
  success: boolean;
  data: {
    session: {
      recommendations: {
        outfits: OutfitRecommendation[];
      };
    };
  };
}

export async function generateRecommendations(sessionId: string): Promise<RecommendationsResponse> {
  return request<RecommendationsResponse>(`/api/recommendations/generate/${sessionId}`, {
    method: 'POST',
  });
}

export async function analyzeHenna(
  description: string,
  photoUri?: string,
  options?: { coverage?: string; occasion?: string }
): Promise<HennaResponse> {
  const form = new FormData();
  form.append('textDescription', description);

  if (photoUri) {
    form.append('bodyPartPhoto', {
      uri: photoUri,
      name: 'photo.jpg',
      type: 'image/jpeg',
    } as unknown as Blob);
  }

  if (options?.coverage) form.append('coverage', options.coverage);
  if (options?.occasion) form.append('predefinedOptions', JSON.stringify({ occasion: options.occasion }));

  return request<HennaResponse>('/api/henna/analyze', {
    method: 'POST',
    body: form,
  });
}

export async function analyzeNails(
  description: string,
  photoUri?: string,
  options?: { shape?: string; length?: string }
): Promise<NailsResponse> {
  const form = new FormData();
  form.append('textDescription', description);

  if (photoUri) {
    form.append('handPhoto', {
      uri: photoUri,
      name: 'photo.jpg',
      type: 'image/jpeg',
    } as unknown as Blob);
  }

  if (options) form.append('predefinedOptions', JSON.stringify(options));

  return request<NailsResponse>('/api/nails/analyze', {
    method: 'POST',
    body: form,
  });
}

export interface HennaResponse {
  success: boolean;
  data: {
    design: {
      _id: string;
      suggestedDesigns?: HennaDesign[];
      [key: string]: unknown;
    };
  };
}

export interface HennaDesign {
  id: string;
  name: string;
  description: string;
  imageUrl?: string;
  patterns?: string[];
  [key: string]: unknown;
}

export interface NailsResponse {
  success: boolean;
  data: {
    design: {
      _id: string;
      suggestedDesigns?: NailDesign[];
      [key: string]: unknown;
    };
  };
}

export interface NailDesign {
  id: string;
  name: string;
  description: string;
  imageUrl?: string;
  colors?: string[];
  [key: string]: unknown;
}
