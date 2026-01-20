'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { getToken, getAuthHeaders } from '@/lib/api';
import PhotoUpload from '@/components/upload/PhotoUpload';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { getApiUrl } from '@/lib/api-config';

export default function NailsPage() {
  const router = useRouter();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [uploadedPhotos, setUploadedPhotos] = useState<File[]>([]);
  const [handPhoto, setHandPhoto] = useState<File | null>(null);
  const [outfitPhoto, setOutfitPhoto] = useState<File | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  // User inputs
  const [textDescription, setTextDescription] = useState('');
  const [selectedColors, setSelectedColors] = useState<string[]>([]);
  const [selectedThemes, setSelectedThemes] = useState<string[]>([]);
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>([]);
  const [useLocation, setUseLocation] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; radius: number } | null>(null);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.push('/login');
    } else {
      setIsCheckingAuth(false);
    }
  }, [router]);

  const handlePhotosSelected = (photos: File[]) => {
    setUploadedPhotos(photos);
    setError(null);
  };

  const handleHandPhotoSelected = (photos: File[]) => {
    if (photos.length > 0) {
      setHandPhoto(photos[0]); // Only take the first photo
      setError(null);
    }
  };

  const handleOutfitPhotoSelected = (photos: File[]) => {
    if (photos.length > 0) {
      setOutfitPhoto(photos[0]); // Only take the first photo
      setError(null);
    }
  };

  const handleGetLocation = () => {
    if (navigator.geolocation) {
      setAnalysisStage('Getting your location...');
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            radius: 25
          });
          setUseLocation(true);
          setAnalysisStage('');
        },
        (error) => {
          console.error('Geolocation error:', error);
          setError('Could not get your location. You can still continue without salon recommendations.');
          setAnalysisStage('');
        }
      );
    } else {
      setError('Geolocation is not supported by your browser');
    }
  };

  const colorOptions = [
    { name: 'Red', value: 'red', hex: '#DC143C' },
    { name: 'Pink', value: 'pink', hex: '#FF69B4' },
    { name: 'Blue', value: 'blue', hex: '#4169E1' },
    { name: 'Green', value: 'green', hex: '#32CD32' },
    { name: 'Purple', value: 'purple', hex: '#9370DB' },
    { name: 'Orange', value: 'orange', hex: '#FF8C00' },
    { name: 'Yellow', value: 'yellow', hex: '#FFD700' },
    { name: 'Black', value: 'black', hex: '#000000' },
    { name: 'White', value: 'white', hex: '#FFFFFF' },
    { name: 'Gold', value: 'gold', hex: '#FFD700' },
    { name: 'Silver', value: 'silver', hex: '#C0C0C0' },
    { name: 'Nude', value: 'nude', hex: '#F5DEB3' }
  ];

  const themeOptions = [
    { name: '🌸 Floral', value: 'floral' },
    { name: '✨ Glitter', value: 'glitter' },
    { name: '💎 Minimalist', value: 'minimalist' },
    { name: '🎨 Abstract', value: 'abstract' },
    { name: '🌙 Celestial', value: 'celestial' },
    { name: '🦋 Nature', value: 'nature' },
    { name: '👑 Luxury', value: 'luxury' },
    { name: '🎭 Artistic', value: 'artistic' }
  ];

  const styleOptions = [
    { name: 'Classic', value: 'classic' },
    { name: 'Modern', value: 'modern' },
    { name: 'Elegant', value: 'elegant' },
    { name: 'Bold', value: 'bold' },
    { name: 'Playful', value: 'playful' },
    { name: 'Edgy', value: 'edgy' },
    { name: 'Romantic', value: 'romantic' },
    { name: 'Fun', value: 'fun' }
  ];

  const occasionOptions = [
    { name: 'Wedding', value: 'wedding' },
    { name: 'Party', value: 'party' },
    { name: 'Date', value: 'date' },
    { name: 'Work', value: 'work' },
    { name: 'Casual', value: 'casual' },
    { name: 'Vacation', value: 'vacation' },
    { name: 'Festival', value: 'festival' },
    { name: 'Special Event', value: 'special_event' }
  ];

  const toggleSelection = (value: string, selected: string[], setSelected: React.Dispatch<React.SetStateAction<string[]>>) => {
    if (selected.includes(value)) {
      setSelected(selected.filter(v => v !== value));
    } else {
      setSelected([...selected, value]);
    }
  };

  const handleAnalyze = async () => {
    // Only text description is required
    if (!textDescription.trim()) {
      setError('Please describe what you want! Even something simple like "my outfit is red and im going to a wedding"');
      return;
    }

    setIsAnalyzing(true);
    setUploadProgress(0);
    setAnalysisStage('Starting nail design analysis...');
    setError(null);

    try {
      const formData = new FormData();

      // Add photos (optional)
      uploadedPhotos.forEach((photo) => {
        formData.append('photos', photo);
      });

      // Add hand photo (optional)
      if (handPhoto) {
        formData.append('handPhoto', handPhoto);
      }

      // Add outfit photo (optional)
      if (outfitPhoto) {
        formData.append('outfitPhoto', outfitPhoto);
      }

      // Add text description (required)
      formData.append('textDescription', textDescription);

      // Add predefined options (optional)
      if (selectedColors.length > 0 || selectedThemes.length > 0 || selectedStyles.length > 0 || selectedOccasions.length > 0) {
        formData.append('predefinedOptions', JSON.stringify({
          colors: selectedColors,
          themes: selectedThemes,
          styles: selectedStyles,
          occasions: selectedOccasions
        }));
      }

      // Add location (optional)
      if (useLocation && userLocation) {
        formData.append('userLocation', JSON.stringify(userLocation));
      }

      formData.append('generateAllDesigns', 'true');

      const token = getToken();
      if (!token) {
        throw new Error('No authentication token found. Please log in again.');
      }

      console.log('💅 Starting nail design analysis...');

      const response = await axios.post(getApiUrl('nails/analyze'), formData, {
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const progress = progressEvent.total
            ? Math.round((progressEvent.loaded * 100) / progressEvent.total)
            : 0;
          setUploadProgress(progress);
          if (progress === 100) {
            setAnalysisStage('AI is designing your nails...');
          }
        }
      });

      setAnalysisStage('Generating your nail designs...');
      console.log('✅ Nail analysis response:', response.data);

      const designId = response.data.data?.designId;
      if (designId) {
        setAnalysisStage('Complete! Redirecting...');
        setTimeout(() => router.push(`/nails/results/${designId}`), 500);
      } else {
        throw new Error('No design ID received');
      }
    } catch (err: any) {
      console.error('❌ Nail analysis error:', err);
      console.error('❌ Error response:', err.response?.data);

      if (err.response?.status === 401) {
        setError('Your session has expired. Please log in again.');
        localStorage.removeItem('token');
        setTimeout(() => router.push('/login'), 2000);
      } else if (err.response?.data?.moderationFlags) {
        setError('Content violates safety guidelines. Please try a different description.');
      } else {
        setError(err.response?.data?.message || 'Failed to analyze nail design. Please try again.');
      }
    } finally {
      setIsAnalyzing(false);
      setUploadProgress(0);
      setAnalysisStage('');
    }
  };

  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cover bg-center bg-fixed relative" style={{
      backgroundImage: 'url(/vanity-bg.png)',
      imageRendering: 'crisp-edges',
      background: 'url(/vanity-bg.png) center center / cover fixed'
    }}>
      <div className="min-h-screen pt-28 pb-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <div className="flex items-center justify-center gap-2 mb-4">
              <span className="text-4xl">💅</span>
              <h1 className="text-4xl font-bold text-black" style={{
                textShadow: '0 2px 6px rgba(0,0,0,0.15)'
              }}>
                Nail Inspirations
              </h1>
            </div>
            <p className="text-lg font-semibold text-black max-w-2xl mx-auto" style={{
              textShadow: '0 1px 3px rgba(0,0,0,0.1)'
            }}>
              Tell us what you want - upload inspiration photos, describe your vibe, or just tell us about your outfit and event.
              We'll design the perfect nails for you!
            </p>
          </div>

          <div className="bg-transparent border-3 border-black/20 shadow-xl rounded-2xl p-8 mb-8">
          {/* Text Description - REQUIRED */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Describe What You Want <span className="text-red-500">*</span>
            </h2>
            <p className="text-sm text-gray-500 mb-4">
              Not sure? That's okay! Just tell us ANYTHING - like "my outfit is red and im going to an indian wedding" or "something fun for vacation"
            </p>
            <textarea
              value={textDescription}
              onChange={(e) => setTextDescription(e.target.value)}
              placeholder="Example: My outfit is red and im attending an indian wedding, or I want something elegant for a date night, or Just give me something fun and colorful!"
              className="w-full p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-pink-500 focus:border-transparent resize-none"
              rows={4}
              disabled={isAnalyzing}
            />
          </div>

          {/* Photo Upload - OPTIONAL */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Upload Inspiration Photos <span className="text-gray-400">(Optional)</span>
            </h2>
            <p className="text-gray-600 mb-4">
              Have nail designs you love? Upload 1-5 inspiration photos (from Instagram, Pinterest, or anywhere!)
            </p>
            <PhotoUpload
              onPhotosSelected={handlePhotosSelected}
              maxPhotos={5}
              disabled={isAnalyzing}
            />
          </div>

          {/* Hand Photo Upload - OPTIONAL */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Upload a Photo of Your Hand <span className="text-gray-400">(Optional)</span>
            </h2>
            <p className="text-gray-600 mb-4">
              Upload a photo of your hand so our AI can analyze your skin tone, undertones, and recommend colors that complement you perfectly.
              We can also detect skin conditions like dryness and provide helpful tips!
            </p>
            <PhotoUpload
              onPhotosSelected={handleHandPhotoSelected}
              maxPhotos={1}
              disabled={isAnalyzing}
            />
            {handPhoto && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-800 text-sm">✅ Hand photo uploaded - we'll analyze your skin tone and provide personalized recommendations!</p>
              </div>
            )}
          </div>

          {/* Outfit Photo Upload - OPTIONAL */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Upload Your Outfit Photo <span className="text-gray-400">(Optional)</span>
            </h2>
            <p className="text-gray-600 mb-4">
              Planning nails for a specific outfit? Upload a photo of what you'll be wearing! Our AI will analyze the colors, style, and vibe to create perfectly matching nail designs.
            </p>
            <PhotoUpload
              onPhotosSelected={handleOutfitPhotoSelected}
              maxPhotos={1}
              disabled={isAnalyzing}
            />
            {outfitPhoto && (
              <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-800 text-sm">✅ Outfit photo uploaded - we'll match your nail design to your outfit's colors and style!</p>
              </div>
            )}
          </div>

          {/* Color Selection - OPTIONAL */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Colors <span className="text-gray-400">(Optional)</span>
            </h2>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
              {colorOptions.map((color) => (
                <button
                  key={color.value}
                  onClick={() => toggleSelection(color.value, selectedColors, setSelectedColors)}
                  disabled={isAnalyzing}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    selectedColors.includes(color.value)
                      ? 'border-pink-500 bg-pink-50'
                      : 'border-gray-200 hover:border-pink-300'
                  }`}
                >
                  <div
                    className="w-8 h-8 rounded-full mx-auto mb-1 border border-gray-300"
                    style={{ backgroundColor: color.hex }}
                  />
                  <span className="text-xs text-gray-700">{color.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Theme Selection - OPTIONAL */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Themes <span className="text-gray-400">(Optional)</span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {themeOptions.map((theme) => (
                <button
                  key={theme.value}
                  onClick={() => toggleSelection(theme.value, selectedThemes, setSelectedThemes)}
                  disabled={isAnalyzing}
                  className={`p-3 rounded-lg border-2 transition-all text-sm ${
                    selectedThemes.includes(theme.value)
                      ? 'border-pink-500 bg-pink-50'
                      : 'border-gray-200 hover:border-pink-300'
                  }`}
                >
                  {theme.name}
                </button>
              ))}
            </div>
          </div>

          {/* Style Selection - OPTIONAL */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Style <span className="text-gray-400">(Optional)</span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {styleOptions.map((style) => (
                <button
                  key={style.value}
                  onClick={() => toggleSelection(style.value, selectedStyles, setSelectedStyles)}
                  disabled={isAnalyzing}
                  className={`p-3 rounded-lg border-2 transition-all text-sm ${
                    selectedStyles.includes(style.value)
                      ? 'border-pink-500 bg-pink-50'
                      : 'border-gray-200 hover:border-pink-300'
                  }`}
                >
                  {style.name}
                </button>
              ))}
            </div>
          </div>

          {/* Occasion Selection - OPTIONAL */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Occasion <span className="text-gray-400">(Optional)</span>
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {occasionOptions.map((occasion) => (
                <button
                  key={occasion.value}
                  onClick={() => toggleSelection(occasion.value, selectedOccasions, setSelectedOccasions)}
                  disabled={isAnalyzing}
                  className={`p-3 rounded-lg border-2 transition-all text-sm ${
                    selectedOccasions.includes(occasion.value)
                      ? 'border-pink-500 bg-pink-50'
                      : 'border-gray-200 hover:border-pink-300'
                  }`}
                >
                  {occasion.name}
                </button>
              ))}
            </div>
          </div>

          {/* Location - OPTIONAL */}
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Find Nearby Nail Salons <span className="text-gray-400">(Optional)</span>
            </h2>
            <p className="text-gray-600 mb-4">
              Get recommendations for nail salons near you
            </p>
            {!useLocation ? (
              <button
                onClick={handleGetLocation}
                disabled={isAnalyzing}
                className="px-6 py-3 bg-white border-2 border-pink-500 text-pink-600 rounded-lg hover:bg-pink-50 transition-colors disabled:opacity-50"
              >
                📍 Use My Location
              </button>
            ) : (
              <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-green-800">✅ Location enabled - we'll find salons near you!</p>
                <button
                  onClick={() => setUseLocation(false)}
                  className="text-sm text-green-600 hover:text-green-800 mt-2"
                >
                  Remove location
                </button>
              </div>
            )}
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {/* Analyze Button */}
          <button
            onClick={handleAnalyze}
            disabled={isAnalyzing || !textDescription.trim()}
            className="w-full py-4 bg-gradient-to-r from-pink-500 to-purple-500 text-white font-semibold rounded-lg hover:from-pink-600 hover:to-purple-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105"
          >
            {isAnalyzing ? (
              <span className="flex items-center justify-center gap-2">
                <LoadingSpinner size="sm" />
                {analysisStage || 'Designing your nails...'}
              </span>
            ) : (
              '✨ Design My Nails!'
            )}
          </button>

          {uploadProgress > 0 && uploadProgress < 100 && (
            <div className="mt-4">
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-pink-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
              <p className="text-sm text-gray-600 text-center mt-2">{uploadProgress}% uploaded</p>
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
