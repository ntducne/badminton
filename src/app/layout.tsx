import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Badminton Club · Quản lý Đội nhóm & Quyết toán Cầu lông',
  description:
    'Ứng dụng điểm danh, quản lý quỹ, tồn kho cầu, chi phí sân nước và quyết toán tài chính đội nhóm cầu lông.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen bg-canvas text-ink antialiased selection:bg-accent-soft selection:text-ink"
      >
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
