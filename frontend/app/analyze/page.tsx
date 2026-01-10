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

  useEffect(() => {
    // Check authentication on mount
    const token = getToken();
    console.log('🔑 Token exists:', !!token);
    console.log('🔑 Token value:', token?.substring(0, 20) + '...');

    if (!token) {
      console.log('❌ No token found, redirecting to login');
      router.push('/login');
    } else {
      setIsCheckingAuth(false);
    }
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
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-primary-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Discover Your Style
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Upload photos of yourself and let our AI analyze your unique style profile.
            Get personalized fashion recommendations tailored just for you.
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8 mb-8">
          <div className="mb-8">
            <h2 className="text-2xl font-semibold text-gray-900 mb-2">
              Upload Your Photos
            </h2>
            <p className="text-gray-600">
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
              <h3 className="text-lg font-medium text-gray-900 mb-4">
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

          {isAnalyzing && (
            <div className="mt-6 bg-primary-50 border border-primary-200 rounded-lg p-6">
              <div className="flex items-center gap-3 mb-3">
                <LoadingSpinner size="sm" />
                <span className="font-medium text-primary-700">{analysisStage}</span>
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
              className="px-8 py-4 bg-gradient-to-r from-primary-600 to-primary-500 text-white font-semibold rounded-xl hover:from-primary-700 hover:to-primary-400 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 transform hover:scale-105 flex items-center gap-2"
            >
              {isAnalyzing ? (
                <>
                  <LoadingSpinner size="sm" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <span>Analyze My Style</span>
              )}
            </button>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-blue-900 mb-3">
            💡 Tips for Best Results
          </h3>
          <ul className="space-y-2 text-blue-800">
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