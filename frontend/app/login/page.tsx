"use client";

// This file was updated for the new neutral color scheme

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import { API_URL } from '@/lib/api-config';
import { getToken } from '@/lib/api';
import { notifyAuthChange } from '@/lib/hooks';

export default function LoginPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    email: '',
    password: ''
  });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    // Validate fields
    if (!formData.email || !formData.password) {
      setError('Please enter both email and password');
      setIsLoading(false);
      return;
    }

    try {
      console.log('📝 Attempting login...');
      console.log('🌐 API URL:', API_URL);
      
      const response = await axios.post(`${API_URL}/api/auth/login`, {
        email: formData.email,
        password: formData.password
      });
      
      // DEBUG: Log full response to see structure
      console.log('📦 Full API response:', response.data);
      
      // Token is at response.data.data.token based on your backend
      let token = null;
      
      if (response.data.data?.token) {
        token = response.data.data.token;
        console.log('✅ Token found at: response.data.data.token');
      } else if (response.data.token) {
        token = response.data.token;
        console.log('✅ Token found at: response.data.token');
      }
      
      // Validate token before storing
      if (!token || token === 'undefined' || token === undefined) {
        console.error('❌ No valid token in response!');
        console.error('Response structure:', JSON.stringify(response.data, null, 2));
        setError('Registration succeeded but no token received. Please try logging in.');
        setIsLoading(false);
        router.push('/login');
        return;
      }

      // Validate token format (JWT should have 3 parts separated by dots)
      const tokenParts = token.split('.');
      if (tokenParts.length !== 3) {
        console.error('❌ Invalid token format! Token:', token);
        setError('Registration succeeded but invalid token. Please try logging in.');
        setIsLoading(false);
        router.push('/login');
        return;
      }

      console.log('✅ Valid token received, length:', token.length);
      
      // Store the token
      localStorage.setItem('token', token);
      
      // Store user data
      if (response.data.data?.user) {
        localStorage.setItem('user', JSON.stringify(response.data.data.user));
        console.log('✅ User data stored:', response.data.data.user.name);
      }
      
      // Verify it was stored correctly
      const storedToken = getToken();
      console.log('✅ Token stored, verification:', storedToken?.substring(0, 20) + '...');

      // Notify all components that auth state changed (invalidates profile cache)
      notifyAuthChange();

      // Redirect to analyze page
      console.log('🚀 Redirecting to /analyze...');
      router.push('/analyze');
      
    } catch (err: any) {
      console.error('❌ Registration error:', err);
      console.error('Error response:', err.response?.data);
      
      if (err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Registration failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8"
      style={{ background: 'url(/vanitybg.png) center center / cover fixed' }}
    >
      <Card className="max-w-md w-full p-8 backdrop-blur-sm bg-white/90 shadow-2xl">
        {/* Back to home */}
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-primary-700 mb-4"
        >
          <span aria-hidden="true">←</span> Back to Glimmr
        </Link>

        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold bg-gradient-to-r from-primary-600 to-primary-500 bg-clip-text text-transparent">
            Welcome Back
          </h1>
          <p className="text-gray-600 mt-2">Sign in to your account</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
              Email Address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={formData.email}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={formData.password}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all"
              placeholder="••••••••"
            />
          </div>

          <Button
            type="submit"
            className="w-full py-3 bg-gradient-to-r from-primary-700 to-primary-500 hover:from-primary-800 hover:to-primary-600 border-primary-700 text-white shadow-md"
            disabled={isLoading}
            isLoading={isLoading}
          >
            {isLoading ? 'Signing In...' : 'Sign In'}
          </Button>

          <div className="text-right">
            <Link href="/forgot-password" className="text-sm text-primary-600 hover:text-primary-700">
              Forgot your password?
            </Link>
          </div>
        </form>

        {/* Footer */}
        <div className="mt-6 text-center">
          <p className="text-gray-600">
            Don't have an account?{' '}
            <Link href="/register" className="text-primary-600 hover:text-primary-700 font-medium">
              Sign up
            </Link>
          </p>
        </div>
      </Card>
    </div>
  );
}
