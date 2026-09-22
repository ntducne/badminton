'use client';

import React from 'react';
import { motion, useReducedMotion, HTMLMotionProps } from 'framer-motion';

const defaultEase = [0.22, 1, 0.36, 1] as const;

interface RevealProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  delay?: number;
  duration?: number;
  y?: number;
  className?: string;
}

export function Reveal({
  children,
  delay = 0,
  duration = 0.35,
  y = 12,
  className,
  ...props
}: RevealProps) {
  const shouldReduce = useReducedMotion();

  if (shouldReduce) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -y }}
      transition={{ duration, delay, ease: defaultEase }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function StaggerContainer({
  children,
  className,
  staggerDelay = 0.06,
}: {
  children: React.ReactNode;
  className?: string;
  staggerDelay?: number;
}) {
  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{
        hidden: { opacity: 0 },
        show: {
          opacity: 1,
          transition: {
            staggerChildren: staggerDelay,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.3, ease: defaultEase },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function InteractiveCard({
  children,
  className,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <motion.div
      whileHover={{ y: -2, transition: { duration: 0.2 } }}
      whileTap={{ scale: 0.985 }}
      onClick={onClick}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* =========================================================================
   MORPH EFFECT COMPONENTS (Framer Motion Shared Layout & Spring Physics)
   ========================================================================= */

export function MorphPill({
  layoutId = 'morph-pill',
  className = 'absolute inset-0 bg-[#EBE5DA] rounded-xl -z-10',
}: {
  layoutId?: string;
  className?: string;
}) {
  const shouldReduce = useReducedMotion();
  if (shouldReduce) return <span className={className} />;

  return (
    <motion.span
      layoutId={layoutId}
      className={className}
      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
    />
  );
}

export interface MorphTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ComponentType<{ size?: number; className?: string }>;
}

export function MorphFilterTabs<T extends string = string>({
  tabs,
  activeTab,
  onTabChange,
  layoutId = 'morph-filter-pill',
  className = '',
}: {
  tabs: MorphTabItem<T>[];
  activeTab: T;
  onTabChange: (id: T) => void;
  layoutId?: string;
  className?: string;
}) {
  return (
    <div
      className={`inline-flex items-center p-1 bg-[#EFEAE0] rounded-xl border border-[#E2DDD4] gap-1 ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onTabChange(tab.id)}
            className={`relative px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors duration-150 flex items-center gap-1.5 z-0 ${
              isActive ? 'text-[#1A1D20] font-bold' : 'text-[#6B7280] hover:text-[#1A1D20]'
            }`}
          >
            {isActive && (
              <MorphPill
                layoutId={layoutId}
                className="absolute inset-0 bg-[#FFFFFF] rounded-lg shadow-xs -z-10"
              />
            )}
            {Icon && <Icon size={14} />}
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-full font-mono font-bold ${
                  isActive ? 'bg-[#F0EAE1] text-[#24282D]' : 'bg-[#E5DFD4] text-[#7E868F]'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function MorphCard({
  layoutId,
  children,
  className = '',
  onClick,
}: {
  layoutId?: string;
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) {
  return (
    <motion.div
      layout
      layoutId={layoutId}
      whileHover={{ y: -2, transition: { duration: 0.18 } }}
      whileTap={{ scale: 0.985 }}
      onClick={onClick}
      transition={{ type: 'spring', stiffness: 450, damping: 32 }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
