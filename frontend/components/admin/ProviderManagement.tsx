'use client';

import { useState, useEffect } from 'react';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Badge from '@/components/ui/Badge';

interface AIProvider {
  _id: string;
  provider: string;
  displayName: string;
  enabled: boolean;
  priority: number;
  costPerRequest: number;
  isFree: boolean;
  models: string[];
  rateLimit?: {
    requestsPerMinute: number;
    requestsPerDay: number;
  };
  stats: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    totalCost: number;
    avgResponseTime: number;
  };
  notes?: string;
}

const getPricingUrl = (provider: string): string => {
  const urls: Record<string, string> = {
    gemini: 'https://ai.google.dev/pricing',
    perplexity: 'https://docs.perplexity.ai/docs/pricing',
    openai: 'https://openai.com/api/pricing/',
    anthropic: 'https://www.anthropic.com/pricing',
  };
  return urls[provider] || '#';
};

export default function ProviderManagement() {
  const [providers, setProviders] = useState<AIProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [livePricing, setLivePricing] = useState<any>(null);
  const [fetchingPricing, setFetchingPricing] = useState(false);

  useEffect(() => {
    fetchProviders();
    fetchLivePricing();
  }, []);

  const fetchProviders = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5001/api/admin/providers', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error('Failed to fetch providers');

      const data = await response.json();
      setProviders(data.data?.providers || data.providers || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load providers');
      setProviders([]); // Set empty array on error
    } finally {
      setLoading(false);
    }
  };

  const fetchLivePricing = async () => {
    setFetchingPricing(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5001/api/admin/providers/pricing', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) throw new Error('Failed to fetch live pricing');

      const data = await response.json();
      setLivePricing(data.data?.pricing || {});
      console.log('✅ Live pricing fetched:', data.data?.pricing);
    } catch (err) {
      console.error('Failed to fetch live pricing:', err);
      // Don't show error to user, pricing is optional
    } finally {
      setFetchingPricing(false);
    }
  };

  const updateProvider = async (provider: string | AIProvider, updates: Partial<AIProvider>) => {
    const providerId = typeof provider === 'string' ? provider : provider.provider;
    setSaving(providerId);
    setError('');
    setSuccess('');

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `http://localhost:5001/api/admin/providers/${providerId}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(updates),
        }
      );

      if (!response.ok) throw new Error('Failed to update provider');

      const data = await response.json();
      const updatedProvider = data.data?.provider || data.provider;
      setProviders((prev) =>
        prev.map((p) => (p.provider === providerId ? updatedProvider : p))
      );
      setSuccess(`${updatedProvider.displayName} updated successfully`);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update provider');
    } finally {
      setSaving(null);
    }
  };

  const toggleProvider = async (provider: AIProvider) => {
    await updateProvider(provider.provider, { enabled: !provider.enabled });
  };

  const updatePriority = async (provider: AIProvider, priority: number) => {
    await updateProvider(provider.provider, { priority });
  };

  const updateCost = async (provider: AIProvider, cost: number) => {
    await updateProvider(provider.provider, { costPerRequest: cost });
  };

  const resetStats = async () => {
    if (!confirm('Are you sure you want to reset all provider statistics?')) {
      return;
    }

    setResetting(true);
    setError('');
    setSuccess('');

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        'http://localhost:5001/api/admin/providers/reset',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (!response.ok) throw new Error('Failed to reset statistics');

      await fetchProviders();
      setSuccess('All provider statistics reset successfully');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reset statistics');
    } finally {
      setResetting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-12">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">AI Provider Management</h2>
          <p className="text-gray-600 mt-1">
            Configure and monitor AI providers for style analysis
          </p>
        </div>
        <Button
          onClick={resetStats}
          disabled={resetting}
          className="bg-red-600 hover:bg-red-700"
        >
          {resetting ? 'Resetting...' : 'Reset All Stats'}
        </Button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
          {error}
        </div>
      )}
      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded">
          {success}
        </div>
      )}

      {/* Provider Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {providers && providers.length > 0 ? (
          providers.map((provider) => (
          <Card key={provider._id} className="p-6">
            {/* Header */}
            <div className="flex justify-between items-start mb-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h3 className="text-xl font-semibold">{provider.displayName}</h3>
                  {provider.isFree && (
                    <Badge className="bg-green-100 text-green-800">FREE</Badge>
                  )}
                  {provider.enabled ? (
                    <Badge className="bg-blue-100 text-blue-800">Active</Badge>
                  ) : (
                    <Badge className="bg-gray-100 text-gray-800">Disabled</Badge>
                  )}
                </div>
                <p className="text-sm text-gray-600">
                  Provider: <span className="font-mono">{provider.provider}</span>
                </p>
              </div>
              
              {/* Toggle Switch */}
              <button
                onClick={() => toggleProvider(provider)}
                disabled={saving === provider.provider}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 ${
                  provider.enabled ? 'bg-blue-600' : 'bg-gray-300'
                } ${saving === provider.provider ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    provider.enabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Priority Slider */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Priority: {provider.priority}
                <span className="text-gray-500 text-xs ml-2">
                  (Higher = tried first)
                </span>
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={provider.priority}
                  onChange={(e) => {
                    const newPriority = parseInt(e.target.value);
                    setProviders((prev) =>
                      prev.map((p) =>
                        p._id === provider._id ? { ...p, priority: newPriority } : p
                      )
                    );
                  }}
                  onMouseUp={(e) => {
                    const newPriority = parseInt((e.target as HTMLInputElement).value);
                    updatePriority(provider, newPriority);
                  }}
                  disabled={saving === provider.provider}
                  className="flex-1 h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                />
                <span className="text-sm font-medium text-gray-700 w-8 text-right">
                  {provider.priority}
                </span>
              </div>
            </div>

            {/* Cost */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium text-gray-700">
                  Cost per Request ($)
                </label>
                <div className="flex items-center gap-2">
                  {fetchingPricing && (
                    <span className="text-xs text-gray-500">Checking...</span>
                  )}
                  {!provider.isFree && (
                    <a
                      href={getPricingUrl(provider.provider)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-600 hover:underline"
                    >
                      Verify pricing ↗
                    </a>
                  )}
                </div>
              </div>
              <div className="p-3 bg-gray-50 border border-gray-200 rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-2xl font-bold text-gray-900">
                    {provider.isFree ? 'FREE' : `$${provider.costPerRequest.toFixed(3)}`}
                  </span>
                  {fetchingPricing && (
                    <span className="text-xs text-gray-500">🔄 Updating...</span>
                  )}
                </div>
                {livePricing && livePricing[provider.provider] && (
                  <div className="mt-2 pt-2 border-t border-gray-300">
                    <p className="text-xs text-gray-600">
                      {livePricing[provider.provider].notes}
                    </p>
                    <p className="text-xs text-gray-500 mt-1">
                      Last updated: {new Date(livePricing[provider.provider].lastChecked).toLocaleString()}
                    </p>
                  </div>
                )}
                {!livePricing && !fetchingPricing && (
                  <p className="text-xs text-gray-500 mt-2">
                    💡 Pricing auto-updates from provider website
                  </p>
                )}
              </div>
            </div>

            {/* Models */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Models
              </label>
              <div className="flex flex-wrap gap-2">
                {provider.models && provider.models.map((model: any, idx: number) => (
                  <span
                    key={idx}
                    className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full font-mono"
                  >
                    {typeof model === 'string' ? model : model.name || JSON.stringify(model)}
                  </span>
                ))}
              </div>
            </div>

            {/* Rate Limits */}
            {provider.rateLimit && (
              <div className="mb-4 text-sm text-gray-600">
                <p>
                  <strong>Rate Limits:</strong> {provider.rateLimit.requestsPerMinute}{' '}
                  req/min, {provider.rateLimit.requestsPerDay} req/day
                </p>
              </div>
            )}

            {/* Statistics */}
            <div className="border-t pt-4 mt-4">
              <h4 className="text-sm font-semibold text-gray-700 mb-3">Statistics</h4>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-600">Total Requests</p>
                  <p className="text-lg font-semibold">
                    {provider.stats.totalRequests.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Success Rate</p>
                  <p className="text-lg font-semibold">
                    {provider.stats.totalRequests > 0
                      ? (
                          (provider.stats.successfulRequests /
                            provider.stats.totalRequests) *
                          100
                        ).toFixed(1)
                      : 0}
                    %
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Total Cost</p>
                  <p className="text-lg font-semibold">
                    ${provider.stats.totalCost.toFixed(4)}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Avg Response</p>
                  <p className="text-lg font-semibold">
                    {provider.stats.avgResponseTime > 0
                      ? `${(provider.stats.avgResponseTime / 1000).toFixed(2)}s`
                      : 'N/A'}
                  </p>
                </div>
              </div>
            </div>

            {/* Notes */}
            {provider.notes && (
              <div className="mt-4 text-sm text-gray-600 bg-gray-50 p-3 rounded">
                <strong>Notes:</strong> {provider.notes}
              </div>
            )}

            {/* Saving Indicator */}
            {saving === provider.provider && (
              <div className="mt-4 text-center text-sm text-blue-600">
                Saving changes...
              </div>
            )}
          </Card>
        ))
        ) : (
          <div className="col-span-2 text-center py-12 text-gray-500">
            No providers configured yet.
          </div>
        )}
      </div>

      {/* Info Panel */}
      <Card className="p-6 bg-blue-50 border-blue-200">
        <h3 className="text-lg font-semibold mb-2">💡 How It Works</h3>
        <ul className="space-y-2 text-sm text-gray-700">
          <li>
            <strong>Priority:</strong> Providers with higher priority values are tried
            first when analyzing photos.
          </li>
          <li>
            <strong>Enabled/Disabled:</strong> Toggle providers on/off instantly. Disabled
            providers are skipped during analysis.
          </li>
          <li>
            <strong>Cost:</strong> Used to calculate and track total analysis costs. Free
            providers always have $0 cost.
          </li>
          <li>
            <strong>Fallback:</strong> If a provider fails, the system automatically tries
            the next enabled provider by priority.
          </li>
          <li>
            <strong>Statistics:</strong> Track usage, success rates, and costs per provider
            to optimize your configuration.
          </li>
        </ul>
      </Card>
    </div>
  );
}
