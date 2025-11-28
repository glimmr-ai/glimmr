'use client';

import { useEffect, useState } from 'react';
import Card from '@/components/ui/Card';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';

interface User {
  _id: string;
  email: string;
  profile: {
    firstName: string;
    lastName: string;
  };
  role: string;
  subscription?: {
    tier: 'free' | 'premium' | 'pro';
    status: string;
  };
  rateLimitOverride?: {
    enabled: boolean;
    dailyLimit: number;
    notes: string;
  };
  stats?: {
    totalAnalyses: number;
    totalCost: number;
  };
  createdAt: string;
}

interface RateLimitModalProps {
  user: User;
  onClose: () => void;
  onSave: (userId: string, dailyLimit: number, notes: string) => Promise<void>;
}

function RateLimitModal({ user, onClose, onSave }: RateLimitModalProps) {
  const [dailyLimit, setDailyLimit] = useState(
    user.rateLimitOverride?.dailyLimit?.toString() || ''
  );
  const [notes, setNotes] = useState(user.rateLimitOverride?.notes || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const limit = dailyLimit === '-1' ? -1 : parseInt(dailyLimit);
      await onSave(user._id, limit, notes);
      onClose();
    } catch (error) {
      console.error('Failed to save:', error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <Card className="max-w-md w-full mx-4">
        <div className="p-6">
          <h3 className="text-xl font-bold mb-4">
            Set Rate Limit Override for {user.email}
          </h3>
          
          <form onSubmit={handleSubmit}>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Daily Limit
                </label>
                <input
                  type="number"
                  value={dailyLimit}
                  onChange={(e) => setDailyLimit(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  placeholder="Enter number or -1 for unlimited"
                  required
                />
                <p className="text-sm text-gray-500 mt-1">
                  Use -1 for unlimited access
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Admin Notes
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  placeholder="Reason for override (e.g., VIP customer, testing account)"
                  rows={3}
                />
              </div>

              <div className="bg-gray-50 p-3 rounded-lg text-sm">
                <p className="font-medium mb-1">Current Tier Limit:</p>
                <p className="text-gray-600">
                  {user.subscription?.tier === 'pro' && 'Unlimited (Pro tier)'}
                  {user.subscription?.tier === 'premium' && '100 per day (Premium tier)'}
                  {(!user.subscription?.tier || user.subscription?.tier === 'free') && '3 per day (Free tier)'}
                </p>
              </div>
            </div>

            <div className="flex gap-3 mt-6">
              <Button
                type="submit"
                disabled={saving}
                className="flex-1"
              >
                {saving ? 'Saving...' : 'Save Override'}
              </Button>
              <Button
                type="button"
                onClick={onClose}
                variant="secondary"
                className="flex-1"
              >
                Cancel
              </Button>
            </div>
          </form>
        </div>
      </Card>
    </div>
  );
}

export default function UserManagement() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTier, setFilterTier] = useState<string>('all');

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/users`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!response.ok) throw new Error('Failed to fetch users');

      const result = await response.json();
      setUsers(result.data.users || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSetRateLimit = async (userId: string, dailyLimit: number, notes: string) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/admin/users/${userId}/rate-limit`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ dailyLimit, notes })
        }
      );

      if (!response.ok) throw new Error('Failed to set rate limit');

      await fetchUsers(); // Refresh list
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
  };

  const handleRemoveRateLimit = async (userId: string) => {
    if (!confirm('Remove rate limit override? User will revert to their tier default.')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/admin/users/${userId}/rate-limit`,
        {
          method: 'DELETE',
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      if (!response.ok) throw new Error('Failed to remove override');

      await fetchUsers();
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
  };

  const handleChangeTier = async (userId: string, newTier: 'free' | 'premium' | 'pro') => {
    if (!confirm(`Change subscription tier to ${newTier}?`)) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/admin/users/${userId}/subscription`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ tier: newTier })
        }
      );

      if (!response.ok) throw new Error('Failed to update tier');

      await fetchUsers();
    } catch (err: any) {
      alert('Error: ' + err.message);
    }
  };

  const filteredUsers = users.filter(user => {
    const matchesSearch = user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      `${user.profile.firstName} ${user.profile.lastName}`.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesTier = filterTier === 'all' || (user.subscription?.tier || 'free') === filterTier;
    return matchesSearch && matchesTier;
  });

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
    <>
      <div className="space-y-6">
        {/* Header with Search and Filters */}
        <Card className="p-6">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex-1 w-full">
              <input
                type="text"
                placeholder="Search by email or name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="flex gap-2">
              <select
                value={filterTier}
                onChange={(e) => setFilterTier(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Tiers</option>
                <option value="free">Free</option>
                <option value="premium">Premium</option>
                <option value="pro">Pro</option>
              </select>
            </div>
          </div>
          <div className="mt-4 text-sm text-gray-600">
            Showing {filteredUsers.length} of {users.length} users
          </div>
        </Card>

        {/* Users Table */}
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    User
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Subscription
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Rate Limit
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Usage
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredUsers.map((user) => (
                  <tr key={user._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {user.profile.firstName} {user.profile.lastName}
                        </div>
                        <div className="text-sm text-gray-500">{user.email}</div>
                        {user.role === 'admin' && (
                          <Badge variant="primary" className="mt-1">Admin</Badge>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <select
                        value={user.subscription?.tier || 'free'}
                        onChange={(e) => handleChangeTier(user._id, e.target.value as any)}
                        className="text-sm px-2 py-1 border border-gray-300 rounded"
                      >
                        <option value="free">Free</option>
                        <option value="premium">Premium</option>
                        <option value="pro">Pro</option>
                      </select>
                    </td>
                    <td className="px-6 py-4">
                      {user.rateLimitOverride?.enabled ? (
                        <div className="space-y-1">
                          <Badge variant="warning">
                            Override: {user.rateLimitOverride.dailyLimit === -1 
                              ? 'Unlimited' 
                              : `${user.rateLimitOverride.dailyLimit}/day`}
                          </Badge>
                          {user.rateLimitOverride.notes && (
                            <div className="text-xs text-gray-500">
                              {user.rateLimitOverride.notes}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="text-sm text-gray-600">
                          {(user.subscription?.tier || 'free') === 'pro' && 'Unlimited'}
                          {(user.subscription?.tier || 'free') === 'premium' && '100/day'}
                          {(!user.subscription?.tier || user.subscription.tier === 'free') && '3/day'}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      <div>{user.stats?.totalAnalyses || 0} analyses</div>
                      <div className="text-xs text-gray-500">
                        ${(user.stats?.totalCost || 0).toFixed(2)} cost
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setSelectedUser(user)}
                          className="text-indigo-600 hover:text-indigo-900 font-medium"
                        >
                          {user.rateLimitOverride?.enabled ? 'Edit' : 'Set'} Limit
                        </button>
                        {user.rateLimitOverride?.enabled && (
                          <button
                            onClick={() => handleRemoveRateLimit(user._id)}
                            className="text-red-600 hover:text-red-900 font-medium"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      {selectedUser && (
        <RateLimitModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
          onSave={handleSetRateLimit}
        />
      )}
    </>
  );
}
