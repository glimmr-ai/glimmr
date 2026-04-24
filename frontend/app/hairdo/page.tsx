'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import { getAuthHeaders } from '@/lib/api';
import { getApiUrl } from '@/lib/api-config';
import Card from '@/components/ui/Card';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

const STYLE_OPTIONS = [
  { value: 'open', label: 'Open / Down' },
  { value: 'waves', label: 'Waves' },
  { value: 'curls', label: 'Curls' },
  { value: 'ponytail', label: 'Ponytail' },
  { value: 'bun', label: 'Bun' },
  { value: 'braid', label: 'Braid' },
  { value: 'half-up', label: 'Half-Up' },
  { value: 'updo', label: 'Updo' },
];

const EFFORT_OPTIONS = [
  { value: 'quick', label: '⚡ Quick (< 5 min)' },
  { value: 'moderate', label: '⏱️ Moderate (5-15 min)' },
  { value: 'elaborate', label: '✨ Elaborate (15+ min)' },
];

const ACCESSORY_OPTIONS = [
  { value: 'none', label: 'None' },
  { value: 'clips', label: 'Clips' },
  { value: 'pins', label: 'Pins' },
  { value: 'headband', label: 'Headband' },
  { value: 'flowers', label: 'Flowers' },
  { value: 'gajra', label: 'Gajra' },
  { value: 'maang-tikka', label: 'Maang Tikka' },
  { value: 'ribbons', label: 'Ribbons' },
  { value: 'scrunchies', label: 'Scrunchies' },
];

type Suggestion = {
  name: string;
  description: string;
  steps: string[];
  timeMinutes: number;
  needsHeat: boolean;
  accessories: string[];
  imageUrl?: string;
  tutorials?: Array<{
    title: string;
    videoId: string;
    thumbnail: string;
    channelTitle: string;
  }>;
};

