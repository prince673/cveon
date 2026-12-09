const STEPS = ['NVD', 'CIRCL', 'EPSS', 'CISA KEV']

export default function LoadingSpinner({ message = 'Fetching vulnerability intelligence…' }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <div className="loader-stage" role="status" aria-label="Loading">
        <div className="loader" aria-hidden="true" />
      </div>
      <p className="text-sm text-[#8b949e]">{message}</p>
      <p className="text-[11px] text-[#8b949e] font-mono">
        {STEPS.join(' · ')}
      </p>
    </div>
  )
}
