'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import PhotoUpload from '@/components/upload/PhotoUpload';

export default function HennaPage() {
  const router = useRouter();

  // State for form inputs
  const [inspirationPhotos, setInspirationPhotos] = useState<File[]>([]);
  const [bodyPartPhoto, setBodyPartPhoto] = useState<File | null>(null);
  const [outfitPhoto, setOutfitPhoto] = useState<File | null>(null);
  const [textDescription, setTextDescription] = useState('');

  // Henna-specific options
  const [selectedBodyParts, setSelectedBodyParts] = useState<string[]>([]);
  const [bodyPartDetails, setBodyPartDetails] = useState<{[key: string]: string}>({});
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

  // Body part options
  const bodyPartOptions = [
    { value: 'hands', label: 'Hands', details: ['Palm', 'Back of hand', 'Fingers only', 'Full hand'] },
    { value: 'feet', label: 'Feet', details: ['Top of foot', 'Sole', 'Ankle', 'Full foot'] },
    { value: 'arms', label: 'Arms', details: ['Forearm', 'Full arm', 'Shoulder'] },
    { value: 'back', label: 'Back', details: ['Upper back', 'Lower back', 'Full back'] },
    { value: 'other', label: 'Other', details: ['Custom area'] }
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

  // Coverage options with descriptions
  const coverageOptions = [
    { value: 'fingertips', label: 'Fingertips only', description: 'Delicate patterns on fingertips only' },
    { value: 'half', label: 'Half hand/foot', description: 'From fingers/toes to mid-palm/mid-foot' },
    { value: 'full', label: 'Full hand/foot', description: 'Entire hand/foot from tips to wrist/ankle' },
    { value: 'extended', label: 'Extended (up to elbow/knee)', description: 'Covers entire forearm to elbow or leg to knee' }
  ];

  // State for custom coverage
  const [customCoverage, setCustomCoverage] = useState('');

  const handleInspirationPhotosSelected = (photos: File[]) => {
    setInspirationPhotos(photos);
    setError(null);
  };

  const handleBodyPartPhotoSelected = (photos: File[]) => {
    if (photos.length > 0) {
      setBodyPartPhoto(photos[0]);
      setError(null);
    }
  };

  const handleOutfitPhotoSelected = (photos: File[]) => {
    if (photos.length > 0) {
      setOutfitPhoto(photos[0]);
      setError(null);
    }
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

      if (bodyPartPhoto) {
        formData.append('bodyPartPhoto', bodyPartPhoto);
      }

      if (outfitPhoto) {
        formData.append('outfitPhoto', outfitPhoto);
      }

      // Add text description
      formData.append('textDescription', textDescription);

      // Add henna-specific options as JSON
      const options = {
        bodyPart: selectedBodyParts.join(', '), // Join multiple body parts
        bodyParts: selectedBodyParts, // Also send as array for backend
        bodyPartDetails, // Details for each body part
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
      const response = await fetch('http://localhost:5000/api/henna/analyze', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Analysis failed');
      }

      // Navigate to results page
      router.push(`/henna/results/${data.data.designId}`);

    } catch (err: any) {
      console.error('Henna analysis error:', err);
      setError(err.message || 'Failed to analyze henna design. Please try again.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-red-50 to-pink-50">
      <div className="max-w-4xl mx-auto px-4 pt-28 pb-8">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-900 mb-2">Henna Design Generator</h1>
          <p className="text-gray-600">
            Get personalized henna designs with AI - from traditional bridal to modern minimalist
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">

          {/* Inspiration Photos */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Inspiration Photos <span className="text-gray-400">(Optional)</span>
            </h2>
            <p className="text-gray-600 mb-4">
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
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Photo of Body Part <span className="text-gray-400">(Optional but Recommended)</span>
            </h2>
            <p className="text-gray-600 mb-4">
              Upload a photo of your hand/foot/arm to help us predict henna stain color and customize the design to your skin tone.
            </p>
            <PhotoUpload
              onPhotosSelected={handleBodyPartPhotoSelected}
              maxPhotos={1}
              disabled={isAnalyzing}
            />
            {bodyPartPhoto && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-800 text-sm">Photo uploaded - we'll analyze your skin tone and predict henna color!</p>
              </div>
            )}
          </div>

          {/* Outfit Photo */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Upload Your Outfit Photo <span className="text-gray-400">(Optional)</span>
            </h2>
            <p className="text-gray-600 mb-4">
              Planning henna for a wedding or special event? Upload your outfit photo to get designs that match your colors and style!
            </p>
            <PhotoUpload
              onPhotosSelected={handleOutfitPhotoSelected}
              maxPhotos={1}
              disabled={isAnalyzing}
            />
            {outfitPhoto && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-800 text-sm">Outfit photo uploaded - we'll match your henna to your outfit!</p>
              </div>
            )}
          </div>

          {/* Body Part Selection */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">
              Where do you want henna? <span className="text-sm text-gray-500">(select all that apply)</span>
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

                {/* Show detail options for each selected body part */}
                {selectedBodyParts.map(selectedPart => {
                  const partOption = bodyPartOptions.find(p => p.value === selectedPart);
                  if (!partOption || partOption.details.length === 0) return null;

                  return (
                    <div key={selectedPart} className="bg-orange-50 rounded-lg p-4">
                      <p className="text-sm font-medium text-orange-900 mb-2">
                        {partOption.label} - Specific area (optional):
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {partOption.details.map(detail => (
                          <label key={detail} className="flex items-center space-x-2 cursor-pointer">
                            <input
                              type="radio"
                              name={`detail-${selectedPart}`}
                              value={detail}
                              checked={bodyPartDetails[selectedPart] === detail}
                              onChange={(e) => setBodyPartDetails(prev => ({
                                ...prev,
                                [selectedPart]: e.target.value
                              }))}
                              className="w-3 h-3 text-orange-600"
                              disabled={isAnalyzing}
                            />
                            <span className="text-sm text-gray-700">{detail}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Design Style */}
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Design Style (select all that apply)</h2>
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
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Occasion</h2>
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
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Complexity Level</h2>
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
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-4">Pattern Preferences (select all that apply)</h2>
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
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">Coverage</h2>
            <p className="text-sm text-gray-500 mb-4">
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
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Find Nearby Henna Artists <span className="text-gray-400">(Optional)</span>
            </h2>
            <p className="text-gray-600 mb-4">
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
          <div className="bg-white rounded-2xl shadow-lg p-6">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Describe What You Want <span className="text-red-500">*</span>
            </h2>
            <p className="text-gray-600 mb-4">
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
            className="w-full bg-gradient-to-r from-orange-500 to-red-500 text-white font-semibold py-4 px-6 rounded-xl hover:from-orange-600 hover:to-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg"
          >
            {isAnalyzing ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Generating your personalized henna designs...
              </span>
            ) : (
              'Generate Henna Designs'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
