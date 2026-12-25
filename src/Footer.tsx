import { useI18n } from './i18n';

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
        {t('footer.about')} {t('footer.feedback')} <Ext href="https://tally.so/r/KpMjNX">{t('footer.share')}</Ext>.
      </p>
      <p>
        {t('footer.icons')} <Ext href="https://phosphoricons.com/">Phosphor Icons</Ext>
      </p>
    </div>
  );
}
