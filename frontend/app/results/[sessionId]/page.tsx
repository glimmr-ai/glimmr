'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';

// Import components - make sure these match how they're exported
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';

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
}

interface ProductRecommendation {
  id: string;
  name: string;
  brand: string;
  price: number;
  category: string;
  imageUrl: string;
  purchaseUrl: string;
  description?: string;
  colors?: string[];
  sizes?: string[];
  rating?: number;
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

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;

  const [sessionData, setSessionData] = useState<SessionData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'analysis' | 'outfits' | 'products'>('analysis');
  const [isGeneratingRecommendations, setIsGeneratingRecommendations] = useState(false);

  useEffect(() => {
    if (sessionId) {
      fetchSessionResults();
    }
  }, [sessionId]);

  const fetchSessionResults = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`http://localhost:5000/api/analysis/session/${sessionId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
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
      const token = localStorage.getItem('token');
      console.log('Generating recommendations for session:', sessionId);
      
      const response = await axios.post(
        `http://localhost:5000/api/recommendations/generate/${sessionId}`,
        {},
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );
      console.log('Recommendations response:', response.data);
      setSessionData(response.data.data.session);
      setActiveTab('outfits');
    } catch (err: any) {
      console.error('Failed to generate recommendations:', err);
      console.error('Error response:', err.response?.data);
      setError(err.response?.data?.message || 'Failed to generate recommendations');
    } finally {
      setIsGeneratingRecommendations(false);
    }
  };

  const handleNewAnalysis = () => {
    router.push('/analyze');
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
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-pink-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <h1 className="text-4xl font-bold text-gray-900">
              Your Style Analysis
            </h1>
            <Button variant="secondary" onClick={handleNewAnalysis}>
              New Analysis
            </Button>
          </div>
          <p className="text-gray-600">
            Analyzed on {new Date(sessionData.createdAt).toLocaleDateString('en-US', {
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            })}
          </p>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-sm p-2 mb-8 inline-flex gap-2">
          <button
            onClick={() => setActiveTab('analysis')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'analysis'
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Style Analysis
          </button>
          <button
            onClick={() => setActiveTab('outfits')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'outfits'
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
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
                ? 'bg-gradient-to-r from-purple-600 to-pink-600 text-white'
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
                    <p className="font-medium">{sessionData.analysis.features.faceShape}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Hair Color</p>
                    <p className="font-medium">{sessionData.analysis.features.hairColor}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Eye Color</p>
                    <p className="font-medium">{sessionData.analysis.features.eyeColor}</p>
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
                      <span className="text-purple-600 mt-1">✓</span>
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
                  <div className="text-3xl font-bold text-purple-600">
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

        {/* Outfits Tab Content */}
        {activeTab === 'outfits' && (
          <div>
            {sessionData.recommendations?.outfits && sessionData.recommendations.outfits.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {sessionData.recommendations.outfits.map((outfit) => (
                  <Card key={outfit.id} className="p-6">
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">{outfit.name}</h3>
                    <p className="text-gray-600 mb-4">{outfit.description}</p>
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm text-gray-500 mb-1">Items:</p>
                        <ul className="list-disc list-inside text-gray-700">
                          {outfit.items.map((item, idx) => (
                            <li key={idx}>{item}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="flex gap-2">
                        <Badge variant="secondary">{outfit.occasion}</Badge>
                        <Badge variant="secondary">{outfit.season}</Badge>
                      </div>
                      {outfit.styleNotes && (
                        <p className="text-sm text-purple-600 italic">{outfit.styleNotes}</p>
                      )}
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
                <p className="text-gray-600 mb-6">
                  Generate personalized outfit recommendations based on your style analysis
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

        {/* Products Tab Content */}
        {activeTab === 'products' && (
          <div>
            {sessionData.recommendations?.products && sessionData.recommendations.products.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {sessionData.recommendations.products.map((product) => (
                  <Card key={product.id} className="overflow-hidden">
                    {product.imageUrl && (
                      <div className="aspect-square bg-gray-100">
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-4">
                      <p className="text-sm text-gray-500">{product.brand}</p>
                      <h3 className="font-semibold text-gray-900">{product.name}</h3>
                      <p className="text-lg font-bold text-purple-600 mt-2">
                        ${product.price}
                      </p>
                      {product.rating && (
                        <div className="flex items-center gap-1 mt-2">
                          <span className="text-yellow-500">★</span>
                          <span className="text-sm text-gray-600">{product.rating}</span>
                        </div>
                      )}
                    </div>
                  </Card>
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
  );
}