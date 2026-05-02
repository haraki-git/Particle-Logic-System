/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { MousePointer2, ChevronLeft, ChevronRight, Info, Sun, Moon } from 'lucide-react';

// Particle configuration
const PARTICLE_COUNT = 2500;
const MOUSE_RADIUS = 150;
const FRICTION = 0.95;

class Particle {
  x: number;
  y: number;
  originX: number;
  originY: number;
  vx: number = 0;
  vy: number = 0;
  friction: number = Math.random() * 0.05 + 0.92;
  ease: number = Math.random() * 0.05 + 0.08;
  size: number = Math.random() * 2 + 1;
  color: string;
  hue: number;

  constructor(x: number, y: number, hue: number) {
    this.x = Math.random() * window.innerWidth;
    this.y = Math.random() * window.innerHeight;
    this.originX = x;
    this.originY = y;
    this.hue = hue;
    this.color = `hsl(${this.hue}, 100%, 70%)`;
  }

  update(mouseX: number, mouseY: number, isExploding: boolean, theme: 'dark' | 'light') {
    if (isExploding) {
      this.vx += (Math.random() - 0.5) * 50;
      this.vy += (Math.random() - 0.5) * 50;
    }

    // Adjust color based on theme
    const lightness = theme === 'dark' ? 70 : 40;
    this.color = `hsl(${this.hue}, 100%, ${lightness}%)`;

    const dx = mouseX - this.x;
    const dy = mouseY - this.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    if (distance < MOUSE_RADIUS) {
      const force = (MOUSE_RADIUS - distance) / MOUSE_RADIUS;
      const angle = Math.atan2(dy, dx);
      this.vx -= Math.cos(angle) * force * 5;
      this.vy -= Math.sin(angle) * force * 5;
    }

    this.vx += (this.originX - this.x) * this.ease;
    this.vy += (this.originY - this.y) * this.ease;

    this.vx *= this.friction;
    this.vy *= this.friction;

    this.x += this.vx;
    this.y += this.vy;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
  }

  setTarget(x: number, y: number) {
    this.originX = x;
    this.originY = y;
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const internalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const mouseRef = useRef({ x: -1000, y: -1000 });
  const [currentNumber, setCurrentNumber] = useState(1);
  const [isExploding, setIsExploding] = useState(false);
  const [showInfo, setShowInfo] = useState(true);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const audioContextRef = useRef<AudioContext | null>(null);

  // Audio utility
  const playTransitionSound = (freq: number) => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') ctx.resume();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq / 2, ctx.currentTime + 0.5);

      gain.gain.setValueAtTime(0.1, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch (e) {
      console.warn('Audio playback failed:', e);
    }
  };

  // Helper to get text coordinates
  const getCoordinates = useCallback((text: string) => {
    if (!internalCanvasRef.current) {
      internalCanvasRef.current = document.createElement('canvas');
    }
    const canvas = internalCanvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];

    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = width;
    canvas.height = height;

    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = 'white';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Scale font size based on screen size
    const fontSize = Math.min(width, height) * 0.7;
    ctx.font = `bold ${fontSize}px Outfit`;
    ctx.fillText(text, width / 2, height / 2);

    const imageData = ctx.getImageData(0, 0, width, height).data;
    const pixels = [];
    const gap = 8; // Adjust density

    for (let y = 0; y < height; y += gap) {
      for (let x = 0; x < width; x += gap) {
        const index = (y * width + x) * 4;
        const alpha = imageData[index + 3];
        if (alpha > 128) {
          pixels.push({ x, y });
        }
      }
    }

    return pixels;
  }, []);

