import Reveal from './Reveal.jsx';

/** Shared opening for every inner page: kicker, serif title, optional lede, and a gold hairline. */
export default function PageHeader({ kicker, title, children }) {
  return (
    <header className="page-head">
      {kicker && <Reveal><p className="page-kicker">{kicker}</p></Reveal>}
      <Reveal><h1 className="h-serif t-page m-0">{title}</h1></Reveal>
      {children && <div className="page-lede">{children}</div>}
      <div className="page-rule" aria-hidden="true" />
    </header>
  );
}
