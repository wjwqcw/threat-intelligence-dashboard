interface MetricCardProps {
  label: string;
  value: string | number;
  trend: string;
  tone?: "cyan" | "orange" | "red" | "green";
}

export function MetricCard({ label, value, trend, tone = "cyan" }: MetricCardProps) {
  return (
    <article className={`metric metric--${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{trend}</small>
    </article>
  );
}
