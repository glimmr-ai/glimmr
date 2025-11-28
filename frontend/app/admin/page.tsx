'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Card from '@/components/ui/Card';
import LoadingSpinner from '@/components/ui/LoadingSpinner';
import ProviderManagement from '@/components/admin/ProviderManagement';
import UserManagement from '@/components/admin/UserManagement';
import SystemSettings from '@/components/admin/SystemSettings';
import { Line, Bar, Pie } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';

// Register Chart.js components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

type TabType = 'analytics' | 'users' | 'settings' | 'providers';

export default function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<TabType>('analytics');
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [period, setPeriod] = useState('30d');
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    fetchData();
  }, [period]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      if (!token) {
        router.push('/login');
        return;
      }

      const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/admin/usage?period=${period}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.status === 403) {
        setError('Admin access required');
        return;
      }

      if (!response.ok) {
        throw new Error('Failed to fetch admin data');
      }

      const result = await response.json();
      setData(result.data);
    } catch (err: any) {
      console.error('Admin data error:', err);
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Card className="p-8 text-center">
          <h2 className="text-2xl font-bold mb-4">⚠️ {error}</h2>
          <button
            onClick={() => router.push('/profile')}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700"
          >
            Back to Profile
          </button>
        </Card>
      </div>
    );
  }

  if (!data) return null;

  const { overview, byProvider, dailyStats, topUsers, recentActivity } = data;

  // Chart data
  const dailyCostData = {
    labels: dailyStats.map((d: any) => d._id),
    datasets: [
      {
        label: 'Daily Cost ($)',
        data: dailyStats.map((d: any) => d.cost),
        borderColor: 'rgb(99, 102, 241)',
        backgroundColor: 'rgba(99, 102, 241, 0.1)',
        fill: true,
        tension: 0.4
      }
    ]
  };

  const dailyRequestsData = {
    labels: dailyStats.map((d: any) => d._id),
    datasets: [
      {
        label: 'Daily Requests',
        data: dailyStats.map((d: any) => d.requests),
        backgroundColor: 'rgba(16, 185, 129, 0.6)',
        borderColor: 'rgb(16, 185, 129)',
        borderWidth: 1
      }
    ]
  };

  const providerData = {
    labels: byProvider.map((p: any) => p._id || 'Unknown'),
    datasets: [
      {
        label: 'Requests by Provider',
        data: byProvider.map((p: any) => p.count),
        backgroundColor: [
          'rgba(99, 102, 241, 0.8)',
          'rgba(239, 68, 68, 0.8)',
          'rgba(245, 158, 11, 0.8)',
          'rgba(107, 114, 128, 0.8)'
        ]
      }
    ]
  };

  const providerCostData = {
    labels: byProvider.map((p: any) => p._id || 'Unknown'),
    datasets: [
      {
        label: 'Cost by Provider ($)',
        data: byProvider.map((p: any) => p.totalCost),
        backgroundColor: 'rgba(147, 51, 234, 0.6)',
        borderColor: 'rgb(147, 51, 234)',
        borderWidth: 1
      }
    ]
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">📊 Admin Dashboard</h1>
          <p className="text-gray-600">Monitor usage, costs, and system performance</p>
          
          {/* Tab Navigation */}
          <div className="mt-6 border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              <button
                onClick={() => setActiveTab('analytics')}
                className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'analytics'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                📊 Analytics
              </button>
              <button
                onClick={() => setActiveTab('users')}
                className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'users'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                👥 User Management
              </button>
              <button
                onClick={() => setActiveTab('settings')}
                className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'settings'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                ⚙️ System Settings
              </button>
              <button
                onClick={() => setActiveTab('providers')}
                className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'providers'
                    ? 'border-indigo-600 text-indigo-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                🤖 AI Providers
              </button>
            </nav>
          </div>
        </div>

        {/* Conditional Rendering based on active tab */}
        {activeTab === 'users' ? (
          <UserManagement />
        ) : activeTab === 'settings' ? (
          <SystemSettings />
        ) : activeTab === 'providers' ? (
          <ProviderManagement />
        ) : (
          <>
            {/* Period selector */}
            <div className="mb-6 flex gap-2">
              {['7d', '30d', '90d'].map((p) => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`px-4 py-2 rounded-lg font-medium ${
                    period === p
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {p === '7d' ? '7 Days' : p === '30d' ? '30 Days' : '90 Days'}
                </button>
              ))}
            </div>

        {/* Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="p-6">
            <div className="text-sm text-gray-600 mb-1">Total Requests</div>
            <div className="text-3xl font-bold">{overview.totalRequests}</div>
            <div className="text-sm text-green-600 mt-2">
              {overview.successRate}% success rate
            </div>
          </Card>

          <Card className="p-6">
            <div className="text-sm text-gray-600 mb-1">Total Cost</div>
            <div className="text-3xl font-bold">${overview.totalCost.toFixed(2)}</div>
            <div className="text-sm text-gray-600 mt-2">
              ${overview.avgCostPerAnalysis} avg/request
            </div>
          </Card>

          <Card className="p-6">
            <div className="text-sm text-gray-600 mb-1">Active Users</div>
            <div className="text-3xl font-bold">{overview.activeUsers}</div>
            <div className="text-sm text-gray-600 mt-2">
              of {overview.totalUsers} total
            </div>
          </Card>

          <Card className="p-6">
            <div className="text-sm text-gray-600 mb-1">Avg Response Time</div>
            <div className="text-3xl font-bold">
              {(overview.avgResponseTime / 1000).toFixed(1)}s
            </div>
            <div className="text-sm text-gray-600 mt-2">
              {overview.totalSessions} sessions
            </div>
          </Card>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card className="p-6">
            <h3 className="text-xl font-bold mb-4">Daily Cost Trend</h3>
            <Line data={dailyCostData} options={{ responsive: true, maintainAspectRatio: true }} />
          </Card>

          <Card className="p-6">
            <h3 className="text-xl font-bold mb-4">Daily Requests</h3>
            <Bar data={dailyRequestsData} options={{ responsive: true, maintainAspectRatio: true }} />
          </Card>

          <Card className="p-6">
            <h3 className="text-xl font-bold mb-4">Provider Usage</h3>
            <Pie data={providerData} options={{ responsive: true, maintainAspectRatio: true }} />
          </Card>

          <Card className="p-6">
            <h3 className="text-xl font-bold mb-4">Cost by Provider</h3>
            <Bar data={providerCostData} options={{ responsive: true, maintainAspectRatio: true }} />
          </Card>
        </div>

        {/* Provider Stats Table */}
        <Card className="p-6 mb-8">
          <h3 className="text-xl font-bold mb-4">Provider Performance</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="border-b">
                <tr>
                  <th className="text-left py-3 px-4">Provider</th>
                  <th className="text-right py-3 px-4">Requests</th>
                  <th className="text-right py-3 px-4">Total Cost</th>
                  <th className="text-right py-3 px-4">Avg Cost/Request</th>
                  <th className="text-right py-3 px-4">Avg Response Time</th>
                </tr>
              </thead>
              <tbody>
                {byProvider.map((provider: any, index: number) => (
                  <tr key={index} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4 font-medium">{provider._id || 'Unknown'}</td>
                    <td className="py-3 px-4 text-right">{provider.count}</td>
                    <td className="py-3 px-4 text-right">${provider.totalCost.toFixed(4)}</td>
                    <td className="py-3 px-4 text-right">
                      ${(provider.totalCost / provider.count).toFixed(4)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {(provider.avgResponseTime / 1000).toFixed(2)}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Top Users */}
        <Card className="p-6 mb-8">
          <h3 className="text-xl font-bold mb-4">Top Users</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead className="border-b">
                <tr>
                  <th className="text-left py-3 px-4">Name</th>
                  <th className="text-left py-3 px-4">Email</th>
                  <th className="text-right py-3 px-4">Requests</th>
                  <th className="text-right py-3 px-4">Total Cost</th>
                </tr>
              </thead>
              <tbody>
                {topUsers.map((user: any, index: number) => (
                  <tr key={index} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-4">{user.name}</td>
                    <td className="py-3 px-4 text-gray-600">{user.email}</td>
                    <td className="py-3 px-4 text-right font-medium">{user.requestCount}</td>
                    <td className="py-3 px-4 text-right">${user.totalCost}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Recent Activity */}
        <Card className="p-6">
          <h3 className="text-xl font-bold mb-4">Recent Activity</h3>
          <div className="space-y-3">
            {recentActivity.map((activity: any) => (
              <div key={activity.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div className="flex-1">
                  <div className="font-medium">
                    {activity.user?.name || 'Unknown User'} - {activity.action}
                  </div>
                  <div className="text-sm text-gray-600">{activity.user?.email || 'No email'}</div>
                </div>
                <div className="text-right">
                  <div className="font-medium">{activity.provider}</div>
                  <div className="text-sm">
                    <span className={activity.success ? 'text-green-600' : 'text-red-600'}>
                      ${activity.cost}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500">
                    {new Date(activity.timestamp).toLocaleString()}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
          </>
        )}
      </div>
    </div>
  );
}
