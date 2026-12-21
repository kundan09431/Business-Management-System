import { FiCheckCircle, FiAlertCircle, FiAlertTriangle, FiInfo, FiX } from 'react-icons/fi';
import { useToastContext } from '../../context/ToastContext';

const ICONS = {
  success: <FiCheckCircle className="w-5 h-5 text-emerald-500 shrink-0" />,
  error: <FiAlertCircle className="w-5 h-5 text-rose-500 shrink-0" />,
  warning: <FiAlertTriangle className="w-5 h-5 text-amber-500 shrink-0" />,
  info: <FiInfo className="w-5 h-5 text-sky-500 shrink-0" />,
};

const STYLES = {
  success: 'border-emerald-200 bg-white text-slate-800',
  error: 'border-rose-200 bg-white text-slate-800',
  warning: 'border-amber-200 bg-white text-slate-800',
  info: 'border-sky-200 bg-white text-slate-800',
};

const ToastContainer = () => {
  const { toasts, removeToast } = useToastContext();

  if (!toasts.length) return null;

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none">
      {toasts.map((item) => (
        <div
          key={item.id}
          className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-xl border shadow-lg transition-all ${STYLES[item.type] || STYLES.info}`}
        >
          {ICONS[item.type] || ICONS.info}
          <p className="text-sm font-medium flex-1 leading-snug">{item.message}</p>
          <button
            onClick={() => removeToast(item.id)}
            className="text-slate-400 hover:text-slate-600 p-0.5 rounded"
            aria-label="Dismiss notification"
          >
            <FiX className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};

export default ToastContainer;
