'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import axios from 'axios';
import { getAuthHeaders } from '@/lib/api';
import { getApiUrl } from '@/lib/api-config';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Button from '@/components/ui/Button';
import NailCustomizerPanel, { NailCustomizationData } from '@/components/nails/CustomizerPanel';

export default function NailResultsPage() {
  const params = useParams();
  const router = useRouter();
  const designId = params.designId as string;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [designData, setDesignData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'designs' | 'products' | 'salons'>('designs');
  const [selectedDesignIndex, setSelectedDesignIndex] = useState(0);
  const [userRatings, setUserRatings] = useState<Record<number, string>>({});
  const [isRating, setIsRating] = useState(false);
  const [regenerating, setRegenerating] = useState<number | null>(null);
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);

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

  useEffect(() => {
    if (designId) {
      fetchDesign();
    }
  }, [designId]);

  const handleRegenerate = async (index: number) => {
    setRegenerating(index);
    try {
      await new Promise(resolve => setTimeout(resolve, 100));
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
    } finally {
      setRegenerating(null);
    }
  };

  const handleRating = async (rating: 'like' | 'neutral' | 'dislike') => {
    const currentDesign = designData.suggestedDesigns[selectedDesignIndex];

    if (!currentDesign.imageUrl) {
      alert('Please wait for the image to finish generating before rating.');
      return;
    }

    setIsRating(true);
    try {
      const ratingType = rating === 'dislike' ? 'dislike' : 'like';
      const starRating = rating === 'like' ? 5 : rating === 'neutral' ? 3 : 1;

      await axios.post(
        getApiUrl('ratings'),
        {
          designId: designId,
          designType: 'nails',
          imageUrl: currentDesign.imageUrl,
          ratingType: ratingType,
          starRating: starRating,
          designMetadata: {
            title: currentDesign.title,
            description: currentDesign.description,
            colorPalette: currentDesign.colorPalette,
            techniques: currentDesign.techniques
          }
        },
        { headers: getAuthHeaders() }
      );

      setUserRatings(prev => ({ ...prev, [selectedDesignIndex]: rating }));
      setTimeout(() => {
        setUserRatings(prev => {
          const updated = { ...prev };
          delete updated[selectedDesignIndex];
          return updated;
        });
      }, 3000);

      // Show success feedback
      const messages = {
        like: '💕 Thanks for the feedback! Glad you love this design!',
        neutral: '😊 Thanks for the feedback!',
        dislike: '👍 Thanks for the feedback! We\'ll improve our suggestions.'
      };
      alert(messages[rating]);
    } catch (err: any) {
      console.error('Failed to save rating:', err);
      alert('Failed to save rating. Please try again.');
    } finally {
      setIsRating(false);
    }
  };

  const downloadImageByUrl = async (imageUrl: string, filename: string) => {
    try {
      const response = await fetch(`/api/download-image?url=${encodeURIComponent(imageUrl)}`);
      if (!response.ok) throw new Error(`Proxy ${response.status}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download failed:', err);
      window.open(imageUrl, '_blank');
    }
  };

  const handleDownload = async () => {
    const currentDesign = designData.suggestedDesigns[selectedDesignIndex];
    if (!currentDesign.imageUrl) {
      alert('Please wait for the image to finish generating before downloading.');
      return;
    }
    const safeTitle = (currentDesign.title || 'nail_design').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    await downloadImageByUrl(currentDesign.imageUrl, `${safeTitle}.png`);
  };

  const handleRestoreVersion = async (historyIndex: number) => {
    if (!confirm('Restore this version? Current design will be saved to history.')) return;
    try {
      const resp = await axios.post(
        getApiUrl(`nails/design/${designId}/restore`),
        { designIndex: selectedDesignIndex, historyIndex },
        { headers: getAuthHeaders() }
      );
      if (!resp.data?.success) throw new Error(resp.data?.message || 'Restore failed');
      // Refetch to get the updated history
      await fetchDesign();
    } catch (err: any) {
      console.error('Restore failed:', err);
      alert(err.response?.data?.message || err.message || 'Restore failed');
    }
  };

  const handleCustomize = async (customization: NailCustomizationData) => {
    setIsCustomizing(true);
    try {
      const response = await axios.post(
        getApiUrl(`nails/design/${designId}/customize`),
        { designIndex: selectedDesignIndex, customization },
        { headers: getAuthHeaders() }
      );

      // Update the image URL and metadata
      const updatedData = { ...designData };
      updatedData.suggestedDesigns[selectedDesignIndex].imageUrl = response.data.data.imageUrl;
      if (response.data.data.updatedDesign) {
        const updated = response.data.data.updatedDesign;
        const design = updatedData.suggestedDesigns[selectedDesignIndex];
        if (updated.title) design.title = updated.title;
        if (updated.description) design.description = updated.description;
        if (updated.techniques) design.techniques = updated.techniques;
        if (updated.colorPalette) design.colorPalette = updated.colorPalette;
        if (updated.difficultyLevel) design.difficultyLevel = updated.difficultyLevel;
        if (updated.bestFor) design.bestFor = updated.bestFor;
        if (updated.reasoning) design.reasoning = updated.reasoning;
      }
      setDesignData(updatedData);
    } catch (err: any) {
      console.error('Customization failed:', err);
      alert('Customization failed: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsCustomizing(false);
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
    <div className="min-h-screen bg-cover bg-center bg-fixed relative pt-24 pb-12 px-4 sm:px-6 lg:px-8" style={{
      backgroundImage: 'url(/vanity-bg.png)',
      imageRendering: 'crisp-edges',
      background: 'url(/vanity-bg.png) center center / cover fixed'
    }}>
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
            Designs ({designData.suggestedDesigns?.filter((d: any) => d.imageUrl).length || 0})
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
            <div className="bg-white/70 backdrop-blur-md rounded-2xl shadow-xl p-8">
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
                  <div className="mt-4 flex gap-2">
                    <button
                      onClick={handleDownload}
                      disabled={!currentDesign.imageUrl}
                      className="flex-1 py-2 bg-pink-500 text-white rounded-lg hover:bg-pink-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      ⬇️ Download
                    </button>
                    <button
                      onClick={() => handleRegenerate(selectedDesignIndex)}
                      disabled={regenerating === selectedDesignIndex}
                      className={`flex-1 py-2 rounded-lg font-semibold transition-all ${
                        regenerating === selectedDesignIndex
                          ? 'bg-purple-300 text-purple-900 cursor-wait animate-pulse'
                          : 'bg-purple-500 hover:bg-purple-600 text-white'
                      }`}
                    >
                      {regenerating === selectedDesignIndex ? (
                        <span className="flex items-center justify-center gap-2">
                          <svg className="animate-spin h-5 w-5 text-purple-900" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span className="font-bold">Regenerating...</span>
                        </span>
                      ) : (
                        '🔄 Regenerate'
                      )}
                    </button>
                    <button
                      onClick={() => setShowCustomizer(prev => !prev)}
                      disabled={isCustomizing}
                      title="Open the Design Studio to customize shape, finish, and style"
                      className={`flex-1 py-2 rounded-lg font-semibold transition-all ${
                        showCustomizer
                          ? 'bg-pink-600 text-white ring-2 ring-pink-400'
                          : 'bg-pink-500 hover:bg-pink-600 text-white'
                      }`}
                    >
                      {showCustomizer ? 'Hide Studio' : 'Customize'}
                    </button>
                  </div>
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

                    {/* Rating Section */}
                    <div className="pt-6 border-t border-gray-200">
                      <h3 className="font-semibold text-gray-900 mb-3">Rate This Design</h3>
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleRating('like')}
                          disabled={isRating || !currentDesign.imageUrl}
                          className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                            userRatings[selectedDesignIndex] === 'like'
                              ? 'bg-green-200 text-green-800 ring-2 ring-green-400'
                              : 'bg-green-100 text-green-700 hover:bg-green-200'
                          } disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                          👍 Love it
                        </button>
                        <button
                          onClick={() => handleRating('neutral')}
                          disabled={isRating || !currentDesign.imageUrl}
                          className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                            userRatings[selectedDesignIndex] === 'neutral'
                              ? 'bg-yellow-200 text-yellow-800 ring-2 ring-yellow-400'
                              : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-200'
                          } disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                          😊 Like it
                        </button>
                        <button
                          onClick={() => handleRating('dislike')}
                          disabled={isRating || !currentDesign.imageUrl}
                          className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                            userRatings[selectedDesignIndex] === 'dislike'
                              ? 'bg-red-200 text-red-800 ring-2 ring-red-400'
                              : 'bg-red-100 text-red-700 hover:bg-red-200'
                          } disabled:opacity-50 disabled:cursor-not-allowed`}
                        >
                          👎 Not for me
                        </button>
                      </div>
                      {userRatings[selectedDesignIndex] && (
                        <p className="text-sm text-gray-600 mt-2">✓ Thanks for your feedback!</p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Version History */}
            {currentDesign.editHistory && currentDesign.editHistory.length > 0 && (
              <div className="bg-white rounded-2xl shadow-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-3">
                  Version History ({currentDesign.editHistory.length} previous)
                </h3>
                <p className="text-sm text-gray-600 mb-4">
                  Tap a version to download it, or use Restore to make it the current design.
                </p>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {currentDesign.editHistory.map((version: any, idx: number) => {
                    const safeTitle = (currentDesign.title || 'nail_design')
                      .replace(/[^a-z0-9]/gi, '_')
                      .toLowerCase();
                    return (
                      <div key={idx} className="flex-shrink-0 w-24">
                        <div className="relative rounded-lg overflow-hidden border-2 border-gray-200">
                          <img
                            src={version.imageUrl}
                            alt={`Version ${idx + 1}`}
                            className="w-24 h-24 object-cover"
                          />
                          <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[10px] text-center py-0.5">
                            {version.action === 'customize'
                              ? 'Edit'
                              : version.action === 'regenerate'
                              ? 'Regen'
                              : 'Restore'}
                          </span>
                        </div>
                        <div className="mt-1 flex gap-1">
                          <button
                            onClick={() =>
                              downloadImageByUrl(version.imageUrl, `${safeTitle}_v${idx + 1}.png`)
                            }
                            className="flex-1 text-[10px] px-1 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700"
                            title="Download this version"
                          >
                            Download
                          </button>
                          <button
                            onClick={() => handleRestoreVersion(idx)}
                            className="flex-1 text-[10px] px-1 py-1 rounded bg-orange-100 hover:bg-orange-200 text-orange-700"
                            title="Restore this version"
                          >
                            Restore
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Design Studio Customizer */}
            {showCustomizer && currentDesign.imageUrl && (
              <NailCustomizerPanel
                onCustomize={handleCustomize}
                isGenerating={isCustomizing}
                currentDesign={currentDesign}
              />
            )}

            {/* Other Design Options - Only show designs that have finished generating */}
            {designData.suggestedDesigns?.filter((d: any, idx: number) => d.imageUrl && idx !== selectedDesignIndex).length > 0 && (
              <div>
                <h3 className="text-2xl font-bold text-gray-900 mb-4">Other Options</h3>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                  {designData.suggestedDesigns
                    .map((design: any, idx: number) => ({ design, idx }))
                    .filter(({ design, idx }: any) => design.imageUrl && idx !== selectedDesignIndex)
                    .map(({ design, idx: actualIdx }: any) => (
                      <button
                        key={actualIdx}
                        onClick={() => setSelectedDesignIndex(actualIdx)}
                        className="p-4 rounded-lg border-2 border-gray-200 hover:border-pink-300 transition-all"
                      >
                        <img src={design.imageUrl} alt={design.title} className="w-full rounded mb-2" />
                        <p className="text-sm font-semibold text-gray-900">{design.title}</p>
                      </button>
                    ))}
                </div>
              </div>
            )}

            {/* Skin Analysis Section - Only show if user uploaded hand photo with actual analysis */}
            {designData.analysis?.skinAnalysis &&
             designData.analysis.skinAnalysis.skinTone &&
             designData.analysis.skinAnalysis.skinTone.trim() !== '' &&
             designData.analysis.skinAnalysis.skinTone.toLowerCase() !== 'null' &&
             designData.analysis.skinAnalysis.skinTone.toLowerCase() !== 'n/a' && (
              <div className="bg-white/70 backdrop-blur-md rounded-2xl shadow-xl p-8">
                <h3 className="text-2xl font-bold text-gray-900 mb-6">✨ Your Skin Analysis</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {/* Skin Tone & Undertones */}
                  <div>
                    <h4 className="font-semibold text-gray-900 mb-3">Skin Tone & Undertones</h4>
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="text-gray-600">Skin Tone:</span>
                        <span className="font-semibold capitalize">{designData.analysis.skinAnalysis.skinTone}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-gray-600">Undertones:</span>
                        <span className="font-semibold capitalize">{designData.analysis.skinAnalysis.undertones}</span>
                      </div>
                    </div>
                  </div>

                  {/* Skin & Nail Health */}
                  {designData.analysis.skinAnalysis.skinCondition && (
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3">Skin & Nail Health</h4>
                      <div className="space-y-2">
                        {designData.analysis.skinAnalysis.skinCondition.dryness && (
                          <div className="flex items-center gap-2">
                            <span className="text-gray-600">Dryness:</span>
                            <span className={`font-semibold capitalize ${
                              designData.analysis.skinAnalysis.skinCondition.dryness === 'none' ? 'text-green-600' :
                              designData.analysis.skinAnalysis.skinCondition.dryness === 'mild' ? 'text-yellow-600' :
                              'text-orange-600'
                            }`}>
                              {designData.analysis.skinAnalysis.skinCondition.dryness}
                            </span>
                          </div>
                        )}
                        {designData.analysis.skinAnalysis.skinCondition.cuticleHealth && (
                          <div className="flex items-center gap-2">
                            <span className="text-gray-600">Cuticle Health:</span>
                            <span className={`font-semibold capitalize ${
                              designData.analysis.skinAnalysis.skinCondition.cuticleHealth === 'excellent' ||
                              designData.analysis.skinAnalysis.skinCondition.cuticleHealth === 'good' ? 'text-green-600' :
                              designData.analysis.skinAnalysis.skinCondition.cuticleHealth === 'fair' ? 'text-yellow-600' :
                              'text-orange-600'
                            }`}>
                              {designData.analysis.skinAnalysis.skinCondition.cuticleHealth}
                            </span>
                          </div>
                        )}
                        {designData.analysis.skinAnalysis.skinCondition.textureIssues && (
                          <div className="flex items-center gap-2">
                            <span className="text-gray-600">Texture:</span>
                            <span className="font-semibold capitalize">{designData.analysis.skinAnalysis.skinCondition.textureIssues}</span>
                          </div>
                        )}
                        {designData.analysis.skinAnalysis.skinCondition.overallHealth && (
                          <div className="flex items-center gap-2">
                            <span className="text-gray-600">Overall:</span>
                            <span className="font-semibold capitalize text-green-600">{designData.analysis.skinAnalysis.skinCondition.overallHealth}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Hand Shape */}
                  {designData.analysis.skinAnalysis.handShape && (
                    <div>
                      <h4 className="font-semibold text-gray-900 mb-3">Hand Shape</h4>
                      <div className="space-y-2">
                        {designData.analysis.skinAnalysis.handShape.fingerLength && (
                          <div className="flex items-center gap-2">
                            <span className="text-gray-600">Finger Length:</span>
                            <span className="font-semibold capitalize">{designData.analysis.skinAnalysis.handShape.fingerLength}</span>
                          </div>
                        )}
                        {designData.analysis.skinAnalysis.handShape.nailBedSize && (
                          <div className="flex items-center gap-2">
                            <span className="text-gray-600">Nail Bed:</span>
                            <span className="font-semibold capitalize">{designData.analysis.skinAnalysis.handShape.nailBedSize}</span>
                          </div>
                        )}
                        {designData.analysis.skinAnalysis.handShape.proportions && (
                          <div className="flex items-center gap-2">
                            <span className="text-gray-600">Proportions:</span>
                            <span className="font-semibold capitalize">{designData.analysis.skinAnalysis.handShape.proportions}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Recommended Colors */}
                  {designData.analysis.skinAnalysis.recommendedColors && designData.analysis.skinAnalysis.recommendedColors.length > 0 && (
                    <div className="md:col-span-2 lg:col-span-3">
                      <h4 className="font-semibold text-gray-900 mb-3">✅ Best Colors for Your Skin Tone</h4>
                      <div className="flex flex-wrap gap-2">
                        {designData.analysis.skinAnalysis.recommendedColors.map((color: string, idx: number) => (
                          <span
                            key={idx}
                            className="px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium"
                          >
                            {color}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Colors to Avoid */}
                  {designData.analysis.skinAnalysis.colorsToAvoid && designData.analysis.skinAnalysis.colorsToAvoid.length > 0 && (
                    <div className="md:col-span-2 lg:col-span-3">
                      <h4 className="font-semibold text-gray-900 mb-3">⚠️ Colors to Avoid</h4>
                      <div className="flex flex-wrap gap-2">
                        {designData.analysis.skinAnalysis.colorsToAvoid.map((color: string, idx: number) => (
                          <span
                            key={idx}
                            className="px-3 py-1 bg-red-100 text-red-700 rounded-full text-sm font-medium"
                          >
                            {color}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Care Tips */}
                  {designData.analysis.skinAnalysis.skinCareTips && designData.analysis.skinAnalysis.skinCareTips.length > 0 && (
                    <div className="md:col-span-2 lg:col-span-3">
                      <h4 className="font-semibold text-gray-900 mb-3">💡 Personalized Care Tips</h4>
                      <ul className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {designData.analysis.skinAnalysis.skinCareTips.map((tip: string, idx: number) => (
                          <li key={idx} className="flex items-start gap-2 bg-pink-50 p-3 rounded-lg">
                            <span className="text-pink-500 mt-1">✓</span>
                            <span className="text-gray-700">{tip}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Products Tab */}
        {activeTab === 'products' && (
          <div className="bg-white/70 backdrop-blur-md rounded-2xl shadow-xl p-8">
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
          <div className="bg-white/70 backdrop-blur-md rounded-2xl shadow-xl p-8">
            {/* Submit Artist CTA */}
            <div className="mb-6 bg-gradient-to-r from-pink-50 to-purple-50 rounded-2xl p-6 border border-pink-200">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-gray-900 mb-1">Know a great nail artist?</h3>
                  <p className="text-gray-600 text-sm">Help others discover talented artists on Instagram!</p>
                </div>
                <button
                  onClick={() => {
                    const modal = document.getElementById('submit-nail-artist-modal');
                    if (modal) modal.style.display = 'block';
                  }}
                  className="px-6 py-3 bg-gradient-to-r from-pink-600 to-purple-600 text-white rounded-lg hover:from-pink-700 hover:to-purple-700 font-medium whitespace-nowrap"
                >
                  Submit Artist
                </button>
              </div>
            </div>

            <h2 className="text-2xl font-bold text-gray-900 mb-6">Nearby Nail Salons</h2>

            {designData.salonRecommendations?.length > 0 ? (
              <div className="space-y-4">
                {designData.salonRecommendations.map((salon: any, idx: number) => (
                  <div key={idx} className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <div className="flex items-start gap-2 mb-2">
                          <h3 className="text-xl font-semibold text-gray-900">{salon.name}</h3>
                          {salon.isInstagramArtist && (
                            <span className="px-2 py-1 bg-purple-100 text-purple-700 text-xs font-semibold rounded-full">
                              📸 Instagram Artist
                            </span>
                          )}
                        </div>
                        <p className="text-gray-600 mb-2">{salon.address}</p>
                        {salon.phone && <p className="text-gray-600 mb-2">📞 {salon.phone}</p>}
                        {salon.instagramHandle && (
                          <a
                            href={`https://instagram.com/${salon.instagramHandle}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-purple-600 hover:text-purple-700 mb-2 inline-block"
                          >
                            @{salon.instagramHandle}
                          </a>
                        )}
                        <div className="flex items-center gap-4 mb-2">
                          {salon.rating > 0 && (
                            <span className="text-yellow-500 font-semibold">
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
                          className="w-24 h-24 rounded-lg object-cover ml-4"
                        />
                      )}
                    </div>
                    {salon.googleMapsUrl && (
                      <a
                        href={salon.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block mt-4 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-all"
                      >
                        Get Directions
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <p className="text-gray-600 mb-4">
                  No salons found. Enable location on the input page to see nearby salons.
                </p>
                <p className="text-sm text-gray-500">
                  Know an amazing nail artist? Submit them using the button above!
                </p>
              </div>
            )}

            {/* Submit Nail Artist Modal */}
            <div
              id="submit-nail-artist-modal"
              style={{ display: 'none' }}
              className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-4"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  e.currentTarget.style.display = 'none';
                }
              }}
            >
              <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-gray-900">Submit Nail Artist</h3>
                  <button
                    onClick={() => {
                      const modal = document.getElementById('submit-nail-artist-modal');
                      if (modal) modal.style.display = 'none';
                    }}
                    className="text-gray-400 hover:text-gray-600 text-2xl"
                  >
                    ×
                  </button>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const formData = new FormData(e.currentTarget);

                    try {
                      const response = await fetch('http://localhost:5001/api/nails/artists/submit', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json'
                        },
                        body: JSON.stringify({
                          name: formData.get('name'),
                          instagramHandle: formData.get('instagram'),
                          location: formData.get('location'),
                          specialties: (formData.get('specialties') as string || '').split(',').map(s => s.trim()).filter(Boolean),
                          bio: formData.get('bio'),
                          availableForMobileService: formData.get('mobileService') === 'on',
                          submitterEmail: formData.get('email')
                        })
                      });

                      const data = await response.json();

                      if (response.ok) {
                        const form = e.currentTarget;
                        alert(data.message);
                        const modal = document.getElementById('submit-nail-artist-modal');
                        if (modal) modal.style.display = 'none';
                        if (form) form.reset();
                      } else {
                        alert(data.message || 'Submission failed');
                      }
                    } catch (error) {
                      console.error('Submission error:', error);
                      alert('Failed to submit artist. Please try again.');
                    }
                  }}
                  className="space-y-4"
                >
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Artist Name *
                    </label>
                    <input
                      type="text"
                      name="name"
                      required
                      className="w-full border border-gray-300 rounded-lg px-3 py-2"
                      placeholder="Nail Studio by Jane"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Instagram Handle *
                    </label>
                    <input
                      type="text"
                      name="instagram"
                      required
                      className="w-full border border-gray-300 rounded-lg px-3 py-2"
                      placeholder="@nailsbyartist"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Location (City, State)
                    </label>
                    <input
                      type="text"
                      name="location"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2"
                      placeholder="Los Angeles, CA"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Specialties (comma-separated)
                    </label>
                    <input
                      type="text"
                      name="specialties"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2"
                      placeholder="Gel Extensions, Nail Art, Ombre"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Brief Description
                    </label>
                    <textarea
                      name="bio"
                      rows={3}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2"
                      placeholder="Award-winning nail artist specializing in..."
                    />
                  </div>

                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      name="mobileService"
                      id="mobileService"
                      className="mr-2"
                    />
                    <label htmlFor="mobileService" className="text-sm text-gray-700">
                      Available for mobile service
                    </label>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Your Email (optional, for updates)
                    </label>
                    <input
                      type="email"
                      name="email"
                      className="w-full border border-gray-300 rounded-lg px-3 py-2"
                      placeholder="you@example.com"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-gradient-to-r from-pink-600 to-purple-600 text-white py-3 rounded-lg hover:from-pink-700 hover:to-purple-700 font-medium"
                  >
                    Submit for Review
                  </button>

                  <p className="text-xs text-gray-500 text-center">
                    Your submission will be reviewed before being added to our directory.
                  </p>
                </form>
              </div>
            </div>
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
