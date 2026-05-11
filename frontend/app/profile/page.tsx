'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import axios from 'axios';
import { useProfile } from '@/lib/hooks';
import { getToken, getAuthHeaders } from '@/lib/api';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Toast from '@/components/ui/Toast';
import { getApiUrl } from '@/lib/api-config';

interface UserProfile {
  _id: string;
  name: string;
  email: string;
  createdAt: string;
  stats?: {
    totalSessions: number;
    totalPhotos: number;
    lastAnalysis: string;
  };
}

interface StyleSession {
  _id: string;
  photos: string[];
  analysis: {
    gender?: string;
    styleProfile?: string;
    skinTone?: string;
    seasonType?: string;
    bodyType?: string;
    confidence?: number;
  };
  recommendations?: {
    outfits: any[];
    products: any[];
  };
  createdAt: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<UserProfile | null>(null);
  const [sessions, setSessions] = useState<StyleSession[]>([]);
  const [nailCount, setNailCount] = useState(0);
  const [hennaCount, setHennaCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const initialTab = (searchParams?.get('tab') as 'overview' | 'history' | 'settings') || 'overview';
  const [activeTab, setActiveTab] = useState<'overview' | 'history' | 'settings'>(
    ['overview', 'history', 'settings'].includes(initialTab) ? initialTab : 'overview'
  );
  const [editName, setEditName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [stylePreferences, setStylePreferences] = useState<string[]>([]);
  const [favoriteColorsInput, setFavoriteColorsInput] = useState('');
  const [favoriteColors, setFavoriteColors] = useState<string[]>([]);
  const [priceRange, setPriceRange] = useState<'budget'|'mid'|'luxury'>('mid');
  const [ethnicInterest, setEthnicInterest] = useState(false);
  const [ethnicRegion, setEthnicRegion] = useState('');
  const [preferredRetailers, setPreferredRetailers] = useState<string[]>([]);
  const [occasions, setOccasions] = useState<string[]>([]);
  const [toast, setToast] = useState<{message: string, type: 'success' | 'error'} | null>(null);

  const { profile, loading: profileLoading, refresh } = useProfile();

  useEffect(() => {
    // Wait for profile hook to finish loading before acting
    if (profileLoading) return;

    const load = async () => {
      try {
        const token = getToken();
        if (!token) {
          router.push('/login');
          return;
        }

        if (profile) {
          setUser(profile as any);
          setEditName((profile as any).name || '');
          const prefs = (profile as any).preferences || {};
          setStylePreferences(prefs.stylePreferences || []);
          setFavoriteColors(prefs.favoriteColors || []);
          setFavoriteColorsInput((prefs.favoriteColors || []).join(', '));
          setPriceRange(prefs.priceRange || 'mid');
          setEthnicInterest(prefs.ethnicInterest || false);
          setEthnicRegion(prefs.ethnicRegion || '');
          setPreferredRetailers(prefs.preferredRetailers || []);
          setOccasions(prefs.occasions || []);
        }

        const sessionsResponse = await axios.get(getApiUrl('user/sessions'), {
          headers: getAuthHeaders()
        });
        setSessions(sessionsResponse.data.data.sessions || []);

        // Best-effort fetch of nail and henna counts — silently ignore failures.
        try {
          const [nailsRes, hennaRes] = await Promise.all([
            axios.get(getApiUrl('nails/my-designs'), { headers: getAuthHeaders() }).catch(() => null),
            axios.get(getApiUrl('henna/my-designs'), { headers: getAuthHeaders() }).catch(() => null),
          ]);
          const nailList = nailsRes?.data?.data?.designs || nailsRes?.data?.data || nailsRes?.data?.designs || [];
          const hennaList = hennaRes?.data?.data?.designs || hennaRes?.data?.data || hennaRes?.data?.designs || [];
          setNailCount(Array.isArray(nailList) ? nailList.length : 0);
          setHennaCount(Array.isArray(hennaList) ? hennaList.length : 0);
        } catch { /* non-fatal */ }
      } catch (err: any) {
        console.error('Failed to load profile/sessions:', err);
        if (err.response?.status === 401) {
          localStorage.removeItem('token');
          router.push('/login');
        } else {
          setError(err.response?.data?.message || 'Failed to load profile');
        }
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, [profile, profileLoading]);

  const handleUpdateProfile = async () => {
    setIsSaving(true);
    try {
      // Ensure favorite colors input is parsed before saving
      const colors = favoriteColorsInput.split(',').map(s => s.trim()).filter(Boolean);
      setFavoriteColors(colors);

      const nameToSend = editName.trim() || user?.name || '';
      const preferences = {
        stylePreferences,
        favoriteColors: colors,
        priceRange,
        ethnicInterest,
        ethnicRegion,
        preferredRetailers,
        occasions
      };

      console.log('Saving profile payload:', { name: nameToSend, preferences });
      const resp = await axios.put(getApiUrl('user/profile'),
        { name: nameToSend, preferences },
        { headers: getAuthHeaders() }
      );
      console.log('Profile save response:', resp.data);
      // Refresh the global profile cache so other components see updated preferences
      try { await refresh(); } catch (e) { /* ignore refresh errors */ }
      setUser(prev => prev ? { ...prev, name: nameToSend } : null);
      setToast({ message: 'Profile updated successfully!', type: 'success' });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to update profile');
      setToast({ message: 'Failed to update profile', type: 'error' });
    } finally {
      setIsSaving(false);
    }
  };

  const toggleArrayValue = (arr: string[], setArr: (v: string[]) => void, value: string) => {
    if (arr.includes(value)) setArr(arr.filter(a => a !== value));
    else setArr([...arr, value]);
  };

  const handleFavoriteColorsSave = () => {
    const colors = favoriteColorsInput.split(',').map(s => s.trim()).filter(Boolean);
    setFavoriteColors(colors);
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!confirm('Are you sure you want to delete this analysis?')) return;
    
    try {
      await axios.delete(getApiUrl(`analysis/session/${sessionId}`), {
        headers: getAuthHeaders()
      });
      setSessions(prev => prev.filter(s => s._id !== sessionId));
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to delete session');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    router.push('/login');
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getStyleEmoji = (style?: string) => {
    const emojis: Record<string, string> = {
      'Classic': '👔',
      'Romantic': '🌹',
      'Dramatic': '✨',
      'Natural': '🌿',
      'Creative': '🎨',
      'Minimalist': '⬜',
      'Bohemian': '🌻',
      'Sporty': '⚡',
      'Elegant': '💎'
    };
    return emojis[style || ''] || '👗';
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <LoadingSpinner size="lg" />
          <p className="mt-4 text-gray-600">Loading your profile...</p>
        </div>
      </div>
    );
  }

  if (error && !user) {
    return (
      <div className="min-h-screen flex items-center justify-center px-4">
        <Card className="max-w-md w-full text-center p-8">
          <div className="text-6xl mb-4">⚠️</div>
          <h2 className="text-2xl font-semibold text-gray-900 mb-2">Error</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <Button onClick={() => router.push('/login')}>
            Go to Login
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <>
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
      <div
        className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 bg-cover bg-center bg-fixed"
        style={{ background: 'url(/vanity-bg.png) center center / cover fixed' }}
      >
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-gray-900">My Profile</h1>
          <p className="text-gray-600 mt-2">Manage your account and view your style history</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
            {error}
            <button onClick={() => setError(null)} className="float-right font-bold">×</button>
          </div>
        )}

        {/* Tabs */}
        <div className="bg-white rounded-xl shadow-sm p-2 mb-8 inline-flex gap-2">
          <button
            onClick={() => setActiveTab('overview')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'overview'
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'history'
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Style History
            <span className="ml-2 bg-white/20 px-2 py-0.5 rounded-full text-xs">
              {sessions.length}
            </span>
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-6 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'settings'
                ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            Settings
          </button>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Profile Card */}
            <Card className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-20 h-20 bg-gradient-to-br from-primary-500 to-primary-400 rounded-full flex items-center justify-center text-white text-3xl font-bold">
                    {user?.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-2xl font-semibold text-gray-900">{user?.name}</h2>
                    <p className="text-gray-600">{user?.email}</p>
                    <p className="text-sm text-gray-500 mt-1">
                      Member since {user?.createdAt ? formatDate(user.createdAt) : 'N/A'}
                    </p>
                  </div>
                </div>
                <Button variant="secondary" onClick={() => setActiveTab('settings')}>
                  Edit Profile
                </Button>
              </div>
            </Card>

            {/* Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
              <Card className="p-6 text-center">
                <div className="text-4xl font-bold text-primary-600">
                  {user?.stats?.totalSessions || sessions.length}
                </div>
                <p className="text-gray-600 mt-2">Style Analyses</p>
              </Card>
              <Card className="p-6 text-center">
                <div className="text-4xl font-bold text-pink-600">
                  {nailCount}
                </div>
                <p className="text-gray-600 mt-2">Nail Designs</p>
              </Card>
              <Card className="p-6 text-center">
                <div className="text-4xl font-bold text-amber-700">
                  {hennaCount}
                </div>
                <p className="text-gray-600 mt-2">Henna Designs</p>
              </Card>
              <Card className="p-6 text-center">
                <div className="text-4xl font-bold text-indigo-600">
                  {sessions.filter(s => s.recommendations).length}
                </div>
                <p className="text-gray-600 mt-2">Outfit Plans</p>
              </Card>
            </div>

            {/* Recent Analysis */}
            {sessions.length > 0 && (
              <Card className="p-6">
                <h3 className="text-xl font-semibold text-gray-900 mb-4">Latest Style Profile</h3>
                <div className="flex flex-wrap gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{getStyleEmoji(sessions[0].analysis?.styleProfile)}</span>
                    <div>
                      <p className="text-sm text-gray-500">Style Type</p>
                      <p className="font-medium">{sessions[0].analysis?.styleProfile || 'N/A'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">🎨</span>
                    <div>
                      <p className="text-sm text-gray-500">Season</p>
                      <p className="font-medium">{sessions[0].analysis?.seasonType || 'N/A'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">✨</span>
                    <div>
                      <p className="text-sm text-gray-500">Skin Tone</p>
                      <p className="font-medium">{sessions[0].analysis?.skinTone || 'N/A'}</p>
                    </div>
                  </div>
                </div>
                <div className="mt-4 pt-4 border-t border-gray-100">
                  <Button 
                    variant="secondary" 
                    onClick={() => router.push(`/results/${sessions[0]._id}`)}
                  >
                    View Full Analysis →
                  </Button>
                </div>
              </Card>
            )}

            {/* Quick Actions */}
            <Card className="p-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-4">Quick Actions</h3>
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => router.push('/analyze')}>
                  ✨ New Style Analysis
                </Button>
                <Button onClick={() => router.push('/nails')} className="bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600">
                  💅 New Nail Design
                </Button>
                <Button onClick={() => router.push('/henna')} className="bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700">
                  🪷 New Henna Design
                </Button>
                <Button variant="secondary" onClick={() => router.push('/history')}>
                  View All History
                </Button>
              </div>
            </Card>
          </div>
        )}

        {/* History Tab */}
        {activeTab === 'history' && (
          <div className="space-y-6">
            {sessions.length === 0 ? (
              <Card className="p-12 text-center">
                <div className="text-6xl mb-4">📸</div>
                <h3 className="text-2xl font-semibold text-gray-900 mb-2">No Analyses Yet</h3>
                <p className="text-gray-600 mb-6">
                  Start your style journey by uploading your first photo!
                </p>
                <Button onClick={() => router.push('/analyze')}>
                  Start Analysis
                </Button>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {sessions.map((session) => (
                  <Card key={session._id} className="overflow-hidden hover:shadow-lg transition-shadow">
                    {/* Session Preview Image */}
                    <div className="h-32 bg-gradient-to-br from-primary-100 to-primary-100 relative">
                      {session.photos[0] && (
                        <img 
                          src={`${process.env.NEXT_PUBLIC_IMAGE_BASE_URL || ''}${session.photos[0]}`}
                          alt="Analysis photo"
                          className="w-full h-full object-cover"
                        />
                      )}
                      <div className="absolute top-2 right-2">
                        <Badge variant={session.recommendations ? 'primary' : 'secondary'}>
                          {session.recommendations ? 'Complete' : 'Pending'}
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xl">{getStyleEmoji(session.analysis?.styleProfile)}</span>
                          <span className="font-semibold text-gray-900">
                            {session.analysis?.styleProfile || 'Style'} Profile
                          </span>
                        </div>
                        <span className="text-sm text-gray-500">
                          {formatDate(session.createdAt)}
                        </span>
                      </div>
                      
                      <div className="flex flex-wrap gap-2 mb-4">
                        {session.analysis?.gender && (
                          <Badge variant="secondary" className="text-xs">
                            {session.analysis.gender}
                          </Badge>
                        )}
                        {session.analysis?.seasonType && (
                          <Badge variant="secondary" className="text-xs">
                            {session.analysis.seasonType}
                          </Badge>
                        )}
                        {session.analysis?.skinTone && (
                          <Badge variant="secondary" className="text-xs">
                            {session.analysis.skinTone}
                          </Badge>
                        )}
                      </div>

                      {session.analysis?.confidence && (
                        <div className="mb-4">
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-gray-600">Confidence</span>
                            <span className="font-medium">{session.analysis.confidence}%</span>
                          </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                            <div 
                              className="bg-gradient-to-r from-primary-500 to-primary-400 h-2 rounded-full"
                              style={{ width: `${session.analysis.confidence}%` }}
                            />
                          </div>
                        </div>
                      )}
                      
                      <div className="flex gap-2">
                        <Button 
                          className="flex-1"
                          onClick={() => router.push(`/results/${session._id}`)}
                        >
                          View Details
                        </Button>
                        <button
                          onClick={() => handleDeleteSession(session._id)}
                          className="px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            {/* Profile Settings */}
            <Card className="p-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-6">Profile Settings</h3>
              
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Name
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                    />
                    <p className="text-sm text-gray-500 self-center">Use the "Save Changes" button below to persist.</p>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Email
                  </label>
                  <span className="text-gray-900">{user?.email}</span>
                  <p className="text-sm text-gray-500 mt-1">Email cannot be changed</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Member Since
                  </label>
                  <span className="text-gray-900">{user?.createdAt ? formatDate(user.createdAt) : 'N/A'}</span>
                </div>
              </div>
            </Card>

            {/* Preferences */}
            <Card className="p-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-6">Preferences</h3>
              
              <div className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Style Preferences</label>
                    <div className="flex flex-wrap gap-2">
                      {['Classic','Bohemian','Minimalist','Romantic','Edgy','Glam','Traditional','Modern','Vintage','Sporty'].map(s => (
                        <button
                          key={s}
                          onClick={() => toggleArrayValue(stylePreferences, setStylePreferences, s)}
                          className={`px-3 py-1 rounded-full border ${stylePreferences.includes(s) ? 'bg-primary-600 text-white' : 'bg-white text-gray-700'}`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Favorite Colors (comma separated)</label>
                    <input
                      type="text"
                      value={favoriteColorsInput}
                      onChange={(e) => setFavoriteColorsInput(e.target.value)}
                      onBlur={handleFavoriteColorsSave}
                      placeholder="e.g. navy, blush, gold"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                      {favoriteColors.map(c => (
                        <span key={c} className="px-2 py-1 bg-gray-100 rounded-full text-sm">{c}</span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Price Range</label>
                    <select value={priceRange} onChange={(e) => setPriceRange(e.target.value as any)} className="w-full px-4 py-2 border border-gray-300 rounded-lg">
                      <option value="budget">Budget</option>
                      <option value="mid">Mid</option>
                      <option value="luxury">Luxury</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Ethnic Wear Interest</label>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-2">
                        <input type="checkbox" checked={ethnicInterest} onChange={(e) => setEthnicInterest(e.target.checked)} />
                        <span className="text-sm">Interested in ethnic wear</span>
                      </label>
                    </div>
                    {ethnicInterest && (
                      <input
                        type="text"
                        value={ethnicRegion}
                        onChange={(e) => setEthnicRegion(e.target.value)}
                        placeholder="e.g. India, Middle East, East Asia"
                        className="mt-2 w-full px-4 py-2 border border-gray-300 rounded-lg"
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Preferred Retailers</label>
                    <div className="flex flex-wrap gap-2">
                      {['Amazon','Etsy','Myntra','Local'].map(r => (
                        <button
                          key={r}
                          onClick={() => toggleArrayValue(preferredRetailers, setPreferredRetailers, r)}
                          className={`px-3 py-1 rounded-full border ${preferredRetailers.includes(r) ? 'bg-primary-600 text-white' : 'bg-white text-gray-700'}`}
                        >{r}</button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Occasions</label>
                    <div className="flex flex-wrap gap-2">
                      {['Everyday','Work','Party','Wedding','Festival','Travel'].map(o => (
                        <button
                          key={o}
                          onClick={() => toggleArrayValue(occasions, setOccasions, o)}
                          className={`px-3 py-1 rounded-full border ${occasions.includes(o) ? 'bg-primary-600 text-white' : 'bg-white text-gray-700'}`}
                        >{o}</button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </Card>

            {/* Account Actions */}
            <Card className="p-6">
              <h3 className="text-xl font-semibold text-gray-900 mb-6">Account</h3>
              
              <div className="space-y-4">
                <div className="flex flex-col gap-3">
                  <Button
                    onClick={handleUpdateProfile}
                    disabled={isSaving}
                    className="w-full justify-center"
                  >
                    {isSaving ? 'Saving...' : 'Save Changes'}
                  </Button>

                  <Button 
                    variant="secondary" 
                    onClick={handleLogout}
                    className="w-full justify-center"
                  >
                    Log Out
                  </Button>
                </div>
                
                <button
                  className="w-full py-2 text-red-600 hover:text-red-700 font-medium"
                  onClick={() => {
                    alert('To request account deletion per CCPA, please contact glimmr793@gmail.com with your registered email address.');
                  }}
                >
                  Request Account Deletion
                </button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
    </>
  );
}
