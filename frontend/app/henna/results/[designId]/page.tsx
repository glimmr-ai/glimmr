'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getApiUrl } from '@/lib/api-config';
import CustomizerPanel, { type CustomizationData } from '@/components/henna/CustomizerPanel';

/** Infer body part from design title/description when bodyPart field is missing */
function inferBodyPartFromDesign(
  design: { title?: string; description?: string },
  analysisBodyPart?: string
): string {
  // Trust the upstream analysis body part if it's a known value — don't second-guess it.
  const known = ['hands', 'arms', 'feet', 'legs'];
  if (analysisBodyPart && known.includes(analysisBodyPart.toLowerCase())) {
    return analysisBodyPart.toLowerCase();
  }

  // Otherwise infer from text using WORD-BOUNDARY matches (substring matching
  // misclassifies e.g. "knuckle" → "knee", or any stray "sole"/"calf" in copy).
  const text = `${design.title || ''} ${design.description || ''}`.toLowerCase();
  const hasWord = (words: string[]) =>
    words.some((w) => new RegExp(`\\b${w}\\b`).test(text));

  // Check HANDS first — it's the most common and the most specific cues live here.
  if (hasWord(['hand', 'hands', 'palm', 'palms', 'finger', 'fingers', 'fingertip', 'fingertips', 'knuckle', 'knuckles', 'wrist', 'mehndi', 'mehendi'])) return 'hands';
  if (hasWord(['arm', 'arms', 'elbow', 'forearm', 'bicep', 'sleeve'])) return 'arms';
  if (hasWord(['foot', 'feet', 'toe', 'toes', 'ankle', 'payal', 'sole'])) return 'feet';
  if (hasWord(['leg', 'legs', 'shin', 'calf', 'knee', 'thigh'])) return 'legs';

  return 'hands';
}

interface HennaDesign {
  _id: string;
  analysis: {
    bodyPart: string;
    designStyles: string[];
    complexity: string;
    estimatedApplicationTime: string;
    estimatedWearTime: string;
    culturalSignificance: string;
    skinAnalysis?: {
      skinTone: string;
      undertones: string;
      predictedHennaColor: string;
      hennaQualityRecommendation: string;
      skinPreparation: string[];
      aftercareTips: string[];
    };
  };
  suggestedDesigns: Array<{
    imageUrl: string;
    title: string;
    description: string;
    reasoning: string;
    culturalOrigin: string;
    patterns: string[];
    complexity: string;
    estimatedTime: string;
    bestFor: string;
    culturalSignificance?: string;
    bodyPart?: string;
    provider?: string;
    editHistory?: Array<{
      imageUrl: string;
      provider: string;
      action: string;
      createdAt: string;
    }>;
  }>;
  applicationGuide: {
    preparation: string[];
    applicationTips: string[];
    dryingTime: string;
    removalTiming: string;
    aftercare: string[];
    expectedStainDevelopment: string;
    avoidDuring: string[];
  };
  diyTutorial: {
    skillLevel: string;
    estimatedTime: string;
    materialsNeeded: string[];
    steps: Array<{
      stepNumber: number;
      title: string;
      description: string;
      tips: string[];
    }>;
    commonMistakes: Array<{
      issue: string;
      solution: string;
    }>;
    tutorialVideos?: Array<{
      title: string;
      url: string;
      channel: string;
      duration: string;
      description: string;
      skillLevel: string;
      topics: string[];
    }>;
    safetyWarning: string;
  };
  artistRecommendations: Array<{
    name: string;
    rating?: number;
    distance?: number;
    address: string;
    phone?: string;
    instagramHandle?: string;
    instagramUrl?: string;
    instagramFollowers?: number;
    portfolioImages?: string[];
    specialties: string[];
    isInstagramArtist: boolean;
    googleMapsUrl?: string;
  }>;
}

