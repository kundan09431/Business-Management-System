import { NavLink } from 'react-router-dom';
import {
  FiGrid,
  FiUsers,
  FiUserCheck,
  FiPackage,
  FiTag,
  FiLayers,
  FiShoppingBag,
  FiTruck,
  FiRepeat,
  FiBarChart2,
  FiX,
} from 'react-icons/fi';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: FiGrid },
      { to: '/reports', label: 'Reports & Analytics', icon: FiBarChart2 },
    ],
  },
  {
    label: 'Catalog & Stock',
    items: [
      { to: '/products', label: 'Products', icon: FiPackage },
      { to: '/categories', label: 'Categories', icon: FiTag },
      { to: '/inventory', label: 'Inventory', icon: FiLayers },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/sales', label: 'Sales', icon: FiShoppingBag },
      { to: '/purchases', label: 'Purchases', icon: FiTruck },
      { to: '/transactions', label: 'Transactions', icon: FiRepeat },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/customers', label: 'Customers', icon: FiUserCheck },
      { to: '/employees', label: 'Employees', icon: FiUsers },
    ],
  },
];

const Sidebar = ({ isOpen, onClose }) => {
  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between h-16 px-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-500 flex items-center justify-center text-white font-bold text-sm shadow-sm">
              BF
            </div>
            <div>
              <h1 className="text-sm font-bold text-white tracking-tight">BizFlow BMS</h1>
              <p className="text-[11px] text-slate-400 leading-none">Enterprise Suite</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close sidebar"
          >
            <FiX className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map(({ to, label, icon: Icon }) => (
                  <NavLink
                    key={to}
                    to={to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-sky-600 text-white shadow-sm'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{label}</span>
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800 text-xs text-slate-400">
          <p className="font-medium text-slate-300">MERN Business Suite</p>
          <p className="mt-0.5 text-[11px] text-slate-500">Live MongoDB &bull; REST API</p>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
