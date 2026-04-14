'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import { getToken, getAuthHeaders } from '@/lib/api';
import { getApiUrl } from '@/lib/api-config';

// Import components
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Toast from '@/components/ui/Toast';

interface StyleAnalysis {
  dominantColors: string[];
  colorPalette: string[];
  styleProfile: string;
  bodyType?: string;
  skinTone?: string;
  seasonType?: string;
  features?: {
    faceShape?: string;
    hairColor?: string;
    eyeColor?: string;
  };
  recommendations?: string[];
  confidence?: number;
}

interface AmazonLink {
  text: string;
  url: string;
}

interface OutfitRecommendation {
  id: string;
  name: string;
  description: string;
  items: string[];
  occasion: string;
  season: string;
  imageUrl?: string;
  colors: string[];
  styleNotes?: string;
  searchTerms?: string[];
  shopAllUrl?: string;
}

interface ProductRecommendation {
  id: string;
  name: string;
  brand?: string;
  price?: number;
  category: string;
  imageUrl?: string;
  purchaseUrl?: string;
  primaryAmazonLink?: string;
  amazonLinks?: AmazonLink[];
  description?: string;
  colors?: string[];
  sizes?: string[];
  rating?: number;
  searchTerms?: string[];
  priceRange?: string;
  styling?: string;
  priority?: string;
}

interface SessionData {
  _id: string;
  userId: string;
  photos: string[];
  analysis: StyleAnalysis;
  recommendations?: {
    outfits: OutfitRecommendation[];
    products: ProductRecommendation[];
  };
  createdAt: string;
}

// Helper function to create Amazon search URL
const AMAZON_AFFILIATE_TAG = process.env.NEXT_PUBLIC_AMAZON_AFFILIATE_TAG || 'glimmr-20';

