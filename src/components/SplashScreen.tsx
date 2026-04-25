import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';

export default function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const [phase, setPhase] = useState<'closed' | 'opening' | 'logo' | 'exit'>('closed');

  useEffect(() => {
    const timer1 = setTimeout(() => setPhase('opening'), 800);
    const timer2 = setTimeout(() => setPhase('logo'), 1600);
    const timer3 = setTimeout(() => setPhase('exit'), 4500);
    const timer4 = setTimeout(() => onComplete(), 5300);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      clearTimeout(timer4);
    };
  }, [onComplete]);

  return (
    <motion.div
      className="fixed inset-0 z-[100] bg-black flex items-center justify-center overflow-hidden"
      initial={{ opacity: 1 }}
      animate={{ opacity: phase === 'exit' ? 0 : 1 }}
      transition={{ duration: 0.8 }}
    >
      <div className="relative w-full max-w-lg flex flex-col items-center px-6">
        {/* Cinematic Background Light */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-[500px] bg-blue-900/10 blur-[120px] rounded-full pointer-events-none" />

        <div className="relative z-10 w-full aspect-video md:w-[480px] md:h-72">
          {/* Laptop Lid (Opening Animation) */}
          <motion.div
            initial={{ rotateX: -95 }}
            animate={{ rotateX: phase === 'closed' ? -95 : 0 }}
            transition={{ 
              type: 'spring', 
              damping: 18, 
              stiffness: 45,
              delay: 0.2
            }}
            style={{ transformOrigin: 'bottom', perspective: '1200px' }}
            className="absolute inset-0 bg-gradient-to-b from-zinc-800 to-zinc-900 rounded-t-2xl border border-white/10 overflow-hidden z-20 shadow-2xl"
          >
            {/* Screen Interior */}
            <div className="absolute inset-[4px] bg-[#050507] rounded-t-xl overflow-hidden flex items-center justify-center">
              <AnimatePresence>
                {phase === 'logo' && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, filter: 'blur(15px)' }}
                    animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                    exit={{ opacity: 0, scale: 1.1, filter: 'blur(20px)' }}
                    transition={{ duration: 1, ease: "easeOut" }}
                    className="relative w-full h-full flex flex-col items-center justify-center p-8"
                  >
                    {/* Glowing Aura behind Logo */}
                    <motion.div 
                      animate={{ 
                        opacity: [0.3, 0.6, 0.3],
                        scale: [1, 1.2, 1]
                      }}
                      transition={{ duration: 4, repeat: Infinity }}
                      className="absolute w-40 h-40 bg-blue-500/20 blur-3xl rounded-full"
                    />

                    {/* Logo SVG (Reconstructed based on provided image) */}
                    <motion.div className="relative z-10 mb-6 w-28 h-28 md:w-32 md:h-32">
                      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_0_20px_rgba(236,72,153,0.5)]">
                        <defs>
                          <linearGradient id="logoGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#ec4899" />
                            <stop offset="50%" stopColor="#8b5cf6" />
                            <stop offset="100%" stopColor="#3b82f6" />
                          </linearGradient>
                        </defs>
                        {/* Outer Ring */}
                        <circle cx="50" cy="50" r="45" fill="none" stroke="url(#logoGrad)" strokeWidth="4" strokeDasharray="220 60" />
                        <circle cx="50" cy="50" r="45" fill="none" stroke="white" strokeWidth="1" opacity="0.2" />
                        
                        {/* Waveform */}
                        <path 
                          d="M25 50 L32 50 L35 35 L38 65 L42 45 L45 55 L48 50 L50 50" 
                          fill="none" 
                          stroke="white" 
                          strokeWidth="2.5" 
                          strokeLinecap="round" 
                          strokeLinejoin="round"
                        >
                          <animate attributeName="d" values="M25 50 L32 50 L35 35 L38 65 L42 45 L45 55 L48 50 L50 50; M25 50 L32 50 L35 45 L38 55 L42 48 L45 52 L48 50 L50 50; M25 50 L32 50 L35 35 L38 65 L42 45 L45 55 L48 50 L50 50" dur="2s" repeatCount="indefinite" />
                        </path>

                        {/* Play Button */}
                        <path d="M55 35 L55 65 L80 50 Z" fill="white" />
                      </svg>
                    </motion.div>

                    {/* Text reveal */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.6 }}
                      className="text-center"
                    >
                      <h1 className="text-3xl md:text-4xl font-bold italic tracking-tighter bg-gradient-to-r from-white via-blue-200 to-zinc-400 bg-clip-text text-transparent">
                        RecVibe
                      </h1>
                      <div className="flex items-center gap-2 justify-center mt-2">
                        <span className="h-[1px] w-4 bg-white/20" />
                        <p className="text-[9px] uppercase tracking-[0.3em] text-white/40 font-mono">
                          Studio Edition
                        </p>
                        <span className="h-[1px] w-4 bg-white/20" />
                      </div>
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Screen Booting Reflection */}
              <motion.div 
                animate={{ 
                  opacity: phase === 'opening' ? [0, 0.2, 0.1] : (phase === 'logo' ? 0.1 : 0) 
                }}
                className="absolute inset-0 bg-gradient-to-tr from-blue-500/10 via-transparent to-white/5 pointer-events-none"
              />
            </div>
          </motion.div>

          {/* Laptop Lower Body */}
          <div className="absolute -bottom-3 -left-[8%] -right-[8%] h-4 bg-gradient-to-b from-zinc-700 to-zinc-900 rounded-b-2xl border-t border-white/20 z-10 shadow-[0_20px_50px_rgba(0,0,0,0.8)]">
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-[2px] bg-white/20 rounded-full" />
            
            {/* Front Lip Detail */}
            <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-16 h-1 bg-zinc-600 rounded-full opacity-30" />
          </div>
        </div>

        {/* Ambient Ground Light */}
        <motion.div
          animate={{ 
            opacity: phase === 'logo' ? 0.4 : 0,
            scale: phase === 'logo' ? 1 : 0.8
          }}
          className="absolute -bottom-32 w-full h-40 bg-blue-500/10 blur-[100px] rounded-full pointer-events-none"
        />

        {/* Loading Progress (Subtle) */}
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: phase === 'exit' ? '100%' : '60%' }}
          className="absolute bottom-10 left-1/2 -translate-x-1/2 h-[1px] bg-gradient-to-r from-transparent via-blue-500/50 to-transparent max-w-xs w-full"
        />
      </div>
    </motion.div>
  );
}
