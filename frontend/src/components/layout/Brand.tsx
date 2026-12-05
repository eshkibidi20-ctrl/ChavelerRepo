import { Link } from 'react-router-dom';

export default function Brand() {
  return (
    <Link
      to="/"
      aria-label="Chaveler Travel & Tours home"
      className="group inline-flex shrink-0 items-center gap-2.5 rounded-xl py-1 focus-ring"
    >
      <img
        src="/chaveler-logo.png"
        alt="Chaveler Travel & Tours"
        className="h-11 w-auto object-contain transition-transform duration-200 group-hover:scale-[1.02] sm:h-12"
      />
    </Link>
  );
}
