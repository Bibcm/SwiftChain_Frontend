import React from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from '@/components/shared/ThemeProvider';
import { themeService } from '@/services/themeService';

// Mock next-themes and capture the props the provider is configured with.
jest.mock('next-themes', () => {
  const React = require('react');
  return {
    ThemeProvider: (props: { children: React.ReactNode }) => {
      (globalThis as { __themeProviderProps?: unknown }).__themeProviderProps = props;
      return React.createElement('div', { 'data-testid': 'next-theme-provider' }, props.children);
    },
    useTheme: () => ({
      theme: 'system',
      setTheme: jest.fn(),
      resolvedTheme: 'light',
    }),
  };
});

type ProviderProps = {
  attribute?: string;
  storageKey?: string;
  defaultTheme?: string;
  enableSystem?: boolean;
};

describe('ThemeProvider Component', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders children wrapped inside ThemeProvider', () => {
    render(
      <ThemeProvider>
        <div data-testid="child-content">App Content</div>
      </ThemeProvider>,
    );

    expect(screen.getByTestId('child-content')).toBeInTheDocument();
    expect(screen.getByTestId('next-theme-provider')).toBeInTheDocument();
  });

  it('configures next-themes for class-based, system-aware theming', () => {
    render(
      <ThemeProvider>
        <div>Content</div>
      </ThemeProvider>,
    );

    const props = (globalThis as { __themeProviderProps?: ProviderProps }).__themeProviderProps;
    expect(props).toMatchObject({
      attribute: 'class',
      storageKey: 'theme',
      defaultTheme: 'system',
      enableSystem: true,
    });
  });

  it('exposes an anti-FOUC script that detects the OS colour scheme', () => {
    const script = themeService.getThemeScript();

    expect(script).toContain('prefers-color-scheme: dark');
    expect(script).toContain('localStorage.getItem');
    expect(script).toContain('.matches');
  });
});
