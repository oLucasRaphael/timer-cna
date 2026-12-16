import { ListOrdered, Medal } from 'lucide-react';
import './SidebarTabs.css';

export type SidebarView = 'solves' | 'ranking';

interface SidebarTabsProps {
  view: SidebarView;
  onChange: (view: SidebarView) => void;
}

const TABS: readonly { view: SidebarView; label: string; Icon: typeof Medal }[] = [
  { view: 'solves', label: 'Tempos', Icon: ListOrdered },
  { view: 'ranking', label: 'Ranking', Icon: Medal },
];

export function SidebarTabs({ view, onChange }: SidebarTabsProps) {
  return (
    <div className="sidebar-tabs" role="tablist" aria-label="Alternar painel (tecla R)">
      {TABS.map(({ view: tabView, label, Icon }) => (
        <button
          key={tabView}
          type="button"
          role="tab"
          aria-selected={view === tabView}
          className="sidebar-tabs__tab"
          onClick={() => onChange(tabView)}
        >
          <Icon aria-hidden size="1.1em" />
          {label}
        </button>
      ))}
      <kbd className="sidebar-tabs__hint" title="Aperte R para alternar">
        R
      </kbd>
    </div>
  );
}
