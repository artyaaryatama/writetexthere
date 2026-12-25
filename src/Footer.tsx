import type { MouseEvent } from 'react';
import { useI18n } from './i18n';

const FEEDBACK_FORM_ID = 'xVZ1yd';

declare global {
  interface Window {
    Tally?: { openPopup: (formId: string, options?: object) => void };
  }
}

// Buka popup Tally; kalau widget gagal dimuat, link biasa tetap jalan
function openFeedback(e: MouseEvent) {
  if (!window.Tally) return;
  e.preventDefault();
  window.Tally.openPopup(FEEDBACK_FORM_ID, {
    layout: 'modal',
    width: 400,
    emoji: { text: '👋', animation: 'wave' },
  });
}

const link = 'underline text-foreground hover:text-ring';

function Ext({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={link}>
      {children}
    </a>
  );
}

export default function Footer() {
  const { t } = useI18n();
  return (
    <div className="space-y-1 text-sm leading-snug text-muted-foreground text-center lg:text-left">
      <p>
        {t('footer.about')} {t('footer.feedback')} <a href={`https://tally.so/r/${FEEDBACK_FORM_ID}`} target="_blank" rel="noreferrer" onClick={openFeedback} className={link}>
          {t('footer.share')}
        </a>.
      </p>
      <p>
        {t('footer.icons')} <Ext href="https://phosphoricons.com/">Phosphor Icons</Ext>
      </p>
    </div>
  );
}
