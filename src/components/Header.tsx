import type { ReactNode } from 'react';
import ctrlPlayLogo from '../assets/ctrlplay-logo-branco.png';
import cnaLogo from '../assets/cna-logo.png';
import './Header.css';

interface HeaderProps {
  /** Controles exibidos à esquerda do cabeçalho. */
  children?: ReactNode;
}

export function Header({ children }: HeaderProps) {
  return (
    <header className="header">
      <div className="header__side header__side--left dim-when-running">{children}</div>
      <img className="header__logo" src={ctrlPlayLogo} alt="Ctrl+Play — tecnologia e inovação" />
      <div className="header__side header__side--right dim-when-running">
        <span className="header__badge">
          <img src={cnaLogo} alt="CNA idiomas" />
        </span>
      </div>
    </header>
  );
}
