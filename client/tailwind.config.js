export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif']
      },
      keyframes: {
        bidFlash: {
          '0%': { transform: 'scale(1.06)', borderColor: 'rgba(245, 158, 11, 0.7)' },
          '100%': { transform: 'scale(1)', borderColor: 'rgba(255, 255, 255, 0.1)' }
        },
        stampSlam: {
          '0%': { opacity: '0', transform: 'scale(2.4) rotate(-18deg)' },
          '60%': { opacity: '1', transform: 'scale(0.95) rotate(-10deg)' },
          '100%': { opacity: '1', transform: 'scale(1) rotate(-10deg)' }
        },
        floatUp: {
          '0%': { opacity: '1', transform: 'translateY(0) scale(1)' },
          '100%': { opacity: '0', transform: 'translateY(-110px) scale(1.25)' }
        },
        timerPulse: {
          '0%, 100%': { transform: 'scale(1)', boxShadow: '0 0 0 0 rgba(239, 68, 68, 0.55)' },
          '50%': { transform: 'scale(1.06)', boxShadow: '0 0 28px 6px rgba(239, 68, 68, 0.35)' }
        }
      },
      animation: {
        bidFlash: 'bidFlash 0.45s ease-out',
        stampSlam: 'stampSlam 0.38s cubic-bezier(0.2, 0.9, 0.25, 1.1) forwards',
        floatUp: 'floatUp 1.8s ease-out forwards',
        timerPulse: 'timerPulse 0.75s ease-in-out infinite'
      }
    }
  },
  plugins: []
};
