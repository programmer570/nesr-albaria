import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { getLocalImageFallback } from '../lib/supabase';

interface SmartImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src?: string | null;
  alt: string;
  fallbackLabel?: string;
}

export const SmartImage: React.FC<SmartImageProps> = ({
  src,
  alt,
  className = '',
  fallbackLabel,
  loading = 'lazy',
  ...rest
}) => {
  const [stage, setStage] = useState<'primary' | 'local' | 'empty'>(src ? 'primary' : 'empty');

  useEffect(() => {
    setStage(src ? 'primary' : 'empty');
  }, [src]);

  const localFallback = getLocalImageFallback(src);
  const resolvedSrc = stage === 'primary' ? src : stage === 'local' ? localFallback : null;

  if (!resolvedSrc || stage === 'empty') {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 select-none ${className}`}
        aria-label={alt}
      >
        <Package className="w-8 h-8 stroke-[1.5] mb-1.5" />
        {fallbackLabel && (
          <span className="text-[11px] font-medium px-2 text-center line-clamp-1">{fallbackLabel}</span>
        )}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        if (stage === 'primary' && localFallback && localFallback !== src) {
          setStage('local');
        } else {
          setStage('empty');
        }
      }}
      {...rest}
    />
  );
};
