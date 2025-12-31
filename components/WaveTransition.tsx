import React, { useLayoutEffect, useState, useRef } from 'react';

interface WaveTransitionProps {
  theme: 'light' | 'dark';
}

export const WaveTransition: React.FC<WaveTransitionProps> = ({ theme }) => {
  const [isActive, setIsActive] = useState(false);
  const prevThemeRef = useRef<string>(theme);

  // useLayoutEffect fires synchronously after DOM updates but before the browser paints.
  // This ensures we activate the overlay BEFORE the user sees the underlying theme change (the "flash").
  useLayoutEffect(() => {
    if (prevThemeRef.current !== theme) {
      setIsActive(true);
      prevThemeRef.current = theme;

      const timer = setTimeout(() => setIsActive(false), 2000); 
      return () => clearTimeout(timer);
    }
  }, [theme]);

  if (!isActive) return null;

  // If transitioning TO Dark (theme='dark'), we are coming FROM Light.
  // Old (Background) = Light. Water = Dark.
  const isGoingDark = theme === 'dark';
  
  const oldColor = isGoingDark ? '#f9fafb' : '#050505'; 
  const newColor = isGoingDark ? '#050505' : '#f9fafb';
  
  // Create a gradient for the "mist" that matches the water color
  // This makes the leading edge look like a soft fog of the incoming theme
  const mistGradient = isGoingDark 
    ? 'linear-gradient(to top, rgba(5,5,5,1) 0%, rgba(5,5,5,0) 100%)' 
    : 'linear-gradient(to top, rgba(249,250,251,1) 0%, rgba(249,250,251,0) 100%)';

  return (
    <div className="fixed inset-0 z-[9999] pointer-events-none flex flex-col justify-end">
      {/* 1. Static Background (The "Old" Theme) - Hides the instant React app re-render */}
      <div className="absolute inset-0 z-0" style={{ backgroundColor: oldColor }} />

      {/* 2. Rising Water Container */}
      <div className="relative w-full z-10 animate-water-rise" style={{ height: '0' }}>
        
        {/* Mist/Blur Layer - Rises ahead of the water for a blurry transition effect */}
        <div 
            className="absolute -top-40 left-0 w-full h-40 backdrop-blur-[2px]"
            style={{ background: mistGradient }}
        />

        {/* Wave Layer 1 (Back - Blurry/Deep) */}
        <div className="absolute bottom-full left-0 w-[200%] h-32 md:h-48 -mb-4 opacity-40 blur-[6px] animate-wave-flow-slow">
           <WaveSVG color={newColor} />
        </div>
        
        {/* Wave Layer 2 (Middle - Semi-Blurry) */}
        <div className="absolute bottom-full left-[-50%] w-[200%] h-32 md:h-48 -mb-2 opacity-70 blur-[3px] animate-wave-flow-medium">
           <WaveSVG color={newColor} />
        </div>

        {/* Wave Layer 3 (Front - Sharp/Solid) */}
        <div className="absolute bottom-full left-0 w-[200%] h-32 md:h-48 -mb-1 animate-wave-flow-fast drop-shadow-xl">
           <WaveSVG color={newColor} />
        </div>

        {/* Solid Water Body */}
        <div className="w-full h-full" style={{ backgroundColor: newColor }}></div>
      </div>
      
      <style>{`
        @keyframes waterRise {
          0% { height: 0vh; }
          100% { height: 150vh; }
        }
        
        @keyframes waveFlow {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        
        @keyframes waveFlowReverse {
          0% { transform: translateX(0); }
          100% { transform: translateX(50%); }
        }

        .animate-water-rise {
          animation: waterRise 1.5s cubic-bezier(0.45, 0, 0.1, 1) forwards;
        }

        .animate-wave-flow-slow {
          animation: waveFlow 12s linear infinite;
        }
        .animate-wave-flow-medium {
          animation: waveFlowReverse 8s linear infinite;
        }
        .animate-wave-flow-fast {
          animation: waveFlow 4s linear infinite;
        }
      `}</style>
    </div>
  );
};

const WaveSVG = ({ color }: { color: string }) => (
  <svg className="w-full h-full block" viewBox="0 0 1440 320" preserveAspectRatio="none">
     <path 
       fill={color} 
       d="M0,192L48,197.3C96,203,192,213,288,229.3C384,245,480,267,576,250.7C672,235,768,181,864,181.3C960,181,1056,235,1152,234.7C1248,235,1344,181,1392,154.7L1440,128L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
     />
  </svg>
);
