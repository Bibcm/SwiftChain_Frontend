import { useQuery } from '@tanstack/react-query';
import { landingService, type HeroImage } from '@/services/landingService';

export const HERO_IMAGE_QUERY_KEY = ['landing', 'hero-image'] as const;

export interface UseHeroImageReturn {
  image: HeroImage | null;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
}

/**
 * useHeroImage — fetches the hero image for the landing page hero section.
 * This hook enables Next.js Image optimization with priority preloading for LCP.
 */
export function useHeroImage(): UseHeroImageReturn {
  const { data, isLoading, isError, error } = useQuery<HeroImage, Error>({
    queryKey: HERO_IMAGE_QUERY_KEY,
    queryFn: () => landingService.getHeroImage(),
  });

  return {
    image: data ?? null,
    isLoading,
    isError,
    error: error ?? null,
  };
}
