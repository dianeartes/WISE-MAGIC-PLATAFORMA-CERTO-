import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { triggerMagicSparkles } from '../utils/sparkles.ts';

interface CarouselBannerProps {
  onActionClick?: () => void;
  className?: string;
}

export const CarouselBanner: React.FC<CarouselBannerProps> = ({ onActionClick, className = '' }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(1);

  // The 4 widescreen banner images from Google Drive
  const slides = [
    {
      id: 0,
      title: 'WiseMagic Plataforma Mágica Neon',
      image: '/images/banner_1.png',
    },
    {
      id: 1,
      title: 'Do pedido à venda, seu ateliê em um só lugar!',
      image: '/images/banner_2.png',
    },
    {
      id: 2,
      title: 'WiseMagic Cursos & Laptop',
      image: '/images/banner_3.png',
    },
    {
      id: 3,
      title: 'WiseMagic Plataforma Mágica Panorâmica',
      image: '/images/banner_4.png',
    },
  ];

  // Auto-play: continuously slides automatically without stopping
  useEffect(() => {
    const interval = setInterval(() => {
      setDirection(1);
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [slides.length]);

  const handleNext = (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      triggerMagicSparkles(e);
    }
    setDirection(1);
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const handlePrev = (e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      triggerMagicSparkles(e);
    }
    setDirection(-1);
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleDotClick = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    triggerMagicSparkles(e);
    setDirection(idx > currentIndex ? 1 : -1);
    setCurrentIndex(idx);
  };

  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? '100%' : '-100%',
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
      transition: {
        x: { type: 'spring' as const, stiffness: 220, damping: 26 },
        opacity: { duration: 0.35 },
      },
    },
    exit: (dir: number) => ({
      x: dir > 0 ? '-100%' : '100%',
      opacity: 0,
      transition: {
        x: { type: 'spring' as const, stiffness: 220, damping: 26 },
        opacity: { duration: 0.3 },
      },
    }),
  };

  const currentSlide = slides[currentIndex];

  return (
    <div
      className={`relative w-full h-full rounded-[18px] sm:rounded-[24px] md:rounded-[28px] overflow-hidden select-none bg-black shadow-[0_8px_30px_rgba(236,72,153,0.35)] ${className}`}
    >
      <AnimatePresence initial={false} custom={direction} mode="wait">
        <motion.div
          key={currentSlide.id}
          custom={direction}
          variants={slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          className="absolute inset-0 w-full h-full flex items-center justify-center cursor-pointer"
          onClick={onActionClick}
        >
          <img
            src={currentSlide.image}
            alt={currentSlide.title}
            className="w-full h-full object-cover sm:object-cover object-center"
            referrerPolicy="no-referrer"
          />
        </motion.div>
      </AnimatePresence>

      {/* Carousel Navigation Arrow Left */}
      <motion.button
        whileHover={{ scale: 1.15 }}
        whileTap={{ scale: 0.9 }}
        onClick={handlePrev}
        aria-label="Slide anterior"
        className="absolute left-1.5 sm:left-3.5 top-1/2 -translate-y-1/2 z-20 w-6 h-6 sm:w-9 sm:h-9 rounded-full bg-black/60 hover:bg-black/85 backdrop-blur-md text-white border border-pink-400/40 flex items-center justify-center transition-all shadow-lg cursor-pointer"
      >
        <ChevronLeft className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-white" />
      </motion.button>

      {/* Carousel Navigation Arrow Right */}
      <motion.button
        whileHover={{ scale: 1.15 }}
        whileTap={{ scale: 0.9 }}
        onClick={handleNext}
        aria-label="Próximo slide"
        className="absolute right-1.5 sm:right-3.5 top-1/2 -translate-y-1/2 z-20 w-6 h-6 sm:w-9 sm:h-9 rounded-full bg-black/60 hover:bg-black/85 backdrop-blur-md text-white border border-pink-400/40 flex items-center justify-center transition-all shadow-lg cursor-pointer"
      >
        <ChevronRight className="w-3.5 h-3.5 sm:w-5 sm:h-5 text-white" />
      </motion.button>

      {/* Carousel Bottom Indicator Dots Pill */}
      <div className="absolute bottom-1.5 sm:bottom-3 inset-x-0 z-20 flex items-center justify-center pointer-events-none">
        <div className="pointer-events-auto bg-black/70 backdrop-blur-md px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full border border-pink-400/30 flex items-center gap-1.5 sm:gap-2 shadow-lg">
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              onClick={(e) => handleDotClick(idx, e)}
              aria-label={`Ir para capa ${idx + 1}`}
              className={`transition-all duration-300 rounded-full cursor-pointer ${
                idx === currentIndex
                  ? 'w-4 sm:w-7 h-1 sm:h-2 bg-gradient-to-r from-pink-400 to-fuchsia-400 shadow-[0_0_10px_#f472b6]'
                  : 'w-1 sm:w-2 h-1 sm:h-2 bg-white/40 hover:bg-white/80'
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