const createAmazonSearchUrl = (searchTerm: string) => {
  const encodedSearch = encodeURIComponent(searchTerm);
  return `https://www.amazon.com/s?k=${encodedSearch}&tag=${AMAZON_AFFILIATE_TAG}`;
};

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;

  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'analysis' | 'tips' | 'outfits' | 'products'>('analysis');
  const [isGeneratingRecommendations, setIsGeneratingRecommendations] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  useEffect(() => {
    if (sessionId) {
      fetchSessionResults();
    }
  }, [sessionId]);

  const fetchSessionResults = async () => {
    try {
      const response = await axios.get(getApiUrl(`analysis/session/${sessionId}`), {
        headers: getAuthHeaders()
      });
      setSessionData(response.data.data.session);
    } catch (err: any) {
      console.error('Failed to load results:', err);
      setError(err.response?.data?.message || 'Failed to load results');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateRecommendations = async () => {
    setIsGeneratingRecommendations(true);
    try {
      const token = getToken();
      console.log('Generating recommendations for session:', sessionId);
      
      const response = await axios.post(
        getApiUrl(`recommendations/generate/${sessionId}`),
        {},
        {
          headers: {
            ...getAuthHeaders()
          }
        }
      );
      console.log('Recommendations response:', response.data);
      setSessionData(response.data.data.session);
      setActiveTab('outfits');
      setToast({ message: 'Recommendations generated successfully!', type: 'success' });
    } catch (err: any) {
      console.error('Failed to generate recommendations:', err);
      console.error('Error response:', err.response?.data);
      setError(err.response?.data?.message || 'Failed to generate recommendations');
      setToast({ message: 'Failed to generate recommendations. Please try again.', type: 'error' });
    } finally {
      setIsGeneratingRecommendations(false);
    }
  };

  const handleRetryAnalysis = async () => {
    setIsRetrying(true);
    try {
      console.log('Retrying analysis for session:', sessionId);
      
      const response = await axios.post(
        getApiUrl(`analysis/session/${sessionId}/retry`),
        {},
        {
          headers: {
            ...getAuthHeaders()
          }
        }
      );
      
      console.log('Retry response:', response.data);
      setSessionData(response.data.data.session);
      
      const improved = response.data.data.improved;
      const newConfidence = response.data.data.newConfidence;
      
      setToast({ 
        message: improved 
          ? `✅ Analysis improved! New confidence: ${newConfidence}%` 
          : `Analysis retried. Confidence: ${newConfidence}%`, 
        type: 'success' 
      });
    } catch (err: any) {
      console.error('Failed to retry analysis:', err);
      const errorMsg = err.response?.data?.message || 'Failed to retry analysis. Please try again.';
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      setIsRetrying(false);
    }
  };

  const handleNewAnalysis = () => {
    router.push('/analyze');
  };

  const handleRefreshRecommendations = async () => {
    setIsRefreshing(true);
    try {
      console.log('Refreshing recommendations for session:', sessionId);
      
      const response = await axios.post(
        getApiUrl(`recommendations/refresh/${sessionId}`),
        {},
        {
          headers: {
            ...getAuthHeaders()
          }
        }
      );
      
      console.log('Refresh response:', response.data);
      setSessionData(response.data.data.session);
      setToast({ message: '✅ Recommendations refreshed successfully!', type: 'success' });
    } catch (err: any) {
      console.error('Failed to refresh recommendations:', err);
      const errorMsg = err.response?.data?.message || 'Failed to refresh recommendations. Please try again.';
      setToast({ message: errorMsg, type: 'error' });
    } finally {
      setIsRefreshing(false);
    }
  };

  // Get Amazon link for a product
  const getProductAmazonLink = (product: ProductRecommendation) => {
    if (product.primaryAmazonLink) return product.primaryAmazonLink;
    if (product.purchaseUrl) return product.purchaseUrl;
    if (product.searchTerms && product.searchTerms.length > 0) {
      return createAmazonSearchUrl(product.searchTerms[0]);
    }
    return createAmazonSearchUrl(product.name);
  };

  // Get Amazon link for an outfit item
  const getOutfitItemLink = (item: string) => {
    return createAmazonSearchUrl(item);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-gray-600">Loading your style analysis...</p>
        </div>
      </div>
    );
  }

  if (error || !sessionData) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="max-w-md w-full text-center p-8">
          <div className="text-6xl mb-4">⚠️</div>
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">
            {error || 'Session not found'}
          </h2>
          <p className="text-gray-600 mb-6">
            We couldn't load your style analysis results.
          </p>
          <Button onClick={() => router.push('/history')}>
            View History
          </Button>
        </Card>
      </div>
    );
  }      

  return (
    <>
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
      <div
        className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 bg-cover bg-center bg-fixed"
        style={{ background: 'url(/vanity-bg.png) center center / cover fixed' }}
      >
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-4xl font-bold text-gray-900">
                Your Style Analysis
              </h1>
              <div className="flex gap-3">
                {sessionData.analysis?.confidence && sessionData.analysis.confidence < 70 && (
                  <Button 
                    variant="primary" 
                    onClick={handleRetryAnalysis}
                    disabled={isRetrying}
                  >
                    {isRetrying ? (
                      <>
                        <LoadingSpinner size="sm" className="mr-2" />
                        Retrying...
                      </>
                    ) : (
                      <>🔄 Retry Analysis</>
                    )}
                  </Button>
                )}
                <Button variant="secondary" onClick={handleNewAnalysis}>
                  New Analysis
                </Button>
              </div>
          </div>
          <div className="flex items-center gap-3">
            <p className="text-gray-600">
              Analyzed on {new Date(sessionData.createdAt).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </p>
            {sessionData.analysis?.confidence && sessionData.analysis.confidence < 70 && (
              <Badge variant="warning" className="text-sm">
                ⚠️ Low Confidence ({sessionData.analysis.confidence}%)
              </Badge>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-sm p-2 mb-8 inline-flex gap-2">
          <button
            onClick={() => setActiveTab('analysis')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'analysis'
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Style Analysis
          </button>
          {(sessionData.analysis as any)?.styleTips && (
            <button
              onClick={() => setActiveTab('tips')}
              className={`px-6 py-2 rounded-lg font-medium transition-all ${
                activeTab === 'tips'
                  ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Style Tips
            </button>
          )}
          <button
            onClick={() => setActiveTab('outfits')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'outfits'
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Outfit Ideas
            {sessionData.recommendations?.outfits && (
              <span className="ml-2 bg-white/20 px-2 py-0.5 rounded-full text-xs">
                {sessionData.recommendations.outfits.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'products'
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Product Picks
            {sessionData.recommendations?.products && (
              <span className="ml-2 bg-white/20 px-2 py-0.5 rounded-full text-xs">
                {sessionData.recommendations.products.length}
              </span>
            )}
          </button>
        </div>

        {/* Analysis Tab Content */}
        {activeTab === 'analysis' && (
          <div className="space-y-8">
            {/* Analyzed Photos */}
            {sessionData.photos && sessionData.photos.length > 0 && (
              <Card className="p-6">
                <h2 className="text-2xl font-semibold text-gray-900 mb-4">Your Photos</h2>
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {sessionData.photos.map((photo, index) => {
                    // New uploads are absolute GCS URLs; legacy rows may be
                    // relative /uploads/... paths pointing at the backend.
                    const src = /^https?:\/\//i.test(photo)
                      ? photo
                      : `${process.env.NEXT_PUBLIC_IMAGE_BASE_URL || ''}${photo}`;
                    return (
                    <div key={index} className="aspect-square rounded-lg overflow-hidden border-2 border-gray-200 hover:border-primary-400 transition-colors">
                      <img
                        src={src}
                        alt={`Analyzed photo ${index + 1}`}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          const target = e.target as HTMLImageElement;
                          target.style.display = 'none';
                        }}
                      />
                    </div>
                    );
                  })}
                </div>
              </Card>
            )}

            {/* Style Profile Card */}
            <Card className="p-6">
              <h2 className="text-2xl font-semibold text-gray-900 mb-6">Your Style Profile</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div>
                  <p className="text-sm text-gray-600 mb-1">Style Type</p>
                  <Badge variant="primary" className="text-lg px-4 py-2">
                    {sessionData.analysis.styleProfile}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Body Type</p>
                  <Badge variant="secondary" className="text-lg px-4 py-2">
                    {sessionData.analysis.bodyType || 'N/A'}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Skin Tone</p>
                  <Badge variant="secondary" className="text-lg px-4 py-2">
                    {sessionData.analysis.skinTone || 'N/A'}
                  </Badge>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-1">Season</p>
                  <Badge variant="secondary" className="text-lg px-4 py-2">
                    {sessionData.analysis.seasonType || 'N/A'}
                  </Badge>
                </div>
              </div>
            </Card>

            {/* Color Palette Card */}
            <Card className="p-6">
              <h2 className="text-2xl font-semibold text-gray-900 mb-6">Your Color Palette</h2>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-600 mb-3">Dominant Colors</p>
                  <div className="flex gap-3">
                    {sessionData.analysis.dominantColors?.map((color, idx) => (
                      <div key={idx} className="text-center">
                        <div
                          className="w-16 h-16 rounded-lg shadow-md border-2 border-white"
                          style={{ backgroundColor: color }}
                        />
                        <p className="text-xs text-gray-500 mt-1">{color}</p>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-sm text-gray-600 mb-3">Extended Palette</p>
                  <div className="flex flex-wrap gap-2">
                    {sessionData.analysis.colorPalette?.map((color, idx) => (
                      <div
                        key={idx}
                        className="w-10 h-10 rounded-full shadow-sm border-2 border-white"
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </Card>

            {/* Features Card */}
            {sessionData.analysis.features && (
              <Card className="p-6">
                <h2 className="text-2xl font-semibold text-gray-900 mb-6">Features</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Face Shape</p>
                    <p className="font-medium">{sessionData.analysis.features.faceShape || 'Not visible'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Hair Color</p>
                    <p className="font-medium">{sessionData.analysis.features.hairColor || 'Not visible'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Eye Color</p>
                    <p className="font-medium">{sessionData.analysis.features.eyeColor || 'Not visible'}</p>
                  </div>
                </div>
              </Card>
            )}

            {/* Recommendations Card */}
            {sessionData.analysis.recommendations && (
              <Card className="p-6">
                <h2 className="text-2xl font-semibold text-gray-900 mb-6">Style Recommendations</h2>
                <ul className="space-y-3">
                  {sessionData.analysis.recommendations.map((rec, idx) => (
                    <li key={idx} className="flex items-start gap-3">
                      <span className="text-primary-600 mt-1">✓</span>
                      <span className="text-gray-700">{rec}</span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            {/* Confidence Score */}
            {sessionData.analysis.confidence && (
              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">Analysis Confidence</h3>
                    <p className="text-sm text-gray-600">Based on photo quality and visibility</p>
                  </div>
                  <div className="text-3xl font-bold text-primary-600">
                    {sessionData.analysis.confidence}%
                  </div>
                </div>
              </Card>
            )}

            {/* Generate Recommendations CTA */}
            {!sessionData.recommendations && (
              <Card className="text-center py-12">
                <h3 className="text-2xl font-semibold text-gray-900 mb-4">
                  Ready for Personalized Recommendations?
                </h3>
                <p className="text-gray-600 mb-6 max-w-2xl mx-auto">
                  Get curated outfit ideas and product recommendations based on your unique style profile
                </p>
                <Button
                  onClick={handleGenerateRecommendations}
                  disabled={isGeneratingRecommendations}
                  isLoading={isGeneratingRecommendations}
                  className="px-8 py-3"
                >
                  {isGeneratingRecommendations ? 'Generating...' : 'Generate Recommendations'}
                </Button>
              </Card>
            )}
          </div>
        )}

        {/* Style Tips Tab Content */}
        {activeTab === 'tips' && (sessionData.analysis as any)?.styleTips && (
          <div className="space-y-6">
            {(() => {
              const tips = (sessionData.analysis as any).styleTips;
              type SuitEntry = string | { text: string; imageUrl?: string | null; purchaseUrl?: string | null };
              const getText = (s: SuitEntry) => (typeof s === 'string' ? s : s.text);
              const getImage = (s: SuitEntry) => (typeof s === 'string' ? null : s.imageUrl || null);
              const getHref = (s: SuitEntry) => (typeof s === 'string' ? null : s.purchaseUrl || null);

              const Section = ({
                title,
                icon,
                data,
              }: {
                title: string;
                icon: string;
                data: { suits?: SuitEntry[]; avoid?: string[]; why?: string } | null;
              }) => {
                if (!data || (!data.suits?.length && !data.avoid?.length)) return null;
                const hasImages = data.suits?.some((s) => getImage(s));
                return (
                  <Card className="p-6">
                    <h3 className="text-xl font-semibold text-gray-900 mb-4 flex items-center gap-2">
                      <span>{icon}</span> {title}
                    </h3>
                    {data.why && (
                      <p className="text-sm text-gray-600 italic mb-4">{data.why}</p>
                    )}
                    {data.suits && data.suits.length > 0 && (
                      <div className="mb-5">
                        <p className="text-sm font-semibold text-green-700 mb-3">✓ Works for you</p>
                        {hasImages ? (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                            {data.suits.map((s, i) => {
                              const img = getImage(s);
                              const href = getHref(s);
                              const label = getText(s);
                              const inner = (
                                <>
                                  <div className="aspect-square bg-gray-50 flex items-center justify-center overflow-hidden">
                                    {img ? (
                                      <img
                                        src={img}
                                        alt={label}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                        onError={(e) => {
                                          (e.target as HTMLImageElement).style.display = 'none';
                                        }}
                                      />
                                    ) : (
                                      <span className="text-3xl">✨</span>
                                    )}
                                  </div>
                                  <p className="text-xs text-gray-700 p-2 line-clamp-2 group-hover:text-primary-600">
                                    {label}
                                  </p>
                                </>
                              );
                              return href ? (
                                <a
                                  key={i}
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="group block rounded-lg overflow-hidden border border-gray-200 hover:border-primary-400 hover:shadow-md transition-all"
                                >
                                  {inner}
                                </a>
                              ) : (
                                <div
                                  key={i}
                                  className="group block rounded-lg overflow-hidden border border-gray-200"
                                >
                                  {inner}
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <ul className="space-y-1">
                            {data.suits.map((s, i) => (
                              <li key={i} className="text-sm text-gray-700 flex gap-2">
                                <span className="text-green-600">•</span>
                                <span>{getText(s)}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                    {data.avoid && data.avoid.length > 0 && (
                      <div>
                        <p className="text-sm font-semibold text-rose-700 mb-2">✗ Avoid</p>
                        <ul className="space-y-1">
                          {data.avoid.map((s, i) => (
                            <li key={i} className="text-sm text-gray-700 flex gap-2">
                              <span className="text-rose-600">•</span>
                              <span>{s}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </Card>
                );
              };

              return (
                <>
                  <Section title="Hairstyle" icon="✂️" data={tips.hairstyle} />
                  <Section title="Eyewear" icon="🕶️" data={tips.eyewear} />
                  <Section title="Jewelry" icon="💎" data={tips.jewelry} />
                  {tips.makeup && (
                    <>
                      <Section title="Lip Colors" icon="💄" data={tips.makeup.lips} />
                      <Section title="Eye Makeup" icon="👁️" data={tips.makeup.eyes} />
                      {tips.makeup.complexion && (
                        <Card className="p-6">
                          <h3 className="text-xl font-semibold text-gray-900 mb-2 flex items-center gap-2">
                            <span>✨</span> Complexion
                          </h3>
                          <p className="text-sm text-gray-700">{tips.makeup.complexion}</p>
                        </Card>
                      )}
                    </>
                  )}
                </>
              );
            })()}
          </div>
        )}

        {/* Outfits Tab Content - UPDATED with images and shopping links */}
        {activeTab === 'outfits' && (
          <div>
            {sessionData.recommendations?.outfits && sessionData.recommendations.outfits.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {sessionData.recommendations.outfits.map((outfit) => (
                  <Card key={outfit.id} className="overflow-hidden">
                    {/* Outfit Image */}
                    {outfit.imageUrl && (
                      <div className="aspect-video bg-gradient-to-br from-primary-100 to-primary-100 relative">
                        <img
                          src={outfit.imageUrl}
                          alt={outfit.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    
                    <div className="p-6">
                      <h3 className="text-xl font-semibold text-gray-900 mb-2">{outfit.name}</h3>
                      <p className="text-gray-600 mb-4">{outfit.description}</p>
                      
                      {/* Items with shopping links */}
                      <div className="space-y-3">
                        <div>
                          <p className="text-sm text-gray-500 mb-3">Items (click to shop):</p>
                          {/* Grid of product thumbnails when available, otherwise a bullet list */}
                          {(outfit as any).itemDetails && (outfit as any).itemDetails.some((d: any) => d.imageUrl) ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                              {(outfit as any).itemDetails.map((item: any, idx: number) => (
                                <a
                                  key={idx}
                                  href={item.purchaseUrl || getOutfitItemLink(item.name)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="group block rounded-lg overflow-hidden border border-gray-200 hover:border-primary-400 hover:shadow-md transition-all"
                                >
                                  <div className="aspect-square bg-gray-50 flex items-center justify-center">
                                    {item.imageUrl ? (
                                      <img
                                        src={item.imageUrl}
                                        alt={item.name}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                        onError={(e) => {
                                          (e.target as HTMLImageElement).style.display = 'none';
                                        }}
                                      />
                                    ) : (
                                      <span className="text-3xl">🛍️</span>
                                    )}
                                  </div>
                                  <p className="text-xs text-gray-700 p-2 line-clamp-2 group-hover:text-primary-600">
                                    {item.name}
                                  </p>
                                </a>
                              ))}
                            </div>
                          ) : (
                            <ul className="space-y-2">
                              {outfit.items.map((item, idx) => (
                                <li key={idx} className="flex items-center gap-2">
                                  <span className="text-primary-500">•</span>
                                  <a
                                    href={getOutfitItemLink(item)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-gray-700 hover:text-primary-600 hover:underline transition-colors"
                                  >
                                    {item}
                                  </a>
                                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                  </svg>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        
                        {/* Tags */}
                        <div className="flex gap-2 flex-wrap">
                          <Badge variant="secondary">{outfit.occasion}</Badge>
                          <Badge variant="secondary">{outfit.season}</Badge>
                        </div>
                        
                        {/* Style Notes */}
                        {outfit.styleNotes && (
                          <p className="text-sm text-primary-600 italic">{outfit.styleNotes}</p>
                        )}

                        {/* Hairdo Suggestion */}
                        {(outfit as any).hairdoSuggestion && (
                          <div className="pt-3 border-t border-gray-100">
                            <p className="text-xs font-semibold text-gray-500 mb-1">💇 Try this hair with this look</p>
                            <p className="text-sm font-medium text-gray-900">{(outfit as any).hairdoSuggestion.name}</p>
                            <p className="text-xs text-gray-600 mb-2">{(outfit as any).hairdoSuggestion.description}</p>
                            {(outfit as any).hairdoSuggestion.searchQuery && (
                              <a
                                href={`https://www.youtube.com/results?search_query=${encodeURIComponent((outfit as any).hairdoSuggestion.searchQuery)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800 font-medium"
                              >
                                <span>▶</span> Watch tutorial on YouTube
                              </a>
                            )}
                          </div>
                        )}

                        {/* Shop Links — multi-platform when user has non-Western preference */}
                        <div className="pt-4 border-t border-gray-100">
                          {(outfit as any).shopLinks && (outfit as any).shopLinks.length > 1 ? (
                            <div>
                              <p className="text-xs text-gray-500 mb-2 font-medium">Shop this look on:</p>
                              <div className="flex flex-wrap gap-2">
                                {(outfit as any).shopLinks.map((link: any, idx: number) => (
                                  <a
                                    key={idx}
                                    href={link.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all bg-gray-100 hover:bg-purple-100 text-gray-800 hover:text-purple-800 border border-gray-200 hover:border-purple-300"
                                  >
                                    <span>{link.icon}</span>
                                    {link.label}
                                  </a>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <a
                              href={outfit.shopAllUrl || createAmazonSearchUrl(outfit.items.join(' '))}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-2 bg-gradient-to-r from-primary-600 to-primary-500 text-white px-4 py-2 rounded-lg hover:from-primary-700 hover:to-primary-400 transition-all text-sm font-medium"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                              </svg>
                              Shop This Look on Amazon
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="text-center py-12">
                <div className="text-6xl mb-4">👔</div>
                <h3 className="text-2xl font-semibold text-gray-900 mb-2">
                  No Outfit Recommendations Yet
                </h3>
                <p className="text-gray-600 mb-4">
                  Generate personalized outfit recommendations based on your style analysis
                </p>
                {isGeneratingRecommendations && (
                  <div className="mb-6 bg-primary-50 border border-primary-200 rounded-lg p-4 max-w-md mx-auto">
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <LoadingSpinner size="sm" />
                      <span className="text-primary-900 font-medium">Creating your recommendations...</span>
                    </div>
                    <p className="text-sm text-primary-700">
                      Our AI is curating outfits and products just for you. This may take 30-45 seconds.
                    </p>
                  </div>
                )}
                <Button
                  onClick={handleGenerateRecommendations}
                  disabled={isGeneratingRecommendations}
                  isLoading={isGeneratingRecommendations}
                >
                  {isGeneratingRecommendations ? 'Generating...' : 'Generate Recommendations'}
                </Button>
              </Card>
            )}
          </div>
        )}

        {/* Products Tab Content - UPDATED with clickable Amazon links */}
        {activeTab === 'products' && (
          <div>
            {sessionData.recommendations?.products && sessionData.recommendations.products.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {sessionData.recommendations.products.map((product) => (
                  <a
                    key={product.id}
                    href={getProductAmazonLink(product)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block group"
                  >
                    <Card className="overflow-hidden h-full hover:shadow-xl hover:-translate-y-1 transition-all duration-200 cursor-pointer">
                      {/* Product Image */}
                      {product.imageUrl ? (
                        <div className="aspect-square bg-gray-100 relative overflow-hidden">
                          <img
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                      ) : (
                        <div className="aspect-square bg-gradient-to-br from-primary-100 to-primary-100 flex items-center justify-center">
                          <span className="text-6xl">🛍️</span>
                        </div>
                      )}
                      
                      <div className="p-4">
                        {/* Brand */}
                        {product.brand && (
                          <p className="text-sm text-gray-500">{product.brand}</p>
                        )}
                        
                        {/* Name */}
                        <h3 className="font-semibold text-gray-900 group-hover:text-primary-600 transition-colors">
                          {product.name}
                        </h3>
                        
                        {/* Description */}
                        {product.description && (
                          <p className="text-sm text-gray-600 mt-1 line-clamp-2">{product.description}</p>
                        )}
                        
                        {/* Price */}
                        {product.price ? (
                          <p className="text-lg font-bold text-primary-600 mt-2">
                            ${product.price.toFixed(2)}
                          </p>
                        ) : product.priceRange && (
                          <p className="text-lg font-bold text-primary-600 mt-2">
                            {product.priceRange}
                          </p>
                        )}
                        
                        {/* Rating */}
                        {product.rating && (
                          <div className="flex items-center gap-1 mt-2">
                            <span className="text-yellow-500">★</span>
                            <span className="text-sm text-gray-600">{product.rating}</span>
                          </div>
                        )}
                        
                        {/* Priority Badge */}
                        {product.priority && (
                          <Badge 
                            variant={product.priority === 'Essential' ? 'primary' : 'secondary'} 
                            className="mt-2"
                          >
                            {product.priority}
                          </Badge>
                        )}
                        
                        {/* Category */}
                        <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between">
                          <Badge variant="secondary" className="text-xs">
                            {product.category}
                          </Badge>
                          <span className="text-primary-600 text-sm font-medium group-hover:underline">
                            Shop Now
                          </span>
                        </div>
                      </div>
                    </Card>
                  </a>
                ))}
              </div>
            ) : (
              <Card className="text-center py-12">
                <div className="text-6xl mb-4">🛍️</div>
                <h3 className="text-2xl font-semibold text-gray-900 mb-2">
                  No Product Recommendations Yet
                </h3>
                <p className="text-gray-600 mb-6">
                  Get personalized product picks that match your style
                </p>
                <Button
                  onClick={handleGenerateRecommendations}
                  disabled={isGeneratingRecommendations}
                  isLoading={isGeneratingRecommendations}
                >
                  Generate Recommendations
                </Button>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
    </>
  );
}
