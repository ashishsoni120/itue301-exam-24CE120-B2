import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Package, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cn } from '@/lib/utils';

export function NavBar() {
  const { isAuthenticated, customer, role, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuButtonRef = useRef(null);

  const navLinks =
    role === 'agent'
      ? [{ to: '/agent', label: 'Agent Panel' }]
      : isAuthenticated
        ? [
            { to: '/book', label: 'Book Parcel' },
            { to: '/my-parcels', label: 'My Parcels' },
          ]
        : [];

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  function handleSignOut() {
    logout();
    setMobileOpen(false);
    navigate('/', { replace: true });
  }

  const brandDestination = isAuthenticated
    ? role === 'agent'
      ? '/agent'
      : '/my-parcels'
    : '/';

  return (
    <header className="sticky top-0 z-40 border-b border-[#D8E0DB] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-6 min-w-0">
          <Link
            to={brandDestination}
            className="inline-flex min-h-[44px] items-center gap-2.5 rounded-[8px] px-1 text-[#1F2925] no-underline"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[6px] bg-[#1F2925] text-white">
              <Package className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="flex flex-col leading-tight">
              <span className="text-[15px] font-semibold tracking-tight text-[#1F2925]">
                SwiftParcel
              </span>
              <span className="font-mono text-[11px] text-[#58645E]">DISPATCH</span>
            </span>
          </Link>

          {navLinks.length > 0 && (
            <nav aria-label="Primary navigation" className="hidden sm:flex sm:items-center sm:gap-1">
              {navLinks.map((item) => {
                const isActive = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'sp-nav-link inline-flex min-h-[44px] items-center border-b-2 px-3 text-sm font-medium no-underline',
                      isActive
                        ? 'border-[#B44725] text-[#1F2925]'
                        : 'border-transparent text-[#58645E] hover:text-[#1F2925]'
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        {isAuthenticated ? (
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex sm:items-center sm:gap-3">
              <div className="flex items-center gap-2 rounded-[8px] border border-[#D8E0DB] bg-[#F2F5F3] px-3 py-1.5">
                <span className="max-w-[160px] truncate text-xs font-medium text-[#1F2925]">
                  {customer?.name || customer?.email || 'Account'}
                </span>
                <span className="rounded-[4px] bg-[#E7ECE9] px-1.5 py-0.5 font-mono text-[11px] uppercase text-[#58645E]">
                  {role || 'customer'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                className="sp-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-[#849089] bg-white px-3 text-sm font-medium text-[#1F2925] cursor-pointer hover:bg-[#E7ECE9]"
              >
                <LogOut className="h-4 w-4 text-[#58645E]" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-panel"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="sp-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border border-[#849089] bg-white text-[#1F2925] cursor-pointer hover:bg-[#E7ECE9] sm:hidden"
            >
              {mobileOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        ) : (
          <span className="font-mono text-xs text-[#58645E]">Courier Portal</span>
        )}
      </div>

      {isAuthenticated && mobileOpen && (
        <div
          id="mobile-nav-panel"
          className="sp-mobile-menu border-t border-[#D8E0DB] bg-white px-4 py-3 sm:hidden"
        >
          <nav aria-label="Mobile primary navigation" className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const isActive = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'sp-nav-link flex min-h-[44px] items-center rounded-[8px] px-3 text-sm font-medium no-underline',
                    isActive
                      ? 'bg-[#E7ECE9] text-[#1F2925] border-l-4 border-[#B44725]'
                      : 'text-[#58645E] hover:bg-[#F2F5F3] hover:text-[#1F2925]'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#D8E0DB] pt-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="truncate text-xs font-medium text-[#1F2925]">
                {customer?.name || customer?.email || 'Account'}
              </span>
              <span className="rounded-[4px] bg-[#E7ECE9] px-1.5 py-0.5 font-mono text-[11px] uppercase text-[#58645E]">
                {role || 'customer'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="sp-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-[#849089] bg-white px-3 text-sm font-medium text-[#1F2925] cursor-pointer hover:bg-[#E7ECE9]"
            >
              <LogOut className="h-4 w-4 text-[#58645E]" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
