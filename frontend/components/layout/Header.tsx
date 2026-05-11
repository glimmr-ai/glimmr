'use client';

// This file was updated for the new neutral color scheme

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { useProfile, notifyAuthChange } from '@/lib/hooks';

export default function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { profile, loading: profileLoading } = useProfile();

  useEffect(() => {
    if (profileLoading) return;

    if (profile) {
      setIsAuthenticated(true);
      setUserName(profile.name || 'User');
      setUserEmail((profile as any).email || '');
      setIsAdmin(profile.role === 'admin');
      try { localStorage.setItem('user', JSON.stringify(profile)); } catch (e) {}
    } else {
      setIsAuthenticated(false);
      setUserName('');
      setUserEmail('');
      setIsAdmin(false);
      localStorage.removeItem('user');
    }
  }, [profile, profileLoading, pathname]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    notifyAuthChange();
    setIsAuthenticated(false);
    router.push('/login');
  };

  // Don't show header on auth pages
  if (pathname === '/login' || pathname === '/register' || pathname === '/forgot-password' || pathname.startsWith('/reset-password')) {
    return null;
  }

  const navLinks = [
    { href: '/analyze', label: 'Analyze', icon: '✨' },
    { href: '/hairdo', label: 'Hairdo', icon: '💇' },
    { href: '/nails', label: 'Nails', icon: '💅' },
    { href: '/henna', label: 'Henna', icon: '🎨' },
    { href: '/history', label: 'History', icon: '📚' },
    ...(isAdmin ? [{ href: '/admin', label: 'Admin', icon: '📊' }] : []),
  ];

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    return pathname.startsWith(href);
  };

  return (
    <header className="absolute top-0 left-0 right-0 z-50">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="flex justify-between items-center h-20 pt-4">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-all">
            <span className="text-3xl drop-shadow-lg">✨</span>
            <span className="text-2xl font-black bg-gradient-to-r from-rose-600 via-pink-600 to-purple-600 bg-clip-text text-transparent tracking-tight drop-shadow-lg">
              Glimmr
            </span>
          </Link>

          {/* Desktop Navigation */}
          {isAuthenticated && (
            <nav className="hidden md:flex items-center gap-8">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-sm font-black tracking-wider uppercase transition-colors ${
                    isActive(link.href)
                      ? 'text-black'
                      : 'text-gray-800 hover:text-black'
                  }`}
                  style={{
                    textShadow: '0 1px 2px rgba(0,0,0,0.1)'
                  }}
                >
                  {link.label}
                </Link>
              ))}
            </nav>
          )}

          {/* User Menu */}
          <div className="flex items-center gap-4">
            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setIsMenuOpen(!isMenuOpen)}
                  className="flex items-center gap-3 px-3 py-2 hover:bg-neutral-50 transition-colors"
                >
                  <div className="w-8 h-8 bg-primary-100 border border-primary-200 flex items-center justify-center text-primary-700 font-bold text-sm">
                    {userName.charAt(0).toUpperCase()}
                  </div>
                  <span className="text-sm font-black text-neutral-800">{userName}</span>
                </button>

                {/* Dropdown Menu */}
                {isMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setIsMenuOpen(false)}
                    />
                    <div className="absolute right-0 mt-2 w-64 bg-white border border-neutral-200 py-2 z-20">
                      {/* User identity */}
                      <div className="px-5 pt-2 pb-3">
                        <div className="text-sm font-semibold text-neutral-900 truncate">{userName}</div>
                        {userEmail && (
                          <div className="text-xs text-neutral-500 truncate">{userEmail}</div>
                        )}
                      </div>
                      <div className="border-t border-neutral-200 my-1" />
                      <Link
                        href="/profile"
                        className="block px-5 py-3 text-sm text-neutral-700 hover:bg-neutral-50 transition-colors"
                        onClick={() => setIsMenuOpen(false)}
                      >
                        My Profile
                      </Link>
                      <Link
                        href="/history"
                        className="block px-5 py-3 text-sm text-neutral-700 hover:bg-neutral-50 transition-colors"
                        onClick={() => setIsMenuOpen(false)}
                      >
                        History
                      </Link>
                      <Link
                        href="/profile?tab=settings"
                        className="block px-5 py-3 text-sm text-neutral-700 hover:bg-neutral-50 transition-colors"
                        onClick={() => setIsMenuOpen(false)}
                      >
                        Settings
                      </Link>
                      {isAdmin && (
                        <>
                          <div className="border-t border-neutral-200 my-2" />
                          <Link
                            href="/admin"
                            className="block px-5 py-3 text-sm text-primary-600 hover:bg-primary-50 transition-colors font-medium"
                            onClick={() => setIsMenuOpen(false)}
                          >
                            Admin Dashboard
                          </Link>
                        </>
                      )}
                      <div className="border-t border-neutral-200 my-2" />
                      <button
                        onClick={handleLogout}
                        className="w-full text-left px-5 py-3 text-sm text-red-700 hover:bg-red-50 transition-colors"
                      >
                        Log Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <Link
                  href="/login"
                  className="px-6 py-2 text-base font-black text-gray-900 hover:text-rose-600 transition-all drop-shadow-md"
                  style={{ textShadow: '0 2px 4px rgba(255,255,255,0.9)' }}
                >
                  Log In
                </Link>
                <Link
                  href="/register"
                  className="px-7 py-3 text-base font-black bg-gradient-to-r from-rose-500 via-pink-500 to-purple-500 text-white rounded-full hover:shadow-xl hover:scale-105 transition-all shadow-lg"
                >
                  Sign Up
                </Link>
              </div>
            )}

            {/* Mobile Menu Button */}
            {isAuthenticated && (
              <button
                onClick={() => setIsMenuOpen(!isMenuOpen)}
                className="md:hidden p-2 text-neutral-600 hover:bg-neutral-50"
              >
                <svg
                  className="w-5 h-5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                  strokeWidth={1.5}
                >
                  {isMenuOpen ? (
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18L18 6M6 6l12 12"
                    />
                  ) : (
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M4 6h16M4 12h16M4 18h16"
                    />
                  )}
                </svg>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Navigation */}
        {isAuthenticated && isMenuOpen && (
          <nav className="md:hidden py-4 border-t border-neutral-200">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`block px-5 py-3 text-sm font-medium transition-colors ${
                  isActive(link.href)
                    ? 'text-primary-600 bg-primary-50'
                    : 'text-neutral-600 hover:bg-neutral-50'
                }`}
                onClick={() => setIsMenuOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            <button
              onClick={handleLogout}
              className="w-full text-left px-5 py-3 text-sm text-red-700 hover:bg-red-50 font-medium mt-2"
            >
              Log Out
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
