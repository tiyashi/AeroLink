const colours = {
  confirmed:       'bg-green-100 text-green-800',
  active:          'bg-green-100 text-green-800',
  succeeded:       'bg-green-100 text-green-800',
  checked_in:      'bg-blue-100 text-blue-800',
  scheduled:       'bg-slate-100 text-slate-700',
  boarding:        'bg-amber-100 text-amber-800',
  departed:        'bg-cyan-100 text-cyan-800',
  in_flight:       'bg-cyan-100 text-cyan-800',
  landed:          'bg-teal-100 text-teal-800',
  arrived:         'bg-teal-100 text-teal-800',
  delayed:         'bg-orange-100 text-orange-800',
  cancelled:       'bg-red-100 text-red-800',
  failed:          'bg-red-100 text-red-800',
  refunded:        'bg-purple-100 text-purple-800',
  loaded:          'bg-green-100 text-green-800',
  in_transit:      'bg-blue-100 text-blue-800',
  delivered:       'bg-teal-100 text-teal-800',
};

export default function StatusBadge({ status }) {
  const cls = colours[status] || 'bg-slate-100 text-slate-600';
  return (
    <span className={`badge ${cls}`}>
      {status?.replace(/_/g, ' ')}
    </span>
  );
}
