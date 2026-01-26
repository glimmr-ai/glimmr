'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import PhotoUpload from '@/components/upload/PhotoUpload';
import { getApiUrl } from '@/lib/api-config';

export default function HennaPage() {
  const router = useRouter();

  // State for form inputs
  const [inspirationPhotos, setInspirationPhotos] = useState<File[]>([]);
  const [bodyPartPhotos, setBodyPartPhotos] = useState<File[]>([]);
  const [outfitPhotos, setOutfitPhotos] = useState<File[]>([]);
  const [textDescription, setTextDescription] = useState('');

  // Henna-specific options
  const [selectedBodyParts, setSelectedBodyParts] = useState<string[]>([]);
  const [bodyPartDetails, setBodyPartDetails] = useState<{[key: string]: string[]}>({});
  const [designStyle, setDesignStyle] = useState<string[]>([]);
  const [occasion, setOccasion] = useState('');
  const [complexity, setComplexity] = useState('');
  const [patterns, setPatterns] = useState<string[]>([]);
  const [coverage, setCoverage] = useState('');

  // UI state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [useLocation, setUseLocation] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; radius: number } | null>(null);

  // Body part options with granular multi-select details
  const bodyPartOptions = [
    {
      value: 'hands',
      label: 'Hands',
      multiSelect: true,
      details: [
        { value: 'palm', label: 'Palm (front)' },
        { value: 'back_of_hand', label: 'Back of hand' },
        { value: 'fingers_only', label: 'Fingers only' },
        { value: 'half_hand', label: 'Half hand (fingers to mid-palm)' },
        { value: 'full_hand', label: 'Full hand (palm + back)' }
      ]
    },
    {
      value: 'arms',
      label: 'Arms',
      multiSelect: true,
      details: [
        { value: 'wrist_cuff', label: 'Wrist cuff/band only' },
        { value: 'inner_forearm', label: 'Inner forearm' },
        { value: 'outer_forearm', label: 'Outer forearm' },
        { value: 'full_forearm', label: 'Full forearm (inner + outer)' },
        { value: 'up_to_elbow', label: 'Up to elbow' },
        { value: 'up_to_shoulder', label: 'Up to shoulder' },
        { value: 'up_to_blouse_line', label: 'Up to blouse line (bridal full sleeve)' }
      ]
    },
    {
      value: 'feet',
      label: 'Feet',
      multiSelect: true,
      details: [
        { value: 'toes_only', label: 'Toes only' },
        { value: 'top_of_foot', label: 'Top of foot' },
        { value: 'sole', label: 'Sole (bottom of foot)' },
        { value: 'ankle_band', label: 'Ankle band' },
        { value: 'full_foot', label: 'Full foot (top + ankle)' }
      ]
    },
    {
      value: 'legs',
      label: 'Legs',
      multiSelect: true,
      details: [
        { value: 'ankle_to_mid_calf', label: 'Ankle to mid-calf' },
        { value: 'up_to_knee', label: 'Up to knee' },
        { value: 'front_shin', label: 'Front of shin' },
        { value: 'back_calf', label: 'Back of calf' },
        { value: 'full_lower_leg', label: 'Full lower leg (front + back)' }
      ]
    },
    {
      value: 'back',
      label: 'Back',
      multiSelect: true,
      details: [
        { value: 'upper_back', label: 'Upper back' },
        { value: 'lower_back', label: 'Lower back' },
        { value: 'full_back', label: 'Full back' }
      ]
    },
    { value: 'other', label: 'Other', multiSelect: false, details: [] }
  ];

  // Design style options
  const designStyles = [
    'Traditional Indian/Pakistani',
    'Arabic/Gulf',
    'Moroccan',
    'Indo-Arabic Fusion',
    'Modern/Contemporary',
    'Minimalist',
    'Bridal (heavy, intricate)'
  ];

  // Occasion options
  const occasions = [
    'Wedding - Bride',
    'Wedding - Guest',
    'Wedding - Family',
    'Eid/Religious Festival',
    'Diwali',
    'Karva Chauth',
    'Casual/Just for fun',
    'Photo shoot',
    'Other celebration'
  ];

  // Complexity levels
  const complexityLevels = [
    { value: 'simple', label: 'Simple', description: 'Quick, basic patterns (30-60 min)' },
    { value: 'medium', label: 'Medium', description: 'Moderate detail (1-2 hours)' },
    { value: 'intricate', label: 'Intricate', description: 'Detailed, time-consuming (2-4 hours)' },
    { value: 'full_coverage', label: 'Full Coverage', description: 'Extensive bridal-style (4+ hours)' }
  ];

  // Pattern preferences
  const patternOptions = [
    'Floral',
    'Paisley',
    'Geometric',
    'Mandala',
    'Arabic vines',
    'Peacock motifs',
    'Traditional motifs (mango, elephant)',
    'Modern abstract'
  ];

  // Coverage density options (how filled the design should be)
  const coverageOptions = [
    { value: 'minimal', label: 'Minimal/Sparse', description: 'Light, airy patterns with lots of negative space' },
    { value: 'moderate', label: 'Moderate', description: 'Balanced mix of design and negative space' },
    { value: 'dense', label: 'Dense/Full', description: 'Heavily filled patterns with minimal negative space' },
    { value: 'bridal_full', label: 'Bridal Full Coverage', description: 'Maximum density, every space filled with intricate details (traditional bridal style)' }
  ];

  // State for custom coverage
  const [customCoverage, setCustomCoverage] = useState('');

  // State for "Other" body part description
  const [otherBodyPartDescription, setOtherBodyPartDescription] = useState('');

  const handleInspirationPhotosSelected = (photos: File[]) => {
    setInspirationPhotos(photos);
    setError(null);
  };

  const handleBodyPartPhotoSelected = (photos: File[]) => {
    setBodyPartPhotos(photos);
    setError(null);
  };

  const handleOutfitPhotoSelected = (photos: File[]) => {
    setOutfitPhotos(photos);
    setError(null);
  };

  const handleStyleToggle = (style: string) => {
    setDesignStyle(prev =>
      prev.includes(style)
        ? prev.filter(s => s !== style)
        : [...prev, style]
    );
  };

  const handlePatternToggle = (pattern: string) => {
    setPatterns(prev =>
      prev.includes(pattern)
        ? prev.filter(p => p !== pattern)
        : [...prev, pattern]
    );
  };

  const handleBodyPartToggle = (bodyPart: string) => {
    setSelectedBodyParts(prev =>
      prev.includes(bodyPart)
        ? prev.filter(bp => bp !== bodyPart)
        : [...prev, bodyPart]
    );
  };

  const handleGetLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            radius: 25
          });
          setUseLocation(true);
        },
        (error) => {
          console.error('Geolocation error:', error);
          setError('Could not get your location. You can still continue without artist recommendations.');
        }
      );
    } else {
      setError('Geolocation is not supported by your browser');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!textDescription.trim()) {
      setError('Please provide a description of what you want');
      return;
    }

    if (selectedBodyParts.length === 0) {
      setError('Please select at least one body part for henna');
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      const formData = new FormData();

      // Add photos
      inspirationPhotos.forEach(photo => {
        formData.append('photos', photo);
      });

      // Append multiple body part photos
      bodyPartPhotos.forEach((photo) => {
        formData.append('bodyPartPhoto', photo);
      });

      // Append multiple outfit photos
      outfitPhotos.forEach((photo) => {
        formData.append('outfitPhoto', photo);
      });

      // Add text description
      formData.append('textDescription', textDescription);

      // Add henna-specific options as JSON
      const options = {
        bodyPart: selectedBodyParts.join(', '), // Join multiple body parts
        bodyParts: selectedBodyParts, // Also send as array for backend
        bodyPartDetails, // Details for each body part
        otherBodyPartDescription, // Custom body part description when "Other" is selected
        designStyle,
        occasion,
        complexity,
        patterns,
        coverage,
        customCoverage // Include custom coverage description
      };
      formData.append('predefinedOptions', JSON.stringify(options));

      // Add location if user opted in
      if (useLocation && userLocation) {
        formData.append('userLocation', JSON.stringify(userLocation));
      }

      const token = localStorage.getItem('token');
      const apiUrl = getApiUrl('henna/analyze');
      console.log('🔍 Submitting to:', apiUrl);
      console.log('🔍 FormData entries:', Array.from(formData.entries()).map(([k, v]) => [k, typeof v === 'object' && v instanceof File ? `File: ${v.name}` : v]));

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      console.log('✅ Response status:', response.status);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Analysis failed');
      }

      // Navigate to results page
      router.push(`/henna/results/${data.data.designId}`);

    } catch (err: any) {
      console.error('❌ Henna analysis error:', err);
      console.error('❌ Error type:', err.constructor.name);
      console.error('❌ Error message:', err.message);
      console.error('❌ Full error:', err);
      setError(err.message || 'Failed to analyze henna design. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-cover bg-center bg-fixed relative" style={{
      backgroundImage: 'url(/vanitybg.png)',
      imageRendering: 'crisp-edges',
      background: 'url(/vanitybg.png) center center / cover fixed'
    }}>
      <div className="max-w-4xl mx-auto px-4 pt-28 pb-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-black mb-2" style={{
            textShadow: '0 2px 6px rgba(0,0,0,0.15)'
          }}>Henna Design Generator</h1>
          <p className="text-lg font-semibold text-black" style={{
            textShadow: '0 1px 3px rgba(0,0,0,0.1)'
          }}>
            Get personalized henna designs with AI - from traditional bridal to modern minimalist
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">

          {/* Inspiration Photos */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-2">
              Inspiration Photos <span className="text-sm font-semibold text-gray-600">(optional)</span>
            </h2>
            <p className="text-black font-semibold mb-4">
              Upload photos of henna designs you like. Our AI will understand your style preferences.
            </p>
            <PhotoUpload
              onPhotosSelected={handleInspirationPhotosSelected}
              maxPhotos={5}
              disabled={isAnalyzing}
            />
            {inspirationPhotos.length > 0 && (
              <p className="mt-3 text-sm text-green-600">
                {inspirationPhotos.length} inspiration photo{inspirationPhotos.length > 1 ? 's' : ''} selected
              </p>
            )}
          </div>

          {/* Body Part Photo */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-2">
              Photo of Body Part <span className="text-sm font-semibold text-gray-600">(optional, recommended)</span>
            </h2>
            <p className="text-black font-semibold mb-4">
              Upload a photo of your hand/foot/arm to help us predict henna stain color and customize the design to your skin tone.
            </p>
            <PhotoUpload
              onPhotosSelected={handleBodyPartPhotoSelected}
              maxPhotos={5}
              disabled={isAnalyzing}
            />
            {bodyPartPhotos.length > 0 && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-800 text-sm font-semibold">
                  {bodyPartPhotos.length} photo{bodyPartPhotos.length > 1 ? 's' : ''} uploaded - we'll analyze your skin tone and predict henna color!
                </p>
              </div>
            )}
          </div>

          {/* Outfit Photo */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-2">
              Upload Your Outfit Photo <span className="text-sm font-semibold text-gray-600">(optional)</span>
            </h2>
            <p className="text-black font-semibold mb-4">
              Planning henna for a wedding or special event? Upload your outfit photo to get designs that match your colors and style!
            </p>
            <PhotoUpload
              onPhotosSelected={handleOutfitPhotoSelected}
              maxPhotos={3}
              disabled={isAnalyzing}
            />
            {outfitPhotos.length > 0 && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-800 text-sm font-semibold">
                  {outfitPhotos.length} outfit photo{outfitPhotos.length > 1 ? 's' : ''} uploaded - we'll match your henna to your outfit!
                </p>
              </div>
            )}
          </div>

          {/* Body Part Selection */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-4">
              Where do you want henna? <span className="text-sm font-semibold text-gray-600">(select all that apply)</span>
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {bodyPartOptions.map(part => (
                <button
                  key={part.value}
                  type="button"
                  onClick={() => handleBodyPartToggle(part.value)}
                  disabled={isAnalyzing}
                  className={`p-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                    selectedBodyParts.includes(part.value)
                      ? 'border-orange-500 bg-orange-50 text-orange-700'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-orange-300'
                  }`}
                >
                  {part.label}
                </button>
              ))}
            </div>
            {selectedBodyParts.length > 0 && (
              <div className="mt-4 space-y-4">
                <p className="text-sm font-medium text-gray-700">
                  Selected: {selectedBodyParts.map(bp => bodyPartOptions.find(p => p.value === bp)?.label).join(', ')}
                </p>

                {/* Show text input for "Other" body part */}
                {selectedBodyParts.includes('other') && (
                  <div className="bg-orange-50 rounded-lg p-4">
                    <label className="block text-sm font-medium text-orange-900 mb-2">
                      Describe where you want henna:
                    </label>
                    <input
                      type="text"
                      value={otherBodyPartDescription}
                      onChange={(e) => setOtherBodyPartDescription(e.target.value)}
                      placeholder="E.g., shoulder, neck, belly, thigh..."
                      className="w-full px-4 py-2 border border-orange-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent text-sm"
                      disabled={isAnalyzing}
                    />
                  </div>
                )}

                {/* Show detail options for each selected body part - multi-select checkboxes */}
                {selectedBodyParts.map(selectedPart => {
                  const partOption = bodyPartOptions.find(p => p.value === selectedPart);
                  if (!partOption || partOption.details.length === 0 || selectedPart === 'other') return null;

                  const handleDetailToggle = (detailValue: string) => {
                    setBodyPartDetails(prev => {
                      const currentDetails = prev[selectedPart] || [];
                      if (currentDetails.includes(detailValue)) {
                        return {
                          ...prev,
                          [selectedPart]: currentDetails.filter(d => d !== detailValue)
                        };
                      } else {
                        return {
                          ...prev,
                          [selectedPart]: [...currentDetails, detailValue]
                        };
                      }
                    });
                  };

                  return (
                    <div key={selectedPart} className="bg-orange-50 rounded-lg p-4">
                      <p className="text-sm font-medium text-orange-900 mb-2">
                        {partOption.label} - Select specific areas (choose all that apply):
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {partOption.details.map(detail => (
                          <label key={detail.value} className="flex items-center space-x-2 cursor-pointer hover:bg-orange-100 p-1 rounded">
                            <input
                              type="checkbox"
                              checked={(bodyPartDetails[selectedPart] || []).includes(detail.value)}
                              onChange={() => handleDetailToggle(detail.value)}
                              className="w-4 h-4 text-orange-600 rounded"
                              disabled={isAnalyzing}
                            />
                            <span className="text-sm text-gray-700">{detail.label}</span>
                          </label>
                        ))}
                      </div>
                      {(bodyPartDetails[selectedPart] || []).length > 0 && (
                        <p className="mt-2 text-xs text-orange-700">
                          Selected: {(bodyPartDetails[selectedPart] || []).map(v =>
                            partOption.details.find(d => d.value === v)?.label
                          ).filter(Boolean).join(', ')}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Design Style */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-4">
              Design Style <span className="text-sm font-semibold text-gray-600">(select all that apply)</span>
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {designStyles.map(style => (
                <button
                  key={style}
                  type="button"
                  onClick={() => handleStyleToggle(style)}
                  disabled={isAnalyzing}
                  className={`p-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                    designStyle.includes(style)
                      ? 'border-orange-500 bg-orange-50 text-orange-700'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-orange-300'
                  }`}
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          {/* Occasion */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-4">Occasion</h2>
            <select
              value={occasion}
              onChange={(e) => setOccasion(e.target.value)}
              disabled={isAnalyzing}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
            >
              <option value="">Select an occasion</option>
              {occasions.map(occ => (
                <option key={occ} value={occ}>{occ}</option>
              ))}
            </select>
          </div>

          {/* Complexity Level */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-4">Complexity Level</h2>
            <div className="space-y-3">
              {complexityLevels.map(level => (
                <label key={level.value} className="flex items-start space-x-3 cursor-pointer p-3 rounded-lg hover:bg-gray-50">
                  <input
                    type="radio"
                    name="complexity"
                    value={level.value}
                    checked={complexity === level.value}
                    onChange={(e) => setComplexity(e.target.value)}
                    className="mt-1 w-4 h-4 text-orange-600"
                    disabled={isAnalyzing}
                  />
                  <div>
                    <div className="font-medium text-gray-900">{level.label}</div>
                    <div className="text-sm text-gray-500">{level.description}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Pattern Preferences */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-4">
              Pattern Preferences <span className="text-sm font-semibold text-gray-600">(select all that apply)</span>
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {patternOptions.map(pattern => (
                <button
                  key={pattern}
                  type="button"
                  onClick={() => handlePatternToggle(pattern)}
                  disabled={isAnalyzing}
                  className={`p-3 rounded-lg border-2 text-sm font-medium transition-colors ${
                    patterns.includes(pattern)
                      ? 'border-orange-500 bg-orange-50 text-orange-700'
                      : 'border-gray-200 bg-white text-gray-700 hover:border-orange-300'
                  }`}
                >
                  {pattern}
                </button>
              ))}
            </div>
          </div>

          {/* Coverage */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-2">Coverage</h2>
            <p className="text-sm text-black font-semibold mb-4">
              Choose how much area you want covered with henna
            </p>
            <div className="space-y-2">
              {coverageOptions.map(cov => (
                <label key={cov.value} className="flex items-start space-x-3 cursor-pointer p-3 rounded-lg hover:bg-gray-50">
                  <input
                    type="radio"
                    name="coverage"
                    value={cov.value}
                    checked={coverage === cov.value}
                    onChange={(e) => setCoverage(e.target.value)}
                    className="mt-1 w-4 h-4 text-orange-600"
                    disabled={isAnalyzing}
                  />
                  <div>
                    <div className="font-medium text-gray-900">{cov.label}</div>
                    <div className="text-sm text-gray-500">{cov.description}</div>
                  </div>
                </label>
              ))}
            </div>

            {/* Custom coverage input */}
            <div className="mt-4 pt-4 border-t border-gray-200">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Or describe your own coverage preference:
              </label>
              <textarea
                value={customCoverage}
                onChange={(e) => setCustomCoverage(e.target.value)}
                placeholder="E.g., 'I want dense patterns on palms but light delicate work on the back' or 'Full sleeve with bride and groom portraits on palms'"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent resize-none text-sm"
                rows={3}
                disabled={isAnalyzing}
              />
            </div>
          </div>

          {/* Location - OPTIONAL */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-2">
              Find Nearby Henna Artists <span className="text-sm font-semibold text-gray-600">(optional)</span>
            </h2>
            <p className="text-black font-semibold mb-4">
              Get recommendations for henna artists and mehndi specialists near you
            </p>
            {!useLocation ? (
              <button
                type="button"
                onClick={handleGetLocation}
                disabled={isAnalyzing}
                className="px-6 py-3 bg-white border-2 border-orange-500 text-orange-600 rounded-lg hover:bg-orange-50 transition-colors disabled:opacity-50"
              >
                📍 Use My Location
              </button>
            ) : (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-800">✅ Location enabled - we'll find henna artists near you!</p>
                <button
                  type="button"
                  onClick={() => setUseLocation(false)}
                  className="text-sm text-green-600 hover:text-green-800 mt-2"
                >
                  Remove location
                </button>
              </div>
            )}
          </div>

          {/* Text Description */}
          <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
            boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
          }}>
            <h2 className="text-2xl font-bold text-black mb-2">
              Describe What You Want <span className="text-red-500">*</span>
            </h2>
            <p className="text-black font-semibold mb-4">
              Tell us about your vision! Examples: "I want traditional bridal henna with peacock motifs" or "Simple modern geometric patterns for everyday wear"
            </p>
            <textarea
              value={textDescription}
              onChange={(e) => setTextDescription(e.target.value)}
              disabled={isAnalyzing}
              placeholder="E.g., I'm attending my sister's wedding and want elegant Arabic-style henna on my hands that matches my red and gold lehenga..."
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent resize-none"
              rows={4}
            />
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isAnalyzing}
            className="w-full py-4 font-bold text-xl rounded-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] hover:-translate-y-1 shadow-lg"
            style={{
              background: 'linear-gradient(to right, #be185d, #7e22ce)',
              color: '#ffffff',
              opacity: 1
            }}
          >
            {isAnalyzing ? (
              <span className="flex items-center justify-center gap-2" style={{ color: '#ffffff' }}>
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Generating your personalized henna designs...
              </span>
            ) : (
              <span style={{ color: '#ffffff' }}>🎨 Generate Henna Designs</span>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
