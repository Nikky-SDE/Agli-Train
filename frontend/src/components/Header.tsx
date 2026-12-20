import { useText } from "../lib/i18n";

export function Header({ start, onBack }: { start: boolean; onBack: () => void }) {
  const { t, lang, toggle } = useText();
  // Section links must not replace the address, because it holds the connection being shared.
  const jump = (id: string) => (event: React.MouseEvent) => {
    event.preventDefault();
    const menu = document.getElementById("menu")!, target = document.getElementById(id);
    if (menu.matches(":popover-open")) menu.hidePopover();
    target?.scrollIntoView();
    target?.focus({ preventScroll: true });
  };
  return (
    <header className="solid">
      <a className="brand" href="./" aria-label={t("Agli Train, start again")} onClick={e => { e.preventDefault(); onBack(); }}><svg viewBox="0 0 32 32" aria-hidden="true"><path d="M9 25 14 7m9 18L18 7M11.600 15.500h8.800M10 21h12" /></svg><b>Agli Train</b><span lang="hi">अगली ट्रेन</span></a>
      <nav id="menu" popover="auto" aria-label={t("Sections")}>
        {start && <a href="#how" onClick={jump("how")}>{t("How it works")}</a>}
        <a href="#proof" onClick={jump("proof")}>{t("Track record")}</a>
        <a href="#aws" onClick={jump("aws")}>{t("On AWS")}</a>
      </nav>
      <div className="buttons">
        {!start && <button type="button" className="quiet" onClick={onBack}>{t("New connection")}</button>}
        <button type="button" className="quiet" lang={lang === "hi" ? "en" : "hi"} onClick={toggle}>{lang === "hi" ? "English" : "हिन्दी"}</button>
        <button type="button" className="quiet menu-button" popoverTarget="menu">{t("Menu")}</button>
      </div>
    </header>
  );
}
