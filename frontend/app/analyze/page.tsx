'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { getToken, getAuthHeaders } from '@/lib/api';
import PhotoUpload from '@/components/upload/PhotoUpload';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import { getApiUrl } from '@/lib/api-config';

export default function AnalyzePage() {
  const router = useRouter();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [uploadedPhotos, setUploadedPhotos] = useState<File[]>([]);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [clothingPreference, setClothingPreference] = useState<string[]>([]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.push('/login');
      return;
    }
    setIsCheckingAuth(false);

    // Load saved clothing preference from user profile
    (async () => {
      try {
        const resp = await axios.get(getApiUrl('auth/me'), { headers: getAuthHeaders() });
        const prefs = resp.data?.data?.user?.profile?.preferences?.clothingPreference;
        if (Array.isArray(prefs) && prefs.length > 0) setClothingPreference(prefs);
      } catch {}
    })();
  }, [router]);

  const handlePhotosSelected = (photos: File[]) => {
    setUploadedPhotos(photos);
    setError(null);
  };

  const handleAnalyze = async () => {
    if (uploadedPhotos.length === 0) {
      setError('Please upload at least one photo');
      return;
    }

    setIsAnalyzing(true);
    setUploadProgress(0);
    setAnalysisStage('Uploading photos...');
    setError(null);

    try {
      const formData = new FormData();
      uploadedPhotos.forEach((photo) => {
        formData.append('photos', photo);
      });
      // Send clothing preference so the backend can store it and use it
      // for outfit/style-tip prompt injection.
      if (clothingPreference.length > 0) {
        formData.append('clothingPreference', JSON.stringify(clothingPreference));
      }

      // Get token for authentication
      const token = getToken();

      if (!token) {
        throw new Error('No authentication token found. Please log in again.');
      }

      console.log('📤 Uploading', uploadedPhotos.length, 'photos...');
      console.log('🔑 Using token:', token.substring(0, 20) + '...');

      const response = await axios.post(getApiUrl('analysis/analyze'), formData, {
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
            setAnalysisStage('Processing images...');
          }
        }
      });

      setAnalysisStage('Analyzing your style...');
      console.log('✅ Analysis response:', response.data);

      const sessionId = response.data.data?.sessionId;
      if (sessionId) {
        setAnalysisStage('Complete! Redirecting...');
        setTimeout(() => router.push(`/results/${sessionId}`), 500);
      } else {
        throw new Error('No session ID received');
      }
    } catch (err: any) {
      console.error('❌ Analysis error:', err);
      console.error('❌ Error response:', err.response?.data);
      
      // Handle 401 specifically
      if (err.response?.status === 401) {
        setError('Your session has expired. Please log in again.');
        localStorage.removeItem('token');
        setTimeout(() => router.push('/login'), 2000);
      } else {
        setError(err.response?.data?.message || 'Failed to analyze photos. Please try again.');
      }
    } finally {
      setIsAnalyzing(false);
      setUploadProgress(0);
      setAnalysisStage('');
    }
  };

  // Show loading while checking auth
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cover bg-center bg-fixed relative pt-28 pb-12 px-4 sm:px-6 lg:px-8" style={{
      backgroundImage: 'url(/vanitybg.png)',
      imageRendering: 'crisp-edges',
      background: 'url(/vanitybg.png) center center / cover fixed'
    }}>
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-black mb-4" style={{
            textShadow: '0 2px 6px rgba(0,0,0,0.15)'
          }}>
            Discover Your Style
          </h1>
          <p className="text-lg font-semibold text-black max-w-2xl mx-auto" style={{
            textShadow: '0 1px 3px rgba(0,0,0,0.1)'
          }}>
            Upload photos of yourself and let our AI analyze your unique style profile.
            Get personalized fashion recommendations tailored just for you.
          </p>
        </div>

        <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-8 mb-8" style={{
          boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
        }}>
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-black mb-2">
              Upload Your Photos
            </h2>
            <p className="text-black font-semibold">
              For best results, upload 3-5 photos showing different angles and outfits
            </p>
          </div>

          <PhotoUpload
            onPhotosSelected={handlePhotosSelected}
            maxPhotos={10}
            disabled={isAnalyzing}
          />

          {error && (
            <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-800 text-sm">{error}</p>
            </div>
          )}

          {uploadedPhotos.length > 0 && (
            <div className="mt-8">
              <h3 className="text-lg font-bold text-black mb-4">
                Uploaded Photos ({uploadedPhotos.length})
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {uploadedPhotos.map((photo, index) => (
                  <div key={index} className="relative aspect-square rounded-lg overflow-hidden border-2 border-gray-200">
                    <img
                      src={URL.createObjectURL(photo)}
                      alt={`Upload ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Clothing Preference Pills */}
          <div className="mt-8">
            <h3 className="text-lg font-bold text-black mb-2">
              What styles do you usually wear? <span className="text-sm font-normal text-gray-600">(optional)</span>
            </h3>
            <p className="text-sm text-gray-700 mb-3">
              This helps us tailor outfit suggestions and shopping links to your taste.
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                { value: 'western', label: '👗 Western' },
                { value: 'indian', label: '🪷 Indian' },
                { value: 'fusion', label: '✨ Fusion' },
                { value: 'korean', label: '🇰🇷 K-Fashion' },
                { value: 'modest', label: '🧕 Modest' },
                { value: 'streetwear', label: '🔥 Streetwear' },
                { value: 'african', label: '🌍 African' },
              ].map(({ value, label }) => {
                const selected = clothingPreference.includes(value);
                return (
                  <button
                    key={value}
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      setClothingPreference((prev) =>
                        selected ? prev.filter((v) => v !== value) : [...prev, value]
                      );
                    }}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-all border ${
                      selected
                        ? 'bg-purple-700 text-white border-purple-700 shadow-md'
                        : 'bg-white/60 text-gray-800 border-gray-300 hover:border-purple-400 hover:bg-purple-50'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {isAnalyzing && (
            <div className="mt-6 bg-white/10 backdrop-blur-lg border border-white/30 rounded-2xl p-6">
              <div className="flex items-center gap-3 mb-3">
                <LoadingSpinner size="sm" />
                <span className="font-bold text-black">{analysisStage}</span>
              </div>
              {uploadProgress > 0 && uploadProgress < 100 && (
                <div className="w-full bg-primary-200 rounded-full h-2">
                  <div 
                    className="bg-gradient-to-r from-primary-600 to-primary-500 h-2 rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              )}
              {uploadProgress === 100 && (
                <div className="flex items-center gap-2 text-sm text-primary-700">
                  <span className="animate-pulse">⏳</span>
                  <span>This may take 30-60 seconds...</span>
                </div>
              )}
            </div>
          )}

          <div className="mt-8 flex justify-center">
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing || uploadedPhotos.length === 0}
              className="w-full py-4 font-bold text-xl rounded-2xl transition-all disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-[1.02] hover:-translate-y-1 shadow-lg"
              style={{
                background: 'linear-gradient(to right, #be185d, #7e22ce)',
                color: '#ffffff',
                opacity: 1
              }}
            >
              {isAnalyzing ? (
                <span className="flex items-center justify-center gap-2" style={{ color: '#ffffff' }}>
                  <LoadingSpinner size="sm" />
                  {analysisStage || 'Analyzing...'}
                </span>
              ) : (
                <span style={{ color: '#ffffff' }}>✨ Analyze My Style</span>
              )}
            </button>
          </div>
        </div>

        <div className="bg-white/5 backdrop-blur-3xl border border-white/20 shadow-2xl rounded-3xl p-6" style={{
          boxShadow: '0 8px 32px 0 rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.2)'
        }}>
          <h3 className="text-lg font-bold text-black mb-3">
            💡 Tips for Best Results
          </h3>
          <ul className="space-y-2 text-black font-semibold">
            <li>• Use clear, well-lit photos</li>
            <li>• Include full-body shots when possible</li>
            <li>• Show variety in your wardrobe</li>
            <li>• Avoid heavily filtered or edited photos</li>
            <li>• Include photos from different occasions</li>
          </ul>
        </div>
      </div>
    </div>
  );
}