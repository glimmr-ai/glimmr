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

export async function analyzeOutfit(
  photoUri: string,
  options: { occasion?: string } = {}
): Promise<AnalyzeResponse> {
  const form = new FormData();

  form.append('photos', {
    uri: photoUri,
    name: 'photo.jpg',
    type: 'image/jpeg',
  } as unknown as Blob);

  const culturePref = await AsyncStorage.getItem('glimmr_culture_pref');
  if (culturePref) form.append('clothingPreference', culturePref);

  if (options.occasion) form.append('occasion', options.occasion);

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
  styleTips?: StyleTips | null;
  [key: string]: unknown;
}

export interface HairSuit {
  text: string;
  imageUrl: string | null;
}

export interface ProductSuit {
  text: string;
  imageUrl: string | null;
  purchaseUrl: string | null;
}

export interface HairTipSection {
  suits: HairSuit[];
  avoid: string[];
  why?: string;
}

export interface ProductTipSection {
  suits: ProductSuit[];
  avoid: string[];
  why?: string;
}

export interface StyleTips {
  hairstyle: HairTipSection | null;
  eyewear: ProductTipSection | null;
  jewelry: ProductTipSection | null;
  makeup: {
    lips: ProductTipSection | null;
    eyes: ProductTipSection | null;
    complexion?: string;
  } | null;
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
  stylePreferences?: string[];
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

export async function updateStylePreferences(stylePreferences: string[]): Promise<{ success: boolean }> {
  return request<{ success: boolean }>('/api/user/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preferences: { stylePreferences } }),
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

export interface GetRecommendationsResponse {
  success: boolean;
  data: {
    recommendations?: {
      outfits?: OutfitRecommendation[];
      products?: unknown[];
      generatedAt?: string;
    };
  };
}

// GET (fast — reads from DB, no AI). Use this when revisiting a saved session.
export async function getRecommendations(sessionId: string): Promise<GetRecommendationsResponse> {
  return request<GetRecommendationsResponse>(`/api/recommendations/${sessionId}`);
}

export interface HennaAnalyzeOptions {
  occasion?: string;
  coverage?: string;
  customCoverage?: string;
  bodyParts?: string[];
  bodyPartDetails?: { [bodyPart: string]: string[] };
  otherBodyPartDescription?: string;
  designStyle?: string[];
  complexity?: string;
  patterns?: string[];
  inspirationPhotos?: string[];
  outfitPhotos?: string[];
  userLocation?: { city?: string; zipCode?: string; lat?: number; lng?: number; radius?: number };
}

function appendPhoto(form: FormData, fieldName: string, uri: string, idx: number) {
  form.append(fieldName, {
    uri,
    name: `${fieldName}-${idx}.jpg`,
    type: 'image/jpeg',
  } as unknown as Blob);
}

export async function analyzeHenna(
  description: string,
  bodyPartPhotoUri?: string,
  options?: HennaAnalyzeOptions
): Promise<HennaAnalyzeResponse> {
  const form = new FormData();
  form.append('textDescription', description);

  if (bodyPartPhotoUri) appendPhoto(form, 'bodyPartPhoto', bodyPartPhotoUri, 0);

  options?.inspirationPhotos?.forEach((uri, i) => appendPhoto(form, 'photos', uri, i));
  options?.outfitPhotos?.forEach((uri, i) => appendPhoto(form, 'outfitPhoto', uri, i));

  const predefined: Record<string, unknown> = {};
  if (options?.occasion) predefined.occasion = options.occasion;
  if (options?.coverage) predefined.coverage = options.coverage;
  if (options?.customCoverage && options.customCoverage.trim().length > 0) {
    predefined.customCoverage = options.customCoverage.trim();
  }
  if (options?.bodyParts && options.bodyParts.length > 0) {
    predefined.bodyParts = options.bodyParts;
    predefined.bodyPart = options.bodyParts.join(', ');
  }
  if (options?.bodyPartDetails && Object.keys(options.bodyPartDetails).length > 0) {
    predefined.bodyPartDetails = options.bodyPartDetails;
  }
  if (options?.otherBodyPartDescription && options.otherBodyPartDescription.trim()) {
    predefined.otherBodyPartDescription = options.otherBodyPartDescription.trim();
  }
  if (options?.designStyle && options.designStyle.length > 0) {
    predefined.designStyle = options.designStyle;
  }
  if (options?.complexity) predefined.complexity = options.complexity;
  if (options?.patterns && options.patterns.length > 0) {
    predefined.patterns = options.patterns;
  }

  if (Object.keys(predefined).length > 0) {
    form.append('predefinedOptions', JSON.stringify(predefined));
  }

  if (options?.userLocation) {
    form.append('userLocation', JSON.stringify(options.userLocation));
  }

  return request<HennaAnalyzeResponse>('/api/henna/analyze', {
    method: 'POST',
    body: form,
  });
}

export interface RateDesignResponse {
  success: boolean;
  message?: string;
  data?: { ratingId: string; updated?: boolean };
}

export async function rateDesign(params: {
  designId: string;
  designType: 'henna' | 'nails';
  imageUrl: string;
  ratingType: 'like' | 'dislike';
  feedback?: string;
}): Promise<RateDesignResponse> {
  return request<RateDesignResponse>('/api/ratings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
}

function rewriteLocalhost(url: string | null | undefined): string | null | undefined {
  if (!url || typeof url !== 'string') return url;
  return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, API_BASE_URL);
}

function rewriteHennaImageUrls(data: HennaDesignResponse['data']): HennaDesignResponse['data'] {
  const next = { ...data };
  if (next.generatedDesign) {
    next.generatedDesign = {
      ...next.generatedDesign,
      primaryImageUrl: rewriteLocalhost(next.generatedDesign.primaryImageUrl) ?? null,
      alternativeImages: next.generatedDesign.alternativeImages?.map(u => rewriteLocalhost(u) as string),
    };
  }
  if (Array.isArray(next.suggestedDesigns)) {
    next.suggestedDesigns = next.suggestedDesigns.map(d => ({
      ...d,
      imageUrl: rewriteLocalhost(d.imageUrl) ?? null,
      alternativeImages: d.alternativeImages?.map(u => rewriteLocalhost(u) as string),
    }));
  }
  if (next.diyTutorial?.steps) {
    next.diyTutorial = {
      ...next.diyTutorial,
      steps: next.diyTutorial.steps.map(step => ({
        ...step,
        imageUrl: rewriteLocalhost(step.imageUrl) as string | undefined,
      })),
    };
  }
  if (Array.isArray(next.artistRecommendations)) {
    next.artistRecommendations = next.artistRecommendations.map(a => ({
      ...a,
      photoUrl: rewriteLocalhost(a.photoUrl) as string | undefined,
      portfolioImages: a.portfolioImages?.map(u => rewriteLocalhost(u) as string),
    }));
  }
  return next;
}

export async function getHennaDesign(designId: string): Promise<HennaDesignResponse> {
  const res = await request<HennaDesignResponse>(`/api/henna/design/${designId}`);
  return { ...res, data: rewriteHennaImageUrls(res.data) };
}

export interface HennaDesignListItem {
  _id: string;
  createdAt: string;
  title: string;
  primaryImage: string | null;
  bodyPart?: string;
  complexity?: string;
  culturalOrigin?: string;
  culturalSignificance?: string;
  designCount: number;
}

export interface MyHennaDesignsResponse {
  success: boolean;
  data: { designs: HennaDesignListItem[] };
}

export async function getMyHennaDesigns(): Promise<MyHennaDesignsResponse> {
  const res = await request<MyHennaDesignsResponse>('/api/henna/my-designs');
  return {
    ...res,
    data: {
      designs: (res.data.designs ?? []).map(d => ({
        ...d,
        primaryImage: rewriteLocalhost(d.primaryImage) ?? null,
      })),
    },
  };
}

export interface NailDesignListItem {
  _id: string;
  createdAt: string;
  title: string;
  primaryImage: string | null;
  nailShape?: string;
  nailLength?: string;
  designStyle?: string;
  style?: string;
  designCount: number;
}

export interface MyNailDesignsResponse {
  success: boolean;
  data: { designs: NailDesignListItem[] };
}

export async function getMyNailDesigns(): Promise<MyNailDesignsResponse> {
  const res = await request<MyNailDesignsResponse>('/api/nails/my-designs');
  return {
    ...res,
    data: {
      designs: (res.data.designs ?? []).map(d => ({
        ...d,
        primaryImage: rewriteLocalhost(d.primaryImage) ?? null,
      })),
    },
  };
}

export interface StyleSessionListItem {
  _id: string;
  createdAt: string;
  status?: string;
  analysis?: {
    confidence?: number;
    styleProfile?: string;
    dominantColors?: string[];
    colorPalette?: string[];
  };
  photos?: string[];
}

export interface MyStyleSessionsResponse {
  success: boolean;
  data: { sessions: StyleSessionListItem[] };
}

function absolutizeUploadPath(p: string | null | undefined): string | null {
  if (!p) return null;
  if (/^https?:\/\//.test(p)) return rewriteLocalhost(p) ?? null;
  if (p.startsWith('/uploads/')) return `${API_BASE_URL}${p}`;
  return p;
}

export async function getMyStyleSessions(): Promise<MyStyleSessionsResponse> {
  const res = await request<MyStyleSessionsResponse>('/api/user/sessions');
  return {
    ...res,
    data: {
      sessions: (res.data.sessions ?? []).map(s => ({
        ...s,
        photos: s.photos?.map(p => absolutizeUploadPath(p) ?? '').filter(Boolean),
      })),
    },
  };
}

export interface HennaCustomization {
  zones: { [zoneId: string]: string[] };
  density: string;
  styles: string[];
  customText: string;
  // Flat pattern selection (mobile has no per-zone editor). Backend resolves
  // these ids via PATTERN_LABELS in buildCustomizedEditPrompt.
  globalPatterns?: string[];
}

export interface HennaRegenerateResponse {
  success: boolean;
  data: {
    imageUrl: string;
    alternativeImages: string[];
    provider: string;
  };
}

export interface HennaCustomizeResponse {
  success: boolean;
  data: {
    imageUrl: string;
    alternativeImages: string[];
    provider: string;
    updatedDesign: HennaSuggestedDesign;
  };
}

export async function regenerateHennaDesign(
  designId: string,
  designIndex: number
): Promise<HennaRegenerateResponse> {
  const res = await request<HennaRegenerateResponse>(
    `/api/henna/design/${designId}/regenerate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ designIndex }),
    }
  );
  return {
    ...res,
    data: {
      ...res.data,
      imageUrl: rewriteLocalhost(res.data.imageUrl) as string,
      alternativeImages: (res.data.alternativeImages ?? []).map(u => rewriteLocalhost(u) as string),
    },
  };
}

export async function customizeHennaDesign(
  designId: string,
  designIndex: number,
  customization: HennaCustomization
): Promise<HennaCustomizeResponse> {
  const res = await request<HennaCustomizeResponse>(
    `/api/henna/design/${designId}/customize`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ designIndex, customization }),
    }
  );
  return {
    ...res,
    data: {
      ...res.data,
      imageUrl: rewriteLocalhost(res.data.imageUrl) as string,
      alternativeImages: (res.data.alternativeImages ?? []).map(u => rewriteLocalhost(u) as string),
      updatedDesign: {
        ...res.data.updatedDesign,
        imageUrl: rewriteLocalhost(res.data.updatedDesign.imageUrl) ?? null,
        alternativeImages: res.data.updatedDesign.alternativeImages?.map(u => rewriteLocalhost(u) as string),
      },
    },
  };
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

export interface HennaSuggestedDesign {
  imageUrl: string | null;
  alternativeImages?: string[];
  bodyPart?: string;
  title: string;
  description: string;
  reasoning?: string;
  culturalOrigin?: string;
  patterns?: string[];
  complexity?: string;
  estimatedTime?: string;
  bestFor?: string;
  culturalSignificance?: string;
}

export interface HennaAnalyzeResponse {
  success: boolean;
  data: {
    designId: string;
    sessionId: string;
    suggestedDesigns: HennaSuggestedDesign[];
    generatedDesign?: {
      primaryImageUrl: string | null;
      alternativeImages?: string[];
      description?: string;
    };
    analysis?: Record<string, unknown>;
  };
}

export interface HennaTutorialStep {
  stepNumber: number;
  title: string;
  description: string;
  tips?: string[];
  imageUrl?: string;
}

export interface HennaTutorialVideo {
  title: string;
  url: string;
  channel?: string;
  duration?: string;
  description?: string;
  skillLevel?: string;
}

export interface HennaCommonMistake {
  issue: string;
  solution: string;
}

export interface HennaDIYTutorial {
  skillLevel?: string;
  estimatedTime?: string;
  materialsNeeded?: string[];
  steps?: HennaTutorialStep[];
  videoUrl?: string;
  tutorialVideos?: HennaTutorialVideo[];
  commonMistakes?: HennaCommonMistake[];
  safetyWarning?: string;
  tips?: string[];
}

export interface HennaArtistRec {
  placeId?: string;
  name: string;
  rating?: number;
  distance?: number;
  distanceUnit?: string;
  googleMapsUrl?: string;
  address?: string;
  phone?: string;
  websiteUrl?: string;
  photoUrl?: string;
  specialties?: string[];
  isInstagramArtist?: boolean;
  instagramHandle?: string;
  instagramUrl?: string;
  instagramFollowers?: number;
  instagramBio?: string;
  portfolioImages?: string[];
  availableForHomeService?: boolean;
}

export interface HennaSkinAnalysis {
  skinTone?: string;
  undertones?: string;
  predictedHennaColor?: string;
  hennaQualityRecommendation?: string;
  skinPreparation?: string[];
  aftercareTips?: string[];
}

export interface HennaDesignResponse {
  success: boolean;
  data: {
    _id: string;
    suggestedDesigns: HennaSuggestedDesign[];
    generatedDesign?: {
      primaryImageUrl: string | null;
      alternativeImages?: string[];
      description?: string;
    };
    analysis?: { skinAnalysis?: HennaSkinAnalysis; [key: string]: unknown };
    diyTutorial?: HennaDIYTutorial;
    artistRecommendations?: HennaArtistRec[];
    [key: string]: unknown;
  };
}

export interface NailSuggestedDesign {
  imageUrl: string | null;
  alternativeImages?: string[];
  title: string;
  description: string;
  reasoning?: string;
  colorPalette?: string[];
  techniques?: string[];
  difficultyLevel?: string;
  bestFor?: string;
}

export interface NailSkinAnalysis {
  skinTone?: string;
  undertones?: string;
  skinCondition?: {
    dryness?: string;
    textureIssues?: string;
    cuticleHealth?: string;
    overallHealth?: string;
  };
  handShape?: {
    fingerLength?: string;
    nailBedSize?: string;
    proportions?: string;
  };
  recommendedColors?: string[];
  colorsToAvoid?: string[];
  skinCareTips?: string[];
}

export interface NailProductRec {
  name: string;
  brand?: string;
  category?: string;
  hexCode?: string;
  price?: { amount: number; currency: string };
  purchaseUrl?: string;
  amazonLinks?: { asin?: string; url: string; price?: number }[];
  imageUrl?: string;
  beginnerFriendly?: boolean;
}

export interface NailSalonRec {
  placeId?: string;
  name: string;
  rating?: number;
  distance?: number;
  distanceUnit?: string;
  googleMapsUrl?: string;
  address?: string;
  phone?: string;
  photoUrl?: string;
  isInstagramArtist?: boolean;
  instagramHandle?: string;
}

export interface NailsResponse {
  success: boolean;
  data: {
    designId: string;
    sessionId: string;
    suggestedDesigns: NailSuggestedDesign[];
    generatedDesign?: {
      primaryImageUrl: string | null;
      alternativeImages?: string[];
      description?: string;
    };
    analysis?: { skinAnalysis?: NailSkinAnalysis; [key: string]: unknown };
    productRecommendations?: NailProductRec[];
    salonRecommendations?: NailSalonRec[];
  };
}

export interface NailDesignResponse {
  success: boolean;
  data: {
    _id: string;
    suggestedDesigns: NailSuggestedDesign[];
    generatedDesign?: {
      primaryImageUrl: string | null;
      alternativeImages?: string[];
      description?: string;
    };
    analysis?: { skinAnalysis?: NailSkinAnalysis; [key: string]: unknown };
    productRecommendations?: NailProductRec[];
    salonRecommendations?: NailSalonRec[];
    [key: string]: unknown;
  };
}

function rewriteNailImageUrls(data: NailDesignResponse['data']): NailDesignResponse['data'] {
  const next = { ...data };
  if (next.generatedDesign) {
    next.generatedDesign = {
      ...next.generatedDesign,
      primaryImageUrl: rewriteLocalhost(next.generatedDesign.primaryImageUrl) ?? null,
      alternativeImages: next.generatedDesign.alternativeImages?.map(u => rewriteLocalhost(u) as string),
    };
  }
  if (Array.isArray(next.suggestedDesigns)) {
    next.suggestedDesigns = next.suggestedDesigns.map(d => ({
      ...d,
      imageUrl: rewriteLocalhost(d.imageUrl) ?? null,
      alternativeImages: d.alternativeImages?.map(u => rewriteLocalhost(u) as string),
    }));
  }
  if (Array.isArray(next.productRecommendations)) {
    next.productRecommendations = next.productRecommendations.map(p => ({
      ...p,
      imageUrl: rewriteLocalhost(p.imageUrl) as string | undefined,
    }));
  }
  if (Array.isArray(next.salonRecommendations)) {
    next.salonRecommendations = next.salonRecommendations.map(s => ({
      ...s,
      photoUrl: rewriteLocalhost(s.photoUrl) as string | undefined,
    }));
  }
  return next;
}

export async function getNailDesign(designId: string): Promise<NailDesignResponse> {
  const res = await request<NailDesignResponse>(`/api/nails/design/${designId}`);
  return { ...res, data: rewriteNailImageUrls(res.data) };
}

export interface NailRegenerateResponse {
  success: boolean;
  data: { imageUrl: string; provider: string; cost?: number };
}

export interface NailCustomization {
  zones?: { [zoneId: string]: string[] };
  shape?: string;
  finish?: string;
  length?: string;
  styles?: string[];
  customText?: string;
}

export interface NailCustomizeResponse {
  success: boolean;
  data: {
    imageUrl: string;
    alternativeImages: string[];
    provider: string;
    updatedDesign: NailSuggestedDesign;
  };
}

export async function regenerateNailDesign(
  designId: string,
  designIndex: number
): Promise<NailRegenerateResponse> {
  const res = await request<NailRegenerateResponse>(
    `/api/nails/design/${designId}/regenerate`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ designIndex }),
    }
  );
  return {
    ...res,
    data: { ...res.data, imageUrl: rewriteLocalhost(res.data.imageUrl) as string },
  };
}

export async function customizeNailDesign(
  designId: string,
  designIndex: number,
  customization: NailCustomization
): Promise<NailCustomizeResponse> {
  const res = await request<NailCustomizeResponse>(
    `/api/nails/design/${designId}/customize`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ designIndex, customization }),
    }
  );
  return {
    ...res,
    data: {
      ...res.data,
      imageUrl: rewriteLocalhost(res.data.imageUrl) as string,
      alternativeImages: (res.data.alternativeImages ?? []).map(u => rewriteLocalhost(u) as string),
      updatedDesign: {
        ...res.data.updatedDesign,
        imageUrl: rewriteLocalhost(res.data.updatedDesign.imageUrl) ?? null,
        alternativeImages: res.data.updatedDesign.alternativeImages?.map(u => rewriteLocalhost(u) as string),
      },
    },
  };
}
