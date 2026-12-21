import { FiLoader } from 'react-icons/fi';

const Loader = ({ fullScreen = false, message = 'Loading...' }) => {
  if (fullScreen) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-3">
        <FiLoader className="w-8 h-8 text-sky-600 animate-spin" />
        <p className="text-sm font-medium text-slate-600">{message}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <FiLoader className="w-7 h-7 text-sky-600 animate-spin" />
      <p className="text-sm text-slate-500">{message}</p>
    </div>
  );
};

export default Loader;