export default function HennaResultsPage() {
  const params = useParams();
  const router = useRouter();
  const designId = params.designId as string;

  const [design, setDesign] = useState<HennaDesign | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedDesign, setSelectedDesign] = useState(0);
  const [activeTab, setActiveTab] = useState<'designs' | 'diy' | 'artists'>('designs');
  const [regenerating, setRegenerating] = useState<number | null>(null);
  const [userRatings, setUserRatings] = useState<Record<number, string>>({});
  const [isRating, setIsRating] = useState(false);
  const [showCustomizer, setShowCustomizer] = useState(false);
  const [isCustomizing, setIsCustomizing] = useState(false);

  useEffect(() => {
    fetchDesign();
  }, [designId]);

  const fetchDesign = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Authorization': `Bearer ${token}` };

      const designRes = await fetch(getApiUrl(`henna/design/${designId}`), { headers });

      const data = await designRes.json();
      if (!designRes.ok) {
        throw new Error(data.message || 'Failed to fetch design');
      }
      setDesign(data.data);
    } catch (err: any) {
      console.error('Fetch error:', err);
      setError(err.message || 'Failed to load design');
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerate = async (index: number) => {
    // Set regenerating state immediately
    setRegenerating(index);

    // Small delay to ensure UI updates before fetch
    await new Promise(resolve => setTimeout(resolve, 100));

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(getApiUrl(`henna/design/${designId}/regenerate`), {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ designIndex: index })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Regeneration failed');
      }

      // Update the design with new image
      if (design) {
        const updatedDesigns = [...design.suggestedDesigns];
        updatedDesigns[index].imageUrl = data.data.imageUrl;
        setDesign({
          ...design,
          suggestedDesigns: updatedDesigns
        });
      }
    } catch (err: any) {
      console.error('Regenerate error:', err);
      alert(err.message || 'Failed to regenerate design');
    } finally {
      setRegenerating(null);
    }
  };

  const handleRating = async (ratingType: string) => {
    if (!design) return;

    const currentDesign = design.suggestedDesigns[selectedDesign];
    if (!currentDesign.imageUrl) {
      alert('Please wait for the image to finish generating before rating.');
      return;
    }

    setIsRating(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(getApiUrl('ratings'), {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          designId: designId,
          designType: 'henna',
          imageUrl: currentDesign.imageUrl,
          ratingType: ratingType,
          starRating: ratingType === 'like' ? 5 : ratingType === 'neutral' ? 3 : 1
        })
      });

      if (response.ok) {
        setUserRatings(prev => ({ ...prev, [selectedDesign]: ratingType }));
        setTimeout(() => {
          setUserRatings(prev => {
            const updated = { ...prev };
            delete updated[selectedDesign];
            return updated;
          });
        }, 2000);
      }
    } catch (error) {
      console.error('Rating error:', error);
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
    if (!design) return;
    const currentDesign = design.suggestedDesigns[selectedDesign];
    if (!currentDesign.imageUrl) {
      alert('Please wait for the image to finish generating before downloading.');
      return;
    }
    const safeTitle = (currentDesign.title || 'henna_design').replace(/[^a-z0-9]/gi, '_').toLowerCase();
    await downloadImageByUrl(currentDesign.imageUrl, `${safeTitle}.png`);
  };

  const handleCustomize = async (customization: CustomizationData) => {
    setIsCustomizing(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(getApiUrl(`henna/design/${designId}/customize`), {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          designIndex: selectedDesign,
          customization,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Customization failed');

      // Update design with new image and metadata
      if (design) {
        const updatedDesigns = [...design.suggestedDesigns];
        updatedDesigns[selectedDesign].imageUrl = data.data.imageUrl;
        if (data.data.updatedDesign) {
          const updated = data.data.updatedDesign;
          const d = updatedDesigns[selectedDesign];
          if (updated.title) d.title = updated.title;
          if (updated.description) d.description = updated.description;
          if (updated.reasoning) d.reasoning = updated.reasoning;
          if (updated.patterns) d.patterns = updated.patterns;
          if (updated.complexity) d.complexity = updated.complexity;
          if (updated.culturalOrigin) d.culturalOrigin = updated.culturalOrigin;
        }
        setDesign({ ...design, suggestedDesigns: updatedDesigns });
      }
    } catch (err: any) {
      console.error('Customize error:', err);
      alert(err.message || 'Failed to customize design');
    } finally {
      setIsCustomizing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 via-red-50 to-pink-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-orange-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading your henna designs...</p>
        </div>
      </div>
    );
  }

  if (error || !design) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 via-red-50 to-pink-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">Design Not Found</h1>
          <p className="text-gray-600 mb-6">{error || 'This design could not be loaded.'}</p>
          <button
            onClick={() => router.push('/henna')}
            className="bg-orange-600 text-white px-6 py-3 rounded-lg hover:bg-orange-700"
          >
            Create New Design
          </button>
        </div>
      </div>
    );
  }

  const currentDesign = design.suggestedDesigns[selectedDesign];

  return (
    <div className="min-h-screen bg-cover bg-center bg-fixed relative" style={{
      backgroundImage: 'url(/vanitybg.png)',
      imageRendering: 'crisp-edges',
      background: 'url(/vanitybg.png) center center / cover fixed'
    }}>
      <div className="max-w-7xl mx-auto px-4 pt-24 pb-8">

        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.push('/henna')}
            className="text-orange-600 hover:text-orange-700 mb-4 flex items-center"
          >
            ← Back to Henna Generator
          </button>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Your Personalized Henna Designs</h1>
          <p className="text-black font-semibold">
            {design.analysis.culturalSignificance}
          </p>
        </div>

        {/* Tabs */}
        <div className="flex space-x-4 mb-6 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('designs')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'designs'
                ? 'text-orange-600 border-b-2 border-orange-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Designs
          </button>
          <button
            onClick={() => setActiveTab('diy')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'diy'
                ? 'text-orange-600 border-b-2 border-orange-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            DIY Tutorial
          </button>
          <button
            onClick={() => setActiveTab('artists')}
            className={`px-4 py-2 font-medium ${
              activeTab === 'artists'
                ? 'text-orange-600 border-b-2 border-orange-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Find Artists ({design.artistRecommendations.length})
          </button>
        </div>

        {/* Designs Tab */}
        {activeTab === 'designs' && (
          <div className="space-y-8">

            {/* Main Design Display with Side-by-Side Layout */}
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
                      className="flex-1 py-2 bg-orange-500 text-white rounded-lg hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Download
                    </button>
                    <button
                      onClick={() => handleRegenerate(selectedDesign)}
                      disabled={regenerating === selectedDesign}
                      className={`flex-1 py-2 rounded-lg font-semibold transition-all ${
                        regenerating === selectedDesign
                          ? 'bg-purple-300 text-purple-900 cursor-wait animate-pulse'
                          : 'bg-purple-500 hover:bg-purple-600 text-white'
                      }`}
                    >
                      {regenerating === selectedDesign ? (
                        <span className="flex items-center justify-center gap-2">
                          <svg className="animate-spin h-5 w-5 text-purple-900" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          <span className="font-bold">Regenerating...</span>
                        </span>
                      ) : (
                        'Regenerate'
                      )}
                    </button>
                    <button
                      onClick={() => setShowCustomizer(prev => !prev)}
                      disabled={isCustomizing}
                      title="Open the Design Studio to customize patterns, density, and style"
                      className={`flex-1 py-2 rounded-lg font-semibold transition-all ${
                        showCustomizer
                          ? 'bg-amber-600 text-white ring-2 ring-amber-400'
                          : 'bg-amber-500 hover:bg-amber-600 text-white'
                      }`}
                    >
                      {showCustomizer ? 'Hide Studio' : 'Customize'}
                    </button>
                  </div>
                  {/* Design Studio Customizer Panel */}
                  {showCustomizer && (
                    <div className="mt-4">
                      <CustomizerPanel
                        onCustomize={handleCustomize}
                        isGenerating={isCustomizing}
                        bodyPart={currentDesign.bodyPart || inferBodyPartFromDesign(currentDesign, design.analysis?.bodyPart)}
                        currentDesign={{
                          title: currentDesign.title,
                          description: currentDesign.description,
                          patterns: currentDesign.patterns,
                          culturalOrigin: currentDesign.culturalOrigin,
                          complexity: currentDesign.complexity,
                        }}
                      />
                    </div>
                  )}

                  {/* Version History */}
                  {currentDesign.editHistory && currentDesign.editHistory.length > 0 && (
                    <div className="mt-4">
                      <p className="text-xs font-semibold text-gray-500 mb-2">Version History ({currentDesign.editHistory.length} previous)</p>
                      <p className="text-[11px] text-gray-500 mb-2">Download any previous version, or restore it to make it the current design.</p>
                      <div className="flex gap-3 overflow-x-auto pb-2">
                        {currentDesign.editHistory.map((version, idx) => {
                          const safeTitle = (currentDesign.title || 'henna_design').replace(/[^a-z0-9]/gi, '_').toLowerCase();
                          const onRestore = async () => {
                            if (!confirm('Restore this version? Current design will be saved to history.')) return;
                            try {
                              const token = localStorage.getItem('token');
                              const resp = await fetch(getApiUrl(`henna/design/${designId}/restore`), {
                                method: 'POST',
                                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                                body: JSON.stringify({ designIndex: selectedDesign, historyIndex: idx }),
                              });
                              const data = await resp.json();
                              if (!resp.ok) throw new Error(data.message);
                              // Refetch to get updated history
                              const refetch = await fetch(getApiUrl(`henna/design/${designId}`), {
                                headers: { 'Authorization': `Bearer ${token}` },
                              });
                              const refetchData = await refetch.json();
                              if (refetchData.success) setDesign(refetchData.data);
                            } catch (err: any) {
                              alert(err.message || 'Restore failed');
                            }
                          };
                          return (
                            <div key={idx} className="flex-shrink-0 w-20">
                              <div
                                className="relative rounded-lg overflow-hidden border-2 border-gray-200"
                                title={`${version.action} — ${new Date(version.createdAt).toLocaleString()}`}
                              >
                                <img
                                  src={version.imageUrl}
                                  alt={`Version ${idx + 1}`}
                                  className="w-20 h-20 object-cover"
                                />
                                <span className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-[9px] text-center py-0.5">
                                  {version.action === 'customize' ? 'Edit' : version.action === 'regenerate' ? 'Regen' : 'Restore'}
                                </span>
                              </div>
                              <div className="mt-1 flex gap-1">
                                <button
                                  onClick={() => downloadImageByUrl(version.imageUrl, `${safeTitle}_v${idx + 1}.png`)}
                                  className="flex-1 text-[9px] px-1 py-1 rounded bg-gray-100 hover:bg-gray-200 text-gray-700"
                                  title="Download this version"
                                >
                                  Download
                                </button>
                                <button
                                  onClick={onRestore}
                                  className="flex-1 text-[9px] px-1 py-1 rounded bg-orange-100 hover:bg-orange-200 text-orange-700"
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
                </div>

                {/* Details */}
                <div>
                  <h2 className="text-3xl font-bold text-gray-900 mb-4">{currentDesign.title}</h2>
                  <p className="text-black font-semibold mb-6">{currentDesign.description}</p>

                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">Why This Design?</h3>
                      <p className="text-black font-medium">{currentDesign.reasoning}</p>
                    </div>

                    {currentDesign.culturalSignificance && (
                      <div>
                        <h3 className="font-semibold text-gray-900 mb-2">Cultural Significance</h3>
                        <p className="text-black font-medium">{currentDesign.culturalSignificance}</p>
                      </div>
                    )}

                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">Patterns</h3>
                      <div className="flex flex-wrap gap-2">
                        {currentDesign.patterns.map((pattern, idx) => (
                          <span
                            key={idx}
                            className="px-3 py-1 bg-orange-100 text-orange-700 rounded-full text-sm"
                          >
                            {pattern}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-4">
                      <div>
                        <p className="text-sm text-gray-500">Cultural Origin</p>
                        <p className="font-semibold">{currentDesign.culturalOrigin}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">Complexity</p>
                        <p className="font-semibold capitalize">{currentDesign.complexity}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">Time Required</p>
                        <p className="font-semibold">{currentDesign.estimatedTime}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-500">Best For</p>
                        <p className="font-semibold">{currentDesign.bestFor}</p>
                      </div>
                    </div>

                    {/* Rating Section */}
                    <div className="pt-6 border-t border-gray-200">
                      <h3 className="font-semibold text-gray-900 mb-3">Rate This Design</h3>
                      {userRatings[selectedDesign] && (
                        <div className="mb-3 p-3 bg-green-100 border border-green-300 rounded-lg animate-pulse">
                          <p className="text-green-800 font-semibold text-center">✓ Thanks for your feedback!</p>
                        </div>
                      )}
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRating('like');
                          }}
                          disabled={isRating || !currentDesign.imageUrl}
                          className={`px-4 py-2 rounded-lg font-bold transition-all z-10 ${
                            userRatings[selectedDesign] === 'like'
                              ? 'bg-green-200 text-green-800 ring-2 ring-green-400'
                              : 'bg-green-100 text-green-700 hover:bg-green-300 hover:scale-105 cursor-pointer'
                          } ${isRating || !currentDesign.imageUrl ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          👍 Love it
                        </button>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRating('neutral');
                          }}
                          disabled={isRating || !currentDesign.imageUrl}
                          className={`px-4 py-2 rounded-lg font-bold transition-all z-10 ${
                            userRatings[selectedDesign] === 'neutral'
                              ? 'bg-yellow-200 text-yellow-800 ring-2 ring-yellow-400'
                              : 'bg-yellow-100 text-yellow-700 hover:bg-yellow-300 hover:scale-105 cursor-pointer'
                          } ${isRating || !currentDesign.imageUrl ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          👌 It's okay
                        </button>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRating('dislike');
                          }}
                          disabled={isRating || !currentDesign.imageUrl}
                          className={`px-4 py-2 rounded-lg font-bold transition-all z-10 ${
                            userRatings[selectedDesign] === 'dislike'
                              ? 'bg-red-200 text-red-800 ring-2 ring-red-400'
                              : 'bg-red-100 text-red-700 hover:bg-red-300 hover:scale-105 cursor-pointer'
                          } ${isRating || !currentDesign.imageUrl ? 'opacity-50 cursor-not-allowed' : ''}`}
                        >
                          👎 Not for me
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Other Designs */}
            <div className="bg-white/70 backdrop-blur-md rounded-2xl shadow-xl p-8">
              <h3 className="text-2xl font-bold text-gray-900 mb-6">Other Design Options</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {design.suggestedDesigns
                  .map((d, idx) => ({ design: d, originalIndex: idx }))
                  .filter(({ design, originalIndex }) => design.imageUrl && originalIndex !== selectedDesign)
                  .map(({ design: d, originalIndex: idx }) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedDesign(idx)}
                      className="text-left p-4 rounded-lg border-2 border-gray-200 hover:border-orange-400 transition-all"
                    >
                      {d.imageUrl && (
                        <div className="relative w-full h-48 mb-3 rounded-lg overflow-hidden">
                          <img
                            src={d.imageUrl}
                            alt={d.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="font-medium text-gray-900">{d.title}</div>
                      <div className="text-sm text-gray-500 mt-1">{d.culturalOrigin}</div>
                    </button>
                  ))}
              </div>
            </div>

            {/* Application Guide */}
            {design.applicationGuide && (
              <div className="bg-white/70 backdrop-blur-md rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">Application Guide</h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3">Preparation</h3>
                    <ul className="list-disc list-inside space-y-2 text-black font-medium">
                      {design.applicationGuide.preparation?.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3">Application Tips</h3>
                    <ul className="list-disc list-inside space-y-2 text-black font-medium">
                      {design.applicationGuide.applicationTips?.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-3">Aftercare</h3>
                    <ul className="list-disc list-inside space-y-2 text-black font-medium">
                      {design.applicationGuide.aftercare?.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-1">Drying Time</h3>
                      <p className="text-black font-medium">{design.applicationGuide.dryingTime}</p>
                    </div>
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-1">Keep Paste On</h3>
                      <p className="text-black font-medium">{design.applicationGuide.removalTiming}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-6 bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <h3 className="font-semibold text-orange-900 mb-2">Stain Development</h3>
                  <p className="text-orange-800 text-sm">{design.applicationGuide.expectedStainDevelopment}</p>
                </div>
              </div>
            )}

            {/* Skin Analysis - Only show if user uploaded body part photo with actual analysis data */}
            {design.analysis.skinAnalysis &&
             design.analysis.skinAnalysis.skinTone &&
             design.analysis.skinAnalysis.skinTone.trim() !== '' &&
             design.analysis.skinAnalysis.skinTone.toLowerCase() !== 'null' &&
             design.analysis.skinAnalysis.skinTone.toLowerCase() !== 'n/a' &&
             design.analysis.skinAnalysis.predictedHennaColor &&
             design.analysis.skinAnalysis.predictedHennaColor.trim() !== '' && (
              <div className="bg-white/70 backdrop-blur-md rounded-2xl shadow-xl p-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">✨ Your Skin Analysis</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <div className="text-sm text-gray-500 mb-1">Skin Tone</div>
                    <div className="font-medium text-gray-900 capitalize">
                      {design.analysis.skinAnalysis.skinTone}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-500 mb-1">Undertones</div>
                    <div className="font-medium text-gray-900 capitalize">
                      {design.analysis.skinAnalysis.undertones}
                    </div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-500 mb-1">Predicted Henna Color</div>
                    <div className="font-medium text-gray-900 capitalize">
                      {design.analysis.skinAnalysis.predictedHennaColor}
                    </div>
                  </div>
                </div>
                <div className="mt-6 bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <div className="text-sm font-medium text-orange-900 mb-1">Recommendation</div>
                  <div className="text-sm text-orange-800">
                    {design.analysis.skinAnalysis.hennaQualityRecommendation}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* DIY Tutorial Tab */}
        {activeTab === 'diy' && design.diyTutorial && (
          <div className="max-w-4xl mx-auto">
            <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-4">DIY Application Tutorial</h2>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-orange-50 rounded-lg p-4">
                  <div className="text-sm text-orange-600 mb-1">Skill Level</div>
                  <div className="font-semibold text-gray-900 capitalize">{design.diyTutorial.skillLevel}</div>
                </div>
                <div className="bg-orange-50 rounded-lg p-4">
                  <div className="text-sm text-orange-600 mb-1">Total Time</div>
                  <div className="font-semibold text-gray-900">{design.diyTutorial.estimatedTime}</div>
                </div>
              </div>

              {/* Safety Warning */}
              <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4 mb-6">
                <div className="flex items-start">
                  <span className="text-2xl mr-3">⚠️</span>
                  <div>
                    <h3 className="font-bold text-red-900 mb-1">Safety Warning</h3>
                    <p className="text-red-800 text-sm">{design.diyTutorial.safetyWarning}</p>
                  </div>
                </div>
              </div>

              {/* Materials Needed */}
              <div className="mb-6">
                <h3 className="font-semibold text-gray-900 mb-3">Materials Needed</h3>
                <div className="grid grid-cols-2 gap-2">
                  {design.diyTutorial.materialsNeeded.map((material, idx) => (
                    <div key={idx} className="flex items-center space-x-2">
                      <span className="text-orange-600">✓</span>
                      <span className="text-gray-700">{material}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Steps */}
              <div className="space-y-4 mb-6">
                <h3 className="font-semibold text-gray-900">Step-by-Step Instructions</h3>
                {design.diyTutorial.steps.map((step) => (
                  <div key={step.stepNumber} className="border-l-4 border-orange-500 pl-4">
                    <div className="flex items-center mb-2">
                      <span className="bg-orange-500 text-white rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm mr-3">
                        {step.stepNumber}
                      </span>
                      <h4 className="font-semibold text-gray-900">{step.title}</h4>
                    </div>
                    <p className="text-gray-600 mb-2">{step.description}</p>
                    {step.tips.length > 0 && (
                      <div className="bg-orange-50 rounded-lg p-3">
                        <div className="text-sm font-medium text-orange-900 mb-1">Tips:</div>
                        <ul className="text-sm text-orange-800 space-y-1">
                          {step.tips.map((tip, idx) => (
                            <li key={idx}>• {tip}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Common Mistakes */}
              {design.diyTutorial.commonMistakes.length > 0 && (
                <div className="mb-6">
                  <h3 className="font-semibold text-gray-900 mb-3">Common Mistakes & Solutions</h3>
                  <div className="space-y-3">
                    {design.diyTutorial.commonMistakes.map((mistake, idx) => (
                      <div key={idx} className="bg-gray-50 rounded-lg p-4">
                        <div className="font-medium text-gray-900 mb-1">❌ {mistake.issue}</div>
                        <div className="text-gray-600 text-sm">✅ {mistake.solution}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* YouTube Tutorial Videos */}
              {design.diyTutorial.tutorialVideos && design.diyTutorial.tutorialVideos.length > 0 && (
                <div>
                  <h3 className="font-semibold text-gray-900 mb-3 flex items-center">
                    <span className="text-2xl mr-2">🎥</span>
                    Video Tutorials for {design.diyTutorial.skillLevel.charAt(0).toUpperCase() + design.diyTutorial.skillLevel.slice(1)} Level
                  </h3>
                  <p className="text-gray-600 text-sm mb-4">
                    Watch these popular tutorials to learn application techniques and see the process in action
                  </p>
                  <div className="space-y-4">
                    {design.diyTutorial.tutorialVideos.map((video, idx) => (
                      <div key={idx} className="border border-gray-200 rounded-lg p-4 hover:shadow-lg transition-shadow">
                        <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                          {/* YouTube Thumbnail/Link */}
                          <a
                            href={video.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-shrink-0"
                          >
                            <div className="w-full sm:w-40 h-24 bg-gray-200 rounded-lg flex items-center justify-center hover:bg-gray-300 transition-colors">
                              <div className="text-center">
                                <div className="text-3xl mb-1">▶️</div>
                                <div className="text-xs text-gray-600">{video.duration}</div>
                              </div>
                            </div>
                          </a>

                          {/* Video Info */}
                          <div className="flex-1">
                            <a
                              href={video.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-semibold text-gray-900 hover:text-orange-600 transition-colors"
                            >
                              {video.title}
                            </a>
                            <div className="text-sm text-gray-600 mt-1">
                              {video.channel} • {video.duration}
                            </div>
                            <p className="text-sm text-gray-600 mt-2">
                              {video.description}
                            </p>
                            <div className="flex flex-wrap gap-2 mt-2">
                              {video.topics.map((topic, topicIdx) => (
                                <span
                                  key={topicIdx}
                                  className="text-xs px-2 py-1 bg-orange-100 text-orange-700 rounded"
                                >
                                  {topic}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Artists Tab */}
        {activeTab === 'artists' && (
          <div>
            {/* Submit Artist Button */}
            <div className="mb-6 bg-gradient-to-r from-pink-50 to-purple-50 rounded-2xl p-6 border border-pink-200">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-bold text-gray-900 mb-1">Know a great henna artist?</h3>
                  <p className="text-gray-600 text-sm">Help others discover talented artists on Instagram!</p>
                </div>
                <button
                  onClick={() => {
                    const modal = document.getElementById('submit-henna-artist-modal');
                    if (modal) modal.style.display = 'block';
                  }}
                  className="px-6 py-3 bg-gradient-to-r from-pink-600 to-purple-600 text-white rounded-lg hover:from-pink-700 hover:to-purple-700 font-medium whitespace-nowrap"
                >
                  Submit Artist
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {design.artistRecommendations.length === 0 ? (
                <div className="col-span-full text-center py-12">
                  <p className="text-gray-600">No artists found in your area. Try expanding your search radius or check back later!</p>
                </div>
              ) : (
                design.artistRecommendations.map((artist, idx) => (
                <div key={idx} className="bg-white rounded-2xl shadow-lg p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1">
                      <h3 className="font-bold text-gray-900 mb-1">{artist.name}</h3>
                      {artist.distance && (
                        <p className="text-sm text-gray-500">{artist.distance} miles away</p>
                      )}
                    </div>
                    {artist.rating && (
                      <div className="flex items-center bg-orange-50 px-2 py-1 rounded">
                        <span className="text-orange-600 mr-1">★</span>
                        <span className="font-semibold text-gray-900">{artist.rating}</span>
                      </div>
                    )}
                  </div>

                  {artist.isInstagramArtist && artist.instagramHandle && (
                    <div className="mb-4">
                      <a
                        href={artist.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center text-pink-600 hover:text-pink-700"
                      >
                        <span className="mr-2">📷</span>
                        @{artist.instagramHandle}
                      </a>
                      {artist.instagramFollowers && (
                        <p className="text-sm text-gray-500 mt-1">
                          {artist.instagramFollowers.toLocaleString()} followers
                        </p>
                      )}
                    </div>
                  )}

                  <p className="text-gray-600 text-sm mb-4">{artist.address}</p>

                  {artist.specialties.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-4">
                      {artist.specialties.map((specialty, sidx) => (
                        <span
                          key={sidx}
                          className="px-2 py-1 bg-orange-100 text-orange-700 rounded text-xs"
                        >
                          {specialty}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    {artist.googleMapsUrl && (
                      <a
                        href={artist.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 bg-orange-600 text-white text-center py-2 rounded-lg hover:bg-orange-700 text-sm"
                      >
                        View on Maps
                      </a>
                    )}
                    {artist.phone && (
                      <a
                        href={`tel:${artist.phone}`}
                        className="flex-1 bg-green-600 text-white text-center py-2 rounded-lg hover:bg-green-700 text-sm"
                      >
                        Call
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}
            </div>

            {/* Submit Henna Artist Modal */}
            <div
              id="submit-henna-artist-modal"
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
                  <h3 className="text-xl font-bold text-gray-900">Submit Henna Artist</h3>
                  <button
                    onClick={() => {
                      const modal = document.getElementById('submit-henna-artist-modal');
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
                      const response = await fetch(getApiUrl('henna/artists/submit'), {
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
                          availableForHomeService: formData.get('homeService') === 'on',
                          submitterEmail: formData.get('email')
                        })
                      });

                      const data = await response.json();

                      if (response.ok) {
                        const form = e.currentTarget;
                        alert(data.message);
                        const modal = document.getElementById('submit-henna-artist-modal');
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
                      placeholder="Jane's Henna Art"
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
                      placeholder="@hennabyart"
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
                      placeholder="San Francisco, CA"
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
                      placeholder="Bridal, Traditional Indian, Modern"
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
                      placeholder="Award-winning henna artist specializing in..."
                    />
                  </div>

                  <div className="flex items-center">
                    <input
                      type="checkbox"
                      name="homeService"
                      id="homeService"
                      className="mr-2"
                    />
                    <label htmlFor="homeService" className="text-sm text-gray-700">
                      Available for home/mobile service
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
                    Submissions are reviewed before being added to our directory
                  </p>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
