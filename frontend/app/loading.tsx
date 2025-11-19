import LoadingSpinner from '../components/ui/LoadingSpinner'

export default function Loading() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-50 via-white to-secondary-50 flex items-center justify-center">
      <div className="text-center space-y-4">
        <LoadingSpinner size="lg" className="mx-auto" />
        <h2 className="text-xl font-semibold text-accent-800">Loading...</h2>
        <p className="text-accent-600">Please wait a moment</p>
      </div>
    </div>
  )
}