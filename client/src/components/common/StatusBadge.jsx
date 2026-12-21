import { getStatusBadgeClass } from '../../utils/formatters';

const StatusBadge = ({ status }) => {
  const label = String(status || '').replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ring-1 ring-inset ${getStatusBadgeClass(
        status
      )}`}
    >
      {label}
    </span>
  );
};

export default StatusBadge;
