import { useId } from 'react'

const ScoreGauge = ({ score = 75 } : { score: number }) => {
  const gradientId = useId();
  const progress = Math.max(0, Math.min(100, score));
  const arc = 'M10,50 A40,40 0 0,1 90,50';

  return (
    <div className='flex flex-col items-center'>
      <div className='relative w-40 h-22'>
        <svg viewBox='0 0 100 55' className='w-full h-full' aria-hidden='true'>
          <defs>
            <linearGradient
            id={gradientId}
            x1="0%"
            y1="0%"
            x2="100%"
            y2="0%"
            >
              <stop offset="0%" stopColor='#a78bfa' />
              <stop offset="100%" stopColor='#fca5a5' />
            </linearGradient>
          </defs>
          <path
            d={arc}
            fill="none"
            stroke="#e5e7eb"
            strokeWidth="10"
            strokeLinecap='round'
          />
          {progress > 0 && (
            <path
              d={arc}
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="10"
              strokeLinecap='round'
              pathLength={100}
              strokeDasharray={100}
              strokeDashoffset={100 - progress}
            />
          )}
        </svg>
        <span className='absolute inset-x-0 bottom-1 text-center text-xl font-bold'>{score}/100</span>
      </div>
    </div>
  )
}

export default ScoreGauge
