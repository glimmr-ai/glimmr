'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import { getAuthHeaders } from '@/lib/api';
import { getApiUrl } from '@/lib/api-config';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Button from '@/components/ui/Button';

export default function NailResultsPage() {
  const params = useParams();
  const router = useRouter();
  const designId = params.designId as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [designData, setDesignData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'designs' | 'products' | 'salons'>('designs');
  const [selectedDesignIndex, setSelectedDesignIndex] = useState(0);

  useEffect(() => {
    const fetchDesign = async () => {
      try {
        const response = await axios.get(getApiUrl(`nails/design/${designId}`), {
          headers: getAuthHeaders()
        });
        setDesignData(response.data.data);
        setLoading(false);
      } catch (err: any) {
        console.error('Failed to load nail design:', err);
        setError(err.response?.data?.message || 'Failed to load nail design');
        setLoading(false);
      }
    };

    if (designId) {
      fetchDesign();
    }
  }, [designId]);

  const handleRegenerate = async (index: number) => {
    try {
      const response = await axios.post(
        getApiUrl(`nails/design/${designId}/regenerate`),
        { designIndex: index },
        { headers: getAuthHeaders() }
      );

      // Update the image URL
      const updatedData = { ...designData };
      updatedData.suggestedDesigns[index].imageUrl = response.data.data.imageUrl;
      setDesignData(updatedData);
    } catch (err: any) {
      console.error('Failed to regenerate:', err);
      alert('Failed to regenerate design. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !designData) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-red-600 mb-4">{error || 'Design not found'}</p>
          <Button onClick={() => router.push('/nails')}>Try Again</Button>
        </div>
      </div>
    );
  }

  const currentDesign = designData.suggestedDesigns[selectedDesignIndex];

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-50 via-white to-purple-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">💅 Your Nail Designs</h1>
          <p className="text-gray-600">AI-generated designs personalized just for you</p>
        </div>

        {/* Tabs */}
        <div className="flex justify-center gap-4 mb-8">
          <button
            onClick={() => setActiveTab('designs')}
            className={`px-6 py-3 rounded-lg font-semibold transition-all ${
              activeTab === 'designs'
                ? 'bg-pink-500 text-white'
                : 'bg-white text-gray-600 hover:bg-pink-50'
            }`}
          >
            Designs ({designData.suggestedDesigns?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`px-6 py-3 rounded-lg font-semibold transition-all ${
              activeTab === 'products'
                ? 'bg-pink-500 text-white'
                : 'bg-white text-gray-600 hover:bg-pink-50'
            }`}
          >
            Products ({designData.productRecommendations?.length || 0})
          </button>
          <button
            onClick={() => setActiveTab('salons')}
            className={`px-6 py-3 rounded-lg font-semibold transition-all ${
              activeTab === 'salons'
                ? 'bg-pink-500 text-white'
                : 'bg-white text-gray-600 hover:bg-pink-50'
            }`}
          >
            Salons ({designData.salonRecommendations?.length || 0})
          </button>
        </div>

        {/* Designs Tab */}
        {activeTab === 'designs' && (
          <div className="space-y-8">
            {/* Main Design Display */}
            <div className="bg-white rounded-2xl shadow-xl p-8">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Image */}
                <div>
                  {currentDesign.imageUrl ? (
                    <img
                      src={currentDesign.imageUrl}
                      alt={currentDesign.title}
                      className="w-full rounded-lg shadow-lg"
                    />
                  ) : (
                    <div className="w-full aspect-square bg-gray-200 rounded-lg flex items-center justify-center">
                      <p className="text-gray-500">Generating image...</p>
                    </div>
                  )}
                  <button
                    onClick={() => handleRegenerate(selectedDesignIndex)}
                    className="mt-4 w-full py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600"
                  >
                    🔄 Regenerate This Design
                  </button>
                </div>

                {/* Details */}
                <div>
                  <h2 className="text-3xl font-bold text-gray-900 mb-4">{currentDesign.title}</h2>
                  <p className="text-gray-700 mb-6">{currentDesign.description}</p>

                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">Why This Works</h3>
                      <p className="text-gray-600">{currentDesign.reasoning}</p>
                    </div>

                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">Color Palette</h3>
                      <div className="flex gap-2">
                        {currentDesign.colorPalette?.map((color: string, idx: number) => (
                          <div
                            key={idx}
                            className="w-12 h-12 rounded-full border-2 border-gray-300"
                            style={{ backgroundColor: color }}
                            title={color}
                          />
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">Techniques</h3>
                      <div className="flex flex-wrap gap-2">
                        {currentDesign.techniques?.map((technique: string, idx: number) => (
                          <span
                            key={idx}
                            className="px-3 py-1 bg-pink-100 text-pink-700 rounded-full text-sm"
                          >
                            {technique}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-4">
                      <div>
                        <p className="text-sm text-gray-500">Difficulty</p>
                        <p className="font-semibold capitalize">{currentDesign.difficultyLevel}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">Best For</p>
                        <p className="font-semibold">{currentDesign.bestFor}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Other Design Options */}
            {designData.suggestedDesigns?.length > 1 && (
              <div>
                <h3 className="text-2xl font-bold text-gray-900 mb-4">Other Options</h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  {designData.suggestedDesigns.map((design: any, idx: number) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedDesignIndex(idx)}
                      className={`p-4 rounded-lg border-2 transition-all ${
                        selectedDesignIndex === idx
                          ? 'border-pink-500 bg-pink-50'
                          : 'border-gray-200 hover:border-pink-300'
                      }`}
                    >
                      {design.imageUrl ? (
                        <img src={design.imageUrl} alt={design.title} className="w-full rounded mb-2" />
                      ) : (
                        <div className="w-full aspect-square bg-gray-200 rounded mb-2" />
                      )}
                      <p className="text-sm font-semibold text-gray-900">{design.title}</p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Products Tab */}
        {activeTab === 'products' && (
          <div className="bg-white rounded-2xl shadow-xl p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Recommended Products</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {designData.productRecommendations?.map((product: any, idx: number) => (
                <div key={idx} className="border border-gray-200 rounded-lg p-4">
                  {product.hexCode && (
                    <div
                      className="w-full h-24 rounded-lg mb-4 border border-gray-300"
                      style={{ backgroundColor: product.hexCode }}
                    />
                  )}
                  <h3 className="font-semibold text-gray-900 mb-1">{product.name}</h3>
                  <p className="text-sm text-gray-600 mb-2">{product.brand}</p>
                  <p className="text-lg font-bold text-pink-600 mb-3">
                    ${product.price?.amount?.toFixed(2)}
                  </p>
                  {product.amazonLinks?.[0] && (
                    <a
                      href={product.amazonLinks[0].url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full py-2 bg-orange-500 text-white text-center rounded-lg hover:bg-orange-600"
                    >
                      View on Amazon
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Salons Tab */}
        {activeTab === 'salons' && (
          <div className="bg-white rounded-2xl shadow-xl p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Nearby Nail Salons</h2>
            {designData.salonRecommendations?.length > 0 ? (
              <div className="space-y-4">
                {designData.salonRecommendations.map((salon: any, idx: number) => (
                  <div key={idx} className="border border-gray-200 rounded-lg p-6">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-xl font-semibold text-gray-900 mb-1">{salon.name}</h3>
                        <p className="text-gray-600 mb-2">{salon.address}</p>
                        {salon.phone && <p className="text-gray-600 mb-2">📞 {salon.phone}</p>}
                        <div className="flex items-center gap-4 mb-2">
                          {salon.rating > 0 && (
                            <span className="text-yellow-500">
                              ⭐ {salon.rating.toFixed(1)}
                            </span>
                          )}
                          {salon.distance && (
                            <span className="text-gray-600">
                              📍 {salon.distance.toFixed(1)} miles
                            </span>
                          )}
                        </div>
                      </div>
                      {salon.photoUrl && (
                        <img
                          src={salon.photoUrl}
                          alt={salon.name}
                          className="w-24 h-24 rounded-lg object-cover"
                        />
                      )}
                    </div>
                    {salon.googleMapsUrl && (
                      <a
                        href={salon.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                      >
                        Get Directions
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-600 text-center py-8">
                No salons found. Enable location on the input page to see nearby salons.
              </p>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-4 justify-center mt-8">
          <Button
            onClick={() => router.push('/nails')}
            className="bg-pink-500 text-white px-8 py-3 rounded-lg hover:bg-pink-600"
          >
            Create Another Design
          </Button>
          <Button
            onClick={() => router.push('/history')}
            variant="secondary"
            className="bg-white border-2 border-pink-500 text-pink-600 px-8 py-3 rounded-lg hover:bg-pink-50"
          >
            View History
          </Button>
        </div>
      </div>
    </div>
  );
}
