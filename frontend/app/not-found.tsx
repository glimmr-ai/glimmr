import React from 'react'

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div>
        <h1 className="text-3xl font-semibold">Page not found</h1>
        <p className="mt-2 text-sm text-gray-500">The page you are looking for does not exist.</p>
      </div>
    </div>
  )
}