export default function HairdoPage() {
  const [outfitPhoto, setOutfitPhoto] = useState<File | null>(null);
  const [outfitPreview, setOutfitPreview] = useState<string | null>(null);
  const [selfie, setSelfie] = useState<File | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [hasAnalysis, setHasAnalysis] = useState<boolean | null>(null); // null = loading
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string>('');
  const [styles, setStyles] = useState<string[]>([]);
  const [effort, setEffort] = useState('quick');
  const [heatTools, setHeatTools] = useState(false);
  const [accessories, setAccessories] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<{ outfitAnalysis: any; suggestions: Suggestion[] } | null>(null);

  // Check if user has an existing style analysis (for face/hair context)
  useEffect(() => {
    (async () => {
      try {
        const resp = await axios.get(getApiUrl('analysis/analyze'), { headers: getAuthHeaders() });
        const allSessions = resp.data?.data?.sessions || [];
        const completedSessions = allSessions.filter(
          (s: any) => s.status === 'completed' && s.analysis?.features?.faceShape
        );
        setSessions(completedSessions);
        setHasAnalysis(completedSessions.length > 0);
        // Default to the most recent
        if (completedSessions.length > 0) {
          setSelectedSessionId(completedSessions[0]._id || completedSessions[0].id);
        }
      } catch {
        setHasAnalysis(false);
      }
    })();
  }, []);

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setOutfitPhoto(file);
      setOutfitPreview(URL.createObjectURL(file));
      setResults(null);
      setError(null);
    }
  };

  const handleSelfieSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelfie(file);
      setSelfiePreview(URL.createObjectURL(file));
    }
  };

  const togglePill = (value: string, list: string[], setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
  };

  const handleSubmit = async () => {
    if (!outfitPhoto) {
      setError('Please upload a photo of your outfit.');
      return;
    }
    setLoading(true);
    setError(null);
    setResults(null);

    try {
      const formData = new FormData();
      formData.append('outfitPhoto', outfitPhoto);
      if (selfie) formData.append('selfie', selfie);
      // Only pass sessionId if user is relying on an existing analysis
      // (i.e. they didn't upload a fresh selfie to override)
      if (!selfie && selectedSessionId) {
        formData.append('sessionId', selectedSessionId);
      }
      formData.append(
        'hairPreference',
        JSON.stringify({ styles, effort, heatTools, accessories })
      );

      const resp = await axios.post(getApiUrl('hairdo/suggest'), formData, {
        headers: { ...getAuthHeaders(), 'Content-Type': 'multipart/form-data' },
      });

      if (resp.data?.success) {
        setResults(resp.data.data);
      } else {
        throw new Error(resp.data?.message || 'Unexpected response');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-cover bg-center bg-fixed relative pt-28 pb-12 px-4 sm:px-6 lg:px-8"
      style={{ background: 'url(/vanitybg.png) center center / cover fixed' }}
    >
      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <h1 className="text-4xl font-bold text-black mb-3" style={{ textShadow: '0 2px 6px rgba(0,0,0,0.15)' }}>
            💇 Hairdo Suggestions
          </h1>
          <p className="text-lg font-semibold text-black max-w-2xl mx-auto" style={{ textShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
            Upload a photo of your outfit and get personalized hairstyle recommendations with tutorials.
          </p>
        </div>

        <Card className="p-6 mb-8">
          {/* Outfit Photo Upload */}
          <h2 className="text-xl font-bold text-gray-900 mb-4">Your Outfit & You</h2>
          <div className="flex items-start gap-6 mb-6">
            {/* Outfit photo */}
            <div className="flex-shrink-0">
              <p className="text-xs font-semibold text-gray-600 mb-1 text-center">Outfit photo *</p>
              <label className="w-36 h-36 rounded-xl border-2 border-dashed border-gray-300 hover:border-purple-400 flex items-center justify-center cursor-pointer overflow-hidden transition-colors">
                {outfitPreview ? (
                  <img src={outfitPreview} alt="Outfit" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-gray-400 text-center text-xs px-2">Click to upload outfit</span>
                )}
                <input type="file" accept="image/*" className="hidden" onChange={handlePhotoSelect} />
              </label>
            </div>

            {/* Who is this for? — pick from prior analyses OR upload a fresh selfie */}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-gray-600 mb-1">
                Who is this hairdo for? {hasAnalysis ? '' : '(upload a selfie)'}
              </p>
              {selfiePreview ? (
                <div className="flex items-center gap-3">
                  <img src={selfiePreview} alt="Selfie" className="w-24 h-24 rounded-xl object-cover border-2 border-purple-300" />
                  <div>
                    <p className="text-sm text-purple-700 font-medium">Using this selfie</p>
                    <label className="text-xs text-gray-500 hover:text-purple-600 cursor-pointer">
                      Change
                      <input type="file" accept="image/*" className="hidden" onChange={handleSelfieSelect} />
                    </label>
                    <button
                      type="button"
                      onClick={() => { setSelfie(null); setSelfiePreview(null); }}
                      className="block text-xs text-gray-500 hover:text-red-600 mt-1"
                    >
                      Clear
                    </button>
                  </div>
                </div>
              ) : hasAnalysis && sessions.length > 0 ? (
                <>
                  {sessions.length > 1 && (
                    <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md px-2 py-1 mb-2">
                      You have {sessions.length} analyses. Pick the one for whoever this hairdo is for.
                    </p>
                  )}
                  <div className="flex gap-2 flex-wrap">
                    {sessions.slice(0, 6).map((s) => {
                      const id = s._id || s.id;
                      const thumb = s.photos?.[0];
                      const isSelected = id === selectedSessionId;
                      const dateLabel = s.createdAt
                        ? new Date(s.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
                        : '';
                      return (
                        <button
                          type="button"
                          key={id}
                          onClick={() => setSelectedSessionId(id)}
                          className={`relative w-20 h-20 rounded-xl overflow-hidden border-2 transition-all ${
                            isSelected ? 'border-purple-500 ring-2 ring-purple-200' : 'border-gray-200 hover:border-gray-400'
                          }`}
                          title={`${dateLabel} · ${s.analysis?.gender || ''}`}
                        >
                          {thumb ? (
                            <img src={thumb} alt="Analysis" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full bg-gray-100 flex items-center justify-center text-[10px] text-gray-400">
                              {dateLabel}
                            </div>
                          )}
                          {isSelected && (
                            <div className="absolute top-0 right-0 bg-purple-500 text-white text-[10px] px-1 rounded-bl">✓</div>
                          )}
                        </button>
                      );
                    })}
                    <label className="w-20 h-20 rounded-xl border-2 border-dashed border-gray-300 hover:border-purple-400 flex flex-col items-center justify-center cursor-pointer text-[10px] text-gray-500 text-center px-1">
                      <span className="text-lg">+</span>
                      <span>Upload new</span>
                      <input type="file" accept="image/*" className="hidden" onChange={handleSelfieSelect} />
                    </label>
                  </div>
                </>
              ) : (
                <label className="inline-block w-36 h-36 rounded-xl border-2 border-dashed border-gray-300 hover:border-purple-400 flex items-center justify-center cursor-pointer overflow-hidden transition-colors">
                  <span className="text-gray-400 text-center text-xs px-2">Upload a selfie so we can see your face shape & hair</span>
                  <input type="file" accept="image/*" className="hidden" onChange={handleSelfieSelect} />
                </label>
              )}
            </div>
            <div className="flex-1 space-y-4">
              {/* Style Preference */}
              <div>
                <p className="text-sm font-semibold text-gray-700 mb-2">Style preference <span className="font-normal text-gray-500">(optional)</span></p>
                <div className="flex flex-wrap gap-2">
                  {STYLE_OPTIONS.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => togglePill(value, styles, setStyles)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                        styles.includes(value)
                          ? 'bg-purple-700 text-white border-purple-700'
                          : 'bg-white text-gray-700 border-gray-300 hover:border-purple-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Effort Level */}
              <div>
                <p className="text-sm font-semibold text-gray-700 mb-2">How much time do you have?</p>
                <div className="flex flex-wrap gap-2">
                  {EFFORT_OPTIONS.map(({ value, label }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setEffort(value)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${
                        effort === value
                          ? 'bg-purple-700 text-white border-purple-700'
                          : 'bg-white text-gray-700 border-gray-300 hover:border-purple-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Row 2: Heat tools + Accessories */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <div>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={heatTools}
                  onChange={(e) => setHeatTools(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-purple-700 focus:ring-purple-500"
                />
                <span className="text-sm font-medium text-gray-700">I have heat tools (curling iron / straightener)</span>
              </label>
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Accessories available</p>
              <div className="flex flex-wrap gap-1.5">
                {ACCESSORY_OPTIONS.map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => togglePill(value, accessories, setAccessories)}
                    className={`px-2 py-1 rounded-full text-[11px] font-medium border transition-all ${
                      accessories.includes(value)
                        ? 'bg-purple-700 text-white border-purple-700'
                        : 'bg-white text-gray-600 border-gray-200 hover:border-purple-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Submit */}
          <button
            onClick={handleSubmit}
            disabled={loading || !outfitPhoto}
            className="w-full py-3 font-bold text-lg rounded-xl text-white shadow-md transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ background: 'linear-gradient(to right, #be185d, #7e22ce)' }}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <LoadingSpinner size="sm" /> Analyzing outfit & finding hairstyles...
              </span>
            ) : (
              '✨ Get Hairdo Suggestions'
            )}
          </button>

          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}
        </Card>

        {/* Results */}
        {results && (
          <div className="space-y-6">
            {/* Outfit Analysis Summary */}
            {results.outfitAnalysis && (
              <Card className="p-5">
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Your Outfit</h3>
                <div className="flex flex-wrap gap-2">
                  <span className="px-3 py-1 rounded-full bg-purple-100 text-purple-800 text-xs font-medium">
                    {results.outfitAnalysis.occasion}
                  </span>
                  <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-800 text-xs font-medium">
                    {results.outfitAnalysis.formality}
                  </span>
                  {results.outfitAnalysis.neckline && (
                    <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-medium">
                      {results.outfitAnalysis.neckline}
                    </span>
                  )}
                </div>
              </Card>
            )}

            {/* Suggestions Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {results.suggestions.map((sug, idx) => (
                <Card key={idx} className="overflow-hidden">
                  {/* Reference Image */}
                  {sug.imageUrl && (
                    <div className="aspect-square bg-gray-50">
                      <img
                        src={sug.imageUrl}
                        alt={sug.name}
                        className="w-full h-full object-cover"
                        onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                      />
                    </div>
                  )}
                  <div className="p-5">
                    <h3 className="text-lg font-bold text-gray-900 mb-1">{sug.name}</h3>
                    <div className="flex flex-wrap gap-2 mb-3">
                      <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                        ~{sug.timeMinutes} min
                      </span>
                      {sug.needsHeat && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 text-orange-700">
                          Heat tools
                        </span>
                      )}
                      {sug.accessories?.filter((a) => a !== 'none').map((a, i) => (
                        <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-700">
                          {a}
                        </span>
                      ))}
                    </div>
                    <p className="text-sm text-gray-700 mb-4">{sug.description}</p>

                    {/* Step-by-step */}
                    {sug.steps && sug.steps.length > 0 && (
                      <div className="mb-4">
                        <p className="text-xs font-semibold text-gray-500 mb-2">How to do it:</p>
                        <ol className="space-y-1">
                          {sug.steps.map((step, i) => (
                            <li key={i} className="text-xs text-gray-700 flex gap-2">
                              <span className="font-bold text-purple-600">{i + 1}.</span>
                              <span>{step.replace(/^Step \d+:?\s*/i, '')}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}

                    {/* YouTube Tutorials */}
                    {sug.tutorials && sug.tutorials.length > 0 && (
                      <div>
                        <p className="text-xs font-semibold text-gray-500 mb-2">Watch a tutorial:</p>
                        <div className="space-y-2">
                          {sug.tutorials.map((vid, i) => (
                            <a
                              key={i}
                              href={`https://www.youtube.com/watch?v=${vid.videoId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="flex items-center gap-3 p-2 rounded-lg border border-gray-200 hover:border-red-300 hover:bg-red-50 transition-all group"
                            >
                              <img
                                src={vid.thumbnail}
                                alt={vid.title}
                                className="w-20 h-14 rounded object-cover flex-shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-medium text-gray-900 group-hover:text-red-700 line-clamp-2">{vid.title}</p>
                                <p className="text-[10px] text-gray-500">{vid.channelTitle}</p>
                              </div>
                              <span className="text-red-600 text-lg flex-shrink-0">▶</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
