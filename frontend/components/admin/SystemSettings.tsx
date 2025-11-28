'use client';

import { useEffect, useState } from 'react';
import Card from '@/components/ui/Card';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';

interface Setting {
  _id: string;
  key: string;
  value: any;
  description: string;
  category: string;
  updatedAt: string;
}

export default function SystemSettings() {
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingSetting, setEditingSetting] = useState<Setting | null>(null);
  const [editValue, setEditValue] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/admin/settings`,
        {
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      if (!response.ok) throw new Error('Failed to fetch settings');

      const result = await response.json();
      setSettings(result.data.settings || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (setting: Setting) => {
    setEditingSetting(setting);
    setEditValue(JSON.stringify(setting.value));
  };

  const handleSave = async () => {
    if (!editingSetting) return;

    try {
      const token = localStorage.getItem('token');
      let parsedValue;
      
      try {
        parsedValue = JSON.parse(editValue);
      } catch {
        parsedValue = editValue; // If not JSON, treat as string
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/admin/settings/${editingSetting.key}`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ value: parsedValue })
        }
      );

      if (!response.ok) throw new Error('Failed to update setting');

      await fetchSettings();
      setEditingSetting(null);
      setEditValue('');
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
  };

  const getCategoryBadgeVariant = (category: string) => {
    switch (category) {
      case 'rate-limiting': return 'warning';
      case 'features': return 'success';
      case 'pricing': return 'primary';
      case 'ai': return 'secondary';
      default: return 'secondary';
    }
  };

  const filteredSettings = filterCategory === 'all' 
    ? settings 
    : settings.filter(s => s.category === filterCategory);

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <Card className="p-6">
        <p className="text-red-600">Error: {error}</p>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Filter */}
      <Card className="p-6">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-lg font-semibold">System Configuration</h3>
            <p className="text-sm text-gray-600 mt-1">
              Manage global settings and rate limits
            </p>
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Categories</option>
            <option value="rate-limiting">Rate Limiting</option>
            <option value="features">Features</option>
            <option value="pricing">Pricing</option>
            <option value="ai">AI Configuration</option>
            <option value="general">General</option>
          </select>
        </div>
      </Card>

      {/* Settings List */}
      <div className="grid gap-4">
        {filteredSettings.map((setting) => (
          <Card key={setting._id} className="p-6">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2">
                  <h4 className="font-mono text-sm font-semibold">{setting.key}</h4>
                  <Badge variant={getCategoryBadgeVariant(setting.category)}>
                    {setting.category}
                  </Badge>
                </div>
                
                {setting.description && (
                  <p className="text-sm text-gray-600 mb-3">{setting.description}</p>
                )}

                {editingSetting?._id === setting._id ? (
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg font-mono text-sm"
                      placeholder="Enter value (JSON format for objects/arrays)"
                    />
                    <div className="flex gap-2">
                      <Button onClick={handleSave} size="sm">
                        Save
                      </Button>
                      <Button 
                        onClick={() => setEditingSetting(null)} 
                        variant="secondary" 
                        size="sm"
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-4">
                    <div className="bg-gray-50 px-4 py-2 rounded-lg font-mono text-sm">
                      {typeof setting.value === 'object' 
                        ? JSON.stringify(setting.value) 
                        : String(setting.value)}
                    </div>
                    <button
                      onClick={() => handleEdit(setting)}
                      className="text-indigo-600 hover:text-indigo-900 text-sm font-medium"
                    >
                      Edit
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-4 text-xs text-gray-500">
              Last updated: {new Date(setting.updatedAt).toLocaleString()}
            </div>
          </Card>
        ))}
      </div>

      {filteredSettings.length === 0 && (
        <Card className="p-8 text-center text-gray-500">
          No settings found in this category
        </Card>
      )}
    </div>
  );
}
