import axios from '@/lib/httpClient';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? '';

export interface HeroStat {
  id: string;
  label: string;
  value: number;
  suffix?: string;
}

export interface HeroImage {
  url: string;
  alt: string;
  width: number;
  height: number;
}

export const landingService = {
  async getHeroStats(): Promise<HeroStat[]> {
    const { data } = await axios.get<HeroStat[]>(
      `${API_BASE_URL}/api/landing/hero-stats`,
    );
    return data;
  },

  async getHeroImage(): Promise<HeroImage> {
    const { data } = await axios.get<HeroImage>(
      `${API_BASE_URL}/api/landing/hero-image`,
    );
    return data;
  },
};
