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

export default function HistoryPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<StyleSession[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check authentication
    const token = getToken();
    if (!token) {
      router.push('/login');
      return;
    }
    fetchHistory();
  }, [router]);

  const fetchHistory = async () => {
    try {
      const response = await axios.get(getApiUrl('user/sessions'), {
        headers: getAuthHeaders()
      });
      setSessions(response.data.data.sessions || []);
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
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-primary-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Your Style History
          </h1>
          <p className="text-lg text-gray-600">
            View your past style analyses and recommendations
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-red-800">{error}</p>
          </div>
        )}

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
                <div className="aspect-video bg-gradient-to-br from-primary-100 to-primary-100 relative">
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
                    <div className="absolute top-2 right-2 bg-white/90 px-2 py-1 rounded-full text-xs font-medium text-primary-600">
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

        {sessions.length > 0 && (
          <div className="mt-8 text-center">
            <Button 
              onClick={() => router.push('/analyze')}
              variant="primary"
            >
              Start New Analysis
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}