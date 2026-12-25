import { useI18n } from './i18n';

const link = 'underline text-accent hover:text-foreground';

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
    <footer className="border-t border-border py-4 space-y-2 text-xs text-muted-foreground text-center">
      <p>
        {t('footer.about')} {t('footer.feedback')} <Ext href="https://tally.so/r/KpMjNX">{t('footer.share')}</Ext>.
      </p>
      <p>
        {t('footer.developed')} <Ext href="https://x.com/mikaerins">mikaerins</Ext> ({t('footer.formerly')})
      </p>
      <p>
        {t('footer.icons')} <Ext href="https://phosphoricons.com/">Phosphor Icons</Ext>
      </p>
    </footer>
  );
}
