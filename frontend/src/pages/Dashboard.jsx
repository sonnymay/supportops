import { useApiResource } from "../api";
import { LoadingState, ErrorState } from "../components/AsyncState";

export default function Dashboard() {
  const { data: stats, loading, error, reload } = useApiResource("/dashboard");

  if (loading) return <LoadingState message="Loading dashboard…" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  // 700 shades keep white text at >= 4.5:1 contrast (WCAG AA for normal text);
  // the 500 shades were as low as 1.9:1 (yellow) and 2.2:1 (green).
  const cards = [
    { label: "Open Tickets", value: stats.open_tickets, color: "bg-blue-700" },
    { label: "In Progress", value: stats.in_progress, color: "bg-yellow-700" },
    { label: "Closed Tickets", value: stats.closed_tickets, color: "bg-green-700" },
    { label: "Critical", value: stats.critical, color: "bg-red-700" },
    { label: "RMAs Pending", value: stats.rmas_in_progress, color: "bg-purple-700" },
  ];

  return (
    <div>
      <h2 className="text-2xl font-bold mb-6">Dashboard</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map(({ label, value, color }) => (
          <div key={label} className={`${color} text-white rounded-lg p-6`}>
            <p className="text-sm font-medium">{label}</p>
            <p className="text-3xl font-bold mt-1">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
