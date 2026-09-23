import type { Metadata } from 'next';
import { Inter, Noto_Sans_Lao } from 'next/font/google';
import './globals.css';
import { Toaster } from '@/components/ui/toaster';
import { SidebarProvider } from '@/components/ui/sidebar';
import { LanguageProvider } from '@/contexts/LanguageContext';
import { AppSettingsProvider } from '@/contexts/AppSettingsContext';
import { RoleProvider } from '@/contexts/RoleContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { FaviconUpdater } from '@/components/FaviconUpdater';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const notoSansLao = Noto_Sans_Lao({
  subsets: ['lao'],
  variable: '--font-noto-sans-lao',
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'ISA Management System',
  description: 'A web app for managing spare parts inventory.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoSansLao.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('theme') || 'soft-mint';
                  document.documentElement.setAttribute('data-theme', saved);
                  var isDark = saved === 'apple-pro' || saved === 'cyber-tech' || saved === 'dark' || saved === 'matrix' || saved === 'electric-violet';
                  if (isDark) {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="font-body antialiased bg-background" suppressHydrationWarning>
        <ThemeProvider>
          <SidebarProvider>
            <LanguageProvider>
              <AppSettingsProvider>
                <RoleProvider>
                  <FaviconUpdater />
                  {children}
                </RoleProvider>
              </AppSettingsProvider>
            </LanguageProvider>
          </SidebarProvider>
        </ThemeProvider>
        <Toaster />
      </body>
    </html>
  );
}
