export function StartupScreen({ message = 'Loading your flashcards…' }: { message?: string }) {
  return <main className="startup-screen" aria-busy="true">
    <div className="startup-brand"><img src="/booksbury-icon.png" width="64" height="64" alt="" /><span>booksbury</span></div>
    <div className="startup-spinner" aria-hidden="true" />
    <p role="status">{message}</p>
  </main>;
}