  const initParticles = useCallback(() => {
    const coords = getCoordinates(currentNumber.toString());
    const particles: Particle[] = [];
    
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const coord = coords[i % coords.length] || { x: window.innerWidth / 2, y: window.innerHeight / 2 };
      const hue = 220 + (i % 60);
      const p = new Particle(coord.x, coord.y, hue);
      particles.push(p);
    }
    
    particlesRef.current = particles;
  }, [currentNumber, getCoordinates]);

  const updateTargets = useCallback(() => {
    const coords = getCoordinates(currentNumber.toString());
    if (coords.length === 0) return;
    
    particlesRef.current.forEach((p, i) => {
      const coord = coords[i % coords.length];
      p.setTarget(coord.x, coord.y);
    });
  }, [currentNumber, getCoordinates]);

  useEffect(() => {
    if (particlesRef.current.length === 0) {
      initParticles();
    } else {
      updateTargets();
    }
  }, [currentNumber, initParticles, updateTargets]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
      updateTargets();
    };

    window.addEventListener('resize', handleResize);
    handleResize();

    const animate = () => {
      // Semi-transparent clear for trailing effect
      const bg = theme === 'dark' ? 'rgba(5, 5, 5, 0.2)' : 'rgba(250, 250, 250, 0.2)';
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      particlesRef.current.forEach(p => {
        p.update(mouseRef.current.x, mouseRef.current.y, isExploding, theme);
        p.draw(ctx);
      });

      if (isExploding) {
        setIsExploding(false);
      }

      animationId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      cancelAnimationFrame(animationId);
      window.removeEventListener('resize', handleResize);
    };
  }, [isExploding, updateTargets]);

  const handleMouseMove = (e: React.MouseEvent) => {
    mouseRef.current = { x: e.clientX, y: e.clientY };
  };

  const handleMouseLeave = () => {
    mouseRef.current = { x: -1000, y: -1000 };
  };

  const handleClick = () => {
    setIsExploding(true);
  };

  const nextNumber = () => {
    setIsExploding(true);
    const next = currentNumber < 10 ? currentNumber + 1 : 1;
    setCurrentNumber(next);
    playTransitionSound(220 + next * 40);
  };

  const prevNumber = () => {
    setIsExploding(true);
    const prev = currentNumber > 1 ? currentNumber - 1 : 10;
    setCurrentNumber(prev);
    playTransitionSound(220 + prev * 40);
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') nextNumber();
      if (e.key === 'ArrowLeft') prevNumber();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div 
      className={`relative w-screen h-screen overflow-hidden font-sans cursor-none select-none transition-colors duration-700 ${
        theme === 'dark' ? 'bg-[#050505]' : 'bg-[#fafafa]'
      }`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0 block"
      />

      {/* Interface Elements */}
      <div className="absolute inset-0 flex flex-col justify-between p-8 pointer-events-none">
        {/* Header */}
        <div className="flex justify-between items-start">
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`font-display text-xs tracking-widest uppercase font-semibold ${
              theme === 'dark' ? 'text-white/60' : 'text-black/60'
            }`}
          >
            Particle Logic System // 0.1
          </motion.div>
          <div className="flex gap-2 pointer-events-auto">
            <button 
              onClick={(e) => { e.stopPropagation(); setTheme(prev => prev === 'dark' ? 'light' : 'dark'); }}
              className={`p-2 transition-colors rounded-full ${
                theme === 'dark' ? 'text-white/50 hover:text-white hover:bg-white/10' : 'text-black/50 hover:text-black hover:bg-black/10'
              }`}
            >
              {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button 
              onClick={(e) => { e.stopPropagation(); setShowInfo(!showInfo); }}
              className={`p-2 transition-colors rounded-full ${
                theme === 'dark' ? 'text-white/50 hover:text-white hover:bg-white/10' : 'text-black/50 hover:text-black hover:bg-black/10'
              }`}
            >
              <Info size={20} />
            </button>
          </div>
        </div>

        {/* Center Controls */}
        <div className="flex justify-between items-center w-full px-4">
          <button 
            onClick={(e) => { e.stopPropagation(); prevNumber(); }}
            className={`pointer-events-auto p-4 rounded-full transition-all ${
              theme === 'dark' ? 'text-white/20 hover:text-white/80 hover:bg-white/5' : 'text-black/20 hover:text-black/80 hover:bg-black/5'
            }`}
          >
            <ChevronLeft size={64} strokeWidth={1} />
          </button>
          
          <div className="flex flex-col items-center">
             <div className={`font-display text-[20rem] leading-none select-none font-bold ${
               theme === 'dark' ? 'text-white/[0.07]' : 'text-black/[0.07]'
             }`}>
               {currentNumber}
             </div>
          </div>

          <button 
            onClick={(e) => { e.stopPropagation(); nextNumber(); }}
            className={`pointer-events-auto p-4 rounded-full transition-all ${
              theme === 'dark' ? 'text-white/20 hover:text-white/80 hover:bg-white/5' : 'text-black/20 hover:text-black/80 hover:bg-black/5'
            }`}
          >
            <ChevronRight size={64} strokeWidth={1} />
          </button>
        </div>

        {/* Footer */}
        <div className="flex justify-between items-end">
          <div className="space-y-1">
             <div className={`text-[10px] font-mono uppercase tracking-tighter font-bold ${
               theme === 'dark' ? 'text-white/70' : 'text-black/70'
             }`}>Vector Engine Active</div>
             <div className={`text-[9px] font-mono leading-tight ${
               theme === 'dark' ? 'text-white/40' : 'text-black/40'
             }`}>
               RAD: {DISTANCE_VAR.toFixed(4)}<br/>
               POS_X: {mouseRef.current.x.toFixed(0)}<br/>
               POS_Y: {mouseRef.current.y.toFixed(0)}
             </div>
          </div>
          
          <div className="text-right">
             <div className={`text-[10px] font-mono uppercase tracking-widest mb-2 font-bold ${
               theme === 'dark' ? 'text-cyan-400/80' : 'text-cyan-700/80'
             }`}>Interactive Matrix</div>
             <div className="flex gap-2 justify-end">
               {[...Array(10)].map((_, i) => (
                 <motion.div 
                   key={i}
                   animate={{ 
                     scale: currentNumber === i + 1 ? 1.5 : 1, 
                     opacity: currentNumber === i + 1 ? 1 : 0.3,
                     backgroundColor: currentNumber === i + 1 
                        ? (theme === 'dark' ? '#22d3ee' : '#0891b2') 
                        : (theme === 'dark' ? '#ffffff' : '#000000')
                   }}
                   className="w-1.5 h-1.5 rounded-full"
                 />
               ))}
             </div>
          </div>
        </div>
      </div>

      {/* Info Modal */}
      <AnimatePresence>
        {showInfo && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 p-8 backdrop-blur-2xl border rounded-3xl z-50 shadow-2xl pointer-events-auto ${
              theme === 'dark' 
                ? 'bg-neutral-900/95 border-white/10 text-white shadow-[0_0_50px_rgba(34,211,238,0.2)]' 
                : 'bg-white/95 border-black/10 text-black shadow-[0_0_50px_rgba(0,0,0,0.15)]'
            }`}
          >
            <h3 className={`font-display text-2xl mb-6 font-bold ${
              theme === 'dark' ? 'text-cyan-400' : 'text-cyan-700'
            }`}>System Protocols</h3>
            <ul className={`space-y-4 text-sm font-sans font-medium ${
              theme === 'dark' ? 'text-white/80' : 'text-black/80'
            }`}>
              <li className="flex gap-4 items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center border ${
                  theme === 'dark' ? 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20' : 'bg-cyan-600/10 text-cyan-700 border-cyan-600/20'
                }`}>
                  <MousePointer2 size={16} />
                </div>
                <span>Displacement Protocol: Mouse movement repels particles.</span>
              </li>
              <li className="flex gap-4 items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-xs border ${
                   theme === 'dark' ? 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20' : 'bg-cyan-600/10 text-cyan-700 border-cyan-600/20'
                }`}>L</div>
                <span>Impact Event: Click to trigger kinetic scatter.</span>
              </li>
              <li className="flex gap-4 items-center">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center font-mono text-xs border ${
                   theme === 'dark' ? 'bg-cyan-400/10 text-cyan-400 border-cyan-400/20' : 'bg-cyan-600/10 text-cyan-700 border-cyan-600/20'
                }`}>←→</div>
                <span>Sequence Change: Use arrows or GUI controls.</span>
              </li>
            </ul>
            <button 
              onClick={() => { setShowInfo(false); playTransitionSound(440); }}
              className={`mt-8 w-full py-3 font-bold rounded-xl transition-all active:scale-95 text-sm uppercase tracking-widest ${
                theme === 'dark' 
                  ? 'bg-cyan-400 text-black hover:bg-cyan-300 shadow-[0_4px_20px_rgba(34,211,238,0.4)]' 
                  : 'bg-cyan-700 text-white hover:bg-cyan-800 shadow-[0_4px_20px_rgba(8,145,178,0.4)]'
              }`}
            >
              Initialize Simulation
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Custom Cursor */}
      <motion.div 
        animate={{ 
          x: mouseRef.current.x - 16, 
          y: mouseRef.current.y - 16,
          scale: isExploding ? 3 : 1,
          opacity: mouseRef.current.x < 0 ? 0 : 0.8
        }}
        transition={{ type: "spring", damping: 35, stiffness: 450, mass: 0.5 }}
        className={`fixed top-0 left-0 w-8 h-8 border rounded-full pointer-events-none z-[100] flex items-center justify-center ${
          theme === 'dark' ? 'border-cyan-400/30' : 'border-cyan-600/30'
        }`}
      >
        <div className={`w-1.5 h-1.5 rounded-full ${
          theme === 'dark' ? 'bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,1)]' : 'bg-cyan-600 shadow-[0_0_10px_rgba(8,145,178,1)]'
        }`} />
      </motion.div>
    </div>
  );
}

const DISTANCE_VAR = Math.random();
