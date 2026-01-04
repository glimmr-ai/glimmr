/**
 * API Configuration
 * Uses environment variable in production, localhost in development
 */

// Prefer env; fallback kept at 5000 to avoid implicit port changes
export const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

// Helper to get full API endpoint
export const getApiUrl = (path: string) => {
  // Remove leading slash if present
  const cleanPath = path.startsWith('/') ? path.substring(1) : path;
  return `${API_URL}/api/${cleanPath}`;
};

// Check if we're in production
export const isProduction = process.env.NODE_ENV === 'production';

// Log configuration (only in development)
if (!isProduction) {
  console.log('🔧 API Configuration:');
  console.log('   API_URL:', API_URL);
  console.log('   Environment:', process.env.NODE_ENV);
}

export default { API_URL, getApiUrl, isProduction };
