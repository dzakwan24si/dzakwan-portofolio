"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { mockData } from "@/data/mockData";
import Image from "next/image";
import {
  FiExternalLink,
  FiArrowRight,
  FiChevronLeft,
  FiChevronRight,
} from "react-icons/fi";
import { useLanguage } from "@/context/LanguageContext";

const VISIBLE_DELTAS = [-3, -2, -1, 0, 1, 2, 3];

function getCardMotion(offset, prefersReducedMotion) {
  const abs = Math.abs(offset);

  if (abs === 0) {
    return {
      x: "0%",
      y: 0,
      scale: 1,
      rotateY: 0,
      opacity: 1,
      zIndex: 30,
    };
  }

  if (abs === 1) {
    return {
      x: `${offset * 56}%`,
      y: prefersReducedMotion ? 0 : 12,
      scale: 0.84,
      rotateY: prefersReducedMotion ? 0 : offset * -14,
      opacity: 0.86,
      zIndex: 20,
    };
  }

  if (abs === 2) {
    return {
      x: `${offset * 49}%`,
      y: prefersReducedMotion ? 0 : 26,
      scale: 0.7,
      rotateY: prefersReducedMotion ? 0 : offset * -12,
      opacity: 0.45,
      zIndex: 10,
    };
  }

  return {
    x: `${Math.sign(offset) * 132}%`,
    y: prefersReducedMotion ? 0 : 36,
    scale: 0.58,
    rotateY: prefersReducedMotion ? 0 : Math.sign(offset) * -22,
    opacity: 0,
    zIndex: 0,
  };
}

