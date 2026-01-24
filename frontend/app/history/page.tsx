"use client";

// This file was updated for the new neutral color scheme

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { getToken, getAuthHeaders } from '@/lib/api';
import Card from '@/components/ui/Card';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import { getApiUrl } from '@/lib/api-config';

interface StyleSession {
  _id: string;
  createdAt: string;
  analysis: {
    dominantColors: string[];
    styleProfile: string;
    bodyType?: string;
    confidence?: number;
  };
  recommendations?: {
    outfits: any[];
    products: any[];
  };
  photos: string[];
}

interface HennaDesign {
  _id: string;
  createdAt: string;
  bodyPart: string;
  complexity: string;
  culturalSignificance: string;
  primaryImage: string;
  title: string;
  culturalOrigin: string;
  designCount: number;
}

interface NailDesign {
  _id: string;
  createdAt: string;
  nailShape: string;
  nailLength: string;
  designStyle: string;
  primaryImage: string;
  title: string;
  style: string;
  designCount: number;
}

type TabType = 'style' | 'nails' | 'henna';

export default function HistoryPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabType>('style');
  const [sessions, setSessions] = useState<StyleSession[]>([]);
  const [hennaDesigns, setHennaDesigns] = useState<HennaDesign[]>([]);
  const [nailDesigns, setNailDesigns] = useState<NailDesign[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check authentication
    const token = getToken();
    if (!token) {
      router.push('/login');
      return;
    }
    fetchAllHistory();
  }, [router]);

  const fetchAllHistory = async () => {
    setIsLoading(true);
    try {
      const [styleRes, hennaRes, nailRes] = await Promise.allSettled([
        axios.get(getApiUrl('user/sessions'), { headers: getAuthHeaders() }),
        axios.get(getApiUrl('henna/my-designs'), { headers: getAuthHeaders() }),
        axios.get(getApiUrl('nails/my-designs'), { headers: getAuthHeaders() })
      ]);

      if (styleRes.status === 'fulfilled') {
        setSessions(styleRes.value.data.data.sessions || []);
      }
      if (hennaRes.status === 'fulfilled') {
        setHennaDesigns(hennaRes.value.data.data.designs || []);
      }
      if (nailRes.status === 'fulfilled') {
        setNailDesigns(nailRes.value.data.data.designs || []);
      }
    } catch (err: any) {
      console.error('Failed to load history:', err);
      setError(err.response?.data?.message || 'Failed to load history');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSessionClick = (sessionId: string) => {
    router.push(`/results/${sessionId}`);
  };

  const handleHennaClick = (designId: string) => {
    router.push(`/henna/results/${designId}`);
  };

  const handleNailClick = (designId: string) => {
    router.push(`/nails/results/${designId}`);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cover bg-center bg-fixed relative pt-24 pb-12 px-4 sm:px-6 lg:px-8" style={{
      backgroundImage: 'url(/vanitybg.png)',
      imageRendering: 'crisp-edges',
      background: 'url(/vanitybg.png) center center / cover fixed'
    }}>
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-black mb-2" style={{
            textShadow: '0 2px 6px rgba(0,0,0,0.15)'
          }}>
            Your Design History
          </h1>
          <p className="text-lg font-semibold text-black" style={{
            textShadow: '0 1px 3px rgba(0,0,0,0.1)'
          }}>
            View your past style analyses, nail designs, and henna creations
          </p>
        </div>

        {/* Tabs */}
        <div className="flex space-x-1 mb-8 bg-white/10 backdrop-blur-lg p-1 rounded-xl w-fit border border-white/20">
          <button
            onClick={() => setActiveTab('style')}
            className={`px-6 py-2 rounded-lg font-bold transition-all ${
              activeTab === 'style'
                ? 'bg-white/90 text-purple-600 shadow-lg'
                : 'text-black hover:bg-white/20'
            }`}
          >
            Style Analysis ({sessions.length})
          </button>
          <button
            onClick={() => setActiveTab('nails')}
            className={`px-6 py-2 rounded-lg font-bold transition-all ${
              activeTab === 'nails'
                ? 'bg-white/90 text-pink-600 shadow-lg'
                : 'text-black hover:bg-white/20'
            }`}
          >
            Nail Designs ({nailDesigns.length})
          </button>
          <button
            onClick={() => setActiveTab('henna')}
            className={`px-6 py-2 rounded-lg font-bold transition-all ${
              activeTab === 'henna'
                ? 'bg-white/90 text-orange-600 shadow-lg'
                : 'text-black hover:bg-white/20'
            }`}
          >
            Henna Designs ({hennaDesigns.length})
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-800">{error}</p>
          </div>
        )}

        {/* Style Analysis Tab */}
        {activeTab === 'style' && (
          <>
            {sessions.length === 0 ? (
              <Card className="text-center py-12">
                <div className="max-w-md mx-auto">
                  <div className="text-6xl mb-4">📸</div>
                  <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                    No Style Sessions Yet
                  </h2>
                  <p className="text-gray-600 mb-6">
                    Start your style journey by analyzing your first photos
                  </p>
                  <Button onClick={() => router.push('/analyze')}>
                    Analyze Your Style
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {sessions.map((session) => (
                  <Card
                    key={session._id}
                    onClick={() => handleSessionClick(session._id)}
                    className="cursor-pointer hover:shadow-xl transition-all duration-200 transform hover:scale-105 overflow-hidden"
                  >
                    <div className="aspect-video bg-gradient-to-br from-purple-100 to-pink-100 relative">
                      {session.photos && session.photos.length > 0 ? (
                        <img
                          src={`${process.env.NEXT_PUBLIC_IMAGE_BASE_URL || ''}${session.photos[0]}`}
                          alt="Session preview"
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <span className="text-4xl">👗</span>
                        </div>
                      )}
                      {session.analysis?.confidence && (
                        <div className="absolute top-2 right-2 bg-white/90 px-2 py-1 rounded-full text-xs font-medium text-purple-600">
                          {session.analysis.confidence}% match
                        </div>
                      )}
                    </div>

                    <div className="p-4">
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {formatDate(session.createdAt)}
                        </h3>
                        <Badge variant="primary">
                          {session.photos?.length || 0} photos
                        </Badge>
                      </div>

                      {session.analysis && (
                        <div className="space-y-3">
                          {session.analysis.styleProfile && (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-gray-600">Style:</span>
                              <Badge variant="secondary">
                                {session.analysis.styleProfile}
                              </Badge>
                            </div>
                          )}

                          {session.analysis.dominantColors && session.analysis.dominantColors.length > 0 && (
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-gray-600">Colors:</span>
                              <div className="flex gap-1">
                                {session.analysis.dominantColors.slice(0, 4).map((color, idx) => (
                                  <div
                                    key={idx}
                                    className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                                    style={{ backgroundColor: color }}
                                    title={color}
                                  />
                                ))}
                              </div>
                            </div>
                          )}

                          {session.recommendations && (
                            <div className="pt-2 border-t border-gray-200">
                              <span className="text-sm text-gray-600">
                                {session.recommendations.outfits?.length || 0} outfits • {' '}
                                {session.recommendations.products?.length || 0} products
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}

        {/* Nail Designs Tab */}
        {activeTab === 'nails' && (
          <>
            {nailDesigns.length === 0 ? (
              <Card className="text-center py-12">
                <div className="max-w-md mx-auto">
                  <div className="text-6xl mb-4">💅</div>
                  <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                    No Nail Designs Yet
                  </h2>
                  <p className="text-gray-600 mb-6">
                    Create your first AI-generated nail art design
                  </p>
                  <Button onClick={() => router.push('/nails')}>
                    Create Nail Design
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {nailDesigns.map((design) => (
                  <Card
                    key={design._id}
                    onClick={() => handleNailClick(design._id)}
                    className="cursor-pointer hover:shadow-xl transition-all duration-200 transform hover:scale-105 overflow-hidden"
                  >
                    <div className="aspect-video bg-gradient-to-br from-pink-100 to-rose-100 relative">
                      {design.primaryImage ? (
                        <img
                          src={design.primaryImage}
                          alt={design.title}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <span className="text-4xl">💅</span>
                        </div>
                      )}
                      {design.designCount > 1 && (
                        <div className="absolute top-2 right-2 bg-white/90 px-2 py-1 rounded-full text-xs font-medium text-pink-600">
                          {design.designCount} designs
                        </div>
                      )}
                    </div>

                    <div className="p-4">
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="text-lg font-semibold text-gray-900 line-clamp-1">
                          {design.title}
                        </h3>
                      </div>
                      <p className="text-sm text-gray-500 mb-2">{formatDate(design.createdAt)}</p>
                      <div className="flex flex-wrap gap-2">
                        {design.nailShape && (
                          <Badge variant="secondary">{design.nailShape}</Badge>
                        )}
                        {design.designStyle && (
                          <Badge variant="primary">{design.designStyle}</Badge>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}

        {/* Henna Designs Tab */}
        {activeTab === 'henna' && (
          <>
            {hennaDesigns.length === 0 ? (
              <Card className="text-center py-12">
                <div className="max-w-md mx-auto">
                  <div className="text-6xl mb-4">🎨</div>
                  <h2 className="text-2xl font-semibold text-gray-900 mb-2">
                    No Henna Designs Yet
                  </h2>
                  <p className="text-gray-600 mb-6">
                    Create your first AI-generated mehndi design
                  </p>
                  <Button onClick={() => router.push('/henna')}>
                    Create Henna Design
                  </Button>
                </div>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {hennaDesigns.map((design) => (
                  <Card
                    key={design._id}
                    onClick={() => handleHennaClick(design._id)}
                    className="cursor-pointer hover:shadow-xl transition-all duration-200 transform hover:scale-105 overflow-hidden"
                  >
                    <div className="aspect-video bg-gradient-to-br from-orange-100 to-amber-100 relative">
                      {design.primaryImage ? (
                        <img
                          src={design.primaryImage}
                          alt={design.title}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-400">
                          <span className="text-4xl">🎨</span>
                        </div>
                      )}
                      {design.designCount > 1 && (
                        <div className="absolute top-2 right-2 bg-white/90 px-2 py-1 rounded-full text-xs font-medium text-orange-600">
                          {design.designCount} designs
                        </div>
                      )}
                    </div>

                    <div className="p-4">
                      <div className="flex justify-between items-start mb-3">
                        <h3 className="text-lg font-semibold text-gray-900 line-clamp-1">
                          {design.title}
                        </h3>
                      </div>
                      <p className="text-sm text-gray-500 mb-2">{formatDate(design.createdAt)}</p>
                      <div className="flex flex-wrap gap-2">
                        {design.bodyPart && (
                          <Badge variant="secondary">{design.bodyPart}</Badge>
                        )}
                        {design.culturalOrigin && (
                          <Badge variant="primary">{design.culturalOrigin}</Badge>
                        )}
                        {design.complexity && (
                          <span className="text-xs text-gray-500">{design.complexity}</span>
                        )}
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </>
        )}

        {/* Action Button */}
        <div className="mt-8 text-center">
          <button
            onClick={() => {
              if (activeTab === 'style') router.push('/analyze');
              else if (activeTab === 'nails') router.push('/nails');
              else router.push('/henna');
            }}
            className="px-8 py-4 font-bold text-xl rounded-2xl transition-all transform hover:scale-[1.02] hover:-translate-y-1 shadow-lg"
            style={{
              background: 'linear-gradient(to right, #be185d, #7e22ce)',
              color: '#ffffff',
              opacity: 1
            }}
          >
            {activeTab === 'style' && '✨ Start New Analysis'}
            {activeTab === 'nails' && '💅 Create New Nail Design'}
            {activeTab === 'henna' && '🎨 Create New Henna Design'}
          </button>
        </div>
      </div>
    </div>
  );
}