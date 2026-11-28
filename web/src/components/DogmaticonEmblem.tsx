/**
 * Dogmaticon Mascot Emblem — A Byzantine Oracle × Mechanical Monk × Dogma Robot.
 * Geometric gold-ochre cog nimbus (halo), liturgical arch, and a single analytical
 * brass ocular lens. Zero external assets — crisp at any scale.
 */
export function DogmaticonEmblem({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Dogmaticon mechanical Byzantine oracle emblem"
    >
      {/* Cogged Byzantine Halo (Nimbus) */}
      <circle cx="32" cy="24" r="19" fill="#d97706" stroke="#141413" strokeWidth="2.2" />
      <path
        d="M32 2v5M32 41v5M10 24h5M49 24h5M16.5 8.5l3.5 3.5M44 36l3.5 3.5M47.5 8.5L44 12M20 36l-3.5 3.5"
        stroke="#141413"
        strokeWidth="2.4"
        strokeLinecap="square"
      />
      <circle cx="32" cy="24" r="14" fill="#f6f2e8" stroke="#141413" strokeWidth="1.8" />

      {/* Mechanical Monk Cowl & Shoulders */}
      <path
        d="M14 60c0-10 7.5-17 18-17s18 7 18 17H14Z"
        fill="#141413"
        stroke="#141413"
        strokeWidth="2"
      />
      {/* Liturgical Stole Accent */}
      <path d="M29 44h6v16h-6z" fill="#c8372d" />
      <path d="M30 49h4M32 47v4" stroke="#faf7f0" strokeWidth="1.4" />

      {/* Automaton Head Arch */}
      <path
        d="M21 25c0-6.5 4.8-11 11-11s11 4.5 11 11v13H21V25Z"
        fill="#fcfaf4"
        stroke="#141413"
        strokeWidth="2.2"
      />
      {/* Single Analytical Ocular Lens */}
      <circle cx="32" cy="25" r="5.5" fill="#c8372d" stroke="#141413" strokeWidth="1.8" />
      <circle cx="32" cy="25" r="2.1" fill="#faf7f0" />
      {/* Vent / Mouth Grille */}
      <path d="M26 34h12M28 36.5h8" stroke="#141413" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}
