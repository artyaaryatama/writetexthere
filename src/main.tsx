import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Toaster } from 'sonner';
import '@fontsource-variable/datatype';
import './index.css';
import { I18nProvider } from './i18n';
import QuotePage from './QuotePage';
import Footer from './Footer';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <div className="w-full max-w-5xl px-3 sm:px-6 flex flex-col min-h-screen">
        <main className="flex-1 w-full min-w-0 flex flex-col">
          <QuotePage />
        </main>
        <Footer />
      </div>
    </I18nProvider>
    <Toaster theme="dark" position="bottom-center" />
  </StrictMode>,
);
