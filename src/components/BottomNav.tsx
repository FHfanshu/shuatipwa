import { useLocation, useNavigate } from 'react-router-dom';
import Icon from './Icon';

const navItems = [
  { path: '/', icon: 'home', label: '首页' },
  { path: '/banks', icon: 'book', label: '题库' },
  { path: '/import', icon: 'import', label: '导入' },
  { path: '/settings', icon: 'settings', label: '设置' },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-surface-glass/95 backdrop-blur-2xl border-t border-border-subtle safe-area-bottom">
      <div className="max-w-3xl mx-auto grid grid-cols-4">
        {navItems.map(item => {
          const isActive = location.pathname === item.path;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 transition-all active:scale-[0.98] ${
                isActive ? 'text-accent' : 'text-text-muted hover:text-text-secondary'
              }`}
            >
              {isActive && (
                <span className="absolute top-1.5 h-7 w-12 rounded-full bg-accent/10 animate-pill-in" />
              )}
              <Icon
                name={item.icon}
                size={22}
                className={`relative transition-transform duration-200 ${isActive ? 'scale-105 -translate-y-px' : ''}`}
              />
              <span className={`relative text-xs font-medium ${isActive ? 'font-semibold' : ''}`}>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
