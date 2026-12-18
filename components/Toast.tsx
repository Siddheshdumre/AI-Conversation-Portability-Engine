export default function Toast({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="fixed bottom-6 right-6 rounded border border-ink/15 bg-surface px-4 py-2 text-xs font-medium text-ink"
    >
      {message}
    </div>
  );
}