export default function WorkGallery({ projects = [] }) {
  const [virtualIndex, setVirtualIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const { lang } = useLanguage();
  const currentData = mockData[lang];
  const prefersReducedMotion = useReducedMotion();

  const pointerState = useRef({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startTime: 0,
    axisLocked: null, // 'x' | 'y' | null
    lastDx: 0,
  });
  const didDragRef = useRef(false);
  const wheelLockRef = useRef(0);

  const total = projects.length;

  const getWrappedIndex = useCallback(
    (idx) => ((idx % total) + total) % total,
    [total]
  );

  const goNext = useCallback(() => {
    if (total <= 1) return;
    setVirtualIndex((prev) => prev + 1);
  }, [total]);

  const goPrev = useCallback(() => {
    if (total <= 1) return;
    setVirtualIndex((prev) => prev - 1);
  }, [total]);

  const goToProject = useCallback(
    (targetIdx) => {
      if (total <= 1) return;
      setVirtualIndex((prev) => {
        const currentReal = ((prev % total) + total) % total;
        let diff = targetIdx - currentReal;
        const half = total / 2;
        if (diff > half) diff -= total;
        if (diff < -half) diff += total;
        return prev + diff;
      });
    },
    [total]
  );

  // Reset state if projects list changes length
  useEffect(() => {
    setVirtualIndex(0);
    setDragX(0);
    setIsDragging(false);
  }, [total]);

  if (!projects || total === 0) return null;

  const activeRealIndex = getWrappedIndex(virtualIndex);
  const activeProject = projects[activeRealIndex];
  const deltas = total === 1 ? [0] : VISIBLE_DELTAS;

  const handlePointerDown = (e) => {
    if (total <= 1) return;
    // Ignore right-click or non-primary mouse buttons
    if (e.pointerType === "mouse" && e.button !== 0) return;

    pointerState.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      axisLocked: null,
      lastDx: 0,
    };
    didDragRef.current = false;
  };

  const handlePointerMove = (e) => {
    const state = pointerState.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;

    if (!state.axisLocked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        // User is scrolling vertically; release horizontal gesture
        state.axisLocked = "y";
        state.active = false;
        return;
      }
      state.axisLocked = "x";
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unsupported
      }
    }

    if (state.axisLocked === "x") {
      if (Math.abs(dx) > 10) {
        didDragRef.current = true;
      }
      state.lastDx = dx;
      // Soft resistance at large pulls
      const clampedDx = Math.max(-220, Math.min(220, dx));
      setDragX(clampedDx);
    }
  };

  const finishPointerDrag = (e) => {
    const state = pointerState.current;
    if (!state.active || state.pointerId !== e.pointerId) return;

    const dx = state.lastDx;
    const dt = Math.max(1, performance.now() - state.startTime);
    const velocity = Math.abs(dx) / dt; // px per ms

    if (state.axisLocked === "x") {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      if (Math.abs(dx) > 45 || (Math.abs(dx) > 20 && velocity > 0.3)) {
        if (dx < 0) {
          goNext();
        } else {
          goPrev();
        }
      }
    }

    state.active = false;
    state.axisLocked = null;
    state.lastDx = 0;
    setIsDragging(false);
    setDragX(0);
  };

  const handleWheel = (e) => {
    if (total <= 1) return;
    // Support horizontal two-finger touchpad swipes without hijacking vertical scroll
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 28) {
      const now = Date.now();
      if (now - wheelLockRef.current < 380) return;
      wheelLockRef.current = now;
      if (e.deltaX > 0) {
        goNext();
      } else {
        goPrev();
      }
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      goNext();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      goPrev();
    }
  };

  const handleCardClick = (slotIndex, isActive) => {
    if (didDragRef.current) {
      didDragRef.current = false;
      return;
    }
    if (!isActive) {
      setVirtualIndex(slotIndex);
    }
  };

  const projectLink = activeProject.link_url || "/projects";
  const isExternalLink = Boolean(activeProject.link_url);

  return (
    <section
      className="relative py-28 md:py-32 px-6 md:px-12 w-full overflow-hidden"
      id="work"
    >
      {/* Background Wavy Lines */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] flex flex-col justify-between overflow-hidden z-0">
        <svg viewBox="0 0 1440 320" className="w-full h-auto scale-150 transform-gpu">
          <path
            fill="none"
            stroke="#E8DCC4"
            strokeWidth="2"
            d="M0,160L48,176C96,192,192,224,288,213.3C384,203,480,149,576,149.3C672,149,768,203,864,218.7C960,235,1056,213,1152,186.7C1248,160,1344,128,1392,112L1440,96"
          />
        </svg>
        <svg
          viewBox="0 0 1440 320"
          className="w-full h-auto mt-auto scale-150 transform-gpu"
        >
          <path
            fill="none"
            stroke="#E8DCC4"
            strokeWidth="2"
            d="M0,192L48,176C96,160,192,128,288,144C384,160,480,224,576,234.7C672,245,768,203,864,181.3C960,160,1056,160,1152,176C1248,192,1344,224,1392,240L1440,256"
          />
        </svg>
      </div>

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Header Section */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 md:mb-16 gap-6">
          <div>
            <span className="text-beige-dark text-[10px] md:text-xs tracking-[0.3em] font-bold uppercase mb-4 block">
              SELECTED WORK
            </span>
            <h2 className="text-4xl md:text-5xl font-display font-bold text-beige mb-4">
              Work Gallery
            </h2>
            <p className="text-beige-dark text-base md:text-lg max-w-xl">
              {lang === "ID"
                ? "Koleksi sistem, proyek digital, dan pekerjaan teknis yang telah saya buat."
                : "A collection of systems, digital projects, and technical work I've built."}
            </p>
          </div>

          <a
            href="/projects"
            className="flex items-center justify-center gap-3 bg-beige text-navy px-6 py-3 rounded-xl font-bold hover:bg-white transition-colors hover-trigger self-start md:self-end focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beige"
          >
            {currentData.general.viewMoreProjects}
            <FiExternalLink className="w-4 h-4" />
          </a>
        </div>

        {/* Infinite 3D Coverflow Carousel with Swipe/Drag */}
        <div
          role="region"
          aria-roledescription="carousel"
          aria-label={lang === "ID" ? "Galeri Proyek" : "Project Gallery"}
          tabIndex={0}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishPointerDrag}
          onPointerCancel={finishPointerDrag}
          onWheel={handleWheel}
          className={`relative h-[230px] sm:h-[290px] md:h-[370px] lg:h-[410px] w-full flex items-center justify-center mb-8 select-none touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-beige/40 rounded-3xl ${
            total > 1
              ? isDragging
                ? "cursor-grabbing"
                : "cursor-grab"
              : ""
          }`}
          style={{ perspective: "1200px" }}
        >
          {/* Soft Edge Fade Gradients (blends outer looping cards smoothly) */}
          <div className="pointer-events-none absolute inset-y-0 -left-6 md:-left-12 w-8 sm:w-16 md:w-28 bg-gradient-to-r from-navy via-navy/60 to-transparent z-40" />
          <div className="pointer-events-none absolute inset-y-0 -right-6 md:-right-12 w-8 sm:w-16 md:w-28 bg-gradient-to-l from-navy via-navy/60 to-transparent z-40" />

          <motion.div
            animate={{ x: dragX * 0.45 }}
            transition={
              isDragging || prefersReducedMotion
                ? { duration: 0 }
                : { type: "spring", stiffness: 280, damping: 30 }
            }
            className="relative w-full h-full flex items-center justify-center"
            style={{ transformStyle: "preserve-3d" }}
          >
            <AnimatePresence initial={false}>
              {deltas.map((delta) => {
                const slotIndex = virtualIndex + delta;
                const realIdx = getWrappedIndex(slotIndex);
                const project = projects[realIdx];
                const isActive = delta === 0;
                const absDelta = Math.abs(delta);
                const targetMotion = getCardMotion(delta, prefersReducedMotion);
                const edgeEntryMotion = getCardMotion(
                  delta >= 0 ? 3 : -3,
                  prefersReducedMotion
                );

                return (
                  <motion.div
                    key={slotIndex}
                    onClick={() => handleCardClick(slotIndex, isActive)}
                    initial={edgeEntryMotion}
                    animate={targetMotion}
                    exit={edgeEntryMotion}
                    transition={
                      prefersReducedMotion
                        ? { duration: 0.2 }
                        : {
                            type: "spring",
                            stiffness: 240,
                            damping: 28,
                            mass: 0.9,
                          }
                    }
                    className={`absolute w-[82vw] sm:w-[68vw] md:w-[540px] lg:w-[600px] aspect-video rounded-2xl md:rounded-[28px] overflow-hidden border transition-[filter,border-color,box-shadow] duration-300 ${
                      isActive
                        ? "border-beige/20 shadow-[0_24px_55px_-14px_rgba(10,25,47,0.38)] brightness-100"
                        : absDelta === 1
                        ? "border-beige/10 shadow-[0_14px_32px_-10px_rgba(10,25,47,0.22)] brightness-[0.76] hover:brightness-[0.9] hover-trigger"
                        : "border-beige/5 shadow-lg brightness-[0.58] hover:brightness-[0.75]"
                    } ${absDelta >= 3 ? "pointer-events-none" : ""}`}
                  >
                    <Image
                      src={project.image_url}
                      alt={lang === "ID" ? project.title_id : project.title_en}
                      fill
                      draggable={false}
                      sizes="(max-width: 640px) 84vw, (max-width: 1024px) 68vw, 600px"
                      className="object-cover pointer-events-none select-none"
                      priority={absDelta <= 1}
                    />
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Navigation Controls & Pagination Indicators */}
        {total > 1 && (
          <div className="flex items-center justify-center gap-4 mb-10">
            <button
              type="button"
              onClick={goPrev}
              aria-label={lang === "ID" ? "Proyek sebelumnya" : "Previous project"}
              className="w-10 h-10 rounded-full border border-beige/20 bg-card-bg/50 text-beige flex items-center justify-center hover:bg-beige hover:text-navy transition-colors hover-trigger cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beige"
            >
              <FiChevronLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2" role="tablist" aria-label="Project slides">
              {projects.map((proj, idx) => {
                const isSelected = idx === activeRealIndex;
                return (
                  <button
                    key={proj.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={
                      lang === "ID"
                        ? `Lihat proyek ${proj.title_id}`
                        : `View project ${proj.title_en}`
                    }
                    onClick={() => goToProject(idx)}
                    className={`h-2 rounded-full transition-[width,background-color] duration-300 cursor-pointer hover-trigger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beige ${
                      isSelected
                        ? "w-7 bg-beige"
                        : "w-2 bg-beige/25 hover:bg-beige/55"
                    }`}
                  />
                );
              })}
            </div>

            <button
              type="button"
              onClick={goNext}
              aria-label={lang === "ID" ? "Proyek berikutnya" : "Next project"}
              className="w-10 h-10 rounded-full border border-beige/20 bg-card-bg/50 text-beige flex items-center justify-center hover:bg-beige hover:text-navy transition-colors hover-trigger cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-beige"
            >
              <FiChevronRight className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* Active Project Details */}
        <div className="text-center max-w-3xl mx-auto min-h-[190px] md:min-h-[200px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeProject.id}
              initial={{ opacity: 0, y: prefersReducedMotion ? 0 : 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: prefersReducedMotion ? 0 : -14 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col items-center"
            >
              <h3 className="text-2xl md:text-4xl font-display font-bold text-beige mb-4 leading-tight">
                {lang === "ID" ? activeProject.title_id : activeProject.title_en}
              </h3>
              <p className="text-beige-dark text-sm md:text-base mb-8 leading-relaxed">
                {lang === "ID"
                  ? activeProject.description_id
                  : activeProject.description_en}
              </p>
              <a
                href={projectLink}
                target={isExternalLink ? "_blank" : undefined}
                rel={isExternalLink ? "noopener noreferrer" : undefined}
                className="inline-flex items-center gap-2 text-beige font-bold hover:text-white transition-colors hover-trigger group focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-beige rounded-md"
              >
                {currentData.general.viewProject}
                <FiArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </a>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
