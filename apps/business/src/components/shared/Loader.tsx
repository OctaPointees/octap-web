import UseAnimations from 'react-useanimations';
import activity from 'react-useanimations/lib/activity';
import infinity from 'react-useanimations/lib/infinity';
import loading from 'react-useanimations/lib/loading';
import loading2 from 'react-useanimations/lib/loading2';
import loading3 from 'react-useanimations/lib/loading3';
import loading4 from 'react-useanimations/lib/loading4';
import moreHorizontal from 'react-useanimations/lib/moreHorizontal';
import { cn } from '@/utils/cn';
import { t } from '@octap/shared/i18n';

/** "loading" - Loading catalogs from https://useanimations.com */
const VARIANTS = {
  loading,
  loading2,
  loading3,
  loading4,
  infinity,
  activity,
  dots: moreHorizontal,
};

export type LoaderVariant = keyof typeof VARIANTS;
export const DEFAULT_VARIANT: LoaderVariant = 'loading';

const SIZES = { sm: 20, md: 32, lg: 48 } as const;

type LoaderProps = {
  variant?: LoaderVariant;
  size?: keyof typeof SIZES;
  /** What is loading, for screen readers (and on screen with `showLabel`). */
  label?: string;
  showLabel?: boolean;
  /** A line of muted text under the label, such as "This can take a few seconds". Always shown. */
  description?: string;
  /** Center it in a block at least as tall as a few rows of content. */
  block?: boolean;
  className?: string;
};

/**
 * An animated loading icon in the primary color. Switch its look with `variant`. With `block` it
 * fills the space the content will take, centered, in place of a skeleton. Under reduced motion
 * the icon stays still and the label carries the meaning.
 */
export function Loader({
  variant = DEFAULT_VARIANT,
  size = 'md',
  label = t('components.loader.loading'),
  showLabel = false,
  description,
  block = false,
  className,
}: LoaderProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center gap-2 text-primary',
        block && 'flex min-h-32 w-full flex-col justify-center',
        className,
      )}
    >
      <UseAnimations animation={VARIANTS[variant]} size={SIZES[size]} aria-hidden />
      <span className={cn('flex flex-col', block && 'items-center text-center')}>
        <span className={cn(showLabel ? 'text-sm text-base-content/60' : 'sr-only')}>{label}</span>
        {description && <span className="text-xs text-base-content/50">{description}</span>}
      </span>
    </span>
  );
}
