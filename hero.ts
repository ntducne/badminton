import { heroui } from '@heroui/react';

export default heroui({
  themes: {
    light: {
      colors: {
        background: '#FBF9F5',
        foreground: '#1A1D20',
        primary: {
          DEFAULT: '#24282D',
          foreground: '#FBF9F5',
          50: '#FAF8F5',
          100: '#F3EFE6',
          200: '#E6DFD3',
          300: '#DDD5C7',
          400: '#7E868F',
          500: '#4B5259',
          600: '#383D43',
          700: '#2E3338',
          800: '#24282D',
          900: '#1A1D20',
        },
        default: {
          DEFAULT: '#EFEAE0',
          foreground: '#24282D',
        },
        secondary: {
          DEFAULT: '#4D5A68',
          foreground: '#FFFFFF',
        },
        success: {
          DEFAULT: '#3D6852',
          foreground: '#FFFFFF',
        },
        warning: {
          DEFAULT: '#9E6E2A',
          foreground: '#FFFFFF',
        },
        danger: {
          DEFAULT: '#9B3D3D',
          foreground: '#FFFFFF',
        },
      },
    },
  },
});


