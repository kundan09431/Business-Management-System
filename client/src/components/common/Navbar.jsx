import { useEffect, useState, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FiMenu, FiBell, FiLogOut, FiAlertTriangle, FiUser } from 'react-icons/fi';
import { useAuth } from '../../context/AuthContext';
import { inventoryService } from '../../services/businessService';

const PAGE_TITLES = {
  '/dashboard': 'Executive Dashboard',
  '/employees': 'Employee Management',
  '/customers': 'Customer Directory',
  '/products': 'Product Catalog',
  '/categories': 'Category Management',
  '/inventory': 'Inventory Control',
  '/sales': 'Sales & Invoicing',
  '/purchases': 'Purchase Orders',
  '/transactions': 'Financial Transactions',
  '/reports': 'Reports & Analytics',
};

const Navbar = ({ onMenuClick }) => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [lowStockItems, setLowStockItems] = useState([]);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const dropdownRef = useRef(null);

  const pageTitle = PAGE_TITLES[location.pathname] || 'Business Management';

  useEffect(() => {
    let active = true;
    const fetchLowStock = async () => {
      try {
        const items = await inventoryService.getLowStock();
        if (active) setLowStockItems(items || []);
      } catch {
        // Keep header resilient if low-stock fetch fails
      }
    };
    fetchLowStock();
    return () => {
      active = false;
    };
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setAlertsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
          aria-label="Open menu"
        >
          <FiMenu className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 leading-tight">{pageTitle}</h2>
          <p className="text-xs text-slate-500 hidden sm:block">
            Real-time operations &bull; {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Low-stock notifications */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setAlertsOpen((o) => !o)}
            className="relative p-2 rounded-xl text-slate-600 hover:bg-slate-100 transition"
            aria-label="Low stock alerts"
          >
            <FiBell className="w-5 h-5" />
            {lowStockItems.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                {lowStockItems.length}
              </span>
            )}
          </button>

          {alertsOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Low-Stock Alerts ({lowStockItems.length})
                </span>
                <Link
                  to="/inventory"
                  onClick={() => setAlertsOpen(false)}
                  className="text-xs font-semibold text-sky-600 hover:text-sky-700"
                >
                  View Inventory
                </Link>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {lowStockItems.length === 0 ? (
                  <p className="p-4 text-xs text-slate-500 text-center">
                    All inventory items are above minimum thresholds.
                  </p>
                ) : (
                  lowStockItems.map((item) => (
                    <div key={item._id} className="px-4 py-3 flex items-start gap-2.5 hover:bg-slate-50">
                      <FiAlertTriangle
                        className={`w-4 h-4 mt-0.5 shrink-0 ${
                          item.stock === 0 ? 'text-rose-500' : 'text-amber-500'
                        }`}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-800 truncate">{item.name}</p>
                        <p className="text-[11px] text-slate-500">
                          SKU: {item.sku} &bull; Stock:{' '}
                          <span className="font-bold text-rose-600">{item.stock}</span> (Min:{' '}
                          {item.minStockLevel})
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        <div className="h-6 w-px bg-slate-200 hidden sm:block" />

        {/* User pill + Logout */}
        <div className="flex items-center gap-2.5">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-xs font-semibold text-slate-800 leading-tight">{user?.name}</span>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 mt-0.5">
              {user?.role}
            </span>
          </div>
          <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center text-xs font-bold">
            <FiUser className="w-4 h-4" />
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sign Out"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium text-slate-700 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 transition"
          >
            <FiLogOut className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default Navbar;
