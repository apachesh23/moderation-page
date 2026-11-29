import { Icon } from './Icon.jsx';

const MENUS = ['Products', 'Administration', 'Tasks', 'Tools', 'Shopify'];
const LINKS = ['Admin Home', 'Moderator Home'];

export function Navbar() {
  return (
    <header className="navbar">
      <div className="page-width navbar-inner">
        <a href="#" className="navbar-brand">yRuler.Manager</a>
        <nav className="navbar-nav" aria-label="Main">
          {MENUS.map((m) => (
            <button key={m} type="button" className="navbar-item">
              {m}
              <Icon name="chevronDown" size={14} strokeWidth={2} />
            </button>
          ))}
          {LINKS.map((l) => (
            <a key={l} href="#" className="navbar-item">{l}</a>
          ))}
        </nav>
        <button type="button" className="navbar-user">
          <span className="navbar-avatar"><Icon name="user" size={14} /></span>
          Nikitin Mykyta
          <Icon name="chevronDown" size={14} strokeWidth={2} />
        </button>
      </div>
    </header>
  );
}
