/** Ilustración del panel de marca del login: edificio de tribunal con balanza. */
export function CourthouseIllustration({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 520 420"
      role="img"
      aria-label="Ilustración: edificio de tribunal con balanza"
      className={className}
    >
      <circle cx="260" cy="215" r="180" fill="#152A62" />
      <circle cx="260" cy="215" r="198" fill="none" stroke="#C9A04A" strokeOpacity={0.35} strokeDasharray="2 9" />
      <polygon points="140,150 260,92 380,150" fill="#1B3374" stroke="#C9A04A" strokeWidth={2} />
      <path d="M260 112v22M248 120h24" stroke="#C9A04A" strokeWidth={2} strokeLinecap="round" />
      <rect x="132" y="150" width="256" height="14" fill="#C9A04A" />
      {[148, 192, 236, 280, 324].map((x) => (
        <rect key={`c${x}`} x={x} y="166" width="28" height="6" fill="#B08A3A" />
      ))}
      {[152, 196, 240, 284, 328].map((x) => (
        <rect key={`p${x}`} x={x} y="172" width="20" height="120" fill="#24448F" />
      ))}
      <rect x="132" y="292" width="256" height="12" fill="#C9A04A" />
      <rect x="116" y="304" width="288" height="12" fill="#B08A3A" />
    </svg>
  );
}

/** Ícono de balanza (24×24) del sello del estudio. */
export function IconoBalanza({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="#0E1C44"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      <path d="M12 3v17M7 20h10M4 7h16M4 7l-3 6h6zM20 7l-3 6h6z" />
    </svg>
  );
}
